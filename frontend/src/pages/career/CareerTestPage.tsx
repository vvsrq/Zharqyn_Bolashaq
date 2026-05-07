// src/pages/career/CareerTestPage.tsx
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { careerApi } from '@/api/career';
import { Spinner } from '@/components/ui';
import { ChevronRight, ChevronLeft, BrainCircuit } from 'lucide-react';
import { cn } from '@/utils/helpers';
import toast from 'react-hot-toast';

const INTERESTS =['Программирование', 'Математика', 'Биология и медицина', 'Искусство и дизайн', 'Спорт', 'Экономика', 'История', 'Языки', 'Инженерия', 'Общение с людьми', 'Писательство', 'Музыка'];
const STRENGTHS =['Аналитическое мышление', 'Креативность', 'Организаторские навыки', 'Коммуникабельность', 'Внимательность к деталям', 'Лидерство', 'Умение убеждать', 'Быстро обучаюсь'];
const SUBJECTS =['Алгебра', 'Геометрия', 'Физика', 'Химия', 'Биология', 'История', 'Литература', 'Иностранные языки', 'Информатика', 'География'];
const PERSONALITIES =[
  { id: 'analytical', label: 'Тихий аналитик (Люблю работать с данными и кодом в тишине)' },
  { id: 'leader', label: 'Общительный лидер (Нравится вести за собой людей и управлять)' },
  { id: 'creative', label: 'Творческий одиночка (Предпочитаю создавать визуальное/тексты)' },
  { id: 'team', label: 'Прагматичный командный игрок (Решаю задачи в группе, ориентирован на результат)' }
];

export function CareerTestPage() {
  const navigate = useNavigate();
  const [step, setStep] = useState(1);
  const[loading, setLoading] = useState(false);
  
  const [interests, setInterests] = useState<string[]>([]);
  const [strengths, setStrengths] = useState<string[]>([]);
  const [subjects, setSubjects] = useState<string[]>([]);
  const [personality, setPersonality] = useState<string>('');

  const toggleArrayItem = (item: string, state: string[], setState: (val: string[]) => void) => {
    if (state.includes(item)) setState(state.filter(i => i !== item));
    else setState([...state, item]);
  };

  const handleSubmit = async () => {
    if (!personality) {
      toast.error('Выберите тип личности');
      return;
    }
    
    setLoading(true);
    try {
      const result = await careerApi.testSubmit({
        interests,
        strengths,
        favoriteSubjects: subjects,
        personality
      });
      navigate('/career/results/new', { state: { result } });
    } catch (err) {
      toast.error('Ошибка анализа результатов');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="mx-auto max-w-3xl px-4 py-12 sm:px-6">
      <div className="mb-8 flex items-center gap-4">
        <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-50">
          <BrainCircuit className="h-6 w-6 text-brand-600" />
        </div>
        <div>
          <h1 className="font-display text-3xl text-surface-900">Профориентационный тест</h1>
          <p className="mt-1 text-surface-500">Шаг {step} из 4</p>
        </div>
      </div>

      <div className="card shadow-md relative overflow-hidden">
        {/* Progress bar */}
        <div className="absolute top-0 left-0 h-1 bg-surface-100 w-full">
          <div className="h-full bg-brand-500 transition-all duration-300" style={{ width: `${(step / 4) * 100}%` }} />
        </div>

        <div className="pt-4 min-h-[300px]">
          {step === 1 && (
            <div className="animate-fade-in">
              <h2 className="text-xl font-semibold mb-4 text-surface-800">1. Что вам интересно?</h2>
              <div className="flex flex-wrap gap-3">
                {INTERESTS.map(item => (
                  <button key={item} onClick={() => toggleArrayItem(item, interests, setInterests)}
                    className={cn("px-4 py-2 rounded-xl border text-sm font-medium transition-all", 
                      interests.includes(item) ? "bg-brand-50 border-brand-500 text-brand-700" : "bg-white border-surface-200 text-surface-600 hover:border-surface-300")}
                  >{item}</button>
                ))}
              </div>
            </div>
          )}

          {step === 2 && (
            <div className="animate-fade-in">
              <h2 className="text-xl font-semibold mb-4 text-surface-800">2. Ваши сильные стороны?</h2>
              <div className="flex flex-wrap gap-3">
                {STRENGTHS.map(item => (
                  <button key={item} onClick={() => toggleArrayItem(item, strengths, setStrengths)}
                    className={cn("px-4 py-2 rounded-xl border text-sm font-medium transition-all", 
                      strengths.includes(item) ? "bg-emerald-50 border-emerald-500 text-emerald-700" : "bg-white border-surface-200 text-surface-600 hover:border-surface-300")}
                  >{item}</button>
                ))}
              </div>
            </div>
          )}

          {step === 3 && (
            <div className="animate-fade-in">
              <h2 className="text-xl font-semibold mb-4 text-surface-800">3. Любимые предметы в школе?</h2>
              <div className="flex flex-wrap gap-3">
                {SUBJECTS.map(item => (
                  <button key={item} onClick={() => toggleArrayItem(item, subjects, setSubjects)}
                    className={cn("px-4 py-2 rounded-xl border text-sm font-medium transition-all", 
                      subjects.includes(item) ? "bg-amber-50 border-amber-500 text-amber-700" : "bg-white border-surface-200 text-surface-600 hover:border-surface-300")}
                  >{item}</button>
                ))}
              </div>
            </div>
          )}

          {step === 4 && (
            <div className="animate-fade-in">
              <h2 className="text-xl font-semibold mb-4 text-surface-800">4. Какой тип работы вам ближе?</h2>
              <div className="grid gap-3">
                {PERSONALITIES.map(item => (
                  <label key={item.id} className={cn("flex items-start gap-3 p-4 rounded-xl border cursor-pointer transition-all", 
                    personality === item.label ? "bg-brand-50 border-brand-500" : "bg-white border-surface-200 hover:bg-surface-50")}>
                    <input type="radio" name="personality" checked={personality === item.label} onChange={() => setPersonality(item.label)} className="mt-1 text-brand-600 focus:ring-brand-500" />
                    <span className="text-sm font-medium text-surface-800">{item.label}</span>
                  </label>
                ))}
              </div>
            </div>
          )}
        </div>

        <div className="mt-8 pt-6 border-t border-surface-100 flex justify-between items-center">
          <button onClick={() => setStep(s => Math.max(1, s - 1))} disabled={step === 1 || loading} className="btn-ghost disabled:opacity-0">
            <ChevronLeft className="h-4 w-4" /> Назад
          </button>
          
          {step < 4 ? (
            <button onClick={() => setStep(s => Math.min(4, s + 1))} className="btn-primary">
              Далее <ChevronRight className="h-4 w-4" />
            </button>
          ) : (
            <button onClick={handleSubmit} disabled={loading} className="btn-primary shadow-lg shadow-brand-600/25">
              {loading ? <Spinner /> : 'Получить результаты'}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}