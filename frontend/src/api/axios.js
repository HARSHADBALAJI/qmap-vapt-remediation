import axios from 'axios';

const API = axios.create({
  baseURL: process.env.REACT_APP_API_URL ? `${process.env.REACT_APP_API_URL}/api` : 'http://localhost:5010/api',
});

API.interceptors.request.use(
  config => {
    const token = localStorage.getItem('token');
    if (token) {
      config.headers.Authorization = `Token ${token}`;
    }
    return config;
  },
  error => Promise.reject(error)
);

API.interceptors.response.use(
  response => response,
  error => {
    const isLoginRequest = error.config?.url?.includes('/login/');
    if (error.response?.status === 401 && !isLoginRequest) {
      localStorage.clear();
      window.location.href = '/login';
    }
    return Promise.reject(error);
  }
);

export const getErrorMessage = (err) => {
  if (err.response?.status === 429) {
    const detail = err.response?.data?.detail;
    if (detail) return detail;
    return 'Too many requests. Please wait before trying again.';
  }
  return err.response?.data?.name?.[0] || err.response?.data?.detail || 'Operation failed';
};

export default API;
