import React, { createContext, useState, useEffect, useContext } from 'react';
import api from '../services/api';

const AuthContext = createContext();

export const useAuth = () => {
  const context = useContext(AuthContext);
  if (!context) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
};

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [token, setToken] = useState(localStorage.getItem('token'));

  useEffect(() => {
    if (token) {
      // Set token in axios defaults
      api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      // Fetch user info
      fetchUser();
    } else {
      setLoading(false);
    }
  }, [token]);

  const fetchUser = async () => {
    try {
      const response = await api.get('/api/auth/me');
      setUser(response.data);
    } catch (error) {
      // Token invalid, clear it
      logout();
    } finally {
      setLoading(false);
    }
  };

  const loginWithOTP = async (phone, otp, userData = null) => {
    const response = await api.post('/api/auth/otp/verify', {
      phone,
      otp,
      ...userData
    });

    const { access_token, user: userData_response } = response.data;
    setToken(access_token);
    setUser(userData_response);
    localStorage.setItem('token', access_token);
    api.defaults.headers.common['Authorization'] = `Bearer ${access_token}`;
    return { success: true, requiresFlatNumber: false };
  };

  const sendOTP = async (phone) => {
    await api.post('/api/auth/otp/send', { phone });
    return { success: true };
  };

  const loginWithGoogle = async (idToken) => {
    const response = await api.post('/api/auth/google', { id_token: idToken });
    const { access_token, user: userData, requires_flat_number } = response.data;
    
    setToken(access_token);
    setUser(userData);
    localStorage.setItem('token', access_token);
    api.defaults.headers.common['Authorization'] = `Bearer ${access_token}`;
    
    return { 
      success: true, 
      requiresFlatNumber: requires_flat_number || false 
    };
  };

  const completeGoogleSignup = async (flatNumber) => {
    const response = await api.post('/api/auth/google/complete', {
      flat_number: flatNumber
    });
    const { access_token, user: userData } = response.data;
    setUser(userData);
    setToken(access_token);
    localStorage.setItem('token', access_token);
    api.defaults.headers.common['Authorization'] = `Bearer ${access_token}`;
    return { success: true };
  };

  const logout = () => {
    setToken(null);
    setUser(null);
    localStorage.removeItem('token');
    delete api.defaults.headers.common['Authorization'];
  };

  const refreshUser = async () => {
    if (token) {
      try {
        const response = await api.get('/api/auth/me');
        setUser(response.data);
      } catch (error) {
        console.error('Failed to refresh user:', error);
      }
    }
  };

  const value = {
    user,
    token,
    loginWithOTP,
    sendOTP,
    loginWithGoogle,
    completeGoogleSignup,
    logout,
    refreshUser,
    loading,
    isAuthenticated: !!user,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

