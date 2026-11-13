// =====================================================================
// COS30045 Data Visualisation - Team DV09_T04 Project Dashboard
// File: js/main.js (Dynamic Data-Agnostic Baseline Skeleton)
// =====================================================================

// 1. Swinburne Canvas Margins & Inner Dimensions (Dufour & Meeks Standard)
const margin = { top: 30, right: 25, bottom: 40, left: 50 };
const outerWidth = 500;
const outerHeight = 260;
const innerWidth = outerWidth - margin.left - margin.right;
const innerHeight = outerHeight - margin.top - margin.bottom;

// 2. Official BITRE Administrative Series Breaks & Category Metadata
const POLICY_SERIES_BREAKS = {
    "2012": {
        year: 2012,
        label: "Change in admissions 2012 (VIC Emergency Observation Exclusion)",
        nationalCountNote: 37082
    },
    "2017": {
        year: 2017,
        label: "Change in admissions 2017 (NSW Emergency Observation Exclusion)",
        nationalCountNote: 37151
    }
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

// 3. Global Dashboard State Object
const globalState = {
    activeView: "view-injuries",
    year: "ALL",
    remoteness: "ALL",
    roadUser: "ALL",
    sex: "ALL",
    age: "ALL",
    counterparty: "ALL"
};

// Raw Dataset Store (Populated dynamically via d3.csv in Week 11)
let rawDataset = [];

// 4. Helper to Allocate SVG Bounding Canvas Shells
const allocateChartCanvas = (containerId, title) => {
    const container = d3.select(containerId);
    if (container.empty()) return;

    const svg = container.append("svg")
        .attr("viewBox", `0 0 ${outerWidth} ${outerHeight}`);

    const innerChart = svg.append("g")
        .attr("class", "inner-canvas")
        .attr("transform", `translate(${margin.left}, ${margin.top})`);

    // Canvas Bounding Box Frame
    innerChart.append("rect")
        .attr("class", "canvas-rect")
        .attr("width", innerWidth)
        .attr("height", innerHeight);

    // Reserved Node Groups for D3 Scale & Chart Content Binding (Week 11 Target)
    innerChart.append("g").attr("class", "x-axis").attr("transform", `translate(0, ${innerHeight})`);
    innerChart.append("g").attr("class", "y-axis");
    innerChart.append("g").attr("class", "chart-content");

    // Placeholder Canvas Label
    innerChart.append("text")
        .attr("class", "canvas-text")
        .attr("x", innerWidth / 2)
        .attr("y", innerHeight / 2)
        .text(`[${title}]`);
};

// 5. Initialize All 7 Dedicated Chart Shells Across Views
const initAllChartShells = () => {
    // Tab 1 (Hospitalised Injuries - Absolute Counts)
    allocateChartCanvas("#chart-trend-count", "Q1 Line Chart: Trend 2011–2021");
    allocateChartCanvas("#chart-remoteness-count", "Q3 Horizontal Bar: Remoteness");
    allocateChartCanvas("#chart-age-count", "Q2 Column Chart: Age Distribution");
    allocateChartCanvas("#chart-user-count", "Q4 Donut Chart: Road User Types");

    // Tab 2 (Hospitalised Injury Rates - Per 100k Population)
    allocateChartCanvas("#chart-trend-rate", "Q1 Line Chart: Rate Trend per 100k");
    allocateChartCanvas("#chart-remoteness-rate", "Q3 Bar Chart: Rate by Remoteness");
    allocateChartCanvas("#chart-age-rate", "Q2 Column Chart: Rate by Age Group");
};

// 6. Dynamic Data Pipeline Contract (Ready for d3.csv connection)
const updateDashboard = () => {
    // A. Filter dataset according to globalState parameters
    const filteredData = rawDataset.filter(d => {
        return (globalState.year === "ALL" || d.year === globalState.year) &&
               (globalState.remoteness === "ALL" || d.remoteness === globalState.remoteness) &&
               (globalState.roadUser === "ALL" || d.roadUser === globalState.roadUser) &&
               (globalState.sex === "ALL" || d.sex === globalState.sex) &&
               (globalState.age === "ALL" || d.ageGroup === globalState.age) &&
               (globalState.counterparty === "ALL" || d.counterparty === globalState.counterparty);
    });

    console.log("State Changed -> Pipeline Triggered. Filtered Records:", filteredData.length);

    // B. Render KPI Cards dynamically
    renderKPIs(filteredData);

    // C. Re-render active D3 charts
    renderCharts(filteredData);
};

// KPI Metric Renderer Contract
const renderKPIs = (data) => {
    if (data.length === 0) {
        // Display placeholder dashes when dataset is not yet loaded
        d3.select("#kpi-total-count").text("--");
        d3.select("#kpi-bed-days").text("--");
        d3.select("#kpi-national-rate").text("--");
        d3.select("#kpi-male-rate").text("--");
        d3.select("#kpi-female-rate").text("--");
    } else {
        // Dynamic aggregation logic for Week 11 data load
        const totalInjuries = d3.sum(data, d => d.injuries);
        const avgBedDays = d3.mean(data, d => d.bedDays);
        const nationalRate = d3.mean(data, d => d.ratePer100k);
        const maleRate = d3.mean(data.filter(d => d.sex === "Male"), d => d.ratePer100k);
        const femaleRate = d3.mean(data.filter(d => d.sex === "Female"), d => d.ratePer100k);

        d3.select("#kpi-total-count").text(d3.format(",")(totalInjuries));
        d3.select("#kpi-bed-days").text(avgBedDays ? avgBedDays.toFixed(1) : "--");
        d3.select("#kpi-national-rate").text(nationalRate ? nationalRate.toFixed(1) : "--");
        d3.select("#kpi-male-rate").text(maleRate ? maleRate.toFixed(1) : "--");
        d3.select("#kpi-female-rate").text(femaleRate ? femaleRate.toFixed(1) : "--");
    }
};

// D3 Chart Drawing Contract (Target for Week 11 data binding)
const renderCharts = (data) => {
    // In Week 11: Bind filteredData array into the reserved .chart-content groups
};

// 7. Interactivity & Event Handlers
const setupDashboardInteractivity = () => {

    // Main View Switcher Tabs (Injuries vs Rates vs Glossary)
    d3.selectAll(".view-switcher .tab-btn").on("click", function() {
        const targetView = d3.select(this).attr("data-view");
        globalState.activeView = targetView;

        d3.selectAll(".view-switcher .tab-btn").classed("active", false);
        d3.select(this).classed("active", true);

        d3.selectAll(".dashboard-view").classed("active", false);
        d3.select(`#${targetView}`).classed("active", true);

        updateDashboard();
    });

    // Year Dropdown & Dynamic Year Badge Synchronization
    d3.select("#filter-year").on("change", function() {
        globalState.year = this.value;
        d3.select("#display-year-badge").text(globalState.year === "ALL" ? "ALL" : globalState.year);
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

    // Reset Filters Button Listener
    d3.select("#btn-reset-filters").on("click", () => {
        globalState.year = "ALL";
        globalState.remoteness = "ALL";
        globalState.roadUser = "ALL";
        globalState.sex = "ALL";
        globalState.age = "ALL";
        globalState.counterparty = "ALL";

        // Reset Dropdown UI Elements
        d3.select("#filter-year").property("value", "ALL");
        d3.select("#filter-remoteness").property("value", "ALL");
        d3.select("#filter-roaduser").property("value", "ALL");
        d3.select("#filter-sex").property("value", "ALL");
        d3.select("#filter-age").property("value", "ALL");
        d3.select("#filter-counterparty").property("value", "ALL");
        
        // Reset Dynamic Year Badge UI
        d3.select("#display-year-badge").text("ALL");

        updateDashboard();
    });
};

// 8. Execution Pipeline Call
initAllChartShells();
setupDashboardInteractivity();
updateDashboard(); // Initial state synchronization