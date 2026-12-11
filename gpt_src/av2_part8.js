/* ========================================================================
   월루 컴퍼니 — AV2 CHARACTER ENGINE
   PART 8 / 9 — WINGS / TAILS / AURAS

   Three.js r128 전용
   외부 모델 / 이미지 / 라이브러리 사용 없음

   [구현 범위]

   WINGS — 날개 7종
   01. wg_none        없음
   02. wg_fairy       요정 날개
   03. wg_butterfly   나비 날개
   04. wg_angel       천사 날개
   05. wg_devil       악마 날개
   06. wg_mech        기계 날개
   07. wg_gold        황금 날개

   TAILS — 꼬리 7종
   01. tl_none        없음
   02. tl_bunny       토끼 솜꼬리
   03. tl_cat         고양이 꼬리
   04. tl_fox         여우 꼬리
   05. tl_devil       악마 꼬리
   06. tl_dino        공룡 꼬리
   07. tl_deer        사슴 꼬리

   AURAS — 오라 9종
   01. au_none        없음
   02. au_love        러브
   03. au_ice         얼음
   04. au_fire        불꽃
   05. au_dark        어둠
   06. au_rainbow     무지개
   07. au_gold        황금
   08. au_snow        함박눈
   09. au_speed       잔상

   총 23개 슬롯.
   실제 장착 효과 20종 + 미착용 3종.

   [적용 방법]
   Part 1~7 코드 뒤에 그대로 이어 붙입니다.
   AV2.build 및 AV2.applyExtras 수정 불필요.

   [좌표]
   날개 : P.chest, 등 방향 -Z
   꼬리 : P.body, 골반 높이 y=0.55 부근
   오라 : P.g, 발밑부터 전신

   [애니메이션]
   날개 : flap = 1 / -1
   꼬리 : wag = 1
   오라 : spinY / flick / rise / fall / opu / zap

   기존 게임 애니메이션 루프에서 처리하도록
   별도의 requestAnimationFrame을 생성하지 않습니다.

   [최적화]
   - 지오메트리 / 재질 / 텍스처 캐시 재사용
   - 좌우 날개 지오메트리 공유
   - 날개 표면의 반복 무늬는 텍스처 활용
   - 오라당 움직이는 파티클 최대 30개 이하
   - 오라는 MeshBasicMaterial, depthWrite:false
   - 불투명도 애니메이션이 있는 재질만 개별 복제
   - 투명 효과에는 그림자 생성 비활성화
   - CapsuleGeometry 및 Texture.userData 사용하지 않음

   [검증 범위]
   첨부된 Part 1 및 앞서 작성한 Part 5~7의 API 기준 구현.
   실제 게임 애니메이션 루프와 전체 렌더링은 미검증 상태입니다.
   flap / wag / rise 등의 값은 요청서 규격을 따릅니다.

   망토, 우주복, 선물 자루 등 특수 의상 조합은
   게임 내에서 추가 관통 검수가 필요합니다.

   기존 캐릭터의 기본 삼각형 수가 이미 목표치를 초과하므로
   이번 파트만으로 전체 4,000 triangles는 보장하지 않습니다.

   ======================================================================== */

