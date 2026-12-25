import {
  ID,
  getSettings,
  getState,
  saveState,
  getStats,
  saveStats,
  dayKey,
  buildPayload,
  t
} from './shared.js';

const ICON = 'icons/icon-128.png';
// Firefox has no buttons on notifications; there, clicking the notification itself answers it.
const FIREFOX = navigator.userAgent.includes('Firefox/');
const handledNotifications = new Set();

// ---------- helpers ----------

async function todayCount() {
  const stats = await getStats();
  return (stats[dayKey()] || {})[ID] || 0;
}

async function addToToday(delta) {
  const stats = await getStats();
  const key = dayKey();
  stats[key] = stats[key] || {};
  stats[key][ID] = Math.max(0, (stats[key][ID] || 0) + delta);
  const keep = Object.keys(stats).sort().slice(-40);
  const pruned = {};
  for (const k of keep) pruned[k] = stats[k];
  await saveStats(pruned);
  return stats[key][ID];
}

// ---------- scheduling ----------

async function scheduleAll() {
  const s = await getSettings();
  await chrome.alarms.clear('r:' + ID);
  if (!s.reminders[ID].enabled) {
    await chrome.alarms.clear('s:' + ID);
    return;
  }
  const n = s.reminders[ID].interval;
  await chrome.alarms.create('r:' + ID, { delayInMinutes: n, periodInMinutes: n });
}

async function ensureAlarms() {
  const s = await getSettings();
  if (!s.reminders[ID].enabled) return;
  if (await chrome.alarms.get('r:' + ID)) return;
  const n = s.reminders[ID].interval;
  await chrome.alarms.create('r:' + ID, { delayInMinutes: n, periodInMinutes: n });
}

// Restart the timer. Repeated skipping gently lengthens the gap.
async function restart(firstDelay) {
  const s = await getSettings();
  if (!s.reminders[ID].enabled) return;
  await chrome.alarms.clear('s:' + ID);
  const st = await getState();
  const streak = Math.min(st.skipStreak || 0, 4);
  const period = Math.round(s.reminders[ID].interval * (1 + 0.25 * streak));
  await chrome.alarms.create('r:' + ID, { delayInMinutes: firstDelay ?? period, periodInMinutes: period });
}

// ---------- conditions ----------

function minutesOf(hhmm) {
  const [h, m] = hhmm.split(':').map(Number);
  return h * 60 + m;
}

function inWorkHours(s, now) {
  if (!s.days.includes(now.getDay())) return false;
  const cur = now.getHours() * 60 + now.getMinutes();
  const from = minutesOf(s.workStart), to = minutesOf(s.workEnd);
  // An end before the start means a night shift that runs past midnight.
  return from <= to ? cur >= from && cur <= to : cur >= from || cur <= to;
}

async function maybeShow() {
  const s = await getSettings();
  if (!s.reminders[ID].enabled) return;
  const st = await getState();
  if (st.pausedUntil > Date.now()) return;
  if (!inWorkHours(s, new Date())) return;

  const count = await todayCount();
  if (count >= s.goal && !s.afterGoal) return;

  const idle = await chrome.idle.queryState(120);
  if (idle !== 'active') return;
  try {
    const w = await chrome.windows.getLastFocused();
    if (w && w.state === 'fullscreen') {
      await chrome.alarms.create('s:' + ID, { delayInMinutes: 5 });
      return;
    }
  } catch (e) {
    // ignore
  }
  await deliver(s);
}

// ---------- delivery ----------

