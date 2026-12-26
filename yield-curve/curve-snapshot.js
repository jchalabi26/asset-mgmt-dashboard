// Curve-shape charts: yield by maturity, current vs. one year ago, nominal (left) and real (right).
// Maturities are plotted evenly spaced (categorical axis), not true-to-scale,
// so the short end (weeks to months) stays readable next to the long end.
// The real curve uses the same two dates as the nominal one; each chart's y-axis fits its own data.
// Both curves come from the country's history files (COUNTRY.curves in countries.js lists the maturities).
// Countries without real yields get the nominal curve only. drawCurve is shared with the comparison page.

const darkQuery2 = window.matchMedia("(prefers-color-scheme: dark)");
const css2 = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();

const num = (v) => (v === "" || v === undefined ? null : Number(v));

// Parse a history CSV into its column names and rows; row(date) is the last row on or before that date.
function historyTable(text) {
  const lines = text.trim().split(/\r?\n/); // files may have Windows (CRLF) line endings after a git checkout
  const cols = lines[0].split(",").slice(1);
  const rows = lines.slice(1).map((l) => l.split(","));
  const row = (date) => {
    for (let i = rows.length - 1; i >= 0; i--) if (rows[i][0] <= date) return rows[i];
  };
  return { cols, rows, row };
}

// One curve (current vs. a year earlier) from a history table, for the given columns ("6M", "10Y", ...).
// "2026-12-11" -> "12/11/2026" (US month/day/year) for the legend and hover labels.
const usDate = (iso) => `${iso.slice(5, 7)}/${iso.slice(8, 10)}/${iso.slice(0, 4)}`;

function curveFrom(t, keys, curDate, agoDate) {
  const cur = t.row(curDate), ago = t.row(agoDate);
  const at = (r, k) => num(r[t.cols.indexOf(k) + 1]);
  return {
    labels: keys.map((k) => k.replace(/(\d+)M$/, "$1 Mo").replace(/(\d+)Y$/, "$1 Yr")),
    current: keys.map((k) => at(cur, k)),
    yearAgo: keys.map((k) => at(ago, k)),
    currentDate: cur[0],
    yearAgoDate: ago[0],
  };
}

async function loadCurves(cfg) {
  const urls = [COUNTRY.nominalCsv, ...(cfg.real ? [COUNTRY.realCsv] : [])];
  const [nomT, realT] = (await Promise.all(urls.map((u) => fetch(u).then((r) => r.text())))).map(historyTable);
  const latest = nomT.rows[nomT.rows.length - 1][0];
  const yearAgo = String(Number(latest.slice(0, 4)) - 1) + latest.slice(4);
  return {
    nominal: curveFrom(nomT, cfg.nominal, latest, yearAgo),
    real: realT ? curveFrom(realT, cfg.real, latest, yearAgo) : null,
  };
}

// Y-axis for a curve chart: just past the data (8% of the spread at each end), with the gridline step scaled to the
// spread so every curve chart shows about the same number of labels (the smallest step giving at most 6).
const CURVE_STEPS = [0.1, 0.2, 0.25, 0.5, 1, 2, 2.5, 5];
function curveAxis(vals) {
  const v = vals.filter((x) => x !== null && x !== undefined);
  if (!v.length) return { range: [0, 5], dtick: 1 };
  const lo = Math.min(...v), hi = Math.max(...v), pad = Math.max((hi - lo) * 0.08, 0.15);
  const a = lo - pad, b = hi + pad;
  const dtick = CURVE_STEPS.find((s) => Math.floor(b / s) - Math.ceil(a / s) + 1 <= 6) || 10;
  return { range: [a, b], dtick };
}

// yRange (optional) fixes the y-axis, so two countries' curves share one scale on the comparison page.
function drawCurve(id, legendId, snap, yRange) {
  const accent = css2("--accent"), muted = css2("--muted");
  const ink = css2("--ink"), ink2 = css2("--ink-2"), grid = css2("--grid"), card = css2("--card");
  const axis = curveAxis([...snap.current, ...snap.yearAgo]);

  const traces = [
    {
      x: snap.labels, y: snap.current, name: `Current (${usDate(snap.currentDate)})`,
      type: "scatter", mode: "lines+markers", connectgaps: true,
      line: { color: accent, width: 2.5 }, marker: { size: 6, color: accent },
      hovertemplate: "%{y:.2f}%<extra>Current</extra>",
    },
    {
      x: snap.labels, y: snap.yearAgo, name: `One year ago (${usDate(snap.yearAgoDate)})`,
      type: "scatter", mode: "lines+markers", connectgaps: true,
      line: { color: muted, width: 2, dash: "dot" }, marker: { size: 6, color: muted },
      hovertemplate: "%{y:.2f}%<extra>One year ago</extra>",
    },
  ];

  const layout = {
    height: Number(document.getElementById(id).dataset.height) || 380,
    paper_bgcolor: card, plot_bgcolor: card,
    font: { color: ink2, family: css2("--sans") },
    margin: { l: 48, r: 16, t: 8, b: 40 },
    showlegend: false, hovermode: "x unified",
    xaxis: { type: "category", showgrid: false, linecolor: grid },
    yaxis: { fixedrange: true, gridcolor: grid, zerolinecolor: ink2, zerolinewidth: 1, ticksuffix: "%",
      range: yRange || axis.range, tick0: 0, dtick: axis.dtick },
    hoverlabel: { bgcolor: card, font: { color: ink } },
  };
  Plotly.react(id, traces, layout, { responsive: true, displaylogo: false,
    modeBarButtonsToRemove: ["zoom2d", "pan2d", "autoScale2d", "resetScale2d", "select2d", "lasso2d"] });

  document.getElementById(legendId).innerHTML =
    `<span><span class="sw" style="background:${accent}"></span>Current (${usDate(snap.currentDate)})</span>` +
    `<span><span class="sw" style="background:repeating-linear-gradient(90deg,${muted} 0 4px,transparent 4px 7px)"></span>One year ago (${usDate(snap.yearAgoDate)})</span>`;
}

function drawSnapshots(s) {
  drawCurve("curve-chart", "curve-legend", s.nominal);
  if (s.real) {
    drawCurve("real-curve-chart", "real-curve-legend", s.real);
  }
}

if (PAGE === "country") loadCurves(COUNTRY.curves)
  .then((s) => {
    drawSnapshots(s);
    darkQuery2.addEventListener("change", () => drawSnapshots(s));
  })
  .catch((e) => {
    document.getElementById("curve-asof").textContent = "Could not load curve snapshot: " + e.message;
  });
