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

// The last `count` months in Bangladesh, oldest first.
// lastMonths(3) in December 2026 → ["2026-10", "2026-11", "2026-12"]
export function lastMonths(count: number) {
  const [year, month] = todayInDhaka().split("-").map(Number) as [number, number];
  const months: string[] = [];
  for (let i = count - 1; i >= 0; i--) {
    // Date.UTC handles going back past January: month -1 becomes December of the year before
    months.push(new Date(Date.UTC(year, month - 1 - i, 1)).toISOString().slice(0, 7));
  }
  return months;
}

// 25 Dec to 27 Dec = 3 days (both the first and the last day count)
export function countDays(start: Date, end: Date) {
  return Math.round((end.getTime() - start.getTime()) / DAY_MS) + 1;
}
