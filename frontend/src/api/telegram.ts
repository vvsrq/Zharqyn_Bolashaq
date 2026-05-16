import { api } from './client';

export interface TelegramLinkResponse {
  token: string;
  deepLinkUrl: string;
  ttlSeconds: number;
}

export const telegramApi = {
  issueLink() {
    return api.post<TelegramLinkResponse>('/users/telegram/issue-link');
  },
};
