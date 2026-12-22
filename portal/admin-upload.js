(function () {

    "use strict";

    const API_URL =
        "https://script.google.com/macros/s/AKfycbxsC6I9sLmzg_bzkm4Lbk1zK9hCLcQzjQa98ANfdK8HffPEPHhROz9oUfc96fBlOXNn1Q/exec";

    const TOKEN_KEY = "sivmor_session_token";

    const $ = id => document.getElementById(id);

    let prepared = null;
    let sourceRows = null;
    let busy = false;
    let authorized = false;


    const SPECS = [

        ["Colors", "COLORS"],
        ["Processor", "PROCESSOR"],
        ["Chipset", "CHIPSET"],
        ["OS", "OS"],
        ["Resolution", "RESOLUTION"],
        ["Display_Size", "SIZE"],
        ["Display_Type", "DISPLAY TYPE"],

        [
            "External_Memory_Support",
            "EXTERNAL MEMORY SUPPORT"
        ],

        ["Rear_Camera", "REAR CAMERA"],
        ["Front_Camera", "FRONT CAMERA"],
        ["Battery_Capacity", "BATTERY CAPACITY"],
        ["Charging_Type", "CHARGING TYPE"]

    ];


    const COMPANIES = [

        "Samsung Finance",
        "Bajaj",
        "TVS",
        "IDFC",
        "HDB",
        "HDFC",
        "Home Credit"

    ];


    const HEADERS = {

        Models: [

            "Model_ID", "Brand", "Product_Category",
            "Model_Name", "Model_Status",

            ...SPECS.map(s => s[0]),

            "Image_URL"

        ],

        Variants: [

            "Variant_ID", "Model_ID", "RAM", "ROM",
            "Segment_Criteria", "NLC", "DP", "MOP",
            "Variant_Status", "Stock", "Last_Updated",
            "Variant_Label",

            ...SPECS.map(s => s[0] + "_Override")

        ],

        Schemes: [

            "Scheme_ID", "Apply_On", "Target_ID",
            "Scheme_Type", "Scheme_Name", "Amount_Type",
            "Amount", "Bank_Name", "Start_Date",
            "End_Date", "Eligibility", "Combinable",
            "Deduct_From_MOP", "Status", "Terms_Conditions"

        ],

        Finance_Plans: [

            "Finance_ID", "Apply_On", "Target_ID",
            "Finance_Company", "Plan_Name", "Tenure_Months",
            "Down_Payment", "EMI", "Interest_Type",
            "Processing_Fee", "Start_Date", "End_Date",
            "Status", "Terms_Conditions"

        ]

    };


    // =============================
    // BACKEND CONNECTION
    // =============================

    async function api(action, extra = {}) {

        const token = sessionStorage.getItem(
            TOKEN_KEY
        );

        if (!token) {

            throw new Error("Session expired.");

        }

        const response = await fetch(API_URL, {

            method: "POST",

            body: new URLSearchParams({

                ...extra,

                action,

                token

            }),

            credentials: "omit"

        });

        if (!response.ok) {

            throw new Error("Backend connection failed.");

        }

        const result = await response.json();

        if (!result.success) {

            throw new Error(

                result.message ||

                result.code ||

                "Request failed."

            );

        }

        return result;

    }


    function showMessage(text, error = false) {

        const el = $("sv-import-message");

        el.textContent = text;

        el.style.color = error

            ? "#b32632"

            : "#237647";

    }


    function updateButtons() {

        $("sv-excel-file").disabled =

            !authorized || busy;

        $("sv-process-file").disabled =

            !authorized || busy || !sourceRows;

        $("sv-download-file").disabled =

            !authorized || busy || !prepared;

        $("sv-publish-file").disabled =

            !authorized || busy || !prepared;

        $("sv-clear-data").disabled =

            !authorized || busy;

        $("sv-scheme-year").disabled = busy;

    }


    // =============================
    // LOAD EXCEL LIBRARY
    // =============================

    function loadLibrary() {

        if (window.XLSX) {

            return Promise.resolve();

        }

        return new Promise((resolve, reject) => {

            const script = document.createElement(
                "script"
            );

            script.src = "vendor/xlsx.full.min.js";

            script.onload = () => {

                if (window.XLSX) resolve();

                else reject(

                    new Error("Excel library missing.")

                );

            };

            script.onerror = () => reject(

                new Error("Could not load Excel library.")

            );

            document.head.appendChild(script);

        });

    }


    // =============================
    // DATA HELPERS
    // =============================

    const clean = v => String(v ?? "")

        .replace(/_x000B_/gi, " ")

        .replace(/\s+/g, " ")

        .trim();

    const norm = v => clean(v).toUpperCase();

    const headerKey = v => norm(v)

        .replace(/[^A-Z0-9]/g, "");

    const key = v => encodeURIComponent(norm(v));


    function number(value, label, required = false) {

        if (clean(value) === "") {

            if (required) {

                throw new Error(label + " is missing.");

            }

            return "";

        }

        const text = clean(value)

            .replace(/[₹,\s]/g, "");

        if (!/^(?:\d+\.?\d*|\.\d+)$/.test(text)) {

            throw new Error(

                label + " is not numeric."

            );

        }

        const n = Number(text);

        if (!Number.isFinite(n) || n < 0) {

            throw new Error(label + " is invalid.");

        }

        return n;

    }


    function dateISO(year, month, day) {

        const date = new Date(

            Date.UTC(year, month - 1, day)

        );

        if (

            date.getUTCFullYear() !== year ||

            date.getUTCMonth() !== month - 1 ||

            date.getUTCDate() !== day

        ) {

            throw new Error("Invalid calendar date.");

        }

        return date.toISOString().slice(0, 10);

    }


    const SHORT_TENURE =

        /^(\d{1,2})\s*([A-Z]+)\s*(?:TO|[-–—])\s*(\d{1,2})\s*([A-Z]+)$/;


    function tenure(value, year) {

        const text = norm(value);

        if (!text) return ["", ""];

        const full = text.match(

            /^(\d{4})-(\d{2})-(\d{2})\s*(?:TO|[-–—])\s*(\d{4})-(\d{2})-(\d{2})$/

        );

        let start, end;

        if (full) {

            start = dateISO(

                +full[1], +full[2], +full[3]

            );

            end = dateISO(

                +full[4], +full[5], +full[6]

            );

        } else {

            const m = text.match(SHORT_TENURE);

            if (!m) {

                throw new Error(

                    "Unrecognized tenure: " + text

                );

            }

            const months = [

                "JAN", "FEB", "MAR", "APR", "MAY", "JUN",
                "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"

            ];

            const sm = months.indexOf(

                m[2].slice(0, 3)

            ) + 1;

            const em = months.indexOf(

                m[4].slice(0, 3)

            ) + 1;

            if (!sm || !em) {

                throw new Error("Invalid tenure month.");

            }

            start = dateISO(year, sm, +m[1]);

            end = dateISO(

                em < sm ? year + 1 : year,

                em,

                +m[3]

            );

        }

        if (end < start) {

            throw new Error(

                "Scheme end precedes start."

            );

        }

        return [start, end];

    }


    // =============================
    // EXCEL CONVERTER
    // =============================

    function convert(rows, year) {

        const headers = rows[0].map(headerKey);

        const get = (row, name) =>

            row[headers.indexOf(headerKey(name))] ?? "";


        const required = [

            "BRAND", "PRODUCT CATEGORY",
            "SEGMENT CRITERIA", "Name", "VARIENT",
            "Model Status", "NLC", "DP", "MOP",
            "Sellout SUPPORT", "Sellout (Tenure)",
            "ADD. SCHEM", "Upgrade", "Upgrade Tenure",
            "Cashback", "BANK NAME", "CB Tenure",
            "Net Price", "RAM", "ROM", "STOCK",

            ...SPECS.map(s => s[1]),

            ...COMPANIES

        ];

        for (const name of required) {

            if (!headers.includes(headerKey(name))) {

                throw new Error(

                    "Missing column: " + name

                );

            }

        }

        const data = {};

        Object.keys(HEADERS).forEach(name => {

            data[name] = [HEADERS[name]];

        });

        const groups = new Map();

        const ids = new Set();

        const variants = [];

        const warnings = [];


        for (let i = 1; i < rows.length; i++) {

            const row = rows[i];

            if (!row.some(v => clean(v))) continue;

            try {

                const brand = norm(get(row, "BRAND"));

                const model = clean(get(row, "Name"));

                const label = clean(get(row, "VARIENT"));

                if (!brand || !model || !label) {

                    throw new Error(

                        "Brand, model or variant missing."

                    );

                }

                const mid =

                    "M-" + key(brand) + "|" + key(model);

                const vid =

                    "V-" + key(brand) + "|" +

                    key(model) + "|" +

                    key(label).replace(/%20/g, "");

                if (ids.has(vid)) {

                    throw new Error(

                        "Duplicate variant: " + model

                    );

                }

                ids.add(vid);


                const mop = number(

                    get(row, "MOP"), "MOP", true

                );

                const stock = norm(get(row, "STOCK"));

                if (!["YES", "NO"].includes(stock)) {

                    throw new Error(

                        "Stock must be YES or NO."

                    );

                }

                const specValues = SPECS.map(

                    s => clean(get(row, s[1]))

                );

                let ram = clean(get(row, "RAM"));

                if (/^\d+$/.test(ram)) {

                    ram = Number(ram);

                }

                let rom = clean(get(row, "ROM"))

                    .replace(/[()]/g, "")

                    .replace(/GB/gi, "")

                    .replace(/\s+/g, "")

                    .toUpperCase();

                if (/^\d+$/.test(rom)) {

                    rom = Number(rom);

                }

                const item = {

                    mid, vid, brand, model, label,

                    category: clean(

                        get(row, "PRODUCT CATEGORY")

                    ),

                    status: clean(

                        get(row, "Model Status")

                    ),

                    specs: specValues,

                    variantRow: [

                        vid, mid, ram, rom,

                        clean(get(row, "SEGMENT CRITERIA")),

                        number(get(row, "NLC"), "NLC"),

                        number(get(row, "DP"), "DP"),

                        mop,

                        clean(get(row, "Model Status")),

                        stock,

                        "",

                        label

                    ]

                };


                if (!groups.has(mid)) {

                    groups.set(mid, []);

                }

                groups.get(mid).push(item);

                variants.push(item);


                // Scheme conversion

                const types = [

                    ["SELLOUT", "Sellout SUPPORT",
                     "Sellout (Tenure)"],

                    ["UPGRADE", "Upgrade",
                     "Upgrade Tenure"],

                    ["CASHBACK", "Cashback",
                     "CB Tenure"],

                    ["ADDITIONAL", "ADD. SCHEM", ""]

                ];

                let total = 0;

                for (const [type, field, dateField] of types) {

                    const raw = clean(get(row, field));

                    if (!raw) continue;

                    const percent = raw.endsWith("%");

                    const amount = number(

                        percent ? raw.slice(0, -1) : raw,

                        field,

                        true

                    );

                    if (percent && amount > 100) {

                        throw new Error(

                            "Invalid offer percentage."

                        );

                    }

                    if (!amount) continue;

                    const [start, end] = tenure(

                        dateField ? get(row, dateField) : "",

                        year

                    );

                    if (!start) {

                        warnings.push(

                            `Row ${i + 1}: ${type} has no tenure.`

                        );

                    }

                    data.Schemes.push([

                        vid + "|" + type,

                        "VARIANT",

                        vid,

                        type,

                        field,

                        percent ? "PERCENT" : "FLAT",

                        amount,

                        type === "CASHBACK"

                            ? clean(get(row, "BANK NAME"))

                              || "ANY"

                            : "ANY",

                        start,

                        end,

                        "",

                        "YES",

                        "YES",

                        "ACTIVE",

                        ""

                    ]);

                    total += percent

                        ? mop * amount / 100

                        : amount;

                }

                if (total > mop) {

                    throw new Error(

                        "Discounts exceed MOP."

                    );

                }

                const oldNet = number(

                    get(row, "Net Price"),

                    "Net Price"

                );

                if (

                    oldNet !== "" &&

                    Math.abs(oldNet - (mop - total)) > 1

                ) {

                    warnings.push(

                        `Row ${i + 1}: Net Price mismatch.`

                    );

                }


                // Finance conversion

                for (const company of COMPANIES) {

                    const plan = clean(get(row, company));

                    if (!plan) continue;

                    data.Finance_Plans.push([

                        vid + "|" + key(company),

                        "VARIANT",

                        vid,

                        company,

                        plan,

                        "", "", "", "", "", "", "",

                        "ACTIVE",

                        ""

                    ]);

                }

            } catch (error) {

                throw new Error(

                    `Excel row ${i + 1}: ${error.message}`

                );

            }

        }


        // Common model specs plus variant overrides

        const defaults = new Map();

        for (const [mid, items] of groups) {

            const first = items[0];

            const shared = SPECS.map((spec, index) => {

                const values = new Map();

                for (const item of items) {

                    const value = item.specs[index];

                    if (value) {

                        values.set(norm(value), value);

                    }

                }

                if (values.size > 1) {

                    warnings.push(

                        `${first.brand} ${first.model}: ` +

                        `${spec[0]} varies by variant.`

                    );

                    return "";

                }

                return values.size

                    ? values.values().next().value

                    : "";

            });

            defaults.set(mid, shared);

            const statuses = new Set(

                items.map(item => norm(item.status))

            );

            data.Models.push([

                mid,

                first.brand,

                first.category,

                first.model,

                statuses.size === 1

                    ? first.status

                    : "",

                ...shared,

                ""

            ]);

        }


        for (const item of variants) {

            const shared = defaults.get(item.mid);

            data.Variants.push([

                ...item.variantRow,

                ...item.specs.map(

                    (value, i) =>

                        norm(value) === norm(shared[i])

                            ? ""

                            : value

                )

            ]);

        }

        if (data.Variants.length < 2) {

            throw new Error("No product data found.");

        }

        return { data, warnings };

    }


    // =============================
    // PREVIEW MANAGEMENT
    // =============================

    function resetPreview() {

        prepared = null;

        $("sv-import-preview").hidden = true;

        $("sv-warning-details").hidden = true;

        $("sv-warning-details").open = false;

        $("sv-import-warnings").textContent = "";

        updateButtons();

    }


    // =============================
    // READ SELECTED EXCEL
    // =============================

    async function readFile() {

        sourceRows = null;

        resetPreview();

        const file = $("sv-excel-file").files[0];

        if (!file) return;

        busy = true;

        updateButtons();

        try {

            await api("adminCheck");

            if (

                !file.name.toLowerCase().endsWith(".xlsx") ||

                file.size > 10 * 1024 * 1024

            ) {

                throw new Error(

                    "Select an .xlsx file under 10 MB."

                );

            }

            await loadLibrary();

            const workbook = XLSX.read(

                await file.arrayBuffer()

            );

            const sheet = workbook.Sheets[

                workbook.SheetNames.includes("Sheet1")

                    ? "Sheet1"

                    : workbook.SheetNames[0]

            ];

            const range = XLSX.utils.decode_range(

                sheet["!ref"] || "A1"

            );

            if (range.e.r > 10000 || range.e.c > 100) {

                throw new Error("Excel exceeds size limit.");

            }

            const rows = XLSX.utils.sheet_to_json(

                sheet,

                {

                    header: 1,

                    raw: true,

                    defval: "",

                    blankrows: true

                }

            );

            if (rows.length < 2) {

                throw new Error("Empty Excel file.");

            }

            sourceRows = rows;

            const headers = rows[0].map(headerKey);

            const tenureColumns = [

                "Sellout (Tenure)",

                "Upgrade Tenure",

                "CB Tenure"

            ].map(name => headers.indexOf(headerKey(name)));

            const yearRequired = rows.slice(1).some(

                row => tenureColumns.some(

                    col => col >= 0 &&

                    SHORT_TENURE.test(norm(row[col]))

                )

            );

            $("sv-year-wrapper").hidden =

                !yearRequired;

            $("sv-scheme-year").value =

                new Date().getFullYear();

            showMessage(

                "Excel selected. Ready to process."

            );

        } catch (error) {

            sourceRows = null;

            showMessage(error.message, true);

        } finally {

            busy = false;

            updateButtons();

        }

    }


    async function processFile() {

        if (!sourceRows) return;

        busy = true;

        resetPreview();

        try {

            await api("adminCheck");

            const year = Number(

                $("sv-scheme-year").value

            );

            if (

                !Number.isInteger(year) ||

                year < 2000 ||

                year > 2100

            ) {

                throw new Error("Invalid scheme year.");

            }

            const result = convert(sourceRows, year);

            prepared = result.data;

            $("sv-import-preview").textContent =

                `Models: ${prepared.Models.length - 1}\n` +

                `Variants: ${prepared.Variants.length - 1}\n` +

                `Schemes: ${prepared.Schemes.length - 1}\n` +

                `Finance Plans: ${prepared.Finance_Plans.length - 1}`;

            $("sv-import-preview").hidden = false;

            $("sv-warning-details").hidden =

                !result.warnings.length;

            $("sv-import-warnings").textContent =

                result.warnings.join("\n");


            showMessage(

                "Conversion successful. Ready to publish."

            );

        } catch (error) {

            resetPreview();

            showMessage(error.message, true);

        } finally {

            busy = false;

            updateButtons();

        }

    }


    // =============================
    // DOWNLOAD CONVERTED FILE
    // =============================

    async function downloadFile() {

        try {

            await api("adminCheck");

            if (!prepared) return;

            const workbook = XLSX.utils.book_new();

            for (const name of Object.keys(prepared)) {

                const sheet = XLSX.utils.aoa_to_sheet(

                    prepared[name]

                );

                XLSX.utils.book_append_sheet(

                    workbook,

                    sheet,

                    name

                );

            }

            XLSX.writeFile(

                workbook,

                "SIVMOR_Converted_Database.xlsx"

            );

        } catch (error) {

            showMessage(error.message, true);

        }

    }


    // =============================
    // DATABASE STATUS
    // =============================

    function displayStatus(result) {

        $("sv-db-status").textContent =

            `Models: ${result.models}\n` +

            `Variants: ${result.variants}\n` +

            `Schemes: ${result.schemes}\n` +

            `Finance: ${result.finance}`;

    }


    async function refreshStatus() {

        const result = await api("dbStatus");

        displayStatus(result);

    }


    // =============================
    // PUBLISH DATABASE
    // =============================

    async function publishDatabase() {

        if (!prepared || busy) return;

        const writeKey = $("sv-admin-key").value;

        if (!writeKey) {

            showMessage(

                "Enter Admin Security Key.",

                true

            );

            return;

        }

        if (!confirm(

            "Publish this database? Existing matching products " +

            "will be updated and new products added."

        )) return;

        busy = true;

        updateButtons();

        showMessage("Publishing database...");

        try {

            const result = await api(

                "publishDatabase",

                {

                    payload: JSON.stringify(prepared),

                    writeKey

                }

            );

            displayStatus(result);

            showMessage(

                "Database published successfully."

            );

        } catch (error) {

            showMessage(error.message, true);

        } finally {

            $("sv-admin-key").value = "";

            busy = false;

            updateButtons();

        }

    }


    // =============================
    // CLEAR ACTIVE DATABASE
    // =============================

    async function clearDatabase() {

        if (busy) return;

        const writeKey = $("sv-admin-key").value;

        if (!writeKey) {

            showMessage(

                "Enter Admin Security Key.",

                true

            );

            return;

        }

        if (!confirm(

            "Clear all active product data? " +

            "Login accounts and database backups will be retained."

        )) return;


        busy = true;

        updateButtons();

        showMessage("Clearing database...");

        try {

            const result = await api(

                "clearDatabase",

                {

                    writeKey,

                    confirm: "CLEAR"

                }

            );

            displayStatus(result);

            sourceRows = null;

            $("sv-excel-file").value = "";

            $("sv-year-wrapper").hidden = true;

            resetPreview();

            showMessage(

                "Active database cleared successfully."

            );

        } catch (error) {

            showMessage(error.message, true);

        } finally {

            $("sv-admin-key").value = "";

            busy = false;

            updateButtons();

        }

    }


    // =============================
    // INITIALIZE ADMIN PANEL
    // =============================

    async function authorize() {

        if ($("sv-admin-section").hidden) {

            authorized = false;

            sourceRows = null;

            resetPreview();

            return;

        }

        try {

            await api("adminCheck");

            authorized = true;

            await refreshStatus();

        } catch (error) {

            authorized = false;

            showMessage(error.message, true);

        }

        updateButtons();

    }


    function initialize() {

        const section = $("sv-admin-section");

        if (!section) return;

        $("sv-excel-file").addEventListener(

            "change",

            readFile

        );

        $("sv-scheme-year").addEventListener(

            "change",

            resetPreview

        );

        $("sv-process-file").addEventListener(

            "click",

            processFile

        );

        $("sv-download-file").addEventListener(

            "click",

            downloadFile

        );

        $("sv-publish-file").addEventListener(

            "click",

            publishDatabase

        );

        $("sv-clear-data").addEventListener(

            "click",

            clearDatabase

        );

        new MutationObserver(authorize).observe(

            section,

            {

                attributes: true,

                attributeFilter: ["hidden"]

            }

        );

        authorize();

    }


    if (document.readyState === "loading") {

        document.addEventListener(

            "DOMContentLoaded",

            initialize

        );

    } else {

        initialize();

    }

})();
