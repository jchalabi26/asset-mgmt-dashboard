// Comparison page: several countries on one chart, with toggle buttons above each chart. Same layout as the country
// pages: nominal and real curves side by side, then nominal, real and breakeven histories. Real yields and breakevens
// exist for the US and UK only, so those charts offer just those two countries.
//   Curve charts:   switch countries on and off, and the current and 1-year-ago curves. Each country uses its own
//                   latest date (and the same date a year earlier).
//   History charts: switch countries on and off, and pick one maturity at a time (all lines solid; color = country).
//                   The breakeven chart can also show US core PCE inflation and has a dashed 2% target line.
// A country without the picked maturity simply draws no line, and a note at the top right of the chart says which.
// Reuses countries.js (COUNTRIES), yield-curve.js (parseCsv, average, draw, wireRefit) and curve-snapshot.js
// (historyTable, curveFrom).

// Maturities offered on each history chart (one shown at a time). Real and breakeven: everything the US or UK
// charts on its country page.
const NOM_MATURITIES = ["1Y", "2Y", "3Y", "5Y", "7Y", "10Y", "20Y", "30Y"];
const REAL_MATURITIES = ["5Y", "7Y", "10Y", "20Y", "25Y"];
const BE_MATURITIES = ["5Y", "10Y", "20Y", "25Y"];
// Standard maturities for the curve chart's x-axis, in order (evenly spaced, like the country pages). Each country is
// plotted at every one of these it publishes; Japan's 4, 6, 8 and 9-year points are left out here (they appear on
// Japan's own page), so the axis stays uncrowded.
const CURVE_AXIS = ["3M", "6M", "1Y", "2Y", "3Y", "5Y", "7Y", "10Y", "15Y", "20Y", "25Y", "30Y", "40Y"];
const DEFAULT_COUNTRIES = ["us", "uk"], DEFAULT_MATURITY = "10Y";

const COUNTRY_IDS = Object.keys(COUNTRIES);
const REAL_IDS = COUNTRY_IDS.filter((c) => COUNTRIES[c].realCsv); // US and UK
const sentenceName = (id) => (COUNTRIES[id].name.startsWith("United") ? "the " : "") + COUNTRIES[id].name;
const orList = (xs) => (xs.length < 2 ? xs.join("") : `${xs.slice(0, -1).join(", ")} or ${xs[xs.length - 1]}`);
const colorOf = (c) => (darkQuery.matches ? COUNTRY_COLORS[c].dark : COUNTRY_COLORS[c].light);
const axisLabel = (k) => k.replace(/(\d+)M$/, "$1 Mo").replace(/(\d+)Y$/, "$1 Yr");

// Each data file is downloaded once per visit, however many charts use it.
const texts = new Map();
const getText = (url) => {
  if (!texts.has(url)) texts.set(url, fetch(url).then((r) => { if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.text(); }));
  return texts.get(url);
};


// ---- Shareable link: each chart's toggles live in the address, written as they change, so a link reopens the same
// view. Each chart has a short key (e.g. "nh" for the nominal history): <key> = countries on, <key>s = curves shown,
// <key>m = maturity, <key>p = core PCE (0 = off). Example: ?nh=us,jp&nhm=30Y. Missing or unknown values use defaults.
const params = new URLSearchParams(location.search);
const listParam = (name, valid, def) =>
  (params.has(name) ? params.get(name).split(",").filter((v) => valid.includes(v)) : def);
const oneParam = (name, valid, def) => (valid.includes(params.get(name)) ? params.get(name) : def);
function saveParam(name, value) {
  params.set(name, value);
  history.replaceState(null, "", "?" + params.toString().replace(/%2C/g, ","));
}
const inOrder = (ids, on) => ids.filter((c) => on.has(c)).join(",");

