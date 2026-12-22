"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { ApiError, apiGet, apiPut } from "@/lib/api";
import { useToast } from "@/components/ui";
import type {
  CartItem,
  CartPromoValidation,
  StorefrontCartResponse,
} from "./types";

export interface CartContextValue {
  slug: string;
  sessionToken: string | null;
  items: CartItem[];
  itemCount: number;
  subtotalKopecks: number;
  discountKopecks: number;
  estimatedTotalKopecks: number;
  totalWeightGrams: number;
  freeShipping: boolean;
  freeShippingThresholdKopecks: number | null;
  promoCode: string | null;
  promoValidation: CartPromoValidation | null;
  warnings: string[];
  loading: boolean;
  mutating: boolean;
  isDrawerOpen: boolean;
  openDrawer: () => void;
  closeDrawer: () => void;
  refreshCart: () => Promise<StorefrontCartResponse | null>;
  addItem: (
    variantId: string,
    qty?: number,
    options?: { openDrawer?: boolean; silent?: boolean },
  ) => Promise<boolean>;
  updateQty: (variantId: string, qty: number) => Promise<boolean>;
  removeItem: (variantId: string) => Promise<boolean>;
  applyPromo: (
    code: string | null,
  ) => Promise<{ valid: boolean; message: string }>;
  clearCart: () => Promise<void>;
}

const CartContext = createContext<CartContextValue | null>(null);

function getStorageKey(slug: string): string {
  return `vitrina_cart_${slug}`;
}

function readStoredCartToken(slug: string): string | null {
  if (typeof window === "undefined") return null;
  try {
    return window.localStorage.getItem(getStorageKey(slug));
  } catch {
    return null;
  }
}

function writeStoredCartToken(slug: string, token: string | null): void {
  if (typeof window === "undefined") return;
  try {
    if (token) {
      window.localStorage.setItem(getStorageKey(slug), token);
    } else {
      window.localStorage.removeItem(getStorageKey(slug));
    }
  } catch {
    // Ignore storage restrictions
  }
}

export interface CartProviderProps {
  slug: string;
  defaultFreeShippingThresholdKopecks?: number | null;
  children: React.ReactNode;
}

