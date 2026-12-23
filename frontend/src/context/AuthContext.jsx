"use client";

import { createContext, useContext, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getCurrentUser, loginRequest } from "@/lib/api";

const TOKEN_STORAGE_KEY = "lokseva_auth_token";

const AuthContext = createContext({
  user: null,
  token: null,
  loading: true,
  isAuthenticated: false,
  login: async () => {},
  logout: () => {},
});

export function AuthProvider({ children }) {
  const router = useRouter();
  const [user, setUser] = useState(null);
  const [token, setToken] = useState(null);
  const [loading, setLoading] = useState(true);

  // Restore session on initial page load by verifying stored JWT with GET /api/auth/me
  useEffect(() => {
    let active = true;

    async function restoreSession() {
      let savedToken = null;
      try {
        savedToken = window.localStorage.getItem(TOKEN_STORAGE_KEY);
      } catch (_error) {
        savedToken = null;
      }

      if (!savedToken) {
        if (active) setLoading(false);
        return;
      }

      try {
        const result = await getCurrentUser(savedToken);
        if (active && result && result.success && result.user) {
          setToken(savedToken);
          setUser(result.user);
        } else {
          window.localStorage.removeItem(TOKEN_STORAGE_KEY);
        }
      } catch (_error) {
        // Clear invalid or expired token so user signs in cleanly
        try {
          window.localStorage.removeItem(TOKEN_STORAGE_KEY);
        } catch (_storageErr) {
          // Ignore storage errors
        }
      } finally {
        if (active) setLoading(false);
      }
    }

    restoreSession();
    return () => {
      active = false;
    };
  }, []);

  // Authenticate against POST /api/auth/login and store JWT
  async function login(email, password) {
    const result = await loginRequest(email, password);
    if (!result || !result.token || !result.user) {
      throw new Error("Invalid login response from server");
    }

    setToken(result.token);
    setUser(result.user);

    try {
      window.localStorage.setItem(TOKEN_STORAGE_KEY, result.token);
    } catch (_error) {
      // Ignore storage errors
    }

    return result.user;
  }

  // Clear session state and redirect back to login screen
  function logout() {
    setToken(null);
    setUser(null);
    try {
      window.localStorage.removeItem(TOKEN_STORAGE_KEY);
    } catch (_error) {
      // Ignore storage errors
    }
    router.push("/login");
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        token,
        loading,
        isAuthenticated: Boolean(user && token),
        login,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  return useContext(AuthContext);
}
