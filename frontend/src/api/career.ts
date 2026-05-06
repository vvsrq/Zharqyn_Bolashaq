import { api } from './client';
import type { CareerResult } from '../types/career';

export const careerApi = {
  // Обращаемся напрямую к нашему Python-сервису
  textAnalyze: async (text: string) => {
    const { data } = await api.post<CareerResult>('/career/ai/text/analyze', { text });
    return data;
  },
  
  chatSend: async (history: any[], newMessage: string) => {
    const { data } = await api.post<{ reply: string }>('/career/ai/chat/message', { 
      history, 
      new_message: newMessage 
    });
    return data;
  }
};