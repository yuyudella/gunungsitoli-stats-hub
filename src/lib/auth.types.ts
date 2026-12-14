export type Role = "admin" | "pengguna";

export interface SessionUser {
  id: string;
  username: string;
  email: string;
  nama_lengkap: string;
  role: Role;
}
