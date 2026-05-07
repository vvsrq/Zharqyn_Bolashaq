import { useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { careerApi } from '@/api/career';
import { applicationsApi } from '@/api/applications';
import { Spinner } from '@/components/ui';
import { FileEdit, ArrowRight, Bot } from 'lucide-react';
import toast from 'react-hot-toast';

export function CareerHandoffPage() {
  const location = useLocation();
  const navigate = useNavigate();
  const state = location.state as { sessionId?: string; draft?: string; direction?: string };

  const [draft, setDraft] = useState(state?.draft || '');
  const [isSubmitting, setIsSubmitting] = useState(false);

  if (!state?.sessionId) {
    return <Navigate to="/career" replace />;
  }

  const handleCreateApplication = async () => {
    setIsSubmitting(true);
    try {
      // 1. Сохраняем отредактированный драфт в сессии
      await careerApi.updateSessionDraft(state.sessionId!, draft);
      
      // 2. Создаем реальную заявку
      const { data: application } = await applicationsApi.createFromCareer(state.sessionId!);
      
      toast.success('Заявка создана! Заполните оставшиеся поля.', { duration: 5000 });
      // 3. Редирект в визард на заполнение анкеты
      navigate(`/application/${application.id}/edit`);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Ошибка создания заявки');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="mx-auto max-w-4xl px-4 py-12 sm:px-6">
      <div className="mb-8 flex items-center gap-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-50">
          <FileEdit className="h-6 w-6 text-emerald-600" />
        </div>
        <div>
          <h1 className="font-display text-3xl text-surface-900">Черновик заявки</h1>
          <p className="mt-1 text-surface-500">Направление: {state.direction}</p>
        </div>
      </div>

      <div className="card shadow-md border-emerald-100">
        <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-emerald-700 bg-emerald-50 w-fit px-3 py-1.5 rounded-lg">
          <Bot className="h-4 w-4" />
          AI сгенерировал основу для мотивационного письма
        </div>
        
        <p className="mb-4 text-sm text-surface-600">
          Вы можете отредактировать текст прямо сейчас или сделать это позже в анкете.
        </p>

        <textarea
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          className="input-field min-h-[300px] resize-y leading-relaxed"
          disabled={isSubmitting}
        />

        <div className="mt-8 flex justify-end">
          <button
            onClick={handleCreateApplication}
            disabled={isSubmitting || draft.trim().length === 0}
            className="btn-primary shadow-lg shadow-emerald-600/20 bg-emerald-600 hover:bg-emerald-700"
          >
            {isSubmitting ? <Spinner /> : (
              <>Создать заявку <ArrowRight className="h-4 w-4" /></>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}