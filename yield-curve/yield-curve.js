// Full-history charts: nominal yields, real yields, and breakeven inflation, for the country picked in countries.js.
// Countries without real yields (no realCsv) get the nominal chart only.
// Each chart's y-axis fits its own data; the date axis can be shared (see page options below).
// The drawing, legend, zoom and hover code is shared with the comparison page (compare.js); the country page's own
// setup at the bottom runs only on the country page.

// Series colors: categorical slots of the reference palette (light, dark).
// A maturity keeps its color on every chart and every country (10Y is always magenta), so maturities that appear on
// both sides use the same color on both. 25Y (the UK's longest charted maturity) takes 30Y's color, since it fills
// the same "longest line" role. 3Y (Australia, France) takes the palette's violet slot: the only unused slot, red,
// can't be told apart from 1Y's orange (validator: delta E 7.1, floor 15). Violet is close to 7Y's purple, but 3Y and
// 7Y never share a chart.
const C = {
  "3M":  { light: "#2a78d6", dark: "#3987e5" },
  "1Y":  { light: "#eb6834", dark: "#d95926" },
  "2Y":  { light: "#1baf7a", dark: "#199e70" },
  "3Y":  { light: "#6250d6", dark: "#9085e9" },
  "5Y":  { light: "#eda100", dark: "#c98500" },
  "7Y":  { light: "#8a5cd1", dark: "#9d74e0" },
  "10Y": { light: "#e87ba4", dark: "#d55181" },
  "20Y": { light: "#0a8f9e", dark: "#14a3b3" },
  "30Y": { light: "#008300", dark: "#008300" },
  "25Y": { light: "#008300", dark: "#008300" },
  PCE:   { light: "#1a1a1a", dark: "#e8e8e8" }, // core PCE inflation on the breakeven chart: black, or near-white in dark mode
};
const series = (keys, names) => keys.map((key, i) => ({ key, name: names[i], ...C[key] }));
const seriesOf = (pairs) => series(pairs.map(([k]) => k), pairs.map(([, n]) => n));

// Panel settings used by draw and the legend:
//   group      { panels, match }: the "Matching maturities" button switches all the group's panels to the match set
//   clearable  adds a "Clear all" button (and lets the last line be switched off)
//   recessions [start, end) date pairs shaded behind the lines
//   yFor       (date window) -> y-range, replacing the panel's own fit (the comparison page's shared y-axis)
//   redrawWith panels to redraw when this one's lines change (panels sharing a y-axis)
//   fitVisible y-axis fits only the lines switched on, not every line
//   tightZoom  when zoomed in, the y-axis bottom fits the data too instead of staying at 0 (see viewRange)
//   margin     plot margins, replacing MARGIN (e.g. wider on the right for longer line-end labels)
//   hoverformat date format in the hover box (default month and year; "Q%q %Y" for quarterly data)
//   extras     (yRange, dateWindow) -> { traces, annotations, shapes, layout } added to the chart (the macro page's
//              break marker, target band, indicator overlay); layout entries are merged into the chart's layout
//   no legend  a panel without a legend id draws no legend buttons (the comparison page has its own toggles)
// Series settings beyond key/name/colors: dash (Plotly line dash) and label (line-end label text, default the key;
// "" shows the value alone).
const HAS_REAL = Boolean(COUNTRY.realCsv);
const PANELS = [
  {
    id: "chart", legend: "legend", csv: COUNTRY.nominalCsv,
    series: seriesOf(COUNTRY.nominal),
    fitView: true, fitVisible: true, tightZoom: true, // y-axis re-fits to the zoomed dates and lines shown (see viewRange)
  },
  ...(HAS_REAL ? [{
    id: "real-chart", legend: "real-legend", csv: COUNTRY.realCsv,
    series: seriesOf(COUNTRY.real),
    fitView: true, fitVisible: true, tightZoom: true, // y-axis re-fits to the zoomed dates and lines shown (see viewRange)
  }] : []),
];
// Maturities in both the nominal and real tables. The "Matching maturities" button shows just these on both charts.
const MATCH = COUNTRY.match;
if (HAS_REAL) PANELS.forEach((p) => (p.group = { panels: PANELS, match: MATCH }));
const isMatching = (p) => p.visible.size === p.group.match.length && p.group.match.every((k) => p.visible.has(k));
// Breakeven inflation = nominal minus real yield, for the maturities that exist in both tables.
// Built from the two loaded tables, not from its own file. On the US view it also carries core PCE inflation
// (year over year, from data/pce.csv) for comparison: realized inflation next to the market's expected inflation.
const BREAKEVEN = HAS_REAL ? {
  id: "be-chart", legend: "be-legend",
  series: seriesOf([...(COUNTRY.pce ? [["PCE", "Core PCE"]] : []),
    ...MATCH.map((k) => COUNTRY.nominal.find(([n]) => n === k))]),
  refLine: COUNTRY.refLine,
  ownX: true, // standalone: always its own date span, even on pages with a shared date axis
  fitView: true, fitVisible: true, tightZoom: true, // y-axis re-fits to the zoomed dates and lines shown (see viewRange)
} : null;
// Chart height comes from the page (data-height on the chart div), so each layout can size its charts.
const DEFAULT_HEIGHT = 420, MARGIN = { l: 48, r: 96, t: 8, b: 40 };

