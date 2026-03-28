import { Link } from 'react-router-dom';
import { GraduationCap } from 'lucide-react';

export function Footer() {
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
              Платформа для получения образовательных грантов. 
              Прозрачный и удобный процесс подачи заявок.
            </p>
          </div>

          {/* Links */}
          <div>
            <h4 className="mb-4 text-sm font-semibold uppercase tracking-wider text-surface-500">
              Абитуриентам
            </h4>
            <ul className="space-y-3 text-sm">
              <li><Link to="/catalog" className="transition-colors hover:text-white">Каталог программ</Link></li>
              <li><Link to="/check-status" className="transition-colors hover:text-white">Проверить статус</Link></li>
              <li><Link to="/register" className="transition-colors hover:text-white">Подать заявку</Link></li>
            </ul>
          </div>

          <div>
            <h4 className="mb-4 text-sm font-semibold uppercase tracking-wider text-surface-500">
              Информация
            </h4>
            <ul className="space-y-3 text-sm">
              <li><a href="#" className="transition-colors hover:text-white">О программе</a></li>
              <li><a href="#" className="transition-colors hover:text-white">Правила и требования</a></li>
              <li><a href="#" className="transition-colors hover:text-white">FAQ</a></li>
            </ul>
          </div>

          <div>
            <h4 className="mb-4 text-sm font-semibold uppercase tracking-wider text-surface-500">
              Контакты
            </h4>
            <ul className="space-y-3 text-sm">
              <li>info@zharqyn-bolashaq.kz</li>
              <li>+7 (7172) 00-00-00</li>
              <li>г. Астана, Казахстан</li>
            </ul>
          </div>
        </div>

        <div className="mt-10 border-t border-surface-700/50 pt-8 text-center text-xs text-surface-500">
          © {new Date().getFullYear()} Zharqyn Bolashaq. Все права защищены.
        </div>
      </div>
    </footer>
  );
}
