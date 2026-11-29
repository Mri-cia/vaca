import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from 'react';
import {
  configureApiAuth,
  getMeApi,
  loginApi,
  registerApi,
  type AuthUser,
  type LoginResponse,
  type RegisterResponse,
} from '../lib/api';

interface AuthContextValue {
  accessToken: string | null;
  user: AuthUser | null;
  isAuthenticated: boolean;
  login: (email: string, password: string) => Promise<LoginResponse>;
  register: (email: string, password: string) => Promise<RegisterResponse>;
  logout: () => void;
  refreshMe: (signal?: AbortSignal) => Promise<AuthUser>;
}

const AuthContext = createContext<AuthContextValue | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [accessToken, setAccessToken] = useState<string | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);

  const tokenRef = useRef<string | null>(null);
  tokenRef.current = accessToken;

  const logout = useCallback(() => {
    tokenRef.current = null;
    setAccessToken(null);
    setUser(null);
  }, []);

  const handlersInitializedRef = useRef(false);
  if (!handlersInitializedRef.current) {
    configureApiAuth({
      getAccessToken: () => tokenRef.current,
      onUnauthorized: logout,
    });
    handlersInitializedRef.current = true;
  }

  useEffect(() => {
    configureApiAuth({
      getAccessToken: () => tokenRef.current,
      onUnauthorized: logout,
    });
  }, [logout]);

  const login = useCallback(async (email: string, password: string): Promise<LoginResponse> => {
    const response = await loginApi({ email, password });
    tokenRef.current = response.accessToken;
    setAccessToken(response.accessToken);
    setUser(response.user);
    return response;
  }, []);

  const register = useCallback(
    async (email: string, password: string): Promise<RegisterResponse> => {
      return registerApi({ email, password });
    },
    [],
  );

  const refreshMe = useCallback(async (signal?: AbortSignal): Promise<AuthUser> => {
    const response = await getMeApi(signal);
    setUser(response.user);
    return response.user;
  }, []);

  const value = useMemo<AuthContextValue>(
    () => ({
      accessToken,
      user,
      isAuthenticated: Boolean(accessToken),
      login,
      register,
      logout,
      refreshMe,
    }),
    [accessToken, user, login, register, logout, refreshMe],
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