// ---- "Match top chart": every chart but the top-left one and the real curve beside it (the nominal curve, the only top chart with all seven
// countries) has a button that copies the top chart's countries, as far as that chart has them (real and breakeven
// charts: US and UK only). A one-time copy: later changes to the top chart don't carry over. topChart.on is the top
// chart's set of countries; listeners redraw the other charts' buttons when it changes, so "Match top chart" looks
// pressed only while that chart matches.
const topChart = { on: new Set(DEFAULT_COUNTRIES), listeners: [] };
const topChanged = () => topChart.listeners.forEach((f) => f());
const matchesTop = (ids, on) => ids.every((c) => on.has(c) === topChart.on.has(c));
// Copy the top chart's countries (those in ids) into on.
function copyTop(ids, on) {
  on.clear();
  ids.filter((c) => topChart.on.has(c)).forEach((c) => on.add(c));
}

// Country toggle buttons (shared by all charts): one per country, pressed while it's on, then "Match top chart"
// on every chart but the top one.
const countryButtons = (ids, on, matchTop = false) => ids.map((c) =>
  `<button type="button" data-country="${c}" aria-pressed="${on.has(c)}">` +
  `<span class="sw" style="background:${colorOf(c)}"></span>${COUNTRIES[c].name}</button>`).join("") +
  (matchTop ? `<button type="button" class="match" data-action="match-top" aria-pressed="${matchesTop(ids, on)}">Match top chart</button>` : "");

