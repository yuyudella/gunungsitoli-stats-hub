import type { Role } from "./auth.types";

export interface ManagedUser {
  id: string;
  email: string;
  namaLengkap: string;
  role: Role;
  isActive: boolean;
  createdAt: string;
}

export interface ManagedUserFilters {
  search: string;
  role: "all" | Role;
  status: "all" | "active" | "inactive";
  page: number;
}

export interface ManagedUserList {
  users: ManagedUser[];
  total: number;
  page: number;
  pageCount: number;
}

export interface CreateManagedUserInput {
  namaLengkap: string;
  email: string;
  password: string;
  confirmPassword: string;
  role: Role;
  isActive: boolean;
}

export interface UpdateManagedUserInput {
  id: string;
  namaLengkap: string;
  email: string;
  role: Role;
  isActive: boolean;
}

export interface ResetManagedUserPasswordInput {
  id: string;
  password: string;
  confirmPassword: string;
}
