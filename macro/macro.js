// Macro data page: nominal GDP growth, real GDP growth and inflation for the country in the address (?country=uk;
// US by default), on three stacked charts. The two GDP charts share one date axis and zoom together; the inflation
// chart has its own date axis (its history often starts decades before GDP's), zooms on its own, and has its own
// hover. Hovering either GDP chart shows the hover line on both. Same chart style as the yield page: reuses
// countries.js (COUNTRIES, COUNTRY_ID, the country picker) and
// yield-curve.js (parseCsv, average, draw, linkZoom, wireRefit, recessionPeriods).
// Data: data/<country>/gdp.csv (quarterly, year-over-year growth) and inflation.csv (monthly, or quarterly for
// Australia), both written by scripts/fetch_macro.py.

// Per-country text and settings.
//   inflName   the inflation measure (each central bank's target measure; national CPI for Germany and France)
//   target     dashed target line { y, label }, or band { band: [lo, hi], label } (Australia's 2-3% range);
//              since: the line starts on that date (the ECB's, from its 1999 start) and is labeled where it starts
//   breakAbove inflation above this is drawn as a dotted break to a labeled peak instead of stretching the axis
//   notes      extra footnote text per chart; sources: footer line
const BIS = "Bank for International Settlements (BIS), long CPI series";
const MACRO = {
  us: {
    adjective: "U.S.", inflName: "PCE inflation", inflTitle: "U.S. PCE Inflation",
    target: { y: 2, label: "Fed 2% target" }, recessions: true, indicators: true,
    notes: {
      nom: "",
      real: "",
      infl: "This is the full (headline) PCE price index, not core PCE.",
    },
    sources: "Sources: Federal Reserve Bank of St. Louis (FRED): GDP, GDPC1 and PCEPI (Bureau of Economic Analysis); NBER recession indicator USREC; indicators: GS10, TB3MS, SPASTT01USM661N (OECD), HOUST (Census Bureau), USALOLITOAASTSAM (OECD), UNRATE (BLS).",
  },
  au: {
    adjective: "Australian", inflName: "CPI inflation", inflTitle: "CPI Inflation",
    target: { band: [2, 3], label: "RBA 2–3% target" }, quarterly: true,
    notes: {
      nom: "",
      real: "",
      infl: "CPI as measured by the Australian Bureau of Statistics.",
    },
    sources: "Sources: Reserve Bank of Australia, statistical tables H1 (GDP) and G1 (consumer price inflation), from the Australian Bureau of Statistics.",
  },
  cn: {
    adjective: "Chinese", inflName: "CPI inflation", inflTitle: "CPI Inflation",
    target: null,
    notes: {
      nom: "China's figures aren't seasonally adjusted.",
      real: "China's figures aren't seasonally adjusted.",
      infl: "CPI as measured by China's National Bureau of Statistics. China's government sets an annual inflation goal rather than a fixed central bank target, so no target line is drawn.",
    },
    sources: `Sources: OECD quarterly national accounts (from China's National Bureau of Statistics); ${BIS}.`,
  },
  fr: {
    adjective: "French", inflName: "CPI inflation", inflTitle: "CPI Inflation",
    target: { y: 2, label: "ECB 2% target", since: "1999-01-01" },
    notes: {
      nom: "",
      real: "",
      infl: "CPI as measured by INSEE, France's national statistics office. The ECB's 2% target applies to euro-area HICP, a slightly different measure, so the line is a guide.",
    },
    sources: `Sources: INSEE, quarterly national accounts and consumer price index; ${BIS} (before 1997).`,
  },
  ge: {
    adjective: "German", inflName: "CPI inflation", inflTitle: "CPI Inflation",
    target: { y: 2, label: "ECB 2% target", since: "1999-01-01" },
    notes: {
      nom: "",
      real: "Figures before 1991 cover West Germany only.",
      infl: "CPI as measured by the Federal Statistical Office (Destatis). Figures before 1991 cover West Germany only. The ECB's 2% target applies to euro-area HICP, a slightly different measure, so the line is a guide.",
    },
    sources: "Sources: Deutsche Bundesbank time series database (national accounts and consumer prices, from the Federal Statistical Office, Destatis).",
  },
  jp: {
    adjective: "Japanese", inflName: "CPI inflation", inflTitle: "CPI Inflation",
    target: { y: 2, label: "BoJ 2% target" }, breakAbove: 30,
    notes: {
      nom: "",
      real: "",
      infl: "CPI as measured by the Statistics Bureau of Japan.",
    },
    sources: `Sources: Cabinet Office (ESRI), quarterly GDP estimates; Statistics Bureau of Japan, consumer price index; ${BIS} (before 2021).`,
  },
  uk: {
    adjective: "UK", inflName: "CPI inflation", inflTitle: "CPI Inflation",
    target: { y: 2, label: "BoE 2% target" },
    notes: {
      nom: "",
      real: "",
      infl: "CPI as measured by the Office for National Statistics (ONS).",
    },
    sources: "Sources: Office for National Statistics (ONS): GDP series YBHA and ABMI, CPI annual rate D7G7.",
  },
};
const M = MACRO[COUNTRY_ID];

