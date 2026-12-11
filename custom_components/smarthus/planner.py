"""Ren planlægningslogik (ingen Home Assistant-afhængigheder, så den kan testes)."""

from __future__ import annotations

import math

from dataclasses import dataclass, field
from datetime import date, datetime, timedelta, tzinfo


@dataclass(frozen=True)
class Slot:
    """Et pristidsrum (typisk 15 minutter)."""

    start: datetime  # UTC
    end: datetime  # UTC
    spot: float  # kr/kWh, rå spotpris
    price: float  # kr/kWh, samlet købspris inkl. tariffer, afgifter og evt. moms
    sale: float  # kr/kWh, salgspris for eksport

    @property
    def hours(self) -> float:
        return (self.end - self.start).total_seconds() / 3600


def slots_in(slots: list[Slot], start: datetime, end: datetime) -> list[Slot]:
    """Tidsrum der starter inden for [start, end)."""
    return [s for s in slots if start <= s.start < end]


def find_slot(slots: list[Slot], when: datetime) -> Slot | None:
    for s in slots:
        if s.start <= when < s.end:
            return s
    return None


def _count(slots: list[Slot], hours: float) -> int:
    if not slots or hours <= 0:
        return 0
    return max(1, round(hours / slots[0].hours))


def cheapest(slots: list[Slot], hours: float, *, contiguous: bool = False,
             most_expensive: bool = False, key=None) -> list[Slot]:
    """Vælg de billigste (eller dyreste) tidsrum svarende til `hours` timer (efter købspris, eller `key`)."""
    key = key or (lambda s: s.price)
    n = _count(slots, hours)
    if n == 0:
        return []
    if n >= len(slots):
        return list(slots)
    sign = -1 if most_expensive else 1
    if not contiguous:
        chosen = sorted(slots, key=lambda s: (sign * key(s), s.start))[:n]
        return sorted(chosen, key=lambda s: s.start)
    ordered = sorted(slots, key=lambda s: s.start)
    best_i, best_val = 0, None
    window = sum(key(s) for s in ordered[:n])
    for i in range(len(ordered) - n + 1):
        if i > 0:
            window += key(ordered[i + n - 1]) - key(ordered[i - 1])
        # Kun ægte sammenhængende blokke (ingen huller i data)
        if ordered[i + n - 1].end - ordered[i].start > timedelta(hours=hours) + timedelta(minutes=1):
            continue
        val = sign * window
        if best_val is None or val < best_val:
            best_i, best_val = i, val
    return ordered[best_i:best_i + n]


EV_MIN_BLOCK_H = 1.0   # elbilen lader i sammenhængende blokke på mindst 1 time (ingen korte pauser)


def cheapest_blocks(slots: list[Slot], hours: float, min_block_h: float = EV_MIN_BLOCK_H, *,
                    min_gap_h: float = 0.0, most_expensive: bool = False, key=None) -> list[Slot]:
    """De billigste (eller dyreste) tidsrum svarende til `hours` – men kun i sammenhængende blokke på
    mindst `min_block_h`, og med en pause på mindst `min_gap_h` mellem to blokke.

    Med kvarterpriser vælger en ren "billigste kvarterer" ofte enkelte kvarterer fra, så laderen eller
    batteriet starter og stopper. Her findes den billigste plan, der overholder blok- og pauselængden
    (dynamisk programmering over tid, valgte kvarterer og blokkens/pausens længde). Er der ikke plads til
    det, prøves uden krav til pausen, og ellers bruges de billigste kvarterer.
    """
    ordered = sorted(slots, key=lambda x: x.start)
    n = _count(ordered, hours)
    if n == 0:
        return []
    if n >= len(ordered):
        return list(ordered)
    sign = -1.0 if most_expensive else 1.0
    key = key or (lambda s: s.price)
    res = (ordered[0].end - ordered[0].start).total_seconds() / 3600 or 0.25
    m = max(1, min(n, int(round(min_block_h / res))))
    mg = max(0, int(round(min_gap_h / res)))
    INF = float("inf")
    # Tilstand: ("b", r) = i en blok på r kvarterer (r = m: lang nok)
    #           ("g", q) = i en pause på q kvarterer (q = mg: lang nok – en ny blok må starte)
    free = ("g", mg)
    f: dict = {(0, free): 0.0}
    back: list[dict] = []
    for i, sl in enumerate(ordered):
        # Hul i priserne: en lang nok blok slutter, og pausen tæller som holdt. En for kort blok må ikke stoppe her.
        gap = i > 0 and sl.start != ordered[i - 1].end
        g: dict = {}
        b: dict = {}

        def put(key, v, prev, took):
            if v < g.get(key, INF):
                g[key], b[key] = v, (prev, took)

        for (k, st), cur in f.items():
            kind, x = st
            if kind == "b" and x < m and gap:
                continue
            # Spring kvarteret over
            if kind == "b" and x == m:
                put((k, free if gap else ("g", min(1, mg))), cur, (k, st), False)
            elif kind == "g":
                put((k, free if gap else ("g", min(x + 1, mg))), cur, (k, st), False)
            # Vælg kvarteret
            if k < n:
                if kind == "b" and not gap:
                    put((k + 1, ("b", min(x + 1, m))), cur + sign * key(sl), (k, st), True)
                elif (kind == "b" and x == m) or (kind == "g" and (x == mg or gap)):
                    put((k + 1, ("b", min(1, m))), cur + sign * key(sl), (k, st), True)
        f = g
        back.append(b)
    ends = [(v, key) for key, v in f.items() if key[0] == n and (key[1][0] == "g" or key[1][1] == m)]
    if not ends:
        if mg:
            return cheapest_blocks(slots, hours, min_block_h, most_expensive=most_expensive, key=key)
        return cheapest(ordered, hours, most_expensive=most_expensive, key=key)
    key = min(ends)[1]
    chosen = []
    for i in range(len(ordered) - 1, -1, -1):
        prev, took = back[i][key]
        if took:
            chosen.append(ordered[i])
        key = prev
    return sorted(chosen, key=lambda x: x.start)


