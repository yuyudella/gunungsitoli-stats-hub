import { toast } from "sonner";

function download(filename: string, mime: string, content: BlobPart) {
  const blob = new Blob([content], { type: mime });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  URL.revokeObjectURL(url);
}

function escapeCSV(value: unknown): string {
  const s = value == null ? "" : String(value);
  if (/[",\n;]/.test(s)) return `"${s.replace(/"/g, '""')}"`;
  return s;
}

export interface ExportColumn<T> {
  header: string;
  value: (row: T) => string | number | null | undefined;
}

export function exportCSV<T>(name: string, cols: ExportColumn<T>[], rows: T[]) {
  try {
    const header = cols.map((c) => escapeCSV(c.header)).join(",");
    const body = rows
      .map((r) => cols.map((c) => escapeCSV(c.value(r))).join(","))
      .join("\n");
    download(`${name}-${new Date().toISOString().slice(0, 10)}.csv`, "text/csv;charset=utf-8", "\uFEFF" + header + "\n" + body);
    toast.success("Ekspor CSV berhasil.");
  } catch (e) {
    toast.error("Ekspor CSV gagal.", { description: (e as Error).message });
  }
}

/** Excel-compatible: same CSV with .xls extension via SpreadsheetML fallback → use HTML table trick. */
export function exportExcel<T>(name: string, cols: ExportColumn<T>[], rows: T[]) {
  try {
    const th = cols.map((c) => `<th>${escapeHtml(c.header)}</th>`).join("");
    const tr = rows
      .map(
        (r) =>
          "<tr>" +
          cols.map((c) => `<td>${escapeHtml(String(c.value(r) ?? ""))}</td>`).join("") +
          "</tr>",
      )
      .join("");
    const html =
      `<html xmlns:x="urn:schemas-microsoft-com:office:excel"><head><meta charset="utf-8"/></head><body>` +
      `<table border="1"><thead><tr>${th}</tr></thead><tbody>${tr}</tbody></table></body></html>`;
    download(
      `${name}-${new Date().toISOString().slice(0, 10)}.xls`,
      "application/vnd.ms-excel",
      html,
    );
    toast.success("Ekspor Excel berhasil.");
  } catch (e) {
    toast.error("Ekspor Excel gagal.", { description: (e as Error).message });
  }
}

export function printPage() {
  window.print();
}

/** Print-to-PDF uses the browser's print dialog. */
export function exportPDF() {
  toast.info("Gunakan opsi 'Simpan sebagai PDF' pada dialog cetak.");
  setTimeout(() => window.print(), 200);
}

function escapeHtml(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}