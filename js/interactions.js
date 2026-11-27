// AI prompt summary (V4, ChatGPT): apply Gia Khanh and Minh Hoang feedback with explicit rate units/periods, plain-language N/A recovery, category search, compact mobile filters and return-to-top; preserve source data and calculations.
// AI prompt summary (ChatGPT, V3): fix viewport tooltips, source-driven filters including Train, keyboard/table access, explicit units and error handling; preserve CSVs and rate rules.
// GenAI-assisted fixes by ChatGPT: reviewed denominator, missing-data and chart-update logic.
// =====================================================================
// COS30045 Interactions, Handlers & Tooltips
// File: js/interactions.js
// =====================================================================

// Master Filter Engine
const filterMasterRecords = ({ ignoreYear = false } = {}) => {
    return datasets.masterFilterable.filter(d => {
        return (ignoreYear || globalState.year === "ALL" || d.year === globalState.year) &&
               (globalState.remoteness === "ALL" || d.remoteness === globalState.remoteness) &&
               (globalState.roadUser === "ALL" || d.roadUser === globalState.roadUser) &&
               (globalState.sex === "ALL" || d.sex === globalState.sex) &&
               (globalState.age === "ALL" || d.ageGroup === globalState.age) &&
               (globalState.counterparty === "ALL" || d.counterparty === globalState.counterparty);
    });
};

// Core Dashboard Render Controller
const updateDashboard = () => {
    const isRateMode = globalState.metricMode === "rates";
    hideTooltip();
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
    renderTrendLineChart(filterMasterRecords({ ignoreYear: true }), isRateMode);
    renderAgeColumnChart(filteredMaster, isRateMode);
    renderRemotenessBarChart(filteredMaster, isRateMode);
    renderRoadUserBarChart(filteredMaster, isRateMode);
    if (typeof renderResidenceSlope === "function") renderResidenceSlope(filteredMaster);
    if (typeof updateNarrative === "function") updateNarrative(filteredMaster, isRateMode);
    d3.select("#dashboard-update-status").text(`Filters applied · ${globalState.year === "ALL" ? "2011–2021" : globalState.year} · ${isRateMode ? "Rates per 100,000" : "Raw Counts"}`);
};

// KPI Render Logic
const renderKPIs = (data, isRateMode) => {
    const totalInjuries = d3.sum(data, d => d.hospitalisations);
    d3.selectAll(".gender-rate-unit").text("Hospitalisations per 100,000 residents");
    d3.selectAll(".gender-rate-period").text(globalState.year === "ALL"
        ? "2011–2021 · annual rate across these years" : globalState.year);

    if (data.length === 0) {
        d3.select("#kpi-primary-val").text("N/A");
        d3.select("#kpi-bed-days").text("N/A");
        d3.select("#kpi-male-rate").text("N/A");
        d3.select("#kpi-female-rate").text("N/A");
        d3.selectAll(".gender-rate-explanation").text("No matching hospitalisation records for this selection.");
        return;
    }

    const totalBedDays = d3.sum(data, d => d.bedDays);

    const pop = getSelectedPopulation();
    d3.select("#kpi-primary-val").text(formatMetric(metricValue(totalInjuries, pop, isRateMode), isRateMode));
    d3.select("#kpi-primary-sub").text(isRateMode
        ? (pop > 0 ? (globalState.year === "ALL" ? "Annual rate across 2011–2021 · per 100,000 residents" : "Per 100,000 residents") : "N/A: matching population figures are unavailable")
        : "Selected Context Volume");
    const bedDaysMissing = d3.sum(data, d => d.bedDaysMissingCount || 0);
    d3.select("#kpi-bed-days").text(d3.format(",")(totalBedDays));
    d3.select("#kpi-bed-days-note").text(bedDaysMissing > 0
        ? `Recorded bed days; ${bedDaysMissing} source values missing` : "Total recorded bed days");
    const sexRate = sex => {
        if (globalState.sex !== "ALL" && globalState.sex !== sex) return "N/A";
        const rows = data.filter(d => d.sex === sex);
        if (!rows.length) return "N/A";
        return formatMetric(metricValue(d3.sum(rows, d => d.hospitalisations),
            getAgeSexPopulation(globalState.year, globalState.age, sex), true), true);
    };
    const maleRate = sexRate("Male");
    const femaleRate = sexRate("Female");

    d3.select("#kpi-male-rate").text(maleRate);
    d3.select("#kpi-female-rate").text(femaleRate);
    ["Male", "Female"].forEach(sex => {
        const rows = data.filter(row => row.sex === sex);
        const explanation = globalState.sex !== "ALL" && globalState.sex !== sex ? "Excluded by the Sex filter." :
            !rows.length ? "No matching hospitalisation records." :
            getAgeSexPopulation(globalState.year, globalState.age, sex) <= 0
                ? "Matching population figures are unavailable. N/A does not mean zero cases." : "";
        d3.select(`#${sex.toLowerCase()}-rate-explanation`).text(explanation);
    });
};

