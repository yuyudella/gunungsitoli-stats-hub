import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  Inbox, Map as MapIcon, MapPin, Search, Users, ClipboardList, RotateCcw, Filter, CalendarClock,
  CheckCircle2, AlertTriangle, CircleDashed, ChevronRight,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useNavigate } from "@tanstack/react-router";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { Pagination } from "@/components/common/Pagination";
import { Skeleton } from "@/components/ui/skeleton";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { statusTone } from "@/components/dashboard/KegiatanCard";
import { getWilayahAggregate, type WilayahAggregate, type WilayahKegiatanItem } from "@/lib/wilayah.functions";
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
const STATUS_OPTIONS = ["Selesai", "Berjalan", "Belum Dimulai"] as const;
const LEVEL_TABS: Array<{ key: string; label: string }> = [
  { key: "Kecamatan", label: "Kecamatan" },
  { key: "Desa", label: "Desa" },
  { key: "SLS", label: "SLS" },
];

type SortKey = "progress_asc" | "progress_desc" | "nama_asc" | "nama_desc" | "update_desc";

function WilayahPage() {
  const search = Route.useSearch();
  const { data, isLoading } = useQuery({ queryKey: ["wilayah-agg"], queryFn: () => getWilayahAggregate() });
  const all = data ?? [];
  const [saved, patchSaved, resetSaved] = useSavedFilter<{
    level: string;
    status: string;
    sort: SortKey;
  }>("wilayah", { level: "Kecamatan", status: "", sort: "progress_asc" });
  const [q, setQ] = useState(search.q ?? "");
  const { level, status, sort } = saved;
  const [page, setPage] = useState(1);
  const [selected, setSelected] = useState<WilayahAggregate | null>(null);

  useEffect(() => {
    if (search.q !== undefined) setQ(search.q);
    if (search.level !== undefined) patchSaved({ level: search.level });
    setPage(1);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [search.q, search.level]);

  const countByLevel = useMemo(() => {
    const m = new Map<string, number>();
    for (const w of all) m.set(w.level, (m.get(w.level) ?? 0) + 1);
    return m;
  }, [all]);
  const activeLevel = level || "Kecamatan";

  const list = useMemo(() => {
    const needle = q.trim().toLowerCase();
    const out = all.filter((w) => {
      if (w.level !== activeLevel) return false;
      if (status && w.status !== status) return false;
      if (needle && !w.nama.toLowerCase().includes(needle)) return false;
      return true;
    });
    out.sort((a, b) => {
      switch (sort) {
        case "progress_desc": return b.progres - a.progres;
        case "nama_asc": return a.nama.localeCompare(b.nama);
        case "nama_desc": return b.nama.localeCompare(a.nama);
        case "update_desc": {
          const at = a.last_update ? new Date(a.last_update).getTime() : 0;
          const bt = b.last_update ? new Date(b.last_update).getTime() : 0;
          return bt - at;
        }
        case "progress_asc":
        default: return a.progres - b.progres;
      }
    });
    return out;
  }, [all, q, activeLevel, status, sort]);

  const totalPages = Math.max(1, Math.ceil(list.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const current = list.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);

  const anyFilter = Boolean(q || status);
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
        description={`${list.length} ${activeLevel} ditemukan`}
        icon={<MapIcon className="h-5 w-5" />}
        actions={
          <ExportMenu
            name={`monitoring-${activeLevel.toLowerCase()}`}
            rows={list}
            columns={[
              { header: "Nama Wilayah", value: (r) => r.nama },
              { header: "Jumlah Kegiatan", value: (r) => r.jumlah_kegiatan },
              { header: "Progress (%)", value: (r) => r.progres },
              { header: "Status", value: (r) => r.status },
              { header: "Jumlah Petugas", value: (r) => r.jumlah_petugas },
              { header: "Last Update", value: (r) => r.last_update ?? "" },
            ]}
          />
        }
      />

      {/* Level tabs (primary filter) */}
      <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card p-2 shadow-soft">
        <span className="ml-1 mr-1 text-xs font-medium text-muted-foreground">Level Wilayah</span>
        {LEVEL_TABS.map((t) => {
          const active = activeLevel === t.key;
          const count = countByLevel.get(t.key) ?? 0;
          return (
            <button
              key={t.key}
              type="button"
              onClick={() => { patchSaved({ level: t.key }); setPage(1); }}
              className={cn(
                "inline-flex h-9 items-center gap-2 rounded-md border px-3 text-sm font-medium transition",
                active
                  ? "border-primary bg-primary text-primary-foreground shadow-sm"
                  : "border-input bg-background text-muted-foreground hover:-translate-y-[1px] hover:border-primary/50 hover:text-foreground",
              )}
            >
              {t.label}
              <span className={cn(
                "rounded-full px-1.5 py-0.5 text-[10px] tabular-nums",
                active ? "bg-primary-foreground/20 text-primary-foreground" : "bg-muted text-muted-foreground",
              )}>
                {count}
              </span>
            </button>
          );
        })}
      </div>

      {/* Filter bar (samakan dgn Kegiatan) */}
      <div className="sticky top-14 z-20 mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-border bg-card/95 p-3 shadow-soft backdrop-blur">
        <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
          <Filter className="h-3.5 w-3.5" /> Filter
        </span>
        <div className="relative">
          <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
          <input
            value={q}
            onChange={(e) => { setQ(e.target.value); setPage(1); }}
            placeholder={`Cari ${activeLevel}…`}
            list="wilayah-all"
            className="h-9 w-56 rounded-md border border-input bg-background pl-8 pr-2 text-sm outline-none focus:border-ring"
          />
          <datalist id="wilayah-all">
            {all.filter((w) => w.level === activeLevel).map((w) => <option key={`${w.level}-${w.nama}`} value={w.nama} />)}
          </datalist>
        </div>
        <FilterSelect
          value={status}
          onChange={(v) => { patchSaved({ status: v }); setPage(1); }}
          label="Status"
          options={[...STATUS_OPTIONS]}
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
            onChange={(e) => patchSaved({ sort: e.target.value as SortKey })}
            className="h-9 rounded-md border border-input bg-background px-2.5 text-sm outline-none focus:border-ring"
          >
            <option value="progress_asc">Progress terendah</option>
            <option value="progress_desc">Progress tertinggi</option>
            <option value="nama_asc">Nama A–Z</option>
            <option value="nama_desc">Nama Z–A</option>
            <option value="update_desc">Update terbaru</option>
          </select>
        </div>
      </div>

      {isLoading ? (
        <TableSkeleton />
      ) : list.length === 0 ? (
        <EmptyState
          icon={Inbox}
          title={anyFilter ? "Tidak ada data yang sesuai dengan filter." : `Belum ada data ${activeLevel}.`}
          description={anyFilter ? "Coba ubah pencarian atau reset filter ke default." : "Jalankan sinkronisasi atau pilih level wilayah lain."}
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
        <WilayahTable rows={current} onSelect={setSelected} />
      )}

      <Pagination page={safePage} totalPages={totalPages} onChange={setPage} />

      <WilayahDetailDrawer wilayah={selected} onClose={() => setSelected(null)} />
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

function WilayahTable({
  rows,
  onSelect,
}: {
  rows: WilayahAggregate[];
  onSelect: (w: WilayahAggregate) => void;
}) {
  return (
    <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-soft">
      <table className="w-full min-w-[900px] table-fixed border-collapse text-sm">
        <colgroup>
          <col style={{ width: "34%" }} />
          <col style={{ width: "12%" }} />
          <col style={{ width: "22%" }} />
          <col style={{ width: "12%" }} />
          <col style={{ width: "10%" }} />
          <col style={{ width: "10%" }} />
        </colgroup>
        <thead className="sticky top-0 z-10 bg-muted text-[11px] uppercase tracking-wide text-muted-foreground shadow-[0_1px_0_0_hsl(var(--border))]">
          <tr className="h-11 border-b border-border">
            <th className="px-4 text-left align-middle font-medium">Nama Wilayah</th>
            <th className="px-4 text-left align-middle font-medium">Kegiatan</th>
            <th className="px-4 text-left align-middle font-medium">Progress</th>
            <th className="px-4 text-left align-middle font-medium">Status</th>
            <th className="px-4 text-left align-middle font-medium">Petugas</th>
            <th className="px-4 text-left align-middle font-medium">Sinkronisasi</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((w) => (
            <tr
              key={`${w.level}-${w.nama}`}
              onClick={() => onSelect(w)}
              className="h-14 cursor-pointer border-t border-border transition-colors duration-150 hover:bg-muted/50"
            >
              <td className="truncate px-4 align-middle font-medium text-foreground">{w.nama}</td>
              <td className="px-4 align-middle text-xs text-muted-foreground tabular-nums">
                {w.jumlah_kegiatan.toLocaleString("id-ID")} kegiatan
              </td>
              <td className="px-4 align-middle">
                <div className="flex items-center gap-2">
                  <div className="h-2 w-full max-w-[140px] overflow-hidden rounded-full bg-muted">
                    <div className="h-full rounded-full bg-primary transition-[width] duration-500" style={{ width: `${w.progres}%` }} />
                  </div>
                  <span className="w-10 text-xs font-semibold tabular-nums">{w.progres}%</span>
                </div>
              </td>
              <td className="px-4 align-middle">
                <span className={cn("inline-block rounded-full border px-2.5 py-1 text-[11px] font-semibold", statusTone(w.status))}>{w.status}</span>
              </td>
              <td className="px-4 align-middle text-xs text-muted-foreground tabular-nums">
                <span className="inline-flex items-center gap-1">
                  <Users className="h-3.5 w-3.5" />
                  {w.jumlah_petugas.toLocaleString("id-ID")} petugas
                </span>
              </td>
              <td className="px-4 align-middle text-xs text-muted-foreground">
                {w.last_update
                  ? new Date(w.last_update).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" })
                  : <span className="italic">Belum sinkron</span>}
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function WilayahDetailDrawer({
  wilayah,
  onClose,
}: {
  wilayah: WilayahAggregate | null;
  onClose: () => void;
}) {
  const navigate = useNavigate();
  return (
    <Sheet open={!!wilayah} onOpenChange={(o) => { if (!o) onClose(); }}>
      <SheetContent side="right" className="w-full sm:max-w-lg overflow-y-auto">
        {wilayah && (
          <>
            <SheetHeader>
              <div className="flex items-center gap-2">
                <span className="grid h-9 w-9 place-items-center rounded-lg bg-primary/10 text-primary">
                  <MapPin className="h-4 w-4" />
                </span>
                <div className="min-w-0">
                  <SheetTitle className="truncate">{wilayah.nama}</SheetTitle>
                  <p className="text-xs text-muted-foreground">Profil {wilayah.level}</p>
                </div>
              </div>
            </SheetHeader>

            <div className="mt-4 space-y-4">
              <div className="rounded-xl border border-border bg-card p-3">
                <div className="flex items-center justify-between text-xs text-muted-foreground">
                  <span>Progress Keseluruhan</span>
                  <span className="font-semibold text-foreground tabular-nums">{wilayah.progres}%</span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-muted">
                  <div className="h-full rounded-full bg-primary" style={{ width: `${wilayah.progres}%` }} />
                </div>
                <div className="mt-1.5 flex justify-between text-[11px] text-muted-foreground">
                  <span>Realisasi <strong className="text-foreground">{wilayah.realisasi.toLocaleString("id-ID")}</strong></span>
                  <span>Target <strong className="text-foreground">{wilayah.target.toLocaleString("id-ID")}</strong></span>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2 text-xs">
                <MiniStat label="Status" value={
                  <span className={cn("inline-block rounded-full border px-2 py-0.5 text-[10px] font-semibold", statusTone(wilayah.status))}>{wilayah.status}</span>
                } />
                <MiniStat label="Petugas" value={<span className="tabular-nums">{wilayah.jumlah_petugas}</span>} />
                <MiniStat label="Kegiatan" value={<span className="tabular-nums">{wilayah.jumlah_kegiatan}</span>} />
              </div>

              <div className="rounded-xl border border-border bg-card p-3">
                <div className="mb-2 flex items-center justify-between">
                  <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
                    <ClipboardList className="h-3.5 w-3.5" /> Kegiatan di wilayah ini
                  </span>
                  <span className="text-[11px] text-muted-foreground tabular-nums">{wilayah.kegiatan_detail.length}</span>
                </div>
                {wilayah.kegiatan_detail.length === 0 ? (
                  <p className="text-xs italic text-muted-foreground">Belum ada kegiatan.</p>
                ) : (
                  <ul className="space-y-2">
                    {wilayah.kegiatan_detail.map((k) => (
                      <li key={k.id}>
                        <button
                          type="button"
                          onClick={() => { onClose(); navigate({ to: "/kegiatan/$id", params: { id: k.id } }); }}
                          className="group w-full rounded-lg border border-border bg-background p-2.5 text-left transition hover:-translate-y-[1px] hover:border-primary/50 hover:shadow-soft"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <p className="line-clamp-2 text-sm font-medium text-foreground group-hover:text-primary">
                              {k.nama}
                            </p>
                            <ChevronRight className="mt-0.5 h-4 w-4 shrink-0 text-muted-foreground transition group-hover:translate-x-0.5 group-hover:text-primary" />
                          </div>
                          <div className="mt-2 flex items-center gap-2">
                            <div className="h-1.5 flex-1 overflow-hidden rounded-full bg-muted">
                              <div className="h-full rounded-full bg-primary" style={{ width: `${k.progres}%` }} />
                            </div>
                            <span className="w-9 text-[11px] font-semibold tabular-nums">{k.progres}%</span>
                          </div>
                          <div className="mt-2 flex items-center gap-2 text-[11px]">
                            <span className={cn("inline-block rounded-full border px-2 py-0.5 font-semibold", statusTone(k.status))}>{k.status}</span>
                            <SyncBadge status={k.sync_status} />
                          </div>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <DrawerList
                icon={<Users className="h-3.5 w-3.5" />}
                title="Petugas"
                count={wilayah.petugas_names.length}
                items={wilayah.petugas_names}
              />

              <div className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
                <CalendarClock className="h-3.5 w-3.5" />
                {wilayah.last_update
                  ? `Sinkronisasi terakhir ${new Date(wilayah.last_update).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" })}`
                  : "Belum pernah disinkronkan"}
              </div>
            </div>
          </>
        )}
      </SheetContent>
    </Sheet>
  );
}

function SyncBadge({ status }: { status: WilayahKegiatanItem["sync_status"] }) {
  if (status === "berhasil") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2 py-0.5 text-emerald-700 dark:border-emerald-900/50 dark:bg-emerald-900/20 dark:text-emerald-300">
        <CheckCircle2 className="h-3 w-3" /> Sinkron Berhasil
      </span>
    );
  }
  if (status === "gagal") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-red-200 bg-red-50 px-2 py-0.5 text-red-700 dark:border-red-900/50 dark:bg-red-900/20 dark:text-red-300">
        <AlertTriangle className="h-3 w-3" /> Sinkron Gagal
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-border bg-muted px-2 py-0.5 text-muted-foreground">
      <CircleDashed className="h-3 w-3" /> Belum Sinkron
    </span>
  );
}

function MiniStat({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="rounded-lg border border-border bg-card px-2.5 py-2">
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <div className="mt-0.5 text-sm font-semibold">{value}</div>
    </div>
  );
}

function DrawerList({ icon, title, count, items }: {
  icon: React.ReactNode; title: string; count: number; items: string[];
}) {
  return (
    <div className="rounded-xl border border-border bg-card p-3">
      <div className="mb-2 flex items-center justify-between">
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-foreground">
          {icon} {title}
        </span>
        <span className="text-[11px] text-muted-foreground tabular-nums">{count}</span>
      </div>
      {items.length === 0 ? (
        <p className="text-xs italic text-muted-foreground">Belum ada data.</p>
      ) : (
        <ul className="max-h-56 space-y-1 overflow-y-auto pr-1 text-xs">
          {items.map((it) => (
            <li key={it} className="rounded-md border border-border bg-background px-2 py-1.5 text-foreground">
              {it}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

function TableSkeleton() {
  return (
    <div className="overflow-hidden rounded-xl border border-border bg-card shadow-soft">
      <div className="space-y-2 p-4">
        {Array.from({ length: 8 }).map((_, i) => (
          <Skeleton key={i} className="h-10 w-full" />
        ))}
      </div>
    </div>
  );
}