'use client';

import { useEffect, useState, type ReactNode } from 'react';
import { BrandCupIcon, HamburgerIcon, LogoutIcon } from '@/components/Icons';
import { formatTodayLabel, getInitials } from '@/lib/format';
import type { PublicUser } from '@/lib/types';

export interface NavItem<V extends string = string> {
  id: V;
  label: string;
  icon: ReactNode;
  badge?: number;
}

interface AppShellProps<V extends string = string> {
  shellClass?: string;
  sidebarLabel?: string;
  navItems: NavItem<V>[];
  activeView: V;
  onSelectView: (view: V) => void;
  user: Pick<PublicUser, 'name' | 'role'> | null;
  roleLabel: string;
  pageTitle: string;
  pageSubtitle: string;
  onLogout: () => void;
  contentClassName?: string;
  toastMessage?: string;
  children: ReactNode;
}

export default function AppShell<V extends string>({
  shellClass = 'admin-shell',
  sidebarLabel = 'Menu utama',
  navItems,
  activeView,
  onSelectView,
  user,
  roleLabel,
  pageTitle,
  pageSubtitle,
  onLogout,
  contentClassName = 'content-area',
  toastMessage,
  children,
}: AppShellProps<V>) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const [todayLabel, setTodayLabel] = useState('');

  useEffect(() => {
    setTodayLabel(formatTodayLabel());
  }, []);

  const initials = getInitials(user?.name, 'KR');

  return (
    <div className={shellClass}>
      {mobileOpen && (
        <div
          className="sidebar-backdrop"
          onClick={() => setMobileOpen(false)}
        />
      )}

      <aside className={`sidebar ${mobileOpen ? 'open' : ''}`} aria-label={sidebarLabel}>
        <div>
          <div className="sidebar-brand">
            <div className="brand-logo" aria-hidden="true">
              <BrandCupIcon />
            </div>
            <div className="brand-meta">
              <span className="brand-title">Kopi Ruang</span>
              <span className="brand-sub">Sistem Pemesanan</span>
            </div>
          </div>

          <p className="nav-section-label">MENU UTAMA</p>
          <nav className="nav-list">
            {navItems.map((item) => (
              <button
                key={item.id}
                type="button"
                className={`nav-item ${activeView === item.id ? 'active' : ''}`}
                onClick={() => {
                  onSelectView(item.id);
                  setMobileOpen(false);
                }}
              >
                {item.icon}
                <span>{item.label}</span>
                {typeof item.badge === 'number' && item.badge > 0 && (
                  <span className="nav-badge">{item.badge}</span>
                )}
              </button>
            ))}
          </nav>
        </div>

        <div className="sidebar-footer">
          <div className="sidebar-profile">
            <div className="avatar-circle">{initials}</div>
            <div className="profile-info">
              <span className="profile-name">{user?.name || roleLabel}</span>
              <span className="profile-role">{roleLabel}</span>
            </div>
          </div>
          <button
            type="button"
            className="logout-icon-btn"
            title="Keluar"
            aria-label="Keluar dari sistem"
            onClick={onLogout}
          >
            <LogoutIcon />
          </button>
        </div>
      </aside>

      <div className="main-wrap">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu-btn"
              aria-label="Buka menu"
              onClick={() => setMobileOpen(true)}
            >
              <HamburgerIcon />
            </button>
            <div>
              <h1 className="page-title">{pageTitle}</h1>
              <p className="page-subtitle">{pageSubtitle}</p>
            </div>
          </div>
          <div className="topbar-right">
            <span className="topbar-date">{todayLabel}</span>
            <div className="avatar-circle">{initials}</div>
          </div>
        </header>

        <main className={contentClassName}>{children}</main>
      </div>

      {toastMessage && (
        <div className="toast" role="status" aria-live="polite">
          {toastMessage}
        </div>
      )}
    </div>
  );
}
