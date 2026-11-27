// AI prompt summary (V4, ChatGPT): apply Gia Khanh and Minh Hoang feedback with explicit rate units/periods, plain-language N/A recovery, category search, compact mobile filters and return-to-top; preserve source data and calculations.
// AI prompt summary (ChatGPT, V3): fix viewport tooltips, source-driven filters including Train, keyboard/table access, explicit units and error handling; preserve CSVs and rate rules.
// GenAI-assisted fixes by ChatGPT: reviewed denominator, missing-data and chart-update logic.
// =====================================================================
// COS30045  Shared Constants & Global Data Store
// File: js/shared-constants.js
// =====================================================================

const margin = { top: 20, right: 56, bottom: 52, left: 195 };
const outerWidth = 680;
const outerHeight = 310;
const userChartOuterHeight = 440; // Dedicated height for 12 road user bars
const innerWidth = outerWidth - margin.left - margin.right;
const innerHeight = outerHeight - margin.top - margin.bottom;
const userInnerHeight = userChartOuterHeight - margin.top - margin.bottom;


const POLICY_SERIES_BREAKS = [
    { year: "2012", label: "2012 VIC Admission Break" },
    { year: "2017", label: "2017 NSW Admission Break" }
];

const REMOTENESS_COLORS = {
    "Major Cities": "#1a365d",
    "Regional": "#2b6cb0",
    "Remote": "#236b70",
    "Other or unknown": "#475569"
};

const BAR_COLORS = [
    "#1a365d",
    "#2b6cb0",
    "#2c7a7b",
    "#6b46c1",
    "#975a16",
    "#c53030",
    "#2f855a",
    "#3182ce",
    "#0f766e",
    "#4a5568",
    "#9b2c2c",
    "#234e52"
];

const normalizeAgeGroup = (val) => {
    const v = String(val || "").trim();
    if (v === "75+" || v === "≥75" || v === ">=75") return "75+";
    if (!v || v === "Missing" || v === "Unknown") return "Unknown";
    return v;
};

const normalizeRemoteness = (val) => {
    const v = String(val || "").trim();
    if (v === "Missing" || v === "Other or unknown" || v === "Other/Unknown" || v === "") {
        return "Other or unknown";
    }
    return v;
};

const normalizeRoadUser = (val) => {
    const v = String(val || "").trim();
    if (v === "Other/Unknown" || v === "Missing" || v === "") return "Other or unknown";
    return v;
};

const DASHBOARD_CATEGORIES = {
    years: ["2011", "2012", "2013", "2014", "2015", "2016", "2017", "2018", "2019", "2020", "2021"],
    remoteness: ["Major Cities", "Regional", "Remote", "Other or unknown"],
    roadUsers: [
        "Car driver",
        "Motorcyclist",
        "Pedal cyclist",
        "Car passenger",
        "Pedestrian",
        "Car unknown position",
        "Other or unknown",
        "Heavy transport driver",
        "Pick-up truck or van occupant",
        "Bus occupant",
        "Heavy transport passenger",
        "Heavy transport unknown position"
    ],
    sex: ["Male", "Female", "Unknown"],
    ageGroups: ["0-7", "8-16", "17-25", "26-39", "40-64", "65-74", "75+", "Unknown"],
    counterparty: [
        "2- or 3- wheeled motor vehicle",
        "Car, pick-up truck or van",
        "Fixed or stationary object",
        "Heavy transport vehicle or bus",
        "Non-collision transport accident",
        "Other and unspecified transport accidents",
        "Other non-motor vehicle",
        "Pedal cycle",
        "Pedestrian or animal",
        "Train"
    ]
};

const globalState = {
    activeSection: "sec-explore",
    metricMode: "counts",
    year: "ALL",
    remoteness: "ALL",
    roadUser: "ALL",
    sex: "ALL",
    age: "ALL",
    counterparty: "ALL"
};

const datasets = {
    masterFilterable: [],
    popRemoteness: [],
    popAgeSex: [],
    ageGroup: [],
    annualTotals: [],
    roadUser: [],
    ageRoadUser: [],
    ageSex: [],
    remoteness: [],
    roadUserCounterparty: []
};

const allocateChartCanvas = (containerId) => {
    const container = d3.select(containerId);
    if (container.empty()) return null;

    let svg = container.select("svg");
    if (svg.empty()) {
        svg = container.append("svg")
            .attr("viewBox", `0 0 ${outerWidth} ${outerHeight}`)
            .attr("preserveAspectRatio", "xMidYMid meet")
            // A group keeps individual marks available to assistive technology.
            .attr("role", "group")
            .attr("aria-labelledby", "title-" + containerId.slice(7) + "-chart")
            .attr("aria-describedby", containerId.slice(1) + "-units");

        const g = svg.append("g")
            .attr("class", "inner-canvas")
            .attr("transform", `translate(${margin.left}, ${margin.top})`);

        g.append("g").attr("class", "grid-line");
        g.append("g").attr("class", "x-axis").attr("transform", `translate(0, ${innerHeight})`);
        g.append("g").attr("class", "y-axis");
        g.append("g").attr("class", "chart-content");
        g.append("g").attr("class", "annotation-layer");
    }

    return svg.select(".inner-canvas");
};

const clearEmptyState = (containerId) => {
    d3.select(containerId).selectAll(".empty-state-text").remove();
    d3.select(containerId + "-status").attr("hidden", true);
};

// GenAI-assisted revision: match denominators to every selected population key.
// ALL years uses sum(cases) / sum(annual populations), a pooled annual rate.
const selectedYears = year => year === "ALL" ? DASHBOARD_CATEGORIES.years : [String(year)];
const sumCompletePopulation = (rows, years, expectedPerYear) => {
    if (!years.every(yr => {
        const group = rows.filter(d => d.year === yr);
        return group.length === expectedPerYear && group.every(d => Number.isFinite(d.population) && d.population > 0);
    })) return 0;
    return d3.sum(rows, d => d.population);
};
const getRemotenessPopulation = (year, remoteness) => {
    if (remoteness === "ALL") return getAgeSexPopulation(year, "ALL", "ALL");
    const years = selectedYears(year);
    const region = normalizeRemoteness(remoteness);
    const rows = datasets.popRemoteness.filter(d => years.includes(d.year) && d.remoteness === region);
    return sumCompletePopulation(rows, years, 1);
};
const getAgeSexPopulation = (year, ageGroup, sex) => {
    const years = selectedYears(year);
    const age = ageGroup === "ALL" ? "ALL" : normalizeAgeGroup(ageGroup);
    // No regional age-by-sex population table is available in this project.
    if (globalState.remoteness !== "ALL" && (age !== "ALL" || sex !== "ALL")) return 0;
    const rows = datasets.popAgeSex.filter(d => years.includes(d.year)
        && (age === "ALL" || d.ageGroup === age) && (sex === "ALL" || d.sex === sex));
    const expected = (age === "ALL" ? 7 : 1) * (sex === "ALL" ? 2 : 1);
    return sumCompletePopulation(rows, years, expected);
};
const getSelectedPopulation = (year = globalState.year) => {
    if (globalState.age !== "ALL" || globalState.sex !== "ALL") {
        return getAgeSexPopulation(year, globalState.age, globalState.sex);
    }
    return getRemotenessPopulation(year, globalState.remoteness);
};
const metricValue = (count, population, isRateMode) =>
    isRateMode ? (population > 0 ? count / population * 100000 : null) : count;
const formatMetric = (value, isRateMode) => value === null ? "N/A" :
    (isRateMode ? value.toFixed(1) : d3.format(",")(value));
