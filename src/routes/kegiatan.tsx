import { createFileRoute } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { ClipboardList, Filter, Search } from "lucide-react";
import { useMemo, useState } from "react";
import { PageHeader } from "@/components/common/PageHeader";
import { KegiatanCard } from "@/components/dashboard/KegiatanCard";
import { Pagination } from "@/components/common/Pagination";
import { EmptyState } from "@/components/common/EmptyState";
import { CardSkeleton } from "@/components/common/Skeletons";
import { getDashboardData } from "@/lib/dashboard.functions";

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

type SortKey = "terbaru" | "deadline" | "nama" | "progress";

function KegiatanPage() {
  const [page, setPage] = useState(1);
  const [q, setQ] = useState("");
  const [tahun, setTahun] = useState<string>("");
  const [status, setStatus] = useState<string>("");
  const [pj, setPj] = useState<string>("");
  const [levelWilayah, setLevelWilayah] = useState<string>("");
  const [wilayah, setWilayah] = useState<string>("");
  const [petugas, setPetugas] = useState<string>("");
  const [sort, setSort] = useState<SortKey>("terbaru");

  const { data, isLoading } = useQuery({
    queryKey: ["dashboard"],
    queryFn: () => getDashboardData(),
  });

  const filtered = useMemo(() => {
    const list = data?.kegiatan ?? [];
    const needle = q.trim().toLowerCase();
    const wn = wilayah.trim().toLowerCase();
    const pn = petugas.trim().toLowerCase();
    const out = list.filter((k) => {
      if (needle) {
        const hay = `${k.nama} ${k.penanggung_jawab} ${k.status} ${k.tahun ?? ""}`.toLowerCase();
        if (!hay.includes(needle)) return false;
      }
      if (tahun && String(k.tahun ?? "") !== tahun) return false;
      if (status && k.status !== status) return false;
      if (pj && k.penanggung_jawab !== pj) return false;
      if (levelWilayah && k.level_wilayah !== levelWilayah) return false;
      if (wn && !k.wilayah_names.some((n) => n.toLowerCase().includes(wn))) return false;
      if (pn && !k.petugas_names.some((n) => n.toLowerCase().includes(pn))) return false;
      return true;
    });
    out.sort((a, b) => {
      if (sort === "nama") return a.nama.localeCompare(b.nama);
      if (sort === "progress") return b.persentase - a.persentase;
      if (sort === "deadline") {
        const ad = a.deadline ? new Date(a.deadline).getTime() : Infinity;
        const bd = b.deadline ? new Date(b.deadline).getTime() : Infinity;
        return ad - bd;
      }
      const au = a.last_update ? new Date(a.last_update).getTime() : 0;
      const bu = b.last_update ? new Date(b.last_update).getTime() : 0;
      return bu - au;
    });
    return out;
  }, [data, q, tahun, status, pj, levelWilayah, wilayah, petugas, sort]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / PAGE_SIZE));
  const safePage = Math.min(page, totalPages);
  const current = filtered.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE);
  const facets = data?.facets ?? { tahun: [], status: [], penanggungJawab: [], levelWilayah: [], wilayah: [], petugas: [] };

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
              placeholder="Cari nama, petugas, status…"
              className="h-10 w-full rounded-xl border border-input bg-card pl-9 pr-3 text-sm outline-none focus:border-ring focus:shadow-soft"
            />
          </div>
        }
      />

      <div className="mb-4 flex flex-wrap items-center gap-2 rounded-2xl border border-border bg-card p-3 shadow-soft">
        <span className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground">
          <Filter className="h-3.5 w-3.5" /> Filter
        </span>
        <FilterSelect value={tahun} onChange={(v) => { setTahun(v); setPage(1); }} label="Tahun" options={facets.tahun.map((t) => String(t))} />
        <FilterSelect value={status} onChange={(v) => { setStatus(v); setPage(1); }} label="Status" options={facets.status} />
        <FilterSelect value={pj} onChange={(v) => { setPj(v); setPage(1); }} label="Penanggung Jawab" options={facets.penanggungJawab} />
        <FilterSelect value={levelWilayah} onChange={(v) => { setLevelWilayah(v); setPage(1); }} label="Level Wilayah" options={facets.levelWilayah} />
        <AutocompleteInput value={wilayah} onChange={(v) => { setWilayah(v); setPage(1); }} placeholder="Cari wilayah…" options={facets.wilayah} listId="wilayah-list" />
        <AutocompleteInput value={petugas} onChange={(v) => { setPetugas(v); setPage(1); }} placeholder="Cari petugas…" options={facets.petugas} listId="petugas-list" />
        <div className="ml-auto flex items-center gap-2 text-xs">
          <span className="text-muted-foreground">Urutkan</span>
          <select
            value={sort}
            onChange={(e) => setSort(e.target.value as SortKey)}
            className="h-8 rounded-lg border border-input bg-background px-2 text-xs outline-none focus:border-ring"
          >
            <option value="terbaru">Terbaru</option>
            <option value="deadline">Deadline</option>
            <option value="nama">Nama</option>
            <option value="progress">Progress</option>
          </select>
        </div>
      </div>

      {isLoading ? (
        <div className="grid gap-4 md:grid-cols-2">
          <CardSkeleton /><CardSkeleton /><CardSkeleton /><CardSkeleton />
        </div>
      ) : current.length === 0 ? (
        <EmptyState icon={ClipboardList} title="Tidak ada kegiatan" description="Coba ubah kata kunci pencarian." />
      ) : (
        <div className="grid gap-4 md:grid-cols-2">
          {current.map((k) => (
            <KegiatanCard key={k.id} k={k} />
          ))}
        </div>
      )}

      <Pagination page={safePage} totalPages={totalPages} onChange={setPage} />
    </div>
  );
}

function FilterSelect({ label, value, onChange, options }: {
  label: string; value: string; onChange: (v: string) => void; options: string[];
}) {
  return (
    <select
      value={value}
      onChange={(e) => onChange(e.target.value)}
      className="h-8 rounded-lg border border-input bg-background px-2 text-xs outline-none focus:border-ring"
    >
      <option value="">{label}: Semua</option>
      {options.map((o) => <option key={o} value={o}>{o}</option>)}
    </select>
  );
}

function AutocompleteInput({ value, onChange, placeholder, options, listId }: {
  value: string; onChange: (v: string) => void; placeholder: string; options: string[]; listId: string;
}) {
  return (
    <>
      <input
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        list={listId}
        className="h-8 w-44 rounded-lg border border-input bg-background px-2 text-xs outline-none focus:border-ring"
      />
      <datalist id={listId}>
        {options.map((o) => <option key={o} value={o} />)}
      </datalist>
    </>
  );
}