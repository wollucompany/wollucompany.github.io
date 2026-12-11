/* ============================================================
 * 월루 컴퍼니 — DECO2 / PART B
 * Three.js r128
 *
 * B-00. 추가 공통 유틸리티
 * B-01. 모니터 3종
 * B-02. 키보드 / 노트북
 * B-03. TV / 스피커 2종 / 게이밍 PC
 * B-04. 음료 및 음식
 * B-05. 사무용 소품 및 조명
 * B-06. 피규어 및 장식품
 * B-07. 미니 식물 및 어항
 * B-08. 시계 / 게임패드 / 헤드폰
 *
 * 총 29종
 *
 * 반드시 PART A → PART B → PART C 순서로 배치.
 * PART C의 fishbowl은 이번 파트 모델을 덮어씀.
 * tv_wall은 PART C에서 등록하므로 여기서는 중복하지 않음.
 *
 * PART C의 jet 내부에서 선언되지 않은 silver를
 * 사용하는 부분은 metal(C.silver)로 교체할 것.
 *
 * 기존 window.DECO2.make(id) 계약 유지.
 * 기존 window.__DECO2_UTIL 재사용.
 *
 * +Y = 위 / +Z = 정면
 * top 소품 원점 = 소품 바닥 중앙
 *
 * 외부 이미지 및 모델 사용 없음.
 * 실제 게임 환경의 렌더링 및 삼각형 수 검증은 미실시.
 * ============================================================ */

