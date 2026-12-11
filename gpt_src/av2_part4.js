/* ========================================================================
   월루 컴퍼니 — AV2 CHARACTER ENGINE
   PART 4 / 4 — OUTFIT SYSTEM B

   Three.js r128 · 전역 THREE · 외부 리소스 없음
   PART 1 → PART 2 → PART 3 → PART 4 순서로 이어 붙여 사용.

   [나머지 의상 17종]

   19. out_dracula   드라큘라 망토
   20. out_mummy     미라 붕대 옷
   21. out_skeleton  해골 쫄쫄이
   22. out_grim      저승사자 도포
   23. out_pirate    해적 선장 코트
   24. out_banana    바나나 탈
   25. out_kimbap    김밥 탈
   26. out_chicken   치킨 인형탈
   27. out_knight    기사 갑옷
   28. out_panda     판다 잠옷
   29. out_pajama    줄무늬 잠옷
   30. out_santa     산타 옷
   31. out_sport     트레이닝복
   32. out_chef      요리사복
   33. out_dress     원피스
   34. out_gown      의사 가운
   35. out_hanbok    개량 한복

   [호환성]
   - Texture.userData 사용하지 않음
   - CapsuleGeometry 사용하지 않음
   - Three.js r128 BufferGeometry / CanvasTexture 사용
   - 기존 AV2.CLOTH / AV2.createContext 재사용
   - 기존 관절 및 hooks 계약 유지
   - 매 프레임 실행 코드 없음
   - 망토 및 천 자락은 mesh.userData.flap = 1 표시
   - 모든 의상은 실제 3D 메시 및 절차적 텍스처

   [설계]
   - 바나나 / 김밥 / 치킨 탈은 얼굴이 열린 입체 후드 구조.
   - 판다 귀, 갓, 해적 모자, 요리사 모자 등은 기존 모자 슬롯에 위임.
   - 의상이 가리는 피부는 필요한 경우만 비활성화.
   - 단추, 패턴, 스티치는 가능한 한 텍스처와 저폴리 메시 병행.
   - 헤어와 얼굴 및 기존 액세서리는 임의로 삭제하지 않음.

   실제 게임 렌더러와 hooks 원본이 없으므로 브라우저 렌더링,
   액세서리 간섭 및 최종 성능 제한 충족 여부는 아직 미검증.
   ======================================================================== */

