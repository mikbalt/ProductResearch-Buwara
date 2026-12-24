/**
 * Reads a number the way Indonesians write it: "25.000" is twenty-five thousand,
 * "25,5" is twenty-five and a half. Returns null for anything else, such as
 * "25.5", so that a price is never silently saved as a different one.
 */
export function parseNumber(text: string) {
  const trimmed = text.trim();
  if (!/^-?(\d{1,3}(\.\d{3})+|\d+)(,\d+)?$/.test(trimmed)) return null;
  return Number(trimmed.replaceAll(".", "").replace(",", "."));
}

/** The matching output format. */
export const formatNumber = new Intl.NumberFormat("id-ID", { maximumFractionDigits: 2 }).format;
