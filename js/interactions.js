// =====================================================================
// COS30045 Interactions, Handlers & Tooltips
// File: js/interactions.js
// =====================================================================

// Master Filter Engine
const filterMasterRecords = () => {
    return datasets.masterFilterable.filter(d => {
        return (globalState.year === "ALL" || d.year === globalState.year) &&
               (globalState.remoteness === "ALL" || d.remoteness === globalState.remoteness) &&
               (globalState.roadUser === "ALL" || d.roadUser === globalState.roadUser) &&
               (globalState.sex === "ALL" || d.sex === globalState.sex) &&
               (globalState.age === "ALL" || d.ageGroup === globalState.age) &&
               (globalState.counterparty === "ALL" || d.counterparty === globalState.counterparty);
    });
};

const hasActiveMultiFilters = () => {
    return globalState.remoteness !== "ALL" || globalState.roadUser !== "ALL" ||
           globalState.sex !== "ALL" || globalState.age !== "ALL" || globalState.counterparty !== "ALL";
};

const isMissingPopulationDenominator = (sexOverride = globalState.sex) => {
    return globalState.metricMode === "rates" &&
           globalState.remoteness !== "ALL" &&
           (globalState.age !== "ALL" || sexOverride !== "ALL");
};

// Core Dashboard Render Controller
const updateDashboard = () => {
    const isRateMode = globalState.metricMode === "rates";
    const filteredMaster = filterMasterRecords();

    // In-Place Title Updates
    d3.select("#title-trend-chart").text(isRateMode ? "ANNUAL INJURY RATE TREND (PER 100K POPULATION)" : "ANNUAL HOSPITALISED INJURIES (2011–2021)");
    d3.select("#title-age-chart").text(isRateMode ? "INJURY RATE BY AGE GROUP (PER 100K POPULATION)" : "INJURIES BY AGE GROUP");
    d3.select("#title-remoteness-chart").text(isRateMode ? "INJURY RATE BY REMOTENESS (PER 100K POPULATION)" : "INJURIES BY REMOTENESS ZONE");
    d3.select("#title-user-chart").text(isRateMode ? "INJURY RATE BY ROAD USER TYPE (PER 100K)" : "INJURIES BY ROAD USER TYPE");

    // In-Place KPI Card Label Updates
    d3.select("#kpi-primary-label").text(isRateMode ? "Overall Injury Rate" : "Total Hospitalised Injuries");
    d3.select("#kpi-primary-sub").text(isRateMode ? "Per 100,000 Population" : "Selected Context Volume");

    renderKPIs(filteredMaster, isRateMode);
    renderTrendLineChart(filteredMaster, isRateMode);
    renderAgeColumnChart(filteredMaster, isRateMode);
    renderRemotenessBarChart(filteredMaster, isRateMode);
    renderRoadUserBarChart(filteredMaster, isRateMode);
};

// KPI Render Logic
const renderKPIs = (data, isRateMode) => {
    const totalInjuries = d3.sum(data, d => d.hospitalisations);

    if (data.length === 0 || totalInjuries === 0) {
        d3.select("#kpi-primary-val").text("N/A");
        d3.select("#kpi-bed-days").text("N/A");
        d3.select("#kpi-male-rate").text("N/A");
        d3.select("#kpi-female-rate").text("N/A");
        return;
    }

    const totalBedDays = d3.sum(data, d => d.bedDays);

    const pop = getAgeSexPopulation(globalState.year, globalState.age, globalState.sex);

    if (isRateMode) {
        if (isMissingPopulationDenominator()) {
            d3.select("#kpi-primary-val").text("N/A");
            d3.select("#kpi-primary-sub").text("No matching population data");
        } else {
            const rate = pop > 0 ? ((totalInjuries / pop) * 100000).toFixed(1) : "0.0";
            d3.select("#kpi-primary-val").text(rate);
            d3.select("#kpi-primary-sub").text("Per 100,000 Population");
        }
    } else {
        d3.select("#kpi-primary-val").text(d3.format(",")(totalInjuries));
        d3.select("#kpi-primary-sub").text("Selected Context Volume");
    }

    d3.select("#kpi-bed-days").text(d3.format(",")(totalBedDays));

    const maleInjuries = d3.sum(data.filter(d => d.sex === "Male"), d => d.hospitalisations);
    const femaleInjuries = d3.sum(data.filter(d => d.sex === "Female"), d => d.hospitalisations);

    const malePop = getAgeSexPopulation(globalState.year, globalState.age, "Male");
    const femalePop = getAgeSexPopulation(globalState.year, globalState.age, "Female");

    const maleRate = isMissingPopulationDenominator("Male")
        ? "N/A"
        : (malePop > 0 ? ((maleInjuries / malePop) * 100000).toFixed(1) : "0.0");
    const femaleRate = isMissingPopulationDenominator("Female")
        ? "N/A"
        : (femalePop > 0 ? ((femaleInjuries / femalePop) * 100000).toFixed(1) : "0.0");

    d3.select("#kpi-male-rate").text(maleRate);
    d3.select("#kpi-female-rate").text(femaleRate);
};