// GenAI-assisted V3: fixed-position tooltips use viewport coordinates, not page coordinates.
// Clamp all four edges, including when zooming or focusing a mark near the viewport edge.
const tooltipPosition = (x, y, width, height, viewportWidth, viewportHeight) => {
    const gap = 8;
    const maxX = Math.max(gap, viewportWidth - width - gap);
    const maxY = Math.max(gap, viewportHeight - height - gap);
    const left = x + 14 + width > viewportWidth - gap ? x - width - 14 : x + 14;
    const top = y + 14 + height > viewportHeight - gap ? y - height - 14 : y + 14;
    return { left: Math.max(gap, Math.min(left, maxX)), top: Math.max(gap, Math.min(top, maxY)) };
};
const positionTooltip = event => {
    const tooltip = d3.select("#d3-tooltip");
    const node = tooltip.node();
    if (!node) return;
    const anchor = event.currentTarget?.getBoundingClientRect?.();
    const x = Number.isFinite(event.clientX) ? event.clientX : (anchor?.left || 0) + (anchor?.width || 0) / 2;
    const y = Number.isFinite(event.clientY) ? event.clientY : (anchor?.top || 0) + (anchor?.height || 0) / 2;
    const rect = node.getBoundingClientRect();
    const position = tooltipPosition(x, y, rect.width, rect.height,
        document.documentElement.clientWidth, document.documentElement.clientHeight);
    tooltip.style("left", position.left + "px").style("top", position.top + "px");
};

// Tooltip Controllers
const showTooltip = (event, htmlContent) => {
    let tooltip = d3.select("#d3-tooltip");
    if (tooltip.empty()) {
        tooltip = d3.select("body").append("div").attr("id", "d3-tooltip").attr("class", "d3-tooltip").attr("role", "tooltip");
    }
    tooltip.interrupt()
        .html(htmlContent)
        .attr("aria-hidden", "false")
        .style("opacity", 1);
    positionTooltip(event);
};

const moveTooltip = (event) => {
    const tooltip = d3.select("#d3-tooltip");
    if (!tooltip.empty()) {
        positionTooltip(event);
    }
};

const hideTooltip = () => {
    const tooltip = d3.select("#d3-tooltip");
    if (!tooltip.empty()) {
        tooltip.interrupt().style("opacity", 0).attr("aria-hidden", "true");
    }
};

const syncTooltipOnViewportChange = () => {
    const active = document.activeElement;
    if (active?.matches(".point-marker, .bar-element")) {
        // Tab may scroll a focused SVG mark into view after its focus event.
        // Reposition instead of hiding that keyboard user's tooltip.
        positionTooltip({ currentTarget: active });
    } else {
        hideTooltip();
    }
};

// GenAI-assisted accessibility: marks are focusable, named, and expose the same values
// as pointer tooltips. Escape dismisses the tooltip; Tab continues normal navigation.
const accessibleMarks = (selection, label) => {
    selection.attr("tabindex", 0).attr("role", "img")
        .attr("aria-label", label)
        .on("focus.accessibility", function(event, datum) {
            // text(), rather than interpolated HTML, keeps source category labels literal.
            const safeText = document.createElement("span");
            safeText.textContent = label(datum);
            showTooltip(event, safeText.innerHTML);
        })
        .on("blur.accessibility", hideTooltip)
        .on("keydown.accessibility", event => {
            if (event.key === "Escape") { event.preventDefault(); hideTooltip(); }
        });
};
const chartValueLabel = (category, datum, isRateMode) =>
    `${category}: ${formatMetric(datum.value, isRateMode)} ${isRateMode ? "hospitalisations per 100,000 residents" : "recorded hospitalisations"}`;

