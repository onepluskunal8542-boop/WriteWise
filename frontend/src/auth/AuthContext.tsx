import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import {
  authApi,
  refreshSession,
  setAccessToken,
  updateMyProfile,
  type AuthResponseData,
  type RegisterPayload,
  type UserProfile,
} from "@/lib/api";

export type AuthStatus = "loading" | "authenticated" | "unauthenticated";

interface AuthContextValue {
  user: UserProfile | null;
  status: AuthStatus;
  login: (email: string, password: string, rememberMe: boolean) => Promise<UserProfile>;
  register: (payload: RegisterPayload) => Promise<UserProfile>;
  updateProfile: (fullName: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

/**
 * Central authentication state.
 *
 * On first load the provider silently exchanges the HttpOnly refresh cookie
 * for a new in-memory access token and fetches the profile — so a page reload
 * keeps the user signed in without any token ever touching localStorage.
 * `apiFetch` transparently refreshes-and-retries once on 401 afterwards.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<UserProfile | null>(null);
  const [status, setStatus] = useState<AuthStatus>("loading");
  const didRestore = useRef(false);

  useEffect(() => {
    if (didRestore.current) return; // React StrictMode double-invoke guard
    didRestore.current = true;
    void (async () => {
      const restored = await refreshSession();
      if (!restored) {
        setUser(null);
        setStatus("unauthenticated");
        return;
      }
      try {
        const me = await authApi.me();
        setUser(me);
        setStatus("authenticated");
      } catch {
        setUser(null);
        setStatus("unauthenticated");
      }
    })();
  }, []);

  const applyAuth = (data: AuthResponseData): UserProfile => {
    setAccessToken(data.access_token);
    setUser(data.user);
    setStatus("authenticated");
    return data.user;
  };

  const login = async (
    email: string,
    password: string,
    rememberMe: boolean,
  ): Promise<UserProfile> => {
    const data = await authApi.login({ email, password, remember_me: rememberMe });
    return applyAuth(data);
  };

  const register = async (payload: RegisterPayload): Promise<UserProfile> => {
    const data = await authApi.register(payload);
    return applyAuth(data);
  };

  const logout = async (): Promise<void> => {
    try {
      await authApi.logout();
    } catch {
      /* session may already be expired — local state is cleared regardless */
    } finally {
      setAccessToken(null);
      setUser(null);
      setStatus("unauthenticated");
    }
  };

  /** Updates the display name server-side and syncs local state with the response. */
  const updateProfile = async (fullName: string): Promise<void> => {
    const updated = await updateMyProfile(fullName);
    setUser(updated);
  };

  return (
    <AuthContext.Provider value={{ user, status, login, register, updateProfile, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an <AuthProvider>");
  }
  return ctx;
}