// One line per chart, in the page accent color (a single line needs no legend; the chart title names it).
const ACCENT = { light: "#2a78d6", dark: "#3987e5" };
const QUARTER = "Q%q %Y";
const monthLabel = (d) => new Date(d + "T00:00:00Z").toLocaleString("en-US", { month: "short", year: "numeric", timeZone: "UTC" });
const capFirstWord = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const firstYear = (t, k) => t.date.find((d, i) => t[k][i] !== null).slice(0, 4);

// A single-line panel for draw(), from one column of a table.
function panel(id, table, key, name, opts = {}) {
  const p = {
    id, table, fitView: true, xRange: null,
    series: [{ key, name, label: "", ...ACCENT }],
    visible: new Set([key]),
    margin: { l: 48, r: 72, t: 8, b: 40 },
    ...opts,
  };
  p.avg = average(table, PERIOD[FREQ]);
  p.yRange = fullRange(p);
  return p;
}

// Values far off the scale (Japan, 1947-49): take the run above `cap` out of one line (key, default the panel's
// only line) and draw a dotted line up to a labeled peak and back down, with the y-axis kept to the normal range.
// On the comparison page the break shows only while that line is switched on.
function addBreak(p, cap, key = p.series[0].key) {
  const { avg } = p, vals = avg[key], s = p.series.find((x) => x.key === key);
  const runs = [];
  vals.forEach((v, i) => {
    if (v === null || v <= cap) return;
    const last = runs[runs.length - 1];
    if (last && last.end === i - 1) last.end = i; else runs.push({ start: i, end: i });
  });
  if (!runs.length) return;
  runs.forEach((r) => {
    r.peak = r.start;
    for (let i = r.start; i <= r.end; i++) if (vals[i] > vals[r.peak]) r.peak = i;
    r.peakValue = vals[r.peak]; r.peakDate = avg.date[r.peak];
    const before = vals.slice(0, r.start).map((v, i) => [i, v]).filter(([, v]) => v !== null).pop();
    const after = vals.map((v, i) => [i, v]).find(([i, v]) => i > r.end && v !== null);
    r.from = before ? [avg.date[before[0]], before[1]] : [avg.date[r.start], cap]; // no data before: rise from the cap
    r.to = after ? [avg.date[after[0]], after[1]] : [avg.date[r.end], cap];
    for (let i = r.start; i <= r.end; i++) vals[i] = null;
  });
  p.yRange = fullRange({ ...p, table: avg });
  // Axis: the usual fit, raised to leave room for the peak marker when a break is on screen.
  const top = Math.ceil(cap * 1.25);
  const onScreen = (b, win) => p.visible.has(key) && b.to[0] >= win[0] && b.from[0] <= win[1];
  p.yFor = (win) => {
    const r = viewRange(p, win);
    return runs.some((b) => onScreen(b, win)) ? [r[0], Math.max(r[1], top)] : r;
  };
  p.extras = bothExtras(p.extras, (yRange) => {
    if (!p.visible.has(key)) return {};
    const color = darkQuery.matches ? s.dark : s.light, who = p.series.length > 1 ? `${s.label} ` : "";
    const peakY = yRange[1] - (yRange[1] - yRange[0]) * 0.06;
    return {
      traces: runs.map((r) => ({
        x: [r.from[0], r.peakDate, r.to[0]], y: [r.from[1], peakY, r.to[1]], type: "scatter", mode: "lines+markers",
        line: { color, width: 1.5, dash: "dot" }, marker: { size: [0, 7, 0], color }, hoverinfo: "skip", showlegend: false,
      })),
      annotations: runs.map((r) => ({
        x: r.peakDate, y: peakY, xanchor: "left", xshift: 6, yanchor: "middle", showarrow: false,
        text: `${who}<b>${Math.round(r.peakValue)}%</b> peak, ${monthLabel(r.peakDate)}`,
        font: { color: css("--ink-2"), size: 12, family: css("--mono") },
      })),
    };
  });
}

