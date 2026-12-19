
(function () {

    "use strict";

    // INSERT YOUR APPS SCRIPT WEB APP URL

    const API_URL =
        "https://script.google.com/macros/s/AKfycbxsC6I9sLmzg_bzkm4Lbk1zK9hCLcQzjQa98ANfdK8HffPEPHhROz9oUfc96fBlOXNn1Q/exec";

    const DASHBOARD =
        "/portal/dashboard.html";

    const TOKEN_KEY =
        "sivmor_session_token";

    const isPortal =
        document.body.dataset.portalPage ===
        "dashboard";

    let sessionToken = "";

    let loggedIn = false;

    let busy = false;

    let checking = false;

    let expiryTimer = null;

    try {

        sessionToken =
            sessionStorage.getItem(TOKEN_KEY) || "";

    } catch (_) {}


    // ==================================
    // HEADER LOGIN BUTTON
    // ==================================

    const header =
        document.querySelector(".header-inner");

    if (!header) {

        if (isPortal) {

            location.replace("/");

        }

        return;

    }

    const right =
        document.createElement("div");

    right.className = "sv-auth-right";

    const count =
        header.querySelector(".header-store-count");

    if (count) {

        count.replaceWith(right);

        right.append(count);

    } else {

        header.append(right);

    }

    const loginButton =
        document.createElement("button");

    loginButton.className =
        "sv-login-trigger";

    loginButton.type = "button";

    loginButton.innerHTML = `

        <svg viewBox="0 0 24 24"
             fill="none"
             stroke="currentColor"
             stroke-width="1.8"
             aria-hidden="true">

            <circle cx="12" cy="8" r="4"/>

            <path d="M4 21v-2a8 8 0 0 1 16 0v2"/>

        </svg>

        <span id="svLoginButtonText">
            Login
        </span>

    `;

    right.append(loginButton);


    // ==================================
    // LOGIN POPUP
    // ==================================

    document.body.insertAdjacentHTML(

        "beforeend",

        `

        <dialog
            id="svAuthDialog"
            class="sv-auth-dialog"
            aria-label="SIVMOR Account">

            <div class="sv-auth-panel">

                <div class="sv-auth-top">

                    <div class="sv-auth-logo">

                        SiVMOR

                    </div>

                    <button
                        id="svAuthClose"
                        class="sv-auth-close"
                        type="button"
                        aria-label="Close">

                        ×

                    </button>

                </div>

                <form id="svLoginForm">

                    <h2 class="sv-auth-heading">

                        Welcome to SIVMOR

                    </h2>

                    <p class="sv-auth-subtitle">

                        Sign in to your account

                    </p>

                    <label
                        for="svUserId"
                        class="sv-auth-label">

                        User ID

                    </label>

                    <input
                        id="svUserId"
                        class="sv-auth-input"
                        type="text"
                        inputmode="numeric"
                        autocomplete="username"
                        maxlength="20"
                        pattern="[0-9]+"
                        placeholder="Enter user ID"
                        required>

                    <label
                        for="svPassword"
                        class="sv-auth-label">

                        Password

                    </label>

                    <div class="sv-password-wrap">

                        <input
                            id="svPassword"
                            class="sv-auth-input"
                            type="password"
                            autocomplete="current-password"
                            maxlength="128"
                            placeholder="Enter password"
                            required>

                        <button
                            id="svPasswordToggle"
                            class="sv-password-toggle"
                            type="button">

                            Show

                        </button>

                    </div>

                    <button
                        id="svLoginSubmit"
                        class="sv-auth-submit"
                        type="submit">

                        Login

                    </button>

                </form>

                <div
                    id="svAuthAccount"
                    class="sv-auth-account"
                    hidden>

                    <div class="sv-auth-check">

                        ✓

                    </div>

                    <h3>My Account</h3>

                    <p id="svLoggedUser"></p>

                    <button
                        id="svOpenPortal"
                        class="sv-auth-submit"
                        type="button">

                        Open My Portal

                    </button>

                    <button
                        id="svLogoutButton"
                        class="sv-auth-logout"
                        type="button">

                        Logout

                    </button>

                </div>

                <div
                    id="svAuthMessage"
                    class="sv-auth-message"
                    role="status"
                    aria-live="polite"
                    hidden>

                </div>

            </div>

        </dialog>

        `

    );


    const $ = id => document.getElementById(id);

    const dialog = $("svAuthDialog");

    const form = $("svLoginForm");

    const passwordInput = $("svPassword");


    // ==================================
    // API REQUEST
    // ==================================

    async function apiRequest(data) {

        const url = new URL(API_URL);

        if (

            url.protocol !== "https:" ||

            url.hostname !== "script.google.com" ||

            !url.pathname.endsWith("/exec")

        ) {

            throw new Error("Invalid API URL");

        }

        const controller = new AbortController();

        const timeout = setTimeout(

            () => controller.abort(),

            25000

        );

        try {

            const response = await fetch(

                url.toString(),

                {

                    method: "POST",

                    headers: {

                        "Content-Type":
                            "text/plain;charset=UTF-8"

                    },

                    body: JSON.stringify(data),

                    credentials: "omit",

                    redirect: "follow",

                    signal: controller.signal

                }

            );

            if (!response.ok) {

                throw new Error(
                    "Backend connection failed"
                );

            }

            return await response.json();

        } finally {

            clearTimeout(timeout);

        }

    }


    // ==================================
    // TOKEN MANAGEMENT
    // ==================================

    function saveToken(token) {

        sessionToken = token;

        try {

            sessionStorage.setItem(

                TOKEN_KEY,

                token

            );

        } catch (_) {}

    }


    function clearSession() {

        clearTimeout(expiryTimer);

        expiryTimer = null;

        sessionToken = "";

        try {

            sessionStorage.removeItem(
                TOKEN_KEY
            );

        } catch (_) {}

    }


    // ==================================
    // STATUS MESSAGE
    // ==================================

    function message(text, type = "") {

        const element = $("svAuthMessage");

        element.textContent = text;

        element.className =

            "sv-auth-message" +

            (type ? " " + type : "");

        element.hidden = !text;

    }


    function updateView(success, maskedId = "") {

        loggedIn = success;

        $("svLoginButtonText").textContent =

            success
                ? "My Account"
                : "Login";

        form.hidden = success;

        $("svAuthAccount").hidden = !success;

        $("svLoggedUser").textContent =

            success
                ? "User ID: " + maskedId
                : "";

        $("svOpenPortal").hidden = isPortal;

        const portalContent =
            $("svPortalContent");

        if (portalContent) {

            portalContent.hidden = !success;

        }

        const portalUser =
            $("svPortalUser");

        if (portalUser) {

            portalUser.textContent = maskedId;

        }

    }


    function setBusy(state) {

        busy = state;

        $("svLoginSubmit").disabled = state;

        $("svLogoutButton").disabled = state;

        $("svAuthClose").disabled = state;

        $("svLoginSubmit").textContent =

            state
                ? "Please wait..."
                : "Login";

    }


    // ==================================
    // HIDDEN AUTOMATIC LOGOUT
    // ==================================

    function expireSession() {

        clearSession();

        updateView(false);

        if (isPortal) {

            location.replace(
                "/?session=expired"
            );

        } else {

            message(

                "Session expired. Please log in again.",

                "error"

            );

            if (!dialog.open) {

                dialog.showModal();

            }

        }

    }


    function startExpiryTimer(remainingMs) {

        clearTimeout(expiryTimer);

        const time = Number(remainingMs);

        if (

            !Number.isFinite(time) ||

            time <= 0

        ) {

            expireSession();

            return;

        }

        // No visible countdown.
        // Refresh does not renew session.

        expiryTimer = setTimeout(

            expireSession,

            Math.min(time, 600000)

        );

    }


    // ==================================
    // POPUP EVENTS
    // ==================================

    loginButton.addEventListener(

        "click",

        () => {

            message("");

            if (!dialog.open) {

                dialog.showModal();

            }

            if (!loggedIn) {

                $("svUserId").focus();

            }

        }

    );


    $("svAuthClose").addEventListener(

        "click",

        () => dialog.close()

    );


    dialog.addEventListener(

        "cancel",

        event => {

            if (busy) {

                event.preventDefault();

            }

        }

    );


    dialog.addEventListener(

        "close",

        () => {

            passwordInput.value = "";

            passwordInput.type = "password";

            $("svPasswordToggle").textContent =
                "Show";

        }

    );


    $("svPasswordToggle").addEventListener(

        "click",

        () => {

            const show =

                passwordInput.type === "password";

            passwordInput.type =

                show ? "text" : "password";

            $("svPasswordToggle").textContent =

                show ? "Hide" : "Show";

        }

    );


    $("svOpenPortal").addEventListener(

        "click",

        () => {

            if (loggedIn) {

                location.assign(DASHBOARD);

            }

        }

    );


    // ==================================
    // LOGIN USER
    // ==================================

    form.addEventListener(

        "submit",

        async event => {

            event.preventDefault();

            if (busy) return;

            setBusy(true);

            message("Verifying credentials...");

            try {

                const result = await apiRequest({

                    action: "login",

                    userId:

                        $("svUserId").value.trim(),

                    password:

                        passwordInput.value

                });

                if (result.success !== true) {

                    message(

                        result.message ||
                        "Wrong credentials",

                        "error"

                    );

                    return;

                }

                if (

                    result.redirect !== DASHBOARD ||

                    typeof result.token !== "string"

                ) {

                    message(

                        "Backend update required.",

                        "error"

                    );

                    return;

                }

                saveToken(result.token);

                // All valid users open
                // the common SIVMOR dashboard.

                location.assign(DASHBOARD);

            } catch (error) {

                message(

                    "Server connection failed. Please try again.",

                    "error"

                );

                console.warn(
                    "Login API:",
                    error.message
                );

            } finally {

                passwordInput.value = "";

                setBusy(false);

            }

        }

    );


    // ==================================
    // SESSION VALIDATION
    // ==================================

    async function checkSession() {

        if (busy || checking) return;

        if (!sessionToken) {

            updateView(false);

            if (isPortal) {

                location.replace("/");

            }

            return;

        }

        checking = true;

        loginButton.disabled = true;

        const token = sessionToken;

        try {

            const result = await apiRequest({

                action: "session",

                token: token

            });

            if (token !== sessionToken) {

                return;

            }

            if (

                result.success !== true ||

                result.redirect !== DASHBOARD ||

                result.remainingMs <= 0

            ) {

                expireSession();

                return;

            }

            if (

                isPortal &&

                location.pathname !== DASHBOARD

            ) {

                location.replace(DASHBOARD);

                return;

            }

            updateView(

                true,

                result.maskedId || ""

            );

            startExpiryTimer(

                result.remainingMs

            );

        } catch (_) {

            if (sessionToken === token) {

                expireSession();

            }

        } finally {

            checking = false;

            loginButton.disabled = false;

        }

    }


    // ==================================
    // MANUAL LOGOUT
    // ==================================

    async function logout() {

        if (busy) return;

        setBusy(true);

        let confirmed = false;

        try {

            if (sessionToken) {

                const result =

                    await apiRequest({

                        action: "logout",

                        token: sessionToken

                    });

                confirmed =
                    result.success === true;

            }

        } catch (_) {}

        finally {

            clearSession();

            updateView(false);

            form.reset();

            setBusy(false);

            if (isPortal) {

                location.replace("/");

            } else {

                message(

                    confirmed

                        ? "Logged out successfully"

                        : "Signed out locally. Server confirmation unavailable.",

                    confirmed ? "success" : ""

                );

            }

        }

    }


    $("svLogoutButton").addEventListener(

        "click",

        logout

    );


    // ==================================
    // INITIALIZE
    // ==================================

    checkSession();

    window.addEventListener(

        "focus",

        checkSession

    );

    window.addEventListener(

        "pageshow",

        checkSession

    );

    document.addEventListener(

        "visibilitychange",

        () => {

            if (!document.hidden) {

                checkSession();

            }

        }

    );

    window.addEventListener(

        "pagehide",

        () => {

            if ($("svPortalContent")) {

                $("svPortalContent").hidden =
                    true;

            }

        }

    );

    if (

        new URLSearchParams(
            location.search
        ).get("session") === "expired"

    ) {

        history.replaceState(

            null,

            "",

            location.pathname

        );

        message(

            "Session expired. Please log in again.",

            "error"

        );

        if (!dialog.open) {

            dialog.showModal();

        }

    }

})();
