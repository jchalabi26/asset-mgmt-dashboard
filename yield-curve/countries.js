// Country views for the Yield Curve Tracker. The country comes from the address (?country=uk); US is the default.
// Each entry sets the data files, the maturities on each history chart and curve-shape chart, and the page text that
// differs from the US version in index.html (keyed by element id, replacing that element's contents).
// Only the US and UK have real (inflation-linked) yields; the other countries leave out realCsv, real and match,
// and their pages show the nominal curve shape and nominal history only. Menu order: US first, then alphabetical,
// then "Compare countries" (compare.html). yieldType / realType are the one-line notes under each chart on the
// comparison page.

const COUNTRIES = {
  us: {
    name: "United States",
    starts: { nominal: 1961, real: 1999 }, // first year on each history chart (for the list at the top of the page)
    nominalCsv: "../data/us/zero_yields.csv", realCsv: "../data/us/zero_real_yields.csv",
    // 20Y is on the nominal chart because it's the longest maturity the real curve has (no 30Y real yield).
    nominal: [["1Y", "1-year"], ["2Y", "2-year"], ["5Y", "5-year"], ["10Y", "10-year"], ["20Y", "20-year"], ["30Y", "30-year"]],
    real: [["5Y", "5-year"], ["7Y", "7-year"], ["10Y", "10-year"], ["20Y", "20-year"]],
    match: ["5Y", "10Y", "20Y"], // maturities in both tables: the "Matching maturities" set and the breakeven lines
    pce: true, // core PCE inflation line on the breakeven chart
    recessions: true, // NBER recession shading
    refLine: { y: 2, label: "Fed 2% target", lift: 0.13 }, // label sits 13% of the way up to the next gridline
    // Curve-shape charts read the latest date (and a year earlier) straight from the history files.
    curves: {
      nominal: ["1Y", "2Y", "3Y", "5Y", "7Y", "10Y", "15Y", "20Y", "25Y", "30Y"],
      real: ["2Y", "3Y", "5Y", "7Y", "10Y", "15Y", "20Y"],
    },
    yieldType: "Zero-coupon (spot) yields from the Federal Reserve Board's fitted Treasury curve, continuously compounded.",
    realType: "Zero-coupon TIPS real yields from the Federal Reserve Board's fitted TIPS curve (CPI-linked).",
    text: {
    },
  },
  au: {
    name: "Australia",
    starts: { nominal: 1995 }, // first year on each history chart (for the list at the top of the page)
    nominalCsv: "../data/au/yields.csv",
    nominal: [["2Y", "2-year"], ["3Y", "3-year"], ["5Y", "5-year"], ["10Y", "10-year"]],
    curves: {
      nominal: ["2Y", "3Y", "5Y", "10Y"],
    },
    yieldType: "Yields to maturity on Australian government bonds, interpolated by the RBA to fixed maturities.",
    text: {
      subtitle: "Australian Commonwealth Government Bond (ACGB) yields by maturity: nominal (1995 to present).",
      "curve-note": "Yield to maturity at 2 to 10 years.",
      "nom-foot": "Note: yields are represented as monthly averages. Nominal yields are on Australian Commonwealth Government Bonds (ACGBs). The value at the end of each line is the latest reading.",
      sources: "Sources: Reserve Bank of Australia, statistical table F2, Capital Market Yields &ndash; Government Bonds, rba.gov.au/statistics/tables.",
    },
  },
  cn: {
    name: "China",
    starts: { nominal: 2006 }, // first year on each history chart (for the list at the top of the page)
    nominalCsv: "../data/cn/yields.csv",
    nominal: [["3M", "3-month"], ["1Y", "1-year"], ["2Y", "2-year"], ["5Y", "5-year"], ["10Y", "10-year"], ["30Y", "30-year"]],
    curves: {
      nominal: ["3M", "6M", "1Y", "2Y", "3Y", "5Y", "7Y", "10Y", "30Y"],
    },
    yieldType: "Yields to maturity from the MOF-China Government Bond Yield Curve, compiled by ChinaBond.",
    text: {
      subtitle: "China Government Bond (CGB) yields by maturity: nominal (2006 to present).",
      "curve-note": "Yield to maturity at 3 months to 30 years.",
      "nom-foot": "Note: yields are represented as monthly averages. Nominal yields are on China Government Bonds (CGBs). The value at the end of each line is the latest reading.",
      sources: "Sources: Ministry of Finance of the People's Republic of China, MOF-China Government Bond Yield Curve, compiled by China Central Depository &amp; Clearing (ChinaBond), yield.chinabond.com.cn.",
    },
  },
  fr: {
    name: "France",
    starts: { nominal: 2004 }, // first year on each history chart (for the list at the top of the page)
    nominalCsv: "../data/fr/yields.csv",
    nominal: [["1Y", "1-year"], ["3Y", "3-year"], ["5Y", "5-year"], ["10Y", "10-year"], ["30Y", "30-year"]],
    curves: {
      nominal: ["1Y", "3Y", "5Y", "7Y", "10Y", "15Y", "20Y", "25Y", "30Y"],
    },
    yieldType: "Banque de France TEC constant-maturity rates, interpolated between actual OATs.",
    text: {
      subtitle: "French government bond (OAT) yields by maturity: nominal (2004 to present).",
      "curve-note": "Constant-maturity yield to maturity at 1 to 30 years.",
      "nom-foot": "Note: yields are represented as monthly averages. Nominal yields are on French government bonds (OATs). The value at the end of each line is the latest reading.",
      sources: "Sources: Banque de France, Webstat, TEC constant-maturity rates (series FM.D.FR.EUR.FR2.BB.FRMOYTEC1.HSTA to FRMOYTEC30.HSTA), webstat.banque-france.fr.",
    },
  },
  ge: {
    name: "Germany",
    starts: { nominal: 1997 }, // first year on each history chart (for the list at the top of the page)
    nominalCsv: "../data/ge/yields.csv",
    nominal: [["1Y", "1-year"], ["2Y", "2-year"], ["5Y", "5-year"], ["10Y", "10-year"], ["30Y", "30-year"]],
    curves: {
      nominal: ["1Y", "2Y", "3Y", "5Y", "7Y", "10Y", "15Y", "20Y", "25Y", "30Y"],
    },
    yieldType: "Zero-coupon (spot) yields from the Bundesbank's fitted curve (Svensson method).",
    text: {
      subtitle: "German federal government bond (Bund) yields by maturity: nominal (1997 to present).",
      "curve-note": "Zero-coupon (spot) yield by maturity, 1 to 30 years.",
      "nom-foot": "Note: yields are represented as monthly averages. Nominal yields are on German federal government bonds (Bunds). The value at the end of each line is the latest reading.",
      sources: "Sources: Deutsche Bundesbank, term structure of interest rates on listed Federal securities (Svensson method), bundesbank.de.",
    },
  },
  jp: {
    name: "Japan",
    starts: { nominal: 1974 }, // first year on each history chart (for the list at the top of the page)
    nominalCsv: "../data/jp/yields.csv",
    nominal: [["1Y", "1-year"], ["2Y", "2-year"], ["5Y", "5-year"], ["10Y", "10-year"], ["30Y", "30-year"]],
    curves: {
      nominal: ["1Y", "2Y", "3Y", "4Y", "5Y", "6Y", "7Y", "8Y", "9Y", "10Y", "15Y", "20Y", "25Y", "30Y", "40Y"],
    },
    yieldType: "Constant-maturity yields published by Japan's Ministry of Finance (semiannual compounding).",
    text: {
      subtitle: "Japanese Government Bond (JGB) yields by maturity: nominal (1974 to present).",
      "curve-note": "Constant-maturity yield to maturity at 1 to 40 years.",
      "nom-foot": "Note: yields are represented as monthly averages. Nominal yields are on Japanese Government Bonds (JGBs). The value at the end of each line is the latest reading.",
      sources: "Sources: Ministry of Finance Japan, JGB interest rates (constant-maturity yields), mof.go.jp.",
    },
  },
  uk: {
    name: "United Kingdom",
    starts: { nominal: 1979, real: 1985 }, // first year on each history chart (for the list at the top of the page)
    nominalCsv: "../data/uk/yields.csv", realCsv: "../data/uk/real_yields.csv",
    nominal: [["1Y", "1-year"], ["2Y", "2-year"], ["5Y", "5-year"], ["10Y", "10-year"], ["25Y", "25-year"]],
    real: [["5Y", "5-year"], ["7Y", "7-year"], ["10Y", "10-year"], ["20Y", "20-year"], ["25Y", "25-year"]],
    match: ["5Y", "10Y", "25Y"],
    pce: false,
    recessions: false,
    refLine: null,
    curves: {
      nominal: ["1Y", "2Y", "3Y", "5Y", "7Y", "10Y", "15Y", "20Y", "25Y", "30Y", "40Y"],
      real: ["3Y", "5Y", "7Y", "10Y", "15Y", "20Y", "25Y", "30Y", "40Y"],
    },
    yieldType: "Zero-coupon (spot) yields from the Bank of England's fitted gilt curve.",
    realType: "Real spot yields from the Bank of England's index-linked gilt curve (RPI-linked, so breakevens run about 1 point above CPI-based ones).",
    text: {
      subtitle: "UK government bond (gilt) yields by maturity: nominal (1979 to present) and real, inflation-protected (1985 to present).",
      "curve-note": "Zero-coupon (spot) yield by maturity, 1 to 40 years.",
      "real-curve-note": "Index-linked gilt real zero-coupon yield by maturity, 3 to 40 years.",
      "nom-foot": "Note: yields are represented as monthly averages. Nominal yields are on UK government bonds (gilts). The value at the end of each line is the latest reading.",
      "real-foot": "Note: real yields are represented as monthly averages. Real yields are on UK index-linked gilts. The value at the end of each line is the latest reading.",
      "be-foot": "Note: breakevens are represented as monthly averages. Breakeven inflation is represented by nominal yields minus real yields (index-linked gilts). UK index-linked gilts pay out with RPI inflation, which typically runs about 1 point above CPI, so UK breakevens sit higher than CPI-based expectations would. The Bank of England's 2% target is for CPI.",
      sources: "Sources: Bank of England, UK government liability curves (nominal and real spot yields), bankofengland.co.uk/statistics/yield-curves.",
    },
  },
};

