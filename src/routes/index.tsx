import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  Calendar,
  CheckCircle2,
  ClipboardList,
  Clock,
  LayoutDashboard,
  MapPin,
  RefreshCcw,
  Users,
  User,
  ArrowRight,
  TrendingUp,
  Gauge,
} from "lucide-react";
import { KpiCard } from "@/components/dashboard/KpiCard";
import { statusTone } from "@/components/dashboard/KegiatanCard";
import { StatusKegiatanChart, TargetRealisasiChart } from "@/components/dashboard/Charts";
import { PageHeader } from "@/components/common/PageHeader";
import { KpiSkeleton } from "@/components/common/Skeletons";
import { EmptyState } from "@/components/common/EmptyState";
import { getDashboardData, type DashboardKegiatan } from "@/lib/dashboard.functions";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Dashboard — SIMOBPS" },
      { name: "description", content: "Ringkasan monitoring kegiatan statistik BPS Kota Gunungsitoli." },
      { property: "og:title", content: "Dashboard SIMOBPS" },
      { property: "og:description", content: "Pantau ringkasan kegiatan, target, dan realisasi." },
    ],
  }),
  component: DashboardPage,
});

function DashboardPage() {
  const { data, isLoading } = useQuery({
    queryKey: ["dashboard"],
    queryFn: () => getDashboardData(),
  });

  const list = data?.kegiatan ?? [];
  const recent = [...list]
    .sort((a, b) => {
      const ta = a.last_update ? new Date(a.last_update).getTime() : 0;
      const tb = b.last_update ? new Date(b.last_update).getTime() : 0;
      return tb - ta;
    })
    .slice(0, 5);
  const kpi = data?.kpi;
  const syncLabel = kpi?.syncTerakhir
    ? new Date(kpi.syncTerakhir).toLocaleString("id-ID", { dateStyle: "medium", timeStyle: "short" })
    : "Belum disinkron";

  // Chart aggregations: top 8 kegiatan target vs realisasi
  const top = [...list].sort((a, b) => b.target - a.target).slice(0, 8);
  const chartLabels = top.map((k) => (k.nama.length > 18 ? k.nama.slice(0, 16) + "…" : k.nama));
  const chartTarget = top.map((k) => k.target);
  const chartReal = top.map((k) => k.realisasi);
  const statusValues = kpi
    ? [kpi.berjalan, kpi.selesai, kpi.terlambat, Math.max(0, kpi.total - kpi.berjalan - kpi.selesai - kpi.terlambat)]
    : [0, 0, 0, 0];

  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Dashboard Umum"
        description="Ringkasan progres kegiatan statistik BPS Kota Gunungsitoli."
        icon={<LayoutDashboard className="h-5 w-5" />}
      />

      {isLoading || !kpi ? (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-7">
          {Array.from({ length: 7 }).map((_, i) => <KpiSkeleton key={i} />)}
        </section>
      ) : (
        <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-7">
          <KpiCard label="Total Kegiatan" value={kpi.total} icon={ClipboardList} tone="primary" />
          <KpiCard label="Sedang Berjalan" value={kpi.berjalan} icon={Activity} tone="accent" />
          <KpiCard label="Selesai" value={kpi.selesai} icon={CheckCircle2} tone="success" />
          <KpiCard label="Terlambat" value={kpi.terlambat} icon={Clock} tone="destructive" />
          <KpiCard label="Jumlah Petugas" value={kpi.jumlahPetugas} icon={Users} tone="primary" />
          <KpiCard label="Jumlah Wilayah" value={kpi.jumlahWilayah} icon={MapPin} tone="accent" />
          <KpiCard label="Sinkronisasi" value={syncLabel} icon={RefreshCcw} tone="muted" hint="Terakhir disinkronkan" />
        </section>
      )}

      <section className="mt-6 grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-border bg-card p-5 shadow-soft lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold">Target vs Realisasi</h2>
              <p className="text-xs text-muted-foreground">Top {top.length} kegiatan berdasarkan target</p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-success/10 px-2 py-1 text-[11px] font-semibold text-success">
              <TrendingUp className="h-3 w-3" /> Live
            </span>
          </div>
          <div className="h-72">
            {top.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-muted-foreground">Belum ada data</div>
            ) : (
              <TargetRealisasiChart labels={chartLabels} target={chartTarget} realisasi={chartReal} />
            )}
          </div>
        </div>
        <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
          <h2 className="text-base font-semibold">Status Kegiatan</h2>
          <p className="text-xs text-muted-foreground">Distribusi seluruh kegiatan aktif</p>
          <div className="h-72">
            <StatusKegiatanChart labels={["Berjalan", "Selesai", "Terlambat", "Lainnya"]} values={statusValues} />
          </div>
        </div>
      </section>

      {kpi && (
        <section className="mt-6 rounded-2xl border border-border bg-card p-5 shadow-soft">
          <div className="flex items-center gap-2">
            <Gauge className="h-4 w-4 text-primary" />
            <h2 className="text-base font-semibold">Ringkasan Monitoring</h2>
          </div>
          <p className="text-xs text-muted-foreground">Indikator cepat untuk pimpinan</p>
          <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
            <RingkasanItem label="Kegiatan Aktif" value={kpi.total.toLocaleString("id-ID")} tone="primary" />
            <RingkasanItem label="Wilayah Selesai" value={kpi.wilayahSelesai.toLocaleString("id-ID")} tone="success" />
            <RingkasanItem label="Wilayah Terlambat" value={kpi.wilayahTerlambat.toLocaleString("id-ID")} tone="destructive" />
            <RingkasanItem label="Petugas Aktif" value={kpi.jumlahPetugas.toLocaleString("id-ID")} tone="accent" />
            <RingkasanItem label="Progress Rata-rata" value={`${kpi.progressRata}%`} tone="primary" />
            <RingkasanItem label="Sinkronisasi" value={syncLabel} tone="muted" small />
          </div>
        </section>
      )}

      <section className="mt-6">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold">Kegiatan Terbaru</h2>
            <p className="text-xs text-muted-foreground">5 kegiatan dengan update terbaru</p>
          </div>
          <Link
            to="/kegiatan"
            className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
          >
            Lihat semua <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        {isLoading ? (
          <div className="space-y-3">
            {Array.from({ length: 5 }).map((_, i) => (
              <div key={i} className="skeleton h-24 w-full rounded-2xl" />
            ))}
          </div>
        ) : recent.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="Belum ada kegiatan"
            description="Jalankan sinkronisasi pada halaman Diagnostik untuk mengambil data dari Google Drive."
          />
        ) : (
          <>
            <ul className="space-y-3">
              {recent.map((k) => (
                <RecentKegiatanRow key={k.id} k={k} />
              ))}
            </ul>
            <div className="mt-4 flex justify-center">
              <Link
                to="/kegiatan"
                className="inline-flex items-center gap-1.5 rounded-xl border border-border bg-card px-4 py-2 text-sm font-semibold text-primary shadow-soft transition hover:bg-secondary"
              >
                Lihat Semua Kegiatan <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </>
        )}
      </section>
    </div>
  );
}

