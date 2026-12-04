(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const N = 8;
  const COLORS = [
    { name: 'mavi', light: '#bdf7ff', base: '#23bafa', dark: '#154cb4', text: 'MUSTAFA MARAŞLI' },
    { name: 'sari', light: '#fffad0', base: '#ffd33e', dark: '#b06808', text: 'BARIŞ' },
    { name: 'kirmizi', light: '#ffd2da', base: '#ff5376', dark: '#a81749', text: 'JACKPOT' },
    { name: 'yesil', light: '#dcffc5', base: '#56e775', dark: '#128145', text: 'YİĞİT ŞAHİN' }
  ];
  const MOVES = { kolay: 30, normal: 25, zor: 20 };
  const DENSITY = { az: .35, orta: 1, cok: 2 };
  const defaults = { musik: .25, efekt: .55, sarsinti: true, kocaman: true, parcacik: 'orta', zorluk: 'normal' };
  const read = key => { try { return localStorage.getItem(key); } catch { return null; } };
  const save = (key, value) => { try { localStorage.setItem(key, value); } catch { /* Storage may be disabled. */ } };
  const settings = { ...defaults };
  try { Object.assign(settings, JSON.parse(read('seker-ayar'))); } catch { /* Preserve defaults. */ }
  for (const key of ['musik', 'efekt']) {
    settings[key] = Number.isFinite(settings[key]) ? Math.min(1, Math.max(0, settings[key])) : defaults[key];
  }
  for (const key of ['sarsinti', 'kocaman']) {
    if (typeof settings[key] !== 'boolean') settings[key] = defaults[key];
  }
  if (!Object.hasOwn(MOVES, settings.zorluk)) settings.zorluk = defaults.zorluk;
  if (!Object.hasOwn(DENSITY, settings.parcacik)) settings.parcacik = defaults.parcacik;
  let record = Math.max(0, Number(read('seker-rekor')) || 0);

  const Snd = (() => {
    let audio, music, effects, noiseBuffer, next = 0, step = 0;
    const chords = [[57, 60, 64, 69], [53, 57, 60, 65], [48, 52, 55, 60], [55, 59, 62, 67]];
    const hz = note => 440 * 2 ** ((note - 69) / 12);
    function voice(source, time, duration, volume, bus) {
      const gain = audio.createGain();
      gain.gain.setValueAtTime(volume, time);
      gain.gain.exponentialRampToValueAtTime(.0001, time + duration);
      source.connect(gain).connect(bus);
      source.start(time);
      source.stop(time + duration);
    }
    function tone(time, duration, type, pitch, volume, bus, end = pitch) {
      const source = audio.createOscillator();
      source.type = type;
      source.frequency.setValueAtTime(pitch, time);
      source.frequency.exponentialRampToValueAtTime(end, time + duration);
      voice(source, time, duration, volume, bus);
    }
    function noise(time, duration, volume, bus, highpass = 0) {
      const source = audio.createBufferSource();
      source.buffer = noiseBuffer;
      if (highpass) {
        const filter = audio.createBiquadFilter();
        filter.type = 'highpass';
        filter.frequency.value = highpass;
        filter.connect(bus);
        bus = filter;
      }
      voice(source, time, duration, volume, bus);
    }
    function schedule() {
      if (audio.state !== 'running' || document.hidden || !settings.musik) return;
      if (next < audio.currentTime) next = audio.currentTime + .025;
      while (next < audio.currentTime + .15) {
        const chord = chords[Math.floor(step / 8) % chords.length];
        tone(next, .26, 'triangle', hz(chord[[0, 2, 1, 3][step % 4]] + 12), .065, music);
        if (step % 4 === 0) {
          tone(next, .42, 'sine', hz(chord[0] - 12), .16, music);
          tone(next, .16, 'sine', 105, .13, music, 42);
        }
        if (step % 2) noise(next, .045, .045, music, 6500);
        if (step % 16 === 14) tone(next + .09, .18, 'triangle', hz(chord[2] + 24), .035, music);
        next += 60 / 96 / 2;
        step += 1;
      }
    }
    function levels() {
      if (!audio) return;
      music.gain.setValueAtTime(document.hidden ? 0 : settings.musik, audio.currentTime);
      effects.gain.setValueAtTime(document.hidden ? 0 : settings.efekt, audio.currentTime);
    }
    function init() {
      const Context = window.AudioContext || window.webkitAudioContext;
      if (!Context) return;
      if (!audio) {
        audio = new Context();
        music = audio.createGain();
        effects = audio.createGain();
        music.connect(audio.destination);
        effects.connect(audio.destination);
        noiseBuffer = audio.createBuffer(1, audio.sampleRate, audio.sampleRate);
        const samples = noiseBuffer.getChannelData(0);
        for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
        levels();
        setInterval(schedule, 50);
      }
      if (audio.state !== 'running') audio.resume().catch(() => {});
    }
    function play(name, combo = 1) {
      if (!audio || !settings.efekt || document.hidden) return;
      const t = audio.currentTime;
      const note = (pitch, duration, type, volume, end, delay = 0) =>
        tone(t + delay, duration, type, pitch, volume, effects, end);
      switch (name) {
        case 'swap': note(460, .10, 'triangle', .17, 700); break;
        case 'bad': note(150, .14, 'square', .065, 85); break;
        case 'pop':
          note(340 + combo * 95, .19, 'triangle', .25, 490 + combo * 95);
          noise(t, .11, .13, effects, 1300);
          break;
        case 'boom':
          noise(t, .32, .24, effects);
          note(155, .34, 'sine', .33, 42);
          break;
        case 'coin':
          note(1250, .13, 'sine', .12);
          note(1860, .17, 'sine', .11, 1860, .075);
          break;
        case 'balloon': noise(t, .075, .14, effects, 1100); break;
        case 'win':
          [60, 64, 67, 72, 76].forEach((n, i) => note(hz(n), .32, 'triangle', .22, hz(n), i * .095));
          break;
        case 'lose': note(290, .50, 'sawtooth', .12, 72); break;
        case 'click': note(510, .055, 'square', .055, 400); break;
      }
    }
    return { init, levels, play };
  })();

  const board = $('board');
  const wrap = board.parentElement;
  const ctx = board.getContext('2d');
  const fx = $('fx');
  const paint = fx.getContext('2d');
  const banner = $('banner');
  const stage = $('stage');
  const modal = $('modal');
  let grid = [], screen = 'menu', state = 'idle', playing = false, paused = false;
  let level = 1, score = 0, shownScore = 0, levelStart = 0, target = 800, moves = 0;
  let selected, dragStart, hint, idleTime = 0, shake = 0, clock = 0;
  let size = 0, cell = 0, viewW = 0, viewH = 0;
  let pendingFn = null;
  const tweens = [], particles = [], queue = [];
  let bannerTime = 0, result = null;
  const random = (min, max) => min + Math.random() * (max - min);
  const randomColor = () => Math.floor(Math.random() * COLORS.length);
  const keyOf = (r, c) => r * N + c;
  const easeOut = t => 1 - (1 - t) ** 3;
  const easeSwap = t => (1 - Math.cos(t * Math.PI)) / 2;

  function tween(obj, props, duration, easing = easeOut) {
    const keys = Object.keys(props);
    tweens.push({ obj, props, keys, from: keys.map(key => obj[key]), duration, easing, elapsed: 0 });
  }

  function updateTweens(dt) {
    for (let i = tweens.length - 1; i >= 0; i--) {
      const t = tweens[i];
      t.elapsed += dt;
      const progress = Math.min(1, t.elapsed / t.duration);
      const ratio = t.easing(progress);
      t.keys.forEach((key, j) => { t.obj[key] = t.from[j] + (t.props[key] - t.from[j]) * ratio; });
      if (progress === 1) tweens.splice(i, 1);
    }
    if (!tweens.length && pendingFn) {
      const next = pendingFn;
      pendingFn = null;
      next();
    }
  }

  function candy(color, r, c, y = r) {
    return { color, r, c, x: c, y, s: 1, a: 1, dying: false, ph: random(0, Math.PI * 2) };
  }

  function makeBoard() {
    do {
      grid = Array.from({ length: N }, () => []);
      for (let r = 0; r < N; r++) {
        for (let c = 0; c < N; c++) {
          const possible = COLORS.map((_, i) => i).filter(i =>
            !(c >= 2 && grid[r][c - 2].color === i && grid[r][c - 1].color === i)
            && !(r >= 2 && grid[r - 2][c].color === i && grid[r - 1][c].color === i));
          grid[r][c] = candy(possible[Math.floor(random(0, possible.length))], r, c);
        }
      }
    } while (!hasMoves());
  }

  function findMatches() {
    const marked = Array.from({ length: N }, () => Array(N).fill(false));
    const runs = [];
    for (const vertical of [false, true]) {
      for (let line = 0; line < N; line++) {
        const at = i => vertical ? grid[i][line] : grid[line][i];
        for (let start = 0; start < N;) {
          const color = at(start).color;
          let end = start + 1;
          while (end < N && at(end).color === color) end++;
          if (end - start >= 3) {
            runs.push({ color, length: end - start });
            for (let i = start; i < end; i++) {
              if (vertical) marked[i][line] = true;
              else marked[line][i] = true;
            }
          }
          start = end;
        }
      }
    }
    return { marked, runs };
  }

  function exchange(a, b) {
    [grid[a.r][a.c], grid[b.r][b.c]] = [grid[b.r][b.c], grid[a.r][a.c]];
  }

  function findHint() {
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        const a = { r, c };
        for (const b of [{ r, c: c + 1 }, { r: r + 1, c }]) {
          if (b.r >= N || b.c >= N || grid[r][c].color === grid[b.r][b.c].color) continue;
          exchange(a, b);
          const valid = findMatches().runs.length > 0;
          exchange(a, b);
          if (valid) return [a, b];
        }
      }
    }
    return null;
  }

  const hasMoves = () => !!findHint();
  const canPlay = () => state === 'idle' && !paused && playing && screen === 'game';
  function resetIdle() { idleTime = 0; hint = null; }

  function animateSwap(a, b) {
    exchange(a, b);
    for (const { r, c } of [a, b]) {
      const item = grid[r][c];
      Object.assign(item, { r, c });
      tween(item, { x: c, y: r }, .18, easeSwap);
    }
  }

  function swap(a, b) {
    if (!canPlay()) return;
    state = 'busy';
    selected = null;
    resetIdle();
    animateSwap(a, b);
    Snd.play('swap');
    pendingFn = () => {
      const matches = findMatches();
      if (!matches.runs.length) {
        Snd.play('bad');
        animateSwap(a, b);
        pendingFn = () => { state = 'idle'; resetIdle(); };
        return;
      }
      moves--;
      resolve(1, matches);
    };
  }

  function collapse(combo) {
    for (let c = 0; c < N; c++) {
      let w = N - 1;
      for (let r = N - 1; r >= 0; r--) {
        const item = grid[r][c];
        if (item.dying) continue;
        grid[w][c] = item;
        item.r = w;
        if (w !== r) tween(item, { y: w }, .18 + .055 * (w - r), t => t * t);
        w--;
      }
      const count = w + 1;
      for (let r = w; r >= 0; r--) {
        const item = candy(randomColor(), r, c, r - count);
        grid[r][c] = item;
        tween(item, { y: r }, .24 + .055 * count + .025 * (w - r), t => t * t);
      }
    }
    pendingFn = () => resolve(combo + 1, findMatches());
  }

  function resolve(combo, { marked, runs }) {
    if (!runs.length) {
      finishTurn();
      return;
    }
    const longRuns = runs.filter(run => run.length >= 4).length;
    const colors = new Set();
    let count = 0;
    const rect = board.getBoundingClientRect();
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        if (!marked[r][c]) continue;
        const item = grid[r][c];
        colors.add(item.color);
        count++;
        item.dying = true;
        burst(rect.left + (c + .5) * cell, rect.top + (r + .5) * cell, COLORS[item.color].base, 7, 95);
        tween(item, { s: 1.24, a: 0 }, .23);
      }
    }
    const points = (count * 10 + longRuns * 100) * combo;
    addScore(points);
    enqueue([...colors].slice(0, 2));
    floating('+' + points, rect.left + rect.width * .5, rect.top + rect.height * .45);
    if (combo >= 2) floating('KOMBO x' + combo, rect.left + rect.width * .5, rect.top + rect.height * .60);
    const big = combo >= 2 || longRuns > 0;
    shake = Math.max(shake, big ? 15 : 6);
    Snd.play('pop', combo);
    if (big) {
      Snd.play('boom');
      celebrate([...colors]);
    }
    pendingFn = () => collapse(combo);
  }

  function addScore(points) {
    score += points;
    if (score > record) {
      record = score;
      save('seker-rekor', record);
    }
  }

  function finishTurn() {
    if (score - levelStart >= target) {
      const bonus = moves * 40;
      addScore(bonus);
      result = { win: true, bonus };
      return;
    }
    if (moves === 0) {
      result = { win: false };
      return;
    }
    if (!hasMoves()) {
      shuffle();
      return;
    }
    state = 'idle';
    resetIdle();
  }

  function shuffle() {
    const pieces = grid.flat();
    for (let attempt = 0; attempt < 160; attempt++) {
      for (let i = pieces.length - 1; i > 0; i--) {
        const j = Math.floor(random(0, i + 1));
        [pieces[i], pieces[j]] = [pieces[j], pieces[i]];
      }
      grid = Array.from({ length: N }, (_, r) => pieces.slice(r * N, (r + 1) * N));
      if (!findMatches().runs.length && hasMoves()) break;
      if (attempt === 159) makeBoard();
    }
    const rect = board.getBoundingClientRect();
    floating('TAHTA KARIŞTI', rect.left + rect.width / 2, rect.top + rect.height / 2);
    grid.forEach((row, r) => row.forEach((item, c) => {
      Object.assign(item, { r, c, a: .35, s: .75 });
      tween(item, { x: c, y: r, a: 1, s: 1 }, .42, easeSwap);
    }));
    pendingFn = () => { state = 'idle'; resetIdle(); };
  }

  function enqueue(colors) {
    for (const color of colors) {
      if (queue.length + Number(bannerTime > 0) >= 3) break;
      queue.push(color);
    }
    if (!bannerTime) showBanner();
  }

  function showBanner() {
    banner.classList.remove('show');
    if (!queue.length) return;
    const color = COLORS[queue.shift()];
    banner.style.setProperty('--c', color.light);
    banner.classList.toggle('big', settings.kocaman);
    $('banner-txt').replaceChildren(...color.text.split(' ').map(word => {
      const span = document.createElement('span');
      span.textContent = word;
      return span;
    }));
    void banner.offsetWidth;
    banner.classList.add('show');
    bannerTime = 1.1;
  }

  function burst(x, y, color, count, speed) {
    for (let i = 0; i < Math.round(count * DENSITY[settings.parcacik]); i++) {
      const angle = random(0, Math.PI * 2);
      const magnitude = random(speed * .35, speed);
      particles.push({
        kind: 'confetti', x, y, color, vx: Math.cos(angle) * magnitude, vy: Math.sin(angle) * magnitude,
        g: 240, spin: random(-10, 10), angle, size: random(2, 7), age: 0, life: random(.45, .95)
      });
    }
  }

  function floating(text, x, y) {
    particles.push({ kind: 'text', text, x, y, vx: 0, vy: -43, g: 0, age: 0, life: 1.1 });
  }

  function celebrate(colors) {
    for (let i = 0; i < 3; i++) {
      particles.push({
        kind: 'balloon', x: viewW * (.23 + i * .27), y: viewH + 32, vx: random(-25, 25),
        vy: -Math.max(145, viewH * .45), g: 0, size: random(16, 23), age: 0, life: random(1.05, 1.6),
        color: COLORS[colors[i % colors.length]].base
      });
    }
    for (let i = 0; i < Math.max(1, Math.round(7 * DENSITY[settings.parcacik])); i++) {
      particles.push({
        kind: 'coin', x: random(.1, .9) * viewW, y: random(-115, -12), vx: random(-55, 55), vy: random(20, 85),
        g: 430, size: random(7, 13), age: 0, life: 2.5
      });
    }
    Snd.play('coin');
  }

  function updateEffects(dt) {
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.age += dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.vy += p.g * dt;
      if (p.age >= p.life) {
        particles.splice(i, 1);
        if (p.kind === 'balloon') {
          burst(p.x, p.y, p.color, 22, 185);
          Snd.play('balloon');
        }
      }
    }
    shake *= Math.exp(-11 * dt);
    stage.style.transform = settings.sarsinti && shake > .2
      ? 'translate(' + random(-shake, shake) + 'px, ' + random(-shake, shake) + 'px)' : '';
    if (bannerTime > 0) {
      bannerTime = Math.max(0, bannerTime - dt);
      if (!bannerTime) showBanner();
    }
  }

  function drawEffects() {
    paint.clearRect(0, 0, viewW, viewH);
    for (const p of particles) {
      paint.save();
      paint.translate(p.x, p.y);
      paint.globalAlpha = Math.min(1, (p.life - p.age) * 3);
      if (p.kind === 'text') {
        paint.font = '900 ' + Math.min(32, viewW * .075) + 'px system-ui';
        paint.textAlign = 'center';
        paint.strokeStyle = '#30123e';
        paint.lineWidth = 5;
        paint.strokeText(p.text, 0, 0);
        paint.fillStyle = '#ffe4a0';
        paint.fillText(p.text, 0, 0);
      } else if (p.kind === 'confetti') {
        paint.rotate(p.angle + p.spin * p.age);
        paint.fillStyle = p.color;
        paint.fillRect(-p.size / 2, -p.size / 3, p.size, p.size * .66);
      } else if (p.kind === 'balloon') {
        paint.rotate(Math.sin(p.age * 6) * .19);
        paint.strokeStyle = '#ffe0a2';
        paint.beginPath();
        paint.moveTo(0, p.size);
        paint.quadraticCurveTo(-9, p.size * 1.7, 3, p.size * 2.2);
        paint.stroke();
        const gloss = paint.createRadialGradient(-p.size * .3, -p.size * .48, 0, 0, 0, p.size * 1.3);
        gloss.addColorStop(0, '#fff');
        gloss.addColorStop(.4, p.color);
        gloss.addColorStop(1, '#3a184d');
        paint.fillStyle = gloss;
        paint.beginPath();
        paint.ellipse(0, 0, p.size * .76, p.size * 1.02, 0, 0, Math.PI * 2);
        paint.fill();
      } else {
        paint.rotate(p.age * 2);
        paint.scale(.24 + .76 * Math.abs(Math.cos(p.age * 10)), 1);
        paint.fillStyle = '#ffcb51';
        paint.strokeStyle = '#fff0a3';
        paint.lineWidth = 2;
        paint.beginPath();
        paint.arc(0, 0, p.size, 0, Math.PI * 2);
        paint.fill();
        paint.stroke();
        paint.beginPath();
        paint.arc(0, 0, p.size * .65, 0, Math.PI * 2);
        paint.stroke();
      }
      paint.restore();
    }
  }

  function scaleCanvas(canvas, context, width, height) {
    const dpr = window.devicePixelRatio || 1;
    canvas.style.width = width + 'px';
    canvas.style.height = height + 'px';
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    context.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function resize() {
    viewW = window.innerWidth;
    viewH = window.innerHeight;
    scaleCanvas(fx, paint, viewW, viewH);
    if (screen !== 'game') return;
    size = Math.min(wrap.clientWidth, wrap.clientHeight);
    cell = size / N;
    scaleCanvas(board, ctx, size, size);
  }

  function drawBoard() {
    if (!cell || !grid.length) return;
    ctx.fillStyle = '#170b29';
    ctx.fillRect(0, 0, size, size);
    for (let r = 0; r < N; r++) {
      for (let c = 0; c < N; c++) {
        ctx.fillStyle = (r + c) % 2 ? '#251139' : '#2c1441';
        ctx.fillRect(c * cell + 1, r * cell + 1, cell - 2, cell - 2);
      }
    }
    for (const row of grid) {
      for (const item of row) {
        const color = COLORS[item.color];
        ctx.save();
        ctx.translate((item.x + .5) * cell, (item.y + .5) * cell);
        const scale = item.s * (1 + Math.sin(clock * 2 + item.ph) * .018);
        ctx.scale(cell * scale, cell * scale);
        ctx.globalAlpha = item.a;
        const jelly = ctx.createLinearGradient(0, -.4, 0, .42);
        jelly.addColorStop(0, color.light);
        jelly.addColorStop(.29, color.base);
        jelly.addColorStop(.67, color.base);
        jelly.addColorStop(1, color.dark);
        ctx.beginPath();
        ctx.ellipse(0, 0, .385, .365, 0, 0, Math.PI * 2);
        ctx.fillStyle = jelly;
        ctx.fill();
        ctx.strokeStyle = color.light;
        ctx.lineWidth = .018;
        ctx.stroke();
        ctx.fillStyle = '#ffffff88';
        ctx.beginPath();
        ctx.ellipse(-.105, -.17, .135, .048, -.35, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      }
    }
    const highlighted = selected ? [selected] : hint || [];
    for (const { r, c } of highlighted) {
      ctx.strokeStyle = selected ? '#fff1aa' : 'rgba(255,230,139,' + (.64 + .35 * Math.sin(clock * 7)) + ')';
      ctx.lineWidth = Math.max(2, cell * .055);
      ctx.beginPath();
      const radius = selected ? .44 : .43 + .045 * Math.sin(clock * 7);
      ctx.arc((c + .5) * cell, (r + .5) * cell, cell * radius, 0, Math.PI * 2);
      ctx.stroke();
    }
  }

  function setScreen(name) {
    screen = name;
    document.querySelectorAll('.screen').forEach(el => el.classList.toggle('active', el.id === 'scr-' + name));
    if (name === 'menu') $('m-rekor').textContent = record;
    resize();
  }

  function hud(dt) {
    const gap = score - shownScore;
    shownScore = Math.min(score, shownScore + Math.max(90, gap * 5) * dt);
    $('h-skor').textContent = Math.floor(shownScore);
    $('h-hamle').textContent = moves;
    $('h-hedef').textContent = target;
    $('h-seviye').textContent = level;
    $('h-bar').style.width = Math.min(100, Math.max(0, shownScore - levelStart) / target * 100) + '%';
  }

  function clearScene() {
    tweens.length = particles.length = queue.length = 0;
    pendingFn = result = selected = dragStart = null;
    bannerTime = shake = 0;
    banner.classList.remove('show');
    stage.style.transform = '';
    resetIdle();
  }

  function closeModal() {
    modal.classList.add('hidden');
    stage.inert = false;
  }

  function showModal(title, body, buttons) {
    $('m-title').textContent = title;
    $('m-body').textContent = body;
    $('m-btns').replaceChildren(...buttons.map(([label, action]) => {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = label;
      button.addEventListener('click', () => { Snd.play('click'); action(); });
      return button;
    }));
    stage.inert = true;
    modal.classList.remove('hidden');
    $('m-btns').firstElementChild.focus();
  }

  function start(nextLevel = false) {
    clearScene();
    closeModal();
    level = nextLevel ? level + 1 : 1;
    score = nextLevel ? score : 0;
    levelStart = shownScore = score;
    target = 800 + 300 * (level - 1);
    moves = MOVES[settings.zorluk];
    state = 'idle';
    playing = true;
    paused = false;
    makeBoard();
    setScreen('game');
    hud(0);
  }

  function goMenu() {
    playing = paused = false;
    clearScene();
    closeModal();
    setScreen('menu');
  }

  function showResult() {
    const { win, bonus } = result;
    result = null;
    playing = false;
    Snd.play(win ? 'win' : 'lose');
    if (win) {
      showModal('SEVİYE TAMAM', 'Kalan hamle bonusu +' + bonus + ' · Skor ' + score,
        [['SONRAKİ SEVİYE', () => start(true)], ['MENÜYE DÖN', goMenu]]);
    } else {
      showModal('OYUN BİTTİ', 'Skor ' + score, [['TEKRAR', () => start()], ['MENÜYE DÖN', goMenu]]);
    }
  }

  function resume() {
    closeModal();
    paused = false;
    setScreen('game');
    resetIdle();
  }

  function pause() {
    if (!playing || paused || screen !== 'game') return;
    paused = true;
    dragStart = null;
    stage.style.transform = '';
    showModal('DURAKLATILDI', '', [['DEVAM', resume], ['AYARLAR', () => {
      closeModal();
      setScreen('ayar');
    }], ['MENÜYE DÖN', goMenu]]);
  }

  const controls = {
    musik: 's-musik', efekt: 's-efekt', sarsinti: 's-sarsinti',
    kocaman: 's-kocaman', parcacik: 's-parcacik', zorluk: 's-zorluk'
  };
  for (const [key, id] of Object.entries(controls)) {
    const input = $(id);
    const checkbox = input.type === 'checkbox';
    if (checkbox) input.checked = settings[key];
    else input.value = settings[key];
    input.addEventListener('input', () => {
      settings[key] = checkbox ? input.checked : input.type === 'range' ? Number(input.value) : input.value;
      save('seker-ayar', JSON.stringify(settings));
      Snd.levels();
      banner.classList.toggle('big', settings.kocaman);
      if (!settings.sarsinti) stage.style.transform = '';
    });
  }

  for (const [id, action] of Object.entries({
    'b-oyna': () => start(),
    'b-nasil': () => setScreen('nasil'),
    'b-ayar': () => setScreen('ayar'),
    'b-durdur': pause,
    's-geri': () => paused && playing ? resume() : goMenu(),
    'n-geri': goMenu,
    's-sifirla': () => {
      record = 0;
      save('seker-rekor', 0);
      if ($('s-durum')) $('s-durum').textContent = 'Rekor sıfırlandı.';
    }
  })) {
    $(id).addEventListener('click', () => { Snd.play('click'); action(); });
  }

  function inside(r, c) { return r >= 0 && c >= 0 && r < N && c < N; }
  board.addEventListener('pointerdown', event => {
    if (!canPlay() || dragStart || event.button !== 0 || !cell) return;
    const rect = board.getBoundingClientRect();
    const r = Math.floor((event.clientY - rect.top) / cell);
    const c = Math.floor((event.clientX - rect.left) / cell);
    if (!inside(r, c)) return;
    dragStart = { r, c, x: event.clientX, y: event.clientY, id: event.pointerId };
    board.setPointerCapture(event.pointerId);
    resetIdle();
  });
  function swipe(event) {
    if (!dragStart || event.pointerId !== dragStart.id || !canPlay()) return false;
    const dx = event.clientX - dragStart.x;
    const dy = event.clientY - dragStart.y;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < cell * .3) return false;
    const from = dragStart;
    const horizontal = Math.abs(dx) >= Math.abs(dy);
    const to = { r: from.r + (horizontal ? 0 : Math.sign(dy)), c: from.c + (horizontal ? Math.sign(dx) : 0) };
    dragStart = null;
    if (inside(to.r, to.c)) swap(from, to);
    return true;
  }
  board.addEventListener('pointermove', swipe);
  board.addEventListener('pointerup', event => {
    if (swipe(event) || !dragStart || event.pointerId !== dragStart.id) return;
    const { r, c } = dragStart;
    dragStart = null;
    if (!canPlay()) return;
    if (selected && Math.abs(selected.r - r) + Math.abs(selected.c - c) === 1) {
      swap(selected, { r, c });
    } else {
      selected = selected && keyOf(r, c) === keyOf(selected.r, selected.c) ? null : { r, c };
      Snd.play('click');
    }
    resetIdle();
  });
  for (const event of ['pointercancel', 'lostpointercapture']) {
    board.addEventListener(event, e => { if (dragStart?.id === e.pointerId) dragStart = null; });
  }

  document.addEventListener('pointerdown', Snd.init, { capture: true });
  document.addEventListener('keydown', Snd.init, { capture: true });
  document.addEventListener('visibilitychange', () => {
    Snd.levels();
    if (document.hidden) pause();
  });
  window.addEventListener('resize', resize);

  let last = performance.now();
  function frame(now) {
    const dt = Math.min(.05, (now - last) / 1000);
    last = now;
    if (screen === 'game') {
      if (!paused) {
        clock += dt;
        updateTweens(dt);
        updateEffects(dt);
        if (canPlay() && !dragStart && !hint) {
          idleTime += dt;
          if (idleTime >= 7) {
            hint = findHint();
            if (hint) selected = null;
          }
        }
        hud(dt);
        if (result && !bannerTime && !queue.length && shownScore === score) showResult();
      }
      drawBoard();
    }
    if (screen === 'game') drawEffects();
    else paint.clearRect(0, 0, viewW, viewH);
    requestAnimationFrame(frame);
  }

  setScreen('menu');
  requestAnimationFrame(frame);
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('./sw.js').catch(() => {});
})();
