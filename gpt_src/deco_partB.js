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
            box(
                g,
                0.004, 0.002, 0.70,
                x, 1.079, 0.08,
                0xb3a37e
            );
        });

        [-0.268, 0.428].forEach(function (z) {
            box(
                g,
                1.25, 0.002, 0.004,
                0, 1.079, z,
                0xb3a37e
            );
        });
    });

    /* ========================================================
     * A-02. CHAIRS — 의자 4종
     * ======================================================== */

    /* --------------------------------------------------------
     * 공통 사무용 의자 하부
     * 모든 바퀴 및 지지대는 0.50 x 0.50 내부.
     * -------------------------------------------------------- */

    function officeChairBase(g, color, metallic) {
        const baseMat = metallic
            ? metal(color)
            : plastic(color);

        cyl(
            g,
            0.069, 0.085, 0.075,
            0, 0.1175, 0,
            baseMat,
            12
        );

        for (let i = 0; i < 5; i++) {
            const a = i * TAU / 5;

            const spoke = group(g);

            spoke.rotation.y = a;

            beam(
                spoke,
                [0, 0.115, 0.025],
                [0, 0.085, 0.184],
                0.045,
                0.043,
                baseMat,
                0.009
            );

            cyl(
                spoke,
                0.018, 0.018, 0.045,
                0, 0.065, 0.183,
                metal(C.gray),
                8
            );

            /*
             * 이중 캐스터 바퀴.
             * 바닥 접점 y=0.
             */
            [-0.017, 0.017].forEach(function (x) {
                const wheel = cyl(
                    spoke,
                    0.032, 0.032, 0.021,
                    x, 0.032, 0.184,
                    C.rubber,
                    10
                );

                wheel.rotation.z = PI / 2;
            });
        }

        cyl(
            g,
            0.045, 0.054, 0.265,
            0, 0.2425, 0,
            plastic(C.charcoal),
            12
        );

        cyl(
            g,
            0.027, 0.027, 0.225,
            0, 0.4125, 0,
            metal(C.chrome),
            12
        );

        rb(
            g,
            0.23, 0.08, 0.23,
            0.02,
            0, 0.515, 0,
            C.dark
        );
    }

    function chairArm(g, s, color, seatY, topY) {
        const x = s * 0.211;

        beam(
            g,
            [s * 0.155, seatY - 0.08, 0.045],
            [x, topY - 0.025, 0.055],
            0.037, 0.042,
            plastic(C.charcoal),
            0.009
        );

        rb(
            g,
            0.065, 0.05, 0.263,
            0.020,
            x, topY, 0.018,
            plastic(color)
        );
    }

    function chairLever(g) {
        rod(
            g,
            [0.075, 0.52, 0.025],
            [0.203, 0.48, 0.025],
            0.009,
            metal(C.gray),
            6
        );

        rb(
            g,
            0.065, 0.027, 0.036,
            0.009,
            0.207, 0.48, 0.025,
            plastic(C.black)
        );
    }

    /* --------------------------------------------------------
     * chair_basic
     * 회사 의자
     * 최대 0.50 x 0.50
     * 방석 윗면 0.62 / 높이 1.18
     * -------------------------------------------------------- */

    register("chair_basic", function (g) {
        officeChairBase(g, C.charcoal, false);

        const upholstery = fabric(0x40556d);

        rb(
            g,
            0.435, 0.075, 0.414,
            0.027,
            0, 0.548, 0.012,
            plastic(C.charcoal),
            true
        );

        rb(
            g,
            0.426, 0.092, 0.414,
            0.040,
            0, 0.574, 0.022,
            upholstery,
            true,
            2
        );

        beam(
            g,
            [0, 0.51, -0.12],
            [0, 0.83, -0.186],
            0.105,
            0.045,
            plastic(C.charcoal),
            0.013
        );

        rb(
            g,
            0.424, 0.495, 0.083,
            0.039,
            0, 0.9325, -0.200,
            plastic(C.charcoal),
            true,
            2
        );

        rb(
            g,
            0.389, 0.445, 0.082,
            0.039,
            0, 0.934, -0.151,
            upholstery,
            true
        );

        rb(
            g,
            0.315, 0.115, 0.045,
            0.021,
            0, 0.785, -0.107,
            fabric(0x465f7a)
        );

        [-1, 1].forEach(function (s) {
            chairArm(g, s, C.charcoal, 0.62, 0.785);
        });

        rb(
            g,
            0.19, 0.065, 0.013,
            0.008,
            0, 0.91, -0.242,
            C.gray
        );

        chairLever(g);
    });

    /* --------------------------------------------------------
     * chair_game
     * 게이밍 의자
     * 최대 0.50 x 0.50
     * 방석 윗면 0.62 / 높이 1.55
     * -------------------------------------------------------- */

    register("chair_game", function (g) {
        officeChairBase(g, 0x24262d, false);

        const black = leather(0x222630);
        const red = leather(0xb73745);
        const darkRed = leather(0x802633);

        rb(
            g,
            0.435, 0.11, 0.415,
            0.040,
            0, 0.565, 0.015,
            black,
            true,
            2
        );

        [-1, 1].forEach(function (s) {
            rb(
                g,
                0.075, 0.075, 0.405,
                0.025,
                s * 0.182,
                0.5825,
                0.015,
                red
            );

            box(
                g,
                0.009, 0.006, 0.33,
                s * 0.143,
                0.616,
                0.02,
                C.red
            );
        });

        beam(
            g,
            [0, 0.50, -0.13],
            [0, 0.89, -0.18],
            0.125, 0.065,
            C.charcoal,
            0.015
        );

        rb(
            g,
            0.390, 0.935, 0.095,
            0.044,
            0, 1.0825, -0.192,
            black,
            true,
            2
        );

        rb(
            g,
            0.225, 0.71, 0.058,
            0.027,
            0, 1.035, -0.125,
            leather(0x2d333e)
        );

        [-1, 1].forEach(function (s) {
            const bolster = rb(
                g,
                0.085, 0.65, 0.115,
                0.036,
                s * 0.166,
                1.065,
                -0.125,
                red,
                true
            );

            bolster.rotation.z = s * 0.025;

            rb(
                g,
                0.067, 0.30, 0.055,
                0.024,
                s * 0.163,
                1.35,
                -0.125,
                darkRed
            );

            /*
             * 肩部赛车椅风格开孔。
             * 深色凹槽与包边表现，不进行 CSG。
             */
            rb(
                g,
                0.076, 0.105, 0.014,
                0.016,
                s * 0.086,
                1.295,
                -0.092,
                plastic(0x777d89)
            );

            rb(
                g,
                0.055, 0.082, 0.009,
                0.013,
                s * 0.086,
                1.295,
                -0.083,
                C.dark
            );
        });

        rb(
            g,
            0.255, 0.112, 0.09,
            0.035,
            0, 1.411, -0.103,
            leather(0x353944)
        );

        label(
            g,
            "game_chair_headrest",
            "W-RACING",
            0.19, 0.045,
            0, 1.416, -0.056,
            {
                fg: "#f1e5e7",
                size: 43
            }
        );

        rb(
            g,
            0.27, 0.145, 0.107,
            0.040,
            0, 0.801, -0.099,
            black,
            true
        );

        box(
            g,
            0.19, 0.009, 0.005,
            0, 0.812, -0.044,
            C.red
        );

        [-1, 1].forEach(function (s) {
            chairArm(g, s, C.black, 0.62, 0.825);
        });

        rb(
            g,
            0.14, 0.06, 0.013,
            0.012,
            0, 1.31, -0.241,
            C.red
        );

        chairLever(g);
    });

    /* --------------------------------------------------------
     * chair_ergo
     * 인체공학 메쉬 의자
     * 최대 0.50 x 0.50
     * 방석 윗면 0.62 / 높이 1.49
     * -------------------------------------------------------- */

    register("chair_ergo", function (g) {
        officeChairBase(g, C.silver, true);

        const frame = plastic(0xbec6ca);
        const dark = plastic(0x353e45);

        const meshFabric = mat(0x444c52, {
            bumpMap: meshTexture(),
            bumpScale: 0.006,
            shininess: 8,
            specular: 0x171717
        });

        rb(
            g,
            0.44, 0.079, 0.42,
            0.031,
            0, 0.553, 0.01,
            frame,
            true
        );

        rb(
            g,
            0.414, 0.082, 0.389,
            0.038,
            0, 0.579, 0.026,
            fabric(0x484f55),
            true,
            2
        );

        /*
         * 프레임 안쪽에 메쉬 패널을 배치.
         * 전체 투명 재질 대신 범프 패턴 사용.
         */
        rb(
            g,
            0.432, 0.685, 0.066,
            0.031,
            0, 1.0325, -0.207,
            frame,
            true
        );

        rb(
            g,
            0.364, 0.61, 0.047,
            0.021,
            0, 1.038, -0.166,
            meshFabric,
            true
        );

        [-1, 1].forEach(function (s) {
            tube(
                g,
                [
                    [s * 0.12, 0.68, -0.158],
                    [s * 0.19, 0.84, -0.19],
                    [s * 0.191, 1.15, -0.19],
                    [s * 0.145, 1.34, -0.187]
                ],
                0.021,
                frame,
                10,
                5
            );
        });

        beam(
            g,
            [0, 0.51, -0.135],
            [0, 0.94, -0.212],
            0.115, 0.052,
            frame,
            0.018
        );

        rb(
            g,
            0.25, 0.15, 0.095,
            0.032,
            0, 0.807, -0.123,
            dark
        );

        rb(
            g,
            0.225, 0.105, 0.037,
            0.016,
            0, 0.815, -0.062,
            meshFabric
        );

        [-1, 1].forEach(function (s) {
            box(
                g,
                0.035, 0.155, 0.045,
                s * 0.089, 1.332, -0.17,
                frame
            );
        });

        rb(
            g,
            0.315, 0.145, 0.095,
            0.039,
            0, 1.4175, -0.164,
            frame,
            true
        );

        rb(
            g,
            0.279, 0.112, 0.042,
            0.020,
            0, 1.417, -0.101,
            meshFabric
        );

        [-1, 1].forEach(function (s) {
            chairArm(g, s, 0x454d55, 0.62, 0.835);

            box(
                g,
                0.036, 0.025, 0.026,
                s * 0.191,
                0.705,
                0.065,
                C.gray
            );
        });

        rb(
            g,
            0.12, 0.18, 0.009,
            0.004,
            0, 0.90, -0.245,
            C.charcoal
        );

        chairLever(g);
    });

    /* --------------------------------------------------------
     * chair_massage
     * 안마의자
     * 최대 1.00 x 1.00
     * 방석 윗면 0.70 / 높이 1.57
     * -------------------------------------------------------- */

    register("chair_massage", function (g) {
        const shell = plastic(0xe7e1d8);
        const dark = leather(0x493c36);
        const cushion = leather(0x776154);
        const piping = leather(0x9d8574);

        rb(
            g,
            0.83, 0.18, 0.87,
            0.068,
            0, 0.09, -0.015,
            plastic(0x333333),
            true,
            2
        );

        rb(
            g,
            0.91, 0.46, 0.92,
            0.115,
            0, 0.33, -0.015,
            shell,
            true,
            2
        );

        rb(
            g,
            0.58, 0.22, 0.57,
            0.085,
            0, 0.59, 0.045,
            cushion,
            true,
            2
        );

        rb(
            g,
            0.76, 0.995, 0.235,
            0.112,
            0, 1.0725, -0.345,
            shell,
            true,
            2
        );

        rb(
            g,
            0.61, 0.84, 0.19,
            0.085,
            0, 1.08, -0.205,
            dark,
            true,
            2
        );

        rb(
            g,
            0.42, 0.185, 0.145,
            0.06,
            0, 1.402, -0.103,
            cushion,
            true
        );

        for (let i = 0; i < 3; i++) {
            rb(
                g,
                0.435, 0.158, 0.10,
                0.045,
                0,
                0.84 + i * 0.169,
                -0.107,
                cushion
            );
        }

        [-1, 1].forEach(function (s) {
            rb(
                g,
                0.205, 0.48, 0.81,
                0.075,
                s * 0.38,
                0.735,
                0,
                shell,
                true
            );

            rb(
                g,
                0.165, 0.18, 0.68,
                0.055,
                s * 0.379,
                0.925,
                0.013,
                dark
            );

            rb(
                g,
                0.075, 0.16, 0.49,
                0.030,
                s * 0.282,
                0.882,
                0.022,
                cushion
            );
        });

        /*
         * 발 및 종아리 마사지부.
         * 전체 깊이 1m 이내.
         */
        rb(
            g,
            0.62, 0.42, 0.24,
            0.075,
            0, 0.31, 0.365,
            shell,
            true
        );

        [-0.155, 0.155].forEach(function (x) {
            rb(
                g,
                0.245, 0.325, 0.065,
                0.028,
                x, 0.31, 0.473,
                dark
            );

            rb(
                g,
                0.175, 0.13, 0.024,
                0.009,
                x, 0.27, 0.494,
                cushion
            );
        });

        /*
         * 오른쪽 팔걸이 리모컨.
         */
        const remote = group(g, 0.375, 1.03, 0.19);

        remote.rotation.x = -0.20;

        rb(
            remote,
            0.104, 0.028, 0.20,
            0.012,
            0, 0, 0,
            plastic(0x24292d)
        );

        const screen = plane(
            remote,
            0.074, 0.065,
            0, 0.015, -0.049,
            mat(0xffffff, {
                map: labelTexture(
                    "massage_display",
                    ["RELAX", "15:00"],
                    {
                        fg: "#baffd8",
                        bg: "#263b35",
                        size: 33
                    }
                )
            })
        );

        screen.rotation.x = -PI / 2;

        for (let i = 0; i < 3; i++) {
            cyl(
                remote,
                0.011, 0.011, 0.006,
                -0.028 + i * 0.028,
                0.017,
                0.035,
                plastic(C.gray),
                8
            );
        }

        cyl(
            remote,
            0.014, 0.014, 0.006,
            0, 0.017, 0.071,
            glow(0x59db9e, 0.35),
            10
        );

        /*
         * 측면 장식 몰딩 및 상태 표시등.
         */
        [-1, 1].forEach(function (s) {
            box(
                g,
                0.012, 0.035, 0.45,
                s * 0.476,
                0.75,
                -0.02,
                piping
            );

            box(
                g,
                0.006, 0.025, 0.22,
                s * 0.485,
                0.61,
                0.02,
                glow(0x77d8bd, 0.35)
            );
        });
    });

    /* ========================================================
     * A-03. SOFA / BEAN BAG
     * ======================================================== */

    /* --------------------------------------------------------
     * sofa2
     * 2인용 패브릭 소파
     * 최대 2.00 x 1.00
     * 방석 윗면 0.50 / 높이 1.07
     * -------------------------------------------------------- */

    register("sofa2", function (g) {
        const main = fabric(0x688777);
        const light = fabric(0x789785);
        const shadeMat = fabric(0x506f60);
        const piping = matte(0x92ac9b);

        [-0.78, 0.78].forEach(function (x) {
            [-0.335, 0.335].forEach(function (z) {
                rb(
                    g,
                    0.145, 0.13, 0.145,
                    0.028,
                    x, 0.065, z,
                    wood(C.walnut),
                    true
                );
            });
        });

        rb(
            g,
            1.94, 0.29, 0.90,
            0.085,
            0, 0.255, 0,
            main,
            true,
            2
        );

        rb(
            g,
            1.93, 0.68, 0.235,
            0.082,
            0, 0.73, -0.37,
            main,
            true,
            2
        );

        [-1, 1].forEach(function (s) {
            rb(
                g,
                0.245, 0.54, 0.88,
                0.096,
                s * 0.855,
                0.49,
                0.006,
                main,
                true,
                2
            );

            rb(
                g,
                0.235, 0.105, 0.78,
                0.045,
                s * 0.855,
                0.715,
                0.025,
                light
            );
        });

        [-0.363, 0.363].forEach(function (x) {
            rb(
                g,
                0.705, 0.16, 0.67,
                0.061,
                x, 0.42, 0.116,
                light,
                true,
                2
            );

            const back = rb(
                g,
                0.72, 0.48, 0.22,
                0.085,
                x, 0.745, -0.235,
                light,
                true,
                2
            );

            back.rotation.x = -0.07;

            box(
                g,
                0.55, 0.008, 0.010,
                x, 0.42, 0.452,
                piping
            );
        });

        box(
            g,
            1.39, 0.055, 0.014,
            0, 0.303, 0.455,
            shadeMat
        );

        /*
         * 쿠션은 좌석이 아닌 등받이 양쪽에 배치.
         * 기본 착석 높이와 간섭을 최소화.
         */
        const pillowA = rb(
            g,
            0.245, 0.25, 0.13,
            0.053,
            -0.59, 0.77, -0.104,
            fabric(0xe0b987)
        );

        pillowA.rotation.z = 0.19;

        const pillowB = rb(
            g,
            0.245, 0.25, 0.13,
            0.053,
            0.59, 0.77, -0.104,
            fabric(0xe6ddc8)
        );

        pillowB.rotation.z = -0.16;

        box(
            g,
            1.55, 0.008, 0.008,
            0, 0.35, -0.453,
            piping
        );
    });

    /* --------------------------------------------------------
     * bean_s
     * 미니 빈백
     * 최대 1.00 x 1.00
     * 중앙 방석 높이 0.38 / 후면 최고점 0.81
     *
     * 단순 구체 대신 비대칭 봉제 쿠션 메쉬.
     * -------------------------------------------------------- */

    function beanGeometry() {
        return cachedGeo(
            "deco2_beanbag_sculpted",
            function () {
                const pos = [];
                const uv = [];
                const idx = [];

                const seg = 32;

                /*
                 * radius, 기본 높이, 후면 상승량
                 * 아래에서 위쪽 중앙으로 이어지는 프로파일.
                 */
                const rings = [
                    [0.000, 0.000, 0.000],
                    [0.265, 0.000, 0.000],
                    [0.397, 0.065, 0.000],
                    [0.467, 0.165, 0.032],
                    [0.468, 0.285, 0.180],
                    [0.400, 0.355, 0.375],
                    [0.300, 0.375, 0.435],
                    [0.205, 0.379, 0.245],
                    [0.100, 0.380, 0.052],
                    [0.000, 0.380, 0.000]
                ];

                for (let j = 0; j < rings.length; j++) {
                    const ring = rings[j];

                    for (let i = 0; i <= seg; i++) {
                        const a = i * TAU / seg;

                        const rear = Math.pow(
                            Math.max(0, -Math.sin(a)),
                            2.3
                        );

                        const wrinkle =
                            1 +
                            Math.sin(a * 5 + j * 0.21) * 0.018 +
                            Math.sin(a * 9 - j * 0.37) * 0.009;

                        const r = ring[0] * wrinkle;

                        const x = Math.cos(a) * r;
                        const z = Math.sin(a) * r * 0.96;
                        const y = ring[1] + ring[2] * rear;

                        pos.push(x, y, z);

                        uv.push(
                            i / seg,
                            j / (rings.length - 1)
                        );
                    }
                }

                const row = seg + 1;

                for (let j = 0; j < rings.length - 1; j++) {
                    for (let i = 0; i < seg; i++) {
                        const a = j * row + i;
                        const b = a + row;
                        const c = b + 1;
                        const d = a + 1;

                        if (j !== 0) {
                            idx.push(a, b, d);
                        }

                        if (j !== rings.length - 2) {
                            idx.push(b, c, d);
                        }
                    }
                }

                const geo = new T.BufferGeometry();

                geo.setAttribute(
                    "position",
                    new T.Float32BufferAttribute(pos, 3)
                );

                geo.setAttribute(
                    "uv",
                    new T.Float32BufferAttribute(uv, 2)
                );

                geo.setIndex(idx);
                geo.computeVertexNormals();

                /*
                 * UV 경계 양쪽 노멀 연결.
                 */
                const normals = geo.attributes.normal;

                for (let j = 0; j < rings.length; j++) {
                    const a = j * row;
                    const b = a + seg;

                    const n = V(
                        normals.getX(a) + normals.getX(b),
                        normals.getY(a) + normals.getY(b),
                        normals.getZ(a) + normals.getZ(b)
                    ).normalize();

                    normals.setXYZ(a, n.x, n.y, n.z);
                    normals.setXYZ(b, n.x, n.y, n.z);
                }

                for (let i = 0; i <= seg; i++) {
                    normals.setXYZ(i, 0, -1, 0);

                    normals.setXYZ(
                        (rings.length - 1) * row + i,
                        0, 1, 0
                    );
                }

                normals.needsUpdate = true;

                geo.computeBoundingBox();
                geo.computeBoundingSphere();

                return geo;
            }
        );
    }

    register("bean_s", function (g) {
        mesh(
            g,
            beanGeometry(),
            fabric(0xe0a65d),
            0, 0, 0,
            true
        );

        /*
         * 좌우 봉제선.
         */
        [-1, 1].forEach(function (s) {
            tube(
                g,
                [
                    [s * 0.34, 0.075, 0.20],
                    [s * 0.452, 0.182, 0.08],
                    [s * 0.45, 0.32, -0.12],
                    [s * 0.33, 0.485, -0.23],
                    [s * 0.18, 0.72, -0.25],
                    [s * 0.02, 0.805, -0.287]
                ],
                0.0035,
                matte(0xb78149),
                14, 4
            );
        });

        /*
         * 바닥 봉제선.
         */
        const seam = torus(
            g,
            0.337, 0.004,
            0, 0.035, 0,
            matte(0xb78149),
            4, 28
        );

        seam.rotation.x = -PI / 2;
        seam.scale.set(1, 0.96, 1);

        /*
         * 뒷면 손잡이 및 지퍼 탭.
         */
        rb(
            g,
            0.13, 0.034, 0.036,
            0.010,
            0, 0.645, -0.397,
            fabric(0xb87f45)
        );

        box(
            g,
            0.023, 0.055, 0.007,
            0, 0.14, -0.443,
            C.brass
        );
    });

    /* ========================================================
     * A-04. STORAGE FURNITURE
     * ======================================================== */

    /* --------------------------------------------------------
     * cabinet
     * 3단 서랍장
     * 최대 1.00 x 0.50
     * 상판 윗면 0.78
     *
     * 요청서의 기존 높이 0.98보다
     * 실제 소품 배치 높이 계약 0.78을 우선.
     * -------------------------------------------------------- */

    register("cabinet", function (g) {
        const body = wood(0xb5a28c);
        const fronts = wood(0xd1c3af);
        const top = wood(0xe1d1ba);
        const metalMat = metal(0x9b9b97);

        [-0.36, 0.36].forEach(function (x) {
            [-0.15, 0.15].forEach(function (z) {
                foot(g, x, z, 0.10, 0.095, 0.045);
            });
        });

        rb(
            g,
            0.93, 0.685, 0.438,
            0.026,
            0, 0.3875, -0.017,
            body,
            true,
            2
        );

        rb(
            g,
            0.98, 0.06, 0.49,
            0.022,
            0, 0.75, 0,
            top,
            true,
            2
        );

        box(
            g,
            0.87, 0.615, 0.024,
            0, 0.385, 0.201,
            C.dark
        );

        for (let i = 0; i < 3; i++) {
            const y = 0.175 + i * 0.207;

            rb(
                g,
                0.85, 0.19, 0.039,
                0.014,
                0, y, 0.207,
                fronts,
                true
            );

            handle(
                g,
                0, y + 0.015, 0.2265,
                0.25,
                metalMat,
                0.013,
                0.014
            );
        }

        cyl(
            g,
            0.019, 0.019, 0.006,
            0.343, 0.619, 0.229,
            metal(C.silver),
            12
        ).rotation.x = PI / 2;

        box(
            g,
            0.004, 0.016, 0.003,
            0.343, 0.619, 0.233,
            C.dark
        );

        [-0.36, 0.36].forEach(function (x) {
            screw(g, x, 0.12, -0.237, 0.009);
            screw(g, x, 0.67, -0.237, 0.009);
        });

        box(
            g,
            0.77, 0.018, 0.006,
            0, 0.075, -0.239,
            C.oakDark
        );
    });

    /* --------------------------------------------------------
     * shelf
     * 원목 책장
     * 최대 1.50 x 0.50
     * 상판 윗면 1.84
     * -------------------------------------------------------- */

    function shelfBook(
        g,
        x, y, z,
        w, h, d,
        color,
        lean,
        band
    ) {
        const book = group(g, x, y, z);

        book.rotation.z = lean || 0;

        const coverMat = matte(color);
        const paperMat = matte(0xede2c8);

        box(
            book,
            w - 0.016,
            h - 0.022,
            d - 0.025,
            0, h / 2, -0.007,
            paperMat
        );

        box(
            book,
            0.009, h, d,
            -w / 2 + 0.0045,
            h / 2,
            0,
            coverMat
        );

        box(
            book,
            0.009, h, d,
            w / 2 - 0.0045,
            h / 2,
            0,
            coverMat
        );

        box(
            book,
            w, h, 0.022,
            0, h / 2, d / 2 - 0.011,
            coverMat
        );

        box(
            book,
            w * 0.72, 0.012, 0.003,
            0, h * 0.79, d / 2 + 0.0015,
            band || C.gold
        );

        box(
            book,
            w * 0.63, 0.006, 0.003,
            0, h * 0.21, d / 2 + 0.0015,
            band || C.gold
        );

        return book;
    }

    register("shelf", function (g) {
        const side = wood(C.oak);
        const top = wood(C.oakLight);
        const back = wood(0xa67a53);

        rb(
            g,
            1.46, 0.085, 0.48,
            0.022,
            0, 0.0425, 0,
            side,
            true
        );

        [-1, 1].forEach(function (s) {
            rb(
                g,
                0.075, 1.70, 0.475,
                0.019,
                s * 0.6875,
                0.935,
                0,
                side,
                true
            );
        });

        box(
            g,
            1.30, 1.71, 0.035,
            0, 0.94, -0.219,
            back,
            true
        );

        const levels = [0.15, 0.575, 1.00, 1.425];

        levels.forEach(function (y) {
            box(
                g,
                1.31, 0.062, 0.445,
                0, y, 0.004,
                top,
                true
            );

            rb(
                g,
                1.31, 0.035, 0.023,
                0.007,
                0, y - 0.004, 0.225,
                side
            );
        });

        rb(
            g,
            1.49, 0.075, 0.495,
            0.024,
            0, 1.8025, 0,
            top,
            true,
            2
        );

        const bookColors = [
            0x486b70,
            0xc0a574,
            0x925b54,
            0x72815d,
            0x415877,
            0xb47b48,
            0x756b85,
            0x526b60
        ];

        const rnd = seeded(31102);

        /*
         * 두 개 층에 책을 배치하고 나머지에는 수납함.
         */
        [0.606, 1.031].forEach(function (baseY, row) {
            let x = -0.60;

            const count = row === 0 ? 8 : 6;

            for (let i = 0; i < count; i++) {
                const w = 0.082 + rnd() * 0.048;
                const h = 0.235 + rnd() * 0.105;
                const d = 0.22 + rnd() * 0.045;

                shelfBook(
                    g,
                    x + w / 2,
                    baseY,
                    0.072,
                    w, h, d,
                    bookColors[(i + row * 3) % bookColors.length],
                    0,
                    i % 3 === 0 ? C.silver : C.gold
                );

                x += w + 0.014;
            }
        });

        /*
         * 하단 패브릭 수납함.
         */
        [-0.325, 0.325].forEach(function (x) {
            rb(
                g,
                0.565, 0.31, 0.37,
                0.025,
                x, 0.336, 0.025,
                fabric(0xb3a692),
                true
            );

            rb(
                g,
                0.579, 0.045, 0.382,
                0.015,
                x, 0.49, 0.025,
                fabric(0xc1b4a0)
            );

            box(
                g,
                0.17, 0.045, 0.005,
                x, 0.389, 0.213,
                C.charcoal
            );

            box(
                g,
                0.132, 0.024, 0.005,
                x, 0.389, 0.217,
                0x786c5d
            );
        });

        /*
         * 상단 파일 보관함.
         */
        const fileColors = [
            0xe3dbc9,
            0x627d72,
            0x52677f
        ];

        for (let i = 0; i < 3; i++) {
            const x = -0.505 + i * 0.145;

            box(
                g,
                0.132, 0.265, 0.31,
                x, 1.5885, 0.04,
                fileColors[i]
            );

            box(
                g,
                0.085, 0.09, 0.004,
                x, 1.641, 0.198,
                C.ivory
            );

            for (let j = 0; j < 3; j++) {
                box(
                    g,
                    0.059, 0.005, 0.002,
                    x,
                    1.66 - j * 0.018,
                    0.201,
                    C.gray
                );
            }

            cyl(
                g,
                0.023, 0.023, 0.007,
                x, 1.515, 0.199,
                C.dark,
                10
            ).rotation.x = PI / 2;
        }

        /*
         * 상단 작은 원목 정리함.
         */
        rb(
            g,
            0.56, 0.19, 0.34,
            0.024,
            0.30, 1.551, 0.025,
            wood(0xbf9466)
        );

        box(
            g,
            0.46, 0.018, 0.006,
            0.30, 1.606, 0.198,
            C.oakDark
        );

        box(
            g,
            0.135, 0.026, 0.009,
            0.30, 1.548, 0.202,
            metal(C.brass)
        );
    });

    /* --------------------------------------------------------
     * minifridge
     * 미니 냉장고
     * 최대 0.50 x 0.50
     * 상판 윗면 0.84
     *
     * 기존 높이보다 소품 배치 높이를 우선.
     * -------------------------------------------------------- */

    register("minifridge", function (g) {
        const cream = plastic(0xd5e1dd);
        const door = plastic(0xdde9e5);
        const chrome = metal(C.chrome);

        [-0.16, 0.16].forEach(function (x) {
            [-0.16, 0.16].forEach(function (z) {
                foot(g, x, z, 0.068, 0.068, 0.025);
            });
        });

        rb(
            g,
            0.466, 0.815, 0.431,
            0.052,
            0, 0.4325, -0.026,
            cream,
            true,
            2
        );

        rb(
            g,
            0.435, 0.747, 0.025,
            0.009,
            0, 0.433, 0.191,
            matte(0x8b9793)
        );

        rb(
            g,
            0.458, 0.75, 0.055,
            0.024,
            0, 0.434, 0.207,
            door,
            true,
            2
        );

        /*
         * 크롬 손잡이.
         */
        rb(
            g,
            0.22, 0.040, 0.024,
            0.011,
            -0.062, 0.696, 0.239,
            chrome
        );

        box(
            g,
            0.18, 0.012, 0.008,
            -0.062, 0.684, 0.246,
            C.gray
        );

        label(
            g,
            "minifridge_brand",
            "COOL.",
            0.12, 0.045,
            0.123, 0.748, 0.2355,
            {
                fg: "#566762",
                size: 47
            }
        );

        /*
         * 작은 자석과 메모.
         * 외부 이미지 없이 직접 그린 레이아웃.
         */
        const note = group(g, 0.07, 0.53, 0.237);

        note.rotation.z = -0.075;

        box(
            note,
            0.12, 0.115, 0.003,
            0, 0, 0,
            0xffe9a3
        );

        label(
            note,
            "fridge_note",
            ["MY LUNCH", "DO NOT EAT!"],
            0.108, 0.08,
            0, -0.006, 0.002,
            {
                fg: "#695e47",
                size: 27
            }
        );

        cyl(
            note,
            0.019, 0.019, 0.006,
            0, 0.052, 0.006,
            plastic(C.red),
            12
        ).rotation.x = PI / 2;

        box(
            g,
            0.033, 0.012, 0.006,
            0.15, 0.12, 0.238,
            glow(0x75dda0, 0.4)
        );

        /*
         * 후면 컴프레서 환기구.
         */
        box(
            g,
            0.365, 0.225, 0.012,
            0, 0.175, -0.245,
            matte(0x545b5a)
        );

        for (let i = 0; i < 7; i++) {
            box(
                g,
                0.31, 0.009, 0.004,
                0, 0.09 + i * 0.027, -0.253 + 0.005,
                C.dark
            );
        }

        [-0.125, 0.125].forEach(function (x) {
            const rearScrew = screw(
                null,
                0, 0, 0,
                0.009,
                C.gray
            );

            rearScrew.rotation.x = -PI / 2;
            rearScrew.position.set(x, 0.265, -0.246);

            g.add(rearScrew);
        });
    });

    /* ========================================================
     * A-05. FLOOR ACCESSORIES
     * ======================================================== */

    /* --------------------------------------------------------
     * coat
     * 스탠드 옷걸이
     * 최대 0.50 x 0.50
     * 높이 1.85
     * -------------------------------------------------------- */

    register("coat", function (g) {
        const poleMat = wood(0xa7784d);
        const hookMat = metal(0xc1a477);
        const baseMat = wood(0x866044);

        lathe(
            g,
            [
                [0.000, 0.000],
                [0.180, 0.000],
                [0.224, 0.008],
                [0.235, 0.021],
                [0.235, 0.047],
                [0.216, 0.062],
                [0.152, 0.075],
                [0.080, 0.079],
                [0.000, 0.079]
            ],
            0, 0, 0,
            baseMat,
            24,
            true
        );

        cyl(
            g,
            0.040, 0.058, 1.58,
            0, 0.86, 0,
            poleMat,
            14,
            true
        );

        cyl(
            g,
            0.059, 0.070, 0.075,
            0, 0.117, 0,
            hookMat,
            12
        );

        cyl(
            g,
            0.049, 0.049, 0.035,
            0, 1.09, 0,
            hookMat,
            12
        );

        cyl(
            g,
            0.054, 0.054, 0.040,
            0, 1.57, 0,
            hookMat,
            12
        );

        sphere(
            g,
            0.067, 0.067, 0.067,
            0, 1.783, 0,
            poleMat,
            12,
            true
        );

        rod(
            g,
            [0, 1.63, 0],
            [0, 1.757, 0],
            0.036,
            poleMat,
            10
        );

        /*
         * 상단 4방향 갈고리.
         */
        for (let i = 0; i < 4; i++) {
            const hook = group(g, 0, 0, 0);

            hook.rotation.y = i * PI / 2 + PI / 4;

            tube(
                hook,
                [
                    [0, 1.575, 0.032],
                    [0, 1.555, 0.100],
                    [0, 1.565, 0.167],
                    [0, 1.615, 0.205],
                    [0, 1.685, 0.205]
                ],
                0.018,
                hookMat,
                10, 5
            );

            sphere(
                hook,
                0.028, 0.028, 0.028,
                0, 1.685, 0.205,
                poleMat,
                8
            );
        }

        /*
         * 가방 및 우산용 하단 갈고리.
         */
        for (let i = 0; i < 3; i++) {
            const hook = group(g);

            hook.rotation.y = i * TAU / 3;

            tube(
                hook,
                [
                    [0, 1.095, 0.045],
                    [0, 1.060, 0.115],
                    [0, 1.080, 0.153],
                    [0, 1.135, 0.158]
                ],
                0.015,
                hookMat,
                8, 4
            );

            sphere(
                hook,
                0.022, 0.022, 0.022,
                0, 1.135, 0.158,
                poleMat,
                8
            );
        }
    });

    /* --------------------------------------------------------
     * trash
     * 사무실 휴지통
     * 최대 0.50 x 0.50
     * 높이 0.49
     *
     * 내부가 실제로 비어 있는 Lathe 메쉬.
     * -------------------------------------------------------- */

    register("trash", function (g) {
        const outer = brushed(0xa6b0b6);
        const inner = matte(0x4a5055);

        lathe(
            g,
            [
                [0.000, 0.000],
                [0.155, 0.000],
                [0.178, 0.010],
                [0.185, 0.028],
                [0.220, 0.440],
                [0.228, 0.460],
                [0.228, 0.477],
                [0.218, 0.486],
                [0.200, 0.486],
                [0.194, 0.472],
                [0.194, 0.449],
                [0.158, 0.050],
                [0.145, 0.037],
                [0.000, 0.037]
            ],
            0, 0, 0,
            outer,
            24,
            true
        );

        /*
         * 내부 라이너.
         */
        lathe(
            g,
            [
                [0.000, 0.045],
                [0.142, 0.045],
                [0.151, 0.062],
                [0.189, 0.444]
            ],
            0, 0, 0,
            mat(0x45494f, {
                side: T.DoubleSide,
                shininess: 6,
                specular: 0x111111
            }),
            20
        );

        const rim = torus(
            g,
            0.213, 0.010,
            0, 0.480, 0,
            plastic(C.charcoal),
            5, 24
        );

        rim.rotation.x = -PI / 2;

        const bottomRing = torus(
            g,
            0.174, 0.008,
            0, 0.012, 0,
            C.rubber,
            4, 20
        );

        bottomRing.rotation.x = -PI / 2;

        /*
         * 세로 패널 이음매.
         */
        for (let i = 0; i < 12; i++) {
            const a = i * TAU / 12;
            const seam = group(g);

            seam.rotation.y = a;

            rod(
                seam,
                [0, 0.071, 0.191],
                [0, 0.427, 0.223],
                0.0018,
                0x818b91,
                4
            );
        }

        box(
            g,
            0.145, 0.075, 0.008,
            0, 0.31, 0.212,
            inner
        );

        label(
            g,
            "trash_label",
            ["GENERAL", "WASTE"],
            0.13, 0.065,
            0, 0.31, 0.217,
            {
                fg: "#e1e6e7",
                size: 31
            }
        );
    });

    /* --------------------------------------------------------
     * rug_s
     * 타원형 러그
     * 최대 2.00 x 1.50
     * 높이 0.03
     *
     * 원형 지오메트리를 비균등 스케일.
     * 직물 범프 및 직조 테두리.
     * -------------------------------------------------------- */

    function rugRing(
        g,
        innerRadius,
        outerRadius,
        y,
        material
    ) {
        const geo = cachedGeo(
            [
                "rug_ring",
                innerRadius,
                outerRadius
            ].join("|"),
            function () {
                return new T.RingGeometry(
                    innerRadius,
                    outerRadius,
                    48,
                    1
                );
            }
        );

        const m = mesh(
            g,
            geo,
            material,
            0, y, 0,
            false
        );

        m.rotation.x = -PI / 2;
        m.scale.set(0.99, 0.74, 1);

        return m;
    }

    register("rug_s", function (g) {
        const base = cyl(
            g,
            0.974, 0.970, 0.017,
            0, 0.0085, 0,
            matte(0x655d52),
            48
        );

        base.scale.z = 0.748;

        const body = cyl(
            g,
            0.985, 0.974, 0.011,
            0, 0.0205, 0,
            fabric(0xc8b89b),
            48
        );

        body.scale.z = 0.747;

        const binding = torus(
            g,
            0.981,
            0.010,
            0, 0.020, 0,
            fabric(0x9a886b),
            4, 48
        );

        binding.rotation.x = -PI / 2;

        /*
         * XY 원을 XZ 바닥으로 회전하므로
         * 로컬 Y축을 0.746으로 축소.
         */
        binding.scale.set(1, 0.746, 1);

        rugRing(
            g,
            0.918, 0.965,
            0.0266,
            fabric(0x9a896f)
        );

        rugRing(
            g,
            0.895, 0.907,
            0.0269,
            fabric(0xede0c7)
        );

        rugRing(
            g,
            0.817, 0.844,
            0.0272,
            fabric(0xafa083)
        );

        rugRing(
            g,
            0.791, 0.799,
            0.0275,
            fabric(0xe1d2b6)
        );

        /*
         * 미세한 중앙 직조 패턴.
         * 주요 색상은 material.color로 유지.
         */
        const pattern = texture(
            "rug_center_weave",
            256, 256,
            function (ctx, w, h) {
                ctx.clearRect(0, 0, w, h);

                ctx.save();

                ctx.translate(w / 2, h / 2);

                ctx.beginPath();
                ctx.ellipse(0, 0, 126, 126, 0, 0, TAU);
                ctx.clip();

                ctx.strokeStyle = "rgba(104,92,72,0.13)";
                ctx.lineWidth = 1.8;

                for (let i = -150; i < 160; i += 18) {
                    ctx.beginPath();
                    ctx.moveTo(i - 150, -150);
                    ctx.lineTo(i + 150, 150);
                    ctx.stroke();

                    ctx.beginPath();
                    ctx.moveTo(i + 150, -150);
                    ctx.lineTo(i - 150, 150);
                    ctx.stroke();
                }

                ctx.strokeStyle = "rgba(120,102,78,0.29)";
                ctx.lineWidth = 2;

                for (let i = 0; i < 8; i++) {
                    ctx.save();
                    ctx.rotate(i * TAU / 8);

                    ctx.beginPath();
                    ctx.moveTo(0, -18);
                    ctx.quadraticCurveTo(-28, -48, 0, -90);
                    ctx.quadraticCurveTo(28, -48, 0, -18);
                    ctx.stroke();

                    ctx.restore();
                }

                ctx.beginPath();
                ctx.arc(0, 0, 18, 0, TAU);
                ctx.stroke();

                ctx.restore();
            },
            { srgb: true }
        );

        const detail = plane(
            g,
            1.53, 1.145,
            0, 0.0279, 0,
            mat(0xffffff, {
                map: pattern,
                transparent: true,
                depthWrite: false,
                shininess: 0,
                specular: 0x000000
            })
        );

        detail.rotation.x = -PI / 2;
        detail.renderOrder = 1;
        detail.receiveShadow = false;
    });

    /* ========================================================
     * PART A 종료
     *
     * 등록 완료:
     *
     * desk_basic
     * desk_wood
     * desk_stand
     * desk_rgb
     * desk_ceo
     *
     * chair_basic
     * chair_game
     * chair_ergo
     * chair_massage
     *
     * sofa2
     * bean_s
     *
     * cabinet
     * shelf
     * minifridge
     *
     * coat
     * trash
     * rug_s
     *
     * 총 17개
     *
     * 사용 예:
     *
     * const model = window.DECO2.make("desk_basic");
     * scene.add(model);
     *
     * 삼각형 수 확인:
     *
     * console.log(
     *     window.__DECO2_UTIL.triangles(model)
     * );
     *
     * 캐시된 geometry와 texture는 공유 리소스이므로
     * 개별 가구 제거 시 함께 dispose하지 말 것.
     * 개별 material은 dispose 가능.
     *
     * 다음 파트 B:
     * 전자기기 / 모니터 / PC / 키보드 / 노트북 /
     * 스피커 / TV / 게임기 / 책상 위 소품
     * ======================================================== */

})();