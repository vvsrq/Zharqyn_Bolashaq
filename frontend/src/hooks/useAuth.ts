import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';
import { authApi } from '@/api/auth';
import type { LoginRequest, RegisterRequest, GoogleLoginRequest } from '@/types';
import toast from 'react-hot-toast';

export function useAuth() {
  const navigate = useNavigate();
  const { setTokens, setUser, logout: clearAuth, user, isAuthenticated } = useAuthStore();

  const login = useCallback(async (data: LoginRequest) => {
    const res = await authApi.login(data);
    setTokens(res.data.accessToken, res.data.refreshToken);
    const me = await authApi.getMe();
    setUser(me.data);
    toast.success('Вы успешно вошли в систему');
    navigate('/dashboard');
  }, [setTokens, setUser, navigate]);

  const register = useCallback(async (data: RegisterRequest) => {
    await authApi.register(data);
    toast.success('Регистрация успешна! Проверьте почту для получения OTP кода');
    navigate('/verify-otp', { state: { email: data.email } });
  }, [navigate]);

  const loginWithGoogle = useCallback(async (data: GoogleLoginRequest) => {
    const res = await authApi.loginWithGoogle(data);
    setTokens(res.data.accessToken, res.data.refreshToken);
    const me = await authApi.getMe();
    setUser(me.data);
    toast.success('Вы успешно вошли через Google');
    navigate('/dashboard');
  }, [setTokens, setUser, navigate]);

  const logout = useCallback(async () => {
    try {
      const refreshToken = useAuthStore.getState().refreshToken;
      if (refreshToken) {
        await authApi.logout(refreshToken);
      }
    } catch {
      // ignore
    } finally {
      clearAuth();
      navigate('/');
      toast.success('Вы вышли из системы');
    }
  }, [clearAuth, navigate]);

  const fetchUser = useCallback(async () => {
    try {
      const me = await authApi.getMe();
      setUser(me.data);
    } catch {
      clearAuth();
    }
  }, [setUser, clearAuth]);

  return { login, register, loginWithGoogle, logout, fetchUser, user, isAuthenticated };
}
