// src/pages/career/CareerLandingPage.tsx
import { Link } from 'react-router-dom';
import { Target, FileText, BrainCircuit } from 'lucide-react';

export function CareerLandingPage() {
  return (
    <div className="mx-auto max-w-4xl px-4 py-16 sm:px-6">
      <div className="mb-12 text-center">
        <div className="mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-brand-50">
          <BrainCircuit className="h-8 w-8 text-brand-600" />
        </div>
        <h1 className="font-display text-4xl text-surface-900">Не уверены, куда поступить?</h1>
        <p className="mt-4 text-lg text-surface-500">
          Наш AI-коуч поможет определить ваши сильные стороны и подберет идеальные направления.
        </p>
      </div>

      <div className="grid gap-6 md:grid-cols-2">
        <Link
          to="/career/test"
          className="group rounded-3xl border border-brand-200 bg-brand-50/30 p-8 transition-all hover:-translate-y-1 hover:border-brand-400 hover:shadow-xl hover:shadow-brand-500/10"
        >
          <div className="mb-6 inline-flex rounded-2xl bg-brand-100 p-4 text-brand-700 transition-transform group-hover:scale-110">
            <Target className="h-8 w-8" />
          </div>
          <h2 className="font-display text-2xl text-surface-900">Пройти структурированный тест</h2>
          <p className="mt-3 text-surface-600">
            Ответьте на серию вопросов о ваших интересах, сильных сторонах и любимых предметах. Самый точный результат.
          </p>
        </Link>

        <Link
          to="/career/text-analyze"
          className="group rounded-3xl border border-surface-200 bg-white p-8 transition-all hover:-translate-y-1 hover:border-surface-300 hover:shadow-xl hover:shadow-surface-500/5"
        >
          <div className="mb-6 inline-flex rounded-2xl bg-surface-100 p-4 text-surface-600 transition-transform group-hover:scale-110">
            <FileText className="h-8 w-8" />
          </div>
          <h2 className="font-display text-2xl text-surface-900">Описать своими словами</h2>
          <p className="mt-3 text-surface-500">
            Напишите в свободной форме о своих увлечениях и хобби. ИИ проанализирует текст за 1 минуту.
          </p>
        </Link>
      </div>
    </div>
  );
}