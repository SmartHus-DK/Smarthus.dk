"""Beregning og lagring af besparelser og solcelleoverblik."""

from __future__ import annotations

from datetime import datetime, timedelta

from .const import SAVINGS_CATEGORIES
from .planner import Slot

# Spring urealistiske hop over (fx når en måler nulstilles) – kWh pr. minut
MAX_DELTA_KWH = 5.0
# Nogle målere melder kun sjældent (fx Easee: hver time ~6–7 kWh på én gang). Et hop må derfor være så stort, som
# en effekt på højst MAX_KW kan nå siden sidste ændring
MAX_KW = 30.0
LUMP_MINUTES = 20    # melder måleren sjældnere end det, prissættes energien med gennemsnittet for perioden

# Perioder for solcelleoverblikket
SOLAR_BUCKETS = ("today", "month", "year", "total")
SOLAR_FIELDS = ("produced", "self_kwh", "export_kwh", "self_value", "export_income", "import_kwh", "import_cost")
KEEP_DAYS = 35
KEEP_MONTHS = 1200  # alle måneder gemmes (bruges til år i "I alt")


def _zero_cat() -> dict:
    return {c: 0.0 for c in SAVINGS_CATEGORIES}


def _zero_solar() -> dict:
    return {f: 0.0 for f in SOLAR_FIELDS}


# Batteriets handel: hvad strømmen i batteriet har kostet, og hvad salget gav
TRADE_FIELDS = ("sold_kwh", "income", "cost_grid", "cost_solar", "profit",
                "house_kwh", "house_value", "house_cost", "charged_grid_kwh", "charged_solar_kwh",
                "full_charge_kwh", "full_charge_cost",   # sol solgt, fordi batteriet var fyldt med netstrøm
                "loss_kwh", "loss_cost")   # sol solgt, fordi batteriet var fyldt med netstrøm (kundens valg)
TRADE_BUCKETS = ("today", "month", "total")
ROUND_TRIP = 0.90  # ca. 10 % tab fra opladning til afladning


def _zero_trade() -> dict:
    return {f: 0.0 for f in TRADE_FIELDS}


def _empty_trade() -> dict:
    return {"stock_kwh": 0.0, "stock_grid": 0.0, "stock_solar": 0.0,
            "stock_grid_kwh": 0.0,   # kWh i batteriet, der er ladet fra nettet
            "fc_room": 0.0,          # kWh netstrøm ladet med "lad helt op", som solen kunne have fyldt i stedet
            **{b: _zero_trade() for b in TRADE_BUCKETS}}


def empty() -> dict:
    return {
        "version": 2,
        "day": None, "month": None, "year": None,
        "today": _zero_cat(), "month_values": _zero_cat(), "total": _zero_cat(),
        "solar": {b: _zero_solar() for b in SOLAR_BUCKETS},
        "solar_days": {}, "solar_months": {},
        "battery_trade": _empty_trade(),
        "export_pending": 0.0,
        "solar_imported": None,
        "last": {},
    }


def _migrate(data: dict) -> dict:
    """Ældre data: solceller talte med i SmartHus-besparelsen. Nu er de skilt ud."""
    if data.get("version", 1) >= 2:
        return data
    for bucket in ("today", "month_values", "total"):
        vals = data.get(bucket) or {}
        old_solar = vals.pop("solar", 0.0) or 0.0
        # Den gamle solcelleværdi kan ikke deles i egetforbrug/salg – den lægges under egetforbrug
        target = {"today": "today", "month_values": "month", "total": "total"}[bucket]
        data.setdefault("solar", {b: _zero_solar() for b in SOLAR_BUCKETS})
        data["solar"].setdefault(target, _zero_solar())
        data["solar"][target]["self_value"] += old_solar
        if target == "month":
            data["solar"].setdefault("year", _zero_solar())
            data["solar"]["year"]["self_value"] += old_solar
    data["version"] = 2
    return data


def _hour_add(r: dict) -> dict[str, float]:
    """Én times solcelle- og købstal ud fra målernes ændring i timen og timens pris."""
    prod = max(r.get("produced") or 0.0, 0.0)
    exp_raw = r.get("export")
    exp = min(max(exp_raw, 0.0), prod) if exp_raw is not None else 0.0
    own = prod - exp
    imp = max(r.get("import") or 0.0, 0.0)
    price, sale = r.get("price") or 0.0, r.get("sale") or 0.0
    return {"produced": prod, "self_kwh": own, "export_kwh": exp, "self_value": own * price,
            "export_income": exp * sale, "import_kwh": imp, "import_cost": imp * price}


