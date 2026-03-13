import Constants from 'expo-constants';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { Platform } from 'react-native';

const getApiUrl = () => {
  const backendUrl = Constants.expoConfig?.extra?.backendUrl || 
    process.env.EXPO_PUBLIC_BACKEND_URL || 
    '';
  return backendUrl;
};

export const API_URL = getApiUrl();

const SESSION_TOKEN_KEY = 'session_token';

export const getSessionToken = async (): Promise<string | null> => {
  try {
    return await AsyncStorage.getItem(SESSION_TOKEN_KEY);
  } catch {
    return null;
  }
};

export const setSessionToken = async (token: string): Promise<void> => {
  try {
    await AsyncStorage.setItem(SESSION_TOKEN_KEY, token);
  } catch (error) {
    console.error('Error saving session token:', error);
  }
};

export const removeSessionToken = async (): Promise<void> => {
  try {
    await AsyncStorage.removeItem(SESSION_TOKEN_KEY);
  } catch (error) {
    console.error('Error removing session token:', error);
  }
};

export const apiFetch = async (
  endpoint: string,
  options: RequestInit = {}
): Promise<Response> => {
  const token = await getSessionToken();
  
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...options.headers,
  };
  
  if (token) {
    (headers as Record<string, string>)['Authorization'] = `Bearer ${token}`;
  }
  
  const url = `${API_URL}/api${endpoint}`;
  
  return fetch(url, {
    ...options,
    headers,
    credentials: 'include',
  });
};

// Auth API
export const authApi = {
  exchangeSession: async (sessionId: string) => {
    const response = await fetch(`${API_URL}/api/auth/session`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ session_id: sessionId }),
      credentials: 'include',
    });
    if (!response.ok) throw new Error('Authentication failed');
    return response.json();
  },
  
  getMe: async () => {
    const response = await apiFetch('/auth/me');
    if (!response.ok) throw new Error('Not authenticated');
    return response.json();
  },
  
  logout: async () => {
    await apiFetch('/auth/logout', { method: 'POST' });
    await removeSessionToken();
  },
};

