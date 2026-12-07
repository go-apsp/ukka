/* 台本024 舞台モード（図書室組み込み） — build-stage024-js.py が生成 */
function __stgStartEngine(){ if (window.__stgEngineStarted) return; window.__stgEngineStarted = true;
  (() => {
    'use strict';

    /* ================================================================
       定数・パーツスロット定義（水彩PNG差し替え対応）
       ================================================================ */
    const GROUND_Y = 435;
    const DEG = Math.PI / 180;
    const RAD = 180 / Math.PI;

    const PART_SLOTS = {
      jk: {
        backHair:  { x: -34, y: -14, width: 66, height: 98 },
        frontHair: { x: -26, y: -64, width: 52, height: 38 },
        sideHairL: { x: -10, y: -2,  width: 16, height: 50 },
        sideHairR: { x: -4,  y: -2,  width: 14, height: 44 },
        head:      { x: -24, y: -58, width: 48, height: 60 },
        neck:      { x: -12, y: -18, width: 24, height: 24 },
        torso:     { x: -22, y: -72, width: 44, height: 70 },
        ribbon:    { x: -12, y: -6,  width: 24, height: 20 },
        skirt:     { x: -30, y: -16, width: 60, height: 54 },
        upperArmR: { x: -10, y: -12, width: 20, height: 68 },
        foreArmR:  { x: -8,  y: -10, width: 16, height: 58 },
        handR:     { x: -6,  y: -3,  width: 13, height: 18 },
        upperArmL: { x: -10, y: -12, width: 20, height: 68 },
        foreArmL:  { x: -8,  y: -10, width: 16, height: 58 },
        handL:     { x: -6,  y: -3,  width: 13, height: 18 },
        thighR:    { x: -13, y: -12, width: 26, height: 84 },
        shinR:     { x: -10, y: -10, width: 20, height: 80 },
        footR:     { x: -10, y: -4,  width: 30, height: 16 },
        thighL:    { x: -13, y: -12, width: 26, height: 84 },
        shinL:     { x: -10, y: -10, width: 20, height: 80 },
        footL:     { x: -10, y: -4,  width: 30, height: 16 }
      },
      boy: {
        frontHair: { x: -26, y: -60, width: 52, height: 56 },
        hairTip:   { x: -16, y: -12, width: 32, height: 18 },
        head:      { x: -22, y: -54, width: 46, height: 56 },
        neck:      { x: -8,  y: -14, width: 16, height: 18 },
        torso:     { x: -22, y: -60, width: 44, height: 60 },
        hood:      { x: -26, y: -60, width: 22, height: 30 },
        hoodCordL: { x: -5,  y: -2,  width: 10, height: 24 },
        hoodCordR: { x: -5,  y: -2,  width: 10, height: 24 },
        upperArmR: { x: -9,  y: -10, width: 18, height: 56 },
        foreArmR:  { x: -7,  y: -8,  width: 14, height: 48 },
        handR:     { x: -6,  y: -3,  width: 12, height: 16 },
        upperArmL: { x: -9,  y: -10, width: 18, height: 56 },
        foreArmL:  { x: -7,  y: -8,  width: 14, height: 48 },
        handL:     { x: -6,  y: -3,  width: 12, height: 16 },
        thighR:    { x: -12, y: -10, width: 24, height: 64 },
        shinR:     { x: -9,  y: -8,  width: 18, height: 64 },
        footR:     { x: -10, y: -4,  width: 29, height: 16 },
        thighL:    { x: -12, y: -10, width: 24, height: 64 },
        shinL:     { x: -9,  y: -8,  width: 18, height: 64 },
        footL:     { x: -10, y: -4,  width: 29, height: 16 }
      }
    };

    /* ================================================================
       ユーティリティ
       ================================================================ */
    const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
    const lerp = (a, b, t) => a + (b - a) * t;
    const easeInOut = t => t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;

    /**
     * 2ボーンIK（解析解）
     * ローカル座標系（常に +X が前方、+Y が下方）で股関節→足首から膝と角度を算出
     */
    function solveTwoBoneIK(hipX, hipY, footX, footY, L1, L2) {
      const dx = footX - hipX;
      const dy = footY - hipY;
      const rawDist = Math.hypot(dx, dy);
      const minDist = Math.abs(L1 - L2) + 4;
      const maxDist = L1 + L2 - 0.6;
      const dist = clamp(rawDist, minDist, maxDist);

      const baseAngle = Math.atan2(dy, dx);
      const cosA = clamp((L1 * L1 + dist * dist - L2 * L2) / (2 * L1 * dist), -1, 1);
      const angleA = Math.acos(cosA);

      // 人間の膝は前方（+X側）に折れるため baseAngle - angleA
      const thighRad = baseAngle - angleA;
      const kneeX = hipX + Math.cos(thighRad) * L1;
      const kneeY = hipY + Math.sin(thighRad) * L1;
      const shinRad = Math.atan2(footY - kneeY, footX - kneeX);

      // SVGパーツは下向き(+Y = +90deg)を0度として描かれているため -90deg オフセット
      return {
        kneeX,
        kneeY,
        thighDeg: thighRad * RAD - 90,
        shinDeg: shinRad * RAD - 90,
        clampedFootX: hipX + Math.cos(baseAngle) * dist,
        clampedFootY: hipY + Math.sin(baseAngle) * dist
      };
    }

    /**
     * 簡易ばねダンパー更新
     */
    function stepSpring(s, target, stiffness, damping, dt) {
      const force = (target - s.val) * stiffness;
      s.vel = (s.vel + force * dt) * Math.exp(-damping * dt);
      s.val += s.vel * dt;
      return s.val;
    }

    /* ================================================================
       キャラクター生成ファクトリ
       ================================================================ */
    function createCharacter(id, config) {
      const q = sel => document.getElementById(`${id}-${sel}`);
      return {
        id,
        name: config.name,
        baseX: config.baseX,
        facing: config.facing, // 1: 右向き, -1: 左向き
        facingScale: config.facing, // スムーズ反転用
        dims: config.dims,
        breathFreq: config.breathFreq,
        breathPhase: config.breathPhase,

        // 現在の制御値（プリセット＋手動調整の合成先）
        ctrl: {
          hipX: 0,
          hipY: 0,
          torsoLean: 0,
          headTilt: 0,
          armR: 10,
          elbowR: -12,
          armL: -6,
          elbowL: -10,
          eyeLookX: 0,
          eyeLookY: 0,
          // 足目標（ローカル座標：0が基準スタンス）
          footRX: config.dims.stanceR,
          footRY: 0, // 0 = 接地, 負の値 = 地面から持ち上げ
          footLX: config.dims.stanceL,
          footLY: 0
        },

        // 手動スライダーによるオフセット
        manual: {
          hipX: 0, hipY: 0, torsoLean: 0, headTilt: 0,
          armR: 0, elbowR: 0, armL: 0, elbowL: 0,
          eyeLookX: 0, eyeLookY: 0
        },
        manualActive: false,

        // プリセット・表情・会話・リアクション状態
        preset: 'idle',
        presetTime: 0,
        expression: 'normal',
        talking: false,
        talkPhase: 0,

        // 自動まばたき
        blinkTimer: 2 + Math.random() * 3,
        blinkProgress: 0, // 0: 開, 1: 閉

        // ドラッグ・タップによるインタラクション衝動
        dragImpulseX: 0,
        dragImpulseY: 0,
        pointerLookX: 0,
        pointerLookY: 0,
        pointerLookWeight: 0,
        tapReaction: null, // { type, t, dur }

        // セカンダリ物理（ばね状態）
        prevHipX: 0,
        prevHeadX: 0,
        springs: {
          backHair:  { val: 0, vel: 0 },
          sideHairL: { val: 0, vel: 0 },
          sideHairR: { val: 0, vel: 0 },
          skirt:     { val: 0, vel: 0 },
          ribbon:    { val: 0, vel: 0 },
          hairTip:   { val: 0, vel: 0 },
          cordL:     { val: 0, vel: 0 },
          cordR:     { val: 0, vel: 0 }
        },

        // 最新の計算済み骨格座標（デバッグ描画用）
        debugJoints: {},

        // DOM参照キャッシュ
        dom: {
          root: q('root'),
          shadow: q('shadow'),
          pelvis: q('pelvis-root'),
          torso: q('torso-root'),
          neck: q('neck-root'),
          head: q('head-root'),
          armR: q('arm-r-root'),
          foreArmR: q('forearm-r-root'),
          handR: q('hand-r-root'),
          armL: q('arm-l-root'),
          foreArmL: q('forearm-l-root'),
          handL: q('hand-l-root'),
          legR: q('leg-r-root'),
          shinR: q('shin-r-root'),
          footR: q('foot-r-root'),
          legL: q('leg-l-root'),
          shinL: q('shin-l-root'),
          footL: q('foot-l-root'),
          // 揺れ物
          backHairAnchor: q('backhair-anchor'),
          sideHairL: q('sidehair-l-root'),
          sideHairR: q('sidehair-r-root'),
          skirt: q('skirt-root'),
          ribbon: q('ribbon-root'),
          hairTip: q('hairtip-root'),
          cordL: q('cord-l-root'),
          cordR: q('cord-r-root'),
          // 顔
          eyeL: q('eye-l'),
          eyeR: q('eye-r'),
          browL: q('brow-l'),
          browR: q('brow-r'),
          mouth: q('mouth'),
          blushL: q('blush-l'),
          blushR: q('blush-r')
        }
      };
    }

    const chars = {
      jk: createCharacter('jk', {
        name: '女子高生',
        baseX: 295,
        facing: 1,
        breathFreq: 1.85,
        breathPhase: 0,
        dims: {
          pelvisH: 134, // 地面からの基準腰高さ（身長約290px）
          thighLen: 64,
          shinLen: 64,
          footH: 10,
          torsoLen: 66,
          neckLen: 14,
          shoulderX: 2,
          shoulderY: -62,
          upperArmLen: 50,
          foreArmLen: 44,
          hipOffsetR: 5,
          hipOffsetL: -5,
          stanceR: 10,
          stanceL: -12
        }
      }),
      boy: createCharacter('boy', {
        name: '少年',
        baseX: 505,
        facing: -1,
        breathFreq: 2.25,
        breathPhase: 1.7,
        dims: {
          pelvisH: 104, // 地面からの基準腰高さ（身長約235px）
          thighLen: 50,
          shinLen: 50,
          footH: 9.5,
          torsoLen: 54,
          neckLen: 11,
          shoulderX: 2,
          shoulderY: -50,
          upperArmLen: 40,
          foreArmLen: 35,
          hipOffsetR: 4.5,
          hipOffsetL: -4.5,
          stanceR: 9,
          stanceL: -10
        }
      })
    };

    /* ================================================================
       プリセット登録システム（関数 & キーフレーム配列の両対応）
       ================================================================ */
    const presets = {};

    /**
     * キーフレーム配列形式を評価関数へ変換
     * 形式: { duration: 2.0, loop: true, keyframes: [ { t: 0, pose: {...} }, ... ] }
     */
    function compileKeyframePreset(def) {
      const duration = def.duration || 2.0;
      const loop = def.loop !== false;
      const kfs = [...def.keyframes].sort((a, b) => a.t - b.t);

      return (ch, t) => {
        const localT = loop ? (t % duration) : Math.min(t, duration);
        let k0 = kfs[0];
        let k1 = kfs[kfs.length - 1];
        for (let i = 0; i < kfs.length - 1; i++) {
          if (localT >= kfs[i].t && localT <= kfs[i + 1].t) {
            k0 = kfs[i];
            k1 = kfs[i + 1];
            break;
          }
        }
        const span = Math.max(0.0001, k1.t - k0.t);
        const alpha = easeInOut(clamp((localT - k0.t) / span, 0, 1));
        const out = {};
        const keys = new Set([...Object.keys(k0.pose), ...Object.keys(k1.pose)]);
        for (const key of keys) {
          const v0 = k0.pose[key] ?? 0;
          const v1 = k1.pose[key] ?? v0;
          out[key] = lerp(v0, v1, alpha);
        }
        return out;
      };
    }

    function registerPreset(name, fnOrDef) {
      if (typeof fnOrDef === 'function') {
        presets[name] = fnOrDef;
      } else if (fnOrDef && Array.isArray(fnOrDef.keyframes)) {
        presets[name] = compileKeyframePreset(fnOrDef);
      }
    }

    // 1. idle（自然体・呼吸・わずかな体重移動）
    registerPreset('idle', (ch, t) => {
      const sway = Math.sin(t * 1.05 + ch.breathPhase);
      return {
        hipX: sway * 4.5,
        hipY: Math.abs(sway) * 1.5,
        torsoLean: Math.sin(t * 0.9 + ch.breathPhase) * 1.6,
        headTilt: Math.sin(t * 0.75 + 0.5) * 2.5,
        armR: 10 + Math.sin(t * 1.05 + 0.4) * 3,
        elbowR: -14 - Math.sin(t * 1.05) * 2.5,
        armL: -7 - Math.sin(t * 1.05 + 0.4) * 3,
        elbowL: -11 - Math.sin(t * 1.05) * 2,
        footRX: ch.dims.stanceR,
        footRY: 0,
        footLX: ch.dims.stanceL,
        footLY: 0
      };
    });

    // 2. talk（自然な身振り手振り＋口パク）
    registerPreset('talk', (ch, t) => {
      const g1 = Math.sin(t * 3.1 + ch.breathPhase);
      const g2 = Math.sin(t * 1.9 + 1.1);
      return {
        hipX: g2 * 5,
        hipY: 2 + Math.abs(g1) * 2,
        torsoLean: 3 + g2 * 3.5,
        headTilt: Math.sin(t * 2.4) * 5.5,
        armR: -22 + g1 * 18,
        elbowR: -62 + Math.cos(t * 3.1) * 18,
        armL: -14 - g2 * 14,
        elbowL: -46 + g1 * 14,
        footRX: ch.dims.stanceR,
        footRY: 0,
        footLX: ch.dims.stanceL,
        footLY: 0
      };
    });

    // 3. walk（その場歩行・IK接地＋腕振り＋髪・裾揺れ）
    registerPreset('walk', (ch, t) => {
      const w = t * 5.0 + (ch.id === 'boy' ? 0.8 : 0);
      const stride = ch.id === 'jk' ? 24 : 20;
      const lift = ch.id === 'jk' ? 18 : 16;

      const rPhase = Math.sin(w);
      const lPhase = Math.sin(w + Math.PI);
      const rLift = Math.max(0, Math.cos(w)) * lift;
      const lLift = Math.max(0, Math.cos(w + Math.PI)) * lift;

      return {
        hipX: Math.sin(w) * 3,
        hipY: 4 + Math.abs(Math.sin(w)) * 6,
        torsoLean: 5 + Math.cos(w * 2) * 1.5,
        headTilt: Math.sin(w) * 2,
        armR: -rPhase * 28,
        elbowR: -22 - Math.max(0, -rPhase) * 24,
        armL: -lPhase * 28,
        elbowL: -22 - Math.max(0, -lPhase) * 24,
        footRX: rPhase * stride,
        footRY: -rLift,
        footLX: lPhase * stride,
        footLY: -lLift
      };
    });

    // 4. wave（笑顔で手を振る）
    registerPreset('wave', (ch, t) => {
      const wave = Math.sin(t * 7.5);
      return {
        hipX: -4 + Math.sin(t * 2.5) * 3,
        hipY: 1,
        torsoLean: -2 + Math.sin(t * 2.5) * 2,
        headTilt: 7 + Math.sin(t * 3.7) * 3,
        armR: -124 + wave * 12,
        elbowR: -32 + wave * 18,
        armL: 6,
        elbowL: -16,
        footRX: ch.dims.stanceR,
        footRY: 0,
        footLX: ch.dims.stanceL,
        footLY: 0
      };
    });

    // 5. bow（腰から折る生身のお辞儀・キーフレーム配列形式の見本）
    registerPreset('bow', {
      duration: 2.8,
      loop: true,
      keyframes: [
        { t: 0.0, pose: { hipX: 0,  hipY: 0,  torsoLean: 0,  headTilt: 0,  armR: 8,  elbowR: -12, armL: -4, elbowL: -10 } },
        { t: 0.7, pose: { hipX: -8, hipY: 8,  torsoLean: 36, headTilt: 12, armR: 20, elbowR: -8,  armL: 16, elbowL: -8  } },
        { t: 1.5, pose: { hipX: -8, hipY: 8,  torsoLean: 36, headTilt: 12, armR: 20, elbowR: -8,  armL: 16, elbowL: -8  } },
        { t: 2.3, pose: { hipX: 0,  hipY: 0,  torsoLean: 0,  headTilt: 0,  armR: 8,  elbowR: -12, armL: -4, elbowL: -10 } },
        { t: 2.8, pose: { hipX: 0,  hipY: 0,  torsoLean: 0,  headTilt: 0,  armR: 8,  elbowR: -12, armL: -4, elbowL: -10 } }
      ]
    });

    // 6. crouch（膝をしっかり曲げてしゃがむ・女子高生が少年の目線に合わせる動作にも使える）
    registerPreset('crouch', (ch, t) => {
      const depth = ch.id === 'jk' ? 54 : 42;
      return {
        hipX: -6 + Math.sin(t * 1.4) * 2,
        hipY: depth + Math.sin(t * 1.8) * 1.5,
        torsoLean: 16,
        headTilt: -8 + Math.sin(t * 1.3) * 2,
        armR: -18,
        elbowR: -48,
        armL: -12,
        elbowL: -42,
        footRX: ch.dims.stanceR + 4,
        footRY: 0,
        footLX: ch.dims.stanceL - 4,
        footLY: 0
      };
    });

    // 7. hop（うれしそうに小さく弾む）
    registerPreset('hop', (ch, t) => {
      const cyc = (t * 2.4 + (ch.id === 'boy' ? 0.35 : 0)) % 1;
      let hipY = 0, air = 0, armUp = 0;
      if (cyc < 0.25) {
        // 予備動作（しゃがみ）
        const p = easeInOut(cyc / 0.25);
        hipY = p * 22;
        armUp = p * 18;
      } else if (cyc < 0.72) {
        // 跳躍中
        const p = (cyc - 0.25) / 0.47;
        const arc = Math.sin(p * Math.PI);
        hipY = -arc * 36;
        air = arc * 26;
        armUp = -arc * 78;
      } else {
        // 着地クッション
        const p = (cyc - 0.72) / 0.28;
        hipY = Math.sin(p * Math.PI) * 14;
      }
      return {
        hipX: 0,
        hipY,
        torsoLean: air > 2 ? -4 : 5,
        headTilt: air > 2 ? -5 : 2,
        armR: 12 + armUp,
        elbowR: -24 - (air > 2 ? 24 : 0),
        armL: -8 + armUp * 0.9,
        elbowL: -20 - (air > 2 ? 22 : 0),
        footRX: ch.dims.stanceR,
        footRY: -air,
        footLX: ch.dims.stanceL,
        footLY: -air
      };
    });

    // 8. lookPartner（お互いに顔を向けて視線を合わせる）
    registerPreset('lookPartner', (ch, t) => {
      const sway = Math.sin(t * 1.2 + ch.breathPhase);
      const isJK = ch.id === 'jk';
      return {
        hipX: sway * 3,
        hipY: isJK ? 6 : 0, // 女子高生はわずかに体を傾けて目線を合わせる
        torsoLean: isJK ? 8 : -2,
        headTilt: isJK ? 8 : -7,
        armR: isJK ? -14 : 6,
        elbowR: isJK ? -38 : -16,
        armL: -6,
        elbowL: -14,
        eyeLookX: 0.45,
        eyeLookY: isJK ? 0.35 : -0.35,
        footRX: ch.dims.stanceR,
        footRY: 0,
        footLX: ch.dims.stanceL,
        footLY: 0
      };
    });

    /* ================================================================
       表情レンダリング
       ================================================================ */
    const EXPRESSIONS = {
      normal:    { browY: 0,  browTilt: 0,  mouth: 'M-4,0 Q0,2.2 4,0',                  blush: 0.20, winkR: false },
      smile:     { browY: -1, browTilt: -3, mouth: 'M-5,-0.5 Q0,5.2 5,-0.5',            blush: 0.36, winkR: false },
      warm:      { browY: -1, browTilt: -4, mouth: 'M-4.5,0 Q0,3.8 4.5,0',              blush: 0.34, winkR: false },
      curious:   { browY: -2, browTilt: 4,  mouth: 'M-2.2,0.5 Q0,2.6 2.2,0.5',          blush: 0.18, winkR: false },
      surprised: { browY: -4, browTilt: 0,  mouth: 'M-2.6,0 A2.6,3.2 0 1,0 2.6,0 A2.6,3.2 0 1,0 -2.6,0', blush: 0.24, winkR: false },
      wistful:   { browY: 1,  browTilt: 7,  mouth: 'M-3.8,1.5 Q0,-0.4 3.8,1.5',         blush: 0.14, winkR: false },
      shy:       { browY: 0,  browTilt: 5,  mouth: 'M-3.5,0.6 Q0,2.2 3.5,0.6',          blush: 0.62, winkR: false },
      serious:   { browY: 2,  browTilt: -7, mouth: 'M-4,1 L4,1',                        blush: 0.10, winkR: false },
      wink:      { browY: -1, browTilt: -3, mouth: 'M-5,-0.5 Q0,5 5,-0.5',              blush: 0.38, winkR: true  }
    };

    function updateFace(ch, dt) {
      const expr = EXPRESSIONS[ch.expression] || EXPRESSIONS.normal;
      const d = ch.dom;

      // 自動まばたき
      ch.blinkTimer -= dt;
      if (ch.blinkTimer <= 0) {
        ch.blinkTimer = 2.6 + Math.random() * 3.4;
        ch.blinkProgress = 1;
      } else if (ch.blinkProgress > 0) {
        ch.blinkProgress = Math.max(0, ch.blinkProgress - dt * 7.5);
      }
      const blinkH = ch.blinkProgress > 0.35 ? 12.8 : 0;

      // 視線（手動/プリセット + ポインタ追従のブレンド）
      const lookX = clamp(ch.ctrl.eyeLookX + ch.pointerLookX * ch.pointerLookWeight, -1, 1);
      const lookY = clamp(ch.ctrl.eyeLookY + ch.pointerLookY * ch.pointerLookWeight, -1, 1);

      const updateEye = (eyeEl, isWink) => {
        const pupil = eyeEl.querySelector('.pupil-group');
        const cover = eyeEl.querySelector('.blink-cover');
        if (pupil) {
          pupil.setAttribute('transform', `translate(${(lookX * 1.9).toFixed(2)}, ${(lookY * 1.5).toFixed(2)})`);
        }
        if (cover) {
          cover.setAttribute('height', isWink ? '12.8' : blinkH.toFixed(1));
        }
      };

      updateEye(d.eyeL, false);
      updateEye(d.eyeR, expr.winkR);

      // 眉
      const by = expr.browY;
      const bt = expr.browTilt;
      d.browL.setAttribute('transform', `translate(0, ${by}) rotate(${-bt}, -6, -33)`);
      d.browR.setAttribute('transform', `translate(0, ${by}) rotate(${bt}, 11, -33)`);

      // チーク
      d.blushL.setAttribute('fill-opacity', expr.blush);
      d.blushR.setAttribute('fill-opacity', expr.blush);

      // 口（会話中は口パクを合成）
      if (ch.talking) {
        ch.talkPhase += dt * 13.5;
        const open = (Math.sin(ch.talkPhase) * 0.5 + 0.5) * 4.2 + 0.8;
        d.mouth.setAttribute('d', `M-4,0 Q0,${open.toFixed(1)} 4,0 Q0,${(-open * 0.35).toFixed(1)} -4,0 Z`);
        d.mouth.setAttribute('fill', '#c96863');
      } else {
        d.mouth.setAttribute('d', expr.mouth);
        d.mouth.setAttribute('fill', ch.expression === 'surprised' ? '#c96863' : 'none');
      }
    }

    /* ================================================================
       キャラクター骨格・IK・セカンダリ物理の更新
       ================================================================ */
    function updateCharacter(ch, dt, globalT) {
      ch.presetTime += dt;

      // 1. プリセット評価
      const presetFn = presets[ch.preset] || presets.idle;
      const p = presetFn(ch, ch.presetTime) || {};

      // 2. タップリアクションの加算
      let reactHead = 0, reactHipY = 0, reactArmR = 0;
      if (ch.tapReaction) {
        ch.tapReaction.t += dt;
        const r = ch.tapReaction;
        const u = clamp(r.t / r.dur, 0, 1);
        const env = Math.sin(u * Math.PI);
        if (r.type === 'nod') {
          reactHead = Math.sin(u * Math.PI * 2) * 12;
        } else if (r.type === 'surprise') {
          reactHipY = -env * 10;
          reactArmR = -env * 28;
        } else if (r.type === 'happy') {
          reactHipY = -env * 14;
          reactHead = env * 8;
        }
        if (u >= 1) ch.tapReaction = null;
      }

      // 3. ドラッグ衝動の減衰
      ch.dragImpulseX *= Math.exp(-7 * dt);
      ch.dragImpulseY *= Math.exp(-7 * dt);

      // 4. 制御値の合成（スムーズ補間）
      const m = ch.manual;
      const blend = 1 - Math.exp(-12 * dt);
      const target = {
        hipX: (p.hipX ?? 0) + m.hipX + ch.dragImpulseX,
        hipY: clamp((p.hipY ?? 0) + m.hipY + reactHipY + ch.dragImpulseY, -45, 72),
        torsoLean: clamp((p.torsoLean ?? 0) + m.torsoLean + ch.dragImpulseX * 0.35, -24, 48),
        headTilt: clamp((p.headTilt ?? 0) + m.headTilt + reactHead, -30, 30),
        armR: clamp((p.armR ?? 10) + m.armR + reactArmR, -155, 85),
        elbowR: clamp((p.elbowR ?? -12) + m.elbowR, -135, 10),
        armL: clamp((p.armL ?? -6) + m.armL, -155, 85),
        elbowL: clamp((p.elbowL ?? -10) + m.elbowL, -135, 10),
        eyeLookX: clamp((p.eyeLookX ?? 0) + m.eyeLookX, -1, 1),
        eyeLookY: clamp((p.eyeLookY ?? 0) + m.eyeLookY, -1, 1),
        footRX: p.footRX ?? ch.dims.stanceR,
        footRY: p.footRY ?? 0,
        footLX: p.footLX ?? ch.dims.stanceL,
        footLY: p.footLY ?? 0
      };

      for (const k in target) {
        ch.ctrl[k] = lerp(ch.ctrl[k], target[k], blend);
      }

      // 向き反転のスムーズ補間
      ch.facingScale = lerp(ch.facingScale, ch.facing, 1 - Math.exp(-14 * dt));

      // 5. 生きた呼吸モーション
      const breath = Math.sin(globalT * ch.breathFreq + ch.breathPhase);
      const breathY = breath * 1.4;
      const breathShoulder = breath * 1.6;

      // 6. 骨盤・両脚2ボーンIK計算（ローカル座標系：原点=(baseX, GROUND_Y)）
      const dims = ch.dims;
      const pelvisX = ch.ctrl.hipX;
      const pelvisY = -dims.pelvisH + ch.ctrl.hipY + breathY * 0.4;

      // 足首の目標位置（地面は y = 0、足裏は footH 分だけ下なので足首は -footH）
      const footRX = ch.ctrl.footRX;
      const footRY = -dims.footH + ch.ctrl.footRY;
      const footLX = ch.ctrl.footLX;
      const footLY = -dims.footH + ch.ctrl.footLY;

      const hipRX = pelvisX + dims.hipOffsetR;
      const hipRY = pelvisY;
      const hipLX = pelvisX + dims.hipOffsetL;
      const hipLY = pelvisY;

      const ikR = solveTwoBoneIK(hipRX, hipRY, footRX, footRY, dims.thighLen, dims.shinLen);
      const ikL = solveTwoBoneIK(hipLX, hipLY, footLX, footLY, dims.thighLen, dims.shinLen);

      // 7. DOM変換の適用
      const d = ch.dom;
      d.root.setAttribute('transform', `translate(${ch.baseX}, ${GROUND_Y}) scale(${ch.facingScale.toFixed(3)}, 1)`);

      // 後ろ脚（左脚）
      d.legL.setAttribute('transform', `translate(${hipLX.toFixed(2)}, ${hipLY.toFixed(2)}) rotate(${ikL.thighDeg.toFixed(2)})`);
      d.shinL.setAttribute('transform', `translate(0, ${dims.thighLen}) rotate(${(ikL.shinDeg - ikL.thighDeg).toFixed(2)})`);
      const footLAngle = ch.ctrl.footLY < -2 ? (-ikL.shinDeg + 12) : (-ikL.shinDeg);
      d.footL.setAttribute('transform', `translate(0, ${dims.shinLen}) rotate(${footLAngle.toFixed(2)})`);

      // 前脚（右脚）※pelvis-root内ではなく、pelvis基準のローカル補正で正確に配置
      d.pelvis.setAttribute('transform', `translate(${pelvisX.toFixed(2)}, ${pelvisY.toFixed(2)})`);
      d.legR.setAttribute('transform', `translate(${dims.hipOffsetR}, 0) rotate(${ikR.thighDeg.toFixed(2)})`);
      d.shinR.setAttribute('transform', `translate(0, ${dims.thighLen}) rotate(${(ikR.shinDeg - ikR.thighDeg).toFixed(2)})`);
      const footRAngle = ch.ctrl.footRY < -2 ? (-ikR.shinDeg + 12) : (-ikR.shinDeg);
      d.footR.setAttribute('transform', `translate(0, ${dims.shinLen}) rotate(${footRAngle.toFixed(2)})`);

      // 体幹・首・頭（フォワードキネマティクス）
      const torsoDeg = ch.ctrl.torsoLean;
      d.torso.setAttribute('transform', `translate(0, ${breathY.toFixed(2)}) rotate(${torsoDeg.toFixed(2)})`);

      const neckDeg = -torsoDeg * 0.45 + ch.ctrl.headTilt * 0.35;
      const headDeg = -torsoDeg * 0.25 + ch.ctrl.headTilt * 0.65;
      d.neck.setAttribute('transform', `translate(0, ${-dims.torsoLen}) rotate(${neckDeg.toFixed(2)})`);
      d.head.setAttribute('transform', `translate(0, ${-dims.neckLen}) rotate(${headDeg.toFixed(2)})`);

      // 右腕（手前・torsoの子）
      const armRDeg = ch.ctrl.armR - torsoDeg * 0.35 + breathShoulder;
      d.armR.setAttribute('transform', `translate(${dims.shoulderX}, ${dims.shoulderY}) rotate(${armRDeg.toFixed(2)})`);
      d.foreArmR.setAttribute('transform', `translate(0, ${dims.upperArmLen}) rotate(${ch.ctrl.elbowR.toFixed(2)})`);
      d.handR.setAttribute('transform', `translate(0, ${dims.foreArmLen})`);

      // 左腕（奥側・root直下なので肩のワールド位置を算出して配置）
      const torsoRad = torsoDeg * DEG;
      const shLocalX = dims.shoulderX - 4;
      const shLocalY = dims.shoulderY + breathY;
      const shLX = pelvisX + shLocalX * Math.cos(torsoRad) - shLocalY * Math.sin(torsoRad);
      const shLY = pelvisY + shLocalX * Math.sin(torsoRad) + shLocalY * Math.cos(torsoRad);
      const armLDeg = ch.ctrl.armL + torsoDeg * 0.55 - breathShoulder;
      d.armL.setAttribute('transform', `translate(${shLX.toFixed(2)}, ${shLY.toFixed(2)}) rotate(${armLDeg.toFixed(2)})`);
      d.foreArmL.setAttribute('transform', `translate(0, ${dims.upperArmLen}) rotate(${ch.ctrl.elbowL.toFixed(2)})`);
      d.handL.setAttribute('transform', `translate(0, ${dims.foreArmLen})`);

      // 8. セカンダリ物理（ばねダンパーで髪・スカート・パーカー紐を揺らす）
      const hipVelX = (pelvisX - ch.prevHipX) / Math.max(dt, 0.008);
      ch.prevHipX = pelvisX;
      const drive = clamp(-hipVelX * 0.14, -18, 18);

      // 頭のローカル位置算出（女子高生の後ろ髪アンカー用）
      const neckX = pelvisX + (0) * Math.cos(torsoRad) - (-dims.torsoLen + breathY) * Math.sin(torsoRad);
      const neckY = pelvisY + (0) * Math.sin(torsoRad) + (-dims.torsoLen + breathY) * Math.cos(torsoRad);
      const headTotalRad = (torsoDeg + neckDeg + headDeg) * DEG;
      const headX = neckX - (-dims.neckLen) * Math.sin((torsoDeg + neckDeg) * DEG);
      const headY = neckY + (-dims.neckLen) * Math.cos((torsoDeg + neckDeg) * DEG);

      if (ch.id === 'jk') {
        const bh = stepSpring(ch.springs.backHair, drive * 1.1 - torsoDeg * 0.35, 42, 4.5, dt);
        const shL = stepSpring(ch.springs.sideHairL, drive * 0.9 - headDeg * 0.5, 55, 5.2, dt);
        const shR = stepSpring(ch.springs.sideHairR, drive * 0.85 - headDeg * 0.5, 58, 5.4, dt);
        const sk = stepSpring(ch.springs.skirt, drive * 0.75 + (ikR.thighDeg + ikL.thighDeg) * 0.18, 48, 5.5, dt);
        const rb = stepSpring(ch.springs.ribbon, drive * 0.6 - torsoDeg * 0.4, 65, 6.0, dt);

        d.backHairAnchor.setAttribute('transform', `translate(${headX.toFixed(2)}, ${(headY - 26).toFixed(2)}) rotate(${(headTotalRad * RAD * 0.45 + bh).toFixed(2)})`);
        d.sideHairL.setAttribute('transform', `translate(-18, -32) rotate(${shL.toFixed(2)})`);
        d.sideHairR.setAttribute('transform', `translate(19, -30) rotate(${shR.toFixed(2)})`);
        d.skirt.setAttribute('transform', `rotate(${sk.toFixed(2)})`);
        d.ribbon.setAttribute('transform', `translate(2, -57) rotate(${rb.toFixed(2)})`);
      } else {
        const ht = stepSpring(ch.springs.hairTip, drive * 1.2 - headDeg * 0.6, 60, 4.8, dt);
        const cL = stepSpring(ch.springs.cordL, drive * 1.1 - torsoDeg * 0.7, 52, 4.2, dt);
        const cR = stepSpring(ch.springs.cordR, drive * 1.0 - torsoDeg * 0.7, 48, 4.0, dt);

        d.hairTip.setAttribute('transform', `translate(-3, -53) rotate(${ht.toFixed(2)})`);
        d.cordL.setAttribute('transform', `translate(-4, -52) rotate(${cL.toFixed(2)})`);
        d.cordR.setAttribute('transform', `translate(5, -52) rotate(${cR.toFixed(2)})`);
      }

      // 9. 接地影の更新（ジャンプ等で浮くと薄く小さく）
      const avgLift = Math.max(0, -(ch.ctrl.footRY + ch.ctrl.footLY) * 0.5);
      const shadowScale = clamp(1 - avgLift * 0.012, 0.55, 1.05);
      const shadowX = ch.baseX + pelvisX * ch.facingScale;
      d.shadow.setAttribute('cx', shadowX.toFixed(1));
      d.shadow.setAttribute('rx', ((ch.id === 'jk' ? 44 : 36) * shadowScale).toFixed(1));
      d.shadow.setAttribute('fill-opacity', (0.28 * shadowScale).toFixed(2));

      // 10. 表情・まばたき・口パク更新
      updateFace(ch, dt);

      // 11. デバッグ描画用のワールド座標を保存
      const toW = (lx, ly) => ({ x: ch.baseX + lx * ch.facingScale, y: GROUND_Y + ly });
      ch.debugJoints = {
        pelvis: toW(pelvisX, pelvisY),
        comGround: toW(pelvisX, 0),
        neck: toW(neckX, neckY),
        head: toW(headX, headY - 24),
        hipR: toW(hipRX, hipRY),
        kneeR: toW(ikR.kneeX, ikR.kneeY),
        footR: toW(ikR.clampedFootX, ikR.clampedFootY + dims.footH),
        hipL: toW(hipLX, hipLY),
        kneeL: toW(ikL.kneeX, ikL.kneeY),
        footL: toW(ikL.clampedFootX, ikL.clampedFootY + dims.footH)
      };
    }

    /* ================================================================
       骨格・IK・重心デバッグオーバーレイ描画
       ================================================================ */
    let debugEnabled = false;
    const debugLayer = document.getElementById('debug-layer');

    function renderDebug() {
      if (!debugEnabled) return;
      let html = '';
      for (const id of ['jk', 'boy']) {
        const j = chars[id].debugJoints;
        if (!j.pelvis) continue;
        const col = id === 'jk' ? '#e85d5d' : '#e6a23c';
        // 重心垂直ライン
        html += `<line x1="${j.pelvis.x}" y1="${j.pelvis.y}" x2="${j.comGround.x}" y2="${j.comGround.y}" stroke="${col}" stroke-width="1.5" stroke-dasharray="4 3" opacity="0.8"/>`;
        html += `<circle cx="${j.comGround.x}" cy="${j.comGround.y}" r="4" fill="${col}"/>`;
        // 背骨
        html += `<line x1="${j.pelvis.x}" y1="${j.pelvis.y}" x2="${j.neck.x}" y2="${j.neck.y}" stroke="#2ecc71" stroke-width="2.5"/>`;
        html += `<line x1="${j.neck.x}" y1="${j.neck.y}" x2="${j.head.x}" y2="${j.head.y}" stroke="#2ecc71" stroke-width="2"/>`;
        // 左脚IK
        html += `<polyline points="${j.hipL.x},${j.hipL.y} ${j.kneeL.x},${j.kneeL.y} ${j.footL.x},${j.footL.y}" fill="none" stroke="#3498db" stroke-width="2" opacity="0.75"/>`;
        // 右脚IK
        html += `<polyline points="${j.hipR.x},${j.hipR.y} ${j.kneeR.x},${j.kneeR.y} ${j.footR.x},${j.footR.y}" fill="none" stroke="#00bcd4" stroke-width="2.5"/>`;
        // 関節ドット
        for (const pt of [j.pelvis, j.neck, j.kneeR, j.footR, j.kneeL, j.footL]) {
          html += `<circle cx="${pt.x}" cy="${pt.y}" r="3.5" fill="#fff" stroke="#222" stroke-width="1.2"/>`;
        }
      }
      debugLayer.innerHTML = html;
    }

    /* ================================================================
       カメラ（viewBox スムーズ補間）
       ================================================================ */
    const stageSvg = document.getElementById('stage-svg');
    const CAMERAS = {
      both: { x: 0,   y: 0,  w: 800, h: 500 },
      jk:   { x: 115, y: 75, w: 360, h: 390 },
      boy:  { x: 335, y: 120, w: 340, h: 345 }
    };
    let camCurrent = { ...CAMERAS.both };
    let camTarget = { ...CAMERAS.both };

    function setCamera(mode) {
      camTarget = { ...(CAMERAS[mode] || CAMERAS.both) };
    }

    function updateCamera(dt) {
      const k = 1 - Math.exp(-8 * dt);
      camCurrent.x = lerp(camCurrent.x, camTarget.x, k);
      camCurrent.y = lerp(camCurrent.y, camTarget.y, k);
      camCurrent.w = lerp(camCurrent.w, camTarget.w, k);
      camCurrent.h = lerp(camCurrent.h, camTarget.h, k);
      stageSvg.setAttribute('viewBox', `${camCurrent.x.toFixed(1)} ${camCurrent.y.toFixed(1)} ${camCurrent.w.toFixed(1)} ${camCurrent.h.toFixed(1)}`);
    }

    /* ================================================================
       水彩PNG差し替えAPI
       ================================================================ */
    function setPartImages(charId, imageMap) {
      const targets = charId === 'both' ? ['jk', 'boy'] : [charId];
      for (const cid of targets) {
        const slots = PART_SLOTS[cid];
        if (!slots) continue;
        for (const [partName, url] of Object.entries(imageMap || {})) {
          const g = document.getElementById(`${cid}-part-${partName}`);
          if (!g) continue;
          const fb = g.querySelector('.svg-fallback');
          const img = g.querySelector('.img-slot');
          if (url) {
            const box = slots[partName] || { x: -25, y: -25, width: 50, height: 50 };
            img.setAttribute('href', url);
            img.setAttribute('x', box.x);
            img.setAttribute('y', box.y);
            img.setAttribute('width', box.width);
            img.setAttribute('height', box.height);
            img.style.display = '';
            if (fb) fb.style.display = 'none';
          } else {
            img.style.display = 'none';
            if (fb) fb.style.display = '';
          }
        }
      }
    }

    /* ================================================================
       公開API: window.HumanStage
       ================================================================ */
    function resolveTargets(charId) {
      if (charId === 'both') return [chars.jk, chars.boy];
      return chars[charId] ? [chars[charId]] : [];
    }

    const HumanStage = {
      PART_SLOTS,
      playPreset(charId, presetName) {
        if (!presets[presetName]) return;
        for (const ch of resolveTargets(charId)) {
          ch.preset = presetName;
          ch.presetTime = 0;
          // プリセットに応じた自然な自動表情・向き補助
          if (presetName === 'talk') ch.talking = true;
          else if (ch.preset !== 'talk') ch.talking = false;
          if (presetName === 'wave') ch.expression = 'smile';
          if (presetName === 'hop') ch.expression = 'smile';
          if (presetName === 'lookPartner') {
            chars.jk.facing = 1;
            chars.boy.facing = -1;
            ch.expression = 'warm';
          }
        }
        syncUIStatus();
      },
      registerPreset,
      setControl(charId, partial) {
        for (const ch of resolveTargets(charId)) {
          Object.assign(ch.manual, partial);
        }
      },
      setExpression(charId, expr) {
        if (!EXPRESSIONS[expr]) return;
        for (const ch of resolveTargets(charId)) {
          ch.expression = expr;
        }
      },
      setTalking(charId, bool) {
        for (const ch of resolveTargets(charId)) {
          ch.talking = !!bool;
        }
      },
      setFacing(charId, dir) {
        const d = dir >= 0 ? 1 : -1;
        for (const ch of resolveTargets(charId)) {
          ch.facing = d;
        }
      },
      setPartImages,
      setDebug(bool) {
        debugEnabled = !!bool;
        debugLayer.style.display = debugEnabled ? '' : 'none';
      },
      getState(charId) {
        const ch = chars[charId];
        if (!ch) return null;
        return {
          id: ch.id,
          preset: ch.preset,
          expression: ch.expression,
          talking: ch.talking,
          facing: ch.facing,
          ctrl: { ...ch.ctrl },
          manual: { ...ch.manual }
        };
      },
      getPartNames() {
        return {
          jk: Object.keys(PART_SLOTS.jk),
          boy: Object.keys(PART_SLOTS.boy)
        };
      }
    };
    window.__StgHuman = HumanStage;
    function syncUIStatus(){}
    let __lastT = performance.now();
    let __globalT = 0;
    function __stgActorTick(now){
      const dt = Math.min(0.05, (now - __lastT) / 1000);
      __lastT = now; __globalT += dt;
      if (document.getElementById('stg-jk-svg')) {
        try { updateCharacter(chars.jk, dt, __globalT); } catch(e){}
        try { updateCharacter(chars.boy, dt, __globalT); } catch(e){}
      }
      requestAnimationFrame(__stgActorTick);
    }
    requestAnimationFrame(__stgActorTick);
  })();

}


