import { api } from './client';
import type { CareerResult, CareerTestAnswers, CareerSessionCreate, CareerSessionResponse } from '../types/career';

export const careerApi = {
  textAnalyze: async (text: string) => {
    const { data } = await api.post<CareerResult>('/career/ai/text/analyze', { text });
    return data;
  },
  
  testSubmit: async (answers: CareerTestAnswers) => {
    const { data } = await api.post<CareerResult>('/career/ai/test/submit', { answers });
    return data;
  },

  chatSend: async (history: any[], newMessage: string) => {
    const { data } = await api.post<{ reply: string }>('/career/ai/chat/message', { 
      history, 
      new_message: newMessage 
    });
    return data;
  },

  faqChatSend: async (history: any[], newMessage: string) => {
    const { data } = await api.post<{ reply: string }>('/career/ai/faq/chat', { 
      history, 
      new_message: newMessage 
    });
    return data;
  },

  createSession: async (payload: CareerSessionCreate) => {
    const { data } = await api.post<CareerSessionResponse>('/career/session', payload);
    return data;
  },

  generateMotivation: async (payload: any) => {
    const { data } = await api.post<{ draft_text: string; word_count: number }>(
      '/career/ai/motivation/generate',
      payload,
    );
    return { draft: data.draft_text, wordCount: data.word_count };
  },

  updateSessionDraft: async (sessionId: string, motivationDraft: string) => {
    const { data } = await api.patch(`/career/session/${sessionId}`, { motivationDraft });
    return data;
  }
};