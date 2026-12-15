import { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { apiRequest, setCsrfToken, setUnauthorizedHandler } from '../services/api.js';
import { connectSocket, disconnectSocket } from '../services/socket.js';

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [user, setUser] = useState(null);
  const [isLoading, setIsLoading] = useState(true);
  const queryClient = useQueryClient();

  const clearSessionState = useCallback(() => {
    setUser(null);
    setCsrfToken(null);
    disconnectSocket();
    queryClient.clear();
  }, [queryClient]);

  useEffect(() => {
    setUnauthorizedHandler(() => {
      setUser(null);
      setCsrfToken(null);
      disconnectSocket();
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  const restoreSession = useCallback(async () => {
    setIsLoading(true);
    try {
      const res = await apiRequest('/auth/me');
      setUser(res.data.user);
      setCsrfToken(res.data.csrfToken);
    } catch {
      setUser(null);
      setCsrfToken(null);
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    restoreSession();
  }, [restoreSession]);

  useEffect(() => {
    if (!user) {
      disconnectSocket();
      return;
    }

    const socket = connectSocket();
    const handleNewNotification = () => {
      queryClient.invalidateQueries({ queryKey: ['notifications'] });
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    };
    const handleContractUpdated = (payload) => {
      queryClient.invalidateQueries({ queryKey: ['contracts'] });
      if (payload?.contractId) {
        queryClient.invalidateQueries({ queryKey: ['contract', payload.contractId] });
        queryClient.invalidateQueries({ queryKey: ['contract-events', payload.contractId] });
        queryClient.invalidateQueries({ queryKey: ['contract-deliveries', payload.contractId] });
      }
      queryClient.invalidateQueries({ queryKey: ['dashboard'] });
    };

    socket.on('notification:new', handleNewNotification);
    socket.on('contract:updated', handleContractUpdated);

    return () => {
      socket.off('notification:new', handleNewNotification);
      socket.off('contract:updated', handleContractUpdated);
    };
  }, [user, queryClient]);

  const login = async (credentials) => {
    const res = await apiRequest('/auth/login', { method: 'POST', body: credentials });
    setCsrfToken(res.data.csrfToken);
    setUser(res.data.user);
    return res.data.user;
  };

  const register = async (payload) => {
    const res = await apiRequest('/auth/register', { method: 'POST', body: payload });
    setCsrfToken(res.data.csrfToken);
    setUser(res.data.user);
    return res.data.user;
  };

  const logout = async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } finally {
      clearSessionState();
    }
  };

  const refreshUser = async () => {
    const res = await apiRequest('/auth/me');
    setCsrfToken(res.data.csrfToken);
    setUser(res.data.user);
    return res.data.user;
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        isLoading,
        isAuthenticated: Boolean(user),
        login,
        register,
        logout,
        refreshUser,
        setUser,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) throw new Error('useAuth must be used within AuthProvider');
  return ctx;
}
