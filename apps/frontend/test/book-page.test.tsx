import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import BookPage from '../src/app/book/page';

const api = vi.hoisted(() => ({
  fetchAvailableMeetingTypes: vi.fn(),
  fetchSlots: vi.fn(),
  createBooking: vi.fn(),
}));

vi.mock('../src/lib/api', () => ({
  fetchAvailableMeetingTypes: api.fetchAvailableMeetingTypes,
  fetchSlots: api.fetchSlots,
  createBooking: api.createBooking,
}));

const formatLocalTime = (iso: string): string => {
  const date = new Date(iso);
  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
};

const selectFirstDay = async () => {
  const dayButton = await screen.findByRole('button', { name: '5 января, вт' });
  fireEvent.click(dayButton);
};

describe('BookPage', () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(new Date(2027, 0, 5, 8, 0, 0));
    api.fetchAvailableMeetingTypes.mockReset();
    api.fetchSlots.mockReset();
    api.createBooking.mockReset();
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it('shows only available meeting types with their duration', async () => {
    api.fetchAvailableMeetingTypes.mockResolvedValue([
      { id: 1, name: 'Консультация', durationMinutes: 30 },
      { id: 2, name: 'Созвон с командой', durationMinutes: 60 },
    ]);

    render(<BookPage />);

    expect(screen.getByRole('heading', { level: 1, name: 'Запись на звонок' })).toBeTruthy();
    const first = await screen.findByRole('button', { name: /Консультация/ });
    expect(first.textContent).toContain('30 мин');
    const second = screen.getByRole('button', { name: /Созвон с командой/ });
    expect(second.textContent).toContain('60 мин');
    expect(screen.queryByText(/Личный кабинет/i)).toBeNull();
  });

  it('opens a 14-day calendar after choosing a meeting type', async () => {
    api.fetchAvailableMeetingTypes.mockResolvedValue([
      { id: 1, name: 'Консультация', durationMinutes: 30 },
    ]);

    render(<BookPage />);
    fireEvent.click(await screen.findByRole('button', { name: /Консультация/ }));

    const calendar = screen.getByRole('group', { name: 'Календарь на 14 дней' });
    const dayButtons = within(calendar).getAllByRole('button');
    expect(dayButtons).toHaveLength(14);
    expect(dayButtons[0]?.textContent).toBe('5 января, вт');
    expect(dayButtons[13]?.textContent).toBe('18 января, пн');
  });

  it('shows only free slots for the selected day in the browser timezone', async () => {
    const freeStart = '2027-01-05T15:00:00.000Z';
    const bookedStart = '2027-01-05T16:00:00.000Z';
    const pastStart = '2000-01-01T10:00:00.000Z';
    api.fetchAvailableMeetingTypes.mockResolvedValue([
      { id: 1, name: 'Консультация', durationMinutes: 30 },
    ]);
    api.fetchSlots.mockResolvedValue([
      { id: 10, meetingTypeId: 1, startUtc: freeStart, booked: false, guestName: null },
      { id: 11, meetingTypeId: 1, startUtc: bookedStart, booked: true, guestName: 'Иван' },
      { id: 12, meetingTypeId: 1, startUtc: pastStart, booked: false, guestName: null },
    ]);

    render(<BookPage />);
    fireEvent.click(await screen.findByRole('button', { name: /Консультация/ }));
    await selectFirstDay();

    await waitFor(() => {
      expect(api.fetchSlots).toHaveBeenCalledWith('2027-01-05', {
        meetingTypeId: 1,
        availableOnly: true,
      });
    });

    const freeButton = await screen.findByRole('button', { name: formatLocalTime(freeStart) });
    expect(freeButton.querySelector('time')?.getAttribute('datetime')).toBe(freeStart);
    expect(screen.queryByRole('button', { name: formatLocalTime(bookedStart) })).toBeNull();
    expect(screen.queryByRole('button', { name: formatLocalTime(pastStart) })).toBeNull();
  });

  it('books a slot with the guest name and shows confirmation', async () => {
    api.fetchAvailableMeetingTypes.mockResolvedValue([
      { id: 1, name: 'Консультация', durationMinutes: 30 },
    ]);
    const slotStart = '2027-01-05T15:00:00.000Z';
    api.fetchSlots.mockResolvedValue([
      { id: 10, meetingTypeId: 1, startUtc: slotStart, booked: false, guestName: null },
    ]);
    api.createBooking.mockResolvedValue({ id: 3, slotId: 10, guestName: 'Иван' });

    render(<BookPage />);
    fireEvent.click(await screen.findByRole('button', { name: /Консультация/ }));
    await selectFirstDay();
    fireEvent.click(await screen.findByRole('button', { name: formatLocalTime(slotStart) }));

    fireEvent.change(screen.getByLabelText('Ваше имя'), { target: { value: 'Иван' } });
    fireEvent.click(screen.getByRole('button', { name: 'Подтвердить запись' }));

    await waitFor(() => {
      expect(api.createBooking).toHaveBeenCalledWith({ slotId: 10, guestName: 'Иван' });
    });

    const confirmation = await screen.findByRole('status');
    expect(confirmation.textContent).toContain('Запись подтверждена');
    expect(confirmation.textContent).toContain('Иван');
    expect(confirmation.textContent).toContain('Консультация');
    expect(screen.queryByRole('button', { name: formatLocalTime(slotStart) })).toBeNull();
  });

  it('shows the API error message when booking cannot be completed', async () => {
    api.fetchAvailableMeetingTypes.mockResolvedValue([
      { id: 1, name: 'Консультация', durationMinutes: 30 },
    ]);
    const slotStart = '2027-01-05T15:00:00.000Z';
    api.fetchSlots.mockResolvedValue([
      { id: 10, meetingTypeId: 1, startUtc: slotStart, booked: false, guestName: null },
    ]);
    api.createBooking.mockRejectedValue(new Error('Имя гостя не может быть пустым'));

    render(<BookPage />);
    fireEvent.click(await screen.findByRole('button', { name: /Консультация/ }));
    await selectFirstDay();
    fireEvent.click(await screen.findByRole('button', { name: formatLocalTime(slotStart) }));
    fireEvent.click(screen.getByRole('button', { name: 'Подтвердить запись' }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe('Имя гостя не может быть пустым');
    expect(screen.queryByRole('status')).toBeNull();
  });

  it('shows an empty state when no available meeting types exist', async () => {
    api.fetchAvailableMeetingTypes.mockResolvedValue([]);

    render(<BookPage />);

    expect(await screen.findByText('Сейчас нет доступных типов встреч.')).toBeTruthy();
  });
});
