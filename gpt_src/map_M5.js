// ============================================================
// 월루 컴퍼니 MAP ART V2
// PART M5 — init3D 리디자인 3/3 (FINAL)
// Three.js r128
// ============================================================
//
// 적용 방법:
// M4의 마지막 줄 바로 아래에 이어 붙이기.
//
// M3 + M4 + M5 = 새로운 function init3D(){...}
//
// 이번 파트:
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
// 12. 사내 사우나
// 13. 기존 게임 로직 원문
//
// 모든 기존 obst 호출, SHF 좌표 및 순서 보존.
//
// 마지막 엔진 초기화 구간은 원본 map_src.js에서
// annexFloor 선언부터 마지막 중괄호까지 그대로 복사.
//
// 브라우저 통합 실행 및 삼각형 수는 아직 미검증.
//
// ============================================================


  // ==========================================================
  // M5-A. 추가 공용 모델링 함수
  // ==========================================================

  // 공용 마이크 스탠드.
  // 기존 마이크 중심 좌표와 높이 유지.

  function lvMic(x, z, color = '#59636d') {
    return lvModel(
      x, z,
      k => {
        k.C(
          .19, .22, .045,
          '#4b555e',
          0, .025, 0,
          12
        );

        k.C(
          .027, .032, 1.4,
          '#a8b6bf',
          0, .70, 0,
          8
        );

        k.C(
          .045, .045, .12,
          '#6e7c86',
          0, .87, 0,
          8, {}, false
        );

        const grip = k.R(
          .075, .21, .075,
          color,
          0, 1.39, .015,
          .025,
          {}, false
        );

        grip.rotation.x = -.25;

        const head = k.E(
          .075, .105, .075,
          '#8d9aa4',
          0, 1.52, -.01,
          {map: A.pattern('fabric', 2, 2)},
          10, false
        );

        head.rotation.x = -.25;

        k.C(
          .055, .055, .035,
          '#586771',
          0, 1.445, 0,
          10, {}, false
        );

        k.rod(
          [0, 1.29, .015],
          [0, 1.20, .095],
          .012,
          '#46505b',
          5
        );
      }
    );
  }

  // 공용 앰프 및 스피커.
  // 정면은 +Z.

  function lvSpeaker(
    x, z,
    rotation = 0,
    width = 1,
    height = 1.2,
    depth = .8
  ) {
    return lvModel(
      x, z,
      k => {
        const {B, R, C, E} = k;

        R(
          width, height, depth,
          '#444b56',
          0, height / 2, 0,
          .045
        );

        R(
          width * .89,
          height * .84,
          .035,
          '#303a44',
          0, height * .48,
          depth / 2 + .015,
          .035,
          {
            map: A.pattern('fabric', 3, 3)
          }
        );

        // 저음 스피커.

        const radius =
          Math.min(width * .33, height * .24);

        const woofer = C(
          radius, radius, .025,
          '#63717c',
          0, height * .34,
          depth / 2 + .042,
          18, {}, false
        );

        woofer.rotation.x = PI / 2;

        const cone = C(
          radius * .78,
          radius * .78,
          .035,
          '#424c56',
          0, height * .34,
          depth / 2 + .061,
          16, {}, false
        );

        cone.rotation.x = PI / 2;

        E(
          radius * .33,
          radius * .33,
          .035,
          '#86939e',
          0, height * .34,
          depth / 2 + .079,
          {}, 10, false
        );

        // 고음 스피커.

        const tweeter = C(
          radius * .45,
          radius * .45,
          .025,
          '#8f9da6',
          0, height * .72,
          depth / 2 + .052,
          12, {}, false
        );

        tweeter.rotation.x = PI / 2;

        E(
          radius * .24,
          radius * .24,
          .023,
          '#3f4a53',
          0, height * .72,
          depth / 2 + .073,
          {}, 8, false
        );

        // 상단 컨트롤 패널.

        R(
          width * .86,
          .085,
          .035,
          '#79848e',
          0, height - .065,
          depth / 2 + .024,
          .012,
          {}, false
        );

        for (let i = 0; i < 5; i++) {
          const xx =
            -width * .30 +
            i * width * .15;

          const knob = C(
            .026, .026, .028,
            '#d1d6d6',
            xx, height - .065,
            depth / 2 + .055,
            8, {}, false
          );

          knob.rotation.x = PI / 2;
        }

        B(
          .075, .018, .008,
          '#a0d2b4',
          width * .35,
          height - .06,
          depth / 2 + .074,
          lvEm('#79bb95', .45),
          false
        );

        // 운반 손잡이.

        R(
          width * .36,
          .045,
          .13,
          '#7b8791',
          0, height + .023, 0,
          .018
        );

        // 고무발.

        for (const s of [-1, 1]) {
          B(
            .11, .035, depth * .75,
            '#343e48',
            s * width * .35,
            .0175, 0,
            {}, false
          );
        }
      },
      rotation
    );
  }

  // 좌식 쿠션.
  // 명상실과 펫 카페에서 공용 사용.

  function lvFloorCushion(
    x, z,
    color,
    radius = .45
  ) {
    return lvModel(
      x, z,
      k => {
        k.C(
          radius,
          radius + .035,
          .095,
          color,
          0, .055, 0,
          16,
          {
            map: A.pattern('fabric', 2, 2)
          }
        );

        k.E(
          radius,
          .060,
          radius,
          color,
          0, .107, 0,
          {
            map: A.pattern('fabric', 2, 2)
          },
          12
        );

        const seam = k.T(
          radius - .018,
          .012,
          '#bda68f',
          0, .088, 0,
          18
        );

        seam.rotation.x = PI / 2;
        seam.castShadow = false;

        k.E(
          .042, .015, .042,
          color,
          0, .166, 0,
          {}, 8, false
        );
      }
    );
  }

  // ----------------------------------------------------------
  // 긴 소파 / 벽면 벤치.
  // 기존 가구의 중심과 폭을 유지하기 위한 모델.
  //
  // 로컬 정면 +Z / 등받이 -Z.
  // ----------------------------------------------------------

  function lvLongSofa(
    x, z,
    width,
    depth,
    rotation = 0,
    color = '#b37d91',
    backColor = '#97677f'
  ) {
    return lvModel(
      x, z,
      k => {
        const {B, R, F, C} = k;

        F(
          width, .31, depth,
          backColor,
          0, .245, 0,
          .055
        );

        B(
          width - .12,
          .065,
          depth - .08,
          '#5e565c',
          0, .065, 0
        );

        const count =
          Math.max(2, Math.round(width / .9));

        const sw =
          (width - .16) / count;

        for (let i = 0; i < count; i++) {
          const xx =
            -width / 2 + .08 +
            sw * (i + .5);

          F(
            sw - .025,
            .15,
            depth - .11,
            color,
            xx, .45, .03,
            .045
          );

          F(
            sw - .02,
            .48,
            .21,
            backColor,
            xx, .78,
            -depth / 2 + .09,
            .045
          );

          // 등받이 중앙 봉제선.

          B(
            sw * .67,
            .012,
            .008,
            '#b38d98',
            xx, .73,
            -depth / 2 + .20,
            {}, false
          );
        }

        // 양 끝 팔걸이.

        for (const side of [-1, 1]) {
          F(
            .16, .44, depth,
            backColor,
            side * (width / 2 - .08),
            .48, 0,
            .045
          );
        }

        // 작은 쿠션.

        for (const side of [-1, 1]) {
          const pillow = F(
            .35, .35, .13,
            side < 0
              ? '#d6b88b'
              : '#aabfb4',
            side * width * .31,
            .70,
            -depth / 2 + .21,
            .055
          );

          pillow.rotation.z = side * .19;
        }

        // 원목 다리.

        const n =
          Math.max(2, Math.ceil(width / 2));

        for (let i = 0; i < n; i++) {
          const xx =
            -width / 2 + .16 +
            (width - .32) * i / (n - 1);

          for (const zz of [
            -depth * .32,
            depth * .32
          ]) {
            C(
              .045, .035, .12,
              '#94765c',
              xx, .06, zz,
              8
            );
          }
        }
      },
      rotation
    );
  }


  // ==========================================================
  // M5-B. 동관 복도
  // 원래 정수기 및 화분 배치 보존.
  // ==========================================================

  // ── 동관 ──
  for (const z of [0,16,32,48,64]) {
    cooler(27.4,z+.5);
  }

  for (const z of [-12,8,24,40,56,72]) {
    plant(28.2,z,.9);
  }

  // 동관 복도의 안내 바닥 데칼.

  const eastWayTex = A.canvas(
    'map_east_wayfinding',
    256, 512,
    ctx => {
      ctx.clearRect(0, 0, 256, 512);

      ctx.fillStyle = 'rgba(107,131,143,.60)';

      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';

      ctx.font =
        'bold 34px "Malgun Gothic", sans-serif';

      ctx.fillText('동관', 128, 196);

      ctx.font = '21px sans-serif';
      ctx.fillText('EAST WING', 128, 247);

      ctx.strokeStyle = '#9aadae';
      ctx.lineWidth = 5;

      ctx.beginPath();
      ctx.moveTo(128, 40);
      ctx.lineTo(128, 125);
      ctx.moveTo(91, 77);
      ctx.lineTo(128, 40);
      ctx.lineTo(165, 77);
      ctx.stroke();

      ctx.strokeRect(12, 12, 232, 488);
    }
  );

  for (const z of [-5,20,36,52,68]) {
    lvPlane(
      1.45, 2.90,
      new THREE.MeshLambertMaterial({
        map: eastWayTex,
        transparent: true,
        depthWrite: false
      }),
      26.8, .025, z,
      -PI / 2
    );
  }


  // ==========================================================
  // M5-C. 코인 노래방
  // ==========================================================

  // 원본 SHF 이동 처리 그대로.

  window.SHF={r:[29,46,30,46],d:[0,-18]};

  // ----------------------------------------------------------
  // 노래방 메인 디스플레이.
  // 원본 중심 (45.9,1.6,38)
  // 정면 -X.
  // ----------------------------------------------------------

  const karaokeScreenTex = A.canvas(
    'map_karaoke_screen',
    1024, 512,
    ctx => {
      const bg =
        ctx.createLinearGradient(0,0,1024,512);

      bg.addColorStop(0, '#32364f');
      bg.addColorStop(.48, '#56618f');
      bg.addColorStop(1, '#846c9e');

      ctx.fillStyle = bg;
      ctx.fillRect(0,0,1024,512);

      // 배경의 몽환적인 빛.

      for (let i = 0; i < 12; i++) {
        const x = (i * 173) % 1024;
        const y = (i * 113) % 512;
        const r = 80 + (i % 4) * 20;

        const glow =
          ctx.createRadialGradient(
            x,y,0,x,y,r
          );

        glow.addColorStop(
          0,
          'rgba(199,183,230,.16)'
        );

        glow.addColorStop(
          1,
          'rgba(199,183,230,0)'
        );

        ctx.fillStyle = glow;
        ctx.fillRect(x-r,y-r,r*2,r*2);
      }

      // 상단 상태 표시.

      ctx.fillStyle = '#283244';
      ctx.fillRect(0,0,1024,64);

      ctx.font = 'bold 25px sans-serif';
      ctx.textAlign = 'left';
      ctx.fillStyle = '#e4d7bb';

      ctx.fillText(
        'WOLLU MUSIC',
        30,42
      );

      ctx.textAlign = 'right';

      ctx.fillText(
        '03:28',
        990,42
      );

      // 가운데 음악 표시.

      ctx.textAlign = 'center';

      ctx.font =
        'bold 53px "Malgun Gothic", sans-serif';

      ctx.fillStyle = '#f5eedc';

      ctx.fillText(
        '오늘도 수고했어요',
        512,220
      );

      ctx.font =
        '29px "Malgun Gothic", sans-serif';

      ctx.fillStyle = '#cbd5ed';

      ctx.fillText(
        '잠시 쉬어가는 시간',
        512,281
      );

      // 음량 시각화.

      for (let i = 0; i < 34; i++) {
        const h =
          12 +
          Math.abs(
            Math.sin(i*.63) *
            Math.cos(i*.21)
          ) * 70;

        ctx.fillStyle =
          ['#e0b9cb','#b9ccec','#b4ddc9'][i%3];

        ctx.fillRect(
          170+i*20,
          408-h,
          11,h
        );
      }

      ctx.fillStyle = '#303c50';
      ctx.fillRect(55,459,914,8);

      ctx.fillStyle = '#c5b6df';
      ctx.fillRect(55,459,430,8);
    }
  );

  lvModel(
    45.9,38,
    (k,g) => {
      const {B,R} = k;

      R(
        4.0,2.2,.10,
        '#3b3c4d',
        0,1.6,0,
        .045
      );

      R(
        3.85,2.05,.025,
        '#242e43',
        0,1.6,.062,
        .025
      );

      lvLocalPlane(
        g,
        3.73,1.93,
        karaokeScreenTex,
        0,1.6,.080,
        0,0,0,
        {},
        true
      );

      B(
        3.60,.022,.025,
        '#b9a6d8',
        0,.51,.078,
        lvEm('#a78bcf',.60),
        false
      );

      for (const s of [-1,1]) {
        B(
          .025,1.92,.018,
          '#a5badd',
          s*1.91,
          1.60,.08,
          lvEm('#7e9bc9',.45),
          false
        );
      }
    },
    -PI/2
  );

  // ----------------------------------------------------------
  // 노래방 8인용 소파.
  // 등받이는 -X / 정면 +X.
  // ----------------------------------------------------------

  lvLongSofa(
    33,37.7,
    8,.90,
    PI/2,
    '#bf839b',
    '#966880'
  );

  obst(33,37.7,.9,8);

  // ----------------------------------------------------------
  // 노래방 테이블.
  // ----------------------------------------------------------

  lvModel(
    38,38,
    k => {
      const {B,R,W,C,E} = k;

      R(
        1.60,.32,1,
        '#625b72',
        0,.18,0,
        .075
      );

      W(
        1.62,.075,1.02,
        '#b39c85',
        0,.36,0,
        .035
      );

      R(
        1.43,.025,.84,
        '#c9b5a0',
        0,.41,0,
        .018
      );

      B(
        1.48,.035,.80,
        '#514b61',
        0,.045,0
      );

      // 노래방 리모컨.

      const remote = R(
        .24,.055,.40,
        '#626e7c',
        -.40,.455,.05,
        .022
      );

      for (let j = 0; j < 4; j++) {
        for (let i = 0; i < 3; i++) {
          B(
            .045,.014,.045,
            j === 0
              ? '#a7cbcd'
              : '#d0d6d5',
            -.47+i*.07,
            .49,
            -.08+j*.08,
            {},false
          );
        }
      }

      // 음료 두 잔.

      k.mug(.38,.425,-.22,'#d7b8c4',.85);
      k.mug(.38,.425,.22,'#a2bac9',.85);

      // 작은 간식 접시.

      lvFood(
        k,
        .03,.425,-.22,
        3,.9
      );
    }
  );

  obst(38,38,1.6,1);

  // 기존 마이크 위치.

  lvMic(42.6,38.6);

  // ----------------------------------------------------------
  // 천장 미러볼.
  // 실제 천장 없이 기존 높이 유지.
  // ----------------------------------------------------------

  lvModel(
    37.5,38,
    k => {
      const tex = A.canvas(
        'map_karaoke_mirrorball',
        256,256,
        (ctx,w,h,random) => {
          ctx.fillStyle = '#77808f';
          ctx.fillRect(0,0,w,h);

          for (let y = 0; y < 12; y++) {
            for (let x = 0; x < 16; x++) {
              ctx.fillStyle = [
                '#a6aebe',
                '#c2b9d0',
                '#dae0e1',
                '#e1bfd0',
                '#a6c8d8'
              ][Math.floor(random()*5)];

              ctx.fillRect(
                x*16+1,
                y*256/12+1,
                14,
                256/12-2
              );
            }
          }
        }
      );

      const ball = k.E(
        .35,.35,.35,
        '#ffffff',
        0,3,0,
        {
          map: tex,
          ...lvEm('#8c85a0',.28)
        },
        18
      );

      ball.castShadow = false;

      k.C(
        .025,.025,.28,
        '#8995a3',
        0,3.48,0,
        8,{},false
      );
    }
  );

  // 벽면 흡음 패널.
  // 원래 벽의 충돌 구조는 수정하지 않음.

  lvModel(
    45.70,38,
    k => {
      for (const z of [-5.2,-3.9,3.9,5.2]) {
        k.R(
          .085,1.75,.76,
          '#7c7190',
          0,1.46,z,
          .025,
          {
            map: A.pattern('fabric',2,3)
          },
          false
        );

        k.B(
          .045,1.55,.045,
          '#a49ab2',
          -.06,1.46,z,
          {},false
        );
      }
    }
  );

  // 무대 조명 데칼.

  lvLight(
    39,38,
    8,9,
    '#d8b3ea',
    .20
  );

  lvLight(
    42,35.5,
    4,4,
    '#9fc7ec',
    .15
  );

  lvLight(
    42,40.5,
    4,4,
    '#e5a8c3',
    .15
  );


  // ==========================================================
  // M5-D. 명상실
  // ==========================================================

  window.SHF={r:[29,46,46,62],d:[0,-18]};

  // 기존 명상 좌석.

  for (const z2 of ZEN) {
    lvFloorCushion(
      z2.x,z2.z,
      '#c99c86',
      .45
    );
  }

  // ----------------------------------------------------------
  // 벽면 대나무 장식.
  // 기존 위치와 높이 유지.
  // ----------------------------------------------------------

  for (const z of [48,52,56,60]) {
    lvModel(
      45.3,z,
      k => {
        const {B,R,C,E} = k;

        R(
          .48,.25,.52,
          '#b3a18b',
          0,.125,0,
          .035
        );

        B(
          .40,.018,.43,
          '#70604d',
          0,.26,0,
          {},false
        );

        for (let i = 0; i < 3; i++) {
          const xx =
            (i-1)*.12;

          const height =
            2.4-i*.18;

          C(
            .035,.042,
            height-.22,
            ['#8aac67','#719955','#99b77c'][i],
            xx,
            (height+.22)/2,
            0,
            8
          );

          for (let y = .55; y < height; y += .40) {
            C(
              .044,.044,.027,
              '#a6bd82',
              xx,y,0,
              8,{},false
            );
          }

          for (let j = 0; j < 3; j++) {
            const s = j%2 ? -1 : 1;

            const leaf = E(
              .12,.025,.25,
              ['#88b17b','#69935f','#9dbe8b'][j],
              xx,
              height-.10-j*.23,
              s*.14,
              {},7,false
            );

            leaf.rotation.x = s*.40;
            leaf.rotation.y = i*.65;
          }
        }
      }
    );
  }

  // ----------------------------------------------------------
  // 명상실 중앙 향로 및 낮은 제단.
  // ----------------------------------------------------------

  lvModel(
    37.5,59.8,
    k => {
      const {B,R,W,C,E,T} = k;

      W(
        1.2,.30,.8,
        '#9c7d5b',
        0,.15,0,
        .045
      );

      W(
        1.20,.045,.80,
        '#c0a17b',
        0,.30,0,
        .018
      );

      B(
        1.06,.065,.67,
        '#82694f',
        0,.05,0
      );

      F:
      {
        // 향로 아래 작은 패브릭 매트.
        k.F(
          .52,.025,.46,
          '#b7bd9c',
          0,.336,0,
          .008
        );
      }

      C(
        .22,.16,.15,
        '#c9ad71',
        0,.41,0,
        18
      );

      C(
        .16,.17,.025,
        '#6a6152',
        0,.495,0,
        16,{},false
      );

      const rim = T(
        .205,.022,
        '#d8c08a',
        0,.485,0,
        20
      );

      rim.rotation.x = PI/2;
      rim.castShadow = false;

      // 향 막대.

      for (let i = 0; i < 3; i++) {
        const xx = (i-1)*.043;

        const stick = C(
          .009,.009,.26,
          '#9c8063',
          xx,.61,0,
          5,{},false
        );

        stick.rotation.z = (i-1)*.12;

        E(
          .013,.013,.013,
          '#dbab75',
          xx,.74,0,
          lvEm('#c38d4c',.4),
          6,false
        );
      }

      // 은은한 반투명 연기 표현.
      // 별도 애니메이션은 생성하지 않음.

      for (let i = 0; i < 4; i++) {
        E(
          .03+i*.015,
          .05+i*.015,
          .03+i*.015,
          '#dedbd1',
          Math.sin(i*.9)*.06,
          .81+i*.085,
          0,
          {
            transparent: true,
            opacity: .15-i*.025,
            depthWrite: false
          },
          7,false
        );
      }

      // 작은 명상용 초.

      for (const xx of [-.39,.39]) {
        C(
          .075,.075,.12,
          '#f0e6cc',
          xx,.385,.13,
          12,{},false
        );

        E(
          .025,.048,.025,
          '#f6d89a',
          xx,.47,.13,
          lvEm('#e7b46c',.60),
          8,false
        );
      }
    }
  );

  obst(37.5,59.8,1.2,.8);

  // 명상실 바닥 러그.

  const zenRugTex = A.canvas(
    'map_zen_rug',
    512,512,
    ctx => {
      ctx.clearRect(0,0,512,512);

      ctx.fillStyle = 'rgba(166,172,136,.48)';

      ctx.beginPath();
      ctx.arc(256,256,244,0,TAU);
      ctx.fill();

      for (const r of [225,215,182,118]) {
        ctx.strokeStyle =
          'rgba(238,231,205,.65)';

        ctx.lineWidth =
          r===215 ? 7 : 2;

        ctx.beginPath();
        ctx.arc(256,256,r,0,TAU);
        ctx.stroke();
      }

      for (let i=0;i<12;i++) {
        const a=i*TAU/12;

        ctx.save();
        ctx.translate(256,256);
        ctx.rotate(a);

        ctx.fillStyle =
          'rgba(115,140,113,.45)';

        ctx.beginPath();
        ctx.ellipse(
          0,100,23,65,
          0,0,TAU
        );

        ctx.fill();
        ctx.restore();
      }
    }
  );

  lvPlane(
    8,8,
    new THREE.MeshLambertMaterial({
      map: zenRugTex,
      transparent: true,
      depthWrite: false
    }),
    37.5,.019,54,
    -PI/2
  );

  lvLight(
    37.5,54,
    11,10,
    '#f5e7bc',
    .13,
    .024
  );


  // ==========================================================
  // M5-E. 사내 카페
  // ==========================================================

  window.SHF={r:[29,46,62,78],d:[0,-18]};

  // ----------------------------------------------------------
  // 카페 카운터.
  // 기존 중심 45.3,70 / 크기 .9 x 9.
  // 정면 -X.
  // ----------------------------------------------------------

  lvModel(
    45.3,70,
    (k,g) => {
      const {B,R,W} = k;

      W(
        9,1.1,.90,
        '#ae8868',
        0,.55,0,
        .045
      );

      R(
        9.2,.08,1,
        '#eee9dc',
        0,1.12,0,
        .035,
        {
          map:A.pattern('stone',4,1)
        }
      );

      B(
        8.85,.10,.80,
        '#786451',
        0,.055,0
      );

      // 고객 방향 루버 마감.

      for (let i = 0; i < 36; i++) {
        B(
          .105,.79,.035,
          i%2 ? '#c4a382' : '#b99a7a',
          -4.375+i*.25,
          .54,.466,
          {},false
        );
      }

      // 직원 쪽 수납장.

      for (let i=0;i<6;i++) {
        const xx=-3.75+i*1.5;

        W(
          1.43,.80,.045,
          '#a88465',
          xx,.54,-.465,
          .022
        );

        R(
          .29,.04,.055,
          '#c8b58f',
          xx,.79,-.505,
          .012,
          {},false
        );
      }

      B(
        8.83,.024,.012,
        '#f1ddb4',
        0,.97,.49,
        lvEm('#d7b981',.40),
        false
      );

      // 카페 카운터 위 원두병.
      // 중앙 커피머신 영역을 피해서 배치.

      for(let i=0;i<3;i++) {
        const xx=2.75+i*.31;

        k.C(
          .105,.105,.27,
          A.glass('#d6d0b6',.55),
          xx,1.31,-.17,
          12,{},false
        );

        k.C(
          .088,.088,.18,
          ['#8c644c','#b58b63','#aa7860'][i],
          xx,1.28,-.17,
          12,{},false
        );

        k.C(
          .112,.112,.04,
          '#a68c6e',
          xx,1.465,-.17,
          12,{},false
        );
      }
    },
    -PI/2
  );

  obst(45.3,70,.9,9);

  // ----------------------------------------------------------
  // 에스프레소 머신.
  // 원래 (45.45,1.5,67.5)
  // ----------------------------------------------------------

  lvModel(
    45.45,67.5,
    (k,g) => {
      const {B,R,C,E} = k;

      R(
        .80,.70,.55,
        '#83919b',
        0,1.50,0,
        .055
      );

      R(
        .74,.24,.045,
        '#4b5a64',
        0,1.70,.284,
        .025
      );

      R(
        .69,.33,.035,
        '#34434d',
        0,1.375,.28,
        .03
      );

      k.panel(
        .48,.125,
        'coffee',
        0,1.76,.312
      );

      // 두 개의 추출구.

      for (const xx of [-.19,.19]) {
        C(
          .065,.065,.09,
          '#b8c6cc',
          xx,1.53,.32,
          10,{},false
        );

        k.rod(
          [xx,1.48,.32],
          [xx,1.48,.47],
          .023,
          '#4d5a64',
          6
        );

        k.mug(
          xx,1.18,.31,
          '#efe9dc',
          .85
        );
      }

      R(
        .70,.055,.29,
        '#aab9c1',
        0,1.18,.28,
        .018
      );

      for(let i=0;i<11;i++) {
        B(
          .021,.008,.25,
          '#667781',
          -.30+i*.06,
          1.212,.28,
          {},false
        );
      }

      // 스팀 노즐.

      lvCurve(
        g,
        [
          [.36,1.61,.30],
          [.43,1.50,.37],
          [.40,1.34,.40]
        ],
        .019,
        '#b4c4cc',
        7,6
      );

      // 머신 위 컵.

      for (const xx of [-.25,0,.25]) {
        C(
          .067,.085,.11,
          '#eee8dc',
          xx,1.915,-.04,
          10,{},false
        );
      }
    },
    -PI/2
  );

  // ----------------------------------------------------------
  // 원두 그라인더.
  // 기존 중심 (45.45,1.5,69).
  // ----------------------------------------------------------

  lvModel(
    45.45,69,
    k => {
      const {R,C,E,B} = k;

      R(
        .66,.44,.49,
        '#75828e',
        0,1.38,0,
        .045
      );

      R(
        .58,.27,.06,
        '#4f616c',
        0,1.45,.255,
        .035
      );

      C(
        .17,.13,.24,
        A.glass('#d8dedc',.48),
        0,1.76,-.02,
        14,{},false
      );

      C(
        .13,.10,.17,
        '#826149',
        0,1.72,-.02,
        12,{},false
      );

      C(
        .18,.18,.045,
        '#61707b',
        0,1.90,-.02,
        14
      );

      R(
        .19,.08,.09,
        '#aebcc3',
        0,1.48,.31,
        .012
      );

      C(
        .105,.105,.08,
        '#b4c1c7',
        0,1.22,.31,
        12,{},false
      );

      E(
        .025,.025,.015,
        '#abd4b9',
        .19,1.47,.293,
        lvEm('#7daf8c',.4),
        8,false
      );
    },
    -PI/2
  );

  // 기존 카페 간판.

  {
    const cf=signMesh(
      'WOLLU COFFEE',
      3,.6,
      '#2e1f14',
      '#f2d3a0'
    );

    cf.position.set(
      44.83,.6,70
    );

    cf.rotation.y=-Math.PI/2;

    add(cf);
  }

  // ----------------------------------------------------------
  // 카페 메뉴 보드.
  // 장식용 메뉴이며 실제 상점 가격과 무관.
  // ----------------------------------------------------------

  const cafeMenuTex = A.canvas(
    'map_cafe_menu',
    1024,512,
    ctx => {
      ctx.fillStyle='#40584e';
      ctx.fillRect(0,0,1024,512);

      ctx.strokeStyle='#b6bda0';
      ctx.lineWidth=4;
      ctx.strokeRect(17,17,990,478);

      ctx.fillStyle='#e8dfc6';
      ctx.textAlign='center';
      ctx.font='bold 48px serif';

      ctx.fillText(
        'WOLLU COFFEE',
        512,85
      );

      ctx.font='bold 25px sans-serif';

      ctx.fillStyle='#c6d4b8';

      ctx.fillText(
        'COFFEE & DESSERT',
        512,124
      );

      ctx.strokeStyle='#7f9888';

      ctx.beginPath();
      ctx.moveTo(70,154);
      ctx.lineTo(954,154);
      ctx.moveTo(512,180);
      ctx.lineTo(512,436);
      ctx.stroke();

      ctx.textAlign='left';
      ctx.fillStyle='#e8e3d0';

      ctx.font=
        'bold 32px "Malgun Gothic", sans-serif';

      const left = [
        '아메리카노',
        '카페라떼',
        '바닐라라떼',
        '콜드브루'
      ];

      const right = [
        '밀크티',
        '과일 에이드',
        '크루아상',
        '오늘의 케이크'
      ];

      for(let i=0;i<4;i++) {
        ctx.fillText(left[i],72,215+i*62);
        ctx.fillText(right[i],565,215+i*62);
      }

      ctx.textAlign='center';
      ctx.font='18px sans-serif';
      ctx.fillStyle='#a9c1ad';

      ctx.fillText(
        'TAKE A LITTLE BREAK',
        512,471
      );
    }
  );

  lvModel(
    45.75,70,
    (k,g) => {
      k.W(
        4.2,1.20,.085,
        '#967a5f',
        0,2.55,0,
        .025
      );

      lvLocalPlane(
        g,
        4.06,1.06,
        cafeMenuTex,
        0,2.55,.049
      );
    },
    -PI/2
  );

  // ----------------------------------------------------------
  // 카페 원형 테이블.
  // 기존 네 테이블 및 좌석 위치 그대로.
  // ----------------------------------------------------------

  for(const [x,z] of [
    [33.5,67],
    [38,67],
    [33.5,73],
    [38,73]
  ]) {
    lvModel(
      x,z,
      k => {
        const {C,E,B,R} = k;

        C(
          .55,.55,.065,
          '#e9e2d4',
          0,.85,0,
          20,
          {
            map:A.pattern('wood',1,1)
          }
        );

        C(
          .545,.545,.027,
          '#f0e9db',
          0,.891,0,
          20
        );

        C(
          .07,.085,.80,
          '#7f9098',
          0,.42,0,
          10
        );

        C(
          .30,.34,.055,
          '#82929b',
          0,.0275,0,
          16
        );

        // 원래 컵 위치.

        k.mug(
          .20,.905,0,
          '#f4eee0',
          .95
        );

        C(
          .14,.12,.022,
          '#d5cec0',
          .20,.907,0,
          12,{},false
        );

        // 디저트.

        lvFood(
          k,
          -.18,.91,.10,
          3,.75
        );

        // 종이 냅킨.

        B(
          .19,.009,.16,
          '#e4e0d3',
          -.10,.908,-.26,
          {},false
        );
      }
    );

    obst(x,z,1.1,1.1);

    for(const dz of [-1.1,1.1]) {
      stool(x,z+dz);
    }
  }

  lvLight(
    36,70,
    10,10,
    '#ffe9bd',
    .15
  );


  // ==========================================================
  // M5-F. 캡슐 수면실
  // ==========================================================

  window.SHF={r:[29,46,78,94],d:[0,-18]};

  for(const c of CAPS) {
    lvModel(
      c.x,c.z,
      k => {
        const {B,R,F,W,G} = k;

        const side=c.b;

        // 원래 침대 바닥.

        R(
          2.4,.35,1.3,
          '#a5b3c5',
          0,.18,0,
          .055
        );

        F(
          2.30,.16,1.20,
          '#f1efe8',
          0,.34,0,
          .065
        );

        // 이불.

        F(
          1.54,.13,1.20,
          '#849bb8',
          -.35,.47,0,
          .055
        );

        F(
          .18,.075,1.18,
          '#becbdc',
          .38,.51,0,
          .025
        );

        // 베개 +X 방향 유지.

        F(
          .50,.15,1,
          '#fffdf5',
          .85,.44,0,
          .065
        );

        // 캡슐 뒤쪽 벽.

        R(
          2.4,1.30,.10,
          '#cad2dd',
          0,.90,.65*side,
          .025
        );

        // 내부 벽 패브릭.

        F(
          2.24,1.02,.045,
          '#a6b5ca',
          0,.94,.58*side,
          .025
        );

        for (const xx of [-.73,0,.73]) {
          B(
            .015,.87,.025,
            '#8e9fb8',
            xx,.95,.55*side,
            {},false
          );
        }

        // 캡슐 상부.

        R(
          2.4,.10,1.3,
          '#d4dae1',
          0,1.55,0,
          .025
        );

        // 원래 양쪽 측벽.

        for(const dx of [-1.2,1.2]) {
          R(
            .10,1.4,1.3,
            '#bbc7d3',
            dx,.80,0,
            .025
          );

          R(
            .07,1.31,.13,
            '#95a6b9',
            dx,.81,-.60*side,
            .025
          );

          B(
            .115,.10,1.26,
            '#a9b7c9',
            dx,.17,0
          );
        }

        // 입구 상단 라운드 프레임.

        R(
          2.40,.12,.11,
          '#a8b8cc',
          0,1.52,-.60*side,
          .035
        );

        // 원래 조명 위치.

        R(
          .60,.04,.04,
          '#b9dbf2',
          0,1.48,-.60*side,
          .012,
          lvEm('#83b2df',.65),
          false
        );

        // 캡슐 개별 공조 패널.

        R(
          .28,.11,.06,
          '#8597af',
          -.80,1.43,-.58*side,
          .018
        );

        for(let i=0;i<4;i++) {
          B(
            .034,.035,.012,
            '#647b92',
            -.88+i*.055,
            1.43,
            -.62*side,
            {},false
          );
        }

        // 내부 USB 및 버튼.

        R(
          .24,.17,.04,
          '#758aa1',
          1.13,.95,.27*side,
          .018,
          {},false
        );

        B(
          .045,.055,.018,
          '#badbc9',
          1.106,.97,.23*side,
          lvEm('#8dbfac',.40),
          false
        );

        // 입구 발치 낮은 마감.

        B(
          2.26,.035,.10,
          '#c7d2df',
          0,.22,-.62*side,
          {},false
        );
      }
    );

    obst(c.x,c.z,2.5,1.3);

    lvLight(
      c.x,c.z,
      2.6,1.6,
      '#b5d3ee',
      .12
    );
  }

  window.SHF=null;


  // ==========================================================
  // M5-G. 서관 복도
  // ==========================================================

  // ── 서관 ──

  for(const z of [30,46,62]) {
    cooler(-27.4,z+.5);
  }

  for(const z of [22,40,56,72]) {
    plant(-28.2,z,.9);
  }

  const westWayTex = A.canvas(
    'map_west_wayfinding',
    256,512,
    ctx => {
      ctx.clearRect(0,0,256,512);

      ctx.strokeStyle =
        'rgba(117,142,115,.55)';

      ctx.lineWidth=4;

      ctx.strokeRect(
        12,12,232,488
      );

      ctx.fillStyle =
        'rgba(104,131,104,.65)';

      ctx.textAlign='center';
      ctx.textBaseline='middle';

      ctx.font=
        'bold 34px "Malgun Gothic", sans-serif';

      ctx.fillText('서관',128,190);

      ctx.font='21px sans-serif';
      ctx.fillText('WEST WING',128,242);

      ctx.beginPath();

      ctx.moveTo(128,40);
      ctx.lineTo(128,125);
      ctx.moveTo(92,76);
      ctx.lineTo(128,40);
      ctx.lineTo(164,76);

      ctx.stroke();

      ctx.beginPath();

      ctx.ellipse(
        108,345,14,28,
        -.65,0,TAU
      );

      ctx.ellipse(
        149,325,14,28,
        .65,0,TAU
      );

      ctx.fill();
    }
  );

  for(const z of [26,42,58,74]) {
    lvPlane(
      1.45,2.90,
      new THREE.MeshLambertMaterial({
        map:westWayTex,
        transparent:true,
        depthWrite:false
      }),
      -26.7,.025,z,
      -PI/2
    );
  }


  // ==========================================================
  // M5-H. 실내 정원
  // ==========================================================

  // 원본 화분 위치 및 크기.

  for(const [x,z,sc] of [
    [-45,21,1.6],
    [-45,31,1.6],
    [-32,21,1.3],
    [-32,31,1.3],
    [-46,26,1.4]
  ]) {
    plant(x,z,sc);
  }

  // ----------------------------------------------------------
  // 실내 정원 자갈 산책로.
  // 충돌 없는 바닥 데칼.
  // ----------------------------------------------------------

  const gardenPathTex = A.canvas(
    'map_garden_path',
    256,512,
    (ctx,w,h,random) => {
      ctx.clearRect(0,0,w,h);

      ctx.fillStyle='#c9c4ad';

      ctx.beginPath();
      ctx.moveTo(65,0);
      ctx.bezierCurveTo(
        20,150,
        140,280,
        55,512
      );

      ctx.lineTo(192,512);

      ctx.bezierCurveTo(
        250,280,
        155,150,
        195,0
      );

      ctx.closePath();
      ctx.fill();

      ctx.save();
      ctx.clip();

      for(let i=0;i<850;i++) {
        const x=random()*256;
        const y=random()*512;

        ctx.fillStyle=[
          '#b0b5a2',
          '#e1dac7',
          '#c1b9a4',
          '#d3cfb7'
        ][i%4];

        ctx.beginPath();

        ctx.ellipse(
          x,y,
          2+random()*5,
          2+random()*3,
          random()*PI,
          0,TAU
        );

        ctx.fill();
      }

      ctx.restore();
    }
  );

  lvPlane(
    4.8,15.5,
    new THREE.MeshLambertMaterial({
      map:gardenPathTex,
      transparent:true,
      depthWrite:false
    }),
    -39,.018,26,
    -PI/2
  );

  // ----------------------------------------------------------
  // 꽃 화단 2개.
  // 원래 중심 / 충돌 크기 3 x 1.6 보존.
  // ----------------------------------------------------------

  for(const [x,z,c] of [
    [-41,26,'#ff6b8a'],
    [-36,26,'#ffd23b']
  ]) {
    lvModel(
      x,z,
      k => {
        const {B,R,W,C,E} = k;

        W(
          3,.40,1.6,
          '#a17f5e',
          0,.20,0,
          .045
        );

        B(
          2.84,.025,1.44,
          '#6c5948',
          0,.416,0,
          {
            map:A.pattern('gravel',3,2)
          },
          false
        );

        // 원목 테두리.

        for(const zz of [-.76,.76]) {
          W(
            3,.08,.10,
            '#c09d76',
            0,.415,zz,
            .018
          );
        }

        for(const xx of [-1.46,1.46]) {
          W(
            .10,.08,1.48,
            '#c09d76',
            xx,.415,0,
            .018
          );
        }

        const colors=[
          c,
          '#eee9d9',
          '#b6a2cf'
        ];

        // 기존 꽃 위치 8개.

        for(let i=0;i<8;i++) {
          const xx=-1.2+i*.34;
          const zz=-.3+(i%2)*.6;

          const height=
            .20+(i%3)*.035;

          C(
            .012,.017,height,
            '#658e60',
            xx,.43+height/2,zz,
            6,{},false
          );

          const leaf1=E(
            .105,.027,.065,
            '#7ba978',
            xx-.075,.49,zz,
            {},7,false
          );

          leaf1.rotation.z=-.35;

          const leaf2=E(
            .10,.025,.065,
            '#88b17e',
            xx+.075,.52,zz,
            {},7,false
          );

          leaf2.rotation.z=.35;

          // 꽃잎을 개별 구체 5개로 표현.

          for(let j=0;j<5;j++) {
            const a=j*TAU/5;

            E(
              .061,.035,.055,
              colors[i%3],
              xx+Math.cos(a)*.061,
              .43+height,
              zz+Math.sin(a)*.061,
              {},6,false
            );
          }

          E(
            .042,.034,.042,
            '#dbb96d',
            xx,.46+height,zz,
            {},7,false
          );
        }
      }
    );

    obst(x,z,3,1.6);
  }

  // 원래 정원 벤치.

  for(const [x,z,r] of [
    [-38.5,22.2,0],
    [-38.5,29.8,Math.PI]
  ]) {
    bench(x,z,r);
  }

  // ----------------------------------------------------------
  // 정원의 작은 연못.
  // 원본 pd의 크기와 중심 유지.
  // 새로운 충돌은 추가하지 않음.
  // ----------------------------------------------------------

  {
    const pd=new THREE.Mesh(
      new THREE.CircleGeometry(1.4,32),
      M('#86c0cc',{
        map:A.pattern('water',2,2)
      })
    );

    pd.rotation.x=-PI/2;
    pd.position.set(-33,.031,26);

    pd.castShadow=false;
    pd.receiveShadow=true;

    add(pd);

    lvModel(
      -33,26,
      k => {
        const {E,T} = k;

        const edge=T(
          1.35,.075,
          '#b7b8a8',
          0,.045,0,
          28
        );

        edge.rotation.x=PI/2;

        // 연못 가장자리 조약돌.

        for(let i=0;i<18;i++) {
          const a=i*TAU/18;

          E(
            .13,.075,.12,
            [
              '#bcb9ac',
              '#d2cabb',
              '#a9ada2'
            ][i%3],
            Math.cos(a)*1.32,
            .065,
            Math.sin(a)*1.32,
            {},7,false
          );
        }

        // 연잎.

        for(let i=0;i<4;i++) {
          const a=i*TAU/4+.30;

          const xx=Math.cos(a)*.77;
          const zz=Math.sin(a)*.77;

          E(
            .20,.016,.17,
            i%2?'#8bb481':'#679a70',
            xx,.075,zz,
            {},9,false
          );

          if(i%2===0) {
            for(let j=0;j<5;j++) {
              const b=j*TAU/5;

              E(
                .045,.035,.055,
                '#e8b4c4',
                xx+Math.cos(b)*.05,
                .113,
                zz+Math.sin(b)*.05,
                {},6,false
              );
            }

            E(
              .028,.025,.028,
              '#dfc57d',
              xx,.14,zz,
              {},7,false
            );
          }
        }

        // 수면 파문.

        for(let i=0;i<2;i++) {
          const ripple=T(
            .23+i*.15,
            .009,
            '#c5e7e3',
            -.23,.045,.17,
            20,
            {
              transparent:true,
              opacity:.50,
              depthWrite:false
            }
          );

          ripple.rotation.x=PI/2;
          ripple.castShadow=false;
        }
      }
    );
  }

  lvLight(
    -39,26,
    12,12,
    '#e8f0b8',
    .09
  );


  // ==========================================================
  // M5-I. 보드게임 카페
  // ==========================================================

  window.SHF={r:[-48,-29,66,82],d:[0,-32]};

  // 보드게임 테이블 텍스처 4종.

  function lvBoardGameTex(type) {
    return A.canvas(
      'map_boardgame_'+type,
      256,256,
      ctx => {
        const bg=[
          '#dfd5bc',
          '#cbd8ca',
          '#d3ccdf',
          '#c8d7df'
        ][type%4];

        ctx.fillStyle=bg;
        ctx.fillRect(0,0,256,256);

        ctx.strokeStyle='#817d70';
        ctx.lineWidth=4;
        ctx.strokeRect(7,7,242,242);

        if(type%4===0) {
          // 체스형 격자.

          for(let r=0;r<8;r++) {
            for(let col=0;col<8;col++) {
              ctx.fillStyle=
                (r+col)%2
                ?'#9b8066'
                :'#e7ddc4';

              ctx.fillRect(
                16+col*28,
                16+r*28,
                28,28
              );
            }
          }
        }

        else if(type%4===1) {
          // 길을 따라 움직이는 보드게임.

          for(let i=0;i<24;i++) {
            const a=i*TAU/24;

            const xx=
              128+Math.cos(a)*91;

            const yy=
              128+Math.sin(a)*91;

            ctx.fillStyle=[
              '#d3a199',
              '#d6c080',
              '#91b3a0',
              '#9fb4cd'
            ][i%4];

            ctx.fillRect(
              xx-11,yy-11,22,22
            );
          }

          ctx.fillStyle='#ecdfc9';

          ctx.beginPath();
          ctx.arc(128,128,51,0,TAU);
          ctx.fill();

          ctx.fillStyle='#728a76';
          ctx.textAlign='center';
          ctx.font='bold 24px sans-serif';

          ctx.fillText(
            'GO!',
            128,136
          );
        }

        else if(type%4===2) {
          // 카드 배치형 게임.

          for(let r=0;r<3;r++) {
            for(let col=0;col<3;col++) {
              ctx.fillStyle=[
                '#b9a2c5',
                '#d8c58f',
                '#9ab8b4'
              ][(r+col)%3];

              ctx.fillRect(
                30+col*70,
                20+r*76,
                55,65
              );

              ctx.strokeStyle='#f1e7d7';
              ctx.strokeRect(
                35+col*70,
                25+r*76,
                45,55
              );
            }
          }
        }

        else {
          // 탐험 지도 보드.

          ctx.strokeStyle='#809a84';
          ctx.lineWidth=5;

          ctx.beginPath();

          for(let i=0;i<12;i++) {
            const x=25+(i%4)*65;
            const y=30+Math.floor(i/4)*88;

            if(i===0)ctx.moveTo(x,y);
            else ctx.lineTo(x,y);
          }

          ctx.stroke();

          for(let i=0;i<12;i++) {
            const x=25+(i%4)*65;
            const y=30+Math.floor(i/4)*88;

            ctx.fillStyle=[
              '#d3ac84',
              '#9dbbad',
              '#b6a2c8'
            ][i%3];

            ctx.beginPath();
            ctx.arc(x,y,15,0,TAU);
            ctx.fill();
          }
        }
      }
    );
  }

  // ----------------------------------------------------------
  // 기존 보드게임 테이블 4개.
  // ----------------------------------------------------------

  {
    let tableIndex=0;

    for(const [x,z] of [
      [-42,70],
      [-35,70],
      [-42,77],
      [-35,77]
    ]) {
      const type=tableIndex++;

      lvModel(
        x,z,
        (k,g) => {
          const {B,R,W,C,E} = k;

          W(
            1.4,.08,1.4,
            '#b5916e',
            0,.80,0,
            .035
          );

          C(
            .08,.10,.80,
            '#7b8890',
            0,.40,0,
            10
          );

          C(
            .38,.42,.055,
            '#7d8b93',
            0,.03,0,
            16
          );

          // 테이블 중앙 게임 보드.

          R(
            .70,.045,.70,
            '#8b765d',
            0,.866,0,
            .012,
            {},false
          );

          lvLocalPlane(
            g,
            .66,.66,
            lvBoardGameTex(type),
            0,.891,0,
            -PI/2
          );

          // 미니 게임 말.

          for(let i=0;i<6;i++) {
            const xx=-.23+(i%3)*.19;
            const zz=-.22+Math.floor(i/3)*.38;

            const c=[
              '#bd7b80',
              '#799ec0',
              '#8cb398',
              '#d3b66d'
            ][i%4];

            C(
              .031,.048,.025,
              c,
              xx,.905,zz,
              8,{},false
            );

            C(
              .025,.035,.07,
              c,
              xx,.95,zz,
              8,{},false
            );

            E(
              .032,.032,.032,
              c,
              xx,1.00,zz,
              {},8,false
            );
          }

          // 작은 주사위 2개.

          for(let i=0;i<2;i++) {
            const xx=.38+i*.13;

            const die=R(
              .105,.105,.105,
              '#f4efe2',
              xx,.895,.27,
              .012,
              {},false
            );

            for(const [dx,dz] of [
              [-.025,-.025],
              [.025,.025],
              [0,0]
            ]) {
              E(
                .010,.004,.010,
                '#68737a',
                xx+dx,.951,.27+dz,
                {},6,false
              );
            }
          }

          // 작은 카드 더미.

          R(
            .16,.035,.23,
            '#839baf',
            -.48,.861,.29,
            .008,
            {},false
          );

          B(
            .14,.008,.20,
            '#b9cbd1',
            -.48,.882,.29,
            {},false
          );
        }
      );

      obst(x,z,1.4,1.4);
    }
  }

  for(const s2 of BGSEAT) {
    stool(
      s2.x,s2.z,
      '#b89b7b'
    );
  }

  // 기존 보드게임 진열 선반.
  // 기존 shelfZ 함수 내부의 obst도 유지.

  shelfZ(
    -47.5,74,
    10,
    '#8d7054',
    1
  );

  // 선반 상단 작은 보드게임 박스.

  lvModel(
    -47.5,74,
    k => {
      for(let i=0;i<8;i++) {
        const h=.18+(i%3)*.035;

        k.R(
          .37,h,.72,
          [
            '#b3a0c6',
            '#a2bdac',
            '#d7b583',
            '#c99d9d'
          ][i%4],
          0,2.40+h/2,
          -4.25+i*1.20,
          .012,
          {},false
        );

        k.B(
          .012,.07,.48,
          '#eee1cc',
          .192,
          2.44+h/2,
          -4.25+i*1.20,
          {},false
        );
      }
    }
  );

  lvLight(
    -38.5,73.5,
    13,13,
    '#ffe8c5',
    .12
  );


  // ==========================================================
  // M5-J. 밴드 합주실
  // ==========================================================

  window.SHF={r:[-48,-29,82,98],d:[0,-32]};

  // ----------------------------------------------------------
  // 드럼 세트.
  // 원본 BANDSPOT[0] 기준 배치.
  // ----------------------------------------------------------

  {
    const d=BANDSPOT[0];

    lvModel(
      d.x+1.1,d.z,
      (k,g) => {
        const {B,R,C,E,T} = k;

        // 베이스 드럼.
        // 연주자 방향 -X.

        const drumGroup=new THREE.Group();
        const dk=A.kit(o=>drumGroup.add(o));

        dk.C(
          .50,.50,.50,
          '#b97d82',
          0,0,0,
          20
        );

        for(const s of [-1,1]) {
          dk.C(
            .51,.51,.035,
            '#bcc7ce',
            0,s*.25,0,
            20,{},false
          );

          dk.C(
            .456,.456,.025,
            '#e9e7db',
            0,s*.275,0,
            20,{},false
          );
        }

        for(let i=0;i<8;i++) {
          const a=i*TAU/8;

          dk.B(
            .035,.44,.035,
            '#aab7bf',
            Math.cos(a)*.50,
            0,
            Math.sin(a)*.50,
            {},false
          );
        }

        drumGroup.position.y=.50;
        drumGroup.rotation.z=PI/2;

        A.batch(drumGroup);
        g.add(drumGroup);

        // 탐 드럼 2개.
        // 원본 상대 좌표 유지.

        for(const dz of [-.9,.9]) {
          C(
            .35,.35,.30,
            '#bd8085',
            -.20,.75,dz,
            16
          );

          C(
            .36,.36,.035,
            '#c0ccd1',
            -.20,.90,dz,
            16,{},false
          );

          C(
            .31,.31,.023,
            '#f1eee3',
            -.20,.929,dz,
            16,{},false
          );

          C(
            .035,.035,.60,
            '#9caab4',
            -.20,.30,dz,
            8
          );

          for(let i=0;i<6;i++) {
            const a=i*TAU/6;

            B(
              .027,.25,.025,
              '#aab8bf',
              -.20+Math.cos(a)*.35,
              .75,
              dz+Math.sin(a)*.35,
              {},false
            );
          }
        }

        // 심벌.

        const cymbalX=-.40;
        const cymbalZ=-1.40;

        C(
          .023,.027,1.30,
          '#a5b3bd',
          cymbalX,.65,cymbalZ,
          8
        );

        C(
          .14,.45,.065,
          '#d3b67d',
          cymbalX,1.30,cymbalZ,
          20
        );

        C(
          .09,.12,.045,
          '#e3ca91',
          cymbalX,1.35,cymbalZ,
          14,{},false
        );

        E(
          .035,.025,.035,
          '#59666e',
          cymbalX,1.39,cymbalZ,
          {},8,false
        );

        for(let i=0;i<3;i++) {
          const a=i*TAU/3;

          k.rod(
            [
              cymbalX,.22,cymbalZ
            ],
            [
              cymbalX+Math.cos(a)*.27,
              .03,
              cymbalZ+Math.sin(a)*.27
            ],
            .018,
            '#8999a3',
            6
          );
        }

        // 드럼 스틱 2개.

        k.rod(
          [-.39,.955,.72],
          [-.01,.955,.96],
          .012,
          '#d4b88c',
          6
        );

        k.rod(
          [-.36,.963,1.03],
          [-.02,.963,.77],
          .012,
          '#d4b88c',
          6
        );
      }
    );

    stool(
      d.x,d.z,
      '#525460'
    );
  }

  // 기존 스피커 2개.
  // +X 방향으로 정면 배치.

  for(const z of [84,92]) {
    lvSpeaker(
      -46.5,z,
      PI/2,
      .8,1.2,1
    );
  }

  // ----------------------------------------------------------
  // 전자 키보드.
  // 원래 중심 -40.2,91 / 건반 방향 +X.
  // ----------------------------------------------------------

  lvModel(
    -40.2,91,
    (k,g) => {
      const {B,R,C} = k;

      R(
        1.40,.085,.50,
        '#505963',
        0,.95,0,
        .025
      );

      B(
        1.32,.020,.31,
        '#eeeae1',
        0,1.002,.065,
        {},false
      );

      // 흰 건반.

      const keys=24;
      const keyWidth=1.30/keys;

      for(let i=0;i<keys;i++) {
        const x=
          -.65+keyWidth*(i+.5);

        B(
          keyWidth-.004,
          .025,
          .31,
          '#f5f1e8',
          x,1.018,.065,
          {},false
        );

        // 검은 건반.

        if(![2,6].includes(i%7)) {
          B(
            keyWidth*.54,
            .035,
            .19,
            '#424b55',
            x+keyWidth*.46,
            1.048,-.005,
            {},false
          );
        }
      }

      // 조작 패널.

      B(
        1.31,.025,.105,
        '#687783',
        0,1.01,-.175,
        {},false
      );

      R(
        .23,.025,.075,
        '#a7d0bc',
        0,1.035,-.17,
        .008,
        lvEm('#85bba1',.35),
        false
      );

      for(const x of [-.53,-.42,.42,.53]) {
        C(
          .022,.022,.025,
          '#b9c4ca',
          x,1.042,-.17,
          8,{},false
        );
      }

      // 원래 지지대 높이 유지.

      for(const s of [-1,1]) {
        k.rod(
          [s*.48,.045,0],
          [-s*.48,.90,0],
          .035,
          '#6c7882',
          8
        );

        B(
          .13,.045,.46,
          '#7c8992',
          s*.48,.023,0
        );
      }
    },
    PI/2
  );

  // 원본 마이크.

  lvMic(-38.2,88);

  // ----------------------------------------------------------
  // 합주실 소파.
  // 원래 중심 -31.5,90 / 크기 .9 x 4.
  // ----------------------------------------------------------

  lvLongSofa(
    -31.5,90,
    4,.90,
    -PI/2,
    '#7d8ca6',
    '#626f8b'
  );

  obst(-31.5,90,.9,4);

  // ----------------------------------------------------------
  // 합주실 흡음 패널.
  // 실제 소리 및 음원 관련 로직은 추가하지 않음.
  // ----------------------------------------------------------

  lvModel(
    -47.68,90,
    k => {
      for(let i=0;i<6;i++) {
        const zz=-5.75+i*2.25;

        k.F(
          .085,1.72,1.35,
          i%2?'#80708f':'#625b79',
          0,1.65,zz,
          .018
        );

        for(let j=0;j<5;j++) {
          k.B(
            .025,1.52,.055,
            i%2?'#93829d':'#79738e',
            .055,
            1.65,
            zz-.45+j*.225,
            {},false
          );
        }
      }
    }
  );

  // 합주실 연주 구역 러그.

  {
    const rug=A.floor(
      7,6,
      -40,88,
      'carpet',
      '#746982',
      .019
    );

    rug.castShadow=false;

    add(rug);
  }

  lvLight(
    -40,88,
    9,8,
    '#c8b3e4',
    .15,
    .025
  );


  // ==========================================================
  // M5-K. 사내 펫 카페
  // ==========================================================

  window.SHF={r:[-48,-29,98,110],d:[0,-32]};

  // ----------------------------------------------------------
  // 치비 고양이.
  // 기존 고양이 위치와 털 색상 보존.
  // 실제 펫 AI 또는 이동 기능을 추가하지 않음.
  // ----------------------------------------------------------

  {
    const cat=(x,z,c)=>{
      lvModel(
        x,z,
        (k,g)=>{
          const {B,R,E,C,K}=k;

          // 몸통: 원본과 같이 X축 방향.

          E(
            .35,.25,.25,
            c,
            0,.25,0,
            {},12
          );

          // 가슴과 머리.

          E(
            .19,.20,.20,
            c,
            .26,.34,0,
            {},10
          );

          E(
            .22,.22,.20,
            c,
            .33,.46,0,
            {},14
          );

          const cream=
            c==='#555'
              ?'#b5b5b2'
              :'#f3e6ce';

          // 입 주변의 둥근 무늬.

          E(
            .085,.095,.125,
            cream,
            .51,.40,0,
            {},10,false
          );

          // 귀 2개.

          for(const dz of [-.115,.115]) {
            const ear=K(
              .091,.19,
              c,
              .32,.66,dz,
              4
            );

            ear.rotation.x=
              dz<0?.13:-.13;

            const inner=K(
              .055,.105,
              '#dcb1ae',
              .371,.65,dz,
              4
            );

            inner.rotation.z=-.16;

            // 눈.

            E(
              .022,.052,.037,
              '#3d4548',
              .52,.49,dz*.77,
              {},8,false
            );

            E(
              .010,.016,.010,
              '#fff9e8',
              .540,.509,dz*.77-.010,
              {},6,false
            );

            // 볼.

            E(
              .013,.025,.045,
              '#e0a5a0',
              .517,.408,dz,
              {},8,false
            );

            // 작은 발.

            for(const dx of [-.20,.19]) {
              E(
                .10,.075,.086,
                dx>0?cream:c,
                dx,.07,dz*1.40,
                {},9,false
              );
            }
          }

          // 코.

          E(
            .023,.024,.035,
            '#a67878',
            .596,.417,0,
            {},8,false
          );

          // 입.

          for(const s of [-1,1]) {
            k.rod(
              [.585,.395,0],
              [.584,.374,s*.035],
              .006,
              '#7a6262',
              5
            );
          }

          // 수염.

          for(const s of [-1,1]) {
            for(let i=0;i<2;i++) {
              k.rod(
                [
                  .53,
                  .405+i*.023,
                  s*.095
                ],
                [
                  .52-i*.035,
                  .39+i*.045,
                  s*.23
                ],
                .004,
                '#b0a49b',
                4
              );
            }
          }

          // 꼬리.

          lvCurve(
            g,
            [
              [-.27,.28,0],
              [-.45,.30,.04],
              [-.55,.42,.08],
              [-.49,.61,.08]
            ],
            .065,
            c,
            10,7
          );

          E(
            .065,.075,.065,
            c,
            -.49,.61,.08,
            {},8,false
          );

          // 주황색 고양이의 털 줄무늬.

          if(c==='#f2a33a'||c==='#c9a26b') {
            const stripe=
              c==='#f2a33a'
                ?'#bd803e'
                :'#a58056';

            for(let i=0;i<3;i++) {
              E(
                .031,.023,.16,
                stripe,
                -.17+i*.13,
                .477,0,
                {},8,false
              );
            }

            E(
              .07,.024,.020,
              stripe,
              .36,.655,0,
              {},8,false
            );
          }
        }
      );
    };

    for(const [x,z,c] of [
      [-43,101,'#f2a33a'],
      [-38,103,'#555'],
      [-34,100.5,'#fafafa'],
      [-40,107.5,'#c9a26b']
    ]) {
      cat(x,z,c);
    }
  }

  // ----------------------------------------------------------
  // 캣타워.
  // 기존 중심 -46,101 / 충돌 1.2 x 1.2.
  // ----------------------------------------------------------

  lvModel(
    -46,101,
    k => {
      const {B,R,W,F,C,E}=k;

      W(
        1.20,.10,1.20,
        '#b89d7c',
        0,.05,0,
        .045
      );

      F(
        1.15,.045,1.15,
        '#d6c1a3',
        0,.123,0,
        .018
      );

      // 중앙 스크래처.

      C(
        .25,.25,2.2,
        '#c5a67d',
        0,1.10,0,
        16,
        {
          map:A.pattern('fabric',3,8)
        }
      );

      // 스크래처의 줄 감김 표현.

      for(let i=0;i<18;i++) {
        C(
          .255,.255,.014,
          '#aa906e',
          0,.15+i*.109,0,
          12,{},false
        );
      }

      // 기존 세 개의 발판 높이.

      for(const y of [.8,1.5,2.2]) {
        W(
          1.20,.08,1.20,
          '#b69b78',
          0,y,0,
          .035
        );

        F(
          1.15,.055,1.15,
          '#e4d3b7',
          0,y+.065,0,
          .025
        );
      }

      // 1층 고양이 숨숨집.
      // 정면 +X.

      R(
        .68,.49,.72,
        '#c1a98b',
        0,.40,0,
        .065
      );

      const hole=C(
        .205,.205,.025,
        '#80715e',
        .353,.41,0,
        18,{},false
      );

      hole.rotation.z=PI/2;

      const ring=k.T(
        .21,.035,
        '#dcc5a6',
        .37,.41,0,
        20
      );

      ring.rotation.y=PI/2;

      // 매달린 작은 장난감.

      C(
        .008,.008,.32,
        '#b19e86',
        .38,1.29,.38,
        5,{},false
      );

      E(
        .075,.075,.075,
        '#d398ab',
        .38,1.10,.38,
        {},9,false
      );

      // 최상단 둥근 휴식 쿠션.

      F(
        .80,.12,.72,
        '#a9bba4',
        0,2.34,0,
        .055
      );
    }
  );

  obst(-46,101,1.2,1.2);

  // 기존 펫 카페 좌석.

  for(const p of PETSEAT) {
    lvFloorCushion(
      p.x,p.z,
      '#dfb7a4',
      .45
    );
  }

  // ----------------------------------------------------------
  // 벽 가까이에 있는 작은 반려동물 식기.
  // 장식이며 상호작용 및 충돌은 추가하지 않음.
  // ----------------------------------------------------------

  lvModel(
    -47.1,105.5,
    k => {
      for(const z of [-.30,.30]) {
        k.C(
          .19,.13,.095,
          z<0?'#9cb8aa':'#a3b8d0',
          0,.065,z,
          14
        );

        k.C(
          .145,.145,.018,
          z<0?'#9b7656':'#add5de',
          0,.121,z,
          14,{},false
        );

        const rim=k.T(
          .17,.017,
          '#e7e3d7',
          0,.119,z,
          16
        );

        rim.rotation.x=PI/2;
        rim.castShadow=false;
      }

      // 사료 알갱이.

      for(let i=0;i<7;i++) {
        const a=i*TAU/7;

        k.E(
          .028,.020,.025,
          '#b08965',
          Math.cos(a)*.09,
          .142,
          -.30+Math.sin(a)*.09,
          {},6,false
        );
      }
    }
  );

  // 펫 카페 바닥 발자국.

  const pawTex=A.canvas(
    'map_petcafe_paws',
    256,512,
    ctx=>{
      ctx.clearRect(0,0,256,512);

      for(let i=0;i<6;i++) {
        const xx=i%2?169:88;
        const yy=35+i*85;

        ctx.save();

        ctx.translate(xx,yy);
        ctx.rotate(i%2?.20:-.20);

        ctx.fillStyle=
          'rgba(143,113,87,.22)';

        ctx.beginPath();

        ctx.ellipse(
          0,12,21,17,
          0,0,TAU
        );

        ctx.fill();

        for(let j=0;j<4;j++) {
          ctx.beginPath();

          ctx.ellipse(
            -21+j*14,
            -12-Math.sin(j*PI/3)*8,
            7,10,
            0,0,TAU
          );

          ctx.fill();
        }

        ctx.restore();
      }
    }
  );

  lvPlane(
    2.20,4.4,
    new THREE.MeshLambertMaterial({
      map:pawTex,
      transparent:true,
      depthWrite:false
    }),
    -37,.022,104,
    -PI/2
  );

  lvLight(
    -39,104,
    12,10,
    '#ffe7c8',
    .13
  );


  // ==========================================================
  // M5-L. 남관 및 업무 구역 2
  //
  // 아래 원본 SHF 해제 위치까지 그대로 유지.
  // 원본 남관 화분은 활성 SHF 범위 밖이므로
  // 기존과 동일하게 좌표 이동이 적용되지 않음.
  // ==========================================================

  // ── 남관 ──

  for(const [x,z] of [
    [-2.5,51],
    [2.5,51],
    [-2.5,77],
    [2.5,77],
    [-24,50],
    [24,50]
  ]) {
    plant(x,z,1.1);
  }

  {
    const w2=signMesh(
      '업무 구역 2',
      3,.7,
      '#2f55e4',
      '#fff'
    );

    w2.position.set(
      0,2.4,48.3
    );

    add(w2);
  }

  window.SHF=null;

  // ----------------------------------------------------------
  // 업무 구역 2의 안내용 바닥 패턴.
  // 좌석 배치는 기존 layoutSeats / syncSeats 담당.
  // 여기서 임의의 deskAt 호출을 추가하지 않음.
  // ----------------------------------------------------------

  const work2WayTex=A.canvas(
    'map_work2_wayfinding',
    512,512,
    ctx=>{
      ctx.clearRect(0,0,512,512);

      ctx.strokeStyle=
        'rgba(213,223,235,.50)';

      ctx.lineWidth=4;

      ctx.strokeRect(15,15,482,482);
      ctx.strokeRect(25,25,462,462);

      ctx.fillStyle=
        'rgba(225,233,241,.65)';

      ctx.textAlign='center';
      ctx.textBaseline='middle';

      ctx.font='bold 132px sans-serif';

      ctx.fillText('02',256,207);

      ctx.font=
        'bold 34px "Malgun Gothic", sans-serif';

      ctx.fillText(
        '업무 구역',
        256,328
      );

      ctx.font='22px sans-serif';

      ctx.fillText(
        'WORKSPACE',
        256,376
      );
    }
  );

  lvPlane(
    3.8,3.8,
    new THREE.MeshLambertMaterial({
      map:work2WayTex,
      transparent:true,
      depthWrite:false
    }),
    0,.027,54,
    -PI/2
  );

  // 중앙 통행로의 바닥 마감선.
  // 기존 좌석 및 충돌 범위를 건드리지 않음.

  lvModel(
    0,64,
    k=>{
      for(const x of [-1.40,1.40]) {
        k.B(
          .035,.008,28,
          '#b2c0d3',
          x,.024,0,
          {},false
        );
      }
    }
  );


  // ==========================================================
  // M5-M. 사내 사우나
  //
  // 원래 사우나 모델 좌표에서 동관으로 이동.
  // 이동값 [54,-98] 절대 변경 금지.
  // ==========================================================

  window.SHF={r:[-25,-9,80,110],d:[54,-98]};

  // ----------------------------------------------------------
  // 사우나 2단 원목 좌석.
  // 원본 좌표, 높이, 충돌 크기 그대로.
  // ----------------------------------------------------------

  for(let t=0;t<2;t++) {
    const height=.45+t*.45;
    const zz=84.6+t*1.2;

    lvModel(
      -19.5,zz,
      k=>{
        const {B,R,W}=k;

        // 원래 좌석 본체.

        W(
          10,height,1.2,
          '#bc9669',
          0,height/2,0,
          .035
        );

        // 상단 슬랫.

        for(let i=0;i<7;i++) {
          W(
            10,.065,.153,
            i%2?'#d5b087':'#c5a077',
            0,height+.012,
            -.51+i*.17,
            .012
          );
        }

        // 앞쪽 수직 원목 마감.

        for(let i=0;i<40;i++) {
          B(
            .17,
            Math.max(.12,height-.11),
            .025,
            i%2?'#b8956e':'#c5a17b',
            -4.875+i*.25,
            height/2,
            .612,
            {},false
          );
        }

        W(
          10,.065,.065,
          '#9f7f5d',
          0,.06,.602,
          .012
        );

        W(
          10,.075,.09,
          '#d3b28d',
          0,height-.015,.595,
          .018
        );

        // 하부 간접조명.

        B(
          9.80,.028,.020,
          '#f3d9a5',
          0,.115,.635,
          lvEm('#dfa86b',.55),
          false
        );
      }
    );

    obst(
      -19.5,
      84.6+t*1.2,
      10,1.2
    );
  }

  // ----------------------------------------------------------
  // 사우나 원형 욕조 공용 모델.
  //
  // 원본 욕조 중심 및 반지름을 받아 사용.
  // 수면 높이 .5 유지.
  // ----------------------------------------------------------

  function lvSaunaBath(
    x,z,
    radius,
    hot=false
  ) {
    return lvModel(
      x,z,
      (k,g)=>{
        const {B,R,C,E,T}=k;

        // 바닥 받침.

        C(
          radius,radius-.055,.09,
          '#987b60',
          0,.045,0,
          32
        );

        // 원목 외부.

        C(
          radius-.025,
          radius-.085,
          .42,
          '#bd996e',
          0,.255,0,
          32,
          {
            map:A.pattern('wood',8,1)
          }
        );

        // 세로 판재 이음새.

        const n=Math.ceil(radius*13);

        for(let i=0;i<n;i++) {
          const a=i*TAU/n;

          const slat=B(
            .022,.35,.012,
            '#967453',
            Math.cos(a)*(radius-.005),
            .26,
            Math.sin(a)*(radius-.005),
            {},false
          );

          slat.rotation.y=-a+PI/2;
        }

        // 외부 금속 밴드.

        for(const y of [.13,.37]) {
          const band=T(
            radius-.015,
            .021,
            '#929d9e',
            0,y,0,
            32
          );

          band.rotation.x=PI/2;
          band.castShadow=false;
        }

        // 밝은 원목 테두리.

        const rim=T(
          radius-.085,
          .085,
          '#dec3a0',
          0,.51,0,
          36
        );

        rim.rotation.x=PI/2;

        // 수면: 따뜻한 욕조 / 냉탕.

        const waterColor=
          hot
            ?'#e5bc8a'
            :'#82c6d7';

        C(
          radius-.20,
          radius-.20,
          .035,
          waterColor,
          0,.50,0,
          32,
          {
            map:A.pattern('water',3,3),
            ...lvEm(
              hot?'#9b6845':'#4e91aa',
              hot?.20:.13
            )
          },
          false
        );

        // 수면 반사 링.

        for(let i=0;i<2;i++) {
          const ripple=T(
            radius*(.35+i*.25),
            .009,
            hot?'#f7dfb4':'#c8e9eb',
            0,.524,0,
            28,
            {
              transparent:true,
              opacity:.55-i*.14,
              depthWrite:false
            }
          );

          ripple.rotation.x=PI/2;
          ripple.castShadow=false;
        }

        // 수도꼭지.

        const tapX=radius-.14;

        k.rod(
          [tapX,.48,0],
          [tapX,.88,0],
          .035,
          '#aab9bf',
          8
        );

        lvCurve(
          g,
          [
            [tapX,.88,0],
            [tapX-.12,.95,0],
            [tapX-.31,.86,0]
          ],
          .031,
          '#b9c7cb',
          8,6
        );

        C(
          .055,.055,.045,
          '#99aab1',
          tapX,.91,0,
          10,{},false
        );

        // 물 온도 표시부.

        R(
          .26,.085,.20,
          '#6b7b82',
          -radius+.13,.56,0,
          .025,
          {},false
        );

        B(
          .15,.015,.09,
          hot?'#edc48f':'#a4d6e3',
          -radius+.13,
          .61,0,
          lvEm(
            hot?'#cba15e':'#73afc6',
            .40
          ),
          false
        );

        // 온탕의 작은 수증기.

        if(hot) {
          for(let i=0;i<6;i++) {
            const a=i*TAU/6;

            E(
              .10,.065,.10,
              '#f3e4ca',
              Math.cos(a)*radius*.50,
              .62+(i%3)*.11,
              Math.sin(a)*radius*.50,
              {
                transparent:true,
                opacity:.13,
                depthWrite:false
              },
              8,false
            );
          }
        }
      }
    );
  }

  // 기존 온탕.

  lvSaunaBath(
    -14,99,
    2.2,
    true
  );

  obst(-14,99,4.4,4.4);

  // 기존 냉탕.

  lvSaunaBath(
    -21,105,
    1.6,
    false
  );

  obst(-21,105,3.2,3.2);

  // ----------------------------------------------------------
  // 수건 보관함.
  // 기존 좌표 -10.5,108 / .8 x 1 x .6.
  // ----------------------------------------------------------

  lvModel(
    -10.5,108,
    k=>{
      const {B,R,W,F}=k;

      W(
        .80,1,.60,
        '#c3a47e',
        0,.50,0,
        .035
      );

      W(
        .82,.065,.62,
        '#d6b995',
        0,1.01,0,
        .025
      );

      R(
        .69,.72,.04,
        '#a88b6b',
        0,.53,.307,
        .018
      );

      for(const y of [.20,.52,.83]) {
        W(
          .69,.045,.25,
          '#d3b38d',
          0,y,.28,
          .012
        );
      }

      // 접은 수건 더미.

      for(let row=0;row<2;row++) {
        for(let i=0;i<3;i++) {
          F(
            .29,.065,.26,
            row===0
              ?'#f1ebdb'
              :'#a7bdb3',
            -.17+i%2*.33,
            .28+row*.32+Math.floor(i/2)*.07,
            .32,
            .018
          );
        }
      }

      // 보관함 위 작은 바구니.

      R(
        .52,.15,.40,
        '#b39a78',
        0,1.12,0,
        .035,
        {
          map:A.pattern('fabric',2,1)
        }
      );

      F(
        .38,.08,.28,
        '#eee6d5',
        0,1.22,0,
        .025
      );
    }
  );

  obst(-10.5,108,.8,.6);

  // ----------------------------------------------------------
  // 사우나 안내판.
  // SHF 적용을 위해 원래 좌표계 사용.
  // ----------------------------------------------------------

  lvSign(
    'sauna_info',
    'WOLLU SPA',
    '편안한 휴식',
    2.7,.65,
    -10.1,2.0,96,
    -PI/2,
    '#927659',
    '#f5e7c9'
  );

  // 사우나 바닥의 간접조명.

  lvLight(
    -19.5,87,
    10,6,
    '#ffd49b',
    .18
  );

  lvLight(
    -14,99,
    5.5,5.5,
    '#ffd6a1',
    .15
  );

  lvLight(
    -21,105,
    4.2,4.2,
    '#b7e0e8',
    .13
  );

  // 원본 사우나 종료 시 SHF 해제.

  window.SHF=null;


  // ==========================================================
  // M5-N. 기존 게임 로직 원본
  // ==========================================================
  //
  // 아래 annexFloor 선언부터 init3D 마지막 중괄호까지:
  //
  // 원본 map_src.js 코드 그대로.
  //
  // - 피킹용 바닥 객체
  // - smokeGeo
  // - areaObjs
  // - R3 초기화
  // - themeProps
  // - THEMEON 해제
  // - layoutSeats
  // - batchStatic
  // - syncSeats
  // - buildNav
  // - ZONES 라벨
  // - pointerdown
  // - pointermove
  // - pointerup
  // - pointercancel
  // - furnHover
  // - wheel
  // - ResizeObserver
  // - 아바타 / 가구 / NPC 동기화
  // - HUD / 맵 버튼 / 잠금 상태
  // - applyGQ
  // - requestAnimationFrame(loop)
  //
  // 아래 게임 로직에는 리팩터링 및 포맷 변경을 하지 않음.
  // ==========================================================

  const annexFloor=new THREE.Mesh(new THREE.PlaneGeometry(30,30),new THREE.MeshBasicMaterial({visible:false}));annexFloor.rotation.x=-Math.PI/2;annexFloor.position.set(-70,.01,0);add(annexFloor);
  const roofFloor=new THREE.Mesh(new THREE.PlaneGeometry(40,30),new THREE.MeshBasicMaterial({visible:false}));roofFloor.rotation.x=-Math.PI/2;roofFloor.position.set(70,.01,0);add(roofFloor);
  const smokeGeo=new THREE.SphereGeometry(.07,8,6);
  const areaObjs=[];{const v=new THREE.Vector3();for(const o of scene.children.slice(iB)){if(o===ring||o===selRing)continue;if(o.geometry&&o.geometry.parameters&&o.geometry.parameters.height===60)continue;o.getWorldPosition(v);areaObjs.push({o,a:areaKey(v.x)})}}
  R3={theme:THEME(),areaObjs,curArea:null,renderer,scene,camera,floors:[floor,roofFloor,annexFloor,wingFloor,eFloor,wFloor,sFloor],board,ring,selRing,sun,yaw:.4,pitch:.42,dist:9,last:performance.now(),ray:new THREE.Raycaster(),smoke:[],smokeGeo};
  try{themeProps(add,obst)}catch(e){console.warn('props',e)}THEMEON=null;
  {const v=new THREE.Vector3();for(const o of scene.children.slice(iB)){if(areaObjs.some(e=>e.o===o)||o===ring||o===selRing)continue;o.getWorldPosition(v);areaObjs.push({o,a:areaKey(v.x)})}}
  layoutSeats();
  try{R3.bs=batchStatic(scene,areaObjs,new Set([ring,selRing,floor,roofFloor,annexFloor,wingFloor,eFloor,wFloor,sFloor,board]))}catch(e){console.warn('batch',e)}
  syncSeats(true);
  buildNav();
  for(const q of ZONES){const d=document.createElement('div');d.className='zl';d.textContent=q.n;d.dataset.z=q.id;$('#tags').appendChild(d)}
  const pts=new Map();let down=null,pinch=null;const cv=renderer.domElement;
  cv.addEventListener('pointerdown',e=>{pts.set(e.pointerId,{x:e.clientX,y:e.clientY});try{cv.setPointerCapture(e.pointerId)}catch(_){}if(pts.size===2){const[a,b]=[...pts.values()];pinch={d:Math.hypot(a.x-b.x,a.y-b.y),dist:R3.dist};down=null;return}if(pts.size===1)down={x:e.clientX,y:e.clientY,yaw:R3.yaw,pitch:R3.pitch,drag:false,th:e.pointerType==='touch'?10:5}});
  cv.addEventListener('pointermove',e=>{if(!pts.has(e.pointerId))return;pts.set(e.pointerId,{x:e.clientX,y:e.clientY});if(pinch&&pts.size>=2){const[a,b]=[...pts.values()];const d=Math.hypot(a.x-b.x,a.y-b.y);R3.dist=Math.max(4,Math.min(34,pinch.dist*pinch.d/Math.max(20,d)));return}if(!down)return;if(e.pointerType==='mouse'&&(e.buttons===0||document.pointerLockElement)){if(e.buttons===0){down=null;pts.delete(e.pointerId)}return}const dx=e.clientX-down.x,dy=e.clientY-down.y;if(Math.abs(dx)+Math.abs(dy)>down.th)down.drag=true;if(down.drag){R3.yaw=down.yaw-dx*.008;R3.pitch=Math.max(.18,Math.min(1.4,down.pitch+dy*.006))}});
  cv.addEventListener('pointerup',e=>{pts.delete(e.pointerId);if(pinch){if(pts.size<2)pinch=null;down=null;return}if(down&&!down.drag)sceneClick(e);down=null});
  cv.addEventListener('pointercancel',e=>{pts.delete(e.pointerId);pinch=null;down=null});
  cv.addEventListener('pointermove',furnHover);
  setTimeout(()=>$('#hint3').classList.add('fade'),9000);
  cv.addEventListener('wheel',e=>{e.preventDefault();R3.dist=Math.max(4,Math.min(34,R3.dist*(e.deltaY>0?1.1:.9)))},{passive:false});
  new ResizeObserver(resize3D).observe(view);resize3D();
  updateAvatar(CID);syncFurn();updateNoticeBoard();for(const k of Peers.keys())updateAvatar(k);renderHud(true);npcSync();
  renderMapBtns();syncLocks();
  applyGQ();if(!loop.on){loop.on=1;requestAnimationFrame(loop)}}


