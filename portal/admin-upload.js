(function () {

    "use strict";

    // ==================================
    // CONFIGURATION
    // ==================================

    const API_URL =
        "https://script.google.com/macros/s/AKfycbxsC6I9sLmzg_bzkm4Lbk1zK9hCLcQzjQa98ANfdK8HffPEPHhROz9oUfc96fBlOXNn1Q/exec";

    const TOKEN_KEY = "sivmor_session_token";

    let convertedWorkbook = null;

    let libraryPromise = null;

    let processing = false;

    const $ = id => document.getElementById(id);


    // ==================================
    // ADMIN PERMISSION
    // ==================================

    async function verifyAdmin() {

        const token =
            sessionStorage.getItem(TOKEN_KEY);

        if (!token) {
            return false;
        }

        const response = await fetch(API_URL, {

            method: "POST",

            body: new URLSearchParams({

                action: "adminCheck",

                token: token

            }),

            credentials: "omit"

        });

        if (!response.ok) {
            return false;
        }

        const result = await response.json();

        return result.success === true &&
               result.user?.role === "ADMIN";

    }


    // ==================================
    // LOAD EXCEL LIBRARY
    // ==================================

    function loadExcelLibrary() {

        if (window.XLSX) {
            return Promise.resolve();
        }

        if (!libraryPromise) {

            libraryPromise = new Promise(
                (resolve, reject) => {

                    const script =
                        document.createElement("script");

                    script.src =
                        "vendor/xlsx.full.min.js";

                    script.onload = () => {

                        if (window.XLSX) {
                            resolve();
                        } else {
                            reject(new Error(
                                "Excel library unavailable."
                            ));
                        }

                    };

                    script.onerror = () => {

                        libraryPromise = null;

                        reject(new Error(
                            "Excel library could not load."
                        ));

                    };

                    document.head.appendChild(script);

                }
            );

        }

        return libraryPromise;

    }


    // ==================================
    // DATA CLEANING
    // ==================================

    function clean(value) {

        return String(value ?? "")
            .replace(/_x000B_/gi, " ")
            .replace(/\s+/g, " ")
            .trim();

    }

    function normalize(value) {

        return clean(value).toUpperCase();

    }

    function headerKey(value) {

        return normalize(value)
            .replace(/[^A-Z0-9]/g, "");

    }

    function makeKey(value) {

        return encodeURIComponent(
            normalize(value)
        );

    }

    function money(value, label, required = false) {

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
                label + " must contain a numeric amount."
            );

        }

        const number = Number(text);

        if (!Number.isFinite(number) || number < 0) {
            throw new Error(label + " is invalid.");
        }

        return number;

    }

    function offerAmount(value, label) {

        const text = clean(value);

        if (text.endsWith("%")) {

            const amount = money(
                text.slice(0, -1),
                label,
                true
            );

            if (amount > 100) {
                throw new Error(
                    label + " percentage exceeds 100."
                );
            }

            return {
                type: "PERCENT",
                amount
            };

        }

        return {

            type: "FLAT",

            amount: money(value, label, true)

        };

    }


    // ==================================
    // TENURE DATE CONVERTER
    // ==================================

    function isoDate(year, month, day) {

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

    function parseTenure(value, year) {

        const text = normalize(value);

        if (!text) {
            return ["", ""];
        }

        // ISO date range
        const iso = text.match(

            /^(\d{4})-(\d{2})-(\d{2})\s*(?:TO|[-–—])\s*(\d{4})-(\d{2})-(\d{2})$/

        );

        if (iso) {

            const start = isoDate(
                +iso[1], +iso[2], +iso[3]
            );

            const end = isoDate(
                +iso[4], +iso[5], +iso[6]
            );

            if (end < start) {

                throw new Error(
                    "Scheme end date is before start date."
                );

            }

            return [start, end];

        }


        // Example: 8 DEC - 31 DEC

        const match = text.match(

            /^(\d{1,2})\s*([A-Z]+)\s*(?:TO|[-–—])\s*(\d{1,2})\s*([A-Z]+)$/

        );

        if (!match) {

            throw new Error(
                "Unrecognized scheme tenure: " + text
            );

        }

        const months = {

            JAN: 1,
            FEB: 2,
            MAR: 3,
            APR: 4,
            MAY: 5,
            JUN: 6,
            JUL: 7,
            AUG: 8,
            SEP: 9,
            OCT: 10,
            NOV: 11,
            DEC: 12

        };

        const startMonth = months[
            match[2].slice(0, 3)
        ];

        const endMonth = months[
            match[4].slice(0, 3)
        ];

        if (!startMonth || !endMonth) {

            throw new Error(
                "Invalid month in scheme tenure."
            );

        }

        const endYear = endMonth < startMonth
            ? year + 1
            : year;

        const start = isoDate(
            year,
            startMonth,
            +match[1]
        );

        const end = isoDate(
            endYear,
            endMonth,
            +match[3]
        );

        if (end < start) {

            throw new Error(
                "Invalid scheme date range."
            );

        }

        return [start, end];

    }


    // ==================================
    // MODEL SPECIFICATION MAPPING
    // ==================================

    const SPEC_FIELDS = [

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


    const FINANCE_COMPANIES = [

        "Samsung Finance",

        "Bajaj",

        "TVS",

        "IDFC",

        "HDB",

        "HDFC",

        "Home Credit"

    ];


    // ==================================
    // MAIN CONVERSION ENGINE
    // ==================================

    function convertRows(rows, year) {

        if (rows.length < 2) {

            throw new Error(
                "Excel does not contain product data."
            );

        }

        const headers = rows[0].map(headerKey);

        const requiredHeaders = [

            "BRAND",

            "PRODUCT CATEGORY",

            "SEGMENT CRITERIA",

            "Name",

            "VARIENT",

            "Model Status",

            "NLC",

            "DP",

            "MOP",

            "Sellout SUPPORT",

            "Sellout (Tenure)",

            "ADD. SCHEM",

            "Upgrade",

            "Upgrade Tenure",

            "Cashback",

            "BANK NAME",

            "CB Tenure",

            "Net Price",

            "RAM",

            "ROM",

            "STOCK",

            ...SPEC_FIELDS.map(item => item[1]),

            ...FINANCE_COMPANIES

        ];

        const missing = requiredHeaders.filter(

            name => !headers.includes(
                headerKey(name)
            )

        );

        if (missing.length) {

            throw new Error(

                "Missing Excel columns:\n" +

                missing.join(", ")

            );

        }

        const read = (row, name) =>

            row[headers.indexOf(headerKey(name))]
            ?? "";


        const groups = new Map();

        const seenVariants = new Set();

        const variants = [];

        const schemes = [];

        const financePlans = [];

        const warnings = [];


        // ==============================
        // PROCESS EACH ORIGINAL ROW
        // ==============================

        for (let index = 1;

             index < rows.length;

             index++) {

            const row = rows[index];

            if (!row.some(value => clean(value))) {

                continue;

            }

            try {

                const brand = normalize(
                    read(row, "BRAND")
                );

                const model = clean(
                    read(row, "Name")
                );

                const variant = clean(
                    read(row, "VARIENT")
                );

                if (!brand || !model || !variant) {

                    throw new Error(

                        "Brand, model or variant is missing."

                    );

                }

                const modelId =

                    "M-" +

                    makeKey(brand) +

                    "|" +

                    makeKey(model);


                const variantId =

                    "V-" +

                    makeKey(brand) +

                    "|" +

                    makeKey(model) +

                    "|" +

                    makeKey(variant)
                        .replace(/%20/g, "");


                if (seenVariants.has(variantId)) {

                    throw new Error(

                        "Duplicate variant: " +

                        brand + " " +

                        model + " " +

                        variant

                    );

                }

                seenVariants.add(variantId);


                const specifications = {};

                for (const [name, source] of SPEC_FIELDS) {

                    specifications[name] = clean(
                        read(row, source)
                    );

                }


                const item = {

                    modelId,

                    variantId,

                    brand,

                    model,

                    variant,

                    category: clean(
                        read(row, "PRODUCT CATEGORY")
                    ),

                    segment: clean(
                        read(row, "SEGMENT CRITERIA")
                    ),

                    status: clean(
                        read(row, "Model Status")
                    ),

                    ram: clean(
                        read(row, "RAM")
                    ),

                    rom: clean(
                        read(row, "ROM")
                    ),

                    nlc: money(
                        read(row, "NLC"),
                        "NLC"
                    ),

                    dp: money(
                        read(row, "DP"),
                        "DP"
                    ),

                    mop: money(
                        read(row, "MOP"),
                        "MOP",
                        true
                    ),

                    stock: normalize(
                        read(row, "STOCK")
                    ),

                    specifications

                };


                if (item.ram && /^\d+$/.test(item.ram)) {

                    item.ram = Number(item.ram);

                }

                item.rom = String(item.rom)
                    .replace(/[()]/g, "")
                    .replace(/GB/gi, "")
                    .replace(/\s+/g, "")
                    .toUpperCase();

                if (/^\d+$/.test(item.rom)) {

                    item.rom = Number(item.rom);

                }


                if (!groups.has(modelId)) {

                    groups.set(modelId, []);

                }

                groups.get(modelId).push(item);

                variants.push(item);


                // ==========================
                // CONVERT ALL SCHEMES
                // ==========================

                const offerColumns = [

                    [
                        "SELLOUT",
                        "Sellout Support",
                        "Sellout (Tenure)"
                    ],

                    [
                        "UPGRADE",
                        "Upgrade",
                        "Upgrade Tenure"
                    ],

                    [
                        "CASHBACK",
                        "Cashback",
                        "CB Tenure"
                    ],

                    [
                        "ADDITIONAL",
                        "ADD. SCHEM",
                        ""
                    ]

                ];

                let totalDiscount = 0;

                for (

                    const [type, column, tenureColumn]

                    of offerColumns

                ) {

                    const value = read(row, column);

                    if (clean(value) === "") {

                        continue;

                    }

                    const offer = offerAmount(
                        value,
                        column
                    );

                    if (offer.amount === 0) {
                        continue;
                    }

                    const [startDate, endDate] =

                        parseTenure(

                            tenureColumn

                            ? read(row, tenureColumn)

                            : "",

                            year

                        );


                    if (!startDate) {

                        warnings.push(

                            `Row ${index + 1}: ` +

                            `${type} has no tenure.`

                        );

                    }


                    const bank = type === "CASHBACK"

                        ? clean(
                            read(row, "BANK NAME")
                          ) || "ANY"

                        : "ANY";


                    schemes.push([

                        variantId + "|" + type,

                        "VARIANT",

                        variantId,

                        type,

                        column,

                        offer.type,

                        offer.amount,

                        bank,

                        startDate,

                        endDate,

                        "",

                        "YES",

                        "YES",

                        "ACTIVE",

                        ""

                    ]);


                    totalDiscount +=

                        offer.type === "PERCENT"

                        ? item.mop * offer.amount / 100

                        : offer.amount;

                }


                // Check existing net price.

                const originalNet = money(

                    read(row, "Net Price"),

                    "Net Price"

                );

                const calculatedNet =

                    item.mop - totalDiscount;

                if (calculatedNet < 0) {

                    throw new Error(

                        "Total discounts exceed MOP."

                    );

                }

                if (

                    originalNet !== "" &&

                    Math.abs(

                        originalNet - calculatedNet

                    ) > 1

                ) {

                    warnings.push(

                        `Row ${index + 1}: ` +

                        "Net Price differs from calculated price."

                    );

                }


                // ==========================
                // CONVERT FINANCE DETAILS
                // ==========================

                for (const company of FINANCE_COMPANIES) {

                    const details = clean(
                        read(row, company)
                    );

                    if (!details) {

                        continue;

                    }

                    financePlans.push([

                        variantId + "|" + makeKey(company),

                        "VARIANT",

                        variantId,

                        company,

                        details,

                        "",

                        "",

                        "",

                        "",

                        "",

                        "",

                        "",

                        "ACTIVE",

                        ""

                    ]);

                }

            } catch (error) {

                throw new Error(

                    "Excel row " + (index + 1) +

                    ": " + error.message

                );

            }

        }


        // ==============================
        // NORMALIZE MODEL MASTER
        // ==============================

        const modelRows = [];

        const modelDefaults = new Map();


        for (const [modelId, items] of groups) {

            const first = items[0];

            const defaults = {};

            for (const [field] of SPEC_FIELDS) {

                const values = new Map();

                for (const item of items) {

                    const value =

                        item.specifications[field];

                    if (value) {

                        values.set(
                            normalize(value),
                            value
                        );

                    }

                }

                if (values.size > 1) {

                    defaults[field] = "";

                    warnings.push(

                        `${first.brand} ${first.model}: ` +

                        `${field} varies by variant; ` +

                        "values preserved in Variants."

                    );

                } else {

                    defaults[field] =

                        values.size === 1

                        ? values.values().next().value

                        : "";

                }

            }

            modelDefaults.set(modelId, defaults);

            const statuses = new Set(

                items.map(item =>

                    normalize(item.status)

                )

            );


            modelRows.push([

                modelId,

                first.brand,

                first.category,

                first.model,

                statuses.size === 1
                    ? first.status
                    : "",

                ...SPEC_FIELDS.map(

                    ([field]) => defaults[field]

                ),

                ""

            ]);

        }


        // ==============================
        // GENERATE VARIANT ROWS
        // ==============================

        const variantRows = variants.map(item => {

            const defaults = modelDefaults.get(
                item.modelId
            );

            return [

                item.variantId,

                item.modelId,

                item.ram,

                item.rom,

                item.segment,

                item.nlc,

                item.dp,

                item.mop,

                item.status,

                item.stock,

                "",

                item.variant,

                ...SPEC_FIELDS.map(([field]) => {

                    const value =
                        item.specifications[field];

                    return normalize(value) ===
                           normalize(defaults[field])

                        ? ""

                        : value;

                })

            ];

        });


        // ==============================
        // GENERATE FOUR DATA TABLES
        // ==============================

        return {

            models: [

                [

                    "Model_ID",

                    "Brand",

                    "Product_Category",

                    "Model_Name",

                    "Model_Status",

                    ...SPEC_FIELDS.map(([field]) => field),

                    "Image_URL"

                ],

                ...modelRows

            ],


            variants: [

                [

                    "Variant_ID",

                    "Model_ID",

                    "RAM",

                    "ROM",

                    "Segment_Criteria",

                    "NLC",

                    "DP",

                    "MOP",

                    "Variant_Status",

                    "Stock",

                    "Last_Updated",

                    "Variant_Label",

                    ...SPEC_FIELDS.map(

                        ([field]) => field + "_Override"

                    )

                ],

                ...variantRows

            ],


            schemes: [

                [

                    "Scheme_ID",

                    "Apply_On",

                    "Target_ID",

                    "Scheme_Type",

                    "Scheme_Name",

                    "Amount_Type",

                    "Amount",

                    "Bank_Name",

                    "Start_Date",

                    "End_Date",

                    "Eligibility",

                    "Combinable",

                    "Deduct_From_MOP",

                    "Status",

                    "Terms_Conditions"

                ],

                ...schemes

            ],


            finance: [

                [

                    "Finance_ID",

                    "Apply_On",

                    "Target_ID",

                    "Finance_Company",

                    "Plan_Name",

                    "Tenure_Months",

                    "Down_Payment",

                    "EMI",

                    "Interest_Type",

                    "Processing_Fee",

                    "Start_Date",

                    "End_Date",

                    "Status",

                    "Terms_Conditions"

                ],

                ...financePlans

            ],

            warnings

        };

    }


    // ==================================
    // BUILD EXCEL FILE
    // ==================================

    function createWorkbook(data) {

        const workbook = XLSX.utils.book_new();

        const tables = [

            ["Models", data.models],

            ["Variants", data.variants],

            ["Schemes", data.schemes],

            ["Finance_Plans", data.finance]

        ];

        for (const [name, rows] of tables) {

            const sheet = XLSX.utils.aoa_to_sheet(
                rows
            );

            sheet["!cols"] = rows[0].map(
                header => ({

                    wch: Math.max(
                        17,
                        String(header).length + 3
                    )

                })
            );

            if (rows.length > 1) {

                sheet["!autofilter"] = {

                    ref: sheet["!ref"]

                };

            }

            XLSX.utils.book_append_sheet(

                workbook,

                sheet,

                name

            );

        }

        return workbook;

    }


    // ==================================
    // RESET PREVIEW
    // ==================================

    function resetPreview() {

        convertedWorkbook = null;

        $("sv-import-preview").hidden = true;

        $("sv-download-file").disabled = true;

        $("sv-import-warnings").textContent = "";

        $("sv-import-message").textContent = "";

    }


    // ==================================
    // PROCESS UPLOADED FILE
    // ==================================

    async function processFile() {

        if (processing) {
            return;
        }

        resetPreview();

        const file = $("sv-excel-file").files[0];

        const year = Number(
            $("sv-scheme-year").value
        );

        const message = $("sv-import-message");

        if (!file) {

            message.textContent =

                "Please select an Excel file.";

            return;

        }

        if (!file.name.toLowerCase().endsWith(".xlsx")) {

            message.textContent =

                "Only .xlsx files are supported.";

            return;

        }

        if (file.size > 10 * 1024 * 1024) {

            message.textContent =

                "Maximum supported file size: 10 MB.";

            return;

        }

        if (

            !Number.isInteger(year) ||

            year < 2000 ||

            year > 2100

        ) {

            message.textContent =

                "Enter a valid scheme year.";

            return;

        }

        processing = true;

        $("sv-process-file").disabled = true;

        $("sv-excel-file").disabled = true;

        $("sv-scheme-year").disabled = true;

        message.textContent =

            "Checking permission and processing Excel...";


        try {

            if (!(await verifyAdmin())) {

                throw new Error(

                    "Admin access denied."

                );

            }

            await loadExcelLibrary();

            const buffer = await file.arrayBuffer();

            const original = XLSX.read(buffer);

            const sourceName = original.SheetNames
                .includes("Sheet1")

                ? "Sheet1"

                : original.SheetNames[0];

            const source = original.Sheets[sourceName];

            const range = XLSX.utils.decode_range(

                source["!ref"] || "A1"

            );

            if (

                range.e.r > 10000 ||

                range.e.c > 100

            ) {

                throw new Error(

                    "File exceeds converter limits."

                );

            }


            const rows = XLSX.utils.sheet_to_json(

                source,

                {

                    header: 1,

                    raw: true,

                    defval: "",

                    blankrows: true

                }

            );


            const data = convertRows(rows, year);

            convertedWorkbook = createWorkbook(data);


            $("sv-model-count").textContent =

                data.models.length - 1;

            $("sv-variant-count").textContent =

                data.variants.length - 1;

            $("sv-scheme-count").textContent =

                data.schemes.length - 1;

            $("sv-finance-count").textContent =

                data.finance.length - 1;


            $("sv-import-preview").hidden = false;

            $("sv-download-file").disabled = false;

            message.textContent =

                "Excel successfully converted. " +

                "Review the warnings before continuing.";


            $("sv-import-warnings").textContent =

                data.warnings.length

                ? data.warnings.join("\n")

                : "No conversion warnings.";


        } catch (error) {

            resetPreview();

            message.textContent = error.message;

        } finally {

            processing = false;

            $("sv-process-file").disabled = false;

            $("sv-excel-file").disabled = false;

            $("sv-scheme-year").disabled = false;

        }

    }


    // ==================================
    // DOWNLOAD CONVERTED EXCEL
    // ==================================

    async function downloadConverted() {

        try {

            if (!(await verifyAdmin())) {

                throw new Error(

                    "Admin permission expired."

                );

            }

            if (!convertedWorkbook) {

                throw new Error(

                    "Process an Excel file first."

                );

            }

            XLSX.writeFile(

                convertedWorkbook,

                "SIVMOR_Converted_Database.xlsx"

            );

        } catch (error) {

            $("sv-import-message").textContent =

                error.message;

        }

    }


    // ==================================
    // INITIALIZATION
    // ==================================

    function initialize() {

        const section = $("sv-admin-section");

        if (!section) {

            return;

        }

        async function enableControls() {

            if (section.hidden) {

                resetPreview();

                $("sv-excel-file").disabled = true;

                $("sv-process-file").disabled = true;

                return;

            }

            try {

                const authorized = await verifyAdmin();

                $("sv-excel-file").disabled = !authorized;

                $("sv-process-file").disabled =

                    !authorized || processing;

            } catch (error) {

                $("sv-import-message").textContent =

                    "Could not verify admin access.";

            }

        }


        $("sv-process-file").addEventListener(

            "click",

            processFile

        );

        $("sv-download-file").addEventListener(

            "click",

            downloadConverted

        );

        $("sv-excel-file").addEventListener(

            "change",

            resetPreview

        );

        $("sv-scheme-year").addEventListener(

            "change",

            resetPreview

        );


        const observer = new MutationObserver(

            enableControls

        );

        observer.observe(section, {

            attributes: true,

            attributeFilter: ["hidden"]

        });

        enableControls();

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