class SavingsCalculator:
    """Beregner besparelser ud fra energimålere.

    SmartHus-besparelse (det styringen sparer):
    * Elbil, varmepumpe og varmt vand: kWh × (dagens gennemsnitspris − aktuel pris)
      → hvad det sparer at flytte forbruget til billige timer.
    * Batteri: afladet kWh × aktuel pris − opladet kWh × aktuel pris.

    Solceller (vises for sig – de producerer også uden SmartHus):
    * Produceret kWh, egetforbrug × købspris (sparet) og eksport × salgspris (tjent).
    """

    def __init__(self, data: dict | None = None) -> None:
        self.data = _migrate(data) if data else empty()
        for key, val in empty().items():
            self.data.setdefault(key, val)
        for bucket in ("today", "month_values", "total"):
            for c in SAVINGS_CATEGORIES:
                self.data[bucket].setdefault(c, 0.0)
        for b in SOLAR_BUCKETS:
            self.data["solar"].setdefault(b, _zero_solar())
            for f in SOLAR_FIELDS:
                self.data["solar"][b].setdefault(f, 0.0)
        for key, val in _empty_trade().items():
            self.data["battery_trade"].setdefault(key, val)
        self._spans: dict[str, float] = {}

    def _delta(self, key: str, value: float | None, now: datetime | None = None) -> float:
        if value is None:
            return 0.0
        last = self.data["last"].get(key)
        self.data["last"][key] = value
        times = self.data.setdefault("last_t", {})
        prev_t = times.get(key)
        if last is None or value != last or prev_t is None:
            if now is not None:
                times[key] = now.isoformat()
        if last is None:
            return 0.0
        d = value - last
        limit = MAX_DELTA_KWH
        span = self._span_h(prev_t, now)
        if span is not None:
            limit = max(limit, MAX_KW * span)
        if d < 0 or d > limit:
            return 0.0
        if d > 0 and span is not None:
            self._spans[key] = span
        return d

    @staticmethod
    def _span_h(prev: str | None, now: datetime | None) -> float | None:
        if prev is None or now is None:
            return None
        try:
            return max((now - datetime.fromisoformat(prev)).total_seconds() / 3600, 0.0)
        except (TypeError, ValueError):
            return None

    def _roll(self, now_local: datetime) -> None:
        day = now_local.date().isoformat()
        month = now_local.strftime("%Y-%m")
        year = now_local.strftime("%Y")
        if self.data["day"] != day:
            self.data["day"] = day
            self.data["today"] = _zero_cat()
            self.data["solar"]["today"] = _zero_solar()
            self.data["export_pending"] = 0.0
            self.data["battery_trade"]["today"] = _zero_trade()
        if self.data["month"] != month:
            self.data["month"] = month
            self.data["month_values"] = _zero_cat()
            self.data["solar"]["month"] = _zero_solar()
            self.data["battery_trade"]["month"] = _zero_trade()
        if self.data.get("year") != year:
            # Første gang (ældre data uden år) beholdes måneden som start på året
            if self.data.get("year") is not None:
                self.data["solar"]["year"] = _zero_solar()
            self.data["year"] = year

    def update(self, now_local: datetime, slot: Slot | None, day_avg: float | None,
               readings: dict[str, float | None], battery_action: str | None = None,
               battery_kwh: float | None = None, battery_full: bool = False, full_charge: bool = False,
               span_price=None) -> None:
        """`span_price(start, end, key)`: gennemsnitlig købspris i perioden – bruges, når en måler melder i klumper."""
        self._roll(now_local)
        self._spans: dict[str, float] = {}
        deltas = {k: self._delta(k, v, now_local) for k, v in readings.items()}
        if slot is None:
            return
        trade = None
        if "battery_charge" in readings or "battery_discharge" in readings:
            trade = self._trade(slot, deltas, battery_action, battery_kwh, export_known=readings.get("export") is not None,
                                battery_full=battery_full, full_charge=full_charge)
        price, sale = slot.price, slot.sale
        ref = day_avg if day_avg is not None else price

        # --- SmartHus-besparelse ---
        gained = _zero_cat()

        def paid(key: str) -> float:
            # Melder måleren i klumper (fx Easee hver time), er strømmen brugt i hele perioden siden sidst
            span = self._spans.get(key)
            if span is not None and span * 60 > LUMP_MINUTES and span_price is not None:
                try:
                    p = span_price(now_local - timedelta(hours=span), now_local, key)
                except TypeError:
                    p = span_price(now_local - timedelta(hours=span), now_local)
                if p is not None:
                    return p
            return price

        for k, v in deltas.items():
            if v and (k == "ev" or k.startswith("ev:")):
                gained["ev"] += v * (ref - paid(k))
        gained["heatpump"] = deltas.get("heatpump", 0.0) * (ref - paid("heatpump"))
        gained["hotwater"] = deltas.get("hotwater", 0.0) * (ref - paid("hotwater"))
        # Batteriet bogføres, når strømmen bruges: værdien (købsprisen sparet i huset eller salgsprisen) minus hvad
        # strømmen kostede at lade (netstrøm: købsprisen, solstrøm: den salgspris man gav afkald på). Så går dagens
        # besparelse ikke i minus om natten, bare fordi batteriet lades.
        if trade:
            gained["battery"] = trade["profit"] + trade["house_value"] - trade["house_cost"] - trade["loss_cost"]
        for c, v in gained.items():
            for bucket in ("today", "month_values", "total"):
                self.data[bucket][c] = round(self.data[bucket].get(c, 0.0) + v, 4)

        # --- Solceller og strøm købt fra nettet ---
        add: dict[str, float] = {}
        if "solar" in readings:
            # Inverteren og elmåleren opdaterer i forskellig takt (fx 0,1 kWh-spring hvert par
            # minutter mod løbende eksport). Eksporten må derfor ikke klippes til minuttets
            # produktion – så tabes den. I stedet holdes dagens regnskab i balance:
            # eksport ≤ dagens produktion, og egetforbrug = produktion − eksport.
            solar = deltas.get("solar", 0.0)
            export_raw = deltas.get("export", 0.0) if readings.get("export") is not None else 0.0
            day = self.data["solar"]["today"]
            prod_new = day.get("produced", 0.0) + solar
            # Eksport der kommer før inverterens tæller er fulgt med, gemmes til den gør
            exp_total = day.get("export_kwh", 0.0) + self.data.get("export_pending", 0.0) + export_raw
            exp_new = min(exp_total, prod_new)
            self.data["export_pending"] = round(exp_total - exp_new, 4)
            exp_add = max(exp_new - day.get("export_kwh", 0.0), 0.0)
            self_add = max(prod_new - exp_new, 0.0) - day.get("self_kwh", 0.0)
            if solar or exp_add or self_add:
                add.update({
                    "produced": solar,
                    "self_kwh": self_add,
                    "export_kwh": exp_add,
                    "self_value": self_add * price,
                    "export_income": exp_add * sale,
                })
        imported = deltas.get("import", 0.0)
        if imported:
            add.update({"import_kwh": imported, "import_cost": imported * price})
        if not add:
            return
        targets = [self.data["solar"][b] for b in SOLAR_BUCKETS]
        day_key, month_key = now_local.date().isoformat(), now_local.strftime("%Y-%m")
        targets.append(self.data["solar_days"].setdefault(day_key, _zero_solar()))
        targets.append(self.data["solar_months"].setdefault(month_key, _zero_solar()))
        for t in targets:
            for f, v in add.items():
                t[f] = round(t.get(f, 0.0) + v, 4)
        self._trim()

    def _trade(self, slot: Slot, deltas: dict, action: str | None, battery_kwh: float | None,
               export_known: bool, battery_full: bool = False, full_charge: bool = False) -> dict:
        """Følg hvad strømmen i batteriet har kostet, og hvad den giver, når den bruges eller sælges.

        * Opladning i en planlagt netopladning koster købsprisen.
        * Anden opladning er solstrøm – den koster den salgspris, man gav afkald på.
        * Afladning i en salgsperiode sælges (højst det, der eksporteres) til salgsprisen.
          Resten bruges i huset og sparer købsprisen.
        * Omkostningen er gennemsnittet af strømmen i batteriet.
        * Tab: kendes batteriets niveau (SoC × kapacitet), er tabet det, lageret er større end batteriets
          faktiske indhold. Det koster lagerets kr/kWh og trækkes fra besparelsen (som i energioverblikket).
          Uden niveau regnes med ca. 10 % tab ved afladning.
        """
        t = self.data["battery_trade"]
        price, sale = slot.price, slot.sale
        charge = deltas.get("battery_charge", 0.0)
        out = deltas.get("battery_discharge", 0.0)
        add = _zero_trade()
        if charge > 0:
            if action == "charge":
                t["stock_grid"] += charge * price
                t["stock_grid_kwh"] += charge
                add["charged_grid_kwh"] = charge
                if full_charge:
                    t["fc_room"] += charge
            else:
                t["stock_solar"] += charge * max(sale, 0.0)
                add["charged_solar_kwh"] = charge
            t["stock_kwh"] += charge
        if out > 0:
            known = battery_kwh is not None and battery_kwh >= 0
            used = min(out if known else out / ROUND_TRIP, t["stock_kwh"]) if t["stock_kwh"] > 0 else 0.0
            share = used / t["stock_kwh"] if t["stock_kwh"] > 0 else 0.0
            cost_g, cost_s = t["stock_grid"] * share, t["stock_solar"] * share
            if not used:  # ukendt oprindelse (fx lige efter start): regn med købsprisen nu
                cost_g = (out if known else out / ROUND_TRIP) * price
            t["stock_grid"] -= t["stock_grid"] * share
            t["stock_grid_kwh"] -= t["stock_grid_kwh"] * share
            t["stock_solar"] -= t["stock_solar"] * share
            t["stock_kwh"] -= used
            if action == "discharge":
                sold = min(out, deltas.get("export", 0.0)) if export_known else out
            else:
                sold = 0.0
            house = out - sold
            frac_sold = sold / out
            add["sold_kwh"], add["house_kwh"] = sold, house
            add["income"] = sold * sale
            add["house_value"] = house * price
            add["cost_grid"] = cost_g * frac_sold
            add["cost_solar"] = cost_s * frac_sold
            add["house_cost"] = (cost_g + cost_s) * (1 - frac_sold)
            add["profit"] = add["income"] - add["cost_grid"] - add["cost_solar"]
        # Sol solgt, mens batteriet var fyldt med netstrøm fra "lad helt op": den kunne være gemt i stedet.
        # Prisen for valget er netstrømmens pris minus salgsprisen, solen fik.
        export = deltas.get("export", 0.0) if export_known else 0.0
        if battery_full and export > 0 and action != "discharge" and t["fc_room"] > 0 and t["stock_grid_kwh"] > 0.05:
            d = min(export, t["fc_room"])
            t["fc_room"] -= d
            per = t["stock_grid"] / t["stock_grid_kwh"]
            add["full_charge_kwh"] = d
            add["full_charge_cost"] = d * max(per - max(sale, 0.0), 0.0)
        # Hold lageret i takt med batteriets niveau (behold kr/kWh). Forskellen er lade/aflade-tab (eller, når SoC
        # halter efter måleren, en midlertidig forskel, der går ud igen) og bogføres til lagerets kr/kWh
        if battery_kwh is not None and battery_kwh >= 0:
            if t["stock_kwh"] > 0.01:
                per = (t["stock_grid"] + t["stock_solar"]) / t["stock_kwh"]
                lost = t["stock_kwh"] - battery_kwh
                if abs(lost) > 1e-9:
                    add["loss_kwh"] += lost
                    add["loss_cost"] += lost * per
                f = battery_kwh / t["stock_kwh"]
                t["stock_grid"] *= f
                t["stock_solar"] *= f
                t["stock_grid_kwh"] *= f
            elif battery_kwh > 0.05:   # ukendt indhold (fx første gang): regn med købsprisen nu – ingen gratis strøm
                t["stock_grid"] = battery_kwh * price
            t["stock_kwh"] = battery_kwh
        t["fc_room"] = min(t["fc_room"], t["stock_grid_kwh"])
        if any(add.values()):
            for b in TRADE_BUCKETS:
                for k, v in add.items():
                    t[b][k] = round(t[b].get(k, 0.0) + v, 4)
        return add

    def replace_today(self, rows: list[dict], now_local: datetime, last: dict[str, float] | None = None) -> dict:
        """Erstat dagens solcelle- og købstal med timerne fra langtidsstatistikken.

        Måned, år og total rettes med forskellen, så intet tælles dobbelt. `last` er målernes værdi
        ved slutningen af den sidste hele time – den løbende optælling fortsætter derfra.
        """
        self._roll(now_local)
        today, ym = now_local.date().isoformat(), now_local.strftime("%Y-%m")
        new = _zero_solar()
        for r in rows:
            if r["start"].date().isoformat() != today:
                continue
            for f, v in _hour_add(r).items():
                new[f] += v
        old = self.data["solar_days"].get(today) or self.data["solar"]["today"]
        diff = {f: new[f] - old.get(f, 0.0) for f in SOLAR_FIELDS}
        for t in (self.data["solar"]["month"], self.data["solar"]["year"], self.data["solar"]["total"],
                  self.data["solar_months"].setdefault(ym, _zero_solar())):
            for f, v in diff.items():
                t[f] = round(max(t.get(f, 0.0) + v, 0.0), 4)
        rounded = {f: round(v, 4) for f, v in new.items()}
        self.data["solar"]["today"] = dict(rounded)
        self.data["solar_days"][today] = dict(rounded)
        self.data["export_pending"] = 0.0
        if last:
            self.data["last"].update({k: v for k, v in last.items() if v is not None})
        self._trim()
        return {"import_kwh": rounded["import_kwh"], "produced": rounded["produced"],
                "changed_import": round(diff["import_kwh"], 3)}

    def rebuild_solar(self, rows: list[dict], now_local: datetime,
                      last: dict[str, float] | None = None) -> dict:
        """Genberegn hele solcelleregnskabet ud fra historik pr. time.

        `rows`: [{"start": lokal datetime, "produced", "export", "import": kWh i timen (eller None),
                  "price": købspris, "sale": salgspris}]
        Erstatter dage, måneder og perioder (i dag/måned/år/total). `last` er målernes værdi
        ved slutningen af historikken, så den løbende optælling fortsætter derfra uden huller
        eller dobbelttælling.
        """
        buckets = {b: _zero_solar() for b in SOLAR_BUCKETS}
        days: dict[str, dict] = {}
        months: dict[str, dict] = {}
        today, ym, year = now_local.date().isoformat(), now_local.strftime("%Y-%m"), now_local.strftime("%Y")
        n_hours = no_price = 0
        first = None
        for r in sorted(rows, key=lambda x: x["start"]):
            t = r["start"]
            prod = max(r.get("produced") or 0.0, 0.0)
            exp_raw = r.get("export")
            exp = min(max(exp_raw, 0.0), prod) if exp_raw is not None else 0.0
            own = prod - exp
            imp = max(r.get("import") or 0.0, 0.0)
            if not (prod or imp):
                continue
            if r.get("price") is None:
                no_price += 1
            add = _hour_add(r)
            d, m = t.date().isoformat(), t.strftime("%Y-%m")
            targets = [days.setdefault(d, _zero_solar()), months.setdefault(m, _zero_solar()), buckets["total"]]
            if t.strftime("%Y") == year:
                targets.append(buckets["year"])
            if m == ym:
                targets.append(buckets["month"])
            if d == today:
                targets.append(buckets["today"])
            for tgt in targets:
                for f, v in add.items():
                    tgt[f] = tgt.get(f, 0.0) + v
            n_hours += 1
            first = first or d
        rnd = lambda x: {f: round(v, 4) for f, v in x.items()}  # noqa: E731
        self.data["solar"] = {b: rnd(v) for b, v in buckets.items()}
        self.data["solar_days"] = {k: rnd(v) for k, v in days.items()}
        self.data["solar_months"] = {k: rnd(v) for k, v in months.items()}
        self.data["day"], self.data["month"], self.data["year"] = today, ym, year
        self.data["export_pending"] = 0.0
        if last:
            self.data["last"].update({k: v for k, v in last.items() if v is not None})
        self._trim()
        summary = {
            "from": first, "hours": n_hours, "hours_without_price": no_price,
            **{f: round(buckets["total"][f], 2) for f in SOLAR_FIELDS},
        }
        self.data["solar_imported"] = {"at": now_local.isoformat(), **summary}
        return summary

    def trade(self, bucket: str) -> dict:
        t = self.data["battery_trade"]
        out = {k: round(v, 2) for k, v in t[bucket].items()}
        out["avg_cost_in_battery"] = round((t["stock_grid"] + t["stock_solar"]) / t["stock_kwh"], 3) \
            if t["stock_kwh"] > 0.05 else None
        out["stock_kwh"] = round(t["stock_kwh"], 2)
        return out

    def _trim(self) -> None:
        for key, keep in (("solar_days", KEEP_DAYS), ("solar_months", KEEP_MONTHS)):
            d = self.data[key]
            for old in sorted(d)[:-keep]:
                del d[old]

    # --- Aflæsning --------------------------------------------------------
    def value(self, bucket: str, category: str | None = None) -> float:
        vals = self.data[bucket]
        if category:
            return round(vals.get(category, 0.0), 2)
        return round(sum(vals.get(c, 0.0) for c in SAVINGS_CATEGORIES), 2)

    def solar(self, bucket: str, field: str | None = None) -> float:
        s = self.data["solar"][bucket]
        if field:
            return round(s.get(field, 0.0), 2)
        return round(s.get("self_value", 0.0) + s.get("export_income", 0.0), 2)

    def solar_attrs(self, bucket: str) -> dict:
        s = self.data["solar"][bucket]
        return {f: round(s.get(f, 0.0), 2) for f in SOLAR_FIELDS}

    def solar_history(self) -> dict:
        def rows(d: dict) -> list[dict]:
            return [{"period": k, **{f: round(v.get(f, 0.0), 2) for f in SOLAR_FIELDS}} for k, v in sorted(d.items())]
        return {"days": rows(self.data["solar_days"]), "months": rows(self.data["solar_months"])}


