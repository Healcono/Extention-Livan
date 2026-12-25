// Shared constants, strings and storage helpers (used by background, popup and options).

export const ID = 'water';

export const REMINDERS = {
  water: { kind: 'interval', icon: 'glass' }
};

export const STRINGS = {
  fa: {
    app: 'لیوان',
    tagline: 'یادآور شاد نوشیدن آب',
    msgs: [
      'یک لیوان آب بنوش، بدنت لبخند می‌زند!',
      'وقت یک قلپ آب خنک است.',
      'لیوانت منتظر توست. یک لیوان آب بنوش.',
      'آب بنوش تا انرژی‌ات بالا بماند.',
      'یک استراحت کوتاه و یک لیوان آب. عالیه!',
      'لیوان کوچولو می‌گوید: بیا یک آب بنوشیم!'
    ],
    done: 'نوشیدم',
    ack: 'عالی',
    snooze: '{n} دقیقه بعد',
    click_note: 'برای ثبت «{done}» روی همین اعلان بزنید.',
    skip: 'الان نه',
    progress: '{c} از {g} لیوان',
    celebrate: 'هدف امروزت کامل شد: {g} لیوان! آفرین.',
    // toolbar popup
    plus: '\u2066+۱\u2069 لیوان',
    minus: 'کم کردن یک لیوان',
    streak: 'زنجیره: {n} روز با هدف کامل',
    paused_until: 'تا ساعت {time} ساکت است',
    resume: 'ادامه',
    pause_30: '۳۰ دقیقه ساکت',
    pause_60: '۱ ساعت ساکت',
    pause_tomorrow: 'تا فردا ساکت',
    settings: 'تنظیمات',
    // options
    opt_title: 'تنظیمات لیوان',
    general: 'عمومی',
    language: 'زبان',
    sound: 'صدای قلپ‌قلپ',
    volume: 'بلندی صدا',
    seconds: 'مدت نمایش پاپ‌آپ (ثانیه)',
    work_hours: 'ساعت کاری',
    from: 'از',
    to: 'تا',
    days: 'روزهای فعال',
    water_section: 'یادآور آب',
    enabled: 'فعال',
    every: 'هر چند دقیقه',
    goal: 'هدف روزانه (لیوان)',
    after_goal: 'بعد از رسیدن به هدف هم یادآوری کن',
    test: 'نمایش نمونه',
    saved: 'ذخیره شد',
    privacy: 'همه‌چیز فقط روی این دستگاه می‌ماند. لیوان محتوای صفحه‌ها را نمی‌خواند و هیچ داده‌ای جایی نمی‌فرستد. دسترسی به سایت‌ها فقط برای نشان دادن پاپ‌آپ روی تب فعال لازم است. این برنامه توصیه‌ی پزشکی نمی‌کند؛ مقدار آب مناسب برای هر نفر فرق دارد.',
    day_names: ['ی', 'د', 'س', 'چ', 'پ', 'ج', 'ش']
  },
  en: {
    app: 'Livan',
    tagline: 'A cheerful nudge to drink water',
    msgs: [
      'Have a glass of water. Your body will smile!',
      'Time for a cool sip.',
      'Your glass is waiting for you.',
      'Drink some water to keep your energy up.',
      'A short break and a glass of water. Lovely!',
      'The little glass says: let’s have some water!'
    ],
    done: 'Drank',
    ack: 'Great',
    snooze: 'In {n} min',
    click_note: 'Click this notification for “{done}”.',
    skip: 'Not now',
    progress: '{c} of {g} glasses',
    celebrate: 'Daily goal reached: {g} glasses! Well done.',
    plus: '+1 glass',
    minus: 'Remove one glass',
    streak: 'Streak: {n} days reaching your goal',
    paused_until: 'Quiet until {time}',
    resume: 'Resume',
    pause_30: 'Quiet for 30 min',
    pause_60: 'Quiet for 1 hour',
    pause_tomorrow: 'Quiet until tomorrow',
    settings: 'Settings',
    opt_title: 'Livan settings',
    general: 'General',
    language: 'Language',
    sound: 'Soft glug sound',
    volume: 'Volume',
    seconds: 'Popup display time (seconds)',
    work_hours: 'Working hours',
    from: 'From',
    to: 'To',
    days: 'Active days',
    water_section: 'Water reminder',
    enabled: 'Enabled',
    every: 'Every (minutes)',
    goal: 'Daily goal (glasses)',
    after_goal: 'Keep reminding after the goal is reached',
    test: 'Show a sample',
    saved: 'Saved',
    privacy: 'Everything stays on this device. Livan never reads page content and never sends data anywhere. Site access is only needed to show the popup on your active tab. This extension gives no medical advice; the right amount of water differs from person to person.',
    day_names: ['Su', 'Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa']
  }
};

