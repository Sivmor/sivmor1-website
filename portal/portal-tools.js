
(() => {
  "use strict";

  const API_URL =
    "https://script.google.com/macros/s/AKfycbxsC6I9sLmzg_bzkm4Lbk1zK9hCLcQzjQa98ANfdK8HffPEPHhROz9oUfc96fBlOXNn1Q/exec";

  const BASE = new URL(".", document.currentScript.src);
  const TOKEN_KEY = "sivmor_session_token";
  const EXPIRY_KEY = "sivmor_session_expiry";
  const REPORT_TTL = 20000;

  const $ = id => document.getElementById(id);

  const clean = value => String(value ?? "").trim();

  const norm = value =>
    clean(value).replace(/\s+/g, " ").toUpperCase();

  const token = () =>
    sessionStorage.getItem(TOKEN_KEY) || "";

  const css = document.createElement("link");

  css.rel = "stylesheet";
  css.href = new URL("portal-tools.css", BASE).href;

  document.head.appendChild(css);

  function make(tag, className, text) {
    const el = document.createElement(tag);

    if (className) el.className = className;
    if (text !== undefined) el.textContent = String(text);

    return el;
  }

  function btn(text, cls = "svx-btn") {
    const el = make("button", cls, text);
    el.type = "button";
    return el;
  }

  let currentToken = token();
  let catalogReady = false;
  let catalogVersion = "";
  let cachedBrands = [];
  let catalogGeneration = 0;

  const reportCache = new Map();
  const vendorPromises = new Map();

  // ====================================
  // SESSION MANAGEMENT
  // ====================================

  function sessionValid(expectedToken) {
    if (!expectedToken || token() !== expectedToken) {
      return false;
    }

    let expiry = Number(
      sessionStorage.getItem(EXPIRY_KEY)
    );

    if (expiry > 0 && expiry < 1e12) {
      expiry *= 1000;
    }

    return expiry > Date.now();
  }

  function syncSession() {
    const next = token();

    if (next !== currentToken) {
      currentToken = next;
      catalogGeneration++;
      cachedBrands = [];
      catalogReady = false;
      catalogVersion = "";
      reportCache.clear();
    }
  }

  window.addEventListener("sv:catalog-loading", () => {
    syncSession();

    catalogGeneration++;
    catalogReady = false;
    cachedBrands = [];
    reportCache.clear();

    updateDownloadButton();
  });

  window.addEventListener("sv:catalog-ready", event => {
    syncSession();

    if (!sessionValid(currentToken)) return;

    const detail = event.detail || {};
    const nextVersion = String(detail.version || "");

    if (nextVersion !== catalogVersion) {
      catalogGeneration++;
      reportCache.clear();
    }

    catalogVersion = nextVersion;

    cachedBrands = [
      ...new Set(
        (detail.brands || []).map(norm).filter(Boolean)
      )
    ].sort();

    catalogReady = true;

    updateDownloadButton();
  });

  // ====================================
  // API CONNECTION
  // ====================================

  async function api(operation, values = {}) {
    const activeToken = token();

    if (!sessionValid(activeToken)) {
      throw new Error("Please login again.");
    }

    const controller = new AbortController();

    const timer = setTimeout(
      () => controller.abort(),
      60000
    );

    try {
      const response = await fetch(API_URL, {
        method: "POST",

        body: new URLSearchParams({
          ...values,
          action: "getCatalog",
          operation,
          token: activeToken
        }),

        redirect: "follow",
        credentials: "omit",
        signal: controller.signal
      });

      if (!response.ok) {
        throw new Error("Server connection failed.");
      }

      const data = await response.json();

      if (!data.success) {
        throw new Error(
          data.message || "Request failed."
        );
      }

      if (!sessionValid(activeToken)) {
        throw new Error("Session expired.");
      }

      return data;

    } catch (error) {

      if (error.name === "AbortError") {
        throw new Error(
          "Request timed out. Please try again."
        );
      }

      throw error;

    } finally {
      clearTimeout(timer);
    }
  }

  // ====================================
  // DIALOG
  // ====================================

  function openDialog(title) {
    const dialog = make("dialog", "svx-dialog");

    const header = make(
      "div",
      "svx-dialog-header"
    );

    const close = btn("×", "svx-close");

    close.setAttribute("aria-label", "Close");

    header.append(make("h3", "", title), close);

    const content = make(
      "div",
      "svx-dialog-content"
    );

    const status = make(
      "div",
      "svx-dialog-status"
    );

    status.setAttribute("aria-live", "polite");

    const urls = [];

    dialog.append(header, content, status);

    close.onclick = () => dialog.close();

    dialog.addEventListener("close", () => {
      urls.forEach(url => URL.revokeObjectURL(url));
      dialog.remove();
    });

    document.body.append(dialog);

    dialog.showModal();

    return {
      dialog,
      content,
      urls,

      message(text = "", error = false) {
        status.textContent = text;

        status.classList.toggle(
          "svx-error",
          error
        );
      }
    };
  }

  // ====================================
  // ADMIN BACKUP MANAGEMENT
  // ====================================

  async function openBackupManager() {
    if (norm($("sv-role")?.textContent) !== "ADMIN") {
      return;
    }

    const panel = openDialog("Delete Old Backups");

    const info = make(
      "div",
      "svx-backup-info",
      "Checking backups..."
    );

    const warning = make(
      "p",
      "svx-danger-note",
      "Old backup tabs will be permanently deleted. Active database and login accounts will be protected."
    );

    const label = make(
      "label",
      "svx-label",
      "Admin Passkey"
    );

    const input = make("input", "svx-input");

    input.type = "password";
    input.id = "svx-backup-key";
    input.autocomplete = "new-password";
    input.placeholder = "Enter admin passkey";

    label.htmlFor = input.id;

    const remove = btn(
      "Delete All Old Backups",
      "svx-btn svx-danger-btn"
    );

    remove.disabled = true;

    panel.content.append(
      info,
      warning,
      label,
      input,
      remove
    );

    async function loadStatus() {
      const data = await api("backupStatus");

      if (!panel.dialog.open) return;

      info.textContent =
        data.backupCount + " backup version(s), " +
        data.tabCount + " old sheet tab(s)";

      if (data.skippedCount) {
        info.textContent +=
          " · " + data.skippedCount +
          " unrecognized tabs protected";
      }

      remove.disabled = data.tabCount === 0;
    }

    loadStatus().catch(error => {
      panel.message(error.message, true);
    });

    remove.onclick = async () => {
      if (!input.value) {
        panel.message("Enter admin passkey.", true);
        return;
      }

      if (!confirm(
        "Permanently delete recognized old backup tabs?"
      )) return;

      const writeKey = input.value;

      input.value = "";
      input.disabled = true;
      remove.disabled = true;

      panel.message("Deleting old backups...");

      try {
        const data = await api("deleteBackups", {
          confirm: "DELETE_BACKUPS",
          writeKey
        });

        panel.message(data.message);

        await loadStatus();

      } catch (error) {
        panel.message(error.message, true);
        remove.disabled = false;

      } finally {
        input.disabled = false;
      }
    };
  }

  // ====================================
  // LIBRARY LOADING
  // ====================================

  function loadVendor(file, ready) {
    if (ready()) return Promise.resolve();

    if (vendorPromises.has(file)) {
      return vendorPromises.get(file);
    }

    const promise = new Promise((resolve, reject) => {
      const script = document.createElement("script");

      script.src = new URL(
        "vendor/" + file,
        BASE
      ).href;

      script.onload = () => {
        if (ready()) {
          resolve();
        } else {
          reject(
            new Error("Unable to initialize " + file)
          );
        }
      };

      script.onerror = () => {
        script.remove();

        reject(
          new Error("Missing library: " + file)
        );
      };

      document.head.appendChild(script);

    }).catch(error => {
      vendorPromises.delete(file);
      throw error;
    });

    vendorPromises.set(file, promise);

    return promise;
  }

  // ====================================
  // UNIQUE BRAND COLOURS
  // ====================================

  const BRAND_THEMES = {
    SAMSUNG: ["#1428A0", "#EDF1FF", "#FFFFFF"],
    VIVO: ["#006FCE", "#E8F5FF", "#FFFFFF"],
    OPPO: ["#00834F", "#EAF7EF", "#FFFFFF"],
    REALME: ["#E4A900", "#FFF6D7", "#202020"],
    MI: ["#F26716", "#FFF1E8", "#202020"],
    XIAOMI: ["#F57800", "#FFF1DE", "#202020"],
    REDMI: ["#C43C21", "#FFF0EC", "#FFFFFF"],
    APPLE: ["#424245", "#F1F2F4", "#FFFFFF"],
    IPHONE: ["#66666B", "#F2F2F5", "#FFFFFF"],
    MOTOROLA: ["#006D80", "#E7F5F7", "#FFFFFF"],
    GOOGLE: ["#2459B8", "#EBF3FF", "#FFFFFF"],
    "GOOGLE PIXEL": ["#1967D2", "#EAF3FF", "#FFFFFF"],
    PIXEL: ["#3458C7", "#EEF0FF", "#FFFFFF"],
    TECNO: ["#00ACCF", "#E5FAFF", "#102D38"],
    LAVA: ["#961B37", "#FCECF0", "#FFFFFF"],
    POCO: ["#302A06", "#FFF9D9", "#FFD500"],
    ONEPLUS: ["#D70018", "#FFF0F1", "#FFFFFF"],
    NOTHING: ["#111111", "#F3F3F3", "#FFFFFF"],
    IQOO: ["#B76D00", "#FFF4D6", "#FFFFFF"],
    HONOR: ["#6343AF", "#F2EEFC", "#FFFFFF"],
    INFINIX: ["#49791D", "#F0F9E6", "#FFFFFF"],
    ITEL: ["#BB376F", "#FCECF4", "#FFFFFF"],
    NOKIA: ["#416479", "#EAF3F7", "#FFFFFF"],
    HUAWEI: ["#AA1826", "#FFF0EE", "#FFFFFF"]
  };

  function hashBrand(name) {
    let hash = 2166136261;

    for (const char of name) {
      hash = Math.imul(
        hash ^ char.codePointAt(0),
        16777619
      );
    }

    return hash >>> 0;
  }

  function hslHex(h, s, l) {
    s /= 100;
    l /= 100;

    const a = s * Math.min(l, 1 - l);

    const channel = n => {
      const k = (n + h / 30) % 12;

      const v = l - a * Math.max(
        -1,
        Math.min(k - 3, 9 - k, 1)
      );

      return Math.round(255 * v)
        .toString(16)
        .padStart(2, "0");
    };

    return "#" + channel(0) + channel(8) + channel(4);
  }

  function brandTheme(brand) {
    const name = norm(brand);

    if (
      Object.prototype.hasOwnProperty.call(
        BRAND_THEMES,
        name
      )
    ) {
      const [main, pale, ink] = BRAND_THEMES[name];

      return {
        main,
        pale,
        ink,

        accents: ["GOOGLE", "GOOGLE PIXEL", "PIXEL"]
          .includes(name)
          ? ["#4285F4", "#EA4335", "#FBBC05", "#34A853"]
          : name === "POCO" ? ["#FFD500"] : []
      };
    }

    const used = new Set(
      Object.values(BRAND_THEMES).map(t => t[0])
    );

    const names = [
      ...new Set([...cachedBrands, name].map(norm))
    ].filter(n =>
      !Object.prototype.hasOwnProperty.call(
        BRAND_THEMES,
        n
      )
    ).sort();

    for (const n of names) {
      const hash = hashBrand(n);

      let hue = hash % 360;

      const light = 30 + ((hash >>> 9) % 12);
      const saturation = 45 + ((hash >>> 16) % 36);

      let main = hslHex(hue, saturation, light);

      while (used.has(main)) {
        hue = (hue + 137) % 360;
        main = hslHex(hue, saturation, light);
      }

      used.add(main);

      if (n === name) {
        return {
          main,
          pale: hslHex(hue, 48, 95),
          ink: "#FFFFFF",
          accents: []
        };
      }
    }
  }

  // ====================================
  // REPORT SECURITY
  // ====================================

  const PRODUCT_HEADERS = [
    "Model Name",
    "Variant",
    "MOP",
    "DP",
    "Sellout Support",
    "Sellout Validity",
    "Upgrade",
    "Upgrade Validity",
    "Cashback",
    "Cashback Validity"
  ];

  const FINANCE_HEADERS = [
    "Finance Company",
    "Plan",
    "Tenure",
    "Down Payment",
    "EMI",
    "Interest Type",
    "Processing Fee",
    "Validity"
  ];

  function validateReport(report) {
    if (
      !report ||
      report.title !== "Scheme Letter" ||
      !Array.isArray(report.tables) ||
      !/^XXXXXX\d{4}$/.test(report.userId)
    ) {
      throw new Error("Invalid scheme report.");
    }

    if (/NLC|SIVMOR/i.test(JSON.stringify(report))) {
      throw new Error(
        "Restricted information detected. Download blocked."
      );
    }

    const allowed = new Set([
      ...PRODUCT_HEADERS,
      ...FINANCE_HEADERS
    ]);

    for (const table of report.tables) {
      if (
        !Array.isArray(table.headers) ||
        !Array.isArray(table.rows) ||
        !table.headers.every(h => allowed.has(h)) ||
        new Set(table.headers).size !== table.headers.length ||
        !table.rows.every(row =>
          Array.isArray(row) &&
          row.length === table.headers.length &&
          row.every(value =>
            value == null ||
            typeof value === "string" ||
            typeof value === "number"
          )
        )
      ) {
        throw new Error("Unexpected report columns.");
      }

      if (
        norm(report.brand) !== "SAMSUNG" &&
        table.headers.some(h =>
          ["DP", "Upgrade", "Upgrade Validity"].includes(h)
        )
      ) {
        throw new Error(
          "Invalid brand-specific columns."
        );
      }
    }

    return report;
  }

  // ====================================
  // NEW FINANCIER-WISE SCHEME LETTER
  // ====================================

  function mergeFinance(report) {
    const productTables = report.tables.filter(
      table => table.headers.includes("MOP")
    );

    const financeTables = report.tables.filter(
      table => table.headers.includes("Finance Company")
    );

    if (
      productTables.length !== 1 ||
      productTables.length + financeTables.length !==
        report.tables.length
    ) {
      throw new Error(
        "Unexpected scheme table structure."
      );
    }

    const main = productTables[0];

    const key = (model, variant) =>
      JSON.stringify([
        norm(model),
        norm(variant).replace(/\s+/g, "")
      ]);

    const modelIndex = main.headers.indexOf("Model Name");
    const variantIndex = main.headers.indexOf("Variant");

    if (modelIndex < 0 || variantIndex < 0) {
      throw new Error("Missing model or variant.");
    }

    const rows = main.rows.map(row => ({
      row,
      key: key(
        row[modelIndex],
        row[variantIndex]
      )
    }));

    const rowCounts = new Map();

    rows.forEach(item => {
      rowCounts.set(
        item.key,
        (rowCounts.get(item.key) || 0) + 1
      );
    });

    const companyNames = new Map();
    const cells = new Map();

    for (const table of financeTables) {
      if (
        ![
          "Model Name",
          "Variant",
          "Finance Company",
          "Plan"
        ].every(h => table.headers.includes(h))
      ) {
        throw new Error("Incomplete finance table.");
      }

      for (const row of table.rows) {
        const get = header =>
          clean(row[table.headers.indexOf(header)]);

        const company = get("Finance Company");
        const companyId = norm(company);

        if (!company) {
          throw new Error("Finance company missing.");
        }

        if (main.headers.some(h => norm(h) === companyId)) {
          throw new Error(
            "Finance heading conflicts with report column."
          );
        }

        const rowKey = key(
          get("Model Name"),
          get("Variant")
        );

        if (!rowCounts.has(rowKey)) {
          throw new Error(
            "Finance plan has no matching model and variant."
          );
        }

        if (rowCounts.get(rowKey) !== 1) {
          throw new Error(
            "Ambiguous finance variant."
          );
        }

        if (!companyNames.has(companyId)) {
          companyNames.set(companyId, company);
        }

        const details = [get("Plan")];

        const fields = [
          "Tenure",
          "Down Payment",
          "EMI",
          "Interest Type",
          "Processing Fee",
          "Validity"
        ];

        fields.forEach(field => {
          const value = get(field);

          if (value) {
            details.push(
              field === "Validity"
                ? value
                : field + ": " + value
            );
          }
        });

        if (!cells.has(rowKey)) {
          cells.set(rowKey, new Map());
        }

        const byCompany = cells.get(rowKey);

        if (!byCompany.has(companyId)) {
          byCompany.set(companyId, new Set());
        }

        byCompany.get(companyId).add(
          details.filter(Boolean).join("\n")
        );
      }
    }

    const financierIds = [...companyNames.keys()];

    const mergedRows = rows.map(item => [
      ...item.row,

      ...financierIds.map(companyId => {
        const plans =
          cells.get(item.key)?.get(companyId);

        return plans
          ? [...plans].join("\n\n")
          : "";
      })
    ]);

    const merged = {
      ...report,

      tables: [{
        name: "Scheme Letter",

        headers: [
          ...main.headers,
          ...financierIds.map(id => companyNames.get(id))
        ],

        rows: mergedRows
      }]
    };

    if (/NLC|SIVMOR/i.test(JSON.stringify(merged))) {
      throw new Error(
        "Restricted information detected."
      );
    }

    return merged;
  }

  // ====================================
  // FAST SCHEME REPORT CACHE
  // ====================================

  function serverEpoch(text) {
    const match = String(text).match(
      /(\d{1,2})\s+([A-Za-z]{3})\s+(\d{4}),?\s+(\d{1,2}):(\d{2}):(\d{2})\s*([AP]M)/i
    );

    if (!match) return Date.now();

    const months = [
      "JAN", "FEB", "MAR", "APR",
      "MAY", "JUN", "JUL", "AUG",
      "SEP", "OCT", "NOV", "DEC"
    ];

    const month = months.indexOf(norm(match[2]));

    if (month < 0) return Date.now();

    let hour = Number(match[4]) % 12;

    if (norm(match[7]) === "PM") hour += 12;

    return Date.UTC(
      Number(match[3]),
      month,
      Number(match[1]),
      hour,
      Number(match[5]),
      Number(match[6])
    ) - 19800000;
  }

  function getReport(brand) {
    syncSession();

    const activeToken = token();
    const generation = catalogGeneration;

    if (!sessionValid(activeToken)) {
      return Promise.reject(
        new Error("Please login again.")
      );
    }

    const key = catalogVersion + "|" + norm(brand);

    const cached = reportCache.get(key);

    if (
      cached &&
      cached.token === activeToken &&
      (cached.pending || Date.now() < cached.expires)
    ) {
      return cached.promise;
    }

    const entry = {
      token: activeToken,
      pending: true,
      expires: 0,
      promise: null
    };

    reportCache.set(key, entry);

    entry.promise = api("schemeLetter", {
      brand
    }).then(data => {

      if (
        !sessionValid(activeToken) ||
        generation !== catalogGeneration
      ) {
        throw new Error(
          "Catalog or session changed. Please try again."
        );
      }

      const original = validateReport(data.report);

      if (norm(original.brand) !== norm(brand)) {
        throw new Error("Unexpected report brand.");
      }

      const report = mergeFinance(original);

      entry.pending = false;
      entry.expires = Date.now() + REPORT_TTL;

      return {
        report,
        token: activeToken,
        generation,
        epoch: serverEpoch(original.downloadedAt),
        receivedAt: performance.now()
      };

    }).catch(error => {

      if (reportCache.get(key) === entry) {
        reportCache.delete(key);
      }

      throw error;
    });

    return entry.promise;
  }

  function prepareDownload(record) {
    if (
      !sessionValid(record.token) ||
      record.generation !== catalogGeneration
    ) {
      throw new Error(
        "Catalog or session changed."
      );
    }

    const estimatedTime = new Date(
      record.epoch + performance.now() - record.receivedAt
    );

    const timestamp = new Intl.DateTimeFormat(
      "en-GB",
      {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: true,
        timeZone: "Asia/Kolkata"
      }
    ).format(estimatedTime);

    return {
      ...record.report,
      downloadedAt: timestamp + " IST"
    };
  }

  function fileName(report) {
    return "Scheme_Letter_" +
      report.brand.replace(/[^a-z0-9_-]/gi, "_");
  }

  // ====================================
  // EXCEL - ONE COMBINED TABLE
  // ====================================

  async function downloadExcel(report, active) {
    await loadVendor(
      "xlsx.full.min.js",
      () => Boolean(window.XLSX)
    );

    if (!active()) return;

    const XLSX = window.XLSX;
    const table = report.tables[0];

    const workbook = XLSX.utils.book_new();

    const data = [
      ["Scheme Letter"],
      [report.brand],
      ["Downloaded: " + report.downloadedAt],
      ["User ID: " + report.userId],
      [],
      table.headers,
      ...table.rows
    ];

    const sheet = XLSX.utils.aoa_to_sheet(data);

    sheet["!cols"] = table.headers.map(header => ({
      wch: header === "Model Name"
        ? 30
        : /Validity/.test(header)
          ? 34
          : PRODUCT_HEADERS.includes(header)
            ? 18
            : 30
    }));

    sheet["!rows"] = data.map((row, i) => ({
      hpt: i < 6
        ? 22
        : Math.max(
            19,
            ...row.map(cell =>
              String(cell ?? "").split("\n").length * 15
            )
          )
    }));

    sheet["!merges"] = [0, 1, 2, 3].map(row => ({
      s: { r: row, c: 0 },
      e: {
        r: row,
        c: table.headers.length - 1
      }
    }));

    sheet["!autofilter"] = {
      ref: XLSX.utils.encode_range({
        s: { r: 5, c: 0 },
        e: {
          r: data.length - 1,
          c: table.headers.length - 1
        }
      })
    };

    XLSX.utils.book_append_sheet(
      workbook,
      sheet,
      "Scheme Letter"
    );

    workbook.Props = {
      Title: "Scheme Letter",
      Subject: report.brand,
      Author: ""
    };

    if (active()) {
      XLSX.writeFile(
        workbook,
        fileName(report) + ".xlsx"
      );
    }
  }

  // ====================================
  // PDF AND IMAGE TABLE LAYOUT
  // ====================================

  const MARGIN = 36;
  const PAGE_HEIGHT = 1131;
  const LINE = 23;
  const FONT = 18;

  const measureCanvas = document.createElement("canvas");
  const measure = measureCanvas.getContext("2d");

  function wrap(value, width, size = FONT, bold = false) {
    measure.font =
      (bold ? "bold " : "") + size + "px Arial";

    const result = [];

    String(value ?? "").split("\n").forEach(paragraph => {
      if (!paragraph) {
        result.push("");
        return;
      }

      let line = "";

      for (const char of paragraph) {
        const next = line + char;

        if (
          line &&
          measure.measureText(next).width > width
        ) {
          const space = line.lastIndexOf(" ");

          if (space > 0) {
            result.push(line.slice(0, space));
            line = line.slice(space + 1) + char;
          } else {
            result.push(line);
            line = char;
          }

        } else {
          line = next;
        }
      }

      if (line) result.push(line);
    });

    return result.length ? result : [""];
  }

  function cellValue(header, value) {
    if (value === "" || value == null) return "";

    if (
      ["MOP", "DP"].includes(header) &&
      typeof value === "number"
    ) {
      return "Rs. " + value.toLocaleString("en-IN");
    }

    return String(value);
  }

  function columnWidth(header) {
    if (header === "Model Name") return 250;
    if (header === "Variant") return 125;
    if (header === "MOP" || header === "DP") return 140;
    if (header.includes("Validity")) return 230;

    if (PRODUCT_HEADERS.includes(header)) {
      return 160;
    }

    // Dynamic financier columns
    return 235;
  }

  function buildLayout(report, continuous = false) {
    const table = report.tables[0];
    const theme = brandTheme(report.brand);

    const baseWidths = table.headers.map(columnWidth);

    const total = baseWidths.reduce((a, b) => a + b, 0);

    const width = Math.max(
      1600,
      total + MARGIN * 2
    );

    const widths = baseWidths.map(
      w => w * (width - MARGIN * 2) / total
    );

    const bottomLimit = PAGE_HEIGHT - 65;
    const pages = [];

    let ops = [];
    let y = 0;
    let bodyStart = 0;
    let rowNo = 0;

    function rect(x, y, w, h, fill, stroke = "") {
      ops.push({
        type: "rect",
        x, y, w, h, fill, stroke
      });
    }

    function text(
      value,
      x,
      y,
      size = FONT,
      color = "#263448",
      bold = false,
      align = "left"
    ) {
      ops.push({
        type: "text",
        value: String(value ?? ""),
        x, y, size, color, bold, align
      });
    }

    function startPage() {
      ops = [];

      rect(0, 0, width, 100, theme.main);

      text(
        "Scheme Letter",
        width / 2, 12,
        36, theme.ink, true, "center"
      );

      text(
        report.brand,
        width / 2, 57,
        26, theme.ink, true, "center"
      );

      if (theme.accents?.length) {
        const band = width / theme.accents.length;

        theme.accents.forEach((color, i) => {
          rect(band * i, 96, band, 4, color);
        });
      }

      rect(0, 100, width, 40, theme.pale);

      text(
        "Downloaded: " + report.downloadedAt,
        MARGIN, 111, 17
      );

      text(
        "User ID: " + report.userId,
        width - MARGIN, 111,
        17, "#263448", true, "right"
      );

      y = 153;

      const headings = table.headers.map(
        (header, i) => wrap(
          header,
          widths[i] - 18,
          FONT,
          true
        )
      );

      const height = Math.max(
        ...headings.map(lines => lines.length)
      ) * LINE + 20;

      let x = MARGIN;

      headings.forEach((lines, i) => {
        rect(
          x, y, widths[i], height,
          theme.main, "#FFFFFF"
        );

        lines.forEach((line, j) => {
          text(
            line,
            x + 9,
            y + 10 + j * LINE,
            FONT,
            theme.ink,
            true
          );
        });

        x += widths[i];
      });

      y += height;
      bodyStart = y;
    }

    function drawRow(lines, count) {
      const height = count * LINE + 16;

      const color = rowNo % 2
        ? theme.pale
        : "#FFFFFF";

      let x = MARGIN;

      lines.forEach((cell, i) => {
        rect(
          x, y, widths[i], height,
          color, "#CDD6E1"
        );

        cell.forEach((line, j) => {
          text(
            line,
            x + 9,
            y + 8 + j * LINE,
            FONT
          );
        });

        x += widths[i];
      });

      y += height;
    }

    function finishPage() {
      if (!continuous) {
        text(
          "Page " + (pages.length + 1),
          width / 2, PAGE_HEIGHT - 32,
          15, "#657389", false, "center"
        );
      }

      pages.push(ops);
    }

    startPage();

    for (const row of table.rows) {
      const lines = row.map((value, i) => {
        return wrap(
          cellValue(table.headers[i], value),
          widths[i] - 18
        );
      });

      const count = Math.max(
        ...lines.map(cell => cell.length)
      );

      if (continuous) {
        drawRow(lines, count);
        rowNo++;
        continue;
      }

      const height = count * LINE + 16;

      if (
        y + height > bottomLimit &&
        height <= bottomLimit - bodyStart &&
        y > bodyStart
      ) {
        finishPage();
        startPage();
      }

      let offset = 0;

      while (offset < count) {
        const available = Math.floor(
          (bottomLimit - y - 16) / LINE
        );

        if (available < 1) {
          finishPage();
          startPage();
          continue;
        }

        const take = Math.min(
          available,
          count - offset
        );

        const chunk = lines.map(cell =>
          cell.slice(offset, offset + take)
        );

        if (offset && !chunk[0].length) {
          chunk[0] = ["(Continued)"];
        }

        drawRow(chunk, take);

        offset += take;

        if (offset < count) {
          finishPage();
          startPage();
        }
      }

      rowNo++;
    }

    finishPage();

    return {
      width,
      height: continuous
        ? Math.ceil(y + MARGIN)
        : PAGE_HEIGHT,
      pages
    };
  }

  // ====================================
  // CANVAS RENDERER
  // ====================================

  function drawCanvas(
    ops,
    width,
    height,
    scale = 1
  ) {
    const canvas = document.createElement("canvas");

    canvas.width = Math.max(
      1, Math.floor(width * scale)
    );

    canvas.height = Math.max(
      1, Math.floor(height * scale)
    );

    const ctx = canvas.getContext("2d");

    if (!ctx) {
      throw new Error("Unable to create image.");
    }

    ctx.scale(
      canvas.width / width,
      canvas.height / height
    );

    ctx.fillStyle = "#FFFFFF";
    ctx.fillRect(0, 0, width, height);
    ctx.textBaseline = "top";

    for (const op of ops) {
      if (op.type === "rect") {
        ctx.fillStyle = op.fill;
        ctx.fillRect(op.x, op.y, op.w, op.h);

        if (op.stroke) {
          ctx.strokeStyle = op.stroke;
          ctx.strokeRect(op.x, op.y, op.w, op.h);
        }

      } else {
        ctx.font =
          (op.bold ? "bold " : "") +
          op.size + "px Arial";

        ctx.fillStyle = op.color;
        ctx.textAlign = op.align;

        ctx.fillText(op.value, op.x, op.y);
      }
    }

    return canvas;
  }

  // ====================================
  // PDF DOWNLOAD
  // ====================================

  function rgb(hex) {
    const v = hex.replace("#", "");

    return [
      parseInt(v.slice(0, 2), 16),
      parseInt(v.slice(2, 4), 16),
      parseInt(v.slice(4, 6), 16)
    ];
  }

  function paintPDFPage(doc, ops, width, height) {
    const pdfWidth = doc.internal.pageSize.getWidth();
    const pdfHeight = doc.internal.pageSize.getHeight();

    const sx = pdfWidth / width;
    const sy = pdfHeight / height;

    const needsUnicode = ops.some(op =>
      op.type === "text" &&
      /[^\x20-\x7E]/.test(op.value)
    );

    if (needsUnicode) {
      const canvas = drawCanvas(
        ops,
        width,
        height
      );

      doc.addImage(
        canvas.toDataURL("image/jpeg", 0.96),
        "JPEG",
        0, 0, pdfWidth, pdfHeight
      );

      canvas.width = 1;
      canvas.height = 1;

      return;
    }

    doc.setLineWidth(0.12);

    for (const op of ops) {
      if (op.type === "rect") {
        doc.setFillColor(...rgb(op.fill));

        if (op.stroke) {
          doc.setDrawColor(...rgb(op.stroke));
        }

        doc.rect(
          op.x * sx,
          op.y * sy,
          op.w * sx,
          op.h * sy,
          op.stroke ? "FD" : "F"
        );

      } else {
        doc.setFont(
          "helvetica",
          op.bold ? "bold" : "normal"
        );

        doc.setFontSize(
          op.size * sx * 72 / 25.4
        );

        doc.setTextColor(...rgb(op.color));

        doc.text(
          op.value,
          op.x * sx,
          (op.y + op.size * 0.84) * sy,
          { align: op.align }
        );
      }
    }
  }

  async function downloadPDF(report, active) {
    await loadVendor(
      "jspdf.umd.min.js",
      () => Boolean(window.jspdf?.jsPDF)
    );

    if (!active()) return;

    const layout = buildLayout(report);

    const { jsPDF } = window.jspdf;

    // Automatic page width to fit finance columns
    const pdfWidth = layout.width * 297 / 1600;

    const pdfHeight =
      layout.height * 297 / 1600;

    const doc = new jsPDF({
      orientation: "landscape",
      unit: "mm",
      format: [pdfWidth, pdfHeight],
      compress: true
    });

    doc.setProperties({
      title: "Scheme Letter",
      subject: report.brand,
      author: ""
    });

    for (let i = 0; i < layout.pages.length; i++) {
      if (!active()) return;

      if (i) doc.addPage();

      paintPDFPage(
        doc,
        layout.pages[i],
        layout.width,
        layout.height
      );

      await new Promise(resolve => setTimeout(resolve, 0));
    }

    if (active()) {
      doc.save(fileName(report) + ".pdf");
    }
  }

  // ====================================
  // SINGLE COMPLETE PNG IMAGE
  // ====================================

  async function downloadImage(
    report,
    panel,
    output,
    active
  ) {
    if (!active()) return;

    panel.message("Preparing complete Scheme Letter image...");

    await new Promise(resolve => setTimeout(resolve, 0));

    if (!active()) return;

    const layout = buildLayout(report, true);

    const width = layout.width;
    const height = layout.height;

    // Keep mobile memory usage reasonable
    const MAX_SIDE = 16384;
    const MAX_PIXELS = 16000000;

    let scale = Math.min(
      1,
      MAX_SIDE / Math.max(width, height),
      Math.sqrt(MAX_PIXELS / (width * height))
    );

    let blob = null;

    for (
      let attempt = 0;
      attempt < 5 && !blob;
      attempt++
    ) {
      if (!active()) return;

      let canvas;

      try {
        canvas = drawCanvas(
          layout.pages[0],
          width,
          height,
          scale
        );

        blob = await new Promise((resolve, reject) => {
          try {
            canvas.toBlob(
              resolve,
              "image/png"
            );
          } catch (error) {
            reject(error);
          }
        });

      } catch (error) {
        blob = null;

      } finally {
        if (canvas) {
          canvas.width = 1;
          canvas.height = 1;
        }
      }

      if (!blob) scale *= 0.7;
    }

    if (!active()) return;

    if (!blob) {
      throw new Error(
        "Image generation failed. Please use PDF or another browser."
      );
    }

    const url = URL.createObjectURL(blob);

    panel.urls.push(url);

    const link = make(
      "a",
      "svx-image-link",
      "Download Complete Image"
    );

    link.href = url;
    link.download = fileName(report) + ".png";

    output.replaceChildren(link);

    link.addEventListener("click", event => {
      if (!active()) {
        event.preventDefault();
        panel.message("Session expired.", true);
      }
    });

    link.click();

    panel.message(
      "Complete Scheme Letter image ready."
    );
  }

  // ====================================
  // SCHEME DOWNLOAD DIALOG
  // ====================================

  function openSchemeDownload() {
    syncSession();

    if (
      !catalogReady ||
      !sessionValid(currentToken)
    ) return;

    const panel = openDialog("Download Scheme Letter");

    const label = make(
      "label",
      "svx-label",
      "Select Brand"
    );

    label.htmlFor = "svx-report-brand";

    const select = make("select", "svx-input");

    select.id = "svx-report-brand";

    select.append(
      new Option("Select Brand", "")
    );

    cachedBrands.forEach(brand => {
      select.append(new Option(brand, brand));
    });

    const formats = make(
      "div",
      "svx-format-buttons"
    );

    const pdf = btn("PDF");
    const excel = btn("Excel");
    const image = btn("Image");

    const controls = [pdf, excel, image];

    formats.append(...controls);

    const output = make(
      "div",
      "svx-download-links"
    );

    panel.content.append(
      label,
      select,
      make("div", "svx-label", "Select Download Format"),
      formats,
      output
    );

    let busy = false;

    function update() {
      controls.forEach(button => {
        button.disabled = busy || !select.value;
      });
    }

    loadVendor(
      "jspdf.umd.min.js",
      () => Boolean(window.jspdf?.jsPDF)
    ).catch(() => {});

    loadVendor(
      "xlsx.full.min.js",
      () => Boolean(window.XLSX)
    ).catch(() => {});

    function prefetch() {
      output.replaceChildren();
      panel.message("");
      update();

      if (select.value) {
        getReport(select.value).catch(() => {});
      }
    }

    select.onchange = prefetch;

    const selected = norm(
      $("svp-brand-input")?.value
    );

    if (cachedBrands.includes(selected)) {
      select.value = selected;
      prefetch();
    } else {
      update();
    }

    if (!cachedBrands.length) {
      panel.message("No brands available.");
    }

    async function generate(format) {
      if (busy || !select.value) return;

      busy = true;
      select.disabled = true;

      update();

      output.replaceChildren();

      panel.message("Preparing Scheme Letter...");

      const expectedToken = token();
      const generation = catalogGeneration;

      const active = () =>
        panel.dialog.open &&
        sessionValid(expectedToken) &&
        generation === catalogGeneration;

      try {
        const record = await getReport(select.value);

        if (!active()) return;

        const report = prepareDownload(record);

        if (format === "PDF") {
          await downloadPDF(report, active);

          if (active()) {
            panel.message("PDF generated.");
          }

        } else if (format === "EXCEL") {
          await downloadExcel(report, active);

          if (active()) {
            panel.message("Excel file generated.");
          }

        } else {
          await downloadImage(
            report,
            panel,
            output,
            active
          );
        }

      } catch (error) {
        panel.message(error.message, true);

      } finally {
        busy = false;
        select.disabled = false;
        update();
      }
    }

    pdf.onclick = () => generate("PDF");
    excel.onclick = () => generate("EXCEL");
    image.onclick = () => generate("IMAGE");
  }

  // ====================================
  // PASSWORD EYE AND LOGIN ANIMATION
  // ====================================

  function enhanceLogin() {
    if ($("sv-dashboard")) return;

    document.querySelectorAll(
      'input[type="password"]'
    ).forEach(password => {
      if (password.dataset.svxPassword) return;

      let surface = password.parentElement;
      let userField;
      let loginButton;

      for (
        let i = 0;
        surface &&
        surface !== document.body &&
        i < 9;
        i++, surface = surface.parentElement
      ) {
        userField = [
          ...surface.querySelectorAll("input")
        ].find(input =>
          input !== password &&
          ![
            "hidden",
            "password",
            "checkbox",
            "radio",
            "submit"
          ].includes(input.type)
        );

        loginButton = [
          ...surface.querySelectorAll(
            'button,input[type="submit"]'
          )
        ].find(button =>
          /^(log\s*in|sign\s*in)$/i.test(
            (
              button.textContent ||
              button.value ||
              ""
            ).trim()
          )
        );

        if (userField && loginButton) break;
      }

      if (
        !surface ||
        surface === document.body ||
        !userField ||
        !loginButton
      ) return;

      password.dataset.svxPassword = "1";

      surface.classList.add("svx-login-surface");

      const wrap = make("div", "svx-password-wrap");

      password.parentNode.insertBefore(
        wrap,
        password
      );

      wrap.append(password);

      const eye = btn("", "svx-eye");

      eye.append(make("span", "svx-eye-shape"));

      wrap.append(eye);

      function setVisible(visible) {
        password.type = visible ? "text" : "password";

        eye.classList.toggle(
          "svx-eye-visible",
          visible
        );

        eye.setAttribute(
          "aria-label",
          visible ? "Hide password" : "Show password"
        );

        eye.setAttribute(
          "aria-pressed",
          String(visible)
        );
      }

      setVisible(false);

      eye.onclick = () => {
        setVisible(password.type === "password");
      };

      const runway = make("div", "svx-runway");

      loginButton.parentNode.insertBefore(
        runway,
        loginButton
      );

      runway.append(loginButton);

      loginButton.classList.add(
        "svx-runaway-button"
      );

      let direction = 1;

      const ready = () =>
        userField.value.trim() !== "" &&
        password.value !== "";

      function update() {
        runway.classList.toggle(
          "svx-login-ready",
          ready()
        );

        loginButton.style.transform =
          "translateX(0)";
      }

      userField.addEventListener("input", update);
      password.addEventListener("input", update);

      loginButton.addEventListener(
        "pointerenter",
        () => {
          if (
            ready() ||
            loginButton.disabled ||
            !matchMedia(
              "(hover: hover) and (pointer: fine)"
            ).matches ||
            matchMedia(
              "(prefers-reduced-motion: reduce)"
            ).matches
          ) return;

          const distance = Math.max(
            0,
            Math.min(
              90,
              (
                runway.clientWidth -
                loginButton.offsetWidth
              ) / 2 - 10
            )
          );

          direction *= -1;

          loginButton.style.transform =
            "translateX(" +
            distance * direction +
            "px)";
        }
      );

      loginButton.addEventListener(
        "focus",
        () => {
          loginButton.style.transform = "translateX(0)";
        }
      );

      loginButton.addEventListener(
        "click", () => setVisible(false), true
      );

      surface.addEventListener(
        "submit", () => setVisible(false), true
      );

      update();
    });
  }

  // ====================================
  // NEW PRODUCT DASHBOARD CHANGES
  // ====================================

  function updateProductPricing(root) {
    if (!root) return;

    // Rename NLC on every product and brand.
    root.querySelectorAll(
      ".svp-nlc .svp-price-label"
    ).forEach(label => {
      if (label.textContent !== "NLC ON MOP") {
        label.textContent = "NLC ON MOP";
      }
    });

    // Remove Net Price and combined benefits card.
    root.querySelectorAll(
      ".svp-net-card"
    ).forEach(card => card.remove());

    // Remove old Net Price references in offer cards.
    root.querySelectorAll(
      ".svp-scheme-applied, .svp-scheme-detail"
    ).forEach(label => {
      if (norm(label.textContent) === "INCLUDED IN NET PRICE") {
        label.remove();
      }
    });
  }

  // ====================================
  // DASHBOARD INTEGRATION
  // ====================================

  function updateDownloadButton() {
    const button = $("svx-scheme-download");

    if (button) {
      button.disabled =
        !catalogReady ||
        !cachedBrands.length ||
        !sessionValid(currentToken);
    }
  }

  function enhanceDashboard() {
    syncSession();

    const dashboard = $("sv-dashboard");

    if (!dashboard) return;

    const root = $("svp-root");

    updateProductPricing(root);

    const heading = root?.querySelector(
      ".svp-heading"
    );

    if (
      heading &&
      !$("svx-scheme-download")
    ) {
      const download = btn(
        "Download Scheme Letter",
        "svx-btn svx-download-btn"
      );

      download.id = "svx-scheme-download";

      download.onclick = openSchemeDownload;

      const refresh = $("svp-refresh");

      if (refresh && refresh.parentNode === heading) {
        heading.insertBefore(download, refresh);
      } else {
        heading.append(download);
      }
    }

    updateDownloadButton();

    const admin = $("sv-admin-section");

    const role = norm(
      $("sv-role")?.textContent
    );

    if (
      role === "ADMIN" &&
      admin &&
      !admin.hidden &&
      !$("svx-delete-backups")
    ) {
      const remove = btn(
        "Delete Old Backups",
        "svx-backup-btn"
      );

      remove.id = "svx-delete-backups";
      remove.onclick = openBackupManager;

      const clear = $("sv-clear-data");

      if (clear && admin.contains(clear)) {
        clear.parentNode.insertBefore(
          remove,
          clear.nextSibling
        );
      } else {
        admin.append(remove);
      }
    }

    const existing = $("svx-delete-backups");

    if (existing) {
      existing.hidden = role !== "ADMIN";
    }
  }

  // ====================================
  // INITIALIZATION
  // ====================================

  let queued = false;

  function schedule() {
    if (queued) return;

    queued = true;

    requestAnimationFrame(() => {
      queued = false;

      if ($("sv-dashboard")) {
        enhanceDashboard();
      } else {
        enhanceLogin();
      }
    });
  }

  function start() {
    schedule();

    new MutationObserver(schedule).observe(
      document.body,
      {
        childList: true,
        subtree: true,
        characterData: true
      }
    );

    if ($("sv-dashboard")) {
      setInterval(() => {
        syncSession();
        updateDownloadButton();
      }, 2000);
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener(
      "DOMContentLoaded",
      start,
      { once: true }
    );
  } else {
    start();
  }

})();