const darkQuery = window.matchMedia("(prefers-color-scheme: dark)");
const css = (v) => getComputedStyle(document.documentElement).getPropertyValue(v).trim();

async function loadCsv(url) {
  return parseCsv(await (await fetch(url)).text());
}

// CSV text -> { date: [...], <column>: [numbers, null where empty] }.
function parseCsv(text) {
  const lines = text.trim().split(/\r?\n/); // files may have Windows (CRLF) line endings after a git checkout
  const cols = lines[0].split(",").slice(1);
  const out = { date: [] };
  cols.forEach((c) => (out[c] = []));
  for (const line of lines.slice(1)) {
    const parts = line.split(",");
    out.date.push(parts[0]);
    cols.forEach((c, i) => out[c].push(parts[i + 1] === "" ? null : Number(parts[i + 1])));
  }
  return out;
}

// Charts show each file's full history (US from 1961, Japan from 1974, UK from 1979), starting at the first date
// with data on a charted line.
const firstWithData = (p) => p.table.date.find((d, i) => p.series.some((s) => p.table[s.key][i] !== null));

function lastValue(arr) {
  for (let i = arr.length - 1; i >= 0; i--) if (arr[i] !== null) return { i, v: arr[i] };
}

// Page options, set as data attributes on <body>:
//   data-freq="monthly"  average by calendar month instead of by week
//   data-shared-x        both history charts use the same date axis, and zoom together
const FREQ = document.body.dataset.freq === "monthly" ? "monthly" : "weekly";
const SHARED_X = "sharedX" in document.body.dataset;

// Period key for averaging: the week's Monday, or the month (YYYY-MM).
const PERIOD = {
  weekly: (d) => {
    const x = new Date(d + "T00:00:00Z");
    x.setUTCDate(x.getUTCDate() - ((x.getUTCDay() + 6) % 7));
    return x.toISOString().slice(0, 10);
  },
  monthly: (d) => d.slice(0, 7),
};

// Average each series over periods (weeks or months); the point sits on the period's last observed date.
function average(t, periodOf) {
  const keys = Object.keys(t).filter((k) => k !== "date");
  const out = { date: [] };
  keys.forEach((k) => (out[k] = []));
  let cur = null, sums = null, counts = null, last = null;
  const flush = () => {
    if (cur === null) return;
    out.date.push(last);
    keys.forEach((k) => out[k].push(counts[k] ? sums[k] / counts[k] : null));
  };
  t.date.forEach((d, i) => {
    const key = periodOf(d);
    if (key !== cur) {
      flush();
      cur = key;
      sums = {}; counts = {};
      keys.forEach((k) => { sums[k] = 0; counts[k] = 0; });
    }
    last = d;
    keys.forEach((k) => { if (t[k][i] !== null) { sums[k] += t[k][i]; counts[k]++; } });
  });
  flush();
  return out;
}

