import { useState } from 'react';

import {
  ChartNoAxesCombined,
  ClipboardList,
  Home,
  Sprout,
  UserCircle,
  FileBarChart2,
  Wrench,
} from 'lucide-react';

export default function MobileNavbar({ page, onNavigate }) {
  const [isReportsOpen, setIsReportsOpen] = useState(false);

  const isMaintenance = page.startsWith('maintenance-');

  const isReports =
    page === 'reports' || page === 'maintenance-reports';

  const reportItems = [
    {
      id: 'reports',
      label: 'Laporan Panen',
      icon: FileBarChart2,
      active: page === 'reports',
    },
    {
      id: 'maintenance-reports',
      label: 'Laporan Perawatan',
      icon: Wrench,
      active: page === 'maintenance-reports',
    },
  ];

  const items = [
    {
      id: 'dashboard',
      label: 'Home',
      icon: Home,
      active: page === 'dashboard',
      onClick: () => onNavigate('dashboard'),
    },
    {
      id: 'records',
      label: 'Panen',
      icon: ClipboardList,
      active: page === 'records',
      onClick: () => onNavigate('records'),
    },
    {
      id: 'maintenance-dashboard',
      label: 'Perawatan',
      icon: Sprout,
      active:
        isMaintenance && page !== 'maintenance-reports',
      onClick: () => onNavigate('maintenance-dashboard'),
    },
    {
      id: 'reports',
      label: 'Laporan',
      icon: ChartNoAxesCombined,
      active: isReports,
      onClick: () => setIsReportsOpen((prev) => !prev),
    },
    {
      id: 'profile',
      label: 'Profil',
      icon: UserCircle,
      active: page === 'profile',
      onClick: () => onNavigate('profile'),
    },
  ];

  const handleReportNavigate = (targetPage) => {
    onNavigate(targetPage);
    setIsReportsOpen(false);
  };

  return (
    <nav
      className="mobile-bottom-nav"
      aria-label="Navigasi utama mobile"
    >
      {/* Submenu laporan */}
      {isReportsOpen && (
        <>
          <button
            type="button"
            className="mobile-nav-overlay"
            aria-label="Tutup submenu laporan"
            onClick={() => setIsReportsOpen(false)}
          />

          <div className="mobile-report-popup">
            {reportItems.map((item) => {
              const Icon = item.icon;

              return (
                <button
                  key={item.id}
                  type="button"
                  className={`mobile-report-item ${
                    item.active ? 'active' : ''
                  }`}
                  onClick={() =>
                    handleReportNavigate(item.id)
                  }
                >
                  <span className="mobile-report-icon">
                    <Icon size={19} />
                  </span>

                  <span className="mobile-report-label">
                    {item.label}
                  </span>
                </button>
              );
            })}
          </div>
        </>
      )}

      {/* Navigasi utama */}
      {items.map((item) => {
        const Icon = item.icon;

        return (
          <button
            key={item.id}
            type="button"
            className={`mobile-nav-item ${
              item.active ? 'active' : ''
            } ${
              item.id === 'reports' && isReportsOpen
                ? 'open'
                : ''
            }`}
            aria-expanded={
              item.id === 'reports'
                ? isReportsOpen
                : undefined
            }
            onClick={item.onClick}
          >
            <span className="mobile-nav-icon">
              <Icon size={19} />
            </span>

            <span>{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
}