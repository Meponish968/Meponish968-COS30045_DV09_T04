// AI prompt summary (ChatGPT, V3): fix viewport tooltips, source-driven filters including Train, keyboard/table access, explicit units and error handling; preserve CSVs and rate rules.
// GenAI-assisted fixes by ChatGPT: reviewed denominator, missing-data and chart-update logic.
// =====================================================================
// COS30045 Horizontal Bar Charts
// File: js/bar-charts.js
// =====================================================================

const renderRemotenessBarChart = (data, isRateMode) => {
    const g = allocateChartCanvas("#chart-remoteness");
    if (!g) return;

    const categories = DASHBOARD_CATEGORIES.remoteness;

    const aggregated = categories.map((cat, idx) => {
        const rows = data.filter(d => d.remoteness === cat);
        const count = d3.sum(rows, d => d.hospitalisations);
        return { remoteness: cat, count,
            value: rows.length ? metricValue(count, (globalState.age !== "ALL" || globalState.sex !== "ALL" ? 0 : getRemotenessPopulation(globalState.year, cat)), isRateMode) : null,
            color: REMOTENESS_COLORS[cat] };
    });
    renderChartTable("#chart-remoteness", aggregated, "remoteness", "Remoteness", isRateMode, data.length > 0);
    if (!data.length) { renderEmptyState("#chart-remoteness"); return; }
    if (aggregated.every(d => d.value === null)) {
        renderEmptyState("#chart-remoteness", "N/A: no matching population denominator. Use Raw Counts."); return;
    }
    clearEmptyState("#chart-remoteness");

    const yScale = d3.scaleBand().domain(categories).range([0, innerHeight]).padding(0.28);
    const maxVal = d3.max(aggregated, d => d.value) || 1;
    const xScale = d3.scaleLinear().domain([0, maxVal * 1.18]).range([0, innerWidth]);

    g.select(".grid-line").selectAll("*").remove();

    g.select(".x-axis")
        .attr("transform", `translate(0, ${innerHeight})`)
        .transition().duration(500).ease(d3.easeCubicInOut)
        .call(d3.axisBottom(xScale).ticks(4).tickFormat(isRateMode ? d3.format(",.0f") : d3.format(",")));

    g.select(".y-axis")
        .transition().duration(500).ease(d3.easeCubicInOut)
        .call(d3.axisLeft(yScale));

    const content = g.select(".chart-content");
    const bars = content.selectAll(".bar-element")
        .data(aggregated.filter(d => d.value !== null), d => d.remoteness);

    bars.exit().remove();

    const barsEnter = bars.enter()
        .append("rect")
        .attr("class", "bar-element")
        .attr("x", 0)
        .attr("y", d => yScale(d.remoteness))
        .attr("height", yScale.bandwidth())
        .attr("width", 0);

    barsEnter.merge(bars)
        .call(accessibleMarks, d => chartValueLabel(d.remoteness, d, isRateMode))
        .attr("fill", d => d.color)
        .on("mouseenter", (e, d) => {
            content.selectAll(".bar-element")
                .style("opacity", b => b === d ? 1 : 0.35)
                .attr("stroke", b => b === d ? "#0f172a" : "none")
                .attr("stroke-width", b => b === d ? 2 : 0);
            showTooltip(
                e,
                `Zone: <strong>${d.remoteness}</strong><br>${isRateMode ? "Rate per 100k: <strong>" + d.value.toFixed(1) + "</strong>" : "Hospitalised injuries: <strong>" + d3.format(",")(d.count) + "</strong>"}`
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
        .attr("x", 0)
        .attr("y", d => yScale(d.remoteness))
        .attr("height", yScale.bandwidth())
        .attr("width", d => Math.max(0, xScale(d.value)));

    const labels = content.selectAll(".bar-value-label")
        .data(aggregated.filter(d => d.count > 0 || d.value !== null), d => d.remoteness);

    labels.exit().remove();

    labels.enter()
        .append("text")
        .attr("class", "bar-value-label")
        .attr("x", 6)
        .attr("y", d => yScale(d.remoteness) + yScale.bandwidth() / 2 + 4)
        .merge(labels)
        .transition().duration(500).ease(d3.easeCubicInOut)
        .attr("x", d => d.value === null ? 6 : xScale(d.value) + 6)
        .attr("y", d => yScale(d.remoteness) + yScale.bandwidth() / 2 + 4)
        .text(d => formatMetric(d.value, isRateMode));
};

const renderRoadUserBarChart = (data, isRateMode) => {
    const g = allocateChartCanvas("#chart-user");
    if (!g) return;

    d3.select("#chart-user svg").attr("viewBox", `0 0 ${outerWidth} ${userChartOuterHeight}`);
    const discoveredUsers = Array.from(new Set([
        ...DASHBOARD_CATEGORIES.roadUsers,
        ...datasets.roadUser.map(d => d.roadUser).filter(Boolean),
        ...data.map(d => d.roadUser).filter(Boolean)
    ]));

    const aggregated = discoveredUsers.map((cat, idx) => {
        const rows = data.filter(d => d.roadUser === cat);
        const count = d3.sum(rows, d => d.hospitalisations);
        return { roadUser: cat, count,
            value: rows.length ? metricValue(count, getSelectedPopulation(), isRateMode) : null,
            color: "#2b6cb0" };
    });
    aggregated.sort((a, b) => b.count - a.count);
    renderChartTable("#chart-user", aggregated, "roadUser", "Road user", isRateMode, data.length > 0);
    if (!data.length) { renderEmptyState("#chart-user"); return; }
    if (aggregated.every(d => d.value === null)) {
        renderEmptyState("#chart-user", "N/A: no matching population denominator. Use Raw Counts."); return;
    }
    clearEmptyState("#chart-user");

    aggregated.sort((a, b) => b.count - a.count);
    const yScale = d3.scaleBand().domain(aggregated.map(d => d.roadUser)).range([0, userInnerHeight]).padding(0.22);
    const maxVal = d3.max(aggregated, d => d.value) || 1;
    const xScale = d3.scaleLinear().domain([0, maxVal * 1.18]).range([0, innerWidth]);

    g.select(".grid-line").selectAll("*").remove();

    g.select(".x-axis")
        .attr("transform", `translate(0, ${userInnerHeight})`)
        .transition().duration(500).ease(d3.easeCubicInOut)
        .call(d3.axisBottom(xScale).ticks(4).tickFormat(isRateMode ? d3.format(",.0f") : d3.format(",")));

    g.select(".y-axis")
        .transition().duration(500).ease(d3.easeCubicInOut)
        .call(d3.axisLeft(yScale));

    const content = g.select(".chart-content");
    const bars = content.selectAll(".bar-element")
        .data(aggregated.filter(d => d.value !== null), d => d.roadUser);

    bars.exit().remove();

    const barsEnter = bars.enter()
        .append("rect")
        .attr("class", "bar-element")
        .attr("x", 0)
        .attr("y", d => yScale(d.roadUser))
        .attr("height", yScale.bandwidth())
        .attr("width", 0);

    barsEnter.merge(bars)
        .call(accessibleMarks, d => chartValueLabel(d.roadUser, d, isRateMode))
        .attr("fill", d => d.color)
        .on("mouseenter", (e, d) => {
            content.selectAll(".bar-element")
                .style("opacity", b => b === d ? 1 : 0.35)
                .attr("stroke", b => b === d ? "#0f172a" : "none")
                .attr("stroke-width", b => b === d ? 2 : 0);
            showTooltip(
                e,
                `Road User: <strong>${d.roadUser}</strong><br>${isRateMode ? "Rate per 100k: <strong>" + d.value.toFixed(1) + "</strong>" : "Hospitalised injuries: <strong>" + d3.format(",")(d.count) + "</strong>"}`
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
        .attr("x", 0)
        .attr("y", d => yScale(d.roadUser))
        .attr("height", yScale.bandwidth())
        .attr("width", d => Math.max(0, xScale(d.value)));

    const labels = content.selectAll(".bar-value-label")
        .data(aggregated.filter(d => d.value !== null), d => d.roadUser);

    labels.exit().remove();

    labels.enter()
        .append("text")
        .attr("class", "bar-value-label")
        .attr("x", 6)
        .attr("y", d => yScale(d.roadUser) + yScale.bandwidth() / 2 + 4)
        .merge(labels)
        .transition().duration(500).ease(d3.easeCubicInOut)
        .attr("x", d => xScale(d.value) + 6)
        .attr("y", d => yScale(d.roadUser) + yScale.bandwidth() / 2 + 4)
        .text(d => isRateMode ? d.value.toFixed(1) : d3.format(",")(d.count));
};

