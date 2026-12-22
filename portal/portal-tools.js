(() => {
  "use strict";

  const API_URL =
    "https://script.google.com/macros/s/AKfycbxsC6I9sLmzg_bzkm4Lbk1zK9hCLcQzjQa98ANfdK8HffPEPHhROz9oUfc96fBlOXNn1Q/exec";

  const BASE = new URL(".", document.currentScript.src);

  const css = document.createElement("link");
  css.rel = "stylesheet";
  css.href = new URL(
    "portal-tools.css", BASE
  ).href;

  document.head.appendChild(css);

  const $ = id => document.getElementById(id);

  const norm = value =>
    String(value ?? "").trim().toUpperCase();

  const make = (tag, name, text) => {
    const el = document.createElement(tag);

    if (name) el.className = name;

    if (text !== undefined) {
      el.textContent = String(text);
    }

    return el;
  };

  const button = (text, className = "svx-btn") => {
    const el = make("button", className, text);
    el.type = "button";
    return el;
  };

  const vendorPromises = new Map();

  /* ==============================
     AUTHORIZED API
  ============================== */

  async function api(operation, values = {}) {
    const token = sessionStorage.getItem(
      "sivmor_session_token"
    );

    if (!token) {
      throw new Error("Please login again.");
    }

    const controller = new AbortController();

    const timeout = setTimeout(
      () => controller.abort(),
      60000
    );

    try {
      const response = await fetch(API_URL, {
        method: "POST",

        body: new URLSearchParams({
          action: "getCatalog",
          operation: operation,
          token: token,
          ...values
        }),

        redirect: "follow",
        signal: controller.signal
      });

      if (!response.ok) {
        throw new Error("Unable to connect to server.");
      }

      const data = await response.json();

      if (!data.success) {
        throw new Error(
          data.message || "Request failed."
        );
      }

      return data;

    } catch (err) {
      if (err.name === "AbortError") {
        throw new Error(
          "Request timed out. Check the current status before trying again."
        );
      }

      throw err;

    } finally {
      clearTimeout(timeout);
    }
  }

  /* ==============================
     DIALOG
  ============================== */

  function openDialog(title) {
    const dialog = make("dialog", "svx-dialog");

    const heading = make("div", "svx-dialog-header");

    const label = make("h3", "", title);

    const close = button("×", "svx-close");
    close.setAttribute("aria-label", "Close");

    heading.append(label, close);

    const content = make("div", "svx-dialog-content");

    const status = make("div", "svx-dialog-status");
    status.setAttribute("aria-live", "polite");

    dialog.append(heading, content, status);

    const urls = [];

    close.addEventListener("click", () => {
      dialog.close();
    });

    dialog.addEventListener("click", e => {
      if (e.target === dialog) {
        const rect = dialog.getBoundingClientRect();

        if (
          e.clientX < rect.left ||
          e.clientX > rect.right ||
          e.clientY < rect.top ||
          e.clientY > rect.bottom
        ) dialog.close();
      }
    });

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

      message(text, error = false) {
        status.textContent = text;
        status.classList.toggle("svx-error", error);
      }
    };
  }

  /* ==============================
     DELETE OLD BACKUPS
  ============================== */

  async function openBackupManager() {
    const panel = openDialog("Delete Old Backups");

    const info = make(
      "div",
      "svx-backup-info",
      "Checking available backups..."
    );

    const warning = make(
      "p",
      "svx-danger-note",
      "Old backups will be permanently deleted. Active product data and login accounts will remain protected."
    );

    const label = make(
      "label", "svx-label", "Admin Passkey"
    );

    const input = make("input", "svx-input");

    input.id = "svx-backup-key";
    input.type = "password";
    input.autocomplete = "new-password";
    input.placeholder = "Enter admin passkey";

    label.htmlFor = input.id;

    const remove = button(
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

    try {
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

    } catch (err) {
      panel.message(err.message, true);
    }

    remove.addEventListener("click", async () => {
      if (!input.value) {
        panel.message("Enter your admin passkey.", true);
        input.focus();
        return;
      }

      const confirmed = confirm(
        "Permanently delete every recognized old backup?\n\n" +
        "This action cannot be undone."
      );

      if (!confirmed) return;

      remove.disabled = true;
      input.disabled = true;

      panel.message("Deleting old backups...");

      const key = input.value;
      input.value = "";

      try {
        const data = await api("deleteBackups", {
          writeKey: key,
          confirm: "DELETE_BACKUPS"
        });

        if (!panel.dialog.open) return;

        info.textContent = data.message;

        panel.message(
          "Backup deletion complete. Active database protected."
        );

        const status = await api("backupStatus");

        remove.disabled = status.tabCount === 0;

      } catch (err) {
        panel.message(err.message, true);

        remove.disabled = false;

      } finally {
        input.disabled = false;
      }
    });
  }

  /* ==============================
     LIBRARY LOADING
  ============================== */

  function loadVendor(file, available) {
    if (available()) {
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
        if (available()) resolve();
        else reject(
          new Error("Library could not initialize: " + file)
        );
      };

      script.onerror = () => {
        script.remove();

        reject(
          new Error("Missing library: portal/vendor/" + file)
        );
      };

      document.head.appendChild(script);
    }).catch(err => {
      vendorPromises.delete(file);
      throw err;
    });

    vendorPromises.set(file, promise);

    return promise;
  }

  /* ==============================
     SCHEME REPORT VALIDATION
  ============================== */

  function validateReport(report) {
    if (!report ||
        report.title !== "Scheme Letter" ||
        !Array.isArray(report.tables) ||
        !/^XXXXXX\d{4}$/.test(report.userId)) {
      throw new Error("Invalid scheme report.");
    }

    // Never export forbidden pricing fields or branding.
    if (/NLC|SIVMOR/i.test(JSON.stringify(report))) {
      throw new Error(
        "Report contains restricted information. Download blocked."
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
      if (!Array.isArray(table.headers) ||
          !Array.isArray(table.rows) ||
          !table.headers.every(h => allowed.has(h)) ||
          !table.rows.every(
            row => Array.isArray(row) &&
              row.length === table.headers.length
          )) {
        throw new Error("Report columns failed validation.");
      }

      if (
        norm(report.brand) !== "SAMSUNG" &&
        table.headers.some(h =>
          ["DP", "Upgrade", "Upgrade Validity"].includes(h)
        )
      ) {
        throw new Error("Unexpected brand-specific columns.");
      }
    });

    return report;
  }

  function fileName(report) {
    return "Scheme_Letter_" +
      report.brand.replace(/[^a-z0-9_-]/gi, "_");
  }

  /* ==============================
     EXCEL DOWNLOAD
  ============================== */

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

      sheet["!cols"] = table.headers.map(header => ({
        wch: /Validity/.test(header)
          ? 33
          : header === "Model Name"
            ? 28
            : 20
      }));

      sheet["!merges"] = [0, 1, 2, 3]
        .map(row => ({
          s: {r: row, c: 0},
          e: {r: row, c: table.headers.length - 1}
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

  /* ==============================
     PDF + IMAGE LAYOUT
  ============================== */

  function wrapText(ctx, value, width) {
    const result = [];

    String(value ?? "").split("\n").forEach(text => {
      if (!text) {
        result.push("");
        return;
      }

      let line = "";

      for (const char of text) {
        const next = line + char;

        if (ctx.measureText(next).width > width && line) {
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

  function cellText(header, value) {
    if (value === "" || value == null) return "";

    if (
      ["MOP", "DP"].includes(header) &&
      typeof value === "number"
    ) {
      return "Rs. " + value.toLocaleString("en-IN");
    }

    return String(value);
  }

  function* reportPages(report) {

    const WIDTH = 1600;
    const HEIGHT = 1131;
    const MARGIN = 40;
    const BOTTOM = HEIGHT - 55;
    const LINE = 24;

    let pageNo = 0;

    for (const table of report.tables) {

      const weights = table.headers.map(header => {
        if (header === "Model Name") return 1.45;
        if (header === "Variant") return 0.9;
        if (header === "MOP" || header === "DP") return 0.85;
        if (header.includes("Validity")) return 1.4;
        return 1;
      });

      const sum = weights.reduce(
        (a, b) => a + b, 0
      );

      const widths = weights.map(
        value => (WIDTH - MARGIN * 2) * value / sum
      );

      let canvas;
      let ctx;
      let y;
      let bodyStart;
      let rowNo = 0;

      function newPage() {
        canvas = document.createElement("canvas");

        canvas.width = WIDTH;
        canvas.height = HEIGHT;

        ctx = canvas.getContext("2d");

        ctx.fillStyle = "#ffffff";

        ctx.fillRect(
          0, 0, WIDTH, HEIGHT
        );

        ctx.textBaseline = "top";

        ctx.textAlign = "center";

        ctx.fillStyle = "#192d4e";

        ctx.font = "bold 36px Arial";

        ctx.fillText(
          "Scheme Letter",
          WIDTH / 2,
          24
        );

        ctx.font = "bold 26px Arial";

        ctx.fillText(
          report.brand,
          WIDTH / 2,
          68
        );

        ctx.textAlign = "left";

        ctx.font = "18px Arial";

        ctx.fillText(
          "Downloaded: " + report.downloadedAt,
          MARGIN,
          106
        );

        ctx.textAlign = "right";

        ctx.fillText(
          "User ID: " + report.userId,
          WIDTH - MARGIN,
          106
        );

        ctx.textAlign = "left";

        y = 144;

        if (table.name !== "Scheme Letter") {
          ctx.font = "bold 22px Arial";

          ctx.fillText(
            table.name,
            MARGIN,
            y
          );

          y += 35;
        }

        ctx.font = "bold 18px Arial";

        const headerLines = table.headers.map(
          (header, i) =>
            wrapText(
              ctx, header, widths[i] - 16
            )
        );

        const headerHeight =
          Math.max(
            ...headerLines.map(lines => lines.length)
          ) * LINE + 18;

        let x = MARGIN;

        headerLines.forEach((lines, i) => {
          ctx.fillStyle = "#203d69";

          ctx.fillRect(
            x, y, widths[i], headerHeight
          );

          ctx.strokeStyle = "#d5dfea";

          ctx.strokeRect(
            x, y, widths[i], headerHeight
          );

          ctx.fillStyle = "#ffffff";

          lines.forEach((line, j) => {
            ctx.fillText(
              line,
              x + 8,
              y + 9 + j * LINE
            );
          });

          x += widths[i];
        });

        y += headerHeight;
        bodyStart = y;

        ctx.font = "18px Arial";
      }

      function finishPage() {
        pageNo++;

        ctx.fillStyle = "#53657d";

        ctx.font = "16px Arial";

        ctx.textAlign = "center";

        ctx.fillText(
          "Page " + pageNo,
          WIDTH / 2,
          HEIGHT - 32
        );

        ctx.textAlign = "left";

        return canvas;
      }

      function drawRow(lines, length) {
        const height = length * LINE + 16;

        let x = MARGIN;

        lines.forEach((cell, i) => {
          ctx.fillStyle =
            rowNo % 2 === 0 ? "#ffffff" : "#f2f5f9";

          ctx.fillRect(
            x, y, widths[i], height
          );

          ctx.strokeStyle = "#cdd6e0";

          ctx.strokeRect(
            x, y, widths[i], height
          );

          ctx.fillStyle = "#172b48";

          cell.forEach((line, j) => {
            ctx.fillText(
              line,
              x + 8,
              y + 8 + j * LINE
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
            wrapText(
              ctx,
              cellText(table.headers[i], value),
              widths[i] - 16
            )
        );

        const count = Math.max(
          ...lines.map(cell => cell.length)
        );

        const rowHeight = count * LINE + 16;

        if (
          y + rowHeight > BOTTOM &&
          rowHeight <= BOTTOM - bodyStart &&
          y > bodyStart
        ) {
          yield finishPage();
          newPage();
        }

        let offset = 0;

        while (offset < count) {

          const available = Math.floor(
            (BOTTOM - y - 16) / LINE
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
            cell => cell.slice(offset, offset + take)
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

  /* ==============================
     PDF DOWNLOAD
  ============================== */

  async function downloadPDF(report, panel) {
    await loadVendor(
      "jspdf.umd.min.js",
      () => Boolean(window.jspdf?.jsPDF)
    );

    const { jsPDF } = window.jspdf;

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

    for (const canvas of reportPages(report)) {
      if (!panel.dialog.open) return;

      if (page) doc.addPage();

      doc.addImage(
        canvas.toDataURL("image/jpeg", 0.92),
        "JPEG",
        0,
        0,
        297,
        210
      );

      canvas.width = 1;
      canvas.height = 1;

      page++;

      panel.message(
        "Generating PDF page " + page + "..."
      );

      await new Promise(resolve =>
        setTimeout(resolve, 0)
      );
    }

    if (panel.dialog.open) {
      doc.save(
        fileName(report) + ".pdf"
      );
    }
  }

  /* ==============================
     IMAGE DOWNLOAD
  ============================== */

  async function downloadImages(report, panel, output) {
    output.replaceChildren();

    let page = 0;

    for (const canvas of reportPages(report)) {
      if (!panel.dialog.open) return;

      const blob = await new Promise(resolve =>
        canvas.toBlob(resolve, "image/png")
      );

      canvas.width = 1;
      canvas.height = 1;

      if (!blob) {
        throw new Error("Image generation failed.");
      }

      if (!panel.dialog.open) return;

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

      panel.message(
        "Generating image page " + page + "..."
      );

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
        : page + " images ready. Download the required pages."
    );
  }

  /* ==============================
     SCHEME LETTER DOWNLOAD DIALOG
  ============================== */

  async function openSchemeDownload() {
    const panel = openDialog(
      "Download Scheme Letter"
    );

    const label = make(
      "label",
      "svx-label",
      "Select Brand"
    );

    label.htmlFor = "svx-report-brand";

    const select = make("select", "svx-input");
    select.id = "svx-report-brand";

    select.append(
      new Option("Loading brands...", "")
    );

    select.disabled = true;

    const formatLabel = make(
      "div",
      "svx-label",
      "Select Download Format"
    );

    const formats = make(
      "div",
      "svx-format-buttons"
    );

    const pdf = button("PDF");
    const excel = button("Excel");
    const image = button("Image");

    const all = [pdf, excel, image];

    all.forEach(b => {
      b.disabled = true;
      formats.append(b);
    });

    const output = make("div", "svx-download-links");

    panel.content.append(
      label,
      select,
      formatLabel,
      formats,
      output
    );

    let busy = false;

    const update = () => {
      all.forEach(b => {
        b.disabled = busy || !select.value;
      });
    };

    try {
      const data = await api("schemeBrands");

      if (!panel.dialog.open) return;

      select.replaceChildren(
        new Option("Select Brand", "")
      );

      data.brands.forEach(brand => {
        select.append(
          new Option(brand, brand)
        );
      });

      select.disabled = false;

      if (!data.brands.length) {
        panel.message("No brands available.");
      }

    } catch (err) {
      panel.message(err.message, true);
    }

    select.addEventListener("change", () => {
      output.replaceChildren();
      panel.message("");
      update();
    });

    async function generate(format) {
      if (busy || !select.value) return;

      busy = true;

      select.disabled = true;

      update();

      output.replaceChildren();

      panel.message("Preparing scheme letter...");

      try {
        const data = await api("schemeLetter", {
          brand: select.value
        });

        if (!panel.dialog.open) return;

        const report = validateReport(data.report);

        if (format === "PDF") {

          await downloadPDF(report, panel);

          panel.message("PDF generated.");

        } else if (format === "EXCEL") {

          await downloadExcel(report);

          panel.message("Excel file generated.");

        } else {

          await downloadImages(report, panel, output);
        }

      } catch (err) {
        panel.message(err.message, true);

      } finally {
        busy = false;
        select.disabled = false;
        update();
      }
    }

    pdf.addEventListener(
      "click", () => generate("PDF")
    );

    excel.addEventListener(
      "click", () => generate("EXCEL")
    );

    image.addEventListener(
      "click", () => generate("IMAGE")
    );
  }

  /* ==============================
     PASSWORD SHOW / HIDE
     RUNAWAY LOGIN ANIMATION
  ============================== */

  function enhanceLogin() {

    // This enhancement is for the existing home login.
    if ($("sv-dashboard")) return;

    document.querySelectorAll('input[type="password"]')
      .forEach(password => {

        if (password.dataset.svxPassword) return;

        let surface = password.parentElement;
        let userField = null;
        let loginButton = null;

        for (
          let i = 0;
          surface && surface !== document.body && i < 9;
          i++, surface = surface.parentElement
        ) {

          userField = [...surface.querySelectorAll("input")]
            .find(input =>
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
              'button, input[type="submit"]'
            )
          ].find(b =>
            /^(log\s*in|sign\s*in)$/i.test(
              (b.textContent || b.value || "").trim()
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

        /* Password eye */

        const wrap = make("div", "svx-password-wrap");

        password.parentNode.insertBefore(
          wrap, password
        );

        wrap.append(password);

        const eye = button("", "svx-eye");

        eye.setAttribute(
          "aria-label", "Show password"
        );

        eye.setAttribute(
          "aria-pressed", "false"
        );

        eye.append(
          make("span", "svx-eye-shape")
        );

        wrap.append(eye);

        function setVisible(visible) {
          password.type = visible ? "text" : "password";

          eye.classList.toggle(
            "svx-eye-visible", visible
          );

          eye.setAttribute(
            "aria-label",
            visible ? "Hide password" : "Show password"
          );

          eye.setAttribute(
            "aria-pressed", String(visible)
          );
        }

        eye.addEventListener("click", () => {
          setVisible(password.type === "password");
        });

        /* Moving login button */

        const runway = make("div", "svx-runway");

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

        const update = () => {
          const filled = ready();

          runway.classList.toggle(
            "svx-login-ready", filled
          );

          loginButton.style.transform =
            "translateX(0)";
        };

        userField.addEventListener("input", update);
        password.addEventListener("input", update);

        loginButton.addEventListener("pointerenter", () => {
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
        });

        loginButton.addEventListener("focus", () => {
          loginButton.style.transform =
            "translateX(0)";
        });

        loginButton.addEventListener("click", () => {
          setVisible(false);
        }, true);

        surface.addEventListener("submit", () => {
          setVisible(false);
        }, true);

        update();
      });
  }

  /* ==============================
     ADD DASHBOARD BUTTONS
  ============================== */

  function enhanceDashboard() {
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

      const download = button(
        "Download Scheme Letter",
        "svx-btn svx-download-btn"
      );

      download.id = "svx-scheme-download";

      download.addEventListener(
        "click",
        openSchemeDownload
      );

      heading.insertBefore(
        download,
        $("svp-refresh")
      );
    }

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

      const remove = button(
        "Delete Old Backups",
        "svx-backup-btn"
      );

      remove.id = "svx-delete-backups";

      remove.addEventListener(
        "click",
        openBackupManager
      );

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

  /* ==============================
     INITIALIZATION
  ============================== */

  let queued = false;

  function schedule() {
    if (queued) return;

    queued = true;

    requestAnimationFrame(() => {
      queued = false;

      enhanceLogin();
      enhanceDashboard();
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

    setInterval(schedule, 1000);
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
