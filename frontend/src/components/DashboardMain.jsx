import { useMemo, useState } from 'react';
import {
  CalendarDaysIcon,
  ClockIcon,
  CheckCircleIcon,
  CheckIcon,
  XMarkIcon,
  CheckBadgeIcon,
  ExclamationCircleIcon,
  PlusIcon,
  EyeIcon,
  ClipboardDocumentListIcon,
} from '@heroicons/react/24/outline';
import apiClient, { extractApiError } from '../api/client';
import ConfirmationModal from './ConfirmationModal';

const STATUS_META = {
  Confirmed: { label: 'Onaylandı', style: 'bg-emerald-50 text-emerald-700 border-emerald-200/70' },
  Pending: { label: 'Bekliyor', style: 'bg-amber-50 text-amber-700 border-amber-200/70' },
  Cancelled: { label: 'İptal Edildi', style: 'bg-rose-50 text-rose-700 border-rose-200/70' },
  Completed: { label: 'Tamamlandı', style: 'bg-blue-50 text-blue-700 border-blue-200/70' },
};

const FILTER_OPTIONS = [
  { key: 'All', label: 'Tümü' },
  { key: 'Pending', label: 'Bekleyen' },
  { key: 'Confirmed', label: 'Onaylı' },
  { key: 'Completed', label: 'Tamamlanan' },
  { key: 'Cancelled', label: 'İptal Edilen' },
];

const MANUAL_SLOTS = [
  '09:00',
  '09:30',
  '10:00',
  '10:30',
  '11:00',
  '11:30',
  '13:30',
  '14:00',
  '14:30',
  '15:00',
  '15:30',
  '16:00',
  '16:30',
];

