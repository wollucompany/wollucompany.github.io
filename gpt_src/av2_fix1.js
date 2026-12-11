/* ========================================================================
   월루 컴퍼니 — AV2 CHARACTER ENGINE
   PART FIX1 — RENDERING QUALITY & PERFORMANCE PATCH

   Three.js r128 전용
   기존 PART 1 ~ PART 4 아래에 그대로 이어 붙여 사용합니다.
   기존 코드를 삭제할 필요 없습니다.

   ========================================================================
   수정 사항
   ========================================================================

   [1] 망토 / 도포
       - out_hero
       - out_dracula
       - out_grim
       - 어깨를 감싸는 원주형 곡면
       - 아래로 갈수록 넓어지는 실루엣
       - 물결 주름 / 실제 두께 / 안감 / 테두리
       - 저승사자의 넓은 도포 소매

   [2] 김밥 탈
       - 배에 붙어 있던 흰 원판 삭제
       - 얼굴 주변에 실제 김밥 단면 구현
       - 김 / 밥알 / 단무지 / 시금치 / 계란 / 당근 / 햄
       - 몸통 전체 김 결 텍스처

   [3] 기사 갑옷
       - 볼록한 흉갑
       - 겹쳐진 복부 판금
       - 대형 견갑
       - 리벳 / 벨트 / 타세트(허벅지 보호판)

   [4] 루돌프 / 눈사람
       - 루돌프 배 무늬를 몸통 텍스처에 통합
       - 눈사람 몸통 자체를 두 개의 눈덩이 실루엣으로 변경

   [5] 여자 기본 캐릭터
       - 여자 기본 헤어 선택 오류 방지
       - 어깨 기장의 기본 머리
       - 좁은 어깨 / 잘록한 허리 / 여성 기본 상의

   [6] 헤어
       - 기존 헤어 아래에 연속적인 두피 커버
       - 피부 관통 및 검은 이음새 개선
       - 아프로를 둥글고 풍성한 컬로 재제작
       - 염색 설정 유지

   [7] 니삭스
       - 긴 바지 착용 시에도 발목 부분 표시
       - 반바지 / 치마에서는 전체 니삭스 표시

   [8] 성능
       - 머리 구 및 귀 세그먼트 감소
       - 손바닥 / 엄지 / 작은 장식 저폴리화
       - 기존 loft / tube / sphere / torus 지오메트리 최적화
       - 헤어 가닥의 단면 및 곡선 세그먼트 감소
       - 의상에 완전히 가려진 피부 메시 제거
       - 공유 지오메트리 캐시 유지
       - 기본 캐릭터 4,000tri 목표
       - 의상 캐릭터 6,000tri 목표

   ========================================================================
   중요 사항
   ========================================================================

   첨부 렌더링에서 기존 코드의 곡면 망토와 별개로
   직사각형 망토가 보이며, 기사 갑옷 및 김밥에서도
   기존 게임 메시가 새 모델을 덮고 있을 가능성이 있습니다.

   따라서 수정 대상 의상에 한해 hooks.extras에 전달되는
   outfit 값을 중립 의상으로 변경하는 호환 처리를 추가합니다.

   모자 / 안경 / 날개 / 얼굴 꾸밈 / 기타 eq 슬롯은 유지합니다.
   단, extras 내부에서 outfit ID만으로 자동 생성하던 모자는
   별도 모자 슬롯으로 장착해야 할 수 있습니다.

   기존 extras가 의상 중복 메시를 생성하지 않는 것이 확실하면:

       AV2.FIX1.maskLegacyOutfitExtras = false;

   실제 게임의 hooks 구현과 전체 브라우저 실행 환경은
   이 코드 작성 시 직접 실행할 수 없으므로, 최종 렌더링 및
   4,000 / 6,000tri 달성 여부는 아래 진단 함수로 확인해야 합니다.

   임의로 삼각형 수를 속이거나 메시를 잘라 버리지 않습니다.

   ======================================================================== */