// Inflation target: a dashed line (or, for Australia's 2-3% range, a light shaded band), labeled just inside the
// chart's left edge on a card-colored background so the label stays readable where the line crosses it.
function targetExtras(target) {
  const top = target.band ? target.band[1] : target.y;
  // A target with a start date: the line runs from that date to the right edge, labeled just above where it starts
  // (styled like the other targets' labels).
  if (target.since) return () => ({
    shapes: [{ type: "line", xref: "x", x0: target.since, x1: "2100-01-01", y0: target.y, y1: target.y,
      line: { color: css("--muted"), width: 1, dash: "dash" } }],
    annotations: [{ xref: "x", x: target.since, xanchor: "left", xshift: 4, y: target.y, yanchor: "bottom", yshift: 1,
      showarrow: false, text: target.label, bgcolor: css("--card"), borderpad: 1, font: { color: css("--ink-2"), size: 12 } }],
  });
  return () => ({
    shapes: [target.band
      ? { type: "rect", layer: "below", xref: "paper", x0: 0, x1: 1, y0: target.band[0], y1: target.band[1],
          fillcolor: css("--muted"), opacity: 0.16, line: { width: 0 } }
      : { type: "line", xref: "paper", x0: 0, x1: 1, y0: target.y, y1: target.y,
          line: { color: css("--muted"), width: 1, dash: "dash" } }],
    annotations: [{ xref: "paper", x: 0, xanchor: "left", xshift: 4, y: top, yanchor: "bottom", yshift: 1, showarrow: false,
      text: target.label, bgcolor: css("--card"), borderpad: 1, font: { color: css("--ink-2"), size: 12 } }],
  });
}
// Combine two extras functions (Japan has both a target line and the 1947-49 break).
const bothExtras = (a, b) => (...args) => {
  const x = a ? a(...args) : {}, y = b ? b(...args) : {};
  const out = ["traces", "shapes", "annotations"].reduce((o, k) => ({ ...o, [k]: [...(x[k] || []), ...(y[k] || [])] }), {});
  return { ...out, layout: { ...x.layout, ...y.layout } };
};

// Hovering one chart shows the others' hover boxes for the same time: the latest point on or before the hovered
// date with data on a line that's switched on, within a quarter. Used for the two GDP charts.
function linkHoverAll(panels) {
  panels.forEach((a) => {
    const elA = document.getElementById(a.id);
    elA.on("plotly_hover", (ev) => {
      if (!elA.matches(":hover")) return; // ignore hovers we triggered programmatically
      const x = String(ev.points[0].x).slice(0, 10);
      panels.filter((b) => b !== a).forEach((b) => {
        const elB = document.getElementById(b.id), keys = b.series.filter((s) => b.visible.has(s.key)).map((s) => s.key);
        const has = (i) => keys.some((k) => b.avg[k][i] !== null);
        let i = b.avg.date.length - 1;
        while (i >= 0 && (b.avg.date[i] > x || !has(i))) i--;
        const ok = i >= 0 && (Date.parse(x) - Date.parse(b.avg.date[i])) / 864e5 <= 92;
        if (ok) Plotly.Fx.hover(elB, { xval: Date.parse(b.avg.date[i]) }); else Plotly.Fx.unhover(elB);
      });
    });
    elA.on("plotly_unhover", () => panels.forEach((b) => {
      const elB = document.getElementById(b.id);
      if (b !== a && !elB.matches(":hover")) Plotly.Fx.unhover(elB);
    }));
  });
}

