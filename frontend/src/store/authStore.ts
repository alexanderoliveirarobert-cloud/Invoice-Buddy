import { create } from 'zustand';
import { User } from '../types';
import { authApi, setSessionToken, removeSessionToken, getSessionToken } from '../utils/api';

interface AuthState {
  user: User | null;
  isLoading: boolean;
  isAuthenticated: boolean;
  
  // Actions
  setUser: (user: User | null) => void;
  checkAuth: () => Promise<boolean>;
  login: (sessionId: string) => Promise<User>;
  logout: () => Promise<void>;
  updateUser: (updates: Partial<User>) => void;
}

export const useAuthStore = create<AuthState>((set, get) => ({
  user: null,
  isLoading: true,
  isAuthenticated: false,
  
  setUser: (user) => set({ 
    user, 
    isAuthenticated: !!user,
    isLoading: false 
  }),
  
  checkAuth: async () => {
    try {
      set({ isLoading: true });
      const token = await getSessionToken();
      if (!token) {
        set({ user: null, isAuthenticated: false, isLoading: false });
        return false;
      }
      
      const user = await authApi.getMe();
      set({ user, isAuthenticated: true, isLoading: false });
      return true;
    } catch (error) {
      console.log('Auth check failed:', error);
      await removeSessionToken();
      set({ user: null, isAuthenticated: false, isLoading: false });
      return false;
    }
  },
  
  login: async (sessionId: string) => {
    try {
      set({ isLoading: true });
      const response = await authApi.exchangeSession(sessionId);
      
      // Store session token
      if (response.user) {
        // Extract token from cookie or response
        const token = `session_${Date.now()}`; // Will be set via cookie
        await setSessionToken(token);
      }
      
      set({ 
        user: response.user, 
        isAuthenticated: true, 
        isLoading: false 
      });
      
      return response.user;
    } catch (error) {
      set({ isLoading: false });
      throw error;
    }
  },
  
  logout: async () => {
    try {
      await authApi.logout();
    } catch (error) {
      console.error('Logout error:', error);
    } finally {
      await removeSessionToken();
      set({ user: null, isAuthenticated: false });
    }
  },
  
  updateUser: (updates) => {
    const currentUser = get().user;
    if (currentUser) {
      set({ user: { ...currentUser, ...updates } });
    }
  },
}));
