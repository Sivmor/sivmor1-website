(() => {
  "use strict";

  function setup() {

    const d = document.querySelector(
      "dialog.sv-login-modal"
    );

    if (!d || d.id === "svMotion") return;

    const get = s => d.querySelector(s);

    const card = get(".sv-login-box");
    const close = get(".sv-close-login");
    const id = get("#sv-user-id");
    const pw = get("#sv-password");
    const submit = get("#sv-submit-login");
    const title = get("h2");

    if (
      !card ||
      !id ||
      !pw ||
      !close ||
      !title ||
      !submit
    ) return;


    // ============================
    // CREATE ANIMATION ELEMENTS
    // ============================

    const node = (tag, cls, text = "") => {

      const n = document.createElement(tag);

      n.className = cls;
      n.textContent = text;

      return n;
    };

    const stage = node("div", "sv-stage");

    const panel = node("div", "sv-panel");

    const boy = node("div", "sv-boy");

    const note = node("div", "sv-bubble");

    const skip = node(
      "button",
      "sv-skip",
      "Skip intro"
    );

    const canvas = node(
      "canvas",
      "sv-actor"
    );

    canvas.width = 500;
    canvas.height = 750;

    const c = canvas.getContext("2d");

    if (!c) return;

    c.scale(2.5, 2.5);

    boy.setAttribute("aria-hidden", "true");

    skip.type = "button";
    skip.hidden = true;

    title.id = "sv-welcome-title";

    d.setAttribute(
      "aria-labelledby",
      title.id
    );

    d.id = "svMotion";

    boy.append(canvas, note);

    panel.append(card);

    stage.append(panel, boy);

    d.append(skip, close, stage);


    // ============================
    // PREMIUM LOGIN THEME
    // ============================

    const style = node("style", "");

    style.textContent = `

    html:has(#svMotion[open]) {
      overflow: hidden;
    }

    #svMotion,
    #svMotion * {
      box-sizing: border-box;
    }

    #svMotion {
      position: fixed;
      inset: 0;
      width: 100%;
      height: 100vh;
      height: 100dvh;
      max-width: none;
      max-height: none;
      padding: 0;
      margin: 0;
      border: 0;
      border-radius: 0;
      box-shadow: none;
      animation: none;

      background:
        radial-gradient(
          ellipse at 54% 52%,
          #101a38 0%,
          #070b17 45%,
          #030409 85%
        );

      color: #f6f8ff;
      color-scheme: dark;
      font-family: Poppins, Arial, sans-serif;
      overflow-x: hidden;
      overflow-y: auto;
      overscroll-behavior: contain;
    }

    #svMotion[open] {
      display: flex;
      flex-direction: column;
    }

    #svMotion::backdrop {
      background: #030409;
      backdrop-filter: none;
    }

    #svMotion .sv-stage {
      position: relative;
      flex: none;
      width: min(610px, calc(100% - 32px));
      margin: auto;
      padding: 58px 0 42px;
    }

    #svMotion .sv-panel {
      position: relative;
      margin-left: 202px;
      border: 2px solid transparent;

      background:
        linear-gradient(
          #080c17,
          #070a14
        ) padding-box,

        linear-gradient(
          140deg,
          #a3dcff,
          #4286ff 27%,
          #375bca 58%,
          #82d7ff
        ) border-box;

      border-radius: 28px;
      padding: 11px;

      box-shadow:
        0 0 26px #2778ff26,
        0 20px 70px #0008,
        inset 0 0 18px #438bff15;
    }

    #svMotion .sv-login-box {
      position: relative;
      border-radius: 17px;
      padding: 30px 29px 28px;
      overflow: visible;

      background:
        linear-gradient(
          145deg,
          #191d2b,
          #101320 78%
        );

      border: 1px solid #ffffff0c;
      text-align: left;
    }

    #svMotion .sv-login-box::before,
    #svMotion .sv-login-box::after {
      content: none;
    }


    /* BRAND */

    #svMotion .sv-login-brand {
      font: 800 19px/1.15 Poppins, Arial, sans-serif;
      letter-spacing: .5px;
      margin: 0;
      text-align: center;
      color: #eaf2ff;
      text-shadow: none;
    }

    #svMotion .sv-login-subtitle {
      font-size: 8px;
      font-weight: 600;
      letter-spacing: 3px;
      line-height: 1.6;
      color: #8caffb;
      text-align: center;
      margin: 2px 0 17px;
    }

    #svMotion h2 {
      font-size: clamp(23px, 5vw, 27px);
      line-height: 1.25;
      letter-spacing: -.7px;
      text-align: center;
      color: #fafbff !important;
      margin: 0 0 22px;
      font-weight: 700;
    }

    #svMotion h2::after {
      content: "";
      display: block;
      width: 38px;
      height: 3px;
      margin: 10px auto 0;
      background: #598fff;
      border-radius: 4px;
      box-shadow: 0 0 13px #467dff8a;
    }


    /* FORM */

    #svMotion #sv-login-form {
      padding: 0;
      margin: 0;
      background: none !important;
      border: none;
      box-shadow: none;
    }

    #svMotion #sv-login-form label {
      display: flex;
      align-items: center;
      gap: 9px;
      line-height: 1.5;
      font-size: 13px;
      color: #e0e6f6 !important;
      margin: 0 0 7px;
      font-weight: 500;
    }

    #svMotion label[for="sv-user-id"]::before {
      content: "";
      width: 14px;
      height: 14px;

      background:
        radial-gradient(
          circle at 50% 27%,
          #87b1ff 3.3px,
          transparent 3.8px
        ),

        radial-gradient(
          ellipse 6px 5px at 50% 100%,
          #87b1ff 94%,
          transparent
        );
    }

    #svMotion label[for="sv-password"]::before {
      content: "";
      width: 12px;
      height: 9px;
      margin: 5px 1px 0;
      border-radius: 2px;
      background: #87b1ff;

      box-shadow:
        0 -5px 0 -2px #171b28,
        0 -6px 0 -1px #87b1ff;
    }


    /* INPUT FIELDS */

    #svMotion #sv-login-form input {
      color: #fff !important;
      background: #0a0e19 !important;
      outline: none;
      border: 1px solid #333b51 !important;
      border-radius: 11px !important;
      margin: 0 0 18px;
      padding: 0 14px;
      width: 100%;
      height: 48px;

      font: 400 16px Poppins, Arial, sans-serif;

      caret-color: #87b1ff;

      transition:
        box-shadow .2s,
        border-color .2s;
    }

    #svMotion #sv-login-form input::placeholder {
      font-size: 14px;
      color: #929db5 !important;
    }

    #svMotion #sv-login-form input:focus {
      border-color: #6ca5ff !important;

      box-shadow:
        0 0 0 3px #458aff24 !important;
    }

    #svMotion #sv-login-form input:-webkit-autofill {
      -webkit-text-fill-color: white !important;

      box-shadow:
        inset 0 0 0 99px #0a0e19 !important;
    }


    /* PASSWORD EYE */

    #svMotion .svx-password-wrap {
      position: relative;
      margin: 0 0 18px;
    }

    #svMotion #sv-login-form .svx-password-wrap input {
      margin: 0 !important;
      padding-right: 50px !important;
    }

    #svMotion .svx-eye {
      position: absolute;
      right: 4px;
      top: 50%;
      transform: translateY(-50%);
      color: #a5b6d6;
      padding: 0;
      width: 42px;
      height: 42px;
      background: none;
      border: 0;
    }

    #svMotion .svx-eye:hover {
      color: #fff;
    }


    /* ERROR MESSAGE */

    #svMotion #sv-login-message:empty {
      display: none;
    }

    #svMotion #sv-login-message:not(:empty) {
      padding: 10px;
      margin: 0 0 14px;
      color: #ffd2d7;
      background: #611e394d;
      border: 1px solid #ac415966;
      border-radius: 9px;
      font-size: 13px;
    }


    /* LOGIN BUTTON */

    #svMotion .svx-runway {
      margin: 3px 0 0;
      padding: 0;
      border: 0;
      background: none;
      box-shadow: none;
      min-height: 0;
      height: auto;
    }

    #svMotion #sv-submit-login {
      position: relative;
      display: flex;
      justify-content: center;
      gap: 9px;
      align-items: center;
      width: 100% !important;
      min-height: 48px;
      margin: 0 !important;
      padding: 10px 12px;
      border: 1px solid #495373 !important;
      border-radius: 11px !important;
      color: #f6f8ff !important;
      background: #2b344c !important;
      font: 600 15px Poppins, Arial, sans-serif;
      transform: none !important;
      box-shadow: none;
      cursor: pointer;

      transition:
        filter .2s,
        box-shadow .2s !important;
    }

    #svMotion #sv-login-form:valid #sv-submit-login,
    #svMotion #sv-submit-login:disabled {

      background:
        linear-gradient(
          110deg,
          #317ff9,
          #294ae2
        ) !important;

      border-color: #6395ff !important;

      box-shadow:
        0 6px 23px #275dff4a;
    }

    #svMotion #sv-submit-login::after {
      content: none;
    }

    #svMotion #sv-submit-login:hover {
      filter: brightness(1.14);
    }

    #svMotion #sv-submit-login:disabled {
      cursor: wait;
      opacity: .9;
    }

    #svMotion #sv-submit-login:disabled::before {
      content: "";
      width: 14px;
      height: 14px;
      border: 2px solid #ffffff55;
      border-top-color: white;
      border-radius: 50%;
      animation: svWheel .7s linear infinite;
    }

    @keyframes svWheel {
      to {
        transform: rotate(360deg);
      }
    }


    /* CLOSE AND SKIP BUTTON */

    #svMotion .sv-close-login,
    #svMotion .sv-skip {
      position: absolute;
      top: max(12px, env(safe-area-inset-top));
      right: 16px;
      display: grid;
      place-items: center;
      z-index: 5;
      height: 40px;
      min-width: 40px;
      line-height: 1;
      color: #d5e3ff;
      background: #111827;
      border: 1px solid #334059;
      padding: 0;
      border-radius: 22px;
      cursor: pointer;
      font-size: 24px;
      transform: none;
    }

    #svMotion .sv-skip {
      right: 66px;
      font-size: 13px;
      padding: 0 16px;
    }

    #svMotion .sv-skip[hidden] {
      display: none;
    }

    #svMotion button:focus-visible {
      outline: 2px solid #85beff;
      outline-offset: 3px;
    }


    /* ANIMATED CHARACTER */

    #svMotion .sv-boy {
      position: absolute;
      top: 0;
      left: 0;
      width: 200px;
      pointer-events: none;
      z-index: 2;
    }

    #svMotion .sv-actor {
      display: block;
      width: 100%;
      height: auto;
    }


    /* CHARACTER SPEECH BUBBLE */

    #svMotion .sv-bubble {
      position: absolute;
      bottom: 100%;
      left: 50%;
      transform: translateX(-50%);
      white-space: nowrap;
      font: 500 13px/1.5 Poppins, Arial, sans-serif;
      color: #ecf3ff;
      padding: 9px 15px;
      background: #151d30;
      border: 1px solid #344464;
      border-radius: 18px;
      box-shadow: 0 4px 20px #0004;
    }

    #svMotion .sv-bubble::after {
      content: "";
      position: absolute;
      left: 45%;
      bottom: -6px;
      width: 10px;
      height: 10px;
      transform: rotate(45deg);
      border: solid #344464;
      border-width: 0 1px 1px 0;
      background: #151d30;
    }

    #svMotion .sv-bubble:empty {
      display: none;
    }


    /* MOBILE RESPONSIVE */

    @media(max-width: 639px) {

      #svMotion .sv-stage {
        width: min(386px, calc(100% - 24px));
        padding: 170px 0 20px;
      }

      #svMotion .sv-panel {
        margin-left: 0;
        padding: 7px;
        border-radius: 23px;
      }

      #svMotion .sv-login-box {
        padding: 22px clamp(16px, 5vw, 27px);
      }

      #svMotion .sv-boy {
        width: 94px;
      }

      #svMotion .sv-bubble {
        top: 32%;
        bottom: auto;
        left: 104%;
        transform: none;
        font-size: 12px;
      }

      #svMotion .sv-bubble::after {
        left: -6px;
        bottom: 38%;
        transform: rotate(135deg);
      }

      #svMotion h2 {
        margin-bottom: 17px;
      }

      #svMotion .sv-login-subtitle {
        margin-bottom: 11px;
      }
    }

    @media(max-width: 639px) and (max-height: 609px) {

      #svMotion .sv-stage {
        padding: 135px 0 10px;
      }

      #svMotion .sv-boy {
        width: 77px;
      }

      #svMotion .sv-login-box {
        padding: 16px;
      }
    }

    @media(max-height: 520px) {

      #svMotion .sv-stage {
        padding-bottom: 12px;
      }

      #svMotion .sv-login-box {
        padding: 16px 20px;
      }

      #svMotion .sv-login-brand,
      #svMotion .sv-login-subtitle {
        display: none;
      }

      #svMotion h2 {
        margin: 0 0 13px;
        font-size: 22px;
      }
    }

    @media(max-height: 421px) {

      #svMotion .sv-stage {
        padding: 54px 0 6px;
      }

      #svMotion .sv-login-box {
        padding: 11px 18px;
      }

      #svMotion #sv-login-form input {
        height: 43px;
        margin-bottom: 10px;
      }

      #svMotion .svx-password-wrap {
        margin-bottom: 10px;
      }

      #svMotion .sv-boy {
        width: 150px;
      }

      #svMotion h2::after {
        display: none;
      }
    }

    @media(max-width: 639px) and (max-height: 421px) {

      #svMotion .sv-boy {
        display: none;
      }
    }

    @media(prefers-reduced-motion: reduce) {

      #svMotion *,
      #svMotion *::before,
      #svMotion *::after {
        animation: none !important;
        transition: none !important;
      }
    }

    `;

    document.head.append(style);


    // ============================
    // CHARACTER DRAWING ENGINE
    // ============================

    const sin = Math.sin;
    const PI = Math.PI;

    function fade(x1, y1, x2, y2, ...colors) {

      const g = c.createLinearGradient(
        x1, y1, x2, y2
      );

      colors.forEach((v, i) => {

        g.addColorStop(
          i / (colors.length - 1),
          v
        );

      });

      return g;
    }

    function oval(x, y, w, h, color) {

      c.beginPath();

      c.ellipse(
        x, y, w, h, 0, 0, 2 * PI
      );

      c.fillStyle = color;

      c.fill();
    }

    function path(s, color, w = 0) {

      const p = new Path2D(s);

      if (w) {

        c.strokeStyle = color;
        c.lineWidth = w;
        c.lineCap = "round";
        c.lineJoin = "round";

        c.stroke(p);

      } else {

        c.fillStyle = color;
        c.fill(p);
      }
    }


    // ============================
    // CHARACTER COLORS
    // ============================

    const ink = "#121627";

    const skin = "#f6b07d";

    const red = fade(
      -30, 14, 15, 64,
      "#ff7560",
      "#f32936",
      "#ac0b2b"
    );

    const coat = fade(
      -35, 134, 36, 171,
      "#647397",
      "#e2e9fc",
      "#8491ad"
    );

    const face = fade(
      -19, 50, 16, 119,
      "#f1935c",
      "#ffcd95",
      "#ef905e"
    );


    // ============================
    // DRAW ANIMATED BOY
    // ============================

    function draw(t, mode, phase, turn) {

      c.clearRect(0, 0, 200, 300);

      const walk = mode === "walk";

      const pull = mode === "pull";

      const move = walk || pull;

      const hide = mode === "hide";

      const stride = move
        ? sin(phase)
        : 0;

      const bob = move
        ? -5 * Math.abs(stride)
        : 1.3 * sin(3 * t);

      c.save();

      c.translate(100, 0);


      // Ground shadow

      oval(
        0, 283, 79, 9,
        "#4678ff20"
      );

      oval(
        0, 282, 59, 5,
        "#020613"
      );


      // Walking legs and shoes

      for (const side of [1, -1]) {

        const x = side * (
          15 + stride * (pull ? 17 : 26)
        );

        const y = 268 - (
          move
            ? 17 * Math.max(
                0,
                side * Math.cos(phase)
              )
            : 0
        );

        const leg =
          "M" + side * 13 +
          " " + (189 + bob) +
          " Q" +
          (
            x * .45 +
            side * 9 +
            (move ? 17 : 0)
          ) +
          " 229 " + x + " " + y;

        path(leg, "#0e1222", 24);

        path(
          leg,
          side === 1
            ? "#222a40"
            : "#323b55",
          20
        );

        c.save();

        c.translate(x, y);

        if (!move) {
          c.scale(side, 1);
        }

        path(
          "M-11 -6 Q0 -10 11 -4 L20 3 Q28 9 21 13 H-12 Q-16 9 -11 -6",
          "#dfeaff"
        );

        path(
          "M-11 -5 L10 -5 L16 1 L-13 5 Z",
          "#46537a"
        );

        path(
          "M-11 8 H21",
          "#ffffff",
          4
        );

        path(
          "M-9 1 L2 -1",
          "#f84d50",
          4
        );

        c.restore();
      }


      // Backpack and hoodie

      c.translate(0, bob);

      oval(
        -25 - turn * 12,
        157, 20, 36,
        "#163a87"
      );

      oval(
        -30 - turn * 12,
        157, 14, 30,
        "#2b62bd"
      );

      path(
        "M-32 190 Q-34 136 -26 127 Q0 112 26 127 Q34 134 32 190 Q0 205 -32 190",
        coat
      );

      path(
        "M-28 190 Q0 197 28 190",
        "#525f7f",
        8
      );

      path(
        "M-24 128 L-21 167 M24 128 L21 166",
        "#243965",
        8
      );

      path(
        "M0 129 V191",
        "#43516b",
        2
      );

      path(
        "M-17 129 L0 144 L17 129",
        "#da3043",
        5
      );

      path(
        "M-9 136 V154 M9 136 V151",
        "white",
        2
      );


      // ============================
      // HAND ANIMATION
      // ============================

      function arm(s) {

        const waving =
          mode === "wave" &&
          s === -1;

        const show =
          mode === "show" &&
          s === 1;

        let x = s * 41;
        let y = 188;
        let e = s * 40;
        let f = 164;

        if (walk) {

          x = s * (14 - 58 * stride);

          y = 176 -
            23 * Math.abs(stride);

          e = s * (21 - 32 * stride);

        } else if (pull) {

          x = 87;

          y = s === 1
            ? 144
            : 170;

          e = s === 1
            ? 58
            : 15;

          f = y + 13;

        } else if (waving) {

          x = -66 + sin(t * 19) * 10;

          y = 92 + sin(t * 14) * 4;

          e = -56;
          f = 155;

        } else if (show) {

          x = 77;

          y = 134 + 3 * sin(t * 5);

          e = 48;
          f = 173;

        } else if (hide) {

          x = s * 20;
          y = 83;
          e = s * 49;
          f = 140;
        }

        const line =
          "M" + s * 26 +
          " 138 Q" + e +
          " " + f +
          " " + x +
          " " + y;

        path(line, "#485675", 22);

        path(
          line,
          fade(
            x, y,
            s * 26, 138,
            "#7483a2",
            "#c9d4ed"
          ),
          18
        );

        const a = Math.atan2(
          x - e,
          f - y
        );

        c.save();

        c.translate(x, y);

        c.rotate(a);

        path(
          "M-7 7 H7",
          "#465373",
          7
        );

        if (waving || show || hide) {

          const scale = hide
            ? 1.32
            : 1;

          c.scale(scale, scale);

          for (let i = -2; i <= 2; i++) {

            const h =
              16 - 2 * Math.abs(i);

            path(
              "M" + i * 3 +
              " -5 L" + i * 4 +
              " -" + h,
              skin,
              4
            );
          }
        }

        oval(
          0, -3, 9, 10,
          skin
        );

        oval(
          -s * 7, -2, 4, 6,
          "#ffca95"
        );

        c.restore();
      }

      if (!hide) {

        arm(1);
        arm(-1);
      }


      // ============================
      // FACE AND HAIR
      // ============================

      c.save();

      c.translate(
        8 * turn,
        76
      );

      c.rotate(
        pull
          ? .13
          : mode === "wave"
            ? -.1
            : .025 * sin(2 * t)
      );

      c.translate(0, -76);

      oval(
        -2, 73, 47, 50,
        "#2a1d28"
      );

      for (const s of [-1, 1]) {

        oval(
          43 * s, 87, 9, 13,
          "#ec956c"
        );

        oval(
          44 * s, 87, 5, 8,
          "#ce6d54"
        );
      }

      oval(
        2 * turn, 80, 43, 45,
        face
      );

      path(
        "M-45 53 Q-45 77 -36 85 L-33 65 Q-16 66 0 49 Q-7 63 -14 66 Q12 66 27 52 L41 78 L46 49 Z",
        "#39252a"
      );

      c.save();

      c.translate(
        turn * 12,
        0
      );

      c.scale(
        1 - turn * .17,
        1
      );


      // ============================
      // EYES AND GLASSES
      // ============================

      const blink =
        hide || t % 3.6 > 3.46;

      for (const s of [-1, 1]) {

        const x = 21 * s;

        oval(
          x * 1.17, 99, 9, 4,
          "#f38a73"
        );

        oval(
          x, 82, 20, 18,
          ink
        );

        oval(
          x, 82, 17, 15,
          "#ffd3a2"
        );

        if (blink) {

          path(
            "M" + (x - 8) +
            " 83 q8 -6 16 0",
            ink,
            3
          );

        } else {

          oval(
            x + turn * 4,
            82, 9, 11,
            "#fff8ea"
          );

          oval(
            x + 1 + turn * 5,
            83, 6.5, 9,
            "#462d2e"
          );

          oval(
            x + 1 + turn * 5,
            84, 5, 7,
            ink
          );

          oval(
            x - 1 + turn * 5,
            79, 2.4, 2.4,
            "white"
          );
        }

        path(
          "M" + (x - 12) +
          " 79 q3 -8 10 -8",
          "#fff9",
          2
        );
      }

      path(
        "M-3 80 Q0 77 3 80",
        ink,
        4
      );

      oval(
        0, 95, 4, 3,
        "#e88859"
      );

      path(
        "M-10 104 Q0 109 10 104 Q0 119 -10 104",
        "#732e32"
      );

      path(
        "M-6 106 Q0 108 6 106",
        "white",
        2
      );

      c.restore();


      // ============================
      // RED SIVMOR CAP
      // ============================

      oval(
        -4, 18, 7, 5,
        "#ff6164"
      );

      path(
        "M-49 62 Q-51 16 0 16 Q47 16 49 56 Q0 44 -49 62",
        red
      );

      path(
        "M-42 53 Q-38 27 -10 19 M7 19 Q29 28 29 49",
        "#ff968052",
        2
      );

      c.save();

      c.translate(
        turn * 12,
        0
      );

      c.fillStyle = "white";

      c.font = "900 24px Arial";

      c.textAlign = "center";

      c.fillText(
        "S",
        0,
        46
      );

      c.restore();

      path(
        "M-47 58 Q3 40 50 52 Q68 60 48 63 Q0 54 -47 62 Z",
        "#8b1023"
      );

      path(
        "M-46 57 Q2 43 49 51 L60 57 Q0 51 -46 60 Z",
        "#ff4540"
      );

      c.restore();


      // Cover eyes during password entry

      if (hide) {

        arm(-1);
        arm(1);
      }

      c.restore();
    }


    // ============================
    // ANIMATION SETTINGS
    // ============================

    const reduced = matchMedia(
      "(prefers-reduced-motion: reduce)"
    );

    const mobile = matchMedia(
      "(max-width:639px)"
    );

    const end = 3.5;

    let raf = 0;
    let start = 0;
    let done = false;
    let last = 0;


    // Smooth movement

    function ease(n) {

      n = Math.min(
        1,
        Math.max(0, n)
      );

      return n * n * (3 - 2 * n);
    }


    // Make login form available

    function finish(focus = false) {

      done = true;

      skip.hidden = true;

      panel.inert = false;

      panel.style.visibility = "visible";

      panel.style.transform = "none";

      if (focus) {
        id.focus();
      }
    }


    // ============================
    // MAIN ANIMATION TIMELINE
    // ============================

    function paint(t) {

      const narrow = mobile.matches;

      const w = boy.offsetWidth;

      if (!w) {

        finish();
        return;
      }

      const top = panel.offsetTop;

      const left = panel.offsetLeft;

      const restX = narrow
        ? 14
        : left - w * .96;

      const restY = narrow
        ? top - w * 1.49
        : top +
          (panel.offsetHeight - w * 1.5) / 2 +
          16;

      const center =
        (stage.clientWidth - w) / 2;

      const edge =
        d.clientWidth - stage.offsetLeft;

      const out =
        edge + w * .28 - left;

      let mode = "show";
      let msg = "";
      let x = restX;
      let y = restY;
      let turn = 0;
      let phase = 0;


      if (!done && t < end) {

        const helloX = narrow
          ? 16
          : center;

        const helloY = narrow
          ? top + 52
          : restY;


        // Step 1 - Walk into the screen

        if (t < .7) {

          mode = "walk";

          turn = 1;

          phase = t * 17;

          x =
            -stage.offsetLeft -
            w +
            (
              helloX +
              stage.offsetLeft +
              w
            ) * ease(t / .7);

          y = helloY;


        // Step 2 - Welcome the user

        } else if (t < 1.55) {

          mode = "wave";

          msg = "Hi! I’ll get the form.";

          x = helloX;
          y = helloY;


        // Step 3 - Walk towards the form

        } else if (t < 2.25) {

          mode = "walk";

          turn = 1;

          phase = (t - 1.55) * 19;

          const z = ease(
            (t - 1.55) / .7
          );

          x =
            helloX +
            (
              edge -
              w * .66 -
              helloX
            ) * z;

          y =
            helloY +
            (
              narrow
                ? top - w * .44 - helloY
                : 0
            ) * z;


        // Step 4 - Pull login panel

        } else {

          mode = "pull";

          turn = 1;

          phase = -(t - 2.25) * 16;

          const dx =
            out *
            (
              1 -
              ease((t - 2.25) / 1.25)
            );

          panel.style.visibility = "visible";

          panel.style.transform =
            "translate3d(" +
            dx +
            "px,0,0)";

          x =
            left +
            dx -
            w * .94;


          // Mobile character position

          if (narrow) {

            const z = ease(
              (t - 2.9) / .6
            );

            x =
              x * (1 - z) +
              restX * z;

            y =
              (top - w * .44) *
              (1 - z) +
              restY * z -
              27 * sin(PI * z);

            if (z > .35) {

              mode = "show";
              turn = 0;
            }
          }
        }


      // ============================
      // INTERACTIVE LOGIN BEHAVIOUR
      // ============================

      } else {

        if (!done) {
          finish();
        }


        // Login in progress

        if (submit.disabled) {

          mode = "idle";

          msg = "Signing in…";


        // Password privacy animation

        } else if (

          document.activeElement === pw ||

          pw.type === "text"

        ) {

          mode = "hide";

          msg = "I won’t peek!";


        // User ID selected

        } else if (

          document.activeElement === id

        ) {

          mode = "show";

          msg = "Enter your ID.";


        // Normal welcome position

        } else {

          mode = t < 5
            ? "wave"
            : "show";

          msg = "Here you go!";
        }
      }


      if (note.textContent !== msg) {

        note.textContent = msg;
      }

      boy.style.transform =
        "translate3d(" +
        x +
        "px," +
        y +
        "px,0)";

      draw(
        t,
        mode,
        phase,
        turn
      );
    }


    // ============================
    // OPTIMIZED ANIMATION LOOP
    // ============================

    function tick(now) {

      if (!d.open) return;

      if (
        !last ||
        now - last >= (done ? 50 : 32)
      ) {

        last = now;

        try {

          paint(
            (now - start) / 1000
          );

        } catch (error) {

          finish();

          boy.hidden = true;

          return;
        }
      }

      if (!reduced.matches) {

        raf = requestAnimationFrame(tick);
      }
    }


    // ============================
    // START LOGIN ANIMATION
    // ============================

    function begin() {

      cancelAnimationFrame(raf);

      if (!d.open) return;

      start = performance.now();

      last = 0;

      done = false;

      d.scrollTop = 0;


      // Respect reduced motion settings

      if (
        reduced.matches ||
        !boy.offsetWidth
      ) {

        finish();

        paint(6);

        return;
      }

      panel.inert = true;

      panel.style.visibility = "hidden";

      skip.hidden = false;

      skip.focus({
        preventScroll: true
      });

      tick(start);
    }


    // ============================
    // SKIP ANIMATION
    // ============================

    skip.onclick = () => {

      finish(true);

      paint(6);
    };


    // Keyboard accessibility

    d.addEventListener(
      "keydown",
      event => {

        if (
          !done &&
          event.key === "Tab"
        ) {

          event.preventDefault();

          finish(true);
        }
      }
    );


    // ============================
    // OBSERVE LOGIN OPEN AND CLOSE
    // ============================

    new MutationObserver(
      begin
    ).observe(d, {

      attributes: true,

      attributeFilter: [
        "open"
      ]
    });


    // Motion preferences

    reduced.addEventListener(
      "change",
      () => {

        if (!d.open) return;

        cancelAnimationFrame(raf);

        finish();

        last = 0;

        tick(performance.now());
      }
    );


    // Responsive layout refresh

    function still() {

      if (
        d.open &&
        reduced.matches
      ) {

        paint(6);
      }
    }

    window.addEventListener(
      "resize",
      still
    );

    d.addEventListener(
      "focusin",
      still
    );


    // Password and login state changes

    const changes = new MutationObserver(
      still
    );

    changes.observe(pw, {

      attributes: true,

      attributeFilter: [
        "type"
      ]
    });

    changes.observe(submit, {

      attributes: true,

      attributeFilter: [
        "disabled"
      ]
    });


    if (d.open) {
      begin();
    }
  }


  // ============================
  // INITIALIZE
  // ============================

  if (

    document.readyState === "loading" ||

    (
      document.readyState === "interactive" &&
      !document.querySelector(
        ".sv-login-modal"
      )
    )

  ) {

    document.addEventListener(
      "DOMContentLoaded",
      setup,
      { once: true }
    );

  } else {

    setup();
  }

})();