(function () {
    "use strict";

    const T = window.THREE;
    const AV2 = window.AV2;

    if (
        !T ||
        !AV2 ||
        !AV2.SLOT ||
        !AV2.CACHE ||
        !AV2.HAT_UTIL ||
        !AV2.ACCESSORY_UTIL
    ) {
        throw new Error(
            "AV2 Part 8 requires Parts 1 through 7."
        );
    }

    const PI = Math.PI;
    const TAU = PI * 2;

    const WINGS = AV2.SLOT.wings =
        AV2.SLOT.wings || Object.create(null);

    const TAIL = AV2.SLOT.tail =
        AV2.SLOT.tail || Object.create(null);

    const AURA = AV2.SLOT.aura =
        AV2.SLOT.aura || Object.create(null);

    const U = AV2.HAT_UTIL;
    const A = AV2.ACCESSORY_UTIL;

    const F = AV2.FX_UTIL =
        AV2.FX_UTIL || Object.create(null);

    const INFO = AV2.FX_INFO =
        AV2.FX_INFO || Object.create(null);

    const REGISTRY = {
        wings: WINGS,
        tail: TAIL,
        aura: AURA
    };

    const noop = function () {};

    /* ====================================================================
       01. COMMON UTILITIES
       ==================================================================== */

    function register(slot, id, name, fn) {
        REGISTRY[slot][id] = fn;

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
            10, 6,
            options
        );
    }

    function ball(
        ctx, p, color,
        x, y, z,
        radius,
        options = {}
    ) {
        return ctx.sphere(
            p, color,
            x, y, z,
            radius,
            8, 5,
            options
        );
    }

    function layer(
        ctx,
        slot,
        joint,
        id
    ) {
        return ctx.group(
            ctx.wear(slot, joint),
            0, 0, 0,
            id
        );
    }

    function rand(index, seed = 1) {
        const n = Math.sin(
            index * 127.1 +
            seed * 311.7
        ) * 43758.5453123;

        return n - Math.floor(n);
    }

    function lerp(a, b, t) {
        return a + (b - a) * t;
    }

    function v3(p) {
        return new T.Vector3(
            p[0], p[1], p[2]
        );
    }

    function safeNumber(value, fallback) {
        const n = Number(value);

        return Number.isFinite(n) &&
            n > 0
                ? n
                : fallback;
    }

    /* ====================================================================
       02. BACK ATTACHMENT

       의상 표면과 액세서리의 두께를 고려하여
       날개와 꼬리의 부착 위치를 계산합니다.
       ==================================================================== */

    function wingBackZ(
        P,
        ctx,
        x,
        y
    ) {
        const hit = A.bodySurface(
            P, ctx,
            x, y,
            0.035,
            -1
        );

        let z = Math.min(
            -0.225,
            hit[2]
        );

        if (
            ctx.eq.outfit === "out_astro"
        ) {
            z -= 0.095;
        }

        if (
            ctx.eq.outfit === "out_hero"
        ) {
            z -= 0.035;
        }

        /*
         * 선물 자루는 등 중앙을 크게 차지하므로
         * 날개 뿌리를 살짝 바깥쪽으로 이동합니다.
         */

        if (
            ctx.eq.acc === "ac_sack"
        ) {
            z -= 0.110;
        }

        return z;
    }

    /*
     * 좌우 날개 피벗을 각각 생성합니다.
     *
     * pivot : 실제 애니메이션 대상
     * shape : 좌우 반전 및 기본 자세 담당
     *
     * 기존 루프가 pivot.rotation.z를 덮어써도
     * shape의 초기 자세가 보존됩니다.
     */

    function wingPair(
        P,
        ctx,
        id,
        painter,
        config = {}
    ) {
        const root = layer(
            ctx,
            "wings",
            "chest",
            id
        );

        const spread =
            config.spread == null
                ? 0.165
                : config.spread;

        const y =
            config.y == null
                ? 0.365
                : config.y;

        const finalSpread =
            spread +
            (
                ctx.eq.acc === "ac_sack"
                    ? 0.105
                    : 0
            );

        P.wingL = null;
        P.wingR = null;

        [-1, 1].forEach(s => {
            const x = s * finalSpread;

            const z = wingBackZ(
                P, ctx,
                x, y
            );

            const pivot = ctx.group(
                root,
                x, y, z,
                s < 0
                    ? "av2_wing_L"
                    : "av2_wing_R"
            );

            pivot.userData.flap = s;

            const shape = ctx.group(
                pivot,
                0, 0, 0,
                "wing_shape"
            );

            shape.scale.x = s;

            const tilt =
                config.tilt == null
                    ? 0.10
                    : config.tilt;

            shape.rotation.y =
                s * tilt;

            shape.rotation.z =
                s * (
                    config.openAngle || 0
                );

            painter(
                shape,
                s,
                P,
                ctx
            );

            if (s < 0) {
                P.wingL = pivot;
            } else {
                P.wingR = pivot;
            }
        });

        P.wings = root;

        return root;
    }

    /*
     * 꼬리 뿌리의 높이는 body 로컬 좌표.
     * Part 1의 hipY=0.55를 기준으로 배치합니다.
     */

    function tailRoot(
        P,
        ctx,
        id,
        y = 0.555
    ) {
        const root = layer(
            ctx,
            "tail",
            "body",
            id
        );

        let z = -0.155;

        if (
            ctx.eq.outfit === "out_astro" ||
            ctx.eq.outfit === "out_snowman"
        ) {
            z = -0.235;
        }

        /*
         * 골반 주위의 실제 하의 / 의상 표면 검사.
         */

        const candidates = [];

        [
            "bottom",
            "outfit"
        ].forEach(slot => {
            const set =
                ctx.layers &&
                ctx.layers[slot];

            if (!set) {
                return;
            }

            Object.keys(set).forEach(key => {
                const g = set[key];

                if (!g) {
                    return;
                }

                g.traverse(node => {
                    if (!node.isMesh) {
                        return;
                    }

                    let current = node;
                    let visible = true;

                    while (current) {
                        if (!current.visible) {
                            visible = false;
                            break;
                        }

                        current = current.parent;
                    }

                    if (visible) {
                        candidates.push(node);
                    }
                });
            });
        });

        if (candidates.length) {
            P.g.updateMatrixWorld(true);

            const hit = A.castLocal(
                P.body,
                candidates,
                [0, y, -2.0],
                [0, 0, 1]
            );

            if (hit) {
                z = Math.min(
                    z,
                    hit[2] - 0.025
                );
            }
        }

        const pivot = ctx.group(
            root,
            0, y, z,
            "av2_tail_pivot"
        );

        pivot.userData.wag = 1;

        P.tail = pivot;

        return pivot;
    }

    F.wingPair = wingPair;
    F.tailRoot = tailRoot;

    /* ====================================================================
       03. TAPERED CURVE GEOMETRY

       기존 ctx.tube는 일정한 굵기를 갖습니다.
       꼬리, 깃털 줄기, 날개 골격처럼
       끝으로 갈수록 가늘어지는 형태를 위해
       별도의 캐시형 곡선 지오메트리를 추가합니다.

       points : [[x,y,z], ...]
       radii  : 각 제어점에서의 반지름
       ==================================================================== */

    function taperedGeometry(
        ctx,
        points,
        radii,
        segments = 14,
        radial = 8
    ) {
        const key =
            "av2:p8:tapered:" +
            JSON.stringify([
                points,
                radii,
                segments,
                radial
            ]);

        return ctx.geo(
            key,
            () => {
                const curve =
                    new T.CatmullRomCurve3(
                        points.map(v3)
                    );

                const frames =
                    curve.computeFrenetFrames(
                        segments,
                        false
                    );

                const positions = [];
                const normals = [];
                const uv = [];
                const index = [];

                const stride = radial + 1;

                for (
                    let i = 0;
                    i <= segments;
                    i++
                ) {
                    const t = i / segments;

                    const p = curve.getPointAt(t);

                    const n = frames.normals[i];
                    const b = frames.binormals[i];

                    const q =
                        t * (radii.length - 1);

                    const lo = Math.min(
                        radii.length - 1,
                        Math.floor(q)
                    );

                    const hi = Math.min(
                        radii.length - 1,
                        lo + 1
                    );

                    const r = Math.max(
                        0.0005,
                        lerp(
                            radii[lo],
                            radii[hi],
                            q - lo
                        )
                    );

                    for (
                        let j = 0;
                        j <= radial;
                        j++
                    ) {
                        const a =
                            TAU * j / radial;

                        const normal =
                            n.clone()
                                .multiplyScalar(
                                    Math.cos(a)
                                )
                                .addScaledVector(
                                    b,
                                    Math.sin(a)
                                )
                                .normalize();

                        const vertex =
                            p.clone()
                                .addScaledVector(
                                    normal,
                                    r
                                );

                        positions.push(
                            vertex.x,
                            vertex.y,
                            vertex.z
                        );

                        normals.push(
                            normal.x,
                            normal.y,
                            normal.z
                        );

                        uv.push(
                            j / radial,
                            t
                        );
                    }
                }

                for (
                    let i = 0;
                    i < segments;
                    i++
                ) {
                    for (
                        let j = 0;
                        j < radial;
                        j++
                    ) {
                        const a =
                            i * stride + j;

                        const b = a + 1;
                        const c = a + stride;
                        const d = c + 1;

                        index.push(
                            a, b, c,
                            b, d, c
                        );
                    }
                }

                /*
                 * 끝단 마감.
                 */

                function cap(i, reverse) {
                    const center =
                        positions.length / 3;

                    const p = curve.getPointAt(
                        i / segments
                    );

                    const normal =
                        frames.tangents[i]
                            .clone()
                            .multiplyScalar(
                                reverse ? -1 : 1
                            );

                    positions.push(
                        p.x, p.y, p.z
                    );

                    normals.push(
                        normal.x,
                        normal.y,
                        normal.z
                    );

                    uv.push(0.5, 0.5);

                    const start =
                        i * stride;

                    for (
                        let j = 0;
                        j < radial;
                        j++
                    ) {
                        if (reverse) {
                            index.push(
                                center,
                                start + j + 1,
                                start + j
                            );
                        } else {
                            index.push(
                                center,
                                start + j,
                                start + j + 1
                            );
                        }
                    }
                }

                cap(0, true);
                cap(segments, false);

                const geometry =
                    new T.BufferGeometry();

                geometry.setAttribute(
                    "position",
                    new T.Float32BufferAttribute(
                        positions, 3
                    )
                );

                geometry.setAttribute(
                    "normal",
                    new T.Float32BufferAttribute(
                        normals, 3
                    )
                );

                geometry.setAttribute(
                    "uv",
                    new T.Float32BufferAttribute(
                        uv, 2
                    )
                );

                geometry.setIndex(index);

                geometry.computeBoundingBox();
                geometry.computeBoundingSphere();

                return geometry;
            }
        );
    }

    function tapered(
        ctx,
        parent,
        color,
        points,
        radii,
        segments = 14,
        radial = 8,
        options = {}
    ) {
        return ctx.mesh(
            parent,
            taperedGeometry(
                ctx,
                points,
                radii,
                segments,
                radial
            ),
            color,
            0, 0, 0,
            options
        );
    }

    F.taperedGeometry = taperedGeometry;
    F.tapered = tapered;

    /* ====================================================================
       04. WING SURFACE GEOMETRY

       2D 외곽선을 기반으로 실제 곡면 날개 생성.
       ShapeGeometry에 깊이 굴곡을 추가합니다.

       commands:
       ["M", x, y]
       ["L", x, y]
       ["Q", cx, cy, x, y]
       ["C", c1x,c1y,c2x,c2y,x,y]
       ==================================================================== */

    function makeShape(commands) {
        const shape = new T.Shape();

        commands.forEach(c => {
            switch (c[0]) {
                case "M":
                    shape.moveTo(
                        c[1], c[2]
                    );
                    break;

                case "L":
                    shape.lineTo(
                        c[1], c[2]
                    );
                    break;

                case "Q":
                    shape.quadraticCurveTo(
                        c[1], c[2],
                        c[3], c[4]
                    );
                    break;

                case "C":
                    shape.bezierCurveTo(
                        c[1], c[2],
                        c[3], c[4],
                        c[5], c[6]
                    );
                    break;
            }
        });

        shape.closePath();

        return shape;
    }

    function wingSurfaceGeometry(
        ctx,
        commands,
        bend = 0.14,
        bulge = 0.045
    ) {
        const key =
            "av2:p8:wing-surface:" +
            JSON.stringify([
                commands,
                bend,
                bulge
            ]);

        return ctx.geo(
            key,
            () => {
                const shape =
                    makeShape(commands);

                const geo =
                    new T.ShapeGeometry(
                        shape, 8
                    );

                const position =
                    geo.attributes.position;

                const uv =
                    geo.attributes.uv;

                let minX = Infinity;
                let maxX = -Infinity;

                let minY = Infinity;
                let maxY = -Infinity;

                for (
                    let i = 0;
                    i < position.count;
                    i++
                ) {
                    const x = position.getX(i);
                    const y = position.getY(i);

                    minX = Math.min(minX, x);
                    maxX = Math.max(maxX, x);

                    minY = Math.min(minY, y);
                    maxY = Math.max(maxY, y);
                }

                const w = Math.max(
                    0.001,
                    maxX - minX
                );

                const h = Math.max(
                    0.001,
                    maxY - minY
                );

                for (
                    let i = 0;
                    i < position.count;
                    i++
                ) {
                    const x = position.getX(i);
                    const y = position.getY(i);

                    const u =
                        (x - minX) / w;

                    const v =
                        (y - minY) / h;

                    const z =
                        -bend * x * x -
                        bulge *
                            Math.sin(u * PI) *
                            Math.sin(v * PI);

                    position.setXYZ(
                        i, x, y, z
                    );

                    uv.setXY(i, u, v);
                }

                position.needsUpdate = true;
                uv.needsUpdate = true;

                geo.computeVertexNormals();
                geo.computeBoundingSphere();

                return geo;
            }
        );
    }

    function wingSurface(
        ctx,
        parent,
        color,
        commands,
        bend = 0.14,
        bulge = 0.045,
        options = {}
    ) {
        return ctx.mesh(
            parent,
            wingSurfaceGeometry(
                ctx,
                commands,
                bend,
                bulge
            ),
            color,
            0, 0, 0,
            {
                side: T.DoubleSide,
                ...options
            }
        );
    }

    function wingLine(
        ctx,
        parent,
        color,
        points,
        radius = 0.010,
        bend = 0.14,
        offset = 0.012,
        segments = 8
    ) {
        return ctx.tube(
            parent,
            color,
            points.map(p => [
                p[0],
                p[1],
                -bend * p[0] * p[0] +
                offset +
                (p[2] || 0)
            ]),
            radius,
            segments,
            4
        );
    }

    F.makeShape = makeShape;
    F.wingSurface = wingSurface;
    F.wingLine = wingLine;

    /* ====================================================================
       05. WINGS — 7 TYPES
       ==================================================================== */

    register(
        "wings",
        "wg_none",
        "없음",
        noop
    );

    /* --------------------------------------------------------------------
       02. WG_FAIRY — 요정 날개

       연보라 / 민트색 반투명 날개.
       위아래 두 쌍의 유선형 날개,
       가느다란 맥과 진주빛 가장자리.
       -------------------------------------------------------------------- */

    function fairyTexture(ctx, lower = false) {
        return ctx.tex(
            "av2:p8:fairy:" + lower,
            (g, w, h) => {
                const gradient =
                    g.createLinearGradient(
                        0, h,
                        w, 0
                    );

                gradient.addColorStop(
                    0,
                    "rgba(170,224,225,0.78)"
                );

                gradient.addColorStop(
                    0.35,
                    lower
                        ? "rgba(189,235,218,0.75)"
                        : "rgba(205,222,255,0.78)"
                );

                gradient.addColorStop(
                    0.70,
                    "rgba(211,179,244,0.66)"
                );

                gradient.addColorStop(
                    1,
                    "rgba(249,244,255,0.80)"
                );

                g.fillStyle = gradient;
                g.fillRect(0, 0, w, h);

                g.strokeStyle =
                    "rgba(244,255,255,0.65)";

                g.lineWidth = 3;

                for (let i = 0; i < 5; i++) {
                    g.beginPath();

                    g.moveTo(
                        w * 0.02,
                        h * 0.84
                    );

                    g.quadraticCurveTo(
                        w * (0.40 + i * 0.06),
                        h * (0.90 - i * 0.13),
                        w * (0.90 - i * 0.03),
                        h * (0.80 - i * 0.17)
                    );

                    g.stroke();
                }

                for (let i = 0; i < 18; i++) {
                    const x =
                        rand(i, 14) * w;

                    const y =
                        rand(i, 29) * h;

                    const r =
                        1.2 + rand(i, 7) * 2.2;

                    g.fillStyle =
                        "rgba(255,255,255,0.72)";

                    g.beginPath();

                    g.arc(
                        x, y, r,
                        0, TAU
                    );

                    g.fill();
                }
            },
            256,
            256
        );
    }

    register(
        "wings",
        "wg_fairy",
        "요정 날개",
        function (P, ch, ctx) {
            wingPair(
                P,
                ctx,
                "wg_fairy",
                function (p) {
                    const upper = [
                        ["M", 0, 0],
                        ["C", 0.12, 0.49, 0.46, 0.98, 0.94, 1.04],
                        ["C", 1.28, 0.96, 1.31, 0.67, 1.08, 0.40],
                        ["C", 0.87, 0.13, 0.40, -0.02, 0, 0]
                    ];

                    const lower = [
                        ["M", 0.02, -0.025],
                        ["C", 0.43, 0.19, 0.91, 0.16, 1.01, -0.17],
                        ["C", 1.03, -0.48, 0.73, -0.70, 0.48, -0.63],
                        ["C", 0.21, -0.54, 0.08, -0.22, 0.02, -0.025]
                    ];

                    const options = {
                        transparent: true,
                        opacity: 0.84,
                        depthWrite: false,
                        side: T.DoubleSide
                    };

                    wingSurface(
                        ctx,
                        p,
                        ctx.mat(
                            "#FFFFFF",
                            {
                                map: fairyTexture(
                                    ctx, false
                                ),
                                ...options
                            }
                        ),
                        upper,
                        0.19,
                        0.045
                    );

                    wingSurface(
                        ctx,
                        p,
                        ctx.mat(
                            "#FFFFFF",
                            {
                                map: fairyTexture(
                                    ctx, true
                                ),
                                ...options
                            }
                        ),
                        lower,
                        0.19,
                        0.035
                    );

                    const lines = [
                        [
                            [0, 0],
                            [0.21, 0.53],
                            [0.53, 0.88],
                            [0.94, 1.04]
                        ],

                        [
                            [0.94, 1.04],
                            [1.17, 0.91],
                            [1.19, 0.65],
                            [1.08, 0.40],
                            [0.64, 0.12],
                            [0, 0]
                        ],

                        [
                            [0.02, -0.02],
                            [0.36, 0.13],
                            [0.79, 0.10],
                            [1.01, -0.17],
                            [0.87, -0.48],
                            [0.48, -0.63],
                            [0.20, -0.40],
                            [0.02, -0.02]
                        ],

                        [
                            [0.02, 0],
                            [0.39, 0.34],
                            [0.77, 0.60],
                            [1.12, 0.77]
                        ],

                        [
                            [0.06, 0],
                            [0.30, -0.19],
                            [0.63, -0.42],
                            [0.84, -0.42]
                        ]
                    ];

                    lines.forEach((points, i) => {
                        wingLine(
                            ctx,
                            p,
                            i < 3
                                ? "#DAD3F5"
                                : "#B8D9E3",
                            points,
                            i < 3
                                ? 0.012
                                : 0.008,
                            0.19,
                            0.008,
                            12
                        );
                    });

                    ell(
                        ctx,
                        p,
                        "#B5C7DA",
                        0.04,
                        0.045,
                        0.005,
                        0.082,
                        0.125,
                        0.055,
                        {
                            shine: 50
                        }
                    );
                },
                {
                    spread: 0.135,
                    y: 0.375,
                    tilt: 0.13
                }
            );
        }
    );

    /* --------------------------------------------------------------------
       03. WG_BUTTERFLY — 나비 날개

       보라 / 분홍 / 청록 그라데이션.
       검보라색 날개 가장자리,
       원형 무늬와 작은 흰색 점 무늬.
       -------------------------------------------------------------------- */

    function butterflyTexture(ctx, lower) {
        return ctx.tex(
            "av2:p8:butterfly:" + lower,
            (g, w, h) => {
                const gradient =
                    g.createRadialGradient(
                        w * 0.16,
                        h * 0.76,
                        8,
                        w * 0.48,
                        h * 0.45,
                        w * 0.79
                    );

                gradient.addColorStop(
                    0,
                    "#FFF0BD"
                );

                gradient.addColorStop(
                    0.25,
                    lower
                        ? "#F3A8CB"
                        : "#9DE6E2"
                );

                gradient.addColorStop(
                    0.58,
                    "#B28BDF"
                );

                gradient.addColorStop(
                    0.83,
                    "#7651B4"
                );

                gradient.addColorStop(
                    1,
                    "#45345F"
                );

                g.fillStyle = gradient;
                g.fillRect(0, 0, w, h);

                /*
                 * 검은 날개맥.
                 */

                g.strokeStyle =
                    "rgba(64,39,91,0.78)";

                g.lineWidth = 5;

                for (let i = 0; i < 5; i++) {
                    g.beginPath();

                    g.moveTo(
                        w * 0.04,
                        h * 0.82
                    );

                    g.quadraticCurveTo(
                        w * 0.48,
                        h * (0.76 - i * 0.12),
                        w * 0.97,
                        h * (0.16 + i * 0.19)
                    );

                    g.stroke();
                }

                /*
                 * 나비 특유의 눈알형 날개 무늬.
                 */

                [
                    [0.65, 0.25, 0.13],
                    [0.79, 0.57, 0.105]
                ].forEach(v => {
                    const x = v[0] * w;
                    const y = v[1] * h;
                    const r = v[2] * w;

                    [
                        [1, "#59406E"],
                        [0.77, "#F3BACC"],
                        [0.48, "#83D6D1"],
                        [0.23, "#F9E7C9"]
                    ].forEach(pair => {
                        g.fillStyle = pair[1];

                        g.beginPath();

                        g.ellipse(
                            x, y,
                            r * pair[0],
                            r * pair[0] * 0.80,
                            -0.30,
                            0, TAU
                        );

                        g.fill();
                    });
                });

                for (let i = 0; i < 15; i++) {
                    const x =
                        w * (
                            0.50 +
                            rand(i, 71) * 0.46
                        );

                    const y =
                        h * rand(i, 31);

                    g.fillStyle =
                        "rgba(255,242,220,0.87)";

                    g.beginPath();

                    g.arc(
                        x,
                        y,
                        2 + rand(i, 44) * 2,
                        0, TAU
                    );

                    g.fill();
                }
            },
            256,
            256
        );
    }

    register(
        "wings",
        "wg_butterfly",
        "나비 날개",
        function (P, ch, ctx) {
            wingPair(
                P,
                ctx,
                "wg_butterfly",
                function (p) {
                    const upper = [
                        ["M", 0, 0],
                        ["C", 0.08, 0.46, 0.43, 1.02, 0.90, 1.11],
                        ["C", 1.30, 1.12, 1.50, 0.83, 1.35, 0.55],
                        ["C", 1.28, 0.36, 1.10, 0.38, 1.04, 0.20],
                        ["C", 0.85, -0.02, 0.37, -0.13, 0, 0]
                    ];

                    const lower = [
                        ["M", 0.02, -0.03],
                        ["C", 0.51, 0.16, 1.13, 0.13, 1.16, -0.22],
                        ["Q", 1.24, -0.40, 0.98, -0.53],
                        ["Q", 0.92, -0.71, 0.72, -0.72],
                        ["Q", 0.60, -0.97, 0.45, -0.70],
                        ["C", 0.22, -0.59, 0.13, -0.31, 0.02, -0.03]
                    ];

                    [upper, lower].forEach(
                        (commands, i) => {
                            wingSurface(
                                ctx,
                                p,
                                ctx.mat(
                                    "#FFFFFF",
                                    {
                                        map:
                                            butterflyTexture(
                                                ctx,
                                                i === 1
                                            ),
                                        side:
                                            T.DoubleSide
                                    }
                                ),
                                commands,
                                0.15,
                                0.045
                            );
                        }
                    );

                    const outlines = [
                        [
                            [0, 0],
                            [0.20, 0.59],
                            [0.59, 0.98],
                            [0.90, 1.11],
                            [1.27, 1.01],
                            [1.40, 0.78],
                            [1.35, 0.55],
                            [1.11, 0.35],
                            [1.04, 0.20],
                            [0.58, -0.03],
                            [0, 0]
                        ],

                        [
                            [0.02, -0.03],
                            [0.53, 0.10],
                            [0.96, 0.05],
                            [1.16, -0.22],
                            [1.13, -0.39],
                            [0.98, -0.53],
                            [0.72, -0.72],
                            [0.57, -0.84],
                            [0.45, -0.70],
                            [0.20, -0.44],
                            [0.02, -0.03]
                        ]
                    ];

                    outlines.forEach(points => {
                        wingLine(
                            ctx,
                            p,
                            "#4C365C",
                            points,
                            0.026,
                            0.15,
                            0.008,
                            22
                        );
                    });

                    ell(
                        ctx,
                        p,
                        "#695071",
                        0.035,
                        0.035,
                        -0.010,
                        0.075,
                        0.120,
                        0.050
                    );
                },
                {
                    spread: 0.14,
                    y: 0.345,
                    tilt: 0.10
                }
            );
        }
    );

    /* --------------------------------------------------------------------
       04 / 07. ANGEL & GOLD FEATHER SYSTEM

       여러 겹의 깃털을 사용하는 천사 / 황금 날개.

       깃털마다 하나의 저분할 곡면 메쉬를 사용.
       모든 깃털이 개별 고해상도 구체인 방식보다
       삼각형 수를 줄입니다.
       -------------------------------------------------------------------- */

    function featherGeometry(ctx) {
        return ctx.geo(
            "av2:p8:feather",
            () => {
                const positions = [];
                const uv = [];
                const indices = [];

                const rows = 8;

                /*
                 * 각 단면의 왼쪽, 중심, 오른쪽.
                 */

                for (let j = 0; j <= rows; j++) {
                    const t = j / rows;

                    const width =
                        Math.pow(
                            Math.sin(t * PI),
                            0.62
                        ) *
                        (
                            1 - t * 0.28
                        );

                    const bend =
                        -0.15 * t * t;

                    positions.push(
                        -width * 0.50,
                        t,
                        bend,

                        0,
                        t,
                        bend +
                            width * 0.16,

                        width * 0.50,
                        t,
                        bend
                    );

                    uv.push(
                        0, t,
                        0.5, t,
                        1, t
                    );
                }

                for (
                    let j = 0;
                    j < rows;
                    j++
                ) {
                    const a = j * 3;
                    const b = a + 3;

                    indices.push(
                        a, a + 1, b,
                        a + 1, b + 1, b,

                        a + 1, a + 2, b + 1,
                        a + 2, b + 2, b + 1
                    );
                }

                const geo =
                    new T.BufferGeometry();

                geo.setAttribute(
                    "position",
                    new T.Float32BufferAttribute(
                        positions, 3
                    )
                );

                geo.setAttribute(
                    "uv",
                    new T.Float32BufferAttribute(
                        uv, 2
                    )
                );

                geo.setIndex(indices);
                geo.computeVertexNormals();
                geo.computeBoundingSphere();

                return geo;
            }
        );
    }

    function featherTexture(ctx, gold) {
        return ctx.tex(
            "av2:p8:feather:" + gold,
            (g, w, h) => {
                const gradient =
                    g.createLinearGradient(
                        0, 0, w, h
                    );

                if (gold) {
                    gradient.addColorStop(
                        0, "#FFF0B2"
                    );

                    gradient.addColorStop(
                        0.32, "#F7D575"
                    );

                    gradient.addColorStop(
                        0.62, "#E5B74F"
                    );

                    gradient.addColorStop(
                        1, "#B9822C"
                    );
                } else {
                    gradient.addColorStop(
                        0, "#FFFFFF"
                    );

                    gradient.addColorStop(
                        0.45, "#FFFDF4"
                    );

                    gradient.addColorStop(
                        1, "#D7DBE4"
                    );
                }

                g.fillStyle = gradient;
                g.fillRect(0, 0, w, h);

                g.strokeStyle = gold
                    ? "rgba(139,89,18,0.25)"
                    : "rgba(148,153,170,0.21)";

                g.lineWidth = 1.3;

                for (
                    let y = 16;
                    y < h;
                    y += 12
                ) {
                    [-1, 1].forEach(s => {
                        g.beginPath();

                        g.moveTo(
                            w / 2,
                            y
                        );

                        g.quadraticCurveTo(
                            w / 2 +
                                s * w * 0.17,
                            y + 7,

                            w / 2 +
                                s * w * 0.49,
                            y + 18
                        );

                        g.stroke();
                    });
                }

                g.strokeStyle = gold
                    ? "#FFF0B7"
                    : "#FFFFFF";

                g.lineWidth = 3;

                g.beginPath();

                g.moveTo(
                    w / 2,
                    0
                );

                g.lineTo(
                    w / 2,
                    h
                );

                g.stroke();
            },
            64,
            128
        );
    }

    function feather(
        ctx,
        parent,
        material,
        start,
        end,
        width
    ) {
        const a = v3(start);
        const b = v3(end);

        const d = b.clone().sub(a);

        const length = d.length();

        const mesh = ctx.mesh(
            parent,
            featherGeometry(ctx),
            material,
            a.x, a.y, a.z
        );

        mesh.scale.set(
            width,
            length,
            width * 0.8
        );

        mesh.quaternion.setFromUnitVectors(
            new T.Vector3(0, 1, 0),
            d.normalize()
        );

        return mesh;
    }

    function featherWing(P, ch, ctx, gold) {
        const id = gold
            ? "wg_gold"
            : "wg_angel";

        const map =
            featherTexture(ctx, gold);

        const main = ctx.mat(
            "#FFFFFF",
            {
                map,
                side: T.DoubleSide,
                phong: gold,
                shine: gold ? 95 : 12,
                specular:
                    gold
                        ? "#FFF0BC"
                        : "#E1E5F0"
            }
        );

        const cover = gold
            ? "#DFAE45"
            : "#EEEDE8";

        wingPair(
            P,
            ctx,
            id,
            function (p) {
                /*
                 * 가장 긴 바깥쪽 비행 깃털.
                 */

                for (let i = 0; i < 9; i++) {
                    const t = i / 8;

                    const start = [
                        0.09 + t * 0.52,
                        0.19 + t * 0.44,
                        -0.045 - t * 0.07
                    ];

                    const end = [
                        0.29 + t * 1.02,
                        -0.76 +
                            t * 1.85,
                        -0.20 -
                            t * 0.20
                    ];

                    feather(
                        ctx,
                        p,
                        main,
                        start,
                        end,
                        0.265 -
                            t * 0.045
                    );
                }

                /*
                 * 가운데 덮깃.
                 */

                for (let i = 0; i < 7; i++) {
                    const t = i / 6;

                    feather(
                        ctx,
                        p,
                        main,
                        [
                            0.065 + t * 0.39,
                            0.24 + t * 0.28,
                            0.010
                        ],
                        [
                            0.27 + t * 0.84,
                            -0.30 + t * 1.09,
                            -0.075 -
                                t * 0.11
                        ],
                        0.228
                    );
                }

                /*
                 * 날개 어깨의 짧은 깃털.
                 */

                for (let i = 0; i < 5; i++) {
                    const t = i / 4;

                    feather(
                        ctx,
                        p,
                        main,
                        [
                            0.035 + t * 0.21,
                            0.12 + t * 0.32,
                            0.055
                        ],
                        [
                            0.24 + t * 0.54,
                            0.015 + t * 0.51,
                            0.015
                        ],
                        0.198
                    );
                }

                const shoulder = ell(
                    ctx,
                    p,
                    cover,
                    0.215,
                    0.265,
                    -0.030,
                    0.265,
                    0.178,
                    0.106,
                    gold
                        ? {
                            shine: 85,
                            specular: "#FFEDB1"
                        }
                        : {}
                );

                shoulder.rotation.z =
                    0.59;

                /*
                 * 반대쪽에서도 겹쳐 보이도록 뒤쪽 덮깃.
                 */

                for (let i = 0; i < 4; i++) {
                    const t = i / 3;

                    feather(
                        ctx,
                        p,
                        main,
                        [
                            0.08 + t * 0.30,
                            0.13 + t * 0.34,
                            -0.165
                        ],
                        [
                            0.32 + t * 0.57,
                            -0.11 + t * 0.82,
                            -0.205
                        ],
                        0.215
                    );
                }

                if (gold) {
                    /*
                     * 황금 날개의 금속 보강선과 보석.
                     */

                    tapered(
                        ctx,
                        p,
                        "#E7BA55",
                        [
                            [0.03, 0.02, 0.04],
                            [0.26, 0.34, 0.035],
                            [0.60, 0.57, -0.040],
                            [0.95, 0.82, -0.16]
                        ],
                        [
                            0.043,
                            0.032,
                            0.022,
                            0.008
                        ],
                        10,
                        6,
                        {
                            phong: true,
                            shine: 95
                        }
                    );

                    U.gem(
                        ctx,
                        p,
                        "#FFF0BA",
                        0.15,
                        0.22,
                        0.088,
                        0.065,
                        1.20
                    );
                }
            },
            {
                spread: 0.17,
                y: 0.335,
                tilt: 0.17
            }
        );
    }

    register(
        "wings",
        "wg_angel",
        "천사 날개",
        function (P, ch, ctx) {
            featherWing(
                P, ch, ctx, false
            );
        }
    );

    /* --------------------------------------------------------------------
       05. WG_DEVIL — 악마 날개

       실제 박쥐형 실루엣.
       짙은 자주색 날개막, 골격,
       뾰족한 관절과 갈고리.
       -------------------------------------------------------------------- */

    function devilWingTexture(ctx) {
        return ctx.tex(
            "av2:p8:devil-wing",
            (g, w, h) => {
                const gradient =
                    g.createLinearGradient(
                        0, h, w, 0
                    );

                gradient.addColorStop(
                    0, "#A34E65"
                );

                gradient.addColorStop(
                    0.43, "#78364F"
                );

                gradient.addColorStop(
                    0.75, "#592C47"
                );

                gradient.addColorStop(
                    1, "#34263B"
                );

                g.fillStyle = gradient;
                g.fillRect(0, 0, w, h);

                g.strokeStyle =
                    "rgba(220,109,135,0.13)";

                g.lineWidth = 2;

                for (let i = 0; i < 7; i++) {
                    g.beginPath();

                    g.moveTo(
                        w * 0.06,
                        h * 0.55
                    );

                    g.quadraticCurveTo(
                        w * 0.45,
                        h * (
                            0.25 + i * 0.075
                        ),
                        w * 0.95,
                        h * (
                            0.10 + i * 0.135
                        )
                    );

                    g.stroke();
                }
            },
            256,
            128
        );
    }

    register(
        "wings",
        "wg_devil",
        "악마 날개",
        function (P, ch, ctx) {
            wingPair(
                P,
                ctx,
                "wg_devil",
                function (p) {
                    const commands = [
                        ["M", 0, 0],
                        ["Q", 0.18, 0.51, 0.49, 0.73],
                        ["Q", 0.82, 1.02, 1.30, 1.12],

                        ["Q", 1.06, 0.69, 1.58, 0.44],

                        ["Q", 1.04, 0.38, 1.31, -0.14],

                        ["Q", 0.81, 0.08, 0.86, -0.52],

                        ["Q", 0.48, -0.17, 0.39, -0.61],

                        ["Q", 0.17, -0.26, 0, 0]
                    ];

                    wingSurface(
                        ctx,
                        p,
                        ctx.mat(
                            "#FFFFFF",
                            {
                                map:
                                    devilWingTexture(ctx),
                                side: T.DoubleSide
                            }
                        ),
                        commands,
                        0.19,
                        0.065
                    );

                    const bone = "#483044";
                    const joints = [
                        [0, 0, 0],
                        [0.25, 0.48, -0.035],
                        [0.50, 0.76, -0.065]
                    ];

                    tapered(
                        ctx,
                        p,
                        bone,
                        joints,
                        [
                            0.065,
                            0.051,
                            0.036
                        ],
                        8,
                        7
                    );

                    const tips = [
                        [1.30, 1.12],
                        [1.58, 0.44],
                        [1.31, -0.14],
                        [0.86, -0.52],
                        [0.39, -0.61]
                    ];

                    tips.forEach((tip, i) => {
                        const x = tip[0];
                        const y = tip[1];

                        tapered(
                            ctx,
                            p,
                            bone,
                            [
                                [0.48, 0.72, -0.045],
                                [
                                    lerp(0.48, x, 0.56),
                                    lerp(0.72, y, 0.56) +
                                        0.05,
                                    -0.19 *
                                    Math.pow(
                                        lerp(0.48, x, 0.56),
                                        2
                                    )
                                ],
                                [
                                    x,
                                    y,
                                    -0.19 * x * x
                                ]
                            ],
                            [
                                0.036 -
                                    i * 0.003,
                                0.020,
                                0.004
                            ],
                            9,
                            6
                        );
                    });

                    /*
                     * 날개 위쪽 관절의 발톱.
                     */

                    tapered(
                        ctx,
                        p,
                        "#C3A7A4",
                        [
                            [0.48, 0.74, -0.04],
                            [0.45, 0.91, -0.045],
                            [0.52, 1.04, -0.06],
                            [0.62, 0.99, -0.08]
                        ],
                        [
                            0.055,
                            0.041,
                            0.022,
                            0.002
                        ],
                        9,
                        7
                    );

                    ell(
                        ctx,
                        p,
                        "#694252",
                        0.045,
                        0.035,
                        0,
                        0.103,
                        0.120,
                        0.084
                    );
                },
                {
                    spread: 0.16,
                    y: 0.36,
                    tilt: 0.14
                }
            );
        }
    );

    /* --------------------------------------------------------------------
       06. WG_MECH — 기계 날개

       금속 장갑판, 회전축, 연결 관절,
       청록색 발광 라인과 추진기.
       -------------------------------------------------------------------- */

    register(
        "wings",
        "wg_mech",
        "기계 날개",
        function (P, ch, ctx) {
            const metal = {
                phong: true,
                shine: 85,
                specular: "#DCE8F3"
            };

            const neon = {
                emissive: "#22D9EF",
                emissiveIntensity: 0.9
            };

            wingPair(
                P,
                ctx,
                "wg_mech",
                function (p) {
                    const dark = "#394352";
                    const steel = "#9AAAB9";
                    const light = "#D5DFE6";
                    const cyan = "#74F2F6";

                    /*
                     * 어깨의 회전축.
                     */

                    const axle = ctx.cyl(
                        p,
                        dark,
                        0.025, 0.05, 0,
                        0.122,
                        0.122,
                        0.115,
                        12,
                        metal
                    );

                    axle.rotation.x =
                        PI / 2;

                    const disc = ctx.cyl(
                        p,
                        steel,
                        0.025, 0.05, 0.068,
                        0.088,
                        0.088,
                        0.029,
                        12,
                        metal
                    );

                    disc.rotation.x =
                        PI / 2;

                    ctx.torus(
                        p,
                        cyan,
                        0.025, 0.05, 0.088,
                        0.067,
                        0.009,
                        4, 16,
                        neon
                    );

                    /*
                     * 날개 주 골격.
                     */

                    const joints = [
                        [0.02, 0.06, -0.025],
                        [0.41, 0.45, -0.10],
                        [0.91, 0.68, -0.19]
                    ];

                    ctx.link(
                        p,
                        dark,
                        joints[0],
                        joints[1],
                        0.081,
                        6,
                        metal
                    );

                    ctx.link(
                        p,
                        steel,
                        joints[1],
                        joints[2],
                        0.065,
                        6,
                        metal
                    );

                    joints.slice(1).forEach(v => {
                        ball(
                            ctx,
                            p,
                            dark,
                            v[0], v[1], v[2],
                            0.095,
                            metal
                        );
                    });

                    /*
                     * 5장의 날개 장갑판.
                     */

                    for (let i = 0; i < 5; i++) {
                        const t = i / 4;

                        const g = ctx.group(
                            p,
                            0.25 + t * 0.39,
                            0.24 + t * 0.30,
                            -0.10 -
                                t * 0.09
                        );

                        g.rotation.z =
                            -0.72 -
                            t * 0.40;

                        const len =
                            0.63 +
                            t * 0.49;

                        const width =
                            0.22 -
                            t * 0.035;

                        ctx.patch(
                            g,
                            dark,
                            [
                                [-width * 0.46, 0],
                                [ width * 0.46, 0],
                                [ width * 0.58, len * 0.75],
                                [ width * 0.10, len],
                                [-width * 0.46, len * 0.85]
                            ],
                            0, 0, -0.035,
                            0.075,
                            metal
                        );

                        ctx.patch(
                            g,
                            i % 2 === 0
                                ? steel
                                : light,
                            [
                                [-width * 0.34, 0.035],
                                [ width * 0.34, 0.035],
                                [ width * 0.40, len * 0.74],
                                [ width * 0.08, len * 0.92],
                                [-width * 0.33, len * 0.80]
                            ],
                            0, 0, 0.043,
                            0.026,
                            metal
                        );

                        ctx.patch(
                            g,
                            cyan,
                            [
                                [-0.025, 0.08],
                                [ 0.018, 0.08],
                                [ 0.024, len * 0.69],
                                [ 0.000, len * 0.79],
                                [-0.020, len * 0.67]
                            ],
                            0, 0, 0.071,
                            0,
                            neon
                        );

                        ctx.box(
                            g,
                            "#536575",
                            0,
                            0.13,
                            0.078,
                            width * 0.65,
                            0.045,
                            0.018
                        );

                        /*
                         * 裏면에도 발광 라인.
                         */

                        ctx.box(
                            g,
                            cyan,
                            0,
                            len * 0.42,
                            -0.039,
                            0.025,
                            len * 0.54,
                            0.009,
                            neon
                        );
                    }

                    /*
                     * 날개 아래쪽 보조 추진기.
                     */

                    const engine = ctx.group(
                        p,
                        0.30,
                        -0.14,
                        -0.11
                    );

                    engine.rotation.z =
                        -0.58;

                    ctx.roundBox(
                        engine,
                        steel,
                        0,
                        0,
                        0,
                        0.17,
                        0.33,
                        0.20,
                        0.023,
                        metal
                    );

                    ctx.cyl(
                        engine,
                        dark,
                        0,
                        -0.185,
                        0,
                        0.064,
                        0.077,
                        0.08,
                        10,
                        metal
                    );

                    const flame = ctx.ell(
                        engine,
                        cyan,
                        0,
                        -0.255,
                        0,
                        0.048,
                        0.115,
                        0.048,
                        8, 5,
                        {
                            ...neon,
                            transparent: true,
                            opacity: 0.72,
                            depthWrite: false
                        }
                    );

                    /*
                     * 기본 scale을 유지할 수 있도록
                     * flick은 별도 피벗에 부착.
                     */

                    const flamePivot = ctx.group(
                        engine,
                        0,
                        -0.205,
                        0
                    );

                    flamePivot.add(flame);

                    flame.position.y =
                        -0.05;

                    flamePivot.userData.flick =
                        0.7;
                },
                {
                    spread: 0.19,
                    y: 0.34,
                    tilt: 0.11
                }
            );
        }
    );

    /* --------------------------------------------------------------------
       07. WG_GOLD — 황금 날개
       -------------------------------------------------------------------- */

    register(
        "wings",
        "wg_gold",
        "황금 날개",
        function (P, ch, ctx) {
            featherWing(
                P, ch, ctx, true
            );
        }
    );

    /* ====================================================================
       06. TAIL TEXTURES

       꼬리 끝부분과 털 색상 경계를 텍스처로 처리.
       별도의 메쉬를 여러 개 겹쳐서 발생하는
       불필요한 경계 및 관통을 방지합니다.
       ==================================================================== */

    function tailTexture(
        ctx,
        id,
        base,
        tip,
        start = 0.68
    ) {
        return ctx.tex(
            "av2:p8:tail:" +
                JSON.stringify([
                    id,
                    base,
                    tip,
                    start
                ]),
            (g, w, h) => {
                /*
                 * taperedGeometry의 v=0은 뿌리,
                 * v=1은 꼬리 끝.
                 *
                 * CanvasTexture는 flipY가 적용되므로
                 * 캔버스 위쪽에 끝 색상을 배치합니다.
                 */

                const gradient =
                    g.createLinearGradient(
                        0, h, 0, 0
                    );

                gradient.addColorStop(
                    0,
                    ctx.shade(base, -0.12)
                );

                gradient.addColorStop(
                    0.25,
                    base
                );

                gradient.addColorStop(
                    Math.max(
                        0.30,
                        start - 0.05
                    ),
                    base
                );

                gradient.addColorStop(
                    Math.min(
                        0.98,
                        start + 0.045
                    ),
                    tip
                );

                gradient.addColorStop(
                    1,
                    tip
                );

                g.fillStyle = gradient;
                g.fillRect(0, 0, w, h);

                for (let i = 0; i < 110; i++) {
                    const x =
                        rand(i, 87) * w;

                    const y =
                        rand(i, 19) * h;

                    g.strokeStyle =
                        i % 2 === 0
                            ? "rgba(255,255,255,0.09)"
                            : "rgba(0,0,0,0.09)";

                    g.lineWidth = 1;

                    g.beginPath();

                    g.moveTo(x, y);

                    g.lineTo(
                        x +
                            Math.sin(i) * 3,
                        y - 7 -
                            rand(i, 22) * 8
                    );

                    g.stroke();
                }
            },
            128,
            256
        );
    }

    F.tailTexture = tailTexture;

    /* ====================================================================
       07. TAILS — 7 TYPES
       ==================================================================== */

    register(
        "tail",
        "tl_none",
        "없음",
        noop
    );

    /* --------------------------------------------------------------------
       02. TL_BUNNY — 토끼 솜꼬리
       둥글고 보송한 흰색 솜털.
       -------------------------------------------------------------------- */

    register(
        "tail",
        "tl_bunny",
        "토끼 솜꼬리",
        function (P, ch, ctx) {
            const p = tailRoot(
                P, ctx,
                "tl_bunny",
                0.575
            );

            ell(
                ctx,
                p,
                "#F6F0E6",
                0,
                0.025,
                -0.155,
                0.176,
                0.166,
                0.168
            );

            for (let i = 0; i < 6; i++) {
                const a =
                    TAU * i / 6;

                ctx.ell(
                    p,
                    i % 2 === 0
                        ? "#FFFDF4"
                        : "#EEE9E1",
                    Math.cos(a) * 0.103,
                    0.025 +
                        Math.sin(a) * 0.093,
                    -0.228,
                    0.091,
                    0.087,
                    0.089,
                    8, 5
                );
            }

            ball(
                ctx,
                p,
                "#FFFDF7",
                0,
                0.035,
                -0.280,
                0.091
            );
        }
    );

    /* --------------------------------------------------------------------
       03. TL_CAT — 고양이 꼬리

       캐릭터 헤어 컬러와 연동.
       끝부분이 둥글게 올라가는 S자 곡선.
       투톤 염색 컬러도 반영.
       -------------------------------------------------------------------- */

    register(
        "tail",
        "tl_cat",
        "고양이 꼬리",
        function (P, ch, ctx) {
            const p = tailRoot(
                P, ctx,
                "tl_cat"
            );

            const base = ctx.hair;

            const tip =
                ctx.hair2 &&
                ctx.ch.dye !== "one"
                    ? ctx.hair2
                    : ctx.shade(base, -0.11);

            const mat = ctx.mat(
                "#FFFFFF",
                {
                    map: tailTexture(
                        ctx,
                        "cat",
                        base,
                        tip,
                        0.76
                    )
                }
            );

            const points = [
                [0, 0, 0],
                [0.025, -0.075, -0.18],
                [0.12, -0.045, -0.39],
                [0.26, 0.14, -0.52],
                [0.30, 0.38, -0.48],
                [0.20, 0.57, -0.38],
                [0.08, 0.63, -0.32]
            ];

            tapered(
                ctx,
                p,
                mat,
                points,
                [
                    0.072,
                    0.083,
                    0.080,
                    0.072,
                    0.063,
                    0.055,
                    0.034
                ],
                20,
                9
            );

            ball(
                ctx,
                p,
                tip,
                0.08,
                0.63,
                -0.32,
                0.035
            );
        }
    );

    /* --------------------------------------------------------------------
       04. TL_FOX — 여우 꼬리

       풍성한 주황색 꼬리.
       아래쪽은 따뜻한 갈색,
       끝은 아이보리색 털.
       -------------------------------------------------------------------- */

    register(
        "tail",
        "tl_fox",
        "여우 꼬리",
        function (P, ch, ctx) {
            const p = tailRoot(
                P, ctx,
                "tl_fox"
            );

            const mat = ctx.mat(
                "#FFFFFF",
                {
                    map: tailTexture(
                        ctx,
                        "fox",
                        "#D98742",
                        "#FFF2DC",
                        0.70
                    )
                }
            );

            tapered(
                ctx,
                p,
                mat,
                [
                    [0, 0, 0],
                    [0.015, -0.065, -0.16],
                    [0.075, -0.12, -0.36],
                    [0.16, -0.085, -0.60],
                    [0.22, 0.075, -0.80],
                    [0.18, 0.29, -0.90],
                    [0.075, 0.47, -0.91]
                ],
                [
                    0.074,
                    0.135,
                    0.225,
                    0.264,
                    0.219,
                    0.125,
                    0.003
                ],
                20,
                12
            );
        }
    );

    /* --------------------------------------------------------------------
       05. TL_DEVIL — 악마 꼬리

       가느다란 붉은 꼬리.
       끝부분은 실제 두께가 있는 화살촉.
       -------------------------------------------------------------------- */

    register(
        "tail",
        "tl_devil",
        "악마 꼬리",
        function (P, ch, ctx) {
            const p = tailRoot(
                P, ctx,
                "tl_devil"
            );

            const red = "#A82E45";

            const points = [
                [0, 0, 0],
                [0.02, -0.13, -0.18],
                [0.15, -0.16, -0.40],
                [0.35, -0.025, -0.53],
                [0.43, 0.20, -0.56],
                [0.34, 0.42, -0.52],
                [0.23, 0.48, -0.49]
            ];

            tapered(
                ctx,
                p,
                red,
                points,
                [
                    0.046,
                    0.043,
                    0.041,
                    0.036,
                    0.033,
                    0.029,
                    0.023
                ],
                18,
                8,
                {
                    shine: 45
                }
            );

            const tip = ctx.group(
                p,
                0.23,
                0.48,
                -0.49
            );

            tip.rotation.z = 0.83;
            tip.rotation.y = -0.25;

            ctx.patch(
                tip,
                "#BD344C",
                [
                    [-0.032, -0.035],
                    [0.032, -0.035],
                    [0.032, 0.065],
                    [0.128, 0.040],
                    [0, 0.225],
                    [-0.128, 0.040],
                    [-0.032, 0.065]
                ],
                0, 0, -0.025,
                0.050,
                {
                    shine: 58
                }
            );

            ctx.patch(
                tip,
                "#E06A75",
                [
                    [-0.012, 0.060],
                    [0.019, 0.070],
                    [0.012, 0.176],
                    [-0.028, 0.120]
                ],
                0, 0, 0.026,
                0
            );
        }
    );

    /* --------------------------------------------------------------------
       06. TL_DINO — 공룡 꼬리

       굵은 초록색 꼬리.
       밝은 배 부분과 줄지어 있는 등 가시.
       -------------------------------------------------------------------- */

    function dinoTailTexture(ctx) {
        return ctx.tex(
            "av2:p8:dino-tail",
            (g, w, h) => {
                g.fillStyle =
                    "#76B85D";

                g.fillRect(0, 0, w, h);

                /*
                 * 아랫부분의 밝은 배 색상.
                 */

                g.fillStyle =
                    "#BED58A";

                g.fillRect(
                    w * 0.57,
                    0,
                    w * 0.28,
                    h
                );

                g.strokeStyle =
                    "rgba(94,128,60,0.26)";

                g.lineWidth = 2;

                for (
                    let y = 15;
                    y < h;
                    y += 22
                ) {
                    g.beginPath();

                    g.moveTo(
                        w * 0.57,
                        y
                    );

                    g.quadraticCurveTo(
                        w * 0.71,
                        y + 8,
                        w * 0.85,
                        y
                    );

                    g.stroke();
                }

                for (let i = 0; i < 16; i++) {
                    g.fillStyle =
                        "rgba(63,127,65,0.33)";

                    g.beginPath();

                    g.ellipse(
                        rand(i, 14) *
                            w * 0.54,

                        rand(i, 54) * h,

                        4 +
                            rand(i, 9) * 5,

                        3 +
                            rand(i, 12) * 3,

                        0,
                        0, TAU
                    );

                    g.fill();
                }
            },
            128,
            256
        );
    }

    register(
        "tail",
        "tl_dino",
        "공룡 꼬리",
        function (P, ch, ctx) {
            const p = tailRoot(
                P, ctx,
                "tl_dino",
                0.545
            );

            const points = [
                [0, 0, 0],
                [0, -0.07, -0.20],
                [0.015, -0.17, -0.43],
                [0.06, -0.20, -0.69],
                [0.13, -0.11, -0.87],
                [0.16, 0.015, -0.99]
            ];

            const radii = [
                0.155,
                0.165,
                0.130,
                0.095,
                0.049,
                0.003
            ];

            tapered(
                ctx,
                p,
                ctx.mat(
                    "#FFFFFF",
                    {
                        map:
                            dinoTailTexture(ctx)
                    }
                ),
                points,
                radii,
                16,
                10
            );

            const curve =
                new T.CatmullRomCurve3(
                    points.map(v3)
                );

            for (let i = 0; i < 6; i++) {
                const t =
                    0.12 + i * 0.135;

                const pos =
                    curve.getPointAt(t);

                const r =
                    0.16 * (1 - t * 0.85);

                const g = ctx.group(
                    p,
                    pos.x,
                    pos.y + r * 0.82,
                    pos.z
                );

                const size =
                    0.13 -
                    i * 0.014;

                const spike = ctx.patch(
                    g,
                    i % 2 === 0
                        ? "#E6B95B"
                        : "#DCA64C",
                    [
                        [-size * 0.50, 0],
                        [size * 0.50, 0],
                        [size * 0.08, size]
                    ],
                    0, 0, -0.018,
                    0.036
                );

                spike.rotation.y =
                    PI / 2;
            }
        }
    );

    /* --------------------------------------------------------------------
       07. TL_DEER — 사슴 꼬리

       짧은 갈색 꼬리.
       밝은 안쪽 털과 뾰족하게 올라간 끝부분.
       -------------------------------------------------------------------- */

    register(
        "tail",
        "tl_deer",
        "사슴 꼬리",
        function (P, ch, ctx) {
            const p = tailRoot(
                P, ctx,
                "tl_deer",
                0.575
            );

            const main = ell(
                ctx,
                p,
                "#9D6E4E",
                0,
                0.10,
                -0.13,
                0.115,
                0.208,
                0.095
            );

            main.rotation.x =
                -0.67;

            const under = ell(
                ctx,
                p,
                "#F2E2C9",
                0,
                0.045,
                -0.199,
                0.080,
                0.137,
                0.048
            );

            under.rotation.x =
                -0.68;

            tapered(
                ctx,
                p,
                "#A77956",
                [
                    [0, 0.12, -0.17],
                    [0, 0.22, -0.23],
                    [0, 0.33, -0.21]
                ],
                [
                    0.094,
                    0.062,
                    0.003
                ],
                8,
                8
            );
        }
    );

    /* ====================================================================
       08. AURA MATERIAL SYSTEM

       모든 오라는 조명에 의존하지 않는 MeshBasicMaterial.
       투명 물체는 depthWrite:false로 처리합니다.

       opacity가 변하는 파티클은 캐시 재질을 clone해서 사용.
       따라서 한 파티클의 opacity 변경이 다른 캐릭터나
       다른 파티클에 전파되지 않습니다.
       ==================================================================== */

    function fxMaterial(
        ctx,
        color,
        opacity = 0.75,
        options = {},
        animated = false
    ) {
        const finalColor = ctx.gold
            ? ctx.mix(
                color,
                "#FFD56F",
                0.78
            )
            : color;

        const params = {
            color: finalColor,
            transparent: true,
            opacity,
            depthWrite: false,
            depthTest: true,
            side: T.DoubleSide,
            blending: options.additive
                ? T.AdditiveBlending
                : T.NormalBlending,
            map: options.map || null,
            alphaTest:
                options.alphaTest || 0,
            toneMapped: false
        };

        const key =
            "av2:p8:fx-material:" +
            JSON.stringify([
                finalColor,
                opacity,
                params.blending,
                params.alphaTest,
                params.map
                    ? params.map.uuid
                    : null
            ]);

        if (
            !AV2.CACHE.materials.has(key)
        ) {
            const mat =
                new T.MeshBasicMaterial(
                    params
                );

            mat.userData.av2Cached =
                true;

            AV2.CACHE.materials.set(
                key,
                mat
            );
        }

        const base =
            AV2.CACHE.materials.get(key);

        if (!animated) {
            return base;
        }

        const copy = base.clone();

        copy.userData.av2Cached =
            false;

        copy.userData.av2DynamicFX =
            true;

        return copy;
    }

    function auraRoot(P, ctx, id) {
        const root = ctx.group(
            P.g,
            0, 0, 0,
            "wear_aura_g"
        );

        root.userData.av2Aura =
            id;

        root.userData.particleCount =
            0;

        P.aura = root;

        return root;
    }

    function particle(
        ctx,
        parent,
        geometry,
        color,
        position,
        opacity,
        flags,
        options = {}
    ) {
        const material = fxMaterial(
            ctx,
            color,
            opacity,
            options,
            true
        );

        const mesh = ctx.mesh(
            parent,
            geometry,
            material,
            position[0],
            position[1],
            position[2]
        );

        mesh.name =
            "av2_fx_particle";

        mesh.castShadow = false;
        mesh.receiveShadow = false;

        mesh.renderOrder = 8;

        Object.assign(
            mesh.userData,
            flags
        );

        /*
         * 루트와 파티클 수 연결.
         */

        let current = parent;

        while (current) {
            if (
                current.userData.av2Aura
            ) {
                current.userData.particleCount++;

                if (
                    current.userData.particleCount >
                    30
                ) {
                    throw new Error(
                        "AV2 aura particle limit exceeded."
                    );
                }

                break;
            }

            current = current.parent;
        }

        return mesh;
    }

    /*
     * 애니메이션 루프에서 mesh.scale을 변경해도
     * 원래 크기가 사라지지 않도록 파티클 크기는
     * 공유 지오메트리에 미리 적용합니다.
     */

    function particleGeometry(
        ctx,
        type,
        size = 0.08
    ) {
        return ctx.geo(
            "av2:p8:particle:" +
                type + ":" + size,
            () => {
                let geo;

                switch (type) {
                    case "diamond":
                        geo =
                            new T.OctahedronGeometry(
                                1, 0
                            );

                        geo.scale(
                            size * 0.62,
                            size,
                            size * 0.62
                        );

                        break;

                    case "shard":
                        geo =
                            new T.CylinderGeometry(
                                0,
                                1,
                                2,
                                5,
                                1
                            );

                        geo.scale(
                            size * 0.52,
                            size,
                            size * 0.52
                        );

                        break;

                    case "snow":
                        geo =
                            new T.IcosahedronGeometry(
                                size, 0
                            );

                        break;

                    case "star":
                        geo =
                            new T.ShapeGeometry(
                                makeShape(
                                    A.starPoints(
                                        size,
                                        size * 0.26,
                                        4
                                    ).map((v, i) => [
                                        i === 0
                                            ? "M"
                                            : "L",
                                        v[0],
                                        v[1]
                                    ])
                                )
                            );

                        break;

                    default:
                        geo =
                            new T.SphereGeometry(
                                size,
                                7,
                                5
                            );

                        break;
                }

                return geo;
            }
        );
    }

    F.fxMaterial = fxMaterial;
    F.auraRoot = auraRoot;
    F.particle = particle;
    F.particleGeometry = particleGeometry;

    /* ====================================================================
       09. AURA GEOMETRY / TEXTURES
       ==================================================================== */

    function auraHeight(ctx) {
        const ht = safeNumber(
            ctx.ch.ht,
            1
        );

        const hs = safeNumber(
            ctx.ch.hs,
            1
        );

        return ht * (
            1.75 + 0.55 * hs
        );
    }

    /*
     * 발밑의 부드러운 원형 빛.
     */

    function groundGlowTexture(ctx) {
        return ctx.tex(
            "av2:p8:ground-glow",
            (g, w, h) => {
                const cx = w / 2;
                const cy = h / 2;

                const gradient =
                    g.createRadialGradient(
                        cx, cy, 0,
                        cx, cy, w * 0.49
                    );

                gradient.addColorStop(
                    0,
                    "rgba(255,255,255,0.12)"
                );

                gradient.addColorStop(
                    0.53,
                    "rgba(255,255,255,0.26)"
                );

                gradient.addColorStop(
                    0.72,
                    "rgba(255,255,255,0.72)"
                );

                gradient.addColorStop(
                    0.86,
                    "rgba(255,255,255,0.22)"
                );

                gradient.addColorStop(
                    1,
                    "rgba(255,255,255,0)"
                );

                g.fillStyle = gradient;

                g.fillRect(0, 0, w, h);
            },
            128,
            128
        );
    }

    function groundGlow(
        ctx,
        p,
        color,
        radius,
        opacity = 0.55,
        y = 0.012
    ) {
        const geometry = ctx.geo(
            "av2:p8:ground-plane:" +
                radius,
            () => new T.PlaneGeometry(
                radius * 2,
                radius * 2
            )
        );

        const mesh = ctx.mesh(
            p,
            geometry,
            fxMaterial(
                ctx,
                color,
                opacity,
                {
                    map: groundGlowTexture(
                        ctx
                    )
                }
            ),
            0, y, 0
        );

        mesh.rotation.x =
            -PI / 2;

        mesh.renderOrder = 1;

        return mesh;
    }

    function fxRing(
        ctx,
        p,
        color,
        radius,
        thickness,
        y,
        opacity,
        options = {}
    ) {
        const animated =
            options.pulse === true;

        const mat = fxMaterial(
            ctx,
            color,
            opacity,
            {
                additive:
                    options.additive === true
            },
            animated
        );

        const mesh =
            U.horizontalTorus(
                ctx,
                p,
                mat,
                0, y, 0,
                radius,
                thickness,
                1,
                options.segments || 36
            );

        mesh.renderOrder = 5;

        if (animated) {
            mesh.userData.opu =
                opacity;
        }

        return mesh;
    }

    function heartGeometry(ctx, size) {
        return ctx.geo(
            "av2:p8:heart:" + size,
            () => {
                const points =
                    A.heartPoints(
                        size * 2,
                        size * 2,
                        20
                    );

                const commands =
                    points.map((p, i) => [
                        i === 0
                            ? "M"
                            : "L",
                        p[0],
                        p[1]
                    ]);

                const geo =
                    new T.ExtrudeGeometry(
                        makeShape(commands),
                        {
                            depth:
                                size * 0.25,

                            steps: 1,

                            bevelEnabled:
                                false,

                            curveSegments: 2
                        }
                    );

                geo.translate(
                    0,
                    0,
                    -size * 0.125
                );

                return geo;
            }
        );
    }

    /*
     * 속이 밝고 가장자리가 부드러운 불꽃 텍스처.
     */

    function flameTexture(ctx, cool = false) {
        return ctx.tex(
            "av2:p8:flame:" + cool,
            (g, w, h) => {
                g.clearRect(
                    0, 0, w, h
                );

                const gradient =
                    g.createLinearGradient(
                        0, h,
                        0, 0
                    );

                if (cool) {
                    gradient.addColorStop(
                        0,
                        "rgba(218,252,255,0.93)"
                    );

                    gradient.addColorStop(
                        0.38,
                        "rgba(101,213,242,0.70)"
                    );

                    gradient.addColorStop(
                        1,
                        "rgba(105,165,242,0)"
                    );
                } else {
                    gradient.addColorStop(
                        0,
                        "rgba(255,239,133,1)"
                    );

                    gradient.addColorStop(
                        0.32,
                        "rgba(255,173,48,0.96)"
                    );

                    gradient.addColorStop(
                        0.67,
                        "rgba(244,69,30,0.77)"
                    );

                    gradient.addColorStop(
                        1,
                        "rgba(230,43,22,0)"
                    );
                }

                g.fillStyle = gradient;

                g.beginPath();

                g.moveTo(
                    w * 0.50,
                    h * 0.98
                );

                g.bezierCurveTo(
                    w * 0.02,
                    h * 0.93,

                    w * 0.04,
                    h * 0.64,

                    w * 0.24,
                    h * 0.45
                );

                g.quadraticCurveTo(
                    w * 0.40,
                    h * 0.28,

                    w * 0.34,
                    h * 0.05
                );

                g.bezierCurveTo(
                    w * 0.64,
                    h * 0.19,

                    w * 0.55,
                    h * 0.37,

                    w * 0.69,
                    h * 0.47
                );

                g.quadraticCurveTo(
                    w * 0.81,
                    h * 0.40,

                    w * 0.82,
                    h * 0.27
                );

                g.bezierCurveTo(
                    w * 1.01,
                    h * 0.57,

                    w * 0.99,
                    h * 0.95,

                    w * 0.50,
                    h * 0.98
                );

                g.closePath();
                g.fill();

                if (!cool) {
                    g.fillStyle =
                        "rgba(255,246,171,0.80)";

                    g.beginPath();

                    g.moveTo(
                        w * 0.50,
                        h * 0.96
                    );

                    g.quadraticCurveTo(
                        w * 0.22,
                        h * 0.79,

                        w * 0.48,
                        h * 0.46
                    );

                    g.quadraticCurveTo(
                        w * 0.80,
                        h * 0.83,

                        w * 0.50,
                        h * 0.96
                    );

                    g.fill();
                }
            },
            64,
            128
        );
    }

    /*
     * 서로 교차하는 두 장의 평면.
     * 어느 방향에서 보아도 입체적인 효과를 유지합니다.
     */

    function crossedPlaneGeometry(
        ctx,
        width,
        height,
        bottomPivot = false
    ) {
        return ctx.geo(
            "av2:p8:cross-plane:" +
                JSON.stringify([
                    width,
                    height,
                    bottomPivot
                ]),
            () => {
                const y0 = bottomPivot
                    ? 0
                    : -height / 2;

                const y1 = bottomPivot
                    ? height
                    : height / 2;

                const w = width / 2;

                const vertices = [
                    -w, y0, 0,
                    w, y0, 0,
                    w, y1, 0,
                    -w, y1, 0,

                    0, y0, -w,
                    0, y0, w,
                    0, y1, w,
                    0, y1, -w
                ];

                const geo =
                    new T.BufferGeometry();

                geo.setAttribute(
                    "position",
                    new T.Float32BufferAttribute(
                        vertices, 3
                    )
                );

                geo.setAttribute(
                    "uv",
                    new T.Float32BufferAttribute(
                        [
                            0, 0,
                            1, 0,
                            1, 1,
                            0, 1,

                            0, 0,
                            1, 0,
                            1, 1,
                            0, 1
                        ],
                        2
                    )
                );

                geo.setIndex([
                    0, 1, 2,
                    0, 2, 3,

                    4, 5, 6,
                    4, 6, 7
                ]);

                geo.computeVertexNormals();
                geo.computeBoundingSphere();

                return geo;
            }
        );
    }

    function smokeTexture(ctx) {
        return ctx.tex(
            "av2:p8:smoke",
            (g, w, h) => {
                g.clearRect(
                    0, 0, w, h
                );

                const clouds = [
                    [0.35, 0.42, 0.29],
                    [0.58, 0.38, 0.27],
                    [0.48, 0.63, 0.34],
                    [0.67, 0.58, 0.22]
                ];

                clouds.forEach(v => {
                    const x = w * v[0];
                    const y = h * v[1];
                    const r = w * v[2];

                    const gradient =
                        g.createRadialGradient(
                            x, y, 0,
                            x, y, r
                        );

                    gradient.addColorStop(
                        0,
                        "rgba(255,255,255,0.48)"
                    );

                    gradient.addColorStop(
                        0.45,
                        "rgba(255,255,255,0.25)"
                    );

                    gradient.addColorStop(
                        1,
                        "rgba(255,255,255,0)"
                    );

                    g.fillStyle = gradient;

                    g.fillRect(
                        0, 0, w, h
                    );
                });
            },
            128,
            128
        );
    }

    function sparkleGeometry(ctx, size) {
        return ctx.geo(
            "av2:p8:sparkle-cross:" +
                size,
            () => {
                const p =
                    A.starPoints(
                        size,
                        size * 0.20,
                        4
                    );

                const vertices = [];
                const indices = [];

                /*
                 * 십자 형태로 교차하는 별.
                 */

                [0, PI / 2].forEach(
                    (angle, plane) => {
                        const center =
                            vertices.length / 3;

                        vertices.push(
                            0, 0, 0
                        );

                        p.forEach(v => {
                            vertices.push(
                                Math.cos(angle) *
                                    v[0],
                                v[1],
                                Math.sin(angle) *
                                    v[0]
                            );
                        });

                        for (
                            let i = 0;
                            i < p.length;
                            i++
                        ) {
                            indices.push(
                                center,
                                center + 1 + i,
                                center + 1 +
                                    (
                                        i + 1
                                    ) % p.length
                            );
                        }
                    }
                );

                const geo =
                    new T.BufferGeometry();

                geo.setAttribute(
                    "position",
                    new T.Float32BufferAttribute(
                        vertices, 3
                    )
                );

                geo.setIndex(indices);
                geo.computeVertexNormals();

                return geo;
            }
        );
    }

    F.auraHeight = auraHeight;
    F.groundGlow = groundGlow;
    F.fxRing = fxRing;
    F.heartGeometry = heartGeometry;
    F.flameTexture = flameTexture;
    F.crossedPlaneGeometry = crossedPlaneGeometry;
    F.sparkleGeometry = sparkleGeometry;

    /* ====================================================================
       10. AURAS — 9 TYPES
       ==================================================================== */

    register(
        "aura",
        "au_none",
        "없음",
        noop
    );

    /* --------------------------------------------------------------------
       02. AU_LOVE — 러브 오라

       발밑의 분홍색 빛 고리.
       캐릭터 주변으로 떠오르는 하트와 반짝임.

       파티클 : 14 hearts + 8 sparkles = 22
       -------------------------------------------------------------------- */

    register(
        "aura",
        "au_love",
        "러브",
        function (P, ch, ctx) {
            const p = auraRoot(
                P, ctx,
                "au_love"
            );

            const height =
                auraHeight(ctx);

            groundGlow(
                ctx,
                p,
                "#FF9FC0",
                0.91,
                0.65
            );

            fxRing(
                ctx,
                p,
                "#F49CC1",
                0.69,
                0.014,
                0.035,
                0.75,
                {
                    pulse: true
                }
            );

            const colors = [
                "#F46B9F",
                "#FF9DBE",
                "#E85C91",
                "#FFD0E0"
            ];

            for (let i = 0; i < 14; i++) {
                const a =
                    TAU * i / 14 +
                    rand(i, 12) * 0.28;

                const radius =
                    0.68 +
                    rand(i, 15) * 0.23;

                const size = [
                    0.055,
                    0.080,
                    0.105
                ][i % 3];

                const op =
                    0.80 +
                    rand(i, 23) * 0.15;

                const mesh = particle(
                    ctx,
                    p,
                    heartGeometry(
                        ctx,
                        size
                    ),
                    colors[
                        i % colors.length
                    ],
                    [
                        Math.cos(a) * radius,
                        0.15 +
                            rand(i, 41) * height,
                        Math.sin(a) * radius
                    ],
                    op,
                    {
                        rise: {
                            s:
                                0.30 +
                                rand(i, 32) *
                                    0.30,

                            y0: 0.12,

                            y1:
                                height +
                                0.28,

                            ph:
                                rand(i, 24) *
                                TAU,

                            op
                        }
                    }
                );

                mesh.rotation.y =
                    a + PI / 2;

                mesh.rotation.z =
                    Math.sin(i * 1.7) *
                    0.29;
            }

            for (let i = 0; i < 8; i++) {
                const a =
                    TAU * i / 8 +
                    0.31;

                const r =
                    0.78 +
                    rand(i, 12) * 0.15;

                particle(
                    ctx,
                    p,
                    sparkleGeometry(
                        ctx,
                        i % 2 === 0
                            ? 0.055
                            : 0.037
                    ),
                    "#FFF1F7",
                    [
                        Math.cos(a) * r,
                        0.25 +
                            rand(i, 64) * height,
                        Math.sin(a) * r
                    ],
                    0.85,
                    {
                        zap:
                            i * 0.71
                    }
                );
            }
        }
    );

    /* --------------------------------------------------------------------
       03. AU_ICE — 얼음 오라

       발밑의 투명한 얼음 결정.
       차가운 바닥 빛과 위로 피어오르는 냉기.

       파티클 : 12 mist + 8 crystals = 20
       고정 바닥 결정은 별도 장식.
       -------------------------------------------------------------------- */

    function iceCrystalGeometry(
        ctx,
        radius,
        height
    ) {
        return ctx.geo(
            "av2:p8:ice-crystal:" +
                radius + ":" + height,
            () => {
                const geo =
                    new T.CylinderGeometry(
                        radius * 0.64,
                        radius,
                        height * 0.68,
                        6,
                        1
                    );

                geo.translate(
                    0,
                    height * 0.34,
                    0
                );

                /*
                 * 결정 끝에 뾰족한 꼭짓점을 추가.
                 * 원통 상단의 정점을 위쪽 중심으로 당깁니다.
                 */

                const pos =
                    geo.attributes.position;

                for (
                    let i = 0;
                    i < pos.count;
                    i++
                ) {
                    if (
                        pos.getY(i) >
                        height * 0.66
                    ) {
                        pos.setXYZ(
                            i,
                            pos.getX(i) * 0.35,
                            height,
                            pos.getZ(i) * 0.35
                        );
                    }
                }

                pos.needsUpdate = true;
                geo.computeVertexNormals();

                return geo;
            }
        );
    }

    register(
        "aura",
        "au_ice",
        "얼음",
        function (P, ch, ctx) {
            const p = auraRoot(
                P, ctx,
                "au_ice"
            );

            const height =
                auraHeight(ctx);

            groundGlow(
                ctx,
                p,
                "#81DFFF",
                0.97,
                0.67
            );

            fxRing(
                ctx,
                p,
                "#AEEFFF",
                0.76,
                0.016,
                0.027,
                0.65,
                {
                    pulse: true
                }
            );

            const ice = fxMaterial(
                ctx,
                "#9DE3F7",
                0.73
            );

            const innerIce = fxMaterial(
                ctx,
                "#E1FBFF",
                0.65
            );

            /*
             * 발밑 얼음 결정 7개.
             */

            for (let i = 0; i < 7; i++) {
                const a =
                    TAU * i / 7;

                const r =
                    0.66 +
                    rand(i, 5) * 0.14;

                const h = [
                    0.22,
                    0.32,
                    0.43
                ][i % 3];

                const g = ctx.group(
                    p,
                    Math.cos(a) * r,
                    0.012,
                    Math.sin(a) * r
                );

                g.rotation.z =
                    Math.cos(a) * -0.20;

                g.rotation.x =
                    Math.sin(a) * 0.20;

                ctx.mesh(
                    g,
                    iceCrystalGeometry(
                        ctx,
                        0.080,
                        h
                    ),
                    ice,
                    0, 0, 0
                );

                ctx.mesh(
                    g,
                    iceCrystalGeometry(
                        ctx,
                        0.043,
                        h * 0.79
                    ),
                    innerIce,
                    0.016,
                    0.008,
                    0.019
                );
            }

            /*
             * 바닥에서 위로 퍼지는 냉기.
             */

            for (let i = 0; i < 12; i++) {
                const a =
                    TAU * i / 12;

                const r =
                    0.53 +
                    rand(i, 11) * 0.31;

                const op = 0.38;

                particle(
                    ctx,
                    p,
                    crossedPlaneGeometry(
                        ctx,
                        0.24,
                        0.38
                    ),
                    "#C5F4FF",
                    [
                        Math.cos(a) * r,
                        0.17 +
                            rand(i, 19) * 0.70,
                        Math.sin(a) * r
                    ],
                    op,
                    {
                        rise: {
                            s: 0.22,
                            y0: 0.04,
                            y1:
                                height * 0.67,
                            ph:
                                rand(i, 8) * TAU,
                            op
                        }
                    },
                    {
                        map:
                            flameTexture(
                                ctx, true
                            )
                    }
                );
            }

            /*
             * 차갑게 반짝이는 작은 결정.
             */

            for (let i = 0; i < 8; i++) {
                const a =
                    i * TAU / 8;

                const mesh = particle(
                    ctx,
                    p,
                    particleGeometry(
                        ctx,
                        "diamond",
                        0.055
                    ),
                    "#DAF9FF",
                    [
                        Math.cos(a) * 0.82,
                        0.3 +
                            rand(i, 13) *
                                height * 0.8,
                        Math.sin(a) * 0.82
                    ],
                    0.85,
                    {
                        zap: i * 0.57
                    }
                );

                mesh.rotation.z =
                    Math.sin(i) * 0.7;
            }
        }
    );

    /* --------------------------------------------------------------------
       04. AU_FIRE — 불꽃 오라

       발밑에서 일렁이는 불꽃 혀.
       붉은 외곽과 노란 중심부.
       공중으로 떠오르는 불티.

       파티클 : 14 flames + 12 embers = 26
       -------------------------------------------------------------------- */

    register(
        "aura",
        "au_fire",
        "불꽃",
        function (P, ch, ctx) {
            const p = auraRoot(
                P, ctx,
                "au_fire"
            );

            const height =
                auraHeight(ctx);

            groundGlow(
                ctx,
                p,
                "#FF702D",
                1.00,
                0.68
            );

            fxRing(
                ctx,
                p,
                "#FFB044",
                0.68,
                0.018,
                0.025,
                0.83,
                {
                    pulse: true
                }
            );

            for (let i = 0; i < 14; i++) {
                const a =
                    TAU * i / 14;

                const r =
                    0.61 +
                    rand(i, 55) * 0.22;

                const size =
                    i % 3;

                const flameH = [
                    0.32,
                    0.47,
                    0.61
                ][size];

                const flameW = [
                    0.19,
                    0.24,
                    0.28
                ][size];

                const mesh = particle(
                    ctx,
                    p,
                    crossedPlaneGeometry(
                        ctx,
                        flameW,
                        flameH,
                        true
                    ),
                    "#FFFFFF",
                    [
                        Math.cos(a) * r,
                        0.015,
                        Math.sin(a) * r
                    ],
                    0.92,
                    {
                        flick:
                            rand(i, 37) * TAU
                    },
                    {
                        map:
                            flameTexture(
                                ctx, false
                            ),

                        alphaTest: 0.015
                    }
                );

                mesh.rotation.y =
                    a + 0.3;
            }

            for (let i = 0; i < 12; i++) {
                const a =
                    rand(i, 54) * TAU;

                const r =
                    0.50 +
                    rand(i, 32) * 0.35;

                const op = 0.85;

                particle(
                    ctx,
                    p,
                    particleGeometry(
                        ctx,
                        "diamond",
                        i % 3 === 0
                            ? 0.038
                            : 0.022
                    ),
                    i % 2 === 0
                        ? "#FFE58E"
                        : "#FF8A42",
                    [
                        Math.cos(a) * r,
                        rand(i, 12) * height,
                        Math.sin(a) * r
                    ],
                    op,
                    {
                        rise: {
                            s:
                                0.55 +
                                rand(i, 89) *
                                    0.45,

                            y0: 0.12,

                            y1:
                                height + 0.18,

                            ph:
                                rand(i, 32) *
                                TAU,

                            op
                        }
                    }
                );
            }
        }
    );

    /* --------------------------------------------------------------------
       05. AU_DARK — 어둠 오라

       발밑의 보라색 어둠.
       캐릭터 주변의 반투명 연기 소용돌이.
       떠오르는 검보라 연기와 자주색 결정.

       파티클 : 18 smoke + 8 diamonds = 26
       -------------------------------------------------------------------- */

    function spiralPoints(
        radius,
        height,
        turns,
        phase,
        count = 32
    ) {
        const points = [];

        for (let i = 0; i <= count; i++) {
            const t = i / count;

            const a =
                phase +
                turns * TAU * t;

            const r =
                radius *
                (
                    0.98 +
                    Math.sin(t * PI) *
                        0.10
                );

            points.push([
                Math.cos(a) * r,
                0.055 + t * height,
                Math.sin(a) * r
            ]);
        }

        return points;
    }

    register(
        "aura",
        "au_dark",
        "어둠",
        function (P, ch, ctx) {
            const p = auraRoot(
                P, ctx,
                "au_dark"
            );

            const height =
                auraHeight(ctx);

            groundGlow(
                ctx,
                p,
                "#57406E",
                1.02,
                0.78
            );

            fxRing(
                ctx,
                p,
                "#A46ED3",
                0.78,
                0.017,
                0.033,
                0.66,
                {
                    pulse: true
                }
            );

            const swirl = ctx.group(
                p,
                0, 0, 0,
                "dark_swirl"
            );

            swirl.userData.spinY =
                0.48;

            for (let i = 0; i < 2; i++) {
                const mesh = ctx.tube(
                    swirl,
                    fxMaterial(
                        ctx,
                        i === 0
                            ? "#7D4CAE"
                            : "#382841",
                        i === 0
                            ? 0.26
                            : 0.35
                    ),
                    spiralPoints(
                        0.76 + i * 0.05,
                        height * 0.83,
                        1.5,
                        i * PI,
                        28
                    ),
                    i === 0
                        ? 0.030
                        : 0.048,
                    32,
                    5
                );

                mesh.renderOrder = 5;
            }

            for (let i = 0; i < 18; i++) {
                const a =
                    TAU * i / 18;

                const r =
                    0.66 +
                    rand(i, 17) * 0.22;

                const size = [
                    0.26,
                    0.35,
                    0.43
                ][i % 3];

                const op =
                    0.38 +
                    rand(i, 5) * 0.16;

                particle(
                    ctx,
                    p,
                    crossedPlaneGeometry(
                        ctx,
                        size,
                        size
                    ),
                    i % 3 === 0
                        ? "#A768D0"
                        : "#42304F",
                    [
                        Math.cos(a) * r,
                        rand(i, 78) *
                            height,
                        Math.sin(a) * r
                    ],
                    op,
                    {
                        rise: {
                            s:
                                0.20 +
                                rand(i, 7) *
                                    0.17,

                            y0: 0.06,

                            y1:
                                height + 0.16,

                            ph:
                                rand(i, 21) *
                                TAU,

                            op
                        }
                    },
                    {
                        map:
                            smokeTexture(ctx)
                    }
                );
            }

            for (let i = 0; i < 8; i++) {
                const a =
                    TAU * i / 8;

                const mesh = particle(
                    ctx,
                    p,
                    particleGeometry(
                        ctx,
                        "diamond",
                        0.063
                    ),
                    i % 2 === 0
                        ? "#BF84F6"
                        : "#7750A3",
                    [
                        Math.cos(a) * 0.87,
                        0.35 +
                            rand(i, 51) *
                                height * 0.65,
                        Math.sin(a) * 0.87
                    ],
                    0.83,
                    {
                        zap:
                            i * 0.83
                    }
                );

                mesh.rotation.z =
                    i * 0.37;
            }
        }
    );

    /* --------------------------------------------------------------------
       06. AU_RAINBOW — 무지개 오라

       7가지 색의 바닥 고리.
       기울어진 무지개 링과 캐릭터 둘레 회전 효과.
       별 모양의 컬러 파티클.

       파티클 : 14 stars
       -------------------------------------------------------------------- */

    register(
        "aura",
        "au_rainbow",
        "무지개",
        function (P, ch, ctx) {
            const p = auraRoot(
                P, ctx,
                "au_rainbow"
            );

            const height =
                auraHeight(ctx);

            const colors = [
                "#F66E83",
                "#FFA45B",
                "#FFE174",
                "#8BDB98",
                "#77D7E7",
                "#859FF0",
                "#C092E5"
            ];

            groundGlow(
                ctx,
                p,
                "#D6B9F1",
                1.02,
                0.40
            );

            for (let i = 0; i < 7; i++) {
                fxRing(
                    ctx,
                    p,
                    colors[i],
                    0.56 + i * 0.047,
                    0.014,
                    0.020 + i * 0.002,
                    0.70,
                    {
                        segments: 32
                    }
                );
            }

            /*
             * 기울어진 전신 무지개 링.
             * 서로 다른 회전 속도.
             */

            for (let j = 0; j < 2; j++) {
                const spinner = ctx.group(
                    p,
                    0,
                    height * (
                        j === 0
                            ? 0.43
                            : 0.58
                    ),
                    0,
                    "rainbow_spinner_" + j
                );

                spinner.userData.spinY =
                    j === 0
                        ? 0.38
                        : -0.27;

                const ringGroup = ctx.group(
                    spinner
                );

                ringGroup.rotation.z =
                    j === 0
                        ? 0.42
                        : -0.42;

                for (let i = 0; i < 7; i++) {
                    U.horizontalTorus(
                        ctx,
                        ringGroup,
                        fxMaterial(
                            ctx,
                            colors[
                                j === 0
                                    ? i
                                    : 6 - i
                            ],
                            0.58
                        ),
                        0, 0, 0,
                        0.83 + i * 0.019,
                        0.010,
                        1,
                        32
                    );
                }
            }

            for (let i = 0; i < 14; i++) {
                const a =
                    TAU * i / 14;

                const op = 0.85;

                particle(
                    ctx,
                    p,
                    sparkleGeometry(
                        ctx,
                        i % 2 === 0
                            ? 0.063
                            : 0.042
                    ),
                    colors[i % 7],
                    [
                        Math.cos(a) * 0.90,
                        0.2 +
                            rand(i, 5) * height,
                        Math.sin(a) * 0.90
                    ],
                    op,
                    {
                        rise: {
                            s:
                                0.28 +
                                rand(i, 29) *
                                    0.22,

                            y0: 0.10,

                            y1:
                                height + 0.25,

                            ph:
                                rand(i, 19) *
                                TAU,

                            op
                        }
                    }
                );
            }
        }
    );

    /* --------------------------------------------------------------------
       07. AU_GOLD — 황금 오라

       발밑의 금빛 마법진,
       위쪽으로 퍼지는 빛 기둥,
       금빛 별과 수정 파티클.

       파티클 : 18 stars + 8 diamonds = 26
       -------------------------------------------------------------------- */

    function goldBeamTexture(ctx) {
        return ctx.tex(
            "av2:p8:gold-beam",
            (g, w, h) => {
                g.clearRect(
                    0, 0, w, h
                );

                const horizontal =
                    g.createLinearGradient(
                        0, 0, w, 0
                    );

                horizontal.addColorStop(
                    0,
                    "rgba(255,255,255,0)"
                );

                horizontal.addColorStop(
                    0.32,
                    "rgba(255,255,255,0.34)"
                );

                horizontal.addColorStop(
                    0.50,
                    "rgba(255,255,255,0.95)"
                );

                horizontal.addColorStop(
                    0.68,
                    "rgba(255,255,255,0.34)"
                );

                horizontal.addColorStop(
                    1,
                    "rgba(255,255,255,0)"
                );

                g.fillStyle = horizontal;
                g.fillRect(0, 0, w, h);

                g.globalCompositeOperation =
                    "destination-in";

                const vertical =
                    g.createLinearGradient(
                        0, h,
                        0, 0
                    );

                vertical.addColorStop(
                    0,
                    "rgba(255,255,255,0.25)"
                );

                vertical.addColorStop(
                    0.20,
                    "rgba(255,255,255,1)"
                );

                vertical.addColorStop(
                    0.64,
                    "rgba(255,255,255,0.45)"
                );

                vertical.addColorStop(
                    1,
                    "rgba(255,255,255,0)"
                );

                g.fillStyle = vertical;
                g.fillRect(0, 0, w, h);

                g.globalCompositeOperation =
                    "source-over";
            },
            64,
            256
        );
    }

    function goldSealTexture(ctx) {
        return ctx.tex(
            "av2:p8:gold-seal",
            (g, w, h) => {
                const cx = w / 2;
                const cy = h / 2;

                g.clearRect(
                    0, 0, w, h
                );

                g.strokeStyle =
                    "rgba(255,255,255,0.95)";

                g.lineWidth = 2.5;

                [
                    0.47,
                    0.43,
                    0.31
                ].forEach(r => {
                    g.beginPath();

                    g.arc(
                        cx, cy,
                        w * r,
                        0, TAU
                    );

                    g.stroke();
                });

                /*
                 * 기하학적 별 마법진.
                 */

                for (let j = 0; j < 2; j++) {
                    g.beginPath();

                    for (let i = 0; i < 3; i++) {
                        const a =
                            -PI / 2 +
                            j * PI +
                            i * TAU / 3;

                        const x =
                            cx +
                            Math.cos(a) *
                                w * 0.36;

                        const y =
                            cy +
                            Math.sin(a) *
                                w * 0.36;

                        if (i === 0) {
                            g.moveTo(x, y);
                        } else {
                            g.lineTo(x, y);
                        }
                    }

                    g.closePath();
                    g.stroke();
                }

                for (let i = 0; i < 16; i++) {
                    const a =
                        TAU * i / 16;

                    g.save();

                    g.translate(
                        cx +
                            Math.cos(a) *
                                w * 0.395,

                        cy +
                            Math.sin(a) *
                                w * 0.395
                    );

                    g.rotate(a);

                    g.beginPath();
                    g.moveTo(-4, 0);
                    g.lineTo(0, -6);
                    g.lineTo(4, 0);
                    g.lineTo(0, 6);
                    g.closePath();
                    g.stroke();

                    g.restore();
                }
            },
            256,
            256
        );
    }

    register(
        "aura",
        "au_gold",
        "황금",
        function (P, ch, ctx) {
            const p = auraRoot(
                P, ctx,
                "au_gold"
            );

            const height =
                auraHeight(ctx);

            groundGlow(
                ctx,
                p,
                "#FFD56E",
                1.07,
                0.75
            );

            const sealGroup = ctx.group(
                p,
                0, 0.025, 0,
                "gold_seal_spin"
            );

            sealGroup.userData.spinY =
                0.22;

            const seal = ctx.mesh(
                sealGroup,
                ctx.geo(
                    "av2:p8:gold-seal-plane",
                    () => new T.PlaneGeometry(
                        1.82,
                        1.82
                    )
                ),
                fxMaterial(
                    ctx,
                    "#FFE39B",
                    0.90,
                    {
                        map:
                            goldSealTexture(ctx)
                    }
                ),
                0, 0, 0
            );

            seal.rotation.x =
                -PI / 2;

            seal.renderOrder = 2;

            /*
             * 발밑에서 머리 위까지 이어지는
             * 부드러운 황금빛 기둥 6개.
             */

            for (let i = 0; i < 6; i++) {
                const a =
                    TAU * i / 6;

                const r = 0.70;

                const op =
                    i % 2 === 0
                        ? 0.23
                        : 0.15;

                const beam = ctx.mesh(
                    p,
                    crossedPlaneGeometry(
                        ctx,
                        0.24,
                        height + 0.30,
                        true
                    ),
                    fxMaterial(
                        ctx,
                        "#FFD675",
                        op,
                        {
                            map:
                                goldBeamTexture(
                                    ctx
                                )
                        },
                        true
                    ),
                    Math.cos(a) * r,
                    0.04,
                    Math.sin(a) * r
                );

                beam.userData.opu =
                    op;

                beam.renderOrder = 4;

                beam.rotation.y = a;
            }

            for (let i = 0; i < 18; i++) {
                const a =
                    rand(i, 13) * TAU;

                const r =
                    0.64 +
                    rand(i, 17) * 0.29;

                const op = 0.88;

                particle(
                    ctx,
                    p,
                    sparkleGeometry(
                        ctx,
                        [
                            0.035,
                            0.055,
                            0.080
                        ][i % 3]
                    ),
                    i % 3 === 0
                        ? "#FFF9DB"
                        : "#FFD36D",
                    [
                        Math.cos(a) * r,
                        rand(i, 65) *
                            height,
                        Math.sin(a) * r
                    ],
                    op,
                    {
                        rise: {
                            s:
                                0.32 +
                                rand(i, 42) *
                                    0.30,

                            y0: 0.08,

                            y1:
                                height + 0.35,

                            ph:
                                rand(i, 16) *
                                TAU,

                            op
                        }
                    }
                );
            }

            for (let i = 0; i < 8; i++) {
                const a =
                    TAU * i / 8;

                particle(
                    ctx,
                    p,
                    particleGeometry(
                        ctx,
                        "diamond",
                        0.061
                    ),
                    "#FFE5A1",
                    [
                        Math.cos(a) * 0.84,
                        0.35 +
                            rand(i, 75) *
                                height * 0.70,
                        Math.sin(a) * 0.84
                    ],
                    0.83,
                    {
                        zap:
                            i * 0.69
                    }
                );
            }
        }
    );

    /* --------------------------------------------------------------------
       08. AU_SNOW — 함박눈 오라

       머리 위에서 떨어지는 흰색 눈.
       눈송이 결정과 작은 둥근 눈덩이.
       발밑의 은은한 눈 쌓임.

       파티클 : 20 snowballs + 8 snowflakes = 28
       -------------------------------------------------------------------- */

    function snowflakeGeometry(ctx, size) {
        return ctx.geo(
            "av2:p8:snowflake:" +
                size,
            () => {
                const positions = [];
                const indices = [];

                /*
                 * 가느다란 막대 모양을 하나의
                 * BufferGeometry에 통합.
                 */

                function bar(
                    ax, ay,
                    bx, by,
                    width
                ) {
                    const dx = bx - ax;
                    const dy = by - ay;

                    const len =
                        Math.hypot(dx, dy) ||
                        1;

                    const nx =
                        -dy / len *
                        width / 2;

                    const ny =
                        dx / len *
                        width / 2;

                    const i =
                        positions.length / 3;

                    positions.push(
                        ax + nx,
                        ay + ny,
                        0,

                        ax - nx,
                        ay - ny,
                        0,

                        bx - nx,
                        by - ny,
                        0,

                        bx + nx,
                        by + ny,
                        0
                    );

                    indices.push(
                        i, i + 1, i + 2,
                        i, i + 2, i + 3
                    );
                }

                for (let i = 0; i < 6; i++) {
                    const a =
                        TAU * i / 6;

                    const x = Math.cos(a);
                    const y = Math.sin(a);

                    bar(
                        0, 0,
                        x * size,
                        y * size,
                        size * 0.085
                    );

                    [-1, 1].forEach(s => {
                        const b =
                            a +
                            s * PI / 3;

                        bar(
                            x * size * 0.57,
                            y * size * 0.57,

                            x * size * 0.57 +
                                Math.cos(b) *
                                    size * 0.32,

                            y * size * 0.57 +
                                Math.sin(b) *
                                    size * 0.32,

                            size * 0.065
                        );
                    });
                }

                const geo =
                    new T.BufferGeometry();

                geo.setAttribute(
                    "position",
                    new T.Float32BufferAttribute(
                        positions, 3
                    )
                );

                geo.setIndex(indices);

                geo.computeVertexNormals();
                geo.computeBoundingSphere();

                return geo;
            }
        );
    }

    register(
        "aura",
        "au_snow",
        "함박눈",
        function (P, ch, ctx) {
            const p = auraRoot(
                P, ctx,
                "au_snow"
            );

            const height =
                auraHeight(ctx);

            groundGlow(
                ctx,
                p,
                "#E5F5FF",
                0.91,
                0.45
            );

            for (let i = 0; i < 28; i++) {
                const a =
                    rand(i, 31) *
                    TAU;

                const r =
                    0.36 +
                    rand(i, 11) * 0.73;

                const isFlake =
                    i >= 20;

                const geometry =
                    isFlake
                        ? snowflakeGeometry(
                            ctx,
                            i % 2 === 0
                                ? 0.078
                                : 0.056
                        )
                        : particleGeometry(
                            ctx,
                            "snow",
                            [
                                0.025,
                                0.036,
                                0.047
                            ][i % 3]
                        );

                const op =
                    0.78 +
                    rand(i, 3) *
                        0.18;

                const mesh = particle(
                    ctx,
                    p,
                    geometry,
                    i % 3 === 0
                        ? "#D7EEFF"
                        : "#FFFFFF",
                    [
                        Math.cos(a) * r,
                        rand(i, 77) *
                            (height + 0.50),
                        Math.sin(a) * r
                    ],
                    op,
                    {
                        fall: {
                            s:
                                0.28 +
                                rand(i, 4) *
                                    0.34,

                            y0: 0.06,

                            y1:
                                height + 0.55,

                            ph:
                                rand(i, 11) *
                                TAU,

                            op
                        }
                    }
                );

                mesh.rotation.y =
                    a;

                mesh.rotation.z =
                    rand(i, 5) * PI;
            }
        }
    );

    /* --------------------------------------------------------------------
       09. AU_SPEED — 잔상 오라

       캐릭터 진행 방향 +Z의 반대쪽으로 흐르는 잔상.
       청록색 및 흰색 속도선.
       발밑의 짧은 바람 고리.

       파티클 : 18 trails + 6 sparkles = 24

       기존 게임 루프의 flick 플래그로 잔상의 강약을 처리.
       실제 캐릭터 이동 속도 데이터는 제공되지 않았으므로
       정지 상태에서도 표시되는 장착형 속도 오라입니다.
       -------------------------------------------------------------------- */

    function speedTexture(ctx) {
        return ctx.tex(
            "av2:p8:speed-trail",
            (g, w, h) => {
                g.clearRect(
                    0, 0, w, h
                );

                const grad =
                    g.createLinearGradient(
                        0, 0,
                        w, 0
                    );

                grad.addColorStop(
                    0,
                    "rgba(255,255,255,0)"
                );

                grad.addColorStop(
                    0.24,
                    "rgba(255,255,255,0.28)"
                );

                grad.addColorStop(
                    0.72,
                    "rgba(255,255,255,0.90)"
                );

                grad.addColorStop(
                    1,
                    "rgba(255,255,255,0)"
                );

                g.fillStyle = grad;

                g.beginPath();

                g.moveTo(
                    0,
                    h * 0.5
                );

                g.quadraticCurveTo(
                    w * 0.70,
                    h * 0.04,
                    w,
                    h * 0.50
                );

                g.quadraticCurveTo(
                    w * 0.70,
                    h * 0.96,
                    0,
                    h * 0.50
                );

                g.closePath();
                g.fill();
            },
            128,
            32
        );
    }

    function speedGeometry(
        ctx,
        width,
        length
    ) {
        return ctx.geo(
            "av2:p8:speed-geometry:" +
                width + ":" + length,
            () => {
                const vertices = [
                    -width / 2, 0, -length,
                    -width / 2, 0, 0,
                    width / 2, 0, 0,
                    width / 2, 0, -length,

                    0, -width / 2, -length,
                    0, -width / 2, 0,
                    0, width / 2, 0,
                    0, width / 2, -length
                ];

                const geo =
                    new T.BufferGeometry();

                geo.setAttribute(
                    "position",
                    new T.Float32BufferAttribute(
                        vertices, 3
                    )
                );

                geo.setAttribute(
                    "uv",
                    new T.Float32BufferAttribute(
                        [
                            0, 0,
                            1, 0,
                            1, 1,
                            0, 1,

                            0, 0,
                            1, 0,
                            1, 1,
                            0, 1
                        ],
                        2
                    )
                );

                geo.setIndex([
                    0, 1, 2,
                    0, 2, 3,

                    4, 5, 6,
                    4, 6, 7
                ]);

                geo.computeVertexNormals();

                return geo;
            }
        );
    }

    register(
        "aura",
        "au_speed",
        "잔상",
        function (P, ch, ctx) {
            const p = auraRoot(
                P, ctx,
                "au_speed"
            );

            const height =
                auraHeight(ctx);

            groundGlow(
                ctx,
                p,
                "#92DCE8",
                0.87,
                0.43
            );

            /*
             * 발밑에서 회전하는 끊어진 바람 고리.
             */

            const ring = ctx.group(
                p,
                0, 0.046, 0,
                "speed_ground_spin"
            );

            ring.userData.spinY =
                2.1;

            for (let j = 0; j < 3; j++) {
                const points = [];

                const radius =
                    0.62 + j * 0.08;

                for (let i = 0; i <= 12; i++) {
                    const a =
                        j * TAU / 3 +
                        i / 12 * PI * 0.44;

                    points.push([
                        Math.cos(a) * radius,
                        0,
                        Math.sin(a) * radius
                    ]);
                }

                tapered(
                    ctx,
                    ring,
                    fxMaterial(
                        ctx,
                        j === 1
                            ? "#FFFFFF"
                            : "#A8ECF4",
                        0.65
                    ),
                    points,
                    [
                        0.004,
                        0.018,
                        0.026,
                        0.010,
                        0.002
                    ],
                    12,
                    5
                );
            }

            for (let i = 0; i < 18; i++) {
                const s =
                    i % 2 === 0
                        ? -1
                        : 1;

                const x =
                    s *
                    (
                        0.46 +
                        rand(i, 22) * 0.53
                    );

                const y =
                    0.10 +
                    rand(i, 14) *
                        height * 0.82;

                const z =
                    -0.08 -
                    rand(i, 78) * 0.50;

                const length = [
                    0.32,
                    0.58,
                    0.91
                ][i % 3];

                const width = [
                    0.025,
                    0.041,
                    0.058
                ][i % 3];

                const mesh = particle(
                    ctx,
                    p,
                    speedGeometry(
                        ctx,
                        width,
                        length
                    ),
                    i % 3 === 0
                        ? "#FFFFFF"
                        : "#9DECF6",
                    [
                        x, y, z
                    ],
                    0.78,
                    {
                        flick:
                            rand(i, 34) *
                            TAU
                    },
                    {
                        map:
                            speedTexture(ctx)
                    }
                );

                mesh.rotation.y =
                    s * 0.12;

                mesh.rotation.x =
                    Math.sin(i * 1.4) *
                    0.08;
            }

            for (let i = 0; i < 6; i++) {
                const s =
                    i % 2 === 0
                        ? -1
                        : 1;

                particle(
                    ctx,
                    p,
                    sparkleGeometry(
                        ctx,
                        0.043
                    ),
                    "#D8FAFF",
                    [
                        s *
                            (
                                0.67 +
                                rand(i, 61) *
                                    0.20
                            ),

                        0.15 +
                            rand(i, 51) *
                                height * 0.70,

                        -0.40 -
                            rand(i, 1) * 0.68
                    ],
                    0.82,
                    {
                        zap:
                            i * 0.89
                    }
                );
            }
        }
    );

    /* ====================================================================
       11. INVENTORY / VALIDATION
       ==================================================================== */

    const EXPECTED = {
        wings: [
            "wg_none",
            "wg_fairy",
            "wg_butterfly",
            "wg_angel",
            "wg_devil",
            "wg_mech",
            "wg_gold"
        ],

        tail: [
            "tl_none",
            "tl_bunny",
            "tl_cat",
            "tl_fox",
            "tl_devil",
            "tl_dino",
            "tl_deer"
        ],

        aura: [
            "au_none",
            "au_love",
            "au_ice",
            "au_fire",
            "au_dark",
            "au_rainbow",
            "au_gold",
            "au_snow",
            "au_speed"
        ]
    };

    const missing = [];

    Object.keys(EXPECTED).forEach(slot => {
        EXPECTED[slot].forEach(id => {
            if (
                typeof REGISTRY[slot][id] !==
                "function"
            ) {
                missing.push(id);
            }
        });
    });

    if (missing.length) {
        throw new Error(
            "AV2 Part 8 missing items: " +
            missing.join(", ")
        );
    }

    AV2.fxInventory = function () {
        const result =
            Object.create(null);

        Object.keys(EXPECTED).forEach(slot => {
            result[slot] =
                EXPECTED[slot].map(id => ({
                    ...INFO[id],

                    implemented:
                        typeof REGISTRY[slot][id] ===
                        "function"
                }));
        });

        return result;
    };

    /* ====================================================================
       12. ANIMATION FLAG INSPECTION

       실제 장착 모델에 필요한 애니메이션 플래그가
       등록되어 있는지 검사하는 디버그 함수.
       ==================================================================== */

    const ANIMATION_FLAGS = [
        "flap",
        "wag",
        "hop",
        "spin",
        "spinY",
        "bob",
        "orbit",
        "flick",
        "rise",
        "fall",
        "opu",
        "zap"
    ];

    AV2.inspectAnimationFlags =
        function (character) {
            const root =
                character.g ||
                character;

            const result =
                Object.create(null);

            ANIMATION_FLAGS.forEach(key => {
                result[key] = 0;
            });

            root.traverse(node => {
                ANIMATION_FLAGS.forEach(key => {
                    if (
                        Object.prototype
                            .hasOwnProperty.call(
                                node.userData,
                                key
                            )
                    ) {
                        result[key]++;
                    }
                });
            });

            return result;
        };

    /* ====================================================================
       13. PART 8 STATISTICS
       ==================================================================== */

    AV2.inspectFX = function (character) {
        const root =
            character.g ||
            character;

        const result = {
            wings: {
                triangles: 0,
                meshes: 0,
                drawCalls: 0
            },

            tail: {
                triangles: 0,
                meshes: 0,
                drawCalls: 0
            },

            aura: {
                triangles: 0,
                meshes: 0,
                drawCalls: 0,
                particles: 0
            }
        };

        Object.keys(result).forEach(slot => {
            const prefix =
                "wear_" + slot + "_";

            const layers = [];

            root.traverse(node => {
                if (
                    node.name &&
                    node.name.indexOf(prefix) === 0
                ) {
                    layers.push(node);
                }
            });

            layers.forEach(node => {
                const stats =
                    AV2.inspect(node);

                result[slot].triangles +=
                    stats.triangles || 0;

                result[slot].meshes +=
                    stats.meshes || 0;

                result[slot].drawCalls +=
                    stats.estimatedDrawCalls ||
                    stats.drawCalls ||
                    0;

                if (slot === "aura") {
                    result[slot].particles +=
                        node.userData
                            .particleCount ||
                        0;
                }
            });
        });

        result.total = {
            triangles:
                result.wings.triangles +
                result.tail.triangles +
                result.aura.triangles,

            meshes:
                result.wings.meshes +
                result.tail.meshes +
                result.aura.meshes,

            drawCalls:
                result.wings.drawCalls +
                result.tail.drawCalls +
                result.aura.drawCalls
        };

        result.animation =
            AV2.inspectAnimationFlags(
                character
            );

        return result;
    };

    /* ====================================================================
       14. DYNAMIC MATERIAL DISPOSAL

       애니메이션 때문에 복제된 오라 재질만 해제합니다.

       캐시된 지오메트리 / 재질 / 텍스처는
       다른 캐릭터가 함께 사용하므로 해제하지 않습니다.

       캐릭터 제거 또는 재생성 시:
       AV2.disposeFX(P);
       scene.remove(P.g);
       ==================================================================== */

    AV2.disposeFX = function (character) {
        const root =
            character.g ||
            character;

        const disposed =
            new Set();

        root.traverse(node => {
            if (!node.material) {
                return;
            }

            const materials =
                Array.isArray(node.material)
                    ? node.material
                    : [node.material];

            materials.forEach(mat => {
                if (
                    mat &&
                    mat.userData &&
                    mat.userData.av2DynamicFX &&
                    !disposed.has(mat)
                ) {
                    mat.dispose();

                    disposed.add(mat);
                }
            });
        });

        return disposed.size;
    };

    /* ====================================================================
       15. TEST ALL 23 ITEMS

       콘솔:
       console.table(AV2.testFX());

       실제 AV2.build를 호출하여 생성 오류 및
       삼각형 수 / 애니메이션 플래그 / 파티클 수 확인.
       ==================================================================== */

    AV2.testFX = function (
        character = {},
        equipment = {},
        hooks = {}
    ) {
        const results = [];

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

                            ...character
                        },
                        {
                            hair: "hair_basic",
                            outfit: "out_tee",

                            wings: "wg_none",
                            tail: "tl_none",
                            aura: "au_none",

                            ...equipment,

                            [slot]: id
                        },
                        hooks
                    );

                    const stats =
                        AV2.inspectFX(P);

                    const total =
                        AV2.inspect(P);

                    let valid = true;
                    let message = "";

                    if (
                        slot === "wings" &&
                        id !== "wg_none" &&
                        stats.animation.flap < 2
                    ) {
                        valid = false;

                        message =
                            "Missing wing flap pivots";
                    }

                    if (
                        slot === "tail" &&
                        id !== "tl_none" &&
                        stats.animation.wag < 1
                    ) {
                        valid = false;

                        message =
                            "Missing tail wag pivot";
                    }

                    if (
                        stats.aura.particles > 30
                    ) {
                        valid = false;

                        message =
                            "Aura particle limit exceeded";
                    }

                    results.push({
                        slot,
                        id,

                        status:
                            valid
                                ? "OK"
                                : "ERROR",

                        triangles:
                            stats[slot].triangles,

                        meshes:
                            stats[slot].meshes,

                        drawCalls:
                            stats[slot].drawCalls,

                        particles:
                            slot === "aura"
                                ? stats.aura.particles
                                : 0,

                        flap:
                            stats.animation.flap,

                        wag:
                            stats.animation.wag,

                        rise:
                            stats.animation.rise,

                        fall:
                            stats.animation.fall,

                        flick:
                            stats.animation.flick,

                        totalTriangles:
                            total.triangles,

                        message
                    });
                } catch (error) {
                    results.push({
                        slot,
                        id,
                        status: "ERROR",

                        message:
                            error &&
                            error.message
                                ? error.message
                                : String(error)
                    });
                } finally {
                    if (P) {
                        AV2.disposeFX(P);
                    }
                }
            });
        });

        return results;
    };

    /* ====================================================================
       16. EQUIPMENT COMBINATION TEST
       ==================================================================== */

    AV2.testFXCombinations =
        function (
            character = {},
            hooks = {}
        ) {
            const combinations = [
                {
                    outfit: "out_tee",
                    hair: "hair_basic",
                    wings: "wg_fairy",
                    tail: "tl_cat",
                    aura: "au_love"
                },

                {
                    outfit: "out_cardigan",
                    hair: "hair_long",
                    band: "hb_flower",
                    wings: "wg_butterfly",
                    tail: "tl_bunny",
                    aura: "au_rainbow"
                },

                {
                    outfit: "out_lux",
                    hat: "hat_crown",
                    band: "hb_angel",
                    wings: "wg_angel",
                    tail: "tl_none",
                    aura: "au_gold"
                },

                {
                    outfit: "out_ninja",
                    band: "hb_devil",
                    wings: "wg_devil",
                    tail: "tl_devil",
                    aura: "au_dark"
                },

                {
                    outfit: "out_astro",
                    glasses: "gl_vr",
                    wings: "wg_mech",
                    tail: "tl_none",
                    aura: "au_speed"
                },

                {
                    outfit: "out_hero",
                    wings: "wg_gold",
                    tail: "tl_fox",
                    aura: "au_fire"
                },

                {
                    outfit: "out_santa",
                    hat: "hat_santa",
                    acc: "ac_sack",
                    wings: "wg_angel",
                    tail: "tl_deer",
                    aura: "au_snow"
                },

                {
                    outfit: "out_snowman",
                    wings: "wg_fairy",
                    tail: "tl_bunny",
                    aura: "au_ice"
                },

                {
                    outfit: "out_tee",
                    hat: "hat_dino",
                    wings: "wg_devil",
                    tail: "tl_dino",
                    aura: "au_fire"
                }
            ];

            return combinations.map(
                (eq, i) => {
                    let P = null;

                    try {
                        P = AV2.build(
                            {
                                g: "m",
                                ...character
                            },
                            eq,
                            hooks
                        );

                        const fx =
                            AV2.inspectFX(P);

                        const stats =
                            AV2.inspect(P);

                        return {
                            combination: i + 1,

                            status:
                                fx.aura.particles <= 30
                                    ? "OK"
                                    : "ERROR",

                            wings: eq.wings,
                            tail: eq.tail,
                            aura: eq.aura,

                            fxTriangles:
                                fx.total.triangles,

                            particles:
                                fx.aura.particles,

                            flap:
                                fx.animation.flap,

                            wag:
                                fx.animation.wag,

                            totalTriangles:
                                stats.triangles
                        };
                    } catch (error) {
                        return {
                            combination: i + 1,
                            status: "ERROR",

                            message:
                                error &&
                                error.message
                                    ? error.message
                                    : String(error)
                        };
                    } finally {
                        if (P) {
                            AV2.disposeFX(P);
                        }
                    }
                }
            );
        };

    /* ====================================================================
       17. FINAL REGISTRATION
       ==================================================================== */

    AV2.VERSION = "2.0-part8";

    console.info(
        "[AV2] Part 8 loaded.",
        {
            wings:
                EXPECTED.wings.length,

            tails:
                EXPECTED.tail.length,

            auras:
                EXPECTED.aura.length,

            total: 23,

            missing,

            threeRevision:
                T.REVISION
        }
    );

})();

