/* ========================================================================
   월루 컴퍼니 — AV2 CHARACTER ENGINE
   PART 6 / 9 — HATS & HEADWEAR

   Three.js r128 전용
   외부 모델 / 이미지 / 라이브러리 사용 없음

   [구현 범위]
   모자 슬롯 26종 (hat_none 포함)

   01. hat_none       모자 없음
   02. hat_cat        고양이 귀 머리띠
   03. hat_beanie     니트 비니
   04. hat_headset    게이밍 헤드셋
   05. hat_crown      순금 왕관
   06. hat_elf        산타 요정 모자
   07. hat_pumpkin    호박 머리
   08. hat_jiangshi   강시 모자
   09. hat_gat        저승사자 갓
   10. hat_pirate     해적 선장 모자
   11. hat_dino       공룡 탈 모자
   12. hat_shark      상어 탈 모자
   13. hat_knight     기사 투구
   14. hat_chick      병아리 모자
   15. hat_party      파티 고깔
   16. hat_straw      밀짚모자
   17. hat_beret      베레모
   18. hat_grad       학사모
   19. hat_witch      마녀 모자
   20. hat_top        실크햇
   21. hat_viking     바이킹 투구
   22. hat_ribbon     리본 핀
   23. hat_santa      산타 모자
   24. hat_helmet     안전모
   25. hat_chef       셰프 모자
   26. hat_cap        야구모자

   [적용 방법]
   Part 1~5 코드 뒤에 그대로 이어 붙입니다.
   AV2.build를 다시 수정하지 않습니다.
   Part 5의 AV2.applyExtras가 자동으로 호출합니다.

   [디자인 방향]
   - 기존 캐릭터와 동일한 3D 장난감 피규어 스타일
   - 둥근 실루엣, 적당히 과장된 장식, 또렷한 색상
   - 정면뿐 아니라 측면과 후면에도 디테일 적용
   - 모자마다 서로 다른 입체 실루엣
   - 작은 반복 무늬는 캔버스 텍스처 활용

   [헤어 간섭 처리]
   - 일반 모자: 헤어 높이와 폭 조절
   - 머리띠 및 핀: 기존 헤어 최대한 유지
   - 아프로 / 모히칸 / 똥머리: 모자 형태에 따라 압축 또는 숨김
   - 전신 탈 형태의 모자 / 투구: 헤어 숨김
   - 얼굴형별 머리 크기에 맞춰 모자 크기 자동 조정

   [최적화]
   기존 ctx.geo / ctx.mat / ctx.tex 캐시 사용.
   CapsuleGeometry 및 Texture.userData에 의존하지 않음.
   반복 장식의 지오메트리와 재질 공유.

   실제 Part 2~4 소스 및 게임 렌더러는 제공되지 않았으므로
   16종 헤어와 모든 의상의 조합별 시각 검증은 별도로 필요합니다.
   기존 캐릭터의 삼각형 수가 이미 목표치를 초과하므로
   이번 파트만으로 전체 4,000 triangles를 보장하지 않습니다.

   ======================================================================== */

