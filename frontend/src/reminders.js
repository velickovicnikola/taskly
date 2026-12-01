import { api } from './api';
import { isOverdue, nowTime, todayKey } from './dates';

const STORAGE_KEY = 'taskly_reminders';
const NOTIFIED_KEY = 'taskly_notified';
const GRACE_MINUTES = 5; // still notify if the check runs a bit late (e.g. tab in background)

// Reminders are on unless the user switched them off inside the app
export function remindersEnabled() {
  try {
    return localStorage.getItem(STORAGE_KEY) !== 'off';
  } catch {
    return true;
  }
}

export function setRemindersEnabled(enabled) {
  try {
    localStorage.setItem(STORAGE_KEY, enabled ? 'on' : 'off');
  } catch {
    // storage not available, ignore
  }
}

const canNotify = () =>
  typeof Notification !== 'undefined' &&
  Notification.permission === 'granted' &&
  remindersEnabled();

const toMinutes = (hhmm) => {
  const [hours, minutes] = hhmm.split(':').map(Number);
  return hours * 60 + minutes;
};

function loadNotified() {
  try {
    return JSON.parse(localStorage.getItem(NOTIFIED_KEY)) || [];
  } catch {
    return [];
  }
}

function saveNotified(list) {
  try {
    localStorage.setItem(NOTIFIED_KEY, JSON.stringify(list));
  } catch {
    // storage not available, ignore
  }
}

// Summary of tasks due today and overdue tasks (shown once when the app opens)
export async function checkReminders() {
  if (!canNotify()) return;

  try {
    const { tasks } = await api('/tasks');
    const today = todayKey();
    const now = nowTime();

    const overdue = tasks.filter((t) => isOverdue(t, today, now));
    const dueToday = tasks.filter(
      (t) => t.status !== 'completed' && t.due_date === today && !isOverdue(t, today, now)
    );

    // 'tag' makes a repeated notification replace the previous one instead of piling up
    if (dueToday.length > 0) {
      new Notification('Taskly: due today', {
        body: dueToday.map((t) => t.title).join(', '),
        tag: 'taskly-due-today',
      });
    }
    if (overdue.length > 0) {
      new Notification('Taskly: overdue tasks', {
        body: overdue.map((t) => t.title).join(', '),
        tag: 'taskly-overdue',
      });
    }
  } catch (err) {
    console.error('Reminder check failed:', err.message);
  }
}

// Notifies about tasks whose due time is right now (each task only once)
export async function checkDueNow() {
  if (!canNotify()) return;

  try {
    const { tasks } = await api('/tasks');
    const today = todayKey();
    const nowMinutes = toMinutes(nowTime());

    // Keep only today's entries so the list does not grow forever
    const notified = loadNotified().filter((key) => key.startsWith(today));

    const due = tasks.filter((t) => {
      if (t.status === 'completed' || t.due_date !== today || !t.due_time) return false;
      const diff = nowMinutes - toMinutes(t.due_time.slice(0, 5));
      return diff >= 0 && diff <= GRACE_MINUTES;
    });

    for (const task of due) {
      const time = task.due_time.slice(0, 5);
      const key = `${today}:${task.id}:${time}`;
      if (notified.includes(key)) continue;

      new Notification(`Taskly: ${time}`, {
        body: task.title,
        tag: `taskly-task-${task.id}`,
      });
      notified.push(key);
    }

    saveNotified(notified);
  } catch (err) {
    console.error('Due-time check failed:', err.message);
  }
}