(function () {
    "use strict";

    const U = window.__DECO2_UTIL;

    if (!U) {
        throw new Error("DECO2 PART B requires PART A.");
    }

    const {
        T, PI, TAU, C,
        V, clamp, shade, seeded,
        group, cachedGeo,
        mat, matte, metal, plastic, glow, glass,
        texture, labelTexture,
        wood, fabric, leather, brushed,
        roundedGeo,
        mesh, box, rb, sphere, cyl,
        rod, beam, torus, tube, lathe,
        plane, extrude, label,
        screw, handle, foot,
        register
    } = U;

    /* ========================================================
     * B-00. COMMON UTILITIES
     * ======================================================== */

    function disk(
        g, radius, depth,
        x, y, z, material,
        seg, shadow
    ) {
        const m = cyl(
            g,
            radius, radius, depth,
            x, y, z,
            material,
            seg || 16,
            shadow
        );

        m.rotation.x = PI / 2;

        return m;
    }

    function sideDisk(
        g, radius, depth,
        x, y, z, material,
        seg
    ) {
        const m = cyl(
            g,
            radius, radius, depth,
            x, y, z,
            material,
            seg || 16
        );

        m.rotation.z = PI / 2;

        return m;
    }

    function horizontalPlane(
        g, w, d,
        x, y, z,
        material
    ) {
        const m = plane(
            g,
            w, d,
            x, y, z,
            material
        );

        m.rotation.x = -PI / 2;

        return m;
    }

    function ellipse(
        g, rx, ry, rz,
        x, y, z,
        material,
        rzAngle, rxAngle,
        seg, shadow
    ) {
        const m = sphere(
            g,
            rx, ry, rz,
            x, y, z,
            material,
            seg || 8,
            shadow
        );

        m.rotation.z = rzAngle || 0;
        m.rotation.x = rxAngle || 0;

        return m;
    }

    function poly(
        g, key, points,
        depth, x, y, z,
        material, bevel, shadow
    ) {
        const shape = new T.Shape();

        shape.moveTo(
            points[0][0],
            points[0][1]
        );

        for (let i = 1; i < points.length; i++) {
            shape.lineTo(
                points[i][0],
                points[i][1]
            );
        }

        shape.closePath();

        return extrude(
            g,
            "partB_" + key,
            shape,
            depth,
            bevel || 0,
            x, y, z,
            material,
            shadow
        );
    }

    function roundRect(ctx, x, y, w, h, r) {
        r = Math.min(r, w / 2, h / 2);

        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + w - r, y);

        ctx.quadraticCurveTo(
            x + w, y,
            x + w, y + r
        );

        ctx.lineTo(x + w, y + h - r);

        ctx.quadraticCurveTo(
            x + w, y + h,
            x + w - r, y + h
        );

        ctx.lineTo(x + r, y + h);

        ctx.quadraticCurveTo(
            x, y + h,
            x, y + h - r
        );

        ctx.lineTo(x, y + r);

        ctx.quadraticCurveTo(
            x, y,
            x + r, y
        );

        ctx.closePath();
    }

    function text(
        ctx, value,
        x, y, size,
        color, weight, align
    ) {
        ctx.font =
            (weight || "bold") +
            " " + size + "px " +
            "'Malgun Gothic', Arial, sans-serif";

        ctx.fillStyle = color || "#ffffff";
        ctx.textAlign = align || "center";
        ctx.textBaseline = "middle";

        ctx.fillText(
            String(value),
            x, y
        );
    }

    function screenMaterial(tex, intensity) {
        return mat(0xffffff, {
            map: tex,
            emissive: 0xffffff,
            emissiveIntensity:
                intensity === undefined ? 0.45 : intensity,
            shininess: 25,
            specular: 0x222222
        });
    }

    /*
     * 화면은 텍스처의 UI를 유지하면서
     * 환경 조명과 별개로 약하게 발광.
     */
    function displayMaterial(tex, intensity) {
        return screenMaterial(tex, intensity);
    }

    function imageMaterial(tex, transparent) {
        return mat(0xffffff, {
            map: tex,
            shininess: 4,
            transparent: !!transparent,
            depthWrite: !transparent
        });
    }

    function topLabel(
        g, key, lines,
        w, d, x, y, z,
        opt
    ) {
        const p = label(
            g,
            key, lines,
            w, d,
            x, y, z,
            opt
        );

        p.rotation.x = -PI / 2;

        return p;
    }

    /* --------------------------------------------------------
     * 화면 UI 텍스처
     *
     * office: 사무용 문서
     * chart: 업무용 통계
     * code: 코딩 화면
     * gaming: 게이밍 화면
     * laptop: 메일 및 작업 관리
     * retro: 레트로 방송
     * -------------------------------------------------------- */

    function displayTexture(mode) {
        return texture(
            "partB_display_" + mode,
            512, 256,
            function (ctx, w, h) {
                const rnd = seeded(8521);

                ctx.fillStyle = "#243347";
                ctx.fillRect(0, 0, w, h);

                if (mode === "gaming") {
                    const grad = ctx.createLinearGradient(
                        0, 0, w, h
                    );

                    grad.addColorStop(0, "#19273e");
                    grad.addColorStop(0.5, "#59497c");
                    grad.addColorStop(1, "#bb767e");

                    ctx.fillStyle = grad;
                    ctx.fillRect(0, 0, w, h);

                    /*
                     * 게임 풍경.
                     */
                    for (let j = 0; j < 4; j++) {
                        ctx.beginPath();
                        ctx.moveTo(0, h);

                        const y = 105 + j * 31;

                        ctx.lineTo(0, y);

                        for (let x = 0; x <= w; x += 48) {
                            ctx.lineTo(
                                x,
                                y +
                                Math.sin(x * 0.021 + j) * 20 -
                                rnd() * 26
                            );
                        }

                        ctx.lineTo(w, h);
                        ctx.closePath();

                        ctx.fillStyle = [
                            "#636080",
                            "#444967",
                            "#324054",
                            "#202e42"
                        ][j];

                        ctx.fill();
                    }

                    ctx.fillStyle = "#f4d4a0";
                    ctx.beginPath();
                    ctx.arc(375, 67, 31, 0, TAU);
                    ctx.fill();

                    ctx.fillStyle =
                        "rgba(20,24,42,0.72)";

                    roundRect(
                        ctx, 12, 12, 134, 39, 6
                    );

                    ctx.fill();

                    ctx.fillStyle = "#79cda8";
                    ctx.fillRect(21, 22, 111, 7);

                    ctx.fillStyle = "#75a7e3";
                    ctx.fillRect(21, 35, 86, 6);

                    ctx.strokeStyle =
                        "rgba(220,235,250,0.8)";

                    ctx.lineWidth = 2;

                    ctx.beginPath();
                    ctx.moveTo(247, 128);
                    ctx.lineTo(265, 128);
                    ctx.moveTo(256, 119);
                    ctx.lineTo(256, 137);
                    ctx.stroke();

                    for (let i = 0; i < 6; i++) {
                        ctx.fillStyle =
                            "rgba(18,25,42,0.78)";

                        roundRect(
                            ctx,
                            157 + i * 34,
                            215, 30, 30, 4
                        );

                        ctx.fill();

                        ctx.fillStyle = [
                            "#d6ac72",
                            "#7dbda6",
                            "#90add3"
                        ][i % 3];

                        ctx.fillRect(
                            167 + i * 34,
                            222,
                            10, 15
                        );
                    }

                    text(
                        ctx,
                        "WOLLOO WORLD",
                        256, 20,
                        13,
                        "#d9e6ee"
                    );

                    return;
                }

                if (mode === "retro") {
                    const sky = ctx.createLinearGradient(
                        0, 0, 0, h
                    );

                    sky.addColorStop(0, "#81b8cd");
                    sky.addColorStop(1, "#eddfb7");

                    ctx.fillStyle = sky;
                    ctx.fillRect(0, 0, w, h);

                    ctx.fillStyle = "#f9e3a3";
                    ctx.beginPath();
                    ctx.arc(391, 64, 35, 0, TAU);
                    ctx.fill();

                    for (let j = 0; j < 3; j++) {
                        ctx.beginPath();
                        ctx.moveTo(0, h);

                        ctx.lineTo(0, 110 + j * 32);

                        for (let x = 0; x <= w; x += 64) {
                            ctx.lineTo(
                                x,
                                118 + j * 32 -
                                rnd() * 65
                            );
                        }

                        ctx.lineTo(w, h);
                        ctx.closePath();

                        ctx.fillStyle = [
                            "#789b94",
                            "#658976",
                            "#486b5c"
                        ][j];

                        ctx.fill();
                    }

                    ctx.fillStyle =
                        "rgba(28,38,45,0.65)";

                    ctx.fillRect(0, 214, w, 42);

                    text(
                        ctx,
                        "오늘도 좋은 하루!",
                        256, 235,
                        24, "#ffffff"
                    );

                    ctx.fillStyle = "#f2e1b4";
                    ctx.fillRect(412, 10, 88, 26);

                    text(
                        ctx,
                        "WL TV",
                        456, 23,
                        17, "#546b62"
                    );

                    for (let y = 0; y < h; y += 4) {
                        ctx.fillStyle =
                            "rgba(0,0,0,0.07)";

                        ctx.fillRect(0, y, w, 1);
                    }

                    return;
                }

                if (mode === "code") {
                    ctx.fillStyle = "#222731";
                    ctx.fillRect(0, 0, w, h);

                    ctx.fillStyle = "#303744";
                    ctx.fillRect(0, 0, w, 24);

                    text(
                        ctx,
                        "workspace / main.js",
                        14, 12,
                        13, "#bbc9d5",
                        "normal", "left"
                    );

                    ctx.fillStyle = "#292f39";
                    ctx.fillRect(0, 24, 104, h - 24);

                    const files = [
                        "project",
                        "assets",
                        "models",
                        "main.js",
                        "config.js",
                        "index.html"
                    ];

                    files.forEach(function (name, i) {
                        text(
                            ctx,
                            name,
                            13, 39 + i * 22,
                            12,
                            i === 3
                                ? "#a6d8c1"
                                : "#a4b1bf",
                            "normal",
                            "left"
                        );
                    });

                    const lines = [
                        "const scene = new Scene();",
                        "function update(dt) {",
                        "  player.position.y = 0;",
                        "  renderer.render(scene);",
                        "}",
                        "",
                        "const ready = true;",
                        "startGame();"
                    ];

                    lines.forEach(function (line, i) {
                        text(
                            ctx,
                            i + 1,
                            126,
                            43 + i * 23,
                            11,
                            "#798595"
                        );

                        text(
                            ctx,
                            line,
                            146,
                            43 + i * 23,
                            13,
                            [
                                "#c9a0d8",
                                "#92c8a6",
                                "#9dbde6",
                                "#e3ca9c"
                            ][i % 4],
                            "normal",
                            "left"
                        );
                    });

                    ctx.fillStyle = "#456d76";
                    ctx.fillRect(0, 240, w, 16);

                    return;
                }

                /*
                 * 공통 오피스 UI.
                 */
                ctx.fillStyle = "#e5ebef";
                ctx.fillRect(0, 0, w, h);

                ctx.fillStyle = "#527f70";
                ctx.fillRect(0, 0, w, 28);

                text(
                    ctx,
                    mode === "chart"
                        ? "WOLLOO ANALYTICS"
                        : "WOLLOO OFFICE",
                    16, 14,
                    15,
                    "#ffffff",
                    "bold",
                    "left"
                );

                ctx.fillStyle = "#f7f8f6";
                ctx.fillRect(8, 36, w - 16, h - 52);

                ctx.fillStyle = "#d4dddf";
                ctx.fillRect(8, 36, 94, h - 52);

                const menu = [
                    "Home",
                    "Reports",
                    "Projects",
                    "Schedule",
                    "Settings"
                ];

                menu.forEach(function (item, i) {
                    if (i === 0) {
                        ctx.fillStyle = "#a7c4b7";

                        roundRect(
                            ctx,
                            15, 43,
                            80, 25, 4
                        );

                        ctx.fill();
                    }

                    text(
                        ctx,
                        item,
                        25, 55 + i * 30,
                        12, "#49635e",
                        "normal",
                        "left"
                    );
                });

                if (mode === "chart") {
                    text(
                        ctx,
                        "Weekly Performance",
                        119, 54,
                        18, "#48635d",
                        "bold", "left"
                    );

                    for (let i = 0; i < 4; i++) {
                        ctx.strokeStyle = "#d3dfdb";

                        ctx.beginPath();
                        ctx.moveTo(126, 88 + i * 35);
                        ctx.lineTo(340, 88 + i * 35);
                        ctx.stroke();
                    }

                    for (let i = 0; i < 7; i++) {
                        const bh = 22 + rnd() * 102;

                        ctx.fillStyle =
                            i % 2
                                ? "#79ad95"
                                : "#557e73";

                        ctx.fillRect(
                            132 + i * 30,
                            200 - bh,
                            19, bh
                        );
                    }

                    const parts = [
                        [0, 0.39, "#5e8c7c"],
                        [0.39, 0.73, "#e0bd80"],
                        [0.73, 1, "#8ba9c6"]
                    ];

                    parts.forEach(function (p) {
                        ctx.strokeStyle = p[2];
                        ctx.lineWidth = 26;

                        ctx.beginPath();

                        ctx.arc(
                            421, 139, 49,
                            p[0] * TAU,
                            p[1] * TAU
                        );

                        ctx.stroke();
                    });

                    text(
                        ctx,
                        "87%",
                        421, 139,
                        23, "#53665f"
                    );
                } else if (mode === "laptop") {
                    text(
                        ctx,
                        "INBOX",
                        118, 54,
                        19, "#52736c",
                        "bold", "left"
                    );

                    for (let i = 0; i < 5; i++) {
                        const y = 70 + i * 30;

                        ctx.fillStyle =
                            i % 2
                                ? "#ecf2ee"
                                : "#f4f6f3";

                        ctx.fillRect(114, y, 378, 27);

                        ctx.fillStyle = [
                            "#87ad9d",
                            "#bba17e",
                            "#91a6bc"
                        ][i % 3];

                        ctx.beginPath();
                        ctx.arc(130, y + 13, 9, 0, TAU);
                        ctx.fill();

                        ctx.fillStyle = "#687e79";
                        ctx.fillRect(147, y + 7, 90, 5);

                        ctx.fillStyle = "#bdccc7";
                        ctx.fillRect(
                            147, y + 17,
                            175 + rnd() * 105,
                            3
                        );
                    }
                } else {
                    text(
                        ctx,
                        "업무 현황 보고서",
                        120, 54,
                        18, "#49665e",
                        "bold", "left"
                    );

                    const col = [110, 228, 320, 410, 502];

                    for (let j = 0; j < 7; j++) {
                        ctx.fillStyle =
                            j === 0
                                ? "#c7ddd1"
                                : j % 2
                                    ? "#f3f6f1"
                                    : "#e7eee8";

                        ctx.fillRect(
                            110,
                            74 + j * 22,
                            392, 21
                        );

                        for (let i = 0; i < 4; i++) {
                            ctx.strokeStyle = "#d7e1da";

                            ctx.strokeRect(
                                col[i],
                                74 + j * 22,
                                col[i + 1] - col[i],
                                22
                            );

                            ctx.fillStyle =
                                j === 0
                                    ? "#6e8f80"
                                    : "#a2b4aa";

                            ctx.fillRect(
                                col[i] + 10,
                                81 + j * 22,
                                21 + rnd() * 36,
                                5
                            );
                        }
                    }
                }

                ctx.fillStyle = "#43564f";
                ctx.fillRect(0, 241, w, 15);

                for (let i = 0; i < 5; i++) {
                    ctx.fillStyle = [
                        "#91bfa7",
                        "#d7c38f",
                        "#93aeca"
                    ][i % 3];

                    ctx.fillRect(
                        8 + i * 20,
                        244, 12, 9
                    );
                }

                text(
                    ctx,
                    "17:59",
                    488, 248,
                    10, "#e3e8df"
                );
            },
            { srgb: true }
        );
    }

    /* ========================================================
     * B-01. MONITORS
     * ======================================================== */

    function monitorStand(
        g, x,
        neckHeight,
        footW, footD,
        color
    ) {
        const baseMat = plastic(color);

        rb(
            g,
            footW, 0.036, footD,
            0.016,
            x, 0.018, -0.035,
            baseMat,
            true
        );

        rb(
            g,
            footW * 0.76, 0.007, footD * 0.72,
            0.003,
            x, 0.0395, -0.035,
            plastic(shade(color, 1.25))
        );

        rb(
            g,
            0.076, neckHeight, 0.076,
            0.017,
            x,
            0.036 + neckHeight / 2,
            -0.068,
            baseMat,
            true
        );

        rb(
            g,
            0.14, 0.095, 0.065,
            0.017,
            x,
            0.036 + neckHeight,
            -0.018,
            baseMat
        );
    }

    function monitorPanel(
        g,
        w, h, depth,
        screenMode,
        opt
    ) {
        opt = opt || {};

        const bodyColor =
            opt.color === undefined
                ? 0x303640
                : opt.color;

        const border = opt.border || 0.018;

        rb(
            g,
            w, h, depth,
            0.018,
            0, 0, 0,
            plastic(bodyColor),
            true,
            2
        );

        rb(
            g,
            w - border,
            h - border,
            0.009,
            0.004,
            0, 0, depth / 2,
            C.black
        );

        plane(
            g,
            w - border * 2,
            h - border * 2 - 0.011,
            0, 0.005, depth / 2 + 0.006,
            displayMaterial(
                displayTexture(screenMode),
                0.25
            )
        );

        /*
         * 전면 하단 로고 및 전원 표시.
         */
        label(
            g,
            "monitor_logo_" + screenMode,
            "W-LINK",
            w * 0.16, 0.013,
            0,
            -h / 2 + 0.011,
            depth / 2 + 0.006,
            {
                fg: "#9ba7b1",
                size: 43
            }
        );

        disk(
            g,
            0.0035, 0.003,
            w / 2 - 0.031,
            -h / 2 + 0.011,
            depth / 2 + 0.004,
            glow(0x84e5bd, 0.55),
            6
        );

        /*
         * 후면 돌출형 전자부.
         */
        rb(
            g,
            w * 0.62, h * 0.55, 0.037,
            0.014,
            0, -h * 0.045,
            -depth / 2 - 0.014,
            plastic(shade(bodyColor, 0.85))
        );

        for (let i = 0; i < 5; i++) {
            box(
                g,
                w * 0.45,
                0.006,
                0.003,
                0,
                h * 0.13 - i * 0.013,
                -depth / 2 - 0.034,
                C.dark
            );
        }

        const mount = rb(
            g,
            0.13, 0.11, 0.024,
            0.009,
            0, -0.055,
            -depth / 2 - 0.039,
            metal(0x59636e)
        );

        mount.name = "vesa_mount";

        [-1, 1].forEach(function (s) {
            [-1, 1].forEach(function (t) {
                box(
                    g,
                    0.008, 0.008, 0.003,
                    s * 0.047,
                    -0.055 + t * 0.038,
                    -depth / 2 - 0.053,
                    C.dark
                );
            });
        });
    }

    /* --------------------------------------------------------
     * mon_basic — 회사 모니터
     * 최대 1.00 x 0.50
     * 높이 0.76
     * -------------------------------------------------------- */

    register("mon_basic", function (g) {
        monitorStand(
            g, 0,
            0.36,
            0.39, 0.31,
            0x626b74
        );

        const panel = group(
            g,
            0, 0.49, 0.013
        );

        monitorPanel(
            panel,
            0.94, 0.54, 0.057,
            "office",
            {
                color: 0x343c43,
                border: 0.021
            }
        );

        tube(
            g,
            [
                [0.14, 0.295, -0.051],
                [0.14, 0.18, -0.12],
                [0.08, 0.07, -0.17],
                [0.16, 0.013, -0.19]
            ],
            0.008,
            C.rubber,
            10, 5
        );
    });

    /* --------------------------------------------------------
     * mon_dual — 듀얼 모니터
     * 최대 1.50 x 0.50
     * 높이 약 0.70
     * -------------------------------------------------------- */

    register("mon_dual", function (g) {
        const standMat = metal(0x59636e);

        rb(
            g,
            0.58, 0.038, 0.32,
            0.017,
            0, 0.019, -0.045,
            plastic(C.charcoal),
            true
        );

        cyl(
            g,
            0.034, 0.048, 0.48,
            0, 0.278, -0.105,
            standMat,
            12,
            true
        );

        rb(
            g,
            0.17, 0.068, 0.095,
            0.018,
            0, 0.47, -0.105,
            C.charcoal
        );

        [-1, 1].forEach(function (s) {
            const x = s * 0.37;

            beam(
                g,
                [0, 0.46, -0.105],
                [x, 0.46, -0.10],
                0.064, 0.065,
                standMat,
                0.012
            );

            const joint = cyl(
                g,
                0.044, 0.044, 0.09,
                x, 0.46, -0.08,
                metal(C.gray),
                10
            );

            joint.name = "monitor_arm_joint";

            box(
                g,
                0.10, 0.092, 0.082,
                x, 0.46, -0.039,
                C.charcoal
            );

            const panel = group(
                g,
                x, 0.48, 0.025
            );

            panel.rotation.y = -s * 0.09;

            monitorPanel(
                panel,
                0.718, 0.425, 0.045,
                s < 0 ? "chart" : "code",
                {
                    color: 0x282f37,
                    border: 0.016
                }
            );

            tube(
                g,
                [
                    [x, 0.30, -0.04],
                    [x, 0.24, -0.12],
                    [s * 0.15, 0.42, -0.14],
                    [s * 0.04, 0.25, -0.15],
                    [s * 0.04, 0.035, -0.17]
                ],
                0.006,
                C.rubber,
                10, 4
            );
        });
    });

    /* --------------------------------------------------------
     * 커브드 모니터용 지오메트리.
     *
     * 텍스처가 이어지는 단일 곡면.
     * 화면 가장자리가 +Z 방향으로 휘어짐.
     * -------------------------------------------------------- */

    function curvedPanelGeometry(w, h, curve, thickness) {
        const key = [
            "partB_curved_panel",
            w, h, curve, thickness
        ].join("|");

        return cachedGeo(key, function () {
            const p = [];
            const uv = [];
            const idx = [];

            const seg = 24;

            function row(x, y, offset, u, v) {
                const t = x / (w / 2);

                const z =
                    curve * t * t + offset;

                p.push(x, y, z);
                uv.push(u, v);
            }

            /*
             * 앞면과 뒷면.
             */
            for (let face = 0; face < 2; face++) {
                const offset =
                    face === 0 ? 0 : -thickness;

                for (let i = 0; i <= seg; i++) {
                    const u = i / seg;
                    const x = (u - 0.5) * w;

                    row(x, -h / 2, offset, u, 0);
                    row(x, h / 2, offset, u, 1);
                }
            }

            const stride = (seg + 1) * 2;

            for (let i = 0; i < seg; i++) {
                const a = i * 2;
                const b = a + 2;

                idx.push(
                    a, b, a + 1,
                    b, b + 1, a + 1
                );

                const aa = a + stride;
                const bb = b + stride;

                idx.push(
                    aa, aa + 1, bb,
                    bb, aa + 1, bb + 1
                );

                /*
                 * 상단 및 하단.
                 */
                idx.push(
                    a, aa, b,
                    b, aa, bb
                );

                idx.push(
                    a + 1, b + 1, aa + 1,
                    b + 1, bb + 1, aa + 1
                );
            }

            const l = 0;
            const r = seg * 2;

            idx.push(
                l, l + 1, l + stride,
                l + 1, l + stride + 1, l + stride
            );

            idx.push(
                r, r + stride, r + 1,
                r + 1, r + stride, r + stride + 1
            );

            const geo = new T.BufferGeometry();

            geo.setAttribute(
                "position",
                new T.Float32BufferAttribute(p, 3)
            );

            geo.setAttribute(
                "uv",
                new T.Float32BufferAttribute(uv, 2)
            );

            geo.setIndex(idx);

            geo.computeVertexNormals();
            geo.computeBoundingBox();
            geo.computeBoundingSphere();

            return geo;
        });
    }

    function curvedScreenGeometry(w, h, curve, fullW) {
        return cachedGeo(
            [
                "partB_curved_screen",
                w, h, curve, fullW
            ].join("|"),
            function () {
                const pos = [];
                const uv = [];
                const idx = [];

                const seg = 24;

                for (let i = 0; i <= seg; i++) {
                    const t = i / seg;
                    const x = (t - 0.5) * w;

                    const z =
                        curve *
                        Math.pow(x / (fullW / 2), 2);

                    pos.push(x, -h / 2, z);
                    pos.push(x, h / 2, z);

                    uv.push(t, 0, t, 1);
                }

                for (let i = 0; i < seg; i++) {
                    const a = i * 2;
                    const b = a + 2;

                    idx.push(
                        a, b, a + 1,
                        b, b + 1, a + 1
                    );
                }

                const geo = new T.BufferGeometry();

                geo.setAttribute(
                    "position",
                    new T.Float32BufferAttribute(pos, 3)
                );

                geo.setAttribute(
                    "uv",
                    new T.Float32BufferAttribute(uv, 2)
                );

                geo.setIndex(idx);
                geo.computeVertexNormals();
                geo.computeBoundingSphere();

                return geo;
            }
        );
    }

    /* --------------------------------------------------------
     * mon_curve — 49인치 커브드 모니터
     * 최대 2.00 x 0.50
     * 높이 0.74
     * -------------------------------------------------------- */

    register("mon_curve", function (g) {
        const body = plastic(0x20252d);
        const support = metal(0x505d69);

        [-1, 1].forEach(function (s) {
            beam(
                g,
                [0, 0.036, -0.10],
                [s * 0.38, 0.025, 0.19],
                0.065, 0.038,
                support,
                0.012,
                true
            );

            foot(
                g,
                s * 0.35, 0.17,
                0.09, 0.07, 0.009
            );
        });

        rb(
            g,
            0.15, 0.38, 0.11,
            0.023,
            0, 0.226, -0.11,
            support,
            true
        );

        rb(
            g,
            0.21, 0.11, 0.07,
            0.016,
            0, 0.44, -0.08,
            body
        );

        mesh(
            g,
            curvedPanelGeometry(
                1.94, 0.50,
                0.15, 0.052
            ),
            body,
            0, 0.49, -0.027,
            true
        );

        mesh(
            g,
            curvedScreenGeometry(
                1.895, 0.445,
                0.15, 1.94
            ),
            displayMaterial(
                displayTexture("gaming"),
                0.24
            ),
            0, 0.496, -0.024,
            false
        );

        /*
         * 곡면 프레임의 상하 테두리.
         */
        [-1, 1].forEach(function (s) {
            const points = [];

            for (let i = 0; i <= 16; i++) {
                const t = i / 16 * 2 - 1;

                points.push([
                    t * 0.965,
                    0.49 + s * 0.247,
                    -0.029 + 0.15 * t * t
                ]);
            }

            tube(
                g, points,
                0.006,
                plastic(0x333b47),
                24, 4
            );
        });

        rb(
            g,
            0.43, 0.23, 0.045,
            0.020,
            0, 0.47, -0.083,
            body
        );

        /*
         * 후면 RGB 링.
         */
        const ring = torus(
            g,
            0.091, 0.008,
            0, 0.47, -0.108,
            glow(0x7b8cff, 0.65),
            5, 24
        );

        ring.rotation.y = PI;

        for (let i = 0; i < 4; i++) {
            box(
                g,
                0.23, 0.006, 0.003,
                0,
                0.536 - i * 0.015,
                -0.109,
                C.dark
            );
        }

        label(
            g,
            "curve_monitor_logo",
            "W-LINK ULTRA",
            0.25, 0.018,
            0, 0.254, -0.02,
            {
                fg: "#a3aebc",
                size: 38
            }
        );

        box(
            g,
            0.038, 0.006, 0.008,
            0.69, 0.249, 0.052,
            glow(C.cyan, 0.65)
        );
    });

    /* ========================================================
     * B-02. KEYBOARD / LAPTOP
     * ======================================================== */

    /*
     * 키보드 글자와 RGB 조명을 텍스처로 처리.
     * 키캡 자체는 입체 메쉬.
     *
     * 개별 키에 텍스처를 붙이지 않아
     * 과도한 재질 및 메쉬 생성을 방지.
     */

    function keyboardTexture(mode) {
        return texture(
            "partB_keyboard_" + mode,
            512, 256,
            function (ctx, w, h) {
                const isLaptop = mode === "laptop";

                ctx.fillStyle =
                    isLaptop
                        ? "#2b3038"
                        : "#1a2029";

                ctx.fillRect(0, 0, w, h);

                const rows = [
                    ["ESC", "1", "2", "3", "4", "5", "6",
                     "7", "8", "9", "0", "-", "+", "DEL"],

                    ["TAB", "Q", "W", "E", "R", "T", "Y",
                     "U", "I", "O", "P", "[", "]", "\\"],

                    ["CAP", "A", "S", "D", "F", "G", "H",
                     "J", "K", "L", ";", "'", "ENTER"],

                    ["SHIFT", "Z", "X", "C", "V", "B", "N",
                     "M", ",", ".", "/", "SHIFT"],

                    ["CTRL", "FN", "ALT", "SPACE",
                     "ALT", "MENU", "CTRL"]
                ];

                const palette = [
                    "#6687d9",
                    "#6d9bcd",
                    "#77c9ba",
                    "#9fc487",
                    "#d5b274",
                    "#ce8c91",
                    "#b58bc9"
                ];

                rows.forEach(function (keys, j) {
                    const unitH = 43;
                    const y = 11 + j * 48;

                    const weights = keys.map(function (key) {
                        if (key === "SPACE") return 6;
                        if (key === "SHIFT") return 1.9;
                        if (key === "ENTER") return 1.8;

                        if (
                            key === "CTRL" ||
                            key === "TAB" ||
                            key === "CAP"
                        ) {
                            return 1.35;
                        }

                        return 1;
                    });

                    const sum = weights.reduce(
                        function (a, b) {
                            return a + b;
                        },
                        0
                    );

                    const unit = (w - 22) / sum;

                    let x = 11;

                    keys.forEach(function (key, i) {
                        const kw = weights[i] * unit - 4;

                        if (!isLaptop) {
                            ctx.fillStyle =
                                palette[
                                    Math.floor(i / 2) %
                                    palette.length
                                ];

                            roundRect(
                                ctx,
                                x - 1, y - 1,
                                kw + 2, unitH + 2,
                                5
                            );

                            ctx.fill();
                        }

                        ctx.fillStyle =
                            isLaptop
                                ? "#353d46"
                                : "#333b47";

                        roundRect(
                            ctx,
                            x, y, kw, unitH, 4
                        );

                        ctx.fill();

                        ctx.fillStyle =
                            "rgba(255,255,255,0.07)";

                        ctx.fillRect(
                            x + 4,
                            y + 3,
                            kw - 8,
                            2
                        );

                        text(
                            ctx,
                            key === "SPACE" ? "" : key,
                            x + kw / 2,
                            y + unitH / 2,
                            key.length > 2 ? 10 : 17,
                            "#e8edf2"
                        );

                        x += weights[i] * unit;
                    });
                });
            },
            { srgb: true }
        );
    }

    function keyboardSurface(
        g,
        w, d,
        x, y, z,
        mode
    ) {
        return horizontalPlane(
            g,
            w, d,
            x, y, z,
            imageMaterial(
                keyboardTexture(mode)
            )
        );
    }

    /* --------------------------------------------------------
     * kbd_mech — 기계식 키보드
     * 최대 1.00 x 0.50
     * 높이 0.06
     * -------------------------------------------------------- */

    register("kbd_mech", function (g) {
        const base = plastic(0x282e38);

        rb(
            g,
            0.95, 0.025, 0.35,
            0.011,
            0, 0.0175, 0.005,
            base,
            true
        );

        /*
         * 바닥 미끄럼 방지 패드.
         */
        [-1, 1].forEach(function (s) {
            [-1, 1].forEach(function (t) {
                box(
                    g,
                    0.10, 0.005, 0.055,
                    s * 0.37,
                    0.0025,
                    t * 0.117,
                    C.rubber
                );
            });
        });

        /*
         * RGB 하단 발광 스트립.
         */
        const palette = [
            0x6788e9,
            0x7c93e4,
            0x73d5ca,
            0xb0d68c,
            0xe9be81,
            0xdd829b,
            0xb68cde
        ];

        for (let i = 0; i < 7; i++) {
            box(
                g,
                0.128, 0.008, 0.004,
                -0.384 + i * 0.128,
                0.022, 0.181,
                glow(palette[i], 0.7)
            );
        }

        const rowWeights = [
            [1,1,1,1,1,1,1,1,1,1,1,1,1,1],
            [1.35,1,1,1,1,1,1,1,1,1,1,1,1,1],
            [1.35,1,1,1,1,1,1,1,1,1,1,1,1.8],
            [1.9,1,1,1,1,1,1,1,1,1,1,1.9],
            [1.35,1,1,6,1,1,1.35]
        ];

        const kw = 0.90;
        const kd = 0.302;

        rowWeights.forEach(function (weights, row) {
            const total = weights.reduce(
                function (a, b) {
                    return a + b;
                },
                0
            );

            let xx =
                -kw / 2 + kw * 11 / 512;

            const unit =
                kw * (490 / 512) / total;

            const zz =
                -kd / 2 +
                kd * (32.5 + row * 48) / 256;

            weights.forEach(function (v) {
                const width =
                    unit * v - kw * 4 / 512;

                /*
                 * 키캡은 모서리 라운드 대신
                 * 저폴리 박스를 사용하여 예산 절약.
                 */
                box(
                    g,
                    width,
                    0.020,
                    kd * 43 / 256,
                    xx + width / 2,
                    0.043,
                    zz,
                    plastic(0x353e49)
                );

                xx += unit * v;
            });
        });

        keyboardSurface(
            g,
            kw, kd,
            0, 0.0535, 0,
            "mechanical"
        );

        cyl(
            g,
            0.018, 0.018, 0.008,
            0.439, 0.055, -0.152,
            metal(0x9ba6b0),
            12
        );

        /*
         * 케이블 단자.
         */
        rb(
            g,
            0.042, 0.018, 0.045,
            0.005,
            0, 0.018, -0.185,
            C.charcoal
        );

        tube(
            g,
            [
                [0, 0.017, -0.203],
                [0, 0.014, -0.224],
                [0.025, 0.009, -0.24]
            ],
            0.005,
            C.rubber,
            5, 4
        );
    });

    /* --------------------------------------------------------
     * laptop — 노트북
     * 최대 1.00 x 0.50
     * 높이 약 0.33
     * -------------------------------------------------------- */

    register("laptop", function (g) {
        const shell = brushed(0xb4bfc7);
        const dark = plastic(0x30363e);

        rb(
            g,
            0.77, 0.032, 0.37,
            0.014,
            0, 0.021, 0.057,
            shell,
            true,
            2
        );

        [-1, 1].forEach(function (s) {
            box(
                g,
                0.11, 0.006, 0.065,
                s * 0.29,
                0.003, 0.17,
                C.rubber
            );
        });

        rb(
            g,
            0.70, 0.008, 0.205,
            0.003,
            0, 0.041, 0.008,
            dark
        );

        keyboardSurface(
            g,
            0.677, 0.187,
            0, 0.046, 0.008,
            "laptop"
        );

        /*
         * 트랙패드와 손목 받침.
         */
        rb(
            g,
            0.235, 0.004, 0.096,
            0.0015,
            0, 0.04, 0.179,
            plastic(0x89969f)
        );

        rb(
            g,
            0.225, 0.003, 0.087,
            0.001,
            0, 0.042, 0.179,
            shell
        );

        [-1, 1].forEach(function (s) {
            const hinge = cyl(
                g,
                0.018, 0.018, 0.15,
                s * 0.245,
                0.041, -0.124,
                metal(0x7a8792),
                10
            );

            hinge.rotation.z = PI / 2;
        });

        const lid = group(
            g,
            0, 0.041, -0.124
        );

        lid.rotation.x = -0.27;

        rb(
            lid,
            0.765, 0.30, 0.025,
            0.011,
            0, 0.15, 0,
            shell,
            true,
            2
        );

        box(
            lid,
            0.741, 0.281, 0.005,
            0, 0.15, 0.014,
            C.black
        );

        plane(
            lid,
            0.714, 0.248,
            0, 0.147, 0.018,
            displayMaterial(
                displayTexture("laptop"),
                0.22
            )
        );

        disk(
            lid,
            0.0045, 0.002,
            0, 0.285, 0.018,
            plastic(0x536678),
            8
        );

        disk(
            lid,
            0.034, 0.004,
            0, 0.15, -0.014,
            metal(0xe1e7ec),
            16
        );

        const rearLogo = label(
            lid,
            "laptop_rear_logo",
            "W",
            0.048, 0.048,
            0, 0.15, -0.017,
            {
                fg: "#77858f",
                size: 80
            }
        );

        rearLogo.rotation.y = PI;

        /*
         * USB / 충전 / 오디오 단자.
         */
        [-1, 1].forEach(function (s) {
            for (let i = 0; i < 3; i++) {
                box(
                    g,
                    0.004, 0.009,
                    i === 0 ? 0.035 : 0.025,
                    s * 0.386,
                    0.020,
                    -0.058 + i * 0.052,
                    C.dark
                );
            }
        });

        box(
            g,
            0.026, 0.003, 0.004,
            0.28, 0.025, 0.243,
            glow(0xa5e7c5, 0.45)
        );
    });

    /* ========================================================
     * B-03. ELECTRONICS
     * ======================================================== */

    /* --------------------------------------------------------
     * tv_retro — 레트로 TV
     * 최대 1.00 x 0.50
     * 높이 0.75
     * -------------------------------------------------------- */

    register("tv_retro", function (g) {
        const woodMat = wood(0xa17b55);
        const ivory = plastic(0xd8c9af);
        const dark = plastic(0x48443d);

        [-1, 1].forEach(function (s) {
            rb(
                g,
                0.11, 0.085, 0.25,
                0.020,
                s * 0.30,
                0.0425, -0.01,
                wood(C.walnut)
            );
        });

        rb(
            g,
            0.94, 0.49, 0.44,
            0.079,
            0, 0.33, -0.015,
            woodMat,
            true,
            2
        );

        rb(
            g,
            0.89, 0.445, 0.065,
            0.043,
            0, 0.33, 0.185,
            ivory,
            true
        );

        rb(
            g,
            0.635, 0.387, 0.027,
            0.013,
            -0.105, 0.333, 0.224,
            dark
        );

        rb(
            g,
            0.575, 0.328, 0.027,
            0.013,
            -0.105, 0.333, 0.235,
            plastic(0x748991)
        );

        plane(
            g,
            0.553, 0.305,
            -0.105, 0.333, 0.250,
            displayMaterial(
                displayTexture("retro"),
                0.23
            )
        );

        /*
         * 회전식 채널 및 음량 다이얼.
         */
        [0.438, 0.331].forEach(function (y, i) {
            disk(
                g,
                i === 0 ? 0.048 : 0.037,
                0.021,
                0.321, y, 0.227,
                metal(0xb8aa91),
                14
            );

            disk(
                g,
                i === 0 ? 0.034 : 0.026,
                0.018,
                0.321, y, 0.243,
                dark,
                12
            );

            box(
                g,
                0.006, 0.027, 0.005,
                0.321, y + 0.008, 0.254,
                C.ivory
            );
        });

        for (let i = 0; i < 6; i++) {
            box(
                g,
                0.115, 0.007, 0.004,
                0.321,
                0.253 - i * 0.015,
                0.220,
                C.dark
            );
        }

        for (let i = 0; i < 7; i++) {
            box(
                g,
                0.45, 0.012, 0.004,
                0, 0.18 + i * 0.036, -0.237,
                C.dark
            );
        }

        /*
         * V자 안테나.
         */
        cyl(
            g,
            0.044, 0.058, 0.026,
            0, 0.588, -0.045,
            dark,
            12
        );

        [-1, 1].forEach(function (s) {
            rod(
                g,
                [s * 0.014, 0.59, -0.045],
                [s * 0.205, 0.737, -0.055],
                0.0055,
                metal(C.chrome),
                6
            );

            sphere(
                g,
                0.012, 0.012, 0.012,
                s * 0.205,
                0.737, -0.055,
                metal(C.silver),
                6
            );
        });
    });

    /* --------------------------------------------------------
     * 스피커 공통 드라이버.
     *
     * 평면 원판 대신 오목한 콘 형태.
     * LatheGeometry로 스피커 진동판 구현.
     * -------------------------------------------------------- */

    function speakerDriver(
        g, r,
        x, y, z,
        color, highlight
    ) {
        disk(
            g,
            r * 1.10, 0.012,
            x, y, z,
            plastic(0x292d32),
            20
        );

        const cone = lathe(
            g,
            [
                [0, 0.008],
                [r * 0.25, 0.004],
                [r * 0.40, -0.010],
                [r * 0.80, 0.012],
                [r * 0.91, 0.021],
                [r, 0.012]
            ],
            x, y, z + 0.004,
            matte(color),
            18
        );

        cone.rotation.x = PI / 2;

        torus(
            g,
            r * 0.93,
            r * 0.075,
            x, y, z + 0.018,
            C.rubber,
            4, 18
        );

        sphere(
            g,
            r * 0.27,
            r * 0.27,
            r * 0.13,
            x, y, z + 0.022,
            plastic(highlight || 0x414a54),
            8
        );
    }

    /* --------------------------------------------------------
     * speaker — 데스크 스피커
     * 최대 0.50 x 0.50
     * 높이 0.30
     * -------------------------------------------------------- */

    register("speaker", function (g) {
        const shell = wood(0x977456);

        rb(
            g,
            0.24, 0.28, 0.226,
            0.028,
            0, 0.16, -0.012,
            shell,
            true,
            2
        );

        rb(
            g,
            0.225, 0.265, 0.021,
            0.008,
            0, 0.16, 0.109,
            plastic(0x333a3d)
        );

        speakerDriver(
            g,
            0.069,
            0, 0.116, 0.121,
            0x666e70,
            0x9ba7aa
        );

        speakerDriver(
            g,
            0.035,
            0, 0.231, 0.121,
            0x545e64,
            0xb8c0c3
        );

        [-1, 1].forEach(function (s) {
            foot(
                g,
                s * 0.072,
                0, 0.063, 0.17, 0.02
            );
        });

        disk(
            g,
            0.011, 0.008,
            0.075, 0.046, 0.125,
            metal(C.silver),
            10
        );

        disk(
            g,
            0.004, 0.003,
            -0.072, 0.046, 0.125,
            glow(0x85d9b4, 0.6),
            6
        );

        box(
            g,
            0.060, 0.041, 0.004,
            0, 0.07, -0.127,
            C.dark
        );

        tube(
            g,
            [
                [0, 0.063, -0.129],
                [0.01, 0.03, -0.16],
                [0.06, 0.008, -0.20]
            ],
            0.005,
            C.rubber,
            6, 4
        );
    });

    /* --------------------------------------------------------
     * speaker_big — 대형 스피커
     * 최대 0.50 x 0.50
     * 높이 1.06
     * -------------------------------------------------------- */

    register("speaker_big", function (g) {
        const shell = wood(0x51473f);
        const panel = plastic(0x282e35);

        rb(
            g,
            0.48, 0.055, 0.48,
            0.015,
            0, 0.0275, 0,
            plastic(C.dark),
            true
        );

        rb(
            g,
            0.445, 1.005, 0.412,
            0.036,
            0, 0.5575, -0.02,
            shell,
            true,
            2
        );

        rb(
            g,
            0.418, 0.96, 0.025,
            0.010,
            0, 0.5575, 0.194,
            panel,
            true
        );

        speakerDriver(
            g,
            0.159,
            0, 0.28, 0.212,
            0x737e85,
            0x5c6671
        );

        speakerDriver(
            g,
            0.133,
            0, 0.62, 0.212,
            0x69747b,
            0x8f9da3
        );

        speakerDriver(
            g,
            0.066,
            0, 0.883, 0.212,
            0x424a53,
            C.silver
        );

        [-1, 1].forEach(function (s) {
            box(
                g,
                0.008, 0.76, 0.005,
                s * 0.204,
                0.552, 0.208,
                metal(0x7d8a91)
            );
        });

        label(
            g,
            "big_speaker_logo",
            "W-AUDIO",
            0.19, 0.035,
            0, 0.99, 0.21,
            {
                fg: "#cbd6dc",
                size: 40
            }
        );

        disk(
            g,
            0.035, 0.005,
            0, 0.107, 0.209,
            C.dark,
            14
        );

        rb(
            g,
            0.23, 0.19, 0.012,
            0.006,
            0, 0.23, -0.232,
            C.charcoal
        );

        [-1, 1].forEach(function (s) {
            disk(
                g,
                0.018, 0.014,
                s * 0.058,
                0.24, -0.241,
                plastic(
                    s < 0
                        ? C.red
                        : C.black
                ),
                10
            );
        });

        for (let i = 0; i < 5; i++) {
            box(
                g,
                0.18, 0.009, 0.004,
                0,
                0.76 + i * 0.035,
                -0.228,
                C.dark
            );
        }
    });

    /* --------------------------------------------------------
     * pc_game — 게이밍 PC 본체
     * 최대 0.50 x 0.50
     * 높이 0.57
     *
     * 투명 측면 패널과 실제 내부 부품.
     * -------------------------------------------------------- */

    function pcFan(g, x, y, z, r, color) {
        const base = group(
            g, x, y, z
        );

        disk(
            base,
            r * 1.04, 0.016,
            0, 0, 0,
            C.charcoal,
            16
        );

        torus(
            base,
            r * 0.86, 0.005,
            0, 0, 0.011,
            glow(color, 0.72),
            4, 18
        );

        /*
         * 개별 팬 날개는 저폴리 박스.
         */
        const fan = group(
            base, 0, 0, 0.014
        );

        for (let i = 0; i < 7; i++) {
            const a = i * TAU / 7;

            const blade = box(
                fan,
                r * 0.23,
                r * 0.54,
                0.004,
                Math.sin(a) * r * 0.30,
                Math.cos(a) * r * 0.30,
                0,
                plastic(0x778a9a)
            );

            blade.rotation.z = -a - 0.45;
        }

        disk(
            fan,
            r * 0.22, 0.010,
            0, 0, 0.004,
            C.dark,
            10
        );

        return base;
    }

    register("pc_game", function (g) {
        const frame = plastic(0x292f38);
        const edge = metal(0x424e59);

        [-1, 1].forEach(function (s) {
            [-1, 1].forEach(function (t) {
                foot(
                    g,
                    s * 0.127,
                    t * 0.171,
                    0.065, 0.075, 0.027
                );
            });
        });

        rb(
            g,
            0.365, 0.035, 0.46,
            0.012,
            0, 0.0445, 0,
            frame,
            true
        );

        rb(
            g,
            0.365, 0.032, 0.46,
            0.012,
            0, 0.554, 0,
            frame,
            true
        );

        box(
            g,
            0.025, 0.494, 0.46,
            0.17, 0.291, 0,
            frame,
            true
        );

        box(
            g,
            0.34, 0.494, 0.022,
            0, 0.291, -0.219,
            frame,
            true
        );

        /*
         * 케이스 프레임 모서리.
         */
        [-1, 1].forEach(function (s) {
            [-1, 1].forEach(function (t) {
                box(
                    g,
                    0.027, 0.495, 0.028,
                    s * 0.166,
                    0.29,
                    t * 0.215,
                    edge
                );
            });
        });

        /*
         * 내부 메인보드.
         */
        box(
            g,
            0.012, 0.375, 0.342,
            0.145, 0.326, -0.008,
            matte(0x38544c)
        );

        const cooler = group(
            g,
            0.10, 0.39, -0.075
        );

        cooler.rotation.y = -PI / 2;

        pcFan(
            cooler,
            0, 0, 0,
            0.058,
            0x82dcd7
        );

        /*
         * 메모리 모듈 2개.
         */
        for (let i = 0; i < 2; i++) {
            const z = 0.015 + i * 0.028;

            box(
                g,
                0.058, 0.14, 0.016,
                0.11, 0.395, z,
                plastic(0x687683)
            );

            box(
                g,
                0.007, 0.13, 0.014,
                0.077, 0.395, z,
                glow(
                    i === 0
                        ? 0xa87fe9
                        : 0x77b9f2,
                    0.7
                )
            );
        }

        /*
         * 그래픽카드.
         */
        rb(
            g,
            0.25, 0.078, 0.28,
            0.013,
            -0.015, 0.205, -0.025,
            frame
        );

        box(
            g,
            0.008, 0.013, 0.22,
            -0.144, 0.225, -0.025,
            glow(0x8acfd9, 0.5)
        );

        const gpuLogo = label(
            g,
            "pc_gpu_logo",
            "W-GRAPHICS",
            0.19, 0.032,
            -0.141, 0.205, -0.025,
            {
                fg: "#c5d9e3",
                size: 36
            }
        );

        gpuLogo.rotation.y = -PI / 2;

        /*
         * 파워 서플라이.
         */
        rb(
            g,
            0.31, 0.083, 0.31,
            0.009,
            0, 0.102, -0.055,
            plastic(0x3c444c)
        );

        /*
         * 전면 RGB 팬 3개.
         */
        [0.135, 0.29, 0.445].forEach(
            function (y, i) {
                pcFan(
                    g,
                    0, y, 0.201,
                    0.069,
                    [
                        0x6cd3e8,
                        0x8e87e9,
                        0xe292c9
                    ][i]
                );
            }
        );

        const frontGlass = box(
            g,
            0.338, 0.492, 0.006,
            0, 0.29, 0.228,
            glass(0xc3d9ee, 0.10)
        );

        frontGlass.renderOrder = 3;

        const sideGlass = box(
            g,
            0.007, 0.492, 0.411,
            -0.18, 0.291, -0.003,
            glass(0xc4dbe7, 0.13)
        );

        sideGlass.renderOrder = 3;

        /*
         * 상단 USB 및 전원 버튼.
         */
        for (let i = 0; i < 3; i++) {
            box(
                g,
                0.037, 0.003, 0.016,
                -0.075 + i * 0.052,
                0.569,
                0.16,
                C.dark
            );
        }

        cyl(
            g,
            0.015, 0.015, 0.003,
            0.122, 0.5685, 0.16,
            glow(0x81dbed, 0.5),
            10
        );

        for (let i = 0; i < 7; i++) {
            box(
                g,
                0.24, 0.002, 0.012,
                0, 0.569,
                -0.15 + i * 0.027,
                C.dark
            );
        }
    });

    /* ========================================================
     * B-04. DRINKS / FOOD
     * ======================================================== */

    /* --------------------------------------------------------
     * mug — 사내 머그컵
     * 최대 0.50 x 0.50
     * 높이 0.12
     * -------------------------------------------------------- */

    register("mug", function (g) {
        const ceramic = plastic(0xe7dfd0);

        lathe(
            g,
            [
                [0, 0],
                [0.049, 0],
                [0.056, 0.006],
                [0.058, 0.018],
                [0.061, 0.105],
                [0.060, 0.117],
                [0.054, 0.120],
                [0.049, 0.115],
                [0.051, 0.018],
                [0, 0.018]
            ],
            0, 0, 0,
            ceramic,
            24,
            true
        );

        /*
         * 실제로 구멍이 있는 손잡이.
         */
        tube(
            g,
            [
                [0.055, 0.098, 0],
                [0.085, 0.106, 0],
                [0.104, 0.078, 0],
                [0.099, 0.044, 0],
                [0.059, 0.031, 0]
            ],
            0.010,
            ceramic,
            14, 6
        );

        /*
         * 커피 표면.
         */
        cyl(
            g,
            0.051, 0.051, 0.004,
            0, 0.103, 0,
            mat(0x65412a, {
                shininess: 52
            }),
            20
        );

        const coffeeRim = torus(
            g,
            0.045, 0.0025,
            0, 0.106, 0,
            plastic(0xb68c5e),
            4, 20
        );

        coffeeRim.rotation.x = -PI / 2;

        label(
            g,
            "office_mug_logo",
            ["WOLLOO", "COFFEE CLUB"],
            0.078, 0.051,
            0, 0.062, 0.0615,
            {
                fg: "#4f7b66",
                size: 30
            }
        );
    });

    /* --------------------------------------------------------
     * iced — 아이스 아메리카노
     * 최대 0.50 x 0.50
     * 높이 0.31
     * -------------------------------------------------------- */

    register("iced", function (g) {
        const cupMat = glass(0xe3f1ef, 0.20);

        const coffee = lathe(
            g,
            [
                [0, 0.012],
                [0.052, 0.012],
                [0.062, 0.045],
                [0.076, 0.18],
                [0, 0.18]
            ],
            0, 0, 0,
            mat(0x69432c, {
                transparent: true,
                opacity: 0.89,
                shininess: 44
            }),
            20
        );

        coffee.renderOrder = 1;

        const cup = lathe(
            g,
            [
                [0, 0],
                [0.055, 0],
                [0.061, 0.008],
                [0.084, 0.216],
                [0.082, 0.224],
                [0.077, 0.224],
                [0.055, 0.009],
                [0, 0.009]
            ],
            0, 0, 0,
            cupMat,
            24
        );

        cup.renderOrder = 3;

        const rnd = seeded(5271);

        /*
         * 반투명 라운드 얼음.
         */
        for (let i = 0; i < 5; i++) {
            const a = i * TAU / 5;

            const ice = rb(
                g,
                0.038, 0.034, 0.038,
                0.009,
                Math.cos(a) * 0.038,
                0.177 + rnd() * 0.012,
                Math.sin(a) * 0.038,
                glass(0xe0ece9, 0.55)
            );

            ice.rotation.set(
                rnd() * 0.45,
                rnd() * TAU,
                rnd() * 0.45
            );

            ice.renderOrder = 2;
        }

        /*
         * 플라스틱 뚜껑.
         */
        const lid = lathe(
            g,
            [
                [0, 0],
                [0.085, 0],
                [0.086, 0.010],
                [0.079, 0.019],
                [0.058, 0.021],
                [0, 0.021]
            ],
            0, 0.218, 0,
            glass(0xe4f3ef, 0.48),
            24
        );

        lid.renderOrder = 4;

        cyl(
            g,
            0.007, 0.007, 0.147,
            0.025, 0.2365, -0.01,
            plastic(0x426b57),
            10
        );

        /*
         * 컵 슬리브.
         */
        lathe(
            g,
            [
                [0.065, 0.072],
                [0.074, 0.131],
                [0.071, 0.131],
                [0.062, 0.072]
            ],
            0, 0, 0,
            fabric(0xc0a17c),
            20
        );

        label(
            g,
            "iced_coffee_logo",
            ["W", "COFFEE"],
            0.064, 0.048,
            0, 0.102, 0.074,
            {
                fg: "#456a55",
                size: 44
            }
        );
    });

    /* --------------------------------------------------------
     * ramen — 컵라면
     * 최대 0.50 x 0.50
     * 높이 0.16
     * -------------------------------------------------------- */

    register("ramen", function (g) {
        const cupMat = matte(0xc64e41);

        lathe(
            g,
            [
                [0, 0],
                [0.071, 0],
                [0.075, 0.010],
                [0.106, 0.145],
                [0.109, 0.151],
                [0.104, 0.154],
                [0.098, 0.148],
                [0.070, 0.012],
                [0, 0.012]
            ],
            0, 0, 0,
            cupMat,
            24,
            true
        );

        const ring = torus(
            g,
            0.103, 0.004,
            0, 0.15, 0,
            plastic(0xefe4cb),
            4, 24
        );

        ring.rotation.x = -PI / 2;

        /*
         * 용기 하단 배색.
         */
        lathe(
            g,
            [
                [0.075, 0.011],
                [0.083, 0.044]
            ],
            0, 0, 0,
            matte(0xe5ba67),
            24
        );

        const noodleTexture = texture(
            "partB_ramen_noodles",
            256, 256,
            function (ctx, w, h) {
                const rnd = seeded(4611);

                ctx.fillStyle = "#c27743";
                ctx.fillRect(0, 0, w, h);

                ctx.lineCap = "round";

                for (let i = 0; i < 75; i++) {
                    const x = rnd() * w;
                    const y = rnd() * h;

                    ctx.strokeStyle =
                        i % 2
                            ? "#e5bf74"
                            : "#f0d18c";

                    ctx.lineWidth = 4;

                    ctx.beginPath();
                    ctx.moveTo(x, y);

                    ctx.bezierCurveTo(
                        x + 30, y - 18,
                        x - 25, y - 28,
                        x + 8, y - 46
                    );

                    ctx.stroke();
                }

                for (let i = 0; i < 24; i++) {
                    ctx.fillStyle =
                        i % 2
                            ? "#679454"
                            : "#b84d36";

                    ctx.fillRect(
                        rnd() * w,
                        rnd() * h,
                        6 + rnd() * 7,
                        4 + rnd() * 5
                    );
                }
            },
            { srgb: true }
        );

        const soup = mesh(
            g,
            cachedGeo(
                "partB_ramen_soup_circle",
                function () {
                    return new T.CircleGeometry(0.097, 28);
                }
            ),
            imageMaterial(noodleTexture),
            0, 0.138, 0,
            false
        );

        soup.rotation.x = -PI / 2;

        /*
         * 반쯤 개봉된 뚜껑.
         */
        const lidShape = new T.Shape();

        lidShape.moveTo(-0.104, 0);
        lidShape.absarc(
            0, 0, 0.104,
            PI, TAU,
            false
        );

        lidShape.lineTo(-0.104, 0);

        const lid = extrude(
            g,
            "partB_ramen_half_lid",
            lidShape,
            0.003, 0,
            0, 0.155, 0,
            plastic(0xe9d5a9)
        );

        lid.rotation.x = -PI / 2;

        label(
            g,
            "ramen_brand",
            ["월루라면", "매콤한 맛"],
            0.128, 0.083,
            0, 0.088, 0.097,
            {
                fg: "#fff4d6",
                size: 40
            }
        );
    });

    /* --------------------------------------------------------
     * cake — 조각 케이크
     * 최대 0.50 x 0.50
     * 높이 0.13
     * -------------------------------------------------------- */

    register("cake", function (g) {
        /*
         * 도자기 접시.
         */
        lathe(
            g,
            [
                [0, 0],
                [0.102, 0],
                [0.138, 0.008],
                [0.151, 0.018],
                [0.146, 0.023],
                [0.126, 0.014],
                [0, 0.011]
            ],
            0, 0, 0,
            plastic(0xf0ebe1),
            24,
            true
        );

        const shape = new T.Shape();

        shape.moveTo(0, 0.085);
        shape.lineTo(-0.073, -0.065);

        shape.quadraticCurveTo(
            0, -0.105,
            0.073, -0.065
        );

        shape.lineTo(0, 0.085);
        shape.closePath();

        const layers = [
            [0.015, 0.021, 0xd7ae77],
            [0.036, 0.011, 0xf4e2c7],
            [0.047, 0.020, 0xd7ae77],
            [0.067, 0.009, 0xe2a3a1],
            [0.076, 0.017, 0xf1e5d1]
        ];

        layers.forEach(function (a, i) {
            const layer = extrude(
                g,
                "partB_cake_layer_" + i,
                shape,
                a[1],
                0.002,
                0, a[0], 0,
                matte(a[2]),
                true
            );

            layer.rotation.x = -PI / 2;
        });

        /*
         * 생크림 장식.
         */
        lathe(
            g,
            [
                [0, 0],
                [0.018, 0],
                [0.022, 0.006],
                [0.014, 0.010],
                [0.017, 0.016],
                [0.009, 0.020],
                [0, 0.028]
            ],
            -0.032, 0.093, 0.035,
            matte(0xfff3d9),
            12
        );

        /*
         * 딸기.
         */
        const berry = lathe(
            g,
            [
                [0, 0],
                [0.007, 0.004],
                [0.014, 0.016],
                [0.018, 0.027],
                [0.015, 0.034],
                [0, 0.035]
            ],
            0.025, 0.094, 0.045,
            plastic(0xd95854),
            12
        );

        berry.rotation.z = -0.12;

        for (let i = 0; i < 5; i++) {
            const a = i * TAU / 5;

            const l = sphere(
                g,
                0.004, 0.0025, 0.010,
                0.025 + Math.sin(a) * 0.006,
                0.128,
                0.045 + Math.cos(a) * 0.006,
                matte(0x648347),
                6
            );

            l.rotation.y = a;
        }
    });

    /* ========================================================
     * B-05. OFFICE ACCESSORIES / LIGHTS
     * ======================================================== */

    /* --------------------------------------------------------
     * calendar — 탁상 달력
     * 최대 0.50 x 0.50
     * 높이 0.19
     * -------------------------------------------------------- */

    register("calendar", function (g) {
        const stand = matte(0xb8a58a);

        const rear = rb(
            g,
            0.29, 0.175, 0.009,
            0.003,
            0, 0.087, -0.035,
            stand
        );

        rear.rotation.x = 0.33;

        rb(
            g,
            0.29, 0.012, 0.135,
            0.004,
            0, 0.006, 0,
            stand
        );

        const front = group(
            g,
            0, 0.086, 0.031
        );

        front.rotation.x = -0.30;

        rb(
            front,
            0.285, 0.173, 0.012,
            0.004,
            0, 0, 0,
            matte(0xf3eee1),
            true
        );

        const tex = texture(
            "partB_calendar_page",
            512, 256,
            function (ctx, w, h) {
                ctx.fillStyle = "#f7f3e8";
                ctx.fillRect(0, 0, w, h);

                ctx.fillStyle = "#5b806c";
                ctx.fillRect(0, 0, w, 57);

                text(
                    ctx,
                    "DECEMBER",
                    17, 27,
                    25, "#ffffff",
                    "bold", "left"
                );

                text(
                    ctx,
                    "12",
                    463, 29,
                    44, "#ffffff"
                );

                const days = [
                    "SUN", "MON", "TUE",
                    "WED", "THU", "FRI", "SAT"
                ];

                days.forEach(function (s, i) {
                    text(
                        ctx,
                        s,
                        45 + i * 70,
                        75, 13,
                        i === 0
                            ? "#b7534b"
                            : "#66756d"
                    );
                });

                for (let day = 1; day <= 31; day++) {
                    const index = day + 1;

                    const col = index % 7;
                    const row = Math.floor(index / 7);

                    const x = 45 + col * 70;
                    const y = 102 + row * 30;

                    if (day === 25) {
                        ctx.fillStyle = "#dbe7d3";
                        ctx.beginPath();
                        ctx.arc(x, y, 13, 0, TAU);
                        ctx.fill();
                    }

                    text(
                        ctx,
                        day,
                        x, y, 17,
                        col === 0
                            ? "#bd655a"
                            : col === 6
                                ? "#6b90b1"
                                : "#59645e"
                    );
                }
            },
            { srgb: true }
        );

        plane(
            front,
            0.264, 0.151,
            0, -0.003, 0.007,
            imageMaterial(tex)
        );

        for (let i = 0; i < 7; i++) {
            const ring = torus(
                front,
                0.010, 0.002,
                -0.108 + i * 0.036,
                0.079, -0.002,
                metal(C.silver),
                4, 12
            );

            ring.rotation.y = PI / 2;
        }
    });

    /* --------------------------------------------------------
     * nameplate — 자개 명패
     * 최대 0.50 x 0.50
     * 높이 0.08
     * -------------------------------------------------------- */

    register("nameplate", function (g) {
        const base = wood(0x493a32);

        rb(
            g,
            0.45, 0.026, 0.13,
            0.010,
            0, 0.013, 0,
            base,
            true
        );

        const plate = rb(
            g,
            0.423, 0.056, 0.026,
            0.007,
            0, 0.05, -0.008,
            plastic(0x252e36)
        );

        plate.rotation.x = -0.14;

        const pearl = texture(
            "partB_mother_of_pearl",
            512, 128,
            function (ctx, w, h) {
                const rnd = seeded(14213);

                ctx.fillStyle = "#263037";
                ctx.fillRect(0, 0, w, h);

                const colors = [
                    "#9fbdac",
                    "#a4a9cf",
                    "#d3cfaf",
                    "#89b1b3",
                    "#c6aabd"
                ];

                for (let i = 0; i < 85; i++) {
                    const x = rnd() * w;
                    const y = rnd() * h;

                    if (
                        x > 50 && x < w - 50 &&
                        y > 24 && y < h - 24
                    ) {
                        continue;
                    }

                    ctx.fillStyle =
                        colors[i % colors.length];

                    ctx.beginPath();
                    ctx.moveTo(x, y);
                    ctx.lineTo(x + 8 + rnd() * 15, y - 4);
                    ctx.lineTo(x + 11, y + 8);
                    ctx.closePath();
                    ctx.fill();
                }

                ctx.strokeStyle = "#d6c18d";
                ctx.lineWidth = 2;
                ctx.strokeRect(8, 8, w - 16, h - 16);

                text(
                    ctx,
                    "월루 컴퍼니",
                    256, 49,
                    38, "#e4debb"
                );

                text(
                    ctx,
                    "OFFICE MEMBER",
                    256, 94,
                    20, "#d6c7a8"
                );
            },
            { srgb: true }
        );

        const face = plane(
            g,
            0.401, 0.047,
            0, 0.050, 0.006,
            imageMaterial(pearl)
        );

        face.rotation.x = -0.14;
    });

    /* --------------------------------------------------------
     * lamp_desk — 스탠드 조명
     * 최대 0.50 x 0.50
     * 높이 약 0.44
     * -------------------------------------------------------- */

    register("lamp_desk", function (g) {
        const green = plastic(0x648978);
        const gold = metal(0xb39a72);

        lathe(
            g,
            [
                [0, 0],
                [0.093, 0],
                [0.116, 0.008],
                [0.118, 0.021],
                [0.097, 0.037],
                [0.03, 0.041],
                [0, 0.041]
            ],
            0, 0, 0,
            green,
            20,
            true
        );

        rod(
            g,
            [0, 0.035, -0.018],
            [0, 0.21, -0.074],
            0.012,
            gold,
            8,
            true
        );

        sideDisk(
            g,
            0.023, 0.031,
            0, 0.21, -0.074,
            gold,
            12
        );

        [-1, 1].forEach(function (s) {
            rod(
                g,
                [s * 0.016, 0.21, -0.074],
                [s * 0.016, 0.378, 0.055],
                0.008,
                green,
                8
            );
        });

        sideDisk(
            g,
            0.021, 0.038,
            0, 0.378, 0.055,
            gold,
            12
        );

        const head = group(
            g,
            0, 0.354, 0.105
        );

        head.rotation.x = -0.45;

        lathe(
            head,
            [
                [0.108, -0.038],
                [0.105, -0.026],
                [0.065, 0.051],
                [0.043, 0.072],
                [0.021, 0.075],
                [0.019, 0.065],
                [0.052, 0.044],
                [0.095, -0.027],
                [0.099, -0.038]
            ],
            0, 0, 0,
            mat(0x648978, {
                side: T.DoubleSide,
                shininess: 36
            }),
            24,
            true
        );

        sphere(
            head,
            0.030, 0.037, 0.030,
            0, -0.006, 0,
            glow(0xffe1ab, 0.8),
            10
        );

        /*
         * 받침의 전원 버튼.
         */
        cyl(
            g,
            0.012, 0.012, 0.008,
            0.055, 0.031, 0.05,
            metal(C.brass),
            10
        );

        tube(
            g,
            [
                [0, 0.018, -0.105],
                [0, 0.012, -0.15],
                [0.04, 0.008, -0.20],
                [0.09, 0.008, -0.23]
            ],
            0.0045,
            C.rubber,
            8, 4
        );
    });

    /* --------------------------------------------------------
     * lamp_mood — 무드등
     * 최대 0.50 x 0.50
     * 높이 0.23
     * -------------------------------------------------------- */

    register("lamp_mood", function (g) {
        const base = wood(0xb38d61);

        lathe(
            g,
            [
                [0, 0],
                [0.105, 0],
                [0.122, 0.009],
                [0.122, 0.025],
                [0.110, 0.041],
                [0.076, 0.045],
                [0, 0.045]
            ],
            0, 0, 0,
            base,
            24,
            true
        );

        /*
         * 달 표면의 절차적 범프 맵.
         */
        const moonTex = texture(
            "partB_moon_bump",
            256, 128,
            function (ctx, w, h) {
                const rnd = seeded(45211);

                ctx.fillStyle = "#9a9a9a";
                ctx.fillRect(0, 0, w, h);

                for (let i = 0; i < 85; i++) {
                    const x = rnd() * w;
                    const y = rnd() * h;
                    const r = 2 + rnd() * 11;

                    const grad = ctx.createRadialGradient(
                        x, y, 0,
                        x, y, r
                    );

                    grad.addColorStop(0, "#555555");
                    grad.addColorStop(0.65, "#858585");
                    grad.addColorStop(0.88, "#bdbdbd");
                    grad.addColorStop(1, "#999999");

                    ctx.fillStyle = grad;

                    ctx.beginPath();
                    ctx.arc(x, y, r, 0, TAU);
                    ctx.fill();
                }
            }
        );

        sphere(
            g,
            0.094, 0.094, 0.094,
            0, 0.136, 0,
            mat(0xffe0a2, {
                emissive: 0xc88d4c,
                emissiveIntensity: 0.43,
                bumpMap: moonTex,
                bumpScale: 0.005,
                shininess: 8
            }),
            18,
            true
        );

        /*
         * 금속 크래들.
         */
        [-1, 1].forEach(function (s) {
            rod(
                g,
                [s * 0.09, 0.035, 0.04],
                [s * 0.065, 0.078, 0.04],
                0.007,
                metal(C.brass),
                6
            );
        });

        disk(
            g,
            0.012, 0.007,
            0, 0.022, 0.116,
            metal(C.brass),
            10
        );

        disk(
            g,
            0.003, 0.002,
            0.031, 0.021, 0.117,
            glow(0x88d5b0, 0.5),
            6
        );
    });

    /* ========================================================
     * B-06. FIGURES / DECORATIONS
     * ======================================================== */

    /* --------------------------------------------------------
     * figure — 로봇 피규어
     * 최대 0.50 x 0.50
     * 높이 약 0.33
     * -------------------------------------------------------- */

    register("figure", function (g) {
        const armor = plastic(0xe4e7e0);
        const blue = plastic(0x557eb2);
        const red = plastic(0xc65755);
        const joints = plastic(0x434b56);

        cyl(
            g,
            0.108, 0.115, 0.018,
            0, 0.009, 0,
            plastic(0x39434a),
            20,
            true
        );

        [-1, 1].forEach(function (s) {
            rb(
                g,
                0.057, 0.037, 0.075,
                0.012,
                s * 0.038,
                0.0365, 0.015,
                blue
            );

            rb(
                g,
                0.046, 0.081, 0.045,
                0.013,
                s * 0.038,
                0.084, 0,
                armor
            );

            box(
                g,
                0.026, 0.018, 0.008,
                s * 0.038,
                0.081, 0.027,
                red
            );
        });

        rb(
            g,
            0.115, 0.039, 0.078,
            0.012,
            0, 0.137, 0,
            joints
        );

        rb(
            g,
            0.137, 0.093, 0.085,
            0.024,
            0, 0.191, 0,
            armor,
            true
        );

        rb(
            g,
            0.105, 0.047, 0.015,
            0.006,
            0, 0.203, 0.043,
            blue
        );

        disk(
            g,
            0.014, 0.007,
            0, 0.203, 0.054,
            glow(0x83dce8, 0.7),
            10
        );

        [-1, 1].forEach(function (s) {
            rb(
                g,
                0.044, 0.049, 0.050,
                0.013,
                s * 0.085,
                0.211, 0,
                blue
            );

            rb(
                g,
                0.034, 0.077, 0.039,
                0.011,
                s * 0.093,
                0.161, 0.005,
                armor
            );

            rb(
                g,
                0.031, 0.032, 0.033,
                0.009,
                s * 0.093,
                0.116, 0.007,
                joints
            );
        });

        rb(
            g,
            0.094, 0.081, 0.084,
            0.025,
            0, 0.28, 0,
            armor,
            true
        );

        rb(
            g,
            0.079, 0.028, 0.012,
            0.005,
            0, 0.285, 0.042,
            plastic(0x304450)
        );

        [-1, 1].forEach(function (s) {
            box(
                g,
                0.021, 0.009, 0.004,
                s * 0.019,
                0.285, 0.05,
                glow(0x98e9ef, 0.6)
            );

            sideDisk(
                g,
                0.018, 0.014,
                s * 0.048,
                0.28, 0,
                blue,
                10
            );
        });

        box(
            g,
            0.021, 0.015, 0.020,
            0, 0.327, 0,
            red
        );
    });

    /* --------------------------------------------------------
     * duck — 러버덕
     * 최대 0.50 x 0.50
     * 높이 약 0.18
     * -------------------------------------------------------- */

    register("duck", function (g) {
        const yellow = plastic(0xefc74d);
        const wing = plastic(0xe2b641);
        const orange = plastic(0xe58a3d);

        /*
         * 바닥이 납작한 오리 몸통.
         */
        sphere(
            g,
            0.077, 0.053, 0.105,
            0, 0.053, -0.019,
            yellow,
            12,
            true
        );

        ellipse(
            g,
            0.052, 0.053, 0.059,
            0, 0.127, 0.038,
            yellow,
            0, 0, 12,
            true
        );

        ellipse(
            g,
            0.039, 0.035, 0.053,
            0, 0.082, -0.092,
            yellow,
            0, 0.38, 8
        );

        [-1, 1].forEach(function (s) {
            ellipse(
                g,
                0.018, 0.029, 0.059,
                s * 0.065,
                0.057, -0.015,
                wing,
                s * 0.14, 0.12, 8
            );

            sphere(
                g,
                0.008, 0.011, 0.005,
                s * 0.030,
                0.141, 0.078,
                C.dark,
                8
            );

            sphere(
                g,
                0.0025, 0.003, 0.002,
                s * 0.030 - 0.002,
                0.144, 0.082,
                C.white,
                6
            );
        });

        sphere(
            g,
            0.036, 0.015, 0.032,
            0, 0.114, 0.092,
            orange,
            10
        );

        sphere(
            g,
            0.028, 0.008, 0.026,
            0, 0.104, 0.094,
            plastic(0xd87933),
            8
        );
    });

    /* --------------------------------------------------------
     * books — 자기계발서 더미
     * 최대 0.50 x 0.50
     * 높이 0.21
     * -------------------------------------------------------- */

    function stackedBook(
        g,
        w, d, h,
        x, y, z,
        color, angle,
        titleText,
        spineText
    ) {
        const book = group(
            g, x, y, z
        );

        book.rotation.y = angle;

        const cover = matte(color);

        box(
            book,
            w - 0.014,
            h - 0.012,
            d - 0.010,
            0, h / 2, 0,
            matte(0xe9dfca)
        );

        [0.004, h - 0.004].forEach(function (yy) {
            rb(
                book,
                w, 0.008, d,
                0.0025,
                0, yy, 0,
                cover
            );
        });

        rb(
            book,
            w, h, 0.015,
            0.006,
            0, h / 2, d / 2 - 0.007,
            cover
        );

        /*
         * 페이지 단면.
         */
        const lines = texture(
            "partB_book_page_edges",
            128, 64,
            function (ctx, ww, hh) {
                ctx.fillStyle = "#e7dbc3";
                ctx.fillRect(0, 0, ww, hh);

                for (let i = 2; i < hh; i += 3) {
                    ctx.fillStyle = "#c7bca8";
                    ctx.fillRect(0, i, ww, 1);
                }
            }
        );

        [-1, 1].forEach(function (s) {
            const edge = plane(
                book,
                d - 0.024,
                h - 0.014,
                s * (w / 2 - 0.006),
                h / 2, 0,
                imageMaterial(lines)
            );

            edge.rotation.y = s * PI / 2;
        });

        label(
            book,
            "book_spine_" + spineText,
            spineText,
            w * 0.80,
            h * 0.60,
            0, h / 2, d / 2 + 0.002,
            {
                fg: "#f3e7ce",
                size: 35
            }
        );

        topLabel(
            book,
            "book_cover_" + titleText,
            [titleText, "WOLLOO BOOKS"],
            w * 0.83,
            d * 0.80,
            0, h + 0.001, 0,
            {
                fg: "#f4e6c9",
                size: 34,
                border: "#d2c4a0"
            }
        );
    }

    register("books", function (g) {
        stackedBook(
            g,
            0.35, 0.245, 0.069,
            0, 0, 0,
            0x627d6e,
            -0.09,
            "일하는 마음",
            "일하는 마음"
        );

        stackedBook(
            g,
            0.315, 0.224, 0.065,
            -0.011, 0.069, 0.01,
            0x687f9d,
            0.095,
            "시간의 기술",
            "시간의 기술"
        );

        stackedBook(
            g,
            0.30, 0.215, 0.075,
            0.016, 0.134, -0.014,
            0xa66656,
            -0.16,
            "칼퇴의 정석",
            "칼퇴의 정석"
        );
    });

    /* --------------------------------------------------------
     * trophy_s — 미니 트로피
     * 최대 0.50 x 0.50
     * 높이 0.20
     * -------------------------------------------------------- */

    register("trophy_s", function (g) {
        const gold = metal(0xd6ad53);

        rb(
            g,
            0.13, 0.036, 0.115,
            0.008,
            0, 0.018, 0,
            wood(0x64503e),
            true
        );

        rb(
            g,
            0.107, 0.012, 0.094,
            0.004,
            0, 0.042, 0,
            wood(0x896c48)
        );

        lathe(
            g,
            [
                [0, 0],
                [0.044, 0],
                [0.048, 0.006],
                [0.030, 0.015],
                [0.018, 0.038],
                [0.024, 0.046],
                [0.014, 0.056],
                [0, 0.056]
            ],
            0, 0.048, 0,
            gold,
            16
        );

        /*
         * 실제 안쪽이 파인 컵.
         */
        lathe(
            g,
            [
                [0, 0],
                [0.022, 0.004],
                [0.040, 0.024],
                [0.053, 0.060],
                [0.058, 0.087],
                [0.057, 0.096],
                [0.049, 0.096],
                [0.047, 0.082],
                [0.036, 0.045],
                [0.018, 0.016],
                [0, 0.016]
            ],
            0, 0.104, 0,
            gold,
            24,
            true
        );

        [-1, 1].forEach(function (s) {
            tube(
                g,
                [
                    [s * 0.046, 0.18, 0],
                    [s * 0.081, 0.179, 0],
                    [s * 0.087, 0.153, 0],
                    [s * 0.063, 0.132, 0],
                    [s * 0.031, 0.127, 0]
                ],
                0.0065,
                gold,
                12, 5
            );
        });

        box(
            g,
            0.091, 0.023, 0.003,
            0, 0.020, 0.058,
            gold
        );

        label(
            g,
            "trophy_plate",
            "BEST EMPLOYEE",
            0.087, 0.021,
            0, 0.020, 0.060,
            {
                fg: "#554229",
                size: 27
            }
        );
    });

    /* --------------------------------------------------------
     * lego — 조립 블록
     * 최대 0.50 x 0.50
     * 높이 0.17
     * -------------------------------------------------------- */

    function toyBrick(
        g,
        x, y, z,
        nx, nz,
        color,
        angle
    ) {
        const b = group(g, x, y, z);

        b.rotation.y = angle || 0;

        const unit = 0.055;
        const h = 0.033;

        const w = nx * unit - 0.003;
        const d = nz * unit - 0.003;

        rb(
            b,
            w, h, d,
            0.004,
            0, h / 2, 0,
            plastic(color)
        );

        for (let i = 0; i < nx; i++) {
            for (let j = 0; j < nz; j++) {
                cyl(
                    b,
                    0.016, 0.016, 0.010,
                    (i - (nx - 1) / 2) * unit,
                    h + 0.005,
                    (j - (nz - 1) / 2) * unit,
                    plastic(color),
                    8
                );
            }
        }

        return b;
    }

    register("lego", function (g) {
        /*
         * 미니 블록 집.
         */
        rb(
            g,
            0.30, 0.012, 0.25,
            0.004,
            0, 0.006, 0,
            plastic(0x739b68)
        );

        toyBrick(
            g,
            -0.055, 0.012, -0.028,
            2, 2,
            0xe6bd5e
        );

        toyBrick(
            g,
            0.055, 0.012, -0.028,
            2, 2,
            0xe6bd5e
        );

        toyBrick(
            g,
            -0.0825, 0.045, -0.028,
            1, 2,
            0xe6bd5e
        );

        toyBrick(
            g,
            0.0825, 0.045, -0.028,
            1, 2,
            0xe6bd5e
        );

        toyBrick(
            g,
            0, 0.078, -0.028,
            4, 2,
            0xdcae51
        );

        /*
         * 빨간 지붕.
         */
        const roof = poly(
            g,
            "toy_house_roof",
            [
                [-0.122, 0],
                [0, 0.056],
                [0.122, 0]
            ],
            0.128,
            0, 0.111, -0.092,
            plastic(0xc85450),
            0.002
        );

        roof.name = "toy_roof";

        box(
            g,
            0.049, 0.061, 0.008,
            -0.045,
            0.052, 0.031,
            plastic(0x5e8cac)
        );

        box(
            g,
            0.040, 0.036, 0.007,
            0.043,
            0.063, 0.031,
            plastic(0x8fc6d5)
        );

        /*
         * 조립하지 않은 블록.
         */
        toyBrick(
            g,
            -0.098, 0.012, 0.083,
            1, 1,
            0x5b89bf,
            0.17
        );

        toyBrick(
            g,
            0.081, 0.012, 0.082,
            1, 1,
            0xe2a15d,
            -0.23
        );
    });

    /* ========================================================
     * B-07. MINI PLANTS / FISHBOWL
     * ======================================================== */

    function miniPot(
        g,
        r, h,
        color,
        saucer
    ) {
        lathe(
            g,
            [
                [0, 0],
                [r * 0.70, 0],
                [r * 0.76, h * 0.08],
                [r * 0.90, h * 0.83],
                [r, h * 0.90],
                [r, h],
                [r * 0.88, h],
                [r * 0.85, h * 0.85],
                [r * 0.67, h * 0.10],
                [0, h * 0.10]
            ],
            0, 0, 0,
            plastic(color),
            20,
            true
        );

        cyl(
            g,
            r * 0.84,
            r * 0.81,
            h * 0.06,
            0, h * 0.89, 0,
            matte(0x6a503b),
            16
        );

        if (saucer) {
            lathe(
                g,
                [
                    [0, 0],
                    [r * 0.78, 0],
                    [r * 1.08, 0.006],
                    [r * 1.12, 0.014],
                    [r, 0.017],
                    [r * 0.78, 0.006],
                    [0, 0.006]
                ],
                0, 0, 0,
                plastic(shade(color, 0.90)),
                20
            );
        }

        return h * 0.92;
    }

    /* --------------------------------------------------------
     * cactus — 미니 선인장
     * 최대 0.50 x 0.50
     * 높이 0.27
     * -------------------------------------------------------- */

    function cactusGeo() {
        return cachedGeo(
            "partB_cactus_ribbed",
            function () {
                const pos = [];
                const uv = [];
                const idx = [];

                const rings = 10;
                const seg = 24;

                for (let j = 0; j <= rings; j++) {
                    const t = j / rings;

                    const radius =
                        Math.pow(
                            Math.sin(PI * t),
                            0.55
                        );

                    for (let i = 0; i <= seg; i++) {
                        const a = i * TAU / seg;

                        const rib =
                            0.90 +
                            Math.cos(a * 8) * 0.10;

                        const rr =
                            Math.max(0.0001, radius * rib);

                        pos.push(
                            Math.cos(a) * rr,
                            t,
                            Math.sin(a) * rr
                        );

                        uv.push(i / seg, t);
                    }
                }

                const stride = seg + 1;

                for (let j = 0; j < rings; j++) {
                    for (let i = 0; i < seg; i++) {
                        const a = j * stride + i;
                        const b = a + 1;
                        const c = a + stride;
                        const d = c + 1;

                        idx.push(
                            a, c, b,
                            b, c, d
                        );
                    }
                }

                const geo = new T.BufferGeometry();

                geo.setAttribute(
                    "position",
                    new T.Float32BufferAttribute(pos, 3)
                );

                geo.setAttribute(
                    "uv",
                    new T.Float32BufferAttribute(uv, 2)
                );

                geo.setIndex(idx);

                geo.computeVertexNormals();
                geo.computeBoundingSphere();

                return geo;
            }
        );
    }

    register("cactus", function (g) {
        const baseY = miniPot(
            g,
            0.077, 0.085,
            0xc58767,
            true
        );

        const cactusMat = matte(0x679456);

        const main = mesh(
            g,
            cactusGeo(),
            cactusMat,
            0, baseY - 0.008, 0,
            true
        );

        main.scale.set(
            0.044, 0.165, 0.044
        );

        const arms = [
            [-0.032, 0.128, 0.005, 0.045],
            [0.034, 0.146, -0.006, -0.39]
        ];

        arms.forEach(function (p, i) {
            const arm = mesh(
                g,
                cactusGeo(),
                matte(
                    i === 0
                        ? 0x719e5d
                        : 0x5d884d
                ),
                p[0], p[1], p[2],
                false
            );

            arm.scale.set(
                0.026, 0.076, 0.026
            );

            arm.rotation.z = p[3];
        });

        /*
         * 작고 둥근 가시 표현.
         */
        for (let j = 0; j < 4; j++) {
            const t = 0.22 + j * 0.17;

            for (let i = 0; i < 8; i++) {
                const a = i * TAU / 8;

                const r =
                    0.044 *
                    Math.pow(
                        Math.sin(PI * t),
                        0.55
                    );

                rod(
                    g,
                    [
                        Math.cos(a) * r,
                        baseY - 0.008 + t * 0.165,
                        Math.sin(a) * r
                    ],
                    [
                        Math.cos(a) * (r + 0.004),
                        baseY - 0.004 + t * 0.165,
                        Math.sin(a) * (r + 0.004)
                    ],
                    0.0008,
                    matte(0xe3d2a2),
                    3
                );
            }
        }

        /*
         * 작은 꽃.
         */
        for (let i = 0; i < 5; i++) {
            const p = group(
                g, 0, 0.242, 0
            );

            p.rotation.y = i * TAU / 5;

            sphere(
                p,
                0.008, 0.012, 0.005,
                0.011, 0.010, 0,
                matte(0xe6a5ae),
                6
            ).rotation.z = -0.62;
        }

        sphere(
            g,
            0.007, 0.007, 0.007,
            0, 0.254, 0,
            matte(0xf1d076),
            6
        );
    });

    /* --------------------------------------------------------
     * bonsai — 100년 된 분재
     * 최대 0.50 x 0.50
     * 높이 약 0.27
     * -------------------------------------------------------- */

    register("bonsai", function (g) {
        const potMat = plastic(0x637e77);

        rb(
            g,
            0.29, 0.051, 0.19,
            0.015,
            0, 0.0295, 0,
            potMat,
            true
        );

        rb(
            g,
            0.306, 0.014, 0.204,
            0.005,
            0, 0.059, 0,
            potMat
        );

        rb(
            g,
            0.27, 0.006, 0.17,
            0.002,
            0, 0.067, 0,
            matte(0x65513d)
        );

        [-1, 1].forEach(function (s) {
            box(
                g,
                0.065, 0.005, 0.13,
                s * 0.095,
                0.0025, 0,
                potMat
            );
        });

        const bark = wood(0x826044);

        /*
         * 굽은 원줄기.
         */
        tube(
            g,
            [
                [0, 0.067, 0],
                [-0.018, 0.105, 0],
                [0.019, 0.145, -0.006],
                [0.005, 0.192, -0.01],
                [0.035, 0.235, -0.018]
            ],
            0.013,
            bark,
            14, 7,
            false,
            true
        );

        const branches = [
            [
                [0.005, 0.122, 0],
                [-0.047, 0.15, 0.016],
                [-0.099, 0.158, 0.024]
            ],
            [
                [0.014, 0.160, -0.006],
                [0.063, 0.184, 0.008],
                [0.108, 0.19, 0.014]
            ],
            [
                [0.010, 0.193, -0.01],
                [-0.034, 0.211, -0.045],
                [-0.060, 0.223, -0.052]
            ]
        ];

        branches.forEach(function (p) {
            tube(
                g, p,
                0.006,
                bark,
                8, 5
            );
        });

        /*
         * 소나무 잎의 작은 송이 질감.
         */
        const leafBump = texture(
            "partB_bonsai_needles",
            128, 128,
            function (ctx, w, h) {
                const rnd = seeded(64273);

                ctx.fillStyle = "#888888";
                ctx.fillRect(0, 0, w, h);

                ctx.lineWidth = 1;

                for (let i = 0; i < 600; i++) {
                    const x = rnd() * w;
                    const y = rnd() * h;
                    const a = rnd() * TAU;

                    ctx.strokeStyle =
                        i % 2
                            ? "#b5b5b5"
                            : "#626262";

                    ctx.beginPath();
                    ctx.moveTo(x, y);

                    ctx.lineTo(
                        x + Math.cos(a) * 6,
                        y + Math.sin(a) * 6
                    );

                    ctx.stroke();
                }
            }
        );

        const green = [
            0x426b47,
            0x557f4d,
            0x64894f
        ];

        const foliage = [
            [-0.103, 0.177, 0.022, 0.071, 0.023, 0.046],
            [-0.068, 0.185, 0.027, 0.052, 0.023, 0.042],
            [0.10, 0.210, 0.014, 0.072, 0.023, 0.048],
            [0.064, 0.216, 0.008, 0.052, 0.022, 0.041],
            [-0.060, 0.239, -0.044, 0.059, 0.022, 0.045],
            [0.019, 0.247, -0.017, 0.068, 0.023, 0.050],
            [0.054, 0.245, -0.015, 0.046, 0.020, 0.035]
        ];

        foliage.forEach(function (p, i) {
            sphere(
                g,
                p[3], p[4], p[5],
                p[0], p[1], p[2],
                mat(green[i % 3], {
                    bumpMap: leafBump,
                    bumpScale: 0.003,
                    shininess: 3
                }),
                8,
                i === 5
            );
        });

        /*
         * 화분 표면 이끼와 돌.
         */
        sphere(
            g,
            0.055, 0.011, 0.038,
            0.073, 0.071, -0.015,
            matte(0x87936a),
            8
        );

        sphere(
            g,
            0.032, 0.018, 0.027,
            -0.083, 0.072, -0.031,
            matte(0x9a9d8d),
            6
        );
    });

    /* --------------------------------------------------------
     * succulent — 다육이
     * 최대 0.50 x 0.50
     * 높이 0.13
     * -------------------------------------------------------- */

    register("succulent", function (g) {
        const baseY = miniPot(
            g,
            0.064, 0.058,
            0xe4ded0,
            false
        );

        const palette = [
            0x80aa91,
            0x91b49b,
            0xa6c4a6,
            0x709b85
        ];

        /*
         * 다육이 특유의 통통한 로제트 잎.
         */
        const rings = [
            [7, 0.024, 0.033, 0.012, 0.017, 0.73],
            [6, 0.017, 0.026, 0.011, 0.015, 0.47],
            [4, 0.009, 0.020, 0.009, 0.013, 0.22]
        ];

        rings.forEach(function (a, row) {
            for (let i = 0; i < a[0]; i++) {
                const pivot = group(
                    g,
                    0,
                    baseY + 0.009 + row * 0.012,
                    0
                );

                pivot.rotation.y =
                    i * TAU / a[0] +
                    row * 0.35;

                const leaf = sphere(
                    pivot,
                    a[3], a[4], a[2],
                    0,
                    0.008 + row * 0.003,
                    a[1],
                    plastic(
                        palette[
                            (i + row) %
                            palette.length
                        ]
                    ),
                    8
                );

                leaf.rotation.x = -a[5];
            }
        });

        sphere(
            g,
            0.011, 0.022, 0.012,
            0, 0.105, 0,
            plastic(0xb1cba9),
            8
        );

        const rnd = seeded(5621);

        for (let i = 0; i < 6; i++) {
            const a = rnd() * TAU;
            const r = 0.041 + rnd() * 0.009;

            sphere(
                g,
                0.007, 0.004, 0.006,
                Math.cos(a) * r,
                baseY,
                Math.sin(a) * r,
                matte(
                    i % 2
                        ? 0xd8c5a5
                        : 0x9d9b8c
                ),
                6
            );
        }
    });

    /* --------------------------------------------------------
     * fishbowl — 금붕어 어항
     * 최대 0.50 x 0.50
     * 높이 0.14
     *
     * PART C가 뒤에 배치되면 해당 모델이 최종 적용됨.
     * PART B 단독으로도 모든 top 소품을 사용할 수 있도록
     * 여기에도 완전한 모델을 등록.
     * -------------------------------------------------------- */

    register("fishbowl", function (g) {
        const bowl = lathe(
            g,
            [
                [0, 0],
                [0.077, 0],
                [0.127, 0.012],
                [0.158, 0.045],
                [0.161, 0.077],
                [0.139, 0.117],
                [0.117, 0.136],
                [0.116, 0.140],
                [0.107, 0.140],
                [0.107, 0.133],
                [0.130, 0.113],
                [0.151, 0.077],
                [0.148, 0.045],
                [0.118, 0.015],
                [0, 0.012]
            ],
            0, 0, 0,
            glass(0xd1eff2, 0.22),
            24
        );

        bowl.renderOrder = 3;

        const water = lathe(
            g,
            [
                [0, 0.013],
                [0.118, 0.013],
                [0.143, 0.045],
                [0.149, 0.077],
                [0.140, 0.100],
                [0, 0.100]
            ],
            0, 0, 0,
            glass(0x91d1d8, 0.15),
            20
        );

        water.renderOrder = 2;

        cyl(
            g,
            0.119, 0.090, 0.012,
            0, 0.018, 0,
            matte(0xc7b18d),
            16
        );

        for (let i = 0; i < 7; i++) {
            const a = i * TAU / 7;

            sphere(
                g,
                0.013, 0.007, 0.011,
                Math.cos(a) * 0.087,
                0.025,
                Math.sin(a) * 0.087,
                matte(
                    [
                        0xe1d4bd,
                        0x9eaa9d,
                        0xbc9b72
                    ][i % 3]
                ),
                6
            );
        }

        /*
         * 작은 수초.
         */
        for (let i = 0; i < 4; i++) {
            const a = i * TAU / 4;

            tube(
                g,
                [
                    [-0.067, 0.025, -0.035],
                    [
                        -0.067 + Math.cos(a) * 0.01,
                        0.052,
                        -0.035 + Math.sin(a) * 0.01
                    ],
                    [
                        -0.067 + Math.cos(a) * 0.025,
                        0.087 + i * 0.005,
                        -0.035 + Math.sin(a) * 0.025
                    ]
                ],
                0.0035,
                matte(0x699c72),
                7, 4
            );
        }

        /*
         * 금붕어의 기본 진행 방향 +X.
         */
        const fish = group(
            g,
            0.022, 0.073, 0.015
        );

        fish.userData.fish = 0.75;

        sphere(
            fish,
            0.033, 0.020, 0.014,
            0, 0, 0,
            plastic(0xe7a04b),
            10
        );

        poly(
            fish,
            "fishbowl_goldfish_tail",
            [
                [-0.026, 0],
                [-0.053, 0.021],
                [-0.046, 0],
                [-0.053, -0.021]
            ],
            0.003,
            0, 0, -0.0015,
            matte(0xdd8640),
            0.001
        );

        poly(
            fish,
            "fishbowl_goldfish_fin",
            [
                [-0.016, 0.013],
                [-0.008, 0.030],
                [0.012, 0.016]
            ],
            0.003,
            0, 0, -0.0015,
            matte(0xeeb15b)
        );

        [-1, 1].forEach(function (s) {
            sphere(
                fish,
                0.005, 0.005, 0.003,
                0.018, 0.004,
                s * 0.012,
                C.white,
                6
            );

            sphere(
                fish,
                0.003, 0.003, 0.002,
                0.020, 0.004,
                s * 0.014,
                C.dark,
                6
            );
        });
    });

    /* ========================================================
     * B-08. PREMIUM ACCESSORIES
     * ======================================================== */

    /* --------------------------------------------------------
     * watch — 명품 시계
     * 최대 0.50 x 0.50
     * 높이 0.04
     *
     * 책상 위에 펼쳐 놓은 금속 손목시계.
     * -------------------------------------------------------- */

    register("watch", function (g) {
        const silver = brushed(0xb8c1c8);
        const gold = metal(0xc7a269);

        /*
         * 메탈 브레이슬릿.
         */
        [-1, 1].forEach(function (s) {
            for (let i = 0; i < 5; i++) {
                const z = s * (0.048 + i * 0.026);

                box(
                    g,
                    0.061, 0.011, 0.024,
                    0, 0.0055, z,
                    silver
                );

                box(
                    g,
                    0.025, 0.012, 0.021,
                    0, 0.007, z,
                    gold
                );
            }
        });

        rb(
            g,
            0.065, 0.014, 0.041,
            0.004,
            0, 0.009, -0.174,
            silver
        );

        cyl(
            g,
            0.053, 0.051, 0.027,
            0, 0.0165, 0,
            silver,
            24,
            true
        );

        const bezel = torus(
            g,
            0.046, 0.005,
            0, 0.032, 0,
            gold,
            5, 24
        );

        bezel.rotation.x = -PI / 2;

        const dial = texture(
            "partB_watch_dial",
            256, 256,
            function (ctx, w, h) {
                ctx.clearRect(0, 0, w, h);

                const grad = ctx.createRadialGradient(
                    110, 100, 5,
                    128, 128, 128
                );

                grad.addColorStop(0, "#526c65");
                grad.addColorStop(1, "#203d37");

                ctx.fillStyle = grad;

                ctx.beginPath();
                ctx.arc(128, 128, 126, 0, TAU);
                ctx.fill();

                for (let i = 0; i < 12; i++) {
                    ctx.save();

                    ctx.translate(128, 128);
                    ctx.rotate(i * TAU / 12);

                    ctx.fillStyle = "#dec38b";

                    ctx.fillRect(
                        -3,
                        -108,
                        6,
                        i % 3 === 0 ? 22 : 15
                    );

                    ctx.restore();
                }

                text(
                    ctx,
                    "WOLLOO",
                    128, 70,
                    19, "#e1ca98"
                );

                text(
                    ctx,
                    "AUTOMATIC",
                    128, 183,
                    12, "#b2b9a6"
                );

                /*
                 * 날짜 표시창.
                 */
                ctx.fillStyle = "#ebe4cd";
                ctx.fillRect(177, 115, 29, 23);

                text(
                    ctx,
                    "11",
                    191, 127,
                    16, "#4b534a"
                );

                ctx.lineCap = "round";

                ctx.strokeStyle = "#e1d2a8";
                ctx.lineWidth = 8;

                ctx.beginPath();
                ctx.moveTo(128, 128);
                ctx.lineTo(85, 100);
                ctx.stroke();

                ctx.lineWidth = 5;

                ctx.beginPath();
                ctx.moveTo(128, 128);
                ctx.lineTo(192, 87);
                ctx.stroke();

                ctx.strokeStyle = "#e1ac76";
                ctx.lineWidth = 2;

                ctx.beginPath();
                ctx.moveTo(128, 128);
                ctx.lineTo(107, 213);
                ctx.stroke();
            },
            { srgb: true }
        );

        const face = mesh(
            g,
            cachedGeo(
                "partB_watch_face",
                function () {
                    return new T.CircleGeometry(
                        0.0435, 32
                    );
                }
            ),
            imageMaterial(dial),
            0, 0.033, 0,
            false
        );

        face.rotation.x = -PI / 2;

        sideDisk(
            g,
            0.010, 0.014,
            0.056, 0.017, 0,
            gold,
            12
        );
    });

    /* --------------------------------------------------------
     * gamepad — 게임패드
     * 최대 0.50 x 0.50
     * 높이 0.06
     * -------------------------------------------------------- */

    register("gamepad", function (g) {
        const shell = plastic(0xe3e5e1);
        const dark = plastic(0x333c47);

        /*
         * 일체형 둥근 컨트롤러 실루엣.
         */
        const shape = new T.Shape();

        shape.moveTo(-0.130, -0.065);

        shape.quadraticCurveTo(
            -0.165, -0.075,
            -0.181, -0.035
        );

        shape.lineTo(-0.202, 0.059);

        shape.quadraticCurveTo(
            -0.205, 0.104,
            -0.162, 0.113
        );

        shape.quadraticCurveTo(
            -0.115, 0.118,
            -0.075, 0.063
        );

        shape.lineTo(0.075, 0.063);

        shape.quadraticCurveTo(
            0.115, 0.118,
            0.162, 0.113
        );

        shape.quadraticCurveTo(
            0.205, 0.104,
            0.202, 0.059
        );

        shape.lineTo(0.181, -0.035);

        shape.quadraticCurveTo(
            0.165, -0.075,
            0.130, -0.065
        );

        shape.closePath();

        const body = extrude(
            g,
            "partB_gamepad_body",
            shape,
            0.030,
            0.009,
            0, 0.009, 0,
            shell,
            true
        );

        body.rotation.x = -PI / 2;

        /*
         * 중앙 검은 패널.
         */
        rb(
            g,
            0.125, 0.006, 0.065,
            0.0025,
            0, 0.044, 0.027,
            dark
        );

        /*
         * 아날로그 스틱 2개.
         */
        [-1, 1].forEach(function (s) {
            cyl(
                g,
                0.027, 0.027, 0.005,
                s * 0.061,
                0.0445, -0.032,
                dark,
                14
            );

            cyl(
                g,
                0.012, 0.014, 0.008,
                s * 0.061,
                0.051, -0.032,
                C.rubber,
                10
            );

            cyl(
                g,
                0.021, 0.019, 0.006,
                s * 0.061,
                0.057, -0.032,
                plastic(0x4b5562),
                14
            );
        });

        /*
         * 십자 방향키.
         */
        box(
            g,
            0.051, 0.008, 0.019,
            -0.127, 0.048, 0.032,
            dark
        );

        box(
            g,
            0.019, 0.008, 0.051,
            -0.127, 0.0485, 0.032,
            dark
        );

        /*
         * ABXY 버튼.
         */
        const buttons = [
            [0, -0.024, 0x78b38b, "A"],
            [0.024, 0, 0xd97979, "B"],
            [-0.024, 0, 0x799cce, "X"],
            [0, 0.024, 0xd6b873, "Y"]
        ];

        buttons.forEach(function (a, i) {
            cyl(
                g,
                0.012, 0.012, 0.008,
                0.127 + a[0],
                0.049,
                0.031 + a[1],
                plastic(a[2]),
                10
            );

            topLabel(
                g,
                "gamepad_key_" + i,
                a[3],
                0.020, 0.020,
                0.127 + a[0],
                0.0535,
                0.031 + a[1],
                {
                    fg: "#eef1ea",
                    size: 75
                }
            );
        });

        /*
         * 상단 트리거.
         */
        [-1, 1].forEach(function (s) {
            rb(
                g,
                0.078, 0.016, 0.022,
                0.007,
                s * 0.118,
                0.031, -0.075,
                dark
            );
        });

        box(
            g,
            0.048, 0.003, 0.006,
            0, 0.048, 0.069,
            glow(0x82c7e5, 0.65)
        );

        box(
            g,
            0.021, 0.009, 0.005,
            0, 0.023, -0.072,
            C.dark
        );
    });

    /* --------------------------------------------------------
     * headphone — 노이즈캔슬링 헤드폰
     * 최대 0.50 x 0.50
     * 높이 약 0.19
     *
     * 책상에 세워 둔 치비 스타일 오버이어 헤드폰.
     * -------------------------------------------------------- */

    register("headphone", function (g) {
        const shell = plastic(0x424e5d);
        const cushion = leather(0x2b3037);
        const metalMat = metal(0x9aa8b5);

        /*
         * 실제 곡선형 헤드밴드.
         */
        const points = [];

        for (let i = 0; i <= 14; i++) {
            const a =
                0.05 + i / 14 * (PI - 0.1);

            points.push([
                Math.cos(a) * 0.103,
                0.065 + Math.sin(a) * 0.110,
                -0.005
            ]);
        }

        tube(
            g, points,
            0.015,
            shell,
            20, 6,
            false,
            true
        );

        /*
         * 헤드밴드 안쪽 쿠션.
         */
        const inner = [];

        for (let i = 0; i <= 10; i++) {
            const a =
                PI * 0.22 +
                i / 10 * PI * 0.56;

            inner.push([
                Math.cos(a) * 0.091,
                0.065 + Math.sin(a) * 0.097,
                -0.004
            ]);
        }

        tube(
            g, inner,
            0.012,
            cushion,
            14, 6
        );

        [-1, 1].forEach(function (s) {
            rb(
                g,
                0.021, 0.052, 0.026,
                0.006,
                s * 0.103,
                0.079, -0.005,
                metalMat
            );

            /*
             * 타원형 이어컵.
             */
            const ear = group(
                g,
                s * 0.105,
                0.042, 0
            );

            ear.rotation.z = s * 0.08;

            sphere(
                ear,
                0.030, 0.041, 0.043,
                0, 0, 0,
                shell,
                10,
                true
            );

            const rim = torus(
                ear,
                0.034, 0.005,
                s * 0.022, 0, 0,
                metalMat,
                4, 18
            );

            rim.rotation.y = PI / 2;

            const pad = torus(
                ear,
                0.030, 0.011,
                -s * 0.025, 0, 0,
                cushion,
                6, 20
            );

            pad.rotation.y = PI / 2;

            sideDisk(
                ear,
                0.025, 0.006,
                -s * 0.024,
                0, 0,
                C.dark,
                16
            );

            sideDisk(
                ear,
                0.020, 0.004,
                s * 0.029,
                0, 0,
                shell,
                14
            );
        });

        /*
         * 전원 / 볼륨 / 충전 포트.
         */
        for (let i = 0; i < 3; i++) {
            rb(
                g,
                0.009, 0.010, 0.006,
                0.002,
                0.129,
                0.021 + i * 0.014,
                0.021,
                C.dark
            );
        }

        box(
            g,
            0.009, 0.003, 0.013,
            0.11, 0.006, 0.018,
            C.black
        );

        sphere(
            g,
            0.003, 0.003, 0.003,
            0.132, 0.061, 0.018,
            glow(0x8fd9b4, 0.5),
            6
        );
    });

    /* ========================================================
     * PART B 종료
     *
     * 등록 완료 ID — 총 29개
     *
     * [모니터 3종]
     * mon_basic
     * mon_dual
     * mon_curve
     *
     * [키보드 / 노트북 2종]
     * kbd_mech
     * laptop
     *
     * [전자기기 4종]
     * tv_retro
     * speaker
     * speaker_big
     * pc_game
     *
     * [음료 및 음식 4종]
     * mug
     * iced
     * ramen
     * cake
     *
     * [사무용 소품 및 조명 4종]
     * calendar
     * nameplate
     * lamp_desk
     * lamp_mood
     *
     * [피규어 및 장식품 5종]
     * figure
     * duck
     * books
     * trophy_s
     * lego
     *
     * [식물 및 어항 4종]
     * cactus
     * bonsai
     * succulent
     * fishbowl
     *
     * [프리미엄 액세서리 3종]
     * watch
     * gamepad
     * headphone
     *
     * ========================================================
     * 사용 예시:
     *
     * const desk = window.DECO2.make("desk_basic");
     * const monitor = window.DECO2.make("mon_curve");
     * const keyboard = window.DECO2.make("kbd_mech");
     * const coffee = window.DECO2.make("iced");
     *
     * monitor.position.set(0, 1.02, -0.18);
     * keyboard.position.set(0, 1.02, 0.19);
     * coffee.position.set(1.0, 1.02, 0.18);
     *
     * desk.add(monitor, keyboard, coffee);
     * scene.add(desk);
     *
     * ========================================================
     * 현재 작업 상태
     *
     * PART A — 완료 (가구 17종 및 공통 유틸)
     * PART B — 완료 (전자기기 및 소품 29종)
     * PART C — 이전 메시지에서 제공 (33종)
     *
     * fishbowl 중복 등록 1개 제외:
     * A + B + C = 고유 ID 78종
     *
     * 최종 코드 배치 순서:
     *
     * PART A
     * PART B
     * PART C
     * PART D
     *
     * 다음 PART D — RIDE2 탈것 22종
     *
     * rd_robovac
     * rd_chair
     * rd_skate
     * rd_scooter
     * rd_turtle
     * rd_cart
     * rd_bike
     * rd_wheelchair
     * rd_duck
     * rd_panda
     * rd_camel
     * rd_horse
     * rd_cat
     * rd_moto
     * rd_dino
     * rd_hover
     * rd_cloud
     * rd_broom
     * rd_unicorn
     * rd_carpet
     * rd_car
     * rd_ufo
     *
     * rd_human / rd_piggy 제작 제외.
     *
     * "다음" 입력 시 PART D 진행.
     * ======================================================== */

})();