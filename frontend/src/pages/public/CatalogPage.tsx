import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { catalogApi } from '@/api/catalog';
import { Spinner, Pagination } from '@/components/ui';
import type { Program, CatalogFilters, PaginatedResponse } from '@/types';
import { Search, GraduationCap, MapPin, Clock, Award } from 'lucide-react';
import toast from 'react-hot-toast';
import {
  programDisplayName,
  universityDisplayName,
  translateDict,
} from '@/utils/catalogLocale';

export function CatalogPage() {
  const { t } = useTranslation();
  const [programs, setPrograms] = useState<PaginatedResponse<Program> | null>(null);
  const [filters, setFilters] = useState<CatalogFilters | null>(null);
  const [loading, setLoading] = useState(true);

  // Filter state
  const [search, setSearch] = useState('');
  const [region, setRegion] = useState('');
  const [entProfile, setEntProfile] = useState('');
  const [minScore] = useState<number | undefined>();
  const [page, setPage] = useState(0);
  const [pageSize, setPageSize] = useState(24);

  useEffect(() => {
    catalogApi.getFilters().then((r) => setFilters(r.data)).catch(() => {});
  }, []);

  useEffect(() => {
    loadPrograms();
  }, [page, pageSize, region, entProfile, minScore]);

  const loadPrograms = async () => {
    setLoading(true);
    try {
      const { data } = await catalogApi.getPrograms({
        search: search || undefined,
        region: region || undefined,
        entProfile: entProfile || undefined,
        minScore,
        page,
        limit: pageSize,
      });
      setPrograms(data);
    } catch {
      toast.error(t('catalog.loadError'));
    } finally {
      setLoading(false);
    }
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    setPage(0);
    loadPrograms();
  };

  const handlePageChange = (p: number) => {
    setPage(p);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <div className="mb-10">
        <h1 className="font-display text-3xl text-surface-900 md:text-4xl">
          {t('catalog.title')}
        </h1>
        <p className="mt-2 text-surface-500">{t('catalog.subtitle')}</p>
      </div>

      {/* Filters */}
      <div className="mb-8 rounded-2xl border border-surface-200 bg-white p-6 shadow-sm">
        <form onSubmit={handleSearch} className="flex flex-col gap-4 lg:flex-row lg:items-end">
          <div className="flex-1">
            <label className="mb-1.5 block text-sm font-medium text-surface-700">{t('catalog.search')}</label>
            <div className="relative">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-surface-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={t('catalog.searchPlaceholder')}
                className="input-field pl-10"
              />
            </div>
          </div>

          <div className="w-full lg:w-48">
            <label className="mb-1.5 block text-sm font-medium text-surface-700">{t('catalog.region')}</label>
            <select value={region} onChange={(e) => { setRegion(e.target.value); setPage(0); }} className="input-field">
              <option value="">{t('catalog.allRegions')}</option>
              {filters?.regions.map((r) => (
                <option key={r} value={r}>{translateDict('catalogDict.region', r)}</option>
              ))}
            </select>
          </div>

          <div className="w-full lg:w-48">
            <label className="mb-1.5 block text-sm font-medium text-surface-700">{t('catalog.entProfile')}</label>
            <select value={entProfile} onChange={(e) => { setEntProfile(e.target.value); setPage(0); }} className="input-field">
              <option value="">{t('catalog.allProfiles')}</option>
              {filters?.entProfiles.map((p) => (
                <option key={p} value={p}>{translateDict('catalogDict.entProfile', p)}</option>
              ))}
            </select>
          </div>

          <button type="submit" className="btn-primary whitespace-nowrap">
            {t('catalog.find')}
          </button>
        </form>
      </div>

      {/* Results */}
      {loading ? (
        <div className="py-16 text-center">
          <Spinner className="mx-auto h-10 w-10 text-brand-600" />
        </div>
      ) : programs && programs.content.length > 0 ? (
        <>
          <div className="mb-6 flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-sm text-surface-500">
              {t('catalog.found', { count: programs.totalElements })}
            </p>
            <label className="flex items-center gap-2 text-sm text-surface-500">
              {t('catalog.perPage')}
              <select
                value={pageSize}
                onChange={(e) => {
                  setPageSize(Number(e.target.value));
                  setPage(0);
                }}
                className="rounded-lg border border-surface-200 bg-white px-2 py-1 text-sm text-surface-700 focus:border-brand-500 focus:outline-none focus:ring-1 focus:ring-brand-500"
              >
                <option value={12}>12</option>
                <option value={24}>24</option>
                <option value={48}>48</option>
                <option value={96}>96</option>
              </select>
            </label>
          </div>

          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {programs.content.map((program) => (
              <ProgramCard key={program.id} program={program} />
            ))}
          </div>

          <Pagination
            page={programs.page}
            totalPages={programs.totalPages}
            onPageChange={handlePageChange}
          />
          <p className="mt-3 text-center text-xs text-surface-400">
            {t('catalog.pageOf', { current: programs.page + 1, total: programs.totalPages })}
          </p>
        </>
      ) : (
        <div className="rounded-2xl bg-surface-50 py-16 text-center">
          <GraduationCap className="mx-auto h-12 w-12 text-surface-300" />
          <p className="mt-4 text-lg text-surface-500">{t('catalog.empty')}</p>
          <p className="mt-1 text-sm text-surface-400">{t('catalog.emptyHint')}</p>
        </div>
      )}
    </div>
  );
}

function ProgramCard({ program }: { program: Program }) {
  const { t } = useTranslation();
  return (
    <div className="card flex flex-col justify-between transition-all hover:-translate-y-1 hover:shadow-lg">
      <div>
        <div className="mb-3 flex items-center gap-2">
          <span className="rounded-lg bg-brand-50 px-2.5 py-1 text-xs font-semibold text-brand-700">
            {program.programCode}
          </span>
          <span className="rounded-lg bg-surface-100 px-2.5 py-1 text-xs text-surface-600">
            {translateDict('catalogDict.degree', program.degree)}
          </span>
        </div>

        <h3 className="mb-2 font-display text-lg text-surface-800">{programDisplayName(program)}</h3>
        <p className="text-sm text-surface-500">{universityDisplayName(program)}</p>

        <div className="mt-4 space-y-2">
          <div className="flex items-center gap-2 text-xs text-surface-500">
            <MapPin className="h-3.5 w-3.5" />
            {translateDict('catalogDict.city', program.city)}
          </div>
          <div className="flex items-center gap-2 text-xs text-surface-500">
            <Clock className="h-3.5 w-3.5" />
            {translateDict('catalogDict.duration', program.duration)}
          </div>
          {program.language.length > 0 && (
            <div className="flex items-center gap-2 text-xs text-surface-500">
              <span>🌐</span>
              {program.language.join(', ')}
            </div>
          )}
        </div>
      </div>

      <div className="mt-5 flex items-center justify-between border-t border-surface-100 pt-4">
        <div className="flex items-center gap-1">
          <Award className="h-4 w-4 text-gold-500" />
          <span className="text-sm font-semibold text-surface-800">
            {t('catalog.grants', { count: program.grantCount })}
          </span>
        </div>
        <div className="text-right">
          <p className="text-xs text-surface-500">{t('catalog.passingScore')}</p>
          <p className="font-mono text-sm font-bold text-brand-600">{program.passingScore}</p>
        </div>
      </div>
    </div>
  );
}
