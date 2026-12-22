// Bookings use whole days. We store each date as midnight UTC ("2026-12-25T00:00:00Z"),
// so a date never shifts by a day because of time zones.

const DAY_MS = 24 * 60 * 60 * 1000;

// Today's date in Bangladesh as "YYYY-MM-DD" (the en-CA locale formats dates this way)
export function todayInDhaka() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dhaka" });
}

// "2026-12-25" → Date at midnight UTC
export function toDate(ymd: string) {
  return new Date(`${ymd}T00:00:00.000Z`);
}

// Date → "2026-12-25"
export function toYmd(date: Date) {
  return date.toISOString().slice(0, 10);
}

// 25 Dec to 27 Dec = 3 days (both the first and the last day count)
export function countDays(start: Date, end: Date) {
  return Math.round((end.getTime() - start.getTime()) / DAY_MS) + 1;
}
