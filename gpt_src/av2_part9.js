/* ========================================================================
   월루 컴퍼니 — AV2 CHARACTER ENGINE
   PART 9 / 9 — ARTIFACTS & PETS + FINAL FIX

   Three.js r128
   외부 모델 / 이미지 / 라이브러리 사용 없음

   [FIX]
   01. hat_cap  : 야구모자 전면 챙 재제작
   02. hb_frank : 프랑켄 볼트 위치 및 크기 수정

   [ARTIFACTS — 13종]
   af_none      없음
   af_note      떠다니는 음표
   af_balloon   풍선
   af_coin      행운의 코인
   af_book      마법서
   af_drone     개인 드론
   af_orb       수정 구슬
   af_sword     떠다니는 검
   af_crown     미니 왕관
   af_snow      빙글 눈송이
   af_star      트리 꼭대기 별
   af_club      도깨비 방망이
   af_candle    유령 촛불

   [PETS — 13종]
   pt_none      없음
   pt_hamster   햄스터
   pt_slime     슬라임
   pt_cat       아기 고양이
   pt_dog       아기 강아지
   pt_bird      아기 새
   pt_penguin   아기 펭귄
   pt_ghost     꼬마 유령
   pt_dragon    아기 드래곤
   pt_reindeer  아기 루돌프
   pt_parrot    해적 앵무새
   pt_bat       아기 박쥐
   pt_pumpkin   꼬마 호박

   [적용]
   Part 1~8 뒤에 그대로 붙여 넣기.
   기존 hat_cap / hb_frank 레지스트리를 덮어씀.
   AV2.build / AV2.applyExtras 재교체 불필요.

   [애니메이션]
   bob / spinY / spin / flick / hop / flap / wag / opu

   별도 requestAnimationFrame 생성 없음.
   기존 게임 루프의 userData 규격 사용.

   [검증 범위]
   Part 1 소스와 spec_avatar2.md의 슬롯 및 좌표 규격 기준.
   실제 브라우저 통합 렌더링 및 애니메이션은 미검증.
   풍선 끈은 생성 시 손 위치를 기준으로 연결하며,
   움직이는 손에 대한 실시간 추적은 기본 루프 수정 없이 보장하지 않음.
   전체 캐릭터 4,000 triangles 목표는 추가 최적화 필요.

   ======================================================================== */

