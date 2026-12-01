/**
 * Formats a numeric amount in VND with dot thousand separators, e.g. 150.000đ.
 */
export function formatVND(amount: number): string {
  const rounded = Math.round(Math.abs(amount));
  const formatted = rounded.toString().replace(/\B(?=(\d{3})+(?!\d))/g, ".");
  return `${amount < 0 ? "-" : ""}${formatted}đ`;
}

/**
 * Formats an amount compactly for 7-column calendar cells, e.g. 150k or 1,5tr.
 */
export function formatCompactVND(amount: number): string {
  const abs = Math.abs(amount);
  if (abs >= 1_000_000) {
    const m = abs / 1_000_000;
    const str = Number.isInteger(m)
      ? m.toString()
      : m.toFixed(1).replace(".", ",");
    return `${str}tr`;
  }
  if (abs >= 1_000) {
    return `${Math.round(abs / 1_000)}k`;
  }
  return `${Math.round(abs)}`;
}

/**
 * Formats raw digit input into dot-separated thousands for live input display.
 */
export function formatAmountInput(raw: string): string {
  const digits = raw.replace(/\D/g, "");
  if (!digits) return "";
  return digits.replace(/\B(?=(\d{3})+(?!\d))/g, ".");
}

/**
 * Parses a dot-formatted amount string into a positive number, or null if empty/zero.
 */
export function parseAmountInput(formatted: string): number | null {
  const digits = formatted.replace(/\D/g, "");
  if (!digits) return null;
  const num = Number(digits);
  return Number.isFinite(num) && num > 0 ? num : null;
}

/**
 * Extracts the storage object path within the `receipts` bucket from a public URL.
 */
export function extractReceiptStoragePath(imageUrl: string): string | null {
  const marker = "/storage/v1/object/public/receipts/";
  const idx = imageUrl.indexOf(marker);
  if (idx === -1) return null;
  const path = imageUrl.slice(idx + marker.length).split("?")[0];
  return path ? decodeURIComponent(path) : null;
}

const WEEKDAY_VI = ["CN", "Thứ 2", "Thứ 3", "Thứ 4", "Thứ 5", "Thứ 6", "Thứ 7"];

/**
 * Formats a YYYY-MM-DD string (or Date) deterministically as `30/11/2026 (Thứ 2)`.
 */
export function formatDateWithWeekday(dateInput: Date | string): string {
  const d =
    typeof dateInput === "string" ? parseLocalYmd(dateInput) : dateInput;
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yyyy = d.getFullYear();
  const wd = WEEKDAY_VI[d.getDay()];
  return `${dd}/${mm}/${yyyy} (${wd})`;
}

/**
 * Converts a Date to local `YYYY-MM-DD`.
 */
export function toLocalYmd(d: Date): string {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const dd = String(d.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

/**
 * Parses `YYYY-MM-DD` into a local Date at noon to avoid timezone day shifts.
 */
export function parseLocalYmd(ymd: string): Date {
  const [y, m, d] = ymd.split("-").map(Number);
  return new Date(y, (m || 1) - 1, d || 1, 12, 0, 0, 0);
}
