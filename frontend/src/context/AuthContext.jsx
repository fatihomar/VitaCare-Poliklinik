import { useCallback, useEffect, useState } from 'react';
import apiClient, { ensureCsrfToken, setSessionExpiredHandler } from '../api/client';
import { AuthContext } from './useAuth';

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);

  const clearUser = useCallback(() => {
    setUser(null);
  }, []);

  const fetchCurrentUser = useCallback(async () => {
    try {
      await ensureCsrfToken();
      const response = await apiClient.get('/auth/me/');
      setUser(response.data);
      return response.data;
    } catch {
      setUser(null);
      return null;
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    // Clean up any legacy tokens from localStorage if present from older builds
    try {
      localStorage.removeItem('access_token');
      localStorage.removeItem('refresh_token');
      localStorage.removeItem('user_role');
    } catch {
      // Ignore storage errors in restricted environments
    }

    setSessionExpiredHandler(() => {
      clearUser();
    });

    fetchCurrentUser();

    return () => {
      setSessionExpiredHandler(null);
    };
  }, [clearUser, fetchCurrentUser]);

  const login = useCallback(async (credentials) => {
    await ensureCsrfToken();
    const response = await apiClient.post('/auth/login/', credentials);
    const loggedInUser = response.data.user;
    setUser(loggedInUser);
    await ensureCsrfToken(true);
    return loggedInUser;
  }, []);

  const register = useCallback(async (payload) => {
    await ensureCsrfToken();
    const response = await apiClient.post('/auth/register/', payload);
    const createdUser = response.data.user;
    setUser(createdUser);
    await ensureCsrfToken(true);
    return createdUser;
  }, []);

  const logout = useCallback(async () => {
    try {
      await apiClient.post('/auth/logout/');
    } finally {
      setUser(null);
    }
  }, []);

  const updateProfile = useCallback(async ({ first_name, last_name }) => {
    const response = await apiClient.patch('/auth/me/', { first_name, last_name });
    setUser(response.data);
    return response.data;
  }, []);

  const value = {
    user,
    isLoading,
    isAuthenticated: Boolean(user),
    login,
    register,
    logout,
    updateProfile,
    refreshUser: fetchCurrentUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}