async function deliver(settings, opts = {}) {
  const s = settings || (await getSettings());
  const st = await getState();
  const count = await todayCount();
  let msgIndex = 0;
  if (!opts.celebrate) {
    const list = t(s.lang, 'msgs');
    do {
      msgIndex = Math.floor(Math.random() * list.length);
    } while (list.length > 1 && msgIndex === st.lastMsg);
    st.lastMsg = msgIndex;
    await saveState(st);
  }
  const payload = { ...buildPayload(s, { count, msgIndex, celebrate: !!opts.celebrate }), sample: !!opts.sample };

  try {
    const tabs = await chrome.tabs.query({ active: true, lastFocusedWindow: true });
    const tab = tabs[0];
    if (tab && tab.id != null && /^https?:/i.test(tab.url || '')) {
      await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['content.js'] });
      await chrome.tabs.sendMessage(tab.id, { type: 'show', payload });
      return;
    }
  } catch (e) {
    // fall through to a system notification
  }
  const info = {
    type: 'basic',
    iconUrl: ICON,
    title: t(s.lang, 'app'),
    message: payload.body
  };
  if (FIREFOX && !payload.celebrate) info.message += '\n' + t(s.lang, 'click_note', { done: payload.buttons.done });
  else if (!payload.celebrate) info.buttons = [{ title: payload.buttons.done }, { title: payload.buttons.snooze }];
  chrome.notifications.create('n:' + ID + ':' + Date.now() + (payload.celebrate || payload.sample ? ':c' : ''), info);
}

// ---------- user responses ----------

async function handleAction(action, source) {
  const s = await getSettings();
  const st = await getState();

  if (action === 'done') {
    const count = await addToToday(1);
    st.skipStreak = 0;
    st.timedOut = false;
    await saveState(st);
    await restart();
    if (count === s.goal && source !== 'toolbar') {
      await new Promise((r) => setTimeout(r, 700));
      await deliver(s, { celebrate: true });
    }
  } else if (action === 'undo') {
    await addToToday(-1);
  } else if (action === 'snooze') {
    await chrome.alarms.create('s:' + ID, { delayInMinutes: s.snoozeMin });
  } else if (action === 'skip') {
    st.skipStreak = (st.skipStreak || 0) + 1;
    st.timedOut = false;
    await saveState(st);
    await restart(60);
  } else if (action === 'timeout') {
    // Ignored popup: come back once, a bit later, then wait for the normal cycle.
    if (!st.timedOut) {
      st.timedOut = true;
      await saveState(st);
      await chrome.alarms.create('s:' + ID, { delayInMinutes: 15 });
    }
  }
  // 'ack' (closing the celebration) needs no action.
}

// ---------- listeners ----------

chrome.alarms.onAlarm.addListener(async (alarm) => {
  const [kind, id] = alarm.name.split(':');
  if (id !== ID) return;
  if (kind === 'r') {
    const st = await getState();
    st.timedOut = false;
    await saveState(st);
  }
  await maybeShow();
});

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  (async () => {
    if (msg.type === 'action') await handleAction(msg.action, msg.source);
    else if (msg.type === 'log') await handleAction(msg.delta > 0 ? 'done' : 'undo', 'toolbar');
    else if (msg.type === 'test') await deliver(null, { sample: true });
    else if (msg.type === 'pause') {
      const st = await getState();
      st.pausedUntil = msg.until || 0;
      await saveState(st);
    }
    sendResponse({ ok: true });
  })();
  return true;
});

chrome.notifications.onButtonClicked?.addListener(async (nid, index) => {
  handledNotifications.add(nid);
  if (nid.endsWith(':c')) return void chrome.notifications.clear(nid); // a sample is not counted
  await handleAction(index === 0 ? 'done' : 'snooze');
  chrome.notifications.clear(nid);
});

if (FIREFOX) chrome.notifications.onClicked.addListener(async (nid) => {
  handledNotifications.add(nid);
  if (!nid.endsWith(':c')) await handleAction('done');
  chrome.notifications.clear(nid);
});

chrome.notifications.onClosed.addListener(async (nid, byUser) => {
  if (handledNotifications.has(nid)) {
    handledNotifications.delete(nid);
    return;
  }
  if (nid.endsWith(':c')) return;
  await handleAction(byUser ? 'skip' : 'timeout');
});

chrome.storage.onChanged.addListener((changes, area) => {
  if (area !== 'local' || !changes.settings) return;
  // Restart the timer only when the timing itself changed, not for language, sound and so on.
  const timing = (s) => s ? s.reminders[ID].enabled + '/' + s.reminders[ID].interval : '';
  if (timing(changes.settings.oldValue) !== timing(changes.settings.newValue)) scheduleAll();
});

chrome.runtime.onInstalled.addListener(async (details) => {
  await scheduleAll();
  if (details.reason === 'install') chrome.runtime.openOptionsPage();
});

chrome.runtime.onStartup.addListener(() => {
  ensureAlarms();
});

ensureAlarms();
