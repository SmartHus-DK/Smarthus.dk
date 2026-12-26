/*
 * SmartHus-kort til Home Assistant
 * Følger med SmartHus-integrationen og registreres automatisk.
 * Brug:  type: custom:smarthus-card
 */
const SMARTHUS_CARD_VERSION = "1.70.10";

const COLORS = {
  cheap: "#3FA88F",
  mid: "#8C97A4",
  expensive: "#C2416B",
  ev: "#3E6FD8",
  ev2: "#1B3F8F",
  ev3: "#7FA6F0",
  battery_charge: "#2FA37A",
  battery_discharge: "#8A5CC8",
  battery_sell: "#3C1A78",
  battery_hold: "#E5383B",
  battery_use: "#9F7AEA",
  battery_solar: "#F2B705",
  hotwater: "#2BA3C9",
  heating_boost: "#E0902F",
  heating_reduce: "#7B8794",
  solar_self: "#3FA88F",
  solar_sold: "#E0A21B",
};

// Vejrforhold fra Home Assistants vejr-entiteter
const WEATHER_DA = {
  "clear-night": "Klart", cloudy: "Overskyet", exceptional: "Usædvanligt vejr", fog: "Tåge", hail: "Hagl",
  lightning: "Torden", "lightning-rainy": "Torden og regn", partlycloudy: "Let skyet", pouring: "Skybrud",
  rainy: "Regn", snowy: "Sne", "snowy-rainy": "Slud", sunny: "Sol", windy: "Blæsende", "windy-variant": "Blæst og skyer",
};

// Kategorier i SmartHus-besparelsen (solceller vises for sig)
const SAVING_PARTS = [
  { key: "ev", label: "Elbil", icon: "mdi:car-electric" },
  { key: "battery", label: "Batteri", icon: "mdi:home-battery" },
  { key: "heatpump", label: "Varme", icon: "mdi:heat-pump" },
  { key: "hotwater", label: "Varmt vand", icon: "mdi:water-boiler" },
];

const SOLAR_TABS = [
  { id: "today", label: "I dag" },
  { id: "month", label: "Måned" },
  { id: "year", label: "År" },
  { id: "total", label: "I alt" },
];

const MONTHS_LONG = ["januar", "februar", "marts", "april", "maj", "juni", "juli", "august", "september", "oktober", "november", "december"];
const MONTHS = ["jan", "feb", "mar", "apr", "maj", "jun", "jul", "aug", "sep", "okt", "nov", "dec"];

const LANES = [
  { key: "battery_charge_now", label: "Batteri lader", color: COLORS.battery_charge, module: "control_battery" },
  { key: "battery_solar_now", label: "Sol", color: COLORS.battery_solar, module: "control_battery",
    light: "solar_cover_now", lightText: "dækker huset", mainText: "lader batteriet" },
  { key: "battery_use_now", label: "Batteri bruges", color: COLORS.battery_use, module: "control_battery" },
  { key: "battery_discharge_now", label: "Batteri sælger", color: COLORS.battery_sell, module: "control_battery" },
  { key: "battery_hold_now", label: "Batteri gemmes", color: COLORS.battery_hold, module: "control_battery" },
  { key: "hotwater_now", label: "Varmt vand", color: COLORS.hotwater, module: "control_hotwater" },
  { key: "heating_boost_now", label: "Ekstra varme", color: COLORS.heating_boost, module: "control_heating" },
  { key: "heating_reduce_now", label: "Sparer på varmen", color: COLORS.heating_reduce, module: "control_heating" },
];

// Indstillinger pr. modul, i grupper. ["a_from","a_to"] vises som ét tidsrum.
// --- Vejrikoner over solprognosen (WMO-kode fra Open-Meteo via integrationen) ---
const SUN = "#F2B01E", CLOUD = "#9AA6B2", RAIN = "#3B8FE0", SNOW = "#8FC8F5", BOLT = "#F2B01E";
const sun = (cx = 12, cy = 12, r = 4.2) => `<circle cx="${cx}" cy="${cy}" r="${r}" fill="${SUN}"/>` +
  [0, 45, 90, 135, 180, 225, 270, 315].map((a) => { const t = a * Math.PI / 180, r1 = r + 2.2, r2 = r + 4.4;
    return `<path d="M${(cx + r1 * Math.cos(t)).toFixed(1)} ${(cy + r1 * Math.sin(t)).toFixed(1)}L${(cx + r2 * Math.cos(t)).toFixed(1)} ${(cy + r2 * Math.sin(t)).toFixed(1)}" stroke="${SUN}" stroke-width="1.8" stroke-linecap="round"/>`; }).join("");
const cloud = (dy = 0, fill = CLOUD) => `<path d="M7 ${18 + dy}h10.5a3.5 3.5 0 0 0 .4-7 5 5 0 0 0-9.6-1.2A4 4 0 0 0 7 ${18 + dy}Z" fill="${fill}"/>`;
const moon = `<path d="M15.5 4.5a7.5 7.5 0 1 0 4 13.6 6 6 0 0 1-4-13.6Z" fill="#C9B458"/>`;
const drops = (c) => [7.5, 11.5, 15.5].map((x) => `<path d="M${x} 19.5l-1 2.6" stroke="${c}" stroke-width="1.8" stroke-linecap="round"/>`).join("");
const flakes = [7.5, 12, 16.5].map((x) => `<circle cx="${x}" cy="21" r="1.2" fill="${SNOW}"/>`).join("");
const W = {
  clear: sun(),
  night: moon,
  partly: sun(9, 9, 3.4) + cloud(1.5),
  cloudy: cloud(-1),
  fog: [9, 13, 17].map((y, i) => `<path d="M${4 + i} ${y}h${16 - 2 * i}" stroke="${CLOUD}" stroke-width="2" stroke-linecap="round"/>`).join(""),
  drizzle: cloud(-3) + [9, 15].map((x) => `<path d="M${x} 18.5l-.7 2" stroke="${RAIN}" stroke-width="1.6" stroke-linecap="round"/>`).join(""),
  rain: cloud(-3) + drops(RAIN),
  snow: cloud(-3) + flakes,
  thunder: cloud(-3) + `<path d="M12.5 15.5 10 19.5h2.6l-1.4 3.5 3.6-4.6h-2.6l1.3-2.9Z" fill="${BOLT}"/>`,
};
const wxIcon = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${W[k] || ""}</svg>`;
// WMO-vejrkode (Open-Meteo) → ikon
const wxKind = (code, day = true) => code == null ? null : code === 0 || code === 1 ? (day ? "clear" : "night")
  : code === 2 ? (day ? "partly" : "cloudy") : code === 3 ? "cloudy" : code === 45 || code === 48 ? "fog"
  : code >= 51 && code <= 57 ? "drizzle" : (code >= 61 && code <= 67) || (code >= 80 && code <= 82) ? "rain"
  : (code >= 71 && code <= 77) || code === 85 || code === 86 ? "snow" : code >= 95 ? "thunder" : "cloudy";
const WX_TXT = { clear: "Sol", night: "Klart", partly: "Delvis sol", cloudy: "Overskyet", fog: "Tåge", drizzle: "Støvregn", rain: "Regn", snow: "Sne", thunder: "Torden" };

/** Sne eller rim på solcellerne (fra integrationens solprognose) som én sætning – eller "". */
function coverText(pc) {
  if (!pc || !pc.state) return "";
  const clock = (t) => new Date(t).toLocaleTimeString("da-DK", { hour: "2-digit", minute: "2-digit" }).replace(".", ":");
  const day = (t) => { const d = new Date(t), n = new Date(); const d0 = new Date(n.getFullYear(), n.getMonth(), n.getDate());
    const diff = Math.round((new Date(d.getFullYear(), d.getMonth(), d.getDate()) - d0) / 864e5);
    const early = d.getHours() < 12 ? " tidlig" : "";
    return diff <= 0 ? "i dag" : diff === 1 ? `i morgen${early}` : d.toLocaleDateString("da-DK", { weekday: "long" }) + early; };
  if (pc.state === "snow")
    return pc.now ? "Der ligger formentlig sne på solcellerne – der regnes næsten ikke med sol, før de producerer igen."
      : `Der ventes sne på solcellerne ${day(pc.from)} fra kl. ${clock(pc.from)} – der regnes næsten ikke med sol derefter, før de producerer igen.`;
  const pct = Math.round((pc.frost_ratio ?? 0.6) * 100);
  return `Frost: der kan sidde rim på solcellerne ${day(pc.from)} kl. ${clock(pc.from)}–${clock(pc.until)}, så der regnes kun med ca. ${pct} % af solprognosen i de timer${pc.frost_days ? ` (lært af ${pc.frost_days} frostmorgen${pc.frost_days === 1 ? "" : "er"})` : ""}.`;
}

/** Timepriser (gennemsnit af kvartererne) fra elpris-sensoren: [{ start: Date, price }]. */
function hourPrices(attr) {
  const map = new Map();
  for (const p of [...(attr?.today || []), ...(attr?.tomorrow || [])]) {
    const k = Math.floor(new Date(p.start).getTime() / 3600e3) * 3600e3;
    if (!map.has(k)) map.set(k, []);
    if (typeof p.price === "number") map.get(k).push(p.price);
  }
  return [...map.entries()].filter(([, v]) => v.length).sort((x, y) => x[0] - y[0])
    .map(([k, v]) => ({ start: new Date(k), price: v.reduce((x, y) => x + y, 0) / v.length }));
}

/** Kan det betale sig at lade i nattens billigste time til morgenens dyre timer (kl. 6–9)? Tekst, hvis ikke.
 *  Om formiddagen (kl. 4–12) forklares natten, der lige er gået; ellers den kommende nat.
 *  hs: timepriser, done: overståede ladekvarterer (ISO), planned: planlagt opladning. */
function nightMorning(c, planned, hs0, done) {
  if (!c || c.min_spread == null || c.loss_pct == null || !hs0 || !hs0.length) return null;
  const now = new Date(), hr = (x) => x.start.getHours();
  const clock = (d) => d.toLocaleTimeString("da-DK", { hour: "2-digit", minute: "2-digit" }).replace(".", ":");
  const past = now.getHours() >= 4 && now.getHours() < 12;
  let night, morning;
  if (past) {
    const day0 = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime(), day1 = day0 + 24 * 3600e3;
    const hs = hs0.filter((x) => x.start.getTime() >= day0 && x.start.getTime() < day1);
    night = hs.filter((x) => hr(x) < 6); morning = hs.filter((x) => hr(x) >= 6 && hr(x) < 9);
    // Blev der faktisk ladet fra nettet i nat? Så er der intet at forklare
    if ((done || []).map((t) => +new Date(t)).some((t) => t >= day0 && t < day0 + 9 * 3600e3)) return null;
  } else {
    const hs = hs0.filter((x) => x.start.getTime() + 3600e3 > now.getTime());
    const i0 = hs.findIndex((x, i) => hr(x) >= 6 && hr(x) < 9 && hs.slice(0, i).some((y) => hr(y) < 6));
    if (i0 < 0) return null;
    night = []; for (let i = i0 - 1; i >= 0 && hr(hs[i]) < 6; i--) night.unshift(hs[i]);
    morning = hs.slice(i0).filter((x, k) => k < 3 && hr(x) >= 6 && hr(x) < 9);
    if (planned && morning.length && new Date(planned.start) < morning[0].start) return null;   // der lades allerede i nat
  }
  if (!night.length || !morning.length) return null;
  const n = night.reduce((b, x) => (x.price < b.price ? x : b));
  const m = Math.max(...morning.map((x) => x.price));
  const eff = n.price / (1 - c.loss_pct / 100), gain = m - eff;
  if (gain >= c.min_spread) return null;
  const kr = (v) => Number(v).toFixed(2).replace(".", ",");
  const er = past ? "var" : "er";
  return { past, text: `Nattens billigste strøm (kl. ${clock(n.start)}, ca. ${kr(n.price)} kr/kWh – med ca. ${c.loss_pct} % tab ca. ${kr(eff)} kr/kWh) ${er} ${gain <= 0 ? "ikke billigere end" : "næsten lige så dyr som"} morgenens dyreste (ca. ${kr(m)} kr/kWh)${gain > 0 ? ` – gevinsten ${er} kun ${kr(gain)} kr/kWh mod din mindste prisforskel på ${kr(c.min_spread)} kr` : ""}. Derfor ${past ? "blev der ikke ladet i nat" : "lades der ikke i nat"} til morgenen.` };
}

/** Forklaring under planen: hvorfor batteriet gemmes / ikke lades fra nettet (tal fra integrationen).
 *  ctx (valgfri): { prices: timepriser, solarRemaining: kWh sol resten af dagen, done: overståede ladekvarterer,
 *                   solarSlots: kvarterer hvor solen lader batteriet }.
 *  Returnerer { title, text, items[] } som ren tekst – eller null. */
function batteryWhy(a, ctx = {}) {
  const w = a && a.battery_why;
  if (!w) return null;
  const kr = (v) => Number(v).toFixed(2).replace(".", ",");
  const k1 = (v) => Number(v).toFixed(1).replace(".", ",");
  const hh = (iso) => new Date(iso).toLocaleTimeString("da-DK", { hour: "2-digit", minute: "2-digit" }).replace(".", ":");
  const c = w.charge || {};
  const priceTxt = c.code === "price"
    ? `De billigste kommende timer (fra kl. ${hh(c.cheap_from)}) koster ca. ${kr(c.cheap_price)} kr/kWh – med ca. ${c.loss_pct} % tab i batteriet ca. ${kr(c.cheap_price / (1 - c.loss_pct / 100))} kr/kWh, når strømmen bruges. `
      + `De dyreste timer (fra kl. ${hh(c.dear_from)}) koster ca. ${kr(c.dear_price)} kr/kWh, så gevinsten er kun ${kr(Math.max(c.gain, 0))} kr/kWh. `
      + `Det er under din mindste prisforskel på ${kr(c.min_spread)} kr, som også skal dække slid på batteriet – derfor lades der ikke fra nettet.`
    : c.code === "power" ? "Maks. ladeeffekt for batteriet er ikke sat (0 kW), så SmartHus lader ikke fra nettet. Sæt den under Batteri." : "";
  const items = [];
  const u = w.usage;
  // Et pludseligt højt forbrug de seneste timer (fx madlavning) – ellers dagen som helhed
  const ur = u && u.recent && u.recent.delta_kwh >= 0.8 && u.recent.actual_kwh >= 1.3 * u.recent.expected_kwh ? u.recent : null;
  const uDay = u && u.delta_kwh >= Math.max(1, 0.08 * u.expected_kwh);
  const pad = (h) => String(h).padStart(2, "0");
  if (ur)
    items.push(`Huset har brugt ekstra meget strøm de seneste timer: ca. ${k1(ur.actual_kwh)} kWh siden kl. ${pad(ur.from_hour)}:00 mod normalt ca. ${k1(ur.expected_kwh)} kWh, så der er mindre strøm tilbage i batteriet.`);
  else if (uDay)
    items.push(`Huset har brugt ca. ${k1(u.delta_kwh)} kWh mere end forventet i dag (${k1(u.actual_kwh)} mod ${k1(u.expected_kwh)} kWh), så der er mindre strøm tilbage i batteriet.`);
  const s = w.solar;
  if (s && s.ratio <= 0.8)
    items.push(`Solen har kun givet ca. ${Math.round(s.ratio * 100)} % af prognosen i dag (${k1(s.measured_kwh)} af ${k1(s.forecast_kwh)} kWh).`);
  const ct = coverText(ctx.cover);
  if (ct) items.push(ct);
  const nm = nightMorning(c, a.planned_charge, ctx.prices, ctx.done);
  // Dækker solen huset lige nu? Så købes der ikke fra nettet – teksten skal ikke sige det
  if (w.empty) {
    // Batteriet står på den nedre grænse: planlagt – eller mere forbrug/mindre sol end ventet? Og hvorfor lades der ikke?
    const e = w.empty, why = [];
    if (ur)
      why.push(`huset har brugt ekstra meget strøm de seneste timer (ca. ${k1(ur.actual_kwh)} kWh siden kl. ${pad(ur.from_hour)}:00 mod normalt ca. ${k1(ur.expected_kwh)} kWh)`);
    else if (uDay)
      why.push(`huset har brugt ca. ${k1(u.delta_kwh)} kWh mere end forventet i dag (${k1(u.actual_kwh)} mod ${k1(u.expected_kwh)} kWh)`);
    if (s && s.ratio <= 0.8)
      why.push(`solen kun har givet ca. ${Math.round(s.ratio * 100)} % af prognosen (${k1(s.measured_kwh)} af ${k1(s.forecast_kwh)} kWh)`);
    const cause = why.length
      ? `Batteriet nåede den nedre grænse på ${e.min_soc} % tidligere end planlagt, fordi ${why.join(", og ")}.`
      : `Batteriet er brugt ned til den nedre grænse på ${e.min_soc} % som planlagt – strømmen er brugt i de dyreste timer, hvor den sparede mest.`;
    const pc = a.planned_charge || w.charge_plan;
    let next;
    if (w.planned_charge && pc && pc.start) {
      const s0 = new Date(pc.start), now = new Date();
      const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
      const word = s0 <= now ? "nu" : s0 >= tomorrow ? (s0.getHours() < 6 && s0 < new Date(+tomorrow + 864e5) && now.getHours() >= 18 ? "i nat" : "i morgen") : s0.getHours() < 6 ? "i nat" : "i dag";
      next = `Der lades fra nettet igen ${word === "nu" ? "nu" : `${word} kl. ${hh(pc.start)}–${hh(pc.end)}`} (ca. ${k1(pc.kwh)} kWh${pc.avg_price != null ? `, ca. ${kr(pc.avg_price)} kr/kWh` : ""}).`;
    } else if (c.code === "price") {
      next = `Det kan ikke betale sig at lade fra nettet nu: den billigste kommende strøm (fra kl. ${hh(c.cheap_from)}) koster ca. ${kr(c.cheap_price)} kr/kWh – med ca. ${c.loss_pct} % tab ca. ${kr(c.cheap_price / (1 - c.loss_pct / 100))} kr/kWh – mod ca. ${kr(c.dear_price)} kr/kWh i de dyre timer (fra kl. ${hh(c.dear_from)}). Gevinsten på ${kr(Math.max(c.gain, 0))} kr/kWh er under din mindste prisforskel på ${kr(c.min_spread)} kr.`;
    } else if (c.code === "power") {
      next = priceTxt;
    } else if (e.sun_next_kwh >= 1) {
      next = `Der lades ikke fra nettet, fordi solen forventes at lade batteriet op (ca. ${k1(e.sun_next_kwh)} kWh det næste døgn).`;
    } else {
      next = "Der er ikke planlagt opladning fra nettet – strømmen bliver ikke dyr nok igen til, at det kan betale sig.";
    }
    const its = [];
    if (ct) its.push(ct);
    if (nm) its.push(nm.text);
    return { title: "Hvorfor er batteriet tomt?", text: `${cause} ${next}`, items: its };
  }
  const fl = ctx.flow || {};
  const sunNow = fl.has_solar && fl.solar_kw != null && fl.house_kw != null && fl.solar_kw >= fl.house_kw - 0.05 && fl.solar_kw > 0.1
    ? { extra: fl.solar_kw - fl.house_kw > 0.1 } : null;
  if (w.state === "hold") {
    if (nm) items.push(nm.text);
    const h = w.hold_for;
    const text = sunNow
      ? `Solen dækker huset lige nu${sunNow.extra ? ", og overskuddet lader batteriet" : ""}. ${h ? `Strømmen i batteriet${h.usable_kwh != null ? ` (ca. ${k1(h.usable_kwh)} kWh)` : ""} gemmes til de dyre timer fra kl. ${hh(h.from)} (ca. ${kr(h.price)} kr/kWh)` : "Strømmen i batteriet gemmes til dyrere timer senere"} – hvis solen ikke dækker huset inden da, købes der fra nettet (nu ${kr(w.now_price)} kr/kWh) i stedet for at bruge batteriet.`
      : h
      ? `Strømmen i batteriet${h.usable_kwh != null ? ` (ca. ${k1(h.usable_kwh)} kWh)` : ""} gemmes til de dyre timer fra kl. ${hh(h.from)} (ca. ${kr(h.price)} kr/kWh). Lige nu koster strømmen ${kr(w.now_price)} kr/kWh, så det er billigst at købe fra nettet nu og bruge batteriet senere.`
      : `Strømmen i batteriet gemmes til dyrere timer senere. Lige nu koster strømmen ${kr(w.now_price)} kr/kWh.`;
    if (!w.planned_charge && priceTxt) items.push(priceTxt);
    else if (w.planned_charge && c.code === "price" && w.charge_plan && w.charge_plan.kwh <= 3)
      items.push(`Der lades kun lidt fra nettet (ca. ${k1(w.charge_plan.kwh)} kWh kl. ${hh(w.charge_plan.start)}–${hh(w.charge_plan.end)}) – i de timer, hvor forskellen er størst. Ellers kan det ikke betale sig: de billigste timer koster ca. ${kr(c.cheap_price)} kr/kWh – med ca. ${c.loss_pct} % tab ca. ${kr(c.cheap_price / (1 - c.loss_pct / 100))} kr/kWh – mod ca. ${kr(c.dear_price)} kr/kWh i de dyreste timer. Gevinsten på ${kr(Math.max(c.gain, 0))} kr/kWh er under din mindste prisforskel på ${kr(c.min_spread)} kr.`);
    else if (w.planned_charge) {
      const pc = a.planned_charge || w.charge_plan;
      if (pc && pc.kwh > 0.05) {
        const s0 = new Date(pc.start), now = new Date();
        const tomorrow = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
        const word = s0 <= now ? "nu" : s0 >= tomorrow ? "i morgen " : s0.getHours() < 6 ? "i nat " : "i dag ";
        const when = word === "nu" ? "nu" : `${word}kl. ${hh(pc.start)}–${hh(pc.end)}`;
        if (c.code === "ok" && c.cheap_price != null)
          items.push(`Der lades ca. ${k1(pc.kwh)} kWh fra nettet ${when}. De billigste timer (fra kl. ${hh(c.cheap_from)}) koster ca. ${kr(c.cheap_price)} kr/kWh – med ca. ${c.loss_pct} % tab ca. ${kr(c.cheap_price / (1 - c.loss_pct / 100))} kr/kWh – mod ca. ${kr(c.dear_price)} kr/kWh i de dyre timer fra kl. ${hh(c.dear_from)}. Gevinsten på ${kr(c.gain)} kr/kWh er over din mindste prisforskel på ${kr(c.min_spread)} kr, så det kan betale sig.`);
        else {
          const per = pc.cost != null && pc.kwh ? ` (ca. ${kr(pc.cost / pc.kwh)} kr/kWh)` : "";
          items.push(`Der lades ca. ${k1(pc.kwh)} kWh fra nettet ${when}${per}, hvor strømmen er billigst før de dyre timer${h ? ` fra kl. ${hh(h.from)}` : ""}.`);
        }
      }
    }
    if (ctx.solarRemaining >= 1) {
      // Lader solen batteriet ifølge planen (Sol-rækken)? Ellers dækker den kun en del af husets forbrug
      const now = Date.now();
      const sunCharges = (ctx.solarSlots || []).some((t) => +new Date(t) + 900e3 > now);
      items.push(sunCharges
        ? `Solen forventes at give ca. ${k1(ctx.solarRemaining)} kWh resten af dagen, som også lader batteriet op til de dyre timer.`
        : `Solen forventes at give ca. ${k1(ctx.solarRemaining)} kWh resten af dagen. Det dækker kun en del af husets forbrug, så solen lader ikke batteriet.`);
    }
    return { title: "Hvorfor gemmes batteriet?", text, items };
  }
  if (w.state !== "charge") {
    // Batteriet bruges (eller solen dækker huset). Blev det ladet fra nettet i nat? Så sig det
    const now = Date.now();
    const q = (ctx.done || []).map((t) => +new Date(t)).filter((t) => t < now && t > now - 14 * 3600e3).sort((x, y) => x - y);
    const night = q.length ? { from: q[0], to: q[q.length - 1] + 900e3 } : null;
    const charged = night ? `Batteriet blev ladet fra nettet ${new Date(night.from).getHours() < 6 || new Date(night.from).getDate() !== new Date().getDate() ? "i nat" : "tidligere i dag"} kl. ${hh(new Date(night.from).toISOString())}–${hh(new Date(night.to).toISOString())}, hvor strømmen var billigst. ` : "";
    const text = sunNow
      ? `${charged}Solen dækker huset lige nu${sunNow.extra ? ", og overskuddet lader batteriet" : ""}.`
      : `${charged}Lige nu koster strømmen ${kr(w.now_price)} kr/kWh, så batteriet bruges i stedet for at købe fra nettet.`;
    const pc = a.planned_charge || w.charge_plan;
    if (w.planned_charge && pc && pc.start && pc.kwh > 0.05) {
      const s0 = new Date(pc.start), n0 = new Date();
      const tomorrow = new Date(n0.getFullYear(), n0.getMonth(), n0.getDate() + 1);
      const word = s0 >= tomorrow ? (s0.getHours() < 6 && n0.getHours() >= 18 ? "i nat " : "i morgen ") : s0.getHours() < 6 ? "i nat " : "i dag ";
      items.push(`Næste opladning fra nettet: ${word}kl. ${hh(pc.start)}–${hh(pc.end)} (ca. ${k1(pc.kwh)} kWh${pc.avg_price != null ? `, ca. ${kr(pc.avg_price)} kr/kWh` : ""}).`);
    } else {
      // Hvor længe rækker batteriet? (planens Bruges-række) – og skal noget gemmes til de dyre timer?
      const fut = (l) => (l || []).map((t) => +new Date(t)).filter((t) => t + 900e3 > now).sort((x, y) => x - y);
      const us = fut(ctx.useSlots), hs = fut(ctx.holdSlots);
      if (us.length) {
        const end = new Date(us[us.length - 1] + 900e3).toISOString();
        items.push(hs.length
          ? `Batteriet bruges efter planen frem til ca. kl. ${hh(end)}. Ind imellem gemmes det, så der er strøm nok til de dyreste timer.`
          : `Der er strøm nok i batteriet til at dække huset frem til ca. kl. ${hh(end)}, så det skal ikke gemmes til de dyre timer – det bruges fra nu af.`);
      }
      else if (nm && !night) items.push(nm.text);
      if (c.code === "price") items.push("Der lades ikke mere fra nettet i dag: prisforskellen til de dyre timer er for lille til at betale sig.");
    }
    return { title: sunNow ? "Solen dækker huset" : "Hvorfor bruges batteriet nu?", text, items };
  }
  if (nm && nm.past) return { title: "Hvorfor blev der ikke ladet i nat?", text: nm.text, items };
  return null;
}

/** Næste opladning fra nettet som tekst, fx "Lader i nat 03:00–04:00: ca. 2,5 kWh op til 64 %". */
function chargePlanText(a) {
  if (!("planned_charge" in a) || a.battery_kwh == null) return "";
  const c = a.planned_charge;
  if (!c) return "<b>Ingen opladning fra nettet planlagt</b>";
  const s = new Date(c.start), e = new Date(c.end), now = new Date();
  const clock = (d) => d.toLocaleTimeString("da-DK", { hour: "2-digit", minute: "2-digit" }).replace(".", ":");
  const nextDay = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1);
  const word = s <= now ? "nu" : s.getHours() < 6 && s - now < 12 * 3600e3 ? "i nat" : s < nextDay ? "i dag" : "i morgen";
  const dec = (v) => String(v).replace(".", ",");
  const parts = c.periods > 1 ? ` (${c.periods} tidsrum, ${dec(Math.round(c.hours * 10) / 10)} t)` : "";
  const more = c.day_cycle && c.peak_from ? ` · til aftenens dyre timer fra kl. ${clock(new Date(c.peak_from))}`
    : c.prices_pending ? " · flere timer kan komme til, når morgendagens priser kommer ca. kl. 13" : "";
  return `<b>Lader ${word} ${clock(s)}–${clock(e)}</b>${parts}: ca. ${dec(c.kwh)} kWh op til ${c.target_soc} % · ca. ${dec(c.cost.toFixed(0))} kr${more}`;
}

const MODULES = [
  {
    id: "battery", name: "Batteri", icon: "mdi:home-battery", sw: "control_battery",
    groups: [
      { title: "Opladning fra nettet", items: ["battery_max_charge_kw", "battery_grid_buffer", "battery_charge_hours", ["battery_charge_from", "battery_charge_to"]] },
      { title: "Brug af batteriet", items: ["battery_discharge_hours", ["battery_discharge_from", "battery_discharge_to"],
        { sw: "battery_sell", label: "Sælg fra batteriet til nettet", note: "Slået fra bruges batteriet kun i huset" }] },
      { title: "Grænser", items: ["battery_min_spread", "battery_min_soc", "battery_max_soc", "battery_capacity"] },
      { title: "Solprognose", items: ["battery_solar_forecast_pct"] },
      { title: "Solstrøm: sælg eller gem", items: ["battery_solar_sell_margin"] },
      { title: "Batteri fra nettet", items: [{ sw: "battery_full_charge", label: "Lad batteriet helt op i de billigste timer",
      note: "Fra laveste til højeste niveau – også når der er sol på vej" }] },
    ],
  },
  {
    id: "hotwater", name: "Varmt vand", icon: "mdi:water-boiler", sw: "control_hotwater",
    groups: [
      { title: null, items: ["hotwater_hours", ["hotwater_from", "hotwater_to"]] },
      { title: "Solcelleoverskud", items: ["hotwater_surplus_kw", { sw: "hotwater_surplus_smart", label: "Kun når det betaler sig",
        note: "Sælg i stedet, hvis salgsprisen er højere end den billige time senere" }] },
      { title: "Temperatur", items: ["hotwater_boost_temp", "hotwater_normal_temp"] },
      { title: "Efter behov", items: ["hotwater_watch_temp", "hotwater_min_temp"] },
    ],
  },
  {
    id: "heating", name: "Varme", icon: "mdi:heat-pump", sw: "control_heating",
    groups: [
      { title: null, items: ["heating_base_temp", "heating_max_outdoor"] },
      { title: "Plan", items: [{ sw: "heating_auto", label: "Automatisk plan",
        note: "Vælger selv sparetimer i dagens dyre toppe og forvarmer i de billigste timer før dem" }] },
      { title: "Ekstra varme i billige timer", items: ["heating_boost_degrees", "heating_boost_hours", ["heating_boost_from", "heating_boost_to"]] },
      { title: "Spar i dyre timer", items: ["heating_reduce_degrees", "heating_reduce_hours", ["heating_reduce_from", "heating_reduce_to"]] },
      { title: "Lille luft-til-luft varmepumpe (fx vinterbeskyttelse)", fold: "air", items: [{ sw: "heating_off_in_reduce", label: "Sluk i sparetimer",
        note: "Kun til små luft-til-luft varmepumper, fx i et sommerhus – pumpen slukkes helt i de dyre timer og tændes igen bagefter" },
        "heating_min_indoor"] },
    ],
  },
  { id: "solar", name: "Solceller", icon: "mdi:solar-power", sw: "control_solar",
    groups: [{ title: null, items: ["solar_export_min_price"] },
      { title: "Batteri fra nettet", items: [{ sw: "battery_full_charge", label: "Lad batteriet helt op i de billigste timer",
      note: "Fra laveste til højeste niveau – også når der er sol på vej" }] }] },
];

// "Lad batteriet helt op" står både under Batteri og Solceller
const HELP_OPTIMIZER = { k: ["battery_capacity"], t: "Sådan planlægges batteriet",
  d: "SmartHus regner alle muligheder igennem for batteriet kvarter for kvarter frem til de sidste kendte priser: lade fra nettet, gemme eller bruge – ud fra pris, husets forventede forbrug, solprognosen, ladetab, min./maks. niveau, ladeeffekt, min. prisforskel og ekstra buffer – og vælger den billigste plan samlet set. Så lades der kun, når strømmen faktisk bruges i dyrere timer, og batteriet gemmes til de dyreste timer, når det ikke rækker til det hele. 'Lad helt op' og salg fra batteriet virker som før." };
const HELP_FULL_CHARGE = { k: ["battery_full_charge"], t: "Lad batteriet helt op",
  d: "Slået til lades batteriet fra nettet fra laveste til højeste niveau i nattens billigste timer – også når solen ventes at fylde det, og uanset prisforskellen. Antallet af timer regnes ud fra batteriets størrelse og den maks. ladeeffekt (0 kW = ikke sat, så sker der intet). Det giver mening, hvis du venter et større forbrug end normalt (gæster, byggeri, sauna), hvis vejrudsigten er usikker, eller hvis du vil have strøm i reserve ved strømsvigt. Men det kan koste på besparelsen: bliver strømmen ikke brugt i de dyre timer bagefter, har du betalt for den plus ca. 10 % tab, og kommer der sol, mens batteriet er fuldt, må solstrømmen sælges billigt i stedet for at blive gemt. Den pris vises for sig som 'Fuld opladning (dit valg)' og trækkes ikke fra SmartHus' besparelse. Til daglig er det som regel billigst at have den slået fra – så lader SmartHus kun det, huset forventes at bruge." };

// Forklaringer under "Sådan virker indstillingerne" (foldet sammen). k = indstillingen(e), der skal
// findes, for at forklaringen vises – så kunden kun ser det, der passer til hans anlæg.
const HELP = {
  battery: [
    { k: ["battery_max_charge_kw"], t: "Maks. ladeeffekt fra nettet",
      d: "Hvor hurtigt inverteren kan lade batteriet fra nettet, fx 3 kW. SmartHus regner time for time ud, hvad huset bruger, og hvad solen ventes at give i morgen, og lader kun det, der mangler – ladetiden er det, der mangler, delt med ladeeffekten. 0 = ikke sat, så bruges 'Timer at lade'." },
    { k: ["battery_grid_buffer"], t: "Ekstra buffer ved netopladning",
      d: "Når SmartHus alligevel lader fra nettet, lades så mange kWh ekstra oven i det, den selv regner ud – uanset prisforskellen, i de billigste kvarterer inden opladningen slutter. Til morgener med højere forbrug end normalt (fx når varmepumpen varmer vand). Lades kun op til maks. niveau. Standard 1 kWh, 0 = ingen buffer." },
    { k: ["battery_charge_hours"], t: "Timer at lade",
      d: "Bruges kun til salg fra batteriet – ellers finder SmartHus selv de bedste tider at lade. Højst så mange af døgnets billigste timer må batteriet lade fra nettet. SmartHus vælger selv timerne ud fra elprisen, når morgendagens priser kommer ved 13-tiden. Nattens opladning (kl. 18–8) lægges samlet i nattens billigste timer, også hen over midnat. Er ladeeffekten sat, bruges kun de timer, der skal til." },
    HELP_FULL_CHARGE,
    HELP_OPTIMIZER,
    { k: ["battery_charge_from"], t: "Tidsrum for opladning",
      d: "De billige timer søges kun inden for dette tidsrum. 00–24 betyder hele døgnet. Brug fx 00–06, hvis batteriet kun må lade om natten." },
    { k: ["battery_discharge_hours"], t: "Timer at sælge",
      d: "Højst så mange timer sælger batteriet til nettet med fuld kraft ('Batteri sælger' i grafen) – og kun når salgsprisen er mindst 'min. prisforskel' højere end ladeprisen inkl. ca. 10 % tab. Ellers er strømmen mere værd i huset, og der sælges ikke. Der holdes altid så meget tilbage, at huset klarer sig, til strømmen bliver billig igen. Resten af tiden dækker batteriet husets forbrug." },
    { k: ["battery_capacity"], t: "Gem batteriet til de dyre timer",
      d: "Rækker batteriet ikke til hele døgnet – også når solens forventede overskud er regnet med – gemmes det i de billige timer ('Batteri gemmes' i grafen): huset kører på nettet (og solen), batteriet hverken aflader eller lades fra nettet, og strømmen bruges i stedet i de dyreste timer før næste opladning ('Batteri bruges'). Under reserven ses, hvad det sparer i dag – målt indtil nu plus et skøn for resten af dagen. Kræver at anlægget kan stå stille – fx Growatt SPH, SigEnergy eller et script." },
    { k: ["battery_sell"], t: "Sælg fra batteriet",
      d: "Slået fra sælger batteriet aldrig til nettet – det bruges kun til husets eget forbrug." },
    { k: ["battery_discharge_from"], t: "Tidsrum for afladning",
      d: "De dyre timer søges kun inden for dette tidsrum, fx 16–21 for kun at bruge batteriet i aftenspidsen." },
    { k: ["battery_min_spread"], t: "Min. prisforskel",
      d: "Batteriet lades kun fra nettet, når husets dyre timer er mindst så meget dyrere end de billige timer. Og der sælges kun til nettet, når salgsprisen er mindst så meget højere end ladeprisen inkl. tab. Ellers kører batteriet normalt, fordi tabet (ca. 10 %) og slid ellers æder gevinsten. Er der en billig dal midt på dagen før en dyr aftentop, lades der også ekstra midt på dagen – lige nok til de timer i toppen, der er mindst så meget dyrere end dalen inkl. tab. 0,30–0,50 kr. er et godt udgangspunkt." },
    { k: ["battery_min_soc"], t: "Laveste niveau",
      d: "Batteriet aflades aldrig under dette niveau af SmartHus. Har inverteren selv en reserve-indstilling (fx Fronius), sættes den automatisk til det samme. Hæv det, hvis du vil have strøm i reserve, fx ved strømsvigt." },
    { k: ["battery_max_soc"], t: "Højeste niveau",
      d: "Opladning fra nettet stopper her, og batteriet lades først fra nettet igen, når det er faldet 2 %-point – så det ikke skifter frem og tilbage ved grænsen. 90–95 % skåner batteriet og efterlader plads til solstrøm." },
    { k: ["battery_capacity"], t: "Batteriets størrelse",
      d: "Den brugbare kapacitet i kWh – står på batteriet eller i inverterens app. Bruges til at regne ud, hvor meget der skal lades, hvor meget huset skal have i reserve, og hvor meget der kan sælges. Et forkert tal giver forkerte beslutninger." },
    { k: ["battery_capacity"], t: "Husets forbrugsmønster",
      d: "SmartHus lærer selv, hvad huset bruger time for time – hverdage og weekender hver for sig, og uden elbilens opladning. Mønsteret regnes forfra hver nat ud fra de seneste 14 dage, så det følger med, når forbruget ændrer sig (fx vinter, ny varmepumpe). De første 2 dage bruges et standardforbrug på 0,5 kW og 1,5 kW kl. 17–20. Varmes huset med el (fx en varmepumpe, også en der ikke er koblet på), lærer SmartHus selv, hvor meget forbruget stiger, når det bliver koldere, og regner vejrudsigten med – så der lades mere før en kold dag. Har varmepumpen sin egen måler, planlægges den for sig: døgnets forbrug ud fra vejrudsigten, flyttet efter SmartHus' spare- og ekstra-timer, og modellen retter sig selv hver nat ud fra, hvad den faktisk brugte." },
    { k: ["battery_capacity"], t: "Batteriets besparelse",
      d: "Besparelsen regnes, når strømmen i batteriet bruges: hvad den er værd i huset (eller sælges for), minus hvad den kostede at lade – netstrøm til købsprisen, solstrøm til den salgspris, du gav afkald på. En opladning om natten trækker derfor ikke dagens besparelse ned, før strømmen bruges." },
    { k: ["battery_solar_forecast_pct"], t: "Regn med af solprognosen",
      d: "Så stor en del af solprognosen bruges, når SmartHus planlægger batteriet. Lavere tal er mere forsigtigt: der lades mere fra nettet om natten, så der ikke mangler strøm til de dyre timer, hvis solen svigter. Højere tal køber mindre natstrøm, men risikerer dyr strøm om aftenen. 100 % bruger hele prognosen, 0 % regner slet ikke med sol." },
    { k: ["battery_solar_sell_margin"], t: "Sælg når gevinsten er mindst",
      d: "Midt på dagen kan det betale sig at sælge solstrømmen og lade batteriet billigt fra nettet senere. Det sker kun, når salgsprisen nu slår prisen for at lade senere med mindst dette beløb pr. kWh." },
  ],
  hotwater: [
    { k: ["hotwater_hours"], t: "Timer at opvarme",
      d: "Vandet varmes op i døgnets billigste sammenhængende timer inden for tidsrummet." },
    { k: ["hotwater_from"], t: "Tidsrum",
      d: "De billige timer søges kun inden for dette tidsrum. 00–24 betyder hele døgnet. Brug fx 00–07, så vandet er varmt til morgenbadet." },
    { k: ["hotwater_surplus_kw"], t: "Overskud over",
      d: "Sender solcellerne mere end dette ud på nettet, varmes vandet op med overskuddet. 0 slår det fra." },
    { k: ["hotwater_surplus_smart"], t: "Kun når det betaler sig",
      d: "Overskuddet bruges kun til vandet, når det er billigere end at sælge strømmen nu og varme op i en billig time senere." },
    { k: ["hotwater_boost_temp", "hotwater_normal_temp"], t: "Temperatur",
      d: "'Opvarm til' bruges i de billige timer og ved overskud. Resten af tiden holdes 'Normal temperatur', så vandvarmeren ikke selv varmer op i dyre timer." },
    { k: ["hotwater_watch_temp", "hotwater_min_temp"], t: "Efter behov",
      d: "Kommer vandet under 'Hold øje under', planlægger SmartHus en ekstra opvarmning i en billig time, før det når 'Laveste temperatur'. 0 slår det fra." },
  ],
  heating: [
    { k: ["heating_base_temp"], t: "Grundtemperatur",
      d: "Den temperatur, huset normalt holder. Ekstra varme og besparelse regnes ud fra den." },
    { k: ["heating_max_outdoor"], t: "Aktiv under udetemperatur",
      d: "Styringen holder pause, når det er så varmt ude, at der næsten ikke bruges varme." },
    { k: ["heating_auto"], t: "Automatisk plan",
      d: "SmartHus vælger selv sparetimer i dagens dyre toppe og forvarmer huset i de billigste timer før dem. Slår du den fra, styrer du selv antal timer og tidsrum." },
    { k: ["heating_boost_degrees", "heating_boost_hours"], t: "Ekstra varme i billige timer",
      d: "Huset varmes lidt ekstra op i de billigste timer og bruger varmen bagefter. Huset virker som et batteri. 0 grader slår det fra." },
    { k: ["heating_reduce_degrees", "heating_reduce_hours"], t: "Spar i dyre timer",
      d: "Temperaturen sænkes i de dyreste timer. 1–2 grader mærkes sjældent, især når huset er forvarmet. 0 grader slår det fra." },
    { k: ["heating_boost_from", "heating_reduce_from"], t: "Tidsrum",
      d: "Ekstra varme og sparetimer søges kun inden for hvert sit tidsrum – også med 'Automatisk plan'. 00–24 betyder hele døgnet." },
    { k: ["heating_off_in_reduce"], t: "Sluk i sparetimer",
      d: "Kun til små luft-til-luft varmepumper, fx i et sommerhus med vinterbeskyttelse: pumpen slukkes helt i de dyre timer og tændes igen bagefter. Bliver det koldere inde end 'Mindste indetemperatur', springes sparetimerne over." },
    { k: ["heating_min_indoor"], t: "Mindste indetemperatur",
      d: "Frostsikring: bliver det koldere inde, springes sparetimerne over." },
  ],
  solar: [
    HELP_FULL_CHARGE,
    { k: ["solar_export_min_price"], t: "Stop eksport under",
      d: "Er salgsprisen under denne grænse, stoppes eksporten (kræver at inverteren kan begrænse eksport), og batteriet lader af solstrømmen i stedet, hvis der er plads. 0 kr. betyder kun ved negativ pris." },
  ],
  car: [
    { k: ["_target_soc", "_hours"], t: "Lad til / Timer at lade",
      d: "Kender SmartHus bilens batteriniveau, lades der til den valgte procent, og ladetiden beregnes automatisk. Kan SmartHus hverken se niveauet eller om kablet sidder i, lades det valgte antal timer. Opladningen lægges i de billigste timer, før bilen skal være klar." },
    { k: ["_ready_hour"], t: "Klar kl.",
      d: "Hvornår bilen skal være færdig. Jo længere tid til, desto flere billige timer at vælge imellem." },
    { k: ["_manual_soc"], t: "Batteriniveau nu",
      d: "Til biler uden måler – eller når bilens måler ikke svarer: står på 0 %, når bilen sættes til – ret det til det rigtige niveau, så beregnes ladetiden. Det skønnes videre, mens bilen lader." },
    { k: ["_car_target"], t: "Lademål i bilen",
      d: "Har bilen selv et lademål, holdes laderen tændt lidt længere end beregnet, og bilen stopper selv." },
    { k: ["_battery_capacity", "_charge_power"], t: "Bil og lader",
      d: "Bilens batteristørrelse og laderens effekt bruges til at regne ladetiden ud. Brug det, laderen faktisk giver – fx 11 kW på 3-faset 16 A." },
    { k: ["_keep_battery"], t: "Gem husbatteriet under opladning",
      d: "Lader bilen fra nettet, aflader husbatteriet ikke – så strømmen i batteriet ikke ender i bilen. Solcelleladning påvirker ikke batteriet." },
    { k: ["_solar"], t: "Solcelleladning",
      d: "Ladestrømmen følger solcelleoverskuddet, 1 A ad gangen. Laderen starter, når overskuddet er over startgrænsen, og holder sig mellem mindste og største ladestrøm." },
    { k: ["ev_max_total_power"], t: "Maks. samlet ladeeffekt",
      d: "Grænse for alle biler tilsammen, så hovedsikringen ikke overbelastes. 0 = ingen grænse." },
  ],
};

const CAR_COLORS = [COLORS.ev, COLORS.ev2, COLORS.ev3];
/** Batteriniveau – "ca." når det er skønnet ud fra den ladede energi (bilen har ikke meldt et nyt tal). */
const socT = (a) => `${a.soc_estimated ? "ca. " : ""}${nf(a.soc, 0)} %${a.range_km != null ? ` (${nf(a.range_km, 0)} km)` : ""}`;
const socNote = (a) => {
  if (!a.soc_estimated || a.soc_reported == null || !a.soc_reported_at) return "";
  const t = new Date(a.soc_reported_at), now = new Date();
  const day = t.toDateString() === now.toDateString() ? "" : `${t.getDate()}/${t.getMonth() + 1} `;
  return `Bilen har ikke sendt SoC siden ${day}kl. ${hh(t)} (${nf(a.soc_reported, 0)} %)`;
};

/** Et felt pr. elbil. Bilens id er fx "ev" eller "ev_tesla". */
function carModule(cid, name, first) {
  const groups = [
    { title: null, items: [`${cid}_manual_soc`, `${cid}_target_soc`, `${cid}_ready_hour`, { day: cid }, `${cid}_hours`] },
    { title: "Lademål i bilen", items: [{ sw: `${cid}_car_target`, label: "Bilen stopper selv ved lademålet",
      note: "Laderen holdes tændt lidt længere end beregnet, og bilen stopper selv" }, `${cid}_extra_hours`] },
    { title: "Husbatteri", items: [{ sw: `${cid}_keep_battery`, label: "Gem husbatteriet under opladning",
      note: "Husbatteriet aflader ikke, mens bilen lader fra nettet" }] },
    { title: "Bil og lader", items: [`${cid}_battery_capacity`, `${cid}_charge_power`] },
    { title: "Solcelleladning", items: [`${cid}_solar_start_kw`, `${cid}_solar_min_a`, `${cid}_solar_max_a`] },
  ];
  if (first) groups.push({ title: "Alle elbiler", items: ["ev_max_total_power"] });
  return { id: cid, car: true, name, icon: "mdi:car-electric", sw: `control_${cid}`, groups };
}

const EV_LABELS = {
  manual_soc: "Batteriniveau nu",
  extra_hours: "Ekstra ladetid",
  solar_start_kw: "Start ved sol over",
  solar_min_a: "Mindste ladestrøm",
  solar_max_a: "Største ladestrøm",
  target_soc: "Lad til",
  ready_hour: "Klar kl.",
  charge_power: "Ladeeffekt",
  battery_capacity: "Batteristørrelse",
  hours: "Timer at lade",
};

const NUMBER_LABELS = {
  hotwater_surplus_kw: "Overskud over",
  solar_export_min_price: "Stop eksport under",
  ev_max_total_power: "Maks. samlet ladeeffekt",
  ev_target_soc: "Lad til",
  ev_ready_hour: "Klar kl.",
  ev_charge_power: "Ladeeffekt",
  ev_battery_capacity: "Batteristørrelse",
  ev_hours: "Timer at lade",
  battery_charge_hours: "Timer at lade",
  battery_discharge_hours: "Timer at sælge",
  battery_min_spread: "Min. prisforskel",
  battery_min_soc: "Laveste niveau",
  battery_max_soc: "Højeste niveau",
  battery_capacity: "Batteriets størrelse",
  battery_solar_sell_margin: "Sælg når gevinsten er mindst",
  battery_solar_forecast_pct: "Regn med af solprognosen",
  battery_max_charge_kw: "Maks. ladeeffekt fra nettet",
  battery_grid_buffer: "Ekstra buffer ved netopladning",
  hotwater_hours: "Timer at opvarme",
  hotwater_boost_temp: "Opvarm til",
  hotwater_normal_temp: "Normal temperatur",
  hotwater_watch_temp: "Hold øje under",
  heating_min_indoor: "Mindste indetemperatur",
  hotwater_min_temp: "Laveste temperatur",
  heating_base_temp: "Grundtemperatur",
  heating_max_outdoor: "Aktiv under udetemperatur",
  heating_boost_degrees: "Hæv med",
  heating_boost_hours: "Timer at hæve",
  heating_reduce_degrees: "Sænk med",
  heating_reduce_hours: "Timer at sænke",
};

const nf = (v, d = 2) =>
  v === null || v === undefined || isNaN(v)
    ? "–"
    : (Math.abs(v) < 0.5 * 10 ** -d ? 0 : Number(v)).toLocaleString("da-DK", { minimumFractionDigits: d, maximumFractionDigits: d });   // aldrig "−0"

const esc = (s) =>
  String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

const hh = (d) => `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
/** "i dag kl. 14:00", "i morgen kl. 04:30" – og midnat som "i nat kl. 00:00" (slutningen af i dag). */
const whenText = (d) => {
  const midnight = d.getHours() === 0 && d.getMinutes() === 0;
  const ref = midnight ? new Date(d.getTime() - 1) : d;
  const d0 = new Date(); d0.setHours(0, 0, 0, 0);
  const n = Math.round((new Date(ref).setHours(0, 0, 0, 0) - d0) / 864e5);
  const day = n === 0 ? (midnight ? "i nat" : "i dag") : n === 1 ? (midnight ? "i morgen nat" : "i morgen")
    : ref.toLocaleDateString("da-DK", { weekday: "long", day: "numeric", month: "short" });
  return `${day} kl. ${hh(d)}`;
};