// Tables share the chart's computed values, including N/A, and survive chart empty states.
// Details stays open across updates so keyboard users do not lose their place.
const renderChartTable = (containerId, rows, categoryKey, categoryLabel, isRateMode, hasRecords) => {
    const id = containerId.slice(1);
    const region = d3.select(`#${id}-table-region`);
    const unit = isRateMode ? "Hospitalisations per 100,000 residents" : "Recorded hospitalisations";
    const scope = id === "chart-trend" ? "2011–2021; year selection highlights a point" :
        (globalState.year === "ALL" ? "2011–2021 combined" : globalState.year);
    region.select("caption").text(`${categoryLabel} · ${scope} · ${isRateMode && globalState.year === "ALL" && id !== "chart-trend" ? "Annual rate across these years. " : ""}Other active filters apply.`);
    region.select(".table-metric-heading").text(unit);
    region.select(".table-status").text(!hasRecords ? "No hospitalisation data available for the selected filter combination." :
        "N/A means there are no matching records or the population figures needed to calculate a rate are unavailable. It does not mean zero cases.");
    const body = region.select("tbody");
    body.selectAll("tr").remove();
    if (!hasRecords) return;
    rows.forEach(row => {
        const tr = body.append("tr");
        tr.append("th").attr("scope", "row").text(row[categoryKey]);
        tr.append("td").text(formatMetric(row.value, isRateMode));
    });
};

// Zero-Record Empty State Safeguard
const renderEmptyState = (containerId, message = "No hospitalisation data available for the selected filter combination") => {
    hideTooltip();
    const unavailableRate = message.startsWith("N/A");
    const notice = d3.select(containerId + "-status");
    notice.attr("hidden", null);
    notice.select("p").text(unavailableRate ? rateUnavailableExplanation(containerId) :
        "No hospitalisation records match these filters. Try choosing Select All for one or more filters. Missing records do not confirm zero cases.");
    notice.select("button").attr("hidden", unavailableRate ? null : true);
    const g = d3.select(containerId).select(".inner-canvas");
    if (g.empty()) return;

    g.selectAll("*").interrupt();
    g.select(".chart-content").selectAll("*").remove();
    g.select(".x-axis").selectAll("*").remove();
    g.select(".y-axis").selectAll("*").remove();
    g.select(".grid-line").selectAll("*").remove();
    g.select(".annotation-layer").selectAll("*").remove();
    g.selectAll(".empty-state-text").remove();

    g.append("text")
        .attr("class", "empty-state-text")
        .attr("x", innerWidth / 2)
        .attr("y", innerHeight / 2)
        .attr("text-anchor", "middle")
        .attr("textLength", innerWidth - 12)
        .attr("lengthAdjust", "spacingAndGlyphs")
        .text(unavailableRate ? "N/A: rate unavailable for this selection" : message);
};

// V4 feedback: explain missing population figures beside the chart, with a next step.
const rateUnavailableExplanation = containerId => {
    if (globalState.remoteness !== "ALL" && (globalState.age !== "ALL" || globalState.sex !== "ALL" || containerId === "#chart-age")) {
        return "N/A: hospitalisation records are available, but the population table does not combine this residence area with age or sex. A rate cannot be calculated. View Raw Counts to see recorded cases.";
    }
    if (containerId === "#chart-remoteness" && (globalState.age !== "ALL" || globalState.sex !== "ALL")) {
        return "N/A: population figures by residence area are not available for the selected age or sex. View Raw Counts to compare recorded cases.";
    }
    return "N/A: hospitalisation records are available, but matching population figures are unavailable for these filters. A rate cannot be calculated. View Raw Counts to see recorded cases.";
};

