// =====================================================================
// COS30045 Horizontal Bar Charts
// File: js/bar-charts.js
// =====================================================================

const renderRemotenessBarChart = (data, isRateMode) => {
    const g = allocateChartCanvas("#chart-remoteness");
    if (!g) return;

    const categories = DASHBOARD_CATEGORIES.remoteness;

    let aggregated = [];
    if (!hasActiveMultiFilters() && datasets.remoteness.length > 0) {
        const yearSlice = datasets.remoteness.filter(d => globalState.year === "ALL" || d.year === globalState.year);
        aggregated = categories.map((cat, idx) => {
            const count = d3.sum(yearSlice.filter(d => d.remoteness === cat), d => d.hospitalisations);
            const pop = getRemotenessPopulation(globalState.year, cat);
            const isSelected = globalState.remoteness === cat;
            return {
                remoteness: cat,
                value: isRateMode && pop > 0 ? (count / pop) * 100000 : count,
                count: count,
                color: isSelected ? "#b7791f" : (REMOTENESS_COLORS[cat] || BAR_COLORS[idx % BAR_COLORS.length])
            };
        });
    } else {
        aggregated = categories.map((cat, idx) => {
            const catData = data.filter(d => d.remoteness === cat);
            const count = d3.sum(catData, d => d.hospitalisations);
            const pop = getRemotenessPopulation(globalState.year, cat);
            const isSelected = globalState.remoteness === cat;
            return {
                remoteness: cat,
                value: isRateMode && pop > 0 ? (count / pop) * 100000 : count,
                count: count,
                color: isSelected ? "#b7791f" : (REMOTENESS_COLORS[cat] || BAR_COLORS[idx % BAR_COLORS.length])
            };
        });
    }

    if (data.length === 0 || d3.sum(aggregated, d => d.value) === 0) {
        renderEmptyState("#chart-remoteness");
        return;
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
        .data(aggregated, d => d.remoteness);

    bars.exit().remove();

    const barsEnter = bars.enter()
        .append("rect")
        .attr("class", "bar-element")
        .attr("x", 0)
        .attr("y", d => yScale(d.remoteness))
        .attr("height", yScale.bandwidth())
        .attr("width", 0);

    barsEnter.merge(bars)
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
        .data(aggregated, d => d.remoteness);

    labels.exit().remove();

    labels.enter()
        .append("text")
        .attr("class", "bar-value-label")
        .attr("x", 6)
        .attr("y", d => yScale(d.remoteness) + yScale.bandwidth() / 2 + 4)
        .merge(labels)
        .transition().duration(500).ease(d3.easeCubicInOut)
        .attr("x", d => xScale(d.value) + 6)
        .attr("y", d => yScale(d.remoteness) + yScale.bandwidth() / 2 + 4)
        .text(d => isRateMode ? d.value.toFixed(1) : d3.format(",")(d.count));
};

const renderRoadUserBarChart = (data, isRateMode) => {
    const g = allocateChartCanvas("#chart-user");
    if (!g) return;

    const discoveredUsers = Array.from(new Set([
        ...DASHBOARD_CATEGORIES.roadUsers,
        ...datasets.roadUser.map(d => d.roadUser).filter(Boolean),
        ...data.map(d => d.roadUser).filter(Boolean)
    ]));

    let aggregated = [];
    if (!hasActiveMultiFilters() && datasets.roadUser.length > 0) {
        const yearSlice = datasets.roadUser.filter(d => globalState.year === "ALL" || d.year === globalState.year);
        aggregated = discoveredUsers.map((cat, idx) => {
            const count = d3.sum(yearSlice.filter(d => d.roadUser === cat), d => d.hospitalisations);
            const pop = getAgeSexPopulation(globalState.year, globalState.age, globalState.sex);
            const isSelected = globalState.roadUser === cat;
            return {
                roadUser: cat,
                value: isRateMode && pop > 0 ? (count / pop) * 100000 : count,
                count: count,
                color: isSelected ? "#c53030" : BAR_COLORS[idx % BAR_COLORS.length]
            };
        });
    } else {
        aggregated = discoveredUsers.map((cat, idx) => {
            const catData = data.filter(d => d.roadUser === cat);
            const count = d3.sum(catData, d => d.hospitalisations);
            const pop = getAgeSexPopulation(globalState.year, globalState.age, globalState.sex);
            const isSelected = globalState.roadUser === cat;
            return {
                roadUser: cat,
                value: isRateMode && pop > 0 ? (count / pop) * 100000 : count,
                count: count,
                color: isSelected ? "#c53030" : BAR_COLORS[idx % BAR_COLORS.length]
            };
        });
    }

    if (data.length === 0 || d3.sum(aggregated, d => d.value) === 0) {
        renderEmptyState("#chart-user");
        return;
    }

    clearEmptyState("#chart-user");

    const yScale = d3.scaleBand().domain(discoveredUsers).range([0, innerHeight]).padding(0.22);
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
        .data(aggregated, d => d.roadUser);

    bars.exit().remove();

    const barsEnter = bars.enter()
        .append("rect")
        .attr("class", "bar-element")
        .attr("x", 0)
        .attr("y", d => yScale(d.roadUser))
        .attr("height", yScale.bandwidth())
        .attr("width", 0);

    barsEnter.merge(bars)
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
        .data(aggregated, d => d.roadUser);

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

