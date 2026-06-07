import { useEffect, useState } from 'react';
import { Navigate, useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { careerApi } from '@/api/career';
import { applicationsApi } from '@/api/applications';
import { Spinner } from '@/components/ui';
import { FileEdit, ArrowRight, Bot } from 'lucide-react';
import toast from 'react-hot-toast';

const CAREER_HANDOFF_STORAGE_KEY = 'career-handoff-state';

type CareerHandoffState = {
  sessionId: string;
  draft: string;
  direction: string;
};

function loadSavedHandoffState(): CareerHandoffState | null {
  if (typeof window === 'undefined') return null;
  try {
    const raw = window.sessionStorage.getItem(CAREER_HANDOFF_STORAGE_KEY);
    return raw ? (JSON.parse(raw) as CareerHandoffState) : null;
  } catch {
    return null;
  }
}

function saveHandoffState(state: CareerHandoffState) {
  if (typeof window === 'undefined') return;
  window.sessionStorage.setItem(CAREER_HANDOFF_STORAGE_KEY, JSON.stringify(state));
}

function clearHandoffState() {
  if (typeof window === 'undefined') return;
  window.sessionStorage.removeItem(CAREER_HANDOFF_STORAGE_KEY);
}

export function CareerHandoffPage() {
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const incomingState = location.state as { sessionId?: string; draft?: string; direction?: string };
  const savedState = loadSavedHandoffState();
  const unknownDirection = t('career.handoff.unknownDirection');
  const resolvedState = incomingState?.sessionId
    ? {
        sessionId: incomingState.sessionId,
        draft: incomingState.draft || '',
        direction: incomingState.direction || unknownDirection,
      }
    : savedState;

  const [draft, setDraft] = useState(resolvedState?.draft || '');
  const [direction, setDirection] = useState(resolvedState?.direction || unknownDirection);
  const [sessionId, setSessionId] = useState(resolvedState?.sessionId);
  const [isSubmitting, setIsSubmitting] = useState(false);

  useEffect(() => {
    if (incomingState?.sessionId) {
      const stateToSave: CareerHandoffState = {
        sessionId: incomingState.sessionId,
        draft: incomingState.draft || '',
        direction: incomingState.direction || unknownDirection,
      };
      saveHandoffState(stateToSave);
      setSessionId(stateToSave.sessionId);
      setDirection(stateToSave.direction);
      setDraft(stateToSave.draft);
    }
  }, [incomingState, unknownDirection]);

  useEffect(() => {
    if (sessionId) {
      saveHandoffState({ sessionId, draft, direction });
    }
  }, [sessionId, draft, direction]);

  if (!sessionId) {
    return <Navigate to="/career" replace />;
  }

  const handleCreateApplication = async () => {
    setIsSubmitting(true);
    try {
      await careerApi.updateSessionDraft(sessionId, draft);
      const { data: application } = await applicationsApi.createFromCareer(sessionId);

      clearHandoffState();
      toast.success(t('career.handoff.success'), { duration: 5000 });
      navigate(`/application/${application.id}/edit`);
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t('career.handoff.error'));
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
          <h1 className="font-display text-3xl text-surface-900">{t('career.handoff.title')}</h1>
          <p className="mt-1 text-surface-500">{t('career.handoff.directionLabel', { direction })}</p>
        </div>
      </div>

      <div className="card shadow-md border-emerald-100">
        <div className="mb-4 flex items-center gap-2 text-sm font-semibold text-emerald-700 bg-emerald-50 w-fit px-3 py-1.5 rounded-lg">
          <Bot className="h-4 w-4" />
          {t('career.handoff.aiBadge')}
        </div>

        <p className="mb-4 text-sm text-surface-600">{t('career.handoff.hint')}</p>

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
              <>{t('career.handoff.createApplication')} <ArrowRight className="h-4 w-4" /></>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
