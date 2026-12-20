import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { ArrowRight, HeartPulse, Brain, Sparkles, ShieldCheck, Clock, Award, X, LogOut } from 'lucide-react';
import { useAuth } from '../context/useAuth';
import clinicMedicalImg from '../assets/clinic-medical.jpg';

const INFO_CONTENT = {
  kvkk: {
    title: 'KVKK Aydınlatma Metni',
    body: 'VitaCare Poliklinik olarak 6698 sayılı Kişisel Verilerin Korunması Kanunu (KVKK) kapsamında kişisel ve sağlık verileriniz yalnızca randevu yönetimi ve sağlık hizmetlerinin sunulması amacıyla güvenli biçimde işlenmekte ve saklanmaktadır.',
  },
  privacy: {
    title: 'Gizlilik Politikası',
    body: 'Oturum bilgileriniz HttpOnly güvenlik çerezleri ile korunur ve şifreleriniz Argon2id algoritmasıyla tek yönlü olarak şifrelenir. Verileriniz yetkisiz üçüncü taraflarla paylaşılmaz.',
  },
  contact: {
    title: 'İletişim Bilgileri',
    body: 'Adres: VitaCare Poliklinik Merkezi, Sağlık Bulvarı No: 24\nTelefon: +90 (212) 555 01 90\nE-posta: destek@vitacarepoliklinik.com\nÇalışma Saatleri: Pazartesi – Cumartesi, 09:00 – 17:00',
  },
};

const InfoModal = ({ activeKey, onClose }) => {
  if (!activeKey || !INFO_CONTENT[activeKey]) return null;
  const { title, body } = INFO_CONTENT[activeKey];

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4">
      <div className="bg-white rounded-2xl shadow-xl w-full max-w-lg overflow-hidden">
        <div className="flex items-center justify-between px-6 py-4 border-b border-stone-200">
          <h3 className="text-lg font-bold text-zinc-950">{title}</h3>
          <button
            type="button"
            onClick={onClose}
            aria-label="Kapat"
            className="p-1.5 rounded-lg text-stone-400 hover:text-zinc-950 hover:bg-stone-100 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>
        <div className="px-6 py-5 text-sm text-stone-600 whitespace-pre-line leading-relaxed">
          {body}
        </div>
        <div className="px-6 py-4 bg-stone-50 border-t border-stone-200 flex justify-end">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-sm font-semibold text-white bg-emerald-600 rounded-lg hover:bg-emerald-700 transition-colors"
          >
            Anladım
          </button>
        </div>
      </div>
    </div>
  );
};

