import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useState, useEffect } from "react";
import { BarChart3, Loader2, LogIn } from "lucide-react";
import { useAuth } from "@/lib/auth";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { toast } from "sonner";

export const Route = createFileRoute("/login")({
  head: () => ({
    meta: [
      { title: "Masuk — BAGA" },
      { name: "description", content: "Masuk ke BAGA BPS Kota Gunungsitoli." },
      { property: "og:title", content: "Masuk — BAGA" },
      { property: "og:description", content: "Masuk ke BAGA BPS Kota Gunungsitoli." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: LoginPage,
});

function LoginPage() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    if (user) void navigate({ to: "/" });
  }, [user, navigate]);

  return (
    <div className="mx-auto flex max-w-md flex-col items-center pt-12">
      <div className="w-full rounded-2xl border border-border bg-card p-8 shadow-soft-lg">
        <div className="flex flex-col items-center text-center">
          <span className="grid h-14 w-14 place-items-center rounded-2xl bg-primary text-primary-foreground shadow-soft">
            <BarChart3 className="h-6 w-6" />
          </span>
          <h1 className="mt-4 text-xl font-bold tracking-tight">Masuk ke BAGA</h1>
          <p className="mt-1 text-sm text-muted-foreground">BPS Kota Gunungsitoli</p>
        </div>

        <form
          className="mt-6 space-y-4"
          onSubmit={async (e) => {
            e.preventDefault();
            setBusy(true);
            try {
              await login(username.trim(), password);
              toast.success("Berhasil masuk.");
              await navigate({ to: "/" });
            } catch (err) {
              toast.error(err instanceof Error ? err.message : "Gagal masuk");
            } finally {
              setBusy(false);
            }
          }}
        >
          <div>
            <Label htmlFor="username">Username atau Email</Label>
            <Input
              id="username"
              autoComplete="username"
              autoFocus
              value={username}
              onChange={(e) => setUsername(e.target.value)}
              required
              className="mt-1.5"
            />
          </div>
          <div>
            <Label htmlFor="password">Password</Label>
            <Input
              id="password"
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              className="mt-1.5"
            />
          </div>

          <Button type="submit" disabled={busy} className="w-full">
            {busy ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <LogIn className="mr-2 h-4 w-4" />}
            Masuk
          </Button>
        </form>
      </div>
    </div>
  );
}