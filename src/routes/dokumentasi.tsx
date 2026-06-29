import { createFileRoute } from "@tanstack/react-router";
import { Camera } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { EmptyState } from "@/components/common/EmptyState";

export const Route = createFileRoute("/dokumentasi")({
  head: () => ({
    meta: [
      { title: "Dokumentasi — SIMOBPS" },
      { name: "description", content: "Dokumentasi kegiatan lapangan BPS Kota Gunungsitoli." },
    ],
  }),
  component: DokumentasiPage,
});

function DokumentasiPage() {
  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Dokumentasi"
        description="Galeri foto kegiatan lapangan."
        icon={<Camera className="h-5 w-5" />}
      />
      <EmptyState
        icon={Camera}
        title="Belum ada dokumentasi"
        description="Dokumentasi akan otomatis tersinkron dari Google Drive pada fase berikutnya."
      />
    </div>
  );
}