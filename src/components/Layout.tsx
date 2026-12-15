import React, { useEffect } from 'react';
import { NavLink, Outlet, useLocation } from 'react-router-dom';
import {
  BarChart3,
  CalendarClock,
  CheckCircle2,
  LayoutDashboard,
  Moon,
  PiggyBank,
  PlusCircle,
  Settings,
  Sun,
  Wallet,
} from 'lucide-react';
import { useFinance } from '../context/FinanceContext';

const NAV_ITEMS = [
  { to: '/', label: 'Обзор', shortLabel: 'Обзор', icon: LayoutDashboard, end: true },
  { to: '/add', label: 'Добавить операцию', shortLabel: 'Добавить', icon: PlusCircle, end: false },
  { to: '/analytics', label: 'Аналитика', shortLabel: 'Графики', icon: BarChart3, end: false },
  { to: '/goals', label: 'Цели и копилки', shortLabel: 'Цели', icon: PiggyBank, end: false },
  { to: '/calendar', label: 'Календарь платежей', shortLabel: 'Платежи', icon: CalendarClock, end: false },
  { to: '/settings', label: 'Настройки', shortLabel: 'Настройки', icon: Settings, end: false },
];

export const Layout: React.FC = () => {
  const { theme, toggleTheme, settings, toasts } = useFinance();
  const location = useLocation();

  useEffect(() => {
    window.scrollTo({ top: 0, left: 0, behavior: 'auto' });
  }, [location.pathname]);

  return (
    <div className="app-shell">
      {/* Desktop Sidebar */}
      <aside className="sidebar" aria-label="Основная навигация">
        <div className="brand">
          <div className="brand-mark" aria-hidden="true">
            <Wallet size={20} />
          </div>
          <div>
            <div className="brand-title">FinFlow</div>
            <div className="brand-sub">Личные финансы</div>
          </div>
        </div>

        <nav className="nav-list">
          {NAV_ITEMS.map(({ to, label, icon: Icon, end }) => (
            <NavLink
              key={to}
              to={to}
              end={end}
              className={({ isActive }) => `nav-item ${isActive ? 'active' : ''}`}
            >
              <Icon size={19} strokeWidth={2.1} aria-hidden="true" />
              <span>{label}</span>
            </NavLink>
          ))}
        </nav>

        <div className="sidebar-footer">
          <button
            type="button"
            className="btn btn-secondary"
            onClick={toggleTheme}
            style={{ width: '100%', justifyContent: 'space-between' }}
          >
            <span style={{ display: 'inline-flex', alignItems: 'center', gap: 8 }}>
              {theme === 'light' ? <Moon size={16} /> : <Sun size={16} />}
              {theme === 'light' ? 'Тёмная тема' : 'Светлая тема'}
            </span>
            <span className="badge badge-muted mono-code">{settings.currency}</span>
          </button>
        </div>
      </aside>

      {/* Mobile Top Bar */}
      <header className="mobile-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          <div className="brand-mark" style={{ width: 32, height: 32, borderRadius: 10 }}>
            <Wallet size={17} />
          </div>
          <div>
            <div className="brand-title" style={{ fontSize: '1rem' }}>
              FinFlow
            </div>
          </div>
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <span className="badge badge-muted mono-code">{settings.currency}</span>
          <button
            type="button"
            className="btn btn-secondary btn-icon"
            onClick={toggleTheme}
            aria-label="Переключить тему"
          >
            {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
          </button>
        </div>
      </header>

      {/* Page Body */}
      <main className="main-content">
        <div key={location.pathname} className="page-container">
          <Outlet />
        </div>
      </main>

      {/* Mobile Bottom Navigation */}
      <nav className="mobile-bottom-nav" aria-label="Мобильная навигация">
        {NAV_ITEMS.map(({ to, shortLabel, icon: Icon, end }) => (
          <NavLink
            key={to}
            to={to}
            end={end}
            className={({ isActive }) => `mobile-nav-link ${isActive ? 'active' : ''}`}
          >
            <Icon size={19} strokeWidth={2.1} aria-hidden="true" />
            <span>{shortLabel}</span>
          </NavLink>
        ))}
      </nav>

      {/* Toast Notifications */}
      <div className="toast-stack" role="status" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className="toast">
            <CheckCircle2 size={17} aria-hidden="true" style={{ flexShrink: 0 }} />
            <span style={{ flex: 1 }}>{t.message}</span>
            {t.actionLabel && t.onAction && (
              <button type="button" className="toast-action" onClick={t.onAction}>
                {t.actionLabel}
              </button>
            )}
          </div>
        ))}
      </div>
    </div>
  );
};
