import { createServerFn } from "@tanstack/react-start";

export interface WilayahAggregate {
  nama: string;
  target: number;
  realisasi: number;
  progres: number;
  jumlah_kegiatan: number;
}

export const getWilayahAggregate = createServerFn({ method: "GET" }).handler(
  async (): Promise<WilayahAggregate[]> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: spreadsheets }, { data: rows }] = await Promise.all([
      supabaseAdmin.from("spreadsheets").select("id").neq("status", "archived"),
      supabaseAdmin.from("progress_wilayah").select("spreadsheet_id,nama_wilayah,target,realisasi"),
    ]);
    const active = new Set((spreadsheets ?? []).map((s) => s.id));
    const map = new Map<string, WilayahAggregate>();
    for (const r of rows ?? []) {
      if (!active.has(r.spreadsheet_id)) continue;
      const nama = (r.nama_wilayah ?? "").trim();
      if (!nama) continue;
      const cur = map.get(nama) ?? { nama, target: 0, realisasi: 0, progres: 0, jumlah_kegiatan: 0 };
      cur.target += Number(r.target ?? 0);
      cur.realisasi += Number(r.realisasi ?? 0);
      cur.jumlah_kegiatan += 1;
      map.set(nama, cur);
    }
    return Array.from(map.values())
      .map((w) => ({
        ...w,
        progres: w.target > 0 ? Math.min(100, Math.round((w.realisasi / w.target) * 100)) : 0,
      }))
      .sort((a, b) => a.nama.localeCompare(b.nama));
  },
);