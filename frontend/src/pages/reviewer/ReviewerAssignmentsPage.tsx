import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { reviewApi } from '@/api/review';
import { EmptyState, Spinner, StatusBadge } from '@/components/ui';
import type { ReviewApplicationListItem } from '@/types';
import {
  REVIEW_RECOMMENDATION_COLORS,
  REVIEW_RECOMMENDATION_LABELS,
  formatDateTime,
} from '@/utils/helpers';
import { FileSearch, Search, Eye } from 'lucide-react';
import toast from 'react-hot-toast';

export function ReviewerAssignmentsPage() {
  const [assignments, setAssignments] = useState<ReviewApplicationListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');

  useEffect(() => {
    void loadAssignments();
  }, []);

  const loadAssignments = async () => {
    setLoading(true);
    try {
      const { data } = await reviewApi.getMyAssignments();
      setAssignments(data);
    } catch {
      toast.error('Не удалось загрузить reviewer assignments');
    } finally {
      setLoading(false);
    }
  };

  const filteredAssignments = assignments.filter((item) => {
    const haystack = [
      item.applicantName,
      item.iin,
      item.userEmail,
      item.status,
      item.recommendation,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    return haystack.includes(search.trim().toLowerCase());
  });

  return (
    <div>
      <div className="mb-8 flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
        <div>
          <h1 className="font-display text-3xl text-surface-900">Reviewer Dashboard</h1>
          <p className="mt-1 text-surface-500">
            Назначенные заявки, AI-assisted review workspace и финальные решения.
          </p>
        </div>
        <div className="relative w-full md:max-w-sm">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-surface-400" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Поиск по имени, ИИН, email..."
            className="input-field pl-10"
          />
        </div>
      </div>

      {loading ? (
        <div className="py-16 text-center">
          <Spinner className="mx-auto h-10 w-10 text-brand-600" />
        </div>
      ) : filteredAssignments.length === 0 ? (
        <EmptyState
          icon={<FileSearch className="h-12 w-12" />}
          title="Назначенных заявок пока нет"
          description="Когда администратор назначит тебе заявку, она появится здесь."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-surface-200 bg-white shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="border-b border-surface-200 bg-surface-50">
                  <th className="px-5 py-4 text-left font-semibold text-surface-600">Абитуриент</th>
                  <th className="px-5 py-4 text-left font-semibold text-surface-600">ИИН</th>
                  <th className="px-5 py-4 text-left font-semibold text-surface-600">Статус</th>
                  <th className="px-5 py-4 text-left font-semibold text-surface-600">Назначено</th>
                  <th className="px-5 py-4 text-left font-semibold text-surface-600">Recommendation</th>
                  <th className="px-5 py-4 text-right font-semibold text-surface-600">Действия</th>
                </tr>
              </thead>
              <tbody>
                {filteredAssignments.map((item) => (
                  <tr key={item.applicationId} className="border-b border-surface-100 hover:bg-surface-50">
                    <td className="px-5 py-4">
                      <p className="font-medium text-surface-800">{item.applicantName || 'Без имени'}</p>
                      <p className="text-xs text-surface-500">{item.userEmail}</p>
                    </td>
                    <td className="px-5 py-4 font-mono text-surface-600">{item.iin}</td>
                    <td className="px-5 py-4">
                      <StatusBadge status={item.status} />
                    </td>
                    <td className="px-5 py-4 text-surface-500">{formatDateTime(item.assignedAt)}</td>
                    <td className="px-5 py-4">
                      {item.recommendation ? (
                        <span
                          className={`rounded-full px-2.5 py-1 text-xs font-semibold ${
                            REVIEW_RECOMMENDATION_COLORS[item.recommendation]
                          }`}
                        >
                          {REVIEW_RECOMMENDATION_LABELS[item.recommendation]}
                        </span>
                      ) : (
                        <span className="text-surface-400">Черновик review</span>
                      )}
                    </td>
                    <td className="px-5 py-4 text-right">
                      <Link
                        to={`/review/applications/${item.applicationId}`}
                        className="inline-flex items-center gap-1 rounded-lg px-3 py-1.5 text-xs font-medium text-brand-600 transition-colors hover:bg-brand-50"
                      >
                        <Eye className="h-3.5 w-3.5" />
                        Открыть workspace
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
