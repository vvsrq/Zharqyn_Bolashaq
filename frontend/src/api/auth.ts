import { api } from './client';
import type {
  RegisterRequest,
  LoginRequest,
  GoogleLoginRequest,
  TokenResponse,
  StatusMessageResponse,
  ConfirmPasswordRequest,
  User,
} from '@/types';

export const authApi = {
  register(data: RegisterRequest) {
    return api.post<StatusMessageResponse>('/auth/register', data);
  },

  verifyOtp(email: string, otpCode: string) {
    return api.post<StatusMessageResponse>('/auth/verify-otp', null, {
      params: { email, otpCode },
    });
  },

  login(data: LoginRequest) {
    return api.post<TokenResponse>('/auth/login', data);
  },

  loginWithGoogle(data: GoogleLoginRequest) {
    return api.post<TokenResponse>('/auth/google', data);
  },

  refresh(refreshToken: string) {
    return api.post<TokenResponse>('/auth/refresh', { refreshToken });
  },

  logout(refreshToken: string) {
    return api.post<StatusMessageResponse>('/auth/logout', { refreshToken });
  },

  requestPasswordOtp(email: string) {
    return api.post<StatusMessageResponse>('/users/password/request-otp', { email });
  },

  confirmPasswordReset(data: ConfirmPasswordRequest) {
    return api.post<StatusMessageResponse>('/users/password/confirm', data);
  },

  getMe() {
    return api.get<User>('/users/me');
  },
};
