import { useEffect, useRef, useState } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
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
} from 'lucide-react';
import {
  ACHIEVEMENT_CATEGORY_LABELS,
  ACHIEVEMENT_LEVEL_LABELS,
  ACHIEVEMENT_RESULT_LABELS,
  DOCUMENT_TYPE_LABELS,
  DOCUMENT_VERIFICATION_COLORS,
  DOCUMENT_VERIFICATION_LABELS,
  downloadBlob,
} from '@/utils/helpers';
import type { DocumentType } from '@/types';
import toast from 'react-hot-toast';
import { useAuthStore } from '@/store/authStore';

const STEPS =[
  { id: 'personal', label: 'Личные данные', icon: User },
  { id: 'education', label: 'Образование', icon: BookOpen },
  { id: 'achievements', label: 'Достижения', icon: Trophy },
  { id: 'narrative', label: 'Эссе и мотивация', icon: PenSquare },
  { id: 'preferences', label: 'Приоритеты', icon: ListOrdered },
  { id: 'documents', label: 'Документы', icon: Upload },
  { id: 'review', label: 'Отправка', icon: Send },
];

const LAST_STEP_INDEX = STEPS.length - 1;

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
  if (!application.personalData) {
    return 0;
  }
  if (!application.education) {
    return 1;
  }
  if (!application.achievements?.length) {
    return 2;
  }
  if (!hasNarrative(application)) {
    return 3;
  }
  if (!application.preferences?.length) {
    return 4;
  }
  if (application.currentStep === 'DOCUMENTS') {
    return 5;
  }
  return LAST_STEP_INDEX;
}

export function ApplicationWizardPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const [application, setApplication] = useState<Application | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [step, setStep] = useState(0);

  const [dirtyDrafts, setDirtyDrafts] = useState<Record<string, any>>({});
  const isDirty = Object.keys(dirtyDrafts).length > 0;

  useEffect(() => {
    loadApplication();
  }, [id]);

  const handleDraftChange = (section: string, payload: any) => {
    setDirtyDrafts((prev) => ({ ...prev, [section]: payload }));
  };

  const handleGlobalSave = async () => {
    if (!isDirty || !application) return;

    if (dirtyDrafts.achievements?.INVALID) {
      toast.error('Достижения заполнены не полностью (нужны категория, название и год)');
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
      toast.success('Все изменения успешно сохранены');
      await loadApplication(); 
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Ошибка при сохранении');
    } finally {
      setSaving(false);
    }
  };

  const loadApplication = async () => {
    if (!id) return;
    try {
      const { data } = await applicationsApi.getApplicationById(id);
      setApplication(data);
      setStep(resolveInitialStep(data));
    } catch {
      toast.error('Не удалось загрузить заявку');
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
      {/* Step indicator */}
      <div className="mb-8">
        <h1 className="mb-6 font-display text-3xl text-surface-900">Подача заявки</h1>
        <div className="flex items-center gap-2 overflow-x-auto pb-2">
          {STEPS.map((s, idx) => {
            const Icon = s.icon;
            const isActive = idx === step;
            return (
              <div key={s.id} className="flex items-center">
                <button
                  onClick={() => setStep(idx)}
                  className={`flex items-center gap-2 rounded-xl px-4 py-2.5 text-sm font-medium transition-all ${
                    isActive
                      ? 'bg-brand-600 text-white shadow-lg shadow-brand-600/25'
                      : 'bg-surface-100 text-surface-600 hover:bg-surface-200 hover:text-surface-900'
                  }`}
                >
                  <Icon className="h-4 w-4" />
                  <span className="hidden sm:inline">{s.label}</span>
                </button>
                {idx < STEPS.length - 1 && (
                  <ChevronRight className="mx-1 h-4 w-4 text-surface-300" />
                )}
              </div>
            );
          })}
        </div>
      </div>

      {/* Step content */}
      <div className="rounded-2xl border border-surface-200 bg-white p-6 shadow-sm md:p-8">
        <div className={step === 0 ? 'block' : 'hidden'}><PersonalStep application={application} onDraftChange={handleDraftChange} /></div>
        <div className={step === 1 ? 'block' : 'hidden'}><EducationStep application={application} onDraftChange={handleDraftChange} /></div>
        <div className={step === 2 ? 'block' : 'hidden'}><AchievementsStep application={application} onDraftChange={handleDraftChange} /></div>
        <div className={step === 3 ? 'block' : 'hidden'}><NarrativeStep application={application} onDraftChange={handleDraftChange} /></div>
        <div className={step === 4 ? 'block' : 'hidden'}><PreferencesStep application={application} onDraftChange={handleDraftChange} /></div>
        <div className={step === 5 ? 'block' : 'hidden'}><DocumentsStep application={application} /></div>
        <div className={step === 6 ? 'block' : 'hidden'}><ReviewStep application={application} /></div>
      </div>

      {/* Navigation */}
      <div className="mt-6 flex items-center justify-between bg-white p-4 rounded-2xl border border-surface-200 shadow-sm">
        <button
          onClick={() => setStep(Math.max(0, step - 1))}
          disabled={step === 0}
          className="btn-secondary disabled:opacity-30"
        >
          <ChevronLeft className="h-4 w-4" />
          Назад
        </button>

        <div className="flex items-center gap-3">
          {step < LAST_STEP_INDEX && (
            <button
              onClick={handleGlobalSave}
              disabled={!isDirty || saving}
              className={`btn-secondary ${isDirty ? '!border-brand-500 !text-brand-600 !bg-brand-50' : 'opacity-50'}`}
            >
              {saving ? <Spinner /> : 'Сохранить изменения'}
            </button>
          )}

          {step < LAST_STEP_INDEX ? (
            <button onClick={() => setStep(Math.min(LAST_STEP_INDEX, step + 1))} className="btn-primary">
              Далее <ChevronRight className="h-4 w-4" />
            </button>
          ) : (
            <SubmitButton applicationId={application.id} />
          )}
        </div>
      </div>
    </div>
  );
}

