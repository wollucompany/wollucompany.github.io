/* ============================================================
 * 월루 컴퍼니 — DECO2 / PART C
 * Three.js r128
 *
 * C-00. 추가 공통 유틸리티
 * C-01. 벽 장식 13종
 * C-02. 대형 식물 3종
 * C-03. 동물 및 어항 5종
 * C-04. 나머지 바닥 소품 3종
 * C-05. 대형 가구 및 장식품 9종
 *
 * 총 33종
 *
 * PART A, B 아래에 이어 붙일 것.
 * 기존 window.DECO2.make(id) 계약 유지.
 *
 * 벽 장식:
 * 원점 = 벽 접촉면 하단 중앙
 * +Z = 방 안쪽
 *
 * 벽걸이 에어컨, TV, 네온사인처럼 기존 높이를 그대로
 * 적용하면 비율이 부자연스러운 품목은 실제 물체 비율을
 * 우선하여 높이를 조정함.
 *
 * fishbowl 등 이전 파트와 중복 등록된 ID가 있다면
 * 이번 파트의 모델로 교체됨.
 *
 * 외부 모델 / 외부 이미지 사용 없음.
 * Three.js r128 기준 작성.
 * 실제 게임 내 렌더링 및 삼각형 수 검증은 미실시.
 * ============================================================ */