BATTERY_MIN_BLOCK_H = 1.0   # batteriet lader/aflader i blokke på mindst 1 time …
BATTERY_MIN_GAP_H = 1.0     # … med mindst 1 times pause imellem, så det ikke starter og stopper
BATTERY_ROUND_TRIP = 0.90   # ca. 10 % tab fra opladning til afladning


HEAT_MIN_BLOCK_H = 2   # en periode med ekstra eller mindre varme varer mindst 2 timer
HEAT_MAX_BLOCKS = 2    # højst to perioder pr. døgn – så setpunktet ikke svinger op og ned
PREHEAT_WINDOW_H = 5   # forvarmning ligger i timerne op til den dyre periode
PREHEAT_MIN_SPREAD = 0.3  # kr/kWh – forvarm kun, hvis det er tydeligt billigere end den dyre periode
PREHEAT_DISTANCE = 0.03   # kr/kWh pr. time før den dyre periode (varmen siver ud af huset)


def heating_blocks(slots: list[Slot], hours: float, tz: tzinfo, *, most_expensive: bool = False,
                   exclude: list[Slot] | None = None, max_blocks: int = HEAT_MAX_BLOCKS,
                   bias: dict | None = None, split_margin: float = 0.05) -> list[Slot]:
    """Vælg hele, sammenhængende timer til varmen – højst to perioder pr. døgn, hver mindst 2 timer.

    En varmepumpe skal ikke skifte setpunkt hvert kvarter. Derfor regnes der i hele klokketimer
    (gennemsnittet af timens kvarterer), og der vælges én eller to blokke med den billigste
    (eller dyreste) samlede pris.
    """
    n = int(round(hours))
    if n <= 0 or not slots:
        return []
    skip = {s.start for s in (exclude or [])}
    by_hour: dict[datetime, list[Slot]] = {}
    for s in sorted(slots, key=lambda x: x.start):
        h = s.start.astimezone(tz).replace(minute=0, second=0, microsecond=0)
        by_hour.setdefault(h, []).append(s)
    # Kun hele timer, der ikke allerede er brugt (fx til ekstra varme)
    hrs = [(h, q) for h, q in sorted(by_hour.items()) if not any(x.start in skip for x in q)]
    if not hrs:
        return []
    n = min(n, len(hrs))
    sign = -1 if most_expensive else 1
    price = [sign * sum(x.price for x in q) / len(q) + (bias or {}).get(h, 0.0) for h, q in hrs]

    def runs_ok(i: int, length: int) -> bool:
        """Timerne i..i+length-1 ligger lige efter hinanden (ingen huller)."""
        return all(hrs[k + 1][0] - hrs[k][0] <= timedelta(hours=1, minutes=1) for k in range(i, i + length - 1))

    def block(i: int, length: int) -> float:
        return sum(price[i:i + length])

    min_len = min(HEAT_MIN_BLOCK_H, n)
    best: tuple[float, list[tuple[int, int]]] | None = None
    # Én blok
    for i in range(len(hrs) - n + 1):
        if runs_ok(i, n):
            v = block(i, n)
            if best is None or v < best[0] - 1e-9:
                best = (v, [(i, n)])
    # To blokke med mindst én times mellemrum
    if max_blocks >= 2 and n >= 2 * min_len:
        for a in range(min_len, n - min_len + 1):
            b = n - a
            for i in range(len(hrs) - a + 1):
                if not runs_ok(i, a):
                    continue
                va = block(i, a)
                for j in range(i + a + 1, len(hrs) - b + 1):
                    if runs_ok(j, b):
                        v = va + block(j, b)
                        # En opdeling skal være tydeligt bedre end én samlet blok
                        if best is None or v < best[0] - split_margin * n:
                            best = (v, [(i, a), (j, b)])
    if best is None:
        return []
    out: list[Slot] = []
    for i, length in best[1]:
        for _, q in hrs[i:i + length]:
            out += q
    return sorted(out, key=lambda s: s.start)


NIGHT_FROM_H, NIGHT_TO_H = 18, 8   # én ladenat: fra kl. 18 til kl. 8 næste morgen


def _merge_night_charge(plan: Plan, slots: list[Slot], now: datetime, tz: tzinfo, settings: dict | None = None) -> None:
    """Ladetimerne vælges pr. døgn. Når morgendagens priser kommer, kan i aftes ladetimer (fx 23–24) og
    nattens (fx 02–05) blive valgt hver for sig, selv om batteriet kun skal lades én gang i nat.
    Vælg derfor nattens ladetimer igen samlet: de billigste blokke fra kl. 18 til kl. 8. Natten får de timer,
    der skal til ("Timer at lade" – ved "lad helt op" timerne til et fuldt batteri), også selv om døgnet
    havde lagt nogle af dem sidst på dagen efter (dem til næste nat)."""
    local = now.astimezone(tz)
    first = local.replace(hour=NIGHT_FROM_H, minute=0, second=0, microsecond=0)
    if local.hour < NIGHT_TO_H:
        first -= timedelta(days=1)
    start = first.astimezone(now.tzinfo or tz)
    end = (first + timedelta(hours=24 - NIGHT_FROM_H + NIGHT_TO_H)).astimezone(now.tzinfo or tz)
    night = [s for s in slots if start <= s.start < end]
    if not night or max(s.end for s in night) < end:
        return                                  # nattens priser kendes ikke helt endnu
    st = settings or {}
    if "battery_charge_from" in st and "battery_charge_to" in st:   # kun inden for kundens ladetidsrum
        night = in_window(night, tz, float(st["battery_charge_from"]), float(st["battery_charge_to"]))
    chosen = [s for s in plan.battery_charge if start <= s.start < end]
    midnight = (first + timedelta(days=1)).replace(hour=0)
    # Natten lader til det døgn, den går forud for. Har det døgn ladetimer (også kun sidst på aftenen,
    # fordi de var billigst – fx kl. 21–24 efter midnat), skal natten stadig have sine timer.
    day_end = (midnight + timedelta(days=1)).astimezone(now.tzinfo or tz)
    if not any(start <= s.start < day_end for s in plan.battery_charge):
        return
    hrs = lambda xs: sum((x.end - x.start).total_seconds() for x in xs) / 3600  # noqa: E731
    quota = max(hrs([s for s in chosen if s.start < midnight]), hrs([s for s in chosen if s.start >= midnight]),
                float((settings or {}).get("battery_charge_hours") or 0))
    pick = cheapest_blocks(night, quota, BATTERY_MIN_BLOCK_H, min_gap_h=BATTERY_MIN_GAP_H)
    keep = [s for s in plan.battery_charge if not (start <= s.start < end)]
    plan.battery_charge = sorted(keep + pick, key=lambda s: s.start)
    plan.battery_discharge = [s for s in plan.battery_discharge if s not in pick]


