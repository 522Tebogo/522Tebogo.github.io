(() => {
  'use strict';
  const film = document.querySelector('#prologue');
  const by = id => document.getElementById(id);
  const canvas = by('seascape');
  if (!film?.showModal || !window.paperFlight || !canvas?.getContext('2d', { alpha: false })) return;
  const root = document.documentElement,
    reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const enter = by('embark'),
    sound = by('soundscape'),
    still = by('still');
  const stops = [...film.querySelectorAll('[data-stop]')];
  const images = {};
  const draw = window.paperFlight(canvas, images);
  const replay = document.createElement('button');
  replay.className = 'replay-coast';
  replay.type = 'button';
  replay.title = '重播纸上灯塔';
  replay.setAttribute('aria-label', replay.title);
  replay.innerHTML =
    '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 10a9 9 0 1 1 1 7M3 4v6h6"/><path d="M11 9l4 3-4 3Z" fill="currentColor" stroke-width="1"/></svg>';
  const shelves = [8, 9, 7, 10, 6, 11, 5, 12, 4, 13, 3, 14, 2, 15, 1, 16, 0, 17, 18];
  const legs = [
    ['The Paper Lighthouse', '纸上灯塔', '写代码，也写生活。', '放飞纸飞机'],
    ['The Library', '藏书阁', '从塔里抽出一本书。', '继续升空'],
    ['Above the Clouds', '云上书阶', '再往上，是星辰大海。', '长按蓄力升空'],
    ['A Light in Orbit', '见字如面', '欢迎来到 UIBO 的博客。', '点亮灯塔'],
  ];
  const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
  const ease = x => x * x * (3 - 2 * x);
  const state = {
    width: 1,
    height: 1,
    time: 0,
    phase: 0,
    yaw: 0,
    cursorX: 0,
    cursorY: 0,
    thrust: 0,
    book: 8,
    unfold: 1,
    launch: 0,
    leaving: 0,
    plane: null,
  };
  let current = 0,
    paused = false,
    closing = false,
    renderId,
    last = 0,
    flight = null,
    interaction = null,
    landing = null,
    tx = 0,
    ty = 0,
    velocity = 0,
    held = null,
    entry = 0;
  let audio = null,
    articles = [],
    index = 0,
    hits = null,
    wheelLock = 0,
    unfurl = 0,
    watcher,
    turn = 0;
  const animate = () => !paused && !reduced.matches;
  const dirty = () => {
    if (film.open && !renderId && !document.hidden) renderId = requestAnimationFrame(tick);
  };
  function loadArt() {
    for (const name of ['vapor2', 'vapor1', 'vapor3', 'orbit']) {
      if (images[name]) continue;
      const img = new Image();
      img.onload = () => {
        images[name] = img;
        dirty();
      };
      img.src = '/img/flight/' + name + '.webp';
    }
  }
  function chime(stage) {
    if (!audio) return;
    const { ac, out } = audio;
    const start = ac.currentTime;
    for (let i = 0; i < 3; i++) {
      const osc = ac.createOscillator(),
        gain = ac.createGain();
      const a = start + i * 0.13;
      osc.frequency.value = [293.66, 329.63, 392, 440, 587.33, 659.26, 784][i + stage];
      gain.gain.setValueAtTime(0, a);
      gain.gain.linearRampToValueAtTime(0.061 / (i + 1), a + 0.078);
      gain.gain.exponentialRampToValueAtTime(0.0001, a + 2.35);
      osc.connect(gain).connect(out);
      osc.start(a);
      osc.stop(a + 2.4);
    }
  }
  function gather() {
    const clean = el => el?.textContent.replace(/\s+/g, ' ').trim() || '';
    const rows = [...document.querySelectorAll('main .index-info')];
    const selected = articles[index]?.url;
    articles = rows
      .map(row => {
        const a = row.querySelector('.index-header a');
        if (!a || a.origin !== location.origin) return null;
        return {
          title: clean(a),
          url: a.href,
          date: clean(row.querySelector('time')),
          tag: clean(row.querySelector('.category-chain-item,.cms-meta a')),
        };
      })
      .filter(Boolean);
    index = Math.max(
      0,
      articles.findIndex(r => r.url === selected)
    );
    state.book = shelves[index % shelves.length];
    updateSpines();
    if (current === 1) writeChapter();
    dirty();
  }
  function updateSpines() {
    const page = Math.floor(index / shelves.length) * shelves.length;
    state.labels = shelves.map((_, spine) => {
      const a = articles[page + shelves.indexOf(spine)];
      if (!a) return null;
      return a.title.length > 15 ? a.title.slice(0, 14) + '…' : a.title;
    });
  }
  function writeChapter() {
    film.dataset.chapter = current;
    const [label, title, note, action] = legs[current];
    const selected = current === 1 && articles[index];
    by('chapter-english').textContent = label;
    by('flight-title').textContent = selected ? selected.title : title;
    by('chapter-sub').textContent = selected ? [selected.date, selected.tag].filter(Boolean).join('  ·  ') : note;
    by('bookshelf').hidden = !selected;
    if (selected) {
      by('read-volume').href = selected.url;
      by('book-number').textContent =
        String(index + 1).padStart(2, '0') + ' / ' + String(articles.length).padStart(2, '0');
    }
    enter.querySelector('span').textContent = current === 2 && !animate() ? '飞入星空' : action;
    film.querySelector('span.mouse-hint').textContent = ['滚动升空', '点选书脊换书', '滚动升空', '点亮后进入博客'][
      current
    ];
    stops.forEach((btn, j) =>
      j === current ? btn.setAttribute('aria-current', 'step') : btn.removeAttribute('aria-current')
    );
  }
  function swapText() {
    if (current !== 1 && by('bookshelf').contains(document.activeElement)) enter.focus({ preventScroll: true });
    writeChapter();
    if (animate()) {
      const part = film.querySelector('.chapter');
      part.getAnimations().forEach(a => a.cancel());
      part.animate?.(
        [
          { opacity: 0, transform: 'translateY(13px)' },
          { opacity: 1, transform: 'none' },
        ],
        {
          duration: 620,
          delay: flight ? flight.duration * 0.4 : 0,
          fill: 'backwards',
          easing: 'cubic-bezier(.16,.8,.3,1)',
        }
      );
    }
  }
  function selectBook(next) {
    if (!articles.length) return;
    index = ((next % articles.length) + articles.length) % articles.length;
    state.book = shelves[index % shelves.length];
    updateSpines();
    unfurl = performance.now();
    state.unfold = animate() ? 0 : 1;
    swapText();
    chime(1);
    dirty();
  }
  by('previous-book').onclick = () => selectBook(index - 1);
  by('next-book').onclick = () => selectBook(index + 1);
  function remember() {
    try {
      sessionStorage.setItem('uibo.opened', '1');
    } catch {}
  }
  by('read-volume').addEventListener('click', e => {
    if (!e.ctrlKey && !e.metaKey && !e.shiftKey) {
      remember();
      finish();
    }
  });
  function stopHold() {
    held = null;
    state.thrust = 0;
    enter.style.removeProperty('--charge');
  }
  function go(next, fast = false) {
    if (!film.open || closing) return;
    const now = performance.now();
    stopHold();
    next = clamp(next, 0, 3);
    const distance = Math.abs(next - state.phase);
    flight =
      animate() && distance > 0.001
        ? { from: state.phase, to: next, start: now, duration: fast ? 1280 : Math.min(2600, 750 + distance * 860) }
        : null;
    if (!flight) state.phase = next;
    if (current !== next) {
      current = next;
      chime(current);
      swapText();
    }
    dirty();
  }
  const advance = () => (current === 3 ? depart() : go(current + 1));
  stops.forEach((btn, i) => (btn.onclick = () => go(i)));
  enter.onpointerdown = e => {
    if (current !== 2 || !animate() || closing || e.button !== 0) return;
    enter.setPointerCapture(e.pointerId);
    held = performance.now();
    dirty();
  };
  let suppress = 0;
  enter.onpointerup = () => {
    if (held === null) {
      if (suppress === Infinity) suppress = performance.now() + 420;
      return;
    }
    const elapsed = performance.now() - held;
    stopHold();
    suppress = performance.now() + 400;
    if (elapsed < 260) go(3);
  };
  enter.onpointercancel = () => {
    stopHold();
    suppress = 0;
  };
  enter.onclick = e => {
    if (e.detail && performance.now() < suppress) {
      suppress = 0;
      return;
    }
    advance();
  };
  by('skip').onclick = () => depart(true);
  // Select the nearest book using its projected face, even after manually orbiting.
  function target(x, y) {
    if (!hits) return null;
    const { plane, lamp, books } = hits;
    if (plane && Math.hypot(x - plane.x, y - plane.y) < plane.k * 0.59) return 'plane';
    if (lamp && Math.hypot(x - lamp.x, y - lamp.y) < lamp.k * 2.65) return 'lamp';
    if (current === 1) {
      for (let i = books.length - 1; i >= 0; i--) {
        const { points, i: spine } = books[i];
        if (!state.labels?.[spine]) continue;
        let inside = false;
        for (let j = 0; j < 4; j++) {
          const a = points[j],
            b = points[(j + 1) % 4];
          if (a.y > y !== b.y > y && x < ((b.x - a.x) * (y - a.y)) / (b.y - a.y) + a.x) inside = !inside;
        }
        if (inside) return spine;
      }
    }
    return null;
  }
  function point(e) {
    return [e.clientX, e.clientY];
  }
  canvas.onpointerdown = e => {
    if (!e.isPrimary || e.button !== 0 || closing) return;
    const [x, y] = point(e);
    canvas.setPointerCapture(e.pointerId);
    interaction = {
      id: e.pointerId,
      x,
      y,
      lastX: x,
      time: performance.now(),
      first: state.phase,
      from: current,
      object: target(x, y),
    };
    if (interaction.object === 'plane') state.release = null;
    velocity = 0;
  };
  canvas.onpointermove = e => {
    const [x, y] = point(e);
    if (!e.isPrimary || closing) return;
    const drag = interaction;
    if (!drag) {
      const object = target(x, y);
      canvas.style.cursor = object === null ? 'grab' : 'pointer';
      state.hover = object;
      if (animate() && e.pointerType !== 'touch') {
        tx = (x / state.width) * 2 - 1;
        ty = (y / state.height) * 2 - 1;
        dirty();
      }
      return;
    }
    const dx = x - drag.x,
      dy = y - drag.y,
      now = performance.now();
    if (!drag.mode && Math.hypot(dx, dy) > 7) {
      drag.mode = drag.object === 'plane' ? 'plane' : Math.abs(dx) > Math.abs(dy) ? 'orbit' : 'scroll';
      if (drag.mode === 'scroll') {
        flight = null;
        drag.first = state.phase;
      }
    }
    if (drag.mode === 'orbit') {
      const delta = ((x - drag.lastX) / state.width) * Math.PI * 1.62;
      state.yaw += delta;
      velocity = clamp(delta / Math.max(10, now - drag.time), -0.009, 0.009);
      drag.time = now;
      drag.lastX = x;
    } else if (drag.mode === 'scroll') {
      if (animate()) state.phase = clamp(drag.first - (dy / state.height) * 1.54, 0, 3);
    } else if (drag.mode === 'plane') {
      state.plane = { x, y };
    }
    dirty();
  };
  function release(e, cancel = false) {
    const drag = interaction;
    if (!drag || drag.id !== e.pointerId) return;
    const dy = e.clientY - drag.y;
    interaction = null;
    state.plane = null;
    state.thrust = 0;
    if (cancel) {
      go(current);
      return;
    }
    if (drag.mode === 'scroll') {
      if (Math.abs(dy) < 32) go(current);
      else if (drag.from === 3 && dy < 0) depart();
      else go(drag.from - Math.sign(dy));
    } else if (drag.mode === 'plane') {
      if (animate()) state.release = { x: e.clientX, y: e.clientY, start: state.time };
      advance();
    } else if (drag.mode === 'orbit') {
      if (performance.now() - drag.time > 90 || !animate()) velocity = 0;
    } else if (typeof drag.object === 'number') {
      const j = drag.object;
      selectBook(Math.floor(index / shelves.length) * shelves.length + shelves.indexOf(j));
    } else if (drag.object === 'lamp' || drag.object === 'plane') advance();
    else if (current === 0 && e.clientY > state.height * 0.65) {
      state.ripple = { x: e.clientX, y: e.clientY, start: state.time };
    }
    dirty();
  }
  canvas.onpointerup = e => release(e);
  canvas.onpointercancel = e => release(e, true);
  canvas.onpointerleave = () => {
    tx = ty = 0;
    state.hover = null;
  };
  let scroll = 0,
    wheelLast = -1000;
  film.addEventListener(
    'wheel',
    e => {
      if (e.ctrlKey || closing || !e.deltaY) return;
      const now = performance.now();
      if (now - wheelLast > 180) scroll = 0;
      const lastGap = now - wheelLast;
      wheelLast = now;
      if (
        now < wheelLock ||
        (flight && now - flight.start < flight.duration * 0.66) ||
        (lastGap < 100 && Math.abs(e.deltaY) < 6)
      )
        return;
      scroll += e.deltaY * (e.deltaMode ? 32 : 1);
      if (Math.abs(scroll) < 26) return;
      wheelLock = now + 790;
      if (scroll > 0) advance();
      else go(current - 1);
      scroll = 0;
    },
    { passive: true }
  );
  film.addEventListener('keydown', e => {
    if (e.key === 'Tab') film.classList.add('uses-keys');
    if (e.altKey || e.ctrlKey || e.metaKey || closing) return;
    if (!['ArrowDown', 'ArrowUp', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown', 'Home', 'End'].includes(e.key))
      return;
    e.preventDefault();
    if (e.repeat) return;
    if (e.key === 'Home') go(0);
    else if (e.key === 'End') go(3);
    else if (e.key === 'ArrowDown' || e.key === 'PageDown') advance();
    else if (e.key === 'ArrowUp' || e.key === 'PageUp') go(current - 1);
    else if (current === 1) selectBook(index + (e.key === 'ArrowLeft' ? -1 : 1));
    else go(current + (e.key === 'ArrowLeft' ? -1 : 1));
  });
  film.addEventListener('cancel', e => {
    e.preventDefault();
    depart(true);
  });

  // Three filtered noise bands share a single buffer. Audio starts on opt-in.
  function waves() {
    const Audio = window.AudioContext || window.webkitAudioContext;
    const ac = new Audio();
    const out = ac.createGain();
    out.gain.value = 0;
    out.connect(ac.destination);
    const buf = ac.createBuffer(2, ac.sampleRate * 6, ac.sampleRate);
    for (let k = 0; k < 2; k++) {
      const data = buf.getChannelData(k);
      for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    }
    for (const [freq, speed, amp] of [
      [210, 0.085, 0.57],
      [650, 0.112, 0.14],
      [2600, 0.153, 0.034],
    ]) {
      const src = ac.createBufferSource(),
        low = ac.createBiquadFilter(),
        vol = ac.createGain();
      src.buffer = buf;
      src.loop = true;
      low.type = 'bandpass';
      low.frequency.value = freq;
      low.Q.value = 0.66;
      const lfo = ac.createOscillator(),
        level = ac.createGain();
      lfo.frequency.value = speed;
      level.gain.value = amp * 0.57;
      vol.gain.value = amp;
      lfo.connect(level).connect(vol.gain);
      src.connect(low).connect(vol).connect(out);
      src.start(0, Math.random() * 5);
      lfo.start();
    }
    return { ac, out };
  }
  function listen(on) {
    if (on && !audio) audio = waves();
    if (audio) {
      const { ac, out } = audio;
      if (on) ac.resume();
      out.gain.setTargetAtTime(on ? 0.65 : 0, ac.currentTime, on ? 0.42 : 0.1);
      if (!on) {
        audio = null;
        setTimeout(() => ac.close(), 600);
      }
    }
    sound.setAttribute('aria-pressed', String(on));
    sound.title = on ? '关闭环境音' : '开启环境音';
    if (on) chime(current);
  }
  sound.hidden = !(window.AudioContext || window.webkitAudioContext);
  sound.onclick = () => {
    if (closing) return;
    try {
      listen(!audio);
    } catch {
      listen(false);
      sound.hidden = true;
    }
  };
  function resize() {
    if (!film.open) return;
    const w = film.clientWidth,
      h = film.clientHeight;
    if (!w || !h) return;
    const dpi = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2400000 / (w * h)));
    canvas.width = Math.round(w * dpi);
    canvas.height = Math.round(h * dpi);
    state.width = w;
    state.height = h;
    dirty();
  }
  function tick(now) {
    renderId = 0;
    if (!film.open || document.hidden) return;
    // Spend frames on input and camera motion. A resting scene only needs a gentle drift.
    if (
      animate() && !interaction && !flight && !landing && held === null &&
      state.unfold === 1 && state.launch === 1 && Math.abs(velocity) < .00002 &&
      Math.abs(tx-state.cursorX) + Math.abs(ty-state.cursorY) < .01 && now - last < 31
    ) {
      dirty();
      return;
    }
    const dt = clamp((now - last) / 1000, 0, 0.067);
    last = now;
    if (animate()) {
      state.time += dt;
      const decay = 1 - Math.exp(-dt * 4.9);
      state.cursorX += (tx - state.cursorX) * decay;
      state.cursorY += (ty - state.cursorY) * decay;
      if (!interaction && Math.abs(velocity) > 0.00002) {
        state.yaw += velocity * dt * 1000;
        velocity *= Math.exp(-dt * 5.6);
      }
      state.launch = ease(clamp((now - entry) / 1650));
      state.unfold = ease(clamp((now - unfurl) / 490));
    } else state.launch = state.unfold = 1;
    if (held !== null) {
      state.thrust = clamp((now - held) / 960);
      enter.style.setProperty('--charge', state.thrust);
      if (state.thrust >= 1) {
        suppress = Infinity;
        go(3, true);
      }
    }
    if (flight) {
      const k = animate() ? clamp((now - flight.start) / flight.duration) : 1;
      state.phase = flight.from + (flight.to - flight.from) * ease(k);
      if (k === 1) flight = null;
    }
    if (landing) {
      state.leaving = clamp((now - landing.start) / 860);
      if (now - landing.start >= 1280) {
        finish();
        return;
      }
    }
    const alt = [0, 42, 3600, 121000];
    const i = Math.min(2, Math.floor(state.phase)),
      k = state.phase - i;
    const height = Math.round(alt[i] + (alt[i + 1] - alt[i]) * k);
    if (turn !== height) {
      turn = height;
      by('altitude').textContent = height.toLocaleString('en-US');
      film.style.setProperty('--turn', state.phase * 60 + 'deg');
      film.style.setProperty('--flight', (state.phase / 3) * 100 + '%');
    }
    try {
      hits = draw(state);
    } catch (err) {
      console.warn('动画不可用', err);
      finish();
      return;
    }
    if (animate() || landing) dirty();
  }
  function motion() {
    still.hidden = reduced.matches;
    still.title = paused ? '播放动画' : '暂停动画';
    still.setAttribute('aria-label', still.title);
    still.classList.toggle('stopped', paused);
    film.classList.toggle('stopped', !animate());
    if (!animate()) {
      entry = -5000;
      stopHold();
      velocity = 0;
      film.classList.add('settled');
    }
    if (film.open) {
      writeChapter();
      dirty();
    }
  }
  still.onclick = () => {
    paused = !paused;
    motion();
  };
  const finished = [];
  function finish() {
    if (!film.open) return;
    clearTimeout(landing?.timer);
    cancelAnimationFrame(renderId);
    renderId = 0;
    landing = flight = interaction = null;
    stopHold();
    listen(false);
    watcher?.disconnect();
    root.classList.remove('in-film', 'arriving');
    film.close();
    for (const animation of finished.splice(0)) animation.cancel();
    canvas.width = canvas.height = 1;
    hits = null;
    closing = false;
    document.dispatchEvent(new Event('prologuechange'));
    const nav = by('navbar');
    if (nav) {
      nav.tabIndex = -1;
      nav.focus({ preventScroll: true });
    }
  }
  function depart(instant = false) {
    if (!film.open) return;
    remember();
    if (instant || !animate() || !film.animate) {
      finish();
      return;
    }
    if (closing) return;
    closing = true;
    stopHold();
    chime(3);
    root.classList.add('arriving');
    const animatePart = (el, frames, duration, delay = 0) => {
      if (el)
        finished.push(el.animate(frames, { duration, delay, easing: 'cubic-bezier(.44,.01,.17,1)', fill: 'both' }));
    };
    for (const part of film.querySelectorAll('.flight-header,.flight-copy,.flight-foot,.air')) {
      animatePart(part, [{ opacity: 1 }, { opacity: 0 }], 300);
    }
    if (hits?.lamp) canvas.style.transformOrigin = hits.lamp.x + 'px ' + hits.lamp.y + 'px';
    animatePart(canvas, [{ transform: 'scale(1)' }, { transform: 'scale(2.8)' }], 930);
    animatePart(film, [{ opacity: 1 }, { opacity: 0 }], 644, 605);
    animatePart(document.querySelector('main'), [{ transform: 'translateY(18vh)' }, { transform: 'none' }], 682, 548);
    landing = { start: performance.now(), timer: setTimeout(finish, 1420) };
    dirty();
  }
  function open() {
    if (film.open) return;
    current = 0;
    paused = closing = false;
    index = 0;
    turn = -1;
    velocity = tx = ty = suppress = wheelLock = 0;
    Object.assign(state, {
      phase: 0,
      book: 8,
      time: 0,
      yaw: 0,
      cursorX: 0,
      cursorY: 0,
      plane: null,
      release: null,
      ripple: null,
      hover: null,
      leaving: 0,
      thrust: 0,
      unfold: 1,
      launch: 0,
    });
    last = entry = performance.now();
    unfurl = -1500;
    film.classList.remove('settled', 'uses-keys');
    root.classList.add('in-film');
    film.showModal();
    loadArt();
    resize();
    motion();
    gather();
    if (watcher) watcher.observe(document.querySelector('.feed').parentElement, { childList: true });
    enter.focus({ preventScroll: true });
    document.dispatchEvent(new Event('prologuechange'));
  }
  function setup() {
    document.querySelector('.vista')?.append(replay);
    replay.onclick = open;
    const feed = document.querySelector('.feed');
    if (feed) {
      watcher = new MutationObserver(gather);
      if (film.open) watcher.observe(feed.parentElement, { childList: true });
    }
    gather();
  }
  document.addEventListener('DOMContentLoaded', setup);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      cancelAnimationFrame(renderId);
      renderId = 0;
      stopHold();
      listen(false);
    } else dirty();
  });
  window.addEventListener('resize', resize);
  window.addEventListener('pagehide', () => {
    if (audio) listen(false);
  });
  reduced.addEventListener('change', motion);
  let seen = false;
  try {
    seen = sessionStorage.getItem('uibo.opened') === '1';
  } catch {}
  const navigation = performance.getEntriesByType('navigation')[0]?.type;
  if (!location.hash && navigation !== 'back_forward' && (!seen || navigation === 'reload')) open();
})();
