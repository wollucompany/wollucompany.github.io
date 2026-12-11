/* ========================================================================
   월루 컴퍼니 — AV2 CHARACTER ENGINE
   PART 7 / 9 — HEADBANDS / GLASSES / PIERCINGS / ACCESSORIES

   Three.js r128 전용
   외부 모델 / 이미지 / 라이브러리 사용 없음

   [구현 범위]

   HEADBANDS — 머리띠 및 핀 13종
   01. hb_none       없음
   02. hb_sprout     새싹 핀
   03. hb_bunny      토끼 머리띠
   04. hb_bear       곰돌이 귀
   05. hb_antenna    외계인 더듬이
   06. hb_devil      악마 뿔
   07. hb_flower     꽃 화관
   08. hb_angel      천사 링
   09. hb_rudolph    루돌프 뿔 머리띠
   10. hb_dokkaebi   도깨비 뿔
   11. hb_panda      판다 귀
   12. hb_frank      프랑켄 볼트
   13. hb_mistletoe  겨우살이 핀

   GLASSES — 안경 10종
   01. gl_none       없음
   02. gl_round      동그란 금테
   03. gl_square     사각 뿔테
   04. gl_half       반무테
   05. gl_heart      하트 선글라스
   06. gl_3d         3D 안경
   07. gl_ski        스키 고글
   08. gl_vr         VR 헤드셋
   09. gl_eyepatch   해적 안대
   10. gl_star       별 선글라스

   PIERCINGS — 피어싱 7종
   01. pc_none       없음
   02. pc_stud       큐빅 귀걸이
   03. pc_ring       금 링 귀걸이
   04. pc_drop       진주 드롭 귀걸이
   05. pc_multi      귀 피어싱 세트
   06. pc_nose       코 피어싱
   07. pc_lip        입술 피어싱

   ACCESSORIES — 몸 액세서리 10종
   01. ac_none       없음
   02. ac_badge      사원증 목걸이
   03. ac_bow        나비넥타이
   04. ac_scarf      빨간 목도리
   05. ac_pearl      진주 목걸이
   06. ac_bag        크로스백
   07. ac_necklace   금목걸이
   08. ac_medal      올림픽 금메달
   09. ac_sack       선물 자루
   10. ac_bell       방울 목걸이

   총 40개 슬롯.
   실제 장착 모델 36종 + 미착용 4종.

   [적용 방법]
   Part 1~6 코드 뒤에 그대로 이어 붙입니다.
   AV2.build 및 AV2.applyExtras 수정 불필요.

   [호환성]
   - Part 5의 ctx.facePoint / ctx.earAnchors 재사용
   - Part 6의 ctx.hatFit / ctx.hatAnchors / HAT_UTIL 재사용
   - 모자 위에 머리띠와 핀 동시 착용
   - 얼굴형별 안경 위치 조정
   - Raycaster로 헤어 / 모자 / 의상 표면을 검사하여 장식 배치
   - 마스크 / 미라 붕대 / 수염 아래 피어싱은 일부 숨김 처리
   - 기존 황금 캐릭터 모드 유지

   [애니메이션]
   hb_angel : spinY

   [최적화]
   지오메트리 / 재질 / 텍스처 캐시 재사용.
   반복 장식은 낮은 세그먼트 및 캔버스 텍스처 사용.
   CapsuleGeometry 및 Texture.userData 사용하지 않음.

   실제 게임에서의 통합 렌더링은 아직 검증하지 않았습니다.
   복잡한 의상과 모자 조합의 관통 여부는 추가 시각 검수가 필요합니다.
   기존 엔진의 삼각형 수에 따라 전체 4,000 triangles 목표는
   별도의 최적화가 필요할 수 있습니다.

   ======================================================================== */

