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
import { useTranslation } from 'react-i18next';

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
  const { t } = useTranslation();
  return (
    <section className="relative bg-surface-900 pb-20 pt-16 lg:pb-32 lg:pt-24">
      <div className="pointer-events-none absolute inset-0 overflow-hidden">
        <div className="absolute -right-64 -top-64 h-[600px] w-[600px] rounded-full bg-brand-600/10 blur-3xl" />
        <div className="absolute -bottom-32 -left-32 h-[400px] w-[400px] rounded-full bg-gold-500/10 blur-3xl" />
        <div className="absolute left-1/2 top-1/2 h-[800px] w-[800px] -translate-x-1/2 -translate-y-1/2 rounded-full bg-brand-500/5 blur-3xl" />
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
          <div className="text-center lg:text-left">
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-brand-500/20 bg-brand-500/10 px-4 py-2">
              <Star className="h-4 w-4 text-gold-400" />
              <span className="text-sm font-medium text-brand-300">
                {t('landing.hero.badge')}
              </span>
            </div>

            <h1 className="font-display text-4xl leading-tight text-white sm:text-5xl lg:text-6xl">
              {t('landing.hero.titlePart1')}{' '}
              <span className="bg-gradient-to-r from-gold-300 to-gold-500 bg-clip-text text-transparent">
                {t('landing.hero.titleAccent')}
              </span>{' '}
              {t('landing.hero.titlePart2')}
            </h1>

            <p className="mt-6 text-lg leading-relaxed text-surface-300 sm:text-xl">
              {t('landing.hero.subtitle')}
            </p>

            <div className="mt-10 flex flex-col gap-4 sm:flex-row sm:justify-center lg:justify-start">
              <Link
                to="/register"
                className="btn-primary px-8 py-4 text-base shadow-lg shadow-brand-600/30"
              >
                {t('landing.hero.ctaApply')}
                <ArrowRight className="h-5 w-5" />
              </Link>
              <Link
                to="/catalog"
                className="inline-flex items-center justify-center gap-2 rounded-xl border-2 border-white/10 px-8 py-4 text-base font-semibold text-white transition-all hover:border-white/20 hover:bg-white/5"
              >
                {t('landing.hero.ctaCatalog')}
              </Link>
            </div>
          </div>

          <div className="hidden lg:block">
            <div className="relative">
              <div className="animate-fade-in rounded-3xl border border-white/10 bg-white/5 p-8 backdrop-blur-xl">
                <div className="space-y-6">
                  <div className="flex items-center gap-4 rounded-2xl bg-white/10 p-4">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-emerald-500/20">
                      <CheckCircle2 className="h-6 w-6 text-emerald-400" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-white">{t('landing.hero.cardApproved')}</p>
                      <p className="text-xs text-surface-400">{t('landing.hero.cardApprovedSub')}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 rounded-2xl bg-white/10 p-4">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-500/20">
                      <Clock className="h-6 w-6 text-amber-400" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-white">{t('landing.hero.cardReview')}</p>
                      <p className="text-xs text-surface-400">{t('landing.hero.cardReviewSub')}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-4 rounded-2xl bg-white/10 p-4">
                    <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-brand-500/20">
                      <FileCheck className="h-6 w-6 text-brand-400" />
                    </div>
                    <div>
                      <p className="text-sm font-medium text-white">{t('landing.hero.cardEnt')}</p>
                      <p className="text-xs text-surface-400">{t('landing.hero.cardEntSub')}</p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="absolute -inset-4 -z-10 rounded-3xl bg-gradient-to-br from-brand-500/20 to-gold-500/20 blur-2xl" />
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}

