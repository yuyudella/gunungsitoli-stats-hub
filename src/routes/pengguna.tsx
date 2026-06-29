import { createFileRoute } from "@tanstack/react-router";
import { Users } from "lucide-react";
import { PageHeader } from "@/components/common/PageHeader";
import { AuthGate } from "@/components/common/AuthGate";

export const Route = createFileRoute("/pengguna")({
  head: () => ({
    meta: [
      { title: "Pengguna — SIMOBPS" },
      { name: "description", content: "Manajemen pengguna SIMOBPS." },
    ],
  }),
  component: PenggunaPage,
});

const DEMO = [
  { username: "admin", nama: "Administrator SIMOBPS", role: "Admin" },
  { username: "pengguna", nama: "Pegawai BPS", role: "Pengguna" },
];

function PenggunaPage() {
  return (
    <AuthGate adminOnly>
      <div className="animate-fade-up">
        <PageHeader
          title="Manajemen Pengguna"
          description="Daftar pengguna SIMOBPS."
          icon={<Users className="h-5 w-5" />}
        />
        <div className="grid gap-3 sm:grid-cols-2">
          {DEMO.map((u) => (
            <div key={u.username} className="flex items-center gap-3 rounded-2xl border border-border bg-card p-4 shadow-soft">
              <span className="grid h-11 w-11 shrink-0 place-items-center rounded-xl bg-primary text-sm font-bold text-primary-foreground">
                {u.nama.split(" ").map((p) => p[0]).slice(0, 2).join("")}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-semibold">{u.nama}</p>
                <p className="truncate text-xs text-muted-foreground">@{u.username}</p>
              </div>
              <span className="rounded-full border border-border bg-muted px-2.5 py-1 text-[11px] font-semibold">
                {u.role}
              </span>
            </div>
          ))}
        </div>
      </div>
    </AuthGate>
  );
}