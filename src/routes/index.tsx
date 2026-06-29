import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  Activity,
  CheckCircle2,
  ClipboardList,
  Clock,
  LayoutDashboard,
  MapPin,
  RefreshCcw,
  Users,
  ArrowRight,
  TrendingUp,
} from "lucide-react";
import { KpiCard } from "@/components/dashboard/KpiCard";
import { KegiatanCard } from "@/components/dashboard/KegiatanCard";
import { StatusKegiatanChart, TargetRealisasiChart } from "@/components/dashboard/Charts";
import { PageHeader } from "@/components/common/PageHeader";
import { CardSkeleton, KpiSkeleton } from "@/components/common/Skeletons";
import { EmptyState } from "@/components/common/EmptyState";
import { getDashboardData } from "@/lib/dashboard.functions";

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
  const highlights = list.slice(0, 4);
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

      <section className="mt-6">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-base font-semibold">Kegiatan Terbaru</h2>
            <p className="text-xs text-muted-foreground">Empat kegiatan dengan aktivitas terbaru</p>
          </div>
          <Link
            to="/kegiatan"
            className="inline-flex items-center gap-1 text-sm font-semibold text-primary hover:underline"
          >
            Lihat semua <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
        {isLoading ? (
          <div className="grid gap-4 md:grid-cols-2">
            <CardSkeleton /><CardSkeleton /><CardSkeleton /><CardSkeleton />
          </div>
        ) : highlights.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="Belum ada kegiatan"
            description="Jalankan sinkronisasi pada halaman Diagnostik untuk mengambil data dari Google Drive."
          />
        ) : (
          <div className="grid gap-4 md:grid-cols-2">
            {highlights.map((k) => (
              <KegiatanCard key={k.id} k={k} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}
