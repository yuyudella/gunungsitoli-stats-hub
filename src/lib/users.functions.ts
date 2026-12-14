import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";

export type {
  CreateManagedUserInput,
  ManagedUser,
  ManagedUserFilters,
  ManagedUserList,
  ResetManagedUserPasswordInput,
  UpdateManagedUserInput,
} from "./users.types";

const roleSchema = z.enum(["admin", "pengguna"]);
const passwordSchema = z.string().min(8, "Password minimal 8 karakter.").max(72, "Password maksimal 72 karakter.");
const listSchema = z.object({
  search: z.string().default(""),
  role: z.enum(["all", "admin", "pengguna"]).default("all"),
  status: z.enum(["all", "active", "inactive"]).default("all"),
  page: z.number().int().min(1).default(1),
});
const createSchema = z.object({
  namaLengkap: z.string().trim().min(2, "Nama lengkap minimal 2 karakter.").max(100),
  email: z.string().trim().toLowerCase().email("Alamat email tidak valid."),
  password: passwordSchema,
  confirmPassword: z.string(),
  role: roleSchema,
  isActive: z.boolean(),
}).refine((value) => value.password === value.confirmPassword, {
  message: "Konfirmasi password tidak sama.",
  path: ["confirmPassword"],
});
const updateSchema = z.object({
  id: z.string().uuid("ID pengguna tidak valid."),
  namaLengkap: z.string().trim().min(2, "Nama lengkap minimal 2 karakter.").max(100),
  email: z.string().trim().toLowerCase().email("Alamat email tidak valid."),
  role: roleSchema,
  isActive: z.boolean(),
});
const resetSchema = z.object({
  id: z.string().uuid("ID pengguna tidak valid."),
  password: passwordSchema,
  confirmPassword: z.string(),
}).refine((value) => value.password === value.confirmPassword, {
  message: "Konfirmasi password tidak sama.",
  path: ["confirmPassword"],
});

export const getManagedUsers = createServerFn({ method: "GET" })
  .inputValidator((data) => listSchema.parse(data ?? {}))
  .handler(async ({ data }) => {
    const { requireStrictAdmin } = await import("./admin.server");
    await requireStrictAdmin();
    const { listManagedUsers } = await import("./users.server");
    return listManagedUsers(data);
  });

export const createManagedUser = createServerFn({ method: "POST" })
  .inputValidator((data) => createSchema.parse(data))
  .handler(async ({ data }) => {
    const { requireStrictAdmin } = await import("./admin.server");
    await requireStrictAdmin();
    const { createManagedUser: create } = await import("./users.server");
    await create(data);
    return { ok: true };
  });

export const updateManagedUser = createServerFn({ method: "POST" })
  .inputValidator((data) => updateSchema.parse(data))
  .handler(async ({ data }) => {
    const { requireStrictAdmin } = await import("./admin.server");
    const admin = await requireStrictAdmin();
    const { updateManagedUser: update } = await import("./users.server");
    await update(admin.id, data);
    return { ok: true };
  });

export const setManagedUserActive = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ id: z.string().uuid(), isActive: z.boolean() }).parse(data))
  .handler(async ({ data }) => {
    const { requireStrictAdmin } = await import("./admin.server");
    const admin = await requireStrictAdmin();
    const { setManagedUserActive: setActive } = await import("./users.server");
    await setActive(admin.id, data.id, data.isActive);
    return { ok: true };
  });

export const resetManagedUserPassword = createServerFn({ method: "POST" })
  .inputValidator((data) => resetSchema.parse(data))
  .handler(async ({ data }) => {
    const { requireStrictAdmin } = await import("./admin.server");
    await requireStrictAdmin();
    const { resetManagedUserPassword: reset } = await import("./users.server");
    await reset(data);
    return { ok: true };
  });

export const deleteManagedUser = createServerFn({ method: "POST" })
  .inputValidator((data) => z.object({ id: z.string().uuid() }).parse(data))
  .handler(async ({ data }) => {
    const { requireStrictAdmin } = await import("./admin.server");
    const admin = await requireStrictAdmin();
    const { deleteManagedUser: remove } = await import("./users.server");
    await remove(admin.id, data.id);
    return { ok: true };
  });
