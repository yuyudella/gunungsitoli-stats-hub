import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Inbox, Map as MapIcon, MapPin, Search, Users, ClipboardList, Layers, RotateCcw } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { Pagination } from "@/components/common/Pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { statusTone } from "@/components/dashboard/KegiatanCard";
import { getWilayahAggregate } from "@/lib/wilayah.functions";
import { cn } from "@/lib/utils";
import { useSavedFilter } from "@/lib/saved-filter";
import { ExportMenu } from "@/components/common/ExportMenu";
import { toast } from "sonner";

export const Route = createFileRoute("/wilayah")({
  validateSearch: (s: Record<string, unknown>) => ({
    q: typeof s.q === "string" ? s.q : undefined,
    level: typeof s.level === "string" ? s.level : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Monitoring Wilayah — BAGA" },
      { name: "description", content: "Monitoring progres kegiatan per wilayah kecamatan." },
    ],
  }),
  component: WilayahPage,
});

const PAGE_SIZE = 25;

function WilayahPage() {
  const search = Route.useSearch();
  const { data, isLoading } = useQuery({ queryKey: ["wilayah-agg"], queryFn: () => getWilayahAggregate() });
  const all = data ?? [];
  const [saved, patchSaved, resetSaved] = useSavedFilter<{ level: string }>("wilayah", { level: "" });
  const [q, setQ] = useState(search.q ?? "");
  const level = saved.level;
  const [page, setPage] = useState(1);
  useEffect(() => {
    if (search.q !== undefined) setQ(search.q);
    if (search.level !== undefined) patchSaved({ level: search.level });
    setPage(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search.q, search.level]);
  const levels = useMemo(() => Array.from(new Set(all.map((w) => w.level))).sort(), [all]);
  const summary = useMemo(() => {
    const byLevel = new Map<string, number>();
    for (const w of all) byLevel.set(w.level, (byLevel.get(w.level) ?? 0) + 1);
    return {
      total: all.length,
      desa: byLevel.get("Desa") ?? 0,
      kecamatan: byLevel.get("Kecamatan") ?? 0,
      kelurahan: byLevel.get("Kelurahan") ?? 0,
      sls: byLevel.get("SLS") ?? 0,
    };
  }, [all]);
  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    return all.filter((w) => {
      if (level && w.level !== level) return false;
      if (needle && !w.nama.toLowerCase().includes(needle)) return false;
      return true;
    });
  }, [all, q, level]);
  const totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const current = list.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const anyFilter = Boolean(q || level);
  const doReset = () => {
    setQ("");
    resetSaved();
    setPage(1);
    toast.info("Filter telah direset.");
  };

  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Monitoring Wilayah"
        description={`${list.length} wilayah ditemukan`}
        icon={<MapIcon className="h-4 w-4" />}
        actions={
          <ExportMenu
            name="monitoring-wilayah"
            rows={list}
            columns={[
              { header: "Nama Wilayah", value: (r) => r.nama },
              { header: "Level", value: (r) => r.level },
              { header: "Jumlah Kegiatan", value: (r) => r.jumlah_kegiatan },
              { header: "Progress (%)", value: (r) => r.progres },
              { header: "Status", value: (r) => r.status },
              { header: "Jumlah Petugas", value: (r) => r.jumlah_petugas },
              { header: "Last Update", value: (r) => r.last_update ?? "" },
            ]}
          />
        }
      />

      {/* Ringkasan kecil */}
      <section className="mb-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <SummaryCard icon={Layers} label="Total Wilayah" value={summary.total} />
        <SummaryCard icon={MapPin} label="Desa" value={summary.desa} />
        <SummaryCard icon={MapIcon} label="Kecamatan" value={summary.kecamatan} />
        <SummaryCard icon={ClipboardList} label="SLS" value={summary.sls} />
      </section>

      {/* Sticky filter bar */}
      <div className="sticky top-14 z-20 mb-3 flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card/95 p-2.5 shadow-soft backdrop-blur">
        <div className="relative w-full max-w-xs">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => { setQ(e.target.value); setPage(1); }}
            placeholder="Cari wilayah…"
            list="wilayah-all"
            className="h-8 w-full rounded-lg border border-input bg-background pl-8 pr-2 text-xs outline-none focus:border-ring"
          />
          <datalist id="wilayah-all">
            {all.map((w) => <option key={`${w.level}-${w.nama}`} value={w.nama} />)}
          </datalist>
        </div>
        <select
          value={level}
          onChange={(e) => { patchSaved({ level: e.target.value }); setPage(1); }}
          className="h-8 rounded-lg border border-input bg-background px-2 text-xs outline-none focus:border-ring"
        >
          <option value="">Semua Level</option>
          {levels.map((l) => <option key={l} value={l}>{l}</option>)}
        </select>
        {anyFilter && (
          <button
            type="button"
            onClick={doReset}
            className="inline-flex h-8 items-center gap-1 rounded-md border border-input bg-background px-2 text-xs text-muted-foreground transition hover:-translate-y-[1px] hover:border-primary/50 hover:text-foreground"
          >
            <RotateCcw className="h-3 w-3" /> Reset
          </button>
        )}
        <span className="ml-auto text-xs text-muted-foreground">
          Menampilkan <strong className="text-foreground">{current.length}</strong> dari {list.length}
        </span>
      </div>

      {isLoading ? (
        <div className="space-y-2 rounded-xl border border-border bg-card p-3 shadow-soft">
          {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-9 w-full" />)}
        </div>
      ) : list.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title={anyFilter ? "Tidak ada data yang sesuai dengan filter." : "Belum ada data wilayah"}
          description={anyFilter ? "Coba ubah pencarian atau reset filter ke default." : "Jalankan sinkronisasi terlebih dahulu."}
          action={
            anyFilter ? (
              <button
                type="button"
                onClick={doReset}
                className="inline-flex items-center gap-2 rounded-lg border border-input bg-background px-4 py-2 text-sm font-semibold text-foreground transition hover:-translate-y-[1px] hover:border-primary/60 hover:bg-primary/5"
              >
                <RotateCcw className="h-4 w-4" /> Reset Filter
              </button>
            ) : undefined
          }
        />
      ) : (
        <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-soft">
          <table className="w-full min-w-[900px] text-xs">
            <thead className="sticky top-[6.75rem] z-10 bg-muted text-[10px] uppercase tracking-wide text-muted-foreground shadow-[0_1px_0_0_hsl(var(--border))]">
              <tr>
                <th className="px-3 py-2 text-left">Nama Wilayah</th>
                <th className="px-3 py-2 text-left">Level</th>
                <th className="px-3 py-2 text-right">Kegiatan</th>
                <th className="px-3 py-2 text-left">Progress</th>
                <th className="px-3 py-2 text-left">Status</th>
                <th className="px-3 py-2 text-right">Petugas</th>
                <th className="px-3 py-2 text-left">Last Update</th>
              </tr>
            </thead>
            <tbody>
              {current.map((w) => (
                <tr key={`${w.level}-${w.nama}`} className="border-t border-border transition-colors hover:bg-muted/40">
                  <td className="px-3 py-2 font-medium text-foreground">{w.nama}</td>
                  <td className="px-3 py-2">
                    <span className="rounded-md bg-muted px-1.5 py-0.5 text-[10px] font-medium text-muted-foreground">{w.level}</span>
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">{w.jumlah_kegiatan}</td>
                  <td className="px-3 py-2">
                    <div className="flex items-center gap-2">
                      <div className="h-1.5 w-20 overflow-hidden rounded-full bg-muted">
                        <div className="h-full rounded-full bg-primary" style={{ width: `${w.progres}%` }} />
                      </div>
                      <span className="w-9 text-[11px] font-semibold tabular-nums">{w.progres}%</span>
                    </div>
                  </td>
                  <td className="px-3 py-2">
                    <span className={cn("rounded-full border px-2 py-0.5 text-[10px] font-semibold", statusTone(w.status))}>{w.status}</span>
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">
                    <span className="inline-flex items-center gap-1"><Users className="h-3 w-3 text-muted-foreground" />{w.jumlah_petugas}</span>
                  </td>
                  <td className="px-3 py-2 text-[11px] text-muted-foreground">
                    {w.last_update ? new Date(w.last_update).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" }) : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <Pagination page={safePage} totalPages={totalPages} onChange={setPage} />
    </div>
  );
}

function SummaryCard({ icon: Icon, label, value }: {
  icon: typeof Layers; label: string; value: number;
}) {
  return (
    <div className="rounded-xl border border-border bg-card px-3 py-2.5 shadow-soft">
      <div className="flex items-center gap-2">
        <span className="grid h-8 w-8 place-items-center rounded-lg bg-primary/10 text-primary">
          <Icon className="h-4 w-4" />
        </span>
        <div className="min-w-0">
          <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</p>
          <p className="text-lg font-bold leading-tight tabular-nums">{value.toLocaleString("id-ID")}</p>
        </div>
      </div>
    </div>
  );
}