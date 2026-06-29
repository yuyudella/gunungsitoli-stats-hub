import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ClipboardList } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { Button } from "@/components/ui/button";
import { KEGIATAN_LIST, statusTone } from "@/lib/dummy-data";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/detail-kegiatan/$id")({
  head: ({ params }) => ({
    meta: [
      { title: `Detail Kegiatan ${params.id} — SIMOBPS` },
      { name: "description", content: "Detail kegiatan statistik BPS Kota Gunungsitoli." },
    ],
  }),
  component: DetailPage,
});

function DetailPage() {
  const { id } = Route.useParams();
  const k = KEGIATAN_LIST.find((x) => x.id === id);

  return (
    <div className="animate-fade-up">
      <PageHeader
        title={k?.nama ?? `Kegiatan ${id}`}
        description="Halaman detail (placeholder fase 1)"
        icon={<ClipboardList className="h-5 w-5" />}
        actions={
          <Button asChild variant="outline">
            <Link to="/kegiatan">
              <ArrowLeft className="mr-2 h-4 w-4" /> Kembali
            </Link>
          </Button>
        }
      />

      <div className="rounded-2xl border border-border bg-card p-6 shadow-soft">
        {k ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-2">
              <span className={cn("rounded-full border px-2.5 py-1 text-[11px] font-semibold", statusTone(k.status))}>{k.status}</span>
              <span className="text-xs text-muted-foreground">ID: {k.id}</span>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <Info label="Penanggung Jawab" value={k.penanggungJawab} />
              <Info label="Deadline" value={new Date(k.deadline).toLocaleDateString("id-ID", { day: "2-digit", month: "long", year: "numeric" })} />
              <Info label="Target" value={k.target.toLocaleString("id-ID")} />
              <Info label="Realisasi" value={k.realisasi.toLocaleString("id-ID")} />
              <Info label="Jumlah Wilayah" value={`${k.jumlahWilayah}`} />
              <Info label="Jumlah Petugas" value={`${k.jumlahPetugas}`} />
            </div>
            <div className="rounded-xl border border-dashed border-border bg-muted/40 p-5 text-sm text-muted-foreground">
              Detail penuh kegiatan akan ditampilkan setelah integrasi Google Sheets diaktifkan pada fase berikutnya.
            </div>
          </div>
        ) : (
          <p className="text-sm text-muted-foreground">Kegiatan tidak ditemukan.</p>
        )}
      </div>
    </div>
  );
}

function Info({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-xl border border-border bg-muted/30 p-4">
      <p className="text-[11px] uppercase tracking-wider text-muted-foreground">{label}</p>
      <p className="mt-1 text-sm font-semibold">{value}</p>
    </div>
  );
}