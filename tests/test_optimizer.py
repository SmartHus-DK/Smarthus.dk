"""Samlet batteriplan (optimizer.py)."""
import importlib.util, sys
from datetime import datetime, timedelta, timezone
from pathlib import Path

spec = importlib.util.spec_from_file_location("smarthus_optimizer",
                                              Path(__file__).parents[1] / "custom_components/smarthus/optimizer.py")
opt = importlib.util.module_from_spec(spec); sys.modules["smarthus_optimizer"] = opt; spec.loader.exec_module(opt)

Q = timedelta(minutes=15)
D0 = datetime(2026, 11, 13, tzinfo=timezone.utc)


def slots(hourly, prof, sun=None, start_h=0):
    out = []
    for h, p in hourly.items():
        for i in range(4):
            t = D0 + timedelta(hours=h) + i * Q
            out.append(opt.OptSlot(t, t + Q, p, p * 0.6, prof[h % 24] / 4, (sun or {}).get(h, 0) / 4))
    return out


def summary(sl, res, cap):
    return {(s.start - D0).total_seconds() // 3600: a for s, a in zip(sl, res.actions)}


KP = [0.82, 0.76, 0.85, 0.66, 0.74, 0.71, 1.04, 0.82, 0.94, 1.01, 0.66, 1.11, 1.23, 1.68, 1.59, 1.11, 1.64, 1.69,
      1.81, 1.59, 1.61, 0.89, 1.61, 0.96]


def test_flat_night_is_not_charged_and_battery_saved_for_evening():
    """Karsten 13/11 kl. 22: flad nat (ca. 2,0 kr) – ingen opladning hen over natten, batteriet gemmes til
    aftenens top (2,6–2,9 kr) i stedet for at blive brugt til 2,0–2,2 kr."""
    hourly = {22: 2.18, 23: 2.04, 24: 2.11, 25: 2.05, 26: 2.01, 27: 2.02, 28: 2.00, 29: 1.99, 30: 2.17, 31: 2.27,
              32: 2.29, 33: 2.18, 34: 2.02, 35: 1.88, 36: 1.86, 37: 1.96, 38: 2.14, 39: 2.27, 40: 2.39, 41: 2.91,
              42: 2.77, 43: 2.71, 44: 2.62, 45: 2.11, 46: 2.04, 47: 2.01}
    sun = {32: 0.3, 33: 0.7, 34: 1.2, 35: 1.5, 36: 1.4, 37: 1.0, 38: 0.4}
    sl = slots(hourly, KP, sun)
    r = opt.optimize(sl, 13.8 * 0.357, floor=0.69, full=13.8, charge_kw=3.8, min_spread=0.5)
    by = {}
    for s, a in zip(sl, r.actions):
        by.setdefault(int((s.start - D0).total_seconds() // 3600), set()).add(a)
    assert not any("charge" in by[h] for h in range(22, 31))          # ingen netopladning om natten
    assert all(by[h] == {"hold"} for h in range(23, 30))             # batteriet gemmes
    assert all(by[h] == {"use"} for h in range(41, 44))              # og bruges i aftenens top


def test_cheap_night_expensive_morning_charges_at_night():
    """Billig nat (1,0 kr), dyr morgen og aften (3,0 kr): lad om natten, brug det i de dyre timer."""
    hourly = {h: (1.0 if 0 <= h % 24 < 5 else 3.0) for h in range(22, 46)}
    sl = slots(hourly, [0.5] * 24)
    r = opt.optimize(sl, 1.0, floor=0.5, full=10.0, charge_kw=3.0, min_spread=0.5)
    acts = {int((s.start - D0).total_seconds() // 3600) % 24: a for s, a in zip(sl, r.actions)}
    assert any(a == "charge" for s, a in zip(sl, r.actions) if (s.start - D0).total_seconds() // 3600 % 24 < 5)
    assert r.levels[[i for i, s in enumerate(sl) if s.start == D0 + timedelta(hours=29)][0]] > 8.0
    assert acts[7] == "use"


def test_min_spread_blocks_marginal_charging():
    """Prisforskel 0,4 kr inkl. tab under min. prisforskel 0,5: ingen opladning fra nettet."""
    hourly = {h: (2.0 if h < 30 else 2.65) for h in range(22, 46)}
    sl = slots(hourly, [0.5] * 24)
    r = opt.optimize(sl, 1.0, floor=0.5, full=10.0, charge_kw=3.0, min_spread=0.5)
    assert "charge" not in r.actions
    r0 = opt.optimize(sl, 1.0, floor=0.5, full=10.0, charge_kw=3.0, min_spread=0.0)
    assert "charge" in r0.actions                                       # uden krav: lad (2,0/0,9 < 2,65)


def test_without_hold_support_and_buffer():
    hourly = {h: 2.0 for h in range(0, 12)}
    sl = slots(hourly, [0.4] * 24)
    r = opt.optimize(sl, 3.0, floor=0.5, full=10.0, charge_kw=3.0, can_hold=False)
    assert "hold" not in r.actions
    before = sum(s.load for s in sl)
    opt.morning_buffer(sl, timezone.utc, 2.0)
    assert abs(sum(s.load for s in sl) - before - 2.0) < 1e-6


def test_buffer_goes_to_next_whole_morning():
    """Kl. 07 er morgenen i gang – bufferen lægges på næste morgen, ikke på de næste par timer."""
    hourly = {h: 2.0 for h in range(7, 7 + 30)}
    sl = slots(hourly, [0.4] * 24)
    before = [s.load for s in sl]
    opt.morning_buffer(sl, timezone.utc, 2.0)
    changed = [s for s, b in zip(sl, before) if abs(s.load - b) > 1e-9]
    assert changed and all(s.start.hour in (5, 6, 7, 8) and s.start.day == 14 for s in changed)


def test_plan_stable_across_midnight_and_new_prices():
    """Kl. 12.30 kendes kun dagens priser; kl. 13.30 kommer morgendagens. Planen for de næste timer må ikke
    vende rundt, og hen over midnat regnes der videre uden spring."""
    today = {h: p for h, p in zip(range(12, 24), [1.88, 1.86, 1.96, 2.14, 2.27, 2.39, 2.91, 2.77, 2.71, 2.62, 2.11, 2.04])}
    tomorrow = {h: p for h, p in zip(range(24, 48), [2.11, 2.05, 2.01, 2.02, 2.00, 1.99, 2.17, 2.27, 2.29, 2.18, 2.02,
                                                     1.88, 1.86, 1.96, 2.14, 2.27, 2.39, 2.91, 2.77, 2.71, 2.62, 2.11,
                                                     2.04, 2.01])}
    a = opt.optimize(slots(today, KP), 6.0, floor=0.69, full=13.8, charge_kw=3.8, min_spread=0.5)
    b = opt.optimize(slots({**today, **tomorrow}, KP), 6.0, floor=0.69, full=13.8, charge_kw=3.8, min_spread=0.5)
    # Aftenens top kl. 18–21 bruges i begge planer
    for r in (a, b):
        assert all(x == "use" for x in r.actions[6 * 4:9 * 4])
    # Hen over midnat: ingen pludselig opladning i nattens flade priser
    assert "charge" not in b.actions[12 * 4:18 * 4]
    assert len(b.actions) == 36 * 4 and len(b.levels) == 36 * 4 + 1


def _night(prices, load=0.1):
    """Kvarterer fra kl. 20 med timepriser `prices` (én pr. time)."""
    out = []
    for h, p in enumerate(prices):
        for i in range(4):
            t = D0 + timedelta(hours=20 + h) + i * Q
            out.append(opt.OptSlot(t, t + Q, p, p * 0.6, load, 0.0))
    return out


def test_buffer_adds_on_top_of_planned_charge():
    """Planen lader 45 min kl. 04:15–05:00; med 3 kWh buffer lades der 3 kWh mere – i de billigste kvarterer."""
    prices = [2.0, 1.9, 1.8, 1.5, 1.4, 1.35, 1.3, 1.25, 1.2, 1.4, 2.2, 2.5]     # kl. 20 … 07
    sl = _night(prices, load=0.0)
    acts = ["hold"] * len(sl)
    for n in range(33, 36):                                   # kl. 04:15–05:00
        acts[n] = "charge"
    e0, kw = 1.0, 3.8
    lv, e = [e0], e0
    for a in acts:
        e = min(e + kw / 4, 15.0) if a == "charge" else e
        lv.append(e)
    res = opt.OptResult(acts, lv, 0.0, [kw / 4 / opt.ETA if a == "charge" else 0 for a in acts])
    new, keep = opt.add_buffer(sl, res, e0, floor=0.5, full=15.0, charge_kw=kw, buffer_kwh=3.0)
    planned_end = lv[36]
    assert new.levels[36] >= planned_end + 3.0 - 0.02            # mindst 3 kWh mere ved 05:00
    assert new.levels[36] <= planned_end + 3.0 + kw / 4 + 0.01   # højst ét kvarter for meget
    extra = [n for n, a in enumerate(new.actions) if a == "charge" and acts[n] != "charge"]
    assert extra and all(sl[n].price <= 1.3 for n in extra)      # de billigste kvarterer i natten
    assert keep[0] >= sl[35].end and abs(keep[1] - min(planned_end + 3.0, 15.0)) < 1e-9
    jk = max(n for n, s in enumerate(sl) if s.end <= keep[0])
    assert new.levels[jk + 1] >= keep[1] - 0.02


def test_buffer_kept_when_plan_thinks_it_is_done():
    """Undervejs: batteriet har nået planens eget mål, og beregningen vil ikke lade mere – løftet holdes."""
    sl = _night([1.3, 1.25, 1.2, 1.4])                          # kl. 20–23 (for enkelhedens skyld)
    res = opt.OptResult(["hold"] * len(sl), [5.0] * (len(sl) + 1), 0.0, [0.0] * len(sl))
    keep = (sl[11].end, 8.0)                                     # 3 kWh mere end de 5 kWh, inden kl. 23
    new, keep2 = opt.add_buffer(sl, res, 5.0, floor=0.5, full=15.0, charge_kw=3.8, buffer_kwh=3.0, keep=keep)
    assert new.levels[12] >= 8.0 - 0.02 and keep2 == keep


def test_buffer_does_nothing_without_grid_charge():
    sl = _night([1.3, 1.25])
    res = opt.OptResult(["use"] * len(sl), [5.0] * (len(sl) + 1), 0.0, [0.0] * len(sl))
    new, keep = opt.add_buffer(sl, res, 5.0, floor=0.5, full=15.0, charge_kw=3.8, buffer_kwh=3.0)
    assert new is res and keep is None


def test_buffer_energy_is_used_after_replanning():
    """Bufferens ekstra strøm skal også bruges (i de næstdyreste timer) – ikke stå tilbage til sidst,
    fordi resten af planen var lagt uden den. Controlleren regner planen om med bufferens opladning fastlagt."""
    prices = [1.0, 1.0, 1.3, 1.3, 1.3, 3.0, 3.0, 3.0]          # nat · eftermiddag · aften
    sl = []
    for h, p in enumerate(prices):
        for i in range(4):
            t = D0 + timedelta(hours=h) + i * Q
            sl.append(opt.OptSlot(t, t + Q, p, 0.5, 0.25, 0.0))   # 1 kWh i timen
    kw = dict(floor=0.5, full=10.0, charge_kw=4.0, min_spread=0.3)
    r = opt.optimize(sl, 0.5, **kw)
    mid_r = r.levels[8] - r.levels[20]                       # så meget bruges om eftermiddagen uden buffer
    b, keep = opt.add_buffer(sl, r, 0.5, floor=0.5, full=10.0, charge_kw=4.0, buffer_kwh=3.0)
    assert b.levels[-1] > 2.5                                 # efterbehandlingen alene: bufferen står tilbage
    for s, a in zip(sl, b.actions):
        s.force_charge = a == "charge" and s.end <= keep[0]
    r2 = opt.optimize(sl, 0.5, **kw)
    assert r2.levels[8] >= b.levels[8] - 0.01                  # bufferen er stadig ladet
    assert r2.levels[8] - r2.levels[20] > mid_r + 1.0          # … og bruges om eftermiddagen
    assert r2.levels[-1] < b.levels[-1] - 1.0


def test_buffer_may_use_cheap_hour_right_after_charge():
    """Karsten 22.11: planen lader kl. 02–04; bufferen skal tage den lidt billigere kl. 04–05 (2,084) frem for
    kl. 01 (2,105) – også selv om den ligger efter planens egen opladning, når batteriet ikke bruges imellem."""
    hourly = {0: 2.128, 1: 2.105, 2: 2.084, 3: 2.069, 4: 2.084, 5: 2.099, 6: 2.25, 7: 2.27, 8: 2.29}
    sl = []
    for h in range(0, 9):
        for i in range(4):
            t = D0 + timedelta(hours=h) + i * Q
            sl.append(opt.OptSlot(t, t + Q, hourly[h], 1.3, 0.2, 0.0))
    acts = ["hold"] * len(sl)
    for n in range(8, 16):                                   # kl. 02–04
        acts[n] = "charge"
    lv, e = [3.0], 3.0
    for a in acts:
        e = min(e + 0.95, 13.8) if a == "charge" else e
        lv.append(e)
    res = opt.OptResult(acts, lv, 0.0, [0.0] * len(sl))
    new, keep = opt.add_buffer(sl, res, 3.0, floor=0.7, full=13.8, charge_kw=3.8, buffer_kwh=3.0)
    extra = [sl[n].start.hour for n, a in enumerate(new.actions) if a == "charge" and acts[n] != "charge"]
    assert extra and set(extra) == {4} and 1 not in extra


def test_battery_below_floor_still_charges_in_cheapest_hours():
    """Karsten 22/11: batteriet var 4,5 % med nedre grænse 5 % (lidt eget forbrug om natten). Et batteri under
    grænsen blev regnet som stående på grænsen, så "lad senere" så altid lidt bedre ud – opladningen blev
    udskudt fra nattens billigste timer (2,07 kr) til morgenen (2,28 kr) eller helt væk."""
    hourly = {2: 2.0842, 3: 2.0691, 4: 2.0836, 5: 2.0988, 6: 2.248, 7: 2.2684, 8: 2.2872, 9: 2.3174, 10: 2.3044,
              11: 2.3264, 12: 2.3323, 13: 2.3228, 14: 2.406, 15: 2.5252, 16: 2.5511, 17: 3.1058, 18: 3.0904,
              19: 3.0765, 20: 2.9588, 21: 2.4134, 22: 2.3618, 23: 2.2639}
    prof = [0.94, 0.91, 0.85, 0.8, 0.82, 0.76, 1, 0.97, 0.96, 1.16, 1.22, 1.25, 1.64, 1.85, 1.7, 1.4, 1.21, 1.17,
            1.78, 1.54, 1.33, 1.45, 1.02, 0.96]
    sun = {8: 0.09, 9: 0.24, 10: 0.67, 11: 0.71, 12: 0.47, 13: 0.51, 14: 0.16}
    for e0 in (0.69, 0.63, 0.5, 0.2):
        sl = slots(hourly, prof, sun, start_h=2)
        r = opt.optimize(sl, e0, floor=0.69, full=13.8, charge_kw=3.8, min_spread=0.3)
        hours = {int((s.start - D0).total_seconds() // 3600) for s, a in zip(sl, r.actions) if a == "charge"}
        assert hours and max(hours) < 6, (e0, sorted(hours))            # lades om natten, ikke om morgenen


def test_peak_margin_saves_extra_for_dearest_hours():
    """Karsten 30/11: planen ramte "tomt kl. 21" uden margen, og et højt forbrug kl. 18.40–19.15 tømte batteriet
    før de dyre timer. Med 10 % af batteriet som margen når batteriet de dyreste timer med mere strøm."""
    pr = {15: 2.83, 16: 2.78, 17: 3.26, 18: 3.23, 19: 3.13, 20: 2.96, 21: 2.32, 22: 2.17, 23: 2.06}
    prof = [1.14] * 24
    def plan(margin):
        sl = slots(pr, prof, {}, start_h=15)
        opt.peak_margin(sl, margin, lambda s: s.start.date())
        r = opt.optimize(sl, 8.18, floor=0.69, full=13.8, charge_kw=3.8, min_spread=0.35)
        at17 = next(l for s, l in zip(sl, r.levels) if s.start.hour == 17)
        return at17, sum(s.load for s in sl)
    base, load0 = plan(0)
    with_margin, load1 = plan(1.38)
    assert with_margin >= base + 0.8                     # gemt ekstra til de dyre timer
    assert abs(load1 - load0 - 1.38) < 1e-6              # margenen er lagt oven i forbruget – intet andet


def test_cheapen_charges_moves_charging_to_cheaper_quarters():
    """Karsten 3/12: i to timer lå nattens opladning kl. 23.30–03.00 (3,01 kr) i stedet for 02.15–05.45 (2,87 kr).
    Det sidste tjek bytter dyre ladekvarterer med billigere ledige i samme nat."""
    pr = {22: 3.19, 23: 3.06, 0: 2.96, 1: 2.92, 2: 2.85, 3: 2.82, 4: 2.92, 5: 3.83, 6: 5.86, 7: 6.73, 8: 6.85}
    hours = [22, 23, 0, 1, 2, 3, 4, 5, 6, 7, 8]
    sl = []
    t = D0.replace(hour=22)
    for h in hours:
        for q in range(4):
            sl.append(opt.OptSlot(t, t + timedelta(minutes=15), pr[h], 1.0, 0.25, 0.0))
            t += timedelta(minutes=15)
    acts = []
    for n, s in enumerate(sl):
        h = s.start.hour
        if (h == 23 and s.start.minute >= 30) or h in (0, 1) or (h == 2 and s.start.minute < 60):
            acts.append("charge")
        elif h in (6, 7, 8):
            acts.append("use")
        else:
            acts.append("hold" if n >= 6 else "use")
    acts = ["use", "use"] + acts[2:]
    bad = opt.OptResult(acts, [0.69] * (len(sl) + 1), 0.0, [])
    good = opt.cheapen_charges(sl, bad, 0.69, floor=0.69, full=13.8, charge_kw=3.8)
    ch = [s for s, a in zip(sl, good.actions) if a == "charge"]
    old = [s for s, a in zip(sl, acts) if a == "charge"]
    assert len(ch) == len(old)
    assert sum(s.price for s in ch) < sum(s.price for s in old) - 0.5
    assert all(s.start.hour in (1, 2, 3, 4) for s in ch)     # de billigste kvarterer: kl. 01–05
    six = next(n for n, s in enumerate(sl) if s.start.hour == 6)
    assert good.levels[six] > 13.7                           # lige så fuldt, før batteriet skal bruges