def prune_charge(charge: list[Slot], slots: list[Slot], now: datetime, min_spread: float) -> list[Slot]:
    """Fjern ladeblokke, der ikke kan betale sig: strømmen fra en blok bruges i timerne frem til næste
    ladeblok. Er de dyreste af de timer (lige så lang tid som blokken) ikke mindst "min. prisforskel" dyrere
    end blokkens pris inkl. tab, købes der hellere direkte fra nettet, når strømmen skal bruges.

    Ellers kan en flad nat give flere små opladninger til ca. 2,0 kr, der bare bruges en time senere til
    2,0–2,2 kr – det koster mere i tab, end det sparer. Gennemgås bagfra, så en blok, der falder væk,
    lægger sine timer til den forrige bloks."""
    if not charge:
        return charge
    ordered = sorted(charge, key=lambda s: s.start)
    blocks: list[list[Slot]] = []
    for sl in ordered:
        if blocks and sl.start == blocks[-1][-1].end:
            blocks[-1].append(sl)
        else:
            blocks.append([sl])
    future = sorted((s for s in slots if s.end > now), key=lambda s: s.start)
    keep: list[list[Slot]] = []
    next_start = None
    for blk in reversed(blocks):
        end = blk[-1].end
        window = [s for s in future if s.start >= end and (next_start is None or s.start < next_start)
                  and s not in charge]
        if not window:
            keep.append(blk)                         # ingen priser bagefter endnu: behold
            next_start = blk[0].start
            continue
        n = len(blk)
        top = sorted(window, key=lambda s: s.price, reverse=True)[:n]
        value = sum(s.price for s in top) / len(top)
        cost = sum(s.price for s in blk) / n / BATTERY_ROUND_TRIP
        if value - cost >= min_spread:
            keep.append(blk)
            next_start = blk[0].start
    return sorted((s for blk in keep for s in blk), key=lambda s: s.start)


def local_days(slots: list[Slot], tz: tzinfo) -> dict[str, list[Slot]]:
    """Grupper tidsrum pr. lokal dato."""
    days: dict[str, list[Slot]] = {}
    for s in slots:
        key = s.start.astimezone(tz).date().isoformat()
        days.setdefault(key, []).append(s)
    return days


def heating_outdoor_ok(temp: float, limit: float, was_ok: bool, hysteresis: float = 1.0) -> bool:
    """Varmestyringen er aktiv, når udetemperaturen er under grænsen.
    Slås fra ved grænsen og til igen, når det er `hysteresis` grader koldere (undgår at hoppe)."""
    if temp >= limit:
        return False
    if temp < limit - hysteresis:
        return True
    return was_ok


def in_window(slots: list[Slot], tz: tzinfo, start_h: float, end_h: float) -> list[Slot]:
    """Tidsrum inden for et dagligt tidsvindue, fx 22–6 (går over midnat) eller 0–24 (hele døgnet)."""
    if end_h - start_h >= 24 or start_h == end_h:
        return list(slots)
    out = []
    for s in slots:
        lt = s.start.astimezone(tz)
        h = lt.hour + lt.minute / 60
        ok = start_h <= h < end_h if start_h < end_h else (h >= start_h or h < end_h)
        if ok:
            out.append(s)
    return out


def avg(slots: list[Slot]) -> float | None:
    return sum(s.price for s in slots) / len(slots) if slots else None


def merge_periods(slots: list[Slot], tz: tzinfo) -> list[str]:
    """Saml tidsrum til læsbare perioder, fx '02:00–05:00'."""
    out: list[str] = []
    cur_start = cur_end = None
    for s in sorted(slots, key=lambda x: x.start):
        if cur_end is not None and s.start == cur_end:
            cur_end = s.end
            continue
        if cur_start is not None:
            out.append(_fmt(cur_start, cur_end, tz))
        cur_start, cur_end = s.start, s.end
    if cur_start is not None:
        out.append(_fmt(cur_start, cur_end, tz))
    return out


def _fmt(a: datetime, b: datetime, tz: tzinfo) -> str:
    la, lb = a.astimezone(tz), b.astimezone(tz)
    day = la.strftime("%d/%m")
    return f"{day} {la:%H:%M}–{lb:%H:%M}"


EV_DEFAULTS = {
    "hours": 4.0,
    "ready_hour": 7.0,
    "target_soc": 80.0,
    "battery_capacity": 60.0,
    "charge_power": 11.0,
    "solar_min_a": 6.0,
    "solar_max_a": 16.0,
    "solar_start_kw": 4.0,
    "extra_hours": 2.0,
}


def car_settings(settings: dict, cid: str) -> dict:
    """Indstillinger for én bil. Nøglerne hedder fx 'ev_target_soc' eller 'ev_tesla_target_soc'."""
    return {k: float(settings.get(f"{cid}_{k}", settings.get(f"ev_{k}", v))) for k, v in EV_DEFAULTS.items()}