const Navbar = () => {
  const { user, isAuthenticated, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = async () => {
    await logout();
    navigate('/');
  };

  const portalPath = user?.role === 'doctor' ? '/dashboard' : '/appointment';
  const portalLabel = user?.role === 'doctor' ? 'Doktor Paneli' : 'Randevularım';

  return (
    <nav className="sticky top-0 z-40 w-full bg-stone-50/90 backdrop-blur-md border-b border-stone-200">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 py-4 flex items-center justify-between gap-4">
        <Link to="/" className="text-xl font-bold text-zinc-950 tracking-tight">
          VitaCare Premium
        </Link>

        <div className="hidden md:flex items-center space-x-8">
          <a href="#hizmetlerimiz" className="text-stone-500 hover:text-emerald-600 transition-colors font-medium">
            Hizmetlerimiz
          </a>
          <a href="#hakkimizda" className="text-stone-500 hover:text-emerald-600 transition-colors font-medium">
            Hakkımızda
          </a>
        </div>

        <div className="flex items-center space-x-3 sm:space-x-5">
          {isAuthenticated ? (
            <>
              <Link
                to={portalPath}
                className="px-4 sm:px-5 py-2 rounded-[1.5rem] border border-emerald-600 text-emerald-700 font-medium hover:bg-emerald-50 transition-colors text-sm sm:text-base"
              >
                {portalLabel}
              </Link>
              <button
                type="button"
                onClick={handleLogout}
                className="inline-flex items-center gap-1.5 text-sm font-medium text-stone-500 hover:text-rose-600 transition-colors"
              >
                <LogOut className="w-4 h-4" />
                Çıkış Yap
              </button>
            </>
          ) : (
            <>
              <Link to="/login" className="text-stone-600 hover:text-emerald-600 transition-colors font-medium text-sm sm:text-base">
                Giriş Yap
              </Link>
              <Link
                to="/appointment"
                className="px-5 py-2.5 rounded-[1.5rem] border border-emerald-600 text-emerald-600 font-medium hover:bg-emerald-50 transition-colors text-center text-sm sm:text-base"
              >
                Randevu Al
              </Link>
            </>
          )}
        </div>
      </div>
    </nav>
  );
};

const Hero = () => {
  const { user } = useAuth();
  const ctaPath = user?.role === 'doctor' ? '/dashboard' : '/appointment';
  const ctaLabel = user?.role === 'doctor' ? 'Doktor Paneline Git' : 'Randevu Al';

  return (
    <section className="max-w-7xl mx-auto px-4 sm:px-6 py-12 lg:py-24 grid grid-cols-1 lg:grid-cols-2 gap-12 items-center">
      <div className="flex flex-col items-start space-y-6 sm:space-y-8">
        <div className="inline-flex items-center px-4 py-2 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold uppercase tracking-wider">
          PRESTİJLİ SAĞLIK ÇÖZÜMLERİ
        </div>

        <h1 className="text-4xl sm:text-5xl lg:text-6xl font-bold text-zinc-950 leading-tight tracking-tight">
          Sağlığınız İçin<br />
          Modern &amp; Profesyonel<br />
          Yaklaşım.
        </h1>

        <p className="text-base sm:text-lg text-stone-500 max-w-lg leading-relaxed">
          VitaCare Poliklinik&apos;te en ileri tıbbi teknolojileri, kişiselleştirilmiş hasta deneyimi ile harmanlıyoruz. Sağlığınız en değerli varlığınızdır.
        </p>

        <Link
          to={ctaPath}
          className="px-8 py-4 rounded-[1.5rem] bg-emerald-600 text-white font-medium hover:bg-emerald-700 transition-all shadow-[0_10px_25px_-5px_rgba(5,150,105,0.3)] hover:shadow-[0_15px_30px_-5px_rgba(5,150,105,0.4)] flex items-center gap-2 w-fit"
        >
          {ctaLabel}
          <ArrowRight className="w-5 h-5" />
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-4 h-[420px] sm:h-[560px]">
        <div className="flex flex-col gap-4 h-full">
          <div className="rounded-[24px] overflow-hidden h-[60%] w-full relative shadow-[0_10px_25px_-5px_rgba(15,23,42,0.08)]">
            <img
              src="https://images.unsplash.com/photo-1519494026892-80bbd2d6fd0d?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80"
              alt="Klinik Koridoru"
              className="absolute inset-0 w-full h-full object-cover"
            />
          </div>
          <div className="rounded-[24px] overflow-hidden h-[40%] w-full relative shadow-[0_10px_25px_-5px_rgba(15,23,42,0.08)]">
            <img
              src="https://images.unsplash.com/photo-1581594693702-fbdc51b2763b?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80"
              alt="Tıbbi Cihaz"
              className="absolute inset-0 w-full h-full object-cover"
            />
          </div>
        </div>
        <div className="rounded-[24px] overflow-hidden h-[90%] w-full relative shadow-[0_10px_25px_-5px_rgba(15,23,42,0.08)] mt-[10%]">
          <img
            src={clinicMedicalImg}
            alt="Modern Tıbbi Muayene Odası ve Stetoskop"
            className="absolute inset-0 w-full h-full object-cover"
          />
        </div>
      </div>
    </section>
  );
};

const ServiceCard = ({ icon: Icon, title, description }) => (
  <div className="bg-white p-8 rounded-[24px] shadow-[0_10px_25px_-5px_rgba(15,23,42,0.08)] hover:shadow-[0_15px_30px_-5px_rgba(15,23,42,0.12)] transition-shadow duration-300 group">
    <div className="w-14 h-14 rounded-full bg-emerald-50 flex items-center justify-center mb-6 group-hover:bg-emerald-100 transition-colors">
      <Icon className="w-7 h-7 text-emerald-600" />
    </div>
    <h3 className="text-xl font-bold text-zinc-950 mb-3">{title}</h3>
    <p className="text-stone-500 leading-relaxed">{description}</p>
  </div>
);

const Services = () => (
  <section className="max-w-7xl mx-auto px-4 sm:px-6 py-20" id="hizmetlerimiz">
    <div className="text-center mb-14">
      <h2 className="text-3xl lg:text-4xl font-bold text-zinc-950 mb-4">Ayrıcalıklı Hizmetlerimiz</h2>
      <p className="text-base sm:text-lg text-stone-500 max-w-2xl mx-auto">
        Size özel tasarlanmış alanlarda, alanında uzman hekimlerimizle kapsamlı sağlık hizmetleri sunuyoruz.
      </p>
    </div>

    <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
      <ServiceCard
        icon={HeartPulse}
        title="Kardiyoloji"
        description="Modern cihazlarla kalp sağlığınızı güvence altına alan detaylı tetkik ve tedavi yöntemleri."
      />
      <ServiceCard
        icon={Brain}
        title="Nöroloji"
        description="Sinir sistemi rahatsızlıklarında uzman kadromuzla erken teşhis ve etkili tedavi süreçleri."
      />
      <ServiceCard
        icon={Sparkles}
        title="Dermatoloji"
        description="Cilt sağlığınız ve estetiğiniz için en yenilikçi tıbbi yaklaşımlar ve profesyonel bakım."
      />
    </div>
  </section>
);

const About = () => (
  <section className="max-w-7xl mx-auto px-4 sm:px-6 py-16 border-t border-stone-200/80" id="hakkimizda">
    <div className="grid grid-cols-1 lg:grid-cols-2 gap-10 items-center">
      <div className="space-y-4">
        <span className="text-xs font-bold uppercase tracking-widest text-emerald-700">Hakkımızda</span>
        <h2 className="text-3xl font-bold text-zinc-950">Dijital ve Güvenli Poliklinik Deneyimi</h2>
        <p className="text-stone-600 leading-relaxed">
          VitaCare Poliklinik, hastaların uzman hekimlerle hızlı ve çakışmasız şekilde randevu planlayabilmesi,
          hekimlerin ise günlük klinik akışını tek panelden verimli biçimde yönetebilmesi için tasarlanmıştır.
        </p>
      </div>
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="bg-white p-5 rounded-2xl border border-stone-200/70">
          <Clock className="w-6 h-6 text-emerald-600 mb-3" />
          <h3 className="font-bold text-zinc-950 text-sm mb-1">Anlık Müsaitlik</h3>
          <p className="text-xs text-stone-500">Hekimlerin gerçek zamanlı boş saatlerini görerek randevu alın.</p>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-stone-200/70">
          <ShieldCheck className="w-6 h-6 text-emerald-600 mb-3" />
          <h3 className="font-bold text-zinc-950 text-sm mb-1">Veri Güvenliği</h3>
          <p className="text-xs text-stone-500">Rol bazlı yetkilendirme ve güvenli oturum koruması.</p>
        </div>
        <div className="bg-white p-5 rounded-2xl border border-stone-200/70">
          <Award className="w-6 h-6 text-emerald-600 mb-3" />
          <h3 className="font-bold text-zinc-950 text-sm mb-1">Uzman Kadro</h3>
          <p className="text-xs text-stone-500">Farklı branşlarda deneyimli hekimlerle kesintisiz takip.</p>
        </div>
      </div>
    </div>
  </section>
);

const Footer = ({ onOpenInfo }) => (
  <footer className="w-full bg-stone-50 py-8 border-t border-stone-200 mt-12">
    <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col md:flex-row justify-between items-center gap-4">
      <div className="text-stone-600 text-sm font-medium">
        © {new Date().getFullYear()} VitaCare Poliklinik. Prestijli Sağlık Çözümleri.
      </div>
      <div className="flex flex-wrap items-center justify-center gap-6 text-sm text-stone-500">
        <button type="button" onClick={() => onOpenInfo('kvkk')} className="hover:text-emerald-600 transition-colors">
          KVKK Aydınlatma
        </button>
        <button type="button" onClick={() => onOpenInfo('privacy')} className="hover:text-emerald-600 transition-colors">
          Gizlilik Politikası
        </button>
        <button type="button" onClick={() => onOpenInfo('contact')} className="hover:text-emerald-600 transition-colors">
          İletişim
        </button>
      </div>
    </div>
  </footer>
);

export default function LandingPage() {
  const [activeInfoModal, setActiveInfoModal] = useState(null);

  return (
    <div className="min-h-screen bg-stone-50 font-sans selection:bg-emerald-200 selection:text-emerald-900">
      <Navbar />
      <main>
        <Hero />
        <Services />
        <About />
      </main>
      <Footer onOpenInfo={setActiveInfoModal} />
      <InfoModal activeKey={activeInfoModal} onClose={() => setActiveInfoModal(null)} />
    </div>
  );
}
