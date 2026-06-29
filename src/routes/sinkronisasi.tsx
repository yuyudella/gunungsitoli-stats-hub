import { createFileRoute } from "@tanstack/react-router";
import { RefreshCw, CheckCircle2, Loader2 } from "lucide-react";
import { useState } from "react";
import { PageHeader } from "@/components/common/PageHeader";
import { AuthGate } from "@/components/common/AuthGate";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";

export const Route = createFileRoute("/sinkronisasi")({
  head: () => ({
    meta: [
      { title: "Sinkronisasi — SIMOBPS" },
      { name: "description", content: "Sinkronisasi data dari Google Drive dan Google Sheets." },
    ],
  }),
  component: SinkronisasiPage,
});

function SinkronisasiPage() {
  return (
    <AuthGate>
      <SinkronisasiInner />
    </AuthGate>
  );
}

function SinkronisasiInner() {
  const [busy, setBusy] = useState(false);

  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Sinkronisasi Data"
        description="Tarik data terbaru dari Google Drive & Google Sheets."
        icon={<RefreshCw className="h-5 w-5" />}
      />

      <div className="rounded-2xl border border-border bg-card p-6 shadow-soft">
        <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4">
          <div className="min-w-0">
            <h2 className="text-base font-semibold">Status Sinkronisasi</h2>
            <p className="mt-1 flex items-center gap-1.5 text-xs text-success">
              <CheckCircle2 className="h-3.5 w-3.5" /> Terakhir berhasil: 2 jam lalu
            </p>
          </div>
          <Button
            disabled={busy}
            onClick={() => {
              setBusy(true);
              toast.info("Integrasi Google Drive akan diaktifkan pada fase berikutnya.");
              setTimeout(() => setBusy(false), 1200);
            }}
          >
            {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <RefreshCw className="mr-2 h-4 w-4" />}
            Sinkron Sekarang
          </Button>
        </div>

        <div className="mt-6 rounded-xl border border-dashed border-border bg-muted/40 p-5 text-sm text-muted-foreground">
          Modul sinkronisasi ini adalah <strong className="text-foreground">placeholder</strong>. Pada fase berikutnya akan
          terhubung dengan Google Drive API dan Google Sheets sebagai sumber data utama kegiatan.
        </div>
      </div>
    </div>
  );
}