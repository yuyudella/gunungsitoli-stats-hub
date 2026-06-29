import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Inbox, Map, MapPin } from "lucide-react";
import { useMemo } from "react";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";
import { getDashboardData } from "@/lib/dashboard.functions";
import { getWilayahAggregate } from "@/lib/wilayah.functions";

export const Route = createFileRoute("/wilayah")({
  head: () => ({
    meta: [
      { title: "Monitoring Wilayah — SIMOBPS" },
      { name: "description", content: "Monitoring progres kegiatan per wilayah kecamatan." },
    ],
  }),
  component: WilayahPage,
});

function WilayahPage() {
  const { data } = useQuery({ queryKey: ["wilayah-agg"], queryFn: () => getWilayahAggregate() });
  const list = data ?? [];
  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Monitoring Wilayah"
        description="Progres seluruh kecamatan di Kota Gunungsitoli."
        icon={<Map className="h-5 w-5" />}
      />
      {list.length === 0 ? (
        <EmptyState icon={Inbox} title="Belum ada data wilayah" description="Jalankan sinkronisasi terlebih dahulu." />
      ) : (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {list.map((w) => (
          <div key={w.nama} className="rounded-2xl border border-border bg-card p-5 shadow-soft transition hover:-translate-y-0.5 hover:shadow-soft-lg">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <p className="text-xs uppercase tracking-wider text-muted-foreground">Kecamatan</p>
                <h3 className="mt-1 truncate text-base font-semibold">{w.nama}</h3>
              </div>
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary">
                <MapPin className="h-5 w-5" />
              </span>
            </div>
            <div className="mt-4">
              <div className="flex items-baseline justify-between text-xs">
                <span className="text-muted-foreground">Progres</span>
                <span className="text-2xl font-bold text-foreground">{w.progres}%</span>
              </div>
              <div className="mt-2 h-2 overflow-hidden rounded-full bg-muted">
                <div className="h-full rounded-full bg-gradient-to-r from-primary to-accent" style={{ width: `${w.progres}%` }} />
              </div>
              <div className="mt-2 flex justify-between text-[11px] text-muted-foreground">
                <span>Realisasi <span className="font-semibold text-foreground">{w.realisasi.toLocaleString("id-ID")}</span></span>
                <span>Target <span className="font-semibold text-foreground">{w.target.toLocaleString("id-ID")}</span></span>
              </div>
              <p className="mt-2 text-[10px] text-muted-foreground">{w.jumlah_kegiatan} kegiatan</p>
            </div>
          </div>
        ))}
      </div>
      )}
    </div>
  );
}