const COUNTRY_ID = (() => {
  const id = new URLSearchParams(location.search).get("country");
  return id in COUNTRIES ? id : "us";
})();
// Defaults for the settings nominal-only countries leave out.
const withDefaults = (c) => ({ realCsv: null, real: [], match: [], pce: false, recessions: false, refLine: null, ...c });
const COUNTRY = withDefaults(COUNTRIES[COUNTRY_ID]);
// Which page loaded these scripts (<body data-page>): the yield country page (default), the yield comparison page
// ("compare": compare.html, its own setup in compare.js), or a macro data page (../macro/: "macro" for a country,
// "macro-compare" for the comparison; their own setup in macro.js and macro/compare.js, which reuse the country list
// and the chart code). Only the yield country page runs the yield setup below.
const PAGE = document.body.dataset.page || "country";
const IS_COMPARE = PAGE === "compare" || PAGE === "macro-compare";

// Two-letter codes for hover boxes and line-end labels (Germany's data folder is "ge", but its code is DE).
const CODES = { us: "US", au: "AU", cn: "CN", fr: "FR", ge: "DE", jp: "JP", uk: "UK" };
// One color per country: the palette's categorical slots in fixed order (blue, orange, aqua, yellow, magenta, green,
// violet), US and UK first since they're the default pair. A country keeps its color on every chart.
const COUNTRY_COLORS = {
  us: { light: "#2a78d6", dark: "#3987e5" },
  uk: { light: "#eb6834", dark: "#d95926" },
  au: { light: "#1baf7a", dark: "#199e70" },
  cn: { light: "#eda100", dark: "#c98500" },
  fr: { light: "#e87ba4", dark: "#d55181" },
  ge: { light: "#008300", dark: "#008300" },
  jp: { light: "#6250d6", dark: "#9085e9" },
};

