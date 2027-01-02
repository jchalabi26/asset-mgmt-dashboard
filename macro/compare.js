// Macro comparison page: nominal GDP growth, real GDP growth and inflation, several countries per chart, each chart
// with its own country toggles (color = country, as on the yield comparison page). The two GDP charts share one
// date axis, zoom together and show the hover line on both; the inflation chart is on its own. Japan's 1947-49
// inflation is drawn as a dotted break to a labeled peak (as on its country page) while Japan is switched on.
// Reuses countries.js (COUNTRIES, CODES, COUNTRY_COLORS, the country picker), yield-curve.js (parseCsv, average,
// draw, linkZoom, wireRefit) and macro.js (MACRO, addBreak, linkHoverAll, getCsv).

const COUNTRY_IDS = Object.keys(COUNTRIES);
const DEFAULT_COUNTRIES = ["us", "uk"];
const colorOf = (c) => (darkQuery.matches ? COUNTRY_COLORS[c].dark : COUNTRY_COLORS[c].light);

// ---- Shareable link: each chart's countries live in the address (?nom=us,jp&infl=us,uk,jp), written as they change.
const params = new URLSearchParams(location.search);
const listParam = (name, def) =>
  (params.has(name) ? params.get(name).split(",").filter((v) => COUNTRY_IDS.includes(v)) : def);
function saveParam(name, value) {
  params.set(name, value);
  history.replaceState(null, "", "?" + params.toString().replace(/%2C/g, ","));
}

// ---- Data: one column per country ("us", "uk", ...) on the union of all countries' dates.
function merge(tables, col) {
  const dates = [...new Set(COUNTRY_IDS.flatMap((c) => tables[c].date))].sort();
  const out = { date: dates };
  COUNTRY_IDS.forEach((c) => {
    const t = tables[c], row = new Map(t.date.map((d, i) => [d, i]));
    out[c] = dates.map((d) => (row.has(d) ? t[col][row.get(d)] : null));
  });
  return out;
}

// ---- One chart with its row of country toggles. group: charts sharing a date axis (the two GDP charts).
// top: the chart at the top of the page; when given, a "Match top chart" button copies its countries onto this one
// (a one-time copy: later changes to the top chart don't carry over). followers: charts to refresh when this one's
// countries change, so their "Match top chart" button shows pressed only while they match.
function compareChart({ key, id, countriesEl, table, hoverformat, top = null }) {
  const p = {
    id, table, hoverformat, fitView: true, fitVisible: true, maxTicks: 6, margin: { l: 48, r: 104, t: 8, b: 40 },
    series: COUNTRY_IDS.map((c) => ({ key: c, name: CODES[c], label: CODES[c], country: c, ...COUNTRY_COLORS[c] })),
    yRange: [0, 6], // used only when nothing is switched on
  };
  p.avg = average(table, PERIOD[FREQ]);
  p.countriesOn = new Set(listParam(key, DEFAULT_COUNTRIES));
  p.visible = new Set(p.countriesOn);
  p.group = [p];
  p.followers = [];
  const matchesTop = () => COUNTRY_IDS.every((c) => p.countriesOn.has(c) === top.countriesOn.has(c));
  p.drawToggles = () => {
    document.getElementById(countriesEl).innerHTML = COUNTRY_IDS.map((c) =>
      `<button type="button" data-country="${c}" aria-pressed="${p.countriesOn.has(c)}">` +
      `<span class="sw" style="background:${colorOf(c)}"></span>${COUNTRIES[c].name}</button>`).join("") +
      (top ? `<button type="button" class="match" data-action="match-top" aria-pressed="${matchesTop()}">Match top chart</button>` : "");
  };
  document.getElementById(countriesEl).addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    if (btn.dataset.action === "match-top") p.countriesOn = new Set(top.countriesOn);
    else if (btn.dataset.country) {
      const c = btn.dataset.country;
      p.countriesOn.has(c) ? p.countriesOn.delete(c) : p.countriesOn.add(c);
    } else return;
    p.visible = new Set(p.countriesOn);
    saveParam(key, COUNTRY_IDS.filter((x) => p.countriesOn.has(x)).join(","));
    update(p.group);
    p.followers.forEach((f) => f.drawToggles());
  });
  return p;
}

// Date axis for each chart of a group: from the earliest data among its own lines switched on to the latest date
// of any country. Charts not zoomed in follow the new span; zoomed charts keep their zoom. (The two GDP charts zoom
// together, but at full view each fits its own countries.)
const dataSpan = (p) => {
  const shown = p.series.filter((s) => p.visible.has(s.key));
  const first = p.table.date.find((d, i) => shown.some((s) => p.table[s.key][i] !== null));
  return [first || p.table.date[0], p.table.date[p.table.date.length - 1]];
};
function update(group) {
  group.forEach((p) => {
    const el = document.getElementById(p.id), old = p.xRange;
    const cur = el.layout && el.layout.xaxis && el.layout.xaxis.range;
    if (cur && old && String(cur[0]).slice(0, 10) === old[0] && String(cur[1]).slice(0, 10) === old[1]) el.layout.xaxis.range = null;
    p.xRange = dataSpan(p);
  });
  group.forEach((p) => { draw(p); p.drawToggles(); });
}

// ---- Page setup.
Promise.all(COUNTRY_IDS.map((c) => Promise.all([getCsv(`../data/${c}/gdp.csv`), getCsv(`../data/${c}/inflation.csv`)])))
.then((loaded) => {
  const gdp = {}, infl = {};
  COUNTRY_IDS.forEach((c, i) => ([gdp[c], infl[c]] = loaded[i]));
  const nom = compareChart({ key: "nom", id: "nom-chart", countriesEl: "nom-countries", table: merge(gdp, "nominal_yoy"), hoverformat: QUARTER });
  const real = compareChart({ key: "real", id: "real-chart", countriesEl: "real-countries", table: merge(gdp, "real_yoy"), hoverformat: QUARTER, top: nom });
  const inf = compareChart({ key: "infl", id: "infl-chart", countriesEl: "infl-countries", table: merge(infl, "yoy"), top: nom });
  nom.followers = [real, inf];
  Object.entries(MACRO).forEach(([c, m]) => { if (m.breakAbove) addBreak(inf, m.breakAbove, c); });
  nom.group = real.group = [nom, real];

  document.getElementById("nom-foot").textContent = "Note: nominal GDP growth is represented as year-over-year " +
    "percentage change. China's figures aren't seasonally adjusted.";
  document.getElementById("real-foot").textContent = "Note: real (inflation-adjusted) GDP growth is represented as " +
    "year-over-year percentage change. China's figures aren't seasonally adjusted.";
  document.getElementById("infl-foot").textContent = "Note: inflation is represented as year-over-year percentage change " +
    "in each country's main inflation measure: full PCE prices for the U.S., the national consumer " +
    "price index elsewhere. Australia's figures are published quarterly; the other countries' are monthly.";

  update([nom, real]);
  update([inf]);
  linkZoom(nom, [real]); linkZoom(real, [nom]);
  [nom, real].forEach((p) => wireRefit(p, true));
  wireRefit(inf, false);
  linkHoverAll([nom, real]);
  darkQuery.addEventListener("change", () => [nom, real, inf].forEach((p) => { draw(p); p.drawToggles(); }));
}).catch((e) => {
  document.getElementById("nom-foot").textContent = "Could not load data: " + e.message;
});