/** Saml 15-minutters tidsrum til kommende perioder, fx "i morgen 02:00–03:45". */
function upcoming(slots) {
  const now = Date.now();
  const times = (slots || []).map((s) => new Date(s).getTime()).sort((a, b) => a - b);
  const out = [];
  for (const t of times) {
    const last = out[out.length - 1];
    if (last && t === last.end) last.end = t + 900e3;
    else out.push({ start: t, end: t + 900e3 });
  }
  const today = new Date().toDateString();
  return out
    .filter((p) => p.end > now)
    .map((p) => {
      const a = new Date(p.start), b = new Date(p.end);
      const day = a.toDateString() === today ? "" : "i morgen ";
      return { text: `${day}${hh(a)}–${hh(b)}`, active: p.start <= now };
    });
}

class SmartHusCard extends HTMLElement {
  constructor() {
    super();
    this.attachShadow({ mode: "open" });
    this._closed = new Set(); // alle felter er foldet ud fra start
    this._panel = null;       // åbent indstillingspanel (null = overblikket)
    this._sel = null;
    this._solarSel = null;
    this._solarTab = "month";
    try {
      this._solarTab = localStorage.getItem("smarthus-card-solar-tab") || "month";
    } catch (e) { /* ingen lagring */ }
    this.shadowRoot.addEventListener("click", (ev) => this._onClick(ev));
    this.shadowRoot.addEventListener("input", (ev) => this._onSocInput(ev));
    this.shadowRoot.addEventListener("change", (ev) => this._onSocChange(ev));
  }

  static getStubConfig() {
    return {};
  }

  setConfig(config) {
    this._config = { prefix: "smarthus", title: "SmartHus", logo: "/smarthus_static/smarthus-mark.png", ...(config || {}) };
    this._sig = null;
  }

  getCardSize() {
    return 9;
  }

  getGridOptions() {
    return { columns: "full", min_columns: 6 };
  }

  set hass(hass) {
    this._hass = hass;
    Object.values(this._camEls || {}).forEach((el) => { el.hass = hass; });
    const sig = this._signature();
    if (sig !== this._sig) {
      this._sig = sig;
      this._render();
    }
  }

  // --- Hjælpere ---------------------------------------------------------
  _id(domain, key) {
    return `${domain}.${this._config.prefix}_${key}`;
  }
  /** Infoboksen "Hvorfor gemmes batteriet?" som HTML (tom, hvis der ikke er noget at forklare). */
  _whyHtml() {
    if (this._st("switch", "control_battery")?.state !== "on") return "";
    const a = this._st("sensor", "battery_reserve")?.attributes;
    if (!a) return "";
    const f = this._st("sensor", "solar_forecast")?.attributes;
    const why = batteryWhy(a, {
      prices: hourPrices(this._st("sensor", "current_price")?.attributes),
      solarRemaining: a.forecast?.today_rest?.solar_kwh ?? (f && f.available ? f.remaining_kwh : null),
      cover: f?.panel_cover,
      done: this._st("binary_sensor", "battery_charge_now")?.attributes?.slots,
      solarSlots: this._st("binary_sensor", "battery_solar_now")?.attributes?.slots,
      useSlots: this._st("binary_sensor", "battery_use_now")?.attributes?.slots,
      holdSlots: this._st("binary_sensor", "battery_hold_now")?.attributes?.slots,
      flow: this._st("sensor", "energy_flow")?.attributes,
    });
    return why ? `<div class="res-info"><b>${esc(why.title)}</b> ${esc(why.text)}${why.items.length ? `<ul>${why.items.map((t) => `<li>${esc(t)}</li>`).join("")}</ul>` : ""}</div>` : "";
  }

  _st(domain, key) {
    return this._hass?.states[this._id(domain, key)];
  }
  _num(domain, key) {
    const s = this._st(domain, key);
    if (!s || s.state === "unknown" || s.state === "unavailable") return null;
    const v = parseFloat(s.state);
    return isNaN(v) ? null : v;
  }
  _cars() {
    if (!this._hass) return [];
    const pre = `switch.${this._config.prefix}_control_`;
    return Object.keys(this._hass.states)
      .filter((id) => id.startsWith(pre) && /^ev(_|$)/.test(id.slice(pre.length)))
      .map((id) => id.slice(pre.length))
      .sort((a, b) => (a === "ev" ? -1 : b === "ev" ? 1 : a.localeCompare(b)))
      .map((cid, i) => ({
        cid,
        name: this._st("sensor", `${cid}_smart_saving`)?.attributes?.car_name || "Elbil",
        color: CAR_COLORS[i % CAR_COLORS.length],
        connected: this._st("binary_sensor", `${cid}_charge_now`)?.attributes?.connected,
      }));
  }
  /**
   * Bil sat i laderen, men SmartHus styrer den ikke: en tydelig besked øverst med knapper til at slå styringen til og
   * åbne bilens indstillinger (lademål). Vises kun, når laderen selv melder, at bilen er tilsluttet.
   */
  _renderEvNudge() {
    if (this._st("switch", "control_master")?.state === "off") return "";
    this._nudgeOff = this._nudgeOff || new Set();
    const out = [];
    for (const c of this._cars()) {
      const src = this._st("binary_sensor", `${c.cid}_charge_now`)?.attributes?.connected_source;
      const plugged = c.connected === true && src === "sensor";
      if (!plugged) { this._nudgeOff.delete(c.cid); continue; }   // ny tilslutning viser beskeden igen
      if (this._st("switch", `control_${c.cid}`)?.state !== "off" || this._nudgeOff.has(c.cid)) continue;
      const name = c.name && c.name !== "Elbil" ? c.name : "Elbilen";
      out.push(`<div class="nudge" role="status">
        <ha-icon icon="mdi:ev-plug-type2"></ha-icon>
        <div class="nudge-txt"><b>${esc(name)} er sat til, men SmartHus styrer ikke opladningen</b>
          <span>Slå styringen til og vælg lademål, så bilen lader i de billigste timer.</span></div>
        <div class="nudge-btns">
          <button class="nudge-on" data-action="nudge-on" data-entity="switch.${this._config.prefix}_control_${c.cid}">Slå til</button>
          <button class="nudge-set" data-action="nudge-set">Lademål</button>
          <button class="nudge-x" data-action="nudge-off" data-cid="${c.cid}" aria-label="Skjul beskeden">×</button>
        </div></div>`);
    }
    return out.join("");
  }
  /** Biler i overblikket: en bil, der ikke sidder i laderen, skjules – medmindre ingen er tilsluttet. */
  _visibleCars(list) {
    const shown = list.filter((c) => c.connected !== false || c.cid === this._viewCar);
    return shown.length ? shown : list;
  }
  _forceKey(cid) {
    return cid === "ev" ? "ev_force" : `${cid}_force`;
  }
  _modules() {
    const all = this._cars();
    const cars = this._visibleCars(all).map((c) => carModule(c.cid, c.name, c.cid === all[0]?.cid));
    return [...cars, ...MODULES].filter((m) => this._st("switch", m.sw));
  }
  _label(key) {
    if (key === "hotwater_boost_temp" && !this._st("number", "hotwater_normal_temp")) return "Maks. temperatur";
    if (NUMBER_LABELS[key]) return NUMBER_LABELS[key];
    const suffix = Object.keys(EV_LABELS).find((k) => key.endsWith(`_${k}`));
    return suffix ? EV_LABELS[suffix] : this._st("number", key)?.attributes.friendly_name || key;
  }

  _signature() {
    if (!this._hass) return "";
    const tag = `.${this._config.prefix}_`;
    const parts = [];
    for (const [id, s] of Object.entries(this._hass.states)) {
      if (id.includes(tag)) parts.push(id, s.last_updated);
    }
    return parts.join("|") + `|${this._hass.themes?.darkMode}`;
  }

  // --- Prisdata ---------------------------------------------------------
  _hours() {
    const s = this._st("sensor", "current_price");
    if (!s) return [];
    const all = [...(s.attributes.today || []), ...(s.attributes.tomorrow || [])];
    const map = new Map();
    const avg = (v) => (v.length ? v.reduce((x, y) => x + y, 0) / v.length : null);
    for (const p of all) {
      // Hel time i UTC – så de to timer 02–03, når vi skifter til vintertid, ikke lægges sammen
      const k = Math.floor(new Date(p.start).getTime() / 3600e3) * 3600e3;
      if (!map.has(k)) map.set(k, { start: new Date(k), prices: [], sales: [] });
      map.get(k).prices.push(p.price);
      if (typeof p.sale === "number") map.get(k).sales.push(p.sale);
    }
    return [...map.values()]
      .sort((a, b) => a.start - b.start)
      .map((h) => ({ start: h.start, price: avg(h.prices), sale: avg(h.sales) }));
  }

  // --- Render -----------------------------------------------------------
  _render() {
    if (!this._hass || !this._config) return;
    const priceState = this._st("sensor", "current_price");
    const html = !priceState
      ? `<div class="empty">Kunne ikke finde SmartHus-integrationen. Tjek at den er installeret, eller angiv <code>prefix</code> i kortets opsætning.</div>`
      : `${(() => { const scene = this._renderScene(), solar = this._renderSolar();
          return `${this._renderEvNudge()}<div class="top${scene ? "" : " no-scene"}${solar ? "" : " no-solar"}">${scene}${this._renderHeader()}${solar}${this._renderStrip()}</div>`; })()}
        ${this._renderDock()}
        <div class="ver">SmartHus v${SMARTHUS_CARD_VERSION}</div>`;
    this._update(html, priceState && this._hass.themes?.darkMode ? "dark" : "");
  }

  /**
   * Opdatér kortet uden at siden hopper: stilarket og ha-card bevares, højden holdes under
   * udskiftningen, og rullepositionen i dashboardet sættes tilbage bagefter.
   */
  _update(html, cls) {
    if (this._sliding) return;       // tegn ikke kortet om, mens der trækkes i en skyder
    let card = this.shadowRoot.querySelector("ha-card");
    if (!card) {
      this.shadowRoot.innerHTML = `${this._css()}<ha-card></ha-card>`;
      card = this.shadowRoot.querySelector("ha-card");
    }
    const scrollers = this._scrollers();
    const h = card.offsetHeight;
    if (h) card.style.minHeight = `${h}px`;
    card.className = cls;
    // Kameraerne bor uden for det, der tegnes om, så videoen ikke starter forfra ved hver opdatering
    let body = card.querySelector(":scope > .sh-body");
    if (!body) {
      card.innerHTML = `<div class="sh-body"></div><div class="sh-cams"></div>`;
      body = card.firstElementChild;
    }
    body.innerHTML = html;
    this._syncCameras(card);
    const restore = () => scrollers.forEach(([el, top]) => { if (Math.abs(el.scrollTop - top) > 1) el.scrollTop = top; });
    restore();
    requestAnimationFrame(() => {
      card.style.minHeight = "";
      restore();
    });
  }

  /** Alle elementer over kortet, der er rullet (også gennem Home Assistants shadow DOM). */
  _scrollers() {
    const out = [];
    let n = this;
    while (n) {
      if (n.nodeType === 1 && n.scrollTop > 0) out.push([n, n.scrollTop]);
      n = n.parentNode || n.host;
    }
    const root = document.scrollingElement;
    if (root && root.scrollTop > 0 && !out.some(([el]) => el === root)) out.push([root, root.scrollTop]);
    return out;
  }

