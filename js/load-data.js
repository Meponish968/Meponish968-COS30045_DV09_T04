// GenAI-assisted fixes by ChatGPT: reviewed denominator, missing-data and chart-update logic.
// =====================================================================
// COS30045  Multi-CSV Data Loader
// File: js/load-data.js
// =====================================================================

const parseNumber = (val, fallback = 0) => {
    if (val === undefined || val === null || String(val).trim() === "") return fallback;
    const cleaned = String(val).replace(/,/g, "").trim();
    const num = Number(cleaned);
    return Number.isFinite(num) ? num : fallback;
};

const safeCsv = (path) => {
    return d3.csv(path).then(rows => ({ path, rows, ok: true })).catch(err => {
        console.warn(`[CSV Missing/Failed] Could not load "${path}":`, err?.message || err);
        return { path, rows: [], ok: false };
    });
};

const populateSelectOptions = (selectId, values) => {
    const sel = d3.select(selectId);
    if (sel.empty() || values.length === 0) return;

    const currentVal = sel.property("value");
    sel.selectAll("option").remove();
    sel.append("option").attr("value", "ALL").text("Select All");

    values.forEach(val => {
        sel.append("option").attr("value", val).text(val);
    });

    sel.property("value", values.includes(currentVal) ? currentVal : "ALL");
};

