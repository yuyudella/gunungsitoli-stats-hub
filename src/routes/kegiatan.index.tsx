import { createFileRoute } from "@tanstack/react-router";
import { Link, useNavigate } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ClipboardList, Filter, RefreshCw, Search, Star, RotateCcw } from "lucide-react";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/common/PageHeader";
import { statusTone } from "@/components/dashboard/KegiatanCard";
import { Pagination } from "@/components/common/Pagination";
import { EmptyState } from "@/components/common/EmptyState";
import { Skeleton } from "@/components/ui/skeleton";
import { getDashboardData, type DashboardKegiatan } from "@/lib/dashboard.functions";
import { cn } from "@/lib/utils";
import { useBookmarks } from "@/lib/bookmarks";
import { useSavedFilter } from "@/lib/saved-filter";
import { ExportMenu } from "@/components/common/ExportMenu";
import { toast } from "sonner";

export const Route = createFileRoute("/kegiatan/")({
  head: () => ({
    meta: [
      { title: "Kegiatan — BAGA" },
      { name: "description", content: "Daftar seluruh kegiatan statistik BPS Kota Gunungsitoli." },
    ],
  }),
  component: KegiatanPage,
});

const PAGE_SIZE = 20;

const STATUS_ENUM = ["Berjalan", "Selesai", "Terlambat", "Belum Dimulai"] as const;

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
  const [filters, patchFilters, resetFilters] = useSavedFilter<{
    tahun: string;
    status: string;
    sort: SortKey;
  }>("kegiatan", { tahun: "", status: "", sort: "terbaru" });
  const { tahun, status, sort } = filters;
  const bookmarks = useBookmarks();

  const { data, isLoading } = useQuery({
    queryKey: ["dashboard"],
    queryFn: () => getDashboardData(),
  });

  const filtered = useMemo(() => {
    const list = data?.kegiatan ?? [];
    const needle = q.trim().toLowerCase();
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
      return true;
    });
    out.sort((a, b) => {
      // Bookmarked always first
      const ab = bookmarks.has(a.id) ? 1 : 0;
      const bb = bookmarks.has(b.id) ? 1 : 0;
      if (ab !== bb) return bb - ab;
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
  }, [data, q, tahun, status, sort, bookmarks]);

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

  const anyFilter = Boolean(q || tahun || status);
  const doReset = () => {
    setQ("");
    resetFilters();
    setPage(1);
    toast.info("Filter telah direset.");
  };

  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Daftar Kegiatan"
        description={`${filtered.length} kegiatan ditemukan`}
        icon={<ClipboardList className="h-5 w-5" />}
        actions={
          <div className="flex items-center gap-2">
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
                className="h-10 w-full rounded-lg border border-input bg-card pl-9 pr-3 text-sm outline-none transition focus:border-ring focus:shadow-soft"
              />
              <datalist id="kegiatan-search">
                {searchSuggestions.map((s) => <option key={s} value={s} />)}
              </datalist>
            </div>
            <ExportMenu
              name="kegiatan"
              rows={filtered}
              columns={[
                { header: "Nama Kegiatan", value: (r) => r.nama },
                { header: "Tahun", value: (r) => r.tahun ?? "" },
                { header: "Penanggung Jawab", value: (r) => r.penanggung_jawab },
                { header: "Status", value: (r) => r.status },
                { header: "Progress (%)", value: (r) => (r.has_target ? r.persentase : "") },
                { header: "Target", value: (r) => r.target },
                { header: "Realisasi", value: (r) => r.realisasi },
                { header: "Deadline", value: (r) => r.deadline ?? "" },
                { header: "Last Update", value: (r) => r.last_update ?? "" },
              ]}
            />
          </div>
        }
      />

      <div className="sticky top-14 z-20 mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card/95 p-3 shadow-soft backdrop-blur">
        <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
          <Filter className="h-3.5 w-3.5" /> Filter
        </span>
        <FilterSelect
          value={status}
          onChange={(v) => { patchFilters({ status: v }); setPage(1); }}
          label="Status"
          options={[...STATUS_ENUM]}
        />
        <FilterSelect
          value={tahun}
          onChange={(v) => { patchFilters({ tahun: v }); setPage(1); }}
          label="Tahun"
          options={facets.tahun.map((t) => String(t))}
        />
        {anyFilter && (
          <button
            type="button"
            onClick={doReset}
            className="inline-flex h-8 items-center gap-1 rounded-md border border-input bg-background px-2 text-xs text-muted-foreground transition hover:-translate-y-[1px] hover:border-primary/50 hover:text-foreground"
          >
            <RotateCcw className="h-3 w-3" /> Reset
          </button>
        )}
        <div className="ml-auto flex items-center gap-2 text-sm">
          <span className="text-muted-foreground">Urutkan</span>
          <select
            value={sort}
            onChange={(e) => patchFilters({ sort: e.target.value as SortKey })}
            className="h-9 rounded-md border border-input bg-background px-2.5 text-sm outline-none focus:border-ring"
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
          <EmptyState
            icon={ClipboardList}
            title="Tidak ada data yang sesuai dengan filter."
            description="Coba ubah kata kunci, ubah filter, atau reset ke default."
            action={
              <button
                type="button"
                onClick={doReset}
                className="inline-flex items-center gap-2 rounded-lg border border-input bg-background px-4 py-2 text-sm font-semibold text-foreground transition hover:-translate-y-[1px] hover:border-primary/60 hover:bg-primary/5"
              >
                <RotateCcw className="h-4 w-4" /> Reset Filter
              </button>
            }
          />
        )
      ) : (
        <KegiatanTable rows={current} bookmarks={bookmarks} />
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
      className="h-9 rounded-md border border-input bg-background px-2.5 text-sm outline-none focus:border-ring"
    >
      <option value="">{label}: Semua</option>
      {options.map((o) => <option key={o} value={o}>{o}</option>)}
    </select>
  );
}