// Y-range fitted to the lines as plotted (the averaged data) within the dates on screen. Counts every maturity
// whether shown or not (core PCE only while it's switched on), or with fitVisible only the lines switched on.
// Default: rounded out to whole percents with a small margin, bottom at 0 unless the data dips below it.
// tightZoom panels (the yield charts) end the axis just past the data (5% of the spread at each end) and pick
// their own gridline step (0.25, 0.5, 1, 2, 2.5, 5 or 10 percent: the smallest giving at most 5 labels).
// The bottom stays at 0 on the full date span unless the data dips below it; zoomed in, it fits the data too,
// so small gaps between lines show. The returned range carries the step as .dtick for draw.
const Y_STEPS = [0.25, 0.5, 1, 2, 2.5, 5, 10];
// Gridline step for a fixed y-range: the smallest "nice" step giving at most maxTicks labels (panels with maxTicks
// set, e.g. the growth and inflation comparison charts, instead of Plotly's automatic ticks).
const NICE_STEPS = [0.25, 0.5, 1, 2, 2.5, 5, 10, 20, 25, 50, 100];
const niceStep = ([a, b], maxTicks) => NICE_STEPS.find((s) => Math.floor(b / s) - Math.ceil(a / s) + 1 <= maxTicks) || 200;
function viewRange(p, [x0, x1]) {
  const avg = p.avg, inView = avg.date.map((d) => d >= x0 && d <= x1);
  const vals = p.series.filter((s) => (p.fitVisible ? p.visible.has(s.key) : s.key !== "PCE" || p.visible.has("PCE")))
    .flatMap((s) => avg[s.key].filter((v, i) => v !== null && inView[i]));
  if (!vals.length) return p.yRange;
  const lo = Math.min(...vals), hi = Math.max(...vals);
  if (!p.tightZoom) return [(lo < 0 ? Math.floor(lo - 0.25) : 0) - 0.05, Math.ceil(hi + 0.25) + 0.05];
  const day = (d) => String(d).slice(0, 10);
  const zoomed = p.xRange && (day(x0) > day(p.xRange[0]) || day(x1) < day(p.xRange[1]));
  const pad = Math.max((hi - lo) * 0.05, 0.05);
  const a = zoomed || lo < 0 ? lo - pad : 0, b = hi + pad;
  // The axis ends just past the data (not rounded out to the next gridline, which could leave a third of the chart
  // empty); gridlines go at the smallest step giving at most 5 labels inside that range.
  const step = Y_STEPS.find((s) => Math.floor(b / s) - Math.ceil(a / s) + 1 <= 5) || 10;
  const sliver = (b - a) * 0.005;
  const range = [a - sliver, b + sliver];
  range.dtick = step;
  return range;
}

// Points for one line: short holes (a few missing weeks or months) are bridged, but where more than MAX_GAP_DAYS
// pass with no data the line breaks, so a stretch with no data shows as a gap instead of a made-up straight line.
const MAX_GAP_DAYS = 92;
function withGaps(dates, vals) {
  const x = [], y = [];
  let prev = null; // date of the last point with data
  dates.forEach((d, i) => {
    if (vals[i] === null) return;
    if (prev !== null && (Date.parse(d) - Date.parse(prev)) / 864e5 > MAX_GAP_DAYS) { x.push(prev); y.push(null); }
    x.push(d); y.push(vals[i]);
    prev = d;
  });
  return { x, y };
}

