import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import AuthLayout from '../components/auth/AuthLayout';
import AuthTabs from '../components/auth/AuthTabs';
import LoginForm from '../components/auth/LoginForm';
import RegisterForm from '../components/auth/RegisterForm';
import { useAuth } from '../context/useAuth';
import { extractApiError } from '../api/client';

export default function AuthPage() {
  const [activeTab, setActiveTab] = useState('login');
  const [isLoading, setIsLoading] = useState(false);
  const [error, setError] = useState(null);
  const [successMsg, setSuccessMsg] = useState(null);
  const navigate = useNavigate();
  const { user, isAuthenticated, login, register } = useAuth();

  useEffect(() => {
    if (isAuthenticated && user) {
      navigate(user.role === 'doctor' ? '/dashboard' : '/appointment', { replace: true });
    }
  }, [isAuthenticated, user, navigate]);

  const handleLogin = async (credentials) => {
    setIsLoading(true);
    setError(null);
    setSuccessMsg(null);
    try {
      const loggedInUser = await login(credentials);
      setSuccessMsg('Giriş başarılı! Yönlendiriliyorsunuz...');
      navigate(loggedInUser?.role === 'doctor' ? '/dashboard' : '/appointment', { replace: true });
    } catch (err) {
      setError(extractApiError(err, 'Giriş yapılamadı. Lütfen bilgilerinizi kontrol edin.'));
    } finally {
      setIsLoading(false);
    }
  };

  const handleRegister = async (data) => {
    setIsLoading(true);
    setError(null);
    setSuccessMsg(null);
    try {
      await register(data);
      setSuccessMsg('Kayıt başarılı! Yönlendiriliyorsunuz...');
      navigate('/appointment', { replace: true });
    } catch (err) {
      setError(extractApiError(err, 'Kayıt işlemi başarısız oldu. Lütfen tekrar deneyin.'));
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <AuthLayout>
      <AuthTabs
        activeTab={activeTab}
        setActiveTab={(tab) => {
          setActiveTab(tab);
          setError(null);
          setSuccessMsg(null);
        }}
      />

      {successMsg && (
        <div
          role="status"
          className="mb-4 p-3 bg-emerald-50 text-emerald-700 rounded-lg text-sm border border-emerald-200"
        >
          {successMsg}
        </div>
      )}

      {activeTab === 'login' ? (
        <LoginForm onSubmit={handleLogin} isLoading={isLoading} error={error} />
      ) : (
        <RegisterForm onSubmit={handleRegister} isLoading={isLoading} error={error} />
      )}
    </AuthLayout>
  );
}
