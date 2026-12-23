import { useCallback, useEffect, useState, type ReactNode } from 'react';
import * as authApi from '../api/auth.api.ts';
import type { LoginInput, RegisterInput, User } from '../api/auth.api.ts';
import { isApiError } from '../lib/api-error.ts';
import { AuthContext } from './AuthContext.ts';

export function AuthProvider({ children }: { children: ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [sessionError, setSessionError] = useState<string | null>(null);

  const loadSession = useCallback(async () => {
    setIsLoading(true);
    setSessionError(null);

    try {
      const currentUser = await authApi.getCurrentUser();
      setUser(currentUser);
    } catch (error) {
      setUser(null);
      if (isApiError(error) && error.status === 401) {
        setSessionError(null);
      } else {
        setSessionError(
          isApiError(error)
            ? error.message
            : 'Unable to verify your session. Please try again.'
        );
      }
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function initSession() {
      try {
        const currentUser = await authApi.getCurrentUser();
        if (!cancelled) {
          setUser(currentUser);
        }
      } catch (error) {
        if (cancelled) {
          return;
        }

        setUser(null);
        if (isApiError(error) && error.status === 401) {
          setSessionError(null);
        } else {
          setSessionError(
            isApiError(error)
              ? error.message
              : 'Unable to verify your session. Please try again.'
          );
        }
      } finally {
        if (!cancelled) {
          setIsLoading(false);
        }
      }
    }

    void initSession();

    return () => {
      cancelled = true;
    };
  }, []);

  const login = useCallback(async (input: LoginInput): Promise<User> => {
    const loggedInUser = await authApi.login(input);
    setUser(loggedInUser);
    setSessionError(null);
    return loggedInUser;
  }, []);

  const register = useCallback(async (input: RegisterInput): Promise<User> => {
    const registeredUser = await authApi.register(input);
    setUser(registeredUser);
    setSessionError(null);
    return registeredUser;
  }, []);

  const logout = useCallback(async (): Promise<void> => {
    try {
      await authApi.logout();
      setSessionError(null);
    } catch (error) {
      const message = isApiError(error)
        ? error.message
        : 'Logout request failed on the server.';
      setSessionError(
        `${message} Your local session was cleared, but the server cookie may still be active.`
      );
    } finally {
      setUser(null);
    }
  }, []);

  const refreshSession = useCallback(async (): Promise<void> => {
    await loadSession();
  }, [loadSession]);

  return (
    <AuthContext.Provider
      value={{
        user,
        isAuthenticated: user !== null,
        isLoading,
        sessionError,
        login,
        register,
        logout,
        refreshSession,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}
