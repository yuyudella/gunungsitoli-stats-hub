import { createServerFn } from "@tanstack/react-start";
import { normalizeLevel } from "@/lib/level";

export interface AnalysisWilayahRow {
  kegiatan_id: string;
  kegiatan_nama: string;
  level: string;
  wilayah: string;
  target: number;
  realisasi: number;
  pct: number;
  status: string;
  penanggung_jawab: string;
}

export interface AnalysisPetugasRow {
  kegiatan_id: string;
  kegiatan_nama: string;
  petugas: string;
  wilayah_tugas: string;
  target: number;
  realisasi: number;
  pct: number;
  status: string;
  penanggung_jawab: string;
}

export interface AnalysisKegiatan {
  id: string;
  nama: string;
  level: string;
  penanggung_jawab: string;
  target: number;
  realisasi: number;
  pct: number;
  status: string;
}

export interface AnalysisData {
  kegiatan: AnalysisKegiatan[];
  wilayahRows: AnalysisWilayahRow[];
  petugasRows: AnalysisPetugasRow[];
  facets: {
    wilayah: string[];
    petugas: string[];
    levels: string[];
  };
}

function statusFromPct(pct: number, deadline: string | null): string {
  const now = Date.now();
  const akhir = deadline ? new Date(deadline).getTime() : null;
  if (pct >= 100) return "Selesai";
  if (akhir != null && akhir < now) return "Terlambat";
  if (pct <= 0) return "Belum Dimulai";
  return "Berjalan";
}

export const getAnalysisData = createServerFn({ method: "GET" }).handler(
  async (): Promise<AnalysisData> => {
    const { supabaseAdmin } = await import("@/integrations/supabase/client.server");
    const [{ data: spreadsheets }, { data: kegList }, { data: wilayah }, { data: petugas }] = await Promise.all([
      supabaseAdmin.from("spreadsheets").select("id,name,status").neq("status", "archived"),
      supabaseAdmin.from("kegiatan").select("*"),
      supabaseAdmin.from("progress_wilayah").select("spreadsheet_id,nama_wilayah,target,realisasi"),
      supabaseAdmin.from("progress_petugas").select("spreadsheet_id,nama_petugas,wilayah_tugas,target,realisasi"),
    ]);

    const sMap = new Map((spreadsheets ?? []).map((s) => [s.id, s]));
    const kMap = new Map<string, {
      id: string; nama: string; level: string; pj: string; deadline: string | null;
    }>();
    for (const k of kegList ?? []) {
      if (!sMap.has(k.spreadsheet_id)) continue;
      const ss = sMap.get(k.spreadsheet_id)!;
      kMap.set(k.spreadsheet_id, {
        id: k.spreadsheet_id,
        nama: k.nama ?? ss.name,
        level: normalizeLevel((k as { level_wilayah?: string | null }).level_wilayah),
        pj: k.penanggung_jawab ?? "—",
        deadline: k.deadline,
      });
    }

    const wilayahRows: AnalysisWilayahRow[] = [];
    const kegAgg = new Map<string, { pctSum: number; pctCount: number; target: number; realisasi: number }>();
    for (const w of wilayah ?? []) {
      const k = kMap.get(w.spreadsheet_id);
      if (!k) continue;
      const nama = (w.nama_wilayah ?? "").trim();
      if (!nama) continue;
      const t = Number(w.target ?? 0);
      const r = Number(w.realisasi ?? 0);
      const pct = t > 0 ? Math.min(100, Math.round((r / t) * 100)) : 0;
      wilayahRows.push({
        kegiatan_id: k.id,
        kegiatan_nama: k.nama,
        level: k.level,
        wilayah: nama,
        target: t,
        realisasi: r,
        pct,
        status: statusFromPct(pct, k.deadline),
        penanggung_jawab: k.pj,
      });
      const agg = kegAgg.get(k.id) ?? { pctSum: 0, pctCount: 0, target: 0, realisasi: 0 };
      if (t > 0) { agg.pctSum += pct; agg.pctCount += 1; }
      agg.target += t;
      agg.realisasi += r;
      kegAgg.set(k.id, agg);
    }

    const petugasRows: AnalysisPetugasRow[] = [];
    for (const p of petugas ?? []) {
      const k = kMap.get(p.spreadsheet_id);
      if (!k) continue;
      const nama = (p.nama_petugas ?? "").trim();
      if (!nama) continue;
      const t = Number(p.target ?? 0);
      const r = Number(p.realisasi ?? 0);
      const pct = t > 0 ? Math.min(100, Math.round((r / t) * 100)) : 0;
      petugasRows.push({
        kegiatan_id: k.id,
        kegiatan_nama: k.nama,
        petugas: nama,
        wilayah_tugas: (p.wilayah_tugas ?? "").trim(),
        target: t,
        realisasi: r,
        pct,
        status: statusFromPct(pct, k.deadline),
        penanggung_jawab: k.pj,
      });
    }

    const kegiatan: AnalysisKegiatan[] = Array.from(kMap.values()).map((k) => {
      const agg = kegAgg.get(k.id);
      const pct = agg && agg.pctCount > 0 ? Math.round(agg.pctSum / agg.pctCount) : 0;
      return {
        id: k.id,
        nama: k.nama,
        level: k.level,
        penanggung_jawab: k.pj,
        target: agg?.target ?? 0,
        realisasi: agg?.realisasi ?? 0,
        pct,
        status: statusFromPct(pct, k.deadline),
      };
    });

    const facets = {
      wilayah: Array.from(new Set(wilayahRows.map((r) => r.wilayah))).sort(),
      petugas: Array.from(new Set(petugasRows.map((r) => r.petugas))).sort(),
      levels: Array.from(new Set(wilayahRows.map((r) => r.level).filter(Boolean))).sort(),
    };

    return { kegiatan, wilayahRows, petugasRows, facets };
  },
);