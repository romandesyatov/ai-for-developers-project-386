import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { AdminClient } from '../src/components/admin-client';

const actions = vi.hoisted(() => ({
  createMeetingTypeAction: vi.fn(),
  deleteMeetingTypeAction: vi.fn(),
  createSlotAction: vi.fn(),
  deleteSlotAction: vi.fn(),
}));

const navigation = vi.hoisted(() => ({
  push: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock('@/lib/actions', () => ({
  createMeetingTypeAction: actions.createMeetingTypeAction,
  deleteMeetingTypeAction: actions.deleteMeetingTypeAction,
  createSlotAction: actions.createSlotAction,
  deleteSlotAction: actions.deleteSlotAction,
}));

vi.mock('next/navigation', () => ({
  useRouter: () => navigation,
}));

const formValues = (formData: FormData): Record<string, string> =>
  Object.fromEntries(formData.entries()) as Record<string, string>;

const baseProps = {
  meetingTypes: [],
  bookings: [],
  ownerTimeZone: 'America/New_York',
  selectedDay: null,
  daySlots: [],
  nowMs: Date.parse('2027-01-05T17:00:00.000Z'),
};

const slotList = () => screen.getByRole('list', { name: 'Слоты дня' });

describe('AdminClient', () => {
  beforeEach(() => {
    actions.createMeetingTypeAction.mockReset();
    actions.deleteMeetingTypeAction.mockReset();
    actions.createSlotAction.mockReset();
    actions.deleteSlotAction.mockReset();
    navigation.push.mockReset();
    navigation.refresh.mockReset();
  });

  afterEach(() => {
    cleanup();
  });

  it('shows the name, duration and description of each meeting type', () => {
    render(
      <AdminClient
        {...baseProps}
        meetingTypes={[
          {
            id: 1,
            name: 'Консультация',
            description: 'Разберём задачу и наметим план',
            durationMinutes: 30,
          },
          { id: 2, name: 'Созвон с командой', description: '', durationMinutes: 60 },
        ]}
      />,
    );

    expect(screen.getByRole('heading', { level: 1, name: 'Управление расписанием' })).toBeTruthy();
    const items = screen.getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(items[0]?.textContent).toContain('Консультация');
    expect(items[0]?.textContent).toContain('30 мин');
    expect(items[0]?.textContent).toContain('Разберём задачу и наметим план');
    expect(items[1]?.textContent).toContain('Созвон с командой');
    expect(items[1]?.textContent).toContain('60 мин');
    expect(screen.getByText('Записей пока нет.')).toBeTruthy();
    expect(screen.getByText('Выберите день, чтобы посмотреть расписание.')).toBeTruthy();
  });

  it('shows the empty state when no meeting types exist', () => {
    render(<AdminClient {...baseProps} />);

    expect(screen.getByText('Типы встреч ещё не созданы.')).toBeTruthy();
  });

  it('shows the owner timezone next to the time field and under both block headings', () => {
    render(<AdminClient {...baseProps} />);

    const timeInput = screen.getByLabelText('Время');
    const describedBy = timeInput.getAttribute('aria-describedby');
    expect(describedBy).toBe('slot-time-zone');
    expect(document.getElementById(describedBy as string)?.textContent).toBe('(America/New_York)');
    expect(screen.getAllByText('Часовой пояс: America/New_York')).toHaveLength(2);
    expect(screen.getByText('Выберите день, чтобы посмотреть расписание.')).toBeTruthy();
    expect(screen.getByText('Записей пока нет.')).toBeTruthy();
  });

  it('submits a new meeting type to the server action and shows the refreshed list', async () => {
    actions.createMeetingTypeAction.mockResolvedValue({ status: 'success' });
    const { rerender } = render(<AdminClient {...baseProps} />);

    fireEvent.change(screen.getByLabelText('Название'), { target: { value: 'Разбор задачи' } });
    fireEvent.change(screen.getByLabelText('Описание'), {
      target: { value: 'Пройдёмся по коду и обсудим вопросы' },
    });
    fireEvent.change(screen.getByLabelText('Длительность, минут'), { target: { value: '45' } });
    fireEvent.click(screen.getByRole('button', { name: 'Создать тип встречи' }));

    await waitFor(() => {
      expect(actions.createMeetingTypeAction).toHaveBeenCalledTimes(1);
    });
    const [, formData] = actions.createMeetingTypeAction.mock.calls[0] as [unknown, FormData];
    expect(formValues(formData)).toEqual({
      name: 'Разбор задачи',
      description: 'Пройдёмся по коду и обсудим вопросы',
      durationMinutes: '45',
    });

    rerender(
      <AdminClient
        {...baseProps}
        meetingTypes={[
          {
            id: 1,
            name: 'Разбор задачи',
            description: 'Пройдёмся по коду и обсудим вопросы',
            durationMinutes: 45,
          },
        ]}
      />,
    );
    const item = screen.getByRole('listitem');
    expect(item.textContent).toContain('Разбор задачи — 45 мин');
    expect(item.textContent).toContain('Пройдёмся по коду и обсудим вопросы');
  });

  it('shows the validation error message returned by the create meeting type action', async () => {
    const serverMessage = 'Название типа встречи не может быть пустым';
    actions.createMeetingTypeAction.mockResolvedValue({ status: 'error', message: serverMessage });
    render(<AdminClient {...baseProps} />);

    fireEvent.click(screen.getByRole('button', { name: 'Создать тип встречи' }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe(serverMessage);
  });

  it('creates a slot through the server action and shows the refreshed day schedule', async () => {
    actions.createSlotAction.mockResolvedValue({
      status: 'success',
      slot: { id: 10, meetingTypeId: 1, startUtc: '2027-01-05T15:17:00.000Z' },
    });
    const meetingTypes = [{ id: 1, name: 'Консультация', description: '', durationMinutes: 45 }];
    const { rerender } = render(<AdminClient {...baseProps} meetingTypes={meetingTypes} />);

    fireEvent.change(screen.getByLabelText('Тип встречи'), { target: { value: '1' } });
    fireEvent.change(screen.getByLabelText('Дата'), { target: { value: '2027-01-05' } });
    fireEvent.change(screen.getByLabelText('Время'), { target: { value: '10:17' } });
    fireEvent.click(screen.getByRole('button', { name: 'Создать слот' }));

    await waitFor(() => {
      expect(actions.createSlotAction).toHaveBeenCalledTimes(1);
    });
    const [, formData] = actions.createSlotAction.mock.calls[0] as [unknown, FormData];
    expect(formValues(formData)).toEqual({
      meetingTypeId: '1',
      date: '2027-01-05',
      time: '10:17',
    });
    expect(await screen.findByText('Слот создан: 05.01.2027, 10:17 — Консультация.')).toBeTruthy();

    rerender(
      <AdminClient
        {...baseProps}
        meetingTypes={meetingTypes}
        selectedDay="2027-01-05"
        daySlots={[
          {
            id: 10,
            meetingTypeId: 1,
            meetingTypeName: 'Консультация',
            durationMinutes: 45,
            startUtc: '2027-01-05T15:17:00.000Z',
            booked: false,
            guestName: null,
          },
        ]}
      />,
    );
    expect(within(slotList()).getByRole('listitem').textContent).toContain('10:17');
  });

  it('shows the validation error message returned when creating a slot', async () => {
    const serverMessage = 'Слот пересекается с существующим слотом';
    actions.createSlotAction.mockResolvedValue({ status: 'error', message: serverMessage });
    render(
      <AdminClient
        {...baseProps}
        meetingTypes={[{ id: 1, name: 'Консультация', description: '', durationMinutes: 45 }]}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Создать слот' }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe(serverMessage);
  });

  it('deletes a meeting type and removes it from the selector after the server refreshes props', async () => {
    actions.deleteMeetingTypeAction.mockResolvedValue({ status: 'success' });
    const meetingTypes = [
      { id: 1, name: 'Консультация', description: '', durationMinutes: 30 },
      { id: 2, name: 'Созвон с командой', description: '', durationMinutes: 60 },
    ];
    const { rerender } = render(<AdminClient {...baseProps} meetingTypes={meetingTypes} />);
    fireEvent.change(screen.getByLabelText('Тип встречи'), { target: { value: '1' } });

    const targetItem = screen
      .getAllByRole('listitem')
      .find((item) => item.textContent?.includes('Консультация')) as HTMLElement;
    fireEvent.click(within(targetItem).getByRole('button', { name: 'Удалить' }));

    await waitFor(() => {
      expect(actions.deleteMeetingTypeAction).toHaveBeenCalledTimes(1);
    });
    const [, formData] = actions.deleteMeetingTypeAction.mock.calls[0] as [unknown, FormData];
    expect(formValues(formData)).toEqual({ id: '1' });

    rerender(
      <AdminClient
        {...baseProps}
        meetingTypes={[{ id: 2, name: 'Созвон с командой', description: '', durationMinutes: 60 }]}
      />,
    );
    expect(screen.getByRole('listitem').textContent).toContain('Созвон с командой');
    expect(screen.queryByRole('option', { name: /Консультация/ })).toBeNull();
    const slotTypeSelect = screen.getByLabelText('Тип встречи') as HTMLSelectElement;
    expect(slotTypeSelect.value).toBe('');
  });

  it('removes free slots of an archived type from the day schedule after refresh while keeping a booked slot', async () => {
    actions.deleteMeetingTypeAction.mockResolvedValue({ status: 'success' });
    const meetingType = { id: 1, name: 'Консультация', description: '', durationMinutes: 45 };
    const freeSlot = {
      id: 10,
      meetingTypeId: 1,
      meetingTypeName: 'Консультация',
      durationMinutes: 45,
      startUtc: '2027-01-05T14:00:00.000Z',
      booked: false,
      guestName: null,
    };
    const bookedSlot = {
      id: 11,
      meetingTypeId: 1,
      meetingTypeName: 'Консультация',
      durationMinutes: 45,
      startUtc: '2027-01-05T15:00:00.000Z',
      booked: true,
      guestName: 'Иван',
    };
    const { rerender } = render(
      <AdminClient
        {...baseProps}
        meetingTypes={[meetingType]}
        selectedDay="2027-01-05"
        daySlots={[freeSlot, bookedSlot]}
      />,
    );

    fireEvent.click(
      within(screen.getAllByRole('listitem')[0] as HTMLElement).getByRole('button', {
        name: 'Удалить',
      }),
    );

    await waitFor(() => {
      expect(actions.deleteMeetingTypeAction).toHaveBeenCalledTimes(1);
    });

    rerender(
      <AdminClient
        {...baseProps}
        meetingTypes={[]}
        selectedDay="2027-01-05"
        daySlots={[bookedSlot]}
      />,
    );
    const items = within(slotList()).getAllByRole('listitem');
    expect(items).toHaveLength(1);
    expect(items[0]?.textContent).toContain('Консультация — 45 мин');
    expect(items[0]?.textContent).not.toContain('09:00');
    expect(items[0]?.textContent).toContain('Занят: Иван');
    expect(within(items[0] as HTMLElement).queryByRole('button', { name: /Удалить/ })).toBeNull();
  });

  it('shows the action error message and keeps the meeting type when deletion fails', async () => {
    const serverMessage = 'Тип встречи не найден';
    actions.deleteMeetingTypeAction.mockResolvedValue({ status: 'error', message: serverMessage });
    render(
      <AdminClient
        {...baseProps}
        meetingTypes={[{ id: 1, name: 'Консультация', description: '', durationMinutes: 30 }]}
      />,
    );

    const item = screen.getByRole('listitem');
    fireEvent.click(within(item).getByRole('button', { name: 'Удалить' }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe(serverMessage);
    expect(screen.getByRole('listitem').textContent).toContain('Консультация');
  });

  it('shows all guest bookings formatted in the owner timezone', () => {
    render(
      <AdminClient
        {...baseProps}
        bookings={[
          {
            id: 1,
            slotId: 10,
            guestName: 'Иван',
            meetingTypeId: 1,
            meetingTypeName: 'Консультация',
            startUtc: '2027-01-05T15:00:00.000Z',
          },
          {
            id: 2,
            slotId: 11,
            guestName: 'Пётр',
            meetingTypeId: 2,
            meetingTypeName: 'Созвон с командой',
            startUtc: '2027-01-06T19:30:00.000Z',
          },
        ]}
      />,
    );

    expect(screen.getByRole('heading', { level: 2, name: 'Записи гостей' })).toBeTruthy();
    const list = screen.getByRole('list', { name: 'Все записи' });
    const items = within(list).getAllByRole('listitem');
    expect(items).toHaveLength(2);
    expect(items[0]?.textContent).toContain('Иван');
    expect(items[0]?.textContent).toContain('Консультация');
    expect(items[0]?.textContent).toContain('05.01.2027, 10:00');
    expect(items[0]?.querySelector('time')?.getAttribute('datetime')).toBe(
      '2027-01-05T15:00:00.000Z',
    );
    expect(items[1]?.textContent).toContain('Пётр');
    expect(items[1]?.textContent).toContain('Созвон с командой');
    expect(items[1]?.textContent).toContain('06.01.2027, 14:30');
  });

  it('shows all slots of the selected day in the owner timezone with states and past booked styling', () => {
    render(
      <AdminClient
        {...baseProps}
        meetingTypes={[{ id: 1, name: 'Консультация', description: '', durationMinutes: 30 }]}
        selectedDay="2027-01-05"
        daySlots={[
          {
            id: 10,
            meetingTypeId: 1,
            meetingTypeName: 'Консультация',
            durationMinutes: 30,
            startUtc: '2027-01-05T15:00:00.000Z',
            booked: false,
            guestName: null,
          },
          {
            id: 11,
            meetingTypeId: 1,
            meetingTypeName: 'Консультация',
            durationMinutes: 30,
            startUtc: '2027-01-05T16:00:00.000Z',
            booked: true,
            guestName: 'Иван',
          },
          {
            id: 12,
            meetingTypeId: 1,
            meetingTypeName: 'Консультация',
            durationMinutes: 30,
            startUtc: '2027-01-05T16:45:00.000Z',
            booked: false,
            guestName: null,
          },
          {
            id: 13,
            meetingTypeId: 1,
            meetingTypeName: 'Консультация',
            durationMinutes: 30,
            startUtc: '2027-01-05T18:00:00.000Z',
            booked: false,
            guestName: null,
          },
          {
            id: 14,
            meetingTypeId: 1,
            meetingTypeName: 'Консультация',
            durationMinutes: 45,
            startUtc: '2027-01-05T19:00:00.000Z',
            booked: true,
            guestName: 'Пётр',
          },
        ]}
      />,
    );

    const items = within(slotList()).getAllByRole('listitem');
    expect(items).toHaveLength(5);

    expect(items[0]?.textContent).toContain('10:00');
    expect(items[0]?.textContent).toContain('Прошедший');
    expect(items[0]?.className).toContain('slot--past');
    expect(within(items[0] as HTMLElement).getByRole('button', { name: /Удалить/ })).toBeTruthy();

    expect(items[1]?.textContent).toContain('11:00');
    expect(items[1]?.textContent).toContain('Консультация — 30 мин');
    expect(items[1]?.textContent).toContain('Занят: Иван');
    expect(items[1]?.className).toContain('slot--past');
    expect(items[1]?.className).not.toContain('slot--booked');
    expect(items[1]?.getAttribute('data-slot-state')).toBe('past');
    expect(items[1]?.getAttribute('data-booked')).toBe('true');
    expect(within(items[1] as HTMLElement).queryByRole('button', { name: /Удалить/ })).toBeNull();

    expect(items[2]?.textContent).toContain('11:45');
    expect(items[2]?.textContent).toContain('Текущий');
    expect(items[2]?.className).toContain('slot--current');

    expect(items[3]?.textContent).toContain('13:00');
    expect(items[3]?.textContent).toContain('Свободный');
    expect(items[3]?.className).not.toContain('slot--current');
    expect(items[3]?.className).not.toContain('slot--booked');
    expect(
      within(items[3] as HTMLElement).getByRole('button', { name: 'Удалить слот в 13:00' }),
    ).toBeTruthy();

    expect(items[4]?.textContent).toContain('14:00');
    expect(items[4]?.textContent).toContain('Консультация — 45 мин');
    expect(items[4]?.textContent).toContain('Занят: Пётр');
    expect(items[4]?.className).toContain('slot--booked');
    expect(items[4]?.className).not.toContain('slot--past');
  });

  it('renders the archived type name and duration for a booked slot', () => {
    render(
      <AdminClient
        {...baseProps}
        meetingTypes={[{ id: 2, name: 'Созвон', description: '', durationMinutes: 30 }]}
        selectedDay="2027-01-05"
        daySlots={[
          {
            id: 11,
            meetingTypeId: 1,
            meetingTypeName: 'Консультация',
            durationMinutes: 45,
            startUtc: '2027-01-05T15:00:00.000Z',
            booked: true,
            guestName: 'Иван',
          },
        ]}
      />,
    );

    const item = within(slotList()).getByRole('listitem');
    expect(item.textContent).toContain('10:00');
    expect(item.textContent).toContain('Консультация — 45 мин');
    expect(item.textContent).toContain('Занят: Иван');
    expect(within(item).queryByRole('button', { name: /Удалить/ })).toBeNull();
  });

  it('updates the selected day through the URL and shows the refreshed slots', () => {
    const { rerender } = render(<AdminClient {...baseProps} />);

    fireEvent.change(screen.getByLabelText('День'), { target: { value: '2027-01-05' } });

    expect(navigation.push).toHaveBeenCalledWith('/admin?day=2027-01-05');

    rerender(
      <AdminClient
        {...baseProps}
        selectedDay="2027-01-05"
        daySlots={[
          {
            id: 10,
            meetingTypeId: 1,
            meetingTypeName: 'Консультация',
            durationMinutes: 30,
            startUtc: '2027-01-05T15:00:00.000Z',
            booked: false,
            guestName: null,
          },
        ]}
      />,
    );
    expect(within(slotList()).getAllByRole('listitem')).toHaveLength(1);

    fireEvent.change(screen.getByLabelText('День'), { target: { value: '' } });
    expect(navigation.push).toHaveBeenLastCalledWith('/admin');
  });

  it('keeps partial date segments in the day input without navigating until the date is complete', () => {
    const { rerender } = render(<AdminClient {...baseProps} />);
    const dayInput = screen.getByLabelText('День') as HTMLInputElement;

    for (const partial of ['0002-12-22', '0020-12-22', '0202-12-22']) {
      fireEvent.change(dayInput, { target: { value: partial } });
      expect(navigation.push).not.toHaveBeenCalled();
      expect(dayInput.value).toBe(partial);
    }
    expect(screen.getByText('Выберите день, чтобы посмотреть расписание.')).toBeTruthy();

    fireEvent.change(dayInput, { target: { value: '2027-01-05' } });
    expect(navigation.push).toHaveBeenCalledTimes(1);
    expect(navigation.push).toHaveBeenCalledWith('/admin?day=2027-01-05');
    expect(dayInput.value).toBe('2027-01-05');

    rerender(
      <AdminClient
        {...baseProps}
        selectedDay="2027-01-05"
        daySlots={[
          {
            id: 10,
            meetingTypeId: 1,
            meetingTypeName: 'Консультация',
            durationMinutes: 30,
            startUtc: '2027-01-05T15:00:00.000Z',
            booked: false,
            guestName: null,
          },
        ]}
      />,
    );
    expect(within(slotList()).getAllByRole('listitem')).toHaveLength(1);
  });

  it('clears the day input and returns to the empty schedule state', () => {
    const { rerender } = render(
      <AdminClient
        {...baseProps}
        selectedDay="2027-01-05"
        daySlots={[
          {
            id: 10,
            meetingTypeId: 1,
            meetingTypeName: 'Консультация',
            durationMinutes: 30,
            startUtc: '2027-01-05T15:00:00.000Z',
            booked: false,
            guestName: null,
          },
        ]}
      />,
    );
    const dayInput = screen.getByLabelText('День') as HTMLInputElement;
    expect(dayInput.value).toBe('2027-01-05');

    fireEvent.change(dayInput, { target: { value: '' } });
    expect(navigation.push).toHaveBeenCalledWith('/admin');
    expect(dayInput.value).toBe('');

    rerender(<AdminClient {...baseProps} selectedDay={null} daySlots={[]} />);
    expect(screen.getByText('Выберите день, чтобы посмотреть расписание.')).toBeTruthy();
  });

  it('deletes a free slot through the server action and shows the refreshed day', async () => {
    actions.deleteSlotAction.mockResolvedValue({ status: 'success' });
    const firstSlot = {
      id: 10,
      meetingTypeId: 1,
      meetingTypeName: 'Консультация',
      durationMinutes: 30,
      startUtc: '2027-01-05T18:00:00.000Z',
      booked: false,
      guestName: null,
    };
    const secondSlot = {
      id: 11,
      meetingTypeId: 1,
      meetingTypeName: 'Консультация',
      durationMinutes: 30,
      startUtc: '2027-01-05T19:00:00.000Z',
      booked: false,
      guestName: null,
    };
    const { rerender } = render(
      <AdminClient
        {...baseProps}
        meetingTypes={[{ id: 1, name: 'Консультация', description: '', durationMinutes: 30 }]}
        selectedDay="2027-01-05"
        daySlots={[firstSlot, secondSlot]}
      />,
    );

    const firstItem = within(slotList()).getAllByRole('listitem')[0] as HTMLElement;
    fireEvent.click(within(firstItem).getByRole('button', { name: /Удалить/ }));

    await waitFor(() => {
      expect(actions.deleteSlotAction).toHaveBeenCalledTimes(1);
    });
    const [, formData] = actions.deleteSlotAction.mock.calls[0] as [unknown, FormData];
    expect(formValues(formData)).toEqual({ slotId: '10' });

    rerender(
      <AdminClient
        {...baseProps}
        meetingTypes={[{ id: 1, name: 'Консультация', description: '', durationMinutes: 30 }]}
        selectedDay="2027-01-05"
        daySlots={[secondSlot]}
      />,
    );
    const items = within(slotList()).getAllByRole('listitem');
    expect(items).toHaveLength(1);
    expect(items[0]?.textContent).toContain('14:00');
    expect(items[0]?.textContent).not.toContain('13:00');
  });

  it('shows the action error and keeps the slot when deletion is rejected', async () => {
    actions.deleteSlotAction.mockResolvedValue({
      status: 'error',
      message: 'Нельзя удалить занятый слот',
    });
    render(
      <AdminClient
        {...baseProps}
        meetingTypes={[{ id: 1, name: 'Консультация', description: '', durationMinutes: 30 }]}
        selectedDay="2027-01-05"
        daySlots={[
          {
            id: 10,
            meetingTypeId: 1,
            meetingTypeName: 'Консультация',
            durationMinutes: 30,
            startUtc: '2027-01-05T18:00:00.000Z',
            booked: false,
            guestName: null,
          },
        ]}
      />,
    );

    const item = within(slotList()).getAllByRole('listitem')[0] as HTMLElement;
    fireEvent.click(within(item).getByRole('button', { name: /Удалить/ }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe('Нельзя удалить занятый слот');
    expect(within(slotList()).getAllByRole('listitem')).toHaveLength(1);
  });
});
