/* ========================================================================
   월루 컴퍼니 — AV2 CHARACTER ENGINE
   PART 1 / 4

   Three.js r128 · 전역 THREE · 외부 모델 및 이미지 사용 없음

   [구현 범위]
   01. 공통 모델링 유틸리티
   02. 재질 / 지오메트리 / 캔버스 텍스처 캐시
   03. AV2.build 및 게임 연동 관절 구조
   04. 남성 / 여성 기본 체형
   05. 머리 구체 / 귀 / 손 / 목 / 담배 / 그림자
   06. 기본 티셔츠
   07. 하의 9종
   08. 신발 9종
   09. 양말 7종
   10. 황금 캐릭터 모드
   11. 삼각형 수 및 드로우콜 검사 유틸리티

   PART 2 : 헤어 16종
   PART 3 : 의상 18종
   PART 4 : 의상 17종

   각 파트를 순서대로 이어 붙여 사용합니다.
   파트 1만 적용하면 헤어 없이 기본 머리 구가 표시됩니다.
   미구현 의상은 기본 티셔츠로 표시되며 이후 파트에서 등록됩니다.

   실제 게임 렌더러 및 hooks 원본은 제공되지 않았으므로
   통합 실행 결과와 최종 삼각형 수는 게임에서 확인해야 합니다.
   ======================================================================== */

