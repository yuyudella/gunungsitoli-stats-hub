import { createFileRoute } from "@tanstack/react-router";
import { Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ArrowRight, ClipboardList, Filter, RefreshCw, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/common/PageHeader";
import { statusTone } from "@/components/dashboard/KegiatanCard";
import { Pagination } from "@/components/common/Pagination";
import { EmptyState } from "@/components/common/EmptyState";
import { Skeleton } from "@/components/ui/skeleton";
import { getDashboardData, type DashboardKegiatan } from "@/lib/dashboard.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/kegiatan/")({
  head: () => ({
    meta: [
      { title: "Kegiatan — SIMOBPS" },
      { name: "description", content: "Daftar seluruh kegiatan statistik BPS Kota Gunungsitoli." },
    ],
  }),
  component: KegiatanPage,
});

const PAGE_SIZE = 20;

type SortKey =
  | "progress_desc" | "progress_asc"
  | "deadline_asc" | "deadline_desc"
  | "target_desc" | "target_asc"
  | "realisasi_desc"
  | "nama_asc" | "nama_desc"
  | "terbaru";

function KegiatanPage() {
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [tahun, setTahun] = useState<string>("");
  const [status, setStatus] = useState<string>("");
  const [pj, setPj] = useState<string>("");
  const [levelWilayah, setLevelWilayah] = useState<string>("");
  const [deadlineFilter, setDeadlineFilter] = useState<string>("");
  const [progressFilter, setProgressFilter] = useState<string>("");
  const [sort, setSort] = useState<SortKey>("terbaru");

  const { data, isLoading } = useQuery({
    queryKey: ["dashboard"],
    queryFn: () => getDashboardData(),
  });

  const filtered = useMemo(() => {
    const list = data?.kegiatan ?? [];
    const needle = q.trim().toLowerCase();
    const now = Date.now();
    const day = 86400000;
    const out = list.filter((k) => {
      if (needle) {
        const hay = [
          k.nama, k.penanggung_jawab, k.status, String(k.tahun ?? ""),
          ...k.wilayah_names, ...k.petugas_names,
        ].join(" ").toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      if (tahun && String(k.tahun ?? "") !== tahun) return false;
      if (status && k.status !== status) return false;
      if (pj && k.penanggung_jawab !== pj) return false;
      if (levelWilayah && k.level_wilayah !== levelWilayah) return false;
      if (deadlineFilter) {
        const dl = k.deadline ? new Date(k.deadline).getTime() : null;
        if (deadlineFilter === "lewat" && !(dl != null && dl < now)) return false;
        if (deadlineFilter === "7" && !(dl != null && dl >= now && dl - now <= 7 * day)) return false;
        if (deadlineFilter === "30" && !(dl != null && dl >= now && dl - now <= 30 * day)) return false;
        if (deadlineFilter === "none" && dl != null) return false;
      }
      if (progressFilter) {
        const p = k.persentase;
        if (progressFilter === "0" && !(p === 0)) return false;
        if (progressFilter === "1-25" && !(p > 0 && p <= 25)) return false;
        if (progressFilter === "26-50" && !(p > 25 && p <= 50)) return false;
        if (progressFilter === "51-75" && !(p > 50 && p <= 75)) return false;
        if (progressFilter === "76-99" && !(p > 75 && p < 100)) return false;
        if (progressFilter === "100" && !(p >= 100)) return false;
      }
      return true;
    });
    out.sort((a, b) => {
      switch (sort) {
        case "progress_desc": return b.persentase - a.persentase;
        case "progress_asc": return a.persentase - b.persentase;
        case "deadline_asc": {
          const ad = a.deadline ? new Date(a.deadline).getTime() : Infinity;
          const bd = b.deadline ? new Date(b.deadline).getTime() : Infinity;
          return ad - bd;
        }
        case "deadline_desc": {
          const ad = a.deadline ? new Date(a.deadline).getTime() : -Infinity;
          const bd = b.deadline ? new Date(b.deadline).getTime() : -Infinity;
          return bd - ad;
        }
        case "target_desc": return b.target - a.target;
        case "target_asc": return a.target - b.target;
        case "realisasi_desc": return b.realisasi - a.realisasi;
        case "nama_asc": return a.nama.localeCompare(b.nama);
        case "nama_desc": return b.nama.localeCompare(a.nama);
        default: {
          const au = a.last_update ? new Date(a.last_update).getTime() : 0;
          const bu = b.last_update ? new Date(b.last_update).getTime() : 0;
          return bu - au;
        }
      }
    });
    return out;
  }, [data, q, tahun, status, pj, levelWilayah, deadlineFilter, progressFilter, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const current = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const facets = data?.facets ?? { tahun: [], status: [], penanggungJawab: [], levelWilayah: [], wilayah: [], petugas: [] };
  const searchSuggestions = useMemo(() => {
    const list = data?.kegiatan ?? [];
    const set = new Set<string>();
    for (const k of list) {
      set.add(k.nama);
      if (k.penanggung_jawab && k.penanggung_jawab !== "—") set.add(k.penanggung_jawab);
      if (k.tahun) set.add(String(k.tahun));
    }
    for (const w of facets.wilayah) set.add(w);
    for (const p of facets.petugas) set.add(p);
    return Array.from(set).slice(0, 500);
  }, [data, facets]);

  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Daftar Kegiatan"
        description={`${filtered.length} kegiatan ditemukan`}
        icon={<ClipboardList className="h-5 w-5" />}
        actions={
          <div className="relative w-full max-w-sm">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Cari kegiatan, PJ, tahun, wilayah, petugas…"
              list="kegiatan-search"
              className="h-10 w-full rounded-xl border border-input bg-card pl-9 pr-3 text-sm outline-none focus:border-ring focus:shadow-soft"
            />
            <datalist id="kegiatan-search">
              {searchSuggestions.map((s) => <option key={s} value={s} />)}
            </datalist>
          </div>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-card p-3 shadow-soft">
        <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
          <Filter className="h-3.5 w-3.5" /> Filter
        </span>
        <FilterSelect value={tahun} onChange={(v) => { setTahun(v); setPage(1); }} label="Tahun" options={facets.tahun.map((t) => String(t))} />
        <FilterSelect value={status} onChange={(v) => { setStatus(v); setPage(1); }} label="Status" options={facets.status} />
        <FilterSelect value={pj} onChange={(v) => { setPj(v); setPage(1); }} label="Penanggung Jawab" options={facets.penanggungJawab} />
        <FilterSelect value={levelWilayah} onChange={(v) => { setLevelWilayah(v); setPage(1); }} label="Level Wilayah" options={facets.levelWilayah} />
        <FilterSelectKV value={deadlineFilter} onChange={(v) => { setDeadlineFilter(v); setPage(1); }} label="Deadline" options={[
          { v: "lewat", t: "Sudah lewat" },
          { v: "7", t: "≤ 7 hari" },
          { v: "30", t: "≤ 30 hari" },
          { v: "none", t: "Tanpa deadline" },
        ]} />
        <FilterSelectKV value={progressFilter} onChange={(v) => { setProgressFilter(v); setPage(1); }} label="Progress" options={[
          { v: "0", t: "0%" },
          { v: "1-25", t: "1–25%" },
          { v: "26-50", t: "26–50%" },
          { v: "51-75", t: "51–75%" },
          { v: "76-99", t: "76–99%" },
          { v: "100", t: "100%" },
        ]} />
        <div className="ml-auto flex items-center gap-2 text-xs">
          <span className="text-muted-foreground">Urutkan</span>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
            className="h-8 rounded-lg border border-input bg-background px-2 text-xs outline-none focus:border-ring"
          >
            <option value="terbaru">Terbaru update</option>
            <option value="progress_desc">Progress tertinggi</option>
            <option value="progress_asc">Progress terendah</option>
            <option value="deadline_asc">Deadline terdekat</option>
            <option value="deadline_desc">Deadline terjauh</option>
            <option value="target_desc">Target terbesar</option>
            <option value="target_asc">Target terkecil</option>
            <option value="realisasi_desc">Realisasi terbesar</option>
            <option value="nama_asc">Nama A–Z</option>
            <option value="nama_desc">Nama Z–A</option>
          </select>
        </div>
      </div>

      {isLoading ? (
        <TableSkeleton />
      ) : current.length === 0 ? (
        (data?.kegiatan?.length ?? 0) === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="Belum ada kegiatan yang berhasil disinkronkan."
            description="Sinkronkan dari Google Drive untuk menampilkan kegiatan di sini."
            action={
              <Link to="/sinkronisasi" className="inline-flex items-center gap-2 rounded-lg bg-primary px-4 py-2 text-sm font-semibold text-primary-foreground shadow-soft hover:opacity-90">
                <RefreshCw className="h-4 w-4" /> Sinkronkan Sekarang
              </Link>
            }
          />
        ) : (
          <EmptyState icon={ClipboardList} title="Tidak ada kegiatan cocok" description="Coba ubah kata kunci atau filter." />
        )
      ) : (
        <KegiatanTable rows={current} />
      )}

      <Pagination page={safePage} totalPages={totalPages} onChange={setPage} />
    </div>
  );
}

function FilterSelect({ label, value, onChange, options }: {
  label: string; value: string; onChange: (v: string) => void; options: string[];
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="h-8 rounded-lg border border-input bg-background px-2 text-xs outline-none focus:border-ring"
    >
      <option value="">{label}: Semua</option>
      {options.map((o) => <option key={o} value={o}>{o}</option>)}
    </select>
  );
}

function FilterSelectKV({ label, value, onChange, options }: {
  label: string; value: string; onChange: (v: string) => void; options: Array<{ v: string; t: string }>;
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="h-8 rounded-lg border border-input bg-background px-2 text-xs outline-none focus:border-ring"
    >
      <option value="">{label}: Semua</option>
      {options.map((o) => <option key={o.v} value={o.v}>{o.t}</option>)}
    </select>
  );
}

function KegiatanTable({ rows }: { rows: DashboardKegiatan[] }) {
  return (
    <div className="overflow-x-auto rounded-2xl border border-border bg-card shadow-soft">
      <table className="w-full min-w-[1200px] text-sm">
        <thead className="bg-muted/40 text-xs uppercase tracking-wide text-muted-foreground">
          <tr>
            <th className="px-3 py-3 text-left">Nama Kegiatan</th>
            <th className="px-3 py-3 text-left">Tahun</th>
            <th className="px-3 py-3 text-left">Penanggung Jawab</th>
            <th className="px-3 py-3 text-left">Level Wilayah</th>
            <th className="px-3 py-3 text-right">Wilayah</th>
            <th className="px-3 py-3 text-right">Petugas</th>
            <th className="px-3 py-3 text-right">Target</th>
            <th className="px-3 py-3 text-right">Realisasi</th>
            <th className="px-3 py-3 text-left">Progress</th>
            <th className="px-3 py-3 text-left">Status</th>
            <th className="px-3 py-3 text-left">Deadline</th>
            <th className="px-3 py-3 text-left">Last Update</th>
            <th className="px-3 py-3 text-right">Aksi</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((k) => (
            <tr key={k.id} className="border-t border-border hover:bg-muted/30">
              <td className="max-w-[260px] truncate px-3 py-2.5 font-semibold text-foreground">{k.nama}</td>
              <td className="px-3 py-2.5">{k.tahun ?? "—"}</td>
              <td className="max-w-[180px] truncate px-3 py-2.5">{k.penanggung_jawab}</td>
              <td className="px-3 py-2.5">{k.level_wilayah}</td>
              <td className="px-3 py-2.5 text-right tabular-nums">{k.jumlah_wilayah}</td>
              <td className="px-3 py-2.5 text-right tabular-nums">{k.jumlah_petugas}</td>
              <td className="px-3 py-2.5 text-right tabular-nums">{k.has_target ? k.target.toLocaleString("id-ID") : "—"}</td>
              <td className="px-3 py-2.5 text-right tabular-nums">{k.realisasi.toLocaleString("id-ID")}</td>
              <td className="px-3 py-2.5">
                <div className="flex items-center gap-2">
                  <div className="h-1.5 w-24 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-gradient-to-r from-primary to-accent" style={{ width: `${k.has_target ? k.persentase : 0}%` }} />
                  </div>
                  <span className="w-10 text-xs font-semibold tabular-nums">{k.has_target ? `${k.persentase}%` : "—"}</span>
                </div>
              </td>
              <td className="px-3 py-2.5">
                <span className={cn("rounded-full border px-2 py-0.5 text-[10px] font-semibold", statusTone(k.status))}>{k.status}</span>
              </td>
              <td className="px-3 py-2.5 text-xs">{k.deadline ? new Date(k.deadline).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" }) : "—"}</td>
              <td className="px-3 py-2.5 text-xs text-muted-foreground">{k.last_update ? new Date(k.last_update).toLocaleString("id-ID") : "—"}</td>
              <td className="px-3 py-2.5 text-right">
                <Link to="/kegiatan/$id" params={{ id: k.id }} className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs font-semibold text-primary hover:bg-primary/10">
                  Lihat Detail <ArrowRight className="h-3 w-3" />
                </Link>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function TableSkeleton() {
  return (
    <div className="overflow-hidden rounded-2xl border border-border bg-card shadow-soft">
      <div className="space-y-2 p-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="h-10 w-full" />
        ))}
      </div>
    </div>
  );
}