// Leading and lagging indicators (US only), overlaid one at a time on the real GDP chart on their own right-hand
// axis. Monthly data from data/us/indicators.csv (scripts/fetch_indicators.py).
//   key     column to plot (stocks: depends on the return window picked)
//   hover   name in the hover box; axis: right-axis title; unit: hover/axis suffix; note: footnote text
const IND_COLOR = { light: "#eb6834", dark: "#d95926" }; // orange: the palette slot farthest from the GDP line's blue
const STOCK_WINDOWS = [6, 12, 18];
const INDICATORS = [
  { id: "slope", kind: "leading", name: "Yield curve slope", key: () => "slope", hover: "10Y − 3M slope", axis: "10Y − 3M (pp)", unit: " pp",
    note: "Yield curve slope: 10-year Treasury yield minus 3-month Treasury bill rate, monthly average, in percentage points." },
  { id: "stocks", kind: "leading", name: "Stock returns", key: (w) => `stocks_${w}m`, hover: (w) => `Stock return, past ${w} months`,
    axis: (w) => `Stock return, ${w}m (%)`, unit: "%",
    note: (w) => `Stock returns: change in U.S. share prices over the past ${w} months, price only, without dividends.` },
  { id: "housing", kind: "leading", name: "Housing starts", key: () => "housing_yoy", hover: "Housing starts, year over year", axis: "Housing starts, YoY (%)", unit: "%",
    note: "Housing starts: new privately owned housing units started, % change from a year earlier." },
  { id: "cli", kind: "leading", noZero: true, name: "OECD leading indicator", key: () => "cli", hover: "OECD leading indicator", axis: "OECD CLI (100 = trend)", unit: "",
    note: "OECD Composite Leading Indicator for the U.S., amplitude adjusted; 100 = economy at its long-run trend." },
  { id: "unemp", kind: "lagging", name: "Unemployment", key: () => "unrate_chg12", hover: "Unemployment rate, 12-month change", axis: "Unemployment, 12m chg (pp)", unit: " pp",
    note: "Unemployment: change in the unemployment rate over the past 12 months, in percentage points." },
];
const pick = (v, w) => (typeof v === "function" ? v(w) : v);
// Two y-ranges with their zeros at the same height: whichever axis has its zero higher up the chart sets the
// height, and the other gets just enough extra room below zero to match (nothing is cut off; neither range shrinks).
function alignZeros(left, right) {
  const frac = ([lo, hi]) => (lo >= 0 ? 0 : hi <= 0 ? 1 : -lo / (hi - lo)); // zero's height from the bottom, 0 to 1
  const widen = ([lo, hi], f) => {
    if (hi <= 0) return [lo, hi]; // all below zero: zero is already at the top
    return [Math.min(lo, (-f * hi) / (1 - f)), hi];
  };
  const f = Math.min(0.95, Math.max(frac(left), frac(right)));
  return [widen(left, f), widen(right, f)];
}
const SHIFT_MAX = 24; // lead-lag slider range, months either way
// 'YYYY-MM-DD' moved by n months (keeps the first-of-month dates the data uses).
const addMonths = (d, n) => {
  const k = Number(d.slice(0, 4)) * 12 + Number(d.slice(5, 7)) - 1 + n;
  return `${String(Math.floor(k / 12)).padStart(4, "0")}-${String((k % 12) + 1).padStart(2, "0")}-01`;
};
// Slider text: how far the orange line leads or lags GDP.
const monthsText = (n) => `${n} month${n === 1 ? "" : "s"}`;
const shiftText = (k) => k === 0 ? "No shift"
  : k > 0 ? `Indicator leads GDP by ${monthsText(k)}` : `Indicator lags GDP by ${monthsText(-k)}`;
// Pearson correlation of paired values (null if too few pairs to mean anything).
function correlation(xs, ys) {
  const n = xs.length;
  if (n < 8) return null;
  const mx = xs.reduce((a, b) => a + b, 0) / n, my = ys.reduce((a, b) => a + b, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) { const dx = xs[i] - mx, dy = ys[i] - my; sxy += dx * dy; sxx += dx * dx; syy += dy * dy; }
  return sxx && syy ? sxy / Math.sqrt(sxx * syy) : null;
}

