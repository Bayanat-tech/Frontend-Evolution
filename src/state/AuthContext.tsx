import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type { ReactNode } from "react";
import { loginRequest, meRequest } from "../api/auth";
import { setAuthToken } from "../api/client";
import type { MenuNode, UserProfile } from "../types/auth";
import { normalizePermissionMenuTree } from "../utils/menu";

type AuthState = {
  isBooting: boolean;
  isAuthenticated: boolean;
  user: UserProfile | null;
  menuTree: MenuNode[];
  tenantId: string;
  login: (email: string, password: string) => Promise<void>;
  logout: () => void;
  updateUserSetup?: (updates: Partial<UserProfile>) => void;
  refreshUser?: () => Promise<void>;
};

const AuthContext = createContext<AuthState | null>(null);

const TOKEN_KEY = "bayanat_service_token";
const AUTH_HYDRATION_TIMEOUT_MS = 10000;
const LOGIN_PATH = "/login";
const MAX_TIMER_MS = 2147483647; // largest delay setTimeout supports

/** Fire this from the API client when the server returns 401. */
export const AUTH_EXPIRED_EVENT = "auth:expired";

/** Returns the JWT expiry in milliseconds, or null if it can't be read. */
function getTokenExpiry(token: string): number | null {
  try {
    const base64 = token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/");
    const { exp } = JSON.parse(window.atob(base64));
    return typeof exp === "number" ? exp * 1000 : null;
  } catch {
    return null;
  }
}

function isTokenExpired(token: string): boolean {
  const expiry = getTokenExpiry(token);
  return expiry !== null && Date.now() >= expiry;
}

/** Clears the session and does a full redirect, which also resets app state. */
function expireSession() {
  localStorage.removeItem(TOKEN_KEY);
  setAuthToken(null);
  if (window.location.pathname !== LOGIN_PATH) {
    window.location.replace(LOGIN_PATH);
  }
}

function withTimeout<T>(promise: Promise<T>, timeoutMs: number): Promise<T> {
  return Promise.race([
    promise,
    new Promise<T>((_, reject) => {
      window.setTimeout(() => reject(new Error("Authentication check timed out")), timeoutMs);
    }),
  ]);
}

