const pad2 = (n: number) => String(n).padStart(2, "0");

/** `day` clamped to the length of the given month (e.g. 31 → 2026-02-28). */
export function recurringDueDate(year: number, month: number, day: number): string {
  const lastDay = new Date(Date.UTC(year, month, 0)).getUTCDate();
  return `${year}-${pad2(month)}-${pad2(Math.min(day, lastDay))}`;
}

/**
 * First date a new 정기지출 should be recorded on: this month's due date if it
 * is today or later, otherwise next month's. (Registering on the due day itself
 * records today's entry right away.)
 */
export function firstRecurringDueDate(today: { year: number; month: number; day: number }, day: number): string {
  const thisMonth = recurringDueDate(today.year, today.month, day);
  const todayKey = `${today.year}-${pad2(today.month)}-${pad2(today.day)}`;
  if (thisMonth >= todayKey) return thisMonth;
  const nextYear = today.month === 12 ? today.year + 1 : today.year;
  const nextMonth = today.month === 12 ? 1 : today.month + 1;
  return recurringDueDate(nextYear, nextMonth, day);
}
