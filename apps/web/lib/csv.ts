// CSV helpers with formula-injection protection.
//
// A spreadsheet treats a cell beginning with = + - @ (or tab/CR) as a formula.
// If untrusted data (a user's name, a job title) starts with one of those, an
// exported CSV opened in Excel/Sheets can execute it. We neutralize that by
// prefixing a single quote, then apply normal CSV quoting for commas/quotes/newlines.

const FORMULA_LEAD = /^[=+\-@\t\r]/;

export function csvCell(value: unknown): string {
  if (value === null || value === undefined) return "";
  let s = String(value);
  if (FORMULA_LEAD.test(s)) s = `'${s}`;
  if (/[",\n\r]/.test(s)) s = `"${s.replace(/"/g, '""')}"`;
  return s;
}

/** Build a CSV string from a header row and an array of row arrays. */
export function toCsv(headers: string[], rows: unknown[][]): string {
  const lines = [headers.map(csvCell).join(","), ...rows.map((r) => r.map(csvCell).join(","))];
  return lines.join("\n");
}

/** Trigger a browser download of CSV content. */
export function downloadCsv(filename: string, content: string): void {
  const blob = new Blob([content], { type: "text/csv;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
