/* ========================================================================
   월루 컴퍼니 — AV2 CHARACTER ENGINE
   PART 2 / 4 — HAIR SYSTEM

   Three.js r128
   PART 1 코드 바로 아래에 이어 붙여 사용합니다.

   [구현 목록]
   01. hair_basic  : 기본 머리
   02. hair_buzz   : 투블럭 커트
   03. hair_pony   : 포니테일
   04. hair_bob    : 단발 펌
   05. hair_perm   : 히피 펌
   06. hair_long   : 긴 생머리
   07. hair_afro   : 아프로
   08. hair_mohawk : 모히칸
   09. hair_bun    : 똥머리
   10. hair_side   : 사이드 뱅
   11. hair_wave   : 웨이브 장발
   12. hair_bowl   : 바가지 머리
   13. hair_spiky  : 삐죽 머리
   14. hair_clown  : 무지개 피에로 가발
   15. hair_twin   : 양갈래 머리
   16. hair_slick  : 올백 포마드
   17. 여성 기본 머리 (AV2.HAIR_DEFAULT_F)

   [염색]
   one    : 단색
   tip    : 머리카락 끝부분 그라데이션
   streak : 선택된 머리카락 가닥 브릿지
   half   : +X 방향 절반 염색

   [좌표]
   머리 중심 : (0, 0, 0)
   머리 반지름 : 0.55
   얼굴 방향 : +Z

   얼굴 보호:
   +Z 방향 앞머리의 모든 정점은 y >= 0.265.
   얼굴 옆으로 내려오는 머리는 뒤쪽 반구에 배치.
   두피 연결부는 관자놀이 뒤쪽에서만 낮아지도록 설계.

   높이 제한:
   일반 헤어 : 머리 중심 기준 y <= 0.72
   아프로 / 모히칸 / 똥머리 : 예외

   모든 머리카락은 절차적 3D 메시.
   외부 이미지 / 외부 모델 / 프레임 애니메이션 없음.

   참고:
   기존 게임의 얼굴 텍스처, 모자 모델 및 렌더러를 실제로
   실행해 본 것은 아니므로 최종 착용 간섭과 삼각형 수는
   AV2.inspect 및 AV2.inspectHair로 확인해야 합니다.
   ======================================================================== */

