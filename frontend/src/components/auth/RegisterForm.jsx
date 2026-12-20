import { useState } from 'react';
import { Mail, Lock, User as UserIcon, EyeOff, Eye, AlertCircle } from 'lucide-react';

export default function RegisterForm({ onSubmit, isLoading, error }) {
  const [formData, setFormData] = useState({
    firstName: '',
    lastName: '',
    email: '',
    password: '',
    confirmPassword: '',
  });
  const [showPassword, setShowPassword] = useState(false);
  const [validationErrors, setValidationErrors] = useState({});

  const validatePassword = (password) => {
    const errors = [];
    if (password.length < 8) errors.push('En az 8 karakter olmalıdır.');
    if (!/[A-Z]/.test(password)) errors.push('En az bir büyük harf içermelidir.');
    if (!/[a-z]/.test(password)) errors.push('En az bir küçük harf içermelidir.');
    if (!/[0-9]/.test(password)) errors.push('En az bir rakam içermelidir.');
    if (!/[!@#$%^&*(),.?":{}|<>]/.test(password)) errors.push('En az bir özel karakter içermelidir.');
    return errors;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (validationErrors[name]) {
      setValidationErrors((prev) => ({ ...prev, [name]: null }));
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    const newErrors = {};

    const pwdErrors = validatePassword(formData.password);
    if (pwdErrors.length > 0) {
      newErrors.password = pwdErrors;
    }

    if (formData.password !== formData.confirmPassword) {
      newErrors.confirmPassword = ['Şifreler birbiriyle eşleşmiyor.'];
    }

    if (Object.keys(newErrors).length > 0) {
      setValidationErrors(newErrors);
      return;
    }

    onSubmit({
      email: formData.email.trim(),
      password: formData.password,
      first_name: formData.firstName.trim(),
      last_name: formData.lastName.trim(),
    });
  };

  return (
    <div className="fade-slide-up">
      <form onSubmit={handleSubmit} className="flex flex-col gap-3.5">
        {error && (
          <div role="alert" className="p-3 bg-red-50 text-red-600 rounded-lg text-sm border border-red-100">
            {error}
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="reg-first-name" className="block text-xs font-bold text-stone-500 mb-2 uppercase tracking-widest">
              Ad
            </label>
            <div className="relative">
              <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-stone-400" />
              <input
                id="reg-first-name"
                name="firstName"
                type="text"
                value={formData.firstName}
                onChange={handleChange}
                className="w-full bg-stone-50 border border-stone-200 rounded-lg py-2.5 pl-10 pr-3 text-zinc-950 focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 transition-all"
                placeholder="Adınız"
                required
              />
            </div>
          </div>

          <div>
            <label htmlFor="reg-last-name" className="block text-xs font-bold text-stone-500 mb-2 uppercase tracking-widest">
              Soyad
            </label>
            <div className="relative">
              <UserIcon className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-stone-400" />
              <input
                id="reg-last-name"
                name="lastName"
                type="text"
                value={formData.lastName}
                onChange={handleChange}
                className="w-full bg-stone-50 border border-stone-200 rounded-lg py-2.5 pl-10 pr-3 text-zinc-950 focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 transition-all"
                placeholder="Soyadınız"
                required
              />
            </div>
          </div>
        </div>

        <div>
          <label htmlFor="reg-email" className="block text-xs font-bold text-stone-500 mb-2 uppercase tracking-widest">
            E-posta Adresi
          </label>
          <div className="relative">
            <Mail className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-stone-400" />
            <input
              id="reg-email"
              name="email"
              type="email"
              value={formData.email}
              onChange={handleChange}
              className="w-full bg-stone-50 border border-stone-200 rounded-lg py-2.5 pl-10 pr-4 text-zinc-950 focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 transition-all"
              placeholder="E-posta adresinizi girin"
              autoComplete="email"
              required
            />
          </div>
        </div>

        <div>
          <label htmlFor="reg-password" className="block text-xs font-bold text-stone-500 mb-2 uppercase tracking-widest">
            Şifre
          </label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-stone-400" />
            <input
              id="reg-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              value={formData.password}
              onChange={handleChange}
              className={`w-full bg-stone-50 border ${
                validationErrors.password
                  ? 'border-red-300 focus:border-red-500 focus:ring-red-500'
                  : 'border-stone-200 focus:border-emerald-600 focus:ring-emerald-600'
              } rounded-lg py-2.5 pl-10 pr-10 text-zinc-950 focus:outline-none focus:ring-1 transition-all`}
              placeholder="Güçlü bir şifre oluşturun"
              autoComplete="new-password"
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
          {validationErrors.password && (
            <ul className="mt-2 space-y-1" role="alert">
              {validationErrors.password.map((err, idx) => (
                <li key={idx} className="text-xs text-red-600 flex items-center gap-1.5">
                  <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                  {err}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div>
          <label htmlFor="reg-confirm-password" className="block text-xs font-bold text-stone-500 mb-2 uppercase tracking-widest">
            Şifre Tekrar
          </label>
          <div className="relative">
            <Lock className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-stone-400" />
            <input
              id="reg-confirm-password"
              name="confirmPassword"
              type={showPassword ? 'text' : 'password'}
              value={formData.confirmPassword}
              onChange={handleChange}
              className={`w-full bg-stone-50 border ${
                validationErrors.confirmPassword
                  ? 'border-red-300 focus:border-red-500 focus:ring-red-500'
                  : 'border-stone-200 focus:border-emerald-600 focus:ring-emerald-600'
              } rounded-lg py-2.5 pl-10 pr-10 text-zinc-950 focus:outline-none focus:ring-1 transition-all`}
              placeholder="Şifrenizi tekrar girin"
              autoComplete="new-password"
              required
            />
          </div>
          {validationErrors.confirmPassword && (
            <p role="alert" className="mt-1 text-xs text-red-600">
              {validationErrors.confirmPassword[0]}
            </p>
          )}
        </div>

        <button
          type="submit"
          disabled={isLoading}
          className="w-full bg-emerald-700 text-white rounded-[1.5rem] py-3 mt-2 text-base font-semibold hover:bg-emerald-800 active:scale-[0.98] transition-all shadow-[0_4px_14px_0_rgba(4,120,87,0.39)] disabled:opacity-70 disabled:active:scale-100"
        >
          {isLoading ? 'Kayıt Oluşturuluyor...' : 'Hesap Oluştur'}
        </button>
      </form>
    </div>
  );
}