// ==================== Step 1: Personal Data ====================
function PersonalStep({ application, onDraftChange }: any) {
  const pd = application.personalData;
  const user = useAuthStore((s) => s.user);
  const [regions, setRegions] = useState<string[]>([]);

  const nationalities = ['Казахстан', 'Россия', 'Узбекистан', 'Киргизия', 'Таджикистан', 'Туркменистан', 'Другое'];
  const cities = ['Алматы', 'Астана', 'Шымкент', 'Караганда', 'Актобе', 'Тараз', 'Павлодар', 'Усть-Каменогорск', 'Семей', 'Костанай', 'Кызылорда', 'Уральск', 'Петропавловск', 'Атырау', 'Актау', 'Талдыкорган', 'Экибастуз', 'Рудный', 'Жезказган', 'Сатпаев', 'Балхаш', 'Кентау', 'Капшагай', 'Риддер', 'Текели', 'Шахтинск', 'Степногорск', 'Аркалык', 'Лисаковск', 'Шу', 'Жаркент', 'Ушарал', 'Аягоз', 'Зайсан', 'Аксу', 'Темиртау', 'Каражал', 'Приозёрск', 'Другое'];

  useEffect(() => {
    catalogApi.getRegions().then((r) => setRegions(r.data)).catch(() => {});
  },[]);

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
      <h2 className="mb-6 font-display text-2xl text-surface-800">Личные данные</h2>
      <div className="grid gap-5 sm:grid-cols-2">
        <div>
          <label className="mb-1.5 block text-sm font-medium text-surface-700">Имя *</label>
          <input value={form.firstName} disabled className="input-field bg-surface-100" />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-surface-700">Фамилия *</label>
          <input value={form.lastName} disabled className="input-field bg-surface-100" />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-surface-700">Отчество</label>
          <input value={form.patronymic || ''} onChange={(e) => update('patronymic', e.target.value)} className="input-field" />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-surface-700">ИИН</label>
          <input value={form.iin || ''} disabled className="input-field font-mono bg-surface-100" />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-surface-700">Дата рождения *</label>
          <input type="date" value={form.birthDate} onChange={(e) => update('birthDate', e.target.value)} className="input-field" required />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-surface-700">Пол *</label>
          <select value={form.gender} onChange={(e) => update('gender', e.target.value)} className="input-field">
            <option value="">Выберите</option>
            <option value="MALE">Мужской</option>
            <option value="FEMALE">Женский</option>
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-surface-700">Телефон *</label>
          <input value={form.phone} onChange={(e) => handlePhoneChange(e.target.value)} className="input-field" placeholder="+77001234567" />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-surface-700">Гражданство *</label>
          <select value={form.nationality} onChange={(e) => update('nationality', e.target.value)} className="input-field">
            <option value="">Выберите</option>
            {nationalities.map((n) => <option key={n} value={n}>{n}</option>)}
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-surface-700">Город *</label>
          <select value={form.city} onChange={(e) => update('city', e.target.value)} className="input-field">
            <option value="">Выберите</option>
            {cities.map((c) => <option key={c} value={c}>{c}</option>)}
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-surface-700">Адрес *</label>
          <input value={form.address} onChange={(e) => update('address', e.target.value)} className="input-field" />
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-surface-700">Регион проживания *</label>
          <select value={form.regionOfResidence} onChange={(e) => update('regionOfResidence', e.target.value)} className="input-field" required>
            <option value="">Выберите регион</option>
            {regions.map((r) => <option key={r} value={r}>{r}</option>)}
          </select>
        </div>
        <div>
          <label className="mb-1.5 block text-sm font-medium text-surface-700">
            Социальный статус
            <span className="ml-1 text-xs text-surface-400 font-normal">(Может влиять на квоты)</span>
          </label>
          <select value={form.socialStatus} onChange={(e) => update('socialStatus', e.target.value)} className="input-field">
            <option value="NONE">Нет (на общих основаниях)</option>
            <option value="ORPHAN">Сирота / Оставшийся без попечения</option>
            <option value="LARGE_FAMILY">Многодетная семья</option>
            <option value="DISABILITY">Инвалидность (1-2 группа)</option>
            <option value="LOW_INCOME">Низкий доход</option>
            <option value="RURAL">Сельская квота</option>
          </select>
        </div>
      </div>
      
    </div>
  );
}