function draw(p) {
  const t = p.table, avg = p.avg, margin = p.margin || MARGIN;
  const el = document.getElementById(p.id);
  const height = Number(el.dataset.height) || DEFAULT_HEIGHT;
  const keepRange = el.layout && el.layout.xaxis && el.layout.xaxis.range ? el.layout.xaxis.range.slice() : null;
  const yRange = p.yFor ? p.yFor(keepRange || p.xRange) : p.fitView ? viewRange(p, keepRange || p.xRange) : p.yRange;
  const dark = darkQuery.matches;
  const dtick = yRange.dtick || (p.maxTicks ? niceStep(yRange, p.maxTicks) : null);
  // maxTicks panels: a gridline sitting right on the plot's edge is clipped, leaving its label with no visible line,
  // so the range is nudged out to keep the outermost gridlines at least 3% inside the chart.
  let [y0, y1] = yRange;
  if (p.maxTicks && dtick) {
    const gap = (y1 - y0) * 0.03, top = Math.floor(y1 / dtick) * dtick, bot = Math.ceil(y0 / dtick) * dtick;
    if (y1 - top < gap) y1 = top + gap;
    if (bot - y0 < gap) y0 = bot - gap;
  }
  const color = (s) => (dark ? s.dark : s.light);
  const ink = css("--ink"), ink2 = css("--ink-2"), grid = css("--grid"), card = css("--card");

  const shown = p.series.filter((s) => p.visible.has(s.key));
  // Hover box lists longest maturity first (core PCE above all on the breakeven chart); legendrank sets that
  // order without changing which line is drawn on top.
  const traces = shown.map((s) => ({
    ...withGaps(avg.date, avg[s.key]), name: s.name, type: "scatter", mode: "lines",
    connectgaps: false, line: { color: color(s), width: 2, ...(s.dash ? { dash: s.dash } : {}) },
    legendrank: s.key === "PCE" ? 0 : p.series.length - p.series.indexOf(s),
    hovertemplate: "%{y:.2f}%<extra>" + s.name + "</extra>",
  }));

  // Latest-value label at the right end of each line, nudged apart so they don't overlap.
  const lastDate = t.date[t.date.length - 1];
  const pxPerPct = (height - margin.t - margin.b) / (yRange[1] - yRange[0]), gap = 15;
  const latest = shown.map((s) => ({ s, v: lastValue(t[s.key])?.v })).filter((l) => l.v !== undefined)
    .sort((a, b) => b.v - a.v);
  let prev = Infinity;
  const annotations = latest.map(({ s, v }) => {
    const natural = (v - yRange[0]) * pxPerPct;
    const placed = Math.min(natural, prev - gap);
    prev = placed;
    return {
      x: lastDate, y: v, xanchor: "left", xshift: 6, yshift: placed - natural, showarrow: false,
      text: `${s.label ?? s.key} <b>${v.toFixed(2)}%</b>`, font: { color: color(s), size: 12, family: css("--mono") },
    };
  });

  // Optional dashed reference line (the Fed's inflation target on the breakeven chart). Its label is
  // positioned after drawing by placeRefLabel (last annotation).
  const shapes = [];
  // Recession shading: gray bands behind the lines, clipped to the chart's own data start (so the US real
  // chart shows nothing before 1999 even on the shared 1961 date axis).
  const dataStart = t.date[0], muted = css("--muted");
  (p.recessions || []).filter(([, end]) => end > dataStart).forEach(([start, end]) => {
    shapes.push({ type: "rect", layer: "below", xref: "x", yref: "paper", x0: start < dataStart ? dataStart : start,
      x1: end, y0: 0, y1: 1, fillcolor: muted, opacity: 0.18, line: { width: 0 } });
  });
  // noDataBox: on a shared date axis, a light box over the dates on screen before this chart's data starts (the US
  // real chart before 1999). Its label goes on one line, wraps to two in a narrower box, and is left out of a
  // box too narrow for two lines.
  if (p.noDataBox) {
    const ms = (d) => Date.parse(String(d).replace(" ", "T"));
    const [v0, v1] = (keepRange || p.xRange).map(ms), first = ms(firstWithData(p));
    if (first > v0) {
      const end = Math.min(first, v1);
      shapes.push({ type: "rect", layer: "below", xref: "x", yref: "paper", x0: v0, x1: end, y0: 0, y1: 1,
        fillcolor: muted, opacity: 0.35, line: { width: 0 } }); // darker than the recession bands (0.18)
      const boxPx = ((end - v0) / (v1 - v0)) * (el.clientWidth - margin.l - margin.r);
      // Narrow boxes (e.g. the UK real chart's 1979-85 gap) get a shorter three-line label in a smaller font.
      const text = boxPx >= 300 ? "No data available during this time period"
        : boxPx >= 170 ? "No data available<br>during this time period"
        : boxPx >= 80 ? "No data<br>available in<br>this period" : null;
      if (text) annotations.push({ x: (v0 + end) / 2, xref: "x", y: 0.5, yref: "paper", showarrow: false, text,
        font: { color: ink2, size: boxPx >= 170 ? 13 : 12 } });
    }
  }
  if (p.refLine) {
    shapes.push({ type: "line", xref: "paper", x0: 0, x1: 1, y0: p.refLine.y, y1: p.refLine.y,
      line: { color: muted, width: 1, dash: "dash" } });
    annotations.push({ xref: "paper", x: 0, xanchor: "center", xshift: -16, y: p.refLine.y, yanchor: "bottom",
      showarrow: false, text: p.refLine.label, font: { color: ink2, size: 12 } }); // same as axis tick labels
  }

  let exLayout = {};
  if (p.extras) {
    const ex = p.extras(yRange, keepRange || p.xRange);
    exLayout = ex.layout || {};
    traces.push(...(ex.traces || []));
    shapes.push(...(ex.shapes || []));
    annotations.splice(annotations.length - (p.refLine ? 1 : 0), 0, ...(ex.annotations || [])); // ref label stays last
  }

  const layout = {
    height,
    paper_bgcolor: card, plot_bgcolor: card,
    font: { color: ink2, family: css("--sans") },
    margin,
    showlegend: false, hovermode: "x unified", annotations, shapes,
    xaxis: { type: "date", showgrid: false, linecolor: grid, range: (keepRange || p.xRange).slice(), // date even with no lines shown
      hoverformat: p.hoverformat || (FREQ === "monthly" ? "%b %Y" : "%m/%d/%Y") },
    yaxis: { range: [y0, y1], ...(dtick ? { tick0: 0, dtick } : {}), // step: viewRange, or maxTicks
      fixedrange: true, gridcolor: grid, zerolinecolor: ink2, zerolinewidth: 1, ticksuffix: "%" },
    hoverlabel: { bgcolor: card, font: { color: ink } },
  };
  Object.entries(exLayout).forEach(([k, v]) => (layout[k] = v && typeof v === "object" && !Array.isArray(v) ? { ...layout[k], ...v } : v));
  Plotly.react(p.id, traces, layout, { responsive: true, displaylogo: false,
    modeBarButtonsToRemove: ["zoom2d", "pan2d", "autoScale2d", "resetScale2d", "select2d", "lasso2d"] });
  if (p.refLine && !el.refHooked) {
    el.refHooked = true;
    el.on("plotly_afterplot", () => placeRefLabel(p)); // also re-places after zoom or resize
  }

  drawLegend(p);
}

