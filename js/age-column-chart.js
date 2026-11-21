// =====================================================================
// COS30045 Vertical Age Group Column Chart
// File: js/age-column-chart.js
// =====================================================================

const renderAgeColumnChart = (data, isRateMode) => {
    const g = allocateChartCanvas("#chart-age");
    if (!g) return;

    const ageGroups = DASHBOARD_CATEGORIES.ageGroups;

    let aggregated = [];
    if (!hasActiveMultiFilters() && datasets.ageGroup.length > 0) {
        const yearSlice = datasets.ageGroup.filter(d => globalState.year === "ALL" || d.year === globalState.year);
        aggregated = ageGroups.map((ag, idx) => {
            const count = d3.sum(yearSlice.filter(d => d.ageGroup === ag), d => d.hospitalisations);
            const pop = getAgeSexPopulation(globalState.year, ag, "ALL");
            const isSelected = globalState.age === ag;
            return {
                ageGroup: ag,
                value: isRateMode && pop > 0 ? (count / pop) * 100000 : count,
                count: count,
                color: isSelected ? "#c53030" : BAR_COLORS[idx % BAR_COLORS.length]
            };
        });
    } else {
        aggregated = ageGroups.map((ag, idx) => {
            const agData = data.filter(d => d.ageGroup === ag);
            const count = d3.sum(agData, d => d.hospitalisations);
            const pop = getAgeSexPopulation(globalState.year, ag, globalState.sex);
            const isSelected = globalState.age === ag;
            return {
                ageGroup: ag,
                value: isRateMode && pop > 0 ? (count / pop) * 100000 : count,
                count: count,
                color: isSelected ? "#c53030" : BAR_COLORS[idx % BAR_COLORS.length]
            };
        });
    }

    if (data.length === 0 || d3.sum(aggregated, d => d.value) === 0) {
        renderEmptyState("#chart-age");
        return;
    }

    clearEmptyState("#chart-age");

    const xScale = d3.scaleBand().domain(ageGroups).range([0, innerWidth]).padding(0.26);
    const maxVal = d3.max(aggregated, d => d.value) || 1;
    const yScale = d3.scaleLinear().domain([0, maxVal * 1.15]).range([innerHeight, 0]);

    g.select(".grid-line")
        .transition().duration(500).ease(d3.easeCubicInOut)
        .call(d3.axisLeft(yScale).ticks(4).tickSize(-innerWidth).tickFormat(""));

    g.select(".x-axis")
        .transition().duration(500).ease(d3.easeCubicInOut)
        .call(d3.axisBottom(xScale));

    g.select(".y-axis")
        .transition().duration(500).ease(d3.easeCubicInOut)
        .call(d3.axisLeft(yScale).ticks(4).tickFormat(isRateMode ? d3.format(",.0f") : d3.format(",")));

    const content = g.select(".chart-content");
    const bars = content.selectAll(".bar-element")
        .data(aggregated, d => d.ageGroup);

    bars.exit().remove();

    const barsEnter = bars.enter()
        .append("rect")
        .attr("class", "bar-element")
        .attr("x", d => xScale(d.ageGroup))
        .attr("width", xScale.bandwidth())
        .attr("y", innerHeight)
        .attr("height", 0);

    barsEnter.merge(bars)
        .attr("fill", d => d.color)
        .on("mouseenter", (e, d) => {
            content.selectAll(".bar-element")
                .style("opacity", b => b === d ? 1 : 0.35)
                .attr("stroke", b => b === d ? "#0f172a" : "none")
                .attr("stroke-width", b => b === d ? 2 : 0);
            showTooltip(
                e,
                `Age Group: <strong>${d.ageGroup}</strong><br>${isRateMode ? "Rate per 100k: <strong>" + d.value.toFixed(1) + "</strong>" : "Hospitalised injuries: <strong>" + d3.format(",")(d.count) + "</strong>"}`
            );
        })
        .on("mousemove", moveTooltip)
        .on("mouseleave", () => {
            content.selectAll(".bar-element")
                .style("opacity", 1)
                .attr("stroke", "none")
                .attr("stroke-width", 0);
            hideTooltip();
        })
        .transition().duration(500).ease(d3.easeCubicInOut)
        .attr("x", d => xScale(d.ageGroup))
        .attr("width", xScale.bandwidth())
        .attr("y", d => yScale(d.value))
        .attr("height", d => Math.max(0, innerHeight - yScale(d.value)));
};