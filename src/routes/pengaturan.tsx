import { createFileRoute } from "@tanstack/react-router";
import { Settings as SettingsIcon } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { AuthGate } from "@/components/common/AuthGate";
import { useTheme } from "@/lib/theme";
import { Switch } from "@/components/ui/switch";

export const Route = createFileRoute("/pengaturan")({
  head: () => ({
    meta: [
      { title: "Pengaturan — SIMOBPS" },
      { name: "description", content: "Pengaturan aplikasi SIMOBPS." },
    ],
  }),
  component: PengaturanPage,
});

function PengaturanPage() {
  return (
    <AuthGate adminOnly>
      <Inner />
    </AuthGate>
  );
}

function Inner() {
  const { theme, toggle } = useTheme();
  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Pengaturan"
        description="Konfigurasi tampilan dan aplikasi."
        icon={<SettingsIcon className="h-5 w-5" />}
      />
      <div className="space-y-3">
        <Row
          title="Mode Gelap"
          description="Aktifkan tampilan dark mode untuk seluruh dashboard."
          control={<Switch checked={theme === "dark"} onCheckedChange={toggle} />}
        />
        <Row title="Nama Instansi" description="BPS Kota Gunungsitoli" control={<span className="text-xs text-muted-foreground">Tetap</span>} />
        <Row title="Sumber Data Utama" description="Google Spreadsheet (terhubung fase berikutnya)" control={<span className="text-xs text-muted-foreground">Belum aktif</span>} />
      </div>
    </div>
  );
}

function Row({ title, description, control }: { title: string; description: string; control: React.ReactNode }) {
  return (
    <div className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-4 rounded-2xl border border-border bg-card p-5 shadow-soft">
      <div className="min-w-0">
        <p className="truncate text-sm font-semibold">{title}</p>
        <p className="truncate text-xs text-muted-foreground">{description}</p>
      </div>
      <div className="shrink-0">{control}</div>
    </div>
  );
}