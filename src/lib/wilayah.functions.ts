import { createServerFn } from "@tanstack/react-start";
import { normalizeLevel } from "@/lib/level";

export interface WilayahAggregate {
  nama: string;
  level: string;
  target: number;
  realisasi: number;
  progres: number;
  jumlah_kegiatan: number;
  jumlah_petugas: number;
  status: "Selesai" | "Berjalan" | "Belum Dimulai";
  last_update: string | null;
  petugas_names: string[];
  kegiatan_names: string[];
}

export const getWilayahAggregate = createServerFn({ method: "GET" }).handler(
  async (): Promise<WilayahAggregate[]> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: spreadsheets }, { data: rows }, { data: kegList }, { data: petugas }] = await Promise.all([
      supabaseAdmin.from("spreadsheets").select("id").neq("status", "archived"),
      supabaseAdmin.from("progress_wilayah").select("spreadsheet_id,nama_wilayah,target,realisasi,last_update"),
      supabaseAdmin.from("kegiatan").select("spreadsheet_id,level_wilayah,nama_kegiatan"),
      supabaseAdmin.from("progress_petugas").select("spreadsheet_id,nama_petugas,wilayah_tugas"),
    ]);
    const active = new Set((spreadsheets ?? []).map((s) => s.id));
    const levelMap = new Map<string, string>(
      (kegList ?? []).map((k) => [k.spreadsheet_id, normalizeLevel(k.level_wilayah)]),
    );
    const namaKegMap = new Map<string, string>(
      (kegList ?? []).map((k) => [k.spreadsheet_id, (k as { nama_kegiatan?: string }).nama_kegiatan ?? ""]),
    );
    const map = new Map<string, WilayahAggregate & { _petugas: Set<string>; _kegiatan: Set<string> }>();
    for (const r of rows ?? []) {
      if (!active.has(r.spreadsheet_id)) continue;
      const nama = (r.nama_wilayah ?? "").trim();
      if (!nama) continue;
      const level = levelMap.get(r.spreadsheet_id) ?? "Wilayah";
      const key = `${level}::${nama}`;
      const cur = map.get(key) ?? {
        nama, level, target: 0, realisasi: 0, progres: 0,
        jumlah_kegiatan: 0, jumlah_petugas: 0,
        status: "Belum Dimulai" as const, last_update: null,
        petugas_names: [], kegiatan_names: [],
        _petugas: new Set<string>(),
        _kegiatan: new Set<string>(),
      };
      cur.target += Number(r.target ?? 0);
      cur.realisasi += Number(r.realisasi ?? 0);
      cur.jumlah_kegiatan += 1;
      const kn = namaKegMap.get(r.spreadsheet_id);
      if (kn) cur._kegiatan.add(kn);
      if (r.last_update) {
        const t = new Date(r.last_update).getTime();
        if (!cur.last_update || t > new Date(cur.last_update).getTime()) cur.last_update = r.last_update;
      }
      map.set(key, cur);
    }
    // Petugas per wilayah (string match terhadap wilayah_tugas)
    for (const p of petugas ?? []) {
      if (!active.has(p.spreadsheet_id)) continue;
      const nm = (p.nama_petugas ?? "").trim();
      const wt = (p.wilayah_tugas ?? "").trim();
      if (!nm || !wt) continue;
      for (const cur of map.values()) {
        if (wt.toLowerCase().includes(cur.nama.toLowerCase())) cur._petugas.add(nm);
      }
    }
    return Array.from(map.values())
      .map((w) => {
        const progres = w.target > 0 ? Math.min(100, Math.round((w.realisasi / w.target) * 100)) : 0;
        const status: WilayahAggregate["status"] =
          progres >= 100 ? "Selesai" : progres > 0 ? "Berjalan" : "Belum Dimulai";
        return {
          nama: w.nama, level: w.level, target: w.target, realisasi: w.realisasi,
          progres, jumlah_kegiatan: w.jumlah_kegiatan,
          jumlah_petugas: w._petugas.size, status, last_update: w.last_update,
          petugas_names: Array.from(w._petugas).sort((a, b) => a.localeCompare(b)),
          kegiatan_names: Array.from(w._kegiatan).sort((a, b) => a.localeCompare(b)),
        };
      })
      .sort((a, b) => a.nama.localeCompare(b.nama));
  },
);