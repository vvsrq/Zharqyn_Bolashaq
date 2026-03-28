import { Link } from 'react-router-dom';
import {
  Shield,
  Zap,
  BarChart3,
  FileCheck,
  Users,
  ArrowRight,
  Search,
  CheckCircle2,
  Clock,
  Star,
} from 'lucide-react';
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';

export function LandingPage() {
  return (
    <div className="overflow-hidden">
      <HeroSection />
      <StatsSection />
      <FeaturesSection />
      <HowItWorksSection />
      <StatusCheckSection />
      <CTASection />
    </div>
  );
}

function HeroSection() {
  return (
    <section className="relative bg-surface-900 pb-20 pt-16 lg:pb-32 lg:pt-24">
      {/* Background decoration */}
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -right-64 -top-64 h-[600px] w-[600px] rounded-full bg-brand-600/10 blur-3xl" />
        <div className="absolute -bottom-32 -left-32 h-[400px] w-[400px] rounded-full bg-gold-500/10 blur-3xl" />
        <div className="absolute left-1/2 top-1/2 h-[800px] w-[800px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand-500/5 blur-3xl" />
        {/* Grid pattern */}
        <div
          className="absolute inset-0 opacity-[0.03]"
          style={{
            backgroundImage: `linear-gradient(rgba(255,255,255,.1) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,.1) 1px, transparent 1px)`,
            backgroundSize: '60px 60px',
          }}
        />
      </div>

      <div className="relative mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="grid items-center gap-12 lg:grid-cols-2 lg:gap-20">
          {/* Text */}
          <div className="text-center lg:text-left">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-brand-500/20 bg-brand-500/10 px-4 py-2">
              <Star className="h-4 w-4 text-gold-400" />
              <span className="text-sm font-medium text-brand-300">
                Приём заявок 2026 открыт
              </span>
            </div>

            <h1 className="font-display text-4xl leading-tight text-white sm:text-5xl lg:text-6xl">
              Ваше{' '}
              <span className="bg-gradient-to-r from-gold-300 to-gold-500 bg-clip-text text-transparent">
                светлое будущее
              </span>{' '}
              начинается здесь
            </h1>

            <p className="mt-6 text-lg leading-relaxed text-surface-300 sm:text-xl">
              Zharqyn Bolashaq — платформа для получения образовательных грантов.
              Подайте заявку онлайн, отслеживайте статус в реальном времени и
              получите финансирование для вашего образования.
            </p>

            <div className="mt-10 flex flex-col gap-4 sm:flex-row sm:justify-center lg:justify-start">
              <Link
                to="/register"
                className="btn-primary px-8 py-4 text-base shadow-lg shadow-brand-600/30"
              >
                Подать заявку
                <ArrowRight className="h-5 w-5" />
              </Link>
              <Link
                to="/catalog"
                className="inline-flex items-center justify-center gap-2 rounded-xl border-2 border-white/10 px-8 py-4 text-base font-semibold text-white transition-all hover:border-white/20 hover:bg-white/5"
              >
                Каталог программ
              </Link>
            </div>
          </div>

          {/* Visual card */}
          <div className="hidden lg:block">
            <div className="relative">
              {/* Floating cards */}
              <div className="animate-fade-in rounded-3xl border border-white/10 bg-white/5 p-8 backdrop-blur-xl">
                <div className="space-y-6">
                  <div className="flex items-center gap-4 rounded-2xl bg-white/10 p-4">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/20">
                      <CheckCircle2 className="h-6 w-6 text-emerald-400" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-white">Заявка одобрена</p>
                      <p className="text-xs text-surface-400">Компьютерные науки — НУ</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 rounded-2xl bg-white/10 p-4">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500/20">
                      <Clock className="h-6 w-6 text-amber-400" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-white">На рассмотрении</p>
                      <p className="text-xs text-surface-400">Медицина — КазНМУ</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 rounded-2xl bg-white/10 p-4">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-500/20">
                      <FileCheck className="h-6 w-6 text-brand-400" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-white">ЕНТ подтверждено</p>
                      <p className="text-xs text-surface-400">Балл: 128 из 140</p>
                    </div>
                  </div>
                </div>
              </div>

              {/* Decorative glow */}
              <div className="absolute -inset-4 -z-10 rounded-3xl bg-gradient-to-br from-brand-500/20 to-gold-500/20 blur-2xl" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function StatsSection() {
  const stats = [
    { value: '12 000+', label: 'Грантов выделено' },
    { value: '95%', label: 'Заявок обработано в срок' },
    { value: '150+', label: 'Программ обучения' },
    { value: '45', label: 'Вузов-партнёров' },
  ];

  return (
    <section className="relative -mt-8 z-10">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-4 rounded-2xl border border-surface-200 bg-white p-6 shadow-xl shadow-surface-900/5 md:grid-cols-4 md:gap-8 md:p-8">
          {stats.map((stat) => (
            <div key={stat.label} className="text-center">
              <p className="font-display text-2xl text-brand-600 md:text-3xl">
                {stat.value}
              </p>
              <p className="mt-1 text-xs text-surface-500 md:text-sm">{stat.label}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function FeaturesSection() {
  const features = [
    {
      icon: <Zap className="h-6 w-6" />,
      title: 'Быстрая подача',
      description:
        'Заполните заявку за несколько минут. Пошаговый мастер проведёт через весь процесс.',
      color: 'from-amber-500 to-orange-500',
      bg: 'bg-amber-50',
    },
    {
      icon: <Shield className="h-6 w-6" />,
      title: 'Безопасность данных',
      description:
        'Ваши персональные данные надёжно защищены. Конфиденциальная информация обрабатывается безопасно.',
      color: 'from-emerald-500 to-teal-500',
      bg: 'bg-emerald-50',
    },
    {
      icon: <BarChart3 className="h-6 w-6" />,
      title: 'Прозрачный процесс',
      description:
        'Отслеживайте каждый этап рассмотрения заявки. Полная прозрачность на каждом шаге.',
      color: 'from-brand-500 to-blue-500',
      bg: 'bg-brand-50',
    },
    {
      icon: <FileCheck className="h-6 w-6" />,
      title: 'AI-верификация',
      description:
        'Автоматическая проверка ЕНТ и документов с участием человека для финального решения.',
      color: 'from-violet-500 to-purple-500',
      bg: 'bg-violet-50',
    },
    {
      icon: <Users className="h-6 w-6" />,
      title: 'Поддержка',
      description:
        'Комментарии от администраторов и чёткие инструкции по каждому этапу процесса.',
      color: 'from-rose-500 to-pink-500',
      bg: 'bg-rose-50',
    },
    {
      icon: <Search className="h-6 w-6" />,
      title: 'Каталог программ',
      description:
        'Найдите подходящую программу обучения среди сотен вариантов с удобными фильтрами.',
      color: 'from-cyan-500 to-sky-500',
      bg: 'bg-cyan-50',
    },
  ];

  return (
    <section className="py-20 lg:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="section-title">Почему Zharqyn Bolashaq?</h2>
          <p className="mt-4 text-lg text-surface-500">
            Платформа, которая делает получение гранта простым и прозрачным
          </p>
        </div>

        <div className="mt-16 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feature) => (
            <div
              key={feature.title}
              className="group rounded-2xl border border-surface-200 bg-white p-8 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-surface-900/5"
            >
              <div
                className={`mb-5 inline-flex rounded-2xl ${feature.bg} p-3`}
              >
                <div
                  className={`bg-gradient-to-br ${feature.color} bg-clip-text text-transparent`}
                >
                  {feature.icon}
                </div>
              </div>
              <h3 className="font-display text-xl text-surface-800">
                {feature.title}
              </h3>
              <p className="mt-3 text-sm leading-relaxed text-surface-500">
                {feature.description}
              </p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function HowItWorksSection() {
  const steps = [
    {
      num: '01',
      title: 'Регистрация',
      description: 'Создайте аккаунт с вашим ИИН и подтвердите email через OTP код.',
    },
    {
      num: '02',
      title: 'Заполнение заявки',
      description: 'Личные данные, образование, результаты ЕНТ и выбор программ.',
    },
    {
      num: '03',
      title: 'Загрузка документов',
      description: 'Удостоверение, аттестат, результаты ЕНТ — всё в цифровом формате.',
    },
    {
      num: '04',
      title: 'Получение гранта',
      description: 'Отслеживайте рассмотрение и получите решение по вашей заявке.',
    },
  ];

  return (
    <section className="bg-surface-50 py-20 lg:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="section-title">Как это работает?</h2>
          <p className="mt-4 text-lg text-surface-500">
            Четыре простых шага к вашему образовательному гранту
          </p>
        </div>

        <div className="mt-16 grid gap-8 md:grid-cols-4">
          {steps.map((step, idx) => (
            <div key={step.num} className="relative text-center">
              {idx < steps.length - 1 && (
                <div className="absolute left-1/2 top-8 hidden h-px w-full bg-surface-300 md:block" />
              )}
              <div className="relative mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-white shadow-lg shadow-surface-900/5">
                <span className="font-display text-2xl text-brand-600">
                  {step.num}
                </span>
              </div>
              <h3 className="font-display text-lg text-surface-800">
                {step.title}
              </h3>
              <p className="mt-2 text-sm text-surface-500">{step.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function StatusCheckSection() {
  const [iin, setIin] = useState('');
  const navigate = useNavigate();

  const handleCheck = (e: React.FormEvent) => {
    e.preventDefault();
    if (iin.length === 12) {
      navigate(`/check-status?iin=${iin}`);
    }
  };

  return (
    <section className="py-20 lg:py-28">
      <div className="mx-auto max-w-3xl px-4 sm:px-6 lg:px-8">
        <div className="rounded-3xl border border-surface-200 bg-white p-8 shadow-xl shadow-surface-900/5 md:p-12">
          <div className="text-center">
            <div className="mx-auto mb-6 flex h-14 w-14 items-center justify-center rounded-2xl bg-brand-50">
              <Search className="h-7 w-7 text-brand-600" />
            </div>
            <h2 className="font-display text-2xl text-surface-900 md:text-3xl">
              Проверить статус заявки
            </h2>
            <p className="mt-3 text-surface-500">
              Введите ваш ИИН, чтобы узнать текущий статус вашей заявки
            </p>
          </div>

          <form onSubmit={handleCheck} className="mt-8 flex gap-3">
            <input
              type="text"
              value={iin}
              onChange={(e) => setIin(e.target.value.replace(/\D/g, '').slice(0, 12))}
              placeholder="Введите 12-значный ИИН"
              className="input-field flex-1"
              maxLength={12}
            />
            <button
              type="submit"
              disabled={iin.length !== 12}
              className="btn-primary whitespace-nowrap"
            >
              Проверить
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}

function CTASection() {
  return (
    <section className="bg-gradient-to-br from-brand-600 via-brand-700 to-brand-800 py-20 lg:py-28">
      <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
        <h2 className="font-display text-3xl text-white md:text-4xl lg:text-5xl">
          Готовы начать путь к{' '}
          <span className="text-gold-300">светлому будущему</span>?
        </h2>
        <p className="mt-6 text-lg text-brand-100">
          Присоединяйтесь к тысячам студентов, которые уже получили образовательные гранты
          через нашу платформу.
        </p>
        <div className="mt-10 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
          <Link
            to="/register"
            className="inline-flex items-center gap-2 rounded-xl bg-white px-8 py-4 text-base font-semibold text-brand-700 shadow-lg transition-all hover:-translate-y-0.5 hover:shadow-xl"
          >
            Подать заявку сейчас
            <ArrowRight className="h-5 w-5" />
          </Link>
          <Link
            to="/catalog"
            className="inline-flex items-center gap-2 rounded-xl border-2 border-white/20 px-8 py-4 text-base font-semibold text-white transition-all hover:border-white/40 hover:bg-white/10"
          >
            Смотреть программы
          </Link>
        </div>
      </div>
    </section>
  );
}