// Legend buttons. The "Matching maturities" button (panels in a group) looks pressed only while every panel in the
// group shows just the matching set.
function drawLegend(p) {
  if (!p.legend) return;
  const color = (s) => (darkQuery.matches ? s.dark : s.light);
  document.getElementById(p.legend).innerHTML = p.series
    .map((s) => `<button type="button" data-key="${s.key}" aria-pressed="${p.visible.has(s.key)}">` +
      `<span class="sw" style="background:${color(s)}"></span>${s.name}</button>`).join("") +
    (p.group ? `<button type="button" class="match" data-action="match" aria-pressed="${p.group.panels.every(isMatching)}">Matching maturities</button>` : "") +
    `<button type="button" class="reset" data-action="reset">Show all</button>` +
    (p.clearable ? `<button type="button" class="reset" data-action="clear">Clear all</button>` : "");
}

// Legend clicks: toggle a line, show all, clear all (if offered), or switch the group to its matching maturities.
function wireLegend(p) {
  document.getElementById(p.legend).addEventListener("click", (e) => {
    const b = e.target.closest("button");
    if (!b) return;
    const k = b.dataset.key, action = b.dataset.action;
    if (action === "match") {
      // Applies to every panel in the group: switch to the matching set, or back to all lines if it's already on.
      const { panels, match } = p.group, on = panels.every(isMatching);
      panels.forEach((q) => (q.visible = new Set(on ? q.series.map((s) => s.key) : match)));
      panels.forEach(draw); // after all are set, so each legend sees the final state
      return;
    }
    if (action === "reset") p.visible = new Set(p.series.map((s) => s.key));
    else if (action === "clear") p.visible = new Set();
    else if (p.visible.has(k)) { if (p.clearable || p.visible.size > 1) p.visible.delete(k); } else p.visible.add(k);
    (p.redrawWith || [p]).forEach(draw);
    // The other panels' "Matching maturities" button may need to change its pressed look.
    if (p.group) p.group.panels.filter((q) => q !== p && !(p.redrawWith || []).includes(q)).forEach(drawLegend);
  });
}

// Zooming or resetting the dates redraws, so the y-axis re-fits to the new window. A double-click reset goes back
// to the chart's own date span (Plotly's autorange would pad past the data for the line-end labels); linked charts
// are reset by linkZoom instead.
function wireRefit(p, linked) {
  document.getElementById(p.id).on("plotly_relayout", (ev) => {
    if (ev["xaxis.autorange"] && !linked) Plotly.relayout(p.id, { "xaxis.range": p.xRange.slice() });
    else if (ev["xaxis.range[0]"] !== undefined || ev["xaxis.range"] || ev["xaxis.autorange"]) draw(p);
  });
}