# Andel af årets solproduktion pr. måned i Danmark (jan–dec, sum = 1)
SOLAR_MONTH_SHARE = (0.02, 0.04, 0.08, 0.12, 0.14, 0.14, 0.14, 0.12, 0.09, 0.06, 0.03, 0.02)


def _season_share(start, end) -> float:
    """Hvor stor en del af et normalt solår perioden start–end (inkl.) dækker."""
    from calendar import monthrange
    from datetime import timedelta
    share, d = 0.0, start
    while d <= end:
        days_in = monthrange(d.year, d.month)[1]
        share += SOLAR_MONTH_SHARE[d.month - 1] / days_in
        d += timedelta(days=1)
    return share


def roi(calc: "SavingsCalculator", investment: float | None, now_local: datetime) -> dict | None:
    """Tilbagebetaling af solcelleanlægget: hvor stor en del af prisen strømmen har tjent hjem."""
    if not investment or investment <= 0:
        return None
    earned = calc.solar("total")
    first = (calc.data.get("solar_imported") or {}).get("from")
    days = sorted(calc.data.get("solar_days") or {})
    months = sorted(calc.data.get("solar_months") or {})
    if not first and months:
        first = f"{months[0]}-01"
    if not first and days:
        first = days[0]
    out = {
        "investment": round(investment, 0),
        "earned": round(earned, 2),
        "remaining": round(max(investment - earned, 0.0), 2),
        "since": first,
        "per_year": None, "payback_years": None, "payback_year": None,
    }
    if first:
        start = datetime.fromisoformat(first).date()
        n_days = (now_local.date() - start).days + 1
        # Årlig værdi anslås ud fra solens fordeling over året i Danmark, så en sommer
        # ikke ser ud som et helt år. Kræver mindst en måneds data.
        covered = _season_share(start, now_local.date())
        if n_days >= 30 and covered > 0.02 and earned > 0:
            per_year = earned / covered
            out["per_year"] = round(per_year, 0)
            out["payback_years"] = round(investment / per_year, 1)
            left = max(investment - earned, 0.0) / per_year
            out["payback_year"] = int(now_local.year + (now_local.timetuple().tm_yday / 365) + left)
    return out


def import_price(s: dict) -> float | None:
    """Gennemsnitlig pris for den købte strøm (kr/kWh)."""
    kwh = s.get("import_kwh", 0.0)
    return round(s.get("import_cost", 0.0) / kwh, 3) if kwh > 0.05 else None
