(() => {
  "use strict";

  const API_URL =
    "https://script.google.com/macros/s/AKfycbxsC6I9sLmzg_bzkm4Lbk1zK9hCLcQzjQa98ANfdK8HffPEPHhROz9oUfc96fBlOXNn1Q/exec";

  const TOKEN_KEY = "sivmor_session_token";

  const cssURL = new URL(
    "products-v2.css",
    document.currentScript.src
  ).href;

  const stylesheet = document.createElement("link");
  stylesheet.rel = "stylesheet";
  stylesheet.href = cssURL;
  document.head.appendChild(stylesheet);

  let root;
  let dashboard;
  let activeToken = "";
  let activeRole = "";
  let requestNumber = 0;
  let models = [];
  let version = "";
  let category = "";
  let segment = "";
  let brand = "";
  let modelId = "";
  let bundle = new Map();
  let brandCombo;
  let modelCombo;

  const $ = id => document.getElementById(id);

  const norm = value =>
    String(value ?? "")
      .trim()
      .toUpperCase()
      .replace(/\s+/g, " ");

  const sortText = (a, b) =>
    a.localeCompare(b, undefined, {
      numeric: true,
      sensitivity: "base"
    });

  const money = value => {
    if (
      value === null ||
      value === undefined ||
      value === "" ||
      !Number.isFinite(Number(value))
    ) return "—";

    return "₹" + Number(value).toLocaleString(
      "en-IN",
      { maximumFractionDigits: 2 }
    );
  };

  const round = value =>
    Math.round((value + Number.EPSILON) * 100) / 100;

  const make = (tag, className, text) => {
    const element = document.createElement(tag);

    if (className) {
      element.className = className;
    }

    if (text !== undefined) {
      element.textContent = String(text);
    }

    return element;
  };

  function formatDate(value) {
    if (!value) return "";

    const match = String(value).match(
      /^(\d{4})-(\d{2})-(\d{2})$/
    );

    if (!match) return String(value);

    const months = [
      "Jan", "Feb", "Mar", "Apr",
      "May", "Jun", "Jul", "Aug",
      "Sep", "Oct", "Nov", "Dec"
    ];

    return Number(match[3]) +
      " " +
      months[Number(match[2]) - 1] +
      " " +
      match[1];
  }


  /* ==========================
     API CONNECTION
  ========================== */

  async function api(action, values = {}) {

    const token = activeToken;

    if (!token) {
      throw new Error("Please login again.");
    }

    const controller = new AbortController();

    const timeout = setTimeout(
      () => controller.abort(),
      35000
    );

    try {

      const response = await fetch(API_URL, {
        method: "POST",

        body: new URLSearchParams({
          action: action,
          token: token,
          ...values
        }),

        redirect: "follow",
        signal: controller.signal
      });

      if (!response.ok) {
        throw new Error(
          "Unable to connect to the database."
        );
      }

      const data = await response.json();

      if (!data.success) {

        const error = new Error(
          data.message ||
          "Unable to load product data."
        );

        error.code = data.code;

        throw error;
      }

      return data;

    } catch (error) {

      if (error.name === "AbortError") {

        throw new Error(
          "Request timed out. Please refresh and try again."
        );

      }

      throw error;

    } finally {

      clearTimeout(timeout);

    }

  }


  function status(message = "", loading = false) {

    const target = $("svp-status");

    if (!target) return;

    target.replaceChildren();

    if (loading) {

      target.append(
        make("span", "svp-spinner")
      );

    }

    if (message) {

      target.append(
        make("span", "", message)
      );

    }

    target.hidden = !message && !loading;

  }


  /* ==========================
     SEARCHABLE DROPDOWNS
  ========================== */

  function createCombo(
    mount,
    id,
    placeholder,
    onSelect,
    onEdit
  ) {

    const wrap = make("div", "svp-combo");
    const field = make("div", "svp-combo-field");
    const input = make("input", "svp-combo-input");

    input.id = id;
    input.type = "text";
    input.placeholder = placeholder;
    input.autocomplete = "off";

    input.setAttribute("role", "combobox");
    input.setAttribute("aria-autocomplete", "list");
    input.setAttribute("aria-expanded", "false");
    input.setAttribute("aria-controls", id + "-options");

    const toggle = make(
      "button",
      "svp-combo-toggle",
      "⌄"
    );

    toggle.type = "button";

    toggle.setAttribute(
      "aria-label",
      "Open suggestions"
    );

    const list = make("div", "svp-options");

    list.id = id + "-options";
    list.hidden = true;

    list.setAttribute("role", "listbox");

    field.append(input, toggle);
    wrap.append(field, list);
    mount.replaceChildren(wrap);

    let options = [];
    let matches = [];
    let selected = null;
    let highlighted = -1;


    function close() {

      list.hidden = true;
      highlighted = -1;

      input.setAttribute(
        "aria-expanded",
        "false"
      );

      input.removeAttribute(
        "aria-activedescendant"
      );

    }


    function choose(option) {

      selected = option;

      input.value = option.label;

      input.classList.remove("svp-invalid");

      input.setAttribute(
        "aria-invalid",
        "false"
      );

      close();

      onSelect(option.value);

    }


    function render(showAll = false) {

      if (input.disabled) return;

      const query = showAll
        ? ""
        : norm(input.value);

      matches = options.filter(option => {

        const haystack = norm(
          option.search || option.label
        );

        return query
          .split(" ")
          .every(word => haystack.includes(word));

      }).slice(0, 100);

      list.replaceChildren();

      highlighted = -1;

      if (!matches.length) {

        list.append(
          make(
            "div",
            "svp-no-match",
            "No matching results"
          )
        );

      }

      matches.forEach((option, i) => {

        const item = make(
          "button",
          "svp-option",
          option.label
        );

        item.id = id + "-option-" + i;
        item.type = "button";

        item.setAttribute("role", "option");
        item.setAttribute("aria-selected", "false");

        item.addEventListener(
          "mousedown",
          e => e.preventDefault()
        );

        item.addEventListener(
          "click",
          () => choose(option)
        );

        list.append(item);

      });

      list.hidden = false;

      input.setAttribute(
        "aria-expanded",
        "true"
      );

    }


    function validateInput() {

      const value = norm(input.value);

      if (!value) {
        close();
        return;
      }

      if (
        selected &&
        value === norm(selected.label)
      ) {
        close();
        return;
      }

      const exact = options.filter(
        option => norm(option.label) === value
      );

      if (exact.length === 1) {

        choose(exact[0]);

        return;

      }

      input.value = "";
      selected = null;

      input.classList.add("svp-invalid");

      input.setAttribute(
        "aria-invalid",
        "true"
      );

      close();

      status(
        "Please select a valid option from the list."
      );

      onEdit();

    }


    input.addEventListener("input", () => {

      if (selected) {

        selected = null;

        onEdit();

      }

      input.classList.remove("svp-invalid");

      input.setAttribute(
        "aria-invalid",
        "false"
      );

      render();

    });


    input.addEventListener("focus", () => {

      render(Boolean(selected));

    });


    input.addEventListener("blur", () => {

      validateInput();

    });


    toggle.addEventListener("mousedown", e => {

      e.preventDefault();

    });


    toggle.addEventListener("click", () => {

      input.focus();

      render(true);

    });


    input.addEventListener("keydown", e => {

      if (e.key === "Escape") {

        close();

        return;

      }

      if (
        e.key === "ArrowDown" ||
        e.key === "ArrowUp"
      ) {

        e.preventDefault();

        if (list.hidden) {

          render(Boolean(selected));

        }

        if (!matches.length) return;

        if (e.key === "ArrowDown") {

          highlighted = Math.min(
            highlighted + 1,
            matches.length - 1
          );

        } else {

          highlighted = Math.max(
            highlighted - 1,
            0
          );

        }

        [...list.querySelectorAll(".svp-option")]
          .forEach((item, i) => {

            item.classList.toggle(
              "svp-option-active",
              highlighted === i
            );

            item.setAttribute(
              "aria-selected",
              String(highlighted === i)
            );

          });

        const item = list.children[highlighted];

        if (item) {

          input.setAttribute(
            "aria-activedescendant",
            item.id
          );

          item.scrollIntoView({
            block: "nearest"
          });

        }

      }

      if (e.key === "Enter") {

        e.preventDefault();

        if (
          highlighted >= 0 &&
          matches[highlighted]
        ) {

          choose(matches[highlighted]);

        } else {

          validateInput();

        }

      }

    });


    return {

      setOptions(values, disabled = false) {

        options = values;
        selected = null;

        input.value = "";
        input.disabled = disabled;
        toggle.disabled = disabled;

        input.classList.remove("svp-invalid");

        close();

      }

    };

  }


  /* ==========================
     DASHBOARD LAYOUT
  ========================== */

  function buildDashboard() {

    root.innerHTML = `

      <div class="svp-heading">

        <h2>Product Dashboard</h2>

        <button
          type="button"
          class="svp-small-btn"
          id="svp-refresh"
        >
          Refresh
        </button>

      </div>


      <div id="svp-category-screen">

        <h3 class="svp-category-title">
          Select Product Category
        </h3>

        <div
          id="svp-categories"
          class="svp-categories"
        ></div>

      </div>


      <div id="svp-product-screen" hidden>

        <div class="svp-category-bar">

          <span id="svp-current-category"></span>

          <button
            type="button"
            id="svp-change-category"
            class="svp-small-btn"
          >
            Change Category
          </button>

        </div>


        <div class="svp-filters">

          <div class="svp-filter">

            <label for="svp-segment">
              Segment Criteria
            </label>

            <select id="svp-segment"></select>

          </div>


          <div class="svp-filter">

            <label for="svp-brand-input">
              Brand
            </label>

            <div id="svp-brand-mount"></div>

          </div>


          <div class="svp-filter">

            <label for="svp-model-input">
              Model
            </label>

            <div id="svp-model-mount"></div>

          </div>


          <div class="svp-filter">

            <label for="svp-variant">
              Variant
            </label>

            <select id="svp-variant" disabled>

              <option value="">
                Select variant
              </option>

            </select>

          </div>

        </div>


        <div id="svp-result"></div>

      </div>


      <div
        id="svp-status"
        class="svp-status"
        aria-live="polite"
        hidden
      ></div>

    `;


    $("svp-refresh").addEventListener(
      "click",
      () => loadCatalog(true)
    );


    $("svp-change-category").addEventListener(
      "click",
      showCategories
    );


    $("svp-segment").addEventListener(
      "change",
      () => {

        segment = $("svp-segment").value;

        brand = "";

        resetModel();

        updateBrands();

        updateModels();

        status(
          "Select or search for a model."
        );

      }
    );


    $("svp-variant").addEventListener(
      "change",
      renderSelectedVariant
    );


    brandCombo = createCombo(

      $("svp-brand-mount"),

      "svp-brand-input",

      "Search or select brand",

      selectedBrand => {

        brand = selectedBrand;

        resetModel();

        updateModels();

        status("Search or select a model.");

      },

      () => {

        brand = "";

        resetModel();

        updateModels();

      }

    );


    modelCombo = createCombo(

      $("svp-model-mount"),

      "svp-model-input",

      "Search or select model",

      selectedModel => {

        selectModel(selectedModel);

      },

      () => {

        resetModel();

      }

    );

  }


  /* ==========================
     CATEGORY SELECTION
  ========================== */

  function showCategories() {

    requestNumber++;

    category = "";
    segment = "";
    brand = "";

    resetModel();

    $("svp-category-screen").hidden = false;
    $("svp-product-screen").hidden = true;

    const target = $("svp-categories");

    target.replaceChildren();

    const categories = [

      ...new Set(

        models
          .map(m => norm(m.category))
          .filter(Boolean)

      )

    ].sort((a, b) => {

      const priority = [
        "SMART MOBILE",
        "TABLET"
      ];

      const first = priority.indexOf(a);
      const second = priority.indexOf(b);

      return (

        (first < 0 ? 99 : first) -
        (second < 0 ? 99 : second)

      ) || sortText(a, b);

    });


    categories.forEach(value => {

      const button = make(
        "button",
        "svp-category-card"
      );

      button.type = "button";

      const device = make(

        "div",

        value === "TABLET"
          ? "svp-device svp-tablet"
          : "svp-device"

      );

      button.append(

        device,

        make("strong", "", value)

      );

      button.addEventListener(
        "click",
        () => selectCategory(value)
      );

      target.append(button);

    });


    status(

      categories.length
        ? ""
        : "No products available in the database."

    );

  }


  function selectCategory(value) {

    category = value;
    segment = "";
    brand = "";

    resetModel();

    $("svp-category-screen").hidden = true;
    $("svp-product-screen").hidden = false;

    $("svp-current-category").textContent =
      category;

    const segments = [

      ...new Set(

        categoryModels()

          .flatMap(m => m.variants)

          .map(v =>
            String(v.segment || "").trim()
          )

          .filter(Boolean)

      )

    ].sort(sortText);


    fillSelect(

      $("svp-segment"),

      segments.map(s => ({
        value: s,
        label: s
      })),

      "All Segments"

    );

    updateBrands();

    updateModels();

    status("Select or search for a model.");

  }


  function categoryModels() {

    return models.filter(

      model => norm(model.category) === category

    );

  }


  function eligibleVariants(model) {

    return model.variants.filter(

      v => !segment ||
        norm(v.segment) === norm(segment)

    );

  }


  function filteredModels() {

    return categoryModels().filter(

      model => eligibleVariants(model).length > 0

    );

  }


  function updateBrands() {

    const brands = [

      ...new Set(

        filteredModels().map(m => m.brand)

      )

    ].sort(sortText);


    brandCombo.setOptions(

      brands.map(name => ({
        value: name,
        label: name
      })),

      !brands.length

    );

  }


  function updateModels() {

    const options = filteredModels()

      .filter(model =>
        !brand ||
        norm(model.brand) === norm(brand)
      )

      .map(model => ({

        value: model.id,

        label: brand
          ? model.name
          : model.brand + " " + model.name,

        search:
          model.brand + " " + model.name

      }));


    modelCombo.setOptions(

      options,

      !options.length

    );

  }


  function fillSelect(
    select,
    items,
    placeholder
  ) {

    select.replaceChildren();

    if (placeholder !== null) {

      select.append(
        new Option(placeholder, "")
      );

    }

    items.forEach(item => {

      select.append(

        new Option(
          item.label,
          item.value
        )

      );

    });

  }


  /* ==========================
     FAST CATALOG SHARING
  ========================== */

  function publishCatalogReady() {

    const catalogModels = models;

    const catalogVersion = version;

    const catalogToken = activeToken;


    const detail = {

      version: catalogVersion,

      brands: [

        ...new Set(

          catalogModels

            .map(m => norm(m.brand))

            .filter(Boolean)

        )

      ].sort()

    };


    const publish = () => {

      if (

        models !== catalogModels ||

        version !== catalogVersion ||

        activeToken !== catalogToken

      ) return;


      window.dispatchEvent(

        new CustomEvent(
          "sv:catalog-ready",
          { detail }
        )

      );

    };


    publish();


    // Supports portal-tools.js loading
    // after the initial catalog is ready.

    if (document.readyState !== "complete") {

      document.addEventListener(

        "DOMContentLoaded",

        publish,

        { once: true }

      );

    }

  }


  /* ==========================
     FAST CATALOG LOADING
  ========================== */

  async function loadCatalog(fresh = false) {

    const currentRequest = ++requestNumber;


    window.dispatchEvent(

      new Event("sv:catalog-loading")

    );


    models = [];

    bundle.clear();


    $("svp-category-screen").hidden = false;

    $("svp-product-screen").hidden = true;


    $("svp-categories").replaceChildren();

    $("svp-result").replaceChildren();

    $("svp-refresh").disabled = true;


    status(
      "Loading product catalog...",
      true
    );


    try {

      // Reuse the catalog loaded during login.
      // Only fetch again when necessary.

      const data =

        (

          !fresh &&
          window.SVAuth?.takeInitialCatalog?.()

        ) ||

        await api("getCatalog", {

          fresh: fresh ? "1" : "0"

        });


      if (currentRequest !== requestNumber) {

        return;

      }


      version = data.version || "";

      models = data.models || [];


      showCategories();


      // Shares the available brands
      // with the Scheme Letter system.

      publishCatalogReady();


    } catch (error) {

      if (currentRequest === requestNumber) {

        status(error.message);

      }

    } finally {

      const button = $("svp-refresh");

      if (button) {

        button.disabled = false;

      }

    }

  }


  function resetModel() {

    requestNumber++;

    modelId = "";

    bundle.clear();


    const variant = $("svp-variant");

    const result = $("svp-result");


    if (variant) {

      fillSelect(
        variant,
        [],
        "Select variant"
      );

      variant.disabled = true;

    }


    if (result) {

      result.replaceChildren();

    }

  }


  /* ==========================
     SELECT MODEL
  ========================== */

  async function selectModel(id) {

    resetModel();


    const model = filteredModels().find(

      item => item.id === id

    );


    if (!model) {

      status("Invalid model selection.");

      return;

    }


    modelId = model.id;


    const variants = eligibleVariants(model);


    if (!variants.length) {

      status("No matching variant.");

      return;

    }


    const select = $("svp-variant");


    fillSelect(

      select,

      variants.map(variant => ({

        value: variant.id,

        label: variant.label || variant.id

      })),

      null

    );


    // Automatically select an in-stock variant.

    const first = variants.find(

      variant => [

        "YES",
        "IN STOCK",
        "AVAILABLE"

      ].includes(norm(variant.stock))

    ) || variants[0];


    select.value = first.id;

    select.disabled = false;


    const currentRequest = ++requestNumber;


    status(

      "Loading specifications and schemes...",

      true

    );


    try {

      const data = await api("getProduct", {

        modelId: model.id,

        catalogVersion: version

      });


      if (

        currentRequest !== requestNumber ||

        modelId !== model.id

      ) return;


      bundle = new Map(

        (data.products || []).map(

          product => [

            product.variantId,

            product

          ]

        )

      );


      renderSelectedVariant();


    } catch (error) {

      if (currentRequest !== requestNumber) {

        return;

      }


      if (error.code === "CATALOG_CHANGED") {

        loadCatalog(true);

        return;

      }


      status(error.message);

    }

  }


  function renderSelectedVariant() {

    const id = $("svp-variant").value;

    const product = bundle.get(id);


    if (!product) {

      $("svp-result").replaceChildren();

      status(
        "Loading product details...",
        true
      );

      return;

    }


    status("");

    renderProduct(product, "");

  }


  /* ==========================
     PRODUCT PRICING
  ========================== */

  function priceCard(
    label,
    value,
    extraClass = ""
  ) {

    const card = make(

      "div",

      "svp-price-card " + extraClass

    );


    card.append(

      make(
        "span",
        "svp-price-label",
        label
      ),

      make(
        "strong",
        "svp-price-value",
        money(value)
      )

    );


    return card;

  }


  function renderProduct(
    product,
    selectedBank = ""
  ) {

    const target = $("svp-result");

    target.replaceChildren();


    const header = make(
      "div",
      "svp-product-header"
    );

    const info = make(
      "div",
      "svp-product-info"
    );


    info.append(

      make(

        "h2",

        "svp-model-title",

        product.brand + " " + product.model

      ),

      make(

        "div",

        "svp-variant-label",

        product.variant || ""

      )

    );


    const badges = make(
      "div",
      "svp-badges"
    );


    if (product.status) {

      badges.append(

        make(
          "span",
          "svp-badge",
          product.status
        )

      );

    }


    if (product.segment) {

      badges.append(

        make(
          "span",
          "svp-badge",
          product.segment
        )

      );

    }


    info.append(badges);

    header.append(info);


    const stock = norm(product.stock);


    if ([

      "YES",
      "IN STOCK",
      "AVAILABLE"

    ].includes(stock)) {

      header.append(

        make(
          "span",
          "svp-stock",
          "In Stock"
        )

      );

    } else if ([

      "NO",
      "OUT OF STOCK",
      "NOT AVAILABLE"

    ].includes(stock)) {

      header.append(

        make(
          "span",
          "svp-stock svp-stock-out",
          "Out of Stock"
        )

      );

    }


    target.append(header);


    const price = product.price || {};


    const priceRow = make(
      "div",
      "svp-price-grid"
    );


    /* MOP */

    if (price.mop != null) {

      priceRow.append(

        priceCard("MOP", price.mop)

      );

    }


    /* DP */

    if (

      price.dp !== undefined &&

      price.dp !== null

    ) {

      priceRow.append(

        priceCard("DP", price.dp)

      );

    }


    /* NLC */

    // NLC is never calculated from DP or MOP.
    // It must be supplied by the authorized backend.

    if (

      Object.prototype.hasOwnProperty.call(
        price,
        "nlc"
      ) &&

      price.nlc !== null &&

      price.nlc !== ""

    ) {

      priceRow.append(

        priceCard(

          "NLC",

          Math.ceil(Number(price.nlc)),

          "svp-nlc"

        )

      );

    }


    if (priceRow.children.length) {

      target.append(priceRow);

    }


    /* ==========================
       BANK SELECTION
    ========================== */

    if (product.banks?.length) {

      const bankRow = make(
        "div",
        "svp-bank-row"
      );


      const bankLabel = make(

        "label",

        "",

        "Select bank for cashback"

      );


      bankLabel.htmlFor = "svp-bank";


      const bankSelect = make(
        "select",
        "svp-bank-select"
      );


      bankSelect.id = "svp-bank";


      fillSelect(

        bankSelect,

        product.banks.map(bank => ({

          value: bank,

          label: bank

        })),

        "Select bank"

      );


      bankSelect.value = selectedBank;


      bankSelect.addEventListener(

        "change",

        () => {

          renderProduct(

            product,

            bankSelect.value

          );


          $("svp-bank")?.focus();

        }

      );


      bankRow.append(
        bankLabel,
        bankSelect
      );


      target.append(bankRow);

    }


    /* ==========================
       ACTIVE SCHEMES
    ========================== */

    const schemes = product.schemes || [];


    let totalDiscount = 0;


    if (schemes.length) {

      target.append(

        make(

          "h3",

          "svp-section-title",

          "Available Schemes"

        )

      );


      const grid = make(
        "div",
        "svp-scheme-grid"
      );


      schemes.forEach(scheme => {

        const bankMatches =

          norm(scheme.bank) === "ANY" ||

          (

            selectedBank &&

            norm(selectedBank) === norm(scheme.bank)

          );


        const applied =

          scheme.deductible === true &&

          Boolean(bankMatches) &&

          scheme.benefit != null;


        if (applied) {

          totalDiscount += Number(scheme.benefit);

        }


        const card = make(
          "div",
          "svp-scheme-card"
        );


        card.append(

          make(

            "div",

            "svp-scheme-name",

            scheme.name || scheme.type

          ),

          make(

            "strong",

            "svp-scheme-value",

            scheme.benefit !== null

              ? money(scheme.benefit)

              : scheme.amountType === "PERCENT"

                ? scheme.amount + "%"

                : "—"

          )

        );


        const start = formatDate(scheme.startDate);

        const end = formatDate(scheme.endDate);


        if (start && end) {

          card.append(

            make(

              "div",

              "svp-scheme-date",

              start + " to " + end

            )

          );

        }


        if (

          scheme.bank &&

          norm(scheme.bank) !== "ANY"

        ) {

          card.append(

            make(

              "div",

              "svp-scheme-detail",

              scheme.bank

            )

          );

        }


        card.append(

          make(

            "div",

            applied

              ? "svp-scheme-applied"

              : "svp-scheme-detail",

            applied

              ? "Included in Net Price"

              : scheme.deductible &&
                scheme.bank &&
                norm(scheme.bank) !== "ANY"

                ? "Select eligible bank"

                : "Subject to offer terms"

          )

        );


        if (scheme.eligibility) {

          card.append(

            make(

              "div",

              "svp-scheme-detail",

              scheme.eligibility

            )

          );

        }


        if (scheme.terms) {

          card.append(

            make(

              "div",

              "svp-scheme-detail",

              scheme.terms

            )

          );

        }


        grid.append(card);

      });


      target.append(grid);

    }


    totalDiscount = round(totalDiscount);


    /* ==========================
       NET PRICE
    ========================== */

    if (

      price.mop !== null &&

      price.mop !== undefined

    ) {

      if (totalDiscount <= Number(price.mop)) {

        const net = make(
          "div",
          "svp-net-card"
        );


        const description = make(

          "div",

          "svp-net-description"

        );


        description.append(

          make(

            "span",

            "svp-net-label",

            "Net Price"

          ),

          make(

            "small",

            "",

            "Combined benefits: " +
            money(totalDiscount)

          )

        );


        net.append(

          description,

          make(

            "strong",

            "svp-net-value",

            money(

              round(

                Number(price.mop) - totalDiscount

              )

            )

          )

        );


        target.append(net);


      } else {

        target.append(

          make(

            "div",

            "svp-warning",

            "Combined benefits exceed MOP. " +

            "Please contact the administrator."

          )

        );

      }

    }


    /* ==========================
       FINANCE PLANS
    ========================== */

    if (product.finance?.length) {

      target.append(

        make(

          "h3",

          "svp-section-title",

          "Finance Plans"

        )

      );


      const grid = make(
        "div",
        "svp-finance-grid"
      );


      product.finance.forEach(plan => {

        const card = make(

          "div",

          "svp-finance-card"

        );


        card.append(

          make(

            "strong",

            "",

            plan.company +

            (plan.plan ? " — " + plan.plan : "")

          )

        );


        [

          ["Tenure", plan.tenure],

          ["Down Payment", plan.downPayment],

          ["EMI", plan.emi],

          ["Interest Type", plan.interestType],

          ["Processing Fee", plan.processingFee],

          ["Terms", plan.terms]

        ].forEach(([label, value]) => {

          if (

            value !== "" &&

            value !== null &&

            value !== undefined

          ) {

            card.append(

              make(

                "div",

                "svp-finance-detail",

                label + ": " + value

              )

            );

          }

        });


        grid.append(card);

      });


      target.append(grid);

    }


    /* ==========================
       SPECIFICATIONS
    ========================== */

    const specs = Object.entries(

      product.specifications || {}

    );


    if (

      specs.length ||

      product.ram ||

      product.rom

    ) {

      target.append(

        make(

          "h3",

          "svp-section-title",

          "Specifications"

        )

      );


      const grid = make(

        "div",

        "svp-spec-grid"

      );


      const specifications = [

        ["RAM", product.ram],

        ["ROM", product.rom],

        ...specs

      ];


      specifications.forEach(([label, value]) => {

        if (

          value === "" ||

          value === null ||

          value === undefined

        ) return;


        const card = make(

          "div",

          "svp-spec-card"

        );


        card.append(

          make(

            "span",

            "",

            label.replace(/_/g, " ")

          ),

          make(

            "strong",

            "",

            value

          )

        );


        grid.append(card);

      });


      target.append(grid);

    }

  }


  /* ==========================
     EXISTING DASHBOARD MOUNT
  ========================== */

  function mountDashboard() {

    root = make(
      "section",
      "svp-root"
    );


    root.id = "svp-root";

    root.hidden = true;


    const admin = $("sv-admin-section");


    const possibleHosts = [

      "sv-products",

      "sv-product-section",

      "sv-products-section",

      "sv-product-panel",

      "sv-product-dashboard",

      "sv-product-container",

      "sv-product-area",

      "sv-product-content",

      "sv-products-panel",

      "sv-catalog"

    ];


    let host = possibleHosts

      .map(id => $(id))

      .find(element =>

        element &&

        dashboard.contains(element) &&

        (!admin || !element.contains(admin)) &&

        !element.contains($("sv-role"))

      );


    if (!host) {

      const heading = [

        ...dashboard.querySelectorAll(
          "h1,h2,h3,h4"
        )

      ].find(element =>

        element.textContent.trim() ===
        "Product Dashboard"

      );


      const section = heading?.closest("section");


      if (

        section &&

        section !== dashboard &&

        (!admin || !section.contains(admin))

      ) {

        host = section;

      }

    }


    if (host) {

      host.replaceChildren(root);

    } else if (

      admin && dashboard.contains(admin)

    ) {

      const side = admin.closest("aside") || admin;


      side.parentNode.insertBefore(

        root,

        side

      );

    } else {

      dashboard.append(root);

    }

  }


  /* ==========================
     SESSION INTEGRATION
  ========================== */

  function clearDashboard() {

    requestNumber++;


    window.dispatchEvent(

      new Event("sv:catalog-loading")

    );


    models = [];

    version = "";

    category = "";

    segment = "";

    brand = "";

    modelId = "";


    bundle.clear();


    if (root) {

      root.replaceChildren();

      root.hidden = true;

    }

  }


  function checkDashboardState() {

    if (!dashboard) return;


    const token =

      sessionStorage.getItem(TOKEN_KEY) || "";


    const role = norm(

      $("sv-role")?.textContent || ""

    );


    const visible =

      !dashboard.hidden &&

      !dashboard.closest("[hidden]") &&

      getComputedStyle(dashboard).display !== "none";


    if (!token || !visible) {

      if (activeToken) {

        clearDashboard();

        activeToken = "";

        activeRole = "";

      }

      return;

    }


    if (

      token === activeToken &&

      role === activeRole

    ) return;


    clearDashboard();


    activeToken = token;

    activeRole = role;


    root.hidden = false;


    buildDashboard();


    loadCatalog();

  }


  /* ==========================
     INITIALIZATION
  ========================== */

  function init() {

    dashboard = $("sv-dashboard");


    if (!dashboard) return;


    mountDashboard();


    const observer = new MutationObserver(

      checkDashboardState

    );


    observer.observe(dashboard, {

      attributes: true,

      attributeFilter: [

        "hidden",

        "style",

        "class"

      ]

    });


    const roleElement = $("sv-role");


    if (roleElement) {

      observer.observe(roleElement, {

        childList: true,

        subtree: true,

        characterData: true

      });

    }


    setInterval(

      checkDashboardState,

      1000

    );


    window.addEventListener(

      "storage",

      checkDashboardState

    );


    window.addEventListener(

      "pagehide",

      () => {

        clearDashboard();

        activeToken = "";

        activeRole = "";

      }

    );


    window.addEventListener(

      "pageshow",

      checkDashboardState

    );


    checkDashboardState();

  }


  if (document.readyState === "loading") {

    document.addEventListener(

      "DOMContentLoaded",

      init,

      { once: true }

    );

  } else {

    init();

  }

})();