// Helper to activate a storyboard tab
const activateTab = (tabButtonNode) => {
    const btn = d3.select(tabButtonNode);
    const targetView = btn.attr("data-view");
    if (!targetView) return;

    globalState.activeSection = targetView;

    d3.selectAll(".view-switcher .tab-btn")
        .classed("active", false)
        .attr("aria-selected", false)
        .attr("tabindex", -1);

    btn.classed("active", true)
        .attr("aria-selected", true)
        .attr("tabindex", 0);

    d3.selectAll("main > .dashboard-section").classed("active", false).attr("hidden", true);
    d3.select(`#${targetView}`).classed("active", true).attr("hidden", null);
    const exploring = targetView === "sec-explore";
    d3.select(".filter-toolbar").attr("hidden", exploring ? null : true);
    d3.select("#filter-panel").attr("hidden", exploring ? null : true);
    d3.select(".onboarding-banner").attr("hidden", exploring ? null : true);
    d3.select("#dashboard-update-status").attr("hidden", exploring ? null : true);
    hideTooltip();
};

// Event Handlers & Interactivity Bindings
const setupInteractivity = () => {
    // Avoid a tooltip staying at an old position after its chart moves out of view.
    window.addEventListener("scroll", syncTooltipOnViewportChange, true);
    window.addEventListener("resize", syncTooltipOnViewportChange);
    document.addEventListener("keydown", event => {
        if (event.key === "Escape") hideTooltip();
    });
    d3.selectAll(".responsive-svg-container")
        .attr("tabindex", 0).attr("role", "region")
        .attr("aria-labelledby", function() { return "title-" + this.id.slice(6) + "-chart"; });
    // Navigation Section Tabs (Click + Keyboard)
    const tabNodes = d3.selectAll(".view-switcher .tab-btn").nodes();

    d3.selectAll(".view-switcher .tab-btn")
        .on("click", function() {
            activateTab(this);
        })
        .on("keydown", function(event) {
            const currentIndex = tabNodes.indexOf(this);
            if (event.key === "Home" || event.key === "End") {
                event.preventDefault();
                const target = event.key === "Home" ? tabNodes[0] : tabNodes[tabNodes.length - 1];
                target.focus(); activateTab(target);
            } else if (event.key === "ArrowRight") {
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

    // GenAI-assisted: context links open the existing glossary tab.
    d3.selectAll("[data-open-glossary]").on("click", () => {
        const glossaryTab = d3.select("#tab-glossary").node();
        if (glossaryTab) { activateTab(glossaryTab); glossaryTab.focus(); }
    });
    d3.selectAll("[data-open-explore]").on("click", () => {
        const exploreTab = d3.select("#tab-explore").node();
        if (exploreTab) {
            activateTab(exploreTab);
            exploreTab.focus();
            exploreTab.scrollIntoView({ block: "center" });
        }
    });

    // V4 feedback: clearer routes back and a searchable native road-user selector.
    d3.selectAll("[data-switch-counts]").on("click", () => {
        document.getElementById("btn-mode-counts").click();
    });
    d3.select("#back-to-top").on("click", event => {
        event.preventDefault();
        document.getElementById("page-heading").focus({ preventScroll: true });
        window.scrollTo({ top: 0, behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
    });
    d3.select("#roaduser-search").on("input search", function() { refreshRoadUserOptions(this.value); });
    d3.select("#clear-roaduser-search").on("click", () => {
        d3.select("#roaduser-search").property("value", "");
        refreshRoadUserOptions("");
        document.getElementById("roaduser-search").focus();
    });
    refreshRoadUserOptions("");
    const toolbar = document.getElementById("filter-panel");
    const compactScreen = window.matchMedia("(max-width: 600px)");
    const adaptFilterPanel = () => { toolbar.open = !compactScreen.matches; };
    adaptFilterPanel();
    compactScreen.addEventListener("change", adaptFilterPanel);
    if (typeof ResizeObserver !== "undefined") {
        const observer = new ResizeObserver(() => {
            const offset = getComputedStyle(toolbar).position === "sticky" ? toolbar.getBoundingClientRect().height + 24 : 24;
            document.documentElement.style.setProperty("--chapter-offset", `${offset}px`);
        });
        observer.observe(toolbar);
    }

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
            if (binding.key === "roadUser") refreshRoadUserOptions(d3.select("#roaduser-search").property("value"));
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
        d3.select("#roaduser-search").property("value", "");
        refreshRoadUserOptions("");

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
