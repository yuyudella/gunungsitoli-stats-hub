import { createServerFn } from "@tanstack/react-start";
import { normalizeLevel } from "@/lib/level";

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
    wilayahSelesai: number;
    wilayahTerlambat: number;
    progressRata: number;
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
  persentase: number;
  deadline: string | null;
}): "Belum Dimulai" | "Berjalan" | "Selesai" | "Terlambat" {
  const { persentase, deadline } = args;
  const now = Date.now();
  const akhir = deadline ? new Date(deadline).getTime() : null;
  if (persentase >= 100) return "Selesai";
  if (akhir != null && akhir < now) return "Terlambat";
  if (persentase <= 0) return "Belum Dimulai";
  return "Berjalan";
}

function statusBucket(s: string): "berjalan" | "selesai" | "terlambat" | "lain" {
  const n = s.toLowerCase();
  if (n === "selesai") return "selesai";
  if (n === "terlambat") return "terlambat";
  if (n === "berjalan" || n === "sedang berjalan" || n === "monitoring") return "berjalan";
  return "lain";
}

export const getDashboardData = createServerFn({ method: "GET" }).handler(async (): Promise<DashboardData> => {
  const { supabaseAdmin } = await import("@/integrations/supabase/client.server");

  const [{ data: spreadsheets }, { data: kegiatan }, { data: wilayah }, { data: petugas }, { data: state }] = await Promise.all([
    supabaseAdmin.from("spreadsheets").select("id,name,status").neq("status", "archived"),
    supabaseAdmin.from("kegiatan").select("*"),
    supabaseAdmin.from("progress_wilayah").select("spreadsheet_id,nama_wilayah,target,realisasi"),
    supabaseAdmin.from("progress_petugas").select("spreadsheet_id,nama_petugas,target,realisasi"),
    supabaseAdmin.from("sync_state").select("last_run_at").eq("id", 1).maybeSingle(),
  ]);

  const sMap = new Map((spreadsheets ?? []).map((s) => [s.id, s]));
  const activeIds = new Set((spreadsheets ?? []).map((s) => s.id));
  const wilayahActive = (wilayah ?? []).filter((w) => activeIds.has(w.spreadsheet_id));
  const petugasActive = (petugas ?? []).filter((p) => activeIds.has(p.spreadsheet_id));
  const wMap = new Map<string, { count: number; totalReal: number; totalTarget: number; pctSum: number; pctCount: number; hasTarget: boolean; names: string[] }>();
  for (const w of wilayah ?? []) {
    const cur = wMap.get(w.spreadsheet_id) ?? { count: 0, totalReal: 0, totalTarget: 0, pctSum: 0, pctCount: 0, hasTarget: false, names: [] };
    cur.count++;
    const tw = Number(w.target ?? 0);
    const rw = Number(w.realisasi ?? 0);
    cur.totalReal += rw;
    cur.totalTarget += tw;
    if (tw > 0) {
      cur.hasTarget = true;
      cur.pctSum += Math.min(100, (rw / tw) * 100);
      cur.pctCount += 1;
    } else {
      // wilayah tanpa target dianggap 0% agar tetap menarik rata-rata ke bawah
      cur.pctCount += 1;
    }
    const nm = (w.nama_wilayah ?? "").trim();
    if (nm) cur.names.push(nm);
    wMap.set(w.spreadsheet_id, cur);
  }
  const pMap = new Map<string, { count: number; names: Set<string>; pctSum: number; pctCount: number }>();
  for (const p of petugas ?? []) {
    const cur = pMap.get(p.spreadsheet_id) ?? { count: 0, names: new Set<string>(), pctSum: 0, pctCount: 0 };
    const nm = (p.nama_petugas ?? "").trim();
    if (nm) cur.names.add(nm);
    cur.count++;
    const tp = Number(p.target ?? 0);
    const rp = Number(p.realisasi ?? 0);
    if (tp > 0) {
      cur.pctSum += Math.min(100, (rp / tp) * 100);
      cur.pctCount += 1;
    }
    pMap.set(p.spreadsheet_id, cur);
  }

  const list: DashboardKegiatan[] = (kegiatan ?? [])
    .filter((k) => sMap.has(k.spreadsheet_id))
    .map((k) => {
      const ss = sMap.get(k.spreadsheet_id)!;
      const w = wMap.get(k.spreadsheet_id);
      const p = pMap.get(k.spreadsheet_id);
      const target = w?.totalTarget ?? Number(k.target ?? 0);
      const realisasi = w?.totalReal ?? 0;
      const hasTarget = (w?.hasTarget ?? false) || Number(k.target ?? 0) > 0;
      // Progress kegiatan = rata-rata progress wilayah; jika tidak ada → rata-rata progress petugas
      const persentase = w && w.pctCount > 0
        ? Math.min(100, Math.round(w.pctSum / w.pctCount))
        : p && p.pctCount > 0
          ? Math.min(100, Math.round(p.pctSum / p.pctCount))
          : 0;
      const status = computeKegiatanStatus({ persentase, deadline: k.deadline });
      return {
        id: k.spreadsheet_id,
        nama: k.nama ?? ss.name,
        status,
        status_raw: k.status ?? null,
        target,
        realisasi,
        persentase,
        has_target: hasTarget,
        tanggal_mulai: k.tanggal_mulai,
        deadline: k.deadline,
        penanggung_jawab: k.penanggung_jawab ?? "—",
        jumlah_wilayah: w?.count ?? 0,
        jumlah_petugas: p?.names.size ?? 0,
        last_update: k.last_update,
        tahun: k.tahun,
      level_wilayah: normalizeLevel((k as { level_wilayah?: string | null }).level_wilayah),
        wilayah_names: w?.names ?? [],
        petugas_names: Array.from(p?.names ?? []),
      };
    });

  const buckets = list.map((k) => statusBucket(k.status));
  // Hitung wilayah selesai & wilayah terlambat per kegiatan
  let wilayahSelesai = 0;
  let wilayahTerlambat = 0;
  const now = Date.now();
  for (const k of kegiatan ?? []) {
    const rows = (wilayah ?? []).filter((w) => w.spreadsheet_id === k.spreadsheet_id);
    const deadlineLewat = k.deadline ? new Date(k.deadline).getTime() < now : false;
    for (const w of rows) {
      const tw = Number(w.target ?? 0);
      const rw = Number(w.realisasi ?? 0);
      const done = tw > 0 && rw >= tw;
      if (done) wilayahSelesai++;
      else if (deadlineLewat) wilayahTerlambat++;
    }
  }
  const progressRata = list.length > 0
    ? Math.round(list.reduce((a, b) => a + b.persentase, 0) / list.length)
    : 0;
  const kpi = {
    total: list.length,
    berjalan: buckets.filter((b) => b === "berjalan").length,
    selesai: buckets.filter((b) => b === "selesai").length,
    terlambat: buckets.filter((b) => b === "terlambat").length,
    jumlahPetugas: new Set(petugasActive.map((p) => (p.nama_petugas ?? "").toLowerCase()).filter(Boolean)).size,
    jumlahWilayah: new Set(wilayahActive.map((w) => (w.nama_wilayah ?? "").toLowerCase()).filter(Boolean)).size,
    wilayahSelesai,
    wilayahTerlambat,
    progressRata,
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
      const rows = wilayah ?? [];
      const prows = petugas ?? [];
      const totalTarget = rows.reduce((a, w) => a + Number(w.target ?? 0), 0);
      const realisasi = rows.reduce((a, w) => a + Number(w.realisasi ?? 0), 0);
      const target = totalTarget > 0 ? totalTarget : Number(keg.target ?? 0);
      const hasTarget = totalTarget > 0 || Number(keg.target ?? 0) > 0;
      // Rata-rata progress per wilayah; fallback ke rata-rata progress petugas bila data wilayah kosong
      const wPcts = rows
        .map((w) => {
          const tw = Number(w.target ?? 0);
          const rw = Number(w.realisasi ?? 0);
          return tw > 0 ? Math.min(100, (rw / tw) * 100) : null;
        })
        .filter((v): v is number => v != null);
      const pPcts = prows
        .map((p) => {
          const tp = Number(p.target ?? 0);
          const rp = Number(p.realisasi ?? 0);
          return tp > 0 ? Math.min(100, (rp / tp) * 100) : null;
        })
        .filter((v): v is number => v != null);
      const source = wPcts.length > 0 ? wPcts : pPcts;
      const persentase = source.length > 0
        ? Math.min(100, Math.round(source.reduce((a, b) => a + b, 0) / source.length))
        : 0;
      const status = computeKegiatanStatus({ persentase, deadline: keg.deadline });
      kegiatan = {
        id: ss.id,
        nama: keg.nama ?? ss.name,
        status,
        status_raw: keg.status ?? null,
        target,
        realisasi,
        persentase,
        has_target: hasTarget,
        tanggal_mulai: keg.tanggal_mulai,
        deadline: keg.deadline,
        penanggung_jawab: keg.penanggung_jawab ?? "—",
        jumlah_wilayah: (wilayah ?? []).length,
        jumlah_petugas: (petugas ?? []).length,
        last_update: keg.last_update,
        tahun: keg.tahun,
       level_wilayah: normalizeLevel((keg as { level_wilayah?: string | null }).level_wilayah),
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