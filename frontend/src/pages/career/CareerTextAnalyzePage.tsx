import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { careerApi } from '@/api/career';
import { Spinner } from '@/components/ui';
import { BrainCircuit, MessageSquareText, ArrowRight } from 'lucide-react';
import toast from 'react-hot-toast';

const TEXTAREA_MAX_HEIGHT = 480;

export function CareerTextAnalyzePage() {
  const { t } = useTranslation();
  const [text, setText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [clarifyingQuestions, setClarifyingQuestions] = useState<string[]>([]);
  const navigate = useNavigate();
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  useEffect(() => {
    const ta = textareaRef.current;
    if (!ta) return;
    ta.style.height = 'auto';
    ta.style.height = `${Math.min(ta.scrollHeight, TEXTAREA_MAX_HEIGHT)}px`;
  }, [text]);

  const handleAnalyze = async () => {
    if (text.length < 30) {
      toast.error(t('career.text.tooShort'));
      return;
    }

    setIsLoading(true);
    setClarifyingQuestions([]);
    try {
      const data = await careerApi.textAnalyze(text);

      if (data.clarifying_questions && data.clarifying_questions.length > 0 && (!data.directions || data.directions.length === 0)) {
        setClarifyingQuestions(data.clarifying_questions);
        toast.success(t('career.text.askClarify'));
      } else {
        navigate('/career/results/new', { state: { result: data } });
      }
    } catch (err) {
      toast.error(t('career.text.analyzeError'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <div className="mb-8 flex items-center gap-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-50">
          <MessageSquareText className="h-6 w-6 text-brand-600" />
        </div>
        <div>
          <h1 className="font-display text-3xl text-surface-900">{t('career.text.title')}</h1>
          <p className="mt-1 text-surface-500">{t('career.text.subtitle')}</p>
        </div>
      </div>

      <div className="card shadow-md">
        <textarea
          ref={textareaRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={t('career.text.placeholder')}
          className="input-field min-h-[200px] resize-none overflow-y-auto text-base leading-relaxed"
          style={{ maxHeight: TEXTAREA_MAX_HEIGHT }}
          autoFocus
        />

        {clarifyingQuestions.length > 0 && (
          <div className="mt-6 animate-fade-in rounded-xl border border-amber-200 bg-amber-50 p-5">
            <h3 className="mb-3 font-semibold text-amber-900 flex items-center gap-2">
              <BrainCircuit className="h-5 w-5" /> {t('career.text.clarifying')}
            </h3>
            <ul className="list-disc pl-5 space-y-2 text-sm text-amber-800">
              {clarifyingQuestions.map((q, idx) => <li key={idx}>{q}</li>)}
            </ul>
            <p className="mt-4 text-xs font-medium text-amber-700">{t('career.text.clarifyingHint')}</p>
          </div>
        )}

        <div className="mt-6 flex items-center justify-between">
          <span className="text-sm text-surface-400">{t('career.text.charCount', { count: text.length })}</span>
          <button
            onClick={handleAnalyze}
            disabled={isLoading || text.length === 0}
            className="btn-primary py-3.5 px-8 text-base shadow-lg shadow-brand-600/20"
          >
            {isLoading ? <Spinner /> : (
              <>{t('career.text.analyze')} <ArrowRight className="h-5 w-5" /></>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}