function RecentKegiatanRow({ k }: { k: DashboardKegiatan }) {
  const level = k.level_wilayah || "Wilayah";
  const pct = k.has_target ? k.persentase : 0;
  return (
    <li className="rounded-2xl border border-border bg-card p-4 shadow-soft transition hover:-translate-y-0.5 hover:shadow-soft-lg">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="truncate text-sm font-semibold text-foreground">{k.nama}</h3>
            <span className={cn("rounded-full border px-2 py-0.5 text-[10px] font-semibold", statusTone(k.status))}>
              {k.status}
            </span>
          </div>
          <p className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-muted-foreground">
            <span className="inline-flex items-center gap-1"><User className="h-3 w-3" />{k.penanggung_jawab}</span>
            <span className="inline-flex items-center gap-1"><MapPin className="h-3 w-3" />{k.jumlah_wilayah} {level}</span>
            <span className="inline-flex items-center gap-1"><Users className="h-3 w-3" />{k.jumlah_petugas} petugas</span>
            {k.deadline && (
              <span className="inline-flex items-center gap-1"><Calendar className="h-3 w-3" />{new Date(k.deadline).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" })}</span>
            )}
            {k.last_update && (
              <span className="hidden sm:inline-flex items-center gap-1 text-muted-foreground">
                · Update {new Date(k.last_update).toLocaleDateString("id-ID", { day: "2-digit", month: "short" })}
              </span>
            )}
          </p>
        </div>
        <Link
          to="/kegiatan/$id"
          params={{ id: k.id }}
          className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground transition hover:bg-primary/90"
        >
          Lihat Detail <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
      <div className="mt-3 grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
        <div className="h-2 overflow-hidden rounded-full bg-muted">
          <div
            className="h-full rounded-full bg-gradient-to-r from-primary to-primary/70 transition-[width] duration-700"
            style={{ width: `${pct}%` }}
          />
        </div>
        <div className="flex items-baseline gap-3 text-[11px] text-muted-foreground tabular-nums">
          <span>Realisasi <span className="font-semibold text-foreground">{k.realisasi.toLocaleString("id-ID")}</span></span>
          <span>Target <span className="font-semibold text-foreground">{k.has_target ? k.target.toLocaleString("id-ID") : "—"}</span></span>
          <span className="font-semibold text-foreground">{k.has_target ? `${k.persentase}%` : "—"}</span>
        </div>
      </div>
    </li>
  );
}

function RingkasanItem({
  label, value, tone, small,
}: {
  label: string; value: string; tone: "primary" | "success" | "destructive" | "accent" | "muted"; small?: boolean;
}) {
  const toneCls =
    tone === "success" ? "text-success"
    : tone === "destructive" ? "text-destructive"
    : tone === "accent" ? "text-accent"
    : tone === "muted" ? "text-muted-foreground"
    : "text-primary";
  return (
    <div className="rounded-xl border border-border bg-muted/30 p-3">
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className={cn("mt-1.5 font-bold tabular-nums", small ? "text-sm" : "text-xl", toneCls)}>{value}</p>
    </div>
  );
}
