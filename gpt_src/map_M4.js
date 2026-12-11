// ============================================================
// 월루 컴퍼니 MAP ART V2
// PART M4 — init3D 리디자인 2/3
// Three.js r128
// ============================================================
//
// 적용 방법:
// M3의 마지막 줄 바로 아래에 이어 붙이기.
// 새로운 function init3D()를 선언하지 않음.
//
// 이번 파트:
// 01. 옥상
// 02. 바비큐 및 피크닉
// 03. 선베드 및 파라솔
// 04. 망원경 및 텃밭
// 05. 농구장 및 자판기
// 06. 구내식당
// 07. 헬스장
// 08. 확장 사옥 바닥 및 벽체
// 09. 공용 가구 라이브러리
// 10. 중앙 광장
// 11. 사내 도서관
// 12. 사내 편의점
// 13. 게임룸
// 14. 안마 라운지
//
// 기존 wall / obst 호출의 좌표 및 크기 보존.
// 기존 ring / selRing / wingFloor / eFloor / wFloor /
// sFloor 변수 보존.
//
// 성능 관련:
// 반복 소품은 낮은 세그먼트와 텍스처 위주로 구현.
// 작은 장식에는 그림자를 적용하지 않음.
// 실제 전체 삼각형 수는 M5까지 연결한 후 검증 필요.
//
// ============================================================


  // ==========================================================
  // M4-A. 추가 공용 모델링 도구
  // ==========================================================

  // 로컬 그룹 내부에 다른 소품 모델을 넣는 함수.
  // SHF는 최상위 그룹에서 한 번만 적용됨.

  function lvInsert(
    parent,
    type,
    x = 0,
    y = 0,
    z = 0,
    rotation = 0,
    scale = 1
  ) {
    const model = makeFurn(type);

    model.position.set(x, y, z);
    model.rotation.y = rotation;

    if (typeof scale === 'number') {
      model.scale.setScalar(scale);
    } else {
      model.scale.set(...scale);
    }

    parent.add(model);

    return model;
  }

  // 곡선 파이프 및 전선.

  function lvCurve(
    parent,
    points,
    radius,
    color,
    segments = 12,
    radialSegments = 5,
    options = {}
  ) {
    const path = new THREE.CatmullRomCurve3(
      points.map(p => new THREE.Vector3(...p))
    );

    const m = new THREE.Mesh(
      new THREE.TubeGeometry(
        path,
        segments,
        radius,
        radialSegments,
        false
      ),
      lvMat(color, options)
    );

    m.castShadow = false;
    m.receiveShadow = true;

    parent.add(m);

    return m;
  }

  // 소품용 발광 재질 설정.

  const lvEm = (color, intensity = .4) => ({
    emissive: new THREE.Color(color),
    emissiveIntensity: intensity
  });

  // 로컬 모델에 텍스처 평면 추가.

  function lvLocalPlane(
    parent,
    w, h,
    texture,
    x, y, z,
    rx = 0,
    ry = 0,
    rz = 0,
    options = {},
    lit = false
  ) {
    const Material = lit
      ? THREE.MeshBasicMaterial
      : THREE.MeshLambertMaterial;

    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new Material({
        map: texture,
        ...options
      })
    );

    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);

    m.castShadow = false;
    m.receiveShadow = !lit;

    parent.add(m);

    return m;
  }

  // 작은 접시 위에 음식을 표현하는 공용 모델.
  // 뷔페, 카페, 피크닉에 공통 사용.

  function lvFood(k, x, y, z, type = 0, sc = 1) {
    const s = sc;

    k.C(
      .19 * s, .15 * s, .025 * s,
      '#f0eee6',
      x, y + .013 * s, z,
      12, {}, false
    );

    if (type % 4 === 0) {
      // 샌드위치

      k.R(
        .23 * s, .07 * s, .18 * s,
        '#d6ab75',
        x, y + .060 * s, z,
        .018 * s, {}, false
      );

      k.B(
        .245 * s, .018 * s, .19 * s,
        '#7fa36b',
        x, y + .103 * s, z,
        {}, false
      );

      k.B(
        .21 * s, .020 * s, .18 * s,
        '#d49487',
        x, y + .122 * s, z,
        {}, false
      );

      k.R(
        .23 * s, .065 * s, .18 * s,
        '#e1ba83',
        x, y + .16 * s, z,
        .018 * s, {}, false
      );
    }

    else if (type % 4 === 1) {
      // 샐러드

      for (let i = 0; i < 5; i++) {
        const a = i * TAU / 5;

        k.E(
          .070 * s, .043 * s, .058 * s,
          ['#7aa56a', '#9bbd79', '#588861'][i % 3],
          x + Math.cos(a) * .085 * s,
          y + .063 * s,
          z + Math.sin(a) * .085 * s,
          {}, 6, false
        );
      }

      for (const a of [0, 2.1, 4.2]) {
        k.E(
          .034 * s, .034 * s, .034 * s,
          '#d98b7d',
          x + Math.cos(a) * .06 * s,
          y + .10 * s,
          z + Math.sin(a) * .06 * s,
          {}, 6, false
        );
      }
    }

    else if (type % 4 === 2) {
      // 밥과 반찬

      k.E(
        .10 * s, .075 * s, .11 * s,
        '#fbf4e4',
        x - .045 * s, y + .075 * s, z,
        {}, 8, false
      );

      k.E(
        .065 * s, .045 * s, .08 * s,
        '#c58a61',
        x + .09 * s, y + .055 * s, z,
        {}, 6, false
      );

      k.E(
        .035 * s, .035 * s, .06 * s,
        '#8ab079',
        x + .06 * s, y + .055 * s, z - .09 * s,
        {}, 6, false
      );
    }

    else {
      // 작은 디저트

      k.C(
        .10 * s, .095 * s, .085 * s,
        '#c99b73',
        x, y + .065 * s, z,
        10, {}, false
      );

      k.C(
        .10 * s, .10 * s, .025 * s,
        '#e6b9ba',
        x, y + .12 * s, z,
        10, {}, false
      );

      k.E(
        .035 * s, .038 * s, .035 * s,
        '#d78e9a',
        x, y + .16 * s, z,
        {}, 8, false
      );
    }
  }

  // ==========================================================
  // M4-B. 옥상 바닥 및 난간
  // ==========================================================

  add(
    box(
      40, .4, 30,
      '#a6adb1',
      70, -.2, 0
    )
  );

  // 옥상 기본 바닥: 밝은 석재 타일.

  add(
    A.floor(
      40, 30,
      70, 0,
      'tile',
      '#c5c7c2',
      .009
    )
  );

  // 원본 옥상 난간 충돌 그대로.

  for (const [x0, z0, x1, z1] of [
    [50, -15, 90, -15],
    [50, 15, 90, 15],
    [50, -15, 50, 15],
    [90, -15, 90, 15]
  ]) {
    wall(
      x0, z0,
      x1, z1,
      1.1,
      '#c9ced4'
    );
  }

  // 난간 위 금속 손잡이.
  // 기존 난간 높이 내부에 설치.

  for (const [x, z, len, rotation] of [
    [70, -15, 40, 0],
    [70, 15, 40, 0],
    [50, 0, 30, PI / 2],
    [90, 0, 30, PI / 2]
  ]) {
    lvModel(
      x, z,
      k => {
        k.B(
          len, .055, .19,
          '#aebcc5',
          0, 1.09, 0
        );

        const count = Math.floor(len / 4);

        for (let i = 1; i < count; i++) {
          k.B(
            .15, .94, .30,
            '#bcc5c9',
            -len / 2 + i * len / count,
            .48, 0
          );
        }
      },
      rotation
    );
  }

  // ==========================================================
  // M4-C. 헬리패드
  // 원본 중심 78,0 / 반지름 6
  // ==========================================================

  const hp = new THREE.Mesh(
    new THREE.CircleGeometry(6, 40),
    A.surface('rubber', '#59636c', 12, 12)
  );

  hp.rotation.x = -PI / 2;
  hp.position.set(78, .020, 0);
  hp.castShadow = false;
  hp.receiveShadow = true;

  add(hp);

  const helipadTex = A.canvas(
    'map_helipad',
    512, 512,
    ctx => {
      ctx.clearRect(0, 0, 512, 512);

      ctx.strokeStyle = '#eee2b9';
      ctx.lineWidth = 9;

      ctx.beginPath();
      ctx.arc(256, 256, 234, 0, TAU);
      ctx.stroke();

      ctx.strokeStyle = '#b9c6c7';
      ctx.lineWidth = 3;

      ctx.beginPath();
      ctx.arc(256, 256, 219, 0, TAU);
      ctx.stroke();

      ctx.fillStyle = '#f2e3b6';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font = 'bold 205px sans-serif';
      ctx.fillText('H', 256, 250);

      ctx.font = 'bold 20px sans-serif';
      ctx.fillText('WOLLU ROOFTOP', 256, 399);

      ctx.font = 'bold 14px sans-serif';
      ctx.fillText('HELIPAD 01', 256, 111);

      for (let i = 0; i < 8; i++) {
        const a = i * TAU / 8;

        ctx.save();
        ctx.translate(256, 256);
        ctx.rotate(a);

        ctx.fillStyle = '#eee2b9';
        ctx.fillRect(-3, 205, 6, 14);

        ctx.restore();
      }
    }
  );

  const H = lvPlane(
    12, 12,
    new THREE.MeshLambertMaterial({
      map: helipadTex,
      transparent: true,
      depthWrite: false
    }),
    78, .028, 0,
    -PI / 2
  );

  // 헬리패드 가장자리의 작은 유도등.
  // 실제 광원은 사용하지 않음.

  lvModel(
    78, 0,
    k => {
      for (let i = 0; i < 8; i++) {
        const a = i * TAU / 8;
        const x = Math.cos(a) * 5.75;
        const z = Math.sin(a) * 5.75;

        k.C(
          .085, .095, .045,
          '#626e76',
          x, .026, z,
          8, {}, false
        );

        k.E(
          .060, .025, .060,
          '#a8d9bf',
          x, .062, z,
          lvEm('#73c9a3', .6),
          8, false
        );
      }
    }
  );

  // ==========================================================
  // M4-D. 옥상 계단실
  // ==========================================================

  lvModel(
    55, 11,
    k => {
      const { B, R, W } = k;

      R(
        3, 2.6, 3,
        '#d0d4d3',
        0, 1.3, 0,
        .055,
        {
          map: A.pattern('stone', 2, 2)
        }
      );

      R(
        3.16, .12, 3.16,
        '#8999a5',
        0, 2.58, 0,
        .025
      );

      B(
        3.05, .12, 3.05,
        '#a8b2b7',
        0, .06, 0
      );

      // 계단실 문: 정면 -Z.

      R(
        1.35, 2.14, .075,
        '#879b9d',
        0, 1.09, -1.51,
        .025
      );

      R(
        1.18, 1.98, .045,
        '#638b7e',
        0, 1.09, -1.563,
        .018
      );

      R(
        .95, .07, .055,
        '#b9c5c5',
        0, 1.08, -1.60,
        .016
      );

      R(
        .38, .43, .025,
        '#536f78',
        0, 1.74, -1.60,
        .018
      );

      B(
        .30, .35, .009,
        A.glass('#c7e2eb', .32),
        0, 1.74, -1.619,
        {}, false
      );

      // 문 상단 조명.

      R(
        .67, .15, .14,
        '#8c9b9f',
        0, 2.40, -1.54,
        .025
      );

      R(
        .54, .085, .025,
        '#f5e8c5',
        0, 2.40, -1.625,
        .018,
        lvEm('#e4c68f', .4),
        false
      );

      // 측면 환기구.

      for (const side of [-1, 1]) {
        R(
          .04, .65, .85,
          '#9eabb0',
          side * 1.51,
          2.02, .60,
          .018
        );

        for (let i = 0; i < 7; i++) {
          B(
            .025, .035, .73,
            '#697e87',
            side * 1.542,
            1.78 + i * .075,
            .60,
            {}, false
          );
        }
      }
    }
  );

  obst(55, 11, 3, 3);

  const rd = signMesh(
    '계단',
    1.2, .4,
    '#1f8a4c',
    '#fff'
  );

  rd.position.set(
    55, 2.2, 9.45
  );

  rd.rotation.y = PI;

  add(rd);

  // ==========================================================
  // M4-E. 옥상 물탱크
  // ==========================================================

  lvModel(
    60, -11,
    k => {
      const { B, R, C, E, T } = k;

      C(
        1.4, 1.4, 2.63,
        '#a5b4bd',
        0, 1.43, 0,
        24
      );

      E(
        1.40, .23, 1.40,
        '#b9c6cb',
        0, 2.745, 0,
        {}, 18
      );

      C(
        1.39, 1.39, .10,
        '#81939e',
        0, .10, 0,
        24
      );

      for (const y of [.55, 1.15, 1.75, 2.35]) {
        const band = T(
          1.405, .033,
          '#8499a6',
          0, y, 0,
          24
        );

        band.rotation.x = PI / 2;
      }

      C(
        .42, .42, .065,
        '#7e909a',
        0, 2.96, 0,
        16
      );

      // 점검 사다리.

      for (const x of [-.25, .25]) {
        k.rod(
          [x, .13, 1.43],
          [x, 2.85, 1.43],
          .026,
          '#8f9ca4',
          8
        );
      }

      for (let i = 0; i < 10; i++) {
        B(
          .53, .028, .04,
          '#9fadb5',
          0,
          .25 + i * .255,
          1.43,
          {}, false
        );
      }

      // 급수관.

      C(
        .085, .085, 1.05,
        '#7e929f',
        -1.15, .65, .70,
        10
      );

      k.rod(
        [-1.15, 1.16, .70],
        [-.97, 1.16, .45],
        .075,
        '#7e929f'
      );
    }
  );

  obst(60, -11, 2.8, 2.8);

  // ==========================================================
  // M4-F. 옥상 벤치
  // ==========================================================

  // 공용 벤치의 모델 부분.
  // 충돌은 호출하는 위치에서 따로 처리.

  function lvBenchModel(
    x, z,
    rotation = 0,
    width = 2.4,
    backDirection = -1
  ) {
    return lvModel(
      x, z,
      k => {
        const { B, R, W } = k;

        const half = width / 2;

        // 벤치 좌판 원목 슬랫.

        for (let i = 0; i < 4; i++) {
          W(
            width, .095, .16,
            i % 2 ? '#b89974' : '#c5a27b',
            0, .45,
            -.2625 + i * .175,
            .015
          );
        }

        // 등받이 슬랫.

        for (let i = 0; i < 3; i++) {
          W(
            width, .135, .065,
            '#b58f67',
            0,
            .59 + i * .16,
            backDirection * .32,
            .020
          );
        }

        // 금속 다리.

        for (const x of [
          -half + .22,
          half - .22
        ]) {
          R(
            .085, .42, .59,
            '#6e7c84',
            x, .21, 0,
            .015
          );

          B(
            .12, .045, .67,
            '#596870',
            x, .025, 0,
            {}, false
          );

          B(
            .065, .65, .085,
            '#72818a',
            x, .69,
            backDirection * .33
          );

          R(
            .10, .065, .46,
            '#987657',
            x, .68, .015,
            .018
          );

          for (const z of [-.22, .22]) {
            k.E(
              .018, .009, .018,
              '#86949a',
              x, .504, z,
              {}, 6, false
            );
          }
        }
      },
      rotation
    );
  }

  for (const b of BENCH) {
    lvBenchModel(
      b.x, b.z,
      0, 2.6, 1
    );

    obst(
      b.x, b.z,
      2.6, .8
    );
  }

  // ==========================================================
  // M4-G. 옥상 원목 데크
  // ==========================================================

  {
    const dk = A.floor(
      19, 12,
      60.5, -8,
      'deck',
      '#b88e65',
      .015
    );

    add(dk);

    // 데크의 외곽 원목 마감.

    lvModel(
      60.5, -8,
      k => {
        for (const z of [-5.96, 5.96]) {
          k.B(
            19, .025, .075,
            '#94714f',
            0, .018, z,
            {}, false
          );
        }

        for (const x of [-9.46, 9.46]) {
          k.B(
            .075, .025, 12,
            '#94714f',
            x, .018, 0,
            {}, false
          );
        }
      }
    );
  }

  // ==========================================================
  // M4-H. 피크닉 테이블
  // ==========================================================

  lvModel(
    64, -6,
    k => {
      const { B, R, W, C } = k;

      // 원본 2.6 x 1.2 상판.

      for (let i = 0; i < 6; i++) {
        W(
          2.6, .08, .19,
          i % 2 ? '#b88f65' : '#c29d75',
          0, .78,
          -.50 + i * .20,
          .015
        );
      }

      for (const x of [-1.1, 1.1]) {
        for (const z of [-.5, .5]) {
          const leg = W(
            .085, .76, .085,
            '#876344',
            x, .38, z,
            .012
          );

          leg.rotation.x = z * .12;
        }

        B(
          .075, .085, 1.98,
          '#98714d',
          x, .43, 0
        );
      }

      // 양쪽 피크닉 벤치.

      for (const z of [-.9, .9]) {
        W(
          2.6, .065, .40,
          '#b48a60',
          0, .46, z,
          .020
        );

        B(
          2.4, .065, .07,
          '#947052',
          0, .40, z
        );
      }

      // 피크닉 상판의 식기.

      lvFood(k, -.60, .825, -.10, 0, 1);
      lvFood(k, .40, .825, .10, 1, 1);

      k.C(
        .05, .055, .18,
        '#83b59b',
        1, .91, -.20,
        10, {}, false
      );

      k.C(
        .045, .045, .02,
        '#e1e8df',
        1, 1.01, -.20,
        10, {}, false
      );

      k.mug(
        -.05, .825, -.28,
        '#e2d5b8',
        .9
      );

      k.R(
        .28, .018, .34,
        '#d9b6a8',
        .02, .825, .22,
        .008, {}, false
      );
    }
  );

  obst(64, -6, 2.6, 1.2);

  // ==========================================================
  // M4-I. 바비큐 그릴
  // ==========================================================

  lvModel(
    68.6, -9,
    k => {
      const { B, R, C, E } = k;

      R(
        1.4, .12, .8,
        '#4a5058',
        0, .95, 0,
        .035
      );

      R(
        1.3, .50, .70,
        '#535b62',
        0, .62, 0,
        .10
      );

      R(
        1.20, .21, .61,
        '#414951',
        0, .54, 0,
        .055
      );

      for (const x of [-.55, .55]) {
        R(
          .065, .40, .065,
          '#849099',
          x, .20, 0,
          .012
        );

        B(
          .10, .045, .57,
          '#707c84',
          x, .025, 0
        );
      }

      B(
        1.1, .055, .52,
        '#7c8890',
        0, .24, 0
      );

      // 숯불.

      R(
        1.17, .075, .57,
        '#66584e',
        0, 1.017, 0,
        .015
      );

      for (let i = 0; i < 10; i++) {
        E(
          .105, .055, .095,
          i % 3 === 0
            ? '#db9567'
            : '#726057',
          -.44 + (i % 5) * .22,
          1.058,
          -.15 + Math.floor(i / 5) * .30,
          i % 3 === 0
            ? lvEm('#b05a31', .40)
            : {},
          6, false
        );
      }

      // 그릴 석쇠.

      for (let i = 0; i < 13; i++) {
        B(
          .022, .018, .60,
          '#b2b6b5',
          -.54 + i * .09,
          1.11, 0,
          {}, false
        );
      }

      for (const z of [-.29, .29]) {
        B(
          1.15, .024, .025,
          '#a8b2b8',
          0, 1.113, z,
          {}, false
        );
      }

      // 구워진 음식.

      for (let i = 0; i < 4; i++) {
        const x = -.40 + i * .25;
        const z = i % 2 ? .10 : -.10;

        const food = R(
          .20, .065, .13,
          '#aa7352',
          x, 1.15, z,
          .022, {}, false
        );

        food.rotation.y = i * .12;

        for (let j = 0; j < 3; j++) {
          B(
            .018, .008, .105,
            '#79513d',
            x - .055 + j * .055,
            1.187, z,
            {}, false
          );
        }
      }

      // 그릴 손잡이.

      R(
        .10, .065, .46,
        '#a4afb8',
        -.76, .92, 0,
        .018
      );

      // 측면 조리대.

      k.W(
        .60, .05, .40,
        '#c6a77e',
        1.30, .95, 0,
        .015
      );

      k.rod(
        [.66, .70, 0],
        [1.42, .92, 0],
        .025,
        '#7c8890'
      );

      lvFood(k, 1.30, .98, 0, 1, .8);

      // 집게.

      B(
        .025, .025, .29,
        '#a7b5bc',
        1.48, .993, .02,
        {}, false
      ).rotation.y = .2;
    }
  );

  obst(68.6, -9, 1.6, 1);

  // ==========================================================
  // M4-J. 옥상 스트링 라이트
  // ==========================================================

  {
    const poles = [
      [51.6, -13.6],
      [69.4, -13.6],
      [69.4, -2.4],
      [51.6, -2.4]
    ];

    for (const [x, z] of poles) {
      lvModel(
        x, z,
        k => {
          k.C(
            .055, .065, 3,
            '#68747b',
            0, 1.5, 0,
            8
          );

          k.C(
            .135, .155, .075,
            '#647078',
            0, .038, 0,
            10
          );

          k.E(
            .075, .075, .075,
            '#81909a',
            0, 3.02, 0,
            {}, 8, false
          );
        }
      );
    }

    const bulbColors = [
      '#f4d99b',
      '#e6acc2',
      '#aecce7',
      '#b5ddc3'
    ];

    for (let index = 0; index < 4; index++) {
      const a = poles[index];
      const b = poles[(index + 1) % 4];

      const cx = (a[0] + b[0]) / 2;
      const cz = (a[1] + b[1]) / 2;

      lvModel(
        cx, cz,
        (k, g) => {
          const pts = [];

          for (let i = 0; i <= 16; i++) {
            const t = i / 16;

            pts.push([
              a[0] + (b[0] - a[0]) * t - cx,
              2.9 - Math.sin(t * PI) * .45,
              a[1] + (b[1] - a[1]) * t - cz
            ]);
          }

          lvCurve(
            g,
            pts,
            .013,
            '#555e65',
            16, 4
          );

          // 기존 전구 위치 유지.

          for (let i = 1; i < 10; i++) {
            const t = i / 10;

            const x =
              a[0] + (b[0] - a[0]) * t - cx;

            const z =
              a[1] + (b[1] - a[1]) * t - cz;

            const y =
              2.9 - Math.sin(t * PI) * .45;

            k.C(
              .026, .027, .07,
              '#69757a',
              x, y - .035, z,
              6, {}, false
            );

            k.E(
              .071, .096, .071,
              bulbColors[i % 4],
              x, y - .11, z,
              lvEm(bulbColors[i % 4], .52),
              8, false
            );
          }
        }
      );
    }
  }

  lvLight(
    60.5, -8,
    17, 10,
    '#ffe3a8',
    .13,
    .030
  );

  // ==========================================================
  // M4-K. 선베드
  // ==========================================================

  for (const s of SUNBED) {
    lvModel(
      s.x + .35, s.z,
      (k, g) => {
        const { B, R, W, F } = k;

        W(
          2, .10, .75,
          '#bca17e',
          0, .32, 0,
          .025
        );

        F(
          1.93, .10, .69,
          '#eee9db',
          .035, .42, 0,
          .045
        );

        // 원본과 동일한 등받이 위치 및 기울기.

        const back = new THREE.Group();
        const bk = A.kit(o => back.add(o));

        bk.W(
          .75, .07, .75,
          '#bca17e',
          0, 0, 0,
          .025
        );

        bk.F(
          .70, .11, .69,
          '#f1ece0',
          0, .085, 0,
          .045
        );

        bk.F(
          .27, .10, .48,
          '#99b9d1',
          -.16, .16, 0,
          .035
        );

        back.position.set(-.95, .62, 0);

        // 원본 rotation.z=.6 유지.

        back.rotation.z = .6;

        A.batch(back);
        g.add(back);

        for (const x of [-.8, .8]) {
          for (const z of [-.3, .3]) {
            R(
              .055, .30, .055,
              '#8d9ca5',
              x, .15, z,
              .010
            );
          }
        }

        // 프레임의 하부 연결대.

        for (const z of [-.34, .34]) {
          B(
            1.70, .045, .045,
            '#8b9ba4',
            0, .23, z
          );
        }

        // 발치에 접힌 수건.

        F(
          .38, .085, .52,
          '#a6c2d6',
          .63, .51, 0,
          .025
        );

        for (const x of [.49, .77]) {
          B(
            .025, .008, .49,
            '#dbe4e7',
            x, .557, 0,
            {}, false
          );
        }
      }
    );

    obst(
      s.x + .35,
      s.z,
      2, .8
    );
  }

  // ==========================================================
  // M4-L. 파라솔
  // ==========================================================

  lvModel(
    87.4, -7.5,
    (k, g) => {
      k.C(
        .30, .34, .075,
        '#b8b9b0',
        0, .038, 0,
        16
      );

      k.C(
        .04, .04, 2.6,
        '#b8c6ca',
        0, 1.3, 0,
        10
      );

      // 번갈아 배치된 패브릭 패널.

      const count = 10;

      for (let i = 0; i < count; i++) {
        const a = i * TAU / count;
        const b = (i + 1) * TAU / count;

        const pos = [];
        const uv = [];
        const indices = [];

        for (let j = 0; j <= 4; j++) {
          const t = j / 4;

          const radius = 1.9 * t;

          const y =
            3.02 -
            .57 * t +
            Math.sin(t * PI) * .075;

          for (const angle of [a, b]) {
            pos.push(
              Math.cos(angle) * radius,
              y,
              Math.sin(angle) * radius
            );
          }

          uv.push(0, t, 1, t);
        }

        for (let j = 0; j < 4; j++) {
          const n = j * 2;

          indices.push(
            n, n + 2, n + 1,
            n + 1, n + 2, n + 3
          );
        }

        const geo = new THREE.BufferGeometry();

        geo.setAttribute(
          'position',
          new THREE.Float32BufferAttribute(pos, 3)
        );

        geo.setAttribute(
          'uv',
          new THREE.Float32BufferAttribute(uv, 2)
        );

        geo.setIndex(indices);
        geo.computeVertexNormals();

        const m = new THREE.Mesh(
          geo,
          lvMat(
            i % 2
              ? '#f2e8d9'
              : '#ca8990',
            {
              map: A.pattern('fabric', 2, 2),
              side: THREE.DoubleSide
            }
          )
        );

        m.castShadow = true;
        m.receiveShadow = true;

        g.add(m);

        // 내부 파라솔 살대.

        k.rod(
          [0, 2.97, 0],
          [
            Math.cos(a) * 1.89,
            2.44,
            Math.sin(a) * 1.89
          ],
          .014,
          '#afbac0',
          6
        );
      }

      k.E(
        .07, .08, .07,
        '#b4c0c4',
        0, 3.04, 0,
        {}, 10, false
      );

      k.C(
        .067, .067, .13,
        '#91a2ab',
        0, 2.27, 0,
        10, {}, false
      );
    }
  );

  // 기존 파라솔 옆 작은 테이블.

  lvModel(
    88.8, -10.5,
    k => {
      k.R(
        .50, .06, .50,
        '#f1eee5',
        0, .55, 0,
        .025
      );

      k.C(
        .04, .04, .50,
        '#a7b5bd',
        0, .27, 0,
        8
      );

      k.C(
        .19, .22, .045,
        '#8798a1',
        0, .023, 0,
        12
      );

      k.mug(
        .07, .585, .03,
        '#d7bba1',
        .8
      );
    }
  );

  // ==========================================================
  // M4-M. 전망용 망원경
  // ==========================================================

  {
    const s = ROOFSPOT.tele;

    lvModel(
      s.x + .6, s.z,
      (k, g) => {
        const { B, R, C, E } = k;

        for (const a of [0, 2.1, 4.2]) {
          k.rod(
            [0, 1.15, 0],
            [
              Math.cos(a) * .25,
              .035,
              Math.sin(a) * .25
            ],
            .035,
            '#697985',
            8
          );

          R(
            .09, .05, .09,
            '#485963',
            Math.cos(a) * .25,
            .025,
            Math.sin(a) * .25,
            .015, {}, false
          );
        }

        R(
          .24, .11, .24,
          '#7e909c',
          0, 1.18, 0,
          .025
        );

        const scope = new THREE.Group();
        const sk = A.kit(o => scope.add(o));

        // 망원경 본체.

        sk.C(
          .105, .125, .90,
          '#e9ece8',
          0, 0, 0,
          16
        );

        sk.C(
          .137, .137, .12,
          '#536775',
          0, -.45, 0,
          16
        );

        sk.C(
          .12, .12, .045,
          '#829eaf',
          0, -.525, 0,
          16, {}, false
        );

        // 대물렌즈.

        sk.E(
          .105, .025, .105,
          '#8eb9cc',
          0, -.552, 0,
          {}, 12, false
        );

        sk.C(
          .075, .075, .20,
          '#71818d',
          0, .48, 0,
          12
        );

        sk.C(
          .095, .095, .085,
          '#455562',
          0, .58, 0,
          12
        );

        // 초점 조절 다이얼.

        const dial = sk.C(
          .085, .085, .045,
          '#687985',
          .10, .22, 0,
          12
        );

        dial.rotation.z = PI / 2;

        scope.position.set(.15, 1.35, 0);
        scope.rotation.z = PI / 2 - .25;

        A.batch(scope);
        g.add(scope);
      }
    );

    obst(
      s.x + .6,
      s.z,
      .7, .7
    );
  }

  // ==========================================================
  // M4-N. 옥상 텃밭
  // ==========================================================

  for (const x of [75.5, 79, 82.5]) {
    lvModel(
      x, 13.4,
      k => {
        const { B, R, W, C, E } = k;

        W(
          3, .50, 1.2,
          '#a17c54',
          0, .25, 0,
          .035
        );

        B(
          2.84, .045, 1.04,
          '#685143',
          0, .512, 0,
          {
            map: A.pattern('gravel', 3, 1)
          },
          false
        );

        // 화단 원목 테두리.

        for (const z of [-.56, .56]) {
          W(
            3, .085, .10,
            '#c09b70',
            0, .51, z,
            .018
          );
        }

        for (const xx of [-1.45, 1.45]) {
          W(
            .10, .085, 1.08,
            '#c09b70',
            xx, .51, 0,
            .018
          );
        }

        for (const z of [-.605, .605]) {
          B(
            2.86, .015, .009,
            '#876746',
            0, .25, z,
            {}, false
          );
        }

        // 다섯 포기의 작물.

        for (let i = 0; i < 5; i++) {
          const xx = -1.1 + i * .55;
          const color = [
            '#79ad76',
            '#619b69',
            '#99bf7b'
          ][i % 3];

          C(
            .014, .018, .25,
            '#638b54',
            xx, .65, 0,
            6, {}, false
          );

          for (let j = 0; j < 5; j++) {
            const a = j * TAU / 5;

            const leaf = E(
              .09, .045, .17,
              j % 2 ? color : '#8bb47e',
              xx + Math.cos(a) * .09,
              .68 + (j % 2) * .06,
              Math.sin(a) * .09,
              {}, 8, false
            );

            leaf.rotation.y = -a + PI / 2;
            leaf.rotation.x = .35;
            leaf.rotation.z = Math.sin(a) * .3;
          }

          E(
            .09, .12, .09,
            color,
            xx, .77, 0,
            {}, 8, false
          );

          // 토마토 및 작은 열매.

          if (i % 2) {
            const fruitColor =
              i === 1 ? '#d88c7b' : '#e1ac6c';

            for (const dz of [-.11, .11]) {
              E(
                .065, .065, .065,
                fruitColor,
                xx + .06,
                .72,
                dz,
                {}, 8, false
              );
            }
          }
        }

        // 작은 작물 이름표.

        B(
          .028, .23, .025,
          '#a58965',
          1.22, .62, -.33,
          {}, false
        );

        R(
          .23, .115, .025,
          '#e9dcc2',
          1.22, .78, -.33,
          .008, {}, false
        );
      }
    );

    obst(
      x, 13.4,
      3, 1.2
    );
  }

  // ==========================================================
  // M4-O. 옥상 농구장
  // ==========================================================

  {
    lvModel(
      89.3, 3.5,
      k => {
        const { B, R, C, T } = k;

        C(
          .07, .085, 3,
          '#6b7d8a',
          0, 1.5, 0,
          10
        );

        R(
          .26, .10, .26,
          '#566a77',
          0, .05, 0,
          .025
        );

        B(
          .30, .075, .12,
          '#8295a2',
          -.15, 3.0, 0
        );

        // 백보드.

        R(
          .06, 1, 1.4,
          '#f1eee6',
          -.30, 3.1, 0,
          .025
        );

        B(
          .025, .93, 1.30,
          '#bdcbd0',
          -.345, 3.1, 0,
          {}, false
        );

        B(
          .014, .83, 1.20,
          '#edf2ee',
          -.361, 3.1, 0,
          {}, false
        );

        B(
          .018, .37, .51,
          '#cf8b79',
          -.374, 2.95, 0,
          {}, false
        );

        B(
          .012, .27, .40,
          '#f0f0e7',
          -.386, 2.95, 0,
          {}, false
        );

        // 림.

        const rim = T(
          .25, .025,
          '#d08a65',
          -.65, 2.80, 0,
          20
        );

        rim.rotation.x = PI / 2;
        rim.castShadow = false;

        B(
          .14, .055, .10,
          '#d08a65',
          -.47, 2.80, 0,
          {}, false
        );

        // 농구 골대 그물.

        for (let i = 0; i < 10; i++) {
          const a = i * TAU / 10;
          const b = a + TAU / 20;

          k.rod(
            [
              -.65 + Math.cos(a) * .24,
              2.78,
              Math.sin(a) * .24
            ],
            [
              -.65 + Math.cos(b) * .15,
              2.52,
              Math.sin(b) * .15
            ],
            .008,
            '#e9e6d9',
            5
          );
        }

        const bottom = T(
          .15, .009,
          '#e9e6d9',
          -.65, 2.52, 0,
          16
        );

        bottom.rotation.x = PI / 2;
        bottom.castShadow = false;
      }
    );

    obst(
      89.3, 3.5,
      .4, .4
    );

    const ct = A.canvas(
      'map_roof_basketball_court',
      512, 512,
      (ctx, w, h, random) => {
        ctx.fillStyle = '#b98b72';
        ctx.fillRect(0, 0, w, h);

        for (let i = 0; i < 1500; i++) {
          ctx.fillStyle = i % 2
            ? 'rgba(255,255,255,.07)'
            : 'rgba(0,0,0,.05)';

          ctx.fillRect(
            random() * w,
            random() * h,
            2, 2
          );
        }

        ctx.fillStyle = '#849b96';
        ctx.fillRect(340, 155, 165, 202);

        ctx.strokeStyle = '#f1e6d8';
        ctx.lineWidth = 5;

        ctx.strokeRect(
          10, 10,
          492, 492
        );

        ctx.strokeRect(
          340, 155,
          162, 202
        );

        ctx.beginPath();
        ctx.arc(
          340, 256,
          101,
          PI / 2,
          PI * 1.5
        );
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(
          502, 256,
          235,
          PI / 2,
          PI * 1.5
        );
        ctx.stroke();
      }
    );

    const cp = new THREE.Mesh(
      new THREE.PlaneGeometry(6, 5),
      new THREE.MeshLambertMaterial({
        map: ct
      })
    );

    cp.rotation.x = -PI / 2;
    cp.position.set(
      86.5, .016, 3.5
    );

    cp.castShadow = false;
    cp.receiveShadow = true;

    add(cp);
  }

  // ==========================================================
  // M4-P. 옥상 자판기
  // ==========================================================

  lvFurn(
    'vending',
    58.6, 14.4,
    PI,
    [1, 2 / 2.2, 1]
  );

  obst(
    58.6, 14.4,
    1.2, .8
  );

  for (const [x, z] of [
    [51.8, -1.5],
    [70.5, -14],
    [89, -14],
    [89, 14],
    [70, 14]
  ]) {
    plant(x, z, 1);
  }

  // ==========================================================
  // M4-Q. 게임 선택 링
  //
  // 원본 객체, 크기, 재질, 표시 상태 보존.
  // R3 및 클릭 처리에서 사용되므로 변경 금지.
  // ==========================================================

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(.25, .36, 24),
    new THREE.MeshBasicMaterial({
      color: '#2f55e4',
      transparent: true,
      opacity: .8
    })
  );

  ring.rotation.x = -PI / 2;
  ring.position.y = .03;
  ring.visible = false;

  add(ring);

  const selRing = new THREE.Mesh(
    new THREE.RingGeometry(1.4, 1.6, 40),
    new THREE.MeshBasicMaterial({
      color: '#ffd84d'
    })
  );

  selRing.rotation.x = -PI / 2;
  selRing.position.y = .04;
  selRing.visible = false;

  add(selRing);

  // ==========================================================
  // M4-R. 별관 외벽 및 바닥
  // ==========================================================

  bld(
    30, 60, 30,
    -70, 0,
    -.41,
    '#8f99a6'
  );

  add(
    box(
      30, .4, 30,
      '#cfc6b6',
      -70, -.2, 0
    )
  );

  for (const [x0, z0, x1, z1] of [
    [-85, -15, -55, -15],
    [-85, 15, -55, 15],
    [-85, -15, -85, 15],
    [-55, -15, -55, 15]
  ]) {
    wall(
      x0, z0,
      x1, z1,
      2.2,
      '#e6e9ec'
    );
  }

  wall(
    -70, -15,
    -70, -2,
    2.6,
    '#d9dde3'
  );

  wall(
    -70, 2,
    -70, 15,
    2.6,
    '#d9dde3'
  );

  doorFrame(
    -70, -2,
    -70, 2,
    2.6,
    '#c0cbd0',
    '구내식당 · 헬스장'
  );

  // ==========================================================
  // M4-S. 구내식당 배식대
  // ==========================================================

  lvModel(
    -77.5, -13.5,
    (k, g) => {
      const { B, R, C, E, W, G } = k;

      // 기존 12 x 1 x 1 카운터.

      R(
        12, 1, 1,
        '#c3cfcb',
        0, .50, 0,
        .045
      );

      R(
        12, .075, 1.03,
        '#b0bfc5',
        0, 1.035, 0,
        .025
      );

      W(
        11.83, .72, .045,
        '#c5ac8b',
        0, .54, .515,
        .025
      );

      // 전면 루버.

      for (let i = 0; i < 39; i++) {
        B(
          .08, .66, .015,
          '#aa8f6e',
          -5.72 + i * .30,
          .54, .545,
          {}, false
        );
      }

      B(
        11.8, .10, .96,
        '#8b999d',
        0, .055, 0
      );

      // 기존 8개의 배식 트레이.

      const foodColors = [
        '#dbbb78',
        '#c88172',
        '#80a978',
        '#eee8d8'
      ];

      for (let i = 0; i < 8; i++) {
        const x =
          -5 + i * 1.4;

        R(
          .80, .12, .50,
          '#9cabb1',
          x, 1.07, 0,
          .025
        );

        R(
          .72, .045, .42,
          '#72858b',
          x, 1.142, 0,
          .018
        );

        // 배식통 안쪽의 음식 덩어리.

        for (let j = 0; j < 6; j++) {
          E(
            .10, .065, .09,
            foodColors[i % 4],
            x - .22 + (j % 3) * .22,
            1.17,
            -.10 + Math.floor(j / 3) * .20,
            {}, 7, false
          );
        }

        // 배식용 집게 및 국자.

        B(
          .045, .025, .35,
          '#b6c6cd',
          x + .23, 1.21, -.04,
          {}, false
        ).rotation.y = -.28;
      }

      // 배식대의 위생 유리.
      // 통행을 막는 새로운 충돌체는 없음.

      for (const x of [-5.75, -2.9, 0, 2.9, 5.75]) {
        C(
          .025, .025, .51,
          '#8599a3',
          x, 1.33, .42,
          8
        );
      }

      G(
        11.8, .38, .022,
        0, 1.46, .42,
        .20
      );

      B(
        11.8, .035, .06,
        '#b2c3ca',
        0, 1.67, .42
      );

      // 배식대 위 보온 조명.

      for (const x of [-4.5, -1.5, 1.5, 4.5]) {
        B(
          2.7, .045, .20,
          '#eee1bd',
          x, 1.66, -.03,
          lvEm('#d6b577', .25),
          false
        );
      }

      // 전면 카운터 로고.

      lvLocalPlane(
        g,
        2.55, .28,
        lvLabelTex(
          'cafeteria_counter',
          '오늘의 식사',
          '',
          '#e7d9bf',
          '#6b7a72'
        ),
        0, .60, .560
      );
    }
  );

  obst(
    -77.5, -13.5,
    12, 1
  );

  const cs = signMesh(
    '구내식당',
    3, .8,
    '#2f55e4',
    '#fff'
  );

  cs.position.set(
    -77.5, 2.4, -14.8
  );

  add(cs);

  // 식당 메뉴판.

  lvSign(
    'cafeteria_menu',
    'DAILY LUNCH',
    '따뜻한 한 끼, 즐거운 휴식',
    3.8, .70,
    -81.8, 2.4, -14.8,
    0,
    '#819b8a',
    '#f5f0df'
  );

  lvSign(
    'cafeteria_menu2',
    'SELF SERVICE',
    '식사 후 식기 반납',
    3.8, .70,
    -73.2, 2.4, -14.8,
    0,
    '#b9a07d',
    '#f6f1e2'
  );

  // ==========================================================
  // M4-T. 구내식당 테이블 및 벤치
  // ==========================================================

  for (const c of CAFE) {
    lvModel(
      c.x, c.z,
      k => {
        const { B, R, W, C, F } = k;

        W(
          6, .10, 1.40,
          '#d4b38d',
          0, .80, 0,
          .045
        );

        for (const x of [-2.6, 2.6]) {
          R(
            .16, .75, .18,
            '#829098',
            x, .375, 0,
            .025
          );

          R(
            .22, .07, 1.13,
            '#71818a',
            x, .04, 0,
            .018
          );
        }

        B(
          5.2, .075, .085,
          '#829098',
          0, .55, 0
        );

        for (const side of [-1, 1]) {
          W(
            6, .12, .45,
            '#b9946c',
            0, .48,
            side * 1.1,
            .035
          );

          for (const x of [-2.6, 2.6]) {
            R(
              .105, .42, .32,
              '#78868e',
              x, .21,
              side * 1.1,
              .018
            );
          }
        }

        // 테이블 중앙 휴지통 및 물컵.

        for (const x of [-1.6, 1.6]) {
          R(
            .23, .15, .15,
            '#e7dfce',
            x, .925, 0,
            .018
          );

          B(
            .14, .015, .09,
            '#b7b5a8',
            x, 1.006, 0,
            {}, false
          );

          B(
            .09, .04, .075,
            '#f5f3e8',
            x, 1.025, 0,
            {}, false
          );
        }

        // 실제 앉는 자리를 가리지 않도록
        // 음식은 테이블 중앙 쪽에만 배치.

        lvFood(k, -.65, .855, .35, 2, .85);
        lvFood(k, .65, .855, -.35, 0, .85);

        k.mug(
          -.20, .855, .31,
          '#e6e6d9',
          .75
        );

        k.mug(
          .20, .855, -.31,
          '#a9c4b5',
          .75
        );
      }
    );

    obst(
      c.x, c.z,
      6, 1.4
    );
  }

  for (const [x, z] of [
    [-81, -7],
    [-74, -7],
    [-81, 5],
    [-74, 5]
  ]) {
    lvLight(
      x, z,
      6, 6,
      '#fff1d5',
      .12
    );
  }

  // ==========================================================
  // M4-U. 헬스장 러닝머신
  // ==========================================================

  const treadmillBeltTex = A.canvas(
    'map_treadmill_belt',
    128, 256,
    ctx => {
      ctx.fillStyle = '#50565d';
      ctx.fillRect(0, 0, 128, 256);

      for (let y = 0; y < 256; y += 8) {
        ctx.fillStyle = '#626970';
        ctx.fillRect(0, y, 128, 1);
      }

      ctx.fillStyle = '#737e85';
      ctx.fillRect(8, 0, 2, 256);
      ctx.fillRect(118, 0, 2, 256);
    }
  );

  const treadmillScreenTex = A.canvas(
    'map_treadmill_screen',
    256, 128,
    ctx => {
      ctx.fillStyle = '#2d424b';
      ctx.fillRect(0, 0, 256, 128);

      ctx.fillStyle = '#a8dac1';
      ctx.font = 'bold 35px sans-serif';
      ctx.textAlign = 'center';

      ctx.fillText('06.0', 65, 50);
      ctx.fillText('12:35', 185, 50);

      ctx.fillStyle = '#c1d3d5';
      ctx.font = '13px sans-serif';

      ctx.fillText('KM/H', 65, 70);
      ctx.fillText('TIME', 185, 70);

      for (let i = 0; i < 12; i++) {
        const h =
          8 + Math.sin(i * .43) ** 2 * 18;

        ctx.fillStyle = '#79af99';

        ctx.fillRect(
          15 + i * 19,
          119 - h,
          12, h
        );
      }
    }
  );

  for (const t of TREAD) {
    lvModel(
      t.x, t.z,
      (k, g) => {
        const { B, R, C, E, rod } = k;

        // 기존 본체 크기 유지.

        R(
          1.1, .35, 2.2,
          '#4c5661',
          0, .18, 0,
          .075
        );

        R(
          .90, .04, 1.80,
          '#555d65',
          0, .37, 0,
          .015
        );

        lvLocalPlane(
          g,
          .88, 1.78,
          treadmillBeltTex,
          0, .393, 0,
          -PI / 2
        );

        // 러닝머신 좌우 프레임.

        for (const x of [-.50, .50]) {
          R(
            .085, .065, 2.05,
            '#83929b',
            x, .39, 0,
            .018
          );

          R(
            .08, 1.20, .08,
            '#8d9da7',
            x * .90, .90, -.90,
            .018
          );

          rod(
            [x * .90, 1.20, -.90],
            [x * .90, 1.20, -.12],
            .034,
            '#637581'
          );

          R(
            .075, .075, .41,
            '#465660',
            x * .90, 1.20, -.23,
            .025
          );

          E(
            .08, .045, .08,
            '#3d4751',
            x * .90, .045, .80,
            {}, 8, false
          );
        }

        // 전면 콘솔.

        const console = new THREE.Group();
        const ck = A.kit(o => console.add(o));

        ck.R(
          1, .30, .25,
          '#566874',
          0, 0, 0,
          .045
        );

        ck.R(
          .88, .22, .035,
          '#273b44',
          0, .015, .14,
          .018
        );

        lvLocalPlane(
          console,
          .80, .16,
          treadmillScreenTex,
          0, .035, .162,
          0, 0, 0,
          {},
          true
        );

        console.position.set(
          0, 1.50, -.95
        );

        console.rotation.x = -.20;

        A.batch(console);
        g.add(console);

        // 속도 조절 버튼.

        for (const x of [-.32, .32]) {
          R(
            .09, .045, .08,
            x < 0
              ? '#db9b91'
              : '#92c5a7',
            x, 1.365, -.78,
            .014,
            {}, false
          );
        }
      }
    );

    // 원본 러닝머신에는 별도 obst 호출이 없으므로
    // 새로운 충돌 상자를 추가하지 않음.
  }

  // ==========================================================
  // M4-V. 헬스장 덤벨 랙
  // ==========================================================

  lvModel(
    -62, 10,
    k => {
      const { B, R, C } = k;

      R(
        3, 1.20, .60,
        '#65727d',
        0, .60, 0,
        .045
      );

      R(
        2.90, .90, .045,
        '#4f5e68',
        0, .62, .31,
        .018
      );

      for (const y of [.28, .71, 1.20]) {
        R(
          2.94, .085, .61,
          '#82919a',
          0, y, 0,
          .020
        );

        B(
          2.90, .045, .065,
          '#a7b3b7',
          0, y + .025, .30,
          {}, false
        );
      }

      // 기존 6개 덤벨 위치.
      // 손잡이와 양쪽 원판 구분.

      for (let i = 0; i < 6; i++) {
        const x =
          -1.20 + i * .48;

        const radius =
          .095 + i * .007;

        const shaft = C(
          .025, .025, .45,
          '#a5b3bb',
          x, 1.35, 0,
          10, {}, false
        );

        shaft.rotation.x = PI / 2;

        for (const side of [-1, 1]) {
          const plate = C(
            radius, radius, .115,
            '#3f4852',
            x, 1.35, side * .17,
            8, {}, false
          );

          plate.rotation.x = PI / 2;

          const center = C(
            .037, .037, .015,
            '#87969f',
            x, 1.35, side * .235,
            8, {}, false
          );

          center.rotation.x = PI / 2;
        }
      }

      // 아래 선반의 케틀벨.

      for (let i = 0; i < 4; i++) {
        const x = -.94 + i * .62;

        k.E(
          .15, .16, .15,
          '#525e68',
          x, .45, 0,
          {}, 10, false
        );

        const grip = k.T(
          .10, .027,
          '#657580',
          x, .62, 0,
          12
        );

        grip.castShadow = false;
      }
    }
  );

  obst(
    -62, 10,
    3, .6
  );

  // ==========================================================
  // M4-W. 헬스장 운동 매트 및 거울
  // ==========================================================

  const gymMatTex = A.canvas(
    'map_gym_mat',
    256, 256,
    (ctx, w, h, random) => {
      ctx.fillStyle = '#7fa894';
      ctx.fillRect(0, 0, w, h);

      ctx.strokeStyle = '#a5c1b0';
      ctx.lineWidth = 3;
      ctx.strokeRect(9, 9, 238, 238);

      ctx.strokeStyle = '#618d79';
      ctx.lineWidth = 2;

      ctx.beginPath();
      ctx.moveTo(128, 14);
      ctx.lineTo(128, 242);
      ctx.stroke();

      for (let i = 0; i < 1800; i++) {
        ctx.fillStyle = i % 2
          ? 'rgba(255,255,255,.08)'
          : 'rgba(0,0,0,.045)';

        ctx.fillRect(
          random() * w,
          random() * h,
          2, 1
        );
      }
    }
  );

  const gymMat = box(
    4, .05, 3,
    '#8ab19d',
    -62, .03, 4
  );

  gymMat.material = lvMat(
    '#ffffff',
    {
      map: gymMatTex
    }
  );

  gymMat.castShadow = false;

  add(gymMat);

  const gm = signMesh(
    '헬스장',
    2.4, .7,
    '#1b1e27',
    '#3bffb0'
  );

  gm.position.set(
    -55.2, 2, 0
  );

  gm.rotation.y = -PI / 2;

  add(gm);

  // 실제 반사 렌더링 대신
  // 밝은 그라데이션 거울 텍스처 사용.

  const mirrorTex = A.canvas(
    'map_gym_mirror',
    512, 256,
    ctx => {
      const gr = ctx.createLinearGradient(
        0, 0, 512, 256
      );

      gr.addColorStop(0, '#a9c5d0');
      gr.addColorStop(.35, '#dce7e6');
      gr.addColorStop(.70, '#b9cfd5');
      gr.addColorStop(1, '#8caab8');

      ctx.fillStyle = gr;
      ctx.fillRect(0, 0, 512, 256);

      ctx.fillStyle = 'rgba(255,255,255,.22)';

      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(90, 0);
      ctx.lineTo(260, 256);
      ctx.lineTo(170, 256);
      ctx.closePath();
      ctx.fill();

      ctx.fillStyle = 'rgba(255,255,255,.14)';

      ctx.beginPath();
      ctx.moveTo(230, 0);
      ctx.lineTo(270, 0);
      ctx.lineTo(440, 256);
      ctx.lineTo(400, 256);
      ctx.closePath();
      ctx.fill();
    }
  );

  const mir = new THREE.Mesh(
    new THREE.PlaneGeometry(10, 2),
    new THREE.MeshLambertMaterial({
      map: mirrorTex
    })
  );

  mir.position.set(
    -55.15, 1.3, -6
  );

  mir.rotation.y = -PI / 2;
  mir.castShadow = false;

  add(mir);

  lvModel(
    -55.12, -6,
    k => {
      // 거울 프레임.

      for (const y of [.30, 2.30]) {
        k.B(
          10.10, .065, .05,
          '#b4c1c8',
          0, y, .055
        );
      }

      for (const x of [
        -5, -2.5, 0, 2.5, 5
      ]) {
        k.B(
          .045, 2.05, .045,
          '#a1b2bc',
          x, 1.3, .055
        );
      }
    },
    -PI / 2
  );

  // ==========================================================
  // M4-X. 확장 사옥 바닥
  //
  // 중앙 광장 / 동관 / 서관 / 남관
  // 기존 크기와 변수 참조 구조 보존.
  // ==========================================================

  const tileTex = (
    a, b,
    rx, rz
  ) => {
    a = thHex(a);
    b = thHex(b);

    return A.canvas(
      'map_annex_tile_' + a + '_' + b,
      256, 256,
      (ctx, w, h, random) => {
        ctx.fillStyle = a;
        ctx.fillRect(0, 0, w, h);

        ctx.fillStyle = b;
        ctx.fillRect(0, 0, 128, 128);
        ctx.fillRect(128, 128, 128, 128);

        // 타일 이음새.

        ctx.strokeStyle = 'rgba(65,60,50,.14)';
        ctx.lineWidth = 2;

        ctx.strokeRect(1, 1, 254, 254);

        ctx.beginPath();
        ctx.moveTo(128, 0);
        ctx.lineTo(128, 256);
        ctx.moveTo(0, 128);
        ctx.lineTo(256, 128);
        ctx.stroke();

        // 은은한 석재 질감.

        for (let i = 0; i < 900; i++) {
          ctx.fillStyle = i % 2
            ? 'rgba(255,255,255,.07)'
            : 'rgba(0,0,0,.035)';

          ctx.fillRect(
            random() * w,
            random() * h,
            2, 1
          );
        }
      },
      rx, rz,
      true
    );
  };

  const flr = (
    w, d,
    x, z,
    tex
  ) => {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      new THREE.MeshLambertMaterial({
        map: tex
      })
    );

    m.rotation.x = -PI / 2;
    m.position.set(x, .005, z);

    m.castShadow = false;
    m.receiveShadow = true;

    add(m);

    return m;
  };

  const wingFloor = flr(
    50, 62,
    0, 49,
    tileTex(
      '#d2c9b9',
      '#c8bfae',
      25, 31
    )
  );

  const eFloor = flr(
    21, 98,
    35.5, 31,
    tileTex(
      '#d0d7d9',
      '#c5cdd0',
      10, 49
    )
  );

  const wFloor = flr(
    23, 62,
    -36.5, 49,
    tileTex(
      '#d4d6ce',
      '#c7ccc3',
      11, 31
    )
  );

  // 원본 참조 유지.

  const sFloor = wingFloor;

  // 중앙 광장의 대형 대리석 바닥.

  {
    const pz = A.pattern(
      'marble',
      4.5, 7.5
    );

    const pf = new THREE.Mesh(
      new THREE.PlaneGeometry(18, 30),
      M('#e6ded0', {
        map: pz
      })
    );

    pf.rotation.x = -PI / 2;
    pf.position.set(
      0, .011, 33
    );

    pf.castShadow = false;
    pf.receiveShadow = true;

    add(pf);
  }

  // 중앙 광장 양옆 석재 장식 라인.

  lvModel(
    0, 33,
    k => {
      for (const x of [-8.72, 8.72]) {
        k.B(
          .075, .009, 29.7,
          '#baa98c',
          x, .020, 0,
          {}, false
        );

        k.B(
          .025, .009, 29.7,
          '#d8c7a6',
          x * .97, .021, 0,
          {}, false
        );
      }
    }
  );

  const gl = {
    transparent: true,
    opacity: .35
  };

  // ==========================================================
  // M4-Y. 확장 사옥 외벽
  // 원본 wall 호출 그대로.
  // ==========================================================

  wall(
    25, -18,
    46, -18,
    4.2,
    '#eef0f2'
  );

  wall(
    46, -18,
    46, 80,
    1.1,
    '#cfd5dc'
  );

  wall(
    -48, 80,
    46, 80,
    1.1,
    '#cfd5dc'
  );

  wall(
    -48, 18,
    -48, 80,
    3.2,
    '#e6e9ec'
  );

  wall(
    -48, 18,
    -25, 18,
    4.2,
    '#eef0f2'
  );

  // 중앙 광장 테두리.

  wall(
    -25, 18,
    -25, 21.5,
    3.2,
    '#e6e9ec'
  );

  wall(
    -25, 24.5,
    -25, 41.5,
    3.2,
    '#e6e9ec'
  );

  wall(
    -25, 44.5,
    -25, 48,
    3.2,
    '#e6e9ec'
  );

  wall(
    25, 18,
    25, 31.5,
    1.1,
    '#cfd5dc'
  );

  wall(
    25, 34.5,
    25, 48,
    1.1,
    '#cfd5dc'
  );

  wall(
    -25, 48,
    -9, 48,
    1.1,
    '#cfd5dc'
  );

  wall(
    9, 48,
    25, 48,
    1.1,
    '#cfd5dc'
  );

  for (const z of [28, 38]) {
    wall(
      -25, z,
      -11, z,
      1.3,
      '#bfe0f5',
      gl
    );

    wall(
      11, z,
      25, z,
      1.3,
      '#bfe0f5',
      gl
    );
  }

  for (const [x, z0, z1] of [
    [-9, 28, 38],
    [-9, 38, 48],
    [9, 18, 28],
    [9, 28, 38]
  ]) {
    wall(
      x, z0,
      x, z0 + 1.6,
      1.3,
      '#bfe0f5',
      gl
    );

    wall(
      x, z1 - 1.6,
      x, z1,
      1.3,
      '#bfe0f5',
      gl
    );
  }

  // 기존 출입구 문틀.

  doorFrame(
    -25, 21.5,
    -25, 24.5,
    3.2,
    '#c2cbd0'
  );

  doorFrame(
    -25, 41.5,
    -25, 44.5,
    3.2,
    '#c2cbd0'
  );

  doorFrame(
    25, 31.5,
    25, 34.5,
    1.1,
    '#c2cbd0'
  );

  // ==========================================================
  // M4-Z. 동관 및 서관 칸막이
  // ==========================================================

  {
    const E = [
      -18,
      12,
      28,
      44,
      60,
      80
    ];

    const names = [
      '사우나',
      '코인 노래방',
      '명상실',
      '사내 카페',
      '캡슐 수면실'
    ];

    for (let k = 0; k < E.length - 1; k++) {
      const z0 = E[k];
      const z1 = E[k + 1];
      const c = (z0 + z1) / 2;

      wall(
        29, z0,
        29, c - 2,
        2.4,
        '#d9dde3'
      );

      wall(
        29, c + 2,
        29, z1,
        2.4,
        '#d9dde3'
      );

      if (k) {
        wall(
          29, z0,
          46, z0,
          2.4,
          '#d9dde3'
        );
      }

      doorFrame(
        29, c - 2,
        29, c + 2,
        2.4,
        '#aebdc5',
        names[k]
      );
    }
  }

  {
    const W = [
      18,
      34,
      50,
      66,
      80
    ];

    const names = [
      '실내 정원',
      '보드게임 카페',
      '밴드 합주실',
      '사내 펫 카페'
    ];

    for (let k = 0; k < W.length - 1; k++) {
      const z0 = W[k];
      const z1 = W[k + 1];
      const c = (z0 + z1) / 2;

      wall(
        -29, z0,
        -29, c - 2,
        2.4,
        '#d9dde3'
      );

      wall(
        -29, c + 2,
        -29, z1,
        2.4,
        '#d9dde3'
      );

      if (k) {
        wall(
          -48, z0,
          -29, z0,
          2.4,
          '#d9dde3'
        );
      }

      doorFrame(
        -29, c - 2,
        -29, c + 2,
        2.4,
        '#aebdc5',
        names[k]
      );
    }
  }

  // ==========================================================
  // M4-AA. 확장 사옥 공용 소품 라이브러리
  //
  // 기존 함수명 및 시그니처 보존.
  // M5에서 이 함수들을 그대로 사용.
  // ==========================================================

  // ----------------------------------------------------------
  // bench(x,z,r)
  // ----------------------------------------------------------

  const bench = (x, z, r) => {
    lvBenchModel(
      x, z,
      r, 2.4, -1
    );

    // 원본 충돌 공식 그대로.

    obst(
      x, z,
      r % Math.PI ? .75 : 2.4,
      r % Math.PI ? 2.4 : .75
    );
  };

  // ----------------------------------------------------------
  // lamp(x,z)
  // ----------------------------------------------------------

  const lamp = (x, z) => {
    lvModel(
      x, z,
      k => {
        k.C(
          .25, .30, .085,
          '#74838b',
          0, .045, 0,
          12
        );

        k.C(
          .06, .06, 3,
          '#73828a',
          0, 1.50, 0,
          10
        );

        k.C(
          .115, .13, .13,
          '#aebcc0',
          0, 2.84, 0,
          12
        );

        k.E(
          .22, .22, .22,
          '#f7eccf',
          0, 3.05, 0,
          lvEm('#e2c58b', .45),
          12, false
        );

        k.C(
          .20, .10, .10,
          '#87979e',
          0, 3.28, 0,
          12
        );

        // 얇은 보호 프레임.

        for (let i = 0; i < 4; i++) {
          const a = i * TAU / 4;

          k.rod(
            [
              Math.cos(a) * .13,
              2.87,
              Math.sin(a) * .13
            ],
            [
              Math.cos(a) * .13,
              3.22,
              Math.sin(a) * .13
            ],
            .012,
            '#9eacb0',
            6
          );
        }
      }
    );

    lvLight(
      x, z,
      3.5, 3.5,
      '#ffe5b1',
      .20
    );
  };

  // ----------------------------------------------------------
  // cooler(x,z)
  // ----------------------------------------------------------

  const cooler = (x, z) => {
    coolerModel(x, z);

    obst(
      x, z,
      .6, .6
    );
  };

  // ----------------------------------------------------------
  // chairAt(x,z,r,c)
  // ----------------------------------------------------------

  const chairAt = (x, z, r, c) => {
    lvChair(
      x, z,
      r,
      c,
      false
    );
  };

  // ----------------------------------------------------------
  // stool(x,z,c)
  //
  // 기존 높이 .5 유지.
  // ----------------------------------------------------------

  const stool = (
    x, z,
    c = '#8a5a3a'
  ) => {
    return lvModel(
      x, z,
      k => {
        k.C(
          .25, .25, .115,
          c,
          0, .4425, 0,
          16,
          {
            map: A.pattern('fabric', 1, 1)
          }
        );

        k.C(
          .226, .24, .045,
          '#9a8166',
          0, .375, 0,
          12
        );

        for (let i = 0; i < 4; i++) {
          const a = i * TAU / 4 + PI / 4;

          const top = [
            Math.cos(a) * .16,
            .365,
            Math.sin(a) * .16
          ];

          const bottom = [
            Math.cos(a) * .205,
            .025,
            Math.sin(a) * .205
          ];

          k.rod(
            top,
            bottom,
            .028,
            '#8b999e',
            6
          );
        }

        const brace = k.T(
          .165, .017,
          '#99a9ad',
          0, .17, 0,
          12
        );

        brace.rotation.x = PI / 2;
        brace.castShadow = false;
      }
    );
  };

  // ----------------------------------------------------------
  // shelfZ(x,z,len,c,face)
  //
  // 기존 X축 두께 .6 / Z축 길이 len.
  // face=1이면 +X 방향에서 책등이 보임.
  //
  // 긴 책장에는 책등을 텍스처로 표현해
  // 반복 소품의 삼각형 및 draw call 절감.
  // ----------------------------------------------------------

  function lvBookRowTex(
    count,
    row,
    variant = 0
  ) {
    return A.canvas(
      'map_book_row_' +
      count + '_' + row + '_' + variant,
      1024, 128,
      (ctx, w, h, random) => {
        ctx.fillStyle = '#786452';
        ctx.fillRect(0, 0, w, h);

        const colors = [
          '#a8bac1',
          '#c99c96',
          '#91ad94',
          '#d4b681',
          '#d5d3c7',
          '#aaa2c2',
          '#7898ac'
        ];

        const step = w / count;

        for (let i = 0; i < count; i++) {
          const x = i * step + 2;
          const bw = step - 4;

          const top =
            6 + random() * 25;

          ctx.fillStyle =
            colors[
              (i + row * 2 + variant) %
              colors.length
            ];

          ctx.fillRect(
            x, top,
            bw, 128 - top - 3
          );

          ctx.fillStyle = 'rgba(255,255,255,.15)';
          ctx.fillRect(
            x + 2, top + 2,
            Math.max(1, bw * .08),
            118 - top
          );

          ctx.fillStyle = 'rgba(0,0,0,.09)';
          ctx.fillRect(
            x + bw - 3,
            top,
            3, 125 - top
          );

          ctx.fillStyle = '#e2d9c8';
          ctx.fillRect(
            x + bw * .18,
            top + 12,
            bw * .64,
            8
          );

          ctx.fillStyle = 'rgba(255,255,255,.28)';
          ctx.fillRect(
            x + 3, 105,
            Math.max(1, bw - 6),
            2
          );

          ctx.fillRect(
            x + 3, 111,
            Math.max(1, bw - 6),
            2
          );
        }
      }
    );
  }

  const shelfZ = (
    x, z,
    len,
    c,
    face
  ) => {
    lvModel(
      x, z,
      (k, g) => {
        const { B, R, W } = k;

        // 로컬 +Z가 선반의 정면.

        W(
          len, 2.4, .065,
          c,
          0, 1.20, -.267,
          .018
        );

        for (const xx of [
          -len / 2 + .045,
          len / 2 - .045
        ]) {
          W(
            .09, 2.4, .60,
            c,
            xx, 1.20, 0,
            .018
          );
        }

        W(
          len, .09, .60,
          c,
          0, 2.355, 0,
          .022
        );

        W(
          len, .08, .60,
          c,
          0, .06, 0,
          .020
        );

        const count =
          Math.max(
            1,
            Math.floor(len / .45)
          );

        for (let row = 0; row < 4; row++) {
          const y =
            .22 + row * .55;

          W(
            len - .12,
            .055,
            .55,
            '#ac8e6d',
            0, y, .01,
            .012
          );

          // 책들에 실제 깊이를 부여.

          for (let i = 0; i < count; i++) {
            const step =
              (len - .17) / count;

            const xx =
              -(len - .17) / 2 +
              (i + .5) * step;

            B(
              step * .92,
              .40,
              .38,
              [
                '#a2b7b4',
                '#d3b091',
                '#a3acc2',
                '#c69f9f'
              ][(i + row) % 4],
              xx,
              y + .227,
              .027,
              {}, false
            );
          }

          lvLocalPlane(
            g,
            len - .17,
            .405,
            lvBookRowTex(count, row, 0),
            0,
            y + .227,
            .22
          );
        }

        // 중간 지지대.

        const divisions =
          Math.ceil(len / 2.4);

        for (let i = 1; i < divisions; i++) {
          const xx =
            -len / 2 +
            len * i / divisions;

          W(
            .055, 2.28, .54,
            c,
            xx, 1.20, .02,
            .012
          );
        }
      },
      face > 0 ? PI / 2 : -PI / 2
    );

    // 원본 충돌 그대로.

    obst(
      x, z,
      .6, len
    );
  };

  // ==========================================================
  // M4-AB. 중앙 광장 분수
  //
  // 원본 중심 0,33 / 충돌 크기 5 x 5.
  // ==========================================================

  lvModel(
    0, 33,
    (k, g) => {
      const { B, R, C, E, T } = k;

      // 분수 외부 석재 바닥.

      C(
        2.55, 2.60, .13,
        '#b4b6b1',
        0, .065, 0,
        32
      );

      C(
        2.40, 2.55, .36,
        '#ddd9cd',
        0, .29, 0,
        32,
        {
          map: A.pattern('stone', 3, 1)
        }
      );

      // 원형 수면.

      C(
        2.10, 2.10, .06,
        '#86c4d5',
        0, .48, 0,
        32,
        {
          map: A.pattern('water', 3, 3)
        },
        false
      );

      const rim = T(
        2.31, .13,
        '#ebe4d6',
        0, .48, 0,
        40
      );

      rim.rotation.x = PI / 2;

      // 석재 분수 받침대.

      C(
        .45, .57, .22,
        '#c6bfb0',
        0, .59, 0,
        16
      );

      C(
        .28, .42, 1.16,
        '#ded7c8',
        0, 1.14, 0,
        16
      );

      C(
        .61, .34, .20,
        '#e7dfcf',
        0, 1.70, 0,
        20
      );

      C(
        .72, .60, .10,
        '#dfd7c7',
        0, 1.82, 0,
        24
      );

      C(
        .63, .63, .025,
        '#9cd6e0',
        0, 1.89, 0,
        24,
        {
          map: A.pattern('water', 2, 2)
        },
        false
      );

      const topRim = T(
        .675, .06,
        '#eee5d3',
        0, 1.89, 0,
        24
      );

      topRim.rotation.x = PI / 2;

      C(
        .09, .13, .29,
        '#c9c0ae',
        0, 2.03, 0,
        12
      );

      // 분수의 물줄기.

      for (let i = 0; i < 6; i++) {
        const a = i * TAU / 6;
        const points = [];

        for (let j = 0; j <= 10; j++) {
          const u = j / 10;
          const r =
            .06 + u * .56;

          points.push([
            Math.cos(a) * r,
            2.19 +
              Math.sin(u * PI) * .20 -
              u * .33,
            Math.sin(a) * r
          ]);
        }

        lvCurve(
          g,
          points,
          .016,
          '#c2e7ec',
          10, 5,
          {
            transparent: true,
            opacity: .68,
            depthWrite: false
          }
        );
      }

      // 상단 분수에서 아래 수면으로 떨어지는 물줄기.

      for (let i = 0; i < 4; i++) {
        const a =
          i * TAU / 4 + PI / 4;

        lvCurve(
          g,
          [
            [
              Math.cos(a) * .67,
              1.84,
              Math.sin(a) * .67
            ],
            [
              Math.cos(a) * .80,
              1.26,
              Math.sin(a) * .80
            ],
            [
              Math.cos(a) * .91,
              .52,
              Math.sin(a) * .91
            ]
          ],
          .022,
          '#bce2e7',
          8, 5,
          {
            transparent: true,
            opacity: .56,
            depthWrite: false
          }
        );

        const ripple = T(
          .19, .012,
          '#cce9e7',
          Math.cos(a) * .91,
          .523,
          Math.sin(a) * .91,
          16
        );

        ripple.rotation.x = PI / 2;
        ripple.castShadow = false;
      }

      // 물 표면의 작은 장식 돌.

      for (let i = 0; i < 12; i++) {
        const a = i * TAU / 12;

        E(
          .08, .035, .06,
          '#d6d8cc',
          Math.cos(a) * 1.95,
          .522,
          Math.sin(a) * 1.95,
          {}, 6, false
        );
      }
    }
  );

  obst(
    0, 33,
    5, 5
  );

  // ==========================================================
  // M4-AC. 중앙 광장 휴식 공간
  // ==========================================================

  for (const [x, z, r] of [
    [-4, 29.5, 0],
    [4, 29.5, 0],
    [-4, 36.5, PI],
    [4, 36.5, PI]
  ]) {
    bench(x, z, r);
  }

  for (const [x, z] of [
    [-7, 20.5],
    [7, 20.5],
    [-7, 45.5],
    [7, 45.5],
    [-7, 33],
    [7, 33]
  ]) {
    plant(
      x, z,
      1.25
    );
  }

  for (const [x, z] of [
    [-8.4, 24],
    [8.4, 24],
    [-8.4, 42],
    [8.4, 42]
  ]) {
    lamp(x, z);
  }

  cooler(
    -8.3, 29.5
  );

  // 중앙 광장 방향 안내 바닥 데칼.

  const plazaWayfinding = A.canvas(
    'map_plaza_wayfinding',
    512, 128,
    ctx => {
      ctx.clearRect(0, 0, 512, 128);

      ctx.fillStyle = '#89938d';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.font =
        'bold 35px "Malgun Gothic", sans-serif';

      ctx.fillText(
        '중앙 광장',
        256, 43
      );

      ctx.font = '18px sans-serif';

      ctx.fillText(
        'CENTRAL PLAZA',
        256, 85
      );

      ctx.strokeStyle = '#bcae92';
      ctx.lineWidth = 3;

      for (const x of [45, 467]) {
        ctx.beginPath();
        ctx.moveTo(x, 40);
        ctx.lineTo(x, 88);
        ctx.stroke();
      }
    }
  );

  for (const z of [22, 44]) {
    lvPlane(
      4.0, 1,
      new THREE.MeshLambertMaterial({
        map: plazaWayfinding,
        transparent: true,
        depthWrite: false
      }),
      0, .024, z,
      -PI / 2
    );
  }

  // ==========================================================
  // M4-AD. 사내 도서관
  // ==========================================================

  for (const z of [
    29.8,
    33,
    36.2
  ]) {
    shelfZ(
      -24.4, z,
      2.8,
      '#8b6d50',
      1
    );
  }

  // 도서관 중앙 독서 테이블.

  lvModel(
    -17, 33,
    (k, g) => {
      const { B, R, W, C } = k;

      W(
        6, .10, 1.8,
        '#b99b76',
        0, .85, 0,
        .045
      );

      for (const x of [-2.8, 2.8]) {
        W(
          .12, .85, 1.60,
          '#967452',
          x, .42, 0,
          .025
        );
      }

      B(
        5.60, .09, .16,
        '#8e7357',
        0, .30, 0
      );

      // 중앙 테이블 스탠드.

      for (const x of [-2.20, 0, 2.20]) {
        C(
          .13, .18, .045,
          '#aa986e',
          x, .925, 0,
          12, {}, false
        );

        C(
          .025, .025, .42,
          '#b9a375',
          x, 1.12, 0,
          8, {}, false
        );

        C(
          .10, .27, .20,
          '#7a9b83',
          x, 1.39, 0,
          16,
          lvEm('#5d8c6b', .15),
          false
        );

        C(
          .18, .18, .015,
          '#fff0c9',
          x, 1.289, 0,
          12,
          lvEm('#e0c08d', .4),
          false
        );
      }

      // 원본 책 위치.

      localNotebook(
        k, g,
        -1.20, .92, 0,
        '#8ca5b3',
        -.10
      );

      localNotebook(
        k, g,
        1.60, .92, 0,
        '#bd9c8f',
        .12
      );

      k.book(
        .62, .932, -.32,
        '#8ea78f',
        .27, .055, .36,
        -.16
      );

      k.book(
        .62, .985, -.32,
        '#d6b687',
        .24, .045, .32,
        .12
      );

      k.mug(
        -.55, .90, .35,
        '#e1d8c4',
        .80
      );
    }
  );

  obst(
    -17, 33,
    6, 1.8
  );

  // 원본 독서 좌석 위치 그대로.

  for (const s2 of LIB) {
    lvModel(
      s2.x, s2.z,
      k => {
        k.W(
          .50, .34, .50,
          '#b08b66',
          0, .20, 0,
          .035
        );

        k.F(
          .48, .13, .48,
          '#b2bca7',
          0, .435, 0,
          .045
        );

        for (const x of [-.17, .17]) {
          for (const z of [-.17, .17]) {
            k.B(
              .055, .08, .055,
              '#88684d',
              x, .04, z,
              {}, false
            );
          }
        }
      }
    );
  }

  lvLight(
    -17, 33,
    8, 6,
    '#ffe7b8',
    .16
  );

  // ==========================================================
  // M4-AE. 사내 편의점
  // ==========================================================

  // 제품 진열용 텍스처.
  // 같은 소품을 수십 개 생성하는 대신
  // 앞면에 상품 디자인을 표시.

  const retailTex = (
    key,
    color,
    title
  ) => {
    return A.canvas(
      'map_retail_' + key,
      128, 128,
      ctx => {
        ctx.fillStyle = color;
        ctx.fillRect(0, 0, 128, 128);

        ctx.fillStyle = 'rgba(255,255,255,.20)';
        ctx.fillRect(0, 0, 128, 15);

        ctx.fillStyle = '#f4e9d3';
        ctx.fillRect(10, 28, 108, 70);

        ctx.fillStyle = color;

        ctx.beginPath();
        ctx.arc(
          64, 63,
          23, 0, TAU
        );
        ctx.fill();

        ctx.fillStyle = '#ffffff';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = 'bold 17px sans-serif';
        ctx.fillText(title, 64, 63, 44);

        ctx.fillStyle = 'rgba(50,50,50,.23)';
        ctx.fillRect(22, 108, 84, 5);
      }
    );
  };

  const productColors = [
    '#c98280',
    '#dfbd75',
    '#86a8c4',
    '#8ab79a',
    '#d3a17c'
  ];

  const productNames = [
    'CHIP',
    'SNACK',
    'SODA',
    'TEA',
    'CAKE'
  ];

  // 기존 상품 진열대 2개.

  for (const z of [40.5, 43.5]) {
    lvModel(
      -18.5, z,
      (k, g) => {
        const { B, R, W } = k;

        R(
          7, .12, .80,
          '#b3c0c7',
          0, .06, 0,
          .025
        );

        B(
          7, 1.50, .065,
          '#ced8dc',
          0, .75, 0
        );

        for (const x of [-3.46, 3.46]) {
          R(
            .08, 1.50, .80,
            '#b7c5ca',
            x, .75, 0,
            .020
          );
        }

        for (const y of [.15, .62, 1.07, 1.50]) {
          R(
            6.94, .055, .77,
            '#eceee8',
            0, y, 0,
            .012
          );

          for (const side of [-1, 1]) {
            B(
              6.90, .035, .025,
              '#a4b4bc',
              0,
              y + .018,
              side * .39,
              {}, false
            );
          }
        }

        // 하단 두 줄의 상품.
        // 개별 상품은 단순 박스로 구현.

        for (const side of [-1, 1]) {
          for (let row = 0; row < 2; row++) {
            const y = .18 + row * .47;

            for (let i = 0; i < 14; i++) {
              const x = -3.10 + i * .45;
              const p = (i + row * 2) % 5;
              const h = .25 + (i % 3) * .035;

              B(
                .34, h, .26,
                productColors[p],
                x, y + h / 2,
                side * .19,
                {}, false
              );

              lvLocalPlane(
                g,
                .30,
                h - .025,
                retailTex(
                  p,
                  productColors[p],
                  productNames[p]
                ),
                x,
                y + h / 2,
                side * .325,
                0,
                side === 1 ? 0 : PI
              );
            }
          }
        }

        // 원본 상단 14개 상품.

        for (let i = 0; i < 14; i++) {
          const x =
            -3.10 + i * .45;

          const p = i % 5;

          R(
            .35, .30, .30,
            productColors[p],
            x, 1.62, 0,
            .018, {}, false
          );

          for (const side of [-1, 1]) {
            lvLocalPlane(
              g,
              .31, .25,
              retailTex(
                p,
                productColors[p],
                productNames[p]
              ),
              x, 1.62,
              side * .156,
              0,
              side === 1 ? 0 : PI
            );
          }
        }

        // 작은 가격표.
        // 실제 가격 및 상점 기능과 무관한 장식.

        for (const side of [-1, 1]) {
          for (let i = 0; i < 7; i++) {
            B(
              .20, .035, .009,
              '#e8e3cf',
              -2.8 + i * .90,
              1.065,
              side * .407,
              {}, false
            );
          }
        }
      }
    );

    obst(
      -18.5, z,
      7, .8
    );
  }

  // ==========================================================
  // M4-AF. 편의점 음료 냉장고
  // ==========================================================

  lvModel(
    -20, 47.4,
    (k, g) => {
      const { B, R, C } = k;

      // 원래 냉장고 정면 -Z.

      R(
        5, 2.0, .8,
        '#c8d2d8',
        0, 1.0, 0,
        .045
      );

      B(
        4.75, 1.65, .035,
        '#6c8793',
        0, 1.02, -.407
      );

      // 진열되는 음료.

      for (let row = 0; row < 3; row++) {
        const y = .52 + row * .47;

        B(
          4.63, .045, .17,
          '#c1cdd2',
          0, y - .23, -.43
        );

        for (let i = 0; i < 10; i++) {
          const x =
            -2 + i * .45;

          const c = [
            '#82bba3',
            '#d996a6',
            '#e0c67a',
            '#86b0d1'
          ][(i + row) % 4];

          C(
            .105, .115, .28,
            c,
            x, y, -.47,
            10, {}, false
          );

          C(
            .055, .065, .07,
            c,
            x, y + .16, -.47,
            8, {}, false
          );

          C(
            .063, .063, .028,
            '#e5e8e3',
            x, y + .205, -.47,
            8, {}, false
          );

          C(
            .112, .112, .12,
            '#f0e9d7',
            x, y, -.47,
            10, {}, false
          );
        }
      }

      // 3개의 유리문.

      for (let i = 0; i < 3; i++) {
        const x =
          -1.59 + i * 1.59;

        B(
          1.53, 1.62, .018,
          A.glass('#d0e9ee', .17),
          x, 1.05, -.61,
          {}, false
        );

        B(
          .045, 1.65, .055,
          '#adbdc6',
          x - .775, 1.05, -.62
        );

        R(
          .045, .48, .045,
          '#aebdc6',
          x + .64, 1.08, -.66,
          .012, {}, false
        );

        B(
          .025, 1.26, .005,
          '#effbff',
          x - .54, 1.09, -.625,
          {
            transparent: true,
            opacity: .32,
            depthWrite: false
          },
          false
        );
      }

      B(
        .045, 1.65, .055,
        '#adbdc6',
        2.365, 1.05, -.62
      );

      for (const y of [.24, 1.86]) {
        B(
          4.82, .065, .06,
          '#b2c0c7',
          0, y, -.62
        );
      }

      B(
        4.65, .035, .035,
        '#e2f1eb',
        0, 1.80, -.46,
        lvEm('#b2d9cd', .45),
        false
      );
    }
  );

  obst(
    -20, 47.4,
    5, .8
  );

  // ==========================================================
  // M4-AG. 편의점 계산대
  // ==========================================================

  lvModel(
    -12, 46.6,
    (k, g) => {
      const { B, R, W, panel } = k;

      R(
        2.6, 1.0, .8,
        '#87a8bc',
        0, .50, 0,
        .055
      );

      R(
        2.66, .075, .86,
        '#f1f0e7',
        0, 1.035, 0,
        .025
      );

      W(
        2.34, .70, .035,
        '#c8b08b',
        0, .53, -.409,
        .018
      );

      lvLocalPlane(
        g,
        1.70, .35,
        lvLabelTex(
          'store_counter',
          'WOLLU 24',
          '',
          '#c8b08b',
          '#526f78'
        ),
        0, .57, -.432,
        0, PI
      );

      // POS 단말기.

      R(
        .50, .40, .15,
        '#4a5a64',
        -.50, 1.28, 0,
        .035
      );

      panel(
        .43, .31,
        'desktop',
        -.50, 1.29, .08
      );

      R(
        .095, .15, .10,
        '#7b8e9a',
        -.50, 1.13, 0,
        .012
      );

      R(
        .40, .035, .28,
        '#889aa5',
        -.50, 1.08, 0,
        .018
      );

      // 바코드 리더 및 카드 단말기.

      R(
        .22, .13, .25,
        '#627684',
        .40, 1.14, -.12,
        .025
      );

      B(
        .16, .015, .12,
        '#b5d9cc',
        .40, 1.213, -.15,
        lvEm('#8abeaa', .25),
        false
      );

      B(
        .12, .015, .03,
        '#dce5e6',
        .40, 1.214, -.04,
        {}, false
      );

      R(
        .19, .045, .19,
        '#596973',
        .88, 1.10, .03,
        .012
      );

      B(
        .12, .008, .015,
        '#d68d8d',
        .88, 1.127, .03,
        lvEm('#bd6666', .30),
        false
      );
    }
  );

  obst(
    -12, 46.6,
    2.6, .8
  );

  // 편의점 창가 간이 식사 테이블.

  lvModel(
    -10.3, 41,
    k => {
      k.R(
        .80, .075, 1.6,
        '#e9e7dc',
        0, .965, 0,
        .035
      );

      for (const z of [-.63, .63]) {
        k.R(
          .12, .93, .15,
          '#91a0a7',
          0, .465, z,
          .018
        );

        k.B(
          .65, .065, .14,
          '#82929b',
          0, .035, z
        );
      }

      k.mug(
        .12, 1.01, -.38,
        '#c5d7c9',
        .8
      );

      lvFood(
        k,
        -.05, 1.01, .36,
        0, .8
      );
    }
  );

  obst(
    -10.3, 41,
    .8, 1.6
  );

  for (const s2 of STORESEAT) {
    stool(
      s2.x,
      s2.z,
      '#89a9c8'
    );
  }

  {
    const st = signMesh(
      'WOLLU 24',
      2.6, .7,
      '#2f55e4',
      '#fff'
    );

    st.position.set(
      -17, 2.2, 38.1
    );

    add(st);
  }

  lvLight(
    -17.5, 42,
    11, 8,
    '#f0f5ed',
    .11
  );

  // ==========================================================
  // M4-AH. 게임룸 — 아케이드 기기
  // ==========================================================

  for (const a of ARCADE) {
    // 원본 기기의 전면은 -X 방향.
    // 원래 폭 및 높이에 맞춘 스케일.

    lvFurn(
      'arcade',
      24.3, a.z,
      -PI / 2,
      [
        1.4,
        2.1 / 1.85,
        .88
      ]
    );

    stool(
      a.x,
      a.z,
      '#ce8995'
    );

    obst(
      24.3, a.z,
      1, 1.4
    );

    lvLight(
      a.x, a.z,
      2.4, 2.1,
      '#c8b9e7',
      .12
    );
  }

  // ==========================================================
  // M4-AI. 게임룸 — 탁구대
  // ==========================================================

  {
    // 원본 러그 위치 및 크기 유지.

    const r2 = new THREE.Mesh(
      new THREE.BoxGeometry(5, .02, 4),
      lvMat('#a889ba', {
        map: A.pattern('fabric', 5, 4)
      })
    );

    r2.position.set(
      15, .015, 23
    );

    r2.castShadow = false;
    r2.receiveShadow = true;

    add(r2);

    // 러그 테두리.

    lvModel(
      15, 23,
      k => {
        for (const z of [-1.94, 1.94]) {
          k.B(
            4.86, .008, .045,
            '#d8bfdc',
            0, .029, z,
            {}, false
          );
        }

        for (const x of [-2.44, 2.44]) {
          k.B(
            .045, .008, 3.88,
            '#d8bfdc',
            x, .029, 0,
            {}, false
          );
        }
      }
    );
  }

  lvFurn(
    'pingpong',
    15, 23,
    0,
    [2.7 / 2.8, 1, 1]
  );

  obst(
    15, 23,
    2.7, 1.5
  );

  // ==========================================================
  // M4-AJ. 게임룸 — 인형뽑기
  // ==========================================================

  lvFurn(
    'claw',
    11, 26.4,
    PI,
    [
      1.4 / 1.2,
      2.2 / 2.3,
      1.4 / 1.2
    ]
  );

  obst(
    11, 26.4,
    1.4, 1.4
  );

  // 게임룸 벽면 장식 네온.
  // 기존 이동 경로에는 충돌을 추가하지 않음.

  lvFurn(
    'neonbar',
    23.9, 26.9,
    -PI / 2,
    [.80, .85, .80]
  );

  lvLight(
    12, 25.5,
    3.2, 3.2,
    '#e6b2d3',
    .15
  );

  // ==========================================================
  // M4-AK. 안마 라운지
  // ==========================================================

  for (const m of MASSAGE) {
    // 원본 안마의자 등받이 +Z.
    // M1 모델의 등받이는 -Z이므로 PI 회전.

    lvFurn(
      'massage',
      m.x, m.z,
      PI,
      [.92, .92, .84]
    );

    obst(
      m.x, m.z + .2,
      1.3, 1.3
    );

    // 안마의자 주위 조명 데칼.

    lvLight(
      m.x, m.z,
      2.0, 2.4,
      '#e6d5ee',
      .14
    );
  }

  // ==========================================================
  // M4-AL. 발 마사지기
  // ==========================================================

  for (const f of FOOT) {
    lvModel(
      f.x, f.z + .8,
      k => {
        const { B, R, F, E } = k;

        R(
          .70, .25, .50,
          '#a39ab8',
          0, .125, 0,
          .065
        );

        R(
          .66, .095, .46,
          '#c2b9d2',
          0, .23, 0,
          .035
        );

        // 두 발을 넣는 패브릭 패드.

        for (const x of [-.165, .165]) {
          F(
            .27, .10, .33,
            '#817892',
            x, .295, .015,
            .035
          );

          F(
            .20, .045, .26,
            '#a99db8',
            x, .354, .015,
            .020
          );

          for (let i = 0; i < 3; i++) {
            E(
              .055, .012, .030,
              '#b7abc5',
              x,
              .380,
              -.065 + i * .065,
              {}, 6, false
            );
          }
        }

        // 작동 표시.

        R(
          .10, .025, .075,
          '#74748e',
          0, .296, -.19,
          .009, {}, false
        );

        B(
          .065, .008, .032,
          '#b7dbc8',
          0, .312, -.19,
          lvEm('#8bc4a6', .40),
          false
        );
      }
    );

    stool(
      f.x,
      f.z,
      '#a99abf'
    );
  }

  // ==========================================================
  // M4-AM. 안마 라운지 아로마 디퓨저
  // ==========================================================

  lvModel(
    21, 30.5,
    (k, g) => {
      const { B, R, C, E } = k;

      C(
        .20, .25, .60,
        '#e8e6de',
        0, .30, 0,
        16
      );

      C(
        .20, .20, .055,
        '#bfa9ca',
        0, .605, 0,
        16
      );

      E(
        .15, .15, .15,
        '#e1c7ed',
        0, .75, 0,
        {
          transparent: true,
          opacity: .58,
          depthWrite: false,
          ...lvEm('#b69bce', .18)
        },
        14, false
      );

      C(
        .045, .045, .02,
        '#8f8d9f',
        0, .89, 0,
        10, {}, false
      );

      // 하단 상태 표시 LED.

      const indicator = E(
        .025, .025, .012,
        '#c4e5d3',
        0, .16, .235,
        lvEm('#91c8ae', .45),
        8, false
      );

      // 정적인 반투명 아로마 효과.
      // 기존 엔진에 새 애니메이션 추가하지 않음.

      for (let i = 0; i < 4; i++) {
        E(
          .045 + i * .022,
          .060 + i * .018,
          .045 + i * .022,
          '#e9dfed',
          Math.sin(i * .8) * .065,
          .98 + i * .10,
          Math.cos(i * .7) * .025,
          {
            transparent: true,
            opacity: .17 - i * .025,
            depthWrite: false
          },
          8, false
        );
      }
    }
  );

  plant(
    24, 29.4,
    1
  );

  // 안마 라운지의 따뜻한 간접 조명.

  lvLight(
    18, 33,
    10, 7,
    '#e9d6f0',
    .12
  );

  // ==========================================================
  // PART M4 END
  // init3D 연결 경계
  // ==========================================================
  //
  // 여기까지 init3D 함수가 열린 상태.
  // 닫는 중괄호를 추가하지 말 것.
  //
  // 다음 M5는 원본 코드의 아래 위치부터 이어짐.
  //
  //   // ── 동관 ──
  //   for(const z of[0,16,32,48,64])
  //     cooler(27.4,z+.5);
  //
  // M5 작업 범위:
  //
  // 01. 동관 복도
  // 02. 코인 노래방
  // 03. 명상실
  // 04. 사내 카페
  // 05. 캡슐 수면실
  // 06. 서관 복도
  // 07. 실내 정원
  // 08. 보드게임 카페
  // 09. 밴드 합주실
  // 10. 사내 펫 카페
  // 11. 남관 및 업무 구역 2
  // 12. 사우나
  // 13. 모든 SHF 이동 처리
  // 14. annexFloor / roofFloor
  // 15. R3 객체 초기화
  // 16. themeProps 및 batchStatic
  // 17. layoutSeats / syncSeats / buildNav
  // 18. 마우스 및 터치 이벤트
  // 19. 카메라 및 렌더링 루프 연결
  // 20. init3D 최종 닫는 중괄호
  //
  // M5에서 재사용할 공용 변수 및 함수:
  //
  // wingFloor, eFloor, wFloor, sFloor,
  // ring, selRing, gl,
  // bench, lamp, cooler, chairAt, stool, shelfZ,
  // lvInsert, lvCurve, lvEm, lvLocalPlane, lvFood,
  // lvBenchModel, lvBookRowTex,
  // 그리고 M3의 모든 공용 도구.
  //
  // ==========================================================
  // 남은 파트: M5 (마지막)
  // ==========================================================