import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
} from "react";
import {
  clearAuthToken,
  getAuthToken,
  setAuthToken,
} from "../services/apiClient";
import {
  fetchCurrentAuthUser,
  loginUser,
  logoutUser,
  registerUser,
  updateCurrentAuthProfile,
} from "../services/authService";

const AuthContext = createContext(null);

export function AuthProvider({ children }) {
  const [token, setToken] = useState(() => getAuthToken());
  const [user, setUser] = useState(null);
  const [isAuthLoading, setIsAuthLoading] = useState(() => Boolean(getAuthToken()));

  const logout = useCallback(() => {
    const activeToken = getAuthToken();
    clearAuthToken();
    setToken("");
    setUser(null);
    // Pass active token before local cleanup so server invalidates User.tokenVersion
    logoutUser(activeToken).catch(() => {});
  }, []);

  const refreshUser = useCallback(async () => {
    const storedToken = getAuthToken();
    if (!storedToken) {
      setToken("");
      setUser(null);
      setIsAuthLoading(false);
      return null;
    }

    setIsAuthLoading(true);
    try {
      const currentUser = await fetchCurrentAuthUser();
      if (!currentUser) {
        clearAuthToken();
        setToken("");
        setUser(null);
        return null;
      }
      setToken(storedToken);
      setUser(currentUser);
      return currentUser;
    } catch (error) {
      if (error.status === 401 || error.status === 403) {
        clearAuthToken();
        setToken("");
        setUser(null);
      }
      return null;
    } finally {
      setIsAuthLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshUser();
  }, [refreshUser]);

  const login = useCallback(async ({ email, password, rememberMe = true }) => {
    const result = await loginUser({ email, password });
    if (!result.token || !result.user) {
      throw new Error("Invalid authentication response from server.");
    }
    setAuthToken(result.token, { rememberMe: Boolean(rememberMe) });
    setToken(result.token);
    setUser(result.user);
    return result;
  }, []);

  const register = useCallback(async ({ name, email, password }) => {
    const result = await registerUser({ name, email, password });
    if (!result.token || !result.user) {
      throw new Error("Invalid registration response from server.");
    }
    setAuthToken(result.token, { rememberMe: true });
    setToken(result.token);
    setUser(result.user);
    return result;
  }, []);

  const syncUser = useCallback((nextUser) => {
    setUser(nextUser || null);
  }, []);

  const updateProfile = useCallback(
    async (profileData) => {
      try {
        const result = await updateCurrentAuthProfile(profileData);
        if (!result.user) {
          throw new Error("Invalid profile update response from server.");
        }
        setUser(result.user);
        return result;
      } catch (error) {
        if (error.status === 401 || error.status === 403) {
          logout();
        }
        throw error;
      }
    },
    [logout]
  );

  const value = useMemo(
    () => ({
      user,
      token,
      isAuthenticated: Boolean(token && user),
      isAuthLoading,
      login,
      register,
      logout,
      refreshUser,
      syncUser,
      updateProfile,
    }),
    [
      user,
      token,
      isAuthLoading,
      login,
      register,
      logout,
      refreshUser,
      syncUser,
      updateProfile,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const ctx = useContext(AuthContext);
  if (!ctx) {
    throw new Error("useAuth must be used within an AuthProvider.");
  }
  return ctx;
}