// Country page: fill in this country's text, and drop the real-yield sections if it has none.
if (PAGE === "country") {
  // What the page shows, as a short list under the title: built from the maturities and start years above.
  const maturities = (list) => {
    const keys = list.map((m) => (Array.isArray(m) ? m[0] : m));
    const months = keys.filter((k) => k.endsWith("M")).map((k) => parseInt(k));
    const years = keys.filter((k) => k.endsWith("Y")).map((k) => parseInt(k));
    const join = (xs) => (xs.length > 1 ? xs.slice(0, -1).join(", ") + " and " + xs[xs.length - 1] : String(xs[0]));
    const parts = [];
    if (months.length) parts.push(join(months) + (months.length === 1 && months[0] === 1 ? " month" : " months"));
    if (years.length) parts.push(join(years) + (years.length === 1 && years[0] === 1 ? " year" : " years"));
    return parts.join(" and ");
  };
  const items = COUNTRY.realCsv
    ? [`Nominal and real yield curves for ${COUNTRY.name === "United States" || COUNTRY.name === "United Kingdom" ? "the " : ""}${COUNTRY.name}, today and one year ago`,
       `Nominal yields at ${maturities(COUNTRY.nominal)} (${COUNTRY.starts.nominal} to present), and real yields at ${maturities(COUNTRY.real)} (${COUNTRY.starts.real} to present)`,
       `Breakeven inflation at ${maturities(COUNTRY.match)} (${COUNTRY.starts.real} to present)`]
    : [`Nominal yield curve for ${COUNTRY.name}, today and one year ago`,
       `Nominal yields at ${maturities(COUNTRY.nominal)} (${COUNTRY.starts.nominal} to present)`];
  document.getElementById("intro-note").innerHTML = items.map((t) => `<li>${t}</li>`).join("");
  // How to use the charts. "Matching maturities" only exists where there are real yields.
  const tips = [
    'Use the "Country" menu at the top right to switch countries, or pick "Compare countries" to see the insights side by side',
    "Hover over a chart to see each line's monthly average yield",
    "Click and drag across a chart to zoom in on a period" +
      (COUNTRY.realCsv ? "; the nominal and real history charts zoom together" : ""),
    "Double-click a chart to zoom back out",
    'Click a maturity button to hide or show that line; the "Show all" button brings every line back',
  ];
  if (COUNTRY.realCsv) tips.push('Press the "Matching maturities" button to display the same maturities across both the nominal and real yield charts');
  document.getElementById("howto").innerHTML = tips.map((t) => `<li>${t}</li>`).join("");
  Object.entries(COUNTRY.text).forEach(([id, html]) => (document.getElementById(id).innerHTML = html));
  if (!COUNTRY.realCsv) {
    ["real-curve-card", "real-card", "be-section"].forEach((id) => document.getElementById(id).remove());
    // With one chart of each kind, a shorter curve chart and a taller history chart balance the page.
    document.getElementById("curve-chart").dataset.height = 300;
    document.getElementById("chart").dataset.height = 340;
  }
}

// Country picker (on every page): every country, then the comparison view (compare.html in the same folder).
const picker = document.getElementById("country");
picker.innerHTML = Object.entries(COUNTRIES).map(([id, c]) => `<option value="${id}">${c.name}</option>`).join("") +
  `<option value="compare">Compare countries</option>`;
picker.value = IS_COMPARE ? "compare" : COUNTRY_ID;
picker.addEventListener("change", () => {
  location.href = picker.value === "compare" ? "compare.html" : picker.value === "us" ? "./" : `./?country=${picker.value}`;
});
