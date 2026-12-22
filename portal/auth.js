(function () {

  "use strict";


  /* ===================================
     CONFIGURATION
  =================================== */

  const API_URL =
    "https://script.google.com/macros/s/AKfycbxsC6I9sLmzg_bzkm4Lbk1zK9hCLcQzjQa98ANfdK8HffPEPHhROz9oUfc96fBlOXNn1Q/exec";

  const TOKEN_KEY =
    "sivmor_session_token";

  const EXPIRY_KEY =
    "sivmor_session_expiry";

  const BOOT_KEY =
    "sivmor_initial_dashboard_v3";

  const BOOT_TTL = 20000;

  const VERIFY_INTERVAL = 30000;

  const SCRIPT_URL =
    document.currentScript.src;

  const DASHBOARD_URL = new URL(
    "dashboard.html",
    SCRIPT_URL
  ).href;

  const HOME_URL = new URL(
    "../",
    SCRIPT_URL
  ).href;


  let logoutTimer = null;

  let loggingOut = false;

  let dashboardStarted = false;

  let verificationBusy = false;

  let lastVerifiedAt = 0;

  let initialCatalog = null;

  let initialCatalogToken = "";


  const $ = id =>
    document.getElementById(id);


  const ROLE_NAMES = {

    ADMIN: "Admin",

    FRANCHISE: "Franchise",

    OWN: "Own"

  };


  /* ===================================
     API CONNECTION
  =================================== */

  async function api(data, timeoutMs = 15000) {

    if (!API_URL.startsWith(
      "https://script.google.com/"
    )) {

      throw new Error(
        "Apps Script URL is not configured."
      );

    }


    const controller =
      new AbortController();


    const timeout = setTimeout(

      () => controller.abort(),

      timeoutMs

    );


    try {

      const response = await fetch(API_URL, {

        method: "POST",

        body: new URLSearchParams(data),

        redirect: "follow",

        credentials: "omit",

        signal: controller.signal

      });


      if (!response.ok) {

        throw new Error(
          "Could not connect to server."
        );

      }


      return await response.json();

    } catch (error) {

      if (error.name === "AbortError") {

        throw new Error(
          "Server is taking longer than expected. Please try again."
        );

      }

      throw error;

    } finally {

      clearTimeout(timeout);

    }

  }


  /* ===================================
     SESSION STORAGE
  =================================== */

  function getToken() {

    return sessionStorage.getItem(
      TOKEN_KEY
    );

  }


  function getExpiry() {

    return Number(

      sessionStorage.getItem(
        EXPIRY_KEY
      )

    );

  }


  function validStoredSession() {

    const token = getToken();

    const expiry = getExpiry();


    return Boolean(

      token &&

      /^[a-f0-9]{64}$/i.test(token) &&

      Number.isFinite(expiry) &&

      expiry > Date.now()

    );

  }


  function validProfile(user) {

    return Boolean(

      user &&

      Object.prototype.hasOwnProperty.call(

        ROLE_NAMES,

        user.role

      ) &&

      typeof user.maskedId === "string"

    );

  }


  /* ===================================
     SAFE CATALOG DATA

     Store only names, categories,
     variants, status and stock.
     No NLC or password is stored.
  =================================== */

  function sanitizeCatalog(catalog) {

    if (

      !catalog ||

      catalog.success !== true ||

      !Array.isArray(catalog.models)

    ) {

      return null;

    }


    return {

      success: true,

      version: String(
        catalog.version || ""
      ),

      models: catalog.models.map(model => ({

        id: String(
          model.id || ""
        ),

        brand: String(
          model.brand || ""
        ),

        name: String(
          model.name || ""
        ),

        category: String(
          model.category || ""
        ),

        variants: Array.isArray(model.variants)

          ? model.variants.map(variant => ({

              id: String(
                variant.id || ""
              ),

              label: String(
                variant.label || ""
              ),

              segment: String(
                variant.segment || ""
              ),

              stock: String(
                variant.stock || ""
              ),

              status: String(
                variant.status || ""
              )

            }))

          : []

      }))

    };

  }


  function saveSession(data) {

    if (

      !data ||

      !/^[a-f0-9]{64}$/i.test(
        data.token || ""
      ) ||

      !Number.isFinite(
        Number(data.expiresAt)
      ) ||

      Number(data.expiresAt) <= Date.now() ||

      !validProfile(data.user)

    ) {

      throw new Error(
        "Invalid server session."
      );

    }


    sessionStorage.setItem(

      TOKEN_KEY,

      data.token

    );


    sessionStorage.setItem(

      EXPIRY_KEY,

      String(data.expiresAt)

    );


    // One-time login response.
    // Used immediately on entering dashboard.

    try {

      sessionStorage.setItem(

        BOOT_KEY,

        JSON.stringify({

          token: data.token,

          expiresAt: Number(
            data.expiresAt
          ),

          receivedAt: Date.now(),

          user: {

            maskedId:
              data.user.maskedId,

            role:
              data.user.role,

            storeName:
              data.user.storeName || "",

            manager:
              data.user.manager || ""

          },

          catalog:
            sanitizeCatalog(data.catalog)

        })

      );

    } catch (error) {

      // If storage is full, dashboard
      // will securely fetch bootstrap again.

      sessionStorage.removeItem(
        BOOT_KEY
      );

    }

  }


  function clearSession() {

    sessionStorage.removeItem(
      TOKEN_KEY
    );

    sessionStorage.removeItem(
      EXPIRY_KEY
    );

    sessionStorage.removeItem(
      BOOT_KEY
    );


    initialCatalog = null;

    initialCatalogToken = "";

    dashboardStarted = false;

    lastVerifiedAt = 0;


    clearTimeout(logoutTimer);

  }


  /* ===================================
     CONSUME INITIAL LOGIN RESPONSE

     One-time use.
     Expires after 20 seconds.
  =================================== */

  function consumeLoginBootstrap() {

    const raw = sessionStorage.getItem(
      BOOT_KEY
    );


    // Prevent repeated use after navigation.

    sessionStorage.removeItem(
      BOOT_KEY
    );


    if (!raw) return null;


    try {

      const data = JSON.parse(raw);

      const age =
        Date.now() - Number(data.receivedAt);


      if (

        !validStoredSession() ||

        data.token !== getToken() ||

        Number(data.expiresAt) !== getExpiry() ||

        !Number.isFinite(age) ||

        age < 0 ||

        age > BOOT_TTL ||

        !validProfile(data.user)

      ) {

        return null;

      }


      return {

        success: true,

        expiresAt: data.expiresAt,

        user: data.user,

        catalog:
          sanitizeCatalog(data.catalog)

      };

    } catch (error) {

      return null;

    }

  }


  /* ===================================
     SHARE INITIAL CATALOG WITH products.js
  =================================== */

  function setInitialCatalog(catalog) {

    initialCatalog =
      sanitizeCatalog(catalog);

    initialCatalogToken =
      getToken() || "";

  }


  window.SVAuth = Object.freeze({

    takeInitialCatalog() {

      if (

        !validStoredSession() ||

        initialCatalogToken !== getToken()

      ) {

        initialCatalog = null;

        initialCatalogToken = "";

        return null;

      }


      const catalog = initialCatalog;


      // One-time consumption only.

      initialCatalog = null;

      initialCatalogToken = "";


      return catalog;

    }

  });


  /* ===================================
     AUTO LOGOUT
  =================================== */

  function startAutoLogout(expiresAt) {

    clearTimeout(logoutTimer);


    const remaining =

      Number(expiresAt) - Date.now();


    if (

      !Number.isFinite(remaining) ||

      remaining <= 0

    ) {

      logout();

      return;

    }


    logoutTimer = setTimeout(

      logout,

      remaining

    );

  }


  async function logout() {

    if (loggingOut) return;


    loggingOut = true;

    const token = getToken();


    clearSession();


    const dashboard = $("sv-dashboard");

    const loading = $("sv-loading");


    if (dashboard) {

      dashboard.hidden = true;

    }


    if (loading) {

      loading.hidden = false;

      loading.textContent =
        "Signing out...";

    }


    try {

      if (token) {

        await api({

          action: "logout",

          token: token

        });

      }

    } catch (error) {

      // Local session is already cleared.
      // Server session has a fixed expiry.

    } finally {

      window.location.replace(
        HOME_URL
      );

    }

  }


  function expireSession() {

    clearSession();

    window.location.replace(
      HOME_URL
    );

  }


  /* ===================================
     HOME PAGE LOGIN
  =================================== */

  function createLogin() {

    if (

      getToken() &&

      !validStoredSession()

    ) {

      clearSession();

    }


    const loginButton =

      document.createElement("button");


    loginButton.id =
      "sv-login-trigger";

    loginButton.className =
      "sv-login-trigger";

    loginButton.textContent =
      validStoredSession()

        ? "My Account"

        : "Login";

    loginButton.type =
      "button";


    document.body.appendChild(
      loginButton
    );


    const modal =
      document.createElement("dialog");

    modal.className =
      "sv-login-modal";


    modal.innerHTML = `

      <div class="sv-login-box">

        <button
          type="button"
          class="sv-close-login"
          aria-label="Close login"
        >×</button>

        <div class="sv-login-brand">
          SiVMOR
        </div>

        <div class="sv-login-subtitle">
          GADGETS
        </div>

        <h2>Welcome Back</h2>

        <form id="sv-login-form">

          <label for="sv-user-id">
            User ID
          </label>

          <input
            id="sv-user-id"
            type="text"
            placeholder="Enter User ID"
            autocomplete="username"
            required
          >

          <label for="sv-password">
            Password
          </label>

          <input
            id="sv-password"
            type="password"
            placeholder="Enter Password"
            autocomplete="current-password"
            required
          >

          <div
            id="sv-login-message"
            role="status"
            aria-live="polite"
          ></div>

          <button
            id="sv-submit-login"
            type="submit"
            class="sv-submit-login"
          >
            Login
          </button>

        </form>

      </div>

    `;


    document.body.appendChild(modal);


    const form =
      modal.querySelector("#sv-login-form");

    const idInput =
      modal.querySelector("#sv-user-id");

    const passwordInput =
      modal.querySelector("#sv-password");

    const message =
      modal.querySelector("#sv-login-message");

    const submit =
      modal.querySelector("#sv-submit-login");


    let submitting = false;


    loginButton.addEventListener(

      "click",

      function () {

        // No extra session API request
        // before opening dashboard.

        if (validStoredSession()) {

          window.location.href =
            DASHBOARD_URL;

          return;

        }


        clearSession();

        loginButton.textContent = "Login";

        message.textContent = "";

        message.className = "";


        modal.showModal();

      }

    );


    modal.querySelector(

      ".sv-close-login"

    ).addEventListener("click", () => {

      if (!submitting) {

        modal.close();

      }

    });


    modal.addEventListener(
      "cancel",
      event => {

        if (submitting) {

          event.preventDefault();

        }

      }
    );


    modal.addEventListener(
      "close",
      () => {

        passwordInput.value = "";

        passwordInput.type = "password";

        passwordInput.dispatchEvent(
          new Event("input", {bubbles: true})
        );

        const eye =
          modal.querySelector(".svx-eye");

        if (eye) {

          eye.classList.remove(
            "svx-eye-visible"
          );

          eye.setAttribute(
            "aria-label", "Show password"
          );

          eye.setAttribute(
            "aria-pressed", "false"
          );

        }

      }
    );


    form.addEventListener(

      "submit",

      async function (event) {

        event.preventDefault();


        if (submitting) return;


        const id = idInput.value.trim();

        const password = passwordInput.value;


        if (!id || !password) {

          message.textContent =
            "Enter user ID and password.";

          message.className =
            "sv-error";

          return;

        }


        submitting = true;

        submit.disabled = true;

        submit.textContent =
          "Signing in...";

        message.textContent = "";

        message.className = "";


        try {

          // One combined login request.

          const result = await api({

            action: "login",

            id: id,

            password: password,

            includeCatalog: "1"

          }, 35000);


          if (!result.success) {

            message.textContent =
              result.message ||
              "Wrong credentials.";

            message.className =
              "sv-error";

            return;

          }


          saveSession(result);


          submit.textContent =
            "Opening dashboard...";


          window.location.href =
            DASHBOARD_URL;


        } catch (error) {

          message.textContent =
            error.message ||
            "Unable to connect. Try again.";

          message.className =
            "sv-error";


        } finally {

          passwordInput.value = "";

          passwordInput.type = "password";

          submitting = false;

          submit.disabled = false;

          submit.textContent = "Login";

          passwordInput.dispatchEvent(
            new Event("input", {
              bubbles: true
            })
          );

        }

      }

    );


    if (validStoredSession()) {

      startAutoLogout(
        getExpiry()
      );

    }

  }


  /* ===================================
     DASHBOARD DISPLAY
  =================================== */

  function setText(id, value) {

    const element = $(id);

    const next = String(value || "");


    // Avoid unnecessary DOM changes.

    if (

      element &&

      element.textContent !== next

    ) {

      element.textContent = next;

    }

  }


  function applyDashboard(result) {

    if (

      !validProfile(result.user) ||

      !Number.isFinite(
        Number(result.expiresAt)
      ) ||

      Number(result.expiresAt) <= Date.now()

    ) {

      expireSession();

      return false;

    }


    const user = result.user;


    sessionStorage.setItem(

      EXPIRY_KEY,

      String(result.expiresAt)

    );


    setText(

      "sv-role",

      ROLE_NAMES[user.role]

    );


    setText(

      "sv-user",

      user.maskedId

    );


    setText(

      "sv-store",

      user.storeName || "Head Office"

    );


    setText(

      "sv-manager",

      user.manager || "—"

    );


    const admin =
      $("sv-admin-section");


    if (admin) {

      admin.hidden =
        user.role !== "ADMIN";

    }


    dashboardStarted = true;


    const dashboard =
      $("sv-dashboard");

    const loading =
      $("sv-loading");


    if (dashboard) {

      dashboard.hidden = false;

    }


    if (loading) {

      loading.hidden = true;

    }


    startAutoLogout(
      result.expiresAt
    );


    return true;

  }


  /* ===================================
     INITIAL DASHBOARD LOAD
  =================================== */

  async function loadDashboard() {

    if (verificationBusy) return;


    if (!validStoredSession()) {

      expireSession();

      return;

    }


    verificationBusy = true;


    const activeToken =
      getToken();


    try {

      // First login: reuse the verified
      // response returned by login API.

      const saved =
        consumeLoginBootstrap();


      if (saved) {

        setInitialCatalog(
          saved.catalog
        );

        lastVerifiedAt =
          Date.now();


        applyDashboard(saved);


        return;

      }


      // Manual refresh or direct dashboard link:
      // one combined session + catalog request.

      const result = await api({

        action: "bootstrap",

        token: activeToken

      }, 35000);


      if (getToken() !== activeToken) {

        return;

      }


      if (!result.success) {

        if (
          result.code === "SESSION_EXPIRED"
        ) {

          expireSession();

          return;

        }

        throw new Error(
          result.message ||
          "Unable to verify session."
        );

      }


      setInitialCatalog(
        result.catalog
      );

      lastVerifiedAt =
        Date.now();


      applyDashboard(result);


    } catch (error) {

      showVerificationError(
        error.message
      );

    } finally {

      verificationBusy = false;

    }

  }


  /* ===================================
     SECURITY RECHECK
  =================================== */

  function showVerificationError(message) {

    dashboardStarted = false;

    initialCatalog = null;

    initialCatalogToken = "";


    const dashboard =
      $("sv-dashboard");

    const admin =
      $("sv-admin-section");

    const loading =
      $("sv-loading");


    if (dashboard) {

      dashboard.hidden = true;

    }


    if (admin) {

      admin.hidden = true;

    }


    if (loading) {

      loading.hidden = false;

      loading.textContent =

        message ||

        "Unable to verify session. Please refresh.";

    }

  }


  async function verifyCurrentSession(
    force = false
  ) {

    if (loggingOut) return;


    if (!validStoredSession()) {

      expireSession();

      return;

    }


    if (verificationBusy) return;


    if (!dashboardStarted) {

      await loadDashboard();

      return;

    }


    if (

      !force &&

      Date.now() - lastVerifiedAt <
        VERIFY_INTERVAL

    ) {

      return;

    }


    verificationBusy = true;


    const activeToken =
      getToken();


    try {

      const result = await api({

        action: "session",

        token: activeToken

      });


      if (getToken() !== activeToken) {

        return;

      }


      if (!result.success) {

        if (
          result.code === "SESSION_EXPIRED"
        ) {

          expireSession();

          return;

        }


        throw new Error(
          result.message ||
          "Unable to verify session."
        );

      }


      lastVerifiedAt =
        Date.now();


      // Same role and same store values
      // will not trigger unnecessary DOM changes.

      applyDashboard(result);


    } catch (error) {

      // Hide protected dashboard if
      // verification fails.

      showVerificationError(
        "Unable to verify session. Retrying..."
      );

    } finally {

      verificationBusy = false;

    }

  }


  /* ===================================
     INITIALIZE
  =================================== */

  function initialize() {

    if (

      document.body.dataset.sivmorPage ===

      "dashboard"

    ) {

      const logoutButton =
        $("sv-logout");


      if (logoutButton) {

        logoutButton.addEventListener(
          "click", logout
        );

      }


      loadDashboard();


      // Existing 30-second permission recheck.

      setInterval(() => {

        if (!document.hidden) {

          verifyCurrentSession();

        }

      }, VERIFY_INTERVAL);


      // Verify when returning to dashboard.

      document.addEventListener(

        "visibilitychange",

        () => {

          if (!document.hidden) {

            verifyCurrentSession();

          }

        }

      );


      window.addEventListener(

        "pageshow",

        event => {

          if (event.persisted) {

            verifyCurrentSession(true);

          }

        }

      );


    } else {

      createLogin();

    }

  }


  if (document.readyState === "loading") {

    document.addEventListener(

      "DOMContentLoaded",

      initialize,

      {once: true}

    );

  } else {

    initialize();

  }

})();