(function () {
    "use strict";

    const T = window.THREE;
    const AV2 = window.AV2;

    if (
        !T ||
        !AV2 ||
        !AV2.CLOTH ||
        typeof AV2.build !== "function"
    ) {
        throw new Error(
            "AV2 Outfit B: Parts 1, 2 and 3 are required."
        );
    }

    const U = AV2.CLOTH;

    const {
        clamp,
        lerp,
        dark,
        light,
        layer,
        eachArm,
        eachLeg,
        hideSkin,
        hideTorsoCore,
        fabric,
        defaultRows,
        cloth,
        patchOn,
        rectOn,
        seamOn,
        buttonOn,
        boxOn,
        crewNeck,
        collarOn,
        tieOn,
        bowOn,
        pocketOn,
        weltPocket,
        hemBand,
        zipperOn,
        sleeves,
        cuffBand,
        glove,
        belt,
        drape,
        cape,
        setLegs,
        setBoots,
        starPoints,
        badgeOn,
        formalJacket
    } = U;

    const PI = Math.PI;
    const TAU = PI * 2;

    const WHITE = "#F5F1E8";
    const BLACK = "#25262C";
    const GOLD = "#D7B45E";

    /* ====================================================================
       01. ADDITIONAL COMMON UTILITIES
       ==================================================================== */

    function seededRandom(seed) {
        let state = seed >>> 0;

        return function () {
            state = (
                Math.imul(state, 1664525) +
                1013904223
            ) >>> 0;

            return state / 4294967296;
        };
    }

    function ellipsePoints(
        cx,
        cy,
        rx,
        ry,
        segments = 16
    ) {
        const result = [];

        for (let i = 0; i < segments; i++) {
            const a = TAU * i / segments;

            result.push([
                cx + Math.cos(a) * rx,
                cy + Math.sin(a) * ry
            ]);
        }

        return result;
    }

    function mirrorPoints(points, s) {
        return points.map(p => [
            p[0] * s,
            p[1]
        ]);
    }

    function drawEllipse(
        g,
        color,
        x,
        y,
        rx,
        ry,
        rotation = 0
    ) {
        g.fillStyle = color;
        g.beginPath();

        g.ellipse(
            x,
            y,
            rx,
            ry,
            rotation,
            0,
            TAU
        );

        g.fill();
    }

    function drawLine(
        g,
        color,
        width,
        points
    ) {
        if (points.length < 2) {
            return;
        }

        g.strokeStyle = color;
        g.lineWidth = width;
        g.lineCap = "round";
        g.lineJoin = "round";

        g.beginPath();

        g.moveTo(
            points[0][0],
            points[0][1]
        );

        for (let i = 1; i < points.length; i++) {
            g.lineTo(
                points[i][0],
                points[i][1]
            );
        }

        g.stroke();
    }

    function ellipseOn(
        C,
        color,
        x,
        y,
        rx,
        ry,
        lift = 0.020,
        options = {},
        segments = 16
    ) {
        return patchOn(
            C,
            color,
            ellipsePoints(
                x,
                y,
                rx,
                ry,
                segments
            ),
            lift,
            options,
            1
        );
    }

    /* ====================================================================
       02. CURVED WRAP CLOTH

       도포 / 긴 코트 / 플레어 치마 / 갑옷 허리 가드 등에 사용.

       각 row:
       [y, radiusX, radiusZ, centerZ, wave, centerX]

       start / end:
       +Z 방향을 0으로 하는 원주 각도.

       위쪽 row부터 아래쪽 row 순으로 입력.
       전면을 조금 열어 두면 긴 코트 형태.
       전체 원주를 덮으면 치마 형태.
       ==================================================================== */

    function wrapCloth(
        ctx,
        parent,
        color,
        rows,
        options = {}
    ) {
        const start =
            options.start == null
                ? 0
                : options.start;

        const end =
            options.end == null
                ? TAU
                : options.end;

        const segments =
            options.segments || 18;

        const folds =
            options.folds || 6;

        const key =
            "av2-wrap-cloth:" +
            JSON.stringify([
                rows,
                start,
                end,
                segments,
                folds
            ]);

        function point(row, angle) {
            const wave =
                Math.cos(angle * folds) *
                (row[4] || 0);

            return [
                (row[5] || 0) +
                    Math.sin(angle) *
                    (row[1] + wave),

                row[0] +
                    wave * 0.28,

                (row[3] || 0) +
                    Math.cos(angle) *
                    (row[2] + wave * 0.65)
            ];
        }

        const geometry = ctx.geo(
            key,
            () => {
                const positions = [];
                const uvs = [];
                const indices = [];

                const stride = segments + 1;

                for (let j = 0; j < rows.length; j++) {
                    const row = rows[j];

                    for (let i = 0; i <= segments; i++) {
                        const t = i / segments;

                        const angle =
                            lerp(start, end, t);

                        positions.push(
                            ...point(row, angle)
                        );

                        uvs.push(
                            t,
                            1 - j /
                                Math.max(
                                    1,
                                    rows.length - 1
                                )
                        );
                    }
                }

                for (let j = 0; j < rows.length - 1; j++) {
                    for (let i = 0; i < segments; i++) {
                        const a = j * stride + i;
                        const b = a + 1;
                        const c = a + stride;
                        const d = c + 1;

                        indices.push(
                            a, c, b,
                            b, c, d
                        );
                    }
                }

                const result =
                    new T.BufferGeometry();

                result.setAttribute(
                    "position",
                    new T.Float32BufferAttribute(
                        positions,
                        3
                    )
                );

                result.setAttribute(
                    "uv",
                    new T.Float32BufferAttribute(
                        uvs,
                        2
                    )
                );

                result.setIndex(indices);
                result.computeVertexNormals();

                // 완전한 원형일 경우 UV 경계 노멀 정리.

                if (Math.abs(end - start - TAU) < 0.0001) {
                    const normal =
                        result.attributes.normal;

                    for (let j = 0; j < rows.length; j++) {
                        const a = j * stride;
                        const b = a + segments;

                        const n = new T.Vector3(
                            normal.getX(a) + normal.getX(b),
                            normal.getY(a) + normal.getY(b),
                            normal.getZ(a) + normal.getZ(b)
                        ).normalize();

                        normal.setXYZ(a, n.x, n.y, n.z);
                        normal.setXYZ(b, n.x, n.y, n.z);
                    }

                    normal.needsUpdate = true;
                }

                result.computeBoundingSphere();

                return result;
            }
        );

        const mesh = ctx.mesh(
            parent,
            geometry,
            options.map ? "#FFFFFF" : color,
            0, 0, 0,
            {
                side: T.DoubleSide,
                ...(options.material || {}),
                ...(options.map
                    ? { map: options.map }
                    : {})
            }
        );

        mesh.name =
            options.name ||
            "curved_cloth_wrap";

        if (options.flap) {
            mesh.userData.flap = 1;
        }

        if (options.edge) {
            const last =
                rows[rows.length - 1];

            const points = [];

            const count = Math.min(
                18,
                segments
            );

            for (let i = 0; i <= count; i++) {
                points.push(
                    point(
                        last,
                        lerp(
                            start,
                            end,
                            i / count
                        )
                    )
                );
            }

            const edge = ctx.tube(
                parent,
                options.edge,
                points,
                options.edgeRadius || 0.006,
                count,
                4
            );

            if (edge && options.flap) {
                edge.userData.flap = 1;
            }
        }

        if (
            options.openEdge &&
            Math.abs(end - start - TAU) > 0.0001
        ) {
            [start, end].forEach(angle => {
                const edge = ctx.tube(
                    parent,
                    options.openEdge,
                    rows.map(row => point(row, angle)),
                    options.openEdgeRadius || 0.007,
                    7,
                    4
                );

                if (edge && options.flap) {
                    edge.userData.flap = 1;
                }
            });
        }

        return mesh;
    }

    /* ====================================================================
       03. WIDE TRADITIONAL SLEEVES

       저승사자 도포 / 해적 코트 / 한복 등의 넓은 소매.
       상완과 전완에 각각 별도 부착되어 관절 회전에 대응.
       ==================================================================== */

    function wideSleeves(
        P,
        ctx,
        color,
        trim,
        options = {}
    ) {
        const r =
            options.radius || 0.145;

        const flare =
            options.flare || 0.035;

        const long =
            options.long !== false;

        const material =
            options.material || {};

        eachArm(
            ctx,
            (arm, fore) => {
                ctx.loft(
                    arm,
                    color,
                    [
                        [-0.280, r * 0.93, r * 0.89],
                        [-0.190, r, r * 0.92],
                        [-0.080, r * 1.05, r],
                        [0.025, r * 0.83, r * 0.80],
                        [0.068, r * 0.40, r * 0.45]
                    ],
                    0, 0, 0,
                    10,
                    material
                );

                if (long) {
                    ctx.loft(
                        fore,
                        color,
                        [
                            [
                                -0.245,
                                r + flare,
                                r * 0.87 + flare
                            ],
                            [
                                -0.207,
                                r + flare * 0.95,
                                r * 0.87 + flare * 0.90
                            ],
                            [
                                -0.100,
                                r + flare * 0.40,
                                r * 0.85
                            ],
                            [
                                0.020,
                                r * 0.91,
                                r * 0.87
                            ]
                        ],
                        0, 0, 0,
                        10,
                        material
                    );

                    cuffBand(
                        ctx,
                        fore,
                        trim,
                        -0.221,
                        r + flare + 0.005,
                        r * 0.87 + flare + 0.005,
                        options.cuffHeight || 0.055
                    );

                    if (options.inner) {
                        cuffBand(
                            ctx,
                            fore,
                            options.inner,
                            -0.248,
                            (r + flare) * 0.86,
                            (r * 0.87 + flare) * 0.86,
                            0.017
                        );
                    }
                }
            }
        );

        hideSkin(
            P,
            ["armL", "armR"]
        );
    }

    /* ====================================================================
       04. OPEN-FACE COSTUME HOOD

       음식 인형탈의 얼굴 개방형 후드.

       구 전체를 덮는 모델이 아니라 +Z 방향에 큰 구멍이 뚫린
       곡면 메시. 머리와 함께 움직이도록 head에 부착.

       머리 구 반지름 : 0.55
       얼굴 개방부    : +Z 방향

       후드 바깥쪽으로 일부 헤어가 튀어나올 수 있으므로
       실제 모자/헤어 조합은 게임에서 확인 필요.
       ==================================================================== */

    function openHood(
        P,
        ctx,
        color,
        options = {}
    ) {
        const parent = layer(
            ctx,
            "head"
        );

        const rx = options.rx || 0.635;
        const ry = options.ry || 0.650;
        const rz = options.rz || 0.635;

        const cy = options.cy || 0.020;
        const cz = options.cz || -0.030;

        const opening =
            options.opening || 1.17;

        const segments =
            options.segments || 20;

        const rings =
            options.rings || 6;

        const ripple =
            options.ripple || 0;

        const key =
            "av2-costume-hood:" +
            JSON.stringify([
                rx, ry, rz,
                cy, cz,
                opening,
                segments,
                rings,
                ripple
            ]);

        function point(phi, a) {
            const r =
                1 +
                ripple *
                Math.cos(a * 7) *
                Math.sin(phi);

            return [
                rx *
                    Math.sin(phi) *
                    Math.cos(a) * r,

                cy +
                    ry *
                    Math.sin(phi) *
                    Math.sin(a) * r,

                cz +
                    rz * Math.cos(phi)
            ];
        }

        const geometry = ctx.geo(
            key,
            () => {
                const positions = [];
                const uvs = [];
                const indices = [];

                const stride = segments + 1;

                for (let j = 0; j <= rings; j++) {
                    const t = j / rings;

                    const phi = lerp(
                        opening,
                        PI,
                        t
                    );

                    for (let i = 0; i <= segments; i++) {
                        const a =
                            TAU * i / segments;

                        positions.push(
                            ...point(phi, a)
                        );

                        uvs.push(
                            i / segments,
                            1 - t
                        );
                    }
                }

                for (let j = 0; j < rings; j++) {
                    for (let i = 0; i < segments; i++) {
                        const a = j * stride + i;
                        const b = a + 1;
                        const c = a + stride;
                        const d = c + 1;

                        indices.push(
                            a, c, b,
                            b, c, d
                        );
                    }
                }

                const result =
                    new T.BufferGeometry();

                result.setAttribute(
                    "position",
                    new T.Float32BufferAttribute(
                        positions,
                        3
                    )
                );

                result.setAttribute(
                    "uv",
                    new T.Float32BufferAttribute(
                        uvs,
                        2
                    )
                );

                result.setIndex(indices);
                result.computeVertexNormals();

                const normal =
                    result.attributes.normal;

                for (let j = 0; j <= rings; j++) {
                    const a = j * stride;
                    const b = a + segments;

                    const n = new T.Vector3(
                        normal.getX(a) + normal.getX(b),
                        normal.getY(a) + normal.getY(b),
                        normal.getZ(a) + normal.getZ(b)
                    ).normalize();

                    normal.setXYZ(a, n.x, n.y, n.z);
                    normal.setXYZ(b, n.x, n.y, n.z);
                }

                normal.needsUpdate = true;

                result.computeBoundingSphere();

                return result;
            }
        );

        const hood = ctx.mesh(
            parent,
            geometry,
            options.map ? "#FFFFFF" : color,
            0, 0, 0,
            {
                side: T.DoubleSide,
                ...(options.map
                    ? { map: options.map }
                    : {})
            }
        );

        hood.name =
            options.name ||
            "open_face_costume_hood";

        // 얼굴 구멍 둘레의 둥근 마감.

        const rimPoints = [];

        for (let i = 0; i <= 20; i++) {
            rimPoints.push(
                point(
                    opening,
                    TAU * i / 20
                )
            );
        }

        ctx.tube(
            parent,
            options.rim || light(ctx, color, 0.15),
            rimPoints,
            options.rimRadius || 0.020,
            20,
            5
        );

        return {
            parent,
            hood
        };
    }

    /* ====================================================================
       05. MAPPED LIMBS

       붕대 / 해골 / 줄무늬 잠옷 등 무늬가 중요한 의상.

       몸통과 팔다리에 동일한 텍스처를 무조건 반복하는 것이 아니라
       상완 / 전완 / 허벅지 / 정강이별 텍스처 사용.

       기존 피부를 완전히 덮는 부분만 숨김.
       ==================================================================== */

    function mappedArms(
        P,
        ctx,
        maps,
        options = {}
    ) {
        const r =
            options.radius || 0.122;

        eachArm(
            ctx,
            (arm, fore, hand, s, side) => {
                const upper =
                    typeof maps.upper === "function"
                        ? maps.upper(side)
                        : maps.upper;

                const lower =
                    typeof maps.lower === "function"
                        ? maps.lower(side)
                        : maps.lower;

                ctx.loft(
                    arm,
                    "#FFFFFF",
                    [
                        [-0.283, r * 0.78, r * 0.76],
                        [-0.210, r * 0.91, r * 0.88],
                        [-0.090, r, r * 0.96],
                        [0.022, r * 0.88, r * 0.82],
                        [0.064, r * 0.45, r * 0.45]
                    ],
                    0, 0, 0,
                    10,
                    {
                        map: upper
                    }
                );

                ctx.loft(
                    fore,
                    "#FFFFFF",
                    [
                        [-0.252, r * 0.61, r * 0.60],
                        [-0.194, r * 0.73, r * 0.72],
                        [-0.075, r * 0.83, r * 0.80],
                        [0.018, r * 0.78, r * 0.76]
                    ],
                    0, 0, 0,
                    10,
                    {
                        map: lower
                    }
                );

                if (options.gloveColor) {
                    glove(
                        ctx,
                        hand,
                        options.gloveColor,
                        s
                    );
                }

                if (options.cuff) {
                    cuffBand(
                        ctx,
                        fore,
                        options.cuff,
                        -0.218,
                        r * 0.77,
                        r * 0.74,
                        0.041
                    );
                }
            }
        );

        hideSkin(
            P,
            [
                "armL", "armR",
                "foreL", "foreR"
            ]
        );

        if (options.gloveColor) {
            hideSkin(
                P,
                ["handL", "handR"]
            );
        }
    }

    function mappedLegs(
        P,
        ctx,
        maps,
        options = {}
    ) {
        const hip = layer(
            ctx,
            "body"
        );

        const extra =
            options.extra || 0;

        ctx.loft(
            hip,
            options.hipColor || "#FFFFFF",
            [
                [0.475, 0.250 + extra, 0.147 + extra],
                [0.515, 0.284 + extra, 0.162 + extra],
                [0.570, 0.290 + extra, 0.173 + extra],
                [0.628, 0.267 + extra, 0.157 + extra]
            ],
            0, 0, 0,
            12,
            maps.hip
                ? { map: maps.hip }
                : {}
        );

        eachLeg(
            ctx,
            (leg, shin, foot, s, side) => {
                const upper =
                    typeof maps.upper === "function"
                        ? maps.upper(side)
                        : maps.upper;

                const lower =
                    typeof maps.lower === "function"
                        ? maps.lower(side)
                        : maps.lower;

                ctx.loft(
                    leg,
                    "#FFFFFF",
                    [
                        [-0.283, 0.104 + extra, 0.100 + extra],
                        [-0.190, 0.123 + extra, 0.115 + extra],
                        [-0.075, 0.133 + extra, 0.123 + extra],
                        [0.032, 0.130 + extra, 0.119 + extra]
                    ],
                    0, 0, 0,
                    10,
                    {
                        map: upper
                    }
                );

                ctx.loft(
                    shin,
                    "#FFFFFF",
                    [
                        [-0.246, 0.079 + extra, 0.080 + extra],
                        [-0.190, 0.089 + extra, 0.089 + extra],
                        [-0.070, 0.109 + extra, 0.105 + extra],
                        [0.019, 0.105 + extra, 0.101 + extra]
                    ],
                    0, 0, 0,
                    10,
                    {
                        map: lower
                    }
                );

                if (options.cuff) {
                    cuffBand(
                        ctx,
                        shin,
                        options.cuff,
                        -0.210,
                        0.095 + extra,
                        0.092 + extra,
                        0.039
                    );
                }
            }
        );

        hideSkin(
            P,
            [
                "body",
                "legL", "legR",
                "shinL", "shinR"
            ]
        );
    }

    /* ====================================================================
       06. BANDAGE TEXTURES
       ==================================================================== */

    function bandageTexture(
        ctx,
        kind = "body"
    ) {
        return ctx.tex(
            "av2-bandage:" + kind,
            (g, w, h) => {
                const rand = seededRandom(
                    kind === "body"
                        ? 921
                        : 142
                );

                g.fillStyle = "#C5B99F";
                g.fillRect(0, 0, w, h);

                const step =
                    kind === "body"
                        ? 26
                        : 23;

                for (
                    let y = -step * 2;
                    y < h + step * 2;
                    y += step
                ) {
                    const angle =
                        (rand() - 0.5) * 0.16;

                    const palette = [
                        "#E2D8BE",
                        "#DDD0B1",
                        "#EAE1CB",
                        "#D3C5A8"
                    ];

                    g.save();

                    g.translate(w / 2, y);
                    g.rotate(angle);

                    g.fillStyle =
                        palette[
                            Math.floor(
                                rand() * palette.length
                            )
                        ];

                    g.fillRect(
                        -w,
                        0,
                        w * 2,
                        step + 3
                    );

                    g.fillStyle =
                        "rgba(90,72,49,0.24)";

                    g.fillRect(
                        -w,
                        step - 2,
                        w * 2,
                        3
                    );

                    g.fillStyle =
                        "rgba(255,255,255,0.25)";

                    g.fillRect(
                        -w,
                        1,
                        w * 2,
                        2
                    );

                    for (
                        let k = 0;
                        k < 7;
                        k++
                    ) {
                        g.fillStyle =
                            "rgba(96,77,56,0.035)";

                        g.fillRect(
                            -w,
                            3 + k * 3,
                            w * 2,
                            1
                        );
                    }

                    g.restore();
                }

                ctx.grain(
                    g, w, h,
                    0.09,
                    127
                );
            },
            128,
            128
        );
    }

    /* ====================================================================
       07. SKELETON TEXTURES

       앞면 UV 중심 u=0.5.
       검은 직물 위에 흰 뼈 그림이 있는 의상.
       ==================================================================== */

    function skeletonTexture(
        ctx,
        part
    ) {
        return ctx.tex(
            "av2-skeleton-print:" + part,
            (g, w, h) => {
                g.fillStyle = "#222329";
                g.fillRect(0, 0, w, h);

                const bone = "#EAE7DB";
                const edge = "#BDBCB5";

                function stroke(
                    points,
                    width,
                    color = bone
                ) {
                    drawLine(
                        g,
                        color,
                        width,
                        points
                    );
                }

                if (part === "body") {
                    const cx = w * 0.5;

                    // 척추 및 흉골.

                    for (let i = 0; i < 8; i++) {
                        const y =
                            24 + i * 24;

                        drawEllipse(
                            g,
                            bone,
                            cx,
                            y,
                            7,
                            8
                        );
                    }

                    // 좌우 갈비뼈.

                    [-1, 1].forEach(s => {
                        for (let i = 0; i < 6; i++) {
                            const y =
                                42 + i * 23;

                            const width =
                                35 -
                                Math.abs(i - 2) * 3;

                            g.strokeStyle = bone;
                            g.lineWidth = 8;
                            g.lineCap = "round";

                            g.beginPath();

                            g.moveTo(
                                cx + s * 5,
                                y
                            );

                            g.bezierCurveTo(
                                cx + s * width * 0.65,
                                y - 16,

                                cx + s * width,
                                y - 2,

                                cx + s * width * 0.72,
                                y + 12
                            );

                            g.stroke();
                        }
                    });

                    // 쇄골.

                    [-1, 1].forEach(s => {
                        stroke(
                            [
                                [cx, 25],
                                [cx + s * 20, 12],
                                [cx + s * 38, 20]
                            ],
                            7
                        );
                    });

                    // 등쪽 척추 무늬.

                    [3, w - 3].forEach(x => {
                        for (let i = 0; i < 9; i++) {
                            drawEllipse(
                                g,
                                edge,
                                x,
                                28 + i * 22,
                                8,
                                8
                            );
                        }
                    });
                }

                if (part === "hip") {
                    const cx = w * 0.5;

                    [-1, 1].forEach(s => {
                        g.fillStyle = bone;

                        g.beginPath();

                        g.moveTo(
                            cx,
                            h * 0.67
                        );

                        g.bezierCurveTo(
                            cx + s * 36,
                            h * 0.98,

                            cx + s * 53,
                            h * 0.24,

                            cx + s * 34,
                            h * 0.16
                        );

                        g.lineTo(
                            cx + s * 11,
                            h * 0.38
                        );

                        g.closePath();
                        g.fill();
                    });

                    drawEllipse(
                        g,
                        "#222329",
                        cx - 15,
                        h * 0.63,
                        8,
                        12
                    );

                    drawEllipse(
                        g,
                        "#222329",
                        cx + 15,
                        h * 0.63,
                        8,
                        12
                    );
                }

                if (
                    part === "upperArm" ||
                    part === "thigh"
                ) {
                    const cx = w * 0.5;

                    stroke(
                        [
                            [cx - 3, h * 0.14],
                            [cx + 1, h * 0.46],
                            [cx + 3, h * 0.82]
                        ],
                        part === "thigh"
                            ? 12
                            : 10
                    );

                    drawEllipse(
                        g,
                        bone,
                        cx - 5,
                        h * 0.12,
                        11,
                        12
                    );

                    drawEllipse(
                        g,
                        bone,
                        cx + 3,
                        h * 0.84,
                        11,
                        10
                    );
                }

                if (
                    part === "forearm" ||
                    part === "shin"
                ) {
                    const cx = w * 0.5;

                    [-1, 1].forEach(s => {
                        stroke(
                            [
                                [
                                    cx + s * 9,
                                    h * 0.12
                                ],
                                [
                                    cx + s * 6,
                                    h * 0.47
                                ],
                                [
                                    cx + s * 8,
                                    h * 0.88
                                ]
                            ],
                            7
                        );
                    });
                }

                ctx.grain(
                    g,
                    w,
                    h,
                    0.025,
                    17
                );
            },
            part === "body"
                ? 256
                : 128,

            part === "body"
                ? 256
                : 128
        );
    }

    /* ====================================================================
       08. PAJAMA / SPORT TEXTURES
       ==================================================================== */

    function pajamaTexture(ctx) {
        return ctx.tex(
            "av2-pajama-pastel-stripe",
            (g, w, h) => {
                g.fillStyle = "#A7BFD8";
                g.fillRect(0, 0, w, h);

                for (let x = 0; x < w; x += 24) {
                    g.fillStyle = "#E9E8E5";

                    g.fillRect(
                        x + 3,
                        0,
                        9,
                        h
                    );

                    g.fillStyle = "#C5D1E2";

                    g.fillRect(
                        x + 15,
                        0,
                        3,
                        h
                    );

                    g.fillStyle =
                        "rgba(0,0,0,0.055)";

                    g.fillRect(
                        x + 12,
                        0,
                        1,
                        h
                    );
                }

                ctx.grain(
                    g, w, h,
                    0.05,
                    72
                );
            },
            128,
            128
        );
    }

    function trackTexture(
        ctx,
        side,
        color
    ) {
        return ctx.tex(
            "av2-sport-track:" +
                side + ":" + color,

            (g, w, h) => {
                g.fillStyle = color;
                g.fillRect(0, 0, w, h);

                const outer =
                    side === "L"
                        ? 0.25
                        : 0.75;

                for (let i = -1; i <= 1; i++) {
                    g.fillStyle = "#EEECE5";

                    g.fillRect(
                        w * outer + i * 6 - 1.5,
                        0,
                        3,
                        h
                    );
                }

                ctx.grain(
                    g, w, h,
                    0.025,
                    51
                );
            },
            128,
            128
        );
    }

    /* ====================================================================
       09. FOOD COSTUME TEXTURES
       ==================================================================== */

    function bananaTexture(ctx) {
        return ctx.tex(
            "av2-banana-peel",
            (g, w, h) => {
                const gradient =
                    g.createLinearGradient(
                        0, 0,
                        w, 0
                    );

                gradient.addColorStop(0, "#D9A92C");
                gradient.addColorStop(0.20, "#F4D54A");
                gradient.addColorStop(0.45, "#FFE774");
                gradient.addColorStop(0.65, "#F6D34D");
                gradient.addColorStop(0.85, "#E5B632");
                gradient.addColorStop(1, "#D9A92C");

                g.fillStyle = gradient;
                g.fillRect(0, 0, w, h);

                // 바나나 껍질의 길게 이어지는 능선.

                for (let i = 0; i < 5; i++) {
                    const x =
                        w * i / 5;

                    g.strokeStyle =
                        "rgba(143,102,28,0.18)";

                    g.lineWidth = 2;

                    g.beginPath();

                    g.moveTo(x + 1, 0);

                    g.quadraticCurveTo(
                        x + 7,
                        h * 0.5,
                        x + 1,
                        h
                    );

                    g.stroke();
                }

                const rand =
                    seededRandom(735);

                // 자연스러운 갈색 숙성 반점.

                for (let i = 0; i < 25; i++) {
                    drawEllipse(
                        g,
                        "rgba(130,83,28,0.22)",
                        rand() * w,
                        h * 0.12 +
                            rand() * h * 0.75,
                        0.5 + rand() * 1.2,
                        0.8 + rand() * 1.7,
                        rand() * PI
                    );
                }
            },
            128,
            128
        );
    }

    function noriTexture(ctx) {
        return ctx.tex(
            "av2-kimbap-nori",
            (g, w, h) => {
                const rand =
                    seededRandom(521);

                g.fillStyle = "#26372F";
                g.fillRect(0, 0, w, h);

                for (let i = 0; i < 1000; i++) {
                    const x = rand() * w;
                    const y = rand() * h;

                    g.fillStyle =
                        i % 2
                            ? "rgba(103,137,91,0.13)"
                            : "rgba(0,0,0,0.15)";

                    g.beginPath();

                    g.ellipse(
                        x,
                        y,
                        1 + rand() * 3,
                        0.5 + rand() * 1.5,
                        rand() * PI,
                        0,
                        TAU
                    );

                    g.fill();
                }

                // 말린 김의 불규칙한 결.

                for (let i = 0; i < 20; i++) {
                    const x = rand() * w;

                    g.strokeStyle =
                        "rgba(130,155,103,0.07)";

                    g.lineWidth = 1.4;

                    g.beginPath();

                    g.moveTo(
                        x,
                        rand() * h
                    );

                    g.quadraticCurveTo(
                        x + 10,
                        rand() * h,

                        x - 7,
                        rand() * h
                    );

                    g.stroke();
                }
            },
            128,
            128
        );
    }

    function riceTexture(ctx) {
        return ctx.tex(
            "av2-kimbap-rice",
            (g, w, h) => {
                const rand =
                    seededRandom(822);

                g.fillStyle = "#EBE5D0";
                g.fillRect(0, 0, w, h);

                for (let i = 0; i < 430; i++) {
                    const x = rand() * w;
                    const y = rand() * h;

                    drawEllipse(
                        g,
                        i % 3
                            ? "#F8F5E8"
                            : "#DCD6BF",

                        x, y,
                        1.2 + rand() * 1.8,
                        2.5 + rand() * 2,
                        rand() * PI
                    );
                }
            },
            128,
            128
        );
    }

    function friedTexture(ctx) {
        return ctx.tex(
            "av2-fried-chicken-crust",
            (g, w, h) => {
                const rand =
                    seededRandom(3619);

                g.fillStyle = "#C98A39";
                g.fillRect(0, 0, w, h);

                const palette = [
                    "#E4AD53",
                    "#D99B43",
                    "#F0C36C",
                    "#B7752D",
                    "#9D6025",
                    "#D6A052"
                ];

                // 겹쳐진 튀김옷 조각.

                for (let i = 0; i < 1200; i++) {
                    const x = rand() * w;
                    const y = rand() * h;

                    const radius =
                        1 + rand() * 4.2;

                    const corners =
                        3 + Math.floor(rand() * 4);

                    g.beginPath();

                    for (let j = 0; j < corners; j++) {
                        const angle =
                            TAU * j / corners;

                        const r =
                            radius *
                            (0.6 + rand() * 0.6);

                        const px =
                            x + Math.cos(angle) * r;

                        const py =
                            y + Math.sin(angle) * r;

                        if (j === 0) {
                            g.moveTo(px, py);
                        } else {
                            g.lineTo(px, py);
                        }
                    }

                    g.closePath();

                    g.fillStyle =
                        palette[i % palette.length];

                    g.fill();
                }

                ctx.grain(
                    g, w, h,
                    0.12,
                    84
                );
            },
            256,
            256
        );
    }

    /* ====================================================================
       10. OUTFIT 19 — 드라큘라 망토
       검정 외투 / 와인색 조끼 / 메달 / 높은 깃 / 붉은 안감
       ==================================================================== */

    function out_dracula(P, ch, ctx) {
        const black = "#292630";
        const crimson = "#822D40";

        const C = formalJacket(
            P,
            ch,
            ctx,
            {
                color: black,
                shirt: "#F5EDE3",
                lapel: "#40343F",
                vest: "#773246",
                tieColor: "#AD4558",
                satin: true,
                buttonColor: "#BC9B61",
                goldButtons: true,
                bottom: -0.070
            }
        );

        // 고전적인 드라큘라의 목 장식.

        patchOn(
            C,
            "#F7F0E3",
            [
                [-0.075, 0.520],
                [ 0.075, 0.520],
                [ 0.105, 0.425],
                [ 0.050, 0.360],
                [0, 0.402],
                [-0.050, 0.360],
                [-0.105, 0.425]
            ],
            0.046,
            {},
            1
        );

        // 메달 리본.

        patchOn(
            C,
            crimson,
            [
                [-0.038, 0.500],
                [ 0.038, 0.500],
                [ 0.022, 0.383],
                [-0.022, 0.383]
            ],
            0.056,
            {},
            1
        );

        patchOn(
            C,
            GOLD,
            starPoints(
                0,
                0.366,
                0.051,
                0.024,
                6
            ),
            0.064,
            {
                shine: 80
            },
            0
        );

        buttonOn(
            C,
            "#A93249",
            0,
            0.366,
            0.023,
            true,
            0.077
        );

        // 바깥은 검정, 안쪽은 붉은 곡면 망토.

        cape(
            ctx,
            "#1B1920",
            {
                lining: "#9F3448",
                length: 1.040,
                width: 0.470,
                edge: "#3B2330",
                edgeRadius: 0.010
            }
        );

        // 높이 솟은 드라큘라 칼라.
        // 얼굴 전면으로 나오지 않고 머리 뒤를 감쌈.

        const rows = [
            [0.910, 0.365, 0.265, -0.100, 0.010],
            [0.755, 0.315, 0.240, -0.075, 0.008],
            [0.600, 0.205, 0.168, -0.025, 0]
        ];

        wrapCloth(
            ctx,
            C.parent,
            "#201D27",
            rows,
            {
                start: 1.12,
                end: TAU - 1.12,
                segments: 14,
                openEdge: "#B54D5A",
                openEdgeRadius: 0.009,
                edge: "#29232D",
                name: "dracula_raised_collar"
            }
        );

        // 실제로 겹쳐진 붉은 칼라 안감.

        wrapCloth(
            ctx,
            C.parent,
            "#A73950",
            rows.map(r => [
                r[0] - 0.004,
                r[1] - 0.013,
                r[2] - 0.012,
                r[3],
                r[4]
            ]),
            {
                start: 1.14,
                end: TAU - 1.14,
                segments: 14,
                name: "dracula_collar_lining"
            }
        );

        // 망토 고정 체인.

        seamOn(
            C,
            GOLD,
            [
                [-0.190, 0.512],
                [-0.100, 0.470],
                [0, 0.457],
                [0.100, 0.470],
                [0.190, 0.512]
            ],
            0.008,
            0.046
        );

        [-1, 1].forEach(s => {
            buttonOn(
                C,
                GOLD,
                s * 0.190,
                0.512,
                0.026,
                true,
                0.044
            );
        });
    }

    /* ====================================================================
       11. OUTFIT 20 — 미라 붕대 옷
       붕대 감긴 결 / 겹침 / 풀린 붕대 자락
       ==================================================================== */

    function out_mummy(P, ch, ctx) {
        const bodyMap =
            bandageTexture(ctx, "body");

        const limbMap =
            bandageTexture(ctx, "limb");

        const C = cloth(
            P,
            ctx,
            "#DCD0B4",
            {
                expand: 0.025,
                bottom: -0.060,
                map: bodyMap
            }
        );

        hideTorsoCore(P);

        // 몸통 위에 한 번 더 감긴 실제 입체 붕대.

        [
            {
                y: 0.385,
                angle: 0.12
            },
            {
                y: 0.145,
                angle: -0.16
            }
        ].forEach(item => {
            const row =
                U.profileAt(
                    C.rows,
                    item.y
                );

            const band = ctx.band(
                C.parent,
                "#E9DFC7",
                0,
                item.y,
                0,
                row[1] + 0.012,
                row[2] + 0.012,
                0.058,
                14
            );

            band.rotation.z =
                item.angle;
        });

        // 목 붕대. 얼굴은 가리지 않음.

        ctx.band(
            C.parent,
            "#E2D7BE",
            0,
            0.590,
            0,
            0.145,
            0.128,
            0.065,
            12
        );

        mappedArms(
            P,
            ctx,
            {
                upper: limbMap,
                lower: limbMap
            },
            {
                radius: 0.126,
                gloveColor: "#D9CCAF",
                cuff: "#C5B79D"
            }
        );

        // 손 위 붕대 겹침.

        eachArm(
            ctx,
            (arm, fore, hand) => {
                ctx.band(
                    hand,
                    "#E8DDC6",
                    0,
                    -0.070,
                    0.006,
                    0.094,
                    0.081,
                    0.025,
                    10
                );
            }
        );

        mappedLegs(
            P,
            ctx,
            {
                hip: limbMap,
                upper: limbMap,
                lower: limbMap
            },
            {
                extra: 0.005
            }
        );

        setBoots(
            ctx,
            "#D7CAAE",
            {
                sole: "#B0A287",
                width: 0.116,
                shaftHeight: 0.045,
                shaftRadius: 0.090,
                height: 0.085
            }
        );

        // 발등 붕대.

        eachLeg(
            ctx,
            (leg, shin, foot) => {
                ctx.tube(
                    foot,
                    "#F0E6D0",
                    [
                        [-0.088, 0.026, 0.083],
                        [0, 0.080, 0.093],
                        [0.088, 0.026, 0.083]
                    ],
                    0.013,
                    6,
                    4
                );
            }
        );

        // 풀려서 내려오는 붕대 자락.

        const looseA = drape(
            ctx,
            C.parent,
            [
                [0.370, 0.033, -0.177, 0.010, 0],
                [0.220, 0.042, -0.230, 0.018, 0.008],
                [0.060, 0.038, -0.290, 0.025, 0.013],
                [-0.120, 0.028, -0.340, 0.018, 0.010]
            ],
            "#E0D4B8",
            {
                centerX: 0.200,
                segments: 5,
                edge: "#BCAD92",
                edgeRadius: 0.004,
                name: "loose_bandage_back"
            }
        );

        looseA.name =
            "mummy_bandage_tail";

        eachArm(
            ctx,
            (arm, fore, hand, s) => {
                if (s > 0) {
                    return;
                }

                drape(
                    ctx,
                    fore,
                    [
                        [-0.120, 0.035, -0.085, 0.006, 0],
                        [-0.210, 0.030, -0.117, 0.009, 0.005],
                        [-0.335, 0.023, -0.148, 0.015, 0.008]
                    ],
                    "#E7DDC4",
                    {
                        segments: 5,
                        centerX: -0.025,
                        edgeRadius: 0.004,
                        name: "mummy_wrist_bandage_tail"
                    }
                );
            }
        );
    }

    /* ====================================================================
       12. OUTFIT 21 — 해골 쫄쫄이
       갈비뼈 / 척추 / 골반 / 팔다리 뼈 프린트
       ==================================================================== */

    function out_skeleton(P, ch, ctx) {
        const C = cloth(
            P,
            ctx,
            "#222329",
            {
                expand: 0.013,
                bottom: -0.055,
                map: skeletonTexture(
                    ctx,
                    "body"
                )
            }
        );

        hideTorsoCore(P);

        crewNeck(
            C,
            "#191A20",
            0.137
        );

        mappedArms(
            P,
            ctx,
            {
                upper: skeletonTexture(
                    ctx,
                    "upperArm"
                ),

                lower: skeletonTexture(
                    ctx,
                    "forearm"
                )
            },
            {
                radius: 0.119,
                gloveColor: "#25262C"
            }
        );

        mappedLegs(
            P,
            ctx,
            {
                hip: skeletonTexture(
                    ctx,
                    "hip"
                ),

                upper: skeletonTexture(
                    ctx,
                    "thigh"
                ),

                lower: skeletonTexture(
                    ctx,
                    "shin"
                )
            }
        );

        // 장갑 위 손가락 뼈 문양.

        eachArm(
            ctx,
            (arm, fore, hand) => {
                for (let i = -1; i <= 1; i++) {
                    ctx.box(
                        hand,
                        "#E6E4D8",
                        i * 0.034,
                        -0.081,
                        0.080,
                        0.015,
                        0.055,
                        0.007
                    );

                    ctx.box(
                        hand,
                        "#DAD8CC",
                        i * 0.033,
                        -0.130,
                        0.061,
                        0.015,
                        0.025,
                        0.007
                    );
                }
            }
        );

        setBoots(
            ctx,
            "#23242A",
            {
                sole: "#191A1E",
                shaftHeight: 0.035,
                width: 0.111,
                height: 0.085
            }
        );

        // 발등 뼈 무늬.

        eachLeg(
            ctx,
            (leg, shin, foot) => {
                for (let i = -1; i <= 1; i++) {
                    const bone = ctx.box(
                        foot,
                        "#EAE6DA",
                        i * 0.039,
                        0.063,
                        0.103,
                        0.017,
                        0.008,
                        0.075
                    );

                    bone.rotation.x = 0.21;
                }
            }
        );
    }

    /* ====================================================================
       13. OUTFIT 22 — 저승사자 도포
       검은 도포 / 흰 동정 / 넓은 소매 / 고름 / 긴 자락

       갓은 모자 슬롯 hooks.extras에서 별도 장착.
       ==================================================================== */

    function out_grim(P, ch, ctx) {
        const black = "#24252C";
        const outer = "#30313A";
        const white = "#EEECE1";

        const C = cloth(
            P,
            ctx,
            black,
            {
                expand: 0.032,
                bottom: -0.100,
                fabric: "wool",
                flare: 0.020
            }
        );

        hideTorsoCore(P);

        // 안쪽 저고리.

        patchOn(
            C,
            "#393B44",
            [
                [-0.123, 0.603],
                [ 0.123, 0.603],
                [ 0.185, 0.410],
                [ 0.062, 0.235],
                [-0.080, 0.235],
                [-0.185, 0.410]
            ],
            0.012,
            {},
            2
        );

        // 한복의 교차하는 흰 동정.

        patchOn(
            C,
            white,
            [
                [-0.125, 0.606],
                [-0.063, 0.608],
                [ 0.143, 0.278],
                [ 0.080, 0.240],
                [-0.048, 0.428]
            ],
            0.027,
            {},
            2
        );

        patchOn(
            C,
            white,
            [
                [ 0.120, 0.605],
                [ 0.065, 0.607],
                [-0.135, 0.289],
                [-0.080, 0.245],
                [ 0.052, 0.441]
            ],
            0.035,
            {},
            2
        );

        // 검정 겉섶.

        patchOn(
            C,
            outer,
            [
                [0.140, 0.585],
                [0.210, 0.489],
                [-0.105, 0.027],
                [-0.207, 0.048],
                [-0.112, 0.285]
            ],
            0.022,
            {},
            2
        );

        seamOn(
            C,
            "#15161B",
            [
                [0.140, 0.579],
                [0.045, 0.430],
                [-0.055, 0.285],
                [-0.158, 0.110]
            ],
            0.004,
            0.039
        );

        // 허리 고름.

        hemBand(
            C,
            "#17181E",
            0.065,
            0.061,
            0.011
        );

        bowOn(
            C,
            "#393A43",
            0.123,
            0.070,
            0.70
        );

        patchOn(
            C,
            "#272830",
            [
                [0.103, 0.066],
                [0.142, 0.065],
                [0.180,-0.192],
                [0.130,-0.155]
            ],
            0.045,
            {
                side: T.DoubleSide
            },
            1
        );

        // 길게 내려오는 도포 자락.
        // 앞이 열려 있는 원주형 곡면.

        wrapCloth(
            ctx,
            C.parent,
            black,
            [
                [0.020, 0.298, 0.188, 0, 0.004],
                [-0.135, 0.335, 0.220, -0.005, 0.012],
                [-0.290, 0.365, 0.260, -0.025, 0.018],
                [-0.440, 0.396, 0.286, -0.045, 0.024],
                [-0.555, 0.415, 0.309, -0.060, 0.028]
            ],
            {
                start: 0.24,
                end: TAU - 0.24,
                segments: 22,
                folds: 5,
                flap: true,
                edge: "#16171D",
                openEdge: "#3A3C46",
                name: "grim_long_robes"
            }
        );

        // 넓고 둥근 전통 소매.

        wideSleeves(
            P,
            ctx,
            black,
            "#1A1B21",
            {
                radius: 0.146,
                flare: 0.063,
                cuffHeight: 0.047,
                inner: white
            }
        );

        // 갓끈 느낌의 옷깃 아래 검은 매듭.
        // head나 얼굴 전면은 침범하지 않음.

        ctx.tube(
            C.parent,
            "#191A20",
            [
                [-0.095, 0.615, 0.125],
                [-0.045, 0.575, 0.160],
                [0, 0.556, 0.175],
                [0.045, 0.575, 0.160],
                [0.095, 0.615, 0.125]
            ],
            0.006,
            8,
            4
        );
    }

    /* ====================================================================
       14. OUTFIT 23 — 해적 선장 코트
       붉은 롱코트 / 금장 / 조끼 / 큰 커프스 / 벨트
       ==================================================================== */

    function out_pirate(P, ch, ctx) {
        const red = "#982F3F";
        const deep = "#702634";

        const C = cloth(
            P,
            ctx,
            red,
            {
                expand: 0.043,
                bottom: -0.115,
                fabric: "wool",
                flare: 0.035
            }
        );

        hideTorsoCore(P);

        // 안쪽 베이지색 셔츠.

        patchOn(
            C,
            "#EDE4CE",
            [
                [-0.120, 0.610],
                [ 0.120, 0.610],
                [ 0.160, 0.455],
                [ 0.100, 0.245],
                [-0.100, 0.245],
                [-0.160, 0.455]
            ],
            0.013,
            {},
            2
        );

        // 짙은 조끼.

        patchOn(
            C,
            "#50393B",
            [
                [-0.115, 0.475],
                [0, 0.370],
                [0.115, 0.475],
                [0.139, 0.040],
                [-0.139, 0.040]
            ],
            0.024,
            {},
            2
        );

        // 셔츠 목의 러플.

        for (let i = 0; i < 3; i++) {
            const y =
                0.540 - i * 0.047;

            patchOn(
                C,
                i % 2
                    ? "#DED5C0"
                    : "#F4ECD8",

                [
                    [-0.067 + i * 0.009, y],
                    [ 0.067 - i * 0.009, y],
                    [ 0.055, y - 0.038],
                    [0, y - 0.051],
                    [-0.055, y - 0.038]
                ],
                0.044 + i * 0.002,
                {},
                1
            );
        }

        // 금색 파이핑이 들어간 넓은 라펠.

        [-1, 1].forEach(s => {
            const points =
                mirrorPoints(
                    [
                        [0.120, 0.603],
                        [0.230, 0.550],
                        [0.267, 0.428],
                        [0.170, 0.450],
                        [0.125, 0.190],
                        [0.060, 0.160],
                        [0.095, 0.415]
                    ],
                    s
                );

            patchOn(
                C,
                deep,
                points,
                0.033,
                {},
                2
            );

            seamOn(
                C,
                GOLD,
                points.slice(0, 6),
                0.0065,
                0.041
            );

            // 코트 양쪽 금장 단추.

            for (let i = 0; i < 4; i++) {
                buttonOn(
                    C,
                    "#D9B564",
                    s * 0.168,
                    0.345 - i * 0.080,
                    0.020,
                    true,
                    0.041
                );
            }

            weltPocket(
                C,
                deep,
                s * 0.202,
                0.087,
                0.115
            );
        });

        belt(
            C,
            "#392D2B",
            {
                y: 0.010,
                height: 0.076,
                buckleColor: "#D6AE59",
                buckleWidth: 0.125
            }
        );

        // 길게 흐르는 뒤쪽과 옆쪽 코트.

        wrapCloth(
            ctx,
            C.parent,
            red,
            [
                [0.020, 0.306, 0.205, 0, 0.004],
                [-0.120, 0.340, 0.231, -0.010, 0.012],
                [-0.270, 0.370, 0.264, -0.035, 0.018],
                [-0.430, 0.400, 0.290, -0.050, 0.028],
                [-0.490, 0.409, 0.301, -0.055, 0.032]
            ],
            {
                start: 0.46,
                end: TAU - 0.46,
                segments: 20,
                folds: 4,
                edge: GOLD,
                edgeRadius: 0.008,
                openEdge: "#BD984F",
                flap: true,
                name: "pirate_long_coat"
            }
        );

        wideSleeves(
            P,
            ctx,
            red,
            deep,
            {
                radius: 0.146,
                flare: 0.036,
                cuffHeight: 0.083,
                inner: "#EDE4D0"
            }
        );

        eachArm(
            ctx,
            (arm, fore, hand, s) => {
                // 커프스 금장 테두리.

                cuffBand(
                    ctx,
                    fore,
                    GOLD,
                    -0.183,
                    0.186,
                    0.168,
                    0.015
                );

                cuffBand(
                    ctx,
                    fore,
                    GOLD,
                    -0.237,
                    0.186,
                    0.168,
                    0.015
                );

                // 소매 금 단추.

                [-0.199, -0.227].forEach(y => {
                    ctx.button(
                        fore,
                        "#DBB75F",
                        s * 0.046,
                        y,
                        0.168,
                        0.013,
                        0.009,
                        true
                    );
                });

                // 어깨 견장.

                ctx.loft(
                    arm,
                    "#BFA052",
                    [
                        [0.019, 0.116, 0.096],
                        [0.045, 0.145, 0.105],
                        [0.063, 0.092, 0.073]
                    ],
                    0, 0, 0,
                    10,
                    {
                        shine: 32
                    }
                );
            }
        );
    }

    /* ====================================================================
       15. OUTFIT 24 — 바나나 탈
       노란 곡선형 몸통 / 갈라진 껍질 / 능선 / 꼭지 / 열린 얼굴
       ==================================================================== */

    function out_banana(P, ch, ctx) {
        const yellow = "#F2D14A";
        const peelDark = "#D6AA32";
        const pale = "#FFF0A6";

        const map =
            bananaTexture(ctx);

        // 위아래가 좁고 중간이 불룩하며 중심축이 휘어지는 형태.
        // 단순 노란 원통을 사용하지 않음.

        const C = cloth(
            P,
            ctx,
            yellow,
            {
                rows: [
                    [-0.275, 0.155, 0.145, 0.015, -0.100],
                    [-0.220, 0.255, 0.207, 0.022, -0.075],
                    [-0.100, 0.340, 0.253, 0.040, -0.045],
                    [ 0.130, 0.355, 0.270, 0.055,  0.015],
                    [ 0.350, 0.320, 0.245, 0.035,  0.055],
                    [ 0.535, 0.286, 0.210, 0.010,  0.040],
                    [ 0.655, 0.225, 0.176,-0.005,  0.015]
                ],
                segments: 18,
                map
            }
        );

        hideTorsoCore(P);

        // 껍질의 긴 융기 능선.

        [-1, 1].forEach(s => {
            seamOn(
                C,
                s < 0 ? "#E0B63C" : "#FFE581",
                [
                    [s * 0.173, -0.192],
                    [s * 0.244, -0.060],
                    [s * 0.262, 0.180],
                    [s * 0.213, 0.395],
                    [s * 0.163, 0.548]
                ],
                0.009,
                0.008
            );
        });

        // 앞쪽으로 벗겨진 밝은 바나나 과육.

        ellipseOn(
            C,
            "#F9E6A0",
            0.020,
            0.280,
            0.164,
            0.286,
            0.018,
            {},
            18
        );

        // 갈라진 껍질의 좌우 조각.
        // 각각 별도의 휘어진 곡면, 안쪽은 밝은색.

        [-1, 1].forEach(s => {
            const petal = ctx.group(
                C.parent,
                s * 0.220,
                0.035,
                0.110,
                "banana_peel_flap"
            );

            petal.rotation.z =
                s * 0.22;

            petal.rotation.y =
                s * 0.35;

            const rows = [
                [-0.150, 0.035, 0.025, 0.015],
                [-0.055, 0.100, 0.034, 0.045],
                [ 0.105, 0.120, 0.039, 0.065],
                [ 0.255, 0.092, 0.033, 0.120],
                [ 0.375, 0.045, 0.022, 0.183],
                [ 0.425, 0.006, 0.007, 0.230]
            ];

            const shell = ctx.loft(
                petal,
                yellow,
                rows,
                0, 0, 0,
                10
            );

            shell.userData.flap = 1;

            const inner = ctx.loft(
                petal,
                pale,
                rows.map(r => [
                    r[0],
                    r[1] * 0.77,
                    r[2] * 0.45,
                    r[3] + 0.028
                ]),
                0, 0, 0,
                8
            );

            inner.userData.flap = 1;
        });

        // 얼굴이 드러나는 바나나 후드.

        const H = openHood(
            P,
            ctx,
            yellow,
            {
                rx: 0.633,
                ry: 0.660,
                rz: 0.638,
                opening: 1.17,
                rim: "#FFE482",
                rimRadius: 0.026,
                map,
                name: "banana_face_opening"
            }
        );

        // 위로 휘어진 바나나 꼭지.

        const stem = ctx.loft(
            H.parent,
            "#D1B440",
            [
                [0.585, 0.102, 0.083, -0.055, 0.012],
                [0.635, 0.095, 0.075, -0.075, 0.016],
                [0.700, 0.068, 0.062, -0.098, 0.043],
                [0.768, 0.050, 0.048, -0.125, 0.075],
                [0.805, 0.043, 0.041, -0.146, 0.087]
            ],
            0, 0, 0,
            10
        );

        stem.name =
            "banana_curved_stem";

        ctx.ell(
            H.parent,
            "#726039",
            0.087,
            0.804,
            -0.146,
            0.045,
            0.018,
            0.043,
            9,
            5
        );

        sleeves(
            P,
            ctx,
            yellow,
            {
                radius: 0.140,
                cuff: peelDark
            }
        );

        setLegs(
            P,
            ctx,
            "#E9C444",
            {
                wide: 0.005
            }
        );

        setBoots(
            ctx,
            "#5F4E32",
            {
                sole: "#403724",
                height: 0.083,
                width: 0.109,
                shaftHeight: 0.045
            }
        );
    }

    /* ====================================================================
       16. OUTFIT 25 — 김밥 탈
       김의 질감 / 밥알 / 실제 재료가 들어간 단면 / 얼굴 구멍
       ==================================================================== */

    function out_kimbap(P, ch, ctx) {
        const nori = "#26392E";

        const noriMap =
            noriTexture(ctx);

        const riceMap =
            riceTexture(ctx);

        const C = cloth(
            P,
            ctx,
            nori,
            {
                rows: [
                    [-0.235, 0.282, 0.230],
                    [-0.200, 0.350, 0.287],
                    [-0.080, 0.376, 0.304],
                    [ 0.350, 0.385, 0.310],
                    [ 0.535, 0.363, 0.287],
                    [ 0.635, 0.283, 0.224]
                ],
                segments: 20,
                map: noriMap
            }
        );

        hideTorsoCore(P);

        // 앞쪽에 보이는 커다란 김밥 단면.

        ellipseOn(
            C,
            "#172820",
            0,
            0.245,
            0.305,
            0.306,
            0.012,
            {},
            20
        );

        ellipseOn(
            C,
            "#FFFFFF",
            0,
            0.245,
            0.268,
            0.270,
            0.024,
            {
                map: riceMap
            },
            20
        );

        // 계란 지단.

        patchOn(
            C,
            "#E7B849",
            [
                [-0.126, 0.335],
                [-0.020, 0.363],
                [ 0.005, 0.283],
                [-0.108, 0.260]
            ],
            0.041,
            {},
            1
        );

        // 노란 단무지.

        patchOn(
            C,
            "#F3D43E",
            [
                [0.055, 0.360],
                [0.152, 0.340],
                [0.138, 0.248],
                [0.037, 0.266]
            ],
            0.046,
            {},
            1
        );

        // 붉은 당근.

        patchOn(
            C,
            "#D97C42",
            [
                [-0.105, 0.205],
                [-0.020, 0.235],
                [ 0.040, 0.150],
                [-0.040, 0.122]
            ],
            0.044,
            {},
            1
        );

        // 시금치.

        ellipseOn(
            C,
            "#407B46",
            -0.117,
            0.170,
            0.047,
            0.063,
            0.044,
            {},
            10
        );

        ellipseOn(
            C,
            "#71954D",
            -0.101,
            0.179,
            0.022,
            0.044,
            0.052,
            {},
            10
        );

        // 분홍색 햄.

        ellipseOn(
            C,
            "#D68F91",
            0.100,
            0.172,
            0.055,
            0.047,
            0.046,
            {},
            12
        );

        // 우엉.

        patchOn(
            C,
            "#8D6849",
            [
                [0.038, 0.255],
                [0.088, 0.255],
                [0.108, 0.215],
                [0.053, 0.210]
            ],
            0.050,
            {},
            1
        );

        // 단면 재료 사이의 밥알 몇 개.

        [
            [-0.180, 0.325],
            [ 0.182, 0.280],
            [-0.170, 0.100],
            [ 0.130, 0.055],
            [ 0.018, 0.407]
        ].forEach(p => {
            ctx.ell(
                C.parent,
                "#F8F4E5",
                p[0],
                p[1],
                C.z(p[0], p[1], 0.037),
                0.014,
                0.022,
                0.008,
                7,
                4
            );
        });

        // 김으로 둘러싸인 얼굴 구멍과 흰 밥 테두리.

        openHood(
            P,
            ctx,
            nori,
            {
                rx: 0.635,
                ry: 0.650,
                rz: 0.638,
                opening: 1.15,
                map: noriMap,
                rim: "#F1EBDC",
                rimRadius: 0.047,
                name: "kimbap_face_opening"
            }
        );

        sleeves(
            P,
            ctx,
            nori,
            {
                radius: 0.142,
                map: noriMap,
                cuff: "#1E3026"
            }
        );

        setLegs(
            P,
            ctx,
            "#293D30"
        );

        setBoots(
            ctx,
            "#202E25",
            {
                sole: "#17231C",
                shaftHeight: 0.055,
                width: 0.111,
                height: 0.089
            }
        );
    }

    /* ====================================================================
       17. OUTFIT 26 — 치킨 인형탈
       바삭한 튀김옷 / 비대칭 닭다리 형태 / 뼈 장식
       ==================================================================== */

    function out_chicken(P, ch, ctx) {
        const crust = "#C98A39";

        const map =
            friedTexture(ctx);

        const C = cloth(
            P,
            ctx,
            crust,
            {
                rows: [
                    [-0.220, 0.155, 0.145, 0.005, 0.070],
                    [-0.140, 0.242, 0.218, 0.020, 0.045],
                    [ 0.020, 0.338, 0.286, 0.040, 0.012],
                    [ 0.240, 0.385, 0.325, 0.025,-0.020],
                    [ 0.430, 0.350, 0.285, 0.015,-0.030],
                    [ 0.570, 0.270, 0.222, 0.005,-0.010],
                    [ 0.640, 0.205, 0.170]
                ],
                segments: 20,
                map,
                pleats: 0.018
            }
        );

        hideTorsoCore(P);

        // 실제 입체적인 바삭한 튀김옷 돌기.
        // 텍스처가 기본 질감을 담당하고 큰 돌기만 메시 사용.

        const rand =
            seededRandom(8103);

        for (let i = 0; i < 14; i++) {
            const angle =
                TAU * i / 14;

            const y =
                0.050 + rand() * 0.410;

            const row =
                U.profileAt(
                    C.rows,
                    y
                );

            const size =
                0.035 + rand() * 0.024;

            const bump = ctx.ell(
                C.parent,
                i % 3 === 0
                    ? "#D9A04A"
                    : "#D19543",

                Math.sin(angle) *
                    (row[1] - 0.008) +
                    (row[4] || 0),

                y,

                Math.cos(angle) *
                    (row[2] - 0.006) +
                    (row[3] || 0),

                size * 1.15,
                size * 0.80,
                size * 0.75,

                7,
                4
            );

            bump.rotation.z =
                rand() * PI;

            bump.rotation.y =
                angle;
        }

        // 아래쪽에 보이는 닭다리 뼈 모양 장식.

        const bone = ctx.group(
            C.parent,
            0.205,
            -0.070,
            0.220,
            "chicken_drumstick_bone"
        );

        bone.rotation.z = 0.36;

        ctx.loft(
            bone,
            "#EEE1BF",
            [
                [-0.176, 0.036, 0.033],
                [-0.140, 0.046, 0.041],
                [-0.020, 0.045, 0.042],
                [0.024, 0.053, 0.048]
            ],
            0, 0, 0,
            9
        );

        [-1, 1].forEach(s => {
            ctx.ell(
                bone,
                "#F4E8CA",
                s * 0.041,
                -0.170,
                0,
                0.052,
                0.045,
                0.042,
                9,
                5
            );
        });

        // 머리 부분까지 튀김옷을 연결하되 얼굴은 열어 둠.

        openHood(
            P,
            ctx,
            crust,
            {
                rx: 0.655,
                ry: 0.655,
                rz: 0.645,
                opening: 1.18,
                map,
                ripple: 0.024,
                rim: "#E2B46A",
                rimRadius: 0.035,
                name: "chicken_face_opening"
            }
        );

        sleeves(
            P,
            ctx,
            crust,
            {
                radius: 0.154,
                map,
                cuff: "#B77A32"
            }
        );

        // 날개처럼 부풀어 오른 어깨.

        eachArm(
            ctx,
            (arm, fore, hand, s) => {
                const wing = ctx.ell(
                    arm,
                    "#FFFFFF",
                    s * 0.025,
                    -0.095,
                    -0.005,
                    0.125,
                    0.168,
                    0.119,
                    10,
                    6,
                    {
                        map
                    }
                );

                wing.rotation.z =
                    s * 0.15;
            }
        );

        setLegs(
            P,
            ctx,
            "#C78D42"
        );

        setBoots(
            ctx,
            "#8B6133",
            {
                sole: "#654524",
                shaftHeight: 0.045,
                height: 0.085
            }
        );
    }

    /* ====================================================================
       18. OUTFIT 27 — 기사 갑옷
       판금 흉갑 / 리벳 / 견갑 / 팔꿈치 보호대 / 허리 가드
       ==================================================================== */

    function out_knight(P, ch, ctx) {
        const steel = "#A5B0BC";
        const bright = "#D7DEE3";
        const shadow = "#677581";
        const inner = "#333A45";

        const metal = {
            shine: 100,
            specular: "#E6E9F0"
        };

        const C = cloth(
            P,
            ctx,
            steel,
            {
                expand: 0.052,
                depth: 1.10,
                bottom: -0.045,
                material: metal,
                segments: 16
            }
        );

        hideTorsoCore(P);

        // 입체 흉갑 중심판.

        patchOn(
            C,
            bright,
            [
                [-0.205, 0.523],
                [ 0.205, 0.523],
                [ 0.267, 0.382],
                [ 0.163, 0.220],
                [0, 0.160],
                [-0.163, 0.220],
                [-0.267, 0.382]
            ],
            0.026,
            metal,
            2
        );

        // 흉갑의 중앙 능선.

        seamOn(
            C,
            "#E1E7EB",
            [
                [0, 0.520],
                [0, 0.422],
                [0, 0.305],
                [0, 0.180]
            ],
            0.009,
            0.038
        );

        [-1, 1].forEach(s => {
            seamOn(
                C,
                shadow,
                [
                    [s * 0.199, 0.520],
                    [s * 0.260, 0.384],
                    [s * 0.159, 0.225],
                    [0, 0.163]
                ],
                0.007,
                0.036
            );

            // 판금 고정 리벳.

            [
                [s * 0.184, 0.493],
                [s * 0.226, 0.385],
                [s * 0.150, 0.249]
            ].forEach(p => {
                buttonOn(
                    C,
                    shadow,
                    p[0],
                    p[1],
                    0.012,
                    true,
                    0.044
                );
            });
        });

        // 복부에 겹쳐진 판금.

        [0.120, 0.065, 0.010].forEach((y, i) => {
            patchOn(
                C,
                i % 2 ? steel : "#B7C1CB",
                [
                    [-0.213, y + 0.030],
                    [ 0.213, y + 0.030],
                    [ 0.191, y - 0.031],
                    [0, y - 0.046],
                    [-0.191, y - 0.031]
                ],
                0.018 + i * 0.006,
                metal,
                1
            );
        });

        // 목 보호대.

        ctx.band(
            C.parent,
            shadow,
            0,
            0.592,
            0,
            0.167,
            0.140,
            0.075,
            12,
            metal
        );

        ctx.band(
            C.parent,
            bright,
            0,
            0.620,
            0,
            0.159,
            0.134,
            0.025,
            12,
            metal
        );

        // 가슴 기사단 엠블럼.

        badgeOn(
            C,
            "#BCA26A",
            0,
            0.372,
            0.049
        );

        // 관절 내부의 어두운 보호복.

        sleeves(
            P,
            ctx,
            inner,
            {
                radius: 0.130,
                cuff: inner
            }
        );

        eachArm(
            ctx,
            (arm, fore, hand, s) => {
                // 둥근 견갑.

                ctx.loft(
                    arm,
                    steel,
                    [
                        [-0.120, 0.115, 0.114],
                        [-0.087, 0.172, 0.155],
                        [-0.025, 0.183, 0.170],
                        [ 0.040, 0.148, 0.145],
                        [ 0.095, 0.075, 0.079]
                    ],
                    s * 0.018,
                    0,
                    0,
                    12,
                    metal
                );

                // 겹쳐진 견갑 끝단.

                cuffBand(
                    ctx,
                    arm,
                    bright,
                    -0.092,
                    0.172,
                    0.155,
                    0.039,
                    metal
                );

                // 상완 금속판.

                ctx.loft(
                    arm,
                    steel,
                    [
                        [-0.248, 0.096, 0.095],
                        [-0.219, 0.122, 0.117],
                        [-0.120, 0.133, 0.125]
                    ],
                    0, 0, 0,
                    10,
                    metal
                );

                // 팔꿈치 보호판.

                ctx.ell(
                    fore,
                    bright,
                    0,
                    -0.025,
                    0.077,
                    0.109,
                    0.088,
                    0.067,
                    10,
                    5,
                    metal
                );

                // 전완 갑옷.

                ctx.loft(
                    fore,
                    steel,
                    [
                        [-0.233, 0.077, 0.075],
                        [-0.197, 0.103, 0.096],
                        [-0.090, 0.118, 0.106],
                        [-0.058, 0.105, 0.099]
                    ],
                    0, 0, 0,
                    10,
                    metal
                );

                cuffBand(
                    ctx,
                    fore,
                    shadow,
                    -0.222,
                    0.091,
                    0.086,
                    0.027,
                    metal
                );

                glove(
                    ctx,
                    hand,
                    steel,
                    s,
                    {
                        material: metal,
                        knuckles: true
                    }
                );
            }
        );

        hideSkin(
            P,
            [
                "foreL", "foreR",
                "handL", "handR"
            ]
        );

        setLegs(
            P,
            ctx,
            inner
        );

        // 허리 아래 독립된 판금 가드 4장.

        for (let i = 0; i < 4; i++) {
            const angle =
                PI * 0.25 +
                i * PI * 0.5;

            const guard = ctx.group(
                layer(ctx, "body"),
                Math.sin(angle) * 0.245,
                0.530,
                Math.cos(angle) * 0.160,
                "knight_waist_guard"
            );

            guard.rotation.y =
                angle;

            guard.rotation.x =
                -0.12;

            const plate = ctx.loft(
                guard,
                steel,
                [
                    [-0.190, 0.072, 0.018, 0.052],
                    [-0.140, 0.105, 0.030, 0.039],
                    [-0.025, 0.113, 0.035, 0.015],
                    [0.022, 0.095, 0.025]
                ],
                0, 0, 0,
                8,
                metal
            );

            plate.userData.flap = 1;

            ctx.button(
                guard,
                shadow,
                0,
                -0.015,
                0.047,
                0.012,
                0.008,
                true
            );
        }

        // 허벅지 / 무릎 / 정강이 판금.

        eachLeg(
            ctx,
            (leg, shin) => {
                ctx.ell(
                    leg,
                    steel,
                    0,
                    -0.105,
                    0.083,
                    0.110,
                    0.130,
                    0.066,
                    10,
                    6,
                    metal
                );

                ctx.ell(
                    shin,
                    bright,
                    0,
                    -0.018,
                    0.096,
                    0.111,
                    0.077,
                    0.066,
                    10,
                    6,
                    metal
                );

                ctx.loft(
                    shin,
                    steel,
                    [
                        [-0.229, 0.090, 0.092],
                        [-0.180, 0.102, 0.113],
                        [-0.080, 0.115, 0.125],
                        [-0.050, 0.105, 0.112]
                    ],
                    0, 0, 0,
                    10,
                    metal
                );
            }
        );

        setBoots(
            ctx,
            steel,
            {
                sole: "#414A55",
                width: 0.127,
                shaftHeight: 0.065,
                shaftRadius: 0.105,
                toe: bright,
                material: metal
            }
        );
    }

    /* ====================================================================
       19. OUTFIT 28 — 판다 잠옷
       흰 배 / 검정 팔다리 / 부드러운 털 / 뒤쪽 후드

       판다 귀는 별도 모자 슬롯에 위임.
       ==================================================================== */

    function out_panda(P, ch, ctx) {
        const white = "#EEEDE5";
        const black = "#35343A";

        const C = cloth(
            P,
            ctx,
            white,
            {
                expand: 0.050,
                depth: 1.14,
                bottom: -0.100,
                fabric: "fur"
            }
        );

        hideTorsoCore(P);

        // 밝고 둥글게 나온 배.

        ctx.ell(
            C.parent,
            "#F7F5ED",
            0,
            0.235,
            0.169,
            0.238,
            0.267,
            0.090,
            14,
            8
        );

        // 뒤로 내려놓은 검정 판다 후드.

        ctx.loft(
            C.parent,
            black,
            [
                [0.355, 0.110, 0.075, -0.225],
                [0.410, 0.220, 0.125, -0.210],
                [0.530, 0.258, 0.142, -0.183],
                [0.600, 0.205, 0.091, -0.115],
                [0.635, 0.145, 0.052, -0.095]
            ],
            0, 0, 0,
            12
        );

        ctx.ell(
            C.parent,
            white,
            0,
            0.585,
            -0.184,
            0.169,
            0.035,
            0.084,
            10,
            5
        );

        // 중앙 지퍼.

        ctx.tube(
            C.parent,
            "#B8B7B0",
            [
                [0, 0.018, 0.223],
                [0, 0.200, 0.263],
                [0, 0.380, 0.253],
                [0, 0.535, 0.177]
            ],
            0.006,
            8,
            4
        );

        ctx.box(
            C.parent,
            "#777A7C",
            0,
            0.510,
            0.209,
            0.026,
            0.042,
            0.012
        );

        sleeves(
            P,
            ctx,
            black,
            {
                radius: 0.150,
                fabric: "fur",
                cuff: "#28282D"
            }
        );

        setLegs(
            P,
            ctx,
            black,
            {
                wide: 0.013,
                fabric: "fur"
            }
        );

        setBoots(
            ctx,
            black,
            {
                sole: "#27272D",
                width: 0.124,
                height: 0.096,
                shaftHeight: 0.060
            }
        );

        // 판다 발바닥 모양.

        eachLeg(
            ctx,
            (leg, shin, foot) => {
                ctx.ell(
                    foot,
                    "#A8A0A2",
                    0,
                    0.045,
                    0.169,
                    0.049,
                    0.019,
                    0.023,
                    9,
                    5
                );

                for (let i = -1; i <= 1; i++) {
                    ctx.ell(
                        foot,
                        "#A8A0A2",
                        i * 0.030,
                        0.029,
                        0.207,
                        0.013,
                        0.013,
                        0.008,
                        6,
                        4
                    );
                }
            }
        );

        // 작은 둥근 꼬리.
        // 별도의 꼬리 아이템을 장착한 경우 중복 생성 방지.

        if (!ctx.eq.tail) {
            ctx.ell(
                layer(ctx, "body"),
                white,
                0,
                0.540,
                -0.205,
                0.095,
                0.091,
                0.108,
                10,
                6
            );
        }
    }

    /* ====================================================================
       20. OUTFIT 29 — 줄무늬 잠옷
       파스텔 스트라이프 / 파자마 칼라 / 단추 / 주머니
       ==================================================================== */

    function out_pajama(P, ch, ctx) {
        const blue = "#A7BFD8";
        const piping = "#EAE9E5";

        const map =
            pajamaTexture(ctx);

        const C = cloth(
            P,
            ctx,
            blue,
            {
                expand: 0.037,
                bottom: -0.090,
                map
            }
        );

        hideTorsoCore(P);

        // 파자마 특유의 열린 깃.

        patchOn(
            C,
            ctx.skin,
            [
                [-0.112, 0.612],
                [ 0.112, 0.612],
                [ 0.070, 0.515],
                [0, 0.425],
                [-0.070, 0.515]
            ],
            0.012,
            {},
            1
        );

        collarOn(
            C,
            "#B7CDE0",
            {
                wide: 1.10,
                gap: 0.053,
                edge: piping
            }
        );

        // 중앙 파이핑.

        rectOn(
            C,
            "#B6CBDD",
            0,
            0.178,
            0.043,
            0.460,
            0.014
        );

        seamOn(
            C,
            piping,
            [
                [-0.023, 0.408],
                [-0.023, 0.150],
                [-0.023,-0.060]
            ],
            0.004,
            0.024
        );

        [0.365, 0.255, 0.145, 0.035].forEach(y => {
            buttonOn(
                C,
                "#F4F0E5",
                0.009,
                y,
                0.017
            );
        });

        // 가슴 주머니도 줄무늬를 유지.

        pocketOn(
            C,
            "#FFFFFF",
            0.175,
            0.325,
            0.126,
            0.133,
            false,
            {
                material: {
                    map
                },
                edge: piping
            }
        );

        rectOn(
            C,
            piping,
            0.175,
            0.385,
            0.126,
            0.015,
            0.027
        );

        hemBand(
            C,
            "#B4C9DE",
            -0.060,
            0.036,
            0.005
        );

        mappedArms(
            P,
            ctx,
            {
                upper: map,
                lower: map
            },
            {
                radius: 0.139,
                cuff: piping
            }
        );

        mappedLegs(
            P,
            ctx,
            {
                hip: map,
                upper: map,
                lower: map
            },
            {
                extra: 0.015,
                cuff: piping
            }
        );

        // 실내에서 신는 폭신한 슬리퍼.

        setBoots(
            ctx,
            "#B4C7DC",
            {
                sole: "#8FA4B9",
                width: 0.126,
                height: 0.073,
                shaftHeight: 0.025,
                trim: "#DCE4EB"
            }
        );

        eachLeg(
            ctx,
            (leg, shin, foot) => {
                ctx.ell(
                    foot,
                    "#CDDCE8",
                    0,
                    0.043,
                    0.123,
                    0.106,
                    0.045,
                    0.091,
                    10,
                    6
                );
            }
        );
    }

    /* ====================================================================
       21. OUTFIT 30 — 산타 옷
       빨간 코트 / 흰 털 / 검정 벨트 / 금장 버클
       ==================================================================== */

    function out_santa(P, ch, ctx) {
        const red = "#BD3447";
        const fur = "#F4F0E5";

        const furMap =
            fabric(
                ctx,
                "#FFFFFF",
                "fur"
            );

        const C = cloth(
            P,
            ctx,
            red,
            {
                expand: 0.048,
                depth: 1.12,
                bottom: -0.150,
                flare: 0.045,
                fabric: "wool"
            }
        );

        hideTorsoCore(P);

        // 목을 감싸는 푹신한 털 깃.

        ctx.loft(
            C.parent,
            fur,
            [
                [0.505, 0.185, 0.149],
                [0.533, 0.231, 0.175],
                [0.584, 0.205, 0.158],
                [0.629, 0.151, 0.125]
            ],
            0, 0, 0,
            14,
            {
                map: furMap
            }
        );

        // 중앙 흰 털 여밈.
        // 단순 평면 대신 몸통을 따라 둥글게 돌출.

        const trimRows = [];

        for (let i = 0; i <= 8; i++) {
            const y =
                -0.110 + i * 0.080;

            trimRows.push([
                y,
                i % 2
                    ? 0.050
                    : 0.054,

                0.030,

                C.z(0, y, 0.010)
            ]);
        }

        ctx.loft(
            C.parent,
            fur,
            trimRows,
            0, 0, 0,
            8,
            {
                map: furMap
            }
        );

        // 코트 하단의 흰 털 밴드.

        hemBand(
            C,
            fur,
            -0.115,
            0.079,
            0.021,
            {
                map: furMap
            }
        );

        // 산타 코트 단추.

        [0.420, 0.310, 0.200].forEach(y => {
            buttonOn(
                C,
                "#C8A467",
                0,
                y,
                0.020,
                true,
                0.049
            );
        });

        // 검은 가죽 벨트.

        belt(
            C,
            "#302B2B",
            {
                y: 0.020,
                height: 0.091,
                buckleColor: "#E4BB59",
                buckleWidth: 0.143,
                loops: true
            }
        );

        sleeves(
            P,
            ctx,
            red,
            {
                radius: 0.150,
                cuff: fur
            }
        );

        eachArm(
            ctx,
            (arm, fore) => {
                cuffBand(
                    ctx,
                    fore,
                    fur,
                    -0.209,
                    0.117,
                    0.111,
                    0.070,
                    {
                        map: furMap
                    }
                );
            }
        );

        setLegs(
            P,
            ctx,
            "#B53243",
            {
                wide: 0.010,
                fabric: "wool"
            }
        );

        // 산타 전용 부츠 재사용.

        ctx.activeShoes =
            "shoe_santa";

        AV2.SHOES.shoe_santa(
            P,
            ch,
            ctx
        );
    }

    /* ====================================================================
       22. OUTFIT 31 — 트레이닝복
       지퍼 트랙재킷 / 소매 삼선 / 주머니 / 고무단
       ==================================================================== */

    function out_sport(P, ch, ctx) {
        const color = "#304D68";
        const trim = "#25394D";

        const C = cloth(
            P,
            ctx,
            color,
            {
                expand: 0.031,
                bottom: -0.070,
                fabric: "track"
            }
        );

        hideTorsoCore(P);

        // 트랙재킷 스탠드칼라.

        ctx.loft(
            C.parent,
            trim,
            [
                [0.535, 0.149, 0.130],
                [0.565, 0.163, 0.138],
                [0.625, 0.159, 0.136],
                [0.652, 0.140, 0.122]
            ],
            0, 0, 0,
            12
        );

        zipperOn(
            C,
            "#BEC9D1",
            0.595,
            -0.040
        );

        // 어깨에서 옆구리로 이어지는 배색.

        [-1, 1].forEach(s => {
            patchOn(
                C,
                "#426784",
                mirrorPoints(
                    [
                        [0.130, 0.592],
                        [0.295, 0.490],
                        [0.310, 0.355],
                        [0.245, 0.125],
                        [0.181, 0.148],
                        [0.227, 0.375]
                    ],
                    s
                ),
                0.012,
                {},
                2
            );

            // 지퍼 주머니.

            seamOn(
                C,
                trim,
                [
                    [s * 0.110, 0.170],
                    [s * 0.185, 0.122],
                    [s * 0.226, 0.060]
                ],
                0.009,
                0.026
            );

            seamOn(
                C,
                "#AABCC9",
                [
                    [s * 0.110, 0.170],
                    [s * 0.180, 0.126],
                    [s * 0.220, 0.070]
                ],
                0.003,
                0.037
            );
        });

        // 작은 가슴 스포츠 엠블럼.

        patchOn(
            C,
            "#F0EEE7",
            [
                [-0.205, 0.370],
                [-0.172, 0.407],
                [-0.135, 0.370],
                [-0.168, 0.352]
            ],
            0.026,
            {},
            0
        );

        hemBand(
            C,
            trim,
            -0.040,
            0.058,
            0.010
        );

        // 소매 삼선 패턴은 바깥쪽 면 UV에 직접 그림.

        mappedArms(
            P,
            ctx,
            {
                upper: side =>
                    trackTexture(
                        ctx,
                        side,
                        color
                    ),

                lower: side =>
                    trackTexture(
                        ctx,
                        side,
                        color
                    )
            },
            {
                radius: 0.138,
                cuff: trim
            }
        );

        mappedLegs(
            P,
            ctx,
            {
                hip: fabric(
                    ctx,
                    color,
                    "track"
                ),

                upper: side =>
                    trackTexture(
                        ctx,
                        side,
                        color
                    ),

                lower: side =>
                    trackTexture(
                        ctx,
                        side,
                        color
                    )
            },
            {
                extra: 0.006,
                cuff: trim
            }
        );
    }

    /* ====================================================================
       23. OUTFIT 32 — 요리사복
       더블 브레스트 / 검정 단추 / 빨간 스카프 / 흰 소매
       ==================================================================== */

    function out_chef(P, ch, ctx) {
        const white = "#F3F1E8";
        const red = "#B83B46";

        const C = cloth(
            P,
            ctx,
            white,
            {
                expand: 0.033,
                bottom: -0.080,
                fabric: "cotton"
            }
        );

        hideTorsoCore(P);

        // 교차해서 여미는 더블 브레스트 앞판.

        patchOn(
            C,
            "#E8E7DF",
            [
                [-0.120, 0.594],
                [ 0.116, 0.594],
                [ 0.190, 0.475],
                [ 0.150, -0.055],
                [-0.100, -0.055]
            ],
            0.012,
            {},
            2
        );

        // 앞판의 봉제선.

        seamOn(
            C,
            "#C8CBC7",
            [
                [0.120, 0.590],
                [0.170, 0.475],
                [0.146, 0.180],
                [0.138,-0.045]
            ],
            0.0045,
            0.022
        );

        // 좌우 더블 단추.

        [-1, 1].forEach(s => {
            [0.427, 0.325, 0.223, 0.121].forEach(y => {
                buttonOn(
                    C,
                    "#35383A",
                    s * 0.080,
                    y,
                    0.020,
                    false,
                    0.032
                );
            });
        });

        // 목 부분의 스탠드칼라.

        ctx.band(
            C.parent,
            white,
            0,
            0.590,
            0,
            0.159,
            0.137,
            0.079,
            12
        );

        // 빨간 셰프 스카프.

        ctx.band(
            C.parent,
            red,
            0,
            0.575,
            0,
            0.169,
            0.147,
            0.038,
            12
        );

        patchOn(
            C,
            red,
            [
                [-0.075, 0.563],
                [ 0.077, 0.563],
                [0.025, 0.468],
                [0.043, 0.375],
                [-0.018, 0.401],
                [-0.022, 0.470]
            ],
            0.039,
            {},
            2
        );

        ctx.ell(
            C.parent,
            "#C84C56",
            0,
            0.482,
            C.z(0, 0.482, 0.048),
            0.033,
            0.032,
            0.026,
            8,
            5
        );

        // 셰프 가슴 포켓.

        pocketOn(
            C,
            "#F4F2EB",
            -0.198,
            0.315,
            0.095,
            0.105,
            false,
            {
                edge: "#CFD0CA"
            }
        );

        // 포켓에 꽂힌 작은 펜.

        boxOn(
            C,
            "#474E58",
            -0.204,
            0.383,
            0.012,
            0.070,
            0.012,
            {},
            0.035
        );

        sleeves(
            P,
            ctx,
            white,
            {
                radius: 0.141,
                cuff: "#DCDDD7",
                buttons: true,
                buttonColor: "#343638"
            }
        );

        eachArm(
            ctx,
            (arm, fore) => {
                cuffBand(
                    ctx,
                    fore,
                    "#E5E5DE",
                    -0.207,
                    0.101,
                    0.097,
                    0.054
                );
            }
        );
    }

    /* ====================================================================
       24. OUTFIT 33 — 원피스
       몸통의 허리 라인 / 리본 / 입체 플레어 스커트
       남녀 체형 모두 착용 가능
       ==================================================================== */

    function out_dress(P, ch, ctx) {
        const rose = "#C58CA8";
        const deep = "#9D6686";

        const rows =
            defaultRows(
                ctx,
                {
                    expand: 0.010,
                    bottom: -0.015,
                    top: 0.595
                }
            );

        // 허리 부분을 잘록하게.

        rows[0][1] = 0.246;
        rows[1][1] = 0.252;
        rows[2][1] = 0.242;

        const C = cloth(
            P,
            ctx,
            rose,
            {
                rows,
                fabric: "cotton",
                segments: 16
            }
        );

        hideTorsoCore(P);

        // 스퀘어넥 느낌의 밝은 목 라인.

        patchOn(
            C,
            ctx.skin,
            [
                [-0.122, 0.592],
                [ 0.122, 0.592],
                [ 0.133, 0.510],
                [ 0.102, 0.465],
                [-0.102, 0.465],
                [-0.133, 0.510]
            ],
            0.012,
            {},
            1
        );

        seamOn(
            C,
            deep,
            [
                [-0.129, 0.550],
                [-0.107, 0.463],
                [ 0.107, 0.463],
                [ 0.129, 0.550]
            ],
            0.008,
            0.023
        );

        // 허리로 이어지는 양쪽 절개선.

        [-1, 1].forEach(s => {
            seamOn(
                C,
                "#B27D99",
                [
                    [s * 0.172, 0.435],
                    [s * 0.135, 0.240],
                    [s * 0.105, 0.040]
                ],
                0.0035,
                0.012
            );
        });

        // 둥근 퍼프 소매.

        eachArm(
            ctx,
            (arm) => {
                ctx.loft(
                    arm,
                    rose,
                    [
                        [-0.170, 0.108, 0.098],
                        [-0.139, 0.148, 0.135],
                        [-0.063, 0.165, 0.151],
                        [0.022, 0.131, 0.123],
                        [0.078, 0.045, 0.047]
                    ],
                    0, 0, 0,
                    12
                );

                cuffBand(
                    ctx,
                    arm,
                    deep,
                    -0.157,
                    0.116,
                    0.108,
                    0.035
                );
            }
        );

        // 허리 리본 띠.

        hemBand(
            C,
            deep,
            0.020,
            0.060,
            0.010
        );

        bowOn(
            C,
            "#A96B8B",
            0,
            0.035,
            1.05
        );

        // 플레어 치마.
        // 허리에서 아래로 퍼지며 실제 주름이 생기는 열린 곡면.

        const skirtParent = layer(
            ctx,
            "body"
        );

        wrapCloth(
            ctx,
            skirtParent,
            rose,
            [
                [0.640, 0.245, 0.181, 0, 0.003],
                [0.565, 0.278, 0.204, 0, 0.010],
                [0.450, 0.335, 0.243, 0, 0.019],
                [0.315, 0.398, 0.293, 0, 0.029],
                [0.190, 0.430, 0.321, 0, 0.037]
            ],
            {
                segments: 24,
                folds: 8,
                edge: "#A86E91",
                edgeRadius: 0.008,
                name: "dress_flared_skirt"
            }
        );

        // 치마 아래 보이는 한 겹의 속치마 레이스.

        wrapCloth(
            ctx,
            skirtParent,
            "#EFE3E3",
            [
                [0.238, 0.410, 0.300, 0, 0.023],
                [0.168, 0.424, 0.310, 0, 0.033]
            ],
            {
                segments: 24,
                folds: 8,
                edge: "#E1D1D2",
                edgeRadius: 0.005,
                name: "dress_inner_hem"
            }
        );

        // 앉을 때 몸 안쪽이 비지 않도록 속바지.

        eachLeg(
            ctx,
            (leg) => {
                ctx.loft(
                    leg,
                    "#A76F90",
                    [
                        [-0.135, 0.116, 0.107],
                        [-0.095, 0.126, 0.116],
                        [0.030, 0.130, 0.118]
                    ],
                    0, 0, 0,
                    10
                );
            }
        );

        // 리본 끝단.

        [-1, 1].forEach(s => {
            patchOn(
                C,
                deep,
                mirrorPoints(
                    [
                        [0.010, 0.036],
                        [0.050, 0.022],
                        [0.095,-0.157],
                        [0.048,-0.125]
                    ],
                    s
                ),
                0.055,
                {
                    side: T.DoubleSide
                },
                1
            );
        });
    }

    /* ====================================================================
       25. OUTFIT 34 — 의사 가운
       흰 롱코트 / 하늘색 스크럽 / 청진기 / 포켓과 펜
       ==================================================================== */

    function out_gown(P, ch, ctx) {
        const white = "#F2F3F1";
        const scrub = "#7EB4C2";

        const C = cloth(
            P,
            ctx,
            white,
            {
                expand: 0.032,
                bottom: -0.105,
                fabric: "cotton",
                flare: 0.025
            }
        );

        hideTorsoCore(P);

        // 안쪽 의료용 스크럽.

        patchOn(
            C,
            scrub,
            [
                [-0.125, 0.605],
                [ 0.125, 0.605],
                [ 0.169, 0.430],
                [ 0.118, -0.075],
                [-0.118, -0.075],
                [-0.169, 0.430]
            ],
            0.013,
            {},
            2
        );

        // 스크럽 V넥.

        patchOn(
            C,
            ctx.skin,
            [
                [-0.088, 0.610],
                [ 0.088, 0.610],
                [0, 0.470]
            ],
            0.025,
            {},
            1
        );

        seamOn(
            C,
            "#598E9E",
            [
                [-0.095, 0.600],
                [0, 0.468],
                [0.095, 0.600]
            ],
            0.007,
            0.035
        );

        // 흰 가운 라펠.

        [-1, 1].forEach(s => {
            const points =
                mirrorPoints(
                    [
                        [0.122, 0.600],
                        [0.218, 0.535],
                        [0.235, 0.473],
                        [0.160, 0.447],
                        [0.213, 0.406],
                        [0.080, 0.155],
                        [0.041, 0.190],
                        [0.092, 0.395]
                    ],
                    s
                );

            patchOn(
                C,
                "#FFFFFF",
                points,
                0.025,
                {},
                2
            );

            seamOn(
                C,
                "#D2D7D8",
                points.slice(1, 6),
                0.004,
                0.034
            );

            pocketOn(
                C,
                white,
                s * 0.194,
                0.095,
                0.132,
                0.145,
                false,
                {
                    edge: "#D1D7D9"
                }
            );
        });

        // 가슴 주머니.

        pocketOn(
            C,
            "#F7F8F5",
            0.190,
            0.345,
            0.115,
            0.125,
            false,
            {
                edge: "#CDD3D5"
            }
        );

        // 펜 3개.

        [
            [0.160, "#365B87", 0.073],
            [0.188, "#BE5260", 0.085],
            [0.214, "#555A62", 0.065]
        ].forEach(p => {
            boxOn(
                C,
                p[1],
                p[0],
                0.408,
                0.014,
                p[2],
                0.014,
                {},
                0.028
            );

            boxOn(
                C,
                "#C1C6CA",
                p[0],
                0.425,
                0.008,
                0.027,
                0.005,
                {},
                0.047
            );
        });

        // 아래로 이어지는 가운 자락.
        // 전면이 열린 곡면 롱코트.

        wrapCloth(
            ctx,
            C.parent,
            white,
            [
                [0.025, 0.291, 0.192, 0, 0.004],
                [-0.105, 0.327, 0.215, -0.007, 0.012],
                [-0.270, 0.355, 0.247, -0.020, 0.018],
                [-0.405, 0.375, 0.260, -0.027, 0.023]
            ],
            {
                start: 0.36,
                end: TAU - 0.36,
                segments: 20,
                folds: 5,
                edge: "#D6DDDD",
                openEdge: "#D9DEDF",
                flap: true,
                name: "doctor_coat_tail"
            }
        );

        // 가운의 중앙 단추.

        [0.185, 0.070, -0.045].forEach(y => {
            buttonOn(
                C,
                "#D3D9DA",
                0.104,
                y,
                0.015,
                false,
                0.033
            );
        });

        // 청진기 목 부분.
        // 목 뒤에서 양쪽 가슴으로 내려오는 실제 튜브.

        const tubeColor = "#38424B";
        const metalColor = "#AAB5BC";

        ctx.tube(
            C.parent,
            tubeColor,
            [
                [-0.172, 0.372, 0.213],
                [-0.195, 0.495, 0.130],
                [-0.156, 0.595,-0.020],
                [0, 0.620,-0.130],
                [0.155, 0.595,-0.020],
                [0.195, 0.492, 0.130],
                [0.165, 0.350, 0.214],
                [0.110, 0.247, 0.241]
            ],
            0.013,
            16,
            5
        );

        // 청진기 이어피스.

        ctx.tube(
            C.parent,
            metalColor,
            [
                [-0.172, 0.372, 0.213],
                [-0.198, 0.304, 0.205],
                [-0.152, 0.283, 0.224]
            ],
            0.009,
            6,
            5
        );

        ctx.ell(
            C.parent,
            "#30383D",
            -0.148,
            0.283,
            0.228,
            0.016,
            0.012,
            0.013,
            8,
            5
        );

        // 청진기 원형 헤드.

        ctx.button(
            C.parent,
            metalColor,
            0.110,
            0.238,
            0.256,
            0.042,
            0.025,
            true
        );

        ctx.button(
            C.parent,
            "#596D76",
            0.110,
            0.238,
            0.273,
            0.030,
            0.008
        );

        sleeves(
            P,
            ctx,
            white,
            {
                radius: 0.140,
                cuff: "#E0E6E6",
                buttons: true,
                buttonColor: "#C4CDCE"
            }
        );
    }

    /* ====================================================================
       26. OUTFIT 35 — 개량 한복
       저고리 / 동정 / 고름 / 배색 끝동 / 남녀 하의 구분
       ==================================================================== */

    function out_hanbok(P, ch, ctx) {
        const female =
            ch.g === "f";

        const jacket =
            female
                ? "#D5B8C9"
                : "#789D91";

        const collar =
            "#F3EDE1";

        const trim =
            female
                ? "#9E647F"
                : "#456C61";

        const pants =
            female
                ? "#A46783"
                : "#394F50";

        const C = cloth(
            P,
            ctx,
            jacket,
            {
                expand: 0.026,
                bottom:
                    female
                        ? 0.060
                        : -0.105,

                fabric: "cotton",
                flare: 0.015
            }
        );

        hideTorsoCore(P);

        // 겹쳐 여미는 저고리 앞섶.

        patchOn(
            C,
            light(ctx, jacket, 0.10),
            [
                [-0.127, 0.601],
                [-0.210, 0.470],
                [0.130, 0.145],
                [0.205, 0.215],
                [0.095, 0.420]
            ],
            0.015,
            {},
            2
        );

        patchOn(
            C,
            jacket,
            [
                [0.129, 0.601],
                [0.220, 0.483],
                [-0.115, 0.115],
                [-0.214, 0.160],
                [-0.080, 0.389]
            ],
            0.024,
            {},
            2
        );

        // 동정: 두 줄의 흰색 교차 옷깃.

        patchOn(
            C,
            collar,
            [
                [-0.131, 0.602],
                [-0.074, 0.607],
                [0.130, 0.302],
                [0.076, 0.267],
                [-0.045, 0.445]
            ],
            0.031,
            {},
            2
        );

        patchOn(
            C,
            collar,
            [
                [0.127, 0.602],
                [0.072, 0.607],
                [-0.137, 0.295],
                [-0.080, 0.259],
                [0.046, 0.441]
            ],
            0.039,
            {},
            2
        );

        // 동정 아래의 배색 깃.

        seamOn(
            C,
            trim,
            [
                [0.142, 0.586],
                [0.060, 0.451],
                [-0.070, 0.290],
                [-0.144, 0.195]
            ],
            0.007,
            0.045
        );

        // 저고리 고름의 매듭.

        bowOn(
            C,
            trim,
            0.107,
            0.286,
            0.85
        );

        // 길이가 다른 고름 끝 두 가닥.

        patchOn(
            C,
            trim,
            [
                [0.092, 0.279],
                [0.129, 0.269],
                [0.170,-0.006],
                [0.111, 0.015]
            ],
            0.058,
            {
                side: T.DoubleSide
            },
            2
        );

        patchOn(
            C,
            dark(ctx, trim, 0.12),
            [
                [0.119, 0.275],
                [0.158, 0.289],
                [0.223, 0.062],
                [0.168, 0.082]
            ],
            0.052,
            {
                side: T.DoubleSide
            },
            1
        );

        // 저고리 아래 배색 마감.

        hemBand(
            C,
            trim,
            female ? 0.083 : -0.077,
            0.034,
            0.006
        );

        // 부드럽게 넓어지는 한복 소매.

        wideSleeves(
            P,
            ctx,
            jacket,
            trim,
            {
                radius: 0.135,
                flare: 0.028,
                cuffHeight: 0.064,
                inner: collar
            }
        );

        eachArm(
            ctx,
            (arm, fore) => {
                cuffBand(
                    ctx,
                    fore,
                    light(ctx, jacket, 0.25),
                    -0.184,
                    0.160,
                    0.147,
                    0.020
                );
            }
        );

        if (female) {
            // 여유 있는 A라인 개량 한복 치마.

            const parent = layer(
                ctx,
                "body"
            );

            const map = ctx.tex(
                "av2-hanbok-skirt:" + pants,
                (g, w, h) => {
                    g.fillStyle = pants;
                    g.fillRect(0, 0, w, h);

                    // 은은한 세로 실크 결.

                    for (let x = 0; x < w; x += 5) {
                        g.fillStyle =
                            "rgba(255,255,255,0.045)";

                        g.fillRect(
                            x,
                            0,
                            1,
                            h
                        );
                    }

                    // 치마 하단의 은은한 꽃 자수.

                    for (let i = 0; i < 8; i++) {
                        const x =
                            w * (i + 0.5) / 8;

                        const y =
                            h * 0.83;

                        for (let j = 0; j < 5; j++) {
                            const a =
                                TAU * j / 5;

                            drawEllipse(
                                g,
                                "#D8B6C1",
                                x + Math.cos(a) * 3,
                                y + Math.sin(a) * 3,
                                2,
                                2.5,
                                a
                            );
                        }

                        drawEllipse(
                            g,
                            "#D4B579",
                            x,
                            y,
                            1.8,
                            1.8
                        );
                    }

                    ctx.grain(
                        g, w, h,
                        0.035,
                        47
                    );
                },
                128,
                128
            );

            wrapCloth(
                ctx,
                parent,
                pants,
                [
                    [0.715, 0.249, 0.177, 0, 0.004],
                    [0.600, 0.280, 0.200, 0, 0.010],
                    [0.430, 0.335, 0.245, 0, 0.016],
                    [0.245, 0.387, 0.287, 0, 0.023],
                    [0.115, 0.420, 0.309, 0, 0.027]
                ],
                {
                    segments: 24,
                    folds: 8,
                    map,
                    edge: "#8F5572",
                    name: "hanbok_female_skirt"
                }
            );

            ctx.band(
                parent,
                trim,
                0,
                0.699,
                0,
                0.259,
                0.185,
                0.045,
                14
            );

            eachLeg(
                ctx,
                (leg) => {
                    ctx.loft(
                        leg,
                        "#86566E",
                        [
                            [-0.125, 0.117, 0.109],
                            [-0.083, 0.125, 0.115],
                            [0.029, 0.129, 0.118]
                        ],
                        0, 0, 0,
                        10
                    );
                }
            );
        } else {
            // 남성 개량 한복의 여유 있는 바지.

            setLegs(
                P,
                ctx,
                pants,
                {
                    wide: 0.020,
                    fabric: "cotton"
                }
            );

            // 발목을 조인 전통 바지 끝단.

            eachLeg(
                ctx,
                (leg, shin) => {
                    cuffBand(
                        ctx,
                        shin,
                        "#2D4142",
                        -0.205,
                        0.105,
                        0.102,
                        0.050
                    );
                }
            );
        }
    }

    /* ====================================================================
       27. REGISTER ALL REMAINING OUTFITS
       ==================================================================== */

    AV2.OUTFIT = Object.assign(
        AV2.OUTFIT || Object.create(null),
        {
            out_dracula,
            out_mummy,
            out_skeleton,
            out_grim,
            out_pirate,
            out_banana,
            out_kimbap,
            out_chicken,
            out_knight,
            out_panda,
            out_pajama,
            out_santa,
            out_sport,
            out_chef,
            out_dress,
            out_gown,
            out_hanbok
        }
    );

    /* ====================================================================
       28. EQUIPMENT SLOT RULES

       미지정 = 기존 장착 아이템 유지
       문자열 = 지정된 아이템 장착
       null = 해당 슬롯의 기본 메시를 생성하지 않음
       ==================================================================== */

    AV2.SET_RULES = Object.assign(
        AV2.SET_RULES || Object.create(null),
        {
            out_dracula: {
                bottom: "bt_slacks"
            },

            out_mummy: {
                bottom: null,
                shoes: null,
                socks: "sk_none"
            },

            out_skeleton: {
                bottom: null,
                shoes: null,
                socks: "sk_none"
            },

            out_grim: {
                bottom: "bt_slacks",
                shoes: "shoe_basic"
            },

            out_pirate: {
                bottom: "bt_slacks",
                shoes: "shoe_boot"
            },

            out_banana: {
                bottom: null,
                shoes: null,
                socks: "sk_none"
            },

            out_kimbap: {
                bottom: null,
                shoes: null,
                socks: "sk_none"
            },

            out_chicken: {
                bottom: null,
                shoes: null,
                socks: "sk_none"
            },

            out_knight: {
                bottom: null,
                shoes: null,
                socks: "sk_none"
            },

            out_panda: {
                bottom: null,
                shoes: null,
                socks: "sk_none"
            },

            out_pajama: {
                bottom: null,
                shoes: null,
                socks: "sk_none"
            },

            out_santa: {
                bottom: null,
                shoes: null,
                socks: "sk_none"
            },

            out_sport: {
                bottom: null,
                shoes: "shoe_sneaker",
                socks: "sk_white"
            },

            out_chef: {
                bottom: "bt_slacks"
            },

            out_dress: {
                bottom: null
            },

            out_gown: {},

            out_hanbok: {
                bottom: null
            }
        }
    );

    /* ====================================================================
       29. OUTFIT METADATA
       ==================================================================== */

    AV2.OUTFIT_META = Object.assign(
        AV2.OUTFIT_META || Object.create(null),
        {
            out_dracula: {
                name: "드라큘라 망토",
                type: "costume",
                fullSet: true,
                flap: true
            },

            out_mummy: {
                name: "미라 붕대 옷",
                type: "costume",
                fullSet: true,
                flap: true
            },

            out_skeleton: {
                name: "해골 쫄쫄이",
                type: "costume",
                fullSet: true
            },

            out_grim: {
                name: "저승사자 도포",
                type: "traditional",
                fullSet: true,
                flap: true
            },

            out_pirate: {
                name: "해적 선장 코트",
                type: "costume",
                fullSet: true,
                flap: true
            },

            out_banana: {
                name: "바나나 탈",
                type: "mascot",
                fullSet: true,
                openFace: true,
                flap: true
            },

            out_kimbap: {
                name: "김밥 탈",
                type: "mascot",
                fullSet: true,
                openFace: true
            },

            out_chicken: {
                name: "치킨 인형탈",
                type: "mascot",
                fullSet: true,
                openFace: true
            },

            out_knight: {
                name: "기사 갑옷",
                type: "armor",
                fullSet: true
            },

            out_panda: {
                name: "판다 잠옷",
                type: "animal",
                fullSet: true
            },

            out_pajama: {
                name: "줄무늬 잠옷",
                type: "sleepwear",
                fullSet: true
            },

            out_santa: {
                name: "산타 옷",
                type: "seasonal",
                fullSet: true
            },

            out_sport: {
                name: "트레이닝복",
                type: "sportswear",
                fullSet: true
            },

            out_chef: {
                name: "요리사복",
                type: "uniform",
                fullSet: true
            },

            out_dress: {
                name: "원피스",
                type: "dress",
                fullSet: true
            },

            out_gown: {
                name: "의사 가운",
                type: "uniform",
                fullSet: false,
                flap: true
            },

            out_hanbok: {
                name: "개량 한복",
                type: "traditional",
                fullSet: true,
                genderVariant: true
            }
        }
    );

    /* ====================================================================
       30. SHARED UTILITIES
       추후 의상 추가 및 수정에 활용할 수 있도록 공개.
       ==================================================================== */

    Object.assign(
        AV2.CLOTH,
        {
            wrapCloth,
            wideSleeves,
            openHood,
            mappedArms,
            mappedLegs,
            ellipsePoints,
            ellipseOn,
            bandageTexture,
            skeletonTexture,
            pajamaTexture,
            trackTexture,
            bananaTexture,
            noriTexture,
            riceTexture,
            friedTexture
        }
    );

    /* ====================================================================
       31. COMPLETE ITEM REGISTRY

       전체 구현 목록.
       누락된 ID가 있는지 자동 검사.
       ==================================================================== */

    AV2.EXPECTED_ITEMS = {
        hair: [
            "hair_basic",
            "hair_buzz",
            "hair_pony",
            "hair_bob",
            "hair_perm",
            "hair_long",
            "hair_afro",
            "hair_mohawk",
            "hair_bun",
            "hair_side",
            "hair_wave",
            "hair_bowl",
            "hair_spiky",
            "hair_clown",
            "hair_twin",
            "hair_slick"
        ],

        outfit: [
            "out_tee",
            "out_hoodie",
            "out_shirt",
            "out_cardigan",
            "out_suit",
            "out_lux",
            "out_hawaii",
            "out_school",
            "out_police",
            "out_fire",
            "out_ninja",
            "out_tux",
            "out_hero",
            "out_astro",
            "out_rudolph",
            "out_elf",
            "out_snowman",
            "out_frank",
            "out_dracula",
            "out_mummy",
            "out_skeleton",
            "out_grim",
            "out_pirate",
            "out_banana",
            "out_kimbap",
            "out_chicken",
            "out_knight",
            "out_panda",
            "out_pajama",
            "out_santa",
            "out_sport",
            "out_chef",
            "out_dress",
            "out_gown",
            "out_hanbok"
        ],

        bottom: [
            "bt_basic",
            "bt_jeans",
            "bt_slacks",
            "bt_shorts",
            "bt_cargo",
            "bt_track",
            "bt_skirt",
            "bt_long",
            "bt_gold"
        ],

        shoes: [
            "shoe_basic",
            "shoe_sneaker",
            "shoe_slipper",
            "shoe_boot",
            "shoe_red",
            "shoe_heel",
            "shoe_jordan",
            "shoe_gold",
            "shoe_santa"
        ],

        socks: [
            "sk_none",
            "sk_white",
            "sk_stripe",
            "sk_knee",
            "sk_pink",
            "sk_rainbow",
            "sk_xmas"
        ]
    };

    AV2.validateRegistry = function () {
        const registry = {
            hair: AV2.HAIR,
            outfit: AV2.OUTFIT,
            bottom: AV2.BOTTOM,
            shoes: AV2.SHOES,
            socks: AV2.SOCKS
        };

        const result = [];

        Object.keys(
            AV2.EXPECTED_ITEMS
        ).forEach(slot => {
            const expected =
                AV2.EXPECTED_ITEMS[slot];

            const current =
                registry[slot] || {};

            const missing =
                expected.filter(id =>
                    typeof current[id] !== "function"
                );

            result.push({
                slot,

                expected:
                    expected.length,

                implemented:
                    expected.length - missing.length,

                missing:
                    missing.join(", "),

                status:
                    missing.length === 0
                        ? "OK"
                        : "MISSING"
            });
        });

        result.push({
            slot: "female_default_hair",
            expected: 1,

            implemented:
                typeof AV2.HAIR_DEFAULT_F === "function"
                    ? 1
                    : 0,

            missing:
                typeof AV2.HAIR_DEFAULT_F === "function"
                    ? ""
                    : "HAIR_DEFAULT_F",

            status:
                typeof AV2.HAIR_DEFAULT_F === "function"
                    ? "OK"
                    : "MISSING"
        });

        return result;
    };

    /* ====================================================================
       32. PERFORMANCE BUDGET REPORT

       전체 의상 35종을 동일 조건에서 생성하여 평균 삼각형 수 검사.

       사용:
       const report = AV2.budgetReport();
       console.log(report);
       console.table(report.items);

       이 함수는 자동 실행되지 않음.
       ==================================================================== */

    AV2.budgetReport = function (
        customCh = {},
        customHooks = {},
        customEq = {}
    ) {
        if (typeof AV2.testOutfits !== "function") {
            throw new Error(
                "AV2.testOutfits is unavailable."
            );
        }

        const items = AV2.testOutfits(
            customCh,
            customHooks,
            customEq
        );

        const valid =
            items.filter(
                item =>
                    Number.isFinite(item.triangles)
            );

        const errors =
            items.filter(
                item =>
                    item.status === "ERROR"
            );

        const sum = valid.reduce(
            (total, item) =>
                total + item.triangles,
            0
        );

        const average =
            valid.length
                ? Math.round(
                    sum / valid.length
                )
                : 0;

        const sorted = valid
            .slice()
            .sort(
                (a, b) =>
                    b.triangles - a.triangles
            );

        const overNormal =
            sorted.filter(
                item =>
                    item.triangles > 4000
            );

        const overMaximum =
            sorted.filter(
                item =>
                    item.triangles > 8000
            );

        const invalidGeometry =
            valid.filter(
                item =>
                    item.invalidVertices > 0
            );

        return {
            testedOutfits:
                items.length,

            successful:
                valid.length,

            errors:
                errors.length,

            averageTriangles:
                average,

            averageTarget:
                4000,

            maximumTarget:
                8000,

            averageTargetOK:
                valid.length > 0 &&
                average <= 4000,

            maximumTargetOK:
                valid.length > 0 &&
                overMaximum.length === 0,

            allGeometryValid:
                errors.length === 0 &&
                invalidGeometry.length === 0,

            estimatedAverageTrianglesFor40:
                average * 40,

            highestTriangleCount:
                sorted.length
                    ? sorted[0].triangles
                    : 0,

            mostComplexOutfit:
                sorted.length
                    ? sorted[0].id
                    : null,

            over4000:
                overNormal.map(item => ({
                    id: item.id,
                    triangles: item.triangles
                })),

            over8000:
                overMaximum.map(item => ({
                    id: item.id,
                    triangles: item.triangles
                })),

            failedItems:
                errors,

            items:
                sorted
        };
    };

    /* ====================================================================
       33. OPTIONAL RENDER DEBUG HELPERS

       문제 발생 시 메시의 재질 및 노멀 검사.

       const P = AV2.build(ch, eq, hooks);
       console.table(AV2.listMeshes(P));

       기존 캐릭터 모델에는 변경을 가하지 않음.
       ==================================================================== */

    AV2.listMeshes = function (
        character,
        includeHidden = false
    ) {
        const root =
            character.g || character;

        const items = [];

        function visible(object) {
            let node = object;

            while (node) {
                if (!node.visible) {
                    return false;
                }

                node = node.parent;
            }

            return true;
        }

        root.traverse(object => {
            if (
                !object.isMesh ||
                !object.geometry
            ) {
                return;
            }

            if (
                !includeHidden &&
                !visible(object)
            ) {
                return;
            }

            const geometry =
                object.geometry;

            const position =
                geometry.attributes.position;

            const material =
                Array.isArray(object.material)
                    ? object.material[0]
                    : object.material;

            const triangles =
                geometry.index
                    ? geometry.index.count / 3
                    : position
                        ? position.count / 3
                        : 0;

            let invalidNormals = 0;

            const normal =
                geometry.attributes.normal;

            if (normal) {
                for (
                    let i = 0;
                    i < normal.count;
                    i++
                ) {
                    const x = normal.getX(i);
                    const y = normal.getY(i);
                    const z = normal.getZ(i);

                    if (
                        !Number.isFinite(x) ||
                        !Number.isFinite(y) ||
                        !Number.isFinite(z)
                    ) {
                        invalidNormals++;
                    }
                }
            }

            items.push({
                name:
                    object.name ||
                    "(unnamed mesh)",

                parent:
                    object.parent
                        ? object.parent.name
                        : "",

                triangles:
                    Math.round(triangles),

                material:
                    material
                        ? material.type
                        : "",

                textured:
                    !!(
                        material &&
                        material.map
                    ),

                visible:
                    visible(object),

                flap:
                    object.userData.flap === 1,

                invalidNormals
            });
        });

        return items;
    };

    /* ====================================================================
       34. COMPLETE ENGINE TEST

       기본값:
       - 전체 의상 35종
       - 헤어 16종 + 여성 기본 헤어
       - 하의 9종
       - 신발 9종
       - 양말 7종
       - 남성 / 여성 체형
       - 관절 부모 관계
       - face / extras 호출 여부
       - 유한한 정점 좌표
       - 삼각형 수

       모든 조합의 곱집합을 생성하지 않고 슬롯별로 검사.
       실제 게임 렌더링 확인은 별도로 필요.
       ==================================================================== */

    AV2.selfTest = function (
        options = {}
    ) {
        const customHooks =
            options.hooks || {};

        const customCh =
            options.ch || {};

        const baseCh = {
            skin: "#F0C5A0",
            hair: "#483126",
            hair2: "#B97B58",
            dye: "tip",
            shirt: "#537EDC",
            pants: "#303D52",
            ht: 1,
            hs: 1,
            eye: "#45302A",
            g: "m"
        };

        const baseEq = {
            hair: "hair_basic",
            outfit: "out_tee",
            bottom: "bt_basic",
            shoes: "shoe_basic",
            socks: "sk_none"
        };

        const results = [];

        function testOne(
            slot,
            id,
            gender,
            gold = false
        ) {
            let P = null;

            let faceCalls = 0;
            let extrasCalls = 0;

            try {
                const ch = Object.assign(
                    {},
                    baseCh,
                    customCh,
                    {
                        g: gender
                    }
                );

                const eq = Object.assign(
                    {},
                    baseEq,
                    {
                        [slot]: id
                    }
                );

                if (
                    slot === "hair" &&
                    id === "female_default"
                ) {
                    eq.hair = null;
                }

                // 기존 게임 hook을 사용하되 호출 횟수 기록.

                const hooks = Object.assign(
                    {},
                    customHooks,
                    {
                        gold,

                        face: function (
                            head,
                            character,
                            equipment
                        ) {
                            faceCalls++;

                            if (
                                typeof customHooks.face ===
                                "function"
                            ) {
                                return customHooks.face.call(
                                    customHooks,
                                    head,
                                    character,
                                    equipment
                                );
                            }
                        },

                        extras: function (
                            equipment,
                            character,
                            chest,
                            head,
                            g
                        ) {
                            extrasCalls++;

                            if (
                                typeof customHooks.extras ===
                                "function"
                            ) {
                                return customHooks.extras.call(
                                    customHooks,
                                    equipment,
                                    character,
                                    chest,
                                    head,
                                    g
                                );
                            }
                        }
                    }
                );

                P = AV2.build(
                    ch,
                    eq,
                    hooks
                );

                const joint =
                    AV2.testJointContract(P);

                const info =
                    AV2.inspect(P);

                let invalidVertices = 0;

                P.g.traverse(object => {
                    if (
                        !object.isMesh ||
                        !object.geometry
                    ) {
                        return;
                    }

                    const position =
                        object.geometry.attributes.position;

                    if (!position) {
                        return;
                    }

                    for (
                        let i = 0;
                        i < position.count;
                        i++
                    ) {
                        if (
                            !Number.isFinite(position.getX(i)) ||
                            !Number.isFinite(position.getY(i)) ||
                            !Number.isFinite(position.getZ(i))
                        ) {
                            invalidVertices++;
                        }
                    }
                });

                const hairInfo =
                    slot === "hair" &&
                    typeof AV2.inspectHair === "function"

                        ? AV2.inspectHair(P)
                        : null;

                const structuralOK =
                    joint.ok &&
                    invalidVertices === 0 &&
                    faceCalls === 1 &&
                    extrasCalls === 1;

                const hairOK =
                    !hairInfo ||
                    (
                        hairInfo.heightOK &&
                        hairInfo.faceOK
                    );

                results.push({
                    slot,
                    id,
                    gender,
                    gold,

                    triangles:
                        info.triangles,

                    meshes:
                        info.meshes,

                    drawCalls:
                        info.estimatedDrawCalls,

                    jointOK:
                        joint.ok,

                    faceCalls,
                    extrasCalls,
                    invalidVertices,

                    hairHeightOK:
                        hairInfo
                            ? hairInfo.heightOK
                            : null,

                    hairFaceOK:
                        hairInfo
                            ? hairInfo.faceOK
                            : null,

                    budget:
                        info.triangles <= 4000
                            ? "NORMAL"
                            : info.triangles <= 8000
                                ? "COMPLEX"
                                : "OVER BUDGET",

                    status:
                        structuralOK && hairOK
                            ? "OK"
                            : "CHECK"
                });

            } catch (error) {
                results.push({
                    slot,
                    id,
                    gender,
                    gold,
                    status: "ERROR",
                    error: error.message
                });

            } finally {
                if (P) {
                    AV2.remove(P);
                }
            }
        }

        Object.keys(
            AV2.EXPECTED_ITEMS
        ).forEach(slot => {
            AV2.EXPECTED_ITEMS[slot].forEach(id => {
                testOne(
                    slot,
                    id,
                    "m",
                    false
                );

                if (
                    options.female !== false &&
                    slot === "outfit"
                ) {
                    testOne(
                        slot,
                        id,
                        "f",
                        false
                    );
                }
            });
        });

        testOne(
            "hair",
            "female_default",
            "f",
            false
        );

        if (options.gold === true) {
            [
                "out_tee",
                "out_lux",
                "out_astro",
                "out_banana",
                "out_knight",
                "out_hanbok"
            ].forEach(id => {
                testOne(
                    "outfit",
                    id,
                    "m",
                    true
                );
            });
        }

        return {
            totalTests:
                results.length,

            passed:
                results.filter(
                    r => r.status === "OK"
                ).length,

            needsCheck:
                results.filter(
                    r => r.status === "CHECK"
                ).length,

            errors:
                results.filter(
                    r => r.status === "ERROR"
                ).length,

            overBudget:
                results.filter(
                    r =>
                        Number.isFinite(r.triangles) &&
                        r.triangles > 8000
                ).length,

            registry:
                AV2.validateRegistry(),

            results
        };
    };

    /* ====================================================================
       35. COMPLETE

       Part 1~4 모두 로드된 상태.
       기존 AV2.build는 수정하지 않고 그대로 유지.
       ==================================================================== */

    AV2.VERSION = "2.0-complete";

    AV2.READY =
        AV2.validateRegistry().every(
            row => row.status === "OK"
        );

    console.info(
        "[AV2] All four parts loaded.",
        {
            version: AV2.VERSION,

            threeRevision:
                T.REVISION,

            hair:
                Object.keys(
                    AV2.HAIR || {}
                ).length,

            femaleDefault:
                typeof AV2.HAIR_DEFAULT_F ===
                "function",

            outfits:
                Object.keys(
                    AV2.OUTFIT || {}
                ).length,

            bottoms:
                Object.keys(
                    AV2.BOTTOM || {}
                ).length,

            shoes:
                Object.keys(
                    AV2.SHOES || {}
                ).length,

            socks:
                Object.keys(
                    AV2.SOCKS || {}
                ).length,

            registryComplete:
                AV2.READY
        }
    );

})();

