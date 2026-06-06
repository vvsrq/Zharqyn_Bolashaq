import { useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuthStore } from '@/store/authStore';
import { authApi } from '@/api/auth';
import type { LoginRequest, RegisterRequest, GoogleLoginRequest } from '@/types';
import { getHomeRoute, mergeUserWithRoles } from '@/utils/auth';
import toast from 'react-hot-toast';

export function useAuth() {
  const navigate = useNavigate();
  const { setTokens, setUser, logout: clearAuth, user, isAuthenticated } = useAuthStore();

  const login = useCallback(async (data: LoginRequest) => {
    const res = await authApi.login(data);
    setTokens(res.data.accessToken, res.data.refreshToken);
    const me = await authApi.getMe();
    const hydratedUser = mergeUserWithRoles(me.data, res.data.accessToken);
    setUser(hydratedUser);
    toast.success('Вы успешно вошли в систему');
    navigate(getHomeRoute(hydratedUser));
  }, [setTokens, setUser, navigate]);

  const register = useCallback(async (data: RegisterRequest) => {
    await authApi.register(data);
    toast.success('Регистрация успешна! Проверьте почту для получения OTP кода');
    navigate('/verify-otp', { state: { email: data.email } });
  }, [navigate]);

  const verifyOtp = useCallback(async (email: string, otpCode: string) => {
    const res = await authApi.verifyOtp(email, otpCode);
    
    setTokens(res.data.accessToken, res.data.refreshToken);
    const me = await authApi.getMe();
    const hydratedUser = mergeUserWithRoles(me.data, res.data.accessToken);
    setUser(hydratedUser);
    
    toast.success('Аккаунт подтвержден! Вы вошли в систему.');
    navigate(getHomeRoute(hydratedUser)); 
  }, [setTokens, setUser, navigate]);

  const loginWithGoogle = useCallback(async (data: GoogleLoginRequest) => {
    const res = await authApi.loginWithGoogle(data);
    setTokens(res.data.accessToken, res.data.refreshToken);
    const me = await authApi.getMe();
    const hydratedUser = mergeUserWithRoles(me.data, res.data.accessToken);
    setUser(hydratedUser);
    toast.success('Вы успешно вошли через Google');
    navigate(getHomeRoute(hydratedUser));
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
      const accessToken = useAuthStore.getState().accessToken;
      const me = await authApi.getMe();
      setUser(mergeUserWithRoles(me.data, accessToken));
    } catch {
      clearAuth();
    }
  }, [setUser, clearAuth]);

  return { login, register, loginWithGoogle, logout, fetchUser, verifyOtp, user, isAuthenticated };
}