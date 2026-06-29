import { createServerFn } from "@tanstack/react-start";

export interface DashboardKegiatan {
  id: string;
  nama: string;
  status: string;
  status_raw: string | null;
  target: number;
  realisasi: number;
  persentase: number;
  has_target: boolean;
  tanggal_mulai: string | null;
  deadline: string | null;
  penanggung_jawab: string;
  jumlah_wilayah: number;
  jumlah_petugas: number;
  last_update: string | null;
  tahun: number | null;
  level_wilayah: string;
  wilayah_names: string[];
  petugas_names: string[];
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
    levelWilayah: string[];
    wilayah: string[];
    petugas: string[];
  };
}

/** Auto status — dihitung dari data, bukan dari input spreadsheet */
export function computeKegiatanStatus(args: {
  target: number;
  realisasi: number;
  tanggal_mulai: string | null;
  deadline: string | null;
}): "Perencanaan" | "Berjalan" | "Monitoring" | "Terlambat" | "Selesai" {
  const { target, realisasi, tanggal_mulai, deadline } = args;
  const now = Date.now();
  const mulai = tanggal_mulai ? new Date(tanggal_mulai).getTime() : null;
  const akhir = deadline ? new Date(deadline).getTime() : null;
  if (target > 0 && realisasi >= target) return "Selesai";
  if (akhir != null && akhir < now && (target === 0 || realisasi < target)) return "Terlambat";
  if (mulai != null && mulai > now) return "Perencanaan";
  if (realisasi > 0) return "Berjalan";
  if (mulai != null && mulai <= now) return "Monitoring";
  return "Perencanaan";
}

function statusBucket(s: string): "berjalan" | "selesai" | "terlambat" | "lain" {
  const n = s.toLowerCase();
  if (n === "selesai") return "selesai";
  if (n === "terlambat") return "terlambat";
  if (n === "berjalan" || n === "monitoring") return "berjalan";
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
  const wMap = new Map<string, { count: number; totalReal: number; names: string[] }>();
  for (const w of wilayah ?? []) {
    const cur = wMap.get(w.spreadsheet_id) ?? { count: 0, totalReal: 0, names: [] };
    cur.count++;
    cur.totalReal += Number(w.realisasi ?? 0);
    const nm = (w.nama_wilayah ?? "").trim();
    if (nm) cur.names.push(nm);
    wMap.set(w.spreadsheet_id, cur);
  }
  const pMap = new Map<string, { count: number; names: Set<string> }>();
  for (const p of petugas ?? []) {
    const cur = pMap.get(p.spreadsheet_id) ?? { count: 0, names: new Set<string>() };
    const nm = (p.nama_petugas ?? "").trim();
    if (nm) cur.names.add(nm);
    cur.count++;
    pMap.set(p.spreadsheet_id, cur);
  }

  const list: DashboardKegiatan[] = (kegiatan ?? [])
    .filter((k) => sMap.has(k.spreadsheet_id))
    .map((k) => {
      const ss = sMap.get(k.spreadsheet_id)!;
      const w = wMap.get(k.spreadsheet_id);
      const p = pMap.get(k.spreadsheet_id);
      const target = Number(k.target ?? 0);
      const realisasi = w?.totalReal ?? 0;
      const persentase = target > 0 ? Math.min(100, Math.round((realisasi / target) * 100)) : 0;
      const status = computeKegiatanStatus({
        target, realisasi,
        tanggal_mulai: k.tanggal_mulai, deadline: k.deadline,
      });
      return {
        id: k.spreadsheet_id,
        nama: k.nama ?? ss.name,
        status,
        status_raw: k.status ?? null,
        target,
        realisasi,
        persentase,
        has_target: target > 0,
        tanggal_mulai: k.tanggal_mulai,
        deadline: k.deadline,
        penanggung_jawab: k.penanggung_jawab ?? "—",
        jumlah_wilayah: w?.count ?? 0,
        jumlah_petugas: p?.names.size ?? 0,
        last_update: k.last_update,
        tahun: k.tahun,
        level_wilayah: (k as { level_wilayah?: string | null }).level_wilayah?.trim() || "Wilayah",
        wilayah_names: w?.names ?? [],
        petugas_names: Array.from(p?.names ?? []),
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
    levelWilayah: Array.from(new Set(list.map((k) => k.level_wilayah).filter(Boolean))).sort(),
    wilayah: Array.from(new Set((wilayah ?? []).map((w) => (w.nama_wilayah ?? "").trim()).filter(Boolean))).sort(),
    petugas: Array.from(new Set((petugas ?? []).map((p) => (p.nama_petugas ?? "").trim()).filter(Boolean))).sort(),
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
      const status = computeKegiatanStatus({
        target, realisasi,
        tanggal_mulai: keg.tanggal_mulai, deadline: keg.deadline,
      });
      kegiatan = {
        id: ss.id,
        nama: keg.nama ?? ss.name,
        status,
        status_raw: keg.status ?? null,
        target,
        realisasi,
        persentase,
        has_target: target > 0,
        tanggal_mulai: keg.tanggal_mulai,
        deadline: keg.deadline,
        penanggung_jawab: keg.penanggung_jawab ?? "—",
        jumlah_wilayah: (wilayah ?? []).length,
        jumlah_petugas: (petugas ?? []).length,
        last_update: keg.last_update,
        tahun: keg.tahun,
        level_wilayah: (keg as { level_wilayah?: string | null }).level_wilayah?.trim() || "Wilayah",
        wilayah_names: (wilayah ?? []).map((w) => (w.nama_wilayah ?? "").trim()).filter(Boolean),
        petugas_names: Array.from(new Set((petugas ?? []).map((p) => (p.nama_petugas ?? "").trim()).filter(Boolean))),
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