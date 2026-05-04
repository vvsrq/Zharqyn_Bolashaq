import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import type { CareerResult } from '@/types/career';
import { Target, Sparkles, BookOpen, ChevronRight, MessageCircle } from 'lucide-react';

export function CareerResultsPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const result = location.state?.result as CareerResult;

  if (!result || !result.directions) {
    return <Navigate to="/career" replace />;
  }

  const handleCreateApplication = () => {
    // В будущем тут будет вызов /applications/from-career
    navigate('/dashboard');
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6">
      <div className="mb-10 text-center animate-slide-up">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-400 to-brand-600 shadow-xl shadow-brand-500/30">
          <Sparkles className="h-8 w-8 text-white" />
        </div>
        <h1 className="font-display text-4xl text-surface-900">Ваши идеальные направления</h1>
      </div>

      {/* Summary от AI */}
      <div className="mb-10 rounded-3xl border border-surface-200 bg-white p-8 text-center shadow-sm">
        <p className="text-lg leading-relaxed text-surface-700">"{result.summary_for_user}"</p>
        
        {result.extracted_interests && result.extracted_interests.length > 0 && (
          <div className="mt-6 flex flex-wrap justify-center gap-2">
            {result.extracted_interests.map((interest, idx) => (
              <span key={idx} className="rounded-full bg-surface-100 px-3 py-1 text-xs font-medium text-surface-600">
                {interest}
              </span>
            ))}
          </div>
        )}
      </div>

      {/* Карточки направлений */}
      <div className="grid gap-6 md:grid-cols-3">
        {result.directions.map((dir, idx) => (
          <div key={idx} className="relative flex flex-col rounded-3xl border border-surface-200 bg-white p-6 shadow-sm transition-transform hover:-translate-y-1 hover:shadow-lg">
            {idx === 0 && (
              <div className="absolute -top-3 left-1/2 -translate-x-1/2 rounded-full bg-gold-400 px-3 py-1 text-xs font-bold uppercase tracking-wider text-gold-900 shadow-sm">
                Топ выбор
              </div>
            )}
            
            <div className="mb-4 flex items-center justify-between">
              <span className="rounded-lg bg-brand-50 px-3 py-1 font-mono text-sm font-bold text-brand-600">
                {dir.code}
              </span>
              <div className="flex items-center gap-1 font-display text-2xl text-surface-900">
                {dir.match_percent}<span className="text-surface-400">%</span>
              </div>
            </div>

            <h3 className="mb-3 font-display text-xl text-surface-900">{dir.label}</h3>
            <p className="mb-6 flex-1 text-sm leading-relaxed text-surface-500">{dir.reasoning}</p>

            <button onClick={handleCreateApplication} className="btn-secondary w-full group">
              <BookOpen className="h-4 w-4" />
              Подать заявку
              <ChevronRight className="ml-auto h-4 w-4 transition-transform group-hover:translate-x-1" />
            </button>
          </div>
        ))}
      </div>

      <div className="mt-12 flex justify-center">
        <button 
          onClick={() => alert('Чат в разработке!')} 
          className="btn-ghost flex items-center gap-2 text-brand-600"
        >
          <MessageCircle className="h-5 w-5" />
          Хотите обсудить результаты с ИИ?
        </button>
      </div>
    </div>
  );
}