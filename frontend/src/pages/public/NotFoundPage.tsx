import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Home, ArrowLeft, Search } from 'lucide-react';

export function NotFoundPage() {
  const navigate = useNavigate();

  return (
    <div className="relative flex min-h-screen items-center justify-center overflow-hidden bg-surface-50">
      {/* Dynamic Background Elements */}
      <div className="absolute left-1/2 top-1/2 -z-10 h-[600px] w-[600px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand-200/30 blur-3xl" />
      <div className="absolute right-0 top-0 -z-10 h-[400px] w-[400px] rounded-full bg-blue-200/30 blur-3xl" />
      <div className="absolute bottom-0 left-0 -z-10 h-[500px] w-[500px] rounded-full bg-purple-200/30 blur-3xl" />

      <div className="relative z-10 mx-auto max-w-2xl px-4 text-center">
        {/* Animated 404 Header */}
        <div className="relative mb-8 flex justify-center">
          <h1 className="text-[150px] font-black leading-none text-brand-600/10 sm:text-[200px]">
            404
          </h1>
          <div className="absolute inset-0 flex items-center justify-center">
            <div className="flex h-24 w-24 items-center justify-center rounded-full bg-brand-100 text-brand-600 shadow-xl shadow-brand-500/20 sm:h-32 sm:w-32">
              <Search className="h-10 w-10 sm:h-16 sm:w-16" strokeWidth={2.5} />
            </div>
          </div>
        </div>

        {/* Text Content */}
        <div className="space-y-4">
          <h2 className="font-display text-3xl font-bold tracking-tight text-surface-900 sm:text-4xl">
            Страница не найдена
          </h2>
          <p className="mx-auto max-w-md text-base text-surface-500 sm:text-lg">
            Похоже, вы свернули не туда. Страница, которую вы ищете, была перемещена, удалена или никогда не существовала.
          </p>
        </div>

        {/* Action Buttons */}
        <div className="mt-10 flex flex-col items-center justify-center gap-4 sm:flex-row">
          <button
            onClick={() => navigate(-1)}
            className="group flex w-full items-center justify-center gap-2 rounded-xl bg-white px-6 py-3.5 text-sm font-semibold text-surface-700 shadow-sm ring-1 ring-inset ring-surface-200 transition-all hover:bg-surface-50 hover:text-brand-600 sm:w-auto"
          >
            <ArrowLeft className="h-4 w-4 transition-transform group-hover:-translate-x-1" />
            Назад
          </button>
          
          <Link
            to="/"
            className="group flex w-full items-center justify-center gap-2 rounded-xl bg-brand-600 px-6 py-3.5 text-sm font-semibold text-white shadow-lg shadow-brand-500/30 transition-all hover:bg-brand-500 hover:shadow-brand-500/40 sm:w-auto"
          >
            <Home className="h-4 w-4 transition-transform group-hover:scale-110" />
            На главную
          </Link>
        </div>

        {/* Optional decorative elements */}
        <div className="mt-16 flex justify-center gap-3 opacity-50">
          <div className="h-2 w-2 animate-bounce rounded-full bg-brand-400" style={{ animationDelay: '0ms' }} />
          <div className="h-2 w-2 animate-bounce rounded-full bg-brand-500" style={{ animationDelay: '150ms' }} />
          <div className="h-2 w-2 animate-bounce rounded-full bg-brand-600" style={{ animationDelay: '300ms' }} />
        </div>
      </div>
    </div>
  );
}
