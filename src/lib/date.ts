export function todayLocalMidnight() {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

export function dateKey(d: Date) {
  return d.toISOString().slice(0, 10); // YYYY-MM-DD
}