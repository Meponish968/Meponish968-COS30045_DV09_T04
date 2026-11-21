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


const POPULATION_BY_YEAR = {
    "2011": 22340024, "2012": 22723626, "2013": 23117352, "2014": 23460676,
    "2015": 23815995, "2016": 24190907, "2017": 24598933, "2018": 24982688,
    "2019": 25364307, "2020": 25655289, "2021": 25688079
};

const POLICY_SERIES_BREAKS = [
    { year: "2012", label: "2012 VIC Admission Break" },
    { year: "2017", label: "2017 NSW Admission Break" }
];

const REMOTENESS_COLORS = {
    "Major Cities": "#1a365d",
    "Regional": "#2b6cb0",
    "Remote": "#c53030",
    "Other or unknown": "#6b46c1"
};

const BAR_COLORS = [
    "#1a365d",
    "#2b6cb0",
    "#2c7a7b",
    "#6b46c1",
    "#b7791f",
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
        "Pedestrian or animal"
    ]
};

const globalState = {
    activeSection: "sec-overview",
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
            .attr("preserveAspectRatio", "xMidYMid meet");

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
};

const getRemotenessPopulation = (year, remoteness) => {
    const targetYears = year === "ALL" ? DASHBOARD_CATEGORIES.years : [year];
    const normRem = remoteness === "ALL" ? "ALL" : normalizeRemoteness(remoteness);

    if (normRem === "ALL") {
        if (datasets.popRemoteness.length > 0) {
            const sum = d3.sum(
                datasets.popRemoteness.filter(d => targetYears.includes(d.year)),
                d => d.population
            );
            if (sum > 0) return sum;
        }
        return d3.sum(targetYears, yr => POPULATION_BY_YEAR[yr] || 25688079);
    }

    if (datasets.popRemoteness.length > 0) {
        const sum = d3.sum(
            datasets.popRemoteness.filter(d => targetYears.includes(d.year) && d.remoteness === normRem),
            d => d.population
        );
        if (sum > 0) return sum;
    }

    return 0;
};

const getAgeSexPopulation = (year, ageGroup, sex) => {
    if (globalState.remoteness !== "ALL" && (ageGroup !== "ALL" || sex !== "ALL")) {
        return 0;
    }

    const targetYears = year === "ALL" ? DASHBOARD_CATEGORIES.years : [year];
    const normAge = ageGroup === "ALL" ? "ALL" : normalizeAgeGroup(ageGroup);

    if (datasets.popAgeSex.length > 0) {
        let filtered = datasets.popAgeSex.filter(d => targetYears.includes(d.year));
        if (normAge !== "ALL") filtered = filtered.filter(d => d.ageGroup === normAge);
        if (sex !== "ALL") filtered = filtered.filter(d => d.sex === sex);
        const sum = d3.sum(filtered, d => d.population);
        if (sum > 0) return sum;
    }

    return d3.sum(targetYears, yr => POPULATION_BY_YEAR[yr] || 25688079);
};