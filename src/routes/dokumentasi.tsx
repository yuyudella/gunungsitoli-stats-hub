import { createFileRoute } from "@tanstack/react-router";
import { BookOpen } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";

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
  const rows: Array<[string, string, string]> = [
    ["nama_kegiatan", "kegiatan.nama", "Dashboard, Detail, Filter"],
    ["tahun", "kegiatan.tahun", "Dashboard, Filter"],
    ["penanggung_jawab", "kegiatan.penanggung_jawab", "Dashboard, Filter"],
    ["status (spreadsheet)", "kegiatan.status (raw)", "Disimpan untuk audit; status UI dihitung otomatis"],
    ["tanggal_mulai", "kegiatan.tanggal_mulai", "Status otomatis"],
    ["deadline", "kegiatan.deadline", "Dashboard, Detail, Status otomatis"],
    ["total_target", "kegiatan.target", "Dashboard, Detail"],
    ["realisasi", "Σ progress_wilayah.realisasi", "Dihitung otomatis"],
    ["level_wilayah", "kegiatan.level_wilayah", "Label dinamis (Kecamatan/Desa/SLS/…)"],
    ["last_sync", "kegiatan.last_update", "Dashboard"],
    ["keterangan", "kegiatan.keterangan", "Detail"],
    ["nama_wilayah", "progress_wilayah.nama_wilayah", "Detail, Autocomplete"],
    ["nama_petugas", "progress_petugas.nama_petugas", "Detail, Autocomplete"],
  ];
  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Dokumentasi"
        description="Data dictionary: pemetaan Spreadsheet → Database → UI."
        icon={<BookOpen className="h-5 w-5" />}
      />
      <section className="overflow-x-auto rounded-2xl border border-border bg-card p-4 shadow-soft">
        <table className="w-full text-sm">
          <thead className="text-xs uppercase text-muted-foreground">
            <tr>
              <th className="px-3 py-2 text-left">Field Spreadsheet</th>
              <th className="px-3 py-2 text-left">Database</th>
              <th className="px-3 py-2 text-left">Digunakan di</th>
            </tr>
          </thead>
          <tbody>
            {rows.map(([a, b, c]) => (
              <tr key={a} className="border-t border-border">
                <td className="px-3 py-2 font-medium">{a}</td>
                <td className="px-3 py-2 font-mono text-xs">{b}</td>
                <td className="px-3 py-2 text-muted-foreground">{c}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </section>
      <p className="mt-4 text-xs text-muted-foreground">
        Status kegiatan & progress dihitung otomatis dari data (Realisasi/Target, deadline, tanggal mulai). Status spreadsheet tetap disimpan untuk audit, namun UI selalu memakai status terhitung.
      </p>
    </div>
  );
}