  /** Klokken og datoen øverst på kortet. */
  _clockHtml() {
    const d = new Date();
    const time = `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
    const cap = (t) => t.charAt(0).toUpperCase() + t.slice(1);
    const long = cap(d.toLocaleDateString("da-DK", { weekday: "long", day: "numeric", month: "long" }));
    const short = cap(d.toLocaleDateString("da-DK", { weekday: "short", day: "numeric", month: "short" }));
    return `<span class="clock-time">${time}</span><span class="clock-date long">${esc(long)}</span><span class="clock-date short">${esc(short)}</span>`;
  }

  // Klokken tikker selv – uden at hele kortet tegnes forfra
  connectedCallback() {
    clearInterval(this._clockTimer);
    this._clockTimer = setInterval(() => {
      const el = this.shadowRoot.querySelector(".clock");
      if (el) {
        const html = this._clockHtml();
        if (el.innerHTML !== html) el.innerHTML = html;
      }
    }, 5000);
  }

  disconnectedCallback() {
    clearInterval(this._clockTimer);
  }

  _renderHeader() {
    const price = this._num("sensor", "current_price");
    const sale = this._num("sensor", "sale_price");
    const cheap = this._st("binary_sensor", "cheap_now")?.state === "on";
    const exp = this._st("binary_sensor", "expensive_now")?.state === "on";
    const level = cheap ? "cheap" : exp ? "expensive" : "mid";
    const levelText = cheap ? "Billig strøm lige nu" : exp ? "Dyr strøm lige nu" : "Almindelig pris lige nu";
    const status = this._st("sensor", "status")?.state || "";
    const master = this._st("switch", "control_master");
    const masterOn = master?.state === "on";
    const sv = (k) => this._num("sensor", k);
    return `
      <div class="head">
        <div class="title-row">
          <div class="brand">
            ${this._logoImg()}
            <div class="title">${esc(this._config.title)}</div>
          </div>
          <div class="title-end">
            ${this._config.clock === false ? "" : `<div class="clock">${this._clockHtml()}</div>`}
          </div>
        </div>
        ${master ? `<div class="mode-row">${this._modeBtn(master.entity_id, masterOn, "Smart styring")}${masterOn ? "" : `<span class="mode-note">Alt kører som normalt</span>`}</div>` : ""}
        <div class="now level-${level}">
          <div class="price"><span class="value">${nf(price)}</span><span class="unit">kr/kWh</span></div>
          <div class="now-meta">
            <div class="level-text">${levelText}</div>
            <div class="sub">Salgspris ${nf(sale)} kr/kWh${this._st("sensor", "current_price")?.attributes?.price_source === "Strømligning" ? "<br>Pris fra Strømligning" : ""}</div>
          </div>
        </div>
        <div class="status" data-action="more" data-entity="${this._id("sensor", "status")}">${esc(status)}</div>
        <div class="sec-title">SmartHus-styringen har sparet dig</div>
        <div class="savings">
          ${this._saving("I dag", sv("savings_today"), "savings_today")}
          ${this._saving("Denne måned", sv("savings_month"), "savings_month")}
          ${this._saving("I alt", sv("savings_total"), "savings_total")}
        </div>
        ${this._savingParts()}
      </div>`;
  }

  /** Fordeling af den samlede SmartHus-besparelse (i alt) på elbil, batteri, varme og varmt vand. */
  _savingParts() {
    const total = this._st("sensor", "savings_total")?.attributes || {};
    const parts = SAVING_PARTS.filter((p) => total[p.key] != null)
      .map((p) => ({ ...p, v: total[p.key] }))
      .filter((p) => Math.abs(p.v) >= 0.005 || this._partConfigured(p.key));
    if (!parts.length) return "";
    return `<div class="parts-title">I alt fordelt på</div><div class="parts" aria-label="Besparelse i alt fordelt">
      ${parts.map((p) => `<button class="part" data-action="more" data-entity="${this._id("sensor", "savings_total")}">
        <ha-icon icon="${p.icon}"></ha-icon><span class="p-lbl">${p.label}</span><span class="p-val ${p.v < 0 ? "neg" : ""}">${nf(p.v, 0)} kr</span></button>`).join("")}
    </div>`;
  }

  _partConfigured(key) {
    if (key === "ev") return this._cars().length > 0;
    return !!this._st("switch", `control_${key === "heatpump" ? "heating" : key}`);
  }

  // --- Solceller --------------------------------------------------------
  _renderSolar() {
    const tab = SOLAR_TABS.some((t) => t.id === this._solarTab) ? this._solarTab : "month";
    const st = this._st("sensor", `solar_value_${tab}`);
    if (!st) {
      const fc = this._solarForecast();
      return fc ? `<div class="solar"><div class="solar-head"><div class="sec-title"><ha-icon icon="mdi:solar-power-variant"></ha-icon>Solprognose</div></div>${fc}</div>` : "";
    }
    const a = st.attributes || {};
    const total = (a.self_value || 0) + (a.export_income || 0);
    const produced = a.produced || 0;
    const selfShare = produced > 0 ? (a.self_kwh || 0) / produced : 0;
    const tabs = SOLAR_TABS.map((t) => `<button class="tab ${t.id === tab ? "on" : ""}" data-action="solar-tab" data-tab="${t.id}" aria-pressed="${t.id === tab}">${t.label}</button>`).join("");
    const noExport = a.has_export_meter === false;
    return `
      <div class="solar">
        <div class="solar-head">
          <div class="sec-title"><ha-icon icon="mdi:solar-power-variant"></ha-icon>Solceller</div>
          <div class="tabs" role="group" aria-label="Periode">${tabs}</div>
        </div>
        <button class="solar-big" data-action="more" data-entity="${st.entity_id}">
          <span class="value">${nf(total, 0)}</span><span class="unit">kr</span>
          <span class="big-lbl">samlet værdi af din solcellestrøm</span>
        </button>
        ${this._solarRoi()}
        <div class="kpis">
          ${this._kpi("Produceret", `${nf(produced, produced >= 100 ? 0 : 1)} kWh`, null, `solar_produced_${tab}`)}
          ${this._kpi("Sparet", `${nf(a.self_value, 0)} kr`, `${nf(a.self_kwh, 0)} kWh brugt selv`, `solar_saved_${tab}`, COLORS.solar_self)}
          ${this._kpi("Tjent ved salg", noExport ? "–" : `${nf(a.export_income, 0)} kr`, noExport ? "Kræver eksportmåler" : `${nf(a.export_kwh, 0)} kWh solgt${a.export_kwh > 0.05 ? `<br>snit ${nf(a.export_income / a.export_kwh, 2)} kr/kWh` : ""}`, `solar_sold_${tab}`, COLORS.solar_sold)}
        </div>
        ${produced > 0 && !noExport ? `
        <div class="share" aria-label="Egetforbrug ${Math.round(selfShare * 100)} procent">
          <i style="width:${selfShare * 100}%;background:${COLORS.solar_self}"></i><i style="width:${(1 - selfShare) * 100}%;background:${COLORS.solar_sold}"></i>
        </div>
        <div class="share-lbl"><span>${Math.round(selfShare * 100)} % brugt selv</span><span>${Math.round((1 - selfShare) * 100)} % solgt</span></div>` : ""}
        ${a.has_import_meter ? this._gridKpis(a, tab) : ""}
        ${this._solarForecast(true)}
        ${this._solarChart(tab)}
      </div>`;
  }

  /** Hvor stor en del af anlæggets pris strømmen har tjent hjem (kræver anlæggets pris i opsætningen). */
  _solarRoi() {
    const st = this._st("sensor", "solar_roi");
    if (!st || st.state === "unavailable" || st.state === "unknown") return "";
    const a = st.attributes || {};
    const pct = parseFloat(st.state) || 0;
    const sub = a.payback_year
      ? `Anslået tilbagebetalt i ${a.payback_year} · ca. ${nf(a.per_year, 0)} kr/år`
      : "Tilbagebetalingstid anslås efter en måneds data";
    return `
      <button class="roi" data-action="more" data-entity="${st.entity_id}" aria-label="Tilbagebetalt ${nf(pct, 1)} procent">
        <div class="roi-top"><span class="roi-lbl"><ha-icon icon="mdi:cash-refund"></ha-icon>Tilbagebetalt</span><span class="roi-val">${nf(pct, 1)} %</span></div>
        <div class="roi-bar"><i style="width:${Math.min(Math.max(pct, 0), 100)}%"></i></div>
        <div class="roi-sub"><span>${nf(a.earned, 0)} af ${nf(a.investment, 0)} kr</span><span>${sub}</span></div>
      </button>`;
  }

  /** Strøm købt fra nettet i perioden: mængde, pris, snitpris og hvor selvforsynende huset er. */
  _gridKpis(a, tab) {
    const kwh = a.import_kwh || 0;
    const own = a.self_kwh || 0;
    const self = own + kwh > 0 ? Math.round((own / (own + kwh)) * 100) : null;
    return `<div class="fc-title grid-title">Købt fra nettet</div>
      <div class="kpis fc-kpis">
        ${this._kpi("Købt", `${nf(kwh, kwh >= 100 ? 0 : 1)} kWh`, self != null ? `${self} % selvforsynende` : null, `grid_import_${tab}`, COLORS.expensive)}
        ${this._kpi("Betalt", `${nf(a.import_cost || 0, 0)} kr`, null, `grid_cost_${tab}`)}
        ${this._kpi("Snitpris", a.import_price != null ? `${nf(a.import_price, 2)} kr` : "–", "pr. kWh købt", `grid_cost_${tab}`)}
      </div>`;
  }

  /** Solprognose: i dag, resten af dagen, i morgen og en timekurve for i dag. */
  _solarForecast(withTitle = false) {
    const st = this._st("sensor", "solar_forecast");
    const a = st?.attributes || {};
    if (!st || !a.available) return "";
    const kwh = (v) => (v == null ? "–" : `${nf(v, v >= 100 ? 0 : 1)} kWh`);
    const peak = a.peak_time ? `top kl. ${hh(new Date(a.peak_time))}${a.peak_kw != null ? ` · ${nf(a.peak_kw, 1)} kW` : ""}` : null;
    const now = Date.now();
    const hours = (a.hours || []).filter((h) => h.kw != null);
    let chart = "";
    const first = hours.findIndex((h) => h.kw > 0.01);
    const last = hours.length - 1 - [...hours].reverse().findIndex((h) => h.kw > 0.01);
    if (first >= 0) {
      const rows = hours.slice(Math.max(0, first - 1), Math.min(hours.length, last + 2));
      const W = rows.length * 10, H = 46;
      const max = Math.max(...rows.map((r) => r.kw), 0.1);
      let nowX = null;
      const bars = rows.map((r, i) => {
        const t = new Date(r.start).getTime();
        const past = t + 3600e3 <= now;
        if (t <= now && now < t + 3600e3) nowX = i * 10 + ((now - t) / 3600e3) * 10;
        const h = (r.kw / max) * H;
        return `<rect x="${i * 10 + 1.5}" y="${H - h}" width="7" height="${h}" rx="1.5" fill="${COLORS.solar_sold}" opacity="${past ? 0.35 : 1}"><title>${hh(new Date(r.start))}: ${nf(r.kw, 1)} kW</title></rect>`;
      }).join("");
      const ticks = rows.map((r, i) => {
        const d = new Date(r.start);
        return d.getHours() % 3 === 0 ? `<span style="left:${((i * 10 + 5) / W) * 100}%">${String(d.getHours()).padStart(2, "0")}</span>` : "";
      }).join("");
      const wx = rows.some((r) => r.wx != null) ? `<div class="fc-wx" aria-hidden="true">${rows.map((r, i) => {
        const k = wxKind(r.wx, r.day !== false);
        return k ? `<span style="left:${((i * 10 + 5) / W) * 100}%" title="${hh(new Date(r.start))}: ${WX_TXT[k]}">${wxIcon(k)}</span>` : ""; }).join("")}</div>` : "";
      chart = `<div class="fc-chart">${wx}
          <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Forventet solproduktion time for time i dag">${bars}
            ${nowX != null ? `<line x1="${nowX}" x2="${nowX}" y1="0" y2="${H}" class="fc-now"/>` : ""}</svg>
          <div class="ticks c">${ticks}</div></div>`;
    }
    const pnow = a.power_now_kw != null ? ` · forventet nu ${nf(a.power_now_kw, 1)} kW` : "";
    return `<div class="fc">
        ${withTitle ? `<div class="fc-title">Solprognose${pnow}</div>` : pnow ? `<div class="fc-title">${pnow.slice(3)}</div>` : ""}
        <div class="kpis fc-kpis">
          ${this._kpi("I dag", kwh(a.today_kwh), peak, "solar_forecast")}
          ${this._kpi("Resten af dagen", kwh(a.remaining_kwh), null, "solar_forecast", COLORS.solar_sold)}
          ${this._kpi("I morgen", kwh(a.tomorrow_kwh), null, "solar_forecast")}
        </div>
        ${chart}
        ${a.panel_cover ? `<div class="cmp-sub" style="margin-left:0">${esc(coverText(a.panel_cover))}</div>` : ""}
        ${a.adjusted && a.learned_factor != null ? `<div class="cmp-sub" style="margin-left:0">Justeret efter anlæggets faktiske produktion de seneste ${a.learned_days} dage.</div>` : ""}
      </div>`;
  }

  _kpi(label, value, sub, key, color) {
    const ent = this._st("sensor", key);
    return `<button class="kpi" ${ent ? `data-action="more" data-entity="${ent.entity_id}"` : ""}>
      <span class="k-lbl">${color ? `<i style="background:${color}"></i>` : ""}${label}</span>
      <span class="k-val">${value}</span>${sub ? `<span class="k-sub">${sub}</span>` : ""}</button>`;
  }

  /** Søjler: dage (i dag/måned) eller måneder (år/i alt), delt i sparet og solgt. */
  _solarChart(tab) {
    const hist = this._st("sensor", "solar_value_total")?.attributes || {};
    const now = new Date();
    const pad = (n) => String(n).padStart(2, "0");
    let rows;
    if (tab === "today" || tab === "month") {
      const map = new Map((hist.days || []).map((d) => [d.period, d]));
      rows = [];
      for (let i = 29; i >= 0; i--) {
        const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
        const k = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
        rows.push({ k, label: `${d.getDate()}/${d.getMonth() + 1}`, tick: d.getDate() === 1 || i === 29 || i === 0 ? `${d.getDate()}/${d.getMonth() + 1}` : "", ...(map.get(k) || {}) });
      }
    } else if (tab === "year") {
      const map = new Map((hist.months || []).map((d) => [d.period, d]));
      rows = MONTHS.map((m, i) => {
        const k = `${now.getFullYear()}-${pad(i + 1)}`;
        return { k, label: `${m} ${now.getFullYear()}`, tick: m, ...(map.get(k) || {}) };
      });
    } else {
      // I alt: én søjle pr. år
      const years = new Map();
      for (const d of hist.months || []) {
        const y = d.period.slice(0, 4);
        const acc = years.get(y) || { k: y, label: y, tick: y };
        for (const [f, v] of Object.entries(d)) if (typeof v === "number") acc[f] = (acc[f] || 0) + v;
        years.set(y, acc);
      }
      rows = [...years.values()].sort((a, b) => a.k.localeCompare(b.k));
    }
    if (!rows.length || !rows.some((r) => r.produced)) {
      return `<div class="solar-empty">Historikken bygges op fra nu af – her kommer et søjlediagram over ${tab === "year" ? "månederne" : tab === "total" ? "årene" : "dagene"}.</div>`;
    }
    // Få søjler (fx år) holdes smalle og centreret
    const slots = Math.max(rows.length, 8), off = ((slots - rows.length) / 2) * 10;
    const W = slots * 10, H = 70;
    const max = Math.max(...rows.map((r) => (r.self_value || 0) + Math.max(r.export_income || 0, 0)), 0.01);
    const bars = rows.map((r, i) => {
      const a = Math.max(r.self_value || 0, 0) / max * H;
      const b = Math.max(r.export_income || 0, 0) / max * H;
      const sel = this._solarSel === r.k;
      const x = off + i * 10;
      return `<g data-action="solar-bar" data-k="${r.k}" class="sbar${sel ? " sel" : ""}">
        <rect x="${x}" y="0" width="10" height="${H}" fill="transparent"></rect>
        <rect x="${x + 1.5}" y="${H - a}" width="7" height="${a}" fill="${COLORS.solar_self}"></rect>
        <rect x="${x + 1.5}" y="${H - a - b}" width="7" height="${b}" fill="${COLORS.solar_sold}"></rect>
      </g>`;
    }).join("");
    const picked = rows.find((r) => r.k === this._solarSel);
    const info = picked
      ? `${picked.label}: <b>${nf(picked.produced, 1)} kWh</b> · sparet <b>${nf(picked.self_value)} kr</b> · solgt <b>${nf(picked.export_income)} kr</b>`
      : `<span class="lg-dot" style="background:${COLORS.solar_self}"></span>Sparet <span class="lg-dot" style="background:${COLORS.solar_sold}"></span>Solgt <span class="muted">· tryk på en søjle</span>`;
    const ticks = rows.map((r, i) => (r.tick ? `<span style="left:${((off + i * 10 + 5) / W) * 100}%">${r.tick}</span>` : "")).join("");
    return `
      <div class="schart">
        <div class="strip-info">${info}</div>
        <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Solcellernes værdi pr. ${tab === "year" ? "måned" : tab === "total" ? "år" : "dag"}">${bars}</svg>
        <div class="ticks c">${ticks}</div>
      </div>`;
  }

  _saving(label, v, key) {
    return `<button class="saving" data-action="more" data-entity="${this._id("sensor", key)}">
      <span class="s-val">${nf(v, 0)} kr</span><span class="s-lbl">${label}</span></button>`;
  }

  /** Sporene under prisgrafen (én pr. elbil + batteri, varmt vand og varme). */
  _lanes() {
    const carLanes = this._visibleCars(this._cars()).map((c) => ({ key: `${c.cid}_charge_now`, label: `${c.name} lader`, color: c.color, module: `control_${c.cid}` }));
    // "Batteri gemmes" kun for anlæg, der kan stå stille
    const hold = !!this._st("sensor", "battery_reserve")?.attributes?.battery_hold;
    return [...carLanes, ...LANES].filter((l) => this._st("switch", l.module) && this._st("binary_sensor", l.key)
      && (l.key !== "battery_hold_now" || hold));
  }

  _renderStrip() {
    const hours = this._hours();
    if (!hours.length) return `<div class="strip empty">Venter på elpriser…</div>`;
    const n = hours.length;
    const W = n * 10;
    const H = 100;
    const prices = hours.map((h) => h.price);
    const sales = hours.map((h) => h.sale).filter((v) => v !== null);
    // Y-akse med hele kroner (0,5 kr når priserne er lave, 2 kr når de er meget høje)
    const rawMax = Math.max(...prices, ...sales, 0.01), rawMin = Math.min(...prices, ...sales, 0);
    const span = rawMax - rawMin;
    const step = span <= 1.5 ? 0.5 : span > 8 ? 2 : 1;
    const max = Math.ceil(rawMax / step - 1e-9) * step;
    const min = rawMin < 0 ? Math.floor(rawMin / step + 1e-9) * step : 0;
    const sorted = [...prices].sort((a, b) => a - b);
    const q = (p) => sorted[Math.floor((sorted.length - 1) * p)];
    const lo = q(0.25), hi = q(0.75);
    const y0 = H * (max / (max - min));
    const scale = H / (max - min);
    const now = Date.now();
    const t0 = hours[0].start.getTime();
    const t1 = hours[n - 1].start.getTime() + 3600e3;
    const xOf = (t) => ((t - t0) / (t1 - t0)) * W;

    const bars = hours
      .map((h, i) => {
        const c = h.price <= lo ? COLORS.cheap : h.price >= hi ? COLORS.expensive : COLORS.mid;
        const top = h.price >= 0 ? y0 - h.price * scale : y0;
        const bh = Math.max(Math.abs(h.price) * scale, 0.8);
        const past = h.start.getTime() + 3600e3 <= now;
        const sel = this._sel === i;
        return `<rect x="${i * 10 + 1}" y="${top}" width="8" height="${bh}" rx="1.5" fill="${c}"
          opacity="${past ? 0.3 : sel ? 1 : 0.85}" data-action="bar" data-i="${i}" class="bar${sel ? " sel" : ""}"></rect>`;
      })
      .join("");

    const yTicks = [];
    for (let v = min; v <= max + 1e-9; v += step) yTicks.push(Math.round(v * 100) / 100);
    const grid = yTicks.map((v) => `<line x1="0" x2="${W}" y1="${y0 - v * scale}" y2="${y0 - v * scale}" class="${v === 0 ? "zeroline" : "gridline"}"></line>`).join("");
    const yAxis = yTicks.map((v, i) => `<span style="top:${(16 + ((y0 - v * scale) / H) * 110).toFixed(1)}px">${nf(v, step < 1 ? 1 : 0)}${i === yTicks.length - 1 ? " kr" : ""}</span>`).join("");

    // Salgsprisen som trappekurve oven på søjlerne
    let salePath = "";
    if (sales.length) {
      let pen = false;
      hours.forEach((h, i) => {
        if (h.sale === null) { pen = false; return; }
        const y = (y0 - h.sale * scale).toFixed(2);
        salePath += `${pen ? "L" : "M"}${i * 10} ${y}L${i * 10 + 10} ${y}`;
        pen = true;
      });
    }
    const saleSvg = salePath ? `<path d="${salePath}" class="saleline"></path>` : "";

    const nowX = xOf(now);
    const midnight = hours.find((h, i) => i > 0 && h.start.getHours() === 0);
    const midX = midnight ? xOf(midnight.start.getTime()) : null;

    // Spor for planlagte handlinger
    const lanes = this._lanes();
    const laneH = 7, gap = 4;
    const lanesSvg = lanes
      .map((l, li) => {
        const slots = this._st("binary_sensor", l.key).attributes.slots || [];
        const y = li * (laneH + gap);
        const op = this._st("switch", l.module)?.state === "on" ? 1 : 0.3;
        const rect = (s, o) => {
          const t = new Date(s).getTime();
          if (t < t0 || t >= t1) return "";
          return `<rect x="${xOf(t)}" y="${y}" width="${xOf(t + 900e3) - xOf(t) + 0.3}" height="${laneH}" fill="${l.color}" opacity="${o}"></rect>`;
        };
        // Lys nuance: fx solen dækker huset alene (batteriet er fuldt)
        let light = "";
        if (l.light) {   // sammenhængende perioder som ét felt (gennemsigtige felter må ikke overlappe)
          const ts = (this._st("binary_sensor", l.light)?.attributes?.slots || []).map((s) => new Date(s).getTime())
            .filter((t) => t >= t0 && t < t1).sort((x, z) => x - z);
          const runs = [];
          for (const t of ts) { const r = runs[runs.length - 1]; if (r && r[1] === t) r[1] = t + 900e3; else runs.push([t, t + 900e3]); }
          light = runs.map(([a, b]) => `<rect x="${xOf(a)}" y="${y}" width="${xOf(b) - xOf(a)}" height="${laneH}" fill="${l.color}" opacity="${op * 0.35}"></rect>`).join("");
        }
        const rects = light + slots.map((s) => rect(s, op)).join("");
        return `<rect x="0" y="${y}" width="${W}" height="${laneH}" fill="var(--sh-track)"></rect>${rects}`;
      })
      .join("");
    const lanesHeight = lanes.length ? lanes.length * (laneH + gap) - gap : 0;

    const ticks = hours
      .map((h, i) => ({ h, i }))
      .filter(({ h }) => h.start.getHours() % 6 === 0)
      .map(({ h, i }) => `<span style="left:${((i * 10) / W) * 100}%">${String(h.start.getHours()).padStart(2, "0")}</span>`)
      .join("");

    const selInfo = (() => {
      const i = this._sel;
      if (i === null || !hours[i]) {
        const cheapest = this._st("sensor", "cheapest_hour")?.state;
        const d = cheapest && !["unknown", "unavailable"].includes(cheapest) ? new Date(cheapest) : null;
        return d ? `Billigste time starter kl. ${hh(d)}${d.getDate() !== new Date().getDate() ? " i morgen" : ""}` : "Tryk på en søjle for at se prisen";
      }
      const h = hours[i];
      const day = h.start.getDate() === new Date().getDate() ? "i dag" : "i morgen";
      const end = new Date(h.start.getTime() + 3600e3);
      return `${day} kl. ${hh(h.start)}–${hh(end)}: <b>${nf(h.price)} kr/kWh</b>${h.sale !== null ? ` · salg <b>${nf(h.sale)} kr</b>` : ""}`;
    })();

    const legend = lanes
      .map((l) => {
        const per = (key) => upcoming(this._st("binary_sensor", key)?.attributes?.slots || []).map((p) => (p.active ? `nu–${p.text.split("–")[1]}` : p.text)).join(", ");
        let txt = per(l.key) || "Intet planlagt";
        if (l.light) {
          const main = per(l.key), lt = per(l.light);
          txt = [main && `${l.mainText} ${main}`, lt && `${l.lightText} ${lt}`].filter(Boolean).join(" · ") || "Intet planlagt";
        }
        const off = this._st("switch", l.module)?.state !== "on";
        return `<div class="lg ${off ? "off" : ""}"><i style="background:${l.color}"></i><span class="lg-name">${l.label}</span><span class="lg-val">${esc(txt)}</span></div>`;
      })
      .join("");

    return `
      <div class="strip">
        <div class="strip-info">${selInfo}</div>
        <div class="chart">
          <svg class="bars" viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Elpris pr. time i dag og i morgen">
            ${grid}
            ${midX !== null ? `<line x1="${midX}" x2="${midX}" y1="0" y2="${H}" class="midline"></line>` : ""}
            ${bars}
            ${saleSvg}
            ${nowX >= 0 && nowX <= W ? `<line x1="${nowX}" x2="${nowX}" y1="0" y2="${H}" class="nowline"></line>` : ""}
          </svg>
          ${midX !== null ? `<div class="daylbl" style="left:${(midX / W) * 100}%">I morgen</div>` : ""}
          <div class="daylbl first">I dag</div>
          <div class="yaxis" aria-hidden="true">${yAxis}</div>
        </div>
        ${lanes.length ? `<svg class="lanes" viewBox="0 0 ${W} ${lanesHeight}" preserveAspectRatio="none" style="height:${lanesHeight}px" aria-hidden="true">${lanesSvg}${nowX >= 0 && nowX <= W ? `<line x1="${nowX}" x2="${nowX}" y1="0" y2="${lanesHeight}" class="nowline"></line>` : ""}</svg>` : ""}
        <div class="ticks">${ticks}</div>
        ${saleSvg ? `<div class="pricekey"><span><i class="k-buy"></i>Købspris</span><span><i class="k-sale"></i>Salgspris</span></div>` : ""}
        ${legend ? `<div class="legend">${legend}</div>` : ""}
      </div>`;
  }

  /** Knapper for hvert område + det åbne indstillingspanel. */
  _renderDock() {
    const mods = this._modules();
    const cars = mods.filter((m) => m.car);
    const groups = [];
    if (cars.length) groups.push({ id: "ev", name: cars.length > 1 ? "Elbiler" : "Elbil", icon: "car", mods: cars, sub: cars.length === 1 ? cars[0].name : null });
    for (const [id, icon] of [["hotwater", "water"], ["heating", "heat"], ["battery", "battery"], ["solar", "solar"]]) {
      const m = mods.find((x) => x.id === id);
      if (m) groups.push({ id, name: m.name, icon, mods: [m] });
    }
    const cams = this._cameras();
    if (cams.length) groups.push({ id: "cameras", name: "Overvågning", icon: "cam", mods: [], line: `${cams.length} ${cams.length === 1 ? "kamera" : "kameraer"}` });
    if (!groups.length) return "";
    if (this._panel && !groups.some((g) => g.id === this._panel)) this._panel = null;
    const tiles = groups.map((g) => {
      const on = g.id === "cameras" || g.mods.some((m) => this._st("switch", m.sw)?.state === "on");
      const line = g.line || (g.mods.length === 1 ? this._moduleLine(g.mods[0], this._st("switch", g.mods[0].sw)?.state === "on") : `${g.mods.length} biler`);
      const sel = this._panel === g.id;
      return `<button class="tile${sel ? " sel" : ""}${on ? " on" : ""}" data-action="panel" data-panel="${g.id}" aria-expanded="${sel}"
          aria-label="${esc(g.name)}: ${esc(line)}">
        <span class="tile-ic">${this._dockIcon(g.icon)}${g.id === "cameras" ? "" : `<i class="tile-dot" title="${on ? "Styres af SmartHus" : "Styring slået fra"}"></i>`}</span>
        <span class="tile-name">${esc(g.sub || g.name)}</span>
        <span class="tile-line">${esc(line)}</span>
      </button>`;
    }).join("");
    const g = groups.find((x) => x.id === this._panel);
    const panel = g && g.id !== "cameras" ? `
      <section class="panel${this._panelAnim ? " anim" : ""}" aria-label="Indstillinger for ${esc(g.name)}">
        <div class="panel-head">
          <span class="panel-ic">${this._dockIcon(g.icon)}</span>
          <span class="panel-title">${esc(g.name)}<span>Indstillinger</span></span>
          <button class="panel-close" data-action="close-panel" aria-label="Luk og vis overblikket">
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 6 18 18M18 6 6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>Luk</button>
        </div>
        ${g.id === "ev" ? this._carViewPicker() + this._connectedPicker() : ""}
        <div class="panel-mods${g.mods.length > 1 ? " multi" : ""}">${g.mods.map((m) => this._renderModule(m, true)).join("")}</div>
      </section>` : "";
    this._panelAnim = false;
    return `<div class="dock" role="group" aria-label="Indstillinger">${tiles}</div>${panel}`;
  }

  /** De kameraer, der er valgt i opsætningen, og som findes i Home Assistant. */
  _cameras() {
    return (this._st("sensor", "cameras")?.attributes?.cameras || []).filter((id) => this._hass.states[id]);
  }

  /** Live video i panelet "Overvågning" – Home Assistants eget kamerakort klarer WebRTC, HLS og MJPEG. */
  _syncCameras(card) {
    const box = card.querySelector(":scope > .sh-cams");
    const ids = this._panel === "cameras" ? this._cameras() : [];
    const key = ids.join("|");
    const anim = this._panelAnim;
    if (ids.length) this._panelAnim = false;
    if (key !== this._camKey) {
      this._camKey = key;
      this._camEls = {};
      box.innerHTML = !ids.length ? "" : `
      <section class="panel${anim ? " anim" : ""}" aria-label="Overvågning">
        <div class="panel-head">
          <span class="panel-ic">${this._dockIcon("cam")}</span>
          <span class="panel-title">Overvågning<span>Live · tryk på et billede for at se det stort</span></span>
          <button class="panel-close" data-action="close-panel" aria-label="Luk og vis overblikket">
            <svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M6 6 18 18M18 6 6 18" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>Luk</button>
        </div>
        <div class="cam-grid">${ids.map((id) => `<div class="cam-slot" data-cam="${esc(id)}"></div>`).join("")}</div>
      </section>`;
      if (ids.length) this._mountCameras(box, ids, key);
    }
    // Versionslinjen skal stadig stå nederst
    card.querySelector(":scope > .ver")?.remove();
    if (ids.length) {
      const ver = card.querySelector(":scope > .sh-body > .ver");
      if (ver) card.appendChild(ver);
    }
  }

  async _mountCameras(box, ids, key) {
    let helpers;
    try { helpers = await window.loadCardHelpers(); } catch (e) { helpers = null; }
    if (key !== this._camKey) return;     // panelet er lukket imens
    for (const id of ids) {
      const slot = box.querySelector(`.cam-slot[data-cam="${CSS.escape(id)}"]`);
      if (!slot) continue;
      if (!helpers) { slot.innerHTML = `<div class="cam-err">Kunne ikke vise kameraet</div>`; continue; }
      const el = helpers.createCardElement({ type: "picture-entity", entity: id, camera_view: "live", show_state: false, tap_action: { action: "more-info" } });
      el.hass = this._hass;
      this._camEls[id] = el;
      slot.replaceChildren(el);
    }
  }

  /** Ikoner i SmartHus-stil: grønne streger med gul og blå detalje. */
  _dockIcon(kind) {
    const G = "var(--sh-ic, #1E9E5C)", A = "#F7B21B", B = "#0A6FB8";
    const st = `fill="none" stroke="${G}" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"`;
    const icons = {
      cam: `<rect x="3.5" y="9" width="18" height="14" rx="3" ${st}/><path d="m21.5 14 7-4v12l-7-4" ${st}/><circle cx="12.5" cy="16" r="3.2" fill="${A}"/>`,
      car: `<path d="M5 20v-4.5l2.4-5.2A2 2 0 0 1 9.2 9h11.6a2 2 0 0 1 1.8 1.3L25 15.5V20" ${st}/>
            <path d="M3.5 20h25v3.5a1 1 0 0 1-1 1H4.5a1 1 0 0 1-1-1Z" ${st}/>
            <circle cx="9.5" cy="24.5" r="2.4" fill="var(--card-background-color,#fff)" ${st}/><circle cx="22.5" cy="24.5" r="2.4" fill="var(--card-background-color,#fff)" ${st}/>
            <path d="M16.6 10.8 14 15.4h3l-2 4.2" fill="none" stroke="${A}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/>`,
      water: `<rect x="8.5" y="4" width="15" height="23" rx="4" ${st}/>
            <path d="M16 11.5c2.6 3 3.8 4.9 3.8 6.6a3.8 3.8 0 0 1-7.6 0c0-1.7 1.2-3.6 3.8-6.6Z" fill="${B}" opacity=".9"/>
            <path d="M12 27.5v2M20 27.5v2" ${st}/>`,
      heat: `<rect x="5" y="11" width="22" height="14" rx="2.5" ${st}/>
            <path d="M10.5 11v14M16 11v14M21.5 11v14M7 28h18" ${st}/>
            <path d="M11 7.5c-1-1.3 1-2.2 0-3.5M16 7.5c-1-1.3 1-2.2 0-3.5M21 7.5c-1-1.3 1-2.2 0-3.5" fill="none" stroke="${A}" stroke-width="1.9" stroke-linecap="round"/>`,
      battery: `<rect x="9" y="6" width="14" height="22" rx="2.5" ${st}/><path d="M13 3.5h6" ${st}/>
            <path d="M19.3 12.4a4.6 4.6 0 1 1-6.6 0" fill="none" stroke="${B}" stroke-width="2" stroke-linecap="round"/>
            <path d="M16 10.5v5" fill="none" stroke="${B}" stroke-width="2" stroke-linecap="round"/>
            <path d="M12 23.5h8" stroke="${G}" stroke-width="2.6" stroke-linecap="round"/>`,
      solar: `<circle cx="24" cy="8" r="3" fill="${A}"/>
            <path d="M24 2.2v1.3M24 12.5v1.3M18.2 8h1.3M28.5 8h1.3M19.9 3.9l.9.9M27.2 11.2l.9.9M28.1 3.9l-.9.9" stroke="${A}" stroke-width="1.6" stroke-linecap="round"/>
            <path d="M4 25.5 7.5 13h12.5L23.5 25.5Z" ${st}/>
            <path d="M5.8 19.3h16M11.6 13l-1.8 12.5M15.9 13l1.8 12.5M13.8 25.5v3.5M9.5 29h8.5" ${st}/>`,
    };
    return `<svg viewBox="0 0 32 32" width="30" height="30" aria-hidden="true">${icons[kind] || ""}</svg>`;
  }

  _renderModule(m, inPanel = false) {
    const sw = this._st("switch", m.sw);
    const on = sw.state === "on";
    const open = inPanel || !this._closed.has(m.id);
    const line = this._moduleLine(m, on);
    const body = open ? this._moduleBody(m) : "";
    return `
      <section class="mod ${open ? "open" : ""} ${on ? "on" : ""}">
        <div class="mod-head">
          ${inPanel
            ? `<div class="mod-main"><span class="mod-text"><span class="mod-name">${m.car ? esc(m.name) : "Styring"}</span><span class="mod-line">${esc(line)}</span></span></div>`
            : `<button class="mod-main" data-action="expand" data-mod="${m.id}" aria-expanded="${open}">
            <ha-icon icon="${m.icon}"></ha-icon>
            <span class="mod-text"><span class="mod-name">${m.name}</span><span class="mod-line">${esc(line)}</span></span>
            <span class="chev-lbl">${open ? "Skjul" : "Indstillinger"}</span><ha-icon class="chev" icon="mdi:chevron-down"></ha-icon>
          </button>`}
          ${this._toggle(sw.entity_id, on, `Styr ${m.name.toLowerCase()}`)}
        </div>
        ${body}
      </section>`;
  }

  _periods(key) {
    return upcoming(this._st("binary_sensor", key)?.attributes.slots).map((p) => p.text);
  }

  _moduleLine(m, on) {
    const isOn = (k) => this._st("binary_sensor", k)?.state === "on";
    const next = (k) => {
      const p = this._periods(k);
      return p.length ? p[0] : null;
    };
    if (!on) return m.car && this._st("switch", `${m.id}_solar`)?.state === "on"
      ? "Styring fra · lader kun med solcelleoverskud" : "Styring slået fra";
    const prefix = "";
    if (m.car) {
      const a = this._st("sensor", `${m.id}_smart_saving`)?.attributes || {};
      const k = `${m.id}_charge_now`;
      if (a.target_reached) return `${prefix}Ladet til ${socT(a)}`;
      const ca = this._st("binary_sensor", k)?.attributes || {};
      if (ca.connected === false) return `${prefix}Ikke tilsluttet laderen`;
      if (a.short_of_time) return `${prefix}Ikke tid nok – når ca. ${nf(a.soc_at_ready, 0)} % kl. ${a.ready_at ? hh(new Date(a.ready_at)) : ""}`;
      if (ca.solar_active) return `${prefix}Lader med sol · ${ca.solar_current} A${a.soc != null ? ` · ${socT(a)}` : ""}`;
      if (isOn(k)) return `${prefix}Lader nu${a.soc != null ? ` · ${socT(a)}` : ""}${a.done_at ? ` · klar kl. ${hh(new Date(a.done_at))}` : ""}`;
      const n = next(k);
      const dn = a.done_at ? new Date(a.done_at) : null;
      if (n && dn) return `${prefix}Lader ${n} · klar kl. ${hh(dn)}${a.soc != null ? ` · ${socT(a)} af ${nf(a.target_soc, 0)} %` : ""}`;
      return `${prefix}${n ? `Lader ${n}` : "Venter på priser"}${a.soc != null ? ` · ${socT(a)} af ${nf(a.target_soc, 0)} %` : ""}`;
    }
    switch (m.id) {
      case "battery": {
        const r = this._st("sensor", "battery_reserve");
        const ra = r?.attributes || {};
        if (isOn("battery_charge_now") && !ra.grid_charge?.skipping) return `${prefix}Lader fra nettet${ra.grid_charge && !ra.grid_charge.sell_solar_better ? ` til ${nf(ra.grid_charge.target_soc, 0)} %` : ""}`;
        if (ra.holding_for_reserve) return `Gemmer ${nf(ra.reserve_kwh, 1)} kWh til huset`;
        if (ra.sell_solar?.active) return `Sælger solstrøm · lader billigt senere`;
        if (ra.grid_charge?.skipping) return "Lader ikke fra nettet – solen fylder batteriet";
        if (isOn("battery_hold_now")) return `${prefix}Gemmes til de dyre timer${ra.battery_hold?.covers_price_from != null ? ` · bruges over ${nf(ra.battery_hold.covers_price_from)} kr/kWh` : ""}`;
        if (isOn("battery_discharge_now")) return `${prefix}Sælger${ra.sellable_kwh != null ? ` · ${nf(ra.sellable_kwh, 1)} kWh tilbage at sælge` : ""}`;
        const fd = ra.forecast?.today;
        const gain = fd ? (fd.house_saving || 0) + Math.max(fd.sell_gain || 0, 0) : 0;
        if (isOn("battery_use_now")) return `${prefix}Dækker huset${gain > 0.05 ? ` · sparer ca. ${nf(gain, 0)} kr i dag` : ""}`;
        if (gain > 0.05) return `${prefix}Sparer ca. ${nf(gain, 0)} kr i dag`;
        if (r && ra.reserve_kwh != null && ra.until) return `Reserve ${nf(ra.reserve_kwh, 1)} kWh til kl. ${hh(new Date(ra.until))}`;
        return `${prefix}${next("battery_charge_now") ? `Lader ${next("battery_charge_now")}` : "Normal drift"}`;
      }
      case "hotwater": {
        const a = this._st("binary_sensor", "hotwater_now")?.attributes || {};
        const t = a.water_temp != null ? ` · ${nf(a.water_temp, 0)} °C` : "";
        if (isOn("hotwater_now")) return `${prefix}${a.warm_enough ? "Varmt nok – venter" : "Opvarmer nu"}${t}`;
        if (a.heated_today && !isOn("hotwater_now")) return `${prefix}Varmet op i dag${t}`;
        if (a.solar_surplus) return `${prefix}${a.warm_enough ? "Varmt nok – venter" : "Varmer med solcelleoverskud"}${t}`;
        const dem = upcoming(a.demand_slots);
        if (dem.length) return `${prefix}Ekstra opvarmning ${dem[0].active ? "nu" : dem[0].text} – før vandet bliver for koldt${t}`;
        return `${prefix}${next("hotwater_now") ? `Opvarmer ${next("hotwater_now")}` : "Ingen plan"}${t}`;
      }
      case "heating": {
        const ha = this._st("binary_sensor", "heating_boost_now")?.attributes || {};
        const out = ha.outdoor_temp != null ? ` · ${nf(ha.outdoor_temp, 1)} °C` : "";
        if (ha.paused_warm_outside) return `${prefix}Pause – varmt ude${out}`;
        if (ha.frost_guard) return `${prefix}For koldt inde – sparer ikke · ${nf(ha.indoor_temp, 1)} °C inde`;
        if (ha.off_in_reduce && isOn("heating_reduce_now")) return `${prefix}Slukket i sparetimen${out}`;
        if (isOn("heating_boost_now")) return `${prefix}Ekstra varme nu${out}`;
        if (isOn("heating_reduce_now")) return `${prefix}Sparer på varmen nu${out}`;
        return `${prefix}${next("heating_boost_now") ? `Ekstra varme ${next("heating_boost_now")}` : "Normal drift"}${out}`;
      }
      case "solar":
        {
          const lim = this._num("number", "solar_export_min_price");
          const lt = lim === null ? "" : ` · grænse ${nf(lim)} kr/kWh`;
          return `${prefix}${isOn("solar_curtail_now") ? "Eksport stoppet – salgsprisen er for lav" : "Sælger strøm normalt"}${lt}`;
        }
    }
    return "";
  }

