// AI prompt summary (ChatGPT, V3): fix viewport tooltips, source-driven filters including Train, keyboard/table access, explicit units and error handling; preserve CSVs and rate rules.
// GenAI-assisted fixes by ChatGPT: reviewed denominator, missing-data and chart-update logic.
// =====================================================================
// COS30045  Line Chart
// File: js/line-chart.js
// =====================================================================

const renderTrendLineChart = (data, isRateMode) => {
    const g = allocateChartCanvas("#chart-trend");
    if (!g) return;

    const years = DASHBOARD_CATEGORIES.years.slice(); // 2011 -> 2021 left-to-right

    // GenAI-assisted fix: ignore Year for this historical context chart only.
    const aggregated = years.map(year => {
        const rows = data.filter(d => d.year === year);
        const count = d3.sum(rows, d => d.hospitalisations);
        return { year, count, value: rows.length ? metricValue(count, getSelectedPopulation(year), isRateMode) : null };
    });
    renderChartTable("#chart-trend", aggregated, "year", "Year", isRateMode, data.length > 0);
    if (!data.length) { renderEmptyState("#chart-trend"); return; }
    if (aggregated.every(d => d.value === null)) {
        renderEmptyState("#chart-trend", "N/A: no matching population denominator. Use Raw Counts."); return;
    }
    clearEmptyState("#chart-trend");

    const hasSelectedYear = globalState.year !== "ALL";
    const selectedPoint = hasSelectedYear
        ? aggregated.find(d => d.year === globalState.year)
        : null;

    const xScale = d3.scalePoint().domain(years).range([0, innerWidth]).padding(0.15);
    const maxVal = d3.max(aggregated, d => d.value) || 1;
    const minVal = isRateMode ? Math.max(0, (d3.min(aggregated, d => d.value) || 0) * 0.85) : 0;
    const yScale = d3.scaleLinear().domain([minVal, maxVal * 1.12]).range([innerHeight, 0]);

    g.select(".grid-line")
        .transition().duration(500).ease(d3.easeCubicInOut)
        .call(d3.axisLeft(yScale).ticks(4).tickSize(-innerWidth).tickFormat(""));

    g.select(".x-axis")
        .transition().duration(500).ease(d3.easeCubicInOut)
        .call(d3.axisBottom(xScale))
        .selectAll("text")
        .style("font-weight", yr => hasSelectedYear && yr === globalState.year ? "800" : "600")
        .style("fill", yr => hasSelectedYear && yr === globalState.year ? "#975a16" : "#475569");

    g.select(".y-axis")
        .transition().duration(500).ease(d3.easeCubicInOut)
        .call(d3.axisLeft(yScale).ticks(4).tickFormat(isRateMode ? d3.format(",.0f") : d3.format(",")));

    const lineGen = d3.line()
        .defined(d => d.value !== null)
        .x(d => xScale(d.year))
        .y(d => yScale(d.value))
        .curve(d3.curveMonotoneX);

    const segments = [
        {
            id: "seg-2011",
            cls: "trend-seg-base",
            pts: aggregated.filter(d => +d.year <= 2012)
        },
        {
            id: "seg-2012-2017",
            cls: "trend-seg-2012",
            pts: aggregated.filter(d => +d.year >= 2012 && +d.year <= 2017)
        },
        {
            id: "seg-2017-2021",
            cls: "trend-seg-2017",
            pts: aggregated.filter(d => +d.year >= 2017)
        }
    ];

    const content = g.select(".chart-content");

    const pathSel = content.selectAll(".trend-segment")
        .data(segments, d => d.id);

    pathSel.exit().remove();

    pathSel.enter()
        .append("path")
        .attr("class", d => `trend-segment ${d.cls}`)
        .attr("d", d => lineGen(d.pts))
        .merge(pathSel)
        .attr("class", d => `trend-segment ${d.cls}`)
        .style("opacity", 1)
        .transition().duration(500).ease(d3.easeCubicInOut)
        .attr("d", d => lineGen(d.pts));

    const points = content.selectAll(".point-marker")
        .data(aggregated.filter(d => d.value !== null), d => d.year);

    points.exit().remove();

    const pointsEnter = points.enter()
        .append("circle")
        .attr("class", "point-marker")
        .attr("cx", d => xScale(d.year))
        .attr("cy", d => yScale(d.value))
        .attr("r", 4.5);

    pointsEnter.merge(points)
        .call(accessibleMarks, d => chartValueLabel(d.year, d, isRateMode) +
            (d.year === "2012" ? ". Victoria admission rules changed." : d.year === "2017" ? ". New South Wales admission rules changed." : ""))
        .classed("break-2012", d => +d.year >= 2012 && +d.year < 2017)
        .classed("break-2017", d => +d.year >= 2017)
        .style("opacity", 1)
        .attr("stroke", d => hasSelectedYear && d.year === globalState.year ? "#975a16" : "#ffffff")
        .attr("stroke-width", d => hasSelectedYear && d.year === globalState.year ? 2.5 : 1.5)
        .on("mouseenter", (e, d) => {
            content.selectAll(".point-marker")
                .style("opacity", 1)
                .attr("r", pt => pt === d ? 7 : (hasSelectedYear && pt.year === globalState.year ? 6.5 : 4.5));
            const eraText = d.year === "2012"
                ? "<br><span style='color:#5eead4'>2012 VIC Admission Break</span>"
                : (d.year === "2017"
                    ? "<br><span style='color:#fca5a5'>2017 NSW Admission Break</span>"
                    : "");
            showTooltip(
                e,
                `<strong>${d.year}</strong><br>${isRateMode ? "Rate per 100k: <strong>" + d.value.toFixed(1) + "</strong>" : "Hospitalised injuries: <strong>" + d3.format(",")(d.count) + "</strong>"}${eraText}`
            );
        })
        .on("mousemove", moveTooltip)
        .on("mouseleave", () => {
            content.selectAll(".point-marker")
                .style("opacity", 1)
                .attr("r", pt => hasSelectedYear && pt.year === globalState.year ? 6.5 : 4.5);
            hideTooltip();
        })
        .transition().duration(500).ease(d3.easeCubicInOut)
        .attr("cx", d => xScale(d.year))
        .attr("cy", d => yScale(d.value))
        .attr("r", d => hasSelectedYear && d.year === globalState.year ? 6.5 : 4.5);

    // Bottom Legend + Selected Year Callout
    const annot = g.select(".annotation-layer");
    annot.selectAll("*").remove();

    if (selectedPoint && selectedPoint.value !== null) {
        const sx = xScale(selectedPoint.year);
        const sy = yScale(selectedPoint.value);
        const valText = isRateMode
            ? `${selectedPoint.year}: ${selectedPoint.value.toFixed(1)} / 100k`
            : `${selectedPoint.year}: ${d3.format(",")(selectedPoint.count)}`;

        annot.append("line")
            .attr("x1", sx).attr("x2", sx)
            .attr("y1", sy).attr("y2", innerHeight)
            .attr("stroke", "#975a16")
            .attr("stroke-width", 1.5)
            .attr("stroke-dasharray", "3,3");

        annot.append("text")
            .attr("x", Math.min(Math.max(sx, 36), innerWidth - 36))
            .attr("y", Math.max(sy - 12, 12))
            .attr("text-anchor", "middle")
            .attr("font-size", "11px")
            .attr("font-weight", "800")
            .attr("fill", "#975a16")
            .text(valText);
    }

    POLICY_SERIES_BREAKS.forEach(item => {
        annot.append("text")
            .attr("x", xScale(item.year) + 6).attr("y", item.year === "2012" ? 18 : 36)
            .attr("fill", "#334155").attr("font-size", "11px").attr("font-weight", 700)
            .text(item.year === "2012" ? "2012 VIC" : "2017 NSW");
    });

    const legendY = innerHeight + 36;
    const legend = annot.append("g").attr("transform", `translate(0, ${legendY})`);

    legend.append("line").attr("x1", 0).attr("x2", 20).attr("y1", 0).attr("y2", 0)
        .attr("stroke", "#1a365d").attr("stroke-width", 2.5);
    legend.append("text").attr("x", 25).attr("y", 4).attr("font-size", "10px").attr("fill", "#475569")
        .text("2011 Baseline");

    legend.append("line").attr("x1", 110).attr("x2", 130).attr("y1", 0).attr("y2", 0)
        .attr("stroke", "#2c7a7b").attr("stroke-width", 2.75).attr("stroke-dasharray", "5,4");
    legend.append("text").attr("x", 135).attr("y", 4).attr("font-size", "10px").attr("fill", "#475569")
        .text("2012 VIC Break");

    legend.append("line").attr("x1", 230).attr("x2", 250).attr("y1", 0).attr("y2", 0)
        .attr("stroke", "#c53030").attr("stroke-width", 2.75).attr("stroke-dasharray", "1,4").attr("stroke-linecap", "round");
    legend.append("text").attr("x", 255).attr("y", 4).attr("font-size", "10px").attr("fill", "#475569")
        .text("2017 NSW Break");
};