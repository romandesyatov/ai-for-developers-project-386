import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AdminPage from '../src/app/admin/page';

interface StoredMeetingType {
  id: number;
  name: string;
  durationMinutes: number;
}

interface StoredBooking {
  id: number;
  slotId: number;
  guestName: string;
  meetingTypeId: number;
  meetingTypeName: string;
  startUtc: string;
}

const api = vi.hoisted(() => ({
  fetchMeetingTypes: vi.fn(),
  fetchBookings: vi.fn(),
  createMeetingType: vi.fn(),
  createSlot: vi.fn(),
}));

vi.mock('../src/lib/api', () => ({
  fetchMeetingTypes: api.fetchMeetingTypes,
  fetchBookings: api.fetchBookings,
  createMeetingType: api.createMeetingType,
  createSlot: api.createSlot,
}));

describe('AdminPage', () => {
  beforeEach(() => {
    api.fetchMeetingTypes.mockReset();
    api.fetchBookings.mockReset();
    api.createMeetingType.mockReset();
    api.createSlot.mockReset();
    api.fetchBookings.mockResolvedValue([]);
  });

  afterEach(() => {
    cleanup();
  });

  it('shows the name and duration of each meeting type', async () => {
    api.fetchMeetingTypes.mockResolvedValue([
      { id: 1, name: 'Консультация', durationMinutes: 30 },
      { id: 2, name: 'Созвон с командой', durationMinutes: 60 },
    ]);

    render(<AdminPage />);

    expect(screen.getByRole('heading', { level: 1, name: 'Управление расписанием' })).toBeTruthy();

    const items = await screen.findAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(items[0]?.textContent).toContain('Консультация');
    expect(items[0]?.textContent).toContain('30 мин');
    expect(items[1]?.textContent).toContain('Созвон с командой');
    expect(items[1]?.textContent).toContain('60 мин');
  });

  it('creates a meeting type and shows it in the list', async () => {
    let stored: StoredMeetingType[] = [];
    api.fetchMeetingTypes.mockImplementation(async () => stored);
    api.createMeetingType.mockImplementation(
      async (input: { name: string; durationMinutes: number }) => {
        const created = { id: stored.length + 1, ...input };
        stored = [...stored, created];
        return created;
      },
    );

    render(<AdminPage />);
    await screen.findByText('Типы встреч ещё не созданы.');

    fireEvent.change(screen.getByLabelText('Название'), { target: { value: 'Разбор задачи' } });
    fireEvent.change(screen.getByLabelText('Длительность, минут'), { target: { value: '45' } });
    fireEvent.click(screen.getByRole('button', { name: 'Создать тип встречи' }));

    await waitFor(() => {
      expect(api.createMeetingType).toHaveBeenCalledWith({
        name: 'Разбор задачи',
        durationMinutes: 45,
      });
    });

    const items = await screen.findAllByRole('listitem');
    expect(items).toHaveLength(1);
    expect(items[0]?.textContent).toContain('Разбор задачи');
    expect(items[0]?.textContent).toContain('45 мин');
    expect(screen.queryByText('Типы встреч ещё не созданы.')).toBeNull();
  });

  it('shows the validation error message returned by the API', async () => {
    api.fetchMeetingTypes.mockResolvedValue([]);
    const serverMessage = 'Сообщение об ошибке от API: название обязательно';
    api.createMeetingType.mockRejectedValue(new Error(serverMessage));

    render(<AdminPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Создать тип встречи' }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe(serverMessage);
    expect(screen.getAllByText(serverMessage)).toHaveLength(1);
  });

  it('creates a slot from a meeting type, date and time and confirms it', async () => {
    api.fetchMeetingTypes.mockResolvedValue([{ id: 1, name: 'Консультация', durationMinutes: 45 }]);
    api.createSlot.mockResolvedValue({
      id: 5,
      meetingTypeId: 1,
      startUtc: '2027-01-05T15:17:00.000Z',
    });

    render(<AdminPage />);
    await screen.findByRole('listitem');

    fireEvent.change(screen.getByLabelText('Тип встречи'), { target: { value: '1' } });
    fireEvent.change(screen.getByLabelText('Дата'), { target: { value: '2027-01-05' } });
    fireEvent.change(screen.getByLabelText('Время'), { target: { value: '10:17' } });
    fireEvent.click(screen.getByRole('button', { name: 'Создать слот' }));

    await waitFor(() => {
      expect(api.createSlot).toHaveBeenCalledWith({
        meetingTypeId: 1,
        start: '2027-01-05T10:17',
      });
    });
    expect(await screen.findByText('Слот создан.')).toBeTruthy();
  });

  it('shows the validation error message returned when creating a slot', async () => {
    api.fetchMeetingTypes.mockResolvedValue([{ id: 1, name: 'Консультация', durationMinutes: 45 }]);
    const serverMessage = 'Слот пересекается с существующим слотом';
    api.createSlot.mockRejectedValue(new Error(serverMessage));

    render(<AdminPage />);
    await screen.findByRole('listitem');

    fireEvent.change(screen.getByLabelText('Тип встречи'), { target: { value: '1' } });
    fireEvent.change(screen.getByLabelText('Дата'), { target: { value: '2027-01-05' } });
    fireEvent.change(screen.getByLabelText('Время'), { target: { value: '10:17' } });
    fireEvent.click(screen.getByRole('button', { name: 'Создать слот' }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe(serverMessage);
  });

  it('shows all guest bookings with guest name, meeting type and slot time', async () => {
    const firstStart = new Date(2027, 0, 5, 10, 0).toISOString();
    const secondStart = new Date(2027, 0, 6, 14, 30).toISOString();
    api.fetchMeetingTypes.mockResolvedValue([]);
    api.fetchBookings.mockResolvedValue([
      {
        id: 1,
        slotId: 10,
        guestName: 'Иван',
        meetingTypeId: 1,
        meetingTypeName: 'Консультация',
        startUtc: firstStart,
      },
      {
        id: 2,
        slotId: 11,
        guestName: 'Пётр',
        meetingTypeId: 2,
        meetingTypeName: 'Созвон с командой',
        startUtc: secondStart,
      },
    ]);

    render(<AdminPage />);

    expect(screen.getByRole('heading', { level: 2, name: 'Записи гостей' })).toBeTruthy();
    const list = await screen.findByRole('list', { name: 'Все записи' });
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(items[0]?.textContent).toContain('Иван');
    expect(items[0]?.textContent).toContain('Консультация');
    expect(items[0]?.textContent).toContain('05.01.2027, 10:00');
    expect(items[0]?.querySelector('time')?.getAttribute('datetime')).toBe(firstStart);
    expect(items[1]?.textContent).toContain('Пётр');
    expect(items[1]?.textContent).toContain('Созвон с командой');
    expect(items[1]?.textContent).toContain('06.01.2027, 14:30');
    expect(items[1]?.querySelector('time')?.getAttribute('datetime')).toBe(secondStart);
  });

  it('shows an empty state when there are no bookings', async () => {
    api.fetchMeetingTypes.mockResolvedValue([]);
    api.fetchBookings.mockResolvedValue([]);

    render(<AdminPage />);

    expect(await screen.findByText('Записей пока нет.')).toBeTruthy();
  });

  it('shows a new guest booking after confirmation when the page is opened again', async () => {
    api.fetchMeetingTypes.mockResolvedValue([]);
    let storedBookings: StoredBooking[] = [];
    api.fetchBookings.mockImplementation(async () => storedBookings);

    const { unmount } = render(<AdminPage />);
    await screen.findByText('Записей пока нет.');
    unmount();

    const startUtc = new Date(2027, 0, 5, 10, 0).toISOString();
    storedBookings = [
      {
        id: 3,
        slotId: 12,
        guestName: 'Анна',
        meetingTypeId: 1,
        meetingTypeName: 'Консультация',
        startUtc,
      },
    ];

    render(<AdminPage />);

    const list = await screen.findByRole('list', { name: 'Все записи' });
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(1);
    expect(items[0]?.textContent).toContain('Анна');
    expect(items[0]?.textContent).toContain('Консультация');
    expect(items[0]?.textContent).toContain('05.01.2027, 10:00');
  });
});
