import type { Role } from "./auth.types";

interface AccountSafetyInput {
  actorId: string;
  targetId: string;
  targetRole: Role;
  activeAdminCount: number;
  totalAdminCount: number;
}

export function assertSafeEdit(
  input: AccountSafetyInput & { nextRole: Role; nextActive: boolean },
): void {
  if (input.actorId === input.targetId && input.nextRole !== input.targetRole) {
    throw new Error("Anda tidak dapat mengubah role akun sendiri.");
  }
  if (input.actorId === input.targetId && !input.nextActive) {
    throw new Error("Anda tidak dapat menonaktifkan akun sendiri.");
  }
  if (
    input.targetRole === "admin" &&
    (input.nextRole !== "admin" || !input.nextActive) &&
    input.activeAdminCount <= 1
  ) {
    throw new Error("Admin aktif terakhir tidak dapat dinonaktifkan atau diubah rolenya.");
  }
}

export function assertSafeDelete(input: AccountSafetyInput): void {
  if (input.actorId === input.targetId) {
    throw new Error("Anda tidak dapat menghapus akun sendiri.");
  }
  if (input.targetRole === "admin" && input.totalAdminCount <= 1) {
    throw new Error("Admin terakhir tidak dapat dihapus.");
  }
}
