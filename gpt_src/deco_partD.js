/* ============================================================
 * 월루 컴퍼니 — DECO2 FIX + RIDE2 / PART D
 * Three.js r128
 *
 * D-00. 렌더링 피드백 반영
 *   - poster_go : 칼퇴 포스터
 *   - poster_cat : 월루 금지 포스터
 *   - jet : 개인 전용기 모형
 *
 * D-01. 탈것 공통 유틸
 * D-02. 생활형 탈것 4종
 * D-03. 일반 탈것 5종
 * D-04. 동물 탈것 6종
 * D-05. 판타지 탈것 5종
 * D-06. 프리미엄 탈것 2종
 *
 * 수정 가구 3종 + 탈것 22종
 *
 * PART A → B → C → D 순서로 이어 붙일 것.
 *
 * window.DECO2.make(id)
 * window.RIDE2.make(id)
 *
 * 기존 공통 유틸 및 재질/지오메트리 캐시 재사용.
 *
 * 탈것 좌표:
 * +Y = 위쪽
 * +Z = 진행 방향
 * 원점 = 캐릭터 발밑 기준 바닥 중심
 *
 * 모든 탈것에 userData.anim 배열 제공.
 * 애니메이션 처리 자체는 기존 게임 루프에 위임.
 *
 * rd_human / rd_piggy는 요청서에 따라 제외.
 *
 * 실제 게임 렌더링 및 성능 측정은 미실시.
 * 캐릭터 탑승 시 손과 발의 세부 간섭 여부는
 * 게임의 탑승 포즈를 적용한 후 확인 필요.
 * ============================================================ */

