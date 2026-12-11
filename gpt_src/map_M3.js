// ============================================================
// 월루 컴퍼니 MAP ART V2
// PART M3 — init3D 리디자인 1/3
// Three.js r128
// ============================================================
//
// 적용 방법:
// M3 + M4 + 이후 init3D 파트를 순서대로 연결하여
// 기존 function init3D() 전체를 교체.
//
// M1의 MAPART, makeFurn 및 M2의 makeFurn2 필요.
//
// 중요:
// M3는 init3D 함수의 시작 부분이며 함수가 닫히지 않음.
// 코드 마지막에 M4를 그대로 이어 붙이는 구조.
// M3만 단독 실행하면 문법 오류가 발생하는 것이 정상.
//
// 이번 파트:
// - 기존 렌더러 / 카메라 / 조명 설정
// - SHF 좌표 이동 처리 보존
// - 도시 배경 및 사옥 외관
// - 구역별 바닥 텍스처
// - 공용 벽체 / 창문 / 몰딩 / 문틀
// - 사무실 개인 자리
// - 회의실 / 사장실 / 탕비실 / 화장실
// - 수면실 / 흡연실 / 로비 / 라운지
//
// 모든 기존 wall / obst 호출의 좌표 및 크기 유지.
// 실제 게임 렌더링과 전체 삼각형 수 검증은
// 나머지 init3D 파트를 연결한 이후 필요.
// ============================================================

