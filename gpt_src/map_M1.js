// ============================================================
// 월루 컴퍼니 MAP ART V2
// PART M1 — 공용 텍스처 / 재질 / 모델링 라이브러리 + makeFurn
// Three.js r128
// ============================================================
//
// 적용 방법:
// 1. 기존 helpers(M, mesh, box, cyl, sph)는 그대로 유지.
// 2. 아래 MAPART 라이브러리를 기존 makeFurn 앞에 추가.
// 3. 기존 makeFurn(t) 함수는 아래 함수로 교체.
// 4. 기존 makeFurn2와 init3D는 다음 파트까지 유지.
//
// 디자인:
// - 치비 캐릭터와 어울리는 부드러운 미니어처 스타일
// - 따뜻한 원목, 크림색, 세이지 그린, 파스텔 포인트
// - 둥근 모서리, 입체적인 손잡이, 패브릭과 가구 디테일
// - 외부 이미지 및 추가 라이브러리 사용 없음
// - CanvasTexture 기반 재질
// - 정적 메시의 재질별 병합
// - 기존 애니메이션 userData 유지
//
// makeFurn 24종 전체 포함.
// 실제 게임 브라우저에서의 렌더링 및 맵 전체 삼각형 수는
// M2와 init3D 교체까지 완료한 후 확인 필요.
// ============================================================

