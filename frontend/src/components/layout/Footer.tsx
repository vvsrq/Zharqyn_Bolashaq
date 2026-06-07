import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { GraduationCap } from 'lucide-react';

export function Footer() {
  const { t } = useTranslation();
  return (
    <footer className="border-t border-surface-200 bg-surface-900 text-surface-300">
      <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
        <div className="grid gap-8 md:grid-cols-4">
          {/* Brand */}
          <div className="md:col-span-1">
            <div className="flex items-center gap-3">
              <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-gradient-to-br from-brand-500 to-brand-700">
                <GraduationCap className="h-5 w-5 text-white" />
              </div>
              <div>
                <span className="font-display text-lg text-white">Zharqyn</span>
                <span className="ml-1 font-display text-lg text-gold-400">Bolashaq</span>
              </div>
            </div>
            <p className="mt-4 text-sm leading-relaxed text-surface-400">
              {t('footer.tagline')}
            </p>
          </div>

          {/* Links */}
          <div>
            <h4 className="mb-4 text-sm font-semibold uppercase tracking-wider text-surface-500">
              {t('footer.applicants')}
            </h4>
            <ul className="space-y-3 text-sm">
              <li><Link to="/catalog" className="transition-colors hover:text-white">{t('footer.catalog')}</Link></li>
              <li><Link to="/check-status" className="transition-colors hover:text-white">{t('footer.checkStatus')}</Link></li>
              <li><Link to="/register" className="transition-colors hover:text-white">{t('footer.apply')}</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="mb-4 text-sm font-semibold uppercase tracking-wider text-surface-500">
              {t('footer.information')}
            </h4>
            <ul className="space-y-3 text-sm">
              <li><a href="#" className="transition-colors hover:text-white">{t('footer.about')}</a></li>
              <li><a href="#" className="transition-colors hover:text-white">{t('footer.rules')}</a></li>
              <li><a href="#" className="transition-colors hover:text-white">{t('footer.faq')}</a></li>
            </ul>
          </div>

          <div>
            <h4 className="mb-4 text-sm font-semibold uppercase tracking-wider text-surface-500">
              {t('footer.contacts')}
            </h4>
            <ul className="space-y-3 text-sm">
              <li>info@zharqyn-bolashaq.kz</li>
              <li>+7 (7172) 00-00-00</li>
              <li>{t('footer.city')}</li>
            </ul>
          </div>
        </div>

        <div className="mt-10 border-t border-surface-700/50 pt-8 text-center text-xs text-surface-500">
          © {new Date().getFullYear()} Zharqyn Bolashaq. {t('footer.rightsReserved')}
        </div>
      </div>
    </footer>
  );
}