(function () {
    "use strict";

    const T = window.THREE;

    if (!T) {
        throw new Error("AV2: Three.js must be loaded first.");
    }

    const AV2 = window.AV2 = window.AV2 || {};

    const PI = Math.PI;
    const TAU = PI * 2;

    const CACHE = {
        materials: new Map(),
        geometries: new Map(),
        textures: new Map()
    };

    AV2.CACHE = CACHE;
    AV2.HAIR = AV2.HAIR || Object.create(null);
    AV2.OUTFIT = AV2.OUTFIT || Object.create(null);
    AV2.BOTTOM = Object.create(null);
    AV2.SHOES = Object.create(null);
    AV2.SOCKS = Object.create(null);

    /*
     * 의상에서 하의 / 신발 / 양말을 강제하거나 제거할 때 사용.
     *
     * AV2.SET_RULES.out_astro = {
     *     bottom: null,
     *     shoes: null,
     *     socks: "sk_none"
     * };
     *
     * null : 기본 장착 파츠를 생성하지 않음.
     * 문자열 : 지정한 아이템으로 교체.
     * 미지정 : 플레이어 장착 아이템 유지.
     *
     * 실제 세트 의상 규칙은 파트 3, 4에서 등록합니다.
     */

    AV2.SET_RULES = AV2.SET_RULES || Object.create(null);

    const DEFAULT_CH = {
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
    };

    function own(obj, key) {
        return obj != null &&
            Object.prototype.hasOwnProperty.call(obj, key);
    }

    function lookup(obj, key) {
        return own(obj, key) && typeof obj[key] === "function"
            ? obj[key]
            : null;
    }

    function positive(value, fallback) {
        const n = Number(value);
        return Number.isFinite(n) && n > 0 ? n : fallback;
    }

    function clamp(value, lo, hi) {
        return Math.min(hi, Math.max(lo, value));
    }

    function colorObject(value) {
        if (value && value.isColor) {
            return value.clone();
        }

        return new T.Color(
            value == null ? "#FFFFFF" : value
        );
    }

    function hex(value) {
        return "#" + colorObject(value).getHexString();
    }

    function shade(value, amount) {
        const c = colorObject(value);
        const target = new T.Color(
            amount >= 0 ? 0xffffff : 0x000000
        );

        c.lerp(target, clamp(Math.abs(amount), 0, 1));

        return "#" + c.getHexString();
    }

    function mix(a, b, amount) {
        return "#" + colorObject(a)
            .lerp(colorObject(b), clamp(amount, 0, 1))
            .getHexString();
    }

    function goldColor(value) {
        const c = colorObject(value);

        const luminance =
            c.r * 0.2126 +
            c.g * 0.7152 +
            c.b * 0.0722;

        return "#" + new T.Color("#95601B")
            .lerp(
                new T.Color("#FFE8A2"),
                0.20 + luminance * 0.80
            )
            .getHexString();
    }

    /* ====================================================================
       01. GEOMETRY CACHE
       ==================================================================== */

    function geo(key, factory) {
        if (!CACHE.geometries.has(key)) {
            CACHE.geometries.set(key, factory());
        }

        return CACHE.geometries.get(key);
    }

    function sphereGeometry(w = 12, h = 8) {
        return geo(
            `sphere:${w}:${h}`,
            () => new T.SphereGeometry(1, w, h)
        );
    }

    function cylinderGeometry(n = 10) {
        return geo(
            `cylinder:${n}`,
            () => new T.CylinderGeometry(1, 1, 1, n, 1)
        );
    }

    function boxGeometry() {
        return geo(
            "unit-box",
            () => new T.BoxGeometry(1, 1, 1)
        );
    }

    function circleGeometry(n = 24) {
        return geo(
            `circle:${n}`,
            () => new T.CircleGeometry(1, n)
        );
    }

    /*
     * 타원형 단면을 가진 입체 지오메트리.
     *
     * 각 profile:
     * [y, radiusX, radiusZ, centerZ, centerX]
     *
     * 반드시 아래쪽 y부터 위쪽 y 순서로 입력.
     *
     * 예:
     * [
     *     [-0.20, 0.10, 0.08],
     *     [-0.10, 0.14, 0.11],
     *     [ 0.00, 0.12, 0.10]
     * ]
     *
     * 둥근 옷, 바지, 몸통, 신발, 소매, 머리카락,
     * 곡면 갑옷 등 제작에 공통 사용.
     */

    function loftGeometry(profiles, segments = 12, pleats = 0) {
        segments = Math.max(3, Math.floor(segments));

        const rows = profiles.map(p => [
            Number(p[0]),
            Math.max(0.0001, Number(p[1])),
            Math.max(0.0001, Number(p[2])),
            Number(p[3] || 0),
            Number(p[4] || 0)
        ]);

        const key = "loft:" + JSON.stringify([
            rows,
            segments,
            pleats
        ]);

        return geo(key, () => {
            const positions = [];
            const uvs = [];
            const indices = [];

            const count = rows.length;
            const stride = segments + 1;

            const minY = rows[0][0];
            const maxY = rows[count - 1][0];
            const height = Math.max(0.00001, maxY - minY);

            function radial(row, i, rowIndex) {
                const a = PI + TAU * i / segments;

                let r = 1;

                if (pleats) {
                    const strength =
                        1 - 0.75 * rowIndex /
                        Math.max(1, count - 1);

                    r += (
                        i % 2 === 0 ? pleats : -pleats
                    ) * strength;
                }

                return [
                    row[4] + Math.sin(a) * row[1] * r,
                    row[0],
                    row[3] + Math.cos(a) * row[2] * r
                ];
            }

            for (let j = 0; j < count; j++) {
                const row = rows[j];

                for (let i = 0; i <= segments; i++) {
                    const p = radial(row, i, j);

                    positions.push(p[0], p[1], p[2]);

                    uvs.push(
                        i / segments,
                        (row[0] - minY) / height
                    );
                }
            }

            for (let j = 0; j < count - 1; j++) {
                for (let i = 0; i < segments; i++) {
                    const a = j * stride + i;
                    const b = a + 1;
                    const c = a + stride;
                    const d = c + 1;

                    indices.push(a, b, d);
                    indices.push(a, d, c);
                }
            }

            // 아래쪽 / 위쪽 마감면.
            // 별도 정점을 사용해 끝단의 노멀을 안정적으로 유지.

            function cap(rowIndex, top) {
                const row = rows[rowIndex];
                const center = positions.length / 3;

                positions.push(
                    row[4],
                    row[0],
                    row[3]
                );

                uvs.push(0.5, 0.5);

                const start = positions.length / 3;

                for (let i = 0; i <= segments; i++) {
                    const p = radial(row, i, rowIndex);

                    positions.push(...p);

                    uvs.push(
                        0.5 + (p[0] - row[4]) / row[1] * 0.5,
                        0.5 + (p[2] - row[3]) / row[2] * 0.5
                    );
                }

                for (let i = 0; i < segments; i++) {
                    if (top) {
                        indices.push(center, start + i, start + i + 1);
                    } else {
                        indices.push(center, start + i + 1, start + i);
                    }
                }
            }

            cap(0, false);
            cap(count - 1, true);

            const geometry = new T.BufferGeometry();

            geometry.setAttribute(
                "position",
                new T.Float32BufferAttribute(positions, 3)
            );

            geometry.setAttribute(
                "uv",
                new T.Float32BufferAttribute(uvs, 2)
            );

            geometry.setIndex(indices);
            geometry.computeVertexNormals();

            // UV 연결부의 노멀을 평균화하여 뒷면 이음새를 부드럽게.

            const normal = geometry.attributes.normal;

            if (!pleats) {
                for (let j = 0; j < count; j++) {
                    const a = j * stride;
                    const b = a + segments;

                    const v = new T.Vector3(
                        normal.getX(a) + normal.getX(b),
                        normal.getY(a) + normal.getY(b),
                        normal.getZ(a) + normal.getZ(b)
                    ).normalize();

                    normal.setXYZ(a, v.x, v.y, v.z);
                    normal.setXYZ(b, v.x, v.y, v.z);
                }
            }

            normal.needsUpdate = true;

            geometry.computeBoundingSphere();

            return geometry;
        });
    }

    function latheGeometry(profile, segments = 12) {
        const key = "lathe:" + JSON.stringify([
            profile,
            segments
        ]);

        return geo(key, () => {
            const points = profile.map(p =>
                new T.Vector2(p[0], p[1])
            );

            return new T.LatheGeometry(points, segments);
        });
    }

    function roundedBoxGeometry(w, h, d, radius = 0.02) {
        const r = Math.max(
            0.0005,
            Math.min(radius, w * 0.24, h * 0.24, d * 0.24)
        );

        const key = `rounded-box:${w}:${h}:${d}:${r}`;

        return geo(key, () => {
            const x = w / 2 - r;
            const y = h / 2 - r;
            const corner = Math.min(r, x * 0.5, y * 0.5);

            const shape = new T.Shape();

            shape.moveTo(-x + corner, -y);
            shape.lineTo(x - corner, -y);

            shape.quadraticCurveTo(
                x, -y,
                x, -y + corner
            );

            shape.lineTo(x, y - corner);

            shape.quadraticCurveTo(
                x, y,
                x - corner, y
            );

            shape.lineTo(-x + corner, y);

            shape.quadraticCurveTo(
                -x, y,
                -x, y - corner
            );

            shape.lineTo(-x, -y + corner);

            shape.quadraticCurveTo(
                -x, -y,
                -x + corner, -y
            );

            const depth = d - r * 2;

            const geometry = new T.ExtrudeGeometry(shape, {
                depth,
                steps: 1,
                curveSegments: 2,
                bevelEnabled: true,
                bevelSegments: 1,
                bevelSize: r,
                bevelThickness: r
            });

            geometry.translate(0, 0, -depth / 2);

            geometry.computeBoundingSphere();

            return geometry;
        });
    }

    function patchGeometry(points, depth = 0) {
        const key = "patch:" + JSON.stringify([points, depth]);

        return geo(key, () => {
            const shape = new T.Shape();

            shape.moveTo(points[0][0], points[0][1]);

            for (let i = 1; i < points.length; i++) {
                shape.lineTo(points[i][0], points[i][1]);
            }

            shape.closePath();

            if (depth <= 0) {
                return new T.ShapeGeometry(shape);
            }

            return new T.ExtrudeGeometry(shape, {
                depth,
                steps: 1,
                curveSegments: 1,
                bevelEnabled: false
            });
        });
    }

    function torusGeometry(
        radius = 1,
        thickness = 0.1,
        radialSegments = 5,
        tubularSegments = 16
    ) {
        const key = [
            "torus",
            radius,
            thickness,
            radialSegments,
            tubularSegments
        ].join(":");

        return geo(key, () =>
            new T.TorusGeometry(
                radius,
                thickness,
                radialSegments,
                tubularSegments
            )
        );
    }

    /* ====================================================================
       02. MATERIAL CACHE
       ==================================================================== */

    function material(color, options = {}, gold = false) {
        if (color && color.isMaterial) {
            return color;
        }

        const sourceColor = hex(color);
        const finalColor = gold
            ? goldColor(sourceColor)
            : sourceColor;

        const usePhong =
            gold ||
            options.phong === true ||
            options.shine != null ||
            options.specular != null;

        const shine = gold
            ? Math.max(55, options.shine || 0)
            : options.shine != null
                ? options.shine
                : 25;

        const specular = gold
            ? "#FFF0B0"
            : hex(options.specular || "#555555");

        const opacity = options.opacity == null
            ? 1
            : options.opacity;

        const transparent =
            options.transparent === true || opacity < 1;

        const key = JSON.stringify([
            finalColor,
            usePhong,
            shine,
            specular,
            options.map ? options.map.uuid : null,
            options.alphaMap ? options.alphaMap.uuid : null,
            options.side == null ? T.FrontSide : options.side,
            options.flatShading === true,
            opacity,
            transparent,
            options.alphaTest || 0,
            options.depthWrite !== false,
            hex(options.emissive || "#000000"),
            options.emissiveIntensity == null
                ? 1
                : options.emissiveIntensity,
            options.vertexColors === true,
            options.polygonOffset === true,
            options.polygonOffsetFactor || 0,
            options.polygonOffsetUnits || 0,
            gold
        ]);

        if (CACHE.materials.has(key)) {
            return CACHE.materials.get(key);
        }

        const params = {
            color: finalColor,
            map: options.map || null,
            alphaMap: options.alphaMap || null,
            opacity,
            transparent,
            alphaTest: options.alphaTest || 0,
            depthWrite: options.depthWrite !== false,
            side: options.side == null
                ? T.FrontSide
                : options.side,
            flatShading: options.flatShading === true,
            emissive: gold
                ? "#000000"
                : options.emissive || "#000000",
            emissiveIntensity: options.emissiveIntensity == null
                ? 1
                : options.emissiveIntensity,
            vertexColors: gold
                ? false
                : options.vertexColors === true,
            polygonOffset: options.polygonOffset === true,
            polygonOffsetFactor: options.polygonOffsetFactor || 0,
            polygonOffsetUnits: options.polygonOffsetUnits || 0
        };

        let result;

        if (usePhong) {
            result = new T.MeshPhongMaterial({
                ...params,
                shininess: shine,
                specular
            });
        } else {
            result = new T.MeshLambertMaterial(params);
        }

        result.userData.av2Cached = true;
        result.userData.av2Gold = gold;

        CACHE.materials.set(key, result);

        return result;
    }

    /* ====================================================================
       03. CANVAS TEXTURE CACHE
       ==================================================================== */

    function texture(key, painter, width = 128, height = 128) {
        const cacheKey = `${key}:${width}:${height}`;

        if (CACHE.textures.has(cacheKey)) {
            return CACHE.textures.get(cacheKey);
        }

        const canvas = document.createElement("canvas");

        canvas.width = width;
        canvas.height = height;

        const g = canvas.getContext("2d");

        if (!g) {
            throw new Error("AV2: Canvas 2D is unavailable.");
        }

        painter(g, width, height, canvas);

        const tex = new T.CanvasTexture(canvas);

        tex.wrapS = T.RepeatWrapping;
        tex.wrapT = T.ClampToEdgeWrapping;

        tex.magFilter = T.LinearFilter;
        tex.minFilter = T.LinearMipmapLinearFilter;

        tex.anisotropy = 2;

        if (T.sRGBEncoding !== undefined) {
            tex.encoding = T.sRGBEncoding;
        }

        tex.needsUpdate = true;
        tex.userData.av2Cached = true;

        CACHE.textures.set(cacheKey, tex);

        return tex;
    }

    /*
     * 작은 패브릭 결을 결정론적으로 그립니다.
     * Math.random()을 사용하지 않아 같은 아이템은 같은 패턴을 유지.
     */

    function fabricGrain(g, w, h, alpha = 0.055, seed = 17) {
        let state = seed >>> 0;

        function rand() {
            state = (
                Math.imul(state, 1664525) + 1013904223
            ) >>> 0;

            return state / 4294967296;
        }

        g.save();

        for (let i = 0; i < w * h * 0.30; i++) {
            const x = Math.floor(rand() * w);
            const y = Math.floor(rand() * h);

            g.fillStyle = rand() > 0.5
                ? `rgba(255,255,255,${alpha})`
                : `rgba(0,0,0,${alpha})`;

            g.fillRect(x, y, 1, 1);
        }

        g.restore();
    }

    function goldTexture(source) {
        if (!source || !source.image) {
            return source || null;
        }

        const key = "gold-texture:" + source.uuid;

        if (CACHE.textures.has(key)) {
            return CACHE.textures.get(key);
        }

        try {
            const img = source.image;

            const w = Math.min(
                512,
                img.width || img.videoWidth || 128
            );

            const h = Math.min(
                512,
                img.height || img.videoHeight || 128
            );

            const canvas = document.createElement("canvas");
            canvas.width = w;
            canvas.height = h;

            const g = canvas.getContext("2d");

            g.drawImage(img, 0, 0, w, h);

            const image = g.getImageData(0, 0, w, h);
            const data = image.data;

            for (let i = 0; i < data.length; i += 4) {
                const luminance =
                    data[i] * 0.2126 +
                    data[i + 1] * 0.7152 +
                    data[i + 2] * 0.0722;

                const light = luminance / 255;

                data[i] = 80 + light * 175;
                data[i + 1] = 47 + light * 184;
                data[i + 2] = 10 + light * 147;
            }

            g.putImageData(image, 0, 0);

            const tex = new T.CanvasTexture(canvas);

            tex.wrapS = source.wrapS;
            tex.wrapT = source.wrapT;
            tex.flipY = source.flipY;

            tex.repeat.copy(source.repeat);
            tex.offset.copy(source.offset);
            tex.center.copy(source.center);
            tex.rotation = source.rotation;

            tex.minFilter = source.minFilter;
            tex.magFilter = source.magFilter;

            tex.encoding = source.encoding;
            tex.needsUpdate = true;

            CACHE.textures.set(key, tex);

            return tex;
        } catch (err) {
            /*
             * 외부 이미지 등 읽을 수 없는 텍스처는 색상으로 틴트.
             * 기존 얼굴의 투명도 및 형태는 보존.
             */
            return source;
        }
    }

    /* ====================================================================
       04. MODELING CONTEXT
       ==================================================================== */

    function createContext(ch, eq, hooks) {
        const gold = hooks.gold === true;
        const female = ch.g === "f";

        const ctx = {
            THREE: T,
            ch,
            eq,
            hooks,
            gold,
            female,
            skin: hex(ch.skin),
            shirt: hex(ch.shirt),
            pants: hex(ch.pants),
            hair: hex(ch.hair),
            hair2: ch.hair2 != null ? hex(ch.hair2) : null,
            shoulder: female ? 0.41 : 0.44,
            dimensions: {
                headRadius: 0.55,
                hipY: 0.55,
                chestY: 0.62,
                shoulderY: 1.15,
                neckY: 1.28,
                headY: 1.75,
                thighLength: 0.27,
                shinLength: 0.24,
                upperArmLength: 0.27,
                forearmLength: 0.25,
                torsoWidth: female ? 0.31 : 0.35,
                waistWidth: female ? 0.235 : 0.275
            },
            layers: Object.create(null),
            P: null,
            activeBottom: null,
            activeShoes: null,
            activeSocks: null
        };

        ctx.hex = hex;
        ctx.shade = shade;
        ctx.mix = mix;
        ctx.clamp = clamp;

        ctx.geo = geo;
        ctx.grain = fabricGrain;

        ctx.tex = texture;

        ctx.mat = function (color, options = {}) {
            const opts = { ...options };

            if (gold && opts.map) {
                opts.map = goldTexture(opts.map);
            }

            return material(color, opts, gold);
        };

        ctx.phong = function (color, shine = 35, options = {}) {
            return ctx.mat(color, {
                ...options,
                phong: true,
                shine
            });
        };

        ctx.group = function (
            parent,
            x = 0,
            y = 0,
            z = 0,
            name = ""
        ) {
            const group = new T.Group();

            group.position.set(x, y, z);

            if (name) {
                group.name = name;
            }

            if (parent) {
                parent.add(group);
            }

            return group;
        };

        ctx.mesh = function (
            parent,
            geometry,
            color,
            x = 0,
            y = 0,
            z = 0,
            options = {}
        ) {
            const mat = color && color.isMaterial
                ? color
                : ctx.mat(color, options);

            const mesh = new T.Mesh(geometry, mat);

            mesh.position.set(x, y, z);

            mesh.castShadow = false;
            mesh.receiveShadow = false;

            if (parent) {
                parent.add(mesh);
            }

            return mesh;
        };

        /*
         * ell: x/y/z는 중심 좌표.
         * rx/ry/rz는 반지름.
         */

        ctx.ell = function (
            parent, color,
            x, y, z,
            rx, ry, rz,
            w = 12, h = 8,
            options = {}
        ) {
            const mesh = ctx.mesh(
                parent,
                sphereGeometry(w, h),
                color,
                x, y, z,
                options
            );

            mesh.scale.set(rx, ry, rz);

            return mesh;
        };

        ctx.sphere = function (
            parent, color,
            x, y, z,
            radius,
            w = 10, h = 6,
            options = {}
        ) {
            return ctx.ell(
                parent, color,
                x, y, z,
                radius, radius, radius,
                w, h, options
            );
        };

        ctx.box = function (
            parent, color,
            x, y, z,
            w, h, d,
            options = {}
        ) {
            const mesh = ctx.mesh(
                parent,
                boxGeometry(),
                color,
                x, y, z,
                options
            );

            mesh.scale.set(w, h, d);

            return mesh;
        };

        ctx.roundBox = function (
            parent, color,
            x, y, z,
            w, h, d,
            radius = 0.02,
            options = {}
        ) {
            return ctx.mesh(
                parent,
                roundedBoxGeometry(w, h, d, radius),
                color,
                x, y, z,
                options
            );
        };

        ctx.cyl = function (
            parent, color,
            x, y, z,
            radiusTop,
            radiusBottom,
            height,
            segments = 10,
            options = {}
        ) {
            const key = [
                "cyl",
                radiusTop,
                radiusBottom,
                height,
                segments
            ].join(":");

            const geometry = geo(key, () =>
                new T.CylinderGeometry(
                    radiusTop,
                    radiusBottom,
                    height,
                    segments,
                    1
                )
            );

            return ctx.mesh(
                parent, geometry, color,
                x, y, z, options
            );
        };

        ctx.loft = function (
            parent, color,
            profiles,
            x = 0,
            y = 0,
            z = 0,
            segments = 12,
            options = {},
            pleats = 0
        ) {
            return ctx.mesh(
                parent,
                loftGeometry(profiles, segments, pleats),
                color,
                x, y, z,
                options
            );
        };

        ctx.lathe = function (
            parent, color,
            profile,
            x = 0, y = 0, z = 0,
            scaleZ = 1,
            segments = 12,
            options = {}
        ) {
            const mesh = ctx.mesh(
                parent,
                latheGeometry(profile, segments),
                color,
                x, y, z,
                options
            );

            mesh.scale.z = scaleZ;

            return mesh;
        };

        ctx.patch = function (
            parent, color,
            points,
            x = 0, y = 0, z = 0,
            depth = 0,
            options = {}
        ) {
            return ctx.mesh(
                parent,
                patchGeometry(points, depth),
                color,
                x, y, z,
                options
            );
        };

        ctx.band = function (
            parent, color,
            x, y, z,
            rx, rz, h,
            segments = 12,
            options = {}
        ) {
            return ctx.loft(
                parent, color,
                [
                    [-h / 2, rx * 0.94, rz * 0.94],
                    [-h * 0.34, rx, rz],
                    [ h * 0.34, rx, rz],
                    [ h / 2, rx * 0.94, rz * 0.94]
                ],
                x, y, z,
                segments,
                options
            );
        };

        ctx.torus = function (
            parent, color,
            x, y, z,
            radius,
            thickness,
            radialSegments = 5,
            tubularSegments = 16,
            options = {}
        ) {
            return ctx.mesh(
                parent,
                torusGeometry(
                    radius,
                    thickness,
                    radialSegments,
                    tubularSegments
                ),
                color,
                x, y, z,
                options
            );
        };

        ctx.link = function (
            parent, color,
            a, b,
            radius = 0.015,
            segments = 6,
            options = {}
        ) {
            const start = new T.Vector3(...a);
            const end = new T.Vector3(...b);

            const direction = end.clone().sub(start);
            const length = direction.length();

            if (length < 0.00001) {
                return null;
            }

            const midpoint = start.clone()
                .add(end)
                .multiplyScalar(0.5);

            const mesh = ctx.mesh(
                parent,
                cylinderGeometry(segments),
                color,
                midpoint.x,
                midpoint.y,
                midpoint.z,
                options
            );

            mesh.scale.set(radius, length, radius);

            mesh.quaternion.setFromUnitVectors(
                new T.Vector3(0, 1, 0),
                direction.normalize()
            );

            return mesh;
        };

        /*
         * tube : 곡선형 끈 / 머리카락 / 주름 / 파이핑.
         *
         * points = [[x,y,z], [x,y,z], ...]
         */

        ctx.tube = function (
            parent, color,
            points,
            radius = 0.012,
            tubularSegments = 8,
            radialSegments = 5,
            options = {}
        ) {
            if (points.length < 2) {
                return null;
            }

            if (points.length === 2) {
                return ctx.link(
                    parent, color,
                    points[0], points[1],
                    radius, radialSegments, options
                );
            }

            const key = "tube:" + JSON.stringify([
                points,
                radius,
                tubularSegments,
                radialSegments
            ]);

            const geometry = geo(key, () => {
                const curve = new T.CatmullRomCurve3(
                    points.map(p => new T.Vector3(...p))
                );

                return new T.TubeGeometry(
                    curve,
                    tubularSegments,
                    radius,
                    radialSegments,
                    false
                );
            });

            return ctx.mesh(
                parent, geometry, color,
                0, 0, 0, options
            );
        };

        ctx.line = ctx.tube;

        ctx.button = function (
            parent, color,
            x, y, z,
            radius = 0.025,
            depth = 0.012,
            shiny = false
        ) {
            const mesh = ctx.cyl(
                parent, color,
                x, y, z,
                radius, radius,
                depth, 8,
                shiny
                    ? { shine: 75, specular: "#C4BDA6" }
                    : {}
            );

            mesh.rotation.x = PI / 2;

            return mesh;
        };

        ctx.panel = function (
            parent, color,
            x, y, z,
            w, h,
            depth = 0.01,
            options = {}
        ) {
            return ctx.patch(
                parent, color,
                [
                    [-w / 2, -h / 2],
                    [ w / 2, -h / 2],
                    [ w / 2,  h / 2],
                    [-w / 2,  h / 2]
                ],
                x, y, z,
                depth,
                options
            );
        };

        /*
         * 동일 관절에 붙은 기존 장착 파츠를 선택적으로 제거.
         * 이후 세트 의상에서 사용.
         */

        ctx.clearWear = function (slot, jointName) {
            const layerSet = ctx.layers[slot];

            if (!layerSet) {
                return;
            }

            const names = jointName
                ? [jointName]
                : Object.keys(layerSet);

            names.forEach(name => {
                const layer = layerSet[name];

                if (!layer) {
                    return;
                }

                while (layer.children.length) {
                    layer.remove(layer.children[0]);
                }
            });
        };

        ctx.wear = function (slot, jointName) {
            if (!ctx.P || !ctx.P[jointName]) {
                throw new Error(
                    "AV2: Invalid clothing joint " + jointName
                );
            }

            if (!ctx.layers[slot]) {
                ctx.layers[slot] = Object.create(null);
            }

            if (!ctx.layers[slot][jointName]) {
                ctx.layers[slot][jointName] = ctx.group(
                    ctx.P[jointName],
                    0, 0, 0,
                    `wear_${slot}_${jointName}`
                );
            }

            return ctx.layers[slot][jointName];
        };

        /*
         * 몸통 의상 헬퍼.
         * 모든 y 좌표는 chest 로컬 좌표.
         */

        ctx.torso = function (
            parent, color,
            options = {}
        ) {
            const width = ctx.dimensions.torsoWidth;
            const waist = ctx.dimensions.waistWidth;

            const expand = options.expand || 0;

            const bottom = options.bottom == null
                ? -0.06
                : options.bottom;

            const top = options.top == null
                ? 0.62
                : options.top;

            const h = top - bottom;
            const depth = options.depth || 1;

            const rows = [
                [bottom, waist + 0.005, 0.164],
                [bottom + h * 0.06, waist + 0.028, 0.176],
                [bottom + h * 0.30, waist, 0.170],
                [bottom + h * 0.57, width - 0.025, 0.194],
                [bottom + h * 0.79, width, 0.188],
                [bottom + h * 0.91, width - 0.045, 0.165],
                [top, 0.145, 0.128]
            ].map(row => [
                row[0],
                row[1] + expand,
                row[2] * depth + expand * 0.55
            ]);

            return ctx.loft(
                parent, color, rows,
                0, 0, 0,
                options.segments || 14,
                options.material || {}
            );
        };

        /*
         * 팔과 팔꿈치가 각각 회전할 수 있는 소매.
         *
         * arm  : 상완, 길이 0.27
         * fore : 전완, 길이 0.25
         */

        ctx.sleeve = function (
            arm,
            fore,
            color,
            length = "long",
            radius = 0.132,
            cuffColor = null,
            options = {}
        ) {
            if (length === "short") {
                ctx.loft(
                    arm, color,
                    [
                        [-0.168, radius * 0.91, radius * 0.85],
                        [-0.144, radius, radius * 0.91],
                        [-0.065, radius * 1.06, radius],
                        [0.025, radius * 0.82, radius * 0.82],
                        [0.070, radius * 0.42, radius * 0.45]
                    ],
                    0, 0, 0, 10, options
                );

                ctx.band(
                    arm,
                    cuffColor || shade(color, -0.12),
                    0, -0.153, 0,
                    radius * 0.97,
                    radius * 0.90,
                    0.033,
                    10
                );

                return;
            }

            if (length === "none") {
                return;
            }

            ctx.loft(
                arm, color,
                [
                    [-0.282, radius * 0.79, radius * 0.79],
                    [-0.235, radius * 0.90, radius * 0.85],
                    [-0.095, radius, radius * 0.96],
                    [0.025, radius * 0.85, radius * 0.82],
                    [0.075, radius * 0.45, radius * 0.48]
                ],
                0, 0, 0, 10, options
            );

            ctx.loft(
                fore, color,
                [
                    [-0.231, radius * 0.67, radius * 0.66],
                    [-0.199, radius * 0.76, radius * 0.73],
                    [-0.085, radius * 0.84, radius * 0.80],
                    [0.015, radius * 0.79, radius * 0.79]
                ],
                0, 0, 0, 10, options
            );

            ctx.band(
                fore,
                cuffColor || shade(color, -0.12),
                0, -0.211, 0,
                radius * 0.76,
                radius * 0.75,
                0.043,
                10
            );
        };

        return ctx;
    }

    AV2.createContext = createContext;

    /* ====================================================================
       05. BASE BODY
       ==================================================================== */

    function buildSkinBody(P, ch, ctx) {
        const skin = ctx.skin;

        // 실제 의상보다 작은 기본 몸통.
        // 의상이 없는 구역에서만 자연스러운 피부가 드러납니다.

        ctx.loft(
            P.chest,
            skin,
            [
                [-0.066, 0.205, 0.125],
                [0.015, ctx.female ? 0.215 : 0.240, 0.145],
                [0.200, ctx.female ? 0.205 : 0.245, 0.139],
                [0.390, ctx.female ? 0.285 : 0.315, 0.158],
                [0.495, ctx.female ? 0.287 : 0.320, 0.151],
                [0.585, 0.178, 0.126],
                [0.650, 0.106, 0.095]
            ],
            0, 0, 0, 12
        );

        // 목과 턱 사이 연결.

        ctx.loft(
            P.chest,
            skin,
            [
                [0.545, 0.118, 0.109],
                [0.600, 0.119, 0.112],
                [0.680, 0.105, 0.103],
                [0.745, 0.094, 0.090]
            ],
            0, 0, 0, 10
        );

        // 골반의 작은 피부 코어.
        // 바지 또는 치마가 몸통과 다리 사이를 덮습니다.

        ctx.ell(
            P.body, skin,
            0, 0.555, 0,
            0.218, 0.109, 0.124,
            10, 6
        );

        ["L", "R"].forEach(side => {
            const arm = P["arm" + side];
            const fore = P["fore" + side];
            const hand = P["hand" + side];

            const leg = P["leg" + side];
            const shin = P["shin" + side];

            const s = side === "L" ? -1 : 1;

            // 둥근 어깨 및 상완.

            ctx.loft(
                arm, skin,
                [
                    [-0.280, 0.072, 0.071],
                    [-0.223, 0.088, 0.082],
                    [-0.100, 0.098, 0.092],
                    [0.018, 0.091, 0.089],
                    [0.066, 0.038, 0.038]
                ],
                0, 0, 0, 10
            );

            // 팔꿈치와 전완.

            ctx.loft(
                fore, skin,
                [
                    [-0.252, 0.061, 0.058],
                    [-0.195, 0.069, 0.065],
                    [-0.075, 0.085, 0.079],
                    [0.020, 0.076, 0.071]
                ],
                0, 0, 0, 10
            );

            // 주먹형 손바닥.

            ctx.ell(
                hand, skin,
                0, -0.072, 0.006,
                0.081, 0.101, 0.067,
                10, 7
            );

            // 엄지손가락.
            // 손의 안쪽으로 살짝 붙인 형태.

            const thumb = ctx.ell(
                hand, shade(skin, -0.025),
                -s * 0.055,
                -0.051,
                0.035,
                0.037,
                0.056,
                0.035,
                8, 5
            );

            thumb.rotation.z = s * 0.33;

            // 허벅지.

            ctx.loft(
                leg, skin,
                [
                    [-0.282, 0.088, 0.084],
                    [-0.220, 0.100, 0.093],
                    [-0.105, 0.114, 0.104],
                    [0.025, 0.115, 0.105]
                ],
                0, 0, 0, 10
            );

            // 정강이.

            ctx.loft(
                shin, skin,
                [
                    [-0.246, 0.062, 0.063],
                    [-0.180, 0.073, 0.075],
                    [-0.085, 0.093, 0.087],
                    [0.018, 0.087, 0.084]
                ],
                0, 0, 0, 10
            );
        });
    }

    function buildHead(P, ch, ctx) {
        /*
         * hooks.face가 반지름 0.55인 구의 전면에
         * 얼굴을 붙일 수 있도록 정확한 구체 유지.
         */

        const headMesh = ctx.ell(
            P.head,
            ctx.skin,
            0, 0, 0,
            0.55, 0.55, 0.55,
            24, 16,
            {
                phong: true,
                shine: 13,
                specular: "#2C2623"
            }
        );

        headMesh.name = "av2_head_skin";

        [-1, 1].forEach(s => {
            const ear = ctx.ell(
                P.head,
                ctx.skin,
                s * 0.517,
                -0.052,
                0.015,
                0.104,
                0.139,
                0.087,
                10, 7
            );

            ear.rotation.z = -s * 0.12;

            // 귀 안쪽의 연한 살구색 면.

            const inner = ctx.ell(
                P.head,
                ctx.mix(ctx.skin, "#CA8D78", 0.36),
                s * 0.562,
                -0.052,
                0.076,
                0.045,
                0.080,
                0.020,
                8, 5
            );

            inner.rotation.z = -s * 0.12;
        });
    }

    function buildCigarette(P, ctx) {
        const cig = P.cig;

        // 필터.

        const filter = ctx.cyl(
            cig,
            "#BE955D",
            0, 0, 0.006,
            0.012, 0.012, 0.035,
            8
        );

        filter.rotation.x = PI / 2;

        // 흰 종이.

        const paper = ctx.cyl(
            cig,
            "#F4F0E4",
            0, 0, 0.052,
            0.012, 0.012, 0.066,
            8
        );

        paper.rotation.x = PI / 2;

        // 재.

        const ash = ctx.cyl(
            cig,
            "#68615E",
            0, 0, 0.088,
            0.0125, 0.0125, 0.010,
            8
        );

        ash.rotation.x = PI / 2;

        // 불씨.

        const ember = ctx.cyl(
            cig,
            "#F05924",
            0, 0, 0.096,
            0.0105, 0.0105, 0.006,
            8,
            {
                emissive: "#E64516",
                emissiveIntensity: 0.65
            }
        );

        ember.rotation.x = PI / 2;

        cig.visible = false;
    }

    /* ====================================================================
       06. BASIC T-SHIRT
       ==================================================================== */

    AV2.OUTFIT.out_tee = function (P, ch, ctx) {
        const color = hex(ch.shirt);
        const dark = shade(color, -0.15);

        const chest = ctx.wear("outfit", "chest");

        const jersey = ctx.tex(
            "jersey:" + color,
            (g, w, h) => {
                g.fillStyle = color;
                g.fillRect(0, 0, w, h);

                fabricGrain(g, w, h, 0.045);

                // 옆 봉제선.

                [w * 0.25, w * 0.75].forEach(x => {
                    g.fillStyle = shade(color, -0.10);
                    g.fillRect(x - 0.5, 0, 1, h);
                });

                // 허리 쪽의 약한 옷감 주름.

                g.strokeStyle = "rgba(0,0,0,0.07)";
                g.lineWidth = 1;

                g.beginPath();
                g.moveTo(w * 0.31, h * 0.80);
                g.quadraticCurveTo(
                    w * 0.40, h * 0.88,
                    w * 0.49, h * 0.86
                );
                g.stroke();

                g.beginPath();
                g.moveTo(w * 0.69, h * 0.76);
                g.quadraticCurveTo(
                    w * 0.61, h * 0.82,
                    w * 0.55, h * 0.81
                );
                g.stroke();

                g.fillStyle = "rgba(0,0,0,0.10)";
                g.fillRect(0, h * 0.94, w, 2);
            },
            128, 128
        );

        ctx.torso(
            chest,
            "#FFFFFF",
            {
                bottom: -0.065,
                top: 0.615,
                expand: 0.014,
                material: {
                    map: jersey
                }
            }
        );

        // 둥근 크루넥.

        const collar = ctx.torus(
            chest,
            dark,
            0, 0.606, 0,
            0.137,
            0.014,
            5, 18
        );

        collar.rotation.x = -PI / 2;
        collar.scale.y = 0.91;

        // 옷 밑단.

        ctx.band(
            chest,
            color,
            0, -0.031, 0,
            ctx.dimensions.waistWidth + 0.028,
            0.181,
            0.040,
            14
        );

        ["L", "R"].forEach(side => {
            ctx.sleeve(
                ctx.wear("outfit", "arm" + side),
                ctx.wear("outfit", "fore" + side),
                color,
                "short",
                ctx.female ? 0.125 : 0.136,
                dark
            );
        });
    };

    /* ====================================================================
       07. LOWER BODY — FABRIC TEXTURES
       ==================================================================== */

    function trouserTexture(ctx, type, color, side) {
        const key = [
            "trousers",
            type,
            color,
            side
        ].join(":");

        return ctx.tex(key, (g, w, h) => {
            g.fillStyle = color;
            g.fillRect(0, 0, w, h);

            if (type !== "gold") {
                fabricGrain(
                    g, w, h,
                    type === "jeans" ? 0.115 : 0.045
                );
            }

            // Loft UV:
            // u = 0 / 1 : 뒤
            // u = 0.5   : 앞
            // u = 0.25  : 왼쪽
            // u = 0.75  : 오른쪽

            const outer = side === "L" ? 0.25 : 0.75;
            const inner = side === "L" ? 0.75 : 0.25;

            if (type === "jeans") {
                const gradient = g.createLinearGradient(0, 0, w, 0);

                gradient.addColorStop(0, "rgba(0,0,0,0.10)");
                gradient.addColorStop(0.35, "rgba(255,255,255,0.01)");
                gradient.addColorStop(0.50, "rgba(255,255,255,0.17)");
                gradient.addColorStop(0.65, "rgba(255,255,255,0.01)");
                gradient.addColorStop(1, "rgba(0,0,0,0.10)");

                g.fillStyle = gradient;
                g.fillRect(0, 0, w, h);

                g.strokeStyle = "#C8A075";
                g.lineWidth = 1.3;
                g.setLineDash([3, 3]);

                [outer - 0.012, outer + 0.012, inner].forEach(u => {
                    g.beginPath();
                    g.moveTo(u * w, 0);
                    g.lineTo(u * w, h);
                    g.stroke();
                });

                g.setLineDash([]);

                g.strokeStyle = "rgba(210,225,240,0.17)";
                g.lineWidth = 1.4;

                for (let i = 0; i < 3; i++) {
                    const y = h * (0.18 + i * 0.09);

                    g.beginPath();
                    g.moveTo(w * 0.42, y);
                    g.quadraticCurveTo(
                        w * 0.51, y + 3,
                        w * 0.60, y + 1
                    );
                    g.stroke();
                }
            }

            if (type === "slacks") {
                const crease = g.createLinearGradient(
                    w * 0.46, 0,
                    w * 0.54, 0
                );

                crease.addColorStop(0, "rgba(0,0,0,0)");
                crease.addColorStop(0.43, "rgba(0,0,0,0.23)");
                crease.addColorStop(0.56, "rgba(255,255,255,0.13)");
                crease.addColorStop(1, "rgba(0,0,0,0)");

                g.fillStyle = crease;
                g.fillRect(w * 0.46, 0, w * 0.08, h);
            }

            if (type === "track") {
                g.fillStyle = "#ECEEF2";

                for (let i = -1; i <= 1; i++) {
                    g.fillRect(
                        w * outer + i * w * 0.036 - 1.25,
                        0,
                        2.5,
                        h
                    );
                }
            }

            if (type === "cargo" || type === "basic" ||
                type === "shorts") {
                g.fillStyle = shade(color, -0.13);
                g.fillRect(w * outer, 0, 1.1, h);

                g.fillStyle = shade(color, 0.08);
                g.fillRect(w * outer + 1.8, 0, 1, h);
            }

            if (type === "gold") {
                const gradient = g.createLinearGradient(0, 0, w, 0);

                gradient.addColorStop(0, "#B87D27");
                gradient.addColorStop(0.25, "#E9BD57");
                gradient.addColorStop(0.5, "#FFE7A0");
                gradient.addColorStop(0.75, "#D4A344");
                gradient.addColorStop(1, "#B87D27");

                g.fillStyle = gradient;
                g.fillRect(0, 0, w, h);
            }
        }, 128, 128);
    }

    /* ====================================================================
       08. LOWER BODY — COMMON TROUSERS
       ==================================================================== */

    function makeTrousers(P, ch, ctx, config) {
        const {
            type = "basic",
            color = ctx.pants,
            shorts = false,
            wide = false,
            tapered = false,
            gold = false,
            belt = false,
            cuff = false
        } = config;

        const dark = shade(color, -0.18);
        const light = shade(color, 0.14);

        const hip = ctx.wear("bottom", "body");

        const sockVisible =
            ctx.activeSocks != null &&
            ctx.activeSocks !== "sk_none";

        const hemY = sockVisible
            ? -0.136
            : -0.200;

        const upperRadius = wide ? 0.146 : 0.137;
        const thighRadius = wide ? 0.141 : 0.132;
        const kneeRadius = wide ? 0.121 : 0.111;

        const hipMaterial = gold
            ? { shine: 100, specular: "#FFF2A2" }
            : {};

        // 골반 연결부.

        ctx.loft(
            hip,
            color,
            [
                [0.480, 0.242, 0.145],
                [0.512, 0.290, 0.165],
                [0.570, 0.302, 0.174],
                [0.632, 0.278, 0.165]
            ],
            0, 0, 0, 14,
            hipMaterial
        );

        // 바지 허리단.

        ctx.band(
            hip,
            dark,
            0, 0.612, 0,
            0.281, 0.169,
            0.036,
            14,
            hipMaterial
        );

        if (belt) {
            ctx.band(
                hip,
                type === "jeans" ? "#493A2D" : "#27292C",
                0, 0.611, 0,
                0.284, 0.174,
                0.026,
                14
            );

            ctx.roundBox(
                hip,
                type === "jeans" ? "#B9A17B" : "#8D9298",
                0, 0.611, 0.179,
                0.080, 0.042, 0.020,
                0.006,
                { shine: 60 }
            );

            ctx.box(
                hip,
                "#343031",
                0, 0.611, 0.191,
                0.047, 0.019, 0.005
            );
        } else {
            ctx.button(
                hip,
                gold ? "#FFDF7D" : light,
                0, 0.604, 0.175,
                0.017, 0.010, gold
            );
        }

        // 지퍼 플라이 라인.

        ctx.panel(
            hip, dark,
            0.012, 0.548, 0.176,
            0.009, 0.077,
            0
        );

        ["L", "R"].forEach(side => {
            const s = side === "L" ? -1 : 1;

            const leg = ctx.wear("bottom", "leg" + side);
            const shin = ctx.wear("bottom", "shin" + side);

            const map = trouserTexture(
                ctx, type, color, side
            );

            const mat = {
                map,
                ...(gold
                    ? {
                        shine: 110,
                        specular: "#FFF2B3"
                    }
                    : {})
            };

            if (shorts) {
                ctx.loft(
                    leg,
                    "#FFFFFF",
                    [
                        [-0.170, thighRadius, thighRadius * 0.91],
                        [-0.143, upperRadius, upperRadius * 0.91],
                        [-0.065, upperRadius, upperRadius * 0.92],
                        [0.032, upperRadius * 0.95, upperRadius * 0.92]
                    ],
                    0, 0, 0, 12, mat
                );

                ctx.band(
                    leg,
                    shade(color, 0.10),
                    0, -0.154, 0,
                    thighRadius * 1.025,
                    thighRadius * 0.94,
                    0.034,
                    12
                );
            } else {
                // 허벅지.

                ctx.loft(
                    leg,
                    "#FFFFFF",
                    [
                        [-0.284, kneeRadius, kneeRadius * 0.94],
                        [-0.210, thighRadius * 0.92, thighRadius * 0.88],
                        [-0.090, thighRadius, thighRadius * 0.94],
                        [0.032, upperRadius, upperRadius * 0.95]
                    ],
                    0, 0, 0, 12, mat
                );

                // 정강이.

                const ankleRadius = tapered
                    ? 0.084
                    : wide
                        ? 0.110
                        : 0.097;

                ctx.loft(
                    shin,
                    "#FFFFFF",
                    [
                        [hemY, ankleRadius, ankleRadius * 0.94],
                        [hemY + 0.026, ankleRadius * 1.05, ankleRadius],
                        [-0.066, kneeRadius, kneeRadius * 0.96],
                        [0.016, kneeRadius, kneeRadius * 0.94]
                    ],
                    0, 0, 0, 12, mat
                );

                if (cuff) {
                    ctx.band(
                        shin,
                        shade(color, -0.10),
                        0, hemY + 0.017, 0,
                        ankleRadius * 1.08,
                        ankleRadius * 1.02,
                        0.035,
                        10
                    );
                }
            }

            // 앞주머니 입구.

            if (
                type === "basic" ||
                type === "jeans" ||
                type === "cargo" ||
                type === "slacks" ||
                type === "shorts"
            ) {
                ctx.tube(
                    leg,
                    type === "jeans" ? "#BC946B" : dark,
                    [
                        [s * 0.026, 0.018, 0.129],
                        [s * 0.072, -0.018, 0.107],
                        [s * 0.106, -0.065, 0.078]
                    ],
                    0.004,
                    4, 4
                );
            }

            // 뒷주머니.

            if (type === "jeans" || type === "basic") {
                const pocket = ctx.patch(
                    leg,
                    shade(color, -0.04),
                    [
                        [-0.057, 0.038],
                        [ 0.057, 0.038],
                        [ 0.050,-0.044],
                        [ 0.000,-0.068],
                        [-0.050,-0.044]
                    ],
                    0, -0.062, -0.128,
                    0.005
                );

                pocket.rotation.y = PI;
            }

            if (type === "jeans") {
                ctx.button(
                    leg,
                    "#B38D57",
                    s * 0.078,
                    -0.015,
                    0.106,
                    0.010,
                    0.007,
                    true
                );
            }

            // 입체 카고 주머니.

            if (type === "cargo") {
                const pocket = ctx.group(
                    leg,
                    s * 0.127,
                    -0.142,
                    0.007
                );

                pocket.rotation.y = s * PI / 2;

                ctx.roundBox(
                    pocket,
                    shade(color, 0.035),
                    0, 0, 0,
                    0.139, 0.145, 0.049,
                    0.012
                );

                ctx.panel(
                    pocket,
                    shade(color, -0.12),
                    0, 0.049, 0.028,
                    0.146, 0.051,
                    0.006
                );

                ctx.panel(
                    pocket,
                    shade(color, -0.13),
                    0, -0.015, 0.026,
                    0.009, 0.071
                );

                ctx.button(
                    pocket,
                    "#635E49",
                    0, 0.036, 0.039,
                    0.011, 0.008
                );
            }
        });
    }

    /* ====================================================================
       09. LOWER BODY — 9 ITEMS
       ==================================================================== */

    // 01. 기본 면바지

    AV2.BOTTOM.bt_basic = function (P, ch, ctx) {
        makeTrousers(P, ch, ctx, {
            type: "basic",
            color: hex(ch.pants),
            tapered: true,
            cuff: true
        });
    };

    // 02. 청바지

    AV2.BOTTOM.bt_jeans = function (P, ch, ctx) {
        makeTrousers(P, ch, ctx, {
            type: "jeans",
            color: "#43648D",
            belt: true,
            cuff: true
        });
    };

    // 03. 검정 슬랙스

    AV2.BOTTOM.bt_slacks = function (P, ch, ctx) {
        makeTrousers(P, ch, ctx, {
            type: "slacks",
            color: "#282B33",
            belt: true
        });
    };

    // 04. 반바지

    AV2.BOTTOM.bt_shorts = function (P, ch, ctx) {
        makeTrousers(P, ch, ctx, {
            type: "shorts",
            color: "#C6AB82",
            shorts: true,
            wide: true
        });
    };

    // 05. 카고 바지

    AV2.BOTTOM.bt_cargo = function (P, ch, ctx) {
        makeTrousers(P, ch, ctx, {
            type: "cargo",
            color: "#777D56",
            wide: true,
            cuff: true,
            belt: true
        });
    };

    // 06. 츄리닝 바지

    AV2.BOTTOM.bt_track = function (P, ch, ctx) {
        makeTrousers(P, ch, ctx, {
            type: "track",
            color: "#292F3D",
            tapered: true,
            cuff: true
        });
    };

    // 07. 플리츠 미니스커트

    AV2.BOTTOM.bt_skirt = function (P, ch, ctx) {
        const parent = ctx.wear("bottom", "body");

        const color = "#414B67";

        // 개별 접힘이 살아 있는 12단 플리츠.

        ctx.loft(
            parent,
            color,
            [
                [0.305, 0.372, 0.251],
                [0.326, 0.365, 0.247],
                [0.410, 0.337, 0.221],
                [0.510, 0.291, 0.188],
                [0.592, 0.252, 0.166]
            ],
            0, 0, 0,
            24,
            {
                flatShading: true
            },
            0.067
        );

        // 허리단.

        ctx.band(
            parent,
            "#30394F",
            0, 0.596, 0,
            0.264, 0.176,
            0.055,
            16
        );

        ctx.button(
            parent,
            "#B5A890",
            0.075, 0.598, 0.172,
            0.016, 0.008,
            true
        );

        // 내부 속바지.

        ["L", "R"].forEach(side => {
            ctx.loft(
                ctx.wear("bottom", "leg" + side),
                "#343747",
                [
                    [-0.104, 0.118, 0.107],
                    [-0.077, 0.125, 0.115],
                    [0.033, 0.128, 0.116]
                ],
                0, 0, 0, 10
            );
        });
    };

    // 08. 롱 스커트

    AV2.BOTTOM.bt_long = function (P, ch, ctx) {
        const parent = ctx.wear("bottom", "body");

        const color = "#9F776F";

        const map = ctx.tex(
            "long-skirt-fabric",
            (g, w, h) => {
                g.fillStyle = color;
                g.fillRect(0, 0, w, h);

                fabricGrain(g, w, h, 0.065);

                for (let i = 0; i < 8; i++) {
                    const x = w * i / 8;

                    const gradient = g.createLinearGradient(
                        x, 0,
                        x + w / 8, 0
                    );

                    gradient.addColorStop(0, "rgba(0,0,0,0.17)");
                    gradient.addColorStop(0.5, "rgba(255,255,255,0.09)");
                    gradient.addColorStop(1, "rgba(0,0,0,0.17)");

                    g.fillStyle = gradient;
                    g.fillRect(x, 0, w / 8, h);
                }

                g.fillStyle = "#8A6059";
                g.fillRect(0, h - 5, w, 2);

                g.fillStyle = "rgba(255,255,255,0.12)";
                g.fillRect(0, h - 7, w, 1);
            },
            128, 128
        );

        ctx.loft(
            parent,
            "#FFFFFF",
            [
                [0.118, 0.420, 0.283],
                [0.145, 0.425, 0.287],
                [0.280, 0.370, 0.247],
                [0.425, 0.308, 0.205],
                [0.550, 0.258, 0.175],
                [0.606, 0.248, 0.163]
            ],
            0, 0, 0,
            24,
            { map },
            0.034
        );

        ctx.band(
            parent,
            "#7A544F",
            0, 0.600, 0,
            0.259, 0.177,
            0.044,
            16
        );
    };

    // 09. 황금 바지

    AV2.BOTTOM.bt_gold = function (P, ch, ctx) {
        makeTrousers(P, ch, ctx, {
            type: "gold",
            color: "#D9AB42",
            gold: true,
            tapered: true,
            cuff: true
        });
    };

    /* ====================================================================
       10. SOCKS — TEXTURE GENERATOR
       ==================================================================== */

    function sockPattern(ctx, id) {
        return ctx.tex(
            "sock-pattern:" + id,
            (g, w, h) => {
                const white = "#F4F1EA";

                let base = white;

                if (id === "sk_pink") {
                    base = "#EBA8C2";
                }

                if (id === "sk_xmas") {
                    base = "#B93643";
                }

                if (id === "sk_knee") {
                    base = "#303845";
                }

                g.fillStyle = base;
                g.fillRect(0, 0, w, h);

                // 골지 니트 결.

                for (let x = 0; x < w; x += 4) {
                    g.fillStyle = "rgba(255,255,255,0.11)";
                    g.fillRect(x, 0, 1, h);

                    g.fillStyle = "rgba(0,0,0,0.075)";
                    g.fillRect(x + 2, 0, 1, h);
                }

                if (id === "sk_stripe") {
                    g.fillStyle = "#38557B";
                    g.fillRect(0, h * 0.13, w, h * 0.105);
                    g.fillRect(0, h * 0.30, w, h * 0.065);
                }

                if (id === "sk_knee") {
                    g.fillStyle = "#EFE9DE";
                    g.fillRect(0, h * 0.08, w, h * 0.095);
                    g.fillRect(0, h * 0.21, w, h * 0.045);
                }

                if (id === "sk_pink") {
                    g.fillStyle = "#F8D8E5";
                    g.fillRect(0, 0, w, h * 0.16);

                    g.fillStyle = "#CF82A3";
                    g.fillRect(0, h * 0.18, w, h * 0.04);
                }

                if (id === "sk_rainbow") {
                    const palette = [
                        "#E9696D",
                        "#EDA75F",
                        "#F0D76C",
                        "#81C58A",
                        "#74B6E1",
                        "#9C8BD4"
                    ];

                    palette.forEach((color, i) => {
                        g.fillStyle = color;
                        g.fillRect(
                            0,
                            h * i / palette.length,
                            w,
                            h / palette.length + 1
                        );
                    });

                    for (let x = 0; x < w; x += 5) {
                        g.fillStyle = "rgba(0,0,0,0.06)";
                        g.fillRect(x, 0, 1, h);
                    }
                }

                if (id === "sk_xmas") {
                    g.fillStyle = "#F8F2E6";
                    g.fillRect(0, 0, w, h * 0.12);

                    g.fillStyle = "#315E48";
                    g.fillRect(0, h * 0.13, w, h * 0.07);

                    function snowflake(cx, cy, r) {
                        g.save();

                        g.translate(cx, cy);
                        g.strokeStyle = "#FFF1E4";
                        g.lineWidth = 1.5;

                        for (let k = 0; k < 6; k++) {
                            g.save();
                            g.rotate(k * PI / 3);

                            g.beginPath();
                            g.moveTo(0, 0);
                            g.lineTo(0, -r);

                            g.moveTo(0, -r * 0.62);
                            g.lineTo(-r * 0.25, -r * 0.82);

                            g.moveTo(0, -r * 0.62);
                            g.lineTo(r * 0.25, -r * 0.82);

                            g.stroke();
                            g.restore();
                        }

                        g.restore();
                    }

                    [0.125, 0.375, 0.625, 0.875].forEach(u => {
                        snowflake(w * u, h * 0.43, 8);
                        snowflake(w * u + 6, h * 0.76, 5);
                    });
                }

                fabricGrain(g, w, h, 0.05);
            },
            128, 128
        );
    }

    /* ====================================================================
       11. SOCKS — COMMON MESH
       ==================================================================== */

    function makeSocks(P, ch, ctx, id, knee = false) {
        const map = sockPattern(ctx, id);

        let cuffColor = "#F4F1EA";

        if (id === "sk_stripe") {
            cuffColor = "#E9E6DF";
        }

        if (id === "sk_pink") {
            cuffColor = "#F8D8E5";
        }

        if (id === "sk_rainbow") {
            cuffColor = "#E9696D";
        }

        if (id === "sk_knee") {
            cuffColor = "#303845";
        }

        ["L", "R"].forEach(side => {
            const shin = ctx.wear("socks", "shin" + side);
            const leg = ctx.wear("socks", "leg" + side);

            const top = knee ? 0.019 : -0.063;
            const topRadius = knee ? 0.094 : 0.097;

            ctx.loft(
                shin,
                "#FFFFFF",
                [
                    [-0.247, 0.071, 0.070],
                    [-0.210, 0.080, 0.080],
                    [-0.150, 0.087, 0.086],
                    [top, topRadius, topRadius * 0.96]
                ],
                0, 0, 0, 12,
                { map }
            );

            if (knee) {
                // 니삭스는 허벅지 하단까지 연결.
                // 무릎을 굽힐 때 별도 관절로 함께 회전.

                ctx.loft(
                    leg,
                    "#FFFFFF",
                    [
                        [-0.285, 0.096, 0.092],
                        [-0.239, 0.106, 0.100],
                        [-0.184, 0.115, 0.109]
                    ],
                    0, 0, 0, 12,
                    { map }
                );

                ctx.band(
                    leg,
                    cuffColor,
                    0, -0.192, 0,
                    0.119, 0.111,
                    0.026,
                    12
                );
            } else {
                ctx.band(
                    shin,
                    cuffColor,
                    0, top - 0.009, 0,
                    topRadius * 1.045,
                    topRadius * 1.015,
                    0.022,
                    12
                );
            }
        });
    }

    /* ====================================================================
       12. SOCKS — 7 ITEMS
       ==================================================================== */

    // 01. 없음

    AV2.SOCKS.sk_none = function () {};

    // 02. 흰 양말

    AV2.SOCKS.sk_white = function (P, ch, ctx) {
        makeSocks(P, ch, ctx, "sk_white");
    };

    // 03. 줄무늬 양말

    AV2.SOCKS.sk_stripe = function (P, ch, ctx) {
        makeSocks(P, ch, ctx, "sk_stripe");
    };

    // 04. 니삭스

    AV2.SOCKS.sk_knee = function (P, ch, ctx) {
        makeSocks(P, ch, ctx, "sk_knee", true);
    };

    // 05. 핑크 양말

    AV2.SOCKS.sk_pink = function (P, ch, ctx) {
        makeSocks(P, ch, ctx, "sk_pink");
    };

    // 06. 무지개 양말

    AV2.SOCKS.sk_rainbow = function (P, ch, ctx) {
        makeSocks(P, ch, ctx, "sk_rainbow");
    };

    // 07. 크리스마스 양말

    AV2.SOCKS.sk_xmas = function (P, ch, ctx) {
        makeSocks(P, ch, ctx, "sk_xmas");
    };

    /* ====================================================================
       13. SHOES — COMMON SHAPES
       ==================================================================== */

    /*
     * 발목 피벗:
     * 세계 기본 좌표 y = 0.04
     *
     * 신발 밑면:
     * foot 로컬 좌표 y = -0.04
     *
     * 캐릭터가 기본 직립 상태일 때 발바닥이 y = 0.
     */

    function eachFoot(P, ctx, fn) {
        ["L", "R"].forEach(side => {
            const foot = ctx.wear("shoes", "foot" + side);
            const shin = ctx.wear("shoes", "shin" + side);

            const s = side === "L" ? -1 : 1;

            fn(foot, shin, s, side);
        });
    }

    function shoeSole(
        ctx, foot,
        color,
        width = 0.119,
        length = 0.177,
        height = 0.042,
        z = 0.052
    ) {
        const top = -0.04 + height;

        return ctx.loft(
            foot,
            color,
            [
                [-0.040, width * 0.88, length * 0.88, z],
                [-0.032, width, length, z],
                [top - 0.006, width, length, z],
                [top, width * 0.94, length * 0.95, z]
            ],
            0, 0, 0, 12
        );
    }

    function shoeUpper(
        ctx, foot, color,
        options = {}
    ) {
        const w = options.width || 0.110;
        const z = options.z || 0.047;
        const height = options.height || 0.105;

        return ctx.loft(
            foot,
            color,
            [
                [-0.013, w * 0.99, 0.164, z],
                [0.010, w, 0.171, z + 0.005],
                [height * 0.40, w * 0.96, 0.157, z + 0.002],
                [height * 0.73, w * 0.84, 0.119, z - 0.024],
                [height, w * 0.66, 0.077, z - 0.053]
            ],
            0, 0, 0, 12,
            options.material || {}
        );
    }

    function bareFoot(ctx, foot, options = {}) {
        const yOffset = options.y || 0;

        return ctx.loft(
            foot,
            options.color || ctx.skin,
            [
                [-0.018, 0.083, 0.137, 0.055],
                [-0.004, 0.099, 0.153, 0.056],
                [0.028, 0.100, 0.147, 0.050],
                [0.064, 0.076, 0.112, 0.020],
                [0.100, 0.067, 0.066, -0.004]
            ],
            0, yOffset, 0, 12
        );
    }

    function sockedFoot(ctx, foot) {
        const id = ctx.activeSocks;

        if (!id || id === "sk_none") {
            return bareFoot(ctx, foot);
        }

        return ctx.loft(
            foot,
            "#FFFFFF",
            [
                [-0.020, 0.086, 0.140, 0.055],
                [-0.004, 0.103, 0.156, 0.056],
                [0.031, 0.103, 0.150, 0.050],
                [0.068, 0.080, 0.114, 0.018],
                [0.103, 0.072, 0.071, -0.004]
            ],
            0, 0, 0, 12,
            { map: sockPattern(ctx, id) }
        );
    }

    function shoeLaces(
        ctx, foot,
        color,
        count = 3,
        startY = 0.099,
        startZ = 0.029
    ) {
        for (let i = 0; i < count; i++) {
            const z = startZ + i * 0.031;
            const y = startY - i * 0.012;
            const width = 0.096 + i * 0.008;

            const lace = ctx.box(
                foot,
                color,
                0, y, z,
                width, 0.010, 0.013
            );

            lace.rotation.x = 0.30;
            lace.rotation.y = i % 2 === 0 ? 0.12 : -0.12;
        }
    }

    /* ====================================================================
       14. SHOES — 9 ITEMS
       ==================================================================== */

    // --------------------------------------------------------------------
    // 01. 기본 구두
    // 둥근 앞코 + 뒤축 + 발등 절개선
    // --------------------------------------------------------------------

    AV2.SHOES.shoe_basic = function (P, ch, ctx) {
        eachFoot(P, ctx, (foot, shin) => {
            shoeSole(
                ctx, foot,
                "#242429",
                0.111, 0.163, 0.029
            );

            shoeUpper(
                ctx, foot,
                "#36363C",
                {
                    width: 0.105,
                    height: 0.086,
                    material: {
                        shine: 43,
                        specular: "#777777"
                    }
                }
            );

            // 발등 장식 패널.

            ctx.ell(
                foot,
                "#45454B",
                0, 0.052, 0.072,
                0.089, 0.029, 0.095,
                10, 5,
                { shine: 36 }
            );

            // 발등 절개선.

            ctx.tube(
                foot,
                "#25262B",
                [
                    [-0.076, 0.048, 0.064],
                    [-0.045, 0.070, 0.077],
                    [0, 0.080, 0.083],
                    [0.045, 0.070, 0.077],
                    [0.076, 0.048, 0.064]
                ],
                0.0045, 6, 4
            );

            // 굽.

            ctx.box(
                foot,
                "#26262A",
                0, -0.027, -0.048,
                0.153, 0.026, 0.100
            );
        });
    };

    // --------------------------------------------------------------------
    // 02. 흰 운동화
    // 고무 밑창 + 토캡 + 신발끈 + 옆면 배색
    // --------------------------------------------------------------------

    AV2.SHOES.shoe_sneaker = function (P, ch, ctx) {
        eachFoot(P, ctx, (foot, shin, s) => {
            shoeSole(
                ctx, foot,
                "#DEDCD6",
                0.121, 0.183, 0.048
            );

            shoeUpper(
                ctx, foot,
                "#F2F1ED",
                {
                    width: 0.113,
                    height: 0.102
                }
            );

            // 둥근 앞코 보호 패널.

            ctx.ell(
                foot,
                "#E3E5E6",
                0, 0.032, 0.159,
                0.102, 0.040, 0.059,
                10, 5
            );

            // 신발 혀.

            const tongue = ctx.roundBox(
                foot,
                "#D5D9DE",
                0, 0.091, 0.008,
                0.096, 0.073, 0.037,
                0.008
            );

            tongue.rotation.x = 0.48;

            shoeLaces(
                ctx, foot,
                "#FFFFFF",
                3, 0.104, 0.031
            );

            // 바깥쪽의 사선 장식.

            const stripe = ctx.group(
                foot,
                s * 0.107,
                0.031,
                0.052
            );

            stripe.rotation.y = s * PI / 2;

            ctx.patch(
                stripe,
                "#A7B6C8",
                [
                    [-0.058, -0.018],
                    [-0.035, 0.017],
                    [0.048, 0.026],
                    [0.021, -0.006]
                ],
                0, 0, 0,
                0.003
            );

            // 뒤축 포인트.

            ctx.roundBox(
                foot,
                "#AEB7C3",
                0, 0.036, -0.105,
                0.112, 0.058, 0.027,
                0.006
            );
        });
    };

    // --------------------------------------------------------------------
    // 03. 삼선 슬리퍼
    // 발가락이 보이는 구조 + 입체 발등 스트랩
    // --------------------------------------------------------------------

    AV2.SHOES.shoe_slipper = function (P, ch, ctx) {
        eachFoot(P, ctx, (foot) => {
            const hasSock =
                ctx.activeSocks &&
                ctx.activeSocks !== "sk_none";

            shoeSole(
                ctx, foot,
                "#252A32",
                0.117, 0.182, 0.025
            );

            sockedFoot(ctx, foot);

            // 발등을 따라 휘어지는 열린 곡면.

            const strapKey = "slipper-curved-strap";

            const strapGeometry = geo(strapKey, () => {
                const vertices = [];
                const indices = [];
                const uvs = [];

                const segments = 10;

                for (let j = 0; j <= 1; j++) {
                    const z = j === 0 ? 0.010 : 0.111;

                    for (let i = 0; i <= segments; i++) {
                        const a = PI * i / segments;

                        const x = Math.cos(a) * 0.109;
                        const y = Math.sin(a) * 0.085 + 0.002;

                        vertices.push(x, y, z);
                        uvs.push(i / segments, j);
                    }
                }

                for (let i = 0; i < segments; i++) {
                    const a = i;
                    const b = i + 1;
                    const c = i + segments + 1;
                    const d = c + 1;

                    indices.push(a, b, d, a, d, c);
                }

                const geometry = new T.BufferGeometry();

                geometry.setAttribute(
                    "position",
                    new T.Float32BufferAttribute(vertices, 3)
                );

                geometry.setAttribute(
                    "uv",
                    new T.Float32BufferAttribute(uvs, 2)
                );

                geometry.setIndex(indices);
                geometry.computeVertexNormals();

                return geometry;
            });

            const map = ctx.tex(
                "slipper-three-stripe",
                (g, w, h) => {
                    g.fillStyle = "#262A31";
                    g.fillRect(0, 0, w, h);

                    g.fillStyle = "#F6F3EB";

                    [0.16, 0.43, 0.70].forEach(v => {
                        g.fillRect(
                            0,
                            h * v,
                            w,
                            h * 0.125
                        );
                    });
                },
                64, 64
            );

            ctx.mesh(
                foot,
                strapGeometry,
                "#FFFFFF",
                0, 0, 0,
                {
                    map,
                    side: T.DoubleSide
                }
            );

            // 스트랩 앞뒤 테두리.

            [0.010, 0.111].forEach(z => {
                const points = [];

                for (let i = 0; i <= 6; i++) {
                    const a = PI * i / 6;

                    points.push([
                        Math.cos(a) * 0.109,
                        Math.sin(a) * 0.085 + 0.002,
                        z
                    ]);
                }

                ctx.tube(
                    foot,
                    "#1C2027",
                    points,
                    0.006, 8, 4
                );
            });

            if (!hasSock) {
                // 발가락을 저비용으로 분리하여 표현.

                const toes = [
                    [-0.059, 0.021, 0.181, 0.026],
                    [-0.019, 0.023, 0.197, 0.027],
                    [0.020, 0.022, 0.196, 0.023],
                    [0.051, 0.019, 0.182, 0.020]
                ];

                toes.forEach(p => {
                    ctx.ell(
                        foot,
                        ctx.skin,
                        p[0], p[1], p[2],
                        p[3], 0.022, 0.025,
                        7, 4
                    );
                });
            }
        });
    };

    // --------------------------------------------------------------------
    // 04. 워커 부츠
    // 두꺼운 굽 + 가죽 발목부 + 끈 + 뒤축 고리
    // --------------------------------------------------------------------

    AV2.SHOES.shoe_boot = function (P, ch, ctx) {
        eachFoot(P, ctx, (foot, shin) => {
            shoeSole(
                ctx, foot,
                "#242322",
                0.130, 0.185, 0.059
            );

            shoeUpper(
                ctx, foot,
                "#70513D",
                {
                    width: 0.118,
                    height: 0.122,
                    material: {
                        shine: 25,
                        specular: "#77604C"
                    }
                }
            );

            // 앞코 보호 가죽.

            ctx.ell(
                foot,
                "#5A4030",
                0, 0.045, 0.151,
                0.107, 0.045, 0.066,
                10, 5
            );

            // 부츠 목은 정강이에 붙여 발목 회전과 분리.

            ctx.loft(
                shin,
                "#70513D",
                [
                    [-0.251, 0.091, 0.092],
                    [-0.222, 0.104, 0.108],
                    [-0.140, 0.104, 0.102],
                    [-0.080, 0.110, 0.102],
                    [-0.064, 0.108, 0.102]
                ],
                0, 0, 0, 12,
                { shine: 22 }
            );

            ctx.band(
                shin,
                "#48372B",
                0, -0.079, 0,
                0.115, 0.108,
                0.042,
                12
            );

            shoeLaces(
                ctx, foot,
                "#D2B38B",
                3, 0.122, 0.023
            );

            for (let i = 0; i < 3; i++) {
                const y = -0.194 + i * 0.039;

                ctx.box(
                    shin,
                    "#B99B73",
                    0, y, 0.104,
                    0.101, 0.009, 0.010
                );
            }

            // 뒤축 당김 고리.

            ctx.roundBox(
                shin,
                "#49372A",
                0, -0.059, -0.098,
                0.041, 0.055, 0.015,
                0.004
            );

            // 밑창 홈.

            [-1, 1].forEach(s => {
                for (let i = 0; i < 3; i++) {
                    ctx.box(
                        foot,
                        "#151617",
                        s * 0.113,
                        -0.018,
                        -0.048 + i * 0.087,
                        0.023, 0.028, 0.032
                    );
                }
            });
        });
    };

    // --------------------------------------------------------------------
    // 05. 빨간 구두
    // 유광 가죽 + 메리제인 스타일 스트랩 + 금속 장식
    // --------------------------------------------------------------------

    AV2.SHOES.shoe_red = function (P, ch, ctx) {
        eachFoot(P, ctx, (foot, shin, s) => {
            shoeSole(
                ctx, foot,
                "#47252C",
                0.109, 0.166, 0.031
            );

            shoeUpper(
                ctx, foot,
                "#BD303F",
                {
                    width: 0.103,
                    height: 0.083,
                    material: {
                        shine: 90,
                        specular: "#F0A1A3"
                    }
                }
            );

            ctx.ell(
                foot,
                "#D34651",
                0, 0.037, 0.120,
                0.095, 0.039, 0.083,
                10, 6,
                { shine: 100 }
            );

            // 발등 스트랩.

            ctx.tube(
                foot,
                "#8F2636",
                [
                    [-0.091, 0.036, 0.038],
                    [-0.053, 0.077, 0.038],
                    [0, 0.087, 0.038],
                    [0.053, 0.077, 0.038],
                    [0.091, 0.036, 0.038]
                ],
                0.016,
                7, 5,
                { shine: 55 }
            );

            // 바깥쪽 금장 버클.

            const buckle = ctx.roundBox(
                foot,
                "#DCB45F",
                s * 0.079, 0.062, 0.039,
                0.034, 0.031, 0.026,
                0.004,
                { shine: 95 }
            );

            buckle.rotation.z = s * 0.32;

            ctx.box(
                foot,
                "#942B39",
                s * 0.079, 0.062, 0.053,
                0.015, 0.015, 0.004
            );
        });
    };

    // --------------------------------------------------------------------
    // 06. 핑크 하이힐
    // 경사진 발등 + 앞코 + 분리된 굽
    // 바닥 y = 0 유지
    // --------------------------------------------------------------------

    AV2.SHOES.shoe_heel = function (P, ch, ctx) {
        eachFoot(P, ctx, (foot) => {
            // 앞쪽 밑창.

            ctx.loft(
                foot,
                "#995D78",
                [
                    [-0.040, 0.079, 0.081, 0.120],
                    [-0.032, 0.091, 0.091, 0.120],
                    [-0.014, 0.094, 0.095, 0.116],
                    [-0.005, 0.087, 0.090, 0.112]
                ],
                0, 0, 0, 10
            );

            // 좁고 높은 뒤굽.

            ctx.loft(
                foot,
                "#A96E8A",
                [
                    [-0.040, 0.029, 0.030, -0.077],
                    [-0.020, 0.029, 0.029, -0.075],
                    [0.039, 0.037, 0.041, -0.069],
                    [0.072, 0.059, 0.062, -0.061]
                ],
                0, 0, 0, 8,
                { shine: 50 }
            );

            // 아치 및 인솔.

            const arch = ctx.ell(
                foot,
                "#DA9CB7",
                0, 0.029, 0.027,
                0.075, 0.025, 0.132,
                10, 6,
                { shine: 55 }
            );

            arch.rotation.x = 0.37;

            // 발등.

            let footColor = ctx.skin;
            let footMaterial = {};

            if (
                ctx.activeSocks &&
                ctx.activeSocks !== "sk_none"
            ) {
                footColor = "#FFFFFF";

                footMaterial = {
                    map: sockPattern(ctx, ctx.activeSocks)
                };
            }

            const instep = ctx.ell(
                foot,
                footColor,
                0, 0.070, 0.031,
                0.081, 0.049, 0.136,
                10, 7,
                footMaterial
            );

            instep.rotation.x = 0.36;

            // 앞코.

            ctx.ell(
                foot,
                "#EAA7C3",
                0, 0.017, 0.142,
                0.092, 0.045, 0.075,
                12, 6,
                {
                    shine: 95,
                    specular: "#FFE7F3"
                }
            );

            // 뒤꿈치 컵.

            ctx.ell(
                foot,
                "#EAA7C3",
                0, 0.067, -0.075,
                0.079, 0.058, 0.046,
                10, 6,
                { shine: 75 }
            );

            // 발등의 작은 리본.

            const bowL = ctx.ell(
                foot,
                "#F6C9DC",
                -0.029, 0.061, 0.137,
                0.032, 0.017, 0.014,
                7, 4
            );

            bowL.rotation.z = 0.28;

            const bowR = ctx.ell(
                foot,
                "#F6C9DC",
                0.029, 0.061, 0.137,
                0.032, 0.017, 0.014,
                7, 4
            );

            bowR.rotation.z = -0.28;

            ctx.sphere(
                foot,
                "#C5799E",
                0, 0.061, 0.148,
                0.017, 7, 4
            );
        });
    };

    // --------------------------------------------------------------------
    // 07. 한정판 농구화
    // 레드 / 블랙 / 화이트 배색 + 하이탑
    // --------------------------------------------------------------------

    AV2.SHOES.shoe_jordan = function (P, ch, ctx) {
        eachFoot(P, ctx, (foot, shin, s) => {
            shoeSole(
                ctx, foot,
                "#26272D",
                0.128, 0.183, 0.035
            );

            ctx.band(
                foot,
                "#F5F3ED",
                0, 0.001, 0.054,
                0.126, 0.180,
                0.026,
                12
            );

            shoeUpper(
                ctx, foot,
                "#F1F0EA",
                {
                    width: 0.117,
                    height: 0.113
                }
            );

            // 붉은 앞코.

            ctx.ell(
                foot,
                "#BD3545",
                0, 0.034, 0.158,
                0.111, 0.043, 0.067,
                12, 6
            );

            // 하이탑 발목.

            ctx.loft(
                shin,
                "#22252C",
                [
                    [-0.252, 0.086, 0.087],
                    [-0.214, 0.108, 0.106],
                    [-0.132, 0.110, 0.108],
                    [-0.105, 0.103, 0.102]
                ],
                0, 0, 0, 12
            );

            ctx.band(
                shin,
                "#BD3545",
                0, -0.115, 0,
                0.112, 0.109,
                0.038,
                12
            );

            // 검정 신발 혀.

            const tongue = ctx.roundBox(
                foot,
                "#26282F",
                0, 0.103, 0.006,
                0.109, 0.106, 0.037,
                0.008
            );

            tongue.rotation.x = 0.37;

            shoeLaces(
                ctx, foot,
                "#F2F0E9",
                3, 0.125, 0.027
            );

            // 측면의 독자적인 화살표형 배색 장식.

            const side = ctx.group(
                foot,
                s * 0.109,
                0.038,
                0.045
            );

            side.rotation.y = s * PI / 2;

            ctx.patch(
                side,
                "#252831",
                [
                    [-0.071, -0.024],
                    [-0.041,  0.025],
                    [0.044,  0.038],
                    [0.078,  0.010],
                    [0.002, -0.004],
                    [-0.029,-0.036]
                ],
                0, 0, 0,
                0.004
            );

            // 붉은 뒤축.

            ctx.roundBox(
                foot,
                "#BE3444",
                0, 0.047, -0.110,
                0.137, 0.079, 0.029,
                0.008
            );
        });
    };

    // --------------------------------------------------------------------
    // 08. 황금 신발
    // 금속광 + 입체 앞코 + 금장 버클
    // --------------------------------------------------------------------

    AV2.SHOES.shoe_gold = function (P, ch, ctx) {
        eachFoot(P, ctx, (foot) => {
            shoeSole(
                ctx, foot,
                "#9B6B25",
                0.115, 0.170, 0.036
            );

            shoeUpper(
                ctx, foot,
                "#DDB24F",
                {
                    width: 0.107,
                    height: 0.093,
                    material: {
                        shine: 115,
                        specular: "#FFF2AE"
                    }
                }
            );

            ctx.ell(
                foot,
                "#F2D071",
                0, 0.045, 0.131,
                0.097, 0.042, 0.068,
                12, 6,
                {
                    shine: 125,
                    specular: "#FFF8DB"
                }
            );

            ctx.roundBox(
                foot,
                "#B18128",
                0, 0.070, 0.040,
                0.157, 0.029, 0.050,
                0.006,
                { shine: 90 }
            );

            ctx.roundBox(
                foot,
                "#FFE29A",
                0, 0.088, 0.040,
                0.066, 0.020, 0.056,
                0.005,
                {
                    shine: 120,
                    specular: "#FFFFFF"
                }
            );

            ctx.box(
                foot,
                "#9F6C23",
                0, 0.100, 0.040,
                0.038, 0.006, 0.027
            );
        });
    };

    // --------------------------------------------------------------------
    // 09. 산타 부츠
    // 검정 가죽 + 붉은 발목 + 흰 털 트림
    // --------------------------------------------------------------------

    AV2.SHOES.shoe_santa = function (P, ch, ctx) {
        eachFoot(P, ctx, (foot, shin) => {
            shoeSole(
                ctx, foot,
                "#202125",
                0.128, 0.177, 0.043
            );

            shoeUpper(
                ctx, foot,
                "#303037",
                {
                    width: 0.116,
                    height: 0.116,
                    material: {
                        shine: 38
                    }
                }
            );

            ctx.loft(
                shin,
                "#B62F3E",
                [
                    [-0.252, 0.094, 0.095],
                    [-0.208, 0.107, 0.104],
                    [-0.125, 0.111, 0.108],
                    [-0.082, 0.110, 0.109]
                ],
                0, 0, 0, 12
            );

            const fur = ctx.tex(
                "santa-boot-fur",
                (g, w, h) => {
                    g.fillStyle = "#F5F1E7";
                    g.fillRect(0, 0, w, h);

                    fabricGrain(g, w, h, 0.10, 92);

                    for (let i = 0; i < 14; i++) {
                        const x = w * i / 14;

                        g.fillStyle = "rgba(194,181,159,0.14)";

                        g.beginPath();
                        g.ellipse(
                            x, h * 0.72,
                            3, 11,
                            0.25, 0, TAU
                        );
                        g.fill();
                    }
                },
                64, 64
            );

            // 둥근 털 트림.

            ctx.loft(
                shin,
                "#FFFFFF",
                [
                    [-0.132, 0.112, 0.109],
                    [-0.119, 0.127, 0.122],
                    [-0.076, 0.129, 0.124],
                    [-0.055, 0.113, 0.111]
                ],
                0, 0, 0, 16,
                { map: fur },
                0.025
            );

            // 발목 벨트.

            ctx.band(
                shin,
                "#29272A",
                0, -0.197, 0,
                0.111, 0.109,
                0.032,
                12
            );

            ctx.roundBox(
                shin,
                "#D4B15D",
                0, -0.197, 0.116,
                0.067, 0.044, 0.018,
                0.005,
                { shine: 85 }
            );

            ctx.box(
                shin,
                "#30272A",
                0, -0.197, 0.127,
                0.038, 0.020, 0.005
            );
        });
    };

    /* ====================================================================
       15. GOLD MODE
       ==================================================================== */

    /*
     * AV2에서 생성하는 재질은 처음부터 골드 캐시를 사용.
     *
     * hooks.face / hooks.extras에서 생성한 별도 재질은
     * 여기서 복제 대신 골드 캐시 재질로 교체합니다.
     *
     * 얼굴의 텍스처 및 투명도 유지.
     * 그림자는 예외.
     */

    function convertGoldMaterial(oldMaterial) {
        if (!oldMaterial) {
            return oldMaterial;
        }

        if (
            oldMaterial.userData &&
            oldMaterial.userData.av2Gold
        ) {
            return oldMaterial;
        }

        const base = oldMaterial.color
            ? oldMaterial.color
            : "#FFFFFF";

        return material(
            base,
            {
                phong: true,
                shine: 85,
                map: goldTexture(oldMaterial.map),
                alphaMap: oldMaterial.alphaMap || null,
                transparent: oldMaterial.transparent,
                opacity: oldMaterial.opacity,
                alphaTest: oldMaterial.alphaTest || 0,
                depthWrite: oldMaterial.depthWrite,
                side: oldMaterial.side,
                flatShading: oldMaterial.flatShading === true,
                polygonOffset: oldMaterial.polygonOffset,
                polygonOffsetFactor:
                    oldMaterial.polygonOffsetFactor || 0,
                polygonOffsetUnits:
                    oldMaterial.polygonOffsetUnits || 0
            },
            true
        );
    }

    function applyGoldMode(P) {
        P.g.traverse(object => {
            if (!object.isMesh || object === P.shadow) {
                return;
            }

            if (Array.isArray(object.material)) {
                object.material = object.material.map(
                    convertGoldMaterial
                );
            } else {
                object.material = convertGoldMaterial(
                    object.material
                );
            }
        });
    }

    /* ====================================================================
       16. AV2 BUILD — REQUIRED ANIMATION CONTRACT
       ==================================================================== */

    AV2.build = function (ch, eq, hooks) {
        ch = Object.assign(
            {},
            DEFAULT_CH,
            ch || {}
        );

        eq = eq || {};
        hooks = hooks || {};

        ch.ht = positive(ch.ht, 1);
        ch.hs = positive(ch.hs, 1);
        ch.g = ch.g === "f" ? "f" : "m";

        const ctx = createContext(ch, eq, hooks);

        // ---------------------------------------------------------------
        // Root / body
        // ---------------------------------------------------------------

        const g = ctx.group(
            null, 0, 0, 0,
            "AV2_character"
        );

        const body = ctx.group(
            g, 0, 0, 0,
            "body"
        );

        body.scale.setScalar(ch.ht);

        // ---------------------------------------------------------------
        // Legs
        // ---------------------------------------------------------------

        const legL = ctx.group(
            body, -0.17, 0.55, 0,
            "legL"
        );

        const legR = ctx.group(
            body, 0.17, 0.55, 0,
            "legR"
        );

        const shinL = ctx.group(
            legL, 0, -0.27, 0,
            "shinL"
        );

        const shinR = ctx.group(
            legR, 0, -0.27, 0,
            "shinR"
        );

        const footL = ctx.group(
            shinL, 0, -0.24, 0,
            "footL"
        );

        const footR = ctx.group(
            shinR, 0, -0.24, 0,
            "footR"
        );

        // ---------------------------------------------------------------
        // Chest
        // ---------------------------------------------------------------

        const chest = ctx.group(
            body, 0, 0.62, 0,
            "chest"
        );

        // ---------------------------------------------------------------
        // Arms
        // ---------------------------------------------------------------

        const armL = ctx.group(
            chest,
            -ctx.shoulder,
            1.15 - 0.62,
            0,
            "armL"
        );

        const armR = ctx.group(
            chest,
            ctx.shoulder,
            1.15 - 0.62,
            0,
            "armR"
        );

        const foreL = ctx.group(
            armL, 0, -0.27, 0,
            "foreL"
        );

        const foreR = ctx.group(
            armR, 0, -0.27, 0,
            "foreR"
        );

        const handL = ctx.group(
            foreL, 0, -0.25, 0,
            "handL"
        );

        const handR = ctx.group(
            foreR, 0, -0.25, 0,
            "handR"
        );

        // ---------------------------------------------------------------
        // Head
        // ---------------------------------------------------------------

        const head = ctx.group(
            chest,
            0,
            1.75 - 0.62,
            0,
            "head"
        );

        head.scale.setScalar(ch.hs);

        // ---------------------------------------------------------------
        // Cigarette / smoke position
        // ---------------------------------------------------------------

        const cig = ctx.group(
            handR,
            0, -0.08, 0.07,
            "cig"
        );

        const tipP = new T.Object3D();

        tipP.name = "tipP";
        tipP.position.set(0, 0, 0.10);

        cig.add(tipP);
        cig.visible = false;

        // ---------------------------------------------------------------
        // Shadow
        // ---------------------------------------------------------------

        const shadowMatKey = "av2-shadow-material";

        let shadowMaterial = CACHE.materials.get(
            shadowMatKey
        );

        if (!shadowMaterial) {
            shadowMaterial = new T.MeshBasicMaterial({
                color: 0x000000,
                transparent: true,
                opacity: 0.15,
                depthWrite: false,
                side: T.DoubleSide
            });

            CACHE.materials.set(
                shadowMatKey,
                shadowMaterial
            );
        }

        const shadow = new T.Mesh(
            circleGeometry(24),
            shadowMaterial
        );

        shadow.name = "shadow";
        shadow.position.set(0, 0.02, 0);

        shadow.rotation.x = -PI / 2;

        shadow.scale.set(
            0.49 * ch.ht,
            0.34 * ch.ht,
            1
        );

        g.add(shadow);

        // ---------------------------------------------------------------
        // Required return object
        // ---------------------------------------------------------------

        const P = {
            g,
            body,
            chest,
            legL,
            legR,
            shinL,
            shinR,
            footL,
            footR,
            armL,
            armR,
            foreL,
            foreR,
            handL,
            handR,
            head,
            cig,
            tipP,
            shadow
        };

        ctx.P = P;

        // ---------------------------------------------------------------
        // Base meshes
        // ---------------------------------------------------------------

        buildSkinBody(P, ch, ctx);
        buildHead(P, ch, ctx);
        buildCigarette(P, ctx);

        // ---------------------------------------------------------------
        // Resolve equipped outfit
        // ---------------------------------------------------------------

        const requestedOutfit = lookup(
            AV2.OUTFIT,
            eq.outfit
        );

        const outfitId = requestedOutfit
            ? eq.outfit
            : "out_tee";

        const outfit = requestedOutfit ||
            AV2.OUTFIT.out_tee;

        const rule = own(AV2.SET_RULES, outfitId)
            ? AV2.SET_RULES[outfitId]
            : {};

        // ---------------------------------------------------------------
        // Resolve equipped bottom / shoes / socks
        // ---------------------------------------------------------------

        function resolveSlot(
            slot,
            requested,
            registry,
            fallback
        ) {
            let id = requested;

            if (own(rule, slot)) {
                id = rule[slot];
            }

            if (id === null && own(rule, slot)) {
                return null;
            }

            return lookup(registry, id)
                ? id
                : fallback;
        }

        ctx.activeBottom = resolveSlot(
            "bottom",
            eq.bottom,
            AV2.BOTTOM,
            "bt_basic"
        );

        ctx.activeShoes = resolveSlot(
            "shoes",
            eq.shoes,
            AV2.SHOES,
            "shoe_basic"
        );

        ctx.activeSocks = resolveSlot(
            "socks",
            eq.socks,
            AV2.SOCKS,
            "sk_none"
        );

        // ---------------------------------------------------------------
        // Lower body clothing
        // ---------------------------------------------------------------

        if (ctx.activeSocks !== null) {
            AV2.SOCKS[ctx.activeSocks](P, ch, ctx);
        }

        if (ctx.activeBottom !== null) {
            AV2.BOTTOM[ctx.activeBottom](P, ch, ctx);
        }

        if (ctx.activeShoes !== null) {
            AV2.SHOES[ctx.activeShoes](P, ch, ctx);
        }

        // ---------------------------------------------------------------
        // Outfit
        // ---------------------------------------------------------------

        outfit(P, ch, ctx);

        // ---------------------------------------------------------------
        // Hair
        //
        // 파트 2에서 AV2.HAIR에 16종이 등록되면
        // 동일 build 함수가 자동으로 사용합니다.
        // ---------------------------------------------------------------

        let hairFunction = lookup(
            AV2.HAIR,
            eq.hair
        );

        if (!hairFunction) {
            if (ch.g === "f") {
                hairFunction =
                    (
                        typeof AV2.HAIR_DEFAULT_F === "function"
                            ? AV2.HAIR_DEFAULT_F
                            : null
                    ) ||
                    lookup(AV2.HAIR, "hair_bob") ||
                    lookup(AV2.HAIR, "hair_basic");
            } else {
                hairFunction = lookup(
                    AV2.HAIR,
                    "hair_basic"
                );
            }
        }

        if (hairFunction) {
            hairFunction(head, ch, ctx);
        }

        // ---------------------------------------------------------------
        // Existing game face hook
        // ---------------------------------------------------------------

        if (typeof hooks.face === "function") {
            hooks.face(
                head,
                ch,
                eq
            );
        }

        // ---------------------------------------------------------------
        // Existing game extras hook
        // ---------------------------------------------------------------

        if (typeof hooks.extras === "function") {
            hooks.extras(
                eq,
                ch,
                chest,
                head,
                g
            );
        }

        // ---------------------------------------------------------------
        // Gold version
        // ---------------------------------------------------------------

        if (hooks.gold === true) {
            applyGoldMode(P);
        }

        // ---------------------------------------------------------------
        // Metadata
        // ---------------------------------------------------------------

        g.userData.av2 = true;

        g.userData.equipment = {
            hair: eq.hair || (
                ch.g === "f"
                    ? "hair_bob"
                    : "hair_basic"
            ),
            outfit: outfitId,
            bottom: ctx.activeBottom,
            shoes: ctx.activeShoes,
            socks: ctx.activeSocks
        };

        /*
         * 컨텍스트는 반환 관절 구조를 변경하지 않고
         * 이후 디버깅 및 확장용으로만 저장합니다.
         */

        g.userData.av2Version = "2.0-part1";

        g.updateMatrixWorld(true);

        return P;
    };

    /* ====================================================================
       17. PERFORMANCE / DIAGNOSTICS
       ==================================================================== */

    /*
     * 사용 예:
     *
     * const P = AV2.build(ch, eq, hooks);
     * console.log(AV2.inspect(P));
     *
     * 캐릭터 평균 목표: 4,000 triangles 이하.
     * 복잡한 의상: 8,000 triangles 이하.
     *
     * hooks에서 추가하는 모델도 검사에 포함됩니다.
     * 보이지 않는 담배 등은 기본 집계에서 제외합니다.
     *
     * 실제 draw call은 재질 그룹 및 렌더러 설정에 따라
     * 이 추정치와 차이가 있을 수 있습니다.
     */

    function isActuallyVisible(object) {
        let current = object;

        while (current) {
            if (!current.visible) {
                return false;
            }

            current = current.parent;
        }

        return true;
    }

    function meshTriangles(mesh) {
        const geometry = mesh.geometry;

        if (!geometry) {
            return 0;
        }

        if (geometry.index) {
            return Math.floor(
                geometry.index.count / 3
            );
        }

        const pos = geometry.attributes &&
            geometry.attributes.position;

        return pos
            ? Math.floor(pos.count / 3)
            : 0;
    }

    AV2.triangles = function (
        character,
        visibleOnly = true
    ) {
        const root = character.g || character;
        let total = 0;

        root.traverse(object => {
            if (!object.isMesh) {
                return;
            }

            if (
                visibleOnly &&
                !isActuallyVisible(object)
            ) {
                return;
            }

            const count = object.isInstancedMesh
                ? object.count
                : 1;

            total += meshTriangles(object) * count;
        });

        return total;
    };

    AV2.inspect = function (
        character,
        visibleOnly = true
    ) {
        const root = character.g || character;

        let triangles = 0;
        let meshes = 0;
        let drawCalls = 0;

        const materials = new Set();
        const geometries = new Set();

        const breakdown = Object.create(null);

        root.traverse(object => {
            if (!object.isMesh) {
                return;
            }

            if (
                visibleOnly &&
                !isActuallyVisible(object)
            ) {
                return;
            }

            const count = object.isInstancedMesh
                ? object.count
                : 1;

            const tri = meshTriangles(object) * count;

            triangles += tri;
            meshes++;

            if (Array.isArray(object.material)) {
                const groups = object.geometry.groups || [];

                drawCalls += groups.length || 1;

                object.material.forEach(mat => {
                    if (mat) {
                        materials.add(mat.uuid);
                    }
                });
            } else {
                drawCalls++;

                if (object.material) {
                    materials.add(object.material.uuid);
                }
            }

            if (object.geometry) {
                geometries.add(object.geometry.uuid);
            }

            let category = "base";
            let node = object;

            while (node && node !== root) {
                if (
                    node.name &&
                    node.name.indexOf("wear_") === 0
                ) {
                    category = node.name.split("_")[1];
                    break;
                }

                if (node.name === "head") {
                    category = "head_and_face";
                    break;
                }

                if (node.name === "cig") {
                    category = "cigarette";
                    break;
                }

                if (node.name === "shadow") {
                    category = "shadow";
                    break;
                }

                node = node.parent;
            }

            breakdown[category] =
                (breakdown[category] || 0) + tri;
        });

        return {
            triangles,
            meshes,
            estimatedDrawCalls: drawCalls,
            uniqueMaterials: materials.size,
            uniqueGeometries: geometries.size,

            budget:
                triangles <= 4000
                    ? "OK — NORMAL"
                    : triangles <= 8000
                        ? "OK — COMPLEX"
                        : "OVER BUDGET",

            estimatedTrianglesFor40Characters:
                triangles * 40,

            breakdown,

            cache: {
                materials: CACHE.materials.size,
                geometries: CACHE.geometries.size,
                textures: CACHE.textures.size
            }
        };
    };

    /*
     * 동일 지오메트리 및 재질은 여러 캐릭터가 공유하므로
     * 캐릭터 한 명을 삭제할 때 dispose()하지 않습니다.
     */

    AV2.remove = function (character) {
        const root = character.g || character;

        if (root.parent) {
            root.parent.remove(root);
        }
    };

    /*
     * 전체 캐릭터 제거 후에만 사용.
     * 현재 화면에 AV2 캐릭터가 남아 있을 때 호출하지 마세요.
     */

    AV2.clearCache = function () {
        CACHE.materials.forEach(mat => {
            if (mat && typeof mat.dispose === "function") {
                mat.dispose();
            }
        });

        CACHE.geometries.forEach(geometry => {
            if (geometry && typeof geometry.dispose === "function") {
                geometry.dispose();
            }
        });

        CACHE.textures.forEach(tex => {
            if (tex && typeof tex.dispose === "function") {
                tex.dispose();
            }
        });

        CACHE.materials.clear();
        CACHE.geometries.clear();
        CACHE.textures.clear();
    };

    AV2.VERSION = "2.0-part1";

    console.info(
        "[AV2] Part 1 loaded.",
        {
            bottoms: Object.keys(AV2.BOTTOM).length,
            shoes: Object.keys(AV2.SHOES).length,
            socks: Object.keys(AV2.SOCKS).length,
            threeRevision: T.REVISION
        }
    );

})();

/* ========================================================================
   PART 1 / 4 — END

   구현 완료:
   - 공통 유틸리티 및 3종 캐시
   - AV2.build 관절 구조
   - 남성 / 여성 기본 체형
   - 머리 구체, 귀, 손, 목
   - 담배, 연기 위치, 그림자
   - 기본 티셔츠
   - 하의 9 / 9
   - 신발 9 / 9
   - 양말 7 / 7
   - 황금 캐릭터 모드
   - 기존 face / extras hooks 연결
   - 성능 검사 유틸리티

   NEXT: PART 2 / 4
   헤어 16종 + 여성 기본 헤어
   단색 / 끝부분 염색 / 브릿지 / 반반 염색
   ======================================================================== */