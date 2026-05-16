import { useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import type { CareerResult, DirectionDetail } from '@/types/career';
import { Sparkles, BookOpen, ChevronRight } from 'lucide-react';
import { Modal, Spinner } from '@/components/ui';
import { careerApi } from '@/api/career';
import { CareerChatWidget } from '@/components/career/CareerChatWidget';
import toast from 'react-hot-toast';

const CAREER_RESULTS_STORAGE_KEY = 'career-results-state';

function loadSavedCareerResult(): CareerResult | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(CAREER_RESULTS_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as CareerResult) : null;
  } catch {
    return null;
  }
}

function saveCareerResult(result: CareerResult) {
  if (typeof window === 'undefined') return;
  window.sessionStorage.setItem(CAREER_RESULTS_STORAGE_KEY, JSON.stringify(result));
}

export function CareerResultsPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const incomingResult = location.state?.result as CareerResult;
  const [result, setResult] = useState<CareerResult | null>(incomingResult || loadSavedCareerResult());

  const [isModalOpen, setIsModalOpen] = useState(false);
  const [selectedDirection, setSelectedDirection] = useState<DirectionDetail | null>(null);
  const [personalStory, setPersonalStory] = useState('');
  const [longTermGoal, setLongTermGoal] = useState('');
  const [isGenerating, setIsGenerating] = useState(false);

  useEffect(() => {
    if (incomingResult) {
      setResult(incomingResult);
      saveCareerResult(incomingResult);
    }
  }, [incomingResult]);

  if (!result || !result.directions) {
    return <Navigate to="/career" replace />;
  }

  const handleSelectDirection = (dir: DirectionDetail) => {
    setSelectedDirection(dir);
    setIsModalOpen(true);
  };

  const handleGenerateAndProceed = async () => {
    if (!selectedDirection) return;
    setIsGenerating(true);

    try {
      // 1. Создаем сессию
      const session = await careerApi.createSession({
        source: 'TEXT', // или TEST, если пришли из теста (можно передавать во флагах роута)
        directions: result.directions,
        selected: selectedDirection.label,
      });

      // 2. Генерируем мотивационное письмо
      const motivation = await careerApi.generateMotivation({
        language: 'ru',
        selected_direction: selectedDirection.label,
        career_reasoning: selectedDirection.reasoning,
        personal_story: personalStory,
        long_term_goal: longTermGoal,
      });

      // 3. Переходим на страницу handoff (передаем данные в state)
      navigate('/career/handoff', {
        state: {
          sessionId: session.sessionId,
          draft: motivation.draft,
          direction: selectedDirection.label,
        },
      });
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Ошибка генерации мотивационного письма');
    } finally {
      setIsGenerating(false);
    }
  };

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 relative">
      <div className="mb-10 text-center animate-slide-up">
        <div className="mx-auto mb-4 flex h-16 w-16 items-center justify-center rounded-2xl bg-gradient-to-br from-brand-400 to-brand-600 shadow-xl shadow-brand-500/30">
          <Sparkles className="h-8 w-8 text-white" />
        </div>
        <h1 className="font-display text-4xl text-surface-900">Ваши идеальные направления</h1>
      </div>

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

            <button onClick={() => handleSelectDirection(dir)} className="btn-secondary w-full group">
              <BookOpen className="h-4 w-4" />
              Выбрать это
              <ChevronRight className="ml-auto h-4 w-4 transition-transform group-hover:translate-x-1" />
            </button>
          </div>
        ))}
      </div>

      {/* Модалка для сбора контекста */}
      <Modal isOpen={isModalOpen} onClose={() => !isGenerating && setIsModalOpen(false)} title="Создание идеальной заявки">
        <div className="space-y-4">
          <p className="text-sm text-surface-500">
            Мы сгенерируем черновик мотивационного письма для направления <b>{selectedDirection?.label}</b>. 
            Чтобы оно было уникальным, добавьте пару фактов о себе (опционально):
          </p>
          
          <div>
            <label className="mb-1.5 block text-sm font-medium text-surface-700">Ваш личный опыт или история (коротко)</label>
            <textarea
              value={personalStory}
              onChange={(e) => setPersonalStory(e.target.value)}
              className="input-field min-h-[80px] resize-y"
              placeholder="Например: В детстве разобрал папин компьютер..."
              disabled={isGenerating}
            />
          </div>
          <div>
            <label className="mb-1.5 block text-sm font-medium text-surface-700">Ваша долгосрочная цель</label>
            <textarea
              value={longTermGoal}
              onChange={(e) => setLongTermGoal(e.target.value)}
              className="input-field min-h-[80px] resize-y"
              placeholder="Например: Хочу создать свой стартап в AI..."
              disabled={isGenerating}
            />
          </div>

          <button onClick={handleGenerateAndProceed} disabled={isGenerating} className="btn-primary w-full shadow-lg shadow-brand-500/25">
            {isGenerating ? <Spinner /> : 'Сгенерировать черновик и продолжить'}
          </button>
        </div>
      </Modal>

      <CareerChatWidget />
    </div>
  );
}