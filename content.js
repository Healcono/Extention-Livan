// Livan in-page popup. Never reads page content; never steals focus.
(() => {
  if (window.__livanLoaded) return;
  window.__livanLoaded = true;

  const SVG_NS = 'http://www.w3.org/2000/svg';
  const GLASS = 'M24 14 H76 L68 90 Q67 96 61 96 H39 Q33 96 32 90 Z';

  // The extension's own copy of Vazirmatn, under a private name so the page's fonts are untouched.
  try {
    const face = new FontFace('HC Vazirmatn', `url("${chrome.runtime.getURL('fonts/vazirmatn.woff2')}")`, { weight: '100 900' });
    face.load().then((f) => document.fonts.add(f)).catch(() => {});
  } catch (e) { /* the system font is used instead */ }

  const CSS = `
    :host { all: initial; }
    .wrap { position: fixed; bottom: 20px; width: min(340px, calc(100vw - 40px)); z-index: 2147483647;
      font-family: 'HC Vazirmatn', Vazirmatn, Tahoma, sans-serif; }
    .card { --bg:#ffffff; --bd:#d9dbd6; --tx:#30342f; --sub:#666b66; --ic:#e3e7e1; --c1:#a9c3c6;
      --pbg:#56675a; --ptx:#fff; --sbd:#b9c0b8; --stx:#4b5c4f; --track:#e3e7e1;
      box-sizing: border-box; padding: 18px 18px 0; background: var(--bg); border: 1px solid var(--bd);
      border-radius: 20px; overflow: hidden; color: var(--tx); box-shadow: 0 8px 28px rgba(48,52,47,.2);
      opacity: 0; transform: translateY(16px) scale(.97);
      transition: opacity .5s ease, transform .65s cubic-bezier(.34,1.56,.64,1); }
    @media (prefers-color-scheme: dark) {
      .card { --bg:#2a2e2a; --bd:#3e443e; --tx:#ecefea; --sub:#a9b0a8; --ic:#353b35;
        --pbg:#a9bfac; --ptx:#1c211d; --sbd:#566057; --stx:#b9ccbb; --track:#3e443e;
        box-shadow: 0 8px 28px rgba(0,0,0,.45); }
    }
    .card.in { opacity: 1; transform: none; }
    .card.out { opacity: 0; transform: translateY(8px); transition: opacity .45s ease, transform .45s ease; }
    @media (prefers-reduced-motion: reduce) { .card { transform: none; transition: opacity .3s ease; } }
    .head { display: flex; align-items: center; gap: 12px; }
    .ic { width: 52px; height: 52px; border-radius: 26px; background: var(--ic); display: flex; align-items: center; justify-content: center; flex: none; }
    .meta { display: flex; flex-direction: column; line-height: 1.5; }
    .name { font-size: 13px; font-weight: 500; color: var(--sub); }
    .prog { font-size: 15px; font-weight: 700; }
    .body { margin: 12px 0 14px; font-size: 16px; line-height: 1.7; font-weight: 500; }
    .btns { display: flex; flex-direction: column; gap: 8px; }
    .row2 { display: flex; gap: 8px; }
    button { font-family: inherit; cursor: pointer; height: 44px; border-radius: 12px; font-size: 14px; }
    button:focus-visible { outline: 2px solid var(--stx); outline-offset: 2px; }
    .primary { width: 100%; border: 0; background: var(--pbg); color: var(--ptx); font-size: 15px; font-weight: 700; }
    .ghost { flex: 1; border: 1px solid var(--sbd); background: transparent; color: var(--stx); }
    .track { margin: 16px -18px 0; height: 3px; background: var(--track); }
    .fill { height: 3px; background: var(--c1); width: 100%; }
    @keyframes drain { from { width: 100%; } to { width: 0; } }
  `;

  function svg(tag, attrs, kids) {
    const el = document.createElementNS(SVG_NS, tag);
    for (const k of Object.keys(attrs || {})) el.setAttribute(k, attrs[k]);
    for (const kid of kids || []) el.appendChild(svg(kid[0], kid[1], kid[2]));
    return el;
  }

  // A smiling glass that fills up as the day's goal gets closer.
  function glassIcon(frac, size) {
    const f = Math.max(0, Math.min(1, frac || 0));
    const y = Math.max(18, 96 - 82 * f);
    const parts = [
      ['defs', {}, [['clipPath', { id: 'lvclip' }, [['path', { d: GLASS }]]]]],
      ['path', { d: GLASS, fill: '#f4f6f3' }]
    ];
    if (f > 0) {
      parts.push(['g', { 'clip-path': 'url(#lvclip)' }, [
        ['path', { d: `M0 ${y} Q12.5 ${y - 6} 25 ${y} T50 ${y} T75 ${y} T100 ${y} V100 H0 Z`, fill: '#a9c3c6' }]
      ]]);
    }
    parts.push(
      ['path', { d: GLASS, fill: 'none', stroke: '#a3ada3', 'stroke-width': 5, 'stroke-linejoin': 'round' }],
      ['circle', { cx: 42, cy: 64, r: 4, fill: '#56675a' }],
      ['circle', { cx: 58, cy: 64, r: 4, fill: '#56675a' }],
      ['path', { d: 'M42 75 Q50 83 58 75', fill: 'none', stroke: '#56675a', 'stroke-width': 4, 'stroke-linecap': 'round' }]
    );
    const root = svg('svg', { width: size, height: size, viewBox: '0 0 100 100', 'aria-hidden': 'true' });
    for (const p of parts) root.appendChild(svg(p[0], p[1], p[2]));
    return root;
  }

  function el(tag, cls, text) {
    const e = document.createElement(tag);
    if (cls) e.className = cls;
    if (text != null) e.textContent = text;
    return e;
  }

  // A short "glug glug": three rising bubble blips.
  function glug(volume) {
    try {
      const Ctx = window.AudioContext || window.webkitAudioContext;
      if (!Ctx) return;
      const ctx = new Ctx();
      if (ctx.state === 'suspended') ctx.resume().catch(() => {});
      const peak = Math.max(0.001, Math.min(volume || 0.25, 1) * 0.5);
      [0, 0.12, 0.27].forEach((offset, i) => {
        const start = ctx.currentTime + offset;
        const base = 280 + i * 40 + Math.random() * 40;
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = 'sine';
        osc.frequency.setValueAtTime(base, start);
        osc.frequency.exponentialRampToValueAtTime(base * 1.9, start + 0.09);
        gain.gain.setValueAtTime(0.0001, start);
        gain.gain.exponentialRampToValueAtTime(peak, start + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, start + 0.11);
        osc.connect(gain).connect(ctx.destination);
        osc.start(start);
        osc.stop(start + 0.13);
      });
      setTimeout(() => ctx.close().catch(() => {}), 700);
    } catch (e) {
      // sound is optional
    }
  }

  function removeExisting() {
    const old = document.getElementById('livan-root');
    if (old) old.remove();
  }

  function show(p) {
    removeExisting();
    const host = document.createElement('div');
    host.id = 'livan-root';
    const shadow = host.attachShadow({ mode: 'closed' });
    const style = document.createElement('style');
    style.textContent = CSS;

    const wrap = el('div', 'wrap');
    wrap.setAttribute('dir', p.dir);
    wrap.style[p.dir === 'rtl' ? 'left' : 'right'] = '20px';

    const card = el('div', 'card');
    card.setAttribute('role', 'status');
    card.setAttribute('aria-live', 'polite');

    const head = el('div', 'head');
    const ic = el('div', 'ic');
    ic.appendChild(glassIcon(p.goal > 0 ? p.count / p.goal : 0, 38));
    const meta = el('div', 'meta');
    meta.append(el('span', 'name', p.title), el('span', 'prog', p.progressText));
    head.append(ic, meta);
    card.appendChild(head);
    card.appendChild(el('p', 'body', p.body));

    const btns = el('div', 'btns');
    const done = el('button', 'primary', p.buttons.done);
    done.type = 'button';
    btns.appendChild(done);
    let snooze = null;
    let skip = null;
    if (!p.celebrate) {
      const row = el('div', 'row2');
      snooze = el('button', 'ghost', p.buttons.snooze);
      snooze.type = 'button';
      skip = el('button', 'ghost', p.buttons.skip);
      skip.type = 'button';
      row.append(snooze, skip);
      btns.appendChild(row);
    }
    card.appendChild(btns);

    const track = el('div', 'track');
    track.setAttribute('aria-hidden', 'true');
    const fill = el('div', 'fill');
    track.appendChild(fill);
    card.appendChild(track);

    wrap.appendChild(card);
    shadow.append(style, wrap);
    (document.body || document.documentElement).appendChild(host);

    let finished = false;
    let timer = null;

    function finish(action) {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      card.classList.remove('in');
      card.classList.add('out');
      setTimeout(() => host.remove(), 500);
      if (p.sample) return; // trying the popup out is not counted
      try {
        chrome.runtime.sendMessage({ type: 'action', action, source: 'page' });
      } catch (e) {
        // extension was reloaded; nothing to report to
      }
    }

    function startTimer() {
      clearTimeout(timer);
      fill.style.animation = 'none';
      void fill.offsetWidth;
      fill.style.animation = 'drain ' + p.seconds + 's linear forwards';
      timer = setTimeout(() => finish(p.celebrate ? 'ack' : 'timeout'), p.seconds * 1000);
    }

    function pauseTimer() {
      clearTimeout(timer);
      fill.style.animation = 'none';
      fill.style.width = '100%';
    }

    done.addEventListener('click', () => finish(p.celebrate ? 'ack' : 'done'));
    if (snooze) snooze.addEventListener('click', () => finish('snooze'));
    if (skip) skip.addEventListener('click', () => finish('skip'));
    card.addEventListener('mouseenter', pauseTimer);
    card.addEventListener('mouseleave', () => !finished && startTimer());
    card.addEventListener('focusin', pauseTimer);
    card.addEventListener('focusout', () => !finished && startTimer());

    requestAnimationFrame(() => {
      card.classList.add('in');
      startTimer();
    });
    if (p.sound && p.sound.on) glug(p.sound.volume);
  }

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg && msg.type === 'show' && msg.payload) show(msg.payload);
  });
})();
