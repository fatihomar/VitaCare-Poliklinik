import { useCallback, useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import {
  Calendar,
  Clock,
  User,
  Stethoscope,
  ChevronLeft,
  CheckCircle2,
  AlertCircle,
  LogOut,
  FileText,
  XCircle,
  Eye,
  X,
} from 'lucide-react';
import apiClient, { extractApiError } from '../api/client';
import { useAuth } from '../context/useAuth';
import ConfirmationModal from '../components/ConfirmationModal';

const STATUS_LABELS = {
  Pending: { label: 'Bekliyor', classes: 'bg-amber-50 text-amber-700 border-amber-200' },
  Confirmed: { label: 'Onaylandı', classes: 'bg-emerald-50 text-emerald-700 border-emerald-200' },
  Cancelled: { label: 'İptal Edildi', classes: 'bg-rose-50 text-rose-700 border-rose-200' },
  Completed: { label: 'Tamamlandı', classes: 'bg-blue-50 text-blue-700 border-blue-200' },
};

const DEPARTMENTS = [
  'Dahiliye',
  'Kardiyoloji',
  'Nöroloji',
  'Dermatoloji',
  'Genel Kontrol',
];

function getTodayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export default function AppointmentPage() {
  const navigate = useNavigate();
  const { user, logout, updateProfile } = useAuth();
  const todayIso = useMemo(() => getTodayIso(), []);

  const [activeView, setActiveView] = useState('book');
  const [listFilter, setListFilter] = useState('all');

  // Booking form state
  const [doctors, setDoctors] = useState([]);
  const [doctorsLoading, setDoctorsLoading] = useState(true);
  const [doctorsError, setDoctorsError] = useState(null);

  const [formData, setFormData] = useState({
    category: '',
    doctor: '',
    date: '',
    time: '',
    notes: '',
  });

  // Available slots state
  const [slots, setSlots] = useState([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [slotsError, setSlotsError] = useState(null);

  // Submit state
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [error, setError] = useState(null);
  const [success, setSuccess] = useState(null);

  // Patient's own appointments
  const [myAppointments, setMyAppointments] = useState([]);
  const [myApptsLoading, setMyApptsLoading] = useState(true);
  const [myApptsError, setMyApptsError] = useState(null);
  const [cancelModal, setCancelModal] = useState({ isOpen: false, appointment: null });

  // Appointment detail & notes edit modal
  const [detailAppt, setDetailAppt] = useState(null);
  const [editNotes, setEditNotes] = useState('');
  const [savingNotes, setSavingNotes] = useState(false);
  const [notesMsg, setNotesMsg] = useState(null);
  const [notesError, setNotesError] = useState(null);

  // Profile edit state
  const [profileForm, setProfileForm] = useState({
    first_name: user?.first_name || '',
    last_name: user?.last_name || '',
  });
  const [savingProfile, setSavingProfile] = useState(false);
  const [profileMsg, setProfileMsg] = useState(null);
  const [profileError, setProfileError] = useState(null);

  useEffect(() => {
    setProfileForm({
      first_name: user?.first_name || '',
      last_name: user?.last_name || '',
    });
  }, [user]);

  const fetchDoctors = useCallback(async () => {
    setDoctorsLoading(true);
    setDoctorsError(null);
    try {
      const response = await apiClient.get('/accounts/doctors/');
      setDoctors(response.data || []);
    } catch (err) {
      setDoctorsError(extractApiError(err, 'Doktor listesi yüklenemedi.'));
    } finally {
      setDoctorsLoading(false);
    }
  }, []);

  const fetchMyAppointments = useCallback(async () => {
    setMyApptsLoading(true);
    setMyApptsError(null);
    try {
      const response = await apiClient.get('/appointments/');
      setMyAppointments(response.data || []);
    } catch (err) {
      setMyApptsError(extractApiError(err, 'Randevularınız yüklenemedi.'));
    } finally {
      setMyApptsLoading(false);
    }
  }, []);

  const fetchSlots = useCallback(async (doctorId, dateStr) => {
    if (!doctorId || !dateStr) {
      setSlots([]);
      setSlotsError(null);
      return;
    }
    setSlotsLoading(true);
    setSlotsError(null);
    try {
      const response = await apiClient.get('/appointments/available-slots/', {
        params: { doctor: doctorId, date: dateStr },
      });
      setSlots(response.data?.all_slots || []);
    } catch (err) {
      setSlots([]);
      setSlotsError(extractApiError(err, 'Müsait saatler yüklenemedi.'));
    } finally {
      setSlotsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDoctors();
    fetchMyAppointments();
  }, [fetchDoctors, fetchMyAppointments]);

  useEffect(() => {
    if (formData.doctor && formData.date) {
      fetchSlots(formData.doctor, formData.date);
    } else {
      setSlots([]);
      setSlotsError(null);
    }
  }, [formData.doctor, formData.date, fetchSlots]);

  const patientStats = useMemo(() => {
    const upcoming = myAppointments.filter(
      (a) =>
        (a.status === 'Pending' || a.status === 'Confirmed') &&
        a.appointment_date >= todayIso
    ).length;
    const past = myAppointments.filter(
      (a) =>
        a.status === 'Completed' ||
        (a.status !== 'Cancelled' && a.appointment_date < todayIso)
    ).length;
    const cancelled = myAppointments.filter((a) => a.status === 'Cancelled').length;
    return { upcoming, past, cancelled };
  }, [myAppointments, todayIso]);

  const filteredAppointments = useMemo(() => {
    if (listFilter === 'upcoming') {
      return myAppointments.filter(
        (a) =>
          (a.status === 'Pending' || a.status === 'Confirmed') &&
          a.appointment_date >= todayIso
      );
    }
    if (listFilter === 'past') {
      return myAppointments.filter(
        (a) =>
          a.status === 'Completed' ||
          (a.status !== 'Cancelled' && a.appointment_date < todayIso)
      );
    }
    if (listFilter === 'cancelled') {
      return myAppointments.filter((a) => a.status === 'Cancelled');
    }
    return myAppointments;
  }, [myAppointments, listFilter, todayIso]);

  const handleFieldChange = (e) => {
    const { name, value } = e.target;
    setError(null);
    setSuccess(null);
    setFormData((prev) => {
      const next = { ...prev, [name]: value };
      if (name === 'doctor' || name === 'date') {
        next.time = '';
      }
      return next;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (isSubmitting) return;

    if (!formData.doctor || !formData.date || !formData.time || !formData.category) {
      setError('Lütfen bölüm, doktor, tarih ve saat bilgilerinin tamamını seçin.');
      return;
    }

    setIsSubmitting(true);
    setError(null);
    setSuccess(null);

    try {
      const payload = {
        category: formData.category,
        doctor: Number(formData.doctor),
        appointment_date: formData.date,
        appointment_time: formData.time,
        notes: formData.notes.trim(),
      };

      const response = await apiClient.post('/appointments/', payload);
      if (response.status === 201) {
        setSuccess('Randevunuz başarıyla oluşturuldu!');
        setFormData((prev) => ({ ...prev, time: '', notes: '' }));
        await Promise.all([
          fetchSlots(payload.doctor, payload.appointment_date),
          fetchMyAppointments(),
        ]);
      }
    } catch (err) {
      setError(extractApiError(err, 'Randevu oluşturulurken bir hata oluştu.'));
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleCancelAppointment = async (appointmentId) => {
    try {
      const res = await apiClient.post(`/appointments/${appointmentId}/cancel/`);
      setMyAppointments((prev) =>
        prev.map((item) => (item.id === appointmentId ? res.data : item))
      );
      if (detailAppt?.id === appointmentId) {
        setDetailAppt(res.data);
      }
      if (formData.doctor && formData.date) {
        fetchSlots(formData.doctor, formData.date);
      }
    } catch (err) {
      setMyApptsError(extractApiError(err, 'Randevu iptal edilemedi.'));
    }
  };

  const openDetailModal = (appt) => {
    setDetailAppt(appt);
    setEditNotes(appt.notes || '');
    setNotesMsg(null);
    setNotesError(null);
  };

  const handleSaveNotes = async (e) => {
    e.preventDefault();
    if (!detailAppt || savingNotes) return;
    setSavingNotes(true);
    setNotesMsg(null);
    setNotesError(null);
    try {
      const res = await apiClient.patch(`/appointments/${detailAppt.id}/`, {
        notes: editNotes.trim(),
      });
      setMyAppointments((prev) =>
        prev.map((item) => (item.id === detailAppt.id ? res.data : item))
      );
      setDetailAppt(res.data);
      setNotesMsg('Randevu notunuz güncellendi.');
    } catch (err) {
      setNotesError(extractApiError(err, 'Not güncellenemedi.'));
    } finally {
      setSavingNotes(false);
    }
  };

  const handleSaveProfile = async (e) => {
    e.preventDefault();
    if (savingProfile) return;
    setSavingProfile(true);
    setProfileMsg(null);
    setProfileError(null);
    try {
      await updateProfile({
        first_name: profileForm.first_name.trim(),
        last_name: profileForm.last_name.trim(),
      });
      setProfileMsg('Hesap bilgileriniz güncellendi.');
    } catch (err) {
      setProfileError(extractApiError(err, 'Hesap bilgileri güncellenemedi.'));
    } finally {
      setSavingProfile(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="bg-stone-50 text-zinc-950 min-h-screen font-sans antialiased relative overflow-hidden">
      <div className="absolute top-0 left-0 w-full h-full overflow-hidden z-0 pointer-events-none">
        <div className="absolute top-[-10%] left-[-10%] w-[40%] h-[40%] rounded-full bg-emerald-100/50 blur-3xl" />
        <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] rounded-full bg-stone-200/50 blur-3xl" />
      </div>

      <ConfirmationModal
        isOpen={cancelModal.isOpen}
        onClose={() => setCancelModal({ isOpen: false, appointment: null })}
        onConfirm={() =>
          cancelModal.appointment && handleCancelAppointment(cancelModal.appointment.id)
        }
        title="Randevuyu İptal Et"
        message={
          cancelModal.appointment
            ? `${cancelModal.appointment.appointment_date} ${cancelModal.appointment.appointment_time?.slice(0, 5)} tarihli randevunuzu iptal etmek istediğinize emin misiniz?`
            : ''
        }
        confirmText="İptal Et"
        confirmColor="bg-rose-600 hover:bg-rose-700"
      />

      {/* Appointment Details & Notes Modal */}
      {detailAppt && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
        >
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden fade-slide-up">
            <div className="flex items-center justify-between px-6 py-4 border-b border-stone-200">
              <h3 className="text-lg font-bold text-zinc-950">Randevu Detayları</h3>
              <button
                type="button"
                onClick={() => setDetailAppt(null)}
                aria-label="Kapat"
                className="p-1 rounded-md text-stone-400 hover:text-zinc-900 hover:bg-stone-100"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-4 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-xs font-bold uppercase text-stone-400">Doktor</p>
                  <p className="font-semibold text-zinc-900">{detailAppt.doctor_name}</p>
                </div>
                <div>
                  <p className="text-xs font-bold uppercase text-stone-400">Uzmanlık</p>
                  <p className="font-semibold text-zinc-900">{detailAppt.doctor_specialty}</p>
                </div>
                <div>
                  <p className="text-xs font-bold uppercase text-stone-400">Tarih / Saat</p>
                  <p className="font-semibold text-zinc-900">
                    {detailAppt.appointment_date} • {detailAppt.appointment_time?.slice(0, 5)}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-bold uppercase text-stone-400">Durum</p>
                  <p className="font-semibold text-zinc-900">
                    {(STATUS_LABELS[detailAppt.status] || STATUS_LABELS.Pending).label}
                  </p>
                </div>
              </div>

              <form onSubmit={handleSaveNotes} className="space-y-3 pt-2 border-t border-stone-100">
                <label htmlFor="edit-appt-notes" className="block text-xs font-bold uppercase text-stone-500">
                  Muayene Notu
                </label>
                {notesError && (
                  <div role="alert" className="p-2.5 text-xs bg-red-50 text-red-700 rounded-lg border border-red-200">
                    {notesError}
                  </div>
                )}
                {notesMsg && (
                  <div role="status" className="p-2.5 text-xs bg-emerald-50 text-emerald-700 rounded-lg border border-emerald-200">
                    {notesMsg}
                  </div>
                )}
                <textarea
                  id="edit-appt-notes"
                  rows="3"
                  value={editNotes}
                  onChange={(e) => setEditNotes(e.target.value)}
                  disabled={detailAppt.status !== 'Pending' && detailAppt.status !== 'Confirmed'}
                  className="w-full bg-stone-50 border border-stone-200 rounded-lg p-3 text-sm text-zinc-900 focus:outline-none focus:border-emerald-600 disabled:opacity-60 resize-none"
                  placeholder="Şikayet veya notunuz..."
                />
                {(detailAppt.status === 'Pending' || detailAppt.status === 'Confirmed') && (
                  <div className="flex justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setDetailAppt(null)}
                      className="px-4 py-2 text-xs font-semibold text-stone-600 bg-stone-100 rounded-lg hover:bg-stone-200"
                    >
                      Kapat
                    </button>
                    <button
                      type="submit"
                      disabled={savingNotes}
                      className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 disabled:opacity-60"
                    >
                      {savingNotes ? 'Kaydediliyor...' : 'Notu Kaydet'}
                    </button>
                  </div>
                )}
              </form>
            </div>
          </div>
        </div>
      )}

      <nav className="relative z-10 w-full bg-white/85 backdrop-blur-md border-b border-stone-200">
        <div className="max-w-5xl mx-auto px-4 sm:px-6 py-4 flex flex-wrap items-center justify-between gap-3">
          <Link to="/" className="text-xl font-bold text-zinc-950 tracking-tight">
            VitaCare Premium
          </Link>

          <div className="flex items-center gap-3 sm:gap-5">
            {user && (
              <span className="hidden sm:inline text-sm font-medium text-stone-600">
                {user.full_name}
              </span>
            )}
            <Link
              to="/"
              className="flex items-center text-sm font-medium text-stone-500 hover:text-emerald-700 transition-colors"
            >
              <ChevronLeft className="w-4 h-4 mr-1" />
              Ana Sayfa
            </Link>
            <button
              type="button"
              onClick={handleLogout}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-sm font-semibold text-rose-600 hover:bg-rose-50 transition-colors"
            >
              <LogOut className="w-4 h-4" />
              Çıkış Yap
            </button>
          </div>
        </div>
      </nav>

      <div className="relative z-10 max-w-4xl mx-auto px-4 py-10">
        <div className="text-center mb-6">
          <h1 className="text-3xl sm:text-4xl font-bold text-zinc-950 mb-2">Hasta Randevu Portalı</h1>
          <p className="text-sm sm:text-base text-stone-500">
            Hoş geldiniz, <strong>{user?.full_name}</strong>. Randevularınızı planlayın ve takip edin.
          </p>
        </div>

        {/* Real Patient Summary Metrics */}
        <div className="grid grid-cols-3 gap-3 sm:gap-5 mb-8">
          <div className="bg-white rounded-2xl p-4 border border-stone-200/80 shadow-sm text-center">
            <p className="text-[11px] sm:text-xs font-bold uppercase text-stone-500">Yaklaşan</p>
            <p className="text-2xl font-extrabold text-emerald-700 mt-1">{patientStats.upcoming}</p>
          </div>
          <div className="bg-white rounded-2xl p-4 border border-stone-200/80 shadow-sm text-center">
            <p className="text-[11px] sm:text-xs font-bold uppercase text-stone-500">Geçmiş</p>
            <p className="text-2xl font-extrabold text-blue-700 mt-1">{patientStats.past}</p>
          </div>
          <div className="bg-white rounded-2xl p-4 border border-stone-200/80 shadow-sm text-center">
            <p className="text-[11px] sm:text-xs font-bold uppercase text-stone-500">İptal</p>
            <p className="text-2xl font-extrabold text-rose-600 mt-1">{patientStats.cancelled}</p>
          </div>
        </div>

        <div className="flex flex-wrap justify-center gap-3 mb-8" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeView === 'book'}
            onClick={() => setActiveView('book')}
            className={`px-5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
              activeView === 'book'
                ? 'bg-emerald-700 text-white shadow-sm'
                : 'bg-white text-stone-600 border border-stone-200 hover:bg-stone-100'
            }`}
          >
            Yeni Randevu Al
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeView === 'list'}
            onClick={() => setActiveView('list')}
            className={`px-5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
              activeView === 'list'
                ? 'bg-emerald-700 text-white shadow-sm'
                : 'bg-white text-stone-600 border border-stone-200 hover:bg-stone-100'
            }`}
          >
            Randevularım ({myAppointments.length})
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeView === 'account'}
            onClick={() => setActiveView('account')}
            className={`px-5 py-2.5 rounded-xl text-sm font-semibold transition-all ${
              activeView === 'account'
                ? 'bg-emerald-700 text-white shadow-sm'
                : 'bg-white text-stone-600 border border-stone-200 hover:bg-stone-100'
            }`}
          >
            Hesabım
          </button>
        </div>

        {activeView === 'book' && (
          <div className="max-w-2xl mx-auto bg-white/95 backdrop-blur-md border border-stone-200/70 shadow-[0_10px_25px_-5px_rgba(15,23,42,0.08)] rounded-[24px] p-6 sm:p-8 fade-slide-up">
            {error && (
              <div role="alert" className="mb-6 p-4 bg-red-50 border border-red-100 rounded-xl flex items-start gap-3">
                <AlertCircle className="w-5 h-5 text-red-500 shrink-0 mt-0.5" />
                <p className="text-sm text-red-600 font-medium">{error}</p>
              </div>
            )}

            {success && (
              <div role="status" className="mb-6 p-4 bg-emerald-50 border border-emerald-100 rounded-xl flex items-start gap-3">
                <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
                <p className="text-sm text-emerald-800 font-medium">{success}</p>
              </div>
            )}

            {doctorsError && (
              <div role="alert" className="mb-6 p-4 bg-amber-50 border border-amber-200 rounded-xl flex items-center justify-between gap-3">
                <span className="text-sm text-amber-800">{doctorsError}</span>
                <button
                  type="button"
                  onClick={fetchDoctors}
                  className="text-xs font-semibold text-amber-900 underline"
                >
                  Tekrar Dene
                </button>
              </div>
            )}

            <form onSubmit={handleSubmit} className="flex flex-col gap-5">
              <div>
                <label htmlFor="appt-category" className="block text-xs font-bold text-stone-500 mb-2 uppercase tracking-widest">
                  Bölüm / Muayene Türü
                </label>
                <div className="relative">
                  <Stethoscope className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-stone-400" />
                  <select
                    id="appt-category"
                    name="category"
                    value={formData.category}
                    onChange={handleFieldChange}
                    required
                    className="w-full bg-stone-50 border border-stone-200 rounded-lg py-3 pl-10 pr-4 text-zinc-950 focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 transition-all"
                  >
                    <option value="" disabled>
                      Bölüm Seçiniz
                    </option>
                    {DEPARTMENTS.map((dept) => (
                      <option key={dept} value={dept}>
                        {dept}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="appt-doctor" className="block text-xs font-bold text-stone-500 mb-2 uppercase tracking-widest">
                  Doktor
                </label>
                <div className="relative">
                  <User className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-stone-400" />
                  <select
                    id="appt-doctor"
                    name="doctor"
                    value={formData.doctor}
                    onChange={handleFieldChange}
                    required
                    disabled={doctorsLoading || doctors.length === 0}
                    className="w-full bg-stone-50 border border-stone-200 rounded-lg py-3 pl-10 pr-4 text-zinc-950 focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 transition-all disabled:opacity-60"
                  >
                    <option value="" disabled>
                      {doctorsLoading
                        ? 'Doktorlar yükleniyor...'
                        : doctors.length === 0
                        ? 'Uygun doktor bulunamadı'
                        : 'Doktor Seçiniz'}
                    </option>
                    {doctors.map((doc) => (
                      <option key={doc.id} value={doc.id}>
                        {doc.full_name} — {doc.specialty_polyclinic}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label htmlFor="appt-date" className="block text-xs font-bold text-stone-500 mb-2 uppercase tracking-widest">
                  Tarih
                </label>
                <div className="relative">
                  <Calendar className="absolute left-3 top-1/2 -translate-y-1/2 w-5 h-5 text-stone-400" />
                  <input
                    id="appt-date"
                    type="date"
                    name="date"
                    min={todayIso}
                    value={formData.date}
                    onChange={handleFieldChange}
                    required
                    className="w-full bg-stone-50 border border-stone-200 rounded-lg py-3 pl-10 pr-4 text-zinc-950 focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 transition-all"
                  />
                </div>
              </div>

              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="block text-xs font-bold text-stone-500 uppercase tracking-widest">
                    Müsait Saatler
                  </span>
                  <span className="text-xs text-stone-400 flex items-center gap-3">
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-full bg-emerald-600" /> Seçili / Müsait
                    </span>
                    <span className="inline-flex items-center gap-1">
                      <span className="w-2.5 h-2.5 rounded-full bg-rose-300" /> Dolu
                    </span>
                  </span>
                </div>

                {!formData.doctor || !formData.date ? (
                  <p className="text-sm text-stone-500 bg-stone-50 border border-stone-200 rounded-lg p-3.5">
                    Müsait saatleri görmek için önce doktor ve tarih seçiniz.
                  </p>
                ) : slotsLoading ? (
                  <div className="p-4 text-sm text-stone-500 flex items-center gap-2 bg-stone-50 rounded-lg border border-stone-200">
                    <Clock className="w-4 h-4 animate-spin text-emerald-600" />
                    Müsait saatler kontrol ediliyor...
                  </div>
                ) : slotsError ? (
                  <div role="alert" className="p-3.5 text-sm text-red-600 bg-red-50 border border-red-100 rounded-lg">
                    {slotsError}
                  </div>
                ) : slots.length === 0 ? (
                  <p className="text-sm text-stone-500 bg-stone-50 border border-stone-200 rounded-lg p-3.5">
                    Seçilen tarih için uygun saat bulunamadı.
                  </p>
                ) : (
                  <div className="grid grid-cols-3 sm:grid-cols-4 gap-2.5" role="group" aria-label="Randevu saatleri">
                    {slots.map((slot) => {
                      const isSelected = formData.time === slot.time;
                      return (
                        <button
                          key={slot.time}
                          type="button"
                          disabled={!slot.available}
                          onClick={() => setFormData((prev) => ({ ...prev, time: slot.time }))}
                          className={`py-2.5 px-3 rounded-lg text-sm font-semibold border transition-all flex flex-col items-center justify-center ${
                            isSelected
                              ? 'bg-emerald-700 text-white border-emerald-700 shadow-sm'
                              : slot.available
                              ? 'bg-white text-zinc-800 border-stone-200 hover:border-emerald-600 hover:bg-emerald-50'
                              : slot.booked
                              ? 'bg-rose-50 text-rose-400 border-rose-200 cursor-not-allowed line-through'
                              : 'bg-stone-100 text-stone-400 border-stone-200 cursor-not-allowed'
                          }`}
                        >
                          <span>{slot.time}</span>
                          {slot.booked && <span className="text-[10px] font-medium no-underline">Dolu</span>}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>

              <div>
                <label htmlFor="appt-notes" className="block text-xs font-bold text-stone-500 mb-2 uppercase tracking-widest">
                  Ek Notlar (İsteğe Bağlı)
                </label>
                <textarea
                  id="appt-notes"
                  name="notes"
                  value={formData.notes}
                  onChange={handleFieldChange}
                  rows="3"
                  className="w-full bg-stone-50 border border-stone-200 rounded-lg py-3 px-4 text-zinc-950 focus:outline-none focus:border-emerald-600 focus:ring-1 focus:ring-emerald-600 transition-all resize-none"
                  placeholder="Şikayetinizi veya hekime iletmek istediğiniz notu yazabilirsiniz..."
                />
              </div>

              <button
                type="submit"
                disabled={isSubmitting || !formData.time}
                className="w-full bg-emerald-700 text-white rounded-[1.5rem] py-3.5 mt-2 text-base font-semibold hover:bg-emerald-800 active:scale-[0.98] transition-all shadow-[0_4px_14px_0_rgba(4,120,87,0.39)] disabled:opacity-60 disabled:cursor-not-allowed"
              >
                {isSubmitting ? 'Randevu Oluşturuluyor...' : 'Randevuyu Onayla'}
              </button>
            </form>
          </div>
        )}

        {activeView === 'list' && (
          <div className="bg-white/95 border border-stone-200/70 shadow-sm rounded-[24px] overflow-hidden fade-slide-up">
            <div className="px-6 py-4 border-b border-stone-100 flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-2">
                {[
                  { id: 'all', label: 'Tümü' },
                  { id: 'upcoming', label: 'Yaklaşan' },
                  { id: 'past', label: 'Geçmiş' },
                  { id: 'cancelled', label: 'İptal Edilen' },
                ].map((tab) => (
                  <button
                    key={tab.id}
                    type="button"
                    onClick={() => setListFilter(tab.id)}
                    className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-colors ${
                      listFilter === tab.id
                        ? 'bg-zinc-900 text-white'
                        : 'bg-stone-100 text-stone-600 hover:bg-stone-200'
                    }`}
                  >
                    {tab.label}
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={fetchMyAppointments}
                className="text-xs font-semibold text-emerald-700 hover:underline"
              >
                Yenile
              </button>
            </div>

            {myApptsLoading ? (
              <div className="p-8 text-center text-sm text-stone-500">Randevularınız yükleniyor...</div>
            ) : myApptsError ? (
              <div role="alert" className="p-6 text-center space-y-2">
                <p className="text-sm text-red-600 font-medium">{myApptsError}</p>
                <button
                  type="button"
                  onClick={fetchMyAppointments}
                  className="px-4 py-2 text-xs font-semibold bg-emerald-700 text-white rounded-lg"
                >
                  Tekrar Dene
                </button>
              </div>
            ) : filteredAppointments.length === 0 ? (
              <div className="p-10 text-center space-y-3">
                <p className="text-stone-500 text-sm">Bu kategoride randevunuz bulunmuyor.</p>
                <button
                  type="button"
                  onClick={() => setActiveView('book')}
                  className="px-4 py-2 text-sm font-semibold bg-emerald-700 text-white rounded-lg hover:bg-emerald-800"
                >
                  Yeni Randevu Al
                </button>
              </div>
            ) : (
              <div className="divide-y divide-stone-100">
                {filteredAppointments.map((appt) => {
                  const statusMeta = STATUS_LABELS[appt.status] || STATUS_LABELS.Pending;
                  const canCancel = appt.status === 'Pending' || appt.status === 'Confirmed';
                  return (
                    <div
                      key={appt.id}
                      className="p-5 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-stone-50/70 transition-colors"
                    >
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-bold text-zinc-950">{appt.doctor_name}</span>
                          <span className="text-xs text-stone-500">• {appt.doctor_specialty}</span>
                          <span className="text-xs text-stone-400">({appt.category})</span>
                          <span className={`px-2.5 py-0.5 rounded-full text-xs font-semibold border ${statusMeta.classes}`}>
                            {statusMeta.label}
                          </span>
                        </div>
                        <div className="flex items-center gap-3 text-sm text-stone-600">
                          <span className="inline-flex items-center gap-1">
                            <Calendar className="w-4 h-4 text-stone-400" />
                            {appt.appointment_date}
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <Clock className="w-4 h-4 text-stone-400" />
                            {appt.appointment_time?.slice(0, 5)}
                          </span>
                        </div>
                        {appt.notes && (
                          <p className="text-xs text-stone-500 flex items-start gap-1.5 pt-1">
                            <FileText className="w-3.5 h-3.5 text-stone-400 shrink-0 mt-0.5" />
                            <span>{appt.notes}</span>
                          </p>
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-2 self-start sm:self-center">
                        <button
                          type="button"
                          onClick={() => openDetailModal(appt)}
                          className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-stone-700 bg-stone-100 hover:bg-stone-200 transition-colors"
                        >
                          <Eye className="w-4 h-4" />
                          Detay
                        </button>
                        {canCancel && (
                          <button
                            type="button"
                            onClick={() => setCancelModal({ isOpen: true, appointment: appt })}
                            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg text-xs font-semibold text-rose-600 bg-rose-50 border border-rose-200 hover:bg-rose-100 transition-colors"
                          >
                            <XCircle className="w-4 h-4" />
                            İptal Et
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {activeView === 'account' && (
          <div className="max-w-2xl mx-auto bg-white/95 border border-stone-200/70 shadow-sm rounded-[24px] p-6 sm:p-8 space-y-6 fade-slide-up">
            <div>
              <h2 className="text-xl font-bold text-zinc-950">Hesap Bilgilerim</h2>
              <p className="text-sm text-stone-500 mt-1">
                Kişisel bilgilerinizi buradan güncelleyebilirsiniz.
              </p>
            </div>

            {profileError && (
              <div role="alert" className="p-3 bg-red-50 border border-red-200 rounded-xl text-sm text-red-700">
                {profileError}
              </div>
            )}
            {profileMsg && (
              <div role="status" className="p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-sm text-emerald-800">
                {profileMsg}
              </div>
            )}

            <form onSubmit={handleSaveProfile} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label htmlFor="profile-first-name" className="block text-xs font-bold uppercase text-stone-500 mb-1.5">
                    Ad
                  </label>
                  <input
                    id="profile-first-name"
                    type="text"
                    required
                    value={profileForm.first_name}
                    onChange={(e) => setProfileForm((p) => ({ ...p, first_name: e.target.value }))}
                    className="w-full bg-stone-50 border border-stone-200 rounded-lg py-2.5 px-3.5 text-sm text-zinc-950 focus:outline-none focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label htmlFor="profile-last-name" className="block text-xs font-bold uppercase text-stone-500 mb-1.5">
                    Soyad
                  </label>
                  <input
                    id="profile-last-name"
                    type="text"
                    required
                    value={profileForm.last_name}
                    onChange={(e) => setProfileForm((p) => ({ ...p, last_name: e.target.value }))}
                    className="w-full bg-stone-50 border border-stone-200 rounded-lg py-2.5 px-3.5 text-sm text-zinc-950 focus:outline-none focus:border-emerald-600"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm bg-stone-50 p-4 rounded-xl border border-stone-200/70">
                <div>
                  <p className="text-xs font-bold uppercase text-stone-400">E-posta</p>
                  <p className="font-semibold text-zinc-900 mt-0.5">{user?.email}</p>
                </div>
                <div>
                  <p className="text-xs font-bold uppercase text-stone-400">Hesap Rolü</p>
                  <p className="font-semibold text-emerald-700 mt-0.5">Hasta (Patient)</p>
                </div>
              </div>

              <button
                type="submit"
                disabled={savingProfile}
                className="px-5 py-2.5 rounded-xl bg-emerald-700 text-white text-sm font-semibold hover:bg-emerald-800 disabled:opacity-60"
              >
                {savingProfile ? 'Güncelleniyor...' : 'Bilgileri Güncelle'}
              </button>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}
