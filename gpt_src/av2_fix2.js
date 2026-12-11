/* ================================================================
   AV2 — PART FIX2
   4b_fix1 뒤에 그대로 추가. Three.js r128 호환.

   1. 여성 기본 헤어 완전 재제작 + 여성 체형 강조
   2. 눈사람 의상: 실제 눈덩이 2개 + 나뭇가지 팔 장식

   기존 FIX1 경량화, 관절, 캐시, 황금 모드 유지.
   ================================================================ */

(function () {
    "use strict";

    const T = window.THREE;
    const A = window.AV2;
    const U = A.CLOTH;

    const oldBuild = A.build;
    const oldTee = A.OUTFIT.out_tee;
    const oldBasicHair = A.HAIR.hair_basic;

    const PI = Math.PI;
    const TAU = PI * 2;

    if (A.FIX2) return;

    /* ============================================================
       1. 여성 기본 헤어 — 어깨 기장 보브컷

       기존 여성 헤어 함수를 재사용하지 않고 완전히 교체.
       6:4 가르마, 앞머리, 양쪽 옆머리, 둥근 뒷머리.
       ============================================================ */

    function femaleHair(head, ch, ctx) {

        const root = ctx.wear("hair", "head");

        while (root.children.length) {
            root.remove(root.children[0]);
        }

        const base = ctx.hair;
        const dark = ctx.shade(base, -0.09);
        const bright = ctx.shade(base, 0.09);

        const mat = {
            phong: true,
            shine: 18,
            specular: "#41332D"
        };

        root.userData.hairId = "hair_default_female";
        root.userData.maxHairHeight = 0.72;

        // 연속적인 두피 커버.
        // 얼굴 앞은 높게, 뒤통수는 목 가까이까지 덮는다.

        const cap = ctx.geo("fix2:female-scalp", () => {

            const pos = [0, 0.585, 0];
            const idx = [];

            const n = 24;
            const rings = 7;
            const r = 0.585;

            for (let j = 1; j <= rings; j++) {
                for (let i = 0; i < n; i++) {

                    const a = -PI + TAU * i / n;

                    const edge =
                        0.355 * Math.max(0, Math.cos(a)) -
                        0.425 * Math.max(0, -Math.cos(a));

                    const phi =
                        Math.acos(edge / r) * j / rings;

                    pos.push(
                        Math.sin(a) * Math.sin(phi) * r,
                        Math.cos(phi) * r,
                        Math.cos(a) * Math.sin(phi) * r
                    );
                }
            }

            for (let i = 0; i < n; i++) {
                idx.push(0, 1 + i, 1 + (i + 1) % n);
            }

            for (let j = 0; j < rings - 1; j++) {
                for (let i = 0; i < n; i++) {

                    const a = 1 + j * n + i;
                    const b = 1 + j * n + (i + 1) % n;
                    const c = a + n;
                    const d = b + n;

                    idx.push(a, c, b, b, c, d);
                }
            }

            const g = new T.BufferGeometry();

            g.setAttribute(
                "position",
                new T.Float32BufferAttribute(pos, 3)
            );

            g.setIndex(idx);
            g.computeVertexNormals();
            g.computeBoundingSphere();

            return g;
        });

        ctx.mesh(
            root, cap, base,
            0, 0, 0,
            {...mat, side: T.DoubleSide}
        ).name = "fix2_female_scalp";

        // 머리카락 덩어리 생성.
        // 기존 머리 구 반지름 0.55 유지.

        function lock(c, x, y, z, rx, ry, rz, angle = 0) {

            const m = ctx.ell(
                root, c,
                x, y, z,
                rx, ry, rz,
                10, 7,
                mat
            );

            m.rotation.z = angle;
            m.name = "fix2_female_hair_lock";

            return m;
        }

        // 목 뒤까지 내려오는 보브컷 전체 볼륨.

        lock(base,
            0, -0.115, -0.265,
            0.548, 0.595, 0.328
        );

        // 뒷머리 결 및 안쪽으로 말린 끝부분.

        [-1, 1].forEach(s => {

            lock(dark,
                s * 0.260, -0.275, -0.340,
                0.239, 0.405, 0.238,
                s * 0.08
            );

            lock(base,
                s * 0.405, -0.210, -0.180,
                0.180, 0.448, 0.257,
                s * 0.10
            );

            // 어깨까지 내려오는 옆머리.
            // 눈과 입이 위치한 얼굴 중앙은 가리지 않음.

            lock(base,
                s * 0.488, -0.125, 0.065,
                0.137, 0.440, 0.197,
                s * 0.04
            );

            lock(bright,
                s * 0.485, -0.410, 0.095,
                0.132, 0.263, 0.147,
                -s * 0.17
            );
        });

        // 자연스러운 6:4 가르마 앞머리.

        lock(base,
            -0.210, 0.440, 0.325,
            0.273, 0.141, 0.191,
            0.38
        );

        lock(bright,
            -0.105, 0.485, 0.348,
            0.245, 0.128, 0.170,
            0.28
        );

        lock(base,
            0.245, 0.425, 0.323,
            0.245, 0.139, 0.182,
            -0.43
        );

        // 옆으로 흐르는 앞머리 끝.

        lock(
            ch.hair2 && ch.dye === "streak"
                ? ctx.hair2 : bright,
            0.393, 0.315, 0.270,
            0.105, 0.176, 0.136,
            -0.40
        );
    }

    A.HAIR_DEFAULT_F = femaleHair;
    A.HAIR.hair_default_female = femaleHair;

    // 게임이 hair_basic을 강제 전달해도 여성 머리 적용.

    A.HAIR.hair_basic = function (head, ch, ctx) {
        if (ch.g === "f") {
            return femaleHair(head, ch, ctx);
        }

        return oldBasicHair(head, ch, ctx);
    };

    /* ============================================================
       2. 여성 기본 체형

       남성보다 좁은 어깨, 잘록한 허리,
       골반과 자연스럽게 이어지는 상의 실루엣.
       ============================================================ */

    A.OUTFIT.out_tee = function (P, ch, ctx) {

        if (ch.g !== "f") {
            return oldTee(P, ch, ctx);
        }

        const c = ctx.shirt;
        const dark = ctx.shade(c, -0.14);
        const parent = ctx.wear("outfit", "chest");

        U.hideTorsoCore(P);

        // 몸통 자체를 여성 체형 곡면으로 생성.

        const torso = ctx.loft(
            parent, c,
            [
                [-0.085, 0.317, 0.178],
                [-0.035, 0.305, 0.179],
                [ 0.055, 0.248, 0.163],
                [ 0.155, 0.210, 0.151],
                [ 0.235, 0.217, 0.164],
                [ 0.335, 0.267, 0.196],
                [ 0.430, 0.296, 0.201],
                [ 0.515, 0.265, 0.171],
                [ 0.580, 0.192, 0.140],
                [ 0.615, 0.133, 0.116]
            ],
            0, 0, 0,
            16
        );

        torso.name = "fix2_female_fitted_torso";
        torso.userData.fix1KeepGeometry = true;

        // 크루넥.

        const collar = ctx.torus(
            parent, dark,
            0, 0.602, 0,
            0.131, 0.011,
            4, 14
        );

        collar.rotation.x = -PI / 2;
        collar.scale.y = 0.90;

        // 상의 밑단.

        ctx.band(
            parent, dark,
            0, -0.055, 0,
            0.311, 0.181,
            0.024, 12
        );

        // 작은 반소매.

        ["L", "R"].forEach(side => {

            ctx.sleeve(
                ctx.wear("outfit", "arm" + side),
                ctx.wear("outfit", "fore" + side),
                c,
                "short",
                0.114,
                dark
            );
        });

        // 골반 의상만 넓혀서 허리와 대비.
        // 관절 전체를 스케일하지 않으므로 신발 크기는 유지.

        const hip = P.body.getObjectByName(
            "wear_bottom_body"
        );

        if (hip) {
            hip.scale.x = 1.13;
            hip.scale.z = 1.04;
        }
    };

    /* ============================================================
       3. 눈사람 의상 — 완전 재제작

       기존 흰 몸통 및 잠옷형 실루엣 제거.
       큰 눈덩이 1개 + 작은 눈덩이 1개를 실제 구체로 구현.
       ============================================================ */

    A.OUTFIT.out_snowman = function (P, ch, ctx) {

        const parent = ctx.wear("outfit", "chest");

        const snow = "#F5F6F3";
        const red = "#B83749";
        const brown = "#795133";
        const bark = "#A0774E";

        U.hideTorsoCore(P);

        const snowMat = {
            phong: true,
            shine: 9,
            specular: "#CFDFE9"
        };

        // 하단: 크게 돌출된 둥근 눈덩이.
        // 가로 폭과 깊이 모두 충분히 크게 설정.

        const belly = ctx.ell(
            parent, snow,
            0, -0.015, 0.035,
            0.455, 0.365, 0.416,
            18, 12,
            snowMat
        );

        belly.name = "fix2_large_snowball";
        belly.userData.fix1KeepGeometry = true;

        // 상단: 작은 가슴 눈덩이.
        // 하단 눈덩이와 살짝 겹쳐 자연스럽게 연결.

        const upper = ctx.ell(
            parent, snow,
            0, 0.405, 0.005,
            0.325, 0.270, 0.300,
            16, 10,
            snowMat
        );

        upper.name = "fix2_small_snowball";
        upper.userData.fix1KeepGeometry = true;

        // 석탄 단추를 각 구체의 실제 곡면에 배치.

        const coalGeo = ctx.geo(
            "fix2:snowman-coal",
            () => new T.IcosahedronGeometry(1, 0)
        );

        function coal(y, z, size) {

            const m = ctx.mesh(
                parent, coalGeo, "#36363B",
                0, y, z,
                {flatShading: true}
            );

            m.scale.set(size, size, size * 0.75);
            m.rotation.set(0.24, 0.38, 0.12);
        }

        coal(0.445, 0.304, 0.039);
        coal(0.325, 0.294, 0.037);
        coal(0.090, 0.438, 0.045);
        coal(-0.090, 0.444, 0.042);

        // 빨간 목도리.

        ctx.band(
            parent, red,
            0, 0.595, 0,
            0.236, 0.190,
            0.081, 14
        );

        ctx.band(
            parent, "#E1AE68",
            0, 0.615, 0,
            0.239, 0.193,
            0.015, 12
        );

        ctx.ell(
            parent, red,
            0.157, 0.565, 0.211,
            0.080, 0.060, 0.045,
            8, 5
        );

        // 가슴 눈덩이를 따라 내려오는 목도리.

        const scarf = ctx.loft(
            parent, red,
            [
                [0.280, 0.058, 0.017, 0.236, 0.198],
                [0.360, 0.064, 0.020, 0.271, 0.188],
                [0.460, 0.062, 0.020, 0.265, 0.171],
                [0.535, 0.049, 0.018, 0.216, 0.157]
            ],
            0, 0, 0, 8
        );

        scarf.userData.flap = 1;

        // 가느다란 나뭇가지 팔 장식.
        // 팔과 팔꿈치 관절에 부착되어 함께 움직임.

        U.eachArm(ctx, (arm, fore, hand, s) => {

            // 상완의 나뭇가지.

            ctx.link(
                arm, brown,
                [s * 0.015, 0.035, 0],
                [s * 0.045, -0.268, 0.012],
                0.060, 7
            );

            // 전완의 나뭇가지.

            ctx.link(
                fore, brown,
                [s * 0.045, 0.020, 0.012],
                [s * 0.067, -0.240, 0.025],
                0.047, 6
            );

            // 나뭇가지 특유의 갈라진 Y자 형태.

            ctx.link(
                fore, bark,
                [s * 0.063, -0.105, 0.024],
                [s * 0.192, -0.035, 0.055],
                0.026, 5
            );

            ctx.link(
                fore, brown,
                [s * 0.130, -0.070, 0.042],
                [s * 0.205, -0.115, 0.092],
                0.015, 5
            );

            // 나무껍질의 옹이.

            ctx.ell(
                fore, bark,
                s * 0.057, -0.155, 0.057,
                0.023, 0.036, 0.014,
                7, 4
            );

            // 끝부분에는 빨간 벙어리장갑.

            U.glove(ctx, hand, red, s);
        });

        U.hideSkin(P, [
            "armL", "armR",
            "foreL", "foreR",
            "handL", "handR"
        ]);

        // 눈덩이 아래로 짧게 보이는 다리와 겨울 부츠.

        U.setLegs(P, ctx, "#E3E9E9");

        U.setBoots(ctx, "#48505A", {
            sole: "#292E35",
            width: 0.125,
            height: 0.110,
            shaftHeight: 0.075,
            trim: "#E7EBE8"
        });
    };

    A.SET_RULES.out_snowman = {
        bottom: null,
        shoes: null,
        socks: "sk_none"
    };

    /* ============================================================
       4. BUILD 최종 덮어쓰기

       eq.hair 없음 / null / 빈 문자열 / hair_basic
       모두 여성 기본 헤어로 처리.
       ============================================================ */

    A.build = function (ch, eq, hooks) {

        const character = Object.assign({}, ch || {});
        const equipment = Object.assign({}, eq || {});

        if (
            character.g === "f" &&
            (
                !equipment.hair ||
                equipment.hair === "hair_basic"
            )
        ) {
            equipment.hair = "hair_default_female";
        }

        const P = oldBuild(character, equipment, hooks);

        if (character.g === "f") {

            // 여성 어깨 및 골반 피벗 조정.

            P.armL.position.x = -0.375;
            P.armR.position.x = 0.375;

            P.legL.position.x = -0.185;
            P.legR.position.x = 0.185;
        }

        P.g.userData.av2Version = "2.2-FIX2";

        P.g.updateMatrixWorld(true);

        return P;
    };

    A.VERSION = "2.2-FIX2";
    A.FIX2 = true;

    console.info("[AV2] FIX2 loaded.");

})();

/* ================================================================

   확인용 콘솔 명령어

   // 여성 기본값
   AV2.build({g:"f"}, {}, {});

   // hair_basic을 강제로 전달한 경우
   AV2.build({g:"f"}, {hair:"hair_basic"}, {});

   // 눈사람
   AV2.build({g:"m"}, {outfit:"out_snowman"}, {});

   // 전체 성능 검사
   console.table(AV2.testFix1().items);

   참고:
   - 기존 캐릭터 및 썸네일은 다시 생성해야 적용됨.
   - 여성 기본머리는 기존 헤어 함수를 호출하지 않고 새로 생성.
   - 눈사람의 나뭇가지는 팔 관절을 따라 움직임.
   - 눈덩이의 둥근 실루엣은 FIX1 경량화 대상에서 제외.
   - 실제 게임 렌더링 및 4K/6K 삼각형 제한은 재검증 필요.

   END OF FIX2
   ================================================================ */