import { useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft, X } from 'lucide-react';

export default function AuthLayout({ children }) {
  const [showSupport, setShowSupport] = useState(false);

  return (
    <div className="bg-surface text-on-surface min-h-screen flex items-center justify-center font-body-md antialiased p-4 relative overflow-hidden">
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden -z-10 pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-secondary-container/20 blur-3xl" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] rounded-full bg-primary-fixed/20 blur-3xl" />
      </div>

      <div className="w-full max-w-[400px] z-10">
        <div className="mb-4">
          <Link
            to="/"
            className="inline-flex items-center text-xs font-semibold text-stone-500 hover:text-emerald-700 transition-colors"
          >
            <ChevronLeft className="w-4 h-4 mr-1" />
            Ana Sayfaya Dön
          </Link>
        </div>

        <div className="text-center mb-6">
          <h1 className="text-3xl font-bold text-zinc-950 mb-1">VitaCare Premium</h1>
          <p className="text-sm text-stone-500">Hasta ve Hekim Portalı</p>
        </div>

        <div className="bg-white/95 backdrop-blur-md border border-stone-200/70 shadow-[0_10px_25px_-5px_rgba(15,23,42,0.08)] rounded-[24px] p-6">
          {children}
        </div>

        <p className="text-center text-xs text-stone-500 mt-6">
          Hesabınıza erişimde sorun mu yaşıyorsunuz?{' '}
          <button
            type="button"
            onClick={() => setShowSupport(true)}
            className="text-emerald-700 font-semibold hover:underline"
          >
            Destek ile İletişime Geçin
          </button>
        </p>
      </div>

      {showSupport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden">
            <div className="flex items-center justify-between px-6 py-4 border-b border-stone-200">
              <h2 className="text-base font-bold text-zinc-950">Poliklinik Destek</h2>
              <button
                type="button"
                onClick={() => setShowSupport(false)}
                aria-label="Kapat"
                className="p-1 rounded-md text-stone-400 hover:text-zinc-950 hover:bg-stone-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="px-6 py-5 text-sm text-stone-600 space-y-2">
              <p>Hesap erişimi veya şifre desteği için klinik danışma hattımızla iletişime geçebilirsiniz:</p>
              <p className="font-semibold text-zinc-900">E-posta: destek@vitacarepoliklinik.com</p>
              <p className="font-semibold text-zinc-900">Telefon: +90 (212) 555 01 90</p>
              <p className="text-xs text-stone-500">Çalışma Saatleri: Pazartesi – Cumartesi, 09:00 – 17:00</p>
            </div>
            <div className="px-6 py-3 bg-stone-50 border-t border-stone-200 flex justify-end">
              <button
                type="button"
                onClick={() => setShowSupport(false)}
                className="px-4 py-2 text-sm font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800"
              >
                Tamam
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
