import { useState } from 'react';
import { Mail, Lock, EyeOff, Eye, Info } from 'lucide-react';

export default function LoginForm({ onSubmit, isLoading, error: propError }) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showForgotInfo, setShowForgotInfo] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    onSubmit({ email: email.trim(), password });
  };

  return (
    <div className="fade-slide-up">
      <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
        {propError && (
          <div role="alert" className="p-3 bg-red-50 text-red-600 rounded-lg text-sm border border-red-100">
            {propError}
          </div>
        )}

        <div>
          <label
            htmlFor="login-email"
            className="block text-xs font-bold text-stone-500 mb-2 uppercase tracking-widest"
          >
            E-posta Adresi
          </label>
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-stone-400" />
            <input
              id="login-email"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full bg-stone-50 border border-stone-200 rounded-lg py-2.5 pl-10 pr-4 text-zinc-950 focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 transition-all"
              placeholder="E-posta adresinizi girin"
              autoComplete="email"
              required
            />
          </div>
        </div>

        <div>
          <div className="flex justify-between items-center mb-2">
            <label
              htmlFor="login-password"
              className="block text-xs font-bold text-stone-500 uppercase tracking-widest"
            >
              Şifre
            </label>
            <button
              type="button"
              onClick={() => setShowForgotInfo((prev) => !prev)}
              className="text-xs font-medium text-emerald-700 hover:underline"
            >
              Şifremi Unuttum
            </button>
          </div>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-stone-400" />
            <input
              id="login-password"
              type={showPassword ? 'text' : 'password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full bg-stone-50 border border-stone-200 rounded-lg py-2.5 pl-10 pr-10 text-zinc-950 focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 transition-all"
              placeholder="Şifrenizi girin"
              autoComplete="current-password"
              required
            />
            <button
              type="button"
              onClick={() => setShowPassword(!showPassword)}
              aria-label={showPassword ? 'Şifreyi gizle' : 'Şifreyi göster'}
              className="absolute right-3 top-1/2 -translate-y-1/2 text-stone-400 hover:text-zinc-950 transition-colors"
            >
              {showPassword ? <Eye className="w-5 h-5" /> : <EyeOff className="w-5 h-5" />}
            </button>
          </div>
        </div>

        {showForgotInfo && (
          <div className="p-3 rounded-lg bg-amber-50 border border-amber-200 text-xs text-amber-900 flex items-start gap-2">
            <Info className="w-4 h-4 shrink-0 mt-0.5 text-amber-700" />
            <span>
              Şifre sıfırlama işlemi için lütfen <strong>destek@vitacarepoliklinik.com</strong> adresine
              veya <strong>+90 (212) 555 01 90</strong> danışma hattına başvurun.
            </span>
          </div>
        )}

        <button
          type="submit"
          disabled={isLoading}
          className="w-full bg-emerald-700 text-white rounded-[1.5rem] py-3 mt-2 text-base font-semibold hover:bg-emerald-800 active:scale-[0.98] transition-all shadow-[0_4px_14px_0_rgba(4,120,87,0.39)] disabled:opacity-70 disabled:active:scale-100"
        >
          {isLoading ? 'Giriş Yapılıyor...' : 'Portala Giriş Yap'}
        </button>
      </form>
    </div>
  );
}
