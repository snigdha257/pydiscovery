import axios from 'axios';

const API_BASE_URL = import.meta.env.VITE_API_URL || 'http://localhost:3000';

const api = axios.create({
  baseURL: API_BASE_URL,
  withCredentials: true,
});

export const modulesService = {
  getAll: async (params?: any) => {
    const { data } = await api.get('/modules', { params });
    return data;
  },
  getOne: async (moduleId: string) => {
    const { data } = await api.get(`/modules/${moduleId}`);
    return data;
  },
};

export { api as default };