(function () {
    "use strict";

    const T = window.THREE;
    const AV2 = window.AV2;

    if (
        !T ||
        !AV2 ||
        !AV2.SLOT ||
        !AV2.HAT_UTIL ||
        !AV2.ACCESSORY_UTIL ||
        !AV2.FX_UTIL
    ) {
        throw new Error(
            "AV2 Part 9 requires Parts 1 through 8."
        );
    }

    const PI = Math.PI;
    const TAU = PI * 2;

    const U = AV2.HAT_UTIL;
    const A = AV2.ACCESSORY_UTIL;
    const F = AV2.FX_UTIL;

    const METAL = {
        phong: true,
        shine: 85,
        specular: "#FFF1CC"
    };

    const SILVER = {
        phong: true,
        shine: 80,
        specular: "#E9F5FF"
    };

    /* ====================================================================
       FIX 01 — HAT_CAP

       기존 야구모자 모델 완전 덮어쓰기.

       문제:
       기존 radial visor는 좌우로 넓게 펼쳐져
       카메라 각도에 따라 원형 챙처럼 보일 수 있었음.

       수정:
       - 머리를 감싸는 몸통과 앞챙을 완전히 분리
       - 뒤쪽 / 양옆으로 돌출되는 챙 제거
       - +Z 방향에만 타원형 앞챙 생성
       - 챙 중앙이 길고 양끝이 짧은 야구모자 실루엣
       - 중앙 앞패널의 로고
       - 6패널 봉제선
       - 뒤쪽 스냅백 스트랩
       ==================================================================== */

    function baseballBillGeometry(ctx) {
        return ctx.geo(
            "av2:p9:fix:baseball-bill",
            () => {
                const positions = [];
                const uvs = [];
                const indices = [];

                const segments = 20;

                for (let i = 0; i <= segments; i++) {
                    const u = i / segments;
                    const t = u * 2 - 1;

                    const x = t * 0.415;

                    const innerZ =
                        0.535 -
                        0.135 * t * t;

                    const extension =
                        0.405 *
                        Math.pow(
                            Math.max(0, 1 - t * t),
                            0.72
                        );

                    const outerZ =
                        innerZ +
                        Math.max(
                            0.014,
                            extension
                        );

                    const innerY =
                        -0.022 * t * t;

                    const outerY =
                        -0.045 -
                        0.075 * t * t;

                    /*
                     * 각 단면:
                     * 0 위쪽 안
                     * 1 위쪽 밖
                     * 2 아래쪽 안
                     * 3 아래쪽 밖
                     */

                    positions.push(
                        x, innerY, innerZ,
                        x, outerY, outerZ,
                        x, innerY - 0.038, innerZ,
                        x, outerY - 0.038, outerZ
                    );

                    uvs.push(
                        u, 0,
                        u, 1,
                        u, 0,
                        u, 1
                    );
                }

                for (let i = 0; i < segments; i++) {
                    const a = i * 4;
                    const b = a + 4;

                    // 위쪽
                    indices.push(
                        a, a + 1, b,
                        a + 1, b + 1, b
                    );

                    // 아래쪽
                    indices.push(
                        a + 2, b + 2, a + 3,
                        a + 3, b + 2, b + 3
                    );

                    // 앞쪽 두께
                    indices.push(
                        a + 1, a + 3, b + 1,
                        a + 3, b + 3, b + 1
                    );

                    // 몸통과 연결되는 안쪽
                    indices.push(
                        a, b, a + 2,
                        a + 2, b, b + 2
                    );
                }

                // 양쪽 끝 마감
                indices.push(
                    0, 2, 1,
                    1, 2, 3
                );

                const end = segments * 4;

                indices.push(
                    end, end + 1, end + 2,
                    end + 1, end + 3, end + 2
                );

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
                geo.computeBoundingBox();
                geo.computeBoundingSphere();

                return geo;
            }
        );
    }

    AV2.SLOT.hat.hat_cap = function (
        P, ch, ctx
    ) {
        const fit = U.headFit(ctx);

        ctx.hatFit = fit;

        const p = ctx.group(
            ctx.wear("hat", "head"),
            0, 0, 0,
            "hat_cap"
        );

        p.scale.set(
            fit.x,
            fit.y,
            fit.z
        );

        ctx.hatLayer = p;
        P.hatLayer = p;

        U.manageHair(
            ctx,
            {
                top: 0.46,
                side: 0.94,
                depth: 0.95,
                hideExtreme: true
            }
        );

        const navy = "#34547E";
        const dark = "#263C5A";

        const fabric = ctx.tex(
            "av2:p9:cap-fabric",
            (g, w, h) => {
                g.fillStyle = navy;
                g.fillRect(0, 0, w, h);

                ctx.grain(
                    g, w, h,
                    0.075, 963
                );
            },
            128, 128
        );

        const mat = ctx.mat(
            "#FFFFFF",
            {
                map: fabric
            }
        );

        /*
         * 모자 몸통.
         * 하단이 밖으로 튀어나오지 않도록
         * 별도의 원형 band를 사용하지 않습니다.
         */

        ctx.loft(
            p,
            mat,
            [
                [0.205, 0.530, 0.510],
                [0.250, 0.562, 0.546],
                [0.355, 0.568, 0.552],
                [0.475, 0.531, 0.515],
                [0.575, 0.421, 0.406],
                [0.648, 0.255, 0.248],
                [0.682, 0.020, 0.020]
            ],
            0, 0, 0,
            24
        );

        /*
         * 전면 앞챙.
         * 모든 정점의 z가 양수이므로
         * 뒤쪽 챙이 존재하지 않습니다.
         */

        const bill = ctx.mesh(
            p,
            baseballBillGeometry(ctx),
            dark,
            0, 0.245, 0,
            {
                side: T.DoubleSide
            }
        );

        bill.name = "baseball_front_bill";

        /*
         * 앞챙의 곡선형 봉제선.
         */

        [0.74, 0.87].forEach(fraction => {
            const points = [];

            for (let i = 0; i <= 16; i++) {
                const t =
                    (i / 16 * 2 - 1) *
                    0.94;

                const x = t * 0.415;

                const innerZ =
                    0.535 -
                    0.135 * t * t;

                const outerZ =
                    innerZ +
                    0.405 *
                    Math.pow(
                        1 - t * t,
                        0.72
                    );

                const y =
                    0.245 +
                    (-0.022 * t * t) *
                        (1 - fraction) +
                    (-0.045 - 0.075 * t * t) *
                        fraction +
                    0.005;

                points.push([
                    x,
                    y,
                    innerZ +
                        (outerZ - innerZ) *
                        fraction
                ]);
            }

            ctx.tube(
                p,
                "#5E7797",
                points,
                0.004,
                16, 4
            );
        });

        /*
         * 모자 패널 봉제선.
         */

        for (let i = 0; i < 6; i++) {
            const a =
                TAU * (i + 0.5) / 6;

            const points = [
                [0.555, 0.265, 0.541],
                [0.566, 0.355, 0.553],
                [0.524, 0.476, 0.514],
                [0.414, 0.578, 0.405],
                [0.248, 0.650, 0.247],
                [0.014, 0.685, 0.014]
            ].map(v => [
                Math.sin(a) * v[0],
                v[1],
                Math.cos(a) * v[2]
            ]);

            ctx.tube(
                p,
                "#526C8F",
                points,
                0.005,
                10, 4
            );
        }

        ctx.ell(
            p,
            dark,
            0, 0.687, 0,
            0.046,
            0.023,
            0.046,
            8, 5
        );

        /*
         * 전면 월루 컴퍼니 초승달 로고.
         */

        U.decal(
            ctx,
            p,
            "p9-cap-logo",
            (g, w, h) => {
                g.clearRect(0, 0, w, h);

                g.fillStyle = "#FFF0D0";

                g.beginPath();
                g.arc(59, 60, 40, 0, TAU);
                g.fill();

                g.globalCompositeOperation =
                    "destination-out";

                g.beginPath();
                g.arc(77, 44, 35, 0, TAU);
                g.fill();

                g.globalCompositeOperation =
                    "source-over";

                g.fillStyle = "#FFF0D0";

                g.beginPath();
                g.moveTo(99, 21);
                g.lineTo(103, 34);
                g.lineTo(116, 38);
                g.lineTo(103, 42);
                g.lineTo(99, 55);
                g.lineTo(95, 42);
                g.lineTo(82, 38);
                g.lineTo(95, 34);
                g.closePath();
                g.fill();
            },
            0, 0.425, 0.554,
            0.205, 0.205,
            {
                rx: -0.22
            }
        );

        /*
         * 뒤쪽 스냅백 스트랩.
         * 챙이 아니라 얇은 조절 장치만 배치.
         */

        const rear = ctx.group(
            p,
            0, 0.253, -0.548
        );

        rear.rotation.y = PI;

        ctx.roundBox(
            rear,
            dark,
            0, 0, 0,
            0.276, 0.056, 0.025,
            0.006
        );

        for (let i = 0; i < 5; i++) {
            ctx.sphere(
                rear,
                "#768BA9",
                -0.085 + i * 0.040,
                0, 0.015,
                0.008,
                6, 4
            );
        }

        ctx.roundBox(
            rear,
            "#A2ACB7",
            0.131, 0, 0.015,
            0.035, 0.066, 0.023,
            0.005,
            SILVER
        );

        ctx.hatBounds = U.localBounds(p);

        ctx.hatTop =
            ctx.hatBounds.max.y;

        ctx.hatAnchors = {
            top: [
                0, ctx.hatTop, 0
            ],

            band: [
                0, 0.46 * fit.y, 0
            ],

            front: [
                0,
                0.42 * fit.y,
                0.555 * fit.z
            ],

            left: [
                -0.565 * fit.x,
                0.36 * fit.y,
                0
            ],

            right: [
                0.565 * fit.x,
                0.36 * fit.y,
                0
            ]
        };

        P.hatAnchors = ctx.hatAnchors;
    };

    /* ====================================================================
       FIX 02 — HB_FRANK

       프랑켄슈타인 목 볼트.

       기존 모델은 목과 머리, 어깨가 겹치는 영역에 위치하여
       대부분의 볼트가 캐릭터 내부에 가려질 수 있었음.

       수정:
       - head의 실제 위치와 크기에서 목 높이 계산
       - 머리 아래쪽 측면 폭에 따라 볼트 길이 보정
       - 정면에서도 보이도록 약간 앞쪽 배치
       - 금속 와셔 / 나사산 / 큰 육각 볼트 머리
       - 목 중앙이 아니라 양옆으로 확실히 돌출
       ==================================================================== */

    AV2.SLOT.band.hb_frank = function (
        P, ch, ctx
    ) {
        const p = ctx.group(
            ctx.wear("band", "chest"),
            0, 0, 0,
            "hb_frank"
        );

        const fit = U.headFit(ctx);

        const hs =
            Math.abs(P.head.scale.y) || 1;

        const headBottom =
            P.head.position.y -
            0.55 * fit.y * hs;

        const y = Math.max(
            0.565,
            headBottom + 0.045
        );

        const neckX = 0.136;

        const length = Math.max(
            0.255,
            0.25 * fit.x * hs
        );

        [-1, 1].forEach(s => {
            const g = ctx.group(
                p,
                s * neckX,
                y,
                0.155
            );

            /*
             * 볼트의 로컬 +Y축을 목 바깥쪽으로.
             */

            g.rotation.z =
                -s * PI / 2;

            // 목에 닿는 받침 와셔
            ctx.cyl(
                g,
                "#596775",
                0, 0.035, 0,
                0.083, 0.083,
                0.055,
                12,
                SILVER
            );

            ctx.cyl(
                g,
                "#A7B5C1",
                0, 0.066, 0,
                0.076, 0.076,
                0.024,
                12,
                SILVER
            );

            // 밖으로 돌출되는 나사 몸체
            ctx.cyl(
                g,
                "#B3C3D0",
                0,
                length * 0.53,
                0,
                0.048,
                0.048,
                length * 0.77,
                10,
                SILVER
            );

            // 나사산
            for (let i = 0; i < 4; i++) {
                U.horizontalTorus(
                    ctx,
                    g,
                    "#617180",
                    0,
                    0.086 +
                        i * length * 0.145,
                    0,
                    0.050,
                    0.008,
                    1,
                    12,
                    SILVER
                );
            }

            // 큰 육각 볼트 머리
            ctx.cyl(
                g,
                "#8E9FAC",
                0, length, 0,
                0.092,
                0.092,
                0.091,
                6,
                SILVER
            );

            ctx.cyl(
                g,
                "#CED8E1",
                0,
                length + 0.046,
                0,
                0.078,
                0.090,
                0.016,
                6,
                SILVER
            );

            // 끝부분 나사 홈
            ctx.box(
                g,
                "#4D5B68",
                0,
                length + 0.055,
                0,
                0.120,
                0.007,
                0.019
            );

            /*
             * 정면에서 볼트 구분이 잘 되도록
             * 외측에 작은 광택면 추가.
             */

            ctx.ell(
                g,
                "#E1EAF1",
                0.025,
                length - 0.009,
                0.076,
                0.022,
                0.034,
                0.007,
                7, 4,
                SILVER
            );
        });
    };

    /* ====================================================================
       01. PART 9 REGISTRIES
       ==================================================================== */

    const ART = AV2.SLOT.art =
        AV2.SLOT.art ||
        Object.create(null);

    const PET = AV2.SLOT.pet =
        AV2.SLOT.pet ||
        Object.create(null);

    const INFO = AV2.FINAL_ITEM_INFO =
        Object.create(null);

    const noop = function () {};

    function register(slot, id, name, painter) {
        const registry =
            slot === "art"
                ? ART
                : PET;

        registry[id] = painter;

        INFO[id] = {
            slot,
            id,
            name
        };
    }

    function ell(
        ctx, p, color,
        x, y, z,
        rx, ry, rz,
        options = {}
    ) {
        return ctx.ell(
            p, color,
            x, y, z,
            rx, ry, rz,
            10, 7,
            options
        );
    }

    function ball(
        ctx, p, color,
        x, y, z,
        r,
        options = {}
    ) {
        return ctx.sphere(
            p, color,
            x, y, z,
            r,
            9, 6,
            options
        );
    }

    function tiny(
        ctx, p, color,
        x, y, z,
        r,
        options = {}
    ) {
        return ctx.sphere(
            p, color,
            x, y, z,
            r,
            6, 4,
            options
        );
    }

    function tube(
        ctx, p, color,
        points,
        radius = 0.010,
        segments = 8,
        options = {}
    ) {
        return ctx.tube(
            p, color,
            points,
            radius,
            segments,
            5,
            options
        );
    }

    function star(
        ctx, p, color,
        x, y, z,
        radius,
        inner = radius * 0.46,
        depth = 0.035,
        options = {}
    ) {
        return ctx.patch(
            p, color,
            A.starPoints(
                radius,
                inner,
                5
            ),
            x, y, z,
            depth,
            options
        );
    }

    function glow(
        ctx,
        color,
        intensity = 0.65
    ) {
        return {
            emissive: color,
            emissiveIntensity:
                intensity,
            phong: true,
            shine: 45
        };
    }

    /* ====================================================================
       02. ARTIFACT ATTACHMENT

       루트 g 기준 머리 옆에 장착.

       요청서의 (0.55, 2.3, 0) 근처를 기준으로,
       실제 머리 반지름과 아티팩트 크기를 고려하여
       중심 위치를 바깥쪽으로 조정합니다.

       mount : 위치 및 체형 보정
       bob   : 출렁이는 애니메이션
       model : 회전 애니메이션
       ==================================================================== */

    function artifactRoot(
        P, ch, ctx,
        id,
        config = {}
    ) {
        const ht =
            Number(ch.ht) || 1;

        const hs =
            Number(ch.hs) || 1;

        const fit =
            ctx.hatFit ||
            U.headFit(ctx);

        const radius =
            config.radius || 0.20;

        const x =
            Math.max(
                0.79,
                0.55 * hs * ht * fit.x +
                    radius + 0.09
            );

        const y =
            config.y == null
                ? ht * (
                    1.75 +
                    0.50 * hs
                )
                : config.y * ht;

        const root = ctx.group(
            ctx.wear("art", "g"),
            config.side === -1
                ? -x
                : x,
            y,
            config.z == null
                ? 0.05
                : config.z,
            id
        );

        const bob = ctx.group(
            root,
            0, 0, 0,
            "artifact_bob"
        );

        if (config.bob !== false) {
            bob.userData.bob = 1;
        }

        const model = ctx.group(
            bob,
            0, 0, 0,
            "artifact_model"
        );

        if (config.spin) {
            model.userData.spin = 1;
        } else if (
            config.spinY !== false
        ) {
            model.userData.spinY =
                config.spinY == null
                    ? 0.5
                    : config.spinY;
        }

        P.artifact = root;
        P.art = root;

        return {
            root,
            bob,
            model
        };
    }

    register(
        "art",
        "af_none",
        "없음",
        noop
    );

    /* ====================================================================
       03. AF_NOTE — 떠다니는 음표

       보라색 입체 음표.
       둥근 음표 머리, 곡선형 깃발, 작은 반짝이.
       ==================================================================== */

    register(
        "art",
        "af_note",
        "떠다니는 음표",
        function (P, ch, ctx) {
            const p = artifactRoot(
                P, ch, ctx,
                "af_note",
                {
                    spinY: 0.65,
                    radius: 0.19
                }
            ).model;

            const purple = "#AA83DF";

            const head = ell(
                ctx,
                p,
                purple,
                -0.072, -0.155, 0,
                0.119,
                0.078,
                0.059,
                glow("#7251C7", 0.26)
            );

            head.rotation.z = 0.35;

            ctx.roundBox(
                p,
                purple,
                0.035, 0.045, 0,
                0.045,
                0.405,
                0.067,
                0.010,
                METAL
            );

            ctx.patch(
                p,
                "#BDA1F3",
                [
                    [-0.020, 0.200],
                    [0.035, 0.205],
                    [0.102, 0.145],
                    [0.171, 0.078],
                    [0.164, -0.010],
                    [0.128, -0.055],
                    [0.142, 0.041],
                    [0.070, 0.100],
                    [-0.020, 0.125]
                ],
                0.035, 0, -0.027,
                0.055,
                METAL
            );

            ell(
                ctx,
                p,
                "#E9DAFF",
                -0.105, -0.121, 0.049,
                0.040, 0.016, 0.008
            );

            const sparkle = ctx.mesh(
                p,
                F.sparkleGeometry(
                    ctx, 0.050
                ),
                F.fxMaterial(
                    ctx,
                    "#F4DFFF",
                    0.85,
                    {},
                    true
                ),
                -0.18, 0.16, 0.05
            );

            sparkle.userData.zap = 0.8;
        }
    );

    /* ====================================================================
       04. AF_BALLOON — 풍선

       분홍색 하트 풍선.
       하단 매듭과 손으로 이어지는 끈.

       풍선은 다른 아티팩트와 달리 위치 회전을 하지 않음.
       끈이 풍선과 분리되는 현상을 방지.
       ==================================================================== */

    register(
        "art",
        "af_balloon",
        "풍선",
        function (P, ch, ctx) {
            const art = artifactRoot(
                P, ch, ctx,
                "af_balloon",
                {
                    radius: 0.24,
                    y: 2.43,
                    spinY: false,
                    bob: false,
                    z: 0.12
                }
            );

            const p = art.model;

            const red = "#ED7195";

            const left = ell(
                ctx, p, red,
                -0.105, 0.100, 0,
                0.145, 0.172, 0.125,
                METAL
            );

            left.rotation.z = 0.35;

            const right = ell(
                ctx, p, red,
                0.105, 0.100, 0,
                0.145, 0.172, 0.125,
                METAL
            );

            right.rotation.z = -0.35;

            F.tapered(
                ctx,
                p,
                red,
                [
                    [0, 0.085, 0],
                    [0, -0.045, 0],
                    [0, -0.155, 0],
                    [0, -0.220, 0]
                ],
                [
                    0.175,
                    0.159,
                    0.081,
                    0.018
                ],
                10, 12,
                METAL
            );

            ctx.ell(
                p,
                "#FFD7E1",
                -0.130,
                0.153,
                0.104,
                0.045,
                0.078,
                0.010,
                9, 6
            ).rotation.z = 0.38;

            ctx.cyl(
                p,
                "#C84970",
                0, -0.240, 0,
                0.016,
                0.043,
                0.045,
                8
            );

            /*
             * 실제 손의 월드 위치를 루트 g의
             * 로컬 좌표로 변환하여 끈 생성.
             */

            P.g.updateMatrixWorld(true);

            const hand = P.handR ||
                P.armR;

            const end = hand
                ? P.g.worldToLocal(
                    hand.localToWorld(
                        new T.Vector3(
                            0, -0.035, 0.075
                        )
                    )
                )
                : new T.Vector3(
                    0.42, 0.68, 0.10
                );

            const start = art.root.position
                .clone()
                .add(
                    new T.Vector3(
                        0, -0.265, 0
                    )
                );

            const stringPoints = [
                [start.x, start.y, start.z],

                [
                    start.x + 0.035,
                    start.y - 0.25,
                    start.z + 0.02
                ],

                [
                    (start.x + end.x) * 0.5 +
                        0.12,
                    (start.y + end.y) * 0.5,
                    (start.z + end.z) * 0.5 +
                        0.14
                ],

                [
                    end.x + 0.11,
                    end.y + 0.27,
                    end.z + 0.04
                ],

                [end.x, end.y, end.z]
            ];

            const string = tube(
                ctx,
                ctx.wear("art", "g"),
                "#B7A0A7",
                stringPoints,
                0.008,
                18
            );

            string.name = "balloon_string";

            tiny(
                ctx,
                P.handR || P.g,
                "#D9799A",
                0, -0.035, 0.075,
                0.018
            );
        }
    );

    /* ====================================================================
       05. AF_COIN — 행운의 코인

       금색 동전, 양면 네잎클로버,
       실제 두께와 톱니 테두리.
       ==================================================================== */

    function coinTexture(ctx) {
        return ctx.tex(
            "av2:p9:lucky-coin",
            (g, w, h) => {
                const cx = w / 2;
                const cy = h / 2;

                const grad =
                    g.createLinearGradient(
                        0, 0, w, h
                    );

                grad.addColorStop(
                    0, "#FFF1B0"
                );

                grad.addColorStop(
                    0.5, "#D6A543"
                );

                grad.addColorStop(
                    1, "#FBE097"
                );

                g.fillStyle = grad;
                g.fillRect(0, 0, w, h);

                g.strokeStyle = "#B48937";
                g.lineWidth = 3;

                g.beginPath();
                g.arc(
                    cx, cy,
                    w * 0.43,
                    0, TAU
                );
                g.stroke();

                g.fillStyle = "#AB7A29";

                for (let i = 0; i < 4; i++) {
                    const a =
                        PI / 4 +
                        i * PI / 2;

                    g.save();
                    g.translate(cx, cy);
                    g.rotate(a);

                    g.beginPath();
                    g.ellipse(
                        0, -17,
                        15, 20,
                        0, 0, TAU
                    );
                    g.fill();

                    g.restore();
                }

                g.strokeStyle = "#AB7A29";
                g.lineWidth = 6;

                g.beginPath();
                g.moveTo(cx, cy);
                g.quadraticCurveTo(
                    cx + 12, cy + 18,
                    cx - 4, cy + 33
                );
                g.stroke();

                g.fillStyle = "#FFF0AE";

                for (let i = 0; i < 16; i++) {
                    const a = TAU * i / 16;

                    g.beginPath();
                    g.arc(
                        cx +
                            Math.cos(a) * w * 0.39,
                        cy +
                            Math.sin(a) * w * 0.39,
                        1.7,
                        0, TAU
                    );
                    g.fill();
                }
            },
            128, 128
        );
    }

    register(
        "art",
        "af_coin",
        "행운의 코인",
        function (P, ch, ctx) {
            const p = artifactRoot(
                P, ch, ctx,
                "af_coin",
                {
                    spinY: 1.7,
                    radius: 0.21
                }
            ).model;

            const coin = ctx.cyl(
                p,
                "#D6A342",
                0, 0, 0,
                0.193,
                0.193,
                0.055,
                32,
                METAL
            );

            coin.rotation.x = PI / 2;

            const geo = ctx.geo(
                "av2:p9:coin-face",
                () => new T.CircleGeometry(
                    0.175, 28
                )
            );

            const mat = ctx.mat(
                "#FFFFFF",
                {
                    map: coinTexture(ctx),
                    ...METAL
                }
            );

            [-1, 1].forEach(s => {
                const face = ctx.mesh(
                    p,
                    geo,
                    mat,
                    0, 0, s * 0.029
                );

                if (s < 0) {
                    face.rotation.y = PI;
                }

                ctx.torus(
                    p,
                    "#FFE0A0",
                    0, 0, s * 0.029,
                    0.179,
                    0.011,
                    5, 28,
                    METAL
                );
            });

            for (let i = 0; i < 20; i++) {
                const a = TAU * i / 20;

                const ridge = ctx.box(
                    p,
                    "#B88B35",
                    Math.sin(a) * 0.193,
                    Math.cos(a) * 0.193,
                    0,
                    0.012,
                    0.010,
                    0.042,
                    METAL
                );

                ridge.rotation.z = -a;
            }
        }
    );

    /* ====================================================================
       06. AF_BOOK — 마법서

       펼쳐진 남색 마법서.
       황금 모서리, 책등, 실제 펼쳐진 페이지,
       발광 마법 문양과 공중의 작은 별.
       ==================================================================== */

    function magicPageTexture(ctx, side) {
        return ctx.tex(
            "av2:p9:magic-page:" + side,
            (g, w, h) => {
                g.fillStyle = "#F7EDCE";
                g.fillRect(0, 0, w, h);

                g.strokeStyle = "#D1B986";
                g.lineWidth = 2;

                g.strokeRect(
                    9, 9, w - 18, h - 18
                );

                const cx = w / 2;
                const cy = h * 0.37;

                g.strokeStyle = "#AD9165";
                g.lineWidth = 1.4;

                [0.25, 0.19].forEach(r => {
                    g.beginPath();
                    g.arc(
                        cx, cy, w * r,
                        0, TAU
                    );
                    g.stroke();
                });

                g.beginPath();

                for (let i = 0; i < 6; i++) {
                    const a =
                        -PI / 2 +
                        i * PI * 2 / 3;

                    const x =
                        cx + Math.cos(a) *
                            w * 0.22;

                    const y =
                        cy + Math.sin(a) *
                            w * 0.22;

                    if (i === 0) {
                        g.moveTo(x, y);
                    } else {
                        g.lineTo(x, y);
                    }
                }

                g.stroke();

                g.fillStyle = "#BBA779";

                for (let i = 0; i < 7; i++) {
                    g.fillRect(
                        19,
                        h * 0.64 + i * 9,
                        w - 38 -
                            (i % 3) * 12,
                        2
                    );
                }
            },
            128, 192
        );
    }

    register(
        "art",
        "af_book",
        "마법서",
        function (P, ch, ctx) {
            const p = artifactRoot(
                P, ch, ctx,
                "af_book",
                {
                    spinY: 0.45,
                    radius: 0.28
                }
            ).model;

            const book = ctx.group(
                p,
                0, -0.02, 0
            );

            book.rotation.x = 0.35;

            const navy = "#33446B";
            const gold = "#CBA65C";

            ctx.roundBox(
                book,
                "#293858",
                0, 0, 0,
                0.075,
                0.355,
                0.095,
                0.013
            );

            [-1, 1].forEach(s => {
                const leaf = ctx.group(
                    book,
                    s * 0.018,
                    0, 0
                );

                leaf.rotation.y =
                    -s * 0.33;

                const x = s * 0.125;

                ctx.roundBox(
                    leaf,
                    navy,
                    x, 0, -0.025,
                    0.259,
                    0.365,
                    0.045,
                    0.010
                );

                ctx.roundBox(
                    leaf,
                    "#E3D6B1",
                    x, 0, 0.017,
                    0.237,
                    0.337,
                    0.055,
                    0.009
                );

                for (let i = 0; i < 3; i++) {
                    ctx.box(
                        leaf,
                        "#CAB991",
                        x,
                        -0.169 -
                            i * 0.001,
                        i * 0.012,
                        0.225,
                        0.003,
                        0.005
                    );
                }

                ctx.mesh(
                    leaf,
                    ctx.geo(
                        "av2:p9:book-page",
                        () =>
                            new T.PlaneGeometry(
                                0.225,
                                0.322
                            )
                    ),
                    ctx.mat(
                        "#FFFFFF",
                        {
                            map:
                                magicPageTexture(
                                    ctx, s
                                ),
                            emissive:
                                "#FFDF94",
                            emissiveIntensity:
                                0.18
                        }
                    ),
                    x, 0, 0.046
                );

                [-1, 1].forEach(v => {
                    ctx.roundBox(
                        leaf,
                        gold,
                        s * 0.237,
                        v * 0.157,
                        -0.003,
                        0.035,
                        0.042,
                        0.058,
                        0.004,
                        METAL
                    );
                });

                ctx.box(
                    leaf,
                    gold,
                    s * 0.237,
                    0,
                    -0.050,
                    0.010,
                    0.290,
                    0.007,
                    METAL
                );
            });

            /*
             * 책갈피 리본.
             */

            ctx.patch(
                book,
                "#B74659",
                [
                    [-0.022, 0.065],
                    [0.022, 0.065],
                    [0.022, -0.075],
                    [0, -0.052],
                    [-0.022, -0.075]
                ],
                0.028,
                -0.190,
                0.054,
                0.004
            );

            /*
             * 책 위에 부유하는 마법 빛.
             */

            const magic = ctx.group(
                p,
                0, 0.255, 0.045
            );

            magic.userData.spinY = 1.2;

            U.horizontalTorus(
                ctx,
                magic,
                F.fxMaterial(
                    ctx,
                    "#9DE6FF",
                    0.72,
                    {},
                    true
                ),
                0, 0, 0,
                0.125,
                0.009,
                1,
                20
            ).userData.opu = 0.72;

            for (let i = 0; i < 4; i++) {
                const a = TAU * i / 4;

                const mesh = ctx.mesh(
                    magic,
                    F.sparkleGeometry(
                        ctx, 0.040
                    ),
                    F.fxMaterial(
                        ctx,
                        "#C3EDFF",
                        0.85,
                        {},
                        true
                    ),
                    Math.cos(a) * 0.12,
                    0.060 +
                        (i % 2) * 0.045,
                    Math.sin(a) * 0.12
                );

                mesh.userData.zap =
                    i * 1.4;
            }
        }
    );

    /* ====================================================================
       07. AF_DRONE — 개인 드론

       4축 드론.
       둥근 흰색 본체, 카메라, LED,
       4개의 독립 회전 프로펠러.
       ==================================================================== */

    register(
        "art",
        "af_drone",
        "개인 드론",
        function (P, ch, ctx) {
            const p = artifactRoot(
                P, ch, ctx,
                "af_drone",
                {
                    radius: 0.35,
                    spinY: 0.25
                }
            ).model;

            const white = "#DEE6EC";
            const dark = "#3A4858";

            ctx.roundBox(
                p,
                white,
                0, 0, 0,
                0.285,
                0.125,
                0.270,
                0.040,
                SILVER
            );

            ctx.roundBox(
                p,
                dark,
                0, -0.048, 0.015,
                0.225,
                0.050,
                0.215,
                0.015
            );

            ell(
                ctx,
                p,
                "#637A90",
                0, -0.073, 0.104,
                0.075,
                0.065,
                0.052
            );

            ell(
                ctx,
                p,
                "#172B3D",
                0, -0.071, 0.151,
                0.045,
                0.043,
                0.024,
                SILVER
            );

            tiny(
                ctx, p,
                "#9DE8F7",
                -0.013, -0.053, 0.172,
                0.012
            );

            [-1, 1].forEach(s => {
                [-1, 1].forEach(v => {
                    const x = s * 0.218;
                    const z = v * 0.205;

                    ctx.link(
                        p,
                        "#7F92A3",
                        [
                            s * 0.083,
                            -0.002,
                            v * 0.075
                        ],
                        [
                            x,
                            0.010,
                            z
                        ],
                        0.029,
                        8,
                        SILVER
                    );

                    ctx.cyl(
                        p,
                        dark,
                        x, 0.016, z,
                        0.050,
                        0.045,
                        0.083,
                        10
                    );

                    const prop = ctx.group(
                        p,
                        x, 0.075, z,
                        "drone_propeller"
                    );

                    prop.userData.spin = 1;

                    ctx.cyl(
                        prop,
                        "#657789",
                        0, 0, 0,
                        0.025,
                        0.025,
                        0.024,
                        8
                    );

                    for (let i = 0; i < 2; i++) {
                        const blade = ctx.group(
                            prop
                        );

                        blade.rotation.y =
                            i * PI;

                        const mesh = ctx.patch(
                            blade,
                            "#465568",
                            [
                                [-0.018, 0],
                                [0.020, 0],
                                [0.042, 0.085],
                                [0.026, 0.119],
                                [-0.009, 0.103]
                            ],
                            0, 0, 0,
                            0.010
                        );

                        mesh.rotation.x =
                            PI / 2;
                    }

                    ctx.torus(
                        prop,
                        "#C6E5F4",
                        0, 0, 0,
                        0.105,
                        0.004,
                        4, 20,
                        {
                            transparent: true,
                            opacity: 0.30,
                            depthWrite: false
                        }
                    ).rotation.x = PI / 2;

                    ball(
                        ctx,
                        p,
                        v > 0
                            ? "#67E8D5"
                            : "#ED7B76",
                        x,
                        -0.026,
                        z,
                        0.018,
                        glow(
                            v > 0
                                ? "#24D2AE"
                                : "#D94143",
                            0.85
                        )
                    );
                });
            });

            ctx.roundBox(
                p,
                "#79D5DF",
                0, 0.063, 0,
                0.095,
                0.008,
                0.036,
                0.002,
                glow("#4EB9CD")
            );
        }
    );

    /* ====================================================================
       08. AF_ORB — 수정 구슬

       반투명한 청보라 수정구.
       내부 결정, 금속 고리와 빛나는 중심부.
       ==================================================================== */

    register(
        "art",
        "af_orb",
        "수정 구슬",
        function (P, ch, ctx) {
            const p = artifactRoot(
                P, ch, ctx,
                "af_orb",
                {
                    radius: 0.23,
                    spinY: 0.6
                }
            ).model;

            const core = ctx.group(p);

            core.userData.spinY = -1.1;

            U.gem(
                ctx,
                core,
                "#A7DAFF",
                0, 0, 0,
                0.102,
                1.55
            );

            const light = ball(
                ctx,
                core,
                "#D5C9FF",
                0, 0, 0,
                0.077,
                glow("#A080FF", 0.9)
            );

            light.renderOrder = 2;

            const shell = ctx.ell(
                p,
                "#9CB5F0",
                0, 0, 0,
                0.183,
                0.183,
                0.183,
                16, 10,
                {
                    transparent: true,
                    opacity: 0.29,
                    depthWrite: false,
                    phong: true,
                    shine: 100,
                    specular: "#FFFFFF"
                }
            );

            shell.renderOrder = 5;

            ell(
                ctx,
                p,
                "#E8F3FF",
                -0.062, 0.076, 0.145,
                0.034,
                0.055,
                0.007,
                {
                    transparent: true,
                    opacity: 0.75,
                    depthWrite: false
                }
            ).rotation.z = -0.35;

            [-1, 1].forEach(s => {
                const ring = ctx.torus(
                    p,
                    "#CDB777",
                    0, 0, 0,
                    0.205,
                    0.012,
                    5, 26,
                    METAL
                );

                ring.rotation.x =
                    PI / 2 + s * 0.47;

                ring.rotation.y =
                    s * 0.28;
            });

            for (let i = 0; i < 3; i++) {
                const a = TAU * i / 3;

                const mesh = ctx.mesh(
                    p,
                    F.sparkleGeometry(
                        ctx, 0.035
                    ),
                    F.fxMaterial(
                        ctx,
                        "#EDF2FF",
                        0.85,
                        {},
                        true
                    ),
                    Math.cos(a) * 0.255,
                    Math.sin(a) * 0.20,
                    0.035
                );

                mesh.userData.zap = i * 1.5;
            }
        }
    );

    /* ====================================================================
       09. AF_SWORD — 떠다니는 검

       판타지 장식용 미니 검.
       은색 칼날, 중앙 능선, 금색 가드,
       보라색 보석과 가죽 손잡이.
       ==================================================================== */

    function swordBladeGeometry(ctx) {
        return ctx.geo(
            "av2:p9:sword-blade",
            () => {
                const positions = [
                    -0.055, -0.115, 0,
                    0, -0.115, 0.034,
                    0.055, -0.115, 0,
                    0, -0.115, -0.034,

                    -0.047, 0.210, 0,
                    0, 0.210, 0.029,
                    0.047, 0.210, 0,
                    0, 0.210, -0.029,

                    0, 0.330, 0
                ];

                const indices = [
                    0, 1, 5, 0, 5, 4,
                    1, 2, 6, 1, 6, 5,
                    2, 3, 7, 2, 7, 6,
                    3, 0, 4, 3, 4, 7,

                    4, 5, 8,
                    5, 6, 8,
                    6, 7, 8,
                    7, 4, 8,

                    0, 3, 2,
                    0, 2, 1
                ];

                const geo = new T.BufferGeometry();

                geo.setAttribute(
                    "position",
                    new T.Float32BufferAttribute(
                        positions, 3
                    )
                );

                geo.setIndex(indices);

                const flat =
                    geo.toNonIndexed();

                flat.computeVertexNormals();
                flat.computeBoundingSphere();

                return flat;
            }
        );
    }

    register(
        "art",
        "af_sword",
        "떠다니는 검",
        function (P, ch, ctx) {
            const p = artifactRoot(
                P, ch, ctx,
                "af_sword",
                {
                    radius: 0.19,
                    spinY: 0.65
                }
            ).model;

            const g = ctx.group(p);

            g.rotation.z = -0.22;

            ctx.mesh(
                g,
                swordBladeGeometry(ctx),
                "#BCD0E2",
                0, 0, 0,
                {
                    ...SILVER,
                    flatShading: true,
                    side: T.DoubleSide
                }
            );

            ctx.box(
                g,
                "#E5F2FF",
                0, 0.044, 0.034,
                0.010,
                0.270,
                0.007,
                SILVER
            );

            ctx.patch(
                g,
                "#DBAF52",
                [
                    [-0.165, 0.035],
                    [-0.102, -0.010],
                    [-0.043, 0.012],
                    [0.043, 0.012],
                    [0.102, -0.010],
                    [0.165, 0.035],
                    [0.132, -0.050],
                    [0.057, -0.063],
                    [-0.057, -0.063],
                    [-0.132, -0.050]
                ],
                0, -0.115, -0.025,
                0.050,
                METAL
            );

            ctx.cyl(
                g,
                "#504451",
                0, -0.242, 0,
                0.030,
                0.031,
                0.175,
                10
            );

            for (let i = 0; i < 6; i++) {
                U.horizontalTorus(
                    ctx,
                    g,
                    "#A78769",
                    0,
                    -0.170 - i * 0.025,
                    0,
                    0.031,
                    0.004,
                    1,
                    12
                );
            }

            ball(
                ctx, g,
                "#D8AB52",
                0, -0.347, 0,
                0.044,
                METAL
            );

            [-1, 1].forEach(s => {
                U.gem(
                    ctx,
                    g,
                    "#B294F0",
                    0, -0.126,
                    s * 0.039,
                    0.047,
                    1.2
                );
            });
        }
    );

    /* ====================================================================
       10. AF_CROWN — 미니 왕관
       ==================================================================== */

    function miniCrown(
        ctx,
        p,
        scale = 1
    ) {
        const g = ctx.group(p);

        g.scale.setScalar(scale);

        U.ring(
            ctx,
            g,
            "#D2A64A",
            -0.070,
            0.105,
            0.161,
            0.065,
            1,
            20,
            METAL
        );

        U.horizontalTorus(
            ctx,
            g,
            "#FFE19B",
            0, -0.046, 0,
            0.156,
            0.012,
            1,
            24,
            METAL
        );

        const colors = [
            "#D95872",
            "#80B6EE",
            "#9BD4AC",
            "#B599E6",
            "#D95872"
        ];

        for (let i = 0; i < 5; i++) {
            const a = TAU * i / 5;

            const tooth = ctx.group(
                g,
                Math.sin(a) * 0.147,
                -0.043,
                Math.cos(a) * 0.147
            );

            tooth.rotation.y = a;

            ctx.patch(
                tooth,
                "#E9BA55",
                [
                    [-0.080, 0],
                    [-0.048, 0.072],
                    [0, 0.165],
                    [0.048, 0.072],
                    [0.080, 0]
                ],
                0, 0, -0.015,
                0.030,
                METAL
            );

            ball(
                ctx,
                tooth,
                "#F9D77F",
                0, 0.166, 0,
                0.024,
                METAL
            );

            U.gem(
                ctx,
                tooth,
                colors[i],
                0, 0.040, 0.023,
                0.027,
                1.35
            );
        }

        return g;
    }

    register(
        "art",
        "af_crown",
        "미니 왕관",
        function (P, ch, ctx) {
            const p = artifactRoot(
                P, ch, ctx,
                "af_crown",
                {
                    radius: 0.19,
                    spinY: 0.95
                }
            ).model;

            miniCrown(ctx, p);

            const sparkle = ctx.mesh(
                p,
                F.sparkleGeometry(
                    ctx, 0.055
                ),
                F.fxMaterial(
                    ctx,
                    "#FFF0A6",
                    0.9,
                    {},
                    true
                ),
                0.17, 0.18, 0.03
            );

            sparkle.userData.zap = 0.7;
        }
    );

    /* ====================================================================
       11. AF_SNOW — 빙글 눈송이

       6방향으로 뻗은 실제 입체 결정.
       작은 가지와 중심 크리스털.
       ==================================================================== */

    register(
        "art",
        "af_snow",
        "빙글 눈송이",
        function (P, ch, ctx) {
            const p = artifactRoot(
                P, ch, ctx,
                "af_snow",
                {
                    radius: 0.25,
                    spinY: 1.25
                }
            ).model;

            const ice = "#BEE8F7";

            for (let i = 0; i < 6; i++) {
                const a = TAU * i / 6;

                const branch = ctx.group(p);

                branch.rotation.z = a;

                ctx.patch(
                    branch,
                    ice,
                    [
                        [-0.019, 0],
                        [0.019, 0],
                        [0.025, 0.175],
                        [0, 0.237],
                        [-0.025, 0.175]
                    ],
                    0, 0, -0.014,
                    0.028,
                    glow("#89D4ED", 0.30)
                );

                [-1, 1].forEach(s => {
                    ctx.link(
                        branch,
                        "#E2F6FF",
                        [0, 0.093, 0],
                        [
                            s * 0.075,
                            0.154,
                            0
                        ],
                        0.013,
                        5
                    );

                    ctx.link(
                        branch,
                        "#E2F6FF",
                        [0, 0.155, 0],
                        [
                            s * 0.055,
                            0.198,
                            0
                        ],
                        0.010,
                        5
                    );
                });

                U.gem(
                    ctx,
                    branch,
                    "#EDF9FF",
                    0, 0.190, 0.015,
                    0.023,
                    1.3
                );
            }

            U.gem(
                ctx,
                p,
                "#DDF8FF",
                0, 0, 0,
                0.065,
                1
            );
        }
    );

    /* ====================================================================
       12. AF_STAR — 트리 꼭대기 별

       중심이 앞으로 볼록한 양면 입체 별.
       ==================================================================== */

    function jewelStarGeometry(ctx) {
        return ctx.geo(
            "av2:p9:jewel-star",
            () => {
                const outline = A.starPoints(
                    0.227,
                    0.105,
                    5
                );

                const pos = [
                    0, 0, 0.077,
                    0, 0, -0.077
                ];

                outline.forEach(v => {
                    pos.push(v[0], v[1], 0);
                });

                const idx = [];

                for (let i = 0; i < 10; i++) {
                    const a = i + 2;
                    const b =
                        (i + 1) % 10 + 2;

                    idx.push(
                        0, a, b,
                        1, b, a
                    );
                }

                const geo = new T.BufferGeometry();

                geo.setAttribute(
                    "position",
                    new T.Float32BufferAttribute(
                        pos, 3
                    )
                );

                geo.setIndex(idx);

                const flat =
                    geo.toNonIndexed();

                flat.computeVertexNormals();

                return flat;
            }
        );
    }

    register(
        "art",
        "af_star",
        "트리 꼭대기 별",
        function (P, ch, ctx) {
            const p = artifactRoot(
                P, ch, ctx,
                "af_star",
                {
                    radius: 0.25,
                    spinY: 0.8
                }
            ).model;

            ctx.mesh(
                p,
                jewelStarGeometry(ctx),
                "#F7C951",
                0, 0, 0,
                {
                    ...METAL,
                    emissive: "#DFA62B",
                    emissiveIntensity: 0.25,
                    flatShading: true
                }
            );

            const outline = A.starPoints(
                0.227,
                0.105,
                5
            );

            outline.push(
                outline[0]
            );

            tube(
                ctx,
                p,
                "#FFF0AC",
                outline.map(v => [
                    v[0], v[1], 0
                ]),
                0.007,
                24,
                METAL
            );

            for (let i = 0; i < 3; i++) {
                const a =
                    TAU * i / 3 +
                    0.4;

                const sparkle = ctx.mesh(
                    p,
                    F.sparkleGeometry(
                        ctx, 0.037
                    ),
                    F.fxMaterial(
                        ctx,
                        "#FFF3C4",
                        0.92,
                        {},
                        true
                    ),
                    Math.cos(a) * 0.27,
                    Math.sin(a) * 0.27,
                    0.025
                );

                sparkle.userData.zap =
                    i * 1.9;
            }
        }
    );

    /* ====================================================================
       13. AF_CLUB — 도깨비 방망이

       나무결, 둥근 몸체와 장식용 징,
       붉은 손잡이 매듭.
       ==================================================================== */

    register(
        "art",
        "af_club",
        "도깨비 방망이",
        function (P, ch, ctx) {
            const p = artifactRoot(
                P, ch, ctx,
                "af_club",
                {
                    radius: 0.22,
                    spinY: 0.7
                }
            ).model;

            const g = ctx.group(p);

            g.rotation.z = -0.23;

            const wood = ctx.tex(
                "av2:p9:club-wood",
                (c, w, h) => {
                    c.fillStyle = "#9D7049";
                    c.fillRect(0, 0, w, h);

                    for (let i = 0; i < 13; i++) {
                        const x = i * w / 13;

                        c.strokeStyle =
                            i % 2 === 0
                                ? "#7E5536"
                                : "#C4966A";

                        c.lineWidth =
                            i % 3 === 0
                                ? 3
                                : 1.3;

                        c.beginPath();
                        c.moveTo(x, -5);

                        c.bezierCurveTo(
                            x + 12, h * 0.3,
                            x - 7, h * 0.6,
                            x + 3, h + 5
                        );

                        c.stroke();
                    }
                },
                128, 128
            );

            ctx.loft(
                g,
                ctx.mat(
                    "#FFFFFF",
                    {
                        map: wood
                    }
                ),
                [
                    [-0.290, 0.041, 0.040],
                    [-0.190, 0.050, 0.049],
                    [-0.070, 0.064, 0.061],
                    [0.020, 0.105, 0.102],
                    [0.150, 0.136, 0.129],
                    [0.260, 0.119, 0.113],
                    [0.305, 0.063, 0.062],
                    [0.322, 0.004, 0.004]
                ],
                0, 0, 0,
                16
            );

            for (let j = 0; j < 3; j++) {
                for (let i = 0; i < 5; i++) {
                    const a =
                        TAU * i / 5 +
                        j * 0.52;

                    const y =
                        0.035 + j * 0.09;

                    const r =
                        j === 0
                            ? 0.108
                            : 0.125;

                    U.coneBetween(
                        ctx,
                        g,
                        "#D0AC68",
                        [
                            Math.sin(a) * r,
                            y,
                            Math.cos(a) * r
                        ],
                        [
                            Math.sin(a) *
                                (r + 0.055),
                            y + 0.010,
                            Math.cos(a) *
                                (r + 0.055)
                        ],
                        0.032,
                        0.009,
                        6,
                        METAL
                    );
                }
            }

            ctx.band(
                g,
                "#A83F4C",
                0, -0.200, 0,
                0.055,
                0.052,
                0.140,
                12
            );

            for (let i = 0; i < 5; i++) {
                U.horizontalTorus(
                    ctx,
                    g,
                    "#DF8A80",
                    0,
                    -0.255 + i * 0.026,
                    0,
                    0.054,
                    0.005,
                    1,
                    10
                );
            }

            tube(
                ctx,
                g,
                "#B94C50",
                [
                    [0, -0.290, 0],
                    [0.060, -0.360, 0],
                    [0.095, -0.340, 0.015],
                    [0.063, -0.285, 0]
                ],
                0.008,
                10
            );
        }
    );

    /* ====================================================================
       14. AF_CANDLE — 유령 촛불

       보라색 녹은 양초.
       녹아내린 밀랍, 작은 표정,
       청록 유령 불꽃.
       ==================================================================== */

    register(
        "art",
        "af_candle",
        "유령 촛불",
        function (P, ch, ctx) {
            const p = artifactRoot(
                P, ch, ctx,
                "af_candle",
                {
                    radius: 0.18,
                    spinY: 0.4
                }
            ).model;

            const wax = "#B7A1D9";

            ctx.loft(
                p,
                wax,
                [
                    [-0.190, 0.083, 0.080],
                    [-0.160, 0.112, 0.109],
                    [-0.060, 0.102, 0.100],
                    [0.055, 0.104, 0.102],
                    [0.105, 0.116, 0.111],
                    [0.132, 0.100, 0.097]
                ],
                0, 0, 0,
                16
            );

            ctx.cyl(
                p,
                "#D8C9EF",
                0, 0.127, 0,
                0.100,
                0.100,
                0.012,
                16
            );

            const drips = [
                [0.3, 0.100],
                [1.6, 0.158],
                [3.1, 0.075],
                [4.8, 0.128]
            ];

            drips.forEach(v => {
                ell(
                    ctx,
                    p,
                    "#D7C6EF",
                    Math.sin(v[0]) * 0.098,
                    0.104 - v[1] * 0.5,
                    Math.cos(v[0]) * 0.096,
                    0.030,
                    v[1] * 0.68,
                    0.026
                );
            });

            [-1, 1].forEach(s => {
                ell(
                    ctx,
                    p,
                    "#4B3D62",
                    s * 0.035,
                    -0.018,
                    0.099,
                    0.015,
                    0.023,
                    0.010
                );

                tiny(
                    ctx,
                    p,
                    "#FFFFFF",
                    s * 0.035 - 0.004,
                    -0.010,
                    0.108,
                    0.005
                );
            });

            tube(
                ctx,
                p,
                "#655172",
                [
                    [-0.018, -0.062, 0.100],
                    [0, -0.071, 0.106],
                    [0.018, -0.062, 0.100]
                ],
                0.005,
                5
            );

            ctx.cyl(
                p,
                "#443946",
                0, 0.163, 0,
                0.009,
                0.010,
                0.055,
                6
            );

            /*
             * flick 전용 피벗.
             */

            const flame = ctx.group(
                p,
                0, 0.187, 0
            );

            flame.userData.flick = 1.4;

            ctx.loft(
                flame,
                F.fxMaterial(
                    ctx,
                    "#70E9E2",
                    0.82
                ),
                [
                    [0, 0.026, 0.022],
                    [0.042, 0.069, 0.052],
                    [0.105, 0.050, 0.039],
                    [0.180, 0.026, 0.024, 0, 0.018],
                    [0.224, 0.002, 0.002, 0, 0.036]
                ],
                0, 0, 0,
                12
            );

            ctx.loft(
                flame,
                F.fxMaterial(
                    ctx,
                    "#E5FFFB",
                    0.95
                ),
                [
                    [0, 0.014, 0.014],
                    [0.030, 0.035, 0.028],
                    [0.082, 0.024, 0.020],
                    [0.129, 0.002, 0.002]
                ],
                0, 0, 0,
                10
            );

            U.horizontalTorus(
                ctx,
                p,
                "#C6B0E9",
                0, -0.235, 0,
                0.121,
                0.009,
                1,
                18
            );
        }
    );

    /* ====================================================================
       15. PET ATTACHMENT

       지상 펫:
       루트 g의 (0.75, 0, 0.35) 기준.

       비행 펫:
       같은 좌표에서 y = 1.2 부근.

       mount와 hop 피벗을 분리하여 게임 루프가
       hop.position.y를 직접 변경하더라도
       비행 펫의 기본 고도가 유지됩니다.

       펫 크기:
       전체 높이 약 0.35 ~ 0.65.
       기존 캐릭터보다 작은 장난감 피규어.
       ==================================================================== */

    function petRoot(
        P, ch, ctx,
        id,
        config = {}
    ) {
        const flying =
            config.flying === true;

        const root = ctx.group(
            ctx.wear("pet", "g"),
            config.x == null
                ? 0.75
                : config.x,

            flying
                ? 1.20
                : 0,

            config.z == null
                ? 0.35
                : config.z,

            id
        );

        const hop = ctx.group(
            root,
            0, 0, 0,
            "pet_hop"
        );

        hop.userData.hop = 1;

        const model = ctx.group(
            hop,
            0, 0, 0,
            "pet_model"
        );

        model.scale.setScalar(
            config.scale || 1
        );

        model.rotation.y =
            config.rotationY == null
                ? -0.12
                : config.rotationY;

        P.pet = root;
        P.petHop = hop;

        if (!flying) {
            /*
             * 펫 아래 작은 반투명 접지 그림자.
             * hop 피벗에 넣지 않아서 바닥에 남습니다.
             */

            const shadow = ctx.mesh(
                root,
                ctx.geo(
                    "av2:p9:pet-shadow",
                    () => new T.CircleGeometry(
                        0.18, 24
                    )
                ),
                F.fxMaterial(
                    ctx,
                    "#35313D",
                    0.15
                ),
                0, 0.008, 0
            );

            shadow.rotation.x =
                -PI / 2;

            shadow.scale.y = 0.75;
        }

        return model;
    }

    /* ====================================================================
       16. PET FACE UTILITIES

       공통 얼굴 규격:
       - 눈동자 색이 있는 둥근 입체 눈
       - 큰 하이라이트 1개
       - 작은 하이라이트 1개
       - 볼터치
       - 작은 입

       종별로 눈의 위치, 크기, 얼굴 돌출 정도가 달라집니다.
       ==================================================================== */

    function petEye(
        ctx,
        p,
        x, y, z,
        size = 0.038,
        color = "#45302A",
        angle = 0
    ) {
        const g = ctx.group(
            p,
            x, y, z
        );

        g.rotation.y = angle;

        ell(
            ctx,
            g,
            color,
            0, 0, 0,
            size,
            size * 1.18,
            size * 0.40,
            {
                phong: true,
                shine: 75
            }
        );

        ell(
            ctx,
            g,
            "#241D23",
            0, 0.002,
            size * 0.28,
            size * 0.62,
            size * 0.78,
            size * 0.17
        );

        tiny(
            ctx,
            g,
            "#FFFFFF",
            -size * 0.30,
            size * 0.43,
            size * 0.42,
            size * 0.28
        );

        tiny(
            ctx,
            g,
            "#FFFFFF",
            size * 0.28,
            -size * 0.27,
            size * 0.43,
            size * 0.12
        );

        return g;
    }

    function petBlush(
        ctx,
        p,
        x, y, z,
        scale = 1,
        color = "#EBA5A4",
        angle = 0
    ) {
        const mesh = ctx.ell(
            p,
            color,
            x, y, z,
            0.037 * scale,
            0.021 * scale,
            0.006,
            8, 4
        );

        mesh.rotation.y = angle;

        return mesh;
    }

    function petSmile(
        ctx,
        p,
        x, y, z,
        size = 0.035,
        color = "#735052"
    ) {
        return tube(
            ctx,
            p,
            color,
            [
                [x - size, y, z],
                [
                    x - size * 0.45,
                    y - size * 0.42,
                    z + 0.004
                ],
                [
                    x + size * 0.45,
                    y - size * 0.42,
                    z + 0.004
                ],
                [x + size, y, z]
            ],
            0.0055,
            6
        );
    }

    function petPaws(
        ctx,
        p,
        color,
        x = 0.105,
        y = 0.046,
        z = 0.090,
        size = 1
    ) {
        [-1, 1].forEach(s => {
            ell(
                ctx,
                p,
                color,
                s * x,
                y,
                z,
                0.058 * size,
                0.045 * size,
                0.079 * size
            );

            for (let i = -1; i <= 1; i++) {
                ell(
                    ctx,
                    p,
                    ctx.shade(color, -0.14),
                    s * x +
                        i * 0.019 * size,
                    y + 0.012,
                    z + 0.068 * size,
                    0.006 * size,
                    0.012 * size,
                    0.004
                );
            }
        });
    }

    function petWingPair(
        ctx,
        p,
        y,
        z,
        x,
        painter
    ) {
        [-1, 1].forEach(s => {
            const pivot = ctx.group(
                p,
                s * x,
                y,
                z,
                "pet_wing"
            );

            pivot.userData.flap = s;

            const shape = ctx.group(
                pivot
            );

            shape.scale.x = s;

            painter(shape, s);
        });
    }

    register(
        "pet",
        "pt_none",
        "없음",
        noop
    );

    /* ====================================================================
       17. PT_HAMSTER — 햄스터

       동글동글한 몸통, 통통한 볼,
       둥근 귀, 작은 앞발과 해바라기씨.
       ==================================================================== */

    register(
        "pet",
        "pt_hamster",
        "햄스터",
        function (P, ch, ctx) {
            const p = petRoot(
                P, ch, ctx,
                "pt_hamster"
            );

            const brown = "#C68E59";
            const cream = "#F6E5C7";

            ell(
                ctx, p, brown,
                0, 0.196, -0.025,
                0.190, 0.197, 0.157
            );

            ell(
                ctx, p, cream,
                0, 0.165, 0.105,
                0.136, 0.144, 0.064
            );

            ell(
                ctx, p, brown,
                0, 0.336, 0.013,
                0.190, 0.157, 0.155
            );

            [-1, 1].forEach(s => {
                ell(
                    ctx, p,
                    "#AF774C",
                    s * 0.139,
                    0.451,
                    -0.022,
                    0.064, 0.072, 0.041
                );

                ell(
                    ctx, p,
                    "#E8B4A0",
                    s * 0.139,
                    0.454,
                    0.015,
                    0.040, 0.046, 0.011
                );

                ell(
                    ctx, p, cream,
                    s * 0.075,
                    0.276,
                    0.128,
                    0.093,
                    0.075,
                    0.049
                );

                petEye(
                    ctx, p,
                    s * 0.091,
                    0.352,
                    0.149,
                    0.036,
                    "#4A3329",
                    s * 0.24
                );

                petBlush(
                    ctx, p,
                    s * 0.128,
                    0.291,
                    0.164,
                    0.8,
                    "#E3A095",
                    s * 0.35
                );

                ell(
                    ctx, p, cream,
                    s * 0.067,
                    0.159,
                    0.178,
                    0.036, 0.050, 0.032
                );
            });

            ell(
                ctx, p,
                "#BA7776",
                0, 0.288, 0.181,
                0.023, 0.015, 0.013
            );

            petSmile(
                ctx, p,
                0, 0.256, 0.176,
                0.027
            );

            petPaws(
                ctx, p,
                cream,
                0.100, 0.046, 0.088
            );

            // 햄스터가 쥐고 있는 해바라기씨
            const seed = ell(
                ctx, p,
                "#725344",
                0, 0.169, 0.201,
                0.042, 0.067, 0.017
            );

            seed.rotation.z = -0.20;

            tube(
                ctx,
                p,
                "#D0B998",
                [
                    [-0.010, 0.116, 0.214],
                    [-0.005, 0.173, 0.219],
                    [0.010, 0.220, 0.212]
                ],
                0.004,
                5
            );

            ball(
                ctx, p,
                brown,
                0, 0.085, -0.168,
                0.044
            );
        }
    );

    /* ====================================================================
       18. PT_SLIME — 슬라임

       반투명 민트색 젤리.
       내부 핵, 표면 하이라이트, 작은 기포.
       실제 하나의 젤리 몸통 지오메트리.
       ==================================================================== */

    register(
        "pet",
        "pt_slime",
        "슬라임",
        function (P, ch, ctx) {
            const p = petRoot(
                P, ch, ctx,
                "pt_slime"
            );

            const jelly = ctx.group(p);

            jelly.userData.bob = 1;

            const body = ctx.loft(
                jelly,
                "#78DDB5",
                [
                    [0.025, 0.100, 0.080],
                    [0.040, 0.215, 0.177],
                    [0.105, 0.244, 0.205],
                    [0.215, 0.226, 0.194],
                    [0.305, 0.173, 0.151],
                    [0.365, 0.093, 0.087],
                    [0.390, 0.008, 0.008]
                ],
                0, 0, 0,
                20,
                {
                    transparent: true,
                    opacity: 0.64,
                    depthWrite: false,
                    phong: true,
                    shine: 100,
                    specular: "#F2FFFC"
                }
            );

            body.renderOrder = 5;

            ell(
                ctx,
                jelly,
                "#B9F1C7",
                0, 0.145, -0.025,
                0.105, 0.100, 0.085,
                glow("#68CFA6", 0.18)
            );

            [
                [-0.085, 0.280, 0.020, 0.024],
                [0.080, 0.175, -0.075, 0.019],
                [0.035, 0.315, 0, 0.014]
            ].forEach(v => {
                ball(
                    ctx,
                    jelly,
                    "#E9FFF4",
                    v[0], v[1], v[2],
                    v[3],
                    {
                        transparent: true,
                        opacity: 0.60,
                        depthWrite: false
                    }
                );
            });

            const shine = ell(
                ctx,
                jelly,
                "#E6FFF5",
                -0.075,
                0.294,
                0.126,
                0.071,
                0.031,
                0.010
            );

            shine.rotation.z = 0.32;
            shine.renderOrder = 6;

            [-1, 1].forEach(s => {
                const eye = petEye(
                    ctx,
                    jelly,
                    s * 0.078,
                    0.205,
                    0.190,
                    0.035,
                    "#356F68"
                );

                eye.traverse(n => {
                    if (n.isMesh) {
                        n.renderOrder = 6;
                    }
                });

                petBlush(
                    ctx,
                    jelly,
                    s * 0.140,
                    0.142,
                    0.169,
                    0.8,
                    "#F3ADBA"
                ).renderOrder = 6;
            });

            petSmile(
                ctx,
                jelly,
                0, 0.155, 0.207,
                0.029,
                "#39736C"
            ).renderOrder = 6;
        }
    );

    /* ====================================================================
       19. PT_CAT — 아기 고양이

       크림색과 주황색 삼색 고양이 느낌.
       큰 머리, 삼각 귀, 수염, 발바닥,
       위로 휘어진 흔들리는 꼬리.
       ==================================================================== */

    register(
        "pet",
        "pt_cat",
        "아기 고양이",
        function (P, ch, ctx) {
            const p = petRoot(
                P, ch, ctx,
                "pt_cat"
            );

            const cream = "#F3DDC2";
            const orange = "#D79761";

            ell(
                ctx, p, cream,
                0, 0.145, -0.035,
                0.132, 0.147, 0.128
            );

            ell(
                ctx, p, cream,
                0, 0.350, 0.018,
                0.185, 0.163, 0.153
            );

            // 머리 위 주황색 무늬
            const patch = ell(
                ctx, p, orange,
                -0.098, 0.427, 0.037,
                0.091, 0.083, 0.113
            );

            patch.rotation.z = -0.32;

            [-1, 1].forEach(s => {
                const ear = ctx.group(
                    p,
                    s * 0.126,
                    0.445,
                    0.004
                );

                ear.rotation.z =
                    -s * 0.20;

                ctx.patch(
                    ear,
                    s < 0
                        ? orange
                        : cream,
                    [
                        [-0.068, -0.022],
                        [-0.035, 0.113],
                        [0.016, 0.151],
                        [0.078, -0.022]
                    ],
                    0, 0, -0.044,
                    0.080
                );

                ctx.patch(
                    ear,
                    "#E8A9A8",
                    [
                        [-0.039, 0],
                        [-0.013, 0.086],
                        [0.014, 0.106],
                        [0.046, 0]
                    ],
                    0, 0, 0.038,
                    0.009
                );

                petEye(
                    ctx, p,
                    s * 0.080,
                    0.355,
                    0.152,
                    0.043,
                    "#7DAA75",
                    s * 0.18
                );

                petBlush(
                    ctx, p,
                    s * 0.129,
                    0.292,
                    0.135,
                    0.80,
                    "#E7A5A6",
                    s * 0.45
                );

                ell(
                    ctx, p,
                    "#FFF1DF",
                    s * 0.037,
                    0.283,
                    0.158,
                    0.047, 0.035, 0.031
                );

                for (let i = 0; i < 2; i++) {
                    ctx.link(
                        p,
                        "#A99884",
                        [
                            s * 0.092,
                            0.282 - i * 0.018,
                            0.157
                        ],
                        [
                            s * 0.196,
                            0.296 - i * 0.036,
                            0.145
                        ],
                        0.0035,
                        4
                    );
                }
            });

            ctx.patch(
                p,
                "#CE9295",
                [
                    [-0.022, 0.012],
                    [0.022, 0.012],
                    [0, -0.018]
                ],
                0, 0.299, 0.190,
                0.013
            );

            [-1, 1].forEach(s => {
                tube(
                    ctx,
                    p,
                    "#8B6866",
                    [
                        [0, 0.281, 0.188],
                        [
                            s * 0.015,
                            0.265,
                            0.188
                        ],
                        [
                            s * 0.035,
                            0.273,
                            0.181
                        ]
                    ],
                    0.005,
                    5
                );
            });

            petPaws(
                ctx, p,
                cream,
                0.078, 0.044, 0.092
            );

            const tail = ctx.group(
                p,
                0, 0.105, -0.122
            );

            tail.userData.wag = 1;

            F.tapered(
                ctx,
                tail,
                orange,
                [
                    [0, 0, 0],
                    [0.10, 0.025, -0.095],
                    [0.18, 0.120, -0.145],
                    [0.15, 0.245, -0.134],
                    [0.095, 0.280, -0.105]
                ],
                [
                    0.035,
                    0.043,
                    0.040,
                    0.030,
                    0.014
                ],
                12, 8
            );

            ball(
                ctx,
                tail,
                cream,
                0.095,
                0.280,
                -0.105,
                0.018
            );
        }
    );

    /* ====================================================================
       20. PT_DOG — 아기 강아지

       베이지색 강아지, 갈색 늘어진 귀.
       둥근 주둥이, 작은 혀, 파란 목줄.
       ==================================================================== */

    register(
        "pet",
        "pt_dog",
        "아기 강아지",
        function (P, ch, ctx) {
            const p = petRoot(
                P, ch, ctx,
                "pt_dog"
            );

            const tan = "#DBB387";
            const brown = "#986A4D";

            ell(
                ctx, p, tan,
                0, 0.145, -0.045,
                0.151, 0.151, 0.155
            );

            ell(
                ctx, p, tan,
                0, 0.337, 0.035,
                0.182, 0.163, 0.150
            );

            [-1, 1].forEach(s => {
                const ear = ell(
                    ctx,
                    p,
                    brown,
                    s * 0.164,
                    0.340,
                    -0.005,
                    0.068,
                    0.139,
                    0.064
                );

                ear.rotation.z =
                    s * 0.27;

                ell(
                    ctx,
                    p,
                    "#B88968",
                    s * 0.187,
                    0.327,
                    0.045,
                    0.040,
                    0.090,
                    0.013
                );

                petEye(
                    ctx, p,
                    s * 0.079,
                    0.365,
                    0.170,
                    0.038,
                    "#50372F",
                    s * 0.13
                );

                petBlush(
                    ctx, p,
                    s * 0.126,
                    0.288,
                    0.148,
                    0.72,
                    "#D99B90"
                );
            });

            ell(
                ctx, p,
                "#F4DCC0",
                0, 0.280, 0.171,
                0.107, 0.070, 0.070
            );

            ell(
                ctx, p,
                "#392D30",
                0, 0.310, 0.232,
                0.041, 0.026, 0.025,
                SILVER
            );

            tiny(
                ctx, p,
                "#B4A9A7",
                -0.014, 0.322, 0.252,
                0.010
            );

            ell(
                ctx, p,
                "#805052",
                0, 0.247, 0.227,
                0.041, 0.023, 0.011
            );

            ell(
                ctx, p,
                "#E996A4",
                0.013, 0.227, 0.235,
                0.024, 0.033, 0.014
            );

            U.horizontalTorus(
                ctx, p,
                "#507DB6",
                0, 0.226, 0,
                0.113,
                0.025,
                0.93,
                18
            );

            const tag = ctx.cyl(
                p,
                "#E7BF66",
                0, 0.195, 0.123,
                0.031,
                0.031,
                0.014,
                14,
                METAL
            );

            tag.rotation.x = PI / 2;

            petPaws(
                ctx, p,
                "#F4DCC0",
                0.092, 0.046, 0.104
            );

            const tail = ctx.group(
                p,
                0, 0.125, -0.150
            );

            tail.userData.wag = 1;

            F.tapered(
                ctx,
                tail,
                brown,
                [
                    [0, 0, 0],
                    [0.035, 0.070, -0.080],
                    [0.045, 0.175, -0.095],
                    [0.010, 0.220, -0.055]
                ],
                [
                    0.039,
                    0.055,
                    0.049,
                    0.008
                ],
                10, 8
            );
        }
    );

    /* ====================================================================
       21. PT_BIRD — 아기 새

       하늘색 새, 하얀 배,
       주황색 작은 부리, 날개 펄럭임.
       ==================================================================== */

    function birdBeak(
        ctx, p,
        x, y, z,
        color = "#E6A348",
        size = 1
    ) {
        const g = ctx.group(
            p, x, y, z
        );

        g.scale.setScalar(size);

        ctx.patch(
            g,
            color,
            [
                [-0.052, 0.008],
                [0, 0.045],
                [0.052, 0.008],
                [0, -0.018]
            ],
            0, 0, 0,
            0.044
        );

        ctx.patch(
            g,
            ctx.shade(color, -0.15),
            [
                [-0.037, 0.006],
                [0.037, 0.006],
                [0, -0.030]
            ],
            0, -0.013, 0.004,
            0.030
        );

        return g;
    }

    register(
        "pet",
        "pt_bird",
        "아기 새",
        function (P, ch, ctx) {
            const p = petRoot(
                P, ch, ctx,
                "pt_bird",
                {
                    flying: true
                }
            );

            const blue = "#83B8DF";

            ell(
                ctx, p, blue,
                0, 0.035, -0.017,
                0.148, 0.153, 0.136
            );

            ell(
                ctx, p,
                "#E3EFF2",
                0, -0.002, 0.095,
                0.110, 0.115, 0.054
            );

            ell(
                ctx, p, blue,
                0, 0.193, 0.009,
                0.148, 0.129, 0.132
            );

            [-1, 1].forEach(s => {
                petEye(
                    ctx, p,
                    s * 0.070,
                    0.202,
                    0.123,
                    0.033
                );

                petBlush(
                    ctx, p,
                    s * 0.106,
                    0.144,
                    0.108,
                    0.7
                );

                ell(
                    ctx, p,
                    "#DFA557",
                    s * 0.052,
                    -0.119,
                    0.030,
                    0.032, 0.039, 0.045
                );
            });

            birdBeak(
                ctx, p,
                0, 0.141, 0.137
            );

            petWingPair(
                ctx, p,
                0.071,
                -0.015,
                0.118,
                wing => {
                    const main = ell(
                        ctx,
                        wing,
                        "#5F9FCF",
                        0.101, -0.045, 0,
                        0.150,
                        0.068,
                        0.042
                    );

                    main.rotation.z = -0.25;

                    for (let i = 0; i < 3; i++) {
                        const f = ell(
                            ctx,
                            wing,
                            "#8CC2E4",
                            0.075 + i * 0.047,
                            -0.067 - i * 0.013,
                            0.028,
                            0.042,
                            0.065,
                            0.017
                        );

                        f.rotation.z = 0.65;
                    }
                }
            );

            for (let i = -1; i <= 1; i++) {
                const f = ell(
                    ctx,
                    p,
                    "#5D9BC7",
                    i * 0.042,
                    -0.014,
                    -0.165,
                    0.037,
                    0.041,
                    0.108
                );

                f.rotation.y =
                    i * -0.22;
            }

            const tuft = ell(
                ctx,
                p,
                "#9CC9E7",
                0,
                0.315,
                -0.025,
                0.038, 0.076, 0.040
            );

            tuft.rotation.z = -0.36;
        }
    );

    /* ====================================================================
       22. PT_PENGUIN — 아기 펭귄

       통통한 짙은 남색 몸통.
       하얀 얼굴과 배, 짧은 물갈퀴,
       작은 노란 부리.
       ==================================================================== */

    register(
        "pet",
        "pt_penguin",
        "아기 펭귄",
        function (P, ch, ctx) {
            const p = petRoot(
                P, ch, ctx,
                "pt_penguin"
            );

            const navy = "#3D526C";
            const white = "#F6F3E8";

            ell(
                ctx, p, navy,
                0, 0.220, 0,
                0.175, 0.215, 0.153
            );

            ell(
                ctx, p, navy,
                0, 0.360, 0.012,
                0.168, 0.143, 0.147
            );

            ell(
                ctx, p, white,
                0, 0.190, 0.113,
                0.126, 0.147, 0.055
            );

            [-1, 1].forEach(s => {
                ell(
                    ctx, p, white,
                    s * 0.060,
                    0.351,
                    0.103,
                    0.088, 0.108, 0.065
                );

                petEye(
                    ctx, p,
                    s * 0.063,
                    0.365,
                    0.166,
                    0.032,
                    "#344050"
                );

                petBlush(
                    ctx, p,
                    s * 0.104,
                    0.309,
                    0.147,
                    0.7
                );

                const wing = ell(
                    ctx,
                    p,
                    navy,
                    s * 0.169,
                    0.204,
                    -0.010,
                    0.047,
                    0.119,
                    0.062
                );

                wing.rotation.z =
                    s * 0.26;

                const foot = ell(
                    ctx,
                    p,
                    "#E9B45D",
                    s * 0.079,
                    0.038,
                    0.085,
                    0.069,
                    0.038,
                    0.082
                );

                foot.rotation.y =
                    s * 0.20;
            });

            birdBeak(
                ctx,
                p,
                0, 0.310, 0.170,
                "#E5A44B",
                0.95
            );

            ell(
                ctx, p, navy,
                0, 0.067, -0.146,
                0.066, 0.039, 0.084
            );
        }
    );

    /* ====================================================================
       23. PT_GHOST — 꼬마 유령

       반투명 우윳빛 유령.
       물결치는 밑단, 작은 팔,
       보라색 눈과 볼터치.
       ==================================================================== */

    register(
        "pet",
        "pt_ghost",
        "꼬마 유령",
        function (P, ch, ctx) {
            const p = petRoot(
                P, ch, ctx,
                "pt_ghost",
                {
                    flying: true
                }
            );

            const ghostMat = ctx.mat(
                "#DCDCF8",
                {
                    transparent: true,
                    opacity: 0.69,
                    depthWrite: false,
                    side: T.DoubleSide,
                    emissive: "#9D9ACC",
                    emissiveIntensity: 0.20
                }
            );

            const ghostGeo = ctx.geo(
                "av2:p9:ghost-body",
                () => {
                    const pos = [];
                    const idx = [];

                    const rows = [
                        [-0.175, 0.180],
                        [-0.070, 0.164],
                        [0.035, 0.181],
                        [0.140, 0.153],
                        [0.230, 0.095],
                        [0.265, 0.002]
                    ];

                    const n = 24;

                    for (
                        let j = 0;
                        j < rows.length;
                        j++
                    ) {
                        for (
                            let i = 0;
                            i <= n;
                            i++
                        ) {
                            const a =
                                TAU * i / n;

                            const wave =
                                j === 0
                                    ? 0.035 *
                                        Math.cos(a * 5)
                                    : j === 1
                                        ? 0.010 *
                                            Math.cos(a * 5)
                                        : 0;

                            pos.push(
                                Math.sin(a) *
                                    rows[j][1],

                                rows[j][0] + wave,

                                Math.cos(a) *
                                    rows[j][1] * 0.86
                            );
                        }
                    }

                    for (
                        let j = 0;
                        j < rows.length - 1;
                        j++
                    ) {
                        for (
                            let i = 0;
                            i < n;
                            i++
                        ) {
                            const a =
                                j * (n + 1) + i;

                            const b = a + 1;
                            const c = a + n + 1;
                            const d = c + 1;

                            idx.push(
                                a, b, c,
                                b, d, c
                            );
                        }
                    }

                    const geo =
                        new T.BufferGeometry();

                    geo.setAttribute(
                        "position",
                        new T.Float32BufferAttribute(
                            pos, 3
                        )
                    );

                    geo.setIndex(idx);
                    geo.computeVertexNormals();

                    return geo;
                }
            );

            ctx.mesh(
                p,
                ghostGeo,
                ghostMat,
                0, 0, 0
            ).renderOrder = 4;

            [-1, 1].forEach(s => {
                const arm = ell(
                    ctx, p, ghostMat,
                    s * 0.165,
                    0.025,
                    0.025,
                    0.085,
                    0.054,
                    0.052
                );

                arm.rotation.z =
                    s * 0.35;

                const eye = petEye(
                    ctx, p,
                    s * 0.065,
                    0.100,
                    0.143,
                    0.037,
                    "#655680"
                );

                eye.traverse(n => {
                    if (n.isMesh) {
                        n.renderOrder = 6;
                    }
                });

                petBlush(
                    ctx, p,
                    s * 0.119,
                    0.037,
                    0.131,
                    0.82,
                    "#E5AACF"
                ).renderOrder = 6;
            });

            ell(
                ctx, p,
                "#68577F",
                0, 0.019, 0.160,
                0.022, 0.028, 0.008
            ).renderOrder = 6;

            const sparkle = ctx.mesh(
                p,
                F.sparkleGeometry(
                    ctx, 0.041
                ),
                F.fxMaterial(
                    ctx,
                    "#F4ECFF",
                    0.85,
                    {},
                    true
                ),
                0.185, 0.205, 0.02
            );

            sparkle.userData.zap = 1.2;
        }
    );

    /* ====================================================================
       24. PT_DRAGON — 아기 드래곤

       민트색 아기 드래곤.
       통통한 머리와 주둥이, 작은 상아색 뿔,
       발광 없는 부드러운 배 비늘,
       박쥐형 작은 날개와 흔들리는 꼬리.
       ==================================================================== */

    register(
        "pet",
        "pt_dragon",
        "아기 드래곤",
        function (P, ch, ctx) {
            const p = petRoot(
                P, ch, ctx,
                "pt_dragon",
                {
                    flying: true,
                    x: 0.85,
                    scale: 1.03
                }
            );

            const green = "#82BE99";
            const dark = "#589D7A";
            const cream = "#E4DDAE";

            ell(
                ctx, p, green,
                0, -0.030, -0.025,
                0.146, 0.155, 0.141
            );

            ell(
                ctx, p, cream,
                0, -0.025, 0.098,
                0.104, 0.115, 0.048
            );

            for (let i = 0; i < 3; i++) {
                tube(
                    ctx,
                    p,
                    "#C8C392",
                    [
                        [-0.069, 0.032 - i * 0.052, 0.124],
                        [0, 0.018 - i * 0.052, 0.146],
                        [0.069, 0.032 - i * 0.052, 0.124]
                    ],
                    0.004,
                    6
                );
            }

            ell(
                ctx, p, green,
                0, 0.170, 0.035,
                0.176, 0.144, 0.156
            );

            ell(
                ctx, p,
                "#A7CF9E",
                0, 0.104, 0.157,
                0.108, 0.068, 0.070
            );

            [-1, 1].forEach(s => {
                F.tapered(
                    ctx,
                    p,
                    "#E8D5AE",
                    [
                        [
                            s * 0.105,
                            0.270,
                            -0.020
                        ],
                        [
                            s * 0.123,
                            0.351,
                            -0.046
                        ],
                        [
                            s * 0.099,
                            0.392,
                            -0.065
                        ]
                    ],
                    [
                        0.045,
                        0.027,
                        0.002
                    ],
                    8, 8
                );

                const ear = ctx.patch(
                    p,
                    dark,
                    [
                        [0, -0.035],
                        [0.105, 0.060],
                        [0.110, -0.040]
                    ],
                    s * 0.142,
                    0.179,
                    -0.041,
                    0.038
                );

                ear.scale.x = s;

                petEye(
                    ctx, p,
                    s * 0.087,
                    0.202,
                    0.169,
                    0.040,
                    "#447C67"
                );

                petBlush(
                    ctx, p,
                    s * 0.130,
                    0.115,
                    0.150,
                    0.7
                );

                ell(
                    ctx, p,
                    dark,
                    s * 0.037,
                    0.134,
                    0.217,
                    0.014,
                    0.010,
                    0.006
                );

                ell(
                    ctx, p,
                    green,
                    s * 0.095,
                    -0.039,
                    0.093,
                    0.041,
                    0.066,
                    0.046
                );

                ell(
                    ctx, p,
                    green,
                    s * 0.093,
                    -0.151,
                    0.038,
                    0.054,
                    0.040,
                    0.066
                );

                for (let i = -1; i <= 1; i++) {
                    tiny(
                        ctx, p,
                        cream,
                        s * 0.093 + i * 0.019,
                        -0.144,
                        0.094,
                        0.011
                    );
                }
            });

            petSmile(
                ctx, p,
                0, 0.072, 0.218,
                0.039,
                "#60806D"
            );

            petWingPair(
                ctx, p,
                0.040,
                -0.105,
                0.111,
                wing => {
                    F.wingSurface(
                        ctx,
                        wing,
                        "#C9BCD9",
                        [
                            ["M", 0, 0],
                            ["Q", 0.10, 0.20, 0.25, 0.25],
                            ["Q", 0.19, 0.09, 0.30, 0.02],
                            ["Q", 0.17, 0.04, 0.18, -0.13],
                            ["Q", 0.09, -0.05, 0, 0]
                        ],
                        0.20,
                        0.012
                    );

                    tube(
                        ctx, wing, dark,
                        [
                            [0, 0, 0],
                            [0.10, 0.15, -0.005],
                            [0.25, 0.25, -0.015]
                        ],
                        0.016,
                        7
                    );

                    tube(
                        ctx, wing, dark,
                        [
                            [0.10, 0.15, -0.005],
                            [0.18, 0.065, -0.010],
                            [0.30, 0.02, -0.018]
                        ],
                        0.010,
                        6
                    );
                }
            );

            const tail = ctx.group(
                p,
                0, -0.085, -0.120
            );

            tail.userData.wag = 1;

            F.tapered(
                ctx,
                tail,
                green,
                [
                    [0, 0, 0],
                    [0.018, -0.015, -0.120],
                    [0.065, 0.020, -0.230],
                    [0.095, 0.095, -0.270]
                ],
                [
                    0.063,
                    0.053,
                    0.032,
                    0.004
                ],
                12, 8
            );

            for (let i = 0; i < 3; i++) {
                ctx.cyl(
                    tail,
                    cream,
                    0.020 + i * 0.022,
                    0.052 + i * 0.022,
                    -0.072 - i * 0.062,
                    0.003,
                    0.029 - i * 0.006,
                    0.066 - i * 0.011,
                    5
                );
            }
        }
    );

    /* ====================================================================
       25. PT_REINDEER — 아기 루돌프

       갈색 사슴, 아이보리색 가슴,
       작은 가지 뿔, 반짝이는 빨간 코,
       금빛 방울 목걸이.
       ==================================================================== */

    register(
        "pet",
        "pt_reindeer",
        "아기 루돌프",
        function (P, ch, ctx) {
            const p = petRoot(
                P, ch, ctx,
                "pt_reindeer"
            );

            const brown = "#A77954";
            const cream = "#EAD4B1";
            const horn = "#75543E";

            ell(
                ctx, p, brown,
                0, 0.162, -0.048,
                0.136, 0.158, 0.140
            );

            ell(
                ctx, p, cream,
                0, 0.175, 0.069,
                0.090, 0.115, 0.049
            );

            ell(
                ctx, p, brown,
                0, 0.355, 0.037,
                0.163, 0.148, 0.142
            );

            ell(
                ctx, p, cream,
                0, 0.302, 0.163,
                0.092, 0.066, 0.063
            );

            [-1, 1].forEach(s => {
                const ear = ctx.group(
                    p,
                    s * 0.150,
                    0.405,
                    -0.018
                );

                ear.rotation.z =
                    -s * 0.80;

                ell(
                    ctx, ear, brown,
                    0, 0.040, 0,
                    0.049, 0.094, 0.033
                );

                ell(
                    ctx, ear,
                    "#D8AE93",
                    0, 0.042, 0.028,
                    0.028, 0.062, 0.009
                );

                const antler = ctx.group(
                    p,
                    s * 0.082,
                    0.459,
                    -0.033
                );

                F.tapered(
                    ctx,
                    antler,
                    horn,
                    [
                        [0, 0, 0],
                        [
                            s * 0.023,
                            0.092,
                            -0.007
                        ],
                        [
                            s * 0.035,
                            0.186,
                            -0.016
                        ]
                    ],
                    [
                        0.028,
                        0.023,
                        0.008
                    ],
                    8, 6
                );

                U.coneBetween(
                    ctx,
                    antler,
                    horn,
                    [
                        s * 0.020,
                        0.075,
                        0
                    ],
                    [
                        -s * 0.057,
                        0.148,
                        0.015
                    ],
                    0.018,
                    0.007,
                    6
                );

                U.coneBetween(
                    ctx,
                    antler,
                    horn,
                    [
                        s * 0.030,
                        0.123,
                        -0.010
                    ],
                    [
                        s * 0.100,
                        0.167,
                        -0.012
                    ],
                    0.016,
                    0.006,
                    6
                );

                petEye(
                    ctx, p,
                    s * 0.076,
                    0.375,
                    0.163,
                    0.038,
                    "#51362D"
                );

                petBlush(
                    ctx, p,
                    s * 0.117,
                    0.309,
                    0.146,
                    0.7,
                    "#D69A88"
                );

                ell(
                    ctx, p, brown,
                    s * 0.080,
                    0.089,
                    0.075,
                    0.043, 0.091, 0.044
                );

                ctx.roundBox(
                    p,
                    "#5B443A",
                    s * 0.080,
                    0.037,
                    0.087,
                    0.085,
                    0.061,
                    0.096,
                    0.017
                );

                for (let i = 0; i < 3; i++) {
                    ell(
                        ctx,
                        p,
                        cream,
                        s * (
                            0.102 +
                            i * 0.009
                        ),
                        0.211 -
                            i * 0.033,
                        -0.090 -
                            i * 0.012,
                        0.014,
                        0.012,
                        0.008
                    );
                }
            });

            ball(
                ctx, p,
                "#D84950",
                0, 0.323, 0.222,
                0.042,
                glow("#CB252D", 0.58)
            );

            tiny(
                ctx, p,
                "#FFD5C8",
                -0.012, 0.338, 0.258,
                0.012
            );

            petSmile(
                ctx, p,
                0, 0.269, 0.216,
                0.029
            );

            U.horizontalTorus(
                ctx, p,
                "#B4424E",
                0, 0.236, 0,
                0.109,
                0.020,
                0.93,
                18
            );

            ball(
                ctx, p,
                "#E9BC5B",
                0, 0.204, 0.125,
                0.034,
                METAL
            );

            const tail = ell(
                ctx, p, brown,
                0, 0.155, -0.176,
                0.046, 0.078, 0.044
            );

            tail.rotation.x = -0.40;
        }
    );

    /* ====================================================================
       26. PT_PARROT — 해적 앵무새

       초록색 몸체, 노란 가슴,
       붉은 날개 포인트와 푸른 꼬리,
       작은 해적 모자.
       ==================================================================== */

    register(
        "pet",
        "pt_parrot",
        "해적 앵무새",
        function (P, ch, ctx) {
            const p = petRoot(
                P, ch, ctx,
                "pt_parrot",
                {
                    flying: true,
                    x: 0.82
                }
            );

            const green = "#64A77A";

            ell(
                ctx, p, green,
                0, -0.012, -0.020,
                0.140, 0.171, 0.134
            );

            ell(
                ctx, p,
                "#EBD17B",
                0, -0.018, 0.091,
                0.106, 0.137, 0.061
            );

            ell(
                ctx, p, green,
                0, 0.171, 0.024,
                0.147, 0.136, 0.133
            );

            [-1, 1].forEach(s => {
                ell(
                    ctx, p,
                    "#EADDBB",
                    s * 0.072,
                    0.167,
                    0.126,
                    0.065, 0.070, 0.028
                );

                petEye(
                    ctx, p,
                    s * 0.075,
                    0.180,
                    0.149,
                    0.032,
                    "#B8843F",
                    s * 0.16
                );

                petBlush(
                    ctx, p,
                    s * 0.113,
                    0.111,
                    0.127,
                    0.7,
                    "#EAA49D"
                );

                ell(
                    ctx, p,
                    "#8B7867",
                    s * 0.052,
                    -0.168,
                    0.045,
                    0.031, 0.032, 0.047
                );
            });

            /*
             * 앵무새의 굽은 큰 부리.
             */

            ell(
                ctx, p,
                "#E7B250",
                0, 0.127, 0.164,
                0.061, 0.055, 0.055
            );

            ctx.patch(
                p,
                "#D09442",
                [
                    [-0.048, 0.040],
                    [0.035, 0.040],
                    [0.055, 0],
                    [0.008, -0.057],
                    [-0.020, -0.026]
                ],
                0, 0.105, 0.188,
                0.038
            );

            petWingPair(
                ctx, p,
                0.045,
                -0.015,
                0.118,
                wing => {
                    ell(
                        ctx, wing,
                        "#408C69",
                        0.105, -0.045, 0,
                        0.145, 0.078, 0.042
                    );

                    for (let i = 0; i < 3; i++) {
                        ell(
                            ctx, wing,
                            i === 0
                                ? "#E58B67"
                                : "#6AADD6",
                            0.073 + i * 0.053,
                            -0.081 - i * 0.014,
                            0.014,
                            0.039,
                            0.069,
                            0.023
                        ).rotation.z = 0.55;
                    }
                }
            );

            for (let i = -1; i <= 1; i++) {
                const feather = ell(
                    ctx, p,
                    i === 0
                        ? "#4F80BA"
                        : "#67A1C8",
                    i * 0.032,
                    -0.130,
                    -0.177,
                    0.034,
                    0.050,
                    0.140
                );

                feather.rotation.x =
                    -0.33;

                feather.rotation.y =
                    i * 0.20;
            }

            /*
             * 해적 앵무새 전용 미니 삼각 모자.
             */

            ctx.loft(
                p,
                "#34313E",
                [
                    [0.246, 0.117, 0.112],
                    [0.299, 0.130, 0.119],
                    [0.365, 0.081, 0.079],
                    [0.385, 0.015, 0.015]
                ],
                0, 0, -0.010,
                12
            );

            const outline = [
                [-0.198, 0.258],
                [-0.137, 0.307],
                [-0.066, 0.387],
                [0, 0.409],
                [0.066, 0.387],
                [0.137, 0.307],
                [0.198, 0.258],
                [0.098, 0.238],
                [-0.098, 0.238]
            ];

            ctx.patch(
                p,
                "#302B39",
                outline,
                0, 0, 0.080,
                0.046
            );

            tube(
                ctx, p,
                "#DEB968",
                outline
                    .slice(0, 7)
                    .map(v => [
                        v[0],
                        v[1] - 0.005,
                        0.130
                    ]),
                0.007,
                12
            );

            U.decal(
                ctx,
                p,
                "parrot-skull",
                (g, w, h) => {
                    g.clearRect(0, 0, w, h);

                    g.fillStyle = "#F5E9CB";

                    g.beginPath();
                    g.ellipse(
                        64, 53,
                        37, 34,
                        0, 0, TAU
                    );
                    g.fill();

                    g.fillRect(
                        46, 65, 36, 23
                    );

                    g.strokeStyle = "#F5E9CB";
                    g.lineWidth = 8;

                    g.beginPath();
                    g.moveTo(27, 94);
                    g.lineTo(101, 113);
                    g.moveTo(101, 94);
                    g.lineTo(27, 113);
                    g.stroke();

                    g.fillStyle = "#302B39";

                    [-1, 1].forEach(s => {
                        g.beginPath();
                        g.arc(
                            64 + s * 13,
                            53,
                            9,
                            0, TAU
                        );
                        g.fill();
                    });
                },
                0, 0.324, 0.129,
                0.088, 0.088
            );
        }
    );

    /* ====================================================================
       27. PT_BAT — 아기 박쥐

       어두운 보라색 솜털 몸체,
       커다란 귀, 초롱초롱한 눈,
       막 형태의 펄럭이는 날개.
       ==================================================================== */

    register(
        "pet",
        "pt_bat",
        "아기 박쥐",
        function (P, ch, ctx) {
            const p = petRoot(
                P, ch, ctx,
                "pt_bat",
                {
                    flying: true,
                    x: 0.88
                }
            );

            const purple = "#6C5B86";
            const dark = "#534761";

            ell(
                ctx, p, purple,
                0, -0.040, 0,
                0.118, 0.136, 0.108
            );

            ell(
                ctx, p,
                "#9281A8",
                0, -0.037, 0.085,
                0.076, 0.089, 0.032
            );

            ell(
                ctx, p, purple,
                0, 0.140, 0.028,
                0.166, 0.146, 0.140
            );

            [-1, 1].forEach(s => {
                const ear = ctx.group(
                    p,
                    s * 0.106,
                    0.239,
                    0.006
                );

                ear.rotation.z =
                    -s * 0.25;

                ctx.patch(
                    ear,
                    dark,
                    [
                        [-0.064, -0.025],
                        [-0.046, 0.110],
                        [0.008, 0.196],
                        [0.075, 0.035],
                        [0.070, -0.025]
                    ],
                    0, 0, -0.035,
                    0.070
                );

                ctx.patch(
                    ear,
                    "#B78DB6",
                    [
                        [-0.038, 0.005],
                        [-0.020, 0.095],
                        [0.008, 0.140],
                        [0.043, 0.010]
                    ],
                    0, 0, 0.037,
                    0.006
                );

                petEye(
                    ctx, p,
                    s * 0.071,
                    0.154,
                    0.153,
                    0.041,
                    "#AC83D4"
                );

                petBlush(
                    ctx, p,
                    s * 0.117,
                    0.091,
                    0.132,
                    0.8,
                    "#D392B5"
                );

                ell(
                    ctx, p,
                    dark,
                    s * 0.058,
                    -0.161,
                    0.025,
                    0.035, 0.033, 0.042
                );
            });

            ell(
                ctx, p,
                "#BD95B4",
                0, 0.092, 0.164,
                0.026, 0.016, 0.017
            );

            petSmile(
                ctx, p,
                0, 0.056, 0.164,
                0.036,
                "#45384E"
            );

            // 작고 귀여운 송곳니
            [-1, 1].forEach(s => {
                ctx.patch(
                    p,
                    "#F9EFE7",
                    [
                        [-0.011, 0.008],
                        [0.011, 0.008],
                        [0, -0.019]
                    ],
                    s * 0.023,
                    0.049,
                    0.169,
                    0.006
                );
            });

            petWingPair(
                ctx, p,
                0.010,
                -0.047,
                0.105,
                wing => {
                    const outline = [
                        ["M", 0, 0],
                        ["Q", 0.08, 0.20, 0.20, 0.24],
                        ["L", 0.37, 0.22],
                        ["Q", 0.28, 0.10, 0.40, 0.025],
                        ["Q", 0.25, 0.04, 0.27, -0.12],
                        ["Q", 0.16, -0.055, 0.12, -0.15],
                        ["Q", 0.06, -0.07, 0, 0]
                    ];

                    F.wingSurface(
                        ctx,
                        wing,
                        "#A58BB7",
                        outline,
                        0.14,
                        0.014
                    );

                    tube(
                        ctx,
                        wing,
                        dark,
                        [
                            [0, 0, 0],
                            [0.10, 0.170, -0.004],
                            [0.20, 0.24, -0.008],
                            [0.37, 0.22, -0.018]
                        ],
                        0.017,
                        10
                    );

                    [
                        [0.40, 0.025],
                        [0.27, -0.12],
                        [0.12, -0.15]
                    ].forEach(v => {
                        tube(
                            ctx,
                            wing,
                            dark,
                            [
                                [0.20, 0.24, -0.008],
                                [
                                    (0.20 + v[0]) * 0.5,
                                    (0.24 + v[1]) * 0.5,
                                    -0.009
                                ],
                                [
                                    v[0],
                                    v[1],
                                    -0.14 * v[0] * v[0]
                                ]
                            ],
                            0.008,
                            7
                        );
                    });
                }
            );
        }
    );

    /* ====================================================================
       28. PT_PUMPKIN — 꼬마 호박

       호박 골이 있는 실제 입체 몸통.
       초록 꼭지, 잎과 덩굴,
       발광하는 잭오랜턴 얼굴.

       표면의 어두운 홈과 안쪽 발광 문양을 사용.
       얼굴 전체를 검은 평면으로 덮지 않습니다.
       ==================================================================== */

    function pumpkinGeometry(ctx) {
        return ctx.geo(
            "av2:p9:pet-pumpkin",
            () => {
                const geo = new T.SphereGeometry(
                    1,
                    32,
                    14
                );

                const p =
                    geo.attributes.position;

                for (let i = 0; i < p.count; i++) {
                    const x = p.getX(i);
                    const y = p.getY(i);
                    const z = p.getZ(i);

                    const a =
                        Math.atan2(z, x);

                    const wave =
                        1 +
                        0.085 *
                        Math.cos(a * 8) *
                        Math.sqrt(
                            Math.max(
                                0,
                                1 - y * y
                            )
                        );

                    p.setXYZ(
                        i,
                        x * wave * 0.224,
                        y * 0.174,
                        z * wave * 0.192
                    );
                }

                p.needsUpdate = true;

                geo.computeVertexNormals();
                geo.computeBoundingSphere();

                return geo;
            }
        );
    }

    register(
        "pet",
        "pt_pumpkin",
        "꼬마 호박",
        function (P, ch, ctx) {
            const p = petRoot(
                P, ch, ctx,
                "pt_pumpkin"
            );

            ctx.mesh(
                p,
                pumpkinGeometry(ctx),
                "#E3933C",
                0, 0.212, 0,
                {
                    phong: true,
                    shine: 30,
                    specular: "#F3C179"
                }
            );

            ctx.loft(
                p,
                "#638248",
                [
                    [0, 0.046, 0.042],
                    [0.040, 0.033, 0.030],
                    [0.093, 0.027, 0.024, 0, -0.015],
                    [0.115, 0.020, 0.019, 0, -0.030]
                ],
                0, 0.364, 0,
                10
            );

            const leaf = ell(
                ctx, p,
                "#82A85D",
                0.062,
                0.401,
                0.017,
                0.085,
                0.026,
                0.050
            );

            leaf.rotation.z = 0.24;

            tube(
                ctx,
                p,
                "#98B96B",
                [
                    [0.015, 0.396, 0.020],
                    [0.062, 0.408, 0.029],
                    [0.126, 0.427, 0.028]
                ],
                0.004,
                5
            );

            tube(
                ctx,
                p,
                "#6E924F",
                [
                    [-0.018, 0.420, 0],
                    [-0.088, 0.460, 0.013],
                    [-0.130, 0.428, 0.050],
                    [-0.100, 0.395, 0.063],
                    [-0.064, 0.417, 0.065]
                ],
                0.009,
                10
            );

            const inner = "#70401F";
            const lit = "#FFE097";

            [-1, 1].forEach(s => {
                const eye = ctx.group(
                    p,
                    s * 0.080,
                    0.252,
                    0.180
                );

                eye.rotation.y =
                    s * 0.19;

                eye.rotation.z =
                    -s * 0.12;

                const shape = [
                    [-0.047, -0.025],
                    [0, 0.051],
                    [0.047, -0.025]
                ];

                ctx.patch(
                    eye,
                    inner,
                    shape,
                    0, 0, -0.005,
                    0.018
                );

                ctx.patch(
                    eye,
                    lit,
                    shape.map(v => [
                        v[0] * 0.77,
                        v[1] * 0.77
                    ]),
                    0, 0, 0.015,
                    0.003,
                    glow("#FFA92E", 0.95)
                );

                petBlush(
                    ctx, p,
                    s * 0.135,
                    0.195,
                    0.157,
                    0.65,
                    "#D8793D",
                    s * 0.4
                );
            });

            /*
             * 작은 삼각 코.
             */

            ctx.patch(
                p,
                "#A55C27",
                [
                    [-0.018, -0.012],
                    [0, 0.019],
                    [0.018, -0.012]
                ],
                0, 0.204, 0.204,
                0.008
            );

            /*
             * 잭오랜턴의 지그재그 웃는 입.
             */

            const mouth = [
                [-0.102, 0.022],
                [-0.056, 0.002],
                [-0.035, 0.014],
                [-0.012, -0.008],
                [0.016, 0.011],
                [0.042, -0.001],
                [0.102, 0.022],
                [0.070, -0.037],
                [0.028, -0.050],
                [-0.028, -0.050],
                [-0.070, -0.037]
            ];

            ctx.patch(
                p,
                inner,
                mouth,
                0, 0.153, 0.187,
                0.017
            );

            ctx.patch(
                p,
                lit,
                mouth.map(v => [
                    v[0] * 0.85,
                    v[1] * 0.72
                ]),
                0, 0.153, 0.206,
                0.003,
                glow("#FFA52C", 0.9)
            );

            petPaws(
                ctx,
                p,
                "#AA783B",
                0.103,
                0.035,
                0.045,
                0.85
            );
        }
    );

    /* ====================================================================
       29. FINAL INVENTORY

       모든 아티팩트 및 펫 등록 여부 확인.
       ==================================================================== */

    const EXPECTED = {
        art: [
            "af_none",
            "af_note",
            "af_balloon",
            "af_coin",
            "af_book",
            "af_drone",
            "af_orb",
            "af_sword",
            "af_crown",
            "af_snow",
            "af_star",
            "af_club",
            "af_candle"
        ],

        pet: [
            "pt_none",
            "pt_hamster",
            "pt_slime",
            "pt_cat",
            "pt_dog",
            "pt_bird",
            "pt_penguin",
            "pt_ghost",
            "pt_dragon",
            "pt_reindeer",
            "pt_parrot",
            "pt_bat",
            "pt_pumpkin"
        ]
    };

    const missing = [];

    Object.keys(EXPECTED).forEach(slot => {
        EXPECTED[slot].forEach(id => {
            if (
                typeof AV2.SLOT[slot][id] !==
                "function"
            ) {
                missing.push(id);
            }
        });
    });

    if (missing.length) {
        throw new Error(
            "AV2 Part 9 missing items: " +
            missing.join(", ")
        );
    }

    AV2.artifactInventory = function () {
        return EXPECTED.art.map(id => ({
            ...INFO[id],

            implemented:
                typeof ART[id] ===
                "function"
        }));
    };

    AV2.petInventory = function () {
        return EXPECTED.pet.map(id => ({
            ...INFO[id],

            implemented:
                typeof PET[id] ===
                "function"
        }));
    };

    /* ====================================================================
       30. SLOT STATISTICS
       ==================================================================== */

    AV2.inspectFinalItems = function (
        character
    ) {
        const root =
            character.g ||
            character;

        const result = {};

        ["art", "pet"].forEach(slot => {
            const layers = [];

            root.traverse(node => {
                if (
                    node.name &&
                    node.name.indexOf(
                        "wear_" + slot + "_"
                    ) === 0
                ) {
                    layers.push(node);
                }
            });

            const stats = {
                triangles: 0,
                meshes: 0,
                drawCalls: 0,
                spin: 0,
                spinY: 0,
                hop: 0,
                flap: 0,
                bob: 0,
                flick: 0,
                wag: 0
            };

            layers.forEach(node => {
                const data =
                    AV2.inspect(node);

                stats.triangles +=
                    data.triangles || 0;

                stats.meshes +=
                    data.meshes || 0;

                stats.drawCalls +=
                    data.drawCalls ||
                    data.estimatedDrawCalls ||
                    0;

                node.traverse(n => {
                    [
                        "spin",
                        "spinY",
                        "hop",
                        "flap",
                        "bob",
                        "flick",
                        "wag"
                    ].forEach(key => {
                        if (
                            n.userData[key] != null
                        ) {
                            stats[key]++;
                        }
                    });
                });
            });

            result[slot] = stats;
        });

        return result;
    };

    /* ====================================================================
       31. PART 9 ITEM TEST

       실제 AV2.build를 통한 26개 슬롯 생성 테스트.

       등록되어 있어도 화면에 생성되지 않는 문제를
       확인하기 위해 메쉬 수 0인 경우 ERROR 처리.
       ==================================================================== */

    AV2.testFinalItems = function (
        character = {},
        equipment = {},
        hooks = {}
    ) {
        const rows = [];

        Object.keys(EXPECTED).forEach(slot => {
            EXPECTED[slot].forEach(id => {
                let P = null;

                try {
                    P = AV2.build(
                        {
                            g: "m",
                            skin: "#F0C5A0",
                            hair: "#483126",
                            eye: "#45302A",
                            ht: 1,
                            hs: 1,
                            ...character
                        },
                        {
                            hair: "hair_basic",
                            outfit: "out_tee",
                            art: "af_none",
                            pet: "pt_none",
                            ...equipment,
                            [slot]: id
                        },
                        hooks
                    );

                    const info =
                        AV2.inspectFinalItems(P);

                    const item = info[slot];

                    const total =
                        AV2.inspect(P);

                    let valid = true;
                    let message = "";

                    if (
                        !id.endsWith("_none") &&
                        item.meshes === 0
                    ) {
                        valid = false;

                        message =
                            "Registered but no visible mesh";
                    }

                    if (
                        slot === "pet" &&
                        id !== "pt_none" &&
                        item.hop < 1
                    ) {
                        valid = false;

                        message =
                            "Missing pet hop";
                    }

                    if (
                        id === "af_drone" &&
                        item.spin !== 4
                    ) {
                        valid = false;

                        message =
                            "Drone needs 4 spinning propellers";
                    }

                    if (
                        [
                            "pt_bird",
                            "pt_dragon",
                            "pt_parrot",
                            "pt_bat"
                        ].includes(id) &&
                        item.flap !== 2
                    ) {
                        valid = false;

                        message =
                            "Flying pet needs 2 flap pivots";
                    }

                    rows.push({
                        slot,
                        id,

                        status:
                            valid
                                ? "OK"
                                : "ERROR",

                        meshes:
                            item.meshes,

                        triangles:
                            item.triangles,

                        drawCalls:
                            item.drawCalls,

                        spin:
                            item.spin,

                        hop:
                            item.hop,

                        flap:
                            item.flap,

                        totalTriangles:
                            total.triangles,

                        message
                    });
                } catch (error) {
                    rows.push({
                        slot,
                        id,
                        status: "ERROR",

                        message:
                            error.message ||
                            String(error)
                    });
                } finally {
                    if (
                        P &&
                        typeof AV2.disposeFX ===
                        "function"
                    ) {
                        AV2.disposeFX(P);
                    }
                }
            });
        });

        return rows;
    };

    /* ====================================================================
       32. FIX VALIDATION

       야구모자 전면 챙 존재 여부와
       프랑켄 볼트 메쉬 생성 여부 확인.

       이 테스트는 렌더링 이미지가 아니라
       구조적 등록 및 생성 상태를 검사합니다.
       ==================================================================== */

    AV2.testPart9Fixes = function () {
        const result = [];

        [
            {
                id: "hat_cap",
                eq: {
                    hair: "hair_basic",
                    hat: "hat_cap"
                }
            },

            {
                id: "hb_frank",
                eq: {
                    hair: "hair_basic",
                    band: "hb_frank"
                }
            }
        ].forEach(test => {
            let P = null;

            try {
                P = AV2.build(
                    {
                        g: "m",
                        ht: 1,
                        hs: 1
                    },
                    {
                        outfit: "out_tee",
                        ...test.eq
                    },
                    {}
                );

                const node =
                    P.g.getObjectByName(
                        test.id
                    );

                let triangles = 0;

                if (node) {
                    triangles =
                        AV2.inspect(node)
                            .triangles || 0;
                }

                let frontOnly = null;

                if (
                    test.id === "hat_cap" &&
                    node
                ) {
                    const bill =
                        node.getObjectByName(
                            "baseball_front_bill"
                        );

                    if (bill) {
                        const positions =
                            bill.geometry
                                .attributes.position;

                        frontOnly = true;

                        for (
                            let i = 0;
                            i < positions.count;
                            i++
                        ) {
                            if (
                                positions.getZ(i) <
                                0
                            ) {
                                frontOnly = false;
                                break;
                            }
                        }
                    } else {
                        frontOnly = false;
                    }
                }

                result.push({
                    id: test.id,

                    status:
                        node &&
                        triangles > 0 &&
                        frontOnly !== false
                            ? "OK"
                            : "ERROR",

                    triangles,
                    frontOnly
                });
            } catch (error) {
                result.push({
                    id: test.id,
                    status: "ERROR",
                    message:
                        error.message ||
                        String(error)
                });
            } finally {
                if (
                    P &&
                    typeof AV2.disposeFX ===
                    "function"
                ) {
                    AV2.disposeFX(P);
                }
            }
        });

        return result;
    };

    /* ====================================================================
       33. COMPLETE REGISTRY AUDIT

       Part 5~9에서 구현한 모든 장착 슬롯 수 확인.
       ==================================================================== */

    const SLOT_TARGETS = {
        hat: 26,
        band: 13,
        glasses: 10,
        pierce: 7,
        acc: 10,
        wings: 7,
        tail: 7,
        aura: 9,
        art: 13,
        pet: 13
    };

    AV2.auditEquipment = function () {
        return Object.keys(
            SLOT_TARGETS
        ).map(slot => {
            const registry =
                AV2.SLOT[slot] || {};

            const ids = Object.keys(
                registry
            ).filter(id =>
                typeof registry[id] ===
                    "function"
            );

            const expected =
                SLOT_TARGETS[slot];

            return {
                slot,
                expected,

                registered:
                    ids.length,

                status:
                    ids.length >= expected
                        ? "OK"
                        : "MISSING",

                ids
            };
        });
    };

    /* ====================================================================
       34. COMPLETE BUILD SMOKE TEST

       대표 코디 12개 생성.
       의상 + 얼굴 + 모자 + 머리띠 + 안경 +
       피어싱 + 몸 액세서리 + 날개 + 꼬리 +
       오라 + 아티팩트 + 펫.

       실제 시각적 관통 여부는 브라우저에서 검수.
       ==================================================================== */

    AV2.testCompleteAvatars = function () {
        const combinations = [
            {
                name: "기본 남자",
                ch: { g: "m" },
                eq: {}
            },

            {
                name: "기본 여자",
                ch: { g: "f" },
                eq: {}
            },

            {
                name: "야구모자 직장인",
                ch: { g: "m" },
                eq: {
                    outfit: "out_tee",
                    hat: "hat_cap",
                    glasses: "gl_round",
                    acc: "ac_badge",
                    art: "af_coin",
                    pet: "pt_hamster"
                }
            },

            {
                name: "프랑켄슈타인",
                ch: { g: "m" },
                eq: {
                    outfit: "out_frank",
                    shape: "sh_frank",
                    band: "hb_frank",
                    aura: "au_dark",
                    art: "af_candle",
                    pet: "pt_ghost"
                }
            },

            {
                name: "숲의 요정",
                ch: { g: "f" },
                eq: {
                    hair: "hair_long",
                    band: "hb_flower",
                    wings: "wg_fairy",
                    tail: "tl_fox",
                    aura: "au_love",
                    art: "af_orb",
                    pet: "pt_bird"
                }
            },

            {
                name: "산타",
                ch: { g: "m" },
                eq: {
                    outfit: "out_santa",
                    hat: "hat_santa",
                    face: "face_beard",
                    acc: "ac_sack",
                    aura: "au_snow",
                    art: "af_star",
                    pet: "pt_reindeer"
                }
            },

            {
                name: "해적 선장",
                ch: { g: "m" },
                eq: {
                    outfit: "out_pirate",
                    hat: "hat_pirate",
                    glasses: "gl_eyepatch",
                    pierce: "pc_ring",
                    art: "af_sword",
                    pet: "pt_parrot"
                }
            },

            {
                name: "미래형 엔지니어",
                ch: { g: "f" },
                eq: {
                    outfit: "out_astro",
                    glasses: "gl_vr",
                    wings: "wg_mech",
                    aura: "au_speed",
                    art: "af_drone",
                    pet: "pt_slime"
                }
            },

            {
                name: "황금 천사",
                ch: { g: "f" },
                eq: {
                    outfit: "out_lux",
                    hat: "hat_crown",
                    band: "hb_angel",
                    wings: "wg_gold",
                    aura: "au_gold",
                    art: "af_crown",
                    pet: "pt_cat"
                }
            },

            {
                name: "할로윈 악마",
                ch: { g: "m" },
                eq: {
                    hat: "hat_pumpkin",
                    band: "hb_devil",
                    wings: "wg_devil",
                    tail: "tl_devil",
                    aura: "au_fire",
                    art: "af_club",
                    pet: "pt_pumpkin"
                }
            },

            {
                name: "마법학교",
                ch: { g: "f" },
                eq: {
                    outfit: "out_school",
                    hat: "hat_witch",
                    hair: "hair_bob",
                    glasses: "gl_round",
                    art: "af_book",
                    pet: "pt_bat"
                }
            },

            {
                name: "겨울 드래곤",
                ch: { g: "m" },
                eq: {
                    hat: "hat_dino",
                    tail: "tl_dino",
                    aura: "au_ice",
                    art: "af_snow",
                    pet: "pt_dragon"
                }
            }
        ];

        return combinations.map(test => {
            let P = null;

            try {
                P = AV2.build(
                    {
                        ht: 1,
                        hs: 1,
                        skin: "#F0C5A0",
                        hair: "#483126",
                        eye: "#45302A",
                        ...test.ch
                    },
                    test.eq,
                    {}
                );

                const stats =
                    AV2.inspect(P);

                return {
                    name: test.name,
                    status: "OK",

                    triangles:
                        stats.triangles,

                    meshes:
                        stats.meshes,

                    drawCalls:
                        stats.drawCalls ||
                        stats.estimatedDrawCalls ||
                        0,

                    target4000:
                        stats.triangles <= 4000
                            ? "PASS"
                            : "OVER",

                    target8000:
                        stats.triangles <= 8000
                            ? "PASS"
                            : "OVER"
                };
            } catch (error) {
                return {
                    name: test.name,
                    status: "ERROR",
                    message:
                        error.message ||
                        String(error)
                };
            } finally {
                if (
                    P &&
                    typeof AV2.disposeFX ===
                    "function"
                ) {
                    AV2.disposeFX(P);
                }
            }
        });
    };

    /* ====================================================================
       35. FINAL UTILITIES / VERSION
       ==================================================================== */

    AV2.ARTIFACT_UTIL = {
        artifactRoot,
        miniCrown,
        baseballBillGeometry
    };

    AV2.PET_UTIL = {
        petRoot,
        petEye,
        petBlush,
        petSmile,
        petPaws,
        petWingPair,
        birdBeak,
        pumpkinGeometry
    };

    AV2.VERSION = "2.0-part9-complete";

    console.info(
        "[AV2] Part 9 loaded.",
        {
            fixes: [
                "hat_cap",
                "hb_frank"
            ],

            artifacts: EXPECTED.art.length,
            pets: EXPECTED.pet.length,

            total: 26,

            missing,

            threeRevision:
                T.REVISION
        }
    );

})();

