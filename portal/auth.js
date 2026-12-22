(function () {

  "use strict";


  // ============================
  // CONFIGURATION
  // ============================

  const API_URL =
    "https://script.google.com/macros/s/AKfycbxsC6I9sLmzg_bzkm4Lbk1zK9hCLcQzjQa98ANfdK8HffPEPHhROz9oUfc96fBlOXNn1Q/exec";

  const TOKEN_KEY = "sivmor_session_token";

  const EXPIRY_KEY = "sivmor_session_expiry";


  const SCRIPT_URL = document.currentScript.src;

  const DASHBOARD_URL = new URL(
    "dashboard.html",
    SCRIPT_URL
  ).href;

  const HOME_URL = new URL(
    "../",
    SCRIPT_URL
  ).href;


  let logoutTimer = null;


  // ============================
  // API CONNECTION
  // ============================

  async function api(data) {

    if (!API_URL.startsWith(
      "https://script.google.com/"
    )) {

      throw new Error(
        "Apps Script URL is not configured."
      );

    }

    const controller = new AbortController();

    const timeout = setTimeout(
      () => controller.abort(),
      15000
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

    } finally {

      clearTimeout(timeout);

    }

  }


  // ============================
  // SESSION MANAGEMENT
  // ============================

  function getToken() {

    return sessionStorage.getItem(TOKEN_KEY);

  }


  function saveSession(data) {

    sessionStorage.setItem(
      TOKEN_KEY,
      data.token
    );

    sessionStorage.setItem(
      EXPIRY_KEY,
      String(data.expiresAt)
    );

  }


  function clearSession() {

    sessionStorage.removeItem(TOKEN_KEY);

    sessionStorage.removeItem(EXPIRY_KEY);

    clearTimeout(logoutTimer);

  }


  async function logout() {

    const token = getToken();

    clearSession();

    if (token) {

      try {

        await api({

          action: "logout",

          token: token

        });

      } catch (error) {

        // Local session is already cleared.

      }

    }

    window.location.replace(HOME_URL);

  }


  function startAutoLogout(expiresAt) {

    clearTimeout(logoutTimer);

    const remaining =
      Number(expiresAt) - Date.now();

    if (remaining <= 0) {

      logout();

      return;

    }

    logoutTimer = setTimeout(

      logout,

      remaining

    );

  }


  // ============================
  // HOME PAGE LOGIN INTERFACE
  // ============================

  function createLogin() {

    const loginButton =
      document.createElement("button");

    loginButton.id = "sv-login-trigger";

    loginButton.className = "sv-login-trigger";

    loginButton.textContent = getToken()
      ? "My Account"
      : "Login";

    loginButton.type = "button";

    document.body.appendChild(loginButton);


    const modal = document.createElement(
      "dialog"
    );

    modal.className = "sv-login-modal";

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


    loginButton.addEventListener(
      "click",

      async function () {

        if (getToken()) {

          try {

            const result = await api({

              action: "session",

              token: getToken()

            });

            if (result.success) {

              window.location.href =
                DASHBOARD_URL;

              return;

            }

          } catch (error) {

            // Login can be attempted again.

          }

          clearSession();

          loginButton.textContent = "Login";

        }

        modal.showModal();

      }
    );


    modal.querySelector(
      ".sv-close-login"
    ).addEventListener("click", function () {

      modal.close();

    });


    modal.querySelector(
      "#sv-login-form"
    ).addEventListener(

      "submit",

      async function (event) {

        event.preventDefault();

        const id = modal.querySelector(
          "#sv-user-id"
        ).value.trim();

        const password = modal.querySelector(
          "#sv-password"
        ).value;

        const message = modal.querySelector(
          "#sv-login-message"
        );

        const submit = modal.querySelector(
          "#sv-submit-login"
        );

        submit.disabled = true;

        submit.textContent = "Verifying...";

        message.textContent = "";

        message.className = "";


        try {

          const result = await api({

            action: "login",

            id: id,

            password: password

          });

          if (!result.success) {

            message.textContent =
              result.message ||
              "Wrong credentials.";

            message.className = "sv-error";

            return;

          }

          saveSession(result);

          location.href = DASHBOARD_URL;

        } catch (error) {

          message.textContent =
            "Unable to connect. Try again.";

          message.className = "sv-error";

        } finally {

          modal.querySelector(
            "#sv-password"
          ).value = "";

          submit.disabled = false;

          submit.textContent = "Login";

        }

      }

    );


    const expiry = Number(
      sessionStorage.getItem(EXPIRY_KEY)
    );

    if (getToken() && expiry) {

      if (Date.now() >= expiry) {

        clearSession();

        loginButton.textContent = "Login";

      } else {

        startAutoLogout(expiry);

      }

    }

  }


  // ============================
  // LOAD DASHBOARD
  // ============================

  async function loadDashboard() {

    const token = getToken();

    if (!token) {

      location.replace(HOME_URL);

      return;

    }

    try {

      const result = await api({

        action: "session",

        token: token

      });

      if (!result.success) {

        clearSession();

        location.replace(HOME_URL);

        return;

      }

      const user = result.user;


      const roleNames = {

        ADMIN: "Admin",

        FRANCHISE: "Franchise",

        OWN: "Own"

      };


      document.getElementById(
        "sv-role"
      ).textContent = roleNames[user.role];

      document.getElementById(
        "sv-user"
      ).textContent = user.maskedId;

      document.getElementById(
        "sv-store"
      ).textContent =
        user.storeName || "Head Office";

      document.getElementById(
        "sv-manager"
      ).textContent =
        user.manager || "—";


      document.getElementById(
        "sv-admin-section"
      ).hidden = user.role !== "ADMIN";


      document.getElementById(
        "sv-dashboard"
      ).hidden = false;

      document.getElementById(
        "sv-loading"
      ).hidden = true;


      startAutoLogout(result.expiresAt);

    } catch (error) {

      document.getElementById(
        "sv-dashboard"
      ).hidden = true;

      const loading = document.getElementById(
        "sv-loading"
      );

      loading.hidden = false;

      loading.textContent =
        "Unable to verify session. Please refresh.";

    }

  }


  // ============================
  // INITIALIZE
  // ============================

  function initialize() {

    if (
      document.body.dataset.sivmorPage ===
      "dashboard"
    ) {

      document.getElementById(
        "sv-logout"
      ).addEventListener("click", logout);

      loadDashboard();

      // Refresh role and store permissions.

      setInterval(loadDashboard, 30000);

      window.addEventListener(
        "pageshow",
        function (event) {

          if (event.persisted) {
            loadDashboard();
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
      initialize
    );

  } else {

    initialize();

  }

})();