// ---- Curve chart: yield by maturity for each country switched on, current (solid) and/or 1 year ago (dotted).
// real: the real-yield curve (realCsv, curves.real) instead of the nominal one. isTop: this is the top chart, whose
// countries the others can copy; otherwise the chart gets a "Match top chart" button unless matchTop is false
// (the real curve, which sits right beside the top chart).
async function curveChart({ key, id, countriesEl, showEl, footEl, ids, real = false, isTop = false, matchTop = !isTop }) {
  const snaps = {};
  await Promise.all(ids.map(async (c) => {
    const keys = COUNTRIES[c].curves[real ? "real" : "nominal"].filter((k) => CURVE_AXIS.includes(k));
    const t = historyTable(await getText(COUNTRIES[c][real ? "realCsv" : "nominalCsv"]));
    const latest = t.rows[t.rows.length - 1][0];
    const yearAgo = String(Number(latest.slice(0, 4)) - 1) + latest.slice(4);
    snaps[c] = { keys, ...curveFrom(t, keys, latest, yearAgo) };
  }));
  const SHOW = [["current", "Current"], ["yearAgo", "One year ago"]];
  const countriesOn = new Set(listParam(key, ids, DEFAULT_COUNTRIES));
  const showOn = new Set(listParam(key + "s", SHOW.map(([k]) => k), ["current"]));
  const drawCountries = () => (document.getElementById(countriesEl).innerHTML = countryButtons(ids, countriesOn, matchTop));
  if (isTop) { topChart.on = countriesOn; topChanged(); } else if (matchTop) topChart.listeners.push(drawCountries);

  function render() {
    const ink = css("--ink"), ink2 = css("--ink-2"), grid = css("--grid"), card = css("--card");
    const on = ids.filter((c) => countriesOn.has(c));
    const traces = on.flatMap((c) => SHOW.filter(([k]) => showOn.has(k)).map(([k, label]) => {
      const s = snaps[c], date = k === "current" ? s.currentDate : s.yearAgoDate;
      return {
        x: s.keys.map(axisLabel), y: s[k], name: `${CODES[c]} ${k === "current" ? "" : "one year ago "}(${date})`,
        type: "scatter", mode: "lines+markers", connectgaps: true,
        line: { color: colorOf(c), width: k === "current" ? 2.5 : 2, ...(k === "current" ? {} : { dash: "dot" }) },
        marker: { size: k === "current" ? 6 : 5, color: colorOf(c) },
        hovertemplate: `%{y:.2f}%<extra>${CODES[c]} ${label.toLowerCase()} (${usDate(date)})</extra>`,
      };
    }));
    // Y-axis fits the lines on screen, with a small margin.
    const axis = curveAxis(traces.flatMap((t) => t.y)); // same tick rule as the country pages (curve-snapshot.js)
    // X-axis: only the maturities some shown country has, in maturity order.
    const used = CURVE_AXIS.filter((k) => on.some((c) => snaps[c].keys.includes(k))).map(axisLabel);
    const layout = {
      height: Number(document.getElementById(id).dataset.height) || 380,
      paper_bgcolor: card, plot_bgcolor: card, font: { color: ink2, family: css("--sans") },
      margin: { l: 48, r: 16, t: 8, b: 40 }, showlegend: false, hovermode: "x unified",
      xaxis: { type: "category", categoryorder: "array", categoryarray: used, showgrid: false, linecolor: grid },
      yaxis: { range: axis.range, tick0: 0, dtick: axis.dtick, fixedrange: true, gridcolor: grid, zerolinecolor: ink2, zerolinewidth: 1, ticksuffix: "%" },
      hoverlabel: { bgcolor: card, font: { color: ink } },
    };
    Plotly.react(id, traces, layout, { responsive: true, displaylogo: false,
      modeBarButtonsToRemove: ["zoom2d", "pan2d", "autoScale2d", "resetScale2d", "select2d", "lasso2d"] });

    drawCountries();
    document.getElementById(showEl).innerHTML = SHOW.map(([k, label]) =>
      `<button type="button" data-show="${k}" aria-pressed="${showOn.has(k)}"><svg class="dash-sw" width="22" height="6" aria-hidden="true">` +
      `<line x1="0" y1="3" x2="22" y2="3" stroke="currentColor" stroke-width="2"${k === "current" ? "" : ' stroke-dasharray="2 3"'}/></svg>${label}</button>`).join("");
  }

  document.getElementById(countriesEl).addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    if (btn.dataset.action === "match-top") copyTop(ids, countriesOn);
    else if (btn.dataset.country) {
      const c = btn.dataset.country;
      countriesOn.has(c) ? countriesOn.delete(c) : countriesOn.add(c);
    } else return;
    saveParam(key, inOrder(ids, countriesOn));
    render();
    if (isTop) topChanged();
  });
  document.getElementById(showEl).addEventListener("click", (e) => {
    const k = e.target.closest("button")?.dataset.show;
    if (!k) return;
    showOn.has(k) ? showOn.delete(k) : showOn.add(k);
    saveParam(key + "s", SHOW.map(([k]) => k).filter((k) => showOn.has(k)).join(","));
    render();
  });
  render();
  return { redraw: render };
}

// ---- History data: each country's table, merged into one on the union of their dates.
// Columns are "<country>:<maturity>" (e.g. "uk:10Y"); a country's cells are empty on dates it has no data.
// kind: "nominal", "real", or "breakeven" (nominal minus real at the same maturity, as on the country pages).
async function countryTable(c, kind, maturities) {
  const nom = parseCsv(await getText(COUNTRIES[c].nominalCsv));
  if (kind === "nominal") return nom;
  const real = parseCsv(await getText(COUNTRIES[c].realCsv));
  return kind === "real" ? real : breakevenTable(nom, real, maturities.filter((m) => nom[m] && real[m]));
}
async function loadMerged(ids, kind, maturities) {
  const tables = await Promise.all(ids.map((c) => countryTable(c, kind, maturities)));
  const dates = [...new Set(tables.flatMap((t) => t.date))].sort();
  const merged = { date: dates }, has = {};
  tables.forEach((t, n) => {
    const id = ids[n], row = new Map(t.date.map((d, i) => [d, i]));
    has[id] = new Set();
    maturities.forEach((m) => {
      if (!t[m] || !t[m].some((v) => v !== null)) return; // this country has no such maturity
      has[id].add(m);
      merged[`${id}:${m}`] = dates.map((d) => (row.has(d) ? t[m][row.get(d)] : null));
    });
  });
  return { merged, has };
}

