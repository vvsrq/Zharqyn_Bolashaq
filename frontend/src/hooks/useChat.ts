// src/hooks/useChat.ts
import { useState } from 'react';
import type { ChatMessage } from '@/types/career';
import toast from 'react-hot-toast';

export function useChat(apiCall: (history: ChatMessage[], newMsg: string) => Promise<{ reply: string }>) {
  const [isOpen, setIsOpen] = useState(false);
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [input, setInput] = useState('');
  const[isTyping, setIsTyping] = useState(false);

  const toggleChat = () => setIsOpen(!isOpen);

  const sendMessage = async () => {
    if (!input.trim() || isTyping) return;

    const userMsg = input.trim();
    setInput('');
    const newHistory: ChatMessage[] =[...messages, { role: 'user', content: userMsg }];
    setMessages(newHistory);
    setIsTyping(true);

    try {
      // Исключаем системные промпты или технические детали из истории, если они там есть.
      const response = await apiCall(newHistory, userMsg);
      setMessages([...newHistory, { role: 'assistant', content: response.reply }]);
    } catch (err) {
      toast.error('Ошибка отправки сообщения');
      // Удаляем сообщение пользователя, если произошла ошибка
      setMessages(messages); 
    } finally {
      setIsTyping(false);
    }
  };

  return { isOpen, toggleChat, messages, input, setInput, isTyping, sendMessage };
}