(function () {
    "use strict";

    const T = window.THREE;
    const A = window.AV2;

    if (!T || !A || !A.CLOTH || !A.CACHE) {
        throw new Error(
            "AV2 FIX1 requires Parts 1–4."
        );
    }

    if (A.FIX1 && A.FIX1.installed) {
        console.warn("[AV2] FIX1 is already installed.");
        return;
    }

    const U = A.CLOTH;

    const PI = Math.PI;
    const TAU = PI * 2;

    const clamp = (x, a, b) =>
        Math.max(a, Math.min(b, x));

    const lerp = (a, b, t) =>
        a + (b - a) * t;

    const smooth = (a, b, x) => {
        const t = clamp(
            (x - a) / (b - a),
            0,
            1
        );

        return t * t * (3 - 2 * t);
    };

    const OLD = {
        build: A.build,
        clearCache: A.clearCache,
        outfits: Object.assign({}, A.OUTFIT),
        hair: Object.assign({}, A.HAIR),
        femaleHair: A.HAIR_DEFAULT_F,
        knee: A.SOCKS.sk_knee
    };

    A.FIX1 = {
        installed: true,

        version: "2.1-FIX1",

        baseBudget: 4000,
        outfitBudget: 6000,

        optimize: true,

        optimizeExternalSpheres: true,

        removeHiddenSkin: true,

        maskLegacyOutfitExtras: true,

        warnOverBudget: false,

        original: OLD
    };

    const FIX = A.FIX1;

    const FIXED_OUTFITS = new Set([
        "out_hero",
        "out_dracula",
        "out_grim",
        "out_kimbap",
        "out_knight",
        "out_rudolph",
        "out_snowman"
    ]);

    const LONG_PANTS = new Set([
        "bt_basic",
        "bt_jeans",
        "bt_slacks",
        "bt_cargo",
        "bt_track",
        "bt_gold"
    ]);

    const METAL = {
        phong: true,
        shine: 85,
        specular: "#E1E7F1"
    };

    /* ====================================================================
       01. COMMON UTILITIES
       ==================================================================== */

    function rnd(seed) {
        let state = seed >>> 0;

        return function () {
            state = (
                Math.imul(state, 1664525) +
                1013904223
            ) >>> 0;

            return state / 4294967296;
        };
    }

    function own(obj, key) {
        return Object.prototype.hasOwnProperty.call(
            obj || {},
            key
        );
    }

    function color(value, fallback = "#493126") {
        if (value == null) {
            return fallback;
        }

        return "#" + new T.Color(value).getHexString();
    }

    function shade(c, amount) {
        return "#" + new T.Color(c).lerp(
            new T.Color(
                amount >= 0
                    ? "#FFFFFF"
                    : "#000000"
            ),
            clamp(Math.abs(amount), 0, 1)
        ).getHexString();
    }

    function outfitLayer(ctx, name) {
        return ctx.wear("outfit", name);
    }

    function meshCount(mesh) {
        if (!mesh || !mesh.geometry) {
            return 0;
        }

        const g = mesh.geometry;

        const count = g.index
            ? g.index.count / 3
            : g.attributes.position
                ? g.attributes.position.count / 3
                : 0;

        return count * (
            mesh.isInstancedMesh
                ? mesh.count
                : 1
        );
    }

    function actuallyVisible(obj) {
        while (obj) {
            if (!obj.visible) {
                return false;
            }

            obj = obj.parent;
        }

        return true;
    }

    function ancestorNamed(obj, prefix) {
        let p = obj;

        while (p) {
            if (
                p.name &&
                p.name.indexOf(prefix) === 0
            ) {
                return true;
            }

            p = p.parent;
        }

        return false;
    }

    function removeNamed(root, predicate) {
        const targets = [];

        root.traverse(obj => {
            if (obj !== root && predicate(obj)) {
                targets.push(obj);
            }
        });

        targets.forEach(obj => {
            if (obj.parent) {
                obj.parent.remove(obj);
            }
        });
    }

    function keep(mesh, name) {
        mesh.userData.fix1KeepGeometry = true;

        if (name) {
            mesh.name = name;
        }

        return mesh;
    }

    function geometry(
        positions,
        indices,
        uvs = null,
        colors = null
    ) {
        const g = new T.BufferGeometry();

        g.setAttribute(
            "position",
            new T.Float32BufferAttribute(
                positions,
                3
            )
        );

        if (uvs) {
            g.setAttribute(
                "uv",
                new T.Float32BufferAttribute(
                    uvs,
                    2
                )
            );
        }

        if (colors) {
            g.setAttribute(
                "color",
                new T.Float32BufferAttribute(
                    colors,
                    3
                )
            );
        }

        if (indices) {
            g.setIndex(indices);
        }

        g.computeVertexNormals();
        g.computeBoundingBox();
        g.computeBoundingSphere();

        return g;
    }

    function mergeSeamNormals(g, starts, ends) {
        const n = g.attributes.normal;

        if (!n) {
            return;
        }

        const v = new T.Vector3();

        for (let i = 0; i < starts.length; i++) {
            const a = starts[i];
            const b = ends[i];

            v.set(
                n.getX(a) + n.getX(b),
                n.getY(a) + n.getY(b),
                n.getZ(a) + n.getZ(b)
            ).normalize();

            n.setXYZ(a, v.x, v.y, v.z);
            n.setXYZ(b, v.x, v.y, v.z);
        }

        n.needsUpdate = true;
    }

    /* ====================================================================
       02. LOW-POLY LOFT GEOMETRY

       기존 파트 1과 동일한 좌표 / UV 계약.

       profile:
       [y, radiusX, radiusZ, centerZ, centerX]

       +Z 방향의 UV 중심은 u = 0.5.

       기존 loft를 저폴리로 교체할 때도 원래 실루엣과
       텍스처 방향을 유지합니다.
       ==================================================================== */

    function lowLoftGeometry(rows, segments, pleats = 0) {
        segments = Math.max(6, Math.floor(segments));

        const pos = [];
        const uv = [];
        const idx = [];

        const stride = segments + 1;

        const y0 = rows[0][0];
        const y1 = rows[rows.length - 1][0];

        const h = Math.max(0.00001, y1 - y0);

        function radial(row, i, j) {
            const a = PI + TAU * i / segments;

            let k = 1;

            if (pleats) {
                k += (
                    i % 2 === 0
                        ? pleats
                        : -pleats
                ) * (
                    1 - 0.75 * j /
                    Math.max(1, rows.length - 1)
                );
            }

            return [
                (row[4] || 0) +
                    Math.sin(a) *
                    Math.max(0.0001, row[1]) *
                    k,

                row[0],

                (row[3] || 0) +
                    Math.cos(a) *
                    Math.max(0.0001, row[2]) *
                    k
            ];
        }

        for (let j = 0; j < rows.length; j++) {
            for (let i = 0; i <= segments; i++) {
                pos.push(...radial(rows[j], i, j));

                uv.push(
                    i / segments,
                    (rows[j][0] - y0) / h
                );
            }
        }

        for (let j = 0; j < rows.length - 1; j++) {
            for (let i = 0; i < segments; i++) {
                const a = j * stride + i;
                const b = a + 1;
                const c = a + stride;
                const d = c + 1;

                idx.push(a, b, d, a, d, c);
            }
        }

        function cap(j, top) {
            const row = rows[j];
            const cx = row[4] || 0;
            const cz = row[3] || 0;

            const center = pos.length / 3;

            pos.push(cx, row[0], cz);
            uv.push(0.5, 0.5);

            const start = pos.length / 3;

            for (let i = 0; i <= segments; i++) {
                const p = radial(row, i, j);

                pos.push(...p);

                uv.push(
                    0.5 + (p[0] - cx) /
                        Math.max(0.0001, row[1]) * 0.5,

                    0.5 + (p[2] - cz) /
                        Math.max(0.0001, row[2]) * 0.5
                );
            }

            for (let i = 0; i < segments; i++) {
                if (top) {
                    idx.push(
                        center,
                        start + i,
                        start + i + 1
                    );
                } else {
                    idx.push(
                        center,
                        start + i + 1,
                        start + i
                    );
                }
            }
        }

        cap(0, false);
        cap(rows.length - 1, true);

        const g = geometry(pos, idx, uv);

        if (!pleats) {
            const a = [];
            const b = [];

            for (let j = 0; j < rows.length; j++) {
                a.push(j * stride);
                b.push(j * stride + segments);
            }

            mergeSeamNormals(g, a, b);
        }

        return g;
    }

    function loft(
        ctx,
        parent,
        c,
        rows,
        segments = 12,
        options = {},
        name = "",
        pleats = 0
    ) {
        const key =
            "fix1:loft:" +
            JSON.stringify([
                rows,
                segments,
                pleats
            ]);

        const geo = ctx.geo(
            key,
            () => lowLoftGeometry(
                rows,
                segments,
                pleats
            )
        );

        return keep(
            ctx.mesh(
                parent,
                geo,
                c,
                0, 0, 0,
                options
            ),
            name
        );
    }

    function ell(
        ctx,
        parent,
        c,
        x, y, z,
        rx, ry, rz,
        w = 10,
        h = 7,
        options = {}
    ) {
        return ctx.ell(
            parent,
            c,
            x, y, z,
            rx, ry, rz,
            w, h,
            options
        );
    }

    /* ====================================================================
       03. THICK CURVED CLOTH ENGINE

       망토를 단순한 평면으로 생성하지 않습니다.

       각 row:
       {
           y: 높이,
           rx: 가로 반지름,
           rz: 깊이 반지름,
           z: 중심 깊이,
           open: 전면 개방 각도,
           wave: 주름 크기
       }

       원주 일부를 따라가는 외피와 안감을 각각 생성하고,
       상단 / 하단 / 좌우 경계까지 닫아 실제 두께를 구현합니다.
       ==================================================================== */

    function thickCloth(
        ctx,
        parent,
        name,
        rows,
        outerColor,
        innerColor,
        edgeColor,
        options = {}
    ) {
        const segments = options.segments || 22;
        const folds = options.folds || 6;
        const thickness = options.thickness || 0.018;
        const flap = options.flap !== false;

        const fixedStart = options.start;
        const fixedEnd = options.end;

        const key = "fix1:thick-cloth:" +
            JSON.stringify([
                rows,
                segments,
                folds,
                thickness,
                fixedStart,
                fixedEnd
            ]);

        function vertex(j, i, inner) {
            const r = rows[j];

            const u = i / segments;

            const start = fixedStart == null
                ? r.open
                : fixedStart;

            const end = fixedEnd == null
                ? TAU - r.open
                : fixedEnd;

            const angle = lerp(start, end, u);

            const t = j /
                Math.max(1, rows.length - 1);

            const wave =
                Math.cos(
                    angle * folds +
                    t * 0.75
                ) * (r.wave || 0);

            const secondary =
                Math.sin(
                    angle * (folds * 0.5) -
                    t * 1.25
                ) * (r.wave || 0) * 0.28;

            const radial =
                wave + secondary;

            const inset = inner
                ? thickness
                : 0;

            return [
                (r.x || 0) +
                    Math.sin(angle) *
                    (r.rx + radial - inset),

                r.y +
                    wave * 0.32,

                (r.z || 0) +
                    Math.cos(angle) *
                    (
                        r.rz +
                        radial * 0.80 -
                        inset
                    )
            ];
        }

        function surface(inner) {
            const pos = [];
            const idx = [];
            const uv = [];

            const stride = segments + 1;

            for (let j = 0; j < rows.length; j++) {
                for (let i = 0; i <= segments; i++) {
                    pos.push(
                        ...vertex(j, i, inner)
                    );

                    uv.push(
                        i / segments,
                        1 - j /
                            (rows.length - 1)
                    );
                }
            }

            for (let j = 0; j < rows.length - 1; j++) {
                for (let i = 0; i < segments; i++) {
                    const a = j * stride + i;
                    const b = a + 1;
                    const c = a + stride;
                    const d = c + 1;

                    // rows가 위에서 아래로 진행하므로
                    // 외피와 안감의 winding을 반대로 설정.

                    if (inner) {
                        idx.push(
                            a, b, d,
                            a, d, c
                        );
                    } else {
                        idx.push(
                            a, c, b,
                            b, c, d
                        );
                    }
                }
            }

            return geometry(pos, idx, uv);
        }

        function boundary() {
            const pos = [];
            const idx = [];

            function quad(a, b) {
                const i = pos.length / 3;

                pos.push(
                    ...vertex(a[0], a[1], false),
                    ...vertex(b[0], b[1], false),
                    ...vertex(b[0], b[1], true),
                    ...vertex(a[0], a[1], true)
                );

                idx.push(
                    i, i + 1, i + 2,
                    i, i + 2, i + 3
                );
            }

            const last = rows.length - 1;

            for (let i = 0; i < segments; i++) {
                quad(
                    [0, i],
                    [0, i + 1]
                );

                quad(
                    [last, i],
                    [last, i + 1]
                );
            }

            for (let j = 0; j < last; j++) {
                quad(
                    [j, 0],
                    [j + 1, 0]
                );

                quad(
                    [j, segments],
                    [j + 1, segments]
                );
            }

            return geometry(pos, idx);
        }

        const group = ctx.group(
            parent,
            0, 0, 0,
            name
        );

        const outer = keep(
            ctx.mesh(
                group,
                ctx.geo(
                    key + ":outer",
                    () => surface(false)
                ),
                outerColor,
                0, 0, 0,
                {
                    phong: true,
                    shine: options.shine || 15,
                    side: T.FrontSide
                }
            ),
            name + "_outer"
        );

        const inner = keep(
            ctx.mesh(
                group,
                ctx.geo(
                    key + ":inner",
                    () => surface(true)
                ),
                innerColor,
                0, 0, 0,
                {
                    phong: true,
                    shine: options.innerShine || 24,
                    side: T.FrontSide
                }
            ),
            name + "_lining"
        );

        const edge = keep(
            ctx.mesh(
                group,
                ctx.geo(
                    key + ":edge",
                    boundary
                ),
                edgeColor,
                0, 0, 0,
                {
                    side: T.DoubleSide
                }
            ),
            name + "_edge"
        );

        if (flap) {
            outer.userData.flap = 1;
            inner.userData.flap = 1;
            edge.userData.flap = 1;
        }

        if (options.piping) {
            const last = rows.length - 1;

            const points = [];

            for (let i = 0; i <= segments; i++) {
                points.push(
                    vertex(last, i, false)
                );
            }

            const piping = ctx.tube(
                group,
                edgeColor,
                points,
                options.pipingRadius || 0.008,
                segments,
                4
            );

            if (piping && flap) {
                piping.userData.flap = 1;
            }
        }

        return group;
    }

    /* ====================================================================
       04. HERO CAPE — 히어로 슈트 망토 교체

       기존 앞면 엠블럼, 벨트, 장갑, 부츠는 유지.
       망토 메시만 완전히 교체.
       ==================================================================== */

    A.OUTFIT.out_hero = function (P, ch, ctx) {
        OLD.outfits.out_hero(P, ch, ctx);

        removeNamed(
            P.chest,
            obj =>
                obj.name === "hero_cape" ||
                obj.name === "fix1_hero_cape"
        );

        const parent = outfitLayer(ctx, "chest");

        thickCloth(
            ctx,
            parent,
            "fix1_hero_cape",
            [
                {
                    y: 0.553,
                    rx: 0.355,
                    rz: 0.175,
                    z: -0.005,
                    open: 0.92,
                    wave: 0.002
                },
                {
                    y: 0.460,
                    rx: 0.415,
                    rz: 0.235,
                    z: -0.025,
                    open: 1.03,
                    wave: 0.010
                },
                {
                    y: 0.300,
                    rx: 0.416,
                    rz: 0.285,
                    z: -0.042,
                    open: 1.12,
                    wave: 0.020
                },
                {
                    y: 0.090,
                    rx: 0.450,
                    rz: 0.320,
                    z: -0.075,
                    open: 1.24,
                    wave: 0.036
                },
                {
                    y: -0.165,
                    rx: 0.505,
                    rz: 0.365,
                    z: -0.105,
                    open: 1.34,
                    wave: 0.053
                },
                {
                    y: -0.405,
                    rx: 0.565,
                    rz: 0.420,
                    z: -0.140,
                    open: 1.42,
                    wave: 0.070
                }
            ],
            "#BF344A",
            "#79253C",
            "#E45B68",
            {
                segments: 22,
                folds: 6,
                thickness: 0.018,
                piping: true,
                pipingRadius: 0.009,
                shine: 18
            }
        );

        // 어깨에서 가슴으로 연결되는 망토 잠금 스트랩.

        [-1, 1].forEach(s => {
            ctx.tube(
                parent,
                "#AC2D42",
                [
                    [s * 0.330, 0.505, -0.065],
                    [s * 0.300, 0.552, 0.045],
                    [s * 0.230, 0.520, 0.185]
                ],
                0.025,
                5,
                5
            );

            ctx.button(
                parent,
                "#E7BF57",
                s * 0.230,
                0.520,
                0.197,
                0.030,
                0.018,
                true
            );
        });
    };

    /* ====================================================================
       05. DRACULA CAPE — 드라큘라 망토

       검정 외피 / 와인색 안감 / 세워진 목깃.
       뒷모습에서 안감이 바깥으로 뒤집혀 보이지 않도록
       외피와 안감의 면 방향을 분리.
       ==================================================================== */

    A.OUTFIT.out_dracula = function (P, ch, ctx) {
        OLD.outfits.out_dracula(P, ch, ctx);

        removeNamed(
            P.chest,
            obj => [
                "hero_cape",
                "dracula_raised_collar",
                "dracula_collar_lining"
            ].indexOf(obj.name) >= 0
        );

        const parent = outfitLayer(ctx, "chest");

        thickCloth(
            ctx,
            parent,
            "fix1_dracula_cape",
            [
                {
                    y: 0.555,
                    rx: 0.345,
                    rz: 0.180,
                    z: -0.010,
                    open: 0.83,
                    wave: 0.002
                },
                {
                    y: 0.430,
                    rx: 0.412,
                    rz: 0.240,
                    z: -0.030,
                    open: 0.96,
                    wave: 0.013
                },
                {
                    y: 0.245,
                    rx: 0.440,
                    rz: 0.290,
                    z: -0.065,
                    open: 1.04,
                    wave: 0.027
                },
                {
                    y: 0.000,
                    rx: 0.485,
                    rz: 0.335,
                    z: -0.085,
                    open: 1.18,
                    wave: 0.043
                },
                {
                    y: -0.250,
                    rx: 0.545,
                    rz: 0.385,
                    z: -0.115,
                    open: 1.28,
                    wave: 0.060
                },
                {
                    y: -0.500,
                    rx: 0.600,
                    rz: 0.435,
                    z: -0.150,
                    open: 1.36,
                    wave: 0.073
                }
            ],
            "#24212C",
            "#A42C46",
            "#6E273C",
            {
                segments: 24,
                folds: 7,
                thickness: 0.022,
                shine: 22,
                innerShine: 42,
                piping: true,
                pipingRadius: 0.008
            }
        );

        // 세워진 드라큘라 전용 깃.
        // 머리 앞부분은 열어 놓고 뒤쪽과 양옆만 감쌈.

        thickCloth(
            ctx,
            parent,
            "fix1_dracula_high_collar",
            [
                {
                    y: 0.950,
                    rx: 0.380,
                    rz: 0.280,
                    z: -0.120,
                    open: 1.55,
                    wave: 0.008
                },
                {
                    y: 0.825,
                    rx: 0.345,
                    rz: 0.268,
                    z: -0.100,
                    open: 1.35,
                    wave: 0.005
                },
                {
                    y: 0.675,
                    rx: 0.250,
                    rz: 0.210,
                    z: -0.052,
                    open: 1.05,
                    wave: 0.003
                },
                {
                    y: 0.555,
                    rx: 0.195,
                    rz: 0.155,
                    z: -0.015,
                    open: 0.85,
                    wave: 0
                }
            ],
            "#29232F",
            "#B23F56",
            "#D05C68",
            {
                segments: 16,
                folds: 3,
                thickness: 0.020,
                flap: false,
                shine: 22,
                innerShine: 45
            }
        );

        // 금장 체인 잠금장치.

        ctx.tube(
            parent,
            "#C9A157",
            [
                [-0.195, 0.515, 0.190],
                [-0.105, 0.470, 0.215],
                [0, 0.454, 0.225],
                [0.105, 0.470, 0.215],
                [0.195, 0.515, 0.190]
            ],
            0.008,
            10,
            4
        );

        [-1, 1].forEach(s => {
            ctx.button(
                parent,
                "#DBB768",
                s * 0.195,
                0.515,
                0.202,
                0.028,
                0.017,
                true
            );
        });
    };

    /* ====================================================================
       06. GRIM REAPER — 저승사자 도포 전체 교체

       기존 좁은 소매 대신 아래쪽이 크게 퍼지는 도포 소매.
       몸통과 긴 도포 자락을 실제 곡면으로 연결.
       ==================================================================== */

    A.OUTFIT.out_grim = function (P, ch, ctx) {
        const black = "#292930";
        const mid = "#383941";
        const lining = "#45444E";
        const white = "#F1EEE5";

        const C = U.cloth(
            P,
            ctx,
            black,
            {
                expand: 0.035,
                bottom: -0.070,
                flare: 0.025,
                fabric: "wool",
                segments: 14
            }
        );

        U.hideTorsoCore(P);

        // 안쪽 저고리.

        U.patchOn(
            C,
            mid,
            [
                [-0.120, 0.604],
                [ 0.120, 0.604],
                [ 0.174, 0.450],
                [ 0.065, 0.205],
                [-0.065, 0.205],
                [-0.174, 0.450]
            ],
            0.019,
            {},
            2
        );

        // 흰 동정.
        // 단순 X 표시가 아니라 겹쳐 여미는 전통 옷깃.

        U.patchOn(
            C,
            white,
            [
                [-0.135, 0.605],
                [-0.080, 0.612],
                [ 0.086, 0.365],
                [ 0.043, 0.307],
                [-0.060, 0.440]
            ],
            0.030,
            {},
            2
        );

        U.patchOn(
            C,
            white,
            [
                [ 0.137, 0.605],
                [ 0.082, 0.610],
                [-0.114, 0.292],
                [-0.060, 0.240],
                [ 0.050, 0.440]
            ],
            0.042,
            {},
            2
        );

        // 넓은 겉섶.

        U.patchOn(
            C,
            "#33343D",
            [
                [ 0.149, 0.570],
                [ 0.223, 0.455],
                [-0.097, 0.033],
                [-0.203, 0.071],
                [-0.090, 0.296]
            ],
            0.026,
            {},
            2
        );

        U.seamOn(
            C,
            "#51515B",
            [
                [ 0.143, 0.573],
                [ 0.038, 0.412],
                [-0.056, 0.260],
                [-0.150, 0.105]
            ],
            0.0045,
            0.045
        );

        // 검은 허리끈.

        U.hemBand(
            C,
            "#191A20",
            0.070,
            0.058,
            0.014
        );

        U.bowOn(
            C,
            "#484751",
            0.135,
            0.071,
            0.75
        );

        // 도포 자락은 어깨부터 자연스럽게 골반과 연결.
        // 등 전체가 하나의 평판이 되지 않음.

        thickCloth(
            ctx,
            C.parent,
            "fix1_grim_dopo",
            [
                {
                    y: 0.450,
                    rx: 0.315,
                    rz: 0.192,
                    z: -0.020,
                    open: 1.18,
                    wave: 0.004
                },
                {
                    y: 0.220,
                    rx: 0.300,
                    rz: 0.205,
                    z: -0.015,
                    open: 1.10,
                    wave: 0.008
                },
                {
                    y: 0.040,
                    rx: 0.310,
                    rz: 0.216,
                    z: -0.010,
                    open: 0.37,
                    wave: 0.013
                },
                {
                    y: -0.170,
                    rx: 0.355,
                    rz: 0.265,
                    z: -0.027,
                    open: 0.33,
                    wave: 0.026
                },
                {
                    y: -0.365,
                    rx: 0.402,
                    rz: 0.305,
                    z: -0.045,
                    open: 0.30,
                    wave: 0.041
                },
                {
                    y: -0.540,
                    rx: 0.445,
                    rz: 0.340,
                    z: -0.060,
                    open: 0.28,
                    wave: 0.049
                }
            ],
            black,
            lining,
            "#15161C",
            {
                segments: 24,
                folds: 7,
                thickness: 0.019,
                piping: true,
                pipingRadius: 0.007
            }
        );

        // 매우 넓은 도포 소매.
        // 상완과 전완이 각각 관절을 따라 움직입니다.

        U.eachArm(
            ctx,
            (arm, fore, hand, s) => {
                loft(
                    ctx,
                    arm,
                    black,
                    [
                        [-0.282, 0.170, 0.161],
                        [-0.220, 0.177, 0.166],
                        [-0.105, 0.151, 0.145],
                        [ 0.015, 0.122, 0.115],
                        [ 0.075, 0.050, 0.053]
                    ],
                    12,
                    {},
                    "fix1_grim_upper_sleeve"
                );

                loft(
                    ctx,
                    fore,
                    black,
                    [
                        [-0.245, 0.230, 0.205],
                        [-0.208, 0.239, 0.215],
                        [-0.135, 0.211, 0.190],
                        [-0.045, 0.173, 0.163],
                        [ 0.020, 0.165, 0.153]
                    ],
                    14,
                    {},
                    "fix1_grim_wide_sleeve"
                );

                ctx.band(
                    fore,
                    "#17181E",
                    0,
                    -0.221,
                    0,
                    0.240,
                    0.216,
                    0.046,
                    12
                );

                // 소매 안쪽의 흰 속옷 끝단.

                ctx.band(
                    fore,
                    white,
                    0,
                    -0.248,
                    0,
                    0.112,
                    0.104,
                    0.020,
                    10
                );
            }
        );

        U.hideSkin(
            P,
            [
                "armL",
                "armR",
                "foreL",
                "foreR"
            ]
        );

        // 도포 앞쪽의 길게 내려오는 허리끈.

        U.patchOn(
            C,
            "#44444E",
            [
                [0.118, 0.080],
                [0.157, 0.071],
                [0.196,-0.245],
                [0.146,-0.208]
            ],
            0.055,
            {
                side: T.DoubleSide
            },
            1
        );
    };

    /* ====================================================================
       07. KIMBAP — 김밥 탈 전체 재제작
       ==================================================================== */

    function drawEllipse(
        g,
        c,
        x, y,
        rx, ry,
        rot = 0
    ) {
        g.fillStyle = c;

        g.beginPath();

        g.ellipse(
            x, y,
            rx, ry,
            rot,
            0,
            TAU
        );

        g.fill();
    }

    function roundedRect(
        g,
        x, y,
        w, h,
        r,
        c
    ) {
        r = Math.min(r, w / 2, h / 2);

        g.fillStyle = c;

        g.beginPath();

        g.moveTo(x + r, y);
        g.lineTo(x + w - r, y);

        g.quadraticCurveTo(
            x + w, y,
            x + w, y + r
        );

        g.lineTo(x + w, y + h - r);

        g.quadraticCurveTo(
            x + w, y + h,
            x + w - r, y + h
        );

        g.lineTo(x + r, y + h);

        g.quadraticCurveTo(
            x, y + h,
            x, y + h - r
        );

        g.lineTo(x, y + r);

        g.quadraticCurveTo(
            x, y,
            x + r, y
        );

        g.closePath();
        g.fill();
    }

    function noriMap(ctx) {
        return ctx.tex(
            "fix1-kimbap-nori",
            (g, w, h) => {
                const rand = rnd(8142);

                g.fillStyle = "#25392C";
                g.fillRect(0, 0, w, h);

                const palette = [
                    "#314836",
                    "#3D4D34",
                    "#4A593C",
                    "#182A20",
                    "#203322",
                    "#536245"
                ];

                // 김 표면의 구겨진 섬유 조각.

                for (let i = 0; i < 2100; i++) {
                    const x = rand() * w;
                    const y = rand() * h;

                    g.globalAlpha =
                        0.10 + rand() * 0.35;

                    drawEllipse(
                        g,
                        palette[i % palette.length],
                        x,
                        y,
                        0.8 + rand() * 3.2,
                        0.3 + rand() * 1.6,
                        rand() * PI
                    );
                }

                g.globalAlpha = 1;

                // 김의 길고 불규칙한 주름.

                for (let i = 0; i < 34; i++) {
                    const x = rand() * w;

                    g.strokeStyle =
                        "rgba(124,145,94,0.11)";

                    g.lineWidth =
                        0.5 + rand() * 1.5;

                    g.beginPath();

                    g.moveTo(x, -10);

                    g.bezierCurveTo(
                        x + 20, h * 0.30,
                        x - 14, h * 0.65,
                        x + 6, h + 10
                    );

                    g.stroke();
                }
            },
            128,
            128
        );
    }

    /*
     * 김밥 얼굴 단면 전용 텍스처.
     *
     * 중앙은 얼굴 구멍이므로 실제 지오메트리가 존재하지 않음.
     * 바깥 링만 모델에 표시됩니다.
     */

    function kimbapFaceMap(ctx) {
        return ctx.tex(
            "fix1-kimbap-face-section",
            (g, w, h) => {
                const rand = rnd(2181);

                const cx = w / 2;
                const cy = h / 2;
                const R = w * 0.495;

                g.clearRect(0, 0, w, h);

                // 바깥 검녹색 김.

                drawEllipse(
                    g,
                    "#21362A",
                    cx, cy,
                    R, R
                );

                drawEllipse(
                    g,
                    "#3B4D33",
                    cx, cy,
                    R * 0.96,
                    R * 0.96
                );

                // 실제 쌀 단면.

                drawEllipse(
                    g,
                    "#EBE6CE",
                    cx, cy,
                    R * 0.89,
                    R * 0.89
                );

                for (let i = 0; i < 900; i++) {
                    const a = rand() * TAU;

                    const r = Math.sqrt(
                        lerp(
                            0.64 * 0.64,
                            0.885 * 0.885,
                            rand()
                        )
                    ) * R;

                    const x =
                        cx + Math.cos(a) * r;

                    const y =
                        cy + Math.sin(a) * r;

                    drawEllipse(
                        g,
                        i % 3 === 0
                            ? "#D3CDB6"
                            : "#FAF6E6",
                        x,
                        y,
                        1.9 + rand() * 2.4,
                        1.0 + rand() * 1.8,
                        rand() * TAU
                    );
                }

                // 바깥 김 테두리의 섬유.

                for (let i = 0; i < 170; i++) {
                    const a = rand() * TAU;

                    const r =
                        R * (
                            0.915 +
                            rand() * 0.065
                        );

                    drawEllipse(
                        g,
                        i % 2
                            ? "#61714D"
                            : "#16271E",
                        cx + Math.cos(a) * r,
                        cy + Math.sin(a) * r,
                        2 + rand() * 2,
                        0.8 + rand(),
                        a + PI / 2
                    );
                }

                /*
                 * 재료 배치.
                 * 얼굴 구멍 주변의 쌀 링에 재료를 넣음.
                 */

                const foods = [
                    {
                        a: -2.25,
                        c: "#F0C946",
                        light: "#FFEB87",
                        kind: "egg"
                    },
                    {
                        a: -1.10,
                        c: "#EBC933",
                        light: "#FFF274",
                        kind: "radish"
                    },
                    {
                        a: -0.15,
                        c: "#478549",
                        light: "#73A45B",
                        kind: "spinach"
                    },
                    {
                        a: 0.90,
                        c: "#DE783F",
                        light: "#F4A05C",
                        kind: "carrot"
                    },
                    {
                        a: 2.05,
                        c: "#D68E92",
                        light: "#F0B2AF",
                        kind: "ham"
                    },
                    {
                        a: 3.05,
                        c: "#8F6848",
                        light: "#B48C63",
                        kind: "burdock"
                    }
                ];

                foods.forEach(food => {
                    const r = R * 0.773;

                    const x =
                        cx + Math.cos(food.a) * r;

                    const y =
                        cy + Math.sin(food.a) * r;

                    g.save();

                    g.translate(x, y);
                    g.rotate(food.a + PI / 2);

                    roundedRect(
                        g,
                        -15, -9,
                        30, 18,
                        5,
                        "#D2C4A5"
                    );

                    roundedRect(
                        g,
                        -14, -8,
                        28, 16,
                        4,
                        food.c
                    );

                    if (food.kind === "spinach") {
                        for (let i = 0; i < 5; i++) {
                            drawEllipse(
                                g,
                                i % 2
                                    ? "#326E39"
                                    : food.light,
                                -10 + i * 5,
                                (i % 2) * 4 - 2,
                                3,
                                6,
                                0.4
                            );
                        }
                    } else {
                        roundedRect(
                            g,
                            -10, -6,
                            18, 4,
                            2,
                            food.light
                        );
                    }

                    g.restore();
                });
            },
            256,
            256
        );
    }

    /*
     * 얼굴 링은 실제 중앙 구멍이 있는 메시.
     * 흰 원판이나 얼굴을 덮는 텍스처 평면을 사용하지 않음.
     */

    function kimbapRing(ctx, parent, map) {
        const segments = 40;

        const geo = ctx.geo(
            "fix1-kimbap-annular-face",
            () => {
                const pos = [];
                const uv = [];
                const idx = [];

                /*
                 * [radius, z]
                 * 바깥쪽으로 갈수록 완만하게 뒤로 휘는 단면.
                 */

                const rings = [
                    [0.465, 0.382],
                    [0.487, 0.421],
                    [0.535, 0.438],
                    [0.610, 0.421],
                    [0.685, 0.369],
                    [0.715, 0.315]
                ];

                const R = 0.715;

                for (let j = 0; j < rings.length; j++) {
                    const r = rings[j][0];
                    const z = rings[j][1];

                    for (let i = 0; i <= segments; i++) {
                        const a = TAU * i / segments;

                        const x = Math.cos(a) * r;
                        const y = Math.sin(a) * r;

                        pos.push(
                            x,
                            y + 0.010,
                            z
                        );

                        uv.push(
                            0.5 + x / (2 * R),
                            0.5 + y / (2 * R)
                        );
                    }
                }

                const stride = segments + 1;

                for (let j = 0; j < rings.length - 1; j++) {
                    for (let i = 0; i < segments; i++) {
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

                const result = geometry(
                    pos,
                    idx,
                    uv
                );

                const a = [];
                const b = [];

                for (let j = 0; j < rings.length; j++) {
                    a.push(j * stride);
                    b.push(j * stride + segments);
                }

                mergeSeamNormals(
                    result,
                    a,
                    b
                );

                return result;
            }
        );

        return keep(
            ctx.mesh(
                parent,
                geo,
                "#FFFFFF",
                0, 0, 0,
                {
                    map,
                    side: T.DoubleSide,
                    phong: true,
                    shine: 10
                }
            ),
            "fix1_kimbap_face_ring"
        );
    }

    function kimbapBack(ctx, parent, map) {
        const geo = ctx.geo(
            "fix1-kimbap-back-hood",
            () => {
                const pos = [];
                const idx = [];
                const uv = [];

                const segments = 28;

                // 얼굴 단면의 바깥 경계부터 뒤통수까지.

                const rows = [
                    [0.715,  0.315],
                    [0.725,  0.185],
                    [0.710, -0.020],
                    [0.665, -0.225],
                    [0.550, -0.410],
                    [0.340, -0.555],
                    [0.008, -0.615]
                ];

                for (let j = 0; j < rows.length; j++) {
                    const r = rows[j][0];
                    const z = rows[j][1];

                    for (let i = 0; i <= segments; i++) {
                        const a = TAU * i / segments;

                        const ripple =
                            1 +
                            Math.cos(a * 13) * 0.006;

                        pos.push(
                            Math.cos(a) * r * ripple,
                            Math.sin(a) * r * ripple + 0.01,
                            z
                        );

                        uv.push(
                            i / segments,
                            j / (rows.length - 1)
                        );
                    }
                }

                const stride = segments + 1;

                for (let j = 0; j < rows.length - 1; j++) {
                    for (let i = 0; i < segments; i++) {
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

                const result = geometry(pos, idx, uv);

                const a = [];
                const b = [];

                for (let j = 0; j < rows.length; j++) {
                    a.push(j * stride);
                    b.push(j * stride + segments);
                }

                mergeSeamNormals(result, a, b);

                return result;
            }
        );

        return keep(
            ctx.mesh(
                parent,
                geo,
                "#FFFFFF",
                0, 0, 0,
                {
                    map,
                    side: T.DoubleSide,
                    phong: true,
                    shine: 14
                }
            ),
            "fix1_kimbap_nori_hood"
        );
    }

    A.OUTFIT.out_kimbap = function (P, ch, ctx) {
        const map = noriMap(ctx);

        const parent = outfitLayer(ctx, "chest");

        U.hideTorsoCore(P);

        // 둥근 김밥 몸통.
        // 이전 배의 흰 원판은 생성하지 않습니다.

        loft(
            ctx,
            parent,
            "#FFFFFF",
            [
                [-0.235, 0.270, 0.224],
                [-0.207, 0.350, 0.280],
                [-0.135, 0.383, 0.312],
                [ 0.060, 0.397, 0.320],
                [ 0.280, 0.399, 0.321],
                [ 0.470, 0.387, 0.312],
                [ 0.570, 0.341, 0.272],
                [ 0.635, 0.245, 0.200]
            ],
            18,
            {
                map,
                phong: true,
                shine: 12
            },
            "fix1_kimbap_body"
        );

        // 몸통 아래 김 말림 부분.

        ctx.band(
            parent,
            "#1C2D22",
            0,
            -0.198,
            0,
            0.353,
            0.285,
            0.034,
            16
        );

        const head = outfitLayer(ctx, "head");

        kimbapBack(
            ctx,
            head,
            map
        );

        kimbapRing(
            ctx,
            head,
            kimbapFaceMap(ctx)
        );

        // 얼굴 구멍 안쪽의 부드러운 쌀 테두리.

        const ring = ctx.torus(
            head,
            "#DCD6BC",
            0,
            0.010,
            0.383,
            0.466,
            0.014,
            5,
            32
        );

        ring.name = "fix1_kimbap_inner_rim";

        U.sleeves(
            P,
            ctx,
            "#26382B",
            {
                radius: 0.142,
                map,
                cuff: "#203025"
            }
        );

        U.setLegs(
            P,
            ctx,
            "#293C2C"
        );

        U.setBoots(
            ctx,
            "#26342B",
            {
                sole: "#18251D",
                shaftHeight: 0.040,
                width: 0.110,
                height: 0.086
            }
        );
    };

    /* ====================================================================
       08. KNIGHT ARMOR — 기사 갑옷 전체 교체
       ==================================================================== */

    function rivet(
        ctx,
        parent,
        x, y, z,
        radius = 0.012
    ) {
        return ell(
            ctx,
            parent,
            "#687684",
            x, y, z,
            radius,
            radius,
            radius * 0.58,
            6, 4,
            METAL
        );
    }

    /*
     * 각도가 제한된 실제 곡면 판금.
     * 일반 평판 대신 타원형 갑옷 판을 사용.
     */

    function armorPlate(
        ctx,
        parent,
        name,
        rows,
        start,
        end,
        c,
        edge = "#6E7A85",
        segments = 12
    ) {
        return thickCloth(
            ctx,
            parent,
            name,
            rows,
            c,
            "#58636E",
            edge,
            {
                start,
                end,
                segments,
                folds: 2,
                thickness: 0.018,
                flap: false,
                shine: 85,
                innerShine: 45
            }
        );
    }

    A.OUTFIT.out_knight = function (P, ch, ctx) {
        const steel = "#A6B4C1";
        const bright = "#D1DBE4";
        const edge = "#687784";
        const black = "#343B46";
        const gold = "#B8A16C";

        const parent = outfitLayer(ctx, "chest");

        U.hideTorsoCore(P);

        // 갑옷 내부의 어두운 보호복.

        loft(
            ctx,
            parent,
            black,
            [
                [-0.070, 0.260, 0.171],
                [ 0.080, 0.269, 0.182],
                [ 0.270, 0.317, 0.204],
                [ 0.430, 0.330, 0.195],
                [ 0.555, 0.242, 0.153],
                [ 0.615, 0.137, 0.120]
            ],
            12,
            {},
            "fix1_knight_undersuit"
        );

        // 볼록한 주 흉갑.
        // 실제 몸통 전체가 판금 외피 형태입니다.

        loft(
            ctx,
            parent,
            steel,
            [
                [-0.025, 0.248, 0.192],
                [ 0.070, 0.274, 0.215],
                [ 0.200, 0.308, 0.247],
                [ 0.325, 0.355, 0.277],
                [ 0.445, 0.355, 0.250],
                [ 0.525, 0.286, 0.202],
                [ 0.595, 0.152, 0.133]
            ],
            18,
            METAL,
            "fix1_knight_breastplate"
        );

        // 가슴 앞의 한 겹 더 돌출된 판금.

        armorPlate(
            ctx,
            parent,
            "fix1_knight_front_chest_plate",
            [
                {
                    y: 0.535,
                    rx: 0.290,
                    rz: 0.217,
                    z: 0.012,
                    wave: 0.002
                },
                {
                    y: 0.445,
                    rx: 0.365,
                    rz: 0.268,
                    z: 0.012,
                    wave: 0.003
                },
                {
                    y: 0.330,
                    rx: 0.367,
                    rz: 0.291,
                    z: 0.014,
                    wave: 0.002
                },
                {
                    y: 0.220,
                    rx: 0.318,
                    rz: 0.268,
                    z: 0.010,
                    wave: 0
                }
            ],
            -1.12,
            1.12,
            bright,
            edge,
            14
        );

        // 중앙 흉갑 능선.

        ctx.tube(
            parent,
            "#E1E7EB",
            [
                [0, 0.530, 0.232],
                [0, 0.440, 0.286],
                [0, 0.335, 0.314],
                [0, 0.225, 0.283]
            ],
            0.008,
            7,
            4
        );

        // 흉갑 양옆 리벳.

        [-1, 1].forEach(s => {
            rivet(
                ctx,
                parent,
                s * 0.215,
                0.450,
                0.232,
                0.014
            );

            rivet(
                ctx,
                parent,
                s * 0.248,
                0.358,
                0.229,
                0.014
            );

            rivet(
                ctx,
                parent,
                s * 0.180,
                0.247,
                0.240,
                0.013
            );
        });

        // 겹쳐진 복부 판금 3단.

        for (let i = 0; i < 3; i++) {
            const y = 0.200 - i * 0.070;

            const rx =
                0.310 - i * 0.016;

            const rz =
                0.266 - i * 0.011;

            armorPlate(
                ctx,
                parent,
                "fix1_knight_abdominal_plate_" + i,
                [
                    {
                        y: y + 0.035,
                        rx: rx - 0.012,
                        rz: rz - 0.008,
                        z: 0.010,
                        wave: 0
                    },
                    {
                        y,
                        rx,
                        rz,
                        z: 0.015,
                        wave: 0
                    },
                    {
                        y: y - 0.048,
                        rx: rx + 0.003,
                        rz: rz + 0.005,
                        z: 0.012,
                        wave: 0
                    }
                ],
                -1.35,
                1.35,
                i % 2
                    ? "#B0BECA"
                    : "#C0CDD7",
                edge,
                10
            );
        }

        // 가슴 중앙 기사단 문양.

        ctx.patch(
            parent,
            gold,
            [
                [-0.055, 0.045],
                [ 0.055, 0.045],
                [ 0.050,-0.010],
                [0,-0.059],
                [-0.050,-0.010]
            ],
            0,
            0.365,
            0.314,
            0.007,
            METAL
        );

        ctx.patch(
            parent,
            "#546879",
            [
                [-0.012, 0.034],
                [ 0.012, 0.034],
                [ 0.012, 0.012],
                [ 0.034, 0.012],
                [ 0.034,-0.012],
                [ 0.012,-0.012],
                [ 0.012,-0.037],
                [-0.012,-0.037],
                [-0.012,-0.012],
                [-0.034,-0.012],
                [-0.034, 0.012],
                [-0.012, 0.012]
            ],
            0,
            0.365,
            0.323,
            0.003
        );

        // 목 보호 링.

        ctx.band(
            parent,
            edge,
            0,
            0.580,
            0,
            0.174,
            0.147,
            0.063,
            12,
            METAL
        );

        ctx.band(
            parent,
            bright,
            0,
            0.610,
            0,
            0.164,
            0.139,
            0.025,
            12,
            METAL
        );

        // 등 갑옷의 중앙 판금.

        armorPlate(
            ctx,
            parent,
            "fix1_knight_backplate",
            [
                {
                    y: 0.515,
                    rx: 0.294,
                    rz: 0.220,
                    z: -0.006,
                    wave: 0
                },
                {
                    y: 0.365,
                    rx: 0.365,
                    rz: 0.282,
                    z: -0.005,
                    wave: 0.002
                },
                {
                    y: 0.175,
                    rx: 0.306,
                    rz: 0.250,
                    z: -0.006,
                    wave: 0
                }
            ],
            PI - 1.05,
            PI + 1.05,
            "#ADBCC8",
            "#788794",
            12
        );

        // 허리 가죽 벨트.

        ctx.band(
            parent,
            "#51443B",
            0,
            -0.012,
            0,
            0.277,
            0.219,
            0.065,
            14
        );

        ctx.roundBox(
            parent,
            "#C5AC70",
            0,
            -0.012,
            0.232,
            0.115,
            0.064,
            0.026,
            0.006,
            METAL
        );

        ctx.box(
            parent,
            "#403830",
            0,
            -0.012,
            0.249,
            0.072,
            0.033,
            0.004
        );

        ctx.box(
            parent,
            gold,
            0.010,
            -0.012,
            0.254,
            0.065,
            0.009,
            0.006
        );

        /* ------------------------------------------------------------
           대형 견갑 / 팔 갑옷
           ------------------------------------------------------------ */

        U.eachArm(
            ctx,
            (arm, fore, hand, s) => {
                // 안쪽 관절 보호복.

                loft(
                    ctx,
                    arm,
                    black,
                    [
                        [-0.284, 0.093, 0.088],
                        [-0.125, 0.119, 0.110],
                        [ 0.020, 0.112, 0.105]
                    ],
                    8
                );

                // 위쪽 대형 견갑.
                // 팔보다 확실히 넓은 판금 실루엣.

                loft(
                    ctx,
                    arm,
                    bright,
                    [
                        [-0.105, 0.125, 0.122],
                        [-0.077, 0.185, 0.167],
                        [-0.018, 0.206, 0.187],
                        [ 0.046, 0.167, 0.151],
                        [ 0.080, 0.082, 0.080]
                    ],
                    14,
                    METAL,
                    "fix1_knight_large_pauldron"
                );

                // 아래 겹쳐진 견갑 2단.

                loft(
                    ctx,
                    arm,
                    steel,
                    [
                        [-0.160, 0.132, 0.125],
                        [-0.124, 0.180, 0.163],
                        [-0.072, 0.177, 0.157]
                    ],
                    12,
                    METAL
                );

                loft(
                    ctx,
                    arm,
                    "#8F9FAA",
                    [
                        [-0.205, 0.105, 0.105],
                        [-0.175, 0.146, 0.135],
                        [-0.139, 0.151, 0.139]
                    ],
                    10,
                    METAL
                );

                rivet(
                    ctx,
                    arm,
                    s * 0.117,
                    -0.045,
                    0.152,
                    0.016
                );

                rivet(
                    ctx,
                    arm,
                    s * 0.086,
                    -0.131,
                    0.142,
                    0.013
                );

                // 팔꿈치 관절.

                ell(
                    ctx,
                    fore,
                    black,
                    0,
                    -0.010,
                    0,
                    0.092,
                    0.086,
                    0.090,
                    8, 5
                );

                // 팔꿈치 금속 보호판.

                ell(
                    ctx,
                    fore,
                    bright,
                    0,
                    -0.030,
                    0.085,
                    0.102,
                    0.075,
                    0.059,
                    10, 6,
                    METAL
                );

                // 전완 판금.

                loft(
                    ctx,
                    fore,
                    steel,
                    [
                        [-0.240, 0.078, 0.076],
                        [-0.190, 0.103, 0.099],
                        [-0.090, 0.123, 0.112],
                        [-0.055, 0.109, 0.101]
                    ],
                    10,
                    METAL
                );

                ctx.band(
                    fore,
                    edge,
                    0,
                    -0.213,
                    0,
                    0.096,
                    0.090,
                    0.032,
                    8,
                    METAL
                );

                U.glove(
                    ctx,
                    hand,
                    steel,
                    s,
                    {
                        material: METAL,
                        knuckles: true
                    }
                );
            }
        );

        U.hideSkin(
            P,
            [
                "armL", "armR",
                "foreL", "foreR",
                "handL", "handR"
            ]
        );

        U.setLegs(
            P,
            ctx,
            black
        );

        /* ------------------------------------------------------------
           타세트 — 허리에서 내려오는 허벅지 판금
           ------------------------------------------------------------ */

        const hip = outfitLayer(ctx, "body");

        [-1, 1].forEach(s => {
            const angle = s * 0.48;

            armorPlate(
                ctx,
                hip,
                "fix1_knight_tasset_" + s,
                [
                    {
                        y: 0.600,
                        rx: 0.300,
                        rz: 0.204,
                        z: 0.024,
                        wave: 0
                    },
                    {
                        y: 0.490,
                        rx: 0.327,
                        rz: 0.246,
                        z: 0.026,
                        wave: 0
                    },
                    {
                        y: 0.372,
                        rx: 0.305,
                        rz: 0.269,
                        z: 0.036,
                        wave: 0
                    }
                ],
                angle - 0.38,
                angle + 0.38,
                steel,
                edge,
                7
            );

            armorPlate(
                ctx,
                hip,
                "fix1_knight_tasset_lower_" + s,
                [
                    {
                        y: 0.490,
                        rx: 0.321,
                        rz: 0.248,
                        z: 0.030,
                        wave: 0
                    },
                    {
                        y: 0.360,
                        rx: 0.301,
                        rz: 0.276,
                        z: 0.039,
                        wave: 0
                    }
                ],
                angle - 0.34,
                angle + 0.34,
                bright,
                edge,
                7
            );

            rivet(
                ctx,
                hip,
                s * 0.140,
                0.535,
                0.230,
                0.014
            );
        });

        /* ------------------------------------------------------------
           무릎 / 정강이
           ------------------------------------------------------------ */

        U.eachLeg(
            ctx,
            (leg, shin) => {
                ell(
                    ctx,
                    shin,
                    bright,
                    0,
                    -0.025,
                    0.110,
                    0.110,
                    0.086,
                    0.064,
                    10, 6,
                    METAL
                );

                loft(
                    ctx,
                    shin,
                    steel,
                    [
                        [-0.232, 0.088, 0.090],
                        [-0.175, 0.106, 0.117],
                        [-0.085, 0.119, 0.130],
                        [-0.055, 0.105, 0.115]
                    ],
                    10,
                    METAL
                );
            }
        );

        U.setBoots(
            ctx,
            steel,
            {
                width: 0.125,
                shaftHeight: 0.070,
                shaftRadius: 0.106,
                sole: "#414A55",
                toe: bright,
                material: METAL
            }
        );
    };

    /* ====================================================================
       09. RUDOLPH — 배 무늬를 몸통 자체에 통합

       떠 있는 타원형 배 메시를 생성하지 않음.
       몸통 UV에 털과 베이지색 배 부분을 직접 그립니다.
       ==================================================================== */

    function rudolphBodyMap(ctx) {
        return ctx.tex(
            "fix1-rudolph-body",
            (g, w, h) => {
                const rand = rnd(1837);

                g.fillStyle = "#946447";
                g.fillRect(0, 0, w, h);

                // 몸통 앞면 중앙의 베이지색 배.

                const cx = w * 0.50;
                const cy = h * 0.57;

                const rx = w * 0.196;
                const ry = h * 0.338;

                g.save();

                g.translate(cx, cy);
                g.scale(rx, ry);

                const grad = g.createRadialGradient(
                    -0.18, -0.20, 0.08,
                    0, 0, 1.04
                );

                grad.addColorStop(0, "#F0D5A8");
                grad.addColorStop(0.70, "#E4C497");
                grad.addColorStop(0.94, "#D7B487");
                grad.addColorStop(1, "#B4865D");

                g.fillStyle = grad;

                g.beginPath();
                g.arc(0, 0, 1, 0, TAU);
                g.fill();

                g.restore();

                // 부드러운 인형 털 질감.

                for (let i = 0; i < 1800; i++) {
                    const x = rand() * w;
                    const y = rand() * h;

                    g.strokeStyle =
                        i % 2
                            ? "rgba(255,255,255,0.09)"
                            : "rgba(45,24,12,0.075)";

                    g.lineWidth = 0.75;

                    g.beginPath();

                    g.moveTo(x, y);

                    g.quadraticCurveTo(
                        x + 1.7,
                        y + 1.4,
                        x - 0.3,
                        y + 3.2
                    );

                    g.stroke();
                }
            },
            256,
            256
        );
    }

    A.OUTFIT.out_rudolph = function (P, ch, ctx) {
        const brown = "#946447";
        const darkBrown = "#513B30";
        const red = "#B93245";

        const parent = outfitLayer(ctx, "chest");

        U.hideTorsoCore(P);

        // 배 자체가 부풀어 오른 하나의 연속적인 몸통.

        loft(
            ctx,
            parent,
            "#FFFFFF",
            [
                [-0.115, 0.215, 0.157, 0.000],
                [-0.070, 0.298, 0.210, 0.020],
                [ 0.060, 0.342, 0.253, 0.037],
                [ 0.205, 0.363, 0.278, 0.042],
                [ 0.355, 0.347, 0.250, 0.025],
                [ 0.485, 0.290, 0.207, 0.005],
                [ 0.575, 0.225, 0.166, 0.000],
                [ 0.635, 0.133, 0.115, 0.000]
            ],
            18,
            {
                map: rudolphBodyMap(ctx)
            },
            "fix1_rudolph_integrated_belly"
        );

        // 목 리본.

        ctx.band(
            parent,
            red,
            0,
            0.583,
            0,
            0.176,
            0.146,
            0.052,
            12
        );

        [-1, 1].forEach(s => {
            const wing = ell(
                ctx,
                parent,
                red,
                s * 0.057,
                0.503,
                0.219,
                0.067,
                0.045,
                0.027,
                8, 5
            );

            wing.rotation.z =
                -s * 0.35;
        });

        ell(
            ctx,
            parent,
            "#CA4554",
            0,
            0.502,
            0.244,
            0.030,
            0.031,
            0.022,
            8, 5
        );

        // 금빛 방울.

        ell(
            ctx,
            parent,
            "#DAB561",
            0,
            0.443,
            0.253,
            0.032,
            0.035,
            0.031,
            9, 6,
            {
                phong: true,
                shine: 85
            }
        );

        ctx.box(
            parent,
            "#725A34",
            0,
            0.428,
            0.282,
            0.030,
            0.007,
            0.004
        );

        U.sleeves(
            P,
            ctx,
            brown,
            {
                radius: 0.144,
                cuff: darkBrown,
                fabric: "fur"
            }
        );

        U.eachArm(
            ctx,
            (arm, fore, hand, s) => {
                U.glove(
                    ctx,
                    hand,
                    darkBrown,
                    s
                );
            }
        );

        U.hideSkin(
            P,
            [
                "handL", "handR"
            ]
        );

        U.setLegs(
            P,
            ctx,
            brown,
            {
                wide: 0.007,
                fabric: "fur"
            }
        );

        U.setBoots(
            ctx,
            darkBrown,
            {
                sole: "#332925",
                width: 0.114,
                shaftHeight: 0.045
            }
        );

        if (!ctx.eq.tail) {
            const tail = ell(
                ctx,
                outfitLayer(ctx, "body"),
                "#A87A55",
                0,
                0.575,
                -0.230,
                0.081,
                0.093,
                0.126,
                8, 6
            );

            tail.rotation.x = -0.45;

            ell(
                ctx,
                outfitLayer(ctx, "body"),
                "#D9B78A",
                0,
                0.595,
                -0.290,
                0.050,
                0.064,
                0.055,
                7, 5
            );
        }
    };

    /* ====================================================================
       10. SNOWMAN — 눈덩이 2단 실루엣

       내부에 겹친 몸통 메시를 두지 않고
       하나의 연속된 곡면으로 두 개의 둥근 눈덩이를 구현.

       아래쪽 눈덩이는 더 크고,
       중간 연결부가 좁으며,
       위쪽 눈덩이는 조금 작습니다.
       ==================================================================== */

    function snowMap(ctx) {
        return ctx.tex(
            "fix1-snowman-soft-snow",
            (g, w, h) => {
                const rand = rnd(551);

                g.fillStyle = "#F3F4F0";
                g.fillRect(0, 0, w, h);

                for (let i = 0; i < 650; i++) {
                    drawEllipse(
                        g,
                        i % 2
                            ? "rgba(255,255,255,0.30)"
                            : "rgba(135,163,175,0.075)",
                        rand() * w,
                        rand() * h,
                        0.5 + rand() * 1.5,
                        0.5 + rand() * 1.5
                    );
                }
            },
            128,
            128
        );
    }

    A.OUTFIT.out_snowman = function (P, ch, ctx) {
        const snow = "#F1F2ED";
        const red = "#B7374A";

        const parent = outfitLayer(ctx, "chest");

        U.hideTorsoCore(P);

        /*
         * 눈덩이 아래쪽부터 위쪽 순서.
         * y = 0.250 부근이 두 눈덩이의 잘록한 연결부.
         */

        const rows = [
            [-0.205, 0.090, 0.080],
            [-0.176, 0.237, 0.181],
            [-0.106, 0.365, 0.276],
            [ 0.010, 0.428, 0.325],
            [ 0.105, 0.407, 0.310],
            [ 0.185, 0.328, 0.259],
            [ 0.249, 0.240, 0.194],
            [ 0.278, 0.255, 0.207],
            [ 0.340, 0.324, 0.262],
            [ 0.428, 0.350, 0.281],
            [ 0.515, 0.302, 0.239],
            [ 0.580, 0.209, 0.171],
            [ 0.630, 0.100, 0.092]
        ];

        loft(
            ctx,
            parent,
            "#FFFFFF",
            rows,
            20,
            {
                map: snowMap(ctx),
                phong: true,
                shine: 8
            },
            "fix1_snowman_two_snowballs"
        );

        // 몸통 곡면에 직접 붙은 석탄 단추.

        [
            [0.430, 0.282, 0.037],
            [0.326, 0.252, 0.032],
            [0.075, 0.321, 0.041],
            [-0.045, 0.309, 0.039]
        ].forEach((p, i) => {
            const geo = ctx.geo(
                "fix1-snowman-coal",
                () => new T.IcosahedronGeometry(
                    1,
                    0
                )
            );

            const m = ctx.mesh(
                parent,
                geo,
                "#373940",
                0,
                p[0],
                p[1] + p[2] * 0.22,
                {
                    flatShading: true
                }
            );

            m.scale.set(
                p[2],
                p[2] * 0.88,
                p[2] * 0.70
            );

            m.rotation.set(
                i * 0.21,
                i * 0.37,
                i * 0.18
            );
        });

        // 목도리 둘레.

        ctx.band(
            parent,
            red,
            0,
            0.577,
            0,
            0.218,
            0.182,
            0.078,
            14
        );

        ctx.band(
            parent,
            "#E5B36A",
            0,
            0.596,
            0,
            0.221,
            0.185,
            0.014,
            14
        );

        // 목도리 매듭.

        ell(
            ctx,
            parent,
            "#C64757",
            0.135,
            0.550,
            0.187,
            0.080,
            0.056,
            0.045,
            9, 6
        );

        // 몸통 곡면을 따라 내려오는 목도리 자락.

        const scarf = loft(
            ctx,
            parent,
            red,
            [
                [0.245, 0.055, 0.017, 0.180, 0.215],
                [0.287, 0.064, 0.020, 0.226, 0.205],
                [0.380, 0.067, 0.022, 0.265, 0.179],
                [0.470, 0.062, 0.022, 0.241, 0.155],
                [0.550, 0.047, 0.019, 0.188, 0.136]
            ],
            8,
            {},
            "fix1_snowman_scarf_tail"
        );

        scarf.userData.flap = 1;

        // 목도리 끝단 수술.

        for (let i = 0; i < 4; i++) {
            const x = 0.176 + i * 0.024;

            ctx.link(
                parent,
                red,
                [x, 0.248, 0.194],
                [
                    x + 0.004,
                    0.218 - (i % 2) * 0.008,
                    0.202
                ],
                0.0055,
                4
            );
        }

        U.sleeves(
            P,
            ctx,
            snow,
            {
                radius: 0.125,
                cuff: "#D8DFDF"
            }
        );

        U.eachArm(
            ctx,
            (arm, fore, hand, s) => {
                U.glove(
                    ctx,
                    hand,
                    red,
                    s
                );
            }
        );

        U.hideSkin(
            P,
            ["handL", "handR"]
        );

        U.setLegs(
            P,
            ctx,
            snow
        );

        U.setBoots(
            ctx,
            "#4A515A",
            {
                sole: "#30353D",
                width: 0.117,
                shaftHeight: 0.045,
                trim: "#DCE3E1"
            }
        );
    };

    /* ====================================================================
       11. FEMALE BODY — 여성 기본 체형

       기존 build의 어깨 피벗 차이는 유지하면서
       기본 티셔츠 자체에서 허리와 상체 실루엣 차이를 강화.
       ==================================================================== */

    A.OUTFIT.out_tee = function (P, ch, ctx) {
        if (ch.g !== "f") {
            OLD.outfits.out_tee(P, ch, ctx);
            return;
        }

        const c = ctx.hex(ch.shirt);

        const rows = [
            [-0.065, 0.267, 0.161],
            [-0.012, 0.258, 0.166],
            [ 0.100, 0.222, 0.157],
            [ 0.230, 0.231, 0.170],
            [ 0.355, 0.285, 0.198],
            [ 0.450, 0.298, 0.186],
            [ 0.540, 0.244, 0.154],
            [ 0.607, 0.133, 0.114]
        ];

        const C = U.cloth(
            P,
            ctx,
            c,
            {
                rows,
                segments: 14,
                fabric: "cotton"
            }
        );

        U.hideTorsoCore(P);

        U.crewNeck(
            C,
            shade(c, -0.12),
            0.128
        );

        U.hemBand(
            C,
            shade(c, -0.05),
            -0.040,
            0.031,
            0.005
        );

        U.sleeves(
            P,
            ctx,
            c,
            {
                length: "short",
                radius: 0.120,
                cuff: shade(c, -0.12)
            }
        );

        [-1, 1].forEach(s => {
            U.seamOn(
                C,
                shade(c, -0.08),
                [
                    [s * 0.195, 0.300],
                    [s * 0.172, 0.180],
                    [s * 0.190, 0.055]
                ],
                0.003,
                0.009
            );
        });
    };

    /* ====================================================================
       12. HAIR SCALP COVER

       기존 헤어 아래쪽에 생긴 빈틈 해결.

       문제가 된 기존 두피 연결 메시를 제거하고,
       머리 구보다 조금 더 바깥에 위치하는 연속 곡면으로 교체.

       front:
           얼굴 앞쪽 y >= 0.29

       back:
           뒤통수 아래쪽 y 약 -0.39

       - UV seam 위치에서 노멀 연결
       - 끝단을 안쪽으로 닫아 검은 경계 틈 방지
       - half / tip / streak 염색 유지
       - 모히칸 및 투블럭은 어두운 짧은 두피
       ==================================================================== */

    function hairBaseColor(ch) {
        return color(
            ch.hair,
            "#493126"
        );
    }

    function hairTint(
        ch,
        x,
        t,
        tone = 0,
        streak = false
    ) {
        const a = new T.Color(
            hairBaseColor(ch)
        );

        const b = new T.Color(
            ch.hair2 != null
                ? ch.hair2
                : hairBaseColor(ch)
        );

        if (ch.hair2 != null) {
            if (ch.dye === "half") {
                a.lerp(
                    b,
                    smooth(-0.025, 0.025, x)
                );
            }

            if (ch.dye === "tip") {
                a.lerp(
                    b,
                    smooth(0.65, 1, t)
                );
            }

            if (
                ch.dye === "streak" &&
                streak
            ) {
                a.lerp(b, 0.94);
            }
        }

        a.lerp(
            new T.Color(
                tone >= 0
                    ? "#FFFFFF"
                    : "#000000"
            ),
            clamp(
                Math.abs(tone),
                0,
                0.5
            )
        );

        return a;
    }

    const HAIR_CAP_OPTIONS = {
        hair_basic: {
            front: 0.345,
            side: 0.290,
            back: -0.380,
            tone: -0.035
        },

        hair_buzz: {
            front: 0.400,
            side: 0.310,
            back: -0.350,
            tone: -0.20,
            radius: 0.580
        },

        hair_pony: {
            front: 0.385,
            side: 0.300,
            back: -0.390
        },

        hair_bob: {
            front: 0.350,
            side: 0.285,
            back: -0.420
        },

        hair_perm: {
            front: 0.350,
            side: 0.290,
            back: -0.420
        },

        hair_long: {
            front: 0.390,
            side: 0.290,
            back: -0.420
        },

        hair_mohawk: {
            front: 0.400,
            side: 0.310,
            back: -0.350,
            tone: -0.28,
            radius: 0.579
        },

        hair_bun: {
            front: 0.380,
            side: 0.290,
            back: -0.390
        },

        hair_side: {
            front: 0.360,
            side: 0.290,
            back: -0.380
        },

        hair_wave: {
            front: 0.380,
            side: 0.290,
            back: -0.420
        },

        hair_bowl: {
            front: 0.290,
            side: 0.290,
            back: -0.340
        },

        hair_spiky: {
            front: 0.365,
            side: 0.300,
            back: -0.350
        },

        hair_twin: {
            front: 0.350,
            side: 0.290,
            back: -0.400
        },

        hair_slick: {
            front: 0.405,
            side: 0.315,
            back: -0.360,
            tone: -0.045
        },

        hair_default_female: {
            front: 0.355,
            side: 0.290,
            back: -0.420
        }
    };

    function scalpGeometry(ch, id, opt) {
        const n = 24;
        const rings = 7;

        const r = opt.radius || 0.589;

        const pos = [];
        const colors = [];
        const idx = [];

        const front = opt.front || 0.350;
        const side = opt.side || 0.290;

        const back = opt.back == null
            ? -0.390
            : opt.back;

        const tone = opt.tone == null
            ? -0.055
            : opt.tone;

        function push(x, y, z, t) {
            pos.push(x, y, z);

            const c = hairTint(
                ch,
                x,
                t,
                tone
            );

            colors.push(c.r, c.g, c.b);
        }

        function edgeY(theta) {
            const a = Math.abs(theta);

            if (a <= PI / 2) {
                return lerp(
                    front,
                    side,
                    smooth(
                        0,
                        PI / 2,
                        a
                    )
                );
            }

            return lerp(
                side,
                back,
                smooth(
                    PI / 2,
                    2.57,
                    a
                )
            );
        }

        // 정수리 단일 정점.

        push(
            0,
            r + 0.005,
            0,
            0
        );

        // 두피 곡면.

        for (let j = 1; j <= rings; j++) {
            const t = j / rings;

            for (let i = 0; i < n; i++) {
                const theta =
                    -PI + TAU * i / n;

                const end = Math.acos(
                    clamp(
                        edgeY(theta) / r,
                        -0.95,
                        0.95
                    )
                );

                const phi = end * t;

                const ripple =
                    1 +
                    Math.cos(theta * 11) *
                    Math.sin(phi) *
                    Math.sin(t * PI) *
                    0.004;

                const x =
                    Math.sin(theta) *
                    Math.sin(phi) *
                    r *
                    ripple;

                let y =
                    Math.cos(phi) *
                    (r + 0.005);

                const z =
                    Math.cos(theta) *
                    Math.sin(phi) *
                    r *
                    ripple;

                if (z >= 0) {
                    y = Math.max(
                        0.285,
                        y
                    );
                }

                push(
                    x, y, z,
                    t
                );
            }
        }

        // 정수리 삼각형.

        for (let i = 0; i < n; i++) {
            idx.push(
                0,
                1 + i,
                1 + (i + 1) % n
            );
        }

        // 나머지 두피 곡면.

        for (let j = 0; j < rings - 1; j++) {
            for (let i = 0; i < n; i++) {
                const a = 1 + j * n + i;
                const b = 1 + j * n + (i + 1) % n;
                const c = a + n;
                const d = b + n;

                idx.push(
                    a, c, b,
                    b, c, d
                );
            }
        }

        // 헤어라인을 피부 쪽으로 연결하는 닫힌 가장자리.
        // 열린 경계 때문에 생기는 검은 이음새 방지.

        const outerStart =
            1 + (rings - 1) * n;

        const innerStart =
            pos.length / 3;

        for (let i = 0; i < n; i++) {
            const a = outerStart + i;

            const x = pos[a * 3];
            const y = pos[a * 3 + 1];
            const z = pos[a * 3 + 2];

            const p = new T.Vector3(
                x, y, z
            ).normalize().multiplyScalar(0.535);

            if (p.z >= 0) {
                p.y = Math.max(
                    p.y,
                    0.269
                );
            }

            push(
                p.x,
                p.y,
                p.z,
                1
            );
        }

        for (let i = 0; i < n; i++) {
            const j = (i + 1) % n;

            idx.push(
                outerStart + i,
                innerStart + i,
                outerStart + j,

                outerStart + j,
                innerStart + i,
                innerStart + j
            );
        }

        return geometry(
            pos,
            idx,
            null,
            colors
        );
    }

    function installScalp(head, ch, ctx, id) {
        let root = head.getObjectByName(
            "wear_hair_head"
        );

        if (!root) {
            root = ctx.group(
                head,
                0, 0, 0,
                "wear_hair_head"
            );
        }

        removeNamed(
            root,
            obj =>
                obj.name === "hair_scalp_connection" ||
                obj.name === "fix1_scalp"
        );

        const options =
            HAIR_CAP_OPTIONS[id] || {};

        const key =
            "fix1:scalp:" +
            JSON.stringify([
                id,
                hairBaseColor(ch),
                ch.hair2,
                ch.dye,
                options
            ]);

        const geo = ctx.geo(
            key,
            () => scalpGeometry(
                ch,
                id,
                options
            )
        );

        keep(
            ctx.mesh(
                root,
                geo,
                ctx.gold
                    ? hairBaseColor(ch)
                    : "#FFFFFF",
                0, 0, 0,
                {
                    vertexColors: !ctx.gold,
                    phong: true,
                    shine: 14,
                    specular: "#332B27"
                }
            ),
            "fix1_scalp"
        );

        root.userData.hairId = id;

        root.userData.maxHairHeight =
            id === "hair_mohawk"
                ? 1.02
                : id === "hair_bun"
                    ? 1.03
                    : id === "hair_afro"
                        ? 0.98
                        : 0.72;

        return root;
    }

    /* ====================================================================
       13. REPLACE SCALP FOR EXISTING HAIR STYLES

       기존 가닥 모델은 유지.
       두피 연결부만 교체.

       피에로는 무지개색 전용 두피를 사용하므로
       기존 컬러 모델을 유지합니다.
       아프로는 다음 섹션에서 전체 재제작.
       ==================================================================== */

    Object.keys(OLD.hair).forEach(id => {
        if (
            id === "hair_afro" ||
            id === "hair_clown"
        ) {
            return;
        }

        const original = OLD.hair[id];

        A.HAIR[id] = function (head, ch, ctx) {
            original(head, ch, ctx);

            installScalp(
                head,
                ch,
                ctx,
                id
            );
        };
    });

    /* ====================================================================
       14. AFRO — 아프로 구름형 헤어

       원뿔형 뾰족한 컬 제거.
       둥글고 서로 겹쳐지는 타원형 컬 뭉치로 변경.

       얼굴 앞에 위치한 컬의 최저 높이는
       머리 중심 기준 약 y = 0.27 이상.
       ==================================================================== */

    A.HAIR.hair_afro = function (head, ch, ctx) {
        const root = installScalp(
            head,
            ch,
            ctx,
            "hair_afro"
        );

        root.userData.maxHairHeight = 0.98;

        root.userData.dye =
            ch.dye || "one";

        const base = hairBaseColor(ch);

        // 전체 아프로의 둥근 실루엣을 만드는 코어.

        ell(
            ctx,
            root,
            shade(base, -0.08),
            0,
            0.350,
            -0.125,
            0.640,
            0.460,
            0.570,
            16, 10,
            {
                phong: true,
                shine: 9
            }
        );

        /*
         * [x, y, z, rx, ry, rz]
         *
         * 앞 컬과 뒤 컬이 서로 겹쳐
         * 하나의 풍성한 구름 실루엣을 형성합니다.
         */

        const puffs = [
            [-0.420, 0.500, 0.230, 0.220, 0.218, 0.208],
            [-0.220, 0.645, 0.255, 0.234, 0.223, 0.230],
            [ 0.015, 0.700, 0.180, 0.253, 0.233, 0.238],
            [ 0.265, 0.635, 0.240, 0.239, 0.224, 0.221],
            [ 0.445, 0.500, 0.210, 0.220, 0.220, 0.205],

            [-0.285, 0.445, 0.440, 0.208, 0.175, 0.181],
            [-0.060, 0.495, 0.480, 0.217, 0.201, 0.175],
            [ 0.178, 0.465, 0.460, 0.211, 0.183, 0.190],
            [ 0.377, 0.450, 0.340, 0.199, 0.175, 0.190],

            [-0.560, 0.260,-0.120, 0.207, 0.250, 0.240],
            [ 0.560, 0.260,-0.120, 0.207, 0.250, 0.240],

            [-0.365, 0.570,-0.310, 0.243, 0.238, 0.240],
            [ 0.000, 0.650,-0.355, 0.264, 0.235, 0.258],
            [ 0.365, 0.570,-0.310, 0.243, 0.238, 0.240],

            [-0.365, 0.230,-0.440, 0.237, 0.248, 0.230],
            [ 0.000, 0.250,-0.535, 0.260, 0.275, 0.219],
            [ 0.365, 0.230,-0.440, 0.237, 0.248, 0.230],

            [-0.220,-0.055,-0.435, 0.235, 0.218, 0.220],
            [ 0.220,-0.055,-0.435, 0.235, 0.218, 0.220]
        ];

        puffs.forEach((p, i) => {
            let y = p[1];

            const front =
                p[2] >= 0;

            if (front) {
                y = Math.max(
                    y,
                    0.268 + p[4]
                );
            }

            y = Math.min(
                y,
                0.975 - p[4]
            );

            const tint = hairTint(
                ch,
                p[0],
                clamp(
                    (0.85 - y) / 0.90,
                    0,
                    1
                ),
                (i % 4 - 1.5) * 0.027,
                i === 2 || i === 7
            );

            const puff = ell(
                ctx,
                root,
                "#" + tint.getHexString(),
                p[0],
                y,
                p[2],
                p[3],
                p[4],
                p[5],
                10,
                7,
                {
                    phong: true,
                    shine: 8,
                    specular: "#29231F"
                }
            );

            puff.rotation.z =
                (i % 3 - 1) * 0.15;

            puff.name =
                "fix1_afro_soft_curl";
        });
    };

    /* ====================================================================
       15. FEMALE DEFAULT HAIR

       기존 여성 기본 머리 선택을 명시적인 registry ID로 등록.

       build 내부의 fallback이나 게임 UI 기본값 처리 때문에
       남성 hair_basic으로 빠지는 문제를 방지.

       기본 여자머리는 어깨 기장 6:4 가르마.
       ==================================================================== */

    function femaleDefault(head, ch, ctx) {
        if (
            typeof OLD.femaleHair === "function"
        ) {
            OLD.femaleHair(
                head,
                ch,
                ctx
            );
        } else {
            OLD.hair.hair_bob(
                head,
                ch,
                ctx
            );
        }

        const root = installScalp(
            head,
            ch,
            ctx,
            "hair_default_female"
        );

        root.userData.hairId =
            "hair_default_female";

        root.userData.maxHairHeight =
            0.72;
    }

    A.HAIR_DEFAULT_F = femaleDefault;

    A.HAIR.hair_default_female =
        femaleDefault;

    /* ====================================================================
       16. KNEE SOCKS — 니삭스

       긴 바지:
           보이는 발목 위주로 표현.
           바지 밖으로 무릎 양말을 뚫고 나오게 하지 않음.

       반바지 / 치마:
           허벅지 아래까지 이어지는 전체 니삭스.

       높은 부츠는 실제 착용처럼 양말을 가릴 수 있습니다.
       ==================================================================== */

    function kneeSockTexture(ctx) {
        return ctx.tex(
            "fix1-knee-sock-knit",
            (g, w, h) => {
                g.fillStyle = "#3A4556";
                g.fillRect(0, 0, w, h);

                for (let x = 0; x < w; x += 5) {
                    g.fillStyle =
                        "rgba(255,255,255,0.065)";

                    g.fillRect(
                        x,
                        0,
                        1,
                        h
                    );
                }

                for (let y = 0; y < h; y += 4) {
                    g.fillStyle =
                        "rgba(0,0,0,0.04)";

                    g.fillRect(
                        0,
                        y,
                        w,
                        1
                    );
                }
            },
            64,
            64
        );
    }

    A.SOCKS.sk_knee = function (P, ch, ctx) {
        const map = kneeSockTexture(ctx);

        const longPants = LONG_PANTS.has(
            ctx.activeBottom
        );

        ["L", "R"].forEach(side => {
            const shin = ctx.wear(
                "socks",
                "shin" + side
            );

            const leg = ctx.wear(
                "socks",
                "leg" + side
            );

            if (longPants) {
                // 기존 바지 밑단은 약 -0.136.
                // 양말의 발목 부분을 충분히 노출.

                loft(
                    ctx,
                    shin,
                    "#FFFFFF",
                    [
                        [-0.250, 0.072, 0.072],
                        [-0.216, 0.083, 0.081],
                        [-0.166, 0.092, 0.090],
                        [-0.115, 0.088, 0.086]
                    ],
                    10,
                    { map },
                    "fix1_knee_sock_ankle"
                );

                // 어두운 바지와 양말이 구분되는 밝은 줄.

                ctx.band(
                    shin,
                    "#A8B2C2",
                    0,
                    -0.161,
                    0,
                    0.094,
                    0.092,
                    0.015,
                    10
                );

                ctx.band(
                    shin,
                    "#657488",
                    0,
                    -0.186,
                    0,
                    0.090,
                    0.088,
                    0.012,
                    10
                );

            } else {
                // 반바지 / 치마용 전체 니삭스.

                loft(
                    ctx,
                    shin,
                    "#FFFFFF",
                    [
                        [-0.247, 0.071, 0.070],
                        [-0.205, 0.082, 0.080],
                        [-0.135, 0.088, 0.086],
                        [-0.050, 0.099, 0.093],
                        [ 0.020, 0.098, 0.093]
                    ],
                    10,
                    { map }
                );

                loft(
                    ctx,
                    leg,
                    "#FFFFFF",
                    [
                        [-0.286, 0.096, 0.092],
                        [-0.245, 0.108, 0.101],
                        [-0.190, 0.116, 0.110],
                        [-0.164, 0.116, 0.109]
                    ],
                    10,
                    { map }
                );

                ctx.band(
                    leg,
                    "#303A49",
                    0,
                    -0.174,
                    0,
                    0.121,
                    0.114,
                    0.027,
                    10
                );

                ctx.band(
                    leg,
                    "#BEC7D2",
                    0,
                    -0.190,
                    0,
                    0.119,
                    0.112,
                    0.013,
                    10
                );
            }
        });
    };

    /* ====================================================================
       17. PERFORMANCE OPTIMIZER

       중요:
       Part 1의 createContext는 내부 lexical 함수로 호출됩니다.
       따라서 AV2.createContext만 교체해도 기존 build의 내부
       지오메트리 생성 경로가 바뀌지 않습니다.

       FIX1에서는 build 완료 후 실제 생성된 메시들의
       지오메트리를 저폴리 버전으로 교체합니다.

       - 원본 지오메트리는 수정하지 않음.
       - 기존 캐릭터에 영향을 주지 않음.
       - 저폴리 버전도 공유 캐시에 저장.
       - 재질 / UV / 위치 / 회전 / 스케일 / 부모 관계 유지.
       - hooks에서 만든 인식 가능한 구체도 선택적으로 최적화.
       ==================================================================== */

    let geometryKeys = new WeakMap();

    function indexCache() {
        A.CACHE.geometries.forEach((geo, key) => {
            if (
                geo &&
                typeof geo === "object" &&
                !geometryKeys.has(geo)
            ) {
                geometryKeys.set(
                    geo,
                    String(key)
                );
            }
        });
    }

    function cacheGeometry(key, factory) {
        const cache =
            A.CACHE.geometries;

        if (!cache.has(key)) {
            cache.set(
                key,
                factory()
            );
        }

        return cache.get(key);
    }

    function cachedReduction(
        old,
        key,
        tier,
        factory
    ) {
        const newKey =
            "fix1:optimized:" +
            tier + ":" +
            key;

        return cacheGeometry(
            newKey,
            factory
        );
    }

    function triangleCount(g) {
        if (!g) {
            return 0;
        }

        return g.index
            ? g.index.count / 3
            : g.attributes.position
                ? g.attributes.position.count / 3
                : 0;
    }

    function worldGeometrySize(mesh) {
        const g = mesh.geometry;

        if (!g.boundingBox) {
            g.computeBoundingBox();
        }

        const size = new T.Vector3();

        g.boundingBox.getSize(size);

        size.x *= Math.abs(mesh.scale.x);
        size.y *= Math.abs(mesh.scale.y);
        size.z *= Math.abs(mesh.scale.z);

        return Math.max(
            size.x,
            size.y,
            size.z
        );
    }

    /* --------------------------------------------------------------------
       17-A. HAIR LOCK GRID REDUCTION

       Part 2의 기존 머리카락 가닥은
       CatmullRom 곡선 + 타원 단면의 ring grid.

       원래 정점 및 염색 vertexColor를 보존하면서
       중간 ring과 단면 정점 일부만 줄입니다.
       -------------------------------------------------------------------- */

    function reduceHairLock(old, options, tier) {
        const oldSegments = Math.max(
            3,
            options.segments || 5
        );

        const oldSides = Math.max(
            4,
            options.sides || 6
        );

        const segments = Math.min(
            oldSegments,
            tier === 1
                ? 5
                : tier === 2
                    ? 4
                    : 3
        );

        const sides = Math.min(
            oldSides,
            tier === 1
                ? 5
                : 4
        );

        if (
            segments === oldSegments &&
            sides === oldSides
        ) {
            return old;
        }

        const p = old.attributes.position;
        const c = old.attributes.color;

        const oldStride = oldSides + 1;

        const oldRingCount =
            (oldSegments + 1) * oldStride;

        if (p.count < oldRingCount + 2) {
            return old;
        }

        const pos = [];
        const colors = [];
        const idx = [];

        function copy(i) {
            pos.push(
                p.getX(i),
                p.getY(i),
                p.getZ(i)
            );

            if (c) {
                colors.push(
                    c.getX(i),
                    c.getY(i),
                    c.getZ(i)
                );
            }
        }

        for (let j = 0; j <= segments; j++) {
            const sourceJ = Math.round(
                j * oldSegments / segments
            );

            for (let i = 0; i <= sides; i++) {
                const sourceI = Math.round(
                    i * oldSides / sides
                );

                copy(
                    sourceJ * oldStride +
                    sourceI
                );
            }
        }

        const stride = sides + 1;

        for (let j = 0; j < segments; j++) {
            for (let i = 0; i < sides; i++) {
                const a = j * stride + i;
                const b = a + 1;
                const c0 = a + stride;
                const d = c0 + 1;

                idx.push(
                    a, b, d,
                    a, d, c0
                );
            }
        }

        const startCap = pos.length / 3;

        copy(oldRingCount);

        const endCap = pos.length / 3;

        copy(oldRingCount + 1);

        for (let i = 0; i < sides; i++) {
            idx.push(
                startCap,
                i + 1,
                i
            );

            idx.push(
                endCap,
                segments * stride + i,
                segments * stride + i + 1
            );
        }

        const g = geometry(
            pos,
            idx,
            null,
            c ? colors : null
        );

        const a = [];
        const b = [];

        for (let j = 0; j <= segments; j++) {
            a.push(j * stride);
            b.push(j * stride + sides);
        }

        mergeSeamNormals(g, a, b);

        return g;
    }

    /* --------------------------------------------------------------------
       17-B. EXISTING GEOMETRY REDUCTION
       -------------------------------------------------------------------- */

    function reducedGeometry(mesh, old, tier) {
        if (
            !old ||
            !old.attributes ||
            !old.attributes.position
        ) {
            return old;
        }

        if (
            mesh.userData.fix1KeepGeometry ||
            mesh.isSkinnedMesh ||
            mesh.isInstancedMesh
        ) {
            return old;
        }

        if (
            old.morphAttributes &&
            Object.keys(old.morphAttributes).length
        ) {
            return old;
        }

        const key =
            geometryKeys.get(old) || "";

        const p = old.parameters || {};

        const type = old.type || "";

        const isHead =
            mesh.name === "av2_head_skin";

        const size =
            worldGeometrySize(mesh);

        /*
         * 원본 캐시에 존재하지 않는 얼굴 hook 구체도
         * radius / phi / theta 범위를 유지한 상태로 최적화.
         */

        if (
            type === "SphereGeometry" ||
            type === "SphereBufferGeometry" ||
            key.indexOf("sphere:") === 0
        ) {
            if (
                !key &&
                !FIX.optimizeExternalSpheres
            ) {
                return old;
            }

            const isFace =
                ancestorNamed(
                    mesh,
                    "head"
                ) &&
                !ancestorNamed(
                    mesh,
                    "wear_hair"
                ) &&
                !ancestorNamed(
                    mesh,
                    "wear_outfit"
                ) &&
                !isHead;

            let wMax;
            let hMax;

            if (isHead) {
                wMax = tier === 1
                    ? 20
                    : tier === 2
                        ? 18
                        : 16;

                hMax = tier === 1
                    ? 12
                    : 10;

            } else if (isFace && size > 0.7) {
                // 얼굴의 눈/코/입 텍스처 곡면 보존.

                wMax = tier === 1
                    ? 24
                    : tier === 2
                        ? 20
                        : 18;

                hMax = tier === 1
                    ? 14
                    : 12;

            } else if (size > 0.45) {
                wMax = tier === 1 ? 12 : 10;
                hMax = tier === 1 ? 8 : 6;

            } else if (size > 0.16) {
                wMax = tier === 1 ? 9 : 8;
                hMax = tier === 1 ? 6 : 5;

            } else {
                wMax = tier === 1 ? 7 : 6;
                hMax = tier === 3 ? 3 : 4;
            }

            const oldW =
                p.widthSegments || 12;

            const oldH =
                p.heightSegments || 8;

            const w = Math.max(
                3,
                Math.min(oldW, wMax)
            );

            const h = Math.max(
                2,
                Math.min(oldH, hMax)
            );

            if (w === oldW && h === oldH) {
                return old;
            }

            const spec = [
                p.radius == null ? 1 : p.radius,
                w,
                h,
                p.phiStart == null ? 0 : p.phiStart,
                p.phiLength == null ? TAU : p.phiLength,
                p.thetaStart == null ? 0 : p.thetaStart,
                p.thetaLength == null ? PI : p.thetaLength
            ];

            /*
             * 외부 구체가 translate/rotate/scale로 이미
             * 지오메트리 자체가 변형된 경우에는 함부로 교체하지 않음.
             *
             * AV2 내부 sphere 캐시는 단위 구체이므로 안전.
             */

            if (!key) {
                if (
                    old.attributes.color ||
                    old.attributes.skinIndex
                ) {
                    return old;
                }

                if (!old.boundingSphere) {
                    old.computeBoundingSphere();
                }

                if (
                    old.boundingSphere.center.length() >
                        Math.abs(spec[0]) * 0.035 &&
                    spec[6] >= PI - 0.001 &&
                    spec[4] >= TAU - 0.001
                ) {
                    return old;
                }

                /*
                 * 외부 geometry에 별도 UV 수정이나 transform이
                 * 적용되었는지 원본 기본 구체와 비교.
                 */

                const canonical = cacheGeometry(
                    "fix1:sphere-check:" +
                    JSON.stringify([
                        spec[0],
                        oldW,
                        oldH,
                        spec[3],
                        spec[4],
                        spec[5],
                        spec[6]
                    ]),
                    () => new T.SphereGeometry(
                        spec[0],
                        oldW,
                        oldH,
                        spec[3],
                        spec[4],
                        spec[5],
                        spec[6]
                    )
                );

                const cp =
                    canonical.attributes.position;

                const op =
                    old.attributes.position;

                if (cp.count !== op.count) {
                    return old;
                }

                const cu =
                    canonical.attributes.uv;

                const ou =
                    old.attributes.uv;

                for (let i = 0; i < op.count; i++) {
                    if (
                        Math.abs(op.getX(i) - cp.getX(i)) > 0.0001 ||
                        Math.abs(op.getY(i) - cp.getY(i)) > 0.0001 ||
                        Math.abs(op.getZ(i) - cp.getZ(i)) > 0.0001
                    ) {
                        return old;
                    }

                    if (
                        cu &&
                        ou &&
                        (
                            Math.abs(ou.getX(i) - cu.getX(i)) > 0.0001 ||
                            Math.abs(ou.getY(i) - cu.getY(i)) > 0.0001
                        )
                    ) {
                        return old;
                    }
                }
            }

            return cacheGeometry(
                "fix1:reduced-sphere:" +
                    JSON.stringify(spec),
                () => new T.SphereGeometry(
                    ...spec
                )
            );
        }

        // 기존 몸통 / 바지 / 소매 loft.

        if (key.indexOf("loft:") === 0) {
            try {
                const data = JSON.parse(
                    key.slice(5)
                );

                const rows = data[0];
                const oldSegments = data[1];
                const pleats = data[2] || 0;

                let maxSegments =
                    tier === 1
                        ? 10
                        : tier === 2
                            ? 8
                            : 6;

                // 치마 주름 실루엣 보호.

                if (pleats > 0.08) {
                    maxSegments = Math.max(
                        maxSegments,
                        12
                    );
                }

                const n = Math.min(
                    oldSegments,
                    maxSegments
                );

                if (n >= oldSegments) {
                    return old;
                }

                return cachedReduction(
                    old,
                    key,
                    tier,
                    () => lowLoftGeometry(
                        rows,
                        n,
                        pleats
                    )
                );

            } catch (err) {
                return old;
            }
        }

        // 헤어 가닥.

        if (
            key.indexOf(
                "av2-hair-lock:"
            ) === 0
        ) {
            try {
                const data = JSON.parse(
                    key.slice(
                        "av2-hair-lock:".length
                    )
                );

                const options =
                    data[data.length - 1] || {};

                return cachedReduction(
                    old,
                    key,
                    tier,
                    () => reduceHairLock(
                        old,
                        options,
                        tier
                    )
                );

            } catch (err) {
                return old;
            }
        }

        // 끈, 봉제선, 호스 등 TubeGeometry.

        if (key.indexOf("tube:") === 0) {
            try {
                const data = JSON.parse(
                    key.slice(5)
                );

                const points = data[0];
                const radius = data[1];
                const oldTubular = data[2];
                const oldRadial = data[3];

                const tubular = Math.max(
                    3,
                    Math.min(
                        oldTubular,
                        tier === 1
                            ? 9
                            : tier === 2
                                ? 7
                                : 5
                    )
                );

                const radial = Math.max(
                    3,
                    Math.min(
                        oldRadial,
                        tier === 3 ? 3 : 4
                    )
                );

                if (
                    tubular === oldTubular &&
                    radial === oldRadial
                ) {
                    return old;
                }

                return cachedReduction(
                    old,
                    key,
                    tier,
                    () => {
                        const curve =
                            new T.CatmullRomCurve3(
                                points.map(v =>
                                    new T.Vector3(...v)
                                )
                            );

                        return new T.TubeGeometry(
                            curve,
                            tubular,
                            radius,
                            radial,
                            false
                        );
                    }
                );

            } catch (err) {
                return old;
            }
        }

        // 단추 / 금속 링 / 관절 링.

        if (
            key.indexOf("torus:") === 0 &&
            p.radius != null
        ) {
            const radial = Math.max(
                3,
                Math.min(
                    p.radialSegments || 5,
                    tier === 3 ? 3 : 4
                )
            );

            const tubular = Math.max(
                6,
                Math.min(
                    p.tubularSegments || 16,
                    tier === 1
                        ? 12
                        : tier === 2
                            ? 10
                            : 8
                )
            );

            return cachedReduction(
                old,
                key,
                tier,
                () => new T.TorusGeometry(
                    p.radius,
                    p.tube,
                    radial,
                    tubular,
                    p.arc == null
                        ? TAU
                        : p.arc
                )
            );
        }

        // 단추 / 원통형 소품.

        if (
            (
                key.indexOf("cylinder:") === 0 ||
                key.indexOf("cyl:") === 0
            ) &&
            p.radiusTop != null
        ) {
            const n = Math.max(
                4,
                Math.min(
                    p.radialSegments || 10,
                    tier === 1
                        ? 8
                        : 6
                )
            );

            return cachedReduction(
                old,
                key,
                tier,
                () => new T.CylinderGeometry(
                    p.radiusTop,
                    p.radiusBottom,
                    p.height,
                    n,
                    p.heightSegments || 1,
                    p.openEnded || false,
                    p.thetaStart || 0,
                    p.thetaLength == null
                        ? TAU
                        : p.thetaLength
                )
            );
        }

        /*
         * 작은 버클, 펜, 무전기 버튼 등의 rounded-box.
         * 큰 오브젝트는 둥근 실루엣을 유지.
         */

        if (
            tier >= 2 &&
            size <= 0.13 &&
            key.indexOf("rounded-box:") === 0
        ) {
            const data = key
                .split(":")
                .slice(1)
                .map(Number);

            if (
                data.length >= 3 &&
                data.slice(0, 3).every(Number.isFinite)
            ) {
                return cachedReduction(
                    old,
                    key,
                    tier,
                    () => new T.BoxGeometry(
                        data[0],
                        data[1],
                        data[2]
                    )
                );
            }
        }

        return old;
    }

    /* ====================================================================
       18. REMOVE FULLY HIDDEN BODY GEOMETRY

       기존 관절 그룹은 절대 제거하지 않습니다.

       완전히 덮여 있는 원본 피부 메시만 제거.
       얼굴 / 목 / 손 / 필요한 발목 피부는 유지.
       ==================================================================== */

    const FULL_BOTTOM_OUTFITS = new Set([
        "out_fire",
        "out_ninja",
        "out_hero",
        "out_astro",
        "out_rudolph",
        "out_elf",
        "out_snowman",
        "out_mummy",
        "out_skeleton",
        "out_banana",
        "out_kimbap",
        "out_chicken",
        "out_knight",
        "out_panda",
        "out_pajama",
        "out_santa",
        "out_sport"
    ]);

    const SHORT_SLEEVE_OUTFITS = new Set([
        "out_tee",
        "out_hawaii",
        "out_frank",
        "out_dress"
    ]);

    function firstDirectMesh(group) {
        if (!group) {
            return null;
        }

        return group.children.find(
            child => child.isMesh
        ) || null;
    }

    function markBaseMesh(group) {
        const m = firstDirectMesh(group);

        if (m) {
            m.visible = false;
        }
    }

    function cleanCoveredSkin(P, eq, outfitId) {
        const meta =
            P.g.userData.equipment || {};

        const bottom =
            meta.bottom == null
                ? eq.bottom
                : meta.bottom;

        const full =
            FULL_BOTTOM_OUTFITS.has(outfitId);

        const long =
            LONG_PANTS.has(bottom);

        if (
            full ||
            long ||
            bottom === "bt_shorts"
        ) {
            markBaseMesh(P.body);
        }

        if (full || long) {
            markBaseMesh(P.legL);
            markBaseMesh(P.legR);
        }

        if (full) {
            markBaseMesh(P.shinL);
            markBaseMesh(P.shinR);
        }

        /*
         * 긴 바지 + 일반 양말 없음의 경우
         * 발목 피부가 보일 수 있으므로 정강이 피부 유지.
         */

        if (
            long &&
            meta.socks &&
            meta.socks !== "sk_none"
        ) {
            markBaseMesh(P.shinL);
            markBaseMesh(P.shinR);
        }

        if (
            !SHORT_SLEEVE_OUTFITS.has(outfitId)
        ) {
            markBaseMesh(P.armL);
            markBaseMesh(P.armR);
        }

        if (!FIX.removeHiddenSkin) {
            return 0;
        }

        let removed = 0;

        const joints = [
            "body",
            "chest",
            "legL",
            "legR",
            "shinL",
            "shinR",
            "armL",
            "armR",
            "foreL",
            "foreR",
            "handL",
            "handR"
        ];

        joints.forEach(name => {
            const joint = P[name];

            if (!joint) {
                return;
            }

            joint.children.slice().forEach(obj => {
                if (
                    obj.isMesh &&
                    obj.visible === false
                ) {
                    removed += meshCount(obj);

                    // 공유 캐시이므로 dispose 금지.

                    joint.remove(obj);
                }
            });
        });

        return removed;
    }

    /* ====================================================================
       19. BUDGET ENFORCEMENT

       단계 1:
           화면 품질을 유지하는 기본 저폴리화.

       단계 2:
           예산 초과 시 기존 작은 장식과 곡면 세그먼트 감소.

       단계 3:
           여전히 초과할 경우 더 낮은 세그먼트 사용.

       중요한 FIX1 전용 곡면은 보존.

       전체 얼굴 / 액세서리 hook에 외부 고폴리 모델이 있다면
       목표를 넘길 수 있으며, 보고서에서 실제 수치를 표시.
       ==================================================================== */

    function optimizeCharacter(P, budget) {
        indexCache();

        const initial = A.triangles(P);

        const entries = [];

        P.g.traverse(mesh => {
            if (
                !mesh.isMesh ||
                !mesh.geometry ||
                !actuallyVisible(mesh) ||
                mesh === P.shadow
            ) {
                return;
            }

            entries.push({
                mesh,
                original: mesh.geometry
            });
        });

        let current = initial;
        let usedTier = 0;

        for (
            let tier = 1;
            tier <= 3 && current > budget;
            tier++
        ) {
            entries.forEach(entry => {
                const old = entry.original;

                const candidate =
                    reducedGeometry(
                        entry.mesh,
                        old,
                        tier
                    );

                /*
                 * 단계가 올라갔을 때 기존보다 더 무거운
                 * 지오메트리로 되돌아가지 않도록 함.
                 */

                if (
                    candidate &&
                    triangleCount(candidate) <
                        triangleCount(
                            entry.mesh.geometry
                        )
                ) {
                    entry.mesh.geometry =
                        candidate;
                }
            });

            current = A.triangles(P);

            usedTier = tier;
        }

        return {
            before: initial,
            after: current,
            saved: initial - current,
            tier: usedTier,
            target: budget,
            withinBudget: current <= budget
        };
    }

    /* ====================================================================
       20. LEGACY EXTRAS COMPATIBILITY

       기존 게임 extras에서 outfit ID에 따라 자동 생성되는
       망토 평판 / 음식 탈 원통 / 갑옷 판 등의 중복 가능성 대응.

       수정 대상 의상은 AV2.OUTFIT에서 이미 완성 모델을 생성하므로
       extras에 해당 의상의 legacy outfit 분기를 전달하지 않음.

       face hook에는 원래 eq 그대로 전달.

       extras에서 사용하는 다른 장착 슬롯은 전부 보존.
       ==================================================================== */

    function prepareHooks(
        hooks,
        originalEq,
        outfitId,
        diagnostics
    ) {
        const input = hooks || {};

        const result = Object.assign(
            {},
            input
        );

        if (typeof input.face === "function") {
            result.face = function (
                head,
                ch,
                eq
            ) {
                diagnostics.faceCalls++;

                return input.face.call(
                    this,
                    head,
                    ch,
                    originalEq
                );
            };
        }

        if (typeof input.extras === "function") {
            result.extras = function (
                eq,
                ch,
                chest,
                head,
                g
            ) {
                diagnostics.extrasCalls++;

                let extrasEq = originalEq;

                if (
                    FIX.maskLegacyOutfitExtras &&
                    FIXED_OUTFITS.has(outfitId)
                ) {
                    extrasEq = Object.assign(
                        {},
                        originalEq,
                        {
                            outfit: "out_tee"
                        }
                    );

                    diagnostics.legacyOutfitMasked =
                        true;
                }

                const before = new Set();

                g.traverse(obj => {
                    before.add(obj);
                });

                const value = input.extras.call(
                    this,
                    extrasEq,
                    ch,
                    chest,
                    head,
                    g
                );

                // extras가 생성한 메시를 따로 분류.
                // 실제 삼각형 보고서에서 확인 가능.

                g.traverse(obj => {
                    if (
                        obj.isMesh &&
                        !before.has(obj)
                    ) {
                        obj.userData.fix1ExternalExtra =
                            true;

                        diagnostics.extraTriangles +=
                            meshCount(obj);
                    }
                });

                return value;
            };
        }

        return result;
    }

    /* ====================================================================
       21. BUILD WRAPPER

       기존 AV2.build 내부 함수를 수정할 필요 없이
       입력 기본값 / 여성 헤어 / 중복 방지 / 최적화 연결.

       반환 구조:
       {
           g, body, chest,
           legL, legR,
           shinL, shinR,
           footL, footR,
           armL, armR,
           foreL, foreR,
           handL, handR,
           head, cig, tipP, shadow
       }

       기존과 완전히 동일하게 유지.
       ==================================================================== */

    A.build = function (ch, eq, hooks) {
        const character = Object.assign(
            {},
            ch || {}
        );

        const originalEq = Object.assign(
            {},
            eq || {}
        );

        const equipment = Object.assign(
            {},
            originalEq
        );

        character.g =
            character.g === "f"
                ? "f"
                : "m";

        const female =
            character.g === "f";

        const validHair =
            own(A.HAIR, equipment.hair) &&
            typeof A.HAIR[equipment.hair] ===
                "function";

        // 여자 기본 머리를 명시적으로 선택.

        if (!validHair) {
            equipment.hair = female
                ? "hair_default_female"
                : "hair_basic";
        }

        /*
         * hair_basic을 직접 구입하거나 선택한 여성 캐릭터도
         * 남성 기본 숏헤어를 착용할 수 있어야 하므로
         * 명시적인 hair_basic 선택은 덮어쓰지 않습니다.
         */

        const outfitId =
            own(A.OUTFIT, equipment.outfit)
                ? equipment.outfit
                : "out_tee";

        equipment.outfit = outfitId;

        const diagnostics = {
            faceCalls: 0,
            extrasCalls: 0,
            extraTriangles: 0,
            legacyOutfitMasked: false
        };

        const wrappedHooks =
            prepareHooks(
                hooks,
                originalEq,
                outfitId,
                diagnostics
            );

        const P = OLD.build(
            character,
            equipment,
            wrappedHooks
        );

        // 실제 여성 어깨 피벗 차이를 보장.

        if (female) {
            P.armL.position.x = -0.41;
            P.armR.position.x = 0.41;
        } else {
            P.armL.position.x = -0.44;
            P.armR.position.x = 0.44;
        }

        /*
         * 김밥 탈에서 뒤쪽 헤어가 후드 표면을 뚫고 나오는
         * 경우를 줄이기 위해 후드 안쪽의 헤어 정리.
         *
         * 머리카락 전체를 삭제하지 않고, 후드 안에서
         * 바깥으로 크게 튀어나오는 가닥만 숨깁니다.
         */

        if (outfitId === "out_kimbap") {
            const hairRoot =
                P.head.getObjectByName(
                    "wear_hair_head"
                );

            if (hairRoot) {
                hairRoot.updateMatrixWorld(true);

                const inverse =
                    new T.Matrix4()
                        .copy(P.head.matrixWorld)
                        .invert();

                const matrix =
                    new T.Matrix4();

                const v =
                    new T.Vector3();

                hairRoot.traverse(mesh => {
                    if (
                        !mesh.isMesh ||
                        !mesh.geometry ||
                        !mesh.geometry.attributes.position
                    ) {
                        return;
                    }

                    const p =
                        mesh.geometry.attributes.position;

                    matrix.multiplyMatrices(
                        inverse,
                        mesh.matrixWorld
                    );

                    let outside = 0;
                    let visibleFringe = 0;

                    for (let i = 0; i < p.count; i++) {
                        v.fromBufferAttribute(
                            p,
                            i
                        ).applyMatrix4(
                            matrix
                        );

                        const radial =
                            Math.hypot(v.x, v.y - 0.01);

                        if (
                            v.z < 0.36 &&
                            (
                                radial > 0.700 ||
                                v.z < -0.600
                            )
                        ) {
                            outside++;
                        }

                        if (
                            v.z > 0.38 &&
                            v.y > 0.26
                        ) {
                            visibleFringe++;
                        }
                    }

                    if (
                        outside > p.count * 0.13 &&
                        visibleFringe < p.count * 0.15
                    ) {
                        mesh.visible = false;
                    }
                });
            }
        }

        const beforeCleanup = A.triangles(
            P,
            false
        );

        const visibleBefore = A.triangles(P);

        const removedHidden =
            cleanCoveredSkin(
                P,
                equipment,
                outfitId
            );

        const isBasic =
            outfitId === "out_tee" &&
            equipment.hair === "hair_basic" &&
            (
                !equipment.bottom ||
                equipment.bottom === "bt_basic"
            ) &&
            (
                !equipment.shoes ||
                equipment.shoes === "shoe_basic"
            ) &&
            (
                !equipment.socks ||
                equipment.socks === "sk_none"
            );

        const femaleBasic =
            female &&
            outfitId === "out_tee" &&
            equipment.hair === "hair_default_female" &&
            (
                !equipment.bottom ||
                equipment.bottom === "bt_basic"
            ) &&
            (
                !equipment.shoes ||
                equipment.shoes === "shoe_basic"
            ) &&
            (
                !equipment.socks ||
                equipment.socks === "sk_none"
            );

        const budget =
            isBasic || femaleBasic
                ? FIX.baseBudget
                : FIX.outfitBudget;

        let report;

        if (FIX.optimize) {
            report = optimizeCharacter(
                P,
                budget
            );
        } else {
            const count = A.triangles(P);

            report = {
                before: count,
                after: count,
                saved: 0,
                tier: 0,
                target: budget,
                withinBudget: count <= budget
            };
        }

        P.g.userData.av2Version =
            FIX.version;

        P.g.userData.fix1 = {
            gender: character.g,

            hair: equipment.hair,

            outfit: outfitId,

            allTrianglesBeforeCleanup:
                beforeCleanup,

            visibleTrianglesBeforeFix:
                visibleBefore,

            removedHiddenTriangles:
                removedHidden,

            visibleTrianglesAfter:
                A.triangles(P),

            allTrianglesAfter:
                A.triangles(P, false),

            faceCalls:
                diagnostics.faceCalls,

            extrasCalls:
                diagnostics.extrasCalls,

            externalExtraTrianglesBefore:
                diagnostics.extraTriangles,

            legacyOutfitMasked:
                diagnostics.legacyOutfitMasked,

            optimization:
                report
        };

        if (
            !report.withinBudget &&
            FIX.warnOverBudget
        ) {
            console.warn(
                "[AV2 FIX1] Triangle budget exceeded:",
                outfitId,
                report.after,
                "/",
                budget
            );
        }

        P.g.updateMatrixWorld(true);

        return P;
    };

    /* ====================================================================
       22. CLEAR CACHE COMPATIBILITY
       ==================================================================== */

    A.clearCache = function () {
        /*
         * 기존 Part 1과 동일하게
         * 화면에 캐릭터가 없는 상태에서만 호출.
         */

        OLD.clearCache();

        geometryKeys =
            new WeakMap();
    };

    /* ====================================================================
       23. FIX1 DIAGNOSTICS
       ==================================================================== */

    A.inspectFix1 = function (P) {
        if (!P || !P.g) {
            return null;
        }

        const meta =
            P.g.userData.fix1 || {};

        const result = A.inspect(P);

        let externalExtras = 0;
        let externalMeshes = 0;

        const largest = [];

        P.g.traverse(obj => {
            if (
                !obj.isMesh ||
                !actuallyVisible(obj)
            ) {
                return;
            }

            const count =
                meshCount(obj);

            if (
                obj.userData.fix1ExternalExtra
            ) {
                externalExtras += count;
                externalMeshes++;
            }

            largest.push({
                name:
                    obj.name ||
                    "(unnamed mesh)",

                parent:
                    obj.parent
                        ? obj.parent.name
                        : "",

                triangles: count,

                type:
                    obj.geometry
                        ? obj.geometry.type
                        : "",

                externalExtra:
                    !!obj.userData.fix1ExternalExtra,

                protectedGeometry:
                    !!obj.userData.fix1KeepGeometry
            });
        });

        largest.sort(
            (a, b) =>
                b.triangles - a.triangles
        );

        return {
            ...meta,

            triangles:
                A.triangles(P),

            allTriangles:
                A.triangles(P, false),

            meshes:
                result.meshes,

            drawCalls:
                result.estimatedDrawCalls,

            breakdown:
                result.breakdown,

            externalExtras,

            externalMeshes,

            largestMeshes:
                largest.slice(0, 15)
        };
    };

    /* ====================================================================
       24. TEST ALL FIXED MODELS

       실행:

       const report = AV2.testFix1();
       console.table(report.items);

       실제 게임 hooks를 전달하면 얼굴 / 액세서리까지 포함한
       삼각형 수 확인 가능.

       const report = AV2.testFix1(gameHooks);

       ==================================================================== */

    A.testFix1 = function (
        hooks = {},
        customCh = {}
    ) {
        const base = {
            skin: "#F0C5A0",
            hair: "#493126",
            hair2: null,
            dye: "one",
            shirt: "#537EDC",
            pants: "#303D52",
            eye: "#45302A",
            ht: 1,
            hs: 1
        };

        const cases = [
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
                name: "히어로 슈트",
                eq: { outfit: "out_hero" }
            },
            {
                name: "드라큘라",
                eq: { outfit: "out_dracula" }
            },
            {
                name: "저승사자",
                eq: { outfit: "out_grim" }
            },
            {
                name: "김밥 탈",
                eq: { outfit: "out_kimbap" }
            },
            {
                name: "기사 갑옷",
                eq: { outfit: "out_knight" }
            },
            {
                name: "루돌프",
                eq: { outfit: "out_rudolph" }
            },
            {
                name: "눈사람",
                eq: { outfit: "out_snowman" }
            },
            {
                name: "니삭스 + 긴 바지",
                eq: {
                    bottom: "bt_basic",
                    socks: "sk_knee"
                }
            },
            {
                name: "니삭스 + 반바지",
                eq: {
                    bottom: "bt_shorts",
                    socks: "sk_knee"
                }
            },
            {
                name: "니삭스 + 치마",
                eq: {
                    bottom: "bt_skirt",
                    socks: "sk_knee"
                }
            }
        ];

        [
            "hair_basic",
            "hair_buzz",
            "hair_spiky",
            "hair_slick",
            "hair_mohawk",
            "hair_afro"
        ].forEach(id => {
            cases.push({
                name: id,
                ch: {
                    hair2: "#D47FA9",
                    dye: "streak"
                },
                eq: {
                    hair: id
                }
            });
        });

        const items = [];

        cases.forEach(item => {
            let P = null;

            try {
                const ch = Object.assign(
                    {},
                    base,
                    { g: "m" },
                    customCh,
                    item.ch || {}
                );

                P = A.build(
                    ch,
                    item.eq || {},
                    hooks
                );

                const info =
                    A.inspectFix1(P);

                const opt =
                    info.optimization;

                const joint =
                    typeof A.testJointContract ===
                        "function"
                        ? A.testJointContract(P).ok
                        : true;

                let invalidVertices = 0;

                P.g.traverse(obj => {
                    if (
                        !obj.isMesh ||
                        !obj.geometry ||
                        !obj.geometry.attributes.position
                    ) {
                        return;
                    }

                    const p =
                        obj.geometry.attributes.position;

                    for (let i = 0; i < p.count; i++) {
                        if (
                            !Number.isFinite(p.getX(i)) ||
                            !Number.isFinite(p.getY(i)) ||
                            !Number.isFinite(p.getZ(i))
                        ) {
                            invalidVertices++;
                        }
                    }
                });

                const hairInfo =
                    typeof A.inspectHair ===
                        "function"
                        ? A.inspectHair(P)
                        : null;

                items.push({
                    name: item.name,

                    gender: info.gender,

                    hair: info.hair,

                    outfit: info.outfit,

                    before:
                        info.visibleTrianglesBeforeFix,

                    after:
                        info.triangles,

                    target:
                        opt.target,

                    saved:
                        info.visibleTrianglesBeforeFix -
                        info.triangles,

                    tier:
                        opt.tier,

                    hiddenRemoved:
                        info.removedHiddenTriangles,

                    meshes:
                        info.meshes,

                    drawCalls:
                        info.drawCalls,

                    extraTriangles:
                        info.externalExtras,

                    jointsOK: joint,

                    hairHeightOK:
                        hairInfo
                            ? hairInfo.heightOK
                            : null,

                    hairFaceOK:
                        hairInfo
                            ? hairInfo.faceOK
                            : null,

                    invalidVertices,

                    status:
                        invalidVertices > 0
                            ? "INVALID GEOMETRY"
                            : !joint
                                ? "JOINT ERROR"
                                : opt.withinBudget
                                    ? "OK"
                                    : "OVER BUDGET"
                });

            } catch (err) {
                items.push({
                    name: item.name,

                    status: "ERROR",

                    error: err.message
                });

            } finally {
                if (P) {
                    A.remove(P);
                }
            }
        });

        return {
            version:
                FIX.version,

            tested:
                items.length,

            passed:
                items.filter(
                    i => i.status === "OK"
                ).length,

            overBudget:
                items.filter(
                    i => i.status === "OVER BUDGET"
                ).length,

            errors:
                items.filter(
                    i => i.status === "ERROR"
                ).length,

            items
        };
    };

    /* ====================================================================
       25. COMPLETE OUTFIT PERFORMANCE TEST

       모든 의상 35종을 검사.
       기존 Part 3의 testOutfits도 새 build를 사용하지만
       이번 함수는 변경된 6,000tri 기준을 사용합니다.
       ==================================================================== */

    A.testFix1AllOutfits = function (
        hooks = {},
        customCh = {}
    ) {
        const items = [];

        Object.keys(A.OUTFIT).forEach(id => {
            let P = null;

            try {
                P = A.build(
                    Object.assign(
                        {
                            skin: "#F0C5A0",
                            hair: "#493126",
                            shirt: "#537EDC",
                            pants: "#303D52",
                            ht: 1,
                            hs: 1,
                            g: "m"
                        },
                        customCh
                    ),
                    {
                        outfit: id,
                        hair: "hair_basic",
                        bottom: "bt_basic",
                        shoes: "shoe_basic",
                        socks: "sk_none"
                    },
                    hooks
                );

                const r = A.inspectFix1(P);

                items.push({
                    id,

                    name:
                        A.OUTFIT_META[id]
                            ? A.OUTFIT_META[id].name
                            : id,

                    triangles:
                        r.triangles,

                    target:
                        r.optimization.target,

                    removedHidden:
                        r.removedHiddenTriangles,

                    reduced:
                        r.optimization.saved,

                    tier:
                        r.optimization.tier,

                    drawCalls:
                        r.drawCalls,

                    externalExtras:
                        r.externalExtras,

                    status:
                        r.optimization.withinBudget
                            ? "OK"
                            : "OVER BUDGET"
                });

            } catch (err) {
                items.push({
                    id,

                    status: "ERROR",

                    error: err.message
                });

            } finally {
                if (P) {
                    A.remove(P);
                }
            }
        });

        return items;
    };

    /* ====================================================================
       26. METADATA UPDATE
       ==================================================================== */

    A.SET_RULES.out_kimbap = {
        bottom: null,
        shoes: null,
        socks: "sk_none"
    };

    A.SET_RULES.out_knight = {
        bottom: null,
        shoes: null,
        socks: "sk_none"
    };

    A.SET_RULES.out_rudolph = {
        bottom: null,
        shoes: null,
        socks: "sk_none"
    };

    A.SET_RULES.out_snowman = {
        bottom: null,
        shoes: null,
        socks: "sk_none"
    };

    [
        "out_hero",
        "out_dracula",
        "out_grim",
        "out_kimbap",
        "out_knight",
        "out_rudolph",
        "out_snowman",
        "out_tee"
    ].forEach(id => {
        A.OUTFIT_META[id] = Object.assign(
            {},
            A.OUTFIT_META[id] || {},
            {
                fix1: true
            }
        );
    });

    if (A.HAIR_META) {
        A.HAIR_META.hair_default_female = {
            name: "여성 기본 머리",
            maxY: 0.72,
            tall: false,
            dye: true,
            defaultOnly: true,
            fix1: true
        };

        A.HAIR_META.hair_afro = Object.assign(
            {},
            A.HAIR_META.hair_afro || {},
            {
                maxY: 0.98,
                tall: true,
                fix1: true
            }
        );
    }

    /*
     * hair_default_female은 상점 판매 아이템이 아니라 기본값.
     * 상점이 Object.keys(AV2.HAIR)를 그대로 사용한다면
     * HAIR_META[id].defaultOnly === true인 항목을 제외하세요.
     */

    A.VERSION = FIX.version;

    console.info(
        "[AV2] PART FIX1 loaded.",
        {
            version: A.VERSION,

            revision: T.REVISION,

            curvedCape: true,

            capeThickness: true,

            capeLining: true,

            wideDopoSleeves: true,

            kimbapFaceRing: true,

            layeredKnightArmor: true,

            integratedRudolphBelly: true,

            snowmanDoubleBody: true,

            femaleDefault: true,

            scalpRepair: true,

            roundedAfro: true,

            visibleKneeSocks: true,

            optimizer: true,

            basicTarget: FIX.baseBudget,

            outfitTarget: FIX.outfitBudget
        }
    );

})();

/* ========================================================================

   PART FIX1 — END

   ========================================================================
   적용 후 개발자 도구 콘솔 테스트
   ========================================================================

   1. 수정된 모델 전체 검사

       console.table(
           AV2.testFix1().items
       );


   2. 의상 35종 전체 삼각형 수 검사

       console.table(
           AV2.testFix1AllOutfits()
       );


   3. 기본 남성 / 여성 모델 생성 검사

       const male = AV2.build(
           {g:"m"},
           {},
           {}
       );

       const female = AV2.build(
           {g:"f"},
           {},
           {}
       );

       console.log(
           AV2.inspectFix1(male)
       );

       console.log(
           AV2.inspectFix1(female)
       );

       console.log(
           female.g.userData.equipment
       );

       // female의 hair 값은 hair_default_female이어야 함.
       // female.armL.position.x는 -0.41이어야 함.
       // male.armL.position.x는 -0.44이어야 함.


   4. 기사 갑옷 개별 모델 검사

       const knight = AV2.build(
           {
               g:"m",
               skin:"#F0C5A0",
               hair:"#493126",
               shirt:"#537EDC",
               pants:"#303D52"
           },
           {
               outfit:"out_knight"
           },
           {}
       );

       const report = AV2.inspectFix1(knight);

       console.log(report);

       console.table(
           report.largestMeshes
       );


   5. 실제 게임의 face / extras 포함 테스트

       // gameHooks 변수에는 게임에서 AV2.build 호출 시
       // 실제 전달하는 hooks 객체를 지정해야 합니다.

       console.table(
           AV2.testFix1(gameHooks).items
       );

       console.table(
           AV2.testFix1AllOutfits(gameHooks)
       );


   6. 최적화 전후 비교

       AV2.FIX1.optimize = false;

       const high = AV2.build(
           {g:"m"},
           {outfit:"out_knight"},
           {}
       );

       console.log(
           "최적화 OFF:",
           AV2.triangles(high)
       );

       AV2.FIX1.optimize = true;

       const low = AV2.build(
           {g:"m"},
           {outfit:"out_knight"},
           {}
       );

       console.log(
           "최적화 ON:",
           AV2.triangles(low)
       );

       AV2.remove(high);
       AV2.remove(low);


   7. 실제 게임에서 망토 평판이 여전히 존재하는 경우

       기존 코드에서 AV2.build 반환 이후 별도로
       망토 / 의상 / 인형탈 메시를 추가하는 부분이 있는지 확인.

       FIX1의 hooks.extras 호환 처리는 AV2.build 내부의
       extras 호출에만 적용됩니다.

       AV2.build 외부에서 추가한 메시까지 임의로 삭제하지는
       않습니다. 그 경우 게임의 기존 의상 렌더링 분기에서
       해당 메시 생성 코드를 비활성화해야 합니다.


   8. 여자 기본 머리가 여전히 남자 머리인 경우

       게임에서 AV2.build로 전달하는 실제 값을 확인.

       올바른 호출:

           AV2.build(
               {g:"f"},
               {},
               hooks
           );

       또는:

           AV2.build(
               {g:"f"},
               {hair:"hair_default_female"},
               hooks
           );

       게임에서 기본 장착값을 미리 hair_basic으로 채워 전달하면
       FIX1은 사용자가 해당 숏헤어를 직접 선택했다고 판단합니다.

       이 경우 여자 기본값을 결정하는 게임 측 코드에서
       hair_basic을 강제로 넣지 않도록 해야 합니다.


   ========================================================================
   성능 보고서 항목 설명
   ========================================================================

   before
       FIX1 모델 생성 이후, 경량화 적용 전 실제 보이는 삼각형 수.

   after
       경량화까지 적용한 실제 보이는 삼각형 수.

   hiddenRemoved
       의상에 완전히 가려져 제거한 피부 삼각형 수.
       이미 invisible 상태였던 메시도 포함하므로
       visibleTriangles 감소량과 반드시 동일하지는 않습니다.

   target
       기본 4,000tri / 일반 의상 및 기타 헤어 6,000tri.

   tier
       0 = 추가 경량화 불필요
       1 = 기본 경량화
       2 = 추가 경량화
       3 = 강한 경량화

   externalExtras
       게임 hooks.extras에서 생성한 메시의 삼각형 수.

   OVER BUDGET
       실제 삼각형 수가 제한을 초과한 상태.
       수치를 강제로 4,000 또는 6,000으로 표시하지 않습니다.

   ========================================================================
   이번 패치의 검증 범위 및 남은 사항
   ========================================================================

   - 기존 Part 1의 실제 소스와 Part 2~4의 헬퍼 구조를 기준으로 작성.
   - Three.js r128에서 제공되는 API만 사용하도록 구성.
   - Texture.userData / CapsuleGeometry 사용하지 않음.
   - 게임 관절 및 애니메이션 반환 구조 유지.
   - 공유 지오메트리를 직접 변경하거나 개별적으로 dispose하지 않음.
   - 새로운 매 프레임 처리 코드 없음.

   - 실제 게임에서의 실행 검사 및 렌더링 검사는 아직 수행하지 않음.
   - 기본 4,000tri / 의상 6,000tri 이하를 목표로 단계적 최적화를
     구현했으나, 실제 모든 모델에서 달성했다고 검증된 것은 아님.
   - 얼굴 hook의 독립적인 고폴리 메시나 외부 액세서리는
     추가 경량화가 필요할 수 있음.
   - 여성 기본 머리는 상점 판매용 헤어 16종과 별도 기본값.
   - 망토 / 갑옷 / 긴 도포는 고정 곡면 방식이므로 극단적인 앉기
     포즈에서 팔다리와 간섭할 가능성은 남아 있음.
   - 김밥 후드는 얼굴을 보호하면서 일부 큰 헤어 가닥을 숨김.
   - FIX1 적용 이전에 생성된 캐릭터에는 자동 반영되지 않으므로
     기존 캐릭터와 상점 썸네일 모델을 새로 build해야 합니다.

   ========================================================================
   AV2 CHARACTER ENGINE — PART FIX1 COMPLETE
   ======================================================================== */