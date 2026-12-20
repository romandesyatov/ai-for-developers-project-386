import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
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
  deleteMeetingType: vi.fn(),
  createSlot: vi.fn(),
}));

vi.mock('../src/lib/api', () => ({
  fetchMeetingTypes: api.fetchMeetingTypes,
  createMeetingType: api.createMeetingType,
  deleteMeetingType: api.deleteMeetingType,
  createSlot: api.createSlot,
}));

describe('AdminPage', () => {
  beforeEach(() => {
    api.fetchMeetingTypes.mockReset();
    api.createMeetingType.mockReset();
    api.deleteMeetingType.mockReset();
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
});
