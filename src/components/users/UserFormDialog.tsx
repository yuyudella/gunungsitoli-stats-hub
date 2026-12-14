import { useEffect, useState } from "react";
import { Loader2 } from "lucide-react";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import type { Role } from "@/lib/auth.types";
import type { CreateManagedUserInput, ManagedUser, UpdateManagedUserInput } from "@/lib/users.types";

export type UserFormSubmission =
  | { mode: "create"; data: CreateManagedUserInput }
  | { mode: "edit"; data: UpdateManagedUserInput };

interface UserFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  user: ManagedUser | null;
  currentUserId: string;
  busy: boolean;
  onSubmit: (submission: UserFormSubmission) => Promise<void>;
}

export function UserFormDialog({ open, onOpenChange, user, currentUserId, busy, onSubmit }: UserFormDialogProps) {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [role, setRole] = useState<Role>("pengguna");
  const [isActive, setIsActive] = useState(true);
  const [formError, setFormError] = useState("");
  const isSelf = user?.id === currentUserId;

  useEffect(() => {
    if (!open) return;
    setName(user?.namaLengkap ?? "");
    setEmail(user?.email ?? "");
    setPassword("");
    setConfirmPassword("");
    setRole(user?.role ?? "pengguna");
    setIsActive(user?.isActive ?? true);
    setFormError("");
  }, [open, user]);

  async function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    setFormError("");
    if (!user && password !== confirmPassword) {
      setFormError("Konfirmasi password tidak sama.");
      return;
    }
    if (!user && password.length < 8) {
      setFormError("Password minimal 8 karakter.");
      return;
    }

    if (user) {
      await onSubmit({ mode: "edit", data: { id: user.id, namaLengkap: name.trim(), email: email.trim(), role, isActive } });
    } else {
      await onSubmit({
        mode: "create",
        data: { namaLengkap: name.trim(), email: email.trim(), password, confirmPassword, role, isActive },
      });
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-h-[92vh] overflow-y-auto rounded-2xl sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>{user ? "Edit Pengguna" : "Tambah Pengguna"}</DialogTitle>
          <DialogDescription>
            {user ? "Perbarui identitas, hak akses, dan status akun." : "Buat akun Supabase Auth beserta profil dan hak aksesnya."}
          </DialogDescription>
        </DialogHeader>
        <form id="user-form" onSubmit={handleSubmit} className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Label htmlFor="user-name">Nama lengkap</Label>
            <Input id="user-name" value={name} onChange={(event) => setName(event.target.value)} minLength={2} maxLength={100} required className="mt-1.5" />
          </div>
          <div className="sm:col-span-2">
            <Label htmlFor="user-email">Alamat email</Label>
            <Input id="user-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required className="mt-1.5" />
          </div>
          {!user && (
            <>
              <div>
                <Label htmlFor="user-password">Password awal</Label>
                <Input id="user-password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} autoComplete="new-password" minLength={8} maxLength={72} required className="mt-1.5" />
              </div>
              <div>
                <Label htmlFor="user-confirm-password">Konfirmasi password</Label>
                <Input id="user-confirm-password" type="password" value={confirmPassword} onChange={(event) => setConfirmPassword(event.target.value)} autoComplete="new-password" minLength={8} maxLength={72} required className="mt-1.5" />
              </div>
            </>
          )}
          <div>
            <Label htmlFor="user-role">Role atau hak akses</Label>
            <Select value={role} onValueChange={(value) => setRole(value as Role)} disabled={isSelf}>
              <SelectTrigger id="user-role" className="mt-1.5"><SelectValue /></SelectTrigger>
              <SelectContent>
                <SelectItem value="admin">Admin</SelectItem>
                <SelectItem value="pengguna">Pengguna</SelectItem>
              </SelectContent>
            </Select>
            {isSelf && <p className="mt-1 text-xs text-muted-foreground">Role akun sendiri tidak dapat diubah.</p>}
          </div>
          <div className="rounded-xl border border-border p-3">
            <div className="flex items-center justify-between gap-3">
              <div>
                <Label htmlFor="user-active">Status akun</Label>
                <p className="mt-0.5 text-xs text-muted-foreground">{isActive ? "Aktif dan dapat masuk" : "Nonaktif dan tidak dapat masuk"}</p>
              </div>
              <Switch id="user-active" checked={isActive} onCheckedChange={setIsActive} disabled={isSelf} />
            </div>
          </div>
          {formError && <p role="alert" className="text-sm text-destructive sm:col-span-2">{formError}</p>}
        </form>
        <DialogFooter className="gap-2">
          <Button type="button" variant="outline" onClick={() => onOpenChange(false)} disabled={busy}>Batal</Button>
          <Button type="submit" form="user-form" disabled={busy}>
            {busy && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
            {user ? "Simpan Perubahan" : "Tambah Pengguna"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