/* ========================================================================

   PART 9 — FINAL IMPLEMENTATION CHECKLIST

   수정 사항
   [x] hat_cap  전면 챙만 존재하는 야구모자
   [x] hb_frank 목 양옆으로 돌출되는 프랑켄 볼트

   아티팩트 13종
   [x] af_none
   [x] af_note
   [x] af_balloon
   [x] af_coin
   [x] af_book
   [x] af_drone
   [x] af_orb
   [x] af_sword
   [x] af_crown
   [x] af_snow
   [x] af_star
   [x] af_club
   [x] af_candle

   펫 13종
   [x] pt_none
   [x] pt_hamster
   [x] pt_slime
   [x] pt_cat
   [x] pt_dog
   [x] pt_bird
   [x] pt_penguin
   [x] pt_ghost
   [x] pt_dragon
   [x] pt_reindeer
   [x] pt_parrot
   [x] pt_bat
   [x] pt_pumpkin

   ------------------------------------------------------------------------
   권장 코드 로딩 순서
   ------------------------------------------------------------------------

   Three.js r128
   Part 1 — Core / Build / Bottom / Shoes / Socks
   Part 2 — Hair
   Part 3 — Outfits A
   Part 4 — Outfits B
   Part 4b FIX1
   FIX2
   Part 5 — Face
   Part 6 — Hats
   Part 7 — Accessories
   Part 8 — Wings / Tails / Auras
   Part 9 — Artifacts / Pets / Final Fix

   Part 9는 반드시 Part 6 및 Part 7보다 나중에 로드해야
   hat_cap과 hb_frank의 수정 버전이 적용됩니다.

   수정 코드는 새로 AV2.build를 호출할 때 적용됩니다.
   이미 화면에 생성된 캐릭터는 재생성해야 합니다.

   ------------------------------------------------------------------------
   검수 1 — 수정된 야구모자와 프랑켄 볼트
   ------------------------------------------------------------------------

   console.table(
       AV2.testPart9Fixes()
   );

   ------------------------------------------------------------------------
   검수 2 — 아티팩트 및 펫 26종
   ------------------------------------------------------------------------

   console.table(
       AV2.testFinalItems()
   );

   ------------------------------------------------------------------------
   검수 3 — 등록된 전체 장착 슬롯
   ------------------------------------------------------------------------

   console.table(
       AV2.auditEquipment()
   );

   ------------------------------------------------------------------------
   검수 4 — 전체 코디 생성 테스트
   ------------------------------------------------------------------------

   console.table(
       AV2.testCompleteAvatars()
   );

   ------------------------------------------------------------------------
   검수 5 — 오류 항목만 출력
   ------------------------------------------------------------------------

   const results = [
       ...AV2.testPart9Fixes(),
       ...AV2.testFinalItems(),
       ...AV2.testCompleteAvatars()
   ];

   console.table(
       results.filter(
           row => row.status === "ERROR"
       )
   );

   ------------------------------------------------------------------------
   최종 AV2.build 사용 예시
   ------------------------------------------------------------------------

   const P = AV2.build(
       {
           g: "f",
           skin: "#F0C5A0",
           hair: "#483126",
           hair2: "#DC8BAD",
           eye: "#769E83",
           ht: 1,
           hs: 1
       },
       {
           hair: "hair_long",
           outfit: "out_cardigan",
           bottom: "bt_basic",
           shoes: "shoe_basic",
           socks: "sk_none",

           eyes: "eye_sparkle",
           mouth: "m_cat",
           nose: "n_basic",
           ears: "ear_basic",
           shape: "sh_round",
           face: "face_blush",
           expr: "ex_heart",

           hat: "hat_cap",
           band: "hb_sprout",
           glasses: "gl_round",
           pierce: "pc_drop",
           acc: "ac_badge",

           wings: "wg_fairy",
           tail: "tl_fox",
           aura: "au_love",

           art: "af_book",
           pet: "pt_cat"
       },
       {
           gold: false
       }
   );

   scene.add(P.g);

   console.log(
       AV2.inspect(P)
   );

   console.log(
       AV2.inspectFinalItems(P)
   );

   ------------------------------------------------------------------------
   추가된 최종 API
   ------------------------------------------------------------------------

   AV2.artifactInventory()
   AV2.petInventory()
   AV2.inspectFinalItems(P)
   AV2.testFinalItems()
   AV2.testPart9Fixes()
   AV2.auditEquipment()
   AV2.testCompleteAvatars()

   AV2.ARTIFACT_UTIL
   AV2.PET_UTIL

   P.artifact
   P.art
   P.pet
   P.petHop

   ------------------------------------------------------------------------
   최종 장착 아이템 레지스트리 수
   ------------------------------------------------------------------------

   모자           26
   머리띠         13
   안경           10
   피어싱          7
   몸 액세서리     10
   날개            7
   꼬리            7
   오라            9
   아티팩트       13
   펫             13

   합계          115개

   얼굴 시스템, 의상, 헤어, 하의, 신발, 양말 제외.
   각 슬롯의 미착용 항목 포함.

   ========================================================================
   END OF AV2 CHARACTER ENGINE — PART 9 / 9
   ======================================================================== */