import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import AdminPage from '../src/app/admin/page';

interface StoredMeetingType {
  id: number;
  name: string;
  durationMinutes: number;
}

const api = vi.hoisted(() => ({
  fetchMeetingTypes: vi.fn(),
  createMeetingType: vi.fn(),
  createSlot: vi.fn(),
}));

vi.mock('../src/lib/api', () => ({
  fetchMeetingTypes: api.fetchMeetingTypes,
  createMeetingType: api.createMeetingType,
  createSlot: api.createSlot,
}));

describe('AdminPage', () => {
  beforeEach(() => {
    api.fetchMeetingTypes.mockReset();
    api.createMeetingType.mockReset();
    api.createSlot.mockReset();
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
});
