import { useEffect, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { applicationsApi } from '@/api/applications';
import { documentsApi } from '@/api/documents';
import { catalogApi } from '@/api/catalog';
import { Spinner, PageLoader } from '@/components/ui';
import type {
  Application,
  Achievement,
  AchievementCategory,
  AchievementLevel,
  AchievementResult,
  PersonalData,
  Preference,
  ApplicationDocument,
  University,
  Program,
} from '@/types';
import {
  User,
  Check,
  BookOpen,
  Trophy,
  PenSquare,
  ListOrdered,
  Upload,
  Send,
  ChevronRight,
  ChevronLeft,
  Trash2,
  Plus,
  Download,
  Lock,
} from 'lucide-react';
import { DOCUMENT_VERIFICATION_COLORS, downloadBlob } from '@/utils/helpers';
import { programDisplayName, universityListName, translateDict } from '@/utils/catalogLocale';
import type { DocumentType } from '@/types';
import toast from 'react-hot-toast';
import { useAuthStore } from '@/store/authStore';
import i18n from '@/i18n';

const STEP_DEFS = [
  { id: 'personal', key: 'personal', icon: User },
  { id: 'education', key: 'education', icon: BookOpen },
  { id: 'achievements', key: 'achievements', icon: Trophy },
  { id: 'narrative', key: 'narrative', icon: PenSquare },
  { id: 'preferences', key: 'preferences', icon: ListOrdered },
  { id: 'documents', key: 'documents', icon: Upload },
  { id: 'review', key: 'review', icon: Send },
];

const LAST_STEP_INDEX = STEP_DEFS.length - 1;
const DOCUMENTS_STEP_INDEX = STEP_DEFS.findIndex((s) => s.id === 'documents');

type AchievementDraft = {
  id?: string;
  category: AchievementCategory | '';
  title: string;
  organizer: string;
  subjectArea: string;
  achievementLevel: AchievementLevel | '';
  result: AchievementResult | '';
  year: string;
  description: string;
};

function createEmptyAchievementDraft(): AchievementDraft {
  return {
    id: undefined,
    category: '',
    title: '',
    organizer: '',
    subjectArea: '',
    achievementLevel: '',
    result: '',
    year: '',
    description: '',
  };
}

function mapAchievementToDraft(achievement: Achievement): AchievementDraft {
  return {
    id: achievement.id,
    category: achievement.category,
    title: achievement.title,
    organizer: achievement.organizer || '',
    subjectArea: achievement.subjectArea || '',
    achievementLevel: achievement.achievementLevel || '',
    result: achievement.result || '',
    year: achievement.year ? String(achievement.year) : '',
    description: achievement.description || '',
  };
}

function hasNarrative(application: Application) {
  return Boolean(application.essay?.trim() || application.motivationLetter?.trim());
}

function resolveInitialStep(application: Application) {
  if (application.currentStep === 'SUBMITTED' || application.status === 'SUBMITTED') {
    return LAST_STEP_INDEX;
  }
  if (!application.personalData) return 0;
  if (!application.education) return 1;
  if (!application.achievements?.length) return 2;
  if (!hasNarrative(application)) return 3;
  if (!application.preferences?.length) return 4;
  if (application.currentStep === 'DOCUMENTS') return 5;
  return LAST_STEP_INDEX;
}

export function ApplicationWizardPage() {
  const { t } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [application, setApplication] = useState<Application | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [step, setStep] = useState(0);

  const [dirtyDrafts, setDirtyDrafts] = useState<Record<string, any>>({});
  const isDirty = Object.keys(dirtyDrafts).length > 0;

  const isWaitingDocuments = application?.status === 'WAITING_DOCUMENTS';

  useEffect(() => {
    loadApplication(true);
  }, [id]);

  useEffect(() => {
    if (isWaitingDocuments) setStep(DOCUMENTS_STEP_INDEX);
  }, [isWaitingDocuments]);

  const handleDraftChange = (section: string, payload: any) => {
    setDirtyDrafts((prev) => ({ ...prev, [section]: payload }));
  };

  const handleGlobalSave = async () => {
    if (!isDirty || !application) return;

    if (dirtyDrafts.achievements?.INVALID) {
      toast.error(t('wizard.achievementsInvalid'));
      return;
    }

    setSaving(true);
    try {
      const promises = [];
      if (dirtyDrafts.personal) promises.push(applicationsApi.updatePersonalData(application.id, dirtyDrafts.personal));
      if (dirtyDrafts.education) promises.push(applicationsApi.updateEducation(application.id, dirtyDrafts.education));
      if (dirtyDrafts.achievements) promises.push(applicationsApi.updateAchievements(application.id, { achievements: dirtyDrafts.achievements }));
      if (dirtyDrafts.narrative) promises.push(applicationsApi.updateNarrative(application.id, dirtyDrafts.narrative));
      if (dirtyDrafts.preferences) promises.push(applicationsApi.updatePreferences(application.id, { preferences: dirtyDrafts.preferences }));

      await Promise.all(promises);

      setDirtyDrafts({});
      toast.success(t('wizard.savedAll'));
      await loadApplication();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t('wizard.saveError'));
    } finally {
      setSaving(false);
    }
  };

  const loadApplication = async (isFirstLoad = false) => {
    if (!id) return;
    try {
      const { data } = await applicationsApi.getApplicationById(id);
      setApplication(data);

      if (isFirstLoad) {
        setStep(resolveInitialStep(data));
      }
    } catch {
      toast.error(t('wizard.loadError'));
      navigate('/dashboard');
    } finally {
      setLoading(false);
    }
  };

  if (loading || !application) return <PageLoader />;

  if (application.status !== 'DRAFT' && application.status !== 'WAITING_DOCUMENTS') {
    navigate(`/application/${id}`);
    return null;
  }

  return (
    <div>
      <div className="mb-8">
        <h1 className="mb-6 font-display text-3xl text-surface-900">{t('wizard.title')}</h1>

        {isWaitingDocuments && (
          <div className="mb-6 flex items-start gap-3 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-800">
            <Lock className="mt-0.5 h-4 w-4 shrink-0" />
            <p>{t('wizard.lockedNotice')}</p>
          </div>
        )}

        <div className="flex items-center gap-2 overflow-x-auto pb-2">
          {STEP_DEFS.map((s, idx) => {
            const Icon = s.icon;
            const isActive = idx === step;
            const isLocked = isWaitingDocuments && idx !== DOCUMENTS_STEP_INDEX;
            return (
              <div key={s.id} className="flex items-center">
                <button
                  onClick={() => !isLocked && setStep(idx)}
                  disabled={isLocked}
                  className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-brand-600 text-white shadow-lg shadow-brand-600/25'
                      : isLocked
                      ? 'cursor-not-allowed bg-surface-50 text-surface-300'
                      : 'bg-surface-100 text-surface-600 hover:bg-surface-200 hover:text-surface-900'
                  }`}
                >
                  {isLocked ? <Lock className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                  <span className="hidden sm:inline">{t(`wizard.steps.${s.key}`)}</span>
                </button>
                {idx < STEP_DEFS.length - 1 && (
                  <ChevronRight className="mx-1 h-4 w-4 text-surface-300" />
                )}
              </div>
            );
          })}
        </div>
      </div>

      <div className="rounded-2xl border border-surface-200 bg-white p-6 shadow-sm md:p-8">
        <div className={step === 0 ? 'block' : 'hidden'}><PersonalStep application={application} onDraftChange={handleDraftChange} /></div>
        <div className={step === 1 ? 'block' : 'hidden'}><EducationStep application={application} onDraftChange={handleDraftChange} /></div>
        <div className={step === 2 ? 'block' : 'hidden'}><AchievementsStep application={application} onDraftChange={handleDraftChange} /></div>
        <div className={step === 3 ? 'block' : 'hidden'}><NarrativeStep application={application} onDraftChange={handleDraftChange} /></div>
        <div className={step === 4 ? 'block' : 'hidden'}><PreferencesStep application={application} onDraftChange={handleDraftChange} /></div>
        <div className={step === 5 ? 'block' : 'hidden'}><DocumentsStep application={application} /></div>
        <div className={step === 6 ? 'block' : 'hidden'}><ReviewStep application={application} /></div>
      </div>

      {!isWaitingDocuments && (
      <div className="mt-6 flex items-center justify-between bg-white p-4 rounded-2xl border border-surface-200 shadow-sm">
        <button
          onClick={() => setStep(Math.max(0, step - 1))}
          disabled={step === 0}
          className="btn-secondary disabled:opacity-30"
        >
          <ChevronLeft className="h-4 w-4" />
          {t('wizard.back')}
        </button>

        <div className="flex items-center gap-3">
          {step < LAST_STEP_INDEX && (
            <button
              onClick={handleGlobalSave}
              disabled={!isDirty || saving}
              className={`btn-secondary ${isDirty ? '!border-brand-500 !text-brand-600 !bg-brand-50' : 'opacity-50'}`}
            >
              {saving ? <Spinner /> : t('wizard.saveChanges')}
            </button>
          )}

          {step < LAST_STEP_INDEX ? (
            <button onClick={() => setStep(Math.min(LAST_STEP_INDEX, step + 1))} className="btn-primary">
              {t('wizard.next')} <ChevronRight className="h-4 w-4" />
            </button>
          ) : (
            <SubmitButton application={application} />
          )}
        </div>
      </div>
      )}
    </div>
  );
}

function PersonalStep({ application, onDraftChange }: any) {
  const { t } = useTranslation();
  const pd = application.personalData;
  const user = useAuthStore((s) => s.user);
  const [regions, setRegions] = useState<string[]>([]);

  const nationalities = ['Казахстан', 'Россия', 'Узбекистан', 'Киргизия', 'Таджикистан', 'Туркменистан', 'Другое'];
  const cities = ['Алматы', 'Астана', 'Шымкент', 'Караганда', 'Актобе', 'Тараз', 'Павлодар', 'Усть-Каменогорск', 'Семей', 'Костанай', 'Кызылорда', 'Уральск', 'Петропавловск', 'Атырау', 'Актау', 'Талдыкорган', 'Экибастуз', 'Рудный', 'Жезказган', 'Сатпаев', 'Балхаш', 'Кентау', 'Капшагай', 'Риддер', 'Текели', 'Шахтинск', 'Степногорск', 'Аркалык', 'Лисаковск', 'Шу', 'Жаркент', 'Ушарал', 'Аягоз', 'Зайсан', 'Аксу', 'Темиртау', 'Каражал', 'Приозёрск', 'Другое'];

  useEffect(() => {
    catalogApi.getRegions().then((r) => setRegions(r.data)).catch(() => {});
  }, []);

  const [form, setForm] = useState<PersonalData>({
    firstName: user?.firstName || pd?.firstName || '',
    lastName: user?.lastName || pd?.lastName || '',
    patronymic: pd?.patronymic || '',
    birthDate: pd?.birthDate || '',
    gender: pd?.gender || '',
    phone: pd?.phone || '',
    city: pd?.city || '',
    address: pd?.address || '',
    nationality: pd?.nationality || '',
    iin: user?.iin || application.iin || '',
    socialStatus: pd?.socialStatus || 'NONE',
    regionOfResidence: pd?.regionOfResidence || '',
  });

  useEffect(() => {
    setForm({
      firstName: user?.firstName || pd?.firstName || '',
      lastName: user?.lastName || pd?.lastName || '',
      patronymic: pd?.patronymic || '',
      birthDate: pd?.birthDate || '',
      gender: pd?.gender || '',
      phone: pd?.phone || '',
      city: pd?.city || '',
      address: pd?.address || '',
      nationality: pd?.nationality || '',
      iin: user?.iin || application.iin || '',
      socialStatus: pd?.socialStatus || 'NONE',
      regionOfResidence: pd?.regionOfResidence || '',
    });
  }, [pd, user, application.iin]);

  const update = (field: keyof PersonalData, value: string) => {
    setForm((prev) => {
      const next = { ...prev, [field]: value };
      onDraftChange('personal', next);
      return next;
    });
  };

  const handlePhoneChange = (value: string) => {
    if (!value || value === '+') {
      update('phone', '');
      return;
    }
    let digits = value.replace(/\D/g, '');

    if (digits.startsWith('7') || digits.startsWith('8')) {
      digits = digits.slice(1);
    }

    update('phone', '+7' + digits.slice(0, 10));
  };

  return (
    <div>
      <h2 className="mb-6 font-display text-2xl text-surface-800">{t('wizard.personal.title')}</h2>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-sm font-medium text-surface-700">{t('wizard.personal.firstName')} *</label>
          <input value={form.firstName} disabled className="input-field bg-surface-100" />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-surface-700">{t('wizard.personal.lastName')} *</label>
          <input value={form.lastName} disabled className="input-field bg-surface-100" />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-surface-700">{t('wizard.personal.patronymic')}</label>
          <input value={form.patronymic || ''} onChange={(e) => update('patronymic', e.target.value)} className="input-field" />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-surface-700">{t('wizard.personal.iin')}</label>
          <input value={form.iin || ''} disabled className="input-field font-mono bg-surface-100" />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-surface-700">{t('wizard.personal.birthDate')} *</label>
          <input type="date" value={form.birthDate} onChange={(e) => update('birthDate', e.target.value)} className="input-field" required />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-surface-700">{t('wizard.personal.gender')} *</label>
          <select value={form.gender} onChange={(e) => update('gender', e.target.value)} className="input-field">
            <option value="">{t('wizard.personal.selectPlaceholder')}</option>
            <option value="MALE">{t('wizard.personal.genderMale')}</option>
            <option value="FEMALE">{t('wizard.personal.genderFemale')}</option>
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-surface-700">{t('wizard.personal.phone')} *</label>
          <input value={form.phone} onChange={(e) => handlePhoneChange(e.target.value)} className="input-field" placeholder="+77001234567" />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-surface-700">{t('wizard.personal.nationality')} *</label>
          <select value={form.nationality} onChange={(e) => update('nationality', e.target.value)} className="input-field">
            <option value="">{t('wizard.personal.selectPlaceholder')}</option>
            {nationalities.map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-surface-700">{t('wizard.personal.city')} *</label>
          <select value={form.city} onChange={(e) => update('city', e.target.value)} className="input-field">
            <option value="">{t('wizard.personal.selectPlaceholder')}</option>
            {cities.map((c) => <option key={c} value={c}>{translateDict('catalogDict.city', c)}</option>)}
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-surface-700">{t('wizard.personal.address')} *</label>
          <input value={form.address} onChange={(e) => update('address', e.target.value)} className="input-field" />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-surface-700">{t('wizard.personal.region')} *</label>
          <select value={form.regionOfResidence} onChange={(e) => update('regionOfResidence', e.target.value)} className="input-field" required>
            <option value="">{t('wizard.personal.selectRegion')}</option>
            {regions.map((r) => <option key={r} value={r}>{translateDict('catalogDict.region', r)}</option>)}
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-surface-700">
            {t('wizard.personal.socialStatus')}
            <span className="ml-1 text-xs text-surface-400 font-normal">{t('wizard.personal.socialHint')}</span>
          </label>
          <select value={form.socialStatus} onChange={(e) => update('socialStatus', e.target.value)} className="input-field">
            <option value="NONE">{t('socialStatus.NONE')}</option>
            <option value="ORPHAN">{t('socialStatus.ORPHAN')}</option>
            <option value="LARGE_FAMILY">{t('socialStatus.LARGE_FAMILY')}</option>
            <option value="DISABILITY">{t('socialStatus.DISABILITY')}</option>
            <option value="LOW_INCOME">{t('socialStatus.LOW_INCOME')}</option>
            <option value="RURAL">{t('socialStatus.RURAL')}</option>
          </select>
        </div>
      </div>
    </div>
  );
}

function EducationStep({ application, onDraftChange }: any) {
  const { t } = useTranslation();
  const ed = application.education;

  const ENT_PROFILES = [
    'Математика - Физика',
    'Математика - Информатика',
    'Математика - География',
    'Биология - Химия',
    'Биология - География',
    'Иностранный язык - Всемирная история',
    'География - Иностранный язык',
    'Всемирная история - Основы права',
    'Казахский язык - Казахская литература',
    'Русский язык - Русская литература',
    'Творческий экзамен',
  ];

  const [form, setForm] = useState({
    schoolName: ed?.schoolName || '',
    graduationYear: ed?.graduationYear || new Date().getFullYear(),
    gpa: ed?.gpa !== undefined ? String(ed.gpa) : '',
    entScore: ed?.entScore !== undefined ? String(ed.entScore) : '',
    entCertificateNum: ed?.entCertificateNum || '',
    entProfile: ed?.entProfile || '',
  });

  const update = (field: string, value: string | number) => {
    setForm((prev) => {
      const next = { ...prev, [field]: value };
      onDraftChange('education', {
        ...next,
        gpa: Number(next.gpa) || 0,
        entScore: Number(next.entScore) || 0,
      });
      return next;
    });
  };

  return (
    <div>
      <h2 className="mb-6 font-display text-2xl text-surface-800">{t('wizard.education.title')}</h2>
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="mb-1.5 block text-sm font-medium text-surface-700">{t('wizard.education.school')} *</label>
          <input value={form.schoolName} onChange={(e) => update('schoolName', e.target.value)} className="input-field" />
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-surface-700">{t('wizard.education.year')} *</label>
          <input type="number" value={form.graduationYear} onChange={(e) => update('graduationYear', +e.target.value)} className="input-field" min={2000} max={2030} />
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-surface-700">{t('wizard.education.gpa')} *</label>
          <input
            type="number"
            value={form.gpa}
            onChange={(e) => {
              const val = e.target.value;
              if (val === '') { update('gpa', ''); return; }
              const num = parseFloat(val);
              update('gpa', num > 5 ? '5' : val);
            }}
            className="input-field"
            step={0.1}
          />
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-surface-700">{t('wizard.education.entScore')} *</label>
          <input
            type="number"
            value={form.entScore}
            onChange={(e) => {
              const val = e.target.value;
              if (val === '') { update('entScore', ''); return; }
              const num = parseInt(val, 10);
              update('entScore', num > 140 ? '140' : num.toString());
            }}
            className="input-field"
          />
          <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-surface-100">
            <div
              className="h-full rounded-full bg-gradient-to-r from-brand-400 to-brand-600 transition-all duration-300"
              style={{ width: `${(Number(form.entScore) / 140) * 100}%` }}
            />
          </div>
        </div>

        <div>
          <label className="mb-1.5 block text-sm font-medium text-surface-700">{t('wizard.education.entCertificate')} *</label>
          <input value={form.entCertificateNum} onChange={(e) => update('entCertificateNum', e.target.value)} className="input-field font-mono" />
        </div>

        <div className="sm:col-span-2">
          <label className="mb-1.5 block text-sm font-medium text-surface-700">{t('wizard.education.entProfile')} *</label>
          <select value={form.entProfile} onChange={(e) => update('entProfile', e.target.value)} className="input-field">
            <option value="">{t('wizard.education.selectProfile')}</option>
            {ENT_PROFILES.map(p => <option key={p} value={p}>{translateDict('catalogDict.entProfile', p)}</option>)}
          </select>
        </div>
      </div>
    </div>
  );
}

function AchievementsStep({ application, onDraftChange }: any) {
  const { t } = useTranslation();
  const [documents, setDocuments] = useState<ApplicationDocument[]>([]);
  const [loadingDocuments, setLoadingDocuments] = useState(true);
  const [uploadingAchievementId, setUploadingAchievementId] = useState<string | null>(null);

  const [achievements, setAchievements] = useState<AchievementDraft[]>(
    application.achievements?.length
      ? application.achievements.map(mapAchievementToDraft)
      : []
  );

  useEffect(() => {
    setAchievements(
      application.achievements?.length
        ? application.achievements.map(mapAchievementToDraft)
        : []
    );
  }, [application.achievements]);

  useEffect(() => {
    loadDocuments();
  }, [application.id]);

  const loadDocuments = async () => {
    try {
      const { data } = await documentsApi.getDocuments(application.id);
      setDocuments(data);
    } catch {
      toast.error(t('wizard.achievements.loadEvidenceError'));
    } finally {
      setLoadingDocuments(false);
    }
  };

  const notifyParent = (nextDrafts: AchievementDraft[]) => {
    const payload: any[] = [];
    let isValid = true;

    for (const item of nextDrafts) {
      const hasAnyValue = Object.values(item).some((value) => String(value).trim() !== '');
      if (!hasAnyValue) continue;

      if (!item.category || !item.title.trim() || !item.year.trim()) {
        isValid = false;
      }

      payload.push({
        id: item.id,
        category: item.category,
        title: item.title.trim(),
        organizer: item.organizer.trim() || undefined,
        subjectArea: item.subjectArea.trim() || undefined,
        achievementLevel: item.achievementLevel || undefined,
        result: item.result || undefined,
        year: Number(item.year),
        description: item.description.trim() || undefined,
      });
    }

    onDraftChange('achievements', isValid ? payload : { INVALID: true });
  };

  const updateAchievement = (index: number, field: keyof AchievementDraft, value: string) => {
    setAchievements((prev) => {
      const next = [...prev];
      next[index] = { ...next[index], [field]: value };
      notifyParent(next);
      return next;
    });
  };

  const addAchievement = () => {
    if (achievements.length >= 20) {
      toast.error(t('wizard.achievements.max'));
      return;
    }
    setAchievements((prev) => {
      const next = [...prev, createEmptyAchievementDraft()];
      notifyParent(next);
      return next;
    });
  };

  const removeAchievement = (index: number) => {
    const achievement = achievements[index];
    if (achievement.id && documents.some((doc) => doc.achievementId === achievement.id)) {
      toast.error(t('wizard.achievements.deleteFirst'));
      return;
    }

    setAchievements((prev) => {
      const next = prev.filter((_, idx) => idx !== index);
      notifyParent(next);
      return next;
    });
  };

  const getAchievementDocuments = (achievementId?: string) => {
    if (!achievementId) return [];
    return documents.filter((doc) => doc.achievementId === achievementId);
  };

  const handleDirectEvidenceUpload = async (e: React.ChangeEvent<HTMLInputElement>, achievement: AchievementDraft) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      toast.error(t('wizard.achievements.pdfOnly'));
      e.target.value = '';
      return;
    }

    if (!achievement.id) {
      toast.error(t('wizard.achievements.saveFirstUpload'));
      return;
    }

    setUploadingAchievementId(achievement.id);
    try {
      await documentsApi.uploadDocument(application.id, 'ACHIEVEMENT_EVIDENCE', file, achievement.id);
      await loadDocuments();
      toast.success(t('wizard.achievements.uploaded'));
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t('wizard.achievements.uploadError'));
    } finally {
      setUploadingAchievementId(null);
      e.target.value = '';
    }
  };

  const handleEvidenceDelete = async (documentId: string) => {
    try {
      await documentsApi.deleteDocument(application.id, documentId);
      await loadDocuments();
      toast.success(t('wizard.achievements.deleteEvidence'));
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t('wizard.achievements.deleteEvidenceError'));
    }
  };

  const handleEvidenceDownload = async (doc: ApplicationDocument) => {
    try {
      if (/^https?:\/\//i.test(doc.url)) return window.open(doc.url, '_blank', 'noopener,noreferrer');
      const { data } = await documentsApi.downloadDocument(application.id, doc.id);
      downloadBlob(data, doc.fileName);
    } catch {
      toast.error(t('wizard.achievements.downloadError'));
    }
  };

  const categoryOptions: AchievementCategory[] = ['OLYMPIAD', 'COMPETITION', 'SPORTS', 'SCIENCE', 'PROJECT', 'VOLUNTEERING', 'LEADERSHIP', 'CREATIVE', 'OTHER'];
  const levelOptions: AchievementLevel[] = ['SCHOOL', 'DISTRICT', 'CITY', 'REGIONAL', 'NATIONAL', 'INTERNATIONAL'];
  const resultOptions: AchievementResult[] = ['WINNER', 'PRIZE_WINNER', 'FIRST_PLACE', 'SECOND_PLACE', 'THIRD_PLACE', 'FINALIST', 'PARTICIPANT', 'OTHER'];

  return (
    <div>
      <h2 className="mb-2 font-display text-2xl text-surface-800">{t('wizard.achievements.title')}</h2>
      <p className="mb-6 text-sm text-surface-500">{t('wizard.achievements.subtitle')}</p>

      {achievements.length === 0 && (
        <div className="mb-6 rounded-xl border border-dashed border-surface-300 bg-surface-50/50 p-8 text-center">
          <p className="text-surface-500">{t('wizard.achievements.empty')}</p>
        </div>
      )}

      <div className="space-y-4">
        {achievements.map((achievement, index) => (
          <div key={index} className="rounded-xl border border-surface-200 bg-surface-50/50 p-5">
            <div className="mb-4 flex items-center justify-between">
              <span className="text-sm font-semibold text-brand-600">{t('wizard.achievements.item', { n: index + 1 })}</span>
              <button onClick={() => removeAchievement(index)} className="text-red-400 hover:text-red-600" type="button">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-surface-600">{t('wizard.achievements.category')}</label>
                <select value={achievement.category} onChange={(e) => updateAchievement(index, 'category', e.target.value)} className="input-field text-sm">
                  <option value="">{t('wizard.achievements.selectCategory')}</option>
                  {categoryOptions.map((value) => <option key={value} value={value}>{t(`achievementCategory.${value}`)}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-surface-600">{t('wizard.achievements.year')}</label>
                <input
                  type="text"
                  value={achievement.year}
                  onChange={(e) => {
                    const val = e.target.value.replace(/\D/g, '').slice(0, 4);
                    updateAchievement(index, 'year', val);
                  }}
                  className="input-field text-sm"
                  placeholder="2023"
                />
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-medium text-surface-600">{t('wizard.achievements.name')}</label>
                <input value={achievement.title} onChange={(e) => updateAchievement(index, 'title', e.target.value)} className="input-field text-sm" placeholder={t('wizard.achievements.namePlaceholder')} />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-surface-600">{t('wizard.achievements.organizer')}</label>
                <input value={achievement.organizer} onChange={(e) => updateAchievement(index, 'organizer', e.target.value)} className="input-field text-sm" />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-surface-600">{t('wizard.achievements.subject')}</label>
                <input value={achievement.subjectArea} onChange={(e) => updateAchievement(index, 'subjectArea', e.target.value)} className="input-field text-sm" />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-surface-600">{t('wizard.achievements.level')}</label>
                <select value={achievement.achievementLevel} onChange={(e) => updateAchievement(index, 'achievementLevel', e.target.value)} className="input-field text-sm">
                  <option value="">{t('wizard.achievements.levelEmpty')}</option>
                  {levelOptions.map((value) => <option key={value} value={value}>{t(`achievementLevel.${value}`)}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-surface-600">{t('wizard.achievements.result')}</label>
                <select value={achievement.result} onChange={(e) => updateAchievement(index, 'result', e.target.value)} className="input-field text-sm">
                  <option value="">{t('wizard.achievements.resultEmpty')}</option>
                  {resultOptions.map((value) => <option key={value} value={value}>{t(`achievementResult.${value}`)}</option>)}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-medium text-surface-600">{t('wizard.achievements.description')}</label>
                <textarea value={achievement.description} onChange={(e) => updateAchievement(index, 'description', e.target.value)} className="input-field min-h-[90px] resize-y text-sm" />
              </div>
            </div>

            <div className="mt-5 rounded-xl border border-surface-200 bg-white p-4">
              <div className="mb-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-surface-800">{t('wizard.achievements.evidence')}</p>
                </div>
              </div>

              {achievement.id ? (
                <>
                  {loadingDocuments ? (
                    <Spinner className="h-5 w-5 text-brand-600" />
                  ) : getAchievementDocuments(achievement.id).length > 0 ? (
                    <div className="space-y-2">
                      {getAchievementDocuments(achievement.id).map((doc) => (
                        <div key={doc.id} className="flex items-center justify-between rounded-lg border border-surface-200 bg-surface-50 px-4 py-3">
                          <div><p className="text-sm font-medium text-surface-800">{doc.fileName}</p></div>
                          <div className="flex items-center gap-2">
                            <button type="button" onClick={() => handleEvidenceDownload(doc)} className="rounded-lg p-2 text-brand-500 hover:bg-brand-50 hover:text-brand-700"><Download className="h-4 w-4" /></button>
                            <button type="button" onClick={() => handleEvidenceDelete(doc.id)} className="rounded-lg p-2 text-red-400 hover:bg-red-50 hover:text-red-600"><Trash2 className="h-4 w-4" /></button>
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <p className="text-sm text-surface-400">{t('wizard.achievements.noDocs')}</p>
                  )}

                  <div className="mt-4">
                    <label className="btn-secondary cursor-pointer relative overflow-hidden inline-flex items-center gap-2">
                      {uploadingAchievementId === achievement.id ? <Spinner className="h-4 w-4" /> : <Upload className="h-4 w-4" />}
                      <span>{uploadingAchievementId === achievement.id ? t('wizard.achievements.uploading') : t('wizard.achievements.uploadFile')}</span>
                      <input
                        type="file"
                        accept=".pdf"
                        className="absolute inset-0 opacity-0 cursor-pointer hidden"
                        onChange={(e) => handleDirectEvidenceUpload(e, achievement)}
                        disabled={uploadingAchievementId === achievement.id}
                      />
                    </label>
                  </div>
                </>
              ) : (
                <p className="text-sm text-surface-400">{t('wizard.achievements.saveFirst')}</p>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <button onClick={addAchievement} type="button" className="btn-ghost text-brand-600">
          <Plus className="h-4 w-4" /> {t('wizard.achievements.add')}
        </button>
      </div>
    </div>
  );
}

function NarrativeStep({ application, onDraftChange }: any) {
  const { t } = useTranslation();
  const [essay, setEssay] = useState(application.essay || '');
  const [motivationLetter, setMotivationLetter] = useState(application.motivationLetter || '');

  useEffect(() => {
    setEssay(application.essay || '');
    setMotivationLetter(application.motivationLetter || '');
  }, [application.essay, application.motivationLetter]);

  return (
    <div>
      <h2 className="mb-2 font-display text-2xl text-surface-800">{t('wizard.narrative.title')}</h2>
      <p className="mb-6 text-sm text-surface-500">{t('wizard.narrative.subtitle')}</p>

      <div className="space-y-5">
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label className="block text-sm font-medium text-surface-700">{t('wizard.narrative.essay')}</label>
            <span className="text-xs text-surface-400">{essay.length}/10000</span>
          </div>
          <textarea
            value={essay}
            onChange={(e) => {
              setEssay(e.target.value);
              onDraftChange('narrative', { essay: e.target.value, motivationLetter });
            }}
            className="input-field min-h-[180px] resize-y mt-2"
          />
        </div>

        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label className="block text-sm font-medium text-surface-700">{t('wizard.narrative.motivation')}</label>
            <span className="text-xs text-surface-400">{motivationLetter.length}/10000</span>
          </div>
          <textarea
            value={motivationLetter}
            onChange={(e) => {
              setMotivationLetter(e.target.value);
              onDraftChange('narrative', { essay, motivationLetter: e.target.value });
            }}
            className="input-field min-h-[180px] resize-y mt-2"
          />
        </div>
      </div>
    </div>
  );
}

function PreferencesStep({ application, onDraftChange }: any) {
  const { t } = useTranslation();
  const [preferences, setPreferences] = useState<Preference[]>(
    application.preferences?.length
      ? application.preferences
      : [{ priority: 1, regionId: '', universityId: '', programId: '' }]
  );

  const [regions, setRegions] = useState<string[]>([]);
  const [universitiesByRegion, setUniversitiesByRegion] = useState<Record<string, University[]>>({});
  const [allPrograms, setAllPrograms] = useState<Program[]>([]);

  useEffect(() => {
    catalogApi.getRegions().then((r) => setRegions(r.data));
    catalogApi.getPrograms({ limit: 10000 }).then((r) => setAllPrograms(r.data.content));

    if (application.preferences?.length) {
      application.preferences.forEach((pref: Preference) => {
        if (pref.regionId) loadUniversitiesForRegion(pref.regionId);
      });
    }
  }, []);

  const loadUniversitiesForRegion = async (region: string) => {
    if (!region || universitiesByRegion[region]) return;

    try {
      const { data } = await catalogApi.getUniversities(region);
      setUniversitiesByRegion(prev => ({ ...prev, [region]: data }));
    } catch {
      toast.error(t('wizard.preferences.loadUniError', { region }));
    }
  };

  const notifyParent = (next: Preference[]) => onDraftChange('preferences', next);

  const addPreference = () => {
    if (preferences.length >= 4) return toast.error(t('wizard.preferences.max'));
    setPreferences((prev) => {
      const next = [...prev, { priority: prev.length + 1, regionId: '', universityId: '', programId: '' }];
      notifyParent(next);
      return next;
    });
  };

  const removePreference = (idx: number) => {
    setPreferences((prev) => {
      const next = prev.filter((_, i) => i !== idx).map((p, i) => ({ ...p, priority: i + 1 }));
      notifyParent(next);
      return next;
    });
  };

  const updatePref = (idx: number, field: keyof Preference, value: string) => {
    setPreferences((prev) => {
      const next = [...prev];
      const updatedPref = { ...next[idx], [field]: value };

      if (field === 'regionId') {
        updatedPref.universityId = '';
        updatedPref.programId = '';
        loadUniversitiesForRegion(value);
      } else if (field === 'universityId') {
        updatedPref.programId = '';
      }

      next[idx] = updatedPref;
      notifyParent(next);
      return next;
    });
  };

  return (
    <div>
      <h2 className="mb-2 font-display text-2xl text-surface-800">{t('wizard.preferences.title')}</h2>
      <p className="mb-6 text-sm text-surface-500">{t('wizard.preferences.subtitle')}</p>

      <div className="space-y-4">
        {preferences.map((pref, idx) => {
          const availableUniversities = pref.regionId ? (universitiesByRegion[pref.regionId] || []) : [];
          const availablePrograms = pref.universityId
            ? allPrograms.filter(p => p.universityId === pref.universityId)
            : [];

          return (
            <div key={idx} className="rounded-xl border border-surface-200 bg-surface-50/50 p-5">
              <div className="mb-4 flex items-center justify-between">
                <span className="text-sm font-semibold text-brand-600">
                  {t('wizard.preferences.priority', { n: pref.priority })}
                </span>
                {preferences.length > 1 && (
                  <button onClick={() => removePreference(idx)} className="text-red-400 hover:text-red-600">
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
              <div className="grid gap-4 sm:grid-cols-3">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-surface-600">{t('wizard.preferences.region')}</label>
                  <select
                    value={pref.regionId}
                    onChange={(e) => updatePref(idx, 'regionId', e.target.value)}
                    className="input-field text-sm"
                  >
                    <option value="">{t('wizard.preferences.selectRegion')}</option>
                    {regions.map((r) => <option key={r} value={r}>{translateDict('catalogDict.region', r)}</option>)}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-surface-600">{t('wizard.preferences.university')}</label>
                  <select
                    value={pref.universityId}
                    onChange={(e) => updatePref(idx, 'universityId', e.target.value)}
                    disabled={!pref.regionId}
                    className="input-field text-sm disabled:bg-surface-100 disabled:opacity-50"
                  >
                    <option value="">{pref.regionId ? t('wizard.preferences.selectUniversity') : t('wizard.preferences.regionFirst')}</option>
                    {availableUniversities.map((u) => <option key={u.id} value={u.id}>{universityListName(u)}</option>)}
                  </select>
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-surface-600">{t('wizard.preferences.program')}</label>
                  <select
                    value={pref.programId}
                    onChange={(e) => updatePref(idx, 'programId', e.target.value)}
                    disabled={!pref.universityId}
                    className="input-field text-sm disabled:bg-surface-100 disabled:opacity-50"
                  >
                    <option value="">{pref.universityId ? t('wizard.preferences.selectProgram') : t('wizard.preferences.universityFirst')}</option>
                    {availablePrograms.map((p) => (
                      <option key={p.id} value={p.id}>{programDisplayName(p)} ({p.programCode})</option>
                    ))}
                  </select>
                </div>
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-4 flex items-center justify-between">
        <button onClick={addPreference} disabled={preferences.length >= 4} className="btn-ghost text-brand-600 disabled:opacity-30">
          <Plus className="h-4 w-4" /> {t('wizard.preferences.add')}
        </button>
      </div>
    </div>
  );
}

function DocumentsStep({ application }: { application: Application }) {
  const { t } = useTranslation();
  const applicationId = application.id;
  const [documents, setDocuments] = useState<ApplicationDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [uploadingType, setUploadingType] = useState<string | null>(null);

  const MANDATORY_DOCS = [
    { type: 'ID_CARD', title: t('wizard.documents.idCard') },
    { type: 'CERTIFICATE', title: t('wizard.documents.certificate') },
    { type: 'ENT_RESULT', title: t('wizard.documents.entResult') },
    { type: 'TRANSCRIPT', title: t('wizard.documents.transcript') },
  ];

  useEffect(() => {
    loadDocs();
  }, [applicationId]);

  const loadDocs = async () => {
    try {
      const { data } = await documentsApi.getDocuments(applicationId);
      setDocuments(data);
    } catch {
      toast.error(t('wizard.documents.loadError'));
    } finally {
      setLoading(false);
    }
  };

  const handleUploadDirectly = async (e: React.ChangeEvent<HTMLInputElement>, type: DocumentType) => {
    const file = e.target.files?.[0];
    if (!file) return;

    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      toast.error(t('wizard.documents.pdfOnly'));
      e.target.value = '';
      return;
    }

    setUploadingType(type);
    try {
      await documentsApi.uploadDocument(applicationId, type, file);
      toast.success(t('wizard.documents.uploaded'));
      await loadDocs();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t('wizard.documents.uploadError'));
    } finally {
      setUploadingType(null);
      e.target.value = '';
    }
  };

  const handleDelete = async (docId: string) => {
    try {
      await documentsApi.deleteDocument(applicationId, docId);
      toast.success(t('wizard.documents.deleted'));
      await loadDocs();
    } catch {
      toast.error(t('wizard.documents.deleteError'));
    }
  };

  const handleDownload = async (doc: ApplicationDocument) => {
    try {
      if (/^https?:\/\//i.test(doc.url)) return window.open(doc.url, '_blank', 'noopener,noreferrer');
      const { data } = await documentsApi.downloadDocument(applicationId, doc.id);
      downloadBlob(data, doc.fileName);
    } catch {
      toast.error(t('wizard.documents.downloadError'));
    }
  };

  const mandatoryTypes = MANDATORY_DOCS.map((d) => d.type);
  const additionalDocs = documents.filter((d) => !mandatoryTypes.includes(d.type) && d.type !== 'ACHIEVEMENT_EVIDENCE');

  if (loading) return <div className="py-12 text-center"><Spinner className="mx-auto h-8 w-8 text-brand-600" /></div>;

  return (
    <div>
      <h2 className="mb-2 font-display text-2xl text-surface-800">{t('wizard.documents.title')}</h2>
      <p className="mb-6 text-sm text-surface-500">{t('wizard.documents.subtitle')}</p>

      <div className="space-y-4">
        {MANDATORY_DOCS.map((mandatorySlot) => {
          const uploadedDoc = documents.find(d => d.type === mandatorySlot.type);

          return (
            <div key={mandatorySlot.type} className="rounded-xl border border-surface-200 bg-surface-50/50 p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
              <div>
                <p className="font-semibold text-surface-800">{mandatorySlot.title} <span className="text-red-500">*</span></p>
                {uploadedDoc ? (
                  <div className="mt-1 flex items-center gap-2">
                    <span className="text-sm text-surface-600">{uploadedDoc.fileName}</span>
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${DOCUMENT_VERIFICATION_COLORS[uploadedDoc.verificationStatus || 'PENDING']}`}>
                      {t(`documentVerification.${uploadedDoc.verificationStatus || 'PENDING'}`)}
                    </span>
                  </div>
                ) : (
                  <p className="mt-1 text-sm text-red-500">{t('wizard.documents.notUploaded')}</p>
                )}
              </div>

              <div className="flex items-center gap-2">
                {uploadedDoc ? (
                  <>
                    <button onClick={() => handleDownload(uploadedDoc)} className="btn-secondary px-3 py-2 text-brand-600">
                      <Download className="h-4 w-4" /> {t('wizard.documents.download')}
                    </button>
                    <button onClick={() => handleDelete(uploadedDoc.id)} className="btn-secondary px-3 py-2 text-red-500 hover:bg-red-50">
                      <Trash2 className="h-4 w-4" /> {t('wizard.documents.delete')}
                    </button>
                  </>
                ) : (
                  <label className="btn-primary cursor-pointer relative overflow-hidden">
                    {uploadingType === mandatorySlot.type ? <Spinner className="h-4 w-4" /> : <Upload className="h-4 w-4" />}
                    <span>{uploadingType === mandatorySlot.type ? t('wizard.documents.uploading') : t('wizard.documents.upload')}</span>
                    <input
                      type="file"
                      accept=".pdf"
                      className="absolute inset-0 opacity-0 cursor-pointer hidden"
                      onChange={(e) => handleUploadDirectly(e, mandatorySlot.type as DocumentType)}
                    />
                  </label>
                )}
              </div>
            </div>
          );
        })}
      </div>

      <div className="mt-8">
        <h3 className="mb-1 font-display text-lg text-surface-800">{t('wizard.documents.additionalTitle')}</h3>
        <p className="mb-4 text-sm text-surface-500">{t('wizard.documents.additionalSubtitle')}</p>

        {additionalDocs.length > 0 ? (
          <div className="space-y-2">
            {additionalDocs.map((doc) => (
              <div key={doc.id} className="flex items-center justify-between rounded-xl border border-surface-200 bg-surface-50/50 px-5 py-3">
                <div className="flex items-center gap-2">
                  <span className="text-sm font-medium text-surface-800">{doc.fileName}</span>
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${DOCUMENT_VERIFICATION_COLORS[doc.verificationStatus || 'PENDING']}`}>
                    {t(`documentVerification.${doc.verificationStatus || 'PENDING'}`)}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button onClick={() => handleDownload(doc)} className="rounded-lg p-2 text-brand-500 hover:bg-brand-50 hover:text-brand-700">
                    <Download className="h-4 w-4" />
                  </button>
                  <button onClick={() => handleDelete(doc.id)} className="rounded-lg p-2 text-red-400 hover:bg-red-50 hover:text-red-600">
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="text-sm text-surface-400">{t('wizard.documents.noAdditional')}</p>
        )}

        <label className="btn-secondary mt-4 cursor-pointer relative overflow-hidden inline-flex items-center gap-2">
          {uploadingType === 'OTHER' ? <Spinner className="h-4 w-4" /> : <Plus className="h-4 w-4" />}
          <span>{uploadingType === 'OTHER' ? t('wizard.documents.uploading') : t('wizard.documents.addDocument')}</span>
          <input
            type="file"
            accept=".pdf"
            className="absolute inset-0 opacity-0 cursor-pointer hidden"
            onChange={(e) => handleUploadDirectly(e, 'OTHER')}
            disabled={uploadingType === 'OTHER'}
          />
        </label>
      </div>
    </div>
  );
}

function ReviewStep({ application }: { application: Application }) {
  const { t } = useTranslation();
  const pd = application.personalData;
  const ed = application.education;

  return (
    <div>
      <h2 className="mb-6 font-display text-2xl text-surface-800">{t('wizard.review.title')}</h2>

      <div className="mb-6">
        <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-surface-500">{t('wizard.review.personalData')}</h3>
        <div className="rounded-xl bg-surface-50 p-5">
          {pd ? (
            <div className="grid gap-2 text-sm sm:grid-cols-2">
              <p><span className="text-surface-500">{t('wizard.review.name')}</span> {pd.firstName} {pd.lastName}</p>
              <p><span className="text-surface-500">{t('wizard.review.iin')}</span> <span className="font-mono">{application.iin}</span></p>
              <p><span className="text-surface-500">{t('wizard.review.phone')}</span> {pd.phone}</p>
              <p><span className="text-surface-500">{t('wizard.review.city')}</span> {translateDict('catalogDict.city', pd.city)}</p>
              <p><span className="text-surface-500">{t('wizard.review.region')}</span> {pd.regionOfResidence ? translateDict('catalogDict.region', pd.regionOfResidence) : t('wizard.review.regionEmpty')}</p>
              <p>
                <span className="text-surface-500">{t('wizard.review.socialStatus')} </span>
                <span className="font-medium text-surface-700">
                  {pd.socialStatus ? t(`socialStatus.${pd.socialStatus}`) : t('wizard.review.socialEmpty')}
                </span>
              </p>
            </div>
          ) : (
            <p className="text-sm text-red-500">{t('wizard.review.personalEmpty')}</p>
          )}
        </div>
      </div>

      <div className="mb-6">
        <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-surface-500">{t('wizard.review.education')}</h3>
        <div className="rounded-xl bg-surface-50 p-5">
          {ed ? (
            <div className="grid gap-2 text-sm sm:grid-cols-2">
              <p><span className="text-surface-500">{t('wizard.review.school')}</span> {ed.schoolName}</p>
              <p><span className="text-surface-500">{t('wizard.review.year')}</span> {ed.graduationYear}</p>
              <p><span className="text-surface-500">{t('wizard.review.gpa')}</span> {ed.gpa}</p>
              <p><span className="text-surface-500">{t('wizard.review.ent')}</span> {ed.entScore}/140</p>
            </div>
          ) : (
            <p className="text-sm text-red-500">{t('wizard.review.educationEmpty')}</p>
          )}
        </div>
      </div>

      <div className="mb-6">
        <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-surface-500">{t('wizard.review.achievements')}</h3>
        <div className="rounded-xl bg-surface-50 p-5">
          {application.achievements && application.achievements.length > 0 ? (
            <div className="space-y-3 text-sm">
              {application.achievements.filter(a => a).map((achievement, index) => (
                <div key={achievement.id || `${achievement.title}-${index}`} className="rounded-xl bg-white p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-brand-600">
                      {t(`achievementCategory.${achievement.category}`)}
                    </span>
                    <span className="text-surface-800 break-words">{achievement.title}</span>
                    <span className="text-surface-400">•</span>
                    <span className="text-surface-500">{achievement.year}</span>
                  </div>
                  {(achievement.achievementLevel || achievement.result || achievement.subjectArea) && (
                    <p className="mt-2 text-surface-500 break-words">
                      {achievement.achievementLevel
                        ? t(`achievementLevel.${achievement.achievementLevel}`)
                        : t('wizard.review.levelEmpty')}
                      {achievement.result
                        ? ` • ${t(`achievementResult.${achievement.result}`)}`
                        : ''}
                      {achievement.subjectArea ? ` • ${achievement.subjectArea}` : ''}
                    </p>
                  )}
                  {achievement.description && (
                    <p className="mt-2 text-surface-600 break-words">{achievement.description}</p>
                  )}
                </div>
              ))}
            </div>
          ) : (
            <p className="text-sm text-surface-400">{t('wizard.review.achievementsEmpty')}</p>
          )}
        </div>
      </div>

      <div className="mb-6">
        <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-surface-500">{t('wizard.review.narrative')}</h3>
        <div className="space-y-4 rounded-xl bg-surface-50 p-5 text-sm">
          <div>
            <p className="mb-2 font-semibold text-surface-700">{t('wizard.review.essay')}</p>
            <p className="text-surface-600">
              {application.essay?.trim() ? (
                <span className="flex items-center gap-2 text-emerald-600 font-medium">
                  <Check className="h-4 w-4" />
                  {t('wizard.review.filled', { count: application.essay.trim().length })}
                </span>
              ) : (
                <span className="text-red-500">{t('wizard.review.notFilled')}</span>
              )}
            </p>
          </div>
          <div>
            <p className="mb-2 font-semibold text-surface-700">{t('wizard.review.motivation')}</p>
            <p className="text-surface-600">
              {application.motivationLetter?.trim() ? (
                <span className="flex items-center gap-2 text-emerald-600 font-medium">
                  <Check className="h-4 w-4" />
                  {t('wizard.review.filled', { count: application.motivationLetter.trim().length })}
                </span>
              ) : (
                <span className="text-red-500">{t('wizard.review.notFilled')}</span>
              )}
            </p>
          </div>
        </div>
      </div>

      <div>
        <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-surface-500">{t('wizard.review.preferences')}</h3>
        <div className="rounded-xl bg-surface-50 p-5">
          {application.preferences && application.preferences.length > 0 ? (
            <div className="space-y-2 text-sm">
              {application.preferences.filter(p => p).map((p) => (
                <p key={p.priority} className="break-words">
                  <span className="font-semibold text-brand-600">#{p.priority}</span>{' '}
                  {t('wizard.review.preferenceLine', {
                    programId: p.programId ? `${p.programId.slice(0, 8)}...` : '—',
                    universityId: p.universityId ? `${p.universityId.slice(0, 8)}...` : '—',
                  })}
                </p>
              ))}
            </div>
          ) : (
            <p className="text-sm text-red-500">{t('wizard.review.preferencesEmpty')}</p>
          )}
        </div>
      </div>
    </div>
  );
}

function SubmitButton({ application }: { application: Application }) {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  const REQUIRED_DOC_TYPES = ['ID_CARD', 'CERTIFICATE', 'ENT_RESULT', 'TRANSCRIPT'];

  const validateApplication = async () => {
    const errors: string[] = [];

    const pd = application.personalData;
    if (!pd || !pd.firstName || !pd.lastName || !pd.birthDate || !pd.phone || !pd.city || !pd.address || !pd.regionOfResidence) {
      errors.push(t('wizard.submit.personalIncomplete'));
    }

    const ed = application.education;
    if (!ed || !ed.schoolName || !ed.gpa || !ed.entScore || !ed.entCertificateNum || !ed.entProfile) {
      errors.push(t('wizard.submit.educationIncomplete'));
    }

    if (!application.preferences || application.preferences.length === 0) {
      errors.push(t('wizard.submit.preferenceRequired'));
    }

    try {
      const { data: docs } = await documentsApi.getDocuments(application.id);
      const uploadedTypes = docs.map(d => d.type);

      for (const requiredType of REQUIRED_DOC_TYPES) {
        if (!uploadedTypes.includes(requiredType as DocumentType)) {
          const docName = i18n.t(`documentType.${requiredType}`, { defaultValue: requiredType });
          errors.push(t('wizard.submit.missingDoc', { name: docName }));
        }
      }
    } catch {
      errors.push(t('wizard.submit.docsCheckError'));
    }

    return errors;
  };

  const handleSubmit = async () => {
    setLoading(true);

    const errors = await validateApplication();

    if (errors.length > 0) {
      errors.forEach(err => toast.error(err, { duration: 5000 }));
      setLoading(false);
      return;
    }

    if (!confirm(t('wizard.submit.confirm'))) {
      setLoading(false);
      return;
    }

    try {
      await applicationsApi.submitApplication(application.id);
      toast.success(t('wizard.submit.success'));
      navigate('/dashboard');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || t('wizard.submit.error'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <button onClick={handleSubmit} disabled={loading} className="btn-primary bg-emerald-600 hover:bg-emerald-700">
      {loading ? <Spinner /> : (
        <>
          <Send className="h-4 w-4" />
          {t('wizard.submit.submit')}
        </>
      )}
    </button>
  );
}