(function () {
    "use strict";

    const U = window.__DECO2_UTIL;

    if (!U) {
        throw new Error("DECO2 PART C requires PART A.");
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
     * C-00. 추가 공통 유틸리티
     * ======================================================== */

    function disk(
        g, r, depth,
        x, y, z,
        material, seg, shadow
    ) {
        const m = cyl(
            g,
            r, r, depth,
            x, y, z,
            material,
            seg || 16,
            shadow
        );

        m.rotation.x = PI / 2;

        return m;
    }

    function ellipsoid(
        g,
        rx, ry, rz,
        x, y, z,
        material,
        rotationZ,
        rotationX,
        seg,
        shadow
    ) {
        const m = sphere(
            g,
            rx, ry, rz,
            x, y, z,
            material,
            seg || 10,
            shadow
        );

        m.rotation.z = rotationZ || 0;
        m.rotation.x = rotationX || 0;

        return m;
    }

    function polygon(
        g,
        key,
        points,
        depth,
        x, y, z,
        material,
        bevel,
        shadow
    ) {
        const shape = new T.Shape();

        shape.moveTo(points[0][0], points[0][1]);

        for (let i = 1; i < points.length; i++) {
            shape.lineTo(points[i][0], points[i][1]);
        }

        shape.closePath();

        return extrude(
            g,
            "partC_" + key,
            shape,
            depth,
            bevel || 0,
            x, y, z,
            material,
            shadow
        );
    }

    function canvasRoundRect(ctx, x, y, w, h, r) {
        r = Math.min(r, w / 2, h / 2);

        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + w - r, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + h - r);

        ctx.quadraticCurveTo(
            x + w,
            y + h,
            x + w - r,
            y + h
        );

        ctx.lineTo(x + r, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - r);
        ctx.lineTo(x, y + r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.closePath();
    }

    function canvasText(
        ctx,
        text,
        x, y,
        size,
        color,
        weight,
        align
    ) {
        ctx.font =
            (weight || "bold") + " " +
            size + "px " +
            "'Malgun Gothic', 'Apple SD Gothic Neo', sans-serif";

        ctx.fillStyle = color || "#ffffff";
        ctx.textAlign = align || "center";
        ctx.textBaseline = "middle";

        ctx.fillText(text, x, y);
    }

    function pictureMaterial(tex, emissiveColor, intensity) {
        return mat(0xffffff, {
            map: tex,
            shininess: 2,
            specular: 0x111111,
            emissive: emissiveColor || 0,
            emissiveIntensity:
                intensity === undefined ? 1 : intensity
        });
    }

    function horizontalPlane(
        g,
        w, d,
        x, y, z,
        material
    ) {
        const p = plane(
            g,
            w, d,
            x, y, z,
            material
        );

        p.rotation.x = -PI / 2;

        return p;
    }

    function wallPicture(
        g,
        w, h,
        frameColor,
        tex,
        opt
    ) {
        opt = opt || {};

        const border = opt.border || 0.035;
        const depth = opt.depth || 0.045;

        const frameMat = opt.metal
            ? metal(frameColor)
            : wood(frameColor);

        const backMat = matte(
            opt.backColor || 0x544e46
        );

        box(
            g,
            w - 0.012,
            h - 0.012,
            0.018,
            0, h / 2, 0.009,
            backMat,
            true
        );

        [-1, 1].forEach(function (s) {
            rb(
                g,
                border,
                h,
                depth,
                0.008,
                s * (w - border) / 2,
                h / 2,
                depth / 2,
                frameMat
            );

            rb(
                g,
                w - border * 2,
                border,
                depth,
                0.008,
                0,
                s === -1
                    ? border / 2
                    : h - border / 2,
                depth / 2,
                frameMat
            );
        });

        const paper = plane(
            g,
            w - border * 2 + 0.002,
            h - border * 2 + 0.002,
            0, h / 2, depth - 0.006,
            pictureMaterial(tex)
        );

        paper.name = "artwork";

        return paper;
    }

    /* --------------------------------------------------------
     * 절차적 풍경화 텍스처
     * -------------------------------------------------------- */

    function landscapeTexture(mode) {
        return texture(
            "partC_landscape_" + mode,
            512, 512,
            function (ctx, w, h) {
                const rnd = seeded(
                    mode === "mountain" ? 219 : 731
                );

                const sky = ctx.createLinearGradient(
                    0, 0, 0, h
                );

                if (mode === "mountain") {
                    sky.addColorStop(0, "#93bbc1");
                    sky.addColorStop(0.55, "#dce4ca");
                    sky.addColorStop(1, "#e7ceb0");
                } else {
                    sky.addColorStop(0, "#91bad3");
                    sky.addColorStop(0.65, "#f3d7b0");
                    sky.addColorStop(1, "#e6b78a");
                }

                ctx.fillStyle = sky;
                ctx.fillRect(0, 0, w, h);

                ctx.fillStyle = "#fff2c9";
                ctx.beginPath();

                ctx.arc(
                    w * 0.72,
                    h * 0.22,
                    w * 0.10,
                    0, TAU
                );

                ctx.fill();

                const layers = mode === "mountain"
                    ? [
                        "#8fa9a8",
                        "#78968f",
                        "#5b8077",
                        "#42685d",
                        "#2c5448"
                    ]
                    : [
                        "#9caeb4",
                        "#819e9b",
                        "#6c8e80",
                        "#557967",
                        "#355c4e"
                    ];

                layers.forEach(function (color, j) {
                    const startY = h * (0.32 + j * 0.105);

                    ctx.beginPath();
                    ctx.moveTo(0, h);
                    ctx.lineTo(0, startY);

                    const step = mode === "mountain"
                        ? 48
                        : 64;

                    for (let x = 0; x <= w + step; x += step) {
                        const y =
                            startY +
                            Math.sin(
                                x * 0.013 + j * 1.4
                            ) * (30 + j * 3) -
                            rnd() * (42 + j * 3);

                        ctx.lineTo(x, y);
                    }

                    ctx.lineTo(w, h);
                    ctx.closePath();
                    ctx.fillStyle = color;
                    ctx.fill();
                });

                if (mode !== "mountain") {
                    ctx.fillStyle = "#b3ced0";

                    ctx.beginPath();
                    ctx.moveTo(w * 0.53, h * 0.62);

                    ctx.bezierCurveTo(
                        w * 0.83, h * 0.74,
                        w * 0.24, h * 0.78,
                        w * 0.34, h
                    );

                    ctx.lineTo(w * 0.77, h);

                    ctx.bezierCurveTo(
                        w * 0.47, h * 0.83,
                        w * 0.94, h * 0.70,
                        w * 0.53, h * 0.62
                    );

                    ctx.fill();
                }

                for (let i = 0; i < 45; i++) {
                    const x = rnd() * w;
                    const y = h * 0.72 + rnd() * h * 0.28;
                    const tall = 12 + rnd() * 38;

                    if (
                        mode !== "mountain" &&
                        x > w * 0.32 &&
                        x < w * 0.73
                    ) {
                        continue;
                    }

                    ctx.fillStyle =
                        i % 2 === 0
                            ? "#294b40"
                            : "#416556";

                    for (let j = 0; j < 3; j++) {
                        const yy = y - tall + j * tall * 0.23;
                        const s = tall * (0.16 + j * 0.045);

                        ctx.beginPath();
                        ctx.moveTo(x, yy);
                        ctx.lineTo(x - s, yy + tall * 0.55);
                        ctx.lineTo(x + s, yy + tall * 0.55);
                        ctx.closePath();
                        ctx.fill();
                    }
                }

                /*
                 * 미세한 종이 / 인쇄 질감.
                 */
                for (let i = 0; i < 4500; i++) {
                    ctx.fillStyle =
                        i % 2 === 0
                            ? "rgba(255,255,255,0.035)"
                            : "rgba(0,0,0,0.025)";

                    ctx.fillRect(
                        rnd() * w,
                        rnd() * h,
                        1 + rnd() * 2,
                        1
                    );
                }
            },
            { srgb: true }
        );
    }

    /* --------------------------------------------------------
     * 귀여운 사내 포스터 텍스처
     * -------------------------------------------------------- */

    function posterTexture(mode) {
        return texture(
            "partC_poster_" + mode,
            512, 768,
            function (ctx, w, h) {
                const go = mode === "go";

                ctx.fillStyle = go
                    ? "#f7e6c8"
                    : "#f5dfd4";

                ctx.fillRect(0, 0, w, h);

                ctx.strokeStyle = go
                    ? "#376754"
                    : "#b94943";

                ctx.lineWidth = 12;
                ctx.strokeRect(23, 23, w - 46, h - 46);

                canvasText(
                    ctx,
                    "WOLLOO COMPANY",
                    w / 2, 72,
                    24,
                    go ? "#376754" : "#b94943"
                );

                if (go) {
                    canvasText(
                        ctx,
                        "칼퇴",
                        w / 2, 165,
                        105,
                        "#2c5947"
                    );

                    /*
                     * 시계 + 퇴근 화살표.
                     */
                    ctx.fillStyle = "#447c65";
                    ctx.beginPath();
                    ctx.arc(256, 370, 144, 0, TAU);
                    ctx.fill();

                    ctx.fillStyle = "#fff9e8";
                    ctx.beginPath();
                    ctx.arc(256, 370, 124, 0, TAU);
                    ctx.fill();

                    ctx.strokeStyle = "#365749";
                    ctx.lineWidth = 7;
                    ctx.lineCap = "round";

                    for (let i = 0; i < 12; i++) {
                        const a = i * TAU / 12;

                        ctx.beginPath();

                        ctx.moveTo(
                            256 + Math.sin(a) * 103,
                            370 + Math.cos(a) * 103
                        );

                        ctx.lineTo(
                            256 + Math.sin(a) * 113,
                            370 + Math.cos(a) * 113
                        );

                        ctx.stroke();
                    }

                    ctx.lineWidth = 12;
                    ctx.beginPath();
                    ctx.moveTo(256, 370);
                    ctx.lineTo(256, 455);
                    ctx.stroke();

                    ctx.lineWidth = 8;
                    ctx.beginPath();
                    ctx.moveTo(256, 370);
                    ctx.lineTo(256, 270);
                    ctx.stroke();

                    ctx.fillStyle = "#d79a54";
                    ctx.beginPath();
                    ctx.arc(256, 370, 12, 0, TAU);
                    ctx.fill();

                    canvasText(
                        ctx,
                        "18:00",
                        w / 2, 570,
                        65,
                        "#2c5947"
                    );

                    canvasText(
                        ctx,
                        "퇴근은 권리입니다.",
                        w / 2, 654,
                        34,
                        "#456455"
                    );

                    canvasText(
                        ctx,
                        "WORK HARD. LEAVE ON TIME.",
                        w / 2, 704,
                        19,
                        "#456455"
                    );
                } else {
                    canvasText(
                        ctx,
                        "월루 금지",
                        w / 2, 165,
                        70,
                        "#ac413e"
                    );

                    /*
                     * 모니터 앞에서 자는 고양이.
                     */
                    ctx.fillStyle = "#454854";

                    canvasRoundRect(
                        ctx,
                        98, 405,
                        316, 142,
                        20
                    );

                    ctx.fill();

                    ctx.fillStyle = "#74808c";

                    canvasRoundRect(
                        ctx,
                        112, 419,
                        288, 112,
                        11
                    );

                    ctx.fill();

                    ctx.fillStyle = "#daa36c";

                    ctx.beginPath();
                    ctx.ellipse(
                        256, 337,
                        119, 96,
                        0, 0, TAU
                    );

                    ctx.fill();

                    [-1, 1].forEach(function (s) {
                        ctx.beginPath();
                        ctx.moveTo(256 + s * 116, 316);
                        ctx.lineTo(256 + s * 87, 210);
                        ctx.lineTo(256 + s * 25, 278);
                        ctx.closePath();
                        ctx.fill();

                        ctx.fillStyle = "#d78f86";

                        ctx.beginPath();
                        ctx.moveTo(256 + s * 87, 244);
                        ctx.lineTo(256 + s * 104, 294);
                        ctx.lineTo(256 + s * 49, 279);
                        ctx.closePath();
                        ctx.fill();

                        ctx.fillStyle = "#daa36c";
                    });

                    ctx.strokeStyle = "#684a3b";
                    ctx.lineWidth = 8;
                    ctx.lineCap = "round";

                    [-1, 1].forEach(function (s) {
                        ctx.beginPath();

                        ctx.arc(
                            256 + s * 42,
                            342,
                            18,
                            0.12,
                            PI - 0.12
                        );

                        ctx.stroke();
                    });

                    ctx.fillStyle = "#8b5b51";

                    ctx.beginPath();
                    ctx.arc(256, 365, 9, 0, TAU);
                    ctx.fill();

                    canvasText(
                        ctx,
                        "Z z z",
                        386, 240,
                        45,
                        "#6b7581"
                    );

                    ctx.strokeStyle = "#d4514b";
                    ctx.lineWidth = 21;

                    ctx.beginPath();
                    ctx.arc(256, 375, 187, 0, TAU);
                    ctx.stroke();

                    ctx.beginPath();
                    ctx.moveTo(125, 243);
                    ctx.lineTo(387, 507);
                    ctx.stroke();

                    canvasText(
                        ctx,
                        "부장님이 보고 있다!",
                        w / 2, 630,
                        38,
                        "#9e433d"
                    );

                    canvasText(
                        ctx,
                        "NO SLEEPING AT WORK",
                        w / 2, 698,
                        21,
                        "#9e433d"
                    );
                }
            },
            { srgb: true }
        );
    }

    /* ========================================================
     * C-01. WALL DECORATIONS — 벽 장식 13종
     * ======================================================== */

    /* --------------------------------------------------------
     * clock — 벽시계
     * 폭 0.50 이하
     *
     * 원형 시계 + 짧은 진자 케이스.
     * -------------------------------------------------------- */

    register("clock", function (g) {
        const woodMat = wood(0x886344);
        const gold = metal(C.brass);

        rb(
            g,
            0.245, 0.82, 0.075,
            0.035,
            0, 0.41, 0.0375,
            woodMat,
            true
        );

        rb(
            g,
            0.175, 0.66, 0.020,
            0.028,
            0, 0.40, 0.084,
            matte(0x493d33)
        );

        rod(
            g,
            [0, 0.72, 0.103],
            [0, 0.205, 0.103],
            0.007,
            gold,
            6
        );

        disk(
            g,
            0.069, 0.018,
            0, 0.205, 0.109,
            gold,
            18
        );

        disk(
            g,
            0.052, 0.004,
            0, 0.205, 0.120,
            metal(0xddbd80),
            16
        );

        rb(
            g,
            0.205, 0.69, 0.006,
            0.002,
            0, 0.402, 0.128,
            glass(0xe4f2ff, 0.12)
        );

        disk(
            g,
            0.242, 0.091,
            0, 1.055, 0.046,
            woodMat,
            32,
            true
        );

        disk(
            g,
            0.223, 0.013,
            0, 1.055, 0.097,
            gold,
            32
        );

        const tex = texture(
            "partC_clock_face",
            512, 512,
            function (ctx, w, h) {
                ctx.clearRect(0, 0, w, h);

                ctx.fillStyle = "#f4edda";

                ctx.beginPath();
                ctx.arc(256, 256, 252, 0, TAU);
                ctx.fill();

                ctx.strokeStyle = "#c9b99a";
                ctx.lineWidth = 4;

                ctx.beginPath();
                ctx.arc(256, 256, 225, 0, TAU);
                ctx.stroke();

                for (let i = 0; i < 60; i++) {
                    const a = i * TAU / 60;
                    const r = i % 5 === 0 ? 207 : 218;

                    ctx.strokeStyle = "#4d4740";
                    ctx.lineWidth = i % 5 === 0 ? 5 : 2;

                    ctx.beginPath();

                    ctx.moveTo(
                        256 + Math.sin(a) * r,
                        256 + Math.cos(a) * r
                    );

                    ctx.lineTo(
                        256 + Math.sin(a) * 229,
                        256 + Math.cos(a) * 229
                    );

                    ctx.stroke();
                }

                for (let i = 1; i <= 12; i++) {
                    const a = i * TAU / 12;

                    canvasText(
                        ctx,
                        String(i),
                        256 + Math.sin(a) * 177,
                        256 - Math.cos(a) * 177,
                        42,
                        "#413a31"
                    );
                }

                canvasText(
                    ctx,
                    "WOLLOO",
                    256, 164,
                    22,
                    "#8c7a62"
                );

                canvasText(
                    ctx,
                    "QUARTZ",
                    256, 330,
                    16,
                    "#8c7a62"
                );
            },
            { srgb: true }
        );

        plane(
            g,
            0.424, 0.424,
            0, 1.055, 0.105,
            mat(0xffffff, {
                map: tex,
                transparent: true,
                shininess: 2
            })
        );

        /*
         * 시각은 10:10.
         * 시침과 분침은 실제 입체 메쉬.
         */
        function clockHand(length, width, angle, z, color) {
            const pivot = group(g, 0, 1.055, z);

            pivot.rotation.z = angle;

            rb(
                pivot,
                width, length, 0.005,
                0.002,
                0, length / 2 - 0.012, 0,
                matte(color)
            );
        }

        clockHand(
            0.104, 0.013,
            PI / 3 - PI / 36,
            0.111, 0x39352f
        );

        clockHand(
            0.154, 0.008,
            -PI / 3,
            0.119, 0x39352f
        );

        clockHand(
            0.173, 0.003,
            PI * 0.88,
            0.125, 0xb8443d
        );

        disk(
            g,
            0.012, 0.009,
            0, 1.055, 0.130,
            gold,
            10
        );

        disk(
            g,
            0.209, 0.006,
            0, 1.055, 0.139,
            glass(0xe6f4ff, 0.09),
            32
        );
    });

    /* --------------------------------------------------------
     * memo_board — 코르크 메모판
     * 폭 0.98 / 높이 1.30
     * -------------------------------------------------------- */

    register("memo_board", function (g) {
        const frameMat = wood(0xbe9769);

        const cork = texture(
            "partC_cork",
            256, 256,
            function (ctx, w, h) {
                const rnd = seeded(6421);

                ctx.fillStyle = "#c49b6c";
                ctx.fillRect(0, 0, w, h);

                for (let i = 0; i < 5000; i++) {
                    const v = 105 + Math.floor(rnd() * 90);

                    ctx.fillStyle =
                        "rgba(" +
                        v + "," +
                        Math.floor(v * 0.78) + "," +
                        Math.floor(v * 0.55) + ",0.32)";

                    ctx.fillRect(
                        rnd() * w,
                        rnd() * h,
                        1 + rnd() * 3,
                        1 + rnd() * 2
                    );
                }
            }
        );

        rb(
            g,
            0.98, 1.30, 0.045,
            0.018,
            0, 0.65, 0.0225,
            frameMat,
            true
        );

        box(
            g,
            0.895, 1.215, 0.008,
            0, 0.65, 0.047,
            mat(0xbf986c, {
                bumpMap: cork,
                bumpScale: 0.006,
                shininess: 3
            })
        );

        const notes = [
            {
                x: -0.22, y: 1.00,
                w: 0.32, h: 0.23,
                r: -0.07, color: 0xffe6a0,
                pin: 0xd55b5b,
                lines: ["TODAY", "회의 14:00", "보고서 제출"]
            },
            {
                x: 0.235, y: 0.97,
                w: 0.26, h: 0.28,
                r: 0.08, color: 0xe5ecd7,
                pin: 0x4c906f,
                lines: ["TO DO", "□ 자료 정리", "□ 메일 확인"]
            },
            {
                x: -0.19, y: 0.62,
                w: 0.33, h: 0.33,
                r: 0.035, color: 0xf2f0e8,
                pin: 0x557fc1,
                lines: ["MONTHLY", "TEAM PLAN", "01 02 03 04", "05 06 07 08"]
            },
            {
                x: 0.235, y: 0.63,
                w: 0.27, h: 0.20,
                r: -0.12, color: 0xe6bbc3,
                pin: 0xb55064,
                lines: ["REMINDER", "칼퇴하기!"]
            },
            {
                x: -0.15, y: 0.22,
                w: 0.29, h: 0.20,
                r: 0.09, color: 0xc0dce7,
                pin: 0xe5b257,
                lines: ["COFFEE", "TIME"]
            },
            {
                x: 0.22, y: 0.25,
                w: 0.29, h: 0.28,
                r: -0.045, color: 0xffedb5,
                pin: 0x5c819c,
                lines: ["D-DAY", "금요일까지", "화이팅 :)"]
            }
        ];

        notes.forEach(function (n, i) {
            const p = group(g, n.x, n.y, 0.058);

            p.rotation.z = n.r;

            box(
                p,
                n.w, n.h, 0.004,
                0, 0, 0,
                matte(n.color)
            );

            label(
                p,
                "memo_note_" + i,
                n.lines,
                n.w * 0.93,
                n.h * 0.88,
                0, -0.009, 0.003,
                {
                    fg: "#5b5146",
                    size: 27
                }
            );

            disk(
                p,
                0.015, 0.017,
                0,
                n.h / 2 - 0.019,
                0.012,
                plastic(n.pin),
                8
            );
        });
    });

    /* --------------------------------------------------------
     * frame — 풍경 액자
     * -------------------------------------------------------- */

    register("frame", function (g) {
        const tex = landscapeTexture("river");

        wallPicture(
            g,
            0.98, 1.32,
            0x936a47,
            tex,
            {
                border: 0.052,
                depth: 0.045
            }
        );
    });

    /* --------------------------------------------------------
     * poster_go — 칼퇴 포스터
     * -------------------------------------------------------- */

    register("poster_go", function (g) {
        wallPicture(
            g,
            0.96, 1.38,
            0x425f51,
            posterTexture("go"),
            {
                border: 0.018,
                depth: 0.022
            }
        );
    });

    /* --------------------------------------------------------
     * poster_mtn — 산 풍경화
     * -------------------------------------------------------- */

    register("poster_mtn", function (g) {
        wallPicture(
            g,
            0.96, 1.35,
            0xd0bc98,
            landscapeTexture("mountain"),
            {
                border: 0.024,
                depth: 0.028
            }
        );
    });

    /* --------------------------------------------------------
     * poster_cat — 월루 금지 포스터
     * -------------------------------------------------------- */

    register("poster_cat", function (g) {
        wallPicture(
            g,
            0.96, 1.38,
            0x8d5149,
            posterTexture("cat"),
            {
                border: 0.018,
                depth: 0.022
            }
        );
    });

    /* --------------------------------------------------------
     * aircon — 벽걸이 에어컨
     *
     * 실제 본체 비율 우선.
     * 폭 1.48 / 높이 약 0.39 / 깊이 0.23
     * -------------------------------------------------------- */

    register("aircon", function (g) {
        const shell = plastic(0xf1f2ed);
        const trim = plastic(0xd5dbdc);
        const dark = matte(0x444f55);

        rb(
            g,
            1.46, 0.36, 0.205,
            0.062,
            0, 0.20, 0.1025,
            shell,
            true,
            2
        );

        rb(
            g,
            1.37, 0.225, 0.045,
            0.020,
            0, 0.245, 0.198,
            plastic(0xfaf9f4),
            true
        );

        box(
            g,
            1.31, 0.067, 0.035,
            0, 0.078, 0.201,
            dark
        );

        /*
         * 송풍구의 수직 루버.
         */
        for (let i = 0; i < 15; i++) {
            const fin = box(
                g,
                0.012, 0.058, 0.052,
                -0.61 + i * 0.087,
                0.078, 0.205,
                trim
            );

            fin.rotation.y = -0.16;
        }

        const vane = rb(
            g,
            1.32, 0.015, 0.092,
            0.005,
            0, 0.039, 0.179,
            shell
        );

        vane.rotation.x = -0.32;

        /*
         * 상단 흡기 슬롯.
         */
        for (let i = 0; i < 15; i++) {
            box(
                g,
                0.054, 0.003, 0.095,
                -0.61 + i * 0.087,
                0.381,
                0.102,
                C.gray
            );
        }

        box(
            g,
            0.18, 0.055, 0.006,
            0.54, 0.245, 0.224,
            matte(0xced6d3)
        );

        label(
            g,
            "aircon_display",
            "24°C",
            0.16, 0.053,
            0.54, 0.245, 0.228,
            {
                fg: "#487461",
                size: 60
            }
        );

        disk(
            g,
            0.007, 0.003,
            0.62, 0.185, 0.223,
            glow(0x64e5a0, 0.5),
            8
        );

        label(
            g,
            "aircon_brand",
            "WIND",
            0.14, 0.035,
            -0.55, 0.245, 0.223,
            {
                fg: "#798580",
                size: 36
            }
        );
    });

    /* --------------------------------------------------------
     * painting — 추상화
     * 특정 실존 작품 복제 없이 독창적인 추상 구성.
     * -------------------------------------------------------- */

    register("painting", function (g) {
        const tex = texture(
            "partC_abstract_painting",
            512, 512,
            function (ctx, w, h) {
                const rnd = seeded(2845);

                ctx.fillStyle = "#e6ddcb";
                ctx.fillRect(0, 0, w, h);

                const palette = [
                    "#263f49",
                    "#c67e55",
                    "#d6b25f",
                    "#6e8e80",
                    "#d8c6a8",
                    "#ad5e55"
                ];

                for (let i = 0; i < 20; i++) {
                    ctx.save();

                    ctx.translate(
                        rnd() * w,
                        rnd() * h
                    );

                    ctx.rotate(rnd() * PI);

                    ctx.fillStyle =
                        palette[i % palette.length];

                    ctx.globalAlpha = 0.5 + rnd() * 0.5;

                    ctx.beginPath();

                    ctx.ellipse(
                        0, 0,
                        20 + rnd() * 125,
                        15 + rnd() * 84,
                        0,
                        0, TAU
                    );

                    ctx.fill();
                    ctx.restore();
                }

                ctx.strokeStyle = "#283e43";
                ctx.lineWidth = 9;

                ctx.beginPath();
                ctx.moveTo(46, 410);
                ctx.bezierCurveTo(
                    80, 110,
                    390, 460,
                    458, 96
                );

                ctx.stroke();

                ctx.strokeStyle = "#c69054";
                ctx.lineWidth = 6;

                for (let i = 0; i < 4; i++) {
                    ctx.beginPath();

                    ctx.arc(
                        338, 174,
                        47 + i * 18,
                        0.1, PI * 1.4
                    );

                    ctx.stroke();
                }

                for (let i = 0; i < 6500; i++) {
                    ctx.fillStyle =
                        i % 2
                            ? "rgba(255,255,255,0.035)"
                            : "rgba(0,0,0,0.024)";

                    ctx.fillRect(
                        rnd() * w,
                        rnd() * h,
                        1 + rnd() * 4,
                        1
                    );
                }
            },
            { srgb: true }
        );

        wallPicture(
            g,
            1.46, 1.58,
            0xc5a264,
            tex,
            {
                border: 0.055,
                depth: 0.05,
                metal: true
            }
        );
    });

    /* --------------------------------------------------------
     * neon — 퇴근 네온사인
     *
     * CanvasTexture 발광 글자 + 실제 발광 테두리.
     * Bloom 후처리가 없어도 발광 느낌 유지.
     * -------------------------------------------------------- */

    register("neon", function (g) {
        rb(
            g,
            1.46, 0.76, 0.038,
            0.050,
            0, 0.38, 0.019,
            plastic(0x222833),
            true,
            2
        );

        const tex = texture(
            "partC_neon_sign",
            512, 256,
            function (ctx, w, h) {
                ctx.fillStyle = "#161a29";
                ctx.fillRect(0, 0, w, h);

                ctx.lineJoin = "round";
                ctx.lineCap = "round";

                ctx.font =
                    "bold 146px 'Malgun Gothic', sans-serif";

                ctx.textAlign = "center";
                ctx.textBaseline = "middle";

                ctx.shadowColor = "#ff5aa7";
                ctx.shadowBlur = 35;

                ctx.strokeStyle = "#e9549a";
                ctx.lineWidth = 15;
                ctx.strokeText("퇴근", 256, 109);

                ctx.shadowBlur = 16;
                ctx.strokeStyle = "#ff9dcb";
                ctx.lineWidth = 7;
                ctx.strokeText("퇴근", 256, 109);

                ctx.shadowBlur = 0;
                ctx.fillStyle = "#ffe9f7";
                ctx.fillText("퇴근", 256, 109);

                ctx.shadowColor = "#58d9ff";
                ctx.shadowBlur = 14;

                canvasText(
                    ctx,
                    "OFF THE CLOCK",
                    256, 218,
                    26,
                    "#9feeff"
                );
            },
            { srgb: true }
        );

        plane(
            g,
            1.34, 0.67,
            0, 0.38, 0.041,
            mat(0xffffff, {
                map: tex,
                emissive: 0x50344b,
                emissiveIntensity: 0.65,
                shininess: 8
            })
        );

        const pink = glow(0xff70ba, 0.90);
        const blue = glow(0x70cfff, 0.9);

        tube(
            g,
            [
                [-0.62, 0.64, 0.053],
                [-0.68, 0.64, 0.053],
                [-0.68, 0.38, 0.053],
                [-0.68, 0.12, 0.053],
                [-0.59, 0.12, 0.053]
            ],
            0.011,
            pink,
            14, 5
        );

        tube(
            g,
            [
                [0.59, 0.64, 0.053],
                [0.68, 0.64, 0.053],
                [0.68, 0.38, 0.053],
                [0.68, 0.12, 0.053],
                [0.59, 0.12, 0.053]
            ],
            0.011,
            blue,
            14, 5
        );

        [-1, 1].forEach(function (s) {
            disk(
                g,
                0.019, 0.010,
                s * 0.684, 0.71, 0.041,
                metal(C.gray),
                8
            );
        });

        tube(
            g,
            [
                [0.60, 0.06, 0.030],
                [0.62, 0.023, 0.035],
                [0.65, 0.009, 0.035],
                [0.72, 0.009, 0.035]
            ],
            0.005,
            matte(C.black),
            8, 4
        );
    });

    /* --------------------------------------------------------
     * 창문 공통 텍스처
     * -------------------------------------------------------- */

    function windowViewTexture(mode) {
        return texture(
            "partC_window_view_" + mode,
            512, 512,
            function (ctx, w, h) {
                const rnd = seeded(
                    mode === "city" ? 641 : 305
                );

                if (mode === "city") {
                    const sky = ctx.createLinearGradient(
                        0, 0, 0, h
                    );

                    sky.addColorStop(0, "#101a35");
                    sky.addColorStop(0.48, "#3d4663");
                    sky.addColorStop(1, "#a27780");

                    ctx.fillStyle = sky;
                    ctx.fillRect(0, 0, w, h);

                    ctx.fillStyle = "#f7e8be";
                    ctx.beginPath();
                    ctx.arc(378, 88, 38, 0, TAU);
                    ctx.fill();

                    for (let i = 0; i < 70; i++) {
                        const s = 0.5 + rnd() * 1.8;

                        ctx.fillStyle =
                            "rgba(235,240,255," +
                            (0.25 + rnd() * 0.65) +
                            ")";

                        ctx.fillRect(
                            rnd() * w,
                            rnd() * h * 0.45,
                            s, s
                        );
                    }

                    for (let layer = 0; layer < 2; layer++) {
                        let x = -10;

                        while (x < w) {
                            const bw = 27 + rnd() * 53;

                            const bh =
                                60 + rnd() *
                                (layer === 0 ? 130 : 205);

                            const base = layer === 0
                                ? h * 0.84
                                : h;

                            const y = base - bh;

                            ctx.fillStyle =
                                layer === 0
                                    ? "#303d54"
                                    : "#1c293d";

                            ctx.fillRect(x, y, bw, bh);

                            ctx.fillStyle =
                                layer === 0
                                    ? "#586177"
                                    : "#374860";

                            ctx.fillRect(x, y, 4, bh);

                            for (
                                let xx = x + 8;
                                xx < x + bw - 5;
                                xx += 12
                            ) {
                                for (
                                    let yy = y + 12;
                                    yy < base - 5;
                                    yy += 15
                                ) {
                                    if (rnd() < 0.58) {
                                        const colors = [
                                            "#d5ad65",
                                            "#f1d79b",
                                            "#8fb3d4"
                                        ];

                                        ctx.fillStyle =
                                            colors[
                                                Math.floor(
                                                    rnd() * colors.length
                                                )
                                            ];

                                        ctx.fillRect(
                                            xx, yy,
                                            5, 7
                                        );
                                    }
                                }
                            }

                            if (rnd() > 0.75) {
                                ctx.fillStyle = "#54657b";

                                ctx.fillRect(
                                    x + bw * 0.5,
                                    y - 20,
                                    2,
                                    20
                                );

                                ctx.fillStyle = "#e87878";

                                ctx.fillRect(
                                    x + bw * 0.5 - 1,
                                    y - 22,
                                    4,
                                    4
                                );
                            }

                            x += bw + 6;
                        }
                    }
                } else {
                    const sky = ctx.createLinearGradient(
                        0, 0, 0, h * 0.6
                    );

                    sky.addColorStop(0, "#65b2dc");
                    sky.addColorStop(1, "#d6eff2");

                    ctx.fillStyle = sky;
                    ctx.fillRect(0, 0, w, h);

                    ctx.fillStyle = "#fff5d7";
                    ctx.beginPath();
                    ctx.arc(392, 86, 42, 0, TAU);
                    ctx.fill();

                    for (let i = 0; i < 7; i++) {
                        const x = rnd() * w;
                        const y = 25 + rnd() * 120;

                        ctx.fillStyle =
                            "rgba(255,255,255,0.78)";

                        for (let j = 0; j < 4; j++) {
                            ctx.beginPath();

                            ctx.ellipse(
                                x + j * 18,
                                y + Math.sin(j) * 6,
                                30, 11,
                                0, 0, TAU
                            );

                            ctx.fill();
                        }
                    }

                    const sea = ctx.createLinearGradient(
                        0, h * 0.52, 0, h
                    );

                    sea.addColorStop(0, "#468fae");
                    sea.addColorStop(0.55, "#65bac3");
                    sea.addColorStop(1, "#a8d8cf");

                    ctx.fillStyle = sea;

                    ctx.fillRect(
                        0, h * 0.52,
                        w, h * 0.48
                    );

                    for (let i = 0; i < 130; i++) {
                        const x = rnd() * w;
                        const y = h * 0.53 + rnd() * h * 0.47;

                        const l = 4 + rnd() * 35;

                        ctx.fillStyle =
                            "rgba(255,255,255," +
                            (0.08 + rnd() * 0.35) +
                            ")";

                        ctx.fillRect(
                            x, y, l,
                            1 + rnd() * 1.5
                        );
                    }

                    /*
                     * 작은 요트.
                     */
                    ctx.fillStyle = "#ecf3ea";

                    ctx.beginPath();
                    ctx.moveTo(162, 300);
                    ctx.lineTo(162, 247);
                    ctx.lineTo(196, 300);
                    ctx.closePath();
                    ctx.fill();

                    ctx.fillStyle = "#d3e1dd";

                    ctx.beginPath();
                    ctx.moveTo(157, 260);
                    ctx.lineTo(136, 301);
                    ctx.lineTo(157, 301);
                    ctx.closePath();
                    ctx.fill();

                    ctx.fillStyle = "#8c6951";

                    ctx.beginPath();
                    ctx.moveTo(135, 305);
                    ctx.lineTo(200, 305);
                    ctx.lineTo(190, 313);
                    ctx.lineTo(145, 313);
                    ctx.closePath();
                    ctx.fill();

                    const sand = ctx.createLinearGradient(
                        0, h * 0.88,
                        0, h
                    );

                    sand.addColorStop(0, "#f0dfb9");
                    sand.addColorStop(1, "#d9c09a");

                    ctx.fillStyle = sand;

                    ctx.beginPath();
                    ctx.moveTo(0, h * 0.91);

                    ctx.bezierCurveTo(
                        w * 0.35, h * 0.86,
                        w * 0.65, h * 0.99,
                        w, h * 0.91
                    );

                    ctx.lineTo(w, h);
                    ctx.lineTo(0, h);
                    ctx.closePath();
                    ctx.fill();
                }
            },
            { srgb: true }
        );
    }

    function scenicWindow(g, mode) {
        const w = 1.46;
        const h = 1.59;
        const frameMat = plastic(
            mode === "city"
                ? 0x46525c
                : 0xeae5d9
        );

        const border = 0.067;
        const depth = 0.105;

        box(
            g,
            w - 0.02, h - 0.02, 0.025,
            0, h / 2, 0.0125,
            C.dark
        );

        plane(
            g,
            w - border * 2,
            h - border * 2,
            0, h / 2, 0.028,
            pictureMaterial(
                windowViewTexture(mode),
                mode === "city" ? 0x343c5a : 0x1b3540,
                mode === "city" ? 0.45 : 0.20
            )
        );

        [-1, 1].forEach(function (s) {
            rb(
                g,
                border, h, depth,
                0.012,
                s * (w - border) / 2,
                h / 2,
                depth / 2,
                frameMat,
                true
            );

            rb(
                g,
                w - border * 2,
                border,
                depth,
                0.012,
                0,
                s === -1
                    ? border / 2
                    : h - border / 2,
                depth / 2,
                frameMat
            );
        });

        box(
            g,
            0.048,
            h - border * 2,
            0.066,
            0, h / 2, 0.066,
            frameMat
        );

        box(
            g,
            w - border * 2,
            0.037,
            0.055,
            0, 1.08, 0.061,
            frameMat
        );

        [-1, 1].forEach(function (s) {
            rb(
                g,
                0.046, 0.16, 0.035,
                0.012,
                s * 0.067,
                0.61, 0.11,
                metal(
                    mode === "city"
                        ? 0x8e9ba6
                        : 0xb3b9b4
                )
            );
        });

        rb(
            g,
            1.48, 0.07, 0.20,
            0.018,
            0, 0.035, 0.10,
            frameMat,
            true
        );

        /*
         * 유리 반사광.
         * 불필요한 전면 투명 박스 대신 얇은 반사 패널.
         */
        const reflection = mat(0xc7e9f8, {
            opacity: 0.065,
            transparent: true,
            depthWrite: false,
            shininess: 50
        });

        const reflectionA = plane(
            g,
            0.058, 1.10,
            -0.49, 0.85, 0.045,
            reflection
        );

        reflectionA.rotation.z = -0.23;

        const reflectionB = plane(
            g,
            0.022, 0.78,
            -0.40, 0.89, 0.046,
            reflection
        );

        reflectionB.rotation.z = -0.23;
    }

    /* --------------------------------------------------------
     * city_window — 야경 창문
     * -------------------------------------------------------- */

    register("city_window", function (g) {
        scenicWindow(g, "city");
    });

    /* --------------------------------------------------------
     * window_sea — 바다 뷰 창문
     * -------------------------------------------------------- */

    register("window_sea", function (g) {
        scenicWindow(g, "sea");
    });

    /* --------------------------------------------------------
     * shelf_wall — 벽 선반
     * 폭 1.48 / 높이 약 1.26
     * -------------------------------------------------------- */

    register("shelf_wall", function (g) {
        const oak = wood(0xc49b6b);
        const bracket = metal(0x4c5658);

        [-0.50, 0.50].forEach(function (x) {
            rb(
                g,
                0.055, 1.22, 0.045,
                0.009,
                x, 0.61, 0.0225,
                bracket,
                true
            );

            for (let i = 0; i < 6; i++) {
                disk(
                    g,
                    0.009, 0.005,
                    x, 0.105 + i * 0.20, 0.048,
                    C.gray,
                    8
                );
            }
        });

        [0.30, 0.77, 1.20].forEach(function (y) {
            rb(
                g,
                1.46, 0.065, 0.35,
                0.020,
                0, y, 0.175,
                oak,
                true,
                2
            );

            [-0.50, 0.50].forEach(function (x) {
                box(
                    g,
                    0.045, 0.048, 0.29,
                    x, y - 0.055, 0.17,
                    bracket
                );

                beam(
                    g,
                    [x, y - 0.18, 0.047],
                    [x, y - 0.065, 0.29],
                    0.032, 0.030,
                    bracket,
                    0.006
                );
            });
        });

        const books = [
            0x55796a,
            0x54728b,
            0xc18b64,
            0xa9635b,
            0xd5c49e
        ];

        for (let i = 0; i < 5; i++) {
            const h = 0.22 + (i % 3) * 0.038;
            const x = -0.57 + i * 0.102;

            box(
                g,
                0.083, h, 0.22,
                x,
                0.3325 + h / 2,
                0.16,
                books[i]
            );

            box(
                g,
                0.059, 0.009, 0.003,
                x,
                0.3325 + h * 0.79,
                0.272,
                C.gold
            );

            box(
                g,
                0.058, 0.013, 0.003,
                x,
                0.3325 + 0.032,
                0.272,
                C.ivory
            );
        }

        /*
         * 작은 수납 상자.
         */
        rb(
            g,
            0.40, 0.20, 0.25,
            0.015,
            0.37, 0.4325, 0.16,
            fabric(0x83988a)
        );

        rb(
            g,
            0.42, 0.034, 0.265,
            0.009,
            0.37, 0.54, 0.16,
            fabric(0x99ad9b)
        );

        box(
            g,
            0.13, 0.037, 0.008,
            0.37, 0.45, 0.289,
            metal(C.brass)
        );

        box(
            g,
            0.094, 0.016, 0.003,
            0.37, 0.45, 0.294,
            C.dark
        );

        /*
         * 중간 선반의 미니 액자와 도자기.
         */
        const picture = group(g, -0.36, 0.8025, 0.14);

        picture.rotation.x = -0.10;

        rb(
            picture,
            0.24, 0.28, 0.035,
            0.010,
            0, 0.14, 0,
            wood(C.walnut)
        );

        plane(
            picture,
            0.207, 0.245,
            0, 0.14, 0.019,
            pictureMaterial(
                landscapeTexture("river")
            )
        );

        lathe(
            g,
            [
                [0, 0],
                [0.063, 0],
                [0.085, 0.05],
                [0.088, 0.095],
                [0.060, 0.145],
                [0.035, 0.185],
                [0.045, 0.200],
                [0.030, 0.200],
                [0.025, 0.183]
            ],
            0.31, 0.8025, 0.16,
            plastic(0xd6b389),
            16
        );
    });

    /* --------------------------------------------------------
     * tv_wall — 벽걸이 65인치 TV
     * 폭 1.96 / 실제 화면 비율 16:9
     * -------------------------------------------------------- */

    function wallTVTexture() {
        return texture(
            "partC_wall_tv_screen",
            512, 256,
            function (ctx, w, h) {
                const grad = ctx.createLinearGradient(
                    0, 0, w, h
                );

                grad.addColorStop(0, "#142941");
                grad.addColorStop(1, "#243d53");

                ctx.fillStyle = grad;
                ctx.fillRect(0, 0, w, h);

                canvasText(
                    ctx,
                    "WOLLOO TV",
                    20, 24,
                    19, "#eef3f4",
                    "bold", "left"
                );

                canvasText(
                    ctx,
                    "HOME",
                    485, 24,
                    12, "#a5bed0",
                    "bold", "right"
                );

                const cards = [
                    ["MOVIE", "#bf8a73"],
                    ["MUSIC", "#5e9e93"],
                    ["GAME", "#887fb8"]
                ];

                cards.forEach(function (item, i) {
                    const x = 18 + i * 164;

                    ctx.fillStyle = item[1];

                    canvasRoundRect(
                        ctx,
                        x, 58,
                        150, 128,
                        9
                    );

                    ctx.fill();

                    ctx.fillStyle =
                        "rgba(255,255,255,0.21)";

                    ctx.beginPath();
                    ctx.arc(x + 75, 108, 31, 0, TAU);
                    ctx.fill();

                    ctx.fillStyle = "#f8f4ec";

                    if (i === 0) {
                        ctx.beginPath();
                        ctx.moveTo(x + 64, 88);
                        ctx.lineTo(x + 64, 128);
                        ctx.lineTo(x + 94, 108);
                        ctx.closePath();
                        ctx.fill();
                    } else if (i === 1) {
                        canvasText(
                            ctx,
                            "♫",
                            x + 75, 108,
                            50, "#f8f4ec"
                        );
                    } else {
                        canvasRoundRect(
                            ctx,
                            x + 48, 95,
                            54, 27,
                            8
                        );

                        ctx.fill();

                        ctx.fillStyle = item[1];
                        ctx.fillRect(x + 57, 105, 14, 5);
                        ctx.fillRect(x + 61, 101, 5, 13);

                        ctx.beginPath();
                        ctx.arc(x + 89, 106, 4, 0, TAU);
                        ctx.fill();
                    }

                    canvasText(
                        ctx,
                        item[0],
                        x + 75, 164,
                        18,
                        "#ffffff"
                    );
                });

                ctx.strokeStyle = "#c9e9ff";
                ctx.lineWidth = 2;

                canvasRoundRect(
                    ctx,
                    16, 56,
                    154, 132,
                    10
                );

                ctx.stroke();

                canvasText(
                    ctx,
                    "Select an app to start",
                    256, 224,
                    13,
                    "#b9cbd7",
                    "normal"
                );
            },
            { srgb: true }
        );
    }

    register("tv_wall", function (g) {
        rb(
            g,
            0.63, 0.39, 0.045,
            0.014,
            0, 0.55, 0.0225,
            metal(C.charcoal)
        );

        rb(
            g,
            1.96, 1.125, 0.065,
            0.025,
            0, 0.5625, 0.0775,
            plastic(0x191e26),
            true,
            2
        );

        box(
            g,
            1.91, 1.075, 0.008,
            0, 0.568, 0.113,
            C.black
        );

        plane(
            g,
            1.875, 1.055,
            0, 0.568, 0.118,
            pictureMaterial(
                wallTVTexture(),
                0x303a4d,
                0.55
            )
        );

        label(
            g,
            "wall_tv_logo",
            "W-LINK",
            0.14, 0.024,
            0, 0.018, 0.112,
            {
                fg: "#9ca8b4",
                size: 34
            }
        );

        disk(
            g,
            0.005, 0.005,
            0.90, 0.018, 0.114,
            glow(0x8fe2c4, 0.8),
            8
        );

        /*
         * 후면 측면 단자.
         */
        for (let i = 0; i < 3; i++) {
            box(
                g,
                0.006, 0.027, 0.030,
                0.979,
                0.18 + i * 0.052,
                0.075,
                C.dark
            );
        }
    });

    /* ========================================================
     * C-02. PLANTS — 대형 식물
     * ======================================================== */

    /* --------------------------------------------------------
     * 화분 공통
     *
     * 바닥이 막히고 윗부분 안쪽이 보이는 실제 Lathe.
     * -------------------------------------------------------- */

    function plantPot(
        g,
        radius,
        height,
        color,
        style
    ) {
        style = style || "ceramic";

        const material = style === "clay"
            ? matte(color)
            : plastic(color);

        const baseR = radius * 0.76;

        lathe(
            g,
            [
                [0, 0],
                [baseR * 0.94, 0],
                [baseR, height * 0.035],
                [baseR, height * 0.08],
                [radius * 0.91, height * 0.88],
                [radius, height * 0.93],
                [radius, height * 0.985],
                [radius * 0.96, height],
                [radius * 0.87, height],
                [radius * 0.84, height * 0.92],
                [baseR * 0.85, height * 0.1],
                [0, height * 0.1]
            ],
            0, 0, 0,
            material,
            20,
            true
        );

        cyl(
            g,
            radius * 0.85,
            radius * 0.80,
            height * 0.055,
            0,
            height * 0.91,
            0,
            matte(0x68503a),
            16
        );

        const soilTex = texture(
            "partC_soil",
            128, 128,
            function (ctx, w, h) {
                const rnd = seeded(4318);

                ctx.fillStyle = "#81786e";
                ctx.fillRect(0, 0, w, h);

                for (let i = 0; i < 1000; i++) {
                    const v = Math.floor(65 + rnd() * 95);

                    ctx.fillStyle =
                        "rgb(" + v + "," + v + "," + v + ")";

                    ctx.beginPath();

                    ctx.arc(
                        rnd() * w,
                        rnd() * h,
                        0.5 + rnd() * 2.5,
                        0, TAU
                    );

                    ctx.fill();
                }
            }
        );

        cyl(
            g,
            radius * 0.845,
            radius * 0.845,
            0.003,
            0,
            height * 0.94,
            0,
            mat(0x604734, {
                bumpMap: soilTex,
                bumpScale: 0.007,
                shininess: 1
            }),
            20
        );

        if (style === "clay") {
            const saucer = lathe(
                g,
                [
                    [0, 0],
                    [radius * 0.82, 0],
                    [radius * 0.93, 0.008],
                    [radius * 0.98, 0.027],
                    [radius * 0.92, 0.033],
                    [radius * 0.83, 0.017],
                    [0, 0.017]
                ],
                0, 0, 0,
                matte(shade(color, 0.85)),
                20
            );

            saucer.name = "plant_saucer";
        }

        return height * 0.94;
    }

    /* --------------------------------------------------------
     * 입체 식물 잎 지오메트리
     *
     * local +Y = 잎 끝 방향
     * local +Z = 잎 앞면
     * 중앙 맥과 양쪽 표면의 곡률을 직접 생성.
     * -------------------------------------------------------- */

    function leafGeometry(kind) {
        return cachedGeo(
            "partC_leaf_" + kind,
            function () {
                const positions = [];
                const uvs = [];
                const indices = [];

                const rows = kind === "monstera"
                    ? 14
                    : 10;

                const columns = 5;

                for (let j = 0; j <= rows; j++) {
                    const t = j / rows;

                    let width;

                    if (kind === "monstera") {
                        width =
                            Math.pow(
                                Math.sin(PI * t),
                                0.72
                            ) *
                            (0.92 - t * 0.18);

                        if (
                            j === 4 ||
                            j === 7 ||
                            j === 10
                        ) {
                            width *= 0.52;
                        }
                    } else if (kind === "long") {
                        width =
                            Math.pow(
                                Math.sin(PI * t),
                                0.80
                            );
                    } else {
                        width =
                            Math.sin(PI * t) *
                            (0.80 + t * 0.20);
                    }

                    width = Math.max(0.001, width);

                    for (let k = 0; k < columns; k++) {
                        const s =
                            k / (columns - 1) * 2 - 1;

                        const x = s * width * 0.5;

                        const z =
                            Math.sin(t * PI) * 0.13 +
                            (1 - Math.abs(s)) *
                            Math.sin(t * PI) * 0.08 -
                            t * t * 0.13;

                        positions.push(x, t, z);

                        uvs.push(
                            k / (columns - 1),
                            t
                        );
                    }
                }

                for (let j = 0; j < rows; j++) {
                    for (let k = 0; k < columns - 1; k++) {
                        const a = j * columns + k;
                        const b = a + 1;
                        const c = a + columns;
                        const d = c + 1;

                        indices.push(a, b, c, b, d, c);
                    }
                }

                const geo = new T.BufferGeometry();

                geo.setAttribute(
                    "position",
                    new T.Float32BufferAttribute(
                        positions, 3
                    )
                );

                geo.setAttribute(
                    "uv",
                    new T.Float32BufferAttribute(
                        uvs, 2
                    )
                );

                geo.setIndex(indices);
                geo.computeVertexNormals();
                geo.computeBoundingSphere();

                return geo;
            }
        );
    }

    function leafTexture(kind) {
        return texture(
            "partC_leaf_veins_" + kind,
            128, 256,
            function (ctx, w, h) {
                ctx.fillStyle = "#777777";
                ctx.fillRect(0, 0, w, h);

                ctx.strokeStyle = "#c3c3c3";
                ctx.lineWidth = 3;

                ctx.beginPath();
                ctx.moveTo(w / 2, 0);
                ctx.lineTo(w / 2, h);
                ctx.stroke();

                for (let i = 0; i < 9; i++) {
                    const y = 23 + i * 24;

                    [-1, 1].forEach(function (s) {
                        ctx.strokeStyle = "#aaaaaa";
                        ctx.lineWidth = 1.5;

                        ctx.beginPath();
                        ctx.moveTo(w / 2, y);

                        ctx.quadraticCurveTo(
                            w / 2 + s * 20,
                            y - 5,
                            w / 2 + s * 65,
                            y - 23
                        );

                        ctx.stroke();
                    });
                }
            }
        );
    }

    function leaf(
        g,
        kind,
        origin,
        direction,
        length,
        width,
        color,
        twist
    ) {
        const pivot = group(
            g,
            origin[0],
            origin[1],
            origin[2]
        );

        const dir = V(
            direction[0],
            direction[1],
            direction[2]
        ).normalize();

        pivot.quaternion.setFromUnitVectors(
            V(0, 1, 0),
            dir
        );

        if (twist) pivot.rotateY(twist);

        const m = mesh(
            pivot,
            leafGeometry(kind),
            mat(color, {
                side: T.DoubleSide,
                shininess: 22,
                specular: 0x354638,
                bumpMap: leafTexture(kind),
                bumpScale: 0.003
            }),
            0, 0, 0,
            true
        );

        m.scale.set(
            width,
            length,
            length * 0.65
        );

        return pivot;
    }

    /* --------------------------------------------------------
     * sunflower — 해바라기 화분
     * 최대 0.50 x 0.50
     * -------------------------------------------------------- */

    register("sunflower", function (g) {
        const baseY = plantPot(
            g,
            0.215,
            0.29,
            0xbc7959,
            "clay"
        );

        const stemMat = matte(0x527a44);

        tube(
            g,
            [
                [0, baseY, 0],
                [-0.024, 0.55, -0.01],
                [0.025, 0.85, 0.015],
                [0.01, 1.16, -0.022]
            ],
            0.019,
            stemMat,
            13, 7,
            false,
            true
        );

        leaf(
            g,
            "normal",
            [-0.005, 0.54, 0],
            [-0.65, 0.72, 0.16],
            0.30, 0.17,
            0x4e8246,
            -0.30
        );

        leaf(
            g,
            "normal",
            [0.013, 0.75, 0],
            [0.68, 0.65, 0.10],
            0.28, 0.16,
            0x63934f,
            0.45
        );

        const flower = group(
            g,
            0.01, 1.165, -0.005
        );

        flower.rotation.x = -0.12;

        sphere(
            flower,
            0.099, 0.099, 0.041,
            0, 0, -0.025,
            matte(0x638449),
            10
        );

        const petalGeo = cachedGeo(
            "partC_sunflower_petal",
            function () {
                return new T.SphereGeometry(
                    1, 7, 5
                );
            }
        );

        for (let i = 0; i < 16; i++) {
            const a = i * TAU / 16;

            const pivot = group(flower);

            pivot.rotation.z = a;

            const p = mesh(
                pivot,
                petalGeo,
                matte(
                    i % 2 === 0
                        ? 0xf5c449
                        : 0xeab13b
                ),
                0, 0.137, -0.004,
                false
            );

            p.scale.set(
                0.031, 0.071, 0.020
            );

            p.rotation.x = 0.08;
        }

        sphere(
            flower,
            0.108, 0.108, 0.032,
            0, 0, 0.018,
            matte(0x71462e),
            14,
            true
        );

        const seeds = texture(
            "partC_sunflower_seeds",
            128, 128,
            function (ctx, w, h) {
                const rnd = seeded(812);

                ctx.clearRect(0, 0, w, h);

                ctx.fillStyle = "#7b4c30";

                ctx.beginPath();
                ctx.arc(64, 64, 63, 0, TAU);
                ctx.fill();

                for (let i = 0; i < 260; i++) {
                    const a = i * 2.399963;
                    const r = Math.sqrt(i / 260) * 60;

                    ctx.fillStyle =
                        rnd() > 0.5
                            ? "#b5834c"
                            : "#4e3227";

                    ctx.beginPath();

                    ctx.ellipse(
                        64 + Math.cos(a) * r,
                        64 + Math.sin(a) * r,
                        1.8, 2.8,
                        a,
                        0, TAU
                    );

                    ctx.fill();
                }
            },
            { srgb: true }
        );

        plane(
            flower,
            0.202, 0.202,
            0, 0, 0.051,
            mat(0xffffff, {
                map: seeds,
                transparent: true,
                shininess: 2
            })
        );
    });

    /* --------------------------------------------------------
     * monstera — 몬스테라
     * 최대 1.00 x 1.00 / 높이 약 1.35
     * -------------------------------------------------------- */

    register("monstera", function (g) {
        const baseY = plantPot(
            g,
            0.34,
            0.39,
            0xe4dfd0,
            "ceramic"
        );

        const stemMat = matte(0x557843);

        const branches = [
            [-0.25, 0.76, 0.04, -0.62, 0.43, 0.16, 0.42, 0.34],
            [0.22, 0.80, 0.08, 0.63, 0.48, 0.12, 0.41, 0.33],
            [-0.14, 0.98, -0.05, -0.39, 0.67, -0.10, 0.40, 0.32],
            [0.13, 1.02, -0.13, 0.37, 0.72, -0.25, 0.34, 0.31],
            [0.01, 0.79, 0.24, 0.08, 0.46, 0.64, 0.37, 0.32],
            [-0.12, 0.63, -0.22, -0.11, 0.48, -0.65, 0.36, 0.30],
            [0.02, 1.08, 0.015, 0.08, 0.98, 0.10, 0.26, 0.23]
        ];

        branches.forEach(function (b, i) {
            tube(
                g,
                [
                    [0, baseY, 0],
                    [b[0] * 0.35, baseY + 0.15, b[2] * 0.25],
                    [b[0] * 0.80, b[1] - 0.10, b[2] * 0.80],
                    [b[0], b[1], b[2]]
                ],
                0.013,
                stemMat,
                9, 5
            );

            leaf(
                g,
                "monstera",
                [b[0], b[1], b[2]],
                [b[3], b[4], b[5]],
                b[6],
                b[7],
                [
                    0x3f7048,
                    0x4b8051,
                    0x315f3f,
                    0x62915a
                ][i % 4],
                (i % 3 - 1) * 0.7
            );
        });
    });

    /* --------------------------------------------------------
     * bird_paradise — 극락조 화분
     * 최대 1.00 x 1.00 / 높이 약 1.51
     * -------------------------------------------------------- */

    register("bird_paradise", function (g) {
        const baseY = plantPot(
            g,
            0.31,
            0.37,
            0x979f95,
            "ceramic"
        );

        const stems = [
            [-0.25, 0.86, 0.025, -0.38, 0.86, 0.09, 0.57],
            [0.24, 0.90, -0.04, 0.36, 0.88, -0.04, 0.56],
            [-0.09, 1.00, -0.11, -0.13, 0.98, -0.13, 0.48],
            [0.12, 0.97, 0.11, 0.13, 0.96, 0.16, 0.52],
            [-0.16, 0.66, 0.21, -0.28, 0.65, 0.45, 0.57],
            [0.14, 0.71, -0.20, 0.31, 0.76, -0.44, 0.55]
        ];

        stems.forEach(function (b, i) {
            tube(
                g,
                [
                    [0, baseY, 0],
                    [b[0] * 0.35, baseY + 0.19, b[2] * 0.3],
                    [b[0], b[1], b[2]]
                ],
                0.015,
                matte(0x718748),
                10, 5
            );

            leaf(
                g,
                "long",
                [b[0], b[1], b[2]],
                [b[3], b[4], b[5]],
                b[6],
                0.18 + (i % 2) * 0.03,
                i % 2 === 0
                    ? 0x477c4c
                    : 0x699659,
                (i - 2) * 0.38
            );
        });

        /*
         * 극락조 특유의 주황색 꽃과 파란색 설상화.
         */
        tube(
            g,
            [
                [0.02, baseY, 0],
                [0.08, 0.72, 0.08],
                [0.12, 1.26, 0.10]
            ],
            0.015,
            matte(0x778a49),
            11, 6
        );

        const flower = group(
            g,
            0.12, 1.26, 0.10
        );

        leaf(
            flower,
            "normal",
            [0, 0, 0],
            [0.94, 0.13, 0.03],
            0.25, 0.072,
            0x516b49,
            PI / 2
        );

        for (let i = 0; i < 4; i++) {
            leaf(
                flower,
                "long",
                [0.015 + i * 0.032, 0.015, 0],
                [-0.17 + i * 0.09, 0.95, 0.13],
                0.19 + (i % 2) * 0.035,
                0.043,
                i % 2
                    ? 0xffb33d
                    : 0xe78a2b,
                0.15
            );
        }

        leaf(
            flower,
            "long",
            [0.09, 0.025, 0.008],
            [0.85, 0.44, 0.14],
            0.17, 0.041,
            0x5863b1,
            0.7
        );
    });

    /* ========================================================
     * C-03. ANIMALS / AQUARIUM
     *
     * 기존 치비 캐릭터와 조화를 이루는
     * 장난감 피규어 스타일.
     * ======================================================== */

    function animalEye(
        g,
        x, y, z,
        size
    ) {
        sphere(
            g,
            size,
            size * 1.16,
            size * 0.54,
            x, y, z,
            plastic(0x342a27),
            8
        );

        sphere(
            g,
            size * 0.27,
            size * 0.31,
            size * 0.15,
            x - size * 0.21,
            y + size * 0.29,
            z + size * 0.51,
            C.white,
            6
        );
    }

    /* --------------------------------------------------------
     * cat — 사무실 고양이
     * 최대 0.50 x 0.50 / 높이 약 0.49
     * -------------------------------------------------------- */

    register("cat", function (g) {
        const fur = matte(0xd1a374);
        const stripe = matte(0xa8774d);
        const cream = matte(0xf0ddbe);
        const pink = matte(0xd99a96);

        sphere(
            g,
            0.150, 0.15, 0.133,
            0, 0.153, -0.056,
            fur,
            12,
            true
        );

        ellipsoid(
            g,
            0.097, 0.115, 0.054,
            0, 0.18, 0.058,
            cream,
            0, -0.15, 10
        );

        [-1, 1].forEach(function (s) {
            sphere(
                g,
                0.061, 0.057, 0.089,
                s * 0.115,
                0.057, -0.068,
                fur,
                8
            );

            sphere(
                g,
                0.046, 0.046, 0.067,
                s * 0.061,
                0.046, 0.111,
                cream,
                8
            );
        });

        const head = group(
            g,
            0, 0.332, 0.053
        );

        sphere(
            head,
            0.158, 0.121, 0.137,
            0, 0, 0,
            fur,
            12,
            true
        );

        [-1, 1].forEach(function (s) {
            const ear = group(
                head,
                s * 0.102,
                0.073,
                -0.022
            );

            ear.rotation.z = -s * 0.20;

            polygon(
                ear,
                "cat_ear",
                [
                    [-0.053, 0],
                    [-0.035, 0.079],
                    [0.017, 0.083],
                    [0.052, 0]
                ],
                0.044,
                0, 0, -0.022,
                fur,
                0.009
            );

            polygon(
                ear,
                "cat_inner_ear",
                [
                    [-0.026, 0.014],
                    [-0.012, 0.059],
                    [0.015, 0.015]
                ],
                0.003,
                0, 0, 0.026,
                pink,
                0.002
            );

            animalEye(
                head,
                s * 0.064,
                -0.008,
                0.122,
                0.018
            );

            sphere(
                head,
                0.046, 0.030, 0.025,
                s * 0.031,
                -0.053,
                0.122,
                cream,
                8
            );

            for (let i = 0; i < 2; i++) {
                rod(
                    head,
                    [
                        s * 0.061,
                        -0.045 - i * 0.015,
                        0.141
                    ],
                    [
                        s * 0.135,
                        -0.032 - i * 0.025,
                        0.115
                    ],
                    0.0018,
                    matte(0x725d50),
                    4
                );
            }
        });

        sphere(
            head,
            0.018, 0.012, 0.009,
            0, -0.038, 0.151,
            matte(0xb57773),
            8
        );

        /*
         * 이마의 줄무늬.
         */
        [-0.038, 0, 0.038].forEach(function (x, i) {
            const band = ellipsoid(
                head,
                0.012, 0.036, 0.008,
                x, 0.080, 0.103,
                stripe,
                (i - 1) * -0.20,
                -0.45,
                8
            );

            band.name = "cat_forehead_stripe";
        });

        tube(
            g,
            [
                [-0.085, 0.07, -0.144],
                [-0.17, 0.058, -0.132],
                [-0.19, 0.067, -0.035],
                [-0.18, 0.125, 0.047],
                [-0.155, 0.16, 0.074]
            ],
            0.029,
            fur,
            13, 6,
            false,
            true
        );

        sphere(
            g,
            0.030, 0.030, 0.030,
            -0.155, 0.16, 0.074,
            stripe,
            8
        );

        /*
         * 빨간 목걸이.
         */
        const collar = torus(
            g,
            0.097, 0.011,
            0, 0.246, 0.019,
            matte(0xa7494e),
            4, 16
        );

        collar.rotation.x = -PI / 2;
        collar.scale.y = 0.90;

        sphere(
            g,
            0.019, 0.019, 0.017,
            0, 0.226, 0.12,
            metal(C.gold),
            8
        );
    });

    /* --------------------------------------------------------
     * dog — 사무실 강아지
     * 최대 1.00 x 0.50 / 높이 약 0.40
     *
     * 짧은 다리, 통통한 몸, 접힌 귀.
     * -------------------------------------------------------- */

    register("dog", function (g) {
        const fur = matte(0xbf8a58);
        const dark = matte(0x92643f);
        const cream = matte(0xefddc0);

        sphere(
            g,
            0.188, 0.102, 0.135,
            0, 0.163, -0.057,
            fur,
            12,
            true
        );

        sphere(
            g,
            0.108, 0.103, 0.057,
            0, 0.171, 0.045,
            cream,
            10
        );

        [-1, 1].forEach(function (s) {
            [-0.119, 0.090].forEach(function (z) {
                sphere(
                    g,
                    0.054, 0.060, 0.052,
                    s * 0.113,
                    0.060,
                    z,
                    fur,
                    8
                );

                sphere(
                    g,
                    0.057, 0.032, 0.062,
                    s * 0.113,
                    0.032,
                    z + 0.016,
                    cream,
                    8
                );
            });
        });

        const head = group(
            g,
            0, 0.283, 0.053
        );

        sphere(
            head,
            0.155, 0.116, 0.127,
            0, 0, 0,
            fur,
            12,
            true
        );

        [-1, 1].forEach(function (s) {
            ellipsoid(
                head,
                0.061, 0.106, 0.046,
                s * 0.135,
                -0.025, -0.012,
                dark,
                s * 0.21,
                -0.15,
                10
            );

            animalEye(
                head,
                s * 0.063,
                0.015,
                0.112,
                0.018
            );
        });

        sphere(
            head,
            0.085, 0.045, 0.050,
            0, -0.044, 0.127,
            cream,
            10
        );

        sphere(
            head,
            0.031, 0.021, 0.020,
            0, -0.021, 0.166,
            plastic(0x3b312c),
            8
        );

        sphere(
            head,
            0.007, 0.004, 0.004,
            -0.007, -0.013, 0.184,
            0xffffff,
            6
        );

        tube(
            head,
            [
                [-0.024, -0.062, 0.164],
                [0, -0.068, 0.170],
                [0.024, -0.062, 0.164]
            ],
            0.0025,
            matte(0x604a3c),
            6, 4
        );

        sphere(
            head,
            0.021, 0.023, 0.013,
            0, -0.071, 0.165,
            matte(0xe9a19d),
            8
        );

        const collar = torus(
            g,
            0.105, 0.010,
            0, 0.207, 0.038,
            matte(0x567e9c),
            5, 16
        );

        collar.rotation.x = -PI / 2;

        disk(
            g,
            0.023, 0.009,
            0, 0.195, 0.15,
            metal(C.gold),
            10
        );

        /*
         * 꼬리는 바닥 크기를 벗어나지 않도록
         * 몸통 위쪽으로 말린 형태.
         */
        tube(
            g,
            [
                [0, 0.162, -0.167],
                [0.015, 0.245, -0.205],
                [0.057, 0.30, -0.18],
                [0.073, 0.287, -0.11]
            ],
            0.027,
            dark,
            10, 6
        );
    });

    /* --------------------------------------------------------
     * parrot — 말하는 앵무새
     * 최대 0.50 x 0.50 / 높이 1.12
     * -------------------------------------------------------- */

    register("parrot", function (g) {
        const base = wood(0xa47b4f);
        const perch = wood(0xb28a5a);

        lathe(
            g,
            [
                [0, 0],
                [0.19, 0],
                [0.225, 0.012],
                [0.225, 0.047],
                [0.195, 0.069],
                [0.075, 0.079],
                [0, 0.079]
            ],
            0, 0, 0,
            base,
            20,
            true
        );

        cyl(
            g,
            0.025, 0.039, 0.61,
            0, 0.38, 0,
            perch,
            10,
            true
        );

        rod(
            g,
            [-0.212, 0.689, 0],
            [0.212, 0.689, 0],
            0.028,
            perch,
            10,
            true
        );

        const bird = group(g, 0, 0.716, 0);

        const green = matte(0x70a95c);
        const greenDark = matte(0x438451);
        const greenLight = matte(0x92bb68);
        const yellow = matte(0xe0bc5a);
        const blue = matte(0x5686a5);

        ellipsoid(
            bird,
            0.103, 0.139, 0.086,
            0, 0.135, 0,
            green,
            0, 0.13, 12,
            true
        );

        sphere(
            bird,
            0.075, 0.101, 0.040,
            0, 0.144, 0.063,
            greenLight,
            10
        );

        [-1, 1].forEach(function (s) {
            ellipsoid(
                bird,
                0.042, 0.109, 0.077,
                s * 0.088,
                0.128, -0.008,
                greenDark,
                s * 0.13,
                -0.28,
                10
            );

            ellipsoid(
                bird,
                0.023, 0.075, 0.031,
                s * 0.113,
                0.104, 0.013,
                blue,
                s * 0.08,
                -0.18,
                8
            );

            for (let j = 0; j < 2; j++) {
                tube(
                    bird,
                    [
                        [
                            s * 0.043 + j * 0.016,
                            0.045, 0.021
                        ],
                        [
                            s * 0.043 + j * 0.016,
                            0.019, 0.035
                        ],
                        [
                            s * 0.043 + j * 0.016,
                            -0.018, 0.006
                        ]
                    ],
                    0.009,
                    matte(0x988976),
                    6, 4
                );
            }
        });

        const head = group(
            bird,
            0, 0.302, 0.012
        );

        sphere(
            head,
            0.103, 0.101, 0.092,
            0, 0, 0,
            greenLight,
            12,
            true
        );

        sphere(
            head,
            0.075, 0.069, 0.038,
            0, 0.007, 0.070,
            yellow,
            10
        );

        [-1, 1].forEach(function (s) {
            sphere(
                head,
                0.035, 0.035, 0.018,
                s * 0.067,
                0.013, 0.066,
                matte(0xf2e5c5),
                8
            );

            animalEye(
                head,
                s * 0.070,
                0.014, 0.082,
                0.016
            );

            sphere(
                head,
                0.025, 0.020, 0.009,
                s * 0.069,
                -0.029, 0.076,
                matte(0xe7a354),
                8
            );
        });

        ellipsoid(
            head,
            0.044, 0.042, 0.041,
            0, -0.023, 0.105,
            matte(0xc88b49),
            0, -0.2,
            10
        );

        sphere(
            head,
            0.031, 0.022, 0.027,
            0, -0.048, 0.109,
            matte(0x9f703f),
            8
        );

        [-1, 0, 1].forEach(function (s) {
            leaf(
                bird,
                "long",
                [s * 0.025, 0.105, -0.057],
                [s * 0.12, -0.94, -0.29],
                0.25, 0.061,
                s === 0 ? 0x457e68 : 0x5685a0,
                s * 0.14
            );
        });
    });

    /* --------------------------------------------------------
     * 어항용 공통 금붕어 / 열대어
     *
     * fish 플래그는 그룹에 적용.
     * 기본 이동 방향과 위치는 게임 루프에 위임.
     * -------------------------------------------------------- */

    function aquariumFish(
        g,
        x, y, z,
        size,
        color,
        phase,
        rotationY
    ) {
        const fish = group(g, x, y, z);

        fish.rotation.y = rotationY || 0;
        fish.scale.setScalar(size);

        const bodyMat = plastic(color);
        const finMat = matte(shade(color, 0.85));

        /*
         * 물고기 정면 방향 +X.
         */
        sphere(
            fish,
            0.070, 0.041, 0.029,
            0, 0, 0,
            bodyMat,
            10
        );

        polygon(
            fish,
            "fish_tail",
            [
                [-0.055, 0],
                [-0.112, 0.041],
                [-0.104, 0],
                [-0.112, -0.041]
            ],
            0.006,
            0, 0, -0.003,
            finMat,
            0.003
        );

        polygon(
            fish,
            "fish_top_fin",
            [
                [-0.029, 0.024],
                [-0.022, 0.065],
                [0.020, 0.032]
            ],
            0.005,
            0, 0, -0.0025,
            finMat,
            0.002
        );

        [-1, 1].forEach(function (s) {
            const fin = ellipsoid(
                fish,
                0.028, 0.012, 0.007,
                -0.007, -0.015,
                s * 0.026,
                finMat,
                0.40, 0, 7
            );

            fin.rotation.y = s * 0.35;

            sphere(
                fish,
                0.011, 0.011, 0.006,
                0.043, 0.009,
                s * 0.021,
                C.white,
                7
            );

            sphere(
                fish,
                0.006, 0.006, 0.004,
                0.046, 0.009,
                s * 0.026,
                C.black,
                6
            );
        });

        fish.userData.fish = phase || 0;

        return fish;
    }

    function waterPlant(g, x, y, z, size) {
        for (let i = 0; i < 4; i++) {
            const a = i * TAU / 4;

            leaf(
                g,
                "long",
                [
                    x + Math.cos(a) * size * 0.10,
                    y,
                    z + Math.sin(a) * size * 0.10
                ],
                [
                    Math.cos(a) * 0.25,
                    0.9,
                    Math.sin(a) * 0.25
                ],
                size * (0.75 + i * 0.09),
                size * 0.22,
                i % 2 === 0
                    ? 0x438d75
                    : 0x75a85b,
                a
            );
        }
    }

    /* --------------------------------------------------------
     * fishbowl — 금붕어 어항
     * 최대 0.50 x 0.50 / 높이 0.14
     * -------------------------------------------------------- */

    register("fishbowl", function (g) {
        const bowlMat = glass(0xcdeef2, 0.24);

        const bowl = lathe(
            g,
            [
                [0, 0],
                [0.085, 0],
                [0.130, 0.008],
                [0.173, 0.035],
                [0.182, 0.075],
                [0.157, 0.115],
                [0.135, 0.133],
                [0.136, 0.138],
                [0.126, 0.140],
                [0.121, 0.132],
                [0.148, 0.113],
                [0.172, 0.075],
                [0.163, 0.039],
                [0.126, 0.013],
                [0, 0.013]
            ],
            0, 0, 0,
            bowlMat,
            24
        );

        bowl.renderOrder = 3;

        const waterMat = mat(0x88d5df, {
            transparent: true,
            opacity: 0.13,
            depthWrite: false,
            shininess: 60,
            side: T.DoubleSide
        });

        const water = cyl(
            g,
            0.155, 0.138,
            0.083,
            0, 0.057, 0,
            waterMat,
            20
        );

        water.renderOrder = 2;

        cyl(
            g,
            0.128, 0.100, 0.012,
            0, 0.019, 0,
            matte(0xd1bb96),
            16
        );

        const rnd = seeded(831);

        for (let i = 0; i < 8; i++) {
            const a = rnd() * TAU;
            const r = 0.03 + rnd() * 0.075;

            sphere(
                g,
                0.013 + rnd() * 0.006,
                0.008,
                0.012 + rnd() * 0.008,
                Math.cos(a) * r,
                0.026,
                Math.sin(a) * r,
                [
                    0xc9a980,
                    0xe5d2b7,
                    0x9b9382
                ][i % 3],
                6
            );
        }

        waterPlant(
            g,
            -0.055, 0.023, -0.055,
            0.063
        );

        aquariumFish(
            g,
            0.018, 0.072, 0.015,
            0.43,
            0xe9a043,
            0.85,
            0
        );

        const rim = torus(
            g,
            0.131, 0.004,
            0, 0.136, 0,
            glass(0xe9ffff, 0.50),
            4, 24
        );

        rim.rotation.x = -PI / 2;
        rim.renderOrder = 4;
    });

    /* --------------------------------------------------------
     * aquarium_s — 열대어 수족관
     * 최대 1.00 x 0.50 / 높이 1.04
     * -------------------------------------------------------- */

    register("aquarium_s", function (g) {
        const standMat = wood(0x635447);
        const trim = plastic(0x303a40);

        [-0.35, 0.35].forEach(function (x) {
            [-0.15, 0.15].forEach(function (z) {
                foot(
                    g,
                    x, z,
                    0.09, 0.08, 0.03
                );
            });
        });

        rb(
            g,
            0.92, 0.46, 0.45,
            0.028,
            0, 0.26, 0,
            standMat,
            true,
            2
        );

        [-1, 1].forEach(function (s) {
            rb(
                g,
                0.423, 0.365, 0.027,
                0.010,
                s * 0.225,
                0.265,
                0.232,
                wood(0x7b6955)
            );

            box(
                g,
                0.017, 0.11, 0.008,
                s * 0.055,
                0.265, 0.249,
                metal(C.gray)
            );
        });

        rb(
            g,
            0.98, 0.055, 0.49,
            0.015,
            0, 0.5075, 0,
            trim,
            true
        );

        box(
            g,
            0.91, 0.045, 0.41,
            0, 0.5575, 0,
            matte(0xc8ba95)
        );

        /*
         * 수조 뒤 배경.
         */
        const backdrop = texture(
            "partC_aquarium_backdrop",
            256, 128,
            function (ctx, w, h) {
                const grad = ctx.createLinearGradient(
                    0, 0, 0, h
                );

                grad.addColorStop(0, "#3b8393");
                grad.addColorStop(1, "#204c65");

                ctx.fillStyle = grad;
                ctx.fillRect(0, 0, w, h);

                ctx.fillStyle =
                    "rgba(199,241,232,0.10)";

                for (let i = 0; i < 6; i++) {
                    ctx.beginPath();
                    ctx.moveTo(i * 43, 0);
                    ctx.lineTo(i * 43 + 10, 0);
                    ctx.lineTo(i * 43 + 64, h);
                    ctx.lineTo(i * 43 + 37, h);
                    ctx.closePath();
                    ctx.fill();
                }
            },
            { srgb: true }
        );

        plane(
            g,
            0.91, 0.43,
            0, 0.765, -0.222,
            pictureMaterial(backdrop)
        );

        const waterMat = mat(0x87d8e1, {
            transparent: true,
            opacity: 0.11,
            depthWrite: false,
            side: T.DoubleSide,
            shininess: 60
        });

        const water = box(
            g,
            0.92, 0.392, 0.42,
            0, 0.761, 0,
            waterMat
        );

        water.renderOrder = 2;

        const gm = glass(0xd2f4f7, 0.17);

        const front = box(
            g,
            0.95, 0.47, 0.009,
            0, 0.77, 0.235,
            gm
        );

        front.renderOrder = 4;

        [-1, 1].forEach(function (s) {
            const side = box(
                g,
                0.009, 0.47, 0.47,
                s * 0.475,
                0.77, 0,
                gm
            );

            side.renderOrder = 3;

            box(
                g,
                0.014, 0.47, 0.014,
                s * 0.477,
                0.77, 0.237,
                plastic(0x617c7b)
            );
        });

        const rnd = seeded(8127);

        for (let i = 0; i < 14; i++) {
            sphere(
                g,
                0.024 + rnd() * 0.018,
                0.011 + rnd() * 0.01,
                0.020 + rnd() * 0.020,
                -0.39 + rnd() * 0.78,
                0.585,
                -0.16 + rnd() * 0.32,
                [
                    0xb9ab96,
                    0xd7c7a9,
                    0x898f84
                ][i % 3],
                6
            );
        }

        waterPlant(
            g,
            -0.32, 0.58, -0.10,
            0.26
        );

        waterPlant(
            g,
            0.30, 0.58, -0.11,
            0.22
        );

        /*
         * 작은 암석 장식.
         */
        ellipsoid(
            g,
            0.101, 0.063, 0.080,
            0.10, 0.625, 0.02,
            matte(0x777d79),
            0.10, 0, 8
        );

        ellipsoid(
            g,
            0.057, 0.084, 0.058,
            0.17, 0.645, -0.02,
            matte(0x9ba29b),
            -0.3, 0, 8
        );

        aquariumFish(
            g,
            -0.14, 0.83, 0.045,
            0.85,
            0xe7ac4a,
            0.25,
            0
        );

        aquariumFish(
            g,
            0.16, 0.75, -0.025,
            0.70,
            0x589ec3,
            2.1,
            PI
        );

        aquariumFish(
            g,
            0.07, 0.90, 0.10,
            0.55,
            0xe2a2a0,
            4.2,
            0
        );

        /*
         * 여과기 및 기포.
         */
        rb(
            g,
            0.09, 0.22, 0.085,
            0.012,
            0.37, 0.87, -0.15,
            C.charcoal
        );

        for (let i = 0; i < 4; i++) {
            box(
                g,
                0.056, 0.009, 0.005,
                0.37,
                0.79 + i * 0.029,
                -0.105,
                C.gray
            );
        }

        for (let i = 0; i < 5; i++) {
            const bubble = sphere(
                g,
                0.009 + i * 0.001,
                0.010 + i * 0.001,
                0.009 + i * 0.001,
                0.35 + Math.sin(i) * 0.017,
                0.63 + i * 0.067,
                -0.04,
                glass(0xe7ffff, 0.45),
                6
            );

            bubble.renderOrder = 3;
        }

        rb(
            g,
            0.98, 0.050, 0.49,
            0.015,
            0, 1.015, 0,
            trim,
            true
        );

        box(
            g,
            0.81, 0.009, 0.045,
            0, 0.986, 0.175,
            glow(0xc7f8ff, 0.65)
        );

        label(
            g,
            "aquarium_logo",
            "AQUA",
            0.15, 0.034,
            0, 1.015, 0.247,
            {
                fg: "#d2e6e6",
                size: 45
            }
        );
    });

    /* ========================================================
     * C-04. REMAINING FLOOR ACCESSORIES
     * ======================================================== */

    /* --------------------------------------------------------
     * robotvac — 로봇청소기
     * 최대 0.50 x 0.50 / 높이 0.10
     * -------------------------------------------------------- */

    register("robotvac", function (g) {
        const shell = plastic(0xeff0ec);
        const bumper = plastic(0x343a40);

        lathe(
            g,
            [
                [0, 0.008],
                [0.195, 0.008],
                [0.223, 0.017],
                [0.237, 0.030],
                [0.237, 0.046],
                [0.231, 0.066],
                [0.216, 0.078],
                [0, 0.078]
            ],
            0, 0, 0,
            shell,
            28,
            true
        );

        lathe(
            g,
            [
                [0.228, 0.021],
                [0.240, 0.026],
                [0.240, 0.051],
                [0.232, 0.057]
            ],
            0, 0, 0,
            bumper,
            28
        );

        [-1, 1].forEach(function (s) {
            const wheel = cyl(
                g,
                0.024, 0.024, 0.033,
                s * 0.118,
                0.024, -0.015,
                C.rubber,
                12
            );

            wheel.rotation.z = PI / 2;
        });

        cyl(
            g,
            0.018, 0.018, 0.018,
            0, 0.009, 0.142,
            C.rubber,
            10
        );

        /*
         * 라이다 센서.
         */
        cyl(
            g,
            0.047, 0.047, 0.012,
            0, 0.084, -0.07,
            C.gray,
            20
        );

        cyl(
            g,
            0.042, 0.042, 0.013,
            0, 0.0935, -0.07,
            shell,
            20
        );

        const lidar = cyl(
            g,
            0.044, 0.044, 0.006,
            0, 0.088, -0.07,
            C.charcoal,
            16
        );

        lidar.userData.spin = 1;

        const brush = group(
            g,
            0.149, 0.011, 0.125
        );

        brush.userData.spin = 1;

        cyl(
            brush,
            0.013, 0.013, 0.010,
            0, 0.003, 0,
            C.gray,
            8
        );

        for (let i = 0; i < 3; i++) {
            const a = i * TAU / 3;

            rod(
                brush,
                [0, 0, 0],
                [
                    Math.sin(a) * 0.046,
                    0,
                    Math.cos(a) * 0.046
                ],
                0.003,
                C.charcoal,
                4
            );
        }

        const ring = torus(
            g,
            0.157, 0.0025,
            0, 0.079, 0,
            matte(0xb8c1c3),
            4, 28
        );

        ring.rotation.x = -PI / 2;

        cyl(
            g,
            0.017, 0.017, 0.005,
            0, 0.0805, 0.09,
            glow(0x7dd9bc, 0.4),
            12
        );

        rb(
            g,
            0.13, 0.023, 0.017,
            0.007,
            0, 0.043, 0.23,
            plastic(0x202934)
        );

        [-0.036, 0.036].forEach(function (x) {
            disk(
                g,
                0.008, 0.004,
                x, 0.043, 0.240,
                metal(0x7a8d9e),
                8
            );
        });

        const logo = label(
            g,
            "robotvac_logo",
            "W-CLEAN",
            0.14, 0.037,
            0, 0.079, -0.005,
            {
                fg: "#75837e",
                size: 40
            }
        );

        logo.rotation.x = -PI / 2;
    });

    /* --------------------------------------------------------
     * lamp_floor — 장스탠드
     * 최대 0.50 x 0.50 / 높이 1.69
     * -------------------------------------------------------- */

    register("lamp_floor", function (g) {
        const stand = metal(0x8f7956);

        lathe(
            g,
            [
                [0, 0],
                [0.177, 0],
                [0.215, 0.010],
                [0.223, 0.023],
                [0.215, 0.042],
                [0.165, 0.054],
                [0.058, 0.066],
                [0, 0.066]
            ],
            0, 0, 0,
            wood(0x896a4c),
            24,
            true
        );

        cyl(
            g,
            0.019, 0.027, 1.28,
            0, 0.70, 0,
            stand,
            12,
            true
        );

        cyl(
            g,
            0.036, 0.036, 0.07,
            0, 1.32, 0,
            stand,
            12
        );

        cyl(
            g,
            0.031, 0.043, 0.065,
            0, 1.385, 0,
            C.ivory,
            12
        );

        const shadeMat = mat(0xe8d4ad, {
            side: T.DoubleSide,
            emissive: 0x7d5528,
            emissiveIntensity: 0.20,
            shininess: 4,
            bumpMap: U.fabricTexture(),
            bumpScale: 0.002
        });

        lathe(
            g,
            [
                [0.232, 1.385],
                [0.232, 1.397],
                [0.160, 1.660],
                [0.157, 1.675],
                [0.148, 1.675],
                [0.151, 1.658],
                [0.223, 1.397],
                [0.223, 1.385]
            ],
            0, 0, 0,
            shadeMat,
            24,
            true
        );

        const bottomRim = torus(
            g,
            0.227, 0.008,
            0, 1.390, 0,
            fabric(0xc7ae83),
            4, 24
        );

        bottomRim.rotation.x = -PI / 2;

        const topRim = torus(
            g,
            0.153, 0.006,
            0, 1.675, 0,
            fabric(0xc7ae83),
            4, 24
        );

        topRim.rotation.x = -PI / 2;

        /*
         * 쉐이드 세로 봉제선.
         */
        for (let i = 0; i < 8; i++) {
            const a = i * TAU / 8;

            rod(
                g,
                [
                    Math.cos(a) * 0.232,
                    1.40,
                    Math.sin(a) * 0.232
                ],
                [
                    Math.cos(a) * 0.160,
                    1.66,
                    Math.sin(a) * 0.160
                ],
                0.0018,
                matte(0xcbb48b),
                4
            );
        }

        sphere(
            g,
            0.045, 0.060, 0.045,
            0, 1.464, 0,
            glow(0xffdf9b, 0.9),
            12
        );

        cyl(
            g,
            0.019, 0.019, 0.012,
            0, 1.681, 0,
            stand,
            10
        );

        /*
         * 전원 스위치.
         */
        rb(
            g,
            0.033, 0.055, 0.023,
            0.008,
            0, 0.83, 0.023,
            plastic(0x594d3e)
        );

        box(
            g,
            0.012, 0.019, 0.006,
            0, 0.84, 0.038,
            C.ivory
        );
    });

    /* --------------------------------------------------------
     * guitar — 어쿠스틱 기타
     * 최대 0.50 x 0.50 / 높이 약 1.39
     * -------------------------------------------------------- */

    register("guitar", function (g) {
        const stand = matte(0x3d4244);

        [-1, 1].forEach(function (s) {
            rod(
                g,
                [0, 0.02, -0.07],
                [s * 0.19, 0.02, 0.16],
                0.017,
                stand,
                8
            );

            tube(
                g,
                [
                    [s * 0.16, 0.025, 0.16],
                    [s * 0.16, 0.095, 0.16],
                    [s * 0.16, 0.13, 0.13]
                ],
                0.018,
                stand,
                8, 5
            );
        });

        rod(
            g,
            [0, 0.03, -0.07],
            [0, 0.62, -0.13],
            0.018,
            stand,
            8
        );

        rod(
            g,
            [0, 0.025, -0.07],
            [0, 0.025, -0.21],
            0.018,
            stand,
            8
        );

        const instrument = group(
            g,
            0, 0.105, 0.075
        );

        instrument.rotation.x = -0.115;

        const bodyShape = new T.Shape();

        bodyShape.moveTo(0, 0);

        bodyShape.bezierCurveTo(
            -0.14, 0,
            -0.218, 0.095,
            -0.215, 0.212
        );

        bodyShape.bezierCurveTo(
            -0.213, 0.31,
            -0.112, 0.337,
            -0.119, 0.395
        );

        bodyShape.bezierCurveTo(
            -0.126, 0.45,
            -0.175, 0.47,
            -0.165, 0.554
        );

        bodyShape.bezierCurveTo(
            -0.155, 0.646,
            -0.07, 0.683,
            0, 0.683
        );

        bodyShape.bezierCurveTo(
            0.07, 0.683,
            0.155, 0.646,
            0.165, 0.554
        );

        bodyShape.bezierCurveTo(
            0.175, 0.47,
            0.126, 0.45,
            0.119, 0.395
        );

        bodyShape.bezierCurveTo(
            0.112, 0.337,
            0.213, 0.31,
            0.215, 0.212
        );

        bodyShape.bezierCurveTo(
            0.218, 0.095,
            0.14, 0,
            0, 0
        );

        bodyShape.closePath();

        extrude(
            instrument,
            "partC_guitar_body",
            bodyShape,
            0.084,
            0.009,
            0, 0, -0.042,
            wood(0x885133),
            true
        );

        extrude(
            instrument,
            "partC_guitar_soundboard",
            bodyShape,
            0.008,
            0.005,
            0, 0, 0.048,
            wood(0xd9aa62),
            false
        );

        disk(
            instrument,
            0.069, 0.004,
            0, 0.443, 0.063,
            C.dark,
            24
        );

        torus(
            instrument,
            0.077, 0.004,
            0, 0.443, 0.066,
            matte(0x684731),
            4, 24
        );

        torus(
            instrument,
            0.085, 0.002,
            0, 0.443, 0.066,
            matte(0xe9d2a0),
            4, 24
        );

        rb(
            instrument,
            0.070, 0.52, 0.055,
            0.010,
            0, 0.85, -0.003,
            wood(C.walnut),
            true
        );

        rb(
            instrument,
            0.065, 0.59, 0.014,
            0.004,
            0, 0.77, 0.052,
            wood(0x47362c)
        );

        rb(
            instrument,
            0.095, 0.17, 0.045,
            0.014,
            0, 1.175, 0,
            wood(0x9f6b43)
        );

        for (let i = 0; i < 12; i++) {
            const t = 1 - Math.pow(0.935, i);

            box(
                instrument,
                0.063, 0.003, 0.004,
                0,
                1.065 - t * 0.84,
                0.062,
                metal(C.silver)
            );
        }

        [0.84, 0.93, 1.00].forEach(function (y) {
            disk(
                instrument,
                0.006, 0.003,
                0, y, 0.062,
                C.ivory,
                6
            );
        });

        rb(
            instrument,
            0.151, 0.042, 0.017,
            0.008,
            0, 0.212, 0.066,
            wood(0x523a2c)
        );

        box(
            instrument,
            0.11, 0.009, 0.009,
            0, 0.218, 0.078,
            C.ivory
        );

        /*
         * 여섯 줄과 헤드머신.
         */
        for (let i = 0; i < 6; i++) {
            const x = (i - 2.5) * 0.0085;

            rod(
                instrument,
                [x * 1.9, 0.209, 0.083],
                [x, 1.074, 0.067],
                0.0010 + i * 0.00015,
                metal(i > 2 ? C.brass : C.silver),
                4
            );
        }

        [-1, 1].forEach(function (s) {
            for (let i = 0; i < 3; i++) {
                const y = 1.125 + i * 0.048;

                rod(
                    instrument,
                    [s * 0.036, y, 0],
                    [s * 0.065, y, 0],
                    0.005,
                    metal(C.chrome),
                    6
                );

                rb(
                    instrument,
                    0.025, 0.021, 0.017,
                    0.005,
                    s * 0.067, y, 0,
                    C.ivory
                );
            }
        });

        /*
         * 픽가드.
         */
        polygon(
            instrument,
            "guitar_pickguard",
            [
                [0.074, 0.437],
                [0.132, 0.418],
                [0.166, 0.341],
                [0.134, 0.290],
                [0.076, 0.312],
                [0.052, 0.370]
            ],
            0.003,
            0, 0, 0.063,
            plastic(0x654033),
            0.002
        );
    });

    /* ========================================================
     * C-05. LARGE FURNITURE / DECORATIONS
     * ======================================================== */

    /* --------------------------------------------------------
     * cattower — 캣타워
     * 최대 1.00 x 1.00 / 높이 1.53
     * -------------------------------------------------------- */

    function sisalMaterial() {
        const tex = texture(
            "partC_sisal_rope",
            128, 128,
            function (ctx, w, h) {
                ctx.fillStyle = "#777777";
                ctx.fillRect(0, 0, w, h);

                for (let i = 0; i < 16; i++) {
                    const y = i * 8;

                    ctx.fillStyle = "#b2b2b2";
                    ctx.fillRect(0, y, w, 5);

                    ctx.fillStyle = "#565656";
                    ctx.fillRect(0, y + 6, w, 2);

                    ctx.strokeStyle =
                        "rgba(45,45,45,0.35)";

                    ctx.lineWidth = 1;

                    for (let x = -5; x < w; x += 9) {
                        ctx.beginPath();
                        ctx.moveTo(x, y);
                        ctx.lineTo(x + 5, y + 6);
                        ctx.stroke();
                    }
                }
            }
        );

        return mat(0xcab38a, {
            bumpMap: tex,
            bumpScale: 0.008,
            shininess: 3
        });
    }

    register("cattower", function (g) {
        const plush = fabric(0xc7b49c);
        const light = fabric(0xe5d5bd);
        const dark = fabric(0x927c65);
        const ropeMat = sisalMaterial();

        rb(
            g,
            0.94, 0.085, 0.94,
            0.040,
            0, 0.0425, 0,
            plush,
            true,
            2
        );

        function post(x, z, bottom, top, radius) {
            cyl(
                g,
                radius, radius,
                top - bottom,
                x, (bottom + top) / 2, z,
                ropeMat,
                14,
                true
            );

            [bottom + 0.015, top - 0.015].forEach(
                function (y) {
                    cyl(
                        g,
                        radius + 0.006,
                        radius + 0.006,
                        0.030,
                        x, y, z,
                        dark,
                        12
                    );
                }
            );
        }

        post(
            -0.29, -0.28,
            0.085, 0.79,
            0.069
        );

        post(
            0.28, 0.22,
            0.085, 0.53,
            0.069
        );

        post(
            0.18, -0.25,
            0.085, 1.36,
            0.075
        );

        rb(
            g,
            0.69, 0.072, 0.64,
            0.030,
            0.105, 0.558, 0.105,
            light,
            true
        );

        rb(
            g,
            0.47, 0.075, 0.45,
            0.028,
            -0.25, 0.825, -0.23,
            light,
            true
        );

        /*
         * 실제로 입구가 뚫린 고양이 하우스.
         */
        const house = group(
            g,
            -0.19, 0.085, 0.12
        );

        const hw = 0.49;
        const hh = 0.43;
        const hd = 0.48;

        box(
            house,
            hw, 0.045, hd,
            0, 0.0225, 0,
            plush
        );

        box(
            house,
            hw, 0.045, hd,
            0, hh - 0.0225, 0,
            plush
        );

        [-1, 1].forEach(function (s) {
            rb(
                house,
                0.047, hh, hd,
                0.015,
                s * (hw - 0.047) / 2,
                hh / 2,
                0,
                plush
            );
        });

        box(
            house,
            hw - 0.065, hh - 0.065, 0.040,
            0, hh / 2, -hd / 2 + 0.020,
            dark
        );

        const face = new T.Shape();

        face.moveTo(-hw / 2, 0);
        face.lineTo(hw / 2, 0);
        face.lineTo(hw / 2, hh);
        face.lineTo(-hw / 2, hh);
        face.closePath();

        const hole = new T.Path();

        hole.absarc(
            0, 0.205,
            0.145,
            0, TAU,
            true
        );

        face.holes.push(hole);

        extrude(
            house,
            "partC_cattower_house_front",
            face,
            0.026,
            0.005,
            0, 0, hd / 2 - 0.026,
            plush,
            true
        );

        torus(
            house,
            0.145, 0.012,
            0, 0.205, hd / 2 + 0.005,
            light,
            5, 20
        );

        /*
         * 최상단 푹신한 원형 침대.
         */
        const bedX = 0.18;
        const bedZ = -0.20;

        lathe(
            g,
            [
                [0, 0],
                [0.232, 0],
                [0.270, 0.022],
                [0.285, 0.062],
                [0.280, 0.115],
                [0.255, 0.145],
                [0.225, 0.145],
                [0.210, 0.115],
                [0.222, 0.061],
                [0, 0.061]
            ],
            bedX, 1.385, bedZ,
            plush,
            24,
            true
        );

        sphere(
            g,
            0.222, 0.036, 0.222,
            bedX, 1.449, bedZ,
            light,
            12
        );

        /*
         * 장난감 공.
         */
        rod(
            g,
            [-0.24, 0.785, -0.055],
            [-0.24, 0.63, -0.055],
            0.004,
            dark,
            4
        );

        sphere(
            g,
            0.039, 0.039, 0.039,
            -0.24, 0.600, -0.055,
            fabric(0xb97566),
            8
        );
    });

    /* --------------------------------------------------------
     * xmas — 크리스마스 트리
     * 최대 1.00 x 1.00 / 높이 1.46
     * -------------------------------------------------------- */

    function treeLayerGeometry() {
        return cachedGeo(
            "partC_xmas_tree_layer",
            function () {
                const pos = [];
                const uv = [];
                const idx = [];

                const seg = 28;

                const rings = [
                    [0.00, 0.00],
                    [0.78, 0.00],
                    [1.00, 0.12],
                    [0.78, 0.30],
                    [0.55, 0.59],
                    [0.31, 0.82],
                    [0.015, 1.00]
                ];

                for (let j = 0; j < rings.length; j++) {
                    for (let i = 0; i <= seg; i++) {
                        const a = i * TAU / seg;

                        const scallop =
                            1 +
                            Math.cos(a * 7) *
                            (j < 4 ? 0.065 : 0.025);

                        pos.push(
                            Math.cos(a) * rings[j][0] * scallop,
                            rings[j][1] +
                                Math.cos(a * 7) *
                                (j === 2 ? 0.035 : 0),
                            Math.sin(a) * rings[j][0] * scallop
                        );

                        uv.push(
                            i / seg,
                            j / (rings.length - 1)
                        );
                    }
                }

                const stride = seg + 1;

                for (let j = 0; j < rings.length - 1; j++) {
                    for (let i = 0; i < seg; i++) {
                        const a = j * stride + i;
                        const b = a + 1;
                        const c = a + stride;
                        const d = c + 1;

                        idx.push(a, c, b, b, c, d);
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

    register("xmas", function (g) {
        plantPot(
            g,
            0.25,
            0.24,
            0xa84e47,
            "ceramic"
        );

        cyl(
            g,
            0.058, 0.075, 0.99,
            0, 0.65, 0,
            wood(0x785138),
            10
        );

        const layers = [
            [0.26, 0.445, 0.54, 0x315b44],
            [0.51, 0.350, 0.47, 0x3e6c4e],
            [0.75, 0.260, 0.40, 0x477b56],
            [0.98, 0.175, 0.31, 0x518762]
        ];

        layers.forEach(function (a, i) {
            const m = mesh(
                g,
                treeLayerGeometry(),
                matte(a[3]),
                0, a[0], 0,
                true
            );

            m.scale.set(a[1], a[2], a[1]);
            m.rotation.y = i * 0.43;
        });

        /*
         * 금색 가랜드.
         */
        const points = [];
        const n = 42;

        for (let i = 0; i <= n; i++) {
            const t = i / n;
            const a = t * TAU * 3.1;

            const y = 0.36 + t * 0.80;

            const r = 0.415 - t * 0.275;

            points.push([
                Math.cos(a) * r,
                y,
                Math.sin(a) * r
            ]);
        }

        tube(
            g,
            points,
            0.008,
            metal(C.gold),
            48, 4
        );

        const ornaments = [
            0xc74b4b,
            0xe9c36a,
            0x7399ba,
            0xdce4df
        ];

        layers.forEach(function (a, j) {
            const count = j === 0
                ? 6
                : j === 1
                    ? 5
                    : 4;

            for (let i = 0; i < count; i++) {
                const angle =
                    i * TAU / count +
                    j * 0.8;

                const r = a[1] * 0.90;

                const x = Math.cos(angle) * r;
                const z = Math.sin(angle) * r;
                const y = a[0] + a[2] * 0.17;

                const size = j === 0
                    ? 0.038
                    : 0.029;

                sphere(
                    g,
                    size, size, size,
                    x, y, z,
                    plastic(
                        ornaments[
                            (i + j) % ornaments.length
                        ]
                    ),
                    7
                );

                cyl(
                    g,
                    size * 0.30,
                    size * 0.35,
                    0.010,
                    x,
                    y + size,
                    z,
                    metal(C.gold),
                    6
                );
            }
        });

        /*
         * 작은 발광 전구.
         */
        for (let i = 0; i < 15; i++) {
            const t = i / 15;
            const a = i * 2.399963;

            const r = 0.385 - t * 0.25;

            sphere(
                g,
                0.014, 0.014, 0.014,
                Math.cos(a) * r,
                0.40 + t * 0.76,
                Math.sin(a) * r,
                glow(
                    [
                        0xffd785,
                        0xe5f4f5,
                        0xf1837d
                    ][i % 3],
                    0.85
                ),
                6
            );
        }

        const starPoints = [];

        for (let i = 0; i < 10; i++) {
            const a = PI / 2 + i * TAU / 10;
            const r = i % 2 === 0 ? 0.095 : 0.043;

            starPoints.push([
                Math.cos(a) * r,
                Math.sin(a) * r
            ]);
        }

        polygon(
            g,
            "xmas_star",
            starPoints,
            0.030,
            0, 1.36, -0.015,
            glow(0xf2c461, 0.45),
            0.006
        );
    });

    /* --------------------------------------------------------
     * arcade — 레트로 오락기
     * 최대 1.00 x 1.00 / 높이 1.71
     * -------------------------------------------------------- */

    function arcadeScreenTexture() {
        return texture(
            "partC_arcade_screen",
            256, 256,
            function (ctx, w, h) {
                ctx.fillStyle = "#122235";
                ctx.fillRect(0, 0, w, h);

                canvasText(
                    ctx,
                    "WOLLOO SPACE",
                    128, 24,
                    19,
                    "#9fe0dd"
                );

                canvasText(
                    ctx,
                    "1UP   001260",
                    128, 47,
                    13,
                    "#e8e6c8"
                );

                const alien = [
                    "001000100",
                    "000101000",
                    "001111100",
                    "011010110",
                    "111111111",
                    "101111101",
                    "101000101",
                    "000101000"
                ];

                for (let j = 0; j < 3; j++) {
                    for (let i = 0; i < 5; i++) {
                        ctx.fillStyle = [
                            "#8cceab",
                            "#e4c26d",
                            "#c789c9"
                        ][j];

                        const px = 14 + i * 48;
                        const py = 69 + j * 29;

                        alien.forEach(function (row, yy) {
                            for (let xx = 0; xx < row.length; xx++) {
                                if (row[xx] === "1") {
                                    ctx.fillRect(
                                        px + xx * 3,
                                        py + yy * 3,
                                        3, 3
                                    );
                                }
                            }
                        });
                    }
                }

                ctx.fillStyle = "#f0eed3";

                ctx.fillRect(116, 209, 24, 8);
                ctx.fillRect(124, 200, 8, 12);
                ctx.fillRect(127, 171, 2, 15);

                ctx.fillStyle = "#71aa97";

                ctx.fillRect(20, 228, 216, 2);

                canvasText(
                    ctx,
                    "PRESS START",
                    128, 241,
                    12,
                    "#f0d491"
                );

                for (let y = 0; y < h; y += 4) {
                    ctx.fillStyle =
                        "rgba(0,0,0,0.075)";

                    ctx.fillRect(0, y, w, 1);
                }
            },
            { srgb: true }
        );
    }

    register("arcade", function (g) {
        const body = plastic(0x34596d);
        const dark = plastic(0x252a35);
        const trim = plastic(0xe7ba61);

        /*
         * 측면 실루엣을 Extrude하여 실제 오락기 형태 구현.
         * 로컬 X = 깊이, 로컬 Y = 높이.
         */
        const shape = new T.Shape();

        shape.moveTo(-0.38, 0);
        shape.lineTo(0.37, 0);
        shape.lineTo(0.37, 0.78);
        shape.lineTo(0.45, 0.94);
        shape.lineTo(0.29, 1.02);
        shape.lineTo(0.19, 1.43);
        shape.lineTo(0.32, 1.55);
        shape.lineTo(0.32, 1.69);
        shape.lineTo(-0.35, 1.69);
        shape.lineTo(-0.42, 0.36);
        shape.closePath();

        const shell = extrude(
            g,
            "partC_arcade_shell",
            shape,
            0.83,
            0.010,
            -0.415, 0.01, 0,
            body,
            true
        );

        shell.rotation.y = -PI / 2;

        /*
         * 정면 하단 패널.
         */
        rb(
            g,
            0.72, 0.67, 0.035,
            0.015,
            0, 0.43, 0.379,
            dark
        );

        box(
            g,
            0.64, 0.055, 0.012,
            0, 0.13, 0.401,
            trim
        );

        rb(
            g,
            0.26, 0.30, 0.022,
            0.014,
            0, 0.47, 0.402,
            metal(0x454a4d)
        );

        box(
            g,
            0.025, 0.065, 0.007,
            -0.062, 0.54, 0.416,
            C.black
        );

        rb(
            g,
            0.055, 0.042, 0.012,
            0.006,
            0.062, 0.54, 0.416,
            plastic(C.red)
        );

        label(
            g,
            "arcade_coin_label",
            "COIN",
            0.15, 0.045,
            0, 0.435, 0.415,
            {
                fg: "#d7dce0",
                size: 40
            }
        );

        box(
            g,
            0.10, 0.038, 0.010,
            0, 0.365, 0.416,
            C.black
        );

        /*
         * CRT 화면.
         */
        const screen = group(
            g,
            0, 1.245, 0.289
        );

        screen.rotation.x = -0.19;

        rb(
            screen,
            0.73, 0.45, 0.055,
            0.025,
            0, 0, 0,
            dark,
            true,
            2
        );

        rb(
            screen,
            0.64, 0.38, 0.024,
            0.023,
            0, 0, 0.033,
            plastic(0x111821)
        );

        plane(
            screen,
            0.605, 0.348,
            0, 0, 0.047,
            pictureMaterial(
                arcadeScreenTexture(),
                0x243c50,
                0.60
            )
        );

        /*
         * 상단 간판.
         */
        rb(
            g,
            0.77, 0.15, 0.048,
            0.016,
            0, 1.605, 0.331,
            dark
        );

        const marquee = texture(
            "partC_arcade_marquee",
            256, 128,
            function (ctx, w, h) {
                ctx.fillStyle = "#365c70";
                ctx.fillRect(0, 0, w, h);

                ctx.strokeStyle = "#e9bb65";
                ctx.lineWidth = 6;
                ctx.strokeRect(4, 4, w - 8, h - 8);

                canvasText(
                    ctx,
                    "WOLLOO",
                    128, 42,
                    36,
                    "#f5e5b7"
                );

                canvasText(
                    ctx,
                    "ARCADE",
                    128, 87,
                    34,
                    "#addcda"
                );
            },
            { srgb: true }
        );

        plane(
            g,
            0.71, 0.125,
            0, 1.605, 0.358,
            pictureMaterial(
                marquee,
                0x62502a,
                0.50
            )
        );

        /*
         * 조이스틱 및 버튼 패널.
         */
        const controls = group(
            g,
            0, 0.955, 0.302
        );

        controls.rotation.x = 0.16;

        rb(
            controls,
            0.79, 0.065, 0.27,
            0.020,
            0, 0, 0,
            trim,
            true
        );

        box(
            controls,
            0.72, 0.005, 0.221,
            0, 0.035, 0,
            dark
        );

        cyl(
            controls,
            0.058, 0.058, 0.008,
            -0.24, 0.041, 0.015,
            C.black,
            14
        );

        cyl(
            controls,
            0.010, 0.010, 0.071,
            -0.24, 0.078, 0.015,
            metal(C.chrome),
            8
        );

        sphere(
            controls,
            0.034, 0.034, 0.034,
            -0.24, 0.123, 0.015,
            plastic(0xc84e53),
            10
        );

        const colors = [
            0xd65a57,
            0xe6b653,
            0x6eaf8a,
            0x6999d0
        ];

        for (let i = 0; i < 4; i++) {
            const x = 0.10 + (i % 2) * 0.093;
            const z = -0.039 + Math.floor(i / 2) * 0.08;

            cyl(
                controls,
                0.027, 0.027, 0.013,
                x, 0.042, z,
                C.black,
                10
            );

            cyl(
                controls,
                0.022, 0.022, 0.011,
                x, 0.052, z,
                plastic(colors[i]),
                10
            );
        }

        cyl(
            controls,
            0.012, 0.012, 0.008,
            -0.04, 0.041, -0.079,
            glow(0x79ddb3, 0.4),
            8
        );

        /*
         * 측면 장식 스트라이프.
         */
        [-1, 1].forEach(function (s) {
            box(
                g,
                0.008, 0.44, 0.11,
                s * 0.426,
                0.58, -0.13,
                trim
            ).rotation.x = -0.40;

            box(
                g,
                0.008, 0.33, 0.043,
                s * 0.431,
                0.60, -0.04,
                plastic(0x7cb1a5)
            ).rotation.x = -0.40;
        });
    });

    /* --------------------------------------------------------
     * robot_big — 대형 로봇 피규어
     * 최대 1.00 x 1.00 / 높이 1.53
     * -------------------------------------------------------- */

    register("robot_big", function (g) {
        const armor = plastic(0xe5e9e6);
        const blue = plastic(0x547dba);
        const dark = metal(0x49515b);
        const red = plastic(0xc65051);
        const silver = metal(0xaab8c3);

        const platform = cyl(
            g,
            0.43, 0.45, 0.065,
            0, 0.0325, 0,
            plastic(0x323d46),
            28,
            true
        );

        platform.name = "robot_display_base";

        for (let i = 0; i < 6; i++) {
            const a = i * TAU / 6;

            cyl(
                g,
                0.016, 0.016, 0.005,
                Math.sin(a) * 0.387,
                0.0675,
                Math.cos(a) * 0.387,
                silver,
                8
            );
        }

        [-1, 1].forEach(function (s) {
            const x = s * 0.165;

            rb(
                g,
                0.245, 0.16, 0.33,
                0.038,
                x, 0.145, 0.063,
                blue,
                true
            );

            box(
                g,
                0.218, 0.042, 0.31,
                x, 0.09, 0.065,
                dark
            );

            rb(
                g,
                0.194, 0.28, 0.187,
                0.033,
                x, 0.345, 0,
                armor,
                true
            );

            rb(
                g,
                0.14, 0.14, 0.047,
                0.014,
                x, 0.39, 0.099,
                blue
            );

            disk(
                g,
                0.063, 0.018,
                x, 0.495, 0.067,
                dark,
                12
            );

            rb(
                g,
                0.185, 0.18, 0.18,
                0.033,
                x, 0.575, -0.015,
                armor,
                true
            );

            box(
                g,
                0.10, 0.035, 0.012,
                x, 0.57, 0.081,
                red
            );
        });

        rb(
            g,
            0.45, 0.145, 0.29,
            0.035,
            0, 0.7025, 0,
            dark,
            true
        );

        rb(
            g,
            0.52, 0.39, 0.36,
            0.068,
            0, 0.95, 0,
            armor,
            true,
            2
        );

        rb(
            g,
            0.45, 0.19, 0.075,
            0.025,
            0, 1.015, 0.179,
            blue
        );

        disk(
            g,
            0.065, 0.020,
            0, 1.015, 0.222,
            silver,
            16
        );

        disk(
            g,
            0.046, 0.018,
            0, 1.015, 0.236,
            glow(0x81dce9, 0.85),
            14
        );

        [-1, 1].forEach(function (s) {
            box(
                g,
                0.085, 0.037, 0.020,
                s * 0.146,
                0.885, 0.185,
                red
            );

            /*
             * 어깨 관절과 팔.
             */
            sphere(
                g,
                0.092, 0.092, 0.092,
                s * 0.275,
                1.045, 0,
                dark,
                10
            );

            rb(
                g,
                0.19, 0.19, 0.225,
                0.049,
                s * 0.365,
                1.08, 0,
                blue,
                true
            );

            rb(
                g,
                0.145, 0.21, 0.15,
                0.035,
                s * 0.367,
                0.90, 0,
                armor
            );

            sphere(
                g,
                0.071, 0.071, 0.071,
                s * 0.367,
                0.79, 0.012,
                dark,
                8
            );

            rb(
                g,
                0.178, 0.185, 0.175,
                0.037,
                s * 0.37,
                0.703, 0.025,
                armor,
                true
            );

            box(
                g,
                0.12, 0.038, 0.017,
                s * 0.37,
                0.733, 0.118,
                red
            );

            rb(
                g,
                0.145, 0.12, 0.145,
                0.029,
                s * 0.37,
                0.556, 0.03,
                dark
            );

            box(
                g,
                0.004, 0.07, 0.005,
                s * 0.37,
                0.55, 0.105,
                C.black
            );
        });

        /*
         * 머리와 바이저.
         */
        cyl(
            g,
            0.075, 0.085, 0.068,
            0, 1.145, 0,
            dark,
            12
        );

        rb(
            g,
            0.355, 0.295, 0.305,
            0.075,
            0, 1.315, 0,
            armor,
            true,
            2
        );

        rb(
            g,
            0.295, 0.103, 0.065,
            0.031,
            0, 1.334, 0.143,
            plastic(0x253640)
        );

        [-1, 1].forEach(function (s) {
            rb(
                g,
                0.075, 0.030, 0.012,
                0.010,
                s * 0.072,
                1.335, 0.18,
                glow(0x8ce9f4, 0.9)
            );

            const ear = cyl(
                g,
                0.066, 0.066, 0.046,
                s * 0.177,
                1.31, 0,
                blue,
                12
            );

            ear.rotation.z = PI / 2;

            box(
                g,
                0.057, 0.045, 0.02,
                s * 0.108,
                1.24, 0.151,
                red
            );
        });

        rb(
            g,
            0.068, 0.055, 0.058,
            0.012,
            0, 1.486, -0.01,
            blue
        );

        sphere(
            g,
            0.017, 0.017, 0.017,
            0, 1.511, -0.01,
            glow(0xe46f61, 0.6),
            8
        );

        /*
         * 뒤쪽 백팩과 방열구.
         */
        rb(
            g,
            0.32, 0.29, 0.13,
            0.032,
            0, 0.97, -0.218,
            dark
        );

        for (let i = 0; i < 4; i++) {
            box(
                g,
                0.24, 0.017, 0.008,
                0,
                0.89 + i * 0.045,
                -0.287,
                silver
            );
        }
    });

    /* --------------------------------------------------------
     * jet — 개인 전용기
     * 최대 1.00 x 1.00 / 높이 약 0.96
     *
     * 실제 탑승물이 아닌 전시형 미니어처.
     * +Z = 기수 방향.
     * -------------------------------------------------------- */

    register("jet", function (g) {
        const bodyMat = plastic(0xf2eee3);
        const navy = plastic(0x4a6b91);
        const gold = metal(C.brass);

        rb(
            g,
            0.46, 0.065, 0.66,
            0.026,
            0, 0.0325, 0,
            wood(0x6f523e),
            true
        );

        rb(
            g,
            0.40, 0.014, 0.59,
            0.005,
            0, 0.071, 0,
            metal(0x9a865d)
        );

        beam(
            g,
            [0, 0.075, -0.07],
            [0, 0.58, 0.02],
            0.072, 0.092,
            metal(0xbac5ca),
            0.014,
            true
        );

        const aircraft = group(
            g,
            0, 0.665, 0.01
        );

        /*
         * 유선형 동체.
         */
        const fuselage = lathe(
            aircraft,
            [
                [0, 0],
                [0.024, 0.025],
                [0.063, 0.13],
                [0.087, 0.26],
                [0.090, 0.60],
                [0.077, 0.76],
                [0.050, 0.87],
                [0.017, 0.94],
                [0, 0.96]
            ],
            0, 0, -0.48,
            bodyMat,
            20,
            true
        );

        fuselage.rotation.x = PI / 2;

        [-1, 1].forEach(function (s) {
            /*
             * 주익.
             */
            const wing = polygon(
                aircraft,
                "jet_wing_" + s,
                [
                    [s * 0.045, -0.13],
                    [s * 0.465, 0.035],
                    [s * 0.465, 0.115],
                    [s * 0.09, 0.185]
                ],
                0.022,
                0, -0.025, 0,
                navy,
                0.006,
                true
            );

            wing.rotation.x = -PI / 2;

            /*
             * 수평 꼬리날개.
             */
            const tail = polygon(
                aircraft,
                "jet_tail_wing_" + s,
                [
                    [s * 0.02, 0.30],
                    [s * 0.205, 0.37],
                    [s * 0.205, 0.405],
                    [s * 0.02, 0.435]
                ],
                0.014,
                0, 0.045, 0,
                bodyMat,
                0.004
            );

            tail.rotation.x = -PI / 2;

            /*
             * 후방 엔진 나셀.
             */
            const engine = group(
                aircraft,
                s * 0.13,
                0.008,
                -0.215
            );

            ellipsoid(
                engine,
                0.055, 0.055, 0.12,
                0, 0, 0,
                bodyMat,
                0, 0, 12
            );

            disk(
                engine,
                0.044, 0.018,
                0, 0, 0.097,
                metal(C.silver),
                14
            );

            disk(
                engine,
                0.032, 0.008,
                0, 0, 0.109,
                C.dark,
                12
            );

            const fan = group(
                engine,
                0, 0, 0.115
            );

            for (let i = 0; i < 7; i++) {
                const a = i * TAU / 7;

                const blade = box(
                    fan,
                    0.008, 0.023, 0.003,
                    Math.sin(a) * 0.014,
                    Math.cos(a) * 0.014,
                    0,
                    C.gray
                );

                blade.rotation.z = -a - 0.30;
            }

            disk(
                fan,
                0.008, 0.006,
                0, 0, 0.004,
                silver,
                8
            );

            /*
             * 측면 객실 창문.
             */
            for (let i = 0; i < 5; i++) {
                rb(
                    aircraft,
                    0.008, 0.029, 0.035,
                    0.003,
                    s * 0.084,
                    0.025,
                    -0.09 + i * 0.067,
                    plastic(0x44647b)
                );
            }

            box(
                aircraft,
                0.005, 0.008, 0.49,
                s * 0.088,
                -0.018,
                0.028,
                gold
            );

            sphere(
                aircraft,
                0.015, 0.012, 0.015,
                s * 0.46,
                -0.010, -0.07,
                glow(
                    s < 0
                        ? 0xd95658
                        : 0x66d398,
                    0.8
                ),
                8
            );
        });

        /*
         * 수직 꼬리날개.
         */
        const fin = polygon(
            aircraft,
            "jet_vertical_tail",
            [
                [-0.40, 0.035],
                [-0.37, 0.245],
                [-0.29, 0.245],
                [-0.15, 0.045]
            ],
            0.025,
            -0.0125, 0, 0,
            navy,
            0.004
        );

        fin.rotation.y = -PI / 2;

        /*
         * 조종석 전면 유리.
         */
        const cockpit = sphere(
            aircraft,
            0.073, 0.037, 0.115,
            0, 0.058, 0.28,
            plastic(0x496b82),
            12
        );

        cockpit.rotation.x = 0.17;

        box(
            aircraft,
            0.009, 0.011, 0.13,
            0, 0.091, 0.278,
            bodyMat
        );

        label(
            g,
            "jet_display_plate",
            ["WOLLOO AIR", "PRIVATE JET"],
            0.24, 0.045,
            0, 0.035, 0.333,
            {
                fg: "#e5d2a0",
                size: 29
            }
        );
    });

    /* --------------------------------------------------------
     * supercar — 슈퍼카
     * 최대 1.50 x 1.00 / 높이 0.76
     *
     * 공간 제한에 맞춘 폭이 넓고 길이가 짧은 치비 슈퍼카.
     * -------------------------------------------------------- */

    function carWheel(g, x, y, z, radius, width) {
        const wheel = group(g, x, y, z);

        const tire = cyl(
            wheel,
            radius, radius,
            width,
            0, 0, 0,
            matte(0x25272b),
            20,
            true
        );

        tire.rotation.z = PI / 2;

        const side = x < 0 ? -1 : 1;

        const rim = cyl(
            wheel,
            radius * 0.69,
            radius * 0.69,
            0.012,
            side * width * 0.51,
            0, 0,
            metal(0x8f9ca8),
            16
        );

        rim.rotation.z = PI / 2;

        const inner = cyl(
            wheel,
            radius * 0.52,
            radius * 0.52,
            0.014,
            side * width * 0.58,
            0, 0,
            C.dark,
            14
        );

        inner.rotation.z = PI / 2;

        for (let i = 0; i < 5; i++) {
            const a = i * TAU / 5;

            const spoke = box(
                wheel,
                0.011,
                radius * 0.57,
                radius * 0.12,
                side * width * 0.66,
                Math.cos(a) * radius * 0.24,
                Math.sin(a) * radius * 0.24,
                metal(C.silver)
            );

            spoke.rotation.x = a;
        }

        const hub = cyl(
            wheel,
            radius * 0.19,
            radius * 0.19,
            0.018,
            side * width * 0.72,
            0, 0,
            metal(C.chrome),
            10
        );

        hub.rotation.z = PI / 2;

        return wheel;
    }

    register("supercar", function (g) {
        const red = plastic(0xc43d43);
        const redLight = plastic(0xe05353);
        const dark = plastic(0x202832);
        const windowMat = plastic(0x455c6e);

        /*
         * 차체 하부.
         */
        rb(
            g,
            1.18, 0.16, 0.87,
            0.065,
            0, 0.20, 0,
            dark,
            true,
            2
        );

        rb(
            g,
            1.20, 0.22, 0.91,
            0.090,
            0, 0.325, 0,
            red,
            true,
            2
        );

        /*
         * 휠 아치와 휠.
         */
        [-1, 1].forEach(function (s) {
            [-0.30, 0.30].forEach(function (z) {
                const arch = ellipsoid(
                    g,
                    0.17, 0.17, 0.19,
                    s * 0.47,
                    0.31, z,
                    red,
                    0, 0, 10,
                    true
                );

                arch.name = "wheel_fender";

                carWheel(
                    g,
                    s * 0.60,
                    0.153,
                    z,
                    0.153,
                    0.13
                );
            });
        });

        /*
         * 앞쪽 후드.
         */
        rb(
            g,
            0.87, 0.11, 0.32,
            0.039,
            0, 0.455, 0.285,
            redLight,
            true
        ).rotation.x = 0.055;

        /*
         * 중앙 캐빈과 루프.
         */
        rb(
            g,
            0.76, 0.245, 0.43,
            0.091,
            0, 0.605, -0.045,
            windowMat,
            true,
            2
        );

        rb(
            g,
            0.68, 0.065, 0.34,
            0.027,
            0, 0.7275, -0.055,
            red,
            true
        );

        [-1, 1].forEach(function (s) {
            box(
                g,
                0.045, 0.18, 0.036,
                s * 0.35,
                0.605, 0.102,
                red
            ).rotation.x = -0.40;

            box(
                g,
                0.045, 0.19, 0.035,
                s * 0.35,
                0.606, -0.202,
                red
            ).rotation.x = 0.33;

            box(
                g,
                0.006, 0.14, 0.019,
                s * 0.604,
                0.36, 0.02,
                shade(0xc43d43, 0.55)
            );

            rb(
                g,
                0.019, 0.026, 0.105,
                0.006,
                s * 0.609,
                0.415, -0.07,
                metal(0xb3b9bd)
            );

            rod(
                g,
                [s * 0.35, 0.56, 0.105],
                [s * 0.48, 0.55, 0.12],
                0.014,
                dark,
                6
            );

            rb(
                g,
                0.14, 0.065, 0.080,
                0.024,
                s * 0.51,
                0.555, 0.12,
                redLight
            );

            /*
             * 헤드라이트.
             */
            rb(
                g,
                0.245, 0.075, 0.036,
                0.023,
                s * 0.37,
                0.396, 0.455,
                dark
            ).rotation.z = -s * 0.10;

            rb(
                g,
                0.200, 0.041, 0.012,
                0.013,
                s * 0.37,
                0.403, 0.477,
                glow(0xcdefff, 0.65)
            ).rotation.z = -s * 0.10;

            /*
             * 후미등.
             */
            rb(
                g,
                0.27, 0.051, 0.022,
                0.012,
                s * 0.35,
                0.385, -0.454,
                glow(0xc92636, 0.55)
            );

            disk(
                g,
                0.040, 0.014,
                s * 0.40,
                0.184, -0.46,
                metal(C.chrome),
                12
            );

            disk(
                g,
                0.026, 0.016,
                s * 0.40,
                0.184, -0.470,
                C.dark,
                10
            );
        });

        /*
         * 전면 공기 흡입구.
         */
        rb(
            g,
            0.55, 0.088, 0.035,
            0.021,
            0, 0.258, 0.455,
            dark
        );

        for (let i = 0; i < 7; i++) {
            box(
                g,
                0.009, 0.064, 0.007,
                -0.21 + i * 0.07,
                0.258, 0.477,
                C.gray
            );
        }

        box(
            g,
            0.94, 0.030, 0.053,
            0, 0.166, 0.466,
            dark
        );

        /*
         * 리어 스포일러.
         */
        [-0.33, 0.33].forEach(function (x) {
            rb(
                g,
                0.049, 0.108, 0.067,
                0.012,
                x, 0.485, -0.38,
                dark
            );
        });

        rb(
            g,
            0.94, 0.042, 0.125,
            0.015,
            0, 0.555, -0.395,
            red,
            true
        );

        /*
         * 번호판.
         */
        rb(
            g,
            0.21, 0.058, 0.008,
            0.005,
            0, 0.263, -0.473,
            C.ivory
        );

        const plate = label(
            g,
            "supercar_plate",
            "WL 0828",
            0.19, 0.051,
            0, 0.263, -0.479,
            {
                fg: "#323d45",
                size: 43
            }
        );

        plate.rotation.y = PI;
    });

    /* --------------------------------------------------------
     * piano — 업라이트 피아노
     * 최대 1.50 x 0.50 / 높이 1.15
     * -------------------------------------------------------- */

    register("piano", function (g) {
        const woodMat = wood(0x49362c);
        const woodLight = wood(0x674b38);
        const gold = metal(C.brass);
        const keyWhite = plastic(0xf5f2e8);
        const keyBlack = plastic(0x1d2024);

        rb(
            g,
            1.46, 0.82, 0.285,
            0.030,
            0, 0.70, -0.095,
            woodMat,
            true,
            2
        );

        rb(
            g,
            1.49, 0.065, 0.32,
            0.020,
            0, 1.1175, -0.082,
            woodLight,
            true
        );

        rb(
            g,
            1.29, 0.37, 0.040,
            0.015,
            0, 0.918, 0.061,
            woodLight,
            true
        );

        /*
         * 상단 장식 몰딩.
         */
        box(
            g,
            1.19, 0.015, 0.008,
            0, 1.064, 0.085,
            gold
        );

        box(
            g,
            1.19, 0.009, 0.008,
            0, 0.776, 0.085,
            shade(0x674b38, 0.65)
        );

        /*
         * 건반 지지대.
         */
        rb(
            g,
            1.46, 0.11, 0.475,
            0.023,
            0, 0.64, 0,
            woodMat,
            true,
            2
        );

        rb(
            g,
            1.33, 0.025, 0.28,
            0.008,
            0, 0.706, 0.09,
            darkPianoMaterial()
        );

        /*
         * 흰 건반 28개.
         */
        const keyCount = 28;
        const keyW = 1.26 / keyCount;

        for (let i = 0; i < keyCount; i++) {
            const x =
                -0.63 +
                keyW * (i + 0.5);

            box(
                g,
                keyW - 0.0015,
                0.019,
                0.226,
                x, 0.7315, 0.111,
                keyWhite
            );

            box(
                g,
                keyW - 0.002,
                0.008,
                0.005,
                x, 0.725, 0.227,
                C.ivory
            );
        }

        /*
         * 검은 건반.
         */
        const blackPattern = [
            1, 1, 0, 1, 1, 1, 0
        ];

        for (let i = 0; i < keyCount - 1; i++) {
            if (!blackPattern[i % 7]) continue;

            const x =
                -0.63 +
                keyW * (i + 1);

            box(
                g,
                keyW * 0.62,
                0.024,
                0.132,
                x, 0.752, 0.061,
                keyBlack
            );
        }

        /*
         * 측면 지지 다리.
         */
        [-1, 1].forEach(function (s) {
            rb(
                g,
                0.105, 0.58, 0.11,
                0.017,
                s * 0.65,
                0.29, 0.165,
                woodMat,
                true
            );

            rb(
                g,
                0.13, 0.065, 0.16,
                0.015,
                s * 0.65,
                0.0325, 0.165,
                woodLight
            );
        });

        rb(
            g,
            1.25, 0.46, 0.08,
            0.018,
            0, 0.275, -0.093,
            woodMat,
            true
        );

        rb(
            g,
            1.43, 0.085, 0.29,
            0.018,
            0, 0.0425, -0.085,
            woodLight,
            true
        );

        /*
         * 3개 페달.
         */
        [-0.12, 0, 0.12].forEach(function (x) {
            beam(
                g,
                [x, 0.115, -0.02],
                [x, 0.078, 0.158],
                0.045, 0.025,
                gold,
                0.009
            );

            rb(
                g,
                0.052, 0.025, 0.080,
                0.011,
                x, 0.077, 0.174,
                gold
            );
        });

        /*
         * 악보 받침대.
         */
        rb(
            g,
            0.45, 0.025, 0.085,
            0.006,
            0, 0.865, 0.105,
            woodLight
        );

        const score = texture(
            "partC_piano_score",
            256, 128,
            function (ctx, w, h) {
                ctx.fillStyle = "#f1e9d6";
                ctx.fillRect(0, 0, w, h);

                ctx.fillStyle = "#d0c4ac";
                ctx.fillRect(126, 0, 4, h);

                for (let page = 0; page < 2; page++) {
                    const x = page * 128;

                    for (let row = 0; row < 3; row++) {
                        const y = 22 + row * 35;

                        ctx.strokeStyle = "#797167";
                        ctx.lineWidth = 0.8;

                        for (let line = 0; line < 5; line++) {
                            ctx.beginPath();
                            ctx.moveTo(x + 12, y + line * 3);
                            ctx.lineTo(x + 116, y + line * 3);
                            ctx.stroke();
                        }

                        for (let n = 0; n < 7; n++) {
                            const nx = x + 20 + n * 13;
                            const ny =
                                y + (n * 7 + row * 5) % 12;

                            ctx.fillStyle = "#49443e";

                            ctx.beginPath();
                            ctx.ellipse(
                                nx, ny,
                                3, 2,
                                -0.3, 0, TAU
                            );

                            ctx.fill();
                            ctx.fillRect(nx + 2, ny - 13, 1, 13);
                        }
                    }
                }

                canvasText(
                    ctx,
                    "AFTER WORK",
                    128, 9,
                    10,
                    "#655b50"
                );
            },
            { srgb: true }
        );

        plane(
            g,
            0.39, 0.225,
            0, 0.984, 0.093,
            pictureMaterial(score)
        );

        label(
            g,
            "piano_brand",
            "WOLLOO & SONS",
            0.24, 0.030,
            0, 0.797, 0.085,
            {
                fg: "#d1b67d",
                size: 34
            }
        );
    });

    function darkPianoMaterial() {
        return matte(0x272321);
    }

    /* --------------------------------------------------------
     * bike — 실내 자전거
     * 최대 0.50 x 1.50 / 높이 0.99
     * -------------------------------------------------------- */

    function fitnessDisplayTexture(key) {
        return texture(
            "partC_fitness_display_" + key,
            256, 128,
            function (ctx, w, h) {
                ctx.fillStyle = "#203632";
                ctx.fillRect(0, 0, w, h);

                canvasText(
                    ctx,
                    "WORKOUT",
                    128, 16,
                    15,
                    "#b1e2ca"
                );

                canvasText(
                    ctx,
                    "00:00",
                    128, 48,
                    42,
                    "#a9f0c6"
                );

                canvasText(
                    ctx,
                    "SPEED",
                    63, 83,
                    12,
                    "#91b8a6"
                );

                canvasText(
                    ctx,
                    "CAL",
                    192, 83,
                    12,
                    "#91b8a6"
                );

                canvasText(
                    ctx,
                    "0.0",
                    63, 109,
                    28,
                    "#b8e9cf"
                );

                canvasText(
                    ctx,
                    "000",
                    192, 109,
                    28,
                    "#b8e9cf"
                );
            },
            { srgb: true }
        );
    }

    register("bike", function (g) {
        const frame = metal(0x59636a);
        const shell = plastic(0x424e5b);
        const accent = plastic(0x75a58a);
        const black = matte(0x252a30);

        [-0.56, 0.56].forEach(function (z) {
            rb(
                g,
                0.47, 0.065, 0.115,
                0.024,
                0, 0.0475, z,
                frame,
                true
            );

            [-0.177, 0.177].forEach(function (x) {
                foot(
                    g,
                    x, z,
                    0.09, 0.105, 0.02
                );
            });
        });

        beam(
            g,
            [0, 0.085, -0.56],
            [0, 0.085, 0.56],
            0.10, 0.08,
            frame,
            0.016,
            true
        );

        /*
         * 飛輪外殼。
         */
        rb(
            g,
            0.25, 0.39, 0.54,
            0.105,
            0, 0.265, 0.22,
            shell,
            true,
            2
        );

        [-1, 1].forEach(function (s) {
            const cover = cyl(
                g,
                0.148, 0.148, 0.014,
                s * 0.13,
                0.255, 0.29,
                accent,
                24
            );

            cover.rotation.z = PI / 2;

            const hub = cyl(
                g,
                0.105, 0.105, 0.015,
                s * 0.142,
                0.255, 0.29,
                shell,
                20
            );

            hub.rotation.z = PI / 2;

            const r = torus(
                g,
                0.121, 0.006,
                s * 0.145,
                0.255, 0.29,
                metal(C.gray),
                4, 20
            );

            r.rotation.y = PI / 2;
        });

        /*
         * 안장 지지대.
         */
        beam(
            g,
            [0, 0.14, -0.40],
            [0, 0.63, -0.31],
            0.10, 0.09,
            frame,
            0.018,
            true
        );

        beam(
            g,
            [0, 0.54, -0.327],
            [0, 0.70, -0.327],
            0.063, 0.061,
            brushed(C.silver),
            0.009
        );

        rb(
            g,
            0.26, 0.082, 0.33,
            0.036,
            0, 0.731, -0.34,
            leather(0x31363b),
            true
        );

        /*
         * 안장 앞쪽의 좁은 코.
         */
        rb(
            g,
            0.125, 0.065, 0.16,
            0.027,
            0, 0.733, -0.155,
            leather(0x31363b)
        );

        /*
         * 핸들바 지지대.
         */
        beam(
            g,
            [0, 0.30, 0.36],
            [0, 0.82, 0.47],
            0.078, 0.075,
            frame,
            0.015,
            true
        );

        [-1, 1].forEach(function (s) {
            tube(
                g,
                [
                    [0, 0.81, 0.47],
                    [s * 0.14, 0.84, 0.47],
                    [s * 0.19, 0.91, 0.41],
                    [s * 0.19, 0.94, 0.32]
                ],
                0.022,
                frame,
                10, 6
            );

            rod(
                g,
                [s * 0.19, 0.94, 0.32],
                [s * 0.19, 0.94, 0.19],
                0.029,
                black,
                8
            );

            const gripCap = sphere(
                g,
                0.029, 0.029, 0.020,
                s * 0.19,
                0.94, 0.19,
                accent,
                8
            );

            gripCap.name = "bike_handle_cap";
        });

        const console = group(
            g,
            0, 0.88, 0.475
        );

        console.rotation.x = 0.52;

        rb(
            console,
            0.22, 0.14, 0.065,
            0.020,
            0, 0, 0,
            shell
        );

        const screen = plane(
            console,
            0.184, 0.095,
            0, 0.013, -0.034,
            pictureMaterial(
                fitnessDisplayTexture("bike"),
                0x294c3c,
                0.45
            )
        );

        screen.rotation.y = PI;

        const start = disk(
            console,
            0.012, 0.006,
            0, -0.049, -0.036,
            accent,
            8
        );

        start.rotation.y = PI;

        /*
         * 크랭크와 페달.
         * 가구 버전이므로 고정 전시 자세.
         */
        [-1, 1].forEach(function (s) {
            const x = s * 0.153;
            const pedalY = s === 1 ? 0.12 : 0.39;
            const pedalZ = s === 1 ? 0.16 : 0.28;

            const axle = cyl(
                g,
                0.035, 0.035, 0.055,
                x, 0.255, 0.22,
                darkPianoMaterial(),
                12
            );

            axle.rotation.z = PI / 2;

            rod(
                g,
                [x, 0.255, 0.22],
                [x, pedalY, pedalZ],
                0.012,
                metal(C.silver),
                8
            );

            rb(
                g,
                0.085, 0.035, 0.13,
                0.010,
                s * 0.199,
                pedalY, pedalZ,
                black
            );

            for (let i = 0; i < 3; i++) {
                box(
                    g,
                    0.066, 0.005, 0.007,
                    s * 0.199,
                    pedalY + 0.019,
                    pedalZ - 0.035 + i * 0.035,
                    C.gray
                );
            }
        });
    });

    /* --------------------------------------------------------
     * treadmill — 러닝머신
     * 최대 1.00 x 2.00 / 높이 약 1.36
     * -------------------------------------------------------- */

    register("treadmill", function (g) {
        const frame = metal(0x69757e);
        const shell = plastic(0x39434e);
        const dark = matte(0x262b31);
        const accent = plastic(0x6f9d86);

        [-0.34, 0.34].forEach(function (x) {
            [-0.77, 0.77].forEach(function (z) {
                foot(
                    g,
                    x, z,
                    0.17, 0.20, 0.04
                );
            });
        });

        rb(
            g,
            0.94, 0.17, 1.93,
            0.065,
            0, 0.125, 0,
            shell,
            true,
            2
        );

        /*
         * 고무 트랙.
         */
        const beltTexture = texture(
            "partC_treadmill_belt",
            128, 256,
            function (ctx, w, h) {
                const rnd = seeded(8113);

                ctx.fillStyle = "#777777";
                ctx.fillRect(0, 0, w, h);

                for (let y = 0; y < h; y += 5) {
                    ctx.fillStyle = "#999999";
                    ctx.fillRect(0, y, w, 1);

                    ctx.fillStyle = "#505050";
                    ctx.fillRect(0, y + 3, w, 1);
                }

                for (let i = 0; i < 1000; i++) {
                    ctx.fillStyle =
                        "rgba(0,0,0,0.10)";

                    ctx.fillRect(
                        rnd() * w,
                        rnd() * h,
                        1, 1
                    );
                }
            }
        );

        rb(
            g,
            0.69, 0.048, 1.48,
            0.021,
            0, 0.214, -0.11,
            mat(0x32363b, {
                bumpMap: beltTexture,
                bumpScale: 0.003,
                shininess: 4
            }),
            true
        );

        [-1, 1].forEach(function (s) {
            rb(
                g,
                0.112, 0.038, 1.70,
                0.016,
                s * 0.407,
                0.219, -0.045,
                metal(0x929ca4)
            );

            for (let i = 0; i < 8; i++) {
                box(
                    g,
                    0.082, 0.005, 0.065,
                    s * 0.407,
                    0.241,
                    -0.72 + i * 0.17,
                    dark
                );
            }
        });

        /*
         * 전방 모터 커버.
         */
        rb(
            g,
            0.88, 0.20, 0.35,
            0.064,
            0, 0.245, 0.756,
            shell,
            true,
            2
        );

        rb(
            g,
            0.66, 0.022, 0.16,
            0.008,
            0, 0.351, 0.755,
            accent
        );

        for (let i = 0; i < 5; i++) {
            box(
                g,
                0.42, 0.012, 0.008,
                0,
                0.192 + i * 0.023,
                0.934,
                C.dark
            );
        }

        /*
         * 후방 롤러 양끝.
         */
        [-1, 1].forEach(function (s) {
            const cap = cyl(
                g,
                0.042, 0.042, 0.017,
                s * 0.456,
                0.128, -0.84,
                metal(C.gray),
                12
            );

            cap.rotation.z = PI / 2;
        });

        /*
         * 기둥 및 손잡이.
         */
        [-1, 1].forEach(function (s) {
            beam(
                g,
                [s * 0.37, 0.24, 0.66],
                [s * 0.34, 1.14, 0.57],
                0.082, 0.105,
                frame,
                0.016,
                true
            );

            rb(
                g,
                0.105, 0.14, 0.14,
                0.025,
                s * 0.37,
                0.31, 0.66,
                shell
            );

            tube(
                g,
                [
                    [s * 0.34, 1.08, 0.59],
                    [s * 0.40, 1.10, 0.49],
                    [s * 0.40, 1.10, 0.23],
                    [s * 0.40, 1.06, 0.03]
                ],
                0.031,
                frame,
                12, 6
            );

            rod(
                g,
                [s * 0.40, 1.10, 0.29],
                [s * 0.40, 1.06, 0.055],
                0.037,
                dark,
                8
            );

            sphere(
                g,
                0.036, 0.036, 0.036,
                s * 0.40,
                1.06, 0.055,
                accent,
                8
            );
        });

        box(
            g,
            0.72, 0.085, 0.105,
            0, 1.10, 0.57,
            frame
        );

        /*
         * 콘솔 화면은 러닝머신 이용자가 바라보는
         * -Z 방향으로 배치.
         */
        const console = group(
            g,
            0, 1.217, 0.58
        );

        console.rotation.x = 0.35;

        rb(
            console,
            0.79, 0.25, 0.15,
            0.043,
            0, 0, 0,
            shell,
            true,
            2
        );

        rb(
            console,
            0.48, 0.155, 0.018,
            0.012,
            0, 0.035, -0.078,
            dark
        );

        const display = plane(
            console,
            0.447, 0.133,
            0, 0.035, -0.090,
            pictureMaterial(
                fitnessDisplayTexture("treadmill"),
                0x2a4b3e,
                0.5
            )
        );

        display.rotation.y = PI;

        [-1, 1].forEach(function (s) {
            for (let i = 0; i < 3; i++) {
                disk(
                    console,
                    0.019, 0.012,
                    s * 0.315,
                    0.069 - i * 0.058,
                    -0.080,
                    plastic(
                        i === 0
                            ? accent.color.getHex()
                            : 0x858e95
                    ),
                    10
                );
            }
        });

        rb(
            console,
            0.092, 0.035, 0.015,
            0.011,
            -0.10, -0.081, -0.085,
            plastic(0x659e7b)
        );

        rb(
            console,
            0.092, 0.035, 0.015,
            0.011,
            0.10, -0.081, -0.085,
            plastic(0xc65252)
        );

        /*
         * 빨간 안전키 및 스트랩.
         */
        disk(
            console,
            0.027, 0.014,
            0, -0.079, -0.091,
            plastic(C.red),
            12
        );

        tube(
            console,
            [
                [0, -0.09, -0.103],
                [0.02, -0.17, -0.13],
                [0.09, -0.21, -0.13],
                [0.12, -0.17, -0.12]
            ],
            0.004,
            matte(C.red),
            10, 4
        );
    });

    /* ========================================================
     * PART C 종료
     *
     * 등록된 ID 33개
     *
     * [벽 장식 13]
     * clock
     * memo_board
     * frame
     * poster_go
     * poster_mtn
     * poster_cat
     * aircon
     * painting
     * neon
     * city_window
     * shelf_wall
     * window_sea
     * tv_wall
     *
     * [식물 3]
     * sunflower
     * monstera
     * bird_paradise
     *
     * [동물 및 어항 5]
     * cat
     * dog
     * parrot
     * fishbowl
     * aquarium_s
     *
     * [바닥 소품 3]
     * robotvac
     * lamp_floor
     * guitar
     *
     * [대형 가구 및 장식 9]
     * cattower
     * xmas
     * arcade
     * robot_big
     * jet
     * supercar
     * piano
     * bike
     * treadmill
     *
     * 기존 API:
     *
     * window.DECO2.make("monstera");
     * window.DECO2.make("arcade");
     * window.DECO2.make("cat");
     *
     * 알 수 없는 id는 null 반환.
     *
     * 다음 PART D:
     * RIDE2 탈것 22종 전체.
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
     * rd_human / rd_piggy 제외.
     * ======================================================== */

})();