export function CartProvider({
  slug,
  defaultFreeShippingThresholdKopecks = null,
  children,
}: CartProviderProps) {
  const toast = useToast();
  const [sessionToken, setSessionToken] = useState<string | null>(null);
  const tokenRef = useRef<string | null>(null);

  const [items, setItems] = useState<CartItem[]>([]);
  const [itemCount, setItemCount] = useState(0);
  const [subtotalKopecks, setSubtotalKopecks] = useState(0);
  const [discountKopecks, setDiscountKopecks] = useState(0);
  const [estimatedTotalKopecks, setEstimatedTotalKopecks] = useState(0);
  const [totalWeightGrams, setTotalWeightGrams] = useState(0);
  const [freeShipping, setFreeShipping] = useState(false);
  const [freeShippingThresholdKopecks, setFreeShippingThresholdKopecks] =
    useState<number | null>(defaultFreeShippingThresholdKopecks);
  const [promoCode, setPromoCode] = useState<string | null>(null);
  const [promoValidation, setPromoValidation] =
    useState<CartPromoValidation | null>(null);
  const [warnings, setWarnings] = useState<string[]>([]);

  const [loading, setLoading] = useState(true);
  const [mutating, setMutating] = useState(false);
  const [isDrawerOpen, setIsDrawerOpen] = useState(false);

  const applyCartResponse = useCallback(
    (res: StorefrontCartResponse) => {
      if (res.sessionToken) {
        tokenRef.current = res.sessionToken;
        setSessionToken(res.sessionToken);
        writeStoredCartToken(slug, res.sessionToken);
      }
      setItems(res.items ?? []);
      setItemCount(res.itemsCount ?? 0);
      setSubtotalKopecks(res.subtotalKopecks ?? 0);
      setDiscountKopecks(res.discountKopecks ?? 0);
      setEstimatedTotalKopecks(res.estimatedTotalKopecks ?? 0);
      setTotalWeightGrams(res.totalWeightGrams ?? 0);
      setFreeShipping(Boolean(res.freeShipping));
      setFreeShippingThresholdKopecks(
        res.freeShippingThresholdKopecks ??
          defaultFreeShippingThresholdKopecks ??
          null,
      );
      setPromoCode(res.cart?.promoCode ?? null);
      setPromoValidation(res.promoValidation ?? null);
      setWarnings(res.warnings ?? []);
    },
    [slug, defaultFreeShippingThresholdKopecks],
  );

  const refreshCart = useCallback(async () => {
    const stored = tokenRef.current ?? readStoredCartToken(slug);
    tokenRef.current = stored;
    setSessionToken(stored);

    try {
      const res = await apiGet<StorefrontCartResponse>(
        `/api/storefront/${encodeURIComponent(slug)}/cart`,
        {
          skipAuthRefresh: true,
          headers: stored ? { "x-cart-token": stored } : undefined,
        },
      );
      applyCartResponse(res);
      return res;
    } catch {
      return null;
    } finally {
      setLoading(false);
    }
  }, [slug, applyCartResponse]);

  useEffect(() => {
    setLoading(true);
    tokenRef.current = readStoredCartToken(slug);
    void refreshCart();
  }, [slug, refreshCart]);

  const mutateCart = useCallback(
    async (
      payload: Record<string, unknown>,
    ): Promise<StorefrontCartResponse | null> => {
      const activeToken = tokenRef.current ?? readStoredCartToken(slug);
      setMutating(true);
      try {
        const res = await apiPut<StorefrontCartResponse>(
          `/api/storefront/${encodeURIComponent(slug)}/cart`,
          {
            ...(activeToken ? { sessionToken: activeToken } : {}),
            ...payload,
          },
          {
            skipAuthRefresh: true,
            headers: activeToken ? { "x-cart-token": activeToken } : undefined,
          },
        );
        applyCartResponse(res);
        return res;
      } catch (err) {
        const message =
          err instanceof ApiError
            ? err.message
            : "Не удалось обновить корзину. Попробуйте ещё раз.";
        toast.error("Корзина", message);
        return null;
      } finally {
        setMutating(false);
      }
    },
    [slug, applyCartResponse, toast],
  );

  const addItem = useCallback(
    async (
      variantId: string,
      qty = 1,
      options?: { openDrawer?: boolean; silent?: boolean },
    ) => {
      const res = await mutateCart({
        addItem: { variantId, quantity: Math.max(1, Math.min(99, qty)) },
      });
      if (!res) return false;
      if (options?.openDrawer !== false) {
        setIsDrawerOpen(true);
      } else if (!options?.silent) {
        toast.success("Добавлено в корзину");
      }
      return true;
    },
    [mutateCart, toast],
  );

  const updateQty = useCallback(
    async (variantId: string, qty: number) => {
      const res = await mutateCart({
        updateItem: { variantId, quantity: Math.max(0, Math.min(99, qty)) },
      });
      return Boolean(res);
    },
    [mutateCart],
  );

  const removeItem = useCallback(
    async (variantId: string) => {
      const res = await mutateCart({ removeVariantId: variantId });
      return Boolean(res);
    },
    [mutateCart],
  );

  const applyPromo = useCallback(
    async (code: string | null) => {
      const cleaned = code ? code.trim().toUpperCase() : null;
      const res = await mutateCart({ promoCode: cleaned });
      if (!res) {
        return { valid: false, message: "Не удалось проверить промокод." };
      }
      if (!cleaned) {
        return { valid: true, message: "Промокод удалён." };
      }
      if (res.promoValidation) {
        return {
          valid: res.promoValidation.valid,
          message: res.promoValidation.message,
        };
      }
      return { valid: false, message: "Промокод не применён." };
    },
    [mutateCart],
  );

  const clearCart = useCallback(async () => {
    await mutateCart({ clear: true });
  }, [mutateCart]);

  const openDrawer = useCallback(() => setIsDrawerOpen(true), []);
  const closeDrawer = useCallback(() => setIsDrawerOpen(false), []);

  const value = useMemo<CartContextValue>(
    () => ({
      slug,
      sessionToken,
      items,
      itemCount,
      subtotalKopecks,
      discountKopecks,
      estimatedTotalKopecks,
      totalWeightGrams,
      freeShipping,
      freeShippingThresholdKopecks,
      promoCode,
      promoValidation,
      warnings,
      loading,
      mutating,
      isDrawerOpen,
      openDrawer,
      closeDrawer,
      refreshCart,
      addItem,
      updateQty,
      removeItem,
      applyPromo,
      clearCart,
    }),
    [
      slug,
      sessionToken,
      items,
      itemCount,
      subtotalKopecks,
      discountKopecks,
      estimatedTotalKopecks,
      totalWeightGrams,
      freeShipping,
      freeShippingThresholdKopecks,
      promoCode,
      promoValidation,
      warnings,
      loading,
      mutating,
      isDrawerOpen,
      openDrawer,
      closeDrawer,
      refreshCart,
      addItem,
      updateQty,
      removeItem,
      applyPromo,
      clearCart,
    ],
  );

  return <CartContext.Provider value={value}>{children}</CartContext.Provider>;
}

export function useCart(): CartContextValue {
  const ctx = useContext(CartContext);
  if (!ctx) {
    throw new Error("useCart должен использоваться внутри CartProvider.");
  }
  return ctx;
}

export function useOptionalCart(): CartContextValue | null {
  return useContext(CartContext);
}
