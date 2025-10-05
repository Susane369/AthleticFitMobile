import axios from 'axios';
import AsyncStorage from '@react-native-async-storage/async-storage';

// Configuración base de la API
const API_BASE_URL = 'http://localhost:3000/api';

// Crear instancia de axios
const api = axios.create({
  baseURL: API_BASE_URL,
  timeout: 10000,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Interceptor para agregar token automáticamente
api.interceptors.request.use(
  async (config) => {
    try {
      const token = await AsyncStorage.getItem('auth_token');
      if (token) {
        config.headers.Authorization = `Bearer ${token}`;
      }
    } catch (error) {
      console.error('Error obteniendo token:', error);
    }
    return config;
  },
  (error) => {
    return Promise.reject(error);
  }
);

// Interceptor para manejar respuestas y errores
api.interceptors.response.use(
  (response) => {
    return response;
  },
  async (error) => {
    const originalRequest = error.config;

    // Si el token expiró, intentar renovarlo
    if (error.response?.status === 401 && !originalRequest._retry) {
      originalRequest._retry = true;

      try {
        const refreshToken = await AsyncStorage.getItem('refresh_token');
        if (refreshToken) {
          const response = await api.post('/auth/refresh');
          const { token } = response.data.data;
          
          await AsyncStorage.setItem('auth_token', token);
          originalRequest.headers.Authorization = `Bearer ${token}`;
          
          return api(originalRequest);
        }
      } catch (refreshError) {
        // Si no se puede renovar, limpiar tokens y redirigir al login
        await AsyncStorage.multiRemove(['auth_token', 'refresh_token', 'user_data']);
        // Aquí podrías emitir un evento para redirigir al login
        console.error('Sesión expirada, redirigir al login');
      }
    }

    return Promise.reject(error);
  }
);

// Servicios de Autenticación
export const authAPI = {
  // Registro de usuario
  register: async (userData) => {
    try {
      const response = await api.post('/auth/register', userData);
      
      // Guardar token y datos del usuario
      if (response.data.success) {
        const { token, user } = response.data.data;
        await AsyncStorage.multiSet([
          ['auth_token', token],
          ['user_data', JSON.stringify(user)]
        ]);
      }
      
      return response.data;
    } catch (error) {
      throw error.response?.data || error;
    }
  },

  // Inicio de sesión
  login: async (credentials) => {
    try {
      const response = await api.post('/auth/login', credentials);
      
      // Guardar token y datos del usuario
      if (response.data.success) {
        const { token, user } = response.data.data;
        await AsyncStorage.multiSet([
          ['auth_token', token],
          ['user_data', JSON.stringify(user)]
        ]);
      }
      
      return response.data;
    } catch (error) {
      throw error.response?.data || error;
    }
  },

  // Cerrar sesión
  logout: async () => {
    try {
      await AsyncStorage.multiRemove(['auth_token', 'refresh_token', 'user_data']);
      return { success: true, message: 'Sesión cerrada exitosamente' };
    } catch (error) {
      console.error('Error cerrando sesión:', error);
      throw error;
    }
  },

  // Obtener información del usuario actual
  getMe: async () => {
    try {
      const response = await api.get('/auth/me');
      return response.data;
    } catch (error) {
      throw error.response?.data || error;
    }
  },

  // Renovar token
  refreshToken: async () => {
    try {
      const response = await api.post('/auth/refresh');
      
      if (response.data.success) {
        const { token } = response.data.data;
        await AsyncStorage.setItem('auth_token', token);
      }
      
      return response.data;
    } catch (error) {
      throw error.response?.data || error;
    }
  }
};

// Servicios de Usuario
export const userAPI = {
  // Obtener perfil
  getProfile: async () => {
    try {
      const response = await api.get('/users/profile');
      return response.data;
    } catch (error) {
      throw error.response?.data || error;
    }
  },

  // Actualizar perfil
  updateProfile: async (profileData) => {
    try {
      const response = await api.put('/users/profile', profileData);
      
      // Actualizar datos locales
      if (response.data.success) {
        const updatedUser = response.data.data.user;
        await AsyncStorage.setItem('user_data', JSON.stringify(updatedUser));
      }
      
      return response.data;
    } catch (error) {
      throw error.response?.data || error;
    }
  },

  // Cambiar contraseña
  changePassword: async (passwordData) => {
    try {
      const response = await api.put('/users/password', passwordData);
      return response.data;
    } catch (error) {
      throw error.response?.data || error;
    }
  },

  // Desactivar cuenta
  deactivateAccount: async () => {
    try {
      const response = await api.delete('/users/account');
      
      if (response.data.success) {
        await AsyncStorage.multiRemove(['auth_token', 'refresh_token', 'user_data']);
      }
      
      return response.data;
    } catch (error) {
      throw error.response?.data || error;
    }
  },

  // Obtener estadísticas
  getStats: async () => {
    try {
      const response = await api.get('/users/stats');
      return response.data;
    } catch (error) {
      throw error.response?.data || error;
    }
  }
};

// Servicios de Entrenamientos
export const workoutAPI = {
  // Obtener lista de entrenamientos
  getWorkouts: async (filters = {}) => {
    try {
      const params = new URLSearchParams();
      
      Object.keys(filters).forEach(key => {
        if (filters[key]) {
          params.append(key, filters[key]);
        }
      });
      
      const response = await api.get(`/workouts?${params.toString()}`);
      return response.data;
    } catch (error) {
      throw error.response?.data || error;
    }
  },

  // Obtener entrenamiento específico
  getWorkout: async (workoutId) => {
    try {
      const response = await api.get(`/workouts/${workoutId}`);
      return response.data;
    } catch (error) {
      throw error.response?.data || error;
    }
  },

  // Crear nuevo entrenamiento
  createWorkout: async (workoutData) => {
    try {
      const response = await api.post('/workouts', workoutData);
      return response.data;
    } catch (error) {
      throw error.response?.data || error;
    }
  },

  // Marcar entrenamiento como completado
  completeWorkout: async (workoutId, completionData) => {
    try {
      const response = await api.post(`/workouts/${workoutId}/complete`, completionData);
      return response.data;
    } catch (error) {
      throw error.response?.data || error;
    }
  },

  // Obtener historial de entrenamientos
  getWorkoutHistory: async (page = 1, limit = 20) => {
    try {
      const response = await api.get(`/workouts/user/history?page=${page}&limit=${limit}`);
      return response.data;
    } catch (error) {
      throw error.response?.data || error;
    }
  },

  // Obtener categorías
  getCategories: async () => {
    try {
      const response = await api.get('/workouts/categories');
      return response.data;
    } catch (error) {
      throw error.response?.data || error;
    }
  }
};

// Utilidades
export const apiUtils = {
  // Verificar si hay conexión a la API
  checkConnection: async () => {
    try {
      const response = await api.get('/health');
      return response.data;
    } catch (error) {
      throw error.response?.data || error;
    }
  },

  // Obtener token almacenado
  getStoredToken: async () => {
    try {
      return await AsyncStorage.getItem('auth_token');
    } catch (error) {
      console.error('Error obteniendo token:', error);
      return null;
    }
  },

  // Obtener datos de usuario almacenados
  getStoredUser: async () => {
    try {
      const userData = await AsyncStorage.getItem('user_data');
      return userData ? JSON.parse(userData) : null;
    } catch (error) {
      console.error('Error obteniendo datos de usuario:', error);
      return null;
    }
  },

  // Verificar si el usuario está autenticado
  isAuthenticated: async () => {
    try {
      const token = await AsyncStorage.getItem('auth_token');
      return !!token;
    } catch (error) {
      console.error('Error verificando autenticación:', error);
      return false;
    }
  }
};

// Exportar instancia de axios para uso directo si es necesario
export default api;