const loadAllDatasets = () => {
    Promise.all([
        safeCsv("data/hospitalisations_filterable_final.csv"),
        safeCsv("data/population_remoteness_by_year.csv"),
        safeCsv("data/population_age_sex_by_year.csv"),
        safeCsv("data/age_group_by_year.csv"),
        safeCsv("data/hospitalisations_by_year.csv"),
        safeCsv("data/road_user_by_year.csv"),
        safeCsv("data/age_road_user_by_year.csv"),
        safeCsv("data/age_sex_by_year.csv"),
        safeCsv("data/remoteness_by_year.csv"),
        safeCsv("data/road_user_counterparty_by_year.csv")
    ]).then(([
        masterRes,
        popRemoteRes,
        popAgeSexRes,
        ageRes,
        annualRes,
        userRes,
        ageUserRes,
        ageSexRes,
        remoteRes,
        userCounterpartyRes
    ]) => {
        if (!masterRes.ok || !masterRes.rows.length) {
            d3.select(".dashboard-body").insert("p", ":first-child")
                .attr("role", "alert").text("Hospitalisation data could not be loaded. Check the data folder and reload.");
            return;
        }
        const master = masterRes.rows;
        const popRemote = popRemoteRes.rows;
        const popAgeSex = popAgeSexRes.rows;
        const age = ageRes.rows;
        const annual = annualRes.rows;
        const user = userRes.rows;
        const ageUser = ageUserRes.rows;
        const ageSex = ageSexRes.rows;
        const remote = remoteRes.rows;
        const userCounterparty = userCounterpartyRes.rows;

        datasets.masterFilterable = master.map(d => ({
            year: String(d.year ?? d.Year ?? "").trim(),
            remoteness: normalizeRemoteness(d.remoteness ?? d.Remoteness),
            ageGroup: normalizeAgeGroup(d.age_group ?? d["age group"] ?? d.Age_Group ?? d["Age Group"]),
            sex: String(d.sex ?? d.Sex ?? "").trim(),
            roadUser: normalizeRoadUser(d.road_user ?? d["road user"] ?? d.Road_User ?? d["Road User"]),
            counterparty: String(d.counterparty ?? d.Counterparty ?? "").trim(),
            hospitalisations: parseNumber(d.hospitalisations ?? d.Hospitalisations ?? d.count, 0),
            bedDaysMissingCount: parseNumber(d.bed_days_missing_count, 0),
            bedDays: parseNumber(d.bed_days ?? d["bed days"] ?? d.Bed_Days ?? d["Bed Days"], 0)
        }));

        datasets.popRemoteness = popRemote.map(d => ({
            year: String(d.year ?? d.Year ?? "").trim(),
            remoteness: normalizeRemoteness(d.remoteness ?? d.Remoteness),
            population: parseNumber(d.population ?? d.Population ?? d.erp, 0)
        }));

        datasets.popAgeSex = popAgeSex.map(d => ({
            year: String(d.year ?? d.Year ?? "").trim(),
            sex: String(d.sex ?? d.Sex ?? "").trim(),
            ageGroup: normalizeAgeGroup(d.age_group ?? d["age group"] ?? d.Age_Group ?? d["Age Group"]),
            population: parseNumber(d.population ?? d.Population ?? d.erp, 0)
        }));

        datasets.ageGroup = age.map(d => ({
            year: String(d.year ?? d.Year ?? "").trim(),
            ageGroup: normalizeAgeGroup(d.age_group ?? d["age group"] ?? d.Age_Group ?? d["Age Group"]),
            hospitalisations: parseNumber(d.hospitalisations ?? d.Hospitalisations, 0)
        }));

        datasets.annualTotals = annual.map(d => ({
            year: String(d.year ?? d.Year ?? "").trim(),
            hospitalisations: parseNumber(d.hospitalisations ?? d.Hospitalisations, 0)
        }));

        datasets.roadUser = user.map(d => ({
            year: String(d.year ?? d.Year ?? "").trim(),
            roadUser: normalizeRoadUser(d.road_user ?? d["road user"] ?? d.Road_User ?? d["Road User"]),
            hospitalisations: parseNumber(d.hospitalisations ?? d.Hospitalisations, 0)
        }));

        datasets.ageRoadUser = ageUser.map(d => ({
            year: String(d.year ?? d.Year ?? "").trim(),
            ageGroup: normalizeAgeGroup(d.age_group ?? d["age group"] ?? d.Age_Group ?? d["Age Group"]),
            roadUser: normalizeRoadUser(d.road_user ?? d["road user"] ?? d.Road_User ?? d["Road User"]),
            hospitalisations: parseNumber(d.hospitalisations ?? d.Hospitalisations, 0)
        }));

        datasets.ageSex = ageSex.map(d => ({
            year: String(d.year ?? d.Year ?? "").trim(),
            ageGroup: normalizeAgeGroup(d.age_group ?? d["age group"] ?? d.Age_Group ?? d["Age Group"]),
            sex: String(d.sex ?? d.Sex ?? "").trim(),
            hospitalisations: parseNumber(d.hospitalisations ?? d.Hospitalisations, 0)
        }));

        datasets.remoteness = remote.map(d => ({
            year: String(d.year ?? d.Year ?? "").trim(),
            remoteness: normalizeRemoteness(d.remoteness ?? d.Remoteness),
            hospitalisations: parseNumber(d.hospitalisations ?? d.Hospitalisations, 0)
        }));

        datasets.roadUserCounterparty = userCounterparty.map(d => ({
            year: String(d.year ?? d.Year ?? "").trim(),
            roadUser: normalizeRoadUser(d.road_user ?? d["road user"] ?? d.Road_User ?? d["Road User"]),
            counterparty: String(d.counterparty ?? d.Counterparty ?? "").trim(),
            hospitalisations: parseNumber(d.hospitalisations ?? d.Hospitalisations, 0)
        }));

        const csvRoadUsers = Array.from(new Set(
            (datasets.roadUser.length > 0 ? datasets.roadUser : datasets.masterFilterable)
                .map(d => d.roadUser)
                .filter(Boolean)
        ));
        if (csvRoadUsers.length > 0) {
            DASHBOARD_CATEGORIES.roadUsers = csvRoadUsers;
            populateSelectOptions("#filter-roaduser", csvRoadUsers);
        }

        const csvAgeGroups = DASHBOARD_CATEGORIES.ageGroups.filter(ag =>
            (datasets.ageGroup.length > 0 ? datasets.ageGroup : datasets.masterFilterable)
                .some(d => d.ageGroup === ag)
        );
        if (csvAgeGroups.length > 0) {
            populateSelectOptions("#filter-age", csvAgeGroups);
        }

        populateSelectOptions("#filter-sex", Array.from(new Set(datasets.masterFilterable.map(d => d.sex))));
        setupInteractivity();
        updateDashboard();
    });
};

loadAllDatasets();