(function () {
    "use strict";

    const T = window.THREE;
    const AV2 = window.AV2;

    if (
        !T ||
        !AV2 ||
        !AV2.SLOT ||
        !AV2.SLOT.hat ||
        !AV2.FACE
    ) {
        throw new Error(
            "AV2 Part 6 requires Parts 1 through 5."
        );
    }

    const HAT = AV2.SLOT.hat;

    const PI = Math.PI;
    const TAU = PI * 2;
    const R = 0.55;

    const U = AV2.HAT_UTIL =
        AV2.HAT_UTIL || Object.create(null);

    const INFO = AV2.HAT_INFO =
        AV2.HAT_INFO || Object.create(null);

    /* ====================================================================
       01. BOUNDS / FITTING / HAIR MANAGEMENT
       ==================================================================== */

    function localBounds(root, visibleOnly = true) {
        const box = new T.Box3();

        box.makeEmpty();

        const identity = new T.Matrix4();

        function walk(node, parentMatrix) {
            if (visibleOnly && !node.visible) {
                return;
            }

            if (node.matrixAutoUpdate) {
                node.updateMatrix();
            }

            const matrix = new T.Matrix4()
                .multiplyMatrices(
                    parentMatrix,
                    node.matrix
                );

            if (node.isMesh && node.geometry) {
                const geometry = node.geometry;

                if (!geometry.boundingBox) {
                    geometry.computeBoundingBox();
                }

                if (geometry.boundingBox) {
                    const bounds =
                        geometry.boundingBox
                            .clone()
                            .applyMatrix4(matrix);

                    box.union(bounds);
                }
            }

            node.children.forEach(child => {
                walk(child, matrix);
            });
        }

        walk(root, identity);

        return box;
    }

    function headFit(ctx) {
        const skin = ctx.headSkin;

        if (!skin || !skin.geometry) {
            return {
                x: 1,
                y: 1,
                z: 1
            };
        }

        if (!skin.geometry.boundingBox) {
            skin.geometry.computeBoundingBox();
        }

        const b = skin.geometry.boundingBox;

        return {
            x: ctx.clamp(
                Math.max(
                    Math.abs(b.min.x),
                    Math.abs(b.max.x)
                ) * skin.scale.x / R,
                0.90,
                1.35
            ),

            y: ctx.clamp(
                Math.max(
                    Math.abs(b.min.y),
                    Math.abs(b.max.y)
                ) * skin.scale.y / R,
                0.90,
                1.35
            ),

            z: ctx.clamp(
                Math.max(
                    Math.abs(b.min.z),
                    Math.abs(b.max.z)
                ) * skin.scale.z / R,
                0.90,
                1.35
            )
        };
    }

    function manageHair(ctx, options = {}) {
        const layer = ctx.hairLayer;

        if (!layer) {
            return;
        }

        if (options.hide === true) {
            layer.visible = false;
            return;
        }

        layer.visible = true;

        const b = localBounds(layer);

        if (b.isEmpty()) {
            return;
        }

        const fit = ctx.hatFit || headFit(ctx);

        const topLimit =
            options.top == null
                ? null
                : options.top * fit.y;

        const side =
            options.side == null
                ? 1
                : options.side;

        const depth =
            options.depth == null
                ? side
                : options.depth;

        /*
         * 큰 헤어가 작은 모자를 관통하는 경우,
         * 해당 모자가 두피 전체를 덮는 구조라면 숨깁니다.
         */

        if (
            options.hideExtreme &&
            (
                b.max.y > 0.83 * fit.y ||
                b.max.x - b.min.x >
                    1.42 * fit.x
            )
        ) {
            layer.visible = false;
            return;
        }

        layer.scale.x *= side;
        layer.scale.z *= depth;

        /*
         * 얼굴 옆 또는 목까지 내려오는 헤어는 가능한 유지하고
         * 정수리 방향의 볼륨을 압축합니다.
         */

        if (
            topLimit !== null &&
            b.max.y > topLimit
        ) {
            const anchor = Math.min(
                0.04,
                b.min.y
            );

            const denominator = Math.max(
                0.001,
                b.max.y - anchor
            );

            const ratio = ctx.clamp(
                (topLimit - anchor) /
                    denominator,
                0.24,
                1
            );

            layer.scale.y *= ratio;

            layer.position.y =
                anchor +
                (
                    layer.position.y -
                    anchor
                ) * ratio;
        }

        layer.updateMatrix();
    }

    function makeHat(P, ctx, id, options = {}) {
        const parent = ctx.wear(
            "hat",
            "head"
        );

        const fit = headFit(ctx);

        ctx.hatFit = fit;

        const group = ctx.group(
            parent,
            0, 0, 0,
            id
        );

        group.scale.set(
            fit.x,
            fit.y,
            fit.z
        );

        ctx.hatLayer = group;

        P.hatLayer = group;

        if (options.hair) {
            manageHair(
                ctx,
                options.hair
            );
        }

        return group;
    }

    function finishHat(P, ctx, group, options = {}) {
        const b = localBounds(group);

        const fallbackTop =
            0.60 *
            (
                ctx.hatFit
                    ? ctx.hatFit.y
                    : 1
            );

        ctx.hatBounds = b;

        ctx.hatTop = b.isEmpty()
            ? fallbackTop
            : b.max.y;

        /*
         * Part 7 머리띠와 함께 착용할 때 사용하는 앵커.
         * 높이가 큰 모자의 경우 머리띠 전체를 꼭대기로 올리지 않고
         * 모자 중단 또는 지정된 부착 위치를 사용할 수 있습니다.
         */

        const bandY =
            options.bandY == null
                ? 0.46
                : options.bandY;

        const fit = ctx.hatFit;

        ctx.hatAnchors = {
            top: [
                0,
                ctx.hatTop,
                0
            ],

            band: [
                0,
                bandY * fit.y,
                0
            ],

            front: [
                0,
                bandY * fit.y,
                (
                    options.frontZ == null
                        ? 0.60
                        : options.frontZ
                ) * fit.z
            ],

            left: [
                -0.59 * fit.x,
                bandY * fit.y,
                0.02
            ],

            right: [
                0.59 * fit.x,
                bandY * fit.y,
                0.02
            ]
        };

        P.hatAnchors = ctx.hatAnchors;

        return group;
    }

    function register(id, name, painter, options = {}) {
        INFO[id] = {
            id,
            name,
            fullCover:
                options.fullCover === true
        };

        HAT[id] = function (P, ch, ctx) {
            const group = makeHat(
                P,
                ctx,
                id,
                options
            );

            painter(
                group,
                P,
                ch,
                ctx
            );

            finishHat(
                P,
                ctx,
                group,
                options
            );
        };
    }

    U.localBounds = localBounds;
    U.headFit = headFit;
    U.manageHair = manageHair;

    /* ====================================================================
       02. COMMON MODELING UTILITIES
       ==================================================================== */

    function ell(
        ctx, p, c,
        x, y, z,
        rx, ry, rz,
        options = {}
    ) {
        return ctx.ell(
            p, c,
            x, y, z,
            rx, ry, rz,
            12, 8,
            options
        );
    }

    function ball(
        ctx, p, c,
        x, y, z,
        radius,
        options = {}
    ) {
        return ctx.sphere(
            p, c,
            x, y, z,
            radius,
            10, 6,
            options
        );
    }

    function loft(
        ctx,
        p,
        c,
        rows,
        segments = 16,
        options = {},
        pleats = 0
    ) {
        return ctx.loft(
            p, c,
            rows,
            0, 0, 0,
            segments,
            options,
            pleats
        );
    }

    /*
     * 닫힌 원통이 아니라 속이 빈 고리.
     * 모자 챙, 크라운 하단, 헬멧 테두리 등에 사용.
     */

    function ring(
        ctx, parent, color,
        y,
        inner,
        outer,
        thickness,
        scaleZ = 1,
        segments = 24,
        options = {}
    ) {
        const h = thickness / 2;

        return ctx.lathe(
            parent,
            color,
            [
                [inner, -h * 0.72],
                [outer - 0.018, -h],
                [outer, -h * 0.30],
                [outer, h * 0.35],
                [outer - 0.016, h],
                [inner, h * 0.72],
                [inner, -h * 0.72]
            ],
            0, y, 0,
            scaleZ,
            segments,
            {
                side: T.DoubleSide,
                ...options
            }
        );
    }

    /*
     * 수평 타원형 고리.
     */

    function horizontalTorus(
        ctx,
        parent,
        color,
        x, y, z,
        radius,
        thickness,
        scaleZ = 1,
        segments = 24,
        options = {}
    ) {
        const mesh = ctx.torus(
            parent,
            color,
            x, y, z,
            radius,
            thickness,
            5,
            segments,
            options
        );

        mesh.rotation.x =
            -PI / 2;

        mesh.scale.y = scaleZ;

        return mesh;
    }

    /*
     * 정면 +Z 방향을 향한 타원형 테두리.
     */

    function frontTorus(
        ctx,
        parent,
        color,
        x, y, z,
        radiusX,
        radiusY,
        thickness,
        segments = 24,
        options = {}
    ) {
        const mesh = ctx.torus(
            parent,
            color,
            x, y, z,
            1,
            thickness / radiusX,
            5,
            segments,
            options
        );

        mesh.scale.set(
            radiusX,
            radiusY,
            radiusX
        );

        return mesh;
    }

    function arcBand(
        ctx,
        parent,
        color,
        rx,
        ry,
        cy = 0.03,
        z = 0,
        thickness = 0.035
    ) {
        const points = [];

        for (
            let i = 0;
            i <= 12;
            i++
        ) {
            const angle =
                PI * i / 12;

            points.push([
                Math.cos(angle) * rx,
                cy + Math.sin(angle) * ry,
                z
            ]);
        }

        return ctx.tube(
            parent,
            color,
            points,
            thickness,
            14,
            5
        );
    }

    function coneBetween(
        ctx,
        parent,
        color,
        start,
        end,
        radiusBase,
        radiusTip,
        segments = 9,
        options = {}
    ) {
        const a = new T.Vector3(
            ...start
        );

        const b = new T.Vector3(
            ...end
        );

        const d = b.clone().sub(a);

        const length = d.length();

        if (length < 0.00001) {
            return null;
        }

        const mid = a.clone()
            .add(b)
            .multiplyScalar(0.5);

        const mesh = ctx.cyl(
            parent,
            color,
            mid.x,
            mid.y,
            mid.z,
            radiusTip,
            radiusBase,
            length,
            segments,
            options
        );

        mesh.quaternion.setFromUnitVectors(
            new T.Vector3(0, 1, 0),
            d.normalize()
        );

        return mesh;
    }

    function starPoints(
        outer,
        inner,
        count = 5,
        angle = PI / 2
    ) {
        const points = [];

        for (
            let i = 0;
            i < count * 2;
            i++
        ) {
            const a =
                angle +
                PI * i / count;

            const r =
                i % 2 === 0
                    ? outer
                    : inner;

            points.push([
                Math.cos(a) * r,
                Math.sin(a) * r
            ]);
        }

        return points;
    }

    function gem(
        ctx,
        parent,
        color,
        x, y, z,
        size,
        scaleY = 1.15
    ) {
        const mesh = ctx.mesh(
            parent,
            ctx.geo(
                "av2:p6:octahedron",
                () => new T.OctahedronGeometry(
                    1, 0
                )
            ),
            color,
            x, y, z,
            {
                phong: true,
                shine: 90,
                specular: "#FFFFFF",
                flatShading: true
            }
        );

        mesh.scale.set(
            size,
            size * scaleY,
            size * 0.56
        );

        return mesh;
    }

    /*
     * 앞면에 작은 캔버스 문양 부착.
     */

    function decal(
        ctx,
        parent,
        key,
        painter,
        x, y, z,
        width,
        height,
        options = {}
    ) {
        const map = ctx.tex(
            "av2:p6:decal:" + key,
            painter,
            128,
            128
        );

        const mesh = ctx.mesh(
            parent,
            ctx.geo(
                "av2:p6:unit-plane",
                () => new T.PlaneGeometry(1, 1)
            ),
            ctx.mat(
                "#FFFFFF",
                {
                    map,
                    transparent: true,
                    alphaTest: 0.05,
                    depthWrite: false,
                    polygonOffset: true,
                    polygonOffsetFactor: -2,
                    polygonOffsetUnits: -2,
                    side: T.DoubleSide
                }
            ),
            x, y, z
        );

        mesh.scale.set(
            width,
            height,
            1
        );

        mesh.rotation.x =
            options.rx || 0;

        mesh.rotation.y =
            options.ry || 0;

        mesh.rotation.z =
            options.rz || 0;

        mesh.renderOrder = 5;

        return mesh;
    }

    /*
     * 솜 장식 / 방울.
     * 작은 돌출 볼륨으로 부드러운 털 느낌.
     */

    function pompom(
        ctx,
        parent,
        color,
        x, y, z,
        radius
    ) {
        const group = ctx.group(
            parent,
            x, y, z,
            "hat_pompom"
        );

        ball(
            ctx,
            group,
            color,
            0, 0, 0,
            radius
        );

        const detailColor =
            ctx.shade(color, 0.05);

        for (
            let i = 0;
            i < 6;
            i++
        ) {
            const angle =
                i * TAU / 6;

            ctx.ell(
                group,
                detailColor,
                Math.cos(angle) *
                    radius * 0.63,
                Math.sin(angle * 2) *
                    radius * 0.24,
                Math.sin(angle) *
                    radius * 0.63,
                radius * 0.42,
                radius * 0.45,
                radius * 0.42,
                7, 4
            );
        }

        return group;
    }

    U.ring = ring;
    U.horizontalTorus = horizontalTorus;
    U.frontTorus = frontTorus;
    U.arcBand = arcBand;
    U.coneBetween = coneBetween;
    U.gem = gem;
    U.decal = decal;
    U.pompom = pompom;

    /* ====================================================================
       03. HOOD GEOMETRY

       얼굴이 보이는 실제 개구부를 가진 탈 지오메트리.
       단순 구체에 검은색 원을 붙이는 방식이 아닙니다.

       +Z 방향이 얼굴.
       theta = 0인 정면 중심 영역을 제외하고
       뒤쪽까지 구면을 생성합니다.

       호박 탈, 공룡 탈, 상어 탈, 병아리 탈,
       기사 투구에 재사용.
       ==================================================================== */

    function hoodGeometry(
        ctx,
        rx,
        ry,
        rz,
        aperture,
        lobes = 0,
        lobeDepth = 0,
        radialSegments = 24,
        rings = 12
    ) {
        const key =
            "av2:p6:hood:" +
            JSON.stringify([
                rx, ry, rz,
                aperture,
                lobes,
                lobeDepth,
                radialSegments,
                rings
            ]);

        return ctx.geo(
            key,
            () => {
                const positions = [];
                const uvs = [];
                const indices = [];

                const stride =
                    radialSegments + 1;

                for (
                    let j = 0;
                    j <= rings;
                    j++
                ) {
                    const v =
                        j / rings;

                    const theta =
                        aperture +
                        (PI - aperture) * v;

                    const sinTheta =
                        Math.sin(theta);

                    const cosTheta =
                        Math.cos(theta);

                    for (
                        let i = 0;
                        i <= radialSegments;
                        i++
                    ) {
                        const u =
                            i /
                            radialSegments;

                        const a =
                            TAU * u;

                        const wave =
                            lobes > 0
                                ? 1 +
                                    lobeDepth *
                                    Math.cos(
                                        lobes * a
                                    ) *
                                    Math.pow(
                                        sinTheta,
                                        0.7
                                    )
                                : 1;

                        const x =
                            Math.cos(a) *
                            sinTheta *
                            rx *
                            wave;

                        const y =
                            Math.sin(a) *
                            sinTheta *
                            ry *
                            wave;

                        const z =
                            cosTheta * rz;

                        positions.push(
                            x, y, z
                        );

                        uvs.push(
                            u,
                            1 - v
                        );
                    }
                }

                for (
                    let j = 0;
                    j < rings;
                    j++
                ) {
                    for (
                        let i = 0;
                        i < radialSegments;
                        i++
                    ) {
                        const a =
                            j * stride + i;

                        const b = a + 1;
                        const c = a + stride;
                        const d = c + 1;

                        indices.push(
                            a, c, b
                        );

                        if (j < rings - 1) {
                            indices.push(
                                b, c, d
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

                /*
                 * 구면 UV 이음새의 노멀을 평균화.
                 */

                const normal =
                    geometry.attributes.normal;

                for (
                    let j = 0;
                    j < rings;
                    j++
                ) {
                    const a =
                        j * stride;

                    const b =
                        a +
                        radialSegments;

                    const n =
                        new T.Vector3(
                            normal.getX(a) +
                            normal.getX(b),

                            normal.getY(a) +
                            normal.getY(b),

                            normal.getZ(a) +
                            normal.getZ(b)
                        ).normalize();

                    normal.setXYZ(
                        a, n.x, n.y, n.z
                    );

                    normal.setXYZ(
                        b, n.x, n.y, n.z
                    );
                }

                normal.needsUpdate = true;

                geometry.computeBoundingSphere();

                return geometry;
            }
        );
    }

    function hood(
        ctx,
        parent,
        color,
        config
    ) {
        const rx = config.rx || 0.64;
        const ry = config.ry || 0.66;
        const rz = config.rz || 0.64;

        const aperture =
            config.aperture ||
            PI * 0.35;

        const cy = config.y || 0;
        const cz = config.z || 0;

        const mesh = ctx.mesh(
            parent,
            hoodGeometry(
                ctx,
                rx,
                ry,
                rz,
                aperture,
                config.lobes || 0,
                config.lobeDepth || 0,
                config.segments || 24,
                config.rings || 12
            ),
            color,
            0, cy, cz,
            {
                side: T.DoubleSide,
                ...config.material
            }
        );

        const opening = {
            rx:
                rx * Math.sin(aperture),

            ry:
                ry * Math.sin(aperture),

            z:
                cz +
                rz * Math.cos(aperture),

            y: cy
        };

        /*
         * 개구부 테두리를 실제 지오메트리와 동일한
         * 곡선으로 생성합니다.
         */

        if (config.trim) {
            if (config.lobes) {
                const points = [];

                const depth =
                    config.lobeDepth || 0;

                for (
                    let i = 0;
                    i <= 32;
                    i++
                ) {
                    const a =
                        TAU * i / 32;

                    const wave =
                        1 +
                        depth *
                        Math.cos(
                            config.lobes * a
                        ) *
                        Math.pow(
                            Math.sin(aperture),
                            0.7
                        );

                    points.push([
                        Math.cos(a) *
                            opening.rx *
                            wave,

                        cy +
                        Math.sin(a) *
                            opening.ry *
                            wave,

                        opening.z + 0.004
                    ]);
                }

                ctx.tube(
                    parent,
                    config.trim,
                    points,
                    config.trimThickness ||
                        0.026,
                    32,
                    5
                );
            } else {
                frontTorus(
                    ctx,
                    parent,
                    config.trim,
                    0,
                    opening.y,
                    opening.z + 0.004,
                    opening.rx,
                    opening.ry,
                    config.trimThickness ||
                        0.026,
                    28
                );
            }
        }

        return {
            mesh,
            opening
        };
    }

    U.hood = hood;
    U.hoodGeometry = hoodGeometry;

    /* ====================================================================
       04. CURVED VISOR GEOMETRY

       야구모자, 안전모 등에 사용하는 곡면 챙.
       단순 평면 사각형 대신 앞쪽으로 돌출되고
       양끝이 아래로 휘어진 구조.
       ==================================================================== */

    function visorGeometry(
        ctx,
        innerRadius,
        outerRadius,
        angle,
        drop,
        thickness,
        segments = 18
    ) {
        const key =
            "av2:p6:visor:" +
            JSON.stringify([
                innerRadius,
                outerRadius,
                angle,
                drop,
                thickness,
                segments
            ]);

        return ctx.geo(
            key,
            () => {
                const vertices = [];
                const uvs = [];
                const indices = [];

                /*
                 * 단면:
                 * 0 = 위쪽 안
                 * 1 = 위쪽 밖
                 * 2 = 아래쪽 안
                 * 3 = 아래쪽 밖
                 */

                for (
                    let i = 0;
                    i <= segments;
                    i++
                ) {
                    const u =
                        i / segments;

                    const a =
                        -angle +
                        angle * 2 * u;

                    const edge =
                        Math.pow(
                            Math.abs(a / angle),
                            2
                        );

                    for (
                        let k = 0;
                        k < 4;
                        k++
                    ) {
                        const outer =
                            k === 1 ||
                            k === 3;

                        const lower =
                            k >= 2;

                        const radius =
                            outer
                                ? outerRadius
                                : innerRadius;

                        const x =
                            Math.sin(a) *
                            radius;

                        const z =
                            Math.cos(a) *
                            radius;

                        const y =
                            -edge * drop *
                            (outer ? 1 : 0.4) -
                            (
                                outer
                                    ? 0.018
                                    : 0
                            ) -
                            (
                                lower
                                    ? thickness
                                    : 0
                            );

                        vertices.push(
                            x, y, z
                        );

                        uvs.push(
                            u,
                            outer ? 1 : 0
                        );
                    }
                }

                for (
                    let i = 0;
                    i < segments;
                    i++
                ) {
                    const a = i * 4;
                    const b = a + 4;

                    // 위
                    indices.push(
                        a, a + 1, b + 1,
                        a, b + 1, b
                    );

                    // 아래
                    indices.push(
                        a + 2, b + 3, a + 3,
                        a + 2, b + 2, b + 3
                    );

                    // 외곽
                    indices.push(
                        a + 1, a + 3, b + 3,
                        a + 1, b + 3, b + 1
                    );

                    // 안쪽
                    indices.push(
                        a, b + 2, a + 2,
                        a, b, b + 2
                    );
                }

                indices.push(
                    0, 2, 3,
                    0, 3, 1
                );

                const last =
                    segments * 4;

                indices.push(
                    last,
                    last + 1,
                    last + 3,

                    last,
                    last + 3,
                    last + 2
                );

                const geo =
                    new T.BufferGeometry();

                geo.setAttribute(
                    "position",
                    new T.Float32BufferAttribute(
                        vertices,
                        3
                    )
                );

                geo.setAttribute(
                    "uv",
                    new T.Float32BufferAttribute(
                        uvs,
                        2
                    )
                );

                geo.setIndex(indices);

                geo.computeVertexNormals();
                geo.computeBoundingSphere();

                return geo;
            }
        );
    }

    function visor(
        ctx,
        parent,
        color,
        y,
        inner,
        outer,
        angle,
        drop = 0.065,
        thickness = 0.045
    ) {
        return ctx.mesh(
            parent,
            visorGeometry(
                ctx,
                inner,
                outer,
                angle,
                drop,
                thickness
            ),
            color,
            0, y, 0,
            {
                side: T.DoubleSide
            }
        );
    }

    U.visor = visor;
    U.visorGeometry = visorGeometry;

    /* ====================================================================
       05. TEXTURE UTILITIES
       ==================================================================== */

    function knitTexture(ctx, color) {
        return ctx.tex(
            "av2:p6:knit:" + color,
            (g, w, h) => {
                g.fillStyle = color;

                g.fillRect(
                    0, 0, w, h
                );

                const step = 13;

                for (
                    let x = -step;
                    x < w + step;
                    x += step
                ) {
                    const gradient =
                        g.createLinearGradient(
                            x, 0,
                            x + step, 0
                        );

                    gradient.addColorStop(
                        0,
                        "rgba(0,0,0,0.27)"
                    );

                    gradient.addColorStop(
                        0.44,
                        "rgba(255,255,255,0.18)"
                    );

                    gradient.addColorStop(
                        0.75,
                        "rgba(255,255,255,0.06)"
                    );

                    gradient.addColorStop(
                        1,
                        "rgba(0,0,0,0.22)"
                    );

                    g.fillStyle = gradient;

                    g.fillRect(
                        x, 0,
                        step, h
                    );

                    for (
                        let y = -12;
                        y < h + 12;
                        y += 9
                    ) {
                        g.beginPath();

                        g.moveTo(
                            x + 2, y
                        );

                        g.lineTo(
                            x + step / 2,
                            y + 5
                        );

                        g.lineTo(
                            x + step - 2,
                            y
                        );

                        g.lineWidth = 1.2;

                        g.strokeStyle =
                            "rgba(0,0,0,0.17)";

                        g.stroke();
                    }
                }

                ctx.grain(
                    g, w, h,
                    0.06, 57
                );
            },
            256,
            128
        );
    }

    function strawTexture(ctx) {
        return ctx.tex(
            "av2:p6:straw-weave",
            (g, w, h) => {
                g.fillStyle =
                    "#D9AD59";

                g.fillRect(
                    0, 0, w, h
                );

                for (
                    let y = 0;
                    y < h;
                    y += 8
                ) {
                    const offset =
                        y % 16 === 0
                            ? 0
                            : 6;

                    for (
                        let x = -12;
                        x < w + 12;
                        x += 12
                    ) {
                        const xx =
                            x + offset;

                        g.fillStyle =
                            y % 16 === 0
                                ? "#E9C679"
                                : "#DFB866";

                        g.fillRect(
                            xx,
                            y,
                            11,
                            7
                        );

                        g.strokeStyle =
                            "#B98E45";

                        g.lineWidth = 0.8;

                        g.beginPath();

                        g.moveTo(
                            xx + 1,
                            y + 7
                        );

                        g.lineTo(
                            xx + 10,
                            y + 1
                        );

                        g.stroke();

                        g.strokeStyle =
                            "rgba(255,240,184,0.65)";

                        g.beginPath();

                        g.moveTo(
                            xx + 1,
                            y + 2
                        );

                        g.lineTo(
                            xx + 10,
                            y + 2
                        );

                        g.stroke();
                    }
                }

                ctx.grain(
                    g, w, h,
                    0.07, 92
                );
            },
            256,
            128
        );
    }

    function velvetTexture(ctx, color) {
        return ctx.tex(
            "av2:p6:velvet:" + color,
            (g, w, h) => {
                g.fillStyle = color;

                g.fillRect(
                    0, 0, w, h
                );

                ctx.grain(
                    g, w, h,
                    0.10, 119
                );
            },
            128,
            128
        );
    }

    function partyTexture(ctx) {
        return ctx.tex(
            "av2:p6:party-pattern",
            (g, w, h) => {
                g.fillStyle =
                    "#7159D7";

                g.fillRect(
                    0, 0, w, h
                );

                const palette = [
                    "#FFCB69",
                    "#FF86A7",
                    "#7EE8DE",
                    "#FFF4DF"
                ];

                for (
                    let row = 0;
                    row < 7;
                    row++
                ) {
                    for (
                        let col = 0;
                        col < 8;
                        col++
                    ) {
                        const x =
                            col * 36 +
                            (
                                row % 2
                                    ? 18
                                    : 0
                            );

                        const y =
                            row * 36 + 12;

                        g.save();

                        g.translate(
                            x, y
                        );

                        g.rotate(
                            (
                                col + row
                            ) * 0.73
                        );

                        g.fillStyle =
                            palette[
                                (
                                    col + row * 2
                                ) %
                                palette.length
                            ];

                        if (
                            (row + col) %
                            2 === 0
                        ) {
                            g.beginPath();

                            for (
                                let i = 0;
                                i < 10;
                                i++
                            ) {
                                const a =
                                    -PI / 2 +
                                    PI * i / 5;

                                const r =
                                    i % 2 === 0
                                        ? 10
                                        : 4.5;

                                const px =
                                    Math.cos(a) * r;

                                const py =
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
                            g.fill();
                        } else {
                            g.fillRect(
                                -3, -9,
                                6, 18
                            );
                        }

                        g.restore();
                    }
                }
            },
            256,
            256
        );
    }

    function skullPainter(g, w, h) {
        g.clearRect(
            0, 0, w, h
        );

        g.strokeStyle =
            "#F8EBD3";

        g.lineWidth = 12;
        g.lineCap = "round";

        [
            [[25, 91], [102, 115]],
            [[102, 91], [25, 115]]
        ].forEach(pair => {
            g.beginPath();

            g.moveTo(
                pair[0][0],
                pair[0][1]
            );

            g.lineTo(
                pair[1][0],
                pair[1][1]
            );

            g.stroke();
        });

        g.fillStyle =
            "#FFF4DE";

        g.beginPath();

        g.ellipse(
            64, 51,
            40, 39,
            0, 0, TAU
        );

        g.fill();

        g.fillRect(
            43, 66,
            42, 27
        );

        g.fillStyle =
            "#302A30";

        [-1, 1].forEach(s => {
            g.beginPath();

            g.ellipse(
                64 + s * 17,
                52,
                11, 14,
                s * 0.13,
                0, TAU
            );

            g.fill();
        });

        g.beginPath();

        g.moveTo(64, 62);
        g.lineTo(57, 75);
        g.lineTo(71, 75);

        g.closePath();
        g.fill();

        g.fillRect(
            54, 81,
            3, 12
        );

        g.fillRect(
            71, 81,
            3, 12
        );
    }

    function logoPainter(g, w, h) {
        g.clearRect(
            0, 0, w, h
        );

        /*
         * 외부 브랜드를 사용하지 않는
         * 월루 컴퍼니 오리지널 초승달 로고.
         */

        g.fillStyle = "#FFF3D1";

        g.beginPath();

        g.arc(
            63, 64,
            43,
            0, TAU
        );

        g.fill();

        g.globalCompositeOperation =
            "destination-out";

        g.beginPath();

        g.arc(
            81, 47,
            38,
            0, TAU
        );

        g.fill();

        g.globalCompositeOperation =
            "source-over";

        g.fillStyle = "#FFF3D1";

        g.beginPath();

        g.moveTo(100, 16);
        g.lineTo(104, 29);
        g.lineTo(117, 33);
        g.lineTo(104, 37);
        g.lineTo(100, 50);
        g.lineTo(96, 37);
        g.lineTo(83, 33);
        g.lineTo(96, 29);

        g.closePath();
        g.fill();
    }

    /* ====================================================================
       06. HAT_NONE
       ==================================================================== */

    INFO.hat_none = {
        id: "hat_none",
        name: "모자 없음",
        fullCover: false
    };

    HAT.hat_none = function (
        P, ch, ctx
    ) {
        ctx.hatFit = headFit(ctx);

        ctx.hatLayer = null;

        ctx.hatTop =
            0.60 * ctx.hatFit.y;

        if (ctx.hairLayer) {
            const b = localBounds(
                ctx.hairLayer
            );

            if (!b.isEmpty()) {
                ctx.hatTop = Math.max(
                    ctx.hatTop,
                    b.max.y
                );
            }
        }

        ctx.hatAnchors = {
            top: [
                0,
                ctx.hatTop,
                0
            ],

            band: [
                0,
                0.46 * ctx.hatFit.y,
                0
            ],

            front: [
                0,
                0.40 * ctx.hatFit.y,
                0.45 * ctx.hatFit.z
            ],

            left: [
                -0.55 * ctx.hatFit.x,
                0.27,
                0
            ],

            right: [
                0.55 * ctx.hatFit.x,
                0.27,
                0
            ]
        };

        P.hatAnchors =
            ctx.hatAnchors;
    };

    /* ====================================================================
       07. HAT_CAT — 고양이 귀 머리띠

       부드러운 검은 벨벳 머리띠.
       입체 삼각 귀, 분홍 귀 안쪽.
       ==================================================================== */

    register(
        "hat_cat",
        "고양이 귀 머리띠",

        function (p, P, ch, ctx) {
            const dark = "#352D38";

            arcBand(
                ctx,
                p,
                dark,
                0.575,
                0.645,
                0.005,
                0.03,
                0.028
            );

            [-1, 1].forEach(s => {
                const ear = ctx.group(
                    p,
                    s * 0.355,
                    0.505,
                    0.065
                );

                ear.rotation.z =
                    -s * 0.13;

                ctx.patch(
                    ear,
                    dark,
                    [
                        [-0.145, -0.055],
                        [-0.109, 0.124],
                        [-0.030, 0.267],
                        [ 0.025, 0.280],
                        [ 0.112, 0.130],
                        [ 0.155, -0.055]
                    ],
                    0, 0, -0.046,
                    0.12
                );

                ctx.patch(
                    ear,
                    "#E9A1B5",
                    [
                        [-0.096, -0.025],
                        [-0.056, 0.122],
                        [ 0.005, 0.200],
                        [ 0.070, 0.095],
                        [ 0.102, -0.025]
                    ],
                    0, 0, 0.077,
                    0.013
                );

                ell(
                    ctx,
                    ear,
                    "#4B414E",
                    0,
                    -0.025,
                    -0.026,
                    0.139,
                    0.064,
                    0.086
                );
            });
        },

        {
            hair: {
                top: 0.69,
                side: 0.99
            },

            bandY: 0.53,
            frontZ: 0.24
        }
    );

    /* ====================================================================
       08. HAT_BEANIE — 니트 비니

       세로 니트 골, 두꺼운 접힌 단,
       작은 가죽 라벨, 정수리 털 방울.
       ==================================================================== */

    register(
        "hat_beanie",
        "니트 비니",

        function (p, P, ch, ctx) {
            const color = "#527E7A";

            const map = knitTexture(
                ctx,
                color
            );

            const knitMat = ctx.mat(
                "#FFFFFF",
                {
                    map
                }
            );

            loft(
                ctx,
                p,
                knitMat,
                [
                    [0.225, 0.540, 0.530],
                    [0.330, 0.575, 0.555],
                    [0.440, 0.565, 0.548],
                    [0.560, 0.500, 0.494],
                    [0.665, 0.375, 0.375],
                    [0.735, 0.180, 0.190],
                    [0.755, 0.055, 0.060]
                ],
                24
            );

            const cuffMap =
                knitTexture(
                    ctx,
                    "#3E6664"
                );

            ctx.band(
                p,
                ctx.mat(
                    "#FFFFFF",
                    {
                        map: cuffMap
                    }
                ),
                0, 0.285, 0,
                0.590,
                0.575,
                0.145,
                24
            );

            horizontalTorus(
                ctx,
                p,
                "#71948D",
                0, 0.350, 0,
                0.571,
                0.009,
                0.974
            );

            pompom(
                ctx,
                p,
                "#DDE3D5",
                0,
                0.813,
                -0.012,
                0.115
            );

            const label = ctx.group(
                p,
                0.235,
                0.288,
                0.530
            );

            label.rotation.y = 0.35;

            ctx.roundBox(
                label,
                "#BD9365",
                0, 0, 0,
                0.125,
                0.076,
                0.020,
                0.008
            );

            decal(
                ctx,
                label,
                "beanie-moon",
                logoPainter,
                0, 0, 0.011,
                0.057,
                0.057
            );
        },

        {
            hair: {
                top: 0.53,
                side: 0.95,
                hideExtreme: true
            },

            bandY: 0.55,
            frontZ: 0.49
        }
    );

    /* ====================================================================
       09. HAT_HEADSET — 게이밍 헤드셋

       쿠션 헤드밴드, 이중 이어컵,
       RGB 고리, 마이크 붐, 스위치.
       ==================================================================== */

    register(
        "hat_headset",
        "게이밍 헤드셋",

        function (p, P, ch, ctx) {
            const dark = "#272B38";
            const shell = "#424A5D";

            arcBand(
                ctx,
                p,
                dark,
                0.618,
                0.675,
                0.015,
                -0.015,
                0.053
            );

            arcBand(
                ctx,
                p,
                "#51596D",
                0.619,
                0.700,
                0.015,
                -0.015,
                0.019
            );

            [-1, 1].forEach(s => {
                const ear =
                    ctx.earAnchors &&
                    ctx.earAnchors[
                        s < 0 ? "L" : "R"
                    ];

                const x = Math.max(
                    0.585,
                    ear
                        ? Math.abs(ear.x) /
                            ctx.hatFit.x + 0.035
                        : 0.585
                );

                ctx.roundBox(
                    p,
                    dark,
                    s * x,
                    0.205,
                    -0.015,
                    0.075,
                    0.215,
                    0.100,
                    0.015
                );

                const cup = ctx.group(
                    p,
                    s * x,
                    -0.032,
                    0.025
                );

                cup.rotation.y =
                    s * PI / 2;

                ell(
                    ctx,
                    cup,
                    "#171C27",
                    0, 0, -0.012,
                    0.149,
                    0.190,
                    0.062
                );

                ell(
                    ctx,
                    cup,
                    shell,
                    0, 0, 0.052,
                    0.132,
                    0.169,
                    0.065
                );

                frontTorus(
                    ctx,
                    cup,
                    "#48DCEB",
                    0, 0, 0.112,
                    0.110,
                    0.142,
                    0.012,
                    22,
                    {
                        emissive: "#2DBBCD",
                        emissiveIntensity: 0.65
                    }
                );

                ell(
                    ctx,
                    cup,
                    "#23293B",
                    0, 0, 0.120,
                    0.087,
                    0.115,
                    0.018
                );

                ctx.patch(
                    cup,
                    "#B59AFF",
                    [
                        [-0.030, 0.058],
                        [ 0.009, 0.058],
                        [-0.005, 0.009],
                        [ 0.034, 0.009],
                        [-0.018, -0.063],
                        [-0.008, -0.016],
                        [-0.041, -0.016]
                    ],
                    0, 0, 0.139,
                    0.004,
                    {
                        emissive: "#7863E0",
                        emissiveIntensity: 0.60
                    }
                );

                ctx.roundBox(
                    cup,
                    "#A0A8BA",
                    0.067,
                    -0.118,
                    0.082,
                    0.030,
                    0.012,
                    0.015,
                    0.003
                );
            });

            ctx.tube(
                p,
                "#292F3C",
                [
                    [-0.642, -0.100, 0.075],
                    [-0.667, -0.185, 0.230],
                    [-0.570, -0.232, 0.412],
                    [-0.390, -0.219, 0.531],
                    [-0.238, -0.184, 0.581]
                ],
                0.019,
                10, 5
            );

            const mic = ell(
                ctx,
                p,
                "#181D25",
                -0.219,
                -0.182,
                0.583,
                0.070,
                0.034,
                0.035
            );

            mic.rotation.z = 0.13;

            ball(
                ctx,
                p,
                "#5AE4D0",
                -0.184,
                -0.155,
                0.605,
                0.012,
                {
                    emissive: "#3CC6AC",
                    emissiveIntensity: 0.8
                }
            );
        },

        {
            hair: {
                top: 0.65,
                side: 0.98
            },

            bandY: 0.55,
            frontZ: 0.25
        }
    );

    /* ====================================================================
       10. HAT_CROWN — 순금 왕관

       속이 빈 금속 왕관.
       실제 톱니 모양 실루엣, 보석, 금속 테두리.
       ==================================================================== */

    function crownGeometry(ctx) {
        return ctx.geo(
            "av2:p6:crown-shell",
            () => {
                const segments = 40;

                const positions = [];
                const indices = [];
                const uvs = [];

                for (
                    let i = 0;
                    i <= segments;
                    i++
                ) {
                    const a =
                        TAU * i / segments;

                    const tooth =
                        Math.pow(
                            Math.max(
                                0,
                                Math.cos(a * 5)
                            ),
                            1.4
                        );

                    const high =
                        0.610 +
                        0.165 * tooth;

                    const rings = [
                        [0.455, 0.355],
                        [0.468, high],
                        [0.500, high],
                        [0.523, 0.355]
                    ];

                    rings.forEach(row => {
                        const r = row[0];

                        positions.push(
                            Math.sin(a) * r,
                            row[1],
                            Math.cos(a) *
                                r * 0.96
                        );

                        uvs.push(
                            i / segments,
                            (
                                row[1] - 0.355
                            ) / 0.42
                        );
                    });
                }

                for (
                    let i = 0;
                    i < segments;
                    i++
                ) {
                    const a = i * 4;
                    const b = a + 4;

                    for (
                        let j = 0;
                        j < 4;
                        j++
                    ) {
                        const k =
                            (j + 1) % 4;

                        indices.push(
                            a + j,
                            b + j,
                            b + k,

                            a + j,
                            b + k,
                            a + k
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

    register(
        "hat_crown",
        "순금 왕관",

        function (p, P, ch, ctx) {
            const gold = "#DBAA3F";

            const shiny = {
                phong: true,
                shine: 95,
                specular: "#FFF0B5",
                side: T.DoubleSide
            };

            ctx.mesh(
                p,
                crownGeometry(ctx),
                gold,
                0, 0, 0,
                shiny
            );

            ring(
                ctx,
                p,
                "#F1CE72",
                0.373,
                0.455,
                0.545,
                0.060,
                0.96,
                28,
                shiny
            );

            horizontalTorus(
                ctx,
                p,
                "#FFF0A2",
                0, 0.423, 0,
                0.512,
                0.015,
                0.96,
                28,
                shiny
            );

            const colors = [
                "#C83F55",
                "#3F9BD8",
                "#54BA8A",
                "#A66ADF",
                "#398CBD"
            ];

            for (
                let i = 0;
                i < 5;
                i++
            ) {
                const a =
                    i * TAU / 5;

                const x =
                    Math.sin(a) * 0.489;

                const z =
                    Math.cos(a) * 0.470;

                ball(
                    ctx,
                    p,
                    "#F2CC63",
                    x,
                    0.775,
                    z,
                    0.034,
                    shiny
                );

                const jewel = ctx.group(
                    p,
                    x,
                    0.530,
                    z
                );

                jewel.rotation.y = a;

                ell(
                    ctx,
                    jewel,
                    "#9F7126",
                    0, 0, 0.028,
                    0.081,
                    0.105,
                    0.022,
                    shiny
                );

                gem(
                    ctx,
                    jewel,
                    colors[i],
                    0, 0, 0.057,
                    i === 0
                        ? 0.071
                        : 0.058,
                    1.32
                );

                const middle =
                    a + PI / 5;

                ball(
                    ctx,
                    p,
                    "#FBE09A",
                    Math.sin(middle) *
                        0.516,
                    0.456,
                    Math.cos(middle) *
                        0.495,
                    0.024,
                    shiny
                );
            }
        },

        {
            hair: {
                top: 0.58,
                side: 0.94
            },

            bandY: 0.64,
            frontZ: 0.53
        }
    );

    /* ====================================================================
       11. HAT_ELF — 산타 요정 모자

       비대칭으로 휘어진 초록 모자.
       빨간 삼각 장식과 황금 방울.
       ==================================================================== */

    register(
        "hat_elf",
        "산타 요정 모자",

        function (p, P, ch, ctx) {
            const green = "#27784B";
            const red = "#BB354B";

            loft(
                ctx,
                p,
                green,
                [
                    [0.245, 0.548, 0.520],
                    [0.350, 0.570, 0.535],
                    [0.480, 0.486, 0.468],
                    [0.620, 0.376, 0.365, -0.020, 0.045],
                    [0.770, 0.260, 0.245, -0.050, 0.120],
                    [0.895, 0.145, 0.147, -0.080, 0.245],
                    [0.940, 0.070, 0.068, -0.065, 0.365],
                    [0.905, 0.020, 0.020, -0.030, 0.435]
                ].sort((a, b) => a[0] - b[0]),
                18
            );

            ctx.band(
                p,
                red,
                0,
                0.305,
                0,
                0.588,
                0.556,
                0.125,
                20
            );

            for (
                let i = 0;
                i < 9;
                i++
            ) {
                const a =
                    i * TAU / 9;

                const g = ctx.group(
                    p,
                    Math.sin(a) * 0.563,
                    0.370,
                    Math.cos(a) * 0.536
                );

                g.rotation.y = a;

                ctx.patch(
                    g,
                    red,
                    [
                        [-0.175, -0.035],
                        [ 0.000,  0.137],
                        [ 0.175, -0.035]
                    ],
                    0, 0, 0,
                    0.023
                );

                ball(
                    ctx,
                    g,
                    "#EBC77A",
                    0, 0.110, 0.023,
                    0.024,
                    {
                        shine: 65
                    }
                );
            }

            ball(
                ctx,
                p,
                "#F0C458",
                0.445,
                0.903,
                -0.028,
                0.072,
                {
                    shine: 85,
                    specular: "#FFF2B5"
                }
            );

            ctx.link(
                p,
                "#8F6727",
                [0.402, 0.855, 0.010],
                [0.487, 0.855, 0.010],
                0.008,
                5
            );
        },

        {
            hair: {
                top: 0.48,
                side: 0.95,
                hideExtreme: true
            },

            bandY: 0.48,
            frontZ: 0.55
        }
    );

    /* ====================================================================
       12. HAT_PUMPKIN — 호박 머리

       둥근 호박 골, 얼굴 개구부,
       꼭지, 잎과 덩굴, 작은 발광 문양.
       ==================================================================== */

    register(
        "hat_pumpkin",
        "호박 머리",

        function (p, P, ch, ctx) {
            const pumpkin = "#E88A29";

            hood(
                ctx,
                p,
                pumpkin,
                {
                    rx: 0.665,
                    ry: 0.625,
                    rz: 0.635,
                    aperture: PI * 0.35,
                    lobes: 8,
                    lobeDepth: 0.075,
                    segments: 40,
                    rings: 11,
                    trim: "#9B4C1E",
                    trimThickness: 0.028,
                    material: {
                        shine: 28,
                        specular: "#E9B06E"
                    }
                }
            );

            /*
             * 꼭지와 잎.
             */

            const stem = ctx.loft(
                p,
                "#526D38",
                [
                    [0.000, 0.095, 0.081],
                    [0.055, 0.072, 0.065],
                    [0.120, 0.056, 0.054],
                    [0.165, 0.045, 0.044, -0.040]
                ],
                0,
                0.595,
                -0.015,
                10
            );

            stem.rotation.z = -0.18;

            const leaf = ctx.patch(
                p,
                "#6F9A45",
                [
                    [0, 0],
                    [0.110, 0.035],
                    [0.214, 0.125],
                    [0.132, 0.169],
                    [0.035, 0.131]
                ],
                0.02, 0.642, 0.035,
                0.019
            );

            leaf.rotation.x =
                -0.42;

            ctx.tube(
                p,
                "#729648",
                [
                    [0.04, 0.69, 0],
                    [-0.09, 0.76, 0.04],
                    [-0.18, 0.70, 0.09],
                    [-0.12, 0.64, 0.12],
                    [-0.05, 0.69, 0.13]
                ],
                0.016,
                10, 5
            );

            /*
             * 얼굴을 가리지 않는 양쪽 호박 장식.
             */

            [-1, 1].forEach(s => {
                const g = ctx.group(
                    p,
                    s * 0.577,
                    0.165,
                    0.302
                );

                g.rotation.y =
                    s * 0.65;

                ctx.patch(
                    g,
                    "#A84C20",
                    [
                        [-0.064, -0.023],
                        [ 0.000,  0.062],
                        [ 0.064, -0.023]
                    ],
                    0, 0, 0,
                    0.013
                );

                ctx.patch(
                    g,
                    "#FFD36D",
                    [
                        [-0.038, -0.012],
                        [ 0.000,  0.037],
                        [ 0.038, -0.012]
                    ],
                    0, 0, 0.015,
                    0.003,
                    {
                        emissive: "#FF9A24",
                        emissiveIntensity: 0.55
                    }
                );
            });
        },

        {
            hair: {
                hide: true
            },

            fullCover: true,
            bandY: 0.52,
            frontZ: 0.48
        }
    );

    /* ====================================================================
       13. HAT_JIANGSHI — 강시 모자

       청나라 관모 형태를 응용한 검은 모자.
       붉은 정수리 술, 옥 장식, 뒤쪽 끈.
       ==================================================================== */

    register(
        "hat_jiangshi",
        "강시 모자",

        function (p, P, ch, ctx) {
            const black = "#252635";
            const red = "#A93242";

            loft(
                ctx,
                p,
                black,
                [
                    [0.250, 0.528, 0.515],
                    [0.290, 0.574, 0.553],
                    [0.410, 0.570, 0.550],
                    [0.540, 0.493, 0.481],
                    [0.630, 0.347, 0.335],
                    [0.677, 0.110, 0.110]
                ],
                20
            );

            ctx.band(
                p,
                "#151821",
                0, 0.286, 0,
                0.603,
                0.580,
                0.100,
                24
            );

            loft(
                ctx,
                p,
                red,
                [
                    [0.605, 0.340, 0.333],
                    [0.655, 0.273, 0.265],
                    [0.702, 0.161, 0.156],
                    [0.745, 0.032, 0.032]
                ],
                20,
                {},
                0.065
            );

            ball(
                ctx,
                p,
                "#DB5262",
                0,
                0.745,
                0,
                0.077
            );

            const badge = ctx.group(
                p,
                0,
                0.342,
                0.571
            );

            ell(
                ctx,
                badge,
                "#D1B46E",
                0, 0, 0,
                0.101,
                0.090,
                0.025,
                {
                    shine: 68
                }
            );

            ell(
                ctx,
                badge,
                "#76AF95",
                0, 0, 0.023,
                0.071,
                0.059,
                0.029,
                {
                    shine: 90,
                    specular: "#DAF2DE"
                }
            );

            ell(
                ctx,
                badge,
                "#D5E9C8",
                -0.019, 0.021, 0.048,
                0.020,
                0.010,
                0.005
            );

            /*
             * 후면의 작은 붉은 끈.
             */

            [-1, 1].forEach(s => {
                ctx.tube(
                    p,
                    "#7B293A",
                    [
                        [s * 0.06, 0.31, -0.57],
                        [s * 0.11, 0.12, -0.62],
                        [s * 0.14, -0.035, -0.59]
                    ],
                    0.027,
                    7, 5
                );
            });
        },

        {
            hair: {
                top: 0.47,
                side: 0.94,
                hideExtreme: true
            },

            bandY: 0.49,
            frontZ: 0.57
        }
    );

    /* ====================================================================
       14. HAT_GAT — 저승사자 갓

       넓은 반투명 검은 챙.
       원통형 관, 격자 결, 양쪽 갓끈과 매듭.
       ==================================================================== */

    function gatTexture(ctx) {
        return ctx.tex(
            "av2:p6:gat-fabric",
            (g, w, h) => {
                g.fillStyle =
                    "rgba(18,21,29,0.88)";

                g.fillRect(
                    0, 0, w, h
                );

                for (
                    let x = 0;
                    x < w;
                    x += 7
                ) {
                    g.fillStyle =
                        "rgba(105,111,126,0.18)";

                    g.fillRect(
                        x, 0, 1, h
                    );
                }

                for (
                    let y = 0;
                    y < h;
                    y += 7
                ) {
                    g.fillStyle =
                        "rgba(2,3,7,0.37)";

                    g.fillRect(
                        0, y, w, 1
                    );
                }
            },
            128,
            128
        );
    }

    register(
        "hat_gat",
        "저승사자 갓",

        function (p, P, ch, ctx) {
            const dark = "#181A23";

            const map =
                gatTexture(ctx);

            const translucent =
                ctx.mat(
                    "#FFFFFF",
                    {
                        map,
                        transparent: true,
                        opacity: 0.83,
                        depthWrite: false,
                        side: T.DoubleSide
                    }
                );

            const brim = ring(
                ctx,
                p,
                translucent,
                0.320,
                0.365,
                0.985,
                0.031,
                1.0,
                48
            );

            brim.renderOrder = 3;

            horizontalTorus(
                ctx,
                p,
                dark,
                0, 0.320, 0,
                0.983,
                0.018,
                1,
                48
            );

            loft(
                ctx,
                p,
                translucent,
                [
                    [0.325, 0.454, 0.444],
                    [0.370, 0.443, 0.431],
                    [0.700, 0.350, 0.343],
                    [0.788, 0.340, 0.331],
                    [0.806, 0.330, 0.322]
                ],
                24
            ).renderOrder = 3;

            horizontalTorus(
                ctx,
                p,
                dark,
                0, 0.365, 0,
                0.451,
                0.017,
                0.98
            );

            horizontalTorus(
                ctx,
                p,
                dark,
                0, 0.797, 0,
                0.337,
                0.014,
                0.98
            );

            /*
             * 갓의 얇은 세로 뼈대.
             */

            for (
                let i = 0;
                i < 12;
                i++
            ) {
                const a =
                    TAU * i / 12;

                ctx.link(
                    p,
                    "#292C36",
                    [
                        Math.sin(a) * 0.441,
                        0.373,
                        Math.cos(a) * 0.431
                    ],
                    [
                        Math.sin(a) * 0.337,
                        0.790,
                        Math.cos(a) * 0.330
                    ],
                    0.006,
                    4
                );
            }

            /*
             * 갓끈은 얼굴 중앙을 가리지 않고
             * 양옆에서 턱 아래로 이어집니다.
             */

            [-1, 1].forEach(s => {
                ctx.tube(
                    p,
                    "#29242D",
                    [
                        [s * 0.596, 0.308, 0.100],
                        [s * 0.610, 0.080, 0.114],
                        [s * 0.489, -0.300, 0.222],
                        [s * 0.250, -0.480, 0.266],
                        [0, -0.560, 0.281]
                    ],
                    0.011,
                    12, 5
                );

                for (
                    let i = 0;
                    i < 4;
                    i++
                ) {
                    ball(
                        ctx,
                        p,
                        i % 2 === 0
                            ? "#746B76"
                            : "#3F3B46",
                        s * (
                            0.604 -
                            i * 0.012
                        ),
                        0.205 -
                            i * 0.060,
                        0.120 +
                            i * 0.020,
                        0.016
                    );
                }
            });

            ball(
                ctx,
                p,
                dark,
                0,
                -0.560,
                0.281,
                0.028
            );

            [-1, 1].forEach(s => {
                ctx.tube(
                    p,
                    dark,
                    [
                        [0, -0.560, 0.281],
                        [s * 0.045, -0.625, 0.286],
                        [s * 0.080, -0.660, 0.263]
                    ],
                    0.011,
                    5, 4
                );
            });
        },

        {
            hair: {
                top: 0.39,
                side: 0.93,
                hideExtreme: true
            },

            bandY: 0.56,
            frontZ: 0.39
        }
    );

    /* ====================================================================
       15. HAT_PIRATE — 해적 선장 모자

       입체 삼각 해적 모자.
       앞뒤 챙, 금색 파이핑, 해골 문양, 붉은 깃털.
       ==================================================================== */

    register(
        "hat_pirate",
        "해적 선장 모자",

        function (p, P, ch, ctx) {
            const dark = "#302B34";
            const gold = "#D6AF60";

            loft(
                ctx,
                p,
                "#26252D",
                [
                    [0.245, 0.528, 0.520],
                    [0.340, 0.563, 0.535],
                    [0.490, 0.487, 0.463],
                    [0.630, 0.280, 0.288],
                    [0.677, 0.050, 0.060]
                ],
                18
            );

            const front = [
                [-0.875, 0.310],
                [-0.765, 0.440],
                [-0.568, 0.495],
                [-0.335, 0.664],
                [-0.145, 0.786],
                [ 0.000, 0.805],
                [ 0.145, 0.786],
                [ 0.335, 0.664],
                [ 0.568, 0.495],
                [ 0.765, 0.440],
                [ 0.875, 0.310],
                [ 0.635, 0.222],
                [ 0.330, 0.250],
                [ 0.000, 0.280],
                [-0.330, 0.250],
                [-0.635, 0.222]
            ];

            ctx.patch(
                p,
                dark,
                front,
                0, 0, 0.390,
                0.125,
                {
                    side: T.DoubleSide
                }
            );

            const back = ctx.patch(
                p,
                "#292731",
                [
                    [-0.800, 0.305],
                    [-0.542, 0.475],
                    [-0.180, 0.665],
                    [ 0.000, 0.690],
                    [ 0.180, 0.665],
                    [ 0.542, 0.475],
                    [ 0.800, 0.305],
                    [ 0.530, 0.240],
                    [-0.530, 0.240]
                ],
                0,
                0,
                -0.530,
                0.105,
                {
                    side: T.DoubleSide
                }
            );

            back.rotation.x =
                -0.05;

            /*
             * 앞뒤 챙을 측면에서 연결.
             */

            [-1, 1].forEach(s => {
                ctx.tube(
                    p,
                    dark,
                    [
                        [s * 0.840, 0.326, 0.445],
                        [s * 0.760, 0.270, 0.130],
                        [s * 0.678, 0.276, -0.255],
                        [s * 0.800, 0.305, -0.464]
                    ],
                    0.055,
                    8, 6
                );
            });

            const outline =
                front
                    .slice(0, 11)
                    .map(v => [
                        v[0] * 0.965,
                        v[1] - 0.012,
                        0.521
                    ]);

            ctx.tube(
                p,
                gold,
                outline,
                0.014,
                20, 5
            );

            ctx.tube(
                p,
                "#BD9349",
                [
                    [-0.781, 0.307, -0.541],
                    [-0.490, 0.480, -0.550],
                    [0, 0.670, -0.562],
                    [0.490, 0.480, -0.550],
                    [0.781, 0.307, -0.541]
                ],
                0.014,
                14, 5
            );

            decal(
                ctx,
                p,
                "pirate-skull",
                skullPainter,
                0,
                0.530,
                0.519,
                0.310,
                0.310
            );

            /*
             * 붉은 깃털.
             */

            const feather = ctx.group(
                p,
                -0.490,
                0.510,
                -0.135
            );

            feather.rotation.z = 0.36;
            feather.rotation.y = -0.25;

            ctx.patch(
                feather,
                "#B33E54",
                [
                    [0, 0],
                    [-0.094, 0.130],
                    [-0.116, 0.297],
                    [-0.057, 0.459],
                    [0.025, 0.520],
                    [0.102, 0.340],
                    [0.104, 0.180]
                ],
                0, 0, 0,
                0.022,
                {
                    side: T.DoubleSide
                }
            );

            ctx.tube(
                feather,
                "#E48A85",
                [
                    [0, -0.025, 0.025],
                    [-0.003, 0.170, 0.027],
                    [0.012, 0.370, 0.027],
                    [0.025, 0.490, 0.027]
                ],
                0.008,
                8, 4
            );

            for (
                let i = 0;
                i < 3;
                i++
            ) {
                const y =
                    0.16 + i * 0.095;

                [-1, 1].forEach(s => {
                    ctx.link(
                        feather,
                        "#CB6570",
                        [0, y, 0.028],
                        [s * 0.073, y + 0.075, 0.028],
                        0.004,
                        4
                    );
                });
            }
        },

        {
            hair: {
                top: 0.49,
                side: 0.94,
                hideExtreme: true
            },

            bandY: 0.55,
            frontZ: 0.54
        }
    );

    /* ====================================================================
       16. HAT_DINO — 공룡 탈 모자

       얼굴 구멍, 위턱 주둥이,
       둥근 눈, 이빨, 후면 등 가시.
       ==================================================================== */

    function animalEye(
        ctx,
        parent,
        x, y, z,
        size,
        pupilColor = "#292B31",
        rotationY = 0
    ) {
        const group = ctx.group(
            parent,
            x, y, z
        );

        group.rotation.y =
            rotationY;

        ctx.ell(
            group,
            "#FFF7DC",
            0, 0, 0,
            size,
            size * 1.08,
            size * 0.50,
            10, 6
        );

        ctx.ell(
            group,
            pupilColor,
            0, 0, size * 0.38,
            size * 0.52,
            size * 0.66,
            size * 0.25,
            8, 6
        );

        ball(
            ctx,
            group,
            "#FFFFFF",
            -size * 0.16,
            size * 0.24,
            size * 0.60,
            size * 0.18
        );

        return group;
    }

    function upperTeeth(
        ctx,
        parent,
        color,
        count,
        halfWidth,
        centerY,
        curve,
        z,
        size
    ) {
        for (
            let i = 0;
            i < count;
            i++
        ) {
            const t =
                count > 1
                    ? i / (count - 1)
                    : 0.5;

            const x =
                (t * 2 - 1) *
                halfWidth;

            const y =
                centerY -
                Math.pow(
                    Math.abs(t * 2 - 1),
                    2
                ) * curve;

            const tooth = ctx.patch(
                parent,
                color,
                [
                    [-size * 0.50, 0.018],
                    [ size * 0.50, 0.018],
                    [ size * 0.30, -size * 0.45],
                    [0, -size],
                    [-size * 0.25, -size * 0.45]
                ],
                x, y, z,
                0.027
            );

            tooth.rotation.z =
                (t * 2 - 1) *
                0.16;
        }
    }

    register(
        "hat_dino",
        "공룡 탈 모자",

        function (p, P, ch, ctx) {
            const green = "#75B85B";
            const darkGreen = "#4D914D";

            hood(
                ctx,
                p,
                green,
                {
                    rx: 0.625,
                    ry: 0.654,
                    rz: 0.625,
                    aperture: PI * 0.36,
                    trim: darkGreen,
                    trimThickness: 0.025
                }
            );

            /*
             * 머리 위의 둥근 공룡 주둥이.
             */

            ell(
                ctx,
                p,
                green,
                0,
                0.440,
                0.450,
                0.396,
                0.195,
                0.293
            );

            ell(
                ctx,
                p,
                "#A5CE70",
                0,
                0.392,
                0.613,
                0.343,
                0.080,
                0.110
            );

            [-1, 1].forEach(s => {
                ell(
                    ctx,
                    p,
                    green,
                    s * 0.300,
                    0.560,
                    0.330,
                    0.143,
                    0.160,
                    0.130
                );

                animalEye(
                    ctx,
                    p,
                    s * 0.300,
                    0.574,
                    0.440,
                    0.092,
                    "#263D2A",
                    s * 0.20
                );

                const nostril =
                    ctx.ell(
                        p,
                        darkGreen,
                        s * 0.142,
                        0.490,
                        0.709,
                        0.033,
                        0.022,
                        0.009,
                        8, 4
                    );

                nostril.rotation.z =
                    -s * 0.27;
            });

            upperTeeth(
                ctx,
                p,
                "#FFF8DF",
                6,
                0.295,
                0.362,
                0.055,
                0.559,
                0.083
            );

            /*
             * 정수리에서 뒤통수로 이어지는 등 가시.
             */

            [
                [0.00, 0.633, 0.018, 0.136],
                [0.00, 0.565, -0.260, 0.142],
                [0.00, 0.393, -0.470, 0.130],
                [0.00, 0.118, -0.600, 0.110],
                [0.00, -0.160, -0.602, 0.077]
            ].forEach((v, i) => {
                const n = new T.Vector3(
                    0,
                    v[1],
                    v[2]
                ).normalize();

                coneBetween(
                    ctx,
                    p,
                    i % 2 === 0
                        ? "#E2B759"
                        : "#D99D47",
                    [v[0], v[1], v[2]],
                    [
                        v[0],
                        v[1] + n.y * v[3],
                        v[2] + n.z * v[3]
                    ],
                    0.090 - i * 0.008,
                    0.009,
                    5
                );
            });

            /*
             * 뒤통수 양쪽의 둥근 비늘 무늬.
             */

            [-1, 1].forEach(s => {
                for (
                    let i = 0;
                    i < 3;
                    i++
                ) {
                    const spot = ctx.ell(
                        p,
                        "#589C50",
                        s * (
                            0.355 +
                            i * 0.044
                        ),
                        0.28 -
                            i * 0.16,
                        -0.474 +
                            i * 0.035,
                        0.066,
                        0.044,
                        0.018,
                        8, 5
                    );

                    spot.rotation.y =
                        PI - s * 0.42;
                }
            });
        },

        {
            hair: {
                hide: true
            },

            fullCover: true,
            bandY: 0.60,
            frontZ: 0.56
        }
    );

    /* ====================================================================
       17. HAT_SHARK — 상어 탈 모자

       청회색 등, 하얀 입 주변,
       삼각 이빨, 등지느러미, 양옆 지느러미.
       ==================================================================== */

    register(
        "hat_shark",
        "상어 탈 모자",

        function (p, P, ch, ctx) {
            const blue = "#7196AD";
            const darkBlue = "#52788F";
            const white = "#F1F4EF";

            const result = hood(
                ctx,
                p,
                blue,
                {
                    rx: 0.637,
                    ry: 0.658,
                    rz: 0.646,
                    aperture: PI * 0.36
                }
            );

            const o = result.opening;

            frontTorus(
                ctx,
                p,
                white,
                0,
                o.y,
                o.z + 0.012,
                o.rx - 0.003,
                o.ry - 0.003,
                0.050,
                30
            );

            frontTorus(
                ctx,
                p,
                "#BD7A80",
                0,
                o.y,
                o.z + 0.034,
                o.rx - 0.039,
                o.ry - 0.039,
                0.015,
                28
            );

            ell(
                ctx,
                p,
                blue,
                0,
                0.458,
                0.425,
                0.384,
                0.151,
                0.280
            );

            ell(
                ctx,
                p,
                white,
                0,
                0.394,
                0.534,
                0.335,
                0.063,
                0.184
            );

            upperTeeth(
                ctx,
                p,
                "#FFFDF3",
                7,
                0.316,
                0.358,
                0.070,
                0.592,
                0.093
            );

            /*
             * 下턱 가장자리 이빨.
             */

            for (
                let i = 0;
                i < 5;
                i++
            ) {
                const x =
                    -0.236 +
                    i * 0.118;

                const y =
                    -0.505 +
                    Math.abs(x) * 0.23;

                ctx.patch(
                    p,
                    "#FFFCF3",
                    [
                        [-0.031, -0.020],
                        [ 0.031, -0.020],
                        [ 0.000,  0.065]
                    ],
                    x,
                    y,
                    o.z + 0.054,
                    0.021
                );
            }

            /*
             * 상어 특유의 작은 검은 눈.
             */

            [-1, 1].forEach(s => {
                const eye = ctx.group(
                    p,
                    s * 0.449,
                    0.412,
                    0.390
                );

                eye.rotation.y =
                    s * 0.58;

                ell(
                    ctx,
                    eye,
                    "#252E39",
                    0, 0, 0,
                    0.070,
                    0.067,
                    0.028
                );

                ball(
                    ctx,
                    eye,
                    "#F5FBFF",
                    -0.018,
                    0.021,
                    0.025,
                    0.017
                );

                /*
                 * 입체 아가미 3줄.
                 */

                for (
                    let i = 0;
                    i < 3;
                    i++
                ) {
                    ctx.tube(
                        p,
                        darkBlue,
                        [
                            [
                                s * 0.600,
                                0.133,
                                0.130 - i * 0.072
                            ],
                            [
                                s * 0.635,
                                0.042,
                                0.115 - i * 0.072
                            ],
                            [
                                s * 0.613,
                                -0.064,
                                0.090 - i * 0.072
                            ]
                        ],
                        0.010,
                        5, 4
                    );
                }

                const fin = ctx.patch(
                    p,
                    blue,
                    [
                        [0.000, 0.080],
                        [0.230, 0.010],
                        [0.350, -0.120],
                        [0.145, -0.096],
                        [0.000, -0.025]
                    ],
                    s * 0.550,
                    -0.180,
                    -0.160,
                    0.060,
                    {
                        side: T.DoubleSide
                    }
                );

                fin.scale.x = s;
                fin.rotation.y =
                    s * 0.45;
            });

            /*
             * 등지느러미.
             * XY 패치를 90도 회전하여 YZ 평면에 배치.
             */

            const dorsal = ctx.patch(
                p,
                darkBlue,
                [
                    [-0.230, 0],
                    [-0.040, 0.355],
                    [ 0.035, 0.387],
                    [ 0.105, 0.187],
                    [ 0.255, 0]
                ],
                0.030,
                0.560,
                -0.145,
                0.062
            );

            dorsal.rotation.y =
                PI / 2;
        },

        {
            hair: {
                hide: true
            },

            fullCover: true,
            bandY: 0.62,
            frontZ: 0.55
        }
    );

    /* ====================================================================
       18. HAT_KNIGHT — 기사 투구

       은색 금속 헬멧.
       실제 시야 슬릿, 턱 보호대,
       리벳, 중앙 보강재, 통풍구.
       ==================================================================== */

    register(
        "hat_knight",
        "기사 투구",

        function (p, P, ch, ctx) {
            const steel = "#A9B6C3";
            const dark = "#657382";

            const metal = {
                phong: true,
                shine: 85,
                specular: "#F4FBFF"
            };

            hood(
                ctx,
                p,
                steel,
                {
                    rx: 0.620,
                    ry: 0.656,
                    rz: 0.625,
                    aperture: PI * 0.37,
                    trim: dark,
                    trimThickness: 0.026,
                    material: metal
                }
            );

            /*
             * 중앙 보강재.
             */

            ctx.tube(
                p,
                "#DFE7EE",
                [
                    [0, 0.333, 0.530],
                    [0, 0.563, 0.351],
                    [0, 0.661, 0.005],
                    [0, 0.570, -0.330],
                    [0, 0.260, -0.590]
                ],
                0.027,
                12, 5,
                metal
            );

            /*
             * 투구 앞쪽 상단 바이저.
             * 눈 높이 y=0을 가로지르는 부분은 비워 둡니다.
             */

            ctx.patch(
                p,
                steel,
                [
                    [-0.486, 0.115],
                    [-0.425, 0.338],
                    [-0.262, 0.418],
                    [ 0.000, 0.441],
                    [ 0.262, 0.418],
                    [ 0.425, 0.338],
                    [ 0.486, 0.115],
                    [ 0.242, 0.107],
                    [ 0.000, 0.085],
                    [-0.242, 0.107]
                ],
                0, 0, 0.354,
                0.231,
                metal
            );

            /*
             * 슬릿 하단의 턱 보호대.
             */

            ctx.patch(
                p,
                "#94A4B4",
                [
                    [-0.476, -0.108],
                    [-0.237, -0.098],
                    [ 0.000, -0.120],
                    [ 0.237, -0.098],
                    [ 0.476, -0.108],
                    [ 0.395, -0.325],
                    [ 0.210, -0.485],
                    [ 0.000, -0.524],
                    [-0.210, -0.485],
                    [-0.395, -0.325]
                ],
                0, 0, 0.335,
                0.249,
                metal
            );

            /*
             * 눈 구멍은 실제 상판과 하판 사이에 존재.
             * 검은 평면으로 눈을 덮지 않습니다.
             */

            ctx.tube(
                p,
                "#536172",
                [
                    [-0.455, 0.111, 0.590],
                    [-0.230, 0.101, 0.593],
                    [0, 0.080, 0.596],
                    [0.230, 0.101, 0.593],
                    [0.455, 0.111, 0.590]
                ],
                0.015,
                10, 5
            );

            ctx.tube(
                p,
                "#D9E2E9",
                [
                    [-0.453, -0.109, 0.591],
                    [-0.230, -0.099, 0.593],
                    [0, -0.119, 0.595],
                    [0.230, -0.099, 0.593],
                    [0.453, -0.109, 0.591]
                ],
                0.013,
                10, 5,
                metal
            );

            [-1, 1].forEach(s => {
                const joint = ctx.group(
                    p,
                    s * 0.584,
                    0.042,
                    0.126
                );

                joint.rotation.y =
                    s * PI / 2;

                ell(
                    ctx,
                    joint,
                    "#546371",
                    0, 0, 0,
                    0.120,
                    0.120,
                    0.034,
                    metal
                );

                ell(
                    ctx,
                    joint,
                    "#CAD5DF",
                    0, 0, 0.034,
                    0.091,
                    0.091,
                    0.031,
                    metal
                );

                ctx.box(
                    joint,
                    "#657586",
                    0, 0, 0.066,
                    0.075,
                    0.012,
                    0.010
                );

                /*
                 * 바이저 양끝을 이어 주는 금속 프레임.
                 */

                ctx.roundBox(
                    p,
                    dark,
                    s * 0.445,
                    0.002,
                    0.543,
                    0.061,
                    0.269,
                    0.070,
                    0.015,
                    metal
                );

                for (
                    let i = 0;
                    i < 3;
                    i++
                ) {
                    ball(
                        ctx,
                        p,
                        "#DDE5ED",
                        s * (
                            0.286 +
                            i * 0.060
                        ),
                        -0.213 -
                            i * 0.026,
                        0.592,
                        0.020,
                        metal
                    );
                }
            });

            /*
             * 장식형 통풍구.
             */

            for (
                let i = -2;
                i <= 2;
                i++
            ) {
                ctx.roundBox(
                    p,
                    "#4B5665",
                    i * 0.070,
                    -0.294,
                    0.587,
                    0.027,
                    0.111,
                    0.009,
                    0.003
                );
            }
        },

        {
            hair: {
                hide: true
            },

            fullCover: true,
            bandY: 0.52,
            frontZ: 0.52
        }
    );

    /* ====================================================================
       19. HAT_CHICK — 병아리 모자

       노란 병아리 탈, 주황색 부리,
       볼터치, 짧은 깃털, 양옆 작은 날개.
       ==================================================================== */

    register(
        "hat_chick",
        "병아리 모자",

        function (p, P, ch, ctx) {
            const yellow = "#F3CF57";

            hood(
                ctx,
                p,
                yellow,
                {
                    rx: 0.626,
                    ry: 0.648,
                    rz: 0.622,
                    aperture: PI * 0.365,
                    trim: "#E8B74D",
                    trimThickness: 0.027
                }
            );

            ell(
                ctx,
                p,
                yellow,
                0, 0.489, 0.350,
                0.356,
                0.198,
                0.270
            );

            [-1, 1].forEach(s => {
                animalEye(
                    ctx,
                    p,
                    s * 0.170,
                    0.545,
                    0.527,
                    0.065,
                    "#41342B",
                    s * 0.08
                );

                ctx.ell(
                    p,
                    "#EEA17B",
                    s * 0.278,
                    0.455,
                    0.521,
                    0.064,
                    0.033,
                    0.013,
                    8, 5
                );

                const wing = ell(
                    ctx,
                    p,
                    "#E8BC48",
                    s * 0.595,
                    -0.065,
                    -0.025,
                    0.086,
                    0.220,
                    0.170
                );

                wing.rotation.z =
                    -s * 0.16;
            });

            /*
             * 위아래로 나뉜 작은 부리.
             */

            ctx.patch(
                p,
                "#F1A044",
                [
                    [-0.106, 0.025],
                    [0, 0.073],
                    [0.106, 0.025],
                    [0, -0.029]
                ],
                0,
                0.428,
                0.594,
                0.072
            );

            ctx.patch(
                p,
                "#D98B33",
                [
                    [-0.087, 0.018],
                    [ 0.087, 0.018],
                    [ 0.000, -0.041]
                ],
                0,
                0.403,
                0.611,
                0.041
            );

            /*
             * 병아리 정수리의 세 가닥 깃털.
             */

            [
                [-0.093, 0.643, -0.030, -0.18],
                [ 0.003, 0.680, -0.025, -0.05],
                [ 0.093, 0.641, -0.037,  0.24]
            ].forEach((v, i) => {
                const feather =
                    ctx.ell(
                        p,
                        i === 1
                            ? "#FFDF78"
                            : yellow,
                        v[0],
                        v[1],
                        v[2],
                        0.058,
                        0.125,
                        0.058,
                        9, 6
                    );

                feather.rotation.z =
                    v[3];

                feather.rotation.x =
                    -0.27;
            });
        },

        {
            hair: {
                hide: true
            },

            fullCover: true,
            bandY: 0.55,
            frontZ: 0.53
        }
    );

    /* ====================================================================
       20. HAT_PARTY — 파티 고깔

       보라색 고깔, 알록달록 색종이 무늬,
       작은 금색 띠, 솜 방울, 턱끈.
       ==================================================================== */

    register(
        "hat_party",
        "파티 고깔",

        function (p, P, ch, ctx) {
            const group = ctx.group(
                p,
                0.055,
                0.455,
                0
            );

            group.rotation.z = -0.13;

            ctx.loft(
                group,
                ctx.mat(
                    "#FFFFFF",
                    {
                        map: partyTexture(ctx)
                    }
                ),
                [
                    [0.000, 0.295, 0.292],
                    [0.035, 0.305, 0.300],
                    [0.150, 0.257, 0.253],
                    [0.350, 0.158, 0.155],
                    [0.550, 0.057, 0.055],
                    [0.630, 0.018, 0.018]
                ],
                0, 0, 0,
                20
            );

            horizontalTorus(
                ctx,
                group,
                "#F2C46D",
                0, 0.020, 0,
                0.299,
                0.021,
                0.98,
                26
            );

            pompom(
                ctx,
                group,
                "#F6ADC9",
                0,
                0.660,
                0,
                0.082
            );

            [-1, 1].forEach(s => {
                ctx.tube(
                    p,
                    "#B8A0E4",
                    [
                        [0.055 + s * 0.294, 0.467, 0],
                        [s * 0.490, 0.163, 0.133],
                        [s * 0.493, -0.160, 0.200],
                        [s * 0.245, -0.410, 0.274],
                        [0, -0.521, 0.248]
                    ],
                    0.009,
                    12, 4
                );
            });
        },

        {
            hair: {
                top: 0.58,
                side: 0.99
            },

            bandY: 0.49,
            frontZ: 0.36
        }
    );

    /* ====================================================================
       21. HAT_STRAW — 밀짚모자

       넓은 원형 챙.
       짚 직조 텍스처, 동심원 짚 결,
       붉은 리본과 뒤쪽 매듭.
       ==================================================================== */

    register(
        "hat_straw",
        "밀짚모자",

        function (p, P, ch, ctx) {
            const strawMat = ctx.mat(
                "#FFFFFF",
                {
                    map: strawTexture(ctx)
                }
            );

            const ribbon =
                "#AF4A42";

            ring(
                ctx,
                p,
                strawMat,
                0.306,
                0.440,
                0.831,
                0.058,
                0.95,
                36
            );

            /*
             * 밀짚 챙 가장자리의 말아 감은 결.
             */

            horizontalTorus(
                ctx,
                p,
                "#CFA85D",
                0, 0.304, 0,
                0.820,
                0.025,
                0.95,
                36
            );

            for (
                let i = 0;
                i < 5;
                i++
            ) {
                horizontalTorus(
                    ctx,
                    p,
                    i % 2 === 0
                        ? "#D1AB63"
                        : "#E9CB86",
                    0,
                    0.339,
                    0,
                    0.565 +
                        i * 0.049,
                    0.006,
                    0.95,
                    28
                );
            }

            loft(
                ctx,
                p,
                strawMat,
                [
                    [0.310, 0.543, 0.526],
                    [0.370, 0.563, 0.543],
                    [0.485, 0.540, 0.520],
                    [0.590, 0.476, 0.463],
                    [0.645, 0.400, 0.390],
                    [0.660, 0.265, 0.260],
                    [0.665, 0.020, 0.020]
                ],
                24
            );

            ctx.band(
                p,
                ribbon,
                0, 0.401, 0,
                0.571,
                0.550,
                0.102,
                24
            );

            const bow = ctx.group(
                p,
                0.083,
                0.397,
                -0.551
            );

            bow.rotation.y = PI;

            [-1, 1].forEach(s => {
                const lobe = ctx.ell(
                    bow,
                    ribbon,
                    s * 0.115,
                    0,
                    0.032,
                    0.139,
                    0.067,
                    0.040,
                    10, 6
                );

                lobe.rotation.z =
                    s * 0.20;

                const tail = ctx.patch(
                    bow,
                    ribbon,
                    [
                        [-0.033, 0.030],
                        [ 0.051, 0.030],
                        [ 0.125, -0.211],
                        [ 0.055, -0.180],
                        [ 0.012, -0.224]
                    ],
                    0, 0, 0.038,
                    0.014
                );

                tail.scale.x = s;
            });

            ctx.roundBox(
                bow,
                "#873630",
                0, 0, 0.060,
                0.080,
                0.091,
                0.050,
                0.010
            );
        },

        {
            hair: {
                top: 0.48,
                side: 0.95,
                hideExtreme: true
            },

            bandY: 0.49,
            frontZ: 0.54
        }
    );

    /* ====================================================================
       22. HAT_BERET — 베레모

       비대칭으로 눌린 버건디 베레모.
       울 소재, 접힌 하단, 작은 정수리 꼭지.
       ==================================================================== */

    register(
        "hat_beret",
        "베레모",

        function (p, P, ch, ctx) {
            const color = "#873E53";

            const mat = ctx.mat(
                "#FFFFFF",
                {
                    map: velvetTexture(
                        ctx,
                        color
                    )
                }
            );

            const body = ctx.loft(
                p,
                mat,
                [
                    [0.310, 0.488, 0.468],
                    [0.350, 0.565, 0.531, 0, -0.045],
                    [0.410, 0.659, 0.596, -0.018, -0.075],
                    [0.500, 0.666, 0.600, -0.030, -0.095],
                    [0.585, 0.545, 0.520, -0.035, -0.110],
                    [0.638, 0.345, 0.330, -0.040, -0.125],
                    [0.662, 0.080, 0.080, -0.040, -0.135]
                ],
                0, 0, 0,
                24
            );

            body.rotation.z =
                -0.075;

            ctx.band(
                p,
                "#552B39",
                0,
                0.323,
                0,
                0.517,
                0.496,
                0.065,
                20
            );

            coneBetween(
                ctx,
                p,
                "#873E53",
                [-0.173, 0.658, -0.042],
                [-0.204, 0.730, -0.057],
                0.031,
                0.023,
                8
            );

            /*
             * 오른쪽 아래의 작은 금속 배지.
             */

            const pin = ctx.group(
                p,
                0.365,
                0.370,
                0.378
            );

            pin.rotation.y =
                0.53;

            ctx.patch(
                pin,
                "#D9B875",
                starPoints(
                    0.051,
                    0.024,
                    5
                ),
                0, 0, 0,
                0.013,
                {
                    shine: 75
                }
            );
        },

        {
            hair: {
                top: 0.49,
                side: 0.97,
                hideExtreme: true
            },

            bandY: 0.54,
            frontZ: 0.47
        }
    );

    /* ====================================================================
       23. HAT_GRAD — 학사모

       실제 두께가 있는 사각 상판.
       둥근 아래 몸체, 황금 술과 매듭.
       ==================================================================== */

    register(
        "hat_grad",
        "학사모",

        function (p, P, ch, ctx) {
            const dark = "#292B38";

            loft(
                ctx,
                p,
                dark,
                [
                    [0.278, 0.500, 0.482],
                    [0.323, 0.533, 0.511],
                    [0.455, 0.507, 0.489],
                    [0.590, 0.416, 0.407],
                    [0.630, 0.280, 0.280]
                ],
                20
            );

            const board = ctx.group(
                p,
                0,
                0.649,
                0
            );

            board.rotation.y =
                PI / 4;

            ctx.box(
                board,
                "#222430",
                0, 0, 0,
                1.075,
                0.060,
                1.075
            );

            ctx.box(
                board,
                "#353745",
                0, 0.034, 0,
                1.064,
                0.015,
                1.064
            );

            ctx.box(
                board,
                "#181B24",
                0, -0.032, 0,
                1.065,
                0.010,
                1.065
            );

            ball(
                ctx,
                p,
                "#BE9B4E",
                0,
                0.702,
                0,
                0.036
            );

            ctx.tube(
                p,
                "#D5B15B",
                [
                    [0, 0.704, 0],
                    [0.280, 0.704, 0.118],
                    [0.588, 0.692, 0.185],
                    [0.680, 0.610, 0.203],
                    [0.690, 0.410, 0.207]
                ],
                0.012,
                10, 5
            );

            ball(
                ctx,
                p,
                "#E7C56F",
                0.690,
                0.410,
                0.207,
                0.030
            );

            ctx.loft(
                p,
                "#D1A94E",
                [
                    [-0.175, 0.065, 0.058],
                    [-0.142, 0.065, 0.059],
                    [-0.049, 0.037, 0.035],
                    [0.000, 0.022, 0.022]
                ],
                0.690,
                0.390,
                0.207,
                12,
                {},
                0.11
            );

            ctx.band(
                p,
                "#F0D38B",
                0.690,
                0.349,
                0.207,
                0.043,
                0.041,
                0.026,
                10
            );
        },

        {
            hair: {
                top: 0.48,
                side: 0.94,
                hideExtreme: true
            },

            bandY: 0.59,
            frontZ: 0.50
        }
    );

    /* ====================================================================
       24. HAT_WITCH — 마녀 모자

       넓은 챙, 비대칭 굽은 꼭대기,
       보라색 띠, 금속 버클, 작은 별 장식.
       ==================================================================== */

    register(
        "hat_witch",
        "마녀 모자",

        function (p, P, ch, ctx) {
            const black = "#343044";
            const purple = "#694C9B";

            ring(
                ctx,
                p,
                black,
                0.306,
                0.425,
                0.923,
                0.052,
                0.95,
                36
            );

            horizontalTorus(
                ctx,
                p,
                "#514560",
                0, 0.311, 0,
                0.917,
                0.023,
                0.95,
                36
            );

            loft(
                ctx,
                p,
                black,
                [
                    [0.310, 0.558, 0.530],
                    [0.430, 0.528, 0.509],
                    [0.590, 0.432, 0.415, -0.015, 0.025],
                    [0.760, 0.329, 0.307, -0.055, 0.075],
                    [0.910, 0.228, 0.218, -0.095, 0.140],
                    [1.045, 0.133, 0.130, -0.110, 0.245],
                    [1.120, 0.065, 0.063, -0.085, 0.377],
                    [1.140, 0.012, 0.012, -0.040, 0.485]
                ],
                20
            );

            ctx.band(
                p,
                purple,
                0, 0.397, 0,
                0.556,
                0.530,
                0.139,
                24
            );

            const buckle = ctx.group(
                p,
                0.03,
                0.405,
                0.537
            );

            ctx.mesh(
                buckle,
                AV2.FACE.frameGeometry(
                    ctx,
                    0.188,
                    0.151,
                    0.022,
                    0.027,
                    0.025
                ),
                "#D8B365",
                0, 0, 0,
                {
                    shine: 78,
                    specular: "#FFDF91"
                }
            );

            ctx.box(
                buckle,
                "#E5C477",
                0, 0, 0.020,
                0.022,
                0.105,
                0.015,
                {
                    shine: 65
                }
            );

            /*
             * 모자 몸통의 별 브로치.
             */

            const star = ctx.patch(
                p,
                "#E4C777",
                starPoints(
                    0.067,
                    0.030,
                    5
                ),
                -0.250,
                0.619,
                0.334,
                0.014,
                {
                    shine: 62
                }
            );

            star.rotation.y =
                -0.47;

            star.rotation.z =
                -0.20;
        },

        {
            hair: {
                top: 0.48,
                side: 0.95,
                hideExtreme: true
            },

            bandY: 0.56,
            frontZ: 0.47
        }
    );

    /* ====================================================================
       25. HAT_TOP — 실크햇

       클래식 검은 실크햇.
       둥근 챙, 원통형 몸체, 와인색 띠.
       ==================================================================== */

    register(
        "hat_top",
        "실크햇",

        function (p, P, ch, ctx) {
            const silk = "#282A36";

            const satin = {
                phong: true,
                shine: 32,
                specular: "#66687A"
            };

            ring(
                ctx,
                p,
                silk,
                0.309,
                0.430,
                0.748,
                0.059,
                0.93,
                32,
                satin
            );

            horizontalTorus(
                ctx,
                p,
                "#444452",
                0, 0.310, 0,
                0.742,
                0.020,
                0.93,
                32
            );

            loft(
                ctx,
                p,
                silk,
                [
                    [0.312, 0.543, 0.526],
                    [0.380, 0.532, 0.516],
                    [0.540, 0.493, 0.481],
                    [0.720, 0.502, 0.487],
                    [0.845, 0.544, 0.519],
                    [0.894, 0.541, 0.516],
                    [0.908, 0.514, 0.490],
                    [0.909, 0.020, 0.020]
                ],
                24,
                satin
            );

            ctx.band(
                p,
                "#843D4D",
                0, 0.390, 0,
                0.548,
                0.529,
                0.135,
                24,
                {
                    shine: 38
                }
            );

            horizontalTorus(
                ctx,
                p,
                "#B35D68",
                0, 0.447, 0,
                0.530,
                0.009,
                0.966,
                24
            );

            const clasp = ctx.group(
                p,
                0.280,
                0.390,
                0.454
            );

            clasp.rotation.y = 0.52;

            ctx.roundBox(
                clasp,
                "#BFA36D",
                0, 0, 0,
                0.078,
                0.095,
                0.018,
                0.006,
                {
                    shine: 70
                }
            );

            ctx.roundBox(
                clasp,
                "#60353E",
                0, 0, 0.012,
                0.047,
                0.061,
                0.012,
                0.004
            );
        },

        {
            hair: {
                top: 0.48,
                side: 0.95,
                hideExtreme: true
            },

            bandY: 0.57,
            frontZ: 0.52
        }
    );

    /* ====================================================================
       26. HAT_VIKING — 바이킹 투구

       철제 반구형 투구, 보강재, 금속 리벳.
       양쪽으로 올라가는 아이보리색 곡선 뿔.
       ==================================================================== */

    register(
        "hat_viking",
        "바이킹 투구",

        function (p, P, ch, ctx) {
            const steel = "#8594A4";
            const dark = "#566473";

            const metal = {
                phong: true,
                shine: 80,
                specular: "#DEE8F1"
            };

            loft(
                ctx,
                p,
                steel,
                [
                    [0.205, 0.575, 0.554],
                    [0.300, 0.600, 0.574],
                    [0.460, 0.555, 0.533],
                    [0.590, 0.410, 0.401],
                    [0.683, 0.223, 0.223],
                    [0.706, 0.035, 0.035]
                ],
                24,
                metal
            );

            ctx.band(
                p,
                dark,
                0, 0.260, 0,
                0.620,
                0.592,
                0.123,
                24,
                metal
            );

            ctx.tube(
                p,
                "#C5D0D9",
                [
                    [0, 0.272, 0.596],
                    [0, 0.492, 0.467],
                    [0, 0.705, 0],
                    [0, 0.492, -0.467],
                    [0, 0.272, -0.596]
                ],
                0.032,
                12, 5,
                metal
            );

            for (
                let i = 0;
                i < 12;
                i++
            ) {
                const a =
                    TAU * i / 12;

                ball(
                    ctx,
                    p,
                    "#C5C9C8",
                    Math.sin(a) * 0.615,
                    0.260,
                    Math.cos(a) * 0.590,
                    0.024,
                    metal
                );
            }

            [-1, 1].forEach(s => {
                const base = ctx.group(
                    p,
                    s * 0.537,
                    0.445,
                    -0.012
                );

                base.rotation.z =
                    -s * 0.84;

                ctx.band(
                    base,
                    "#65717C",
                    0, 0, 0,
                    0.165,
                    0.154,
                    0.100,
                    12,
                    metal
                );

                /*
                 * 곡선형 뿔을 하나의 loft로 생성.
                 * 각 단면의 centerX를 이동시켜 뿔이 휘어짐.
                 */

                const horn = ctx.loft(
                    p,
                    "#F0DFC0",
                    [
                        [0.000, 0.137, 0.131, 0.000, 0.000],
                        [0.095, 0.133, 0.125, 0.000, 0.110],
                        [0.190, 0.109, 0.101, -0.005, 0.200],
                        [0.310, 0.080, 0.073, -0.010, 0.260],
                        [0.435, 0.049, 0.045, -0.016, 0.282],
                        [0.535, 0.017, 0.016, -0.024, 0.265],
                        [0.570, 0.002, 0.002, -0.025, 0.250]
                    ],
                    s * 0.550,
                    0.405,
                    -0.012,
                    12,
                    {
                        shine: 24
                    }
                );

                horn.scale.x = s;

                /*
                 * 뿔 밑부분의 결.
                 */

                for (
                    let i = 0;
                    i < 2;
                    i++
                ) {
                    const rr =
                        0.128 -
                        i * 0.015;

                    horizontalTorus(
                        ctx,
                        p,
                        "#CEBA95",
                        s * (
                            0.550 +
                            0.118 +
                            i * 0.085
                        ),
                        0.505 +
                            i * 0.088,
                        -0.014,
                        rr,
                        0.009,
                        0.94,
                        14
                    );
                }
            });

            ctx.patch(
                p,
                "#BAC5CE",
                [
                    [-0.077, 0.070],
                    [ 0.077, 0.070],
                    [ 0.050, -0.125],
                    [ 0.000, -0.166],
                    [-0.050, -0.125]
                ],
                0,
                0.211,
                0.583,
                0.030,
                metal
            );
        },

        {
            hair: {
                top: 0.49,
                side: 0.95,
                hideExtreme: true
            },

            bandY: 0.54,
            frontZ: 0.55
        }
    );

    /* ====================================================================
       27. HAT_RIBBON — 리본 핀

       실제 접힌 리본 형태.
       가운데 매듭, 두 갈래 꼬리, 금속 머리핀.
       기존 헤어를 최대한 그대로 유지.
       ==================================================================== */

    register(
        "hat_ribbon",
        "리본 핀",

        function (p, P, ch, ctx) {
            const pink = "#DD759B";
            const darkPink = "#B74F78";

            const bow = ctx.group(
                p,
                -0.414,
                0.405,
                0.410
            );

            bow.rotation.y = -0.42;
            bow.rotation.z = 0.29;

            [-1, 1].forEach(s => {
                const loop = ctx.patch(
                    bow,
                    pink,
                    [
                        [0.000, -0.034],
                        [0.110, -0.102],
                        [0.222, -0.100],
                        [0.239,  0.075],
                        [0.185,  0.115],
                        [0.085,  0.072],
                        [0.000,  0.026]
                    ],
                    0, 0, -0.020,
                    0.084
                );

                loop.scale.x = s;

                const fold = ctx.ell(
                    bow,
                    darkPink,
                    s * 0.102,
                    -0.005,
                    0.066,
                    0.078,
                    0.026,
                    0.014,
                    8, 5
                );

                fold.rotation.z =
                    s * 0.17;

                const tail = ctx.patch(
                    bow,
                    "#CF648A",
                    [
                        [-0.025, 0.025],
                        [ 0.067, 0.025],
                        [ 0.130, -0.190],
                        [ 0.064, -0.165],
                        [ 0.022, -0.220]
                    ],
                    0,
                    -0.017,
                    0.005,
                    0.023
                );

                tail.scale.x = s;
            });

            ctx.roundBox(
                bow,
                "#E68FAE",
                0, 0, 0.048,
                0.102,
                0.122,
                0.105,
                0.020
            );

            ctx.tube(
                bow,
                "#F6B0C6",
                [
                    [-0.036, 0.038, 0.104],
                    [0, 0.048, 0.106],
                    [0.036, 0.038, 0.104]
                ],
                0.006,
                5, 4
            );

            ctx.roundBox(
                bow,
                "#C5A779",
                0,
                -0.008,
                -0.055,
                0.310,
                0.027,
                0.027,
                0.006,
                {
                    shine: 65
                }
            );

            /*
             * 작은 진주 장식.
             */

            ball(
                ctx,
                bow,
                "#FFF4E9",
                0,
                0,
                0.110,
                0.030,
                {
                    shine: 75,
                    specular: "#FFFFFF"
                }
            );
        },

        {
            hair: {
                side: 1
            },

            bandY: 0.55,
            frontZ: 0.48
        }
    );

    /* ====================================================================
       28. HAT_SANTA — 산타 모자

       부드러운 붉은 천, 뒤쪽으로 휘어진 모자,
       두꺼운 하얀 털단과 솜 방울.
       ==================================================================== */

    register(
        "hat_santa",
        "산타 모자",

        function (p, P, ch, ctx) {
            const red = "#C83D4C";
            const white = "#F8F3E8";

            const fabric = ctx.mat(
                "#FFFFFF",
                {
                    map: velvetTexture(
                        ctx,
                        red
                    )
                }
            );

            loft(
                ctx,
                p,
                fabric,
                [
                    [0.250, 0.544, 0.522],
                    [0.360, 0.569, 0.545],
                    [0.490, 0.491, 0.465, -0.018],
                    [0.620, 0.376, 0.358, -0.060, 0.035],
                    [0.735, 0.263, 0.249, -0.145, 0.075],
                    [0.820, 0.145, 0.143, -0.230, 0.165],
                    [0.865, 0.080, 0.082, -0.265, 0.245],
                    [0.876, 0.025, 0.026, -0.275, 0.340]
                ],
                24
            );

            /*
             * 접혀 늘어진 모자 끝.
             */

            ctx.loft(
                p,
                fabric,
                [
                    [0.000, 0.020, 0.022, -0.025, 0.115],
                    [0.070, 0.070, 0.068, -0.020, 0.080],
                    [0.140, 0.107, 0.103, 0.000, 0.030],
                    [0.190, 0.112, 0.110, 0.025, 0.000]
                ],
                0.310,
                0.665,
                -0.255,
                14
            );

            ctx.band(
                p,
                white,
                0,
                0.287,
                0,
                0.602,
                0.581,
                0.151,
                24
            );

            /*
             * 털단의 작은 볼륨.
             * 고정된 위치의 낮은 분할 수를 사용합니다.
             */

            for (
                let i = 0;
                i < 16;
                i++
            ) {
                const a =
                    TAU * i / 16;

                ctx.ell(
                    p,
                    i % 2 === 0
                        ? "#FFFBF1"
                        : "#EDE9DF",
                    Math.sin(a) * 0.572,
                    0.286 +
                        Math.sin(i * 2.1) *
                        0.012,
                    Math.cos(a) * 0.553,
                    0.078,
                    0.077,
                    0.066,
                    8, 5
                );
            }

            pompom(
                ctx,
                p,
                white,
                0.440,
                0.655,
                -0.280,
                0.115
            );

            /*
             * 후면 봉제선.
             */

            ctx.tube(
                p,
                "#AB3041",
                [
                    [-0.020, 0.367, -0.536],
                    [0.005, 0.508, -0.493],
                    [0.062, 0.638, -0.419],
                    [0.181, 0.769, -0.382]
                ],
                0.008,
                7, 4
            );
        },

        {
            hair: {
                top: 0.49,
                side: 0.95,
                hideExtreme: true
            },

            bandY: 0.49,
            frontZ: 0.55
        }
    );

    /* ====================================================================
       29. HAT_HELMET — 안전모

       노란 산업용 안전모.
       두꺼운 앞 챙, 중앙 보강 리브,
       측면 통풍 디테일, 뒤쪽 조절 장치.
       ==================================================================== */

    register(
        "hat_helmet",
        "안전모",

        function (p, P, ch, ctx) {
            const yellow = "#EBC24A";

            const plastic = {
                phong: true,
                shine: 52,
                specular: "#FFF0B0"
            };

            loft(
                ctx,
                p,
                yellow,
                [
                    [0.220, 0.561, 0.541],
                    [0.288, 0.594, 0.573],
                    [0.390, 0.588, 0.562],
                    [0.515, 0.502, 0.483],
                    [0.620, 0.357, 0.347],
                    [0.681, 0.170, 0.171],
                    [0.696, 0.020, 0.020]
                ],
                24,
                plastic
            );

            ring(
                ctx,
                p,
                "#CFA43A",
                0.231,
                0.492,
                0.626,
                0.062,
                0.96,
                28
            );

            visor(
                ctx,
                p,
                "#E6B63B",
                0.255,
                0.480,
                0.773,
                PI * 0.49,
                0.048,
                0.047
            );

            /*
             * 중앙 보강용 리브.
             */

            ctx.tube(
                p,
                "#F7D671",
                [
                    [0, 0.329, 0.560],
                    [0, 0.520, 0.483],
                    [0, 0.668, 0.250],
                    [0, 0.709, 0],
                    [0, 0.648, -0.300],
                    [0, 0.390, -0.552]
                ],
                0.044,
                12, 6,
                plastic
            );

            [-1, 1].forEach(s => {
                ctx.tube(
                    p,
                    "#D8AA36",
                    [
                        [s * 0.275, 0.360, 0.492],
                        [s * 0.350, 0.492, 0.295],
                        [s * 0.329, 0.515, -0.210],
                        [s * 0.288, 0.354, -0.460]
                    ],
                    0.018,
                    9, 5
                );

                const vents = ctx.group(
                    p,
                    s * 0.565,
                    0.330,
                    -0.056
                );

                vents.rotation.y =
                    s * PI / 2;

                for (
                    let i = 0;
                    i < 3;
                    i++
                ) {
                    ctx.roundBox(
                        vents,
                        "#B88F30",
                        -0.073 +
                            i * 0.073,
                        0,
                        0.011,
                        0.043,
                        0.015,
                        0.009,
                        0.003
                    );
                }
            });

            /*
             * 전면 로고.
             */

            decal(
                ctx,
                p,
                "helmet-moon",
                logoPainter,
                0,
                0.387,
                0.562,
                0.138,
                0.138,
                {
                    rx: -0.24
                }
            );

            /*
             * 후면 크기 조절 장치.
             */

            ctx.roundBox(
                p,
                "#77746A",
                0,
                0.205,
                -0.575,
                0.255,
                0.071,
                0.060,
                0.010
            );

            const adjust = ctx.cyl(
                p,
                "#555A61",
                0,
                0.207,
                -0.617,
                0.045,
                0.045,
                0.033,
                12
            );

            adjust.rotation.x =
                PI / 2;

            ctx.box(
                p,
                "#838991",
                0,
                0.207,
                -0.638,
                0.056,
                0.011,
                0.009
            );
        },

        {
            hair: {
                top: 0.49,
                side: 0.95,
                hideExtreme: true
            },

            bandY: 0.48,
            frontZ: 0.50
        }
    );

    /* ====================================================================
       30. HAT_CHEF — 셰프 모자

       길쭉한 하얀 셰프 모자.
       입체 주름, 접힌 하단, 정수리 볼륨.
       ==================================================================== */

    register(
        "hat_chef",
        "셰프 모자",

        function (p, P, ch, ctx) {
            const white = "#FAF8EE";
            const shadow = "#E2E0D8";

            /*
             * 머리를 감싸는 아래쪽 띠.
             */

            loft(
                ctx,
                p,
                white,
                [
                    [0.250, 0.521, 0.505],
                    [0.295, 0.561, 0.541],
                    [0.450, 0.548, 0.531],
                    [0.545, 0.520, 0.504]
                ],
                24
            );

            /*
             * 몸체의 세로 주름.
             * pleats 지오메트리 사용.
             */

            loft(
                ctx,
                p,
                white,
                [
                    [0.470, 0.505, 0.494],
                    [0.565, 0.570, 0.553],
                    [0.720, 0.615, 0.590],
                    [0.865, 0.603, 0.579],
                    [0.966, 0.510, 0.490],
                    [1.010, 0.325, 0.320],
                    [1.027, 0.025, 0.025]
                ],
                32,
                {},
                0.075
            );

            /*
             * 상단 빵처럼 둥근 볼륨.
             */

            for (
                let i = 0;
                i < 8;
                i++
            ) {
                const a =
                    TAU * i / 8;

                const puff = ctx.ell(
                    p,
                    i % 2 === 0
                        ? "#FFFCF4"
                        : white,
                    Math.sin(a) * 0.377,
                    0.876,
                    Math.cos(a) * 0.363,
                    0.218,
                    0.143,
                    0.204,
                    10, 6
                );

                puff.rotation.y = a;
            }

            ell(
                ctx,
                p,
                white,
                0, 0.958, 0,
                0.367,
                0.095,
                0.352
            );

            /*
             * 하단의 접힌 봉제 띠.
             */

            ctx.band(
                p,
                "#F5F3E9",
                0,
                0.378,
                0,
                0.565,
                0.548,
                0.213,
                24
            );

            horizontalTorus(
                ctx,
                p,
                shadow,
                0,
                0.480,
                0,
                0.546,
                0.008,
                0.970,
                24
            );

            horizontalTorus(
                ctx,
                p,
                "#FFFFFF",
                0,
                0.284,
                0,
                0.540,
                0.011,
                0.970,
                24
            );

            /*
             * 후면 봉제선.
             */

            ctx.tube(
                p,
                "#D9D8CF",
                [
                    [0, 0.289, -0.544],
                    [0, 0.383, -0.551],
                    [0, 0.477, -0.535]
                ],
                0.006,
                4, 4
            );
        },

        {
            hair: {
                top: 0.48,
                side: 0.94,
                hideExtreme: true
            },

            bandY: 0.61,
            frontZ: 0.57
        }
    );

    /* ====================================================================
       31. HAT_CAP — 야구모자

       네이비색 6패널 야구모자.
       실제 휘어진 챙, 봉제선, 통풍 구멍,
       후면 스트랩, 월루 컴퍼니 오리지널 로고.
       ==================================================================== */

    register(
        "hat_cap",
        "야구모자",

        function (p, P, ch, ctx) {
            const navy = "#354E75";
            const dark = "#273B58";

            const fabric = ctx.mat(
                "#FFFFFF",
                {
                    map: velvetTexture(
                        ctx,
                        navy
                    )
                }
            );

            loft(
                ctx,
                p,
                fabric,
                [
                    [0.217, 0.547, 0.537],
                    [0.280, 0.579, 0.558],
                    [0.398, 0.564, 0.548],
                    [0.515, 0.482, 0.477],
                    [0.612, 0.350, 0.346],
                    [0.662, 0.185, 0.185],
                    [0.677, 0.020, 0.020]
                ],
                24
            );

            ctx.band(
                p,
                dark,
                0,
                0.250,
                0,
                0.581,
                0.560,
                0.061,
                24
            );

            visor(
                ctx,
                p,
                dark,
                0.270,
                0.430,
                0.888,
                PI * 0.42,
                0.077,
                0.050
            );

            /*
             * 챙 위쪽의 두 줄 봉제선.
             */

            [0.776, 0.825].forEach(radius => {
                const points = [];

                const angle =
                    PI * 0.39;

                for (
                    let i = 0;
                    i <= 14;
                    i++
                ) {
                    const a =
                        -angle +
                        angle * 2 *
                        i / 14;

                    const drop =
                        Math.pow(
                            Math.abs(a) /
                            (PI * 0.42),
                            2
                        ) * 0.077;

                    const blend =
                        (
                            radius - 0.430
                        ) /
                        (
                            0.888 - 0.430
                        );

                    const y =
                        0.270 -
                        drop *
                        (0.4 + 0.6 * blend) -
                        0.018 * blend +
                        0.006;

                    points.push([
                        Math.sin(a) *
                            radius,

                        y,

                        Math.cos(a) *
                            radius
                    ]);
                }

                ctx.tube(
                    p,
                    "#62738A",
                    points,
                    0.005,
                    15, 4
                );
            });

            /*
             * 6패널 봉제선.
             */

            for (
                let i = 0;
                i < 6;
                i++
            ) {
                const a =
                    TAU * i / 6;

                const points = [
                    [
                        Math.sin(a) * 0.578,
                        0.285,
                        Math.cos(a) * 0.559
                    ],

                    [
                        Math.sin(a) * 0.558,
                        0.410,
                        Math.cos(a) * 0.541
                    ],

                    [
                        Math.sin(a) * 0.459,
                        0.539,
                        Math.cos(a) * 0.454
                    ],

                    [
                        Math.sin(a) * 0.315,
                        0.625,
                        Math.cos(a) * 0.310
                    ],

                    [0, 0.681, 0]
                ];

                ctx.tube(
                    p,
                    "#536A88",
                    points,
                    0.006,
                    9, 4
                );

                /*
                 * 작은 통풍 아일렛.
                 */

                const a2 =
                    a + PI / 6;

                const g = ctx.group(
                    p,
                    Math.sin(a2) * 0.423,
                    0.548,
                    Math.cos(a2) * 0.418
                );

                g.rotation.y = a2;
                g.rotation.x = -0.37;

                frontTorus(
                    ctx,
                    g,
                    "#617691",
                    0, 0, 0,
                    0.017,
                    0.017,
                    0.005,
                    10
                );

                ctx.ell(
                    g,
                    "#20334B",
                    0, 0, 0,
                    0.011,
                    0.011,
                    0.004,
                    6, 4
                );
            }

            /*
             * 정수리 버튼.
             */

            ell(
                ctx,
                p,
                dark,
                0,
                0.681,
                0,
                0.047,
                0.022,
                0.047
            );

            /*
             * 전면 초승달 로고.
             */

            decal(
                ctx,
                p,
                "cap-moon",
                logoPainter,
                0,
                0.430,
                0.529,
                0.213,
                0.213,
                {
                    rx: -0.30
                }
            );

            /*
             * 뒤쪽 스냅백 스트랩.
             */

            const strap = ctx.group(
                p,
                0,
                0.247,
                -0.559
            );

            strap.rotation.y = PI;

            ctx.roundBox(
                strap,
                "#22334C",
                0,
                0,
                0,
                0.324,
                0.057,
                0.031,
                0.007
            );

            for (
                let i = 0;
                i < 5;
                i++
            ) {
                ball(
                    ctx,
                    strap,
                    "#566B85",
                    -0.093 +
                        i * 0.046,
                    0,
                    0.020,
                    0.010
                );
            }

            ctx.roundBox(
                strap,
                "#798A9F",
                0.149,
                0,
                0.017,
                0.040,
                0.071,
                0.019,
                0.004
            );
        },

        {
            hair: {
                top: 0.48,
                side: 0.96,
                hideExtreme: true
            },

            bandY: 0.53,
            frontZ: 0.50
        }
    );

    /* ====================================================================
       32. DIAGNOSTICS
       ==================================================================== */

    const EXPECTED_IDS = [
        "hat_none",
        "hat_cat",
        "hat_beanie",
        "hat_headset",
        "hat_crown",
        "hat_elf",
        "hat_pumpkin",
        "hat_jiangshi",
        "hat_gat",
        "hat_pirate",
        "hat_dino",
        "hat_shark",
        "hat_knight",
        "hat_chick",
        "hat_party",
        "hat_straw",
        "hat_beret",
        "hat_grad",
        "hat_witch",
        "hat_top",
        "hat_viking",
        "hat_ribbon",
        "hat_santa",
        "hat_helmet",
        "hat_chef",
        "hat_cap"
    ];

    AV2.hatInventory = function () {
        return EXPECTED_IDS.map(id => ({
            id,

            name:
                INFO[id]
                    ? INFO[id].name
                    : id,

            fullCover:
                !!(
                    INFO[id] &&
                    INFO[id].fullCover
                ),

            implemented:
                typeof HAT[id] ===
                    "function"
        }));
    };

    AV2.inspectHat = function (
        character
    ) {
        const root =
            character.g ||
            character;

        const layer =
            root.getObjectByName(
                "wear_hat_head"
            );

        if (!layer) {
            return {
                hat: "hat_none",
                triangles: 0,
                meshes: 0,
                drawCalls: 0
            };
        }

        const result =
            AV2.inspect(layer);

        return {
            hat:
                layer.children[0]
                    ? layer.children[0].name
                    : "hat_none",

            ...result
        };
    };

    /*
     * 실행형 모자 전수 생성 테스트.
     *
     * 각 모자를 실제 AV2.build로 생성하여
     * 등록 누락, 런타임 오류, 삼각형 수를 확인합니다.
     *
     * 콘솔에서:
     *
     * console.table(AV2.testHats());
     *
     * 이 함수는 캐릭터를 scene에 추가하지 않습니다.
     * 공유 캐시의 지오메트리와 재질을 dispose하지 않습니다.
     */

    AV2.testHats = function (
        character = {},
        equipment = {},
        hooks = {}
    ) {
        return EXPECTED_IDS.map(id => {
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

                        ...equipment,

                        hat: id
                    },
                    hooks
                );

                const hat =
                    AV2.inspectHat(P);

                const total =
                    AV2.inspect(P);

                return {
                    id,

                    status: "OK",

                    hatTriangles:
                        hat.triangles,

                    hatMeshes:
                        hat.meshes,

                    totalTriangles:
                        total.triangles,

                    totalDrawCalls:
                        total.drawCalls,

                    hairVisible:
                        P.hairLayer
                            ? P.hairLayer.visible
                            : null
                };
            } catch (error) {
                return {
                    id,
                    status: "ERROR",

                    message:
                        error &&
                        error.message
                            ? error.message
                            : String(error)
                };
            }
        });
    };

    /*
     * 모든 얼굴형과 대표 헤어 조합의 생성 테스트.
     *
     * console.table(
     *     AV2.testHatCompatibility()
     *         .filter(row => row.status !== "OK")
     * );
     *
     * 주의:
     * 이 테스트는 생성 오류 검사입니다.
     * 메시 관통이나 시각적 자연스러움은
     * 실제 렌더링으로 확인해야 합니다.
     */

    AV2.testHatCompatibility = function (
        character = {},
        equipment = {},
        hooks = {}
    ) {
        const shapes = [
            "sh_round",
            "sh_oval",
            "sh_square",
            "sh_heart",
            "sh_chubby",
            "sh_frank"
        ];

        const hairs = [
            "hair_basic",
            "hair_long",
            "hair_afro",
            "hair_mohawk",
            "hair_bun"
        ];

        const results = [];

        shapes.forEach(shape => {
            hairs.forEach(hair => {
                const rows =
                    AV2.testHats(
                        character,
                        {
                            ...equipment,
                            shape,
                            hair
                        },
                        hooks
                    );

                rows.forEach(row => {
                    results.push({
                        shape,
                        hair,
                        ...row
                    });
                });
            });
        });

        return results;
    };

    const missing = EXPECTED_IDS.filter(
        id => typeof HAT[id] !== "function"
    );

    if (missing.length > 0) {
        throw new Error(
            "AV2 Part 6: missing hats: " +
            missing.join(", ")
        );
    }

    AV2.VERSION = "2.0-part6";

    console.info(
        "[AV2] Part 6 loaded.",
        {
            hats: EXPECTED_IDS.length,
            implemented:
                EXPECTED_IDS.length -
                missing.length,

            missing,
            threeRevision:
                T.REVISION
        }
    );

})();

/* ========================================================================

   PART 6 IMPLEMENTATION CHECKLIST

   [x] hat_none      모자 없음
   [x] hat_cat       고양이 귀 머리띠
   [x] hat_beanie    비니
   [x] hat_headset   게이밍 헤드셋
   [x] hat_crown     순금 왕관
   [x] hat_elf       산타 요정 모자
   [x] hat_pumpkin   호박 머리
   [x] hat_jiangshi  강시 모자
   [x] hat_gat       저승사자 갓
   [x] hat_pirate    해적 선장 모자
   [x] hat_dino      공룡 탈 모자
   [x] hat_shark     상어 탈 모자
   [x] hat_knight    기사 투구
   [x] hat_chick     병아리 모자
   [x] hat_party     파티 고깔
   [x] hat_straw     밀짚모자
   [x] hat_beret     베레모
   [x] hat_grad      학사모
   [x] hat_witch     마녀 모자
   [x] hat_top       실크햇
   [x] hat_viking    바이킹 투구
   [x] hat_ribbon    리본 핀
   [x] hat_santa     산타 모자
   [x] hat_helmet    안전모
   [x] hat_chef      셰프 모자
   [x] hat_cap       야구모자

   총 26개 슬롯 등록.
   실제 장착 모델 25종 + 미착용 1종.

   ------------------------------------------------------------------------
   사용 예시
   ------------------------------------------------------------------------

   const P = AV2.build(
       {
           g: "m",
           hair: "#483126",
           hair2: "#EC7AA3",
           eye: "#45302A",
           skin: "#F0C5A0",
           ht: 1,
           hs: 1
       },
       {
           hair: "hair_basic",
           outfit: "out_tee",
           hat: "hat_cap",

           eyes: "eye_basic",
           mouth: "m_smile",
           nose: "n_basic",
           shape: "sh_round"
       },
       {
           gold: false
       }
   );

   scene.add(P.g);

   console.log(AV2.inspect(P));
   console.log(AV2.inspectHat(P));

   ------------------------------------------------------------------------
   생성 테스트
   ------------------------------------------------------------------------

   console.table(AV2.hatInventory());
   console.table(AV2.testHats());

   // 여자 캐릭터 + 긴 헤어 조합
   console.table(
       AV2.testHats(
           { g: "f" },
           {
               hair: "hair_long",
               shape: "sh_oval"
           }
       )
   );

   // 얼굴형과 헤어 조합별 런타임 오류 검사
   // 총 6 x 5 x 26 = 780개 캐릭터 생성
   // 개발 및 검수용으로만 실행할 것.

   const errors = AV2.testHatCompatibility()
       .filter(row => row.status !== "OK");

   console.table(errors);

   ------------------------------------------------------------------------
   Part 7에서 재사용할 API
   ------------------------------------------------------------------------

   ctx.hatLayer
   ctx.hatFit
   ctx.hatTop
   ctx.hatBounds
   ctx.hatAnchors.top
   ctx.hatAnchors.band
   ctx.hatAnchors.front
   ctx.hatAnchors.left
   ctx.hatAnchors.right

   AV2.HAT_UTIL.localBounds
   AV2.HAT_UTIL.headFit
   AV2.HAT_UTIL.manageHair
   AV2.HAT_UTIL.ring
   AV2.HAT_UTIL.horizontalTorus
   AV2.HAT_UTIL.frontTorus
   AV2.HAT_UTIL.arcBand
   AV2.HAT_UTIL.coneBetween
   AV2.HAT_UTIL.gem
   AV2.HAT_UTIL.decal
   AV2.HAT_UTIL.pompom
   AV2.HAT_UTIL.hood
   AV2.HAT_UTIL.hoodGeometry
   AV2.HAT_UTIL.visor
   AV2.HAT_UTIL.visorGeometry

   AV2.HAT_INFO
   AV2.hatInventory()
   AV2.inspectHat(P)
   AV2.testHats()
   AV2.testHatCompatibility()

   ------------------------------------------------------------------------
   NEXT — PART 7 / 9
   ------------------------------------------------------------------------

   머리띠 13종
   안경 10종
   피어싱 7종
   몸 액세서리 10종

   총 40개 슬롯 구현 예정.
   모자와 머리띠 동시 착용 지원.
   Part 5의 얼굴 좌표 및 귀 앵커 재사용.
   Part 6의 모자 높이 및 부착 앵커 재사용.

   ======================================================================== */