// AI prompt summary (V4, ChatGPT): apply Gia Khanh and Minh Hoang feedback with explicit rate units/periods, plain-language N/A recovery, category search, compact mobile filters and return-to-top; preserve source data and calculations.
// AI prompt summary (ChatGPT, V3): fix viewport tooltips, source-driven filters including Train, keyboard/table access, explicit units and error handling; preserve CSVs and rate rules.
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
    if (sel.empty()) return;

    const currentVal = sel.property("value");
    sel.selectAll("option").remove();
    sel.append("option").attr("value", "ALL").text("Select All");

    values.forEach(val => {
        sel.append("option").attr("value", val).text(val);
    });

    sel.property("value", values.includes(currentVal) ? currentVal : "ALL");
};

// V3: dropdowns reflect the master CSV, not an incomplete manually maintained list.
const sourceCategories = (key, preferred = []) => {
    const values = [...new Set(datasets.masterFilterable.map(row => row[key]).filter(Boolean))];
    return [...preferred.filter(value => values.includes(value)),
        ...values.filter(value => !preferred.includes(value)).sort((a, b) => a.localeCompare(b))];
};

// Search narrows the native option list without changing the active data filter.
const roadUserSearchMatches = query => {
    const search = String(query || "").trim().toLocaleLowerCase();
    return DASHBOARD_CATEGORIES.roadUsers.filter(value => value.toLocaleLowerCase().includes(search));
};
const refreshRoadUserOptions = query => {
    const matches = roadUserSearchMatches(query);
    const selected = globalState.roadUser;
    const visible = selected !== "ALL" && !matches.includes(selected) ? [selected, ...matches] : matches;
    populateSelectOptions("#filter-roaduser", visible);
    d3.select("#filter-roaduser").property("value", selected);
    const retained = selected !== "ALL" && !matches.includes(selected);
    d3.select("#roaduser-search-status").text(`${matches.length} matching road-user ${matches.length === 1 ? "category" : "categories"}.${retained ? ` Current selection retained: ${selected}.` : ""}`);
};

const showDataLoadFailure = message => {
    d3.select("#data-load-status").attr("hidden", null).attr("role", "alert");
    d3.select("#data-load-message").text(message);
    d3.select("#btn-reload-data").attr("hidden", null);
    d3.selectAll(".insight-box p").text("Data unavailable. Check your connection and use Reload page to try again.");
    d3.selectAll(".kpi-number, .gender-val").text("N/A");
};

const loadAllDatasets = () => {
    return Promise.all([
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
            showDataLoadFailure("Hospitalisation data could not be loaded. Check your connection and the data folder, then reload.");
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

        DASHBOARD_CATEGORIES.roadUsers = sourceCategories("roadUser", DASHBOARD_CATEGORIES.roadUsers);
        DASHBOARD_CATEGORIES.ageGroups = sourceCategories("ageGroup", DASHBOARD_CATEGORIES.ageGroups);
        DASHBOARD_CATEGORIES.counterparty = sourceCategories("counterparty", DASHBOARD_CATEGORIES.counterparty);
        populateSelectOptions("#filter-roaduser", DASHBOARD_CATEGORIES.roadUsers);
        populateSelectOptions("#filter-age", DASHBOARD_CATEGORIES.ageGroups);
        populateSelectOptions("#filter-counterparty", DASHBOARD_CATEGORIES.counterparty);
        populateSelectOptions("#filter-remoteness", sourceCategories("remoteness", DASHBOARD_CATEGORIES.remoteness));
        populateSelectOptions("#filter-sex", sourceCategories("sex", ["Male", "Female"]));
        setupInteractivity();
        updateDashboard();
        d3.select("#data-load-status").attr("hidden", true);
        if (!popRemoteRes.ok || !popAgeSexRes.ok) {
            d3.select("#data-load-status").attr("hidden", null);
            d3.select("#data-load-message").text("Some population data could not be loaded. Affected rates show N/A; Raw Counts remains available. Reload to retry.");
            d3.select("#btn-reload-data").attr("hidden", null);
        }
    }).catch(error => {
        console.error("Dashboard could not be initialised:", error);
        showDataLoadFailure("The dashboard could not be initialised. Reload the page to retry.");
    });
};

if (typeof d3 !== "undefined") loadAllDatasets();
