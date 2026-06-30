import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import {
  ClipboardList,
  LayoutDashboard,
  ArrowRight,
  TrendingUp,
  Gauge,
} from "lucide-react";
import { statusTone } from "@/components/dashboard/KegiatanCard";
import { StatusKegiatanChart, TargetRealisasiChart } from "@/components/dashboard/Charts";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { Skeleton } from "@/components/ui/skeleton";
import { getDashboardData } from "@/lib/dashboard.functions";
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
        icon={<LayoutDashboard className="h-4 w-4" />}
      />

      {/* Ringkasan Monitoring (KPI utama) */}
      {isLoading || !kpi ? (
        <section className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-8">
          {Array.from({ length: 8 }).map((_, i) => <Skeleton key={i} className="h-20 rounded-xl" />)}
        </section>
      ) : (
        <section className="rounded-xl border border-border bg-card p-4 shadow-soft">
          <div className="mb-3 flex items-center gap-2">
            <Gauge className="h-4 w-4 text-primary" />
            <h2 className="text-sm font-semibold">Ringkasan Monitoring</h2>
            <span className="ml-auto text-[11px] text-muted-foreground">Sinkron terakhir: {syncLabel}</span>
          </div>
          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-8">
            <RingkasanItem label="Total Kegiatan" value={kpi.total.toLocaleString("id-ID")} tone="primary" />
            <RingkasanItem label="Berjalan" value={kpi.berjalan.toLocaleString("id-ID")} tone="primary" />
            <RingkasanItem label="Selesai" value={kpi.selesai.toLocaleString("id-ID")} tone="success" />
            <RingkasanItem label="Terlambat" value={kpi.terlambat.toLocaleString("id-ID")} tone="destructive" />
            <RingkasanItem label="Wilayah Selesai" value={kpi.wilayahSelesai.toLocaleString("id-ID")} tone="success" />
            <RingkasanItem label="Wilayah Terlambat" value={kpi.wilayahTerlambat.toLocaleString("id-ID")} tone="destructive" />
            <RingkasanItem label="Jumlah Petugas" value={kpi.jumlahPetugas.toLocaleString("id-ID")} tone="muted" />
            <RingkasanItem label="Progress Rata-rata" value={`${kpi.progressRata}%`} tone="primary" />
          </div>
        </section>
      )}

      {/* Grafik */}
      <section className="mt-4 grid gap-4 lg:grid-cols-3">
        <div className="rounded-xl border border-border bg-card p-4 shadow-soft lg:col-span-2">
          <div className="mb-3 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-semibold">Target vs Realisasi</h2>
              <p className="text-[11px] text-muted-foreground">Top {top.length} kegiatan berdasarkan target</p>
            </div>
            <span className="inline-flex items-center gap-1 rounded-full bg-success/10 px-2 py-1 text-[11px] font-semibold text-success">
              <TrendingUp className="h-3 w-3" /> Live
            </span>
          </div>
          <div className="h-64">
            {top.length === 0 ? (
              <div className="flex h-full items-center justify-center text-xs text-muted-foreground">Belum ada data</div>
            ) : (
              <TargetRealisasiChart labels={chartLabels} target={chartTarget} realisasi={chartReal} />
            )}
          </div>
        </div>
        <div className="rounded-xl border border-border bg-card p-4 shadow-soft">
          <h2 className="text-sm font-semibold">Status Kegiatan</h2>
          <p className="text-[11px] text-muted-foreground">Distribusi seluruh kegiatan aktif</p>
          <div className="h-64">
            <StatusKegiatanChart labels={["Berjalan", "Selesai", "Terlambat", "Lainnya"]} values={statusValues} />
          </div>
        </div>
      </section>

      {/* Daftar Kegiatan Terbaru */}
      <section className="mt-4">
        <div className="mb-3 flex items-center justify-between">
          <div>
            <h2 className="text-sm font-semibold">Kegiatan Terbaru</h2>
            <p className="text-[11px] text-muted-foreground">5 kegiatan dengan update terbaru</p>
          </div>
          <Link
            to="/kegiatan"
            className="inline-flex items-center gap-1 rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs font-semibold text-primary shadow-soft transition hover:bg-secondary"
          >
            Lihat Semua <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        {isLoading ? (
          <div className="space-y-2 rounded-xl border border-border bg-card p-3 shadow-soft">
            {Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-9 w-full" />)}
          </div>
        ) : recent.length === 0 ? (
          <EmptyState
            icon={ClipboardList}
            title="Belum ada kegiatan"
            description="Jalankan sinkronisasi pada halaman Diagnostik untuk mengambil data dari Google Drive."
          />
        ) : (
          <div className="overflow-x-auto rounded-xl border border-border bg-card shadow-soft">
            <table className="w-full min-w-[700px] text-xs">
              <thead className="bg-muted/40 text-[10px] uppercase tracking-wide text-muted-foreground">
                <tr>
                  <th className="px-3 py-2 text-left">Nama Kegiatan</th>
                  <th className="px-3 py-2 text-left">Penanggung Jawab</th>
                  <th className="px-3 py-2 text-left">Progress</th>
                  <th className="px-3 py-2 text-left">Status</th>
                  <th className="px-3 py-2 text-left">Deadline</th>
                  <th className="px-3 py-2 text-right">Detail</th>
                </tr>
              </thead>
              <tbody>
                {recent.map((k) => (
                  <tr key={k.id} className="border-t border-border hover:bg-muted/30">
                    <td className="max-w-[280px] truncate px-3 py-2 font-medium text-foreground">{k.nama}</td>
                    <td className="max-w-[160px] truncate px-3 py-2 text-muted-foreground">{k.penanggung_jawab}</td>
                    <td className="px-3 py-2">
                      <div className="flex items-center gap-2">
                        <div className="h-1.5 w-20 overflow-hidden rounded-full bg-muted">
                          <div className="h-full rounded-full bg-primary" style={{ width: `${k.has_target ? k.persentase : 0}%` }} />
                        </div>
                        <span className="w-9 text-[11px] font-semibold tabular-nums">{k.has_target ? `${k.persentase}%` : "—"}</span>
                      </div>
                    </td>
                    <td className="px-3 py-2">
                      <span className={cn("rounded-full border px-2 py-0.5 text-[10px] font-semibold", statusTone(k.status))}>{k.status}</span>
                    </td>
                    <td className="px-3 py-2 text-[11px] text-muted-foreground">
                      {k.deadline ? new Date(k.deadline).toLocaleDateString("id-ID", { day: "2-digit", month: "short", year: "numeric" }) : "—"}
                    </td>
                    <td className="px-3 py-2 text-right">
                      <Link to="/kegiatan/$id" params={{ id: k.id }} className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-semibold text-primary hover:bg-primary/10">
                        Detail <ArrowRight className="h-3 w-3" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

function RingkasanItem({
  label, value, tone,
}: {
  label: string; value: string; tone: "primary" | "success" | "destructive" | "muted";
}) {
  const toneCls =
    tone === "success" ? "text-success"
    : tone === "destructive" ? "text-destructive"
    : tone === "muted" ? "text-muted-foreground"
    : "text-primary";
  return (
    <div className="rounded-lg border border-border bg-muted/30 px-3 py-2">
      <p className="text-[10px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className={cn("mt-1 text-lg font-bold tabular-nums", toneCls)}>{value}</p>
    </div>
  );
}
