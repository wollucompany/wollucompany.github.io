/* ========================================================================
   월루 컴퍼니 — AV2 CHARACTER ENGINE
   PART 3 / 4 — OUTFIT SYSTEM A

   Three.js r128 · 전역 THREE
   PART 1, PART 2 바로 아래에 이어 붙여 사용합니다.

   [의상 목록]
   01. out_tee       기본 티셔츠
   02. out_hoodie    후드티
   03. out_shirt     셔츠와 넥타이
   04. out_cardigan  니트 가디건
   05. out_suit      정장
   06. out_lux       명품 맞춤 정장
   07. out_hawaii    하와이안 셔츠
   08. out_school    교복
   09. out_police    경찰 제복
   10. out_fire      소방관 방화복
   11. out_ninja     닌자 복장
   12. out_tux       턱시도
   13. out_hero      히어로 슈트
   14. out_astro     우주복
   15. out_rudolph   루돌프 옷
   16. out_elf       산타 요정 옷
   17. out_snowman   눈사람 옷
   18. out_frank     프랑켄슈타인 옷

   [호환성]
   - Three.js r128 API 기준
   - CapsuleGeometry 사용 안 함
   - Texture.userData 접근 안 함
   - 외부 이미지 / 모델 / 라이브러리 사용 안 함
   - CanvasTexture 및 절차적 BufferGeometry 사용
   - 기존 AV2.build 반환 객체 및 관절 구조 유지
   - face / extras hooks 유지
   - 매 프레임 실행되는 코드 없음

   [모델링 방식]
   - 옷의 몸통 표면을 따라가는 입체적인 깃 / 라펠 / 주머니
   - 몸통 곡면에 맞춰 투영하는 커스텀 패널
   - 곡면 망토 / 안감 / 테두리
   - 관절별 상완 / 전완 / 허벅지 / 정강이 의상
   - 니트 / 꽃 / 천 / 가죽 / 반사띠 텍스처
   - 세트 의상별 하의 및 신발 제어
   - 완전히 가려지는 피부 메시의 선택적 비활성화

   주의:
   파트 1에서 수정한 Texture.userData 문제는 수정 상태를 유지하세요.
   본 파트는 Texture.userData를 새로 사용하지 않습니다.

   실제 브라우저 및 게임 렌더러에서 실행한 결과는 아직 없으며,
   삼각형 수와 착용 간섭은 마지막 테스트 함수로 확인할 수 있습니다.
   ======================================================================== */

