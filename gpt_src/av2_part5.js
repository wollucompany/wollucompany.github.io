/* ========================================================================
   월루 컴퍼니 — AV2 CHARACTER ENGINE
   PART 5 / 9 — FACE SYSTEM & EQUIPMENT INTEGRATION

   Three.js r128 전용
   외부 모델 / 이미지 / 라이브러리 사용 없음

   [구현 범위]
   01. 얼굴 텍스처 시스템 및 캐시
   02. 눈 11종
   03. 입 11종
   04. 입체 코 6종
   05. 귀 4종
   06. 얼굴형 6종
   07. 표정 효과 11종
   08. 얼굴 꾸밈 11종
   09. AV2.SLOT 레지스트리
   10. AV2.applyExtras
   11. AV2.build 연결 교체

   [적용 방법]
   Part 1~4 코드 뒤에 이 코드를 그대로 이어 붙입니다.
   Part 1의 소스를 직접 수정할 필요가 없습니다.

   기존 hooks.face / hooks.extras는 실행하지 않습니다.
   기존 build의 관절 구조, 의상, 헤어, 황금 모드 및 반환값을 유지합니다.

   원본 build 내부에서 생성되는 실제 ctx를 재사용하기 위해
   의상 생성 함수의 호출을 일시적으로 감싸는 연결 방식을 사용합니다.
   원본 의상 함수는 build가 끝나면 즉시 복구됩니다.

   [최적화]
   얼굴의 눈, 입, 눈썹, 볼터치, 일부 분장은 하나의 텍스처로 통합.
   기존 AV2.CACHE 및 ctx 모델링 유틸리티 재사용.
   얼굴 텍스처용 SphereGeometry는 머리 구체와 동일한 분할 간격 사용.
   Texture.userData 및 CapsuleGeometry에 의존하지 않음.

   첨부된 기존 렌더의 기본 캐릭터가 이미 7,778 triangles이므로
   이번 파트는 추가 삼각형을 줄이는 방향으로 구현합니다.
   전체 4,000 triangles 목표를 달성하려면 기존 Part 1~4의
   별도 최적화도 필요합니다.

   실제 Part 2~4 소스 및 게임 렌더러는 이번 첨부에 포함되지 않아
   전체 통합 렌더링과 최종 시각 검증은 수행하지 않은 상태입니다.

   PART 6 : 모자 26종
   PART 7 : 머리띠 / 안경 / 피어싱 / 몸 액세서리
   PART 8 : 날개 / 꼬리 / 오라
   PART 9 : 아티팩트 / 펫
   ======================================================================== */