function getTodayIso() {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

const DashboardMain = ({
  user,
  activeSection,
  appointments,
  isLoading,
  error,
  filterStatus,
  onFilterChange,
  searchQuery,
  onRetry,
  onUpdateStatus,
  onAppointmentCreated,
}) => {
  const todayIso = useMemo(() => getTodayIso(), []);
  const [actionError, setActionError] = useState(null);
  const [updatingId, setUpdatingId] = useState(null);

  const [modalConfig, setModalConfig] = useState({
    isOpen: false,
    appointmentId: null,
    newStatus: '',
    title: '',
    message: '',
    confirmText: '',
    confirmColor: '',
  });

  // New Appointment modal state
  const [newApptOpen, setNewApptOpen] = useState(false);
  const [newApptData, setNewApptData] = useState({
    patient_name: '',
    category: 'Dahiliye',
    appointment_date: todayIso,
    appointment_time: '10:00',
    notes: '',
  });
  const [creatingAppt, setCreatingAppt] = useState(false);
  const [createError, setCreateError] = useState(null);
  const [selectedDetail, setSelectedDetail] = useState(null);

  const doctorName = user?.full_name
    ? user.full_name.toLowerCase().startsWith('dr.')
      ? user.full_name
      : `Dr. ${user.full_name}`
    : 'Hekim';

  // Real statistics derived strictly from API appointments
  const metrics = useMemo(() => {
    const totalCount = appointments.length;
    const todayCount = appointments.filter(
      (a) => a.appointment_date === todayIso && a.status !== 'Cancelled'
    ).length;
    const upcomingCount = appointments.filter(
      (a) =>
        (a.status === 'Pending' || a.status === 'Confirmed') &&
        a.appointment_date >= todayIso
    ).length;
    const pendingCount = appointments.filter((a) => a.status === 'Pending').length;
    const confirmedCount = appointments.filter((a) => a.status === 'Confirmed').length;
    const completedCount = appointments.filter((a) => a.status === 'Completed').length;
    const cancelledCount = appointments.filter((a) => a.status === 'Cancelled').length;
    return {
      totalCount,
      todayCount,
      upcomingCount,
      pendingCount,
      confirmedCount,
      completedCount,
      cancelledCount,
    };
  }, [appointments, todayIso]);

  const filteredAppointments = useMemo(() => {
    const term = (searchQuery || '').trim().toLowerCase();
    return appointments.filter((appt) => {
      const matchesStatus = filterStatus === 'All' || appt.status === filterStatus;
      const matchesSearch =
        !term ||
        (appt.patient_name || '').toLowerCase().includes(term) ||
        (appt.category || '').toLowerCase().includes(term) ||
        (appt.notes || '').toLowerCase().includes(term);
      return matchesStatus && matchesSearch;
    });
  }, [appointments, filterStatus, searchQuery]);

  const uniquePatients = useMemo(() => {
    const map = new Map();
    appointments.forEach((appt) => {
      const key = appt.patient ? `id:${appt.patient}` : `name:${(appt.patient_name || '').toLowerCase()}`;
      if (!map.has(key)) {
        map.set(key, {
          key,
          name: appt.patient_name,
          total: 0,
          lastDate: appt.appointment_date,
          lastStatus: appt.status,
        });
      }
      const entry = map.get(key);
      entry.total += 1;
      if (appt.appointment_date > entry.lastDate) {
        entry.lastDate = appt.appointment_date;
        entry.lastStatus = appt.status;
      }
    });
    return Array.from(map.values());
  }, [appointments]);

  const openStatusModal = (id, newStatus, patientName) => {
    setActionError(null);
    let config = { isOpen: true, appointmentId: id, newStatus };

    if (newStatus === 'Confirmed') {
      config = {
        ...config,
        title: 'Randevuyu Onayla',
        message: `${patientName} isimli hastanın randevusunu onaylamak istediğinize emin misiniz?`,
        confirmText: 'Onayla',
        confirmColor: 'bg-emerald-600 hover:bg-emerald-700',
      };
    } else if (newStatus === 'Cancelled') {
      config = {
        ...config,
        title: 'Randevuyu İptal Et',
        message: `${patientName} isimli hastanın randevusunu iptal etmek istediğinize emin misiniz? Bu işlem geri alınamaz.`,
        confirmText: 'İptal Et',
        confirmColor: 'bg-rose-600 hover:bg-rose-700',
      };
    } else if (newStatus === 'Completed') {
      config = {
        ...config,
        title: 'Randevuyu Tamamla',
        message: `${patientName} isimli hastanın randevusunu tamamlandı olarak işaretlemek istiyor musunuz?`,
        confirmText: 'Tamamlandı İşaretle',
        confirmColor: 'bg-blue-600 hover:bg-blue-700',
      };
    }
    setModalConfig(config);
  };

  const handleConfirmStatusUpdate = async () => {
    setUpdatingId(modalConfig.appointmentId);
    setActionError(null);
    try {
      await onUpdateStatus(modalConfig.appointmentId, modalConfig.newStatus);
    } catch (err) {
      setActionError(extractApiError(err, 'Randevu durumu güncellenemedi.'));
    } finally {
      setUpdatingId(null);
    }
  };

  const handleCreateAppointment = async (e) => {
    e.preventDefault();
    if (creatingAppt) return;
    setCreatingAppt(true);
    setCreateError(null);

    try {
      const response = await apiClient.post('/appointments/', {
        patient_name: newApptData.patient_name.trim(),
        category: newApptData.category,
        appointment_date: newApptData.appointment_date,
        appointment_time: newApptData.appointment_time,
        notes: newApptData.notes.trim(),
      });
      if (response.status === 201) {
        onAppointmentCreated(response.data);
        setNewApptOpen(false);
        setNewApptData({
          patient_name: '',
          category: 'Dahiliye',
          appointment_date: todayIso,
          appointment_time: '10:00',
          notes: '',
        });
      }
    } catch (err) {
      setCreateError(extractApiError(err, 'Yeni randevu oluşturulamadı.'));
    } finally {
      setCreatingAppt(false);
    }
  };

  if (activeSection === 'patients') {
    return (
      <div className="max-w-7xl mx-auto space-y-6 fade-slide-up">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Hastalarım</h1>
          <p className="text-sm text-slate-500 mt-1">
            Size kayıtlı randevulardan derlenen hasta listesi ({uniquePatients.length} hasta).
          </p>
        </div>

        <div className="bg-white rounded-2xl shadow-sm border border-slate-200/70 overflow-hidden">
          {isLoading ? (
            <div className="p-8 text-center text-sm text-slate-500">Hasta listesi yükleniyor...</div>
          ) : uniquePatients.length === 0 ? (
            <div className="p-8 text-center text-sm text-slate-500">Henüz kayıtlı hasta bulunmuyor.</div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-100">
                    <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase">Hasta Adı</th>
                    <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase">Toplam Randevu</th>
                    <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase">Son Randevu</th>
                    <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase">Son Durum</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {uniquePatients.map((patient) => {
                    const meta = STATUS_META[patient.lastStatus] || STATUS_META.Pending;
                    return (
                      <tr key={patient.key} className="hover:bg-slate-50/70">
                        <td className="px-6 py-4 font-semibold text-slate-800">{patient.name}</td>
                        <td className="px-6 py-4 text-sm text-slate-600">{patient.total}</td>
                        <td className="px-6 py-4 text-sm text-slate-600">{patient.lastDate}</td>
                        <td className="px-6 py-4">
                          <span className={`px-2.5 py-1 rounded-full text-xs font-semibold border ${meta.style}`}>
                            {meta.label}
                          </span>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>
    );
  }

  if (activeSection === 'settings') {
    return (
      <div className="max-w-3xl mx-auto space-y-6 fade-slide-up">
        <div>
          <h1 className="text-2xl font-bold text-slate-800">Hekim Hesap Bilgileri</h1>
          <p className="text-sm text-slate-500 mt-1">Aktif oturumunuza ait profil özeti.</p>
        </div>
        <div className="bg-white rounded-2xl shadow-sm border border-slate-200/70 p-6 space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 text-sm">
            <div>
              <p className="text-xs font-bold uppercase text-slate-400 mb-1">Ad Soyad</p>
              <p className="font-semibold text-slate-800">{doctorName}</p>
            </div>
            <div>
              <p className="text-xs font-bold uppercase text-slate-400 mb-1">E-posta</p>
              <p className="font-semibold text-slate-800">{user?.email}</p>
            </div>
            <div>
              <p className="text-xs font-bold uppercase text-slate-400 mb-1">Uzmanlık / Poliklinik</p>
              <p className="font-semibold text-slate-800">{user?.specialty_polyclinic || 'Belirtilmemiş'}</p>
            </div>
            <div>
              <p className="text-xs font-bold uppercase text-slate-400 mb-1">Rol</p>
              <p className="font-semibold text-emerald-700">Hekim (Doctor)</p>
            </div>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-7xl mx-auto space-y-8 fade-slide-up">
      <ConfirmationModal
        {...modalConfig}
        onClose={() => setModalConfig((prev) => ({ ...prev, isOpen: false }))}
        onConfirm={handleConfirmStatusUpdate}
      />

      {selectedDetail && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
        >
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden fade-slide-up">
            <div className="flex justify-between items-center px-6 py-4 border-b border-slate-100">
              <h3 className="text-lg font-bold text-slate-800">Randevu Detayları</h3>
              <button
                type="button"
                onClick={() => setSelectedDetail(null)}
                aria-label="Kapat"
                className="text-slate-400 hover:text-slate-600 p-1 rounded-md hover:bg-slate-100"
              >
                <XMarkIcon className="w-5 h-5" />
              </button>
            </div>
            <div className="p-6 space-y-3 text-sm">
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <p className="text-xs font-bold uppercase text-slate-400">Hasta</p>
                  <p className="font-semibold text-slate-800">{selectedDetail.patient_name}</p>
                </div>
                <div>
                  <p className="text-xs font-bold uppercase text-slate-400">Bölüm</p>
                  <p className="font-semibold text-slate-800">{selectedDetail.category}</p>
                </div>
                <div>
                  <p className="text-xs font-bold uppercase text-slate-400">Tarih &amp; Saat</p>
                  <p className="font-semibold text-slate-800">
                    {selectedDetail.appointment_date} {selectedDetail.appointment_time?.slice(0, 5)}
                  </p>
                </div>
                <div>
                  <p className="text-xs font-bold uppercase text-slate-400">Durum</p>
                  <p className="font-semibold text-slate-800">
                    {(STATUS_META[selectedDetail.status] || STATUS_META.Pending).label}
                  </p>
                </div>
              </div>
              <div className="pt-2 border-t border-slate-100">
                <p className="text-xs font-bold uppercase text-slate-400 mb-1">Hasta Notu</p>
                <p className="text-slate-600 bg-slate-50 rounded-lg p-3 border border-slate-100">
                  {selectedDetail.notes || 'Not eklenmemiş.'}
                </p>
              </div>
            </div>
            <div className="px-6 py-3 bg-slate-50 border-t border-slate-100 flex justify-end">
              <button
                type="button"
                onClick={() => setSelectedDetail(null)}
                className="px-4 py-2 text-xs font-semibold text-slate-700 bg-white border border-slate-200 rounded-lg hover:bg-slate-100"
              >
                Kapat
              </button>
            </div>
          </div>
        </div>
      )}

      {newApptOpen && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-900/50 backdrop-blur-sm p-4"
        >
          <div className="bg-white rounded-2xl shadow-xl w-full max-w-md overflow-hidden fade-slide-up">
            <div className="flex justify-between items-center px-6 py-4 border-b border-slate-100">
              <h3 className="text-lg font-bold text-slate-800">Yeni Randevu Ekle</h3>
              <button
                type="button"
                onClick={() => setNewApptOpen(false)}
                aria-label="Kapat"
                className="text-slate-400 hover:text-slate-600 p-1 rounded-md hover:bg-slate-100"
              >
                <XMarkIcon className="w-5 h-5" />
              </button>
            </div>
            <form onSubmit={handleCreateAppointment} className="p-6 space-y-4">
              {createError && (
                <div role="alert" className="p-3 bg-rose-50 border border-rose-200 rounded-lg text-xs text-rose-700">
                  {createError}
                </div>
              )}
              <div>
                <label htmlFor="doc-patient-name" className="block text-xs font-bold text-slate-500 uppercase mb-1">
                  Hasta Adı Soyadı
                </label>
                <input
                  id="doc-patient-name"
                  type="text"
                  required
                  value={newApptData.patient_name}
                  onChange={(e) => setNewApptData((p) => ({ ...p, patient_name: e.target.value }))}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-600"
                  placeholder="Hasta adını girin"
                />
              </div>
              <div>
                <label htmlFor="doc-category" className="block text-xs font-bold text-slate-500 uppercase mb-1">
                  Bölüm / Muayene Türü
                </label>
                <input
                  id="doc-category"
                  type="text"
                  required
                  value={newApptData.category}
                  onChange={(e) => setNewApptData((p) => ({ ...p, category: e.target.value }))}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-600"
                />
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label htmlFor="doc-date" className="block text-xs font-bold text-slate-500 uppercase mb-1">
                    Tarih
                  </label>
                  <input
                    id="doc-date"
                    type="date"
                    min={todayIso}
                    required
                    value={newApptData.appointment_date}
                    onChange={(e) => setNewApptData((p) => ({ ...p, appointment_date: e.target.value }))}
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-600"
                  />
                </div>
                <div>
                  <label htmlFor="doc-time" className="block text-xs font-bold text-slate-500 uppercase mb-1">
                    Saat
                  </label>
                  <select
                    id="doc-time"
                    value={newApptData.appointment_time}
                    onChange={(e) => setNewApptData((p) => ({ ...p, appointment_time: e.target.value }))}
                    className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-600"
                  >
                    {MANUAL_SLOTS.map((slot) => (
                      <option key={slot} value={slot}>
                        {slot}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
              <div>
                <label htmlFor="doc-notes" className="block text-xs font-bold text-slate-500 uppercase mb-1">
                  Notlar
                </label>
                <textarea
                  id="doc-notes"
                  rows="2"
                  value={newApptData.notes}
                  onChange={(e) => setNewApptData((p) => ({ ...p, notes: e.target.value }))}
                  className="w-full border border-slate-200 rounded-lg px-3 py-2 text-sm focus:outline-none focus:border-emerald-600 resize-none"
                  placeholder="İsteğe bağlı muayene notu"
                />
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setNewApptOpen(false)}
                  className="px-4 py-2 text-sm font-semibold text-slate-600 bg-slate-100 rounded-lg hover:bg-slate-200"
                >
                  Vazgeç
                </button>
                <button
                  type="submit"
                  disabled={creatingAppt}
                  className="px-4 py-2 text-sm font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800 disabled:opacity-60"
                >
                  {creatingAppt ? 'Kaydediliyor...' : 'Randevu Oluştur'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-800 tracking-tight">Hoş geldiniz, {doctorName}</h1>
          <p className="text-sm text-slate-500 mt-1">
            Kliniğinizdeki güncel randevu durumunuz ve günlük programınız.
          </p>
        </div>
        <button
          type="button"
          onClick={() => {
            setCreateError(null);
            setNewApptOpen(true);
          }}
          className="inline-flex items-center justify-center gap-1.5 px-4 py-2.5 bg-emerald-700 text-white text-sm font-semibold rounded-xl hover:bg-emerald-800 focus:ring-4 focus:ring-emerald-500/20 transition-all shadow-sm"
        >
          <PlusIcon className="w-4 h-4" />
          Yeni Randevu
        </button>
      </div>

      {/* Real Stats Grid */}
      {activeSection === 'overview' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200/70">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-bold text-slate-500 uppercase tracking-wide">Toplam Randevu</p>
                <p className="text-3xl font-extrabold text-slate-800 mt-2">{metrics.totalCount}</p>
                <p className="text-xs font-medium text-slate-500 mt-1.5">
                  Onaylı: {metrics.confirmedCount}
                </p>
              </div>
              <div className="w-11 h-11 rounded-xl flex items-center justify-center bg-slate-100 text-slate-700">
                <ClipboardDocumentListIcon className="w-6 h-6" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200/70">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-bold text-slate-500 uppercase tracking-wide">Bugünkü Randevular</p>
                <p className="text-3xl font-extrabold text-slate-800 mt-2">{metrics.todayCount}</p>
                <p className="text-xs font-medium text-slate-500 mt-1.5">Tarih: {todayIso}</p>
              </div>
              <div className="w-11 h-11 rounded-xl flex items-center justify-center bg-blue-100 text-blue-600">
                <CalendarDaysIcon className="w-6 h-6" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200/70">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-bold text-slate-500 uppercase tracking-wide">Yaklaşan / Bekleyen</p>
                <p className="text-3xl font-extrabold text-slate-800 mt-2">{metrics.upcomingCount}</p>
                <p className="text-xs font-medium text-amber-600 mt-1.5">
                  Onay Bekleyen: {metrics.pendingCount}
                </p>
              </div>
              <div className="w-11 h-11 rounded-xl flex items-center justify-center bg-amber-100 text-amber-600">
                <ClockIcon className="w-6 h-6" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-2xl p-5 shadow-sm border border-slate-200/70">
            <div className="flex items-start justify-between">
              <div>
                <p className="text-xs font-bold text-slate-500 uppercase tracking-wide">Tamamlanan</p>
                <p className="text-3xl font-extrabold text-slate-800 mt-2">{metrics.completedCount}</p>
                <p className="text-xs font-medium text-rose-600 mt-1.5">
                  İptal Edilen: {metrics.cancelledCount}
                </p>
              </div>
              <div className="w-11 h-11 rounded-xl flex items-center justify-center bg-emerald-100 text-emerald-600">
                <CheckCircleIcon className="w-6 h-6" />
              </div>
            </div>
          </div>
        </div>
      )}

      {actionError && (
        <div role="alert" className="p-4 bg-rose-50 border border-rose-200 rounded-xl flex items-center gap-3 text-sm text-rose-700">
          <ExclamationCircleIcon className="w-5 h-5 shrink-0" />
          <span>{actionError}</span>
        </div>
      )}

      {/* Appointments Table */}
      <div className="bg-white rounded-2xl shadow-sm border border-slate-200/70 overflow-hidden">
        <div className="px-6 py-5 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <h2 className="text-lg font-bold text-slate-800">Randevu Listesi</h2>

          <div className="flex flex-wrap gap-2">
            {FILTER_OPTIONS.map((opt) => (
              <button
                key={opt.key}
                type="button"
                onClick={() => onFilterChange(opt.key)}
                className={`px-3 py-1.5 text-xs sm:text-sm font-medium rounded-lg transition-colors ${
                  filterStatus === opt.key
                    ? 'bg-slate-900 text-white shadow-sm'
                    : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>

        {isLoading ? (
          <div className="p-8 flex justify-center items-center text-slate-500 text-sm">
            <span className="h-5 w-5 mr-3 rounded-full border-2 border-emerald-600 border-t-transparent animate-spin" />
            Randevular yükleniyor...
          </div>
        ) : error ? (
          <div role="alert" className="p-8 text-center space-y-3">
            <p className="text-sm font-medium text-rose-600">{error}</p>
            <button
              type="button"
              onClick={onRetry}
              className="px-4 py-2 text-xs font-semibold text-white bg-emerald-700 rounded-lg hover:bg-emerald-800"
            >
              Tekrar Dene
            </button>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50/80 border-b border-slate-100">
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Hasta Adı</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Tarih ve Saat</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Bölüm / Not</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider">Durum</th>
                  <th className="px-6 py-4 text-xs font-bold text-slate-500 uppercase tracking-wider text-right">İşlemler</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100/80">
                {filteredAppointments.length === 0 ? (
                  <tr>
                    <td colSpan="5" className="px-6 py-10 text-center text-slate-500 font-medium text-sm">
                      Seçilen kriterlere uygun randevu bulunamadı.
                    </td>
                  </tr>
                ) : (
                  filteredAppointments.map((appt) => {
                    const meta = STATUS_META[appt.status] || STATUS_META.Pending;
                    const initials = (appt.patient_name || 'H')
                      .split(' ')
                      .filter(Boolean)
                      .map((n) => n[0])
                      .join('')
                      .slice(0, 2)
                      .toUpperCase();
                    const isUpdating = updatingId === appt.id;

                    return (
                      <tr key={appt.id} className="hover:bg-slate-50/70 transition-colors">
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-full bg-slate-100 flex items-center justify-center text-slate-600 font-bold text-xs border border-slate-200">
                              {initials}
                            </div>
                            <span className="font-semibold text-slate-800">{appt.patient_name}</span>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-slate-50 border border-slate-200/60 text-sm font-medium text-slate-600">
                            <CalendarDaysIcon className="w-4 h-4 text-slate-400" />
                            {appt.appointment_date} {appt.appointment_time?.slice(0, 5)}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="text-sm font-medium text-slate-700">{appt.category}</div>
                          {appt.notes && (
                            <p className="text-xs text-slate-500 mt-0.5 max-w-xs truncate" title={appt.notes}>
                              {appt.notes}
                            </p>
                          )}
                        </td>
                        <td className="px-6 py-4">
                          <span className={`inline-flex items-center px-2.5 py-1 rounded-full text-xs font-semibold border ${meta.style}`}>
                            {appt.status === 'Pending' && (
                              <span className="w-1.5 h-1.5 rounded-full bg-amber-500 mr-1.5" />
                            )}
                            {meta.label}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedDetail(appt)}
                              title="Detayları Gör"
                              aria-label={`${appt.patient_name} randevu detayları`}
                              className="p-1.5 rounded-lg text-slate-500 hover:text-slate-800 hover:bg-slate-100 transition-colors"
                            >
                              <EyeIcon className="w-4 h-4" />
                            </button>
                            {appt.status === 'Pending' && (
                              <>
                                <button
                                  type="button"
                                  disabled={isUpdating}
                                  onClick={() => openStatusModal(appt.id, 'Confirmed', appt.patient_name)}
                                  title="Onayla"
                                  aria-label={`${appt.patient_name} randevusunu onayla`}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-emerald-700 bg-emerald-50 hover:bg-emerald-100 border border-emerald-200 transition-colors disabled:opacity-50"
                                >
                                  <CheckIcon className="w-4 h-4" />
                                  <span className="hidden sm:inline">Onayla</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={isUpdating}
                                  onClick={() => openStatusModal(appt.id, 'Cancelled', appt.patient_name)}
                                  title="İptal Et"
                                  aria-label={`${appt.patient_name} randevusunu iptal et`}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors disabled:opacity-50"
                                >
                                  <XMarkIcon className="w-4 h-4" />
                                  <span className="hidden sm:inline">İptal</span>
                                </button>
                              </>
                            )}
                            {appt.status === 'Confirmed' && (
                              <>
                                <button
                                  type="button"
                                  disabled={isUpdating}
                                  onClick={() => openStatusModal(appt.id, 'Completed', appt.patient_name)}
                                  title="Tamamlandı İşaretle"
                                  aria-label={`${appt.patient_name} randevusunu tamamla`}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-blue-700 bg-blue-50 hover:bg-blue-100 border border-blue-200 transition-colors disabled:opacity-50"
                                >
                                  <CheckBadgeIcon className="w-4 h-4" />
                                  <span className="hidden sm:inline">Tamamla</span>
                                </button>
                                <button
                                  type="button"
                                  disabled={isUpdating}
                                  onClick={() => openStatusModal(appt.id, 'Cancelled', appt.patient_name)}
                                  title="İptal Et"
                                  aria-label={`${appt.patient_name} randevusunu iptal et`}
                                  className="inline-flex items-center gap-1 px-2.5 py-1.5 rounded-lg text-xs font-semibold text-rose-700 bg-rose-50 hover:bg-rose-100 border border-rose-200 transition-colors disabled:opacity-50"
                                >
                                  <XMarkIcon className="w-4 h-4" />
                                </button>
                              </>
                            )}
                            {(appt.status === 'Completed' || appt.status === 'Cancelled') && (
                              <span className="text-xs text-slate-400">—</span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
};

export default DashboardMain;