  /** Varmt vand efter behov: afkøling, hvornår vandet bliver for koldt, og den ekstra opvarmning. */
  _hotwaterDemand(a) {
    if (!a.watch_temp || a.water_temp == null) return "";
    const dem = upcoming(a.demand_slots);
    const at = a.min_temp_at ? new Date(a.min_temp_at) : null;
    const when = (d) => whenText(d);
    if (a.water_temp >= a.watch_temp) return `<div class="water-sub">Holder øje med afkølingen, når vandet er under ${nf(a.watch_temp, 0)} °C${a.min_temp_source ? ` · laveste ${nf(a.min_temp, 1)} °C fra ${esc(a.min_temp_source)}` : ""}.</div>`;
    const rate = a.cooling_rate != null && a.cooling_rate > 0.05 ? `Falder ${nf(a.cooling_rate, 1)} °C i timen` : "Falder næsten ikke";
    const reach = at ? ` · ${nf(a.min_temp, 1)} °C ${when(at)}` : "";
    const src = a.min_temp_source ? `<br><span class="muted">Laveste temperatur ${nf(a.min_temp, 1)} °C fra ${esc(a.min_temp_source)} (${esc(a.min_temp_entity)})</span>`
      : a.min_temp_entity ? `<br><span class="muted">Kan ikke læse grænsen fra ${esc(a.min_temp_entity)} – bruger ${nf(a.min_temp, 1)} °C</span>` : "";
    const plan = dem.length
      ? `<b>Ekstra opvarmning ${dem[0].active ? "nu" : dem[0].text}</b> – den billigste tid, før vandet bliver for koldt.`
      : at ? "Den planlagte opvarmning når det i tide." : "";
    return `<div class="water-sub">${rate}${reach}${plan ? `<br>${plan}` : ""}${src}</div>`;
  }

  /** Lille luft-til-luft varmepumpe (fx vinterbeskyttelse): indetemperatur og frostsikring. */
  _airToAirInfo(a) {
    if (!a.air_to_air) return "";
    const inside = a.indoor_temp != null
      ? `<div class="water-row"><span>Inde <small class="muted">luft-til-luft · vinterbeskyttelse</small></span><b>${nf(a.indoor_temp, 1)} °C</b></div>`
      : `<div class="water-sub"><b>Luft-til-luft varmepumpe</b> – fx vinterbeskyttelse i sommerhus.</div>`;
    const guard = a.frost_guard
      ? `<div class="water-sub">Det er under ${nf(a.min_indoor, 1)} °C inde – sparetimerne springes over, til der er 1 °C varmere.</div>`
      : a.min_indoor != null ? `<div class="water-sub">Frostsikring: der spares ikke, hvis det bliver koldere end ${nf(a.min_indoor, 1)} °C inde.</div>` : "";
    const how = a.off_in_reduce ? `<div class="water-sub">Pumpen slukkes helt i sparetimerne og tændes igen bagefter.</div>`
      : a.scripts ? `<div class="water-sub">Styres med dine scripts (fx IR/RF-signaler) – de køres kun, når tilstanden skifter.</div>` : "";
    return inside + guard + how;
  }

  _moduleBody(m) {
    let extra = "";
    if (m.car) {
      const sv = this._st("sensor", `${m.id}_smart_saving`)?.attributes;
      extra = (sv && socNote(sv) ? `<div class="cmp wait">${socNote(sv)}</div>` : "") + this._evCompare(m.id);
    }
    if (m.id === "battery") extra = this._tradeBox() + this._reserveBox();
    if (m.id === "hotwater") {
      const a = this._st("binary_sensor", "hotwater_now")?.attributes || {};
      if (a.water_temp != null) {
        const pct = a.max_temp ? Math.max(0, Math.min(1, a.water_temp / a.max_temp)) : 0;
        extra = `<div class="water">
          <div class="water-row"><span>Vandets temperatur</span><b>${nf(a.water_temp, 1)} °C</b></div>
          <div class="water-bar"><i style="width:${pct * 100}%"></i></div>
          <div class="water-sub">${a.warm_enough ? "Maks. temperatur nået – opvarmningen er sat på pause" : `Maks. ${nf(a.max_temp, 0)} °C`}</div>
          ${this._hotwaterDemand(a)}
        </div>`;
      } else if (a.water_temp_entity) {
        extra = `<div class="water"><div class="water-sub">Kan ikke læse vandets temperatur fra <b>${esc(a.water_temp_entity)}</b>.
          Vælg en sensor med temperaturen i °C – eller vandvarmeren selv (water_heater), så bruges dens current_temperature.</div></div>`;
      }
    }
    if (m.id === "heating") {
      const a = this._st("binary_sensor", "heating_boost_now")?.attributes || {};
      if (a.outdoor_temp != null) {
        extra = `<div class="water">
          <div class="water-row"><span>Udetemperatur <small class="muted">${a.outdoor_source === "sensor" ? "fra din føler" : "fra vejret"}</small></span><b>${nf(a.outdoor_temp, 1)} °C</b></div>
          <div class="water-sub">${a.paused_warm_outside
            ? `Varmestyringen holder pause, fordi det er ${nf(a.outdoor_limit, 1)} °C eller varmere ude. Den starter igen ved ${nf(a.outdoor_limit - 1, 1)} °C.`
            : a.outdoor_limit != null ? `Varmestyringen er aktiv, fordi det er koldere end ${nf(a.outdoor_limit, 1)} °C ude.` : ""}</div>
          ${this._airToAirInfo(a)}
        </div>`;
      } else if (a.air_to_air) {
        extra = `<div class="water">${this._airToAirInfo(a)}</div>`;
      }
    }
    if (m.id === "solar") extra = `<div class="hint">Eksporten stoppes, når salgsprisen er under grænsen, og starter selv igen, når prisen kommer over. 0 kr betyder, at der kun stoppes ved negativ pris.</div>`;
    const evHasSoc = m.car && this._st("sensor", `${m.id}_smart_saving`)?.attributes?.soc != null;
    const hide = (k) => this._unusedSetting(m, k, evHasSoc);
    const groups = m.groups
      .map((g) => {
        const rows = g.items
          .map((it) => {
            if (it && it.sw) return this._st("switch", it.sw) && !hide(it.sw) ? this._switchRow(it) : "";
            if (it && it.day) return this._readyDayRow(it.day);
            if (Array.isArray(it)) return this._st("number", it[0]) && this._st("number", it[1]) && !hide(it[0]) ? this._window(it[0], it[1]) : "";
            return this._st("number", it) && !hide(it) ? this._stepper(it) : "";
          })
          .join("");
        if (rows && g.fold) {
          // Foldet sammen som udgangspunkt
          const key = `${m.id}:${g.fold}`, open = this._openGroups?.has(key);
          return `<div class="grp fold${open ? " open" : ""}"><button class="grp-title grp-btn" data-action="fold" data-key="${key}" aria-expanded="${!!open}">
            <span>${g.title}</span><ha-icon class="chev${open ? " up" : ""}" icon="mdi:chevron-down"></ha-icon></button>${open ? rows : ""}</div>`;
        }
        return rows ? `<div class="grp">${g.title ? `<div class="grp-title">${g.title}</div>` : ""}${rows}</div>` : "";
      })
      .join("");
    const help = this._helpFold(m);
    let actions = "";
    const force = m.car ? this._st("switch", this._forceKey(m.id)) : null;
    if (force && (force.state === "on" || this._carPlugged(m.id))) {
      const fon = force.state === "on";
      actions = `<button class="action ${fon ? "active" : ""}" data-action="toggle" data-entity="${force.entity_id}">
        <ha-icon icon="mdi:lightning-bolt"></ha-icon>${fon ? "Stop opladning nu" : `Lad ${esc(m.name)} nu`}</button>`;
    }
    if (m.car) actions += this._solarButton(m.id);
    return `<div class="mod-body">${extra}${groups}${help}${actions}</div>`;
  }

  /** "Sådan virker indstillingerne" – foldet sammen, kun forklaringer til de indstillinger, anlægget har. */
  _helpFold(m) {
    const list = HELP[m.car ? "car" : m.id];
    if (!list) return "";
    const key = (k) => (m.car && k.startsWith("_") ? `${m.id}${k}` : k);
    const exists = (k) => this._st("number", key(k)) || this._st("switch", key(k));
    const items = list.filter((h) => h.k.some(exists));
    if (!items.length) return "";
    const fk = `${m.id}:help`, open = this._openGroups?.has(fk);
    const body = open ? `<div class="help">${items.map((h) => `<div class="help-item"><b>${esc(h.t)}</b><span>${esc(h.d)}</span></div>`).join("")}</div>` : "";
    return `<div class="grp fold help-fold${open ? " open" : ""}"><button class="grp-title grp-btn" data-action="fold" data-key="${fk}" aria-expanded="${!!open}">
      <span><ha-icon class="help-ic" icon="mdi:information-outline"></ha-icon>Sådan virker indstillingerne</span><ha-icon class="chev${open ? " up" : ""}" icon="mdi:chevron-down"></ha-icon></button>${body}</div>`;
  }

  /** Sidder bilen i laderen? Ellers skjules knapperne til at lade. */
  _carPlugged(cid) {
    return this._st("binary_sensor", `${cid}_charge_now`)?.attributes?.connected !== false;
  }

  /** "Lad med sol" – knap i samme stil som "Lad nu", der slår solcelleladning til og fra. */
  _solarButton(cid, cls = "") {
    const sw = this._st("switch", `${cid}_solar`);
    if (!sw) return "";
    const on = sw.state === "on";
    if (!on && !this._carPlugged(cid)) return "";      // står den til, kan den stadig slås fra
    return `<button class="action ${cls} ${on ? "active" : ""}" data-action="toggle" data-entity="${sw.entity_id}">
        <ha-icon icon="mdi:solar-power-variant"></ha-icon>${on ? "Stop solcelleladning" : "Lad med sol"}</button>`;
  }

  /** "Lad batteriet helt op": hvor lang tid en fuld opladning tager ved den indtastede effekt. */
  _fullChargeNote() {
    const n = (k) => parseFloat(this._st("number", k)?.state);
    const kw = n("battery_max_charge_kw"), cap = n("battery_capacity"), lo = n("battery_min_soc"), hi = n("battery_max_soc");
    if (!(kw > 0)) return "Tast inverterens maks. ladeeffekt ind – 0 = ikke sat";
    if (this._st("switch", "battery_full_charge")?.state !== "on") return "Ladetiden beregnes ud fra behov og solprognose · Timer at lade er loftet";
    if (!(cap > 0) || !(hi > lo)) return "Sæt batteriets størrelse og grænser";
    const h = Math.min(Math.max(Math.ceil((cap * (hi - lo) / 100 / kw / 0.95) * 4) / 4, 0.25), 24);
    return `Fuld opladning (${nf(lo, 0)}–${nf(hi, 0)} %) ≈ ${nf(h, h % 1 ? 2 : 0)} t i de billigste timer`;
  }

  /** Indstillinger, der ikke har nogen virkning lige nu, vises ikke. */
  _unusedSetting(m, k, evHasSoc) {
    const val = (key) => { const v = parseFloat(this._st("number", key)?.state); return isNaN(v) ? null : v; };
    const on = (key) => this._st("switch", key)?.state === "on";
    if (m.car) {
      const c = m.id;
      const a = this._st("sensor", `${c}_smart_saving`)?.attributes || {};
      if (a.soc_sensor && [`${c}_car_target`, `${c}_extra_hours`].includes(k)) return true;
      if (k === `${c}_manual_soc` && a.soc_sensor && a.soc_sensor_ok !== false) return true;   // sensoren virker
      if (k === `${c}_extra_hours` && !on(`${c}_car_target`)) return true;
      // Med kabelsensor regnes ladetiden ud fra batteriniveauet (0 %, når bilen sættes til), så timer bruges ikke
      const plugSensor = this._st("binary_sensor", `${c}_charge_now`)?.attributes?.connected_source === "sensor";
      if ((evHasSoc || plugSensor) && k === `${c}_hours`) return true;
      if (!evHasSoc && !plugSensor && [`${c}_target_soc`, `${c}_battery_capacity`].includes(k)) return true;
      if (k === `${c}_ready_hour` && this._st("select", `${c}_ready_day`)?.attributes?.uses_ready_hour === false) return true;
      if ([`${c}_solar_start_kw`, `${c}_solar_min_a`, `${c}_solar_max_a`].includes(k) && !on(`${c}_solar`)) return true;
      return false;
    }
    if (k === "battery_full_charge" && m.id === "battery" && this._st("switch", "control_solar")) return true;    // vises under Solceller
    if (m.id === "battery" && k === "battery_charge_hours" && on("battery_full_charge") && val("battery_max_charge_kw") > 0) return true;
    // Den samlede beregning finder selv lade- og afladetiderne; timer og afladetidsrum bruges kun til salg til nettet
    if (m.id === "battery" && !on("battery_sell") && ["battery_charge_hours", "battery_discharge_hours", "battery_discharge_from"].includes(k)) return true;
    if (m.id === "heating") {
      const auto = on("heating_auto");
      if (auto && (k === "heating_boost_hours" || k === "heating_reduce_hours")) return true;   // vælges automatisk
      if (val("heating_boost_degrees") === 0 && ["heating_boost_hours", "heating_boost_from"].includes(k)) return true;
      if (val("heating_reduce_degrees") === 0 && ["heating_reduce_hours", "heating_reduce_from"].includes(k)) return true;
    }
    if (m.id === "hotwater") {
      if (k === "hotwater_surplus_smart" && val("hotwater_surplus_kw") === 0) return true;        // overskud er slået fra
      if (k === "hotwater_min_temp" && val("hotwater_watch_temp") === 0) return true;             // efter behov er slået fra
    }
    return false;
  }

  // --- 3D-energiflow i SmartHus-stil ------------------------------------
  _renderScene() {
    const st = this._st("sensor", "energy_flow");
    if (!st || st.attributes.grid_kw == null) return "";
    const f = st.attributes;
    const smartOn = this._st("switch", "control_master")?.state === "on";
    const S = 19;
    const P = (x, y, z = 0) => [+((x - y) * 0.866 * S).toFixed(1), +((x + y) * 0.5 * S - z * S).toFixed(1)];
    const pts = (a) => a.map((p) => P(...p).join(",")).join(" ");
    const poly = (a, fill, extra = "") => `<polygon points="${pts(a)}" fill="${fill}" ${extra}/>`;
    const box = (x, y, w, d, h, c, z = 0) =>
      poly([[x, y + d, z], [x + w, y + d, z], [x + w, y + d, z + h], [x, y + d, z + h]], c.l) +
      poly([[x + w, y, z], [x + w, y + d, z], [x + w, y + d, z + h], [x + w, y, z + h]], c.r) +
      poly([[x, y, z + h], [x + w, y, z + h], [x + w, y + d, z + h], [x, y + d, z + h]], c.t);
    // SmartHus-logoets farver
    const C = {
      green: "#1E9E5C", greenDark: "#137A45", greenDeep: "#0E5E36",
      blue: "#0A6FB8", amber: "#F7B21B",
      wall: { t: "#FFFFFF", l: "#F3F6F4", r: "#DDE6E0" },
      grid: "#6F7F91", ev: "#3E6FD8",
    };
    const kwTxt = (v) => `${nf(Math.abs(v || 0), Math.abs(v || 0) < 10 ? 1 : 0)} kW`;
    const label = (x, y, z, title, value, color, dx = 0, anchor = "middle") => {
      const [sx, sy] = P(x, y, z);
      return `<g class="lbl" style="text-anchor:${anchor}" transform="translate(${sx + dx},${sy})">
        <text y="-4" class="lbl-t">${esc(title)}</text><text y="9" class="lbl-v" fill="${color}">${value}</text></g>`;
    };
    const flow = (a, b, kw, color, bend = 0) => {
      const [ax, ay] = P(...a), [bx, by] = P(...b);
      const d = `M${ax},${ay} Q${(ax + bx) / 2},${(ay + by) / 2 + bend} ${bx},${by}`;
      const live = Math.abs(kw || 0) >= 0.05;
      const dur = Math.min(6, Math.max(0.5, 2.6 / Math.max(Math.abs(kw || 0), 0.15))).toFixed(2);
      return `<path d="${d}" class="fl-base" stroke="${color}"/>` +
        (live ? `<path d="${d}" class="fl-dash" stroke="${color}" style="animation-duration:${dur}s"/>` : "");
    };

    // Grøn bakke (som i logoet) – en rund ø med kant
    let svg = `<defs>
        <filter id="sh-glow" x="-50%" y="-50%" width="200%" height="200%"><feGaussianBlur stdDeviation="2.2"/></filter>
      </defs>
`;

    // Strømlinjer under objekterne
    const g = f.grid_kw || 0;
    const hub = [5, 6.6, 0.5];
    svg += g >= 0 ? flow([1.7, 7.7, 0.1], hub, g, C.grid, 10) : flow(hub, [1.7, 7.7, 0.1], g, C.grid, 10);
    if (f.has_battery && f.battery_kw != null) {
      const bk = f.battery_kw;
      svg += bk >= 0 ? flow([8.0, 3.3, 0.1], [6.6, 4.6, 0.5], bk, C.blue, 8) : flow([6.6, 4.6, 0.5], [8.0, 3.3, 0.1], bk, C.blue, 8);
    }
    // Begge biler vises i billedet (så SoC kan ses), den der ikke sidder i laderen mere gennemsigtig
    const cars = (f.cars || []).slice(0, 2);
    cars.forEach((c, i) => {
      const at = i === 0 ? [8.1, 6.4, 0.1] : [8.4, 8.1, 0.1];
      if (c.connected !== false) svg += flow([6.6, 5.8, 0.4], at, c.kw || 0, C.ev, 4);
    });

    // Elmast
    const [px, py] = P(1.7, 7.7, 0), [tx, ty] = P(1.7, 7.7, 3.0);
    svg += `<g stroke="${C.grid}" stroke-width="1.6" fill="none" stroke-linecap="round">
      <line x1="${px - 7}" y1="${py}" x2="${tx}" y2="${ty}"/><line x1="${px + 7}" y1="${py}" x2="${tx}" y2="${ty}"/>
      <line x1="${tx - 12}" y1="${ty + 9}" x2="${tx + 12}" y2="${ty + 9}"/><line x1="${tx - 9}" y1="${ty + 17}" x2="${tx + 9}" y2="${ty + 17}"/>
      <line x1="${px - 4.5}" y1="${py - 18}" x2="${px + 4.5}" y2="${py - 18}"/></g>`;

    // Batteri: hvidt skab med blåt tænd-symbol og SoC-søjle
    if (f.has_battery) {
      svg += box(7.5, 2.7, 1.0, 0.8, 1.9, C.wall);
      const soc = f.battery_soc;
      if (soc != null) {
        const h = 1.6 * Math.max(0, Math.min(100, soc)) / 100;
        svg += poly([[8.5, 2.85, 0.15], [8.5, 3.0, 0.15], [8.5, 3.0, 1.75], [8.5, 2.85, 1.75]], "#E5ECF3");
        svg += poly([[8.5, 2.85, 0.15], [8.5, 3.0, 0.15], [8.5, 3.0, 0.15 + h], [8.5, 2.85, 0.15 + h]], C.green);
      }
      const [bx, by] = P(8.5, 3.25, 1.2);
      svg += this._powerIcon(bx, by, 6.5, C.blue, false);
    }

    // Huset
    svg += box(3.4, 3.6, 3.2, 3.0, 2.0, C.wall);
    // Skorsten på den bagerste tagflade
    svg += box(3.9, 4.0, 0.45, 0.45, 1.25, { t: C.greenDark, l: C.green, r: C.greenDark }, 2.3);
    // Tag: tyk grøn kant som i logoet
    svg += poly([[3.15, 3.3, 1.85], [6.85, 3.3, 1.85], [6.85, 5.1, 3.45], [3.15, 5.1, 3.45]], C.greenDark);
    svg += poly([[3.15, 5.1, 3.45], [6.85, 5.1, 3.45], [6.85, 6.9, 1.85], [3.15, 6.9, 1.85]], C.green);
    svg += poly([[3.15, 6.9, 1.85], [6.85, 6.9, 1.85], [6.85, 6.9, 1.65], [3.15, 6.9, 1.65]], C.greenDeep);
    // Gavl (højre) med blåt tænd-symbol – lyser når SmartHus styrer
    svg += poly([[6.6, 3.6, 2.0], [6.6, 6.6, 2.0], [6.6, 5.1, 3.3]], C.wall.r);
    svg += poly([[6.85, 6.9, 1.85], [6.85, 5.1, 3.45], [6.85, 5.1, 3.25], [6.85, 6.7, 1.85]], C.greenDeep);
    const [gx, gy] = P(6.6, 5.1, 1.25);
    svg += this._powerIcon(gx, gy, 9, C.blue, smartOn);
    // Vinduer 2×2 i grønt (forsiden) og dør
    const win = (x, z) => {
      let w = "";
      for (const [dx, dz] of [[0, 0], [0.34, 0], [0, 0.32], [0.34, 0.32]])
        w += poly([[x + dx, 6.6, z + dz], [x + dx + 0.28, 6.6, z + dz], [x + dx + 0.28, 6.6, z + dz + 0.26], [x + dx, 6.6, z + dz + 0.26]], C.green);
      return w;
    };
    svg += win(3.75, 0.85) + win(5.55, 0.85);
    svg += poly([[4.65, 6.6, 0], [5.15, 6.6, 0], [5.15, 6.6, 1.15], [4.65, 6.6, 1.15]], C.greenDeep);
    // Lynpil på forsiden – lyser når huset bruger strøm
    const [lx, ly] = P(3.62, 6.6, 0.55);
    svg += `<g transform="translate(${lx},${ly})"><path d="M2,-12 L-4,1 L0.5,1 L-2,11 L5,-3 L0.6,-3 L3,-12 Z" fill="${C.amber}"
      class="${(f.house_kw || 0) > 0.05 ? "bolt on" : "bolt"}"/></g>`;
    // Solpaneler på forreste tagflade
    if (f.has_solar) {
      for (let i = 0; i < 3; i++) {
        const x0 = 3.5 + i * 1.08;
        svg += poly([[x0, 5.4, 3.2], [x0 + 0.95, 5.4, 3.2], [x0 + 0.95, 6.55, 2.2], [x0, 6.55, 2.2]], "#0F3D6B",
          `class="panel${(f.solar_kw || 0) > 0.05 ? " on" : ""}"`);
        const [l1x, l1y] = P(x0, 5.97, 2.7), [l2x, l2y] = P(x0 + 0.95, 5.97, 2.7);
        svg += `<line x1="${l1x}" y1="${l1y}" x2="${l2x}" y2="${l2y}" stroke="#2D6AA6" stroke-width=".8"/>`;
      }
      svg += flow([5.1, 5.95, 2.7], [5.1, 6.75, 1.6], f.solar_kw || 0, C.amber, 0);
    }
    // Antenne med wifi-buer på rygningen – det "smarte" i SmartHus
    const [ax0, ay0] = P(5.9, 5.1, 3.45), [ax1, ay1] = P(5.9, 5.1, 4.25);
    svg += `<line x1="${ax0}" y1="${ay0}" x2="${ax1}" y2="${ay1}" stroke="${C.green}" stroke-width="2.4" stroke-linecap="round"/>
      <circle cx="${ax1}" cy="${ay1}" r="2.6" fill="${C.green}"/>
      <g class="wifi${smartOn ? " on" : ""}" fill="none" stroke="${C.green}" stroke-width="2.2" stroke-linecap="round">
        <path d="M${ax1 - 6},${ay1 - 5} A8,8 0 0 1 ${ax1 + 6},${ay1 - 5}"/>
        <path d="M${ax1 - 10},${ay1 - 9} A13,13 0 0 1 ${ax1 + 10},${ay1 - 9}"/>
        <path d="M${ax1 - 14},${ay1 - 13} A18,18 0 0 1 ${ax1 + 14},${ay1 - 13}"/></g>`;
    // Varmt vand: damp fra skorstenen
    if (f.hotwater_on) {
      const [hx, hy] = P(4.12, 4.22, 3.75);
      svg += `<g class="steam" stroke="#A9B4BE" stroke-width="1.4" fill="none" stroke-linecap="round">
        <path d="M${hx},${hy} q4,-5 0,-10 q-4,-5 0,-10"/><path d="M${hx + 6},${hy + 1} q4,-5 0,-9 q-4,-5 0,-9"/></g>`;
    }

    // Biler
    const wheel = (x, y) => { const [wx, wy] = P(x, y, 0.14); return `<ellipse cx="${wx}" cy="${wy}" rx="3.2" ry="3.6" fill="#24303B"/>`; };
    const car = (x, y, color) => box(x, y, 0.85, 1.6, 0.42, { t: color, l: color, r: color }, 0.12)
      + box(x + 0.05, y + 0.35, 0.75, 0.85, 0.32, { t: "#E6EEF8", l: "#C9D7EA", r: "#B1C3DD" }, 0.54)
      + wheel(x + 0.85, y + 0.3) + wheel(x + 0.85, y + 1.3);
    cars.forEach((c, i) => {
      const at = i === 0 ? [7.9, 5.7] : [8.3, 7.5];
      svg += `<g opacity="${c.connected === false ? 0.4 : 1}">${car(at[0], at[1], i === 0 ? C.ev : "#7489DB")}</g>`;
    });

    // Etiketter
    // Lille batteri-ikon med ladeniveau (SoC) og procent
    const socPill = (x, y, soc, w = 22) => {
      const v = Math.max(0, Math.min(100, soc));
      const col = v < 20 ? "#C2416B" : v < 50 ? C.amber : C.green;
      return `<g class="soc" transform="translate(${x},${y})">
        <rect x="0" y="-5" width="${w}" height="10" rx="2.6" class="soc-shell"/>
        <rect x="${w + 0.8}" y="-2.2" width="2" height="4.4" rx="0.8" class="soc-nub"/>
        <rect x="1.6" y="-3.4" width="${((w - 3.2) * v / 100).toFixed(1)}" height="6.8" rx="1.6" fill="${col}"/>
        <text x="${w + 6}" y="3.6" class="soc-t">${nf(v, 0)} %</text></g>`;
    };
    const textW = (t) => String(t).length * 6.1;   // ca. bredde af lbl-v-tekst
    let labels = label(1.7, 7.7, 3.9, "Net", `${kwTxt(g)} ${g >= 0.05 ? "køb" : g <= -0.05 ? "salg" : ""}`, C.grid);
    if (f.has_solar) labels += label(2.6, 4.2, 3.9, "Sol", kwTxt(f.solar_kw), "#D99A0B", -6, "end");
    labels += label(5.0, 7.8, -0.9, "Huset", kwTxt(f.house_kw), C.green);
    if (f.has_battery) {
      const bk = f.battery_kw;
      const dir = bk == null ? "" : bk >= 0.05 ? "afgiver" : bk <= -0.05 ? "lader" : "";
      labels += label(8.1, 3.0, 3.0, "Batteri", bk == null ? "" : `${kwTxt(bk)} ${dir}`, C.blue);
      if (f.battery_soc != null) {
        const [sx, sy] = P(8.75, 3.1, 1.0);
        labels += socPill(sx + 10, sy, f.battery_soc, 24);
      }
    }
    cars.forEach((c, i) => {
      const at = i === 0 ? [8.75, 6.5, 0.2] : [9.15, 8.3, 0.2];
      const off = c.connected === false;
      // Ikke tilsluttet: kort tekst i titlen, så batteriniveauet står lige under navnet
      const val = off ? (c.soc == null ? "ikke tilsluttet" : "") : c.kw == null ? "" : kwTxt(c.kw);
      let l = label(...at, off && c.soc != null ? `${c.name} · ikke tilsluttet` : c.name, val, C.ev, 14, "start");
      if (c.soc != null) {
        const [sx, sy] = P(...at);
        const px = sx + 14 + (val ? textW(val) + 6 : 0);
        l += socPill(px, sy + 5, c.soc);
        if (c.range_km != null)       // rækkevidde under batteriniveauet – ved to biler ved siden af (ellers rammer den bil 2)
          l += cars.length > 1
            ? `<text x="${px + 28 + textW(`${nf(c.soc, 0)} %`) + 4}" y="${sy + 8.6}" class="soc-t">${nf(c.range_km, 0)} km</text>`
            : `<text x="${px}" y="${sy + 21}" class="soc-t">${nf(c.range_km, 0)} km</text>`;
      } else if (c.range_km != null) {
        const [sx, sy] = P(...at);
        l += `<text x="${sx + 14 + (val ? textW(val) + 6 : 0)}" y="${sy + 8.6}" class="soc-t">${nf(c.range_km, 0)} km</text>`;
      }
      labels += off ? `<g opacity="0.5">${l}</g>` : l;
    });

    // Vejret lige nu øverst til venstre
    const w = f.weather || {};
    let wxAria = "";
    if (w.condition || w.temperature != null) {
      const cond = w.condition === "sunny" && w.night ? "clear-night" : w.condition;
      const name = WEATHER_DA[cond] || "";
      svg += this._weatherIcon(cond, -158, -20);
      labels += `<g class="lbl" style="text-anchor:start" transform="translate(-140,-21)">
        ${w.temperature != null ? `<text y="3" class="wx-temp">${nf(w.temperature, 1)} °C</text>` : ""}
        <text y="${w.temperature != null ? 15 : 3}" class="lbl-t">${esc(name || "Ude")}</text></g>`;
      wxAria = `, ude ${w.temperature != null ? `${nf(w.temperature, 1)} grader` : ""} ${name}`;
    }

    return `<div class="scene" role="img" aria-label="Energiflow: huset bruger ${kwTxt(f.house_kw)}${wxAria}">
      <svg viewBox="-176 -34 360 236" preserveAspectRatio="xMidYMid meet">${svg}${labels}</svg></div>`;
  }

