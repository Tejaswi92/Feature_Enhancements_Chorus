import axios from 'axios';

const API_URL = process.env.REACT_APP_API_URL || 'http://localhost:8000';

const api = axios.create({
  baseURL: API_URL,
  headers: {
    'Content-Type': 'application/json',
  },
});

// Set auth token if available
const token = localStorage.getItem('token');
if (token) {
  api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
}

// Activities
export const getActivities = () => api.get('/api/activities/');
export const getActivity = (id) => api.get(`/api/activities/${id}`);
export const createActivity = (data) => api.post('/api/activities/', data);
export const updateActivity = (id, data) => api.put(`/api/activities/${id}`, data);
export const deleteActivity = (id) => api.delete(`/api/activities/${id}`);

// Payments
export const createPaymentOrder = (data) => api.post('/api/payments/create-order', data);
export const verifyPayment = (data) => api.post('/api/payments/verify', data);
export const getActivityPayments = (activityId) => api.get(`/api/payments/activity/${activityId}`);
export const getPayment = (paymentId) => api.get(`/api/payments/${paymentId}`);

// Expenses
export const createExpense = (data) => api.post('/api/expenses/', data);
export const getActivityExpenses = (activityId) => api.get(`/api/expenses/activity/${activityId}`);
export const updateExpense = (id, data) => api.put(`/api/expenses/${id}`, data);
export const deleteExpense = (id) => api.delete(`/api/expenses/${id}`);

// Balance
export const getActivityBalance = (activityId) => api.get(`/api/balance/activity/${activityId}`);

// Wallet
export const getWalletBalance = () => api.get('/api/wallet/balance');
export const getWalletTransactions = (skip = 0, limit = 50) => 
  api.get(`/api/wallet/transactions?skip=${skip}&limit=${limit}`);
export const concludeActivity = (activityId) => 
  api.post('/api/wallet/conclude-activity', { activity_id: activityId });

// Persona
export const updatePersona = (persona) => 
  api.put('/api/auth/persona', { persona });

// Expenses
export const uploadExpenseImage = (file) => {
  const formData = new FormData();
  formData.append('file', file);
  return api.post('/api/expenses/upload-image', formData, {
    headers: {
      'Content-Type': 'multipart/form-data',
    },
  });
};

export default api;

