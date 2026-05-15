import { useCallback, useMemo, useState, type ReactNode } from "react";
import { api } from "../lib/api";
import { tokenStore } from "../lib/tokenStore";
import type { AuthResponse, AuthUser, RoleName } from "../types/auth";
import { AuthContext } from "./auth-context";

export type AuthContextValue = {
  user: AuthUser | null;
  accessToken: string | null;
  login: (email: string, password: string) => Promise<void>;
  logout: () => Promise<void>;
  hasRole: (roles: RoleName[]) => boolean;
};

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [accessToken, setAccessToken] = useState<string | null>(null);

  const applyAuth = useCallback((data: AuthResponse) => {
    tokenStore.set(data.accessToken);
    setAccessToken(data.accessToken);
    setUser(data.user);
  }, []);

  const login = useCallback(
    async (email: string, password: string) => {
      const { data } = await api.post<AuthResponse>("/auth/login", { email, password });
      applyAuth(data);
    },
    [applyAuth]
  );

  const logout = useCallback(async () => {
    try {
      await api.post("/auth/logout");
    } finally {
      tokenStore.set(null);
      setAccessToken(null);
      setUser(null);
    }
  }, []);

  const hasRole = useCallback(
    (roles: RoleName[]) => Boolean(user?.roles.some((role) => roles.includes(role))),
    [user]
  );

  const value = useMemo(
    () => ({ user, accessToken, login, logout, hasRole }),
    [user, accessToken, login, logout, hasRole]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
