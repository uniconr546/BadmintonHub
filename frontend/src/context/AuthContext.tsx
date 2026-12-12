"use client";

import React, { createContext, useCallback, useContext, useEffect, useState } from "react";
import {
  api,
  clearStoredAuth,
  getStoredAccessToken,
  getStoredRefreshToken,
  getStoredUserJson,
  setStoredTokens,
  setStoredUserJson,
} from "@/lib/api";
import type { AuthResponse, Cart, RegisterResponse, User } from "@/types";

interface RegisterInput {
  full_name: string;
  email: string;
  password: string;
  phone?: string;
  address?: string;
}

interface AuthContextValue {
  user: User | null;
  loading: boolean;
  cartCount: number;
  login: (email: string, password: string) => Promise<User>;
  register: (payload: RegisterInput) => Promise<RegisterResponse>;
  logout: () => Promise<void>;
  refreshUser: () => Promise<void>;
  refreshCartCount: () => Promise<void>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [cartCount, setCartCount] = useState(0);

  const refreshCartCount = useCallback(async () => {
    if (!getStoredAccessToken()) {
      setCartCount(0);
      return;
    }
    try {
      const res = await api.get<Cart>("/cart/");
      setCartCount(res.data.total_items || 0);
    } catch {
      setCartCount(0);
    }
  }, []);

  const refreshUser = useCallback(async () => {
    const token = getStoredAccessToken();
    if (!token) {
      setUser(null);
      setCartCount(0);
      setLoading(false);
      return;
    }
    try {
      const res = await api.get<User>("/auth/me/");
      setUser(res.data);
      setStoredUserJson(JSON.stringify(res.data));
      await refreshCartCount();
    } catch {
      clearStoredAuth();
      setUser(null);
      setCartCount(0);
    } finally {
      setLoading(false);
    }
  }, [refreshCartCount]);

  useEffect(() => {
    const cached = getStoredUserJson();
    if (cached) {
      try {
        setUser(JSON.parse(cached) as User);
      } catch {
        clearStoredAuth();
      }
    }
    refreshUser();

    const handleExpired = () => {
      clearStoredAuth();
      setUser(null);
      setCartCount(0);
    };
    window.addEventListener("bh:auth-expired", handleExpired);
    return () => window.removeEventListener("bh:auth-expired", handleExpired);
  }, [refreshUser]);

  const login = useCallback(
    async (email: string, password: string): Promise<User> => {
      const res = await api.post<AuthResponse>("/auth/login/", { email, password }, false);
      setStoredTokens(res.data.tokens);
      setStoredUserJson(JSON.stringify(res.data.user));
      setUser(res.data.user);
      await refreshCartCount();
      return res.data.user;
    },
    [refreshCartCount]
  );

  const register = useCallback(
    async (payload: RegisterInput): Promise<RegisterResponse> => {
      const res = await api.post<RegisterResponse>("/auth/register/", payload, false);
      return res.data;
    },
    []
  );

  const logout = useCallback(async () => {
    const refresh = getStoredRefreshToken();
    try {
      if (getStoredAccessToken()) {
        await api.post("/auth/logout/", { refresh });
      }
    } catch {
      // Bo qua loi mang khi dang xuat
    } finally {
      clearStoredAuth();
      setUser(null);
      setCartCount(0);
    }
  }, []);

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        cartCount,
        login,
        register,
        logout,
        refreshUser,
        refreshCartCount,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error("useAuth phải được dùng bên trong AuthProvider");
  return ctx;
}