(function () {
    "use strict";

    const T = window.THREE;
    const AV2 = window.AV2;

    if (
        !T ||
        !AV2 ||
        !AV2.SLOT ||
        !AV2.FACE ||
        !AV2.HAT_UTIL
    ) {
        throw new Error(
            "AV2 Part 7 requires Parts 1 through 6."
        );
    }

    const PI = Math.PI;
    const TAU = PI * 2;

    const BAND = AV2.SLOT.band =
        AV2.SLOT.band || Object.create(null);

    const GLASSES = AV2.SLOT.glasses =
        AV2.SLOT.glasses || Object.create(null);

    const PIERCE = AV2.SLOT.pierce =
        AV2.SLOT.pierce || Object.create(null);

    const ACC = AV2.SLOT.acc =
        AV2.SLOT.acc || Object.create(null);

    const U = AV2.HAT_UTIL;

    const A = AV2.ACCESSORY_UTIL =
        AV2.ACCESSORY_UTIL || Object.create(null);

    const INFO = AV2.ACCESSORY_INFO =
        AV2.ACCESSORY_INFO || Object.create(null);

    const GOLD = "#D9B35B";
    const SILVER = "#B9C5D0";
    const DARK = "#302D36";

    const METAL = {
        phong: true,
        shine: 85,
        specular: "#FFF1CC"
    };

    const SILVER_METAL = {
        phong: true,
        shine: 80,
        specular: "#F1F7FF"
    };

    const PEARL = {
        phong: true,
        shine: 65,
        specular: "#FFFFFF"
    };

    const REGISTRIES = {
        band: BAND,
        glasses: GLASSES,
        pierce: PIERCE,
        acc: ACC
    };

    const noop = function () {};

    /* ====================================================================
       01. COMMON UTILITIES
       ==================================================================== */

    function register(slot, id, name, fn) {
        REGISTRIES[slot][id] = fn;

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

    function smallBall(
        ctx, p, color,
        x, y, z,
        radius,
        options = {}
    ) {
        return ctx.sphere(
            p, color,
            x, y, z,
            radius,
            6, 4,
            options
        );
    }

    function groupFor(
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

    function visible(node) {
        let current = node;

        while (current) {
            if (!current.visible) {
                return false;
            }

            current = current.parent;
        }

        return true;
    }

    function meshList(roots) {
        const result = [];
        const seen = new Set();

        roots.filter(Boolean).forEach(root => {
            root.traverse(node => {
                if (
                    node.isMesh &&
                    node.geometry &&
                    visible(node) &&
                    !seen.has(node)
                ) {
                    seen.add(node);
                    result.push(node);
                }
            });
        });

        return result;
    }

    /*
     * 관절의 로컬 좌표에서 Raycaster 실행.
     *
     * 캐릭터 높이, 머리 크기, 회전이 달라도
     * 장식 좌표를 관절 로컬 공간으로 반환합니다.
     *
     * 매 프레임 실행하지 않고 build 시에만 사용합니다.
     */

    function castLocal(
        joint,
        meshes,
        origin,
        direction
    ) {
        if (!joint || !meshes.length) {
            return null;
        }

        joint.updateWorldMatrix(
            true,
            true
        );

        const a = joint.localToWorld(
            new T.Vector3(...origin)
        );

        const b = joint.localToWorld(
            new T.Vector3(
                origin[0] + direction[0],
                origin[1] + direction[1],
                origin[2] + direction[2]
            )
        );

        const dir = b.sub(a).normalize();

        const raycaster = new T.Raycaster(
            a,
            dir,
            0,
            Infinity
        );

        const hits =
            raycaster.intersectObjects(
                meshes,
                false
            );

        if (!hits.length) {
            return null;
        }

        const point = joint.worldToLocal(
            hits[0].point.clone()
        );

        return [
            point.x,
            point.y,
            point.z
        ];
    }

    function starPoints(
        outer,
        inner,
        count = 5,
        offset = PI / 2
    ) {
        const points = [];

        for (let i = 0; i < count * 2; i++) {
            const a =
                offset + PI * i / count;

            const r = i % 2 === 0
                ? outer
                : inner;

            points.push([
                Math.cos(a) * r,
                Math.sin(a) * r
            ]);
        }

        return points;
    }

    function heartPoints(
        width,
        height,
        count = 24
    ) {
        const result = [];

        for (let i = 0; i < count; i++) {
            const t = TAU * i / count;

            const x =
                16 * Math.pow(
                    Math.sin(t),
                    3
                );

            const y =
                13 * Math.cos(t) -
                5 * Math.cos(2 * t) -
                2 * Math.cos(3 * t) -
                Math.cos(4 * t);

            result.push([
                x / 32 * width,
                (y + 2) / 30 * height
            ]);
        }

        return result;
    }

    function pointShape(points, ShapeType) {
        const shape = new ShapeType();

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

        return shape;
    }

    /*
     * 별 / 하트 / 특수 안경 프레임용.
     * 실제 구멍이 있는 ExtrudeGeometry.
     */

    function outlineGeometry(
        ctx,
        points,
        innerScale,
        depth = 0.022
    ) {
        return ctx.geo(
            "av2:p7:outline:" +
            JSON.stringify([
                points,
                innerScale,
                depth
            ]),
            () => {
                const shape = pointShape(
                    points,
                    T.Shape
                );

                const hole = pointShape(
                    points.map(p => [
                        p[0] * innerScale,
                        p[1] * innerScale
                    ]).reverse(),
                    T.Path
                );

                shape.holes.push(hole);

                const geo =
                    new T.ExtrudeGeometry(
                        shape,
                        {
                            depth,
                            steps: 1,
                            bevelEnabled: false,
                            curveSegments: 2
                        }
                    );

                geo.translate(
                    0, 0, -depth / 2
                );

                return geo;
            }
        );
    }

    function flatShape(
        ctx,
        points
    ) {
        return ctx.geo(
            "av2:p7:flat-shape:" +
            JSON.stringify(points),
            () => new T.ShapeGeometry(
                pointShape(points, T.Shape)
            )
        );
    }

    A.starPoints = starPoints;
    A.heartPoints = heartPoints;
    A.outlineGeometry = outlineGeometry;
    A.castLocal = castLocal;

    /* ====================================================================
       02. HEADBAND FITTING

       모자가 없는 경우 피부와 헤어 표면에 부착.
       모자가 있는 경우 모자의 실제 외부 표면에 부착.

       긴 모자에서도 장식이 공중에 떠 있지 않도록
       각 장식의 x/z 위치에서 위쪽 표면을 검사합니다.
       ==================================================================== */

    function headSurfaceMeshes(P, ctx) {
        return meshList([
            ctx.headSkin,
            ctx.hairLayer,
            ctx.hatLayer
        ]);
    }

    function headFit(ctx) {
        return ctx.hatFit ||
            U.headFit(ctx);
    }

    function topSurface(
        P,
        ctx,
        x,
        z = 0,
        offset = 0.012
    ) {
        const fit = headFit(ctx);

        const hit = castLocal(
            P.head,
            headSurfaceMeshes(P, ctx),
            [x, 2.5 * fit.y, z],
            [0, -1, 0]
        );

        if (hit) {
            return [
                x,
                hit[1] + offset,
                z
            ];
        }

        const r = Math.sqrt(
            Math.max(
                0,
                0.55 * 0.55 -
                Math.pow(x / fit.x, 2) -
                Math.pow(z / fit.z, 2)
            )
        );

        return [
            x,
            r * fit.y + offset,
            z
        ];
    }

    function frontSurface(
        P,
        ctx,
        x,
        y,
        offset = 0.025
    ) {
        const hit = castLocal(
            P.head,
            headSurfaceMeshes(P, ctx),
            [x, y, 2.6],
            [0, 0, -1]
        );

        if (hit) {
            return [
                x,
                y,
                hit[2] + offset
            ];
        }

        if (ctx.facePoint) {
            return ctx.facePoint(
                x, y, offset
            );
        }

        return [
            x,
            y,
            0.48 + offset
        ];
    }

    /*
     * 머리띠의 기본 띠.
     *
     * 일반 헤어에는 정수리를 넘는 아치형 띠.
     * 모자가 있으면 모자 측면의 높이에 맞는 고리형 띠.
     */

    function headbandBase(
        P,
        ctx,
        parent,
        color = "#34303B",
        thickness = 0.024
    ) {
        const fit = headFit(ctx);

        if (!ctx.hatLayer) {
            const points = [];

            for (let i = 0; i <= 12; i++) {
                const a = PI * i / 12;

                const x =
                    Math.cos(a) *
                    0.565 * fit.x;

                const y =
                    0.035 +
                    Math.sin(a) *
                    Math.max(
                        0.59 * fit.y,
                        (ctx.hatTop || 0.60) +
                            0.015
                    );

                points.push([
                    x,
                    y,
                    0.018
                ]);
            }

            return ctx.tube(
                parent,
                color,
                points,
                thickness,
                16, 5
            );
        }

        const anchor =
            ctx.hatAnchors &&
            ctx.hatAnchors.band;

        const y = anchor
            ? anchor[1]
            : 0.46 * fit.y;

        const meshes =
            headSurfaceMeshes(P, ctx);

        const points = [];

        for (let i = 0; i <= 20; i++) {
            const a = TAU * i / 20;

            const sx = Math.sin(a);
            const sz = Math.cos(a);

            const hit = castLocal(
                P.head,
                meshes,
                [sx * 2.2, y, sz * 2.2],
                [-sx, 0, -sz]
            );

            if (hit) {
                points.push([
                    hit[0] + sx * 0.018,
                    y,
                    hit[2] + sz * 0.018
                ]);
            } else {
                points.push([
                    sx * 0.53 * fit.x,
                    y,
                    sz * 0.51 * fit.z
                ]);
            }
        }

        return ctx.tube(
            parent,
            color,
            points,
            thickness,
            22, 5
        );
    }

    function earMount(
        P,
        ctx,
        parent,
        side,
        spread = 0.35,
        z = 0.025
    ) {
        const fit = headFit(ctx);

        const pos = topSurface(
            P,
            ctx,
            side * spread * fit.x,
            z * fit.z,
            -0.016
        );

        return ctx.group(
            parent,
            pos[0],
            pos[1],
            pos[2]
        );
    }

    /*
     * 머리핀은 모자의 front 앵커를 우선 사용.
     */

    function pinMount(
        P,
        ctx,
        parent,
        side = -1
    ) {
        const fit = headFit(ctx);

        const a =
            ctx.hatAnchors &&
            ctx.hatAnchors.front;

        const y = ctx.hatLayer && a
            ? a[1]
            : 0.39 * fit.y;

        const x =
            side * 0.36 * fit.x;

        const pos = frontSurface(
            P,
            ctx,
            x,
            y,
            0.027
        );

        const g = ctx.group(
            parent,
            pos[0],
            pos[1],
            pos[2]
        );

        g.rotation.y = side * 0.35;
        g.rotation.z = -side * 0.17;

        return g;
    }

    A.topSurface = topSurface;
    A.frontSurface = frontSurface;
    A.headbandBase = headbandBase;

    /* ====================================================================
       03. HEADBANDS — 13 TYPES
       ==================================================================== */

    // 01. 머리띠 없음

    register(
        "band",
        "hb_none",
        "없음",
        noop
    );

    /* --------------------------------------------------------------------
       02. 새싹 핀
       둥근 잎 두 장, 잎맥, 줄기, 작은 핀.
       -------------------------------------------------------------------- */

    register(
        "band",
        "hb_sprout",
        "새싹 핀",
        function (P, ch, ctx) {
            const p = groupFor(
                ctx, "band", "head",
                "hb_sprout"
            );

            const pos = topSurface(
                P, ctx,
                0.045,
                0.065,
                0.005
            );

            const g = ctx.group(
                p, ...pos
            );

            ctx.roundBox(
                g,
                "#416E42",
                0, 0, 0,
                0.126,
                0.036,
                0.068,
                0.009
            );

            ctx.tube(
                g,
                "#549749",
                [
                    [0, 0.010, 0],
                    [0.006, 0.098, 0.006],
                    [-0.006, 0.195, 0.010]
                ],
                0.022,
                6, 5
            );

            [-1, 1].forEach(s => {
                const leaf = ell(
                    ctx,
                    g,
                    s < 0
                        ? "#72C45C"
                        : "#93D66A",
                    s * 0.112,
                    0.213 +
                        (s > 0 ? 0.035 : 0),
                    0.014,
                    0.145,
                    0.065,
                    0.038
                );

                leaf.rotation.z =
                    s * 0.48;

                ctx.tube(
                    g,
                    "#C0E997",
                    [
                        [0, 0.185, 0.032],
                        [s * 0.091, 0.225, 0.049],
                        [s * 0.204, 0.280, 0.030]
                    ],
                    0.006,
                    6, 4
                );
            });
        }
    );

    /* --------------------------------------------------------------------
       03. 토끼 머리띠
       길고 둥근 귀, 연분홍 안쪽,
       한쪽 귀가 살짝 휘어진 비대칭 실루엣.
       -------------------------------------------------------------------- */

    register(
        "band",
        "hb_bunny",
        "토끼 머리띠",
        function (P, ch, ctx) {
            const p = groupFor(
                ctx, "band", "head",
                "hb_bunny"
            );

            const white = "#F8F1E7";

            headbandBase(
                P, ctx, p,
                white, 0.030
            );

            [-1, 1].forEach(s => {
                const g = earMount(
                    P, ctx, p,
                    s, 0.245, 0.020
                );

                g.rotation.z =
                    -s * 0.13;

                ctx.loft(
                    g,
                    white,
                    [
                        [0.000, 0.080, 0.065],
                        [0.090, 0.125, 0.082],
                        [0.250, 0.141, 0.085],
                        [0.430, 0.117, 0.072, -0.018],
                        [0.555, 0.073, 0.046, -0.045],
                        [0.600, 0.008, 0.008, -0.055]
                    ],
                    0, 0, 0,
                    12
                );

                const inner = ell(
                    ctx,
                    g,
                    "#E6A8BA",
                    0,
                    0.299,
                    0.071,
                    0.080,
                    0.235,
                    0.020
                );

                inner.rotation.x =
                    -0.055;

                if (s > 0) {
                    g.rotation.x = 0.23;
                    g.rotation.z = -0.27;
                }
            });
        }
    );

    /* --------------------------------------------------------------------
       04. 곰돌이 귀
       둥근 갈색 귀, 부드러운 안쪽 패드.
       -------------------------------------------------------------------- */

    register(
        "band",
        "hb_bear",
        "곰돌이 귀",
        function (P, ch, ctx) {
            const p = groupFor(
                ctx, "band", "head",
                "hb_bear"
            );

            headbandBase(
                P, ctx, p,
                "#795442"
            );

            [-1, 1].forEach(s => {
                const g = earMount(
                    P, ctx, p,
                    s, 0.365, 0.015
                );

                g.rotation.z =
                    -s * 0.23;

                ell(
                    ctx,
                    g,
                    "#986A4E",
                    0, 0.105, 0,
                    0.161,
                    0.167,
                    0.086
                );

                ell(
                    ctx,
                    g,
                    "#CDA17C",
                    0, 0.105, 0.073,
                    0.102,
                    0.108,
                    0.021
                );

                ell(
                    ctx,
                    g,
                    "#DEB18A",
                    -0.018,
                    0.143,
                    0.092,
                    0.046,
                    0.036,
                    0.008
                );
            });
        }
    );

    /* --------------------------------------------------------------------
       05. 외계인 더듬이
       휘어진 스프링형 줄기, 민트색 발광 구.
       -------------------------------------------------------------------- */

    register(
        "band",
        "hb_antenna",
        "외계인 더듬이",
        function (P, ch, ctx) {
            const p = groupFor(
                ctx, "band", "head",
                "hb_antenna"
            );

            headbandBase(
                P, ctx, p,
                "#386E58"
            );

            [-1, 1].forEach(s => {
                const g = earMount(
                    P, ctx, p,
                    s, 0.265
                );

                ell(
                    ctx,
                    g,
                    "#437D59",
                    0, 0.025, 0,
                    0.074,
                    0.045,
                    0.070
                );

                ctx.tube(
                    g,
                    "#65A975",
                    [
                        [0, 0.025, 0],
                        [s * 0.027, 0.125, 0],
                        [s * 0.080, 0.235, -0.012],
                        [s * 0.105, 0.355, 0]
                    ],
                    0.019,
                    9, 5
                );

                ball(
                    ctx,
                    g,
                    "#A6FFD8",
                    s * 0.105,
                    0.375,
                    0,
                    0.075,
                    {
                        phong: true,
                        shine: 70,
                        emissive: "#4AF9AB",
                        emissiveIntensity: 0.70
                    }
                );

                const glow = ball(
                    ctx,
                    g,
                    "#8AFFCF",
                    s * 0.105,
                    0.375,
                    0,
                    0.102,
                    {
                        transparent: true,
                        opacity: 0.13,
                        depthWrite: false,
                        emissive: "#83FFCE",
                        emissiveIntensity: 0.65
                    }
                );

                glow.renderOrder = 7;
            });
        }
    );

    /* --------------------------------------------------------------------
       06. 악마 뿔
       붉고 광택 있는 곡선형 뿔.
       -------------------------------------------------------------------- */

    register(
        "band",
        "hb_devil",
        "악마 뿔",
        function (P, ch, ctx) {
            const p = groupFor(
                ctx, "band", "head",
                "hb_devil"
            );

            headbandBase(
                P, ctx, p,
                "#472832",
                0.022
            );

            [-1, 1].forEach(s => {
                const g = earMount(
                    P, ctx, p,
                    s, 0.335
                );

                ell(
                    ctx,
                    g,
                    "#782A3B",
                    0, 0.010, 0,
                    0.123,
                    0.049,
                    0.103
                );

                ctx.loft(
                    g,
                    "#C9364C",
                    [
                        [0.000, 0.109, 0.094],
                        [0.085, 0.101, 0.086, 0, s * 0.023],
                        [0.160, 0.077, 0.067, -0.015, s * 0.068],
                        [0.240, 0.050, 0.043, -0.035, s * 0.082],
                        [0.325, 0.023, 0.021, -0.070, s * 0.065],
                        [0.365, 0.002, 0.002, -0.082, s * 0.038]
                    ],
                    0, 0, 0,
                    10,
                    {
                        phong: true,
                        shine: 58,
                        specular: "#F68C98"
                    }
                );

                ctx.tube(
                    g,
                    "#E85C68",
                    [
                        [-s * 0.041, 0.048, 0.080],
                        [s * 0.012, 0.129, 0.069],
                        [s * 0.046, 0.207, 0.022]
                    ],
                    0.007,
                    5, 4
                );
            });
        }
    );

    /* --------------------------------------------------------------------
       07. 꽃 화관
       작은 꽃잎과 중심 수술, 초록 잎사귀.
       반복 꽃을 하나의 공통 함수로 제작.
       -------------------------------------------------------------------- */

    function flower(
        ctx,
        parent,
        color,
        size = 1
    ) {
        const g = ctx.group(
            parent
        );

        g.scale.setScalar(size);

        for (let i = 0; i < 5; i++) {
            const a = TAU * i / 5;

            const petal = ctx.ell(
                g,
                color,
                Math.cos(a) * 0.058,
                Math.sin(a) * 0.058,
                0.005,
                0.060,
                0.038,
                0.021,
                7, 4
            );

            petal.rotation.z = a;
        }

        ball(
            ctx,
            g,
            "#E6B34C",
            0, 0, 0.029,
            0.037
        );

        smallBall(
            ctx,
            g,
            "#FFE6A2",
            -0.011,
            0.012,
            0.058,
            0.010
        );

        return g;
    }

    register(
        "band",
        "hb_flower",
        "꽃 화관",
        function (P, ch, ctx) {
            const p = groupFor(
                ctx, "band", "head",
                "hb_flower"
            );

            const fit = headFit(ctx);

            const anchor =
                ctx.hatAnchors &&
                ctx.hatAnchors.band;

            const y = ctx.hatLayer && anchor
                ? anchor[1]
                : 0.34 * fit.y;

            const meshes =
                headSurfaceMeshes(P, ctx);

            const colors = [
                "#F3B4C6",
                "#FFF0D7",
                "#D1B5EA",
                "#F4CA83",
                "#EFA1B4"
            ];

            const ringPoints = [];

            for (let i = 0; i <= 18; i++) {
                const a = TAU * i / 18;

                const sx = Math.sin(a);
                const sz = Math.cos(a);

                const hit = castLocal(
                    P.head,
                    meshes,
                    [sx * 2.4, y, sz * 2.4],
                    [-sx, 0, -sz]
                );

                const point = hit || [
                    sx * 0.49 * fit.x,
                    y,
                    sz * 0.49 * fit.z
                ];

                ringPoints.push([
                    point[0] + sx * 0.026,
                    point[1],
                    point[2] + sz * 0.026
                ]);
            }

            ctx.tube(
                p,
                "#4F7844",
                ringPoints,
                0.027,
                24, 5
            );

            for (let i = 0; i < 9; i++) {
                const a = TAU * i / 9;
                const pos = ringPoints[i * 2];

                const g = ctx.group(
                    p,
                    pos[0],
                    pos[1] +
                        Math.sin(i * 1.8) *
                        0.023,
                    pos[2]
                );

                g.rotation.y = a;

                [-1, 1].forEach(s => {
                    const leaf = ctx.ell(
                        g,
                        "#79A85B",
                        s * 0.084,
                        -0.035,
                        0.006,
                        0.088,
                        0.032,
                        0.013,
                        7, 4
                    );

                    leaf.rotation.z =
                        s * 0.43;
                });

                flower(
                    ctx,
                    g,
                    colors[i % colors.length],
                    i % 3 === 0
                        ? 1.02
                        : 0.82
                );
            }
        }
    );

    /* --------------------------------------------------------------------
       08. 천사 링
       모자와 헤어의 최상단보다 높은 곳에 배치.
       spinY 애니메이션 지원.
       -------------------------------------------------------------------- */

    register(
        "band",
        "hb_angel",
        "천사 링",
        function (P, ch, ctx) {
            const p = groupFor(
                ctx, "band", "head",
                "hb_angel"
            );

            const fit = headFit(ctx);

            const hairBounds =
                ctx.hairLayer &&
                ctx.hairLayer.visible
                    ? U.localBounds(
                        ctx.hairLayer
                    )
                    : null;

            const hairTop =
                hairBounds &&
                !hairBounds.isEmpty()
                    ? hairBounds.max.y
                    : 0.55 * fit.y;

            const y = Math.max(
                ctx.hatTop || 0.60,
                hairTop,
                0.60 * fit.y
            ) + 0.18;

            const ringGroup = ctx.group(
                p,
                0, y, 0,
                "angel_ring_spin"
            );

            ringGroup.userData.spinY =
                0.70;

            const radius = 0.355;

            U.horizontalTorus(
                ctx,
                ringGroup,
                "#FFE7A2",
                0, 0, 0,
                radius,
                0.035,
                1,
                32,
                {
                    phong: true,
                    shine: 85,
                    emissive: "#FFD06A",
                    emissiveIntensity: 0.70
                }
            );

            const glowMaterial = ctx.mat(
                "#FFEAA5",
                {
                    transparent: true,
                    opacity: 0.18,
                    depthWrite: false,
                    emissive: "#FFDA85",
                    emissiveIntensity: 0.8
                }
            );

            U.horizontalTorus(
                ctx,
                ringGroup,
                glowMaterial,
                0, 0, 0,
                radius,
                0.065,
                1,
                24
            ).renderOrder = 7;

            /*
             * 회전이 눈에 보이도록 작은 비대칭 별 장식.
             */

            for (let i = 0; i < 3; i++) {
                const a =
                    i * TAU / 3 +
                    0.25;

                const star = ctx.patch(
                    ringGroup,
                    "#FFF8D9",
                    starPoints(
                        i === 0
                            ? 0.066
                            : 0.043,
                        0.018,
                        4
                    ),
                    Math.cos(a) *
                        radius,
                    0.035,
                    Math.sin(a) *
                        radius,
                    0.009,
                    {
                        emissive: "#FFDE8B",
                        emissiveIntensity: 0.70,
                        side: T.DoubleSide
                    }
                );

                star.rotation.y =
                    -a + PI / 2;
            }
        }
    );

    /* --------------------------------------------------------------------
       09. 루돌프 뿔 머리띠
       갈색 가지형 뿔과 작은 사슴 귀.
       -------------------------------------------------------------------- */

    register(
        "band",
        "hb_rudolph",
        "루돌프 뿔 머리띠",
        function (P, ch, ctx) {
            const p = groupFor(
                ctx, "band", "head",
                "hb_rudolph"
            );

            headbandBase(
                P, ctx, p,
                "#805A43"
            );

            [-1, 1].forEach(s => {
                const g = earMount(
                    P, ctx, p,
                    s, 0.275
                );

                const brown = "#8C6548";

                const a = [0, 0.012, 0];

                const b = [
                    s * 0.055,
                    0.205,
                    -0.023
                ];

                const c = [
                    s * 0.118,
                    0.355,
                    -0.042
                ];

                const d = [
                    s * 0.094,
                    0.510,
                    -0.058
                ];

                U.coneBetween(
                    ctx, g, brown,
                    a, b,
                    0.063, 0.049,
                    8
                );

                U.coneBetween(
                    ctx, g, brown,
                    b, c,
                    0.049, 0.032,
                    8
                );

                U.coneBetween(
                    ctx, g, "#A37A55",
                    c, d,
                    0.035, 0.013,
                    7
                );

                U.coneBetween(
                    ctx, g, brown,
                    b,
                    [
                        -s * 0.120,
                        0.355,
                        0.018
                    ],
                    0.041,
                    0.010,
                    7
                );

                U.coneBetween(
                    ctx, g, "#A47B56",
                    c,
                    [
                        s * 0.286,
                        0.435,
                        -0.015
                    ],
                    0.032,
                    0.010,
                    7
                );

                ball(
                    ctx, g, brown,
                    ...b,
                    0.048
                );

                ball(
                    ctx, g, brown,
                    ...c,
                    0.034
                );

                const ear = ctx.group(
                    g,
                    s * 0.132,
                    0.047,
                    0.005
                );

                ear.rotation.z =
                    -s * 0.85;

                ell(
                    ctx,
                    ear,
                    "#9D7150",
                    0, 0.058, 0,
                    0.089,
                    0.147,
                    0.047
                );

                ell(
                    ctx,
                    ear,
                    "#D6A58B",
                    0, 0.073, 0.039,
                    0.050,
                    0.090,
                    0.014
                );
            });
        }
    );

    /* --------------------------------------------------------------------
       10. 도깨비 뿔
       짧고 굵은 상아색 뿔, 금색 고리.
       -------------------------------------------------------------------- */

    register(
        "band",
        "hb_dokkaebi",
        "도깨비 뿔",
        function (P, ch, ctx) {
            const p = groupFor(
                ctx, "band", "head",
                "hb_dokkaebi"
            );

            headbandBase(
                P, ctx, p,
                "#604D50"
            );

            [-1, 1].forEach(s => {
                const g = earMount(
                    P, ctx, p,
                    s, 0.255,
                    0.170
                );

                g.rotation.z =
                    -s * 0.22;

                ctx.loft(
                    g,
                    "#F1D6A4",
                    [
                        [0.000, 0.120, 0.107],
                        [0.064, 0.128, 0.112],
                        [0.152, 0.101, 0.091],
                        [0.235, 0.064, 0.060, -0.020],
                        [0.294, 0.024, 0.022, -0.035],
                        [0.315, 0.002, 0.002, -0.040]
                    ],
                    0, 0, 0,
                    10
                );

                U.horizontalTorus(
                    ctx,
                    g,
                    "#CDA347",
                    0, 0.055, 0,
                    0.123,
                    0.016,
                    0.89,
                    16,
                    METAL
                );

                U.horizontalTorus(
                    ctx,
                    g,
                    "#C5A577",
                    0, 0.142, 0,
                    0.101,
                    0.008,
                    0.91,
                    14
                );
            });
        }
    );

    /* --------------------------------------------------------------------
       11. 판다 귀
       검은색 둥근 귀와 내부 회색 패드.
       -------------------------------------------------------------------- */

    register(
        "band",
        "hb_panda",
        "판다 귀",
        function (P, ch, ctx) {
            const p = groupFor(
                ctx, "band", "head",
                "hb_panda"
            );

            headbandBase(
                P, ctx, p,
                "#292B31",
                0.032
            );

            [-1, 1].forEach(s => {
                const g = earMount(
                    P, ctx, p,
                    s, 0.365
                );

                g.rotation.z =
                    -s * 0.20;

                ell(
                    ctx,
                    g,
                    "#292B31",
                    0, 0.105, 0,
                    0.171,
                    0.168,
                    0.090
                );

                ell(
                    ctx,
                    g,
                    "#50515A",
                    0, 0.101, 0.075,
                    0.103,
                    0.105,
                    0.023
                );

                ell(
                    ctx,
                    g,
                    "#686974",
                    -0.025,
                    0.140,
                    0.093,
                    0.043,
                    0.031,
                    0.008
                );
            });
        }
    );

    /* --------------------------------------------------------------------
       12. 프랑켄 볼트
       목 양옆의 육각 금속 볼트와 와셔.

       목 위치에 맞추어 head 대신 chest 관절에 부착.
       -------------------------------------------------------------------- */

    register(
        "band",
        "hb_frank",
        "프랑켄 볼트",
        function (P, ch, ctx) {
            const p = groupFor(
                ctx, "band", "chest",
                "hb_frank"
            );

            [-1, 1].forEach(s => {
                const g = ctx.group(
                    p,
                    s * 0.180,
                    0.650,
                    0.020
                );

                g.rotation.z =
                    -s * PI / 2;

                ctx.cyl(
                    g,
                    "#687580",
                    0, -0.020, 0,
                    0.066,
                    0.066,
                    0.045,
                    10,
                    SILVER_METAL
                );

                ctx.cyl(
                    g,
                    SILVER,
                    0, 0.057, 0,
                    0.038,
                    0.038,
                    0.125,
                    8,
                    SILVER_METAL
                );

                ctx.cyl(
                    g,
                    "#A6B4C1",
                    0, 0.133, 0,
                    0.067,
                    0.067,
                    0.065,
                    6,
                    SILVER_METAL
                );

                ctx.box(
                    g,
                    "#56616F",
                    0, 0.168, 0,
                    0.079,
                    0.006,
                    0.014
                );

                for (let i = 0; i < 3; i++) {
                    U.horizontalTorus(
                        ctx,
                        g,
                        "#697784",
                        0,
                        0.016 + i * 0.027,
                        0,
                        0.039,
                        0.005,
                        1,
                        10
                    );
                }
            });
        }
    );

    /* --------------------------------------------------------------------
       13. 겨우살이 핀
       초록 잎 세 장, 붉은 열매, 금색 핀.
       -------------------------------------------------------------------- */

    register(
        "band",
        "hb_mistletoe",
        "겨우살이 핀",
        function (P, ch, ctx) {
            const p = groupFor(
                ctx, "band", "head",
                "hb_mistletoe"
            );

            const g = pinMount(
                P, ctx, p, -1
            );

            ctx.roundBox(
                g,
                "#C5A257",
                0, 0, -0.012,
                0.240,
                0.032,
                0.028,
                0.006,
                METAL
            );

            const leaf = [
                [0.000, 0.000],
                [0.053, 0.040],
                [0.046, 0.085],
                [0.098, 0.113],
                [0.071, 0.159],
                [0.078, 0.220],
                [0.017, 0.186],
                [-0.025, 0.193],
                [-0.020, 0.140],
                [-0.052, 0.110],
                [-0.031, 0.063]
            ];

            [-0.94, -0.20, 0.76].forEach(
                (angle, i) => {
                    const l = ctx.group(
                        g,
                        0, 0, 0.017
                    );

                    l.rotation.z = angle;

                    ctx.patch(
                        l,
                        i === 1
                            ? "#42864B"
                            : "#286C42",
                        leaf,
                        0, 0, 0,
                        0.015
                    );

                    ctx.tube(
                        l,
                        "#83B66A",
                        [
                            [0, 0.020, 0.018],
                            [0.022, 0.094, 0.019],
                            [0.058, 0.185, 0.018]
                        ],
                        0.005,
                        5, 4
                    );
                }
            );

            [
                [-0.050, -0.016],
                [0.020, -0.031],
                [0.055, 0.034]
            ].forEach(pos => {
                ball(
                    ctx,
                    g,
                    "#CE3C4D",
                    pos[0],
                    pos[1],
                    0.053,
                    0.043,
                    {
                        shine: 58,
                        specular: "#FFD3C7"
                    }
                );
            });
        }
    );

    /* ====================================================================
       04. GLASSES FITTING

       얼굴형별 안경 중심과 귀 위치를 계산.
       안경 프레임을 평면 그림이 아닌 입체 모델로 제작.

       Part 5는 별도 gl_*가 등록되어 있으면
       face_glasses / face_sun / face_mono를 중복 생성하지 않습니다.
       ==================================================================== */

    function eyeCenters(ctx) {
        const fit =
            ctx.headScale ||
            headFit(ctx);

        const left = ctx.facePoint(
            -0.172, 0.008, 0.035
        );

        const right = ctx.facePoint(
            0.172, 0.008, 0.035
        );

        const z = Math.max(
            ctx.facePoint(
                0, 0.018, 0.047
            )[2],
            ctx.facePoint(
                -0.095, 0.008, 0.036
            )[2],
            ctx.facePoint(
                0.095, 0.008, 0.036
            )[2]
        );

        return {
            L: [left[0], left[1], z],
            R: [right[0], right[1], z],
            z,
            fit
        };
    }

    function frameOptions(color) {
        return {
            phong: true,
            shine: 55,
            specular: "#C5C2BD"
        };
    }

    function lensMaterial(
        ctx,
        color,
        opacity = 0.20
    ) {
        return ctx.mat(
            color,
            {
                phong: true,
                shine: 95,
                specular: "#EAF8FF",
                transparent: opacity < 1,
                opacity,
                depthWrite: opacity >= 1,
                side: T.DoubleSide
            }
        );
    }

    function earAnchor(ctx, s) {
        const a =
            ctx.earAnchors &&
            ctx.earAnchors[
                s < 0 ? "L" : "R"
            ];

        if (a) {
            return a;
        }

        const fit = headFit(ctx);

        return {
            x: s * 0.56 * fit.x,
            y: -0.140 * fit.y,
            z: 0.095 * fit.z
        };
    }

    function glassesTemples(
        ctx,
        parent,
        centers,
        color,
        halfWidth = 0.135,
        thickness = 0.013,
        offsetY = 0.038
    ) {
        [-1, 1].forEach(s => {
            const a =
                s < 0
                    ? centers.L
                    : centers.R;

            const e = earAnchor(ctx, s);

            const x = a[0] +
                s * halfWidth;

            ctx.tube(
                parent,
                color,
                [
                    [
                        x,
                        a[1] + offsetY,
                        a[2] - 0.005
                    ],
                    [
                        s * 0.445 *
                            centers.fit.x,
                        a[1] + offsetY,
                        0.350 *
                            centers.fit.z
                    ],
                    [
                        e.x,
                        e.y + 0.135,
                        e.z - 0.036
                    ],
                    [
                        e.x,
                        e.y + 0.058,
                        e.z - 0.085
                    ]
                ],
                thickness,
                8, 5
            );
        });
    }

    function glassesBridge(
        ctx,
        parent,
        centers,
        color,
        halfWidth = 0.135,
        radius = 0.013
    ) {
        ctx.tube(
            parent,
            color,
            [
                [
                    centers.L[0] + halfWidth,
                    centers.L[1] + 0.015,
                    centers.z
                ],
                [
                    0,
                    0.049 *
                        centers.fit.y,
                    centers.z + 0.013
                ],
                [
                    centers.R[0] - halfWidth,
                    centers.R[1] + 0.015,
                    centers.z
                ]
            ],
            radius,
            6, 5
        );
    }

    function lensReflection(
        ctx,
        parent,
        x,
        y,
        z,
        size = 1,
        opacity = 0.36
    ) {
        const m = ctx.patch(
            parent,
            "#FFFFFF",
            [
                [-0.064, 0.051],
                [-0.025, 0.071],
                [0.059, -0.028],
                [0.031, -0.055]
            ],
            x, y, z,
            0,
            {
                transparent: true,
                opacity,
                depthWrite: false,
                side: T.DoubleSide
            }
        );

        m.scale.setScalar(size);
        m.renderOrder = 6;

        return m;
    }

    function twoLensGroups(
        ctx,
        parent,
        centers,
        callback
    ) {
        [-1, 1].forEach(s => {
            const a =
                s < 0
                    ? centers.L
                    : centers.R;

            const g = ctx.group(
                parent,
                a[0],
                a[1],
                a[2]
            );

            g.rotation.y =
                s * 0.085;

            g.scale.x = centers.fit.x;
            g.scale.y = centers.fit.y;

            callback(g, s);
        });
    }

    A.eyeCenters = eyeCenters;
    A.glassesTemples = glassesTemples;
    A.glassesBridge = glassesBridge;

    /* ====================================================================
       05. GLASSES — 10 TYPES
       ==================================================================== */

    // 01. 안경 없음

    register(
        "glasses",
        "gl_none",
        "없음",
        noop
    );

    /* --------------------------------------------------------------------
       02. 동그란 금테
       얇은 금속 프레임, 투명 렌즈, 코받침.
       -------------------------------------------------------------------- */

    register(
        "glasses",
        "gl_round",
        "동그란 금테",
        function (P, ch, ctx) {
            const p = groupFor(
                ctx, "glasses", "head",
                "gl_round"
            );

            const c = eyeCenters(ctx);

            twoLensGroups(
                ctx, p, c,
                function (g, s) {
                    ctx.torus(
                        g,
                        GOLD,
                        0, 0, 0,
                        0.135,
                        0.010,
                        5, 24,
                        METAL
                    );

                    const lens = ctx.mesh(
                        g,
                        ctx.geo(
                            "av2:p7:round-lens",
                            () => new T.CircleGeometry(
                                0.128,
                                24
                            )
                        ),
                        lensMaterial(
                            ctx,
                            "#D7EAF1",
                            0.13
                        ),
                        0, 0, 0.003
                    );

                    lens.renderOrder = 5;

                    lensReflection(
                        ctx, g,
                        -0.035,
                        0.022,
                        0.006,
                        0.62,
                        0.31
                    );

                    ell(
                        ctx,
                        g,
                        "#E6D2B8",
                        -s * 0.117,
                        -0.033,
                        -0.019,
                        0.017,
                        0.028,
                        0.012
                    );

                    smallBall(
                        ctx, g, GOLD,
                        s * 0.136,
                        0.036,
                        0,
                        0.012,
                        METAL
                    );
                }
            );

            glassesBridge(
                ctx, p, c,
                GOLD,
                0.131 * c.fit.x,
                0.010
            );

            glassesTemples(
                ctx, p, c,
                GOLD,
                0.135 * c.fit.x,
                0.010
            );
        }
    );

    /* --------------------------------------------------------------------
       03. 사각 뿔테
       두꺼운 블랙 프레임, 각진 둥근 모서리.
       -------------------------------------------------------------------- */

    register(
        "glasses",
        "gl_square",
        "사각 뿔테",
        function (P, ch, ctx) {
            const p = groupFor(
                ctx, "glasses", "head",
                "gl_square"
            );

            const c = eyeCenters(ctx);
            const black = "#302B33";

            twoLensGroups(
                ctx, p, c,
                function (g, s) {
                    ctx.mesh(
                        g,
                        AV2.FACE.frameGeometry(
                            ctx,
                            0.286,
                            0.230,
                            0.043,
                            0.022,
                            0.031
                        ),
                        black,
                        0, 0, 0,
                        frameOptions(black)
                    );

                    const lens = ctx.mesh(
                        g,
                        AV2.FACE.lensGeometry(
                            ctx,
                            0.248,
                            0.192,
                            0.030
                        ),
                        lensMaterial(
                            ctx,
                            "#DAEAF5",
                            0.10
                        ),
                        0, 0, 0.006
                    );

                    lens.renderOrder = 5;

                    ctx.box(
                        g,
                        "#B8B5B3",
                        s * 0.126,
                        0.078,
                        0.018,
                        0.026,
                        0.010,
                        0.006
                    );
                }
            );

            glassesBridge(
                ctx, p, c,
                black,
                0.137 * c.fit.x,
                0.019
            );

            glassesTemples(
                ctx, p, c,
                black,
                0.143 * c.fit.x,
                0.017,
                0.065
            );
        }
    );

    /* --------------------------------------------------------------------
       04. 반무테
       윗부분만 굵은 프레임, 아래는 얇은 금속선.
       -------------------------------------------------------------------- */

    register(
        "glasses",
        "gl_half",
        "반무테",
        function (P, ch, ctx) {
            const p = groupFor(
                ctx, "glasses", "head",
                "gl_half"
            );

            const c = eyeCenters(ctx);

            twoLensGroups(
                ctx, p, c,
                function (g, s) {
                    const lens = ctx.mesh(
                        g,
                        AV2.FACE.lensGeometry(
                            ctx,
                            0.282,
                            0.208,
                            0.047
                        ),
                        lensMaterial(
                            ctx,
                            "#DDECF6",
                            0.16
                        ),
                        0, 0, 0
                    );

                    lens.renderOrder = 5;

                    ctx.tube(
                        g,
                        "#343D4A",
                        [
                            [-0.144, 0.015, 0],
                            [-0.134, 0.081, 0],
                            [-0.097, 0.108, 0],
                            [0, 0.114, 0],
                            [0.097, 0.108, 0],
                            [0.134, 0.081, 0],
                            [0.144, 0.015, 0]
                        ],
                        0.017,
                        12, 5
                    );

                    ctx.tube(
                        g,
                        SILVER,
                        [
                            [-0.144, 0.015, 0],
                            [-0.130, -0.074, 0],
                            [-0.082, -0.100, 0],
                            [0.082, -0.100, 0],
                            [0.130, -0.074, 0],
                            [0.144, 0.015, 0]
                        ],
                        0.006,
                        12, 4,
                        SILVER_METAL
                    );

                    smallBall(
                        ctx, g, SILVER,
                        s * 0.143,
                        0.037,
                        0.013,
                        0.012,
                        SILVER_METAL
                    );
                }
            );

            glassesBridge(
                ctx, p, c,
                SILVER,
                0.140 * c.fit.x,
                0.010
            );

            glassesTemples(
                ctx, p, c,
                "#343D4A",
                0.140 * c.fit.x,
                0.012,
                0.069
            );
        }
    );

    /* --------------------------------------------------------------------
       05. 하트 선글라스
       실제 하트 모양의 프레임과 핑크 렌즈.
       -------------------------------------------------------------------- */

    register(
        "glasses",
        "gl_heart",
        "하트 선글라스",
        function (P, ch, ctx) {
            const p = groupFor(
                ctx, "glasses", "head",
                "gl_heart"
            );

            const c = eyeCenters(ctx);

            const points =
                heartPoints(0.310, 0.286);

            twoLensGroups(
                ctx, p, c,
                function (g, s) {
                    ctx.mesh(
                        g,
                        outlineGeometry(
                            ctx,
                            points,
                            0.84,
                            0.028
                        ),
                        "#F28CAA",
                        0, 0, 0,
                        {
                            shine: 65,
                            specular: "#FFE0E9"
                        }
                    );

                    ctx.mesh(
                        g,
                        flatShape(
                            ctx,
                            points.map(v => [
                                v[0] * 0.87,
                                v[1] * 0.87
                            ])
                        ),
                        lensMaterial(
                            ctx,
                            "#973B6E",
                            1
                        ),
                        0, 0, 0.004
                    );

                    lensReflection(
                        ctx, g,
                        -0.026,
                        0.018,
                        0.008,
                        0.82,
                        0.40
                    );

                    smallBall(
                        ctx, g, "#FFE0E8",
                        s * 0.136,
                        0.064,
                        0.016,
                        0.010
                    );
                }
            );

            glassesBridge(
                ctx, p, c,
                "#F28CAA",
                0.141 * c.fit.x,
                0.017
            );

            glassesTemples(
                ctx, p, c,
                "#DA668C",
                0.145 * c.fit.x,
                0.015,
                0.058
            );
        }
    );

    /* --------------------------------------------------------------------
       06. 3D 안경
       아이보리 프레임, 빨강 / 파랑 렌즈.
       -------------------------------------------------------------------- */

    register(
        "glasses",
        "gl_3d",
        "3D 안경",
        function (P, ch, ctx) {
            const p = groupFor(
                ctx, "glasses", "head",
                "gl_3d"
            );

            const c = eyeCenters(ctx);

            twoLensGroups(
                ctx, p, c,
                function (g, s) {
                    const color =
                        s < 0
                            ? "#F04454"
                            : "#429AE8";

                    ctx.mesh(
                        g,
                        AV2.FACE.frameGeometry(
                            ctx,
                            0.290,
                            0.230,
                            0.022,
                            0.025,
                            0.027
                        ),
                        "#F5F1E7",
                        0, 0, 0
                    );

                    const lens = ctx.mesh(
                        g,
                        AV2.FACE.lensGeometry(
                            ctx,
                            0.248,
                            0.187,
                            0.010
                        ),
                        lensMaterial(
                            ctx,
                            color,
                            0.78
                        ),
                        0, 0, 0.005
                    );

                    lens.renderOrder = 5;

                    lensReflection(
                        ctx, g,
                        -0.035,
                        0.022,
                        0.010,
                        0.70,
                        0.45
                    );
                }
            );

            ctx.roundBox(
                p,
                "#F5F1E7",
                0,
                0.047,
                c.z,
                0.107 *
                    c.fit.x,
                0.050,
                0.027,
                0.008
            );

            glassesTemples(
                ctx, p, c,
                "#E9E7DE",
                0.143 * c.fit.x,
                0.018,
                0.068
            );
        }
    );

    /* --------------------------------------------------------------------
       07. 스키 고글

       넓은 곡면 미러 렌즈.
       단일 곡면 지오메트리와 반사 텍스처.
       후면 탄성 밴드.
       -------------------------------------------------------------------- */

    function goggleGeometry(ctx) {
        return ctx.geo(
            "av2:p7:goggle-surface",
            () => {
                const positions = [];
                const uv = [];
                const index = [];

                const cols = 18;
                const rows = 8;

                for (let j = 0; j <= rows; j++) {
                    const v = j / rows;

                    for (
                        let i = 0;
                        i <= cols;
                        i++
                    ) {
                        const u = i / cols;

                        const a =
                            (u - 0.5) * 1.40;

                        const x =
                            Math.sin(a) *
                            0.63;

                        const z =
                            Math.cos(a) *
                            0.63 -
                            0.63;

                        const taper =
                            Math.sqrt(
                                Math.max(
                                    0.20,
                                    1 -
                                    Math.pow(
                                        (u - 0.5) * 1.72,
                                        4
                                    )
                                )
                            );

                        const notch =
                            Math.exp(
                                -Math.pow(
                                    (u - 0.5) / 0.13,
                                    2
                                )
                            ) * 0.055;

                        const y =
                            (v - 0.5) *
                            0.345 *
                            taper +
                            notch *
                            (1 - v);

                        positions.push(
                            x, y, z
                        );

                        uv.push(u, v);
                    }
                }

                for (let j = 0; j < rows; j++) {
                    for (
                        let i = 0;
                        i < cols;
                        i++
                    ) {
                        const a =
                            j * (cols + 1) +
                            i;

                        const b = a + 1;
                        const c = a + cols + 1;
                        const d = c + 1;

                        index.push(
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
                        positions, 3
                    )
                );

                geo.setAttribute(
                    "uv",
                    new T.Float32BufferAttribute(
                        uv, 2
                    )
                );

                geo.setIndex(index);
                geo.computeVertexNormals();
                geo.computeBoundingSphere();

                return geo;
            }
        );
    }

    function skiLensTexture(ctx) {
        return ctx.tex(
            "av2:p7:ski-lens",
            (g, w, h) => {
                const gradient =
                    g.createLinearGradient(
                        0, 0, w, h
                    );

                gradient.addColorStop(
                    0,
                    "#A7E8EC"
                );

                gradient.addColorStop(
                    0.28,
                    "#4E99B8"
                );

                gradient.addColorStop(
                    0.48,
                    "#6B74C2"
                );

                gradient.addColorStop(
                    0.73,
                    "#A66BB7"
                );

                gradient.addColorStop(
                    1,
                    "#394F85"
                );

                g.fillStyle = gradient;
                g.fillRect(0, 0, w, h);

                g.fillStyle =
                    "rgba(255,255,255,0.32)";

                g.beginPath();
                g.moveTo(w * 0.08, 0);
                g.lineTo(w * 0.30, 0);
                g.lineTo(w * 0.58, h);
                g.lineTo(w * 0.37, h);
                g.closePath();
                g.fill();

                g.fillStyle =
                    "rgba(255,255,255,0.12)";

                g.beginPath();
                g.moveTo(w * 0.36, 0);
                g.lineTo(w * 0.42, 0);
                g.lineTo(w * 0.70, h);
                g.lineTo(w * 0.64, h);
                g.closePath();
                g.fill();

                const shadow =
                    g.createLinearGradient(
                        0, 0, 0, h
                    );

                shadow.addColorStop(
                    0,
                    "rgba(255,255,255,0.20)"
                );

                shadow.addColorStop(
                    1,
                    "rgba(0,0,0,0.30)"
                );

                g.fillStyle = shadow;
                g.fillRect(0, 0, w, h);
            },
            256,
            128
        );
    }

    /*
     * 뒤통수를 감싸는 고글 / VR 밴드.
     */

    function rearStrap(
        ctx,
        parent,
        color,
        y,
        radiusX,
        radiusZ,
        width = 0.105
    ) {
        const geo = ctx.geo(
            "av2:p7:rear-strap:" +
            JSON.stringify([
                radiusX,
                radiusZ,
                width
            ]),
            () => {
                const positions = [];
                const uv = [];
                const indices = [];

                const n = 24;

                for (let i = 0; i <= n; i++) {
                    const a =
                        PI / 2 +
                        PI * i / n;

                    const x =
                        Math.sin(a) *
                        radiusX;

                    const z =
                        Math.cos(a) *
                        radiusZ;

                    positions.push(
                        x, -width / 2, z,
                        x, width / 2, z
                    );

                    uv.push(
                        i / n, 0,
                        i / n, 1
                    );
                }

                for (let i = 0; i < n; i++) {
                    const a = i * 2;

                    indices.push(
                        a, a + 1, a + 2,
                        a + 1, a + 3, a + 2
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

                return geo;
            }
        );

        return ctx.mesh(
            parent,
            geo,
            color,
            0, y, 0,
            {
                side: T.DoubleSide
            }
        );
    }

    register(
        "glasses",
        "gl_ski",
        "스키 고글",
        function (P, ch, ctx) {
            const p = groupFor(
                ctx, "glasses", "head",
                "gl_ski"
            );

            const c = eyeCenters(ctx);

            const group = ctx.group(
                p,
                0,
                0.015,
                c.z + 0.051
            );

            group.scale.set(
                c.fit.x,
                c.fit.y,
                c.fit.z
            );

            const backing = ctx.mesh(
                group,
                goggleGeometry(ctx),
                "#303A49",
                0, 0, -0.019,
                {
                    side: T.DoubleSide
                }
            );

            backing.scale.set(
                1.09,
                1.18,
                1
            );

            ctx.mesh(
                group,
                goggleGeometry(ctx),
                ctx.mat(
                    "#FFFFFF",
                    {
                        map: skiLensTexture(ctx),
                        phong: true,
                        shine: 95,
                        specular: "#D5F4FF",
                        side: T.DoubleSide
                    }
                ),
                0, 0, 0.006
            );

            rearStrap(
                ctx,
                p,
                "#384557",
                0.015,
                0.591 * c.fit.x,
                0.595 * c.fit.z,
                0.125
            );

            [-1, 1].forEach(s => {
                const e = earAnchor(
                    ctx, s
                );

                ctx.tube(
                    p,
                    "#303A49",
                    [
                        [
                            s * 0.432 * c.fit.x,
                            0.015,
                            c.z - 0.109
                        ],
                        [
                            s * 0.537 * c.fit.x,
                            0.015,
                            0.305 * c.fit.z
                        ],
                        [
                            s * 0.591 * c.fit.x,
                            0.015,
                            0.015
                        ]
                    ],
                    0.053,
                    7, 5
                );

                const buckle =
                    ctx.group(
                        p,
                        s * Math.max(
                            Math.abs(e.x),
                            0.596 * c.fit.x
                        ),
                        0.015,
                        0.010
                    );

                buckle.rotation.y =
                    s * PI / 2;

                ctx.roundBox(
                    buckle,
                    "#748395",
                    0, 0, 0,
                    0.126,
                    0.151,
                    0.030,
                    0.010
                );

                ctx.box(
                    buckle,
                    "#313B4A",
                    0, 0, 0.018,
                    0.079,
                    0.102,
                    0.008
                );
            });
        }
    );

    /* --------------------------------------------------------------------
       08. VR 헤드셋
       둥근 흰색 본체, 검은 바이저,
       카메라 센서, 측면 조절 장치, 상단 스트랩.
       -------------------------------------------------------------------- */

    register(
        "glasses",
        "gl_vr",
        "VR 헤드셋",
        function (P, ch, ctx) {
            const p = groupFor(
                ctx, "glasses", "head",
                "gl_vr"
            );

            const c = eyeCenters(ctx);

            const g = ctx.group(
                p,
                0,
                0.012,
                c.z + 0.075
            );

            g.scale.set(
                c.fit.x,
                c.fit.y,
                c.fit.z
            );

            ctx.roundBox(
                g,
                "#3C414C",
                0, 0, -0.060,
                0.790,
                0.356,
                0.160,
                0.055
            );

            ctx.roundBox(
                g,
                "#E7ECF0",
                0, 0, 0.018,
                0.850,
                0.390,
                0.238,
                0.067,
                {
                    shine: 42
                }
            );

            ctx.roundBox(
                g,
                "#242B39",
                0, 0, 0.137,
                0.718,
                0.271,
                0.031,
                0.038,
                {
                    shine: 90,
                    specular: "#91B9CE"
                }
            );

            [-1, 1].forEach(s => {
                ell(
                    ctx,
                    g,
                    "#414E60",
                    s * 0.279,
                    0.056,
                    0.160,
                    0.052,
                    0.052,
                    0.013
                );

                ell(
                    ctx,
                    g,
                    "#121D29",
                    s * 0.279,
                    0.056,
                    0.172,
                    0.030,
                    0.030,
                    0.009,
                    {
                        shine: 95
                    }
                );

                smallBall(
                    ctx,
                    g,
                    "#90BCCD",
                    s * 0.279 - 0.008,
                    0.066,
                    0.182,
                    0.008
                );
            });

            ctx.roundBox(
                g,
                "#65E9D2",
                0,
                0.084,
                0.160,
                0.105,
                0.012,
                0.008,
                0.003,
                {
                    emissive: "#45BCAA",
                    emissiveIntensity: 0.85
                }
            );

            for (let i = -2; i <= 2; i++) {
                ctx.box(
                    g,
                    "#929DA7",
                    i * 0.067,
                    0.199,
                    0.027,
                    0.031,
                    0.006,
                    0.055
                );
            }

            rearStrap(
                ctx,
                p,
                "#555C69",
                0.012,
                0.600 * c.fit.x,
                0.599 * c.fit.z,
                0.139
            );

            [-1, 1].forEach(s => {
                ctx.tube(
                    p,
                    "#D0D7DD",
                    [
                        [
                            s * 0.411 * c.fit.x,
                            0.015,
                            c.z + 0.035
                        ],
                        [
                            s * 0.552 * c.fit.x,
                            0.015,
                            0.330 * c.fit.z
                        ],
                        [
                            s * 0.599 * c.fit.x,
                            0.015,
                            0
                        ]
                    ],
                    0.060,
                    8, 6
                );
            });

            /*
             * 상단 스트랩은 모자 미착용 상태에서만 생성.
             * 큰 모자를 가로질러 관통하지 않도록 처리.
             */

            if (!ctx.hatLayer) {
                ctx.tube(
                    p,
                    "#535B67",
                    [
                        [0, 0.165, c.z + 0.050],
                        [0, 0.435, 0.444 * c.fit.z],
                        [
                            0,
                            Math.max(
                                0.640 * c.fit.y,
                                (ctx.hatTop || 0.60) +
                                    0.025
                            ),
                            0
                        ],
                        [0, 0.420, -0.455 * c.fit.z],
                        [0, 0.012, -0.599 * c.fit.z]
                    ],
                    0.043,
                    12, 5
                );
            }

            ctx.roundBox(
                p,
                "#B7C0CA",
                0,
                0.015,
                -0.612 * c.fit.z,
                0.240,
                0.145,
                0.045,
                0.018
            );
        }
    );

    /* --------------------------------------------------------------------
       09. 해적 안대
       가죽 안대, 봉제 테두리, 뒤통수 끈.
       반대편 눈은 노출.
       -------------------------------------------------------------------- */

    register(
        "glasses",
        "gl_eyepatch",
        "해적 안대",
        function (P, ch, ctx) {
            const p = groupFor(
                ctx, "glasses", "head",
                "gl_eyepatch"
            );

            const c = eyeCenters(ctx);

            const a = c.L;

            const patch = ctx.group(
                p,
                a[0],
                a[1],
                a[2] - 0.012
            );

            patch.rotation.z = 0.12;
            patch.rotation.y = -0.13;

            ell(
                ctx,
                patch,
                "#23252D",
                0, 0, 0,
                0.151,
                0.132,
                0.045
            );

            ell(
                ctx,
                patch,
                "#363039",
                0, 0, 0.024,
                0.130,
                0.112,
                0.026
            );

            U.frontTorus(
                ctx,
                patch,
                "#6B5351",
                0, 0, 0.030,
                0.137,
                0.118,
                0.008,
                24
            );

            /*
             * 가죽 패치 테두리의 작은 바느질 자국.
             */

            for (let i = 0; i < 10; i++) {
                const t = TAU * i / 10;

                ctx.link(
                    patch,
                    "#8D7470",
                    [
                        Math.cos(t) * 0.123,
                        Math.sin(t) * 0.103,
                        0.042
                    ],
                    [
                        Math.cos(t + 0.10) *
                            0.134,
                        Math.sin(t + 0.10) *
                            0.115,
                        0.040
                    ],
                    0.0035,
                    4
                );
            }

            U.decal(
                ctx,
                patch,
                "eyepatch-skull",
                (g, w, h) => {
                    g.clearRect(0, 0, w, h);

                    g.fillStyle =
                        "#B6ADA6";

                    g.beginPath();
                    g.ellipse(
                        64, 49,
                        35, 33,
                        0, 0, TAU
                    );
                    g.fill();

                    g.fillRect(
                        46, 63,
                        36, 23
                    );

                    g.fillStyle =
                        "#332D35";

                    [-1, 1].forEach(s => {
                        g.beginPath();
                        g.ellipse(
                            64 + s * 13,
                            49,
                            9, 11,
                            0, 0, TAU
                        );
                        g.fill();
                    });

                    g.beginPath();
                    g.moveTo(64, 61);
                    g.lineTo(59, 70);
                    g.lineTo(69, 70);
                    g.closePath();
                    g.fill();
                },
                0,
                0,
                0.053,
                0.110,
                0.110
            );

            const fit = c.fit;

            ctx.tube(
                p,
                "#382C34",
                [
                    [
                        a[0] - 0.137,
                        a[1] + 0.026,
                        a[2] - 0.020
                    ],
                    [
                        -0.480 * fit.x,
                        0.135,
                        0.333 * fit.z
                    ],
                    [
                        -0.560 * fit.x,
                        0.165,
                        -0.035
                    ],
                    [
                        0,
                        0.160,
                        -0.565 * fit.z
                    ],
                    [
                        0.550 * fit.x,
                        0.202,
                        0
                    ],
                    [
                        0.380 * fit.x,
                        0.268,
                        0.355 * fit.z
                    ],
                    [
                        0.140 * fit.x,
                        0.269,
                        0.490 * fit.z
                    ],
                    [
                        a[0] + 0.085,
                        a[1] + 0.103,
                        a[2]
                    ]
                ],
                0.016,
                22, 5
            );
        }
    );

    /* --------------------------------------------------------------------
       10. 별 선글라스
       다섯 꼭짓점의 입체 골드 프레임,
       보라빛 렌즈.
       -------------------------------------------------------------------- */

    register(
        "glasses",
        "gl_star",
        "별 선글라스",
        function (P, ch, ctx) {
            const p = groupFor(
                ctx, "glasses", "head",
                "gl_star"
            );

            const c = eyeCenters(ctx);

            const points =
                starPoints(
                    0.177,
                    0.105,
                    5
                );

            twoLensGroups(
                ctx, p, c,
                function (g, s) {
                    ctx.mesh(
                        g,
                        outlineGeometry(
                            ctx,
                            points,
                            0.79,
                            0.029
                        ),
                        "#F1C65B",
                        0, 0, 0,
                        METAL
                    );

                    ctx.mesh(
                        g,
                        flatShape(
                            ctx,
                            points.map(v => [
                                v[0] * 0.82,
                                v[1] * 0.82
                            ])
                        ),
                        lensMaterial(
                            ctx,
                            "#60518A",
                            1
                        ),
                        0, 0, 0.004
                    );

                    lensReflection(
                        ctx, g,
                        -0.018,
                        0.014,
                        0.008,
                        0.76,
                        0.40
                    );

                    ctx.patch(
                        g,
                        "#FFF4CB",
                        starPoints(
                            0.027,
                            0.008,
                            4
                        ),
                        -0.035,
                        0.048,
                        0.010,
                        0,
                        {
                            side: T.DoubleSide
                        }
                    );
                }
            );

            glassesBridge(
                ctx, p, c,
                "#E6BB57",
                0.151 * c.fit.x,
                0.015
            );

            glassesTemples(
                ctx, p, c,
                "#D5A649",
                0.153 * c.fit.x,
                0.014,
                0.042
            );
        }
    );

    /* ====================================================================
       06. PIERCING UTILITIES

       Part 5의 귀 위치를 그대로 사용.
       큰 귀 / 작은 귀 / 엘프 귀에서도 위치 보정.

       귀걸이는 원래 크기보다 살짝 과장하여
       작은 캐릭터에서도 종류를 구분할 수 있게 제작.
       ==================================================================== */

    function piercingMount(
        P,
        ctx,
        parent,
        side,
        offset = [0, 0, 0]
    ) {
        const e = earAnchor(
            ctx, side
        );

        const g = ctx.group(
            parent,
            e.x + offset[0],
            e.y + offset[1],
            e.z + offset[2]
        );

        g.rotation.y =
            side * 0.30;

        return g;
    }

    function studGem(
        ctx,
        parent,
        size = 0.040,
        color = "#D6F0FF"
    ) {
        ctx.ell(
            parent,
            SILVER,
            0, 0, 0,
            size * 1.12,
            size * 1.12,
            size * 0.31,
            8, 5,
            SILVER_METAL
        );

        U.gem(
            ctx,
            parent,
            color,
            0,
            0,
            size * 0.27,
            size,
            1
        );

        for (let i = 0; i < 4; i++) {
            const a =
                PI / 4 +
                i * PI / 2;

            smallBall(
                ctx,
                parent,
                SILVER,
                Math.cos(a) *
                    size * 0.76,
                Math.sin(a) *
                    size * 0.76,
                size * 0.49,
                size * 0.17,
                SILVER_METAL
            );
        }
    }

    function faceCovered(ctx) {
        return (
            ctx.eq.face === "face_mask" ||
            ctx.eq.face === "face_mummy" ||
            ctx.eq.hat === "hat_knight"
        );
    }

    /* ====================================================================
       07. PIERCINGS — 7 TYPES
       ==================================================================== */

    // 01. 없음

    register(
        "pierce",
        "pc_none",
        "없음",
        noop
    );

    /* --------------------------------------------------------------------
       02. 큐빅 귀걸이
       작은 은색 받침과 다이아몬드 형태.
       -------------------------------------------------------------------- */

    register(
        "pierce",
        "pc_stud",
        "큐빅 귀걸이",
        function (P, ch, ctx) {
            const p = groupFor(
                ctx, "pierce", "head",
                "pc_stud"
            );

            [-1, 1].forEach(s => {
                const g = piercingMount(
                    P, ctx, p, s,
                    [s * 0.009, 0.012, 0.008]
                );

                studGem(
                    ctx,
                    g,
                    0.042
                );
            });
        }
    );

    /* --------------------------------------------------------------------
       03. 금 링 귀걸이
       실제 구멍이 있는 타원형 링.
       -------------------------------------------------------------------- */

    register(
        "pierce",
        "pc_ring",
        "금 링 귀걸이",
        function (P, ch, ctx) {
            const p = groupFor(
                ctx, "pierce", "head",
                "pc_ring"
            );

            [-1, 1].forEach(s => {
                const g = piercingMount(
                    P, ctx, p, s,
                    [s * 0.012, 0, 0.010]
                );

                smallBall(
                    ctx,
                    g,
                    GOLD,
                    0, 0, 0,
                    0.021,
                    METAL
                );

                const ring = ctx.torus(
                    g,
                    "#E3BE61",
                    0,
                    -0.069,
                    0.002,
                    0.058,
                    0.011,
                    5, 18,
                    METAL
                );

                ring.scale.y = 1.34;
                ring.rotation.y =
                    s * 0.20;
            });
        }
    );

    /* --------------------------------------------------------------------
       04. 진주 드롭 귀걸이
       금속 스터드, 연결 링, 진주 방울.
       -------------------------------------------------------------------- */

    register(
        "pierce",
        "pc_drop",
        "진주 드롭 귀걸이",
        function (P, ch, ctx) {
            const p = groupFor(
                ctx, "pierce", "head",
                "pc_drop"
            );

            [-1, 1].forEach(s => {
                const g = piercingMount(
                    P, ctx, p, s
                );

                ball(
                    ctx,
                    g,
                    GOLD,
                    0, 0, 0.012,
                    0.028,
                    METAL
                );

                ctx.torus(
                    g,
                    GOLD,
                    0,
                    -0.038,
                    0.012,
                    0.020,
                    0.006,
                    4, 10,
                    METAL
                );

                ctx.link(
                    g,
                    GOLD,
                    [0, -0.052, 0.012],
                    [0, -0.091, 0.012],
                    0.008,
                    5,
                    METAL
                );

                ell(
                    ctx,
                    g,
                    "#FFF2E3",
                    0,
                    -0.127,
                    0.012,
                    0.046,
                    0.058,
                    0.043,
                    PEARL
                );

                smallBall(
                    ctx,
                    g,
                    "#FFFFFF",
                    -0.014,
                    -0.105,
                    0.047,
                    0.010,
                    PEARL
                );
            });
        }
    );

    /* --------------------------------------------------------------------
       05. 귀 피어싱 세트
       왼쪽에 링과 큐빅,
       오른쪽에 다중 스터드와 이어커프.
       -------------------------------------------------------------------- */

    register(
        "pierce",
        "pc_multi",
        "귀 피어싱 세트",
        function (P, ch, ctx) {
            const p = groupFor(
                ctx, "pierce", "head",
                "pc_multi"
            );

            const left = piercingMount(
                P, ctx, p, -1
            );

            const right = piercingMount(
                P, ctx, p, 1
            );

            studGem(
                ctx,
                left,
                0.034,
                "#B4D5F5"
            );

            ctx.torus(
                left,
                SILVER,
                -0.017,
                0.075,
                0,
                0.039,
                0.009,
                5, 14,
                SILVER_METAL
            ).rotation.y = -0.55;

            ctx.torus(
                left,
                "#A9ADB7",
                0,
                -0.054,
                0.014,
                0.048,
                0.009,
                5, 14,
                SILVER_METAL
            ).scale.y = 1.25;

            [
                [0, 0, 0.030],
                [0.010, 0.065, 0.022],
                [0.015, 0.115, 0.019]
            ].forEach((v, i) => {
                const g = ctx.group(
                    right,
                    v[0],
                    v[1],
                    0.006
                );

                studGem(
                    ctx,
                    g,
                    v[2],
                    i === 0
                        ? "#DFCBFF"
                        : "#E4E9EF"
                );
            });

            const e = earAnchor(
                ctx, 1
            );

            const t = e.tip || [
                e.x,
                e.y + 0.18,
                e.z
            ];

            const cuff = ctx.torus(
                p,
                SILVER,
                t[0] - 0.015,
                t[1] - 0.035,
                t[2] + 0.010,
                0.039,
                0.012,
                5, 14,
                SILVER_METAL
            );

            cuff.rotation.y =
                PI / 2;

            cuff.rotation.z = 0.20;
        }
    );

    /* --------------------------------------------------------------------
       06. 코 피어싱
       코 옆의 은색 링과 작은 볼.
       루돌프 / 돼지 코일 경우 크기와 위치를 보정.
       -------------------------------------------------------------------- */

    register(
        "pierce",
        "pc_nose",
        "코 피어싱",
        function (P, ch, ctx) {
            if (faceCovered(ctx)) {
                return;
            }

            const p = groupFor(
                ctx, "pierce", "head",
                "pc_nose"
            );

            let x = 0.033;
            let y = -0.094;
            let depth = 0.041;

            switch (ctx.eq.nose) {
                case "n_round":
                    x = 0.045;
                    depth = 0.054;
                    break;

                case "n_red":
                    x = 0.058;
                    depth = 0.075;
                    break;

                case "n_pig":
                    x = 0.074;
                    depth = 0.087;
                    break;

                case "n_none":
                case "n_dot":
                    x = 0.027;
                    depth = 0.014;
                    break;
            }

            if (
                ctx.eq.face === "face_clown"
            ) {
                x = 0.062;
                depth = 0.086;
            }

            const pos = ctx.facePoint(
                x, y, depth
            );

            const g = ctx.group(
                p, ...pos
            );

            const ring = ctx.torus(
                g,
                SILVER,
                0,
                -0.022,
                0,
                0.024,
                0.0065,
                5, 14,
                SILVER_METAL
            );

            ring.rotation.y = 0.52;

            smallBall(
                ctx,
                g,
                "#E0E8F0",
                0.013,
                -0.043,
                -0.004,
                0.009,
                SILVER_METAL
            );
        }
    );

    /* --------------------------------------------------------------------
       07. 입술 피어싱
       입술 아래의 금속 링과 작은 반대편 스터드.
       -------------------------------------------------------------------- */

    register(
        "pierce",
        "pc_lip",
        "입술 피어싱",
        function (P, ch, ctx) {
            if (
                faceCovered(ctx) ||
                ctx.eq.face === "face_beard"
            ) {
                return;
            }

            const p = groupFor(
                ctx, "pierce", "head",
                "pc_lip"
            );

            const a = ctx.facePoint(
                0.045,
                -0.198,
                0.022
            );

            const ring = ctx.torus(
                p,
                SILVER,
                a[0],
                a[1],
                a[2],
                0.026,
                0.0065,
                5, 14,
                SILVER_METAL
            );

            ring.scale.y = 1.17;
            ring.rotation.y = 0.20;

            const b = ctx.facePoint(
                -0.047,
                -0.210,
                0.011
            );

            ball(
                ctx,
                p,
                "#D3DDE8",
                b[0],
                b[1],
                b[2],
                0.015,
                SILVER_METAL
            );
        }
    );

    /* ====================================================================
       08. BODY ACCESSORY FITTING

       chest 로컬 좌표:
       - 어깨 y = 0.53
       - 목 부근 y = 0.60 ~ 0.70
       - 허리 y = 0.00 ~ 0.12
       - 얼굴 방향 +Z

       기본 몸통과 outfit/chest 메쉬에서
       표면 깊이를 샘플링합니다.

       일반 셔츠 / 후드 / 코트 / 갑옷 등의
       두께 차이에 대응하도록 장식 z를 조정합니다.
       ==================================================================== */

    function bodyMeshes(P, ctx) {
        const roots = [];

        P.chest.children.forEach(node => {
            if (
                node.isMesh ||
                node.name === "wear_outfit_chest"
            ) {
                roots.push(node);
            }
        });

        if (
            ctx.layers &&
            ctx.layers.outfit &&
            ctx.layers.outfit.chest
        ) {
            roots.push(
                ctx.layers.outfit.chest
            );
        }

        return meshList(roots);
    }

    function bodySurface(
        P,
        ctx,
        x,
        y,
        offset = 0.020,
        side = 1
    ) {
        if (!ctx.p7BodyMeshes) {
            ctx.p7BodyMeshes =
                bodyMeshes(P, ctx);
        }

        const hit = castLocal(
            P.chest,
            ctx.p7BodyMeshes,
            [x, y, side * 2.0],
            [0, 0, -side]
        );

        if (hit) {
            return [
                x,
                y,
                hit[2] +
                    side * offset
            ];
        }

        const depth =
            y >= 0.57
                ? 0.125
                : 0.204;

        return [
            x,
            y,
            side * (
                depth + offset
            )
        ];
    }

    function chestAnchor(
        P,
        ctx,
        x = 0,
        y = 0.30,
        depth = 0.035
    ) {
        return bodySurface(
            P, ctx,
            x, y,
            depth, 1
        );
    }

    function necklacePoints(
        P,
        ctx,
        drop = 0.30,
        width = 0.155,
        offset = 0.022
    ) {
        const points = [];

        const top = 0.635;
        const low = top - drop;

        /*
         * 왼쪽 목 뒤에서 앞가슴,
         * 오른쪽 목 뒤로 이어지는 U자형 목걸이.
         */

        for (let i = 0; i <= 16; i++) {
            const t = i / 16;

            const a = PI * t;

            const x =
                -Math.cos(a) *
                width;

            const y =
                top -
                Math.sin(a) *
                (top - low);

            if (
                i === 0 ||
                i === 16
            ) {
                points.push([
                    x * 0.72,
                    top,
                    -0.110
                ]);
            } else {
                const p = chestAnchor(
                    P,
                    ctx,
                    x,
                    y,
                    offset
                );

                /*
                 * 목 뒤부터 앞쪽으로 자연스럽게 감기도록 보정.
                 */

                if (
                    i === 1 ||
                    i === 15
                ) {
                    p[2] *= 0.28;
                }

                points.push(p);
            }
        }

        return points;
    }

    function rearNeck(
        ctx,
        parent,
        color,
        radius = 0.125,
        y = 0.635,
        thickness = 0.010
    ) {
        const points = [];

        for (let i = 0; i <= 8; i++) {
            const a =
                PI * i / 8;

            points.push([
                Math.cos(a) * radius,
                y,
                -Math.sin(a) * 0.120
            ]);
        }

        return ctx.tube(
            parent,
            color,
            points,
            thickness,
            9, 5
        );
    }

    /*
     * 납작한 리본 / 가방끈.
     * 표면을 따라가는 실제 폭을 가진 스트립.
     */

    function ribbonGeometry(
        ctx,
        points,
        width
    ) {
        return ctx.geo(
            "av2:p7:ribbon:" +
            JSON.stringify([
                points,
                width
            ]),
            () => {
                const positions = [];
                const uv = [];
                const index = [];

                points.forEach((p, i) => {
                    const before =
                        points[
                            Math.max(0, i - 1)
                        ];

                    const after =
                        points[
                            Math.min(
                                points.length - 1,
                                i + 1
                            )
                        ];

                    const dx =
                        after[0] -
                        before[0];

                    const dy =
                        after[1] -
                        before[1];

                    const length =
                        Math.hypot(dx, dy) ||
                        1;

                    const nx =
                        -dy / length *
                        width / 2;

                    const ny =
                        dx / length *
                        width / 2;

                    positions.push(
                        p[0] - nx,
                        p[1] - ny,
                        p[2],

                        p[0] + nx,
                        p[1] + ny,
                        p[2]
                    );

                    const v =
                        i /
                        (points.length - 1);

                    uv.push(
                        0, v,
                        1, v
                    );
                });

                for (
                    let i = 0;
                    i < points.length - 1;
                    i++
                ) {
                    const a = i * 2;

                    index.push(
                        a, a + 2, a + 1,
                        a + 1, a + 2, a + 3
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

                geo.setIndex(index);
                geo.computeVertexNormals();

                return geo;
            }
        );
    }

    function ribbon(
        ctx,
        parent,
        color,
        points,
        width = 0.050,
        options = {}
    ) {
        return ctx.mesh(
            parent,
            ribbonGeometry(
                ctx,
                points,
                width
            ),
            color,
            0, 0, 0,
            {
                side: T.DoubleSide,
                ...options
            }
        );
    }

    function fittedStrap(
        P,
        ctx,
        coordinates,
        offset = 0.028,
        side = 1
    ) {
        return coordinates.map(p =>
            bodySurface(
                P, ctx,
                p[0], p[1],
                offset, side
            )
        );
    }

    A.bodySurface = bodySurface;
    A.chestAnchor = chestAnchor;
    A.necklacePoints = necklacePoints;
    A.ribbon = ribbon;
    A.fittedStrap = fittedStrap;

    /* ====================================================================
       09. ACCESSORIES — 10 TYPES
       ==================================================================== */

    // 01. 몸 액세서리 없음

    register(
        "acc",
        "ac_none",
        "없음",
        noop
    );

    /* --------------------------------------------------------------------
       02. 사원증 목걸이

       네이비색 스트랩.
       플라스틱 카드 홀더, 증명사진,
       이름 영역, 바코드, 월루 컴퍼니 로고.
       -------------------------------------------------------------------- */

    function badgeTexture(ctx) {
        return ctx.tex(
            "av2:p7:employee-badge:" +
                ctx.skin + ":" +
                ctx.hair + ":" +
                ctx.ch.g,
            (g, w, h) => {
                g.fillStyle =
                    "#F4F6F3";

                g.fillRect(0, 0, w, h);

                g.fillStyle =
                    "#344F68";

                g.fillRect(
                    0, 0, w, 43
                );

                /*
                 * 작은 초승달 회사 로고.
                 */

                g.fillStyle =
                    "#FFE7AD";

                g.beginPath();
                g.arc(
                    22, 22,
                    12, 0, TAU
                );
                g.fill();

                g.fillStyle =
                    "#344F68";

                g.beginPath();
                g.arc(
                    28, 17,
                    11, 0, TAU
                );
                g.fill();

                g.font =
                    "bold 12px sans-serif";

                g.fillStyle =
                    "#FFFFFF";

                g.fillText(
                    "WOLLU",
                    41, 19
                );

                g.font =
                    "8px sans-serif";

                g.fillText(
                    "COMPANY",
                    41, 31
                );

                /*
                 * 실제 캐릭터 색상과 연결된
                 * 사원증 증명사진.
                 */

                g.fillStyle =
                    "#D6DFE2";

                g.fillRect(
                    29, 55,
                    70, 85
                );

                g.save();

                g.beginPath();
                g.rect(
                    29, 55,
                    70, 85
                );
                g.clip();

                g.fillStyle =
                    "#58778C";

                g.beginPath();
                g.ellipse(
                    64, 139,
                    36, 26,
                    0, 0, TAU
                );
                g.fill();

                g.fillStyle =
                    ctx.skin;

                g.beginPath();
                g.ellipse(
                    64, 95,
                    27, 32,
                    0, 0, TAU
                );
                g.fill();

                g.fillStyle =
                    ctx.hair;

                g.beginPath();
                g.moveTo(37, 86);

                g.quadraticCurveTo(
                    30, 57,
                    61, 57
                );

                g.quadraticCurveTo(
                    99, 57,
                    93, 90
                );

                g.lineTo(76, 78);
                g.lineTo(65, 86);
                g.lineTo(52, 77);
                g.closePath();
                g.fill();

                g.fillStyle =
                    "#493734";

                [54, 74].forEach(x => {
                    g.beginPath();
                    g.arc(
                        x, 98,
                        3, 0, TAU
                    );
                    g.fill();
                });

                g.strokeStyle =
                    "#AE726D";

                g.lineWidth = 2;

                g.beginPath();
                g.moveTo(58, 111);

                g.quadraticCurveTo(
                    64, 117,
                    70, 111
                );

                g.stroke();

                g.restore();

                g.textAlign = "center";

                g.fillStyle =
                    "#374556";

                g.font =
                    "bold 15px sans-serif";

                g.fillText(
                    "EMPLOYEE",
                    w / 2,
                    160
                );

                g.font =
                    "10px sans-serif";

                g.fillStyle =
                    "#71808B";

                g.fillText(
                    "STAFF ID CARD",
                    w / 2,
                    176
                );

                g.fillStyle =
                    "#344150";

                let xx = 14;

                for (
                    let i = 0;
                    i < 32 &&
                    xx < w - 12;
                    i++
                ) {
                    const bar =
                        1 + (
                            (i * 7 + 3) % 3
                        );

                    g.fillRect(
                        xx,
                        194,
                        bar,
                        27
                    );

                    xx += bar + 1;
                }

                g.fillStyle =
                    "#71808B";

                g.font =
                    "9px monospace";

                g.fillText(
                    "WC - 0001",
                    w / 2,
                    234
                );
            },
            128,
            256
        );
    }

    register(
        "acc",
        "ac_badge",
        "사원증 목걸이",
        function (P, ch, ctx) {
            const p = groupFor(
                ctx, "acc", "chest",
                "ac_badge"
            );

            const color = "#354E70";

            const points =
                necklacePoints(
                    P, ctx,
                    0.365,
                    0.150,
                    0.030
                );

            ribbon(
                ctx,
                p,
                color,
                points,
                0.039
            );

            rearNeck(
                ctx,
                p,
                color,
                0.118,
                0.635,
                0.018
            );

            const anchor =
                chestAnchor(
                    P, ctx,
                    0, 0.120, 0.046
                );

            const g = ctx.group(
                p,
                anchor[0],
                anchor[1],
                anchor[2]
            );

            ctx.roundBox(
                g,
                "#354B60",
                0,
                0,
                0,
                0.181,
                0.262,
                0.027,
                0.009
            );

            const tex =
                badgeTexture(ctx);

            ctx.mesh(
                g,
                ctx.geo(
                    "av2:p7:badge-face",
                    () => new T.PlaneGeometry(
                        0.158,
                        0.230
                    )
                ),
                ctx.mat(
                    "#FFFFFF",
                    {
                        map: tex
                    }
                ),
                0,
                -0.006,
                0.016
            );

            ctx.roundBox(
                g,
                "#AAB8C3",
                0,
                0.151,
                0,
                0.052,
                0.060,
                0.027,
                0.006,
                SILVER_METAL
            );

            ctx.torus(
                g,
                SILVER,
                0,
                0.180,
                0.003,
                0.022,
                0.006,
                4, 10,
                SILVER_METAL
            );
        }
    );

    /* --------------------------------------------------------------------
       03. 나비넥타이
       버건디색 천, 실제 접힌 나비 모양,
       중앙 매듭과 주름.
       -------------------------------------------------------------------- */

    register(
        "acc",
        "ac_bow",
        "나비넥타이",
        function (P, ch, ctx) {
            const p = groupFor(
                ctx, "acc", "chest",
                "ac_bow"
            );

            const anchor =
                chestAnchor(
                    P, ctx,
                    0, 0.526, 0.048
                );

            const g = ctx.group(
                p, ...anchor
            );

            const color =
                "#A83E54";

            const fold =
                "#74283C";

            [-1, 1].forEach(s => {
                const loop = ctx.patch(
                    g,
                    color,
                    [
                        [0.000, -0.027],
                        [0.120, -0.080],
                        [0.176, -0.076],
                        [0.183, 0.080],
                        [0.129, 0.087],
                        [0.000, 0.028]
                    ],
                    0, 0, -0.015,
                    0.067
                );

                loop.scale.x = s;

                const crease = ctx.ell(
                    g,
                    fold,
                    s * 0.078,
                    0.005,
                    0.055,
                    0.064,
                    0.024,
                    0.011,
                    8, 5
                );

                crease.rotation.z =
                    s * 0.12;

                ctx.tube(
                    g,
                    "#C36778",
                    [
                        [s * 0.056, 0.020, 0.055],
                        [s * 0.106, 0.042, 0.055],
                        [s * 0.151, 0.057, 0.053]
                    ],
                    0.005,
                    5, 4
                );
            });

            ctx.roundBox(
                g,
                "#B94B60",
                0, 0, 0.038,
                0.079,
                0.100,
                0.081,
                0.013
            );

            ctx.tube(
                p,
                "#702C40",
                [
                    [-0.123, 0.570, -0.010],
                    [-0.135, 0.570, -0.075],
                    [0, 0.570, -0.133],
                    [0.135, 0.570, -0.075],
                    [0.123, 0.570, -0.010]
                ],
                0.024,
                10, 5
            );
        }
    );

    /* --------------------------------------------------------------------
       04. 빨간 목도리

       목을 감싸는 두꺼운 니트 고리.
       앞쪽으로 내려오는 길이가 다른 두 끝,
       세로 니트 골, 술 장식.
       -------------------------------------------------------------------- */

    function scarfTexture(ctx) {
        return ctx.tex(
            "av2:p7:scarf-knit",
            (g, w, h) => {
                g.fillStyle =
                    "#BD3A4E";

                g.fillRect(0, 0, w, h);

                for (
                    let x = 0;
                    x < w;
                    x += 13
                ) {
                    const shade =
                        g.createLinearGradient(
                            x, 0, x + 13, 0
                        );

                    shade.addColorStop(
                        0,
                        "rgba(0,0,0,0.24)"
                    );

                    shade.addColorStop(
                        0.50,
                        "rgba(255,255,255,0.15)"
                    );

                    shade.addColorStop(
                        1,
                        "rgba(0,0,0,0.18)"
                    );

                    g.fillStyle = shade;

                    g.fillRect(
                        x, 0, 13, h
                    );

                    for (
                        let y = 0;
                        y < h;
                        y += 10
                    ) {
                        g.strokeStyle =
                            "rgba(83,10,30,0.18)";

                        g.lineWidth = 1;

                        g.beginPath();
                        g.moveTo(x + 2, y);
                        g.lineTo(x + 6, y + 5);
                        g.lineTo(x + 10, y);
                        g.stroke();
                    }
                }

                ctx.grain(
                    g, w, h,
                    0.055, 451
                );
            },
            128,
            256
        );
    }

    register(
        "acc",
        "ac_scarf",
        "빨간 목도리",
        function (P, ch, ctx) {
            const p = groupFor(
                ctx, "acc", "chest",
                "ac_scarf"
            );

            const texture =
                scarfTexture(ctx);

            const mat = ctx.mat(
                "#FFFFFF",
                {
                    map: texture
                }
            );

            const front =
                chestAnchor(
                    P, ctx,
                    0,
                    0.570,
                    0.040
                )[2];

            const rx = Math.max(
                0.190,
                front * 0.78
            );

            const rz = Math.max(
                0.158,
                front * 0.88
            );

            U.horizontalTorus(
                ctx,
                p,
                mat,
                0,
                0.603,
                0,
                rx,
                0.055,
                rz / rx,
                24
            );

            U.horizontalTorus(
                ctx,
                p,
                mat,
                0,
                0.563,
                0.012,
                rx + 0.006,
                0.053,
                rz / rx,
                24
            );

            const knotPos =
                chestAnchor(
                    P, ctx,
                    -0.102,
                    0.524,
                    0.056
                );

            ell(
                ctx,
                p,
                mat,
                knotPos[0],
                knotPos[1],
                knotPos[2],
                0.115,
                0.082,
                0.057
            );

            [
                {
                    x: -0.108,
                    y: 0.080,
                    w: 0.150,
                    depth: 0.060
                },

                {
                    x: 0.038,
                    y: 0.195,
                    w: 0.132,
                    depth: 0.047
                }
            ].forEach((item, index) => {
                const points = [];

                const startY = 0.500;

                for (let i = 0; i <= 7; i++) {
                    const t = i / 7;

                    const y =
                        startY +
                        (item.y - startY) *
                        t;

                    const x =
                        -0.100 +
                        (item.x + 0.100) *
                        t +
                        Math.sin(t * PI) *
                            0.023;

                    points.push(
                        chestAnchor(
                            P, ctx,
                            x, y,
                            item.depth +
                                Math.sin(t * PI) *
                                0.012
                        )
                    );
                }

                ribbon(
                    ctx,
                    p,
                    mat,
                    points,
                    item.w
                );

                /*
                 * 목도리 양옆 두께와 마감선.
                 */

                [-1, 1].forEach(s => {
                    ctx.tube(
                        p,
                        "#A32D42",
                        points.map(v => [
                            v[0] +
                                s * item.w / 2,
                            v[1],
                            v[2] - 0.004
                        ]),
                        0.009,
                        8, 4
                    );
                });

                const end =
                    points[points.length - 1];

                ctx.box(
                    p,
                    "#A32E43",
                    end[0],
                    end[1],
                    end[2],
                    item.w,
                    0.028,
                    0.018
                );

                for (let i = 0; i < 6; i++) {
                    const x =
                        end[0] -
                        item.w * 0.42 +
                        item.w * 0.84 *
                        i / 5;

                    ctx.link(
                        p,
                        i % 2 === 0
                            ? "#D34F60"
                            : "#AD3147",
                        [
                            x,
                            end[1] - 0.010,
                            end[2]
                        ],
                        [
                            x +
                                Math.sin(i * 1.7) *
                                0.011,
                            end[1] -
                                0.060 -
                                index * 0.005,
                            end[2] +
                                0.007
                        ],
                        0.006,
                        4
                    );
                }
            });
        }
    );

    /* --------------------------------------------------------------------
       05. 진주 목걸이
       목 주변의 작은 진주와 중앙 큰 진주.
       -------------------------------------------------------------------- */

    register(
        "acc",
        "ac_pearl",
        "진주 목걸이",
        function (P, ch, ctx) {
            const p = groupFor(
                ctx, "acc", "chest",
                "ac_pearl"
            );

            const points =
                necklacePoints(
                    P, ctx,
                    0.175,
                    0.158,
                    0.037
                );

            const curve =
                new T.CatmullRomCurve3(
                    points.map(v =>
                        new T.Vector3(...v)
                    )
                );

            ctx.tube(
                p,
                "#E8D6C2",
                points,
                0.007,
                18, 4
            );

            const count = 15;

            for (let i = 0; i < count; i++) {
                const t =
                    i / (count - 1);

                const pos =
                    curve.getPointAt(t);

                const radius =
                    0.023 +
                    Math.sin(t * PI) *
                        0.009;

                ball(
                    ctx,
                    p,
                    i % 3 === 0
                        ? "#FFF8ED"
                        : "#F1E6D9",
                    pos.x,
                    pos.y,
                    pos.z,
                    radius,
                    PEARL
                );
            }

            rearNeck(
                ctx,
                p,
                "#E7D8C4",
                0.123,
                0.635,
                0.010
            );

            ctx.roundBox(
                p,
                GOLD,
                0,
                0.635,
                -0.130,
                0.052,
                0.035,
                0.021,
                0.006,
                METAL
            );
        }
    );

    /* --------------------------------------------------------------------
       06. 크로스백

       어깨에서 반대편 허리로 이어지는 대각선 끈.
       가죽 가방, 뚜껑, 버클, 주머니,
       측면 연결 고리와 후면 스트랩.
       -------------------------------------------------------------------- */

    register(
        "acc",
        "ac_bag",
        "크로스백",
        function (P, ch, ctx) {
            const p = groupFor(
                ctx, "acc", "chest",
                "ac_bag"
            );

            const leather =
                "#966747";

            const dark =
                "#654433";

            const coords = [
                [-0.235, 0.551],
                [-0.185, 0.450],
                [-0.095, 0.345],
                [0.000, 0.250],
                [0.095, 0.158],
                [0.190, 0.065],
                [0.250, -0.025]
            ];

            const front =
                fittedStrap(
                    P, ctx,
                    coords,
                    0.031,
                    1
                );

            ribbon(
                ctx,
                p,
                dark,
                front,
                0.064
            );

            [-1, 1].forEach(s => {
                ctx.tube(
                    p,
                    "#C49471",
                    front.map(v => [
                        v[0] +
                            s * 0.019,
                        v[1],
                        v[2] + 0.002
                    ]),
                    0.004,
                    12, 4
                );
            });

            const back =
                fittedStrap(
                    P, ctx,
                    coords,
                    0.030,
                    -1
                );

            ribbon(
                ctx,
                p,
                dark,
                back,
                0.064
            );

            /*
             * 어깨 위쪽에서 앞뒤 끈 연결.
             */

            ctx.tube(
                p,
                dark,
                [
                    front[0],
                    [-0.235, 0.600, 0.065],
                    [-0.235, 0.600, -0.065],
                    back[0]
                ],
                0.030,
                8, 5
            );

            const bucklePos =
                front[2];

            const adjuster =
                ctx.group(
                    p,
                    bucklePos[0],
                    bucklePos[1],
                    bucklePos[2] + 0.011
                );

            adjuster.rotation.z =
                -0.72;

            ctx.mesh(
                adjuster,
                AV2.FACE.frameGeometry(
                    ctx,
                    0.082,
                    0.102,
                    0.012,
                    0.012,
                    0.018
                ),
                GOLD,
                0, 0, 0,
                METAL
            );

            ctx.box(
                adjuster,
                GOLD,
                0, 0, 0.010,
                0.060,
                0.010,
                0.015,
                METAL
            );

            /*
             * 가방 본체.
             */

            const bagPos =
                chestAnchor(
                    P, ctx,
                    0.230,
                    -0.014,
                    0.094
                );

            const g = ctx.group(
                p,
                bagPos[0],
                bagPos[1],
                bagPos[2]
            );

            g.rotation.y = 0.15;
            g.rotation.z = 0.07;

            ctx.roundBox(
                g,
                leather,
                0,
                -0.038,
                0,
                0.344,
                0.292,
                0.164,
                0.025
            );

            ctx.roundBox(
                g,
                "#A97854",
                0,
                0.061,
                0.076,
                0.355,
                0.140,
                0.065,
                0.022
            );

            ctx.roundBox(
                g,
                "#835638",
                0,
                -0.087,
                0.087,
                0.239,
                0.119,
                0.035,
                0.010
            );

            ctx.roundBox(
                g,
                "#67432F",
                0,
                0.019,
                0.113,
                0.061,
                0.124,
                0.017,
                0.006
            );

            ctx.mesh(
                g,
                AV2.FACE.frameGeometry(
                    ctx,
                    0.075,
                    0.066,
                    0.012,
                    0.010,
                    0.014
                ),
                GOLD,
                0,
                -0.005,
                0.130,
                METAL
            );

            ctx.box(
                g,
                GOLD,
                0,
                -0.005,
                0.142,
                0.009,
                0.047,
                0.008,
                METAL
            );

            /*
             * 가방 정면 봉제선.
             */

            ctx.tube(
                g,
                "#CAA07B",
                [
                    [-0.145, -0.015, 0.084],
                    [-0.146, -0.143, 0.083],
                    [-0.100, -0.166, 0.083],
                    [0.100, -0.166, 0.083],
                    [0.146, -0.143, 0.083],
                    [0.145, -0.015, 0.084]
                ],
                0.005,
                12, 4
            );

            [-1, 1].forEach(s => {
                const ring = ctx.torus(
                    g,
                    GOLD,
                    s * 0.158,
                    0.106,
                    -0.005,
                    0.036,
                    0.008,
                    4, 12,
                    METAL
                );

                ring.rotation.y =
                    s * PI / 2;
            });

            /*
             * 가방 뒤쪽으로 이어지는 끈.
             */

            ctx.tube(
                p,
                dark,
                [
                    back[back.length - 1],
                    [0.320, 0.015, -0.100],
                    [0.340, 0.015, 0.080],
                    [
                        bagPos[0] + 0.125,
                        bagPos[1] + 0.095,
                        bagPos[2]
                    ]
                ],
                0.025,
                8, 5
            );
        }
    );

    /* --------------------------------------------------------------------
       07. 금목걸이

       실제 고리 형태의 체인.
       각 고리가 교차하도록 배치.
       중앙에 작은 금속 펜던트.
       -------------------------------------------------------------------- */

    register(
        "acc",
        "ac_necklace",
        "금목걸이",
        function (P, ch, ctx) {
            const p = groupFor(
                ctx, "acc", "chest",
                "ac_necklace"
            );

            const points =
                necklacePoints(
                    P, ctx,
                    0.285,
                    0.158,
                    0.045
                );

            const curve =
                new T.CatmullRomCurve3(
                    points.map(v =>
                        new T.Vector3(...v)
                    )
                );

            const count = 23;

            for (let i = 0; i < count; i++) {
                const t =
                    i / (count - 1);

                const a =
                    curve.getPointAt(t);

                const tangent =
                    curve.getTangentAt(t);

                const g = ctx.group(
                    p,
                    a.x, a.y, a.z
                );

                g.quaternion.setFromUnitVectors(
                    new T.Vector3(0, 1, 0),
                    tangent.clone().normalize()
                );

                const link = ctx.torus(
                    g,
                    i % 2 === 0
                        ? "#E5BE5D"
                        : "#D1A64D",
                    0, 0, 0,
                    0.025,
                    0.008,
                    4, 10,
                    METAL
                );

                link.scale.y = 1.42;

                link.rotation.y =
                    i % 2 === 0
                        ? 0
                        : PI / 2;
            }

            rearNeck(
                ctx,
                p,
                GOLD,
                0.123,
                0.635,
                0.013
            );

            const a =
                curve.getPointAt(0.5);

            const g = ctx.group(
                p,
                a.x,
                a.y - 0.052,
                a.z + 0.010
            );

            ctx.torus(
                g,
                GOLD,
                0,
                0.048,
                0,
                0.025,
                0.007,
                4, 12,
                METAL
            );

            ctx.patch(
                g,
                "#E6BC57",
                starPoints(
                    0.066,
                    0.031,
                    5
                ),
                0,
                -0.010,
                0.006,
                0.024,
                METAL
            );

            U.gem(
                ctx,
                g,
                "#FFF0B7",
                0,
                -0.005,
                0.035,
                0.024,
                1.10
            );
        }
    );

    /* --------------------------------------------------------------------
       08. 올림픽 금메달

       빨강 / 파랑 / 흰색 리본.
       금속 메달, 테두리, 월계수와 1위 숫자.
       실제 공식 행사 로고 대신 오리지널 경기 메달 문양 사용.
       -------------------------------------------------------------------- */

    function medalTexture(ctx) {
        return ctx.tex(
            "av2:p7:gold-medal",
            (g, w, h) => {
                const cx = w / 2;
                const cy = h / 2;

                const gradient =
                    g.createLinearGradient(
                        0, 0, w, h
                    );

                gradient.addColorStop(
                    0, "#FFF0A6"
                );

                gradient.addColorStop(
                    0.45, "#D8A647"
                );

                gradient.addColorStop(
                    0.70, "#F0D47D"
                );

                gradient.addColorStop(
                    1, "#B98329"
                );

                g.fillStyle = gradient;
                g.fillRect(0, 0, w, h);

                g.strokeStyle =
                    "#9F742F";

                g.lineWidth = 3;

                g.beginPath();
                g.arc(
                    cx, cy,
                    w * 0.43,
                    0, TAU
                );
                g.stroke();

                /*
                 * 월계수 잎 문양.
                 */

                [-1, 1].forEach(s => {
                    for (let i = 0; i < 5; i++) {
                        const a =
                            0.25 + i * 0.27;

                        const x =
                            cx +
                            s *
                            Math.cos(a) *
                            w * 0.32;

                        const y =
                            cy +
                            Math.sin(a) *
                            h * 0.30;

                        g.save();

                        g.translate(x, y);
                        g.rotate(
                            s * (a + 0.45)
                        );

                        g.fillStyle =
                            "#A77B2C";

                        g.beginPath();
                        g.ellipse(
                            0, 0,
                            5, 10,
                            0, 0, TAU
                        );
                        g.fill();

                        g.restore();
                    }
                });

                g.font =
                    "bold 65px serif";

                g.textAlign = "center";
                g.textBaseline = "middle";

                g.fillStyle =
                    "#A4782D";

                g.fillText(
                    "1",
                    cx + 1,
                    cy - 3
                );

                g.fillStyle =
                    "#FFF0AD";

                g.fillText(
                    "1",
                    cx - 1,
                    cy - 5
                );
            },
            128,
            128
        );
    }

    function medalRibbonTexture(ctx) {
        return ctx.tex(
            "av2:p7:medal-ribbon",
            (g, w, h) => {
                g.fillStyle =
                    "#294B86";

                g.fillRect(0, 0, w, h);

                g.fillStyle =
                    "#F3F1E7";

                g.fillRect(
                    w * 0.27,
                    0,
                    w * 0.46,
                    h
                );

                g.fillStyle =
                    "#BF3C4D";

                g.fillRect(
                    w * 0.37,
                    0,
                    w * 0.26,
                    h
                );

                ctx.grain(
                    g, w, h,
                    0.045, 227
                );
            },
            64,
            128
        );
    }

    register(
        "acc",
        "ac_medal",
        "올림픽 금메달",
        function (P, ch, ctx) {
            const p = groupFor(
                ctx, "acc", "chest",
                "ac_medal"
            );

            const ribbonMat =
                ctx.mat(
                    "#FFFFFF",
                    {
                        map: medalRibbonTexture(
                            ctx
                        ),
                        side: T.DoubleSide
                    }
                );

            const points =
                necklacePoints(
                    P, ctx,
                    0.290,
                    0.155,
                    0.034
                );

            const left =
                points.slice(0, 9);

            const right =
                points.slice(8);

            ribbon(
                ctx,
                p,
                ribbonMat,
                left,
                0.070
            );

            ribbon(
                ctx,
                p,
                ribbonMat,
                right,
                0.070
            );

            rearNeck(
                ctx,
                p,
                "#354A79",
                0.115,
                0.635,
                0.028
            );

            const anchor =
                chestAnchor(
                    P, ctx,
                    0,
                    0.202,
                    0.048
                );

            const g = ctx.group(
                p, ...anchor
            );

            ctx.torus(
                g,
                GOLD,
                0,
                0.140,
                0,
                0.026,
                0.008,
                4, 12,
                METAL
            );

            const medal = ctx.cyl(
                g,
                "#D6AA4D",
                0, 0, 0,
                0.115,
                0.115,
                0.037,
                32,
                METAL
            );

            medal.rotation.x =
                PI / 2;

            const faceGeometry =
                ctx.geo(
                    "av2:p7:medal-face",
                    () => {
                        return new T.CircleGeometry(
                            0.101, 32
                        );
                    }
                );

            ctx.mesh(
                g,
                faceGeometry,
                ctx.mat(
                    "#FFFFFF",
                    {
                        map: medalTexture(
                            ctx
                        ),
                        phong: true,
                        shine: 65
                    }
                ),
                0, 0, 0.020
            );

            ctx.torus(
                g,
                "#FFE291",
                0, 0, 0.022,
                0.106,
                0.009,
                5, 28,
                METAL
            );

            ctx.torus(
                g,
                "#B78A34",
                0, 0, -0.018,
                0.106,
                0.007,
                4, 24,
                METAL
            );
        }
    );

    /* --------------------------------------------------------------------
       09. 선물 자루

       등 뒤의 커다란 붉은 산타 자루.
       주름진 천, 묶인 입구, 황금 줄,
       작은 선물 상자 및 어깨끈.
       -------------------------------------------------------------------- */

    function sackTexture(ctx) {
        return ctx.tex(
            "av2:p7:sack-fabric",
            (g, w, h) => {
                g.fillStyle =
                    "#AD3544";

                g.fillRect(0, 0, w, h);

                ctx.grain(
                    g, w, h,
                    0.080, 301
                );

                /*
                 * 작은 금빛 별 반복 무늬.
                 */

                for (
                    let y = 24;
                    y < h;
                    y += 53
                ) {
                    for (
                        let x = 20;
                        x < w;
                        x += 48
                    ) {
                        const xx =
                            x +
                            (
                                Math.floor(y / 53) %
                                2
                                    ? 12
                                    : 0
                            );

                        g.beginPath();

                        for (
                            let i = 0;
                            i < 10;
                            i++
                        ) {
                            const a =
                                -PI / 2 +
                                i * PI / 5;

                            const r =
                                i % 2 === 0
                                    ? 5.5
                                    : 2.4;

                            const px =
                                xx +
                                Math.cos(a) * r;

                            const py =
                                y +
                                Math.sin(a) * r;

                            if (i === 0) {
                                g.moveTo(
                                    px, py
                                );
                            } else {
                                g.lineTo(
                                    px, py
                                );
                            }
                        }

                        g.closePath();

                        g.fillStyle =
                            "rgba(240,198,111,0.40)";

                        g.fill();
                    }
                }
            },
            256,
            256
        );
    }

    function giftBox(
        ctx,
        parent,
        x, y, z,
        size,
        color,
        ribbonColor
    ) {
        const g = ctx.group(
            parent,
            x, y, z
        );

        ctx.roundBox(
            g,
            color,
            0, 0, 0,
            size,
            size * 0.90,
            size,
            size * 0.055
        );

        ctx.box(
            g,
            ribbonColor,
            0, 0, 0,
            size * 0.18,
            size * 0.91,
            size * 1.01
        );

        ctx.box(
            g,
            ribbonColor,
            0, 0, 0,
            size * 1.01,
            size * 0.91,
            size * 0.18
        );

        ctx.box(
            g,
            color,
            0,
            size * 0.40,
            0,
            size * 1.05,
            size * 0.13,
            size * 1.05
        );

        ctx.box(
            g,
            ribbonColor,
            0,
            size * 0.475,
            0,
            size * 0.18,
            size * 0.025,
            size * 1.06
        );

        ctx.box(
            g,
            ribbonColor,
            0,
            size * 0.475,
            0,
            size * 1.06,
            size * 0.025,
            size * 0.18
        );

        [-1, 1].forEach(s => {
            const loop = ctx.torus(
                g,
                ribbonColor,
                s * size * 0.19,
                size * 0.55,
                0,
                size * 0.13,
                size * 0.035,
                4, 10
            );

            loop.scale.x = 1.30;

            loop.rotation.z =
                s * 0.34;
        });

        smallBall(
            ctx,
            g,
            ribbonColor,
            0,
            size * 0.54,
            0,
            size * 0.075
        );

        return g;
    }

    register(
        "acc",
        "ac_sack",
        "선물 자루",
        function (P, ch, ctx) {
            const p = groupFor(
                ctx, "acc", "chest",
                "ac_sack"
            );

            const back =
                bodySurface(
                    P, ctx,
                    0, 0.290,
                    0.050,
                    -1
                );

            const g = ctx.group(
                p,
                0.030,
                0.180,
                back[2] - 0.180
            );

            g.rotation.z = -0.13;
            g.rotation.x = -0.15;

            const mat = ctx.mat(
                "#FFFFFF",
                {
                    map: sackTexture(ctx)
                }
            );

            ctx.loft(
                g,
                mat,
                [
                    [-0.280, 0.095, 0.086],
                    [-0.235, 0.252, 0.205],
                    [-0.130, 0.345, 0.280],
                    [0.055, 0.367, 0.295],
                    [0.225, 0.329, 0.265],
                    [0.345, 0.235, 0.190],
                    [0.420, 0.121, 0.108],
                    [0.478, 0.096, 0.089]
                ],
                0, 0, 0,
                20,
                {},
                0.055
            );

            /*
             * 입구 주변 주름진 천.
             */

            ctx.loft(
                g,
                "#C44754",
                [
                    [0.415, 0.102, 0.093],
                    [0.485, 0.120, 0.106],
                    [0.555, 0.188, 0.142],
                    [0.590, 0.205, 0.159],
                    [0.610, 0.173, 0.139]
                ],
                0, 0, 0,
                16,
                {},
                0.12
            );

            U.horizontalTorus(
                ctx,
                g,
                "#E3C078",
                0,
                0.451,
                0,
                0.108,
                0.016,
                0.88,
                18
            );

            U.horizontalTorus(
                ctx,
                g,
                "#D6AA5C",
                0,
                0.477,
                0,
                0.113,
                0.013,
                0.88,
                18
            );

            const knot = ctx.group(
                g,
                0.104,
                0.458,
                -0.036
            );

            ball(
                ctx,
                knot,
                "#DDB76E",
                0, 0, 0,
                0.029
            );

            [-1, 1].forEach(s => {
                const loop = ctx.torus(
                    knot,
                    "#E0BD77",
                    s * 0.052,
                    0.015,
                    -0.004,
                    0.045,
                    0.009,
                    4, 12
                );

                loop.scale.x = 1.30;

                loop.rotation.z =
                    s * 0.24;

                ctx.tube(
                    knot,
                    "#D6AF64",
                    [
                        [0, 0, 0],
                        [s * 0.055, -0.087, -0.010],
                        [s * 0.083, -0.158, 0.014]
                    ],
                    0.009,
                    7, 4
                );
            });

            /*
             * 입구 밖으로 살짝 보이는 선물.
             */

            const gift1 = giftBox(
                ctx,
                g,
                -0.070,
                0.594,
                -0.015,
                0.185,
                "#3D8D68",
                "#E9C56C"
            );

            gift1.rotation.z = 0.22;
            gift1.rotation.y = 0.28;

            const gift2 = giftBox(
                ctx,
                g,
                0.090,
                0.575,
                0.025,
                0.143,
                "#597BB6",
                "#F1D9AC"
            );

            gift2.rotation.z = -0.18;

            /*
             * 등 자루를 고정하는 양쪽 어깨끈.
             */

            [-1, 1].forEach(s => {
                const coords = [
                    [s * 0.205, 0.535],
                    [s * 0.224, 0.431],
                    [s * 0.211, 0.306],
                    [s * 0.170, 0.176],
                    [s * 0.143, 0.093]
                ];

                const strap =
                    fittedStrap(
                        P, ctx,
                        coords,
                        0.035
                    );

                ribbon(
                    ctx,
                    p,
                    "#714739",
                    strap,
                    0.053
                );

                ctx.tube(
                    p,
                    "#714739",
                    [
                        strap[0],
                        [s * 0.205, 0.585, 0.025],
                        [s * 0.205, 0.580, -0.160],
                        [
                            s * 0.190,
                            0.505,
                            back[2] - 0.040
                        ]
                    ],
                    0.026,
                    9, 5
                );

                ctx.tube(
                    p,
                    "#714739",
                    [
                        strap[strap.length - 1],
                        [s * 0.220, 0.080, 0],
                        [
                            s * 0.220,
                            0.080,
                            back[2] - 0.090
                        ]
                    ],
                    0.025,
                    8, 5
                );

                const a = strap[2];

                ctx.mesh(
                    p,
                    AV2.FACE.frameGeometry(
                        ctx,
                        0.073,
                        0.060,
                        0.010,
                        0.010,
                        0.017
                    ),
                    GOLD,
                    a[0],
                    a[1],
                    a[2] + 0.009,
                    METAL
                );
            });
        }
    );

    /* --------------------------------------------------------------------
       10. 방울 목걸이

       붉은 목걸이와 둥근 황금 방울.
       방울 틈새, 작은 구멍, 중앙 장식선.
       -------------------------------------------------------------------- */

    register(
        "acc",
        "ac_bell",
        "방울 목걸이",
        function (P, ch, ctx) {
            const p = groupFor(
                ctx, "acc", "chest",
                "ac_bell"
            );

            const points =
                necklacePoints(
                    P, ctx,
                    0.128,
                    0.145,
                    0.030
                );

            ribbon(
                ctx,
                p,
                "#BC3D4C",
                points,
                0.046
            );

            rearNeck(
                ctx,
                p,
                "#BC3D4C",
                0.118,
                0.635,
                0.022
            );

            const a =
                chestAnchor(
                    P, ctx,
                    0,
                    0.430,
                    0.072
                );

            const g = ctx.group(
                p, ...a
            );

            ctx.torus(
                g,
                GOLD,
                0,
                0.107,
                0,
                0.027,
                0.008,
                4, 12,
                METAL
            );

            ctx.ell(
                g,
                "#E6BD55",
                0, 0, 0,
                0.091,
                0.093,
                0.087,
                16, 10,
                {
                    phong: true,
                    shine: 95,
                    specular: "#FFF5C5"
                }
            );

            U.horizontalTorus(
                ctx,
                g,
                "#BC913D",
                0,
                -0.012,
                0,
                0.089,
                0.007,
                0.96,
                20,
                METAL
            );

            /*
             * 방울 정면의 작은 검은 틈과 양끝 구멍.
             */

            ctx.tube(
                g,
                "#664B28",
                [
                    [-0.063, -0.032, 0.058],
                    [-0.038, -0.041, 0.077],
                    [0, -0.044, 0.080],
                    [0.038, -0.041, 0.077],
                    [0.063, -0.032, 0.058]
                ],
                0.008,
                9, 5
            );

            [-1, 1].forEach(s => {
                ctx.ell(
                    g,
                    "#664B28",
                    s * 0.060,
                    -0.030,
                    0.063,
                    0.014,
                    0.016,
                    0.006,
                    8, 4
                );
            });

            ell(
                ctx,
                g,
                "#FFF0AF",
                -0.028,
                0.037,
                0.073,
                0.020,
                0.013,
                0.006,
                METAL
            );

            ctx.roundBox(
                p,
                GOLD,
                0,
                0.635,
                -0.132,
                0.061,
                0.052,
                0.024,
                0.005,
                METAL
            );
        }
    );

    /* ====================================================================
       10. VALIDATION / INVENTORY / DIAGNOSTICS
       ==================================================================== */

    const EXPECTED = {
        band: [
            "hb_none",
            "hb_sprout",
            "hb_bunny",
            "hb_bear",
            "hb_antenna",
            "hb_devil",
            "hb_flower",
            "hb_angel",
            "hb_rudolph",
            "hb_dokkaebi",
            "hb_panda",
            "hb_frank",
            "hb_mistletoe"
        ],

        glasses: [
            "gl_none",
            "gl_round",
            "gl_square",
            "gl_half",
            "gl_heart",
            "gl_3d",
            "gl_ski",
            "gl_vr",
            "gl_eyepatch",
            "gl_star"
        ],

        pierce: [
            "pc_none",
            "pc_stud",
            "pc_ring",
            "pc_drop",
            "pc_multi",
            "pc_nose",
            "pc_lip"
        ],

        acc: [
            "ac_none",
            "ac_badge",
            "ac_bow",
            "ac_scarf",
            "ac_pearl",
            "ac_bag",
            "ac_necklace",
            "ac_medal",
            "ac_sack",
            "ac_bell"
        ]
    };

    /*
     * 등록 누락 확인.
     */

    const missing = [];

    Object.keys(EXPECTED).forEach(slot => {
        EXPECTED[slot].forEach(id => {
            if (
                typeof REGISTRIES[slot][id] !==
                "function"
            ) {
                missing.push(id);
            }
        });
    });

    if (missing.length > 0) {
        throw new Error(
            "AV2 Part 7: missing equipment: " +
            missing.join(", ")
        );
    }

    AV2.accessoryInventory = function () {
        const result =
            Object.create(null);

        Object.keys(EXPECTED).forEach(slot => {
            result[slot] =
                EXPECTED[slot].map(id => ({
                    ...INFO[id],

                    implemented:
                        typeof REGISTRIES[slot][id] ===
                        "function"
                }));
        });

        return result;
    };

    /*
     * 캐릭터의 Part 7 액세서리만 따로 집계.
     * Part 1 AV2.inspect 재사용.
     */

    AV2.inspectAccessories = function (
        character
    ) {
        const root =
            character.g ||
            character;

        const result =
            Object.create(null);

        Object.keys(EXPECTED).forEach(slot => {
            const layers = [];

            root.traverse(node => {
                if (
                    node.name &&
                    node.name.indexOf(
                        "wear_" +
                        slot +
                        "_"
                    ) === 0
                ) {
                    layers.push(node);
                }
            });

            let triangles = 0;
            let meshes = 0;
            let estimatedDrawCalls = 0;

            layers.forEach(layer => {
                const info =
                    AV2.inspect(layer);

                triangles +=
                    info.triangles || 0;

                meshes +=
                    info.meshes || 0;

                estimatedDrawCalls +=
                    info.estimatedDrawCalls || 0;
            });

            result[slot] = {
                triangles,
                meshes,
                estimatedDrawCalls
            };
        });

        result.total = {
            triangles: 0,
            meshes: 0,
            estimatedDrawCalls: 0
        };

        Object.keys(EXPECTED).forEach(slot => {
            result.total.triangles +=
                result[slot].triangles;

            result.total.meshes +=
                result[slot].meshes;

            result.total.estimatedDrawCalls +=
                result[slot].estimatedDrawCalls;
        });

        return result;
    };

    /*
     * 40개 슬롯 전수 생성 테스트.
     *
     * console.table(AV2.testAccessories());
     *
     * 시각적인 품질 검사가 아니라
     * 실제 AV2.build 실행 중 발생하는 오류 검사.
     */

    AV2.testAccessories = function (
        character = {},
        equipment = {},
        hooks = {}
    ) {
        const result = [];

        Object.keys(EXPECTED).forEach(slot => {
            EXPECTED[slot].forEach(id => {
                try {
                    const P = AV2.build(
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
                            shape: "sh_round",

                            band: "hb_none",
                            glasses: "gl_none",
                            pierce: "pc_none",
                            acc: "ac_none",

                            ...equipment,

                            [slot]: id
                        },
                        hooks
                    );

                    const extra =
                        AV2.inspectAccessories(P);

                    const total =
                        AV2.inspect(P);

                    result.push({
                        slot,
                        id,
                        status: "OK",

                        triangles:
                            extra[slot].triangles,

                        meshes:
                            extra[slot].meshes,

                        drawCalls:
                            extra[slot]
                                .estimatedDrawCalls,

                        totalTriangles:
                            total.triangles,

                        totalDrawCalls:
                            total.estimatedDrawCalls
                    });
                } catch (error) {
                    result.push({
                        slot,
                        id,
                        status: "ERROR",

                        message:
                            error &&
                            error.message
                                ? error.message
                                : String(error)
                    });
                }
            });
        });

        return result;
    };

    /*
     * 대표적인 동시 착용 조합 테스트.
     */

    AV2.testAccessoryCombinations =
        function (
            character = {},
            hooks = {}
        ) {
            const combinations = [
                {
                    hair: "hair_basic",
                    hat: "hat_cap",
                    band: "hb_sprout",
                    glasses: "gl_round",
                    pierce: "pc_stud",
                    acc: "ac_badge",
                    outfit: "out_tee"
                },

                {
                    hair: "hair_long",
                    hat: "hat_beanie",
                    band: "hb_bunny",
                    glasses: "gl_square",
                    pierce: "pc_drop",
                    acc: "ac_scarf",
                    outfit: "out_cardigan"
                },

                {
                    hair: "hair_afro",
                    hat: "hat_beret",
                    band: "hb_flower",
                    glasses: "gl_heart",
                    pierce: "pc_multi",
                    acc: "ac_bag",
                    outfit: "out_shirt"
                },

                {
                    hair: "hair_spiky",
                    hat: "hat_crown",
                    band: "hb_angel",
                    glasses: "gl_star",
                    pierce: "pc_ring",
                    acc: "ac_necklace",
                    outfit: "out_lux"
                },

                {
                    hat: "hat_pirate",
                    band: "hb_devil",
                    glasses: "gl_eyepatch",
                    pierce: "pc_nose",
                    acc: "ac_bell",
                    outfit: "out_pirate"
                },

                {
                    hat: "hat_santa",
                    band: "hb_rudolph",
                    glasses: "gl_round",
                    pierce: "pc_stud",
                    acc: "ac_sack",
                    outfit: "out_santa",
                    face: "face_beard"
                },

                {
                    hat: "hat_helmet",
                    band: "hb_antenna",
                    glasses: "gl_vr",
                    pierce: "pc_lip",
                    acc: "ac_medal",
                    outfit: "out_tee"
                },

                {
                    hat: "hat_panda",
                    band: "hb_panda",
                    glasses: "gl_3d",
                    pierce: "pc_drop",
                    acc: "ac_bow",
                    outfit: "out_tux"
                },

                {
                    hat: "hat_witch",
                    band: "hb_mistletoe",
                    glasses: "gl_half",
                    pierce: "pc_ring",
                    acc: "ac_pearl",
                    outfit: "out_tee",
                    ears: "ear_elf",
                    shape: "sh_heart"
                },

                {
                    hat: "hat_none",
                    band: "hb_frank",
                    glasses: "gl_ski",
                    pierce: "pc_multi",
                    acc: "ac_bag",
                    outfit: "out_frank",
                    shape: "sh_frank"
                }
            ];

            return combinations.map(
                (eq, index) => {
                    try {
                        /*
                         * 존재하지 않는 모자 ID는
                         * 기본 미착용으로 대체.
                         */

                        if (
                            !AV2.SLOT.hat[eq.hat]
                        ) {
                            eq = {
                                ...eq,
                                hat: "hat_none"
                            };
                        }

                        const P = AV2.build(
                            {
                                g: "m",

                                ...character
                            },
                            eq,
                            hooks
                        );

                        const stats =
                            AV2.inspect(P);

                        return {
                            combination:
                                index + 1,

                            status: "OK",

                            hat: eq.hat,
                            band: eq.band,
                            glasses: eq.glasses,
                            pierce: eq.pierce,
                            acc: eq.acc,

                            triangles:
                                stats.triangles,

                            drawCalls:
                                stats.estimatedDrawCalls
                        };
                    } catch (error) {
                        return {
                            combination:
                                index + 1,

                            status: "ERROR",

                            message:
                                error &&
                                error.message
                                    ? error.message
                                    : String(error)
                        };
                    }
                }
            );
        };

    AV2.VERSION = "2.0-part7";

    console.info(
        "[AV2] Part 7 loaded.",
        {
            band:
                EXPECTED.band.length,

            glasses:
                EXPECTED.glasses.length,

            pierce:
                EXPECTED.pierce.length,

            acc:
                EXPECTED.acc.length,

            total: 40,

            missing,

            threeRevision:
                T.REVISION
        }
    );

})();

/* ========================================================================

   PART 7 IMPLEMENTATION CHECKLIST

   머리띠 13종
   [x] hb_none
   [x] hb_sprout
   [x] hb_bunny
   [x] hb_bear
   [x] hb_antenna
   [x] hb_devil
   [x] hb_flower
   [x] hb_angel
   [x] hb_rudolph
   [x] hb_dokkaebi
   [x] hb_panda
   [x] hb_frank
   [x] hb_mistletoe

   안경 10종
   [x] gl_none
   [x] gl_round
   [x] gl_square
   [x] gl_half
   [x] gl_heart
   [x] gl_3d
   [x] gl_ski
   [x] gl_vr
   [x] gl_eyepatch
   [x] gl_star

   피어싱 7종
   [x] pc_none
   [x] pc_stud
   [x] pc_ring
   [x] pc_drop
   [x] pc_multi
   [x] pc_nose
   [x] pc_lip

   몸 액세서리 10종
   [x] ac_none
   [x] ac_badge
   [x] ac_bow
   [x] ac_scarf
   [x] ac_pearl
   [x] ac_bag
   [x] ac_necklace
   [x] ac_medal
   [x] ac_sack
   [x] ac_bell

   ------------------------------------------------------------------------
   전체 사용 예시
   ------------------------------------------------------------------------

   const P = AV2.build(
       {
           g: "f",
           skin: "#F0C5A0",
           hair: "#483126",
           hair2: "#DB83AD",
           eye: "#6389A9",
           ht: 1,
           hs: 1
       },
       {
           hair: "hair_long",
           outfit: "out_cardigan",

           shape: "sh_oval",
           eyes: "eye_sparkle",
           mouth: "m_cat",
           nose: "n_basic",
           ears: "ear_basic",
           face: "face_blush",
           expr: "ex_star",

           hat: "hat_beanie",
           band: "hb_bunny",
           glasses: "gl_round",
           pierce: "pc_drop",
           acc: "ac_bag"
       },
       {
           gold: false
       }
   );

   scene.add(P.g);

   console.log(AV2.inspect(P));
   console.log(AV2.inspectAccessories(P));

   ------------------------------------------------------------------------
   개발자 콘솔 테스트
   ------------------------------------------------------------------------

   // 40개 슬롯 등록 여부
   console.log(AV2.accessoryInventory());

   // 기본 캐릭터 기준 전수 생성 테스트
   console.table(AV2.testAccessories());

   // 여성 / 긴 헤어 / 모자 조합으로 검사
   console.table(
       AV2.testAccessories(
           {
               g: "f"
           },
           {
               hair: "hair_long",
               hat: "hat_beanie",
               shape: "sh_oval",
               outfit: "out_cardigan"
           }
       )
   );

   // 여러 슬롯 동시 착용 검사
   console.table(
       AV2.testAccessoryCombinations()
   );

   // 오류 항목만 출력
   console.table(
       AV2.testAccessories()
           .filter(row =>
               row.status !== "OK"
           )
   );

   ------------------------------------------------------------------------
   Part 8~9에서 재사용할 공통 API
   ------------------------------------------------------------------------

   AV2.ACCESSORY_UTIL.starPoints
   AV2.ACCESSORY_UTIL.heartPoints
   AV2.ACCESSORY_UTIL.outlineGeometry
   AV2.ACCESSORY_UTIL.castLocal

   AV2.ACCESSORY_UTIL.topSurface
   AV2.ACCESSORY_UTIL.frontSurface
   AV2.ACCESSORY_UTIL.headbandBase

   AV2.ACCESSORY_UTIL.eyeCenters
   AV2.ACCESSORY_UTIL.glassesTemples
   AV2.ACCESSORY_UTIL.glassesBridge

   AV2.ACCESSORY_UTIL.bodySurface
   AV2.ACCESSORY_UTIL.chestAnchor
   AV2.ACCESSORY_UTIL.necklacePoints
   AV2.ACCESSORY_UTIL.ribbon
   AV2.ACCESSORY_UTIL.fittedStrap

   ------------------------------------------------------------------------
   NEXT — PART 8 / 9
   ------------------------------------------------------------------------

   날개 7종
   wg_none
   wg_fairy
   wg_butterfly
   wg_angel
   wg_devil
   wg_mech
   wg_gold

   꼬리 7종
   tl_none
   tl_bunny
   tl_cat
   tl_fox
   tl_devil
   tl_dino
   tl_deer

   오라 9종
   au_none
   au_love
   au_ice
   au_fire
   au_dark
   au_rainbow
   au_gold
   au_snow
   au_speed

   총 23개 슬롯.

   애니메이션 연동:
   flap / wag / flick / rise / fall /
   orbit / spinY / opu / zap

   날개 및 꼬리의 실제 관절 피벗 구현.
   오라는 캐릭터 루트 g에 부착.
   오라당 파티클 30개 이하.

   ======================================================================== */