/* ========================================================================

   월루 컴퍼니 — AV2 PART 1~4 구현 완료

   ========================================================================

   [최종 구현 목록]

   헤어                 16종
   여성 기본 머리        1종
   의상                 35종
   하의                  9종
   신발                  9종
   양말                  7종

   전체 등록 아이템     76종
   여성 기본 머리 포함  77개 모델 선택 항목

   얼굴 및 기타 액세서리:
   기존 hooks.face / hooks.extras 사용.

   ========================================================================
   테스트 1. 전체 아이템 ID 등록 확인
   ========================================================================

   console.table(AV2.validateRegistry());

   ========================================================================
   테스트 2. 전체 의상 생성 확인
   ========================================================================

   console.table(AV2.testOutfits());

   console.table(
       AV2.testOutfits({
           g: "f"
       })
   );

   ========================================================================
   테스트 3. 헤어 높이 및 얼굴 보호 검사
   ========================================================================

   console.table(AV2.testHairModels());

   ========================================================================
   테스트 4. 평균 삼각형 수 및 제한 초과 의상 확인
   ========================================================================

   const budget = AV2.budgetReport();

   console.log(budget);
   console.table(budget.over4000);
   console.table(budget.over8000);

   ========================================================================
   테스트 5. 전체 슬롯 통합 검사
   ========================================================================

   const result = AV2.selfTest({
       female: true,
       gold: true
   });

   console.log(result);

   console.table(
       result.results.filter(
           item => item.status !== "OK"
       )
   );

   ========================================================================
   테스트 6. 바나나 탈 단독 미리보기
   ========================================================================

   const bananaTest = AV2.build(
       {
           skin: "#F0C5A0",
           hair: "#483126",
           hair2: null,
           dye: "one",
           shirt: "#537EDC",
           pants: "#303D52",
           g: "m",
           ht: 1,
           hs: 1,
           eye: "#45302A"
       },
       {
           hair: "hair_basic",
           outfit: "out_banana",
           bottom: "bt_basic",
           shoes: "shoe_basic",
           socks: "sk_none"
       },
       {}
   );

   scene.add(bananaTest.g);

   console.log(AV2.inspect(bananaTest));
   console.log(AV2.testJointContract(bananaTest));

   // 실제 게임에서는 빈 hooks 대신 기존 hooks를 전달하세요.
   // 빈 hooks에서는 눈, 코, 입, 기타 액세서리가 표시되지 않습니다.

   ========================================================================
   테스트 7. 관절별 착용 상태 확인
   ========================================================================

   AV2.poseTest(bananaTest, "walk");
   AV2.poseTest(bananaTest, "sit");
   AV2.poseTest(bananaTest, "arms");
   AV2.poseTest(bananaTest, "reset");

   // 테스트 종료 후:

   AV2.remove(bananaTest);

   ========================================================================
   실제 렌더링 이후 확인할 항목
   ========================================================================

   1. 몸통과 소매 사이의 연결부
   2. 팔꿈치와 무릎 회전 시 의상 벌어짐 및 피부 노출
   3. 헤어와 얼굴 사이의 간섭
   4. 모자와 헤어의 간섭
   5. 바나나 / 김밥 / 치킨 후드와 기존 헤어의 간섭
   6. 망토 및 도포의 앞면 / 옆면 / 뒷면
   7. 앉았을 때 치마 및 롱코트의 다리 관통
   8. CanvasTexture의 색상 및 무늬 방향
   9. 황금 모드의 재질 변환
   10. 전체 캐릭터 삼각형 수와 드로우콜

   [검증 범위 및 남은 사항]

   - 위 코드에는 전체 17종의 모델 생성 함수가 포함되어 있음.
   - 실제 브라우저에서 문법 검사 및 실행 검사를 수행한 것은 아님.
   - 게임 내 40명 동시 렌더링 성능은 아직 측정하지 않음.
   - 삼각형 수 평균 4,000 이하 / 최대 8,000 이하 충족 여부는
     AV2.budgetReport에 실제 게임 hooks를 전달해 확인해야 함.
   - 원피스 및 긴 치마는 요청서에서 허용한 골반 부착 방식을 사용.
     별도 천 시뮬레이션이 없으므로 앉은 자세에서 관통할 수 있음.
   - 음식 인형탈은 얼굴 개방부를 구현했지만 기존 헤어를 삭제하지
     않았으므로 헤어 종류에 따라 후드 간섭 수정이 필요할 수 있음.
   - 색상, 배색, 장식 디자인은 요청서 스타일을 기준으로 선정함.
   - 사용자가 Part 1에서 수정한 Texture.userData 호환성 수정은
     그대로 유지해야 함.

   이후 렌더링 스크린샷을 기준으로 실루엣, 의상 디테일,
   메시 간섭, 텍스처, 폴리곤 수를 개별적으로 수정할 수 있음.

   ========================================================================
   AV2 CHARACTER ENGINE — END OF PART 4 / 4
   ======================================================================== */