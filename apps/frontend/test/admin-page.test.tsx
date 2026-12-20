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
  deleteMeetingType: vi.fn(),
  createSlot: vi.fn(),
  fetchSlots: vi.fn(),
  deleteSlot: vi.fn(),
}));

vi.mock('../src/lib/api', () => ({
  fetchMeetingTypes: api.fetchMeetingTypes,
  fetchBookings: api.fetchBookings,
  createMeetingType: api.createMeetingType,
  deleteMeetingType: api.deleteMeetingType,
  createSlot: api.createSlot,
  fetchSlots: api.fetchSlots,
  deleteSlot: api.deleteSlot,
}));

const formatLocalTime = (iso: string): string => {
  const date = new Date(iso);
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
};

const slotList = () => screen.getByRole('list', { name: 'Слоты дня' });

describe('AdminPage', () => {
  beforeEach(() => {
    api.fetchMeetingTypes.mockReset();
    api.fetchBookings.mockReset();
    api.createMeetingType.mockReset();
    api.deleteMeetingType.mockReset();
    api.createSlot.mockReset();
    api.fetchSlots.mockReset();
    api.deleteSlot.mockReset();
    api.fetchBookings.mockResolvedValue([]);
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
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

  it('deletes a meeting type from the list and from the slot type selector', async () => {
    api.fetchMeetingTypes.mockResolvedValue([
      { id: 1, name: 'Консультация', durationMinutes: 30 },
      { id: 2, name: 'Созвон с командой', durationMinutes: 60 },
    ]);
    api.deleteMeetingType.mockResolvedValue(undefined);

    render(<AdminPage />);
    const initialItems = await screen.findAllByRole('listitem');
    fireEvent.change(screen.getByLabelText('Тип встречи'), { target: { value: '1' } });

    const targetItem = initialItems.find((item) => item.textContent?.includes('Консультация'));
    expect(targetItem).toBeTruthy();
    fireEvent.click(within(targetItem as HTMLElement).getByRole('button', { name: 'Удалить' }));

    await waitFor(() => {
      expect(api.deleteMeetingType).toHaveBeenCalledWith(1);
    });

    await waitFor(() => {
      expect(screen.getAllByRole('listitem')).toHaveLength(1);
    });
    const text = screen.getAllByRole('listitem')[0]?.textContent;
    expect(text).toContain('Созвон с командой');
    expect(screen.queryByRole('option', { name: /Консультация/ })).toBeNull();
    const slotTypeSelect = screen.getByLabelText('Тип встречи') as HTMLSelectElement;
    expect(slotTypeSelect.value).toBe('');
  });

  it('shows the API error message and keeps the meeting type when deletion fails', async () => {
    api.fetchMeetingTypes.mockResolvedValue([{ id: 1, name: 'Консультация', durationMinutes: 30 }]);
    const serverMessage = 'Тип встречи не найден';
    api.deleteMeetingType.mockRejectedValue(new Error(serverMessage));

    render(<AdminPage />);
    const item = await screen.findByRole('listitem');
    fireEvent.click(within(item).getByRole('button', { name: 'Удалить' }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe(serverMessage);
    expect(screen.getByRole('listitem').textContent).toContain('Консультация');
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

  it('shows all slots of the selected day, including booked ones with guest names', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2027, 0, 5, 12, 0, 0));
    api.fetchMeetingTypes.mockResolvedValue([{ id: 1, name: 'Консультация', durationMinutes: 30 }]);
    const freeStart = new Date(2027, 0, 5, 13, 0, 0).toISOString();
    const bookedStart = new Date(2027, 0, 5, 14, 0, 0).toISOString();
    api.fetchSlots.mockResolvedValue([
      { id: 10, meetingTypeId: 1, startUtc: freeStart, booked: false, guestName: null },
      { id: 11, meetingTypeId: 1, startUtc: bookedStart, booked: true, guestName: 'Иван' },
    ]);

    render(<AdminPage />);
    await screen.findByRole('listitem');
    fireEvent.change(screen.getByLabelText('День'), { target: { value: '2027-01-05' } });

    await waitFor(() => {
      expect(api.fetchSlots).toHaveBeenCalledWith('2027-01-05');
    });
    const items = within(slotList()).getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(items[0]?.textContent).toContain(formatLocalTime(freeStart));
    expect(items[0]?.textContent).toContain('Консультация');
    expect(items[1]?.textContent).toContain(formatLocalTime(bookedStart));
    expect(items[1]?.textContent).toContain('Иван');
    expect(within(items[1] as HTMLElement).queryByRole('button', { name: /Удалить/ })).toBeNull();
    expect(within(items[0] as HTMLElement).getByRole('button', { name: /Удалить/ })).toBeTruthy();
  });

  it('marks booked, current and past slots when rendering the day', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2027, 0, 5, 12, 0, 0));
    api.fetchMeetingTypes.mockResolvedValue([{ id: 1, name: 'Консультация', durationMinutes: 30 }]);
    const pastStart = new Date(2027, 0, 5, 10, 0, 0).toISOString();
    const currentStart = new Date(2027, 0, 5, 11, 45, 0).toISOString();
    const bookedStart = new Date(2027, 0, 5, 14, 0, 0).toISOString();
    const freeStart = new Date(2027, 0, 5, 15, 0, 0).toISOString();
    api.fetchSlots.mockResolvedValue([
      { id: 10, meetingTypeId: 1, startUtc: pastStart, booked: false, guestName: null },
      { id: 11, meetingTypeId: 1, startUtc: currentStart, booked: false, guestName: null },
      { id: 12, meetingTypeId: 1, startUtc: bookedStart, booked: true, guestName: 'Иван' },
      { id: 13, meetingTypeId: 1, startUtc: freeStart, booked: false, guestName: null },
    ]);

    render(<AdminPage />);
    await screen.findByRole('listitem');
    fireEvent.change(screen.getByLabelText('День'), { target: { value: '2027-01-05' } });
    await waitFor(() => {
      expect(api.fetchSlots).toHaveBeenCalledWith('2027-01-05');
    });

    const items = within(slotList()).getAllByRole('listitem');
    expect(items[0]?.className).toContain('slot--past');
    expect(items[0]?.textContent).toContain('Прошедший');
    expect(items[1]?.className).toContain('slot--current');
    expect(items[1]?.textContent).toContain('Текущий');
    expect(items[2]?.className).toContain('slot--booked');
    expect(items[2]?.textContent).toContain('Занят');
    expect(items[2]?.textContent).toContain('Иван');
    expect(items[3]?.className).not.toContain('slot--past');
    expect(items[3]?.className).not.toContain('slot--current');
    expect(items[3]?.className).not.toContain('slot--booked');
    expect(api.fetchSlots).toHaveBeenCalledTimes(1);
  });

  it('deletes a free slot and removes it from the day schedule', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2027, 0, 5, 12, 0, 0));
    api.fetchMeetingTypes.mockResolvedValue([{ id: 1, name: 'Консультация', durationMinutes: 30 }]);
    const firstStart = new Date(2027, 0, 5, 13, 0, 0).toISOString();
    const secondStart = new Date(2027, 0, 5, 14, 0, 0).toISOString();
    api.fetchSlots.mockResolvedValue([
      { id: 10, meetingTypeId: 1, startUtc: firstStart, booked: false, guestName: null },
      { id: 11, meetingTypeId: 1, startUtc: secondStart, booked: false, guestName: null },
    ]);
    api.deleteSlot.mockResolvedValue(undefined);

    render(<AdminPage />);
    await screen.findByRole('listitem');
    fireEvent.change(screen.getByLabelText('День'), { target: { value: '2027-01-05' } });
    await waitFor(() => {
      expect(api.fetchSlots).toHaveBeenCalledWith('2027-01-05');
    });

    const firstItem = within(slotList()).getAllByRole('listitem')[0] as HTMLElement;
    fireEvent.click(within(firstItem).getByRole('button', { name: /Удалить/ }));

    await waitFor(() => {
      expect(api.deleteSlot).toHaveBeenCalledWith(10);
    });
    await waitFor(() => {
      const items = within(slotList()).getAllByRole('listitem');
      expect(items).toHaveLength(1);
      expect(items[0]?.textContent).toContain(formatLocalTime(secondStart));
      expect(items[0]?.textContent).not.toContain(formatLocalTime(firstStart));
    });
  });

  it('shows the API error and keeps the slot when deletion is rejected', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2027, 0, 5, 12, 0, 0));
    api.fetchMeetingTypes.mockResolvedValue([{ id: 1, name: 'Консультация', durationMinutes: 30 }]);
    const slotStart = new Date(2027, 0, 5, 13, 0, 0).toISOString();
    api.fetchSlots.mockResolvedValue([
      { id: 10, meetingTypeId: 1, startUtc: slotStart, booked: false, guestName: null },
    ]);
    api.deleteSlot.mockRejectedValue(new Error('Нельзя удалить занятый слот'));

    render(<AdminPage />);
    await screen.findByRole('listitem');
    fireEvent.change(screen.getByLabelText('День'), { target: { value: '2027-01-05' } });
    await waitFor(() => {
      expect(api.fetchSlots).toHaveBeenCalledWith('2027-01-05');
    });

    const item = within(slotList()).getAllByRole('listitem')[0] as HTMLElement;
    fireEvent.click(within(item).getByRole('button', { name: /Удалить/ }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe('Нельзя удалить занятый слот');
    expect(within(slotList()).getAllByRole('listitem')).toHaveLength(1);
  });
});
