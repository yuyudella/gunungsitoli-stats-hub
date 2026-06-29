import type { SheetGrid } from "./sheets.server";

function norm(s: string): string {
  return s.toLowerCase().replace(/[\s_\-./]+/g, "").trim();
}

function buildHeaderIndex(headerRow: string[]): Map<string, number> {
  const m = new Map<string, number>();
  headerRow.forEach((h, i) => {
    if (h != null) m.set(norm(String(h)), i);
  });
  return m;
}

function pick(row: string[], idx: Map<string, number>, aliases: string[]): string | null {
  for (const a of aliases) {
    const i = idx.get(norm(a));
    if (i !== undefined) {
      const v = row[i];
      if (v !== undefined && v !== null && String(v).trim() !== "") return String(v).trim();
    }
  }
  return null;
}

function toNumber(v: string | null): number | null {
  if (v === null) return null;
  const cleaned = v.replace(/\./g, "").replace(/,/g, ".").replace(/[^\d.\-]/g, "");
  if (!cleaned) return null;
  const n = Number(cleaned);
  return Number.isFinite(n) ? n : null;
}

function toPercent(v: string | null): number | null {
  if (v === null) return null;
  const n = toNumber(v.replace("%", ""));
  if (n === null) return null;
  // If looks like 0..1, convert to percent
  return n <= 1 && v.includes(".") ? n * 100 : n;
}

function toDate(v: string | null): string | null {
  if (!v) return null;
  // Try ISO first
  const isoTry = new Date(v);
  if (!isNaN(isoTry.getTime())) return isoTry.toISOString();
  // DD/MM/YYYY or DD-MM-YYYY
  const m = v.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{2,4})/);
  if (m) {
    const d = parseInt(m[1], 10);
    const mo = parseInt(m[2], 10) - 1;
    let y = parseInt(m[3], 10);
    if (y < 100) y += 2000;
    const dt = new Date(Date.UTC(y, mo, d));
    if (!isNaN(dt.getTime())) return dt.toISOString();
  }
  return null;
}

function toYear(v: string | null): number | null {
  const n = toNumber(v);
  if (n === null) return null;
  const y = Math.round(n);
  return y > 1900 && y < 3000 ? y : null;
}

/* ============ INFORMASI_KEGIATAN (key-value or single row) ============ */

export interface ParsedKegiatan {
  nama: string | null;
  tahun: number | null;
  tanggal_mulai: string | null;
  deadline: string | null;
  penanggung_jawab: string | null;
  status: string | null;
  level_wilayah: string | null;
  target: number | null;
  last_update: string | null;
  keterangan: string | null;
}

const K_ALIASES = {
  nama: ["nama_kegiatan", "nama kegiatan", "kegiatan", "nama survey", "nama survei"],
  tahun: ["tahun"],
  tanggal_mulai: ["tanggal_mulai", "tanggal mulai", "mulai", "start"],
  deadline: ["deadline", "tanggal selesai", "tanggal akhir", "batas waktu"],
  penanggung_jawab: ["penanggung_jawab", "penanggung jawab", "pj", "pic"],
  status: ["status", "status_kegiatan", "status kegiatan"],
  level_wilayah: ["level_wilayah", "level wilayah"],
  target: ["total_target", "total target", "target kegiatan", "target", "target sampel", "target responden"],
  last_update: ["last_sync", "last sync", "waktu sinkron", "tanggal update", "update terakhir", "last update", "diperbarui"],
  keterangan: ["keterangan", "catatan", "note"],
};

export function parseInformasiKegiatan(grid: SheetGrid): ParsedKegiatan {
  const empty: ParsedKegiatan = {
    nama: null, tahun: null, tanggal_mulai: null, deadline: null,
    penanggung_jawab: null, status: null, level_wilayah: null, target: null, last_update: null, keterangan: null,
  };
  if (!grid || grid.length === 0) return empty;

  const tableHeader = grid[0] ?? [];
  const tableRow = grid[1] ?? [];
  const idx = buildHeaderIndex(tableHeader.map((x) => String(x ?? "")));

  // Detect whether row 0 is a real table header by counting known aliases
  const KNOWN_ALIASES = new Set([
    ...K_ALIASES.nama, ...K_ALIASES.tahun, ...K_ALIASES.tanggal_mulai,
    ...K_ALIASES.deadline, ...K_ALIASES.penanggung_jawab, ...K_ALIASES.status,
    ...K_ALIASES.target, ...K_ALIASES.last_update, ...K_ALIASES.keterangan,
    ...K_ALIASES.level_wilayah,
  ].map(norm));
  const headerHits = tableHeader.filter((h) => KNOWN_ALIASES.has(norm(String(h ?? "")))).length;
  const isTable = headerHits >= 2;

  // Heuristic: detect key-value layout (col 0 = label, col 1 = value)
  const kv: Record<string, string> = {};
  let kvHits = 0;
  for (const row of grid) {
    if (!row || row.length < 2) continue;
    const k = String(row[0] ?? "").trim();
    const v = String(row[1] ?? "").trim();
    if (!k) continue;
    // Skip the table header row (index 0) so key-value heuristic
    // doesn't use header labels as values (e.g. nama_kegiatan -> "tahun")
    if (isTable && row === grid[0]) continue;
    kv[norm(k)] = v;
    kvHits++;
  }

  function get(aliases: string[]): string | null {
    for (const a of aliases) {
      const v = kv[norm(a)];
      if (v) return v;
    }
    const tableVal = pick(tableRow.map((x) => String(x ?? "")), idx, aliases);
    return tableVal;
  }

  return {
    nama: get(K_ALIASES.nama),
    tahun: toYear(get(K_ALIASES.tahun)),
    tanggal_mulai: toDate(get(K_ALIASES.tanggal_mulai)),
    deadline: toDate(get(K_ALIASES.deadline)),
    penanggung_jawab: get(K_ALIASES.penanggung_jawab),
    status: get(K_ALIASES.status),
    level_wilayah: get(K_ALIASES.level_wilayah),
    target: toNumber(get(K_ALIASES.target)),
    last_update: toDate(get(K_ALIASES.last_update)),
    keterangan: get(K_ALIASES.keterangan),
  };
}

