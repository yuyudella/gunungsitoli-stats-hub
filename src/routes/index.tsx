import { createFileRoute, Link } from "@tanstack/react-router";
import {
  Activity,
  CheckCircle2,
  ClipboardList,
  Clock,
  LayoutDashboard,
  RefreshCcw,
  Users,
  ArrowRight,
  TrendingUp,
} from "lucide-react";
import { KpiCard } from "@/components/dashboard/KpiCard";
import { KegiatanCard } from "@/components/dashboard/KegiatanCard";
import { StatusKegiatanChart, TargetRealisasiChart } from "@/components/dashboard/Charts";
import { PageHeader } from "@/components/common/PageHeader";
import { KEGIATAN_LIST, KPI } from "@/lib/dummy-data";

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
  const highlights = KEGIATAN_LIST.slice(0, 4);
  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Dashboard Umum"
        description="Ringkasan progres kegiatan statistik BPS Kota Gunungsitoli."
        icon={<LayoutDashboard className="h-5 w-5" />}
      />

      <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-6">
        <KpiCard label="Total Kegiatan" value={KPI.totalKegiatan} icon={ClipboardList} tone="primary" />
        <KpiCard label="Sedang Berjalan" value={KPI.berjalan} icon={Activity} tone="accent" />
        <KpiCard label="Selesai" value={KPI.selesai} icon={CheckCircle2} tone="success" />
        <KpiCard label="Terlambat" value={KPI.terlambat} icon={Clock} tone="destructive" />
        <KpiCard label="Jumlah Petugas" value={KPI.jumlahPetugas} icon={Users} tone="primary" />
        <KpiCard label="Sinkronisasi" value={KPI.syncTerakhir} icon={RefreshCcw} tone="muted" hint="Terakhir disinkronkan" />
      </section>

      <section className="mt-6 grid gap-4 lg:grid-cols-3">
        <div className="rounded-2xl border border-border bg-card p-5 shadow-soft lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-base font-semibold">Target vs Realisasi</h2>
              <p className="text-xs text-muted-foreground">Progres bulanan tahun berjalan</p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-success/10 px-2 py-1 text-[11px] font-semibold text-success">
              <TrendingUp className="h-3 w-3" /> +12% MoM
            </span>
          </div>
          <div className="h-72">
            <TargetRealisasiChart />
          </div>
        </div>
        <div className="rounded-2xl border border-border bg-card p-5 shadow-soft">
          <h2 className="text-base font-semibold">Status Kegiatan</h2>
          <p className="text-xs text-muted-foreground">Distribusi seluruh kegiatan aktif</p>
          <div className="h-72">
            <StatusKegiatanChart />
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
        <div className="grid gap-4 md:grid-cols-2">
          {highlights.map((k) => (
            <KegiatanCard key={k.id} k={k} />
          ))}
        </div>
      </section>
    </div>
  );
}
