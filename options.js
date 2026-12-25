import { ID, getSettings, saveSettings, t, h } from './shared.js';

const app = document.getElementById('app');
const toast = document.getElementById('toast');
let settings;
let saveTimer;
let toastTimer;

function save() {
  clearTimeout(saveTimer);
  saveTimer = setTimeout(async () => {
    await saveSettings(settings);
    toast.textContent = t(settings.lang, 'saved');
    toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove('show'), 1400);
  }, 400);
}

function clampInt(v, min, max, fallback) {
  const n = parseInt(v, 10);
  if (Number.isNaN(n)) return fallback;
  return Math.min(max, Math.max(min, n));
}

function field(label, control, id) {
  return h('div', { class: 'field' }, h('label', { for: id }, label), control);
}

function render() {
  const lang = settings.lang;
  const r = settings.reminders[ID];
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'fa' ? 'rtl' : 'ltr';
  document.title = t(lang, 'opt_title');

  const langSelect = h('select', {
    id: 'lang',
    onchange: (e) => {
      settings.lang = e.target.value;
      save();
      render();
    }
  },
    h('option', { value: 'fa', selected: lang === 'fa' }, 'فارسی'),
    h('option', { value: 'en', selected: lang === 'en' }, 'English')
  );

  const sound = h('input', {
    id: 'sound', type: 'checkbox', checked: settings.sound,
    onchange: (e) => { settings.sound = e.target.checked; save(); }
  });
  const volume = h('input', {
    id: 'volume', type: 'range', min: 0.05, max: 1, step: 0.05, value: settings.volume,
    onchange: (e) => { settings.volume = Number(e.target.value); save(); }
  });
  const seconds = h('input', {
    id: 'seconds', type: 'number', min: 8, max: 60, value: settings.seconds, style: 'width:90px',
    onchange: (e) => { settings.seconds = clampInt(e.target.value, 8, 60, 20); e.target.value = settings.seconds; save(); }
  });
  const start = h('input', {
    id: 'ws', type: 'time', value: settings.workStart,
    onchange: (e) => { if (e.target.value) { settings.workStart = e.target.value; save(); } }
  });
  const end = h('input', {
    id: 'we', type: 'time', value: settings.workEnd,
    onchange: (e) => { if (e.target.value) { settings.workEnd = e.target.value; save(); } }
  });

  const names = t(lang, 'day_names');
  const order = lang === 'fa' ? [6, 0, 1, 2, 3, 4, 5] : [0, 1, 2, 3, 4, 5, 6];
  const days = h('div', { class: 'days', role: 'group', 'aria-label': t(lang, 'days') },
    order.map((d) => h('label', {},
      h('input', {
        type: 'checkbox', checked: settings.days.includes(d),
        onchange: (e) => {
          const set = new Set(settings.days);
          if (e.target.checked) set.add(d); else set.delete(d);
          settings.days = [...set].sort();
          save();
        }
      }),
      h('span', {}, names[d])
    ))
  );

  const general = h('section', { class: 'section' },
    h('h2', {}, t(lang, 'general')),
    field(t(lang, 'language'), langSelect, 'lang'),
    field(t(lang, 'sound'), sound, 'sound'),
    field(t(lang, 'volume'), volume, 'volume'),
    field(t(lang, 'seconds'), seconds, 'seconds'),
    h('div', { class: 'field' }, h('label', {}, t(lang, 'work_hours')),
      h('div', {}, t(lang, 'from') + ' ', start, ' ' + t(lang, 'to') + ' ', end)),
    h('div', { class: 'field' }, h('label', {}, t(lang, 'days')), days)
  );

  const water = h('section', { class: 'section' },
    h('h2', {}, t(lang, 'water_section')),
    h('div', { class: 'field' }, h('label', { for: 'enabled' }, t(lang, 'enabled')),
      h('input', { id: 'enabled', type: 'checkbox', checked: r.enabled, onchange: (e) => { r.enabled = e.target.checked; save(); } })),
    field(t(lang, 'every'), h('input', {
      id: 'every', type: 'number', min: 5, max: 240, value: r.interval, style: 'width:90px',
      onchange: (e) => { r.interval = clampInt(e.target.value, 5, 240, r.interval); e.target.value = r.interval; save(); }
    }), 'every'),
    field(t(lang, 'goal'), h('input', {
      id: 'goal', type: 'number', min: 1, max: 20, value: settings.goal, style: 'width:90px',
      onchange: (e) => { settings.goal = clampInt(e.target.value, 1, 20, settings.goal); e.target.value = settings.goal; save(); }
    }), 'goal'),
    h('div', { class: 'field' }, h('label', { for: 'after' }, t(lang, 'after_goal')),
      h('input', { id: 'after', type: 'checkbox', checked: settings.afterGoal, onchange: (e) => { settings.afterGoal = e.target.checked; save(); } })),
    h('button', {
      type: 'button', style: 'margin-top:6px',
      onclick: () => chrome.runtime.sendMessage({ type: 'test' })
    }, t(lang, 'test'))
  );

  app.replaceChildren(
    h('div', { class: 'opt-head' }, h('img', { src: 'cup.svg', alt: '' }), h('h1', {}, t(lang, 'opt_title'))),
    general,
    water,
    h('p', { class: 'privacy' }, t(lang, 'privacy'))
  );
}

(async () => {
  settings = await getSettings();
  render();
})();