// ============================================================
// PART M5 END
// init3D END
// MAP ART V2 전체 파트 작성 완료
// ============================================================
//
// 최종 적용 순서:
//
// 1. M1
//    MAPART 공용 라이브러리 + makeFurn
//
// 2. M2
//    makeFurn2
//
// 3. M3
//    init3D 시작 + 본관
//
// 4. M4
//    init3D 중간 + 옥상 / 별관 / 중앙 광장
//
// 5. M5
//    init3D 후반 + 동관 / 서관 / 남관 / 사우나
//    + 원본 엔진 초기화 로직 + 함수 종료
//
// ============================================================
//
// 최종 파일 구조 예시:
//
// const M = ...;            // 기존 전역 헬퍼 유지
// const mesh = ...;
// const box = ...;
// const cyl = ...;
// const sph = ...;
//
// const ZONES = [...];      // 기존 구역 데이터 유지
//
// const MAPART = ...;       // M1
//
// function makeFurn(t) {    // M1
//   ...
// }
//
// function makeFurn2(t,add) {// M2
//   ...
// }
//
// function init3D(){        // M3 시작
//
//   // M3 전체
//   // M4 전체
//   // M5 전체
//
// }                        // M5에서 이미 닫힘
//
// 나머지 기존 게임 함수와 데이터는 삭제하지 않음.
//
// ============================================================
//
// 테스트 체크리스트
//
// [문법]
// - M3~M5 사이에 추가 중괄호가 없는지
// - 기존 init3D가 중복 선언되지 않았는지
// - makeFurn / makeFurn2가 중복 선언되지 않았는지
//
// [게임 동작]
// - 출근 / 퇴근
// - 개인 자리 이동 및 착석
// - 회의실 착석
// - 엘리베이터 이동
// - 방별 상호작용
// - 노래방 / 명상 / 카페 / 수면
// - 펫 카페 / 보드게임 / 사우나
// - 가구 배치 / 회전 / 선택
// - 공지 게시판 업데이트
// - NPC 및 멀티플레이 아바타
// - 마우스 드래그 / 모바일 핀치 줌
//
// [렌더링]
// - 창문과 유리 파티션
// - 가구와 캐릭터의 착석 높이
// - 문틀과 이동 경로
// - SHF 적용 공간의 가구 위치
// - 바닥 텍스처의 겹침 여부
// - 벽면 간판 방향
// - 그림자 및 반투명 재질
//
// [성능]
// 개발자 콘솔에서 게임 렌더링 중 확인:
//
// console.table({
//   triangles:R3.renderer.info.render.triangles,
//   drawCalls:R3.renderer.info.render.calls,
//   geometries:R3.renderer.info.memory.geometries,
//   textures:R3.renderer.info.memory.textures
// });
//
// 목표:
// - 맵 삼각형 수 250,000 이하
// - 동일 재질 정적 메시 병합
// - 작은 소품 그림자 최소화
// - 모바일 LOWQ 정상 동작
//
// renderer.info.render.triangles는 현재 렌더링되는
// 프레임의 수치이며 캐릭터 등도 포함될 수 있음.
// 전체 맵 모델 자체의 삼각형 수와는 구분하여 측정.
//
// 실제 측정 결과에 따라 반복 좌석 / 화분 / 라운드 박스의
// 세그먼트 조절 및 추가 병합이 필요할 수 있음.
//
// ============================================================
// ALL PARTS COMPLETE — M1 / M2 / M3 / M4 / M5
// ============================================================