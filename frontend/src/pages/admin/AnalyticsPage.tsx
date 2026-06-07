import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { adminApi } from '@/api/admin';
import { PageLoader } from '@/components/ui';
import type { AdminAnalyticsResponse, ApplicationStatus } from '@/types';
import { PieChart, Pie, Cell, BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, CartesianGrid } from 'recharts';
import { RefreshCw, TrendingUp, Users, BrainCircuit } from 'lucide-react';
import toast from 'react-hot-toast';
import { translateDict } from '@/utils/catalogLocale';

const COLORS = ['#0c8de9', '#10b981', '#f59e0b', '#ef4444', '#8b5cf6', '#06b6d4', '#64748b'];

export function AnalyticsPage() {
  const { t } = useTranslation();
  const [data, setData] = useState<AdminAnalyticsResponse | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => { loadData(); }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const res = await adminApi.getAnalytics();
      setData(res.data);
    } catch {
      toast.error(t('admin.analytics.loadError'));
    } finally {
      setLoading(false);
    }
  };

  if (loading && !data) return <PageLoader />;
  if (!data) return <div className="text-center py-20 text-surface-500">{t('admin.analytics.noData')}</div>;

  const pieData = (Object.entries(data.byStatus) as [ApplicationStatus, number][])
    .map(([status, count]) => ({
      name: t(`status.${status}`, { defaultValue: status }),
      value: count,
    }));

  const applicationsLabel = t('admin.analytics.applicationsLabel');
  const barData = data.byRegion.map(r => ({
    name: translateDict('catalogDict.region', r.region),
    [applicationsLabel]: r.total
  }));

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 mb-2">
        <div>
          <h1 className="font-display text-3xl text-surface-900">{t('admin.analytics.title')}</h1>
          <p className="mt-1 text-sm text-surface-500">{t('admin.analytics.subtitle')}</p>
        </div>
        <button onClick={loadData} disabled={loading} className="btn-secondary h-10 w-10 !px-0 rounded-xl justify-center">
          <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
        </button>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
        <div className="card border-brand-100 bg-brand-50/50 flex items-center gap-4">
          <div className="p-3 bg-brand-100 text-brand-600 rounded-xl"><Users className="h-6 w-6" /></div>
          <div>
            <p className="text-sm font-medium text-surface-500">{t('admin.analytics.totalApplications')}</p>
            <p className="text-2xl font-bold text-surface-900">{data.totalApplications}</p>
          </div>
        </div>
        <div className="card border-emerald-100 bg-emerald-50/50 flex items-center gap-4">
          <div className="p-3 bg-emerald-100 text-emerald-600 rounded-xl"><TrendingUp className="h-6 w-6" /></div>
          <div>
            <p className="text-sm font-medium text-surface-500">{t('admin.analytics.conversion')}</p>
            <p className="text-2xl font-bold text-surface-900">{((data.conversionRate ?? 0) * 100).toFixed(1)}%</p>
          </div>
        </div>
        <div className="card border-violet-100 bg-violet-50/50 flex items-center gap-4">
          <div className="p-3 bg-violet-100 text-violet-600 rounded-xl"><BrainCircuit className="h-6 w-6" /></div>
          <div>
            <p className="text-sm font-medium text-surface-500">{t('admin.analytics.avgAi')}</p>
            <p className="text-2xl font-bold text-surface-900">{(data.avgAIScore ?? 0).toFixed(1)} <span className="text-sm font-normal text-surface-400">/ 100</span></p>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">

        <div className="card flex flex-col">
          <h3 className="font-semibold text-surface-800 mb-6">{t('admin.analytics.byStatus')}</h3>
          <div className="flex-1 min-h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie data={pieData} cx="50%" cy="50%" innerRadius={60} outerRadius={100} paddingAngle={5} dataKey="value">
                  {pieData.map((_, index) => <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />)}
                </Pie>
                <Tooltip
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                  itemStyle={{ fontWeight: 600 }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-2 mt-4 text-xs">
            {pieData.map((entry, index) => (
              <div key={entry.name} className="flex items-center gap-1.5">
                <div className="w-3 h-3 rounded-full" style={{ backgroundColor: COLORS[index % COLORS.length] }} />
                <span className="text-surface-600">{entry.name} ({entry.value})</span>
              </div>
            ))}
          </div>
        </div>

        <div className="card flex flex-col">
          <h3 className="font-semibold text-surface-800 mb-6">{t('admin.analytics.byRegion')}</h3>
          <div className="flex-1 min-h-[300px]">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={barData} layout="vertical" margin={{ top: 0, right: 0, left: 30, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" horizontal={true} vertical={false} stroke="#e2e8f0" />
                <XAxis type="number" hide />
                <YAxis dataKey="name" type="category" axisLine={false} tickLine={false} tick={{ fontSize: 12, fill: '#64748b' }} />
                <Tooltip
                  cursor={{ fill: '#f1f5f9' }}
                  contentStyle={{ borderRadius: '12px', border: 'none', boxShadow: '0 4px 6px -1px rgb(0 0 0 / 0.1)' }}
                />
                <Bar dataKey={applicationsLabel} fill="#0c8de9" radius={[0, 4, 4, 0]} barSize={24} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        </div>

      </div>

      <div className="card">
        <h3 className="font-semibold text-surface-800 mb-4">{t('admin.analytics.topRejections')}</h3>
        {data.topRejectionReasons.length > 0 ? (
          <div className="overflow-x-auto rounded-xl border border-surface-200">
            <table className="w-full text-sm text-left">
              <thead className="bg-surface-50 border-b border-surface-200 text-surface-500">
                <tr>
                  <th className="px-5 py-3 font-medium">{t('admin.analytics.colReason')}</th>
                  <th className="px-5 py-3 font-medium text-right w-32">{t('admin.analytics.colCount')}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-surface-100">
                {data.topRejectionReasons.map((item, i) => (
                  <tr key={i} className="hover:bg-surface-50">
                    <td className="px-5 py-3 text-surface-800">{item.reason}</td>
                    <td className="px-5 py-3 text-right font-semibold text-surface-900">{item.count}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <div className="text-center py-8 text-surface-400 bg-surface-50 rounded-xl">
            {t('admin.analytics.noRejections')}
          </div>
        )}
      </div>

    </div>
  );
}
