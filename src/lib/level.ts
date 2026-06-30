/** Normalisasi nilai level_wilayah agar tidak ada duplikasi case (Desa/desa/DESA). */
export function normalizeLevel(input: string | null | undefined): string {
  if (!input) return "Wilayah";
  const v = String(input).trim();
  if (!v) return "Wilayah";
  const up = v.toUpperCase();
  // Akronim umum tetap UPPERCASE
  if (["SLS", "RT", "RW", "BS", "KK"].includes(up)) return up;
  // Title case untuk lainnya (Desa, Kecamatan, Kelurahan, Kabupaten, Provinsi…)
  return v
    .toLowerCase()
    .split(/\s+/)
    .map((w) => (w ? w[0].toUpperCase() + w.slice(1) : w))
    .join(" ");
}