// ---- History chart: countries on and off, one maturity at a time.
// pce: add a US core PCE line (year over year) with its own toggle in showEl. refLine: dashed reference line.
function historyChart({ key, id, countriesEl, maturitiesEl, showEl, ids, maturities, merged, has, pce, refLine }) {
  if (pce) addPce(merged, pce);
  const p = {
    id, table: merged, refLine, fitView: true, fitVisible: true, tightZoom: true, margin: { l: 48, r: 128, t: 8, b: 40 },
    series: [...ids.flatMap((c) => maturities.filter((m) => has[c].has(m)).map((m) => ({
      key: `${c}:${m}`, name: `${CODES[c]} ${m}`, label: `${CODES[c]} ${m}`, country: c, maturity: m, ...COUNTRY_COLORS[c],
    }))), ...(pce ? [{ key: "PCE", name: "U.S. core PCE", label: "PCE", ...C.PCE }] : [])],
    yRange: [0, 6], // used only when nothing is switched on
  };
  p.avg = average(merged, PERIOD[FREQ]);
  const countriesOn = new Set(listParam(key, ids, DEFAULT_COUNTRIES));
  let maturity = oneParam(key + "m", maturities, DEFAULT_MATURITY), pceOn = Boolean(pce) && params.get(key + "p") !== "0";

  // Date axis: from the earliest data among the lines switched on to the latest date of any country.
  const setXRange = () => {
    const shown = p.series.filter((s) => p.visible.has(s.key));
    const first = merged.date.find((d, i) => shown.some((s) => merged[s.key][i] !== null));
    p.xRange = [first || merged.date[0], merged.date[merged.date.length - 1]];
  };
  // The note sits just above the chart, right-aligned, with its space always reserved so the chart doesn't jump.
  const noteEl = document.createElement("p");
  noteEl.className = "missing-note";
  document.getElementById(id).before(noteEl);
  const update = () => {
    const el = document.getElementById(id), old = p.xRange;
    p.visible = new Set(p.series.filter((s) => (s.key === "PCE" ? pceOn : countriesOn.has(s.country) && s.maturity === maturity))
      .map((s) => s.key));
    setXRange();
    // Unless the user has zoomed in, follow the new date span (draw keeps whatever range is on screen).
    const cur = el.layout && el.layout.xaxis && el.layout.xaxis.range;
    if (cur && old && String(cur[0]).slice(0, 10) === old[0] && String(cur[1]).slice(0, 10) === old[1]) el.layout.xaxis.range = null;
    draw(p);
    drawToggles();
    // Standing note at the top right of the chart: which selected countries have no line at this maturity.
    const missing = ids.filter((c) => countriesOn.has(c) && !has[c].has(maturity)).map(sentenceName);
    noteEl.textContent = missing.length ? `No ${maturity.replace("Y", "-year")} yield for ${orList(missing)}.` : "";
  };

  function drawToggles() {
    document.getElementById(countriesEl).innerHTML = countryButtons(ids, countriesOn, true);
    document.getElementById(maturitiesEl).innerHTML = maturities.map((m) =>
      `<button type="button" data-maturity="${m}" aria-pressed="${m === maturity}">${m.replace("Y", "-year")}</button>`).join("");
    if (pce) document.getElementById(showEl).innerHTML = `<button type="button" data-pce="1" aria-pressed="${pceOn}">` +
      `<span class="sw" style="background:${darkQuery.matches ? C.PCE.dark : C.PCE.light}"></span>U.S. core PCE inflation</button>`;
  }
  if (pce) document.getElementById(showEl).addEventListener("click", (e) => {
    if (!e.target.closest("button")) return;
    pceOn = !pceOn;
    saveParam(key + "p", pceOn ? "1" : "0");
    update();
  });

  // A selected country without the picked maturity draws no line; the note above the chart says so (see update).
  document.getElementById(countriesEl).addEventListener("click", (e) => {
    const btn = e.target.closest("button");
    if (!btn) return;
    if (btn.dataset.action === "match-top") {
      copyTop(ids, countriesOn);
    } else if (btn.dataset.country) {
      const c = btn.dataset.country;
      if (countriesOn.has(c)) countriesOn.delete(c); else countriesOn.add(c);
    } else return;
    saveParam(key, inOrder(ids, countriesOn));
    update();
  });
  document.getElementById(maturitiesEl).addEventListener("click", (e) => {
    const m = e.target.closest("button")?.dataset.maturity;
    if (!m || m === maturity) return;
    maturity = m;
    saveParam(key + "m", m);
    update();
  });

  update();
  topChart.listeners.push(drawToggles);
  wireRefit(p, false); // zoom re-fits the y-axis; double-click goes back to the full date span
  return { redraw: () => { draw(p); drawToggles(); } };
}

