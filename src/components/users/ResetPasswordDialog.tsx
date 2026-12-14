import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ManagedUser, ResetManagedUserPasswordInput } from "@/lib/users.types";

interface ResetPasswordDialogProps {
  user: ManagedUser | null;
  onOpenChange: (open: boolean) => void;
  busy: boolean;
  onSubmit: (data: ResetManagedUserPasswordInput) => Promise<void>;
}

export function ResetPasswordDialog({ user, onOpenChange, busy, onSubmit }: ResetPasswordDialogProps) {
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [formError, setFormError] = useState("");

  useEffect(() => {
    setPassword("");
    setConfirmPassword("");
    setFormError("");
  }, [user]);

  return (
    <Dialog open={Boolean(user)} onOpenChange={onOpenChange}>
      <DialogContent className="rounded-2xl sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Reset Password</DialogTitle>
          <DialogDescription>
            Atur password sementara baru untuk <strong>{user?.namaLengkap}</strong>. Password tidak ditampilkan atau disimpan sebagai teks biasa.
          </DialogDescription>
        </DialogHeader>
        <form id="reset-password-form" className="space-y-4" onSubmit={async (event) => {
          event.preventDefault();
          setFormError("");
          if (!user) return;
          if (password !== confirmPassword) {
            setFormError("Konfirmasi password tidak sama.");
            return;
          }
          await onSubmit({ id: user.id, password, confirmPassword });
        }}>
          <div>
            <Label htmlFor="reset-password">Password sementara</Label>
            <Input id="reset-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" minLength={8} maxLength={72} required className="mt-1.5" />
            <p className="mt-1 text-xs text-muted-foreground">Minimal 8 karakter.</p>
          </div>
          <div>
            <Label htmlFor="reset-confirm-password">Konfirmasi password</Label>
            <Input id="reset-confirm-password" type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} autoComplete="new-password" minLength={8} maxLength={72} required className="mt-1.5" />
          </div>
          {formError && <p role="alert" className="text-sm text-destructive">{formError}</p>}
        </form>
        <DialogFooter className="gap-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>Batal</Button>
          <Button type="submit" form="reset-password-form" disabled={busy}>
            {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            Reset Password
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