// ==================== Step 2: Education ====================
function EducationStep({ application, onDraftChange }: any) {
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
    'Творческий экзамен'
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
      <h2 className="mb-6 font-display text-2xl text-surface-800">Образование и ЕНТ</h2>
      <div className="grid gap-5 sm:grid-cols-2">
        <div className="sm:col-span-2">
          <label className="mb-1.5 block text-sm font-medium text-surface-700">Название школы *</label>
          <input value={form.schoolName} onChange={(e) => update('schoolName', e.target.value)} className="input-field" />
        </div>
        
        <div>
          <label className="mb-1.5 block text-sm font-medium text-surface-700">Год окончания *</label>
          <input type="number" value={form.graduationYear} onChange={(e) => update('graduationYear', +e.target.value)} className="input-field" min={2000} max={2030} />
        </div>
        
        <div>
          <label className="mb-1.5 block text-sm font-medium text-surface-700">GPA (0-4) *</label>
          <input 
            type="number" 
            value={form.gpa} 
            onChange={(e) => {
              const val = e.target.value;
              if (val === '') { update('gpa', ''); return; }
              const num = parseFloat(val);
              update('gpa', num > 4 ? '4' : val);
            }} 
            className="input-field" 
            step={0.1} 
          />
        </div>
        
        <div>
          <label className="mb-1.5 block text-sm font-medium text-surface-700">Балл ЕНТ (0-140) *</label>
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
          <label className="mb-1.5 block text-sm font-medium text-surface-700">Номер сертификата ЕНТ *</label>
          <input value={form.entCertificateNum} onChange={(e) => update('entCertificateNum', e.target.value)} className="input-field font-mono" />
        </div>
        
        <div className="sm:col-span-2">
          <label className="mb-1.5 block text-sm font-medium text-surface-700">Профиль ЕНТ *</label>
          <select value={form.entProfile} onChange={(e) => update('entProfile', e.target.value)} className="input-field">
            <option value="">Выберите профильные предметы</option>
            {ENT_PROFILES.map(p => <option key={p} value={p}>{p}</option>)}
          </select>
        </div>
      </div>
    </div>
  );
}