// Center the reference-line label over its y-axis tick label (e.g. "2%"), a little above the line; if the text box would touch
// any plotted line, slide it left a pixel at a time until it's clear (never past the chart's left edge).
function placeRefLabel(p) {
  const el = document.getElementById(p.id), fl = el._fullLayout;
  const idx = el.layout.annotations.length - 1;
  const tick = [...el.querySelectorAll(".ytick text")].find((t) => t.textContent === `${p.refLine.y}%`);
  const label = el.querySelector(`.annotation[data-index="${idx}"]`);
  if (!fl || !tick || !label) return;
  const xa = fl.xaxis, ya = fl.yaxis, origin = el.getBoundingClientRect();
  const tb = tick.getBoundingClientRect(), lb = label.getBoundingClientRect();
  const labelY = p.refLine.y + p.refLine.lift * ya.dtick;
  const w = lb.width, bottom = ya._offset + ya.l2p(labelY), top = bottom - lb.height, pad = 2;

  // Pixel positions of every visible line, with extra points between observations so segments count too.
  const pts = [];
  const px = (d) => xa._offset + xa.l2p(xa.d2l(d)), py = (v) => ya._offset + ya.l2p(v);
  p.series.filter((s) => p.visible.has(s.key)).forEach((s) => {
    let prev = null;
    p.avg.date.forEach((d, i) => {
      const v = p.avg[s.key][i];
      if (v === null) return;
      const cur = [px(d), py(v)];
      if (prev) for (let f = 0.25; f < 1; f += 0.25) pts.push([prev[0] + (cur[0] - prev[0]) * f, prev[1] + (cur[1] - prev[1]) * f]);
      pts.push(cur);
      prev = cur;
    });
  });
  const hits = (cx) => pts.some(([x, y]) =>
    x >= cx - w / 2 - pad && x <= cx + w / 2 + pad && y >= top - pad && y <= bottom + pad);

  let cx = tb.left + tb.width / 2 - origin.left;
  while (hits(cx) && cx - w / 2 > 1) cx -= 1;
  const xshift = Math.round(cx - xa._offset);
  const a = el.layout.annotations[idx];
  if (a.xshift !== xshift || a.y !== labelY)
    Plotly.relayout(el, { [`annotations[${idx}].xshift`]: xshift, [`annotations[${idx}].y`]: labelY });
}

// Zooming one chart applies the same date range to the others (shared date axis only).
let syncing = false;
function linkZoom(a, others) {
  document.getElementById(a.id).on("plotly_relayout", (ev) => {
    if (syncing) return;
    let range = null;
    if (ev["xaxis.range[0]"] !== undefined) range = [ev["xaxis.range[0]"], ev["xaxis.range[1]"]];
    else if (ev["xaxis.range"]) range = ev["xaxis.range"];
    else if (ev["xaxis.autorange"]) range = a.xRange.slice();
    if (!range) return;
    syncing = true;
    // A reset sends each chart back to its own span (they differ on the macro comparison page).
    const done = others.map((b) => Plotly.relayout(b.id, { "xaxis.range": ev["xaxis.autorange"] ? b.xRange.slice() : range }));
    if (ev["xaxis.autorange"]) done.push(Plotly.relayout(a.id, { "xaxis.range": a.xRange.slice() }));
    Promise.all(done).then(() => { syncing = false; });
  });
}

// Hovering one chart shows the other chart's hover box for the same month (nothing if it has no data then).
function linkHover(a, b) {
  const elA = document.getElementById(a.id), elB = document.getElementById(b.id);
  elA.on("plotly_hover", (ev) => {
    if (!elA.matches(":hover")) return; // ignore hovers we triggered programmatically
    const month = String(ev.points[0].x).slice(0, 7);
    const i = b.avg.date.findIndex((d) => d.startsWith(month));
    // Hover by date (in ms) so the other chart shows its usual unified box, not separate per-line labels.
    if (i >= 0) Plotly.Fx.hover(elB, { xval: Date.parse(b.avg.date[i]) }); else Plotly.Fx.unhover(elB);
  });
  elA.on("plotly_unhover", () => { if (!elB.matches(":hover")) Plotly.Fx.unhover(elB); });
}