// The café speaks Persian; English is one click away in the settings.
export function defaultLang() {
  return 'fa';
}

export function defaultSettings() {
  return {
    lang: defaultLang(),
    sound: false,
    volume: 0.25,
    seconds: 20,
    snoozeMin: 10,
    workStart: '09:00',
    workEnd: '18:00',
    days: [0, 1, 2, 3, 4, 5, 6],
    goal: 8,
    afterGoal: false,
    reminders: {
      water: { enabled: true, interval: 45 }
    }
  };
}

function merge(base, over) {
  if (Array.isArray(base) || typeof base !== 'object' || base === null) {
    return over === undefined ? base : over;
  }
  const out = { ...base };
  for (const k of Object.keys(over || {})) {
    out[k] = k in base ? merge(base[k], over[k]) : over[k];
  }
  return out;
}

export async function getSettings() {
  const { settings } = await chrome.storage.local.get('settings');
  return merge(defaultSettings(), settings || {});
}

export async function saveSettings(settings) {
  await chrome.storage.local.set({ settings });
}

export async function getState() {
  const { state } = await chrome.storage.local.get('state');
  return { pausedUntil: 0, skipStreak: 0, timedOut: false, lastMsg: -1, ...(state || {}) };
}

export async function saveState(state) {
  await chrome.storage.local.set({ state });
}

export async function getStats() {
  const { stats } = await chrome.storage.local.get('stats');
  return stats || {};
}

export async function saveStats(stats) {
  await chrome.storage.local.set({ stats });
}

export function dayKey(d = new Date()) {
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${d.getFullYear()}-${m}-${day}`;
}

export function t(lang, key, vars) {
  let s = (STRINGS[lang] && STRINGS[lang][key]) ?? STRINGS.en[key] ?? key;
  if (vars && typeof s === 'string') for (const k of Object.keys(vars)) s = s.replace('{' + k + '}', vars[k]);
  return s;
}

export function digits(n, lang) {
  const s = String(n);
  return lang === 'fa' ? s.replace(/\d/g, (d) => '۰۱۲۳۴۵۶۷۸۹'[d]) : s;
}

export function buildPayload(s, { count = 0, msgIndex = 0, celebrate = false } = {}) {
  const lang = s.lang;
  const msgs = t(lang, 'msgs');
  const g = digits(s.goal, lang);
  return {
    id: ID,
    lang,
    dir: lang === 'fa' ? 'rtl' : 'ltr',
    title: t(lang, 'app'),
    body: celebrate ? t(lang, 'celebrate', { g }) : msgs[msgIndex % msgs.length],
    count,
    goal: s.goal,
    progressText: t(lang, 'progress', { c: digits(count, lang), g }),
    celebrate,
    seconds: celebrate ? 8 : s.seconds,
    buttons: {
      done: t(lang, celebrate ? 'ack' : 'done'),
      snooze: t(lang, 'snooze', { n: digits(s.snoozeMin, lang) }),
      skip: t(lang, 'skip')
    },
    sound: { on: !!s.sound, volume: s.volume }
  };
}

// Tiny DOM helper for the popup and options pages.
export function h(tag, attrs = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') el.className = v;
    else if (k.startsWith('on') && typeof v === 'function') el.addEventListener(k.slice(2), v);
    else if (v === true) el.setAttribute(k, '');
    else if (v !== false && v != null) el.setAttribute(k, v);
  }
  for (const kid of kids.flat()) {
    if (kid == null || kid === false) continue;
    el.append(kid.nodeType ? kid : document.createTextNode(String(kid)));
  }
  return el;
}
