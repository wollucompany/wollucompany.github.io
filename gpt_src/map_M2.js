// ============================================================
// 월루 컴퍼니 MAP ART V2
// PART M2 — makeFurn2 전체 리디자인
// Three.js r128
// ============================================================
//
// 적용 방법:
// 기존 makeFurn2(t, add) 함수를 아래 코드로 통째로 교체.
// M1의 MAPART 및 makeFurn은 그대로 유지.
//
// 원본 map_src.js의 실제 makeFurn2 타입은 총 43종.
// 43종 전부 구현하며 기존 타입 이름과 시그니처 유지.
//
// - 기존 가구의 크기, 중심점, 방향 최대한 유지
// - 정면 기본 방향 +Z
// - 외부 이미지 및 추가 라이브러리 없음
// - M1의 재질 / 텍스처 / 병합 유틸 재사용
// - spin / bob / hov 애니메이션 데이터 보존
// - 작은 장식에는 그림자 비활성화
// - 실제 조명 대신 emissive 재질 사용
//
// 브라우저 실렌더링 및 맵 전체 25만 삼각형 제한 검증은
// init3D 교체 완료 후 필요.
// ============================================================

function makeFurn2(t, add) {
  const A = MAPART;
  const P = A.P;

  const PI = Math.PI;
  const TAU = PI * 2;

  const {
    B, R, C, E, T, K,
    W, F, rod,
    panel, handle, mug, book
  } = A.kit(add);

  const em = (c, intensity = .45) => ({
    emissive: new THREE.Color(c),
    emissiveIntensity: intensity
  });

  const fabric = {
    map: A.pattern('fabric', 2, 2)
  };

  const wood = {
    map: A.pattern('wood', 2, 2)
  };

  const stone = {
    map: A.pattern('stone', 2, 2)
  };

  const water = {
    map: A.pattern('water', 3, 3)
  };

  const gold = '#d9b66a';
  const darkGold = '#ad8747';
  const white = '#f6f3eb';
  const dark = '#353c46';
  const silver = '#b6c3cd';

  const pastel = [
    '#df8e99',
    '#eac774',
    '#8cbb9d',
    '#86afd4',
    '#b7a0d4',
    '#efe4ce'
  ];

  // ==========================================================
  // 공용 보조 함수
  // ==========================================================

  // 텍스처를 사용하는 평면.
  function texPlane(
    w, h, tex,
    x, y, z,
    options = {}
  ) {
    const {
      lit = false,
      receive = false,
      ...materialOptions
    } = options;

    const Mat = lit
      ? THREE.MeshBasicMaterial
      : THREE.MeshLambertMaterial;

    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      new Mat({
        map: tex,
        ...materialOptions
      })
    );

    m.position.set(x, y, z);
    m.castShadow = false;
    m.receiveShadow = receive;

    add(m);

    return m;
  }

  // 로컬 그룹 생성.
  // 위치를 이동하기 전에 내부 메시만 병합.
  function localGroup(build, x = 0, y = 0, z = 0, ry = 0) {
    const group = new THREE.Group();
    const k = A.kit(o => group.add(o));

    build(k, group);

    A.batch(group);

    group.position.set(x, y, z);
    group.rotation.y = ry;

    add(group);

    return group;
  }

  // 간판 / 제품 라벨용 CanvasTexture.
  function labelTex(
    key,
    title,
    subtitle = '',
    bg = '#344b56',
    fg = '#f7f3e9'
  ) {
    return A.canvas(
      'm2_label_' + key,
      512, 128,
      ctx => {
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, 512, 128);

        ctx.strokeStyle = fg;
        ctx.globalAlpha = .35;
        ctx.lineWidth = 3;
        ctx.strokeRect(10, 10, 492, 108);
        ctx.globalAlpha = 1;

        ctx.fillStyle = fg;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        ctx.font =
          'bold 44px Pretendard, "Malgun Gothic", sans-serif';

        ctx.fillText(
          title,
          256,
          subtitle ? 49 : 64,
          455
        );

        if (subtitle) {
          ctx.font =
            'bold 20px Pretendard, "Malgun Gothic", sans-serif';

          ctx.fillText(subtitle, 256, 93, 455);
        }
      }
    );
  }

  function label(
    w, h, key, title, subtitle,
    x, y, z,
    bg = '#344b56',
    fg = '#f7f3e9',
    lit = false
  ) {
    return texPlane(
      w, h,
      labelTex(key, title, subtitle, bg, fg),
      x, y, z,
      { lit }
    );
  }

  // 원통형 장식의 XY 정면 배치.
  function disk(
    radius, depth, color,
    x, y, z,
    seg = 16,
    options = {}
  ) {
    const m = C(
      radius, radius, depth,
      color,
      x, y, z,
      seg, options, false
    );

    m.rotation.x = PI / 2;

    return m;
  }

  // 수평 링.
  function ring(
    radius, tube, color,
    x, y, z,
    seg = 20,
    options = {}
  ) {
    const m = T(
      radius, tube, color,
      x, y, z,
      seg, options
    );

    m.rotation.x = PI / 2;

    return m;
  }

  // 작은 고무발.
  function feet(w, d, h = .07, y = .035, color = dark) {
    for (const x of [-w / 2, w / 2]) {
      for (const z of [-d / 2, d / 2]) {
        B(
          .095, h, .095,
          color,
          x, y, z,
          {}, false
        );
      }
    }
  }

  // 작은 식물 잎.
  function leaf(
    x, y, z,
    sx, sy, sz,
    color,
    rx = 0,
    ry = 0,
    rz = 0
  ) {
    const m = E(
      sx, sy, sz,
      color,
      x, y, z,
      {}, 10, false
    );

    m.rotation.set(rx, ry, rz);

    return m;
  }

  // 금속 프레임용 얇은 파이프.
  function pipe(a, b, r = .025, c = silver) {
    return rod(a, b, r, c, 8);
  }

  // 굽은 파이프 / 줄 / 로프.
  function curveTube(
    points,
    radius,
    color,
    segments = 12,
    radial = 5,
    options = {},
    cast = false
  ) {
    const path = new THREE.CatmullRomCurve3(
      points.map(p => new THREE.Vector3(...p))
    );

    const m = new THREE.Mesh(
      new THREE.TubeGeometry(
        path,
        segments,
        radius,
        radial,
        false
      ),
      M(color, options)
    );

    m.castShadow = cast;
    m.receiveShadow = true;

    add(m);

    return m;
  }

  // 표면에 배치하는 작은 버튼.
  function button(x, y, z, c = '#9ac8b0', size = .045) {
    R(
      size, size, .025,
      c,
      x, y, z,
      .008,
      {}, false
    );
  }

  // ==========================================================
  // 01. partition — 사무실 파티션
  // 원본 크기: 2.4 x 1.3
  // ==========================================================

  if (t === 'partition') {
    const frame = '#75838f';
    const cloth = '#a8b8bc';

    R(
      2.4, .87, .09,
      cloth,
      0, .46, 0,
      .025, fabric
    );

    // 하단 및 측면 프레임
    B(2.4, .065, .12, frame, 0, .065, 0);

    for (const x of [-1.17, 1.17]) {
      R(
        .065, 1.34, .12,
        frame,
        x, .67, 0,
        .016
      );

      R(
        .17, .065, .38,
        '#66727c',
        x, .035, 0,
        .015
      );
    }

    B(2.4, .055, .12, frame, 0, .9, 0);

    // 반투명 상단 유리
    B(
      2.28, .37, .045,
      A.glass('#c4e0e8', .30),
      0, 1.11, 0,
      {}, false
    );

    R(
      2.4, .055, .13,
      frame,
      0, 1.32, 0,
      .015
    );

    // 유리 반사선
    B(
      .026, .25, .006,
      '#effcff',
      -.98, 1.11, .027,
      {
        transparent: true,
        opacity: .35,
        depthWrite: false
      },
      false
    );

    // 메모 포켓 및 포스트잇
    R(
      .27, .22, .035,
      '#e8dcb6',
      -.69, .68, .065,
      .012, {}, false
    );

    B(
      .18, .012, .008,
      '#b6a57e',
      -.69, .73, .087,
      {}, false
    );

    B(
      .13, .012, .008,
      '#b6a57e',
      -.72, .685, .087,
      {}, false
    );
  }

  // ==========================================================
  // 02. bookshelf — 원목 책장
  // 원본 크기: 2.2 x 2.4 x .5
  // ==========================================================

  if (t === 'bookshelf') {
    const frame = P.walnut;
    const shelf = P.oakLight;

    W(
      2.2, 2.4, .065,
      '#8c6d54',
      0, 1.2, -.218,
      .018
    );

    for (const x of [-1.06, 1.06]) {
      W(
        .085, 2.4, .5,
        frame,
        x, 1.2, 0,
        .022
      );
    }

    W(2.2, .09, .52, frame, 0, 2.355, 0, .025);
    W(2.2, .08, .52, frame, 0, .06, 0, .025);

    for (let row = 0; row < 4; row++) {
      const y = .22 + row * .52;

      W(
        2.03, .055, .46,
        shelf,
        0, y, .018,
        .013
      );

      // 다양한 크기의 책등
      for (let i = 0; i < 9; i++) {
        const h = .29 + ((i * 7 + row * 3) % 5) * .032;
        const w = .14 + (i % 3) * .018;
        const x = -.89 + i * .22;

        const color =
          pastel[(i + row * 2) % pastel.length];

        B(
          w, h, .31,
          color,
          x, y + .028 + h / 2, .058,
          {}, false
        );

        // 책등의 제목 및 장식
        B(
          w * .58, .035, .008,
          '#eee5d3',
          x, y + h * .80, .218,
          {}, false
        );

        B(
          w * .82, .015, .008,
          '#c7b9a3',
          x, y + .09, .219,
          {}, false
        );

        B(
          w * .65, h * .91, .012,
          '#f2eada',
          x, y + .028 + h / 2, -.098,
          {}, false
        );
      }
    }

    // 하단 걸레받이
    R(
      2.12, .12, .43,
      P.walnutDark,
      0, .12, .015,
      .018
    );
  }

  // ==========================================================
  // 03. locker — 4연 철제 사물함
  // ==========================================================

  if (t === 'locker') {
    const colors = [
      '#a7b7c3',
      '#9eafb9',
      '#a9b9c6',
      '#9dafbb'
    ];

    for (let i = 0; i < 4; i++) {
      const x = -.84 + i * .56;

      R(
        .55, 1.96, .55,
        '#8797a4',
        x, 1.02, 0,
        .028
      );

      R(
        .51, 1.86, .055,
        colors[i],
        x, 1.04, .288,
        .022
      );

      // 환기구
      for (let row = 0; row < 4; row++) {
        B(
          .30, .023, .008,
          '#637580',
          x, 1.74 + row * .045, .32,
          {}, false
        );

        B(
          .26, .008, .008,
          '#c8d4db',
          x, 1.725 + row * .045, .325,
          {}, false
        );
      }

      // 번호표
      R(
        .21, .12, .018,
        '#e6eaeb',
        x, 1.54, .324,
        .012, {}, false
      );

      label(
        .16, .075,
        'locker_' + i,
        '0' + (i + 1),
        '',
        x, 1.54, .335,
        '#e6eaeb',
        '#62717f'
      );

      handle(
        x + .14, 1.10, .326,
        .19,
        '#586774',
        true
      );

      disk(
        .025, .015,
        '#e2e7e7',
        x + .14, .94, .334,
        10
      );

      // 하단 통풍구
      for (let j = 0; j < 3; j++) {
        B(
          .28, .018, .008,
          '#6d818c',
          x, .22 + j * .045, .32,
          {}, false
        );
      }

      for (const y of [.35, 1.67]) {
        B(
          .025, .10, .045,
          '#748893',
          x - .245, y, .30,
          {}, false
        );
      }
    }

    R(
      2.23, .08, .51,
      '#647580',
      0, .04, 0,
      .018
    );
  }

  // ==========================================================
  // 04. printer — 복합기
  // ==========================================================

  if (t === 'printer') {
    feet(.72, .57);

    R(
      1, .78, .8,
      '#dfe5e8',
      0, .46, 0,
      .065
    );

    R(
      .94, .20, .74,
      '#bac7d0',
      0, .88, 0,
      .045
    );

    R(
      .93, .15, .72,
      '#f0f3f3',
      0, 1.035, 0,
      .045
    );

    // 스캐너 덮개
    R(
      .76, .035, .59,
      '#cad5dc',
      -.035, 1.125, -.035,
      .016
    );

    B(
      .57, .018, .43,
      '#809eae',
      -.04, 1.15, -.04,
      {}, false
    );

    // 출력구
    R(
      .78, .23, .045,
      '#3c4852',
      0, .71, .407,
      .035
    );

    B(
      .72, .045, .23,
      '#8b9aa5',
      0, .61, .47
    );

    const paper = B(
      .54, .012, .23,
      '#ffffff',
      -.03, .644, .48,
      {}, false
    );

    paper.rotation.x = -.06;

    for (let i = 0; i < 4; i++) {
      B(
        .32 - i * .045,
        .005, .013,
        '#b5c1ca',
        -.08, .653, .42 + i * .038,
        {}, false
      );
    }

    // 하단 용지 서랍
    for (let i = 0; i < 2; i++) {
      R(
        .88, .19, .045,
        '#e8edef',
        0, .23 + i * .22, .414,
        .023
      );

      R(
        .35, .045, .012,
        '#9faeb9',
        0, .28 + i * .22, .441,
        .012, {}, false
      );
    }

    // 조작부
    R(
      .29, .16, .11,
      dark,
      .30, .91, .38,
      .025
    );

    R(
      .20, .085, .018,
      '#a3dcc1',
      .30, .95, .445,
      .012,
      em('#75bd99', .35),
      false
    );

    for (let i = 0; i < 3; i++) {
      button(
        .23 + i * .07,
        .868,
        .445,
        i === 2 ? '#7fbc9b' : '#d7dfe3',
        .034
      );
    }
  }

  // ==========================================================
  // 05. standdesk — 스탠딩 데스크
  // ==========================================================

  if (t === 'standdesk') {
    W(
      1.8, .075, .9,
      '#dfc29e',
      0, 1.15, 0,
      .025
    );

    for (const x of [-.75, .75]) {
      R(
        .11, .66, .15,
        '#596672',
        x, .38, 0,
        .022
      );

      R(
        .075, .56, .105,
        '#a5b3bd',
        x, .86, 0,
        .016
      );

      R(
        .17, .08, .73,
        '#596672',
        x, .045, 0,
        .025
      );

      R(
        .19, .055, .18,
        '#82949f',
        x, 1.10, 0,
        .013
      );
    }

    B(
      1.46, .075, .08,
      '#596672',
      0, .98, -.16
    );

    // 모니터
    R(
      .76, .49, .075,
      '#38434c',
      0, 1.48, -.25,
      .035
    );

    panel(
      .68, .40,
      'desktop',
      0, 1.48, -.209
    );

    R(
      .095, .24, .09,
      '#778791',
      0, 1.29, -.29,
      .016
    );

    R(
      .35, .035, .25,
      '#687983',
      0, 1.205, -.24,
      .014
    );

    // 키보드
    R(
      .61, .045, .22,
      '#e4e9eb',
      0, 1.218, .15,
      .015
    );

    for (let r = 0; r < 3; r++) {
      for (let i = 0; i < 10; i++) {
        B(
          .045, .012, .045,
          '#aebcc5',
          -.25 + i * .055,
          1.248,
          .085 + r * .055,
          {}, false
        );
      }
    }

    E(
      .054, .029, .084,
      '#d4dce1',
      .49, 1.227, .17,
      {}, 10, false
    );

    // 높이 조절기
    R(
      .22, .065, .095,
      '#414c55',
      .67, 1.075, .38,
      .015
    );

    button(.62, 1.075, .435, '#a4d2bd', .035);
    button(.71, 1.075, .435, '#d6dee3', .035);

    book(-.62, 1.215, .11, '#8ca9b6', .26, .05, .34, .13);
    mug(.65, 1.19, -.20, '#e5c18d', .85);
  }

  // ==========================================================
  // 06. projector — 이동식 프로젝터 스크린
  // ==========================================================

  if (t === 'projector') {
    R(
      3.2, 1.90, .045,
      '#e7e8e4',
      0, 1.9, 0,
      .012
    );

    B(
      3.10, 1.80, .015,
      '#fafaf5',
      0, 1.9, .028,
      {}, false
    );

    panel(
      2.96, 1.68,
      'meeting',
      0, 1.9, .039,
      false, false
    );

    R(
      3.3, .13, .145,
      '#535e67',
      0, 2.9, 0,
      .035
    );

    R(
      3.22, .065, .075,
      '#5a646d',
      0, .95, .015,
      .015
    );

    for (const x of [-1.5, 1.5]) {
      C(.032, .039, 2.87, '#87949e', x, 1.435, -.025, 10);

      R(
        .075, .075, .70,
        '#555f69',
        x, .045, 0,
        .02
      );

      C(
        .055, .055, .12,
        '#66737c',
        x, .67, -.025,
        10, {}, false
      );

      for (const z of [-.28, .28]) {
        R(
          .10, .05, .10,
          '#414b54',
          x, .025, z,
          .015, {}, false
        );
      }
    }

    // 스크린 하단 손잡이
    R(
      .19, .045, .06,
      '#727e87',
      0, .907, .016,
      .014, {}, false
    );
  }

  // ==========================================================
  // 07. cactus — 화분 선인장
  // ==========================================================

  if (t === 'cactus') {
    const pot = '#c98d70';
    const cactus = '#629775';

    C(.30, .24, .36, pot, 0, .18, 0, 16);
    C(.33, .31, .075, '#dba58a', 0, .36, 0, 16);
    C(.275, .275, .018, P.soil, 0, .409, 0, 16);

    C(.18, .195, .88, cactus, 0, .85, 0, 12);

    E(
      .18, .20, .18,
      cactus,
      0, 1.29, 0,
      {}, 12
    );

    // 선인장 세로 골
    for (let i = 0; i < 8; i++) {
      const a = i * TAU / 8;

      E(
        .032, .42, .032,
        '#7eaf84',
        Math.cos(a) * .17,
        .85,
        Math.sin(a) * .17,
        {}, 8, false
      );
    }

    curveTube(
      [
        [.08, .78, 0],
        [.27, .81, 0],
        [.36, .96, 0],
        [.36, 1.12, 0]
      ],
      .085,
      '#659d73',
      10, 8
    );

    E(.085, .09, .085, '#659d73', .36, 1.12, 0, {}, 10, false);

    curveTube(
      [
        [-.08, .62, 0],
        [-.23, .68, 0],
        [-.27, .83, 0]
      ],
      .07,
      '#70a77d',
      8, 7
    );

    E(.07, .08, .07, '#70a77d', -.27, .83, 0, {}, 10, false);

    // 작고 둥근 꽃
    for (let i = 0; i < 5; i++) {
      const a = i * TAU / 5;

      E(
        .045, .027, .048,
        '#e69db3',
        Math.cos(a) * .042,
        1.475,
        Math.sin(a) * .042,
        {}, 8, false
      );
    }

    E(.034, .03, .034, '#e8c66b', 0, 1.50, 0, {}, 8, false);

    // 화분의 작은 자갈
    for (let i = 0; i < 7; i++) {
      const a = i * TAU / 7;

      E(
        .033, .018, .027,
        '#d8c9b0',
        Math.cos(a) * .235,
        .42,
        Math.sin(a) * .235,
        {}, 6, false
      );
    }
  }

  // ==========================================================
  // 08. bonsai — 미니 분재
  // ==========================================================

  if (t === 'bonsai') {
    R(
      .9, .23, .50,
      '#465461',
      0, .145, 0,
      .055
    );

    R(
      .95, .075, .55,
      '#62727c',
      0, .25, 0,
      .025
    );

    B(
      .81, .022, .41,
      P.soil,
      0, .29, 0,
      { map: A.pattern('gravel', 1, 1) },
      false
    );

    for (const x of [-.32, .32]) {
      B(
        .12, .04, .32,
        '#39444d',
        x, .025, 0,
        {}, false
      );
    }

    // 굽은 원목 줄기
    curveTube(
      [
        [.06, .27, 0],
        [-.06, .43, .02],
        [.035, .58, 0],
        [-.12, .79, -.03]
      ],
      .065,
      '#826348',
      12, 7
    );

    pipe(
      [.015, .54, 0],
      [.27, .73, .02],
      .032,
      '#826348'
    );

    pipe(
      [-.08, .69, 0],
      [-.32, .82, 0],
      .025,
      '#826348'
    );

    const crowns = [
      [-.30, .83, 0, .29, .15, .22],
      [-.15, .99, -.04, .25, .15, .22],
      [.25, .78, .015, .27, .14, .21],
      [.09, .90, .05, .20, .13, .18]
    ];

    for (let i = 0; i < crowns.length; i++) {
      const [x, y, z, sx, sy, sz] = crowns[i];

      E(
        sx, sy, sz,
        ['#4e8059', '#78a86e', '#619361', '#8ab47a'][i],
        x, y, z,
        {}, 12, false
      );
    }

    // 이끼와 장식 돌
    E(.16, .035, .11, '#76976b', -.22, .31, .05, {}, 8, false);
    E(.075, .044, .06, '#bbb3a2', .30, .325, -.08, {}, 8, false);
    E(.045, .029, .05, '#d3c8b5', .20, .315, .10, {}, 8, false);
  }

  // ==========================================================
  // 09. flowerbed — 꽃 화단
  // ==========================================================

  if (t === 'flowerbed') {
    W(
      2.4, .31, 1,
      P.oak,
      0, .17, 0,
      .045
    );

    B(
      2.26, .035, .86,
      P.soil,
      0, .343, 0,
      { map: A.pattern('gravel', 3, 2) },
      false
    );

    for (const z of [-.47, .47]) {
      W(
        2.4, .075, .09,
        P.oakLight,
        0, .35, z,
        .018
      );
    }

    for (const x of [-1.15, 1.15]) {
      W(
        .10, .075, .92,
        P.oakLight,
        x, .35, 0,
        .018
      );
    }

    // 화단 판재 이음새
    for (const z of [-.505, .505]) {
      B(
        2.27, .014, .012,
        '#967555',
        0, .16, z,
        {}, false
      );
    }

    const colors = [
      '#e5a0b1',
      '#e7c46d',
      '#b9a2d7',
      '#f4e8d6'
    ];

    for (let i = 0; i < 14; i++) {
      const x = -1 + (i % 7) * .33;
      const z = -.25 + Math.floor(i / 7) * .5;

      const h = .15 + (i % 3) * .045;
      const y = .36 + h;

      C(
        .012, .016, h,
        '#5b9868',
        x, .35 + h / 2, z,
        6, {}, false
      );

      leaf(
        x + .055, .41, z,
        .07, .022, .035,
        '#75aa79',
        0, .3, .5
      );

      leaf(
        x - .055, .43, z,
        .065, .022, .035,
        '#558d64',
        0, -.2, -.5
      );

      for (let j = 0; j < 5; j++) {
        const a = j * TAU / 5;

        E(
          .045, .025, .045,
          colors[i % 4],
          x + Math.cos(a) * .053,
          y,
          z + Math.sin(a) * .053,
          {}, 6, false
        );
      }

      E(
        .035, .03, .035,
        '#e1b65f',
        x, y + .015, z,
        {}, 8, false
      );
    }
  }

  // ==========================================================
  // 10. palm — 실내 야자수
  // ==========================================================

  if (t === 'palm') {
    C(.50, .39, .58, '#bfa28d', 0, .29, 0, 16);
    C(.53, .50, .09, '#d3b8a2', 0, .56, 0, 16);
    C(.44, .44, .025, P.soil, 0, .615, 0, 16);

    const trunkPoints = [];

    for (let i = 0; i <= 6; i++) {
      trunkPoints.push([
        Math.sin(i * .43) * .13,
        .60 + i * .47,
        Math.sin(i * .3) * .06
      ]);
    }

    for (let i = 0; i < 6; i++) {
      const a = trunkPoints[i];
      const b = trunkPoints[i + 1];

      pipe(
        a, b,
        .135 - i * .012,
        '#a48358'
      );

      const band = ring(
        .138 - i * .012,
        .016,
        '#806744',
        b[0], b[1] - .03, b[2],
        12
      );

      band.castShadow = false;
    }

    const top = trunkPoints[6];

    E(
      .24, .20, .23,
      '#658953',
      top[0], top[1], top[2],
      {}, 12, false
    );

    // 활 모양의 야자 잎.
    // 잎 하나당 작은 분할 표면 사용.
    for (let i = 0; i < 7; i++) {
      const a = i * TAU / 7;
      const len = 1.42 + (i % 3) * .13;

      const positions = [];
      const uvs = [];
      const indices = [];

      const steps = 8;

      for (let j = 0; j <= steps; j++) {
        const u = j / steps;

        const x = top[0] + Math.cos(a) * len * u;
        const z = top[2] + Math.sin(a) * len * u;

        const y =
          top[1] +
          Math.sin(u * PI) * .50 -
          u * u * .55;

        const width =
          Math.pow(Math.sin(u * PI), .7) * .27;

        for (const side of [-1, 0, 1]) {
          positions.push(
            x + Math.sin(a) * width * side,
            y - Math.abs(side) * width * .24,
            z - Math.cos(a) * width * side
          );

          uvs.push((side + 1) / 2, u);
        }
      }

      for (let j = 0; j < steps; j++) {
        const k = j * 3;

        for (let s = 0; s < 2; s++) {
          indices.push(
            k + s,
            k + s + 3,
            k + s + 1,
            k + s + 1,
            k + s + 3,
            k + s + 4
          );
        }
      }

      const geo = new THREE.BufferGeometry();

      geo.setAttribute(
        'position',
        new THREE.Float32BufferAttribute(positions, 3)
      );

      geo.setAttribute(
        'uv',
        new THREE.Float32BufferAttribute(uvs, 2)
      );

      geo.setIndex(indices);
      geo.computeVertexNormals();

      const m = new THREE.Mesh(
        geo,
        M(
          ['#51865c', '#6a9c68', '#80ad73'][i % 3],
          { side: THREE.DoubleSide }
        )
      );

      m.castShadow = true;
      m.receiveShadow = true;

      add(m);

      // 중앙 잎맥
      const pts = [];

      for (let j = 0; j <= 6; j++) {
        const u = j / 6;

        pts.push([
          top[0] + Math.cos(a) * len * u,
          top[1] + Math.sin(u * PI) * .50 - u * u * .55 + .015,
          top[2] + Math.sin(a) * len * u
        ]);
      }

      curveTube(
        pts,
        .012,
        '#a0bd7b',
        10, 4
      );
    }
  }

  // ==========================================================
  // 11. bamboo — 대나무 장식
  // ==========================================================

  if (t === 'bamboo') {
    W(
      2.0, .22, .65,
      '#bd9c77',
      0, .11, .12,
      .035
    );

    B(
      1.84, .025, .50,
      '#625140',
      0, .232, .12,
      {}, false
    );

    for (let i = 0; i < 7; i++) {
      const h = 2.5 + (i % 3) * .6;
      const x = -.8 + i * .27;
      const z = (i % 2) * .3;

      const radius = .055 + (i % 3) * .006;

      C(
        radius, radius * 1.12,
        h - .2,
        ['#7ea75d', '#91b66b', '#729b52'][i % 3],
        x, h / 2 + .1, z,
        9
      );

      // 마디
      for (let y = .54; y < h; y += .43) {
        C(
          radius + .012,
          radius + .012,
          .035,
          '#a7be7b',
          x, y, z,
          9, {}, false
        );
      }

      for (let j = 0; j < 3; j++) {
        const a = i * 1.2 + j * 2.1;
        const y = h - .15 - j * .43;

        const dx = Math.cos(a) * .22;
        const dz = Math.sin(a) * .22;

        pipe(
          [x, y - .10, z],
          [x + dx, y + .035, z + dz],
          .012, '#739a56'
        );

        leaf(
          x + dx, y + .055, z + dz,
          .075, .026, .25,
          '#84ae70',
          .25, a, .35
        );

        leaf(
          x + dx * 1.4, y + .11, z + dz * 1.4,
          .06, .023, .20,
          '#628e52',
          -.2, a + .55, -.35
        );
      }
    }
  }

  // ==========================================================
  // 12. clock — 대형 스탠드 시계
  // ==========================================================

  if (t === 'clock') {
    C(.29, .34, .075, dark, 0, .038, -.08, 16);
    C(.038, .044, 2.16, '#82909b', 0, 1.10, -.08, 10);

    disk(.70, .10, '#64737f', 0, 2.2, 0, 32);
    disk(.65, .035, '#f7f1e4', 0, 2.2, .062, 32);

    T(
      .685, .032,
      '#a6b4bf',
      0, 2.2, .067,
      32
    );

    const clockTex = A.canvas(
      'm2_clockface',
      256, 256,
      ctx => {
        ctx.fillStyle = '#f8f3e7';
        ctx.fillRect(0, 0, 256, 256);

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.font = 'bold 21px sans-serif';
        ctx.fillStyle = '#47525c';

        for (let i = 1; i <= 12; i++) {
          const a = i / 12 * TAU - PI / 2;

          ctx.fillText(
            String(i),
            128 + Math.cos(a) * 90,
            128 + Math.sin(a) * 90
          );
        }

        for (let i = 0; i < 60; i++) {
          const a = i * TAU / 60;

          ctx.strokeStyle = i % 5
            ? '#a9b3ba'
            : '#64717a';

          ctx.lineWidth = i % 5 ? 1 : 3;

          ctx.beginPath();
          ctx.moveTo(
            128 + Math.cos(a) * 111,
            128 + Math.sin(a) * 111
          );

          const r = i % 5 ? 116 : 118;

          ctx.lineTo(
            128 + Math.cos(a) * r,
            128 + Math.sin(a) * r
          );

          ctx.stroke();
        }

        ctx.font = 'bold 11px sans-serif';
        ctx.fillStyle = '#98a2a8';
        ctx.fillText('WOLLU', 128, 165);
      }
    );

    const clockFace = new THREE.Mesh(
      new THREE.CircleGeometry(.64, 32),
      new THREE.MeshLambertMaterial({
        map: clockTex
      })
    );

    clockFace.position.set(0, 2.2, .082);
    clockFace.castShadow = false;

    add(clockFace);

    // 10시 10분
    function hand(len, width, angle, c, z) {
      const m = R(
        width, len, .018,
        c,
        -Math.sin(angle) * len / 2,
        2.2 + Math.cos(angle) * len / 2,
        z,
        width * .35,
        {}, false
      );

      m.rotation.z = angle;
    }

    hand(.30, .055, PI / 3, '#45505a', .103);
    hand(.46, .035, -PI / 3, '#45505a', .115);
    hand(.51, .014, -PI * .8, '#c77d7c', .128);

    disk(.045, .025, '#aa935e', 0, 2.2, .142, 14);
  }

  // ==========================================================
  // 13. globe — 회전하는 지구본
  // ==========================================================

  if (t === 'globe') {
    C(.29, .39, .10, P.walnut, 0, .05, 0, 20, wood);
    C(.055, .075, .86, gold, 0, .52, 0, 12);
    C(.13, .10, .09, darkGold, 0, .94, 0, 14);

    // 교육용 장식 지구본 텍스처.
    // 저폴리 스타일의 단순화한 대륙 모양.
    const globeTex = A.canvas(
      'm2_globe_world',
      512, 256,
      ctx => {
        ctx.fillStyle = '#85b2ce';
        ctx.fillRect(0, 0, 512, 256);

        const land = [
          [
            [24, 49], [51, 28], [87, 35],
            [110, 52], [130, 68], [118, 87],
            [93, 95], [85, 119], [65, 101],
            [48, 82], [26, 73]
          ],
          [
            [86, 119], [112, 113], [132, 134],
            [128, 158], [115, 183], [102, 218],
            [91, 198], [95, 172], [80, 149]
          ],
          [
            [160, 31], [176, 18], [192, 29],
            [185, 54], [170, 67], [155, 47]
          ],
          [
            [237, 61], [263, 44], [290, 51],
            [322, 29], [355, 35], [378, 47],
            [415, 41], [450, 64], [444, 91],
            [420, 107], [404, 128], [377, 115],
            [361, 139], [344, 115], [313, 103],
            [294, 84], [268, 96], [250, 81]
          ],
          [
            [245, 97], [274, 91], [298, 109],
            [304, 134], [280, 164], [267, 196],
            [250, 174], [231, 142], [228, 115]
          ],
          [
            [395, 169], [426, 153], [457, 174],
            [463, 198], [437, 216], [408, 207],
            [389, 190]
          ],
          [
            [363, 140], [384, 145], [401, 154],
            [417, 148], [428, 158], [402, 166],
            [377, 158]
          ]
        ];

        ctx.fillStyle = '#a2c596';

        for (const poly of land) {
          ctx.beginPath();
          ctx.moveTo(poly[0][0], poly[0][1]);

          for (let i = 1; i < poly.length; i++) {
            ctx.lineTo(poly[i][0], poly[i][1]);
          }

          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = '#86ac81';
          ctx.lineWidth = 2;
          ctx.stroke();
        }

        ctx.fillStyle = '#e4e8dd';

        ctx.beginPath();
        ctx.moveTo(0, 238);

        for (let x = 0; x <= 512; x += 16) {
          ctx.lineTo(x, 237 + Math.sin(x * .035) * 5);
        }

        ctx.lineTo(512, 256);
        ctx.lineTo(0, 256);
        ctx.closePath();
        ctx.fill();

        // 위도 / 경도
        ctx.strokeStyle = 'rgba(255,255,255,.23)';
        ctx.lineWidth = 1;

        for (let x = 0; x <= 512; x += 42.6667) {
          ctx.beginPath();
          ctx.moveTo(x, 0);
          ctx.lineTo(x, 256);
          ctx.stroke();
        }

        for (let y = 0; y <= 256; y += 32) {
          ctx.beginPath();
          ctx.moveTo(0, y);
          ctx.lineTo(512, y);
          ctx.stroke();
        }
      }
    );

    // 원래 spin 애니메이션은 지구본 메시 자체에 적용.
    const globe = E(
      .42, .42, .42,
      '#ffffff',
      0, 1.2, 0,
      { map: globeTex },
      24
    );

    globe.userData.spin = 1;

    // 황동 자오선 프레임
    const meridian = T(
      .485, .022,
      gold,
      0, 1.2, 0,
      28
    );

    meridian.rotation.z = -.35;

    for (const side of [-1, 1]) {
      E(
        .045, .045, .045,
        darkGold,
        side * .155,
        1.2 + side * .425,
        0,
        {}, 10, false
      );
    }
  }

  // ==========================================================
  // 14. painting — 풍경화 액자
  // ==========================================================

  if (t === 'painting') {
    R(
      2.2, 1.6, .10,
      '#967349',
      0, 1.9, 0,
      .035
    );

    R(
      2.12, 1.52, .035,
      '#d5b47b',
      0, 1.9, .065,
      .025
    );

    B(
      2.01, 1.41, .018,
      '#eee3cb',
      0, 1.9, .088,
      {}, false
    );

    const tex = A.canvas(
      'm2_painting_landscape',
      512, 384,
      (ctx, w, h, random) => {
        const sky = ctx.createLinearGradient(0, 0, 0, 384);

        sky.addColorStop(0, '#8daac2');
        sky.addColorStop(.7, '#e3c2a2');
        sky.addColorStop(1, '#e7d6b5');

        ctx.fillStyle = sky;
        ctx.fillRect(0, 0, w, h);

        ctx.fillStyle = '#f6e0a9';
        ctx.beginPath();
        ctx.arc(358, 105, 43, 0, TAU);
        ctx.fill();

        const hills = [
          '#b5b6ad',
          '#8fa6a1',
          '#72928a',
          '#507d6a'
        ];

        for (let j = 0; j < hills.length; j++) {
          ctx.fillStyle = hills[j];

          ctx.beginPath();
          ctx.moveTo(0, h);

          for (let x = 0; x <= w; x += 16) {
            ctx.lineTo(
              x,
              175 + j * 38 +
              Math.sin(x * .012 + j * 2) * 36 +
              Math.cos(x * .025 + j) * 14
            );
          }

          ctx.lineTo(w, h);
          ctx.closePath();
          ctx.fill();
        }

        // 호수
        ctx.fillStyle = '#8aaea8';
        ctx.beginPath();
        ctx.moveTo(160, 280);
        ctx.bezierCurveTo(290, 250, 340, 307, 512, 286);
        ctx.lineTo(512, 384);
        ctx.lineTo(30, 384);
        ctx.bezierCurveTo(120, 346, 190, 307, 160, 280);
        ctx.fill();

        for (let i = 0; i < 65; i++) {
          const x = 180 + random() * 332;
          const y = 295 + random() * 85;

          ctx.fillStyle = 'rgba(255,248,221,.25)';
          ctx.fillRect(x, y, 10 + random() * 25, 1);
        }

        // 작은 나무 실루엣
        for (let i = 0; i < 14; i++) {
          const x = i * 25;
          const y = 310 + random() * 20;
          const ht = 25 + random() * 40;

          ctx.fillStyle = '#456e5c';

          ctx.beginPath();
          ctx.moveTo(x, y - ht);
          ctx.lineTo(x - ht * .22, y);
          ctx.lineTo(x + ht * .22, y);
          ctx.closePath();
          ctx.fill();
        }

        // 종이 질감
        for (let i = 0; i < 1600; i++) {
          ctx.fillStyle = i % 2
            ? 'rgba(255,255,255,.06)'
            : 'rgba(40,30,20,.04)';

          ctx.fillRect(
            random() * w,
            random() * h,
            2, 1
          );
        }
      }
    );

    texPlane(
      1.87, 1.27,
      tex,
      0, 1.9, .102
    );

    // 모서리 장식
    for (const x of [-1.01, 1.01]) {
      for (const y of [1.19, 2.61]) {
        R(
          .10, .10, .035,
          '#e0c48e',
          x, y, .084,
          .018, {}, false
        );
      }
    }
  }

  // ==========================================================
  // 15. trophy — 유리 트로피 진열장
  // ==========================================================

  if (t === 'trophy') {
    const frame = '#795b45';

    W(1.8, .10, .6, frame, 0, .06, 0, .025);
    W(1.8, .10, .6, frame, 0, 2.15, 0, .025);
    W(1.8, 2.10, .075, frame, 0, 1.10, -.263, .025);

    for (const x of [-.855, .855]) {
      W(
        .09, 2.12, .6,
        frame,
        x, 1.1, 0,
        .02
      );
    }

    for (const y of [.25, 1.13]) {
      W(
        1.61, .065, .49,
        '#c4a581',
        0, y, .025,
        .018
      );
    }

    function cup(x, y, scale, color) {
      localGroup(k => {
        k.R(
          .24, .10, .21,
          '#574b43',
          0, .05, 0,
          .018
        );

        k.C(
          .10, .12, .045,
          color,
          0, .123, 0,
          12, {}, false
        );

        k.C(
          .035, .06, .16,
          color,
          0, .217, 0,
          10, {}, false
        );

        k.C(
          .14, .065, .21,
          color,
          0, .39, 0,
          14, {}, false
        );

        const rim = k.T(
          .136, .015,
          color,
          0, .50, 0,
          16
        );

        rim.rotation.x = PI / 2;
        rim.castShadow = false;

        k.C(
          .116, .116, .018,
          '#80673f',
          0, .486, 0,
          14, {}, false
        );

        for (const s of [-1, 1]) {
          const h = k.T(
            .084, .015,
            color,
            s * .145, .401, 0,
            12
          );

          h.scale.y = 1.15;
          h.castShadow = false;
        }

        k.B(
          .14, .04, .009,
          '#dbc48c',
          0, .06, .111,
          {}, false
        );
      }, x, y, .03).scale.setScalar(scale);
    }

    for (let i = 0; i < 6; i++) {
      cup(
        -.54 + (i % 3) * .54,
        .285 + Math.floor(i / 3) * .88,
        [.84, 1.08, .94][i % 3],
        ['#d9b56b', '#c2cbd1', '#b88e62'][i % 3]
      );
    }

    // 전면 유리문
    B(
      1.61, 1.99, .022,
      A.glass('#d0e6ed', .16),
      0, 1.11, .306,
      {}, false
    );

    B(
      .035, 2.0, .048,
      '#afbac3',
      0, 1.11, .323,
      {}, false
    );

    for (const x of [-.07, .07]) {
      handle(x, 1.16, .33, .18, silver, true);
    }

    // 내부 전시 조명
    B(
      1.48, .018, .07,
      '#fff1c5',
      0, 2.085, .15,
      em('#d8b875', .40),
      false
    );
  }

  // ==========================================================
  // 16. bust — 석고 흉상
  // ==========================================================

  if (t === 'bust') {
    const marble = '#e6e3dc';

    R(
      .70, .12, .70,
      '#c5c2bb',
      0, .06, 0,
      .025
    );

    R(
      .62, .98, .62,
      '#d9d6ce',
      0, .60, 0,
      .045, stone
    );

    R(
      .73, .12, .73,
      marble,
      0, 1.15, 0,
      .025
    );

    // 어깨와 가슴
    E(
      .36, .18, .22,
      marble,
      0, 1.34, 0,
      {}, 14
    );

    E(
      .23, .21, .19,
      marble,
      0, 1.47, 0,
      {}, 12
    );

    C(.115, .16, .22, marble, 0, 1.53, 0, 12);

    // 머리
    E(
      .305, .35, .275,
      '#eeeae1',
      0, 1.82, .015,
      {}, 18
    );

    // 귀
    for (const x of [-.285, .285]) {
      E(
        .06, .095, .055,
        marble,
        x, 1.80, 0,
        {}, 10, false
      );
    }

    // 돌로 조각된 헤어 형태
    E(
      .305, .16, .265,
      '#d8d5ce',
      0, 2.045, -.045,
      {}, 14
    );

    for (let i = 0; i < 5; i++) {
      const m = E(
        .085, .13, .10,
        '#dedbd3',
        -.19 + i * .095,
        2.055 - Math.abs(i - 2) * .025,
        .13,
        {}, 10, false
      );

      m.rotation.z = -.4;
    }

    // 눈썹과 눈
    for (const x of [-.105, .105]) {
      E(
        .068, .018, .022,
        '#c5c2b9',
        x, 1.86, .259,
        {}, 8, false
      );

      E(
        .052, .024, .025,
        '#cfcac0',
        x, 1.80, .272,
        {}, 8, false
      );
    }

    E(.04, .065, .055, marble, 0, 1.77, .287, {}, 10, false);

    R(
      .10, .017, .025,
      '#bcb8ae',
      0, 1.695, .264,
      .006, {}, false
    );

    // 명판
    R(
      .39, .16, .022,
      '#c3ae84',
      0, .61, .323,
      .014, {}, false
    );

    label(
      .34, .115,
      'bust_plaque',
      'WOLLU',
      'FOUNDER',
      0, .61, .338,
      '#c3ae84',
      '#77674d'
    );
  }

  // ==========================================================
  // 17. lantern — 따뜻한 종이등
  // ==========================================================

  if (t === 'lantern') {
    C(.28, .32, .07, P.walnutDark, 0, .035, 0, 16);
    C(.038, .048, 1.40, P.walnut, 0, .70, 0, 10);

    const lanternTex = A.canvas(
      'm2_lantern_paper',
      128, 128,
      ctx => {
        const gr = ctx.createLinearGradient(0, 0, 0, 128);

        gr.addColorStop(0, '#e6cca0');
        gr.addColorStop(.35, '#fff6d5');
        gr.addColorStop(.7, '#fff0c1');
        gr.addColorStop(1, '#e5bf83');

        ctx.fillStyle = gr;
        ctx.fillRect(0, 0, 128, 128);

        for (let y = 0; y <= 128; y += 16) {
          ctx.fillStyle = 'rgba(110,75,35,.12)';
          ctx.fillRect(0, y, 128, 2);
        }

        for (let x = 0; x <= 128; x += 8) {
          ctx.fillStyle = 'rgba(120,90,40,.035)';
          ctx.fillRect(x, 0, 1, 128);
        }
      }
    );

    const shade = E(
      .35, .34, .35,
      '#ffffff',
      0, 1.62, 0,
      {
        map: lanternTex,
        ...em('#bd8849', .48)
      },
      18
    );

    shade.castShadow = false;

    for (const y of [1.31, 1.93]) {
      C(.17, .21, .05, P.walnutDark, 0, y, 0, 14);
    }

    for (let i = 0; i < 8; i++) {
      const y = 1.34 + i * .08;
      const u = (y - 1.62) / .34;
      const radius = .35 * Math.sqrt(Math.max(0, 1 - u * u));

      const r = ring(
        radius,
        .008,
        '#d1b78e',
        0, y, 0,
        18
      );

      r.castShadow = false;
    }

    C(.035, .035, .10, P.walnutDark, 0, 2.005, 0, 10);
  }

  // ==========================================================
  // 18. disco — 회전 미러볼
  // ==========================================================

  if (t === 'disco') {
    C(.075, .075, .08, silver, 0, 3.77, 0, 12);
    C(.018, .018, .91, '#a7b4bf', 0, 3.30, 0, 8);

    const mirrorTex = A.canvas(
      'm2_disco_mirror',
      256, 256,
      (ctx, w, h, random) => {
        ctx.fillStyle = '#708091';
        ctx.fillRect(0, 0, w, h);

        for (let y = 0; y < 16; y++) {
          for (let x = 0; x < 16; x++) {
            const v = 150 + random() * 105;

            ctx.fillStyle =
              `rgb(${v | 0},${Math.min(255, v + 9) | 0},${Math.min(255, v + 20) | 0})`;

            ctx.fillRect(
              x * 16 + 1,
              y * 16 + 1,
              14, 14
            );

            ctx.fillStyle = 'rgba(255,255,255,.30)';
            ctx.fillRect(x * 16 + 2, y * 16 + 2, 12, 2);
          }
        }

        for (let i = 0; i < 18; i++) {
          const x = random() * 256;
          const y = random() * 256;

          ctx.fillStyle = [
            '#ffb8dc',
            '#bbdfff',
            '#b9f1d4'
          ][i % 3];

          ctx.fillRect(x, y, 7, 7);
        }
      }
    );

    const ball = E(
      .45, .45, .45,
      '#ffffff',
      0, 2.7, 0,
      {
        map: mirrorTex,
        ...em('#8c9cac', .28)
      },
      24
    );

    ball.userData.spin = 1;

    // 같은 미러볼에 연결된 반사 하이라이트.
    // ball의 scale을 고려한 로컬 위치.
    for (let i = 0; i < 5; i++) {
      const a = i * TAU / 5;
      const y = -.3 + i * .15;

      const rr = Math.sqrt(1 - y * y);

      const shine = new THREE.Mesh(
        new THREE.SphereGeometry(.055, 6, 4),
        M(
          ['#f5d5ed', '#d7e8ff', '#d5f4e3'][i % 3],
          em('#ffffff', .45)
        )
      );

      shine.position.set(
        Math.cos(a) * rr,
        y,
        Math.sin(a) * rr
      );

      shine.castShadow = false;

      ball.add(shine);
    }
  }

  // ==========================================================
  // 19. chandelier — 미니어처 샹들리에
  // ==========================================================

  if (t === 'chandelier') {
    C(.18, .22, .09, gold, 0, 3.8, 0, 16);
    C(.028, .028, .79, darkGold, 0, 3.37, 0, 10);

    E(
      .22, .23, .22,
      gold,
      0, 2.98, 0,
      {}, 14
    );

    C(.26, .13, .11, gold, 0, 2.84, 0, 16);

    ring(.83, .037, gold, 0, 2.88, 0, 28);

    for (let i = 0; i < 8; i++) {
      const a = i * TAU / 8;

      const x = Math.cos(a);
      const z = Math.sin(a);

      curveTube(
        [
          [x * .10, 3.02, z * .10],
          [x * .48, 2.74, z * .48],
          [x * .79, 2.79, z * .79],
          [x * .83, 2.96, z * .83]
        ],
        .025,
        gold,
        10, 5
      );

      C(
        .12, .07, .055,
        gold,
        x * .83, 2.95, z * .83,
        10, {}, false
      );

      C(
        .034, .04, .17,
        '#eee5cc',
        x * .83, 3.06, z * .83,
        10, {}, false
      );

      E(
        .055, .085, .055,
        '#fff1bf',
        x * .83, 3.19, z * .83,
        em('#ffc879', .55),
        10, false
      );

      // 크리스털 장식
      C(
        0, .065, .14,
        '#d7e8ed',
        x * .83, 2.70, z * .83,
        6,
        em('#718899', .18),
        false
      );

      C(
        .065, 0, .12,
        '#e1edf0',
        x * .83, 2.57, z * .83,
        6, {}, false
      );
    }

    E(
      .11, .16, .11,
      '#e8d7aa',
      0, 2.65, 0,
      {}, 12, false
    );
  }

  // ==========================================================
  // 20. neonbar — 컬러 LED 네온 바
  // ==========================================================

  if (t === 'neonbar') {
    R(
      2.48, 1.03, .075,
      '#383746',
      0, 1.95, -.055,
      .055
    );

    const colors = [
      ['#ee91b5', '#d94085'],
      ['#91dfba', '#4abf8d'],
      ['#92b6ef', '#477de0']
    ];

    for (let i = 0; i < 3; i++) {
      const y = 1.60 + i * .35;
      const [c, e] = colors[i];

      R(
        2.40, .125, .115,
        '#4d4b5b',
        0, y, 0,
        .035
      );

      R(
        2.30, .075, .08,
        c,
        0, y, .06,
        .035,
        em(e, .85),
        false
      );

      B(
        2.18, .018, .012,
        '#fff5f0',
        0, y + .018, .106,
        em(c, .55),
        false
      );

      for (const x of [-1.18, 1.18]) {
        R(
          .09, .13, .12,
          '#62616c',
          x, y, .005,
          .025, {}, false
        );
      }
    }

    // 바 뒤쪽 고정 브래킷
    for (const x of [-.93, .93]) {
      R(
        .075, 1.0, .075,
        '#555461',
        x, 1.95, -.12,
        .018
      );
    }
  }

  // ==========================================================
  // 21. hammock — 패브릭 해먹
  // ==========================================================

  if (t === 'hammock') {
    for (const x of [-1.4, 1.4]) {
      C(.055, .075, 1.80, P.walnut, x, .9, 0, 12);
      E(.079, .06, .079, P.oakLight, x, 1.80, 0, {}, 10, false);

      R(
        .29, .075, .82,
        P.walnutDark,
        x, .038, 0,
        .025
      );

      for (const z of [-.28, .28]) {
        pipe(
          [x, .48, 0],
          [x, .075, z],
          .037,
          P.walnut
        );
      }

      ring(
        .065, .012,
        gold,
        x, 1.48, 0,
        12
      );
    }

    // U자형 처짐이 있는 해먹 천.
    const pos = [];
    const uv = [];
    const idx = [];

    const nx = 18;
    const nz = 6;

    for (let ix = 0; ix <= nx; ix++) {
      const u = ix / nx;
      const x = (u - .5) * 2.24;

      const sag = Math.sin(u * PI);

      for (let iz = 0; iz <= nz; iz++) {
        const v = iz / nz;
        const side = v * 2 - 1;

        const z =
          side * (.25 + sag * .20);

        const y =
          1.12 -
          sag * .47 +
          Math.abs(side) ** 2 * .12 * sag;

        pos.push(x, y, z);
        uv.push(u, v);
      }
    }

    for (let x = 0; x < nx; x++) {
      for (let z = 0; z < nz; z++) {
        const a = x * (nz + 1) + z;
        const b = a + nz + 1;

        idx.push(
          a, a + 1, b,
          a + 1, b + 1, b
        );
      }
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

    geo.setIndex(idx);
    geo.computeVertexNormals();

    const clothTex = A.canvas(
      'm2_hammock_cloth',
      256, 256,
      ctx => {
        const cs = [
          '#f1ddaf',
          '#91b4a2',
          '#d7b778',
          '#f1ddaf',
          '#87aab5',
          '#d7b778'
        ];

        for (let i = 0; i < 6; i++) {
          ctx.fillStyle = cs[i];
          ctx.fillRect(0, i * 256 / 6, 256, 256 / 6 + 1);
        }

        for (let i = 0; i < 256; i += 3) {
          ctx.fillStyle = 'rgba(0,0,0,.04)';
          ctx.fillRect(i, 0, 1, 256);
          ctx.fillRect(0, i, 256, 1);
        }
      }
    );

    const cloth = new THREE.Mesh(
      geo,
      M('#ffffff', {
        map: clothTex,
        side: THREE.DoubleSide
      })
    );

    cloth.castShadow = true;
    cloth.receiveShadow = true;

    add(cloth);

    // 양쪽 지지대와 해먹 천을 연결하는 로프.
    for (const side of [-1, 1]) {
      for (let j = 0; j < 6; j++) {
        pipe(
          [side * 1.40, 1.47, 0],
          [
            side * 1.12,
            1.12,
            -.25 + j * .10
          ],
          .012,
          '#e6d9bd'
        );
      }

      R(
        .055, .055, .56,
        P.oak,
        side * 1.12, 1.12, 0,
        .015
      );
    }

    // 천 테두리 봉제선
    for (const side of [-1, 1]) {
      const points = [];

      for (let i = 0; i <= 12; i++) {
        const u = i / 12;
        const s = Math.sin(u * PI);

        points.push([
          (u - .5) * 2.24,
          1.12 - s * .47 + s * .12,
          side * (.25 + s * .20)
        ]);
      }

      curveTube(
        points,
        .018,
        '#d9c9a8',
        16, 5
      );
    }

    const cushion = F(
      .36, .12, .36,
      '#e9e2d0',
      -.69, .83, 0,
      .055
    );

    cushion.rotation.z = -.3;
  }

  // ==========================================================
  // 22. tent — 미니 캠핑 텐트
  // ==========================================================

  if (t === 'tent') {
    const width = 1.86;
    const depth = 1.86;
    const height = 1.60;

    const hw = width / 2;
    const hd = depth / 2;

    R(
      width, .055, depth,
      '#756e63',
      0, .028, 0,
      .020
    );

    // 사각 피라미드 형태의 텐트.
    // 전면 출입구는 실제로 뚫린 메시.
    function face(points, color, doubleSide = true) {
      const g = new THREE.BufferGeometry();

      const verts = points.flat();

      g.setAttribute(
        'position',
        new THREE.Float32BufferAttribute(verts, 3)
      );

      const indices = [];

      for (let i = 1; i < points.length - 1; i++) {
        indices.push(0, i, i + 1);
      }

      g.setIndex(indices);

      const uv = [];

      for (const [x, y, z] of points) {
        uv.push(
          .5 + (x + z) / (width + depth),
          y / height
        );
      }

      g.setAttribute(
        'uv',
        new THREE.Float32BufferAttribute(uv, 2)
      );

      g.computeVertexNormals();

      const m = new THREE.Mesh(
        g,
        M(color, {
          map: A.pattern('fabric', 2, 2),
          side: doubleSide
            ? THREE.DoubleSide
            : THREE.FrontSide
        })
      );

      m.castShadow = true;
      m.receiveShadow = true;

      add(m);
    }

    const top = [0, height, 0];

    face(
      [
        [-hw, .05, -hd],
        [-hw, .05, hd],
        top
      ],
      '#d9a66c'
    );

    face(
      [
        [hw, .05, hd],
        [hw, .05, -hd],
        top
      ],
      '#e5b77d'
    );

    face(
      [
        [hw, .05, -hd],
        [-hw, .05, -hd],
        top
      ],
      '#c59360'
    );

    const doorX = .32;
    const doorH = .93;
    const doorZ = hd * (1 - doorH / height);

    face(
      [
        [-hw, .05, hd],
        [-doorX, .05, hd],
        [-.15, doorH, doorZ],
        top
      ],
      '#e8bb80'
    );

    face(
      [
        [doorX, .05, hd],
        [hw, .05, hd],
        top,
        [.15, doorH, doorZ]
      ],
      '#e8bb80'
    );

    face(
      [
        [-.15, doorH, doorZ],
        [.15, doorH, doorZ],
        top
      ],
      '#d9a46b'
    );

    // 텐트 내부 어두운 천
    B(
      1.50, .025, 1.50,
      '#6e6559',
      0, .065, 0,
      {}, false
    );

    // 침낭
    F(
      .49, .13, 1.28,
      '#82a88e',
      -.28, .14, -.05,
      .055
    );

    F(
      .43, .10, .27,
      '#dfdfcb',
      -.28, .235, -.52,
      .04
    );

    // 텐트 프레임
    for (const x of [-hw, hw]) {
      for (const z of [-hd, hd]) {
        pipe(
          [x, .055, z],
          top,
          .020,
          '#88755c'
        );
      }
    }

    // 입구 지퍼
    pipe(
      [-doorX, .055, hd],
      [-.15, doorH, doorZ],
      .013,
      '#7e694e'
    );

    pipe(
      [doorX, .055, hd],
      [.15, doorH, doorZ],
      .013,
      '#7e694e'
    );

    R(
      .06, .07, .025,
      gold,
      .28, .14, .89,
      .012, {}, false
    );

    // 상단 작은 벤틸레이션 덮개
    K(
      .25, .19,
      '#b78758',
      0, 1.62, 0,
      4
    ).rotation.y = PI / 4;
  }

  // ==========================================================
  // 23. bed — 호텔형 침대
  // ==========================================================

  if (t === 'bed') {
    const bedWood = '#9c7856';

    for (const x of [-.83, .83]) {
      for (const z of [-1.06, 1.06]) {
        C(.075, .06, .18, bedWood, x, .09, z, 10);
      }
    }

    W(
      2.0, .27, 2.60,
      bedWood,
      0, .275, 0,
      .055
    );

    F(
      1.94, .24, 2.46,
      '#f4f0e7',
      0, .49, .025,
      .10
    );

    // 침대 헤드보드
    W(
      2.0, .90, .14,
      bedWood,
      0, .60, -1.28,
      .045
    );

    F(
      1.80, .54, .11,
      '#b7c6c8',
      0, .79, -1.185,
      .055
    );

    for (const x of [-.60, -.20, .20, .60]) {
      B(
        .012, .43, .018,
        '#9eafb0',
        x, .79, -1.121,
        {}, false
      );
    }

    // 이불
    F(
      1.96, .15, 1.73,
      '#9cbcd2',
      0, .67, .36,
      .065
    );

    // 이불의 포근한 옆쪽 처짐
    for (const x of [-.97, .97]) {
      F(
        .095, .22, 1.68,
        '#8dacc4',
        x, .53, .36,
        .035
      );
    }

    F(
      1.96, .12, .28,
      '#d5e0e2',
      0, .75, -.44,
      .055
    );

    // 베개
    for (const x of [-.47, .47]) {
      const pillow = F(
        .80, .20, .52,
        '#fffaf0',
        x, .715, -.96,
        .09
      );

      pillow.rotation.y = x * .07;
    }

    // 침대 끝 러너
    F(
      1.97, .035, .39,
      '#79999a',
      0, .77, .91,
      .014
    );

    for (const z of [.75, 1.07]) {
      B(
        1.89, .008, .025,
        '#b8cdca',
        0, .793, z,
        {}, false
      );
    }
  }

  // ==========================================================
  // 24. hottub — 원형 온수 욕조
  // ==========================================================

  if (t === 'hottub') {
    C(
      1.60, 1.51, .73,
      '#c6aa86',
      0, .365, 0,
      32,
      { map: A.pattern('sauna', 4, 1) }
    );

    C(
      1.62, 1.60, .08,
      '#b99b77',
      0, .08, 0,
      32
    );

    // 외부 나무통의 금속 테두리
    for (const y of [.17, .60]) {
      ring(
        1.585, .025,
        '#8c9294',
        0, y, 0,
        32
      );
    }

    // 욕조 테두리
    ring(
      1.51, .10,
      '#e4d7bf',
      0, .76, 0,
      36
    );

    // 수면
    const surfaceWater = C(
      1.435, 1.435, .025,
      '#82cbdc',
      0, .741, 0,
      32,
      water,
      false
    );

    surfaceWater.material.emissive =
      new THREE.Color('#306d83');

    surfaceWater.material.emissiveIntensity = .14;

    // 내부 가장자리의 수면 반사
    const reflection = ring(
      1.39, .018,
      '#c6edf0',
      0, .761, 0,
      32
    );

    reflection.castShadow = false;

    // 온도 조절부
    R(
      .28, .075, .18,
      '#64747d',
      1.23, .83, .65,
      .022
    ).rotation.y = -.45;

    B(
      .10, .016, .075,
      '#b5dfc8',
      1.21, .875, .62,
      em('#69ba91', .35),
      false
    );

    // 원본 bob 애니메이션을 사용하는 거품 6개.
    for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6;

      const b = E(
        .065 + (i % 2) * .02,
        .065 + (i % 2) * .02,
        .065 + (i % 2) * .02,
        '#f0fcfa',
        Math.cos(a) * .80,
        .84,
        Math.sin(a) * .80,
        {
          transparent: true,
          opacity: .76,
          depthWrite: false
        },
        10, false
      );

      b.userData.bob = 1;

      const r = ring(
        .14 + (i % 3) * .05,
        .008,
        '#d1eef0',
        Math.cos(a) * .80,
        .763,
        Math.sin(a) * .80,
        16,
        {
          transparent: true,
          opacity: .58,
          depthWrite: false
        }
      );

      r.castShadow = false;
    }
  }

  // ==========================================================
  // 25. popcorn — 레트로 팝콘 머신
  // ==========================================================

  if (t === 'popcorn') {
    const red = '#c96e72';

    R(
      .90, .88, .70,
      red,
      0, .44, 0,
      .055
    );

    R(
      .83, .07, .65,
      '#e2c5a1',
      0, .86, 0,
      .025
    );

    R(
      .95, .15, .75,
      red,
      0, 1.82, 0,
      .055
    );

    R(
      .97, .045, .77,
      '#f4deb0',
      0, 1.90, 0,
      .015
    );

    // 세로 금속 프레임
    for (const x of [-.40, .40]) {
      for (const z of [-.30, .30]) {
        B(
          .045, .86, .045,
          '#c2a36e',
          x, 1.32, z
        );
      }
    }

    // 유리 진열칸
    const gm = A.glass('#e4f2ef', .14);

    for (const x of [-.407, .407]) {
      B(
        .015, .80, .60,
        gm,
        x, 1.32, 0,
        {}, false
      );
    }

    for (const z of [-.307, .307]) {
      B(
        .80, .80, .015,
        gm,
        0, 1.32, z,
        {}, false
      );
    }

    // 내부 조리 주전자
    C(
      .18, .14, .18,
      '#8a969d',
      -.09, 1.58, -.05,
      14
    );

    C(
      .19, .19, .035,
      '#c5ccd0',
      -.09, 1.69, -.05,
      14, {}, false
    );

    pipe(
      [.05, 1.60, -.05],
      [.29, 1.60, -.05],
      .018,
      dark
    );

    // 팝콘 알갱이
    for (let i = 0; i < 26; i++) {
      const x = -.32 + (i * 37 % 100) / 100 * .64;
      const z = -.22 + (i * 67 % 100) / 100 * .44;
      const y = .94 + (i % 3) * .07;

      E(
        .056, .045, .052,
        ['#fff1cf', '#ead4a0', '#fff8e3'][i % 3],
        x, y, z,
        {}, 7, false
      );
    }

    label(
      .78, .12,
      'popcorn_top',
      'POPCORN',
      '',
      0, 1.82, .381,
      '#c96e72',
      '#fff0d4',
      true
    );

    // 세로 스트라이프 장식
    for (let i = 0; i < 7; i++) {
      B(
        .055, .54, .012,
        '#ead4b4',
        -.33 + i * .11,
        .42, .358,
        {}, false
      );
    }

    R(
      .44, .23, .04,
      '#d98d8c',
      0, .46, .375,
      .035
    );

    label(
      .39, .16,
      'popcorn_front',
      'FRESH',
      'SWEET & SALTY',
      0, .46, .401,
      '#d98d8c',
      '#fff2d9'
    );

    handle(.31, 1.27, .32, .17, gold, true);
  }

  // ==========================================================
  // 26. icecream — 아이스크림 냉동 쇼케이스
  // ==========================================================

  if (t === 'icecream') {
    feet(1.54, .67);

    R(
      1.8, .86, .90,
      '#eee9df',
      0, .46, 0,
      .065
    );

    R(
      1.77, .12, .84,
      '#a8cbbd',
      0, .84, 0,
      .035
    );

    B(
      1.64, .045, .71,
      '#909b9d',
      0, .89, 0,
      {}, false
    );

    const flavors = [
      '#e7a4b7',
      '#f4e6b8',
      '#aa806b',
      '#a6d0ae',
      '#bdacd7'
    ];

    for (let i = 0; i < 5; i++) {
      const x = -.68 + i * .34;

      R(
        .31, .075, .62,
        '#c5d0d4',
        x, .935, 0,
        .025
      );

      R(
        .27, .045, .56,
        flavors[i],
        x, .982, 0,
        .035
      );

      for (let j = 0; j < 4; j++) {
        E(
          .106, .035, .091,
          flavors[i],
          x,
          1.012,
          -.20 + j * .132,
          {}, 8, false
        );
      }

      B(
        .22, .045, .075,
        '#f8f2de',
        x, .973, .34,
        {}, false
      );
    }

    // 투명 덮개
    B(
      1.72, .018, .80,
      A.glass('#d5eff3', .23),
      0, 1.095, 0,
      {}, false
    );

    for (const z of [-.397, .397]) {
      R(
        1.76, .055, .045,
        '#b5c4cc',
        0, 1.095, z,
        .016
      );
    }

    for (const x of [-.85, 0, .85]) {
      B(
        .035, .045, .80,
        '#b5c4cc',
        x, 1.095, 0,
        {}, false
      );
    }

    handle(-.40, 1.10, .08, .25, '#aabac4');
    handle(.40, 1.10, .08, .25, '#aabac4');

    // 전면 장식
    R(
      1.68, .52, .035,
      '#aacdc0',
      0, .48, .456,
      .035
    );

    label(
      1.40, .32,
      'icecream_front',
      'GELATO',
      'A LITTLE SWEET BREAK',
      0, .48, .479,
      '#aacdc0',
      '#fef8e7'
    );

    for (let i = 0; i < 6; i++) {
      B(
        .20, .025, .012,
        '#879a9e',
        -.66, .14 + i * .043, -.457,
        {}, false
      );
    }
  }

  // ==========================================================
  // 27. ramen — 컵라면 조리 자판기
  // ==========================================================

  if (t === 'ramen') {
    R(
      1.0, 1.40, .70,
      '#444c55',
      0, .70, 0,
      .065
    );

    R(
      .94, .13, .72,
      '#d9a46c',
      0, 1.335, 0,
      .035
    );

    label(
      .87, .105,
      'ramen_top',
      'RAMEN STATION',
      '',
      0, 1.335, .367,
      '#d9a46c',
      '#fff3d7',
      true
    );

    R(
      .81, .31, .045,
      '#27383d',
      0, 1.055, .358,
      .035
    );

    const ramenTex = A.canvas(
      'm2_ramen_ui',
      256, 128,
      ctx => {
        ctx.fillStyle = '#314948';
        ctx.fillRect(0, 0, 256, 128);

        ctx.fillStyle = '#f3deb0';
        ctx.font =
          'bold 28px "Malgun Gothic", sans-serif';

        ctx.textAlign = 'center';
        ctx.fillText('라면 조리기', 128, 39);

        ctx.font = 'bold 22px sans-serif';
        ctx.fillStyle = '#a6dbc1';
        ctx.fillText('03:00', 128, 80);

        ctx.fillStyle = '#79aa95';
        ctx.fillRect(32, 97, 192, 8);
      }
    );

    texPlane(
      .74, .25,
      ramenTex,
      0, 1.055, .388,
      { lit: true }
    );

    // 조리 공간
    R(
      .76, .56, .055,
      '#252e35',
      0, .51, .365,
      .035
    );

    R(
      .70, .07, .30,
      '#909fa9',
      0, .255, .39,
      .018
    );

    for (let i = 0; i < 6; i++) {
      B(
        .57, .012, .014,
        '#52616b',
        0, .297, .29 + i * .04,
        {}, false
      );
    }

    C(.041, .041, .17, silver, 0, .72, .43, 10, {}, false);

    // 컵라면
    C(
      .145, .105, .20,
      '#ead5a6',
      0, .401, .44,
      16, {}, false
    );

    C(
      .149, .149, .028,
      '#d58a6e',
      0, .455, .44,
      16, {}, false
    );

    C(
      .134, .134, .018,
      '#a66d43',
      0, .508, .44,
      16, {}, false
    );

    // 노란 면발의 굴곡
    for (let i = 0; i < 5; i++) {
      const r = ring(
        .025 + i * .021,
        .008,
        '#e9c47d',
        0, .519, .44,
        12
      );

      r.castShadow = false;
    }

    for (let i = 0; i < 3; i++) {
      button(
        -.22 + i * .22,
        .835, .392,
        ['#90c5ac', '#e3c78e', '#d6948e'][i],
        .095
      );
    }
  }

  // ==========================================================
  // 28. beer — 우드 드링크 바
  // ==========================================================

  if (t === 'beer') {
    W(
      1.40, .92, .70,
      '#89664c',
      0, .46, 0,
      .055
    );

    W(
      1.45, .08, .74,
      '#c6a47e',
      0, .98, 0,
      .025
    );

    for (const x of [-.33, .33]) {
      W(
        .63, .75, .045,
        '#ae8866',
        x, .48, .361,
        .025
      );

      handle(x, .73, .394, .23, '#d0b582');
    }

    // 황동 탭 지지대
    R(
      1.02, .11, .22,
      '#788892',
      0, 1.075, -.05,
      .035
    );

    for (let i = 0; i < 3; i++) {
      const x = -.30 + i * .30;

      C(
        .037, .042, .37,
        gold,
        x, 1.25, -.05,
        12
      );

      curveTube(
        [
          [x, 1.39, -.05],
          [x, 1.43, .07],
          [x, 1.37, .18],
          [x, 1.30, .19]
        ],
        .027,
        gold,
        9, 6
      );

      R(
        .065, .18, .075,
        '#4b4c47',
        x, 1.49, .01,
        .022
      );

      R(
        .047, .065, .012,
        ['#e2bd71', '#9ec0a8', '#c8a0a2'][i],
        x, 1.51, .054,
        .008, {}, false
      );
    }

    // 물받이 트레이
    R(
      1.00, .035, .34,
      '#aab8c1',
      0, 1.04, .19,
      .012
    );

    for (let i = 0; i < 12; i++) {
      B(
        .023, .008, .27,
        '#637480',
        -.44 + i * .08,
        1.061, .19,
        {}, false
      );
    }

    // 유리잔과 거품
    C(
      .105, .088, .24,
      A.glass('#e3f0ec', .35),
      .52, 1.14, .18,
      14, {}, false
    );

    C(
      .082, .069, .17,
      '#e3ba66',
      .52, 1.12, .18,
      14, {}, false
    );

    E(
      .089, .045, .089,
      '#fff6dc',
      .52, 1.225, .18,
      {}, 10, false
    );

    T(
      .067, .015,
      A.glass('#e6f1ed', .55),
      .635, 1.14, .18,
      12
    );
  }

  // ==========================================================
  // 29. dart — 다트보드
  // ==========================================================

  if (t === 'dart') {
    C(.24, .28, .07, dark, 0, .035, -.08, 14);
    C(.041, .048, 1.80, '#7b8993', 0, .9, -.08, 10);

    disk(.57, .10, '#695241', 0, 1.8, 0, 32);
    disk(.54, .035, '#34434a', 0, 1.8, .064, 32);

    const dartTex = A.canvas(
      'm2_dartboard',
      512, 512,
      ctx => {
        const cx = 256;
        const cy = 256;

        ctx.fillStyle = '#30383e';
        ctx.fillRect(0, 0, 512, 512);

        const nums = [
          20, 1, 18, 4, 13,
          6, 10, 15, 2, 17,
          3, 19, 7, 16, 8,
          11, 14, 9, 12, 5
        ];

        function segment(r0, r1, a0, a1, color) {
          ctx.fillStyle = color;

          ctx.beginPath();
          ctx.arc(cx, cy, r1, a0, a1);
          ctx.arc(cx, cy, r0, a1, a0, true);
          ctx.closePath();
          ctx.fill();

          ctx.strokeStyle = '#b8b5a8';
          ctx.lineWidth = 1.5;
          ctx.stroke();
        }

        for (let i = 0; i < 20; i++) {
          const a0 = -PI / 2 - PI / 20 + i * TAU / 20;
          const a1 = a0 + TAU / 20;
          const a = (a0 + a1) / 2;

          const base = i % 2 ? '#ded4b8' : '#3c4246';
          const accent = i % 2 ? '#78a68a' : '#c37a79';

          segment(17, 113, a0, a1, base);
          segment(113, 128, a0, a1, accent);
          segment(128, 188, a0, a1, base);
          segment(188, 203, a0, a1, accent);

          ctx.fillStyle = '#f4efe1';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.font = 'bold 20px sans-serif';

          ctx.fillText(
            String(nums[i]),
            cx + Math.cos(a) * 226,
            cy + Math.sin(a) * 226
          );
        }

        ctx.fillStyle = '#6f9d7e';
        ctx.beginPath();
        ctx.arc(cx, cy, 21, 0, TAU);
        ctx.fill();

        ctx.fillStyle = '#c46d73';
        ctx.beginPath();
        ctx.arc(cx, cy, 10, 0, TAU);
        ctx.fill();
      }
    );

    const face = new THREE.Mesh(
      new THREE.CircleGeometry(.525, 40),
      new THREE.MeshLambertMaterial({
        map: dartTex
      })
    );

    face.position.set(0, 1.8, .085);
    face.castShadow = false;

    add(face);

    T(.548, .022, '#a18a71', 0, 1.8, .08, 32);

    // 박혀 있는 장식용 다트
    for (let i = 0; i < 3; i++) {
      const x = [-.08, .12, -.19][i];
      const y = [1.89, 1.68, 1.98][i];

      const c = ['#ca7c83', '#86b3c9', '#dcbf76'][i];

      pipe(
        [x, y, .09],
        [x + .035, y + .025, .25],
        .009, '#c4cdd0'
      );

      const stem = C(
        .018, .018, .09,
        '#a5b2ba',
        x + .03, y + .02, .23,
        8, {}, false
      );

      stem.rotation.x = PI / 2;

      B(
        .075, .012, .075,
        c,
        x + .035, y + .025, .29,
        {}, false
      );

      B(
        .012, .075, .075,
        c,
        x + .035, y + .025, .29,
        {}, false
      );
    }
  }

  // ==========================================================
  // 30. foosball — 테이블 축구
  // ==========================================================

  if (t === 'foosball') {
    W(
      2.20, .20, 1.20,
      '#99734f',
      0, .90, 0,
      .045
    );

    for (const x of [-1.0, 1.0]) {
      for (const z of [-.49, .49]) {
        W(
          .12, .80, .12,
          '#725239',
          x, .40, z,
          .022
        );

        R(
          .16, .045, .16,
          dark,
          x, .025, z,
          .014
        );
      }
    }

    B(
      1.98, .05, .99,
      '#67956c',
      0, 1.015, 0,
      {}, false
    );

    const pitchTex = A.canvas(
      'm2_foosball_pitch',
      512, 256,
      ctx => {
        ctx.fillStyle = '#709c71';
        ctx.fillRect(0, 0, 512, 256);

        for (let i = 0; i < 8; i++) {
          if (i % 2) {
            ctx.fillStyle = 'rgba(255,255,255,.07)';
            ctx.fillRect(i * 64, 0, 64, 256);
          }
        }

        ctx.strokeStyle = '#f4f0da';
        ctx.lineWidth = 4;
        ctx.strokeRect(9, 9, 494, 238);

        ctx.beginPath();
        ctx.moveTo(256, 9);
        ctx.lineTo(256, 247);
        ctx.stroke();

        ctx.beginPath();
        ctx.arc(256, 128, 42, 0, TAU);
        ctx.stroke();

        ctx.strokeRect(9, 73, 65, 110);
        ctx.strokeRect(438, 73, 65, 110);
      }
    );

    texPlane(
      1.95, .96,
      pitchTex,
      0, 1.043, 0,
      { receive: true }
    ).rotation.x = -PI / 2;

    for (const z of [-.565, .565]) {
      W(
        2.20, .16, .105,
        '#b08c62',
        0, 1.06, z,
        .022
      );
    }

    for (const x of [-1.065, 1.065]) {
      W(
        .10, .16, 1.03,
        '#b08c62',
        x, 1.06, 0,
        .022
      );

      R(
        .024, .085, .36,
        '#45514f',
        x * .95, 1.05, 0,
        .015, {}, false
      );
    }

    // 조작봉과 미니어처 선수
    for (let i = 0; i < 4; i++) {
      const x = -.70 + i * .47;
      const c = i % 2 ? '#c97b7e' : '#739bc4';

      const shaft = C(
        .022, .022, 1.72,
        silver,
        x, 1.20, 0,
        8, {}, false
      );

      shaft.rotation.x = PI / 2;

      const grip = C(
        .047, .047, .26,
        '#49525a',
        x, 1.20,
        i % 2 ? -.83 : .83,
        10, {}, false
      );

      grip.rotation.x = PI / 2;

      for (const z of [-.32, 0, .32]) {
        R(
          .075, .12, .075,
          c,
          x, 1.16, z,
          .025, {}, false
        );

        E(
          .043, .043, .043,
          '#e6c5a5',
          x, 1.25, z,
          {}, 8, false
        );

        B(
          .06, .045, .075,
          '#e9e5dc',
          x, 1.09, z,
          {}, false
        );
      }
    }

    E(.034, .034, .034, '#f6f1e4', .18, 1.08, .21, {}, 10, false);

    // 스코어 카운터
    for (const x of [-.94, .94]) {
      pipe(
        [x, 1.19, -.35],
        [x, 1.19, .35],
        .014,
        silver
      );

      for (let i = 0; i < 5; i++) {
        const bead = C(
          .045, .045, .055,
          x < 0 ? '#ca8386' : '#87a7ca',
          x, 1.19, -.28 + i * .08,
          10, {}, false
        );

        bead.rotation.x = PI / 2;
      }
    }
  }

  // ==========================================================
  // 31. claw — 인형뽑기 기계
  // ==========================================================

  if (t === 'claw') {
    const pink = '#d996ad';
    const pinkDark = '#bb7895';

    R(
      1.20, .90, 1.20,
      pink,
      0, .45, 0,
      .075
    );

    R(
      1.20, .20, 1.20,
      pink,
      0, 2.20, 0,
      .065
    );

    R(
      1.22, .045, 1.22,
      '#ebc2d3',
      0, 2.30, 0,
      .016
    );

    // 유리 프레임
    for (const x of [-.565, .565]) {
      for (const z of [-.565, .565]) {
        R(
          .065, 1.30, .065,
          pinkDark,
          x, 1.50, z,
          .018
        );
      }
    }

    const gm = A.glass('#d8edf5', .17);

    for (const x of [-.557, .557]) {
      B(
        .015, 1.20, 1.10,
        gm,
        x, 1.50, 0,
        {}, false
      );
    }

    for (const z of [-.557, .557]) {
      B(
        1.10, 1.20, .015,
        gm,
        0, 1.50, z,
        {}, false
      );
    }

    B(
      1.08, .075, 1.08,
      '#f2d9d8',
      0, .94, 0,
      {}, false
    );

    // 인형 6개: 곰 / 토끼 / 고양이
    for (let i = 0; i < 6; i++) {
      const x = -.32 + (i % 3) * .32;
      const z = -.24 + Math.floor(i / 3) * .38;

      const c = [
        '#d7af81',
        '#e6d8c6',
        '#b6a7d3',
        '#dda1b1',
        '#a9c6b6',
        '#d9bb85'
      ][i];

      const type = i % 3;

      localGroup(k => {
        k.E(.11, .125, .085, c, 0, .105, 0, {}, 9, false);
        k.E(.135, .115, .11, c, 0, .26, .01, {}, 10, false);

        for (const s of [-1, 1]) {
          if (type === 1) {
            const ear = k.E(
              .045, .12, .037,
              c,
              s * .07, .42, .015,
              {}, 8, false
            );

            ear.rotation.z = s * -.12;

            k.E(
              .023, .075, .018,
              '#dfa9b9',
              s * .07, .43, .042,
              {}, 8, false
            );
          } else if (type === 2) {
            k.K(
              .059, .105,
              c,
              s * .09, .368, .01,
              5
            );
          } else {
            k.E(
              .052, .055, .04,
              c,
              s * .105, .344, .01,
              {}, 8, false
            );
          }

          k.E(
            .016, .019, .010,
            '#4f4546',
            s * .047, .27, .109,
            {}, 6, false
          );

          k.E(
            .035, .035, .055,
            c,
            s * .085, .025, .05,
            {}, 8, false
          );
        }

        k.E(
          .042, .030, .021,
          '#f4e6d9',
          0, .219, .105,
          {}, 8, false
        );

        k.E(
          .017, .013, .01,
          '#726060',
          0, .23, .125,
          {}, 6, false
        );
      }, x, .97, z, (i % 3 - 1) * .22);
    }

    // 집게 레일
    B(
      1.05, .045, .055,
      '#a4b3bd',
      0, 2.052, 0,
      {}, false
    );

    R(
      .23, .10, .19,
      '#7f8f9b',
      .10, 2.0, 0,
      .022
    );

    C(.016, .016, .24, silver, .10, 1.83, 0, 8, {}, false);
    E(.065, .065, .065, '#acbac4', .10, 1.69, 0, {}, 10, false);

    for (let i = 0; i < 3; i++) {
      const a = i * TAU / 3;

      curveTube(
        [
          [
            .10 + Math.cos(a) * .045,
            1.69,
            Math.sin(a) * .045
          ],
          [
            .10 + Math.cos(a) * .15,
            1.57,
            Math.sin(a) * .15
          ],
          [
            .10 + Math.cos(a) * .105,
            1.45,
            Math.sin(a) * .105
          ]
        ],
        .018,
        '#aab9c3',
        8, 5
      );
    }

    // 조작 패널
    R(
      1.07, .10, .25,
      '#d4c1da',
      0, .84, .62,
      .035
    );

    C(.017, .017, .10, dark, -.27, .94, .65, 8, {}, false);
    E(.052, .052, .052, '#d880a0', -.27, 1.0, .65, {}, 10, false);

    for (const x of [.16, .34]) {
      C(
        .055, .055, .027,
        '#e8c174',
        x, .91, .65,
        12, {}, false
      );
    }

    // 인형 배출구
    R(
      .59, .30, .045,
      '#a66d87',
      0, .34, .608,
      .035
    );

    R(
      .49, .20, .018,
      '#524854',
      0, .34, .637,
      .020
    );

    label(
      1.02, .13,
      'claw_top',
      'LUCKY FRIENDS',
      '',
      0, 2.20, .608,
      '#d996ad',
      '#fff8ec',
      true
    );
  }

  // ==========================================================
  // 32. trampoline — 트램펄린
  // ==========================================================

  if (t === 'trampoline') {
    C(
      1.30, 1.30, .065,
      '#47505a',
      0, .60, 0,
      32,
      { map: A.pattern('rubber', 3, 3) }
    );

    ring(
      1.35, .078,
      '#779ec8',
      0, .625, 0,
      36
    );

    ring(
      1.25, .018,
      '#b0c6d8',
      0, .64, 0,
      32
    );

    // 바닥 프레임
    for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6;

      const x = Math.cos(a) * 1.24;
      const z = Math.sin(a) * 1.24;

      C(.042, .05, .57, '#7e8b96', x, .285, z, 10);

      C(
        .067, .067, .055,
        '#47535d',
        x, .029, z,
        10, {}, false
      );
    }

    // 원형 하단 연결 프레임
    ring(
      1.24, .025,
      '#84939e',
      0, .18, 0,
      24
    );

    // 스프링 덮개의 봉제선
    for (let i = 0; i < 16; i++) {
      const a = i * TAU / 16;

      const stitch = B(
        .023, .012, .088,
        '#a9bed4',
        Math.cos(a) * 1.35,
        .705,
        Math.sin(a) * 1.35,
        {}, false
      );

      stitch.rotation.y = -a + PI / 2;
    }

    // 중앙 원형 표시
    const mark = ring(
      .32, .014,
      '#adb7be',
      0, .639, 0,
      24
    );

    mark.castShadow = false;
  }

  // ==========================================================
  // 33. ballpit — 파스텔 볼풀
  // ==========================================================

  if (t === 'ballpit') {
    F(
      2.60, .15, 2.60,
      '#87abd2',
      0, .075, 0,
      .055
    );

    // 실제 내부 공간이 비어 있는 볼풀 벽.
    for (const z of [-1.17, 1.17]) {
      F(
        2.60, .48, .26,
        '#91b6dc',
        0, .31, z,
        .10
      );
    }

    for (const x of [-1.17, 1.17]) {
      F(
        .26, .48, 2.13,
        '#91b6dc',
        x, .31, 0,
        .10
      );
    }

    // 상단 쿠션 테두리
    for (const z of [-1.17, 1.17]) {
      F(
        2.58, .09, .25,
        '#b5cfe8',
        0, .56, z,
        .035
      );
    }

    for (const x of [-1.17, 1.17]) {
      F(
        .25, .09, 2.12,
        '#b5cfe8',
        x, .56, 0,
        .035
      );
    }

    const colors = [
      '#e3a1b3',
      '#ead191',
      '#93c4ae',
      '#90bce1',
      '#bda9dc'
    ];

    // 바닥이 비어 보이지 않도록 2단 구성.
    // 구의 세그먼트는 낮춰 삼각형 수 억제.
    const random = A.rng(3319);

    for (let layer = 0; layer < 2; layer++) {
      const n = layer === 0 ? 8 : 7;
      const gap = layer === 0 ? .27 : .30;

      for (let row = 0; row < n; row++) {
        for (let col = 0; col < n; col++) {
          if (layer === 1 && random() < .18) continue;

          const x =
            (col - (n - 1) / 2) * gap +
            (random() - .5) * .075;

          const z =
            (row - (n - 1) / 2) * gap +
            (random() - .5) * .075;

          const y =
            .25 + layer * .205 +
            random() * .035;

          const radius = .125 + random() * .014;

          E(
            radius, radius, radius,
            colors[Math.floor(random() * colors.length)],
            x, y, z,
            {}, 8, false
          );
        }
      }
    }

    // 바깥쪽 별 장식
    for (let i = 0; i < 5; i++) {
      const x = -.88 + i * .44;

      E(
        .06, .06, .022,
        colors[i],
        x, .32, 1.307,
        {}, 8, false
      );
    }
  }

  // ==========================================================
  // 34. drum — 미니 드럼 세트
  // ==========================================================

  if (t === 'drum') {
    const red = '#bf777c';

    function drumShell(
      radius, h,
      x, y, z,
      color,
      horizontal = false
    ) {
      localGroup(k => {
        k.C(
          radius, radius, h,
          color,
          0, 0, 0,
          20
        );

        for (const s of [-1, 1]) {
          k.C(
            radius * 1.015,
            radius * 1.015,
            .025,
            '#d5dfe3',
            0, s * h / 2, 0,
            20, {}, false
          );

          k.C(
            radius * .91,
            radius * .91,
            .016,
            '#f5f1e6',
            0, s * (h / 2 + .018), 0,
            20, {}, false
          );
        }

        for (let i = 0; i < 8; i++) {
          const a = i * TAU / 8;

          k.B(
            .032, h * .80, .027,
            '#b2c0c8',
            Math.cos(a) * radius,
            0,
            Math.sin(a) * radius,
            {}, false
          );
        }
      }, x, y, z).rotation.x = horizontal ? PI / 2 : 0;
    }

    // 베이스 드럼
    drumShell(.46, .44, 0, .49, -.47, red, true);

    // 탐탐
    drumShell(.29, .35, -.35, .92, -.22, red);
    drumShell(.31, .37, .32, .94, -.26, red);

    // 스네어
    drumShell(.33, .22, -.52, .63, .22, '#d6dce0');

    // 플로어 탐
    drumShell(.36, .46, .60, .48, .18, red);

    // 스탠드
    for (const [x, z, h] of [
      [-.52, .22, .52],
      [.60, .18, .28],
      [-.35, -.22, .74],
      [.32, -.26, .75]
    ]) {
      C(.025, .032, h, silver, x, h / 2, z, 8);

      for (let i = 0; i < 3; i++) {
        const a = i * TAU / 3;

        pipe(
          [x, .22, z],
          [
            x + Math.cos(a) * .22,
            .04,
            z + Math.sin(a) * .22
          ],
          .018,
          '#8c9ca7'
        );
      }
    }

    function cymbal(x, y, z, radius) {
      C(
        .021, .024, y,
        '#a6b4bd',
        x, y / 2, z,
        8
      );

      C(
        radius * .28, radius,
        .065,
        '#d6b775',
        x, y, z,
        20
      );

      C(
        radius * .16,
        radius * .22,
        .065,
        '#e5c88a',
        x, y + .045, z,
        14, {}, false
      );

      E(
        .028, .025, .028,
        dark,
        x, y + .09, z,
        {}, 8, false
      );

      for (let i = 0; i < 3; i++) {
        const a = i * TAU / 3;

        pipe(
          [x, .20, z],
          [
            x + Math.cos(a) * .27,
            .035,
            z + Math.sin(a) * .27
          ],
          .018,
          '#8d9ba5'
        );
      }
    }

    cymbal(.90, 1.20, .20, .35);
    cymbal(-.90, 1.12, -.30, .32);

    // 하이햇 하단 심벌
    C(
      .29, .29, .025,
      '#c9a965',
      -.90, 1.055, -.30,
      20, {}, false
    );

    // 드럼 스틱
    pipe(
      [-.69, .77, .20],
      [-.37, .77, .35],
      .012,
      P.oakLight
    );

    pipe(
      [-.63, .78, .04],
      [-.40, .78, .30],
      .012,
      P.oakLight
    );

    // 베이스 페달
    R(
      .18, .05, .32,
      '#717f8b',
      0, .045, .03,
      .018
    );
  }

  // ==========================================================
  // 35. basket — 오락실 농구 게임기
  // ==========================================================

  if (t === 'basket') {
    R(
      1.40, .72, 2.40,
      '#7697c0',
      0, .36, 0,
      .065
    );

    R(
      1.30, .09, 2.30,
      '#46576e',
      0, .765, 0,
      .035
    );

    // 공이 내려오는 경사면
    const ramp = R(
      1.14, .065, 2.03,
      '#6f879f',
      0, .91, -.02,
      .025
    );

    ramp.rotation.x = .17;

    // 후면 기둥 / 백보드
    for (const x of [-.64, .64]) {
      R(
        .095, 2.30, .105,
        '#536b86',
        x, 1.48, -1.16,
        .022
      );
    }

    R(
      1.40, 1.55, .105,
      '#53647b',
      0, 1.63, -1.16,
      .065
    );

    R(
      1.22, .77, .055,
      '#e3e9e9',
      0, 1.97, -1.092,
      .035
    );

    B(
      .66, .43, .012,
      '#7892aa',
      0, 1.94, -1.057,
      {}, false
    );

    B(
      .52, .31, .012,
      '#edf2ed',
      0, 1.94, -1.048,
      {}, false
    );

    // 골대
    const hoop = ring(
      .22, .025,
      '#d88f69',
      0, 1.75, -.80,
      24
    );

    hoop.castShadow = false;

    B(
      .12, .07, .20,
      '#c48362',
      0, 1.75, -1.02,
      {}, false
    );

    // 골대 그물
    for (let i = 0; i < 10; i++) {
      const a = i * TAU / 10;
      const b = a + TAU / 20;

      pipe(
        [
          Math.cos(a) * .212,
          1.74,
          -.80 + Math.sin(a) * .212
        ],
        [
          Math.cos(b) * .13,
          1.51,
          -.80 + Math.sin(b) * .13
        ],
        .007,
        '#eee7d9'
      );
    }

    const netBottom = ring(
      .13, .008,
      '#e9e4d9',
      0, 1.51, -.80,
      16
    );

    netBottom.castShadow = false;

    // 양옆 프레임
    for (const s of [-1, 1]) {
      const x = s * .66;

      pipe(
        [x, .83, 1.08],
        [x, 1.45, 1.08],
        .035,
        '#556e88'
      );

      pipe(
        [x, 1.45, 1.08],
        [x, 2.38, -1.12],
        .032,
        '#6a829e'
      );

      const sideNet = new THREE.Mesh(
        new THREE.PlaneGeometry(2.15, .70),
        new THREE.MeshLambertMaterial({
          map: A.graphic('net'),
          transparent: true,
          opacity: .62,
          depthWrite: false,
          side: THREE.DoubleSide
        })
      );

      sideNet.position.set(x, 1.18, -.02);
      sideNet.rotation.y = PI / 2;
      sideNet.castShadow = false;

      add(sideNet);
    }

    // 농구공
    const ballTex = A.canvas(
      'm2_basketball',
      128, 128,
      ctx => {
        ctx.fillStyle = '#d79762';
        ctx.fillRect(0, 0, 128, 128);

        ctx.strokeStyle = '#765a44';
        ctx.lineWidth = 4;

        ctx.beginPath();
        ctx.moveTo(0, 64);
        ctx.lineTo(128, 64);
        ctx.stroke();

        ctx.beginPath();
        ctx.moveTo(64, 0);
        ctx.lineTo(64, 128);
        ctx.stroke();

        ctx.beginPath();
        ctx.ellipse(0, 64, 30, 64, 0, 0, TAU);
        ctx.stroke();

        ctx.beginPath();
        ctx.ellipse(128, 64, 30, 64, 0, 0, TAU);
        ctx.stroke();
      }
    );

    for (let i = 0; i < 3; i++) {
      const b = E(
        .135, .135, .135,
        '#ffffff',
        -.33 + i * .33,
        .96, .78,
        { map: ballTex },
        12, false
      );

      b.rotation.set(i * .6, i * .8, i * .4);
    }

    R(
      .84, .25, .08,
      '#354553',
      0, 2.48, -1.095,
      .025
    );

    label(
      .74, .19,
      'basket_score',
      '028',
      'HIGH SCORE',
      0, 2.48, -1.049,
      '#354553',
      '#f2c776',
      true
    );

    label(
      1.15, .25,
      'basket_front',
      'HOOP SHOT',
      'WOLLU SPORTS',
      0, .42, 1.208,
      '#7697c0',
      '#f5eee2'
    );
  }

  // ==========================================================
  // 36. snowman — 눈사람 장식
  // ==========================================================

  if (t === 'snowman') {
    const snow = '#f5f5ee';

    E(
      .61, .58, .61,
      snow,
      0, .56, 0,
      {}, 20
    );

    E(
      .43, .46, .43,
      '#faf9f3',
      0, 1.39, 0,
      {}, 18
    );

    E(
      .31, .32, .31,
      '#fffdf6',
      0, 2.00, 0,
      {}, 16
    );

    // 목도리
    ring(
      .285, .055,
      '#bd7378',
      0, 1.75, 0,
      22
    );

    const scarf = F(
      .20, .49, .07,
      '#bd7378',
      .16, 1.51, .35,
      .026
    );

    scarf.rotation.z = .18;

    for (let i = 0; i < 3; i++) {
      B(
        .16, .035, .012,
        '#e1aca6',
        .18, 1.40 + i * .11, .393,
        {}, false
      );
    }

    // 석탄 단추
    for (const [y, z] of [
      [1.43, .425],
      [1.18, .39],
      [.72, .59]
    ]) {
      E(
        .045, .045, .035,
        '#53565a',
        0, y, z,
        {}, 10, false
      );
    }

    // 당근 코는 +Z 방향
    const nose = K(
      .067, .28,
      '#e4a16a',
      0, 1.985, .405,
      12
    );

    nose.rotation.x = PI / 2;

    for (const x of [-.103, .103]) {
      E(
        .038, .046, .025,
        '#45494d',
        x, 2.09, .287,
        {}, 10, false
      );

      E(
        .013, .014, .009,
        '#fffdf5',
        x - .010, 2.106, .309,
        {}, 8, false
      );

      E(
        .056, .028, .015,
        '#ecc4c1',
        x * 1.65, 1.99, .263,
        {}, 10, false
      );
    }

    // 석탄 미소
    for (let i = 0; i < 5; i++) {
      const x = -.10 + i * .05;

      E(
        .018, .018, .012,
        '#626265',
        x,
        1.91 + Math.abs(i - 2) * .009,
        .30 - Math.abs(i - 2) * .008,
        {}, 8, false
      );
    }

    // 실크햇
    C(.35, .35, .055, '#40444c', 0, 2.275, 0, 24);
    C(.235, .26, .31, '#454a53', 0, 2.445, 0, 24);
    C(.263, .265, .065, '#b67479', 0, 2.32, 0, 24);

    R(
      .09, .065, .025,
      gold,
      0, 2.32, .267,
      .015, {}, false
    );

    // 나뭇가지 팔
    for (const s of [-1, 1]) {
      pipe(
        [s * .35, 1.43, 0],
        [s * .68, 1.53, .015],
        .037,
        P.walnut
      );

      pipe(
        [s * .68, 1.53, .015],
        [s * .87, 1.76, .02],
        .027,
        P.walnut
      );

      pipe(
        [s * .77, 1.64, .02],
        [s * .95, 1.62, .04],
        .018,
        P.walnut
      );

      pipe(
        [s * .82, 1.70, .02],
        [s * .79, 1.86, .04],
        .016,
        P.walnut
      );
    }
  }

  // ==========================================================
  // 37. pumpkin — 할로윈 호박 장식
  // ==========================================================

  if (t === 'pumpkin') {
    const orange = '#db9655';

    E(
      .47, .42, .47,
      '#cf8244',
      0, .48, 0,
      {}, 16
    );

    // 둥근 호박 골
    for (let i = 0; i < 8; i++) {
      const a = i * TAU / 8;

      E(
        .255, .405, .255,
        i % 2 ? orange : '#e2a05e',
        Math.cos(a) * .295,
        .48,
        Math.sin(a) * .295,
        {}, 12
      );
    }

    const stem = C(
      .065, .085, .24,
      '#78905c',
      -.025, .98, 0,
      10
    );

    stem.rotation.z = -.25;

    leaf(
      .13, .91, 0,
      .15, .025, .08,
      '#829f65',
      .1, .2, -.18
    );

    // 표면에 밀착되는 잭오랜턴 표정.
    // 평면 박스 대신 삼각형 및 다각형 메시 사용.
    function pumpkinFace(points, color, z = .535) {
      const shape = new THREE.Shape();

      shape.moveTo(points[0][0], points[0][1]);

      for (let i = 1; i < points.length; i++) {
        shape.lineTo(points[i][0], points[i][1]);
      }

      shape.closePath();

      const m = new THREE.Mesh(
        new THREE.ShapeGeometry(shape),
        M(color, {
          ...em('#3e291d', .15),
          side: THREE.DoubleSide
        })
      );

      m.position.z = z;
      m.castShadow = false;

      add(m);
    }

    for (const s of [-1, 1]) {
      pumpkinFace(
        [
          [s * .24, .53],
          [s * .14, .70],
          [s * .065, .53]
        ],
        '#665039',
        .514
      );
    }

    pumpkinFace(
      [
        [-.045, .44],
        [0, .53],
        [.045, .44]
      ],
      '#665039',
      .552
    );

    pumpkinFace(
      [
        [-.24, .39],
        [-.10, .34],
        [-.075, .39],
        [.015, .37],
        [.04, .32],
        [.12, .34],
        [.24, .39],
        [.16, .25],
        [-.12, .25]
      ],
      '#665039',
      .518
    );

    // 작고 따뜻한 내부 빛 표현
    B(
      .12, .025, .015,
      '#e7bc78',
      0, .30, .523,
      em('#dc9240', .35),
      false
    );
  }

  // ==========================================================
  // 38. gifts — 선물상자 세트
  // ==========================================================

  if (t === 'gifts') {
    const gifts = [
      [0, 0, .80, '#c77e83', '#e8c67f'],
      [.70, .30, .55, '#779cc2', '#e8dfbf'],
      [-.60, .40, .50, '#80a98d', '#ead6a6'],
      [.10, .60, .40, '#dfbf75', '#c48b9e']
    ];

    for (let i = 0; i < gifts.length; i++) {
      const [x, z, s, color, ribbonColor] = gifts[i];

      localGroup(k => {
        k.R(
          s, s * .88, s,
          color,
          0, s * .44, 0,
          s * .045
        );

        k.R(
          s * 1.035, s * .14, s * 1.035,
          color,
          0, s * .93, 0,
          s * .03
        );

        const rw = s * .16;

        // 상단 교차 리본
        k.B(
          rw, .014, s * 1.045,
          ribbonColor,
          0, s * 1.01, 0,
          {}, false
        );

        k.B(
          s * 1.045, .016, rw,
          ribbonColor,
          0, s * 1.014, 0,
          {}, false
        );

        // 상자 옆면 리본
        for (const side of [-1, 1]) {
          k.B(
            rw, s, .012,
            ribbonColor,
            0, s * .5, side * s * .508,
            {}, false
          );

          k.B(
            .012, s, rw,
            ribbonColor,
            side * s * .508, s * .5, 0,
            {}, false
          );
        }

        // 리본 매듭
        k.E(
          s * .075, s * .05, s * .065,
          ribbonColor,
          0, s * 1.07, 0,
          {}, 10, false
        );

        for (const side of [-1, 1]) {
          const loop = k.T(
            s * .115,
            s * .032,
            ribbonColor,
            side * s * .13,
            s * 1.10,
            0,
            14
          );

          loop.scale.y = .57;
          loop.rotation.x = .35;
          loop.rotation.z = side * .25;
          loop.castShadow = false;

          const tail = k.R(
            s * .08, .025, s * .25,
            ribbonColor,
            side * s * .07,
            s * 1.025,
            s * .16,
            .008, {}, false
          );

          tail.rotation.y = side * .35;
        }

        // 작은 선물 태그
        const tag = k.R(
          s * .20, s * .13, .015,
          '#f5ecd6',
          s * .22, s * .76, s * .522,
          .007, {}, false
        );

        tag.rotation.z = -.16;
      }, x, 0, z, (i - 1.5) * .09);
    }
  }

  // ==========================================================
  // 39. cherry — 벚꽃 나무
  // ==========================================================

  if (t === 'cherry') {
    const bark = '#8a6a58';

    // 줄기와 뿌리
    curveTube(
      [
        [0, 0, 0],
        [-.09, .68, 0],
        [.07, 1.25, -.04],
        [.02, 2.05, 0]
      ],
      .17,
      bark,
      14, 8,
      {},
      true
    );

    for (let i = 0; i < 5; i++) {
      const a = i * TAU / 5;

      pipe(
        [0, .24, 0],
        [
          Math.cos(a) * .38,
          .035,
          Math.sin(a) * .38
        ],
        .065,
        bark
      );
    }

    // 가지와 꽃 덩어리
    const crowns = [];

    for (let i = 0; i < 7; i++) {
      const a = i * TAU / 7;

      const x = Math.cos(a) * .77;
      const z = Math.sin(a) * .77;
      const y = 2.42 + (i % 2) * .36;

      curveTube(
        [
          [.02, 1.42 + (i % 3) * .14, 0],
          [x * .48, y - .39, z * .48],
          [x, y - .13, z]
        ],
        .052,
        bark,
        9, 6
      );

      crowns.push([x, y, z]);
    }

    crowns.push([0, 2.92, 0]);

    const blooms = [
      '#e8b2c7',
      '#efc5d4',
      '#e2a1bd',
      '#f3d3df'
    ];

    for (let i = 0; i < crowns.length; i++) {
      const [x, y, z] = crowns[i];

      E(
        .65, .52, .62,
        blooms[i % blooms.length],
        x, y, z,
        {}, 14
      );

      E(
        .36, .32, .36,
        blooms[(i + 1) % blooms.length],
        x + .16,
        y + .25,
        z - .10,
        {}, 10, false
      );

      E(
        .29, .25, .29,
        blooms[(i + 2) % blooms.length],
        x - .22,
        y + .06,
        z + .28,
        {}, 10, false
      );
    }

    // 꽃 표면의 작은 꽃송이
    const random = A.rng(3917);

    for (let i = 0; i < 24; i++) {
      const c = crowns[i % crowns.length];
      const a = random() * TAU;
      const dy = .10 + random() * .37;
      const radius = .40;

      E(
        .08, .055, .08,
        '#f6dbe5',
        c[0] + Math.cos(a) * radius,
        c[1] + dy,
        c[2] + Math.sin(a) * radius,
        {}, 7, false
      );
    }

    // 바닥에 떨어진 꽃잎.
    // 메시 대신 저비용 알파 텍스처 데칼.
    const petalTex = A.canvas(
      'm2_cherry_petals',
      256, 256,
      (ctx, w, h, random) => {
        ctx.clearRect(0, 0, w, h);

        for (let i = 0; i < 55; i++) {
          const a = random() * TAU;
          const r = 15 + Math.sqrt(random()) * 102;

          const x = 128 + Math.cos(a) * r;
          const y = 128 + Math.sin(a) * r;

          ctx.save();
          ctx.translate(x, y);
          ctx.rotate(random() * TAU);

          ctx.fillStyle = i % 2
            ? '#e8b5ca'
            : '#f1cfdb';

          ctx.beginPath();
          ctx.ellipse(0, 0, 3 + random() * 3, 2, 0, 0, TAU);
          ctx.fill();

          ctx.restore();
        }
      }
    );

    texPlane(
      3.0, 3.0,
      petalTex,
      0, .018, 0,
      {
        transparent: true,
        depthWrite: false,
        opacity: .85,
        receive: true
      }
    ).rotation.x = -PI / 2;
  }

  // ==========================================================
  // 40. pool — 미니 수영장
  // 원본 크기: 6 x .3 x 4
  // ==========================================================

  if (t === 'pool') {
    // 원래 수영장은 얕은 지상 설치형 구조.
    // 바닥 높이와 상호작용 위치를 유지.
    R(
      6.0, .20, 4.0,
      '#c9c4ba',
      0, .10, 0,
      .045,
      { map: A.pattern('ceramic', 3, 2) }
    );

    // 실제로 내부가 비어 있는 테두리 구조
    for (const z of [-1.90, 1.90]) {
      R(
        6.0, .17, .20,
        '#e9e4d7',
        0, .255, z,
        .035
      );
    }

    for (const x of [-2.90, 2.90]) {
      R(
        .20, .17, 3.60,
        '#e9e4d7',
        x, .255, 0,
        .035
      );
    }

    // 풀 내부 타일
    B(
      5.60, .035, 3.60,
      '#91c5d8',
      0, .205, 0,
      {
        map: A.pattern('ceramic', 5, 3)
      },
      false
    );

    const poolTex = A.canvas(
      'm2_pool_water',
      256, 256,
      (ctx, w, h, random) => {
        ctx.fillStyle = '#79bfd7';
        ctx.fillRect(0, 0, w, h);

        // 수면의 밝은 굴절 무늬
        for (let i = 0; i < 24; i++) {
          const x = random() * 256;
          const y = random() * 256;

          for (const ox of [-256, 0, 256]) {
            for (const oy of [-256, 0, 256]) {
              ctx.strokeStyle =
                `rgba(235,252,247,${.10 + random() * .24})`;

              ctx.lineWidth = 1.5;

              ctx.beginPath();
              ctx.ellipse(
                x + ox,
                y + oy,
                13 + random() * 14,
                7 + random() * 7,
                random() * PI,
                0, TAU
              );
              ctx.stroke();
            }
          }
        }

        for (let i = 0; i < 200; i++) {
          ctx.fillStyle = 'rgba(255,255,255,.07)';
          ctx.fillRect(
            random() * 256,
            random() * 256,
            7, 1
          );
        }
      },
      3, 2,
      true
    );

    const waterMesh = texPlane(
      5.60, 3.60,
      poolTex,
      0, .32, 0,
      {
        transparent: true,
        opacity: .88,
        depthWrite: false,
        receive: true
      }
    );

    waterMesh.rotation.x = -PI / 2;

    // 수영장 금속 사다리
    for (const z of [-1.81, -1.39]) {
      curveTube(
        [
          [2.81, .34, z],
          [2.81, 1.03, z],
          [2.67, 1.17, z],
          [2.52, 1.03, z],
          [2.52, .32, z]
        ],
        .034,
        '#b3c3cd',
        14, 7
      );
    }

    for (const y of [.48, .66, .84]) {
      pipe(
        [2.52, y, -1.81],
        [2.52, y, -1.39],
        .025,
        '#a8bac5'
      );
    }

    // 안전 표시
    for (let i = 0; i < 8; i++) {
      B(
        .19, .012, .05,
        '#b7a88f',
        -2.40 + i * .68,
        .347, -1.89,
        {}, false
      );
    }

    // 원본 bob 애니메이션 유지.
    const floatGroup = new THREE.Group();
    const fk = A.kit(o => floatGroup.add(o));

    const tubeTex = A.canvas(
      'm2_pool_float',
      128, 128,
      ctx => {
        ctx.fillStyle = '#efbdc7';
        ctx.fillRect(0, 0, 128, 128);

        for (let i = 0; i < 4; i++) {
          ctx.fillStyle = '#f9ecdc';
          ctx.fillRect(i * 32, 0, 12, 128);
        }
      }
    );

    const floatMesh = fk.T(
      .35, .12,
      '#ffffff',
      0, 0, 0,
      24,
      { map: tubeTex }
    );

    floatMesh.rotation.x = PI / 2;
    floatMesh.castShadow = false;

    fk.R(
      .045, .025, .07,
      '#e7a4b2',
      .30, .115, .08,
      .008, {}, false
    );

    floatGroup.position.set(-1.5, .4, .5);
    floatGroup.userData.bob = 1;

    add(floatGroup);

    // 작은 장식 비치볼
    const beachTex = A.canvas(
      'm2_beachball',
      128, 128,
      ctx => {
        const cs = [
          '#f1d28c',
          '#e5a5b5',
          '#f7f0db',
          '#8cbdd0',
          '#f7f0db',
          '#a4ccb5'
        ];

        for (let i = 0; i < cs.length; i++) {
          ctx.fillStyle = cs[i];
          ctx.fillRect(
            i * 128 / cs.length,
            0,
            128 / cs.length + 1,
            128
          );
        }
      }
    );

    const beachBall = E(
      .17, .17, .17,
      '#ffffff',
      .95, .45, -.73,
      { map: beachTex },
      12, false
    );

    beachBall.rotation.set(.3, .5, .5);

    // 원본에는 없던 추가 애니메이션은 지정하지 않음.
  }

  // ==========================================================
  // 41. goldpile — 골드바 더미
  // ==========================================================

  if (t === 'goldpile') {
    const barTex = A.canvas(
      'm2_goldbar_stamp',
      256, 128,
      ctx => {
        const gr = ctx.createLinearGradient(0, 0, 256, 128);

        gr.addColorStop(0, '#f0d38b');
        gr.addColorStop(.5, '#e0b964');
        gr.addColorStop(1, '#cba14f');

        ctx.fillStyle = gr;
        ctx.fillRect(0, 0, 256, 128);

        ctx.strokeStyle = '#b38b3e';
        ctx.lineWidth = 3;
        ctx.strokeRect(8, 8, 240, 112);

        ctx.fillStyle = '#a77b32';
        ctx.font = 'bold 35px sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('GOLD', 128, 43);

        ctx.font = 'bold 20px sans-serif';
        ctx.fillText('999.9', 128, 81);
      }
    );

    // 금괴 형태의 사다리꼴 지오메트리.
    function barGeometry(w, h, d) {
      const topW = w * .82;
      const topD = d * .76;

      const vertices = [
        -w / 2, -h / 2, -d / 2,
         w / 2, -h / 2, -d / 2,
         w / 2, -h / 2,  d / 2,
        -w / 2, -h / 2,  d / 2,

        -topW / 2, h / 2, -topD / 2,
         topW / 2, h / 2, -topD / 2,
         topW / 2, h / 2,  topD / 2,
        -topW / 2, h / 2,  topD / 2
      ];

      const indices = [
        0, 1, 2, 0, 2, 3,
        4, 7, 6, 4, 6, 5,
        0, 4, 5, 0, 5, 1,
        1, 5, 6, 1, 6, 2,
        2, 6, 7, 2, 7, 3,
        3, 7, 4, 3, 4, 0
      ];

      const g = new THREE.BufferGeometry();

      g.setAttribute(
        'position',
        new THREE.Float32BufferAttribute(vertices, 3)
      );

      g.setIndex(indices);

      const out = g.toNonIndexed();
      out.computeVertexNormals();

      g.dispose();

      return out;
    }

    const barGeo = barGeometry(.60, .25, .30);

    const colors = [
      '#ddb866',
      '#e9c77c',
      '#d2a654'
    ];

    const materials = colors.map(c => M(c, em('#77521c', .18)));

    for (let row = 0; row < 4; row++) {
      const countX = 4 - row;
      const countZ = 3 - Math.min(2, row);

      for (let i = 0; i < countX; i++) {
        for (let j = 0; j < countZ; j++) {
          const x = -.90 + i * .62 + row * .31;
          const y = .13 + row * .26;
          const z = -.35 + j * .35;

          const m = new THREE.Mesh(
            barGeo,
            materials[(row + i + j) % 3]
          );

          m.position.set(x, y, z);
          m.castShadow = false;
          m.receiveShadow = true;

          add(m);

          // 上面 라벨은 노출되는 금괴에만 부착.
          const covered =
            row < 3 &&
            i > 0 &&
            i < countX - 1 &&
            j < countZ - 1;

          if (!covered) {
            texPlane(
              .46, .21,
              barTex,
              x, y + .127, z
            ).rotation.x = -PI / 2;
          }
        }
      }
    }
  }

  // ==========================================================
  // 42. dino — 공룡 골격 전시물
  // ==========================================================

  if (t === 'dino') {
    const bone = '#e5dcc5';
    const boneShade = '#d2c6ad';
    const mount = '#69727b';

    R(
      3.0, .30, 1.20,
      '#666e77',
      0, .15, 0,
      .055
    );

    R(
      2.94, .05, 1.14,
      '#939a9e',
      0, .315, 0,
      .022
    );

    // 골격 지지 프레임
    for (const x of [-.72, .65]) {
      C(
        .025, .032, 1.30,
        mount,
        x, .98, -.045,
        8
      );
    }

    // 척추
    for (let i = 0; i < 10; i++) {
      const x = -1.40 + i * .30;
      const y = 1.60 + Math.sin(i / 9 * PI) * .40;

      E(
        .155, .105, .12,
        bone,
        x, y, 0,
        {}, 10
      );

      if (i < 9) {
        const nextY =
          1.60 + Math.sin((i + 1) / 9 * PI) * .40;

        pipe(
          [x, y, 0],
          [x + .30, nextY, 0],
          .058,
          boneShade
        );
      }

      if (i > 1 && i < 8) {
        E(
          .065, .085, .045,
          boneShade,
          x, y + .12, 0,
          {}, 8, false
        );
      }
    }

    // 꼬리 끝
    for (let i = 0; i < 4; i++) {
      const x = -1.50 - i * .18;
      const y = 1.57 - i * .09;

      E(
        .10 - i * .014,
        .075 - i * .010,
        .07 - i * .010,
        bone,
        x, y, 0,
        {}, 8, false
      );
    }

    // 갈비뼈
    for (let i = 0; i < 5; i++) {
      const x = -.50 + i * .25;
      const topY = 1.98 - Math.abs(i - 2) * .03;

      for (const s of [-1, 1]) {
        curveTube(
          [
            [x, topY, 0],
            [x + .055, topY - .14, s * .28],
            [x + .10, topY - .41, s * .29],
            [x + .13, topY - .53, s * .09]
          ],
          .033,
          bone,
          10, 6
        );
      }
    }

    // 골반
    E(
      .32, .19, .29,
      bone,
      -.46, 1.57, 0,
      {}, 12
    );

    // 뒷다리
    for (const s of [-1, 1]) {
      const z = s * .23;

      E(.12, .13, .11, boneShade, -.42, 1.48, z, {}, 10);

      pipe(
        [-.42, 1.48, z],
        [-.12, .94, z],
        .085,
        bone
      );

      E(.10, .10, .09, bone, -.12, .94, z, {}, 10);

      pipe(
        [-.12, .94, z],
        [-.29, .43, z],
        .059,
        bone
      );

      for (let j = 0; j < 3; j++) {
        pipe(
          [-.29, .43, z],
          [.04, .35, z + (j - 1) * .075],
          .035,
          bone
        );
      }
    }

    // 작은 앞다리
    for (const s of [-1, 1]) {
      const z = s * .24;

      pipe(
        [.56, 1.73, z],
        [.62, 1.40, z],
        .043,
        bone
      );

      pipe(
        [.62, 1.40, z],
        [.90, 1.43, z],
        .032,
        bone
      );

      for (let j = 0; j < 2; j++) {
        pipe(
          [.90, 1.43, z],
          [.99, 1.34, z + (j - .5) * .065],
          .015,
          bone
        );
      }
    }

    // 목
    pipe(
      [1.1, 1.78, 0],
      [1.48, 2.01, 0],
      .095,
      bone
    );

    // 두개골
    E(
      .43, .25, .22,
      bone,
      1.66, 2.04, 0,
      {}, 16
    );

    R(
      .52, .20, .34,
      bone,
      1.93, 1.98, 0,
      .065
    );

    // 아래턱
    const jaw = R(
      .68, .12, .33,
      boneShade,
      1.81, 1.79, 0,
      .035
    );

    jaw.rotation.z = -.07;

    for (const s of [-1, 1]) {
      E(
        .105, .10, .025,
        '#797367',
        1.66, 2.07, s * .207,
        {}, 10, false
      );

      E(
        .053, .035, .02,
        '#938b7c',
        2.04, 2.03, s * .162,
        {}, 8, false
      );

      // 전시용 뼈 치아
      for (let i = 0; i < 5; i++) {
        const tooth = K(
          .025, .065,
          '#f0e8d3',
          1.69 + i * .083,
          1.89,
          s * .14,
          5
        );

        tooth.rotation.x = PI;
        tooth.castShadow = false;
      }
    }

    // 전시 명패
    const plate = R(
      .83, .18, .12,
      '#b7bcbf',
      -.72, .43, .41,
      .022
    );

    plate.rotation.x = -.4;

    const name = label(
      .72, .13,
      'dino_plaque',
      'DINOSAUR',
      'FOSSIL EXHIBIT',
      -.72, .45, .479,
      '#b7bcbf',
      '#59636c'
    );

    name.rotation.x = -.4;
  }

  // ==========================================================
  // 43. ufo — 부유하는 UFO
  // 기존 hov:3 / bob:0 유지
  // ==========================================================

  if (t === 'ufo') {
    const g = new THREE.Group();
    const k = A.kit(o => g.add(o));

    // 하단 원반
    k.E(
      2.0, .43, 2.0,
      '#9daeba',
      0, 0, 0,
      {}, 24
    );

    // 상단 외장
    k.E(
      1.71, .34, 1.71,
      '#c6d0d7',
      0, .19, 0,
      {}, 24
    );

    // 중앙 관측실 하단
    k.C(
      .88, 1.02, .18,
      '#8397a6',
      0, .43, 0,
      24
    );

    // 외부 금속 링
    const rim = k.T(
      1.88, .08,
      '#748997',
      0, -.03, 0,
      36
    );

    rim.rotation.x = PI / 2;

    // 내부 조종석
    k.R(
      .55, .23, .38,
      '#576f83',
      0, .59, .02,
      .065
    );

    k.R(
      .42, .38, .20,
      '#778e9d',
      0, .76, -.23,
      .075
    );

    // 미니 외계인 파일럿
    k.E(
      .22, .23, .19,
      '#a9c9a3',
      0, .94, 0,
      {}, 14, false
    );

    for (const s of [-1, 1]) {
      const eye = k.E(
        .066, .082, .032,
        '#475761',
        s * .087,
        .96, .167,
        {}, 10, false
      );

      eye.rotation.z = s * -.27;

      k.E(
        .018, .021, .012,
        '#e6f3e8',
        s * .087 - .013,
        .985, .195,
        {}, 8, false
      );
    }

    k.E(
      .048, .014, .022,
      '#789b7a',
      0, .876, .174,
      {}, 8, false
    );

    k.R(
      .53, .095, .24,
      '#728b9b',
      0, .64, .24,
      .022
    );

    for (let i = 0; i < 4; i++) {
      k.B(
        .065, .015, .045,
        ['#a0d7b9', '#e8c582', '#a6c7ec', '#e3a9bd'][i],
        -.15 + i * .10,
        .70, .24,
        {}, false
      );
    }

    // 투명 돔은 상반구만 사용.
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(
        .90,
        24,
        12,
        0,
        TAU,
        0,
        PI / 2
      ),
      A.glass('#b7ddea', .34)
    );

    dome.position.y = .43;
    dome.scale.y = .90;
    dome.castShadow = false;
    dome.receiveShadow = false;

    g.add(dome);

    const domeRing = k.T(
      .90, .043,
      '#aebfc9',
      0, .43, 0,
      28
    );

    domeRing.rotation.x = PI / 2;

    // 원형 LED 12개
    for (let i = 0; i < 12; i++) {
      const a = i * TAU / 12;

      const x = Math.cos(a) * 1.73;
      const z = Math.sin(a) * 1.73;

      k.E(
        .145, .075, .145,
        '#718a99',
        x, -.08, z,
        {}, 10, false
      );

      k.E(
        .094, .045, .094,
        ['#a1e0c3', '#b0d5ef', '#e8d2a2'][i % 3],
        x, -.128, z,
        em(
          ['#67cba0', '#6ba8dc', '#cfb66c'][i % 3],
          .72
        ),
        10, false
      );
    }

    // 원반 하단 엔진
    k.C(
      .66, .79, .18,
      '#768b9d',
      0, -.37, 0,
      24
    );

    const engineRing = k.T(
      .62, .055,
      '#b5e4d5',
      0, -.48, 0,
      28,
      em('#7bdbb1', .7)
    );

    engineRing.rotation.x = PI / 2;

    k.C(
      .56, .56, .025,
      '#92d8c6',
      0, -.48, 0,
      24,
      em('#6abca5', .65),
      false
    );

    // 원반 외장 패널
    for (let i = 0; i < 8; i++) {
      const a = i * TAU / 8;

      const panel = k.R(
        .32, .025, .16,
        '#dce4e7',
        Math.cos(a) * 1.30,
        .385,
        Math.sin(a) * 1.30,
        .012, {}, false
      );

      panel.rotation.y = -a + PI / 2;
      panel.rotation.z = .10;
    }

    A.batch(g);

    // 기존 엔진의 애니메이션 인식 구조.
    g.position.y = 3;
    g.userData.hov = 3;
    g.userData.bob = 0;

    add(g);

    // 아래쪽 광선.
    // 별도의 PointLight 없이 투명 그라데이션 사용.
    const beamTex = A.canvas(
      'm2_ufo_beam',
      128, 256,
      ctx => {
        ctx.clearRect(0, 0, 128, 256);

        const gr = ctx.createLinearGradient(0, 0, 0, 256);

        gr.addColorStop(0, 'rgba(190,255,220,0)');
        gr.addColorStop(.20, 'rgba(190,255,220,.13)');
        gr.addColorStop(.65, 'rgba(190,255,220,.45)');
        gr.addColorStop(1, 'rgba(220,255,235,.80)');

        ctx.fillStyle = gr;
        ctx.fillRect(0, 0, 128, 256);

        for (let i = 0; i < 12; i++) {
          ctx.fillStyle = 'rgba(255,255,255,.055)';
          ctx.fillRect(i * 11, 0, 3, 256);
        }
      }
    );

    // 위쪽이 좁고 바닥으로 갈수록 넓어지는 광선.
    const beam = new THREE.Mesh(
      new THREE.CylinderGeometry(
        .55,
        1.40,
        2.50,
        24,
        1,
        true
      ),
      new THREE.MeshBasicMaterial({
        color: '#c1f5df',
        map: beamTex,
        transparent: true,
        opacity: .48,
        side: THREE.DoubleSide,
        depthWrite: false,
        blending: THREE.AdditiveBlending
      })
    );

    beam.position.y = 1.27;
    beam.castShadow = false;
    beam.receiveShadow = false;

    add(beam);

    // 광선 아래 바닥 빛 웅덩이.
    const pool = A.lightPool(
      0, 0,
      3.0, 3.0,
      '#b8e8d0',
      .24,
      .028
    );

    add(pool);

    // 희미한 착륙 원형 표시
    const groundRing = ring(
      1.15, .012,
      '#bde5d4',
      0, .034, 0,
      32,
      {
        transparent: true,
        opacity: .35,
        depthWrite: false,
        ...em('#79bfa3', .35)
      }
    );

    groundRing.castShadow = false;
  }

  // ==========================================================
  // makeFurn2 END
  //
  // 주의:
  // 이 함수에서는 scene.add를 호출하지 않음.
  // 모든 메시와 그룹은 인자로 받은 add()를 통해 추가.
  //
  // 최종 정적 메시 병합은 M1 makeFurn의
  // MAPART.batch(g)가 담당.
  //
  // spin / bob / hov가 있는 직속 객체는 유지.
  // 투명 유리 및 자식 객체가 있는 메시도 병합 제외.
  //
  // 원본 map_src.js의 43종 모두 구현 완료.
  // ==========================================================
}