(function () {
    "use strict";

    const U = window.__DECO2_UTIL;

    if (!U) {
        throw new Error("RIDE2 requires DECO2 PART A.");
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
     * D-00. 공통 보조 함수
     * ======================================================== */

    function disk(
        g, r, depth,
        x, y, z, material, seg
    ) {
        const m = cyl(
            g, r, r, depth,
            x, y, z,
            material, seg || 12
        );

        m.rotation.x = PI / 2;

        return m;
    }

    function diskX(
        g, r, depth,
        x, y, z, material, seg
    ) {
        const m = cyl(
            g, r, r, depth,
            x, y, z,
            material, seg || 12
        );

        m.rotation.z = PI / 2;

        return m;
    }

    function flat(
        g, w, d,
        x, y, z, material
    ) {
        const m = plane(
            g, w, d,
            x, y, z, material
        );

        m.rotation.x = -PI / 2;

        return m;
    }

    function ball(
        g, rx, ry, rz,
        x, y, z, material,
        seg, shadow
    ) {
        return sphere(
            g, rx, ry, rz,
            x, y, z,
            material, seg || 8,
            shadow === true
        );
    }

    function oval(
        g, rx, ry, rz,
        x, y, z, material,
        ax, az, seg
    ) {
        const m = ball(
            g, rx, ry, rz,
            x, y, z,
            material, seg || 8
        );

        m.rotation.x = ax || 0;
        m.rotation.z = az || 0;

        return m;
    }

    function polygon(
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
            "partD_" + key,
            shape,
            depth,
            bevel || 0,
            x, y, z,
            material,
            shadow
        );
    }

    /*
     * XZ 평면 위에 두께가 있는 다각형 생성.
     * points = [[x,z], ...]
     */

    function horizontalPolygon(
        g, key, points,
        depth, x, y, z,
        material, bevel, shadow
    ) {
        const m = polygon(
            g, key,
            points.map(function (p) {
                return [p[0], -p[1]];
            }),
            depth,
            x, y, z,
            material,
            bevel,
            shadow
        );

        m.rotation.x = -PI / 2;

        return m;
    }

    function canvasText(
        ctx, value,
        x, y, size,
        color, weight, align
    ) {
        ctx.font =
            (weight || "bold") + " " +
            size + "px " +
            "'Malgun Gothic', 'Apple SD Gothic Neo', sans-serif";

        ctx.fillStyle = color;
        ctx.textAlign = align || "center";
        ctx.textBaseline = "middle";

        ctx.fillText(value, x, y);
    }

    function canvasRound(
        ctx, x, y, w, h, r
    ) {
        r = Math.min(r, w / 2, h / 2);

        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.lineTo(x + w - r, y);
        ctx.quadraticCurveTo(x + w, y, x + w, y + r);
        ctx.lineTo(x + w, y + h - r);

        ctx.quadraticCurveTo(
            x + w, y + h,
            x + w - r, y + h
        );

        ctx.lineTo(x + r, y + h);
        ctx.quadraticCurveTo(x, y + h, x, y + h - r);
        ctx.lineTo(x, y + r);
        ctx.quadraticCurveTo(x, y, x + r, y);
        ctx.closePath();
    }

    /* ========================================================
     * D-FIX-01. POSTER FIX
     *
     * 기존 회색 판 문제의 유력 원인:
     *
     * PART C의 wallPicture에서
     * 뒷판 전면은 z=0.018,
     * 얇은 포스터 그림은 z=0.016에 위치하여
     * 불투명 뒷판에 가려질 수 있었음.
     *
     * 이번 수정:
     * - 새로운 텍스처 캐시 키
     * - POT 512 x 1024 텍스처
     * - 배경을 포함한 완전 불투명 CanvasTexture
     * - 이미지 평면을 뒷판보다 앞으로 배치
     * - MeshLambertMaterial 사용
     * - polygonOffset 추가
     *
     * 기존 poster_go / poster_cat 등록 덮어쓰기.
     * ======================================================== */

    function fixedPosterTexture(mode) {
        return texture(
            "partD_FIX_poster_v3_" + mode,
            512, 1024,
            function (ctx, w, h) {
                const isGo = mode === "go";

                ctx.fillStyle = isGo
                    ? "#f6e8c9"
                    : "#f3dfce";

                ctx.fillRect(0, 0, w, h);

                const ink = isGo
                    ? "#315e4b"
                    : "#ae4944";

                ctx.strokeStyle = ink;
                ctx.lineWidth = 9;

                ctx.strokeRect(
                    19, 19,
                    w - 38, h - 38
                );

                ctx.strokeStyle = ink;
                ctx.lineWidth = 2;

                ctx.strokeRect(
                    31, 31,
                    w - 62, h - 62
                );

                canvasText(
                    ctx,
                    "WOLLOO COMPANY",
                    256, 77,
                    24, ink
                );

                if (isGo) {
                    canvasText(
                        ctx,
                        "칼퇴",
                        256, 200,
                        132, ink
                    );

                    canvasText(
                        ctx,
                        "오늘도 정시 퇴근!",
                        256, 302,
                        34, ink
                    );

                    /*
                     * 큼직한 빈티지 시계 일러스트.
                     */

                    ctx.fillStyle = "#365f50";
                    ctx.beginPath();
                    ctx.arc(256, 535, 176, 0, TAU);
                    ctx.fill();

                    ctx.fillStyle = "#f8dba2";
                    ctx.beginPath();
                    ctx.arc(256, 535, 158, 0, TAU);
                    ctx.fill();

                    ctx.fillStyle = "#fff8e8";
                    ctx.beginPath();
                    ctx.arc(256, 535, 147, 0, TAU);
                    ctx.fill();

                    for (let i = 0; i < 12; i++) {
                        const a = i * TAU / 12;

                        const x =
                            256 + Math.sin(a) * 121;

                        const y =
                            535 - Math.cos(a) * 121;

                        canvasText(
                            ctx,
                            i === 0 ? "12" : String(i),
                            x, y,
                            25, "#466353"
                        );
                    }

                    ctx.strokeStyle = "#37594a";
                    ctx.lineCap = "round";

                    /*
                     * 18:00.
                     */
                    ctx.lineWidth = 13;
                    ctx.beginPath();
                    ctx.moveTo(256, 535);
                    ctx.lineTo(256, 612);
                    ctx.stroke();

                    ctx.lineWidth = 8;
                    ctx.beginPath();
                    ctx.moveTo(256, 535);
                    ctx.lineTo(256, 428);
                    ctx.stroke();

                    ctx.fillStyle = "#d59555";
                    ctx.beginPath();
                    ctx.arc(256, 535, 13, 0, TAU);
                    ctx.fill();

                    canvasText(
                        ctx,
                        "18:00",
                        256, 779,
                        84, ink
                    );

                    canvasText(
                        ctx,
                        "퇴근은 권리입니다.",
                        256, 882,
                        34, ink
                    );

                    canvasText(
                        ctx,
                        "WORK HARD. LEAVE ON TIME.",
                        256, 945,
                        21, ink
                    );
                } else {
                    canvasText(
                        ctx,
                        "월루 금지",
                        256, 199,
                        83, ink
                    );

                    canvasText(
                        ctx,
                        "업무 중 딴짓하지 마세요!",
                        256, 290,
                        30, ink
                    );

                    /*
                     * 사무실에서 졸고 있는 고양이.
                     */

                    ctx.fillStyle = "#cf9e6c";

                    ctx.beginPath();
                    ctx.ellipse(
                        256, 546,
                        132, 115,
                        0, 0, TAU
                    );
                    ctx.fill();

                    [-1, 1].forEach(function (s) {
                        ctx.fillStyle = "#cf9e6c";

                        ctx.beginPath();
                        ctx.moveTo(256 + s * 120, 510);
                        ctx.lineTo(256 + s * 103, 387);
                        ctx.lineTo(256 + s * 28, 459);
                        ctx.closePath();
                        ctx.fill();

                        ctx.fillStyle = "#dc9991";

                        ctx.beginPath();
                        ctx.moveTo(256 + s * 101, 423);
                        ctx.lineTo(256 + s * 106, 488);
                        ctx.lineTo(256 + s * 53, 467);
                        ctx.closePath();
                        ctx.fill();

                        ctx.fillStyle = "#e9cfab";

                        ctx.beginPath();
                        ctx.ellipse(
                            256 + s * 32,
                            583,
                            37, 25,
                            0, 0, TAU
                        );
                        ctx.fill();

                        ctx.strokeStyle = "#73513b";
                        ctx.lineWidth = 8;
                        ctx.lineCap = "round";

                        ctx.beginPath();
                        ctx.arc(
                            256 + s * 49,
                            538,
                            23,
                            0.18,
                            PI - 0.18
                        );
                        ctx.stroke();

                        for (let j = 0; j < 2; j++) {
                            ctx.lineWidth = 3;

                            ctx.beginPath();
                            ctx.moveTo(
                                256 + s * 65,
                                579 + j * 11
                            );

                            ctx.lineTo(
                                256 + s * 126,
                                565 + j * 20
                            );

                            ctx.stroke();
                        }
                    });

                    ctx.fillStyle = "#ac6d61";

                    ctx.beginPath();
                    ctx.moveTo(245, 573);
                    ctx.lineTo(267, 573);
                    ctx.lineTo(256, 585);
                    ctx.closePath();
                    ctx.fill();

                    /*
                     * 모니터.
                     */
                    ctx.fillStyle = "#48525c";

                    canvasRound(
                        ctx,
                        100, 622,
                        312, 128, 14
                    );

                    ctx.fill();

                    ctx.fillStyle = "#83959d";

                    canvasRound(
                        ctx,
                        115, 636,
                        282, 99, 9
                    );

                    ctx.fill();

                    canvasText(
                        ctx,
                        "Z z z",
                        401, 398,
                        39, "#70828a"
                    );

                    /*
                     * 금지 표시.
                     */
                    ctx.strokeStyle = "#c74e47";
                    ctx.lineWidth = 24;

                    ctx.beginPath();
                    ctx.arc(
                        256, 564,
                        191, 0, TAU
                    );
                    ctx.stroke();

                    ctx.beginPath();
                    ctx.moveTo(122, 430);
                    ctx.lineTo(390, 698);
                    ctx.stroke();

                    canvasText(
                        ctx,
                        "부장님이 보고 있다!",
                        256, 854,
                        40, ink
                    );

                    canvasText(
                        ctx,
                        "NO SLEEPING AT WORK",
                        256, 932,
                        24, ink
                    );
                }
            },
            { srgb: true }
        );
    }

    function fixedPoster(g, mode) {
        const w = 0.96;
        const h = 1.38;

        const border = 0.018;
        const depth = 0.037;

        const frameColor = mode === "go"
            ? 0x456650
            : 0x8c5147;

        /*
         * 뒷판의 최대 z = 0.014.
         */
        box(
            g,
            w, h, 0.014,
            0, h / 2, 0.007,
            matte(0xb6a68e),
            true
        );

        /*
         * 그림 z = 0.022.
         * 뒷판 전면보다 0.008m 앞으로.
         */

        const picture = plane(
            g,
            w - border * 2,
            h - border * 2,
            0, h / 2, 0.022,
            mat(0xffffff, {
                type: "lambert",
                map: fixedPosterTexture(mode)
            })
        );

        picture.material.polygonOffset = true;
        picture.material.polygonOffsetFactor = -1;
        picture.material.polygonOffsetUnits = -1;

        picture.receiveShadow = false;
        picture.name = "poster_artwork_fixed";

        [-1, 1].forEach(function (s) {
            rb(
                g,
                border, h, depth,
                0.005,
                s * (w - border) / 2,
                h / 2,
                depth / 2,
                wood(frameColor)
            );

            rb(
                g,
                w - border * 2,
                border, depth,
                0.005,
                0,
                s < 0
                    ? border / 2
                    : h - border / 2,
                depth / 2,
                wood(frameColor)
            );
        });
    }

    register("poster_go", function (g) {
        fixedPoster(g, "go");
    });

    register("poster_cat", function (g) {
        fixedPoster(g, "cat");
    });

    /* ========================================================
     * D-FIX-02. JET FIX
     *
     * 개인 전용기 모형 완전 교체.
     *
     * - 실제 유선형 동체
     * - 후퇴익
     * - 윙렛
     * - T자형 꼬리날개
     * - 후방 쌍발 터보팬
     * - 조종석 유리
     * - 객실 창문과 출입문
     * - 항공등 / 금색 도장선
     * - 전시용 원목 받침
     *
     * 최대 바닥 크기 1.00 x 1.00
     * 최고점 약 0.96
     *
     * PART C의 silver 미정의 문제도 이 모델로 해소.
     * ======================================================== */

    register("jet", function (g) {
        const pearl = plastic(0xf1efe6);
        const navy = plastic(0x304d73);
        const gold = metal(0xc8a56b);
        const silver = metal(0xc3cdd4);
        const dark = plastic(0x283b4e);

        /*
         * 전시 받침.
         */

        rb(
            g,
            0.54, 0.065, 0.66,
            0.027,
            0, 0.0325, 0,
            wood(0x634b3c),
            true,
            2
        );

        rb(
            g,
            0.49, 0.015, 0.61,
            0.005,
            0, 0.0725, 0,
            gold
        );

        rb(
            g,
            0.465, 0.008, 0.585,
            0.003,
            0, 0.084, 0,
            wood(0x8f7050)
        );

        tube(
            g,
            [
                [0, 0.085, -0.11],
                [0, 0.24, -0.13],
                [0, 0.43, -0.04],
                [0, 0.535, 0.055]
            ],
            0.032,
            silver,
            12, 8,
            false, true
        );

        rb(
            g,
            0.14, 0.025, 0.19,
            0.008,
            0, 0.535, 0.055,
            silver
        );

        const aircraft = group(
            g, 0, 0.64, 0
        );

        /*
         * 동체: -Z 꼬리에서 +Z 기수 방향.
         */

        const fuselage = lathe(
            aircraft,
            [
                [0.000, 0.000],
                [0.020, 0.020],
                [0.044, 0.070],
                [0.073, 0.140],
                [0.096, 0.230],
                [0.102, 0.370],
                [0.102, 0.640],
                [0.093, 0.745],
                [0.074, 0.825],
                [0.045, 0.890],
                [0.018, 0.930],
                [0.000, 0.950]
            ],
            0, 0, -0.475,
            pearl,
            24, true
        );

        fuselage.rotation.x = PI / 2;

        /*
         * 동체 하부의 네이비 도장.
         */
        const belly = ball(
            aircraft,
            0.089, 0.041, 0.335,
            0, -0.068, 0.020,
            navy,
            16
        );

        belly.name = "painted_belly";

        [-1, 1].forEach(function (s) {
            /*
             * 후퇴익.
             */

            horizontalPolygon(
                aircraft,
                "jet_fix_main_wing_" + s,
                [
                    [s * 0.068, 0.18],
                    [s * 0.170, 0.09],
                    [s * 0.465, -0.145],
                    [s * 0.465, -0.218],
                    [s * 0.120, -0.115],
                    [s * 0.068, -0.105]
                ],
                0.021,
                0, -0.040, 0,
                pearl,
                0.004,
                true
            );

            /*
             * 주익 후방 플랩.
             */
            horizontalPolygon(
                aircraft,
                "jet_fix_flap_" + s,
                [
                    [s * 0.143, -0.082],
                    [s * 0.400, -0.163],
                    [s * 0.400, -0.179],
                    [s * 0.143, -0.103]
                ],
                0.002,
                0, -0.015, 0,
                navy,
                0
            );

            /*
             * 윙렛.
             */
            const winglet = polygon(
                aircraft,
                "jet_fix_winglet_" + s,
                [
                    [-0.045, 0],
                    [0.038, 0],
                    [0.014, 0.090],
                    [-0.027, 0.071]
                ],
                0.014,
                s * 0.452,
                -0.029,
                -0.175,
                navy,
                0.003
            );

            winglet.rotation.y = PI / 2;
            winglet.rotation.z = s * 0.20;

            ball(
                aircraft,
                0.011, 0.011, 0.014,
                s * 0.465,
                -0.015,
                -0.165,
                glow(
                    s < 0
                        ? 0xe95855
                        : 0x65e7a0,
                    0.8
                ),
                6
            );

            /*
             * 엔진 연결부.
             */
            rb(
                aircraft,
                0.075, 0.032, 0.094,
                0.010,
                s * 0.096,
                0.025, -0.245,
                pearl
            );

            const engine = group(
                aircraft,
                s * 0.145,
                0.026, -0.259
            );

            /*
             * 터보팬 나셀.
             */

            const nacelle = lathe(
                engine,
                [
                    [0.028, 0.000],
                    [0.045, 0.012],
                    [0.059, 0.045],
                    [0.062, 0.120],
                    [0.058, 0.190],
                    [0.050, 0.210],
                    [0.043, 0.212],
                    [0.043, 0.194]
                ],
                0, 0, -0.110,
                pearl,
                20
            );

            nacelle.rotation.x = PI / 2;

            torus(
                engine,
                0.046, 0.006,
                0, 0, 0.103,
                silver,
                5, 20
            );

            disk(
                engine,
                0.042, 0.005,
                0, 0, 0.084,
                C.dark,
                16
            );

            for (let i = 0; i < 9; i++) {
                const a = i * TAU / 9;

                const blade = box(
                    engine,
                    0.009, 0.033, 0.003,
                    Math.sin(a) * 0.021,
                    Math.cos(a) * 0.021,
                    0.089,
                    metal(0x8999a5)
                );

                blade.rotation.z = -a - 0.4;
            }

            ball(
                engine,
                0.013, 0.013, 0.015,
                0, 0, 0.101,
                silver,
                8
            );

            disk(
                engine,
                0.031, 0.008,
                0, 0, -0.110,
                C.dark,
                12
            );

            /*
             * 객실 창문.
             */

            for (let i = 0; i < 6; i++) {
                rb(
                    aircraft,
                    0.008, 0.031, 0.033,
                    0.003,
                    s * 0.098,
                    0.026,
                    -0.155 + i * 0.062,
                    dark
                );
            }

            /*
             * 금색 측면 도장선.
             */

            box(
                aircraft,
                0.006, 0.010, 0.48,
                s * 0.100,
                -0.022, 0.015,
                gold
            );

            box(
                aircraft,
                0.005, 0.017, 0.45,
                s * 0.096,
                -0.039, 0.020,
                navy
            );

            /*
             * 조종석 측면 유리.
             */

            const cockpitSide = rb(
                aircraft,
                0.014, 0.042, 0.098,
                0.006,
                s * 0.069,
                0.055, 0.287,
                dark
            );

            cockpitSide.rotation.y = s * 0.23;
            cockpitSide.rotation.x = 0.17;
        });

        /*
         * 전면 조종석 유리.
         */

        const windshield = ball(
            aircraft,
            0.073, 0.036, 0.086,
            0, 0.055, 0.318,
            plastic(0x446780),
            12
        );

        windshield.rotation.x = 0.26;

        box(
            aircraft,
            0.008, 0.012, 0.117,
            0, 0.088, 0.307,
            pearl
        ).rotation.x = 0.24;

        /*
         * 객실 출입문.
         */

        rb(
            aircraft,
            0.006, 0.104, 0.063,
            0.0025,
            -0.101, -0.003, 0.215,
            plastic(0xc5c8c3)
        );

        rb(
            aircraft,
            0.006, 0.092, 0.053,
            0.0025,
            -0.105, -0.003, 0.215,
            pearl
        );

        box(
            aircraft,
            0.004, 0.011, 0.023,
            -0.109, -0.011, 0.226,
            silver
        );

        /*
         * 수직 꼬리날개.
         */
        const fin = polygon(
            aircraft,
            "jet_fix_vertical_fin",
            [
                [-0.455, 0.018],
                [-0.425, 0.285],
                [-0.347, 0.285],
                [-0.190, 0.040]
            ],
            0.022,
            0.011, 0, 0,
            navy,
            0.005,
            true
        );

        fin.rotation.y = -PI / 2;

        /*
         * T자형 수평 꼬리날개.
         */
        [-1, 1].forEach(function (s) {
            horizontalPolygon(
                aircraft,
                "jet_fix_tailplane_" + s,
                [
                    [0, -0.315],
                    [s * 0.205, -0.390],
                    [s * 0.205, -0.443],
                    [0, -0.418]
                ],
                0.014,
                0, 0.276, 0,
                pearl,
                0.003
            );

            horizontalPolygon(
                aircraft,
                "jet_fix_tail_stripe_" + s,
                [
                    [s * 0.160, -0.374],
                    [s * 0.180, -0.382],
                    [s * 0.180, -0.437],
                    [s * 0.160, -0.433]
                ],
                0.002,
                0, 0.294, 0,
                gold,
                0
            );
        });

        /*
         * 전시 명판.
         */

        rb(
            g,
            0.30, 0.042, 0.006,
            0.002,
            0, 0.037, 0.333,
            gold
        );

        label(
            g,
            "jet_fix_nameplate",
            ["WOLLOO AIR", "EXECUTIVE JET"],
            0.285, 0.039,
            0, 0.037, 0.337,
            {
                fg: "#514331",
                size: 29
            }
        );
    });

    /* ========================================================
     * D-01. RIDE2 ENGINE
     * ======================================================== */

    const RIDES = Object.create(null);

    function registerRide(id, pose, seatHeight, builder) {
        RIDES[id] = {
            pose: pose,
            seat: seatHeight,
            builder: builder
        };
    }

    function makeRide(id) {
        if (
            typeof id !== "string" ||
            !Object.prototype.hasOwnProperty.call(
                RIDES, id
            )
        ) {
            return null;
        }

        const def = RIDES[id];

        const g = new T.Group();

        g.name = id;

        g.userData.anim = [];

        /*
         * 게임에서 사용하지 않아도 무방한 보조 메타데이터.
         */
        g.userData.pose = def.pose;
        g.userData.seat = def.seat;
        g.userData.seatHeight = def.seat;

        def.builder(g);

        return g;
    }

    window.RIDE2 = {
        make: makeRide
    };

    /*
     * 모든 움직이는 객체의 플래그 등록.
     */

    function animated(root, object, flag, value) {
        object.userData[flag] =
            value === undefined
                ? 1
                : value;

        if (
            root.userData.anim.indexOf(object) === -1
        ) {
            root.userData.anim.push(object);
        }

        return object;
    }

    function pivot(
        root, parent,
        x, y, z,
        flag, value
    ) {
        const p = group(
            parent, x, y, z
        );

        if (flag) {
            animated(
                root, p,
                flag, value
            );
        }

        return p;
    }

    /* --------------------------------------------------------
     * 공통 바퀴.
     *
     * 피벗의 local X축 = 바퀴 회전축.
     * 반드시 그룹에 wheel 플래그 적용.
     * -------------------------------------------------------- */

    function wheel(
        root, parent,
        x, y, z,
        radius, width,
        opt
    ) {
        opt = opt || {};

        const w = pivot(
            root,
            parent,
            x, y, z,
            "wheel",
            radius
        );

        const seg = opt.seg || 16;

        const tireColor =
            opt.tireColor === undefined
                ? 0x282c31
                : opt.tireColor;

        const rimColor =
            opt.rimColor === undefined
                ? 0xb5c0c7
                : opt.rimColor;

        const hollow = !!opt.spokes;

        if (hollow) {
            const tire = torus(
                w,
                radius - width * 0.43,
                width * 0.43,
                0, 0, 0,
                matte(tireColor),
                6, seg
            );

            tire.rotation.y = PI / 2;
            tire.castShadow = true;

            const rim = torus(
                w,
                radius - width * 0.76,
                width * 0.14,
                0, 0, 0,
                metal(rimColor),
                4, seg
            );

            rim.rotation.y = PI / 2;

            for (let i = 0; i < opt.spokes; i++) {
                const a =
                    i * TAU / opt.spokes;

                rod(
                    w,
                    [0, 0, 0],
                    [
                        0,
                        Math.cos(a) *
                            (radius - width * 0.72),
                        Math.sin(a) *
                            (radius - width * 0.72)
                    ],
                    Math.max(
                        0.004,
                        width * 0.055
                    ),
                    metal(rimColor),
                    4
                );
            }
        } else {
            const tire = diskX(
                w,
                radius, width,
                0, 0, 0,
                matte(tireColor),
                seg
            );

            tire.castShadow = true;

            [-1, 1].forEach(function (s) {
                diskX(
                    w,
                    radius * 0.72,
                    width * 0.12,
                    s * width * 0.49,
                    0, 0,
                    metal(rimColor),
                    Math.max(8, seg - 4)
                );

                diskX(
                    w,
                    radius * 0.49,
                    width * 0.13,
                    s * width * 0.57,
                    0, 0,
                    plastic(0x48505b),
                    10
                );

                for (let i = 0; i < 5; i++) {
                    const a = i * TAU / 5;

                    const spoke = box(
                        w,
                        width * 0.08,
                        radius * 0.50,
                        radius * 0.12,
                        s * width * 0.65,
                        Math.cos(a) * radius * 0.23,
                        Math.sin(a) * radius * 0.23,
                        metal(rimColor)
                    );

                    spoke.rotation.x = a;
                }
            });
        }

        diskX(
            w,
            radius * 0.18,
            width * 1.16,
            0, 0, 0,
            metal(C.silver),
            10
        );

        return w;
    }

    /* --------------------------------------------------------
     * 공통 안장.
     *
     * topY는 방석 윗면에 정확하게 맞춤.
     * -------------------------------------------------------- */

    function saddle(
        g, topY,
        x, z,
        w, d,
        color
    ) {
        const h = 0.075;

        rb(
            g,
            w, h, d,
            0.032,
            x, topY - h / 2, z,
            leather(color),
            true,
            2
        );

        rb(
            g,
            w * 0.42,
            h * 0.66,
            d * 0.46,
            0.021,
            x,
            topY - h * 0.38,
            z + d * 0.55,
            leather(color)
        );
    }

    function seatPad(
        g,
        topY, w, d,
        x, z, color,
        height
    ) {
        height = height || 0.09;

        return rb(
            g,
            w, height, d,
            Math.min(0.055, height * 0.45),
            x, topY - height / 2, z,
            leather(color),
            true,
            2
        );
    }

    function star(
        g, key,
        r, thickness,
        x, y, z,
        material
    ) {
        const points = [];

        for (let i = 0; i < 10; i++) {
            const a =
                PI / 2 + i * TAU / 10;

            const rr =
                i % 2 === 0
                    ? r
                    : r * 0.45;

            points.push([
                Math.cos(a) * rr,
                Math.sin(a) * rr
            ]);
        }

        return polygon(
            g, key,
            points,
            thickness,
            x, y, z,
            material,
            thickness * 0.15
        );
    }

    function eye(g, x, y, z, size) {
        ball(
            g,
            size,
            size * 1.16,
            size * 0.56,
            x, y, z,
            plastic(0x322a28),
            8
        );

        ball(
            g,
            size * 0.29,
            size * 0.29,
            size * 0.13,
            x - size * 0.22,
            y + size * 0.32,
            z + size * 0.51,
            C.white,
            6
        );
    }

    /* ========================================================
     * D-02. 생활형 탈것
     * ======================================================== */

    /* --------------------------------------------------------
     * rd_robovac — 로봇청소기
     *
     * stand
     * 발판 윗면 = 0.14
     * -------------------------------------------------------- */

    registerRide(
        "rd_robovac", "stand", 0.14,
        function (g) {
            const shell = plastic(0xf0eee7);
            const dark = plastic(0x303a43);

            lathe(
                g,
                [
                    [0, 0.025],
                    [0.47, 0.025],
                    [0.52, 0.047],
                    [0.54, 0.075],
                    [0.54, 0.105],
                    [0.51, 0.130],
                    [0.47, 0.140],
                    [0, 0.140]
                ],
                0, 0, 0,
                shell,
                32, true
            );

            lathe(
                g,
                [
                    [0.522, 0.048],
                    [0.546, 0.056],
                    [0.546, 0.097],
                    [0.532, 0.105]
                ],
                0, 0, 0,
                dark,
                32
            );

            [-1, 1].forEach(function (s) {
                wheel(
                    g, g,
                    s * 0.28,
                    0.046, -0.08,
                    0.046, 0.075,
                    { seg: 12 }
                );
            });

            /*
             * 평평한 탑승면.
             */

            const topRing = torus(
                g,
                0.395, 0.004,
                0, 0.137, 0,
                metal(0xa5b1b9),
                4, 32
            );

            topRing.rotation.x = -PI / 2;

            [-0.155, 0.155].forEach(function (x) {
                rb(
                    g,
                    0.22, 0.008, 0.30,
                    0.003,
                    x, 0.136, 0.025,
                    matte(0x939e9d)
                );

                for (let i = 0; i < 5; i++) {
                    box(
                        g,
                        0.17, 0.002, 0.012,
                        x, 0.139,
                        -0.075 + i * 0.046,
                        matte(0x677471)
                    );
                }
            });

            /*
             * 전면 센서.
             */

            rb(
                g,
                0.26, 0.045, 0.046,
                0.015,
                0, 0.083, 0.522,
                dark
            );

            [-0.07, 0.07].forEach(function (x) {
                disk(
                    g,
                    0.012, 0.005,
                    x, 0.083, 0.548,
                    glow(0x8bdce8, 0.6),
                    8
                );
            });

            /*
             * 회전 브러시.
             */

            [-1, 1].forEach(function (s) {
                const brush = pivot(
                    g, g,
                    s * 0.36, 0.021, 0.26,
                    "spin",
                    s
                );

                cyl(
                    brush,
                    0.026, 0.026, 0.018,
                    0, 0, 0,
                    C.gray, 10
                );

                for (let i = 0; i < 3; i++) {
                    const a = i * TAU / 3;

                    rod(
                        brush,
                        [0, 0, 0],
                        [
                            Math.sin(a) * 0.14,
                            0,
                            Math.cos(a) * 0.14
                        ],
                        0.008,
                        C.rubber,
                        5
                    );
                }
            });

            disk(
                g,
                0.018, 0.004,
                0, 0.083, -0.542,
                glow(0x78e4b1, 0.6),
                10
            );
        }
    );

    /* --------------------------------------------------------
     * rd_chair — 바퀴 달린 사무실 의자
     *
     * sit
     * 방석 윗면 = 0.50
     * -------------------------------------------------------- */

    registerRide(
        "rd_chair", "sit", 0.50,
        function (g) {
            const base = metal(0x505963);
            const blue = fabric(0x527895);
            const dark = plastic(0x303944);

            for (let i = 0; i < 5; i++) {
                const caster = group(g);

                caster.rotation.y = i * TAU / 5;

                beam(
                    caster,
                    [0, 0.15, 0.03],
                    [0, 0.10, 0.39],
                    0.063, 0.065,
                    base,
                    0.014
                );

                wheel(
                    g, caster,
                    0, 0.065, 0.39,
                    0.065, 0.065,
                    { seg: 12 }
                );
            }

            cyl(
                g,
                0.085, 0.10, 0.22,
                0, 0.22, 0,
                dark,
                12, true
            );

            cyl(
                g,
                0.045, 0.045, 0.17,
                0, 0.365, 0,
                metal(C.chrome),
                12
            );

            rb(
                g,
                0.78, 0.075, 0.67,
                0.030,
                0, 0.407, 0,
                dark,
                true
            );

            seatPad(
                g,
                0.50,
                0.76, 0.65,
                0, 0.03,
                0x527895,
                0.10
            );

            beam(
                g,
                [0, 0.39, -0.24],
                [0, 0.82, -0.35],
                0.15, 0.08,
                dark,
                0.015,
                true
            );

            rb(
                g,
                0.76, 0.63, 0.13,
                0.058,
                0, 0.88, -0.35,
                dark,
                true,
                2
            );

            rb(
                g,
                0.69, 0.55, 0.12,
                0.053,
                0, 0.88, -0.265,
                blue,
                true,
                2
            );

            [-1, 1].forEach(function (s) {
                beam(
                    g,
                    [s * 0.35, 0.43, 0.04],
                    [s * 0.46, 0.70, 0.04],
                    0.047, 0.055,
                    dark,
                    0.012
                );

                rb(
                    g,
                    0.12, 0.065, 0.40,
                    0.029,
                    s * 0.46,
                    0.73, 0.02,
                    dark
                );
            });

            rod(
                g,
                [0.16, 0.38, 0],
                [0.43, 0.36, 0],
                0.014,
                metal(C.silver),
                6
            );

            rb(
                g,
                0.10, 0.04, 0.06,
                0.010,
                0.44, 0.36, 0,
                dark
            );
        }
    );

    /* --------------------------------------------------------
     * rd_skate — 스케이트보드
     *
     * stand
     * 발판 윗면 = 0.14
     * -------------------------------------------------------- */

    registerRide(
        "rd_skate", "stand", 0.14,
        function (g) {
            const deck = rb(
                g,
                0.65, 0.045, 1.50,
                0.020,
                0, 0.1175, 0,
                wood(0xc9a36e),
                true,
                2
            );

            deck.name = "skate_deck";

            rb(
                g,
                0.615, 0.009, 1.45,
                0.004,
                0, 0.1355, 0,
                matte(0x33373d)
            );

            const deckArt = texture(
                "ride_skate_deck_art",
                128, 512,
                function (ctx, w, h) {
                    ctx.fillStyle = "#33373d";
                    ctx.fillRect(0, 0, w, h);

                    ctx.fillStyle = "#d6b878";

                    ctx.beginPath();
                    ctx.moveTo(0, 180);
                    ctx.lineTo(128, 125);
                    ctx.lineTo(128, 160);
                    ctx.lineTo(0, 215);
                    ctx.closePath();
                    ctx.fill();

                    ctx.fillStyle = "#7b9e91";

                    ctx.beginPath();
                    ctx.moveTo(0, 240);
                    ctx.lineTo(128, 185);
                    ctx.lineTo(128, 245);
                    ctx.lineTo(0, 300);
                    ctx.closePath();
                    ctx.fill();

                    ctx.save();
                    ctx.translate(64, 375);
                    ctx.rotate(-PI / 2);

                    canvasText(
                        ctx,
                        "WOLLOO",
                        0, 0,
                        34, "#ddd8cb"
                    );

                    ctx.restore();

                    const rnd = seeded(845);

                    for (let i = 0; i < 1500; i++) {
                        ctx.fillStyle =
                            "rgba(255,255,255,0.035)";

                        ctx.fillRect(
                            rnd() * w,
                            rnd() * h,
                            1, 1
                        );
                    }
                },
                { srgb: true }
            );

            flat(
                g,
                0.57, 1.35,
                0, 0.1405, 0,
                mat(0xffffff, {
                    map: deckArt,
                    shininess: 1
                })
            );

            [-0.49, 0.49].forEach(function (z) {
                rb(
                    g,
                    0.32, 0.038, 0.115,
                    0.010,
                    0, 0.085, z,
                    metal(C.silver)
                );

                diskX(
                    g,
                    0.017, 0.66,
                    0, 0.057, z,
                    metal(C.gray),
                    8
                );

                [-1, 1].forEach(function (s) {
                    wheel(
                        g, g,
                        s * 0.30,
                        0.057, z,
                        0.057, 0.09,
                        {
                            tireColor: 0xe7d8b9,
                            rimColor: 0x9eaeb4,
                            seg: 12
                        }
                    );
                });

                [-0.10, 0.10].forEach(function (x) {
                    cyl(
                        g,
                        0.010, 0.010, 0.002,
                        x, 0.139, z,
                        metal(C.gray),
                        6
                    );
                });
            });
        }
    );

    /* --------------------------------------------------------
     * rd_scooter — 전동 킥보드
     *
     * stand
     * 발판 윗면 = 0.16
     * 손잡이 높이 = 1.30
     * -------------------------------------------------------- */

    registerRide(
        "rd_scooter", "stand", 0.16,
        function (g) {
            const frame = metal(0x677780);
            const dark = plastic(0x2b343c);
            const green = plastic(0x709d87);

            rb(
                g,
                0.56, 0.09, 1.14,
                0.039,
                0, 0.115, -0.08,
                dark,
                true,
                2
            );

            rb(
                g,
                0.50, 0.009, 0.97,
                0.004,
                0, 0.1555, -0.08,
                matte(0x505d60)
            );

            for (let i = 0; i < 7; i++) {
                box(
                    g,
                    0.41, 0.002, 0.018,
                    0, 0.159,
                    -0.47 + i * 0.13,
                    C.rubber
                );
            }

            [-1, 1].forEach(function (s) {
                box(
                    g,
                    0.012, 0.027, 0.88,
                    s * 0.278,
                    0.114, -0.08,
                    green
                );
            });

            wheel(
                g, g,
                0, 0.15, -0.72,
                0.15, 0.115,
                { seg: 18 }
            );

            wheel(
                g, g,
                0, 0.17, 0.73,
                0.17, 0.115,
                { seg: 18 }
            );

            [-1, 1].forEach(function (s) {
                rod(
                    g,
                    [s * 0.083, 0.17, 0.73],
                    [s * 0.083, 0.36, 0.65],
                    0.025,
                    frame,
                    8
                );
            });

            beam(
                g,
                [0, 0.13, 0.41],
                [0, 0.36, 0.65],
                0.09, 0.12,
                frame,
                0.025,
                true
            );

            rod(
                g,
                [0, 0.36, 0.65],
                [0, 1.27, 0.59],
                0.041,
                frame,
                12,
                true
            );

            rb(
                g,
                0.12, 0.14, 0.11,
                0.021,
                0, 0.51, 0.64,
                green
            );

            /*
             * T자형 핸들.
             */

            rod(
                g,
                [-0.43, 1.27, 0.59],
                [0.43, 1.27, 0.59],
                0.025,
                frame,
                10
            );

            [-1, 1].forEach(function (s) {
                diskX(
                    g,
                    0.037, 0.20,
                    s * 0.35,
                    1.27, 0.59,
                    C.rubber,
                    12
                );
            });

            rb(
                g,
                0.14, 0.07, 0.13,
                0.018,
                0, 1.265, 0.59,
                dark
            );

            flat(
                g,
                0.108, 0.095,
                0, 1.301, 0.59,
                mat(0xffffff, {
                    map: labelTexture(
                        "scooter_speed",
                        ["00", "km/h"],
                        {
                            fg: "#8be3c5",
                            bg: "#243d39",
                            size: 44
                        }
                    )
                })
            );

            rb(
                g,
                0.14, 0.075, 0.075,
                0.022,
                0, 0.99, 0.655,
                dark
            );

            rb(
                g,
                0.113, 0.050, 0.012,
                0.005,
                0, 0.99, 0.695,
                glow(0xe5f5ff, 0.8)
            );

            /*
             * 후륜 흙받이.
             */

            tube(
                g,
                [
                    [0, 0.16, -0.53],
                    [0, 0.28, -0.61],
                    [0, 0.32, -0.72],
                    [0, 0.25, -0.85]
                ],
                0.055,
                dark,
                12, 6
            );

            rb(
                g,
                0.095, 0.032, 0.014,
                0.007,
                0, 0.24, -0.899,
                glow(0xe85556, 0.8)
            );

            tube(
                g,
                [
                    [0.17, 1.25, 0.61],
                    [0.12, 1.05, 0.69],
                    [0.04, 0.78, 0.66],
                    [0.04, 0.43, 0.67]
                ],
                0.008,
                C.rubber,
                10, 4
            );
        }
    );

    /* ========================================================
     * D-03. 일반 탈것
     * ======================================================== */

    /* --------------------------------------------------------
     * rd_turtle — 느긋한 거북이
     *
     * strad
     * 등껍질 윗면 = 0.50
     * -------------------------------------------------------- */

    registerRide(
        "rd_turtle", "strad", 0.50,
        function (g) {
            const green = matte(0x86aa65);
            const shell = plastic(0x547748);

            ball(
                g,
                0.48, 0.15, 0.57,
                0, 0.22, -0.03,
                matte(0xd5bd86),
                12, true
            );

            ball(
                g,
                0.51, 0.30, 0.61,
                0, 0.20, -0.03,
                shell,
                16, true
            );

            const rim = torus(
                g,
                0.465, 0.047,
                0, 0.22, -0.03,
                matte(0x77934f),
                5, 24
            );

            rim.rotation.x = -PI / 2;
            rim.scale.y = 1.16;

            /*
             * 등껍질 무늬.
             */

            const shellTex = texture(
                "ride_turtle_shell",
                256, 256,
                function (ctx, w, h) {
                    ctx.fillStyle = "#5f8050";
                    ctx.fillRect(0, 0, w, h);

                    for (let row = -1; row < 5; row++) {
                        for (let col = -1; col < 5; col++) {
                            const x =
                                col * 69 +
                                (row % 2) * 34.5;

                            const y = row * 58;

                            ctx.beginPath();

                            for (let j = 0; j < 6; j++) {
                                const a =
                                    PI / 6 + j * TAU / 6;

                                const xx =
                                    x + Math.cos(a) * 37;

                                const yy =
                                    y + Math.sin(a) * 37;

                                if (j === 0) {
                                    ctx.moveTo(xx, yy);
                                } else {
                                    ctx.lineTo(xx, yy);
                                }
                            }

                            ctx.closePath();

                            ctx.fillStyle =
                                (row + col) % 2 === 0
                                    ? "#779655"
                                    : "#65864e";

                            ctx.fill();

                            ctx.strokeStyle = "#3f6240";
                            ctx.lineWidth = 5;
                            ctx.stroke();

                            ctx.strokeStyle =
                                "rgba(225,235,170,0.24)";

                            ctx.lineWidth = 1;
                            ctx.stroke();
                        }
                    }
                },
                { srgb: true }
            );

            /*
             * 등껍질 윗부분 전용 곡면.
             */
            const shellGeo = cachedGeo(
                "ride_turtle_shell_top",
                function () {
                    return new T.SphereGeometry(
                        1, 20, 10,
                        0, TAU,
                        0, PI / 2
                    );
                }
            );

            const upper = mesh(
                g,
                shellGeo,
                mat(0xffffff, {
                    map: shellTex,
                    shininess: 18
                }),
                0, 0.20, -0.03,
                true
            );

            upper.scale.set(
                0.512, 0.30, 0.612
            );

            /*
             * 목과 머리.
             */

            oval(
                g,
                0.17, 0.17, 0.25,
                0, 0.26, 0.53,
                green,
                0.1, 0, 10
            );

            const head = group(
                g,
                0, 0.36, 0.72
            );

            ball(
                head,
                0.22, 0.18, 0.22,
                0, 0, 0,
                green,
                12, true
            );

            ball(
                head,
                0.17, 0.08, 0.17,
                0, -0.09, 0.05,
                matte(0xd6c18d),
                10
            );

            [-1, 1].forEach(function (s) {
                eye(
                    head,
                    s * 0.115,
                    0.035, 0.176,
                    0.034
                );

                ball(
                    head,
                    0.025, 0.013, 0.008,
                    s * 0.14,
                    -0.045, 0.166,
                    matte(0xcda383),
                    6
                );
            });

            tube(
                head,
                [
                    [-0.069, -0.048, 0.19],
                    [0, -0.059, 0.21],
                    [0.069, -0.048, 0.19]
                ],
                0.004,
                matte(0x596849),
                7, 4
            );

            /*
             * 네 발.
             */

            [-1, 1].forEach(function (s) {
                [-1, 1].forEach(function (t) {
                    const leg = pivot(
                        g, g,
                        s * 0.35,
                        0.20,
                        t * 0.35,
                        "leg",
                        s === t ? 0 : PI
                    );

                    oval(
                        leg,
                        0.145, 0.090, 0.19,
                        s * 0.065,
                        -0.11,
                        t * 0.035,
                        green,
                        t * 0.10,
                        s * 0.25,
                        10
                    );

                    for (let i = 0; i < 3; i++) {
                        ball(
                            leg,
                            0.022, 0.020, 0.035,
                            s * 0.055 +
                                (i - 1) * 0.055,
                            -0.115,
                            0.187,
                            matte(0xd8ccaa),
                            6
                        );
                    }
                });
            });

            const tail = pivot(
                g, g,
                0, 0.16, -0.55,
                "wag", 1
            );

            oval(
                tail,
                0.065, 0.057, 0.16,
                0, 0.025, -0.085,
                green,
                0.30, 0, 8
            );
        }
    );

    /* --------------------------------------------------------
     * rd_cart — 쇼핑 카트
     *
     * sit
     * 카트 내부 방석 윗면 = 0.62
     * -------------------------------------------------------- */

    registerRide(
        "rd_cart", "sit", 0.62,
        function (g) {
            const frame = metal(0xa4b1ba);
            const accent = plastic(0x658db9);

            const w = 1.06;
            const d = 1.35;

            [-1, 1].forEach(function (s) {
                [-0.51, 0.51].forEach(function (z) {
                    rod(
                        g,
                        [s * 0.42, 0.11, z],
                        [s * 0.42, 0.30, z],
                        0.028,
                        frame,
                        8
                    );

                    wheel(
                        g, g,
                        s * 0.42,
                        0.11, z,
                        0.11, 0.075,
                        { seg: 12 }
                    );
                });

                rod(
                    g,
                    [s * 0.42, 0.24, -0.55],
                    [s * 0.42, 0.24, 0.55],
                    0.023,
                    frame,
                    8
                );

                beam(
                    g,
                    [s * 0.40, 0.27, -0.48],
                    [s * 0.46, 0.51, 0.45],
                    0.043, 0.043,
                    frame,
                    0.008
                );
            });

            [-0.48, 0.48].forEach(function (z) {
                rod(
                    g,
                    [-0.42, 0.24, z],
                    [0.42, 0.24, z],
                    0.023,
                    frame,
                    8
                );
            });

            /*
             * 바구니 바닥.
             */

            rb(
                g,
                w - 0.10,
                0.065,
                d - 0.10,
                0.018,
                0, 0.505, 0,
                plastic(0x959fa6),
                true
            );

            /*
             * 탑승자를 위한 내부 방석.
             */

            seatPad(
                g,
                0.62,
                0.85, 0.68,
                0, -0.13,
                0x557c9f,
                0.09
            );

            /*
             * 철망을 실제로 투과 가능한
             * CanvasTexture 알파 패널로 구현.
             */

            const gridTex = texture(
                "ride_cart_wire_mesh",
                128, 128,
                function (ctx, ww, hh) {
                    ctx.clearRect(0, 0, ww, hh);

                    ctx.strokeStyle = "#c0cbd2";
                    ctx.lineWidth = 4;

                    for (let x = 2; x < ww; x += 16) {
                        ctx.beginPath();
                        ctx.moveTo(x, 0);
                        ctx.lineTo(x, hh);
                        ctx.stroke();
                    }

                    for (let y = 2; y < hh; y += 16) {
                        ctx.beginPath();
                        ctx.moveTo(0, y);
                        ctx.lineTo(ww, y);
                        ctx.stroke();
                    }
                }
            );

            const gridMat = mat(0xffffff, {
                map: gridTex,
                side: T.DoubleSide,
                shininess: 65
            });

            [-1, 1].forEach(function (s) {
                const side = plane(
                    g,
                    d, 0.46,
                    s * w / 2,
                    0.76, 0,
                    gridMat
                );

                side.rotation.y = PI / 2;
                side.material.alphaTest = 0.5;
                side.material.needsUpdate = true;

                [-0.675, 0.675].forEach(function (z) {
                    rod(
                        g,
                        [s * 0.48, 0.54, z],
                        [s * 0.53, 0.99, z],
                        0.025,
                        frame,
                        7
                    );
                });

                rod(
                    g,
                    [s * 0.53, 0.99, -0.675],
                    [s * 0.53, 0.99, 0.675],
                    0.023,
                    frame,
                    8
                );

                rod(
                    g,
                    [s * 0.53, 0.99, -0.66],
                    [s * 0.43, 1.20, -0.86],
                    0.026,
                    frame,
                    8
                );
            });

            [-1, 1].forEach(function (s) {
                const front = plane(
                    g,
                    w, 0.46,
                    0, 0.76, s * d / 2,
                    gridMat
                );

                front.rotation.y =
                    s < 0 ? PI : 0;

                front.material.alphaTest = 0.5;
                front.material.needsUpdate = true;

                rod(
                    g,
                    [-w / 2, 0.99, s * d / 2],
                    [w / 2, 0.99, s * d / 2],
                    0.023,
                    frame,
                    8
                );
            });

            rod(
                g,
                [-0.43, 1.20, -0.86],
                [0.43, 1.20, -0.86],
                0.040,
                accent,
                12
            );

            rb(
                g,
                0.39, 0.18, 0.022,
                0.009,
                0, 0.87, 0.689,
                accent
            );

            label(
                g,
                "ride_cart_logo",
                ["WOLLOO", "MARKET"],
                0.35, 0.15,
                0, 0.87, 0.702,
                {
                    fg: "#ffffff",
                    size: 38
                }
            );
        }
    );

    /* --------------------------------------------------------
     * rd_bike — 자전거
     *
     * strad
     * 안장 윗면 = 0.72
     * -------------------------------------------------------- */

    registerRide(
        "rd_bike", "strad", 0.72,
        function (g) {
            const frame = plastic(0x6b9b85);
            const metalMat = metal(C.silver);
            const dark = matte(C.rubber);

            const rear = [0, 0.30, -0.77];
            const front = [0, 0.30, 0.84];
            const crankCenter = [0, 0.31, -0.08];

            wheel(
                g, g,
                rear[0], rear[1], rear[2],
                0.30, 0.075,
                {
                    spokes: 12,
                    seg: 24
                }
            );

            wheel(
                g, g,
                front[0], front[1], front[2],
                0.30, 0.075,
                {
                    spokes: 12,
                    seg: 24
                }
            );

            const seatJoint = [0, 0.61, -0.30];
            const headJoint = [0, 0.75, 0.60];

            [
                [crankCenter, seatJoint],
                [seatJoint, headJoint],
                [headJoint, crankCenter],
                [rear, seatJoint],
                [rear, crankCenter]
            ].forEach(function (p, i) {
                rod(
                    g, p[0], p[1],
                    i === 2 ? 0.046 : 0.032,
                    frame, 10, true
                );
            });

            /*
             * 前輪フォーク / 앞바퀴 포크.
             */

            [-1, 1].forEach(function (s) {
                rod(
                    g,
                    [s * 0.061, 0.30, 0.84],
                    [s * 0.055, 0.67, 0.64],
                    0.025,
                    frame,
                    8
                );
            });

            rod(
                g,
                [0, 0.67, 0.64],
                [0, 0.94, 0.56],
                0.027,
                metalMat, 10
            );

            tube(
                g,
                [
                    [-0.42, 0.97, 0.48],
                    [-0.30, 0.96, 0.56],
                    [0, 0.95, 0.56],
                    [0.30, 0.96, 0.56],
                    [0.42, 0.97, 0.48]
                ],
                0.024,
                metalMat,
                14, 6
            );

            [-1, 1].forEach(function (s) {
                rod(
                    g,
                    [s * 0.27, 0.965, 0.55],
                    [s * 0.43, 0.97, 0.48],
                    0.033,
                    dark, 8
                );
            });

            rod(
                g,
                seatJoint,
                [0, 0.67, -0.30],
                0.025,
                metalMat,
                8
            );

            saddle(
                g,
                0.72,
                0, -0.30,
                0.34, 0.30,
                0x35393d
            );

            /*
             * 페달 크랭크.
             */

            const crank = pivot(
                g, g,
                0, 0.31, -0.08,
                "crank", 1
            );

            diskX(
                crank,
                0.12, 0.027,
                0.10, 0, 0,
                metalMat, 18
            );

            diskX(
                crank,
                0.08, 0.030,
                0.12, 0, 0,
                dark, 14
            );

            [-1, 1].forEach(function (s) {
                rod(
                    crank,
                    [s * 0.12, 0, 0],
                    [s * 0.19, s * 0.12, 0],
                    0.017,
                    metalMat,
                    8
                );

                rb(
                    crank,
                    0.15, 0.045, 0.11,
                    0.009,
                    s * 0.22,
                    s * 0.12,
                    0,
                    dark
                );
            });

            diskX(
                g,
                0.072, 0.025,
                0.10, 0.30, -0.77,
                metalMat,
                12
            );

            /*
             * 체인 위아래.
             */
            [0.385, 0.235].forEach(function (y) {
                rod(
                    g,
                    [0.11, y, -0.77],
                    [0.11, y + 0.02, -0.08],
                    0.012,
                    C.rubber, 5
                );
            });

            /*
             * 펜더.
             */

            [-0.77, 0.84].forEach(function (z) {
                const fender = torus(
                    g,
                    0.334, 0.028,
                    0, 0.30, z,
                    frame,
                    5, 18,
                    PI * 0.74
                );

                fender.rotation.y = PI / 2;
                fender.rotation.x = PI * 0.13;

                fender.scale.z = 1.65;
            });

            disk(
                g,
                0.06, 0.055,
                0, 0.78, 0.66,
                metalMat, 12
            );

            disk(
                g,
                0.048, 0.008,
                0, 0.78, 0.694,
                glow(0xffe6ab, 0.6),
                12
            );

            rb(
                g,
                0.095, 0.037, 0.024,
                0.009,
                0, 0.59, -0.45,
                glow(0xd95650, 0.6)
            );
        }
    );

    /* --------------------------------------------------------
     * rd_wheelchair — 휠체어
     *
     * sit
     * 방석 윗면 = 0.52
     * -------------------------------------------------------- */

    registerRide(
        "rd_wheelchair", "sit", 0.52,
        function (g) {
            const frame = metal(0xa0adb8);
            const cloth = fabric(0x486d8d);

            [-1, 1].forEach(function (s) {
                const x = s * 0.52;

                wheel(
                    g, g,
                    x, 0.37, -0.25,
                    0.37, 0.085,
                    {
                        spokes: 12,
                        seg: 24
                    }
                );

                /*
                 * 손으로 밀 수 있는 외측 핸드림.
                 */

                const handrim = torus(
                    g,
                    0.297, 0.016,
                    s * 0.61,
                    0.37, -0.25,
                    frame,
                    5, 24
                );

                handrim.rotation.y = PI / 2;

                wheel(
                    g, g,
                    s * 0.37,
                    0.115, 0.57,
                    0.115, 0.065,
                    { seg: 12 }
                );

                rod(
                    g,
                    [s * 0.37, 0.15, 0.57],
                    [s * 0.40, 0.47, 0.32],
                    0.029,
                    frame, 8
                );

                tube(
                    g,
                    [
                        [s * 0.40, 0.47, 0.35],
                        [s * 0.40, 0.47, -0.34],
                        [s * 0.40, 0.93, -0.36],
                        [s * 0.40, 1.04, -0.49]
                    ],
                    0.027,
                    frame,
                    14, 6
                );

                rod(
                    g,
                    [s * 0.40, 1.04, -0.49],
                    [s * 0.40, 1.04, -0.67],
                    0.035,
                    C.rubber,
                    8
                );

                beam(
                    g,
                    [s * 0.40, 0.48, 0.20],
                    [s * 0.43, 0.72, 0.20],
                    0.036, 0.036,
                    frame,
                    0.009
                );

                rb(
                    g,
                    0.11, 0.055, 0.48,
                    0.021,
                    s * 0.43,
                    0.73, 0,
                    leather(0x343a43)
                );

                rod(
                    g,
                    [s * 0.31, 0.42, 0.33],
                    [s * 0.30, 0.18, 0.72],
                    0.025,
                    frame,
                    8
                );

                rb(
                    g,
                    0.32, 0.05, 0.25,
                    0.013,
                    s * 0.19,
                    0.16, 0.70,
                    plastic(0x343c45)
                );
            });

            seatPad(
                g,
                0.52,
                0.82, 0.66,
                0, 0,
                0x486d8d,
                0.08
            );

            rb(
                g,
                0.79, 0.45, 0.075,
                0.028,
                0, 0.77, -0.33,
                cloth,
                true,
                2
            );

            box(
                g,
                0.70, 0.025, 0.012,
                0, 0.91, -0.376,
                plastic(0x333f49)
            );

            beam(
                g,
                [-0.36, 0.23, 0],
                [0.36, 0.43, 0],
                0.035, 0.035,
                frame,
                0.007
            );

            beam(
                g,
                [0.36, 0.23, 0],
                [-0.36, 0.43, 0],
                0.035, 0.035,
                frame,
                0.007
            );
        }
    );

    /* --------------------------------------------------------
     * rd_duck — 오리배
     *
     * sit
     * 방석 윗면 = 0.48
     * -------------------------------------------------------- */

    registerRide(
        "rd_duck", "sit", 0.48,
        function (g) {
            const yellow = plastic(0xf2cb4c);
            const orange = plastic(0xe58c43);

            /*
             * 아래쪽 선체.
             */

            ball(
                g,
                0.63, 0.24, 0.95,
                0, 0.24, -0.06,
                yellow,
                16, true
            );

            rb(
                g,
                0.83, 0.16, 0.98,
                0.066,
                0, 0.35, -0.16,
                plastic(0xd9ab3d)
            );

            seatPad(
                g,
                0.48,
                0.82, 0.68,
                0, -0.13,
                0xe0ac49,
                0.09
            );

            rb(
                g,
                0.83, 0.38, 0.18,
                0.073,
                0, 0.62, -0.53,
                yellow,
                true
            );

            /*
             * 양쪽 둥근 날개.
             */

            [-1, 1].forEach(function (s) {
                oval(
                    g,
                    0.13, 0.22, 0.56,
                    s * 0.54,
                    0.42, -0.18,
                    plastic(0xe6b642),
                    0, s * 0.13,
                    12
                );

                rb(
                    g,
                    0.17, 0.095, 0.67,
                    0.040,
                    s * 0.50,
                    0.62, -0.17,
                    yellow
                );
            });

            /*
             * 목과 머리.
             */

            oval(
                g,
                0.24, 0.44, 0.28,
                0, 0.59, 0.61,
                yellow,
                -0.12, 0,
                12
            );

            const head = group(
                g,
                0, 1.02, 0.69
            );

            ball(
                head,
                0.31, 0.29, 0.32,
                0, 0, 0,
                yellow,
                14, true
            );

            [-1, 1].forEach(function (s) {
                eye(
                    head,
                    s * 0.15,
                    0.055, 0.256,
                    0.047
                );
            });

            ball(
                head,
                0.20, 0.074, 0.19,
                0, -0.09, 0.32,
                orange,
                12
            );

            ball(
                head,
                0.17, 0.032, 0.16,
                0, -0.139, 0.325,
                plastic(0xd77a36),
                10
            );

            /*
             * 꼬리.
             */

            oval(
                g,
                0.35, 0.20, 0.32,
                0, 0.42, -0.83,
                yellow,
                0.38, 0, 10
            );

            /*
             * 좌우 페달 수차.
             */

            [-1, 1].forEach(function (s) {
                const paddle = pivot(
                    g, g,
                    s * 0.61,
                    0.22, -0.04,
                    "paddle",
                    s > 0 ? PI : 0
                );

                diskX(
                    paddle,
                    0.075, 0.08,
                    0, 0, 0,
                    metal(C.gray),
                    10
                );

                for (let i = 0; i < 4; i++) {
                    const a = i * TAU / 4;

                    const blade = rb(
                        paddle,
                        0.15, 0.12, 0.04,
                        0.012,
                        0,
                        Math.cos(a) * 0.13,
                        Math.sin(a) * 0.13,
                        orange
                    );

                    blade.rotation.x = a;
                }
            });

            /*
             * 장식용 물결.
             * 투명도 애니메이션은 게임 루프에서 처리.
             */

            for (let i = 0; i < 2; i++) {
                const ripple = torus(
                    g,
                    0.70 + i * 0.17,
                    0.014,
                    0, 0.022, -0.1,
                    mat(0x91dce6, {
                        transparent: true,
                        opacity: 0.25 - i * 0.06,
                        depthWrite: false,
                        emissive: 0x3a8499,
                        emissiveIntensity: 0.25
                    }),
                    4, 28
                );

                ripple.rotation.x = -PI / 2;
                ripple.scale.y = 1.35;

                animated(
                    g,
                    ripple,
                    "ripple",
                    i * PI
                );
            }
        }
    );

    /* ========================================================
     * D-04. 동물 탈것
     * ======================================================== */

    /*
     * 네발 동물 공통 다리.
     *
     * 엉덩관절 local X축이 회전축.
     * 종아리는 별도 knee 피벗으로 구성.
     */

    function animalLeg(
        root, parent,
        x, y, z,
        length, width,
        color, footColor,
        phase, opt
    ) {
        opt = opt || {};

        const leg = pivot(
            root, parent,
            x, y, z,
            "leg", phase
        );

        const upperLength = length * 0.51;
        const lowerLength = length * 0.49;

        const upperWidth =
            width *
            (opt.thick ? 1.15 : 1);

        oval(
            leg,
            upperWidth,
            upperLength * 0.65,
            upperWidth,
            0, -upperLength * 0.42, 0,
            color,
            -0.10,
            0, 8
        );

        const knee = pivot(
            root, leg,
            0, -upperLength, 0,
            "knee", phase
        );

        oval(
            knee,
            width * 0.68,
            lowerLength * 0.60,
            width * 0.70,
            0, -lowerLength * 0.44, 0,
            color,
            0.10,
            0, 8
        );

        rb(
            knee,
            width * 1.65,
            length * 0.16,
            width * 2.10,
            Math.min(
                width * 0.33,
                length * 0.06
            ),
            0,
            -lowerLength + length * 0.08,
            width * 0.15,
            footColor
        );

        if (opt.toes) {
            for (let i = 0; i < 2; i++) {
                box(
                    knee,
                    0.004,
                    length * 0.065,
                    0.006,
                    (i - 0.5) * width * 0.53,
                    -lowerLength + length * 0.08,
                    width * 1.20,
                    shade(footColor, 0.75)
                );
            }
        }

        return leg;
    }

    function fourLegs(
        g,
        bodyY,
        halfWidth,
        frontZ,
        rearZ,
        length,
        width,
        color,
        footColor,
        opt
    ) {
        [-1, 1].forEach(function (s) {
            [rearZ, frontZ].forEach(
                function (z, i) {
                    animalLeg(
                        g, g,
                        s * halfWidth,
                        bodyY, z,
                        length, width,
                        color, footColor,
                        (s < 0 ? PI : 0) + i * PI,
                        opt
                    );
                }
            );
        });
    }

    function collarBell(
        g,
        y, z, r,
        color
    ) {
        const collar = torus(
            g,
            r, 0.026,
            0, y, z,
            leather(color),
            5, 20
        );

        collar.rotation.x = -PI / 2;

        ball(
            g,
            0.052, 0.057, 0.045,
            0, y - 0.042,
            z + r * 0.93,
            metal(C.gold),
            10
        );

        box(
            g,
            0.057, 0.006, 0.006,
            0, y - 0.064,
            z + r * 0.93 + 0.042,
            C.dark
        );
    }

    /* --------------------------------------------------------
     * rd_panda — 판다
     *
     * strad
     * 등 윗면 = 0.92
     * -------------------------------------------------------- */

    registerRide(
        "rd_panda", "strad", 0.92,
        function (g) {
            const white = fabric(0xede8db);
            const black = fabric(0x33363d);

            ball(
                g,
                0.49, 0.36, 0.62,
                0, 0.56, -0.09,
                white,
                14, true
            );

            ball(
                g,
                0.48, 0.29, 0.27,
                0, 0.56, 0.28,
                black,
                12, true
            );

            fourLegs(
                g,
                0.44, 0.32,
                0.30, -0.40,
                0.44, 0.15,
                0x34373e,
                0x292d34,
                { thick: true, toes: true }
            );

            const head = group(
                g,
                0, 0.96, 0.55
            );

            ball(
                head,
                0.43, 0.36, 0.37,
                0, 0, 0,
                white,
                14, true
            );

            [-1, 1].forEach(function (s) {
                ball(
                    head,
                    0.15, 0.15, 0.115,
                    s * 0.29,
                    0.27, -0.03,
                    black,
                    10
                );

                oval(
                    head,
                    0.135, 0.16, 0.050,
                    s * 0.17,
                    0.02, 0.302,
                    black,
                    0,
                    -s * 0.29,
                    10
                );

                eye(
                    head,
                    s * 0.16,
                    0.045, 0.35,
                    0.040
                );
            });

            ball(
                head,
                0.17, 0.105, 0.12,
                0, -0.10, 0.30,
                white,
                10
            );

            ball(
                head,
                0.070, 0.049, 0.038,
                0, -0.047, 0.401,
                plastic(0x29272a),
                10
            );

            tube(
                head,
                [
                    [-0.051, -0.13, 0.394],
                    [0, -0.144, 0.410],
                    [0.051, -0.13, 0.394]
                ],
                0.006,
                matte(0x63514a),
                8, 4
            );

            const tail = pivot(
                g, g,
                0, 0.48, -0.66,
                "wag", 1
            );

            ball(
                tail,
                0.125, 0.12, 0.13,
                0, 0, -0.04,
                black,
                10
            );

            /*
             * 장식용 작은 대나무.
             * 탑승 영역을 침범하지 않게 머리 옆에 배치.
             */

            rod(
                head,
                [0.17, -0.19, 0.29],
                [0.36, -0.12, 0.40],
                0.022,
                matte(0x74974f),
                6
            );

            oval(
                head,
                0.038, 0.12, 0.012,
                0.36, -0.045, 0.40,
                matte(0x648b4c),
                0, -0.55, 7
            );
        }
    );

    /* --------------------------------------------------------
     * 말 계열 공통 모델.
     *
     * rd_horse / rd_unicorn
     * strad
     * 안장 윗면 = 1.18
     * -------------------------------------------------------- */

    function horseModel(g, unicorn) {
        const furColor = unicorn
            ? 0xf2eee5
            : 0xa8754e;

        const maneColor = unicorn
            ? 0x9c91c8
            : 0x614735;

        const hoofColor = unicorn
            ? 0x9295ad
            : 0x49413d;

        const fur = matte(furColor);
        const mane = fabric(maneColor);

        ball(
            g,
            0.37, 0.31, 0.69,
            0, 0.81, -0.12,
            fur,
            14, true
        );

        ball(
            g,
            0.35, 0.32, 0.29,
            0, 0.82, -0.53,
            fur,
            12
        );

        fourLegs(
            g,
            0.67, 0.255,
            0.31, -0.51,
            0.67, 0.105,
            furColor,
            hoofColor,
            {}
        );

        /*
         * 목.
         */

        oval(
            g,
            0.225, 0.53, 0.27,
            0, 1.13, 0.40,
            fur,
            -0.32,
            0, 12
        );

        /*
         * 머리는 탑승자의 전방.
         */

        const head = group(
            g,
            0, 1.52, 0.65
        );

        oval(
            head,
            0.28, 0.32, 0.34,
            0, 0, 0,
            fur,
            0.25, 0,
            12
        );

        ball(
            head,
            0.235, 0.17, 0.24,
            0, -0.18, 0.25,
            matte(
                unicorn
                    ? 0xe6dce6
                    : 0xc39c75
            ),
            12
        );

        [-1, 1].forEach(function (s) {
            oval(
                head,
                0.073, 0.17, 0.060,
                s * 0.15,
                0.28, -0.06,
                fur,
                -0.08,
                -s * 0.20,
                8
            );

            oval(
                head,
                0.036, 0.11, 0.020,
                s * 0.15,
                0.29, -0.002,
                matte(
                    unicorn
                        ? 0xd5bbc9
                        : 0xc29677
                ),
                -0.08,
                -s * 0.20,
                7
            );

            eye(
                head,
                s * 0.17,
                0.055, 0.263,
                0.039
            );

            ball(
                head,
                0.028, 0.020, 0.011,
                s * 0.095,
                -0.15, 0.469,
                matte(0x51423f),
                7
            );
        });

        /*
         * 앞머리.
         */

        for (let i = 0; i < 3; i++) {
            oval(
                head,
                0.095, 0.16, 0.07,
                (i - 1) * 0.10,
                0.21, 0.19,
                unicorn
                    ? fabric(
                        [0xb99ed6, 0x8fbacb, 0xe1b2c5][i]
                    )
                    : mane,
                0.25,
                -0.23,
                8
            );
        }

        /*
         * 갈기.
         */

        for (let i = 0; i < 5; i++) {
            oval(
                g,
                0.14, 0.16, 0.11,
                0,
                1.47 - i * 0.13,
                0.34 - i * 0.056,
                unicorn
                    ? fabric(
                        [
                            0xa69acf,
                            0xa4c7ce,
                            0xceb0d2
                        ][i % 3]
                    )
                    : mane,
                -0.32,
                0, 8
            );
        }

        /*
         * 안장 받침과 안장.
         */

        rb(
            g,
            0.66, 0.055, 0.62,
            0.023,
            0, 1.085, -0.14,
            fabric(
                unicorn
                    ? 0xc1b1d6
                    : 0xa65d46
            )
        );

        saddle(
            g,
            1.18,
            0, -0.14,
            0.49, 0.49,
            unicorn
                ? 0x9b86b4
                : 0x754b36
        );

        /*
         * 등자 및 안장끈.
         */

        [-1, 1].forEach(function (s) {
            rb(
                g,
                0.055, 0.33, 0.075,
                0.011,
                s * 0.33,
                0.92, -0.13,
                leather(
                    unicorn
                        ? 0x9c89b5
                        : 0x654330
                )
            );

            tube(
                g,
                [
                    [s * 0.39, 0.78, -0.23],
                    [s * 0.42, 0.67, -0.23],
                    [s * 0.42, 0.67, -0.04],
                    [s * 0.39, 0.78, -0.04]
                ],
                0.016,
                metal(C.brass),
                8, 5
            );
        });

        /*
         * 고삐.
         */

        [-1, 1].forEach(function (s) {
            tube(
                g,
                [
                    [s * 0.22, 1.36, 0.90],
                    [s * 0.29, 1.31, 0.53],
                    [s * 0.32, 1.31, 0.13]
                ],
                0.010,
                leather(
                    unicorn
                        ? 0xb39cc9
                        : 0x6b4b38
                ),
                10, 4
            );
        });

        /*
         * 세 마디로 이루어진 꼬리.
         */

        let tailParent = g;

        for (let i = 0; i < 3; i++) {
            const tail = pivot(
                g, tailParent,
                0,
                i === 0 ? 0.87 : -0.15,
                i === 0 ? -0.72 : -0.12,
                "tseg",
                i
            );

            oval(
                tail,
                0.105 - i * 0.019,
                0.16,
                0.13 - i * 0.012,
                0, -0.075, -0.075,
                unicorn
                    ? fabric(
                        [
                            0xba9cd2,
                            0xa0c7cc,
                            0xdfb2cb
                        ][i]
                    )
                    : mane,
                0.60,
                0, 8
            );

            tailParent = tail;
        }

        if (unicorn) {
            /*
             * 뿔: 두께가 완만하게 줄어드는 나선형.
             */

            const horn = group(
                head, 0, 0.29, 0.18
            );

            horn.rotation.x = 0.26;

            cyl(
                horn,
                0.002, 0.075, 0.34,
                0, 0.17, 0,
                metal(0xe4c98b),
                12
            );

            const spiral = [];

            for (let i = 0; i <= 48; i++) {
                const t = i / 48;
                const a = t * TAU * 4;

                const r =
                    0.075 * (1 - t) + 0.002;

                spiral.push([
                    Math.cos(a) * r,
                    t * 0.34,
                    Math.sin(a) * r
                ]);
            }

            tube(
                horn,
                spiral,
                0.006,
                glow(0xf9e2a5, 0.25),
                48, 4
            );

            for (let i = 0; i < 4; i++) {
                const sparkle = star(
                    g,
                    "unicorn_sparkle",
                    0.055,
                    0.012,
                    (i % 2 ? 1 : -1) * 0.53,
                    0.79 + i * 0.11,
                    -0.70 + i * 0.16,
                    glow(0xf5dcaa, 0.7)
                );

                animated(
                    g,
                    sparkle,
                    "twinkle",
                    i * 1.2
                );
            }
        }
    }

    /* --------------------------------------------------------
     * rd_camel — 낙타
     *
     * strad
     * 혹 사이 안장 윗면 = 1.55
     * -------------------------------------------------------- */

    registerRide(
        "rd_camel", "strad", 1.55,
        function (g) {
            const furColor = 0xc29a62;
            const fur = matte(furColor);
            const light = matte(0xd8b880);

            ball(
                g,
                0.39, 0.30, 0.77,
                0, 1.15, -0.12,
                fur,
                14, true
            );

            fourLegs(
                g,
                1.02, 0.28,
                0.37, -0.64,
                1.02, 0.105,
                furColor,
                0x655344,
                {}
            );

            /*
             * 두 개의 혹.
             * 탑승 위치는 가운데 z=0 부근.
             */

            oval(
                g,
                0.31, 0.35, 0.27,
                0, 1.48, -0.52,
                fur,
                -0.07, 0, 12
            );

            oval(
                g,
                0.31, 0.34, 0.27,
                0, 1.47, 0.35,
                fur,
                0.06, 0, 12
            );

            rb(
                g,
                0.70, 0.095, 0.51,
                0.040,
                0, 1.4425, -0.06,
                fabric(0x99544a)
            );

            rb(
                g,
                0.49, 0.06, 0.46,
                0.025,
                0, 1.52, -0.06,
                leather(0x76503b),
                true
            );

            [-1, 1].forEach(function (s) {
                rb(
                    g,
                    0.06, 0.30, 0.47,
                    0.018,
                    s * 0.33,
                    1.30, -0.06,
                    fabric(0xa86450)
                );

                for (let i = 0; i < 5; i++) {
                    box(
                        g,
                        0.006, 0.035, 0.040,
                        s * 0.365,
                        1.16,
                        -0.25 + i * 0.095,
                        C.gold
                    );
                }
            });

            /*
             * 긴 S자 목.
             */

            tube(
                g,
                [
                    [0, 1.15, 0.46],
                    [0, 1.48, 0.76],
                    [0, 1.86, 0.82],
                    [0, 2.10, 0.74]
                ],
                0.16,
                fur,
                16, 10,
                false, true
            );

            const head = group(
                g,
                0, 2.16, 0.81
            );

            ball(
                head,
                0.22, 0.24, 0.30,
                0, 0, 0,
                fur,
                12, true
            );

            ball(
                head,
                0.20, 0.135, 0.23,
                0, -0.12, 0.21,
                light,
                12
            );

            [-1, 1].forEach(function (s) {
                oval(
                    head,
                    0.072, 0.13, 0.055,
                    s * 0.16,
                    0.19, -0.10,
                    fur,
                    0,
                    -s * 0.45,
                    8
                );

                eye(
                    head,
                    s * 0.14,
                    0.044, 0.233,
                    0.035
                );

                ball(
                    head,
                    0.028, 0.017, 0.011,
                    s * 0.09,
                    -0.10, 0.43,
                    matte(0x775a45),
                    6
                );
            });

            tube(
                head,
                [
                    [-0.10, -0.17, 0.40],
                    [0, -0.18, 0.435],
                    [0.10, -0.17, 0.40]
                ],
                0.006,
                matte(0x8e6a4b),
                8, 4
            );

            /*
             * 고삐와 장식.
             */

            [-1, 1].forEach(function (s) {
                tube(
                    g,
                    [
                        [s * 0.18, 2.00, 1.00],
                        [s * 0.28, 1.76, 0.69],
                        [s * 0.34, 1.63, 0.14]
                    ],
                    0.013,
                    leather(0x75513b),
                    12, 5
                );
            });

            const tail = pivot(
                g, g,
                0, 1.13, -0.85,
                "wag", 1
            );

            tube(
                tail,
                [
                    [0, 0, 0],
                    [0, -0.20, -0.13],
                    [0, -0.42, -0.10]
                ],
                0.041,
                fur,
                10, 6
            );

            oval(
                tail,
                0.065, 0.10, 0.06,
                0, -0.42, -0.10,
                matte(0x8b6949),
                0, 0, 8
            );
        }
    );

    /* --------------------------------------------------------
     * rd_horse — 갈색 말
     * -------------------------------------------------------- */

    registerRide(
        "rd_horse", "strad", 1.18,
        function (g) {
            horseModel(g, false);
        }
    );

    /* --------------------------------------------------------
     * rd_cat — 거대 고양이
     *
     * strad
     * 등 윗면 = 0.98
     * -------------------------------------------------------- */

    registerRide(
        "rd_cat", "strad", 0.98,
        function (g) {
            const furColor = 0xd1a16c;
            const fur = fabric(furColor);
            const cream = fabric(0xf0dfc0);
            const stripe = matte(0xae794d);

            ball(
                g,
                0.43, 0.33, 0.65,
                0, 0.65, -0.15,
                fur,
                14, true
            );

            ball(
                g,
                0.30, 0.18, 0.48,
                0, 0.47, -0.11,
                cream,
                10
            );

            fourLegs(
                g,
                0.49, 0.29,
                0.30, -0.51,
                0.49, 0.13,
                furColor,
                0xefddbc,
                { thick: true, toes: true }
            );

            const head = group(
                g,
                0, 1.03, 0.52
            );

            ball(
                head,
                0.43, 0.34, 0.38,
                0, 0, 0,
                fur,
                14, true
            );

            [-1, 1].forEach(function (s) {
                const ear = group(
                    head,
                    s * 0.27,
                    0.23, -0.06
                );

                ear.rotation.z = -s * 0.16;

                polygon(
                    ear,
                    "giant_cat_ear",
                    [
                        [-0.14, 0],
                        [-0.11, 0.25],
                        [0.02, 0.27],
                        [0.14, 0]
                    ],
                    0.10,
                    0, 0, -0.05,
                    fur, 0.023
                );

                polygon(
                    ear,
                    "giant_cat_ear_inside",
                    [
                        [-0.08, 0.025],
                        [-0.06, 0.19],
                        [0.01, 0.205],
                        [0.075, 0.025]
                    ],
                    0.005,
                    0, 0, 0.075,
                    matte(0xdba19b),
                    0.006
                );

                eye(
                    head,
                    s * 0.17,
                    0.02, 0.325,
                    0.057
                );

                ball(
                    head,
                    0.14, 0.10, 0.087,
                    s * 0.085,
                    -0.12, 0.32,
                    cream,
                    10
                );

                for (let i = 0; i < 3; i++) {
                    rod(
                        head,
                        [
                            s * 0.18,
                            -0.12 - i * 0.025,
                            0.35
                        ],
                        [
                            s * 0.40,
                            -0.085 - i * 0.04,
                            0.25
                        ],
                        0.0035,
                        matte(0x796251),
                        4
                    );
                }
            });

            ball(
                head,
                0.059, 0.039, 0.026,
                0, -0.083, 0.419,
                matte(0xb77772),
                8
            );

            for (let i = 0; i < 3; i++) {
                oval(
                    head,
                    0.029, 0.093, 0.020,
                    (i - 1) * 0.105,
                    0.22, 0.27,
                    stripe,
                    -0.52,
                    (i - 1) * 0.20,
                    8
                );
            }

            /*
             * 몸통의 고등어무늬.
             */

            [-1, 1].forEach(function (s) {
                for (let i = 0; i < 3; i++) {
                    oval(
                        g,
                        0.026, 0.15, 0.045,
                        s * 0.405,
                        0.73,
                        -0.48 + i * 0.20,
                        stripe,
                        -0.40, 0,
                        8
                    );
                }
            });

            collarBell(
                g,
                0.81, 0.39, 0.29,
                0xb74b53
            );

            /*
             * 긴 꼬리.
             */

            let tailParent = g;

            for (let i = 0; i < 4; i++) {
                const tail = pivot(
                    g, tailParent,
                    0,
                    i === 0 ? 0.65 : 0.08,
                    i === 0 ? -0.72 : -0.19,
                    "tseg", i
                );

                oval(
                    tail,
                    0.082 - i * 0.009,
                    0.11,
                    0.13,
                    0, 0.04, -0.10,
                    i % 2
                        ? stripe
                        : fur,
                    0.40,
                    0, 8
                );

                tailParent = tail;
            }
        }
    );

    /* --------------------------------------------------------
     * rd_moto — 오토바이
     *
     * strad
     * 안장 윗면 = 0.72
     * -------------------------------------------------------- */

    registerRide(
        "rd_moto", "strad", 0.72,
        function (g) {
            const red = plastic(0xc65048);
            const dark = plastic(0x323942);
            const silver = metal(0xb7c3cc);

            wheel(
                g, g,
                0, 0.29, -0.80,
                0.29, 0.24,
                { seg: 20 }
            );

            wheel(
                g, g,
                0, 0.32, 0.89,
                0.32, 0.18,
                { seg: 20 }
            );

            /*
             * 프레임.
             */

            [-1, 1].forEach(function (s) {
                rod(
                    g,
                    [s * 0.13, 0.29, -0.80],
                    [s * 0.21, 0.37, -0.10],
                    0.036,
                    silver, 8
                );

                rod(
                    g,
                    [s * 0.16, 0.32, 0.89],
                    [s * 0.11, 0.92, 0.56],
                    0.035,
                    silver, 10
                );
            });

            rb(
                g,
                0.48, 0.32, 0.66,
                0.080,
                0, 0.34, -0.05,
                dark,
                true,
                2
            );

            /*
             * 엔진 냉각핀.
             */

            for (let i = 0; i < 6; i++) {
                rb(
                    g,
                    0.51, 0.018, 0.30,
                    0.005,
                    0, 0.30 + i * 0.035,
                    0.10,
                    silver
                );
            }

            [-1, 1].forEach(function (s) {
                diskX(
                    g,
                    0.11, 0.045,
                    s * 0.25,
                    0.32, -0.15,
                    silver, 16
                );

                diskX(
                    g,
                    0.075, 0.05,
                    s * 0.28,
                    0.32, -0.15,
                    dark, 12
                );
            });

            /*
             * 연료 탱크.
             */

            ball(
                g,
                0.29, 0.19, 0.35,
                0, 0.68, 0.31,
                red,
                14, true
            );

            cyl(
                g,
                0.056, 0.056, 0.012,
                0, 0.865, 0.29,
                silver, 14
            );

            saddle(
                g,
                0.72,
                0, -0.28,
                0.49, 0.49,
                0x33363b
            );

            /*
             * 후방 차체.
             */

            rb(
                g,
                0.43, 0.13, 0.53,
                0.050,
                0, 0.55, -0.66,
                red,
                true
            );

            rb(
                g,
                0.31, 0.055, 0.033,
                0.012,
                0, 0.56, -0.943,
                glow(0xdf4449, 0.8)
            );

            /*
             * 배기구.
             */

            tube(
                g,
                [
                    [0.21, 0.30, 0.20],
                    [0.32, 0.19, -0.08],
                    [0.32, 0.22, -0.47]
                ],
                0.039,
                silver,
                12, 8
            );

            const exhaust = cyl(
                g,
                0.071, 0.057, 0.58,
                0.32, 0.25, -0.63,
                silver, 12
            );

            exhaust.rotation.x = PI / 2;

            disk(
                g,
                0.049, 0.01,
                0.32, 0.25, -0.925,
                C.dark, 12
            );

            /*
             * 핸들.
             */

            tube(
                g,
                [
                    [-0.45, 1.03, 0.48],
                    [-0.26, 0.99, 0.59],
                    [0, 0.94, 0.60],
                    [0.26, 0.99, 0.59],
                    [0.45, 1.03, 0.48]
                ],
                0.025,
                silver,
                16, 6
            );

            [-1, 1].forEach(function (s) {
                rod(
                    g,
                    [s * 0.29, 1.00, 0.56],
                    [s * 0.48, 1.03, 0.47],
                    0.037,
                    C.rubber, 10
                );

                rod(
                    g,
                    [s * 0.34, 1.03, 0.51],
                    [s * 0.48, 1.24, 0.50],
                    0.015,
                    silver, 6
                );

                ball(
                    g,
                    0.095, 0.062, 0.028,
                    s * 0.48,
                    1.24, 0.50,
                    dark, 8
                );

                ball(
                    g,
                    0.078, 0.049, 0.008,
                    s * 0.48,
                    1.24, 0.474,
                    silver, 8
                );

                diskX(
                    g,
                    0.036, 0.19,
                    s * 0.32,
                    0.34, -0.11,
                    C.rubber, 10
                );
            });

            /*
             * 클래식 원형 헤드라이트.
             */

            disk(
                g,
                0.14, 0.13,
                0, 0.84, 0.71,
                dark, 20
            );

            torus(
                g,
                0.125, 0.016,
                0, 0.84, 0.782,
                silver,
                5, 20
            );

            disk(
                g,
                0.111, 0.018,
                0, 0.84, 0.788,
                glow(0xffe9b7, 0.7),
                20
            );

            /*
             * 계기판.
             */

            cyl(
                g,
                0.077, 0.077, 0.046,
                0, 0.965, 0.62,
                dark, 16
            );

            flat(
                g,
                0.105, 0.105,
                0, 0.989, 0.62,
                mat(0xffffff, {
                    map: labelTexture(
                        "moto_speed",
                        ["00", "KM/H"],
                        {
                            bg: "#202a31",
                            fg: "#b6d6d1",
                            size: 45
                        }
                    )
                })
            );
        }
    );

    /* --------------------------------------------------------
     * rd_dino — 티라노 공룡
     *
     * strad
     * 등 윗면 = 1.30
     *
     * 귀여운 공룡 피규어 스타일.
     * -------------------------------------------------------- */

    registerRide(
        "rd_dino", "strad", 1.30,
        function (g) {
            const green = matte(0x72945c);
            const light = matte(0xc6ce8d);
            const dark = matte(0x557a48);

            ball(
                g,
                0.43, 0.43, 0.70,
                0, 0.87, -0.09,
                green,
                14, true
            );

            oval(
                g,
                0.31, 0.38, 0.29,
                0, 0.83, 0.36,
                light,
                -0.12, 0,
                12
            );

            /*
             * 티라노의 큰 뒷다리.
             */

            [-1, 1].forEach(function (s) {
                const leg = pivot(
                    g, g,
                    s * 0.30,
                    0.82, -0.27,
                    "leg",
                    s < 0 ? PI : 0
                );

                oval(
                    leg,
                    0.23, 0.30, 0.28,
                    s * 0.04,
                    -0.19, 0.04,
                    green,
                    -0.32, 0,
                    10
                );

                const knee = pivot(
                    g, leg,
                    s * 0.02,
                    -0.40, -0.05,
                    "knee",
                    s < 0 ? PI : 0
                );

                oval(
                    knee,
                    0.115, 0.23, 0.12,
                    0, -0.17, 0.03,
                    green,
                    0.18, 0,
                    10
                );

                rb(
                    knee,
                    0.31, 0.13, 0.42,
                    0.05,
                    0, -0.355, 0.13,
                    green
                );

                for (let i = 0; i < 3; i++) {
                    oval(
                        knee,
                        0.045, 0.039, 0.075,
                        (i - 1) * 0.088,
                        -0.367, 0.33,
                        matte(0xe2ddbe),
                        0.16, 0, 7
                    );
                }
            });

            /*
             * 목.
             */

            oval(
                g,
                0.28, 0.43, 0.30,
                0, 1.20, 0.45,
                green,
                -0.34, 0, 12
            );

            const head = group(
                g,
                0, 1.66, 0.68
            );

            rb(
                head,
                0.77, 0.53, 0.83,
                0.20,
                0, 0.02, 0.10,
                green,
                true, 2
            );

            rb(
                head,
                0.65, 0.23, 0.70,
                0.098,
                0, -0.19, 0.17,
                light
            );

            /*
             * 미소와 작은 둥근 이빨.
             */

            rb(
                head,
                0.65, 0.035, 0.55,
                0.014,
                0, -0.109, 0.21,
                dark
            );

            [-1, 1].forEach(function (s) {
                ball(
                    head,
                    0.10, 0.12, 0.035,
                    s * 0.348,
                    0.105, 0.27,
                    light,
                    8
                );

                eye(
                    head,
                    s * 0.27,
                    0.10, 0.443,
                    0.052
                );

                ball(
                    head,
                    0.034, 0.023, 0.012,
                    s * 0.15,
                    0.07, 0.516,
                    dark, 7
                );

                for (let i = 0; i < 3; i++) {
                    ball(
                        head,
                        0.022, 0.031, 0.022,
                        s * 0.31,
                        -0.125,
                        0.18 + i * 0.11,
                        matte(0xf1e9d5),
                        6
                    );
                }

                /*
                 * 작은 앞발.
                 */

                const arm = pivot(
                    g, g,
                    s * 0.27,
                    1.04, 0.46,
                    "leg",
                    s < 0 ? 0 : PI
                );

                oval(
                    arm,
                    0.085, 0.16, 0.08,
                    s * 0.07,
                    -0.09, 0.07,
                    green,
                    -0.50,
                    s * 0.23,
                    8
                );

                oval(
                    arm,
                    0.078, 0.068, 0.13,
                    s * 0.085,
                    -0.19, 0.20,
                    green,
                    0, 0, 8
                );
            });

            /*
             * 등 장식은 탑승부 뒤쪽에만 배치.
             */

            for (let i = 0; i < 3; i++) {
                ball(
                    g,
                    0.074, 0.09, 0.07,
                    0,
                    1.14 - i * 0.12,
                    -0.53 - i * 0.17,
                    dark,
                    7
                );
            }

            /*
             * 길고 굵은 꼬리.
             */

            let parent = g;

            for (let i = 0; i < 5; i++) {
                const t = i / 5;

                const seg = pivot(
                    g, parent,
                    0,
                    i === 0 ? 0.75 : -0.025,
                    i === 0 ? -0.67 : -0.23,
                    "tseg", i
                );

                oval(
                    seg,
                    0.20 * (1 - t) + 0.025,
                    0.16 * (1 - t) + 0.025,
                    0.18,
                    0, -0.015, -0.12,
                    green,
                    -0.10,
                    0, 8
                );

                parent = seg;
            }
        }
    );

    /* ========================================================
     * D-05. 판타지 탈것
     * ======================================================== */

    /* --------------------------------------------------------
     * rd_hover — 호버보드
     *
     * stand
     * 발판 윗면 = 0.38
     * userData.hover = true
     * -------------------------------------------------------- */

    registerRide(
        "rd_hover", "stand", 0.38,
        function (g) {
            g.userData.hover = true;

            const dark = plastic(0x303649);
            const light = plastic(0xa7b3c8);

            const body = group(g);

            rb(
                body,
                0.79, 0.13, 1.65,
                0.062,
                0, 0.25, 0,
                dark,
                true,
                2
            );

            rb(
                body,
                0.75, 0.075, 1.57,
                0.032,
                0, 0.3425, 0,
                light,
                true
            );

            [-1, 1].forEach(function (s) {
                rb(
                    body,
                    0.028, 0.042, 1.38,
                    0.012,
                    s * 0.39,
                    0.26, 0,
                    glow(
                        s < 0
                            ? 0x71e0ee
                            : 0xb89afa,
                        0.85
                    )
                );
            });

            [-0.19, 0.19].forEach(function (x) {
                rb(
                    body,
                    0.26, 0.012, 0.58,
                    0.005,
                    x, 0.374, 0,
                    matte(0x3e4857)
                );

                for (let i = 0; i < 5; i++) {
                    box(
                        body,
                        0.21, 0.002, 0.018,
                        x, 0.379,
                        -0.22 + i * 0.11,
                        C.rubber
                    );
                }
            });

            /*
             * 추진기 2개.
             */

            [-0.51, 0.51].forEach(function (z, i) {
                cyl(
                    body,
                    0.20, 0.17, 0.085,
                    0, 0.18, z,
                    dark, 20
                );

                const ring = torus(
                    body,
                    0.145, 0.018,
                    0, 0.135, z,
                    glow(0x74d7fc, 0.9),
                    5, 20
                );

                ring.rotation.x = -PI / 2;

                /*
                 * 회전하는 추진기 내부.
                 */

                const rotor = pivot(
                    g, body,
                    0, 0.135, z,
                    "spin", i ? -2 : 2
                );

                cyl(
                    rotor,
                    0.055, 0.055, 0.035,
                    0, 0, 0,
                    metal(C.silver), 10
                );

                for (let j = 0; j < 5; j++) {
                    const a = j * TAU / 5;

                    const blade = box(
                        rotor,
                        0.036, 0.012, 0.13,
                        Math.sin(a) * 0.068,
                        0,
                        Math.cos(a) * 0.068,
                        glow(0x7ac7ec, 0.4)
                    );

                    blade.rotation.y = a;
                }

                const flame = ball(
                    body,
                    0.10, 0.07, 0.10,
                    0, 0.068, z,
                    mat(0x8be9ff, {
                        emissive: 0x71deff,
                        emissiveIntensity: 0.9,
                        transparent: true,
                        opacity: 0.48,
                        depthWrite: false
                    }),
                    8
                );

                animated(g, flame, "bob", 1);
            });

            flat(
                body,
                0.20, 0.20,
                0, 0.3805, 0.63,
                mat(0xffffff, {
                    map: labelTexture(
                        "hover_logo",
                        ["HOVER", "W-01"],
                        {
                            bg: "#38485b",
                            fg: "#bdeeff",
                            size: 36
                        }
                    )
                })
            );
        }
    );

    /* --------------------------------------------------------
     * rd_cloud — 근두운
     *
     * stand
     * 발판 윗면 = 0.62
     * userData.fly = true
     * -------------------------------------------------------- */

    registerRide(
        "rd_cloud", "stand", 0.62,
        function (g) {
            g.userData.fly = true;

            const cloudMat = mat(0xf9e9bd, {
                emissive: 0xb8873f,
                emissiveIntensity: 0.11,
                shininess: 7
            });

            const base = ball(
                g,
                0.67, 0.23, 0.83,
                0, 0.39, 0,
                cloudMat,
                16, true
            );

            base.name = "cloud_standing_surface";

            const puffs = [
                [-0.52,0.36,0.07,0.30,0.23,0.35],
                [0.50,0.36,0.10,0.30,0.23,0.36],
                [-0.34,0.33,0.53,0.36,0.23,0.34],
                [0.34,0.35,0.54,0.34,0.23,0.35],
                [0,0.34,0.67,0.39,0.24,0.31],
                [-0.38,0.31,-0.54,0.37,0.24,0.35],
                [0.39,0.32,-0.55,0.34,0.23,0.36],
                [0,0.27,-0.71,0.38,0.22,0.42],
                [0,0.25,-0.98,0.26,0.17,0.40],
                [0,0.19,-1.25,0.16,0.11,0.27]
            ];

            puffs.forEach(function (p, i) {
                ball(
                    g,
                    p[3], p[4], p[5],
                    p[0], p[1], p[2],
                    mat(
                        i % 3
                            ? 0xf7e5b4
                            : 0xffefc7,
                        {
                            shininess: 5,
                            emissive: 0xb28a4e,
                            emissiveIntensity: 0.1
                        }
                    ),
                    10,
                    i < 7
                );
            });

            /*
             * 전통적인 구름 소용돌이 무늬.
             */

            [-1, 1].forEach(function (s) {
                const swirl = [];

                for (let i = 0; i <= 22; i++) {
                    const t = i / 22;
                    const a = t * PI * 2.1;

                    const r =
                        0.15 * (1 - t * 0.82);

                    swirl.push([
                        s * (0.62 +
                            Math.cos(a) * r * 0.25),
                        0.35 + Math.sin(a) * r,
                        0.14 + Math.cos(a) * r
                    ]);
                }

                tube(
                    g,
                    swirl,
                    0.009,
                    matte(0xd8b877),
                    22, 4
                );
            });

            for (let i = 0; i < 5; i++) {
                const sparkle = star(
                    g,
                    "cloud_sparkle",
                    0.065, 0.012,
                    Math.sin(i * 2.4) * 0.81,
                    0.25 + (i % 3) * 0.15,
                    -0.84 + i * 0.32,
                    glow(0xffe7a2, 0.9)
                );

                animated(
                    g, sparkle,
                    "twinkle",
                    i * 1.25
                );
            }
        }
    );

    /* --------------------------------------------------------
     * rd_broom — 마법 빗자루
     *
     * strad
     * 안장 윗면 = 0.95
     * userData.fly = true
     * -------------------------------------------------------- */

    registerRide(
        "rd_broom", "strad", 0.95,
        function (g) {
            g.userData.fly = true;

            /*
             * 자연스럽게 굽은 나무 자루.
             */

            tube(
                g,
                [
                    [0, 0.76, -1.15],
                    [0, 0.79, -0.68],
                    [0, 0.82, 0],
                    [0, 0.87, 0.70],
                    [0, 1.03, 1.15]
                ],
                0.054,
                wood(0x98704c),
                18, 10,
                false, true
            );

            /*
             * 마법 안장.
             */

            rb(
                g,
                0.42, 0.06, 0.48,
                0.023,
                0, 0.866, 0,
                wood(0x6b4b36)
            );

            saddle(
                g,
                0.95,
                0, 0,
                0.42, 0.45,
                0x795872
            );

            /*
             * 손잡이 감개.
             */

            for (let i = 0; i < 7; i++) {
                const ring = torus(
                    g,
                    0.054, 0.008,
                    0,
                    0.90 + i * 0.013,
                    0.76 + i * 0.045,
                    leather(0x66506c),
                    4, 12
                );

                ring.rotation.x = -0.28;
            }

            /*
             * 빗자루 솔.
             */

            const brush = group(
                g,
                0, 0.77, -1.02
            );

            const strawBody = lathe(
                brush,
                [
                    [0.065, 0],
                    [0.115, 0.09],
                    [0.21, 0.24],
                    [0.25, 0.55],
                    [0.18, 0.70],
                    [0, 0.73]
                ],
                0, 0, 0,
                matte(0xbf965b),
                20, true
            );

            strawBody.rotation.x = -PI / 2;

            const rnd = seeded(2712);

            for (let i = 0; i < 28; i++) {
                const a = i * TAU / 28;

                const r = 0.20 + rnd() * 0.035;
                const length = 0.57 + rnd() * 0.17;

                tube(
                    brush,
                    [
                        [
                            Math.cos(a) * 0.075,
                            Math.sin(a) * 0.075,
                            -0.035
                        ],
                        [
                            Math.cos(a) * 0.16,
                            Math.sin(a) * 0.15,
                            -0.25
                        ],
                        [
                            Math.cos(a) * r,
                            Math.sin(a) * r * 0.75,
                            -length
                        ]
                    ],
                    0.013,
                    matte(
                        [
                            0xd4ae6e,
                            0xb38b51,
                            0xc69b5c
                        ][i % 3]
                    ),
                    5, 4
                );
            }

            /*
             * 솔을 묶은 가죽끈과 황동 밴드.
             */

            [0, -0.09].forEach(function (z) {
                torus(
                    brush,
                    0.105,
                    0.018,
                    0, 0, z,
                    metal(C.brass),
                    5, 20
                );
            });

            /*
             * 자루 끝 장식.
             */

            ball(
                g,
                0.075, 0.075, 0.075,
                0, 1.03, 1.15,
                metal(C.gold),
                10
            );

            /*
             * 꼬리 뒤쪽 마법 입자.
             */

            for (let i = 0; i < 7; i++) {
                const a = i * 2.399963;

                const sparkle = star(
                    g,
                    "broom_star_" + (i % 2),
                    i % 2 ? 0.045 : 0.068,
                    0.012,
                    Math.sin(a) * 0.34,
                    0.72 + Math.cos(a) * 0.24,
                    -1.38 - i * 0.12,
                    glow(
                        i % 2
                            ? 0xb4a4ff
                            : 0xf4d589,
                        0.8
                    )
                );

                animated(
                    g,
                    sparkle,
                    "twinkle",
                    i * 0.9
                );
            }
        }
    );

    /* --------------------------------------------------------
     * rd_unicorn — 유니콘
     *
     * strad
     * 안장 윗면 = 1.18
     * -------------------------------------------------------- */

    registerRide(
        "rd_unicorn", "strad", 1.18,
        function (g) {
            horseModel(g, true);
        }
    );

    /* --------------------------------------------------------
     * rd_carpet — 마법 양탄자
     *
     * cross
     * 착석면 = 0.62
     * userData.fly = true
     *
     * 여러 마디 그룹으로 구성하여
     * 기존 cwave 애니메이션 적용 가능.
     * -------------------------------------------------------- */

    function carpetTexture() {
        return texture(
            "ride_magic_carpet",
            512, 512,
            function (ctx, w, h) {
                ctx.fillStyle = "#583d76";
                ctx.fillRect(0, 0, w, h);

                ctx.strokeStyle = "#d3ac69";
                ctx.lineWidth = 13;
                ctx.strokeRect(12, 12, w - 24, h - 24);

                ctx.strokeStyle = "#a17cba";
                ctx.lineWidth = 4;
                ctx.strokeRect(32, 32, w - 64, h - 64);

                /*
                 * 중앙의 기하학 문양.
                 */

                ctx.save();
                ctx.translate(256, 256);

                for (let j = 0; j < 4; j++) {
                    ctx.rotate(PI / 4);

                    ctx.strokeStyle =
                        j % 2
                            ? "#d6bb80"
                            : "#b18cc8";

                    ctx.lineWidth = 6;

                    ctx.strokeRect(
                        -100, -100,
                        200, 200
                    );
                }

                for (let i = 0; i < 8; i++) {
                    ctx.save();

                    ctx.rotate(i * TAU / 8);

                    ctx.beginPath();
                    ctx.moveTo(0, -27);
                    ctx.lineTo(29, -79);
                    ctx.lineTo(0, -145);
                    ctx.lineTo(-29, -79);
                    ctx.closePath();

                    ctx.fillStyle =
                        i % 2
                            ? "#a47bb6"
                            : "#7fa8b2";

                    ctx.fill();

                    ctx.strokeStyle = "#e1c68e";
                    ctx.lineWidth = 3;
                    ctx.stroke();

                    ctx.restore();
                }

                ctx.fillStyle = "#dfc184";
                ctx.beginPath();
                ctx.arc(0, 0, 24, 0, TAU);
                ctx.fill();

                ctx.restore();

                /*
                 * 테두리 반복 문양.
                 */

                for (let i = 0; i < 8; i++) {
                    [50, 462].forEach(function (x) {
                        const y = 70 + i * 53;

                        ctx.beginPath();
                        ctx.moveTo(x, y - 12);
                        ctx.lineTo(x + 9, y);
                        ctx.lineTo(x, y + 12);
                        ctx.lineTo(x - 9, y);
                        ctx.closePath();

                        ctx.fillStyle = "#d6b274";
                        ctx.fill();
                    });
                }

                const rnd = seeded(1182);

                for (let i = 0; i < 3500; i++) {
                    ctx.fillStyle =
                        i % 2
                            ? "rgba(255,255,255,0.035)"
                            : "rgba(0,0,0,0.035)";

                    ctx.fillRect(
                        rnd() * w,
                        rnd() * h,
                        1 + rnd() * 3,
                        1
                    );
                }
            },
            { srgb: true }
        );
    }

    /*
     * 카펫의 각 구간에 서로 다른 UV를 적용.
     * 텍스처가 구간별로 반복되지 않음.
     */

    function carpetSegmentGeometry(
        index, count, width, length
    ) {
        return cachedGeo(
            [
                "ride_carpet_segment",
                index, count,
                width, length
            ].join("|"),
            function () {
                const geo = new T.PlaneGeometry(
                    width,
                    length,
                    6, 2
                );

                geo.rotateX(-PI / 2);

                const uv = geo.attributes.uv;

                for (let i = 0; i < uv.count; i++) {
                    uv.setY(
                        i,
                        (uv.getY(i) + count - 1 - index)
                            / count
                    );
                }

                uv.needsUpdate = true;

                return geo;
            }
        );
    }

    registerRide(
        "rd_carpet", "cross", 0.62,
        function (g) {
            g.userData.fly = true;

            const count = 9;
            const width = 1.45;
            const length = 1.98;
            const step = length / count;

            const cloth = fabric(0x5b4178);

            const artwork = mat(0xffffff, {
                map: carpetTexture(),
                shininess: 3,
                side: T.DoubleSide
            });

            for (let i = 0; i < count; i++) {
                const z =
                    -length / 2 +
                    step * (i + 0.5);

                const seg = pivot(
                    g, g,
                    0, 0.595, z,
                    "cwave",
                    i
                );

                /*
                 * 탑승 영역의 기본 높이는 0.62.
                 */

                rb(
                    seg,
                    width, 0.05,
                    step + 0.018,
                    0.014,
                    0, 0, 0,
                    cloth,
                    i === 4
                );

                mesh(
                    seg,
                    carpetSegmentGeometry(
                        i, count,
                        width - 0.012,
                        step + 0.002
                    ),
                    artwork,
                    0, 0.0255, 0,
                    false
                );

                [-1, 1].forEach(function (s) {
                    rb(
                        seg,
                        0.024, 0.025,
                        step + 0.015,
                        0.008,
                        s * (width / 2 - 0.009),
                        0.015,
                        0,
                        fabric(0xd5b477)
                    );
                });

                /*
                 * 양탄자 앞뒤 술 장식.
                 */

                if (i === 0 || i === count - 1) {
                    const dir =
                        i === 0 ? -1 : 1;

                    for (let j = 0; j < 11; j++) {
                        const x =
                            -0.65 + j * 0.13;

                        tube(
                            seg,
                            [
                                [x, 0.002, dir * step / 2],
                                [
                                    x + Math.sin(j) * 0.016,
                                    -0.018,
                                    dir * (step / 2 + 0.055)
                                ],
                                [
                                    x + Math.sin(j) * 0.024,
                                    -0.035,
                                    dir * (step / 2 + 0.105)
                                ]
                            ],
                            0.012,
                            fabric(
                                j % 2
                                    ? 0xe1c58c
                                    : 0xcba56a
                            ),
                            4, 4
                        );
                    }
                }
            }

            /*
             * 네 귀퉁이의 반짝임.
             */

            [-1, 1].forEach(function (s) {
                [-1, 1].forEach(function (t) {
                    const spark = star(
                        g,
                        "carpet_spark",
                        0.066, 0.014,
                        s * 0.80,
                        0.48,
                        t * 0.78,
                        glow(0xe8d2a2, 0.7)
                    );

                    animated(
                        g, spark,
                        "twinkle",
                        (s + 1) + (t + 1) * 0.7
                    );
                });
            });
        }
    );

    /* ========================================================
     * D-06. 프리미엄 탈것
     * ======================================================== */

    /* --------------------------------------------------------
     * rd_car — 미니 스포츠카 오픈카
     *
     * sit
     * 방석 윗면 = 0.38
     *
     * 캐릭터 머리와 상체가 밖으로 드러나는
     * 치비 전용 1인승 오픈카.
     * -------------------------------------------------------- */

    registerRide(
        "rd_car", "sit", 0.38,
        function (g) {
            const red = plastic(0xc83e46);
            const highlight = plastic(0xe05b57);
            const dark = plastic(0x303844);
            const silver = metal(C.silver);

            /*
             * 하부 차대.
             */

            rb(
                g,
                1.22, 0.13, 1.86,
                0.057,
                0, 0.215, 0,
                dark,
                true, 2
            );

            /*
             * 좌석 공간을 비워 둔 차체 구조.
             * 통짜 박스가 캐릭터 하체를 막지 않도록 함.
             */

            [-1, 1].forEach(function (s) {
                rb(
                    g,
                    0.29, 0.31, 1.85,
                    0.12,
                    s * 0.55,
                    0.39, 0,
                    red,
                    true, 2
                );

                rb(
                    g,
                    0.25, 0.085, 1.02,
                    0.035,
                    s * 0.48,
                    0.26, 0.04,
                    dark
                );
            });

            /*
             * 바퀴 4개.
             */

            [-1, 1].forEach(function (s) {
                [-0.68, 0.68].forEach(function (z) {
                    wheel(
                        g, g,
                        s * 0.66,
                        0.25, z,
                        0.25, 0.21,
                        {
                            seg: 18,
                            rimColor: 0xbfc8d0
                        }
                    );

                    /*
                     * 반원형 휠 아치.
                     */

                    const arch = torus(
                        g,
                        0.275, 0.066,
                        s * 0.615,
                        0.25, z,
                        red,
                        6, 14,
                        PI
                    );

                    arch.rotation.y = PI / 2;

                    arch.scale.z = 1.5;
                });
            });

            /*
             * 앞쪽 후드.
             */

            rb(
                g,
                1.17, 0.24, 0.66,
                0.091,
                0, 0.40, 0.75,
                red,
                true, 2
            );

            rb(
                g,
                0.87, 0.052, 0.56,
                0.021,
                0, 0.535, 0.74,
                highlight
            ).rotation.x = 0.045;

            /*
             * 뒤쪽 엔진룸.
             */

            rb(
                g,
                1.18, 0.29, 0.40,
                0.115,
                0, 0.43, -0.84,
                red,
                true, 2
            );

            for (let i = 0; i < 5; i++) {
                box(
                    g,
                    0.62, 0.004, 0.025,
                    0, 0.577,
                    -0.97 + i * 0.062,
                    dark
                );
            }

            /*
             * 착석면 0.38.
             */

            seatPad(
                g,
                0.38,
                0.78, 0.59,
                0, -0.12,
                0x39424a,
                0.09
            );

            rb(
                g,
                0.77, 0.62, 0.18,
                0.080,
                0, 0.65, -0.48,
                leather(0x343940),
                true, 2
            );

            [-1, 1].forEach(function (s) {
                rb(
                    g,
                    0.13, 0.50, 0.11,
                    0.042,
                    s * 0.30,
                    0.65, -0.36,
                    leather(0xa44946)
                );
            });

            rb(
                g,
                0.39, 0.20, 0.14,
                0.055,
                0, 0.93, -0.45,
                leather(0x383d44)
            );

            /*
             * 대시보드.
             */

            rb(
                g,
                0.98, 0.17, 0.21,
                0.047,
                0, 0.62, 0.42,
                dark,
                true
            );

            [-0.12, 0.12].forEach(function (x) {
                disk(
                    g,
                    0.074, 0.012,
                    x, 0.64, 0.305,
                    silver, 16
                );

                disk(
                    g,
                    0.062, 0.015,
                    x, 0.64, 0.295,
                    C.dark, 16
                );

                const needle = box(
                    g,
                    0.005, 0.040, 0.004,
                    x - 0.010,
                    0.65, 0.284,
                    glow(0xe88e80, 0.5)
                );

                needle.rotation.z = 0.75;
            });

            /*
             * 스티어링 휠.
             */

            const steering = group(
                g,
                0, 0.76, 0.25
            );

            steering.rotation.x = 0.28;

            torus(
                steering,
                0.19, 0.028,
                0, 0, 0,
                leather(0x292e35),
                6, 24
            );

            for (let i = 0; i < 3; i++) {
                const a = i * TAU / 3;

                rod(
                    steering,
                    [0, 0, 0],
                    [
                        Math.sin(a) * 0.17,
                        Math.cos(a) * 0.17,
                        0
                    ],
                    0.021,
                    silver, 6
                );
            }

            disk(
                steering,
                0.072, 0.045,
                0, 0, 0,
                dark, 14
            );

            /*
             * 낮은 윈드스크린.
             */

            const windscreen = group(
                g,
                0, 0.76, 0.50
            );

            windscreen.rotation.x = -0.28;

            rb(
                windscreen,
                1.00, 0.28, 0.025,
                0.011,
                0, 0, 0,
                glass(0xbcdde8, 0.23)
            );

            [-1, 1].forEach(function (s) {
                box(
                    windscreen,
                    0.027, 0.28, 0.032,
                    s * 0.49,
                    0, 0,
                    dark
                );
            });

            box(
                windscreen,
                1.00, 0.022, 0.031,
                0, 0.14, 0,
                dark
            );

            /*
             * 사이드 미러.
             */

            [-1, 1].forEach(function (s) {
                rod(
                    g,
                    [s * 0.49, 0.56, 0.42],
                    [s * 0.74, 0.68, 0.43],
                    0.020,
                    dark, 6
                );

                rb(
                    g,
                    0.22, 0.12, 0.12,
                    0.046,
                    s * 0.77,
                    0.68, 0.43,
                    red
                );

                rb(
                    g,
                    0.175, 0.075, 0.014,
                    0.006,
                    s * 0.77,
                    0.68, 0.364,
                    silver
                );
            });

            /*
             * 헤드라이트와 테일램프.
             */

            [-1, 1].forEach(function (s) {
                rb(
                    g,
                    0.30, 0.105, 0.045,
                    0.023,
                    s * 0.40,
                    0.425, 1.084,
                    dark
                );

                rb(
                    g,
                    0.25, 0.063, 0.012,
                    0.005,
                    s * 0.40,
                    0.435, 1.11,
                    glow(0xd8f3ff, 0.75)
                );

                rb(
                    g,
                    0.31, 0.065, 0.018,
                    0.008,
                    s * 0.40,
                    0.465, -1.049,
                    glow(0xef3948, 0.7)
                );

                disk(
                    g,
                    0.066, 0.03,
                    s * 0.40,
                    0.25, -1.07,
                    silver, 12
                );

                disk(
                    g,
                    0.043, 0.01,
                    s * 0.40,
                    0.25, -1.087,
                    C.dark, 10
                );
            });

            /*
             * 전면 그릴.
             */

            rb(
                g,
                0.59, 0.12, 0.035,
                0.015,
                0, 0.29, 1.085,
                dark
            );

            for (let i = 0; i < 7; i++) {
                box(
                    g,
                    0.012, 0.085, 0.008,
                    -0.24 + i * 0.08,
                    0.29, 1.107,
                    silver
                );
            }

            /*
             * 뒤쪽 번호판.
             */

            box(
                g,
                0.30, 0.095, 0.012,
                0, 0.37, -1.06,
                C.ivory
            );

            const plate = label(
                g,
                "ride_car_plate",
                "WL 1759",
                0.28, 0.083,
                0, 0.37, -1.068,
                {
                    fg: "#34414a",
                    size: 45
                }
            );

            plate.rotation.y = PI;
        }
    );

    /* --------------------------------------------------------
     * rd_ufo — UFO
     *
     * sit
     * 방석 윗면 = 1.05
     * userData.fly = true
     *
     * 캐릭터가 돔 내부에 앉도록 충분한 높이 확보.
     * -------------------------------------------------------- */

    registerRide(
        "rd_ufo", "sit", 1.05,
        function (g) {
            g.userData.fly = true;

            const silver = metal(0xb6c3d1);
            const dark = plastic(0x394654);
            const blue = plastic(0x637e9c);

            /*
             * 접시형 본체.
             */

            lathe(
                g,
                [
                    [0, 0.30],
                    [0.32, 0.30],
                    [0.53, 0.38],
                    [0.90, 0.49],
                    [1.19, 0.66],
                    [1.28, 0.75],
                    [1.28, 0.81],
                    [1.17, 0.89],
                    [0.90, 0.98],
                    [0.66, 1.005],
                    [0, 1.005]
                ],
                0, 0, 0,
                silver,
                40, true
            );

            /*
             * 회전하는 외곽 라이트 링.
             */

            const ring = pivot(
                g, g,
                0, 0.78, 0,
                "spin", 0.65
            );

            const outerRing = torus(
                ring,
                1.252, 0.047,
                0, 0, 0,
                dark,
                6, 40
            );

            outerRing.rotation.x = -PI / 2;

            for (let i = 0; i < 12; i++) {
                const a = i * TAU / 12;

                const lamp = ball(
                    ring,
                    0.075, 0.045, 0.075,
                    Math.sin(a) * 1.254,
                    0.005,
                    Math.cos(a) * 1.254,
                    glow(
                        [
                            0x85dfff,
                            0xc6a1ff,
                            0xa4ebd5
                        ][i % 3],
                        0.8
                    ),
                    8
                );

                animated(
                    g, lamp,
                    "blink",
                    i * 0.52
                );
            }

            /*
             * 접시 상부 패널 이음매.
             */

            for (let i = 0; i < 8; i++) {
                const a = i * TAU / 8;

                const panel = group(g);

                panel.rotation.y = a;

                rod(
                    panel,
                    [0, 1.006, 0.69],
                    [0, 0.929, 1.03],
                    0.009,
                    metal(0x748491),
                    5
                );
            }

            /*
             * 조종석 바닥과 프레임.
             */

            cyl(
                g,
                0.70, 0.75, 0.055,
                0, 0.9775, 0,
                blue,
                28
            );

            seatPad(
                g,
                1.05,
                0.85, 0.67,
                0, -0.11,
                0x576d86,
                0.085
            );

            rb(
                g,
                0.81, 0.54, 0.18,
                0.074,
                0, 1.31, -0.43,
                leather(0x61758f),
                true, 2
            );

            [-1, 1].forEach(function (s) {
                rb(
                    g,
                    0.13, 0.12, 0.49,
                    0.040,
                    s * 0.46,
                    1.19, -0.02,
                    dark
                );

                rb(
                    g,
                    0.083, 0.018, 0.23,
                    0.006,
                    s * 0.46,
                    1.258, 0.03,
                    blue
                );

                for (let i = 0; i < 3; i++) {
                    cyl(
                        g,
                        0.018, 0.018, 0.01,
                        s * 0.46,
                        1.272,
                        -0.04 + i * 0.065,
                        glow(
                            [
                                0x76dbc0,
                                0xbba3ef,
                                0xf2ce89
                            ][i],
                            0.7
                        ),
                        8
                    );
                }
            });

            /*
             * 조종 패널.
             */

            const controls = group(
                g,
                0, 1.27, 0.47
            );

            controls.rotation.x = 0.33;

            rb(
                controls,
                0.78, 0.20, 0.21,
                0.055,
                0, 0, 0,
                dark
            );

            const uiTex = texture(
                "ride_ufo_controls",
                256, 128,
                function (ctx, w, h) {
                    ctx.fillStyle = "#172f42";
                    ctx.fillRect(0, 0, w, h);

                    ctx.strokeStyle = "#81e1dd";
                    ctx.lineWidth = 2;

                    for (let i = 1; i <= 3; i++) {
                        ctx.beginPath();
                        ctx.arc(
                            60, 65,
                            i * 15,
                            0, TAU
                        );
                        ctx.stroke();
                    }

                    ctx.beginPath();
                    ctx.moveTo(60, 65);
                    ctx.lineTo(92, 31);
                    ctx.stroke();

                    canvasText(
                        ctx,
                        "NAV SYSTEM",
                        180, 24,
                        14, "#a8e6e9"
                    );

                    canvasText(
                        ctx,
                        "READY",
                        180, 58,
                        23, "#9de2be"
                    );

                    for (let i = 0; i < 4; i++) {
                        ctx.fillStyle = "#4e7e88";
                        ctx.fillRect(
                            130, 83 + i * 9,
                            99 - i * 13, 4
                        );
                    }
                },
                { srgb: true }
            );

            const display = plane(
                controls,
                0.69, 0.145,
                0, 0.015, -0.108,
                mat(0xffffff, {
                    map: uiTex,
                    emissive: 0x284f60,
                    emissiveIntensity: 0.40
                })
            );

            display.rotation.y = PI;

            /*
             * 투명 돔.
             *
             * 돔 내부 좌석 1.05m 기준.
             * 앉은 치비 캐릭터가 충분히 들어가도록
             * 높이와 폭을 크게 확보.
             */

            const domeGeo = cachedGeo(
                "ride_ufo_dome",
                function () {
                    return new T.SphereGeometry(
                        1, 36, 18,
                        0, TAU,
                        0, PI / 2
                    );
                }
            );

            const dome = mesh(
                g,
                domeGeo,
                glass(0xc0e4f4, 0.14),
                0, 1.015, 0,
                false
            );

            dome.scale.set(
                1.01, 1.79, 1.01
            );

            dome.renderOrder = 20;
            dome.material.side = T.FrontSide;
            dome.material.depthWrite = false;
            dome.receiveShadow = false;

            /*
             * 돔 하단 금속 체결 링.
             */

            const domeBase = torus(
                g,
                1.01, 0.029,
                0, 1.015, 0,
                metal(0x8496a7),
                5, 36
            );

            domeBase.rotation.x = -PI / 2;

            /*
             * 하단 반중력 추진기.
             */

            lathe(
                g,
                [
                    [0, 0.24],
                    [0.20, 0.24],
                    [0.35, 0.29],
                    [0.40, 0.36],
                    [0.32, 0.40],
                    [0, 0.40]
                ],
                0, 0, 0,
                dark,
                24
            );

            const engineRing = torus(
                g,
                0.28, 0.035,
                0, 0.25, 0,
                glow(0x82dfff, 0.9),
                6, 24
            );

            engineRing.rotation.x = -PI / 2;

            ball(
                g,
                0.20, 0.08, 0.20,
                0, 0.235, 0,
                glow(0xa7e7ff, 0.75),
                12
            );

            /*
             * 반투명 추진광.
             */

            const exhaust = group(
                g, 0, 0.18, 0
            );

            animated(
                g, exhaust,
                "flame", 1
            );

            cyl(
                exhaust,
                0.22, 0.40, 0.31,
                0, -0.025, 0,
                mat(0x8acbe9, {
                    transparent: true,
                    opacity: 0.18,
                    emissive: 0x6bc8ed,
                    emissiveIntensity: 0.6,
                    depthWrite: false,
                    side: T.DoubleSide
                }),
                24, false, true
            );

            /*
             * 하부 에너지 링.
             */

            for (let i = 0; i < 3; i++) {
                const pulse = torus(
                    g,
                    0.30 + i * 0.15,
                    0.016,
                    0,
                    0.22 - i * 0.085,
                    0,
                    mat(0x91dafa, {
                        transparent: true,
                        opacity: 0.38 - i * 0.08,
                        emissive: 0x72bade,
                        emissiveIntensity: 0.55,
                        depthWrite: false
                    }),
                    4, 24
                );

                pulse.rotation.x = -PI / 2;

                animated(
                    g,
                    pulse,
                    "ripple",
                    i * 2
                );
            }

            /*
             * 안테나 2개.
             */

            [-1, 1].forEach(function (s) {
                rod(
                    g,
                    [s * 0.95, 0.88, -0.25],
                    [s * 1.06, 1.29, -0.30],
                    0.020,
                    silver, 8
                );

                const antenna = ball(
                    g,
                    0.055, 0.055, 0.055,
                    s * 1.06,
                    1.29, -0.30,
                    glow(0xbd9df8, 0.8),
                    8
                );

                animated(
                    g,
                    antenna,
                    "blink",
                    s < 0 ? 0 : PI
                );
            });
        }
    );

    /* ========================================================
     * D-07. 간단한 검증 유틸
     *
     * 개발자 콘솔에서 호출 가능.
     * 게임의 정상 실행 시 자동 호출하지 않음.
     * ======================================================== */

    const EXPECTED_RIDES = {
        rd_robovac: 0.14,
        rd_chair: 0.50,
        rd_skate: 0.14,
        rd_scooter: 0.16,
        rd_turtle: 0.50,
        rd_cart: 0.62,
        rd_bike: 0.72,
        rd_wheelchair: 0.52,
        rd_duck: 0.48,
        rd_panda: 0.92,
        rd_camel: 1.55,
        rd_horse: 1.18,
        rd_cat: 0.98,
        rd_moto: 0.72,
        rd_dino: 1.30,
        rd_hover: 0.38,
        rd_cloud: 0.62,
        rd_broom: 0.95,
        rd_unicorn: 1.18,
        rd_carpet: 0.62,
        rd_car: 0.38,
        rd_ufo: 1.05
    };

    const ANIM_KEYS = [
        "wheel",
        "leg",
        "knee",
        "crank",
        "spin",
        "cwave",
        "ripple",
        "twinkle",
        "blink",
        "flame",
        "bob",
        "paddle",
        "wag",
        "tseg",
        "hov"
    ];

    function disposeRideMaterials(g) {
        const disposed = new Set();

        g.traverse(function (obj) {
            if (!obj.isMesh || !obj.material) {
                return;
            }

            const list = Array.isArray(obj.material)
                ? obj.material
                : [obj.material];

            list.forEach(function (m) {
                if (!disposed.has(m)) {
                    disposed.add(m);
                    m.dispose();
                }
            });
        });

        /*
         * 공유 geometry / texture는 dispose하지 않음.
         */
    }

    window.RIDE2.debug = function () {
        const results = [];

        Object.keys(EXPECTED_RIDES).forEach(
            function (id) {
                let g = null;

                try {
                    g = makeRide(id);

                    if (!g) {
                        throw new Error("Missing builder");
                    }

                    g.updateMatrixWorld(true);

                    const bounds =
                        new T.Box3().setFromObject(g);

                    const size = bounds.getSize(
                        new T.Vector3()
                    );

                    const anim = g.userData.anim;

                    let invalid = 0;

                    anim.forEach(function (obj) {
                        const valid = ANIM_KEYS.some(
                            function (key) {
                                return Object.prototype
                                    .hasOwnProperty.call(
                                        obj.userData,
                                        key
                                    );
                            }
                        );

                        if (!valid) invalid++;
                    });

                    const foundFlags = new Set();

                    anim.forEach(function (obj) {
                        ANIM_KEYS.forEach(
                            function (key) {
                                if (
                                    Object.prototype
                                    .hasOwnProperty.call(
                                        obj.userData, key
                                    )
                                ) {
                                    foundFlags.add(key);
                                }
                            }
                        );
                    });

                    results.push({
                        id: id,
                        pose: g.userData.pose,
                        expectedSeat: EXPECTED_RIDES[id],
                        declaredSeat: g.userData.seat,
                        seatMetadataOK:
                            Math.abs(
                                EXPECTED_RIDES[id] -
                                g.userData.seat
                            ) < 0.0001,
                        width: size.x.toFixed(3),
                        height: size.y.toFixed(3),
                        depth: size.z.toFixed(3),
                        minY: bounds.min.y.toFixed(3),
                        triangles: U.triangles(g),
                        animCount: anim.length,
                        flags: Array.from(foundFlags)
                            .join(", "),
                        fly: !!g.userData.fly,
                        hover: !!g.userData.hover,
                        invalidAnim: invalid,
                        status: "OK"
                    });
                } catch (error) {
                    results.push({
                        id: id,
                        status: "ERROR",
                        error: String(error)
                    });
                } finally {
                    if (g) {
                        disposeRideMaterials(g);
                    }
                }
            }
        );

        console.table(results);

        return results;
    };

    /*
     * 수정한 가구 3종도 개별 확인 가능.
     */

    window.RIDE2.debugFixes = function () {
        const result = [];

        [
            "poster_go",
            "poster_cat",
            "jet"
        ].forEach(function (id) {
            let g = null;

            try {
                g = window.DECO2.make(id);

                if (!g) {
                    throw new Error("Missing DECO2 builder");
                }

                g.updateMatrixWorld(true);

                const size = new T.Box3()
                    .setFromObject(g)
                    .getSize(new T.Vector3());

                result.push({
                    id: id,
                    width: size.x.toFixed(3),
                    height: size.y.toFixed(3),
                    depth: size.z.toFixed(3),
                    triangles: U.triangles(g),
                    status: "OK"
                });
            } catch (error) {
                result.push({
                    id: id,
                    status: "ERROR",
                    error: String(error)
                });
            } finally {
                if (g) {
                    disposeRideMaterials(g);
                }
            }
        });

        console.table(result);

        return result;
    };

    /* ========================================================
     * PART D 종료
     *
     * [수정된 가구 3종]
     *
     * poster_go
     * poster_cat
     * jet
     *
     * [등록된 탈것 22종]
     *
     * ID               자세     좌석 높이
     * --------------------------------------------------------
     * rd_robovac       stand      0.14
     * rd_chair         sit        0.50
     * rd_skate         stand      0.14
     * rd_scooter       stand      0.16
     * rd_turtle        strad      0.50
     * rd_cart          sit        0.62
     * rd_bike          strad      0.72
     * rd_wheelchair    sit        0.52
     * rd_duck          sit        0.48
     * rd_panda         strad      0.92
     * rd_camel         strad      1.55
     * rd_horse         strad      1.18
     * rd_cat           strad      0.98
     * rd_moto          strad      0.72
     * rd_dino          strad      1.30
     * rd_hover         stand      0.38
     * rd_cloud         stand      0.62
     * rd_broom         strad      0.95
     * rd_unicorn       strad      1.18
     * rd_carpet        cross      0.62
     * rd_car           sit        0.38
     * rd_ufo           sit        1.05
     * --------------------------------------------------------
     *
     * [사용 예시]
     *
     * const ride = window.RIDE2.make("rd_car");
     * scene.add(ride);
     *
     * console.log(ride.userData.anim);
     *
     * [일괄 생성 검증]
     *
     * window.RIDE2.debug();
     * window.RIDE2.debugFixes();
     *
     * 위 debug는 모델 생성 오류, 삼각형 수, 바운딩박스,
     * 애니메이션 플래그와 좌석 메타데이터를 확인함.
     * 실제 방석 높이 및 캐릭터 메시 간섭을 자동으로
     * 검증하는 기능은 아님.
     *
     * [최종 코드 결합 순서]
     *
     * PART A
     * PART B
     * PART C
     * PART D
     *
     * 이미 생성된 기존 포스터 및 제트기 인스턴스는
     * register 덮어쓰기만으로 자동 변경되지 않으므로
     * 장면에서 제거 후 make(id)로 다시 생성해야 함.
     *
     * 텍스처와 지오메트리는 공유 캐시 사용.
     * 개별 객체 제거 시 공유 리소스 dispose 금지.
     *
     * rd_human / rd_piggy는 기존 사람 모델 유지.
     *
     * DECO2 / RIDE2 전체 제작 코드 종료.
     * ======================================================== */

})();