(function () {

    "use strict";

    const API_URL =
        "https://script.google.com/macros/s/AKfycbxsC6I9sLmzg_bzkm4Lbk1zK9hCLcQzjQa98ANfdK8HffPEPHhROz9oUfc96fBlOXNn1Q/exec";

    const TOKEN_KEY = "sivmor_session_token";

    const $ = id => document.getElementById(id);

    let catalog = [];

    let started = false;

    let requestNumber = 0;

    let currentRole = "";


    // =================================
    // API CONNECTION
    // =================================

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

            throw new Error(
                "Unable to connect to server."
            );

        }

        const result = await response.json();

        if (!result.success) {

            throw new Error(

                result.message ||

                result.code ||

                "Unable to load data."

            );

        }

        return result;

    }


    // =================================
    // HELPERS
    // =================================

    function element(tag, value, className) {

        const node = document.createElement(tag);

        if (value !== undefined) {

            node.textContent = value;

        }

        if (className) {

            node.className = className;

        }

        return node;

    }


    function currency(value) {

        return "₹" + Number(value).toLocaleString(

            "en-IN",

            {

                minimumFractionDigits: 0,

                maximumFractionDigits: 2

            }

        );

    }


    function showStatus(text, error = false) {

        const status = $("sv-product-status");

        status.textContent = text;

        status.className = error

            ? "sv-product-error"

            : "sv-product-status";

    }


    function fillSelect(select, items, placeholder) {

        select.replaceChildren();

        const initial = new Option(

            placeholder,

            ""

        );

        select.add(initial);

        items.forEach(item => {

            select.add(new Option(

                item.label,

                item.value

            ));

        });

    }


    // =================================
    // DASHBOARD STRUCTURE
    // =================================

    function buildInterface() {

        $("sv-products").innerHTML = `

            <section class="sv-product-panel">

                <div class="sv-product-heading">

                    <h2>Product Dashboard</h2>

                    <button
                        id="sv-refresh-products"
                        type="button"
                        class="sv-refresh-products"
                    >
                        Refresh
                    </button>

                </div>

                <div class="sv-product-filters">

                    <div>
                        <label for="sv-brand">Brand</label>
                        <select id="sv-brand"></select>
                    </div>

                    <div>
                        <label for="sv-model">Model</label>
                        <select id="sv-model"></select>
                    </div>

                    <div>
                        <label for="sv-variant">Variant</label>
                        <select id="sv-variant"></select>
                    </div>

                </div>

                <div
                    id="sv-product-status"
                    role="status"
                ></div>

                <div id="sv-product-result"></div>

            </section>

        `;

        $("sv-brand").addEventListener(

            "change",

            brandChanged

        );

        $("sv-model").addEventListener(

            "change",

            modelChanged

        );

        $("sv-variant").addEventListener(

            "change",

            () => loadProduct("")

        );

        $("sv-refresh-products").addEventListener(

            "click",

            loadCatalog

        );

    }


    // =================================
    // LOAD AVAILABLE MODELS
    // =================================

    async function loadCatalog() {

        const request = ++requestNumber;

        const oldBrand = $("sv-brand").value;

        const oldModel = $("sv-model").value;

        const oldVariant = $("sv-variant").value;

        $("sv-product-result").replaceChildren();

        $("sv-refresh-products").disabled = true;

        showStatus("Loading product database...");

        try {

            const result = await api("getCatalog");

            if (request !== requestNumber) return;

            catalog = result.models || [];

            const brands = [...new Set(

                catalog.map(item => item.brand)

            )].sort();

            fillSelect(

                $("sv-brand"),

                brands.map(brand => ({

                    label: brand,

                    value: brand

                })),

                "Select Brand"

            );

            $("sv-brand").value = oldBrand;

            brandChanged();

            $("sv-model").value = oldModel;

            modelChanged();

            $("sv-variant").value = oldVariant;

            if ($("sv-variant").value) {

                await loadProduct("");

            } else {

                showStatus(

                    catalog.length

                        ? "Select a model to view details."

                        : "No product data published."

                );

            }

        } catch (error) {

            if (request === requestNumber) {

                showStatus(error.message, true);

            }

        } finally {

            $("sv-refresh-products").disabled = false;

        }

    }


    // =================================
    // BRAND FILTER
    // =================================

    function brandChanged() {

        requestNumber++;

        const brand = $("sv-brand").value;

        const models = catalog.filter(

            model => model.brand === brand

        );

        fillSelect(

            $("sv-model"),

            models.map(model => ({

                label: model.name,

                value: model.id

            })),

            "Select Model"

        );

        fillSelect(

            $("sv-variant"),

            [],

            "Select Variant"

        );

        $("sv-product-result").replaceChildren();

        showStatus(

            brand ? "Select Model." : "Select Brand."

        );

    }


    // =================================
    // MODEL FILTER
    // =================================

    function modelChanged() {

        requestNumber++;

        const model = catalog.find(

            item => item.id === $("sv-model").value

        );

        fillSelect(

            $("sv-variant"),

            model

                ? model.variants.map(variant => ({

                    label: variant.label,

                    value: variant.id

                }))

                : [],

            "Select Variant"

        );

        $("sv-product-result").replaceChildren();

        showStatus("Select Variant.");

        if (model && model.variants.length === 1) {

            $("sv-variant").value =

                model.variants[0].id;

            loadProduct("");

        }

    }


    // =================================
    // FETCH LIVE PRODUCT
    // =================================

    async function loadProduct(bank = "") {

        const variantId = $("sv-variant").value;

        const request = ++requestNumber;

        $("sv-product-result").replaceChildren();

        if (!variantId) {

            showStatus("Select Variant.");

            return;

        }

        showStatus("Loading product information...");

        try {

            const result = await api(

                "getProduct",

                { variantId, bank }

            );

            if (request !== requestNumber) return;

            if ($("sv-dashboard").hidden) return;

            renderProduct(result.product);

            showStatus("");

        } catch (error) {

            if (request !== requestNumber) return;

            $("sv-product-result").replaceChildren();

            showStatus(error.message, true);

        }

    }


    // =================================
    // PRICE CARD
    // =================================

    function priceCard(label, amount) {

        const card = element(

            "div",

            undefined,

            "sv-price-card"

        );

        card.append(

            element("span", label),

            element("strong", currency(amount))

        );

        return card;

    }


    // =================================
    // DISPLAY PRODUCT
    // =================================

    function renderProduct(product) {

        const root = $("sv-product-result");

        root.replaceChildren();


        const heading = element(

            "div",

            undefined,

            "sv-product-title"

        );

        const info = element("div");

        info.append(

            element(

                "h2",

                product.brand + " " + product.model

            ),

            element(

                "p",

                product.variant ||

                [product.ram, product.rom]

                    .filter(Boolean)

                    .join(" / ")

            )

        );

        heading.appendChild(info);

        const stock = element(

            "span",

            product.stock === "YES"

                ? "In Stock"

                : "Out of Stock",

            product.stock === "YES"

                ? "sv-in-stock"

                : "sv-out-stock"

        );

        heading.appendChild(stock);

        root.appendChild(heading);


        if (product.status) {

            root.appendChild(

                element(

                    "span",

                    product.status,

                    "sv-model-status"

                )

            );

        }


        // =============================
        // PRICE CARDS
        // =============================

        const prices = element(

            "div",

            undefined,

            "sv-pricing-grid"

        );

        prices.appendChild(

            priceCard("MOP", product.price.mop)

        );

        if (

            Object.prototype.hasOwnProperty.call(

                product.price,

                "dp"

            )

        ) {

            prices.appendChild(

                priceCard("DP", product.price.dp)

            );

        }


        // NLC card can only be created if
        // authorized backend supplies NLC.

        if (

            Object.prototype.hasOwnProperty.call(

                product.price,

                "nlc"

            )

        ) {

            prices.appendChild(

                priceCard("NLC", product.price.nlc)

            );

        }

        root.appendChild(prices);


        // =============================
        // BANK SELECTOR
        // =============================

        if (product.banks.length) {

            const bankBox = element(

                "div",

                undefined,

                "sv-detail-section"

            );

            bankBox.appendChild(

                element("h3", "Bank Cashback")

            );

            const selector = element("select");

            selector.setAttribute(

                "aria-label",

                "Select bank"

            );

            fillSelect(

                selector,

                product.banks.map(bank => ({

                    label: bank,

                    value: bank

                })),

                "Select Bank"

            );

            selector.value = product.selectedBank;

            selector.addEventListener(

                "change",

                () => loadProduct(selector.value)

            );

            bankBox.appendChild(selector);

            root.appendChild(bankBox);

        }


        // =============================
        // SCHEME CARDS
        // =============================

        if (product.schemes.length) {

            const section = element(

                "section",

                undefined,

                "sv-detail-section"

            );

            section.appendChild(

                element("h3", "Available Schemes")

            );

            const grid = element(

                "div",

                undefined,

                "sv-scheme-grid"

            );

            product.schemes.forEach(scheme => {

                const card = element(

                    "div",

                    undefined,

                    "sv-scheme-card"

                );

                card.append(

                    element("span", scheme.name),

                    element(

                        "strong",

                        currency(scheme.benefit)

                    )

                );

                if (scheme.amountType === "PERCENT") {

                    card.appendChild(

                        element(

                            "small",

                            scheme.amount + "% of MOP"

                        )

                    );

                }

                if (scheme.bank !== "ANY") {

                    card.appendChild(

                        element("small", scheme.bank)

                    );

                }

                if (scheme.startDate && scheme.endDate) {

                    card.appendChild(

                        element(

                            "small",

                            scheme.startDate +

                            " to " +

                            scheme.endDate

                        )

                    );

                }

                if (scheme.eligibility) {

                    card.appendChild(

                        element(

                            "small",

                            scheme.eligibility

                        )

                    );

                }

                if (scheme.terms) {

                    card.appendChild(

                        element("small", scheme.terms)

                    );

                }

                card.appendChild(

                    element(

                        "small",

                        scheme.applied

                            ? "Included in Net Price"

                            : "Not included in Net Price",

                        scheme.applied

                            ? "sv-applied"

                            : "sv-not-applied"

                    )

                );

                grid.appendChild(card);

            });

            section.appendChild(grid);

            root.appendChild(section);

        }


        // =============================
        // NET PRICE
        // =============================

        const net = element(

            "div",

            undefined,

            "sv-net-price"

        );

        net.appendChild(

            element("span", "Net Price")

        );

        if (product.price.netPrice === null) {

            net.appendChild(

                element(

                    "strong",

                    "Check scheme data"

                )

            );

        } else {

            net.append(

                element(

                    "strong",

                    currency(product.price.netPrice)

                ),

                element(

                    "small",

                    "Combined benefits: " +

                    currency(product.price.totalDiscount)

                )

            );

        }

        root.appendChild(net);


        // =============================
        // FINANCE PLANS
        // =============================

        if (product.finance.length) {

            const section = element(

                "section",

                undefined,

                "sv-detail-section"

            );

            section.appendChild(

                element("h3", "Finance Offers")

            );

            product.finance.forEach(plan => {

                const card = element(

                    "div",

                    undefined,

                    "sv-finance-card"

                );

                card.append(

                    element("strong", plan.company),

                    element("p", plan.plan || "")

                );

                if (plan.tenure !== "") {

                    card.appendChild(

                        element(

                            "small",

                            "Tenure: " +

                            plan.tenure + " months"

                        )

                    );

                }

                if (plan.downPayment !== "") {

                    card.appendChild(

                        element(

                            "small",

                            "Down payment: " +

                            currency(plan.downPayment)

                        )

                    );

                }

                if (plan.emi !== "") {

                    card.appendChild(

                        element(

                            "small",

                            "EMI: " + currency(plan.emi)

                        )

                    );

                }

                if (plan.terms) {

                    card.appendChild(

                        element("small", plan.terms)

                    );

                }

                section.appendChild(card);

            });

            root.appendChild(section);

        }


        // =============================
        // SPECIFICATIONS
        // =============================

        if (product.specifications.length) {

            const section = element(

                "section",

                undefined,

                "sv-detail-section"

            );

            section.appendChild(

                element("h3", "Product Specifications")

            );

            const grid = element(

                "div",

                undefined,

                "sv-spec-grid"

            );

            product.specifications.forEach(spec => {

                const card = element(

                    "div",

                    undefined,

                    "sv-spec-card"

                );

                card.append(

                    element("span", spec.label),

                    element("strong", String(spec.value))

                );

                grid.appendChild(card);

            });

            section.appendChild(grid);

            root.appendChild(section);

        }

    }


    // =================================
    // INITIALIZE AFTER LOGIN
    // =================================

    function initialize() {

        const dashboard = $("sv-dashboard");

        if (!dashboard) return;

        function verifyView() {

            if (dashboard.hidden) {

                requestNumber++;

                if (started) {

                    $("sv-product-result")

                        .replaceChildren();

                }

                started = false;

                return;

            }

            const role = $("sv-role").textContent;

            if (!started) {

                started = true;

                currentRole = role;

                buildInterface();

                loadCatalog();

            } else if (currentRole !== role) {

                currentRole = role;

                $("sv-product-result")

                    .replaceChildren();

                loadCatalog();

            }

        }

        new MutationObserver(verifyView).observe(

            dashboard,

            {

                attributes: true,

                attributeFilter: ["hidden"]

            }

        );

        new MutationObserver(verifyView).observe(

            $("sv-role"),

            {

                childList: true,

                characterData: true,

                subtree: true

            }

        );

        verifyView();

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
