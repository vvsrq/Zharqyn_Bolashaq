import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { careerApi } from '@/api/career';
import { Spinner } from '@/components/ui';
import { BrainCircuit, MessageSquareText, ArrowRight } from 'lucide-react';
import toast from 'react-hot-toast';

const TEXTAREA_MAX_HEIGHT = 480;

export function CareerTextAnalyzePage() {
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
      toast.error('Пожалуйста, напишите чуть подробнее (минимум 30 символов)');
      return;
    }

    setIsLoading(true);
    setClarifyingQuestions([]);
    try {
      const data = await careerApi.textAnalyze(text);
      
      if (data.clarifying_questions && data.clarifying_questions.length > 0 && (!data.directions || data.directions.length === 0)) {
        setClarifyingQuestions(data.clarifying_questions);
        toast.success('ИИ просит уточнить детали!');
      } else {
        // Успех, передаем результат на следующую страницу
        navigate('/career/results/new', { state: { result: data } });
      }
    } catch (err) {
      toast.error('Произошла ошибка при анализе');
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
          <h1 className="font-display text-3xl text-surface-900">Расскажите о себе</h1>
          <p className="mt-1 text-surface-500">ИИ проанализирует ваши интересы и предложит профессии</p>
        </div>
      </div>

      <div className="card shadow-md">
        <textarea
          ref={textareaRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder="Мне нравится ковыряться в железках, собирать ПК и я немного пишу на Python. В школе легко дается математика, но химию я терпеть не могу..."
          className="input-field min-h-[200px] resize-none overflow-y-auto text-base leading-relaxed"
          style={{ maxHeight: TEXTAREA_MAX_HEIGHT }}
          autoFocus
        />

        {clarifyingQuestions.length > 0 && (
          <div className="mt-6 animate-fade-in rounded-xl border border-amber-200 bg-amber-50 p-5">
            <h3 className="mb-3 font-semibold text-amber-900 flex items-center gap-2">
              <BrainCircuit className="h-5 w-5" /> Уточняющие вопросы от ИИ:
            </h3>
            <ul className="list-disc pl-5 space-y-2 text-sm text-amber-800">
              {clarifyingQuestions.map((q, idx) => <li key={idx}>{q}</li>)}
            </ul>
            <p className="mt-4 text-xs font-medium text-amber-700">
              Допишите ответы прямо в текстовое поле выше и нажмите кнопку снова.
            </p>
          </div>
        )}

        <div className="mt-6 flex items-center justify-between">
          <span className="text-sm text-surface-400">{text.length} символов</span>
          <button
            onClick={handleAnalyze}
            disabled={isLoading || text.length === 0}
            className="btn-primary py-3.5 px-8 text-base shadow-lg shadow-brand-600/20"
          >
            {isLoading ? <Spinner /> : (
              <>Анализировать <ArrowRight className="h-5 w-5" /></>
            )}
          </button>
        </div>
      </div>
    </div>
  );
}