  /** Lille vejrikon (sol, måne, skyer, regn, sne, torden, tåge, blæst) centreret i (x, y). */
  _weatherIcon(cond, x, y) {
    const amber = "#F7B21B", blue = "#3A8DDE";
    const sun = (sx, sy, r) => {
      let rays = "";
      for (let i = 0; i < 8; i++) {
        const a = (i * Math.PI) / 4, c = Math.cos(a), s = Math.sin(a);
        rays += `<line x1="${(sx + c * (r + 2.5)).toFixed(1)}" y1="${(sy + s * (r + 2.5)).toFixed(1)}" x2="${(sx + c * (r + 5.5)).toFixed(1)}" y2="${(sy + s * (r + 5.5)).toFixed(1)}"/>`;
      }
      return `<g class="wx-rays" stroke="${amber}" stroke-width="1.8" stroke-linecap="round">${rays}</g><circle cx="${sx}" cy="${sy}" r="${r}" fill="${amber}"/>`;
    };
    const moon = (mx, my) => `<path d="M${mx + 3},${my - 8} A8.5,8.5 0 1 0 ${mx + 7},${my + 5} A7,7 0 0 1 ${mx + 3},${my - 8} Z" fill="#F2D27A"/>`;
    const cloud = (cx, cy, k = 1) => `<path class="wx-cloud" transform="translate(${cx},${cy}) scale(${k})"
      d="M-11,6 L10,6 A5.5,5.5 0 0 0 10,-5 A7.5,7.5 0 0 0 -4,-7 A6.5,6.5 0 0 0 -11,6 Z"/>`;
    const drops = (n, color = blue) => {
      let d = "";
      for (let i = 0; i < n; i++) {
        const dx = -7 + (i * 14) / Math.max(n - 1, 1);
        d += `<line class="wx-drop" style="animation-delay:${(i * 0.37).toFixed(2)}s" x1="${x + dx}" y1="${y + 9}" x2="${x + dx - 1.5}" y2="${y + 13}" stroke="${color}" stroke-width="1.8" stroke-linecap="round"/>`;
      }
      return d;
    };
    // Snefnug som små stjerner, hagl som runde korn
    const flakes = (xs, hail = false) => xs.map((dx, i) => {
      const fx = x + dx, fy = y + 11, r = 2.4;
      const shape = hail
        ? `<circle cx="${fx}" cy="${fy}" r="1.8" fill="#FFFFFF" stroke="#8FA2B4" stroke-width=".8"/>`
        : `<g stroke="#7FA6C9" stroke-width="1.1" stroke-linecap="round"><line x1="${fx - r}" y1="${fy}" x2="${fx + r}" y2="${fy}"/>
            <line x1="${fx - r / 2}" y1="${fy - r * 0.87}" x2="${fx + r / 2}" y2="${fy + r * 0.87}"/><line x1="${fx - r / 2}" y1="${fy + r * 0.87}" x2="${fx + r / 2}" y2="${fy - r * 0.87}"/></g>`;
      return `<g class="wx-flake" style="animation-delay:${(i * 0.8).toFixed(2)}s">${shape}</g>`;
    }).join("");
    const bolt = `<path d="M${x + 1},${y + 5} L${x - 3},${y + 12} L${x},${y + 12} L${x - 2},${y + 18} L${x + 4},${y + 9} L${x + 1},${y + 9} L${x + 3},${y + 5} Z" fill="${amber}"/>`;
    const wind = (wx, wy) => `<g fill="none" stroke="#8C9AA8" stroke-width="1.6" stroke-linecap="round">
      <path d="M${wx - 10},${wy - 3} H${wx + 5} a3,3 0 1 0 -3,-3"/><path d="M${wx - 10},${wy + 2} H${wx + 8} a3,3 0 1 1 -3,3"/></g>`;
    switch (cond) {
      case "sunny": return sun(x, y, 6);
      case "clear-night": return moon(x - 2, y);
      case "partlycloudy": return sun(x - 5, y - 6, 5) + cloud(x + 4, y + 3, 0.72);
      case "cloudy": return cloud(x + 4, y - 3, 0.7) + cloud(x - 1, y + 1);
      case "rainy": return cloud(x, y - 1) + drops(3);
      case "pouring": return cloud(x, y - 1) + drops(5);
      case "snowy": return cloud(x, y - 1) + flakes([-7, 0, 7]);
      case "snowy-rainy": return cloud(x, y - 1) + flakes([-6, 6]) + `<line class="wx-drop" x1="${x}" y1="${y + 9}" x2="${x - 1.5}" y2="${y + 13}" stroke="${blue}" stroke-width="1.8" stroke-linecap="round"/>`;
      case "hail": return cloud(x, y - 1) + flakes([-7, -2, 3, 8], true);
      case "lightning": return cloud(x, y - 1) + bolt;
      case "lightning-rainy": return cloud(x, y - 1) + bolt + drops(2);
      case "fog": return `<g stroke="#9AA7B4" stroke-width="2" stroke-linecap="round"><line x1="${x - 10}" y1="${y - 5}" x2="${x + 10}" y2="${y - 5}"/><line x1="${x - 7}" y1="${y}" x2="${x + 12}" y2="${y}"/><line x1="${x - 12}" y1="${y + 5}" x2="${x + 7}" y2="${y + 5}"/></g>`;
      case "windy": return wind(x, y);
      case "windy-variant": return cloud(x + 3, y - 4, 0.8) + wind(x - 1, y + 6);
      case "exceptional": return `<path d="M${x},${y - 9} L${x + 10},${y + 8} L${x - 10},${y + 8} Z" fill="${amber}"/><text x="${x}" y="${y + 6}" text-anchor="middle" font-size="11" font-weight="700" fill="#3B2A00">!</text>`;
      default: return `<g stroke="#8C9AA8" stroke-width="1.6" fill="none"><circle cx="${x}" cy="${y}" r="7"/></g>`;
    }
  }

  _powerIcon(x, y, r, color, glow) {
    const gap = 0.6;
    const a0 = -Math.PI / 2 + gap, a1 = -Math.PI / 2 - gap + 2 * Math.PI;
    const p = (a) => `${(x + r * Math.cos(a)).toFixed(1)},${(y + r * Math.sin(a)).toFixed(1)}`;
    const ring = `<path d="M${p(a0)} A${r},${r} 0 1 1 ${p(a1)}" fill="none" stroke="${color}" stroke-width="${(r / 3.4).toFixed(1)}" stroke-linecap="round"/>
      <line x1="${x}" y1="${(y - r * 1.15).toFixed(1)}" x2="${x}" y2="${(y - r * 0.15).toFixed(1)}" stroke="${color}" stroke-width="${(r / 3.4).toFixed(1)}" stroke-linecap="round"/>`;
    return glow ? `<g><g filter="url(#sh-glow)" opacity=".7">${ring}</g>${ring}</g>` : ring;
  }

  /** Se pris og indstillinger for en bil, der ikke sidder i laderen. Ændrer intet i styringen. */
  _carViewPicker() {
    const cars = this._cars();
    if (cars.length < 2 || !cars.some((c) => c.connected === false)) return "";
    const shown = this._visibleCars(cars);
    const chips = cars.map((c) => {
      const on = c.cid === this._viewCar || (!this._viewCar && c.cid === shown[0]?.cid);
      return `<button class="chip ${on ? "on" : ""}" data-action="view-car" data-cid="${esc(c.cid)}" aria-pressed="${on}">${esc(c.name)}${c.connected === false ? " · ikke i laderen" : ""}</button>`;
    }).join("");
    return `<div class="picker"><div class="picker-head"><ha-icon icon="mdi:car-search"></ha-icon><span>Vis bil</span>
      <span class="picker-note">Se pris uden at sætte bilen til</span></div><div class="chips">${chips}</div></div>`;
  }

  _connectedPicker() {
    const pre = `select.${this._config.prefix}_connected_car`;
    return Object.keys(this._hass.states)
      .filter((id) => id === pre || id.startsWith(`${pre}_`))
      .map((id) => {
        const st = this._hass.states[id];
        const a = st.attributes;
        const chips = (a.options || []).map((o) => `<button class="chip ${o === st.state ? "on" : ""}${o === "Ingen bil" ? " none" : ""}" data-action="select"
            data-entity="${id}" data-option="${esc(o)}" aria-pressed="${o === st.state}">${esc(o)}</button>`).join("");
        const note = a.none_connected ? (a.detected_automatically ? "Ingen bil er tilsluttet" : "Vælg den bil, der sidder i laderen") : a.detected_automatically ? "Registreret automatisk fra bilen" : "Vælg den bil, der sidder i laderen";
        return `<div class="picker"><div class="picker-head"><ha-icon icon="mdi:ev-plug-type2"></ha-icon><span>Tilsluttet bil</span>
          <span class="picker-note">${note}</span></div><div class="chips">${chips}</div></div>`;
      }).join("");
  }

  /** Lad til "klar kl." – eller billigst i en periode uden klar-tidspunkt. */
  _readyDayRow(cid) {
    const st = this._st("select", `${cid}_ready_day`);
    if (!st) return "";
    const labels = { next: "Til klar kl.", today: "I dag", tomorrow: "I morgen", both: "Begge dage", horizon: "Billigste i sigte" };
    const chips = Object.keys(labels).map((o) => `<button class="chip ${st.state === o ? "on" : ""}" data-action="select"
        data-entity="${st.entity_id}" data-option="${o}" aria-pressed="${st.state === o}">${labels[o]}</button>`).join("");
    const a = st.attributes || {};
    const at = a.ready_at ? new Date(a.ready_at) : null;
    const dayTxt = (d) => {
      const d0 = new Date(); d0.setHours(0, 0, 0, 0);
      const n = Math.round((new Date(d).setHours(0, 0, 0, 0) - d0) / 864e5);
      return n === 0 ? "i dag" : n === 1 ? "i morgen" : d.toLocaleDateString("da-DK", { weekday: "long", day: "numeric", month: "short" });
    };
    const notes = {
      next: at ? `Klar ${whenText(at)}` : "",
      today: "De billigste timer i resten af i dag",
      tomorrow: "De billigste timer i morgen (00–24)",
      both: "De billigste timer fra nu og til og med i morgen",
      horizon: `De billigste kendte timer${at ? ` (priser til og med ${dayTxt(new Date(at.getTime() - 1))})` : ""} – flytter sig, hvis næste dags priser er billigere`,
    };
    // Hvornår er bilen færdig ud fra de valgte billige timer?
    const sv = this._st("sensor", `${cid}_smart_saving`)?.attributes || {};
    const done = sv.done_at && !sv.target_reached && !sv.short_of_time ? new Date(sv.done_at) : null;
    const doneTxt = done ? `Forventet klar ${whenText(done)}${sv.target_soc != null && sv.soc != null ? ` (${nf(sv.target_soc, 0)} %)` : ""}` : "";
    const waitTxt = sv.waiting_for_prices ? "Venter på morgendagens priser – de kommer normalt ca. kl. 13, så vælges de billigste timer" : "";
    return `<div class="day-row"><div class="step-lbl">Lad i<span class="win-note">${esc(notes[st.state] || "")}</span>
      ${doneTxt ? `<span class="done-note">${esc(doneTxt)}</span>` : ""}${waitTxt ? `<span class="done-note wait">${esc(waitTxt)}</span>` : ""}</div>
      <div class="chips day-chips">${chips}</div></div>`;
  }

  _switchRow(it) {
    const st = this._st("switch", it.sw);
    const on = st.state === "on";
    return `
      <div class="step">
        <span class="step-lbl">${esc(it.label)}${it.note ? `<span class="win-note">${esc(it.note)}</span>` : ""}</span>
        ${this._toggle(st.entity_id, on, it.label)}
      </div>`;
  }

  _window(fromKey, toKey) {
    const a = this._st("number", fromKey), b = this._st("number", toKey);
    const fa = parseFloat(a.state), fb = parseFloat(b.state);
    const all = fb - fa >= 24 || fa === fb;
    const p2 = (v) => String(Math.round(v)).padStart(2, "0");
    const mini = (st, v) => `
      <span class="mini">
        <button data-action="step" data-entity="${st.entity_id}" data-dir="-1" aria-label="Tidligere">−</button>
        <span class="mini-val">${p2(v)}</span>
        <button data-action="step" data-entity="${st.entity_id}" data-dir="1" aria-label="Senere">+</button>
      </span>`;
    return `
      <div class="step win">
        <span class="step-lbl">Tidsrum<span class="win-note">${all ? "Hele døgnet" : fa > fb ? "Hen over midnat" : `${Math.round(fb - fa)} timer`}</span></span>
        <span class="win-ctl">${mini(a, fa)}<span class="dash">–</span>${mini(b, fb)}</span>
      </div>`;
  }

  /** Batteriets reserve: forventet husforbrug til strømmen bliver billig igen, og hvad der må sælges. */
  /** Varmepumpe med egen måler: forventet døgnforbrug og hvor godt modellen ramte i går. */
  _hpNote(a, tab) {
    const hp = a.heatpump_model;
    if (!hp) return "";
    const kwh = tab === "today" ? a.heatpump_today_kwh : tab === "tomorrow" ? a.heatpump_tomorrow_kwh : null;
    const y = hp.yesterday || {};
    const yTxt = y.expected_kwh != null ? ` · i går forventet ${nf(y.expected_kwh, 1)}, faktisk ${nf(y.actual_kwh, 1)} kWh` : "";
    return `<br><span class="muted">Varmepumpen${kwh != null ? `: ca. <b>${nf(kwh, 1)} kWh</b> ${tab === "today" ? "i dag" : "i morgen"}` : ""} – efter vejrudsigten og SmartHus' spare- og ekstra-timer${yTxt}.</span>`;
  }

  _reserveBox() {
    const r = this._st("sensor", "battery_reserve");
    if (!r) return "";
    const a = r.attributes || {};
    if (!a.profile_ready) {
      return `<div class="cmp wait">SmartHus lærer husets forbrug (har nu ${nf(a.learned_days || 0, 0)} af 2 dage). Indtil da regnes der med 0,5 kW – og 1,5 kW kl. 17–20 – så der gemmes lidt til aftenen.</div>`;
    }
    // Forbrugsmønster: i dag, hverdag eller weekend
    const ptab = ["today", "tomorrow", "weekday", "weekend"].includes(this._profTab) && a.profile_weekday && (this._profTab !== "tomorrow" || a.profile_tomorrow) ? this._profTab : "today";
    const prof = (ptab === "weekday" ? a.profile_weekday : ptab === "weekend" ? a.profile_weekend : ptab === "tomorrow" ? a.profile_tomorrow : a.profile_today) || [];
    const max = Math.max(...(a.profile_weekday || []), ...(a.profile_weekend || []), ...prof, 0.01);   // samme skala i alle faner
    const nowH = ptab === "today" ? new Date().getHours() : -1;
    const bars = prof.map((v, i) => `<i title="kl. ${String(i).padStart(2, "0")}: ${nf(v, 2)} kWh" style="height:${Math.max((v / max) * 100, 3)}%" class="${i === nowH ? "now" : i < nowH ? "past" : ""}"></i>`).join("");
    const dayKwh = prof.reduce((x, y) => x + y, 0);
    const restKwh = ptab === "today" ? prof.slice(nowH + 1).reduce((x, y) => x + y, 0) + (prof[nowH] || 0) * (1 - new Date().getMinutes() / 60) : null;
    const kindDays = (k) => a[`profile_${k}_days`];
    const isWe = ptab === "weekend" || (ptab === "today" && a.today_is_weekend) || (ptab === "tomorrow" && a.tomorrow_is_weekend);
    const learned = kindDays(isWe ? "weekend" : "weekday");
    const ptabs = a.profile_weekday ? [["today", "I dag"], ...(a.profile_tomorrow ? [["tomorrow", "I morgen"]] : []), ["weekday", "Hverdag"], ["weekend", "Weekend"]]
      .map(([id, l]) => `<button class="tab ${id === ptab ? "on" : ""}" data-action="prof-tab" data-tab="${id}" aria-pressed="${id === ptab}">${l}</button>`).join("") : "";
    // Varmebehov: koldere end normalt giver mere forbrug (lært af udetemperaturen og vejrudsigten)
    const tm = a.temp_model || {};
    const extra = ptab === "today" ? a.temp_extra_today_kwh : ptab === "tomorrow" ? a.temp_extra_tomorrow_kwh : null;
    const tempTxt = tm.active && extra != null && Math.abs(extra) >= 0.1
      ? ` · ${extra > 0 ? "koldere" : "mildere"} end normalt: <b>${extra > 0 ? "+" : "−"}${nf(Math.abs(extra), 1)} kWh</b>` : "";
    const dayWord = ptab === "today" ? "i dag" : ptab === "tomorrow" ? "i morgen" : `pr. ${isWe ? "weekenddag" : "hverdag"}`;
    const profSum = `Forventet forbrug <b>${nf(dayKwh, 1)} kWh</b> ${dayWord}${tempTxt}${restKwh != null ? ` · resten af i dag ca. <b>${nf(restKwh, 1)} kWh</b>` : ""}${learned != null ? ` <span class="muted">· lært af ${nf(learned, 0)} ${learned === 1 ? "dag" : "dage"}</span>` : ""}${tm.active ? `<br><span class="muted">Huset bruger ca. ${nf(tm.k, 2)} kWh mere i timen pr. grad, det er koldere – vejrudsigten regnes med.</span>` : ""}${this._hpNote(a, ptab)}`;
    const until = a.until ? new Date(a.until) : null;
    const untilTxt = until ? `${until.getDate() !== new Date().getDate() ? "i morgen " : ""}kl. ${hh(until)}` : "";
    const bat = a.battery_kwh, sell = a.sellable_kwh ?? 0;
    const floor = a.min_level_kwh || 0, need = a.reserve_kwh || 0;
    const have = bat != null ? Math.min(need, Math.max(bat - floor, 0)) : 0;
    const missing = bat != null ? Math.max(need - have, 0) : 0;
    const total = Math.max((bat ?? 0) + missing, floor + need, 0.01);
    const seg = (v, c, cls = "") => (v > 0.005 ? `<i class="${cls}" style="width:${Math.min(v / total, 1) * 100}%;--c:${c};background:${c}"></i>` : "");
    // Forventet salg: kommende afladningsperioder og salgsprisen i dem
    const sale = this._salePeriod("battery_discharge_now");
    const charge = this._salePeriod("battery_charge_now");
    const leg = (c, t, cls = "") => `<span><i class="${cls}" style="--c:${c};background:${c}"></i>${t}</span>`;
    let result;
    if (sell > 0.05 && !sale) {
      result = `Batteriet har ${nf(bat, 1)} kWh · ${nf(sell, 1)} kWh mere end huset forventes at bruge – sælges ikke, fordi salgsprisen ikke dækker strømmens pris`;
    } else if (sell > 0.05) {
      result = `Batteriet har ${nf(bat, 1)} kWh · må sælge <b>${nf(sell, 1)} kWh</b>${sale ? ` ${esc(sale.when)}` : " i de dyre timer"}`;
      if (sale) result += `<div class="res-sale">Forventet salgspris ca. <b>${nf(sale.avgSale)} kr/kWh</b> → ca. <b>${nf(sell * sale.avgSale, 0)} kr</b></div>`;
    } else {
      result = `Batteriet har ${nf(bat, 1)} kWh · sælger ikke – strømmen skal bruges i huset`;
      if (missing > 0.05) result += `<div class="res-sale">Mangler <b>${nf(missing, 1)} kWh</b> af reserven${charge ? ` – lades ${esc(charge.when)} til ca. ${nf(charge.avgBuy)} kr/kWh` : ""}</div>`;
    }
    const ss = a.sell_solar;
    let solarLine = "";
    if (ss) {
      const why = ss.active
        ? `Salg giver ${nf(ss.sale_now)} kr/kWh, og det koster kun ${nf(ss.charge_price_later)} kr/kWh (plus tab) at lade batteriet fra nettet senere.`
        : !ss.house_covered
          ? "Batteriet skal først have reserven til huset."
          : `Salg giver kun ${nf(ss.sale_now)} kr/kWh, mens det koster ${nf(ss.charge_price_later)} kr/kWh (plus tab) at lade fra nettet senere – så solstrømmen er mere værd i batteriet.`;
      solarLine = `<div class="res-solar ${ss.active ? "on" : ""}"><b>${ss.active ? "Sælger solstrømmen nu" : "Gemmer solstrømmen i batteriet"}</b> · ${why}</div>`;
    }
    const planLine = chargePlanText(a);
    solarLine = this._whyHtml() + solarLine;
    if (planLine) solarLine = `<div class="res-solar">${planLine}</div>` + solarLine;
    const gc = a.grid_charge;
    if (gc) {
      const txt = gc.optimizer
        ? (gc.target_soc != null
          ? `<b>Opladning fra nettet</b> · næste gang til ${nf(gc.target_soc, 0)} % – kun det, der kan betale sig i dyrere timer.`
          : `<b>Ingen opladning fra nettet</b> · det kan ikke betale sig lige nu.`)
        : gc.sell_solar_better
        ? `<b>Lader fuldt fra nettet</b> · solstrømmen kan sælges dyrere midt på dagen (${nf(gc.sale_midday)} kr/kWh).`
        : gc.skipping
          ? `<b>Lader ikke fra nettet</b> · solen forventes at give ca. ${nf(gc.solar_surplus_kwh, 0)} kWh overskud, og batteriet har nok til huset, til solen tager over.`
          : `<b>Lader kun til ${nf(gc.target_soc, 0)} % fra nettet</b> · solen forventes at fylde resten (ca. ${nf(gc.solar_surplus_kwh, 0)} kWh overskud).`;
      solarLine += `<div class="res-solar on">${txt}</div>`;
    }
    return `
      <div class="cmp">
        <div class="cmp-title">Reserve til huset frem til ${untilTxt}</div>
        <div class="res-line">Forventet forbrug <b>${nf(a.expected_house_kwh, 1)} kWh</b>${a.expected_solar_kwh > 0.05 ? ` − sol <b>${nf(a.expected_solar_kwh, 1)} kWh</b>` : ""} → gem <b>${nf(need, 1)} kWh</b></div>
        ${bat != null ? `
        <div class="res-bar">${seg(floor, COLORS.mid)}${seg(have, COLORS.battery_charge)}${seg(missing, COLORS.battery_charge, "miss")}${seg(sell, sale ? COLORS.battery_sell : COLORS.battery_use)}</div>
        <div class="res-leg">${leg(COLORS.mid, "Laveste niveau")}${leg(COLORS.battery_charge, "Reserve")}${missing > 0.05 ? leg(COLORS.battery_charge, "Mangler", "miss") : ""}${sale ? leg(COLORS.battery_sell, `Kan sælges${sell > 0.05 ? "" : " (0 kWh)"}`) : sell > 0.05 ? leg(COLORS.battery_use, "Mere end huset skal bruge") : ""}</div>
        <div class="cmp-result">${result}</div>${solarLine}${a.forecast ? this._forecastBox(a.forecast) : this._cycleBox(a, sale, charge)}` :
        `<div class="cmp-sub" style="margin-left:0">Vælg en sensor for batteriniveau for at se, hvor meget der må sælges.</div>`}
        <div class="tr-head prof-head"><span class="prof-title" style="margin:0">Husets forbrug pr. time</span>${ptabs ? `<span class="tabs" role="group" aria-label="Forbrugsmønster">${ptabs}</span>` : ""}</div>
        <div class="prof-sum">${profSum}</div>
        <div class="prof">${bars}</div>
        <div class="prof-ticks"><span>00</span><span>06</span><span>12</span><span>18</span><span>24</span></div>
      </div>`;
  }

