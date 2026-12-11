/* ============================================================
 * 월루 컴퍼니 — DECO2 / PART A
 * Three.js r128
 *
 * A-00. 공통 모델링 유틸리티
 * A-01. 책상 5종
 * A-02. 의자 4종
 * A-03. 소파 및 빈백 2종
 * A-04. 서랍장 / 책장 / 미니냉장고
 * A-05. 옷걸이 / 휴지통 / 러그
 *
 * 총 17종
 *
 * 좌표: +Y 위쪽, +Z 정면
 * 단위: meter
 * 원점: 가구 바닥 중심
 *
 * 외부 이미지 및 모델 사용 없음.
 * CapsuleGeometry / Texture.userData 사용 없음.
 *
 * 파트 B, C, D는 이 코드 아래에 순서대로 추가.
 * 문법 및 구조는 r128 기준으로 작성.
 * 실제 게임 환경에서의 렌더링 검증은 아직 미실시.
 * ============================================================ */

(function () {
    "use strict";

    const T = window.THREE;

    if (!T) {
        throw new Error("DECO2: THREE.js must be loaded first.");
    }

    const PI = Math.PI;
    const TAU = PI * 2;

    const GEO = new Map();
    const MAT = new Map();
    const TEX = new Map();
    const BUILDERS = Object.create(null);

    const C = {
        white: 0xf5f3ed,
        ivory: 0xe8e3d7,
        cream: 0xd6c5a8,
        black: 0x171b21,
        charcoal: 0x292e36,
        dark: 0x10141a,
        gray: 0x747c85,
        silver: 0xb6c2cc,
        chrome: 0xdce4eb,
        rubber: 0x222329,
        oak: 0xc79860,
        oakLight: 0xd8af78,
        oakDark: 0x9d7046,
        walnut: 0x795038,
        mahogany: 0x663627,
        mahoganyLight: 0x995943,
        brass: 0xc6a064,
        gold: 0xe9c36a,
        green: 0x557a66,
        navy: 0x34465e,
        blue: 0x487ddd,
        red: 0xc8484e,
        cyan: 0x55dff3
    };

    /* ========================================================
     * A-00-01. 기본 유틸리티
     * ======================================================== */

    function clamp(v, min, max) {
        return Math.max(min, Math.min(max, v));
    }

    function V(x, y, z) {
        return new T.Vector3(x || 0, y || 0, z || 0);
    }

    function group(parent, x, y, z) {
        const g = new T.Group();

        g.position.set(x || 0, y || 0, z || 0);

        if (parent) parent.add(g);

        return g;
    }

    function cachedGeo(key, fn) {
        if (!GEO.has(key)) {
            GEO.set(key, fn());
        }

        return GEO.get(key);
    }

    function seeded(seed) {
        let s = seed >>> 0;

        return function () {
            s = (Math.imul(s, 1664525) + 1013904223) >>> 0;
            return s / 4294967296;
        };
    }

    function shade(color, factor) {
        return new T.Color(color)
            .multiplyScalar(factor)
            .getHex();
    }

    /* ========================================================
     * A-00-02. 재질 캐시
     *
     * 원본 재질을 캐시하고 실제 메쉬에는 복제본을 적용.
     * 다른 플레이어의 가구까지 함께 색이 변경되는 현상 방지.
     * 지오메트리와 텍스처는 공유.
     * ======================================================== */

    function mat(color, opt) {
        opt = opt || {};

        const hex = new T.Color(color).getHex();

        const key = JSON.stringify([
            hex,
            opt.type || "phong",
            opt.shininess === undefined ? 26 : opt.shininess,
            opt.specular === undefined ? 0x333333 : opt.specular,
            opt.emissive || 0,
            opt.emissiveIntensity === undefined
                ? 1
                : opt.emissiveIntensity,
            opt.opacity === undefined ? 1 : opt.opacity,
            !!opt.transparent,
            opt.side === undefined ? T.FrontSide : opt.side,
            opt.depthWrite !== false,
            opt.flatShading === true,
            opt.map ? opt.map.uuid : "",
            opt.bumpMap ? opt.bumpMap.uuid : "",
            opt.bumpScale === undefined ? 0.008 : opt.bumpScale
        ]);

        if (MAT.has(key)) return MAT.get(key);

        const params = {
            color: hex,
            emissive: opt.emissive || 0,
            emissiveIntensity:
                opt.emissiveIntensity === undefined
                    ? 1
                    : opt.emissiveIntensity,
            transparent:
                !!opt.transparent ||
                (opt.opacity !== undefined && opt.opacity < 1),
            opacity: opt.opacity === undefined ? 1 : opt.opacity,
            side:
                opt.side === undefined
                    ? T.FrontSide
                    : opt.side,
            depthWrite: opt.depthWrite !== false,
            flatShading: opt.flatShading === true
        };

        if (opt.map) params.map = opt.map;

        let result;

        if (opt.type === "lambert") {
            result = new T.MeshLambertMaterial(params);
        } else {
            params.shininess =
                opt.shininess === undefined ? 26 : opt.shininess;

            params.specular =
                opt.specular === undefined ? 0x333333 : opt.specular;

            if (opt.bumpMap) {
                params.bumpMap = opt.bumpMap;
                params.bumpScale =
                    opt.bumpScale === undefined ? 0.008 : opt.bumpScale;
            }

            result = new T.MeshPhongMaterial(params);
        }

        MAT.set(key, result);

        return result;
    }

    function metal(color) {
        return mat(color, {
            shininess: 85,
            specular: 0x888888
        });
    }

    function plastic(color) {
        return mat(color, {
            shininess: 40,
            specular: 0x444444
        });
    }

    function matte(color) {
        return mat(color, {
            shininess: 5,
            specular: 0x111111
        });
    }

    function glow(color, intensity) {
        return mat(color, {
            emissive: color,
            emissiveIntensity:
                intensity === undefined ? 0.85 : intensity,
            shininess: 35
        });
    }

    function glass(color, opacity) {
        return mat(color, {
            transparent: true,
            opacity: opacity === undefined ? 0.24 : opacity,
            depthWrite: false,
            shininess: 120,
            specular: 0xffffff,
            side: T.DoubleSide
        });
    }

    /* ========================================================
     * A-00-03. CanvasTexture
     *
     * 모든 이미지 절차적 생성.
     * 원목 / 직물은 bumpMap 사용.
     * 주요 색상은 material.color로 유지하여 HSL 변경 대응.
     * ======================================================== */

    function texture(key, width, height, draw, opt) {
        opt = opt || {};

        const cacheKey = JSON.stringify([
            key,
            width,
            height,
            !!opt.repeat,
            !!opt.srgb
        ]);

        if (TEX.has(cacheKey)) return TEX.get(cacheKey);

        const canvas = document.createElement("canvas");

        canvas.width = width;
        canvas.height = height;

        const ctx = canvas.getContext("2d");

        draw(ctx, width, height);

        const tex = new T.CanvasTexture(canvas);

        tex.magFilter = T.LinearFilter;

        const pot =
            (width & (width - 1)) === 0 &&
            (height & (height - 1)) === 0;

        tex.minFilter = pot
            ? T.LinearMipmapLinearFilter
            : T.LinearFilter;

        tex.generateMipmaps = pot;

        tex.wrapS =
            opt.repeat && pot
                ? T.RepeatWrapping
                : T.ClampToEdgeWrapping;

        tex.wrapT =
            opt.repeat && pot
                ? T.RepeatWrapping
                : T.ClampToEdgeWrapping;

        tex.anisotropy = 2;

        tex.encoding = opt.srgb
            ? T.sRGBEncoding
            : T.LinearEncoding;

        tex.needsUpdate = true;

        TEX.set(cacheKey, tex);

        return tex;
    }

    function woodTexture() {
        return texture(
            "deco2_wood_grain",
            256,
            256,
            function (ctx, w, h) {
                const rnd = seeded(24182);

                ctx.fillStyle = "#888888";
                ctx.fillRect(0, 0, w, h);

                for (let i = 0; i < 155; i++) {
                    const y = rnd() * h;
                    const a = 0.6 + rnd() * 4;
                    const f = 0.008 + rnd() * 0.025;
                    const phase = rnd() * TAU;
                    const light = 92 + Math.floor(rnd() * 92);

                    ctx.strokeStyle =
                        "rgb(" + light + "," + light + "," + light + ")";

                    ctx.lineWidth = 0.4 + rnd() * 1.6;
                    ctx.globalAlpha = 0.2 + rnd() * 0.45;

                    ctx.beginPath();

                    for (let x = -4; x <= w + 4; x += 3) {
                        const yy =
                            y +
                            Math.sin(x * f + phase) * a +
                            Math.sin(x * 0.06 + phase) * a * 0.2;

                        if (x === -4) ctx.moveTo(x, yy);
                        else ctx.lineTo(x, yy);
                    }

                    ctx.stroke();
                }

                ctx.globalAlpha = 1;

                for (let k = 0; k < 4; k++) {
                    const x = rnd() * w;
                    const y = rnd() * h;

                    ctx.strokeStyle = "rgba(65,65,65,0.23)";
                    ctx.lineWidth = 0.8;

                    for (let j = 1; j <= 4; j++) {
                        ctx.beginPath();
                        ctx.ellipse(
                            x,
                            y,
                            j * 8,
                            j * 1.8,
                            0.04,
                            0,
                            TAU
                        );
                        ctx.stroke();
                    }
                }
            },
            { repeat: true }
        );
    }

    function fabricTexture() {
        return texture(
            "deco2_woven_fabric",
            128,
            128,
            function (ctx, w, h) {
                const rnd = seeded(90821);

                ctx.fillStyle = "#858585";
                ctx.fillRect(0, 0, w, h);

                for (let y = 0; y < h; y += 4) {
                    for (let x = 0; x < w; x += 4) {
                        const light = 115 + Math.floor(rnd() * 40);

                        ctx.fillStyle =
                            "rgb(" + light + "," +
                            light + "," + light + ")";

                        ctx.fillRect(x, y, 4, 4);

                        ctx.fillStyle = "rgba(255,255,255,0.13)";
                        ctx.fillRect(x, y, 3, 1);

                        ctx.fillStyle = "rgba(0,0,0,0.16)";
                        ctx.fillRect(x, y + 3, 4, 1);

                        ctx.fillStyle = "rgba(0,0,0,0.10)";
                        ctx.fillRect(
                            x + ((y / 4) % 2 === 0 ? 0 : 2),
                            y,
                            1,
                            4
                        );
                    }
                }
            },
            { repeat: true }
        );
    }

    function meshTexture() {
        return texture(
            "deco2_chair_mesh",
            128,
            128,
            function (ctx, w, h) {
                ctx.fillStyle = "#555555";
                ctx.fillRect(0, 0, w, h);

                for (let y = 0; y < h; y += 8) {
                    for (let x = 0; x < w; x += 8) {
                        ctx.fillStyle = "#aaaaaa";
                        ctx.fillRect(x, y, 3, 8);

                        ctx.fillStyle = "#999999";
                        ctx.fillRect(x, y, 8, 3);

                        ctx.fillStyle = "#282828";
                        ctx.fillRect(x + 3, y + 3, 4, 4);
                    }
                }
            },
            { repeat: true }
        );
    }

    function brushedTexture() {
        return texture(
            "deco2_brushed_metal",
            128,
            128,
            function (ctx, w, h) {
                const rnd = seeded(771);

                ctx.fillStyle = "#888888";
                ctx.fillRect(0, 0, w, h);

                for (let y = 0; y < h; y++) {
                    const light = 100 + Math.floor(rnd() * 70);

                    ctx.fillStyle =
                        "rgb(" + light + "," +
                        light + "," + light + ")";

                    ctx.fillRect(0, y, w, 1);
                }
            },
            { repeat: true }
        );
    }

    function wood(color) {
        return mat(color, {
            shininess: 22,
            specular: 0x292929,
            bumpMap: woodTexture(),
            bumpScale: 0.007
        });
    }

    function fabric(color) {
        return mat(color, {
            shininess: 4,
            specular: 0x141414,
            bumpMap: fabricTexture(),
            bumpScale: 0.004
        });
    }

    function leather(color) {
        return mat(color, {
            shininess: 32,
            specular: 0x444444,
            bumpMap: fabricTexture(),
            bumpScale: 0.0015
        });
    }

    function brushed(color) {
        return mat(color, {
            shininess: 75,
            specular: 0x777777,
            bumpMap: brushedTexture(),
            bumpScale: 0.002
        });
    }

    function labelTexture(key, lines, opt) {
        opt = opt || {};

        lines = Array.isArray(lines) ? lines : [lines];

        const signature = JSON.stringify([
            key,
            lines,
            opt.bg,
            opt.fg,
            opt.size,
            opt.border,
            opt.align
        ]);

        return texture(
            "label_" + signature,
            256,
            128,
            function (ctx, w, h) {
                ctx.clearRect(0, 0, w, h);

                if (opt.bg) {
                    ctx.fillStyle = opt.bg;
                    ctx.fillRect(0, 0, w, h);
                }

                if (opt.border) {
                    ctx.strokeStyle = opt.border;
                    ctx.lineWidth = 4;
                    ctx.strokeRect(3, 3, w - 6, h - 6);
                }

                const size =
                    opt.size ||
                    Math.min(45, Math.floor(h / (lines.length + 0.8)));

                ctx.fillStyle = opt.fg || "#ffffff";
                ctx.font =
                    "bold " + size + "px Arial, sans-serif";

                ctx.textAlign = opt.align || "center";
                ctx.textBaseline = "middle";

                const lineHeight = h / (lines.length + 1);

                lines.forEach(function (line, i) {
                    const x =
                        opt.align === "left"
                            ? 12
                            : opt.align === "right"
                                ? w - 12
                                : w / 2;

                    ctx.fillText(
                        String(line),
                        x,
                        lineHeight * (i + 1),
                        w - 20
                    );
                });
            },
            { srgb: true }
        );
    }

    /* ========================================================
     * A-00-04. 직접 구현 RoundedBoxGeometry
     *
     * q=1 : 최대 108 triangles
     * q=2 : 최대 300 triangles
     *
     * 실루엣과 노멀을 함께 라운드 처리.
     * 외부 RoundedBoxGeometry 플러그인 불필요.
     * ======================================================== */

    function roundedGeo(w, h, d, radius, quality) {
        quality = clamp(Math.floor(quality || 1), 1, 3);

        radius = clamp(
            radius || 0.025,
            0.0001,
            Math.min(w, h, d) * 0.49
        );

        const key = [
            "rounded",
            w, h, d,
            radius,
            quality
        ].join("|");

        return cachedGeo(key, function () {
            const half = [w / 2, h / 2, d / 2];

            const inner = [
                half[0] - radius,
                half[1] - radius,
                half[2] - radius
            ];

            const positions = [];
            const normals = [];
            const uvs = [];
            const indices = [];

            function cuts(axis) {
                const a = half[axis];
                const out = [];

                for (let i = 0; i <= quality; i++) {
                    out.push(-a + radius * i / quality);
                }

                for (let i = 0; i <= quality; i++) {
                    out.push(a - radius + radius * i / quality);
                }

                return out;
            }

            const faces = [
                [0,  1, 1, 2],
                [0, -1, 2, 1],
                [1,  1, 2, 0],
                [1, -1, 0, 2],
                [2,  1, 0, 1],
                [2, -1, 1, 0]
            ];

            faces.forEach(function (face) {
                const axis = face[0];
                const sign = face[1];
                const u = face[2];
                const v = face[3];

                const uc = cuts(u);
                const vc = cuts(v);

                const offset = positions.length / 3;
                const row = uc.length;

                for (let j = 0; j < vc.length; j++) {
                    for (let i = 0; i < uc.length; i++) {
                        const p = [0, 0, 0];

                        p[axis] = half[axis] * sign;
                        p[u] = uc[i];
                        p[v] = vc[j];

                        const base = [
                            clamp(p[0], -inner[0], inner[0]),
                            clamp(p[1], -inner[1], inner[1]),
                            clamp(p[2], -inner[2], inner[2])
                        ];

                        const nx = p[0] - base[0];
                        const ny = p[1] - base[1];
                        const nz = p[2] - base[2];

                        const len =
                            Math.sqrt(nx * nx + ny * ny + nz * nz) || 1;

                        const normal = [
                            nx / len,
                            ny / len,
                            nz / len
                        ];

                        positions.push(
                            base[0] + normal[0] * radius,
                            base[1] + normal[1] * radius,
                            base[2] + normal[2] * radius
                        );

                        normals.push(
                            normal[0],
                            normal[1],
                            normal[2]
                        );

                        uvs.push(
                            (uc[i] + half[u]) / (half[u] * 2),
                            (vc[j] + half[v]) / (half[v] * 2)
                        );
                    }
                }

                for (let j = 0; j < vc.length - 1; j++) {
                    for (let i = 0; i < uc.length - 1; i++) {
                        const a = offset + j * row + i;
                        const b = a + 1;
                        const c = a + row + 1;
                        const d0 = a + row;

                        indices.push(a, b, d0, b, c, d0);
                    }
                }
            });

            const geo = new T.BufferGeometry();

            geo.setAttribute(
                "position",
                new T.Float32BufferAttribute(positions, 3)
            );

            geo.setAttribute(
                "normal",
                new T.Float32BufferAttribute(normals, 3)
            );

            geo.setAttribute(
                "uv",
                new T.Float32BufferAttribute(uvs, 2)
            );

            geo.setIndex(indices);
            geo.computeBoundingBox();
            geo.computeBoundingSphere();

            return geo;
        });
    }

    /* ========================================================
     * A-00-05. 기본 메쉬 생성기
     * ======================================================== */

    function mesh(parent, geometry, material, x, y, z, shadow) {
        const source =
            material && material.isMaterial
                ? material
                : mat(material === undefined ? C.white : material);

        const m = new T.Mesh(geometry, source.clone());

        m.position.set(x || 0, y || 0, z || 0);

        m.castShadow = shadow === true;
        m.receiveShadow = true;

        if (m.material.transparent) {
            m.castShadow = false;
            m.receiveShadow = false;
        }

        if (parent) parent.add(m);

        return m;
    }

    function box(g, w, h, d, x, y, z, m, shadow) {
        const geo = cachedGeo(
            ["box", w, h, d].join("|"),
            function () {
                return new T.BoxGeometry(w, h, d);
            }
        );

        return mesh(g, geo, m, x, y, z, shadow);
    }

    function rb(g, w, h, d, r, x, y, z, m, shadow, q) {
        return mesh(
            g,
            roundedGeo(w, h, d, r, q || 1),
            m,
            x, y, z,
            shadow
        );
    }

    function sphere(g, rx, ry, rz, x, y, z, m, seg, shadow) {
        seg = seg || 10;

        const geo = cachedGeo(
            ["sphere", seg].join("|"),
            function () {
                return new T.SphereGeometry(
                    1,
                    seg,
                    Math.max(6, Math.floor(seg * 0.65))
                );
            }
        );

        const obj = mesh(g, geo, m, x, y, z, shadow);

        obj.scale.set(rx, ry, rz);

        return obj;
    }

    function cyl(
        g,
        rt, rb0, h,
        x, y, z,
        m, seg, shadow, open
    ) {
        seg = seg || 12;

        const geo = cachedGeo(
            [
                "cyl",
                rt, rb0, h,
                seg, !!open
            ].join("|"),
            function () {
                return new T.CylinderGeometry(
                    rt,
                    rb0,
                    h,
                    seg,
                    1,
                    !!open
                );
            }
        );

        return mesh(g, geo, m, x, y, z, shadow);
    }

    function rod(g, a, b, radius, material, seg, shadow) {
        const start = Array.isArray(a) ? V.apply(null, a) : a.clone();
        const end = Array.isArray(b) ? V.apply(null, b) : b.clone();

        const delta = end.clone().sub(start);
        const length = delta.length();

        if (length < 0.000001) return null;

        const geo = cachedGeo(
            ["unitRod", seg || 8].join("|"),
            function () {
                return new T.CylinderGeometry(
                    1, 1, 1, seg || 8
                );
            }
        );

        const obj = mesh(g, geo, material, 0, 0, 0, shadow);

        obj.position.copy(start.clone().add(end).multiplyScalar(0.5));
        obj.scale.set(radius, length, radius);

        obj.quaternion.setFromUnitVectors(
            V(0, 1, 0),
            delta.normalize()
        );

        return obj;
    }

    function beam(g, a, b, width, depth, material, radius, shadow) {
        const start = V.apply(null, a);
        const end = V.apply(null, b);

        const delta = end.clone().sub(start);
        const length = delta.length();

        if (length < 0.000001) return null;

        const mid = start.clone().add(end).multiplyScalar(0.5);

        const obj = radius
            ? rb(
                g,
                width, length, depth,
                radius,
                mid.x, mid.y, mid.z,
                material,
                shadow
            )
            : box(
                g,
                width, length, depth,
                mid.x, mid.y, mid.z,
                material,
                shadow
            );

        obj.quaternion.setFromUnitVectors(
            V(0, 1, 0),
            delta.normalize()
        );

        return obj;
    }

    function torus(
        g,
        radius, tubeRadius,
        x, y, z,
        m,
        radialSegments,
        tubularSegments,
        arc
    ) {
        radialSegments = radialSegments || 5;
        tubularSegments = tubularSegments || 20;
        arc = arc === undefined ? TAU : arc;

        const geo = cachedGeo(
            [
                "torus",
                radius,
                tubeRadius,
                radialSegments,
                tubularSegments,
                arc
            ].join("|"),
            function () {
                return new T.TorusGeometry(
                    radius,
                    tubeRadius,
                    radialSegments,
                    tubularSegments,
                    arc
                );
            }
        );

        return mesh(g, geo, m, x, y, z, false);
    }

    function tube(
        g,
        points,
        radius,
        m,
        segments,
        radialSegments,
        closed,
        shadow
    ) {
        segments = segments || 12;
        radialSegments = radialSegments || 5;

        const coords = points.map(function (p) {
            return Array.isArray(p)
                ? p
                : [p.x, p.y, p.z];
        });

        const key = JSON.stringify([
            "tube",
            coords,
            radius,
            segments,
            radialSegments,
            !!closed
        ]);

        const geo = cachedGeo(key, function () {
            const curve = new T.CatmullRomCurve3(
                coords.map(function (p) {
                    return V(p[0], p[1], p[2]);
                }),
                !!closed,
                "centripetal"
            );

            return new T.TubeGeometry(
                curve,
                segments,
                radius,
                radialSegments,
                !!closed
            );
        });

        return mesh(g, geo, m, 0, 0, 0, shadow);
    }

    function lathe(g, profile, x, y, z, m, seg, shadow) {
        seg = seg || 24;

        const geo = cachedGeo(
            JSON.stringify(["lathe", profile, seg]),
            function () {
                return new T.LatheGeometry(
                    profile.map(function (p) {
                        return new T.Vector2(p[0], p[1]);
                    }),
                    seg
                );
            }
        );

        return mesh(g, geo, m, x, y, z, shadow);
    }

    function plane(g, w, h, x, y, z, material) {
        const geo = cachedGeo(
            ["plane", w, h].join("|"),
            function () {
                return new T.PlaneGeometry(w, h);
            }
        );

        return mesh(g, geo, material, x, y, z, false);
    }

    function extrude(
        g,
        key,
        shape,
        depth,
        bevel,
        x, y, z,
        material,
        shadow
    ) {
        const geo = cachedGeo(
            ["extrude", key, depth, bevel || 0].join("|"),
            function () {
                return new T.ExtrudeGeometry(shape, {
                    depth: depth,
                    steps: 1,
                    curveSegments: 5,
                    bevelEnabled: !!bevel,
                    bevelThickness: bevel || 0,
                    bevelSize: bevel || 0,
                    bevelSegments: 1
                });
            }
        );

        return mesh(g, geo, material, x, y, z, shadow);
    }

    function label(g, key, lines, w, h, x, y, z, opt) {
        const tex = labelTexture(key, lines, opt);

        const m = mat(0xffffff, {
            map: tex,
            transparent: true,
            depthWrite: false,
            shininess: 0,
            specular: 0x000000
        });

        return plane(g, w, h, x, y, z, m);
    }

    function screw(g, x, y, z, radius, color) {
        radius = radius || 0.013;

        const head = cyl(
            g,
            radius, radius, 0.008,
            x, y, z,
            metal(color || C.silver),
            8
        );

        head.rotation.x = PI / 2;

        box(
            g,
            radius * 1.1,
            0.003,
            0.002,
            x, y, z + 0.0045,
            C.dark
        );

        return head;
    }

    function handle(
        g,
        x, y, z,
        width,
        material,
        thickness,
        projection
    ) {
        thickness = thickness || 0.016;
        projection = projection || 0.028;

        box(
            g,
            thickness * 1.35,
            thickness * 1.35,
            projection,
            x - width / 2 + thickness,
            y,
            z + projection / 2,
            material
        );

        box(
            g,
            thickness * 1.35,
            thickness * 1.35,
            projection,
            x + width / 2 - thickness,
            y,
            z + projection / 2,
            material
        );

        rb(
            g,
            width,
            thickness * 1.5,
            thickness * 1.3,
            thickness * 0.4,
            x,
            y,
            z + projection,
            material
        );
    }

    function foot(g, x, z, w, d, h, color) {
        return rb(
            g,
            w, h, d,
            Math.min(h * 0.35, 0.015),
            x, h / 2, z,
            matte(color || C.rubber)
        );
    }

    function register(id, builder) {
        BUILDERS[id] = builder;
    }

    function make(id) {
        if (
            typeof id !== "string" ||
            !Object.prototype.hasOwnProperty.call(BUILDERS, id)
        ) {
            return null;
        }

        const g = new T.Group();

        g.name = id;

        BUILDERS[id](g);

        return g;
    }

    function triangles(obj) {
        let count = 0;

        obj.traverse(function (child) {
            if (!child.isMesh || !child.geometry) return;

            const geo = child.geometry;

            if (geo.index) {
                count += geo.index.count / 3;
            } else if (geo.attributes.position) {
                count += geo.attributes.position.count / 3;
            }
        });

        return Math.round(count);
    }

    /*
     * 외부에서는 DECO2.make(id)만 사용.
     * 후속 파트는 __DECO2_UTIL을 통해 공통 기능 재사용.
     */

    window.DECO2 = {
        make: make
    };

    window.__DECO2_UTIL = {
        T, PI, TAU, C,
        GEO, MAT, TEX,
        V, clamp, shade, seeded,
        group, cachedGeo,
        mat, matte, metal, plastic, glow, glass,
        texture, labelTexture,
        woodTexture, fabricTexture,
        meshTexture, brushedTexture,
        wood, fabric, leather, brushed,
        roundedGeo,
        mesh, box, rb, sphere, cyl,
        rod, beam, torus, tube, lathe,
        plane, extrude, label,
        screw, handle, foot,
        register, make, triangles
    };

    /* ========================================================
     * A-01. DESKS — 책상 5종
     * ======================================================== */

    /* --------------------------------------------------------
     * desk_basic
     * 회사 지급 책상
     * 최대 2.50 x 1.00
     * 상판 윗면 1.02
     * -------------------------------------------------------- */

    register("desk_basic", function (g) {
        const top = wood(0xd8cbb3);
        const edge = plastic(0xc4b69f);
        const frame = metal(0xa0a8ad);
        const panel = matte(0xbec5c9);

        rb(
            g,
            2.46, 0.10, 0.96,
            0.034,
            0, 0.97, 0,
            top,
            true,
            2
        );

        rb(
            g,
            2.40, 0.035, 0.91,
            0.012,
            0, 0.915, 0,
            edge,
            true
        );

        [-1, 1].forEach(function (s) {
            const x = s * 1.06;

            [-0.345, 0.345].forEach(function (z) {
                rb(
                    g,
                    0.095, 0.865, 0.095,
                    0.018,
                    x, 0.4625, z,
                    frame,
                    true
                );

                foot(g, x, z, 0.112, 0.112, 0.03);
            });

            box(
                g,
                0.075, 0.095, 0.68,
                x, 0.79, 0,
                frame
            );

            box(
                g,
                0.067, 0.055, 0.68,
                x, 0.25, 0,
                frame
            );
        });

        rb(
            g,
            2.04, 0.33, 0.05,
            0.012,
            0, 0.685, -0.37,
            panel,
            true
        );

        box(
            g,
            1.92, 0.025, 0.025,
            0, 0.525, -0.335,
            C.gray
        );

        rb(
            g,
            0.70, 0.045, 0.22,
            0.014,
            0, 0.88, -0.29,
            C.charcoal
        );

        for (let i = 0; i < 5; i++) {
            box(
                g,
                0.07, 0.005, 0.115,
                -0.24 + i * 0.12,
                0.855,
                -0.29,
                C.dark
            );
        }

        const cablePort = cyl(
            g,
            0.055, 0.055, 0.006,
            0.91, 1.016, -0.30,
            C.gray,
            16
        );

        cablePort.name = "cable_grommet";

        cyl(
            g,
            0.036, 0.036, 0.002,
            0.91, 1.019, -0.30,
            C.dark,
            12
        );

        box(
            g,
            0.20, 0.035, 0.003,
            -0.97, 0.95, 0.478,
            C.silver
        );

        label(
            g,
            "basic_desk_asset",
            ["WL OFFICE", "STANDARD"],
            0.18, 0.033,
            -0.97, 0.95, 0.480,
            { fg: "#434b50", size: 28 }
        );

        [-0.88, 0.88].forEach(function (x) {
            screw(g, x, 0.795, -0.343, 0.012);
            screw(g, x, 0.575, -0.343, 0.012);
        });
    });

    /* --------------------------------------------------------
     * desk_wood
     * 원목 책상
     * 최대 2.50 x 1.00
     * 상판 윗면 1.04
     * -------------------------------------------------------- */

    register("desk_wood", function (g) {
        const oak = wood(C.oak);
        const light = wood(C.oakLight);
        const dark = wood(C.oakDark);

        rb(
            g,
            2.46, 0.115, 0.96,
            0.042,
            0, 0.9825, 0,
            light,
            true,
            2
        );

        rb(
            g,
            2.26, 0.13, 0.11,
            0.022,
            0, 0.86, -0.35,
            oak,
            true
        );

        [-1, 1].forEach(function (s) {
            [-1, 1].forEach(function (t) {
                beam(
                    g,
                    [s * 1.09, 0.025, t * 0.355],
                    [s * 1.00, 0.93, t * 0.32],
                    0.13,
                    0.13,
                    dark,
                    0.022,
                    true
                );

                foot(
                    g,
                    s * 1.09,
                    t * 0.355,
                    0.14, 0.14, 0.025,
                    0x5e4634
                );
            });

            rb(
                g,
                0.09, 0.14, 0.68,
                0.022,
                s * 1.015, 0.855, 0,
                oak
            );
        });

        const drawerY = 0.823;

        [-0.57, 0.57].forEach(function (x) {
            rb(
                g,
                1.06, 0.17, 0.59,
                0.025,
                x, drawerY, 0.105,
                dark,
                true
            );

            rb(
                g,
                1.035, 0.145, 0.048,
                0.018,
                x, drawerY, 0.425,
                oak,
                true
            );

            rb(
                g,
                0.22, 0.024, 0.019,
                0.008,
                x, drawerY, 0.455,
                metal(C.brass)
            );
        });

        box(
            g,
            1.94, 0.075, 0.10,
            0, 0.235, -0.34,
            dark,
            true
        );

        [-1, 1].forEach(function (s) {
            [-0.31, 0.31].forEach(function (z) {
                cyl(
                    g,
                    0.027, 0.027, 0.005,
                    s * 1.0, 1.0375, z,
                    wood(0xa77e54),
                    10
                );
            });
        });

        box(
            g,
            2.20, 0.006, 0.008,
            0, 0.952, 0.481,
            shade(C.oak, 0.82)
        );
    });

    /* --------------------------------------------------------
     * desk_stand
     * 전동 스탠딩 데스크
     * 최대 2.00 x 1.00
     * 상판 윗면 1.18
     * -------------------------------------------------------- */

    register("desk_stand", function (g) {
        const frame = matte(0xe3e5e7);
        const inner = brushed(0xb9c4ce);
        const joints = plastic(0xc1c8cd);

        rb(
            g,
            1.96, 0.085, 0.96,
            0.035,
            0, 1.1375, 0,
            plastic(0xf4f3ef),
            true,
            2
        );

        [-1, 1].forEach(function (s) {
            const x = s * 0.77;

            rb(
                g,
                0.21, 0.075, 0.90,
                0.033,
                x, 0.0575, 0,
                frame,
                true
            );

            [-0.34, 0.34].forEach(function (z) {
                foot(g, x, z, 0.15, 0.13, 0.020);
            });

            rb(
                g,
                0.18, 0.50, 0.17,
                0.020,
                x, 0.34, 0,
                frame,
                true
            );

            rb(
                g,
                0.14, 0.38, 0.135,
                0.014,
                x, 0.745, 0,
                inner,
                true
            );

            rb(
                g,
                0.11, 0.25, 0.105,
                0.013,
                x, 0.98, 0,
                frame
            );

            rb(
                g,
                0.19, 0.035, 0.18,
                0.008,
                x, 0.575, 0,
                joints
            );

            rb(
                g,
                0.15, 0.028, 0.145,
                0.007,
                x, 0.915, 0,
                joints
            );

            box(
                g,
                0.25, 0.055, 0.54,
                x, 1.07, 0,
                frame
            );
        });

        rb(
            g,
            1.55, 0.085, 0.14,
            0.015,
            0, 1.05, -0.11,
            frame,
            true
        );

        rb(
            g,
            0.30, 0.072, 0.18,
            0.016,
            0.66, 1.053, 0.379,
            plastic(C.charcoal)
        );

        rb(
            g,
            0.105, 0.038, 0.007,
            0.007,
            0.585, 1.057, 0.472,
            C.dark
        );

        label(
            g,
            "standing_desk_height",
            "118",
            0.10, 0.039,
            0.585, 1.057, 0.477,
            {
                fg: "#93ffcf",
                size: 55
            }
        );

        const buttonXs = [0.67, 0.713, 0.756];
        const buttonLabels = ["▲", "▼", "M"];

        buttonXs.forEach(function (x, i) {
            const btn = cyl(
                g,
                0.015, 0.015, 0.008,
                x, 1.054, 0.474,
                plastic(C.gray),
                10
            );

            btn.rotation.x = PI / 2;

            label(
                g,
                "stand_button_" + i,
                buttonLabels[i],
                0.026, 0.026,
                x, 1.054, 0.479,
                { size: 52 }
            );
        });

        rb(
            g,
            0.41, 0.10, 0.22,
            0.015,
            -0.32, 1.025, -0.29,
            C.charcoal
        );

        tube(
            g,
            [
                [-0.50, 1.00, -0.29],
                [-0.63, 0.93, -0.29],
                [-0.72, 0.84, -0.15],
                [-0.77, 0.88, -0.09]
            ],
            0.012,
            C.rubber,
            8, 4
        );
    });

    /* --------------------------------------------------------
     * desk_rgb
     * 게이밍 RGB 책상
     * 최대 2.50 x 1.00
     * 상판 윗면 1.02
     * -------------------------------------------------------- */

    register("desk_rgb", function (g) {
        const frame = metal(0x343b46);
        const dark = plastic(0x171c23);

        const rgb = [
            0x5366ff,
            0x7858ff,
            0xcf55e8,
            0xff638e,
            0xffb267,
            0x55eac8,
            0x45cfff,
            0x5366ff
        ];

        rb(
            g,
            2.46, 0.105, 0.95,
            0.045,
            0, 0.9675, 0,
            mat(0x202630, {
                shininess: 18,
                bumpMap: fabricTexture(),
                bumpScale: 0.002
            }),
            true,
            2
        );

        rb(
            g,
            2.37, 0.050, 0.88,
            0.018,
            0, 0.905, 0,
            dark
        );

        [-1, 1].forEach(function (s) {
            const x = s * 1.035;

            rb(
                g,
                0.21, 0.095, 0.86,
                0.035,
                x, 0.0675, 0,
                frame,
                true
            );

            foot(g, x, -0.33, 0.22, 0.12, 0.020);
            foot(g, x, 0.33, 0.22, 0.12, 0.020);

            beam(
                g,
                [x, 0.12, 0.27],
                [s * 0.94, 0.89, -0.25],
                0.17, 0.17,
                frame,
                0.026,
                true
            );

            beam(
                g,
                [x, 0.14, -0.26],
                [s * 0.94, 0.89, 0.23],
                0.10, 0.11,
                dark,
                0.018
            );

            rb(
                g,
                0.08, 0.33, 0.065,
                0.018,
                s * 1.14, 0.44, 0.06,
                C.black
            ).rotation.x = -0.57;

            const legLight = rb(
                g,
                0.021, 0.28, 0.012,
                0.005,
                s * 1.182, 0.44, 0.06,
                glow(s === -1 ? C.cyan : 0xb66dff)
            );

            legLight.rotation.x = -0.57;

            box(
                g,
                0.28, 0.07, 0.62,
                s * 0.99, 0.88, 0,
                frame
            );
        });

        box(
            g,
            1.95, 0.12, 0.095,
            0, 0.81, -0.30,
            frame,
            true
        );

        for (let i = 0; i < 8; i++) {
            const x = -1.05 + i * 0.30;

            box(
                g,
                0.294, 0.023, 0.007,
                x, 0.937, 0.477,
                glow(rgb[i], 0.95)
            );
        }

        [-1, 1].forEach(function (s) {
            for (let i = 0; i < 3; i++) {
                box(
                    g,
                    0.007, 0.023, 0.27,
                    s * 1.23,
                    0.937,
                    -0.28 + i * 0.28,
                    glow(rgb[s === -1 ? i : i + 4], 0.8)
                );
            }
        });

        box(
            g,
            0.29, 0.13, 0.18,
            -0.72, 0.82, 0.20,
            dark
        );

        box(
            g,
            0.25, 0.095, 0.005,
            -0.72, 0.82, 0.292,
            C.charcoal
        );

        [-0.06, 0.06].forEach(function (dx) {
            box(
                g,
                0.045, 0.018, 0.006,
                -0.72 + dx,
                0.84,
                0.296,
                C.dark
            );

            box(
                g,
                0.028, 0.005, 0.002,
                -0.72 + dx,
                0.84,
                0.300,
                C.blue
            );
        });

        box(
            g,
            0.10, 0.008, 0.005,
            -0.72, 0.79, 0.296,
            glow(0x58e4f5)
        );

        label(
            g,
            "rgb_desk_brand",
            "W-LINK",
            0.18, 0.035,
            0.82, 0.987, 0.477,
            {
                fg: "#d4e4ff",
                size: 45
            }
        );

        const port = cyl(
            g,
            0.055, 0.055, 0.005,
            0.88, 1.017, -0.31,
            C.charcoal,
            12
        );

        port.name = "cable_port";

        cyl(
            g,
            0.035, 0.035, 0.002,
            0.88, 1.019, -0.31,
            C.dark,
            10
        );
    });

    /* --------------------------------------------------------
     * desk_ceo
     * 마호가니 대표이사 책상
     * 최대 3.00 x 1.50
     * 상판 윗면 1.08
     *
     * 소품 배치 계약상 장식도 상판 높이를 넘기지 않음.
     * -------------------------------------------------------- */

    register("desk_ceo", function (g) {
        const body = wood(C.mahogany);
        const panel = wood(0x7f4432);
        const trim = wood(C.mahoganyLight);
        const brass = metal(C.brass);

        rb(
            g,
            2.96, 0.135, 1.46,
            0.052,
            0, 1.0125, 0,
            trim,
            true,
            2
        );

        rb(
            g,
            2.82, 0.050, 1.32,
            0.018,
            0, 0.92, 0,
            body,
            true
        );

        [-1, 1].forEach(function (s) {
            const x = s * 1.055;

            rb(
                g,
                0.72, 0.83, 1.18,
                0.040,
                x, 0.475, -0.025,
                body,
                true
            );

            rb(
                g,
                0.79, 0.08, 1.25,
                0.025,
                x, 0.04, -0.025,
                panel,
                true
            );

            for (let i = 0; i < 3; i++) {
                const y = 0.215 + i * 0.245;

                rb(
                    g,
                    0.64, 0.215, 0.055,
                    0.023,
                    x, y, 0.584,
                    panel,
                    true
                );

                box(
                    g,
                    0.57, 0.009, 0.006,
                    x, y + 0.083, 0.613,
                    trim
                );

                box(
                    g,
                    0.57, 0.009, 0.006,
                    x, y - 0.083, 0.613,
                    shade(C.mahogany, 0.8)
                );

                handle(
                    g,
                    x, y, 0.612,
                    0.23,
                    brass,
                    0.018,
                    0.037
                );
            }

            [-1, 1].forEach(function (k) {
                box(
                    g,
                    0.017, 0.72, 0.025,
                    x + k * 0.315,
                    0.46,
                    -0.628,
                    trim
                );
            });

            box(
                g,
                0.57, 0.015, 0.018,
                x, 0.80, -0.633,
                trim
            );

            box(
                g,
                0.57, 0.015, 0.018,
                x, 0.12, -0.633,
                trim
            );
        });

        rb(
            g,
            1.55, 0.68, 0.105,
            0.026,
            0, 0.54, -0.57,
            body,
            true
        );

        rb(
            g,
            1.37, 0.49, 0.025,
            0.014,
            0, 0.54, -0.635,
            panel
        );

        [-0.58, 0.58].forEach(function (x) {
            box(
                g,
                0.020, 0.42, 0.007,
                x, 0.54, -0.651,
                trim
            );
        });

        [0.335, 0.745].forEach(function (y) {
            box(
                g,
                1.18, 0.020, 0.007,
                0, y, -0.651,
                trim
            );
        });

        rb(
            g,
            1.18, 0.14, 0.55,
            0.020,
            0, 0.855, 0.24,
            body
        );

        rb(
            g,
            1.13, 0.112, 0.035,
            0.014,
            0, 0.855, 0.53,
            panel
        );

        handle(
            g,
            0, 0.855, 0.548,
            0.27,
            brass,
            0.018,
            0.026
        );

        /*
         * 가죽 데스크 패드.
         * 윗면 1.08 유지.
         */
        rb(
            g,
            1.31, 0.004, 0.77,
            0.0015,
            0, 1.078, 0.08,
            leather(0x33443c)
        );

        [-0.625, 0.625].forEach(function (x) {