// Tooltip Controllers
const showTooltip = (event, htmlContent) => {
    let tooltip = d3.select("#d3-tooltip");
    if (tooltip.empty()) {
        tooltip = d3.select("body").append("div").attr("id", "d3-tooltip").attr("class", "d3-tooltip");
    }
    tooltip.interrupt()
        .html(htmlContent)
        .style("left", (event.pageX + 14) + "px")
        .style("top", (event.pageY - 28) + "px")
        .style("opacity", 1);
};

const moveTooltip = (event) => {
    const tooltip = d3.select("#d3-tooltip");
    if (!tooltip.empty()) {
        tooltip
            .style("left", (event.pageX + 14) + "px")
            .style("top", (event.pageY - 28) + "px");
    }
};

const hideTooltip = () => {
    const tooltip = d3.select("#d3-tooltip");
    if (!tooltip.empty()) {
        tooltip.interrupt().style("opacity", 0);
    }
};

// Zero-Record Empty State Safeguard
const renderEmptyState = (containerId) => {
    const g = d3.select(containerId).select(".inner-canvas");
    if (g.empty()) return;

    g.select(".chart-content").selectAll("*").remove();
    g.select(".annotation-layer").selectAll("*").remove();
    g.selectAll(".empty-state-text").remove();

    g.append("text")
        .attr("class", "empty-state-text")
        .attr("x", innerWidth / 2)
        .attr("y", innerHeight / 2)
        .attr("text-anchor", "middle")
        .text("No hospitalisation data available for the selected filter combination");
};

// Helper to activate a storyboard tab
const activateTab = (tabButtonNode) => {
    const btn = d3.select(tabButtonNode);
    const targetView = btn.attr("data-view");
    if (!targetView) return;

    globalState.activeSection = targetView;

    d3.selectAll(".view-switcher .tab-btn")
        .classed("active", false)
        .attr("aria-selected", false);

    btn.classed("active", true)
        .attr("aria-selected", true);

    d3.selectAll(".dashboard-section").classed("active", false);
    d3.select(`#${targetView}`).classed("active", true);
};

// Event Handlers & Interactivity Bindings
const setupInteractivity = () => {
    // Navigation Section Tabs (Click + Keyboard)
    const tabNodes = d3.selectAll(".view-switcher .tab-btn").nodes();

    d3.selectAll(".view-switcher .tab-btn")
        .on("click", function() {
            activateTab(this);
        })
        .on("keydown", function(event) {
            const currentIndex = tabNodes.indexOf(this);
            if (event.key === "ArrowRight") {
                event.preventDefault();
                const next = tabNodes[(currentIndex + 1) % tabNodes.length];
                next.focus();
                activateTab(next);
            } else if (event.key === "ArrowLeft") {
                event.preventDefault();
                const prev = tabNodes[(currentIndex - 1 + tabNodes.length) % tabNodes.length];
                prev.focus();
                activateTab(prev);
            } else if (event.key === "Enter" || event.key === " ") {
                event.preventDefault();
                activateTab(this);
            }
        });

    // Metric Mode Toggle Switch
    d3.selectAll(".metric-toggle-group .btn-toggle").on("click", function() {
        const selectedMode = d3.select(this).attr("data-mode");
        globalState.metricMode = selectedMode;

        d3.selectAll(".metric-toggle-group .btn-toggle")
            .classed("active", false)
            .attr("aria-pressed", false);

        d3.select(this)
            .classed("active", true)
            .attr("aria-pressed", true);

        updateDashboard();
    });

    // Dropdown Filters
    const filterBindings = [
        { id: "#filter-year", key: "year" },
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

    // Reset Button
    d3.select("#btn-reset-filters").on("click", () => {
        globalState.metricMode = "counts";
        globalState.year = "ALL";
        globalState.remoteness = "ALL";
        globalState.roadUser = "ALL";
        globalState.sex = "ALL";
        globalState.age = "ALL";
        globalState.counterparty = "ALL";

        d3.selectAll(".metric-toggle-group .btn-toggle")
            .classed("active", false)
            .attr("aria-pressed", false);
        d3.select("#btn-mode-counts")
            .classed("active", true)
            .attr("aria-pressed", true);

        filterBindings.forEach(binding => {
            d3.select(binding.id).property("value", "ALL");
        });

        updateDashboard();
    });
};