import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";
import { api } from "@/lib/api";
import type { BootstrapData, DemoData, Role, SessionUser, Settings } from "@/lib/types";

interface AuthState {
  loading: boolean;
  initialized: boolean;
  user: SessionUser | null;
  permissions: string[];
  settings: Settings | null;
  demo: DemoData | null;
}

interface AuthContextValue extends AuthState {
  refresh: () => Promise<void>;
  login: (email: string, password: string) => Promise<SessionUser>;
  register: (input: {
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    address: string;
    password: string;
  }) => Promise<SessionUser>;
  setup: (input: {
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    address: string;
    password: string;
  }) => Promise<SessionUser>;
  logout: () => Promise<void>;
  setUser: (user: SessionUser) => void;
  setSettings: (settings: Settings) => void;
  can: (permission: string) => boolean;
  hasRole: (...roles: Role[]) => boolean;
  isStaff: boolean;
  isAdmin: boolean;
}

const AuthContext = createContext<AuthContextValue | null>(null);

const EMPTY: AuthState = {
  loading: true,
  initialized: false,
  user: null,
  permissions: [],
  settings: null,
  demo: null,
};

interface SessionPayload {
  initialized: boolean;
  user: SessionUser;
  permissions: string[];
  settings: Settings;
  demo?: DemoData;
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>(EMPTY);

  const hydrate = useCallback((data: BootstrapData) => {
    setState({
      loading: false,
      initialized: data.initialized,
      user: data.user,
      permissions: data.permissions ?? [],
      settings: data.settings ?? null,
      demo: data.demo ?? null,
    });
  }, []);

  const refresh = useCallback(async () => {
    try {
      const data = await api<BootstrapData>("/api/bootstrap");
      hydrate(data);
    } catch {
      setState((previous) => ({ ...previous, loading: false }));
    }
  }, [hydrate]);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const login = useCallback(async (email: string, password: string) => {
    const data = await api<SessionPayload>("/api/auth/login", {
      method: "POST",
      body: { email, password },
    });
    hydrate({ ...data, demo: data.demo ?? null });
    return data.user;
  }, [hydrate]);

  const register = useCallback(async (input: {
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    address: string;
    password: string;
  }) => {
    const data = await api<SessionPayload>("/api/auth/register", { method: "POST", body: input });
    hydrate({ ...data, demo: data.demo ?? null });
    return data.user;
  }, [hydrate]);

  const setup = useCallback(async (input: {
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    address: string;
    password: string;
  }) => {
    const data = await api<SessionPayload>("/api/setup", { method: "POST", body: input });
    hydrate({ ...data, demo: data.demo ?? null });
    return data.user;
  }, [hydrate]);

  const logout = useCallback(async () => {
    try {
      await api("/api/auth/logout", { method: "POST" });
    } finally {
      await refresh();
    }
  }, [refresh]);

  const setUser = useCallback((user: SessionUser) => {
    setState((previous) => ({ ...previous, user }));
  }, []);

  const setSettings = useCallback((settings: Settings) => {
    setState((previous) => ({ ...previous, settings }));
  }, []);

  const can = useCallback(
    (permission: string) => state.permissions.includes(permission),
    [state.permissions],
  );

  const hasRole = useCallback(
    (...roles: Role[]) => Boolean(state.user && roles.includes(state.user.role)),
    [state.user],
  );

  const value = useMemo<AuthContextValue>(() => ({
    ...state,
    refresh,
    login,
    register,
    setup,
    logout,
    setUser,
    setSettings,
    can,
    hasRole,
    isStaff: Boolean(state.user && state.user.role !== "cliente"),
    isAdmin: Boolean(state.user && (state.user.role === "admin_principal" || state.user.role === "admin_operativo")),
  }), [state, refresh, login, register, setup, logout, setUser, setSettings, can, hasRole]);

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) throw new Error("useAuth fuera del proveedor");
  return context;
}