function normalizeUser(user: UserProfile, tenantId?: string): UserProfile {
  const decimalsVal = user.decimals ?? user.amount_decimal_nos ?? user.DECIMALS ?? user.AMOUNT_DECIMAL_NOS ?? 2;
  const baseCurr = user.base_curr_code || user.BASE_CURR_CODE || user.currency || user.CURRENCY || "OMR";
  if (typeof window !== "undefined") {
    (window as any).__APP_DECIMALS__ = Number(decimalsVal);
    (window as any).__APP_CURRENCY__ = String(baseCurr).trim();
  }
  return {
    ...user,
    username: user.username || user.USERNAME,
    email_id: user.email_id || user.EMAIL_ID,
    loginid: user.loginid || user.LOGINID,
    loginid1: user.loginid1 || user.LOGINID1 || user.loginid || user.LOGINID,
    company_code: user.company_code || user.COMPANY_CODE,
    user_secret: user.user_secret || user.USER_SECRET,
    company_name: user.company_name || user.COMPANY_NAME || user.company_code || user.COMPANY_CODE,
    company_logo: user.company_logo || user.COMPANY_LOGO,
    tenantId: tenantId || user.tenantId,
    tenant_name: user.tenant_name || user.TENANT_NAME || user.tenantName || user.TENANTNAME || tenantId || user.tenantId,
    decimals: user.decimals ?? user.amount_decimal_nos ?? user.DECIMALS ?? user.AMOUNT_DECIMAL_NOS ?? 2,
    amount_decimal_nos: user.amount_decimal_nos ?? user.AMOUNT_DECIMAL_NOS ?? user.decimals ?? user.DECIMALS ?? 2,
    price_decimal_nos: user.price_decimal_nos ?? user.PRICE_DECIMAL_NOS ?? 2,
    lcur_decimal_nos: user.lcur_decimal_nos ?? user.LCUR_DECIMAL_NOS ?? 2,
    base_curr_code: String(baseCurr).trim(),
    currency: String(baseCurr).trim(),
  };
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [isBooting, setIsBooting] = useState(true);
  const [user, setUser] = useState<UserProfile | null>(null);
  const [menuTree, setMenuTree] = useState<MenuNode[]>([]);
  const [tenantId, setTenantId] = useState("");
  const isAuthenticated = Boolean(user);

  const hydrate = useCallback(async () => {
    const token = localStorage.getItem(TOKEN_KEY);
    if (!token) {
      setIsBooting(false);
      return;
    }

    if (isTokenExpired(token)) {
      expireSession();
      setIsBooting(false);
      return;
    }

    try {
      setAuthToken(token);
      const me = await withTimeout(meRequest(), AUTH_HYDRATION_TIMEOUT_MS);
      if (me.success) {
        setUser(normalizeUser(me.data.user, me.data.tenantId));
        setMenuTree(
          normalizePermissionMenuTree(
            Array.isArray(me.data.permissionBasedMenuTree) ? me.data.permissionBasedMenuTree : [],
          ),
        );
        setTenantId(me.data.tenantId || "");
      }
    } catch {
      localStorage.removeItem(TOKEN_KEY);
      setAuthToken(null);
      setUser(null);
      setMenuTree([]);
      setTenantId("");
    } finally {
      setIsBooting(false);
    }
  }, []);

  useEffect(() => {
    void hydrate();
  }, [hydrate]);

  // Watch the session while the user is logged in.
  useEffect(() => {
    if (!isAuthenticated) return;

    let timerId: number | undefined;

    const checkSession = () => {
      window.clearTimeout(timerId);
      const token = localStorage.getItem(TOKEN_KEY);
      if (!token || isTokenExpired(token)) {
        expireSession();
        return;
      }
      const expiry = getTokenExpiry(token);
      if (expiry !== null) {
        timerId = window.setTimeout(checkSession, Math.min(expiry - Date.now(), MAX_TIMER_MS));
      }
    };

    checkSession();

    // Timers can lag after sleep or in background tabs, so re-check on return.
    window.addEventListener("focus", checkSession);
    // Token changed or removed in another tab.
    window.addEventListener("storage", checkSession);
    // Server rejected the token (401).
    window.addEventListener(AUTH_EXPIRED_EVENT, expireSession);

    return () => {
      window.clearTimeout(timerId);
      window.removeEventListener("focus", checkSession);
      window.removeEventListener("storage", checkSession);
      window.removeEventListener(AUTH_EXPIRED_EVENT, expireSession);
    };
  }, [isAuthenticated]);

  const login = useCallback(async (email: string, password: string) => {
    const result = await loginRequest(email, password);
    if (!result.success || !result.data?.token) {
      throw new Error(result.message || "Login failed");
    }

    localStorage.setItem(TOKEN_KEY, result.data.token);
    setAuthToken(result.data.token);

    const me = await meRequest();
    if (!me.success) {
      throw new Error(me.message || "Unable to load user permissions");
    }

    setUser(normalizeUser(me.data.user, me.data.tenantId || result.data.tenantId));
    setMenuTree(
      normalizePermissionMenuTree(
        Array.isArray(me.data.permissionBasedMenuTree) ? me.data.permissionBasedMenuTree : [],
      ),
    );
    setTenantId(me.data.tenantId || result.data.tenantId || "");
  }, []);

  const logout = useCallback(() => {
    localStorage.removeItem(TOKEN_KEY);
    setAuthToken(null);
    setUser(null);
    setMenuTree([]);
    setTenantId("");
  }, []);

  const refreshUser = useCallback(async () => {
    try {
      const me = await meRequest();
      if (me.success && me.data?.user) {
        setUser(normalizeUser(me.data.user, me.data.tenantId));
      }
    } catch (e) {
      console.warn("Could not refresh user auth info:", e);
    }
  }, []);

  const updateUserSetup = useCallback((updates: Partial<UserProfile>) => {
    setUser((prev) => {
      if (!prev) return null;
      const merged = { ...prev, ...updates };
      return normalizeUser(merged, merged.tenantId);
    });
  }, []);

  const value = useMemo<AuthState>(
    () => ({
      isBooting,
      isAuthenticated,
      user,
      menuTree,
      tenantId,
      login,
      logout,
      updateUserSetup,
      refreshUser,
    }),
    [isBooting, isAuthenticated, user, menuTree, tenantId, login, logout, updateUserSetup, refreshUser],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used inside AuthProvider");
  }
  return ctx;
}