const MAPART = (() => {
  'use strict';

  const PI = Math.PI;
  const TAU = PI * 2;

  const P = Object.freeze({
    cream: '#f3eee3',
    ivory: '#fffaf1',
    white: '#f5f6f5',
    oak: '#c49a70',
    oakLight: '#dfbc93',
    walnut: '#805d45',
    walnutDark: '#584034',
    sage: '#82a68b',
    green: '#487d60',
    forest: '#315943',
    mint: '#a7d9c0',
    blue: '#648bbd',
    navy: '#374860',
    pink: '#d991a9',
    rose: '#bd667c',
    yellow: '#e9bf65',
    orange: '#e99a60',
    purple: '#9384bc',
    graphite: '#353b46',
    black: '#252932',
    metal: '#aeb9c5',
    gold: '#d8b36a',
    glass: '#b8dce7',
    soil: '#554036',
    water: '#78c7da'
  });

  const textures = new Map();

  const clamp = (x, a, b) => Math.max(a, Math.min(b, x));

  function rng(seed = 12345) {
    let n = seed >>> 0;
    return () => {
      n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
      return n / 4294967296;
    };
  }

  function hash(str) {
    let n = 2166136261;
    for (let i = 0; i < str.length; i++) {
      n = Math.imul(n ^ str.charCodeAt(i), 16777619);
    }
    return n >>> 0;
  }

  function gray(n) {
    n = Math.round(clamp(n, 0, 255));
    return `rgb(${n},${n},${n})`;
  }

  function roundedPath(g, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);

    g.beginPath();
    g.moveTo(x + r, y);
    g.lineTo(x + w - r, y);
    g.quadraticCurveTo(x + w, y, x + w, y + r);
    g.lineTo(x + w, y + h - r);
    g.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
    g.lineTo(x + r, y + h);
    g.quadraticCurveTo(x, y + h, x, y + h - r);
    g.lineTo(x, y + r);
    g.quadraticCurveTo(x, y, x + r, y);
    g.closePath();
  }

  function fillRound(g, x, y, w, h, r, c) {
    roundedPath(g, x, y, w, h, r);
    g.fillStyle = c;
    g.fill();
  }

  function text(
    g, str, x, y,
    size = 22,
    color = '#ffffff',
    align = 'left',
    weight = 'bold'
  ) {
    g.font = `${weight} ${size}px Pretendard, "Malgun Gothic", sans-serif`;
    g.textAlign = align;
    g.textBaseline = 'middle';
    g.fillStyle = color;
    g.fillText(str, x, y);
  }

  function canvas(
    key, w, h, draw,
    rx = 1, ry = 1,
    repeat = false
  ) {
    const id = `${key}:${w}:${h}:${rx}:${ry}:${repeat}`;

    if (textures.has(id)) {
      return textures.get(id);
    }

    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;

    const g = cv.getContext('2d');

    draw(g, w, h, rng(hash(key)));

    const t = new THREE.CanvasTexture(cv);

    t.wrapS = repeat
      ? THREE.RepeatWrapping
      : THREE.ClampToEdgeWrapping;

    t.wrapT = repeat
      ? THREE.RepeatWrapping
      : THREE.ClampToEdgeWrapping;

    t.repeat.set(rx, ry);
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.anisotropy = 4;
    t.needsUpdate = true;

    textures.set(id, t);

    return t;
  }

  // ==========================================================
  // A. 반복 표면 텍스처
  //
  // 회색조 텍스처에 M의 색상을 곱하는 방식.
  // ZONES.f 및 기존 테마 색상을 그대로 사용할 수 있음.
  // ==========================================================

  function pattern(kind = 'tile', rx = 1, ry = 1) {
    return canvas(
      'surface_' + kind,
      256,
      256,
      (g, w, h, r) => {
        g.fillStyle = '#f5f5f5';
        g.fillRect(0, 0, w, h);

        // 사무실 카펫 타일
        if (kind === 'carpet') {
          for (let y = 0; y < 2; y++) {
            for (let x = 0; x < 2; x++) {
              const bx = x * 128;
              const by = y * 128;

              g.fillStyle = gray(
                222 + ((x + y) % 2) * 12 + r() * 8
              );
              g.fillRect(bx, by, 128, 128);

              for (let i = 0; i < 650; i++) {
                const px = bx + r() * 128;
                const py = by + r() * 128;

                g.strokeStyle = i % 2
                  ? 'rgba(255,255,255,.15)'
                  : 'rgba(0,0,0,.07)';

                g.lineWidth = 1;
                g.beginPath();

                if ((x + y) % 2) {
                  g.moveTo(px, py);
                  g.lineTo(px + 2 + r() * 5, py);
                } else {
                  g.moveTo(px, py);
                  g.lineTo(px, py + 2 + r() * 5);
                }

                g.stroke();
              }

              g.strokeStyle = 'rgba(0,0,0,.11)';
              g.lineWidth = 2;
              g.strokeRect(bx + 1, by + 1, 126, 126);
            }
          }
        }

        // 라운지 헤링본 마루
        else if (kind === 'herringbone') {
          const cell = 32;
          const mod = (n, m) => ((n % m) + m) % m;

          for (let y = -4; y < 12; y++) {
            for (let x = -4; x < 12; x++) {
              const k = mod(x - y, 8);

              if (k !== 0 && k !== 7) continue;

              const rr = rng(
                hash(
                  'plank_' +
                  mod(x, 8) +
                  '_' +
                  mod(y, 8)
                )
              );

              const horizontal = k === 0;
              const px = x * cell;
              const py = y * cell;
              const pw = horizontal ? 128 : 32;
              const ph = horizontal ? 32 : 128;

              g.save();
              g.beginPath();
              g.rect(px, py, pw, ph);
              g.clip();

              g.fillStyle = gray(210 + rr() * 40);
              g.fillRect(px, py, pw, ph);

              for (let i = 0; i < 18; i++) {
                g.strokeStyle = i % 3
                  ? 'rgba(50,35,20,.07)'
                  : 'rgba(255,255,255,.13)';

                g.lineWidth = 1;
                g.beginPath();

                if (horizontal) {
                  const yy = py + rr() * ph;
                  g.moveTo(px, yy);
                  g.bezierCurveTo(
                    px + 35, yy - 2,
                    px + 90, yy + 2,
                    px + pw, yy
                  );
                } else {
                  const xx = px + rr() * pw;
                  g.moveTo(xx, py);
                  g.bezierCurveTo(
                    xx - 2, py + 35,
                    xx + 2, py + 90,
                    xx, py + ph
                  );
                }

                g.stroke();
              }

              g.strokeStyle = 'rgba(40,27,15,.23)';
              g.lineWidth = 2;
              g.strokeRect(px, py, pw, ph);

              g.restore();
            }
          }
        }

        // 원목 / 옥상 데크 / 사우나
        else if (
          kind === 'wood' ||
          kind === 'deck' ||
          kind === 'sauna'
        ) {
          const count = kind === 'sauna' ? 8 : 4;
          const step = 256 / count;

          for (let i = 0; i < count; i++) {
            const y = i * step;

            g.fillStyle = gray(218 + r() * 32);
            g.fillRect(0, y, 256, step);

            for (let j = 0; j < 24; j++) {
              const yy = y + r() * step;
              const a = r() * 256;

              g.strokeStyle = j % 3
                ? 'rgba(40,20,8,.075)'
                : 'rgba(255,255,255,.14)';

              g.lineWidth = 1 + r();
              g.beginPath();
              g.moveTo(a - 80, yy);
              g.bezierCurveTo(
                a - 20, yy - 2,
                a + 30, yy + 2,
                a + 130, yy
              );
              g.stroke();
            }

            g.fillStyle = 'rgba(0,0,0,.24)';
            g.fillRect(
              0, y, 256,
              kind === 'deck' ? 4 : 2
            );

            g.fillStyle = 'rgba(255,255,255,.16)';
            g.fillRect(0, y + 4, 256, 1);

            if (kind === 'deck') {
              for (const x of [9, 247]) {
                g.fillStyle = 'rgba(30,25,20,.30)';
                g.beginPath();
                g.arc(x, y + step / 2, 2, 0, TAU);
                g.fill();
              }
            }

            if (kind === 'wood') {
              const x = i % 2 ? 64 : 192;
              g.fillStyle = 'rgba(0,0,0,.15)';
              g.fillRect(x, y + 2, 2, step - 2);
            }
          }
        }

        // 화장실 / 탕비실 / 로비 타일
        else if (
          kind === 'tile' ||
          kind === 'ceramic' ||
          kind === 'marble'
        ) {
          const n = kind === 'ceramic' ? 4 : 2;
          const s = 256 / n;

          g.fillStyle = '#c9c9c9';
          g.fillRect(0, 0, 256, 256);

          for (let y = 0; y < n; y++) {
            for (let x = 0; x < n; x++) {
              const xx = x * s;
              const yy = y * s;

              const v = 230 + r() * 22;
              const gr = g.createLinearGradient(
                xx, yy, xx + s, yy + s
              );

              gr.addColorStop(0, gray(v + 9));
              gr.addColorStop(1, gray(v - 6));

              g.fillStyle = gr;
              g.fillRect(xx + 2, yy + 2, s - 4, s - 4);

              if (kind === 'marble') {
                g.save();
                g.beginPath();
                g.rect(xx + 3, yy + 3, s - 6, s - 6);
                g.clip();

                for (let i = 0; i < 3; i++) {
                  const a = r() * s;
                  const b = r() * s;

                  g.strokeStyle = 'rgba(85,85,85,.085)';
                  g.lineWidth = 1 + r() * 2;

                  g.beginPath();
                  g.moveTo(xx - 5, yy + a);
                  g.bezierCurveTo(
                    xx + s * .3, yy + b,
                    xx + s * .6, yy + a * .7,
                    xx + s + 5, yy + b * .4
                  );
                  g.stroke();
                }

                g.restore();
              }
            }
          }
        }

        // 정원 잔디
        else if (kind === 'grass') {
          g.fillStyle = '#e0e0e0';
          g.fillRect(0, 0, 256, 256);

          for (let i = 0; i < 1800; i++) {
            const x = r() * 256;
            const y = r() * 256;

            g.strokeStyle = i % 3
              ? 'rgba(20,30,15,.10)'
              : 'rgba(255,255,255,.22)';

            g.lineWidth = 1 + r();
            g.beginPath();
            g.moveTo(x, y);
            g.quadraticCurveTo(
              x - 2 + r() * 4,
              y - 3,
              x - 2 + r() * 4,
              y - 5 - r() * 3
            );
            g.stroke();
          }
        }

        // 정원 자갈
        else if (kind === 'gravel') {
          g.fillStyle = '#c8c8c8';
          g.fillRect(0, 0, 256, 256);

          for (let y = -1; y < 16; y++) {
            for (let x = -1; x < 16; x++) {
              const rr = rng(
                hash(
                  'pebble_' +
                  ((x + 15) % 15) + '_' +
                  ((y + 15) % 15)
                )
              );

              const px = x * 256 / 15 + rr() * 5;
              const py = y * 256 / 15 + rr() * 5;
              const a = 5 + rr() * 4;
              const b = 4 + rr() * 3;
              const angle = rr() * PI;

              g.fillStyle = 'rgba(0,0,0,.13)';
              g.beginPath();
              g.ellipse(px + 1, py + 2, a, b, angle, 0, TAU);
              g.fill();

              g.fillStyle = gray(175 + rr() * 80);
              g.beginPath();
              g.ellipse(px, py, a, b, angle, 0, TAU);
              g.fill();
            }
          }
        }

        // 헬스장 고무 매트
        else if (kind === 'rubber') {
          g.fillStyle = '#dedede';
          g.fillRect(0, 0, 256, 256);

          for (let i = 0; i < 1300; i++) {
            g.fillStyle = i % 3
              ? 'rgba(0,0,0,.12)'
              : 'rgba(255,255,255,.35)';

            const s = 1 + r() * 2;
            g.fillRect(r() * 256, r() * 256, s, s);
          }

          g.strokeStyle = 'rgba(0,0,0,.22)';
          g.lineWidth = 2;
          g.strokeRect(1, 1, 254, 254);
        }

        // 벽지
        else if (kind === 'wallpaper') {
          g.fillStyle = '#f8f8f8';
          g.fillRect(0, 0, 256, 256);

          for (let x = 0; x < 256; x += 32) {
            g.fillStyle = 'rgba(0,0,0,.025)';
            g.fillRect(x, 0, 16, 256);

            g.fillStyle = 'rgba(0,0,0,.035)';
            g.fillRect(x, 0, 1, 256);
          }
        }

        // 흡음벽 / 수면실 패딩
        else if (kind === 'acoustic') {
          g.fillStyle = '#e6e6e6';
          g.fillRect(0, 0, 256, 256);

          for (let x = 0; x < 256; x += 32) {
            const gr = g.createLinearGradient(
              x, 0, x + 32, 0
            );

            gr.addColorStop(0, '#bcbcbc');
            gr.addColorStop(.13, '#f5f5f5');
            gr.addColorStop(.75, '#e6e6e6');
            gr.addColorStop(1, '#bcbcbc');

            g.fillStyle = gr;
            g.fillRect(x, 0, 32, 256);
          }
        }

        // 소파 / 침대 / 패브릭
        else if (kind === 'fabric') {
          g.fillStyle = '#f1f1f1';
          g.fillRect(0, 0, 256, 256);

          for (let i = 0; i < 256; i += 4) {
            g.fillStyle = 'rgba(0,0,0,.045)';
            g.fillRect(i, 0, 1, 256);
            g.fillRect(0, i, 256, 1);

            g.fillStyle = 'rgba(255,255,255,.15)';
            g.fillRect(i + 1, 0, 1, 256);
            g.fillRect(0, i + 1, 256, 1);
          }
        }

        // 분수 / 수영장 수면
        else if (kind === 'water') {
          g.fillStyle = '#dddddd';
          g.fillRect(0, 0, 256, 256);

          for (let j = 0; j < 18; j++) {
            const y = j * 16;

            g.strokeStyle = j % 2
              ? 'rgba(255,255,255,.35)'
              : 'rgba(255,255,255,.17)';

            g.lineWidth = 1 + r() * 2;
            g.beginPath();

            for (let x = 0; x <= 256; x += 4) {
              const yy =
                y +
                Math.sin(x / 256 * TAU * 3 + j) * 4;

              if (x === 0) g.moveTo(x, yy);
              else g.lineTo(x, yy);
            }

            g.stroke();
          }
        }

        // 기본 석재
        else {
          for (let i = 0; i < 1200; i++) {
            g.fillStyle = i % 2
              ? 'rgba(0,0,0,.045)'
              : 'rgba(255,255,255,.15)';

            const s = 1 + r() * 2;
            g.fillRect(r() * 256, r() * 256, s, s);
          }
        }
      },
      rx,
      ry,
      true
    );
  }

  const PATTERN_SIZE = {
    carpet: 2,
    herringbone: 1.8,
    wood: 2.4,
    deck: 1.8,
    sauna: 1.6,
    tile: 2,
    ceramic: 1.6,
    marble: 3,
    grass: 2.5,
    gravel: 1.2,
    rubber: 1.3,
    wallpaper: 2,
    acoustic: 1.2,
    fabric: .8,
    water: 2,
    stone: 2
  };

  function surface(kind, color, w = 1, h = 1, options = {}) {
    const s = PATTERN_SIZE[kind] || 2;

    return M(color, {
      map: pattern(
        kind,
        Math.max(.05, Math.round(w / s * 100) / 100),
        Math.max(.05, Math.round(h / s * 100) / 100)
      ),
      ...options
    });
  }

  // M3 이후 바닥 생성에 사용.
  const FLOOR_STYLE = {
    meet: 'carpet',
    ceo: 'herringbone',
    pantry: 'ceramic',
    toilet: 'ceramic',
    sleep: 'carpet',
    smoke: 'tile',
    exit: 'rubber',
    lobby: 'marble',
    work: 'carpet',
    lounge: 'herringbone',
    cafeteria: 'tile',
    gym: 'rubber',
    library: 'herringbone',
    store: 'tile',
    game: 'carpet',
    massage: 'carpet',
    wing: 'marble',
    karaoke: 'carpet',
    zen: 'wood',
    cafe: 'herringbone',
    capsule: 'carpet',
    ewalk: 'tile',
    garden: 'grass',
    boardgame: 'herringbone',
    band: 'rubber',
    petcafe: 'wood',
    wwalk: 'tile',
    sauna: 'sauna',
    work2: 'carpet',
    roof: 'deck'
  };

  const FLOOR_COLOR = {
    work: '#8395ae',
    lounge: '#c9ab85',
    wing: '#e0d9ce',
    ewalk: '#d3d8dd',
    wwalk: '#d3d8dd',
    roof: '#b69b7d'
  };

  function floorStyle(id, f) {
    return {
      kind: FLOOR_STYLE[id] || 'tile',
      color: f || FLOOR_COLOR[id] || '#d8d0c2'
    };
  }

  function floor(w, d, x, z, kind, color, y = .012) {
    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      surface(kind, color, w, d)
    );

    m.rotation.x = -PI / 2;
    m.position.set(x, y, z);
    m.castShadow = false;
    m.receiveShadow = true;

    return m;
  }

  function glass(color = P.glass, opacity = .24) {
    return M(color, {
      transparent: true,
      opacity,
      depthWrite: false,
      side: THREE.DoubleSide
    });
  }

  function glow(color, emissiveColor = color, intensity = .4) {
    return M(color, {
      emissive: new THREE.Color(emissiveColor),
      emissiveIntensity: intensity
    });
  }

  // 실제 PointLight 대신 사용하는 바닥 조명 데칼.
  function lightPool(
    x, z,
    w = 3,
    d = 3,
    color = '#ffe6ae',
    opacity = .24,
    y = .029
  ) {
    const t = canvas(
      'light_pool',
      128, 128,
      g => {
        const gr = g.createRadialGradient(
          64, 64, 0,
          64, 64, 64
        );

        gr.addColorStop(0, 'rgba(255,255,255,.9)');
        gr.addColorStop(.35, 'rgba(255,255,255,.5)');
        gr.addColorStop(.7, 'rgba(255,255,255,.13)');
        gr.addColorStop(1, 'rgba(255,255,255,0)');

        g.fillStyle = gr;
        g.fillRect(0, 0, 128, 128);
      }
    );

    const m = new THREE.Mesh(
      new THREE.PlaneGeometry(w, d),
      new THREE.MeshBasicMaterial({
        color,
        map: t,
        transparent: true,
        opacity,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -1
      })
    );

    m.rotation.x = -PI / 2;
    m.position.set(x, y, z);
    m.castShadow = false;
    m.receiveShadow = false;

    return m;
  }

  // ==========================================================
  // B. 게임 속 화면 및 그래픽 텍스처
  // ==========================================================

  function graphic(type) {
    return canvas(
      'graphic_' + type,
      512, 256,
      (g, w, h, r) => {
        const bg = g.createLinearGradient(0, 0, 512, 256);

        bg.addColorStop(0, '#26394d');
        bg.addColorStop(1, '#15202d');

        g.fillStyle = bg;
        g.fillRect(0, 0, 512, 256);

        if (type === 'desktop') {
          const wall = g.createLinearGradient(0, 0, 512, 256);
          wall.addColorStop(0, '#91b6d3');
          wall.addColorStop(1, '#486d9f');

          g.fillStyle = wall;
          g.fillRect(0, 0, 512, 256);

          for (let i = 0; i < 4; i++) {
            fillRound(g, 17, 18 + i * 48, 27, 27, 5, '#e8f0f8');
            g.fillStyle = '#8eb1cc';
            g.fillRect(23, 24 + i * 48, 15, 15);
          }

          fillRound(g, 90, 26, 345, 196, 10, '#f6f8fa');
          fillRound(g, 90, 26, 345, 30, 10, '#dce5ee');

          for (let i = 0; i < 3; i++) {
            g.fillStyle = ['#e88c82', '#e8c46b', '#82b996'][i];
            g.beginPath();
            g.arc(105 + i * 14, 41, 4, 0, TAU);
            g.fill();
          }

          text(g, 'WOLLU COMPANY', 111, 76, 18, '#52697e');

          for (let i = 0; i < 5; i++) {
            fillRound(
              g, 111, 100 + i * 17,
              120 + r() * 130, 6, 3,
              '#ccd7e0'
            );
          }

          for (let i = 0; i < 6; i++) {
            const bh = 15 + i * 12 + r() * 25;
            fillRound(
              g, 278 + i * 21, 199 - bh,
              12, bh, 3, '#8eacba'
            );
          }

          fillRound(g, 191, 232, 130, 15, 7, '#d9e7ef');
        }

        else if (type === 'arcade') {
          g.fillStyle = '#131a35';
          g.fillRect(0, 0, 512, 256);

          text(g, 'PIXEL QUEST', 256, 31, 33, '#f3d96d', 'center');
          text(g, 'SCORE  02480', 19, 62, 15, '#e4eefb');

          g.strokeStyle = '#607acf';
          g.lineWidth = 5;
          g.strokeRect(21, 82, 470, 145);

          for (let i = 0; i < 24; i++) {
            g.fillStyle = '#a1b0d9';
            g.fillRect(
              36 + r() * 442,
              92 + r() * 124,
              3, 3
            );
          }

          const sprite = [
            '0011100',
            '0111110',
            '1101011',
            '1111111',
            '1011101',
            '0010100'
          ];

          for (let y = 0; y < sprite.length; y++) {
            for (let x = 0; x < sprite[y].length; x++) {
              if (sprite[y][x] === '1') {
                g.fillStyle = '#84d4b1';
                g.fillRect(222 + x * 10, 115 + y * 10, 10, 10);
              }
            }
          }

          text(g, 'PRESS START', 256, 242, 15, '#ffffff', 'center');
        }

        else if (type === 'coffee') {
          g.fillStyle = '#172e30';
          g.fillRect(0, 0, 512, 256);

          text(g, 'COFFEE STATION', 256, 42, 30, '#c2f2de', 'center');

          for (let i = 0; i < 3; i++) {
            const x = 35 + i * 157;

            fillRound(g, x, 78, 128, 130, 15, '#31524e');
            fillRound(g, x + 28, 103, 72, 59, 13, '#e5e0ca');
            fillRound(g, x + 33, 107, 62, 13, 6, '#88634c');

            text(
              g,
              ['ESPRESSO', 'LATTE', 'MOCHA'][i],
              x + 64, 186, 15, '#ffffff', 'center'
            );
          }
        }

        else if (type === 'karaoke') {
          const gr = g.createLinearGradient(0, 0, 512, 256);

          gr.addColorStop(0, '#442a72');
          gr.addColorStop(1, '#a65a86');

          g.fillStyle = gr;
          g.fillRect(0, 0, 512, 256);

          text(g, 'WOLLU MUSIC', 22, 24, 19, '#f9d9e9');
          text(g, '오늘도 수고했어요', 256, 113, 38, '#fff8e6', 'center');
          text(g, '내일은 조금 더 행복하게', 256, 159, 28, '#e9c9ef', 'center');

          for (let i = 0; i < 32; i++) {
            const bh = 6 + Math.sin(i * .7) ** 2 * 24;
            fillRound(
              g, 16 + i * 15, 248 - bh,
              7, bh, 3, '#edaacb'
            );
          }
        }

        else if (type === 'tv') {
          const sky = g.createLinearGradient(0, 0, 0, 256);
          sky.addColorStop(0, '#83b5da');
          sky.addColorStop(.7, '#f4dbb6');
          sky.addColorStop(1, '#c2dbc9');

          g.fillStyle = sky;
          g.fillRect(0, 0, 512, 256);

          g.fillStyle = '#fff0c4';
          g.beginPath();
          g.arc(390, 65, 29, 0, TAU);
          g.fill();

          for (let i = 0; i < 3; i++) {
            g.fillStyle = ['#99b4b1', '#779b9a', '#527e78'][i];

            g.beginPath();
            g.moveTo(0, 256);
            g.lineTo(0, 166 + i * 20);

            for (let x = 0; x <= 512; x += 32) {
              g.lineTo(
                x,
                150 + i * 24 +
                Math.sin(x * .014 + i * 2) * 35
              );
            }

            g.lineTo(512, 256);
            g.closePath();
            g.fill();
          }

          text(g, 'A LITTLE BREAK', 25, 29, 20, '#ffffff');
          text(g, 'WOLLU TV', 25, 50, 13, '#f3f7f5');
        }

        else if (type === 'whiteboard') {
          g.fillStyle = '#f8faf7';
          g.fillRect(0, 0, 512, 256);

          text(g, '이번 주 할 일', 24, 34, 28, '#435c78');

          g.strokeStyle = '#d5dce2';
          g.lineWidth = 3;
          g.beginPath();
          g.moveTo(24, 57);
          g.lineTo(488, 57);
          g.stroke();

          const labels = ['업무 정리', '커피 마시기', '정시 퇴근'];

          for (let i = 0; i < 3; i++) {
            g.strokeStyle = '#749783';
            g.strokeRect(27, 78 + i * 48, 24, 24);

            if (i < 2) {
              g.strokeStyle = '#65a77f';
              g.lineWidth = 5;
              g.beginPath();
              g.moveTo(31, 90 + i * 48);
              g.lineTo(37, 98 + i * 48);
              g.lineTo(48, 82 + i * 48);
              g.stroke();
            }

            text(g, labels[i], 67, 91 + i * 48, 22, '#4d5663');
          }

          fillRound(g, 348, 79, 111, 96, 3, '#f7e29e');
          text(g, '칼퇴!', 404, 124, 27, '#a17545', 'center');
        }

        else if (type === 'neon') {
          g.fillStyle = '#222033';
          g.fillRect(0, 0, 512, 256);

          g.shadowColor = '#ff4da3';
          g.shadowBlur = 25;

          text(g, '칼퇴', 256, 116, 110, '#ff9fc7', 'center');

          g.shadowBlur = 0;

          text(g, 'OFF WORK', 256, 207, 24, '#f5bbd7', 'center');

          g.strokeStyle = '#e786b8';
          g.lineWidth = 3;
          roundedPath(g, 12, 12, 488, 232, 22);
          g.stroke();
        }

        else if (type === 'vending') {
          g.fillStyle = '#e7eae5';
          g.fillRect(0, 0, 512, 256);

          g.fillStyle = '#79a996';
          g.fillRect(0, 0, 512, 62);

          text(g, 'WOLLU DRINK', 256, 31, 32, '#fffaf1', 'center');

          for (let i = 0; i < 6; i++) {
            fillRound(
              g, 26 + (i % 3) * 158,
              80 + Math.floor(i / 3) * 80,
              144, 64, 8,
              '#f9faf7'
            );

            text(
              g, ['01', '02', '03', '04', '05', '06'][i],
              43 + (i % 3) * 158,
              102 + Math.floor(i / 3) * 80,
              17, '#537c69'
            );
          }
        }

        else if (type === 'meeting') {
          g.fillStyle = '#f0f4f8';
          g.fillRect(0, 0, 512, 256);

          text(g, 'WEEKLY MEETING', 25, 34, 28, '#344d67');
          text(g, 'WOLLU COMPANY', 25, 64, 15, '#8799a8');

          for (let i = 0; i < 5; i++) {
            const bh = [42, 83, 68, 110, 138][i];

            fillRound(
              g, 220 + i * 51, 229 - bh,
              32, bh, 5,
              ['#a4c6bc', '#90b8b2', '#80a7ba', '#7597b8', '#547c9d'][i]
            );
          }

          for (let i = 0; i < 4; i++) {
            fillRound(g, 27, 103 + i * 29, 160 - i * 18, 8, 4, '#b8c9d7');
          }
        }

        else if (type === 'rug') {
          g.fillStyle = '#b97870';
          g.fillRect(0, 0, 512, 256);

          fillRound(g, 12, 12, 488, 232, 18, '#edc994');
          fillRound(g, 24, 24, 464, 208, 12, '#c98d7b');
          fillRound(g, 36, 36, 440, 184, 10, '#edc994');

          g.fillStyle = '#ba776d';

          for (let i = 0; i < 3; i++) {
            const cx = 112 + i * 144;

            g.beginPath();
            g.moveTo(cx, 65);
            g.lineTo(cx + 48, 128);
            g.lineTo(cx, 191);
            g.lineTo(cx - 48, 128);
            g.closePath();
            g.fill();

            g.fillStyle = '#f3dfb9';
            g.beginPath();
            g.moveTo(cx, 88);
            g.lineTo(cx + 29, 128);
            g.lineTo(cx, 168);
            g.lineTo(cx - 29, 128);
            g.closePath();
            g.fill();

            g.fillStyle = '#ba776d';
          }

          for (let i = 0; i < 1500; i++) {
            g.fillStyle = i % 2
              ? 'rgba(0,0,0,.04)'
              : 'rgba(255,255,255,.09)';

            g.fillRect(r() * 512, r() * 256, 2, 1);
          }
        }

        else if (type === 'pingpong') {
          g.fillStyle = '#497f69';
          g.fillRect(0, 0, 512, 256);

          g.strokeStyle = '#edf4e7';
          g.lineWidth = 5;
          g.strokeRect(10, 10, 492, 236);

          g.lineWidth = 3;
          g.beginPath();
          g.moveTo(256, 10);
          g.lineTo(256, 246);
          g.moveTo(10, 128);
          g.lineTo(502, 128);
          g.stroke();
        }

        else if (type === 'net') {
          g.clearRect(0, 0, 512, 256);

          g.strokeStyle = 'rgba(225,235,234,.85)';
          g.lineWidth = 2;

          for (let x = 0; x <= 512; x += 12) {
            g.beginPath();
            g.moveTo(x, 0);
            g.lineTo(x, 256);
            g.stroke();
          }

          for (let y = 0; y <= 256; y += 14) {
            g.beginPath();
            g.moveTo(0, y);
            g.lineTo(512, y);
            g.stroke();
          }
        }

        else if (type === 'fridge') {
          g.fillStyle = '#243f4b';
          g.fillRect(0, 0, 512, 256);

          text(g, '3°C', 140, 100, 90, '#baf2ed', 'center');
          text(g, '-18°C', 370, 100, 70, '#baf2ed', 'center');

          text(g, 'COOL', 140, 198, 25, '#d5eff3', 'center');
          text(g, 'FREEZE', 370, 198, 25, '#d5eff3', 'center');
        }

        else {
          text(
            g, type.toUpperCase(),
            256, 128, 34, '#eaf0f5', 'center'
          );
        }
      }
    );
  }

  // ==========================================================
  // C. 저폴리 라운드 박스
  //
  // 외부 RoundedBoxGeometry 미사용.
  // 박스 면을 분할한 뒤 모서리를 구면 방향으로 투영.
  // ==========================================================

  function roundGeo(w, h, d, radius = .06) {
    const r = clamp(
      radius,
      0,
      Math.min(w, h, d) * .49
    );

    if (r <= .0001) {
      return new THREE.BoxGeometry(w, h, d);
    }

    const geo = new THREE.BoxGeometry(1, 1, 1, 3, 3, 3);

    const pos = geo.attributes.position;
    const nor = geo.attributes.normal;

    const hx = w / 2;
    const hy = h / 2;
    const hz = d / 2;

    const cx = hx - r;
    const cy = hy - r;
    const cz = hz - r;

    function remap(v, half, inner) {
      if (Math.abs(v) > .49) {
        return Math.sign(v) * half;
      }

      return Math.sign(v) * inner;
    }

    for (let i = 0; i < pos.count; i++) {
      const x = remap(pos.getX(i), hx, cx);
      const y = remap(pos.getY(i), hy, cy);
      const z = remap(pos.getZ(i), hz, cz);

      const bx = clamp(x, -cx, cx);
      const by = clamp(y, -cy, cy);
      const bz = clamp(z, -cz, cz);

      let nx = x - bx;
      let ny = y - by;
      let nz = z - bz;

      const len = Math.hypot(nx, ny, nz) || 1;

      nx /= len;
      ny /= len;
      nz /= len;

      pos.setXYZ(
        i,
        bx + nx * r,
        by + ny * r,
        bz + nz * r
      );

      nor.setXYZ(i, nx, ny, nz);
    }

    pos.needsUpdate = true;
    nor.needsUpdate = true;

    geo.computeBoundingBox();
    geo.computeBoundingSphere();

    return geo;
  }

  // ==========================================================
  // D. 정적 메시 병합
  //
  // 같은 재질 / 그림자 설정의 직속 정적 메시만 병합.
  // 애니메이션 메시, 투명체, 자식이 있는 메시 제외.
  // 원본 그룹의 위치와 회전은 유지.
  // ==========================================================

  function mergeGeometries(meshes) {
    const copies = [];

    let count = 0;

    for (const m of meshes) {
      m.updateMatrix();

      const geo = m.geometry.index
        ? m.geometry.toNonIndexed()
        : m.geometry.clone();

      geo.applyMatrix4(m.matrix);

      copies.push(geo);
      count += geo.attributes.position.count;
    }

    const positions = new Float32Array(count * 3);
    const normals = new Float32Array(count * 3);
    const uvs = new Float32Array(count * 2);

    let offset = 0;

    for (const geo of copies) {
      const p = geo.attributes.position;
      const n = geo.attributes.normal;
      const u = geo.attributes.uv;

      for (let i = 0; i < p.count; i++) {
        const a = (offset + i) * 3;
        const b = (offset + i) * 2;

        positions[a] = p.getX(i);
        positions[a + 1] = p.getY(i);
        positions[a + 2] = p.getZ(i);

        if (n) {
          normals[a] = n.getX(i);
          normals[a + 1] = n.getY(i);
          normals[a + 2] = n.getZ(i);
        }

        if (u) {
          uvs[b] = u.getX(i);
          uvs[b + 1] = u.getY(i);
        }
      }

      offset += p.count;
      geo.dispose();
    }

    const out = new THREE.BufferGeometry();

    out.setAttribute(
      'position',
      new THREE.BufferAttribute(positions, 3)
    );

    out.setAttribute(
      'normal',
      new THREE.BufferAttribute(normals, 3)
    );

    out.setAttribute(
      'uv',
      new THREE.BufferAttribute(uvs, 2)
    );

    out.computeBoundingBox();
    out.computeBoundingSphere();

    return out;
  }

  function batch(group) {
    const buckets = new Map();

    for (const m of group.children.slice()) {
      if (!m.isMesh) continue;
      if (!m.geometry || !m.material) continue;
      if (Array.isArray(m.material)) continue;
      if (m.material.transparent) continue;
      if (m.children.length) continue;
      if (m.isSkinnedMesh || m.isInstancedMesh) continue;
      if (m.morphTargetInfluences) continue;
      if (!m.visible || m.name) continue;

      // fish:0 역시 애니메이션 객체이므로 값이 아닌 키 검사.
      if (Object.keys(m.userData || {}).length) continue;

      if (!m.geometry.attributes.position) continue;
      if (!m.geometry.attributes.normal) continue;

      const key =
        m.material.uuid + ':' +
        Number(m.castShadow) + ':' +
        Number(m.receiveShadow) + ':' +
        m.renderOrder;

      if (!buckets.has(key)) {
        buckets.set(key, []);
      }

      buckets.get(key).push(m);
    }

    for (const list of buckets.values()) {
      if (list.length < 2) continue;

      const first = list[0];
      const geo = mergeGeometries(list);
      const merged = new THREE.Mesh(geo, first.material);

      merged.castShadow = first.castShadow;
      merged.receiveShadow = first.receiveShadow;
      merged.renderOrder = first.renderOrder;

      for (const old of list) {
        group.remove(old);
        // 원본 geometry가 다른 객체에서 재사용될 가능성이 있어
        // 이 단계에서 원본 geometry를 강제로 dispose하지 않음.
      }

      group.add(merged);
    }

    return group;
  }

  // ==========================================================
  // E. 공용 모델링 키트
  //
  // makeFurn / makeFurn2 / init3D에서 동일하게 사용.
  // 재질은 모델 단위로 캐싱하여 다른 가구와의 간섭 방지.
  // ==========================================================

  function kit(put) {
    const materials = new Map();

    function mat(c, o = {}) {
      if (c && c.isMaterial) return c;

      const parts = Object.keys(o).sort().map(k => {
        const v = o[k];

        if (v && v.isTexture) return k + '=' + v.uuid;
        if (v && v.isColor) return k + '=' + v.getHexString();

        return k + '=' + String(v);
      });

      const key = String(c) + ':' + parts.join('|');

      if (!materials.has(key)) {
        materials.set(key, M(c, o));
      }

      return materials.get(key);
    }

    function addMesh(
      geo, c,
      x = 0, y = 0, z = 0,
      o = {},
      cast = true,
      receive = true
    ) {
      const m = new THREE.Mesh(geo, mat(c, o));

      m.position.set(x, y, z);
      m.castShadow = cast;
      m.receiveShadow = receive;

      put(m);

      return m;
    }

    // 일반 박스
    function B(
      w, h, d, c,
      x = 0, y = 0, z = 0,
      o = {},
      cast = Math.max(w, h, d) >= .5
    ) {
      return addMesh(
        new THREE.BoxGeometry(w, h, d),
        c, x, y, z, o, cast
      );
    }

    // 라운드 박스
    function R(
      w, h, d, c,
      x = 0, y = 0, z = 0,
      r = .06,
      o = {},
      cast = Math.max(w, h, d) >= .5
    ) {
      return addMesh(
        roundGeo(w, h, d, r),
        c, x, y, z, o, cast
      );
    }

    // 원기둥
    function C(
      rt, rb, h, c,
      x = 0, y = 0, z = 0,
      seg = 12,
      o = {},
      cast = Math.max(rt * 2, rb * 2, h) >= .5
    ) {
      return addMesh(
        new THREE.CylinderGeometry(rt, rb, h, seg),
        c, x, y, z, o, cast
      );
    }

    // 타원체. sx/sy/sz는 각 방향 반지름.
    function E(
      sx, sy, sz, c,
      x = 0, y = 0, z = 0,
      o = {},
      seg = 12,
      cast = Math.max(sx, sy, sz) >= .3
    ) {
      const m = addMesh(
        new THREE.SphereGeometry(
          1,
          seg,
          Math.max(6, Math.round(seg * .625))
        ),
        c, x, y, z, o, cast
      );

      m.scale.set(sx, sy, sz);

      return m;
    }

    // 토러스 링. 기본 XY 방향.
    function T(
      radius, tube, c,
      x = 0, y = 0, z = 0,
      seg = 20,
      o = {}
    ) {
      return addMesh(
        new THREE.TorusGeometry(radius, tube, 6, seg),
        c, x, y, z, o, radius >= .45
      );
    }

    // 원뿔
    function K(
      radius, h, c,
      x = 0, y = 0, z = 0,
      seg = 12,
      o = {}
    ) {
      return addMesh(
        new THREE.ConeGeometry(radius, h, seg),
        c, x, y, z, o, h >= .5
      );
    }

    // 임의 방향 막대
    function rod(
      a, b,
      radius, color,
      seg = 8,
      o = {}
    ) {
      const va = new THREE.Vector3(...a);
      const vb = new THREE.Vector3(...b);

      const delta = vb.clone().sub(va);
      const len = delta.length();

      if (len < .00001) return null;

      const center = va.clone().add(vb).multiplyScalar(.5);

      const m = C(
        radius, radius,
        len, color,
        center.x, center.y, center.z,
        seg, o, false
      );

      m.quaternion.setFromUnitVectors(
        new THREE.Vector3(0, 1, 0),
        delta.normalize()
      );

      return m;
    }

    // 원목 라운드 박스
    function W(
      w, h, d, c,
      x = 0, y = 0, z = 0,
      radius = .04
    ) {
      return R(
        w, h, d, c,
        x, y, z, radius,
        {
          map: pattern(
            'wood',
            Math.max(1, Math.round(w)),
            Math.max(1, Math.round(Math.max(h, d)))
          )
        }
      );
    }

    // 패브릭 라운드 박스
    function F(
      w, h, d, c,
      x = 0, y = 0, z = 0,
      radius = .09
    ) {
      return R(
        w, h, d, c,
        x, y, z, radius,
        { map: pattern('fabric', 2, 2) }
      );
    }

    // 화면 / 간판 / 그림
    function panel(
      w, h,
      type,
      x = 0, y = 0, z = 0,
      doubleSide = false,
      lit = true
    ) {
      const options = {
        map: graphic(type),
        side: doubleSide
          ? THREE.DoubleSide
          : THREE.FrontSide
      };

      const material = lit
        ? new THREE.MeshBasicMaterial(options)
        : new THREE.MeshLambertMaterial(options);

      const m = new THREE.Mesh(
        new THREE.PlaneGeometry(w, h),
        material
      );

      m.position.set(x, y, z);
      m.castShadow = false;
      m.receiveShadow = false;

      put(m);

      return m;
    }

    // 손잡이
    function handle(
      x, y, z,
      w = .2,
      color = P.metal,
      vertical = false
    ) {
      if (vertical) {
        R(.045, w, .045, color, x, y, z + .035, .017, {}, false);

        for (const yy of [-w * .38, w * .38]) {
          B(.045, .045, .065, color, x, y + yy, z, {}, false);
        }
      } else {
        R(w, .045, .045, color, x, y, z + .035, .017, {}, false);

        for (const xx of [-w * .38, w * .38]) {
          B(.045, .045, .065, color, x + xx, y, z, {}, false);
        }
      }
    }

    // 머그컵
    function mug(
      x, y, z,
      color = P.ivory,
      scale = 1
    ) {
      C(
        .085 * scale,
        .068 * scale,
        .14 * scale,
        color,
        x, y + .07 * scale, z,
        12, {}, false
      );

      C(
        .067 * scale,
        .067 * scale,
        .008 * scale,
        '#77513b',
        x, y + .142 * scale, z,
        12, {}, false
      );

      const ring = T(
        .043 * scale,
        .012 * scale,
        color,
        x + .087 * scale,
        y + .08 * scale,
        z,
        12
      );

      ring.castShadow = false;

      return ring;
    }

    // 작은 책
    function book(
      x, y, z,
      color = P.sage,
      w = .3,
      h = .055,
      d = .4,
      rotation = 0
    ) {
      const group = new THREE.Group();
      const k = kit(o => group.add(o));

      k.R(w, h, d, color, 0, 0, 0, .012, {}, false);

      k.B(
        w * .91, h * .62, d * .94,
        '#efe9da',
        .008, 0, .005,
        {}, false
      );

      k.B(
        w, .012, d,
        color,
        0, h * .42, 0,
        {}, false
      );

      k.B(
        .025, h, d,
        color,
        -w * .46, 0, 0,
        {}, false
      );

      batch(group);

      group.position.set(x, y, z);
      group.rotation.y = rotation;

      put(group);

      return group;
    }

    return {
      mat,
      addMesh,
      B, R, C, E, T, K,
      rod, W, F,
      panel,
      handle,
      mug,
      book
    };
  }

  // ==========================================================
  // F. 공용 식물 모델
  //
  // 원점 기준으로 생성하고 바깥에서 위치와 크기를 지정.
  // ==========================================================

  function plantModel(scale = 1, potColor = '#d0b79f') {
    const g = new THREE.Group();
    const k = kit(o => g.add(o));

    const { B, R, C, E, T, rod } = k;

    C(.45, .33, .74, potColor, 0, .37, 0, 16);
    C(.5, .46, .1, potColor, 0, .73, 0, 16);

    C(
      .39, .39, .025,
      P.soil, 0, .785, 0,
      16, {}, false
    );

    C(.037, .055, 1.08, P.walnut, 0, 1.2, 0, 8);

    for (let i = 0; i < 9; i++) {
      const a = i * 2.39996;
      const h = 1.02 + (i % 4) * .22;
      const dist = .25 + (i % 3) * .12;

      const x = Math.cos(a) * dist;
      const z = Math.sin(a) * dist;

      rod(
        [0, h - .15, 0],
        [x, h + .09, z],
        .018,
        P.walnut
      );

      const leaf = E(
        .25, .115, .45,
        ['#56885b', '#75a66f', '#3e7755'][i % 3],
        x, h + .18, z,
        {}, 12, false
      );

      leaf.rotation.y = -a + PI / 2;
      leaf.rotation.x = .25 + (i % 3) * .12;
      leaf.rotation.z = Math.sin(a) * .22;
    }

    E(.41, .38, .39, '#629768', 0, 1.77, 0, {}, 14);
    E(.29, .31, .31, '#83b17b', .12, 2.02, -.04, {}, 12);

    g.scale.setScalar(scale);

    return batch(g);
  }

  // ==========================================================
  // G. 공용 미니어처 조명
  // ==========================================================

  function lampModel(scale = 1) {
    const g = new THREE.Group();
    const k = kit(o => g.add(o));

    k.C(.33, .37, .08, P.graphite, 0, .04, 0, 16);
    k.C(.045, .045, 2.13, P.graphite, 0, 1.08, 0, 10);
    k.C(.09, .09, .09, P.gold, 0, 2.08, 0, 12);

    k.C(
      .29, .49, .48,
      '#f1ddac',
      0, 2.31, 0,
      20,
      {
        emissive: new THREE.Color('#aa8342'),
        emissiveIntensity: .27
      }
    );

    const trim = k.T(.47, .017, P.gold, 0, 2.08, 0, 24);
    trim.rotation.x = PI / 2;

    k.E(
      .19, .09, .19,
      '#fff3c8',
      0, 2.085, 0,
      {
        emissive: new THREE.Color('#ffd98c'),
        emissiveIntensity: .55
      },
      12, false
    );

    g.scale.setScalar(scale);

    return batch(g);
  }

  function triangles(object) {
    let n = 0;

    object.traverse(o => {
      if (!o.isMesh || !o.geometry) return;

      const geo = o.geometry;

      const count = geo.index
        ? geo.index.count
        : geo.attributes.position.count;

      n += count / 3 * (o.isInstancedMesh ? o.count : 1);
    });

    return Math.round(n);
  }

  return {
    P,
    PI,
    TAU,
    clamp,
    rng,
    hash,
    canvas,
    graphic,
    pattern,
    surface,
    floorStyle,
    floor,
    glass,
    glow,
    lightPool,
    roundGeo,
    mergeGeometries,
    batch,
    kit,
    plantModel,
    lampModel,
    triangles
  };
})();