function StatsSection() {
  const { t } = useTranslation();
  const stats = [
    { value: '12 000+', label: t('landing.stats.grants') },
    { value: '95%', label: t('landing.stats.onTime') },
    { value: '150+', label: t('landing.stats.programs') },
    { value: '45', label: t('landing.stats.universities') },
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
  const { t } = useTranslation();
  const features = [
    { icon: <Zap className="h-6 w-6" />, title: t('landing.features.fastTitle'), description: t('landing.features.fastDesc'), color: 'from-amber-500 to-orange-500', bg: 'bg-amber-50' },
    { icon: <Shield className="h-6 w-6" />, title: t('landing.features.secureTitle'), description: t('landing.features.secureDesc'), color: 'from-emerald-500 to-teal-500', bg: 'bg-emerald-50' },
    { icon: <BarChart3 className="h-6 w-6" />, title: t('landing.features.transparentTitle'), description: t('landing.features.transparentDesc'), color: 'from-brand-500 to-blue-500', bg: 'bg-brand-50' },
    { icon: <FileCheck className="h-6 w-6" />, title: t('landing.features.aiTitle'), description: t('landing.features.aiDesc'), color: 'from-violet-500 to-purple-500', bg: 'bg-violet-50' },
    { icon: <Users className="h-6 w-6" />, title: t('landing.features.supportTitle'), description: t('landing.features.supportDesc'), color: 'from-rose-500 to-pink-500', bg: 'bg-rose-50' },
    { icon: <Search className="h-6 w-6" />, title: t('landing.features.catalogTitle'), description: t('landing.features.catalogDesc'), color: 'from-cyan-500 to-sky-500', bg: 'bg-cyan-50' },
  ];

  return (
    <section className="py-20 lg:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="section-title">{t('landing.features.title')}</h2>
          <p className="mt-4 text-lg text-surface-500">{t('landing.features.subtitle')}</p>
        </div>

        <div className="mt-16 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
          {features.map((feature) => (
            <div
              key={feature.title}
              className="group rounded-2xl border border-surface-200 bg-white p-8 transition-all duration-300 hover:-translate-y-1 hover:shadow-xl hover:shadow-surface-900/5"
            >
              <div className={`mb-5 inline-flex rounded-2xl bg-gradient-to-br ${feature.color} p-3 shadow-lg`}>
                <div className="text-white">{feature.icon}</div>
              </div>
              <h3 className="font-display text-xl text-surface-800">{feature.title}</h3>
              <p className="mt-3 text-sm leading-relaxed text-surface-500">{feature.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function HowItWorksSection() {
  const { t } = useTranslation();
  const steps = [
    { num: '01', title: t('landing.how.step1Title'), description: t('landing.how.step1Desc') },
    { num: '02', title: t('landing.how.step2Title'), description: t('landing.how.step2Desc') },
    { num: '03', title: t('landing.how.step3Title'), description: t('landing.how.step3Desc') },
    { num: '04', title: t('landing.how.step4Title'), description: t('landing.how.step4Desc') },
  ];

  return (
    <section className="bg-surface-50 py-20 lg:py-28">
      <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="section-title">{t('landing.how.title')}</h2>
          <p className="mt-4 text-lg text-surface-500">{t('landing.how.subtitle')}</p>
        </div>

        <div className="mt-16 grid gap-8 md:grid-cols-4">
          {steps.map((step, idx) => (
            <div key={step.num} className="relative text-center">
              {idx < steps.length - 1 && (
                <div className="absolute left-1/2 top-8 hidden h-px w-full bg-surface-300 md:block" />
              )}
              <div className="relative mx-auto mb-6 flex h-16 w-16 items-center justify-center rounded-2xl bg-white shadow-lg shadow-surface-900/5">
                <span className="font-display text-2xl text-brand-600">{step.num}</span>
              </div>
              <h3 className="font-display text-lg text-surface-800">{step.title}</h3>
              <p className="mt-2 text-sm text-surface-500">{step.description}</p>
            </div>
          ))}
        </div>
      </div>
    </section>
  );
}

function StatusCheckSection() {
  const { t } = useTranslation();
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
              {t('landing.statusCheck.title')}
            </h2>
            <p className="mt-3 text-surface-500">{t('landing.statusCheck.subtitle')}</p>
          </div>

          <form onSubmit={handleCheck} className="mt-8 flex gap-3">
            <input
              type="text"
              value={iin}
              onChange={(e) => setIin(e.target.value.replace(/\D/g, '').slice(0, 12))}
              placeholder={t('landing.statusCheck.placeholder')}
              className="input-field flex-1"
              maxLength={12}
            />
            <button
              type="submit"
              disabled={iin.length !== 12}
              className="btn-primary whitespace-nowrap"
            >
              {t('landing.statusCheck.submit')}
            </button>
          </form>
        </div>
      </div>
    </section>
  );
}

function CTASection() {
  const { t } = useTranslation();
  return (
    <section className="bg-gradient-to-br from-brand-600 via-brand-700 to-brand-800 py-20 lg:py-28">
      <div className="mx-auto max-w-4xl px-4 text-center sm:px-6 lg:px-8">
        <h2 className="font-display text-3xl text-white md:text-4xl lg:text-5xl">
          {t('landing.cta.titlePart1')}{' '}
          <span className="text-gold-300">{t('landing.cta.titleAccent')}</span>
          {t('landing.cta.titlePart2')}
        </h2>
        <p className="mt-6 text-lg text-brand-100">{t('landing.cta.subtitle')}</p>
        <div className="mt-10 flex flex-col items-center gap-4 sm:flex-row sm:justify-center">
          <Link
            to="/register"
            className="inline-flex items-center gap-2 rounded-xl bg-white px-8 py-4 text-base font-semibold text-brand-700 shadow-lg transition-all hover:-translate-y-0.5 hover:shadow-xl"
          >
            {t('landing.cta.applyNow')}
            <ArrowRight className="h-5 w-5" />
          </Link>
          <Link
            to="/catalog"
            className="inline-flex items-center gap-2 rounded-xl border-2 border-white/20 px-8 py-4 text-base font-semibold text-white transition-all hover:border-white/40 hover:bg-white/10"
          >
            {t('landing.cta.viewPrograms')}
          </Link>
        </div>
      </div>
    </section>
  );
}