(function () {
    "use strict";

    const T = window.THREE;
    const AV2 = window.AV2;

    if (!T || !AV2 || !AV2.createContext || !AV2.CACHE) {
        throw new Error(
            "AV2 Part 5 requires Three.js and AV2 Part 1."
        );
    }

    const PI = Math.PI;
    const TAU = PI * 2;
    const R = 0.55;
    const SIZE = 512;

    const CACHE = AV2.CACHE;

    const SLOT = AV2.SLOT =
        AV2.SLOT || Object.create(null);

    const FACE = AV2.FACE =
        AV2.FACE || Object.create(null);

    const SLOT_NAMES = [
        "eyes",
        "mouth",
        "nose",
        "ears",
        "shape",
        "expr",
        "face",
        "hat",
        "band",
        "glasses",
        "pierce",
        "acc",
        "wings",
        "tail",
        "aura",
        "art",
        "pet"
    ];

    SLOT_NAMES.forEach(name => {
        SLOT[name] =
            SLOT[name] || Object.create(null);
    });

    const DEFAULTS = {
        eyes: "eye_basic",
        mouth: "m_smile",
        nose: "n_basic",
        ears: "ear_basic",
        shape: "sh_round",
        expr: "ex_none",
        face: "face_none",
        hat: "hat_none",
        band: "hb_none",
        glasses: "gl_none",
        pierce: "pc_none",
        acc: "ac_none",
        wings: "wg_none",
        tail: "tl_none",
        aura: "au_none",
        art: "af_none",
        pet: "pt_none"
    };

    const DEFAULT_CH = {
        skin: "#F0C5A0",
        hair: "#483126",
        hair2: null,
        dye: "one",
        shirt: "#537EDC",
        pants: "#303D52",
        eye: "#45302A",
        g: "m",
        ht: 1,
        hs: 1
    };

    const noop = function () {};

    function own(obj, key) {
        return obj != null &&
            Object.prototype.hasOwnProperty.call(obj, key);
    }

    function lookup(obj, key) {
        return own(obj, key) &&
            typeof obj[key] === "function"
            ? obj[key]
            : null;
    }

    function resolve(slot, id) {
        return lookup(SLOT[slot], id)
            ? id
            : DEFAULTS[slot];
    }

    function normalizedCharacter(ch) {
        const result = Object.assign(
            {},
            DEFAULT_CH,
            ch || {}
        );

        result.g = result.g === "f" ? "f" : "m";

        result.ht =
            Number.isFinite(Number(result.ht)) &&
            Number(result.ht) > 0
                ? Number(result.ht)
                : 1;

        result.hs =
            Number.isFinite(Number(result.hs)) &&
            Number(result.hs) > 0
                ? Number(result.hs)
                : 1;

        return result;
    }

    function normalizedEquipment(eq) {
        eq = eq || {};

        const result = Object.assign({}, eq);

        SLOT_NAMES.forEach(slot => {
            result[slot] = resolve(slot, eq[slot]);
        });

        return result;
    }

    /*
     * 이후 파트에서 등록되는 슬롯은 기존 레지스트리를 유지합니다.
     */

    [
        "hat",
        "band",
        "glasses",
        "pierce",
        "acc",
        "wings",
        "tail",
        "aura",
        "art",
        "pet"
    ].forEach(slot => {
        const id = DEFAULTS[slot];

        if (!lookup(SLOT[slot], id)) {
            SLOT[slot][id] = noop;
        }
    });

    /* ====================================================================
       01. CANVAS DRAWING UTILITIES
       ==================================================================== */

    function ellipse(
        g, x, y, rx, ry,
        fill,
        stroke = null,
        width = 2
    ) {
        g.beginPath();

        g.ellipse(
            x, y,
            rx, ry,
            0, 0, TAU
        );

        if (fill) {
            g.fillStyle = fill;
            g.fill();
        }

        if (stroke) {
            g.strokeStyle = stroke;
            g.lineWidth = width;
            g.stroke();
        }
    }

    function line(g, color, width, points) {
        if (!points.length) {
            return;
        }

        g.beginPath();
        g.strokeStyle = color;
        g.lineWidth = width;
        g.lineCap = "round";
        g.lineJoin = "round";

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

    function curve(
        g,
        color,
        width,
        painter
    ) {
        g.beginPath();
        g.strokeStyle = color;
        g.lineWidth = width;
        g.lineCap = "round";
        g.lineJoin = "round";

        painter(g);

        g.stroke();
    }

    function filledPath(
        g,
        color,
        painter,
        stroke = null,
        width = 2
    ) {
        g.beginPath();
        painter(g);
        g.closePath();

        g.fillStyle = color;
        g.fill();

        if (stroke) {
            g.strokeStyle = stroke;
            g.lineWidth = width;
            g.lineJoin = "round";
            g.stroke();
        }
    }

    function roundedRectPath(
        g,
        x, y,
        w, h,
        r
    ) {
        r = Math.max(
            0,
            Math.min(r, w / 2, h / 2)
        );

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
    }

    function star(
        g,
        x, y,
        outer,
        inner,
        color,
        points = 5,
        angle = -PI / 2
    ) {
        g.beginPath();

        for (let i = 0; i < points * 2; i++) {
            const a = angle +
                PI * i / points;

            const radius =
                i % 2 === 0 ? outer : inner;

            const px = x + Math.cos(a) * radius;
            const py = y + Math.sin(a) * radius;

            if (i === 0) {
                g.moveTo(px, py);
            } else {
                g.lineTo(px, py);
            }
        }

        g.closePath();
        g.fillStyle = color;
        g.fill();
    }

    function heart(
        g, x, y,
        size,
        color
    ) {
        g.save();

        g.translate(x, y);
        g.scale(size, size);

        filledPath(g, color, p => {
            p.moveTo(0, 0.84);

            p.bezierCurveTo(
                -0.20, 0.56,
                -1.03, 0.02,
                -0.98, -0.43
            );

            p.bezierCurveTo(
                -0.94, -1.05,
                -0.24, -1.12,
                0, -0.55
            );

            p.bezierCurveTo(
                0.24, -1.12,
                0.94, -1.05,
                0.98, -0.43
            );

            p.bezierCurveTo(
                1.03, 0.02,
                0.20, 0.56,
                0, 0.84
            );
        });

        g.restore();
    }

    function softBlush(
        g, x, y,
        radiusX,
        radiusY,
        strength = 0.24
    ) {
        g.save();

        g.translate(x, y);
        g.scale(radiusX, radiusY);

        const gradient =
            g.createRadialGradient(
                0, 0, 0,
                0, 0, 1
            );

        gradient.addColorStop(
            0,
            `rgba(239,112,132,${strength})`
        );

        gradient.addColorStop(
            0.48,
            `rgba(242,130,145,${strength * 0.65})`
        );

        gradient.addColorStop(
            1,
            "rgba(242,130,145,0)"
        );

        ellipse(
            g, 0, 0,
            1, 1,
            gradient
        );

        g.restore();
    }

    /* ====================================================================
       02. HEAD SHAPE SYSTEM

       머리 그룹 자체의 scale은 변경하지 않습니다.
       ch.hs 및 기존 머리 관절 애니메이션을 그대로 유지합니다.

       피부 구체와 얼굴 데칼에 동일한 변형식을 적용합니다.

       얼굴 장식은 ctx.facePoint()로 변형된 얼굴 좌표를 얻습니다.
       이후 Part 6~7에서도 재사용할 수 있습니다.
       ==================================================================== */

    const SHAPES = {
        sh_round: {
            sx: 1,
            sy: 1,
            sz: 1,
            hair: [1, 1, 1]
        },

        sh_oval: {
            sx: 0.92,
            sy: 1.065,
            sz: 0.97,
            hair: [0.94, 1.075, 0.99]
        },

        sh_square: {
            sx: 0.98,
            sy: 0.985,
            sz: 0.98,
            hair: [1.075, 1.065, 1.075]
        },

        sh_heart: {
            sx: 1.00,
            sy: 1.025,
            sz: 0.98,
            hair: [1.055, 1.04, 1.02]
        },

        sh_chubby: {
            sx: 1.075,
            sy: 0.96,
            sz: 1.025,
            hair: [1.085, 0.985, 1.045]
        },

        sh_frank: {
            sx: 0.99,
            sy: 1.045,
            sz: 0.99,
            hair: [1.105, 1.12, 1.105]
        }
    };

    FACE.shapes = SHAPES;

    function warpHead(id, x, y, z) {
        const shape =
            SHAPES[id] || SHAPES.sh_round;

        let nx = x;
        let ny = y;
        let nz = z;

        switch (id) {
            case "sh_square": {
                const p = 4.6;

                const norm = Math.pow(
                    Math.pow(Math.abs(x), p) +
                    Math.pow(Math.abs(y), p) +
                    Math.pow(Math.abs(z), p),
                    1 / p
                );

                const k = norm > 0.00001
                    ? 0.50 + 0.50 / norm
                    : 1;

                nx *= k * 0.965;
                ny *= k * 0.965;
                nz *= k * 0.965;

                break;
            }

            case "sh_heart": {
                const lower = Math.max(0, -y);
                const upper = Math.max(0, y);

                nx *=
                    1.025 +
                    0.025 * upper -
                    0.31 * lower;

                nz *= 1 - 0.10 * lower;

                ny -= 0.035 * lower * lower;

                break;
            }

            case "sh_chubby": {
                const cheek = Math.exp(
                    -Math.pow(
                        (y + 0.24) / 0.42,
                        2
                    )
                );

                nx *= 1 + 0.075 * cheek;
                nz *= 1 + 0.035 * cheek;

                break;
            }

            case "sh_frank": {
                const p = 6.0;

                const norm = Math.pow(
                    Math.pow(Math.abs(x), p) +
                    Math.pow(Math.abs(y), p) +
                    Math.pow(Math.abs(z), p),
                    1 / p
                );

                const k = norm > 0.00001
                    ? 0.34 + 0.66 / norm
                    : 1;

                nx *= k * 0.94;
                ny *= k * 0.96;
                nz *= k * 0.94;

                /*
                 * 각진 이마, 평평한 정수리.
                 * 피부색은 변경하지 않음.
                 */

                if (ny > 0.80) {
                    ny = 0.80 +
                        (ny - 0.80) * 0.50;
                }

                if (ny < -0.55) {
                    nx *= 1.035;
                }

                break;
            }
        }

        return [
            nx * shape.sx,
            ny * shape.sy,
            nz * shape.sz
        ];
    }

    FACE.warpHead = warpHead;

    function deformGeometry(
        geometry,
        shapeId
    ) {
        const pos = geometry.attributes.position;

        for (let i = 0; i < pos.count; i++) {
            const p = warpHead(
                shapeId,
                pos.getX(i),
                pos.getY(i),
                pos.getZ(i)
            );

            pos.setXYZ(i, p[0], p[1], p[2]);
        }

        pos.needsUpdate = true;

        geometry.computeVertexNormals();
        geometry.computeBoundingBox();
        geometry.computeBoundingSphere();

        return geometry;
    }

    function pixelPoint(x, y) {
        return [
            (x / SIZE - 0.5) * R * 2,
            (0.5 - y / SIZE) * R * 2
        ];
    }

    function applyHeadShape(
        P, ch, ctx,
        shapeId
    ) {
        const shape =
            SHAPES[shapeId] || SHAPES.sh_round;

        const skinMesh =
            P.head.getObjectByName(
                "av2_head_skin"
            );

        if (!skinMesh) {
            throw new Error(
                "AV2 Part 5: av2_head_skin not found."
            );
        }

        ctx.headSkin = skinMesh;
        ctx.headShape = shapeId;

        ctx.headScale = {
            x: shape.sx,
            y: shape.sy,
            z: shape.sz
        };

        /*
         * 원본 공유 지오메트리는 변경하지 않습니다.
         * 얼굴형별 변형 지오메트리를 별도로 캐시합니다.
         */

        if (shapeId !== "sh_round") {
            const source = skinMesh.geometry;

            skinMesh.geometry = ctx.geo(
                "av2:p5:head:" +
                shapeId + ":" +
                source.uuid,
                () => deformGeometry(
                    source.clone(),
                    shapeId
                )
            );
        }

        /*
         * 원래 구체의 x, y 좌표를 변형된 얼굴 표면으로 변환.
         * depth는 얼굴 표면에서 +Z 방향으로 더하는 거리.
         */

        ctx.facePoint = function (
            x,
            y,
            depth = 0
        ) {
            let nx = x / R;
            let ny = y / R;

            const d = Math.sqrt(
                nx * nx + ny * ny
            );

            if (d > 0.985) {
                nx *= 0.985 / d;
                ny *= 0.985 / d;
            }

            const nz = Math.sqrt(
                Math.max(
                    0.00001,
                    1 - nx * nx - ny * ny
                )
            );

            const p = warpHead(
                shapeId,
                nx, ny, nz
            );

            return [
                p[0] * R,
                p[1] * R,
                p[2] * R + depth
            ];
        };

        ctx.facePixel = function (
            x, y,
            depth = 0
        ) {
            const p = pixelPoint(x, y);

            return ctx.facePoint(
                p[0],
                p[1],
                depth
            );
        };

        /*
         * 실제 헤어 생성 직전/직후 자식 목록으로
         * 헤어와 의상의 머리 부착물을 구분합니다.
         */

        const beforeHair =
            ctx.p5BeforeHair ||
            new Set(P.head.children);

        const hairNodes =
            P.head.children.filter(node => {
                return !beforeHair.has(node);
            });

        const hairGroup = ctx.group(
            P.head,
            0, 0, 0,
            "av2_hair_adjustment"
        );

        hairNodes.forEach(node => {
            hairGroup.add(node);
        });

        hairGroup.scale.set(
            shape.hair[0],
            shape.hair[1],
            shape.hair[2]
        );

        ctx.hairLayer = hairGroup;
        ctx.hairNodes = hairNodes;
        P.hairLayer = hairGroup;
    }

    Object.keys(SHAPES).forEach(id => {
        SLOT.shape[id] = function (
            P, ch, ctx
        ) {
            applyHeadShape(
                P, ch, ctx, id
            );
        };
    });

    /* ====================================================================
       03. EARS — 4 TYPES

       원래 Part 1 귀 메쉬를 제거하고 재구성합니다.

       ctx.earAnchors:
       이후 귀걸이 및 피어싱 슬롯에서 사용할 위치 정보.
       ==================================================================== */

    function createEars(
        P, ch, ctx,
        type
    ) {
        const originals =
            ctx.p5BaseHead || [];

        originals.forEach(node => {
            if (
                node !== ctx.headSkin &&
                node.parent === P.head &&
                node.isMesh
            ) {
                P.head.remove(node);
            }
        });

        const layer = ctx.wear(
            "ears",
            "head"
        );

        ctx.earAnchors = Object.create(null);

        const outer = ctx.skin;

        const inner = ctx.mix(
            ctx.skin,
            "#C88179",
            0.37
        );

        const shape =
            SHAPES[ctx.headShape] ||
            SHAPES.sh_round;

        let size = 1;

        if (type === "ear_big") {
            size = 1.35;
        }

        if (type === "ear_small") {
            size = 0.70;
        }

        const earX =
            Math.abs(
                warpHead(
                    ctx.headShape,
                    0.98, -0.11, 0.08
                )[0] * R
            ) - 0.014;

        [-1, 1].forEach(s => {
            const side =
                s < 0 ? "L" : "R";

            const earY =
                -0.052 * shape.sy;

            const group = ctx.group(
                layer,
                s * earX,
                earY,
                0.015,
                "av2_ear_" + side
            );

            if (type === "ear_elf") {
                const shell = ctx.patch(
                    group,
                    outer,
                    [
                        [-0.035, -0.091],
                        [ 0.045, -0.112],
                        [ 0.133, -0.067],
                        [ 0.209,  0.039],
                        [ 0.277,  0.185],
                        [ 0.135,  0.116],
                        [ 0.035,  0.086],
                        [-0.032,  0.025]
                    ],
                    0, 0, 0.015,
                    0.055
                );

                shell.scale.x = s;

                const inset = ctx.patch(
                    group,
                    inner,
                    [
                        [0.016, -0.055],
                        [0.075, -0.062],
                        [0.144,  0.018],
                        [0.218,  0.130],
                        [0.087,  0.065],
                        [0.022,  0.017]
                    ],
                    0, 0, 0.074,
                    0
                );

                inset.scale.x = s;

                ctx.ell(
                    group,
                    outer,
                    s * 0.028,
                    -0.041,
                    0.010,
                    0.080,
                    0.086,
                    0.068,
                    8, 5
                );

                ctx.earAnchors[side] = {
                    x: s * (earX + 0.065),
                    y: earY - 0.080,
                    z: 0.094,
                    tip: [
                        s * (earX + 0.25),
                        earY + 0.16,
                        0.055
                    ]
                };

                return;
            }

            const ear = ctx.ell(
                group,
                outer,
                s * 0.010,
                0,
                0,
                0.104 * size,
                0.139 * size,
                0.087 * size,
                10, 6
            );

            ear.rotation.z = -s * 0.13;

            const inside = ctx.ell(
                group,
                inner,
                s * 0.044 * size,
                0,
                0.065 * size,
                0.045 * size,
                0.080 * size,
                0.019 * size,
                8, 4
            );

            inside.rotation.z = -s * 0.13;

            ctx.earAnchors[side] = {
                x: s * (
                    earX + 0.045 * size
                ),
                y: earY - 0.092 * size,
                z: 0.015 + 0.080 * size,
                tip: [
                    s * (
                        earX + 0.075 * size
                    ),
                    earY + 0.095 * size,
                    0.015
                ]
            };
        });

        P.earAnchors = ctx.earAnchors;
    }

    [
        "ear_basic",
        "ear_elf",
        "ear_big",
        "ear_small"
    ].forEach(id => {
        SLOT.ears[id] = function (
            P, ch, ctx
        ) {
            createEars(
                P, ch, ctx, id
            );
        };
    });

    /* ====================================================================
       04. EYE PAINTERS — 11 TYPES

       기본 스타일:
       짙은 갈색 외곽선, 유리알 같은 눈동자,
       두 개의 하이라이트, 둥근 눈썹.
       여성은 바깥쪽 속눈썹을 추가합니다.

       모든 눈은 512x512 얼굴 캔버스에 그립니다.
       ==================================================================== */

    const EYES = FACE.eyes =
        Object.create(null);

    const EYE_X = [176, 336];
    const EYE_Y = 252;

    const INK = "#49322E";
    const DARK = "#2A2022";
    const LIP = "#985F61";

    function eyebrow(
        g, x, y,
        side,
        style = "normal"
    ) {
        if (style === "cool") {
            curve(g, INK, 6, p => {
                p.moveTo(
                    x - 22,
                    y - side * 6
                );

                p.quadraticCurveTo(
                    x,
                    y - 6,
                    x + 22,
                    y + side * 7
                );
            });

            return;
        }

        if (style === "sad") {
            curve(g, INK, 5, p => {
                p.moveTo(
                    x - 21,
                    y + side * 6
                );

                p.quadraticCurveTo(
                    x,
                    y - 9,
                    x + 21,
                    y - side * 5
                );
            });

            return;
        }

        curve(g, INK, 5.5, p => {
            p.moveTo(x - 18, y + 4);

            p.quadraticCurveTo(
                x,
                y - 10,
                x + 18,
                y + 4
            );
        });
    }

    function lashes(
        g,
        side,
        rx, ry
    ) {
        const x = side * rx * 0.76;
        const y = -ry * 0.65;

        curve(g, DARK, 4, p => {
            p.moveTo(x, y);

            p.quadraticCurveTo(
                x + side * 9,
                y - 2,
                x + side * 13,
                y - 11
            );
        });

        curve(g, DARK, 3, p => {
            p.moveTo(
                side * rx * 0.92,
                -ry * 0.37
            );

            p.quadraticCurveTo(
                side * (rx + 7),
                -ry * 0.43,
                side * (rx + 10),
                -ry * 0.59
            );
        });
    }

    function eyeCore(
        g,
        x, y,
        side,
        ctx,
        options = {}
    ) {
        const rx = options.rx || 25;
        const ry = options.ry || 32;

        const iris =
            options.iris ||
            ctx.hex(ctx.ch.eye);

        g.save();

        g.translate(x, y);
        g.rotate(options.tilt || 0);

        if (options.sleepy) {
            g.save();

            g.beginPath();
            g.rect(
                -rx - 7,
                -ry * 0.05,
                rx * 2 + 14,
                ry * 1.4
            );

            g.clip();
        }

        ellipse(
            g,
            0, 0,
            rx, ry,
            DARK
        );

        const gradient =
            g.createLinearGradient(
                0, -ry,
                0, ry
            );

        gradient.addColorStop(
            0,
            ctx.shade(iris, -0.55)
        );

        gradient.addColorStop(
            0.48,
            iris
        );

        gradient.addColorStop(
            1,
            ctx.shade(iris, 0.48)
        );

        ellipse(
            g,
            0, 2,
            rx * 0.83,
            ry * 0.82,
            gradient
        );

        if (options.symbol === "star") {
            star(
                g,
                0, 2,
                rx * 0.72,
                rx * 0.34,
                "#FFE67B"
            );
        } else if (
            options.symbol === "heart"
        ) {
            heart(
                g,
                0, 3,
                rx * 0.66,
                "#FF648F"
            );
        } else {
            ellipse(
                g,
                0, -2,
                rx * 0.54,
                ry * 0.62,
                DARK
            );
        }

        /*
         * 상단 주광 반사.
         */

        ellipse(
            g,
            -rx * 0.29,
            -ry * 0.36,
            rx * 0.31,
            ry * 0.23,
            "#FFFFFF"
        );

        /*
         * 하단 보조 반사.
         */

        ellipse(
            g,
            rx * 0.31,
            ry * 0.38,
            rx * 0.15,
            ry * 0.11,
            "#FFF4DC"
        );

        if (options.sparkle) {
            star(
                g,
                rx * 0.33,
                -ry * 0.26,
                9,
                2.9,
                "#FFFFFF",
                4
            );

            star(
                g,
                -rx * 0.27,
                ry * 0.51,
                5,
                1.8,
                "#FFE9AD",
                4
            );

            ellipse(
                g,
                0,
                ry * 0.61,
                rx * 0.22,
                3,
                "#FFF0B3"
            );
        }

        if (options.sleepy) {
            g.restore();

            curve(g, DARK, 7, p => {
                p.moveTo(
                    -rx - 2,
                    -ry * 0.05
                );

                p.quadraticCurveTo(
                    0,
                    ry * 0.08,
                    rx + 2,
                    -ry * 0.05
                );
            });
        }

        if (ctx.female && !options.sleepy) {
            lashes(
                g,
                side,
                rx, ry
            );
        }

        g.restore();
    }

    function happyEye(
        g, x, y,
        side,
        ctx,
        wink = false
    ) {
        curve(g, DARK, 7.5, p => {
            p.moveTo(x - 24, y + 9);

            p.quadraticCurveTo(
                x,
                y - (wink ? 18 : 28),
                x + 24,
                y + 9
            );
        });

        if (ctx.female) {
            const ex = x + side * 23;

            curve(g, DARK, 4, p => {
                p.moveTo(ex, y + 8);

                p.lineTo(
                    ex + side * 11,
                    y - 1
                );
            });
        }
    }

    function eachEye(painter) {
        return function (g, ctx) {
            EYE_X.forEach((x, i) => {
                painter(
                    g,
                    x,
                    EYE_Y,
                    i === 0 ? -1 : 1,
                    ctx,
                    i
                );
            });
        };
    }

    // 01. 기본 눈

    EYES.eye_basic = eachEye(
        (g, x, y, s, ctx) => {
            eyebrow(g, x, y - 54, s);

            eyeCore(
                g, x, y, s, ctx,
                {
                    rx: 24,
                    ry: 30
                }
            );
        }
    );

    // 02. 초롱초롱한 큰 눈

    EYES.eye_big = eachEye(
        (g, x, y, s, ctx) => {
            eyebrow(g, x, y - 65, s);

            eyeCore(
                g, x, y, s, ctx,
                {
                    rx: 32,
                    ry: 40,
                    sparkle: true
                }
            );
        }
    );

    // 03. 졸린 눈

    EYES.eye_sleepy = eachEye(
        (g, x, y, s, ctx) => {
            eyebrow(
                g,
                x, y - 46,
                s,
                "sad"
            );

            eyeCore(
                g, x, y + 4, s, ctx,
                {
                    rx: 27,
                    ry: 29,
                    sleepy: true
                }
            );

            curve(
                g,
                "rgba(134,92,100,0.30)",
                4,
                p => {
                    p.moveTo(
                        x - 17,
                        y + 41
                    );

                    p.quadraticCurveTo(
                        x,
                        y + 45,
                        x + 15,
                        y + 39
                    );
                }
            );
        }
    );

    // 04. 날카로운 눈

    EYES.eye_cool = eachEye(
        (g, x, y, s, ctx) => {
            eyebrow(
                g,
                x, y - 47,
                s,
                "cool"
            );

            eyeCore(
                g, x, y, s, ctx,
                {
                    rx: 30,
                    ry: 22,
                    tilt: -s * 0.20
                }
            );

            curve(g, DARK, 6, p => {
                p.moveTo(
                    x - 29,
                    y - 13 - s * 5
                );

                p.lineTo(
                    x + 29,
                    y - 13 + s * 5
                );
            });
        }
    );

    // 05. 웃는 눈

    EYES.eye_happy = eachEye(
        (g, x, y, s, ctx) => {
            eyebrow(g, x, y - 47, s);

            happyEye(
                g, x, y,
                s, ctx
            );
        }
    );

    // 06. 윙크

    EYES.eye_wink = eachEye(
        (g, x, y, s, ctx, i) => {
            eyebrow(g, x, y - 53, s);

            if (i === 0) {
                happyEye(
                    g, x, y,
                    s, ctx,
                    true
                );
            } else {
                eyeCore(
                    g, x, y, s, ctx,
                    {
                        rx: 28,
                        ry: 35
                    }
                );
            }
        }
    );

    // 07. 점 눈

    EYES.eye_dot = eachEye(
        (g, x, y, s) => {
            eyebrow(g, x, y - 40, s);

            ellipse(
                g,
                x, y,
                12, 16,
                DARK
            );

            ellipse(
                g,
                x - 3,
                y - 5,
                3.5, 4,
                "#FFFFFF"
            );
        }
    );

    // 08. 별 눈

    EYES.eye_star = eachEye(
        (g, x, y, s, ctx) => {
            eyebrow(g, x, y - 60, s);

            eyeCore(
                g, x, y, s, ctx,
                {
                    rx: 30,
                    ry: 36,
                    symbol: "star"
                }
            );
        }
    );

    // 09. 하트 눈

    EYES.eye_heart = eachEye(
        (g, x, y, s, ctx) => {
            eyebrow(g, x, y - 60, s);

            eyeCore(
                g, x, y, s, ctx,
                {
                    rx: 31,
                    ry: 35,
                    iris: "#C64C78",
                    symbol: "heart"
                }
            );
        }
    );

    // 10. 아이돌 반짝 눈

    EYES.eye_sparkle = eachEye(
        (g, x, y, s, ctx) => {
            eyebrow(g, x, y - 64, s);

            eyeCore(
                g, x, y, s, ctx,
                {
                    rx: 31,
                    ry: 39,
                    sparkle: true
                }
            );

            star(
                g,
                x + s * 42,
                y - 28,
                9,
                3,
                "#FFE8B1",
                4
            );
        }
    );

    // 11. 사이버 레드 눈

    EYES.eye_glow = eachEye(
        (g, x, y, s, ctx) => {
            eyebrow(
                g,
                x, y - 47,
                s,
                "cool"
            );

            const glow =
                g.createRadialGradient(
                    x, y, 5,
                    x, y, 44
                );

            glow.addColorStop(
                0,
                "rgba(255,45,63,0.80)"
            );

            glow.addColorStop(
                1,
                "rgba(255,45,63,0)"
            );

            ellipse(
                g,
                x, y,
                44, 38,
                glow
            );

            eyeCore(
                g, x, y, s, ctx,
                {
                    rx: 30,
                    ry: 23,
                    tilt: -s * 0.13,
                    iris: "#FF263F"
                }
            );

            ellipse(
                g,
                x, y,
                8, 16,
                "#FFDDD5"
            );

            line(
                g,
                "#FF485B",
                3,
                [
                    [x - 39, y + 23],
                    [x - 31, y + 30],
                    [x - 18, y + 30]
                ]
            );
        }
    );

    Object.keys(EYES).forEach(id => {
        SLOT.eyes[id] = function (
            P, ch, ctx
        ) {
            ctx.faceSelection.eyes = id;
        };
    });

    /* ====================================================================
       05. MOUTH PAINTERS — 11 TYPES
       ==================================================================== */

    const MOUTHS = FACE.mouth =
        Object.create(null);

    const MX = 256;
    const MY = 341;

    function mouthOpen(
        g,
        x, y,
        rx, ry,
        options = {}
    ) {
        g.save();

        g.translate(x, y);

        g.beginPath();

        g.moveTo(-rx, -ry * 0.35);

        g.quadraticCurveTo(
            0,
            -ry * 0.63,
            rx,
            -ry * 0.35
        );

        g.bezierCurveTo(
            rx * 0.92,
            ry * 1.15,
            -rx * 0.92,
            ry * 1.15,
            -rx,
            -ry * 0.35
        );

        g.closePath();

        g.fillStyle = "#592D39";
        g.fill();

        g.strokeStyle = LIP;
        g.lineWidth = 3;
        g.stroke();

        g.clip();

        if (options.teeth) {
            filledPath(
                g,
                "#FFF9E9",
                p => {
                    p.moveTo(
                        -rx,
                        -ry
                    );

                    p.lineTo(rx, -ry);

                    p.lineTo(
                        rx * 0.83,
                        ry * 0.04
                    );

                    p.quadraticCurveTo(
                        0,
                        ry * 0.18,
                        -rx * 0.83,
                        ry * 0.04
                    );
                }
            );
        }

        if (options.tongue) {
            ellipse(
                g,
                0,
                ry * 0.75,
                rx * 0.60,
                ry * 0.48,
                "#F58A9F"
            );
        }

        g.restore();
    }

    // 01. 기본 미소

    MOUTHS.m_smile = function (g) {
        curve(g, LIP, 5.5, p => {
            p.moveTo(MX - 22, MY - 3);

            p.quadraticCurveTo(
                MX,
                MY + 18,
                MX + 22,
                MY - 3
            );
        });
    };

    // 02. 활짝 웃음

    MOUTHS.m_grin = function (g) {
        mouthOpen(
            g,
            MX, MY,
            43, 28,
            {
                teeth: true,
                tongue: true
            }
        );
    };

    // 03. 놀란 입

    MOUTHS.m_o = function (g) {
        ellipse(
            g,
            MX, MY,
            19, 25,
            "#693542",
            LIP, 3
        );

        ellipse(
            g,
            MX, MY + 13,
            10, 6,
            "#E995A0"
        );
    };

    // 04. 고양이 입

    MOUTHS.m_cat = function (g) {
        curve(g, LIP, 5.5, p => {
            p.moveTo(MX - 29, MY - 5);

            p.quadraticCurveTo(
                MX - 17,
                MY + 19,
                MX,
                MY + 1
            );

            p.quadraticCurveTo(
                MX + 17,
                MY + 19,
                MX + 29,
                MY - 5
            );
        });
    };

    // 05. 무표정

    MOUTHS.m_flat = function (g) {
        curve(g, LIP, 5, p => {
            p.moveTo(MX - 21, MY + 1);

            p.quadraticCurveTo(
                MX,
                MY - 1,
                MX + 21,
                MY + 1
            );
        });
    };

    // 06. 메롱

    MOUTHS.m_tongue = function (g) {
        mouthOpen(
            g,
            MX, MY - 3,
            35, 15,
            {
                teeth: true
            }
        );

        filledPath(
            g,
            "#F58AA0",
            p => {
                p.moveTo(
                    MX + 1,
                    MY + 1
                );

                p.lineTo(
                    MX + 29,
                    MY + 2
                );

                p.bezierCurveTo(
                    MX + 31,
                    MY + 39,
                    MX - 3,
                    MY + 43,
                    MX + 1,
                    MY + 1
                );
            },
            "#C86A80",
            2.5
        );

        curve(
            g,
            "#DB7189",
            2.5,
            p => {
                p.moveTo(
                    MX + 15,
                    MY + 7
                );

                p.lineTo(
                    MX + 14,
                    MY + 23
                );
            }
        );
    };

    // 07. 시무룩

    MOUTHS.m_sad = function (g) {
        curve(g, LIP, 5.5, p => {
            p.moveTo(MX - 23, MY + 8);

            p.quadraticCurveTo(
                MX,
                MY - 19,
                MX + 23,
                MY + 8
            );
        });
    };

    // 08. 뽀뽀

    MOUTHS.m_kiss = function (g) {
        filledPath(
            g,
            "#CB7587",
            p => {
                p.moveTo(MX - 20, MY);

                p.quadraticCurveTo(
                    MX - 8,
                    MY - 20,
                    MX,
                    MY - 7
                );

                p.quadraticCurveTo(
                    MX + 12,
                    MY - 18,
                    MX + 21,
                    MY
                );

                p.quadraticCurveTo(
                    MX,
                    MY + 23,
                    MX - 20,
                    MY
                );
            }
        );

        curve(g, "#9F4C63", 3, p => {
            p.moveTo(MX - 14, MY);

            p.quadraticCurveTo(
                MX,
                MY - 3,
                MX + 14,
                MY
            );
        });

        ellipse(
            g,
            MX - 5,
            MY - 7,
            5, 2.5,
            "#F5AAB5"
        );
    };

    // 09. 덧니

    MOUTHS.m_fang = function (g) {
        mouthOpen(
            g,
            MX, MY,
            34, 20,
            {
                tongue: true
            }
        );

        filledPath(
            g,
            "#FFF9EC",
            p => {
                p.moveTo(MX + 8, MY - 8);
                p.lineTo(MX + 24, MY - 7);
                p.lineTo(MX + 14, MY + 13);
            }
        );
    };

    // 10. 충격

    MOUTHS.m_shock = function (g) {
        filledPath(
            g,
            "#59303C",
            p => {
                p.moveTo(MX - 29, MY - 9);

                p.lineTo(MX - 13, MY - 17);
                p.lineTo(MX, MY - 11);
                p.lineTo(MX + 16, MY - 18);
                p.lineTo(MX + 29, MY - 8);

                p.quadraticCurveTo(
                    MX + 26,
                    MY + 36,
                    MX,
                    MY + 29
                );

                p.quadraticCurveTo(
                    MX - 27,
                    MY + 36,
                    MX - 29,
                    MY - 9
                );
            },
            LIP,
            3
        );

        ellipse(
            g,
            MX,
            MY + 18,
            15, 8,
            "#ED91A0"
        );
    };

    // 11. 뱀파이어 송곳니

    MOUTHS.m_vampire = function (g) {
        mouthOpen(
            g,
            MX, MY,
            40, 24,
            {
                tongue: true
            }
        );

        [-1, 1].forEach(s => {
            filledPath(
                g,
                "#FFF9E9",
                p => {
                    p.moveTo(
                        MX + s * 9,
                        MY - 10
                    );

                    p.lineTo(
                        MX + s * 29,
                        MY - 8
                    );

                    p.lineTo(
                        MX + s * 19,
                        MY + 19
                    );
                }
            );
        });
    };

    Object.keys(MOUTHS).forEach(id => {
        SLOT.mouth[id] = function (
            P, ch, ctx
        ) {
            ctx.faceSelection.mouth = id;
        };
    });

    /* ====================================================================
       06. FACE MAKEUP / TEXTURE DETAILS
       ==================================================================== */

    function paintClownBase(g) {
        EYE_X.forEach(x => {
            ellipse(
                g,
                x,
                247,
                44, 51,
                "rgba(255,250,244,0.94)"
            );

            filledPath(
                g,
                "#448CBF",
                p => {
                    p.moveTo(x, 171);
                    p.lineTo(x - 16, 216);
                    p.lineTo(x + 16, 216);
                }
            );

            filledPath(
                g,
                "#448CBF",
                p => {
                    p.moveTo(x - 15, 277);
                    p.lineTo(x + 15, 277);
                    p.lineTo(x, 319);
                }
            );
        });

        ellipse(
            g,
            149, 325,
            22, 13,
            "#EF8C99"
        );

        ellipse(
            g,
            363, 325,
            22, 13,
            "#EF8C99"
        );
    }

    function paintStitch(g) {
        curve(g, "#795251", 4, p => {
            p.moveTo(367, 289);

            p.quadraticCurveTo(
                382,
                313,
                393,
                344
            );
        });

        for (let i = 0; i < 5; i++) {
            const x = 369 + i * 5;
            const y = 296 + i * 10;

            line(
                g,
                "#795251",
                3.6,
                [
                    [x - 9, y + 3],
                    [x + 8, y - 4]
                ]
            );
        }
    }

    function paintShy(g) {
        [-1, 1].forEach(s => {
            const cx = 256 + s * 121;

            softBlush(
                g,
                cx,
                316,
                47, 28,
                0.64
            );

            for (let i = 0; i < 4; i++) {
                const x = cx - 21 + i * 13;

                line(
                    g,
                    "rgba(199,83,113,0.73)",
                    3,
                    [
                        [x + 4, 305],
                        [x - 3, 323]
                    ]
                );
            }
        });
    }

    function paintStarSticker(g) {
        g.save();

        g.translate(373, 317);
        g.rotate(0.23);

        star(
            g,
            0, 0,
            24, 11,
            "#E5AA42"
        );

        star(
            g,
            0, -1,
            19, 9,
            "#FFE184"
        );

        star(
            g,
            -5, -6,
            6, 2,
            "#FFFBE8",
            4
        );

        g.restore();

        star(
            g,
            398, 297,
            7, 2.5,
            "#F7C96B",
            4
        );
    }

    /* ====================================================================
       07. FACE TEXTURE CACHE

       AV2.faceTexture(ch, eq) -> THREE.CanvasTexture

       선택된 눈, 입, 코, 표정, 얼굴 꾸밈 및 성별 조합을 캐시.
       얼굴형은 지오메트리에서 처리하므로 텍스처 키에 포함하지 않음.
       ==================================================================== */

    AV2.faceTexture = function (
        ch,
        eq,
        sourceCtx
    ) {
        ch = normalizedCharacter(ch);
        eq = normalizedEquipment(eq);

        const ctx = sourceCtx ||
            AV2.createContext(
                ch, eq, {}
            );

        /*
         * 텍스처 제작에 필요한 색상과 성별을
         * 명시적으로 전달합니다.
         *
         * 기존 ctx.ch 객체는 수정하지 않습니다.
         */

        const paintCtx = Object.create(ctx);

        paintCtx.ch = ch;
        paintCtx.female = ch.g === "f";

        const key = "av2:p5:face:" +
            JSON.stringify([
                ctx.hex(ch.eye),
                eq.eyes,
                eq.mouth,
                eq.nose,
                eq.expr,
                eq.face,
                ch.g
            ]);

        const texture = ctx.tex(
            key,
            function (g, w, h) {
                g.clearRect(0, 0, w, h);

                g.lineCap = "round";
                g.lineJoin = "round";

                const mummy =
                    eq.face === "face_mummy";

                if (!mummy) {
                    const strong =
                        eq.face === "face_blush";

                    softBlush(
                        g,
                        134, 309,
                        40, 25,
                        strong ? 0.66 : 0.23
                    );

                    softBlush(
                        g,
                        378, 309,
                        40, 25,
                        strong ? 0.66 : 0.23
                    );
                }

                if (eq.face === "face_clown") {
                    paintClownBase(g);
                }

                const eyePainter =
                    EYES[eq.eyes] ||
                    EYES.eye_basic;

                eyePainter(g, paintCtx);

                /*
                 * 미라 붕대에 가려진 입은 그리지 않습니다.
                 */

                if (!mummy) {
                    const mouthPainter =
                        MOUTHS[eq.mouth] ||
                        MOUTHS.m_smile;

                    mouthPainter(
                        g,
                        paintCtx
                    );
                }

                if (
                    eq.face === "face_star"
                ) {
                    paintStarSticker(g);
                }

                if (
                    eq.expr === "ex_shy"
                ) {
                    paintShy(g);
                }

                if (
                    eq.expr === "ex_stitch"
                ) {
                    paintStitch(g);
                }
            },
            SIZE,
            SIZE
        );

        /*
         * Part 1 ctx.tex의 기본 RepeatWrapping은
         * 의상 패턴에 맞춘 설정입니다.
         * 얼굴 텍스처만 ClampToEdgeWrapping으로 변경합니다.
         */

        if (
            texture.wrapS !==
            T.ClampToEdgeWrapping
        ) {
            texture.wrapS =
                T.ClampToEdgeWrapping;

            texture.needsUpdate = true;
        }

        return texture;
    };

    /* ====================================================================
       08. FACE SURFACE MESH

       Part 1 머리 구체:
       SphereGeometry(1, 24, 16), scale 0.55

       동일한 각도 분할 간격을 사용하는 앞면 구면 패치:
       phi step   = PI / 12
       theta step = PI / 16

       기존 피부와 동일한 정점 위치를 사용하여
       얼굴 데칼이 피부 내부로 들어가는 현상을 최소화합니다.

       약 192 triangles.
       ==================================================================== */

    function faceGeometry(ctx) {
        const id =
            ctx.headShape || "sh_round";

        return ctx.geo(
            "av2:p5:face-surface:" + id,
            () => {
                const geo =
                    new T.SphereGeometry(
                        1,
                        8,
                        12,
                        PI / 6,
                        PI * 2 / 3,
                        PI / 8,
                        PI * 3 / 4
                    );

                const pos =
                    geo.attributes.position;

                const uv =
                    geo.attributes.uv;

                /*
                 * 기본 위경도 UV 대신 +Z 정면 투영 UV.
                 * 캔버스에 그린 눈과 입의 비율을 유지합니다.
                 */

                for (
                    let i = 0;
                    i < pos.count;
                    i++
                ) {
                    const x = pos.getX(i);
                    const y = pos.getY(i);
                    const z = pos.getZ(i);

                    uv.setXY(
                        i,
                        0.5 + x * 0.5,
                        0.5 + y * 0.5
                    );

                    const p = warpHead(
                        id, x, y, z
                    );

                    pos.setXYZ(
                        i,
                        p[0],
                        p[1],
                        p[2]
                    );
                }

                pos.needsUpdate = true;
                uv.needsUpdate = true;

                geo.computeVertexNormals();
                geo.computeBoundingSphere();

                return geo;
            }
        );
    }

    function glowEyeTexture(ctx) {
        return ctx.tex(
            "av2:p5:glow-eyes",
            g => {
                EYE_X.forEach((x, i) => {
                    const s =
                        i === 0 ? -1 : 1;

                    g.save();

                    g.translate(x, EYE_Y);
                    g.rotate(-s * 0.13);

                    const gradient =
                        g.createRadialGradient(
                            0, 0, 1,
                            0, 0, 17
                        );

                    gradient.addColorStop(
                        0,
                        "rgba(255,235,226,0.96)"
                    );

                    gradient.addColorStop(
                        0.35,
                        "rgba(255,69,81,0.83)"
                    );

                    gradient.addColorStop(
                        1,
                        "rgba(255,32,57,0)"
                    );

                    ellipse(
                        g,
                        0, 0,
                        17, 18,
                        gradient
                    );

                    ellipse(
                        g,
                        0, 0,
                        3.8, 12,
                        "#FFF2E8"
                    );

                    g.restore();
                });
            },
            SIZE,
            SIZE
        );
    }

    function basicMaterial(
        ctx,
        key,
        params
    ) {
        const cacheKey =
            "av2:p5:basic:" +
            key + ":" +
            (ctx.gold ? "gold" : "normal");

        if (
            !CACHE.materials.has(cacheKey)
        ) {
            const mat =
                new T.MeshBasicMaterial(
                    params
                );

            mat.userData.av2Cached = true;

            CACHE.materials.set(
                cacheKey,
                mat
            );
        }

        return CACHE.materials.get(
            cacheKey
        );
    }

    function buildFaceSurface(
        P, ch, ctx
    ) {
        const eq = Object.assign(
            {},
            ctx.eq,
            ctx.faceSelection
        );

        const texture =
            AV2.faceTexture(
                ch, eq, ctx
            );

        const mat = ctx.mat(
            "#FFFFFF",
            {
                map: texture,
                transparent: true,
                opacity: 1,
                alphaTest: 0.015,
                depthWrite: false,
                polygonOffset: true,
                polygonOffsetFactor: -2,
                polygonOffsetUnits: -2
            }
        );

        const mesh = ctx.mesh(
            P.head,
            faceGeometry(ctx),
            mat,
            0, 0, 0
        );

        mesh.name = "av2_face_surface";
        mesh.scale.setScalar(R + 0.0045);

        /*
         * 투명한 얼굴 데칼은 피부보다 뒤에 렌더링.
         */

        mesh.renderOrder = 3;

        P.face = mesh;
        ctx.faceMesh = mesh;

        if (
            eq.eyes === "eye_glow" &&
            !ctx.gold
        ) {
            const map =
                glowEyeTexture(ctx);

            const glowMat = basicMaterial(
                ctx,
                "cyber-eye:" + map.uuid,
                {
                    color: "#FFFFFF",
                    map,
                    transparent: true,
                    depthWrite: false,
                    alphaTest: 0.01,
                    blending:
                        T.AdditiveBlending,
                    polygonOffset: true,
                    polygonOffsetFactor: -3,
                    polygonOffsetUnits: -3
                }
            );

            const glow = ctx.mesh(
                P.head,
                faceGeometry(ctx),
                glowMat,
                0, 0, 0
            );

            glow.scale.setScalar(
                R + 0.0065
            );

            glow.name =
                "av2_cyber_eye_emission";

            glow.renderOrder = 4;
        }

        return mesh;
    }

    /* ====================================================================
       09. NOSES — 6 TYPES

       코는 실제 입체 모델로 제작합니다.
       얼굴형에 관계없이 피부 앞면에 정확하게 부착합니다.
       ==================================================================== */

    function noseLayer(ctx) {
        return ctx.wear(
            "nose",
            "head"
        );
    }

    function nosePosition(ctx) {
        return ctx.facePoint(
            0,
            -0.089,
            0.008
        );
    }

    function noseAllowed(ctx) {
        return (
            ctx.eq.face !== "face_mask" &&
            ctx.eq.face !== "face_mummy" &&
            ctx.eq.face !== "face_clown"
        );
    }

    // 01. 기본 코

    SLOT.nose.n_basic = function (
        P, ch, ctx
    ) {
        if (!noseAllowed(ctx)) {
            return;
        }

        const p = nosePosition(ctx);

        ctx.ell(
            noseLayer(ctx),
            ctx.mix(
                ctx.skin,
                "#D7A086",
                0.19
            ),
            p[0], p[1], p[2],
            0.032,
            0.027,
            0.027,
            8, 5
        );
    };

    // 02. 동글 코

    SLOT.nose.n_round = function (
        P, ch, ctx
    ) {
        if (!noseAllowed(ctx)) {
            return;
        }

        const p = nosePosition(ctx);

        ctx.ell(
            noseLayer(ctx),
            ctx.mix(
                ctx.skin,
                "#E0A388",
                0.21
            ),
            p[0],
            p[1],
            p[2] + 0.007,
            0.052,
            0.046,
            0.044,
            10, 6
        );
    };

    // 03. 점 두 개 코

    SLOT.nose.n_dot = function (
        P, ch, ctx
    ) {
        if (!noseAllowed(ctx)) {
            return;
        }

        [-1, 1].forEach(s => {
            const p = ctx.facePoint(
                s * 0.022,
                -0.101,
                0.004
            );

            ctx.ell(
                noseLayer(ctx),
                ctx.shade(
                    ctx.skin,
                    -0.33
                ),
                p[0], p[1], p[2],
                0.012,
                0.009,
                0.005,
                6, 4
            );
        });
    };

    // 공통 루돌프 / 피에로 코.

    function redNose(
        parent,
        ctx,
        radius
    ) {
        const p = nosePosition(ctx);

        const nose = ctx.ell(
            parent,
            "#DC3048",
            p[0],
            p[1],
            p[2] + 0.024,
            radius,
            radius * 0.94,
            radius * 0.83,
            12, 8,
            {
                phong: true,
                shine: 95,
                specular: "#FFD9CF",
                emissive: "#4A080C",
                emissiveIntensity: 0.20
            }
        );

        ctx.ell(
            parent,
            "#FFE0D4",
            p[0] - radius * 0.28,
            p[1] + radius * 0.30,
            p[2] + radius * 0.81,
            radius * 0.20,
            radius * 0.11,
            radius * 0.035,
            8, 4
        ).rotation.z = 0.35;

        return nose;
    }

    // 04. 루돌프 코

    SLOT.nose.n_red = function (
        P, ch, ctx
    ) {
        if (!noseAllowed(ctx)) {
            return;
        }

        redNose(
            noseLayer(ctx),
            ctx,
            0.069
        );
    };

    // 05. 돼지 코

    SLOT.nose.n_pig = function (
        P, ch, ctx
    ) {
        if (!noseAllowed(ctx)) {
            return;
        }

        const parent = noseLayer(ctx);
        const p = nosePosition(ctx);

        const z = p[2] + 0.025;

        ctx.ell(
            parent,
            "#EDA0AC",
            p[0],
            p[1],
            z,
            0.102,
            0.069,
            0.055,
            12, 7
        );

        ctx.ell(
            parent,
            "#F6B4BB",
            p[0],
            p[1] + 0.005,
            z + 0.033,
            0.083,
            0.051,
            0.027,
            10, 6
        );

        [-1, 1].forEach(s => {
            const hole = ctx.ell(
                parent,
                "#AA5B73",
                p[0] + s * 0.037,
                p[1],
                z + 0.058,
                0.016,
                0.023,
                0.005,
                8, 4
            );

            hole.rotation.z =
                -s * 0.16;
        });
    };

    // 06. 코 없음

    SLOT.nose.n_none = noop;

    /* ====================================================================
       10. EXPRESSION EFFECTS — 11 TYPES

       OS 이모지 대신 직접 그린 CanvasTexture 사용.
       표현 및 색상이 운영체제에 따라 달라지지 않습니다.

       떠 있는 효과는 THREE.Sprite를 사용하여
       카메라 방향에서 항상 또렷하게 표시합니다.
       ==================================================================== */

    const EXPRESSION_PAINTERS =
        FACE.expressions =
            Object.create(null);

    function droplet(
        g,
        x, y,
        size,
        color,
        highlight
    ) {
        g.save();

        g.translate(x, y);
        g.scale(size, size);

        filledPath(
            g,
            color,
            p => {
                p.moveTo(0, -1);

                p.bezierCurveTo(
                    0.22, -0.36,
                    0.83, 0.19,
                    0.76, 0.52
                );

                p.bezierCurveTo(
                    0.67, 1.19,
                    -0.67, 1.19,
                    -0.76, 0.52
                );

                p.bezierCurveTo(
                    -0.83, 0.19,
                    -0.22, -0.36,
                    0, -1
                );
            },
            "#438AB9",
            0.075
        );

        ellipse(
            g,
            -0.25, 0.25,
            0.15, 0.32,
            highlight
        );

        g.restore();
    }

    // 식은땀

    EXPRESSION_PAINTERS.ex_sweat =
        function (g) {
            droplet(
                g,
                65, 65,
                43,
                "#62C7F3",
                "#E5FAFF"
            );
        };

    // 빡침

    EXPRESSION_PAINTERS.ex_angry =
        function (g) {
            g.save();

            g.translate(64, 64);

            for (let i = 0; i < 4; i++) {
                g.rotate(PI / 2);

                curve(
                    g,
                    "#D94450",
                    12,
                    p => {
                        p.moveTo(-39, -17);

                        p.quadraticCurveTo(
                            -8, -19,
                            -17, -44
                        );
                    }
                );

                curve(
                    g,
                    "#FF8E84",
                    3,
                    p => {
                        p.moveTo(-38, -19);

                        p.quadraticCurveTo(
                            -15, -21,
                            -20, -41
                        );
                    }
                );
            }

            g.restore();
        };

    // 두근두근

    EXPRESSION_PAINTERS.ex_heart =
        function (g) {
            heart(
                g,
                48, 78,
                31,
                "#F55B8D"
            );

            heart(
                g,
                91, 32,
                20,
                "#FF9CB8"
            );

            ellipse(
                g,
                36, 61,
                7, 4,
                "#FFD1DF"
            );

            star(
                g,
                96, 87,
                11, 3.5,
                "#FFC8D9",
                4
            );
        };

    // 졸림

    EXPRESSION_PAINTERS.ex_zzz =
        function (g) {
            g.font =
                "900 62px sans-serif";

            g.fillStyle = "#6298D9";
            g.fillText("Z", 9, 108);

            g.font =
                "900 45px sans-serif";

            g.fillStyle = "#83B2EC";
            g.fillText("z", 60, 61);

            g.font =
                "900 31px sans-serif";

            g.fillStyle = "#A9D1F4";
            g.fillText("z", 96, 27);
        };

    // 물음표

    EXPRESSION_PAINTERS.ex_question =
        function (g) {
            g.font =
                "900 108px sans-serif";

            g.textAlign = "center";
            g.textBaseline = "middle";

            g.strokeStyle = "#7758B8";
            g.lineWidth = 8;

            g.strokeText("?", 64, 67);

            g.fillStyle = "#C4A6F3";
            g.fillText("?", 64, 67);

            star(
                g,
                107, 24,
                10, 3,
                "#EDDFFF",
                4
            );
        };

    // 아이디어 전구

    EXPRESSION_PAINTERS.ex_idea =
        function (g) {
            for (let i = 0; i < 7; i++) {
                const a =
                    PI + i * PI / 6;

                line(
                    g,
                    "#F2B93E",
                    4,
                    [
                        [
                            64 + Math.cos(a) * 45,
                            49 + Math.sin(a) * 45
                        ],
                        [
                            64 + Math.cos(a) * 54,
                            49 + Math.sin(a) * 54
                        ]
                    ]
                );
            }

            filledPath(
                g,
                "#FFDB66",
                p => {
                    p.moveTo(45, 86);

                    p.bezierCurveTo(
                        43, 69,
                        29, 62,
                        29, 46
                    );

                    p.bezierCurveTo(
                        29, 3,
                        99, 3,
                        99, 46
                    );

                    p.bezierCurveTo(
                        99, 62,
                        85, 69,
                        83, 86
                    );
                },
                "#D49A38",
                3
            );

            ellipse(
                g,
                46, 35,
                9, 14,
                "#FFF6BF"
            );

            line(
                g,
                "#C58F3E",
                3,
                [
                    [54, 84],
                    [50, 53],
                    [58, 58],
                    [64, 49],
                    [70, 58],
                    [78, 53],
                    [74, 84]
                ]
            );

            roundedRectPath(
                g,
                45, 85,
                38, 24,
                5
            );

            g.fillStyle = "#959DAA";
            g.fill();

            [91, 98].forEach(y => {
                line(
                    g,
                    "#626C7D",
                    3,
                    [
                        [48, y],
                        [80, y]
                    ]
                );
            });

            ellipse(
                g,
                64, 108,
                12, 5,
                "#606B7B"
            );
        };

    // 눈물

    EXPRESSION_PAINTERS.ex_tear =
        function (g) {
            droplet(
                g,
                64, 64,
                45,
                "#79D7FF",
                "#F0FDFF"
            );
        };

    // 반짝반짝

    EXPRESSION_PAINTERS.ex_star =
        function (g) {
            star(
                g,
                46, 65,
                35, 11,
                "#FFE08B",
                4
            );

            star(
                g,
                92, 28,
                21, 6,
                "#FFF4B8",
                4
            );

            star(
                g,
                100, 96,
                17, 5,
                "#F5BD59",
                4
            );

            star(
                g,
                43, 60,
                11, 3,
                "#FFFFFF",
                4
            );
        };

    function expressionSprite(
        P, ctx,
        id,
        x, y, z,
        width,
        height
    ) {
        const painter =
            EXPRESSION_PAINTERS[id];

        if (!painter) {
            return null;
        }

        const texture = ctx.tex(
            "av2:p5:expression:" + id,
            painter,
            128,
            128
        );

        const key =
            "av2:p5:expression-material:" +
            texture.uuid +
            ":" + ctx.gold;

        if (!CACHE.materials.has(key)) {
            const mat =
                new T.SpriteMaterial({
                    map: texture,
                    color: ctx.gold
                        ? "#FFE0A2"
                        : "#FFFFFF",
                    transparent: true,
                    depthTest: true,
                    depthWrite: false,
                    alphaTest: 0.015,
                    sizeAttenuation: true
                });

            mat.userData.av2Cached =
                true;

            CACHE.materials.set(
                key,
                mat
            );
        }

        const sprite = new T.Sprite(
            CACHE.materials.get(key)
        );

        sprite.name =
            "av2_expression_" + id;

        sprite.position.set(x, y, z);

        sprite.scale.set(
            width,
            height,
            1
        );

        sprite.renderOrder = 6;

        ctx.wear(
            "expr",
            "head"
        ).add(sprite);

        return sprite;
    }

    SLOT.expr.ex_none = noop;

    SLOT.expr.ex_sweat = function (
        P, ch, ctx
    ) {
        expressionSprite(
            P, ctx,
            "ex_sweat",
            0.47, 0.24, 0.49,
            0.19, 0.24
        );
    };

    SLOT.expr.ex_angry = function (
        P, ch, ctx
    ) {
        expressionSprite(
            P, ctx,
            "ex_angry",
            0.46, 0.44, 0.45,
            0.26, 0.26
        );
    };

    SLOT.expr.ex_heart = function (
        P, ch, ctx
    ) {
        expressionSprite(
            P, ctx,
            "ex_heart",
            0.57, 0.27, 0.36,
            0.38, 0.38
        );
    };

    SLOT.expr.ex_zzz = function (
        P, ch, ctx
    ) {
        expressionSprite(
            P, ctx,
            "ex_zzz",
            0.61, 0.51, 0.23,
            0.40, 0.40
        );
    };

    SLOT.expr.ex_question = function (
        P, ch, ctx
    ) {
        expressionSprite(
            P, ctx,
            "ex_question",
            0.59, 0.49, 0.25,
            0.31, 0.35
        );
    };

    SLOT.expr.ex_idea = function (
        P, ch, ctx
    ) {
        expressionSprite(
            P, ctx,
            "ex_idea",
            0.57, 0.57, 0.24,
            0.35, 0.40
        );
    };

    SLOT.expr.ex_tear = function (
        P, ch, ctx
    ) {
        const p = ctx.facePoint(
            0.216,
            -0.137,
            0.036
        );

        expressionSprite(
            P, ctx,
            "ex_tear",
            p[0],
            p[1],
            p[2],
            0.094, 0.138
        );
    };

    SLOT.expr.ex_star = function (
        P, ch, ctx
    ) {
        expressionSprite(
            P, ctx,
            "ex_star",
            0.59, 0.20, 0.35,
            0.34, 0.34
        );
    };

    /*
     * 부끄러움과 꿰맨 자국은 이미 얼굴 텍스처에 포함됩니다.
     * 추가 메쉬를 생성하지 않습니다.
     */

    SLOT.expr.ex_shy = noop;
    SLOT.expr.ex_stitch = noop;

    /* ====================================================================
       11. CURVED FACE ATTACHMENT UTILITIES

       얼굴을 따라 휘어진 종이, 마스크 등 제작.
       별도 지오메트리 캐시 사용.
       ==================================================================== */

    function curvedPanel(
        ctx,
        parent,
        color,
        bounds,
        options = {}
    ) {
        const cols = options.cols || 8;
        const rows = options.rows || 5;

        const offset =
            options.offset == null
                ? 0.018
                : options.offset;

        const bulge =
            options.bulge || 0;

        const tilt =
            options.tilt || 0;

        const key =
            "av2:p5:curved-panel:" +
            JSON.stringify([
                ctx.headShape,
                bounds,
                cols,
                rows,
                offset,
                bulge,
                tilt
            ]);

        const geo = ctx.geo(
            key,
            () => {
                const positions = [];
                const uvs = [];
                const indices = [];

                const cx =
                    (bounds.left +
                    bounds.right) / 2;

                const cy =
                    (bounds.top +
                    bounds.bottom) / 2;

                for (
                    let j = 0;
                    j <= rows;
                    j++
                ) {
                    const v = j / rows;

                    for (
                        let i = 0;
                        i <= cols;
                        i++
                    ) {
                        const u = i / cols;

                        const x =
                            bounds.left +
                            (
                                bounds.right -
                                bounds.left
                            ) * u;

                        const y =
                            bounds.top +
                            (
                                bounds.bottom -
                                bounds.top
                            ) * v;

                        const dx = x - cx;
                        const dy = y - cy;

                        const px =
                            cx +
                            dx * Math.cos(tilt) -
                            dy * Math.sin(tilt);

                        const py =
                            cy +
                            dx * Math.sin(tilt) +
                            dy * Math.cos(tilt);

                        const depth =
                            offset +
                            Math.sin(PI * u) *
                            Math.sin(PI * v) *
                            bulge;

                        const p =
                            ctx.facePoint(
                                px, py, depth
                            );

                        positions.push(
                            p[0], p[1], p[2]
                        );

                        uvs.push(u, 1 - v);
                    }
                }

                for (
                    let j = 0;
                    j < rows;
                    j++
                ) {
                    for (
                        let i = 0;
                        i < cols;
                        i++
                    ) {
                        const a =
                            j * (cols + 1) + i;

                        const b = a + 1;
                        const c = a + cols + 1;
                        const d = c + 1;

                        indices.push(
                            a, c, b,
                            b, c, d
                        );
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

        return ctx.mesh(
            parent,
            geo,
            color,
            0, 0, 0,
            options.material || {}
        );
    }

    FACE.curvedPanel = curvedPanel;

    /* ====================================================================
       12. GLASSES UTILITIES

       Part 5의 face_glasses / face_sun / face_mono용.
       Part 7의 glasses 슬롯에서도 재사용할 수 있습니다.
       ==================================================================== */

    function roundedShape(
        shape,
        w, h,
        radius
    ) {
        const x = w / 2;
        const y = h / 2;

        const r = Math.min(
            radius, x, y
        );

        shape.moveTo(-x + r, -y);

        shape.lineTo(x - r, -y);

        shape.quadraticCurveTo(
            x, -y,
            x, -y + r
        );

        shape.lineTo(x, y - r);

        shape.quadraticCurveTo(
            x, y,
            x - r, y
        );

        shape.lineTo(-x + r, y);

        shape.quadraticCurveTo(
            -x, y,
            -x, y - r
        );

        shape.lineTo(-x, -y + r);

        shape.quadraticCurveTo(
            -x, -y,
            -x + r, -y
        );

        shape.closePath();

        return shape;
    }

    function frameGeometry(
        ctx,
        w, h,
        radius,
        thickness,
        depth
    ) {
        const key =
            "av2:p5:glasses-frame:" +
            JSON.stringify([
                w, h,
                radius,
                thickness,
                depth
            ]);

        return ctx.geo(
            key,
            () => {
                const shape =
                    roundedShape(
                        new T.Shape(),
                        w, h, radius
                    );

                const hole =
                    roundedShape(
                        new T.Path(),
                        w - thickness * 2,
                        h - thickness * 2,
                        Math.max(
                            0.008,
                            radius - thickness
                        )
                    );

                shape.holes.push(hole);

                const geometry =
                    new T.ExtrudeGeometry(
                        shape,
                        {
                            depth,
                            steps: 1,
                            curveSegments: 3,
                            bevelEnabled: false
                        }
                    );

                geometry.translate(
                    0, 0, -depth / 2
                );

                return geometry;
            }
        );
    }

    function lensGeometry(
        ctx,
        w, h,
        radius
    ) {
        return ctx.geo(
            "av2:p5:lens:" +
            JSON.stringify([
                w, h, radius
            ]),
            () => new T.ShapeGeometry(
                roundedShape(
                    new T.Shape(),
                    w, h, radius
                ),
                5
            )
        );
    }

    FACE.frameGeometry = frameGeometry;
    FACE.lensGeometry = lensGeometry;

    function glassesBlocked(ctx) {
        const id = ctx.eq.glasses;

        /*
         * Part 7의 별도 안경이 실제로 구현되고
         * 장착된 경우 별도 안경을 우선합니다.
         */

        return (
            id != null &&
            id !== "gl_none" &&
            !!lookup(SLOT.glasses, id)
        );
    }

    function makeGlasses(
        P, ctx,
        type
    ) {
        const parent = ctx.wear(
            "face",
            "head"
        );

        const sun = type === "sun";

        const eyeX = 0.172;
        const eyeY = 0.008;

        const w = sun ? 0.303 : 0.283;
        const h = sun ? 0.220 : 0.222;

        const radius =
            sun ? 0.064 : 0.058;

        const thickness =
            sun ? 0.022 : 0.024;

        const frameColor =
            sun ? "#292326" : "#34272A";

        const frontZ =
            ctx.facePoint(
                0, eyeY, 0.039
            )[2];

        const frameCenters = [];

        [-1, 1].forEach(s => {
            const anchor = ctx.facePoint(
                s * eyeX,
                eyeY,
                0.035
            );

            const group = ctx.group(
                parent,
                anchor[0],
                anchor[1],
                frontZ,
                "av2_glasses_lens"
            );

            group.rotation.y =
                s * 0.11;

            group.scale.set(
                ctx.headScale.x,
                ctx.headScale.y,
                1
            );

            const frame = ctx.mesh(
                group,
                frameGeometry(
                    ctx,
                    w, h,
                    radius,
                    thickness,
                    0.027
                ),
                frameColor,
                0, 0, 0,
                {
                    phong: true,
                    shine: 46,
                    specular: "#B7A9A4"
                }
            );

            frame.name =
                "av2_glasses_frame";

            if (sun) {
                ctx.mesh(
                    group,
                    lensGeometry(
                        ctx,
                        w - thickness,
                        h - thickness,
                        radius - 0.005
                    ),
                    "#26313C",
                    0, 0, 0.004,
                    {
                        phong: true,
                        shine: 95,
                        specular: "#A9BDCE",
                        side: T.DoubleSide
                    }
                );

                /*
                 * 선글라스의 세련된 반사광.
                 */

                ctx.patch(
                    group,
                    "#8196A6",
                    [
                        [-0.10, 0.068],
                        [-0.06, 0.074],
                        [ 0.05, -0.038],
                        [ 0.023, -0.061]
                    ],
                    0, 0, 0.007,
                    0,
                    {
                        transparent: true,
                        opacity: 0.37,
                        depthWrite: false
                    }
                );

                ctx.box(
                    group,
                    "#DDB86F",
                    s * (
                        w / 2 - 0.018
                    ),
                    0.040,
                    0.020,
                    0.030,
                    0.011,
                    0.009,
                    {
                        shine: 65
                    }
                );
            }

            const outerX =
                anchor[0] +
                s * w * 0.48 *
                ctx.headScale.x;

            const ear =
                ctx.earAnchors[
                    s < 0 ? "L" : "R"
                ];

            ctx.tube(
                parent,
                frameColor,
                [
                    [
                        outerX,
                        anchor[1] + 0.04,
                        frontZ - 0.015
                    ],
                    [
                        s * 0.435 *
                            ctx.headScale.x,
                        anchor[1] + 0.023,
                        0.34 *
                            ctx.headScale.z
                    ],
                    [
                        ear.x,
                        ear.y + 0.13,
                        ear.z - 0.02
                    ]
                ],
                sun ? 0.017 : 0.013,
                7, 5
            );

            frameCenters.push([
                anchor[0],
                anchor[1],
                frontZ
            ]);
        });

        ctx.tube(
            parent,
            frameColor,
            [
                [
                    frameCenters[0][0] +
                        w * 0.45 *
                        ctx.headScale.x,
                    frameCenters[0][1] + 0.01,
                    frontZ
                ],
                [
                    0,
                    0.044 *
                        ctx.headScale.y,
                    frontZ + 0.009
                ],
                [
                    frameCenters[1][0] -
                        w * 0.45 *
                        ctx.headScale.x,
                    frameCenters[1][1] + 0.01,
                    frontZ
                ]
            ],
            0.013,
            6, 5
        );
    }

    FACE.makeGlasses = makeGlasses;

    /* ====================================================================
       13. FACE DECORATION — 11 TYPES
       ==================================================================== */

    // 01. 얼굴 꾸밈 없음

    SLOT.face.face_none = noop;

    // 02. 볼터치 — 얼굴 텍스처 사용

    SLOT.face.face_blush = noop;

    // 03. 뿔테 안경

    SLOT.face.face_glasses = function (
        P, ch, ctx
    ) {
        if (glassesBlocked(ctx)) {
            return;
        }

        makeGlasses(
            P, ctx,
            "normal"
        );
    };

    // 04. 명품 스타일 선글라스

    SLOT.face.face_sun = function (
        P, ch, ctx
    ) {
        if (glassesBlocked(ctx)) {
            return;
        }

        makeGlasses(
            P, ctx,
            "sun"
        );
    };

    /* --------------------------------------------------------------------
       05. 산타 수염

       둥근 볼륨이 연결된 수염.
       콧수염, 양쪽 볼, 중앙 턱수염을 구분.
       -------------------------------------------------------------------- */

    SLOT.face.face_beard = function (
        P, ch, ctx
    ) {
        const parent = ctx.wear(
            "face",
            "head"
        );

        const white = "#F8F3E6";
        const light = "#FFFCF4";
        const shadow = "#E3DDD2";

        const p = ctx.facePoint(
            0, -0.275, 0.060
        );

        const center = ctx.ell(
            parent,
            white,
            p[0],
            p[1] - 0.052,
            p[2],
            0.254 *
                ctx.headScale.x,
            0.245,
            0.123,
            12, 8
        );

        center.rotation.x = -0.13;

        [-1, 1].forEach(s => {
            const side = ctx.facePoint(
                s * 0.238,
                -0.205,
                0.038
            );

            const beardSide = ctx.ell(
                parent,
                white,
                side[0],
                side[1],
                side[2],
                0.101,
                0.153,
                0.090,
                10, 6
            );

            beardSide.rotation.z =
                s * 0.40;

            const moustache =
                ctx.facePoint(
                    s * 0.095,
                    -0.145,
                    0.083
                );

            const m = ctx.ell(
                parent,
                light,
                moustache[0],
                moustache[1],
                moustache[2],
                0.125,
                0.062,
                0.060,
                10, 6
            );

            m.rotation.z =
                s * 0.27;

            const curl = ctx.ell(
                parent,
                shadow,
                s * 0.125,
                p[1] - 0.154,
                p[2] + 0.036,
                0.106,
                0.108,
                0.069,
                8, 5
            );

            curl.rotation.z =
                -s * 0.23;
        });

        ctx.ell(
            parent,
            light,
            0,
            p[1] - 0.165,
            p[2] + 0.067,
            0.126,
            0.120,
            0.080,
            10, 6
        );

        /*
         * 정돈된 수염 결.
         */

        [-1, 1].forEach(s => {
            ctx.tube(
                parent,
                "#ECE6DA",
                [
                    [
                        s * 0.075,
                        p[1] - 0.045,
                        p[2] + 0.108
                    ],
                    [
                        s * 0.065,
                        p[1] - 0.115,
                        p[2] + 0.126
                    ],
                    [
                        s * 0.029,
                        p[1] - 0.205,
                        p[2] + 0.115
                    ]
                ],
                0.008,
                5, 4
            );
        });
    };

    /* --------------------------------------------------------------------
       06. 강시 부적
       곡면 종이 + 붉은 문양 + 테두리 + 종이 결
       -------------------------------------------------------------------- */

    function talismanTexture(ctx) {
        return ctx.tex(
            "av2:p5:talisman",
            (g, w, h) => {
                const paper =
                    g.createLinearGradient(
                        0, 0, w, h
                    );

                paper.addColorStop(
                    0, "#F8D871"
                );

                paper.addColorStop(
                    0.40, "#FFE8A3"
                );

                paper.addColorStop(
                    1, "#DDB34D"
                );

                g.fillStyle = paper;
                g.fillRect(0, 0, w, h);

                ctx.grain(
                    g, w, h,
                    0.045, 61
                );

                g.strokeStyle = "#BD4C36";
                g.lineWidth = 3;

                g.strokeRect(
                    8, 9,
                    w - 16,
                    h - 18
                );

                g.strokeStyle =
                    "rgba(174,63,43,0.55)";

                g.lineWidth = 1.5;

                g.strokeRect(
                    14, 15,
                    w - 28,
                    h - 30
                );

                const red = "#B92E2D";
                const cx = w / 2;

                /*
                 * 직접 그린 부적 문양.
                 * CJK 폰트 설치 여부에 의존하지 않습니다.
                 */

                line(
                    g, red, 6,
                    [
                        [cx, 24],
                        [cx, 65]
                    ]
                );

                line(
                    g, red, 5,
                    [
                        [cx - 28, 40],
                        [cx + 28, 40]
                    ]
                );

                line(
                    g, red, 4,
                    [
                        [cx - 17, 53],
                        [cx + 17, 53]
                    ]
                );

                line(
                    g, red, 5,
                    [
                        [cx - 20, 67],
                        [cx, 82],
                        [cx + 20, 67]
                    ]
                );

                g.font =
                    "bold 36px serif";

                g.textAlign = "center";
                g.fillStyle = red;

                g.fillText("敕", cx, 119);
                g.fillText("令", cx, 157);

                line(
                    g, red, 4.5,
                    [
                        [cx, 164],
                        [cx, 219]
                    ]
                );

                line(
                    g, red, 4,
                    [
                        [cx - 25, 177],
                        [cx + 25, 177]
                    ]
                );

                line(
                    g, red, 4,
                    [
                        [cx - 17, 193],
                        [cx + 17, 193]
                    ]
                );

                line(
                    g, red, 4,
                    [
                        [cx - 24, 210],
                        [cx, 227],
                        [cx + 24, 210]
                    ]
                );

                ellipse(
                    g,
                    cx, h - 31,
                    10, 10,
                    null,
                    red,
                    3
                );
            },
            128,
            256
        );
    }

    SLOT.face.face_talisman = function (
        P, ch, ctx
    ) {
        const parent = ctx.wear(
            "face",
            "head"
        );

        const texture =
            talismanTexture(ctx);

        const mat = ctx.mat(
            "#FFFFFF",
            {
                map: texture,
                side: T.DoubleSide
            }
        );

        const paper = curvedPanel(
            ctx,
            parent,
            mat,
            {
                left: -0.079,
                right: 0.079,
                top: 0.402,
                bottom: 0.055
            },
            {
                cols: 3,
                rows: 9,
                offset: 0.067,
                bulge: 0.021,
                tilt: -0.075
            }
        );

        paper.name =
            "av2_talisman_paper";

        const p = ctx.facePoint(
            0.014,
            0.375,
            0.074
        );

        ctx.ell(
            parent,
            "#AE6741",
            p[0], p[1], p[2],
            0.022,
            0.014,
            0.010,
            8, 4
        );
    };

    /* --------------------------------------------------------------------
       07. 미라 붕대 얼굴

       머리 전체를 둘러싸는 붕대 텍스처.
       눈 부분만 투명하게 제거하여 피부와 눈을 보존합니다.
       -------------------------------------------------------------------- */

    function mummyTexture(ctx) {
        return ctx.tex(
            "av2:p5:mummy-wrap",
            (g, w, h) => {
                const colors = [
                    "#D5D0BD",
                    "#E4DECB",
                    "#EDE7D5",
                    "#DCD6C4",
                    "#F1EBDA",
                    "#D8D2BF"
                ];

                g.fillStyle = "#BDB6A5";

                g.fillRect(
                    0, 0, w, h
                );

                const bandH = 33;

                for (
                    let i = -1;
                    i <= 8;
                    i++
                ) {
                    const y = i * bandH;

                    g.beginPath();

                    for (
                        let x = 0;
                        x <= w;
                        x += 8
                    ) {
                        const wave =
                            Math.sin(
                                x / w * TAU +
                                i * 0.82
                            ) * 9;

                        if (x === 0) {
                            g.moveTo(
                                x,
                                y + wave
                            );
                        } else {
                            g.lineTo(
                                x,
                                y + wave
                            );
                        }
                    }

                    for (
                        let x = w;
                        x >= 0;
                        x -= 8
                    ) {
                        const wave =
                            Math.sin(
                                x / w * TAU +
                                i * 0.82
                            ) * 9;

                        g.lineTo(
                            x,
                            y + wave + bandH + 4
                        );
                    }

                    g.closePath();

                    g.fillStyle = colors[
                        (
                            i + colors.length * 2
                        ) % colors.length
                    ];

                    g.fill();

                    g.strokeStyle =
                        "rgba(117,105,86,0.38)";

                    g.lineWidth = 2;
                    g.stroke();
                }

                /*
                 * 붕대 직물 결.
                 */

                for (
                    let y = 0;
                    y < h;
                    y += 4
                ) {
                    g.strokeStyle =
                        "rgba(125,113,93,0.07)";

                    g.beginPath();
                    g.moveTo(0, y);
                    g.lineTo(w, y);
                    g.stroke();
                }

                ctx.grain(
                    g, w, h,
                    0.075, 208
                );

                /*
                 * SphereGeometry의 +Z 정면은 u = 0.25.
                 * 눈 주변의 붕대를 제거합니다.
                 */

                g.save();

                g.globalCompositeOperation =
                    "destination-out";

                roundedRectPath(
                    g,
                    w * 0.133,
                    h * 0.337,
                    w * 0.234,
                    h * 0.273,
                    16
                );

                g.fillStyle = "#000000";
                g.fill();

                g.restore();
            },
            512,
            256
        );
    }

    SLOT.face.face_mummy = function (
        P, ch, ctx
    ) {
        const parent = ctx.wear(
            "face",
            "head"
        );

        const texture =
            mummyTexture(ctx);

        const material = ctx.mat(
            "#FFFFFF",
            {
                map: texture,
                transparent: true,
                alphaTest: 0.12,
                depthWrite: true,
                polygonOffset: true,
                polygonOffsetFactor: -1,
                polygonOffsetUnits: -1
            }
        );

        const wrap = ctx.mesh(
            parent,
            ctx.headSkin.geometry,
            material,
            0, 0, 0
        );

        wrap.scale.setScalar(
            R + 0.002
        );

        wrap.name =
            "av2_mummy_bandage_shell";

        wrap.renderOrder = 2;

        /*
         * 붕대 아래 코의 작은 볼륨.
         */

        const nose = ctx.facePoint(
            0,
            -0.105,
            0.008
        );

        ctx.ell(
            parent,
            "#E2DCC9",
            nose[0],
            nose[1],
            nose[2],
            0.046,
            0.031,
            0.027,
            8, 5
        );
    };

    /* --------------------------------------------------------------------
       08. 피에로 분장
       눈 분장 및 볼터치는 얼굴 텍스처.
       빨간 코는 입체 메쉬.
       -------------------------------------------------------------------- */

    SLOT.face.face_clown = function (
        P, ch, ctx
    ) {
        redNose(
            ctx.wear(
                "face",
                "head"
            ),
            ctx,
            0.078
        );
    };

    /* --------------------------------------------------------------------
       09. 마스크

       얼굴 곡면에 맞춘 마스크 본체.
       윗단 철심, 가로 주름, 귀걸이 끈.
       -------------------------------------------------------------------- */

    function maskTexture(ctx) {
        return ctx.tex(
            "av2:p5:medical-mask",
            (g, w, h) => {
                g.clearRect(0, 0, w, h);

                roundedRectPath(
                    g,
                    4, 4,
                    w - 8,
                    h - 8,
                    14
                );

                g.save();
                g.clip();

                const gradient =
                    g.createLinearGradient(
                        0, 0, 0, h
                    );

                gradient.addColorStop(
                    0, "#E4F5F6"
                );

                gradient.addColorStop(
                    0.32, "#CDE9EC"
                );

                gradient.addColorStop(
                    1, "#B7DCE0"
                );

                g.fillStyle = gradient;
                g.fillRect(0, 0, w, h);

                [42, 70, 98].forEach(y => {
                    const fold =
                        g.createLinearGradient(
                            0, y - 6,
                            0, y + 9
                        );

                    fold.addColorStop(
                        0,
                        "rgba(255,255,255,0.55)"
                    );

                    fold.addColorStop(
                        0.48,
                        "rgba(255,255,255,0.17)"
                    );

                    fold.addColorStop(
                        0.52,
                        "rgba(74,123,135,0.27)"
                    );

                    fold.addColorStop(
                        1,
                        "rgba(74,123,135,0)"
                    );

                    g.fillStyle = fold;

                    g.fillRect(
                        0,
                        y - 6,
                        w,
                        15
                    );
                });

                ctx.grain(
                    g, w, h,
                    0.035, 70
                );

                g.restore();

                roundedRectPath(
                    g,
                    5, 5,
                    w - 10,
                    h - 10,
                    13
                );

                g.strokeStyle = "#F0F7F5";
                g.lineWidth = 7;
                g.stroke();

                g.strokeStyle = "#8EB7C0";
                g.lineWidth = 1.2;

                g.setLineDash([3, 4]);

                roundedRectPath(
                    g,
                    12, 12,
                    w - 24,
                    h - 24,
                    9
                );

                g.stroke();
                g.setLineDash([]);

                line(
                    g,
                    "rgba(255,255,255,0.8)",
                    3,
                    [
                        [w * 0.28, 14],
                        [w * 0.72, 14]
                    ]
                );
            },
            256,
            128
        );
    }

    SLOT.face.face_mask = function (
        P, ch, ctx
    ) {
        const parent = ctx.wear(
            "face",
            "head"
        );

        const texture =
            maskTexture(ctx);

        const mat = ctx.mat(
            "#FFFFFF",
            {
                map: texture,
                transparent: true,
                alphaTest: 0.08,
                side: T.DoubleSide
            }
        );

        const mask = curvedPanel(
            ctx,
            parent,
            mat,
            {
                left: -0.285,
                right: 0.285,
                top: -0.059,
                bottom: -0.327
            },
            {
                cols: 10,
                rows: 6,
                offset: 0.021,
                bulge: 0.047
            }
        );

        mask.name =
            "av2_medical_mask";

        mask.renderOrder = 5;

        [-1, 1].forEach(s => {
            const a = ctx.facePoint(
                s * 0.274,
                -0.092,
                0.014
            );

            const b = ctx.facePoint(
                s * 0.274,
                -0.296,
                0.014
            );

            const ear =
                ctx.earAnchors[
                    s < 0 ? "L" : "R"
                ];

            ctx.tube(
                parent,
                "#F4F4ED",
                [
                    a,
                    [
                        s * 0.397 *
                            ctx.headScale.x,
                        -0.069,
                        0.365 *
                            ctx.headScale.z
                    ],
                    [
                        ear.x,
                        ear.y + 0.135,
                        ear.z - 0.014
                    ],
                    [
                        ear.x + s * 0.024,
                        ear.y + 0.049,
                        ear.z - 0.075
                    ],
                    [
                        ear.x,
                        ear.y - 0.015,
                        ear.z
                    ],
                    [
                        s * 0.405 *
                            ctx.headScale.x,
                        -0.214,
                        0.304 *
                            ctx.headScale.z
                    ],
                    b
                ],
                0.009,
                12, 5
            );
        });
    };

    // 10. 별 스티커 — 얼굴 텍스처 사용

    SLOT.face.face_star = noop;

    /* --------------------------------------------------------------------
       11. 외알 안경

       금테, 투명 렌즈, 체인, 귀 부착 부분.
       -------------------------------------------------------------------- */

    SLOT.face.face_mono = function (
        P, ch, ctx
    ) {
        if (glassesBlocked(ctx)) {
            return;
        }

        const parent = ctx.wear(
            "face",
            "head"
        );

        const p = ctx.facePoint(
            0.172,
            0.008,
            0.039
        );

        const gold = "#D6B25B";

        const group = ctx.group(
            parent,
            p[0], p[1], p[2],
            "av2_monocle"
        );

        const ring = ctx.torus(
            group,
            gold,
            0, 0, 0,
            0.123,
            0.012,
            5, 24,
            {
                phong: true,
                shine: 88,
                specular: "#FFF1BD"
            }
        );

        ring.scale.y = 1.06;

        const lensTex = ctx.tex(
            "av2:p5:monocle-lens",
            (g, w, h) => {
                const cx = w / 2;
                const cy = h / 2;

                g.clearRect(0, 0, w, h);

                ellipse(
                    g,
                    cx, cy,
                    w * 0.47,
                    h * 0.47,
                    "rgba(184,223,234,0.17)"
                );

                g.save();

                g.beginPath();

                g.arc(
                    cx, cy,
                    w * 0.47,
                    0, TAU
                );

                g.clip();

                line(
                    g,
                    "rgba(255,255,255,0.74)",
                    5,
                    [
                        [17, 40],
                        [41, 17]
                    ]
                );

                line(
                    g,
                    "rgba(255,255,255,0.32)",
                    3,
                    [
                        [22, 51],
                        [51, 22]
                    ]
                );

                g.restore();
            },
            128,
            128
        );

        const lens = ctx.mesh(
            group,
            ctx.geo(
                "av2:p5:monocle-plane",
                () => new T.PlaneGeometry(
                    0.247,
                    0.262
                )
            ),
            ctx.mat(
                "#FFFFFF",
                {
                    map: lensTex,
                    transparent: true,
                    depthWrite: false,
                    side: T.DoubleSide
                }
            ),
            0, 0, 0.006
        );

        lens.renderOrder = 5;

        const start = [
            p[0] + 0.100,
            p[1] - 0.080,
            p[2]
        ];

        const ear =
            ctx.earAnchors.R;

        const end = [
            ear.x,
            ear.y,
            ear.z + 0.016
        ];

        const chainCurve =
            new T.CatmullRomCurve3([
                new T.Vector3(...start),

                new T.Vector3(
                    p[0] + 0.157,
                    p[1] - 0.227,
                    p[2] - 0.031
                ),

                new T.Vector3(
                    0.440 *
                        ctx.headScale.x,
                    -0.240,
                    0.304 *
                        ctx.headScale.z
                ),

                new T.Vector3(...end)
            ]);

        const count = 11;

        for (
            let i = 0;
            i < count;
            i++
        ) {
            const t =
                i / (count - 1);

            const pos =
                chainCurve.getPoint(t);

            const tangent =
                chainCurve.getTangent(t);

            const link = ctx.torus(
                parent,
                gold,
                pos.x,
                pos.y,
                pos.z,
                0.014,
                0.0035,
                3, 7,
                {
                    shine: 70
                }
            );

            link.scale.y = 1.38;

            const angle = Math.atan2(
                tangent.y,
                tangent.x
            ) - PI / 2;

            link.rotation.z = angle;

            if (i % 2 === 1) {
                link.rotation.y =
                    PI * 0.43;
            }
        }

        ctx.sphere(
            parent,
            gold,
            end[0],
            end[1],
            end[2],
            0.014,
            6, 4
        );
    };

    /* ====================================================================
       14. FACE SELECTION & EQUIPMENT REGISTRY

       이후 Part 6~9에서는 SLOT에 함수만 등록하면 됩니다.

       AV2.SLOT.hat.hat_beanie = (P, ch, ctx) => {...}
       AV2.SLOT.band.hb_sprout = (P, ch, ctx) => {...}
       AV2.SLOT.wings.wg_angel = (P, ch, ctx) => {...}

       Part 5의 applyExtras가 자동으로 호출합니다.
       ==================================================================== */

    function dispatch(
        slot,
        P, ch, ctx
    ) {
        const registry = SLOT[slot];

        const requested =
            ctx.eq[slot];

        const id = resolve(
            slot,
            requested
        );

        const fn =
            lookup(registry, id);

        if (fn) {
            fn(P, ch, ctx);
        }

        return id;
    }

    AV2.applySlot = function (
        slot,
        id,
        P,
        ch,
        ctx
    ) {
        const registry = SLOT[slot];

        if (!registry) {
            return false;
        }

        const fn = lookup(
            registry,
            id
        );

        if (!fn) {
            return false;
        }

        fn(P, ch, ctx);

        return true;
    };

    AV2.applyExtras = function (
        P,
        ch,
        eq,
        ctx
    ) {
        if (
            !P ||
            !P.g ||
            !P.head ||
            !P.chest ||
            !P.body
        ) {
            throw new Error(
                "AV2.applyExtras: invalid character."
            );
        }

        if (!ctx) {
            throw new Error(
                "AV2.applyExtras requires build context."
            );
        }

        /*
         * 동일 캐릭터에서 중복 생성 방지.
         */

        if (
            P.g.userData.av2ExtrasApplied
        ) {
            return P;
        }

        ch = ch || ctx.ch;

        ctx.eq = Object.assign(
            {},
            ctx.eq || {},
            eq || {}
        );

        ctx.faceSelection = {
            eyes: "eye_basic",
            mouth: "m_smile"
        };

        const applied =
            Object.create(null);

        /*
         * 1. 얼굴형
         *
         * 피부 메쉬 변형 및 헤어 크기 조정.
         * 이후 모든 얼굴 장식이 ctx.facePoint 사용.
         */

        applied.shape = dispatch(
            "shape", P, ch, ctx
        );

        /*
         * 2. 귀
         *
         * 기존 귀 교체 후 피어싱 위치 저장.
         */

        applied.ears = dispatch(
            "ears", P, ch, ctx
        );

        /*
         * 3. 눈 및 입 선택
         */

        applied.eyes = dispatch(
            "eyes", P, ch, ctx
        );

        applied.mouth = dispatch(
            "mouth", P, ch, ctx
        );

        /*
         * 4. 얼굴 데칼 생성
         */

        buildFaceSurface(
            P, ch, ctx
        );

        /*
         * 5. 입체 코 및 얼굴 장식
         */

        applied.nose = dispatch(
            "nose", P, ch, ctx
        );

        applied.face = dispatch(
            "face", P, ch, ctx
        );

        /*
         * 6. 모자
         *
         * Part 6에서 구현.
         * ctx.hairLayer를 조절하거나 숨길 수 있습니다.
         */

        applied.hat = dispatch(
            "hat", P, ch, ctx
        );

        /*
         * 7. 머리띠, 안경, 피어싱, 몸 액세서리
         *
         * Part 7에서 구현.
         */

        applied.band = dispatch(
            "band", P, ch, ctx
        );

        applied.glasses = dispatch(
            "glasses", P, ch, ctx
        );

        applied.pierce = dispatch(
            "pierce", P, ch, ctx
        );

        applied.acc = dispatch(
            "acc", P, ch, ctx
        );

        /*
         * 8. 표정 효과
         *
         * 모자 및 얼굴 부착물 뒤에 생성.
         */

        applied.expr = dispatch(
            "expr", P, ch, ctx
        );

        /*
         * 9. 날개, 꼬리, 오라
         *
         * Part 8에서 구현.
         */

        applied.wings = dispatch(
            "wings", P, ch, ctx
        );

        applied.tail = dispatch(
            "tail", P, ch, ctx
        );

        applied.aura = dispatch(
            "aura", P, ch, ctx
        );

        /*
         * 10. 아티팩트 및 펫
         *
         * Part 9에서 구현.
         */

        applied.art = dispatch(
            "art", P, ch, ctx
        );

        applied.pet = dispatch(
            "pet", P, ch, ctx
        );

        /*
         * 기존 Part 1의 equipment 메타데이터 유지.
         */

        P.g.userData.equipment =
            Object.assign(
                {},
                P.g.userData.equipment || {},
                applied
            );

        P.g.userData.av2ExtrasApplied =
            true;

        P.g.userData.av2Version =
            AV2.VERSION ||
            "2.0-part5";

        P.g.updateMatrixWorld(true);

        return P;
    };

    /* ====================================================================
       15. AV2.BUILD REPLACEMENT

       원본 Part 1 build는 createContext를 클로저 안에서 호출하므로
       외부에서 AV2.createContext를 덮어써도 실제 ctx를 얻을 수 없습니다.

       원본 build의 의상 호출 시점:

           outfit(P, ch, ctx);

       이 호출을 동기적으로 감싸 원래 ctx를 전달받습니다.

       또한 원본의 hooks.face 및 hooks.extras에 null을 전달하여
       기존 얼굴과 액세서리 생성 코드가 실행되지 않도록 합니다.

       원본 build 종료 후 AV2.applyExtras를 직접 호출합니다.

       - 관절 및 P 반환 구조 유지
       - 원본 기본 체형 유지
       - 원본 하의 / 신발 / 양말 세트 규칙 유지
       - 원본 헤어 및 의상 함수 유지
       - 원본 gold 모드 유지
       - 실제 ctx 및 ctx.layers 재사용
       - 외부 hooks.face / hooks.extras 무시
       - Part 5 재실행 시 wrapper 중첩 방지
       ==================================================================== */

    const originalBuild =
        AV2._part5OriginalBuild ||
        AV2.build;

    if (
        typeof originalBuild !== "function"
    ) {
        throw new Error(
            "AV2 Part 5: AV2.build not found."
        );
    }

    AV2._part5OriginalBuild =
        originalBuild;

    AV2.build = function (
        ch,
        eq,
        hooks
    ) {
        eq = eq || {};
        hooks = hooks || {};

        /*
         * 호출자가 전달한 hooks 객체는 수정하지 않습니다.
         * gold 등 나머지 설정을 그대로 유지합니다.
         */

        const safeHooks =
            Object.assign(
                {},
                hooks,
                {
                    face: null,
                    extras: null
                }
            );

        /*
         * Part 1과 동일한 의상 선택 규칙.
         */

        const outfitId =
            lookup(
                AV2.OUTFIT,
                eq.outfit
            )
                ? eq.outfit
                : "out_tee";

        const originalOutfit =
            AV2.OUTFIT[outfitId];

        if (
            typeof originalOutfit !==
            "function"
        ) {
            throw new Error(
                "AV2 Part 5: missing outfit " +
                outfitId
            );
        }

        let actualContext = null;
        let result = null;

        /*
         * 의상 레지스트리를 일시적으로 감쌉니다.
         * build는 동기 함수이며 try/finally로 복구합니다.
         */

        AV2.OUTFIT[outfitId] =
            function (
                P,
                normalizedCh,
                ctx
            ) {
                actualContext = ctx;

                /*
                 * 이 시점에는 Part 1의 피부 구체와
                 * 기본 귀 4개가 이미 존재합니다.
                 *
                 * 의상에서 추가되는 헬멧이나 장식은
                 * 아직 생성되지 않았습니다.
                 */

                ctx.p5BaseHead =
                    P.head.children.slice();

                const value =
                    originalOutfit.call(
                        this,
                        P,
                        normalizedCh,
                        ctx
                    );

                /*
                 * 의상 생성 후, 헤어 생성 전.
                 * 이 목록과 최종 head.children을 비교하면
                 * 기존 의상의 머리 장식과 헤어를 구분할 수 있습니다.
                 */

                ctx.p5BeforeHair =
                    new Set(
                        P.head.children
                    );

                return value;
            };

        try {
            result = originalBuild.call(
                AV2,
                ch,
                eq,
                safeHooks
            );
        } finally {
            AV2.OUTFIT[outfitId] =
                originalOutfit;
        }

        if (
            !result ||
            !actualContext ||
            actualContext.P !== result
        ) {
            throw new Error(
                "AV2 Part 5: failed to capture build context."
            );
        }

        /*
         * 원래 createContext에서 정규화한
         * 실제 ch 및 ctx 사용.
         */

        AV2.applyExtras(
            result,
            actualContext.ch,
            eq,
            actualContext
        );

        return result;
    };

    /* ====================================================================
       16. DIAGNOSTICS & PUBLIC HELPERS
       ==================================================================== */

    AV2.FACE.eyeIds =
        Object.keys(EYES);

    AV2.FACE.mouthIds =
        Object.keys(MOUTHS);

    AV2.FACE.noseIds =
        Object.keys(SLOT.nose);

    AV2.FACE.earIds =
        Object.keys(SLOT.ears);

    AV2.FACE.shapeIds =
        Object.keys(SLOT.shape);

    AV2.FACE.expressionIds =
        Object.keys(SLOT.expr);

    AV2.FACE.decorationIds =
        Object.keys(SLOT.face);

    AV2.faceInventory = function () {
        return {
            eyes:
                AV2.FACE.eyeIds.slice(),

            mouth:
                AV2.FACE.mouthIds.slice(),

            nose:
                AV2.FACE.noseIds.slice(),

            ears:
                AV2.FACE.earIds.slice(),

            shape:
                AV2.FACE.shapeIds.slice(),

            expr:
                AV2.FACE.expressionIds.slice(),

            face:
                AV2.FACE.decorationIds.slice()
        };
    };

    AV2.slotInventory = function () {
        const inventory =
            Object.create(null);

        SLOT_NAMES.forEach(slot => {
            inventory[slot] =
                Object.keys(
                    SLOT[slot]
                ).filter(id => {
                    return typeof
                        SLOT[slot][id] ===
                        "function";
                });
        });

        return inventory;
    };

    AV2.VERSION = "2.0-part5";

    console.info(
        "[AV2] Part 5 loaded.",
        {
            eyes:
                Object.keys(SLOT.eyes).length,

            mouth:
                Object.keys(SLOT.mouth).length,

            nose:
                Object.keys(SLOT.nose).length,

            ears:
                Object.keys(SLOT.ears).length,

            shape:
                Object.keys(SLOT.shape).length,

            expr:
                Object.keys(SLOT.expr).length,

            face:
                Object.keys(SLOT.face).length,

            threeRevision:
                T.REVISION
        }
    );

})();

/* ========================================================================

   PART 5 IMPLEMENTATION CHECKLIST

   눈 11종
   [x] eye_basic
   [x] eye_big
   [x] eye_sleepy
   [x] eye_cool
   [x] eye_happy
   [x] eye_wink
   [x] eye_dot
   [x] eye_star
   [x] eye_heart
   [x] eye_sparkle
   [x] eye_glow

   입 11종
   [x] m_smile
   [x] m_grin
   [x] m_o
   [x] m_cat
   [x] m_flat
   [x] m_tongue
   [x] m_sad
   [x] m_kiss
   [x] m_fang
   [x] m_shock
   [x] m_vampire

   코 6종
   [x] n_basic
   [x] n_round
   [x] n_dot
   [x] n_red
   [x] n_pig
   [x] n_none

   귀 4종
   [x] ear_basic
   [x] ear_elf
   [x] ear_big
   [x] ear_small

   얼굴형 6종
   [x] sh_round
   [x] sh_oval
   [x] sh_square
   [x] sh_heart
   [x] sh_chubby
   [x] sh_frank

   표정 효과 11종
   [x] ex_none
   [x] ex_sweat
   [x] ex_angry
   [x] ex_heart
   [x] ex_zzz
   [x] ex_question
   [x] ex_idea
   [x] ex_tear
   [x] ex_star
   [x] ex_shy
   [x] ex_stitch

   얼굴 꾸밈 11종
   [x] face_none
   [x] face_blush
   [x] face_glasses
   [x] face_sun
   [x] face_beard
   [x] face_talisman
   [x] face_mummy
   [x] face_clown
   [x] face_mask
   [x] face_star
   [x] face_mono

   총 60개 얼굴 관련 슬롯 항목 등록.

   ------------------------------------------------------------------------
   사용 예시
   ------------------------------------------------------------------------

   const P = AV2.build(
       {
           g: "f",
           skin: "#F0C5A0",
           hair: "#483126",
           eye: "#557FAD",
           ht: 1,
           hs: 1
       },
       {
           hair: "hair_basic",
           outfit: "out_cardigan",

           eyes: "eye_sparkle",
           mouth: "m_cat",
           nose: "n_round",
           ears: "ear_elf",
           shape: "sh_chubby",
           expr: "ex_heart",
           face: "face_blush"
       },
       {
           gold: false
       }
   );

   scene.add(P.g);

   console.log(AV2.inspect(P));
   console.log(AV2.faceInventory());
   console.log(AV2.slotInventory());

   ------------------------------------------------------------------------
   이후 파트에서 재사용할 주요 API
   ------------------------------------------------------------------------

   AV2.SLOT
   AV2.FACE
   AV2.faceTexture(ch, eq)
   AV2.applyExtras(P, ch, eq, ctx)
   AV2.applySlot(slot, id, P, ch, ctx)

   ctx.facePoint(x, y, depth)
   ctx.facePixel(x, y, depth)
   ctx.headSkin
   ctx.headShape
   ctx.headScale
   ctx.faceMesh
   ctx.hairLayer
   ctx.hairNodes
   ctx.earAnchors.L
   ctx.earAnchors.R

   AV2.FACE.curvedPanel(...)
   AV2.FACE.frameGeometry(...)
   AV2.FACE.lensGeometry(...)

   NEXT — PART 6
   모자 26종 전체 구현.

   ======================================================================== */