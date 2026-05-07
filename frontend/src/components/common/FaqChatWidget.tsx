import { MessageSquareQuoteIcon as MessageSquareQuestion, X, Send, Bot } from 'lucide-react';
import { useChat } from '@/hooks/useChat';
import { careerApi } from '@/api/career';
import { cn } from '@/utils/helpers';
import { useEffect, useRef } from 'react';
import { Spinner } from '../ui';

export function FaqChatWidget() {
  // Используем faqChatSend вместо chatSend
  const { isOpen, toggleChat, messages, input, setInput, isTyping, sendMessage } = useChat(careerApi.faqChatSend);
  const endRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (endRef.current) endRef.current.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isTyping, isOpen]);

  return (
    <>
      <button 
        onClick={toggleChat}
        className={cn("fixed bottom-6 left-6 z-50 flex items-center justify-center h-14 w-14 rounded-full bg-surface-800 text-white shadow-xl shadow-surface-800/20 transition-transform hover:scale-105 active:scale-95", isOpen && "translate-y-20 opacity-0")}
        title="Вопросы по платформе?"
      >
        <MessageSquareQuestion className="h-6 w-6" />
      </button>

      <div className={cn("fixed bottom-6 left-6 z-50 flex flex-col w-[350px] sm:w-[400px] h-[500px] max-h-[80vh] rounded-2xl bg-white shadow-2xl border border-surface-200 transition-all duration-300 origin-bottom-left", isOpen ? "scale-100 opacity-100" : "scale-90 opacity-0 pointer-events-none")}>
        <div className="flex items-center justify-between border-b border-surface-100 bg-surface-800 p-4 rounded-t-2xl">
          <div className="flex items-center gap-2 text-white">
            <Bot className="h-5 w-5" />
            <h3 className="font-semibold text-sm">FAQ Поддержка</h3>
          </div>
          <button onClick={toggleChat} className="text-surface-300 hover:text-white"><X className="h-5 w-5"/></button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 space-y-4 bg-surface-50/50">
          {messages.length === 0 && (
            <div className="text-center text-sm text-surface-500 mt-4">
              Здравствуйте! Я знаю всё о правилах получения грантов, дедлайнах и требованиях. Чем могу помочь?
            </div>
          )}
          {messages.map((msg, i) => (
            <div key={i} className={cn("flex w-full", msg.role === 'user' ? "justify-end" : "justify-start")}>
              <div className={cn("max-w-[85%] rounded-2xl px-4 py-2 text-sm", msg.role === 'user' ? "bg-surface-800 text-white rounded-br-none" : "bg-white border border-surface-200 text-surface-800 rounded-bl-none shadow-sm")}>
                {msg.content}
              </div>
            </div>
          ))}
          {isTyping && (
             <div className="flex justify-start">
               <div className="bg-white border border-surface-200 text-surface-400 rounded-2xl rounded-bl-none px-4 py-3 shadow-sm">
                 <Spinner className="h-4 w-4" />
               </div>
             </div>
          )}
          <div ref={endRef} />
        </div>

        <div className="p-3 border-t border-surface-100 bg-white rounded-b-2xl">
          <form onSubmit={e => { e.preventDefault(); sendMessage(); }} className="flex items-center gap-2 relative">
            <input 
              value={input} onChange={e => setInput(e.target.value)}
              placeholder="Задайте вопрос..."
              className="flex-1 rounded-xl border border-surface-200 bg-surface-50 px-4 py-2.5 text-sm focus:border-surface-400 focus:outline-none"
            />
            <button type="submit" disabled={isTyping || !input.trim()} className="absolute right-2 p-1.5 text-surface-800 disabled:text-surface-300">
              <Send className="h-5 w-5" />
            </button>
          </form>
        </div>
      </div>
    </>
  );
}