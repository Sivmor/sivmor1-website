
(function () {

    "use strict";

    // =====================================
    // APPS SCRIPT WEB APP URL
    // =====================================

    const API_URL =
        "https://script.google.com/macros/s/AKfycbxsC6I9sLmzg_bzkm4Lbk1zK9hCLcQzjQa98ANfdK8HffPEPHhROz9oUfc96fBlOXNn1Q/exec";

    const TOKEN_KEY = "sivmor_session_token";

    let sessionToken = "";

    let loggedIn = false;

    let busy = false;

    try {

        sessionToken =
            sessionStorage.getItem(TOKEN_KEY) || "";

    } catch (_) {}


    // =====================================
    // ADD LOGIN BUTTON TO EXISTING HEADER
    // =====================================

    const header =
        document.querySelector(".header-inner");

    if (!header) {

        console.warn("SIVMOR header not found");

        return;

    }

    const rightSection =
        document.createElement("div");

    rightSection.className = "sv-auth-right";

    const storeCount =
        header.querySelector(".header-store-count");

    if (storeCount) {

        storeCount.replaceWith(rightSection);

        rightSection.appendChild(storeCount);

    } else {

        header.appendChild(rightSection);

    }

    const loginButton =
        document.createElement("button");

    loginButton.className = "sv-login-trigger";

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
        <span id="svLoginButtonText">Login</span>
    `;

    rightSection.appendChild(loginButton);


    // =====================================
    // CREATE ANIMATED LOGIN DIALOG
    // =====================================

    document.body.insertAdjacentHTML(
        "beforeend",
        `
        <dialog
            id="svAuthDialog"
            class="sv-auth-dialog"
            aria-labelledby="svAuthTitle">

            <div class="sv-auth-panel">

                <div class="sv-auth-top">

                    <div class="sv-auth-logo">
                        SiVMOR
                    </div>

                    <button
                        type="button"
                        id="svAuthClose"
                        class="sv-auth-close"
                        aria-label="Close login">
                        ×
                    </button>

                </div>

                <form id="svLoginForm">

                    <h2 class="sv-auth-heading"
                        id="svAuthTitle">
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
                        class="sv-auth-input"
                        id="svUserId"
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
                            type="button"
                            aria-pressed="false">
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

                    <h3>Login Successful</h3>

                    <p id="svLoggedUser"></p>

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

    const submitButton = $("svLoginSubmit");


    // =====================================
    // API REQUEST
    // =====================================

    async function apiRequest(payload) {

        let url;

        try {

            url = new URL(API_URL);

        } catch (_) {

            throw new Error(
                "Backend URL not configured"
            );

        }

        if (
            url.protocol !== "https:" ||
            url.hostname !== "script.google.com" ||
            !url.pathname.endsWith("/exec")
        ) {

            throw new Error(
                "Invalid backend Web App URL"
            );

        }

        const response = await fetch(
            url.toString(),
            {
                method: "POST",

                headers: {
                    "Content-Type":
                        "text/plain;charset=UTF-8"
                },

                body: JSON.stringify(payload),

                credentials: "omit",

                redirect: "follow"
            }
        );

        if (!response.ok) {

            throw new Error(
                "Backend connection failed"
            );

        }

        return await response.json();

    }


    // =====================================
    // SESSION STORAGE
    // =====================================

    function saveToken(token) {

        sessionToken = token;

        try {

            sessionStorage.setItem(
                TOKEN_KEY, token
            );

        } catch (_) {}

    }


    function clearToken() {

        sessionToken = "";

        try {

            sessionStorage.removeItem(
                TOKEN_KEY
            );

        } catch (_) {}

    }


    // =====================================
    // DISPLAY MESSAGE
    // =====================================

    function showMessage(text, type = "") {

        const message = $("svAuthMessage");

        message.textContent = text;

        message.className =
            "sv-auth-message" +
            (type ? " " + type : "");

        message.hidden = !text;

    }


    function updateView(success, maskedId = "") {

        loggedIn = success;

        $("svLoginButtonText").textContent =
            success ? "My Account" : "Login";

        form.hidden = success;

        $("svAuthAccount").hidden = !success;

        $("svLoggedUser").textContent =
            success
                ? "User ID: " + maskedId
                : "";

        dialog.setAttribute(
            "aria-label",
            success ? "Your account" : "Login"
        );

    }


    function setBusy(state) {

        busy = state;

        submitButton.disabled = state;

        $("svLogoutButton").disabled = state;

        $("svAuthClose").disabled = state;

        submitButton.textContent =
            state ? "Please wait..." : "Login";

    }


    // =====================================
    // OPEN / CLOSE DIALOG
    // =====================================

    loginButton.addEventListener(
        "click",
        () => {

            showMessage("");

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
        () => {

            dialog.close();

        }
    );


    dialog.addEventListener("cancel", event => {

        if (busy) event.preventDefault();

    });


    dialog.addEventListener("click", event => {

        if (
            event.target === dialog &&
            !busy
        ) {

            dialog.close();

        }

    });


    dialog.addEventListener("close", () => {

        passwordInput.value = "";

        passwordInput.type = "password";

        $("svPasswordToggle").textContent = "Show";

        $("svPasswordToggle").setAttribute(
            "aria-pressed", "false"
        );

    });


    // =====================================
    // SHOW / HIDE PASSWORD
    // =====================================

    $("svPasswordToggle").addEventListener(
        "click",
        () => {

            const show =
                passwordInput.type === "password";

            passwordInput.type =
                show ? "text" : "password";

            $("svPasswordToggle").textContent =
                show ? "Hide" : "Show";

            $("svPasswordToggle").setAttribute(
                "aria-pressed",
                String(show)
            );

        }
    );


    // =====================================
    // LOGIN REQUEST
    // =====================================

    form.addEventListener(
        "submit",
        async event => {

            event.preventDefault();

            if (busy) return;

            const userId =
                $("svUserId").value.trim();

            const password =
                passwordInput.value;

            if (!userId || !password) {

                showMessage(
                    "Please enter your ID and password.",
                    "error"
                );

                return;

            }

            setBusy(true);

            showMessage("Verifying credentials...");

            try {

                const result = await apiRequest({

                    action: "login",

                    userId: userId,

                    password: password

                });

                if (
                    result.success === true &&
                    typeof result.token === "string"
                ) {

                    saveToken(result.token);

                    updateView(
                        true,
                        result.maskedId || ""
                    );

                    showMessage(
                        "Welcome! You are logged in.",
                        "success"
                    );

                } else {

                    showMessage(
                        result.message ||
                        "Wrong credentials",
                        "error"
                    );

                }

            } catch (error) {

                showMessage(
                    "Unable to connect to server. Please try again.",
                    "error"
                );

                console.warn(
                    "SIVMOR login:",
                    error.message
                );

            } finally {

                passwordInput.value = "";

                setBusy(false);

            }

        }
    );


    // =====================================
    // VERIFY EXISTING SESSION
    // =====================================

    async function checkSession() {

        if (!sessionToken || busy) return;

        const currentToken = sessionToken;

        loginButton.disabled = true;

        try {

            const result = await apiRequest({

                action: "session",

                token: currentToken

            });

            if (sessionToken !== currentToken) {

                return;

            }

            if (result.success === true) {

                updateView(
                    true,
                    result.maskedId || ""
                );

            } else {

                clearToken();

                updateView(false);

                showMessage(
                    "Session expired. Please log in again.",
                    "error"
                );

            }

        } catch (_) {

            if (sessionToken === currentToken) {

                clearToken();

                updateView(false);

            }

        } finally {

            loginButton.disabled = false;

        }

    }


    // =====================================
    // LOGOUT
    // =====================================

    $("svLogoutButton").addEventListener(
        "click",
        async () => {

            if (busy) return;

            setBusy(true);

            let confirmed = false;

            try {

                if (sessionToken) {

                    const result = await apiRequest({

                        action: "logout",

                        token: sessionToken

                    });

                    confirmed =
                        result.success === true;

                }

            } catch (_) {

                // Local sign-out still occurs.

            } finally {

                clearToken();

                updateView(false);

                form.reset();

                setBusy(false);

                showMessage(

                    confirmed
                        ? "Logged out successfully."
                        : "Signed out on this device. Server confirmation unavailable.",

                    confirmed ? "success" : ""

                );

            }

        }
    );


    // Revalidate session after refresh
    // and when returning to the browser.

    checkSession();

    window.addEventListener(
        "focus",
        checkSession
    );

})();