(function(){
  var PROG = [{"type": "step", "go": "窓辺（立つ）", "cam": "正面→右", "t": "あ、いらっしゃい。外の雨、夕方になって少しだけ静かになったね", "wait": 2}, {"type": "step", "go": "棚の前", "cam": "右→正面", "t": "ねえ、今日はね、いつもの音楽の本でも、アイドルの本でもない……ちょっと不思議なものを2つ見つけたんだよ"}, {"type": "step", "go": "本「世界の無響室」", "show": "img-cover.webp", "t": "ひとつめは、この分厚い記録本。『世界の無響室』って書いてあるの。工場や研究所にある、音の実験室の記録なんだって"}, {"type": "step", "go": "部屋の中央", "t": "もうひとつはね、この本のあいだにそっと挟まっていた、古い映写機用のフィルム。『音のない部屋の帰り道』っていう題名がついていたよ"}, {"type": "step", "t": "なんだかすごく気になって、さっき映写機にセットしてみたんだ。雨の夕方にぴったりな物語みたいだから、一緒に観ていかない？"}, {"type": "step", "cam": "左", "t": "ほら、壁のほうを向いてみて。今からランプを点けるよ……カチッ、ってね"}, {"type": "step", "t": "（古い映写機がカタカタと優しい音を立てて回りはじめ、図書室の壁に淡い四角い光が浮かび上がる）", "wait": 2}, {"type": "step", "cam": "正面", "t": "映っているのは、ひとりの女子高生と、11歳くらいの小さな男の子。お姉ちゃんと弟みたいだね"}, {"type": "step", "show": "img-film-anechoic.webp", "t": "わあ……見て。ふたりが立っている部屋、壁も天井も床も、ぜんぶギザギザのくさびみたいな形でびっしり覆われているよ"}, {"type": "step", "t": "記録本によるとね、ここが『無響室』っていう部屋なんだって。弟くんの自由研究の見学会に、お姉ちゃんが付き添って来たみたい"}, {"type": "step", "t": "ここはね、掃除機のモーターとか、車の部品とか、マイクの小さな雑音を測るためだけに作られた、工業用の実験室なの"}, {"type": "step", "t": "ギザギザの吸音材が、部屋の中の音を99.9％以上ぜんぶ吸い込んじゃうんだって。華やかなライブ会場とは、まるっきり真逆の場所だよね"}, {"type": "step", "t": "ほら、壁の中の男の子が、おそるおそる自分の両手を見てるよ。お姉ちゃんが『叩いてみなよ』って笑いかけてる"}, {"type": "step", "t": "少年『……いくよ。せーの』――パチッ", "wait": 2}, {"type": "step", "show": "img-film-anechoic.webp", "t": "……えっ。今の音、聞こえた？ 『パチッ』って鳴った瞬間に、しっぽも余韻もなにもなく、ぷつんと消えちゃったよ"}, {"type": "step", "t": "女子高生『うわ、すご……！ 声を出しても壁から返ってこないね。なんか、耳の奥がシーンってする』"}, {"type": "step", "t": "歓声も、拍手も、自分の声の響きさえも返ってこない部屋。ねえ、あなただったら、こんな無響室に入ったらどう感じるかな？"}, {"type": "choice", "aLabel": "音が消えちゃうの、すごくさびしそう", "bLabel": "余計な雑音がなくて落ち着くかも", "a": [{"t": "うん、私もまったく同じことを思ったよ。誰にも届かないみたいで、世界一さびしい部屋に思えるよね"}, {"t": "……でもね、映写機の中の男の子は、ちょっと意外な言葉を口にしたんだよ"}], "b": [{"t": "わあ、なるほどね……！ 静かすぎて落ち着くっていう感じ方もあるんだね"}, {"t": "実はね、映写機の中の11歳の男の子も、最初はあなたとよく似たことをつぶやいたんだよ"}]}, {"type": "step", "t": "少年『……ねえ、お姉ちゃん。僕、この部屋ちょっと好きかも』"}, {"type": "step", "t": "女子高生『えっ、ほんとに？ お姉ちゃんはちょっと息苦しいくらいなんだけど』"}, {"type": "step", "t": "少年『だってさ……ここなら、変な声を出しても誰にも届かないじゃん。音を外しても、間違えても、響かないから誰にも笑われないでしょ』"}, {"type": "step", "t": "……あ。お姉ちゃんの笑顔が、ふっと止まったよ", "wait": 2}, {"type": "step", "t": "少年『学校の合唱もさ、どうせ僕なんかが声を出しても浮くだけだし。最初から音を出さない方が、安全なんだよ』"}, {"type": "step", "t": "11歳くらいの頃って、周りの目が急に気になりだして、心に固い盾をかまえたくなっちゃうこと、あるよね……"}, {"type": "step", "t": "お姉ちゃんは、弟くんのパーカーの袖をそっと見つめてる。何か言ってあげたいのに、言葉を探しているみたい"}, {"type": "step", "t": "でもね……私にはわかるよ。お姉ちゃんの目の奥にも、弟くんとは少し違う『静かなさびしさ』が揺れているんだ"}, {"type": "step", "cam": "正面→右", "t": "（窓の外で、雨粒がガラスをひとすじ伝い落ちる）"}, {"type": "step", "cam": "右→正面", "t": "そのとき、無響室の出口のそばに貼ってあった説明パネルを、お姉ちゃんが指さしたよ"}, {"type": "step", "t": "ちょうど私の手元にある記録本にも、同じことが書いてあるんだ。いちばん後ろの章を開いてみるね"}, {"type": "step", "t": "女子高生『ねえ、ここ見て。無響室ってね、音を殺すために作られた部屋じゃないんだって』"}, {"type": "step", "t": "女子高生『ごまかしのない「素の1音」がどんな音なのか、きちんと向き合って確かめるために、いったん周りの音をぜんぶ消すんだってさ』"}, {"type": "step", "t": "少年『……素の1音？』"}, {"type": "step", "show": "img-diagram.webp", "t": "女子高生『うん。でもね、もっとすごいことが下に書いてあるよ。音響の専門家たちが、この無響室で実験をして気づいたことなんだって』"}, {"type": "step", "t": "普段、私たちが『いい音楽だな』『心が震えたな』って感じる音はね、歌う人の喉やスピーカーから真っ直ぐ飛んできた音――『直接音』だけじゃないんだよ"}, {"type": "step", "t": "無響室の中でどんなに綺麗な楽器を鳴らしても、人はそれを『冷たくて、さびしい音だ』と感じてしまうんだって"}, {"type": "step", "show": "img-diagram.webp", "t": "壁にぶつかって、天井に跳ねて、そこにいる誰かの体に当たって、ほんの少し遅れて重なり合う『反射音』――つまり、誰かが受け止めて跳ね返してくれた音が混ざって、はじめてあたたかい音楽になるんだよ"}, {"type": "step", "t": "女子高生『だってさ……「音は、ひとりでは響けない」んだって』"}, {"type": "step", "t": "世界一さびしいはずの無響室はね、誰かが聴いて受け止めてくれることの尊さを、いちばん静かに証明してくれる部屋だったんだよ", "wait": 2}, {"type": "step", "t": "弟くんが、ゆっくりまばたきをして、パネルの図をじっと見つめているよ"}, {"type": "step", "t": "少年『……へえ。誰かに当たって返ってこないと、音楽にならないんだ』"}, {"type": "step", "t": "無響室の分厚い扉をぎぃっと開けて、ふたりは外のロビーへ出たよ。とたんに、雨の音と、遠くの話し声がふわっと戻ってきたんだ"}, {"type": "step", "go": "窓辺（座る）", "show": "img-lobby.webp", "t": "女子高生『ふう、やっぱり音があるってほっとするね。ねえ、自由研究のまとめ書く前に、ちょっとだけお姉ちゃんの好きなグループの話、聞いてくれる？』"}, {"type": "step", "t": "少年『え、また「うっか」の話？ 前に名前だけ聞いたことあるよ』"}, {"type": "step", "t": "女子高生『そう、ukka！ 読み方ちゃんと覚えててえらい！ 「ゆっか」じゃなくて「うっか」だよ』"}, {"type": "step", "show": "img-lobby.webp", "t": "女子高生『さっき無響室で「素の1音」って言葉を読んだときね、真っ先に思い出したんだよ。ukkaの10年間のことを』"}, {"type": "step", "go": "棚の前", "cam": "左", "t": "ほら、お姉ちゃんが話し始めると、この図書室の棚に並んでいるukkaの記録の本たちも、静かに耳をすませているみたいだよ"}, {"type": "step", "t": "女子高生『ukkaはね、2015年の夏に「桜エビ〜ず」っていう名前で始まったの。村星りじゅさんと茜空さんは、そのときまだ中学1年生――12歳だったんだよ』"}, {"type": "step", "cam": "正面", "t": "女子高生『それにね、翌年の2016年1月に加わった芹澤もあさんなんて、なんと当時9歳！ 今のあんたより小さかったんだよ』"}, {"type": "step", "t": "少年『えっ、9歳！？ 僕より2つも下じゃん……それでステージに立ってたの？』"}, {"type": "step", "show": "img-collage.webp", "t": "女子高生『そう。しかも2018年からは「12ヶ月連続新曲リリース」っていうすごい挑戦をしてね。毎月1曲ずつ、「リンドバーグ」とか「キラキラ」とか「それは月曜日の9時のように」とか、ごまかしのない「素の1音」をずっと磨き続けたんだ』"}, {"type": "step", "t": "女子高生『それが2ndアルバムの「octave」になって、たくさんの人に届いて……2019年11月16日に、蛹から蝶へ「羽化」する願いを込めて「ukka」に改名したんだよ』"}, {"type": "step", "t": "女子高生『お姉ちゃんがいちばん好きなエピソード、教えてあげようか。2021年にオーディションで結城りなさんと葵るりさんが入ったときのこと』"}, {"type": "step", "t": "女子高生『結城りなさんは芸能活動が初めてで、しかも芹澤もあさんより2学年も年上だったんだって。立場が逆だと気まずくなりそうでしょ？』"}, {"type": "step", "t": "女子高生『でも9歳から歩んできた芹澤もあさんが、「わからないことありますか？」ってそっと寄り添ってくれたんだって。その優しさがあったから、2022年11月16日の「青春小節」でのメジャーデビューにも、2023年末の宮沢友（LYSLIY）さんと若菜こはるさんの合流にもつながっていったの』"}, {"type": "step", "t": "少年『へえ……年が違っても、ちゃんと支え合ってたんだね』"}, {"type": "step", "show": "img-collage.webp", "t": "女子高生『去年の秋にはね、結城りなさんが「KUNOICHI」っていうすごく険しいステージに挑んだとき、メンバー6人が手作りの応援グッズを贈って、葵るりさんと芹澤もあさんが現場で叫んで応援して、見事に1stステージを突破したんだよ』"}, {"type": "step", "t": "女子高生『極めつけは2025年12月6日の「ALLOUT 3rd」。恵比寿ザ・ガーデンホールで、セットリストも衣装も演出も9割以上を7人自身で作って、約7時間かけて全69曲を歌い切ったの』"}, {"type": "step", "t": "女子高生『途中でね、椅子に座って伴奏も振付もないアカペラで「Tokyo Landed Girl」を歌った瞬間があったんだって。何の飾りもない「素の声」だけで勝負できるくらい、10年間ずっと磨き続けてきたんだよ』"}, {"type": "step", "t": "女子高生『10周年のアルバム「青春小節〜約束と衝動〜」に入っている「Aonity」っていう曲があるんだけどね、7人それぞれがすごくいい言葉を残してるの』"}, {"type": "step", "t": "ねえ、この『Aonity』の歌詞の中で、さっきまで自信をなくしていた11歳の弟くんの心に、いちばん最初に刺さったのはどの言葉だったと思う？"}, {"type": "choice", "aLabel": "若菜こはるさんが選んだ「防護盾」の歌詞", "bLabel": "結城りなさんが選んだ「やり残したこと」の歌詞", "a": [{"t": "うん、ぴったりだね。若菜こはるさんを奮い立たせた『構えた防護盾 その覗き穴から未来なんて見えはしないんだ』っていうフレーズだよ"}, {"t": "弟くん、『うわ……なんか僕のこと見られてるみたいだ』って、耳まで赤くしてつぶやいたんだ"}], "b": [{"t": "わあ、素敵な選び方だね。結城りなさんの背中を押した『今日まででやり残したこと それをさ それをさ 未来と呼んでみようか』っていうフレーズだよ"}, {"t": "弟くん、『できなかったことを未来って呼んでいいなんて、なんかズルいな……』って、少しだけ目を丸くしたんだ"}]}, {"type": "step", "t": "女子高生『ほかにもね、芹澤もあさんがハッとした「損得なんて覚えて何を得た」とか、宮沢友（LYSLIY）さんの心に刺さった「似てるけど違う 二度とない今日を 手放しで喜べる僕らでいたいね」とか』"}, {"type": "step", "t": "女子高生『若菜こはるさんの「構えた防護盾 その覗き穴から未来なんて見えはしないんだ」も、結城りなさんの「今日まででやり残したこと それをさ それをさ 未来と呼んでみようか」も。全部、うまくいかない日も知ってる人たちの言葉なんだよ』"}, {"type": "step", "t": "女子高生『だから茜空さんが「10年アイドルをやってみて感じたことは、アイドルって最高だな」って晴れやかに笑えたんだと思う。村星りじゅさんも、12歳からの歩みを抱きしめて、これからの毎日を一緒に輝かせようって言ってくれたんだよ』"}, {"type": "step", "t": "女子高生『ね？ だからあんたも、無響室みたいに自分の声を閉じ込めなくていいんだよ。うまく出なくても、誰かに届けばちゃんと響くから』"}, {"type": "step", "t": "お姉ちゃんはそう言って、弟くんの頭をぽんっと軽く叩いて笑ったよ。――ふつうの物語なら、ここで『弟が元気になってよかったね』でおしまいかもしれないよね", "wait": 2}, {"type": "step", "t": "……でもね、このフィルムには、まだ続きがあったんだ。外に出たところで、11歳の弟くんが、ぴたりと足を止めたんだよ"}, {"type": "step", "t": "少年『……ねえ、お姉ちゃん』"}, {"type": "step", "t": "女子高生『ん？ どうしたの、忘れ物？』"}, {"type": "step", "t": "少年『僕を元気づけるために、いっぱい話してくれたんでしょ。ありがとう。……でもさ、本当は、お姉ちゃんの方がずっと寂しかったんじゃないの？』"}, {"type": "step", "show": "img-earphone.webp", "t": "少年『僕、ずっと気づいてたよ。5月のKanadevia Hallのライブから帰ってきたあと、お姉ちゃん、部屋でイヤホン外したときに、さっきの無響室みたいな顔をしてたでしょ』"}, {"type": "step", "t": "お姉ちゃんの肩が、びくりと小さく揺れたよ。いつも明るいお姉ちゃんが、言葉を失って立ち尽くしているの", "wait": 2}, {"type": "step", "cam": "正面→右", "t": "女子高生『……ばれたか。あんた、そんなとこ見てたんだ』"}, {"type": "step", "cam": "右→正面", "t": "女子高生『……うん。7人がそれぞれの新しい場所へ歩き出したこと、すごく嬉しいし応援してるのにね。ときどき、あの7人の声や景色が、無響室みたいに遠くへ吸い込まれて消えちゃうのかなって……ちょっとだけ、怖かったんだ』"}, {"type": "step", "t": "強がっていたお姉ちゃんの声は、さっきまでよりずっと小さくて、雨の音に紛れそうなくらい震えていたよ"}, {"type": "step", "show": "img-memo.webp", "t": "するとね、弟くんがパーカーのポケットから、くしゃくしゃに折った1枚のメモを取り出したんだよ"}, {"type": "step", "t": "女子高生『えっ……それ、なに？』"}, {"type": "step", "t": "少年『お姉ちゃんがいっつも見てる「ukkaを楽しむ」のサイト、僕もこっそり横から見てメモしてたんだよ！ ほら、7人とも、ぜんぜん消えてなんかないじゃん！』"}, {"type": "step", "t": "少年『芹澤もあさんは12月2日に新しいレーベル「.MUSE」の第一弾で発表されたし、妹さんたちとの「芹澤3姉妹」だってやってるでしょ！』"}, {"type": "step", "show": "img-memo.webp", "t": "少年『宮沢友（LYSLIY）さんは12月4日に「LYSLIY」っていう新しいグループで発表されたばっかりで、もうすぐ品川ステラボールでステージに立つんでしょ？』"}, {"type": "step", "t": "少年『結城りなさんは「ukkaギター部」からつながった「りななの」で吉祥寺や渋谷で弾き語りするし、5月の私立恵比寿中学さんとのツーマンで結んだ縁が、恵比寿の音楽イベント「FRIEFES Vol.03」にも続いてるって書いてあったよ！』"}, {"type": "step", "t": "少年『村星りじゅさんは運転免許を取って世界を広げながら、結城りなさんと同じ舞台に立つし、葵るりさんは朗読劇「遠くで水の音がする」で声を届けるんでしょ。茜空さんも若菜こはるさんも、それぞれの言葉と歩幅で今日を進んでるじゃん！』"}, {"type": "step", "t": "さっきまでクラスで声も出せなかった11歳の弟くんがね、息を切らしながら、お姉ちゃんよりずっと大きな声で言い切ったんだよ"}, {"type": "step", "t": "少年『僕、今日わかったよ。無響室みたいに吸い込まれてなんかない。お姉ちゃんがずっと受け止めて、僕にまで話してくれたから、今、僕の中にもちゃんと音が跳ね返ってるんだもん！』"}, {"type": "step", "t": "少年『お姉ちゃんが前に教えてくれたでしょ？ 5月のKanadevia Hallで、葵るりさんが笑顔で言った「帰るまでがライブ」って言葉。――じゃあ、お姉ちゃんが僕に教えてくれた今日だって、まだライブの帰り道じゃん！』"}, {"type": "step", "go": "窓辺（立つ）", "cam": "正面→右", "weather": "星空", "show": "img-road.webp", "t": "その瞬間、窓の外の雨がすっと上がって、雲の切れ間から星空がこぼれ落ちたんだよ"}, {"type": "step", "t": "少年が、少し照れながら、でも今度は迷わずに両手を叩いたの――パチン！ って。今度は消えなかった。雨上がりの夜空の下で、やわらかく響いて、お姉ちゃんの胸の奥まで届いたんだ"}, {"type": "step", "t": "女子高生『……ばか。お姉ちゃんに泣かせるようなこと言わないでよ。……ありがとう、帰り道、一緒に歌いながら帰ろっか』", "wait": 2}, {"type": "step", "cam": "右→正面", "t": "（映写機のリールがカタ……と静かに止まり、壁の光がゆっくりと図書室のあたたかなランプの色へ溶けていく）"}, {"type": "step", "show": "img-road.webp", "t": "……ねえ。水たまりに映った七色の光、きれいだったね。青、ターコイズ、黄色、赤、ラベンダー、オレンジ、そして白――7人のペンライトカラーみたいに、ぜんぶ重なり合ってた"}, {"type": "step", "go": "部屋の中央", "t": "さっきまで自信がなくて、自分の声を消してしまいたかった弟くんが、お姉ちゃんの受け止めていた音をもらって、逆にいちばん温かな『反射音』になって返してあげたんだね"}, {"type": "step", "t": "『帰るまでがライブ』っていう言葉、ほんとうに音の仕組みそのままだったんだよ"}, {"type": "step", "t": "ステージの音が止んだあとも、帰り道で、おうちで、誰かに話した瞬間に、そして今この静かな図書室で、心の中で何度も跳ね返って鳴り続けているなら――そのライブは、まだぜんぜん終わっていない残響なんだよ"}, {"type": "step", "t": "……ねえ。長いフィルムを最後まで一緒に観てくれてありがとう。いま、あなたの胸の奥には、どんな響きが残っているかな？"}, {"type": "choice", "aLabel": "すごくあたたかい音が返ってきたよ", "bLabel": "また7人の歌を聴きたくなったよ", "a": [{"t": "わあ……よかった！ あなたの心にちゃんと跳ね返ったなら、この映写機も、記録本も、きっとすごく喜んでいるよ"}], "b": [{"t": "ふふ、私も！ すぐそこの棚に『octave』も『青春小節』も『青春小節〜約束と衝動〜』もぜんぶ並んでいるから、あとで一緒に開こうね"}]}, {"type": "step", "t": "そしてね、この図書室にとっていちばん大事な『音を跳ね返してくれる存在』は、いま目の前にいる、あなたのことなんだよ"}, {"type": "step", "t": "どんなに立派な記録本も、どんなに綺麗なライブの記憶も、誰もページを開かなければ、無響室みたいに静かなまま眠っているだけだから"}, {"type": "step", "t": "あなたが今日ここに立ち寄って、言葉を拾って、思い出をちょっとだけ揺らしてくれたから、7人の10年と、それぞれの『今』が、また新しく響き始めたんだよ"}, {"type": "step", "go": "棚の前", "cam": "左", "t": "ほら、記録本『世界の無響室』は、ukkaの本のいちばん隣に戻しておくね。いちばん真逆の部屋の本が、いちばん近くで響きを守ってくれる気がするから"}, {"type": "step", "go": "窓辺（座る）", "cam": "正面→右", "t": "ここは無響室じゃないよ。7人の10年と、それぞれの『今』と、お姉ちゃんと弟くんの帰り道と、あなたの記憶がいくつも重なって響き合う部屋だから", "wait": 3}, {"type": "step", "cam": "右→正面", "t": "もしまた、少しだけ寂しくなる雨の夕方に出会ったら、いつでもこの図書室へおいでね"}, {"type": "step", "t": "……耳をすませてみて。ほら、今日のあなたの心にも、やさしい残響が返ってきてるでしょ？ またいつでも、聴きに来てね"}, {"type": "step"}];
  var PEOPLE_SCENES = { 'img-film-anechoic.webp': 'anechoic', 'img-lobby.webp': 'lobby', 'img-earphone.webp': 'earphone', 'img-memo.webp': 'memo', 'img-road.webp': 'road' };
  var SCENE_CONF = {
    anechoic: function(){ stgSetActor('jk', { p: 'idle', e: 'surprised' }); stgSetActor('boy', { p: 'idle', e: 'curious' }); stgGaze(0, -0.45); },
    lobby:    function(){ stgSetActor('jk', { p: 'idle', e: 'smile' }); stgSetActor('boy', { p: 'idle', e: 'smile' }); stgGaze(0, 0); },
    earphone: function(){ stgSetActor('jk', { p: 'idle', e: 'curious' }); stgSetActor('boy', { p: 'lookPartner', e: 'normal' }); stgGaze(0, 0); },
    memo:     function(){ stgSetActor('jk', { p: 'lookPartner', e: 'normal' }); stgSetActor('boy', { p: 'idle', e: 'normal' }); stgGaze(0, 0); },
    road:     function(){ stgSetActor('jk', { p: 'idle', e: 'warm' }); stgSetActor('boy', { p: 'idle', e: 'warm' }); stgGaze(0, -0.35); }
  };
  var GO = { '窓辺（立つ）': '56%', '窓辺（座る）': '56%', '棚の前': '4%', '部屋の中央': '30%', '本「世界の無響室」': '14%' };
  var built = false, els = {}, idx = 0, branch = null, timer = null, token = null, finishFn = null, dollHome = null;

  function build(){
    if (built) return; built = true;
    var st = document.createElement('style'); st.textContent = "\n#stgOverlay{position:fixed;inset:0;z-index:80;background:rgba(12,7,3,.97);display:none;flex-direction:column;align-items:center;justify-content:center;gap:10px;opacity:0;transition:opacity .6s ease;padding:10px;box-sizing:border-box}\n#stgOverlay.on{display:flex;opacity:1}\n#stgTitle{color:#e8d5b5;font-size:14px;letter-spacing:.04em;text-align:center}\n#stgStage{position:relative;width:min(96vw,900px);aspect-ratio:16/10.2;border-radius:14px;overflow:hidden;box-shadow:0 14px 44px rgba(0,0,0,.55);background:#241a12;flex:none}\n#stgBg{position:absolute;inset:0;width:100%;height:100%;object-fit:cover}\n#stgFilm{position:absolute;top:3.5%;left:50%;transform:translateX(-50%);width:64%;max-width:600px;z-index:2;opacity:0;transition:opacity 1.1s ease;pointer-events:none;border-radius:8px;box-shadow:0 8px 30px rgba(0,0,0,.5)}\n#stgActors{position:absolute;inset:0;z-index:2;opacity:0;transition:opacity 1.1s ease;pointer-events:none}\n.stg-actor-stage{position:absolute;left:2%;right:2%;bottom:3.5%;height:96.5%;display:flex;align-items:flex-end;justify-content:space-between}\n#stg-jk-svg{height:61.8%;display:block;overflow:visible}\n#stg-boy-svg{height:56.9%;display:block;overflow:visible}\n#stgDollSlot{position:absolute;inset:0;z-index:3;pointer-events:none}\n#stgDollSlot .zk-doll{position:absolute !important;top:auto !important;bottom:2%;height:64%;width:auto !important;aspect-ratio:360/520;z-index:3;transition:left .8s ease,height .8s ease;pointer-events:none}\n#stgBar{width:min(96vw,900px);background:rgba(26,16,8,.95);border:1px solid #54401f;border-radius:12px;padding:12px 16px;box-sizing:border-box;flex:none}\n#stgWho{font-size:12px;color:#ffcf87;margin-bottom:4px;min-height:1em}\n#stgLine{font-size:16.5px;line-height:1.65;min-height:3.2em;color:#f5e9d5}\n#stgTapHint{text-align:right;font-size:11px;color:#a68a5b}\n#stgStop{position:absolute;top:10px;right:12px;background:rgba(26,16,8,.85);color:#d8c096;border:1px solid #54401f;border-radius:999px;padding:6px 14px;font-size:12.5px;cursor:pointer;z-index:5}\n#stgChoices{display:none;flex-direction:column;gap:8px;margin-top:10px}\n.stg-choice-btn{background:#3a2413;color:#f5e9d5;border:1px solid #8a6a35;border-radius:10px;padding:10px 14px;font-size:15px;text-align:left;cursor:pointer}\n"; document.head.appendChild(st);
    var ov = document.createElement('div'); ov.id = 'stgOverlay';
    ov.innerHTML = '<button id="stgStop" type="button">やめる</button><div id="stgTitle">世界一さびしい部屋と、まだ終わらない残響 ― 台本024</div>'
      + '<div id="stgStage"><img id="stgBg" src="img/pano-room.webp" alt="">'
      + '<img id="stgFilm" alt="">'
      + "<div id=\"stgActors\"><div class=\"stg-actor-stage\">\n<svg id=\"stg-jk-svg\" viewBox=\"195 115 200 345\" xmlns=\"http://www.w3.org/2000/svg\">\n<defs><linearGradient id=\"jk-hair-grad\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\">\n          <stop offset=\"0%\" stop-color=\"#5a3b2e\" />\n          <stop offset=\"55%\" stop-color=\"#3f271e\" />\n          <stop offset=\"100%\" stop-color=\"#2b1913\" />\n        </linearGradient>\n<linearGradient id=\"jk-blazer-grad\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\">\n          <stop offset=\"0%\" stop-color=\"#2d3b59\" />\n          <stop offset=\"100%\" stop-color=\"#1e283e\" />\n        </linearGradient>\n<linearGradient id=\"jk-blazer-back\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\">\n          <stop offset=\"0%\" stop-color=\"#222d46\" />\n          <stop offset=\"100%\" stop-color=\"#171f32\" />\n        </linearGradient>\n<linearGradient id=\"jk-ribbon-grad\" x1=\"0\" y1=\"0\" x2=\"1\" y2=\"1\">\n          <stop offset=\"0%\" stop-color=\"#cf4048\" />\n          <stop offset=\"100%\" stop-color=\"#96242b\" />\n        </linearGradient>\n<pattern id=\"jk-plaid\" width=\"14\" height=\"14\" patternUnits=\"userSpaceOnUse\">\n          <rect width=\"14\" height=\"14\" fill=\"#3a4563\" />\n          <rect x=\"0\" y=\"0\" width=\"6\" height=\"14\" fill=\"#29324b\" fill-opacity=\"0.65\" />\n          <rect x=\"0\" y=\"0\" width=\"14\" height=\"6\" fill=\"#29324b\" fill-opacity=\"0.55\" />\n          <line x1=\"9\" y1=\"0\" x2=\"9\" y2=\"14\" stroke=\"#b93e46\" stroke-width=\"1.4\" stroke-opacity=\"0.85\" />\n          <line x1=\"0\" y1=\"9\" x2=\"14\" y2=\"9\" stroke=\"#b93e46\" stroke-width=\"1.4\" stroke-opacity=\"0.85\" />\n          <line x1=\"3\" y1=\"0\" x2=\"3\" y2=\"14\" stroke=\"#e5d4b7\" stroke-width=\"0.7\" stroke-opacity=\"0.55\" />\n          <line x1=\"0\" y1=\"3\" x2=\"14\" y2=\"3\" stroke=\"#e5d4b7\" stroke-width=\"0.7\" stroke-opacity=\"0.55\" />\n        </pattern>\n<linearGradient id=\"jk-iris\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\">\n          <stop offset=\"0%\" stop-color=\"#3c261f\" />\n          <stop offset=\"65%\" stop-color=\"#6e4332\" />\n          <stop offset=\"100%\" stop-color=\"#a16c4f\" />\n        </linearGradient><radialGradient id=\"warm-sun-glow\" cx=\"76%\" cy=\"22%\" r=\"62%\">\n          <stop offset=\"0%\" stop-color=\"#fff8e8\" stop-opacity=\"0.92\" />\n          <stop offset=\"48%\" stop-color=\"#f7dfc1\" stop-opacity=\"0.42\" />\n          <stop offset=\"100%\" stop-color=\"#e8cfb2\" stop-opacity=\"0\" />\n        </radialGradient>\n<linearGradient id=\"floor-grad\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\">\n          <stop offset=\"0%\" stop-color=\"#d7bfa4\" />\n          <stop offset=\"100%\" stop-color=\"#bfa386\" />\n        </linearGradient>\n<linearGradient id=\"skin-grad\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\">\n          <stop offset=\"0%\" stop-color=\"#ffe7d6\" />\n          <stop offset=\"100%\" stop-color=\"#f5cfb8\" />\n        </linearGradient>\n<linearGradient id=\"skin-shadow\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\">\n          <stop offset=\"0%\" stop-color=\"#f2c8b0\" />\n          <stop offset=\"100%\" stop-color=\"#e4b397\" />\n        </linearGradient>\n<filter id=\"soft-shadow\" x=\"-30%\" y=\"-30%\" width=\"160%\" height=\"160%\">\n          <feGaussianBlur stdDeviation=\"3.5\" />\n        </filter></defs>\n<ellipse id=\"jk-shadow\" cx=\"290\" cy=\"437\" rx=\"44\" ry=\"8\" fill=\"#5e4632\" fill-opacity=\"0.28\" filter=\"url(#soft-shadow)\" />\n<g id=\"jk-root\">\n          <!-- \u5f8c\u308d\u8155\uff08\u5de6\u8155\uff09 -->\n          <g id=\"jk-arm-l-root\">\n            <g id=\"jk-part-upperArmL\">\n              <g class=\"svg-fallback\">\n                <path d=\"M-7,-5 C-8,12 -7,36 -6,50 C-6,55 6,55 6,50 C7,36 8,12 7,-5 C6,-11 -6,-11 -7,-5 Z\" fill=\"url(#jk-blazer-back)\" stroke=\"#161d2f\" stroke-width=\"1.2\" />\n              </g>\n              <image class=\"img-slot\" style=\"display:none\" />\n            </g>\n            <g id=\"jk-forearm-l-root\">\n              <g id=\"jk-part-foreArmL\">\n                <g class=\"svg-fallback\">\n                  <path d=\"M-5.5,-3 C-6,12 -5,32 -4.2,43 C-4,47 4.2,47 4.4,43 C5,32 6,12 5.5,-3 C5,-8 -5,-8 -5.5,-3 Z\" fill=\"url(#jk-blazer-back)\" stroke=\"#161d2f\" stroke-width=\"1.1\" />\n                  <!-- \u767d\u30ab\u30d5\u30b9 -->\n                  <rect x=\"-4.8\" y=\"38\" width=\"9.6\" height=\"4.5\" rx=\"1.5\" fill=\"#f3f5f8\" stroke=\"#c8cdd6\" stroke-width=\"0.8\" />\n                </g>\n                <image class=\"img-slot\" style=\"display:none\" />\n              </g>\n              <g id=\"jk-hand-l-root\">\n                <g id=\"jk-part-handL\">\n                  <g class=\"svg-fallback\">\n                    <path d=\"M-3.5,-1 C-5,4 -4.5,11 -1.5,13 C1.5,14 4.8,11 4.8,6 C4.8,2 3.5,-1 2.2,-1 Z\" fill=\"url(#skin-shadow)\" stroke=\"#c79579\" stroke-width=\"0.9\" />\n                  </g>\n                  <image class=\"img-slot\" style=\"display:none\" />\n                </g>\n              </g>\n            </g>\n          </g>\n\n          <!-- \u5f8c\u308d\u811a\uff08\u5de6\u811a\u30fb2\u30dc\u30fc\u30f3IK\uff09 -->\n          <g id=\"jk-leg-l-root\">\n            <g id=\"jk-part-thighL\">\n              <g class=\"svg-fallback\">\n                <path d=\"M-10,-4 C-11,16 -9.5,46 -8,64 C-7.5,70 7.5,70 8,64 C9.5,46 11,16 10,-4 C9,-11 -9,-11 -10,-4 Z\" fill=\"url(#skin-shadow)\" stroke=\"#c79579\" stroke-width=\"1\" />\n              </g>\n              <image class=\"img-slot\" style=\"display:none\" />\n            </g>\n            <g id=\"jk-shin-l-root\">\n              <g id=\"jk-part-shinL\">\n                <g class=\"svg-fallback\">\n                  <!-- \u819d\u4e0b\u301c\u808c -->\n                  <path d=\"M-7.5,-3 C-8,12 -6.8,44 -5.5,64 C-5,69 5,69 5.5,64 C6.8,44 8,12 7.5,-3 C7,-8 -7,-8 -7.5,-3 Z\" fill=\"url(#skin-shadow)\" stroke=\"#c79579\" stroke-width=\"0.9\" />\n                  <!-- \u7d3a\u30cf\u30a4\u30bd\u30c3\u30af\u30b9 -->\n                  <path d=\"M-7.4,11 C-7.2,26 -6.4,48 -5.5,64 C-5,68 5,68 5.5,64 C6.4,48 7.2,26 7.4,11 Z\" fill=\"#1e2538\" stroke=\"#131826\" stroke-width=\"0.9\" />\n                </g>\n                <image class=\"img-slot\" style=\"display:none\" />\n              </g>\n              <g id=\"jk-foot-l-root\">\n                <g id=\"jk-part-footL\">\n                  <g class=\"svg-fallback\">\n                    <!-- \u8336\u8272\u30ed\u30fc\u30d5\u30a1\u30fc -->\n                    <path d=\"M-7,-2 L4,-2 C9,-1 15,2 17,6 C17.5,8.5 15.5,10 11,10 L-7,10 C-9,10 -9.5,6 -8.5,1 Z\" fill=\"#523020\" stroke=\"#361e13\" stroke-width=\"1.1\" />\n                    <path d=\"M2,2 L9,4\" stroke=\"#754934\" stroke-width=\"1.5\" stroke-linecap=\"round\" />\n                  </g>\n                  <image class=\"img-slot\" style=\"display:none\" />\n                </g>\n              </g>\n            </g>\n          </g>\n\n          <!-- \u5f8c\u308d\u9aea\uff08\u30bb\u30ab\u30f3\u30c0\u30ea\u3070\u306d\u7269\u7406\u30fb\u982d\u306b\u8ffd\u5f93\u3059\u308b\u304c\u80cc\u5f8c\u306b\u63cf\u753b\uff09 -->\n          <g id=\"jk-backhair-anchor\">\n            <g id=\"jk-part-backHair\">\n              <g class=\"svg-fallback\">\n                <path d=\"M-24,-10 C-31,14 -33,44 -29,72 C-20,78 -6,80 6,78 C18,76 26,70 28,62 C26,38 25,10 21,-10 Z\" fill=\"url(#jk-hair-grad)\" stroke=\"#23140f\" stroke-width=\"1.2\" />\n              </g>\n              <image class=\"img-slot\" style=\"display:none\" />\n            </g>\n          </g>\n\n          <!-- \u9aa8\u76e4\u30fb\u4f53\u5e79 -->\n          <g id=\"jk-pelvis-root\">\n            <!-- \u524d\u811a\uff08\u53f3\u811a\u30fb2\u30dc\u30fc\u30f3IK\uff09 -->\n            <g id=\"jk-leg-r-root\">\n              <g id=\"jk-part-thighR\">\n                <g class=\"svg-fallback\">\n                  <path d=\"M-10,-4 C-11,16 -9.5,46 -8,64 C-7.5,70 7.5,70 8,64 C9.5,46 11,16 10,-4 C9,-11 -9,-11 -10,-4 Z\" fill=\"url(#skin-grad)\" stroke=\"#d0a085\" stroke-width=\"1\" />\n                </g>\n                <image class=\"img-slot\" style=\"display:none\" />\n              </g>\n              <g id=\"jk-shin-r-root\">\n                <g id=\"jk-part-shinR\">\n                  <g class=\"svg-fallback\">\n                    <path d=\"M-7.5,-3 C-8,12 -6.8,44 -5.5,64 C-5,69 5,69 5.5,64 C6.8,44 8,12 7.5,-3 C7,-8 -7,-8 -7.5,-3 Z\" fill=\"url(#skin-grad)\" stroke=\"#d0a085\" stroke-width=\"0.9\" />\n                    <!-- \u7d3a\u30cf\u30a4\u30bd\u30c3\u30af\u30b9 -->\n                    <path d=\"M-7.4,11 C-7.2,26 -6.4,48 -5.5,64 C-5,68 5,68 5.5,64 C6.4,48 7.2,26 7.4,11 Z\" fill=\"#252e46\" stroke=\"#161c2c\" stroke-width=\"0.9\" />\n                  </g>\n                  <image class=\"img-slot\" style=\"display:none\" />\n                </g>\n                <g id=\"jk-foot-r-root\">\n                  <g id=\"jk-part-footR\">\n                    <g class=\"svg-fallback\">\n                      <!-- \u8336\u8272\u30ed\u30fc\u30d5\u30a1\u30fc -->\n                      <path d=\"M-7,-2 L4,-2 C9,-1 15,2 17,6 C17.5,8.5 15.5,10 11,10 L-7,10 C-9,10 -9.5,6 -8.5,1 Z\" fill=\"#633b27\" stroke=\"#3d2215\" stroke-width=\"1.1\" />\n                      <path d=\"M2,2 L9,4\" stroke=\"#8a5940\" stroke-width=\"1.6\" stroke-linecap=\"round\" />\n                    </g>\n                    <image class=\"img-slot\" style=\"display:none\" />\n                  </g>\n                </g>\n              </g>\n            </g>\n\n            <!-- \u30c1\u30a7\u30c3\u30af\u67c4\u30d7\u30ea\u30fc\u30c4\u30b9\u30ab\u30fc\u30c8\uff08\u3070\u306d\u7269\u7406\u3067\u63fa\u308c\u308b\uff09 -->\n            <g id=\"jk-skirt-root\">\n              <g id=\"jk-part-skirt\">\n                <g class=\"svg-fallback\">\n                  <path d=\"M-16,-14 L16,-14 L27,32 C16,36 -16,36 -27,32 Z\" fill=\"url(#jk-plaid)\" stroke=\"#1f273b\" stroke-width=\"1.3\" />\n                  <!-- \u30d7\u30ea\u30fc\u30c4\u7dda -->\n                  <line x1=\"-9\" y1=\"-12\" x2=\"-15\" y2=\"33\" stroke=\"#1b2234\" stroke-width=\"1\" stroke-opacity=\"0.55\" />\n                  <line x1=\"0\" y1=\"-12\" x2=\"0\" y2=\"34\" stroke=\"#1b2234\" stroke-width=\"1\" stroke-opacity=\"0.55\" />\n                  <line x1=\"9\" y1=\"-12\" x2=\"15\" y2=\"33\" stroke=\"#1b2234\" stroke-width=\"1\" stroke-opacity=\"0.55\" />\n                </g>\n                <image class=\"img-slot\" style=\"display:none\" />\n              </g>\n            </g>\n\n            <!-- \u4e0a\u534a\u8eab\uff08\u80f4\u4f53\u30fb\u30d6\u30ec\u30b6\u30fc\uff09 -->\n            <g id=\"jk-torso-root\">\n              <rect id=\"jk-neck-adj\" x=\"-15.75\" y=\"0\" width=\"33.5\" height=\"15\" rx=\"3\" fill=\"url(#skin-grad)\"/>\n<g id=\"jk-part-torso\">\n                <g class=\"svg-fallback\">\n                  <!-- \u30d6\u30ec\u30b6\u30fc\u672c\u4f53 -->\n                  <path d=\"M-16,-8 C-19,-28 -20,-54 -16,-68 L16,-68 C20,-54 19,-28 16,-8 C10,-4 -10,-4 -16,-8 Z\" fill=\"url(#jk-blazer-grad)\" stroke=\"#182033\" stroke-width=\"1.3\" />\n                  <!-- \u767d\u30b7\u30e3\u30c4V\u30be\u30fc\u30f3 -->\n                  <polygon points=\"-8,-68 8,-68 2,-42\" fill=\"#f7f9fc\" stroke=\"#d0d6e0\" stroke-width=\"0.9\" />\n                  <!-- \u30e9\u30da\u30eb -->\n                  <path d=\"M-11,-68 L-3,-42 L-9,-46 Z\" fill=\"#354669\" />\n                  <path d=\"M11,-68 L4,-42 L10,-46 Z\" fill=\"#354669\" />\n                  <!-- \u91d1\u30dc\u30bf\u30f3 -->\n                  <circle cx=\"3\" cy=\"-32\" r=\"2.2\" fill=\"#dfc07b\" stroke=\"#9d8143\" stroke-width=\"0.7\" />\n                  <circle cx=\"3\" cy=\"-21\" r=\"2.2\" fill=\"#dfc07b\" stroke=\"#9d8143\" stroke-width=\"0.7\" />\n                  <!-- \u30dd\u30b1\u30c3\u30c8 -->\n                  <path d=\"M-13,-24 L-5,-24\" stroke=\"#171f32\" stroke-width=\"1.3\" stroke-linecap=\"round\" />\n                  <path d=\"M6,-24 L14,-24\" stroke=\"#171f32\" stroke-width=\"1.3\" stroke-linecap=\"round\" />\n                </g>\n                <image class=\"img-slot\" style=\"display:none\" />\n              </g>\n\n              <!-- \u8d64\u3044\u80f8\u5143\u30ea\u30dc\u30f3\uff08\u5c0f\u3055\u304f\u63fa\u308c\u308b\uff09 -->\n              <g id=\"jk-ribbon-root\" transform=\"translate(2, -57)\">\n                <g id=\"jk-part-ribbon\">\n                  <g class=\"svg-fallback\">\n                    <path d=\"M0,0 L-10,-4 L-8,5 Z\" fill=\"url(#jk-ribbon-grad)\" stroke=\"#751a20\" stroke-width=\"0.8\" />\n                    <path d=\"M0,0 L10,-4 L8,5 Z\" fill=\"url(#jk-ribbon-grad)\" stroke=\"#751a20\" stroke-width=\"0.8\" />\n                    <path d=\"M-2,2 L-6,12 L-1,10 Z\" fill=\"#b32f37\" />\n                    <path d=\"M2,2 L6,12 L1,10 Z\" fill=\"#b32f37\" />\n                    <circle cx=\"0\" cy=\"0\" r=\"2.8\" fill=\"#d94850\" stroke=\"#751a20\" stroke-width=\"0.7\" />\n                  </g>\n                  <image class=\"img-slot\" style=\"display:none\" />\n                </g>\n              </g>\n\n              <!-- \u9996\uff06\u982d -->\n              <g id=\"jk-neck-root\">\n                <g id=\"jk-part-neck\">\n                  <g class=\"svg-fallback\">\n                    <path d=\"M-5.5,2 L-5,-15 L5,-15 L5.5,2 Z\" fill=\"url(#skin-shadow)\" stroke=\"#c79579\" stroke-width=\"0.9\" />\n                    <!-- \u767d\u30b7\u30e3\u30c4\u306e\u895f -->\n                    <path d=\"M-9,0 L-4,-6 L0,2 L4,-6 L9,0 L4,4 L-4,4 Z\" fill=\"#ffffff\" stroke=\"#cdd4de\" stroke-width=\"0.9\" />\n                  </g>\n                  <image class=\"img-slot\" style=\"display:none\" />\n                </g>\n\n                <g id=\"jk-head-root\"><g transform=\"translate(0,34.5) translate(1,-2) scale(1.5) translate(-1,2)\">\n                  <g id=\"jk-part-head\">\n  <image href=\"img/stage024/jk-head-cut.png\" x=\"-34\" y=\"-70\" width=\"68\" height=\"68\" preserveAspectRatio=\"none\" />\n  <g id=\"jk-face\">\n<g transform=\"translate(-0.2,-25.1) rotate(-12) scale(0.73)\"><g transform=\"translate(0,0)\"><ellipse id=\"jk-blush-l\" cx=\"-7\" cy=\"-14\" rx=\"5\" ry=\"2.6\" fill=\"#f08a8a\" fill-opacity=\"0.22\" /></g></g>\n<g transform=\"translate(15.8,-29.4) rotate(-6) scale(0.73)\"><g transform=\"translate(0,0)\"><ellipse id=\"jk-blush-r\" cx=\"12\" cy=\"-14\" rx=\"5\" ry=\"2.6\" fill=\"#f08a8a\" fill-opacity=\"0.22\" /></g></g>\n<g transform=\"translate(-2.2,-32.8) rotate(-42) scale(0.95)\"><g transform=\"translate(6,24)\"><g id=\"jk-eye-l\" transform=\"translate(-6, -24)\">\n                          <ellipse cx=\"0\" cy=\"0\" rx=\"4.6\" ry=\"5.4\" fill=\"#ffffff\" />\n                          <g class=\"pupil-group\">\n                            <ellipse cx=\"0.6\" cy=\"0.3\" rx=\"3.1\" ry=\"4\" fill=\"url(#jk-iris)\" />\n                            <circle cx=\"0.8\" cy=\"0.6\" r=\"1.4\" fill=\"#1e120e\" />\n                            <circle cx=\"-0.7\" cy=\"-1.6\" r=\"1.2\" fill=\"#ffffff\" />\n                            <circle cx=\"1.6\" cy=\"1.8\" r=\"0.6\" fill=\"#ffffff\" />\n                          </g>\n                          <!-- \u4e0a\u307e\u3064\u6bdb\u30fb\u307e\u3076\u305f -->\n                          <path class=\"eyelid-top\" d=\"M-5.2,-2.2 C-3,-6.5 3,-6.5 5.2,-2.2\" fill=\"none\" stroke=\"#2c1b15\" stroke-width=\"2\" stroke-linecap=\"round\" />\n                          <rect class=\"blink-cover\" x=\"-5.5\" y=\"-6.5\" width=\"11\" height=\"0\" rx=\"2\" fill=\"#fce0ce\" />\n                        </g></g></g>\n<g transform=\"translate(13.3,-36.9) rotate(18) scale(0.95)\"><g transform=\"translate(-11,24)\"><g id=\"jk-eye-r\" transform=\"translate(11, -24)\">\n                          <ellipse cx=\"0\" cy=\"0\" rx=\"4.8\" ry=\"5.5\" fill=\"#ffffff\" />\n                          <g class=\"pupil-group\">\n                            <ellipse cx=\"0.6\" cy=\"0.3\" rx=\"3.2\" ry=\"4.1\" fill=\"url(#jk-iris)\" />\n                            <circle cx=\"0.8\" cy=\"0.6\" r=\"1.45\" fill=\"#1e120e\" />\n                            <circle cx=\"-0.7\" cy=\"-1.6\" r=\"1.25\" fill=\"#ffffff\" />\n                            <circle cx=\"1.6\" cy=\"1.8\" r=\"0.6\" fill=\"#ffffff\" />\n                          </g>\n                          <path class=\"eyelid-top\" d=\"M-5.4,-2.2 C-3,-6.6 3,-6.6 5.4,-2.2\" fill=\"none\" stroke=\"#2c1b15\" stroke-width=\"2.1\" stroke-linecap=\"round\" />\n                          <rect class=\"blink-cover\" x=\"-5.8\" y=\"-6.6\" width=\"11.6\" height=\"0\" rx=\"2\" fill=\"#fce0ce\" />\n                        </g></g></g>\n<g transform=\"translate(-6.1,-39.1) rotate(-36) scale(0.82)\"><g transform=\"translate(6,33.5)\"><path id=\"jk-brow-l\" d=\"M-11,-33 Q-6,-35 -1,-33\" fill=\"none\" stroke=\"#3a241c\" stroke-width=\"1.6\" stroke-linecap=\"round\" /></g></g>\n<g transform=\"translate(14.1,-43.6) rotate(6) scale(0.82)\"><g transform=\"translate(-11,33.5)\"><path id=\"jk-brow-r\" d=\"M6,-33 Q11,-35 16,-33\" fill=\"none\" stroke=\"#3a241c\" stroke-width=\"1.6\" stroke-linecap=\"round\" /></g></g>\n<g transform=\"translate(6.8,-30.2) rotate(0) scale(0.85)\"><g transform=\"translate(-5.8,17.2)\"><path d=\"M5,-19 L6.5,-16 L5,-15.5\" fill=\"none\" stroke=\"#c9957a\" stroke-width=\"1.1\" stroke-linecap=\"round\" /></g></g>\n<g transform=\"translate(9.2,-23.6) rotate(-12) scale(0.86)\"><g transform=\"translate(-3,8)\"><g id=\"jk-mouth-group\" transform=\"translate(3, -8)\">\n                          <path id=\"jk-mouth\" d=\"M-4,0 Q0,2.5 4,0\" fill=\"none\" stroke=\"#a6524b\" stroke-width=\"1.6\" stroke-linecap=\"round\" />\n                        </g></g></g>\n\n  </g>\n</g>\n\n                  <!-- \u524d\u9aea -->\n                  <g id=\"jk-part-frontHair\" style=\"display:none\">\n                    <g class=\"svg-fallback\">\n                      <path d=\"M-23,-30 C-24,-51 -11,-61 2,-60 C16,-59 24,-48 23,-29 C19,-37 15,-41 11,-32 C8,-41 2,-43 -3,-32 C-7,-41 -14,-41 -17,-31 C-19,-35 -21,-33 -23,-30 Z\" fill=\"url(#jk-hair-grad)\" stroke=\"#23140f\" stroke-width=\"1.1\" />\n                      <!-- \u9aea\u306e\u30c4\u30e4 -->\n                      <path d=\"M-12,-46 Q0,-51 12,-45\" fill=\"none\" stroke=\"#8c624d\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-opacity=\"0.45\" />\n                    </g>\n                    <image class=\"img-slot\" style=\"display:none\" />\n                  </g>\n\n                  <!-- \u30b5\u30a4\u30c9\u9aea\uff08\u3070\u306d\u7269\u7406\u3067\u63fa\u308c\u308b\uff09 -->\n                  <g id=\"jk-sidehair-l-root\" transform=\"translate(-18, -32)\">\n                    <g id=\"jk-part-sideHairL\" style=\"display:none\">\n                      <g class=\"svg-fallback\">\n                        <path d=\"M-4,0 C-7,16 -6,34 -2,45 C2,36 3,18 2,0 Z\" fill=\"url(#jk-hair-grad)\" stroke=\"#23140f\" stroke-width=\"1\" />\n                      </g>\n                      <image class=\"img-slot\" style=\"display:none\" />\n                    </g>\n                  </g>\n                  <g id=\"jk-sidehair-r-root\" transform=\"translate(19, -30)\">\n                    <g id=\"jk-part-sideHairR\" style=\"display:none\">\n                      <g class=\"svg-fallback\">\n                        <path d=\"M-2,0 C-1,14 0,28 4,38 C7,28 6,12 3,0 Z\" fill=\"url(#jk-hair-grad)\" stroke=\"#23140f\" stroke-width=\"1\" />\n                      </g>\n                      <image class=\"img-slot\" style=\"display:none\" />\n                    </g>\n                  </g>\n                </g></g>\n              </g>\n\n              <!-- \u524d\u8155\uff08\u53f3\u8155\uff09 -->\n              <g id=\"jk-arm-r-root\">\n                <g id=\"jk-part-upperArmR\">\n                  <g class=\"svg-fallback\">\n                    <path d=\"M-7,-5 C-8,12 -7,36 -6,50 C-6,55 6,55 6,50 C7,36 8,12 7,-5 C6,-11 -6,-11 -7,-5 Z\" fill=\"url(#jk-blazer-grad)\" stroke=\"#182033\" stroke-width=\"1.2\" />\n                  </g>\n                  <image class=\"img-slot\" style=\"display:none\" />\n                </g>\n                <g id=\"jk-forearm-r-root\">\n                  <g id=\"jk-part-foreArmR\">\n                    <g class=\"svg-fallback\">\n                      <path d=\"M-5.5,-3 C-6,12 -5,32 -4.2,43 C-4,47 4.2,47 4.4,43 C5,32 6,12 5.5,-3 C5,-8 -5,-8 -5.5,-3 Z\" fill=\"url(#jk-blazer-grad)\" stroke=\"#182033\" stroke-width=\"1.1\" />\n                      <rect x=\"-4.8\" y=\"38\" width=\"9.6\" height=\"4.5\" rx=\"1.5\" fill=\"#ffffff\" stroke=\"#cdd4de\" stroke-width=\"0.8\" />\n                    </g>\n                    <image class=\"img-slot\" style=\"display:none\" />\n                  </g>\n                  <g id=\"jk-hand-r-root\">\n                    <g id=\"jk-part-handR\">\n                      <g class=\"svg-fallback\">\n                        <path d=\"M-3.5,-1 C-5,4 -4.5,11 -1.5,13 C1.5,14 4.8,11 4.8,6 C4.8,2 3.5,-1 2.2,-1 Z\" fill=\"url(#skin-grad)\" stroke=\"#cfa085\" stroke-width=\"0.9\" />\n                      </g>\n                      <image class=\"img-slot\" style=\"display:none\" />\n                    </g>\n                  </g>\n                </g>\n              </g>\n            </g>\n          </g>\n        </g>\n</svg>\n<svg id=\"stg-boy-svg\" viewBox=\"405 175 200 285\" xmlns=\"http://www.w3.org/2000/svg\">\n<defs><linearGradient id=\"boy-hair-grad\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\">\n          <stop offset=\"0%\" stop-color=\"#45332a\" />\n          <stop offset=\"100%\" stop-color=\"#261a15\" />\n        </linearGradient>\n<linearGradient id=\"boy-parka-grad\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\">\n          <stop offset=\"0%\" stop-color=\"#e3a841\" />\n          <stop offset=\"100%\" stop-color=\"#c48324\" />\n        </linearGradient>\n<linearGradient id=\"boy-parka-back\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\">\n          <stop offset=\"0%\" stop-color=\"#c2872b\" />\n          <stop offset=\"100%\" stop-color=\"#9e6718\" />\n        </linearGradient>\n<linearGradient id=\"boy-shorts-grad\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\">\n          <stop offset=\"0%\" stop-color=\"#48566a\" />\n          <stop offset=\"100%\" stop-color=\"#313c4b\" />\n        </linearGradient>\n<linearGradient id=\"boy-iris\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\">\n          <stop offset=\"0%\" stop-color=\"#2a2422\" />\n          <stop offset=\"70%\" stop-color=\"#4e4036\" />\n          <stop offset=\"100%\" stop-color=\"#7c634f\" />\n        </linearGradient><radialGradient id=\"warm-sun-glow\" cx=\"76%\" cy=\"22%\" r=\"62%\">\n          <stop offset=\"0%\" stop-color=\"#fff8e8\" stop-opacity=\"0.92\" />\n          <stop offset=\"48%\" stop-color=\"#f7dfc1\" stop-opacity=\"0.42\" />\n          <stop offset=\"100%\" stop-color=\"#e8cfb2\" stop-opacity=\"0\" />\n        </radialGradient>\n<linearGradient id=\"floor-grad\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\">\n          <stop offset=\"0%\" stop-color=\"#d7bfa4\" />\n          <stop offset=\"100%\" stop-color=\"#bfa386\" />\n        </linearGradient>\n<linearGradient id=\"skin-grad\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\">\n          <stop offset=\"0%\" stop-color=\"#ffe7d6\" />\n          <stop offset=\"100%\" stop-color=\"#f5cfb8\" />\n        </linearGradient>\n<linearGradient id=\"skin-shadow\" x1=\"0\" y1=\"0\" x2=\"0\" y2=\"1\">\n          <stop offset=\"0%\" stop-color=\"#f2c8b0\" />\n          <stop offset=\"100%\" stop-color=\"#e4b397\" />\n        </linearGradient>\n<filter id=\"soft-shadow\" x=\"-30%\" y=\"-30%\" width=\"160%\" height=\"160%\">\n          <feGaussianBlur stdDeviation=\"3.5\" />\n        </filter></defs>\n<ellipse id=\"boy-shadow\" cx=\"510\" cy=\"437\" rx=\"36\" ry=\"7\" fill=\"#5e4632\" fill-opacity=\"0.28\" filter=\"url(#soft-shadow)\" />\n<g id=\"boy-root\">\n          <!-- \u5f8c\u308d\u8155\uff08\u5de6\u8155\uff09 -->\n          <g id=\"boy-arm-l-root\">\n            <g id=\"boy-part-upperArmL\">\n              <g class=\"svg-fallback\">\n                <path d=\"M-6.5,-4 C-7.5,10 -6.5,28 -5.5,40 C-5,44 5,44 5.5,40 C6.5,28 7.5,10 6.5,-4 C5.5,-9 -5.5,-9 -6.5,-4 Z\" fill=\"url(#boy-parka-back)\" stroke=\"#825312\" stroke-width=\"1.1\" />\n              </g>\n              <image class=\"img-slot\" style=\"display:none\" />\n            </g>\n            <g id=\"boy-forearm-l-root\">\n              <g id=\"boy-part-foreArmL\">\n                <g class=\"svg-fallback\">\n                  <path d=\"M-5,-2 C-5.5,10 -4.8,24 -4,34 C-3.8,37.5 3.8,37.5 4,34 C4.8,24 5.5,10 5,-2 C4.5,-6.5 -4.5,-6.5 -5,-2 Z\" fill=\"url(#boy-parka-back)\" stroke=\"#825312\" stroke-width=\"1\" />\n                  <rect x=\"-4.5\" y=\"30\" width=\"9\" height=\"4.5\" rx=\"1.5\" fill=\"#9a6417\" />\n                </g>\n                <image class=\"img-slot\" style=\"display:none\" />\n              </g>\n              <g id=\"boy-hand-l-root\">\n                <g id=\"boy-part-handL\">\n                  <g class=\"svg-fallback\">\n                    <path d=\"M-3.4,-1 C-4.8,3.5 -4.2,9.5 -1.2,11.2 C1.8,12 4.6,9.5 4.6,5 C4.6,1.5 3.4,-1 2,-1 Z\" fill=\"url(#skin-shadow)\" stroke=\"#c79579\" stroke-width=\"0.9\" />\n                  </g>\n                  <image class=\"img-slot\" style=\"display:none\" />\n                </g>\n              </g>\n            </g>\n          </g>\n\n          <!-- \u5f8c\u308d\u811a\uff08\u5de6\u811a\u30fb2\u30dc\u30fc\u30f3IK\uff09 -->\n          <g id=\"boy-leg-l-root\">\n            <g id=\"boy-part-thighL\">\n              <g class=\"svg-fallback\">\n                <!-- \u819d\u4e08\u30d1\u30f3\u30c4 -->\n                <path d=\"M-9.5,-4 C-10.5,14 -9.5,34 -8.5,48 C-7.5,52 7.5,52 8.5,48 C9.5,34 10.5,14 9.5,-4 C8.5,-10 -8.5,-10 -9.5,-4 Z\" fill=\"#323d4c\" stroke=\"#222a35\" stroke-width=\"1.1\" />\n              </g>\n              <image class=\"img-slot\" style=\"display:none\" />\n            </g>\n            <g id=\"boy-shin-l-root\">\n              <g id=\"boy-part-shinL\">\n                <g class=\"svg-fallback\">\n                  <path d=\"M-6.5,-2 C-7,12 -6,34 -5,50 C-4.5,54 4.5,54 5,50 C6,34 7,12 6.5,-2 C6,-6.5 -6,-6.5 -6.5,-2 Z\" fill=\"url(#skin-shadow)\" stroke=\"#c79579\" stroke-width=\"0.9\" />\n                  <!-- \u767d\u30bd\u30c3\u30af\u30b9 -->\n                  <path d=\"M-5.7,31 L5.7,31 L5,50 C4.5,53 4.5,53 -5,50 Z\" fill=\"#eef1f5\" stroke=\"#bcc3cd\" stroke-width=\"0.8\" />\n                </g>\n                <image class=\"img-slot\" style=\"display:none\" />\n              </g>\n              <g id=\"boy-foot-l-root\">\n                <g id=\"boy-part-footL\">\n                  <g class=\"svg-fallback\">\n                    <!-- \u30b9\u30cb\u30fc\u30ab\u30fc -->\n                    <path d=\"M-7,-2 L4,-2 C9,-1 15,2 16.5,6 C17,8.5 15,9.5 11,9.5 L-7,9.5 C-9,9.5 -9.5,5.5 -8.5,1 Z\" fill=\"#3f6a8a\" stroke=\"#28465d\" stroke-width=\"1.1\" />\n                    <path d=\"M-8,7 L16,7 L15.5,9.5 L-7.5,9.5 Z\" fill=\"#f7f9fb\" />\n                  </g>\n                  <image class=\"img-slot\" style=\"display:none\" />\n                </g>\n              </g>\n            </g>\n          </g>\n\n          <!-- \u9aa8\u76e4\u30fb\u4f53\u5e79 -->\n          <g id=\"boy-pelvis-root\">\n            <!-- \u524d\u811a\uff08\u53f3\u811a\u30fb2\u30dc\u30fc\u30f3IK\uff09 -->\n            <g id=\"boy-leg-r-root\">\n              <g id=\"boy-part-thighR\">\n                <g class=\"svg-fallback\">\n                  <path d=\"M-9.5,-4 C-10.5,14 -9.5,34 -8.5,48 C-7.5,52 7.5,52 8.5,48 C9.5,34 10.5,14 9.5,-4 C8.5,-10 -8.5,-10 -9.5,-4 Z\" fill=\"url(#boy-shorts-grad)\" stroke=\"#26303d\" stroke-width=\"1.1\" />\n                </g>\n                <image class=\"img-slot\" style=\"display:none\" />\n              </g>\n              <g id=\"boy-shin-r-root\">\n                <g id=\"boy-part-shinR\">\n                  <g class=\"svg-fallback\">\n                    <path d=\"M-6.5,-2 C-7,12 -6,34 -5,50 C-4.5,54 4.5,54 5,50 C6,34 7,12 6.5,-2 C6,-6.5 -6,-6.5 -6.5,-2 Z\" fill=\"url(#skin-grad)\" stroke=\"#cfa085\" stroke-width=\"0.9\" />\n                    <path d=\"M-5.7,31 L5.7,31 L5,50 C4.5,53 4.5,53 -5,50 Z\" fill=\"#ffffff\" stroke=\"#c7ced8\" stroke-width=\"0.8\" />\n                  </g>\n                  <image class=\"img-slot\" style=\"display:none\" />\n                </g>\n                <g id=\"boy-foot-r-root\">\n                  <g id=\"boy-part-footR\">\n                    <g class=\"svg-fallback\">\n                      <path d=\"M-7,-2 L4,-2 C9,-1 15,2 16.5,6 C17,8.5 15,9.5 11,9.5 L-7,9.5 C-9,9.5 -9.5,5.5 -8.5,1 Z\" fill=\"#4f82a8\" stroke=\"#2d4e68\" stroke-width=\"1.1\" />\n                      <path d=\"M-8,7 L16,7 L15.5,9.5 L-7.5,9.5 Z\" fill=\"#ffffff\" />\n                      <line x1=\"3\" y1=\"0.5\" x2=\"7.5\" y2=\"2.5\" stroke=\"#ffffff\" stroke-width=\"1.3\" stroke-linecap=\"round\" />\n                    </g>\n                    <image class=\"img-slot\" style=\"display:none\" />\n                  </g>\n                </g>\n              </g>\n            </g>\n\n            <!-- \u4e0a\u534a\u8eab\uff08\u30b8\u30c3\u30d7\u30d1\u30fc\u30ab\u30fc\u00d7\u767dT\u30b7\u30e3\u30c4\uff09 -->\n            <g id=\"boy-torso-root\">\n              <!-- \u80cc\u4e2d\u306e\u30d5\u30fc\u30c9 -->\n              <g id=\"boy-part-hood\">\n                <g class=\"svg-fallback\">\n                  <path d=\"M-15,-56 C-24,-52 -24,-36 -14,-34 L-8,-54 Z\" fill=\"#c78828\" stroke=\"#855512\" stroke-width=\"1.1\" />\n                </g>\n                <image class=\"img-slot\" style=\"display:none\" />\n              </g>\n\n              <g id=\"boy-part-torso\">\n                <g class=\"svg-fallback\">\n                  <!-- \u767dT\u30b7\u30e3\u30c4\uff08\u30a4\u30f3\u30ca\u30fc\uff09 -->\n                  <path d=\"M-15,-4 C-17,-22 -17,-44 -14,-56 L14,-56 C17,-44 17,-22 15,-4 C8,-1 -8,-1 -15,-4 Z\" fill=\"#f8fafc\" stroke=\"#cfd6df\" stroke-width=\"1.1\" />\n                  <!-- \u30de\u30b9\u30bf\u30fc\u30c9\u8272\u306e\u30b8\u30c3\u30d7\u30d1\u30fc\u30ab\u30fc\uff08\u524d\u958b\u304d\u98a8\uff09 -->\n                  <path d=\"M-16,-6 C-19,-24 -19,-46 -15,-57 L-4,-57 L-3,-6 Z\" fill=\"url(#boy-parka-grad)\" stroke=\"#8e5c15\" stroke-width=\"1.2\" />\n                  <path d=\"M16,-6 C19,-24 19,-46 15,-57 L5,-57 L4,-6 Z\" fill=\"url(#boy-parka-grad)\" stroke=\"#8e5c15\" stroke-width=\"1.2\" />\n                  <!-- \u30d1\u30fc\u30ab\u30fc\u30dd\u30b1\u30c3\u30c8 -->\n                  <path d=\"M-15,-19 L-6,-17 L-6,-7 L-15,-7 Z\" fill=\"#cf902e\" stroke=\"#8e5c15\" stroke-width=\"0.9\" />\n                  <path d=\"M15,-19 L6,-17 L6,-7 L15,-7 Z\" fill=\"#cf902e\" stroke=\"#8e5c15\" stroke-width=\"0.9\" />\n                </g>\n                <image class=\"img-slot\" style=\"display:none\" />\n              </g>\n\n              <!-- \u30d5\u30fc\u30c9\u7d10\uff08\u3070\u306d\u7269\u7406\u3067\u63fa\u308c\u308b\uff09 -->\n              <g id=\"boy-cord-l-root\" transform=\"translate(-4, -52)\">\n                <g id=\"boy-part-hoodCordL\">\n                  <g class=\"svg-fallback\">\n                    <path d=\"M0,0 Q-2,10 -1,19\" fill=\"none\" stroke=\"#f7f4ec\" stroke-width=\"2\" stroke-linecap=\"round\" />\n                    <circle cx=\"-1\" cy=\"19.5\" r=\"1.6\" fill=\"#d9ccb8\" />\n                  </g>\n                  <image class=\"img-slot\" style=\"display:none\" />\n                </g>\n              </g>\n              <g id=\"boy-cord-r-root\" transform=\"translate(5, -52)\">\n                <g id=\"boy-part-hoodCordR\">\n                  <g class=\"svg-fallback\">\n                    <path d=\"M0,0 Q2,10 1,18\" fill=\"none\" stroke=\"#f7f4ec\" stroke-width=\"2\" stroke-linecap=\"round\" />\n                    <circle cx=\"1\" cy=\"18.5\" r=\"1.6\" fill=\"#d9ccb8\" />\n                  </g>\n                  <image class=\"img-slot\" style=\"display:none\" />\n                </g>\n              </g>\n\n              <!-- \u9996\uff06\u982d -->\n              <g id=\"boy-neck-root\">\n                <g id=\"boy-part-neck\">\n                  <g class=\"svg-fallback\">\n                    <path d=\"M-5,2 L-4.6,-12 L4.6,-12 L5,2 Z\" fill=\"url(#skin-shadow)\" stroke=\"#c79579\" stroke-width=\"0.9\" />\n                  </g>\n                  <image class=\"img-slot\" style=\"display:none\" />\n                </g>\n\n                <g id=\"boy-head-root\">\n                  <g id=\"boy-part-head\">\n                    <g class=\"svg-fallback\">\n                      <!-- \u8033 -->\n                      <ellipse cx=\"-19\" cy=\"-20\" rx=\"4.4\" ry=\"5.8\" fill=\"url(#skin-grad)\" stroke=\"#cfa085\" stroke-width=\"1\" />\n                      <!-- \u5c11\u3057\u4e38\u307f\u306e\u3042\u308b\u5c11\u5e74\u306e\u9854 -->\n                      <path d=\"M-18,-29 C-19,-13 -13,-1 2,-1 C15,-1 21,-12 20,-29 C19,-44 10,-51 0,-51 C-11,-51 -18,-43 -18,-29 Z\" fill=\"url(#skin-grad)\" stroke=\"#cfa085\" stroke-width=\"1.1\" />\n                      <!-- \u30c1\u30fc\u30af -->\n                      <ellipse id=\"boy-blush-l\" cx=\"-6.5\" cy=\"-13\" rx=\"4.6\" ry=\"2.4\" fill=\"#f08a8a\" fill-opacity=\"0.22\" />\n                      <ellipse id=\"boy-blush-r\" cx=\"11.5\" cy=\"-13\" rx=\"4.6\" ry=\"2.4\" fill=\"#f08a8a\" fill-opacity=\"0.22\" />\n                      <!-- \u9f3b -->\n                      <path d=\"M4.8,-17.5 L6.2,-15 L4.8,-14.5\" fill=\"none\" stroke=\"#c9957a\" stroke-width=\"1.1\" stroke-linecap=\"round\" />\n\n                      <!-- \u9854\u30d1\u30fc\u30c4 -->\n                      <g id=\"boy-face\">\n                        <g id=\"boy-eye-l\" transform=\"translate(-5.5, -22)\">\n                          <ellipse cx=\"0\" cy=\"0\" rx=\"4.5\" ry=\"5\" fill=\"#ffffff\" />\n                          <g class=\"pupil-group\">\n                            <ellipse cx=\"0.6\" cy=\"0.3\" rx=\"3\" ry=\"3.6\" fill=\"url(#boy-iris)\" />\n                            <circle cx=\"0.8\" cy=\"0.5\" r=\"1.35\" fill=\"#181210\" />\n                            <circle cx=\"-0.7\" cy=\"-1.4\" r=\"1.2\" fill=\"#ffffff\" />\n                          </g>\n                          <path class=\"eyelid-top\" d=\"M-5,-2 C-2.8,-6 2.8,-6 5,-2\" fill=\"none\" stroke=\"#241a15\" stroke-width=\"2\" stroke-linecap=\"round\" />\n                          <rect class=\"blink-cover\" x=\"-5.4\" y=\"-6.2\" width=\"10.8\" height=\"0\" rx=\"2\" fill=\"#fce0ce\" />\n                        </g>\n\n                        <g id=\"boy-eye-r\" transform=\"translate(10.5, -22)\">\n                          <ellipse cx=\"0\" cy=\"0\" rx=\"4.7\" ry=\"5.1\" fill=\"#ffffff\" />\n                          <g class=\"pupil-group\">\n                            <ellipse cx=\"0.6\" cy=\"0.3\" rx=\"3.1\" ry=\"3.7\" fill=\"url(#boy-iris)\" />\n                            <circle cx=\"0.8\" cy=\"0.5\" r=\"1.4\" fill=\"#181210\" />\n                            <circle cx=\"-0.7\" cy=\"-1.4\" r=\"1.25\" fill=\"#ffffff\" />\n                          </g>\n                          <path class=\"eyelid-top\" d=\"M-5.2,-2 C-2.8,-6.2 2.8,-6.2 5.2,-2\" fill=\"none\" stroke=\"#241a15\" stroke-width=\"2.1\" stroke-linecap=\"round\" />\n                          <rect class=\"blink-cover\" x=\"-5.6\" y=\"-6.3\" width=\"11.2\" height=\"0\" rx=\"2\" fill=\"#fce0ce\" />\n                        </g>\n\n                        <!-- \u7709\uff08\u5c11\u3057\u5143\u6c17\u3081\uff09 -->\n                        <path id=\"boy-brow-l\" d=\"M-10.5,-30.5 Q-5.5,-32.5 -0.5,-30.5\" fill=\"none\" stroke=\"#30221c\" stroke-width=\"1.9\" stroke-linecap=\"round\" />\n                        <path id=\"boy-brow-r\" d=\"M5.5,-30.5 Q10.5,-32.5 15.5,-30.5\" fill=\"none\" stroke=\"#30221c\" stroke-width=\"1.9\" stroke-linecap=\"round\" />\n\n                        <!-- \u53e3 -->\n                        <g id=\"boy-mouth-group\" transform=\"translate(3, -7.5)\">\n                          <path id=\"boy-mouth\" d=\"M-4,0 Q0,2.5 4,0\" fill=\"none\" stroke=\"#a6524b\" stroke-width=\"1.6\" stroke-linecap=\"round\" />\n                        </g>\n                      </g>\n                    </g>\n                    <image class=\"img-slot\" style=\"display:none\" />\n                  </g>\n\n                  <!-- \u30b7\u30e7\u30fc\u30c8\u30d8\u30a2 -->\n                  <g id=\"boy-part-frontHair\">\n                    <g class=\"svg-fallback\">\n                      <path d=\"M-21,-22 C-24,-43 -13,-56 2,-56 C16,-55 24,-44 22,-27 C18,-35 14,-37 10,-28 C7,-37 1,-38 -4,-28 C-8,-36 -14,-35 -17,-25 C-18,-19 -20,-18 -21,-22 Z\" fill=\"url(#boy-hair-grad)\" stroke=\"#1b120e\" stroke-width=\"1.1\" />\n                      <!-- \u895f\u8db3 -->\n                      <path d=\"M-21,-22 C-22,-14 -20,-8 -16,-7 L-17,-18 Z\" fill=\"url(#boy-hair-grad)\" />\n                    </g>\n                    <image class=\"img-slot\" style=\"display:none\" />\n                  </g>\n\n                  <!-- \u63fa\u308c\u308b\u6bdb\u5148\uff08\u30a2\u30db\u6bdb\u30fb\u30c8\u30c3\u30d7\u6bdb\u675f\uff09 -->\n                  <g id=\"boy-hairtip-root\" transform=\"translate(-3, -53)\">\n                    <g id=\"boy-part-hairTip\">\n                      <g class=\"svg-fallback\">\n                        <path d=\"M0,2 C-4,-7 -11,-9 -13,-5 C-8,-5 -4,-2 -2,3 Z\" fill=\"url(#boy-hair-grad)\" stroke=\"#1b120e\" stroke-width=\"0.9\" />\n                        <path d=\"M2,1 C5,-7 11,-8 13,-4 C8,-4 5,-1 3,2 Z\" fill=\"url(#boy-hair-grad)\" stroke=\"#1b120e\" stroke-width=\"0.9\" />\n                      </g>\n                      <image class=\"img-slot\" style=\"display:none\" />\n                    </g>\n                  </g>\n                </g>\n              </g>\n\n              <!-- \u524d\u8155\uff08\u53f3\u8155\uff09 -->\n              <g id=\"boy-arm-r-root\">\n                <g id=\"boy-part-upperArmR\">\n                  <g class=\"svg-fallback\">\n                    <path d=\"M-6.5,-4 C-7.5,10 -6.5,28 -5.5,40 C-5,44 5,44 5.5,40 C6.5,28 7.5,10 6.5,-4 C5.5,-9 -5.5,-9 -6.5,-4 Z\" fill=\"url(#boy-parka-grad)\" stroke=\"#8e5c15\" stroke-width=\"1.1\" />\n                  </g>\n                  <image class=\"img-slot\" style=\"display:none\" />\n                </g>\n                <g id=\"boy-forearm-r-root\">\n                  <g id=\"boy-part-foreArmR\">\n                    <g class=\"svg-fallback\">\n                      <path d=\"M-5,-2 C-5.5,10 -4.8,24 -4,34 C-3.8,37.5 3.8,37.5 4,34 C4.8,24 5.5,10 5,-2 C4.5,-6.5 -4.5,-6.5 -5,-2 Z\" fill=\"url(#boy-parka-grad)\" stroke=\"#8e5c15\" stroke-width=\"1\" />\n                      <rect x=\"-4.5\" y=\"30\" width=\"9\" height=\"4.5\" rx=\"1.5\" fill=\"#b97a1f\" />\n                    </g>\n                    <image class=\"img-slot\" style=\"display:none\" />\n                  </g>\n                  <g id=\"boy-hand-r-root\">\n                    <g id=\"boy-part-handR\">\n                      <g class=\"svg-fallback\">\n                        <path d=\"M-3.4,-1 C-4.8,3.5 -4.2,9.5 -1.2,11.2 C1.8,12 4.6,9.5 4.6,5 C4.6,1.5 3.4,-1 2,-1 Z\" fill=\"url(#skin-grad)\" stroke=\"#cfa085\" stroke-width=\"0.9\" />\n                      </g>\n                      <image class=\"img-slot\" style=\"display:none\" />\n                    </g>\n                  </g>\n                </g>\n              </g>\n            </g>\n          </g>\n        </g>\n</svg>\n</div></div>"
      + '<div id="stgDollSlot"></div></div>'
      + '<div id="stgBar"><div id="stgWho"></div><div id="stgLine"></div><div id="stgChoices"></div><div id="stgTapHint">タップで進む</div></div>';
    document.body.appendChild(ov);
    ['stgOverlay','stgStage','stgBg','stgFilm','stgActors','stgDollSlot','stgWho','stgLine','stgChoices'].forEach(function(id){ els[id] = document.getElementById(id); });
    __stgStartEngine();
    document.getElementById('stgStop').addEventListener('click', function(ev){ ev.stopPropagation(); if (token) token.cancelled = true; finish(); });
    els.stgOverlay.addEventListener('click', function(){
      if (els.stgChoices.style.display !== 'none') return;
      show(idx + 1);
    });
  }
  function stgSetActor(id, o){
    try {
      var H = window.__StgHuman; if (!H) return;
      if (o.p) H.playPreset(id, o.p);
      if (o.e) H.setExpression(id, o.e);
      H.setTalking(id, !!o.talk);
    } catch (e) {}
  }
  function stgGaze(x, y){
    try { var H = window.__StgHuman; if (!H) return; H.setControl('jk', 'eyeLookX', x); H.setControl('jk', 'eyeLookY', y); H.setControl('boy', 'eyeLookX', x); H.setControl('boy', 'eyeLookY', y); } catch (e) {}
  }
  function applyStep(s){
    var M = window.MarionetteModel, doll = document.getElementById('zkDoll');
    try { if (s.m) M.playPreset(s.m); } catch (e) {}
    try { if (s.e) M.setExpression(s.e); } catch (e) {}
    if (s.go && GO[s.go] && doll) doll.style.left = GO[s.go];
    var scene = s.show ? PEOPLE_SCENES[s.show] : undefined;
    if (s.show && scene){
      els.stgFilm.style.opacity = 0;
      els.stgActors.style.opacity = 1;
      els.stgBg.src = scene === 'anechoic' ? 'img/stage024/anechoic-room.webp' : 'img/pano-room.webp';
      if (SCENE_CONF[scene]) SCENE_CONF[scene]();
    } else if (s.show){
      els.stgActors.style.opacity = 0;
      els.stgFilm.src = 'img/stage024/' + s.show;
      els.stgFilm.style.opacity = 1;
      els.stgBg.src = 'img/pano-room.webp';
    }
    var t = s.t || '';
    if (t.indexOf('女子高生『') === 0){
      els.stgWho.textContent = '';
      if (els.stgActors.style.opacity === '1'){ stgSetActor('jk', { talk: true }); stgSetActor('boy', { p: 'lookPartner', talk: false }); }
    } else if (t.indexOf('少年『') === 0){
      els.stgWho.textContent = '';
      if (els.stgActors.style.opacity === '1'){ stgSetActor('boy', { talk: true }); stgSetActor('jk', { p: 'lookPartner', talk: false }); }
    } else {
      els.stgWho.textContent = 'マリオネットガール';
      stgSetActor('jk', { talk: false }); stgSetActor('boy', { talk: false });
    }
    els.stgLine.textContent = t;
  }
  function runBranch(steps){
    branch = steps; var bi = 0;
    (function next(){
      if (!branch || bi >= branch.length){ branch = null; show(idx + 1); return; }
      applyStep(branch[bi]); bi++;
      var s = branch[bi - 1];
      var holdMs = Math.min(12000, Math.max(2400 + (s.t || '').length * 110, (s.t || '').length >= 30 ? 5000 : 0));
      var waitMs = s.wait ? Math.max(s.wait * 1000, holdMs - 600) : holdMs;
      timer = setTimeout(function(){ if (token && token.cancelled) return finish(); next(); }, waitMs);
    })();
  }
  function show(i){
    clearTimeout(timer);
    if (token && token.cancelled) return finish();
    idx = i;
    if (idx >= PROG.length){
      els.stgWho.textContent = ''; els.stgLine.textContent = '（おわり）';
      els.stgActors.style.opacity = 0; els.stgFilm.style.opacity = 0;
      timer = setTimeout(finish, 2800);
      return;
    }
    var n = PROG[idx];
    els.stgChoices.style.display = 'none'; els.stgChoices.innerHTML = '';
    if (n.type !== 'step'){
      els.stgWho.textContent = ''; els.stgLine.textContent = n.q || '';
      els.stgChoices.style.display = 'flex';
      [['A', n.aLabel, n.a], ['B', n.bLabel, n.b]].forEach(function(opt){
        var b = document.createElement('button'); b.className = 'stg-choice-btn'; b.textContent = opt[0] + '．' + opt[1];
        b.addEventListener('click', function(ev){ ev.stopPropagation(); els.stgChoices.style.display = 'none'; runBranch(opt[2]); });
        els.stgChoices.appendChild(b);
      });
      return;
    }
    applyStep(n);
    var holdMs = Math.min(12000, Math.max(2400 + (n.t || '').length * 110, (n.t || '').length >= 30 ? 5000 : 0));
    var waitMs = n.wait ? Math.max(n.wait * 1000, holdMs - 600) : holdMs;
    timer = setTimeout(function(){ show(idx + 1); }, waitMs);
  }
  function finish(){
    clearTimeout(timer);
    var doll = document.getElementById('zkDoll');
    els.stgOverlay.classList.remove('on');
    setTimeout(function(){
      els.stgOverlay.style.display = 'none';
      if (doll && dollHome){
        doll.classList.remove('zk-onstage');
        doll.style.left = '';
        if (dollHome.next) dollHome.parent.insertBefore(doll, dollHome.next); else dollHome.parent.appendChild(doll);
      }
      if (finishFn) { var f = finishFn; finishFn = null; f(); }
    }, 650);
  }
  window.__zkStagePlay = function(tk){
    return new Promise(function(resolve){
      build();
      token = tk; finishFn = resolve;
      var doll = document.getElementById('zkDoll');
      dollHome = { parent: doll.parentNode, next: doll.nextSibling };
      els.stgDollSlot.appendChild(doll);
      doll.classList.add('zk-onstage');
      els.stgOverlay.style.display = 'flex';
      requestAnimationFrame(function(){ els.stgOverlay.classList.add('on'); });
      els.stgBg.src = 'img/pano-room.webp';
      els.stgActors.style.opacity = 0; els.stgFilm.style.opacity = 0;
      branch = null;
      show(0);
    });
  };
})();
