// GenAI-assisted extension: compare count and population-rate ranks using existing denominators.
const deriveResidenceRanks = data => {
    const groups = DASHBOARD_CATEGORIES.remoteness.map(category => {
        const rows = data.filter(row => row.remoteness === category);
        const count = d3.sum(rows, row => row.hospitalisations);
        const population = globalState.age === "ALL" && globalState.sex === "ALL"
            ? getRemotenessPopulation(globalState.year, category) : 0;
        return { category, count, rate: metricValue(count, population, true), observed: rows.length > 0 };
    });
    const comparable = groups.filter(group => group.observed && group.rate !== null);
    return {
        groups,
        ranked: comparable.map(group => ({ ...group,
            countRank: 1 + comparable.filter(other => other.count > group.count).length,
            rateRank: 1 + comparable.filter(other => other.rate > group.rate).length
        }))
    };
};

const renderResidenceSlope = data => {
    const container = d3.select("#chart-residence-ranks");
    if (container.empty()) return;
    container.selectAll("*").remove();
    const { groups, ranked } = deriveResidenceRanks(data);
    const period = globalState.year === "ALL" ? "2011–2021 combined" : globalState.year;
    d3.select("#residence-ranks-context").text(`${period} · Current filters apply · Count and rate ranks shown together`);
    d3.select("#residence-ranks-table tbody").selectAll("*").remove();
    const rows = d3.select("#residence-ranks-table tbody").selectAll("tr")
        .data(groups.filter(group => group.observed)).join("tr");
    rows.each(function(group) {
        const row = d3.select(this);
        const rank = ranked.find(item => item.category === group.category);
        row.append("th").attr("scope", "row").text(group.category);
        [formatMetric(group.count, false), formatMetric(group.rate, true),
            rank ? rank.countRank : "N/A", rank ? rank.rateRank : "N/A"]
            .forEach(value => row.append("td").text(value));
    });
    const status = d3.select("#residence-ranks-status");
    if (!data.length) {
        status.text("No matching hospitalisation records for these filters.");
        return;
    }
    if (ranked.length < 2) {
        status.text("Choose at least two residence groups with matching population figures. Set Remoteness, Age Group and Sex to Select All to compare the available residence groups.");
        return;
    }
    const excluded = groups.filter(group => group.observed && group.rate === null);
    status.text(excluded.length
        ? `${excluded.map(group => group.category).join(", ")} has no matching population figure. Both rankings use the same ${ranked.length} comparable groups. Its count remains in the table.`
        : `Both rankings use the same ${ranked.length} comparable residence groups.`);
    const width = 920, height = 300, left = 320, right = 600;
    const y = rank => 75 + (rank - 1) * 80;
    const svg = container.append("svg").attr("viewBox", `0 0 ${width} ${height}`)
        .attr("role", "group").attr("aria-labelledby", "residence-ranks-title")
        .attr("aria-describedby", "residence-ranks-note residence-ranks-status");
    [[left, "Rank by count"], [right, "Rank by rate"]].forEach(([x, label]) => {
        svg.append("text").attr("x", x).attr("y", 28).attr("text-anchor", "middle").text(label);
        svg.append("line").attr("x1", x).attr("x2", x).attr("y1", 50).attr("y2", 250)
            .attr("stroke", "#94a3b8");
    });
    const marks = svg.selectAll(".residence-rank-mark").data(ranked, d => d.category).join("g")
        .attr("class", "residence-rank-mark").attr("tabindex", 0).attr("role", "img")
        .attr("aria-label", d => `${d.category}, ${formatMetric(d.count, false)} hospitalisations, count rank ${d.countRank}, ${formatMetric(d.rate, true)} per 100,000 residents, rate rank ${d.rateRank}`);
    marks.append("line").attr("x1", left).attr("x2", right)
        .attr("y1", d => y(d.countRank)).attr("y2", d => y(d.rateRank))
        .attr("stroke", d => REMOTENESS_COLORS[d.category]).attr("stroke-width", 3);
    marks.each(function(d) {
        const mark = d3.select(this), color = REMOTENESS_COLORS[d.category];
        [[left, d.countRank], [right, d.rateRank]].forEach(([x, rank]) => {
            mark.append("circle").attr("cx", x).attr("cy", y(rank)).attr("r", 6).attr("fill", color);
        });
        const tiedCount = ranked.filter(other => other.countRank === d.countRank);
        const tiedRate = ranked.filter(other => other.rateRank === d.rateRank);
        const offset = (ties, value) => (ties.indexOf(value) - (ties.length - 1) / 2) * 18;
        mark.append("text").attr("x", left - 14).attr("y", y(d.countRank) + 5 + offset(tiedCount, d))
            .attr("text-anchor", "end").text(`${d.countRank}. ${d.category} · ${formatMetric(d.count, false)}`);
        mark.append("text").attr("x", right + 14).attr("y", y(d.rateRank) + 5 + offset(tiedRate, d))
            .text(`${d.rateRank}. ${d.category} · ${formatMetric(d.rate, true)}`);
    });
};