function init3D() {
  if (R3) return;

  if (!window.THREE) {
    $('#hint3').textContent =
      '3D 엔진을 불러오지 못했어요 (인터넷 연결 필요)';
    return;
  }

  const view = $('#view');

  const renderer = new THREE.WebGLRenderer({
    antialias: true
  });

  renderer.setPixelRatio(
    Math.min(devicePixelRatio, LOWQ ? 1.5 : 2)
  );

  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;

  view.prepend(renderer.domElement);

  const scene = new THREE.Scene();

  scene.background = new THREE.Color('#a9c4dc');

  scene.fog = new THREE.Fog(
    '#a9c4dc',
    70,
    300
  );

  const camera = new THREE.PerspectiveCamera(
    50, 1, .1, 600
  );

  scene.add(
    new THREE.HemisphereLight(
      0xf4f6ff,
      0x8a7a62,
      .62
    )
  );

  const sun = new THREE.DirectionalLight(
    0xfff4e0,
    .55
  );

  sun.position.set(12, 26, 10);
  sun.castShadow = true;

  sun.shadow.mapSize.set(
    LOWQ ? 1024 : 2048,
    LOWQ ? 1024 : 2048
  );

  Object.assign(sun.shadow.camera, {
    left: -30,
    right: 30,
    top: 24,
    bottom: -24,
    near: 1,
    far: 80
  });

  scene.add(sun);
  scene.add(sun.target);

  // ==========================================================
  // 기존 SHF 이동 래퍼
  // 반드시 보존.
  //
  // 조명 및 엔진 초기화 외의 맵 모델은
  // scene.add가 아닌 add()를 통해 추가.
  // ==========================================================

  const add = o => {
    const H = window.SHF;

    if (H) {
      const p = o.position;

      if (
        p.x >= H.r[0] - 1 &&
        p.x <= H.r[1] + 1 &&
        p.z >= H.r[2] - 1 &&
        p.z <= H.r[3] + 1
      ) {
        p.x += H.d[0];
        p.z += H.d[1];
      }
    }

    scene.add(o);

    return o;
  };

  THEMEON = THC();
  themeNames();

  // ==========================================================
  // M3-A. 공용 레벨 모델링 도구
  // 이후 M4, M5에서도 그대로 사용.
  // ==========================================================

  const A = MAPART;
  const P = A.P;

  const PI = Math.PI;
  const TAU = PI * 2;

  const MP = {
    white: '#f2f0e9',
    cream: '#e9e5da',
    ivory: '#f7f4eb',

    oak: '#bc9870',
    oakLight: '#d8b992',
    walnut: '#82634e',
    walnutDark: '#624a3a',

    metal: '#a4b2bd',
    frame: '#7b8995',
    graphite: '#48515c',
    black: '#333a44',

    navy: '#536b91',
    blue: '#789bc1',
    sage: '#89a895',
    green: '#669479',
    forest: '#426c54',

    pink: '#d496a9',
    rose: '#bd7885',
    gold: '#d6b67a',

    glass: '#c1dce5'
  };

  const lvMaterialCache = new Map();

  function lvMat(c, o = {}) {
    if (c && c.isMaterial) return c;

    const key =
      String(c) + ':' +
      Object.keys(o).sort().map(k => {
        const v = o[k];

        if (v && v.isTexture) {
          return k + '=' + v.uuid;
        }

        if (v && v.isColor) {
          return k + '=' + v.getHexString();
        }

        return k + '=' + String(v);
      }).join('|');

    if (!lvMaterialCache.has(key)) {
      lvMaterialCache.set(key, M(c, o));
    }

    return lvMaterialCache.get(key);
  }

  // ----------------------------------------------------------
  // 모서리 노멀을 보정한 저폴리 라운드 박스.
  // 반복되는 사무실 가구에 사용할 경량 버전.
  // ----------------------------------------------------------

  function lvRoundGeo(w, h, d, radius = .04) {
    const r = Math.max(
      0,
      Math.min(radius, w * .45, h * .45, d * .45)
    );

    if (r < .008) {
      return new THREE.BoxGeometry(w, h, d);
    }

    const g = new THREE.BoxGeometry(
      1, 1, 1,
      3, 3, 3
    );

    const p = g.attributes.position;
    const n = g.attributes.normal;

    const hx = w / 2;
    const hy = h / 2;
    const hz = d / 2;

    const ix = hx - r;
    const iy = hy - r;
    const iz = hz - r;

    function remap(v, outer, inner) {
      return Math.abs(v) > .49
        ? Math.sign(v) * outer
        : Math.sign(v) * inner;
    }

    for (let i = 0; i < p.count; i++) {
      const ox = n.getX(i);
      const oy = n.getY(i);
      const oz = n.getZ(i);

      const x = remap(p.getX(i), hx, ix);
      const y = remap(p.getY(i), hy, iy);
      const z = remap(p.getZ(i), hz, iz);

      const bx = Math.max(-ix, Math.min(ix, x));
      const by = Math.max(-iy, Math.min(iy, y));
      const bz = Math.max(-iz, Math.min(iz, z));

      let nx = x - bx;
      let ny = y - by;
      let nz = z - bz;

      const len = Math.hypot(nx, ny, nz);

      if (len > .000001) {
        nx /= len;
        ny /= len;
        nz /= len;
      } else {
        nx = ox;
        ny = oy;
        nz = oz;
      }

      p.setXYZ(
        i,
        bx + nx * r,
        by + ny * r,
        bz + nz * r
      );

      n.setXYZ(i, nx, ny, nz);
    }

    p.needsUpdate = true;
    n.needsUpdate = true;

    g.computeBoundingBox();
    g.computeBoundingSphere();

    return g;
  }

  // ----------------------------------------------------------
  // 정적인 레벨 모델 그룹 생성기.
  //
  // 모든 내부 모델은 로컬 좌표로 생성.
  // 그룹의 최종 위치만 add()에서 SHF 적용.
  // ----------------------------------------------------------

  function lvModel(
    x, z,
    build,
    rotation = 0,
    scale = 1,
    y = 0
  ) {
    const g = new THREE.Group();

    const k = A.kit(o => g.add(o));

    function R(
      w, h, d, c,
      x = 0, y = 0, z = 0,
      radius = .04,
      options = {},
      cast = Math.max(w, h, d) > .65
    ) {
      const m = new THREE.Mesh(
        lvRoundGeo(w, h, d, radius),
        lvMat(c, options)
      );

      m.position.set(x, y, z);

      m.castShadow = cast;
      m.receiveShadow = true;

      g.add(m);

      return m;
    }

    const B = (
      w, h, d, c,
      x = 0, y = 0, z = 0,
      options = {},
      cast = Math.max(w, h, d) > .65
    ) => {
      const m = new THREE.Mesh(
        new THREE.BoxGeometry(w, h, d),
        lvMat(c, options)
      );

      m.position.set(x, y, z);
      m.castShadow = cast;
      m.receiveShadow = true;

      g.add(m);

      return m;
    };

    const W = (
      w, h, d, c,
      x = 0, y = 0, z = 0,
      radius = .035
    ) => R(
      w, h, d, c,
      x, y, z, radius,
      {
        map: A.pattern(
          'wood',
          Math.max(1, Math.round(w / 1.4)),
          Math.max(1, Math.round(d / 1.4))
        )
      }
    );

    const F = (
      w, h, d, c,
      x = 0, y = 0, z = 0,
      radius = .065
    ) => R(
      w, h, d, c,
      x, y, z, radius,
      { map: A.pattern('fabric', 2, 2) }
    );

    const G = (
      w, h, d,
      x = 0, y = 0, z = 0,
      opacity = .22,
      color = MP.glass
    ) => B(
      w, h, d,
      A.glass(color, opacity),
      x, y, z,
      {}, false
    );

    build(
      {
        ...k,
        B, R, W, F, G
      },
      g
    );

    A.batch(g);

    g.position.set(x, y, z);
    g.rotation.y = rotation;

    if (typeof scale === 'number') {
      g.scale.setScalar(scale);
    } else {
      g.scale.set(...scale);
    }

    return add(g);
  }

  // makeFurn의 모델을 고정 소품으로 배치할 때 사용.
  // 새 충돌 상자를 만들지 않으므로 기존 obst와 중복되지 않음.

  function lvFurn(
    type,
    x, z,
    rotation = 0,
    scale = 1,
    y = 0
  ) {
    const g = makeFurn(type);

    g.position.set(x, y, z);
    g.rotation.y = rotation;

    if (typeof scale === 'number') {
      g.scale.setScalar(scale);
    } else {
      g.scale.set(...scale);
    }

    return add(g);
  }

  // 바닥 또는 가구 위의 이미지 평면.

  function lvPlane(
    w, h,
    material,
    x, y, z,
    rx = 0,
    ry = 0,
    rz = 0,
    receive = true
  ) {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, h),
      material
    );

    m.position.set(x, y, z);
    m.rotation.set(rx, ry, rz);

    m.castShadow = false;
    m.receiveShadow = receive;

    return add(m);
  }

  // 바닥 조명 데칼.
  // 실제 PointLight를 생성하지 않음.

  function lvLight(
    x, z,
    w = 3.4,
    d = 3.4,
    color = '#ffe8b6',
    opacity = .18,
    y = .029
  ) {
    return add(
      A.lightPool(
        x, z, w, d,
        color, opacity, y
      )
    );
  }

  // 간판용 텍스처.

  function lvLabelTex(
    key,
    title,
    subtitle = '',
    bg = '#435b67',
    fg = '#f6f1e7'
  ) {
    return A.canvas(
      'map_label_' + key + '_' + bg + '_' + fg,
      512, 128,
      ctx => {
        ctx.fillStyle = bg;
        ctx.fillRect(0, 0, 512, 128);

        ctx.strokeStyle = 'rgba(255,255,255,.18)';
        ctx.lineWidth = 3;
        ctx.strokeRect(8, 8, 496, 112);

        ctx.fillStyle = fg;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        ctx.font =
          'bold 42px Pretendard, "Malgun Gothic", sans-serif';

        ctx.fillText(
          title,
          256,
          subtitle ? 47 : 64,
          460
        );

        if (subtitle) {
          ctx.font =
            '18px Pretendard, "Malgun Gothic", sans-serif';

          ctx.fillText(
            subtitle,
            256,
            91,
            460
          );
        }
      }
    );
  }

  function lvSign(
    key,
    title,
    subtitle,
    w, h,
    x, y, z,
    rotation = 0,
    bg = '#435b67',
    fg = '#f6f1e7'
  ) {
    return lvModel(
      x, z,
      (k, g) => {
        k.R(
          w + .08,
          h + .08,
          .07,
          MP.walnutDark,
          0, 0, 0,
          .025
        );

        const p = new THREE.Mesh(
          new THREE.PlaneGeometry(w, h),
          new THREE.MeshLambertMaterial({
            map: lvLabelTex(
              key,
              title,
              subtitle,
              bg,
              fg
            )
          })
        );

        p.position.z = .039;
        p.castShadow = false;

        g.add(p);
      },
      rotation,
      1,
      y
    );
  }

  // ==========================================================
  // M3-B. 도시 배경 / 사옥 외관
  // ==========================================================

  const wt = A.canvas(
    'map_city_facade',
    256, 256,
    (g, w, h, random) => {
      g.fillStyle = '#dde2e3';
      g.fillRect(0, 0, w, h);

      const columns = 4;
      const rows = 8;

      const cw = w / columns;
      const ch = h / rows;

      for (let row = 0; row < rows; row++) {
        for (let col = 0; col < columns; col++) {
          const x = col * cw;
          const y = row * ch;

          // 바깥쪽 알루미늄 외장.
          g.fillStyle = '#b9c1c6';
          g.fillRect(x + 3, y + 3, cw - 6, ch - 6);

          const lit = random() < .16;

          const gradient = g.createLinearGradient(
            x, y,
            x + cw, y + ch
          );

          if (lit) {
            gradient.addColorStop(0, '#e7d4a3');
            gradient.addColorStop(1, '#aa9d7d');
          } else {
            gradient.addColorStop(0, '#a3bdce');
            gradient.addColorStop(.45, '#8099ac');
            gradient.addColorStop(1, '#596f83');
          }

          g.fillStyle = gradient;

          g.fillRect(
            x + 6,
            y + 6,
            cw - 12,
            ch - 12
          );

          // 반사광.
          g.fillStyle = 'rgba(255,255,255,.12)';

          g.beginPath();
          g.moveTo(x + 9, y + 7);
          g.lineTo(x + cw * .55, y + 7);
          g.lineTo(x + cw * .32, y + ch - 7);
          g.lineTo(x + 9, y + ch - 7);
          g.closePath();
          g.fill();

          // 창틀.
          g.fillStyle = '#c6cfd3';
          g.fillRect(
            x + cw / 2 - 1,
            y + 5,
            2,
            ch - 10
          );

          g.fillStyle = 'rgba(60,74,85,.13)';
          g.fillRect(x, y + ch - 2, cw, 2);
        }
      }
    },
    1, 1, true
  );

  wt.wrapS = wt.wrapT = THREE.RepeatWrapping;

  const facadeCache = new Map();

  function facadeTex(w, h) {
    const rx = Math.max(1, Math.round(w / 6));
    const rz = Math.max(1, Math.round(h / 12));

    const key = rx + ':' + rz;

    if (!facadeCache.has(key)) {
      const t = wt.clone();

      t.wrapS = t.wrapT = THREE.RepeatWrapping;
      t.repeat.set(rx, rz);

      t.needsUpdate = true;

      facadeCache.set(key, t);
    }

    return facadeCache.get(key);
  }

  // 기존 bld 시그니처 유지.
  // 이후 별관 생성에서도 재사용.

  const bld = (w, h, d, x, z, top, c) => {
    const front = lvMat(c, {
      map: facadeTex(w, h)
    });

    const side = lvMat(c, {
      map: facadeTex(d, h)
    });

    const roofMat = lvMat('#8d99a3');

    const m = new THREE.Mesh(
      new THREE.BoxGeometry(w, h, d),
      [
        side,
        side,
        roofMat,
        roofMat,
        front,
        front
      ]
    );

    m.position.set(
      x,
      top - h / 2,
      z
    );

    // 멀리 있는 도시 건물은 그림자 렌더링 제외.
    m.castShadow = false;
    m.receiveShadow = false;

    add(m);

    return m;
  };

  // 기존 사옥 위치 및 크기 그대로.

  bld(
    50.4, 60, 36.4,
    0, 0, -.21,
    '#8b96a5'
  );

  bld(
    50.4, 60, 92.4,
    0, 64.2, -.21,
    '#8b96a5'
  );

  bld(
    21.4, 60, 128.4,
    35.5, 46, -.21,
    '#8b96a5'
  );

  bld(
    23.4, 60, 92.4,
    -36.5, 64.2, -.21,
    '#8b96a5'
  );

  bld(
    94.4, 60, 40.4,
    -1, 130.2, -.21,
    '#8b96a5'
  );

  bld(
    40, 60, 30,
    70, 0, -.41,
    '#9aa3ae'
  );

  // ----------------------------------------------------------
  // 도시 지면
  // ----------------------------------------------------------

  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(900, 900),
    M('#79838b')
  );

  ground.rotation.x = -PI / 2;
  ground.position.y = -60;
  ground.castShadow = false;

  add(ground);

  // 차선 표시가 들어간 도로 텍스처.
  // 추가 도로 메시 없이 원본 도로 평면에 적용.

  function roadTexture(horizontal, repeat) {
    return A.canvas(
      'map_road_' + horizontal,
      256, 256,
      g => {
        g.fillStyle = '#616a73';
        g.fillRect(0, 0, 256, 256);

        if (horizontal) {
          g.fillStyle = '#afb5b8';
          g.fillRect(0, 0, 256, 17);
          g.fillRect(0, 239, 256, 17);

          g.fillStyle = '#e6d3a2';
          g.fillRect(0, 126, 256, 4);

          g.fillStyle = '#c6cbd0';

          for (let x = 0; x < 256; x += 80) {
            g.fillRect(x, 63, 45, 3);
            g.fillRect(x, 190, 45, 3);
          }
        } else {
          g.fillStyle = '#afb5b8';
          g.fillRect(0, 0, 17, 256);
          g.fillRect(239, 0, 17, 256);

          g.fillStyle = '#e6d3a2';
          g.fillRect(126, 0, 4, 256);

          g.fillStyle = '#c6cbd0';

          for (let y = 0; y < 256; y += 80) {
            g.fillRect(63, y, 3, 45);
            g.fillRect(190, y, 3, 45);
          }
        }
      },
      horizontal ? repeat : 1,
      horizontal ? 1 : repeat,
      true
    );
  }

  for (const [x, z, w, d] of [
    [35, 26, 600, 9],
    [35, -26, 600, 9],
    [-40, 0, 9, 600],
    [110, 0, 9, 600]
  ]) {
    const horizontal = w > d;

    const r = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      new THREE.MeshLambertMaterial({
        map: roadTexture(
          horizontal,
          Math.round(Math.max(w, d) / 12)
        )
      })
    );

    r.rotation.x = -PI / 2;
    r.position.set(x, -59.9, z);

    r.castShadow = false;
    r.receiveShadow = false;

    add(r);
  }

  // 기존 랜덤 도시 건물 배치 로직 유지.

  {
    const r = seeded(42);

    let n = 0;

    while (n < (LOWQ ? 36 : 80)) {
      const a = r() * TAU;
      const dist = 45 + r() * 170;

      const x = 35 + Math.cos(a) * dist;
      const z = Math.sin(a) * dist;

      if (
        (
          x > -58 && x < 56 &&
          z > -26 && z < 158
        ) ||
        (
          x > 40 && x < 100 &&
          z > -24 && z < 24
        ) ||
        (
          x > -100 && x < -40 &&
          z > -24 && z < 24
        ) ||
        (
          x > 100 && x < 240 &&
          z > -24 && z < 24
        )
      ) {
        continue;
      }

      const w = 8 + r() * 14;
      const d = 8 + r() * 14;
      const h = 30 + r() * 95;

      bld(
        w, h, d,
        x, z,
        -60 + h,
        [
          '#8b96a5',
          '#a3acb8',
          '#7c8796',
          '#b5aca0',
          '#6f7b8a'
        ][Math.floor(r() * 5)]
      );

      n++;
    }
  }

  // 도시 배경과 실제 게임 맵의 구분 인덱스.
  // 기존 areaObjs 처리에서 사용.

  const iB = scene.children.length;

  // ==========================================================
  // M3-C. 구역별 바닥
  // ==========================================================

  // 기존 메인 플로어 객체명과 크기 유지.
  // R3.floors에 사용되므로 삭제하거나 이름 변경 금지.

  const ft = A.pattern(
    'tile',
    25,
    18
  );

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(50, 36),
    M('#c9bca5', {
      map: ft
    })
  );

  floor.rotation.x = -PI / 2;
  floor.castShadow = false;
  floor.receiveShadow = true;

  add(floor);

  // 기존 ZONES의 사각형 범위는 변경하지 않음.
  // f가 지정된 기존 구역 전부 텍스처 적용.
  // 옥상 바닥은 M4에서 별도로 생성.

  for (const q of ZONES) {
    if (!q.f || q.id === 'roof') continue;

    const style = A.floorStyle(q.id, q.f);

    const w = q.x1 - q.x0;
    const d = q.z1 - q.z0;

    const x = (q.x0 + q.x1) / 2;
    const z = (q.z0 + q.z1) / 2;

    const m = A.floor(
      w, d,
      x, z,
      style.kind,
      style.color,
      .012
    );

    m.castShadow = false;

    add(m);
  }

  // 기존 f:null인 업무 구역과 라운지.
  // 확장 사옥 바닥은 이후 M4~M5에서 처리.

  for (const q of ZONES) {
    if (
      q.id !== 'work' &&
      q.id !== 'lounge'
    ) {
      continue;
    }

    const style = A.floorStyle(q.id, q.f);

    add(
      A.floor(
        q.x1 - q.x0,
        q.z1 - q.z0,
        (q.x0 + q.x1) / 2,
        (q.z0 + q.z1) / 2,
        style.kind,
        style.color,
        .012
      )
    );
  }

  // ----------------------------------------------------------
  // 업무 구역 기존 카펫 범위 유지.
  // 원본의 22 x 18 / (-13.5, 1.5).
  // ----------------------------------------------------------

  const carpet = A.floor(
    22, 18,
    -13.5, 1.5,
    'carpet',
    '#71859f',
    .023
  );

  carpet.castShadow = false;

  add(carpet);

  // 카펫의 얇은 외곽 마감.
  // 실제 충돌은 추가하지 않음.

  lvModel(-13.5, 1.5, k => {
    for (const z of [-8.975, 8.975]) {
      k.B(
        22, .012, .05,
        '#5f7188',
        0, .026, z,
        {}, false
      );
    }

    for (const x of [-10.975, 10.975]) {
      k.B(
        .05, .012, 18,
        '#5f7188',
        x, .026, 0,
        {}, false
      );
    }
  });

  // ----------------------------------------------------------
  // 로비의 바닥 방향 표시.
  // 텍스처 데칼이므로 이동 경로에 영향 없음.
  // ----------------------------------------------------------

  const lobbyFloorTex = A.canvas(
    'map_lobby_floor_detail',
    512, 128,
    g => {
      g.clearRect(0, 0, 512, 128);

      g.strokeStyle = 'rgba(117,105,89,.35)';
      g.lineWidth = 3;

      g.strokeRect(8, 8, 496, 112);
      g.strokeRect(16, 16, 480, 96);

      g.fillStyle = 'rgba(104,110,111,.65)';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.font = 'bold 39px sans-serif';

      g.fillText('WOLLU COMPANY', 256, 55);

      g.font = '15px sans-serif';
      g.fillText('OFFICE & LIFESTYLE', 256, 91);
    }
  );

  lvPlane(
    5.8, 1.45,
    new THREE.MeshLambertMaterial({
      map: lobbyFloorTex,
      transparent: true,
      depthWrite: false
    }),
    13, .025, 13.65,
    -PI / 2
  );

  // ==========================================================
  // M3-D. 벽체 / 창문 / 몰딩 라이브러리
  // ==========================================================

  const wallGlassMat = A.glass(
    '#c2dce8',
    .23
  );

  const windowGlassMat = A.glass(
    '#b7d9ed',
    .18
  );

  const frameMat = lvMat('#a2b0bb');
  const frameDarkMat = lvMat('#7c8c98');
  const capMat = lvMat('#e8e9e5');

  // ----------------------------------------------------------
  // 실제 창 개구부 정보.
  // 기존 8개 창문의 위치와 높이 그대로.
  //
  // 기존 wall()의 충돌 데이터는 벽 전체를 유지.
  // 즉, 유리창으로 캐릭터가 통과할 수 없음.
  // ----------------------------------------------------------

  const northWindowOpenings = [];

  for (let i = 0; i < 5; i++) {
    northWindowOpenings.push({
      x: -22 + i * 3.6,
      y: 2.2,
      w: 2.6,
      h: 1.8
    });
  }

  for (let i = 0; i < 3; i++) {
    northWindowOpenings.push({
      x: 3 + i * 4,
      y: 2.4,
      w: 2.6,
      h: 1.8
    });
  }

  function windowFrameLocal(
    k, x, y,
    w, h,
    depth = .25
  ) {
    const fw = .085;

    // 창문을 채우는 투명 유리.

    k.B(
      w - fw * 2,
      h - fw * 2,
      .035,
      windowGlassMat,
      x, y, 0,
      {}, false
    );

    // 외곽 창틀.

    for (const xx of [
      x - w / 2 + fw / 2,
      x + w / 2 - fw / 2
    ]) {
      k.B(
        fw, h, depth + .065,
        frameMat,
        xx, y, 0
      );
    }

    for (const yy of [
      y - h / 2 + fw / 2,
      y + h / 2 - fw / 2
    ]) {
      k.B(
        w, fw, depth + .065,
        frameMat,
        x, yy, 0
      );
    }

    // 중앙 멀리언 및 수평 프레임.

    k.B(
      .055, h - .12, depth * .70,
      frameMat,
      x, y, 0,
      {}, false
    );

    k.B(
      w - .12, .055, depth * .70,
      frameMat,
      x, y - .30, 0,
      {}, false
    );

    // 두꺼운 하단 창턱.

    k.B(
      w + .10,
      .095,
      depth + .24,
      '#e1e4e2',
      x,
      y - h / 2 - .025,
      .045
    );

    // 유리의 얇은 반사선.
    // 실내외 양쪽에서 보이도록 각각 배치.

    for (const side of [-1, 1]) {
      k.B(
        .032,
        h * .65,
        .005,
        '#eef9ff',
        x - w * .35,
        y + .03,
        side * .023,
        {
          transparent: true,
          opacity: .32,
          depthWrite: false
        },
        false
      );

      k.B(
        w * .25,
        .022,
        .006,
        '#f5fbff',
        x + w * .23,
        y + h * .34,
        side * .025,
        {
          transparent: true,
          opacity: .22,
          depthWrite: false
        },
        false
      );
    }

    // 미니어처 잠금 손잡이.

    k.R(
      .025, .15, .055,
      MP.frame,
      x + .07,
      y - .10,
      depth * .42,
      .008,
      {}, false
    );
  }

  // ----------------------------------------------------------
  // 벽체용 재질 선택
  // ----------------------------------------------------------

  function wallSurface(c) {
    const color = String(c).toLowerCase();

    if (
      color === '#8a6a4a' ||
      color === '#6b4b2e'
    ) {
      return 'wood';
    }

    if (
      color === '#525b7a' ||
      color === '#33263f' ||
      color === '#2a1f3d'
    ) {
      return 'acoustic';
    }

    if (
      color === '#cfe3ea' ||
      color === '#e3d9c6'
    ) {
      return 'ceramic';
    }

    return 'wallpaper';
  }

  // ----------------------------------------------------------
  // 공용 wall() 교체.
  //
  // 원본 WALLS.push 공식 및 모든 호출 좌표 유지.
  // M4, M5의 벽 호출에서도 그대로 재사용.
  // ----------------------------------------------------------

  const wall = (
    x0, z0,
    x1, z1,
    h, c, o
  ) => {
    const w = Math.abs(x1 - x0) || .25;
    const d = Math.abs(z1 - z0) || .25;

    const cx = (x0 + x1) / 2;
    const cz = (z0 + z1) / 2;

    const alongX =
      Math.abs(x1 - x0) >= Math.abs(z1 - z0);

    const len = alongX ? w : d;
    const thickness = .25;

    const rotation = alongX ? 0 : -PI / 2;

    const transparent = Boolean(
      o && o.transparent
    );

    const hasWindows =
      alongX &&
      z0 === -18 &&
      z1 === -18 &&
      x0 === -25 &&
      x1 === 25 &&
      h === 4.2;

    lvModel(
      cx, cz,
      k => {
        // ----------------------------------------------------
        // 1. 유리 파티션
        // ----------------------------------------------------

        if (transparent) {
          const baseH = h > 2 ? .18 : .13;

          k.B(
            len, baseH, thickness,
            '#aab6bd',
            0, baseH / 2, 0
          );

          k.B(
            len,
            .075,
            thickness + .035,
            frameDarkMat,
            0, h - .0375, 0
          );

          k.B(
            len,
            .065,
            thickness + .015,
            frameMat,
            0, baseH, 0
          );

          const n = Math.max(
            1,
            Math.ceil(len / 2.4)
          );

          const span = len / n;

          for (let i = 0; i < n; i++) {
            const x =
              -len / 2 +
              span * (i + .5);

            k.B(
              Math.max(.015, span - .055),
              Math.max(.05, h - baseH - .12),
              .045,
              wallGlassMat,
              x,
              baseH + (h - baseH - .12) / 2,
              0,
              {}, false
            );

            // 실내 유리의 안전 표시 띠.

            const stripeY =
              h > 2
                ? 1.10
                : h * .58;

            k.B(
              Math.max(.015, span - .08),
              .055,
              .006,
              '#e0f0f2',
              x,
              stripeY,
              .027,
              {
                transparent: true,
                opacity: .48,
                depthWrite: false
              },
              false
            );

            k.B(
              Math.max(.015, span - .08),
              .055,
              .006,
              '#e0f0f2',
              x,
              stripeY,
              -.027,
              {
                transparent: true,
                opacity: .48,
                depthWrite: false
              },
              false
            );

            k.B(
              .018,
              h * .43,
              .007,
              '#f2fbff',
              x - span * .30,
              h * .65,
              .028,
              {
                transparent: true,
                opacity: .28,
                depthWrite: false
              },
              false
            );
          }

          // 수직 프레임 및 양 끝 문설주.

          for (let i = 0; i <= n; i++) {
            const x =
              -len / 2 +
              .035 +
              (len - .07) * i / n;

            k.B(
              .07,
              h,
              thickness + .025,
              frameMat,
              x, h / 2, 0
            );
          }
        }

        // ----------------------------------------------------
        // 2. 실제 개구부가 있는 외벽
        // ----------------------------------------------------

        else if (hasWindows) {
          const wallMat = A.surface(
            'wallpaper',
            c,
            4, 4.2
          );

          const leftEdge = -len / 2;
          const rightEdge = len / 2;

          const openings = northWindowOpenings
            .map(q => ({
              ...q,
              x: q.x - cx,
              left: q.x - cx - q.w / 2,
              right: q.x - cx + q.w / 2
            }))
            .sort((a, b) => a.left - b.left);

          let cursor = leftEdge;

          for (const win of openings) {
            // 창문 사이의 불투명 벽.

            if (win.left > cursor) {
              const gap = win.left - cursor;

              k.B(
                gap, h, thickness,
                wallMat,
                cursor + gap / 2,
                h / 2,
                0
              );
            }

            const bottom =
              win.y - win.h / 2;

            const top =
              win.y + win.h / 2;

            if (bottom > 0) {
              k.B(
                win.w,
                bottom,
                thickness,
                wallMat,
                win.x,
                bottom / 2,
                0
              );
            }

            if (top < h) {
              k.B(
                win.w,
                h - top,
                thickness,
                wallMat,
                win.x,
                top + (h - top) / 2,
                0
              );
            }

            windowFrameLocal(
              k,
              win.x,
              win.y,
              win.w,
              win.h,
              thickness
            );

            cursor = win.right;
          }

          if (cursor < rightEdge) {
            const gap = rightEdge - cursor;

            k.B(
              gap, h, thickness,
              wallMat,
              cursor + gap / 2,
              h / 2,
              0
            );
          }

          // 외벽 걸레받이.

          for (const side of [-1, 1]) {
            k.B(
              len,
              .13,
              .055,
              '#bcc0ba',
              0,
              .065,
              side * .143
            );
          }

          // 상단 마감 캡.

          k.B(
            len + .02,
            .075,
            thickness + .065,
            capMat,
            0,
            h - .0375,
            0
          );

          // 창문 사이의 구조 기둥.

          for (const x of [
            -24.85,
            -9.40,
            .30,
            13.10,
            24.85
          ]) {
            k.B(
              .22,
              h - .075,
              .30,
              '#d8dddc',
              x - cx,
              (h - .075) / 2,
              0
            );
          }
        }

        // ----------------------------------------------------
        // 3. 일반 벽 / 낮은 카메라용 벽
        // ----------------------------------------------------

        else {
          const kind = wallSurface(c);

          const mat = A.surface(
            kind,
            c,
            len,
            h,
            o || {}
          );

          k.B(
            len,
            h,
            thickness,
            mat,
            0, h / 2, 0
          );

          const baseColor =
            kind === 'wood'
              ? '#6d5441'
              : kind === 'acoustic'
                ? '#424e64'
                : '#b8bfbd';

          const trimColor =
            kind === 'wood'
              ? '#af9474'
              : kind === 'acoustic'
                ? '#69798e'
                : '#e5e7e2';

          for (const side of [-1, 1]) {
            // 걸레받이.

            k.B(
              len,
              Math.min(.13, h * .18),
              .045,
              baseColor,
              0,
              Math.min(.065, h * .09),
              side * .143
            );

            // 벽 높이에 따른 중간 몰딩.

            if (
              h > 2.0 &&
              kind !== 'acoustic'
            ) {
              k.B(
                len,
                .045,
                .030,
                trimColor,
                0,
                .98,
                side * .142,
                {}, false
              );
            }

            // 벽 상단 몰딩.

            if (h > 2) {
              k.B(
                len,
                .075,
                .055,
                trimColor,
                0,
                h - .13,
                side * .143
              );
            }
          }

          // 노출된 벽 윗면의 캡.
          // 원래 높이를 넘지 않도록 배치.

          k.B(
            len + .025,
            .065,
            thickness + .065,
            trimColor,
            0,
            h - .0325,
            0
          );

          // 벽 양쪽 끝 구조 마감.

          for (const x of [
            -len / 2 + .045,
            len / 2 - .045
          ]) {
            k.B(
              .09,
              Math.max(.04, h - .06),
              thickness + .045,
              trimColor,
              x,
              (h - .06) / 2,
              0
            );
          }

          // 길고 높은 벽의 구조 기둥.
          // 벽면과 거의 같은 두께이므로 통행로 침범 최소화.

          if (
            len > 7 &&
            h > 2.8
          ) {
            const count =
              Math.ceil(len / 7);

            for (let i = 1; i < count; i++) {
              const x =
                -len / 2 +
                len * i / count;

              k.B(
                .18,
                h - .07,
                thickness + .07,
                trimColor,
                x,
                (h - .07) / 2,
                0
              );
            }
          }
        }
      },
      rotation
    );

    // --------------------------------------------------------
    // 원본 충돌 데이터 — 변경 금지.
    // --------------------------------------------------------

    WALLS.push({
      x0: Math.min(x0, x1) - .125,
      x1: Math.max(x0, x1) + .125,
      z0: Math.min(z0, z1) - .125,
      z1: Math.max(z0, z1) + .125
    });
  };

  // ----------------------------------------------------------
  // 열린 출입구 문틀.
  //
  // x0,z0 ~ x1,z1은 기존 출입구 양 끝점.
  // 문짝이나 충돌은 추가하지 않음.
  // 상단 프레임은 기존 벽 높이 안에서 생성.
  // ----------------------------------------------------------

  function doorFrame(
    x0, z0,
    x1, z1,
    h = 2.6,
    color = '#c8ceca',
    labelText = ''
  ) {
    const alongX =
      Math.abs(x1 - x0) >= Math.abs(z1 - z0);

    const len = alongX
      ? Math.abs(x1 - x0)
      : Math.abs(z1 - z0);

    const x = (x0 + x1) / 2;
    const z = (z0 + z1) / 2;

    lvModel(
      x, z,
      (k, g) => {
        // 기존 벽 끝 방향으로 돌출시켜
        // 출입구의 실제 너비는 줄이지 않음.

        for (const side of [-1, 1]) {
          k.B(
            .10,
            h,
            .32,
            color,
            side * (len / 2 + .05),
            h / 2,
            0
          );

          k.B(
            .035,
            h - .15,
            .335,
            '#9aa7af',
            side * (len / 2 + .018),
            (h - .15) / 2,
            0,
            {}, false
          );
        }

        // 출입구 상부 프레임.
        // 플레이어 통행 높이 확보.

        if (h >= 2.3) {
          k.B(
            len + .20,
            .10,
            .33,
            color,
            0,
            h - .05,
            0
          );

          k.B(
            len + .20,
            .035,
            .35,
            '#e6e7e1',
            0,
            h - .13,
            0,
            {}, false
          );
        }

        // 바닥 문턱 금속 마감.
        // 평평한 장식으로만 사용.

        k.B(
          len,
          .008,
          .27,
          '#b8c2c6',
          0,
          .025,
          0,
          {}, false
        );

        // 출입구 상단 안내판.

        if (labelText && h >= 2.3) {
          const tex = lvLabelTex(
            'door_' + labelText,
            labelText,
            '',
            '#586d78',
            '#f5f2e8'
          );

          const mat = new THREE.MeshLambertMaterial({
            map: tex
          });

          const sw = Math.min(1.48, len * .64);

          for (const side of [-1, 1]) {
            k.R(
              sw + .06,
              .245,
              .045,
              '#667985',
              0,
              h - .18,
              side * .20,
              .018,
              {}, false
            );

            const p = new THREE.Mesh(
              new THREE.PlaneGeometry(
                sw,
                .19
              ),
              mat
            );

            p.position.set(
              0,
              h - .18,
              side * .226
            );

            p.rotation.y =
              side === 1 ? 0 : PI;

            p.castShadow = false;

            g.add(p);
          }
        }
      },
      alongX ? 0 : -PI / 2
    );
  }

  const glass = {
    transparent: true,
    opacity: .35
  };

  // ==========================================================
  // M3-E. 본관 벽체
  // 기존 wall() 호출 전체 보존.
  // ==========================================================

  // 외벽

  wall(-25, -18, 25, -18, 4.2, '#eef0f2');
  wall(-25, -18, -25, 18, 4.2, '#e6e9ec');

  wall(25, -18, 25, -8.5, 1.1, '#cfd5dc');
  wall(25, -5.5, 25, 4.2, 1.1, '#cfd5dc');
  wall(25, 6.8, 25, 18, 1.1, '#cfd5dc');

  wall(-25, 18, -9, 18, 1.1, '#cfd5dc');
  wall(9, 18, 25, 18, 1.1, '#cfd5dc');

  // 회의실 유리 파티션

  wall(-11, -18, -11, -9, 2.6, '#bfe0f5', glass);
  wall(-25, -9, -15.5, -9, 2.6, '#bfe0f5', glass);
  wall(-12.5, -9, -11, -9, 2.6, '#bfe0f5', glass);

  // 사장실 원목 벽체

  wall(1, -18, 1, -9, 2.6, '#8a6a4a');
  wall(-11, -9, -6.5, -9, 2.6, '#8a6a4a');
  wall(-3.5, -9, 1, -9, 2.6, '#8a6a4a');

  // 탕비실

  wall(13, -18, 13, -9, 2.6, '#e3d9c6');
  wall(1, -9, 5, -9, 2.6, '#e3d9c6');
  wall(9.5, -9, 13, -9, 2.6, '#e3d9c6');

  // 화장실

  wall(13, -9, 17.5, -9, 2.6, '#cfe3ea');
  wall(20.5, -9, 25, -9, 2.6, '#cfe3ea');

  // 수면실

  wall(16, -5, 25, -5, 2.6, '#525b7a');
  wall(16, 4, 25, 4, 2.6, '#525b7a');

  wall(16, -5, 16, -1.5, 2.6, '#525b7a');
  wall(16, 1.5, 16, 4, 2.6, '#525b7a');

  // 흡연실

  wall(18, 7, 25, 7, 2.4, '#d5e6ee', glass);
  wall(18, 12, 25, 12, 2.4, '#d5e6ee', glass);

  wall(18, 7, 18, 8.8, 2.4, '#d5e6ee', glass);
  wall(18, 10.8, 18, 12, 2.4, '#d5e6ee', glass);

  // 원본의 파란 박스 창문 8개는
  // wall() 내부의 실제 개구부 및 창틀로 대체됨.

  // 기존 출입구 문틀.

  doorFrame(
    -15.5, -9,
    -12.5, -9,
    2.6,
    '#b5c2c9',
    '회의실'
  );

  doorFrame(
    -6.5, -9,
    -3.5, -9,
    2.6,
    '#a98b6e',
    '대표이사실'
  );

  doorFrame(
    5, -9,
    9.5, -9,
    2.6,
    '#dbd7cb',
    '탕비실'
  );

  doorFrame(
    17.5, -9,
    20.5, -9,
    2.6,
    '#a8c2cb',
    '화장실'
  );

  doorFrame(
    16, -1.5,
    16, 1.5,
    2.6,
    '#728199',
    '수면실'
  );

  doorFrame(
    18, 8.8,
    18, 10.8,
    2.4,
    '#b0c2c9',
    '흡연실'
  );

  // 외부 출입구는 낮은 마감만 적용.
  // 카메라 시야를 가리는 높은 문틀 추가 금지.

  doorFrame(
    25, -8.5,
    25, -5.5,
    1.1,
    '#b9c3ca'
  );

  doorFrame(
    25, 4.2,
    25, 6.8,
    1.1,
    '#b9c3ca'
  );

  doorFrame(
    -9, 18,
    9, 18,
    1.1,
    '#b9c3ca'
  );

  // ==========================================================
  // M3-F. 사무실 공용 가구 모델
  // ==========================================================

  // ----------------------------------------------------------
  // 의자 모델.
  //
  // 회의실 및 개인 자리에서 사용.
  // 정면 +Z, 등받이 -Z.
  // 개인 자리에서는 기존 방향에 맞춰 PI 회전.
  // ----------------------------------------------------------

  function lvChair(
    x, z,
    rotation = 0,
    color = '#7893b7',
    office = false,
    scale = 1
  ) {
    return lvModel(
      x, z,
      k => {
        const { B, R, F, C, E, rod } = k;

        if (office) {
          // 오발 베이스.

          C(
            .047, .055, .43,
            MP.graphite,
            0, .28, 0,
            10
          );

          C(
            .082, .082, .10,
            MP.metal,
            0, .27, 0,
            10, {}, false
          );

          for (let i = 0; i < 5; i++) {
            const a = i * TAU / 5;

            const dx = Math.cos(a);
            const dz = Math.sin(a);

            rod(
              [0, .12, 0],
              [dx * .32, .075, dz * .32],
              .035,
              MP.graphite,
              6
            );

            const wheel = C(
              .052, .052, .055,
              MP.black,
              dx * .32,
              .055,
              dz * .32,
              8, {}, false
            );

            wheel.rotation.z = PI / 2;
            wheel.rotation.y = -a;
          }

          // 시트.

          R(
            .63, .075, .61,
            '#48515d',
            0, .50, 0,
            .025
          );

          F(
            .64, .135, .62,
            color,
            0, .585, 0,
            .06
          );

          // 등받이.

          R(
            .09, .56, .085,
            MP.graphite,
            0, .83, -.30,
            .022
          );

          const back = F(
            .58, .56, .12,
            color,
            0, .94, -.32,
            .055
          );

          back.rotation.x = -.08;

          F(
            .49, .15, .08,
            color,
            0, .75, -.24,
            .03
          );

          // 팔걸이.

          for (const s of [-1, 1]) {
            B(
              .055, .24, .055,
              MP.graphite,
              s * .33,
              .70,
              .02
            );

            R(
              .095, .065, .33,
              MP.graphite,
              s * .33,
              .835,
              .025,
              .022
            );
          }
        } else {
          // 회의용 회전 의자.
          // 원본의 좌석 높이 .55 유지.

          C(
            .23, .28, .065,
            MP.graphite,
            0, .0325, 0,
            12
          );

          C(
            .055, .065, .48,
            MP.metal,
            0, .26, 0,
            10
          );

          F(
            .61, .12, .60,
            color,
            0, .55, 0,
            .055
          );

          R(
            .065, .44, .07,
            MP.frame,
            0, .75, -.28,
            .018
          );

          F(
            .56, .50, .105,
            color,
            0, .85, -.30,
            .045
          );

          F(
            .47, .12, .075,
            color,
            0, .72, -.24,
            .025
          );
        }
      },
      rotation,
      scale
    );
  }

  // ----------------------------------------------------------
  // 테이블의 노트 및 책
  // ----------------------------------------------------------

  const notebookTex = A.canvas(
    'map_notebook_page',
    128, 128,
    g => {
      g.fillStyle = '#f6f2e8';
      g.fillRect(0, 0, 128, 128);

      g.strokeStyle = '#d4dce0';
      g.lineWidth = 1;

      for (let y = 13; y < 128; y += 10) {
        g.beginPath();
        g.moveTo(9, y);
        g.lineTo(119, y);
        g.stroke();
      }

      g.strokeStyle = '#d9b7b1';

      g.beginPath();
      g.moveTo(17, 0);
      g.lineTo(17, 128);
      g.stroke();

      g.fillStyle = '#8496a4';

      for (let i = 0; i < 4; i++) {
        g.fillRect(
          25,
          22 + i * 10,
          52 - i * 7,
          2
        );
      }
    }
  );

  function localNotebook(
    k, g,
    x, y, z,
    color = '#90a9bc',
    rotation = 0
  ) {
    const bookGroup = new THREE.Group();
    const bk = A.kit(o => bookGroup.add(o));

    bk.B(
      .36, .035, .46,
      color,
      0, 0, 0,
      {}, false
    );

    bk.B(
      .34, .022, .44,
      '#f8f3e8',
      .008, .019, 0,
      {}, false
    );

    const page = new THREE.Mesh(
      new THREE.PlaneGeometry(.325, .425),
      new THREE.MeshLambertMaterial({
        map: notebookTex
      })
    );

    page.rotation.x = -PI / 2;
    page.position.set(.008, .031, 0);
    page.castShadow = false;

    bookGroup.add(page);

    bk.B(
      .018, .022, .38,
      '#657685',
      -.16, .023, 0,
      {}, false
    );

    bookGroup.position.set(x, y, z);
    bookGroup.rotation.y = rotation;

    A.batch(bookGroup);
    g.add(bookGroup);
  }

  // ==========================================================
  // M3-G. 개인 자리 deskAt
  //
  // 기존 시그니처 및 obst 유지.
  // layoutSeats에서 사용하는 좌석 위치와 동일.
  // ==========================================================

  const deskAt = (x, z) => {
    lvModel(
      x, z,
      (k, g) => {
        const {
          B, R, W, F, G,
          C, E, rod,
          panel, mug, handle
        } = k;

        // 책상 상판: 원본 2.4 x .1 x 1.2 / y=1.

        W(
          2.4, .10, 1.2,
          MP.oakLight,
          0, 1, 0,
          .035
        );

        // 상판 앞쪽 부드러운 마감.

        R(
          2.32, .035, .035,
          '#e1c49f',
          0, 1.008, .594,
          .014,
          {}, false
        );

        // 기존 네 개의 다리 위치 유지.

        for (const [a, b] of [
          [-1.1, -.5],
          [1.1, -.5],
          [-1.1, .5],
          [1.1, .5]
        ]) {
          R(
            .08, 1, .08,
            '#77838d',
            a, .5, b,
            .012
          );

          B(
            .105, .035, .105,
            '#4d5964',
            a, .0175, b,
            {}, false
          );
        }

        B(
          2.16, .09, .075,
          MP.frame,
          0, .865, -.49
        );

        // 전선 정리 트레이.

        R(
          1.42, .115, .19,
          '#777f86',
          0, .85, -.43,
          .025
        );

        // 파티션: 기존 1.2 x .8 x .06.

        F(
          1.2, .48, .065,
          '#99abb9',
          0, 1.24, -.62,
          .012
        );

        G(
          1.12, .29, .025,
          0, 1.645, -.62,
          .30
        );

        B(
          1.2, .045, .095,
          '#81929f',
          0, 1.778, -.62,
          {}, false
        );

        B(
          1.2, .035, .085,
          '#81929f',
          0, 1.47, -.62,
          {}, false
        );

        for (const px of [-.58, .58]) {
          B(
            .04, .80, .09,
            '#81929f',
            px, 1.4, -.62,
            {}, false
          );
        }

        // 모니터: 기존 화면 위치 유지.

        R(
          1, .62, .075,
          '#414c57',
          0, 1.45, -.35,
          .026
        );

        B(
          .94, .555, .021,
          '#242e38',
          0, 1.45, -.305,
          {}, false
        );

        panel(
          .90, .50,
          'desktop',
          0, 1.46, -.292
        );

        B(
          .28, .013, .015,
          '#7d8b94',
          0, 1.165, -.289,
          {}, false
        );

        E(
          .012, .012, .006,
          '#a9d4bb',
          .42, 1.16, -.286,
          {
            emissive: new THREE.Color('#629c7b'),
            emissiveIntensity: .45
          },
          6, false
        );

        R(
          .095, .29, .105,
          '#687785',
          0, 1.18, -.38,
          .018
        );

        R(
          .43, .045, .28,
          '#657482',
          0, 1.073, -.36,
          .02
        );

        // 키보드.

        R(
          .70, .04, .25,
          '#d9e0e4',
          0, 1.07, .10,
          .012
        );

        // 키캡을 개별 고폴리 모델 대신
        // 작은 박스로 표현하여 반복 좌석 비용 절감.

        for (let row = 0; row < 3; row++) {
          for (let col = 0; col < 11; col++) {
            B(
              .043, .010, .043,
              '#b9c6cf',
              -.295 + col * .059,
              1.095,
              .018 + row * .058,
              {}, false
            );
          }
        }

        B(
          .29, .012, .035,
          '#b9c6cf',
          0, 1.096, .205,
          {}, false
        );

        // 마우스 및 패드.

        B(
          .29, .008, .31,
          '#8196a6',
          .54, 1.055, .14,
          {}, false
        );

        E(
          .063, .028, .094,
          '#e1e6e6',
          .54, 1.087, .14,
          {}, 8, false
        );

        B(
          .012, .005, .035,
          '#8796a0',
          .54, 1.116, .16,
          {}, false
        );

        // 원본의 좌석별 랜덤 소품 로직 유지.

        const rr =
          Math.abs(
            Math.sin(
              x * 12.9898 +
              z * 78.233
            )
          ) * 1e4 % 1;

        localNotebook(
          k, g,
          -.75, 1.065, .15,
          '#8da9bb',
          -.08
        );

        if (rr > .4) {
          mug(
            .8, 1.05, .25,
            [
              '#ca8588',
              '#f5efe1',
              '#7899c2'
            ][Math.floor(rr * 3) % 3],
            .85
          );
        }

        if (rr > .7) {
          C(
            .08, .06, .12,
            '#d1bba1',
            -.95, 1.11, -.35,
            10, {}, false
          );

          C(
            .075, .075, .012,
            P.soil,
            -.95, 1.175, -.35,
            10, {}, false
          );

          for (let i = 0; i < 3; i++) {
            E(
              .055, .095, .045,
              ['#6b9a75', '#88af82', '#58876b'][i],
              -.95 + (i - 1) * .055,
              1.245,
              -.35,
              {}, 8, false
            ).rotation.z =
              (i - 1) * -.40;
          }
        }

        if (rr < .3) {
          R(
            .18, .02, .18,
            '#ead18c',
            .55, 1.06, -.10,
            .004, {}, false
          );

          B(
            .10, .004, .01,
            '#bca875',
            .55, 1.072, -.075,
            {}, false
          );
        }

        // 개인 자리 의자.
        // 그룹 로컬 좌표는 원본 (0,0,.9).

        const ch = new THREE.Group();
        const ck = A.kit(o => ch.add(o));

        const chairColor = '#657789';

        ck.C(
          .29, .29, .075,
          MP.graphite,
          0, .10, 0,
          10
        );

        ck.C(
          .045, .055, .43,
          MP.graphite,
          0, .31, 0,
          8
        );

        ck.F(
          .62, .13, .62,
          chairColor,
          0, .57, 0,
          .055
        );

        ck.B(
          .075, .47, .07,
          MP.graphite,
          0, .73, .31
        );

        ck.F(
          .60, .60, .12,
          chairColor,
          0, .95, .33,
          .055
        );

        for (let i = 0; i < 5; i++) {
          const a = i * TAU / 5;

          const xx = Math.cos(a) * .31;
          const zz = Math.sin(a) * .31;

          ck.rod(
            [0, .13, 0],
            [xx, .065, zz],
            .025,
            MP.graphite,
            6
          );

          ck.E(
            .052, .052, .052,
            MP.black,
            xx, .052, zz,
            {}, 6, false
          );
        }

        ch.position.set(0, 0, .9);

        A.batch(ch);
        g.add(ch);
      }
    );

    // 원본 충돌 상자.

    obst(x, z, 2.4, 1.2);
  };

  // ==========================================================
  // M3-H. 회의실
  // ==========================================================

  lvModel(
    -18, -13.5,
    (k, g) => {
      const {
        B, R, W, C,
        E, mug
      } = k;

      // 원본 상판 7 x .12 x 2.6.

      W(
        7, .12, 2.6,
        '#b28c65',
        0, 1, 0,
        .055
      );

      // 상판의 둘레 마감.

      R(
        6.92, .035, 2.52,
        '#d5b48b',
        0, 1.058, 0,
        .012,
        { map: A.pattern('wood', 3, 1) }
      );

      // 원본 중앙 지지대 유지.

      R(
        .3, 1, 1.4,
        '#66737d',
        0, .5, 0,
        .025
      );

      // 지지대 구조 디테일.

      for (const x of [-2.45, 2.45]) {
        R(
          .20, .89, 1.43,
          '#7e8991',
          x, .49, 0,
          .025
        );

        R(
          .52, .065, 1.55,
          '#646f78',
          x, .034, 0,
          .022
        );
      }

      // 중앙 케이블 허브.

      R(
        1.55, .035, .22,
        '#6b7880',
        0, 1.094, 0,
        .014
      );

      for (const x of [-.49, 0, .49]) {
        B(
          .23, .008, .10,
          '#35424b',
          x, 1.115, 0,
          {}, false
        );
      }

      // 회의용 문서, 머그컵.

      for (let i = 0; i < 4; i++) {
        const x = -2.45 + i * 1.65;

        const side = i % 2 ? -1 : 1;

        localNotebook(
          k, g,
          x,
          1.085,
          side * .76,
          ['#8ba3b2', '#c3a8a1', '#92b09c'][i % 3],
          side * .13
        );

        mug(
          x + .37,
          1.08,
          side * .42,
          '#eee9db',
          .85
        );

        B(
          .025, .018, .25,
          '#657581',
          x + .24,
          1.10,
          side * .82,
          {}, false
        );
      }

      // 중앙 회의용 스피커폰.

      C(
        .235, .235, .075,
        '#46545f',
        0, 1.12, .35,
        12
      );

      C(
        .195, .195, .015,
        '#6c7a84',
        0, 1.165, .35,
        12, {}, false
      );

      E(
        .025, .012, .025,
        '#8ed3aa',
        0, 1.179, .35,
        {
          emissive: new THREE.Color('#52936d'),
          emissiveIntensity: .45
        },
        8, false
      );
    }
  );

  obst(-18, -13.5, 7, 2.6);

  // 원본 SEATS 좌표와 회전 그대로.

  for (const s of SEATS) {
    lvChair(
      s.x,
      s.z,
      s.r,
      '#718caf',
      false
    );
  }

  // 회의실 디스플레이.
  // 기존 벽면 위치와 크기 유지.

  lvModel(
    -18, -17.8,
    (k, g) => {
      k.R(
        5, 2.6, .10,
        '#424d58',
        0, 2.1, 0,
        .045
      );

      k.B(
        4.82, 2.42, .025,
        '#1d2b37',
        0, 2.1, .057,
        {}, false
      );

      k.panel(
        4.70, 2.30,
        'meeting',
        0, 2.1, .075
      );

      k.B(
        1.5, .035, .025,
        '#7c8993',
        0, .86, .069,
        {}, false
      );

      k.E(
        .022, .022, .012,
        '#9acdb0',
        2.30, .86, .069,
        {
          emissive: new THREE.Color('#69a783'),
          emissiveIntensity: .4
        },
        8, false
      );
    }
  );

  const mt = signMesh(
    '주간 회의',
    3.6, 1.3,
    '#1b1e27',
    '#8fd0ff'
  );

  // 원본 mt 객체는 유지하되
  // 새 디스플레이에 가려지지 않도록 별도 그래픽 대신 숨김.
  // 새 meeting 텍스처가 디스플레이 내용을 담당.

  mt.position.set(-18, 2.2, -17.7);
  mt.visible = false;

  add(mt);

  // 회의 테이블 주변의 은은한 조명.

  lvLight(
    -18, -13.5,
    8.5, 4.6,
    '#fff1d2',
    .15
  );

  // ==========================================================
  // M3-I. 사장실
  // ==========================================================

  // 사장 책상.

  lvModel(
    -5, -14.5,
    (k, g) => {
      const {
        B, R, W, F,
        C, E, mug, panel, handle
      } = k;

      // 기존 3.4 x .15 x 1.6 상판.

      W(
        3.4, .15, 1.6,
        '#795844',
        0, 1.05, 0,
        .055
      );

      W(
        3.27, .028, 1.47,
        '#9b795b',
        0, 1.133, 0,
        .012
      );

      // 원본 앞면 가림판.

      W(
        3.2, .95, .10,
        '#6b4d3d',
        0, .5, .75,
        .025
      );

      W(
        2.92, .73, .028,
        '#806047',
        0, .53, .812,
        .016
      );

      B(
        2.75, .035, .018,
        '#b3946d',
        0, .80, .831,
        {}, false
      );

      B(
        2.75, .035, .018,
        '#b3946d',
        0, .25, .831,
        {}, false
      );

      // 좌우 수납장.

      for (const x of [-1.19, 1.19]) {
        W(
          .80, .90, 1.35,
          '#795b45',
          x, .51, -.01,
          .035
        );

        for (let i = 0; i < 3; i++) {
          W(
            .72, .24, .045,
            '#a17d5e',
            x,
            .26 + i * .27,
            -.705,
            .020
          );

          const h = R(
            .25, .045, .055,
            '#c5aa7b',
            x,
            .30 + i * .27,
            -.743,
            .015,
            {}, false
          );
        }

        B(
          .72, .08, 1.23,
          '#584638',
          x, .04, -.01
        );
      }

      // 가죽 데스크 매트.

      F(
        1.40, .018, .74,
        '#53625c',
        0, 1.16, .02,
        .008
      );

      // 노트북.

      R(
        .71, .035, .49,
        '#9eaab3',
        -.35, 1.185, -.06,
        .018
      );

      const screen = new THREE.Group();
      const sk = A.kit(o => screen.add(o));

      sk.R(
        .71, .46, .045,
        '#8f9da7',
        0, .23, 0,
        .015
      );

      sk.B(
        .65, .40, .015,
        '#3b4852',
        0, .23, .029,
        {}, false
      );

      sk.panel(
        .61, .36,
        'desktop',
        0, .23, .039
      );

      screen.position.set(
        -.35, 1.20, -.29
      );

      // 사장 의자 방향(-Z)에서 화면이 보이도록.

      screen.rotation.y = PI;
      screen.rotation.x = -.18;

      A.batch(screen);
      g.add(screen);

      // 책상 위 작은 황동 조명.

      C(
        .15, .19, .04,
        '#b29b6f',
        1.18, 1.18, -.28,
        14, {}, false
      );

      C(
        .022, .022, .45,
        '#b29b6f',
        1.18, 1.405, -.28,
        8, {}, false
      );

      C(
        .13, .24, .22,
        '#82a092',
        1.18, 1.68, -.28,
        16,
        {
          emissive: new THREE.Color('#526e5d'),
          emissiveIntensity: .20
        },
        false
      );

      E(
        .085, .04, .085,
        '#fff1ca',
        1.18, 1.565, -.28,
        {
          emissive: new THREE.Color('#e3c38a'),
          emissiveIntensity: .50
        },
        10, false
      );

      mug(.83, 1.15, .08, '#e5ddcd', .90);

      localNotebook(
        k, g,
        -.95,
        1.17,
        .25,
        '#b59b79',
        .20
      );

      // 펜꽂이.

      C(
        .09, .07, .15,
        '#a88c65',
        -.98, 1.23, -.35,
        10, {}, false
      );

      for (let i = 0; i < 3; i++) {
        const pen = C(
          .012, .012, .22,
          ['#475965', '#b67b78', '#d1b37c'][i],
          -.98 + (i - 1) * .035,
          1.35,
          -.35,
          6, {}, false
        );

        pen.rotation.z = (i - 1) * .16;
      }
    }
  );

  obst(-5, -14.5, 3.4, 1.6);

  // 사장 의자.
  // 기존 위치 및 높은 등받이 유지.

  const boss = lvModel(
    -5, -15.9,
    k => {
      const {
        B, R, F,
        C, E, rod
      } = k;

      C(
        .085, .095, .61,
        '#59616b',
        0, .31, 0,
        12
      );

      for (let i = 0; i < 5; i++) {
        const a = i * TAU / 5;

        const x = Math.cos(a) * .43;
        const z = Math.sin(a) * .43;

        rod(
          [0, .13, 0],
          [x, .075, z],
          .039,
          '#626b74',
          8
        );

        E(
          .065, .065, .065,
          '#39414a',
          x, .065, z,
          {}, 8, false
        );
      }

      R(
        1.0, .19, 1.0,
        '#41464e',
        0, .70, 0,
        .085
      );

      F(
        .93, .19, .88,
        '#53585f',
        0, .795, .035,
        .085
      );

      const back = R(
        1.0, 1.5, .24,
        '#41464e',
        0, 1.40, -.45,
        .11
      );

      back.rotation.x = -.075;

      for (let i = 0; i < 3; i++) {
        F(
          .83, .31, .095,
          '#565b62',
          0,
          1.12 + i * .33,
          -.30 - i * .025,
          .040
        );
      }

      F(
        .77, .23, .14,
        '#65696e',
        0, 1.98, -.36,
        .06
      );

      for (const s of [-1, 1]) {
        R(
          .10, .35, .12,
          '#5f6870',
          s * .53, .91, .035,
          .025
        );

        R(
          .17, .085, .57,
          '#41464e',
          s * .53, 1.08, .035,
          .035
        );
      }
    }
  );

  // 사장실 소파.
  // 기존 위치 -9.4,-12.6 / 기존 가구 폭 2.6.

  lvModel(
    -9.4, -12.6,
    k => {
      const { F, R, C } = k;

      for (const x of [-1.08, 1.08]) {
        for (const z of [-.32, .32]) {
          C(
            .065, .055, .15,
            MP.walnutDark,
            x, .075, z,
            8
          );
        }
      }

      F(
        2.6, .31, 1.0,
        '#947259',
        0, .30, 0,
        .065
      );

      F(
        2.58, .60, .25,
        '#82644e',
        0, .70, -.40,
        .065
      );

      for (const x of [-.62, .62]) {
        F(
          1.16, .15, .72,
          '#ad8a6b',
          x, .50, .03,
          .055
        );

        F(
          1.17, .43, .19,
          '#9f7d62',
          x, .83, -.25,
          .065
        );
      }

      for (const x of [-1.19, 1.19]) {
        F(
          .22, .52, .95,
          '#8e6b53',
          x, .59, 0,
          .06
        );
      }

      F(
        .39, .39, .14,
        '#d1bd91',
        -.72, .83, -.11,
        .055
      ).rotation.z = -.20;

      F(
        .37, .37, .14,
        '#9fb5a0',
        .73, .83, -.11,
        .055
      ).rotation.z = .20;
    }
  );

  obst(-9.4, -12.7, 2.6, 1.1);

  const np = signMesh(
    '대표이사',
    1, .3,
    '#d9b45a',
    '#3a2a00'
  );

  np.position.set(
    -5, 1.25, -13.69
  );

  add(np);

  lvModel(
    -5, -13.69,
    k => {
      k.R(
        1.08, .33, .08,
        '#8b7354',
        0, .165, -.055,
        .025
      );
    },
    0,
    1,
    1.10
  );

  lvLight(
    -5, -14.0,
    6, 4.7,
    '#ffe8bd',
    .17
  );

  // ==========================================================
  // M3-J. 탕비실
  // ==========================================================

  // 조리대 / 하부 수납장.
  // 기존 11 x 1 x .9 위치 유지.

  lvModel(
    7, -17.4,
    (k, g) => {
      const {
        B, R, W,
        C, E, handle
      } = k;

      R(
        11, 1, .90,
        '#e5e2d8',
        0, .5, 0,
        .035
      );

      R(
        11, .06, .95,
        '#c1c9cb',
        0, 1.03, 0,
        .018
      );

      B(
        10.8, .10, .79,
        '#a4aaa9',
        0, .06, -.02
      );

      // 8개 수납장 문.

      for (let i = 0; i < 8; i++) {
        const x =
          -4.8125 +
          i * 1.375;

        R(
          1.30, .80, .055,
          i % 3 === 0
            ? '#d5ddd5'
            : '#f0ede3',
          x, .53, .462,
          .02
        );

        handle(
          x, .83, .50,
          .28,
          '#87959a'
        );
      }

      // 싱크볼 영역.
      // 실제 바닥 충돌은 원래 카운터에 포함.

      R(
        1.46, .035, .66,
        '#8f9ea7',
        1.8, 1.075, -.02,
        .035
      );

      R(
        1.26, .020, .49,
        '#647f8e',
        1.8, 1.096, -.02,
        .03,
        {}, false
      );

      R(
        .95, .012, .32,
        '#aabac2',
        1.8, 1.108, -.02,
        .025,
        {}, false
      );

      C(
        .045, .045, .025,
        '#647580',
        1.8, 1.12, -.02,
        12, {}, false
      );

      // 수도꼭지.

      k.rod(
        [1.8, 1.07, -.34],
        [1.8, 1.45, -.34],
        .032,
        '#a7b7c0',
        10
      );

      k.rod(
        [1.8, 1.45, -.34],
        [1.8, 1.45, -.06],
        .029,
        '#a7b7c0',
        10
      );

      k.rod(
        [1.8, 1.45, -.06],
        [1.8, 1.35, -.06],
        .026,
        '#a7b7c0',
        8
      );

      C(
        .042, .042, .05,
        '#a7b7c0',
        2.04, 1.10, -.32,
        10, {}, false
      );

      // 물비누.

      R(
        .13, .20, .13,
        '#b0cbb6',
        2.45, 1.18, -.27,
        .03,
        {}, false
      );

      C(
        .025, .025, .055,
        '#ecece6',
        2.45, 1.305, -.27,
        8, {}, false
      );

      B(
        .10, .025, .035,
        '#ecece6',
        2.49, 1.34, -.27,
        {}, false
      );
    }
  );

  obst(7, -17.4, 11, .9);

  // 커피 머신.
  // 기존 0.7 x 0.8 x 0.5 / (3,1.45,-17.4).

  lvModel(
    3, -17.4,
    k => {
      const {
        B, R, C,
        E, panel
      } = k;

      R(
        .70, .80, .50,
        '#53616c',
        0, 1.45, 0,
        .055
      );

      R(
        .65, .67, .055,
        '#b3c1c8',
        0, 1.49, .255,
        .035
      );

      R(
        .51, .37, .035,
        '#34414b',
        0, 1.29, .287,
        .035
      );

      panel(
        .50, .17,
        'coffee',
        0, 1.70, .290
      );

      R(
        .46, .065, .31,
        '#9baab3',
        0, 1.10, .24,
        .018
      );

      for (let i = 0; i < 7; i++) {
        B(
          .017, .008, .24,
          '#64737d',
          -.18 + i * .06,
          1.137,
          .24,
          {}, false
        );
      }

      C(
        .035, .035, .10,
        '#b7c5ca',
        0, 1.43, .32,
        10, {}, false
      );

      for (let i = 0; i < 3; i++) {
        const b = C(
          .035, .035, .022,
          i === 0
            ? '#a6d3b9'
            : '#e2e6e7',
          -.19 + i * .19,
          1.53,
          .295,
          8, {}, false
        );

        b.rotation.x = PI / 2;
      }

      C(
        .135, .125, .12,
        '#826448',
        0, 1.91, -.06,
        12, {}, false
      );

      C(
        .145, .145, .025,
        '#4b5660',
        0, 1.985, -.06,
        12, {}, false
      );
    }
  );

  // 원래 컵 위치 그대로.

  lvModel(
    3.2, -17.1,
    k => {
      k.mug(
        0, 0, 0,
        '#fff6e7',
        1
      );
    },
    0,
    1,
    1.06
  );

  // 냉장고.
  // 원본 1.2 x 2.2 x .8과 동일하도록 스케일 조정.

  lvFurn(
    'fridge',
    11.6, -17.3,
    0,
    [1.2 / 1.4, 2.2 / 2.3, .8 / .9]
  );

  // 선반과 식품 소품.
  // 기존 3개 선반 위치 유지.

  for (let i = 0; i < 3; i++) {
    lvModel(
      7, -17.75,
      k => {
        k.W(
          2, .06, .4,
          MP.oakLight,
          0, 1.6 + i * .45, 0,
          .012
        );

        for (const x of [-.77, .77]) {
          k.B(
            .055, .17, .055,
            MP.frame,
            x,
            1.49 + i * .45,
            -.13,
            {}, false
          );
        }
      }
    );
  }

  // 기존 9개 식품 배치 위치.

  for (let i = 0; i < 9; i++) {
    const x =
      6.2 + (i % 3) * .8;

    const y =
      1.78 + Math.floor(i / 3) * .45;

    const z = -17.7;

    lvModel(
      x, z,
      k => {
        const color = [
          '#d39a95',
          '#e3c784',
          '#93b6c9'
        ][i % 3];

        if (i % 3 === 0) {
          k.R(
            .25, .30, .20,
            color,
            0, 0, 0,
            .018,
            {}, false
          );

          k.B(
            .18, .12, .008,
            '#efe4d1',
            0, .025, .105,
            {}, false
          );

          k.B(
            .20, .035, .012,
            '#a76e69',
            0, .12, .105,
            {}, false
          );
        } else {
          k.C(
            .10, .105, .27,
            color,
            0, 0, 0,
            10, {}, false
          );

          k.C(
            .105, .105, .035,
            '#dedbd0',
            0, .15, 0,
            10, {}, false
          );

          k.C(
            .107, .107, .10,
            '#f1e7d3',
            0, -.01, 0,
            10, {}, false
          );
        }
      },
      0, 1, y
    );
  }

  // 탕비실 원형 테이블.
  // 원본 중심 및 상판 높이 그대로.

  lvModel(
    7, -12.5,
    k => {
      k.C(
        1, 1, .08,
        '#e8e5db',
        0, 1, 0,
        24
      );

      k.C(
        .96, .98, .025,
        '#f3f0e7',
        0, 1.048, 0,
        24
      );

      k.C(
        .1, .1, 1,
        '#89959e',
        0, .5, 0,
        12
      );

      k.C(
        .48, .53, .065,
        '#89959e',
        0, .0325, 0,
        20
      );

      k.mug(
        -.33, 1.06, .22,
        '#a1bcae',
        1
      );

      k.mug(
        .38, 1.06, -.22,
        '#e3bd93',
        1
      );

      k.R(
        .31, .035, .22,
        '#c9b59b',
        0, 1.08, 0,
        .012, {}, false
      );

      for (let i = 0; i < 3; i++) {
        k.B(
          .20, .005, .018,
          '#eae1cf',
          0,
          1.103,
          -.07 + i * .07,
          {}, false
        );
      }
    }
  );

  obst(7, -12.5, 1.6, 1.6);

  lvLight(
    7, -13.6,
    6, 6,
    '#fff0d5',
    .16
  );

  // ==========================================================
  // M3-K. 화장실
  // ==========================================================

  function toiletPartition(x, z) {
    lvModel(
      x, z,
      k => {
        // 기존 폭 .08 / 높이 2 / 깊이 2.2.

        k.R(
          .08, 1.91, 2.2,
          '#91afb8',
          0, 1.04, 0,
          .012
        );

        k.B(
          .10, .065, 2.2,
          '#7898a6',
          0, 1.967, 0
        );

        for (const dz of [-.97, .97]) {
          k.B(
            .09, .13, .09,
            '#a2b0b7',
            0, .065, dz,
            {}, false
          );

          k.B(
            .10, .05, .16,
            '#9caab2',
            0, .025, dz,
            {}, false
          );
        }

        k.B(
          .105, 1.95, .045,
          '#7898a6',
          0, 1.02, 1.08,
          {}, false
        );
      }
    );
  }

  function toiletModel(x, z) {
    lvModel(
      x, z,
      k => {
        const {
          B, R, C, E, T
        } = k;

        const porcelain = '#f4f2ec';

        // 변기 받침대.

        E(
          .20, .20, .24,
          porcelain,
          0, .20, .02,
          {}, 12
        );

        R(
          .37, .09, .43,
          porcelain,
          0, .065, .02,
          .035
        );

        // 볼.

        E(
          .26, .17, .31,
          porcelain,
          0, .37, .055,
          {}, 16
        );

        // 변기 내부의 움푹한 색.

        const water = E(
          .19, .025, .22,
          '#b9cdd0',
          0, .505, .055,
          {}, 12, false
        );

        // 변좌.

        const rim = T(
          .205, .043,
          '#fdfbf4',
          0, .52, .055,
          24
        );

        rim.rotation.x = PI / 2;
        rim.scale.y = 1.20;

        // 변기 물탱크.
        // 기존 z=-17.8에 맞춰 중심에서 -.3.

        R(
          .50, .60, .16,
          porcelain,
          0, .75, -.30,
          .035
        );

        R(
          .51, .07, .185,
          '#fffdf6',
          0, 1.055, -.30,
          .025
        );

        C(
          .045, .045, .015,
          '#abbac3',
          .12, 1.10, -.30,
          12, {}, false
        );

        // 변기 뚜껑 경첩.

        for (const x of [-.15, .15]) {
          R(
            .075, .05, .07,
            '#d6dfe0',
            x, .54, -.15,
            .015,
            {}, false
          );
        }
      }
    );
  }

  // 원본 STALLS / 충돌 그대로.

  for (let i = 0; i < 3; i++) {
    toiletPartition(
      14.5 + i * 2.2,
      -16.8
    );

    obst(
      14.5 + i * 2.2,
      -16.8,
      .1, 2.2
    );

    toiletModel(
      STALLS[i].x,
      -17.5
    );
  }

  obst(21.1, -16.8, .1, 2.2);

  toiletPartition(
    21.1,
    -16.8
  );

  // ----------------------------------------------------------
  // 세면대 3개.
  // 기존 카운터 위치 / 크기 동일.
  // ----------------------------------------------------------

  lvModel(
    24.6, -11.5,
    k => {
      const {
        B, R, W,
        C, E, T, rod
      } = k;

      R(
        .60, .90, 3.60,
        '#dce5e3',
        0, .45, 0,
        .035
      );

      R(
        .64, .065, 3.64,
        '#f4f4eb',
        0, .93, 0,
        .018
      );

      for (let i = 0; i < 3; i++) {
        const z = -1.2 + i * 1.2;

        R(
          .045, .68, 1.11,
          '#b3c6c8',
          -.318, .47, z,
          .018
        );

        B(
          .045, .032, .30,
          '#81969e',
          -.35, .73, z,
          {}, false
        );

        // 세면볼.

        C(
          .255, .19, .11,
          '#f8f7f0',
          0, .975, z,
          16, {}, false
        );

        C(
          .19, .19, .018,
          '#b9d0d5',
          0, 1.039, z,
          16, {}, false
        );

        const rim = T(
          .211, .025,
          '#fffdf6',
          0, 1.048, z,
          20
        );

        rim.rotation.x = PI / 2;
        rim.castShadow = false;

        C(
          .037, .037, .015,
          '#91a6b0',
          0, 1.052, z,
          10, {}, false
        );

        // 수도꼭지.

        rod(
          [.225, .97, z],
          [.225, 1.26, z],
          .024,
          '#a3b5bf',
          8
        );

        rod(
          [.225, 1.26, z],
          [.04, 1.26, z],
          .024,
          '#a3b5bf',
          8
        );

        rod(
          [.04, 1.26, z],
          [.04, 1.20, z],
          .022,
          '#a3b5bf',
          8
        );

        // 카메라용 낮은 벽 위로
        // 불필요하게 높은 거울을 설치하지 않음.
      }

      // 손 세정제.

      for (const z of [-.60, .60]) {
        R(
          .11, .16, .13,
          '#a8cfc0',
          .18, 1.05, z,
          .025, {}, false
        );

        C(
          .022, .022, .045,
          '#e8efea',
          .18, 1.15, z,
          8, {}, false
        );

        B(
          .07, .025, .035,
          '#e8efea',
          .16, 1.18, z,
          {}, false
        );
      }
    }
  );

  obst(24.6, -11.5, .6, 3.6);

  lvLight(
    19, -12.2,
    7, 4,
    '#e5f5f8',
    .16
  );

  // ==========================================================
  // M3-L. 수면실
  // ==========================================================

  for (const b of BEDS) {
    lvModel(
      b.x, b.z,
      k => {
        const {
          B, R, W, F
        } = k;

        // 원래 침대는 X축 방향.
        // 크기 2 x 1.2 / 베개 +X 방향.

        for (const x of [-.83, .83]) {
          for (const z of [-.45, .45]) {
            R(
              .11, .08, .11,
              '#79838f',
              x, .04, z,
              .012
            );
          }
        }

        R(
          2.0, .22, 1.20,
          '#acb8c4',
          0, .17, 0,
          .045
        );

        F(
          1.98, .18, 1.18,
          '#f1f0e8',
          0, .31, 0,
          .065
        );

        // 차분한 블루그레이 이불.

        F(
          1.38, .15, 1.19,
          '#8196b2',
          -.27, .445, 0,
          .055
        );

        F(
          .18, .105, 1.17,
          '#aabbd0',
          .43, .482, 0,
          .035
        );

        // 원래 베개 위치.

        F(
          .50, .15, 1.0,
          '#fcfaf3',
          .75, .47, 0,
          .06
        );

        // 이불 가장자리.

        for (const z of [-.56, .56]) {
          F(
            1.36, .16, .07,
            '#758aa8',
            -.27, .37, z,
            .025
          );
        }

        // 낮은 헤드보드.

        R(
          .09, .66, 1.20,
          '#a0acbb',
          .955, .38, 0,
          .025
        );

        F(
          .07, .43, 1.05,
          '#bac5d0',
          .90, .45, 0,
          .025
        );

        // 침대 끝 포인트 패브릭.

        F(
          .29, .035, 1.20,
          '#687e9c',
          -.78, .535, 0,
          .012
        );

        for (const x of [-.89, -.67]) {
          B(
            .016, .008, 1.13,
            '#a3b3c8',
            x, .557, 0,
            {}, false
          );
        }
      }
    );

    obst(
      b.x, b.z,
      2, 1.2
    );
  }

  // 벽면에는 실제 광원 대신 발광 패널.

  for (const x of [18.2, 22.8]) {
    lvModel(
      x, -4.82,
      k => {
        k.R(
          1.4, .16, .095,
          '#747f97',
          0, 1.95, 0,
          .028
        );

        k.R(
          1.28, .10, .035,
          '#d7e4f0',
          0, 1.95, .061,
          .018,
          {
            emissive: new THREE.Color('#829fbf'),
            emissiveIntensity: .45
          },
          false
        );
      }
    );

    lvLight(
      x, -1.5,
      4, 5,
      '#c1d5f4',
      .13
    );
  }

  // ==========================================================
  // M3-M. 흡연실
  // ==========================================================

  // 원목 벤치.
  // 기존 3 x .45 x .7 / (22,11.3).

  lvModel(
    22, 11.3,
    k => {
      const {
        B, R, W
      } = k;

      for (const x of [-1.27, 1.27]) {
        R(
          .13, .42, .58,
          '#79858c',
          x, .21, 0,
          .022
        );
      }

      B(
        2.60, .075, .11,
        '#79858c',
        0, .21, 0
      );

      for (let i = 0; i < 4; i++) {
        W(
          3,
          .095,
          .16,
          '#aa8765',
          0,
          .445,
          -.26 + i * .173,
          .018
        );
      }

      for (const x of [-1.25, 1.25]) {
        R(
          .065, .24, .06,
          '#69777e',
          x, .55, -.22,
          .015
        );

        W(
          .13, .07, .50,
          '#b89977',
          x, .68, -.02,
          .022
        );
      }
    }
  );

  obst(22, 11.3, 3, .7);

  // 스탠드형 재떨이.

  lvModel(
    20, 8,
    k => {
      k.C(
        .20, .25, .90,
        '#98a6ad',
        0, .45, 0,
        16
      );

      k.C(
        .27, .24, .07,
        '#687680',
        0, .935, 0,
        16
      );

      k.C(
        .205, .205, .025,
        '#414b52',
        0, .985, 0,
        16, {}, false
      );

      const rim = k.T(
        .225, .025,
        '#aebbc2',
        0, .99, 0,
        20
      );

      rim.rotation.x = PI / 2;

      for (let i = 0; i < 3; i++) {
        const a = i * TAU / 3;

        const bar = k.B(
          .11, .018, .035,
          '#aebbc2',
          Math.cos(a) * .21,
          .997,
          Math.sin(a) * .21,
          {}, false
        );

        bar.rotation.y = -a;
      }

      k.B(
        .12, .09, .015,
        '#637782',
        0, .67, .207,
        {}, false
      );
    }
  );

  // 기존 충돌이 없던 화분은
  // 새 obst를 추가하지 않고 장식만 교체.

  lvModel(
    24, 8,
    k => {
      k.C(
        .45, .35, .60,
        '#c3a08a',
        0, .30, 0,
        14
      );

      k.C(
        .47, .46, .075,
        '#d5b39c',
        0, .59, 0,
        14
      );

      k.C(
        .40, .40, .02,
        P.soil,
        0, .633, 0,
        12, {}, false
      );

      k.C(
        .045, .065, .52,
        MP.walnut,
        0, .86, 0,
        8
      );

      for (let i = 0; i < 5; i++) {
        const a = i * TAU / 5;

        k.E(
          .35, .36, .31,
          [
            '#6b9a70',
            '#83ad80',
            '#568763'
          ][i % 3],
          Math.cos(a) * .24,
          1.12 + (i % 2) * .16,
          Math.sin(a) * .24,
          {}, 10
        );
      }

      k.E(
        .34, .36, .33,
        '#7ba779',
        0, 1.39, 0,
        {}, 12
      );
    }
  );

  // 흡연실 안내 표시.
  // 벽면 장식만 추가.

  lvSign(
    'smoking_info',
    '흡연실',
    'SMOKING AREA',
    1.42, .38,
    21.5, 1.85, 11.86,
    PI,
    '#718995',
    '#f0f3f1'
  );

  // ==========================================================
  // M3-N. 로비
  // ==========================================================

  // ----------------------------------------------------------
  // 안내 데스크
  // 기존 4 x 1.1 x 1 / (13,15)
  // ----------------------------------------------------------

  lvModel(
    13, 15,
    (k, g) => {
      const {
        B, R, W, F,
        C, E, panel
      } = k;

      R(
        4, 1.10, 1.0,
        '#728db4',
        0, .55, 0,
        .085
      );

      // 원래 흰색 상판.

      R(
        4.2, .08, 1.2,
        '#f5f2e8',
        0, 1.14, 0,
        .030
      );

      // 따뜻한 원목 전면 패널.
      // 본체의 기존 폭을 유지.

      W(
        3.68, .87, .055,
        '#b99a76',
        0, .55, -.505,
        .025
      );

      // 세로 루버.
      // 각 메시를 저비용 박스로 구현.

      for (let i = 0; i < 24; i++) {
        B(
          .065, .78, .025,
          '#a88965',
          -1.72 + i * .15,
          .55,
          -.545,
          {}, false
        );
      }

      // 하단 받침.

      R(
        3.90, .10, .96,
        '#5b6d84',
        0, .055, 0,
        .025
      );

      // 전면 로고 플레이트.

      R(
        2.02, .43, .055,
        '#e7e7dc',
        0, .62, -.575,
        .035
      );

      const logo = new THREE.Mesh(
        new THREE.PlaneGeometry(
          1.86, .34
        ),
        new THREE.MeshLambertMaterial({
          map: lvLabelTex(
            'reception',
            'WOLLU COMPANY',
            '월루 컴퍼니',
            '#e7e7dc',
            '#546d7b'
          )
        })
      );

      logo.position.set(
        0, .62, -.607
      );

      logo.rotation.y = PI;
      logo.castShadow = false;

      g.add(logo);

      // 얇은 전면 장식 조명.

      B(
        3.76, .025, .016,
        '#eadab3',
        0, .13, -.554,
        {
          emissive: new THREE.Color('#cbb785'),
          emissiveIntensity: .35
        },
        false
      );

      // 안내 데스크 모니터.

      R(
        .65, .42, .065,
        '#50606e',
        -.94, 1.46, .05,
        .025
      );

      panel(
        .57, .35,
        'desktop',
        -.94, 1.46, .088
      );

      R(
        .08, .20, .08,
        '#677986',
        -.94, 1.25, .04,
        .012
      );

      R(
        .30, .035, .22,
        '#677986',
        -.94, 1.20, .04,
        .014
      );

      // 출근 도장 기기처럼 보이는 장식용 단말기.
      // 기존 출근/퇴근 게임 이벤트는 변경하지 않음.

      R(
        .36, .12, .30,
        '#829ba9',
        .85, 1.24, -.13,
        .025
      );

      const terminal = R(
        .32, .30, .065,
        '#4a6370',
        .85, 1.43, -.16,
        .035
      );

      terminal.rotation.x = -.18;

      const screen = R(
        .25, .18, .018,
        '#b0d8c9',
        .85, 1.455, -.12,
        .015,
        {
          emissive: new THREE.Color('#85bfa8'),
          emissiveIntensity: .35
        },
        false
      );

      screen.rotation.x = -.18;

      for (const x of [.79, .91]) {
        E(
          .027, .027, .010,
          '#e8e5da',
          x, 1.335, -.112,
          {}, 8, false
        );
      }

      // 작은 안내 명판.

      const plate = new THREE.Group();

      const pk = A.kit(
        o => plate.add(o)
      );

      pk.R(
        .69, .21, .12,
        '#b3a07a',
        0, .12, 0,
        .025
      );

      const label = new THREE.Mesh(
        new THREE.PlaneGeometry(.61, .15),
        new THREE.MeshLambertMaterial({
          map: lvLabelTex(
            'reception_info',
            'INFORMATION',
            '',
            '#b3a07a',
            '#f8f0dc'
          )
        })
      );

      label.position.set(
        0, .12, -.065
      );

      label.rotation.y = PI;

      plate.add(label);

      plate.position.set(
        .10, 1.18, -.32
      );

      A.batch(plate);

      g.add(plate);
    }
  );

  obst(13, 15, 4, 1);

  // ----------------------------------------------------------
  // 엘리베이터 문
  // 기존 x=24.9 / z=14.2,16.2.
  // ----------------------------------------------------------

  for (const z of [14.2, 16.2]) {
    lvModel(
      24.9, z,
      k => {
        const {
          B, R
        } = k;

        const brushedTex = A.canvas(
          'map_brushed_metal',
          128, 128,
          (ctx, w, h, random) => {
            const gr =
              ctx.createLinearGradient(
                0, 0, 128, 0
              );

            gr.addColorStop(0, '#b2b9be');
            gr.addColorStop(.35, '#e4e8e9');
            gr.addColorStop(.75, '#c2cbd0');
            gr.addColorStop(1, '#a7b1b9');

            ctx.fillStyle = gr;
            ctx.fillRect(0, 0, w, h);

            for (let i = 0; i < 250; i++) {
              ctx.fillStyle = i % 2
                ? 'rgba(255,255,255,.09)'
                : 'rgba(40,60,70,.035)';

              ctx.fillRect(
                random() * w,
                0,
                1,
                h
              );
            }
          }
        );

        // 외곽 프레임.
        // 정면을 로컬 +Z에 구성한 후 -90도 회전.

        R(
          1.76, 2.65, .12,
          '#7d8994',
          0, 1.325, 0,
          .035
        );

        R(
          1.59, 2.50, .06,
          '#5d6874',
          0, 1.27, .075,
          .025
        );

        for (const side of [-1, 1]) {
          R(
            .775, 2.47, .055,
            '#d0d6d9',
            side * .394,
            1.27,
            .108,
            .012,
            {
              map: brushedTex
            }
          );
        }

        B(
          .020, 2.47, .018,
          '#596773',
          0, 1.27, .141,
          {}, false
        );

        // 문 아래쪽 금속 레일.

        B(
          1.63, .045, .22,
          '#9eaab3',
          0, .025, .10,
          {}, false
        );

        // 문 상단 층수 표시기.

        R(
          .56, .20, .055,
          '#43515c',
          0, 2.75, .07,
          .028
        );

        const g = new THREE.Mesh(
          new THREE.PlaneGeometry(.47, .13),
          new THREE.MeshBasicMaterial({
            map: lvLabelTex(
              'elevator_floor',
              '▲  01',
              '',
              '#43515c',
              '#e3d19a'
            )
          })
        );

        g.position.set(
          0, 2.75, .101
        );

        g.castShadow = false;

        // lvModel의 로컬 좌표에 등록.

        k.addMesh(
          g.geometry,
          g.material,
          0, 2.75, .101,
          {}, false, false
        );
      },
      -PI / 2
    );
  }

  // 엘리베이터 호출 버튼.

  lvModel(
    24.77, 15.2,
    k => {
      k.R(
        .23, .49, .065,
        '#8797a3',
        0, 1.36, 0,
        .025
      );

      for (const y of [1.25, 1.46]) {
        k.R(
          .13, .13, .025,
          '#d9e2e4',
          0, y, .044,
          .022,
          {
            emissive: new THREE.Color('#b9c5ac'),
            emissiveIntensity: .20
          },
          false
        );
      }
    },
    -PI / 2
  );

  const ev = signMesh(
    '▲▼ 엘리베이터',
    1.8, .6,
    '#1b1e27',
    '#ffd84d'
  );

  ev.position.set(
    24.8, 3, 15.2
  );

  ev.rotation.y = -PI / 2;

  add(ev);

  // ==========================================================
  // M3-O. 비상구
  // ==========================================================

  lvModel(
    -24.9, 15.5,
    k => {
      const {
        B, R, W,
        C
      } = k;

      R(
        1.88, 2.65, .15,
        '#6c8b7d',
        0, 1.325, 0,
        .025
      );

      R(
        1.72, 2.49, .08,
        '#719c83',
        0, 1.26, .085,
        .025
      );

      // 상단 작은 안전 유리.

      R(
        .56, .56, .045,
        '#577c6d',
        0, 1.92, .131,
        .025
      );

      k.G(
        .47, .47, .025,
        0, 1.92, .159,
        .35,
        '#c5e0dc'
      );

      // 푸시바.

      R(
        1.28, .10, .11,
        '#b7c5c5',
        0, 1.08, .158,
        .025
      );

      for (const x of [-.53, .53]) {
        R(
          .10, .16, .075,
          '#849b9c',
          x, 1.08, .137,
          .018
        );
      }

      B(
        1.71, .12, .035,
        '#5e8873',
        0, .10, .135,
        {}, false
      );

      for (const y of [.45, 2.15]) {
        B(
          .085, .16, .055,
          '#adc0bd',
          -.80, y, .145,
          {}, false
        );
      }
    },
    PI / 2
  );

  const ex = signMesh(
    '비상구 EXIT',
    1.6, .5,
    '#1f8a4c',
    '#fff'
  );

  ex.position.set(
    -24.8, 3.1, 15.5
  );

  ex.rotation.y = PI / 2;

  add(ex);

  // 비상구 간판 아래 은은한 녹색 조명.

  lvLight(
    -23.8, 15.5,
    2.3, 3.3,
    '#b7e6cd',
    .14
  );

  // ==========================================================
  // M3-P. 공지 게시판
  //
  // board 변수는 R3.board 및 updateNoticeBoard()가
  // 사용하는 객체이므로 원본 형태 그대로 유지.
  // 프레임과 주변 장식만 변경.
  // ==========================================================

  const board = new THREE.Mesh(
    new THREE.PlaneGeometry(4, 2.4),
    new THREE.MeshBasicMaterial({
      color: '#fff'
    })
  );

  board.position.set(
    -24.85, 2.4, 4
  );

  board.rotation.y = PI / 2;

  add(board);

  // 게시판 뒤의 입체 원목 프레임.

  lvModel(
    -24.95, 4,
    k => {
      k.W(
        4.2, 2.6, .10,
        '#947655',
        0, 2.4, 0,
        .035
      );

      // 바깥쪽 몰딩.

      for (const x of [-2.065, 2.065]) {
        k.W(
          .09, 2.60, .11,
          '#bc9c76',
          x, 2.4, .06,
          .018
        );
      }

      for (const y of [1.145, 3.655]) {
        k.W(
          4.2, .09, .11,
          '#bc9c76',
          0, y, .06,
          .018
        );
      }

      // 게시판 네 모서리 금속 캡.

      for (const x of [-2.04, 2.04]) {
        for (const y of [1.18, 3.62]) {
          k.R(
            .10, .10, .055,
            '#c8b28c',
            x, y, .125,
            .015,
            {}, false
          );
        }
      }
    },
    PI / 2
  );

  lvSign(
    'notice_header',
    '사내 공지사항',
    'NOTICE BOARD',
    2.2, .42,
    -24.80, 3.94, 4,
    PI / 2,
    '#718778',
    '#f7f0e0'
  );

  // ==========================================================
  // M3-Q. 공용 식물 및 편의시설
  // ==========================================================

  // ----------------------------------------------------------
  // 기존 plant(x,z,sc) 시그니처와 충돌 공식 유지.
  // M4~M5에서 그대로 호출.
  //
  // 일반 구형 잎 세 개 대신
  // 작은 실내 관엽수 형태로 변경.
  // ----------------------------------------------------------

  const plant = (x, z, sc = 1) => {
    lvModel(
      x, z,
      k => {
        const {
          B, R, C,
          E, rod
        } = k;

        const potColor =
          '#d2bba1';

        C(
          .32, .25, .55,
          potColor,
          0, .28, 0,
          14
        );

        C(
          .35, .34, .075,
          '#e0cbb2',
          0, .535, 0,
          14
        );

        C(
          .29, .29, .018,
          P.soil,
          0, .581, 0,
          12, {}, false
        );

        // 화분 받침.

        C(
          .30, .33, .04,
          '#bca68f',
          0, .025, 0,
          14, {}, false
        );

        // 줄기.

        C(
          .035, .052, .80,
          '#876b4e',
          0, .95, 0,
          8
        );

        // 나뭇가지.

        for (let i = 0; i < 4; i++) {
          const a = i * TAU / 4;

          rod(
            [0, .87 + i * .10, 0],
            [
              Math.cos(a) * .25,
              1.10 + i * .10,
              Math.sin(a) * .25
            ],
            .018,
            '#876b4e',
            6
          );
        }

        // 풍성한 둥근 수관.
        // 낮은 세그먼트로 반복 화분 비용 절감.

        const crowns = [
          [0, 1.12, 0, .42, .38, .40],
          [.26, 1.30, -.10, .32, .34, .31],
          [-.25, 1.25, .12, .31, .33, .30],
          [-.04, 1.47, -.04, .34, .33, .33],
          [.12, 1.62, .025, .23, .24, .24]
        ];

        const colors = [
          '#538463',
          '#74a17a',
          '#5a926b',
          '#81ab7c',
          '#91b98a'
        ];

        for (let i = 0; i < crowns.length; i++) {
          const [
            x, y, z,
            sx, sy, sz
          ] = crowns[i];

          E(
            sx, sy, sz,
            colors[i],
            x, y, z,
            {},
            LOWQ ? 8 : 10,
            i < 2
          );
        }

        // 잎사귀 실루엣 포인트.

        for (let i = 0; i < 4; i++) {
          const a =
            i * TAU / 4 + .40;

          const leaf = E(
            .19, .075, .27,
            i % 2
              ? '#8ab68b'
              : '#659c72',
            Math.cos(a) * .37,
            1.17 + (i % 2) * .18,
            Math.sin(a) * .37,
            {}, 8, false
          );

          leaf.rotation.y = -a;
          leaf.rotation.x = .32;
          leaf.rotation.z = Math.sin(a) * .22;
        }

        // 자갈 장식.

        for (let i = 0; i < 5; i++) {
          const a = i * TAU / 5;

          E(
            .035, .018, .029,
            '#e0d5c4',
            Math.cos(a) * .23,
            .597,
            Math.sin(a) * .23,
            {}, 6, false
          );
        }
      },
      0,
      sc
    );

    // 기존 화분 충돌 공식.

    obst(
      x, z,
      .75 * sc,
      .75 * sc
    );
  };

  // 기존 화분 위치 전부 유지.

  for (const [x, z, sc] of [
    [9.2, 17.3, 1.1],
    [24, 13.4, 1],
    [-3, 11.2, 1.2],
    [-3, -8.2, 1],
    [-24.2, -8.3, 1],
    [-10.4, -17.3, .9],
    [.3, -17.3, .9],
    [-24.2, -17.3, .9],
    [15.2, 12.2, 1.1],
    [-18.2, 17.2, 1]
  ]) {
    plant(x, z, sc);
  }

  // ----------------------------------------------------------
  // 정수기 공용 모델.
  // 기존 cooler 함수는 M4에서 이 모델을 재사용 가능.
  // 이 함수 자체는 충돌을 추가하지 않음.
  // ----------------------------------------------------------

  function coolerModel(x, z) {
    return lvModel(
      x, z,
      k => {
        const {
          B, R, C, E
        } = k;

        // 기존 본체 .55 x 1.05 x .55.

        R(
          .55, 1.05, .55,
          '#e7ecea',
          0, .53, 0,
          .035
        );

        R(
          .48, .065, .48,
          '#b3c3cb',
          0, 1.05, 0,
          .025
        );

        // 투명 물통.

        C(
          .20, .20, .50,
          A.glass('#8ec8e7', .68),
          0, 1.30, 0,
          14, {}, false
        );

        E(
          .19, .10, .19,
          A.glass('#b9e3ef', .60),
          0, 1.55, 0,
          {}, 12, false
        );

        C(
          .14, .17, .075,
          '#9bb6c5',
          0, 1.065, 0,
          12, {}, false
        );

        C(
          .20, .20, .028,
          '#a8d4e4',
          0, 1.17, 0,
          14,
          {
            transparent: true,
            opacity: .40,
            depthWrite: false
          },
          false
        );

        // 원본 버튼 방향인 -Z 정면.

        R(
          .43, .43, .045,
          '#aabcc4',
          0, .70, -.283,
          .025
        );

        R(
          .35, .30, .025,
          '#6d8795',
          0, .66, -.31,
          .028
        );

        for (const s of [-1, 1]) {
          C(
            .032, .032, .085,
            '#dbe5e7',
            s * .10, .76, -.35,
            8, {}, false
          );

          R(
            .075, .045, .065,
            s < 0
              ? '#d18b8c'
              : '#87b7d4',
            s * .10, .85, -.34,
            .014,
            {}, false
          );
        }

        R(
          .38, .05, .24,
          '#aab9c2',
          0, .46, -.31,
          .018
        );

        for (let i = 0; i < 5; i++) {
          B(
            .018, .008, .15,
            '#758995',
            -.13 + i * .065,
            .489, -.34,
            {}, false
          );
        }

        R(
          .30, .22, .035,
          '#f1f3ef',
          0, .20, -.29,
          .025
        );
      }
    );
  }

  coolerModel(
    -24.3, 10.6
  );

  obst(
    -24.3, 10.6,
    .6, .6
  );

  // ----------------------------------------------------------
  // 공용 복합기.
  // 기존 배치 위치 및 출력 높이 보존.
  // ----------------------------------------------------------

  lvFurn(
    'printer',
    -2.9, 3,
    0,
    [1.10, .75 / 1.05, .94]
  );

  obst(
    -2.9, 3,
    1.1, .8
  );

  // ==========================================================
  // M3-R. 벽면 시계 및 사내 포스터
  // ==========================================================

  // 기존 벽면 시계 중심 유지.

  {
    const ck = new THREE.Group();
    const k = A.kit(o => ck.add(o));

    const clockTex = A.canvas(
      'map_wall_clock',
      256, 256,
      ctx => {
        ctx.fillStyle = '#f8f3e8';
        ctx.fillRect(0, 0, 256, 256);

        ctx.fillStyle = '#596674';
        ctx.textBaseline = 'middle';
        ctx.textAlign = 'center';
        ctx.font = 'bold 22px sans-serif';

        for (let i = 1; i <= 12; i++) {
          const a =
            i / 12 * TAU - PI / 2;

          ctx.fillText(
            String(i),
            128 + Math.cos(a) * 90,
            128 + Math.sin(a) * 90
          );
        }

        ctx.strokeStyle = '#9eacb5';

        for (let i = 0; i < 60; i++) {
          const a = i / 60 * TAU;

          ctx.lineWidth =
            i % 5 ? 1 : 3;

          ctx.beginPath();

          ctx.moveTo(
            128 + Math.cos(a) * 108,
            128 + Math.sin(a) * 108
          );

          ctx.lineTo(
            128 + Math.cos(a) * 117,
            128 + Math.sin(a) * 117
          );

          ctx.stroke();
        }

        ctx.fillStyle = '#8996a0';
        ctx.font = '12px sans-serif';
        ctx.fillText('WOLLU', 128, 168);
      }
    );

    const body = k.C(
      .47, .47, .08,
      '#758591',
      0, 0, 0,
      24
    );

    body.rotation.x = PI / 2;

    k.T(
      .447, .025,
      '#b8c4cb',
      0, 0, .055,
      28
    );

    const face = new THREE.Mesh(
      new THREE.CircleGeometry(
        .425, 32
      ),
      new THREE.MeshLambertMaterial({
        map: clockTex
      })
    );

    face.position.z = .058;
    face.castShadow = false;

    ck.add(face);

    // 시침 / 분침 / 초침.

    function clockHand(len, width, angle, c, z) {
      const h = k.B(
        width, len, .018,
        c,
        -Math.sin(angle) * len / 2,
        Math.cos(angle) * len / 2,
        z,
        {}, false
      );

      h.rotation.z = angle;
    }

    clockHand(
      .20, .038,
      PI / 3,
      '#485662',
      .071
    );

    clockHand(
      .32, .025,
      -PI / 3,
      '#485662',
      .082
    );

    clockHand(
      .36, .012,
      -PI * .78,
      '#c18083',
      .093
    );

    const pin = k.C(
      .033, .033, .018,
      '#b7a073',
      0, 0, .105,
      12, {}, false
    );

    pin.rotation.x = PI / 2;

    A.batch(ck);

    // 원본 벽면 위치 및 최종 정면 방향.

    ck.rotation.y = PI / 2;

    ck.position.set(
      -24.82,
      3,
      -3
    );

    add(ck);
  }

  // 기존 사내 포스터 내용과 위치 유지.

  for (const [t, z, bg, fg] of [
    [
      '이번 분기 목표 달성!',
      9,
      '#2f55e4',
      '#fff'
    ],
    [
      '칼퇴는 사랑입니다 ❤',
      -1.5,
      '#ffd84d',
      '#3a2f00'
    ]
  ]) {
    const p = signMesh(
      t,
      2.6, .9,
      bg, fg
    );

    p.position.set(
      -24.83,
      2.3,
      z
    );

    p.rotation.y = PI / 2;

    add(p);

    lvModel(
      -24.90,
      z,
      k => {
        k.W(
          2.74, 1.04, .075,
          '#b79c79',
          0, 2.3, 0,
          .025
        );

        for (const x of [-1.32, 1.32]) {
          k.B(
            .06, 1.04, .055,
            '#dcc5a4',
            x, 2.3, .055,
            {}, false
          );
        }

        for (const y of [1.81, 2.79]) {
          k.B(
            2.74, .06, .055,
            '#dcc5a4',
            0, y, .055,
            {}, false
          );
        }
      },
      PI / 2
    );
  }

  // ==========================================================
  // M3-S. 로비 대기용 소파
  // ==========================================================

  lvModel(
    19.5, 17.4,
    k => {
      const {
        B, R, F, C
      } = k;

      // 원본 소파 방향: 등받이 +Z.

      for (const x of [-1.39, 1.39]) {
        for (const z of [-.34, .34]) {
          C(
            .06, .05, .15,
            '#9a7b5b',
            x, .075, z,
            8
          );
        }
      }

      F(
        3.20, .29, 1.0,
        '#7186a7',
        0, .28, 0,
        .065
      );

      F(
        3.20, .60, .25,
        '#627a9b',
        0, .65, .45,
        .065
      );

      for (const x of [-.98, 0, .98]) {
        F(
          .95, .15, .74,
          '#94a8c4',
          x, .50, -.03,
          .055
        );

        F(
          .94, .45, .17,
          '#829bbc',
          x, .78, .28,
          .055
        );
      }

      for (const x of [-1.6, 1.6]) {
        F(
          .25, .55, 1,
          '#6d84a5',
          x, .45, 0,
          .065
        );
      }

      const cushionA = F(
        .39, .39, .15,
        '#ddc18c',
        -1.05, .78, .14,
        .055
      );

      cushionA.rotation.z = -.17;

      const cushionB = F(
        .40, .38, .15,
        '#b7cfc3',
        1.05, .79, .14,
        .055
      );

      cushionB.rotation.z = .20;
    }
  );

  obst(
    19.5, 17.4,
    3.4, 1.1
  );

  // ----------------------------------------------------------
  // 대기 소파 앞 테이블.
  // ----------------------------------------------------------

  lvModel(
    19.5, 15.9,
    (k, g) => {
      const {
        B, R, W, C
      } = k;

      // 기존 1.2 x .4 x .7.

      W(
        1.20, .095, .70,
        '#b18c65',
        0, .355, 0,
        .035
      );

      for (const x of [-.46, .46]) {
        for (const z of [-.23, .23]) {
          C(
            .035, .055, .31,
            '#8f755c',
            x, .155, z,
            8
          );
        }
      }

      W(
        1.04, .045, .54,
        '#b18c65',
        0, .15, 0,
        .020
      );

      localNotebook(
        k, g,
        -.24, .42, .02,
        '#9bb1b7',
        -.14
      );

      k.mug(
        .33, .405, .03,
        '#f4ecdc',
        .65
      );
    }
  );

  obst(
    19.5, 15.9,
    1.2, .7
  );

  // 로비 웰컴 사인.

  {
    const wl = signMesh(
      'WELCOME',
      3.4, .8,
      '#1b1e27',
      '#ffd84d'
    );

    wl.position.set(
      13, 2.6, 17.88
    );

    wl.rotation.y = PI;

    add(wl);

    // 원본 WELCOME 간판 위치에
    // 공중에 떠 있는 간판이 아닌 얇은 지지 프레임.

    lvModel(
      13, 17.94,
      k => {
        k.R(
          3.56, .92, .10,
          '#566875',
          0, 2.6, 0,
          .035
        );

        for (const x of [-1.60, 1.60]) {
          k.B(
            .065, 2.18, .085,
            '#83939c',
            x, 1.09, 0
          );
        }
      },
      PI
    );
  }

  lvLight(
    19.5, 15.9,
    4.4, 3.6,
    '#ffe4bb',
    .16
  );

  lvLight(
    13, 15,
    5.5, 4.3,
    '#fff0d3',
    .16
  );

  // ==========================================================
  // M3-T. 본관 자판기
  //
  // 기존 자판기 중심:
  // (15.4,-6.5), 전면 -X 방향.
  // ==========================================================

  lvFurn(
    'vending',
    15.4, -6.5,
    -PI / 2,
    [.75, 1, 1.20]
  );

  obst(
    15.4, -6.5,
    1.3, 1
  );

  // 자판기 앞 작은 바닥 안내 데칼.

  const vendingFloorTex = A.canvas(
    'map_vending_floor_mark',
    128, 128,
    g => {
      g.clearRect(0, 0, 128, 128);

      g.strokeStyle = 'rgba(124,143,126,.40)';
      g.lineWidth = 3;
      g.strokeRect(5, 5, 118, 118);

      g.fillStyle = 'rgba(110,135,122,.55)';

      for (const x of [45, 83]) {
        g.beginPath();
        g.ellipse(
          x, 45,
          11, 21,
          -.12, 0, TAU
        );
        g.fill();

        g.beginPath();
        g.ellipse(
          x, 79,
          9, 10,
          -.12, 0, TAU
        );
        g.fill();
      }
    }
  );

  lvPlane(
    .75, .75,
    new THREE.MeshLambertMaterial({
      map: vendingFloorTex,
      transparent: true,
      depthWrite: false
    }),
    14.30, .026, -6.5,
    -PI / 2,
    0,
    PI / 2
  );

  // ==========================================================
  // M3-U. 중앙 라운지
  // ==========================================================

  {
    // 기존 러그 크기 6 x 3.5 / (6,-4.5).

    const rugTex = A.canvas(
      'map_main_lounge_rug',
      512, 256,
      (g, w, h, random) => {
        g.fillStyle = '#c18e79';
        g.fillRect(0, 0, w, h);

        g.fillStyle = '#d3aa91';
        g.fillRect(12, 12, 488, 232);

        g.fillStyle = '#e3c2aa';
        g.fillRect(25, 25, 462, 206);

        g.fillStyle = '#bba291';
        g.fillRect(31, 31, 450, 194);

        // 세이지와 테라코타 계열의 기하 패턴.

        for (let i = 0; i < 3; i++) {
          const x = 112 + i * 144;

          g.fillStyle =
            i === 1
              ? '#839c8b'
              : '#bc8c78';

          g.beginPath();
          g.moveTo(x, 50);
          g.lineTo(x + 52, 128);
          g.lineTo(x, 206);
          g.lineTo(x - 52, 128);
          g.closePath();
          g.fill();

          g.fillStyle = '#dfc2a8';

          g.beginPath();
          g.moveTo(x, 78);
          g.lineTo(x + 31, 128);
          g.lineTo(x, 178);
          g.lineTo(x - 31, 128);
          g.closePath();
          g.fill();
        }

        for (let i = 0; i < 2400; i++) {
          g.fillStyle = i % 2
            ? 'rgba(255,255,255,.08)'
            : 'rgba(30,20,10,.035)';

          g.fillRect(
            random() * w,
            random() * h,
            2, 1
          );
        }
      }
    );

    const rg = new THREE.Mesh(
      new THREE.BoxGeometry(
        6, .02, 3.5
      ),
      [
        M('#b18b77'),
        M('#b18b77'),
        M('#ffffff', { map: rugTex }),
        M('#b18b77'),
        M('#b18b77'),
        M('#b18b77')
      ]
    );

    // BoxGeometry 상단 재질 index 2.
    // 원래 러그 높이 유지.

    rg.position.set(
      6, .015, -4.5
    );

    rg.castShadow = false;
    rg.receiveShadow = true;

    add(rg);

    // 러그 가장자리 술.

    lvModel(
      6, -4.5,
      k => {
        for (const side of [-1, 1]) {
          for (let i = 0; i < 24; i++) {
            k.B(
              .045, .008, .07,
              '#ddc6ae',
              -2.82 + i * .245,
              .022,
              side * 1.78,
              {}, false
            );
          }
        }
      }
    );

    // 라운지 소파.
    // 원래 2.6 x .9 / 중심 (6,-6.1).

    lvModel(
      6, -6.1,
      k => {
        const {
          F, R, C
        } = k;

        for (const x of [-1.08, 1.08]) {
          for (const z of [-.31, .31]) {
            C(
              .055, .045, .12,
              MP.walnut,
              x, .06, z,
              8
            );
          }
        }

        F(
          2.6, .26, .9,
          '#778eab',
          0, .22, 0,
          .065
        );

        F(
          2.6, .50, .22,
          '#637e9f',
          0, .60, -.40,
          .055
        );

        for (const x of [-.74, 0, .74]) {
          F(
            .72, .15, .69,
            '#9eb1c7',
            x, .42, .035,
            .055
          );

          F(
            .72, .42, .15,
            '#8ba4bf',
            x, .68, -.24,
            .055
          );
        }

        for (const x of [-1.19, 1.19]) {
          F(
            .22, .43, .90,
            '#6f8aa9',
            x, .47, 0,
            .055
          );
        }

        F(
          .37, .37, .13,
          '#d6bb88',
          -.76, .68, -.11,
          .06
        ).rotation.z = -.18;

        F(
          .36, .36, .13,
          '#a6c1ac',
          .76, .68, -.11,
          .055
        ).rotation.z = .18;
      }
    );

    // 라운지 커피 테이블.
    // 기존 1.4 x .35 x .8 / 중심 (6,-4.5).

    lvModel(
      6, -4.5,
      (k, g) => {
        const {
          B, R, W, C
        } = k;

        W(
          1.40, .095, .80,
          '#b69a77',
          0, .345, 0,
          .045
        );

        for (const x of [-.55, .55]) {
          for (const z of [-.27, .27]) {
            C(
              .035, .05, .30,
              '#8b7258',
              x, .15, z,
              8
            );
          }
        }

        W(
          1.15, .045, .58,
          '#bc9c77',
          0, .14, 0,
          .022
        );

        // 잡지 2권.

        k.book(
          -.35, .420, -.09,
          '#92a9a0',
          .31, .035, .39,
          -.12
        );

        k.book(
          -.32, .461, -.09,
          '#ca9b8d',
          .27, .035, .34,
          .15
        );

        // 티 세트.

        C(
          .14, .13, .03,
          '#e6dfcd',
          .36, .405, .09,
          12, {}, false
        );

        k.mug(
          .36, .42, .09,
          '#f4ebd8',
          .75
        );

        // 작은 꽃병.

        C(
          .07, .10, .17,
          '#c7b9a4',
          .03, .477, -.18,
          10, {}, false
        );

        for (let i = 0; i < 3; i++) {
          const x = .03 + (i - 1) * .055;

          k.rod(
            [.03, .55, -.18],
            [x, .69 + (i % 2) * .04, -.18],
            .009,
            '#739672',
            6
          );

          k.E(
            .043, .039, .040,
            [
              '#d6a0ac',
              '#ead2a1',
              '#e9dfd2'
            ][i],
            x,
            .70 + (i % 2) * .04,
            -.18,
            {}, 8, false
          );
        }
      }
    );

    // 원본 충돌 위치와 크기.

    obst(
      6, -6.2,
      2.8, 1.1
    );

    obst(
      6, -4.5,
      1.4, .8
    );

    // 라운지 조명 데칼.
    // 러그 위에 올라오도록 높이 .033.

    lvLight(
      6, -4.5,
      6.5, 4.2,
      '#ffe8bd',
      .15,
      .033
    );
  }

  // ==========================================================
  // M3-V. 본관 공용 천장 조명 표현
  //
  // 천장 자체는 카메라 시야를 가리므로 생성하지 않음.
  // 벽면에 부착된 얇은 간접조명과 바닥 빛만 사용.
  // ==========================================================

  function wallLight(
    x, z,
    y,
    rotation,
    width = 1.65,
    color = '#fff0c9'
  ) {
    return lvModel(
      x, z,
      k => {
        k.R(
          width,
          .15,
          .10,
          '#a1aaa8',
          0, y, 0,
          .025
        );

        k.R(
          width - .12,
          .085,
          .035,
          color,
          0, y, .065,
          .018,
          {
            emissive: new THREE.Color(color),
            emissiveIntensity: .35
          },
          false
        );
      },
      rotation
    );
  }

  // 창문 아래 또는 벽면 구조를 침범하지 않는 위치.

  wallLight(
    -24.80, -6.8,
    3.55,
    PI / 2,
    1.6
  );

  wallLight(
    -24.80, 12.4,
    3.55,
    PI / 2,
    1.6
  );

  wallLight(
    -5, -9.18,
    2.45,
    PI,
    1.5
  );

  wallLight(
    7, -9.18,
    2.45,
    PI,
    1.8
  );

  // 업무 구역의 간접광.
  // 텍스처 데칼만 추가하여 조명 draw call 및
  // shadow map 개수 증가 방지.

  for (const [x, z] of [
    [-19, -5],
    [-8, -5],
    [-19, 5],
    [-8, 5]
  ]) {
    lvLight(
      x, z,
      5.3, 5.3,
      '#f1f4ef',
      .10,
      .030
    );
  }

  // ==========================================================
  // PART M3 END — init3D 연결 경계
  // ==========================================================
  //
  // 이 위치에서 init3D 함수는 아직 열려 있음.
  // 닫는 중괄호를 임의로 추가하지 말 것.
  //
  // 다음 M4의 첫 코드부터 그대로 이어 붙이기.
  //
  // 원본 map_src.js의 다음 구간:
  //
  //   // 옥상
  //   add(box(40,.4,30,'#8e949b',70,-.2,0));
  //
  // M4 구현 범위:
  // - 옥상 전체
  // - 옥상 데크 / 바비큐 / 피크닉
  // - 전구 줄 / 선베드 / 파라솔
  // - 망원경 / 텃밭 / 농구 골대 / 자판기
  // - ring / selRing 기존 객체 유지
  // - 별관 구내식당 / 헬스장
  // - 확장 사옥 공용 바닥 및 벽체
  // - 중앙 광장 / 도서관 / 편의점
  // - 게임룸 / 안마 라운지
  //
  // 현재까지 보존된 주요 변수:
  //
  // view, renderer, scene, camera, sun,
  // add, wt, bld, ground, iB, ft, floor,
  // carpet, wall, glass, deskAt, mt, boss,
  // np, ev, ex, board, plant.
  //
  // 이후 파트에서 재사용할 신규 유틸:
  //
  // A, P, MP,
  // lvMat, lvRoundGeo, lvModel, lvFurn,
  // lvPlane, lvLight, lvLabelTex, lvSign,
  // doorFrame, lvChair, localNotebook,
  // coolerModel, wallLight.
  //
  // ==========================================================