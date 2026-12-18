import KoreanLunarCalendar from "korean-lunar-calendar";

/**
 * "9.12" / "윤9.12" for a plain day, "음9월" on the 1st day of a lunar month
 * (leap months get "윤9월"). Returns null outside the library's supported
 * range (1000-01-01 ~ 2050-11-18 lunar / roughly the same in solar terms),
 * since this is calendar decoration, never a hard requirement.
 */
export function lunarDateLabel(date: Date): string | null {
  const calendar = new KoreanLunarCalendar();
  const ok = calendar.setSolarDate(date.getFullYear(), date.getMonth() + 1, date.getDate());
  if (!ok) return null;

  const { month, day, intercalation } = calendar.getLunarCalendar();
  const leapPrefix = intercalation ? "윤" : "";
  if (day === 1) return `음${leapPrefix}${month}월`;
  return `${leapPrefix}${month}.${day}`;
}