@dataclass
class CarInput:
    cid: str
    name: str = "Elbil"
    soc: float | None = None
    force: bool = False
    connected: bool = True   # False = bilen sidder ikke i laderen
    charged_h: float = 0.0   # uden SoC: timer der allerede er ladet frem mod dette klar-tidspunkt
    ready_date: date | None = None  # fast dag for "klar kl." (None = næste gang klokken er der)
    earliest: datetime | None = None  # tidligste start (fx "i morgen" = fra midnat)
    deadline: datetime | None = None  # fast slutning på perioden (i dag/i morgen/begge dage) – erstatter klar kl.
    horizon: bool = False  # "billigste i sigte": ingen deadline – alle kendte priser
    extra_h: float = 0.0   # ekstra ladetid, når bilen selv stopper ved sit lademål (sikkerhedsmargin)
    was_on_slot: datetime | None = None  # bilen lader allerede (i denne time) – timen gøres færdig
    held: tuple = ()  # "billigste i sigte": timerne fra den seneste plan med alle priser – holdes til nye priser kommer


@dataclass
class EvPlan:
    """Plan for én elbil."""

    cid: str
    name: str = "Elbil"
    slots: list[Slot] = field(default_factory=list)
    on: bool = False
    hours_needed: float | None = None
    target_reached: bool = False
    soc: float | None = None
    energy: float | None = None  # kWh fra nettet
    cost_now: float | None = None  # kr hvis der lades med det samme
    cost_planned: float | None = None  # kr i de planlagte billigste timer
    limited: bool = False  # plads blev begrænset af maks. samlet ladeeffekt
    connected: bool = True  # False = ikke tilsluttet laderen – ingen plan, kun hvad opladningen ville koste
    short_of_time: bool = False  # der er ikke tid nok til at nå målet inden klar-tidspunktet
    soc_at_ready: float | None = None  # forventet batteriniveau ved klar-tidspunktet
    ready_at: datetime | None = None
    done_at: datetime | None = None  # forventet færdig: slutningen af den sidste planlagte ladetime
    cost_horizon: float | None = None  # kr i de billigste kendte timer uden frist ("billigste i sigte")
    waiting_for_prices: bool = False  # perioden går ud over de kendte priser – venter på nye priser


@dataclass
class Plan:
    """Resultat af én planlægning."""

    current: Slot | None = None
    day_avg: float | None = None
    battery_charge: list[Slot] = field(default_factory=list)
    battery_discharge: list[Slot] = field(default_factory=list)
    battery_hold: list[Slot] = field(default_factory=list)   # batteriet gemmes til de dyre timer
    battery_use: list[Slot] = field(default_factory=list)    # skøn: batteriet dækker huset
    battery_solar: list[Slot] = field(default_factory=list)  # skøn: solens overskud lader batteriet
    solar_cover: list[Slot] = field(default_factory=list)    # skøn: solen dækker huset alene
    battery_action: str = "normal"
    solar_curtail: bool = False
    evs: dict[str, EvPlan] = field(default_factory=dict)
    hotwater_slots: list[Slot] = field(default_factory=list)
    hotwater_on: bool = False
    heating_boost: list[Slot] = field(default_factory=list)
    heating_reduce: list[Slot] = field(default_factory=list)
    heating_mode: str = "normal"
    cheap_now: bool = False
    expensive_now: bool = False

    # Genveje til den første bil (bagudkompatibelt)
    def _first(self) -> EvPlan:
        return next(iter(self.evs.values()), EvPlan("ev"))

    @property
    def ev_slots(self) -> list[Slot]:
        return self._first().slots

    @property
    def ev_on(self) -> bool:
        return self._first().on

    @property
    def ev_hours_needed(self) -> float | None:
        return self._first().hours_needed

    @property
    def ev_target_reached(self) -> bool:
        return self._first().target_reached

    @property
    def ev_energy(self) -> float | None:
        return self._first().energy

    @property
    def ev_cost_now(self) -> float | None:
        return self._first().cost_now

    @property
    def ev_cost_planned(self) -> float | None:
        return self._first().cost_planned


def _blocks_of(slots: list[Slot]) -> list[list[Slot]]:
    out: list[list[Slot]] = []
    for s in sorted(slots, key=lambda x: x.start):
        if out and s.start == out[-1][-1].end:
            out[-1].append(s)
        else:
            out.append([s])
    return out


def _avg(slots: list[Slot]) -> float:
    return sum(x.price for x in slots) / len(slots)


def _hours_of(slots: list[Slot]) -> int:
    return round(sum((x.end - x.start).total_seconds() for x in slots) / 3600)


def _preheat(slots: list[Slot], n: int, tz: tzinfo, peak: list[Slot], taken: list[Slot]) -> list[Slot]:
    """De billigste n hele timer inden for 5 timer før en dyr periode – tæt på perioden foretrækkes."""
    start = peak[0].start
    skip = {x.start for x in taken}
    cand = [s for s in slots if start - timedelta(hours=PREHEAT_WINDOW_H) <= s.start < start and s.start not in skip]
    bias = {}
    for s in cand:
        h = s.start.astimezone(tz).replace(minute=0, second=0, microsecond=0)
        bias[h] = (start - h).total_seconds() / 3600 * PREHEAT_DISTANCE
    pre = heating_blocks(cand, n, tz, max_blocks=1, bias=bias)
    # Kun hvis det er tydeligt billigere end den dyre periode
    return pre if pre and _avg(pre) <= _avg(peak) - PREHEAT_MIN_SPREAD else []


