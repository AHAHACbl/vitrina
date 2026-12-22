"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import type {
  BillingCycle,
  PlanCode,
  StoreMemberRole,
  ThemeCode,
} from "@vitrina/shared";
import { apiGet, apiPost, clearAuthTokens } from "./api";

const ACTIVE_STORE_STORAGE_KEY = "vitrina_active_store_id";

export type PlatformRole = "super_admin" | "merchant" | "customer";
export type StoreStatus = "active" | "paused" | "suspended";
export type SubscriptionStatus =
  | "trialing"
  | "active"
  | "past_due"
  | "cancelled";

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  platformRole: PlatformRole;
  isActive: boolean;
  emailVerifiedAt: string | null;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface StoreSubscriptionSummary {
  id: string;
  planCode: PlanCode;
  planName: string;
  billingCycle: BillingCycle;
  status: SubscriptionStatus;
  priceKopecks: number;
  trialEndsAt: string | null;
  currentPeriodEnd: string;
}

export interface StoreSummary {
  id: string;
  name: string;
  slug: string;
  privateStore: boolean;
  catalogSource: "manual" | "ozon" | "wildberries" | "file";
  customDomain: string | null;
  customDomainVerified: boolean;
  city: string;
  status: StoreStatus;
  logoUrl: string | null;
  membershipRole: StoreMemberRole | "super_admin";
  subscription: StoreSubscriptionSummary | null;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface RegisterPayload {
  email: string;
  password: string;
  fullName: string;
  phone?: string;
  storeName?: string;
  storeSlug?: string;
  themeCode?: ThemeCode;
  planCode?: PlanCode;
}

interface AuthMeResponse {
  user: AuthUser;
  stores: StoreSummary[];
}

interface AuthLoginResponse {
  user: AuthUser;
  stores: StoreSummary[];
}

interface AuthRegisterResponse {
  user: AuthUser;
  store: { id: string; slug: string; name: string } | null;
  subscription: unknown | null;
  stores: StoreSummary[];
}

export interface AuthContextValue {
  user: AuthUser | null;
  stores: StoreSummary[];
  activeStore: StoreSummary | null;
  setActiveStoreId: (storeId: string) => void;
  loading: boolean;
  refreshAuth: () => Promise<{ user: AuthUser | null; stores: StoreSummary[] }>;
  login: (
    payload: LoginPayload,
  ) => Promise<{ user: AuthUser; stores: StoreSummary[] }>;
  register: (
    payload: RegisterPayload,
  ) => Promise<{ user: AuthUser; stores: StoreSummary[] }>;
  logout: () => Promise<boolean>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

function readStoredActiveStoreId(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(ACTIVE_STORE_STORAGE_KEY);
  } catch {
    return null;
  }
}

function writeStoredActiveStoreId(storeId: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (storeId) {
      window.localStorage.setItem(ACTIVE_STORE_STORAGE_KEY, storeId);
    } else {
      window.localStorage.removeItem(ACTIVE_STORE_STORAGE_KEY);
    }
  } catch {
    // Ignore storage errors
  }
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<AuthUser | null>(null);
  const [stores, setStores] = useState<StoreSummary[]>([]);
  const [activeStoreId, setActiveStoreIdState] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);

  const syncActiveStore = useCallback(
    (nextStores: StoreSummary[], preferredId?: string | null) => {
      if (nextStores.length === 0) {
        setActiveStoreIdState(null);
        writeStoredActiveStoreId(null);
        return;
      }

      const candidate = preferredId ?? readStoredActiveStoreId();
      const matched = candidate
        ? nextStores.find((s) => s.id === candidate)
        : undefined;
      const chosen = matched ?? nextStores[0]!;
      setActiveStoreIdState(chosen.id);
      writeStoredActiveStoreId(chosen.id);
    },
    [],
  );

  const setActiveStoreId = useCallback((storeId: string) => {
    setActiveStoreIdState(storeId);
    writeStoredActiveStoreId(storeId);
  }, []);

  const refreshAuth = useCallback(async () => {
    try {
      const data = await apiGet<AuthMeResponse>("/api/auth/me");
      setUser(data.user);
      setStores(data.stores);
      syncActiveStore(data.stores);
      return { user: data.user, stores: data.stores };
    } catch {
      setUser(null);
      setStores([]);
      setActiveStoreIdState(null);
      return { user: null, stores: [] };
    } finally {
      setLoading(false);
    }
  }, [syncActiveStore]);

  useEffect(() => {
    clearAuthTokens();
    void refreshAuth();
  }, [refreshAuth]);

  const login = useCallback(
    async (payload: LoginPayload) => {
      const data = await apiPost<AuthLoginResponse>(
        "/api/auth/login",
        payload,
        {
          skipAuthRefresh: true,
        },
      );

      setUser(data.user);
      setStores(data.stores);
      syncActiveStore(data.stores);
      setLoading(false);
      return { user: data.user, stores: data.stores };
    },
    [syncActiveStore],
  );

  const register = useCallback(
    async (payload: RegisterPayload) => {
      const data = await apiPost<AuthRegisterResponse>(
        "/api/auth/register",
        payload,
        { skipAuthRefresh: true },
      );

      setUser(data.user);
      setStores(data.stores);
      syncActiveStore(data.stores, data.store?.id ?? null);
      setLoading(false);
      return { user: data.user, stores: data.stores };
    },
    [syncActiveStore],
  );

  const logout = useCallback(async () => {
    try {
      await apiPost("/api/auth/logout", {}, { skipAuthRefresh: true });
    } catch {
      window.alert(
        "Выйти из аккаунта не удалось. Проверьте подключение и повторите попытку.",
      );
      return false;
    }
    {
      clearAuthTokens();
      writeStoredActiveStoreId(null);
      setUser(null);
      setStores([]);
      setActiveStoreIdState(null);
    }
    return true;
  }, []);

  const activeStore = useMemo<StoreSummary | null>(() => {
    if (stores.length === 0) return null;
    if (activeStoreId) {
      const found = stores.find((s) => s.id === activeStoreId);
      if (found) return found;
    }
    return stores[0] ?? null;
  }, [stores, activeStoreId]);

  const value = useMemo<AuthContextValue>(
    () => ({
      user,
      stores,
      activeStore,
      setActiveStoreId,
      loading,
      refreshAuth,
      login,
      register,
      logout,
    }),
    [
      user,
      stores,
      activeStore,
      setActiveStoreId,
      loading,
      refreshAuth,
      login,
      register,
      logout,
    ],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth должен использоваться внутри AuthProvider.");
  }
  return ctx;
}
