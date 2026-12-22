(() => {
  "use strict";

  const API_URL =
    "https://script.google.com/macros/s/AKfycbxsC6I9sLmzg_bzkm4Lbk1zK9hCLcQzjQa98ANfdK8HffPEPHhROz9oUfc96fBlOXNn1Q/exec";

  const BASE = new URL(
    ".", document.currentScript.src
  );

  const TOKEN_KEY = "sivmor_session_token";
  const EXPIRY_KEY = "sivmor_session_expiry";
  const REPORT_TTL = 20000;

  const css = document.createElement("link");

  css.rel = "stylesheet";
  css.href = new URL(
    "portal-tools.css", BASE
  ).href;

  document.head.appendChild(css);

  const $ = id => document.getElementById(id);

  const norm = value =>
    String(value ?? "").trim().toUpperCase();

  const token = () =>
    sessionStorage.getItem(TOKEN_KEY) || "";

  const make = (tag, className, text) => {
    const el = document.createElement(tag);

    if (className) el.className = className;

    if (text !== undefined) {
      el.textContent = String(text);
    }

    return el;
  };

  const btn = (text, cls = "svx-btn") => {
    const el = make("button", cls, text);
    el.type = "button";
    return el;
  };

  let currentToken = token();
  let catalogReady = false;
  let catalogVersion = "";
  let cachedBrands = [];
  let catalogGeneration = 0;

  const reportCache = new Map();
  const vendorPromises = new Map();

  /* =============================
     SESSION AND CATALOG CACHE
  ============================= */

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

    return !expiry || Date.now() < expiry;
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

  window.addEventListener(
    "sv:catalog-loading",
    () => {
      syncSession();

      catalogGeneration++;
      catalogReady = false;
      cachedBrands = [];

      reportCache.clear();

      updateDownloadButton();
    }
  );

  window.addEventListener(
    "sv:catalog-ready",
    event => {
      syncSession();

      if (!currentToken) return;

      catalogVersion = String(
        event.detail.version || ""
      );

      cachedBrands = [
        ...new Set(
          (event.detail.brands || [])
            .map(norm)
            .filter(Boolean)
        )
      ].sort();

      catalogReady = true;

      updateDownloadButton();
    }
  );

  /* =============================
     API
  ============================= */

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
          action: "getCatalog",
          operation,
          token: activeToken,
          ...values
        }),

        redirect: "follow",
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

  /* =============================
     DIALOG
  ============================= */

  function openDialog(title) {
    const dialog = make("dialog", "svx-dialog");

    const header = make(
      "div", "svx-dialog-header"
    );

    const close = btn("×", "svx-close");

    close.setAttribute(
      "aria-label", "Close"
    );

    header.append(
      make("h3", "", title),
      close
    );

    const content = make(
      "div", "svx-dialog-content"
    );

    const status = make(
      "div", "svx-dialog-status"
    );

    status.setAttribute(
      "aria-live", "polite"
    );

    const urls = [];

    dialog.append(header, content, status);

    close.onclick = () => dialog.close();

    dialog.addEventListener("close", () => {
      urls.forEach(
        url => URL.revokeObjectURL(url)
      );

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
          "svx-error", error
        );
      }
    };
  }

  /* =============================
     ADMIN BACKUPS
  ============================= */

  async function openBackupManager() {
    const panel = openDialog(
      "Delete Old Backups"
    );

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

    const input = make(
      "input", "svx-input"
    );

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
      info, warning, label, input, remove
    );

    async function loadStatus() {
      const data = await api("backupStatus");

      if (!panel.dialog.open) return;

      info.textContent =
        data.backupCount +
        " backup version(s), " +
        data.tabCount +
        " old sheet tab(s)";

      if (data.skippedCount) {
        info.textContent +=
          " · " + data.skippedCount +
          " unrecognized tabs protected";
      }

      remove.disabled = data.tabCount === 0;
    }

    loadStatus().catch(err => {
      panel.message(err.message, true);
    });

    remove.onclick = async () => {
      if (!input.value) {
        panel.message(
          "Enter admin passkey.", true
        );
        return;
      }

      if (!confirm(
        "Permanently delete recognized old backup tabs?"
      )) return;

      const key = input.value;

      input.value = "";
      input.disabled = true;
      remove.disabled = true;

      panel.message("Deleting old backups...");

      try {
        const data = await api("deleteBackups", {
          confirm: "DELETE_BACKUPS",
          writeKey: key
        });

        panel.message(data.message);

        await loadStatus();

      } catch (err) {
        panel.message(err.message, true);
        remove.disabled = false;

      } finally {
        input.disabled = false;
      }
    };
  }

  /* =============================
     LIBRARY LOADING
  ============================= */

  function loadVendor(file, ready) {
    if (ready()) {
      return Promise.resolve();
    }

    if (vendorPromises.has(file)) {
      return vendorPromises.get(file);
    }

    const promise = new Promise((resolve, reject) => {
      const script = document.createElement("script");

      script.src = new URL(
        "vendor/" + file, BASE
      ).href;

      script.onload = () => {
        if (ready()) resolve();

        else reject(
          new Error("Unable to initialize " + file)
        );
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

  /* =============================
     BRAND THEMES
  ============================= */

  function brandTheme(brand) {
    const themes = {
      SAMSUNG: {
        main: "#1428A0",
        pale: "#EDF1FF",
        ink: "#FFFFFF"
      },

      VIVO: {
        main: "#415FFF",
        pale: "#EEF1FF",
        ink: "#FFFFFF"
      },

      OPPO: {
        main: "#00834F",
        pale: "#EAF7EF",
        ink: "#FFFFFF"
      },

      REALME: {
        main: "#FFCE00",
        pale: "#FFF9DE",
        ink: "#202020"
      },

      MI: {
        main: "#F26716",
        pale: "#FFF1E8",
        ink: "#FFFFFF"
      },

      XIAOMI: {
        main: "#F26716",
        pale: "#FFF1E8",
        ink: "#FFFFFF"
      },

      REDMI: {
        main: "#E63F25",
        pale: "#FFF0EC",
        ink: "#FFFFFF"
      },

      APPLE: {
        main: "#25252A",
        pale: "#F1F2F4",
        ink: "#FFFFFF"
      },

      IPHONE: {
        main: "#25252A",
        pale: "#F1F2F4",
        ink: "#FFFFFF"
      },

      MOTOROLA: {
        main: "#172A40",
        pale: "#EEF3F7",
        ink: "#FFFFFF"
      },

      GOOGLE: {
        main: "#3367D6",
        pale: "#EEF4FF",
        ink: "#FFFFFF"
      },

      "GOOGLE PIXEL": {
        main: "#3367D6",
        pale: "#EEF4FF",
        ink: "#FFFFFF"
      },

      PIXEL: {
        main: "#3367D6",
        pale: "#EEF4FF",
        ink: "#FFFFFF"
      },

      TECNO: {
        main: "#1761BB",
        pale: "#EFF5FF",
        ink: "#FFFFFF"
      },

      LAVA: {
        main: "#CC2034",
        pale: "#FFF0F2",
        ink: "#FFFFFF"
      },

      POCO: {
        main: "#FFD500",
        pale: "#FFF9D9",
        ink: "#202020"
      },

      ONEPLUS: {
        main: "#E11D35",
        pale: "#FFF0F2",
        ink: "#FFFFFF"
      },

      NOTHING: {
        main: "#222222",
        pale: "#F3F3F3",
        ink: "#FFFFFF"
      },

      IQOO: {
        main: "#F0B900",
        pale: "#FFF8DD",
        ink: "#202020"
      },

      HONOR: {
        main: "#2459A9",
        pale: "#EEF4FC",
        ink: "#FFFFFF"
      }
    };

    return themes[norm(brand)] || {
      main: "#354F70",
      pale: "#F1F4F8",
      ink: "#FFFFFF"
    };
  }

  /* =============================
     REPORT SECURITY VALIDATION
  ============================= */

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
      "Model Name",
      "Variant",
      "MOP",
      "DP",
      "Sellout Support",
      "Sellout Validity",
      "Upgrade",
      "Upgrade Validity",
      "Cashback",
      "Cashback Validity",
      "Finance Company",
      "Plan",
      "Tenure",
      "Down Payment",
      "EMI",
      "Interest Type",
      "Processing Fee",
      "Validity"
    ]);

    report.tables.forEach(table => {

      if (
        !Array.isArray(table.headers) ||
        !Array.isArray(table.rows) ||
        !table.headers.every(
          h => allowed.has(h)
        ) ||
        !table.rows.every(
          row => Array.isArray(row) &&
            row.length === table.headers.length
        )
      ) {
        throw new Error(
          "Unexpected report columns."
        );
      }

      if (
        norm(report.brand) !== "SAMSUNG" &&
        table.headers.some(
          h => [
            "DP",
            "Upgrade",
            "Upgrade Validity"
          ].includes(h)
        )
      ) {
        throw new Error(
          "Invalid brand-specific columns."
        );
      }
    });

    return report;
  }

  /* =============================
     FAST REPORT PREFETCH
  ============================= */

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

    let hour = Number(match[4]) % 12;

    if (norm(match[7]) === "PM") hour += 12;

    const month = months.indexOf(
      norm(match[2])
    );

    if (month < 0) return Date.now();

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

    const key =
      catalogVersion + "|" + norm(brand);

    const cached = reportCache.get(key);

    if (
      cached &&
      cached.token === activeToken &&
      (
        cached.pending ||
        Date.now() < cached.expires
      )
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
      brand: brand
    }).then(data => {

      if (
        !sessionValid(activeToken) ||
        generation !== catalogGeneration
      ) {
        throw new Error(
          "Catalog or session changed. Please try again."
        );
      }

      const report = validateReport(data.report);

      entry.pending = false;
      entry.expires = Date.now() + REPORT_TTL;

      return {
        report,
        token: activeToken,
        epoch: serverEpoch(report.downloadedAt),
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

    if (!sessionValid(record.token)) {
      throw new Error("Session expired.");
    }

    const estimatedTime = new Date(
      record.epoch +
      performance.now() -
      record.receivedAt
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
      report.brand.replace(
        /[^a-z0-9_-]/gi, "_"
      );
  }

  /* =============================
     EXCEL - EXISTING FORMAT
  ============================= */

  async function downloadExcel(report) {

    await loadVendor(
      "xlsx.full.min.js",
      () => Boolean(window.XLSX)
    );

    const XLSX = window.XLSX;

    const workbook = XLSX.utils.book_new();

    report.tables.forEach(table => {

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

      sheet["!cols"] = table.headers.map(
        header => ({
          wch: /Validity/.test(header)
            ? 33
            : header === "Model Name"
              ? 28
              : 20
        })
      );

      sheet["!merges"] = [0, 1, 2, 3]
        .map(row => ({
          s: {r: row, c: 0},
          e: {
            r: row,
            c: table.headers.length - 1
          }
        }));

      sheet["!autofilter"] = {
        ref: XLSX.utils.encode_range({
          s: {r: 5, c: 0},
          e: {
            r: data.length - 1,
            c: table.headers.length - 1
          }
        })
      };

      XLSX.utils.book_append_sheet(
        workbook,
        sheet,
        table.name.slice(0, 31)
      );
    });

    workbook.Props = {
      Title: "Scheme Letter",
      Subject: report.brand,
      Author: ""
    };

    XLSX.writeFile(
      workbook,
      fileName(report) + ".xlsx"
    );
  }

  /* =============================
     SHARED PDF / IMAGE LAYOUT
  ============================= */

  const WIDTH = 1600;
  const HEIGHT = 1131;
  const MARGIN = 36;
  const BOTTOM = 1080;
  const LINE_HEIGHT = 23;

  const measureCanvas =
    document.createElement("canvas");

  const measure =
    measureCanvas.getContext("2d");

  function wrap(text, width, size = 18, bold = false) {

    measure.font =
      (bold ? "bold " : "") +
      size + "px Arial";

    const result = [];

    String(text ?? "").split("\n")
      .forEach(paragraph => {

        if (!paragraph) {
          result.push("");
          return;
        }

        let line = "";

        for (const c of paragraph) {
          const next = line + c;

          if (
            measure.measureText(next).width > width &&
            line
          ) {

            const space = line.lastIndexOf(" ");

            if (space > 0) {
              result.push(line.slice(0, space));
              line = line.slice(space + 1) + c;

            } else {
              result.push(line);
              line = c;
            }

          } else {
            line = next;
          }
        }

        if (line) result.push(line);
      });

    return result.length ? result : [""];
  }

  function reportCell(header, value) {

    if (value === "" || value == null) {
      return "";
    }

    if (
      ["MOP", "DP"].includes(header) &&
      typeof value === "number"
    ) {
      return "Rs. " +
        value.toLocaleString("en-IN");
    }

    return String(value);
  }

  function* createPages(report) {

    const theme = brandTheme(report.brand);

    let pageNo = 0;

    for (const table of report.tables) {

      const weights = table.headers.map(h => {
        if (h === "Model Name") return 1.5;
        if (h === "Variant") return 0.9;
        if (h === "MOP" || h === "DP") return 0.85;
        if (h.includes("Validity")) return 1.4;
        return 1.05;
      });

      const weightSum = weights.reduce(
        (a, b) => a + b, 0
      );

      const widths = weights.map(
        w => (WIDTH - MARGIN * 2) * w / weightSum
      );

      let ops;
      let y;
      let bodyStart;
      let rowNo = 0;

      function rect(
        x, y, w, h, fill,
        stroke = ""
      ) {
        ops.push({
          type: "rect",
          x, y, w, h, fill, stroke
        });
      }

      function text(
        value,
        x, y,
        size = 18,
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

      function newPage() {

        ops = [];

        rect(
          0, 0, WIDTH, HEIGHT,
          "#FFFFFF"
        );

        // Header at the absolute top of every page.
        rect(
          0, 0, WIDTH, 100,
          theme.main
        );

        text(
          "Scheme Letter",
          WIDTH / 2, 14,
          36, theme.ink, true,
          "center"
        );

        text(
          report.brand,
          WIDTH / 2, 58,
          25, theme.ink, true,
          "center"
        );

        rect(
          0, 100, WIDTH, 40,
          theme.pale
        );

        text(
          "Downloaded: " + report.downloadedAt,
          MARGIN, 111, 17
        );

        text(
          "User ID: " + report.userId,
          WIDTH - MARGIN,
          111, 17,
          "#263448", true, "right"
        );

        y = 153;

        if (table.name === "Finance Schemes") {

          text(
            "Finance Schemes",
            MARGIN, y,
            22, "#263448", true
          );

          y += 34;
        }

        const headings = table.headers.map(
          (header, i) =>
            wrap(
              header,
              widths[i] - 18,
              18,
              true
            )
        );

        const h = Math.max(
          ...headings.map(lines => lines.length)
        ) * LINE_HEIGHT + 18;

        let x = MARGIN;

        headings.forEach((lines, i) => {

          rect(
            x, y, widths[i], h,
            theme.main,
            "#FFFFFF"
          );

          lines.forEach((line, j) => {
            text(
              line,
              x + 8,
              y + 9 + j * LINE_HEIGHT,
              18,
              theme.ink,
              true
            );
          });

          x += widths[i];
        });

        y += h;
        bodyStart = y;
      }

      function finishPage() {

        pageNo++;

        text(
          "Page " + pageNo,
          WIDTH / 2,
          HEIGHT - 32,
          15,
          "#657389",
          false,
          "center"
        );

        return ops;
      }

      function drawRow(lines, count) {

        const height =
          count * LINE_HEIGHT + 16;

        const color = rowNo % 2 === 0
          ? "#FFFFFF"
          : theme.pale;

        let x = MARGIN;

        lines.forEach((cell, i) => {

          rect(
            x, y,
            widths[i], height,
            color,
            "#CDD6E1"
          );

          cell.forEach((line, j) => {

            text(
              line,
              x + 8,
              y + 8 + j * LINE_HEIGHT,
              18
            );
          });

          x += widths[i];
        });

        y += height;
      }

      newPage();

      for (const row of table.rows) {

        const lines = row.map(
          (value, i) =>
            wrap(
              reportCell(
                table.headers[i],
                value
              ),
              widths[i] - 18
            )
        );

        const count = Math.max(
          ...lines.map(cell => cell.length)
        );

        const height =
          count * LINE_HEIGHT + 16;

        if (
          y + height > BOTTOM &&
          height <= BOTTOM - bodyStart &&
          y > bodyStart
        ) {
          yield finishPage();
          newPage();
        }

        let offset = 0;

        while (offset < count) {

          const available = Math.floor(
            (BOTTOM - y - 16) / LINE_HEIGHT
          );

          if (available < 1) {
            yield finishPage();
            newPage();
            continue;
          }

          const take = Math.min(
            available,
            count - offset
          );

          const chunk = lines.map(
            cell => cell.slice(
              offset,
              offset + take
            )
          );

          if (offset && !chunk[0].length) {
            chunk[0] = ["(Continued)"];
          }

          drawRow(chunk, take);

          offset += take;

          if (offset < count) {
            yield finishPage();
            newPage();
          }
        }

        rowNo++;
      }

      yield finishPage();
    }
  }

  /* =============================
     RENDER IMAGE
  ============================= */

  function drawCanvas(ops) {

    const canvas =
      document.createElement("canvas");

    canvas.width = WIDTH;
    canvas.height = HEIGHT;

    const ctx = canvas.getContext("2d");
    ctx.textBaseline = "top";

    ops.forEach(op => {

      if (op.type === "rect") {

        ctx.fillStyle = op.fill;

        ctx.fillRect(
          op.x, op.y, op.w, op.h
        );

        if (op.stroke) {
          ctx.strokeStyle = op.stroke;

          ctx.strokeRect(
            op.x, op.y, op.w, op.h
          );
        }

      } else {

        ctx.font =
          (op.bold ? "bold " : "") +
          op.size + "px Arial";

        ctx.fillStyle = op.color;
        ctx.textAlign = op.align;

        ctx.fillText(
          op.value,
          op.x, op.y
        );
      }
    });

    return canvas;
  }

  /* =============================
     FAST VECTOR PDF
  ============================= */

  function rgb(hex) {

    const value = hex.replace("#", "");

    return [
      parseInt(value.slice(0, 2), 16),
      parseInt(value.slice(2, 4), 16),
      parseInt(value.slice(4, 6), 16)
    ];
  }

  function paintPDFPage(doc, ops) {

    const sx = 297 / WIDTH;
    const sy = 210 / HEIGHT;

    // For characters outside standard PDF fonts,
    // use the Unicode-compatible canvas renderer.
    const needsUnicode = ops.some(
      op => op.type === "text" &&
        /[^\x20-\x7E]/.test(op.value)
    );

    if (needsUnicode) {

      const canvas = drawCanvas(ops);

      doc.addImage(
        canvas.toDataURL(
          "image/jpeg", 0.94
        ),
        "JPEG",
        0, 0, 297, 210
      );

      canvas.width = 1;
      canvas.height = 1;

      return;
    }

    doc.setLineWidth(0.15);

    ops.forEach(op => {

      if (op.type === "rect") {

        doc.setFillColor(...rgb(op.fill));

        if (op.stroke) {

          doc.setDrawColor(
            ...rgb(op.stroke)
          );

          doc.rect(
            op.x * sx,
            op.y * sy,
            op.w * sx,
            op.h * sy,
            "FD"
          );

        } else {

          doc.rect(
            op.x * sx,
            op.y * sy,
            op.w * sx,
            op.h * sy,
            "F"
          );
        }

      } else {

        doc.setFont(
          "helvetica",
          op.bold ? "bold" : "normal"
        );

        doc.setFontSize(
          op.size * sx * 72 / 25.4
        );

        doc.setTextColor(
          ...rgb(op.color)
        );

        doc.text(
          op.value,
          op.x * sx,
          (op.y + op.size * 0.84) * sy,
          {
            align: op.align
          }
        );
      }
    });
  }

  async function downloadPDF(
    report,
    panel,
    expectedToken
  ) {

    await loadVendor(
      "jspdf.umd.min.js",
      () => Boolean(window.jspdf?.jsPDF)
    );

    const {jsPDF} = window.jspdf;

    const doc = new jsPDF({
      orientation: "landscape",
      unit: "mm",
      format: "a4",
      compress: true
    });

    doc.setProperties({
      title: "Scheme Letter",
      subject: report.brand,
      author: ""
    });

    let page = 0;

    for (const ops of createPages(report)) {

      if (
        !panel.dialog.open ||
        !sessionValid(expectedToken)
      ) return;

      if (page) doc.addPage();

      paintPDFPage(doc, ops);

      page++;

      // Give the browser time to remain responsive.
      await new Promise(resolve =>
        setTimeout(resolve, 0)
      );
    }

    if (
      panel.dialog.open &&
      sessionValid(expectedToken)
    ) {

      doc.save(
        fileName(report) + ".pdf"
      );
    }
  }

  /* =============================
     PNG IMAGES
  ============================= */

  async function downloadImages(
    report,
    panel,
    output,
    expectedToken
  ) {

    output.replaceChildren();

    let page = 0;

    for (const ops of createPages(report)) {

      if (
        !panel.dialog.open ||
        !sessionValid(expectedToken)
      ) return;

      const canvas = drawCanvas(ops);

      const blob = await new Promise(
        resolve => canvas.toBlob(
          resolve, "image/png"
        )
      );

      canvas.width = 1;
      canvas.height = 1;

      if (!blob) {
        throw new Error(
          "Image generation failed."
        );
      }

      if (!sessionValid(expectedToken)) return;

      page++;

      const url = URL.createObjectURL(blob);

      panel.urls.push(url);

      const link = make(
        "a",
        "svx-image-link",
        "Download Image — Page " + page
      );

      link.href = url;

      link.download =
        fileName(report) +
        "_Page_" + page + ".png";

      output.append(link);

      await new Promise(resolve =>
        setTimeout(resolve, 0)
      );
    }

    if (page === 1) {
      output.querySelector("a")?.click();
    }

    panel.message(
      page === 1
        ? "Image ready."
        : page + " image pages ready."
    );
  }

  /* =============================
     INSTANT DOWNLOAD DIALOG
  ============================= */

  function openSchemeDownload() {

    syncSession();

    if (
      !catalogReady ||
      !sessionValid(currentToken)
    ) return;

    const panel = openDialog(
      "Download Scheme Letter"
    );

    const label = make(
      "label", "svx-label", "Select Brand"
    );

    label.htmlFor = "svx-report-brand";

    const select = make(
      "select", "svx-input"
    );

    select.id = "svx-report-brand";

    select.append(
      new Option("Select Brand", "")
    );

    // NO API request for the brand list.
    cachedBrands.forEach(brand => {
      select.append(
        new Option(brand, brand)
      );
    });

    const formats = make(
      "div", "svx-format-buttons"
    );

    const pdf = btn("PDF");
    const excel = btn("Excel");
    const image = btn("Image");

    const controls = [pdf, excel, image];

    formats.append(...controls);

    const output = make(
      "div", "svx-download-links"
    );

    panel.content.append(
      label,
      select,
      make(
        "div",
        "svx-label",
        "Select Download Format"
      ),
      formats,
      output
    );

    let busy = false;

    function update() {
      controls.forEach(button => {
        button.disabled =
          busy || !select.value;
      });
    }

    update();

    // Preload export libraries while user chooses.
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

        // Begin processing immediately when brand is selected.
        getReport(select.value).catch(() => {});
      }
    }

    select.onchange = prefetch;

    // Preselect already chosen brand, when available.
    const selected = norm(
      $("svp-brand-input")?.value
    );

    if (cachedBrands.includes(selected)) {
      select.value = selected;
      prefetch();
    }

    if (!cachedBrands.length) {
      panel.message(
        "No brands available."
      );
    }

    async function generate(format) {

      if (busy || !select.value) return;

      busy = true;
      select.disabled = true;

      update();

      output.replaceChildren();

      const expectedToken = token();

      try {

        // Reuses background request or prepared data.
        const record = await getReport(
          select.value
        );

        if (
          !panel.dialog.open ||
          !sessionValid(expectedToken)
        ) return;

        const report = prepareDownload(record);

        if (format === "PDF") {

          await downloadPDF(
            report,
            panel,
            expectedToken
          );

          if (sessionValid(expectedToken)) {
            panel.message("PDF generated.");
          }

        } else if (format === "EXCEL") {

          if (!sessionValid(expectedToken)) return;

          await downloadExcel(report);

          panel.message(
            "Excel file generated."
          );

        } else {

          await downloadImages(
            report,
            panel,
            output,
            expectedToken
          );
        }

      } catch (error) {

        panel.message(
          error.message, true
        );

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

  /* =============================
     EXISTING PASSWORD EYE + LOGIN
  ============================= */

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
        ].find(b =>
          /^(log\s*in|sign\s*in)$/i.test(
            (
              b.textContent ||
              b.value ||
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

      surface.classList.add(
        "svx-login-surface"
      );

      const wrap = make(
        "div", "svx-password-wrap"
      );

      password.parentNode.insertBefore(
        wrap, password
      );

      wrap.append(password);

      const eye = btn("", "svx-eye");

      eye.append(
        make("span", "svx-eye-shape")
      );

      wrap.append(eye);

      function setVisible(visible) {

        password.type =
          visible ? "text" : "password";

        eye.classList.toggle(
          "svx-eye-visible", visible
        );

        eye.setAttribute(
          "aria-label",
          visible
            ? "Hide password"
            : "Show password"
        );

        eye.setAttribute(
          "aria-pressed",
          String(visible)
        );
      }

      setVisible(false);

      eye.onclick = () => {
        setVisible(
          password.type === "password"
        );
      };

      const runway = make(
        "div", "svx-runway"
      );

      loginButton.parentNode.insertBefore(
        runway, loginButton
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

      userField.addEventListener(
        "input", update
      );

      password.addEventListener(
        "input", update
      );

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
          loginButton.style.transform =
            "translateX(0)";
        }
      );

      loginButton.addEventListener(
        "click",
        () => setVisible(false),
        true
      );

      surface.addEventListener(
        "submit",
        () => setVisible(false),
        true
      );

      update();
    });
  }

  /* =============================
     DASHBOARD INTEGRATION
  ============================= */

  function updateDownloadButton() {

    const button = $("svx-scheme-download");

    if (button) {
      button.disabled =
        !catalogReady ||
        !sessionValid(currentToken);
    }
  }

  function enhanceDashboard() {

    syncSession();

    const dashboard = $("sv-dashboard");

    if (!dashboard) return;

    const root = $("svp-root");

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

      heading.insertBefore(
        download,
        $("svp-refresh")
      );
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

      if (
        clear &&
        admin.contains(clear)
      ) {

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

  /* =============================
     INITIALIZE
  ============================= */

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

    const observer = new MutationObserver(
      schedule
    );

    observer.observe(document.body, {
      childList: true,
      subtree: true
    });

    // Only check session periodically on dashboard.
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
      {once: true}
    );

  } else {

    start();
  }

})();