// Overlay state and drawing for the real GDP panel: extras() adds the indicator line on a right-hand axis, fitted
// to the indicator's values in the dates on screen.
// The lead-lag shift moves the whole orange line k months later (k > 0, leading) or earlier (k < 0, lagging);
// the hover box still names the month each value is from. onStats(r, quarters, startYear, endYear) gets the
// correlation between real GDP growth and the shifted indicator over the quarters on screen, each quarter paired
// with the average of the shifted indicator over that quarter's three months.
function indicatorOverlay(real, table, onChange, onStats) {
  const st = { id: null, win: 12, shift: 0 };
  const baseMargin = real.margin, baseExtras = real.extras;
  const ind = () => INDICATORS.find((x) => x.id === st.id);

  const overlay = (yRange, win) => {
    const it = ind();
    if (!it) return {};
    const key = it.key(st.win), vals = table[key];
    const dates = table.date.map((d) => addMonths(d, st.shift));
    const inView = dates.map((d, i) => vals[i] !== null && d >= win[0] && d <= win[1]);
    const shown = vals.filter((v, i) => inView[i]);
    const lo = Math.min(...shown), hi = Math.max(...shown), pad = (hi - lo) * 0.08 || 1;
    // Zeros lined up on both axes, except for the OECD indicator (an index around 100, with no meaningful zero).
    let gdpRange = yRange, indRange = shown.length ? [lo - pad, hi + pad] : undefined;
    if (indRange && !it.noZero) [gdpRange, indRange] = alignZeros(yRange, indRange);
    const color = darkQuery.matches ? IND_COLOR.dark : IND_COLOR.light;
    // Leave a gap between the plot's right edge and the right axis for the GDP line-end label.
    const el = document.getElementById(real.id), plotW = el.clientWidth - real.margin.l - real.margin.r;
    stats(it, vals, dates, win);
    const pts = withGaps(dates, vals);
    return {
      traces: [{ ...pts, yaxis: "y2", type: "scatter", mode: "lines", connectgaps: false,
        customdata: pts.x.map((d) => monthLabel(addMonths(d, -st.shift))), // the month each value is from
        name: pick(it.hover, st.win), line: { color, width: 1.5 },
        hovertemplate: `%{y:.2f}${it.unit} (%{customdata} data)<extra>${pick(it.hover, st.win)}</extra>` }],
      layout: {
        xaxis: { domain: [0, Math.max(0.5, 1 - 64 / plotW)] },
        yaxis: { range: gdpRange },
        yaxis2: { overlaying: "y", side: "right", anchor: "free", position: 1, fixedrange: true, showgrid: false,
          zeroline: false, range: indRange, ticksuffix: it.unit.trim() === "%" ? "%" : "",
          tickfont: { color, family: css("--mono"), size: 11 }, linecolor: color,
          title: { text: pick(it.axis, st.win), font: { color, size: 11 }, standoff: 4 } },
      },
    };
  };

  // Correlation over the GDP quarters on screen (called on every redraw, so zooming updates it).
  const stats = (it, vals, dates, win) => {
    const byMonth = new Map(dates.map((d, i) => [d, vals[i]]));
    const gdp = real.table, xs = [], ys = [], qs = [];
    gdp.date.forEach((d, i) => {
      const g = gdp.real_yoy[i];
      if (g === null || d < win[0] || d > win[1]) return;
      const m = [0, 1, 2].map((j) => byMonth.get(addMonths(d, j))).filter((v) => v !== undefined && v !== null);
      if (!m.length) return;
      xs.push(g); ys.push(m.reduce((a, b) => a + b, 0) / m.length); qs.push(d);
    });
    onStats(correlation(xs, ys), xs.length, qs.length ? qs[0].slice(0, 4) : null, qs.length ? qs[qs.length - 1].slice(0, 4) : null);
  };

  const set = (id, winM) => {
    if (id !== st.id) st.shift = 0; // a new indicator starts unshifted
    st.id = id; if (winM) st.win = winM;
    real.margin = st.id ? { ...baseMargin, r: baseMargin.r + 44 } : baseMargin;
    real.extras = st.id ? bothExtras(baseExtras, overlay) : baseExtras;
    onChange(ind(), st.win);
  };
  const setShift = (k) => { st.shift = k; onChange(ind(), st.win); };
  return { set, setShift, state: st };
}

