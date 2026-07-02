import { createServerFn } from "@tanstack/react-start";
import { normalizeLevel } from "@/lib/level";
import { computeKegiatanStatus } from "@/lib/dashboard.functions";

export interface WilayahKegiatanItem {
  id: string;
  nama: string;
  progres: number;
  status: "Belum Dimulai" | "Berjalan" | "Selesai" | "Terlambat";
  sync_status: "berhasil" | "gagal" | "belum" | null;
  sync_last: string | null;
}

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
  kegiatan_detail: WilayahKegiatanItem[];
}

export const getWilayahAggregate = createServerFn({ method: "GET" }).handler(
  async (): Promise<WilayahAggregate[]> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: spreadsheets }, { data: rows }, { data: kegList }, { data: petugas }, { data: syncLogs }] = await Promise.all([
      supabaseAdmin.from("spreadsheets").select("id").neq("status", "archived"),
      supabaseAdmin.from("progress_wilayah").select("spreadsheet_id,nama_wilayah,target,realisasi,last_update"),
      supabaseAdmin.from("kegiatan").select("spreadsheet_id,level_wilayah,nama,deadline"),
      supabaseAdmin.from("progress_petugas").select("spreadsheet_id,nama_petugas,wilayah_tugas"),
      supabaseAdmin.from("sync_logs").select("spreadsheet_id,status,waktu").order("waktu", { ascending: false }),
    ]);
    const active = new Set((spreadsheets ?? []).map((s) => s.id));
    const levelMap = new Map<string, string>(
      (kegList ?? []).map((k) => [k.spreadsheet_id, normalizeLevel(k.level_wilayah)]),
    );
    const namaKegMap = new Map<string, string>(
      (kegList ?? []).map((k) => [k.spreadsheet_id, k.nama ?? ""]),
    );
    const deadlineMap = new Map<string, string | null>(
      (kegList ?? []).map((k) => [k.spreadsheet_id, k.deadline ?? null]),
    );
    // latest sync per spreadsheet
    const syncMap = new Map<string, { status: string; waktu: string }>();
    for (const s of syncLogs ?? []) {
      if (!s.spreadsheet_id || !s.waktu) continue;
      if (!syncMap.has(s.spreadsheet_id)) syncMap.set(s.spreadsheet_id, { status: s.status ?? "", waktu: s.waktu });
    }
    const map = new Map<string, WilayahAggregate & { _petugas: Set<string>; _kegiatan: Set<string>; _keg: Map<string, WilayahKegiatanItem> }>();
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
        kegiatan_detail: [],
        _petugas: new Set<string>(),
        _kegiatan: new Set<string>(),
        _keg: new Map<string, WilayahKegiatanItem>(),
      };
      const tw = Number(r.target ?? 0);
      const rw = Number(r.realisasi ?? 0);
      cur.target += tw;
      cur.realisasi += rw;
      cur.jumlah_kegiatan += 1;
      const kn = namaKegMap.get(r.spreadsheet_id);
      if (kn) cur._kegiatan.add(kn);
      // per-kegiatan detail untuk drawer
      const progK = tw > 0 ? Math.min(100, Math.round((rw / tw) * 100)) : 0;
      const sync = syncMap.get(r.spreadsheet_id);
      const syncStatus: WilayahKegiatanItem["sync_status"] = !sync
        ? "belum"
        : sync.status?.toLowerCase() === "success" || sync.status?.toLowerCase() === "berhasil"
          ? "berhasil"
          : "gagal";
      cur._keg.set(r.spreadsheet_id, {
        id: r.spreadsheet_id,
        nama: kn || r.spreadsheet_id,
        progres: progK,
        status: computeKegiatanStatus({ persentase: progK, deadline: deadlineMap.get(r.spreadsheet_id) ?? null }),
        sync_status: syncStatus,
        sync_last: sync?.waktu ?? null,
      });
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
          kegiatan_detail: Array.from(w._keg.values()).sort((a, b) => a.nama.localeCompare(b.nama)),
        };
      })
      .sort((a, b) => a.nama.localeCompare(b.nama));
  },
);