// ==================== Step 3: Achievements ====================
function AchievementsStep({ application, onDraftChange }: any) {
  const [documents, setDocuments] = useState<ApplicationDocument[]>([]);
  const [loadingDocuments, setLoadingDocuments] = useState(true);
  const [evidenceFiles, setEvidenceFiles] = useState<Record<string, File | null>>({});
  const [uploadingAchievementId, setUploadingAchievementId] = useState<string | null>(null);
  
  // ИЗМЕНЕНИЕ 4: По умолчанию массив пустой []
  const [achievements, setAchievements] = useState<AchievementDraft[]>(
    application.achievements?.length
      ? application.achievements.map(mapAchievementToDraft)
      : [] 
  );

  useEffect(() => {
    loadDocuments();
  }, [application.id]);

  const loadDocuments = async () => {
    try {
      const { data } = await documentsApi.getDocuments(application.id);
      setDocuments(data);
    } catch {
      toast.error('Не удалось загрузить подтверждающие документы');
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
      toast.error('Максимум 20 достижений');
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
      toast.error('Сначала удалите подтверждающие документы этого достижения');
      return;
    }

    setAchievements((prev) => {
      const next = prev.filter((_, idx) => idx !== index);
      // ИЗМЕНЕНИЕ 4: Полностью удаляем, больше не подставляем пустышку
      notifyParent(next); 
      return next;
    });
  };

  const getAchievementDocuments = (achievementId?: string) => {
    if (!achievementId) return [];
    return documents.filter((doc) => doc.achievementId === achievementId);
  };

  const handleEvidenceFileChange = (achievementId: string, file: File | null) => {
    setEvidenceFiles((prev) => ({ ...prev, [achievementId]: file }));
  };

  const handleEvidenceUpload = async (achievement: AchievementDraft) => {
    if (!achievement.id) {
      toast.error('Сначала сохраните изменения (кнопка внизу экрана), затем прикрепите подтверждение');
      return;
    }
    const file = evidenceFiles[achievement.id];
    if (!file) {
      toast.error('Сначала выберите файл подтверждения');
      return;
    }
    setUploadingAchievementId(achievement.id);
    try {
      await documentsApi.uploadDocument(application.id, 'ACHIEVEMENT_EVIDENCE', file, achievement.id);
      setEvidenceFiles((prev) => ({ ...prev, [achievement.id!]: null }));
      await loadDocuments();
      toast.success('Подтверждение достижения загружено');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Не удалось загрузить подтверждение');
    } finally {
      setUploadingAchievementId(null);
    }
  };

  const handleEvidenceDelete = async (documentId: string) => {
    try {
      await documentsApi.deleteDocument(application.id, documentId);
      await loadDocuments();
      toast.success('Подтверждение удалено');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Не удалось удалить подтверждение');
    }
  };

  const handleEvidenceDownload = async (doc: ApplicationDocument) => {
    try {
      if (/^https?:\/\//i.test(doc.url)) return window.open(doc.url, '_blank', 'noopener,noreferrer');
      const { data } = await documentsApi.downloadDocument(application.id, doc.id);
      downloadBlob(data, doc.fileName);
    } catch {
      toast.error('Не удалось скачать подтверждение');
    }
  };

  return (
    <div>
      <h2 className="mb-2 font-display text-2xl text-surface-800">Достижения</h2>
      <p className="mb-6 text-sm text-surface-500">
        Добавьте олимпиады, соревнования, проекты, волонтёрство и другие достижения.
        Раздел можно оставить пустым, если пока нечего указать.
      </p>

      {achievements.length === 0 && (
        <div className="mb-6 rounded-xl border border-dashed border-surface-300 bg-surface-50/50 p-8 text-center">
          <p className="text-surface-500">Достижения пока не добавлены.</p>
        </div>
      )}

      <div className="space-y-4">
        {achievements.map((achievement, index) => (
          <div key={index} className="rounded-xl border border-surface-200 bg-surface-50/50 p-5">
            <div className="mb-4 flex items-center justify-between">
              <span className="text-sm font-semibold text-brand-600">Достижение #{index + 1}</span>
              <button onClick={() => removeAchievement(index)} className="text-red-400 hover:text-red-600" type="button">
                <Trash2 className="h-4 w-4" />
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-surface-600">Категория</label>
                <select value={achievement.category} onChange={(e) => updateAchievement(index, 'category', e.target.value)} className="input-field text-sm">
                  <option value="">Выберите категорию</option>
                  {Object.entries(ACHIEVEMENT_CATEGORY_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-surface-600">Год</label>
                {/* ИЗМЕНЕНИЕ 3: Только цифры, макс 4 символа */}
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
                <label className="mb-1.5 block text-xs font-medium text-surface-600">Название достижения</label>
                <input value={achievement.title} onChange={(e) => updateAchievement(index, 'title', e.target.value)} className="input-field text-sm" placeholder="Например, Республиканская олимпиада" />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-surface-600">Организатор</label>
                <input value={achievement.organizer} onChange={(e) => updateAchievement(index, 'organizer', e.target.value)} className="input-field text-sm" />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-surface-600">Предмет / направление</label>
                <input value={achievement.subjectArea} onChange={(e) => updateAchievement(index, 'subjectArea', e.target.value)} className="input-field text-sm" />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-surface-600">Уровень</label>
                <select value={achievement.achievementLevel} onChange={(e) => updateAchievement(index, 'achievementLevel', e.target.value)} className="input-field text-sm">
                  <option value="">Не указан</option>
                  {Object.entries(ACHIEVEMENT_LEVEL_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-surface-600">Результат</label>
                <select value={achievement.result} onChange={(e) => updateAchievement(index, 'result', e.target.value)} className="input-field text-sm">
                  <option value="">Не указан</option>
                  {Object.entries(ACHIEVEMENT_RESULT_LABELS).map(([value, label]) => <option key={value} value={value}>{label}</option>)}
                </select>
              </div>
              <div className="sm:col-span-2">
                <label className="mb-1.5 block text-xs font-medium text-surface-600">Описание</label>
                <textarea value={achievement.description} onChange={(e) => updateAchievement(index, 'description', e.target.value)} className="input-field min-h-[90px] resize-y text-sm" />
              </div>
            </div>

            <div className="mt-5 rounded-xl border border-surface-200 bg-white p-4">
              <div className="mb-3 flex items-center justify-between gap-3">
                <div>
                  <p className="text-sm font-semibold text-surface-800">Подтверждающие документы</p>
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
                    <p className="text-sm text-surface-400">Документы пока не загружены.</p>
                  )}

                  <div className="mt-4 grid gap-3 sm:grid-cols-[1fr_auto]">
                    <input type="file" onChange={(e) => handleEvidenceFileChange(achievement.id!, e.target.files?.[0] ?? null)} className="input-field cursor-pointer text-sm" />
                    <button type="button" onClick={() => handleEvidenceUpload(achievement)} disabled={uploadingAchievementId === achievement.id} className="btn-secondary justify-center">
                      {uploadingAchievementId === achievement.id ? <Spinner /> : 'Загрузить подтверждение'}
                    </button>
                  </div>
                </>
              ) : (
                <p className="text-sm text-surface-400">Сначала сохраните изменения внизу экрана, затем прикрепите файлы.</p>
              )}
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <button onClick={addAchievement} type="button" className="btn-ghost text-brand-600">
          <Plus className="h-4 w-4" /> Добавить достижение
        </button>
      </div>
    </div>
  );
}

// ==================== Step 4: Narrative ====================
function NarrativeStep({ application, onDraftChange }: any) { 
  const [essay, setEssay] = useState(application.essay || '');
  const [motivationLetter, setMotivationLetter] = useState(application.motivationLetter || '');

  useEffect(() => {
    setEssay(application.essay || '');
    setMotivationLetter(application.motivationLetter || '');
  }, [application.essay, application.motivationLetter]);

  

  return (
    <div>
      <h2 className="mb-2 font-display text-2xl text-surface-800">Эссе и мотивация</h2>
      <p className="mb-6 text-sm text-surface-500">
        Эти тексты будут видеть reviewer и, позже, AI-анализ. Можно сохранить даже черновой вариант.
      </p>

      <div className="space-y-5">
        <div>
          <div className="mb-1.5 flex items-center justify-between">
            <label className="block text-sm font-medium text-surface-700">Эссе</label>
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
            <label className="block text-sm font-medium text-surface-700">Мотивационное письмо</label>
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

// ==================== Step 5: Preferences ====================
function PreferencesStep({
  application,
  onDraftChange
}: any) {
  const [preferences, setPreferences] = useState<Preference[]>(
    application.preferences?.length
      ? application.preferences
      : [{ priority: 1, regionId: '', universityId: '', programId: '' }]
  );

  useEffect(() => {
    setPreferences(application.preferences?.length ? application.preferences : [{ priority: 1, regionId: '', universityId: '', programId: '' }]);
  }, [application.preferences]);
  const [regions, setRegions] = useState<string[]>([]);
  const[universities, setUniversities] = useState<University[]>([]);
  const [programs, setPrograms] = useState<Program[]>([]);

  useEffect(() => {
    catalogApi.getRegions().then((r) => setRegions(r.data));
    catalogApi.getUniversities().then((r) => setUniversities(r.data));
    catalogApi.getPrograms({ limit: 200 }).then((r) => setPrograms(r.data.content));
  },[]);
  const notifyParent = (next: Preference[]) => onDraftChange('preferences', next);

  const addPreference = () => {
    if (preferences.length >= 4) return toast.error('Максимум 4 приоритета');
    setPreferences((prev) => { const next = [...prev, { priority: prev.length + 1, regionId: '', universityId: '', programId: '' }]; notifyParent(next); return next; });
  };

  const removePreference = (idx: number) => {
    setPreferences((prev) => { const next = prev.filter((_, i) => i !== idx).map((p, i) => ({ ...p, priority: i + 1 })); notifyParent(next); return next; });
  };

  const updatePref = (idx: number, field: keyof Preference, value: string) => {
    setPreferences((prev) => { const next = [...prev]; (next[idx] as any)[field] = value; notifyParent(next); return next; });
  };

  

  return (
    <div>
      <h2 className="mb-2 font-display text-2xl text-surface-800">Выбор программ</h2>
      <p className="mb-6 text-sm text-surface-500">
        Добавьте до 4 приоритетных программ обучения
      </p>

      <div className="space-y-4">
        {preferences.map((pref, idx) => (
          <div
            key={idx}
            className="rounded-xl border border-surface-200 bg-surface-50/50 p-5"
          >
            <div className="mb-4 flex items-center justify-between">
              <span className="text-sm font-semibold text-brand-600">
                Приоритет #{pref.priority}
              </span>
              {preferences.length > 1 && (
                <button onClick={() => removePreference(idx)} className="text-red-400 hover:text-red-600">
                  <Trash2 className="h-4 w-4" />
                </button>
              )}
            </div>
            <div className="grid gap-4 sm:grid-cols-3">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-surface-600">Регион</label>
                <select
                  value={pref.regionId}
                  onChange={(e) => updatePref(idx, 'regionId', e.target.value)}
                  className="input-field text-sm"
                >
                  <option value="">Все регионы</option>
                  {regions.map((r) => (
                    <option key={r} value={r}>{r}</option>
                  ))}
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-surface-600">ВУЗ</label>
                <select
                  value={pref.universityId}
                  onChange={(e) => updatePref(idx, 'universityId', e.target.value)}
                  className="input-field text-sm"
                >
                  <option value="">Выберите вуз</option>
                  {universities
                    .filter((u) => !pref.regionId || u.region === pref.regionId)
                    .map((u) => (
                      <option key={u.id} value={u.id}>{u.name}</option>
                    ))}
                </select>
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-surface-600">Программа</label>
                <select
                  value={pref.programId}
                  onChange={(e) => updatePref(idx, 'programId', e.target.value)}
                  className="input-field text-sm"
                >
                  <option value="">Выберите программу</option>
                  {programs
                    .filter((p) => !pref.universityId || p.universityId === pref.universityId)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.programName} ({p.programCode})
                      </option>
                    ))}
                </select>
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="mt-4 flex items-center justify-between">
        <button
          onClick={addPreference}
          disabled={preferences.length >= 4}
          className="btn-ghost text-brand-600 disabled:opacity-30"
        >
          <Plus className="h-4 w-4" />
          Добавить приоритет
        </button>
        
      </div>
    </div>
  );
}

// ==================== Step 6: Documents ====================
function DocumentsStep({ application }: { application: Application }) {
  const applicationId = application.id;
  const[documents, setDocuments] = useState<ApplicationDocument[]>([]);
  const [loading, setLoading] = useState(true);
  const [addingType, setAddingType] = useState<DocumentType | ''>('');
  const[selectedFile, setSelectedFile] = useState<File | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    loadDocs();
  }, [applicationId]);

  const loadDocs = async () => {
    try {
      const { data } = await documentsApi.getDocuments(applicationId);
      setDocuments(data);
    } catch {
      toast.error('Не удалось загрузить документы');
    } finally {
      setLoading(false);
    }
  };

  const handleAdd = async () => {
    if (!addingType || !selectedFile) {
      toast.error('Выберите тип документа и файл');
      return;
    }
    setSubmitting(true);
    try {
      await documentsApi.uploadDocument(applicationId, addingType as DocumentType, selectedFile);
      toast.success('Документ добавлен');
      setAddingType('');
      setSelectedFile(null);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
      loadDocs();
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Ошибка добавления документа');
    } finally {
      setSubmitting(false);
    }
  };

  const handleDelete = async (docId: string) => {
    try {
      await documentsApi.deleteDocument(applicationId, docId);
      toast.success('Документ удалён');
      loadDocs();
    } catch {
      toast.error('Ошибка удаления');
    }
  };

  const handleDownload = async (doc: ApplicationDocument) => {
    try {
      if (/^https?:\/\//i.test(doc.url)) {
        window.open(doc.url, '_blank', 'noopener,noreferrer');
        return;
      }

      const { data } = await documentsApi.downloadDocument(applicationId, doc.id);
      downloadBlob(data, doc.fileName);
    } catch {
      toast.error('Не удалось скачать документ');
    }
  };

  if (loading) return <div className="py-12 text-center"><Spinner className="mx-auto h-8 w-8 text-brand-600" /></div>;

  const generalDocuments = documents.filter((doc) => !doc.achievementId);
  const achievementDocuments = documents.filter((doc) => doc.achievementId);
  const achievementTitles = new Map(
    (application.achievements ||[])
      .filter((achievement) => achievement.id)
      .map((achievement) =>[achievement.id as string, achievement.title])
  );

  return (
    <div>
      <h2 className="mb-2 font-display text-2xl text-surface-800">Документы</h2>
      <p className="mb-6 text-sm text-surface-500">
        Здесь загружаются основные документы заявки. Подтверждения олимпиад,
        соревнований, волонтёрства и других достижений прикрепляются на шаге
        «Достижения».
      </p>

      {/* Existing docs */}
      {generalDocuments.length > 0 && (
        <div className="mb-6 space-y-3">
          {generalDocuments.map((doc) => (
            <div
              key={doc.id}
              className="flex items-center justify-between rounded-xl border border-surface-200 bg-surface-50/50 px-5 py-4"
            >
                <div>
                  <p className="text-sm font-medium text-surface-800">{doc.fileName}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <p className="text-xs text-surface-500">
                      {DOCUMENT_TYPE_LABELS[doc.type]}
                    </p>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        DOCUMENT_VERIFICATION_COLORS[doc.verificationStatus || 'PENDING']
                      }`}
                    >
                      {DOCUMENT_VERIFICATION_LABELS[doc.verificationStatus || 'PENDING']}
                    </span>
                  </div>
                  {doc.reviewComment && (
                    <p className="mt-1 text-xs text-red-600">
                      Комментарий: {doc.reviewComment}
                    </p>
                  )}
                </div>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => handleDownload(doc)}
                  className="rounded-lg p-2 text-brand-500 transition-colors hover:bg-brand-50 hover:text-brand-700"
                >
                  <Download className="h-4 w-4" />
                </button>
                <button
                  onClick={() => handleDelete(doc.id)}
                  className="rounded-lg p-2 text-red-400 transition-colors hover:bg-red-50 hover:text-red-600"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {achievementDocuments.length > 0 && (
        <div className="mb-6 rounded-xl border border-surface-200 bg-surface-50/40 p-5">
          <h3 className="mb-3 text-sm font-semibold text-surface-700">
            Подтверждения достижений
          </h3>
          <div className="space-y-3">
            {achievementDocuments.map((doc) => (
              <div
                key={doc.id}
                className="flex items-center justify-between rounded-xl border border-surface-200 bg-white px-4 py-3"
              >
                <div>
                  <p className="text-sm font-medium text-surface-800">{doc.fileName}</p>
                  <div className="mt-1 flex flex-wrap items-center gap-2">
                    <p className="text-xs text-surface-500">
                      {doc.achievementId
                        ? achievementTitles.get(doc.achievementId) || 'Связанное достижение'
                        : 'Подтверждение достижения'}
                    </p>
                    <span
                      className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${
                        DOCUMENT_VERIFICATION_COLORS[doc.verificationStatus || 'PENDING']
                      }`}
                    >
                      {DOCUMENT_VERIFICATION_LABELS[doc.verificationStatus || 'PENDING']}
                    </span>
                  </div>
                  {doc.reviewComment && (
                    <p className="mt-1 text-xs text-red-600">{doc.reviewComment}</p>
                  )}
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={() => handleDownload(doc)}
                    className="rounded-lg p-2 text-brand-500 transition-colors hover:bg-brand-50 hover:text-brand-700"
                  >
                    <Download className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => handleDelete(doc.id)}
                    className="rounded-lg p-2 text-red-400 transition-colors hover:bg-red-50 hover:text-red-600"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Add document form */}
      <div className="rounded-xl border-2 border-dashed border-surface-200 bg-surface-50/30 p-6">
        <h3 className="mb-4 text-sm font-semibold text-surface-700">Добавить документ</h3>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="mb-1.5 block text-xs font-medium text-surface-600">Тип документа</label>
            <select
              value={addingType}
              onChange={(e) => setAddingType(e.target.value as DocumentType)}
              className="input-field text-sm"
            >
              <option value="">Выберите тип</option>
              {Object.entries(DOCUMENT_TYPE_LABELS)
                .filter(([key]) => key !== 'ACHIEVEMENT_EVIDENCE')
                .map(([key, label]) => (
                <option key={key} value={key}>{label}</option>
                ))}
            </select>
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-surface-600">Файл</label>
            <input
              ref={fileInputRef}
              type="file"
              onChange={(e) => setSelectedFile(e.target.files?.[0] ?? null)}
              className="input-field cursor-pointer text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-brand-50 file:px-3 file:py-2 file:text-brand-700"
            />
          </div>
          <div>
            <label className="mb-1.5 block text-xs font-medium text-surface-600">Выбранный файл</label>
            <div className="input-field flex min-h-[46px] items-center text-sm text-surface-600">
              {selectedFile?.name || 'Файл не выбран'}
            </div>
          </div>
        </div>
        <div className="mt-4 flex justify-end">
          <button onClick={handleAdd} disabled={submitting} className="btn-primary text-sm">
            {submitting ? <Spinner /> : 'Добавить'}
          </button>
        </div>
      </div>
    </div>
  );
}

// ==================== Step 7: Review & Submit ====================

// Словарь для перевода соц. статуса
const SOCIAL_STATUS_LABELS: Record<string, string> = {
  NONE: 'Нет (на общих основаниях)',
  ORPHAN: 'Сирота / Оставшийся без попечения',
  LARGE_FAMILY: 'Многодетная семья',
  DISABILITY: 'Инвалидность (1-2 группа)',
  LOW_INCOME: 'Низкий доход',
  RURAL: 'Сельская квота',
};

function ReviewStep({ application }: { application: Application }) {
  const pd = application.personalData;
  const ed = application.education;

  return (
    <div>
      <h2 className="mb-6 font-display text-2xl text-surface-800">Проверьте данные</h2>

      {/* Personal */}
      <div className="mb-6">
        <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-surface-500">
          Личные данные
        </h3>
        <div className="rounded-xl bg-surface-50 p-5">
          {pd ? (
            <div className="grid gap-2 text-sm sm:grid-cols-2">
              <p><span className="text-surface-500">Имя:</span> {pd.firstName} {pd.lastName}</p>
              <p><span className="text-surface-500">ИИН:</span> <span className="font-mono">{application.iin}</span></p>
              <p><span className="text-surface-500">Телефон:</span> {pd.phone}</p>
              <p><span className="text-surface-500">Город:</span> {pd.city}</p>
              <p><span className="text-surface-500">Регион:</span> {pd.regionOfResidence || 'Не указан'}</p>
              <p>
                <span className="text-surface-500">Соц. статус: </span> 
                <span className="font-medium text-surface-700">
                  {SOCIAL_STATUS_LABELS[pd.socialStatus || 'NONE'] || 'Нет'}
                </span>
              </p>
            </div>
          ) : (
            <p className="text-sm text-red-500">Личные данные не заполнены</p>
          )}
        </div>
      </div>

      {/* Education */}
      <div className="mb-6">
        <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-surface-500">
          Образование
        </h3>
        <div className="rounded-xl bg-surface-50 p-5">
          {ed ? (
            <div className="grid gap-2 text-sm sm:grid-cols-2">
              <p><span className="text-surface-500">Школа:</span> {ed.schoolName}</p>
              <p><span className="text-surface-500">Год выпуска:</span> {ed.graduationYear}</p>
              <p><span className="text-surface-500">GPA:</span> {ed.gpa}</p>
              <p><span className="text-surface-500">Балл ЕНТ:</span> {ed.entScore}/140</p>
            </div>
          ) : (
            <p className="text-sm text-red-500">Образование не заполнено</p>
          )}
        </div>
      </div>

      {/* Achievements */}
      <div className="mb-6">
        <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-surface-500">
          Достижения
        </h3>
        <div className="rounded-xl bg-surface-50 p-5">
          {application.achievements && application.achievements.length > 0 ? (
            <div className="space-y-3 text-sm">
              {application.achievements.filter(a => a).map((achievement, index) => (
                <div key={achievement.id || `${achievement.title}-${index}`} className="rounded-xl bg-white p-4">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-semibold text-brand-600">
                      {ACHIEVEMENT_CATEGORY_LABELS[achievement.category]}
                    </span>
                    <span className="text-surface-800 break-words">{achievement.title}</span>
                    <span className="text-surface-400">•</span>
                    <span className="text-surface-500">{achievement.year}</span>
                  </div>
                  {(achievement.achievementLevel || achievement.result || achievement.subjectArea) && (
                    <p className="mt-2 text-surface-500 break-words">
                      {achievement.achievementLevel
                        ? ACHIEVEMENT_LEVEL_LABELS[achievement.achievementLevel]
                        : 'Уровень не указан'}
                      {achievement.result
                        ? ` • ${ACHIEVEMENT_RESULT_LABELS[achievement.result]}`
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
            <p className="text-sm text-surface-400">Достижения не добавлены</p>
          )}
        </div>
      </div>

      {/* Narrative */}
      <div className="mb-6">
        <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-surface-500">
          Эссе и мотивация
        </h3>
        <div className="space-y-4 rounded-xl bg-surface-50 p-5 text-sm">
          <div>
            <p className="mb-2 font-semibold text-surface-700">Эссе</p>
            <p className="text-surface-600">
              {application.essay?.trim() ? (
                <span className="flex items-center gap-2 text-emerald-600 font-medium">
                  <Check className="h-4 w-4" /> 
                  Заполнено ({application.essay.trim().length} символов)
                </span>
              ) : (
                <span className="text-red-500">❌ Не добавлено</span>
              )}
            </p>
          </div>
          <div>
            <p className="mb-2 font-semibold text-surface-700">Мотивационное письмо</p>
            <p className="text-surface-600">
              {application.motivationLetter?.trim() ? (
                <span className="flex items-center gap-2 text-emerald-600 font-medium">
                  <Check className="h-4 w-4" /> 
                  Заполнено ({application.motivationLetter.trim().length} символов)
                </span>
              ) : (
                <span className="text-red-500">❌ Не добавлено</span>
              )}
            </p>
          </div>
        </div>
      </div>

      {/* Preferences */}
      <div>
        <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-surface-500">
          Приоритеты
        </h3>
        <div className="rounded-xl bg-surface-50 p-5">
          {application.preferences && application.preferences.length > 0 ? (
            <div className="space-y-2 text-sm">
              {application.preferences.filter(p => p).map((p) => (
                <p key={p.priority} className="break-words">
                  <span className="font-semibold text-brand-600">#{p.priority}</span>{' '}
                  Программа: {p.programId ? `${p.programId.slice(0, 8)}...` : '—'} • ВУЗ: {p.universityId ? `${p.universityId.slice(0, 8)}...` : '—'}
                </p>
              ))}
            </div>
          ) : (
            <p className="text-sm text-red-500">Приоритеты не заполнены</p>
          )}
        </div>
      </div>
    </div>
  );
}

// ==================== Submit Button ====================
function SubmitButton({ applicationId }: { applicationId: string }) {
  const navigate = useNavigate();
  const [loading, setLoading] = useState(false);

  const handleSubmit = async () => {
    if (!confirm('Вы уверены, что хотите отправить заявку? После отправки редактирование будет недоступно.')) {
      return;
    }
    setLoading(true);
    try {
      await applicationsApi.submitApplication(applicationId);
      toast.success('Заявка успешно отправлена!');
      navigate('/dashboard');
    } catch (err: any) {
      toast.error(err?.response?.data?.message || 'Ошибка отправки');
    } finally {
      setLoading(false);
    }
  };

  return (
    <button onClick={handleSubmit} disabled={loading} className="btn-primary bg-emerald-600 hover:bg-emerald-700">
      {loading ? <Spinner /> : (
        <>
          <Send className="h-4 w-4" />
          Отправить заявку
        </>
      )}
    </button>
  );
}