const getCsv = (url) => fetch(url).then((r) => { if (!r.ok) throw new Error(`${url}: ${r.status}`); return r.text(); }).then(parseCsv);

// Country page: how to use the charts (the "On this page" list needs the data's start years, so it's filled in below).
if (PAGE === "macro") document.getElementById("howto").innerHTML = [
  'Use the "Country" menu at the top right to switch countries, or pick "Compare countries" to see the insights side by side',
  "Hover over either GDP chart to see nominal and real growth for that quarter on both charts",
  "Click and drag across a chart to zoom in on a period; the two GDP charts zoom together, and the inflation chart zooms on its own",
  "Double-click a chart to zoom back out",
  ...(M.indicators ? ['Use the "Leading indicator" and "Lagging indicator" buttons above the real GDP chart to overlay an indicator on its own right-hand scale',
    'Drag the "Shift" slider to move the indicator later or earlier in time and see how its correlation with GDP growth changes'] : []),
].map((t) => `<li>${t}</li>`).join("");

// Country page setup (the comparison page loads this file for its helpers and does its own setup).
if (PAGE === "macro") Promise.all([getCsv(`../data/${COUNTRY_ID}/gdp.csv`), getCsv(`../data/${COUNTRY_ID}/inflation.csv`),
  M.recessions ? getCsv("../data/recessions.csv") : null, M.indicators ? getCsv("../data/us/indicators.csv") : null])