// ---- Page setup: each chart loads on its own, so one failed file doesn't blank the others.
const charts = [];
const fail = (footEl) => (e) => { document.getElementById(footEl).textContent = "Could not load data: " + e.message; };
const CURVES = [
  { key: "nc", id: "nom-curve-chart", countriesEl: "nom-curve-countries", showEl: "nom-curve-show", footEl: "nom-curve-foot", ids: COUNTRY_IDS, isTop: true },
  { key: "rc", id: "real-curve-chart", countriesEl: "real-curve-countries", showEl: "real-curve-show", footEl: "real-curve-foot", ids: REAL_IDS, real: true, matchTop: false },
];
CURVES.forEach((cfg) => curveChart(cfg).then((c) => charts.push(c)).catch(fail(cfg.footEl)));

const HISTORIES = [
  { key: "nh", kind: "nominal", id: "nom-chart", countriesEl: "nom-countries", maturitiesEl: "nom-maturities", footEl: "nom-foot",
    ids: COUNTRY_IDS, maturities: NOM_MATURITIES,
    foot: "Note: yields are represented as monthly averages. The value at the end of each line is the latest reading." },
  { key: "rh", kind: "real", id: "real-chart", countriesEl: "real-countries", maturitiesEl: "real-maturities", footEl: "real-foot",
    ids: REAL_IDS, maturities: REAL_MATURITIES,
    foot: "Note: real yields are represented as monthly averages. U.S. real yields are on TIPS (CPI-linked); UK real " +
      "yields are on index-linked gilts (RPI-linked). The value at the end of each line is the latest reading." },
  { key: "be", kind: "breakeven", id: "be-chart", countriesEl: "be-countries", maturitiesEl: "be-maturities", showEl: "be-show",
    footEl: "be-foot", ids: REAL_IDS, maturities: BE_MATURITIES, withPce: true,
    refLine: { y: 2, label: "2% target", lift: 0.13 },
    foot: "Note: breakevens are represented as monthly averages. Breakeven inflation is represented by nominal yields " +
      "minus real yields (TIPS for the U.S., index-linked gilts for the UK) at the same maturity. UK breakevens are " +
      "RPI-based, so they run about 1 point above CPI-based ones. The black line is U.S. core PCE inflation (excluding " +
      "food and energy), year over year. The value at the end of each line is the latest reading." },
];
HISTORIES.forEach((cfg) => Promise.all([loadMerged(cfg.ids, cfg.kind, cfg.maturities),
  cfg.withPce ? getText("../data/pce.csv").then(parseCsv) : null])
  .then(([{ merged, has }, pce]) => {
    charts.push(historyChart({ ...cfg, merged, has, pce }));
    document.getElementById(cfg.footEl).textContent = cfg.foot;
  }).catch(fail(cfg.footEl)));
darkQuery.addEventListener("change", () => charts.forEach((c) => c.redraw()));