/* ============ PROGRESS_WILAYAH ============ */

export interface ParsedWilayah {
  nama_wilayah: string | null;
  target: number | null;
  realisasi: number | null;
  persentase: number | null;
  status: string | null;
  last_update: string | null;
  keterangan: string | null;
}

const W_ALIASES = {
  nama: ["nama_wilayah", "nama wilayah", "wilayah", "kecamatan", "desa"],
  target: ["target", "target sampel"],
  realisasi: ["realisasi", "sampel masuk", "response", "tercapai"],
  persentase: ["persentase", "persen", "progress", "%"],
  status: ["status"],
  last_update: ["last_update", "tanggal update", "update terakhir", "last update"],
  keterangan: ["keterangan", "catatan"],
};

export function parseProgressWilayah(grid: SheetGrid): ParsedWilayah[] {
  if (!grid || grid.length < 2) return [];
  const header = grid[0].map((x) => String(x ?? ""));
  const idx = buildHeaderIndex(header);
  const out: ParsedWilayah[] = [];
  for (let r = 1; r < grid.length; r++) {
    const row = grid[r].map((x) => String(x ?? ""));
    const nama = pick(row, idx, W_ALIASES.nama);
    if (!nama) continue;
    out.push({
      nama_wilayah: nama,
      target: toNumber(pick(row, idx, W_ALIASES.target)),
      realisasi: toNumber(pick(row, idx, W_ALIASES.realisasi)),
      persentase: toPercent(pick(row, idx, W_ALIASES.persentase)),
      status: pick(row, idx, W_ALIASES.status),
      last_update: toDate(pick(row, idx, W_ALIASES.last_update)),
      keterangan: pick(row, idx, W_ALIASES.keterangan),
    });
  }
  return out;
}

/* ============ PROGRESS_PETUGAS ============ */

export interface ParsedPetugas {
  nama_petugas: string | null;
  wilayah_tugas: string | null;
  target: number | null;
  realisasi: number | null;
  persentase: number | null;
  status: string | null;
  tanggal_update: string | null;
  no_hp: string | null;
  keterangan: string | null;
}

const P_ALIASES = {
  nama: ["nama_petugas", "nama petugas", "petugas", "nama"],
  wilayah: ["wilayah_tugas", "wilayah tugas", "wilayah", "kecamatan", "lokasi"],
  target: ["target", "target sampel"],
  realisasi: ["realisasi", "sampel masuk", "response"],
  persentase: ["persentase", "persen", "progress", "%"],
  status: ["status"],
  last_update: ["tanggal_update", "tanggal update", "update terakhir", "last update", "last_update"],
  no_hp: ["nomor_hp", "nomor hp", "no_hp", "no hp", "telepon", "phone", "hp"],
  keterangan: ["keterangan", "catatan"],
};

export function parseProgressPetugas(grid: SheetGrid): ParsedPetugas[] {
  if (!grid || grid.length < 2) return [];
  const header = grid[0].map((x) => String(x ?? ""));
  const idx = buildHeaderIndex(header);
  const out: ParsedPetugas[] = [];
  for (let r = 1; r < grid.length; r++) {
    const row = grid[r].map((x) => String(x ?? ""));
    const nama = pick(row, idx, P_ALIASES.nama);
    if (!nama) continue;
    out.push({
      nama_petugas: nama,
      wilayah_tugas: pick(row, idx, P_ALIASES.wilayah),
      target: toNumber(pick(row, idx, P_ALIASES.target)),
      realisasi: toNumber(pick(row, idx, P_ALIASES.realisasi)),
      persentase: toPercent(pick(row, idx, P_ALIASES.persentase)),
      status: pick(row, idx, P_ALIASES.status),
      tanggal_update: toDate(pick(row, idx, P_ALIASES.last_update)),
      no_hp: pick(row, idx, P_ALIASES.no_hp),
      keterangan: pick(row, idx, P_ALIASES.keterangan),
    });
  }
  return out;
}