(function () {
    "use strict";

    const T = window.THREE;
    const AV2 = window.AV2;

    if (!T || !AV2 || typeof AV2.build !== "function") {
        throw new Error(
            "AV2 Hair: Part 1 and Three.js must be loaded first."
        );
    }

    const PI = Math.PI;
    const TAU = PI * 2;

    const FACE_FLOOR = 0.265;
    const NORMAL_HEIGHT = 0.72;

    const RAINBOW = [
        "#EB535D",
        "#F28F43",
        "#F5D451",
        "#62C578",
        "#52A5DD",
        "#7764D4",
        "#D874BA"
    ];

    /* ====================================================================
       01. GENERAL UTILITIES
       ==================================================================== */

    function clamp(v, a, b) {
        return Math.max(a, Math.min(b, v));
    }

    function lerp(a, b, t) {
        return a + (b - a) * t;
    }

    function smoothstep(a, b, v) {
        const t = clamp(
            (v - a) / Math.max(0.00001, b - a),
            0,
            1
        );

        return t * t * (3 - 2 * t);
    }

    function vec(p) {
        return new T.Vector3(
            p[0],
            p[1],
            p[2]
        );
    }

    function normalizeDye(value) {
        return [
            "one",
            "tip",
            "streak",
            "half"
        ].indexOf(value) >= 0
            ? value
            : "one";
    }

    function normalizedColor(value, fallback) {
        try {
            const c = new T.Color(
                value == null ? fallback : value
            );

            return "#" + c.getHexString();
        } catch (err) {
            return fallback;
        }
    }

    function shadeColor(color, amount) {
        const c = new T.Color(color);

        c.lerp(
            new T.Color(
                amount >= 0
                    ? "#FFFFFF"
                    : "#000000"
            ),
            clamp(Math.abs(amount), 0, 1)
        );

        return "#" + c.getHexString();
    }

    /* ====================================================================
       02. HAIR CONTEXT
       ==================================================================== */

    function createHairContext(head, ch, ctx, id, options = {}) {
        const root = ctx.group(
            head,
            0, 0, 0,
            "wear_hair_head"
        );

        root.userData.hairId = id;

        const base = normalizedColor(
            ch.hair,
            "#483126"
        );

        const secondary = ch.hair2 != null
            ? normalizedColor(ch.hair2, base)
            : null;

        const H = {
            id,
            root,
            head,
            ctx,
            base,
            secondary,
            dye: secondary
                ? normalizeDye(ch.dye)
                : "one",
            rainbow: options.rainbow === true,
            maxY: options.maxY || NORMAL_HEIGHT,
            colorA: new T.Color(base),
            colorB: new T.Color(secondary || base)
        };

        if (H.rainbow) {
            H.dye = "one";
        }

        root.userData.maxHairHeight = H.maxY;
        root.userData.dye = H.dye;

        return H;
    }

    /* ====================================================================
       03. VERTEX COLOR / DYE SYSTEM
       ==================================================================== */

    function hairVertexColor(H, x, t, options = {}) {
        let c;

        if (options.color) {
            c = new T.Color(options.color);
        } else {
            c = H.colorA.clone();
        }

        if (!H.rainbow && H.secondary) {
            if (H.dye === "tip") {
                const amount = smoothstep(
                    options.tipStart == null
                        ? 0.60
                        : options.tipStart,
                    0.98,
                    t
                );

                c.lerp(
                    H.colorB,
                    amount
                );
            }

            if (H.dye === "streak" && options.streak) {
                c.lerp(
                    H.colorB,
                    options.streakStrength == null
                        ? 0.94
                        : options.streakStrength
                );
            }

            if (H.dye === "half") {
                const amount = smoothstep(
                    -0.018,
                    0.018,
                    x
                );

                c.lerp(
                    H.colorB,
                    amount
                );
            }
        }

        const tone = options.tone || 0;

        if (tone !== 0) {
            c.lerp(
                new T.Color(
                    tone > 0 ? "#FFFFFF" : "#000000"
                ),
                clamp(Math.abs(tone), 0, 0.35)
            );
        }

        return c;
    }

    function hairMaterial(H, options = {}) {
        /*
         * 파트 1의 재질 캐시 사용.
         * 일반 헤어는 vertexColors,
         * 황금 모드는 기존 ctx.mat의 황금 재질 사용.
         */

        if (H.ctx.gold) {
            return H.ctx.mat(
                shadeColor(
                    options.color || H.base,
                    options.tone || 0
                ),
                {
                    phong: true,
                    shine: 75
                }
            );
        }

        return H.ctx.mat(
            "#FFFFFF",
            {
                vertexColors: true,
                phong: true,
                shine: options.shine == null
                    ? 23
                    : options.shine,
                specular: options.specular || "#38302D"
            }
        );
    }

    function addColor(colors, c) {
        colors.push(c.r, c.g, c.b);
    }

    /* ====================================================================
       04. FACE / HEIGHT PROTECTION
       ==================================================================== */

    function protectVertex(H, p, region) {
        /*
         * front:
         * 앞머리 및 정수리용.
         * 머리카락 끝이 눈 영역으로 내려오지 않음.
         *
         * back:
         * 뒷머리, 옆머리, 포니테일, 장발용.
         * +Z 얼굴 전면에 들어오지 않음.
         */

        if (region === "front") {
            p.y = Math.max(
                FACE_FLOOR,
                p.y
            );
        }

        if (region === "back") {
            p.z = Math.min(
                -0.012,
                p.z
            );
        }

        p.y = Math.min(
            H.maxY,
            p.y
        );

        return p;
    }

    /* ====================================================================
       05. CUSTOM HAIR SHELL

       단순 SphereGeometry 반구가 아닌,
       방향별 헤어라인 높이와 볼륨이 다른 두피 연결 메시.

       실제 헤어의 형태는 아래 개별 머리카락 메시가 결정.
       이 메시의 목적은 가닥 사이로 피부가 보이지 않도록
       자연스럽게 연결하는 것입니다.
       ==================================================================== */

    function shell(H, options = {}) {
        const rx = options.rx || 0.570;
        const ry = options.ry || 0.600;
        const rz = options.rz || 0.570;

        const front = options.front == null
            ? 0.350
            : options.front;

        const back = options.back == null
            ? -0.360
            : options.back;

        const side = options.side == null
            ? 0.315
            : options.side;

        const segments = options.segments || 24;
        const rings = options.rings || 5;

        const ridges = options.ridges || 0;
        const ridgeCount = options.ridgeCount || 10;

        const colorKey = JSON.stringify([
            H.id,
            H.base,
            H.secondary,
            H.dye,
            H.rainbow,
            H.maxY,
            options
        ]);

        const geometry = H.ctx.geo(
            "av2-hair-shell:" + colorKey,
            () => {
                const positions = [];
                const colors = [];
                const indices = [];

                const stride = segments + 1;

                function hairline(theta) {
                    const angle = Math.abs(theta);

                    /*
                     * 정면과 옆면은 높은 헤어라인.
                     * 뒷머리는 관자놀이 뒤쪽부터 내려감.
                     */

                    if (angle <= 1.73) {
                        return Math.max(
                            0.290,
                            lerp(
                                front,
                                side,
                                smoothstep(0, 1.73, angle)
                            )
                        );
                    }

                    return lerp(
                        side,
                        back,
                        smoothstep(
                            1.73,
                            2.65,
                            angle
                        )
                    );
                }

                // 정수리 정점.

                positions.push(
                    0,
                    Math.min(ry, H.maxY),
                    0
                );

                addColor(
                    colors,
                    hairVertexColor(
                        H,
                        0,
                        0,
                        options
                    )
                );

                // 정수리에서 헤어라인까지의 곡면.

                for (let j = 1; j <= rings; j++) {
                    const t = j / rings;

                    for (let i = 0; i <= segments; i++) {
                        const theta =
                            -PI + TAU * i / segments;

                        const edgeY = hairline(theta);

                        const endPhi = Math.acos(
                            clamp(
                                edgeY / ry,
                                -0.97,
                                0.97
                            )
                        );

                        const phi = endPhi * t;

                        const ripple =
                            1 +
                            Math.cos(theta * ridgeCount) *
                            ridges *
                            Math.sin(phi) *
                            Math.sin(t * PI);

                        /*
                         * 끝단은 머리 구 안쪽으로 약간 들어가게 하여
                         * 피부와 헤어가 자연스럽게 접하도록 처리.
                         */

                        const edgeInset = 1 -
                            0.032 *
                            smoothstep(0.78, 1, t);

                        const x =
                            Math.sin(theta) *
                            Math.sin(phi) *
                            rx *
                            ripple *
                            edgeInset;

                        let y =
                            Math.cos(phi) *
                            ry *
                            edgeInset;

                        const z =
                            Math.cos(theta) *
                            Math.sin(phi) *
                            rz *
                            ripple *
                            edgeInset;

                        if (Math.abs(theta) <= 1.73) {
                            y = Math.max(
                                0.278,
                                y
                            );
                        }

                        y = Math.min(
                            y,
                            H.maxY
                        );

                        positions.push(x, y, z);

                        let vertexOptions = options;

                        if (H.rainbow) {
                            const paletteIndex = Math.min(
                                RAINBOW.length - 1,
                                Math.floor(
                                    i / segments *
                                    RAINBOW.length
                                )
                            );

                            vertexOptions = {
                                ...options,
                                color: RAINBOW[paletteIndex]
                            };
                        }

                        addColor(
                            colors,
                            hairVertexColor(
                                H,
                                x,
                                t,
                                vertexOptions
                            )
                        );
                    }
                }

                // 정수리 삼각형 팬.

                for (let i = 0; i < segments; i++) {
                    indices.push(
                        0,
                        1 + i,
                        2 + i
                    );
                }

                // 나머지 곡면.

                for (let j = 0; j < rings - 1; j++) {
                    const row = 1 + j * stride;
                    const next = row + stride;

                    for (let i = 0; i < segments; i++) {
                        const a = row + i;
                        const b = a + 1;
                        const c = next + i;
                        const d = c + 1;

                        indices.push(
                            a, c, b,
                            b, c, d
                        );
                    }
                }

                const geometry = new T.BufferGeometry();

                geometry.setAttribute(
                    "position",
                    new T.Float32BufferAttribute(
                        positions,
                        3
                    )
                );

                geometry.setAttribute(
                    "color",
                    new T.Float32BufferAttribute(
                        colors,
                        3
                    )
                );

                geometry.setIndex(indices);
                geometry.computeVertexNormals();

                // 뒷면 연결부 노멀 보정.

                const normals = geometry.attributes.normal;

                for (let j = 0; j < rings; j++) {
                    const a = 1 + j * stride;
                    const b = a + segments;

                    const normal = new T.Vector3(
                        normals.getX(a) + normals.getX(b),
                        normals.getY(a) + normals.getY(b),
                        normals.getZ(a) + normals.getZ(b)
                    ).normalize();

                    normals.setXYZ(
                        a,
                        normal.x,
                        normal.y,
                        normal.z
                    );

                    normals.setXYZ(
                        b,
                        normal.x,
                        normal.y,
                        normal.z
                    );
                }

                normals.needsUpdate = true;

                geometry.computeBoundingSphere();

                return geometry;
            }
        );

        const mesh = H.ctx.mesh(
            H.root,
            geometry,
            hairMaterial(H, options)
        );

        mesh.name = "hair_scalp_connection";

        return mesh;
    }

    /* ====================================================================
       06. CUSTOM HAIR LOCK

       머리카락 한 가닥 또는 묶음을 만드는 핵심 모델러.

       입력 노드:
       [x, y, z, widthRadius, depthRadius]

       각 노드를 CatmullRom 곡선으로 연결.
       단면은 원형이 아닌 타원형.
       뿌리, 중간 볼륨, 끝부분 두께를 개별 조절.

       단순 Sphere / Cylinder 반복이 아니라
       실제 흐르는 머리카락의 곡면을 생성합니다.
       ==================================================================== */

    function lock(H, nodes, options = {}) {
        if (!nodes || nodes.length < 2) {
            return null;
        }

        const region = options.region || "front";

        const segments = Math.max(
            3,
            options.segments || 5
        );

        const sides = Math.max(
            4,
            options.sides || 6
        );

        const reference = options.normal ||
            (
                region === "back"
                    ? [0, 0, -1]
                    : [0, 0, 1]
            );

        const key = JSON.stringify([
            H.id,
            H.base,
            H.secondary,
            H.dye,
            H.rainbow,
            H.maxY,
            nodes,
            options
        ]);

        const geometry = H.ctx.geo(
            "av2-hair-lock:" + key,
            () => {
                const points = nodes.map(vec);

                const curve = points.length > 2
                    ? new T.CatmullRomCurve3(
                        points,
                        false,
                        "centripetal"
                    )
                    : null;

                const preferredNormal = vec(reference)
                    .normalize();

                const positions = [];
                const colors = [];
                const indices = [];

                const stride = sides + 1;

                let previousWidth = null;

                function pointAt(t) {
                    if (curve) {
                        return curve.getPoint(
                            clamp(t, 0, 1)
                        );
                    }

                    return points[0]
                        .clone()
                        .lerp(
                            points[1],
                            clamp(t, 0, 1)
                        );
                }

                function radiusAt(t, index) {
                    const f =
                        clamp(t, 0, 1) *
                        (nodes.length - 1);

                    const a = Math.min(
                        nodes.length - 2,
                        Math.floor(f)
                    );

                    const b = a + 1;

                    return Math.max(
                        0.0015,
                        lerp(
                            nodes[a][index],
                            nodes[b][index],
                            f - a
                        )
                    );
                }

                for (let j = 0; j <= segments; j++) {
                    const t = j / segments;

                    const center = pointAt(t);

                    const tangent = pointAt(
                        Math.min(1, t + 0.003)
                    ).sub(
                        pointAt(
                            Math.max(0, t - 0.003)
                        )
                    ).normalize();

                    if (tangent.lengthSq() < 0.000001) {
                        tangent.set(0, -1, 0);
                    }

                    let n = preferredNormal.clone();

                    if (
                        Math.abs(
                            n.dot(tangent)
                        ) > 0.94
                    ) {
                        n = new T.Vector3(
                            1, 0, 0
                        );

                        if (
                            Math.abs(
                                n.dot(tangent)
                            ) > 0.94
                        ) {
                            n.set(0, 1, 0);
                        }
                    }

                    let widthAxis = n
                        .clone()
                        .cross(tangent)
                        .normalize();

                    /*
                     * 진행 방향이 바뀔 때 타원 단면이
                     * 갑자기 180도 뒤집히는 현상 방지.
                     */

                    if (
                        previousWidth &&
                        widthAxis.dot(previousWidth) < 0
                    ) {
                        widthAxis.negate();
                    }

                    previousWidth = widthAxis.clone();

                    const depthAxis = tangent
                        .clone()
                        .cross(widthAxis)
                        .normalize();

                    const twist =
                        (options.twist || 0) * t;

                    if (twist) {
                        widthAxis.applyAxisAngle(
                            tangent,
                            twist
                        );

                        depthAxis.applyAxisAngle(
                            tangent,
                            twist
                        );
                    }

                    const w = radiusAt(t, 3);
                    const d = radiusAt(t, 4);

                    for (let i = 0; i <= sides; i++) {
                        const a =
                            TAU * i / sides;

                        /*
                         * 단면에 아주 약한 굴곡을 부여해
                         * 플라스틱 원통 같은 느낌 제거.
                         */

                        const groove =
                            1 +
                            Math.cos(a * 3) *
                            (options.groove || 0.025);

                        const p = center
                            .clone()
                            .addScaledVector(
                                widthAxis,
                                Math.cos(a) *
                                w *
                                groove
                            )
                            .addScaledVector(
                                depthAxis,
                                Math.sin(a) *
                                d *
                                groove
                            );

                        protectVertex(
                            H,
                            p,
                            region
                        );

                        positions.push(
                            p.x,
                            p.y,
                            p.z
                        );

                        const subtleTone =
                            (options.tone || 0) +
                            Math.sin(a) * 0.025;

                        addColor(
                            colors,
                            hairVertexColor(
                                H,
                                p.x,
                                t,
                                {
                                    ...options,
                                    tone: subtleTone
                                }
                            )
                        );
                    }
                }

                // 곡면 연결.

                for (let j = 0; j < segments; j++) {
                    const row = j * stride;
                    const next = row + stride;

                    for (let i = 0; i < sides; i++) {
                        const a = row + i;
                        const b = a + 1;
                        const c = next + i;
                        const d = c + 1;

                        indices.push(
                            a, b, d,
                            a, d, c
                        );
                    }
                }

                // 뿌리 / 머리카락 끝 마감.

                function cap(t, row, isEnd) {
                    const p = protectVertex(
                        H,
                        pointAt(t),
                        region
                    );

                    const centerIndex =
                        positions.length / 3;

                    positions.push(
                        p.x,
                        p.y,
                        p.z
                    );

                    addColor(
                        colors,
                        hairVertexColor(
                            H,
                            p.x,
                            t,
                            options
                        )
                    );

                    for (let i = 0; i < sides; i++) {
                        if (isEnd) {
                            indices.push(
                                centerIndex,
                                row + i,
                                row + i + 1
                            );
                        } else {
                            indices.push(
                                centerIndex,
                                row + i + 1,
                                row + i
                            );
                        }
                    }
                }

                cap(0, 0, false);

                cap(
                    1,
                    segments * stride,
                    true
                );

                const geometry = new T.BufferGeometry();

                geometry.setAttribute(
                    "position",
                    new T.Float32BufferAttribute(
                        positions,
                        3
                    )
                );

                geometry.setAttribute(
                    "color",
                    new T.Float32BufferAttribute(
                        colors,
                        3
                    )
                );

                geometry.setIndex(indices);
                geometry.computeVertexNormals();

                // 단면 UV 연결부에 해당하는 정점의 노멀 통합.

                const normals = geometry.attributes.normal;

                for (let j = 0; j <= segments; j++) {
                    const a = j * stride;
                    const b = a + sides;

                    const normal = new T.Vector3(
                        normals.getX(a) + normals.getX(b),
                        normals.getY(a) + normals.getY(b),
                        normals.getZ(a) + normals.getZ(b)
                    ).normalize();

                    normals.setXYZ(
                        a,
                        normal.x,
                        normal.y,
                        normal.z
                    );

                    normals.setXYZ(
                        b,
                        normal.x,
                        normal.y,
                        normal.z
                    );
                }

                normals.needsUpdate = true;

                geometry.computeBoundingSphere();

                return geometry;
            }
        );

        const mesh = H.ctx.mesh(
            H.root,
            geometry,
            hairMaterial(H, options)
        );

        mesh.name =
            options.name ||
            "hair_lock";

        mesh.userData.hairRegion = region;

        return mesh;
    }

    /* ====================================================================
       07. LOCK SHORTCUTS
       ==================================================================== */

    function F(H, nodes, options = {}) {
        return lock(
            H,
            nodes,
            {
                region: "front",
                normal: [0, 0, 1],
                ...options
            }
        );
    }

    function B(H, nodes, options = {}) {
        return lock(
            H,
            nodes,
            {
                region: "back",
                normal: [0, 0, -1],
                ...options
            }
        );
    }

    function mirror(nodes, side) {
        return nodes.map(p => [
            p[0] * side,
            p[1],
            p[2],
            p[3],
            p[4]
        ]);
    }

    /*
     * 둥근 컬 뭉치.
     * 타원형 스윕 메시를 사용하기 때문에
     * 단순 구체보다 뿌리와 끝의 방향성이 살아 있습니다.
     */

    function puff(
        H,
        x, y, z,
        rx, ry, rz,
        options = {}
    ) {
        const region =
            options.region ||
            (z < -0.06 ? "back" : "front");

        const bend = options.bend || 0;

        return lock(
            H,
            [
                [
                    x - bend * 0.25,
                    y + ry * 0.87,
                    z,
                    rx * 0.12,
                    rz * 0.16
                ],
                [
                    x - bend * 0.10,
                    y + ry * 0.42,
                    z,
                    rx * 0.88,
                    rz * 0.86
                ],
                [
                    x + bend * 0.15,
                    y - ry * 0.12,
                    z,
                    rx,
                    rz
                ],
                [
                    x + bend,
                    y - ry * 0.89,
                    z,
                    rx * 0.14,
                    rz * 0.14
                ]
            ],
            {
                region,
                segments: 5,
                sides: 7,
                normal: region === "back"
                    ? [0, 0, -1]
                    : [0, 0, 1],
                ...options
            }
        );
    }

    /*
     * C자 / S자 컬.
     * 히피 펌, 웨이브, 피에로 가발 등에 사용.
     */

    function curl(
        H,
        x, y, z,
        size,
        direction,
        options = {}
    ) {
        const s = size;
        const d = direction || 1;

        const region =
            options.region ||
            (z < -0.06 ? "back" : "front");

        const dz = region === "back"
            ? -1
            : 1;

        return lock(
            H,
            [
                [
                    x - d * s * 0.12,
                    y + s * 0.55,
                    z,
                    s * 0.29,
                    s * 0.24
                ],
                [
                    x + d * s * 0.43,
                    y + s * 0.25,
                    z + dz * s * 0.19,
                    s * 0.35,
                    s * 0.32
                ],
                [
                    x + d * s * 0.46,
                    y - s * 0.22,
                    z + dz * s * 0.22,
                    s * 0.32,
                    s * 0.30
                ],
                [
                    x + d * s * 0.03,
                    y - s * 0.42,
                    z + dz * s * 0.27,
                    s * 0.26,
                    s * 0.24
                ],
                [
                    x - d * s * 0.25,
                    y - s * 0.10,
                    z + dz * s * 0.34,
                    s * 0.055,
                    s * 0.045
                ]
            ],
            {
                region,
                segments: 6,
                sides: 6,
                groove: 0.045,
                ...options
            }
        );
    }

    function hairTie(
        H,
        x, y, z,
        rx, ry, rz,
        color = "#35313B"
    ) {
        return H.ctx.ell(
            H.root,
            color,
            x, y, z,
            rx, ry, rz,
            9, 5,
            {
                phong: true,
                shine: 18
            }
        );
    }

    /* ====================================================================
       08. COMMON SIDE HAIR
       ==================================================================== */

    function shortSides(H, options = {}) {
        [-1, 1].forEach(s => {
            B(
                H,
                mirror(
                    [
                        [0.405, 0.365, -0.145, 0.090, 0.057],
                        [0.535, 0.178, -0.125, 0.085, 0.058],
                        [0.549, -0.035, -0.145, 0.067, 0.043],
                        [0.487, -0.205, -0.230, 0.012, 0.010]
                    ],
                    s
                ),
                {
                    tone: -0.09,
                    ...options
                }
            );
        });
    }

    function sweptBackSides(H, options = {}) {
        [-1, 1].forEach(s => {
            B(
                H,
                mirror(
                    [
                        [0.425, 0.405, -0.075, 0.080, 0.045],
                        [0.548, 0.225, -0.125, 0.091, 0.057],
                        [0.525, 0.030, -0.270, 0.084, 0.060],
                        [0.405, -0.105, -0.410, 0.017, 0.012]
                    ],
                    s
                ),
                {
                    tone: -0.045,
                    ...options
                }
            );
        });
    }

    /* ====================================================================
       09. HAIR STYLE 01 — 기본 머리
       자연스러운 남성 숏헤어
       ==================================================================== */

    function hair_basic(head, ch, ctx) {
        const H = createHairContext(
            head, ch, ctx,
            "hair_basic"
        );

        shell(H, {
            rx: 0.572,
            ry: 0.595,
            rz: 0.570,
            front: 0.360,
            side: 0.330,
            back: -0.345,
            tone: -0.075,
            ridges: 0.012
        });

        // 왼쪽에서 오른쪽으로 흐르는 자연스러운 앞머리.

        F(H, [
            [-0.300, 0.496, 0.205, 0.055, 0.044],
            [-0.323, 0.433, 0.360, 0.117, 0.062],
            [-0.295, 0.337, 0.445, 0.077, 0.047],
            [-0.220, 0.286, 0.468, 0.005, 0.005]
        ], {
            tone: 0.025
        });

        F(H, [
            [-0.190, 0.565, 0.150, 0.072, 0.045],
            [-0.170, 0.500, 0.350, 0.128, 0.076],
            [-0.087, 0.388, 0.463, 0.110, 0.059],
            [0.010, 0.290, 0.486, 0.006, 0.004]
        ], {
            streak: true,
            tone: 0.050
        });

        F(H, [
            [-0.020, 0.590, 0.085, 0.060, 0.050],
            [0.055, 0.535, 0.320, 0.120, 0.073],
            [0.160, 0.404, 0.445, 0.104, 0.060],
            [0.239, 0.297, 0.432, 0.005, 0.004]
        ], {
            tone: 0.018
        });

        F(H, [
            [0.170, 0.555, 0.100, 0.059, 0.045],
            [0.290, 0.465, 0.280, 0.106, 0.064],
            [0.389, 0.350, 0.355, 0.071, 0.047],
            [0.410, 0.282, 0.305, 0.006, 0.005]
        ], {
            tone: -0.025
        });

        shortSides(H);

        // 뒤통수에 겹치는 두 개의 머리카락 묶음.

        [-1, 1].forEach(s => {
            B(H, mirror([
                [0.130, 0.505, -0.220, 0.080, 0.040],
                [0.240, 0.310, -0.475, 0.140, 0.060],
                [0.210, 0.060, -0.550, 0.120, 0.040],
                [0.160, -0.300, -0.460, 0.010, 0.010]
            ], s), {
                tone: -0.035
            });
        });
    }

    /* ====================================================================
       10. HAIR STYLE 02 — 투블럭 커트
       짧게 정리된 옆머리 + 볼륨 있는 윗머리
       ==================================================================== */

    function hair_buzz(head, ch, ctx) {
        const H = createHairContext(
            head, ch, ctx,
            "hair_buzz"
        );

        // 짧게 깎은 언더컷 영역.

        shell(H, {
            rx: 0.556,
            ry: 0.562,
            rz: 0.557,
            front: 0.415,
            side: 0.320,
            back: -0.285,
            tone: -0.24,
            rings: 5,
            segments: 24
        });

        // 투블럭 윗머리.

        shell(H, {
            rx: 0.564,
            ry: 0.618,
            rz: 0.563,
            front: 0.390,
            side: 0.360,
            back: 0.095,
            tone: -0.045,
            rings: 4
        });

        const rows = [
            [-0.305, -0.230, -0.140],
            [-0.160, -0.060, 0.030],
            [0.005, 0.110, 0.200],
            [0.175, 0.275, 0.345]
        ];

        rows.forEach((p, i) => {
            F(H, [
                [
                    p[0],
                    0.557,
                    -0.090,
                    0.048,
                    0.038
                ],
                [
                    p[0] * 0.90,
                    0.630 - Math.abs(p[0]) * 0.16,
                    0.120,
                    0.092,
                    0.045
                ],
                [
                    p[1],
                    0.484,
                    0.370,
                    0.094,
                    0.056
                ],
                [
                    p[2],
                    0.344,
                    0.455 - Math.abs(p[2]) * 0.20,
                    0.008,
                    0.005
                ]
            ], {
                streak: i === 1,
                tone: i % 2 ? 0.015 : -0.025,
                segments: 6
            });
        });

        [-1, 1].forEach(s => {
            B(H, mirror([
                [0.190, 0.565, -0.180, 0.085, 0.037],
                [0.285, 0.405, -0.420, 0.118, 0.059],
                [0.285, 0.215, -0.475, 0.030, 0.018]
            ], s), {
                tone: -0.025
            });
        });
    }

    /* ====================================================================
       11. HAIR STYLE 03 — 포니테일
       뒤로 빗어 넘긴 머리 + 묶인 꼬리
       ==================================================================== */

    function hair_pony(head, ch, ctx) {
        const H = createHairContext(
            head, ch, ctx,
            "hair_pony"
        );

        shell(H, {
            ry: 0.595,
            rx: 0.565,
            rz: 0.575,
            front: 0.390,
            side: 0.345,
            back: -0.355,
            tone: -0.07
        });

        // 가르마와 뒤로 넘긴 윗머리.

        [-1, 1].forEach(s => {
            F(H, mirror([
                [0.045, 0.570, 0.170, 0.045, 0.040],
                [0.165, 0.530, 0.320, 0.128, 0.061],
                [0.350, 0.395, 0.320, 0.114, 0.054],
                [0.468, 0.290, 0.200, 0.012, 0.007]
            ], s), {
                streak: s === 1,
                tone: 0.035
            });

            B(H, mirror([
                [0.365, 0.380, -0.130, 0.100, 0.045],
                [0.480, 0.140, -0.300, 0.110, 0.054],
                [0.305, 0.020, -0.490, 0.093, 0.045],
                [0.020, 0.075, -0.595, 0.025, 0.019]
            ], s), {
                tone: -0.02
            });
        });

        // 중앙 포니테일 묶음.

        B(H, [
            [0.000, 0.100, -0.550, 0.105, 0.080],
            [0.000, 0.140, -0.680, 0.125, 0.100],
            [0.000, -0.050, -0.785, 0.151, 0.115],
            [0.025, -0.300, -0.790, 0.132, 0.100],
            [0.080, -0.585, -0.710, 0.020, 0.018]
        ], {
            segments: 8,
            sides: 8,
            tone: -0.01
        });

        // 꼬리의 좌우 가닥.

        [-1, 1].forEach(s => {
            B(H, mirror([
                [0.045, 0.090, -0.645, 0.050, 0.040],
                [0.095, -0.100, -0.780, 0.082, 0.047],
                [0.110, -0.340, -0.765, 0.061, 0.045],
                [0.075, -0.525, -0.715, 0.005, 0.005]
            ], s), {
                streak: s === 1,
                tone: s === 1 ? 0.045 : -0.055,
                segments: 6
            });
        });

        const tie = hairTie(
            H,
            0,
            0.105,
            -0.625,
            0.128,
            0.112,
            0.045,
            "#36313A"
        );

        tie.rotation.x = 0.18;
    }

    /* ====================================================================
       12. HAIR STYLE 04 — 단발 펌
       둥근 단발 실루엣 + 안쪽으로 말리는 끝
       ==================================================================== */

    function hair_bob(head, ch, ctx) {
        const H = createHairContext(
            head, ch, ctx,
            "hair_bob"
        );

        shell(H, {
            rx: 0.585,
            ry: 0.610,
            rz: 0.585,
            front: 0.350,
            side: 0.320,
            back: -0.435,
            tone: -0.075
        });

        // 가르마.

        F(H, [
            [-0.145, 0.590, 0.100, 0.075, 0.040],
            [-0.245, 0.520, 0.290, 0.152, 0.075],
            [-0.335, 0.408, 0.385, 0.125, 0.064],
            [-0.465, 0.270, 0.250, 0.010, 0.009]
        ], {
            tone: 0.025
        });

        F(H, [
            [-0.120, 0.590, 0.100, 0.060, 0.038],
            [0.060, 0.560, 0.280, 0.150, 0.072],
            [0.265, 0.435, 0.415, 0.145, 0.058],
            [0.450, 0.280, 0.265, 0.012, 0.008]
        ], {
            streak: true,
            tone: 0.045
        });

        // 볼 옆과 턱 근처의 C컬.

        [-1, 1].forEach(s => {
            B(H, mirror([
                [0.360, 0.455, -0.085, 0.070, 0.055],
                [0.535, 0.225, -0.115, 0.125, 0.100],
                [0.565, -0.080, -0.130, 0.142, 0.102],
                [0.555, -0.315, -0.175, 0.127, 0.085],
                [0.445, -0.425, -0.180, 0.030, 0.025]
            ], s), {
                segments: 7,
                sides: 8,
                tone: 0.015,
                streak: s === -1
            });

            B(H, mirror([
                [0.220, 0.450, -0.300, 0.070, 0.045],
                [0.380, 0.155, -0.465, 0.141, 0.077],
                [0.405, -0.180, -0.430, 0.140, 0.092],
                [0.320, -0.430, -0.365, 0.035, 0.021]
            ], s), {
                segments: 6,
                tone: -0.045
            });
        });

        B(H, [
            [0, 0.410, -0.440, 0.135, 0.050],
            [0, 0.050, -0.570, 0.190, 0.065],
            [0, -0.300, -0.500, 0.215, 0.080],
            [0, -0.450, -0.380, 0.070, 0.032]
        ], {
            sides: 8,
            segments: 6,
            tone: -0.025
        });
    }

    /* ====================================================================
       13. HAIR STYLE 05 — 히피 펌
       작게 굽이치는 컬 + 자연스러운 부피감
       ==================================================================== */

    function hair_perm(head, ch, ctx) {
        const H = createHairContext(
            head, ch, ctx,
            "hair_perm"
        );

        shell(H, {
            rx: 0.580,
            ry: 0.600,
            rz: 0.580,
            front: 0.365,
            side: 0.335,
            back: -0.420,
            ridges: 0.025,
            ridgeCount: 9,
            tone: -0.13
        });

        // 정수리의 굵은 컬 묶음.

        const crown = [
            [-0.320, 0.505, 0.145, 0.145],
            [-0.105, 0.600, 0.120, 0.150],
            [0.125, 0.600, 0.120, 0.155],
            [0.330, 0.500, 0.135, 0.145],
            [-0.240, 0.530, -0.230, 0.170],
            [0.000, 0.590, -0.260, 0.155],
            [0.250, 0.525, -0.230, 0.165]
        ];

        crown.forEach((p, i) => {
            curl(
                H,
                p[0], p[1], p[2],
                p[3],
                i % 2 ? -1 : 1,
                {
                    streak: i === 2,
                    tone: i % 2 ? 0.015 : -0.035,
                    segments: 6
                }
            );
        });

        // 이마 앞에서 말리는 앞머리.

        [
            [-0.345, 0.360, 0.390, 0.145],
            [-0.120, 0.410, 0.500, 0.150],
            [0.115, 0.415, 0.490, 0.155],
            [0.335, 0.355, 0.395, 0.140]
        ].forEach((p, i) => {
            curl(
                H,
                p[0], p[1], p[2],
                p[3],
                i % 2 ? -1 : 1,
                {
                    region: "front",
                    streak: i === 1,
                    tone: 0.025
                }
            );
        });

        // 귀 뒤로 내려가는 작은 펌.

        [-1, 1].forEach(s => {
            [
                [0.500, 0.220, -0.190, 0.175],
                [0.540, -0.005, -0.190, 0.180],
                [0.490, -0.235, -0.235, 0.170],
                [0.315, -0.380, -0.380, 0.135]
            ].forEach((p, i) => {
                curl(
                    H,
                    p[0] * s,
                    p[1],
                    p[2],
                    p[3],
                    i % 2 ? -s : s,
                    {
                        region: "back",
                        streak: s === 1 && i === 2,
                        tone: -0.01,
                        segments: 5
                    }
                );
            });
        });

        // 뒤통수의 볼륨.

        puff(
            H,
            0, 0.010, -0.535,
            0.205, 0.365, 0.105,
            {
                region: "back",
                tone: -0.065
            }
        );
    }

    /* ====================================================================
       14. HAIR STYLE 06 — 긴 생머리
       정돈된 가르마 + 길고 곧은 머리카락
       ==================================================================== */

    function hair_long(head, ch, ctx) {
        const H = createHairContext(
            head, ch, ctx,
            "hair_long"
        );

        shell(H, {
            rx: 0.575,
            ry: 0.598,
            rz: 0.580,
            front: 0.405,
            side: 0.330,
            back: -0.445,
            tone: -0.07
        });

        // 중앙 가르마.

        [-1, 1].forEach(s => {
            F(H, mirror([
                [0.028, 0.585, 0.090, 0.034, 0.032],
                [0.135, 0.550, 0.275, 0.125, 0.048],
                [0.325, 0.430, 0.335, 0.137, 0.054],
                [0.495, 0.278, 0.180, 0.014, 0.007]
            ], s), {
                tone: 0.035,
                streak: s === 1,
                segments: 6
            });

            // 바깥쪽 긴 머리카락.

            B(H, mirror([
                [0.340, 0.450, -0.080, 0.075, 0.045],
                [0.520, 0.210, -0.130, 0.130, 0.072],
                [0.560, -0.220, -0.170, 0.145, 0.075],
                [0.535, -0.680, -0.210, 0.125, 0.065],
                [0.500, -1.050, -0.255, 0.045, 0.032],
                [0.465, -1.115, -0.245, 0.006, 0.005]
            ], s), {
                segments: 9,
                sides: 8,
                tone: 0.02,
                streak: s === 1
            });

            // 뒤쪽 두 번째 레이어.

            B(H, mirror([
                [0.205, 0.460, -0.310, 0.080, 0.040],
                [0.365, 0.110, -0.490, 0.155, 0.073],
                [0.385, -0.350, -0.495, 0.165, 0.078],
                [0.340, -0.795, -0.490, 0.145, 0.073],
                [0.295, -1.160, -0.440, 0.012, 0.008]
            ], s), {
                segments: 8,
                sides: 7,
                tone: -0.035
            });

            // 안쪽 얇은 가닥.

            B(H, mirror([
                [0.095, 0.450, -0.400, 0.065, 0.032],
                [0.140, -0.050, -0.575, 0.145, 0.045],
                [0.165, -0.550, -0.560, 0.145, 0.062],
                [0.125, -1.190, -0.485, 0.009, 0.007]
            ], s), {
                segments: 7,
                tone: -0.07,
                streak: s === -1
            });
        });
    }

    /* ====================================================================
       15. HAIR STYLE 07 — 아프로
       풍성한 컬 덩어리 + 둥글고 큰 실루엣
       높이 제한 예외
       ==================================================================== */

    function hair_afro(head, ch, ctx) {
        const H = createHairContext(
            head, ch, ctx,
            "hair_afro",
            {
                maxY: 0.98
            }
        );

        shell(H, {
            rx: 0.690,
            ry: 0.785,
            rz: 0.655,
            front: 0.390,
            side: 0.350,
            back: -0.350,
            ridges: 0.035,
            ridgeCount: 11,
            tone: -0.11
        });

        // 둥근 아프로 외곽을 이루는 컬 덩어리.

        const blobs = [
            [-0.440, 0.545, 0.180, 0.210],
            [-0.235, 0.715, 0.195, 0.210],
            [0.000, 0.770, 0.120, 0.220],
            [0.245, 0.715, 0.175, 0.215],
            [0.440, 0.535, 0.170, 0.205],

            [-0.425, 0.390, 0.360, 0.185],
            [-0.185, 0.480, 0.490, 0.190],
            [0.075, 0.465, 0.510, 0.200],
            [0.330, 0.390, 0.400, 0.195],

            [-0.480, 0.410, -0.240, 0.220],
            [0.480, 0.410, -0.240, 0.220],
            [-0.600, 0.130, -0.140, 0.205],
            [0.600, 0.130, -0.140, 0.205],

            [-0.360, 0.580, -0.440, 0.200],
            [0.000, 0.670, -0.450, 0.230],
            [0.360, 0.580, -0.440, 0.200],

            [-0.380, 0.055, -0.480, 0.230],
            [0.380, 0.055, -0.480, 0.230],
            [0.000, 0.180, -0.610, 0.250]
        ];

        blobs.forEach((p, i) => {
            const s = p[3];

            puff(
                H,
                p[0], p[1], p[2],
                s,
                s * 0.91,
                s * 0.88,
                {
                    tone: (i % 4 - 1.5) * 0.023,
                    streak: i === 2 || i === 7,
                    groove: 0.07,
                    shine: 12,
                    bend: i % 2
                        ? s * 0.12
                        : -s * 0.12
                }
            );
        });

        // 앞쪽의 작은 실제 컬 디테일.

        [
            [-0.350, 0.455, 0.515],
            [-0.075, 0.530, 0.625],
            [0.205, 0.490, 0.585]
        ].forEach((p, i) => {
            curl(
                H,
                p[0], p[1], p[2],
                0.115,
                i % 2 ? -1 : 1,
                {
                    tone: 0.025,
                    streak: i === 1,
                    segments: 5,
                    sides: 5
                }
            );
        });
    }

    /* ====================================================================
       16. HAIR STYLE 08 — 모히칸
       짧은 옆머리 + 중앙의 세워진 머리카락
       높이 제한 예외
       ==================================================================== */

    function hair_mohawk(head, ch, ctx) {
        const H = createHairContext(
            head, ch, ctx,
            "hair_mohawk",
            {
                maxY: 1.02
            }
        );

        // 짧게 깎인 양옆.

        shell(H, {
            rx: 0.555,
            ry: 0.560,
            rz: 0.555,
            front: 0.425,
            side: 0.335,
            back: -0.260,
            tone: -0.29,
            segments: 20,
            rings: 4
        });

        const spikes = [
            {
                z: 0.385,
                y: 0.415,
                top: 0.790,
                tipZ: 0.465
            },
            {
                z: 0.220,
                y: 0.510,
                top: 0.935,
                tipZ: 0.255
            },
            {
                z: 0.030,
                y: 0.550,
                top: 0.995,
                tipZ: 0.015
            },
            {
                z: -0.160,
                y: 0.530,
                top: 0.940,
                tipZ: -0.230
            },
            {
                z: -0.340,
                y: 0.430,
                top: 0.810,
                tipZ: -0.465
            },
            {
                z: -0.475,
                y: 0.255,
                top: 0.620,
                tipZ: -0.600
            }
        ];

        spikes.forEach((p, i) => {
            F(H, [
                [
                    0,
                    p.y,
                    p.z,
                    0.115,
                    0.110
                ],
                [
                    (i % 2 ? -1 : 1) * 0.025,
                    lerp(p.y, p.top, 0.38),
                    lerp(p.z, p.tipZ, 0.35),
                    0.132,
                    0.105
                ],
                [
                    0.025,
                    lerp(p.y, p.top, 0.73),
                    lerp(p.z, p.tipZ, 0.75),
                    0.075,
                    0.060
                ],
                [
                    0.008,
                    p.top,
                    p.tipZ,
                    0.003,
                    0.003
                ]
            ], {
                segments: 6,
                sides: 7,
                streak: i === 1 || i === 3,
                tone: i % 2 ? 0.035 : -0.015,
                name: "mohawk_spike"
            });
        });

        // 뒷목 방향으로 짧아지는 가닥.

        B(H, [
            [0, 0.280, -0.510, 0.105, 0.045],
            [0, 0.080, -0.575, 0.103, 0.050],
            [0, -0.205, -0.530, 0.055, 0.035],
            [0, -0.355, -0.425, 0.004, 0.004]
        ], {
            tone: -0.045
        });
    }

    /* ====================================================================
       17. HAIR STYLE 09 — 똥머리
       자연스럽게 모아 올린 머리 + 둥근 번
       높이 제한 예외
       ==================================================================== */

    function hair_bun(head, ch, ctx) {
        const H = createHairContext(
            head, ch, ctx,
            "hair_bun",
            {
                maxY: 1.03
            }
        );

        shell(H, {
            rx: 0.572,
            ry: 0.595,
            rz: 0.575,
            front: 0.390,
            side: 0.335,
            back: -0.365,
            tone: -0.06
        });

        // 앞머리에서 정수리로 올라가는 결.

        [-1, 1].forEach(s => {
            F(H, mirror([
                [0.430, 0.300, 0.275, 0.032, 0.021],
                [0.300, 0.460, 0.320, 0.104, 0.051],
                [0.150, 0.565, 0.200, 0.120, 0.052],
                [0.055, 0.625, -0.070, 0.025, 0.021]
            ], s), {
                streak: s === 1,
                tone: 0.035,
                segments: 6
            });

            B(H, mirror([
                [0.300, -0.270, -0.390, 0.050, 0.025],
                [0.410, 0.005, -0.420, 0.115, 0.054],
                [0.280, 0.335, -0.440, 0.120, 0.052],
                [0.080, 0.570, -0.315, 0.034, 0.024]
            ], s), {
                tone: -0.025
            });
        });

        // 번 코어.

        puff(
            H,
            0, 0.740, -0.260,
            0.232, 0.220, 0.205,
            {
                region: "back",
                tone: -0.025,
                segments: 7,
                sides: 9
            }
        );

        // 실제 머리카락이 감겨 있는 듯한 나선형 덩어리.

        for (let k = 0; k < 3; k++) {
            const nodes = [];

            const phase =
                k * TAU / 3;

            for (let i = 0; i < 7; i++) {
                const t = i / 6;

                const a =
                    phase +
                    t * PI * 1.35;

                const r =
                    0.185 *
                    (1 - t * 0.30);

                nodes.push([
                    Math.cos(a) * r,
                    0.655 + t * 0.240,
                    -0.265 + Math.sin(a) * r,
                    lerp(0.060, 0.008, t),
                    lerp(0.052, 0.006, t)
                ]);
            }

            B(H, nodes, {
                normal: [0, 1, 0],
                segments: 8,
                sides: 6,
                tone: k === 1 ? 0.045 : 0.005,
                streak: k === 1,
                groove: 0.045
            });
        }

        // 머리끈.

        hairTie(
            H,
            0,
            0.595,
            -0.270,
            0.142,
            0.042,
            0.135,
            "#47333E"
        );

        // 귀 뒤의 짧게 빠진 잔머리.

        [-1, 1].forEach(s => {
            B(H, mirror([
                [0.500, 0.170, -0.115, 0.030, 0.020],
                [0.545, -0.055, -0.075, 0.028, 0.019],
                [0.510, -0.235, -0.120, 0.004, 0.003]
            ], s), {
                tone: 0.015
            });
        });
    }

    /* ====================================================================
       18. HAIR STYLE 10 — 사이드 뱅
       비대칭 가르마 + 한쪽으로 흐르는 앞머리
       ==================================================================== */

    function hair_side(head, ch, ctx) {
        const H = createHairContext(
            head, ch, ctx,
            "hair_side"
        );

        shell(H, {
            rx: 0.580,
            ry: 0.605,
            rz: 0.580,
            front: 0.365,
            side: 0.325,
            back: -0.360,
            tone: -0.08
        });

        // 짧게 정돈된 왼쪽.

        F(H, [
            [-0.240, 0.550, 0.100, 0.060, 0.034],
            [-0.380, 0.430, 0.250, 0.103, 0.050],
            [-0.435, 0.285, 0.300, 0.015, 0.008]
        ], {
            tone: -0.035
        });

        // 두꺼운 비대칭 앞머리 4개.

        F(H, [
            [-0.220, 0.560, 0.125, 0.070, 0.045],
            [-0.140, 0.515, 0.360, 0.140, 0.081],
            [0.070, 0.420, 0.500, 0.138, 0.070],
            [0.355, 0.275, 0.370, 0.007, 0.006]
        ], {
            tone: 0.040,
            streak: true,
            segments: 7,
            sides: 7
        });

        F(H, [
            [-0.180, 0.600, 0.020, 0.065, 0.035],
            [0.020, 0.565, 0.295, 0.145, 0.062],
            [0.265, 0.450, 0.400, 0.145, 0.070],
            [0.510, 0.275, 0.165, 0.006, 0.005]
        ], {
            tone: 0.015,
            segments: 7
        });

        F(H, [
            [-0.070, 0.610, -0.030, 0.060, 0.032],
            [0.170, 0.580, 0.120, 0.125, 0.055],
            [0.365, 0.445, 0.240, 0.112, 0.062],
            [0.540, 0.290, 0.050, 0.008, 0.006]
        ], {
            tone: 0.055
        });

        F(H, [
            [-0.320, 0.470, 0.230, 0.045, 0.030],
            [-0.180, 0.390, 0.440, 0.082, 0.038],
            [0.020, 0.298, 0.490, 0.004, 0.004]
        ], {
            tone: -0.025,
            streak: true
        });

        sweptBackSides(H);

        B(H, [
            [0.150, 0.470, -0.325, 0.115, 0.035],
            [0.150, 0.170, -0.565, 0.185, 0.055],
            [0.120, -0.305, -0.455, 0.020, 0.013]
        ], {
            tone: -0.045
        });
    }

    /* ====================================================================
       19. HAIR STYLE 11 — 웨이브 장발
       굵은 S자 웨이브 + 겹치는 긴 레이어
       ==================================================================== */

    function hair_wave(head, ch, ctx) {
        const H = createHairContext(
            head, ch, ctx,
            "hair_wave"
        );

        shell(H, {
            rx: 0.585,
            ry: 0.610,
            rz: 0.590,
            front: 0.390,
            side: 0.330,
            back: -0.415,
            tone: -0.06
        });

        [-1, 1].forEach(s => {
            // 자연스러운 가르마.

            F(H, mirror([
                [0.055, 0.600, 0.095, 0.050, 0.035],
                [0.155, 0.560, 0.275, 0.135, 0.063],
                [0.340, 0.425, 0.365, 0.132, 0.061],
                [0.465, 0.270, 0.250, 0.010, 0.006]
            ], s), {
                streak: s === -1,
                tone: 0.035
            });

            // 바깥쪽 굵은 S자 웨이브.

            B(H, mirror([
                [0.350, 0.450, -0.085, 0.082, 0.040],
                [0.540, 0.160, -0.125, 0.150, 0.090],
                [0.505, -0.150, -0.225, 0.143, 0.096],
                [0.630, -0.425, -0.190, 0.145, 0.090],
                [0.525, -0.745, -0.260, 0.121, 0.085],
                [0.605, -0.955, -0.180, 0.085, 0.055],
                [0.480, -1.075, -0.195, 0.006, 0.005]
            ], s), {
                segments: 11,
                sides: 8,
                streak: s === 1,
                tone: 0.035,
                twist: 0.48
            });

            // 두 번째 웨이브.

            B(H, mirror([
                [0.230, 0.465, -0.310, 0.080, 0.045],
                [0.370, 0.125, -0.465, 0.145, 0.072],
                [0.315, -0.245, -0.525, 0.155, 0.100],
                [0.450, -0.540, -0.485, 0.155, 0.087],
                [0.350, -0.850, -0.570, 0.120, 0.075],
                [0.425, -1.120, -0.435, 0.009, 0.007]
            ], s), {
                segments: 10,
                sides: 7,
                tone: -0.02,
                twist: -0.30
            });

            // 안쪽 웨이브.

            B(H, mirror([
                [0.100, 0.420, -0.420, 0.080, 0.034],
                [0.175, 0.040, -0.575, 0.155, 0.067],
                [0.100, -0.300, -0.610, 0.160, 0.081],
                [0.230, -0.650, -0.575, 0.140, 0.070],
                [0.120, -1.175, -0.510, 0.009, 0.006]
            ], s), {
                segments: 8,
                streak: s === -1,
                tone: -0.065
            });
        });
    }

    /* ====================================================================
       20. HAIR STYLE 12 — 바가지 머리
       둥근 외곽 + 일정하게 정리된 앞머리
       ==================================================================== */

    function hair_bowl(head, ch, ctx) {
        const H = createHairContext(
            head, ch, ctx,
            "hair_bowl"
        );

        shell(H, {
            rx: 0.600,
            ry: 0.615,
            rz: 0.590,
            front: 0.300,
            side: 0.305,
            back: -0.300,
            tone: -0.055,
            ridges: 0.013,
            ridgeCount: 14
        });

        // 앞머리의 잘린 끝이 일직선에 가깝지만
        // 가닥마다 길이와 방향이 조금씩 다름.

        for (let i = -3; i <= 3; i++) {
            const x = i * 0.122;

            const endX = i * 0.139;

            const z = Math.sqrt(
                Math.max(
                    0.010,
                    0.585 * 0.585 -
                    endX * endX -
                    0.290 * 0.290
                )
            );

            F(H, [
                [
                    x * 0.55,
                    0.585 - Math.abs(x) * 0.12,
                    0.160,
                    0.050,
                    0.035
                ],
                [
                    x * 0.85,
                    0.482 - Math.abs(x) * 0.08,
                    0.355,
                    0.083,
                    0.057
                ],
                [
                    endX,
                    0.330,
                    z,
                    0.081,
                    0.047
                ],
                [
                    endX,
                    0.274 + Math.abs(i) * 0.004,
                    z + 0.012,
                    0.043,
                    0.018
                ]
            ], {
                streak: i === -2 || i === 2,
                tone: (i % 3) * 0.017,
                segments: 5,
                sides: 6
            });
        }

        // 둥근 옆머리.

        [-1, 1].forEach(s => {
            B(H, mirror([
                [0.350, 0.435, -0.085, 0.100, 0.045],
                [0.565, 0.185, -0.100, 0.110, 0.064],
                [0.555, -0.075, -0.170, 0.107, 0.055],
                [0.470, -0.190, -0.225, 0.054, 0.023]
            ], s), {
                tone: -0.02
            });
        });

        B(H, [
            [0, 0.480, -0.310, 0.140, 0.046],
            [0, 0.090, -0.565, 0.245, 0.064],
            [0, -0.270, -0.505, 0.150, 0.032]
        ], {
            segments: 5,
            sides: 8,
            tone: -0.035
        });
    }

    /* ====================================================================
       21. HAIR STYLE 13 — 삐죽 머리
       여러 방향으로 솟은 짧은 머리카락
       일반 높이 제한 유지
       ==================================================================== */

    function hair_spiky(head, ch, ctx) {
        const H = createHairContext(
            head, ch, ctx,
            "hair_spiky"
        );

        shell(H, {
            rx: 0.565,
            ry: 0.585,
            rz: 0.565,
            front: 0.390,
            side: 0.335,
            back: -0.285,
            tone: -0.10
        });

        const spikes = [
            [
                [-0.245, 0.465, 0.255],
                [-0.395, 0.625, 0.390]
            ],
            [
                [-0.130, 0.535, 0.285],
                [-0.175, 0.715, 0.425]
            ],
            [
                [0.030, 0.550, 0.265],
                [0.110, 0.705, 0.455]
            ],
            [
                [0.200, 0.510, 0.250],
                [0.345, 0.645, 0.405]
            ],
            [
                [0.365, 0.405, 0.190],
                [0.565, 0.500, 0.220]
            ],
            [
                [-0.200, 0.560, -0.060],
                [-0.325, 0.705, -0.120]
            ],
            [
                [0.015, 0.590, -0.100],
                [0.035, 0.718, -0.185]
            ],
            [
                [0.225, 0.530, -0.070],
                [0.400, 0.665, -0.145]
            ],
            [
                [-0.295, 0.420, -0.310],
                [-0.470, 0.520, -0.455]
            ],
            [
                [0.295, 0.420, -0.310],
                [0.470, 0.520, -0.455]
            ]
        ];

        spikes.forEach((p, i) => {
            const a = p[0];
            const b = p[1];

            const middle = [
                lerp(a[0], b[0], 0.46),
                lerp(a[1], b[1], 0.42),
                lerp(a[2], b[2], 0.45)
            ];

            F(H, [
                [
                    a[0], a[1], a[2],
                    0.125, 0.083
                ],
                [
                    middle[0],
                    middle[1],
                    middle[2],
                    0.093, 0.063
                ],
                [
                    b[0], b[1], b[2],
                    0.003, 0.003
                ]
            ], {
                streak: i === 1 || i === 6,
                tone: i % 2 ? 0.04 : -0.02,
                segments: 4,
                sides: 6,
                name: "spiky_hair_point"
            });
        });

        // 앞머리의 뾰족한 끝.

        [-1, 1].forEach(s => {
            F(H, mirror([
                [0.100, 0.475, 0.340, 0.097, 0.049],
                [0.205, 0.395, 0.465, 0.094, 0.056],
                [0.265, 0.274, 0.455, 0.003, 0.003]
            ], s), {
                tone: 0.015
            });
        });

        shortSides(H, {
            tone: -0.12
        });
    }

    /* ====================================================================
       22. HAIR STYLE 14 — 무지개 피에로 가발
       입력 머리색 및 염색 설정 무시
       일반 높이 제한 유지
       ==================================================================== */

    function hair_clown(head, ch, ctx) {
        const H = createHairContext(
            head, ch, ctx,
            "hair_clown",
            {
                rainbow: true,
                maxY: 0.72
            }
        );

        shell(H, {
            rx: 0.615,
            ry: 0.615,
            rz: 0.605,
            front: 0.360,
            side: 0.330,
            back: -0.310,
            tone: -0.055,
            ridges: 0.025
        });

        const frontPuffs = [
            [-0.515, 0.395, 0.210, 0.180, 0],
            [-0.365, 0.505, 0.345, 0.175, 1],
            [-0.180, 0.555, 0.420, 0.175, 2],
            [0.025, 0.565, 0.440, 0.180, 3],
            [0.230, 0.545, 0.410, 0.175, 4],
            [0.415, 0.485, 0.315, 0.175, 5],
            [0.540, 0.385, 0.165, 0.175, 6]
        ];

        frontPuffs.forEach((p, i) => {
            const color = RAINBOW[p[4]];

            puff(
                H,
                p[0], p[1], p[2],
                p[3],
                p[3] * 0.92,
                p[3] * 0.90,
                {
                    region: "front",
                    color,
                    tone: 0.01,
                    groove: 0.055,
                    shine: 18
                }
            );

            curl(
                H,
                p[0],
                p[1] - 0.035,
                p[2] + 0.115,
                p[3] * 0.70,
                i % 2 ? -1 : 1,
                {
                    region: "front",
                    color,
                    tone: 0.055,
                    segments: 5,
                    sides: 5
                }
            );
        });

        // 양옆과 뒤쪽의 둥근 컬.

        const backPuffs = [
            [-0.600, 0.160, -0.105, 0.180, 0],
            [-0.520, -0.070, -0.225, 0.180, 1],
            [-0.365, 0.430, -0.350, 0.205, 2],
            [-0.235, 0.100, -0.510, 0.210, 3],
            [0.000, 0.420, -0.510, 0.210, 4],
            [0.235, 0.080, -0.515, 0.205, 5],
            [0.365, 0.420, -0.350, 0.200, 6],
            [0.520, -0.065, -0.225, 0.180, 5],
            [0.600, 0.160, -0.105, 0.180, 6]
        ];

        backPuffs.forEach(p => {
            puff(
                H,
                p[0], p[1], p[2],
                p[3],
                p[3] * 0.91,
                p[3] * 0.90,
                {
                    region: "back",
                    color: RAINBOW[p[4]],
                    tone: -0.025,
                    groove: 0.05
                }
            );
        });
    }

    /* ====================================================================
       23. HAIR STYLE 15 — 양갈래 머리
       중앙 가르마 + 좌우로 묶인 머리카락
       ==================================================================== */

    function hair_twin(head, ch, ctx) {
        const H = createHairContext(
            head, ch, ctx,
            "hair_twin"
        );

        shell(H, {
            rx: 0.570,
            ry: 0.595,
            rz: 0.575,
            front: 0.350,
            side: 0.325,
            back: -0.350,
            tone: -0.075
        });

        // 나뉜 앞머리.

        [-1, 1].forEach(s => {
            F(H, mirror([
                [0.020, 0.575, 0.100, 0.040, 0.030],
                [0.120, 0.495, 0.380, 0.138, 0.061],
                [0.220, 0.340, 0.465, 0.132, 0.057],
                [0.285, 0.278, 0.415, 0.006, 0.005]
            ], s), {
                streak: s === 1,
                tone: 0.025
            });

            F(H, mirror([
                [0.200, 0.545, 0.125, 0.060, 0.035],
                [0.350, 0.430, 0.315, 0.115, 0.058],
                [0.470, 0.275, 0.230, 0.010, 0.007]
            ], s), {
                tone: -0.015
            });

            // 두피에서 머리끈 방향으로 모이는 머리.

            B(H, mirror([
                [0.200, 0.470, -0.290, 0.080, 0.045],
                [0.435, 0.240, -0.320, 0.120, 0.056],
                [0.515, 0.100, -0.220, 0.092, 0.052],
                [0.565, 0.130, -0.130, 0.040, 0.035]
            ], s), {
                tone: -0.045
            });

            // 양갈래 메인 덩어리.

            B(H, mirror([
                [0.555, 0.145, -0.150, 0.073, 0.062],
                [0.690, 0.180, -0.185, 0.120, 0.100],
                [0.765, -0.035, -0.210, 0.145, 0.113],
                [0.745, -0.335, -0.235, 0.137, 0.095],
                [0.630, -0.620, -0.195, 0.088, 0.062],
                [0.685, -0.765, -0.210, 0.007, 0.006]
            ], s), {
                segments: 9,
                sides: 8,
                tone: 0.015
            });

            // 바깥쪽 가닥.

            B(H, mirror([
                [0.615, 0.135, -0.205, 0.048, 0.045],
                [0.805, -0.055, -0.240, 0.084, 0.059],
                [0.825, -0.325, -0.230, 0.087, 0.065],
                [0.735, -0.610, -0.200, 0.010, 0.008]
            ], s), {
                segments: 6,
                streak: s === 1,
                tone: 0.045
            });

            // 안쪽 짧은 가닥.

            B(H, mirror([
                [0.570, 0.080, -0.150, 0.047, 0.035],
                [0.640, -0.180, -0.125, 0.075, 0.048],
                [0.585, -0.435, -0.150, 0.066, 0.040],
                [0.540, -0.590, -0.175, 0.006, 0.005]
            ], s), {
                segments: 6,
                tone: -0.055
            });

            // 머리끈.

            const tie = hairTie(
                H,
                s * 0.600,
                0.140,
                -0.165,
                0.053,
                0.093,
                0.088,
                "#D985A8"
            );

            tie.rotation.z = -s * 0.28;
        });
    }

    /* ====================================================================
       24. HAIR STYLE 16 — 올백 포마드
       높은 이마 + 뒤로 정돈된 빗질 방향
       ==================================================================== */

    function hair_slick(head, ch, ctx) {
        const H = createHairContext(
            head, ch, ctx,
            "hair_slick"
        );

        shell(H, {
            rx: 0.563,
            ry: 0.590,
            rz: 0.565,
            front: 0.430,
            side: 0.370,
            back: -0.310,
            tone: -0.10,
            ridges: 0.018,
            ridgeCount: 11
        });

        // 넓은 이마에서 뒤로 넘어가는 포마드 결.

        for (let i = -3; i <= 3; i++) {
            const x = i * 0.120;

            const z =
                0.385 -
                Math.abs(x) * 0.30;

            F(H, [
                [
                    x,
                    0.410 - Math.abs(x) * 0.08,
                    z,
                    0.028,
                    0.021
                ],
                [
                    x * 0.96,
                    0.560 - Math.abs(x) * 0.14,
                    0.280,
                    0.081,
                    0.055
                ],
                [
                    x * 0.82,
                    0.645 - Math.abs(x) * 0.18,
                    0.040,
                    0.085,
                    0.046
                ],
                [
                    x * 0.78,
                    0.565 - Math.abs(x) * 0.10,
                    -0.260,
                    0.075,
                    0.037
                ],
                [
                    x * 0.70,
                    0.380,
                    -0.445,
                    0.009,
                    0.006
                ]
            ], {
                streak: i === 1,
                tone: i % 2 ? 0.035 : -0.005,
                segments: 7,
                sides: 6,
                shine: 48,
                specular: "#645852",
                groove: 0.04
            });
        }

        sweptBackSides(H, {
            tone: -0.065,
            shine: 40
        });

        // 뒷머리 결.

        [-1, 1].forEach(s => {
            B(H, mirror([
                [0.100, 0.390, -0.430, 0.088, 0.035],
                [0.170, 0.100, -0.545, 0.115, 0.055],
                [0.135, -0.265, -0.470, 0.007, 0.005]
            ], s), {
                tone: -0.04,
                shine: 37
            });
        });
    }

    /* ====================================================================
       25. FEMALE DEFAULT HAIR
       어깨 기장의 자연스러운 여성 기본 머리

       eq.hair가 없거나 알 수 없는 id일 때
       Part 1의 AV2.build가 자동 호출.
       ==================================================================== */

    function hair_default_female(head, ch, ctx) {
        const H = createHairContext(
            head, ch, ctx,
            "hair_default_female"
        );

        shell(H, {
            rx: 0.578,
            ry: 0.600,
            rz: 0.580,
            front: 0.365,
            side: 0.330,
            back: -0.420,
            tone: -0.07
        });

        // 비대칭에 가까운 자연스러운 6:4 가르마.

        F(H, [
            [-0.105, 0.585, 0.090, 0.045, 0.035],
            [-0.245, 0.535, 0.260, 0.135, 0.058],
            [-0.380, 0.420, 0.310, 0.128, 0.054],
            [-0.480, 0.280, 0.195, 0.010, 0.007]
        ], {
            tone: 0.020
        });

        F(H, [
            [-0.090, 0.595, 0.090, 0.050, 0.032],
            [0.080, 0.565, 0.290, 0.160, 0.070],
            [0.265, 0.440, 0.405, 0.135, 0.060],
            [0.435, 0.285, 0.295, 0.009, 0.006]
        ], {
            streak: true,
            tone: 0.040,
            segments: 6
        });

        F(H, [
            [0.110, 0.580, 0.040, 0.040, 0.029],
            [0.305, 0.480, 0.225, 0.107, 0.049],
            [0.500, 0.280, 0.155, 0.008, 0.005]
        ], {
            tone: -0.01
        });

        [-1, 1].forEach(s => {
            // 어깨 위로 떨어지는 바깥쪽 가닥.

            B(H, mirror([
                [0.345, 0.455, -0.080, 0.075, 0.048],
                [0.535, 0.200, -0.135, 0.128, 0.080],
                [0.555, -0.120, -0.160, 0.140, 0.079],
                [0.585, -0.410, -0.180, 0.125, 0.070],
                [0.495, -0.650, -0.215, 0.067, 0.044],
                [0.435, -0.690, -0.230, 0.007, 0.006]
            ], s), {
                segments: 8,
                sides: 8,
                tone: 0.02,
                streak: s === 1
            });

            // 뒤쪽 레이어.

            B(H, mirror([
                [0.230, 0.445, -0.305, 0.085, 0.042],
                [0.380, 0.100, -0.470, 0.150, 0.071],
                [0.395, -0.250, -0.470, 0.160, 0.080],
                [0.360, -0.560, -0.440, 0.120, 0.065],
                [0.285, -0.720, -0.375, 0.009, 0.006]
            ], s), {
                segments: 7,
                tone: -0.035
            });

            // 안쪽 짧은 가닥.

            B(H, mirror([
                [0.085, 0.435, -0.405, 0.070, 0.032],
                [0.145, 0.020, -0.565, 0.145, 0.055],
                [0.165, -0.350, -0.550, 0.148, 0.064],
                [0.120, -0.705, -0.440, 0.012, 0.009]
            ], s), {
                segments: 6,
                tone: -0.065
            });
        });
    }

    /* ====================================================================
       26. REGISTER ALL HAIR MODELS
       ==================================================================== */

    AV2.HAIR = Object.assign(
        AV2.HAIR || Object.create(null),
        {
            hair_basic,
            hair_buzz,
            hair_pony,
            hair_bob,
            hair_perm,
            hair_long,
            hair_afro,
            hair_mohawk,
            hair_bun,
            hair_side,
            hair_wave,
            hair_bowl,
            hair_spiky,
            hair_clown,
            hair_twin,
            hair_slick
        }
    );

    AV2.HAIR_DEFAULT_F = hair_default_female;

    /* ====================================================================
       27. HAIR METADATA
       ==================================================================== */

    AV2.HAIR_META = {
        hair_basic: {
            name: "기본 머리",
            maxY: 0.72,
            tall: false,
            dye: true
        },

        hair_buzz: {
            name: "투블럭 커트",
            maxY: 0.72,
            tall: false,
            dye: true
        },

        hair_pony: {
            name: "포니테일",
            maxY: 0.72,
            tall: false,
            dye: true
        },

        hair_bob: {
            name: "단발 펌",
            maxY: 0.72,
            tall: false,
            dye: true
        },

        hair_perm: {
            name: "히피 펌",
            maxY: 0.72,
            tall: false,
            dye: true
        },

        hair_long: {
            name: "긴 생머리",
            maxY: 0.72,
            tall: false,
            dye: true
        },

        hair_afro: {
            name: "아프로",
            maxY: 0.98,
            tall: true,
            dye: true
        },

        hair_mohawk: {
            name: "모히칸",
            maxY: 1.02,
            tall: true,
            dye: true
        },

        hair_bun: {
            name: "똥머리",
            maxY: 1.03,
            tall: true,
            dye: true
        },

        hair_side: {
            name: "사이드 뱅",
            maxY: 0.72,
            tall: false,
            dye: true
        },

        hair_wave: {
            name: "웨이브 장발",
            maxY: 0.72,
            tall: false,
            dye: true
        },

        hair_bowl: {
            name: "바가지 머리",
            maxY: 0.72,
            tall: false,
            dye: true
        },

        hair_spiky: {
            name: "삐죽 머리",
            maxY: 0.72,
            tall: false,
            dye: true
        },

        hair_clown: {
            name: "무지개 피에로 가발",
            maxY: 0.72,
            tall: false,
            dye: false
        },

        hair_twin: {
            name: "양갈래 머리",
            maxY: 0.72,
            tall: false,
            dye: true
        },

        hair_slick: {
            name: "올백 포마드",
            maxY: 0.72,
            tall: false,
            dye: true
        },

        hair_default_female: {
            name: "여성 기본 머리",
            maxY: 0.72,
            tall: false,
            dye: true
        }
    };

    /* ====================================================================
       28. HAIR DIAGNOSTICS

       사용 예:

       const P = AV2.build(ch, eq, hooks);

       console.log(AV2.inspectHair(P));
       console.log(AV2.inspect(P));

       헤어의 모든 실제 메시 정점을 head 로컬 좌표로 변환해
       높이와 얼굴 영역 침범 여부를 검사합니다.

       head.scale의 영향을 제외한 모델 원본 높이 기준.
       ==================================================================== */

    AV2.inspectHair = function (character) {
        const head = character.head ||
            character.getObjectByName("head");

        if (!head) {
            return null;
        }

        const hair = head.getObjectByName(
            "wear_hair_head"
        );

        if (!hair) {
            return null;
        }

        head.updateWorldMatrix(
            true,
            true
        );

        const inverse = new T.Matrix4()
            .copy(head.matrixWorld)
            .invert();

        const localMatrix = new T.Matrix4();

        const p = new T.Vector3();

        let maxY = -Infinity;
        let minY = Infinity;

        let triangles = 0;
        let meshes = 0;
        let vertices = 0;

        let protectedAreaVertices = 0;

        const min = new T.Vector3(
            Infinity,
            Infinity,
            Infinity
        );

        const max = new T.Vector3(
            -Infinity,
            -Infinity,
            -Infinity
        );

        hair.traverse(object => {
            if (!object.isMesh || !object.geometry) {
                return;
            }

            const geometry = object.geometry;

            const position =
                geometry.attributes.position;

            if (!position) {
                return;
            }

            meshes++;

            triangles += geometry.index
                ? geometry.index.count / 3
                : position.count / 3;

            localMatrix.multiplyMatrices(
                inverse,
                object.matrixWorld
            );

            for (let i = 0; i < position.count; i++) {
                p.fromBufferAttribute(
                    position,
                    i
                );

                p.applyMatrix4(localMatrix);

                min.min(p);
                max.max(p);

                maxY = Math.max(
                    maxY,
                    p.y
                );

                minY = Math.min(
                    minY,
                    p.y
                );

                vertices++;

                /*
                 * 머리 구의 전면보다 바깥에 있는 점만 검사.
                 * 피부 내부에 들어간 연결용 정점은 제외.
                 */

                const sphereFront = Math.sqrt(
                    Math.max(
                        0,
                        0.55 * 0.55 -
                        p.x * p.x -
                        p.y * p.y
                    )
                );

                if (
                    p.y >= -0.35 &&
                    p.y <= 0.25 &&
                    p.z > 0.025 &&
                    p.z > sphereFront + 0.003
                ) {
                    protectedAreaVertices++;
                }
            }
        });

        const limit =
            hair.userData.maxHairHeight ||
            NORMAL_HEIGHT;

        const valid = vertices > 0;

        return {
            id: hair.userData.hairId,
            dye: hair.userData.dye,

            triangles: Math.round(triangles),
            meshes,
            vertices,

            highestPoint: valid
                ? Number(maxY.toFixed(4))
                : null,

            lowestPoint: valid
                ? Number(minY.toFixed(4))
                : null,

            heightLimit: limit,

            heightOK:
                valid &&
                maxY <= limit + 0.001,

            protectedAreaVertices,

            faceOK:
                protectedAreaVertices === 0,

            bounds: valid
                ? {
                    min: {
                        x: Number(min.x.toFixed(4)),
                        y: Number(min.y.toFixed(4)),
                        z: Number(min.z.toFixed(4))
                    },

                    max: {
                        x: Number(max.x.toFixed(4)),
                        y: Number(max.y.toFixed(4)),
                        z: Number(max.z.toFixed(4))
                    }
                }
                : null
        };
    };

    /* ====================================================================
       29. OPTIONAL HAIR TEST FUNCTION

       브라우저 개발자 도구에서 실행:

       console.table(AV2.testHairModels());

       헤어 16종 및 여성 기본 머리의
       모델 생성 / 높이 / 얼굴 침범 / 삼각형 수 검사.

       테스트 모델을 씬에 추가하지 않습니다.
       캐시 재질 및 지오메트리는 재사용됩니다.
       ==================================================================== */

    AV2.testHairModels = function (customCh = {}) {
        const results = [];

        const styles = Object.keys(
            AV2.HAIR_META
        );

        styles.forEach(id => {
            const isFemaleDefault =
                id === "hair_default_female";

            const ch = Object.assign(
                {
                    skin: "#F0C5A0",
                    hair: "#493126",
                    hair2: "#BE7951",
                    dye: "tip",
                    shirt: "#537EDC",
                    pants: "#303D52",
                    ht: 1,
                    hs: 1,
                    g: isFemaleDefault ? "f" : "m"
                },
                customCh
            );

            if (isFemaleDefault) {
                ch.g = "f";
            }

            try {
                const P = AV2.build(
                    ch,
                    {
                        hair: isFemaleDefault
                            ? null
                            : id,

                        outfit: "out_tee",
                        bottom: "bt_basic",
                        shoes: "shoe_basic",
                        socks: "sk_none"
                    },
                    {}
                );

                const info = AV2.inspectHair(P);

                results.push({
                    id,

                    name: AV2.HAIR_META[id].name,

                    triangles: info
                        ? info.triangles
                        : null,

                    totalTriangles: AV2.triangles(P),

                    highestPoint: info
                        ? info.highestPoint
                        : null,

                    heightLimit: AV2.HAIR_META[id].maxY,

                    heightOK: info
                        ? info.heightOK
                        : false,

                    faceOK: info
                        ? info.faceOK
                        : false,

                    status:
                        info &&
                        info.heightOK &&
                        info.faceOK
                            ? "OK"
                            : "CHECK"
                });

                AV2.remove(P);

            } catch (err) {
                results.push({
                    id,
                    name: AV2.HAIR_META[id].name,
                    status: "ERROR",
                    error: err.message
                });
            }
        });

        return results;
    };

    AV2.VERSION = "2.0-part2";

    console.info(
        "[AV2] Part 2 loaded.",
        {
            hairModels: 16,
            femaleDefault: true,

            dyeModes: [
                "one",
                "tip",
                "streak",
                "half"
            ],

            faceProtection: {
                minY: -0.35,
                maxY: 0.25,
                frontHairFloor: FACE_FLOOR
            },

            normalHairHeightLimit: NORMAL_HEIGHT,

            tallHairExceptions: [
                "hair_afro",
                "hair_mohawk",
                "hair_bun"
            ],

            threeRevision: T.REVISION
        }
    );

})();

