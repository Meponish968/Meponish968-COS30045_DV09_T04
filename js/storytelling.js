
 // AI prompt summary (V4, ChatGPT): apply Gia Khanh and Minh Hoang feedback with explicit rate units/periods, plain-language N/A recovery, category search, compact mobile filters and return-to-top; preserve source data and calculations.
 // AI prompt summary (V5 refinement, ChatGPT): update the trend narrative to describe the selected year while preserving historical context and distinguishing unavailable rates from missing records.
 // GenAI-assisted narrative layer. Every finding uses current source records and active filters.
 // This file does not change denominators or reset a user's selection while scrolling.

const narrativeGroups = (rows, key) => {
    const groups = new Map();

    rows.forEach(row =>
        groups.set(
            row[key],
            (groups.get(row[key]) || 0) + row.hospitalisations
        )
    );

    return Array.from(
        groups,
        ([category, count]) => ({ category, count })
    );
};

const narrativeNumber = value => d3.format(",")(value);

const narrativePeriod = () =>
    globalState.year === "ALL"
        ? "2011–2021 combined"
        : globalState.year;


const deriveNarrative = (data, isRateMode, trendData) => {

    // 1. Current filter context

    const period = narrativePeriod();

    const active = [
        ["Residence", globalState.remoteness],
        ["Road user", globalState.roadUser],
        ["Sex", globalState.sex],
        ["Age", globalState.age],
        ["Counterparty", globalState.counterparty]
    ]
        .filter(([, value]) => value !== "ALL")
        .map(([label, value]) => `${label}: ${value}`);

    const context = `${period} · ${
        isRateMode ? "Population rates" : "Counts"
    } · ${
        active.length
            ? active.join(" · ")
            : "All population and transport categories"
    }`;

    const count = d3.sum(data, d => d.hospitalisations);

    const rateText = globalState.year === "ALL"
        ? "annual rate across these years"
        : "rate";

    const prefix =
        `For ${period}, within the current filters, `;

    const absent =
        `No matching records for ${period} and the current filters. ` +
        `Try widening the selection. Missing records are not interpreted as confirmed zero injuries.`;


    // 2. Annual trend storytelling

    const years = narrativeGroups(trendData, "year")
        .sort((a, b) => +a.category - +b.category);

    const trendPoints = years
        .map(d => ({
            ...d,
            value: metricValue(
                d.count,
                getSelectedPopulation(d.category),
                isRateMode
            )
        }))
        .filter(d => Number.isFinite(d.value));

    const formatTrendValue = d =>
        isRateMode
            ? `${d.value.toFixed(1)} per 100,000 residents`
            : `${narrativeNumber(d.count)} cases`;

    const hasSelectedYear = globalState.year !== "ALL";

    let trend = "";

    // Describe the selected year first.

    if (hasSelectedYear) {

        const selectedPoint = trendPoints.find(
            d => String(d.category) === String(globalState.year)
        );

        if (!data.length) {

            trend =
                `No matching records were found for ${globalState.year} ` +
                `under the current filters. Missing records do not represent confirmed zero injuries.`;

        } else if (selectedPoint) {

            trend = isRateMode
                ? `In ${globalState.year}, the hospitalisation rate was ${formatTrendValue(selectedPoint)} under the current filters.`
                : `In ${globalState.year}, ${formatTrendValue(selectedPoint)} were recorded under the current filters.`;

        } else if (isRateMode) {

            trend =
                `The hospitalisation rate for ${globalState.year} is unavailable ` +
                `because the required population figures are missing or unsuitable. ` +
                `This is N/A, not a zero rate. Switch to Raw Counts to view the recorded cases.`;

        } else {

            trend =
                `The annual value for ${globalState.year} is unavailable ` +
                `under the current filters.`;
        }
    }

    // Preserve the historical trend independently of the year filter.

    let historicalContext = "";

    if (!years.length) {

        historicalContext =
            "There are no matching records in 2011–2021 for the non-year filters.";

    } else if (!trendPoints.length) {

        historicalContext = isRateMode
            ? "The population figures needed to calculate historical rates are unavailable for these filters. Switch to Raw Counts to view recorded hospitalisations over time."
            : "No valid historical count values are available for these filters.";

    } else {

        const first = trendPoints[0];

        const last = trendPoints[trendPoints.length - 1];

        const peak = trendPoints.reduce(
            (a, b) => b.value > a.value ? b : a
        );

        if (trendPoints.length === 1) {

            historicalContext =
                `Only one valid annual value is available: ` +
                `${first.category} (${formatTrendValue(first)}). ` +
                `A historical trend cannot be established from a single year.`;

        } else {

            historicalContext =
                `Across the available years, ${first.category} recorded ` +
                `${formatTrendValue(first)} and ${last.category} recorded ` +
                `${formatTrendValue(last)}. ` +
                `The highest ${isRateMode ? "annual population rate" : "annual count"} ` +
                `was in ${peak.category} (${formatTrendValue(peak)}).`;
        }

        if (trendPoints.length < years.length) {

            historicalContext +=
                " Years without valid values are excluded from this comparison.";
        }

        if (hasSelectedYear) {

            historicalContext +=
                ` The full historical series remains visible for context, ` +
                `while ${globalState.year} is the selected year.`;

        } else {

            historicalContext +=
                " These comparisons reflect the current filters across the available years.";
        }
    }

    // Combine the selected-year finding with historical context.

    trend = [trend, historicalContext]
        .filter(Boolean)
        .join(" ");

    // Stop category comparisons if no records match the selection.

    if (!data.length) {
        return {
            context,
            trend,
            age: absent,
            region: absent
        };
    }


    // 3. Age-group storytelling

    const ages = narrativeGroups(data, "ageGroup");

    let age;

    if (isRateMode) {

        const available = ages
            .map(d => ({
                ...d,
                value: metricValue(
                    d.count,
                    getAgeSexPopulation(
                        globalState.year,
                        d.category,
                        globalState.sex
                    ),
                    true
                )
            }))
            .filter(d => Number.isFinite(d.value))
            .sort((a, b) => b.value - a.value);

        age = available.length
            ? `${prefix}the highest calculable ${rateText} among the displayed age groups is ` +
              `${available[0].category}: ${available[0].value.toFixed(1)} per 100,000 residents. ` +
              `Groups without matching population figures are excluded from this rate comparison. ` +
              `Rates are not adjusted for travel exposure.`
            : `${prefix}age-group rates cannot be calculated because matching population figures are unavailable. ` +
              `This is N/A, not a zero rate. Switch to Raw Counts to compare case counts.`;

    } else {

        ages.sort((a, b) => b.count - a.count);

        age =
            `${prefix}${ages[0].category} has the largest recorded count ` +
            `(${narrativeNumber(ages[0].count)} of ${narrativeNumber(count)} cases). ` +
            `Age bands differ in width and population size, so this count does not establish ` +
            `which group has the highest population rate.`;
    }


    // 4. Residence and road-user storytelling

    const regions = narrativeGroups(data, "remoteness")
        .sort((a, b) => b.count - a.count);

    const users = narrativeGroups(data, "roadUser")
        .sort((a, b) => b.count - a.count);

    let region =
        `${prefix}${regions[0].category} has the largest residence-group count ` +
        `(${narrativeNumber(regions[0].count)} cases).`;

    if (isRateMode) {

        const rates = regions
            .map(d => ({
                ...d,
                value: metricValue(
                    d.count,
                    globalState.age !== "ALL" ||
                    globalState.sex !== "ALL"
                        ? 0
                        : getRemotenessPopulation(
                            globalState.year,
                            d.category
                        ),
                    true
                )
            }))
            .filter(d => Number.isFinite(d.value))
            .sort((a, b) => b.value - a.value);

        region += rates.length
            ? ` The highest calculable residence-group ${rateText} is ` +
              `${rates[0].category} (${rates[0].value.toFixed(1)} per 100,000). ` +
              `The largest count and the highest rate can belong to different groups.`
            : " Residence-group rates are unavailable for this selection because matching population figures are unavailable.";
    }

    region +=
        ` ${users[0].category} has the largest road-user count ` +
        `(${narrativeNumber(users[0].count)} cases) in this selection. ` +
        `Residence is not crash location, and population rates are not risk per journey.`;

    return {
        context,
        trend,
        age,
        region
    };
};


