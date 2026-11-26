// AI prompt summary (V4, ChatGPT): apply Gia Khanh and Minh Hoang feedback with explicit rate units/periods, plain-language N/A recovery, category search, compact mobile filters and return-to-top; preserve source data and calculations.
// GenAI-assisted narrative layer. Every finding uses current source records and active filters.
// This file does not change denominators or reset a user's selection while scrolling.
const narrativeGroups = (rows, key) => {
    const groups = new Map();
    rows.forEach(row => groups.set(row[key], (groups.get(row[key]) || 0) + row.hospitalisations));
    return Array.from(groups, ([category, count]) => ({ category, count }));
};
const narrativeNumber = value => d3.format(",")(value);
const narrativePeriod = () => globalState.year === "ALL" ? "2011–2021 combined" : globalState.year;
const deriveNarrative = (data, isRateMode, trendData) => {
    const period = narrativePeriod();
    const active = [
        ["Residence", globalState.remoteness], ["Road user", globalState.roadUser],
        ["Sex", globalState.sex], ["Age", globalState.age], ["Counterparty", globalState.counterparty]
    ].filter(([, value]) => value !== "ALL").map(([label, value]) => `${label}: ${value}`);
    const context = `${period} · ${isRateMode ? "Population rates" : "Counts"} · ${active.length ? active.join(" · ") : "All population and transport categories"}`;
    const count = d3.sum(data, d => d.hospitalisations);
    const rateText = globalState.year === "ALL" ? "annual rate across these years" : "rate";
    const prefix = `For ${period}, within the current filters, `;
    const absent = `No matching records for ${period} and the current filters. Try widening the selection. Missing records are not interpreted as confirmed zero injuries.`;
    const years = narrativeGroups(trendData, "year").sort((a, b) => +a.category - +b.category);
    const trendPoints = years.map(d => ({ ...d, value: metricValue(d.count, getSelectedPopulation(d.category), isRateMode) }))
        .filter(d => d.value !== null);
    let trend;
    if (!years.length) trend = "There are no matching records in 2011–2021 for the non-year filters.";
    else if (!trendPoints.length) trend = "The population figures needed to calculate a rate are unavailable for these filters. Switch to Raw Counts to view recorded hospitalisations over time.";
    else {
        const first = trendPoints[0], last = trendPoints[trendPoints.length - 1];
        const peak = trendPoints.reduce((a, b) => b.value > a.value ? b : a);
        const value = d => isRateMode ? `${d.value.toFixed(1)} per 100,000 residents` : `${narrativeNumber(d.count)} cases`;
        trend = `Across the available years, ${first.category} recorded ${value(first)} and ${last.category} recorded ${value(last)}. The highest ${isRateMode ? "annual population rate" : "annual count"} was in ${peak.category} (${value(peak)}). These comparisons retain all years for the other active filters; selecting a year highlights that point rather than removing the historical context.`;
        if (!data.length) trend += ` The selected year ${globalState.year} has no matching records.`;
    }
    if (!data.length) return { context, trend, age: absent, region: absent };
    const ages = narrativeGroups(data, "ageGroup");
    let age;
    if (isRateMode) {
        const available = ages.map(d => ({ ...d, value: metricValue(d.count,
            getAgeSexPopulation(globalState.year, d.category, globalState.sex), true) }))
            .filter(d => d.value !== null).sort((a, b) => b.value - a.value);
        age = available.length
            ? `${prefix}the highest calculable ${rateText} among the displayed age groups is ${available[0].category}: ${available[0].value.toFixed(1)} per 100,000 residents. Groups without matching population figures are excluded from this rate comparison. Rates are not adjusted for travel exposure.`
            : `${prefix}age-group rates cannot be calculated because matching population figures are unavailable. This is N/A, not a zero rate. Switch to Raw Counts to compare case counts.`;
    } else {
        ages.sort((a, b) => b.count - a.count);
        age = `${prefix}${ages[0].category} has the largest recorded count (${narrativeNumber(ages[0].count)} of ${narrativeNumber(count)} cases). Age bands differ in width and population size, so this count does not establish which group has the highest population rate.`;
    }
    const regions = narrativeGroups(data, "remoteness").sort((a, b) => b.count - a.count);
    const users = narrativeGroups(data, "roadUser").sort((a, b) => b.count - a.count);
    let region = `${prefix}${regions[0].category} has the largest residence-group count (${narrativeNumber(regions[0].count)} cases).`;
    if (isRateMode) {
        const rates = regions.map(d => ({ ...d, value: metricValue(d.count,
            globalState.age !== "ALL" || globalState.sex !== "ALL" ? 0 : getRemotenessPopulation(globalState.year, d.category), true) }))
            .filter(d => d.value !== null).sort((a, b) => b.value - a.value);
        region += rates.length
            ? ` The highest calculable residence-group ${rateText} is ${rates[0].category} (${rates[0].value.toFixed(1)} per 100,000). The largest count and the highest rate can belong to different groups.`
            : " Residence-group rates are unavailable for this selection because matching population figures are unavailable.";
    }
    region += ` ${users[0].category} has the largest road-user count (${narrativeNumber(users[0].count)} cases) in this selection. Residence is not crash location, and population rates are not risk per journey.`;
    return { context, trend, age, region };
};
const updateNarrative = (data, isRateMode) => {
    const story = deriveNarrative(data, isRateMode, filterMasterRecords({ ignoreYear: true }));
    d3.select("#selection-context").text(story.context);
    d3.select("#rate-period-help").attr("hidden", !(isRateMode && globalState.year === "ALL"));
    d3.select("#trend-insight").text(story.trend);
    d3.select("#age-insight").text(story.age);
    d3.select("#region-insight").text(story.region);
    const period = narrativePeriod();
    const unit = isRateMode ? (globalState.year === "ALL"
        ? "Annual hospitalisations per 100,000 residents across 2011–2021" : "Hospitalisations per 100,000 residents")
        : "Recorded hospitalisation cases";
    d3.select("#chart-trend-units").text(`${isRateMode ? "Annual hospitalisations per 100,000 residents" : "Annual recorded hospitalisation cases"} · 2011–2021 · Other active filters apply`);
    ["age", "remoteness", "user"].forEach(id => d3.select(`#chart-${id}-units`).text(`${unit} · ${period}`));
};
