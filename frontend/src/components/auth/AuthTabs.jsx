export default function AuthTabs({ activeTab, setActiveTab }) {
  return (
    <div className="flex border-b border-stone-200 mb-5 pb-1.5 gap-3" role="tablist">
      <button
        type="button"
        role="tab"
        aria-selected={activeTab === 'login'}
        onClick={() => setActiveTab('login')}
        className={`flex-1 text-lg font-semibold pb-1.5 text-left transition-all ${
          activeTab === 'login'
            ? 'text-emerald-700 border-b-2 border-emerald-700'
            : 'text-stone-500 hover:text-zinc-950'
        }`}
      >
        Giriş Yap
      </button>
      <button
        type="button"
        role="tab"
        aria-selected={activeTab === 'register'}
        onClick={() => setActiveTab('register')}
        className={`flex-1 text-lg font-semibold pb-1.5 text-left transition-all ${
          activeTab === 'register'
            ? 'text-emerald-700 border-b-2 border-emerald-700'
            : 'text-stone-500 hover:text-zinc-950'
        }`}
      >
        Kayıt Ol
      </button>
    </div>
  );
}