/* ========================================================================
   PART 2 / 4 — END

   완료:
   - 헤어 16종
   - 여성 기본 머리
   - 비대칭 앞머리
   - 타원형 단면의 개별 머리카락 가닥
   - 곡면 기반 볼륨 및 겹침
   - 포니테일 / 양갈래 / 똥머리
   - C컬 / S컬 / 히피 컬 / 아프로
   - 단색 / 끝부분 염색 / 브릿지 / 반반 염색
   - 피에로 가발 전용 무지개 컬러
   - 얼굴 보호 영역
   - 일반 헤어 정수리 높이 제한
   - 황금 캐릭터 모드 호환
   - 기존 재질 및 지오메트리 캐시 공유
   - 헤어 성능 및 높이 검사

   테스트 명령:

   console.table(AV2.testHairModels());

   console.table(
       AV2.testHairModels({
           hair: "#34251F",
           hair2: "#AD85EA",
           dye: "streak"
       })
   );

   위 테스트는 모델을 직접 생성해 검사하는 함수이며,
   실제 브라우저 렌더링 및 모자 착용 테스트를 대체하지 않습니다.
   전체 캐릭터 4,000 / 8,000 삼각형 제한은 이후 의상 및
   게임의 face / extras까지 추가한 상태에서 확인해야 합니다.

   NEXT — PART 3 / 4

   의상 앞 18종:
   01. 기본 티셔츠
   02. 후드티
   03. 셔츠와 넥타이
   04. 니트 가디건
   05. 정장
   06. 명품 맞춤 정장
   07. 하와이안 셔츠
   08. 교복
   09. 경찰 제복
   10. 소방관 방화복
   11. 닌자 복장
   12. 턱시도
   13. 히어로 슈트
   14. 우주복
   15. 루돌프 옷
   16. 산타 요정 옷
   17. 눈사람 옷
   18. 프랑켄슈타인 옷
   ======================================================================== */