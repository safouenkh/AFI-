// Scroll-controlled hero: a plot in an industrial zone becomes a factory.
// Plays a photo-real frame sequence from /animation/factory/ (built by tools/make_hero_frames.py
// from an AI-generated video). Until those frames exist, a procedural drawing stands in.
(() => {
  const copy = {
    fr: {scroll:'Défiler pour découvrir', cta:'Trouver un terrain', skip:'Passer l’introduction', stages:[['Le terrain','Chaque usine commence par un terrain.','Un lot viabilisé au cœur d’une zone industrielle.'],['Le plan','Concevoir et planifier.','Implantation, accès et réseaux pensés dès le départ.'],['Le chantier','Construire avec précision.','Charpente, bardage et équipements prennent forme.'],['L’usine','Votre activité prend vie.','Une unité de production prête à fonctionner.']]},
    en: {scroll:'Scroll to discover', cta:'Find land', skip:'Skip the introduction', stages:[['The land','Every factory starts with a plot.','A serviced lot at the heart of an industrial zone.'],['The plan','Design and plan.','Layout, access and utilities considered from the start.'],['Construction','Build with precision.','Steel frame, cladding and equipment take shape.'],['The factory','Your business comes to life.','A production unit ready to operate.']]},
    ar: {scroll:'مرّر لاكتشاف المراحل', cta:'البحث عن مقسم', skip:'تخطي المقدمة', stages:[['الأرض','كل مصنع يبدأ بمقسم.','مقسم مهيأ في قلب منطقة صناعية.'],['المخطط','التصميم والتخطيط.','التموقع والمداخل والشبكات مدروسة منذ البداية.'],['الورشة','البناء بدقة.','الهيكل المعدني والكسوة والتجهيزات تتشكل.'],['المصنع','نشاطك يبدأ.','وحدة إنتاج جاهزة للعمل.']]}
  };
  const FRAMES = '/animation/factory/';
  let bounds = [0, .18, .4, .78, 1];
  let dispose = () => {};
  let wind = 1; // steam drift direction: away from the text column

  /* ---------- small drawing helpers ---------- */
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const seg = (p, a, b) => clamp((p - a) / (b - a));
  const ease = t => 1 - Math.pow(1 - t, 3);
  const mix = (a, b, t) => a + (b - a) * t;
  const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
  const tint = (a, b, t) => { const x = rgb(a), y = rgb(b); return `rgb(${x.map((v, i) => Math.round(mix(v, y[i], t))).join(',')})`; };
  const seeded = seed => () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  function poly(ctx, pts, fill, stroke, width) {
    ctx.beginPath(); pts.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)); ctx.closePath();
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
    if (stroke) { ctx.strokeStyle = stroke; ctx.lineWidth = width || 1; ctx.stroke(); }
  }
  function box(ctx, x, y, w, h, fill) { ctx.fillStyle = fill; ctx.fillRect(x, y, w, h); }
  function line(ctx, x1, y1, x2, y2, color, width) { ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.strokeStyle = color; ctx.lineWidth = width; ctx.stroke(); }
  function alpha(ctx, a, fn) { if (a <= 0) return; ctx.save(); ctx.globalAlpha *= clamp(a); fn(); ctx.restore(); }
  function wheel(ctx, x, y, r) { ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = '#222b30'; ctx.fill(); ctx.beginPath(); ctx.arc(x, y, r * .45, 0, 7); ctx.fillStyle = '#9aa5aa'; ctx.fill(); }
  function gear(ctx, x, y, r, color) {
    ctx.beginPath();
    for (let i = 0; i < 16; i++) { const a = i * Math.PI / 8, rr = i % 2 ? r * .72 : r; ctx.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr); }
    ctx.closePath(); ctx.fillStyle = color; ctx.fill();
    ctx.beginPath(); ctx.arc(x, y, r * .32, 0, 7); ctx.fillStyle = '#0b4965'; ctx.fill();
  }
  function tree(ctx, x, k) {
    if (k <= 0) return;
    box(ctx, x - 3 * k, -34 * k, 6 * k, 34 * k, '#6b5440');
    ctx.beginPath(); ctx.arc(x, -48 * k, 24 * k, 0, 7); ctx.fillStyle = '#6f9a5a'; ctx.fill();
    ctx.beginPath(); ctx.arc(x - 10 * k, -40 * k, 15 * k, 0, 7); ctx.fillStyle = '#5c8a4b'; ctx.fill();
  }

  /* ---------- the factory, in local units (origin = ground line, centre of the plot) ---------- */
  const HALL_X = -230, HALL_W = 520, HALL_H = 170, TOOTH = 104, TOOTH_H = 55, OFFICE_X = -380, OFFICE_W = 150, OFFICE_H = 120;
  const COLUMNS = Array.from({length: 6}, (_, i) => HALL_X + i * TOOTH);
  const OUTLINE = [[OFFICE_X, 0], [OFFICE_X, -OFFICE_H], [HALL_X, -OFFICE_H], [HALL_X, -HALL_H - TOOTH_H],
    ...Array.from({length: 5}, (_, k) => [[HALL_X + (k + 1) * TOOTH, -HALL_H], [HALL_X + (k + 1) * TOOTH, k < 4 ? -HALL_H - TOOTH_H : -HALL_H]]).flat(), [HALL_X + HALL_W, 0]];
  const OUTLINE_LENGTH = OUTLINE.reduce((sum, pt, i) => i ? sum + Math.hypot(pt[0] - OUTLINE[i - 1][0], pt[1] - OUTLINE[i - 1][1]) : 0, 0);

  function bulldozer(ctx, x) {
    box(ctx, x - 34, -16, 62, 14, '#3a3f42');
    for (let i = 0; i < 5; i++) wheel(ctx, x - 28 + i * 13, -9, 5);
    box(ctx, x - 30, -40, 46, 24, '#f2b632');
    box(ctx, x - 22, -62, 26, 22, '#f2b632');
    box(ctx, x - 18, -58, 18, 14, '#a9d0e0');
    poly(ctx, [[x + 28, -38], [x + 40, -38], [x + 46, -2], [x + 30, -2]], '#c98f1c');
  }

  function crane(ctx, p) {
    const rise = ease(seg(p, .4, .46)), leave = seg(p, .79, .86);
    if (rise <= 0 || leave >= 1) return;
    alpha(ctx, 1 - leave, () => {
      ctx.save(); ctx.translate(leave * 260, 0);
      const mx = 440, top = -380 * rise, yellow = '#f2b632';
      line(ctx, mx - 8, 0, mx - 8, top, yellow, 4); line(ctx, mx + 8, 0, mx + 8, top, yellow, 4);
      for (let y = 0; y > top + 18; y -= 18) line(ctx, mx - 8, y, mx + 8, y - 18, yellow, 2);
      box(ctx, mx - 26, -10, 52, 10, '#7d8a8f');
      alpha(ctx, seg(p, .45, .48), () => {
        const j = -380;
        line(ctx, mx - 680, j, mx + 150, j, yellow, 5); line(ctx, mx - 680, j + 14, mx + 150, j + 14, yellow, 2);
        for (let x = mx - 680; x < mx + 150; x += 20) line(ctx, x, j, x + 10, j + 14, yellow, 1.5);
        line(ctx, mx, j - 60, mx - 680, j, '#c9a227', 1.5); line(ctx, mx, j - 60, mx + 150, j, '#c9a227', 1.5);
        line(ctx, mx, j, mx, j - 60, yellow, 4);
        box(ctx, mx + 100, j + 14, 46, 30, '#5f6b70');
        box(ctx, mx - 22, j + 14, 30, 24, '#e2e8ea');
        const tx = mix(-200, 380, .5 + .5 * Math.sin((p - .46) * 26)), hook = -250 + 40 * Math.sin(p * 47);
        box(ctx, tx - 8, j + 12, 16, 8, '#3a3f42');
        line(ctx, tx, j + 20, tx, hook, '#2e3a40', 1.5);
        alpha(ctx, 1 - seg(p, .7, .74), () => box(ctx, tx - 48, hook, 96, 8, '#b5523b'));
      });
      ctx.restore();
    });
  }

  function factory(ctx, p) {
    const steel = '#b5523b';
    // Footings and slab.
    alpha(ctx, seg(p, .3, .34), () => [OFFICE_X, OFFICE_X + 75, ...COLUMNS].forEach(x => box(ctx, x - 9, -3, 18, 6, '#8d9496')));
    const slab = 8 * ease(seg(p, .34, .4));
    if (slab > 0) box(ctx, OFFICE_X - 10, -slab, HALL_W + OFFICE_W + 20, slab, '#c8ccca');
    // Steel frame.
    [OFFICE_X, OFFICE_X + 75].forEach(x => { const h = OFFICE_H * ease(seg(p, .43, .5)); if (h > 0) box(ctx, x - 4, -h, 8, h, steel); });
    COLUMNS.forEach((x, i) => { const h = HALL_H * ease(seg(p, .44 + i * .018, .5 + i * .018)); if (h > 0) box(ctx, x - 4, -h, 8, h, steel); });
    const beam = seg(p, .54, .58);
    if (beam > 0) { box(ctx, HALL_X - 4, -HALL_H - 4, (HALL_W + 8) * beam, 8, steel); box(ctx, OFFICE_X - 4, -OFFICE_H - 4, (OFFICE_W + 4) * beam, 8, steel); }
    for (let k = 0; k < 5; k++) {
      const f = seg(p, .56 + k * .016, .6 + k * .016), x0 = HALL_X + k * TOOTH;
      if (f <= 0) continue;
      ctx.save(); ctx.setLineDash([260 * f, 400]);
      poly(ctx, [[x0, -HALL_H], [x0, -HALL_H - TOOTH_H], [x0 + TOOTH, -HALL_H]], null, steel, 5);
      ctx.restore();
    }
    // Scaffolding beside the office.
    alpha(ctx, seg(p, .56, .6) * (1 - seg(p, .74, .78)), () => {
      for (let y = 0; y >= -130; y -= 26) line(ctx, OFFICE_X - 34, y, OFFICE_X - 6, y, '#8a969b', 2);
      [OFFICE_X - 34, OFFICE_X - 6].forEach(x => line(ctx, x, 0, x, -130, '#8a969b', 2));
      for (let y = 0; y > -130; y -= 26) line(ctx, OFFICE_X - 34, y, OFFICE_X - 6, y - 26, '#8a969b', 1);
    });
    // Cladding: hall walls fill left to right, the office gets its curtain wall.
    const clad = ease(seg(p, .6, .72));
    if (clad > 0) {
      const w = HALL_W * clad;
      box(ctx, HALL_X, -HALL_H, w, HALL_H, '#dde5e8');
      for (let x = HALL_X + 13; x < HALL_X + w; x += 13) line(ctx, x, -HALL_H, x, 0, '#c9d3d7', 1.5);
    }
    const office = seg(p, .6, .68);
    if (office > 0) {
      const w = OFFICE_W * office;
      box(ctx, OFFICE_X, -OFFICE_H, w, OFFICE_H, '#0f4f6c');
      ctx.save(); ctx.beginPath(); ctx.rect(OFFICE_X, -OFFICE_H, w, OFFICE_H); ctx.clip();
      for (let r = 0; r < 3; r++) for (let c = 0; c < 5; c++) box(ctx, OFFICE_X + 8 + c * 28.4, -OFFICE_H + 10 + r * 34, 22, 24, r === 2 && c > 0 && c < 3 ? '#9cc7da' : '#3a7a9a');
      ctx.restore();
    }
    // Sawtooth roof: gable ends with north-light glazing, then solar panels.
    for (let k = 0; k < 5; k++) {
      const x0 = HALL_X + k * TOOTH;
      alpha(ctx, seg(p, .64 + k * .02, .68 + k * .02), () => {
        poly(ctx, [[x0, -HALL_H], [x0, -HALL_H - TOOTH_H], [x0 + TOOTH, -HALL_H]], '#cbd5d9');
        poly(ctx, [[x0, -HALL_H], [x0, -HALL_H - TOOTH_H], [x0 + 14, -HALL_H - TOOTH_H + 7.4], [x0 + 14, -HALL_H]], '#a9d4e6');
        line(ctx, x0, -HALL_H - TOOTH_H, x0 + TOOTH, -HALL_H, '#5f737d', 5);
      });
      alpha(ctx, seg(p, .86 + k * .01, .9 + k * .01), () => {
        const a = [x0 + 18, -HALL_H - TOOTH_H + 10], b = [x0 + TOOTH - 6, -HALL_H - 2];
        poly(ctx, [[a[0], a[1] - 7], [b[0], b[1] - 7], b, a], '#1d3d5c');
        line(ctx, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2 - 7, (a[0] + b[0]) / 2, (a[1] + b[1]) / 2, '#6c8fae', 1);
      });
    }
    alpha(ctx, seg(p, .68, .72), () => box(ctx, OFFICE_X - 6, -OFFICE_H - 6, OFFICE_W + 6, 7, '#0b3a52'));
    // Loading docks, plinth band, entrance and company sign.
    alpha(ctx, seg(p, .72, .78), () => {
      [-150, -40, 70].forEach(x => {
        box(ctx, x - 4, -100, 92, 100, '#2e3a40');
        box(ctx, x, -96, 84, 96, '#55656d');
        for (let y = -88; y < 0; y += 8) line(ctx, x, y, x + 84, y, '#66767e', 1.5);
        for (let i = 0; i < 4; i++) box(ctx, x - 8, -24 + i * 6, 6, 3, i % 2 ? '#222222' : '#f2b632');
      });
      box(ctx, HALL_X, -22, HALL_W, 7, '#ae2632');
      box(ctx, OFFICE_X + 52, -52, 44, 52, '#9cc7da');
      box(ctx, OFFICE_X + 44, -60, 60, 7, '#0b3a52');
    });
    alpha(ctx, seg(p, .8, .86), () => { box(ctx, 176, -152, 96, 34, '#0b4965'); gear(ctx, 196, -135, 11, '#ffffff'); box(ctx, 214, -140, 48, 4, '#d8e6eb'); box(ctx, 214, -131, 34, 4, '#d8e6eb'); });
    // Stack.
    const stackH = 300 * ease(seg(p, .7, .77));
    if (stackH > 0) {
      const g = ctx.createLinearGradient(318, 0, 346, 0); g.addColorStop(0, '#d4dbde'); g.addColorStop(1, '#a7b2b7');
      box(ctx, 318, -stackH, 28, stackH, g);
      alpha(ctx, seg(p, .76, .8), () => { box(ctx, 318, -stackH + 14, 28, 9, '#ae2632'); box(ctx, 318, -stackH + 34, 28, 9, '#ae2632'); });
      box(ctx, 310, -16, 44, 16, '#8d9496');
    }
    // Steam, driven by scroll progress (no timer: nothing moves unless the visitor scrolls).
    alpha(ctx, seg(p, .84, .9), () => {
      for (let i = 0; i < 6; i++) {
        const t = (p * 7 + i / 6) % 1;
        ctx.beginPath(); ctx.arc(332 + wind * t * 70, -312 - t * 130, 9 + t * 28, 0, 7);
        ctx.fillStyle = `rgba(255,255,255,${.55 * (1 - t)})`; ctx.fill();
      }
    });
  }

  function blueprint(ctx, p) {
    alpha(ctx, seg(p, .17, .23) * (1 - seg(p, .5, .6)), () => {
      const ink = '#f4fbff';
      ctx.font = 'bold 13px Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      COLUMNS.forEach((x, i) => {
        ctx.save(); ctx.setLineDash([6, 6]); line(ctx, x, 18, x, -HALL_H - TOOTH_H - 10, 'rgba(244,251,255,.55)', 1.2); ctx.restore();
        ctx.beginPath(); ctx.arc(x, 30, 11, 0, 7); ctx.fillStyle = 'rgba(11,73,101,.85)'; ctx.fill(); ctx.strokeStyle = ink; ctx.lineWidth = 1.5; ctx.stroke();
        ctx.fillStyle = ink; ctx.fillText('ABCDEF'[i], x, 31);
      });
      ctx.save(); ctx.setLineDash([OUTLINE_LENGTH * seg(p, .2, .36), OUTLINE_LENGTH + 1]);
      ctx.beginPath(); OUTLINE.forEach(([x, y], i) => i ? ctx.lineTo(x, y) : ctx.moveTo(x, y));
      ctx.strokeStyle = ink; ctx.lineWidth = 2.5; ctx.stroke(); ctx.restore();
      alpha(ctx, seg(p, .28, .36), () => {
        const y = -HALL_H - TOOTH_H - 34;
        line(ctx, OFFICE_X, y, HALL_X + HALL_W, y, ink, 1.5);
        [OFFICE_X, HALL_X, HALL_X + HALL_W].forEach(x => line(ctx, x, y - 8, x, y + 8, ink, 1.5));
      });
    });
  }

  function plot(ctx, p) {
    const graded = seg(p, .04, .2);
    box(ctx, -480, -2, 960, 62, tint('#c3a674', '#b9a27a', graded));
    alpha(ctx, 1 - graded, () => { const r = seeded(11); for (let i = 0; i < 90; i++) box(ctx, -470 + r() * 940, r() * 54, 3 + r() * 5, 2 + r() * 2, r() > .5 ? '#a98d5e' : '#d4bd8c'); });
    alpha(ctx, seg(p, .06, .2) * (1 - seg(p, .34, .4)), () => { for (let x = -440; x < 440; x += 22) line(ctx, x, 8, x + 12, 8, '#a68b5f', 2); for (let x = -430; x < 430; x += 22) line(ctx, x, 26, x + 12, 26, '#a68b5f', 2); });
    // Paved apron, parking bays and verge when finished.
    alpha(ctx, seg(p, .8, .9), () => {
      box(ctx, -480, -2, 960, 52, '#a3abad');
      for (let x = -460; x < -260; x += 34) line(ctx, x, 6, x, 40, '#f2f2ee', 2);
      box(ctx, -480, 50, 960, 10, '#8bab6a');
    });
    // Boundary stakes and string line.
    alpha(ctx, 1 - seg(p, .4, .46), () => {
      line(ctx, -470, -22, 470, -22, 'rgba(255,255,255,.75)', 1);
      [-470, 470].forEach(x => { box(ctx, x - 2, -30, 4, 32, '#f4f0e6'); box(ctx, x - 2, -30, 4, 8, '#ae2632'); });
    });
    // Plot sign.
    alpha(ctx, 1 - seg(p, .74, .8), () => {
      box(ctx, 372, -70, 4, 70, '#6b5440'); box(ctx, 404, -70, 4, 70, '#6b5440');
      box(ctx, 360, -112, 60, 46, '#0b4965');
      ctx.fillStyle = '#ffffff'; ctx.font = 'bold 18px Arial, sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('AFI', 390, -96);
      box(ctx, 368, -82, 44, 4, '#ae2632');
    });
    // Survey tripod during planning.
    alpha(ctx, seg(p, .17, .22) * (1 - seg(p, .38, .42)), () => {
      line(ctx, 455, 0, 470, -52, '#3a3f42', 3); line(ctx, 485, 0, 470, -52, '#3a3f42', 3); line(ctx, 470, 2, 470, -52, '#3a3f42', 3);
      box(ctx, 459, -64, 22, 12, '#f2b632');
    });
    if (p > .02 && p < .22) bulldozer(ctx, mix(-380, 560, seg(p, .02, .22)));
  }

  function neighbours(ctx) {
    // Existing factories on both sides: the plot sits inside an industrial zone.
    box(ctx, -1010, -150, 380, 150, '#c7d0d4');
    poly(ctx, [[-1022, -150], [-820, -196], [-618, -150]], '#7d8f98');
    [-960, -870, -780].forEach(x => { box(ctx, x, -84, 60, 84, '#5c6b72'); for (let y = -76; y < 0; y += 8) line(ctx, x, y, x + 60, y, '#6c7b82', 1); });
    box(ctx, -1010, -24, 380, 6, '#0b4965');
    box(ctx, 600, -128, 400, 128, '#d3dadd');
    box(ctx, 594, -134, 412, 8, '#8a9aa1');
    for (let x = 614; x < 990; x += 40) box(ctx, x, -110, 26, 18, '#9cc0d0');
    box(ctx, 700, -70, 120, 70, '#5c6b72');
    box(ctx, 900, -230, 24, 104, '#b3bec3'); box(ctx, 900, -220, 24, 8, '#ae2632');
    ctx.beginPath(); ctx.ellipse(1040, -60, 34, 60, 0, 0, 7); ctx.fillStyle = '#e4e9eb'; ctx.fill();
  }

  function background(ctx, W, p, hy, rtl) {
    const sky = ctx.createLinearGradient(0, 0, 0, hy);
    sky.addColorStop(0, tint('#7f9fb6', '#5f99c0', p)); sky.addColorStop(1, tint('#f0d9b5', '#d9e9f0', p));
    box(ctx, 0, 0, W, hy + 2, sky);
    // The sun rises as the project advances.
    const sx = rtl ? W * .16 : W * .84, sy = mix(hy - 30, hy - 340, ease(p));
    const glow = ctx.createRadialGradient(sx, sy, 10, sx, sy, 130);
    glow.addColorStop(0, 'rgba(255,240,200,.9)'); glow.addColorStop(1, 'rgba(255,240,200,0)');
    box(ctx, sx - 130, sy - 130, 260, 260, glow);
    ctx.beginPath(); ctx.arc(sx, sy, 34, 0, 7); ctx.fillStyle = '#fff4d6'; ctx.fill();
    [[.2, 120, 1], [.55, 190, .8], [.78, 90, .9]].forEach(([x, y, k]) => {
      const cx = ((x * W + p * 160) % (W + 200)) - 100;
      ctx.fillStyle = 'rgba(255,255,255,.55)';
      [[0, 0, 60], [45, 8, 42], [-45, 10, 38]].forEach(([dx, dy, r]) => { ctx.beginPath(); ctx.ellipse(cx + dx * k, y + dy, r * k, r * .45 * k, 0, 0, 7); ctx.fill(); });
    });
    [[hy - 34, 34, 230, '#b4c3bd'], [hy - 12, 18, 150, '#a2b4ab']].forEach(([base, amp, wl, fill]) => {
      ctx.beginPath(); ctx.moveTo(0, hy + 2);
      for (let x = 0; x <= W + 40; x += 40) ctx.lineTo(x, base - amp * (.5 + .5 * Math.sin(x / wl + amp)));
      ctx.lineTo(W, hy + 2); ctx.closePath(); ctx.fillStyle = fill; ctx.fill();
    });
    // Distant industrial skyline.
    const r = seeded(29);
    for (let x = -20; x < W; x += 50 + r() * 90) {
      const w = 40 + r() * 80, h = 16 + r() * 46, c = r() > .5 ? '#93a6af' : '#8698a2';
      box(ctx, x, hy - h, w, h, c);
      if (r() > .6) for (let k = 0; k < Math.floor(w / 18); k++) poly(ctx, [[x + k * 18, hy - h], [x + k * 18, hy - h - 8], [x + k * 18 + 18, hy - h]], c);
      if (r() > .78) box(ctx, x + w * .7, hy - h - 50 - r() * 40, 7, 90, '#a8b6bd');
    }
    const wt = rtl ? W * .72 : W * .1;
    line(ctx, wt - 12, hy, wt - 6, hy - 70, '#7f939c', 2); line(ctx, wt + 12, hy, wt + 6, hy - 70, '#7f939c', 2);
    ctx.beginPath(); ctx.ellipse(wt, hy - 80, 20, 14, 0, 0, 7); ctx.fillStyle = '#9fb1b9'; ctx.fill();
    // Ground and the zone's internal road in the distance.
    const ground = ctx.createLinearGradient(0, hy, 0, 900);
    ground.addColorStop(0, '#d6c7a3'); ground.addColorStop(1, '#c4b089');
    box(ctx, 0, hy, W, 900 - hy, ground);
    box(ctx, 0, hy + 14, W, 6, '#9da5a6');
    // Power line across the zone.
    const towers = [W * .04, W * .37, W * .7, W * 1.03];
    towers.forEach(x => { poly(ctx, [[x - 9, hy + 12], [x, hy - 92], [x + 9, hy + 12]], null, '#7b8b92', 1.5); line(ctx, x - 16, hy - 74, x + 16, hy - 74, '#7b8b92', 2); line(ctx, x - 12, hy - 58, x + 12, hy - 58, '#7b8b92', 2); });
    ctx.strokeStyle = 'rgba(70,84,90,.6)'; ctx.lineWidth = 1;
    for (let i = 0; i < towers.length - 1; i++) [-16, 16].forEach(dx => { ctx.beginPath(); ctx.moveTo(towers[i] + dx, hy - 74); ctx.quadraticCurveTo((towers[i] + towers[i + 1]) / 2, hy - 52, towers[i + 1] + dx, hy - 74); ctx.stroke(); });
  }

  function road(ctx, W, p, gy, s, gx) {
    const top = gy + 66 * s, h = 54 * s, lane1 = top + 20 * s, lane2 = top + 44 * s;
    box(ctx, 0, top - 4 * s, W, 4 * s, '#c3c7c4');
    box(ctx, 0, top, W, h, '#4d575c');
    for (let x = (-p * 900) % (60 * s); x < W; x += 60 * s) box(ctx, x, top + h / 2 - 1.5 * s, 30 * s, 3 * s, '#efeadc');
    box(ctx, 0, top + h, W, 4 * s, '#c3c7c4');
    for (let x = 40 * s; x < W; x += 260 * s) { box(ctx, x, top - 70 * s, 3 * s, 66 * s, '#7a868b'); box(ctx, x, top - 72 * s, 16 * s, 4 * s, '#7a868b'); }
    // Passing car (always), concrete mixer (construction), delivery truck (finished factory).
    const car = W + 120 * s - ((p * 2.2) % 1) * (W + 260 * s);
    ctx.save(); ctx.translate(car, lane1); ctx.scale(s, s);
    box(ctx, -30, -18, 60, 12, '#ae2632'); poly(ctx, [[-18, -18], [-10, -30], [14, -30], [22, -18]], '#ae2632'); box(ctx, -8, -27, 20, 8, '#cfe3ec'); wheel(ctx, -16, -5, 6); wheel(ctx, 18, -5, 6);
    ctx.restore();
    if (p > .28 && p < .77) {
      ctx.save(); ctx.translate(mix(-160 * s, W + 160 * s, seg(p, .28, .77)), lane2); ctx.scale(-s, s);
      box(ctx, -60, -16, 110, 8, '#3a3f42'); box(ctx, -52, -40, 26, 26, '#f2b632'); box(ctx, -46, -36, 14, 10, '#cfe3ec');
      ctx.beginPath(); ctx.ellipse(10, -30, 40, 18, .15, 0, 7); ctx.fillStyle = '#e07b39'; ctx.fill();
      wheel(ctx, -38, -6, 8); wheel(ctx, 20, -6, 8); wheel(ctx, 42, -6, 8);
      ctx.restore();
    }
    if (p > .8) {
      ctx.save(); ctx.translate(mix(W + 260 * s, gx + 60 * s, ease(seg(p, .82, .97))), lane2); ctx.scale(s, s);
      box(ctx, -10, -66, 150, 56, '#eef2f3'); box(ctx, -10, -24, 150, 6, '#0b4965'); gear(ctx, 40, -44, 10, '#0b4965');
      box(ctx, -52, -50, 40, 40, '#0b4965'); box(ctx, -46, -44, 18, 14, '#cfe3ec');
      wheel(ctx, -36, -6, 8); wheel(ctx, 96, -6, 8); wheel(ctx, 118, -6, 8);
      ctx.restore();
    }
  }

  // Scene in virtual units: fixed height of 900, width follows the viewport aspect ratio.
  function paint(ctx, W, p, rtl) {
    const narrow = W < 760;
    const s = narrow ? Math.min(.6, W * .94 / 820) : W < 1100 ? .86 : 1.06;
    const gy = narrow ? 680 : 650;
    const gx = narrow ? W / 2 : rtl ? W * .37 : W * .63; // keep the factory clear of the copy column
    wind = rtl && !narrow ? -1 : 1;
    const hy = gy - (narrow ? 210 : 150) * s;
    ctx.clearRect(0, 0, W, 900);
    background(ctx, W, p, hy, rtl);
    ctx.save(); ctx.translate(gx, gy); ctx.scale(s, s);
    neighbours(ctx);
    plot(ctx, p);
    blueprint(ctx, p);
    factory(ctx, p);
    crane(ctx, p);
    alpha(ctx, seg(p, .84, .9), () => {
      for (let x = -470; x <= 470; x += 40) if (x < -30 || x > 70) box(ctx, x - 1.5, 22, 3, 26, '#7d8a8f');
      line(ctx, -470, 26, -30, 26, '#7d8a8f', 1.5); line(ctx, 70, 26, 470, 26, '#7d8a8f', 1.5);
    });
    const grow = ease(seg(p, .84, .95));
    [[-520, 1], [-470, .8], [500, .85], [548, 1]].forEach(([x, k]) => tree(ctx, x, grow * k));
    ctx.restore();
    road(ctx, W, p, gy, s, gx);
    const r = seeded(5);
    for (let i = 0; i < 40; i++) { const x = r() * W, y = gy + 128 * s + r() * 160; line(ctx, x, y, x - 3, y - 7, '#a8975f', 1.5); line(ctx, x, y, x + 3, y - 8, '#a8975f', 1.5); }
  }

  /* ---------- photo-real frame sequence ---------- */
  // Fetched once per page load; resolves to null when no valid sequence has been generated yet.
  const manifest = fetch(FRAMES + 'manifest.json', {cache: 'no-cache'})
    .then(r => r.ok ? r.json() : null)
    .then(m => m && m.status === 'ready' && Number.isInteger(m.frameCount) && m.frameCount > 1 && m.frameCount <= 600 ? m : null)
    .catch(() => null);

  function framePlayer(canvas, ctx, m, onFirstFrame) {
    const mobile = matchMedia('(max-width: 760px)');
    const count = m.frameCount, version = encodeURIComponent(String(m.version || ''));
    const variants = Array.isArray(m.variants) ? m.variants : ['desktop'];
    const variant = () => mobile.matches && variants.includes('mobile') ? 'mobile' : 'desktop';
    const cache = new Map(), pending = new Set(), failures = new Map();
    let current = 0, shown = null, dead = false, generation = 0;
    const frameUrl = i => FRAMES + variant() + '/frame-' + String(i + 1).padStart(4, '0') + '.webp' + (version ? '?v=' + version : '');
    const paintFrame = () => {
      let img = cache.get(current);
      if (!img) { // nearest loaded frame keeps scrubbing smooth while the exact one downloads
        let best = Infinity;
        for (const [i, candidate] of cache) if (Math.abs(i - current) < best) { best = Math.abs(i - current); img = candidate; }
      }
      img = img || shown;
      if (!img || !canvas.width || !canvas.height) return;
      shown = img;
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      const scale = Math.max(canvas.width / img.naturalWidth, canvas.height / img.naturalHeight);
      const w = img.naturalWidth * scale, h = img.naturalHeight * scale;
      ctx.drawImage(img, (canvas.width - w) / 2, (canvas.height - h) / 2, w, h);
      canvas.dataset.ready = 'true';
      onFirstFrame();
    };
    const load = index => {
      if (dead || index < 0 || index >= count || cache.has(index) || pending.has(index) || pending.size >= 3 || (failures.get(index) || 0) >= 3) return;
      pending.add(index);
      const gen = generation, img = new Image();
      img.decoding = 'async';
      img.onload = () => {
        if (dead || gen !== generation) return;
        pending.delete(index); cache.set(index, img);
        while (cache.size > 30) { const far = [...cache.keys()].sort((a, b) => Math.abs(b - current) - Math.abs(a - current))[0]; cache.delete(far); }
        paintFrame(); prefetch();
      };
      img.onerror = () => { if (dead || gen !== generation) return; pending.delete(index); failures.set(index, (failures.get(index) || 0) + 1); setTimeout(() => { if (!dead) prefetch(); }, 400); };
      img.src = frameUrl(index);
    };
    const prefetch = () => { for (const d of [0, 2, -2, 4, -4, 1, -1, 6, -6, 3, -3, 8]) load(current + d); };
    const reset = () => { generation++; cache.clear(); pending.clear(); failures.clear(); shown = null; prefetch(); };
    mobile.addEventListener('change', reset);
    return {
      draw(progress) { current = Math.round(clamp(progress) * (count - 1)); paintFrame(); prefetch(); },
      dispose() { dead = true; generation++; mobile.removeEventListener('change', reset); }
    };
  }

  /* ---------- section markup and lifecycle ---------- */
  window.storyMarkup = lang => {
    const t = copy[lang] || copy.fr;
    return `<section class="construction-story" aria-label="${t.stages[0][0]} → ${t.stages[3][0]}"><div class="construction-sticky"><canvas class="construction-sequence" aria-hidden="true"></canvas><div class="construction-shade"></div><div class="construction-copy"><div class="construction-number"><span data-story-number>01</span> <small>/ 04</small></div><h1 data-story-heading>${t.stages[0][1]}</h1><p class="construction-subtitle" data-story-subtitle>${t.stages[0][2]}</p><div class="construction-actions"><a class="button" href="#terrains">${t.cta}</a><button type="button" class="construction-skip" data-story-skip>${t.skip} ↓</button></div></div><div class="construction-bottom"><div class="construction-stages">${t.stages.map((s, i) => `<button type="button" data-story-stage="${i}" aria-label="${String(i + 1).padStart(2, '0')} / 04 · ${s[0]}" ${i === 0 ? 'class="active" aria-current="step"' : ''}><span>0${i + 1}</span>${s[0]}</button>`).join('')}</div><span class="construction-scroll" aria-hidden="true">${t.scroll} ↓</span></div></div></section>`;
  };
  window.destroyStory = () => { dispose(); dispose = () => {}; };
  window.initStory = lang => {
    window.destroyStory();
    const section = document.querySelector('.construction-story');
    if (!section) return;
    const t = copy[lang] || copy.fr, canvas = section.querySelector('canvas'), ctx = canvas.getContext('2d');
    const motion = matchMedia('(prefers-reduced-motion: reduce)');
    const rtl = document.documentElement.dir === 'rtl';
    let progress = 0, stage = -1, raf = 0, player = null, alive = true;
    const draw = () => {
      if (!ctx || !canvas.width || !canvas.height) return;
      canvas.dataset.progress = progress.toFixed(3);
      if (player) { player.draw(progress); if (section.classList.contains('has-frames')) return; }
      // Drawn stand-in: shown until a real frame has loaded (or permanently if none were generated).
      const k = canvas.height / 900;
      ctx.setTransform(k, 0, 0, k, 0, 0);
      paint(ctx, canvas.width / k, progress, rtl);
      canvas.dataset.ready = 'true';
    };
    const update = value => {
      progress = clamp(value);
      const next = progress >= bounds[3] ? 3 : progress >= bounds[2] ? 2 : progress >= bounds[1] ? 1 : 0;
      if (next !== stage) {
        stage = next;
        section.querySelector('[data-story-number]').textContent = String(next + 1).padStart(2, '0');
        section.querySelector('[data-story-heading]').textContent = t.stages[next][1];
        section.querySelector('[data-story-subtitle]').textContent = t.stages[next][2];
        section.querySelectorAll('[data-story-stage]').forEach((b, i) => { b.classList.toggle('active', i === next); if (i === next) b.setAttribute('aria-current', 'step'); else b.removeAttribute('aria-current'); });
      }
      draw();
    };
    const scroll = () => {
      if (motion.matches) return;
      if (raf) cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => { raf = 0; const distance = section.offsetHeight - window.innerHeight; update(distance > 0 ? -section.getBoundingClientRect().top / distance : 0); });
    };
    const resize = () => {
      const rect = canvas.getBoundingClientRect(), dpr = Math.min(devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(rect.width * dpr)); canvas.height = Math.max(1, Math.round(rect.height * dpr));
      draw(); scroll();
    };
    const click = event => {
      if (event.target.closest('[data-story-skip]')) {
        const next = section.nextElementSibling, top = window.scrollY + section.getBoundingClientRect().bottom;
        window.scrollTo({top, behavior: motion.matches ? 'auto' : 'smooth'});
        const target = next && next.querySelector('h2[tabindex]');
        if (target) target.focus({preventScroll: true});
        return;
      }
      const button = event.target.closest('[data-story-stage]');
      if (!button) return;
      const i = Number(button.dataset.storyStage), p = (bounds[i] + bounds[i + 1]) / 2;
      if (motion.matches) update(p);
      else window.scrollTo({top: window.scrollY + section.getBoundingClientRect().top + (section.offsetHeight - window.innerHeight) * p, behavior: 'smooth'});
    };
    section.addEventListener('click', click); window.addEventListener('scroll', scroll, {passive: true}); window.addEventListener('resize', resize); motion.addEventListener('change', scroll);
    resize(); update(0);
    manifest.then(m => {
      if (!m || !alive) return;
      if (Array.isArray(m.bounds) && m.bounds.length === 5 && m.bounds.every((v, i) => typeof v === 'number' && v >= 0 && v <= 1 && (!i || v > m.bounds[i - 1]))) bounds = m.bounds;
      player = framePlayer(canvas, ctx, m, () => section.classList.add('has-frames'));
      stage = -1; update(progress);
    });
    dispose = () => { alive = false; if (player) player.dispose(); cancelAnimationFrame(raf); window.removeEventListener('scroll', scroll); window.removeEventListener('resize', resize); motion.removeEventListener('change', scroll); section.removeEventListener('click', click); };
  };
})();