function KegiatanTable({
  rows,
  bookmarks,
}: {
  rows: DashboardKegiatan[];
  bookmarks: ReturnType<typeof useBookmarks>;
}) {
  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-soft">
      <table className="w-full min-w-[820px] text-sm">
        <thead className="sticky top-[7.5rem] z-10 bg-muted text-[11px] uppercase tracking-wide text-muted-foreground shadow-[0_1px_0_0_hsl(var(--border))]">
          <tr>
            <th className="w-8 px-2 py-3"></th>
            <th className="px-4 py-3 text-left">Nama Kegiatan</th>
            <th className="px-4 py-3 text-left">Tahun</th>
            <th className="px-4 py-3 text-left">Penanggung Jawab</th>
            <th className="px-4 py-3 text-left">Progress</th>
            <th className="px-4 py-3 text-left">Status</th>
            <th className="px-4 py-3 text-left">Deadline</th>
            <th className="px-4 py-3 text-right">Aksi</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((k) => {
            const starred = bookmarks.has(k.id);
            return (
            <tr key={k.id} className="border-t border-border transition-colors hover:bg-muted/40">
              <td className="px-2 py-2.5 align-middle">
                <button
                  type="button"
                  onClick={() => {
                    const nowStarred = bookmarks.toggle(k.id);
                    toast.success(nowStarred ? "Bookmark ditambahkan." : "Bookmark dihapus.");
                  }}
                  aria-label={starred ? "Hapus bookmark" : "Tambahkan bookmark"}
                  title={starred ? "Hapus bookmark" : "Tambahkan bookmark"}
                  className="grid h-7 w-7 place-items-center rounded-md transition hover:bg-primary/10"
                >
                  <Star
                    className={cn(
                      "h-4 w-4 transition",
                      starred ? "fill-primary text-primary" : "text-muted-foreground",
                    )}
                  />
                </button>
              </td>
              <td className="max-w-[320px] truncate px-4 py-2.5 font-medium text-foreground">{k.nama}</td>
              <td className="px-4 py-2.5 tabular-nums">{k.tahun ?? "—"}</td>
              <td className="max-w-[180px] truncate px-4 py-2.5 text-muted-foreground">{k.penanggung_jawab}</td>
              <td className="px-4 py-2.5">
                <div className="flex items-center gap-2">
                  <div className="h-1.5 w-24 overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-primary" style={{ width: `${k.has_target ? k.persentase : 0}%` }} />
                  </div>
                  <span className="w-10 text-xs font-semibold tabular-nums">{k.has_target ? `${k.persentase}%` : "—"}</span>
                </div>
              </td>
              <td className="px-4 py-2.5">
                <span className={cn("rounded-full border px-2 py-0.5 text-[11px] font-semibold", statusTone(k.status))}>{k.status}</span>
              </td>
              <td className="px-4 py-2.5 text-xs text-muted-foreground">{k.deadline ? new Date(k.deadline).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" }) : "—"}</td>
              <td className="px-4 py-2.5 text-right">
                <Link to="/kegiatan/$id" params={{ id: k.id }} className="inline-flex h-8 items-center gap-1 rounded-md px-2.5 text-xs font-semibold text-primary hover:bg-primary/10">
                  Detail <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </td>
            </tr>
            );
          })}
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