.then(([gdp, infl, rec, ind]) => {
  const inflQuarterly = Boolean(M.quarterly);
  const nom = panel("nom-chart", gdp, "nominal_yoy", "Nominal GDP growth", { hoverformat: QUARTER });
  const real = panel("real-chart", gdp, "real_yoy", "Real GDP growth", { hoverformat: QUARTER });
  const inf = panel("infl-chart", infl, "yoy", M.inflName, { hoverformat: inflQuarterly ? QUARTER : undefined });
  if (M.target) inf.extras = targetExtras(M.target);
  if (M.breakAbove) addBreak(inf, M.breakAbove);
  const panels = [nom, real, inf];
  if (rec) panels.forEach((p) => (p.recessions = recessionPeriods(rec)));

  // Date axes: the two GDP charts share one (earliest first data to latest last data of the two); inflation spans
  // just its own data.
  const firstOf = (p) => firstWithData(p), lastOf = (p) => {
    const k = p.series[0].key;
    for (let i = p.table.date.length - 1; i >= 0; i--) if (p.table[k][i] !== null) return p.table.date[i];
  };
  const gdpPanels = [nom, real];
  const gdpRange = [gdpPanels.map(firstOf).sort()[0], gdpPanels.map(lastOf).sort().pop()];
  gdpPanels.forEach((p) => (p.xRange = gdpRange));
  // Where one GDP chart's data starts later than the shared axis (e.g. Germany's nominal GDP, 1992 on), a gray
  // "No data available" box covers the empty years, as on the yield page's real-yield chart.
  gdpPanels.forEach((p) => (p.noDataBox = true));
  inf.xRange = [firstOf(inf), lastOf(inf)];

  // Page text from the data: start years.
  const gdpStart = firstYear(gdp, "real_yoy"), nomStart = firstYear(gdp, "nominal_yoy");
  document.getElementById("subtitle").textContent = `${M.adjective} GDP growth and inflation, full histories.`;
  const country = (COUNTRY_ID === "us" || COUNTRY_ID === "uk" ? "the " : "") + COUNTRIES[COUNTRY_ID].name;
  document.getElementById("intro-note").innerHTML = [
    `Nominal GDP growth for ${country}, year over year (${nomStart} to present)`,
    `Real GDP growth, year over year (${gdpStart} to present)`,
    `${capFirstWord(M.inflName)}, year over year (${firstYear(infl, "yoy")} to present)`,
  ].map((t) => `<li>${t}</li>`).join("");
  document.getElementById("asof").textContent = "Note: GDP growth compares each quarter with the same " +
    "quarter a year earlier (not the annualized quarter-on-quarter rate often quoted in the U.S.); nominal growth minus real growth " +
    "is roughly how fast prices rose across the whole economy.";
  document.getElementById("infl-title").textContent = `${M.inflTitle}, Full History`;
  // Every caption starts with one "Note:", then the country's extra note, if any.
  const foot = (what, note) => `Note: ${what} is represented as year-over-year percentage change` +
    (rec ? ", shaded bars indicate recessions." : ".") + (note ? " " + note : "");
  document.getElementById("nom-foot").textContent = foot("nominal GDP growth", M.notes.nom);
  const realFoot = foot("real GDP growth", M.notes.real);
  document.getElementById("real-foot").textContent = realFoot;
  document.getElementById("infl-foot").textContent = foot("inflation", M.notes.infl);
  document.getElementById("sources").textContent = M.sources;

  panels.forEach((p) => draw(p));
  linkZoom(nom, [real]); linkZoom(real, [nom]);
  gdpPanels.forEach((p) => wireRefit(p, true));
  wireRefit(inf, false);
  linkHoverAll(gdpPanels);
  darkQuery.addEventListener("change", () => panels.forEach(draw));

  // Indicator buttons above the real GDP chart (US only), plus the return-window buttons for stock returns.
  if (ind) {
    // Two rows of indicator buttons, leading and lagging; None sits at the end of the lagging row.
    const rows = ["lead-row", "lag-row"].map((id) => document.getElementById(id)), winRow = document.getElementById("win-row");
    const leadBtns = document.getElementById("lead-buttons"), lagBtns = document.getElementById("lag-buttons");
    const winBtns = document.getElementById("win-buttons");
    const shiftRow = document.getElementById("shift-row"), slider = document.getElementById("shift");
    const shiftLabel = document.getElementById("shift-text"), corrText = document.getElementById("corr-text");
    slider.min = -SHIFT_MAX; slider.max = SHIFT_MAX;
    const ov = indicatorOverlay(real, ind, (it, w) => {
      const sw = darkQuery.matches ? IND_COLOR.dark : IND_COLOR.light, cur = it ? it.id : "";
      const button = (x) => `<button type="button" data-id="${x.id}" aria-pressed="${cur === x.id}">` +
        `<span class="sw" style="background:${sw}"></span>${x.name}</button>`;
      leadBtns.innerHTML = INDICATORS.filter((x) => x.kind === "leading").map(button).join("");
      lagBtns.innerHTML = INDICATORS.filter((x) => x.kind === "lagging").map(button).join("") +
        `<button type="button" class="reset" data-id="" aria-pressed="${cur === ""}">None</button>`;
      winRow.style.display = it && it.id === "stocks" ? "" : "none";
      shiftRow.style.display = it ? "" : "none";
      slider.value = ov.state.shift;
      shiftLabel.textContent = shiftText(ov.state.shift);
      winBtns.innerHTML = STOCK_WINDOWS.map((m) =>
        `<button type="button" data-win="${m}" aria-pressed="${m === w}">${m} months</button>`).join("");
      document.getElementById("real-foot").textContent = realFoot + (it ? " Orange line, right axis: " + pick(it.note, w) : "");
      draw(real);
    }, (r, n, y0, y1) => {
      corrText.innerHTML = r === null ? "Correlation with real GDP growth: too few quarters on screen"
        : `Correlation with real GDP growth: <b>${r.toFixed(2)}</b>`;
    });
    rows.forEach((r) => (r.style.display = ""));
    [leadBtns, lagBtns].forEach((el) => el.addEventListener("click", (e) => {
      const b = e.target.closest("button"); if (b) ov.set(b.dataset.id || null);
    }));
    winBtns.addEventListener("click", (e) => { const b = e.target.closest("button"); if (b) ov.set(ov.state.id, Number(b.dataset.win)); });
    slider.addEventListener("input", () => ov.setShift(Number(slider.value)));
    ov.set(null);
    darkQuery.addEventListener("change", () => ov.set(ov.state.id)); // button swatches follow the theme
  }
}).catch((e) => {
  document.getElementById("asof").textContent = "Could not load data: " + e.message;
});