// 5. Update the narrative and chart descriptions

const updateNarrative = (data, isRateMode) => {

    // Keep all historical years while respecting other active filters.

    const trendData = filterMasterRecords({
        ignoreYear: true
    });

    const story = deriveNarrative(
        data,
        isRateMode,
        trendData
    );

    d3.select("#selection-context")
        .text(story.context);

    d3.select("#rate-period-help")
        .attr(
            "hidden",
            !(isRateMode && globalState.year === "ALL")
        );

    d3.select("#trend-insight")
        .text(story.trend);

    d3.select("#age-insight")
        .text(story.age);

    d3.select("#region-insight")
        .text(story.region);

    const period = narrativePeriod();

    const unit = isRateMode
        ? (
            globalState.year === "ALL"
                ? "Annual hospitalisations per 100,000 residents across 2011–2021"
                : "Hospitalisations per 100,000 residents"
        )
        : "Recorded hospitalisation cases";

    d3.select("#chart-trend-units")
        .text(
            `${isRateMode
                ? "Annual hospitalisations per 100,000 residents"
                : "Annual recorded hospitalisation cases"
            } · 2011–2021 · Other active filters apply`
        );

    ["age", "remoteness", "user"].forEach(id =>
        d3.select(`#chart-${id}-units`)
            .text(`${unit} · ${period}`)
    );
};
