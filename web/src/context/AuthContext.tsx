import React, { useState, useEffect, useCallback } from 'react';
import { ApiError, apiFetch } from '../api/client';
import { User, TokenResponse } from '../api/types';
import { AuthContext } from './auth-context';

export const AuthProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [user, setUser] = useState<User | null>(() => {
    const saved = typeof window !== 'undefined' ? sessionStorage.getItem('user') : null;
    if (saved) {
      try {
        return JSON.parse(saved) as User;
      } catch {
        return null;
      }
    }
    return null;
  });

  const [token, setToken] = useState<string | null>(() => {
    return typeof window !== 'undefined' ? sessionStorage.getItem('access_token') : null;
  });

  const [isLoading, setIsLoading] = useState<boolean>(() => {
    if (typeof window === 'undefined') return false;
    const storedToken = sessionStorage.getItem('access_token');
    const storedUser = sessionStorage.getItem('user');
    return Boolean(storedToken && !storedUser);
  });

  // Security trade-off: Storing the JWT token in sessionStorage makes it accessible to client-side
  // JavaScript (vulnerable to XSS if malicious scripts execute), but it restricts the token lifetime
  // strictly to the current browser tab, prevents cross-tab leakage, clears automatically when the tab
  // closes, and eliminates CSRF attack vectors since the browser does not attach it automatically like cookies.
  // Clears the local session only (used when the server has already rejected the token)
  const clearSession = useCallback(() => {
    sessionStorage.removeItem('access_token');
    sessionStorage.removeItem('user');
    setToken(null);
    setUser(null);
  }, []);

  // User-initiated sign-out: also asks the server to invalidate the user's tokens.
  // The local session is cleared first, so sign-out works even if the request fails.
  const logout = useCallback(() => {
    const currentToken = sessionStorage.getItem('access_token');
    clearSession();
    if (currentToken) {
      apiFetch<null>('/auth/logout', {
        method: 'POST',
        skipAuth: true,
        headers: { Authorization: `Bearer ${currentToken}` },
      }).catch(() => {
        // Best effort: the token still expires on its own
      });
    }
  }, [clearSession]);

  useEffect(() => {
    // Always re-fetch the profile when a token exists, so a role change or deactivation
    // made by an admin is reflected without waiting for the token to expire. A cached
    // profile is shown immediately; if the refresh fails for a non-auth reason (for example
    // the network is down) the cached profile is kept.
    const initAuth = async () => {
      const storedToken = sessionStorage.getItem('access_token');
      if (!storedToken) {
        setIsLoading(false);
        return;
      }
      try {
        const profile = await apiFetch<User>('/users/me');
        // Only accept something that looks like a user profile
        if (profile && typeof profile === 'object' && typeof profile.role === 'string') {
          setUser(profile);
          sessionStorage.setItem('user', JSON.stringify(profile));
        } else if (sessionStorage.getItem('user') === null) {
          clearSession();
        }
      } catch (err) {
        const hasCachedUser = sessionStorage.getItem('user') !== null;
        if (!hasCachedUser || (err instanceof ApiError && err.status === 401)) {
          clearSession();
        }
      } finally {
        setIsLoading(false);
      }
    };

    initAuth();
  }, [clearSession]);

  const login = async (email: string, password: string) => {
    const tokenData = await apiFetch<TokenResponse>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
      skipAuth: true,
    });

    sessionStorage.setItem('access_token', tokenData.access_token);
    setToken(tokenData.access_token);

    const profile = await apiFetch<User>('/users/me');
    sessionStorage.setItem('user', JSON.stringify(profile));
    setUser(profile);
  };

  // Public sign-up always creates a requester; the server decides the role.
  const register = async (fullName: string, email: string, password: string) => {
    await apiFetch<User>('/auth/register', {
      method: 'POST',
      body: JSON.stringify({ full_name: fullName, email, password }),
      skipAuth: true,
    });
    await login(email, password);
  };

  const demoLogin = async (role: 'requester' | 'agent' | 'admin') => {
    const tokenData = await apiFetch<TokenResponse>('/auth/demo-login', {
      method: 'POST',
      body: JSON.stringify({ role }),
      skipAuth: true,
    });

    sessionStorage.setItem('access_token', tokenData.access_token);
    setToken(tokenData.access_token);

    const profile = await apiFetch<User>('/users/me');
    sessionStorage.setItem('user', JSON.stringify(profile));
    setUser(profile);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        role: user?.role ?? null,
        token,
        isLoading,
        login,
        demoLogin,
        register,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
};
