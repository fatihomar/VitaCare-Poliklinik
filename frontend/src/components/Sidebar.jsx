import {
  HomeIcon,
  CalendarIcon,
  UserGroupIcon,
  Cog6ToothIcon,
  PlusCircleIcon,
  ArrowRightOnRectangleIcon,
  XMarkIcon,
} from '@heroicons/react/24/outline';

const NAVIGATION_ITEMS = [
  { id: 'overview', name: 'Genel Bakış', icon: HomeIcon },
  { id: 'appointments', name: 'Randevular', icon: CalendarIcon },
  { id: 'patients', name: 'Hastalar', icon: UserGroupIcon },
  { id: 'settings', name: 'Ayarlar', icon: Cog6ToothIcon },
];

const Sidebar = ({ user, activeSection, onSelectSection, onLogout, isMobileOpen, onCloseMobile }) => {
  const doctorName = user?.full_name
    ? user.full_name.toLowerCase().startsWith('dr.')
      ? user.full_name
      : `Dr. ${user.full_name}`
    : 'Hekim';
  const specialty = user?.specialty_polyclinic || 'Poliklinik Hekimi';
  const initials = (user?.full_name || 'DR')
    .split(' ')
    .filter(Boolean)
    .map((p) => p[0])
    .join('')
    .slice(0, 2)
    .toUpperCase();

  const handleNavClick = (sectionId) => {
    onSelectSection(sectionId);
    if (onCloseMobile) onCloseMobile();
  };

  return (
    <>
      {isMobileOpen && (
        <div
          className="fixed inset-0 bg-slate-900/50 z-30 lg:hidden"
          onClick={onCloseMobile}
        />
      )}
      <aside
        className={`fixed inset-y-0 left-0 lg:static w-64 bg-slate-900 border-r border-slate-800 flex flex-col h-full shadow-xl z-40 transform transition-transform duration-200 ${
          isMobileOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        <div className="h-20 flex items-center justify-between px-6 border-b border-slate-800/50">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-emerald-500 rounded-xl flex items-center justify-center text-slate-900 shadow-lg shadow-emerald-500/20">
              <PlusCircleIcon className="w-7 h-7" />
            </div>
            <div className="flex flex-col">
              <span className="text-lg font-bold text-white tracking-wide">VitaCare</span>
              <span className="text-xs text-emerald-400 font-medium tracking-widest uppercase">
                Poliklinik
              </span>
            </div>
          </div>
          <button
            type="button"
            onClick={onCloseMobile}
            aria-label="Menüyü kapat"
            className="lg:hidden p-1.5 text-slate-400 hover:text-white rounded-lg"
          >
            <XMarkIcon className="w-5 h-5" />
          </button>
        </div>

        <nav className="flex-1 px-4 py-6 space-y-2 overflow-y-auto" aria-label="Doktor Paneli Menüsü">
          {NAVIGATION_ITEMS.map((item) => {
            const isCurrent = activeSection === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => handleNavClick(item.id)}
                className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 text-left ${
                  isCurrent
                    ? 'bg-emerald-500/15 text-emerald-400 font-semibold border border-emerald-500/25'
                    : 'text-slate-400 hover:bg-slate-800/60 hover:text-slate-200'
                }`}
              >
                <item.icon className={`w-5 h-5 ${isCurrent ? 'text-emerald-400' : 'text-slate-500'}`} />
                {item.name}
              </button>
            );
          })}
        </nav>

        <div className="p-4 border-t border-slate-800/50 space-y-3">
          <div className="flex items-center gap-3 px-3 py-2.5 rounded-xl bg-slate-800/40">
            <div className="w-10 h-10 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center justify-center font-bold text-sm shrink-0">
              {initials}
            </div>
            <div className="flex-1 min-w-0">
              <p className="text-sm font-semibold text-slate-200 truncate">{doctorName}</p>
              <p className="text-xs text-slate-400 truncate">{specialty}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={onLogout}
            className="w-full flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl text-sm font-semibold text-rose-300 bg-rose-500/10 hover:bg-rose-500/20 border border-rose-500/20 transition-colors"
          >
            <ArrowRightOnRectangleIcon className="w-5 h-5" />
            Çıkış Yap
          </button>
        </div>
      </aside>
    </>
  );
};

export default Sidebar;
