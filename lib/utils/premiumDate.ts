// Tanggal premium. Backend memakai UTC (ISO 8601); tampilan dan pilihan tanggal
// memakai zona Asia/Jakarta.
const TZ = "Asia/Jakarta";

const jakartaParts = (date: Date) => {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: TZ,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(date);
  const get = (type: string) =>
    Number(parts.find((part) => part.type === type)?.value);
  return { y: get("year"), m: get("month"), d: get("day") };
};

const pad = (n: number) => String(n).padStart(2, "0");

// "2026-12-31" -> akhir hari itu di Jakarta, dalam ISO 8601 dengan offset.
export const endOfDayJakartaIso = (dateKey: string) =>
  `${dateKey}T23:59:59+07:00`;

// Tanggal (YYYY-MM-DD, Jakarta) hari ini ditambah 1 bulan atau 1 tahun.
// Tanggal akhir bulan dipotong (31 Jan + 1 bulan = 28/29 Feb).
export const addFromTodayJakarta = (kind: "monthly" | "yearly"): string => {
  const { y, m, d } = jakartaParts(new Date());
  const monthIndex = m - 1 + (kind === "monthly" ? 1 : 12);
  const targetYear = y + Math.floor(monthIndex / 12);
  const targetMonth = ((monthIndex % 12) + 12) % 12;
  const lastDay = new Date(Date.UTC(targetYear, targetMonth + 1, 0)).getUTCDate();
  return `${targetYear}-${pad(targetMonth + 1)}-${pad(Math.min(d, lastDay))}`;
};

export const todayJakartaKey = (): string => {
  const { y, m, d } = jakartaParts(new Date());
  return `${y}-${pad(m)}-${pad(d)}`;
};

export const isPremiumActive = (iso?: string | null): boolean => {
  if (!iso) return false;
  const time = new Date(iso).getTime();
  return Number.isFinite(time) && time > Date.now();
};

export const formatJakartaDate = (iso?: string | null): string => {
  if (!iso) return "-";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "-";
  return new Intl.DateTimeFormat("id-ID", {
    timeZone: TZ,
    day: "numeric",
    month: "short",
    year: "numeric",
  }).format(date);
};

// Untuk mengisi <input type="date"> dari nilai premium_until yang ada.
export const toJakartaDateKey = (iso?: string | null): string => {
  if (!iso) return "";
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  const { y, m, d } = jakartaParts(date);
  return `${y}-${pad(m)}-${pad(d)}`;
};
