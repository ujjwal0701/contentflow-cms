import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { authService } from '../services/endpoints';
import { clearStoredTokens, getStoredTokens, setStoredTokens } from '../services/api';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  const loadSession = useCallback(async () => {
    const { access, refresh } = getStoredTokens();
    if (!access && !refresh) {
      setUser(null);
      setLoading(false);
      return;
    }
    try {
      const res = await authService.getProfile();
      setUser(res.data);
    } catch {
      clearStoredTokens();
      setUser(null);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadSession();
    const onExpired = () => setUser(null);
    window.addEventListener('contentflow:session-expired', onExpired);
    return () => window.removeEventListener('contentflow:session-expired', onExpired);
  }, [loadSession]);

  const login = async (email, password) => {
    const res = await authService.login({ email, password });
    setStoredTokens(res.data.tokens);
    setUser(res.data.user);
    return res.data.user;
  };

  const register = async (payload) => {
    const res = await authService.register(payload);
    setStoredTokens(res.data.tokens);
    setUser(res.data.user);
    return res.data.user;
  };

  const logout = async () => {
    const { refresh } = getStoredTokens();
    try {
      if (refresh) {
        await authService.logout(refresh);
      }
    } catch {
      // Clear local session regardless of server logout result
    } finally {
      clearStoredTokens();
      setUser(null);
    }
  };

  const refreshProfile = async () => {
    const res = await authService.getProfile();
    setUser(res.data);
    return res.data;
  };

  const isAdmin = user?.role === 'administrator';
  const isEditor = user?.role === 'editor';
  const canManageAllContent = isAdmin || isEditor;
  const canManageTaxonomy = isAdmin || isEditor;

  return (
    <AuthContext.Provider
      value={{
        user,
        loading,
        isAuthenticated: Boolean(user),
        isAdmin,
        isEditor,
        canManageAllContent,
        canManageTaxonomy,
        login,
        register,
        logout,
        refreshProfile,
        setUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
