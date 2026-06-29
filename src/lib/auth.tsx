import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { getSession, login as loginFn, logout as logoutFn, type SessionUser } from "./auth.functions";
import { clearSimobpsSessionToken, setSimobpsSessionToken } from "./simobps-session-token";

interface AuthContextValue {
  user: SessionUser | null;
  loading: boolean;
  login: (username: string, password: string) => Promise<SessionUser>;
  logout: () => Promise<void>;
  refresh: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<SessionUser | null>(null);
  const [loading, setLoading] = useState(true);

  const refresh = useCallback(async () => {
    try {
      const session = await getSession();
      setUser(session);
    } catch {
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const login = useCallback(async (username: string, password: string) => {
    const result = await loginFn({ data: { username, password } });
    setSimobpsSessionToken(result.sessionToken);
    const user = { username: result.username, nama_lengkap: result.nama_lengkap, role: result.role };
    setUser(user);
    return user;
  }, []);

  const logout = useCallback(async () => {
    await logoutFn();
    clearSimobpsSessionToken();
    setUser(null);
  }, []);

  return (
    <AuthContext.Provider value={{ user, loading, login, logout, refresh }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth must be used within AuthProvider");
  return ctx;
}

export type { SessionUser } from "./auth.functions";