// ============================================================
// PART M1-B — makeFurn 24종
// 기존 makeFurn(t) 전체 교체
// ============================================================

function makeFurn(t) {
  const g = new THREE.Group();

  const add = o => {
    g.add(o);
    return o;
  };

  const A = MAPART;
  const P = A.P;
  const PI = Math.PI;
  const TAU = PI * 2;

  const {
    B, R, C, E, T, K,
    rod, W, F,
    panel, handle, mug, book
  } = A.kit(add);

  const em = (c, intensity = .45) => ({
    emissive: new THREE.Color(c),
    emissiveIntensity: intensity
  });

  const fabric = {
    map: A.pattern('fabric', 2, 2)
  };

  // ==========================================================
  // 01. rug — 러그
  // ==========================================================

  if (t === 'rug') {
    R(
      4, .045, 2.6,
      '#b97870',
      0, .025, 0,
      .018, {}, false
    );

    const top = panel(
      3.96, 2.56,
      'rug',
      0, .049, 0,
      false, false
    );

    top.rotation.x = -PI / 2;
    top.receiveShadow = true;

    // 양쪽 끝 술 장식
    for (const side of [-1, 1]) {
      for (let i = 0; i < 20; i++) {
        R(
          .036, .019, .095,
          '#e9cfaa',
          -1.82 + i * .192,
          .018,
          side * 1.33,
          .008, {}, false
        );
      }
    }
  }

  // ==========================================================
  // 02. plant — 관엽식물
  // ==========================================================

  if (t === 'plant') {
    add(A.plantModel(1, '#cf987d'));
  }

  // ==========================================================
  // 03. lamp — 플로어 스탠드
  // ==========================================================

  if (t === 'lamp') {
    add(A.lampModel(1));
  }

  // ==========================================================
  // 04. beanbag — 빈백 소파
  // ==========================================================

  if (t === 'beanbag') {
    E(
      .75, .43, .73,
      '#dc975f',
      0, .43, 0,
      fabric, 16
    );

    E(
      .56, .53, .46,
      '#e8a56d',
      0, .67, -.27,
      fabric, 16
    );

    E(
      .49, .12, .47,
      '#efb580',
      0, .59, .15,
      fabric, 14
    );

    const seam = T(
      .65, .012,
      '#c78957',
      0, .28, 0,
      24
    );

    seam.rotation.x = PI / 2;
    seam.scale.y = .91;

    R(
      .15, .06, .025,
      '#f5ddbd',
      .68, .41, .12,
      .009, {}, false
    );
  }

  // ==========================================================
  // 05. board — 이동식 화이트보드
  // ==========================================================

  if (t === 'board') {
    R(
      2.48, 1.48, .115,
      P.metal,
      0, 1.5, 0,
      .045
    );

    R(
      2.34, 1.34, .035,
      '#f7faf7',
      0, 1.5, .061,
      .018
    );

    panel(
      2.29, 1.29,
      'whiteboard',
      0, 1.5, .081,
      false, false
    );

    R(
      2.5, .075, .2,
      P.metal,
      0, .76, .05,
      .018
    );

    for (const x of [-1.08, 1.08]) {
      C(.037, .037, 1.62, P.metal, x, .81, -.015, 10);

      R(
        .09, .09, .59,
        P.graphite,
        x, .095, 0,
        .025
      );

      for (const z of [-.22, .22]) {
        const wheel = C(
          .055, .055, .045,
          P.graphite,
          x, .055, z,
          10, {}, false
        );

        wheel.rotation.z = PI / 2;
      }
    }

    // 마커와 지우개
    for (let i = 0; i < 3; i++) {
      const marker = C(
        .018, .018, .19,
        ['#556d9a', '#c66775', '#424955'][i],
        -.76 + i * .25,
        .816, .11,
        8, {}, false
      );

      marker.rotation.z = PI / 2;
    }

    R(
      .19, .045, .08,
      '#839aa8',
      .75, .822, .10,
      .013, {}, false
    );
  }

  // ==========================================================
  // 06. sofa — 패브릭 소파
  // ==========================================================

  if (t === 'sofa') {
    for (const x of [-1.08, 1.08]) {
      for (const z of [-.33, .33]) {
        C(.065, .055, .19, P.walnut, x, .095, z, 8);
      }
    }

    F(
      2.6, .29, 1,
      '#657ca5',
      0, .3, 0,
      .09
    );

    F(
      2.58, .71, .27,
      '#536d98',
      0, .79, -.4,
      .11
    );

    for (const x of [-.74, 0, .74]) {
      F(
        .72, .20, .75,
        '#879cc1',
        x, .49, .06,
        .09
      );

      F(
        .73, .57, .20,
        '#7791b9',
        x, .87, -.24,
        .095
      );
    }

    for (const x of [-1.28, 1.28]) {
      F(
        .27, .53, 1.02,
        '#657fa8',
        x, .61, 0,
        .11
      );
    }

    const p1 = F(
      .40, .42, .16,
      '#e8c777',
      -.83, .81, -.09,
      .075
    );

    p1.rotation.z = -.18;
    p1.rotation.x = -.12;

    const p2 = F(
      .37, .40, .15,
      '#b8d5c7',
      .84, .83, -.08,
      .07
    );

    p2.rotation.z = .2;
    p2.rotation.x = -.15;

    for (const x of [-.74, 0, .74]) {
      B(
        .58, .015, .018,
        '#6e87b0',
        x, .485, .437,
        {}, false
      );
    }
  }

  // ==========================================================
  // 07. coffee — 커피 머신 수납장
  // ==========================================================

  if (t === 'coffee') {
    W(
      1.6, .82, .7,
      P.oak,
      0, .45, 0,
      .055
    );

    R(
      1.63, .09, .74,
      '#f0e8d7',
      0, .89, 0,
      .035
    );

    for (const x of [-.36, .36]) {
      W(
        .69, .62, .065,
        P.oakLight,
        x, .44, .37,
        .025
      );

      handle(x, .64, .405, .23, P.walnut);
    }

    for (const x of [-.62, .62]) {
      for (const z of [-.23, .23]) {
        B(.12, .075, .12, P.walnutDark, x, .037, z);
      }
    }

    R(
      .72, .74, .52,
      '#3d4852',
      -.12, 1.30, -.045,
      .075
    );

    R(
      .66, .59, .045,
      '#a8b5bf',
      -.12, 1.35, .225,
      .025
    );

    R(
      .52, .37, .025,
      P.graphite,
      -.12, 1.15, .253,
      .045
    );

    R(
      .46, .09, .34,
      '#a1adb5',
      -.12, .985, .18,
      .025
    );

    panel(
      .49, .19,
      'coffee',
      -.12, 1.53, .253
    );

    for (let i = 0; i < 3; i++) {
      C(
        .035, .035, .035,
        i === 0 ? '#a0d8bf' : '#d1d8df',
        -.27 + i * .15,
        1.39, .265,
        10, {}, false
      ).rotation.x = PI / 2;
    }

    C(
      .035, .035, .11,
      P.metal,
      -.12, 1.32, .30,
      10, {}, false
    );

    mug(-.12, 1.035, .27, '#fff8eb', 1);

    // 원두 용기
    C(
      .14, .13, .18,
      '#7c5940',
      -.12, 1.75, -.06,
      14, {}, false
    );

    C(
      .15, .15, .035,
      '#454b52',
      -.12, 1.855, -.06,
      14, {}, false
    );

    // 추가 컵
    mug(.52, .94, .14, '#a3bfae', .9);
    mug(.52, .94, -.14, '#ead2aa', .9);
  }

  // ==========================================================
  // 08. neon — 칼퇴 네온 사인
  // ==========================================================

  if (t === 'neon') {
    R(
      .6, .075, .42,
      P.graphite,
      0, .038, 0,
      .025
    );

    C(.045, .055, 1.81, P.graphite, 0, .91, 0, 10);

    R(
      2.47, .96, .095,
      '#353141',
      0, 2.2, 0,
      .06
    );

    panel(
      2.36, .85,
      'neon',
      0, 2.2, .051
    );

    const back = panel(
      2.36, .85,
      'neon',
      0, 2.2, -.051
    );

    back.rotation.y = PI;

    for (const x of [-1.16, 1.16]) {
      R(
        .025, .75, .028,
        '#ec8fba',
        x, 2.2, .056,
        .01,
        em('#d42f7d', .6),
        false
      );
    }
  }

  // ==========================================================
  // 09. vending — 음료 자판기
  // ==========================================================

  if (t === 'vending') {
    R(
      1.2, 2.2, .8,
      '#77a691',
      0, 1.1, 0,
      .09
    );

    R(
      1.1, 2.08, .08,
      '#f0f2e9',
      0, 1.1, .39,
      .055
    );

    R(
      .81, 1.28, .055,
      P.graphite,
      -.115, 1.43, .439,
      .035
    );

    B(
      .74, 1.19, .025,
      '#526775',
      -.115, 1.43, .47
    );

    const drinkColors = [
      '#d98a82',
      '#e8c66e',
      '#8ebda4',
      '#84afd0',
      '#dcb2cf',
      '#efe5d5'
    ];

    for (let row = 0; row < 3; row++) {
      const y = 1.02 + row * .38;

      B(
        .74, .035, .12,
        '#c9d4db',
        -.115, y - .12, .482,
        {}, false
      );

      for (let col = 0; col < 3; col++) {
        const x = -.365 + col * .25;

        const color =
          drinkColors[(row * 3 + col) % drinkColors.length];

        C(
          .068, .066, .225,
          color,
          x, y, .5,
          10, {}, false
        );

        C(
          .062, .062, .025,
          '#cbd4d9',
          x, y + .119, .5,
          10, {}, false
        );

        C(
          .069, .069, .095,
          '#f6f1e4',
          x, y, .5,
          10, {}, false
        );

        R(
          .045, .024, .015,
          '#c9e3d5',
          x, y - .15, .55,
          .007,
          em('#729b86', .2),
          false
        );
      }
    }

    // 유리
    B(
      .77, 1.24, .018,
      A.glass('#d8f1fa', .16),
      -.115, 1.43, .579,
      {}, false
    );

    B(
      .035, 1.08, .008,
      '#f2fbff',
      -.41, 1.43, .592,
      {
        transparent: true,
        opacity: .38,
        depthWrite: false
      },
      false
    );

    R(
      .21, .31, .06,
      P.graphite,
      .443, 1.64, .452,
      .025
    );

    R(
      .15, .105, .018,
      '#bce3d4',
      .443, 1.72, .49,
      .012,
      em('#6ab998', .4),
      false
    );

    for (let i = 0; i < 6; i++) {
      R(
        .045, .035, .02,
        '#dbe3e5',
        .408 + (i % 2) * .07,
        1.60 - Math.floor(i / 2) * .052,
        .49,
        .008, {}, false
      );
    }

    // 배출구
    R(
      .74, .27, .07,
      P.graphite,
      -.10, .36, .45,
      .035
    );

    R(
      .64, .15, .075,
      '#1e2930',
      -.10, .36, .476,
      .025
    );

    R(
      .96, .13, .025,
      '#d9e5d9',
      0, 2.085, .45,
      .02
    );

    panel(
      .82, .105,
      'vending',
      0, 2.085, .468,
      false, false
    );
  }

  // ==========================================================
  // 10. tree — 크리스마스 트리
  // ==========================================================

  if (t === 'tree') {
    C(.46, .46, .09, P.walnut, 0, .045, 0, 16);
    C(.13, .17, .64, P.walnutDark, 0, .32, 0, 10);

    const layers = [
      [1.07, 1.02, .91, '#37684b'],
      [.87, .96, 1.55, '#477f55'],
      [.66, .88, 2.04, '#579366'],
      [.39, .65, 2.46, '#68a373']
    ];

    for (const [radius, h, y, color] of layers) {
      K(radius, h, color, 0, y, 0, 14);
    }

    const ornaments = [
      '#e3b85e',
      '#c96b75',
      '#bcd8e0',
      '#e9e5cf'
    ];

    for (let i = 0; i < 17; i++) {
      const a = i * 2.39996;
      const y = .67 + (i % 8) * .23;
      const radius = Math.max(.18, .99 - (y - .65) * .42);

      E(
        .069, .069, .069,
        ornaments[i % ornaments.length],
        Math.cos(a) * radius,
        y,
        Math.sin(a) * radius,
        {}, 10, false
      );
    }

    // 나선형 장식 끈
    const pts = [];

    for (let i = 0; i <= 48; i++) {
      const u = i / 48;
      const a = u * TAU * 3.15;
      const y = .62 + u * 1.74;
      const radius = 1 - u * .73;

      pts.push(
        new THREE.Vector3(
          Math.cos(a) * radius,
          y,
          Math.sin(a) * radius
        )
      );
    }

    const curve = new THREE.CatmullRomCurve3(pts);

    const ribbon = new THREE.Mesh(
      new THREE.TubeGeometry(curve, 48, .018, 5, false),
      M(P.gold)
    );

    ribbon.castShadow = false;
    ribbon.receiveShadow = false;

    add(ribbon);

    // 별 장식
    const shape = new THREE.Shape();

    for (let i = 0; i < 10; i++) {
      const a = PI / 2 + i * PI / 5;
      const r = i % 2 ? .085 : .19;

      const x = Math.cos(a) * r;
      const y = Math.sin(a) * r;

      if (i === 0) shape.moveTo(x, y);
      else shape.lineTo(x, y);
    }

    shape.closePath();

    const star = new THREE.Mesh(
      new THREE.ExtrudeGeometry(shape, {
        depth: .045,
        bevelEnabled: false,
        steps: 1
      }),
      M('#f6d47a', em('#b08c37', .4))
    );

    star.position.set(0, 2.86, -.022);
    star.castShadow = false;

    add(star);
  }

  // ==========================================================
  // 11. pingpong — 탁구대
  // ==========================================================

  if (t === 'pingpong') {
    R(
      2.8, .10, 1.5,
      '#385d53',
      0, .8, 0,
      .025
    );

    const court = panel(
      2.76, 1.46,
      'pingpong',
      0, .853, 0,
      false, false
    );

    court.rotation.x = -PI / 2;
    court.receiveShadow = true;

    for (const x of [-1.2, 1.2]) {
      for (const z of [-.6, .6]) {
        R(
          .085, .75, .085,
          P.graphite,
          x, .375, z,
          .015
        );

        R(
          .13, .045, .13,
          P.black,
          x, .023, z,
          .015, {}, false
        );
      }

      B(
        .08, .08, 1.2,
        P.graphite,
        x, .35, 0
      );
    }

    B(2.4, .07, .08, P.graphite, 0, .56, 0);

    // 네트
    for (const z of [-.77, .77]) {
      C(.022, .022, .23, P.metal, 0, .965, z, 8, {}, false);
    }

    const net = new THREE.Mesh(
      new THREE.PlaneGeometry(1.52, .19),
      new THREE.MeshLambertMaterial({
        map: A.graphic('net'),
        transparent: true,
        opacity: .9,
        depthWrite: false,
        side: THREE.DoubleSide
      })
    );

    net.position.set(0, .959, 0);
    net.rotation.y = PI / 2;
    net.castShadow = false;

    add(net);

    B(
      .024, .025, 1.56,
      P.ivory,
      0, 1.059, 0,
      {}, false
    );

    // 라켓 2개
    for (const s of [-1, 1]) {
      const paddle = new THREE.Group();
      const k = A.kit(o => paddle.add(o));

      k.C(
        .105, .105, .025,
        s < 0 ? '#c86c68' : P.graphite,
        0, 0, 0,
        14, {}, false
      );

      k.R(
        .045, .035, .13,
        P.oak,
        0, 0, .15,
        .01, {}, false
      );

      paddle.position.set(s * .94, .875, s * .29);
      paddle.rotation.y = s * .65;

      add(A.batch(paddle));
    }

    E(
      .029, .029, .029,
      '#fff5d9',
      .36, .881, .12,
      {}, 10, false
    );
  }

  // ==========================================================
  // 12. arcade — 오락실 게임기
  // ==========================================================

  if (t === 'arcade') {
    R(
      1, 1.85, .9,
      '#71639f',
      0, .925, 0,
      .075
    );

    R(
      1.02, .17, .91,
      '#3d3659',
      0, .1, 0,
      .035
    );

    R(
      .86, .70, .085,
      P.graphite,
      0, 1.42, .453,
      .065
    );

    panel(
      .75, .57,
      'arcade',
      0, 1.43, .499
    );

    R(
      .85, .21, .085,
      '#e2b978',
      0, 1.815, .45,
      .035
    );

    const marquee = B(
      .68, .045, .02,
      '#fff0ba',
      0, 1.815, .501,
      em('#b68e3e', .55),
      false
    );

    marquee.castShadow = false;

    // 조작 패널
    R(
      .95, .135, .42,
      '#4d476c',
      0, 1.055, .51,
      .04
    );

    C(
      .059, .065, .018,
      P.black,
      -.25, 1.13, .54,
      12, {}, false
    );

    C(
      .018, .018, .12,
      P.graphite,
      -.25, 1.19, .54,
      8, {}, false
    );

    E(
      .056, .056, .056,
      '#d77e88',
      -.25, 1.26, .54,
      {}, 12, false
    );

    for (let i = 0; i < 4; i++) {
      C(
        .043, .046, .025,
        ['#e5b965', '#84bba6', '#d991a7', '#85a8d7'][i],
        .07 + (i % 2) * .15,
        1.14,
        .48 + Math.floor(i / 2) * .13,
        10, {}, false
      );
    }

    // 동전 투입부
    R(
      .29, .31, .045,
      '#33323e',
      0, .62, .46,
      .027
    );

    B(
      .11, .026, .018,
      P.metal,
      -.055, .69, .492,
      {}, false
    );

    R(
      .09, .08, .025,
      '#cf7d88',
      .065, .56, .493,
      .015, {}, false
    );

    // 양옆 LED
    for (const x of [-.47, .47]) {
      B(
        .022, 1.45, .021,
        '#a7dbc6',
        x, 1.04, .462,
        em('#7bc9ab', .4),
        false
      );
    }
  }

  // ==========================================================
  // 13. aquarium — 미니어처 수족관
  // ==========================================================

  if (t === 'aquarium') {
    R(
      2.6, .78, 1,
      '#4c5964',
      0, .39, 0,
      .065
    );

    for (const x of [-.62, .62]) {
      R(
        1.19, .61, .045,
        '#778b95',
        x, .43, .51,
        .035
      );

      handle(x, .58, .54, .24, '#d5dce1');
    }

    R(
      2.62, .09, 1.02,
      '#303e49',
      0, .80, 0,
      .025
    );

    B(
      2.42, .085, .84,
      '#d7bd92',
      0, .89, 0,
      { map: A.pattern('gravel', 3, 2) },
      false
    );

    // 수초
    for (let i = 0; i < 7; i++) {
      const x = i < 4
        ? -.96 + i * .16
        : .64 + (i - 4) * .16;

      const z = -.27 + (i % 3) * .17;

      const leaf = E(
        .065, .22 + (i % 3) * .07, .045,
        ['#659d71', '#86bd8d', '#407a63'][i % 3],
        x, 1.09, z,
        {}, 10, false
      );

      leaf.rotation.z = (i % 2 ? 1 : -1) * .23;
    }

    for (let i = 0; i < 10; i++) {
      E(
        .06 + (i % 3) * .02,
        .045,
        .07,
        ['#e5d9bc', '#aaa89d', '#bca58e'][i % 3],
        -1.02 + i * .22,
        .954,
        -.2 + (i % 3) * .21,
        {}, 8, false
      );
    }

    // 기존 fish 인덱스 / 직속 Mesh 구조 보존
    for (let i = 0; i < 5; i++) {
      const color =
        ['#eea55e', '#e8ca70', '#d993ad'][i % 3];

      const f = E(
        .15, .10, .065,
        color,
        -1 + i * .5,
        1.2 + (i % 2) * .4,
        (i % 3 - 1) * .2,
        {}, 12, false
      );

      f.userData.fish = i;

      // 몸체의 로컬 단위 기준으로 꼬리와 눈 부착.
      const tail = new THREE.Mesh(
        new THREE.ConeGeometry(.65, .95, 4),
        M(color)
      );

      tail.rotation.z = -PI / 2;
      tail.position.set(-1.15, 0, 0);
      tail.scale.z = .45;
      tail.castShadow = false;

      f.add(tail);

      for (const side of [-1, 1]) {
        const eye = new THREE.Mesh(
          new THREE.SphereGeometry(.14, 8, 6),
          M('#2e3943')
        );

        eye.position.set(.56, .2, side * .72);
        eye.castShadow = false;

        f.add(eye);
      }
    }

    // 수면
    B(
      2.4, .022, .82,
      '#b5e0e9',
      0, 2.03, 0,
      {
        map: A.pattern('water', 2, 1),
        transparent: true,
        opacity: .30,
        depthWrite: false
      },
      false
    );

    // 수족관은 전체 투명 박스 대신 얇은 유리판 사용.
    const gm = A.glass('#9bcfe3', .18);

    for (const z of [-.45, .45]) {
      B(
        2.5, 1.25, .024,
        gm,
        0, 1.465, z,
        {}, false
      );
    }

    for (const x of [-1.25, 1.25]) {
      B(
        .024, 1.25, .9,
        gm,
        x, 1.465, 0,
        {}, false
      );
    }

    for (const x of [-1.25, 1.25]) {
      for (const z of [-.45, .45]) {
        B(
          .045, 1.25, .045,
          '#b8c8d1',
          x, 1.465, z,
          {}, false
        );
      }
    }

    R(
      2.6, .10, 1,
      '#3e505d',
      0, 2.12, 0,
      .035
    );

    B(
      2.3, .018, .12,
      '#d6f5f0',
      0, 2.061, .26,
      em('#9ccfd4', .4),
      false
    );
  }

  // ==========================================================
  // 14. piano — 그랜드 피아노
  // ==========================================================

  if (t === 'piano') {
    const pianoBlack = '#30333c';

    R(
      1.58, .32, 1.95,
      pianoBlack,
      0, 1, 0,
      .13
    );

    R(
      1.44, .12, 1.76,
      '#414550',
      0, 1.17, -.04,
      .065
    );

    // 건반
    R(
      1.53, .085, .53,
      '#292d35',
      0, 1.02, .88,
      .025
    );

    for (let i = 0; i < 21; i++) {
      B(
        .064, .055, .43,
        '#f6f3e9',
        -.69 + i * .069,
        1.09, .91,
        {}, false
      );
    }

    for (let i = 0; i < 20; i++) {
      if (i % 7 === 2 || i % 7 === 6) continue;

      B(
        .038, .052, .245,
        '#292c32',
        -.655 + i * .069,
        1.132, .79,
        {}, false
      );
    }

    // 건반 뒤 가림판
    R(
      1.5, .13, .08,
      pianoBlack,
      0, 1.20, .59,
      .025
    );

    // 열린 상판
    const lid = R(
      1.59, .065, 1.8,
      pianoBlack,
      0, 1.49, -.15,
      .025
    );

    lid.rotation.z = -.24;

    rod(
      [.61, 1.19, -.36],
      [.58, 1.61, -.36],
      .018,
      P.gold
    );

    // 내부 황동과 현
    R(
      1.18, .035, 1.16,
      '#bca16c',
      0, 1.242, -.18,
      .02
    );

    for (let i = 0; i < 14; i++) {
      B(
        .009, .009, .97,
        '#ead8a5',
        -.50 + i * .077,
        1.266, -.18,
        {}, false
      );
    }

    for (const [x, z] of [
      [-.64, .76],
      [.64, .76],
      [0, -.80]
    ]) {
      C(.06, .085, .85, pianoBlack, x, .425, z, 10);

      C(
        .067, .067, .035,
        P.gold,
        x, .035, z,
        10, {}, false
      );
    }

    // 악보대
    const stand = R(
      .57, .29, .055,
      pianoBlack,
      0, 1.35, .43,
      .022
    );

    stand.rotation.x = -.17;

    const score = R(
      .43, .23, .022,
      '#fff3d6',
      0, 1.37, .465,
      .01, {}, false
    );

    score.rotation.x = -.17;

    for (let i = 0; i < 6; i++) {
      B(
        .33, .008, .006,
        '#92938d',
        0, 1.29 + i * .027, .484,
        {}, false
      );
    }

    for (const x of [-.10, 0, .10]) {
      R(
        .061, .035, .18,
        P.gold,
        x, .085, .25,
        .013, {}, false
      );
    }
  }

  // ==========================================================
  // 15. fridge — 양문형 냉장고
  // ==========================================================

  if (t === 'fridge') {
    R(
      1.4, 2.3, .9,
      '#b9c6cf',
      0, 1.15, 0,
      .075
    );

    for (const x of [-.345, .345]) {
      R(
        .67, 1.54, .085,
        '#e4e9ed',
        x, 1.49, .46,
        .04
      );
    }

    R(
      1.35, .64, .085,
      '#d6dee4',
      0, .37, .46,
      .045
    );

    for (const x of [-.105, .105]) {
      handle(x, 1.48, .52, .60, '#899ba7', true);
    }

    handle(0, .57, .52, .58, '#899ba7');

    R(
      .34, .25, .025,
      '#344957',
      .34, 1.85, .513,
      .02
    );

    panel(
      .30, .20,
      'fridge',
      .34, 1.85, .529
    );

    // 냉장고 자석
    for (let i = 0; i < 3; i++) {
      R(
        .09, .09, .025,
        ['#dfad73', '#a6cbb5', '#d5a4c1'][i],
        -.48 + i * .13,
        1.97 - (i % 2) * .12,
        .52,
        .023, {}, false
      );
    }

    const note = R(
      .23, .19, .009,
      '#f4e4ad',
      -.35, 1.66, .523,
      .004, {}, false
    );

    note.rotation.z = .09;

    B(
      .15, .012, .012,
      '#bca97d',
      -.35, 1.69, .533,
      {}, false
    );

    for (const x of [-.50, .50]) {
      for (const z of [-.29, .29]) {
        C(
          .06, .06, .06,
          P.graphite,
          x, .03, z,
          8, {}, false
        );
      }
    }
  }

  // ==========================================================
  // 16. tv — TV와 원목 수납장
  // ==========================================================

  if (t === 'tv') {
    W(
      2.2, .5, .6,
      P.oak,
      0, .25, .1,
      .055
    );

    W(
      2.23, .07, .64,
      P.oakLight,
      0, .53, .1,
      .025
    );

    for (const x of [-.68, .68]) {
      W(
        .79, .38, .035,
        P.oakLight,
        x, .27, .418,
        .02
      );

      handle(x, .34, .445, .23, P.walnut);
    }

    R(
      .51, .31, .04,
      '#5c4c3d',
      0, .28, .42,
      .025
    );

    R(
      .37, .055, .07,
      '#3c4148',
      0, .26, .45,
      .012, {}, false
    );

    R(
      .61, .08, .37,
      P.graphite,
      0, .61, 0,
      .025
    );

    R(
      .16, .38, .15,
      P.graphite,
      0, .83, -.03,
      .025
    );

    // TV 화면 크기와 중심 유지
    R(
      2.8, 1.6, .12,
      '#353b45',
      0, 1.7, 0,
      .065
    );

    R(
      2.69, 1.49, .028,
      '#171f28',
      0, 1.70, .065,
      .035
    );

    panel(
      2.63, 1.43,
      'tv',
      0, 1.7, .082
    );

    E(
      .017, .017, .009,
      '#bce7cf',
      1.26, .952, .082,
      em('#8ed9af', .45),
      8, false
    );

    // 리모컨
    R(
      .085, .035, .23,
      '#414752',
      .76, .59, .19,
      .015, {}, false
    );

    for (let i = 0; i < 4; i++) {
      B(
        .043, .009, .021,
        '#bfcbd4',
        .76, .613,
        .12 + i * .044,
        {}, false
      );
    }
  }

  // ==========================================================
  // 17. massage — 안마의자
  // ==========================================================

  if (t === 'massage') {
    R(
      1.18, .24, 1.43,
      '#49434b',
      0, .14, 0,
      .10
    );

    R(
      1.12, .56, 1.35,
      '#a69d96',
      0, .43, -.03,
      .16
    );

    F(
      .88, .23, .95,
      '#71676a',
      0, .62, .10,
      .10
    );

    const backShell = R(
      1.08, 1.35, .39,
      '#b9b1a8',
      0, 1.17, -.54,
      .16
    );

    backShell.rotation.x = -.16;

    const back = F(
      .84, 1.12, .22,
      '#75696a',
      0, 1.23, -.35,
      .11
    );

    back.rotation.x = -.16;

    F(
      .62, .25, .17,
      '#a6988e',
      0, 1.63, -.30,
      .08
    );

    // 등 마사지 패드
    for (const x of [-.19, .19]) {
      for (let i = 0; i < 3; i++) {
        F(
          .29, .24, .10,
          '#8c7b75',
          x, .91 + i * .24,
          -.24 - i * .038,
          .06
        );
      }
    }

    for (const x of [-.57, .57]) {
      R(
        .25, .47, 1.16,
        '#b9afa4',
        x, .75, 0,
        .11
      );

      F(
        .20, .12, .87,
        '#77696b',
        x, .99, .03,
        .055
      );
    }

    R(
      .87, .43, .64,
      '#a99e95',
      0, .25, .88,
      .12
    );

    for (const x of [-.20, .20]) {
      F(
        .32, .29, .53,
        '#645b60',
        x, .39, .89,
        .085
      );
    }

    // 조작기
    R(
      .16, .045, .28,
      P.graphite,
      .57, 1.075, .18,
      .018
    );

    B(
      .115, .012, .09,
      '#b5dbc9',
      .57, 1.104, .115,
      em('#83be9d', .25),
      false
    );

    for (let i = 0; i < 3; i++) {
      B(
        .06, .012, .027,
        '#c9d1d6',
        .57, 1.104,
        .20 + i * .04,
        {}, false
      );
    }
  }

  // ==========================================================
  // 18. karaoke — 노래방 기기
  // ==========================================================

  if (t === 'karaoke') {
    R(
      1.2, 1.4, .7,
      '#414653',
      0, .7, 0,
      .07
    );

    R(
      1.07, .68, .075,
      '#222c38',
      0, 1.03, .355,
      .045
    );

    panel(
      .97, .58,
      'karaoke',
      0, 1.03, .399
    );

    R(
      1.04, .09, .37,
      '#596273',
      0, .67, .31,
      .025
    );

    for (let i = 0; i < 10; i++) {
      R(
        .07, .025, .055,
        i % 3 === 0
          ? '#d9b2ca'
          : '#c9d4de',
        -.32 + (i % 5) * .16,
        .732,
        .22 + Math.floor(i / 5) * .10,
        .008, {}, false
      );
    }

    R(
      .65, .12, .035,
      '#252d38',
      0, .40, .37,
      .015
    );

    for (const x of [-.45, .45]) {
      B(
        .025, .39, .022,
        '#bd94cc',
        x, .33, .38,
        em('#9655ab', .38),
        false
      );
    }

    // 마이크 스탠드
    C(.22, .26, .065, P.graphite, .9, .033, .4, 14);
    C(.026, .029, 1.30, P.metal, .9, .68, .4, 10);

    const mic = new THREE.Group();
    const mk = A.kit(o => mic.add(o));

    mk.C(.038, .046, .21, P.graphite, 0, 0, 0, 10);
    mk.C(.044, .044, .035, P.gold, 0, .08, 0, 10);
    mk.E(.065, .075, .065, '#8c9aa5', 0, .15, 0, {}, 12, false);

    mic.position.set(.9, 1.40, .4);
    mic.rotation.z = -.30;

    add(A.batch(mic));

    // 스피커
    for (const x of [-1.1, 1.1]) {
      R(
        .5, 1.2, .5,
        '#3a404c',
        x, .6, 0,
        .055
      );

      R(
        .41, 1.05, .035,
        '#262d37',
        x, .6, .257,
        .035
      );

      for (const [y, radius] of [
        [.36, .145],
        [.83, .105]
      ]) {
        const rim = T(
          radius, .014,
          '#747e91',
          x, y, .286,
          20
        );

        rim.castShadow = false;

        const driver = C(
          radius * .83,
          radius * .83,
          .035,
          '#444e60',
          x, y, .29,
          16, {}, false
        );

        driver.rotation.x = PI / 2;

        E(
          radius * .33,
          radius * .33,
          .022,
          '#1c2632',
          x, y, .313,
          {}, 10, false
        );
      }
    }
  }

  // ==========================================================
  // 19. billiard — 당구대
  // ==========================================================

  if (t === 'billiard') {
    W(
      3, .23, 1.7,
      '#805b43',
      0, .85, 0,
      .065
    );

    F(
      2.69, .055, 1.40,
      '#528b68',
      0, .974, 0,
      .015
    );

    for (const z of [-.78, .78]) {
      W(
        2.98, .12, .15,
        P.walnut,
        0, 1.0, z,
        .035
      );

      R(
        2.72, .055, .07,
        '#3e7556',
        0, 1.01, z * .88,
        .018
      );
    }

    for (const x of [-1.43, 1.43]) {
      W(
        .14, .12, 1.50,
        P.walnut,
        x, 1.0, 0,
        .035
      );
    }

    // 6개 포켓
    for (const [x, z] of [
      [-1.32, -.65],
      [0, -.70],
      [1.32, -.65],
      [-1.32, .65],
      [0, .70],
      [1.32, .65]
    ]) {
      C(
        .088, .08, .035,
        '#29352f',
        x, 1.024, z,
        14, {}, false
      );

      const ring = T(
        .09, .012,
        '#71503b',
        x, 1.045, z,
        16
      );

      ring.rotation.x = PI / 2;
    }

    for (const x of [-1.28, 1.28]) {
      for (const z of [-.64, .64]) {
        W(
          .19, .76, .19,
          P.walnutDark,
          x, .38, z,
          .035
        );

        R(
          .23, .08, .23,
          '#624735',
          x, .04, z,
          .025
        );
      }
    }

    W(
      2.4, .12, .13,
      P.walnut,
      0, .37, 0,
      .025
    );

    const balls = [
      ['#f8f5e9', -.75, .14],
      ['#dfb957', .35, 0],
      ['#cb7771', .46, -.07],
      ['#708cbe', .46, .07],
      ['#353944', .57, -.14],
      ['#75a98c', .57, 0],
      ['#b39aca', .57, .14]
    ];

    for (const [c, x, z] of balls) {
      E(.061, .061, .061, c, x, 1.063, z, {}, 12, false);
    }

    // 큐대
    rod(
      [-1.16, 1.035, .43],
      [.86, 1.035, .52],
      .016, P.oakLight
    );

    rod(
      [-1.16, 1.035, .43],
      [-.47, 1.035, .46],
      .021, P.walnut
    );

    R(
      .082, .064, .082,
      '#85aabd',
      1.16, 1.08, -.48,
      .012, {}, false
    );
  }

  // ==========================================================
  // 20. fountain — 장식 분수
  // ==========================================================

  if (t === 'fountain') {
    const stone = '#e3ddd0';
    const stoneDark = '#c1b9ab';

    C(2.38, 2.40, .14, stoneDark, 0, .07, 0, 28);
    C(2.28, 2.38, .31, stone, 0, .29, 0, 28);

    C(
      2.09, 2.09, .065,
      P.water,
      0, .48, 0,
      28,
      {
        map: A.pattern('water', 3, 3)
      },
      false
    );

    for (const [radius, tube, y] of [
      [2.21, .105, .45],
      [2.31, .055, .20]
    ]) {
      const ring = T(radius, tube, stone, 0, y, 0, 32);
      ring.rotation.x = PI / 2;
    }

    C(.45, .57, .24, stoneDark, 0, .57, 0, 16);
    C(.24, .36, 1.25, stone, 0, 1.18, 0, 16);
    C(.54, .28, .24, stone, 0, 1.75, 0, 20);
    C(.97, .57, .25, stone, 0, 1.92, 0, 24);

    C(
      .87, .87, .04,
      '#8bd1df',
      0, 2.058, 0,
      24,
      {
        map: A.pattern('water', 2, 2)
      },
      false
    );

    const upperRim = T(.93, .064, stone, 0, 2.055, 0, 28);
    upperRim.rotation.x = PI / 2;

    C(.15, .23, .72, stone, 0, 2.39, 0, 14);
    C(.12, .14, .12, P.gold, 0, 2.80, 0, 12);

    // 물줄기 6개
    for (let i = 0; i < 6; i++) {
      const a = i / 6 * TAU;
      const pts = [];

      for (let j = 0; j <= 10; j++) {
        const u = j / 10;
        const radius = .08 + u * .73;

        pts.push(
          new THREE.Vector3(
            Math.cos(a) * radius,
            2.81 + Math.sin(u * PI) * .17 - u * .70,
            Math.sin(a) * radius
          )
        );
      }

      const curve = new THREE.CatmullRomCurve3(pts);

      const stream = new THREE.Mesh(
        new THREE.TubeGeometry(curve, 10, .017, 5, false),
        M('#bce9f0', {
          transparent: true,
          opacity: .72,
          depthWrite: false
        })
      );

      stream.castShadow = false;

      add(stream);
    }

    // 기존 bob 애니메이션 대상
    const jet = E(
      .16, .20, .16,
      '#c8eef3',
      0, 3, 0,
      {
        transparent: true,
        opacity: .75,
        depthWrite: false
      },
      12, false
    );

    jet.userData.bob = 1;

    // 수면 장식
    for (let i = 0; i < 6; i++) {
      const a = i * TAU / 6;

      const ripple = T(
        .16, .009,
        '#c3e7e9',
        Math.cos(a) * 1.67,
        .525,
        Math.sin(a) * 1.67,
        18,
        {
          transparent: true,
          opacity: .55,
          depthWrite: false
        }
      );

      ripple.rotation.x = PI / 2;
      ripple.castShadow = false;
    }
  }

  // ==========================================================
  // 21. supercar — 미니어처 슈퍼카
  // ==========================================================

  if (t === 'supercar') {
    const red = '#d95c60';
    const darkRed = '#ac434b';
    const glassColor = '#354958';

    R(
      2, .17, 4.34,
      '#353a43',
      0, .24, 0,
      .065
    );

    R(
      1.98, .46, 4.16,
      red,
      0, .51, 0,
      .16
    );

    R(
      1.84, .24, 1.46,
      red,
      0, .73, 1.24,
      .11
    );

    R(
      1.76, .22, 1.21,
      darkRed,
      0, .73, -1.43,
      .08
    );

    // 객실
    R(
      1.56, .46, 1.71,
      glassColor,
      0, .94, -.20,
      .19
    );

    R(
      1.42, .085, .89,
      red,
      0, 1.18, -.31,
      .04
    );

    const wind = R(
      1.42, .26, .035,
      '#7794a8',
      0, 1.025, .54,
      .015
    );

    wind.rotation.x = -.50;

    for (const side of [-1, 1]) {
      R(
        .028, .22, 1.13,
        '#587788',
        side * .775, 1.01, -.22,
        .013
      );

      R(
        .04, .29, .09,
        red,
        side * .795, .985, -.20,
        .015
      );

      R(
        .15, .028, .045,
        '#f1bbb4',
        side * .995, .74, -.23,
        .012, {}, false
      );

      R(
        .19, .12, .28,
        darkRed,
        side * 1.02, .90, .37,
        .055
      );
    }

    // 타이어 / 휠
    for (const x of [-1, 1]) {
      for (const z of [-1.4, 1.4]) {
        const tire = C(
          .38, .38, .30,
          '#262a32',
          x, .38, z,
          20
        );

        tire.rotation.z = PI / 2;

        const hub = C(
          .235, .235, .045,
          '#b5c2cd',
          x + Math.sign(x) * .164,
          .38, z,
          18
        );

        hub.rotation.z = PI / 2;

        const center = C(
          .072, .072, .052,
          '#636e7b',
          x + Math.sign(x) * .19,
          .38, z,
          12, {}, false
        );

        center.rotation.z = PI / 2;

        for (let i = 0; i < 5; i++) {
          const a = i * TAU / 5;

          const spoke = B(
            .025, .16, .035,
            '#788694',
            x + Math.sign(x) * .193,
            .38 + Math.cos(a) * .125,
            z + Math.sin(a) * .125,
            {}, false
          );

          spoke.rotation.x = a;
        }
      }
    }

    // 헤드라이트
    for (const x of [-.65, .65]) {
      R(
        .43, .12, .085,
        '#fff0cf',
        x, .63, 2.07,
        .045,
        em('#e4ca96', .45),
        false
      );

      R(
        .46, .105, .075,
        '#a43c47',
        x, .65, -2.07,
        .03, {}, false
      );

      B(
        .35, .033, .015,
        '#ff9c99',
        x, .65, -2.113,
        em('#d75e62', .45),
        false
      );
    }

    R(
      .99, .18, .065,
      '#303945',
      0, .44, 2.095,
      .035
    );

    for (let i = 0; i < 7; i++) {
      B(
        .024, .12, .021,
        '#68737d',
        -.36 + i * .12,
        .44, 2.136,
        {}, false
      );
    }

    // 스포일러
    for (const x of [-.61, .61]) {
      R(
        .075, .24, .15,
        darkRed,
        x, .89, -1.81,
        .015
      );
    }

    R(
      1.9, .085, .36,
      red,
      0, 1.04, -1.81,
      .035
    );

    // 번호판
    R(
      .49, .13, .025,
      '#eaece8',
      0, .42, -2.116,
      .015, {}, false
    );

    B(
      .35, .035, .007,
      '#77828c',
      0, .42, -2.133,
      {}, false
    );
  }

  // ==========================================================
  // 22. statue — 캐릭터 기념 동상
  // ==========================================================

  if (t === 'statue') {
    R(
      2, 1.2, 2,
      '#535861',
      0, .6, 0,
      .085,
      { map: A.pattern('stone', 2, 2) }
    );

    R(
      2.12, .13, 2.12,
      '#737b82',
      0, .075, 0,
      .035
    );

    R(
      2.2, .15, 2.2,
      '#d4b16d',
      0, 1.25, 0,
      .035
    );

    R(
      1.15, .41, .055,
      '#d9b77b',
      0, .70, 1.026,
      .045
    );

    const plaqueTex = A.canvas(
      'statue_plaque',
      256, 128,
      ctx => {
        ctx.fillStyle = '#d9b77b';
        ctx.fillRect(0, 0, 256, 128);

        ctx.strokeStyle = '#947044';
        ctx.lineWidth = 3;
        ctx.strokeRect(7, 7, 242, 114);

        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        ctx.fillStyle = '#755434';
        ctx.font = 'bold 23px Pretendard, sans-serif';
        ctx.fillText('월루의 전설', 128, 46);

        ctx.font = '15px Pretendard, sans-serif';
        ctx.fillText('WOLLU COMPANY', 128, 82);
      }
    );

    const plaque = new THREE.Mesh(
      new THREE.PlaneGeometry(1.04, .35),
      new THREE.MeshLambertMaterial({
        map: plaqueTex
      })
    );

    plaque.position.set(0, .70, 1.057);
    plaque.castShadow = false;

    add(plaque);

    // 기존 캐릭터 엔진과 연결.
    const s = makeAvatar(null, null, true).g;

    s.scale.set(1.6, 1.6, 1.6);
    s.position.y = 1.3;

    // 원본 캐릭터의 공유 재질 변경 방지.
    function statueMaterial(old) {
      if (!old || !old.clone) return old;

      const m = old.clone();

      if (m.color) {
        m.color.lerp(new THREE.Color('#c9a367'), .72);
      }

      if (m.emissive) {
        m.emissive.set('#49331b');
        m.emissiveIntensity = .28;
      }

      if ('metalness' in m) {
        m.metalness = .30;
      }

      if ('roughness' in m) {
        m.roughness = .60;
      }

      return m;
    }

    s.traverse(o => {
      if (!o.isMesh) return;

      if (Array.isArray(o.material)) {
        o.material = o.material.map(statueMaterial);
      } else {
        o.material = statueMaterial(o.material);
      }
    });

    add(s);
  }

  // ==========================================================
  // 23. heli — 헬리콥터
  // ==========================================================

  if (t === 'heli') {
    const blue = '#688fbe';
    const blueDark = '#456d9c';
    const canopy = '#496b84';

    // 동체
    E(
      1.4, 1.16, 2.08,
      blue,
      0, 1.59, 0,
      {}, 20
    );

    E(
      1.28, .29, 1.81,
      '#e4e9e8',
      0, .82, .02,
      {}, 16
    );

    // 전면 캐노피
    E(
      1.18, .84, 1.20,
      canopy,
      0, 1.91, 1.03,
      {}, 18
    );

    E(
      .77, .10, .50,
      '#9ab8cb',
      -.28, 2.56, 1.18,
      {}, 12, false
    );

    R(
      .065, 1.40, .08,
      blueDark,
      0, 1.94, 2.02,
      .025
    ).rotation.x = -.38;

    // 측면 객실 창문 / 출입문
    for (const side of [-1, 1]) {
      R(
        .08, 1.02, .92,
        blueDark,
        side * 1.31, 1.65, -.15,
        .035
      );

      R(
        .07, .67, .72,
        '#668da7',
        side * 1.365, 1.81, -.15,
        .028
      );

      R(
        .055, .055, .23,
        '#dbe1e4',
        side * 1.40, 1.29, -.20,
        .018, {}, false
      );

      R(
        .055, .14, .85,
        '#edf1ed',
        side * 1.34, 1.15, -.15,
        .018, {}, false
      );
    }

    // 테일 붐
    const tail = C(
      .15, .36, 3.6,
      blue,
      0, 1.8, -3.2,
      12
    );

    tail.rotation.x = -PI / 2;

    const fin = R(
      .13, .99, .65,
      blueDark,
      0, 2.29, -4.86,
      .045
    );

    fin.rotation.x = -.18;

    R(
      1.16, .08, .45,
      blueDark,
      0, 1.9, -4.29,
      .025
    );

    // 테일 로터
    C(
      .10, .10, .17,
      P.graphite,
      .12, 2.26, -4.91,
      12
    ).rotation.z = PI / 2;

    const tailRotor = new THREE.Group();
    const tr = A.kit(o => tailRotor.add(o));

    tr.R(.055, .90, .13, P.graphite, 0, 0, 0, .022);
    tr.R(.055, .13, .90, P.graphite, 0, 0, 0, .022);

    tailRotor.position.set(.22, 2.26, -4.91);

    add(A.batch(tailRotor));

    // 착륙 스키드
    for (const x of [-.9, .9]) {
      R(
        .13, .13, 3.25,
        '#48515c',
        x, .24, 0,
        .055
      );

      rod(
        [x, .26, 1.55],
        [x, .43, 1.79],
        .06,
        '#48515c'
      );

      for (const z of [-.83, .83]) {
        rod(
          [x, .30, z],
          [x * .74, .99, z],
          .052,
          '#596471'
        );
      }
    }

    // 엔진 하우징
    R(
      1.15, .40, 1.41,
      blueDark,
      0, 2.73, -.23,
      .14
    );

    for (const x of [-.38, .38]) {
      for (let i = 0; i < 4; i++) {
        B(
          .13, .023, .10,
          '#33495f',
          x, 2.925,
          -.66 + i * .17,
          {}, false
        );
      }
    }

    C(.095, .095, .48, P.graphite, 0, 2.99, 0, 12);
    C(.21, .21, .10, '#697784', 0, 3.19, 0, 16);

    // 기존 spin 그룹 유지.
    const rot = new THREE.Group();
    const rk = A.kit(o => rot.add(o));

    for (let i = 0; i < 4; i++) {
      const blade = new THREE.Group();
      const bk = A.kit(o => blade.add(o));

      bk.R(
        .27, .055, 3.35,
        '#343c48',
        0, 0, 1.75,
        .024
      );

      bk.R(
        .265, .058, .30,
        '#e3c577',
        0, 0, 3.27,
        .022
      );

      blade.rotation.y = i * PI / 2;

      rot.add(A.batch(blade));
    }

    rk.C(.18, .18, .09, P.graphite, 0, 0, 0, 16);

    rot.position.y = 3.2;
    rot.userData.spin = 1;

    add(rot);

    // 항법등
    E(
      .068, .068, .068,
      '#ec9a98',
      -1.29, 1.14, -.42,
      em('#cc5259', .55),
      10, false
    );

    E(
      .068, .068, .068,
      '#a9e0bf',
      1.29, 1.14, -.42,
      em('#6ac697', .55),
      10, false
    );
  }

  // ==========================================================
  // 24. rocket — 전시용 로켓
  // ==========================================================

  if (t === 'rocket') {
    const red = '#d36970';
    const white = '#f0eee7';
    const metal = '#9cabb7';

    // 발사 플랫폼
    R(
      5, .20, 5,
      '#777f89',
      0, .10, 0,
      .075
    );

    R(
      4.75, .045, 4.75,
      '#a3abb2',
      0, .22, 0,
      .025
    );

    for (const side of [-1, 1]) {
      for (let i = 0; i < 9; i++) {
        B(
          .23, .016, .11,
          i % 2 ? '#e2bc68' : '#535d68',
          -1.72 + i * .43,
          .25,
          side * 2.18,
          {}, false
        );
      }
    }

    // 로켓 본체
    C(1, 1.1, 7, white, 0, 4.5, 0, 24);
    C(1.02, 1.035, .47, red, 0, 6, 0, 24);
    C(1.075, 1.09, .28, red, 0, 1.54, 0, 24);

    // 부드럽게 분할된 노즈콘
    const nosePoints = [
      new THREE.Vector2(1.0, 0),
      new THREE.Vector2(.96, .34),
      new THREE.Vector2(.86, .72),
      new THREE.Vector2(.70, 1.12),
      new THREE.Vector2(.48, 1.53),
      new THREE.Vector2(.24, 1.90),
      new THREE.Vector2(.06, 2.12),
      new THREE.Vector2(0, 2.2)
    ];

    const nose = new THREE.Mesh(
      new THREE.LatheGeometry(nosePoints, 24),
      M(red)
    );

    nose.position.y = 8;
    nose.castShadow = true;
    nose.receiveShadow = true;

    add(nose);

    // 본체 패널 이음새
    for (const y of [2.15, 3.9, 5.74, 7.52]) {
      const ring = T(
        1.10 - (y - 1) / 7 * .10,
        .018,
        '#c9cbd0',
        0, y, 0,
        28
      );

      ring.rotation.x = PI / 2;
      ring.castShadow = false;
    }

    // 원형 관측창
    const outerWindow = C(
      .43, .43, .09,
      metal,
      0, 6.9, .98,
      24
    );

    outerWindow.rotation.x = PI / 2;

    E(
      .34, .34, .115,
      '#719ab7',
      0, 6.9, 1.04,
      {}, 16
    );

    const reflection = E(
      .125, .045, .035,
      '#d5e8ee',
      -.08, 7.03, 1.139,
      {}, 10, false
    );

    reflection.rotation.z = .35;

    // 관측창 리벳
    for (let i = 0; i < 8; i++) {
      const a = i * TAU / 8;

      E(
        .023, .023, .012,
        '#e1e5e6',
        Math.cos(a) * .385,
        6.9 + Math.sin(a) * .385,
        1.038,
        {}, 8, false
      );
    }

    // 로켓 로고
    const logoTex = A.canvas(
      'rocket_logo',
      256, 128,
      ctx => {
        ctx.clearRect(0, 0, 256, 128);

        ctx.fillStyle = '#d36970';
        ctx.fillRect(16, 18, 224, 5);

        ctx.font = 'bold 51px sans-serif';
        ctx.fillStyle = '#536b84';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';

        ctx.fillText('WOLLU', 128, 57);

        ctx.font = 'bold 23px sans-serif';
        ctx.fillText('SPACE 01', 128, 104);
      }
    );

    const logo = new THREE.Mesh(
      new THREE.PlaneGeometry(1.07, .54),
      new THREE.MeshLambertMaterial({
        map: logoTex,
        transparent: true,
        depthWrite: false,
        polygonOffset: true,
        polygonOffsetFactor: -2
      })
    );

    logo.position.set(0, 4.65, 1.105);
    logo.castShadow = false;

    add(logo);

    // 삼각형 형태의 안정 날개
    const finShape = new THREE.Shape();

    finShape.moveTo(0, 0);
    finShape.lineTo(.94, 0);
    finShape.lineTo(.50, 1.04);
    finShape.lineTo(0, 1.76);
    finShape.closePath();

    for (let i = 0; i < 4; i++) {
      const a = i * PI / 2;

      const fin = new THREE.Mesh(
        new THREE.ExtrudeGeometry(finShape, {
          depth: .12,
          steps: 1,
          bevelEnabled: true,
          bevelSegments: 1,
          bevelSize: .025,
          bevelThickness: .025
        }),
        M(red)
      );

      fin.position.set(
        Math.cos(a) * 1.0,
        .67,
        Math.sin(a) * 1.0
      );

      fin.rotation.y = -a;
      fin.castShadow = true;
      fin.receiveShadow = true;

      add(fin);
    }

    // 엔진 노즐
    C(.79, .63, .28, '#737e8a', 0, .97, 0, 20);
    C(.65, .89, .54, '#596471', 0, .61, 0, 20);
    C(.77, .79, .07, '#333d47', 0, .315, 0, 20);

    const nozzleRim = T(
      .78, .04,
      '#a2afb8',
      0, .35, 0,
      24
    );

    nozzleRim.rotation.x = PI / 2;

    // 기존 bob 효과 유지
    const flame = K(
      .62, 1.35,
      '#edab54',
      0, -.10, 0,
      16,
      em('#d96a26', .65)
    );

    flame.rotation.x = PI;
    flame.castShadow = false;
    flame.userData.bob = 1;

    // 내부 불꽃은 외부 불꽃의 자식으로 같이 이동.
    const innerFlame = new THREE.Mesh(
      new THREE.ConeGeometry(.34, .86, 12),
      M('#ffe1a0', em('#ffb74e', .65))
    );

    innerFlame.position.y = -.12;
    innerFlame.castShadow = false;

    flame.add(innerFlame);
  }

  // ==========================================================
  // 기존 확장 가구 빌더 연결 유지.
  // M2에서 makeFurn2(t, add)를 새 버전으로 교체.
  // ==========================================================

  makeFurn2(t, add);

  // 작은 부품은 그림자 비용 최소화.
  // 기존 확장 가구 및 캐릭터 동상의 그림자 설정도 고려.
  g.traverse(o => {
    if (!o.isMesh || !o.geometry) return;

    if (Array.isArray(o.material)) return;

    if (o.material && o.material.transparent) {
      o.castShadow = false;
    }

    if (!o.geometry.boundingSphere) {
      o.geometry.computeBoundingSphere();
    }

    const sphere = o.geometry.boundingSphere;

    if (sphere) {
      const scale = Math.max(
        Math.abs(o.scale.x),
        Math.abs(o.scale.y),
        Math.abs(o.scale.z)
      );

      if (sphere.radius * scale < .13) {
        o.castShadow = false;
      }
    }
  });

  // 정적인 동일 재질 부품 병합.
  // fish, bob, spin 객체 및 기존 애니메이션 그룹 보존.
  MAPART.batch(g);

  return g;
}

// ============================================================
// PART M1 END
//
// 포함된 makeFurn 타입: 24종
//
// rug, plant, lamp, beanbag, board, sofa,
// coffee, neon, vending, tree, pingpong, arcade,
// aquarium, piano, fridge, tv, massage, karaoke,
// billiard, fountain, supercar, statue, heli, rocket
//
// 다음 PART M2:
// makeFurn2 전체 44종 상세 모델링.
//
// 이후 PART M3~:
// init3D 재작성, 구역별 바닥, 벽체, 창틀,
// 몰딩, 유리 파티션, 문틀, 조명 데칼,
// 각 구역 고정 소품과 사무실 환경 리디자인.
// ============================================================