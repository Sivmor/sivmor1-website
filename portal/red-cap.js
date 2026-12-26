(() => {
  "use strict";

  // =============================
  // SIVMOR RED CAP ANIMATION
  // =============================

  const duration = 4200;

  const key = "sv_red_cap_once";

  const expiry = "sivmor_session_expiry";

  const dashboard =
    document.getElementById("sv-dashboard");

  const reduce = matchMedia(
    "(prefers-reduced-motion: reduce)"
  );


  // =============================
  // LOGIN PAGE INTEGRATION
  // =============================

  if (!dashboard) {

    document.addEventListener(
      "submit",

      event => {

        if (
          event.target.id !== "sv-login-form"
        ) return;

        try {

          const box = selector => {

            const r = document
              .querySelector(selector)
              ?.getBoundingClientRect();

            return r && r.width
              ? [
                  r.left,
                  r.top,
                  r.width,
                  r.height
                ]
              : null;
          };

          sessionStorage.setItem(

            key,

            JSON.stringify({

              at: Date.now(),

              before:
                sessionStorage.getItem(expiry),

              size: [
                innerWidth,
                innerHeight
              ],

              boy: box(
                "#svMotion .sv-boy"
              ),

              card: box(
                "#svMotion .sv-panel"
              )

            })
          );

        } catch (error) {
          // Keep normal login working.
        }
      },

      true
    );

    return;
  }


  // =============================
  // CHECK NEW LOGIN SESSION
  // =============================

  let entry;

  try {

    const ticket =
      sessionStorage.getItem(key);

    sessionStorage.removeItem(key);

    if (!ticket || reduce.matches) return;

    entry = JSON.parse(ticket);

    const now = Date.now();

    const until =
      sessionStorage.getItem(expiry);

    const nav =
      performance.getEntriesByType(
        "navigation"
      )[0];

    if (

      (nav && nav.type !== "navigate") ||

      !entry ||

      !(
        now - entry.at >= 0 &&
        now - entry.at < 90000
      ) ||

      !until ||

      until === entry.before ||

      !(Number(until) > now)

    ) return;

  } catch (error) {

    return;
  }


  // =============================
  // CHECK DASHBOARD STATUS
  // =============================

  const loading =
    document.getElementById("sv-loading");

  function ready() {

    return (

      !dashboard.closest("[hidden]") &&

      dashboard.getClientRects().length > 0 &&

      getComputedStyle(dashboard)
        .visibility !== "hidden" &&

      (
        !loading ||
        loading.hidden ||
        !loading.getClientRects().length
      )

    );
  }


  play();


  // =============================
  // CREATE SUCCESS ANIMATION
  // =============================

  function play() {

    if (
      document.getElementById("sv-red-cap")
    ) return;

    const html = document.documentElement;

    const dialog =
      document.createElement("dialog");

    if (!dialog.showModal) return;

    dialog.id = "sv-red-cap";

    dialog.setAttribute(
      "aria-label",
      "Opening dashboard"
    );

    dialog.innerHTML = `

      <div class="rc-sky">

        <div
          class="rc-card"
          aria-hidden="true"
        >

          <div class="rc-inner">

            <b>SiVMOR</b>

            <small>GADGETS</small>

            <strong>Welcome Back</strong>

            <div class="rc-line">
              User ID
            </div>

            <div class="rc-mask">
              ••••••••••
            </div>

            <div class="rc-line">
              Password
            </div>

            <div class="rc-mask">
              ••••••••
            </div>

            <div class="rc-ok">
              Signing in…
            </div>

          </div>

        </div>

      </div>

      <div
        class="rc-pieces"
        aria-hidden="true"
      ></div>

      <div
        class="rc-actor"
        aria-hidden="true"
      >

        <canvas
          width="500"
          height="750"
        ></canvas>

        <span style="opacity:0">
          You’re in!
        </span>

      </div>

      <button type="button">
        Skip animation
      </button>

    `;


    // =============================
    // ANIMATION DESIGN
    // =============================

    const css =
      document.createElement("style");

    css.textContent = `

      html.sv-red-active {
        overflow: hidden !important;
      }

      html.sv-red-active body {

        translate:
          var(--sv-red-offset, 100vw)
          0 !important;

        transition: none !important;
      }

      #sv-red-cap {
        position: fixed;
        inset: 0;
        margin: 0;
        padding: 0;
        width: 100%;
        height: 100vh;
        height: 100dvh;
        max-width: none;
        max-height: none;
        border: 0;
        border-radius: 0;
        overflow: hidden;
        background: transparent;
        box-shadow: none;
        color: #f3f7ff;

        font:
          500 14px/1.4
          Poppins, Arial, sans-serif;
      }

      #sv-red-cap::backdrop {
        background: transparent;
        backdrop-filter: none;
      }

      #sv-red-cap * {
        box-sizing: border-box;
      }


      /* DARK BACKGROUND */

      #sv-red-cap .rc-sky {
        position: absolute;
        inset: 0;

        background:
          radial-gradient(
            ellipse at 54% 52%,
            #101a38,
            #070b17 45%,
            #030409 85%
          );

        clip-path:
          inset(
            0
            calc(
              100% -
              var(--sv-red-offset, 100vw)
            )
            0
            0
          );
      }


      /* LOGIN EXIT CARD */

      #sv-red-cap .rc-card {
        position: absolute;
        border: 2px solid #609cff;
        border-radius: 26px;
        padding: 10px;
        background: #090d19;

        box-shadow:
          0 0 30px #337aff35;
      }

      #sv-red-cap .rc-inner {

        background:
          linear-gradient(
            145deg,
            #191d2b,
            #101320
          );

        padding: 5% 7%;
        height: 100%;
        display: flex;
        flex-direction: column;
        justify-content: space-evenly;
        border-radius: 16px;
        text-align: center;
      }

      #sv-red-cap .rc-inner b {
        font-size: 19px;
        font-weight: 800;
      }

      #sv-red-cap small {
        font-size: 9px;
        letter-spacing: 3px;
        color: #91b7ff;
      }

      #sv-red-cap strong {
        font-size: 24px;
        margin: 8px 0;
      }

      #sv-red-cap .rc-line {
        text-align: left;
        font-size: 13px;
      }

      #sv-red-cap .rc-mask,
      #sv-red-cap .rc-ok {
        background: #0a0e19;
        padding: 10px 14px;
        border-radius: 10px;
        text-align: left;
        border: 1px solid #333b51;
        letter-spacing: 2px;
      }

      #sv-red-cap .rc-ok {

        background:
          linear-gradient(
            110deg,
            #317ff9,
            #294ae2
          );

        text-align: center;
        letter-spacing: 0;
        font-weight: 600;
        margin-top: 7px;
      }


      /* CHARACTER */

      #sv-red-cap .rc-actor,
      #sv-red-cap .rc-pieces i {
        position: absolute;
        left: 0;
        top: 0;
        pointer-events: none;
      }

      #sv-red-cap canvas {
        display: block;
        width: 100%;
        height: auto;
      }


      /* CHARACTER MESSAGE */

      #sv-red-cap .rc-actor span {
        position: absolute;
        bottom: 100%;
        left: 50%;
        transform: translateX(-50%);
        border: 1px solid #435e8a;
        padding: 9px 17px;
        border-radius: 25px;
        white-space: nowrap;
        background: #17223a;
        box-shadow: 0 5px 18px #0004;
      }

      #sv-red-cap .rc-actor span:after {
        content: "";
        position: absolute;
        bottom: -6px;
        left: 44%;
        width: 10px;
        height: 10px;
        transform: rotate(45deg);
        border: solid #435e8a;
        border-width: 0 1px 1px 0;
        background: inherit;
      }


      /* CONFETTI */

      #sv-red-cap .rc-pieces i {
        opacity: 0;
        width: 6px;
        height: 10px;
        border-radius: 2px;
      }


      /* SKIP BUTTON */

      #sv-red-cap button {
        position: absolute;
        right: 16px;
        top: max(12px, env(safe-area-inset-top));

        transform:
          translateX(
            calc(
              var(--sv-red-offset, 100vw)
              - 100vw
            )
          );

        min-height: 44px;
        padding: 0 16px;
        border-radius: 24px;
        border: 1px solid #42557a;
        background: #111b30;
        color: #e7efff;

        font:
          500 13px
          Poppins, Arial, sans-serif;

        cursor: pointer;
      }

    `;


    // =============================
    // CHARACTER ENGINE
    // =============================

    const get = selector =>
      dialog.querySelector(selector);

    const card = get(".rc-card");

    const actor = get(".rc-actor");

    const talk = get(".rc-actor span");

    const c = get("canvas")
      .getContext("2d");

    if (!c) return;

    c.scale(2.5, 2.5);


    const sin = Math.sin;
    const PI = Math.PI;


    function fade(
      x1, y1, x2, y2,
      ...colors
    ) {

      const g =
        c.createLinearGradient(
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
        x, y, w, h,
        0, 0, 2 * PI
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


    // =============================
    // CHARACTER COLORS
    // =============================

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


    // =============================
    // DRAW RED CAP CHARACTER
    // =============================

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


      // Shadow

      oval(
        0, 283, 79, 9,
        "#4678ff20"
      );

      oval(
        0, 282, 59, 5,
        "#020613"
      );


      // =============================
      // WALKING LEGS
      // =============================

      for (const side of [1, -1]) {

        const x = side * (
          15 +
          stride * (pull ? 17 : 26)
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

        path(
          leg,
          "#0e1222",
          24
        );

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


        // Shoes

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


      // =============================
      // BACKPACK AND HOODIE
      // =============================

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


      // =============================
      // HAND MOVEMENTS
      // =============================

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

          x = s * (
            14 - 58 * stride
          );

          y =
            176 -
            23 * Math.abs(stride);

          e = s * (
            21 - 32 * stride
          );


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

          x =
            -68 +
            sin(t * 16) * 12;

          y =
            90 +
            sin(t * 13) * 5;

          e = -56;

          f = 155;


        } else if (show) {

          x = 77;

          y =
            134 +
            3 * sin(t * 5);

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


        path(
          line,
          "#485675",
          22
        );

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


        if (
          waving ||
          show ||
          hide
        ) {

          const scale = hide
            ? 1.32
            : 1;

          c.scale(scale, scale);

          for (
            let i = -2;
            i <= 2;
            i++
          ) {

            const h =
              16 -
              2 * Math.abs(i);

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


      // =============================
      // FACE AND HAIR
      // =============================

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
        2 * turn,
        80, 43, 45,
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


      // =============================
      // EYES AND GLASSES
      // =============================

      const blink =
        hide || t % 3.6 > 3.46;

      for (const s of [-1, 1]) {

        const x = 21 * s;

        oval(
          x * 1.17,
          99, 9, 4,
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


      // Smile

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


      // =============================
      // RED SIVMOR CAP
      // =============================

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


      if (hide) {

        arm(-1);

        arm(1);
      }

      c.restore();
    }


    // =============================
    // SMOOTH MOTION CALCULATIONS
    // =============================

    const mix = (a, b, u) =>
      a + (b - a) * u;


    const ramp = (t, a, b) =>

      Math.max(

        0,

        Math.min(
          1,
          (t - a) / (b - a)
        )
      );


    function ease(t, a, b) {

      const f = ramp(t, a, b);

      return f * f * (3 - 2 * f);
    }


    const shift = (x, y) =>

      "translate3d(" +

      x + "px," +

      y + "px,0)";


    // =============================
    // CONFETTI CELEBRATION
    // =============================

    const colors = [

      "#ffcb5c",

      "#8ec5ff",

      "#ff5768",

      "#75efd8",

      "#9b8cff"
    ];


    const pieces = Array.from(

      {
        length: 36
      },

      (_, i) => {

        const el =
          document.createElement("i");

        el.style.background =
          colors[i % 5];

        get(".rc-pieces").append(el);

        return el;
      }
    );


    // =============================
    // ANIMATION CLEANUP
    // =============================

    let frame;

    let limit;

    let watcher;

    let ended = false;


    function finish() {

      if (ended) return;

      ended = true;

      watcher?.disconnect();

      clearTimeout(limit);

      cancelAnimationFrame(frame);

      html.classList.remove(
        "sv-red-active"
      );

      html.style.removeProperty(
        "--sv-red-offset"
      );

      window.removeEventListener(
        "pagehide",
        finish
      );

      window.removeEventListener(
        "resize",
        resize
      );

      if (dialog.open) {
        dialog.close();
      }

      dialog.remove();

      css.remove();
    }


    // =============================
    // MOBILE SCREEN MANAGEMENT
    // =============================

    let w;
    let h;

    function resize() {

      if (

        Math.abs(innerWidth - w) > 60 ||

        innerHeight < 315

      ) {

        return finish();
      }

      w = innerWidth;
      h = innerHeight;
    }


    // =============================
    // START ANIMATION SCREEN
    // =============================

    try {

      document.head.append(css);

      document.body.append(dialog);

      dialog.showModal();


      w = innerWidth;

      h = innerHeight;


      if (h < 315) {

        return finish();
      }


      html.classList.add(
        "sv-red-active"
      );


      get("button").onclick = finish;

      dialog.oncancel = finish;

      dialog.onclose = finish;


      window.addEventListener(
        "pagehide",
        finish
      );

      window.addEventListener(
        "resize",
        resize
      );


      // Safety timeout

      limit = setTimeout(
        finish,
        12000
      );


      // Previous login form position

      const same =

        Math.abs(
          w - entry.size[0]
        ) < 50 &&

        Math.abs(
          h - entry.size[1]
        ) < 130;


      const [x0, y0, s0] =

        (same && entry.boy) ||

        [
          w / 2 - 67,
          h / 2 - 100,
          134
        ];


      if (

        same &&

        entry.card &&

        entry.card[3] > 340

      ) {

        const [x, y, a, b] =
          entry.card;

        Object.assign(

          card.style,

          {

            left: x + "px",

            top: y + "px",

            width: a + "px",

            height: b + "px"
          }
        );

      } else {

        card.remove();
      }


      actor.style.width =
        s0 + "px";

      actor.style.transform =
        shift(x0, y0);


      draw(
        0,
        "hide",
        0,
        0
      );


      let start;


      // =============================
      // WAIT FOR SUCCESSFUL LOGIN
      // =============================

      function begin() {

        if (
          ended ||
          start !== undefined
        ) return;


        if (!ready()) {

          if (

            loading &&

            /error|unable|failed|expired|try again/i
              .test(loading.textContent)

          ) {

            finish();
          }

          return;
        }


        watcher.disconnect();

        clearTimeout(limit);


        limit = setTimeout(
          finish,
          duration + 1200
        );


        dialog.setAttribute(

          "aria-label",

          "Login successful. Opening dashboard."
        );


        const ok = get(".rc-ok");

        if (ok) {

          ok.textContent =
            "✓  Signed in";
        }


        start = performance.now();

        animate(start);
      }


      // =============================
      // MAIN SLOW MOTION ANIMATION
      // =============================

      function animate(now) {

        try {

          const p = Math.max(

            0,

            (now - start) / duration
          );


          if (

            p >= 1 ||

            reduce.matches ||

            dashboard.hidden ||

            !dialog.open

          ) {

            return finish();
          }


          const size = Math.min(

            218,

            w * .44,

            (h - 135) / 1.5
          );


          const midX =
            (w - size) / 2;

          const midY =
            (h - size * 1.5) / 2 +
            24;


          // Character walks to centre

          const enter = ease(
            p,
            .03,
            .31
          );


          // Login form moves away

          const exit = ease(
            p,
            .005,
            .265
          );


          // Character runs towards dashboard

          const run = ease(
            p,
            .482,
            .61
          );


          // Pull the real dashboard

          const edge =

            w *

            (
              1 -
              ease(
                p,
                .61,
                .985
              )
            );


          const scale = mix(

            s0,

            size,

            enter
          );


          const x = mix(

            mix(
              x0,
              midX,
              enter
            ),

            edge - scale * .94,

            run
          );


          const y =

            mix(
              y0,
              midY,
              enter
            ) -

            21 * sin(
              PI * enter
            );


          // Actual dashboard movement

          html.style.setProperty(

            "--sv-red-offset",

            edge + "px"
          );


          // Login card exit

          card.style.transform =

            shift(

              -w * .57 * exit,

              0

            ) +

            " scale(" +

            (1 - .09 * exit) +

            ")";


          card.style.opacity =
            1 - exit;


          // Character positioning

          actor.style.width =
            scale + "px";

          actor.style.transform =
            shift(x, y);


          actor.style.opacity =

            1 -

            ease(
              p,
              .931,
              .992
            );


          // Welcome message

          talk.style.opacity =

            ease(
              p,
              .22,
              .28
            ) *

            (
              1 -

              ease(
                p,
                .437,
                .50
              )
            );


          // Character actions

          const mode =

            p < .04
              ? "show"

              : p < .225
                ? "walk"

                : p < .487
                  ? "wave"

                  : p < .601
                    ? "walk"

                    : "pull";


          const phase =

            p < .6

              ? p * 39.9

              : -(p - .6) * 42;


          draw(

            p * 2.1,

            mode,

            phase,

            mode === "walk" ||
            mode === "pull"

              ? 1
              : 0
          );


          // =============================
          // CONFETTI MOVEMENT
          // =============================

          const t = ramp(

            p,

            .165,

            .625
          );


          const r = Math.min(

            w * .49,

            245
          );


          pieces.forEach((el, i) => {

            const a =

              i * 2 * PI /

              pieces.length;


            const m =

              (i * 7 % 17) / 17;


            const j =

              (i * 29 % 23) / 23;


            const u = ramp(

              t,

              m * .14,

              m * .14 + .86
            );


            const k =

              1 -

              (1 - u) ** 2;


            el.style.opacity =

              ease(
                u,
                0,
                .13
              ) *

              (
                1 -

                ease(
                  u,
                  .52,
                  1
                )
              );


            if (

              u <= 0 ||

              u >= 1

            ) return;


            const dx =

              Math.cos(a) *

              r *

              (.70 + .30 * m) *

              k;


            const dy =

              -r *

              (.30 + j * .96) *

              k +

              u * u * r * 1.9;


            el.style.transform =

              shift(

                w / 2 + dx,

                h / 2 - 33 + dy

              ) +

              " rotate(" +

              (i * 21 + u * 310) +

              "deg)";
          });


          frame = requestAnimationFrame(
            animate
          );


        } catch (error) {

          finish();
        }
      }


      // =============================
      // WATCH DASHBOARD VERIFICATION
      // =============================

      watcher = new MutationObserver(
        begin
      );


      const opts = {

        attributes: true,

        attributeFilter: [

          "hidden",

          "class",

          "style"

        ]
      };


      watcher.observe(

        dashboard,

        opts
      );


      if (loading) {

        watcher.observe(

          loading,

          {

            ...opts,

            childList: true,

            characterData: true,

            subtree: true
          }
        );
      }


      begin();


    } catch (error) {

      finish();
    }
  }

})();
