// =====================================================================
// COS30045 Data Visualisation - Team DV09_T04 Project Dashboard
// File: js/main.js (Sectional Narrative & Empty State Handling)
// =====================================================================

const margin = { top: 30, right: 25, bottom: 40, left: 50 };
const outerWidth = 600;
const outerHeight = 300;
const innerWidth = outerWidth - margin.left - margin.right;
const innerHeight = outerHeight - margin.top - margin.bottom;

// Official BITRE Administrative Series Breaks Metadata
const POLICY_SERIES_BREAKS = {
    "2012": { year: 2012, label: "Change in admissions 2012 (VIC Exclusion)", nationalCountNote: 37082 },
    "2017": { year: 2017, label: "Change in admissions 2017 (NSW Exclusion)", nationalCountNote: 37151 }
};

const DASHBOARD_CATEGORIES = {
    years: ["2021", "2020", "2019", "2018", "2017", "2016", "2015", "2014", "2013", "2012", "2011"],
    remoteness: ["Major Cities", "Regional", "Remote", "Other or unknown"],
    roadUsers: [
        "Driver", 
        "Driver/Passenger", 
        "Motorcyclist", 
        "Passenger", 
        "Pedal cyclist", 
        "Pedestrian", 
        "Other/Unknown"
    ],
    sex: ["Male", "Female", "Unknown"],
    ageGroups: ["0-7", "8-16", "17-25", "26-39", "40-64", "65-74", "≥75", "Unknown"],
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

// Global Dashboard State Object
const globalState = {
    activeSection: "sec-overview",
    metricMode: "counts", // "counts" vs "rates"
    year: "ALL",
    remoteness: "ALL",
    roadUser: "ALL",
    sex: "ALL",
    age: "ALL",
    counterparty: "ALL"
};

let rawDataset = [];

// Allocate SVG Canvas Containers
const allocateChartCanvas = (containerId, title) => {
    const container = d3.select(containerId);
    if (container.empty()) return;

    const svg = container.append("svg")
        .attr("viewBox", `0 0 ${outerWidth} ${outerHeight}`);

    const innerChart = svg.append("g")
        .attr("class", "inner-canvas")
        .attr("transform", `translate(${margin.left}, ${margin.top})`);

    innerChart.append("rect")
        .attr("class", "canvas-rect")
        .attr("width", innerWidth)
        .attr("height", innerHeight);

    innerChart.append("g").attr("class", "x-axis").attr("transform", `translate(0, ${innerHeight})`);
    innerChart.append("g").attr("class", "y-axis");
    innerChart.append("g").attr("class", "chart-content");

    innerChart.append("text")
        .attr("class", "canvas-text")
        .attr("x", innerWidth / 2)
        .attr("y", innerHeight / 2)
        .text(`[${title}]`);
};

const initChartShells = () => {
    allocateChartCanvas("#chart-trend", "Q1 Line Chart: Trend (Counts/Rates)");
    allocateChartCanvas("#chart-age", "Q2 Column Chart: Age Distribution (Counts/Rates)");
    allocateChartCanvas("#chart-remoteness", "Q3 Bar Chart: Remoteness (Counts/Rates)");
    allocateChartCanvas("#chart-user", "Q4 Bar Chart: Road User Breakdown");
};

// Dynamic Data Pipeline Contract
const updateDashboard = () => {
    const isRateMode = globalState.metricMode === "rates";

    // Update Titles In-Place
    d3.select("#title-trend-chart").text(isRateMode ? "ANNUAL INJURY RATE TREND (PER 100K POPULATION)" : "ANNUAL HOSPITALISED INJURIES (2011–2021)");
    d3.select("#title-age-chart").text(isRateMode ? "INJURY RATE BY AGE GROUP (PER 100K POPULATION)" : "INJURIES BY AGE GROUP");
    d3.select("#title-remoteness-chart").text(isRateMode ? "INJURY RATE BY REMOTENESS (PER 100K POPULATION)" : "INJURIES BY REMOTENESS ZONE");
    d3.select("#title-user-chart").text(isRateMode ? "INJURY RATE BY ROAD USER TYPE (PER 100K)" : "INJURIES BY ROAD USER TYPE");

    // Update KPI Labels In-Place
    d3.select("#kpi-primary-label").text(isRateMode ? "Overall Injury Rate" : "Total Hospitalised Injuries");
    d3.select("#kpi-primary-sub").text(isRateMode ? "Per 100,000 Population" : "Selected Context Volume");

    // Filter Dataset Context
    const filteredData = rawDataset.filter(d => {
        return (globalState.year === "ALL" || d.year === globalState.year) &&
               (globalState.remoteness === "ALL" || d.remoteness === globalState.remoteness) &&
               (globalState.roadUser === "ALL" || d.roadUser === globalState.roadUser) &&
               (globalState.sex === "ALL" || d.sex === globalState.sex) &&
               (globalState.age === "ALL" || d.ageGroup === globalState.age) &&
               (globalState.counterparty === "ALL" || d.counterparty === globalState.counterparty);
    });

    renderKPIs(filteredData, isRateMode);
    renderCharts(filteredData, isRateMode);
};

// KPI Metric Renderer (With Empty State Protection)
const renderKPIs = (data, isRateMode) => {
    if (data.length === 0) {
        // Display placeholder dashes when zero records match filters
        d3.select("#kpi-primary-val").text("N/A");
        d3.select("#kpi-bed-days").text("N/A");
        d3.select("#kpi-male-rate").text("N/A");
        d3.select("#kpi-female-rate").text("N/A");
    } else {
        if (isRateMode) {
            const overallRate = d3.mean(data, d => d.ratePer100k);
            d3.select("#kpi-primary-val").text(overallRate ? overallRate.toFixed(1) : "--");
        } else {
            const totalInjuries = d3.sum(data, d => d.injuries);
            d3.select("#kpi-primary-val").text(d3.format(",")(totalInjuries));
        }

        const avgBedDays = d3.mean(data, d => d.bedDays);
        const maleRate = d3.mean(data.filter(d => d.sex === "Male"), d => d.ratePer100k);
        const femaleRate = d3.mean(data.filter(d => d.sex === "Female"), d => d.ratePer100k);

        d3.select("#kpi-bed-days").text(avgBedDays ? avgBedDays.toFixed(1) : "--");
        d3.select("#kpi-male-rate").text(maleRate ? maleRate.toFixed(1) : "--");
        d3.select("#kpi-female-rate").text(femaleRate ? femaleRate.toFixed(1) : "--");
    }
};

// Chart Content & Empty State Renderer (Week 11 Target)
const renderCharts = (data, isRateMode) => {
    const chartSelectors = ["#chart-trend", "#chart-age", "#chart-remoteness", "#chart-user"];

    if (data.length === 0) {
        // Render Empty State Feedback across all SVG canvases
        chartSelectors.forEach(selector => {
            const canvasText = d3.select(selector).select(".canvas-text");
            if (!canvasText.empty()) {
                canvasText.text("No hospitalisation data available for the selected filter combination");
            }
        });
    }
};

// Interactivity & Event Handlers
const setupInteractivity = () => {

    // Section Switcher Listener (Overview -> Demographics -> Remoteness -> Glossary)
    d3.selectAll(".view-switcher .tab-btn").on("click", function() {
        const targetView = d3.select(this).attr("data-view");
        globalState.activeSection = targetView;

        d3.selectAll(".view-switcher .tab-btn").classed("active", false).attr("aria-selected", false);
        d3.select(this).classed("active", true).attr("aria-selected", true);

        d3.selectAll(".dashboard-section").classed("active", false);
        d3.select(`#${targetView}`).classed("active", true);
    });

    // In-Place Metric Toggle Listener
    d3.selectAll(".metric-toggle-group .btn-toggle").on("click", function() {
        const selectedMode = d3.select(this).attr("data-mode");
        globalState.metricMode = selectedMode;

        d3.selectAll(".metric-toggle-group .btn-toggle").classed("active", false);
        d3.select(this).classed("active", true);

        updateDashboard();
    });

    // Year Dropdown Listener
    d3.select("#filter-year").on("change", function() {
        globalState.year = this.value;
        updateDashboard();
    });

    // Global Filter Dropdown Listeners
    const filterBindings = [
        { id: "#filter-remoteness", key: "remoteness" },
        { id: "#filter-roaduser", key: "roadUser" },
        { id: "#filter-sex", key: "sex" },
        { id: "#filter-age", key: "age" },
        { id: "#filter-counterparty", key: "counterparty" }
    ];

    filterBindings.forEach(binding => {
        d3.select(binding.id).on("change", function() {
            globalState[binding.key] = this.value;
            updateDashboard();
        });
    });

    // Reset Filters Button
    d3.select("#btn-reset-filters").on("click", () => {
        globalState.metricMode = "counts";
        globalState.year = "ALL";
        globalState.remoteness = "ALL";
        globalState.roadUser = "ALL";
        globalState.sex = "ALL";
        globalState.age = "ALL";
        globalState.counterparty = "ALL";

        d3.selectAll(".metric-toggle-group .btn-toggle").classed("active", false);
        d3.select("#btn-mode-counts").classed("active", true);

        d3.select("#filter-year").property("value", "ALL");
        d3.select("#filter-remoteness").property("value", "ALL");
        d3.select("#filter-roaduser").property("value", "ALL");
        d3.select("#filter-sex").property("value", "ALL");
        d3.select("#filter-age").property("value", "ALL");
        d3.select("#filter-counterparty").property("value", "ALL");

        updateDashboard();
    });
};

initChartShells();
setupInteractivity();
updateDashboard();