import { createServerFn } from "@tanstack/react-start";

export interface DashboardKegiatan {
  id: string;
  nama: string;
  status: string;
  target: number;
  realisasi: number;
  persentase: number;
  deadline: string | null;
  penanggung_jawab: string;
  jumlah_wilayah: number;
  jumlah_petugas: number;
  last_update: string | null;
  tahun: number | null;
}

export interface DashboardData {
  kpi: {
    total: number;
    berjalan: number;
    selesai: number;
    terlambat: number;
    jumlahPetugas: number;
    jumlahWilayah: number;
    syncTerakhir: string | null;
  };
  kegiatan: DashboardKegiatan[];
  facets: {
    tahun: number[];
    status: string[];
    penanggungJawab: string[];
  };
}

function statusBucket(s: string | null | undefined): "berjalan" | "selesai" | "terlambat" | "lain" {
  const n = (s ?? "").toLowerCase();
  if (n.includes("selesai")) return "selesai";
  if (n.includes("terlambat")) return "terlambat";
  if (n.includes("jalan") || n.includes("proses") || n.includes("aktif")) return "berjalan";
  return "lain";
}

export const getDashboardData = createServerFn({ method: "GET" }).handler(async (): Promise<DashboardData> => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const [{ data: spreadsheets }, { data: kegiatan }, { data: wilayah }, { data: petugas }, { data: state }] = await Promise.all([
    supabaseAdmin.from("spreadsheets").select("id,name,status").neq("status", "archived"),
    supabaseAdmin.from("kegiatan").select("*"),
    supabaseAdmin.from("progress_wilayah").select("spreadsheet_id,nama_wilayah,realisasi"),
    supabaseAdmin.from("progress_petugas").select("spreadsheet_id,nama_petugas"),
    supabaseAdmin.from("sync_state").select("last_run_at").eq("id", 1).maybeSingle(),
  ]);

  const sMap = new Map((spreadsheets ?? []).map((s) => [s.id, s]));
  const wMap = new Map<string, { count: number; totalReal: number }>();
  for (const w of wilayah ?? []) {
    const cur = wMap.get(w.spreadsheet_id) ?? { count: 0, totalReal: 0 };
    cur.count++;
    cur.totalReal += Number(w.realisasi ?? 0);
    wMap.set(w.spreadsheet_id, cur);
  }
  const pMap = new Map<string, number>();
  for (const p of petugas ?? []) {
    pMap.set(p.spreadsheet_id, (pMap.get(p.spreadsheet_id) ?? 0) + 1);
  }

  const list: DashboardKegiatan[] = (kegiatan ?? [])
    .filter((k) => sMap.has(k.spreadsheet_id))
    .map((k) => {
      const ss = sMap.get(k.spreadsheet_id)!;
      const w = wMap.get(k.spreadsheet_id);
      const target = Number(k.target ?? 0);
      const realisasi = w?.totalReal ?? 0;
      const persentase = target > 0 ? Math.min(100, Math.round((realisasi / target) * 100)) : 0;
      return {
        id: k.spreadsheet_id,
        nama: k.nama ?? ss.name,
        status: k.status ?? "Belum Diketahui",
        target,
        realisasi,
        persentase,
        deadline: k.deadline,
        penanggung_jawab: k.penanggung_jawab ?? "—",
        jumlah_wilayah: w?.count ?? 0,
        jumlah_petugas: pMap.get(k.spreadsheet_id) ?? 0,
        last_update: k.last_update,
        tahun: k.tahun,
      };
    });

  const buckets = list.map((k) => statusBucket(k.status));
  const kpi = {
    total: list.length,
    berjalan: buckets.filter((b) => b === "berjalan").length,
    selesai: buckets.filter((b) => b === "selesai").length,
    terlambat: buckets.filter((b) => b === "terlambat").length,
    jumlahPetugas: new Set((petugas ?? []).map((p) => (p.nama_petugas ?? "").toLowerCase()).filter(Boolean)).size,
    jumlahWilayah: new Set((wilayah ?? []).map((w) => (w.nama_wilayah ?? "").toLowerCase()).filter(Boolean)).size,
    syncTerakhir: state?.last_run_at ?? null,
  };

  const facets = {
    tahun: Array.from(new Set(list.map((k) => k.tahun).filter((x): x is number => x != null))).sort((a, b) => b - a),
    status: Array.from(new Set(list.map((k) => k.status).filter(Boolean))).sort(),
    penanggungJawab: Array.from(new Set(list.map((k) => k.penanggung_jawab).filter((x) => x && x !== "—"))).sort(),
  };

  return { kpi, kegiatan: list, facets };
});

export interface KegiatanDetail {
  kegiatan: DashboardKegiatan | null;
  wilayah: Array<{
    nama_wilayah: string | null; target: number | null; realisasi: number | null;
    persentase: number | null; status: string | null; last_update: string | null; keterangan: string | null;
  }>;
  petugas: Array<{
    nama_petugas: string | null; wilayah_tugas: string | null; target: number | null; realisasi: number | null;
    persentase: number | null; status: string | null; tanggal_update: string | null; no_hp: string | null; keterangan: string | null;
  }>;
  syncHistory: Array<{ waktu: string; status: string; pesan_error: string | null; durasi_ms: number | null }>;
}

export const getKegiatanDetail = createServerFn({ method: "GET" })
  .inputValidator((d: { id: string }) => {
    if (!d?.id || typeof d.id !== "string") throw new Error("id wajib");
    return d;
  })
  .handler(async ({ data }): Promise<KegiatanDetail> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: ss }, { data: keg }, { data: wilayah }, { data: petugas }, { data: logs }] = await Promise.all([
      supabaseAdmin.from("spreadsheets").select("id,name,status").eq("id", data.id).maybeSingle(),
      supabaseAdmin.from("kegiatan").select("*").eq("spreadsheet_id", data.id).maybeSingle(),
      supabaseAdmin.from("progress_wilayah").select("*").eq("spreadsheet_id", data.id).order("nama_wilayah"),
      supabaseAdmin.from("progress_petugas").select("*").eq("spreadsheet_id", data.id).order("nama_petugas"),
      supabaseAdmin.from("sync_logs").select("waktu,status,pesan_error,durasi_ms").eq("spreadsheet_id", data.id).order("waktu", { ascending: false }).limit(20),
    ]);

    let kegiatan: DashboardKegiatan | null = null;
    if (ss && keg) {
      const target = Number(keg.target ?? 0);
      const realisasi = (wilayah ?? []).reduce((a, w) => a + Number(w.realisasi ?? 0), 0);
      const persentase = target > 0 ? Math.min(100, Math.round((realisasi / target) * 100)) : 0;
      kegiatan = {
        id: ss.id,
        nama: keg.nama ?? ss.name,
        status: keg.status ?? "Belum Diketahui",
        target,
        realisasi,
        persentase,
        deadline: keg.deadline,
        penanggung_jawab: keg.penanggung_jawab ?? "—",
        jumlah_wilayah: (wilayah ?? []).length,
        jumlah_petugas: (petugas ?? []).length,
        last_update: keg.last_update,
        tahun: keg.tahun,
      };
    }
    return {
      kegiatan,
      wilayah: wilayah ?? [],
      petugas: petugas ?? [],
      syncHistory: (logs ?? []).map((l) => ({
        waktu: l.waktu, status: l.status, pesan_error: l.pesan_error, durasi_ms: l.durasi_ms,
      })),
    };
  });