(function () {
    "use strict";

    const T = window.THREE;
    const AV2 = window.AV2;

    if (
        !T ||
        !AV2 ||
        typeof AV2.build !== "function" ||
        typeof AV2.createContext !== "function"
    ) {
        throw new Error(
            "AV2 Outfit A: Part 1 and Part 2 must be loaded first."
        );
    }

    const PI = Math.PI;
    const TAU = PI * 2;

    const WHITE = "#F5F1E9";
    const BLACK = "#25262B";
    const GOLD = "#D8B45D";

    const SIDES = ["L", "R"];

    /* ====================================================================
       01. BASIC UTILITIES
       ==================================================================== */

    function clamp(v, lo, hi) {
        return Math.max(lo, Math.min(hi, v));
    }

    function lerp(a, b, t) {
        return a + (b - a) * t;
    }

    function sign(side) {
        return side === "L" ? -1 : 1;
    }

    function dark(ctx, color, amount = 0.15) {
        return ctx.shade(color, -amount);
    }

    function light(ctx, color, amount = 0.15) {
        return ctx.shade(color, amount);
    }

    function layer(ctx, joint) {
        return ctx.wear("outfit", joint);
    }

    function eachArm(ctx, fn) {
        SIDES.forEach(side => {
            fn(
                layer(ctx, "arm" + side),
                layer(ctx, "fore" + side),
                layer(ctx, "hand" + side),
                sign(side),
                side
            );
        });
    }

    function eachLeg(ctx, fn) {
        SIDES.forEach(side => {
            fn(
                layer(ctx, "leg" + side),
                layer(ctx, "shin" + side),
                layer(ctx, "foot" + side),
                sign(side),
                side
            );
        });
    }

    /*
     * Part 1의 기본 피부 메시는 해당 관절의 직접 자식으로 생성됨.
     * 의상은 wear_outfit_* Group 내부에 생성됨.
     *
     * 의상으로 완전히 덮이는 피부만 비활성화.
     * 지오메트리나 재질은 dispose하지 않음.
     */

    function directSkinMeshes(joint) {
        return joint.children.filter(
            child => child.isMesh === true
        );
    }

    function hideSkin(P, names) {
        names.forEach(name => {
            if (!P[name]) {
                return;
            }

            directSkinMeshes(P[name]).forEach(mesh => {
                mesh.visible = false;
            });
        });
    }

    function hideTorsoCore(P) {
        const meshes = directSkinMeshes(P.chest);

        // 첫 번째는 몸통 피부, 두 번째는 목.
        // 목은 반드시 남겨 둡니다.

        if (meshes.length >= 2) {
            meshes[0].visible = false;
        }
    }

    /* ====================================================================
       02. DETERMINISTIC FABRIC TEXTURES
       ==================================================================== */

    function rng(seed) {
        let state = seed >>> 0;

        return function () {
            state = (
                Math.imul(state, 1664525) +
                1013904223
            ) >>> 0;

            return state / 4294967296;
        };
    }

    function fabric(
        ctx,
        color,
        type = "cotton",
        options = {}
    ) {
        const key = "av2-outfit-fabric:" +
            JSON.stringify([
                color,
                type,
                options
            ]);

        return ctx.tex(
            key,
            (g, w, h) => {
                const rand = rng(2751);

                g.fillStyle = color;
                g.fillRect(0, 0, w, h);

                if (type === "cotton") {
                    ctx.grain(
                        g, w, h,
                        0.055,
                        23
                    );

                    // 미세한 수직 섬유.

                    for (let x = 0; x < w; x += 5) {
                        g.fillStyle = "rgba(0,0,0,0.025)";
                        g.fillRect(x, 0, 1, h);
                    }
                }

                if (type === "knit") {
                    ctx.grain(
                        g, w, h,
                        0.075,
                        81
                    );

                    for (let x = 0; x < w; x += 8) {
                        for (let y = -8; y < h + 8; y += 10) {
                            g.lineWidth = 1.4;

                            g.strokeStyle =
                                "rgba(255,255,255,0.20)";

                            g.beginPath();

                            g.moveTo(x + 1, y);
                            g.quadraticCurveTo(
                                x + 1,
                                y + 5,
                                x + 4,
                                y + 8
                            );

                            g.quadraticCurveTo(
                                x + 7,
                                y + 5,
                                x + 7,
                                y
                            );

                            g.stroke();

                            g.strokeStyle =
                                "rgba(0,0,0,0.13)";

                            g.beginPath();

                            g.moveTo(x + 4, y + 2);
                            g.lineTo(x + 4, y + 7);

                            g.stroke();
                        }
                    }
                }

                if (type === "wool") {
                    ctx.grain(
                        g, w, h,
                        0.09,
                        92
                    );

                    for (let i = 0; i < 500; i++) {
                        const x = rand() * w;
                        const y = rand() * h;

                        g.strokeStyle =
                            i % 2
                                ? "rgba(255,255,255,0.08)"
                                : "rgba(0,0,0,0.055)";

                        g.lineWidth = 1;

                        g.beginPath();
                        g.moveTo(x, y);

                        g.quadraticCurveTo(
                            x + 2,
                            y - 3,
                            x + 4,
                            y + 1
                        );

                        g.stroke();
                    }
                }

                if (type === "fur") {
                    ctx.grain(
                        g, w, h,
                        0.12,
                        73
                    );

                    for (let i = 0; i < 650; i++) {
                        const x = rand() * w;
                        const y = rand() * h;

                        g.strokeStyle =
                            i % 2
                                ? "rgba(255,255,255,0.12)"
                                : "rgba(0,0,0,0.065)";

                        g.lineWidth = 0.8;

                        g.beginPath();
                        g.moveTo(x, y);

                        g.quadraticCurveTo(
                            x + 1,
                            y + 2,
                            x - 1,
                            y + 5
                        );

                        g.stroke();
                    }
                }

                if (type === "pinstripe") {
                    ctx.grain(
                        g, w, h,
                        0.045,
                        12
                    );

                    for (let x = 0; x < w; x += 14) {
                        g.fillStyle =
                            "rgba(255,255,255,0.085)";

                        g.fillRect(x, 0, 1, h);
                    }
                }

                if (type === "leather") {
                    ctx.grain(
                        g, w, h,
                        0.065,
                        92
                    );

                    for (let i = 0; i < 120; i++) {
                        g.fillStyle =
                            "rgba(0,0,0,0.04)";

                        g.beginPath();

                        g.ellipse(
                            rand() * w,
                            rand() * h,
                            1 + rand() * 2,
                            0.5 + rand(),
                            rand() * PI,
                            0,
                            TAU
                        );

                        g.fill();
                    }
                }

                if (type === "padded") {
                    const step = options.step || 25;

                    for (let y = 0; y < h; y += step) {
                        const gradient =
                            g.createLinearGradient(
                                0, y,
                                0, y + step
                            );

                        gradient.addColorStop(
                            0,
                            "rgba(0,0,0,0.12)"
                        );

                        gradient.addColorStop(
                            0.18,
                            "rgba(255,255,255,0.10)"
                        );

                        gradient.addColorStop(
                            0.65,
                            "rgba(255,255,255,0.025)"
                        );

                        gradient.addColorStop(
                            1,
                            "rgba(0,0,0,0.11)"
                        );

                        g.fillStyle = gradient;

                        g.fillRect(
                            0, y,
                            w, step
                        );

                        g.fillStyle =
                            "rgba(0,0,0,0.085)";

                        g.fillRect(
                            0, y + step - 1,
                            w, 1
                        );
                    }
                }

                if (type === "track") {
                    ctx.grain(
                        g, w, h,
                        0.035,
                        5
                    );
                }

                if (type === "worn") {
                    ctx.grain(
                        g, w, h,
                        0.12,
                        62
                    );

                    for (let i = 0; i < 12; i++) {
                        const x = rand() * w;
                        const y = rand() * h;

                        const grad =
                            g.createRadialGradient(
                                x, y, 0,
                                x, y, 15
                            );

                        grad.addColorStop(
                            0,
                            "rgba(65,50,35,0.18)"
                        );

                        grad.addColorStop(
                            1,
                            "rgba(65,50,35,0)"
                        );

                        g.fillStyle = grad;

                        g.fillRect(
                            x - 15,
                            y - 15,
                            30, 30
                        );
                    }
                }
            },
            128,
            128
        );
    }

    /* ====================================================================
       03. SPECIAL PATTERN — HAWAIIAN FLOWERS
       ==================================================================== */

    function hawaiianTexture(ctx) {
        return ctx.tex(
            "av2-hawaii-flower-v3",
            (g, w, h) => {
                g.fillStyle = "#158D86";
                g.fillRect(0, 0, w, h);

                function leaf(x, y, size, angle) {
                    g.save();

                    g.translate(x, y);
                    g.rotate(angle);

                    g.fillStyle = "#75C6A2";

                    g.beginPath();

                    g.moveTo(0, 0);

                    g.bezierCurveTo(
                        -size * 0.44,
                        -size * 0.32,
                        -size * 0.34,
                        -size * 0.85,
                        0,
                        -size
                    );

                    g.bezierCurveTo(
                        size * 0.34,
                        -size * 0.85,
                        size * 0.44,
                        -size * 0.32,
                        0,
                        0
                    );

                    g.fill();

                    g.strokeStyle = "#4DAD90";
                    g.lineWidth = 0.9;

                    g.beginPath();
                    g.moveTo(0, -size * 0.1);
                    g.lineTo(0, -size * 0.9);
                    g.stroke();

                    g.restore();
                }

                function flower(x, y, r, color, angle) {
                    g.save();

                    g.translate(x, y);
                    g.rotate(angle);

                    for (let i = 0; i < 5; i++) {
                        g.save();

                        g.rotate(i * TAU / 5);

                        g.fillStyle = color;

                        g.beginPath();

                        g.ellipse(
                            0,
                            -r * 0.62,
                            r * 0.43,
                            r * 0.66,
                            0,
                            0,
                            TAU
                        );

                        g.fill();

                        g.restore();
                    }

                    g.fillStyle = "#F3C35B";

                    g.beginPath();

                    g.arc(
                        0, 0,
                        r * 0.30,
                        0, TAU
                    );

                    g.fill();

                    g.strokeStyle = "#E7A948";
                    g.lineWidth = 1.2;

                    g.beginPath();
                    g.moveTo(0, 0);
                    g.lineTo(r * 0.90, -r * 0.65);
                    g.stroke();

                    g.restore();
                }

                // 반복 경계의 패턴 연결을 위한 외곽 꽃 포함.

                for (let row = -1; row <= 5; row++) {
                    for (let col = -1; col <= 5; col++) {
                        const x =
                            col * 64 +
                            (row % 2 ? 32 : 0);

                        const y = row * 64;

                        leaf(
                            x + 18,
                            y + 25,
                            22,
                            -0.65
                        );

                        leaf(
                            x + 35,
                            y + 17,
                            20,
                            0.85
                        );

                        flower(
                            x + 10,
                            y + 11,
                            12,
                            "#F6C75A",
                            0.35
                        );

                        flower(
                            x + 42,
                            y + 40,
                            14,
                            "#F3E7CC",
                            0.20
                        );

                        flower(
                            x + 15,
                            y + 51,
                            8,
                            "#EB8A76",
                            0.60
                        );
                    }
                }

                ctx.grain(
                    g, w, h,
                    0.04,
                    85
                );
            },
            256,
            256
        );
    }

    /* ====================================================================
       04. CLOTHING BODY GEOMETRY

       profile:
       [y, radiusX, radiusZ, centerZ, centerX]

       모든 좌표는 chest 기준.
       ==================================================================== */

    function defaultRows(ctx, options = {}) {
        const female = ctx.female;

        const width =
            ctx.dimensions.torsoWidth;

        const waist =
            ctx.dimensions.waistWidth;

        const expand =
            options.expand == null
                ? 0.014
                : options.expand;

        const bottom =
            options.bottom == null
                ? -0.065
                : options.bottom;

        const top =
            options.top == null
                ? 0.615
                : options.top;

        const h = top - bottom;

        const depth =
            options.depth || 1;

        const flare =
            options.flare || 0;

        return [
            [
                bottom,
                waist + 0.012 + flare,
                0.166 + flare * 0.30
            ],
            [
                bottom + h * 0.10,
                waist + 0.025 + flare * 0.70,
                0.178
            ],
            [
                bottom + h * 0.33,
                waist + (female ? 0 : 0.008),
                0.173
            ],
            [
                bottom + h * 0.60,
                width - 0.015,
                female ? 0.202 : 0.193
            ],
            [
                bottom + h * 0.80,
                width,
                0.190
            ],
            [
                bottom + h * 0.92,
                width - 0.047,
                0.165
            ],
            [
                top,
                0.140,
                0.122
            ]
        ].map(row => [
            row[0],
            row[1] + expand,
            row[2] * depth + expand * 0.55,
            0,
            0
        ]);
    }

    function profileAt(rows, y) {
        if (y <= rows[0][0]) {
            return rows[0].slice();
        }

        const last = rows[rows.length - 1];

        if (y >= last[0]) {
            return last.slice();
        }

        for (let i = 0; i < rows.length - 1; i++) {
            const a = rows[i];
            const b = rows[i + 1];

            if (y >= a[0] && y <= b[0]) {
                const t =
                    (y - a[0]) /
                    Math.max(0.00001, b[0] - a[0]);

                return [
                    y,
                    lerp(a[1], b[1], t),
                    lerp(a[2], b[2], t),
                    lerp(a[3] || 0, b[3] || 0, t),
                    lerp(a[4] || 0, b[4] || 0, t)
                ];
            }
        }

        return last.slice();
    }

    function frontZ(rows, x, y) {
        const row = profileAt(rows, y);

        const rx = row[1];
        const rz = row[2];

        const cx = row[4] || 0;
        const cz = row[3] || 0;

        const nx = clamp(
            (x - cx) / Math.max(0.001, rx),
            -0.985,
            0.985
        );

        return cz +
            rz * Math.sqrt(
                Math.max(0.001, 1 - nx * nx)
            );
    }

    function cloth(P, ctx, color, options = {}) {
        const parent =
            options.parent ||
            layer(ctx, "chest");

        const rows =
            options.rows ||
            defaultRows(ctx, options);

        let map = options.map || null;

        if (!map && options.fabric) {
            map = fabric(
                ctx,
                color,
                options.fabric,
                options.fabricOptions || {}
            );
        }

        const matOptions = {
            ...(options.material || {})
        };

        if (map) {
            matOptions.map = map;
        }

        const mesh = ctx.loft(
            parent,
            map ? "#FFFFFF" : color,
            rows,
            0, 0, 0,
            options.segments || 14,
            matOptions,
            options.pleats || 0
        );

        mesh.name =
            options.name ||
            "outfit_torso";

        return {
            parent,
            mesh,
            rows,
            color,
            ctx,

            z: function (x, y, offset = 0) {
                return frontZ(rows, x, y) + offset;
            }
        };
    }

    /* ====================================================================
       05. CURVED FABRIC PANELS

       평면 Shape를 그대로 붙이지 않고 몸통 단면에 맞춰 휘어지게 함.

       사용:
       patchOn(C, color, [[x,y], ...], lift)

       라펠 / 조끼 / 가슴 패널 / 주머니 / 벨트 장식 등.
       ==================================================================== */

    function patchOn(
        C,
        color,
        points,
        lift = 0.012,
        options = {},
        subdivision = 1
    ) {
        const ctx = C.ctx;

        const geometryKey =
            "av2-curved-clothing-panel:" +
            JSON.stringify([
                C.rows,
                points,
                lift,
                subdivision
            ]);

        const geometry = ctx.geo(
            geometryKey,
            () => {
                const polygon = points.map(
                    p => new T.Vector2(
                        p[0],
                        p[1]
                    )
                );

                const triangles =
                    T.ShapeUtils.triangulateShape(
                        polygon,
                        []
                    );

                const positions = [];
                const normals = [];
                const uvs = [];

                let minX = Infinity;
                let minY = Infinity;

                let maxX = -Infinity;
                let maxY = -Infinity;

                points.forEach(p => {
                    minX = Math.min(minX, p[0]);
                    minY = Math.min(minY, p[1]);

                    maxX = Math.max(maxX, p[0]);
                    maxY = Math.max(maxY, p[1]);
                });

                function write(p) {
                    const x = p[0];
                    const y = p[1];

                    const z = frontZ(
                        C.rows,
                        x,
                        y
                    ) + lift;

                    positions.push(x, y, z);

                    const e = 0.001;

                    const dx =
                        (
                            frontZ(C.rows, x + e, y) -
                            frontZ(C.rows, x - e, y)
                        ) / (e * 2);

                    const dy =
                        (
                            frontZ(C.rows, x, y + e) -
                            frontZ(C.rows, x, y - e)
                        ) / (e * 2);

                    const n = new T.Vector3(
                        -dx,
                        -dy,
                        1
                    ).normalize();

                    normals.push(
                        n.x,
                        n.y,
                        n.z
                    );

                    uvs.push(
                        (x - minX) /
                            Math.max(
                                0.00001,
                                maxX - minX
                            ),

                        (y - minY) /
                            Math.max(
                                0.00001,
                                maxY - minY
                            )
                    );
                }

                function midpoint(a, b) {
                    return [
                        (a[0] + b[0]) * 0.5,
                        (a[1] + b[1]) * 0.5
                    ];
                }

                function emit(a, b, c, level) {
                    if (level > 0) {
                        const ab = midpoint(a, b);
                        const bc = midpoint(b, c);
                        const ca = midpoint(c, a);

                        emit(a, ab, ca, level - 1);
                        emit(ab, b, bc, level - 1);
                        emit(ca, bc, c, level - 1);
                        emit(ab, bc, ca, level - 1);

                        return;
                    }

                    const area =
                        (b[0] - a[0]) *
                        (c[1] - a[1]) -
                        (b[1] - a[1]) *
                        (c[0] - a[0]);

                    write(a);

                    if (area >= 0) {
                        write(b);
                        write(c);
                    } else {
                        write(c);
                        write(b);
                    }
                }

                triangles.forEach(tri => {
                    emit(
                        points[tri[0]],
                        points[tri[1]],
                        points[tri[2]],
                        subdivision
                    );
                });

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
                    "normal",
                    new T.Float32BufferAttribute(
                        normals,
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

                result.computeBoundingSphere();

                return result;
            }
        );

        return ctx.mesh(
            C.parent,
            geometry,
            color,
            0, 0, 0,
            options
        );
    }

    function rectOn(
        C,
        color,
        x, y,
        w, h,
        lift = 0.012,
        options = {}
    ) {
        return patchOn(
            C,
            color,
            [
                [x - w / 2, y - h / 2],
                [x + w / 2, y - h / 2],
                [x + w / 2, y + h / 2],
                [x - w / 2, y + h / 2]
            ],
            lift,
            options,
            1
        );
    }

    function seamOn(
        C,
        color,
        points,
        radius = 0.004,
        lift = 0.018
    ) {
        const sampled = [];

        for (let i = 0; i < points.length - 1; i++) {
            const a = points[i];
            const b = points[i + 1];

            const steps = Math.max(
                1,
                Math.ceil(
                    Math.hypot(
                        b[0] - a[0],
                        b[1] - a[1]
                    ) / 0.06
                )
            );

            for (let j = 0; j < steps; j++) {
                const t = j / steps;

                const x = lerp(a[0], b[0], t);
                const y = lerp(a[1], b[1], t);

                sampled.push([
                    x,
                    y,
                    C.z(x, y, lift)
                ]);
            }
        }

        const p = points[points.length - 1];

        sampled.push([
            p[0],
            p[1],
            C.z(p[0], p[1], lift)
        ]);

        return C.ctx.tube(
            C.parent,
            color,
            sampled,
            radius,
            Math.min(
                14,
                Math.max(
                    4,
                    sampled.length + 1
                )
            ),
            4
        );
    }

    function buttonOn(
        C,
        color,
        x, y,
        radius = 0.017,
        shiny = false,
        lift = 0.025
    ) {
        return C.ctx.button(
            C.parent,
            color,
            x,
            y,
            C.z(x, y, lift),
            radius,
            0.012,
            shiny
        );
    }

    function boxOn(
        C,
        color,
        x, y,
        w, h, d,
        options = {},
        lift = 0.012
    ) {
        return C.ctx.box(
            C.parent,
            color,
            x,
            y,
            C.z(x, y, lift + d / 2),
            w, h, d,
            options
        );
    }

    /* ====================================================================
       06. COMMON COLLAR / LAPEL / TIE / POCKET
       ==================================================================== */

    function crewNeck(C, color, radius = 0.137) {
        const ctx = C.ctx;

        const last =
            C.rows[C.rows.length - 1];

        const collar = ctx.torus(
            C.parent,
            color,
            0,
            last[0] - 0.006,
            0,
            radius,
            0.013,
            5,
            16
        );

        collar.rotation.x = -PI / 2;
        collar.scale.y = 0.88;

        return collar;
    }

    function collarOn(
        C,
        color,
        options = {}
    ) {
        const gap =
            options.gap == null
                ? 0.025
                : options.gap;

        const top =
            options.top == null
                ? 0.600
                : options.top;

        const wide =
            options.wide || 1;

        [-1, 1].forEach(s => {
            patchOn(
                C,
                color,
                [
                    [s * gap, top - 0.015],
                    [s * 0.125, top],
                    [s * 0.190 * wide, top - 0.097],
                    [s * 0.100 * wide, top - 0.145],
                    [s * 0.035, top - 0.070]
                ],
                0.027,
                options.material || {},
                1
            );

            seamOn(
                C,
                options.edge ||
                    dark(C.ctx, color, 0.12),
                [
                    [s * 0.125, top - 0.002],
                    [s * 0.190 * wide, top - 0.097],
                    [s * 0.100 * wide, top - 0.145]
                ],
                0.0035,
                0.031
            );
        });
    }

    function tieOn(
        C,
        color,
        options = {}
    ) {
        const top =
            options.top == null
                ? 0.520
                : options.top;

        const bottom =
            options.bottom == null
                ? 0.135
                : options.bottom;

        const w =
            options.width || 0.045;

        patchOn(
            C,
            color,
            [
                [-w * 0.38, top - 0.043],
                [ w * 0.38, top - 0.043],
                [ w * 0.68, bottom + 0.045],
                [0, bottom],
                [-w * 0.68, bottom + 0.045]
            ],
            options.lift || 0.040,
            {
                shine: 32
            },
            2
        );

        patchOn(
            C,
            light(C.ctx, color, 0.07),
            [
                [-w * 0.65, top],
                [ w * 0.65, top],
                [ w * 0.38, top - 0.058],
                [-w * 0.38, top - 0.058]
            ],
            (options.lift || 0.040) + 0.009,
            {
                shine: 45
            },
            1
        );

        if (options.stripe) {
            for (let i = 0; i < 3; i++) {
                const y =
                    top - 0.105 -
                    i * (top - bottom) * 0.19;

                if (y < bottom + 0.055) {
                    continue;
                }

                patchOn(
                    C,
                    options.stripe,
                    [
                        [-w * 0.35, y - 0.013],
                        [ w * 0.43, y + 0.013],
                        [ w * 0.43, y + 0.021],
                        [-w * 0.35, y - 0.005]
                    ],
                    (options.lift || 0.040) + 0.004,
                    {},
                    0
                );
            }
        }
    }

    function bowOn(
        C,
        color,
        x = 0,
        y = 0.515,
        size = 1
    ) {
        const ctx = C.ctx;

        [-1, 1].forEach(s => {
            patchOn(
                C,
                color,
                [
                    [x, y],
                    [
                        x + s * 0.082 * size,
                        y + 0.044 * size
                    ],
                    [
                        x + s * 0.076 * size,
                        y - 0.039 * size
                    ],
                    [
                        x + s * 0.018 * size,
                        y - 0.015 * size
                    ]
                ],
                0.044,
                {
                    shine: 30
                },
                1
            );
        });

        ctx.ell(
            C.parent,
            light(ctx, color, 0.08),
            x,
            y,
            C.z(x, y, 0.055),
            0.025 * size,
            0.026 * size,
            0.015,
            8,
            5
        );
    }

    function pocketOn(
        C,
        color,
        x, y,
        w = 0.125,
        h = 0.115,
        flap = false,
        options = {}
    ) {
        const points = [
            [x - w * 0.5, y + h * 0.5],
            [x + w * 0.5, y + h * 0.5],
            [x + w * 0.47, y - h * 0.37],
            [x, y - h * 0.5],
            [x - w * 0.47, y - h * 0.37]
        ];

        patchOn(
            C,
            color,
            points,
            options.lift || 0.018,
            options.material || {},
            1
        );

        seamOn(
            C,
            options.edge ||
                dark(C.ctx, color, 0.17),
            [
                points[0],
                points[4],
                points[3],
                points[2],
                points[1]
            ],
            0.0035,
            (options.lift || 0.018) + 0.005
        );

        if (flap) {
            rectOn(
                C,
                light(C.ctx, color, 0.07),
                x,
                y + h * 0.43,
                w * 1.07,
                h * 0.30,
                (options.lift || 0.018) + 0.014
            );

            buttonOn(
                C,
                options.buttonColor ||
                    dark(C.ctx, color, 0.23),
                x,
                y + h * 0.32,
                0.011,
                false,
                (options.lift || 0.018) + 0.025
            );
        }
    }

    function weltPocket(
        C,
        color,
        x, y,
        width = 0.120
    ) {
        rectOn(
            C,
            dark(C.ctx, color, 0.20),
            x,
            y,
            width,
            0.025,
            0.020
        );

        rectOn(
            C,
            light(C.ctx, color, 0.05),
            x,
            y - 0.010,
            width * 1.04,
            0.014,
            0.026
        );
    }

    function hemBand(
        C,
        color,
        y,
        height = 0.040,
        expand = 0.008,
        options = {}
    ) {
        const p = profileAt(
            C.rows,
            y
        );

        return C.ctx.band(
            C.parent,
            color,
            p[4] || 0,
            y,
            p[3] || 0,
            p[1] + expand,
            p[2] + expand,
            height,
            14,
            options
        );
    }

    function zipperOn(
        C,
        color,
        top = 0.540,
        bottom = -0.015
    ) {
        rectOn(
            C,
            dark(C.ctx, C.color, 0.20),
            0,
            (top + bottom) * 0.5,
            0.025,
            top - bottom,
            0.017
        );

        seamOn(
            C,
            color,
            [
                [0, bottom],
                [0, (top + bottom) * 0.5],
                [0, top]
            ],
            0.0045,
            0.027
        );

        // 지퍼 손잡이.

        boxOn(
            C,
            color,
            0,
            top - 0.025,
            0.026,
            0.041,
            0.013,
            {
                shine: 70
            },
            0.035
        );

        boxOn(
            C,
            dark(C.ctx, C.color, 0.30),
            0,
            top - 0.023,
            0.009,
            0.016,
            0.003,
            {},
            0.050
        );
    }

    /* ====================================================================
       07. SLEEVES / CUFFS / GLOVES
       ==================================================================== */

    function sleeves(
        P,
        ctx,
        color,
        options = {}
    ) {
        const length =
            options.length || "long";

        const radius =
            options.radius ||
            (
                ctx.female
                    ? 0.126
                    : 0.139
            );

        const cuff =
            options.cuff ||
            dark(ctx, color, 0.12);

        let map = options.map || null;

        if (!map && options.fabric) {
            map = fabric(
                ctx,
                color,
                options.fabric
            );
        }

        eachArm(
            ctx,
            (arm, fore, hand, s) => {
                ctx.sleeve(
                    arm,
                    fore,
                    map ? "#FFFFFF" : color,
                    length,
                    radius,
                    cuff,
                    map
                        ? {
                            map,
                            ...(options.material || {})
                        }
                        : options.material || {}
                );

                if (
                    options.buttons &&
                    length === "long"
                ) {
                    [0, 1].forEach(i => {
                        ctx.button(
                            fore,
                            options.buttonColor ||
                                dark(ctx, color, 0.25),
                            s * 0.035,
                            -0.175 - i * 0.025,
                            radius * 0.72,
                            0.009,
                            0.006,
                            options.goldButtons === true
                        );
                    });
                }
            }
        );

        if (
            options.hideUpper !== false &&
            length === "long" &&
            radius >= 0.125
        ) {
            hideSkin(
                P,
                ["armL", "armR"]
            );
        }
    }

    function cuffBand(
        ctx,
        parent,
        color,
        y,
        rx,
        rz,
        h = 0.038,
        options = {}
    ) {
        return ctx.band(
            parent,
            color,
            0, y, 0,
            rx,
            rz,
            h,
            10,
            options
        );
    }

    function shoulderStrap(
        ctx,
        arm,
        color,
        buttonColor = GOLD
    ) {
        ctx.loft(
            arm,
            color,
            [
                [0.003, 0.108, 0.070],
                [0.030, 0.114, 0.069],
                [0.048, 0.085, 0.053]
            ],
            0, 0, 0,
            10
        );

        ctx.button(
            arm,
            buttonColor,
            0,
            0.035,
            0.075,
            0.018,
            0.010,
            true
        );
    }

    function glove(
        ctx,
        hand,
        color,
        s,
        options = {}
    ) {
        ctx.ell(
            hand,
            color,
            0,
            -0.073,
            0.006,
            options.rx || 0.090,
            options.ry || 0.108,
            options.rz || 0.077,
            10,
            7,
            options.material || {}
        );

        const thumb = ctx.ell(
            hand,
            color,
            -s * 0.060,
            -0.050,
            0.035,
            0.043,
            0.061,
            0.041,
            8,
            5,
            options.material || {}
        );

        thumb.rotation.z = s * 0.30;

        if (options.knuckles) {
            for (let i = -1; i <= 1; i++) {
                ctx.box(
                    hand,
                    light(ctx, color, 0.15),
                    i * 0.031,
                    -0.095,
                    0.075,
                    0.023,
                    0.029,
                    0.012
                );
            }
        }
    }

    /* ====================================================================
       08. BELT
       ==================================================================== */

    function belt(
        C,
        color = "#28282D",
        options = {}
    ) {
        const ctx = C.ctx;

        const y =
            options.y == null
                ? 0.015
                : options.y;

        const h =
            options.height || 0.058;

        hemBand(
            C,
            color,
            y,
            h,
            0.013,
            options.material || {}
        );

        const buckleColor =
            options.buckleColor || GOLD;

        const w =
            options.buckleWidth || 0.102;

        const z = C.z(0, y, 0.028);

        ctx.roundBox(
            C.parent,
            buckleColor,
            0, y, z,
            w,
            h * 0.90,
            0.027,
            0.007,
            {
                shine: 85,
                specular: "#FFF0BC"
            }
        );

        ctx.box(
            C.parent,
            color,
            0,
            y,
            z + 0.016,
            w * 0.59,
            h * 0.47,
            0.005
        );

        ctx.box(
            C.parent,
            buckleColor,
            0.008,
            y,
            z + 0.020,
            w * 0.43,
            0.010,
            0.007,
            {
                shine: 75
            }
        );

        if (options.loops) {
            [-1, 1].forEach(s => {
                rectOn(
                    C,
                    dark(ctx, color, 0.13),
                    s * 0.160,
                    y,
                    0.026,
                    h * 1.15,
                    0.022
                );
            });
        }
    }

    /* ====================================================================
       09. DYNAMIC CLOTH DRAPE

       곡면 망토 및 코트 자락.

       각 row:
       [y, halfWidth, centerZ, sideCurve, wave]

       centerZ : 중앙의 뒤쪽 깊이
       sideCurve : 옆으로 갈수록 앞으로 휘어지는 정도
       wave : 자락의 주름 크기
       ==================================================================== */

    function drape(
        ctx,
        parent,
        rows,
        color,
        options = {}
    ) {
        const segments =
            options.segments || 12;

        const centerX =
            options.centerX || 0;

        const thickness =
            options.thickness || 0.012;

        const waveCount =
            options.waveCount || 3;

        const key =
            "av2-drape:" +
            JSON.stringify([
                rows,
                segments,
                centerX,
                thickness,
                waveCount
            ]);

        function makeGeometry(inner) {
            return ctx.geo(
                key + ":" + (inner ? "inner" : "outer"),
                () => {
                    const positions = [];
                    const uvs = [];
                    const indices = [];

                    const stride = segments + 1;

                    for (let j = 0; j < rows.length; j++) {
                        const row = rows[j];

                        const y = row[0];
                        const width = row[1];
                        const centerZ = row[2];
                        const curvature = row[3];
                        const wave = row[4] || 0;

                        for (let i = 0; i <= segments; i++) {
                            const u =
                                -1 + 2 * i / segments;

                            const x =
                                centerX + u * width;

                            const z =
                                centerZ +
                                curvature * u * u +
                                Math.cos(
                                    u * PI * waveCount
                                ) * wave +
                                (
                                    inner
                                        ? thickness
                                        : 0
                                );

                            const yy =
                                y +
                                Math.cos(
                                    u * PI * waveCount
                                ) *
                                wave *
                                0.35;

                            positions.push(
                                x, yy, z
                            );

                            uvs.push(
                                i / segments,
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

                            if (inner) {
                                indices.push(
                                    a, d, b,
                                    a, c, d
                                );
                            } else {
                                indices.push(
                                    a, b, d,
                                    a, d, c
                                );
                            }
                        }
                    }

                    const geometry =
                        new T.BufferGeometry();

                    geometry.setAttribute(
                        "position",
                        new T.Float32BufferAttribute(
                            positions,
                            3
                        )
                    );

                    geometry.setAttribute(
                        "uv",
                        new T.Float32BufferAttribute(
                            uvs,
                            2
                        )
                    );

                    geometry.setIndex(indices);

                    geometry.computeVertexNormals();
                    geometry.computeBoundingSphere();

                    return geometry;
                }
            );
        }

        const group = ctx.group(
            parent,
            0, 0, 0,
            options.name || "outfit_drape"
        );

        const outer = ctx.mesh(
            group,
            makeGeometry(false),
            color,
            0, 0, 0,
            {
                side: options.lining
                    ? T.FrontSide
                    : T.DoubleSide,

                ...(options.material || {})
            }
        );

        outer.name = "drape_outer";

        outer.userData.flap = 1;

        if (options.lining) {
            const inner = ctx.mesh(
                group,
                makeGeometry(true),
                options.lining,
                0, 0, 0,
                {
                    side: T.FrontSide
                }
            );

            inner.name = "drape_lining";
            inner.userData.flap = 1;
        }

        // 자락 하단의 굴곡을 그대로 따라가는 테두리.

        const last = rows[rows.length - 1];

        const edgePoints = [];

        for (let i = 0; i <= segments; i++) {
            const u =
                -1 + 2 * i / segments;

            const wave =
                Math.cos(
                    u * PI * waveCount
                ) * (last[4] || 0);

            edgePoints.push([
                centerX + last[1] * u,
                last[0] + wave * 0.35,
                last[2] +
                    last[3] * u * u +
                    wave +
                    thickness * 0.5
            ]);
        }

        const hem = ctx.tube(
            group,
            options.edge ||
                dark(ctx, color, 0.15),
            edgePoints,
            options.edgeRadius || 0.009,
            segments,
            4
        );

        if (hem) {
            hem.userData.flap = 1;
        }

        return group;
    }

    function cape(
        ctx,
        color,
        options = {}
    ) {
        const parent = layer(
            ctx,
            "chest"
        );

        const width =
            options.width || 0.43;

        const length =
            options.length || 0.88;

        const top = 0.520;
        const bottom = top - length;

        return drape(
            ctx,
            parent,
            [
                [
                    top,
                    0.220,
                    -0.135,
                    0.018,
                    0.004
                ],
                [
                    top - length * 0.15,
                    width * 0.83,
                    -0.230,
                    0.058,
                    0.010
                ],
                [
                    top - length * 0.45,
                    width,
                    -0.305,
                    0.085,
                    0.027
                ],
                [
                    top - length * 0.75,
                    width * 1.04,
                    -0.355,
                    0.092,
                    0.034
                ],
                [
                    bottom,
                    width * 1.10,
                    -0.400,
                    0.100,
                    0.046
                ]
            ],
            color,
            {
                lining: options.lining,
                edge: options.edge,
                edgeRadius:
                    options.edgeRadius || 0.010,
                segments: 14,
                name: "hero_cape",
                waveCount: 3
            }
        );
    }

    /* ====================================================================
       10. FULL-SET TROUSERS / LEGGINGS
       ==================================================================== */

    function setLegs(
        P,
        ctx,
        color,
        options = {}
    ) {
        const hip = layer(
            ctx,
            "body"
        );

        const wide =
            options.wide || 0;

        let map = null;

        if (options.fabric) {
            map = fabric(
                ctx,
                color,
                options.fabric
            );
        }

        const matOptions = {
            ...(options.material || {})
        };

        if (map) {
            matOptions.map = map;
        }

        const useColor =
            map ? "#FFFFFF" : color;

        ctx.loft(
            hip,
            useColor,
            [
                [0.470, 0.250 + wide, 0.145 + wide],
                [0.510, 0.285 + wide, 0.165 + wide],
                [0.570, 0.290 + wide, 0.170 + wide],
                [0.628, 0.265 + wide, 0.158 + wide]
            ],
            0, 0, 0,
            12,
            matOptions
        );

        eachLeg(
            ctx,
            (leg, shin, foot, s) => {
                ctx.loft(
                    leg,
                    useColor,
                    [
                        [
                            -0.284,
                            0.105 + wide,
                            0.099 + wide
                        ],
                        [
                            -0.190,
                            0.122 + wide,
                            0.110 + wide
                        ],
                        [
                            -0.065,
                            0.132 + wide,
                            0.120 + wide
                        ],
                        [
                            0.033,
                            0.130 + wide,
                            0.118 + wide
                        ]
                    ],
                    0, 0, 0,
                    10,
                    matOptions
                );

                ctx.loft(
                    shin,
                    useColor,
                    [
                        [
                            -0.242,
                            0.080 + wide,
                            0.079 + wide
                        ],
                        [
                            -0.185,
                            0.090 + wide,
                            0.089 + wide
                        ],
                        [
                            -0.075,
                            0.107 + wide,
                            0.100 + wide
                        ],
                        [
                            0.018,
                            0.106 + wide,
                            0.100 + wide
                        ]
                    ],
                    0, 0, 0,
                    10,
                    matOptions
                );

                if (options.kneePads) {
                    ctx.ell(
                        shin,
                        options.kneePads,
                        0,
                        -0.040,
                        0.105 + wide,
                        0.086 + wide * 0.4,
                        0.065,
                        0.034,
                        10, 5,
                        {
                            shine: 20
                        }
                    );
                }

                if (options.stripe) {
                    cuffBand(
                        ctx,
                        shin,
                        options.stripe,
                        -0.130,
                        0.105 + wide,
                        0.104 + wide,
                        0.040
                    );
                }
            }
        );

        hideSkin(
            P,
            [
                "legL",
                "legR",
                "shinL",
                "shinR",
                "body"
            ]
        );
    }

    /* ====================================================================
       11. FULL-SET BOOTS
       ==================================================================== */

    function setBoots(
        ctx,
        color,
        options = {}
    ) {
        const soleColor =
            options.sole || "#29292E";

        const width =
            options.width || 0.117;

        const length =
            options.length || 0.169;

        const height =
            options.height || 0.102;

        const shaftHeight =
            options.shaftHeight || 0.155;

        const shaftRadius =
            options.shaftRadius || 0.108;

        eachLeg(
            ctx,
            (leg, shin, foot, s) => {
                ctx.loft(
                    foot,
                    soleColor,
                    [
                        [
                            -0.040,
                            width * 0.91,
                            length * 0.94,
                            0.052
                        ],
                        [
                            -0.028,
                            width * 1.07,
                            length * 1.05,
                            0.052
                        ],
                        [
                            0.004,
                            width * 1.04,
                            length * 1.03,
                            0.052
                        ]
                    ],
                    0, 0, 0,
                    10
                );

                ctx.loft(
                    foot,
                    color,
                    [
                        [
                            -0.010,
                            width,
                            length,
                            0.048
                        ],
                        [
                            0.026,
                            width,
                            length * 0.98,
                            0.048
                        ],
                        [
                            height * 0.66,
                            width * 0.85,
                            length * 0.70,
                            0.005
                        ],
                        [
                            height,
                            width * 0.70,
                            width * 0.70,
                            -0.010
                        ]
                    ],
                    0, 0, 0,
                    12,
                    options.material || {}
                );

                if (shaftHeight > 0) {
                    const top =
                        -0.24 + shaftHeight;

                    ctx.loft(
                        shin,
                        color,
                        [
                            [
                                -0.250,
                                shaftRadius * 0.80,
                                shaftRadius * 0.82
                            ],
                            [
                                -0.205,
                                shaftRadius,
                                shaftRadius
                            ],
                            [
                                top - 0.025,
                                shaftRadius * 1.03,
                                shaftRadius
                            ],
                            [
                                top,
                                shaftRadius,
                                shaftRadius * 0.97
                            ]
                        ],
                        0, 0, 0,
                        10,
                        options.material || {}
                    );

                    if (options.trim) {
                        cuffBand(
                            ctx,
                            shin,
                            options.trim,
                            top - 0.012,
                            shaftRadius * 1.08,
                            shaftRadius * 1.06,
                            0.047
                        );
                    }
                }

                if (options.toe) {
                    ctx.ell(
                        foot,
                        options.toe,
                        0,
                        0.031,
                        0.146,
                        width * 0.94,
                        0.040,
                        0.062,
                        10,
                        5,
                        options.material || {}
                    );
                }

                if (options.buckle) {
                    ctx.box(
                        shin,
                        options.buckle,
                        0,
                        -0.157,
                        shaftRadius + 0.012,
                        0.060,
                        0.038,
                        0.020,
                        {
                            shine: 70
                        }
                    );
                }
            }
        );
    }

    /* ====================================================================
       12. STAR / DIAMOND / EMBLEM
       ==================================================================== */

    function starPoints(
        x, y,
        outer,
        inner,
        count = 5
    ) {
        const points = [];

        for (let i = 0; i < count * 2; i++) {
            const a =
                PI / 2 +
                i * PI / count;

            const r =
                i % 2 === 0
                    ? outer
                    : inner;

            points.push([
                x + Math.cos(a) * r,
                y + Math.sin(a) * r
            ]);
        }

        return points;
    }

    function badgeOn(
        C,
        color,
        x, y,
        size = 0.050
    ) {
        patchOn(
            C,
            color,
            [
                [x, y + size],
                [x + size * 0.80, y + size * 0.45],
                [x + size * 0.66, y - size * 0.40],
                [x, y - size],
                [x - size * 0.66, y - size * 0.40],
                [x - size * 0.80, y + size * 0.45]
            ],
            0.025,
            {
                shine: 65
            },
            1
        );

        patchOn(
            C,
            light(C.ctx, color, 0.30),
            starPoints(
                x,
                y,
                size * 0.52,
                size * 0.25,
                5
            ),
            0.033,
            {
                shine: 80
            },
            0
        );
    }

    /* ====================================================================
       13. COMMON FORMAL JACKET

       정장 / 명품 정장 / 교복 / 턱시도 등 공통 기반.
       ==================================================================== */

    function formalJacket(
        P,
        ch,
        ctx,
        options = {}
    ) {
        const jacket =
            options.color || "#303540";

        const shirt =
            options.shirt || WHITE;

        const lapel =
            options.lapel ||
            light(ctx, jacket, 0.05);

        const C = cloth(
            P,
            ctx,
            jacket,
            {
                expand:
                    options.expand == null
                        ? 0.026
                        : options.expand,

                bottom:
                    options.bottom == null
                        ? -0.095
                        : options.bottom,

                flare: 0.014,

                fabric:
                    options.fabric ||
                    "wool"
            }
        );

        hideTorsoCore(P);

        // 열린 재킷 사이로 보이는 안쪽 셔츠.

        patchOn(
            C,
            shirt,
            [
                [-0.110, 0.595],
                [ 0.110, 0.595],
                [ 0.154, 0.475],
                [ 0.095, 0.330],
                [ 0.025, 0.185],
                [-0.025, 0.185],
                [-0.095, 0.330],
                [-0.154, 0.475]
            ],
            0.012,
            {},
            2
        );

        // 셔츠 단작.

        rectOn(
            C,
            dark(ctx, shirt, 0.08),
            0,
            0.405,
            0.017,
            0.295,
            0.018
        );

        collarOn(
            C,
            shirt,
            {
                wide: 0.84,
                top: 0.601,
                edge: dark(ctx, shirt, 0.12)
            }
        );

        if (options.vest) {
            const vest = options.vest;

            [-1, 1].forEach(s => {
                patchOn(
                    C,
                    vest,
                    [
                        [s * 0.135, 0.465],
                        [s * 0.065, 0.420],
                        [0, 0.325],
                        [0, 0.105],
                        [s * 0.075, 0.150],
                        [s * 0.150, 0.240]
                    ],
                    0.022,
                    {},
                    1
                );
            });

            [0.280, 0.235, 0.190].forEach(y => {
                buttonOn(
                    C,
                    options.buttonColor || GOLD,
                    0,
                    y,
                    0.012,
                    true,
                    0.039
                );
            });
        }

        if (options.bow) {
            bowOn(
                C,
                options.tieColor || BLACK
            );
        } else {
            tieOn(
                C,
                options.tieColor || "#526984",
                {
                    bottom:
                        options.vest
                            ? 0.325
                            : 0.208,

                    stripe:
                        options.tieStripe
                }
            );
        }

        // 노치드 라펠.
        // 실제 재킷 형태에 맞춰 바깥쪽으로 접힌 곡면.

        [-1, 1].forEach(s => {
            const points = [
                [s * 0.120, 0.585],
                [s * 0.205, 0.535],
                [s * 0.240, 0.475],
                [s * 0.155, 0.452],
                [s * 0.213, 0.405],
                [s * 0.068, 0.200],
                [s * 0.028, 0.165],
                [s * 0.095, 0.385]
            ];

            patchOn(
                C,
                lapel,
                points,
                0.028,
                options.satin
                    ? {
                        shine: 70,
                        specular: "#77747C"
                    }
                    : {},
                2
            );

            seamOn(
                C,
                dark(ctx, lapel, 0.15),
                [
                    points[1],
                    points[2],
                    points[3],
                    points[4],
                    points[5],
                    points[6]
                ],
                0.0038,
                0.034
            );
        });

        // 재킷 중앙 여밈.

        seamOn(
            C,
            dark(ctx, jacket, 0.22),
            [
                [0.026, 0.195],
                [0.020, 0.080],
                [0.018, -0.050]
            ],
            0.004,
            0.017
        );

        const buttonColor =
            options.buttonColor ||
            dark(ctx, jacket, 0.28);

        [0.155, 0.050].forEach(y => {
            buttonOn(
                C,
                buttonColor,
                0.031,
                y,
                0.020,
                options.goldButtons === true
            );
        });

        // 좌우 허리 포켓.

        [-1, 1].forEach(s => {
            weltPocket(
                C,
                jacket,
                s * 0.165,
                0.115,
                0.117
            );
        });

        // 가슴 포켓.

        weltPocket(
            C,
            jacket,
            0.166,
            0.365,
            0.096
        );

        if (options.handkerchief) {
            patchOn(
                C,
                options.handkerchief,
                [
                    [0.122, 0.377],
                    [0.138, 0.425],
                    [0.170, 0.400],
                    [0.190, 0.427],
                    [0.210, 0.377]
                ],
                0.030,
                {},
                1
            );
        }

        sleeves(
            P,
            ctx,
            jacket,
            {
                radius:
                    ctx.female
                        ? 0.132
                        : 0.144,

                length: "long",

                fabric:
                    options.fabric ||
                    "wool",

                buttons: true,

                buttonColor,

                goldButtons:
                    options.goldButtons === true
            }
        );

        // 재킷 소매 아래로 살짝 보이는 흰 셔츠 끝단.

        eachArm(
            ctx,
            (arm, fore) => {
                cuffBand(
                    ctx,
                    fore,
                    shirt,
                    -0.237,
                    0.085,
                    0.082,
                    0.025
                );
            }
        );

        return C;
    }

    /* ====================================================================
       14. OUTFIT 01 — 기본 티셔츠
       ==================================================================== */

    function out_tee(P, ch, ctx) {
        const color = ctx.hex(
            ch.shirt
        );

        const C = cloth(
            P,
            ctx,
            color,
            {
                fabric: "cotton",
                expand: 0.014,
                bottom: -0.065,
                segments: 14
            }
        );

        hideTorsoCore(P);

        crewNeck(
            C,
            dark(ctx, color, 0.12)
        );

        hemBand(
            C,
            dark(ctx, color, 0.035),
            -0.038,
            0.035,
            0.004
        );

        sleeves(
            P,
            ctx,
            color,
            {
                length: "short",
                radius:
                    ctx.female
                        ? 0.125
                        : 0.136,
                cuff:
                    dark(ctx, color, 0.10)
            }
        );

        // 밑단에 잡히는 가벼운 천 주름.

        [-1, 1].forEach(s => {
            seamOn(
                C,
                dark(ctx, color, 0.10),
                [
                    [s * 0.215, 0.026],
                    [s * 0.162, 0.047],
                    [s * 0.108, 0.040]
                ],
                0.0030,
                0.008
            );
        });
    }

    /* ====================================================================
       15. OUTFIT 02 — 후드티
       ==================================================================== */

    function out_hoodie(P, ch, ctx) {
        const color = ctx.hex(
            ch.shirt
        );

        const rib =
            dark(ctx, color, 0.12);

        const C = cloth(
            P,
            ctx,
            color,
            {
                expand: 0.040,
                bottom: -0.075,
                depth: 1.07,
                fabric: "cotton"
            }
        );

        hideTorsoCore(P);

        // 후드티 특유의 두툼한 고무단.

        hemBand(
            C,
            rib,
            -0.043,
            0.075,
            0.008,
            {
                map: fabric(
                    ctx,
                    "#FFFFFF",
                    "knit"
                )
            }
        );

        // 뒤로 젖힌 입체 후드.
        // 머리가 아니라 상체에 부착.

        ctx.loft(
            C.parent,
            color,
            [
                [0.310, 0.110, 0.070, -0.235],
                [0.360, 0.205, 0.125, -0.228],
                [0.455, 0.270, 0.160, -0.205],
                [0.535, 0.265, 0.135, -0.188],
                [0.610, 0.220, 0.087, -0.130],
                [0.635, 0.150, 0.045, -0.120]
            ],
            0, 0, 0,
            14
        );

        // 후드 안쪽의 어두운 패브릭.

        const hoodInside = ctx.ell(
            C.parent,
            dark(ctx, color, 0.30),
            0,
            0.588,
            -0.205,
            0.184,
            0.039,
            0.100,
            12,
            5
        );

        hoodInside.rotation.x = 0.15;

        // 후드 입구의 둥근 테두리.

        ctx.tube(
            C.parent,
            rib,
            [
                [-0.195, 0.560, -0.150],
                [-0.130, 0.615, -0.055],
                [0, 0.610, 0.110],
                [0.130, 0.615, -0.055],
                [0.195, 0.560, -0.150]
            ],
            0.023,
            10,
            5
        );

        // 후드 끈과 아일렛.

        [-1, 1].forEach(s => {
            const x = s * 0.078;

            buttonOn(
                C,
                "#A9ADB5",
                x,
                0.495,
                0.013,
                true
            );

            ctx.tube(
                C.parent,
                "#ECE7DA",
                [
                    [
                        x,
                        0.486,
                        C.z(x, 0.486, 0.035)
                    ],
                    [
                        x + s * 0.018,
                        0.390,
                        C.z(x, 0.390, 0.042)
                    ],
                    [
                        x + s * 0.008,
                        0.280,
                        C.z(x, 0.280, 0.038)
                    ]
                ],
                0.010,
                6,
                5
            );

            ctx.cyl(
                C.parent,
                "#B8B8B8",
                x + s * 0.008,
                0.268,
                C.z(x, 0.280, 0.038),
                0.009,
                0.009,
                0.026,
                6
            );
        });

        // 캥거루 주머니.

        patchOn(
            C,
            light(ctx, color, 0.045),
            [
                [-0.225, 0.028],
                [-0.233, 0.116],
                [-0.152, 0.220],
                [ 0.152, 0.220],
                [ 0.233, 0.116],
                [ 0.225, 0.028]
            ],
            0.022,
            {},
            2
        );

        [-1, 1].forEach(s => {
            seamOn(
                C,
                rib,
                [
                    [s * 0.152, 0.214],
                    [s * 0.199, 0.162],
                    [s * 0.224, 0.115]
                ],
                0.008,
                0.033
            );
        });

        seamOn(
            C,
            rib,
            [
                [-0.220, 0.030],
                [0, 0.026],
                [0.220, 0.030]
            ],
            0.004,
            0.028
        );

        sleeves(
            P,
            ctx,
            color,
            {
                radius:
                    ctx.female
                        ? 0.145
                        : 0.155,

                cuff: rib
            }
        );

        eachArm(
            ctx,
            (arm, fore) => {
                cuffBand(
                    ctx,
                    fore,
                    rib,
                    -0.206,
                    0.108,
                    0.105,
                    0.072,
                    {
                        map: fabric(
                            ctx,
                            "#FFFFFF",
                            "knit"
                        )
                    }
                );
            }
        );
    }

    /* ====================================================================
       16. OUTFIT 03 — 셔츠와 넥타이
       ==================================================================== */

    function out_shirt(P, ch, ctx) {
        const color = "#F0F3F5";

        const C = cloth(
            P,
            ctx,
            color,
            {
                expand: 0.014,
                fabric: "cotton",
                bottom: -0.045
            }
        );

        hideTorsoCore(P);

        // 중앙 단작과 단추.

        rectOn(
            C,
            "#E2E7EB",
            0,
            0.264,
            0.041,
            0.560,
            0.012
        );

        [0.440, 0.320, 0.200, 0.080].forEach(y => {
            buttonOn(
                C,
                "#D4DAE0",
                0,
                y,
                0.013
            );
        });

        collarOn(
            C,
            "#FFFFFF",
            {
                edge: "#CED6DD",
                wide: 0.93
            }
        );

        tieOn(
            C,
            "#3C587D",
            {
                bottom: 0.095,
                stripe: "#8FA7C3",
                width: 0.058
            }
        );

        pocketOn(
            C,
            "#F4F6F7",
            0.183,
            0.345,
            0.111,
            0.116,
            false,
            {
                edge: "#CFD7DE"
            }
        );

        sleeves(
            P,
            ctx,
            color,
            {
                radius: 0.129,
                cuff: "#E4EAF0",
                buttons: true,
                buttonColor: "#AFB8C2"
            }
        );

        // 셔츠 소매 커프스.

        eachArm(
            ctx,
            (arm, fore) => {
                cuffBand(
                    ctx,
                    fore,
                    "#F1F4F7",
                    -0.211,
                    0.095,
                    0.090,
                    0.060
                );
            }
        );
    }

    /* ====================================================================
       17. OUTFIT 04 — 니트 가디건
       ==================================================================== */

    function out_cardigan(P, ch, ctx) {
        const color = "#81947D";

        const rib = "#627B62";

        const C = cloth(
            P,
            ctx,
            color,
            {
                expand: 0.025,
                fabric: "knit",
                bottom: -0.080
            }
        );

        hideTorsoCore(P);

        // 안에 입은 흰 티셔츠.

        patchOn(
            C,
            "#F4EFE5",
            [
                [-0.118, 0.597],
                [ 0.118, 0.597],
                [ 0.105, 0.465],
                [ 0.055, 0.360],
                [0, 0.275],
                [-0.055, 0.360],
                [-0.105, 0.465]
            ],
            0.012,
            {},
            2
        );

        // V넥 니트 끝단.

        [-1, 1].forEach(s => {
            patchOn(
                C,
                rib,
                [
                    [s * 0.115, 0.602],
                    [s * 0.154, 0.570],
                    [s * 0.100, 0.390],
                    [s * 0.027, 0.246],
                    [s * 0.026, -0.035],
                    [s * 0.002, -0.035],
                    [s * 0.002, 0.263],
                    [s * 0.071, 0.412]
                ],
                0.025,
                {},
                2
            );
        });

        [0.251, 0.166, 0.080, -0.003].forEach(y => {
            buttonOn(
                C,
                "#826346",
                0.014,
                y,
                0.018,
                false,
                0.036
            );

            // 작은 단추 구멍.

            C.ctx.box(
                C.parent,
                "#4C4036",
                0.014,
                y,
                C.z(0.014, y, 0.043),
                0.012,
                0.004,
                0.003
            );
        });

        [-1, 1].forEach(s => {
            pocketOn(
                C,
                "#788E76",
                s * 0.162,
                0.085,
                0.120,
                0.135,
                false,
                {
                    edge: rib
                }
            );
        });

        hemBand(
            C,
            rib,
            -0.045,
            0.060,
            0.009
        );

        sleeves(
            P,
            ctx,
            color,
            {
                radius:
                    ctx.female
                        ? 0.138
                        : 0.146,

                fabric: "knit",
                cuff: rib
            }
        );

        eachArm(
            ctx,
            (arm, fore) => {
                cuffBand(
                    ctx,
                    fore,
                    rib,
                    -0.207,
                    0.100,
                    0.097,
                    0.063
                );
            }
        );
    }

    /* ====================================================================
       18. OUTFIT 05 — 정장
       ==================================================================== */

    function out_suit(P, ch, ctx) {
        formalJacket(
            P,
            ch,
            ctx,
            {
                color: "#30343D",
                shirt: "#F4F3EF",
                lapel: "#383D47",
                tieColor: "#56739A",
                buttonColor: "#20232A",
                fabric: "wool"
            }
        );
    }

    /* ====================================================================
       19. OUTFIT 06 — 명품 맞춤 정장
       ==================================================================== */

    function out_lux(P, ch, ctx) {
        const C = formalJacket(
            P,
            ch,
            ctx,
            {
                color: "#1E2936",
                shirt: "#FCF7EA",
                lapel: "#28374A",
                vest: "#354359",
                tieColor: "#792B3D",
                buttonColor: "#C7A15A",
                goldButtons: true,
                handkerchief: "#F6E8D0",
                fabric: "pinstripe",
                expand: 0.032
            }
        );

        // 넥타이 금장 핀.

        rectOn(
            C,
            "#C9A25B",
            0,
            0.395,
            0.052,
            0.010,
            0.055,
            {
                shine: 95
            }
        );

        // 명품 재킷 라펠의 작은 금속 장식.

        buttonOn(
            C,
            "#DFBD75",
            -0.171,
            0.475,
            0.013,
            true,
            0.049
        );

        seamOn(
            C,
            "#3B4B60",
            [
                [-0.180, 0.548],
                [-0.206, 0.515],
                [-0.225, 0.480]
            ],
            0.003,
            0.036
        );
    }

    /* ====================================================================
       20. OUTFIT 07 — 하와이안 셔츠
       ==================================================================== */

    function out_hawaii(P, ch, ctx) {
        const map =
            hawaiianTexture(ctx);

        const C = cloth(
            P,
            ctx,
            "#158D86",
            {
                map,
                expand: 0.028,
                bottom: -0.083
            }
        );

        hideTorsoCore(P);

        // 목 아래 오픈칼라.

        patchOn(
            C,
            ctx.skin,
            [
                [-0.115, 0.612],
                [ 0.115, 0.612],
                [ 0.072, 0.518],
                [0, 0.425],
                [-0.072, 0.518]
            ],
            0.013,
            {},
            1
        );

        collarOn(
            C,
            "#11776F",
            {
                top: 0.603,
                wide: 1.12,
                gap: 0.062,
                edge: "#0D635E"
            }
        );

        rectOn(
            C,
            "#17847B",
            0,
            0.191,
            0.034,
            0.414,
            0.012
        );

        [0.365, 0.250, 0.135, 0.020].forEach(y => {
            buttonOn(
                C,
                "#E9C98A",
                0,
                y,
                0.017
            );
        });

        pocketOn(
            C,
            "#23948A",
            0.177,
            0.334,
            0.117,
            0.114,
            false,
            {
                edge: "#176F68"
            }
        );

        // 주머니의 작은 꽃 장식.

        patchOn(
            C,
            "#F2CB68",
            starPoints(
                0.177,
                0.334,
                0.032,
                0.019,
                5
            ),
            0.026,
            {},
            0
        );

        sleeves(
            P,
            ctx,
            "#158D86",
            {
                length: "short",
                radius: 0.144,
                map,
                cuff: "#11776F"
            }
        );

        hemBand(
            C,
            "#147A72",
            -0.053,
            0.030,
            0.003
        );
    }

    /* ====================================================================
       21. OUTFIT 08 — 교복
       ==================================================================== */

    function out_school(P, ch, ctx) {
        const female =
            ch.g === "f";

        const jacket =
            female
                ? "#38465E"
                : "#303D54";

        const C = formalJacket(
            P,
            ch,
            ctx,
            {
                color: jacket,
                shirt: "#F3F2EB",
                lapel: "#41516B",

                tieColor:
                    female
                        ? "#923D4E"
                        : "#7C3546",

                bow: female,

                tieStripe:
                    female
                        ? null
                        : "#C4A067",

                buttonColor: "#C1A465",
                goldButtons: true,
                fabric: "wool",

                bottom:
                    female
                        ? -0.070
                        : -0.090
            }
        );

        // 학교 엠블럼.

        badgeOn(
            C,
            "#BD9D58",
            -0.175,
            0.355,
            0.045
        );

        // 엠블럼 아래 학교명 느낌의 직물 띠.
        // 실제 문자 대신 봉제선으로 표현.

        rectOn(
            C,
            "#B69A66",
            -0.175,
            0.295,
            0.077,
            0.015,
            0.025
        );

        // 성별에 따른 하의 구성.
        // Part 1의 정식 하의 모델을 재사용.

        ctx.clearWear("bottom");

        if (female) {
            ctx.activeBottom = "bt_skirt";

            AV2.BOTTOM.bt_skirt(
                P,
                ch,
                ctx
            );
        } else {
            ctx.activeBottom = "bt_slacks";

            AV2.BOTTOM.bt_slacks(
                P,
                ch,
                ctx
            );
        }
    }

    /* ====================================================================
       22. OUTFIT 09 — 경찰 제복
       ==================================================================== */

    function out_police(P, ch, ctx) {
        const navy = "#344A66";
        const darkNavy = "#24374D";

        const C = cloth(
            P,
            ctx,
            navy,
            {
                expand: 0.027,
                fabric: "cotton",
                bottom: -0.055
            }
        );

        hideTorsoCore(P);

        collarOn(
            C,
            darkNavy,
            {
                edge: "#1D2A3D"
            }
        );

        rectOn(
            C,
            darkNavy,
            0,
            0.260,
            0.036,
            0.520,
            0.012
        );

        [0.430, 0.315, 0.200].forEach(y => {
            buttonOn(
                C,
                "#222E3C",
                0,
                y,
                0.015
            );
        });

        // 양쪽 가슴 포켓과 덮개.

        [-1, 1].forEach(s => {
            pocketOn(
                C,
                navy,
                s * 0.166,
                0.305,
                0.128,
                0.126,
                true,
                {
                    edge: darkNavy,
                    buttonColor: "#263447"
                }
            );
        });

        // 경찰 배지.

        badgeOn(
            C,
            "#D5B866",
            -0.172,
            0.457,
            0.046
        );

        // 이름표.

        rectOn(
            C,
            "#18232F",
            0.173,
            0.447,
            0.110,
            0.029,
            0.022
        );

        rectOn(
            C,
            "#C7CCD1",
            0.173,
            0.448,
            0.076,
            0.005,
            0.027
        );

        sleeves(
            P,
            ctx,
            navy,
            {
                radius: 0.141,
                cuff: darkNavy,
                buttons: true,
                buttonColor: "#263547"
            }
        );

        // 견장.

        eachArm(
            ctx,
            (arm, fore, hand, s) => {
                shoulderStrap(
                    ctx,
                    arm,
                    darkNavy,
                    "#B8BEC5"
                );

                // 소매 패치.

                const emblem = ctx.group(
                    arm,
                    s * 0.126,
                    -0.095,
                    0
                );

                emblem.rotation.y =
                    s * PI / 2;

                ctx.patch(
                    emblem,
                    "#192B40",
                    [
                        [-0.045, 0.050],
                        [ 0.045, 0.050],
                        [ 0.040,-0.020],
                        [0,-0.055],
                        [-0.040,-0.020]
                    ],
                    0, 0, 0,
                    0.004
                );

                ctx.patch(
                    emblem,
                    "#CFB66B",
                    starPoints(
                        0, 0.009,
                        0.026,
                        0.013,
                        5
                    ),
                    0, 0, 0.006
                );
            }
        );

        belt(
            C,
            "#242830",
            {
                y: 0.020,
                buckleColor: "#ABB1B8",
                height: 0.067,
                loops: true
            }
        );

        // 벨트 파우치.

        [-1, 1].forEach(s => {
            const pouch = ctx.group(
                C.parent,
                s * 0.249,
                0.010,
                0.054
            );

            pouch.rotation.y =
                s * 0.75;

            ctx.roundBox(
                pouch,
                "#292D35",
                0,
                0,
                0,
                0.092,
                0.105,
                0.064,
                0.008
            );

            ctx.box(
                pouch,
                "#3D444D",
                0,
                0.038,
                0.038,
                0.098,
                0.030,
                0.012
            );
        });

        // 무전기 본체.

        const radio = ctx.group(
            C.parent,
            0.235,
            0.390,
            C.z(0.235, 0.390, 0.030)
        );

        radio.rotation.z = -0.10;

        ctx.roundBox(
            radio,
            "#252930",
            0, 0, 0,
            0.084,
            0.137,
            0.048,
            0.007
        );

        ctx.box(
            radio,
            "#4A5A5E",
            0,
            0.025,
            0.027,
            0.058,
            0.029,
            0.004
        );

        for (let i = 0; i < 3; i++) {
            ctx.box(
                radio,
                "#14171B",
                0,
                -0.014 - i * 0.016,
                0.027,
                0.050,
                0.006,
                0.005
            );
        }

        ctx.link(
            radio,
            "#20242B",
            [0.025, 0.063, 0],
            [0.025, 0.180, 0],
            0.009,
            6
        );

        ctx.sphere(
            radio,
            "#70A985",
            -0.026,
            0.049,
            0.027,
            0.007,
            6,
            4
        );
    }

    /* ====================================================================
       23. OUTFIT 10 — 소방관 방화복
       ==================================================================== */

    function out_fire(P, ch, ctx) {
        const color = "#B99A5D";
        const darkColor = "#857044";

        const reflect = "#DFE988";
        const silver = "#D1D6D7";

        const C = cloth(
            P,
            ctx,
            color,
            {
                expand: 0.055,
                depth: 1.13,
                bottom: -0.130,
                flare: 0.026,
                fabric: "cotton"
            }
        );

        hideTorsoCore(P);

        // 방화복의 목 보호 깃.

        ctx.loft(
            C.parent,
            darkColor,
            [
                [0.515, 0.165, 0.130],
                [0.550, 0.175, 0.140],
                [0.615, 0.163, 0.127],
                [0.651, 0.150, 0.120]
            ],
            0, 0, 0,
            12
        );

        zipperOn(
            C,
            "#4F5048",
            0.530,
            -0.082
        );

        // 두꺼운 방풍 덮개.

        rectOn(
            C,
            "#B1965F",
            -0.047,
            0.230,
            0.077,
            0.570,
            0.035
        );

        [0.430, 0.220, 0.010].forEach(y => {
            buttonOn(
                C,
                "#5A584D",
                -0.045,
                y,
                0.017,
                false,
                0.045
            );
        });

        // 몸통의 이중 반사띠.

        [0.340, -0.045].forEach(y => {
            hemBand(
                C,
                reflect,
                y,
                0.067,
                0.012
            );

            hemBand(
                C,
                silver,
                y,
                0.025,
                0.019,
                {
                    emissive: "#444945",
                    emissiveIntensity: 0.18
                }
            );
        });

        [-1, 1].forEach(s => {
            pocketOn(
                C,
                "#AE9056",
                s * 0.177,
                0.121,
                0.138,
                0.145,
                true,
                {
                    edge: darkColor
                }
            );
        });

        // 소방 구조대 패치.

        rectOn(
            C,
            "#413F38",
            0.170,
            0.456,
            0.135,
            0.047,
            0.023
        );

        rectOn(
            C,
            "#E4D8A7",
            0.170,
            0.462,
            0.089,
            0.007,
            0.029
        );

        sleeves(
            P,
            ctx,
            color,
            {
                radius: 0.164,
                cuff: "#49473E",
                fabric: "cotton"
            }
        );

        eachArm(
            ctx,
            (arm, fore, hand, s) => {
                cuffBand(
                    ctx,
                    arm,
                    reflect,
                    -0.145,
                    0.164,
                    0.152,
                    0.058
                );

                cuffBand(
                    ctx,
                    arm,
                    silver,
                    -0.145,
                    0.168,
                    0.156,
                    0.023
                );

                cuffBand(
                    ctx,
                    fore,
                    reflect,
                    -0.145,
                    0.139,
                    0.133,
                    0.058
                );

                cuffBand(
                    ctx,
                    fore,
                    silver,
                    -0.145,
                    0.144,
                    0.138,
                    0.022
                );
            }
        );

        setLegs(
            P,
            ctx,
            color,
            {
                wide: 0.017,
                fabric: "cotton",
                kneePads: darkColor,
                stripe: reflect
            }
        );

        setBoots(
            ctx,
            "#3A3B36",
            {
                sole: "#242622",
                width: 0.130,
                shaftHeight: 0.140,
                shaftRadius: 0.115,
                trim: "#C8CF7B",
                toe: "#292C28"
            }
        );
    }

    /* ====================================================================
       24. OUTFIT 11 — 닌자 복장
       ==================================================================== */

    function out_ninja(P, ch, ctx) {
        const color = "#292A32";
        const panelColor = "#373943";
        const red = "#8C3748";

        const C = cloth(
            P,
            ctx,
            color,
            {
                expand: 0.020,
                fabric: "cotton",
                bottom: -0.070
            }
        );

        hideTorsoCore(P);

        // 교차하는 닌자 도복 앞섶.

        patchOn(
            C,
            panelColor,
            [
                [-0.136, 0.600],
                [-0.220, 0.470],
                [0.140, 0.060],
                [0.228, 0.150],
                [0.060, 0.390]
            ],
            0.018,
            {},
            2
        );

        patchOn(
            C,
            "#202129",
            [
                [0.125, 0.600],
                [0.215, 0.478],
                [-0.185, 0.055],
                [-0.240, 0.135],
                [-0.080, 0.380]
            ],
            0.025,
            {},
            2
        );

        // 앞섶 봉제선.

        seamOn(
            C,
            "#535560",
            [
                [0.132, 0.585],
                [0.060, 0.457],
                [-0.075, 0.302],
                [-0.184, 0.150]
            ],
            0.006,
            0.031
        );

        // 얼굴을 가리지 않는 목 스카프.

        ctx.loft(
            C.parent,
            red,
            [
                [0.510, 0.153, 0.130],
                [0.540, 0.185, 0.151],
                [0.595, 0.182, 0.152],
                [0.646, 0.157, 0.129]
            ],
            0, 0, 0,
            14
        );

        ctx.band(
            C.parent,
            dark(ctx, red, 0.18),
            0,
            0.561,
            0,
            0.189,
            0.155,
            0.029,
            14
        );

        // 등 뒤 스카프 매듭.

        ctx.ell(
            C.parent,
            red,
            0.105,
            0.560,
            -0.170,
            0.067,
            0.052,
            0.041,
            9,
            5
        );

        // 휘어진 스카프 자락 2장.

        drape(
            ctx,
            C.parent,
            [
                [0.555, 0.055, -0.180, 0.012, 0],
                [0.420, 0.070, -0.240, 0.015, 0.010],
                [0.260, 0.055, -0.310, 0.030, 0.020],
                [0.110, 0.020, -0.360, 0.015, 0.012]
            ],
            red,
            {
                centerX: 0.100,
                segments: 6,
                edgeRadius: 0.005,
                name: "ninja_scarf_tail_a"
            }
        );

        drape(
            ctx,
            C.parent,
            [
                [0.550, 0.045, -0.170, 0.012, 0],
                [0.390, 0.058, -0.218, 0.018, 0.008],
                [0.235, 0.038, -0.260, 0.015, 0.015]
            ],
            dark(ctx, red, 0.10),
            {
                centerX: 0.205,
                segments: 6,
                edgeRadius: 0.005,
                name: "ninja_scarf_tail_b"
            }
        );

        // 허리띠.

        hemBand(
            C,
            red,
            0.035,
            0.083,
            0.010
        );

        ctx.ell(
            C.parent,
            red,
            0.166,
            0.040,
            C.z(0.166, 0.040, 0.036),
            0.055,
            0.036,
            0.027,
            8,
            5
        );

        // 허리 매듭 끝.

        patchOn(
            C,
            red,
            [
                [0.155, 0.052],
                [0.219, 0.055],
                [0.245,-0.106],
                [0.195,-0.080]
            ],
            0.040,
            {
                side: T.DoubleSide
            },
            1
        );

        // 가슴의 장식용 수리검 문양.

        patchOn(
            C,
            "#AEB2BA",
            starPoints(
                -0.178,
                0.340,
                0.058,
                0.022,
                4
            ),
            0.034,
            {
                shine: 55
            },
            0
        );

        buttonOn(
            C,
            "#33343D",
            -0.178,
            0.340,
            0.013,
            false,
            0.040
        );

        sleeves(
            P,
            ctx,
            color,
            {
                radius: 0.132,
                cuff: "#202128"
            }
        );

        eachArm(
            ctx,
            (arm, fore, hand, s) => {
                // 전완 천 감기.

                [-0.085, -0.140, -0.195].forEach(y => {
                    cuffBand(
                        ctx,
                        fore,
                        "#54535A",
                        y,
                        0.103,
                        0.100,
                        0.029
                    );
                });

                glove(
                    ctx,
                    hand,
                    "#23242B",
                    s
                );
            }
        );

        hideSkin(
            P,
            ["handL", "handR"]
        );

        setLegs(
            P,
            ctx,
            color,
            {
                wide: 0.006,
                fabric: "cotton"
            }
        );

        eachLeg(
            ctx,
            (leg, shin) => {
                [-0.070, -0.125, -0.180].forEach(y => {
                    cuffBand(
                        ctx,
                        shin,
                        "#4B4B54",
                        y,
                        0.104,
                        0.100,
                        0.022
                    );
                });
            }
        );

        setBoots(
            ctx,
            "#22232A",
            {
                shaftHeight: 0.085,
                shaftRadius: 0.097,
                sole: "#17181D"
            }
        );
    }

    /* ====================================================================
       25. OUTFIT 12 — 턱시도
       ==================================================================== */

    function out_tux(P, ch, ctx) {
        const C = formalJacket(
            P,
            ch,
            ctx,
            {
                color: "#24242B",
                shirt: "#F8F6EF",
                lapel: "#3A3942",
                satin: true,
                bow: true,
                tieColor: "#1D1E23",
                buttonColor: "#1B1B20",
                handkerchief: "#F5F1E8",
                fabric: "wool",
                bottom: -0.055
            }
        );

        // 셔츠 앞면의 작은 스터드.

        [0.442, 0.376, 0.310].forEach(y => {
            buttonOn(
                C,
                "#28282C",
                0,
                y,
                0.012,
                true,
                0.036
            );
        });

        // 연미복의 갈라진 뒤쪽 자락.
        // 넓은 네모 평판이 아니라 각각 휘어진 2개 패널.

        [-1, 1].forEach(s => {
            drape(
                ctx,
                C.parent,
                [
                    [0.080, 0.132, -0.165, 0.026, 0.005],
                    [-0.070, 0.146, -0.190, 0.035, 0.010],
                    [-0.220, 0.132, -0.226, 0.050, 0.016],
                    [-0.390, 0.100, -0.270, 0.050, 0.012],
                    [-0.475, 0.047, -0.295, 0.020, 0.006]
                ],
                "#24242B",
                {
                    centerX: s * 0.152,
                    lining: "#3C3944",
                    edge: "#1A1A20",
                    segments: 8,
                    waveCount: 2,
                    edgeRadius: 0.006,
                    name:
                        s < 0
                            ? "tux_tail_L"
                            : "tux_tail_R"
                }
            );
        });
    }

    /* ====================================================================
       26. OUTFIT 13 — 히어로 슈트
       ==================================================================== */

    function out_hero(P, ch, ctx) {
        const blue = "#3267BD";
        const red = "#BD3549";
        const yellow = "#EDC35B";

        const C = cloth(
            P,
            ctx,
            blue,
            {
                expand: 0.016,
                depth: 1.04,
                bottom: -0.060,
                fabric: "track"
            }
        );

        hideTorsoCore(P);

        // 옆구리 배색.

        [-1, 1].forEach(s => {
            patchOn(
                C,
                "#28539D",
                [
                    [s * 0.250, 0.485],
                    [s * 0.315, 0.425],
                    [s * 0.236, 0.245],
                    [s * 0.220, 0.065],
                    [s * 0.160, 0.065],
                    [s * 0.191, 0.280]
                ],
                0.010,
                {},
                2
            );
        });

        // 가슴의 독자적인 다이아몬드 엠블럼.

        patchOn(
            C,
            yellow,
            [
                [-0.150, 0.425],
                [-0.100, 0.505],
                [ 0.100, 0.505],
                [ 0.150, 0.425],
                [0, 0.258]
            ],
            0.022,
            {
                shine: 35
            },
            2
        );

        patchOn(
            C,
            red,
            [
                [-0.121, 0.420],
                [-0.080, 0.478],
                [ 0.080, 0.478],
                [ 0.121, 0.420],
                [0, 0.292]
            ],
            0.029,
            {},
            2
        );

        // 번개 모양의 오리지널 히어로 마크.

        patchOn(
            C,
            "#F7E49B",
            [
                [0.015, 0.468],
                [-0.050, 0.389],
                [-0.009, 0.389],
                [-0.032, 0.320],
                [0.066, 0.412],
                [0.021, 0.412]
            ],
            0.035,
            {},
            1
        );

        // 어깨 쪽 망토 고정 장식.

        [-1, 1].forEach(s => {
            buttonOn(
                C,
                yellow,
                s * 0.232,
                0.520,
                0.036,
                true
            );
        });

        cape(
            ctx,
            red,
            {
                lining: "#8E293E",
                edge: "#992A40",
                length: 1.000,
                width: 0.420,
                edgeRadius: 0.011
            }
        );

        belt(
            C,
            yellow,
            {
                y: -0.002,
                height: 0.072,
                buckleColor: "#F9DC82",
                buckleWidth: 0.110
            }
        );

        sleeves(
            P,
            ctx,
            blue,
            {
                radius: 0.132,
                cuff: red
            }
        );

        eachArm(
            ctx,
            (arm, fore, hand, s) => {
                // 긴 히어로 장갑.

                ctx.loft(
                    fore,
                    red,
                    [
                        [-0.240, 0.079, 0.076],
                        [-0.195, 0.095, 0.092],
                        [-0.070, 0.109, 0.104]
                    ],
                    0, 0, 0,
                    10,
                    {
                        shine: 30
                    }
                );

                cuffBand(
                    ctx,
                    fore,
                    yellow,
                    -0.085,
                    0.114,
                    0.109,
                    0.035
                );

                glove(
                    ctx,
                    hand,
                    red,
                    s,
                    {
                        material: {
                            shine: 25
                        }
                    }
                );
            }
        );

        hideSkin(
            P,
            ["handL", "handR", "foreL", "foreR"]
        );

        setLegs(
            P,
            ctx,
            blue,
            {
                fabric: "track"
            }
        );

        setBoots(
            ctx,
            red,
            {
                width: 0.120,
                sole: "#722B3C",
                shaftHeight: 0.200,
                shaftRadius: 0.115,
                trim: yellow,
                toe: "#CC4556",
                material: {
                    shine: 35
                }
            }
        );
    }

    /* ====================================================================
       27. OUTFIT 14 — 우주복
       ==================================================================== */

    function out_astro(P, ch, ctx) {
        const suit = "#E4E6E5";
        const joint = "#A6AFB7";

        const blue = "#587B9C";
        const red = "#C6604C";

        const C = cloth(
            P,
            ctx,
            suit,
            {
                expand: 0.067,
                depth: 1.18,
                bottom: -0.085,
                fabric: "padded",
                fabricOptions: {
                    step: 31
                }
            }
        );

        hideTorsoCore(P);

        // 우주복 목 결합 링.
        // 헬멧은 추후 모자 슬롯에서 별도로 장착.

        ctx.loft(
            C.parent,
            "#9AA6AD",
            [
                [0.515, 0.190, 0.160],
                [0.550, 0.206, 0.175],
                [0.595, 0.202, 0.170],
                [0.635, 0.160, 0.137]
            ],
            0, 0, 0,
            14,
            {
                shine: 48
            }
        );

        ctx.band(
            C.parent,
            "#F2F0E8",
            0,
            0.602,
            0,
            0.207,
            0.178,
            0.035,
            14
        );

        // 가슴 생명유지장치 패널.

        ctx.roundBox(
            C.parent,
            "#B6C1C6",
            0,
            0.345,
            C.z(0, 0.345, 0.034),
            0.267,
            0.220,
            0.080,
            0.014
        );

        boxOn(
            C,
            "#344B5B",
            0,
            0.388,
            0.190,
            0.072,
            0.014,
            {},
            0.082
        );

        // 계기판 숫자 대신 작은 상태 막대.

        [
            [-0.065, "#8EC2AC"],
            [-0.018, "#A0C9D5"],
            [ 0.027, "#D2C17D"],
            [ 0.068, "#CA8070"]
        ].forEach((p, i) => {
            boxOn(
                C,
                p[1],
                p[0],
                0.385,
                0.025,
                0.025 + i * 0.008,
                0.005,
                {},
                0.098
            );
        });

        // 실제 튀어나온 조작 버튼.

        [
            [-0.070, "#C66A5B"],
            [0, "#819FB5"],
            [0.070, "#C9B56E"]
        ].forEach(p => {
            buttonOn(
                C,
                p[1],
                p[0],
                0.305,
                0.020,
                false,
                0.095
            );
        });

        // 호스 연결구.

        [-1, 1].forEach(s => {
            ctx.button(
                C.parent,
                "#72838C",
                s * 0.162,
                0.270,
                C.z(s * 0.162, 0.270, 0.040),
                0.028,
                0.026,
                true
            );

            ctx.tube(
                C.parent,
                "#87959C",
                [
                    [
                        s * 0.166,
                        0.265,
                        C.z(s * 0.166, 0.265, 0.050)
                    ],
                    [s * 0.275, 0.175, 0.145],
                    [s * 0.337, 0.120, 0.030],
                    [s * 0.252, 0.180, -0.235]
                ],
                0.021,
                8,
                6
            );
        });

        // 등쪽 생명유지장치 배낭.

        const backpack = ctx.group(
            C.parent,
            0,
            0.320,
            -0.265,
            "astro_backpack"
        );

        ctx.roundBox(
            backpack,
            "#D0D8DC",
            0, 0, 0,
            0.410,
            0.540,
            0.220,
            0.033
        );

        ctx.roundBox(
            backpack,
            "#A4B2BA",
            0,
            0.020,
            -0.120,
            0.325,
            0.390,
            0.043,
            0.015
        );

        // 배낭 외부 방열구.

        for (let i = 0; i < 5; i++) {
            ctx.box(
                backpack,
                "#697981",
                0,
                -0.100 + i * 0.047,
                -0.147,
                0.240,
                0.014,
                0.012
            );
        }

        [-1, 1].forEach(s => {
            ctx.loft(
                backpack,
                "#E8E9E4",
                [
                    [-0.205, 0.062, 0.061],
                    [-0.180, 0.079, 0.075],
                    [0.160, 0.079, 0.075],
                    [0.205, 0.060, 0.060]
                ],
                s * 0.220,
                0,
                -0.025,
                10
            );

            ctx.band(
                backpack,
                "#8198A5",
                s * 0.220,
                -0.100,
                -0.025,
                0.082,
                0.078,
                0.035,
                10
            );
        });

        // 우주복 두꺼운 소매.

        sleeves(
            P,
            ctx,
            suit,
            {
                radius: 0.172,
                cuff: joint,
                fabric: "padded"
            }
        );

        eachArm(
            ctx,
            (arm, fore, hand, s) => {
                // 팔꿈치 관절 보호 주름.

                [-0.035, -0.085].forEach(y => {
                    cuffBand(
                        ctx,
                        fore,
                        joint,
                        y,
                        0.143,
                        0.136,
                        0.031
                    );
                });

                cuffBand(
                    ctx,
                    arm,
                    s < 0 ? red : blue,
                    -0.145,
                    0.169,
                    0.157,
                    0.040
                );

                cuffBand(
                    ctx,
                    fore,
                    "#71818A",
                    -0.208,
                    0.130,
                    0.125,
                    0.054
                );

                glove(
                    ctx,
                    hand,
                    "#D8DEDD",
                    s,
                    {
                        rx: 0.103,
                        ry: 0.115,
                        rz: 0.086,
                        knuckles: true
                    }
                );
            }
        );

        hideSkin(
            P,
            ["foreL", "foreR", "handL", "handR"]
        );

        // 하체 패딩 및 무릎 보호대.

        setLegs(
            P,
            ctx,
            suit,
            {
                wide: 0.027,
                fabric: "padded",
                kneePads: "#AAB6BF",
                stripe: blue
            }
        );

        // 허리 결합 링.

        hemBand(
            C,
            joint,
            -0.020,
            0.070,
            0.013
        );

        setBoots(
            ctx,
            "#D2D9DC",
            {
                sole: "#59656F",
                width: 0.141,
                length: 0.185,
                height: 0.119,
                shaftHeight: 0.135,
                shaftRadius: 0.132,
                trim: "#9AA9B0",
                toe: "#AFBDC5"
            }
        );
    }

    /* ====================================================================
       28. OUTFIT 15 — 루돌프 옷
       ==================================================================== */

    function out_rudolph(P, ch, ctx) {
        const brown = "#93654C";
        const belly = "#D9B88C";
        const hoof = "#503C34";

        const C = cloth(
            P,
            ctx,
            brown,
            {
                expand: 0.045,
                depth: 1.13,
                bottom: -0.080,
                fabric: "fur"
            }
        );

        hideTorsoCore(P);

        // 타원형으로 부풀어 오른 밝은 배.

        const bellyMesh = ctx.ell(
            C.parent,
            belly,
            0,
            0.235,
            0.157,
            0.222,
            0.260,
            0.102,
            14,
            8,
            {
                map: fabric(
                    ctx,
                    "#FFFFFF",
                    "fur"
                )
            }
        );

        bellyMesh.name =
            "rudolph_soft_belly";

        // 목의 레드 리본.

        ctx.band(
            C.parent,
            "#B93D49",
            0,
            0.586,
            0,
            0.163,
            0.138,
            0.052,
            14
        );

        bowOn(
            C,
            "#C34250",
            0,
            0.485,
            0.85
        );

        // 금빛 방울.

        ctx.sphere(
            C.parent,
            "#DBB45E",
            0,
            0.423,
            C.z(0, 0.423, 0.100),
            0.034,
            9,
            6,
            {
                shine: 85
            }
        );

        ctx.box(
            C.parent,
            "#796039",
            0,
            0.408,
            C.z(0, 0.423, 0.132),
            0.029,
            0.008,
            0.004
        );

        // 잠옷 지퍼.

        seamOn(
            C,
            "#B88E68",
            [
                [0, -0.040],
                [0, 0.010],
                [0, 0.065]
            ],
            0.004,
            0.075
        );

        sleeves(
            P,
            ctx,
            brown,
            {
                radius: 0.145,
                fabric: "fur",
                cuff: hoof
            }
        );

        eachArm(
            ctx,
            (arm, fore, hand, s) => {
                glove(
                    ctx,
                    hand,
                    hoof,
                    s,
                    {
                        rx: 0.088,
                        ry: 0.100
                    }
                );
            }
        );

        hideSkin(
            P,
            ["handL", "handR"]
        );

        setLegs(
            P,
            ctx,
            brown,
            {
                wide: 0.010,
                fabric: "fur"
            }
        );

        // 짧고 둥근 발굽 신발.

        setBoots(
            ctx,
            hoof,
            {
                sole: "#382B28",
                shaftHeight: 0.060,
                width: 0.117,
                height: 0.086
            }
        );

        eachLeg(
            ctx,
            (leg, shin, foot) => {
                ctx.box(
                    foot,
                    "#382A26",
                    0,
                    0.020,
                    0.208,
                    0.014,
                    0.060,
                    0.007
                );
            }
        );

        // 작은 사슴 꼬리.
        // 별도 꼬리 아이템이 있다면 기존 extras가 우선.

        if (!ctx.eq.tail) {
            const tail = ctx.ell(
                layer(ctx, "body"),
                brown,
                0,
                0.590,
                -0.192,
                0.087,
                0.116,
                0.126,
                10,
                6
            );

            tail.rotation.x = -0.50;

            ctx.ell(
                layer(ctx, "body"),
                belly,
                0,
                0.625,
                -0.255,
                0.052,
                0.070,
                0.068,
                8,
                5
            );
        }
    }

    /* ====================================================================
       29. OUTFIT 16 — 산타 요정 옷
       ==================================================================== */

    function out_elf(P, ch, ctx) {
        const green = "#39764D";
        const trim = "#265B3E";
        const red = "#BF4651";

        const C = cloth(
            P,
            ctx,
            green,
            {
                expand: 0.030,
                fabric: "wool",
                bottom: -0.175,
                flare: 0.060
            }
        );

        hideTorsoCore(P);

        // 지그재그 튜닉 밑단.
        // 링의 아래 정점 높이를 번갈아 낮춰 삼각 자락 생성.

        const hemGeometry = ctx.geo(
            "av2-elf-zigzag-hem-v1",
            () => {
                const positions = [];
                const indices = [];

                const n = 24;

                for (let i = 0; i <= n; i++) {
                    const a =
                        TAU * i / n;

                    const x =
                        Math.sin(a) * 0.343;

                    const z =
                        Math.cos(a) * 0.205;

                    positions.push(
                        x,
                        -0.145,
                        z
                    );

                    const y =
                        i % 2 === 0
                            ? -0.270
                            : -0.175;

                    positions.push(
                        Math.sin(a) * 0.361,
                        y,
                        Math.cos(a) * 0.220
                    );
                }

                for (let i = 0; i < n; i++) {
                    const a = i * 2;
                    const b = a + 1;
                    const c = a + 2;
                    const d = a + 3;

                    indices.push(
                        a, b, d,
                        a, d, c
                    );
                }

                const geometry =
                    new T.BufferGeometry();

                geometry.setAttribute(
                    "position",
                    new T.Float32BufferAttribute(
                        positions,
                        3
                    )
                );

                geometry.setIndex(indices);

                geometry.computeVertexNormals();
                geometry.computeBoundingSphere();

                return geometry;
            }
        );

        ctx.mesh(
            C.parent,
            hemGeometry,
            trim,
            0, 0, 0,
            {
                side: T.DoubleSide
            }
        );

        // 목 주변의 꽃잎 모양 요정 칼라.

        const collarGeometry = ctx.geo(
            "av2-elf-pointed-collar-v1",
            () => {
                const positions = [];
                const indices = [];

                const n = 20;

                for (let i = 0; i <= n; i++) {
                    const a = TAU * i / n;

                    positions.push(
                        Math.sin(a) * 0.135,
                        0.608,
                        Math.cos(a) * 0.125
                    );

                    positions.push(
                        Math.sin(a) * 0.245,
                        i % 2 === 0
                            ? 0.415
                            : 0.515,
                        Math.cos(a) * 0.195
                    );
                }

                for (let i = 0; i < n; i++) {
                    const a = i * 2;
                    const b = a + 1;
                    const c = a + 2;
                    const d = a + 3;

                    indices.push(
                        a, b, d,
                        a, d, c
                    );
                }

                const geometry =
                    new T.BufferGeometry();

                geometry.setAttribute(
                    "position",
                    new T.Float32BufferAttribute(
                        positions,
                        3
                    )
                );

                geometry.setIndex(indices);

                geometry.computeVertexNormals();
                geometry.computeBoundingSphere();

                return geometry;
            }
        );

        ctx.mesh(
            C.parent,
            collarGeometry,
            red,
            0, 0.003, 0.010,
            {
                side: T.DoubleSide
            }
        );

        // 칼라 끝의 금색 방울.

        [-0.165, 0, 0.165].forEach(x => {
            ctx.sphere(
                C.parent,
                "#D9B75F",
                x,
                0.416,
                C.z(x, 0.416, 0.027),
                0.023,
                8,
                5,
                {
                    shine: 80
                }
            );
        });

        [0.325, 0.230].forEach(y => {
            buttonOn(
                C,
                "#D6B45B",
                0,
                y,
                0.019,
                true
            );
        });

        belt(
            C,
            "#3C342C",
            {
                y: 0.060,
                height: 0.071,
                buckleColor: "#E5BF63",
                buckleWidth: 0.117
            }
        );

        sleeves(
            P,
            ctx,
            green,
            {
                radius: 0.143,
                cuff: red
            }
        );

        eachArm(
            ctx,
            (arm, fore) => {
                cuffBand(
                    ctx,
                    fore,
                    red,
                    -0.205,
                    0.106,
                    0.104,
                    0.059
                );
            }
        );

        // 붉은 타이츠.

        setLegs(
            P,
            ctx,
            red,
            {
                fabric: "cotton"
            }
        );

        // 요정 특유의 줄무늬 타이츠.

        eachLeg(
            ctx,
            (leg, shin) => {
                [-0.090, -0.205].forEach(y => {
                    cuffBand(
                        ctx,
                        leg,
                        "#E7D9BA",
                        y,
                        0.135,
                        0.124,
                        0.035
                    );
                });

                [-0.040, -0.150].forEach(y => {
                    cuffBand(
                        ctx,
                        shin,
                        "#E7D9BA",
                        y,
                        0.109,
                        0.103,
                        0.035
                    );
                });
            }
        );

        setBoots(
            ctx,
            "#355A38",
            {
                sole: "#2A3E2B",
                shaftHeight: 0.080,
                shaftRadius: 0.100,
                trim: trim
            }
        );

        // 앞코가 위로 말린 요정 신발.

        eachLeg(
            ctx,
            (leg, shin, foot) => {
                ctx.loft(
                    foot,
                    "#355A38",
                    [
                        [0.015, 0.081, 0.086, 0.163],
                        [0.045, 0.065, 0.078, 0.182],
                        [0.083, 0.040, 0.056, 0.214],
                        [0.122, 0.018, 0.025, 0.240],
                        [0.148, 0.004, 0.006, 0.222]
                    ],
                    0, 0, 0,
                    10
                );

                ctx.sphere(
                    foot,
                    "#D7B75C",
                    0,
                    0.150,
                    0.220,
                    0.022,
                    8,
                    5,
                    {
                        shine: 75
                    }
                );
            }
        );
    }

    /* ====================================================================
       30. OUTFIT 17 — 눈사람 옷
       ==================================================================== */

    function out_snowman(P, ch, ctx) {
        const snow = "#F1F2EE";
        const scarfColor = "#BE3948";

        const parent = layer(
            ctx,
            "chest"
        );

        hideTorsoCore(P);

        // 아래쪽 큰 눈덩이.

        ctx.ell(
            parent,
            snow,
            0,
            0.082,
            0.005,
            0.375,
            0.263,
            0.270,
            16,
            10,
            {
                shine: 10
            }
        );

        // 위쪽 작은 눈덩이.

        ctx.ell(
            parent,
            snow,
            0,
            0.391,
            0.006,
            0.350,
            0.251,
            0.247,
            16,
            10,
            {
                shine: 10
            }
        );

        // 두 눈덩이 접촉부의 부드러운 연결.

        ctx.ell(
            parent,
            "#F1F2EE",
            0,
            0.248,
            0.006,
            0.291,
            0.104,
            0.202,
            12,
            6
        );

        // 석탄 단추 3개.
        // 불규칙한 저폴리 표면.

        [
            [0.425, 0.258, 0.035],
            [0.260, 0.230, 0.035],
            [0.078, 0.286, 0.039]
        ].forEach((p, i) => {
            const geometry = ctx.geo(
                "av2-snowman-coal:" + i,
                () => new T.IcosahedronGeometry(
                    1,
                    0
                )
            );

            const button = ctx.mesh(
                parent,
                geometry,
                "#33343A",
                0,
                p[0],
                p[1],
                {
                    flatShading: true
                }
            );

            button.scale.set(
                p[2],
                p[2] * 0.90,
                p[2] * 0.67
            );

            button.rotation.set(
                0.12 + i * 0.18,
                i * 0.43,
                i * 0.22
            );
        });

        // 목도리.

        ctx.loft(
            parent,
            scarfColor,
            [
                [0.500, 0.161, 0.142],
                [0.527, 0.197, 0.165],
                [0.579, 0.201, 0.168],
                [0.620, 0.178, 0.150]
            ],
            0, 0, 0,
            14
        );

        ctx.band(
            parent,
            "#E4A45F",
            0,
            0.564,
            0,
            0.204,
            0.171,
            0.018,
            14
        );

        // 목도리 앞쪽 매듭.

        ctx.ell(
            parent,
            scarfColor,
            0.116,
            0.540,
            0.164,
            0.075,
            0.057,
            0.052,
            10,
            6
        );

        // 목도리 자락은 몸통의 곡면을 따라 휘어짐.

        const scarf = ctx.loft(
            parent,
            scarfColor,
            [
                [0.175, 0.057, 0.018, 0.256, 0.195],
                [0.210, 0.066, 0.022, 0.264, 0.186],
                [0.335, 0.063, 0.023, 0.245, 0.153],
                [0.450, 0.061, 0.023, 0.215, 0.130],
                [0.540, 0.048, 0.022, 0.177, 0.115]
            ],
            0, 0, 0,
            8,
            {
                map: fabric(
                    ctx,
                    "#FFFFFF",
                    "knit"
                )
            }
        );

        scarf.userData.flap = 1;

        // 목도리 수술.

        for (let i = 0; i < 4; i++) {
            ctx.link(
                parent,
                scarfColor,
                [
                    0.155 + i * 0.024,
                    0.179,
                    0.254
                ],
                [
                    0.153 + i * 0.025,
                    0.142 - (i % 2) * 0.007,
                    0.262
                ],
                0.006,
                5
            );
        }

        sleeves(
            P,
            ctx,
            snow,
            {
                radius: 0.141,
                cuff: "#D9E0E1"
            }
        );

        // 따뜻한 빨간 장갑.

        eachArm(
            ctx,
            (arm, fore, hand, s) => {
                cuffBand(
                    ctx,
                    fore,
                    "#E6E6DE",
                    -0.205,
                    0.107,
                    0.106,
                    0.048
                );

                glove(
                    ctx,
                    hand,
                    scarfColor,
                    s
                );
            }
        );

        hideSkin(
            P,
            ["handL", "handR"]
        );

        setLegs(
            P,
            ctx,
            snow,
            {
                wide: 0.010
            }
        );

        setBoots(
            ctx,
            "#474B55",
            {
                sole: "#30323A",
                width: 0.120,
                shaftHeight: 0.075,
                trim: "#E8EAE4"
            }
        );
    }

    /* ====================================================================
       31. OUTFIT 18 — 프랑켄슈타인 옷
       ==================================================================== */

    function out_frank(P, ch, ctx) {
        const jacket = "#65685A";
        const lapel = "#505449";

        const C = cloth(
            P,
            ctx,
            jacket,
            {
                expand: 0.038,
                bottom: -0.100,
                fabric: "worn",
                flare: 0.015
            }
        );

        hideTorsoCore(P);

        // 안쪽의 낡은 어두운 셔츠.

        patchOn(
            C,
            "#4D414A",
            [
                [-0.127, 0.605],
                [ 0.127, 0.605],
                [ 0.154, 0.454],
                [ 0.100, 0.320],
                [ 0.120, -0.080],
                [-0.095, -0.080],
                [-0.083, 0.250],
                [-0.154, 0.454]
            ],
            0.014,
            {
                map: fabric(
                    ctx,
                    "#FFFFFF",
                    "worn"
                )
            },
            2
        );

        // 비대칭으로 접힌 낡은 재킷 깃.

        patchOn(
            C,
            lapel,
            [
                [-0.118, 0.600],
                [-0.230, 0.488],
                [-0.139, 0.442],
                [-0.218, 0.390],
                [-0.071, 0.190],
                [-0.035, 0.260],
                [-0.106, 0.460]
            ],
            0.028,
            {},
            2
        );

        patchOn(
            C,
            "#777968",
            [
                [0.115, 0.599],
                [0.223, 0.483],
                [0.160, 0.430],
                [0.214, 0.374],
                [0.081, 0.230],
                [0.046, 0.310],
                [0.110, 0.473]
            ],
            0.030,
            {},
            2
        );

        // 재킷의 남아 있는 단추.

        [0.150, 0.045].forEach(y => {
            buttonOn(
                C,
                "#353A33",
                0.122,
                y,
                0.021
            );
        });

        // 낡은 주머니.

        pocketOn(
            C,
            "#72745F",
            -0.170,
            0.130,
            0.119,
            0.145,
            true,
            {
                edge: "#454A40"
            }
        );

        // 덧댄 천 조각.

        patchOn(
            C,
            "#8B8268",
            [
                [0.130, 0.055],
                [0.232, 0.069],
                [0.241,-0.025],
                [0.143,-0.040]
            ],
            0.021,
            {},
            1
        );

        // 천을 꿰맨 자국.
        // 피부 상처가 아닌 의상의 스티치 장식.

        function stitches(
            x,
            y,
            count,
            spacing,
            angle
        ) {
            const dx = Math.cos(angle);
            const dy = Math.sin(angle);

            const nx = -dy;
            const ny = dx;

            const a = [
                x - dx * spacing * count * 0.5,
                y - dy * spacing * count * 0.5
            ];

            const b = [
                x + dx * spacing * count * 0.5,
                y + dy * spacing * count * 0.5
            ];

            seamOn(
                C,
                "#41463D",
                [a, b],
                0.0045,
                0.023
            );

            for (let i = 0; i < count; i++) {
                const offset =
                    (
                        i -
                        (count - 1) * 0.5
                    ) * spacing;

                const cx = x + dx * offset;
                const cy = y + dy * offset;

                const p1 = [
                    cx - nx * 0.012,
                    cy - ny * 0.012
                ];

                const p2 = [
                    cx + nx * 0.012,
                    cy + ny * 0.012
                ];

                ctx.link(
                    C.parent,
                    "#C0B295",
                    [
                        p1[0],
                        p1[1],
                        C.z(p1[0], p1[1], 0.031)
                    ],
                    [
                        p2[0],
                        p2[1],
                        C.z(p2[0], p2[1], 0.031)
                    ],
                    0.0045,
                    4
                );
            }
        }

        stitches(
            -0.191,
            0.370,
            5,
            0.025,
            -0.60
        );

        stitches(
            0.183,
            0.062,
            4,
            0.022,
            0.12
        );

        // 거칠게 마감된 짧은 소매.

        sleeves(
            P,
            ctx,
            jacket,
            {
                length: "short",
                radius: 0.151,
                cuff: "#4C5146",
                fabric: "worn"
            }
        );

        eachArm(
            ctx,
            (arm, fore, hand, s) => {
                // 소매 끝쪽의 불규칙한 천 자락.

                const points = [
                    [-0.075, -0.135],
                    [-0.052, -0.198],
                    [-0.025, -0.160],
                    [0.010, -0.211],
                    [0.043, -0.168],
                    [0.078, -0.190],
                    [0.084, -0.134]
                ];

                const flap = ctx.patch(
                    arm,
                    "#575B4F",
                    points,
                    0, 0, 0.108,
                    0.006,
                    {
                        side: T.DoubleSide
                    }
                );

                flap.rotation.y =
                    s * 0.15;
            }
        );
    }

    /* ====================================================================
       32. REGISTER OUTFITS

       Part 1의 기존 기본 티셔츠 함수는 개선 버전으로 교체.
       Part 2 헤어 시스템에는 영향을 주지 않음.
       ==================================================================== */

    AV2.OUTFIT = Object.assign(
        AV2.OUTFIT || Object.create(null),
        {
            out_tee,
            out_hoodie,
            out_shirt,
            out_cardigan,
            out_suit,
            out_lux,
            out_hawaii,
            out_school,
            out_police,
            out_fire,
            out_ninja,
            out_tux,
            out_hero,
            out_astro,
            out_rudolph,
            out_elf,
            out_snowman,
            out_frank
        }
    );

    /* ====================================================================
       33. EQUIPMENT RULES

       슬롯 규칙:
       미지정 = 기존 장착 아이템 유지
       문자열 = 지정한 아이템 강제 사용
       null = Part 1의 해당 슬롯 생성하지 않음

       세트 의상에는 전용 하의 및 신발 메시가 포함됨.
       ==================================================================== */

    AV2.SET_RULES = Object.assign(
        AV2.SET_RULES || Object.create(null),
        {
            // 상의 단품.

            out_tee: {},

            out_hoodie: {},

            out_shirt: {},

            out_cardigan: {},

            out_hawaii: {},

            out_frank: {},

            // 정장 세트.

            out_suit: {
                bottom: "bt_slacks"
            },

            out_lux: {
                bottom: "bt_slacks"
            },

            out_tux: {
                bottom: "bt_slacks"
            },

            // 교복 하의는 성별에 따라 함수 내부에서 선택.

            out_school: {
                bottom: null
            },

            // 경찰 제복 전용 하의.

            out_police: {
                bottom: "bt_slacks"
            },

            // 이하 전신 세트 의상.

            out_fire: {
                bottom: null,
                shoes: null,
                socks: "sk_none"
            },

            out_ninja: {
                bottom: null,
                shoes: null,
                socks: "sk_none"
            },

            out_hero: {
                bottom: null,
                shoes: null,
                socks: "sk_none"
            },

            out_astro: {
                bottom: null,
                shoes: null,
                socks: "sk_none"
            },

            out_rudolph: {
                bottom: null,
                shoes: null,
                socks: "sk_none"
            },

            out_elf: {
                bottom: null,
                shoes: null,
                socks: "sk_none"
            },

            out_snowman: {
                bottom: null,
                shoes: null,
                socks: "sk_none"
            }
        }
    );

    /* ====================================================================
       34. SHARED UTILITIES FOR PART 4

       이후 파트에서 공통 의상 모델러를 재사용할 수 있도록 공개.
       ==================================================================== */

    AV2.CLOTH = {
        clamp,
        lerp,
        sign,
        dark,
        light,

        layer,
        eachArm,
        eachLeg,

        hideSkin,
        hideTorsoCore,

        fabric,
        defaultRows,
        profileAt,
        frontZ,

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
        shoulderStrap,
        glove,

        belt,
        drape,
        cape,

        setLegs,
        setBoots,

        starPoints,
        badgeOn,
        formalJacket
    };

    /* ====================================================================
       35. METADATA

       UI 아이템 목록과 모델 정보를 연결할 수 있음.
       ==================================================================== */

    AV2.OUTFIT_META = Object.assign(
        AV2.OUTFIT_META || Object.create(null),
        {
            out_tee: {
                name: "기본 티셔츠",
                type: "top",
                colorCustom: true,
                fullSet: false
            },

            out_hoodie: {
                name: "후드티",
                type: "top",
                colorCustom: true,
                fullSet: false
            },

            out_shirt: {
                name: "셔츠와 넥타이",
                type: "top",
                colorCustom: false,
                fullSet: false
            },

            out_cardigan: {
                name: "니트 가디건",
                type: "top",
                colorCustom: false,
                fullSet: false
            },

            out_suit: {
                name: "정장",
                type: "formal",
                colorCustom: false,
                fullSet: true
            },

            out_lux: {
                name: "명품 맞춤 정장",
                type: "formal",
                colorCustom: false,
                fullSet: true
            },

            out_hawaii: {
                name: "하와이안 셔츠",
                type: "top",
                colorCustom: false,
                fullSet: false
            },

            out_school: {
                name: "교복",
                type: "uniform",
                colorCustom: false,
                genderVariant: true,
                fullSet: true
            },

            out_police: {
                name: "경찰 제복",
                type: "uniform",
                colorCustom: false,
                fullSet: true
            },

            out_fire: {
                name: "소방관 방화복",
                type: "uniform",
                colorCustom: false,
                fullSet: true
            },

            out_ninja: {
                name: "닌자 복장",
                type: "costume",
                colorCustom: false,
                fullSet: true,
                flap: true
            },

            out_tux: {
                name: "턱시도",
                type: "formal",
                colorCustom: false,
                fullSet: true,
                flap: true
            },

            out_hero: {
                name: "히어로 슈트",
                type: "costume",
                colorCustom: false,
                fullSet: true,
                flap: true
            },

            out_astro: {
                name: "우주복",
                type: "costume",
                colorCustom: false,
                fullSet: true
            },

            out_rudolph: {
                name: "루돌프 옷",
                type: "costume",
                colorCustom: false,
                fullSet: true
            },

            out_elf: {
                name: "산타 요정 옷",
                type: "costume",
                colorCustom: false,
                fullSet: true
            },

            out_snowman: {
                name: "눈사람 옷",
                type: "costume",
                colorCustom: false,
                fullSet: true,
                flap: true
            },

            out_frank: {
                name: "프랑켄슈타인 옷",
                type: "costume",
                colorCustom: false,
                fullSet: false
            }
        }
    );

    /* ====================================================================
       36. OUTFIT TEST / PERFORMANCE DIAGNOSTICS

       브라우저 콘솔에서 실행:

       console.table(AV2.testOutfits());

       여성 체형 테스트:

       console.table(
           AV2.testOutfits({
               g: "f"
           })
       );

       황금 캐릭터 테스트:

       console.table(
           AV2.testOutfits({}, {
               gold: true
           })
       );

       모델은 실제 씬에 추가되지 않습니다.
       ==================================================================== */

    AV2.testOutfits = function (
        customCh = {},
        customHooks = {},
        customEq = {}
    ) {
        const ids = Object.keys(
            AV2.OUTFIT
        );

        const results = [];

        ids.forEach(id => {
            let P = null;

            try {
                const ch = Object.assign(
                    {
                        skin: "#F0C5A0",
                        hair: "#493126",
                        hair2: null,
                        dye: "one",
                        shirt: "#537EDC",
                        pants: "#303D52",
                        g: "m",
                        ht: 1,
                        hs: 1
                    },
                    customCh
                );

                const eq = Object.assign(
                    {
                        hair: "hair_basic",
                        bottom: "bt_basic",
                        shoes: "shoe_basic",
                        socks: "sk_none"
                    },
                    customEq,
                    {
                        outfit: id
                    }
                );

                P = AV2.build(
                    ch,
                    eq,
                    customHooks
                );

                const info = AV2.inspect(P);

                let invalidVertices = 0;
                let flapMeshes = 0;

                P.g.traverse(object => {
                    if (
                        !object.isMesh ||
                        !object.geometry
                    ) {
                        return;
                    }

                    if (object.userData.flap === 1) {
                        flapMeshes++;
                    }

                    const attr =
                        object.geometry.attributes.position;

                    if (!attr) {
                        return;
                    }

                    for (let i = 0; i < attr.array.length; i++) {
                        if (
                            !Number.isFinite(
                                attr.array[i]
                            )
                        ) {
                            invalidVertices++;
                        }
                    }
                });

                results.push({
                    id,

                    name:
                        AV2.OUTFIT_META[id]
                            ? AV2.OUTFIT_META[id].name
                            : id,

                    triangles:
                        info.triangles,

                    outfitTriangles:
                        info.breakdown.outfit || 0,

                    meshes:
                        info.meshes,

                    estimatedDrawCalls:
                        info.estimatedDrawCalls,

                    materials:
                        info.uniqueMaterials,

                    flapMeshes,

                    invalidVertices,

                    budget:
                        info.triangles <= 4000
                            ? "NORMAL"
                            : info.triangles <= 8000
                                ? "COMPLEX"
                                : "OVER BUDGET",

                    status:
                        invalidVertices === 0
                            ? "OK"
                            : "INVALID GEOMETRY"
                });

            } catch (err) {
                results.push({
                    id,

                    status: "ERROR",

                    error: err.message
                });
            } finally {
                if (P) {
                    AV2.remove(P);
                }
            }
        });

        return results;
    };

    /* ====================================================================
       37. JOINT CONTRACT TEST

       Part 1의 필수 반환 구조와 부모 관계가 유지되는지 검사.
       ==================================================================== */

    AV2.testJointContract = function (P) {
        const checks = [];

        function parentCheck(
            childName,
            parentName
        ) {
            checks.push({
                joint: childName,
                expectedParent: parentName,

                ok:
                    !!P[childName] &&
                    !!P[parentName] &&
                    P[childName].parent === P[parentName]
            });
        }

        parentCheck("body", "g");

        parentCheck("chest", "body");

        parentCheck("legL", "body");
        parentCheck("legR", "body");

        parentCheck("shinL", "legL");
        parentCheck("shinR", "legR");

        parentCheck("footL", "shinL");
        parentCheck("footR", "shinR");

        parentCheck("armL", "chest");
        parentCheck("armR", "chest");

        parentCheck("foreL", "armL");
        parentCheck("foreR", "armR");

        parentCheck("handL", "foreL");
        parentCheck("handR", "foreR");

        parentCheck("head", "chest");

        parentCheck("cig", "handR");
        parentCheck("tipP", "cig");

        parentCheck("shadow", "g");

        return {
            ok: checks.every(
                check => check.ok
            ),

            checks
        };
    };

    /* ====================================================================
       38. OPTIONAL COSTUME POSE TEST

       테스트 전용.
       게임의 실제 애니메이션에서는 호출할 필요 없음.

       걷기 / 앉기 / 팔 들기 자세에서 의상과 관절의 연결 상태 확인.

       AV2.poseTest(P, "walk");
       AV2.poseTest(P, "sit");
       AV2.poseTest(P, "arms");
       AV2.poseTest(P, "reset");
       ==================================================================== */

    AV2.poseTest = function (
        P,
        pose = "reset"
    ) {
        const names = [
            "chest",
            "legL",
            "legR",
            "shinL",
            "shinR",
            "footL",
            "footR",
            "armL",
            "armR",
            "foreL",
            "foreR",
            "handL",
            "handR",
            "head"
        ];

        names.forEach(name => {
            if (P[name]) {
                P[name].rotation.set(
                    0, 0, 0
                );
            }
        });

        if (pose === "walk") {
            P.legL.rotation.x = -0.55;
            P.legR.rotation.x = 0.38;

            P.shinL.rotation.x = 0.25;
            P.shinR.rotation.x = 0.42;

            P.armL.rotation.x = 0.38;
            P.armR.rotation.x = -0.38;

            P.foreL.rotation.x = -0.20;
            P.foreR.rotation.x = -0.25;
        }

        if (pose === "sit") {
            P.legL.rotation.x = -PI / 2;
            P.legR.rotation.x = -PI / 2;

            P.shinL.rotation.x = PI / 2;
            P.shinR.rotation.x = PI / 2;

            P.armL.rotation.x = -0.25;
            P.armR.rotation.x = -0.25;

            P.foreL.rotation.x = -0.55;
            P.foreR.rotation.x = -0.55;
        }

        if (pose === "arms") {
            P.armL.rotation.z = -PI / 3;
            P.armR.rotation.z = PI / 3;

            P.foreL.rotation.x = -PI / 3;
            P.foreR.rotation.x = -PI / 3;
        }

        P.g.updateMatrixWorld(true);

        return P;
    };

    /* ====================================================================
       39. READY
       ==================================================================== */

    AV2.VERSION = "2.0-part3";

    console.info(
        "[AV2] Part 3 loaded.",
        {
            outfits: Object.keys(
                AV2.OUTFIT
            ).length,

            hairModels: Object.keys(
                AV2.HAIR || {}
            ).length,

            threeRevision: T.REVISION,

            sharedClothingUtilities: true,

            curvedClothingPanels: true,

            curvedDrapes: true,

            proceduralFabric: true,

            fullSetRules: true
        }
    );

})();

/* ========================================================================
   PART 3 / 4 — END

   [구현 완료]

   기본 의상:
   - 기본 티셔츠
   - 후드티
   - 셔츠와 넥타이
   - 니트 가디건

   정장 및 제복:
   - 정장
   - 명품 맞춤 정장
   - 하와이안 셔츠
   - 남녀 교복
   - 경찰 제복
   - 소방관 방화복

   특수 의상:
   - 닌자 복장
   - 턱시도
   - 히어로 슈트
   - 우주복
   - 루돌프 옷
   - 산타 요정 옷
   - 눈사람 옷
   - 프랑켄슈타인 옷

   [주요 디테일]
   - 실제 몸통 곡면에 밀착하는 라펠과 깃
   - 캥거루 주머니 및 후드 끈
   - 니트 패턴 및 고무단
   - 하와이안 꽃무늬
   - 정장 조끼 / 금 단추 / 행커치프
   - 교복 성별 분기
   - 경찰 견장 / 배지 / 무전기
   - 소방관 이중 반사띠
   - 닌자 스카프 / 도복 / 장갑
   - 곡면 연미복 자락
   - 히어로 곡면 망토 / 안감
   - 우주복 생명유지장치 / 호스 / 배낭
   - 루돌프 털 질감 / 배 / 발굽
   - 요정 지그재그 튜닉 / 방울 / 말린 신발
   - 눈사람 2단 눈덩이 / 목도리
   - 프랑켄슈타인 의상 스티치 / 덧댄 천

   [확인 방법]

   // 전체 의상 모델 생성 검사
   console.table(AV2.testOutfits());

   // 여성 체형 검사
   console.table(AV2.testOutfits({g:"f"}));

   // 황금 모드 검사
   console.table(AV2.testOutfits({}, {gold:true}));

   // 특정 의상 생성
   const testHero = AV2.build(
       {
           skin: "#F0C5A0",
           hair: "#483126",
           shirt: "#537EDC",
           pants: "#303D52",
           ht: 1,
           hs: 1,
           g: "m"
       },
       {
           hair: "hair_basic",
           outfit: "out_hero",
           bottom: "bt_basic",
           shoes: "shoe_basic",
           socks: "sk_none"
       },
       {}
   );

   console.log(AV2.inspect(testHero));
   console.log(AV2.testJointContract(testHero));

   참고:
   위 예시의 hooks가 비어 있으므로 실제 얼굴은 생성되지 않습니다.
   게임에서는 기존 face / extras hooks를 그대로 전달해야 합니다.

   실제 삼각형 수 및 브라우저 렌더링 성능은 아직 검증되지 않았습니다.
   특히 우주복, 망토, 복잡한 헤어를 함께 사용하는 경우에는
   AV2.testOutfits 결과를 확인해 4,000 / 8,000 제한에 맞추어
   추가 최적화가 필요할 수 있습니다.

   [NEXT — PART 4 / 4]

   나머지 의상 17종:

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

   ======================================================================== */