// User API
export const userApi = {
  update: async (data: any) => {
    const response = await apiFetch('/users/me', {
      method: 'PUT',
      body: JSON.stringify(data),
    });
    if (!response.ok) throw new Error('Update failed');
    return response.json();
  },
  
  completeOnboarding: async (data: any) => {
    const response = await apiFetch('/users/onboarding', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    if (!response.ok) throw new Error('Onboarding failed');
    return response.json();
  },
};

// Client API
export const clientApi = {
  getAll: async (params?: { search?: string; archived?: boolean }) => {
    const queryParams = new URLSearchParams();
    if (params?.search) queryParams.set('search', params.search);
    if (params?.archived !== undefined) queryParams.set('archived', String(params.archived));
    
    const query = queryParams.toString() ? `?${queryParams.toString()}` : '';
    const response = await apiFetch(`/clients${query}`);
    if (!response.ok) throw new Error('Failed to fetch clients');
    return response.json();
  },
  
  get: async (clientId: string) => {
    const response = await apiFetch(`/clients/${clientId}`);
    if (!response.ok) throw new Error('Client not found');
    return response.json();
  },
  
  create: async (data: any) => {
    const response = await apiFetch('/clients', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    if (!response.ok) throw new Error('Failed to create client');
    return response.json();
  },
  
  update: async (clientId: string, data: any) => {
    const response = await apiFetch(`/clients/${clientId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
    if (!response.ok) throw new Error('Failed to update client');
    return response.json();
  },
  
  delete: async (clientId: string) => {
    const response = await apiFetch(`/clients/${clientId}`, { method: 'DELETE' });
    if (!response.ok) throw new Error('Failed to delete client');
    return response.json();
  },
};

// Document API
export const documentApi = {
  getAll: async (params?: { doc_type?: string; status?: string; search?: string }) => {
    const queryParams = new URLSearchParams();
    if (params?.doc_type) queryParams.set('doc_type', params.doc_type);
    if (params?.status) queryParams.set('status', params.status);
    if (params?.search) queryParams.set('search', params.search);
    
    const query = queryParams.toString() ? `?${queryParams.toString()}` : '';
    const response = await apiFetch(`/documents${query}`);
    if (!response.ok) throw new Error('Failed to fetch documents');
    return response.json();
  },
  
  get: async (documentId: string) => {
    const response = await apiFetch(`/documents/${documentId}`);
    if (!response.ok) throw new Error('Document not found');
    return response.json();
  },
  
  getNextNumber: async (docType: string) => {
    const response = await apiFetch(`/documents/next-number/${docType}`);
    if (!response.ok) throw new Error('Failed to get next number');
    return response.json();
  },
  
  create: async (data: any) => {
    const response = await apiFetch('/documents', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    if (response.status === 402) {
      throw new Error('UPGRADE_REQUIRED');
    }
    if (!response.ok) throw new Error('Failed to create document');
    return response.json();
  },
  
  update: async (documentId: string, data: any) => {
    const response = await apiFetch(`/documents/${documentId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
    if (!response.ok) throw new Error('Failed to update document');
    return response.json();
  },
  
  updateStatus: async (documentId: string, status: string) => {
    const response = await apiFetch(`/documents/${documentId}/status`, {
      method: 'PUT',
      body: JSON.stringify({ status }),
    });
    if (!response.ok) throw new Error('Failed to update status');
    return response.json();
  },
  
  delete: async (documentId: string) => {
    const response = await apiFetch(`/documents/${documentId}`, { method: 'DELETE' });
    if (!response.ok) throw new Error('Failed to delete document');
    return response.json();
  },
  
  duplicate: async (documentId: string) => {
    const response = await apiFetch(`/documents/${documentId}/duplicate`, { method: 'POST' });
    if (!response.ok) throw new Error('Failed to duplicate document');
    return response.json();
  },
};

// Receipt API
export const receiptApi = {
  getAll: async (params?: { client_id?: string }) => {
    const queryParams = new URLSearchParams();
    if (params?.client_id) queryParams.set('client_id', params.client_id);
    
    const query = queryParams.toString() ? `?${queryParams.toString()}` : '';
    const response = await apiFetch(`/receipts${query}`);
    if (!response.ok) throw new Error('Failed to fetch receipts');
    return response.json();
  },
  
  get: async (receiptId: string) => {
    const response = await apiFetch(`/receipts/${receiptId}`);
    if (!response.ok) throw new Error('Receipt not found');
    return response.json();
  },
  
  create: async (data: any) => {
    const response = await apiFetch('/receipts', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    if (!response.ok) throw new Error('Failed to create receipt');
    return response.json();
  },
  
  update: async (receiptId: string, data: any) => {
    const response = await apiFetch(`/receipts/${receiptId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
    if (!response.ok) throw new Error('Failed to update receipt');
    return response.json();
  },
  
  delete: async (receiptId: string) => {
    const response = await apiFetch(`/receipts/${receiptId}`, { method: 'DELETE' });
    if (!response.ok) throw new Error('Failed to delete receipt');
    return response.json();
  },
};

// Dashboard API
export const dashboardApi = {
  getStats: async () => {
    const response = await apiFetch('/dashboard/stats');
    if (!response.ok) throw new Error('Failed to fetch dashboard stats');
    return response.json();
  },
};

// Subscription API
export const subscriptionApi = {
  getStatus: async () => {
    const response = await apiFetch('/subscription/status');
    if (!response.ok) throw new Error('Failed to fetch subscription status');
    return response.json();
  },
  
  upgrade: async () => {
    const response = await apiFetch('/subscription/upgrade', { method: 'POST' });
    if (!response.ok) throw new Error('Failed to upgrade');
    return response.json();
  },

  verifyPurchase: async (purchaseToken: string, productId?: string) => {
    const response = await apiFetch('/subscription/verify-purchase', {
      method: 'POST',
      body: JSON.stringify({ purchase_token: purchaseToken, product_id: productId || 'invoice_buddy_pro_monthly' }),
    });
    if (!response.ok) throw new Error('Failed to verify purchase');
    return response.json();
  },
};

// Profit Calculation API
export const profitCalcApi = {
  getAll: async () => {
    const response = await apiFetch('/profit-calculations');
    if (!response.ok) throw new Error('Failed to fetch profit calculations');
    return response.json();
  },

  get: async (calculationId: string) => {
    const response = await apiFetch(`/profit-calculations/${calculationId}`);
    if (!response.ok) throw new Error('Calculation not found');
    return response.json();
  },

  create: async (data: any) => {
    const response = await apiFetch('/profit-calculations', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    if (!response.ok) throw new Error('Failed to save calculation');
    return response.json();
  },

  update: async (calculationId: string, data: any) => {
    const response = await apiFetch(`/profit-calculations/${calculationId}`, {
      method: 'PUT',
      body: JSON.stringify(data),
    });
    if (!response.ok) throw new Error('Failed to update calculation');
    return response.json();
  },

  delete: async (calculationId: string) => {
    const response = await apiFetch(`/profit-calculations/${calculationId}`, { method: 'DELETE' });
    if (!response.ok) throw new Error('Failed to delete calculation');
    return response.json();
  },
};
