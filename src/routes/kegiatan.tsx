import { createFileRoute } from "@tanstack/react-router";
import { ClipboardList, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/common/PageHeader";
import { KegiatanCard } from "@/components/dashboard/KegiatanCard";
import { Pagination } from "@/components/common/Pagination";
import { EmptyState } from "@/components/common/EmptyState";
import { KEGIATAN_LIST } from "@/lib/dummy-data";

export const Route = createFileRoute("/kegiatan")({
  head: () => ({
    meta: [
      { title: "Kegiatan — SIMOBPS" },
      { name: "description", content: "Daftar seluruh kegiatan statistik BPS Kota Gunungsitoli." },
    ],
  }),
  component: KegiatanPage,
});

const PAGE_SIZE = 10;

function KegiatanPage() {
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");

  const filtered = useMemo(
    () =>
      KEGIATAN_LIST.filter((k) =>
        q ? k.nama.toLowerCase().includes(q.toLowerCase()) || k.penanggungJawab.toLowerCase().includes(q.toLowerCase()) : true,
      ),
    [q],
  );
  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const current = filtered.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  return (
    <div className="animate-fade-up">
      <PageHeader
        title="Daftar Kegiatan"
        description={`${filtered.length} kegiatan ditemukan`}
        icon={<ClipboardList className="h-5 w-5" />}
        actions={
          <div className="relative w-full max-w-xs">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
            <input
              value={q}
              onChange={(e) => {
                setQ(e.target.value);
                setPage(1);
              }}
              placeholder="Cari kegiatan…"
              className="h-10 w-full rounded-xl border border-input bg-card pl-9 pr-3 text-sm outline-none focus:border-ring focus:shadow-soft"
            />
          </div>
        }
      />

      {current.length === 0 ? (
        <EmptyState icon={ClipboardList} title="Tidak ada kegiatan" description="Coba ubah kata kunci pencarian." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {current.map((k) => (
            <KegiatanCard key={k.id} k={k} />
          ))}
        </div>
      )}

      <Pagination page={page} totalPages={totalPages} onChange={setPage} />
    </div>
  );
}