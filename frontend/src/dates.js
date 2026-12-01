// 'YYYY-MM-DD' for today in the user's local timezone
export const todayKey = () => new Date().toLocaleDateString('sv-SE');

// Current local time as 'HH:MM' (24-hour)
export const nowTime = () =>
  new Date().toLocaleTimeString('sv-SE', { hour: '2-digit', minute: '2-digit' });

// A task is overdue when its date has passed, or when it is due today at a time that has passed
export function isOverdue(task, today = todayKey(), now = nowTime()) {
  if (task.status === 'completed' || !task.due_date) return false;
  if (task.due_date < today) return true;
  return task.due_date === today && Boolean(task.due_time) && task.due_time.slice(0, 5) < now;
}