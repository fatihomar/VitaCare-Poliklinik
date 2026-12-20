import { useMemo, useState } from 'react';
import {
  MagnifyingGlassIcon,
  BellIcon,
  ChevronDownIcon,
  Bars3Icon,
  ArrowRightOnRectangleIcon,
  Cog6ToothIcon,
} from '@heroicons/react/24/outline';

const Header = ({
  user,
  searchQuery,
  onSearchChange,
  pendingAppointments = [],
  onSelectPendingNotification,
  onOpenSettings,
  onLogout,
  onOpenMobileSidebar,
}) => {
  const [showNotifications, setShowNotifications] = useState(false);
  const [showProfileMenu, setShowProfileMenu] = useState(false);

  const formattedToday = useMemo(
    () =>
      new Intl.DateTimeFormat('tr-TR', {
        weekday: 'short',
        day: 'numeric',
        month: 'long',
        year: 'numeric',
      }).format(new Date()),
    []
  );

  const doctorName = user?.full_name
    ? user.full_name.toLowerCase().startsWith('dr.')
      ? user.full_name
      : `Dr. ${user.full_name}`
    : 'Hekim';
  const specialty = user?.specialty_polyclinic || 'Poliklinik';
  const initials = (user?.full_name || 'DR')
    .split(' ')
    .filter(Boolean)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  return (
    <header className="h-20 bg-white border-b border-slate-200 flex items-center justify-between px-4 sm:px-8 shadow-sm z-20 sticky top-0 gap-3">
      <div className="flex items-center gap-3 flex-1 max-w-xl">
        <button
          type="button"
          onClick={onOpenMobileSidebar}
          aria-label="Menüyü aç"
          className="lg:hidden p-2 rounded-lg text-slate-500 hover:bg-slate-100"
        >
          <Bars3Icon className="w-6 h-6" />
        </button>

        <div className="relative group flex-1">
          <MagnifyingGlassIcon className="absolute left-3.5 top-1/2 -translate-y-1/2 w-5 h-5 text-slate-400 group-focus-within:text-emerald-600 transition-colors" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => onSearchChange(e.target.value)}
            placeholder="Hasta adı, bölüm veya notlarda ara..."
            aria-label="Randevu ara"
            className="w-full pl-11 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-600 focus:bg-white transition-all shadow-sm"
          />
        </div>
      </div>

      <div className="flex items-center gap-3 sm:gap-5 ml-2">
        <div className="hidden lg:flex flex-col text-right mr-1">
          <span className="text-sm font-semibold text-slate-700">Bugün</span>
          <span className="text-xs text-slate-500">{formattedToday}</span>
        </div>

        {/* Notifications */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setShowNotifications((prev) => !prev);
              setShowProfileMenu(false);
            }}
            aria-label="Bildirimler"
            className="relative p-2 text-slate-500 hover:text-emerald-700 hover:bg-emerald-50 rounded-full transition-colors"
          >
            {pendingAppointments.length > 0 && (
              <span className="absolute top-1 right-1 w-2.5 h-2.5 bg-rose-500 rounded-full border-2 border-white" />
            )}
            <BellIcon className="w-6 h-6" />
          </button>

          {showNotifications && (
            <div className="absolute right-0 mt-2 w-72 bg-white rounded-xl shadow-lg border border-slate-200 overflow-hidden z-30">
              <div className="px-4 py-3 border-b border-slate-100 flex items-center justify-between">
                <span className="text-sm font-bold text-slate-800">Bekleyen Talepler</span>
                <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-amber-100 text-amber-800">
                  {pendingAppointments.length}
                </span>
              </div>
              {pendingAppointments.length === 0 ? (
                <div className="p-4 text-xs text-slate-500 text-center">
                  Onay bekleyen randevu bulunmuyor.
                </div>
              ) : (
                <div className="max-h-60 overflow-y-auto divide-y divide-slate-100">
                  {pendingAppointments.slice(0, 5).map((appt) => (
                    <button
                      key={appt.id}
                      type="button"
                      onClick={() => {
                        setShowNotifications(false);
                        onSelectPendingNotification();
                      }}
                      className="w-full text-left px-4 py-3 hover:bg-slate-50 transition-colors"
                    >
                      <p className="text-sm font-semibold text-slate-800 truncate">{appt.patient_name}</p>
                      <p className="text-xs text-slate-500">
                        {appt.appointment_date} • {appt.appointment_time?.slice(0, 5)} ({appt.category})
                      </p>
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}
        </div>

        <div className="w-px h-8 bg-slate-200 hidden sm:block" />

        {/* Profile Dropdown */}
        <div className="relative">
          <button
            type="button"
            onClick={() => {
              setShowProfileMenu((prev) => !prev);
              setShowNotifications(false);
            }}
            className="flex items-center gap-2.5 hover:opacity-85 transition-opacity focus:outline-none"
          >
            <div className="w-10 h-10 rounded-full bg-emerald-100 text-emerald-800 font-bold text-sm flex items-center justify-center border border-emerald-200">
              {initials}
            </div>
            <div className="hidden sm:block text-left">
              <p className="text-sm font-bold text-slate-800 leading-tight">{doctorName}</p>
              <p className="text-xs text-slate-500">{specialty}</p>
            </div>
            <ChevronDownIcon className="w-4 h-4 text-slate-400" />
          </button>

          {showProfileMenu && (
            <div className="absolute right-0 mt-2 w-56 bg-white rounded-xl shadow-lg border border-slate-200 overflow-hidden z-30">
              <div className="px-4 py-3 border-b border-slate-100">
                <p className="text-sm font-bold text-slate-800 truncate">{doctorName}</p>
                <p className="text-xs text-slate-500 truncate">{user?.email}</p>
              </div>
              <div className="py-1">
                <button
                  type="button"
                  onClick={() => {
                    setShowProfileMenu(false);
                    onOpenSettings();
                  }}
                  className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-slate-700 hover:bg-slate-50"
                >
                  <Cog6ToothIcon className="w-4 h-4 text-slate-400" />
                  Hesap Ayarları
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowProfileMenu(false);
                    onLogout();
                  }}
                  className="w-full flex items-center gap-2 px-4 py-2.5 text-sm text-rose-600 hover:bg-rose-50"
                >
                  <ArrowRightOnRectangleIcon className="w-4 h-4" />
                  Çıkış Yap
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </header>
  );
};

export default Header;
