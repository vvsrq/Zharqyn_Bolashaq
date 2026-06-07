import React from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/utils/helpers';

// ==================== Spinner ====================
export function Spinner({ className }: { className?: string }) {
  return (
    <svg
      className={cn('h-5 w-5 animate-spin text-current', className)}
      xmlns="http://www.w3.org/2000/svg"
      fill="none"
      viewBox="0 0 24 24"
    >
      <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
      <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
    </svg>
  );
}

// ==================== PageLoader ====================
export function PageLoader() {
  const { t } = useTranslation();
  return (
    <div className="flex min-h-[60vh] items-center justify-center">
      <div className="flex flex-col items-center gap-4">
        <Spinner className="h-10 w-10 text-brand-600" />
        <p className="text-sm text-surface-500">{t('common.loading')}</p>
      </div>
    </div>
  );
}

// ==================== StatusBadge ====================
import { STATUS_COLORS } from '@/utils/helpers';
import type { ApplicationStatus } from '@/types';

export function StatusBadge({ status }: { status: ApplicationStatus }) {
  const { t } = useTranslation();
  return (
    <span className={cn('badge', STATUS_COLORS[status])}>
      {t(`status.${status}`)}
    </span>
  );
}

// ==================== EmptyState ====================
export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: React.ReactNode;
  title: string;
  description?: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border-2 border-dashed border-surface-200 bg-surface-50/50 px-8 py-16 text-center">
      {icon && <div className="mb-4 text-surface-300">{icon}</div>}
      <h3 className="font-display text-xl text-surface-700">{title}</h3>
      {description && (
        <p className="mt-2 max-w-md text-sm text-surface-500">{description}</p>
      )}
      {action && <div className="mt-6">{action}</div>}
    </div>
  );
}

// ==================== Modal ====================
export function Modal({
  isOpen,
  onClose,
  title,
  children,
}: {
  isOpen: boolean;
  onClose: () => void;
  title: string;
  children: React.ReactNode;
}) {
  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      <div className="fixed inset-0 bg-surface-900/40 backdrop-blur-sm" onClick={onClose} />
      <div className="relative z-10 w-full max-w-lg animate-scale-in rounded-2xl bg-white p-8 shadow-2xl">
        <div className="mb-6 flex items-center justify-between">
          <h2 className="font-display text-2xl text-surface-900">{title}</h2>
          <button
            onClick={onClose}
            className="rounded-lg p-2 text-surface-400 transition-colors hover:bg-surface-100 hover:text-surface-600"
          >
            <svg className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>
        {children}
      </div>
    </div>
  );
}

// ==================== Pagination ====================
function buildPageWindow(current: number, total: number, siblings = 1): (number | 'gap')[] {
  const set = new Set<number>();
  set.add(0);
  if (total > 1) set.add(total - 1);
  for (let i = current - siblings; i <= current + siblings; i++) {
    if (i >= 0 && i < total) set.add(i);
  }
  const sorted = Array.from(set).sort((a, b) => a - b);
  const items: (number | 'gap')[] = [];
  let prev = -2;
  for (const p of sorted) {
    if (p - prev > 1) items.push('gap');
    items.push(p);
    prev = p;
  }
  return items;
}

export function Pagination({
  page,
  totalPages,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  onPageChange: (page: number) => void;
}) {
  if (totalPages <= 1) return null;

  const items = buildPageWindow(page, totalPages, 1);

  return (
    <nav className="flex flex-wrap items-center justify-center gap-1 pt-6">
      <button
        onClick={() => onPageChange(page - 1)}
        disabled={page === 0}
        className="btn-ghost disabled:opacity-30"
        aria-label="Previous page"
      >
        ←
      </button>
      {items.map((item, idx) =>
        item === 'gap' ? (
          <span
            key={`gap-${idx}`}
            className="flex h-9 w-9 items-center justify-center text-sm text-surface-400"
          >
            …
          </span>
        ) : (
          <button
            key={item}
            onClick={() => onPageChange(item)}
            className={cn(
              'flex h-9 min-w-9 items-center justify-center rounded-lg px-2 text-sm font-medium transition-colors',
              item === page
                ? 'bg-brand-600 text-white'
                : 'text-surface-600 hover:bg-surface-100'
            )}
            aria-current={item === page ? 'page' : undefined}
          >
            {item + 1}
          </button>
        )
      )}
      <button
        onClick={() => onPageChange(page + 1)}
        disabled={page >= totalPages - 1}
        className="btn-ghost disabled:opacity-30"
        aria-label="Next page"
      >
        →
      </button>
    </nav>
  );
}