// Nominal minus real on each date both have; null where either side is missing.
function breakevenTable(nom, real, keys) {
  const row = new Map(nom.date.map((d, j) => [d, j]));
  const out = { date: [] };
  keys.forEach((k) => (out[k] = []));
  real.date.forEach((d, i) => {
    const j = row.get(d);
    if (j === undefined) return;
    out.date.push(d);
    keys.forEach((k) => {
      const n = nom[k][j], r = real[k][i];
      out[k].push(n === null || r === null ? null : Number((n - r).toFixed(2)));
    });
  });
  return out;
}

// NBER recessions as [start, end) date pairs: from the first recession month to the first month after the last.
function recessionPeriods(t) {
  const out = [];
  t.date.forEach((d, i) => {
    if (t.recession[i] !== 1) return;
    const next = new Date(d + "T00:00:00Z");
    next.setUTCMonth(next.getUTCMonth() + 1);
    const end = next.toISOString().slice(0, 10);
    if (out.length && out[out.length - 1][1] === d) out[out.length - 1][1] = end; // continues the last one
    else out.push([d, end]);
  });
  return out;
}

// Give each daily row its month's core PCE inflation, so the monthly average is that month's value and the
// line covers exactly the breakeven chart's dates. Empty after the latest PCE release (it lags about a month).
function addPce(t, pce) {
  const byMonth = new Map(pce.date.map((d, i) => [d.slice(0, 7), pce.yoy[i]]));
  t.PCE = t.date.map((d) => byMonth.get(d.slice(0, 7)) ?? null);
}

const CHARTS = HAS_REAL ? [...PANELS, BREAKEVEN] : PANELS;

// Each chart's y-range fits its own daily data; dip below 0 only if the data does.
function fullRange(p) {
  const vals = p.series.flatMap((s) => p.table[s.key].filter((v) => v !== null));
  const lo = Math.min(...vals), hi = Math.max(...vals);
  return [lo < 0 ? Math.floor(lo - 0.5) : 0, Math.ceil(hi + 0.5)];
}
const lastDate = (p) => p.table.date[p.table.date.length - 1];

// Country page setup. Core PCE and recession dates load only for countries that use them.
if (PAGE === "country") Promise.all([Promise.all(PANELS.map((p) => loadCsv(p.csv))),
  COUNTRY.pce ? loadCsv("../data/pce.csv") : null, COUNTRY.recessions ? loadCsv("../data/recessions.csv") : null])
.then(([yields, pce, recessions]) => {
  PANELS.forEach((p, i) => (p.table = yields[i]));
  if (recessions) CHARTS.forEach((p) => (p.recessions = recessionPeriods(recessions)));
  if (HAS_REAL) {
    BREAKEVEN.table = breakevenTable(PANELS[0].table, PANELS[1].table, MATCH);
    if (pce) addPce(BREAKEVEN.table, pce);
  }
  CHARTS.forEach((p) => {
    p.avg = average(p.table, PERIOD[FREQ]);
    p.visible = new Set(p.series.map((s) => s.key));
  });

  CHARTS.forEach((p) => (p.yRange = fullRange(p)));
  const [nom, real] = PANELS;

  // Date axis: each chart's own span (from its first date with data), or (shared) from the earliest start to the
  // latest end of the history charts.
  const last = lastDate;
  const shared = [PANELS.map(firstWithData).sort()[0], PANELS.map(last).sort().pop()];
  CHARTS.forEach((p) => (p.xRange = SHARED_X && !p.ownX ? shared : [firstWithData(p), last(p)]));
  CHARTS.forEach((p) => (p.noDataBox = SHARED_X && !p.ownX)); // box over the shared span's dates before p's data

  document.getElementById("asof").textContent = ""; // clears "Loading data..."

  CHARTS.forEach((p) => { wireLegend(p); draw(p); });
  if (SHARED_X && HAS_REAL) { linkZoom(nom, [real]); linkZoom(real, [nom]); }
  CHARTS.filter((p) => p.fitView).forEach((p) => wireRefit(p, SHARED_X && HAS_REAL && !p.ownX));
  if (HAS_REAL) { linkHover(nom, real); linkHover(real, nom); }
  darkQuery.addEventListener("change", () => CHARTS.forEach(draw));
}).catch((e) => {
  document.getElementById("asof").textContent = "Could not load data: " + e.message;
});