  /** Batteriets handel: hvad salget i de dyre timer gav, efter hvad strømmen kostede. */
  _tradeBox() {
    const tab = ["today", "month", "total"].includes(this._tradeTab) ? this._tradeTab : "today";
    const st = this._st("sensor", `battery_trade_${tab}`);
    if (!st) return "";
    const a = st.attributes || {};
    const tabs = [["today", "I dag"], ["month", "Måned"], ["total", "I alt"]]
      .map(([id, l]) => `<button class="tab ${id === tab ? "on" : ""}" data-action="trade-tab" data-tab="${id}" aria-pressed="${id === tab}">${l}</button>`).join("");
    const cost = (a.cost_grid || 0) + (a.cost_solar || 0);
    const profit = a.profit || 0;
    const sold = a.sold_kwh || 0;
    const row = (l, v, cls = "") => `<div class="tr-row ${cls}"><span>${l}</span><b>${v}</b></div>`;
    const body = sold < 0.05
      ? `<div class="cmp-sub" style="margin-left:0">Batteriet har ikke solgt strøm ${tab === "today" ? "i dag" : tab === "month" ? "denne måned" : "endnu"}.${a.house_kwh > 0.05 ? ` Det har leveret ${nf(a.house_kwh, 1)} kWh til huset (værdi ${nf(a.house_value, 0)} kr).` : ""}</div>`
      : `${row(`Solgt ${nf(sold, 1)} kWh til nettet`, `+${nf(a.income)} kr`)}
         ${a.cost_grid > 0.005 ? row("Købt fra nettet til opladning", `−${nf(a.cost_grid)} kr`, "neg") : ""}
         ${a.cost_solar > 0.005 ? row("Solstrøm der kunne være solgt", `−${nf(a.cost_solar)} kr`, "neg") : ""}
         ${row("Tjent ved salg", `${profit >= 0 ? "+" : "−"}${nf(Math.abs(profit))} kr`, `sum ${profit >= 0 ? "pos" : "neg"}`)}
         <div class="cmp-sub" style="margin-left:0">Snit ${nf(a.income / sold)} kr/kWh solgt mod ${nf(cost / sold)} kr/kWh i indkøb (inkl. ca. 10 % tab).${a.house_kwh > 0.05 ? ` Derudover ${nf(a.house_kwh, 1)} kWh brugt i huset.` : ""}</div>`;
    return `
      <div class="cmp trade">
        <div class="tr-head"><span class="cmp-title" style="margin:0">Batteriets salg</span><span class="tabs" role="group" aria-label="Periode">${tabs}</span></div>
        ${body}
        ${a.avg_cost_in_battery != null ? `<div class="cmp-sub" style="margin-left:0">Strømmen i batteriet nu har kostet ca. ${nf(a.avg_cost_in_battery)} kr/kWh.</div>` : ""}
        ${(a.full_charge_kwh || 0) > 0.05 ? `${row("Fuld opladning (dit valg)", `−${nf(a.full_charge_cost || 0)} kr`, "neg")}
          <div class="cmp-sub" style="margin-left:0">${nf(a.full_charge_kwh, 1)} kWh sol blev solgt, fordi batteriet var fyldt med netstrøm fra "Lad batteriet helt op". Tælles ikke med i SmartHus' besparelse.</div>` : ""}
      </div>`;
  }

  /**
   * Skøn over næste køb/salg-cyklus: hvad der lades (og hvad det koster), hvad der kan sælges ud
   * over reserven i næste dyre periode, og hvad det forventes at give – solgt til nettet eller brugt i huset.
   */
  _cycleBox(a, sale, charge) {
    if (!sale) return "";
    const cap = this._num("number", "battery_capacity");
    const maxSoc = this._num("number", "battery_max_soc") ?? 95;
    const bat = a.battery_kwh, floor = a.min_level_kwh || 0, need = a.reserve_kwh || 0;
    if (bat == null || !cap) return "";
    const RT = 0.9;
    const full = cap * maxSoc / 100;
    const gc = a.grid_charge;
    const chargeFirst = charge && charge.start < sale.start;
    let chargeKwh = 0, costPer;
    if (chargeFirst) {
      const target = gc && !gc.sell_solar_better && gc.target_kwh != null ? Math.min(gc.target_kwh, full) : full;
      chargeKwh = Math.max(target - bat, 0);
      const own = this._st("sensor", "battery_trade_today")?.attributes?.avg_cost_in_battery;
      // Blandet pris: det der allerede er i batteriet + det der lades
      const ownCost = own ?? charge.avgBuy;
      costPer = (bat * ownCost + chargeKwh * charge.avgBuy) / Math.max(bat + chargeKwh, 0.01) / RT;
    } else {
      const own = this._st("sensor", "battery_trade_today")?.attributes?.avg_cost_in_battery;
      costPer = (own ?? (charge ? charge.avgBuy : sale.avgBuy * 0.6)) / RT;
    }
    const atSale = chargeFirst ? bat + chargeKwh : bat;
    const sellKwh = Math.max(atSale - floor - need, 0);
    const income = sellKwh * sale.avgSale;
    const houseValue = sellKwh * sale.avgBuy;
    const cost = sellKwh * costPer;
    const profit = income - cost;
    const row = (l, v, cls = "") => `<div class="tr-row ${cls}"><span>${l}</span><b>${v}</b></div>`;
    const sign = (v) => `${v >= 0 ? "+" : "−"}${nf(Math.abs(v))} kr`;
    let body;
    if (sellKwh < 0.05) {
      body = `<div class="cmp-sub" style="margin-left:0">Intet at sælge ${esc(sale.when)} – ${chargeFirst ? `heller ikke efter opladningen ${esc(charge.when)}, ` : ""}strømmen skal bruges i huset.</div>`;
    } else {
      body = `${chargeFirst && chargeKwh > 0.05 ? row(`Lader ${nf(chargeKwh, 1)} kWh ${esc(charge.when)} à ca. ${nf(charge.avgBuy)} kr`, `−${nf(chargeKwh * charge.avgBuy)} kr`, "neg") : ""}
        ${row(`Sælger ${nf(sellKwh, 1)} kWh ${esc(sale.when)} à ca. ${nf(sale.avgSale)} kr`, `+${nf(income)} kr`)}
        ${row(`Strømmen koster ca. ${nf(costPer)} kr/kWh (inkl. ca. 10 % tab)`, `−${nf(cost)} kr`, "neg")}
        ${row("Forventet gevinst ved salg", sign(profit), `sum ${profit >= 0 ? "pos" : "neg"}`)}
        <div class="cmp-sub" style="margin-left:0">${profit < 0 && houseValue > cost
          ? `Det betaler sig ikke at sælge til nettet til ${nf(sale.avgSale)} kr/kWh. Bruges strømmen i huset i stedet, sparer den ca. ${nf(houseValue - cost)} kr (købspris ${nf(sale.avgBuy)} kr/kWh).`
          : `Bruges strømmen i huset i stedet, er den ca. ${nf(houseValue)} kr værd (købspris ${nf(sale.avgBuy)} kr/kWh).`}</div>`;
    }
    return `<div class="cycle"><div class="cycle-title">Næste køb og salg <span>skøn</span></div>${body}</div>`;
  }

  /** Batteriet i dag (målt indtil nu + skøn for resten) og i morgen: brug i huset, besparelse og salg. */
  _forecastBox(f) {
    const row = (l, v, cls = "") => `<div class="tr-row ${cls}"><span>${l}</span><b>${v}</b></div>`;
    const sign = (v) => `${v >= 0 ? "+" : "−"}${nf(Math.abs(v))} kr`;
    const periods = (key, day) => {
      const ref = new Date(); if (day === "tomorrow") ref.setDate(ref.getDate() + 1);
      const slots = (this._st("binary_sensor", key)?.attributes?.slots || []).filter((t) => new Date(t).toDateString() === ref.toDateString());
      return upcoming(slots).map((p) => (p.active ? `nu–${p.text.split("–")[1]}` : p.text).replace(/^(i dag|i morgen) /, "")).join(", ");
    };
    const block = (d, day, title, split) => {
      if (!d) return "";
      const use = periods("battery_use_now", day);
      const rows = [];
      if ((d.solar_kwh || 0) > 0.05) {
        const sun = periods("battery_solar_now", day);
        rows.push(`<div class="tr-row"><span>Solen lader ca. ${nf(d.solar_kwh, 1)} kWh i batteriet${sun ? ` <small class="muted">${esc(sun)}</small>` : ""}</span><b></b></div>`);
      }
      if (d.house_kwh > 0.05) {
        const more = split && split.rest > 0.05 && split.done > 0.05 ? ` <small class="muted">${nf(split.done, 1)} indtil nu${use ? ` · ${esc(use)}` : ""}</small>`
          : use ? ` <small class="muted">${esc(use)}</small>` : "";
        rows.push(row(`Dækker huset ${nf(d.house_kwh, 1)} kWh${more}`, `+${nf(d.house_value)} kr`));
        rows.push(row(`Strømmen i batteriet koster (inkl. tab)`, `−${nf(d.house_cost)} kr`, "neg"));
        rows.push(row("Sparet ved at bruge batteriet", sign(d.house_saving), `sum ${d.house_saving >= 0 ? "pos" : "neg"}`));
      }
      if (d.sell_kwh > 0.05) {
        rows.push(row(`Sælger ${nf(d.sell_kwh, 1)} kWh ud over reserven`, `+${nf(d.sell_income)} kr`));
        rows.push(row("Gevinst ved salg (efter ladepris og tab)", sign(d.sell_gain), `sum ${d.sell_gain >= 0 ? "pos" : "neg"}`));
      }
      if (!rows.length) rows.push(`<div class="cmp-sub" style="margin-left:0">Batteriet bruges ikke ${day === "today" ? "i dag" : "i morgen"} – det er ved laveste niveau.</div>`);
      return `<div class="cycle-title">${title} <span>${day === "today" ? "målt + skøn" : "skøn"}</span></div>${rows.join("")}`;
    };
    const t = f.today, done = f.today_so_far || {}, rest = f.today_rest || {};
    const split = { done: done.house_kwh || 0, rest: rest.house_kwh || 0 };
    const gainDone = (done.house_saving || 0) + (done.sell_gain || 0), gainRest = (rest.house_saving || 0) + (rest.sell_gain || 0);
    const parts = t && (Math.abs(gainDone) > 0.05 && Math.abs(gainRest) > 0.05)
      ? `<div class="cmp-sub" style="margin-left:0">Indtil nu ${sign(gainDone)} · resten af dagen ca. ${sign(gainRest)}</div>` : "";
    const anySell = (t?.sell_kwh || 0) + (f.tomorrow?.sell_kwh || 0) > 0.05;
    const note = anySell ? "" : `<div class="cmp-sub" style="margin-left:0">Intet salg til nettet: den bedste salgspris (${nf(f.best_sale)} kr/kWh) dækker ikke strømmens pris inkl. tab (${nf(f.cost_per_kwh)} kr/kWh). Strømmen er mere værd i huset.</div>`;
    const sunNote = f.solar_ratio_today != null
      ? `<div class="cmp-sub" style="margin-left:0">Solen har indtil nu givet ${nf(f.solar_measured_kwh, 1)} kWh – ${nf(f.solar_ratio_today * 100, 0)} % af prognosen (${nf(f.solar_forecast_so_far_kwh, 1)} kWh). Resten af dagen regnes med ${nf(f.solar_factor * 100, 0)} % af prognosen.</div>`
      : f.solar_factor != null ? `<div class="cmp-sub" style="margin-left:0">Der regnes med ${nf(f.solar_factor * 100, 0)} % af solprognosen, til solen har vist, hvad den giver i dag.</div>` : "";
    return `<div class="cycle">${block(t, "today", "I dag", split)}${parts}${block(f.tomorrow, "tomorrow", "I morgen")}${note}${sunNote}</div>`;
  }

  /** Kommende perioder for en plan (fx afladning) med gennemsnitlig salgs- og købspris. */
  _salePeriod(key) {
    const all = (this._st("binary_sensor", key)?.attributes?.slots || []).map((t) => new Date(t).getTime())
      .filter((t) => t + 900e3 > Date.now()).sort((x, y) => x - y);
    if (!all.length) return null;
    // Kun den næste sammenhængende periode – det er den, der gælder frem til næste opladning
    const slots = [all[0]];
    for (const t of all.slice(1)) { if (t - slots[slots.length - 1] <= 900e3) slots.push(t); else break; }
    const ps = this._st("sensor", "current_price")?.attributes || {};
    const byStart = new Map([...(ps.today || []), ...(ps.tomorrow || [])].map((p) => [new Date(p.start).getTime(), p]));
    const hits = slots.map((t) => byStart.get(t) || byStart.get(t - (t % 3600e3))).filter(Boolean);
    if (!hits.length) return null;
    const avg = (f) => hits.reduce((x, p) => x + (p[f] ?? 0), 0) / hits.length;
    const first = upcoming(slots.map((t) => new Date(t).toISOString()))[0];
    const when = first ? (first.active ? `nu–${first.text.split("–")[1]}` : first.text) : "";
    return { when, start: slots[0], hours: slots.length / 4, avgSale: avg("sale"), avgBuy: avg("price") };
  }

  _evCompare(cid) {
    const s = this._st("sensor", `${cid}_smart_saving`);
    if (!s) return "";
    const a = s.attributes;
    if (a.target_reached) {
      return `<div class="cmp done">Bilen har nået målet på ${nf(a.target_soc, 0)} %. Der lades ikke mere.</div>`;
    }
    if (a.short_of_time) {
      const ready = a.ready_at ? new Date(a.ready_at) : null;
      const mins = ready ? Math.max(0, Math.round((ready.getTime() - Date.now()) / 60000)) : null;
      const left = mins == null ? "" : mins < 90 ? `${mins} min` : `${nf(mins / 60, 1)} timer`;
      return `<div class="cmp warn-box">
        <div class="cmp-title">Ikke tid nok til ${nf(a.target_soc, 0)} %</div>
        <div class="cmp-result">Der er kun ${left} til kl. ${ready ? hh(ready) : ""}. Bilen når ca. <b>${nf(a.soc_at_ready, 0)} %</b> (fra ${nf(a.soc, 0)} %)${this._st("switch", `control_${cid}`)?.state === "on" ? ", så der lades med det samme" : ""}.</div>
        <div class="cmp-sub" style="margin-left:0">Ryk "Klar kl." senere, hvis bilen skal nå ${nf(a.target_soc, 0)} % – så vælges de billigste timer igen.</div>
      </div>`;
    }
    if (a.cost_now == null || a.cost_planned == null) {
      return `<div class="cmp wait">Prisen for opladningen beregnes, når morgendagens elpriser er kendt (normalt ca. kl. 13).</div>`;
    }
    const maxc = Math.max(a.cost_now, a.cost_planned, 0.01);
    const save = a.cost_now - a.cost_planned;
    const when = this._periods(`${cid}_charge_now`).join(", ");
    const row = (label, cost, price, color) => `
      <div class="cmp-row">
        <span class="cmp-lbl">${label}</span>
        <span class="cmp-bar"><i style="width:${Math.max((cost / maxc) * 100, 2)}%;background:${color}"></i></span>
        <span class="cmp-val">${nf(cost)} kr</span>
      </div>
      <div class="cmp-sub">${nf(price)} kr/kWh i snit</div>`;
    const notIn = this._st("binary_sensor", `${cid}_charge_now`)?.attributes?.connected === false;
    return `
      <div class="cmp">
        ${notIn ? `<div class="cmp-sub" style="margin-left:0">Bilen sidder ikke i laderen. Prisen gælder, hvis den sættes til nu.</div>` : ""}
        <div class="cmp-title">${nf(a.energy_kwh, 1)} kWh${a.soc != null ? ` fra ${nf(a.soc, 0)} % til ${nf(a.target_soc, 0)} %` : ""}</div>
        ${row("Lad nu", a.cost_now, a.price_now, COLORS.expensive)}
        ${row("Billigste timer", a.cost_planned, a.price_planned, COLORS.cheap)}
        ${a.cost_horizon != null && a.cost_horizon < a.cost_planned - 0.5 && this._st("select", `${cid}_ready_day`)?.state !== "horizon"
          ? row("Billigste i sigte", a.cost_horizon, a.energy_kwh ? a.cost_horizon / a.energy_kwh : 0, "#7FC8B5") : ""}
        <div class="cmp-result">${save > 0.005
          ? `Du sparer <b>${nf(save)} kr</b> ved at lade ${esc(when || "i de billigste timer")}`
          : "Det er lige så billigt at lade nu"}</div>
        ${a.limited_by_power ? `<div class="cmp-warn">Den samlede ladeeffekt er begrænset, så der er ikke plads til hele opladningen inden klar-tidspunktet. Hæv grænsen eller klar-tidspunktet.</div>` : ""}
      </div>`;
  }

  _stepper(key) {
    const s = this._st("number", key);
    const v = parseFloat(s.state);
    const unit = s.attributes.unit_of_measurement || "";
    const blank = isNaN(v);       // fx batteriniveau, der ikke er tastet ind endnu
    const step = s.attributes.step || 1;
    const dec = step >= 1 ? 0 : Math.min(2, (String(step).split(".")[1] || "").length);   // 0,1 → 1 decimal
    const trim = (x) => Number(x.toFixed(2)).toLocaleString("da-DK", { maximumFractionDigits: 2 });
    // Batteriniveau for en bil, der ikke sidder i laderen, kan ikke tastes ind
    const carOff = blank && key.endsWith("_manual_soc") && !this._carPlugged(key.replace("_manual_soc", ""));
    const shown = carOff ? "Ikke tilsluttet" : blank ? "Ukendt" :
      unit === "kl." ? `kl. ${String(v).padStart(2, "0")}` :
      unit === "h" ? `${trim(v)} t` :
      `${nf(v, dec)} ${esc(unit)}`;
    if (key.endsWith("_manual_soc") || key.endsWith("_target_soc")) return this._socSlider(key, s, v, carOff);
    const autoHeat = (key === "heating_boost_hours" || key === "heating_reduce_hours") && this._st("switch", "heating_auto")?.state === "on";
    const unused = autoHeat || (key.endsWith("_ready_hour") && this._st("select", key.replace("_ready_hour", "_ready_day"))?.attributes?.uses_ready_hour === false);
    return `
      <div class="step${unused ? " unused" : ""}">
        <span class="step-lbl">${esc(this._label(key))}${autoHeat ? `<span class="win-note">Vælges automatisk ud fra dagens priser</span>` : unused ? `<span class="win-note">Bruges ikke – perioden er valgt nedenfor</span>` : ""}${key === "ev_max_total_power" ? `<span class="win-note">0 = ingen grænse</span>` : key === "hotwater_surplus_kw" ? `<span class="win-note">0 = fra · eksport lige nu ${nf(this._st("binary_sensor", "hotwater_now")?.attributes?.export_kw, 1)} kW</span>` : key === "heating_min_indoor" ? `<span class="win-note">Frostsikring – koldere end dette inde, springes sparetimerne over</span>` : key === "hotwater_watch_temp" ? `<span class="win-note">0 = fra · varm op i en billig time, før vandet når den laveste temperatur</span>` : key === "hotwater_min_temp" ? `<span class="win-note">Varm op, før vandet når hertil – fx varmepumpens egen grænse</span>` : key === "heating_boost_degrees" || key === "heating_reduce_degrees" ? `<span class="win-note">0 = fra</span>` : key.endsWith("_manual_soc") ? `<span class="win-note">${this._st("sensor", `${key.slice(0, -"_manual_soc".length)}_smart_saving`)?.attributes?.soc_sensor ? "Bilens batteriniveau kan ikke hentes lige nu – tast det ind" : blank ? "Uden måler: tast bilens niveau ind, så beregnes ladetiden" : "Skønnes videre, mens bilen lader · glemmes, når bilen kobles fra"}</span>` : key.endsWith("_extra_hours") ? `<span class="win-note">Ud over den beregnede ladetid</span>` : key === "battery_max_charge_kw" ? `<span class="win-note">${this._fullChargeNote()}</span>` : ""}</span>
        <span class="step-ctl">
          ${carOff ? "" : `<button data-action="step" data-entity="${s.entity_id}" data-dir="-1" aria-label="Mindre ${esc(this._label(key))}">−</button>`}
          <span class="step-val">${shown}</span>
          ${carOff ? "" : `<button data-action="step" data-entity="${s.entity_id}" data-dir="1" aria-label="Mere ${esc(this._label(key))}">+</button>`}
        </span>
      </div>`;
  }

  /** Batteriniveau og lademål: skyder med hurtigvalg i stedet for +/−. */
  _socSlider(key, s, v, carOff) {
    const label = esc(this._label(key));
    if (carOff) return `<div class="soc"><div class="soc-head"><span>${label}</span><b class="soc-off">Ikke tilsluttet</b></div></div>`;
    const min = s.attributes.min ?? 0, max = s.attributes.max ?? 100, step = s.attributes.step || 5;
    const blank = isNaN(v);
    const val = blank ? min : Math.min(max, Math.max(min, v));
    const presets = (key.endsWith("_target_soc") ? [60, 70, 80, 90, 100] : [0, 25, 50, 75, 100]).filter((p) => p >= min && p <= max);
    const chips = presets.map((p) => `<button class="soc-chip${!blank && Math.round(v) === p ? " on" : ""}" data-action="set-number" data-entity="${s.entity_id}" data-value="${p}" aria-label="${label} ${p} procent">${p} %</button>`).join("");
    return `
      <div class="soc">
        <div class="soc-head"><span>${label}</span><b class="soc-val">${blank ? "Ukendt" : `${nf(v, 0)} %`}</b></div>
        <input class="soc-range" type="range" min="${min}" max="${max}" step="${step}" value="${val}" aria-label="${label}"
          data-entity="${s.entity_id}" style="--p:${((val - min) / (max - min || 1)) * 100}%">
        <div class="soc-chips">${chips}</div>
      </div>`;
  }

  /** Skyderen følger fingeren med det samme; værdien gemmes, når den slippes. */
  _onSocInput(ev) {
    const el = ev.composedPath()[0];
    if (!el?.classList?.contains("soc-range")) return;
    const min = parseFloat(el.min), max = parseFloat(el.max);
    el.style.setProperty("--p", `${((parseFloat(el.value) - min) / (max - min || 1)) * 100}%`);
    const box = el.closest(".soc");
    box.querySelector(".soc-val").textContent = `${nf(parseFloat(el.value), 0)} %`;
    box.querySelectorAll(".soc-chip").forEach((c) => c.classList.toggle("on", c.dataset.value === el.value));
    if (!this._sliding) {
      this._sliding = true;
      // Slippes skyderen på startværdien, kommer der ingen change-hændelse
      const end = () => setTimeout(() => { if (!this._slideSaved) this._endSlide(); }, 400);
      window.addEventListener("pointerup", end, { once: true });
      window.addEventListener("pointercancel", end, { once: true });
    }
  }

  _onSocChange(ev) {
    const el = ev.composedPath()[0];
    if (!el?.classList?.contains("soc-range")) return;
    this._hass.callService("number", "set_value", { entity_id: el.dataset.entity, value: parseFloat(el.value) });
    this._slideSaved = true;
    clearTimeout(this._slideTimer);
    this._slideTimer = setTimeout(() => this._endSlide(), 800);   // giv Home Assistant tid til at melde den nye værdi
  }

  _endSlide() {
    if (!this._sliding) return;
    this._sliding = this._slideSaved = false;
    this._render();
  }

  /** Tydelig til/fra-knap for den intelligente styring: grøn "Aktiv" eller gul "Fra". */
  _modeBtn(entity, on, text, label = text) {
    const icon = on
      ? `<svg viewBox="0 0 16 16" aria-hidden="true"><circle cx="8" cy="8" r="4.5" fill="currentColor"/></svg>`
      : `<svg viewBox="0 0 16 16" aria-hidden="true"><rect x="4" y="3.5" width="2.6" height="9" rx="1" fill="currentColor"/><rect x="9.4" y="3.5" width="2.6" height="9" rx="1" fill="currentColor"/></svg>`;
    return `<button class="mode ${on ? "on" : "off"}" role="switch" aria-checked="${on}"
      aria-label="${esc(label)}: ${on ? "aktiv" : "slået fra"}" title="Tryk for at slå ${on ? "fra" : "til"}"
      data-action="toggle" data-entity="${entity}">${icon}<span>${esc(text)} · <b>${on ? "Aktiv" : "Fra"}</b></span></button>`;
  }

  /** SmartHus-logoet (kan ændres eller slås fra med "logo:" i kortets opsætning). */
  _logoImg(cls = "logo") {
    return this._config.logo ? `<img class="${cls}" src="${esc(this._config.logo)}" alt="SmartHus" onerror="this.remove()">` : "";
  }

  _toggle(entity, on, label) {
    return `<button class="tgl ${on ? "on" : ""}" role="switch" aria-checked="${on}" aria-label="${esc(label)}"
      data-action="toggle" data-entity="${entity}"><span></span></button>`;
  }

  // --- Handlinger -------------------------------------------------------
  _onClick(ev) {
    const el = ev.composedPath().find((n) => n.dataset && n.dataset.action);
    if (!el) return;
    const { action, entity } = el.dataset;
    if (action === "toggle") {
      this._hass.callService("switch", "toggle", { entity_id: entity });
    } else if (action === "nudge-on" || action === "nudge-set") {
      if (action === "nudge-on") this._hass.callService("switch", "turn_on", { entity_id: entity });
      this._panel = "ev";
      this._render();
      requestAnimationFrame(() => this.shadowRoot.querySelector(".panel")?.scrollIntoView({ block: "nearest", behavior: "smooth" }));
    } else if (action === "nudge-off") {
      (this._nudgeOff = this._nudgeOff || new Set()).add(el.dataset.cid);
      this._render();
    } else if (action === "view-car") {
      const cid = el.dataset.cid;
      const connected = this._cars().find((c) => c.cid === cid)?.connected !== false;
      this._viewCar = this._viewCar === cid || connected ? null : cid;
      this._render();
    } else if (action === "panel") {
      const id = el.dataset.panel;
      this._panel = this._panel === id ? null : id;
      this._panelAnim = !!this._panel;
      this._render();
      if (this._panel) requestAnimationFrame(() => this.shadowRoot.querySelector(".panel")?.scrollIntoView({ block: "nearest", behavior: "smooth" }));
    } else if (action === "close-panel") {
      this._panel = null;
      this._render();
      requestAnimationFrame(() => this.shadowRoot.querySelector(".dock")?.scrollIntoView({ block: "nearest", behavior: "smooth" }));
    } else if (action === "fold") {
      this._openGroups = this._openGroups || new Set();
      const k = el.dataset.key;
      this._openGroups.has(k) ? this._openGroups.delete(k) : this._openGroups.add(k);
      this._render();
    } else if (action === "expand") {
      const id = el.dataset.mod;
      this._closed.has(id) ? this._closed.delete(id) : this._closed.add(id);
      this._render();
    } else if (action === "prof-tab") {
      this._profTab = el.dataset.tab;
      this._render();
    } else if (action === "trade-tab") {
      this._tradeTab = el.dataset.tab;
      this._render();
    } else if (action === "solar-tab") {
      this._solarTab = el.dataset.tab;
      this._solarSel = null;
      try { localStorage.setItem("smarthus-card-solar-tab", this._solarTab); } catch (e) { /* ingen lagring */ }
      this._render();
    } else if (action === "solar-bar") {
      this._solarSel = this._solarSel === el.dataset.k ? null : el.dataset.k;
      this._render();
    } else if (action === "bar") {
      const i = parseInt(el.dataset.i, 10);
      this._sel = this._sel === i ? null : i;
      this._render();
    } else if (action === "set-number") {
      this._hass.callService("number", "set_value", { entity_id: entity, value: parseFloat(el.dataset.value) });
    } else if (action === "step") {
      const s = this._hass.states[entity];
      const step = s.attributes.step || 1;
      const min = s.attributes.min ?? -Infinity;
      const max = s.attributes.max ?? Infinity;
      const cur = parseFloat(s.state);
      let v = isNaN(cur) ? (isFinite(min) && isFinite(max) ? (min + max) / 2 : 0)   // ukendt: start midt i
        : cur + step * parseInt(el.dataset.dir, 10);
      if (s.attributes.unit_of_measurement === "kl." && isFinite(min) && isFinite(max)) {
        // Klokkeslæt går rundt: 23 → 00 og 00 → 23
        if (v > max) v = min;
        else if (v < min) v = max;
      }
      v = Math.min(max, Math.max(min, Math.round(v / step) * step));
      this._hass.callService("number", "set_value", { entity_id: entity, value: Number(v.toFixed(3)) });
    } else if (action === "select") {
      this._hass.callService("select", "select_option", { entity_id: entity, option: el.dataset.option });
    } else if (action === "more") {
      this.dispatchEvent(new CustomEvent("hass-more-info", { bubbles: true, composed: true, detail: { entityId: entity } }));
    }
  }

  // --- Stil -------------------------------------------------------------
  _css() {
    return `<style>
      :host { --sh-track: color-mix(in srgb, var(--primary-text-color) 7%, transparent);
              --sh-line: var(--divider-color, rgba(127,127,127,.2)); }
      ha-card { display: block; padding: 16px 0 6px; overflow: hidden; color: var(--primary-text-color); container-type: inline-size; }
      .top { display: grid; grid-template-columns: minmax(0, 1fr); grid-template-areas: "head" "scene" "solar" "strip"; }
      .top > .strip { grid-area: strip; }
      .nudge { display: flex; flex-wrap: wrap; align-items: center; gap: 10px 12px; margin: 0 16px 12px; padding: 12px 14px;
               border-radius: 14px; background: color-mix(in srgb, var(--warning-color, #d48a1c) 14%, transparent);
               box-shadow: inset 3px 0 0 var(--warning-color, #d48a1c); }
      .nudge > ha-icon { color: var(--warning-color, #d48a1c); flex: none; }
      .nudge-txt { flex: 1 1 200px; display: flex; flex-direction: column; gap: 2px; font-size: 14px; line-height: 1.35; }
      .nudge-txt span { color: var(--secondary-text-color); font-size: 13px; }
      .nudge-btns { display: flex; gap: 8px; align-items: center; margin-left: auto; }
      .nudge-btns button { font: inherit; font-size: 13px; font-weight: 600; border: 0; border-radius: 999px; padding: 7px 14px; cursor: pointer; }
      .nudge-on { background: var(--warning-color, #d48a1c); color: #fff; }
      .nudge-set { background: rgba(127,127,127,.18); color: inherit; }
      .nudge-x { background: none; color: var(--secondary-text-color); padding: 7px 8px !important; font-size: 18px !important; line-height: 1; }
      .top > .scene { grid-area: scene; }
      .top > .head { grid-area: head; }
      .top > .solar { grid-area: solar; }
      .sec-title { display: flex; align-items: center; gap: 6px; margin-top: 14px; font-size: 12px; font-weight: 600;
                   letter-spacing: .04em; text-transform: uppercase; color: var(--secondary-text-color); }
      .sec-title ha-icon { --mdc-icon-size: 18px; color: ${COLORS.solar_sold}; }
      .parts-title { margin-top: 12px; font-size: 12px; color: var(--secondary-text-color); }
      .parts { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 6px; }
      .part { display: inline-flex; align-items: center; gap: 6px; padding: 5px 10px 5px 8px; border-radius: 999px;
              background: var(--sh-track); font-size: 12px; }
      .part ha-icon { --mdc-icon-size: 16px; color: var(--secondary-text-color); }
      .p-lbl { color: var(--secondary-text-color); }
      .p-val { font-weight: 600; font-variant-numeric: tabular-nums; }
      .p-val.neg { color: ${COLORS.expensive}; }

      .solar { padding: 4px 16px 14px; border-top: 1px solid var(--sh-line); }
      .solar-head { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
      .solar-head .sec-title { margin-top: 10px; }
      .tabs { display: inline-flex; margin-top: 10px; padding: 2px; border-radius: 999px; background: var(--sh-track); }
      .tab { padding: 4px 11px; border-radius: 999px; font-size: 12px; color: var(--secondary-text-color); }
      .tab.on { background: var(--card-background-color, #fff); color: var(--primary-text-color); font-weight: 600; box-shadow: 0 1px 2px rgba(0,0,0,.15); }
      .solar-big { display: flex; align-items: baseline; flex-wrap: wrap; gap: 0 6px; margin-top: 8px; text-align: left; }
      .solar-big .value { font-size: 36px; line-height: 1.05; font-weight: 700; font-variant-numeric: tabular-nums; letter-spacing: -.02em; }
      .solar-big .unit { font-size: 14px; color: var(--secondary-text-color); }
      .big-lbl { flex-basis: 100%; font-size: 12px; color: var(--secondary-text-color); }
      .kpis { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); margin-top: 12px; border-top: 1px solid var(--sh-line); }
      .kpi { display: flex; flex-direction: column; align-items: flex-start; padding: 10px 0 0; text-align: left; min-width: 0; }
      .kpi + .kpi { padding-left: 12px; border-left: 1px solid var(--sh-line); }
      .k-lbl { display: flex; align-items: center; gap: 6px; font-size: 12px; color: var(--secondary-text-color); }
      .k-lbl i, .lg-dot { display: inline-block; width: 9px; height: 9px; border-radius: 2px; }
      .lg-dot { margin: 0 4px 0 8px; vertical-align: -1px; }
      .lg-dot:first-child { margin-left: 0; }
      .k-val { font-size: 17px; font-weight: 600; font-variant-numeric: tabular-nums; white-space: nowrap; }
      .k-sub { font-size: 11px; color: var(--secondary-text-color); }
      .roi { display: block; width: 100%; text-align: left; margin-top: 12px; padding: 10px 12px; border-radius: 12px; background: rgba(63,168,143,.10); border: 1px solid rgba(63,168,143,.25); color: inherit; font: inherit; cursor: pointer; }
      .roi-top { display: flex; justify-content: space-between; align-items: baseline; }
      .roi-lbl { display: inline-flex; align-items: center; gap: 6px; font-size: 13px; font-weight: 600; }
      .roi-lbl ha-icon { --mdc-icon-size: 18px; color: ${COLORS.cheap}; }
      .roi-val { font-size: 20px; font-weight: 700; font-variant-numeric: tabular-nums; color: ${COLORS.cheap}; }
      .roi-bar { height: 8px; border-radius: 4px; background: rgba(127,127,127,.18); overflow: hidden; margin-top: 8px; }
      .roi-bar i { display: block; height: 100%; border-radius: 4px; background: linear-gradient(90deg, ${COLORS.cheap}, #7BC043); }
      .roi-sub { display: flex; justify-content: space-between; gap: 8px; flex-wrap: wrap; font-size: 11px; color: var(--secondary-text-color); margin-top: 6px; }
      .share { display: flex; height: 8px; border-radius: 4px; overflow: hidden; margin-top: 14px; gap: 2px; }
      .share i { display: block; height: 100%; }
      .share-lbl { display: flex; justify-content: space-between; font-size: 11px; color: var(--secondary-text-color); margin-top: 4px; }
      .schart { margin-top: 14px; }
      .fc { margin-top: 14px; }
      .grid-title { margin-top: 14px; }
      .fc-title { font-size: 12px; font-weight: 600; letter-spacing: .04em; text-transform: uppercase; color: var(--secondary-text-color); }
      .fc-kpis { margin-top: 6px; }
      .fc-chart { margin-top: 10px; }
      .fc-chart > svg { display: block; width: 100%; height: 56px; }
      .fc-wx { position: relative; height: 18px; margin-bottom: 4px; }
      .fc-wx span { position: absolute; top: 0; transform: translateX(-50%); width: 18px; height: 18px; }
      .fc-wx svg { display: block; width: 18px; height: 18px; }
      .fc-now { stroke: var(--primary-text-color); stroke-width: 1; stroke-dasharray: 2 2; vector-effect: non-scaling-stroke; opacity: .6; }
      .schart svg { display: block; width: 100%; height: 80px; }
      .sbar { cursor: pointer; }
      .sbar:not(.sel) rect + rect { opacity: .85; }
      .sbar.sel rect + rect { stroke: var(--primary-text-color); stroke-width: 1; vector-effect: non-scaling-stroke; }
      .muted { color: var(--secondary-text-color); }
      .ticks.c span { transform: translateX(-50%); white-space: nowrap; }
      .solar-empty { margin-top: 12px; padding: 12px; border-radius: 10px; background: var(--sh-track); font-size: 13px; color: var(--secondary-text-color); }

      /* Fuld bredde: pris og besparelse ved siden af solcellerne, moduler i kolonner */
      @container (min-width: 760px) {
        .top { grid-template-columns: minmax(0, 1fr) minmax(0, 1.25fr); grid-template-areas: "scene scene" "head solar" "strip strip"; }
        .top.no-solar { grid-template-areas: "head scene" "strip strip"; align-items: center; }
        .top.no-scene { grid-template-areas: "head solar" "strip strip"; }
        .top.no-solar > .scene { border-left: 1px solid var(--sh-line); padding-left: 8px; }
        .top > .solar { border-top: 0; border-left: 1px solid var(--sh-line); padding-top: 0; padding-left: 20px; }
        .top > .solar .solar-head .sec-title, .top > .solar .tabs { margin-top: 0; }
        .legend { grid-template-columns: repeat(3, minmax(0, 1fr)); column-gap: 24px; }
        .lg { grid-template-columns: 10px minmax(0, 1fr); }
        .lg-val { grid-column: 2; text-align: left; font-size: 12px; margin-top: -4px; }
        .panel-mods.multi { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); }
        .panel-mods.multi .mod:nth-child(odd) { border-right: 1px solid var(--sh-line); }
        .panel .mod-body { columns: 2; column-gap: 32px; }
        .panel-mods.multi .mod-body { columns: 1; }
      }
      @container (min-width: 900px) {
        /* Prisgrafen rykker op under pris og energiflow, ved siden af solcellerne */
        .top { grid-template-columns: minmax(0, 1fr) minmax(0, 1fr) minmax(0, 1.2fr); grid-template-rows: auto 1fr;
               grid-template-areas: "head scene solar" "strip strip solar"; align-items: start; }
        .top > .solar { align-self: stretch; }
        .top > .strip { align-self: start; }
        .top.no-solar { grid-template-columns: minmax(0, 1fr) minmax(0, 1.2fr); grid-template-areas: "head scene" "strip strip"; }
        .top.no-scene { grid-template-columns: minmax(0, 1fr) minmax(0, 1.25fr); grid-template-areas: "head solar" "strip solar"; }
        .top > .scene { padding: 0 8px; border-left: 1px solid var(--sh-line); }
        .top > .scene svg { max-height: 250px; }
      }
      /* Tablet (900–1199 px): tre kolonner, men pris over teksten og mere plads til huset */
      @container (min-width: 900px) and (max-width: 1199px) {
        .top { grid-template-columns: minmax(0, .9fr) minmax(0, 1.2fr) minmax(0, 1fr); }
        .top > .scene svg { max-height: 280px; }
        .head .now { flex-direction: column; align-items: flex-start; gap: 4px; }
        .legend { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        .legend .lg-val { text-align: left; }
        .clock .clock-date.long { display: none; }
        .clock .clock-date.short { display: block; }
        .savings .s-val { font-size: 16px; white-space: nowrap; }
      }
      button { font: inherit; color: inherit; background: none; border: 0; padding: 0; cursor: pointer; }
      button:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; border-radius: 6px; }
      .empty { padding: 16px; color: var(--secondary-text-color); }
      .head { padding: 0 16px 12px; }
      .title-row { display: flex; align-items: center; justify-content: space-between; }
      .brand { display: flex; align-items: center; gap: 10px; }
      .logo { width: 34px; height: 34px; object-fit: contain; }
      .title { font-size: 15px; font-weight: 600; letter-spacing: .01em; color: var(--secondary-text-color); }
      .now { display: flex; align-items: flex-end; gap: 14px; margin-top: 6px; }
      .mode-row { display: flex; align-items: center; flex-wrap: wrap; gap: 6px 10px; margin-top: 10px; }
      .mode-note { font-size: 13px; color: var(--secondary-text-color); }
      .title-end { display: flex; align-items: center; gap: 14px; min-width: 0; }
      .clock { display: flex; flex-direction: column; align-items: flex-end; text-align: right; min-width: 0; }
      .clock-time { font-size: 20px; line-height: 1.1; font-weight: 600; font-variant-numeric: tabular-nums; }
      .clock-date.short { display: none; }
      .clock-date { font-size: 12px; color: var(--secondary-text-color); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 100%; }
      .price { display: flex; align-items: baseline; gap: 6px; }
      .price .value { font-size: 44px; line-height: 1; font-weight: 700; font-variant-numeric: tabular-nums; letter-spacing: -.02em; }
      .price .unit { font-size: 14px; color: var(--secondary-text-color); }
      .now-meta { padding-bottom: 3px; }
      .level-text { font-size: 14px; font-weight: 600; }
      .level-cheap .level-text { color: ${COLORS.cheap}; }
      .level-expensive .level-text { color: ${COLORS.expensive}; }
      .sub { font-size: 12px; color: var(--secondary-text-color); }
      .status { margin-top: 10px; font-size: 14px; cursor: pointer; }
      .savings { display: grid; grid-template-columns: repeat(3, 1fr); margin-top: 12px; border-top: 1px solid var(--sh-line); }
      .saving { display: flex; flex-direction: column; align-items: flex-start; padding: 10px 0 0; text-align: left; }
      .saving + .saving { padding-left: 12px; border-left: 1px solid var(--sh-line); }
      .s-val { font-size: 17px; font-weight: 600; font-variant-numeric: tabular-nums; }
      .s-lbl { font-size: 12px; color: var(--secondary-text-color); }

      .strip { padding: 12px 16px 4px; border-top: 1px solid var(--sh-line); }
      .strip.empty { color: var(--secondary-text-color); padding: 16px; }
      .strip-info { font-size: 13px; color: var(--secondary-text-color); min-height: 18px; margin-bottom: 8px; }
      .strip-info b { color: var(--primary-text-color); font-variant-numeric: tabular-nums; }
      .chart { position: relative; padding-top: 16px; }
      .bars { display: block; width: 100%; height: 110px; }
      .bar { cursor: pointer; }
      .bar.sel { stroke: var(--primary-text-color); stroke-width: 1; vector-effect: non-scaling-stroke; }
      .nowline { stroke: var(--primary-text-color); stroke-width: 1.5; vector-effect: non-scaling-stroke; }
      .midline { stroke: var(--sh-line); stroke-width: 1; stroke-dasharray: 3 3; vector-effect: non-scaling-stroke; }
      .saleline { fill: none; stroke: ${COLORS.solar_sold}; stroke-width: 2; stroke-linejoin: round; vector-effect: non-scaling-stroke; pointer-events: none; }
      .pricekey { display: flex; gap: 14px; justify-content: flex-end; font-size: 11px; color: var(--secondary-text-color); margin-top: 4px; }
      .pricekey span { display: inline-flex; align-items: center; gap: 5px; }
      .pricekey i { display: inline-block; }
      .pricekey .k-buy { width: 8px; height: 10px; border-radius: 2px; background: linear-gradient(${COLORS.cheap} 0 33%, ${COLORS.mid} 0 66%, ${COLORS.expensive} 0); }
      .pricekey .k-sale { width: 14px; height: 2px; background: ${COLORS.solar_sold}; border-radius: 1px; }
      .daylbl { position: absolute; top: 0; font-size: 11px; color: var(--secondary-text-color); padding-left: 4px; }
      .daylbl.first { left: 0; padding-left: 0; }
      .lanes { display: block; width: 100%; margin-top: 6px; }
      .strip .chart, .strip .lanes, .strip .ticks { margin-left: 34px; width: calc(100% - 34px); }
      .yaxis { position: absolute; left: -34px; top: 0; width: 29px; height: 100%; font-size: 10px; line-height: 1;
               color: var(--secondary-text-color); font-variant-numeric: tabular-nums; pointer-events: none; }
      .yaxis span { position: absolute; right: 0; transform: translateY(-50%); white-space: nowrap; }
      .gridline { stroke: var(--sh-line); stroke-width: 1; opacity: .7; vector-effect: non-scaling-stroke; }
      .zeroline { stroke: var(--sh-line); stroke-width: 1; vector-effect: non-scaling-stroke; }
      .ticks { position: relative; height: 16px; margin-top: 4px; font-size: 11px; color: var(--secondary-text-color); font-variant-numeric: tabular-nums; }
      .ticks span { position: absolute; transform: translateX(-2px); }
      .legend { display: grid; gap: 4px; margin: 6px 0 8px; }
      .lg { display: grid; grid-template-columns: 10px auto 1fr; align-items: center; gap: 8px; font-size: 13px; }
      .lg.off { opacity: .5; }
      .lg i { width: 10px; height: 10px; border-radius: 2px; }
      .lg-val { color: var(--secondary-text-color); text-align: right; font-variant-numeric: tabular-nums; }

      .modules { border-top: 1px solid var(--sh-line); }
      /* Knapper for områderne */
      .dock { display: grid; grid-template-columns: repeat(auto-fit, minmax(64px, 1fr)); gap: 8px; padding: 14px 16px; border-top: 1px solid var(--sh-line); }
      .tile { display: flex; flex-direction: column; align-items: center; gap: 6px; padding: 10px 4px 8px; border-radius: 14px; min-width: 0;
              transition: background .15s, box-shadow .15s; }
      .tile:hover { background: var(--sh-track); }
      .tile:focus-visible { outline: 2px solid var(--primary-color); outline-offset: 2px; }
      .tile-ic { position: relative; display: grid; place-items: center; width: 52px; height: 52px; border-radius: 16px;
                 background: color-mix(in srgb, #1E9E5C 12%, transparent); box-shadow: inset 0 0 0 1px color-mix(in srgb, #1E9E5C 30%, transparent); }
      .tile-dot { position: absolute; top: -3px; right: -3px; width: 12px; height: 12px; border-radius: 50%;
                  background: var(--secondary-text-color); opacity: .5; box-shadow: 0 0 0 2px var(--card-background-color, #fff); }
      .tile.on .tile-dot { background: #1E9E5C; opacity: 1; }
      .tile.sel { background: color-mix(in srgb, #1E9E5C 10%, transparent); box-shadow: inset 0 0 0 1.5px #1E9E5C; }
      .tile.sel .tile-ic { background: #1E9E5C; --sh-ic: #FFFFFF; box-shadow: none; }
      .tile-name { font-size: 13px; font-weight: 600; max-width: 100%; text-align: center; line-height: 1.25; overflow-wrap: anywhere; }
      .tile-line { font-size: 11.5px; color: var(--secondary-text-color); max-width: 100%; text-align: center; line-height: 1.3;
                   display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
      @container (max-width: 520px) { .tile-line { display: none; } .tile-ic { width: 46px; height: 46px; } .tile-name { font-size: 12px; } .dock { gap: 4px; padding: 12px 10px; } }
      /* Indstillingspanel */
      section.panel { margin: 0 16px 12px; border-radius: 16px; box-shadow: inset 0 0 0 1px var(--sh-line); overflow: hidden; }
      section.panel.anim { animation: sh-panel .18s ease-out; }
      @keyframes sh-panel { from { opacity: 0; transform: translateY(-4px); } to { opacity: 1; transform: none; } }
      @media (prefers-reduced-motion: reduce) { section.panel { animation: none; } }
      .panel-head { display: flex; align-items: center; gap: 12px; padding: 12px 12px 12px 16px; background: color-mix(in srgb, #1E9E5C 8%, transparent); border-bottom: 1px solid var(--sh-line); }
      .panel-ic { display: grid; place-items: center; width: 40px; height: 40px; border-radius: 12px; background: #1E9E5C; --sh-ic: #FFFFFF; }
      .panel-ic svg { width: 26px; height: 26px; }
      .panel-title { flex: 1; display: flex; flex-direction: column; font-size: 16px; font-weight: 700; }
      .panel-title span { font-size: 12px; font-weight: 400; color: var(--secondary-text-color); }
      .panel-close { display: inline-flex; align-items: center; gap: 6px; padding: 8px 14px; border-radius: 20px; font-size: 14px; font-weight: 600;
                     box-shadow: inset 0 0 0 1px var(--sh-line); background: var(--card-background-color, #fff); }
      .panel-close:hover { background: var(--sh-track); }
      .panel .mod { border-bottom: 1px solid var(--sh-line); }
      .panel .mod:last-child { border-bottom: 0; }
      .panel .mod-main { padding-left: 16px; }
      .panel .mod-body { padding-left: 16px; }
      .panel .picker { border-bottom: 1px solid var(--sh-line); }
      .panel .mod-body > * { break-inside: avoid; }
      .ver { padding: 8px 16px 4px; font-size: 11px; color: var(--secondary-text-color); text-align: right; opacity: .7; }
      .mod { border-bottom: 1px solid var(--sh-line); }
      .mod:last-child { border-bottom: 0; }
      .mod-head { display: flex; align-items: center; gap: 8px; padding: 0 16px 0 0; }
      .mod-main { flex: 1; display: flex; align-items: center; gap: 14px; padding: 12px 0 12px 16px; text-align: left; min-width: 0; }
      .mod-main ha-icon { color: var(--secondary-text-color); --mdc-icon-size: 22px; }
      .mod.on .mod-main > ha-icon:first-child { color: var(--primary-color); }
      .mod-text { display: flex; flex-direction: column; min-width: 0; flex: 1; }
      .mod-name { font-size: 15px; font-weight: 600; }
      .mod-line { font-size: 13px; color: var(--secondary-text-color); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .chev-lbl { font-size: 12px; color: var(--secondary-text-color); white-space: nowrap; }
      .chev { transition: transform .2s; --mdc-icon-size: 20px; }
      .mod.open .chev { transform: rotate(180deg); }
      .mod-body { padding: 0 16px 14px 52px; }

      .tgl { width: 40px; height: 24px; border-radius: 12px; background: var(--sh-track); position: relative; flex: none;
             box-shadow: inset 0 0 0 1px var(--sh-line); transition: background .2s; }
      .tgl span { position: absolute; top: 3px; left: 3px; width: 18px; height: 18px; border-radius: 50%;
                  background: var(--card-background-color, #fff); box-shadow: 0 1px 2px rgba(0,0,0,.3); transition: transform .2s; }
      .tgl.on { background: var(--primary-color); box-shadow: none; }
      .tgl.on span { transform: translateX(16px); }

      .mode { --mc: var(--success-color, #2e9d6a); display: inline-flex; align-items: center; gap: 6px; flex: none;
              height: 32px; padding: 0 12px 0 9px; border-radius: 16px; font: inherit; font-size: 13px; font-weight: 500;
              white-space: nowrap; cursor: pointer; color: var(--mc);
              background: color-mix(in srgb, var(--mc) 14%, transparent); border: 1px solid color-mix(in srgb, var(--mc) 45%, transparent); }
      .mode b { font-weight: 700; }
      .mode svg { width: 16px; height: 16px; flex: none; }
      .mode.on svg { animation: mode-pulse 2.4s ease-in-out infinite; }
      .mode.off { --mc: var(--warning-color, #d48a1c); }
      .mode:hover { background: color-mix(in srgb, var(--mc) 22%, transparent); }
      .mode:focus-visible { outline: 2px solid var(--mc); outline-offset: 2px; }
      @keyframes mode-pulse { 50% { opacity: .45; } }

      .cmp { padding: 12px; border-radius: 10px; background: var(--sh-track); margin-bottom: 12px; font-size: 13px; }
      .cmp.done, .cmp.wait { color: var(--secondary-text-color); }
      .cmp-title { font-weight: 600; margin-bottom: 8px; }
      .cmp-row { display: grid; grid-template-columns: 96px 1fr auto; align-items: center; gap: 10px; }
      .cmp-bar { height: 10px; border-radius: 5px; background: color-mix(in srgb, var(--primary-text-color) 6%, transparent); overflow: hidden; }
      .cmp-bar i { display: block; height: 100%; border-radius: 5px; }
      .cmp-val { font-variant-numeric: tabular-nums; font-weight: 600; min-width: 64px; text-align: right; }
      .cmp-sub { margin: 1px 0 8px 106px; font-size: 11px; color: var(--secondary-text-color); }
      .cmp-result { margin-top: 2px; font-size: 14px; }
      .cmp.warn-box { box-shadow: inset 3px 0 0 ${COLORS.expensive}; }
      .cmp.warn-box .cmp-title { color: ${COLORS.expensive}; }
      .cmp-warn { margin-top: 8px; font-size: 12px; color: ${COLORS.expensive}; }
      .cmp-result b { color: ${COLORS.cheap}; font-variant-numeric: tabular-nums; }
      .res-line { font-size: 13px; }
      .res-line b { font-variant-numeric: tabular-nums; }
      .res-bar { display: flex; gap: 2px; height: 10px; border-radius: 5px; overflow: hidden; margin: 10px 0 4px;
                 background: color-mix(in srgb, var(--primary-text-color) 6%, transparent); }
      .res-bar i { display: block; height: 100%; }
      .res-bar i.miss, .res-leg i.miss { background: repeating-linear-gradient(135deg, var(--c) 0 3px, transparent 3px 6px) !important; opacity: .7; }
      .cycle { margin-top: 12px; padding: 10px 12px; border-radius: 8px; background: color-mix(in srgb, ${COLORS.battery_discharge} 9%, transparent); }
      .cycle-title { font-size: 12.5px; font-weight: 700; margin-bottom: 4px; }
      .cycle-title span { font-weight: 500; color: var(--secondary-text-color); margin-left: 4px; }
      .tr-head { display: flex; align-items: center; justify-content: space-between; gap: 8px; margin-bottom: 8px; flex-wrap: wrap; }
      .tr-head .tabs { margin-top: 0; }
      .tr-row { display: flex; justify-content: space-between; gap: 10px; padding: 3px 0; font-size: 13px; }
      .tr-row b { font-variant-numeric: tabular-nums; }
      .tr-row.neg b { color: var(--secondary-text-color); font-weight: 500; }
      .tr-row.sum { border-top: 1px solid var(--sh-line); margin-top: 4px; padding-top: 6px; font-size: 14px; }
      .tr-row.sum.pos b { color: ${COLORS.cheap}; }
      .tr-row.sum.neg b { color: ${COLORS.expensive}; font-weight: 700; }
      .res-sale { margin-top: 4px; font-size: 13px; color: var(--secondary-text-color); }
      .res-sale b { color: var(--primary-text-color); font-variant-numeric: tabular-nums; }
      .res-solar { margin-top: 10px; padding: 8px 10px; border-radius: 8px; font-size: 12.5px; line-height: 1.45; color: var(--secondary-text-color);
                   background: color-mix(in srgb, ${COLORS.solar_sold || "#E0A21B"} 10%, transparent); }
      .res-solar b { color: var(--primary-text-color); }
      .res-info { margin-top: 8px; padding: 8px 10px 8px 34px; border-radius: 8px; font-size: 12.5px; line-height: 1.45; position: relative;
        color: var(--secondary-text-color); background: rgba(3,169,244,.08); }
      .res-info::before { content: "i"; position: absolute; left: 10px; top: 8px; width: 16px; height: 16px; border-radius: 50%;
        background: var(--primary-color, #03a9f4); color: #fff; font: 700 11px/16px serif; text-align: center; font-style: italic; }
      .res-info b { color: var(--primary-text-color); }
      .res-info ul { margin: 6px 0 0; padding-left: 16px; } .res-info li { margin-top: 3px; }
      .res-solar.on { box-shadow: inset 3px 0 0 ${COLORS.solar_sold || "#E0A21B"}; }
      .res-leg { display: flex; flex-wrap: wrap; gap: 4px 12px; font-size: 11px; color: var(--secondary-text-color); margin-bottom: 6px; }
      .res-leg i { display: inline-block; width: 9px; height: 9px; border-radius: 2px; margin-right: 4px; vertical-align: -1px; }
      .prof-title { margin-top: 12px; font-size: 12px; color: var(--secondary-text-color); }
      .prof-head { margin-top: 12px; }
      .prof-sum { margin-top: 6px; font-size: 13px; color: var(--secondary-text-color); }
      .prof-sum b { color: var(--primary-text-color); font-variant-numeric: tabular-nums; }
      .prof { display: flex; align-items: flex-end; gap: 2px; height: 44px; margin-top: 6px; }
      .prof i { flex: 1; border-radius: 2px 2px 0 0; background: ${COLORS.battery_charge}; opacity: .8; }
      .prof i.past { opacity: .3; }
      .prof i.now { opacity: 1; outline: 1px solid var(--primary-text-color); }
      .prof-ticks { display: flex; justify-content: space-between; font-size: 10px; color: var(--secondary-text-color); margin-top: 2px; }

      .grp { padding-top: 6px; }
      .grp + .grp { margin-top: 6px; border-top: 1px dashed var(--sh-line); }
      .grp-title { font-size: 12px; font-weight: 600; color: var(--secondary-text-color); padding: 6px 0 0; }
      .grp-btn { display: flex; width: 100%; align-items: center; justify-content: space-between; gap: 8px; text-align: left; padding: 8px 0 4px; }
      .grp-btn .chev { --mdc-icon-size: 18px; transition: transform .2s; }
      .grp-btn .chev.up { transform: rotate(180deg); }
      .help-fold .grp-btn > span { display: inline-flex; align-items: center; gap: 6px; }
      .help-ic { --mdc-icon-size: 16px; }
      .help { display: grid; gap: 10px; padding: 6px 0 10px; }
      .help-item { display: grid; gap: 2px; font-size: 13px; line-height: 1.45; }
      .help-item b { font-weight: 600; }
      .help-item span { color: var(--secondary-text-color); }
      .water { padding: 4px 0 10px; }
      .water-row { display: flex; justify-content: space-between; align-items: baseline; font-size: 14px; }
      .water-row b { font-size: 18px; font-variant-numeric: tabular-nums; }
      .water-bar { height: 8px; border-radius: 4px; background: var(--sh-track); margin-top: 6px; overflow: hidden; }
      .water-bar i { display: block; height: 100%; border-radius: 4px; background: ${COLORS.hotwater || "#2BA3C9"}; }
      .water-sub { margin-top: 4px; font-size: 12px; color: var(--secondary-text-color); }
      .scene { padding: 6px 8px 0; }
      .scene svg { display: block; width: 100%; height: auto; max-height: 300px; overflow: visible; }
      .scene .fl-base { fill: none; stroke-width: 2.2; opacity: .18; stroke-linecap: round; }
      .scene .fl-dash { fill: none; stroke-width: 2.6; stroke-dasharray: 2 9; stroke-linecap: round; animation: sh-flow linear infinite; }
      .scene .lbl text { paint-order: stroke; stroke: var(--card-background-color, #fff); stroke-width: 3px; }
      .scene .lbl-t { font-size: 8.5px; fill: var(--secondary-text-color); }
      .scene .soc-shell { fill: var(--card-background-color, #fff); stroke: #8C9AA8; stroke-width: 1.2; }
      .scene .soc-nub { fill: #8C9AA8; }
      .scene .soc-t { font-size: 10px; font-weight: 700; fill: var(--primary-text-color); font-variant-numeric: tabular-nums;
                      paint-order: stroke; stroke: var(--card-background-color, #fff); stroke-width: 3px; }
      .scene .lbl-v { font-size: 10.5px; font-weight: 700; font-variant-numeric: tabular-nums; }
      .scene .panel.on { filter: drop-shadow(0 0 2.5px rgba(247,178,27,.7)); }
      .scene .bolt.on { filter: drop-shadow(0 0 3px rgba(247,178,27,.9)); }
      .scene .wifi path { opacity: .35; }
      .scene .wifi.on path { animation: sh-wifi 2.4s ease-in-out infinite; }
      .scene .wifi.on path:nth-child(2) { animation-delay: .3s; }
      .scene .wifi.on path:nth-child(3) { animation-delay: .6s; }
      @keyframes sh-wifi { 0%, 100% { opacity: .25; } 40% { opacity: 1; } }
      .scene .wx-rays { animation: sh-spin 24s linear infinite; transform-box: fill-box; transform-origin: center; }
      .scene .wx-drop { animation: sh-drop 1.2s linear infinite; }
      .scene .wx-flake { animation: sh-drop 2.6s linear infinite; }
      .scene .wx-cloud { fill: #EEF2F5; stroke: #B9C4CE; stroke-width: 1; }
      ha-card.dark .scene .wx-cloud { fill: #C9D2DA; stroke: #8996A3; }
      .scene .wx-temp { font-size: 15px; font-weight: 700; fill: var(--primary-text-color); font-variant-numeric: tabular-nums; }
      @keyframes sh-spin { to { transform: rotate(360deg); } }
      @keyframes sh-drop { 0% { transform: translateY(-3px); opacity: 0; } 30% { opacity: 1; } 100% { transform: translateY(7px); opacity: 0; } }
      .scene .steam path { animation: sh-steam 2.4s ease-in-out infinite; }
      @keyframes sh-flow { to { stroke-dashoffset: -22; } }
      @keyframes sh-steam { 0%, 100% { opacity: .2; } 50% { opacity: .9; } }
      @media (prefers-reduced-motion: reduce) { .scene .fl-dash, .scene .steam path, .scene .wifi.on path, .scene .wx-rays, .scene .wx-drop, .scene .wx-flake { animation: none; } }
      .picker { padding: 12px 16px; border-bottom: 1px solid var(--sh-line); }
      .picker-head { display: flex; align-items: center; gap: 8px; font-size: 14px; font-weight: 600; }
      .picker-head ha-icon { --mdc-icon-size: 20px; color: var(--secondary-text-color); }
      .picker-note { margin-left: auto; font-size: 12px; font-weight: 400; color: var(--secondary-text-color); }
      .chips { display: flex; flex-wrap: wrap; gap: 8px; margin-top: 10px; }
      .chip { padding: 7px 14px; border-radius: 18px; font-size: 14px; box-shadow: inset 0 0 0 1px var(--sh-line); }
      .chip.on { background: var(--primary-color); color: var(--text-primary-color, #fff); box-shadow: none; }
      .chip[disabled] { opacity: .4; cursor: default; }
      .day-row { padding: 8px 0; }
      .done-note.wait { color: #C98A12; font-weight: 500; }
      .done-note { display: block; margin-top: 2px; font-size: 13px; font-weight: 600; color: ${COLORS.cheap}; }
      .step.unused .step-ctl, .step.unused > .step-lbl { opacity: .5; }
      .day-chips { margin-top: 8px; gap: 6px; }
      .day-chips .chip { padding: 6px 11px; font-size: 13px; }
      .hint { font-size: 13px; color: var(--secondary-text-color); }
      .win-note { display: block; font-size: 11px; color: var(--secondary-text-color); }
      .win-ctl { display: flex; align-items: center; gap: 2px; }
      .dash { color: var(--secondary-text-color); padding: 0 2px; }
      .mini { display: flex; align-items: center; }
      .mini button { width: 28px; height: 28px; border-radius: 50%; font-size: 16px; line-height: 1; box-shadow: inset 0 0 0 1px var(--sh-line); }
      .mini button:active { background: var(--sh-track); }
      .mini-val { min-width: 26px; text-align: center; font-weight: 600; font-variant-numeric: tabular-nums; }
      @media (max-width: 420px) { .mod-body { padding-left: 16px; } }
      .step { display: flex; justify-content: space-between; align-items: center; min-height: 40px; font-size: 14px; }
      .step-ctl { display: flex; align-items: center; gap: 4px; }
      .step-ctl button { width: 32px; height: 32px; border-radius: 50%; font-size: 18px; line-height: 1;
                         box-shadow: inset 0 0 0 1px var(--sh-line); }
      .step-ctl button:active { background: var(--sh-track); }
      .sh-body { display: contents; }
      .cam-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(280px, 1fr)); gap: 10px; padding: 12px; }
      .cam-slot { min-height: 150px; border-radius: 12px; overflow: hidden; background: var(--sh-track); }
      .cam-err { padding: 16px; font-size: 13px; color: var(--secondary-text-color); }
      .soc { padding: 8px 0 10px; }
      .soc + .soc { border-top: 1px solid var(--sh-line); }
      .soc-head { display: flex; justify-content: space-between; align-items: baseline; font-size: 14px; }
      .soc-val { font-size: 18px; font-weight: 700; font-variant-numeric: tabular-nums; }
      .soc-off { font-weight: 600; color: var(--secondary-text-color); }
      .soc-range { -webkit-appearance: none; appearance: none; display: block; width: 100%; height: 36px; margin: 2px 0; background: transparent; cursor: pointer; touch-action: pan-y; }
      .soc-range::-webkit-slider-runnable-track { height: 8px; border-radius: 4px; background: linear-gradient(to right, var(--primary-color, #1E9E5C) var(--p), var(--sh-track) var(--p)); }
      .soc-range::-moz-range-track { height: 8px; border-radius: 4px; background: var(--sh-track); }
      .soc-range::-moz-range-progress { height: 8px; border-radius: 4px; background: var(--primary-color, #1E9E5C); }
      .soc-range::-webkit-slider-thumb { -webkit-appearance: none; width: 26px; height: 26px; margin-top: -9px; border-radius: 50%; border: 3px solid var(--primary-color, #1E9E5C); background: var(--card-background-color, #fff); }
      .soc-range::-moz-range-thumb { width: 20px; height: 20px; border-radius: 50%; border: 3px solid var(--primary-color, #1E9E5C); background: var(--card-background-color, #fff); }
      .soc-range:focus-visible { outline: 2px solid var(--primary-color, #1E9E5C); outline-offset: 2px; border-radius: 6px; }
      .soc-chips { display: flex; gap: 6px; }
      .soc-chip { flex: 1; min-height: 36px; padding: 0; border-radius: 18px; border: 1px solid var(--sh-line); background: transparent; color: var(--primary-text-color); font: inherit; font-size: 13px; cursor: pointer; }
      .soc-chip.on { background: var(--primary-color, #1E9E5C); border-color: var(--primary-color, #1E9E5C); color: #fff; font-weight: 600; }
      .step-val { min-width: 76px; text-align: center; font-variant-numeric: tabular-nums; font-weight: 600; }
      .action { margin-top: 10px; width: 100%; display: flex; align-items: center; justify-content: center; gap: 8px;
                padding: 10px; border-radius: 10px; font-weight: 600; box-shadow: inset 0 0 0 1px var(--primary-color); color: var(--primary-color); }
      .action.active { background: var(--primary-color); color: var(--text-primary-color, #fff); }
      .action ha-icon { --mdc-icon-size: 18px; }
      @media (prefers-reduced-motion: reduce) { .chev, .tgl, .tgl span { transition: none; } .mode.on svg { animation: none; } }
    </style>`;
  }
}

/**
 * Elbil-kort: et kompakt kort til én elbil – fx på en lille vægskærm i garagen.
 *   type: custom:smarthus-ev-card
 *   car: ev_tesla      # valgfri – ellers den bil, der sidder i laderen
 *   details: false     # valgfri – skjul "lad nu vs. billigste timer" og indstillingerne under "Mere"
 */
class SmartHusEvCard extends SmartHusCard {
  static getStubConfig() {
    return {};
  }

  getCardSize() {
    return 6;
  }

  getGridOptions() {
    return { columns: 6, min_columns: 4 };
  }

  setConfig(config) {
    super.setConfig({ details: true, ...(config || {}) });
    this._evMore = false;
  }

  _evCar() {
    const cars = this._cars();
    if (this._config.car) return cars.find((c) => c.cid === this._config.car) || null;
    return cars.find((c) => c.cid === this._viewCar) || this._visibleCars(cars)[0] || null;
  }

  _onClick(ev) {
    const el = ev.composedPath().find((n) => n.dataset && n.dataset.action);
    if (el && el.dataset.action === "ev-more") {
      this._evMore = !this._evMore;
      this._render();
      return;
    }
    super._onClick(ev);
  }

  _render() {
    if (!this._hass || !this._config) return;
    const car = this._evCar();
    if (!car) {
      this._update(`<div class="empty">Ingen elbil fundet i SmartHus. Tilføj en under Konfigurer → Elbiler${this._config.car ? `, eller ret <code>car: ${esc(this._config.car)}</code>` : ""}.</div>`, "");
      return;
    }
    const cid = car.cid;
    const m = carModule(cid, car.name, cid === this._cars()[0]?.cid);
    const sw = this._st("switch", m.sw);
    const on = sw?.state === "on";
    const a = this._st("sensor", `${cid}_smart_saving`)?.attributes || {};
    const flow = this._st("sensor", "energy_flow")?.attributes || {};
    const fc = (flow.cars || []).find((c) => c.id === cid) || {};
    const soc = a.soc ?? fc.soc;
    const target = a.target_soc;
    const kw = fc.kw;
    const connected = a.connected !== false && fc.connected !== false;
    const charging = (kw ?? 0) > 0.05 || this._st("binary_sensor", `${cid}_charge_now`)?.state === "on";

    // Stor ring med batteriniveau og mål
    const R = 52, C = 2 * Math.PI * R;
    const pct = soc == null ? 0 : Math.max(0, Math.min(100, soc));
    const col = pct < 20 ? COLORS.expensive : pct < 50 ? "#E0A21B" : "#1E9E5C";
    const tgt = target == null ? null : Math.max(0, Math.min(100, target));
    const tx = tgt == null ? 0 : 60 + R * Math.sin((tgt / 100) * 2 * Math.PI), ty = tgt == null ? 0 : 60 - R * Math.cos((tgt / 100) * 2 * Math.PI);
    const ring = `<svg viewBox="0 0 120 120" class="ev-ring${charging ? " charging" : ""}" role="img" aria-label="Batteri ${soc == null ? "ukendt" : `${nf(soc, 0)} procent`}">
        <circle cx="60" cy="60" r="${R}" class="ev-ring-track"/>
        <circle cx="60" cy="60" r="${R}" fill="none" stroke="${col}" stroke-width="10" stroke-linecap="round"
          stroke-dasharray="${((pct / 100) * C).toFixed(1)} ${C.toFixed(1)}" transform="rotate(-90 60 60)"/>
        ${tgt != null ? `<circle cx="${tx.toFixed(1)}" cy="${ty.toFixed(1)}" r="5" class="ev-ring-target"/>` : ""}
        <text x="60" y="${soc == null ? 66 : 62}" text-anchor="middle" class="ev-ring-val">${soc == null ? "–" : `${nf(soc, 0)}%`}</text>
        ${tgt != null ? `<text x="60" y="80" text-anchor="middle" class="ev-ring-sub">mål ${nf(tgt, 0)} %</text>` : ""}
      </svg>`;

    const line = this._moduleLine(m, on);
    const done = connected && a.done_at && !a.target_reached && !a.short_of_time ? new Date(a.done_at) : null;
    const dayTxt = (d) => {
      const d0 = new Date(); d0.setHours(0, 0, 0, 0);
      const n = Math.round((new Date(d).setHours(0, 0, 0, 0) - d0) / 864e5);
      return n === 0 ? "i dag" : n === 1 ? "i morgen" : d.toLocaleDateString("da-DK", { weekday: "short", day: "numeric", month: "short" });
    };
    const facts = [
      !connected ? `<div class="ev-fact"><b>Ikke tilsluttet</b></div>` : "",
      !connected && a.cost_now != null && !a.target_reached ? `<div class="ev-fact"><span>Prisen gælder, hvis bilen sættes til nu</span></div>` : "",
      connected && charging && kw != null ? `<div class="ev-fact"><span>Lader nu</span><b>${nf(kw, 1)} kW</b></div>` : "",
      done ? `<div class="ev-fact"><span>Klar</span><b>${whenText(done)}</b></div>` : "",
      a.waiting_for_prices ? `<div class="ev-fact"><span>Venter på priser</span><b class="wait">Ca. kl. 13</b></div>` : "",
      a.target_reached ? `<div class="ev-fact"><b>Opladet til ${nf(target, 0)} %</b></div>` : "",
    ].join("");
    // Pris for opladningen: lad nu · det valgte · billigste i sigte
    const mode = this._st("select", `${cid}_ready_day`)?.state || "next";
    const modeName = { next: `Til klar kl. ${String(this._num("number", `${cid}_ready_hour`) ?? "").padStart(2, "0")}`,
      today: "I dag", tomorrow: "I morgen", both: "Begge dage", horizon: "Billigste i sigte" }[mode];
    const priceRows = [];
    if (!a.target_reached && !a.short_of_time && a.cost_now != null) {
      priceRows.push(["Lad nu", a.cost_now, ""]);
      if (a.cost_planned != null && mode !== "horizon") priceRows.push([modeName, a.cost_planned, "sel"]);
      else if (a.waiting_for_prices) priceRows.push([modeName, null, "sel"]);
      if (a.cost_horizon != null) priceRows.push(["Billigste i sigte", a.cost_horizon, mode === "horizon" ? "sel" : "best"]);
    }
    const prices = priceRows.length ? `<div class="ev-prices">${priceRows.map(([l, v, c]) => `
        <div class="ev-price ${c}"><span>${esc(l)}</span><b>${v == null ? "venter" : `${nf(v, 0)} kr`}</b>${v != null && a.energy_kwh > 0.1
          ? `<small>${nf(v / a.energy_kwh, 2)} kr/kWh</small>` : ""}</div>`).join("")}
      ${a.energy_kwh ? `<div class="ev-price-note">${nf(a.energy_kwh, 1)} kWh til ${nf(target, 0)} %</div>` : ""}</div>` : "";

    const force = this._st("switch", this._forceKey(cid));
    const fon = force?.state === "on";
    const action = (force && (fon || connected) ? `<button class="action ev-go ${fon ? "active" : ""}" data-action="toggle" data-entity="${force.entity_id}">
        <ha-icon icon="mdi:lightning-bolt"></ha-icon>${fon ? "Stop opladning nu" : "Lad nu"}</button>` : "") + this._solarButton(cid, "ev-go");
    const step = (k) => (this._st("number", k) ? this._stepper(k) : "");
    const fault = a.charge_fault ? `<div class="cmp warn-box">
        <div class="cmp-title">Ladefejl – begrænset ladestrøm</div>
        <div class="cmp-result">Bilen lader kun med <b>${nf(a.charge_fault_kw, 1)} kW</b> i stedet for ca. ${nf(a.charge_fault_expected_kw, 1)} kW – fx en fase, der er faldet ud. Tjek laderen og bilen.</div>
        <div class="cmp-sub" style="margin-left:0">Beskeden forsvinder, når bilen tages ud af laderen.</div>
      </div>` : "";
    const warn = fault + (a.short_of_time ? this._evCompare(cid) : "");
    const more = this._config.details ? `
      <button class="ev-morebtn" data-action="ev-more" aria-expanded="${this._evMore}">${this._evMore ? "Skjul" : "Mere"}<ha-icon class="chev${this._evMore ? " up" : ""}" icon="mdi:chevron-down"></ha-icon></button>
      ${this._evMore ? `<div class="ev-more">${a.short_of_time ? "" : this._evCompare(cid)}
        <div class="ver">SmartHus v${SMARTHUS_CARD_VERSION}</div>
        ${step(`${cid}_battery_capacity`)}${step(`${cid}_charge_power`)}${this._st("switch", `${cid}_solar`)?.state === "on" ? `${step(`${cid}_solar_start_kw`)}${step(`${cid}_solar_min_a`)}${step(`${cid}_solar_max_a`)}` : ""}</div>` : ""}` : "";

    const html = `
      <div class="evc">
        <div class="ev-top">
          ${this._config.logo ? this._logoImg("ev-logo") : `<span class="ev-ic">${this._dockIcon("car")}</span>`}
          <span class="ev-name">${esc(car.name)}<small>${esc(line)}</small></span>
          ${sw ? this._modeBtn(sw.entity_id, on, "Smart", `Smart opladning af ${car.name}`) : ""}
        </div>
        <div class="ev-main">${ring}<div class="ev-facts">${facts}</div></div>
        ${socNote(a) ? `<div class="cmp wait">${socNote(a)}</div>` : ""}
        ${prices}
        ${this._config.car ? "" : this._carViewPicker() + this._connectedPicker()}
        ${warn}
        <div class="ev-rows">${a.soc_sensor && a.soc_sensor_ok !== false ? "" : step(`${cid}_manual_soc`)}${step(`${cid}_target_soc`)}${this._st("select", `${cid}_ready_day`)?.attributes?.uses_ready_hour === false ? "" : step(`${cid}_ready_hour`)}${this._readyDayRow(cid)}${!a.soc_sensor && this._st("switch", `${cid}_car_target`) ? this._switchRow({ sw: `${cid}_car_target`, label: "Bilen stopper selv ved lademålet", note: "Laderen holdes tændt lidt længere end beregnet" }) + (this._st("switch", `${cid}_car_target`).state === "on" ? step(`${cid}_extra_hours`) : "") : ""}${this._st("switch", `${cid}_keep_battery`) ? this._switchRow({ sw: `${cid}_keep_battery`, label: "Gem husbatteriet under opladning", note: "Husbatteriet aflader ikke, mens bilen lader fra nettet" }) : ""}</div>
        ${action}
        ${more}
      </div>`;
    this._update(html, this._hass.themes?.darkMode ? "dark" : "");
  }

  _css() {
    return super._css().replace("</style>", `
      .evc { padding: 2px 14px 8px; }
      .ev-top { display: flex; align-items: center; gap: 10px; }
      .ev-ic { display: grid; place-items: center; width: 40px; height: 40px; border-radius: 12px; background: #1E9E5C; --sh-ic: #fff; flex: none; }
      .ev-ic svg { width: 26px; height: 26px; }
      .ev-logo { width: 40px; height: 40px; object-fit: contain; flex: none; }
      .ev-name { flex: 1; min-width: 0; display: flex; flex-direction: column; font-size: 17px; font-weight: 700; }
      .ev-name small { font-size: 12.5px; font-weight: 400; color: var(--secondary-text-color); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .ev-main { display: flex; align-items: center; gap: 16px; margin: 12px 0 6px; }
      .ev-ring { width: 128px; height: 128px; flex: none; }
      .ev-ring-track { fill: none; stroke: var(--sh-track); stroke-width: 10; }
      .ev-ring-target { fill: var(--card-background-color, #fff); stroke: var(--primary-text-color); stroke-width: 2; }
      .ev-ring-val { font-size: 26px; font-weight: 700; fill: var(--primary-text-color); font-variant-numeric: tabular-nums; }
      .ev-ring-sub { font-size: 10.5px; fill: var(--secondary-text-color); }
      .ev-ring.charging circle:nth-child(2) { animation: sh-evpulse 2.4s ease-in-out infinite; }
      @keyframes sh-evpulse { 50% { opacity: .55; } }
      @media (prefers-reduced-motion: reduce) { .ev-ring.charging circle:nth-child(2) { animation: none; } }
      .ev-facts { display: grid; gap: 8px; min-width: 0; }
      .ev-fact { display: flex; flex-direction: column; font-size: 12.5px; color: var(--secondary-text-color); }
      .ev-fact b { font-size: 17px; color: var(--primary-text-color); font-variant-numeric: tabular-nums; }
      .ev-fact b.ok { color: ${COLORS.cheap}; }
      .ev-fact b.wait { color: #C98A12; }
      .ev-prices { display: grid; grid-template-columns: repeat(auto-fit, minmax(90px, 1fr)); gap: 6px; margin: 4px 0 8px; }
      .ev-price { display: flex; flex-direction: column; gap: 2px; padding: 8px 10px; border-radius: 12px; background: var(--sh-track); min-width: 0; }
      .ev-price span { font-size: 11.5px; line-height: 1.25; color: var(--secondary-text-color); }
      .ev-price b { margin-top: auto; }
      .ev-price b { font-size: 17px; font-variant-numeric: tabular-nums; }
      .ev-price.sel { box-shadow: inset 0 0 0 1.5px var(--primary-color); }
      .ev-price.best b { color: ${COLORS.cheap}; }
      .ev-price small { font-size: 11.5px; color: var(--secondary-text-color); font-variant-numeric: tabular-nums; }
      .ev-price-note { grid-column: 1 / -1; font-size: 11.5px; color: var(--secondary-text-color); }
      .evc .picker { padding: 8px 0; border-bottom: 0; }
      .ev-rows { border-top: 1px solid var(--sh-line); margin-top: 6px; padding-top: 4px; }
      .ev-go { padding: 14px; font-size: 16px; }
      .ev-morebtn { display: flex; align-items: center; gap: 4px; margin: 10px auto 0; font-size: 13px; color: var(--secondary-text-color); }
      .ev-morebtn .chev.up { transform: rotate(180deg); }
      .ev-more { margin-top: 8px; }
    </style>`);
  }
}

/**
 * Plan-kort: elpris nu, sol, strøm til/fra nettet, hvad der kører lige nu og prisgrafen med planen.
 *   type: custom:smarthus-plan-card
 *   legend: compact    # standard: én linje med farverne · true: med tidspunkter · false: ingen
 */
class SmartHusPlanCard extends SmartHusCard {
  _legendMode() {
    const l = this._config.legend;
    return l === true || l === "full" ? "full" : l === false || l === "none" ? "none" : "compact";
  }

  /** Én linje med farvekoderne (uden tidspunkter). */
  _compactKeys() {
    const keys = this._lanes().map((l) => {
      const off = this._st("switch", l.module)?.state !== "on";
      return `<span class="pk${off ? " off" : ""}"><i style="background:${l.color}"></i>${l.label}</span>`;
    }).join("");
    return keys ? `<div class="pk-row">${keys}</div>` : "";
  }

  static getStubConfig() {
    return {};
  }

  getCardSize() {
    return 5;
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6 };
  }

  setConfig(config) {
    super.setConfig({ legend: "compact", ...(config || {}) });
  }

  _render() {
    if (!this._hass || !this._config) return;
    if (!this._st("sensor", "current_price")) {
      this._update(`<div class="empty">Kunne ikke finde SmartHus-integrationen.</div>`, "");
      return;
    }
    const price = this._num("sensor", "current_price");
    const sale = this._num("sensor", "sale_price");
    const cheap = this._st("binary_sensor", "cheap_now")?.state === "on";
    const dear = this._st("binary_sensor", "expensive_now")?.state === "on";
    const level = cheap ? "cheap" : dear ? "expensive" : "mid";
    const levelTxt = cheap ? "Billig strøm" : dear ? "Dyr strøm" : "Normal pris";
    const f = this._st("sensor", "energy_flow")?.attributes || {};
    const grid = f.grid_kw;                       // positiv = køb fra nettet
    const kw = (v) => `${nf(Math.abs(v || 0), Math.abs(v || 0) < 10 ? 2 : 1)}`;
    const tile = (cls, icon, label, value, unit, sub, entity) => `
      <button class="pt ${cls}" ${entity ? `data-action="more" data-entity="${entity}"` : ""}>
        <span class="pt-ic">${icon}</span>
        <span class="pt-txt"><span class="pt-val">${value}<small>${unit}</small></span><span class="pt-lbl">${esc(label)}${sub ? ` · ${esc(sub)}` : ""}</span></span>
      </button>`;
    const I = {
      bolt: `<svg viewBox="0 0 24 24"><path d="M13 2 5 14h6l-1 8 8-12h-6Z" fill="currentColor"/></svg>`,
      sun: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="4" fill="currentColor"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>`,
      grid: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M8 22 12 3l4 19M6 8h12M5 13h14M10 13l-3 9M14 13l3 9"/></svg>`,
      home: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round"><path d="M3 11 12 4l9 7v9H3Z"/><path d="M13 9l-3 5h3l-2 4" stroke-linecap="round"/></svg>`,
    };
    const tiles = [
      tile(`lvl-${level}`, I.bolt, "Elpris", nf(price), " kr", levelTxt, this._id("sensor", "current_price")),
      f.has_solar ? tile("sol", I.sun, "Sol", kw(f.solar_kw), " kW", "", null) : "",
      grid != null ? tile(grid < -0.05 ? "sell" : "buy", I.grid, grid < -0.05 ? "Sælger" : "Køber", kw(grid), " kW",
        grid < -0.05 && sale != null ? `${nf(sale)} kr` : "", null) : "",
      f.house_kw != null ? tile("house", I.home, "Huset bruger", kw(f.house_kw), " kW", "", null) : "",
    ].join("");

    // Hvad sker der lige nu – som små mærker
    const masterSt = this._st("switch", "control_master");
    const master = masterSt?.state !== "off";
    const status = this._st("sensor", "status")?.state || "";
    const parts = !master ? ["Alt kører som normalt"] : status.split(" · ").filter(Boolean);
    const tone = (t) => /^Lader (batteri|fra)/i.test(t) ? COLORS.battery_charge : /batteri|Sælger|afgiver/i.test(t) ? COLORS.battery_discharge
      : /^Lader/i.test(t) ? COLORS.ev : /vand/i.test(t) ? COLORS.hotwater : /Ekstra varme/i.test(t) ? COLORS.heating_boost
      : /Sparer på varmen/i.test(t) ? COLORS.heating_reduce : COLORS.mid;
    const story = parts.map((t) => `<span class="ps" style="--c:${tone(t)}"><i></i>${esc(t)}</span>`).join("");

    const html = `
      <div class="pc ${this._legendMode() === "full" ? "" : "no-legend"}">
        <div class="pt-row">${tiles}</div>
        <div class="ps-row" aria-label="Lige nu">${this._logoImg("pc-logo")}${masterSt ? this._modeBtn(masterSt.entity_id, master, "Smart styring") : ""}${story}</div>
        ${this._renderStrip()}
        ${this._legendMode() === "compact" ? this._compactKeys() : ""}
        ${this._whyHtml()}
      </div>`;
    this._update(html, this._hass.themes?.darkMode ? "dark" : "");
  }

  _css() {
    return super._css().replace("</style>", `
      .pc { padding: 0 14px 4px; }
      .pt-row { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 8px; }
      @container (min-width: 620px) { .pt-row { grid-template-columns: repeat(4, minmax(0, 1fr)); } }
      .pt { display: flex; align-items: center; gap: 10px; padding: 10px 12px; border-radius: 14px; background: var(--sh-track); text-align: left; min-width: 0; }
      .pt-ic { display: grid; place-items: center; width: 34px; height: 34px; border-radius: 10px; flex: none;
               background: color-mix(in srgb, var(--pt-c, #8C97A4) 18%, transparent); color: var(--pt-c, #8C97A4); }
      .pt-ic svg { width: 20px; height: 20px; }
      .pt-txt { display: flex; flex-direction: column; min-width: 0; }
      .pt-val { font-size: 19px; font-weight: 700; font-variant-numeric: tabular-nums; line-height: 1.1; white-space: nowrap; }
      .pt-val small { font-size: 12px; font-weight: 500; color: var(--secondary-text-color); }
      .pt-lbl { font-size: 12px; color: var(--secondary-text-color); white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }
      .pt.lvl-cheap { --pt-c: ${COLORS.cheap}; } .pt.lvl-expensive { --pt-c: ${COLORS.expensive}; } .pt.lvl-mid { --pt-c: #E0A21B; }
      .pt.lvl-cheap .pt-val { color: ${COLORS.cheap}; } .pt.lvl-expensive .pt-val { color: ${COLORS.expensive}; }
      .pt.sol { --pt-c: #E0A21B; } .pt.sell { --pt-c: ${COLORS.cheap}; } .pt.buy { --pt-c: #6F7F91; } .pt.house { --pt-c: #1E9E5C; }
      .ps-row { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin: 10px 0 2px; }
      .pc-logo { width: 30px; height: 30px; object-fit: contain; margin-right: 2px; }
      .ps { display: inline-flex; align-items: center; gap: 7px; padding: 6px 11px; border-radius: 16px; font-size: 13px; font-weight: 600;
            background: color-mix(in srgb, var(--c) 14%, transparent); box-shadow: inset 0 0 0 1px color-mix(in srgb, var(--c) 35%, transparent); }
      .ps i { width: 8px; height: 8px; border-radius: 50%; background: var(--c); }
      .pc .strip { border-top: 0; padding: 8px 0 0; }
      .pc.no-legend .legend { display: none; }
      .pk-row { display: flex; flex-wrap: wrap; gap: 4px 14px; margin: 8px 0 2px; font-size: 12px; color: var(--secondary-text-color); }
      .pk { display: inline-flex; align-items: center; gap: 6px; white-space: nowrap; }
      .pk i { width: 10px; height: 10px; border-radius: 3px; flex: none; }
      .pk.off { opacity: .45; }
    </style>`);
  }
}

/**
 * Energi-kort: forbrug, køb og salg i kWh og kr pr. enhed – i dag, uge, måned og i alt (år).
 * Målerne findes automatisk i Home Assistants Energi-dashboard.
 *   type: custom:smarthus-energy-card
 *   title: Energi          # valgfri
 *   names: { d1: Varmepumpe 1 }   # valgfri – omdøb enheder (id'erne står i sensorens egenskaber)
 *   hide: [battery]        # valgfri – skjul rækker: solar, battery, grid, other, eller enheds-id
 */
const ENERGY_TABS = [
  { id: "today", label: "I dag" },
  { id: "week", label: "Uge" },
  { id: "month", label: "Måned" },
  { id: "year", label: "I år" },
  { id: "total", label: "I alt" },
];
const WEEKDAYS = ["man", "tir", "ons", "tor", "fre", "lør", "søn"];
const OTHER_COLOR = "#8C97A4";

class SmartHusEnergyCard extends SmartHusCard {
  static getStubConfig() {
    return {};
  }

  getCardSize() {
    return 7;
  }

  getGridOptions() {
    return { columns: 12, min_columns: 6 };
  }

  setConfig(config) {
    super.setConfig({ title: "Energi", ...(config || {}) });
    if (!this._enTab) {
      try { this._enTab = localStorage.getItem("smarthus-energy-tab") || "month"; } catch (e) { this._enTab = "month"; }
    }
  }

  _onClick(ev) {
    const el = ev.composedPath().find((n) => n.dataset && n.dataset.action);
    if (el?.dataset.action === "en-fold") {
      this._enOpen = this._enOpen || new Set();
      const k = el.dataset.key;
      if (this._enOpen.has(k)) this._enOpen.delete(k); else this._enOpen.add(k);
      this._render();
      return;
    }
    if (el?.dataset.action === "en-tab") {
      this._enTab = el.dataset.tab;
      this._enSel = null;
      this._enYear = null;
      try { localStorage.setItem("smarthus-energy-tab", this._enTab); } catch (e) { /* ingen lagring */ }
      this._render();
      return;
    }
    if (el?.dataset.action === "en-bar") {
      if (this._enTab === "total" && !this._enYear) {
        this._enYear = el.dataset.k;          // et år under "I alt" → vis årets måneder
        this._enSel = null;
      } else {
        this._enSel = this._enSel === el.dataset.k ? null : el.dataset.k;
      }
      this._render();
      return;
    }
    if (el?.dataset.action === "en-up") {
      this._enYear = null;
      this._enSel = null;
      this._render();
      return;
    }
    super._onClick(ev);
  }

  _devices(a) {
    const names = this._config.names || {};
    return (a.devices || []).map((d) => ({ ...d, name: names[d.id] || d.name }));
  }

  _hidden(key) {
    return (this._config.hide || []).includes(key);
  }

  _render() {
    if (!this._hass || !this._config) return;
    const st = this._st("sensor", "energy_overview");
    if (!st) {
      this._update(`<div class="empty">Opdatér SmartHus-integrationen for at bruge energikortet.</div>`, "");
      return;
    }
    const a = st.attributes || {};
    const dark = this._hass.themes?.darkMode ? "dark" : "";
    const tab = ENERGY_TABS.some((t) => t.id === this._enTab) ? this._enTab : "month";
    const tabs = ENERGY_TABS.map((t) => `<button class="tab ${t.id === tab ? "on" : ""}" data-action="en-tab" data-tab="${t.id}" aria-pressed="${t.id === tab}">${t.label}</button>`).join("");
    const head = `<div class="en-head"><div class="en-title">${this._config.logo ? this._logoImg("en-logo") : `<ha-icon icon="mdi:home-lightning-bolt-outline"></ha-icon>`}${esc(this._config.title)}</div>
      <div class="tabs" role="group" aria-label="Periode">${tabs}</div></div>`;
    if (!a.periods) {
      const msg = a.error || "Energioverblikket bygges ud fra historikken – det tager typisk et par minutter efter opstart.";
      this._update(`<div class="en">${head}<div class="en-empty">${esc(msg)}</div></div>`, dark);
      return;
    }
    // En valgt søjle (fx en måned under "I år") viser tallene for netop den periode
    const view = this._enView(a, tab);
    const picked = view.list.find((r) => r.p === this._enSel);
    const p = picked || view.total;
    const devs = this._devices(a);
    const has = a.has || {};
    const kwh = (v) => `${nf(v || 0, (v || 0) >= 100 ? 0 : 1)} kWh`;
    const kr = (v) => `${nf(v || 0, 0)} kr`;
    const sKwh = (v) => { const a = Math.abs(v || 0); return `${a < 0.05 ? "" : v < 0 ? "−" : "+"}${kwh(a)}`; };
    const sKr = (v) => { const a = Math.abs(v || 0); return `${a < 0.5 ? "" : v < 0 ? "−" : "+"}${kr(a)}`; };   // forbrug og køb minus, sol og salg plus

    // Rækker: først hvad strømmen blev brugt til (summeres til totalen), derefter hvor den kom fra
    const row = (key, color, icon, name, sub, v1, v2, cls = "") =>
      this._hidden(key) ? null : { key, sub: /\bsub\b/.test(cls), html: (head, open) => `<div class="en-row ${cls}${head ? " fold" : ""}"${head ? ` role="button" tabindex="0" data-action="en-fold" data-key="${key}" aria-expanded="${open}"` : ""}><span class="en-ic" style="--c:${color}"><ha-icon icon="${icon}"></ha-icon></span>
        <span class="en-name">${esc(name)}${head ? `<ha-icon class="en-chev${open ? " up" : ""}" icon="mdi:chevron-down"></ha-icon>` : ""}${sub ? `<small>${sub}</small>` : ""}</span>
        <span class="en-kwh">${v1}</span><span class="en-kr">${v2}</span></div>` };
    const avg = (v, k) => (v > 0.05 && k != null ? `snit ${nf(k / v, 2)} kr/kWh` : "");
    const sub = (...t) => t.filter(Boolean).join(" · ");
    const share = (v) => (p.house > 0.05 ? `${Math.round(((v || 0) / p.house) * 100)} % af huset` : "");
    const use = [];
    for (const d of devs) {
      const icon = { ev: "mdi:ev-station", heatpump: "mdi:heat-pump-outline", hotwater: "mdi:water-boiler" }[d.kind] || "mdi:power-plug-outline";
      use.push(row(d.id, d.color, icon, d.name, sub(share(p[d.id]), avg(p[d.id], p[`${d.id}_kr`])), sKwh(-p[d.id]), sKr(-p[`${d.id}_kr`]), "sub"));
    }
    if (devs.length && p.other != null) {
      use.push(row("other", OTHER_COLOR, "mdi:dots-horizontal-circle-outline", "Andet", sub("Resten af huset", share(p.other), avg(p.other, p.other_kr)), sKwh(-p.other), sKr(-p.other_kr), "sub"));
    }
    if (p.house != null) {
      use.unshift(row("house", "#1E9E5C", "mdi:home-outline", "Forbrug i huset", sub("Strøm fra nettet, solceller og batteri", avg(p.house, p.house_kr)),
        sKwh(-p.house), sKr(-p.house_kr)));
    }
    const src = [];
    if (has.solar) {
      src.push(row("solar", COLORS.solar_sold, "mdi:solar-power-variant", "Solceller", sub("Produceret i alt", avg(p.solar, p.solar_kr)), sKwh(p.solar),
        `${sKr(p.solar_kr)}<small>værdi</small>`, "plus"));
      // Delt op: hvad egetforbruget sparede, og hvad salget gav
      const selfKr = p.solar_self_kr ?? null, expKr = p.solar_export_kr ?? null;
      if (!this._hidden("solar")) {
        src.push(row("solar_self", COLORS.solar_self, "mdi:home-import-outline", "Til huset",
          sub(p.solar_battery != null ? "Direkte til huset" : "Strøm du ikke skulle købe", avg(p.solar_self, selfKr)), sKwh(p.solar_self), selfKr == null ? "–" : sKr(selfKr), "plus sub"));
        if (p.solar_battery != null) {
          src.push(row("solar_battery", COLORS.solar_self, "mdi:home-battery-outline", "Til batteri",
            sub("Værdi ved salg", avg(p.solar_battery, p.solar_battery_kr)), sKwh(p.solar_battery), sKr(p.solar_battery_kr), "plus sub"));
        }
        if (has.export) {
          src.push(row("solar_export", COLORS.solar_sold, "mdi:transmission-tower-export", "Til nettet",
            sub("Salg af overskud", avg(p.solar_export, expKr)), sKwh(p.solar_export), expKr == null ? "–" : sKr(expKr), "plus sub"));
        }
      }
    }
    if (has.battery_in || has.battery_out) {
      // Netto i begge kolonner (afladet minus opladet), så rækken går op med "Total energi til huset"
      const net = (p.bat_out_kr || 0) - (p.bat_in_kr || 0);
      src.push(row("battery", COLORS.battery_discharge, "mdi:home-battery-outline", "Batteri",
        p.bat_in_grid != null ? "Afladet minus opladet" : `Opladet ${kwh(p.bat_in)} for ${kr(p.bat_in_kr)} · afladet ${kwh(p.bat_out)} for ${kr(p.bat_out_kr)}`,
        sKwh((p.bat_out || 0) - (p.bat_in || 0)),
        // Negativt beløb er ikke et tab: strømmen ligger stadig på batteriet
        `${sKr(net)}<small>${net >= 0 ? "gevinst" : "netto"}</small>`, net >= 0 ? "plus" : ""));
      if ((p.bat_in_grid != null || p.bat_loss != null) && !this._hidden("battery")) {
        const part = (name, v, k, sign) => src.push(row(`battery_${name}`, COLORS.battery_discharge, "mdi:circle-small", name, avg(v, k), sKwh(sign * v), sKr(sign * k), `${sign > 0 ? "plus " : ""}sub`));
        if (p.bat_in_grid != null) {
          part("Opladet fra nettet", p.bat_in_grid, p.bat_in_grid_kr, -1);
          part("Opladet fra sol", p.bat_in_solar, p.bat_in_solar_kr, -1);
          if (p.bat_out_export != null && has.export) {
            part("Afladet til huset", p.bat_out_house, p.bat_out_house_kr, 1);
            part("Solgt til nettet", p.bat_out_export, p.bat_out_export_kr, 1);
          } else part("Afladet", p.bat_out, p.bat_out_kr, 1);
        }
        if (p.bat_loss != null) {
          // Tab = opladet − afladet − det, der nu ligger på batteriet (SoC × kapacitet). Ikke med i summen ovenfor – det forklarer
          // den: af det opladede er noget brugt, noget ligger stadig på batteriet, og resten er tabt. Et beregnet plus (mere på
          // batteriet end ladet ind) er måleusikkerhed og vises som 0.
          const loss = p.bat_loss, stored = (p.bat_in || 0) - (p.bat_out || 0) - loss, shown = Math.max(loss, 0);
          const unit = p.bat_in > 0.05 ? (p.bat_in_kr || 0) / p.bat_in : 0;
          const left = Math.abs(stored) >= 0.05 ? `${kwh(Math.abs(stored))} ${stored > 0 ? "mere" : "mindre"} på batteriet nu` : "";
          const pct = p.bat_in > 0.5 && loss > 0.05 ? `${nf((loss / p.bat_in) * 100, 0)} % af det opladede` : "";
          // Over en enkelt dag eller time kan SoC (hele procent, timegennemsnit) let give ±0,5 kWh – så advares der kun over længere perioder
          const short = tab === "today" || (!!picked && (tab === "week" || tab === "month"));
          const note = loss < -0.05 ? (short ? "kan ikke måles præcist for en enkelt dag" : "batteriet viser mere, end der er ladet ind – tjek kapaciteten") : pct;
          src.push(row("battery_loss", COLORS.battery_discharge, "mdi:circle-small", "Lade/aflade-tab", [`Ikke med i summen`, left, note].filter(Boolean).join(" · "), shown < 0.05 ? "0,0 kWh" : sKwh(-shown), shown * unit < 0.5 ? "0 kr" : sKr(-shown * unit), "sub"));
        }
      }
    }
    // Nettet øverst: forbrug (minus), solceller (plus) og batteri (netto) giver tilsammen nettet – solgt minus købt
    const grid = [];
    if (has.import || has.export) {
      grid.push(row("grid", "#6F7F91", "mdi:transmission-tower", "Total net", "Solgt minus købt · summen af punkterne herunder",
        sKwh((p.grid_out || 0) - (p.grid_in || 0)), sKr(-(p.bill || 0)), (p.bill || 0) < 0 ? "plus" : ""));
      if (has.import) grid.push(row("grid_in", "#6F7F91", "mdi:transmission-tower-import", "Købt fra nettet", avg(p.grid_in, p.grid_in_kr), sKwh(-p.grid_in), sKr(-p.grid_in_kr), "sub"));
      if (has.export) grid.push(row("grid_out", "#6F7F91", "mdi:transmission-tower-export", "Solgt til nettet", avg(p.grid_out, p.grid_out_kr), sKwh(p.grid_out), sKr(p.grid_out_kr), "plus sub"));
    }
    // Hovedrækkerne står alene; underposterne foldes ud med et tryk på hovedrækken
    const group = (title, items) => {
      const list = items.filter(Boolean), open = this._enOpen || new Set();
      let html = "", head = null;
      list.forEach((it, i) => {
        if (it.sub) { if (!head || open.has(head)) html += it.html(false, false); return; }
        head = it.key;
        html += it.html(Boolean(list[i + 1]?.sub), open.has(it.key));
      });
      return html ? `<div class="en-group"><div class="en-gtitle">${title}</div>${html}</div>` : "";
    };

    const updated = a.updated ? new Date(a.updated) : null;
    const foot = `<div class="en-foot">${updated ? `Opdateret kl. ${hh(updated)} · ` : ""}${a.source === "energy" ? "Målere fra Energi-dashboardet" : "Målere fra SmartHus-opsætningen"} · kr efter timens elpris · Opdateres én gang i timen, så den igangværende time kommer med, når den er slut</div>`;
    const html = `
      <div class="en">
        ${head}
        <div class="en-body">
          <div class="en-left">
            <div class="en-big"><span class="value">${nf(p.house ?? 0, (p.house ?? 0) >= 100 ? 0 : 1)}</span><span class="unit">kWh</span>
              <span class="big-lbl">brugt i huset${picked ? ` ${esc(this._enLabel(view.kind, picked, true))}${view.year ? ` ${view.year}` : ""}` : view.year ? ` i ${view.year}` : ""} · ${kr(p.house_kr)}</span></div>
            ${this._energyChart(view, devs)}
          </div>
          <div class="en-list">${group("Nettet", grid).replace('class="en-group"', 'class="en-group en-net"')}${group("Forbrug og produktion", [...use, ...src])}</div>
        </div>
        ${foot}
      </div>`;
    this._update(html, dark);
  }

  /** Hvad grafen og tabellen viser: fanen, eller et valgt års måneder under "I alt". */
  _enView(a, tab) {
    const series = a.series || {};
    if (tab === "total" && this._enYear) {
      const y = this._enYear;
      const byKey = new Map((series.months || []).map((m) => [m.p, m]));
      const list = MONTHS.map((_, i) => { const k = `${y}-${String(i + 1).padStart(2, "0")}`; return { p: k, ...(byKey.get(k) || {}) }; });
      return { kind: "year", list, total: (series.total || []).find((r) => r.p === y) || {}, year: y };
    }
    return { kind: tab, list: series[tab] || [], total: (a.periods || {})[tab] || {}, year: null };
  }

  _enLabel(tab, r, long = false) {
    if (tab === "today") return `kl. ${r.p}–${String((+r.p + 1) % 24).padStart(2, "0")}`;
    if (tab === "total") return long ? `i ${r.p}` : r.p;
    if (tab === "year") { const m = MONTHS_LONG[+r.p.slice(5) - 1]; return long ? `i ${m}` : m; }
    const d = new Date(`${r.p}T12:00:00`);
    return long ? `den ${d.getDate()}/${d.getMonth() + 1}` : `${WEEKDAYS[(d.getDay() + 6) % 7]} ${d.getDate()}/${d.getMonth() + 1}`;
  }

  /** Stablede søjler: husets forbrug delt på enhederne (og "Andet"). */
  _energyChart(view, devs) {
    const tab = view.kind, list = view.list;
    const parts = devs.filter((d) => !this._hidden(d.id)).map((d) => ({ key: d.id, color: d.color, name: d.name }));
    if (parts.length) parts.push({ key: "other", color: OTHER_COLOR, name: "Andet" });
    else parts.push({ key: "house", color: "#1E9E5C", name: "Huset" });
    const total = (r) => parts.reduce((s, x) => s + Math.max(r[x.key] || 0, 0), 0);
    const up = view.year ? `<button class="en-up" data-action="en-up"><ha-icon icon="mdi:chevron-left"></ha-icon>Alle år</button>` : "";
    if (!list.some((r) => total(r) > 0)) return `${up ? `<div class="strip-info">${up}</div>` : ""}<div class="en-empty small">Ingen målinger i perioden endnu.</div>`;
    const label = (r) => this._enLabel(tab, r);
    const tick = (r, i) => {
      if (tab === "today") return +r.p % 6 === 0 ? r.p : "";
      if (tab === "week") return WEEKDAYS[i];
      if (tab === "month") { const day = +r.p.slice(8); return day === 1 || day % 7 === 1 ? String(day) : ""; }
      if (tab === "year") return MONTHS[+r.p.slice(5) - 1];
      return r.p;
    };
    const slots = Math.max(list.length, tab === "total" ? 8 : list.length), off = ((slots - list.length) / 2) * 10;
    const W = slots * 10, H = 80;
    const max = Math.max(...list.map(total), 0.01);
    const bars = list.map((r, i) => {
      let y = H;
      const x = off + i * 10;
      const segs = parts.map((pt) => {
        const h = (Math.max(r[pt.key] || 0, 0) / max) * H;
        y -= h;
        return h > 0 ? `<rect x="${x + 1.5}" y="${y}" width="7" height="${h}" fill="${pt.color}"></rect>` : "";
      }).join("");
      return `<g data-action="en-bar" data-k="${r.p}" class="sbar${this._enSel === r.p ? " sel" : ""}"><rect x="${x}" y="0" width="10" height="${H}" fill="transparent"></rect>${segs}</g>`;
    }).join("");
    const picked = list.find((r) => r.p === this._enSel);
    const info = up + (picked
      ? `Viser <b>${esc(label(picked))}${view.year ? ` ${view.year}` : ""}</b> <span class="muted">· tryk igen for hele ${view.year ? "året" : "perioden"}</span>`
      : view.year
        ? `<b>${view.year}</b> <span class="muted">· tryk på en måned</span>`
        : parts.map((pt) => `<span class="lg-dot" style="background:${pt.color}"></span>${esc(pt.name)}`).join(" ")
          + ` <span class="muted">· ${tab === "total" ? "tryk på et år for at se månederne" : "tryk på en søjle"}</span>`);
    const ticks = list.map((r, i) => { const t = tick(r, i); return t ? `<span style="left:${((off + i * 10 + 5) / W) * 100}%">${t}</span>` : ""; }).join("");
    return `
      <div class="schart">
        <div class="strip-info">${info}</div>
        <svg viewBox="0 0 ${W} ${H}" preserveAspectRatio="none" role="img" aria-label="Husets forbrug pr. ${tab === "today" ? "time" : tab === "total" ? "år" : tab === "year" ? "måned" : "dag"}">${bars}</svg>
        <div class="ticks c">${ticks}</div>
      </div>`;
  }

  _css() {
    return super._css().replace("</style>", `
      .en { padding: 0 16px 10px; }
      .en-head { display: flex; align-items: center; justify-content: space-between; flex-wrap: wrap; gap: 6px 12px; }
      .en-title { display: flex; align-items: center; gap: 8px; margin-top: 10px; font-size: 15px; font-weight: 600; }
      .en-logo { width: 30px; height: 30px; object-fit: contain; }
      .en-title ha-icon { --mdc-icon-size: 20px; color: var(--secondary-text-color); }
      .en-big { display: flex; align-items: baseline; flex-wrap: wrap; gap: 0 6px; margin-top: 12px; }
      .en-big .value { font-size: 34px; font-weight: 700; line-height: 1.1; font-variant-numeric: tabular-nums; }
      .en-big .unit { font-size: 15px; color: var(--secondary-text-color); }
      .en-big .big-lbl { flex-basis: 100%; font-size: 13px; color: var(--secondary-text-color); }
      .en .schart svg { height: 96px; }
      .en-list { display: grid; margin-top: 12px; }
      .en-row { display: grid; grid-template-columns: 32px minmax(0, 1fr) auto auto; align-items: center; gap: 0 10px; padding: 8px 0;
                border-top: 1px solid var(--sh-line); }
      .en-gtitle + .en-row { border-top: 0; }
      .en-group + .en-group { margin-top: 14px; }
      .en-group.en-net { border-bottom: 2px solid var(--divider-color, rgba(127,127,127,.35)); padding-bottom: 4px; }
      .en-gtitle { font-size: 12px; font-weight: 600; letter-spacing: .04em; text-transform: uppercase; color: var(--secondary-text-color); padding: 4px 0 2px; }
      .en-row.total { border-top: 2px solid var(--secondary-text-color); font-weight: 600; }
      .en-ic { display: grid; place-items: center; width: 32px; height: 32px; border-radius: 9px; color: var(--c);
               background: color-mix(in srgb, var(--c) 16%, transparent); }
      .en-ic ha-icon { --mdc-icon-size: 18px; }
      .en-name { min-width: 0; font-size: 14px; }
      .en-name small { display: block; font-size: 12px; font-weight: 400; color: var(--secondary-text-color); line-height: 1.35; }
      .en-kwh, .en-kr { text-align: right; font-size: 14px; font-variant-numeric: tabular-nums; white-space: nowrap; }
      .en-kwh { color: var(--secondary-text-color); }
      .en-kr { min-width: 64px; font-weight: 600; }
      .en-row.plus .en-kr { color: ${COLORS.cheap}; }
      .en-row.fold { cursor: pointer; }
      .en-chev { --mdc-icon-size: 16px; margin-left: 4px; vertical-align: -3px; color: var(--secondary-text-color); transition: transform .15s; }
      .en-chev.up { transform: rotate(180deg); }
      .en-row.sub { border-top-style: dashed; }
      .en-row.sub .en-ic { width: 26px; height: 26px; border-radius: 8px; margin-left: 6px; }
      .en-row.sub .en-ic ha-icon { --mdc-icon-size: 15px; }
      .en-row.sub .en-name { font-size: 13px; }
      .en-row.sub .en-kr { font-weight: 500; }
      .en-kr small { display: block; font-size: 11px; font-weight: 400; color: var(--secondary-text-color); }
      .en-empty { padding: 16px 0; color: var(--secondary-text-color); font-size: 14px; }
      .en-empty.small { padding: 18px 0 8px; font-size: 13px; }
      .en-up { display: inline-flex; align-items: center; gap: 2px; margin-right: 8px; padding: 2px 10px 2px 4px; border-radius: 999px;
               background: var(--sh-track); color: var(--primary-text-color); font-size: 12px; font-weight: 600; vertical-align: middle; }
      .en-up ha-icon { --mdc-icon-size: 16px; }
      .en-foot { margin-top: 8px; font-size: 11px; color: var(--secondary-text-color); }
      @container (min-width: 760px) {
        .en-body { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.1fr); gap: 28px; align-items: start; }
        .en-list { margin-top: 14px; }
      }
    </style>`);
  }
}

if (!customElements.get("smarthus-card")) {
  customElements.define("smarthus-card", SmartHusCard);
  window.customCards = window.customCards || [];
  window.customCards.push({
    type: "smarthus-card",
    name: "SmartHus",
    description: "Elpris, plan, besparelser og styring af batteri, elbil, varmt vand og varme.",
    preview: false,
    documentationURL: "https://github.com/SmartHus-DK/Smarthus.dk",
  });
  customElements.define("smarthus-ev-card", SmartHusEvCard);
  window.customCards.push({
    type: "smarthus-ev-card",
    name: "SmartHus Elbil",
    description: "Kompakt kort til én elbil: batteriniveau, klar-tid, billigste timer og 'Lad nu' – fx til en vægskærm i garagen.",
    preview: false,
    documentationURL: "https://github.com/SmartHus-DK/Smarthus.dk",
  });
  customElements.define("smarthus-plan-card", SmartHusPlanCard);
  window.customCards.push({
    type: "smarthus-plan-card",
    name: "SmartHus Plan",
    description: "Elpris nu, sol, strøm til/fra nettet, hvad der kører lige nu og prisgrafen med planen – kompakt.",
    preview: false,
    documentationURL: "https://github.com/SmartHus-DK/Smarthus.dk",
  });
  customElements.define("smarthus-energy-card", SmartHusEnergyCard);
  window.customCards.push({
    type: "smarthus-energy-card",
    name: "SmartHus Energi",
    description: "Forbrug, køb og salg i kWh og kr for solceller, batteri, varmepumper og resten af huset – i dag, uge, måned og i alt.",
    preview: false,
    documentationURL: "https://github.com/SmartHus-DK/Smarthus.dk",
  });
  console.info(`%c SMARTHUS-CARD %c v${SMARTHUS_CARD_VERSION} `, "background:#3FA88F;color:#fff;border-radius:3px 0 0 3px", "background:#333;color:#fff;border-radius:0 3px 3px 0");
}
