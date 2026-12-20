import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Sidebar from '../components/Sidebar';
import Header from '../components/Header';
import DashboardMain from '../components/DashboardMain';
import apiClient, { extractApiError } from '../api/client';
import { useAuth } from '../context/useAuth';

const Dashboard = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const [activeSection, setActiveSection] = useState('overview');
  const [appointments, setAppointments] = useState([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState(null);
  const [filterStatus, setFilterStatus] = useState('All');
  const [searchQuery, setSearchQuery] = useState('');
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);

  const fetchAppointments = useCallback(async () => {
    setIsLoading(true);
    setError(null);
    try {
      const response = await apiClient.get('/appointments/');
      setAppointments(response.data || []);
    } catch (err) {
      setError(extractApiError(err, 'Randevular yüklenirken bir hata oluştu.'));
    } finally {
      setIsLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchAppointments();
  }, [fetchAppointments]);

  const handleUpdateStatus = async (id, newStatus) => {
    const response = await apiClient.patch(`/appointments/${id}/`, { status: newStatus });
    setAppointments((prev) =>
      prev.map((appt) => (appt.id === id ? response.data : appt))
    );
  };

  const handleAppointmentCreated = (created) => {
    setAppointments((prev) => [created, ...prev]);
  };

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const pendingAppointments = useMemo(
    () => appointments.filter((appt) => appt.status === 'Pending'),
    [appointments]
  );

  return (
    <div className="flex h-screen bg-slate-50 font-sans text-slate-800 overflow-hidden">
      <Sidebar
        user={user}
        activeSection={activeSection}
        onSelectSection={setActiveSection}
        onLogout={handleLogout}
        isMobileOpen={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
      />
      <div className="flex-1 flex flex-col overflow-hidden min-w-0">
        <Header
          user={user}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          pendingAppointments={pendingAppointments}
          onSelectPendingNotification={() => {
            setActiveSection('appointments');
            setFilterStatus('Pending');
          }}
          onOpenSettings={() => setActiveSection('settings')}
          onLogout={handleLogout}
          onOpenMobileSidebar={() => setIsMobileSidebarOpen(true)}
        />
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          <DashboardMain
            user={user}
            activeSection={activeSection}
            appointments={appointments}
            isLoading={isLoading}
            error={error}
            filterStatus={filterStatus}
            onFilterChange={setFilterStatus}
            searchQuery={searchQuery}
            onRetry={fetchAppointments}
            onUpdateStatus={handleUpdateStatus}
            onAppointmentCreated={handleAppointmentCreated}
          />
        </main>
      </div>
    </div>
  );
};

export default Dashboard;