// ============================================================
// PART M2 END
// ============================================================
//
// 전체 구현 목록:
//
// 01 partition    사무실 파티션
// 02 bookshelf    원목 책장
// 03 locker       사물함
// 04 printer      복합기
// 05 standdesk    스탠딩 데스크
// 06 projector    프로젝터 스크린
// 07 cactus       선인장
// 08 bonsai       분재
// 09 flowerbed    꽃 화단
// 10 palm         야자수
// 11 bamboo       대나무
// 12 clock        스탠드 시계
// 13 globe        회전 지구본
// 14 painting     풍경화 액자
// 15 trophy       트로피 진열장
// 16 bust         석고 흉상
// 17 lantern      종이등
// 18 disco        미러볼
// 19 chandelier   샹들리에
// 20 neonbar      네온 바
// 21 hammock      해먹
// 22 tent         캠핑 텐트
// 23 bed          침대
// 24 hottub       온수 욕조
// 25 popcorn      팝콘 머신
// 26 icecream     아이스크림 쇼케이스
// 27 ramen        라면 조리기
// 28 beer         드링크 바
// 29 dart         다트보드
// 30 foosball     테이블 축구
// 31 claw         인형뽑기
// 32 trampoline   트램펄린
// 33 ballpit      볼풀
// 34 drum         드럼 세트
// 35 basket       농구 게임기
// 36 snowman      눈사람
// 37 pumpkin      호박
// 38 gifts        선물상자
// 39 cherry       벚꽃 나무
// 40 pool         수영장
// 41 goldpile     골드바
// 42 dino         공룡 골격
// 43 ufo          UFO
//
// M1 24종 + M2 43종 = 총 67종.
//
// ============================================================
// 다음 PART M3 — init3D 리디자인 시작
// ============================================================
//
// M3 이후 작업:
// - 기존 renderer / scene / camera 설정 유지
// - SHF 이동 래퍼 유지
// - 도시 배경 및 사옥 외관
// - ZONES별 바닥 텍스처 적용
// - 벽지 / 걸레받이 / 몰딩 / 벽 상단 캡
// - 실제 개구부가 있는 창문과 창틀
// - 유리 파티션과 문틀
// - 사무실 개인 자리
// - 회의실 / 사장실 / 탕비실 / 화장실
// - 수면실 / 흡연실 / 로비 / 라운지
// - 이후 옥상 및 확장 사옥 전체
//
// 모든 기존 wall / obst 호출과 상호작용 좌표 유지.
// init3D 분할 코드의 연결 경계는 주석으로 명시.
// ============================================================