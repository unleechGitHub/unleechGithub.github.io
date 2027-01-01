// StandOff: Enchanted: "Try a clash", a duel in miniature on the game page. The duel's own numbers (costs, power,
// advantage, Guard, Charge, mana), without what takes longer to learn: weather, lasting effects, passives, Light, Void
// and the Convergence. The rival chooses before you do and never sees your choice. Without JavaScript the stage is a
// picture and the three steps below it explain the same thing.
(() => {
  const root = document.querySelector('.clash');
  if (!root) return;
  const $ = (selector) => root.querySelector(selector);
  const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  const MAX_HP = 6, START_MP = 3, MAX_MP = 6;

  // ---- the rules (the game's: Fire/Water/Grass 1 mana, 2 power, +2 against the school they beat; Earth 2 mana,
  // 4 power, ignores Guard; Guard takes 2 off a spell; Charge gains 1 mana and takes a spell's full power)
  const MOVES = {
    Fire:   { cost: 1, power: 2, beats: 'Grass', icon: 'fire', does: 'beats Grass' },
    Water:  { cost: 1, power: 2, beats: 'Fire',  icon: 'water', does: 'beats Fire' },
    Grass:  { cost: 1, power: 2, beats: 'Water', icon: 'grass', does: 'beats Water' },
    Earth:  { cost: 2, power: 4, icon: 'earth', does: 'breaks Guard' },
    Guard:  { cost: 0, power: 0, icon: 'guard', does: 'blocks 2' },
    Charge: { cost: 0, power: 0, icon: 'charge', does: 'gains 1 mana' },
  };
  const NAMES = Object.keys(MOVES);
  const clash = (a, b) => {
    const A = MOVES[a], B = MOVES[b];
    const pa = A.power + (A.beats === b ? 2 : 0), pb = B.power + (B.beats === a ? 2 : 0);
    let toB = 0, toA = 0;
    if (pa && pb) { toB = Math.max(0, pa - pb); toA = Math.max(0, pb - pa); }
    else if (pa) toB = b === 'Guard' && a !== 'Earth' ? Math.max(0, pa - 2) : pa;
    else if (pb) toA = a === 'Guard' && b !== 'Earth' ? Math.max(0, pb - 2) : pb;
    return { pa, pb, toA, toB };
  };
  const pay = (who, move, hurt) => {
    who.mp -= MOVES[move].cost; who.hp = Math.max(0, who.hp - hurt);
    if (move === 'Charge' && who.hp > 0) who.mp = Math.min(MAX_MP, who.mp + 1);
  };
  const can = (who) => NAMES.filter((name) => MOVES[name].cost <= who.mp);

  // ---- the rival: weighs every pair of moves, then mixes its own so that no single answer beats it. It knows only
  // what you can see too: both healths and both manas.
  const worth = (me, you, m, y) => {
    const r = clash(m, y), a = { ...me }, b = { ...you };
    pay(a, m, r.toA); pay(b, y, r.toB);
    let v = (me.hp - a.hp) * -1 + (you.hp - b.hp) + .8 * ((a.mp - me.mp) - (b.mp - you.mp));
    if (!b.hp) v += 6;
    if (!a.hp) v -= 6;
    return v;
  };
  const choose = (me, you) => {
    const mine = can(me), yours = can(you);
    if (Math.random() < .7) return mine[Math.floor(Math.random() * mine.length)];
    const table = mine.map((m) => yours.map((y) => worth(me, you, m, y)));
    const row = mine.map(() => 0), col = yours.map(() => 0), played = mine.map(() => 0);
    let i = 0;
    for (let n = 0; n < 600; n++) {
      played[i]++;
      yours.forEach((_, y) => { col[y] += table[i][y]; });
      const j = col.indexOf(Math.min(...col));
      mine.forEach((_, m) => { row[m] += table[m][j]; });
      i = row.indexOf(Math.max(...row));
    }
    let roll = Math.random() * 600;
    return mine[played.findIndex((count) => (roll -= count) < 0)] || mine[0];
  };

  // ---- the page
  const stage = $('.clash-stage'), canvas = $('canvas'), words = $('.clash-words'), read = $('.clash-read');
  const moves = $('.clash-moves'), over = $('.clash-over');
  const sides = { you: $('.clash-you'), rival: $('.clash-rival') };
  const cards = { you: $('.clash-card-you'), rival: $('.clash-card-rival') };
  const buttons = {};
  let you, rival, sealed, busy = false, rounds = 0, counted = false;
  NAMES.forEach((name) => {
    const move = MOVES[name], button = document.createElement('button');
    button.type = 'button'; button.className = 'clash-move'; button.dataset.move = name;
    button.innerHTML = `<img src="assets/grimoire/${move.icon}painted.webp" width="128" height="128" alt=""><span class="clash-move-cost" role="img" aria-label="${move.cost ? `${move.cost} mana` : 'Free'}">${'<i></i>'.repeat(move.cost)}</span><span class="clash-move-name">${name}</span><span class="clash-move-does">${move.does}</span>`;
    button.addEventListener('click', () => play(name));
    moves.appendChild(button); buttons[name] = button;
  });
  for (const side of Object.values(sides)) side.querySelector('.clash-mana').innerHTML = '<i></i>'.repeat(MAX_MP);

  const paint = () => {
    for (const [key, who] of [['you', you], ['rival', rival]]) {
      const side = sides[key];
      side.querySelector('.clash-hp i').style.width = `${who.hp / MAX_HP * 100}%`;
      side.querySelector('.clash-hp b').textContent = `${who.hp} / ${MAX_HP}`;
      const mana = side.querySelector('.clash-mana');
      mana.setAttribute('aria-label', `${who.mp} mana`);
      [...mana.children].forEach((orb, i) => orb.classList.toggle('full', i < who.mp));
    }
    NAMES.forEach((name) => { buttons[name].disabled = busy || MOVES[name].cost > you.mp; });
  };
  const hint = () => {
    const m = rival.mp;
    if (m === 0) return 'The Lich has <b>no mana</b>: only Guard or Charge is possible.';
    if (m === 1) return 'The Lich has <b>1 mana</b>: no Earth this turn.';
    return `The Lich has <b>${m} mana</b>: every move is possible.`;
  };
  const ready = () => {
    sealed = choose(rival, you); busy = false;
    for (const card of Object.values(cards)) card.className = card.className.replace(/ ?(show|lost)/g, '');
    read.innerHTML = hint(); paint();
  };
  const begin = (focus) => {
    you = { hp: MAX_HP, mp: START_MP }; rival = { hp: MAX_HP, mp: START_MP }; rounds = 0;
    over.hidden = true; moves.hidden = false; root.classList.remove('ended');
    words.textContent = 'The Lich has chosen in secret. Your move.';
    ready();
    if (focus) buttons.Fire.focus({ preventScroll: true });
  };

  const say = (a, b, r) => {
    const A = MOVES[a].power, B = MOVES[b].power;
    const end = r.toB ? ` The Lich loses ${r.toB}.` : r.toA ? ` You lose ${r.toA}.` : '';
    if (A && B) {
      if (r.pa === r.pb) return a === b ? `${a} against ${b}: equal power, so both spells vanish.` : `${r.pa} power each: the spells cancel.`;
      const [w, l, pw, pl] = r.toB ? [a, b, r.pa, r.pb] : [b, a, r.pb, r.pa];
      return MOVES[w].beats === l ? `${w} beats ${l}: ${pw} power against ${pl}.${end}` : `${w} is stronger: ${pw} power against ${pl}.${end}`;
    }
    if (A || B) {
      const spell = A ? a : b, other = A ? b : a, yours = !!A;
      if (other === 'Guard') return spell === 'Earth' ? `Earth goes straight through a Guard.${end}` : `${yours ? 'The Lich guarded' : 'Your Guard holds'}: ${spell} is absorbed.`;
      return `${yours ? 'Caught charging' : 'You were caught charging'}: ${spell} lands in full.${end}`;
    }
    if (a === 'Charge' && b === 'Charge') return 'You both gather mana.';
    if (a === 'Charge') return 'The Lich guarded against nothing. You gain a mana.';
    if (b === 'Charge') return 'You guarded against nothing. The Lich gains a mana.';
    return 'Two Guards, and nothing to stop.';
  };
  const reveal = (key, move, power) => {
    cards[key].querySelector('img').src = `assets/grimoire/${MOVES[move].icon}painted.webp`;
    cards[key].querySelector('b').textContent = move;
    cards[key].querySelector('span').textContent = power ? `${power} power` : move === 'Guard' ? 'blocks 2' : '+1 mana';
    cards[key].classList.add('show');
  };

  async function play(move) {
    if (busy || over.hidden === false || MOVES[move].cost > you.mp) return;
    if (!counted) { counted = true; if (typeof track === 'function') track('try-a-clash'); }
    busy = true; rounds++;
    const theirs = sealed, r = clash(move, theirs);
    buttons[move].classList.add('picked');
    NAMES.forEach((name) => { buttons[name].disabled = true; });
    words.textContent = ''; read.textContent = `${move} against ${theirs}`;
    reveal('you', move, r.pa); reveal('rival', theirs, r.pb);
    const settle = () => {
      pay(you, move, r.toA); pay(rival, theirs, r.toB); paint();
      if (r.toA) cards.you.classList.add('lost');
      if (r.toB) cards.rival.classList.add('lost');
      words.textContent = say(move, theirs, r);
    };
    await show(move, theirs, r, settle);
    buttons[move].classList.remove('picked');
    if (you.hp && rival.hp) { ready(); return; }
    finish();
  }
  const finish = () => {
    const won = you.hp > 0, drawn = !you.hp && !rival.hp;
    root.classList.add('ended');
    over.querySelector('h3').textContent = won ? 'You read your rival.' : drawn ? 'A draw.' : 'The Lich read you.';
    over.querySelector('p').textContent = won ? `Won in ${rounds} ${rounds === 1 ? 'clash' : 'clashes'}. The full duel adds Light, Void, the Convergence, weather and effects that last.`
      : drawn ? 'Neither of you gave way. Once more?' : 'Watch the mana: it tells you what cannot come. Once more?';
    read.textContent = ''; moves.hidden = true; over.hidden = false; paint();
    over.querySelector('button').focus({ preventScroll: true });
    if (typeof track === 'function') track('try-a-clash-over', won ? 'won' : drawn ? 'draw' : 'lost');
  };
  over.querySelector('button').addEventListener('click', () => begin(true));

  // ---- the magic: a canvas over the arena, drawn only while a clash plays
  const pen = canvas.getContext('2d');
  // The view is from behind the Wizard's shoulder, so a spell shrinks as it flies away. Each duellist's hand and chest
  // on the picture (parts of its width and height), the ground below them, and the size a spell has beside them.
  const SPOT = { you: { hand: [.31, .42], body: [.15, .50], ground: .95, size: 1.9 }, rival: { hand: [.595, .60], body: [.637, .655], ground: .745, size: .8 } };
  const TINT = {
    Fire:  { core: [255, 236, 170], glow: [255, 112, 32], spark: [255, 170, 60] },
    Water: { core: [225, 248, 255], glow: [40, 140, 255], spark: [120, 210, 255] },
    Grass: { core: [236, 255, 190], glow: [70, 205, 70], spark: [150, 240, 110] },
    Earth: { core: [214, 170, 112], glow: [190, 120, 50], spark: [205, 160, 100] },
    Guard: { core: [215, 245, 255], glow: [90, 190, 255], spark: [170, 225, 255] },
    Charge:{ core: [225, 240, 255], glow: [70, 150, 255], spark: [130, 200, 255] },
  };
  const rgba = (c, a) => `rgba(${c[0]},${c[1]},${c[2]},${a})`;
  let W = 0, H = 0, PW = 0, bits = [], texts = [], rings = [];
  const size = () => {                                         // PW: the picture's width; a narrow stage crops its right side
    const box = stage.getBoundingClientRect(), k = Math.min(2, window.devicePixelRatio || 1);
    W = box.width; H = box.height; PW = Math.max(W, H * 16 / 9); canvas.width = Math.round(W * k); canvas.height = Math.round(H * k);
    pen.setTransform(k, 0, 0, k, 0, 0);
  };
  const glow = (x, y, r, c, a) => {
    if (r <= 0 || a <= 0) return;
    const g = pen.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, rgba(c, a)); g.addColorStop(.35, rgba(c, a * .45)); g.addColorStop(1, rgba(c, 0));
    pen.fillStyle = g; pen.beginPath(); pen.arc(x, y, r, 0, 7); pen.fill();
  };
  const unit = () => H / 400;                                  // sizes follow the stage
  const bit = (x, y, vx, vy, life, r, c, kind = 'spark', g = 0) => bits.push({ x, y, vx, vy, life, age: 0, r, c, kind, g, turn: Math.random() * 7, spin: (Math.random() - .5) * 9 });
  const burst = (x, y, school, count, force, scale) => {
    const c = TINT[school], u = unit() * scale;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * 6.283, v = (.25 + Math.random()) * force * u;
      bit(x, y, Math.cos(a) * v, Math.sin(a) * v - force * .25 * u, .35 + Math.random() * .55, (1.8 + Math.random() * 3) * u, Math.random() < .3 ? c.core : c.spark, school === 'Grass' ? 'leaf' : school === 'Earth' ? 'stone' : 'spark', school === 'Fire' ? -60 * u : 260 * u);
    }
  };
  const many = (rate, dt) => Math.floor(rate * dt + Math.random());   // so many a second, whatever the frame rate
  const ring = (x, y, c, reach, life = .5) => rings.push({ x, y, c, reach: reach * unit(), life, age: 0 });
  const STONE = Array.from({ length: 9 }, (_, i) => [i / 9 * 6.283, .8 + .28 * Math.abs(Math.sin(i * 2.7))]);
  // one spell in flight: head, trail and the light it throws on the ground
  const spell = (school, x, y, dir, scale, t, dt, ground) => {
    const c = TINT[school], u = unit() * scale, n = many(school === 'Fire' ? 300 : 210, dt);
    pen.globalCompositeOperation = 'lighter';
    pen.save(); pen.translate(x, ground * H); pen.scale(1, .2); glow(0, 0, 95 * u, c.glow, .42); pen.restore();
    glow(x, y, 74 * u, c.glow, .55);
    for (let i = 0; i < n; i++) {
      const s = (Math.random() - .5) * 18 * u;
      if (school === 'Fire') bit(x - dir * 8 * u, y + s, -dir * (60 + Math.random() * 110) * u, -30 * u * Math.random(), .28 + Math.random() * .3, (5 + Math.random() * 7) * u, Math.random() < .5 ? c.glow : c.spark, 'flame', -110 * u);
      if (school === 'Water') bit(x - dir * 10 * u, y + s, -dir * (40 + Math.random() * 90) * u, (Math.random() - .6) * 50 * u, .3 + Math.random() * .3, (2 + Math.random() * 3.2) * u, c.spark, 'spark', 320 * u);
      if (school === 'Grass') bit(x - dir * 6 * u, y + Math.sin(t * 22 + i) * 18 * u, -dir * (40 + Math.random() * 70) * u, Math.cos(t * 22 + i) * 40 * u, .4 + Math.random() * .3, (4 + Math.random() * 3) * u, Math.random() < .3 ? c.core : c.spark, 'leaf', 20 * u);
      if (school === 'Earth') bit(x - dir * 14 * u, y + s, -dir * (20 + Math.random() * 60) * u, (Math.random() - .4) * 40 * u, .4 + Math.random() * .3, (3 + Math.random() * 4) * u, Math.random() < .4 ? c.spark : [120, 84, 52], 'stone', 420 * u);
    }
    if (school === 'Earth') {
      pen.globalCompositeOperation = 'source-over';
      pen.save(); pen.translate(x, y); pen.rotate(t * 7 * dir);
      const g = pen.createLinearGradient(-20 * u, -20 * u, 20 * u, 20 * u);
      g.addColorStop(0, '#c99a62'); g.addColorStop(.5, '#7d5634'); g.addColorStop(1, '#3d2817');
      pen.fillStyle = g; pen.beginPath();
      STONE.forEach(([a, k], i) => pen[i ? 'lineTo' : 'moveTo'](Math.cos(a) * 21 * k * u, Math.sin(a) * 21 * k * u));
      pen.closePath(); pen.fill(); pen.strokeStyle = 'rgba(255,196,110,.75)'; pen.lineWidth = 1.6 * u;
      pen.beginPath(); pen.moveTo(-12 * u, -6 * u); pen.lineTo(-2 * u, 2 * u); pen.lineTo(4 * u, -8 * u); pen.moveTo(-2 * u, 2 * u); pen.lineTo(6 * u, 12 * u); pen.stroke();
      pen.restore();
    } else {
      if (school === 'Water') {                                // two strands winding round the head
        for (const k of [0, Math.PI]) { pen.strokeStyle = rgba(c.spark, .8); pen.lineWidth = 3 * u; pen.beginPath();
          for (let i = 0; i <= 12; i++) { const px = x - dir * i * 5.5 * u, py = y + Math.sin(t * 20 + k + i * .55) * (13 - i * .7) * u; pen[i ? 'lineTo' : 'moveTo'](px, py); } pen.stroke(); }
      }
      glow(x, y, 27 * u, c.glow, .95); glow(x, y, 15 * u, c.core, 1); glow(x, y, 8 * u, [255, 255, 255], 1);
    }
    pen.globalCompositeOperation = 'source-over';
  };
  const shield = (key, a) => {
    const [fx, fy] = SPOT[key].body, x = fx * PW, y = fy * H, u = unit() * SPOT[key].size, r = 84 * u, c = TINT.Guard;
    pen.globalCompositeOperation = 'lighter';
    const g = pen.createRadialGradient(x, y, r * .55, x, y, r);
    g.addColorStop(0, rgba(c.glow, .03 * a)); g.addColorStop(.85, rgba(c.glow, .3 * a)); g.addColorStop(1, rgba(c.core, .75 * a));
    pen.fillStyle = g; pen.beginPath();
    for (let i = 0; i < 6; i++) pen[i ? 'lineTo' : 'moveTo'](x + Math.sin(i * 1.0472) * r, y + Math.cos(i * 1.0472) * r);
    pen.closePath(); pen.fill(); pen.strokeStyle = rgba(c.core, .9 * a); pen.lineWidth = 2 * u; pen.stroke();
    pen.globalCompositeOperation = 'source-over';
  };
  const particles = (dt) => {
    bits = bits.filter((p) => (p.age += dt) < p.life);
    for (const p of bits) {
      p.vy += p.g * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.turn += p.spin * dt;
      const k = 1 - p.age / p.life;
      if (p.kind === 'spark' || p.kind === 'flame') {
        pen.globalCompositeOperation = 'lighter'; glow(p.x, p.y, p.r * (p.kind === 'flame' ? 1 + k : 2.1), p.c, p.kind === 'flame' ? .5 * k : .95 * k);
      } else {
        pen.globalCompositeOperation = 'source-over'; pen.save(); pen.translate(p.x, p.y); pen.rotate(p.turn); pen.fillStyle = rgba(p.c, k);
        pen.beginPath();
        if (p.kind === 'leaf') pen.ellipse(0, 0, p.r * 1.5, p.r * .6, 0, 0, 7); else pen.rect(-p.r * .7, -p.r * .55, p.r * 1.4, p.r * 1.1);
        pen.fill(); pen.restore();
      }
    }
    pen.globalCompositeOperation = 'lighter';
    rings = rings.filter((q) => (q.age += dt) < q.life);
    for (const q of rings) { const k = q.age / q.life, e = 1 - (1 - k) ** 3; pen.strokeStyle = rgba(q.c, .8 * (1 - k)); pen.lineWidth = 6 * unit() * (1 - k) + .5; pen.beginPath(); pen.arc(q.x, q.y, q.reach * e, 0, 7); pen.stroke(); }
    pen.globalCompositeOperation = 'source-over';
    texts = texts.filter((q) => (q.age += dt) < 1.25);
    for (const q of texts) {
      const k = q.age / 1.25, pop = q.age < .12 ? .6 + q.age / .12 * .55 : 1.15 - Math.min(.15, (q.age - .12) * 1.2);
      pen.save(); pen.translate(q.x, q.y - 34 * unit() * k); pen.scale(pop, pop); pen.globalAlpha = Math.min(1, (1 - k) * 3);
      pen.font = `700 ${Math.max(26, 46 * unit())}px Cinzel, Georgia, serif`; pen.textAlign = 'center'; pen.lineWidth = 7 * Math.max(.7, unit()); pen.lineJoin = 'round';
      pen.strokeStyle = 'rgba(10,6,16,.92)'; pen.strokeText(q.text, 0, 0); pen.fillStyle = q.c; pen.fillText(q.text, 0, 0); pen.restore();
    }
  };
  const shake = (n) => stage.animate([{ transform: 'none' }, { transform: `translate(${n}px,${-n * .6}px)` }, { transform: `translate(${-n * .8}px,${n * .5}px)` }, { transform: `translate(${n * .4}px,0)` }, { transform: 'none' }], { duration: 260 });
  const wait = (ms) => new Promise((done) => setTimeout(done, ms));

  // A point on the way between the two, w from 0 (beside you) to 1 (beside the rival), in perspective: equal steps in
  // the arena get smaller on the picture, and so does the spell.
  const mix = (a, b, k) => a + (b - a) * k;
  const along = (w, near, far) => {
    const z0 = 1 / SPOT.you.size, z1 = 1 / SPOT.rival.size, z = mix(z0, z1, w), k = w * z1 / z;
    return { x: mix(near[0], far[0], k) * PW, y: mix(near[1], far[1], k) * H - Math.sin(w * Math.PI) * 14 * unit(), size: 1 / z, ground: mix(SPOT.you.ground, SPOT.rival.ground, k) };
  };
  const MID = .52;                                              // where two spells meet

  // Plays a clash and calls settle() at the moment it lands. Under Reduced Motion the cards and the words do it alone.
  async function show(a, b, r, settle) {
    if (calm() || !pen) { await wait(350); settle(); await wait(1500); return; }
    size(); bits = []; rings = []; texts = [];
    const A = MOVES[a].power > 0, B = MOVES[b].power > 0, both = A && B;
    const winner = both ? (r.pa > r.pb ? 'you' : r.pb > r.pa ? 'rival' : null) : null;
    const left = winner ? Math.abs(r.pa - r.pb) / Math.max(r.pa, r.pb) : 0;
    const CAST = .62, meetAt = CAST + (both ? .4 : .62), landAt = winner ? meetAt + .36 : meetAt, endAt = landAt + 1.35;
    const mid = along(MID, SPOT.you.hand, SPOT.rival.hand);
    const place = (key) => ({ x: SPOT[key].body[0] * PW, y: SPOT[key].body[1] * H, size: SPOT[key].size });
    let met = false, landed = false, over = false, last = performance.now(), t = 0, white = 0, whiteAt = mid;
    const land = () => {
      landed = true;
      const hurt = r.toB ? 'rival' : r.toA ? 'you' : null, source = r.toB ? a : b;
      if (hurt) {
        const at = place(hurt), amount = r.toB || r.toA;
        burst(at.x, at.y, source, 50, 260, Math.min(1.4, at.size * 1.15)); ring(at.x, at.y, TINT[source].core, 120 * at.size); white = .6; whiteAt = at; shake(hurt === 'you' ? 7 + amount : 4 + amount);
        texts.push({ x: at.x, y: at.y - (hurt === 'you' ? .12 : .17) * H, text: `-${amount}`, c: '#ff8f7a', age: 0 });
      } else if (A !== B) {                                     // stopped by a Guard
        const key = A ? 'rival' : 'you', at = place(key);
        burst(at.x + (A ? -44 : 74) * at.size * unit(), at.y, A ? a : b, 38, 200, at.size); ring(at.x, at.y, TINT.Guard.core, 120 * at.size);
      }
      settle();
      for (const [key, move, who] of [['you', a, you], ['rival', b, rival]]) if (move === 'Charge' && who.hp > 0) {
        const at = place(key); texts.push({ x: at.x + (r.toA || r.toB ? 60 * unit() : 0), y: at.y - .06 * H, text: '+1', c: '#9fd6ff', age: 0 });
      }
    };
    await new Promise((done) => {
      const end = () => { if (!over) { over = true; if (!landed) land(); pen.clearRect(0, 0, W, H); done(); } };
      const draw = (now) => {
        if (over) return;
        const dt = Math.min(.05, (now - last) / 1000); last = now; t += dt;
        pen.clearRect(0, 0, W, H);
        // the rival first, so that a spell beside you is drawn over it
        for (const [key, move] of [['rival', b], ['you', a]]) {
          const mine = key === 'you', dir = mine ? 1 : -1, spot = SPOT[key], at = place(key), u = unit() * spot.size;
          if (move === 'Guard') {
            const d = t - landAt, broken = A !== B && (A ? a : b) === 'Earth';
            shield(key, Math.min(1, t / .25) * (d > 0 ? Math.max(0, 1 - d * (broken ? 7 : 1.6)) : 1)); continue;
          }
          if (move === 'Charge') {
            if (t < landAt + .25) {
              for (let i = many(110, dt); i > 0; i--) { const g = Math.random() * 6.283, d = (55 + Math.random() * 45) * u;
              bit(at.x + Math.cos(g) * d, at.y + Math.sin(g) * d, -Math.cos(g) * d * 2, -Math.sin(g) * d * 2, .45, (1.8 + Math.random() * 2.2) * u, TINT.Charge.spark); }
              pen.globalCompositeOperation = 'lighter'; glow(at.x, at.y, 62 * u, TINT.Charge.glow, .34 * Math.min(1, t / .4));
            }
            continue;
          }
          const hand = { x: spot.hand[0] * PW, y: spot.hand[1] * H };
          if (t < CAST) {                                       // the spell grows in the hand
            const k = t / CAST, d = 46 * u;
            for (let i = many(120, dt); i > 0; i--) { const g = Math.random() * 6.283; bit(hand.x + Math.cos(g) * d, hand.y + Math.sin(g) * d, -Math.cos(g) * d * 2.6, -Math.sin(g) * d * 2.6, .32, 2 * u, TINT[move].spark); }
            pen.globalCompositeOperation = 'lighter'; glow(hand.x, hand.y, (14 + 34 * k) * u, TINT[move].glow, .85 * k); glow(hand.x, hand.y, 14 * k * u, TINT[move].core, k);
            continue;
          }
          if (landed || (both && t >= meetAt && winner !== key)) continue;
          const power = .82 + .1 * (mine ? r.pa : r.pb), first = (t - CAST) / (meetAt - CAST);
          let w, near = SPOT.you.hand, far = SPOT.rival.hand, scale = power;
          if (both && t < meetAt) w = mine ? MID * first : 1 - (1 - MID) * first;
          else {
            const k = Math.min(1, both ? (t - meetAt) / (landAt - meetAt) : first), stop = (mine ? b : a) === 'Guard' && move !== 'Earth' ? (mine ? .2 : .16) : 0;
            w = both ? (mine ? MID + (1 - MID) * k : MID * (1 - k)) : mine ? (1 - stop) * k : 1 - (1 - stop) * k;
            if (mine) far = [mix(far[0], SPOT.rival.body[0], k), mix(far[1], SPOT.rival.body[1], k)];
            else near = [mix(near[0], SPOT.you.body[0], k), mix(near[1], SPOT.you.body[1], k)];
            if (both) scale *= .55 + .45 * left;                // the winner flies on with what it has left
          }
          const p = along(w, near, far); spell(move, p.x, p.y, dir, scale * p.size, t, dt, p.ground);
        }
        if (both && !met && t >= meetAt) {
          met = true; burst(mid.x, mid.y, a, 34, 250, mid.size); burst(mid.x, mid.y, b, 34, 250, mid.size);
          ring(mid.x, mid.y, [255, 250, 235], 120); ring(mid.x, mid.y, TINT[winner === 'rival' ? b : a].spark, 190, .65); white = .8; whiteAt = mid; shake(5);
        }
        if (white > .01) { white *= Math.exp(-dt * 10); pen.globalCompositeOperation = 'lighter'; glow(whiteAt.x, whiteAt.y, 200 * unit() * Math.min(1.3, whiteAt.size), [255, 246, 225], white); pen.globalCompositeOperation = 'source-over'; }
        particles(dt);
        if (!landed && t >= landAt) land();
        if (t < endAt) requestAnimationFrame(draw); else end();
      };
      requestAnimationFrame(draw);
      setTimeout(end, 6000);                                    // a tab hidden mid-clash still finishes
    });
  }

  // The arena breathes: a short silent loop of the same view replaces the picture once the stage is near, on a
  // connection that isn't saving data and never under Reduced Motion.
  const film = $('video');
  if (film && !calm() && !(navigator.connection && navigator.connection.saveData) && 'IntersectionObserver' in window) {
    new IntersectionObserver((entries) => entries.forEach((entry) => {
      if (entry.isIntersecting) { if (!film.src) film.src = film.dataset.src; film.play().then(() => film.classList.add('on')).catch(() => {}); }
      else if (film.src) film.pause();
    }), { rootMargin: '200px' }).observe(stage);
  }

  root.classList.add('live');
  begin(false);
  // For the page's own test: the rules, without the page.
  if (/^(localhost|127\.)/.test(location.hostname)) window.clashTest = { clash, choose, MOVES, play, state: () => ({ you, rival, sealed, busy }), force: (move) => { sealed = move; }, set: (a, b) => { Object.assign(you, a); Object.assign(rival, b); paint(); } };
})();
