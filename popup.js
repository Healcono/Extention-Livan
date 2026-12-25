import { ID, getSettings, getState, getStats, dayKey, t, digits, h } from './shared.js';

const app = document.getElementById('app');
const SVG_NS = 'http://www.w3.org/2000/svg';
const GLASS = 'M24 14 H76 L68 90 Q67 96 61 96 H39 Q33 96 32 90 Z';

function svg(tag, attrs, kids) {
  const el = document.createElementNS(SVG_NS, tag);
  for (const k of Object.keys(attrs || {})) el.setAttribute(k, attrs[k]);
  for (const kid of kids || []) el.appendChild(svg(kid[0], kid[1], kid[2]));
  return el;
}

function glassSvg(frac, size) {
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

function sendPause(until) {
  return chrome.runtime.sendMessage({ type: 'pause', until }).then(render);
}

function sendLog(delta) {
  return chrome.runtime.sendMessage({ type: 'log', delta }).then(render);
}

function computeStreak(stats, goal) {
  const met = (key) => ((stats[key] || {})[ID] || 0) >= goal;
  const d = new Date();
  if (!met(dayKey(d))) d.setDate(d.getDate() - 1);
  let streak = 0;
  while (met(dayKey(d))) {
    streak++;
    d.setDate(d.getDate() - 1);
  }
  return streak;
}

async function render() {
  const s = await getSettings();
  const st = await getState();
  const stats = await getStats();
  const lang = s.lang;
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'fa' ? 'rtl' : 'ltr';

  const count = (stats[dayKey()] || {})[ID] || 0;
  const frac = s.goal > 0 ? count / s.goal : 0;
  const streak = computeStreak(stats, s.goal);

  const paused = st.pausedUntil > Date.now();
  let pauseBlock;
  if (paused) {
    const time = new Date(st.pausedUntil).toLocaleTimeString(lang === 'fa' ? 'fa-IR' : undefined, { hour: '2-digit', minute: '2-digit' });
    pauseBlock = [
      h('div', { class: 'sub' }, t(lang, 'paused_until', { time })),
      h('button', { class: 'primary', type: 'button', onclick: () => sendPause(0) }, t(lang, 'resume'))
    ];
  } else {
    const tomorrow = new Date();
    tomorrow.setDate(tomorrow.getDate() + 1);
    const [hh, mm] = s.workStart.split(':').map(Number);
    tomorrow.setHours(hh, mm, 0, 0);
    pauseBlock = h('div', { class: 'pauses' },
      h('button', { type: 'button', onclick: () => sendPause(Date.now() + 30 * 60000) }, t(lang, 'pause_30')),
      h('button', { type: 'button', onclick: () => sendPause(Date.now() + 60 * 60000) }, t(lang, 'pause_60')),
      h('button', { type: 'button', onclick: () => sendPause(tomorrow.getTime()) }, t(lang, 'pause_tomorrow'))
    );
  }

  app.replaceChildren(
    h('div', { class: 'brand' },
      h('img', { src: 'cup.svg', alt: '' }),
      h('div', {}, h('b', {}, t(lang, 'app')), h('span', { class: 'sub' }, t(lang, 'tagline')))
    ),
    h('div', { class: 'card today' },
      glassSvg(frac, 110),
      h('div', { class: 'count' }, t(lang, 'progress', { c: digits(count, lang), g: digits(s.goal, lang) })),
      streak > 0 ? h('div', { class: 'sub' }, t(lang, 'streak', { n: digits(streak, lang) })) : null,
      h('div', { class: 'log-row' },
        h('button', { class: 'minus', type: 'button', 'aria-label': t(lang, 'minus'), disabled: count === 0, onclick: () => sendLog(-1) }, '−'),
        h('button', { class: 'primary', type: 'button', onclick: () => sendLog(1) }, t(lang, 'plus'))
      )
    ),
    h('div', { class: 'stack' }, pauseBlock,
      h('button', { type: 'button', onclick: () => chrome.runtime.openOptionsPage() }, t(lang, 'settings'))
    )
  );
}

render();