/* ========================================================================

   PART 8 IMPLEMENTATION CHECKLIST

   날개 7종
   [x] wg_none
   [x] wg_fairy
   [x] wg_butterfly
   [x] wg_angel
   [x] wg_devil
   [x] wg_mech
   [x] wg_gold

   꼬리 7종
   [x] tl_none
   [x] tl_bunny
   [x] tl_cat
   [x] tl_fox
   [x] tl_devil
   [x] tl_dino
   [x] tl_deer

   오라 9종
   [x] au_none
   [x] au_love
   [x] au_ice
   [x] au_fire
   [x] au_dark
   [x] au_rainbow
   [x] au_gold
   [x] au_snow
   [x] au_speed

   ------------------------------------------------------------------------
   오라별 움직이는 파티클 개수
   ------------------------------------------------------------------------

   au_none       0
   au_love      22
   au_ice       20
   au_fire      26
   au_dark      26
   au_rainbow   14
   au_gold      26
   au_snow      28
   au_speed     24

   고정형 바닥 장식, 빛 기둥, 회전 고리는
   파티클 수에 포함하지 않습니다.

   ------------------------------------------------------------------------
   전체 사용 예시
   ------------------------------------------------------------------------

   const P = AV2.build(
       {
           g: "f",
           skin: "#F0C5A0",
           hair: "#483126",
           hair2: "#D57FAB",
           dye: "two",
           eye: "#648BC4",
           ht: 1,
           hs: 1
       },
       {
           hair: "hair_long",
           outfit: "out_cardigan",

           eyes: "eye_sparkle",
           mouth: "m_cat",
           nose: "n_round",
           shape: "sh_oval",
           face: "face_blush",
           expr: "ex_heart",

           hat: "hat_none",
           band: "hb_flower",
           glasses: "gl_round",
           pierce: "pc_drop",
           acc: "ac_pearl",

           wings: "wg_butterfly",
           tail: "tl_fox",
           aura: "au_love"
       },
       {
           gold: false
       }
   );

   scene.add(P.g);

   ------------------------------------------------------------------------
   개발자 콘솔 테스트
   ------------------------------------------------------------------------

   // 슬롯 등록 확인
   console.log(AV2.fxInventory());

   // 전체 23종 생성 검사
   console.table(AV2.testFX());

   // 오류 항목만 검사
   console.table(
       AV2.testFX().filter(
           row => row.status !== "OK"
       )
   );

   // 여성 캐릭터 및 긴 헤어 조합
   console.table(
       AV2.testFX(
           {
               g: "f",
               ht: 0.95,
               hs: 1.05
           },
           {
               hair: "hair_long",
               outfit: "out_cardigan"
           }
       )
   );

   // 특수 의상 동시 착용 검사
   console.table(
       AV2.testFXCombinations()
   );

   // Part 8 삼각형 수 및 파티클 개수 검사
   console.log(
       AV2.inspectFX(P)
   );

   // 애니메이션 플래그 확인
   console.log(
       AV2.inspectAnimationFlags(P)
   );

   ------------------------------------------------------------------------
   캐릭터 제거 시
   ------------------------------------------------------------------------

   AV2.disposeFX(P);
   scene.remove(P.g);

   공유 캐시의 지오메트리와 텍스처는 dispose하지 않습니다.
   기존 캐릭터 제거 함수에서 av2Cached:true인
   지오메트리 / 재질 / 텍스처를 함부로 해제하지 않도록 주의.

   ------------------------------------------------------------------------
   Part 9에서 재사용할 API
   ------------------------------------------------------------------------

   AV2.FX_UTIL.wingPair
   AV2.FX_UTIL.tailRoot
   AV2.FX_UTIL.taperedGeometry
   AV2.FX_UTIL.tapered
   AV2.FX_UTIL.makeShape
   AV2.FX_UTIL.wingSurface
   AV2.FX_UTIL.wingLine
   AV2.FX_UTIL.tailTexture

   AV2.FX_UTIL.fxMaterial
   AV2.FX_UTIL.particle
   AV2.FX_UTIL.particleGeometry
   AV2.FX_UTIL.auraHeight
   AV2.FX_UTIL.groundGlow
   AV2.FX_UTIL.fxRing
   AV2.FX_UTIL.heartGeometry
   AV2.FX_UTIL.flameTexture
   AV2.FX_UTIL.crossedPlaneGeometry
   AV2.FX_UTIL.sparkleGeometry

   P.wingL
   P.wingR
   P.wings
   P.tail
   P.aura

   ------------------------------------------------------------------------
   NEXT — PART 9 / 9 — FINAL
   ------------------------------------------------------------------------

   아티팩트 13종

   af_none
   af_note
   af_balloon
   af_coin
   af_book
   af_drone
   af_orb
   af_sword
   af_crown
   af_snow
   af_star
   af_club
   af_candle

   펫 13종

   pt_none
   pt_hamster
   pt_slime
   pt_cat
   pt_dog
   pt_bird
   pt_penguin
   pt_ghost
   pt_dragon
   pt_reindeer
   pt_parrot
   pt_bat
   pt_pumpkin

   총 26개 슬롯.

   아티팩트:
   - 머리 옆 공중 부유
   - bob / spinY / spin / flick
   - 드론 프로펠러 4개 개별 회전
   - 풍선의 손 연결 끈
   - 마법서 발광 페이지

   펫:
   - 작은 3D 장난감 피규어 스타일
   - 동물마다 다른 몸통 및 얼굴 실루엣
   - 눈 하이라이트와 볼터치
   - hop 애니메이션
   - 비행 펫의 flap 애니메이션
   - 캐릭터 루트 g에 부착

   ======================================================================== */