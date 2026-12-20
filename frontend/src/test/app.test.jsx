import { MemoryRouter } from 'react-router-dom';
import { render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { beforeEach, describe, expect, it, vi } from 'vitest';

vi.mock('../api/client', async () => {
  const actual = await vi.importActual('../api/client');
  return {
    ...actual,
    ensureCsrfToken: vi.fn().mockResolvedValue('mock-csrf-token'),
    setSessionExpiredHandler: vi.fn(),
    default: {
      get: vi.fn(),
      post: vi.fn(),
      patch: vi.fn(),
      delete: vi.fn(),
    },
  };
});

import apiClient from '../api/client';
import { AuthProvider } from '../context/AuthContext';
import { AppRoutes } from '../App';
import LoginForm from '../components/auth/LoginForm';
import RegisterForm from '../components/auth/RegisterForm';

function renderWithRouter(initialRoute = '/') {
  return render(
    <MemoryRouter initialEntries={[initialRoute]}>
      <AuthProvider>
        <AppRoutes />
      </AuthProvider>
    </MemoryRouter>
  );
}

describe('VitaCare Poliklinik Frontend Suite', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
  });

  it('submits LoginForm credentials and renders error banner cleanly', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();

    render(<LoginForm onSubmit={onSubmit} isLoading={false} error="Geçersiz bilgiler" />);
    expect(screen.getByRole('alert')).toHaveTextContent('Geçersiz bilgiler');

    await user.type(screen.getByLabelText(/E-posta Adresi/i), 'test@example.com');
    await user.type(screen.getByLabelText(/^Şifre$/i), 'StrongPass1!');
    await user.click(screen.getByRole('button', { name: /Portala Giriş Yap/i }));

    expect(onSubmit).toHaveBeenCalledWith({
      email: 'test@example.com',
      password: 'StrongPass1!',
    });
  });

  it('validates password complexity and mismatch in RegisterForm', async () => {
    const user = userEvent.setup();
    const onSubmit = vi.fn();

    render(<RegisterForm onSubmit={onSubmit} isLoading={false} error={null} />);

    await user.type(screen.getByLabelText(/^Ad$/i), 'Deniz');
    await user.type(screen.getByLabelText(/^Soyad$/i), 'Kaya');
    await user.type(screen.getByLabelText(/E-posta Adresi/i), 'deniz@example.com');
    await user.type(screen.getByLabelText(/^Şifre$/i), 'weak');
    await user.type(screen.getByLabelText(/Şifre Tekrar/i), 'different');
    await user.click(screen.getByRole('button', { name: /Hesap Oluştur/i }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText(/En az 8 karakter olmalıdır/i)).toBeInTheDocument();
    expect(screen.getByText(/Şifreler birbiriyle eşleşmiyor/i)).toBeInTheDocument();
  });

  it('redirects unauthenticated users away from protected /dashboard to /login', async () => {
    apiClient.get.mockRejectedValueOnce({ response: { status: 401 } });

    renderWithRouter('/dashboard');

    await waitFor(() => {
      expect(screen.getByRole('button', { name: /Portala Giriş Yap/i })).toBeInTheDocument();
    });
  });

  it('restores patient auth state via /auth/me/, blocks /dashboard, and stores no tokens in localStorage', async () => {
    apiClient.get.mockImplementation((url) => {
      if (url === '/auth/me/') {
        return Promise.resolve({
          data: {
            id: 10,
            email: 'patient@example.com',
            first_name: 'Mert',
            last_name: 'Aydin',
            full_name: 'Mert Aydin',
            role: 'patient',
          },
        });
      }
      if (url === '/accounts/doctors/') {
        return Promise.resolve({ data: [] });
      }
      if (url === '/appointments/') {
        return Promise.resolve({ data: [] });
      }
      return Promise.resolve({ data: [] });
    });

    renderWithRouter('/dashboard');

    await waitFor(() => {
      expect(screen.getByText(/Hasta Randevu Portalı/i)).toBeInTheDocument();
    });
    expect(localStorage.getItem('access_token')).toBeNull();
    expect(localStorage.getItem('refresh_token')).toBeNull();
  });

  it('loads real doctors and available/booked slots in AppointmentPage and submits booking with notes', async () => {
    const user = userEvent.setup();

    apiClient.get.mockImplementation((url) => {
      if (url === '/auth/me/') {
        return Promise.resolve({
          data: {
            id: 11,
            email: 'patient@example.com',
            first_name: 'Selin',
            last_name: 'Yilmaz',
            full_name: 'Selin Yilmaz',
            role: 'patient',
          },
        });
      }
      if (url === '/accounts/doctors/') {
        return Promise.resolve({
          data: [
            {
              id: 42,
              first_name: 'Kemal',
              last_name: 'Arslan',
              full_name: 'Dr. Kemal Arslan',
              specialty_polyclinic: 'Kardiyoloji',
            },
          ],
        });
      }
      if (url === '/appointments/') {
        return Promise.resolve({ data: [] });
      }
      if (url === '/appointments/available-slots/') {
        return Promise.resolve({
          data: {
            doctor: 42,
            date: '2027-01-15',
            available_slots: ['09:00'],
            booked_slots: ['10:00'],
            all_slots: [
              { time: '09:00', available: true, booked: false, past: false },
              { time: '10:00', available: false, booked: true, past: false },
            ],
          },
        });
      }
      return Promise.resolve({ data: [] });
    });

    apiClient.post.mockResolvedValueOnce({
      status: 201,
      data: {
        id: 99,
        doctor: 42,
        doctor_name: 'Dr. Kemal Arslan',
        category: 'Kardiyoloji',
        appointment_date: '2027-01-15',
        appointment_time: '09:00:00',
        status: 'Pending',
        notes: 'Kontrol muayenesi',
      },
    });

    renderWithRouter('/appointment');

    await waitFor(() => {
      expect(screen.getByText(/Dr. Kemal Arslan/i)).toBeInTheDocument();
    });

    await user.selectOptions(screen.getByLabelText(/Bölüm \/ Muayene Türü/i), 'Kardiyoloji');
    await user.selectOptions(screen.getByLabelText(/^Doktor$/i), '42');
    await user.type(screen.getByLabelText(/^Tarih$/i), '2027-01-15');

    await waitFor(() => {
      expect(screen.getByRole('button', { name: '09:00' })).toBeEnabled();
      expect(screen.getByRole('button', { name: /10:00/i })).toBeDisabled();
    });

    await user.click(screen.getByRole('button', { name: '09:00' }));
    await user.type(screen.getByLabelText(/Ek Notlar/i), 'Kontrol muayenesi');
    await user.click(screen.getByRole('button', { name: /Randevuyu Onayla/i }));

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith('/appointments/', {
        category: 'Kardiyoloji',
        doctor: 42,
        appointment_date: '2027-01-15',
        appointment_time: '09:00',
        notes: 'Kontrol muayenesi',
      });
      expect(screen.getByRole('status')).toHaveTextContent(/Randevunuz başarıyla oluşturuldu/i);
    });
  });

  it('displays Dashboard empty state, real doctor name, and handles API error cleanly', async () => {
    apiClient.get.mockImplementation((url) => {
      if (url === '/auth/me/') {
        return Promise.resolve({
          data: {
            id: 3,
            email: 'doc@example.com',
            first_name: 'Kerem',
            last_name: 'Turan',
            full_name: 'Kerem Turan',
            role: 'doctor',
            specialty_polyclinic: 'Dahiliye',
          },
        });
      }
      if (url === '/appointments/') {
        return Promise.resolve({ data: [] });
      }
      return Promise.resolve({ data: [] });
    });

    renderWithRouter('/dashboard');

    await waitFor(() => {
      expect(screen.getByText(/Hoş geldiniz, Dr. Kerem Turan/i)).toBeInTheDocument();
      expect(screen.getByText(/Seçilen kriterlere uygun randevu bulunamadı/i)).toBeInTheDocument();
    });
    // Ensure old hardcoded mock values are gone
    expect(screen.queryByText(/Dr. Yılmaz/i)).not.toBeInTheDocument();
    expect(screen.queryByText(/New Patients This Week/i)).not.toBeInTheDocument();
  });

  it('shows API error state in Dashboard when fetching appointments fails', async () => {
    apiClient.get.mockImplementation((url) => {
      if (url === '/auth/me/') {
        return Promise.resolve({
          data: {
            id: 3,
            email: 'doc@example.com',
            first_name: 'Kerem',
            last_name: 'Turan',
            full_name: 'Kerem Turan',
            role: 'doctor',
            specialty_polyclinic: 'Dahiliye',
          },
        });
      }
      if (url === '/appointments/') {
        return Promise.reject({ response: { data: { detail: 'Sunucu hatası oluştu.' } } });
      }
      return Promise.resolve({ data: [] });
    });

    renderWithRouter('/dashboard');

    await waitFor(() => {
      expect(screen.getByRole('alert')).toHaveTextContent('Sunucu hatası oluştu.');
    });
  });

  it('logs out user and redirects to /login', async () => {
    const user = userEvent.setup();

    apiClient.get.mockImplementation((url) => {
      if (url === '/auth/me/') {
        return Promise.resolve({
          data: {
            id: 3,
            email: 'doc@example.com',
            first_name: 'Kerem',
            last_name: 'Turan',
            full_name: 'Kerem Turan',
            role: 'doctor',
            specialty_polyclinic: 'Dahiliye',
          },
        });
      }
      if (url === '/appointments/') {
        return Promise.resolve({ data: [] });
      }
      return Promise.resolve({ data: [] });
    });

    apiClient.post.mockResolvedValueOnce({ status: 200, data: { message: 'Successfully logged out.' } });

    renderWithRouter('/dashboard');

    await waitFor(() => {
      expect(screen.getByText(/Hoş geldiniz, Dr. Kerem Turan/i)).toBeInTheDocument();
    });

    await user.click(screen.getByRole('button', { name: /Çıkış Yap/i }));

    await waitFor(() => {
      expect(apiClient.post).toHaveBeenCalledWith('/auth/logout/');
      expect(screen.getByRole('button', { name: /Portala Giriş Yap/i })).toBeInTheDocument();
    });
  });
});