def heating_with_preheat(slots: list[Slot], hours: float, tz: tzinfo, reduce: list[Slot]) -> list[Slot]:
    """Ekstra varme lige op til de dyre spareperioder (forvarmning), resten i de billigste timer.

    Varme gemt i huset holder kun nogle timer. Har dagen to dyre perioder (fx morgen og aften),
    forvarmes der før dem begge, og timerne deles mellem dem. Med én dyr periode lægges op til
    halvdelen af timerne (mindst 2) før den, og resten i døgnets billigste timer. Forvarmning sker
    kun, når timerne før er tydeligt billigere end sparetimerne.
    """
    n = int(round(hours))
    if n <= 0:
        return []
    peaks = sorted(_blocks_of(reduce), key=_avg, reverse=True)[:HEAT_MAX_BLOCKS]
    pre: list[Slot] = []
    pre_blocks = 0
    if len(peaks) >= 2 and n >= 2 * HEAT_MIN_BLOCK_H:
        # To dyre perioder: del timerne mellem forvarmningerne (den dyreste får evt. den ekstra time)
        first = (n + 1) // 2
        for peak, k in ((peaks[0], first), (peaks[1], n - first)):
            got = _preheat(slots, k, tz, peak, reduce + pre)
            if got:
                pre += got
                pre_blocks += 1
    elif peaks:
        got = _preheat(slots, min(n, max(HEAT_MIN_BLOCK_H, n // 2)), tz, peaks[0], reduce)
        if got:
            pre, pre_blocks = got, 1
    rest_h = n - (_hours_of(pre) if pre else 0)
    rest: list[Slot] = []
    if rest_h > 0:
        left = HEAT_MAX_BLOCKS - pre_blocks
        if left > 0:
            rest = heating_blocks(slots, rest_h, tz, exclude=pre + reduce, max_blocks=left)
    return sorted(pre + rest, key=lambda s: s.start)


AUTO_PEAK_ABS = 0.25     # kr/kWh – en dyr top ligger mindst så meget over dagens gennemsnit …
AUTO_PEAK_REL = 0.15     # … eller 15 % over (det største af de to)
AUTO_MAX_BLOCK_H = 4     # højst 4 sparetimer i træk – så huset ikke bliver for koldt


def auto_heating(reduce_slots: list[Slot], boost_slots: list[Slot], tz: tzinfo) -> tuple[list[Slot], list[Slot]]:
    """Automatisk varmeplan ud fra dagens priser: (ekstra varme, sparetimer).

    Dyre toppe (timer et godt stykke over dagens gennemsnit) bliver sparetimer – højst to toppe og
    højst 4 timer hver. Før hver top forvarmes i lige så mange af de billigste timer, hvis det er
    tydeligt billigere. En dag uden tydelige toppe giver ingen plan – så er der intet at flytte.
    """
    by_hour: dict[datetime, list[Slot]] = {}
    for s in sorted(reduce_slots, key=lambda x: x.start):
        by_hour.setdefault(s.start.astimezone(tz).replace(minute=0, second=0, microsecond=0), []).append(s)
    hours = sorted(by_hour)
    if len(hours) < 4:
        return [], []
    price = {h: _avg(by_hour[h]) for h in hours}
    mean = sum(price.values()) / len(price)
    thr = mean + max(AUTO_PEAK_ABS, AUTO_PEAK_REL * mean)
    runs: list[list[datetime]] = []
    for h in hours:
        if price[h] >= thr:
            if runs and h - runs[-1][-1] <= timedelta(hours=1, minutes=1):
                runs[-1].append(h)
            else:
                runs.append([h])
    peaks: list[list[datetime]] = []
    for run in runs:
        if len(run) == 1:
            # En enkelt dyr time: tag den dyreste nabo med, hvis den er over gennemsnittet (mindst 2 timer)
            i = hours.index(run[0])
            nb = [hours[j] for j in (i - 1, i + 1) if 0 <= j < len(hours)
                  and abs(hours[j] - run[0]) <= timedelta(hours=1, minutes=1) and price[hours[j]] >= mean]
            if not nb:
                continue
            run = sorted(run + [max(nb, key=lambda x: price[x])])
        if len(run) > AUTO_MAX_BLOCK_H:
            k = AUTO_MAX_BLOCK_H
            i = max(range(len(run) - k + 1), key=lambda i: sum(price[h] for h in run[i:i + k]))
            run = run[i:i + k]
        peaks.append(run)
    peaks = sorted(peaks, key=lambda r: sum(price[h] for h in r) / len(r), reverse=True)[:HEAT_MAX_BLOCKS]
    reduce = sorted((s for r in peaks for h in r for s in by_hour[h]), key=lambda s: s.start)
    boost: list[Slot] = []
    for r in peaks:
        peak = [s for h in r for s in by_hour[h]]
        boost += _preheat(boost_slots, len(r), tz, peak, reduce + boost)
    return sorted(boost, key=lambda s: s.start), reduce


def _percentile(values: list[float], q: float) -> float:
    vals = sorted(values)
    if not vals:
        return 0.0
    k = (len(vals) - 1) * q
    lo = int(k)
    hi = min(lo + 1, len(vals) - 1)
    return vals[lo] + (vals[hi] - vals[lo]) * (k - lo)


def build_plan(slots: list[Slot], now: datetime, tz: tzinfo, settings: dict,
               soc: float | None = None, ev_force: bool = False,
               ev_soc: float | None = None, cars: list[CarInput] | None = None, battery_full: bool = False) -> Plan:
    """Byg den samlede plan for alle moduler ud fra priserne."""
    plan = Plan()
    if cars is None:
        cars = [CarInput("ev", "Elbil", soc=ev_soc, force=ev_force)]
    if not slots:
        plan.evs = {c.cid: EvPlan(c.cid, c.name) for c in cars}
        return plan
    plan.current = find_slot(slots, now)
    days = local_days(slots, tz)
    today_key = now.astimezone(tz).date().isoformat()
    today = days.get(today_key, [])
    plan.day_avg = avg(today)

    if plan.current and today:
        prices = [s.price for s in today]
        plan.cheap_now = plan.current.price <= _percentile(prices, 0.25)
        plan.expensive_now = plan.current.price >= _percentile(prices, 0.75)

    # Daglige planer (i dag + i morgen hvis kendt)
    for key in sorted(days):
        if key < today_key:
            continue
        d = days[key]
        g = lambda k, dflt: float(settings.get(k, dflt))  # noqa: E731
        win = lambda name: in_window(d, tz, g(f"{name}_from", 0), g(f"{name}_to", 24))  # noqa: E731
        # Batteri: lad i de billigste timer, når strømmen er mindst "min. prisforskel" mere værd i husets dyre
        # timer (købspris). Sælg kun til nettet i timer, hvor SALGSPRISEN slår ladeprisen inkl. tab med samme
        # margin – ellers er strømmen mere værd i huset, og batteriet dækker bare forbruget.
        ch = cheapest_blocks(win("battery_charge"), settings["battery_charge_hours"], BATTERY_MIN_BLOCK_H,
                             min_gap_h=BATTERY_MIN_GAP_H)
        pool = [s for s in win("battery_discharge") if s not in ch]
        dear = cheapest(pool, settings["battery_discharge_hours"], most_expensive=True)
        full = bool(settings.get("battery_full_charge"))   # "lad helt op": lad i de billigste timer uanset prisforskel
        if ch and (full or (dear and (avg(dear) or 0) - (avg(ch) or 0) >= settings["battery_min_spread"])):
            plan.battery_charge += ch
            cost = (avg(ch) or 0) / BATTERY_ROUND_TRIP
            sellable = [s for s in pool if s.sale - cost >= settings["battery_min_spread"]] \
                if settings.get("battery_sell", True) else []          # "sælg fra batteriet" slået fra
            plan.battery_discharge += cheapest_blocks(sellable, settings["battery_discharge_hours"], BATTERY_MIN_BLOCK_H,
                                                      min_gap_h=BATTERY_MIN_GAP_H, most_expensive=True,
                                                      key=lambda s: s.sale)
        # Varmt vand: sammenhængende billigste blok
        plan.hotwater_slots += cheapest(win("hotwater"), settings["hotwater_hours"], contiguous=True)
        # Varme: sænk i dyreste timer, hæv i billigste – og forvarm huset op til den dyre periode.
        # Altid hele, sammenhængende timer, så varmepumpens setpunkt ikke svinger.
        if settings.get("heating_auto"):
            # Automatisk: antal timer og placering vælges ud fra dagens priser
            boost, reduce = auto_heating(win("heating_reduce"), win("heating_boost"), tz)
            if settings["heating_reduce_degrees"] <= 0:
                reduce = []
            if settings["heating_boost_degrees"] <= 0:
                boost = []
        else:
            # Sparetimer: gerne to perioder, når dagen har to dyre toppe (fx morgen og aften)
            reduce = heating_blocks(win("heating_reduce"), settings["heating_reduce_hours"], tz,
                                    most_expensive=True, split_margin=0.0) if settings["heating_reduce_degrees"] > 0 else []
            boost = heating_with_preheat(win("heating_boost"), settings["heating_boost_hours"], tz, reduce)
        plan.heating_reduce += reduce
        plan.heating_boost += boost

    _merge_night_charge(plan, slots, now, tz, settings)
    if not settings.get("battery_full_charge"):
        plan.battery_charge = prune_charge(plan.battery_charge, slots, now, float(settings["battery_min_spread"]))
    plan.evs = plan_cars(slots, now, tz, settings, cars)

    cur = plan.current
    if cur:
        # Eksport stoppes, når salgsprisen er under grænsen, og starter selv igen over den
        export_min = float(settings.get("solar_export_min_price", 0.0))
        if cur in plan.battery_charge and (soc is None or soc < settings["battery_max_soc"]) and not battery_full:
            plan.battery_action = "charge"
        elif cur in plan.battery_discharge and (soc is None or soc > settings["battery_min_soc"]):
            plan.battery_action = "discharge"
        elif cur.sale < export_min and (soc is None or soc < settings["battery_max_soc"]):
            plan.battery_action = "charge"  # for lav salgspris: gem strømmen selv
        plan.solar_curtail = cur.sale < export_min
        plan.hotwater_on = cur in plan.hotwater_slots
        if cur in plan.heating_boost:
            plan.heating_mode = "boost"
        elif cur in plan.heating_reduce:
            plan.heating_mode = "reduce"
    return plan


def _next_ready(now: datetime, tz: tzinfo, ready_hour: int) -> datetime:
    local_now = now.astimezone(tz)
    ready = local_now.replace(hour=ready_hour % 24, minute=0, second=0, microsecond=0)
    if local_now >= ready:
        ready += timedelta(days=1)
    return ready


def car_ready(now: datetime, tz: tzinfo, ready_hour: int, ready_date: date | None = None,
              horizon: bool = False, slots: list[Slot] | None = None) -> datetime:
    """Bilens klar-tidspunkt: den valgte dag kl. ready_hour – eller næste gang klokken er der.

    En valgt dag er en fast dato, så "i morgen" ikke flytter sig, når nye priser kommer eller
    døgnet skifter. Når tidspunktet er passeret, gælder "næste gang" igen.
    """
    if horizon and slots:
        # Billigste i sigte: frem til sidste kendte pris – rykker frem, når nye priser kommer
        last = max(s.end for s in slots)
        if last > now:
            return last
    if ready_date is not None:
        r = datetime(ready_date.year, ready_date.month, ready_date.day, ready_hour % 24, tzinfo=tz)
        if r > now:
            return r
    return _next_ready(now, tz, ready_hour)


def plan_cars(slots: list[Slot], now: datetime, tz: tzinfo, settings: dict,
              cars: list[CarInput]) -> dict[str, EvPlan]:
    """Planlæg alle elbiler. Med maks. samlet ladeeffekt får bilen med det
    tidligste klar-tidspunkt førsteret til de billigste timer."""
    max_kw = float(settings.get("ev_max_total_power", 0) or 0)
    used: dict[datetime, float] = {}
    order = sorted(cars, key=lambda c: c.deadline if c.deadline and c.deadline > now else
                   car_ready(now, tz, int(car_settings(settings, c.cid)["ready_hour"]), c.ready_date, c.horizon, slots))
    result: dict[str, EvPlan] = {}
    for car in order:
        cs = car_settings(settings, car.cid)
        kw = max(cs["charge_power"], 0.1)
        ep = EvPlan(car.cid, car.name, soc=car.soc)
        ready = car.deadline if car.deadline and car.deadline > now else \
            car_ready(now, tz, int(cs["ready_hour"]), car.ready_date, car.horizon, slots)
        earliest = car.earliest if car.earliest and car.earliest > now else None
        ep.ready_at = ready
        if car.horizon and not (car.deadline and car.deadline > now) and slots and not car.force:
            # "Billigste i sigte" før morgendagens priser kommer (ca. kl. 13): de kendte priser slutter ved midnat,
            # og så ville bilen lade i dagens dyreste timer. Vent på priserne – til kl. 18 (så lades der i aften,
            # hvis de stadig ikke er kommet)
            loc = now.astimezone(tz)
            midnight = datetime(loc.year, loc.month, loc.day, tzinfo=tz) + timedelta(days=1)
            if max(s.end for s in slots) <= midnight and loc.hour < 18:
                held = sorted((s for s in slots if s.start in set(car.held) and s.end > now), key=lambda s: s.start)
                if held and car.connected:
                    # Planen fra i aftes (lavet med morgendagens priser) holder, til de nye priser kommer ca. kl. 13 –
                    # døgnskiftet ved midnat må ikke smide nattens billige timer væk
                    ep.waiting_for_prices = True
                    ep.connected = True
                    ep.slots = held
                    if car.soc is not None:
                        ep.hours_needed = ev_hours_needed(car.soc, cs)
                        ep.target_reached = ep.hours_needed <= 0
                    if not ep.target_reached:
                        ep.done_at = held[-1].end
                    _ev_costs(ep, slots, now, cs)
                    ep.on = (car.force or any(s.start <= now < s.end for s in held)) and not ep.target_reached
                    for s in held:
                        used[s.start] = used.get(s.start, 0.0) + kw
                    result[car.cid] = ep
                    continue
                ep.waiting_for_prices = True
                ep.connected = car.connected
                if car.soc is not None:
                    ep.hours_needed = ev_hours_needed(car.soc, cs)
                    ep.target_reached = ep.hours_needed <= 0
                ep.on = False
                _ev_costs(ep, slots, now, cs)
                result[car.cid] = ep
                continue
        # En bil uden for laderen styres ikke, men får stadig regnet prisen ud – så man kan se den på forhånd
        ep.connected = car.connected
        available = None
        if max_kw > 0 and car.connected:
            available = lambda s, kw=kw: used.get(s.start, 0.0) + kw <= max_kw + 1e-6  # noqa: E731
        if car.soc is None:
            # Uden batteriniveau: lad det antal timer, der mangler frem mod det næste klar-tidspunkt
            # (fra nu – timer der allerede er gået, kan ikke bruges)
            wanted = max(cs["hours"] + car.extra_h - car.charged_h, 0.0)
            ep.slots = ev_plan(slots, now, tz, wanted, int(cs["ready_hour"]), from_now=True,
                               available=available, ready_at=ready, earliest=earliest,
                               keep=car.was_on_slot) if wanted >= 0.125 else []
        else:
            ep.hours_needed = ev_hours_needed(car.soc, cs)
            wanted = round(ep.hours_needed + max(car.extra_h, 0.0), 2)
            ep.target_reached = wanted <= 0
            if not ep.target_reached:
                ep.slots = ev_plan(slots, now, tz, wanted, int(cs["ready_hour"]),
                                   from_now=True, available=available, ready_at=ready, earliest=earliest,
                                   keep=car.was_on_slot)
                # Er der tid nok til klar-tidspunktet? Ellers lades der hele tiden, og vi
                # fortæller, hvor langt bilen når
                hours_left = (ep.ready_at - (earliest or now)).total_seconds() / 3600
                if hours_left + 0.01 < ep.hours_needed:
                    ep.short_of_time = True
                    gain = hours_left * kw * CHARGE_EFFICIENCY / max(cs["battery_capacity"], 0.1) * 100
                    ep.soc_at_ready = round(min(car.soc + gain, cs["target_soc"]), 1)
        if ep.slots and wanted > 0:
            planned_h = sum(s.hours for s in ep.slots)
            ep.limited = available is not None and planned_h + 0.01 < wanted - 0.25
        if car.connected:
            for s in ep.slots:
                used[s.start] = used.get(s.start, 0.0) + kw
        if ep.slots and not ep.target_reached:
            ep.done_at = _done_at(ep.slots, now, (ep.hours_needed if ep.hours_needed is not None
                                                  else max(cs["hours"] - car.charged_h, 0.0)) if car.extra_h > 0 else None)
        elif not ep.slots and wanted > 0 and not ep.target_reached and slots:
            # Ingen plan endnu: perioden rækker ud over de kendte priser (fx morgendagens før kl. 13)
            ep.waiting_for_prices = max(s.end for s in slots) < ready
        _ev_costs(ep, slots, now, cs)
        ep.on = (car.force or any(s.start <= now < s.end for s in ep.slots)) and not ep.target_reached
        if not car.connected:
            ep.on, ep.slots, ep.limited = False, [], False   # kun prisen: intet planlagt, intet tændes
        result[car.cid] = ep
    # Bevar bilernes oprindelige rækkefølge
    return {c.cid: result[c.cid] for c in cars}


def _done_at(plan: list[Slot], now: datetime, hours: float | None) -> datetime | None:
    """Hvornår målet forventes nået: når de første `hours` timer af planen er ladet
    (ekstra sikkerhedstid lægges efter og tæller ikke med). None = slutningen af planen."""
    seq = sorted(plan, key=lambda s: s.start)
    if hours is None:
        return seq[-1].end
    if hours <= 0:
        return None          # målet er (skønsmæssigt) nået – kun sikkerhedstiden er tilbage
    left = hours
    for s in seq:
        h = (s.end - max(s.start, now)).total_seconds() / 3600 if s.end > now else 0.0
        if h >= left - 1e-6:
            return max(s.start, now) + timedelta(hours=left) if h > left + 1e-6 else s.end
        left -= h
    return seq[-1].end


BATTERY_CHARGE_EFF = 0.95   # tab i inverter og batteri ved opladning


def full_charge_hours(capacity: float, min_soc: float, max_soc: float, kw: float) -> float | None:
    """Timer til at lade batteriet fra laveste til højeste niveau ved `kw` (rundet op til kvarterer)."""
    if kw <= 0 or capacity <= 0 or max_soc <= min_soc:
        return None
    h = capacity * (max_soc - min_soc) / 100 / kw / BATTERY_CHARGE_EFF
    return min(max(math.ceil(h * 4) / 4, 0.25), 24.0)


def charge_cost(seq: list[Slot], energy: float, kw: float) -> float | None:
    """Pris for at lade `energy` kWh ved `kw` gennem tidsrummene i rækkefølge."""
    remaining, total = energy, 0.0
    for s in seq:
        if remaining <= 1e-6:
            break
        e = min(remaining, kw * s.hours)
        total += e * s.price
        remaining -= e
    return None if remaining > 1e-3 else round(total, 2)


def _ev_costs(ep: EvPlan, slots: list[Slot], now: datetime, cs: dict) -> None:
    kw = max(cs["charge_power"], 0.1)
    if ep.hours_needed is not None:
        missing = max(0.0, cs["target_soc"] - (ep.soc or 0)) / 100
        energy = missing * cs["battery_capacity"] / CHARGE_EFFICIENCY
    else:
        energy = cs["hours"] * kw
    if ep.short_of_time and ep.ready_at is not None:
        # Kun det, der kan nås inden klar-tidspunktet, sammenlignes – det lades med det samme
        energy = min(energy, max((ep.ready_at - now).total_seconds() / 3600, 0) * kw)
    ep.energy = round(energy, 2)
    if energy <= 0:
        ep.cost_now = ep.cost_planned = 0.0
        return
    future = sorted((s for s in slots if s.end > now), key=lambda s: s.start)
    ep.cost_now = charge_cost(future, energy, kw)
    # Billigste i sigte: de billigste kendte timer uden frist
    ep.cost_horizon = charge_cost(sorted(future, key=lambda s: (s.price, s.start)), energy, kw)
    real = [find_slot(slots, s.start) for s in ep.slots if s.end > now]
    if real and all(real):
        ep.cost_planned = charge_cost(sorted(real, key=lambda s: s.start), energy, kw)
        if ep.cost_planned is None and ep.short_of_time:
            ep.cost_planned = ep.cost_now
        if ep.cost_planned is None:
            # Planen dækker lidt mindre pga. afrunding til 15 min – brug gennemsnitsprisen
            avg_p = sum(s.price for s in real) / len(real)
            ep.cost_planned = round(energy * avg_p, 2)


CHARGE_EFFICIENCY = 0.9  # ladetab i lader og bil


def ev_hours_needed(ev_soc: float, cs: dict) -> float:
    """Timer der skal til for at nå mål-SoC (0 hvis nået)."""
    missing = max(0.0, cs["target_soc"] - ev_soc) / 100
    kw = max(cs["charge_power"], 0.1)
    return round(missing * cs["battery_capacity"] / kw / CHARGE_EFFICIENCY, 2)


def ev_hours(pool: list[Slot], hours: float, tz: tzinfo, keep: datetime | None = None) -> list[Slot]:
    """Elbilen lader i hele timer: de billigste klokketimer (gennemsnit af timens kvarterer), der tilsammen
    dækker behovet – gerne med pauser imellem, så den kan vente på billigere timer senere.

    Hele timer, så laderen ikke starter og stopper hvert kvarter. Den igangværende time tæller kun med
    den tid, der er tilbage af den. `keep` = en time, der allerede er i gang med at lade – den beholdes.
    """
    if hours <= 0 or not pool:
        return []
    groups: dict[datetime, list[Slot]] = {}
    for sl in sorted(pool, key=lambda s: s.start):
        h = sl.start.astimezone(tz).replace(minute=0, second=0, microsecond=0)
        groups.setdefault(h, []).append(sl)
    hrs = [(h, g, sum(x.hours for x in g), sum(x.price * x.hours for x in g) / max(sum(x.hours for x in g), 1e-9))
           for h, g in groups.items()]
    chosen, got = [], 0.0
    if keep is not None:
        kh = keep.astimezone(tz).replace(minute=0, second=0, microsecond=0)
        for item in hrs:
            if item[0] == kh:
                chosen.append(item); got += item[2]
    # Hele timer først (de billigste); en påbegyndt time (nu) kun, hvis den er blandt de billigste
    for item in sorted((x for x in hrs if x not in chosen), key=lambda x: (x[3], x[0])):
        if got >= hours - 1e-6:
            break
        chosen.append(item); got += item[2]
    out = [sl for item in chosen for sl in item[1]]
    return sorted(out, key=lambda s: s.start)


def ev_plan(slots: list[Slot], now: datetime, tz: tzinfo, hours: float, ready_hour: int,
            from_now: bool = False, available=None, ready_at: datetime | None = None,
            earliest: datetime | None = None, keep: datetime | None = None) -> list[Slot]:
    """Billigste tidsrum i vinduet [klar-tid − 24 t, klar-tid).

    Hvis priserne for hele vinduet endnu ikke er kendt (før ca. kl. 13), ventes
    der – medmindre klar-tidspunktet nærmer sig, så lades der med det samme.
    `available` kan udelukke tidsrum (fx når en anden bil allerede bruger effekten).
    """
    if hours <= 0 or not slots:
        return []
    local_now = now.astimezone(tz)
    ready = ready_at or _next_ready(now, tz, ready_hour)
    start = ready - timedelta(days=1)
    if from_now:
        window = [s for s in slots if s.end > now and s.start < ready
                  and (earliest is None or s.start >= earliest)]
        covered = bool(window) and max(s.end for s in window) >= ready
    else:
        window = slots_in(slots, start, ready)
        covered = bool(window) and max(s.end for s in window) >= ready and min(s.start for s in window) <= start
    if covered:
        pool = [s for s in window if available is None or available(s)]
        return ev_hours(pool, hours, tz, keep)
    # Sikkerhed: data mangler – lad i de sidste timer før klar-tid
    if ready - local_now <= timedelta(hours=hours + 1):
        res = window[0].hours if window else 0.25
        out = []
        t = now
        while t < ready:
            out.append(Slot(t, t + timedelta(hours=res), 0, 0, 0))
            t += timedelta(hours=res)
        return out
    return []
