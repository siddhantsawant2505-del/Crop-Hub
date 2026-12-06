import axios from 'axios';

export const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:5000/api';

export const api = axios.create({
  baseURL: API_BASE_URL,
  headers: { 'Content-Type': 'application/json' },
  withCredentials: true,
});

function getStoredToken(): string | null {
  return localStorage.getItem('crophub_token') || sessionStorage.getItem('crophub_token');
}

// Attach JWT token to every request if present
api.interceptors.request.use((config) => {
  const token = getStoredToken();
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// On 401, clear stored auth and redirect to login
api.interceptors.response.use(
  (response) => response,
  (error) => {
    if (error.response?.status === 401) {
      localStorage.removeItem('crophub_token');
      localStorage.removeItem('crophub_user');
      sessionStorage.removeItem('crophub_token');
      sessionStorage.removeItem('crophub_user');
      if (window.location.pathname !== '/login' && window.location.pathname !== '/signup') {
        window.location.href = '/login';
      }
    }
    return Promise.reject(error);
  }
);

// ── Auth endpoints ────────────────────────────────────────────────────────────

export interface RegisterPayload {
  name: string;
  email: string;
  password: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface FarmLocation {
  type?: 'Point';
  coordinates: [number, number]; // [lon, lat]
  address?: string;
}

export interface UpdateProfilePayload {
  name?: string;
  landSize?: number;
  budget?: number;
  farmLocation?: FarmLocation;
}

export interface AuthUser {
  id: string;
  name: string;
  email: string;
  landSize?: number;
  farmLocation?: FarmLocation;
  createdAt?: string;
  updatedAt?: string;
}

export interface AuthResponse {
  success: boolean;
  data: {
    user: AuthUser;
    token: string;
  };
}

export const authApi = {
  register: (payload: RegisterPayload) =>
    api.post<AuthResponse>('/auth/register', payload),

  login: (payload: LoginPayload) =>
    api.post<AuthResponse>('/auth/login', payload),

  getMe: () =>
    api.get<{ success: boolean; data: { user: AuthUser } }>('/auth/me'),

  updateProfile: (payload: UpdateProfilePayload) =>
    api.put<{ success: boolean; data: { user: AuthUser } }>('/auth/profile', payload),
};

export const soilApi = {
  analyze: (formData: FormData) =>
    api.post('/soil/analyze', formData, {
      headers: { 'Content-Type': 'multipart/form-data' },
      timeout: 60000,
    }),
  getAnalyses: () => api.get('/soil'),
};

export const fathomApi = {
  recommend: (payload: {
    soil_type: string;
    soil_quality: number;
    land_acres: number;
    budget_inr: number;
    lat?: number | null;
    lon?: number | null;
  }) => api.post('/fathom/recommend', payload),

  downloadPlanPdf: (payload: unknown) =>
    api.post('/fathom/plan-pdf', payload, { responseType: 'blob' }),
};

export const logisticsApi = {
  optimize: (payload: {
    lat: number;
    lon: number;
    allocations: unknown[];
    quantity_qtl: number;
    radius_km: number;
  }) => api.post('/logistics/optimize', payload),
  getCrops: () => api.get('/logistics/crops'),
  getNearbyMandis: (payload: { lat: number; lon: number; radius_km: number }) =>
    api.post('/logistics/mandis/nearby', payload),
};

export const cropApi = {
  getPlans: () => api.get('/crop/plans'),
  updateStatus: (id: string, status: string) =>
    api.patch(`/crop/plans/${id}/status`, { status }),
};

export const marketApi = {
  getAnalyses: () => api.get('/market/analyses'),
};
