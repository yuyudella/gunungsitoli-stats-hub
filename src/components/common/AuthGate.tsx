import { Link } from "@tanstack/react-router";
import { Lock, ShieldAlert } from "lucide-react";
import type { ReactNode } from "react";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { KpiSkeleton } from "./Skeletons";

interface AuthGateProps {
  children: ReactNode;
  adminOnly?: boolean;
}

export function AuthGate({ children, adminOnly }: AuthGateProps) {
  const { user, loading } = useAuth();

  if (loading) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <KpiSkeleton />
        <KpiSkeleton />
        <KpiSkeleton />
      </div>
    );
  }

  if (!user) {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center rounded-2xl border border-border bg-card p-8 text-center shadow-soft">
        <span className="grid h-14 w-14 place-items-center rounded-2xl bg-primary/10 text-primary">
          <Lock className="h-6 w-6" />
        </span>
        <h2 className="mt-4 text-lg font-semibold">Halaman ini memerlukan login</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Silakan masuk dengan akun BPS Kota Gunungsitoli untuk mengakses menu internal.
        </p>
        <Button asChild className="mt-5">
          <Link to="/login">Masuk Sekarang</Link>
        </Button>
      </div>
    );
  }

  if (adminOnly && user.role !== "admin") {
    return (
      <div className="mx-auto flex max-w-md flex-col items-center rounded-2xl border border-border bg-card p-8 text-center shadow-soft">
        <span className="grid h-14 w-14 place-items-center rounded-2xl bg-destructive/10 text-destructive">
          <ShieldAlert className="h-6 w-6" />
        </span>
        <h2 className="mt-4 text-lg font-semibold">Khusus Administrator</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          Akun Viewer tidak memiliki akses ke halaman ini. Silakan masuk sebagai administrator.
        </p>
      </div>
    );
  }

  return <>{children}</>;
}