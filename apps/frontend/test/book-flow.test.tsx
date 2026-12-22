import { cleanup, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { DateTime, Settings } from 'luxon';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { BookFlow } from '../src/components/book-flow';
import { buildOwnerHorizonDays } from '../src/lib/horizon';

const actions = vi.hoisted(() => ({
  createBookingAction: vi.fn(),
}));

const navigation = vi.hoisted(() => ({
  push: vi.fn(),
  refresh: vi.fn(),
}));

vi.mock('@/lib/actions', () => ({
  createBookingAction: actions.createBookingAction,
}));

vi.mock('next/navigation', () => ({
  useRouter: () => navigation,
}));

const formValues = (formData: FormData): Record<string, string> =>
  Object.fromEntries(formData.entries()) as Record<string, string>;

const consultation = {
  id: 1,
  name: 'Консультация',
  description: 'Разберём задачу и наметим план',
  durationMinutes: 30,
};
const horizonDays = buildOwnerHorizonDays('UTC', DateTime.fromISO('2027-01-05T12:00:00.000Z'));
const baseProps = {
  meetingTypes: [consultation],
  horizonDays,
  selectedType: null,
  selectedDay: null,
  slots: [],
  slotsError: null,
};

const slot = {
  id: 10,
  meetingTypeId: 1,
  meetingTypeName: 'Консультация',
  durationMinutes: 30,
  startUtc: '2027-01-05T15:00:00.000Z',
  booked: false,
  guestName: null,
};

const originalDefaultZone = Settings.defaultZone;

describe('BookFlow', () => {
  beforeEach(() => {
    Settings.defaultZone = 'UTC';
    actions.createBookingAction.mockReset();
    navigation.push.mockReset();
    navigation.refresh.mockReset();
  });

  afterEach(() => {
    cleanup();
    Settings.defaultZone = originalDefaultZone;
  });

  it('shows available meeting types with their duration and description', () => {
    render(
      <BookFlow
        {...baseProps}
        meetingTypes={[
          consultation,
          {
            id: 2,
            name: 'Созвон с командой',
            description: 'Синк по текущим задачам',
            durationMinutes: 60,
          },
        ]}
      />,
    );

    expect(screen.getByRole('heading', { level: 1, name: 'Запись на звонок' })).toBeTruthy();
    const first = screen.getByRole('button', { name: /Консультация/ });
    expect(first.textContent).toContain('30 мин');
    expect(screen.getByText('Разберём задачу и наметим план')).toBeTruthy();
    const second = screen.getByRole('button', { name: /Созвон с командой/ });
    expect(second.textContent).toContain('60 мин');
    expect(screen.getByText('Синк по текущим задачам')).toBeTruthy();
    expect(screen.queryByText(/Личный кабинет/i)).toBeNull();
  });

  it('shows the selected meeting type description on the next step', () => {
    render(<BookFlow {...baseProps} selectedType={consultation} />);

    expect(screen.getByRole('heading', { level: 2, name: 'Консультация' })).toBeTruthy();
    expect(screen.getByText('Разберём задачу и наметим план')).toBeTruthy();
  });

  it('does not render an empty description block', () => {
    render(
      <BookFlow
        {...baseProps}
        meetingTypes={[{ id: 2, name: 'Без описания', description: '', durationMinutes: 15 }]}
      />,
    );

    expect(screen.getByRole('button', { name: /Без описания/ })).toBeTruthy();
    expect(screen.queryByText('', { selector: 'p' })).toBeNull();
  });

  it('shows an empty state when no available meeting types exist', () => {
    render(<BookFlow {...baseProps} meetingTypes={[]} />);

    expect(screen.getByText('Сейчас нет доступных типов встреч.')).toBeTruthy();
  });

  it('navigates to the selected meeting type', () => {
    render(<BookFlow {...baseProps} />);

    fireEvent.click(screen.getByRole('button', { name: /Консультация/ }));

    expect(navigation.push).toHaveBeenCalledWith('/book?type=1');
  });

  it('opens the 14-day owner horizon and keeps the latest selected day', () => {
    render(<BookFlow {...baseProps} selectedType={consultation} />);

    const calendar = screen.getByRole('group', { name: 'Календарь на 14 дней' });
    const dayButtons = within(calendar).getAllByRole('button');
    expect(dayButtons).toHaveLength(14);
    expect(dayButtons[0]?.textContent).toBe('5 января, вт');
    expect(dayButtons[13]?.textContent).toBe('18 января, пн');

    fireEvent.click(dayButtons[0] as HTMLElement);
    fireEvent.click(dayButtons[1] as HTMLElement);

    expect(navigation.push).toHaveBeenNthCalledWith(1, '/book?type=1&day=2027-01-05');
    expect(navigation.push).toHaveBeenNthCalledWith(2, '/book?type=1&day=2027-01-06');
    expect(navigation.push).toHaveBeenLastCalledWith('/book?type=1&day=2027-01-06');
  });

  it('shows free slots of the selected day in the browser timezone', () => {
    render(
      <BookFlow
        {...baseProps}
        selectedType={consultation}
        selectedDay="2027-01-05"
        slots={[slot, { ...slot, id: 11, startUtc: '2027-01-05T16:30:00.000Z' }]}
      />,
    );

    const first = screen.getByRole('button', { name: '15:00' });
    expect(first.querySelector('time')?.getAttribute('datetime')).toBe(slot.startUtc);
    expect(first.nextElementSibling?.textContent).toBe('(UTC)');
    expect(screen.getByRole('button', { name: '16:30' })).toBeTruthy();
    expect(screen.getAllByText('(UTC)')).toHaveLength(2);
  });

  it('shows an empty state when the selected day has no free slots', () => {
    render(
      <BookFlow {...baseProps} selectedType={consultation} selectedDay="2027-01-05" slots={[]} />,
    );

    expect(screen.getByText('Свободных слотов в этот день нет.')).toBeTruthy();
  });

  it('navigates back to the day list or type list', () => {
    const { rerender } = render(
      <BookFlow
        {...baseProps}
        selectedType={consultation}
        selectedDay="2027-01-05"
        slots={[slot]}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: 'Выбрать другой день' }));
    expect(navigation.push).toHaveBeenLastCalledWith('/book?type=1');

    rerender(
      <BookFlow
        {...baseProps}
        selectedType={consultation}
        selectedDay="2027-01-05"
        slots={[slot]}
      />,
    );
    fireEvent.click(screen.getByRole('button', { name: 'Выбрать другой тип встречи' }));
    expect(navigation.push).toHaveBeenLastCalledWith('/book');
  });

  it('books a slot and shows confirmation with date and time from the slot instant', async () => {
    actions.createBookingAction.mockResolvedValue({
      status: 'success',
      booking: { id: 3, slotId: 10, guestName: 'Иван' },
      slotStartUtc: '2027-01-06T02:30:00.000Z',
      meetingTypeName: 'Консультация',
    });
    render(
      <BookFlow
        {...baseProps}
        selectedType={consultation}
        selectedDay="2027-01-05"
        slots={[slot]}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: '15:00' }));
    expect(screen.getByRole('heading', { level: 3, name: 'Подтверждение записи' })).toBeTruthy();
    expect(screen.getByText(/Выбрано время:/).textContent).toBe('Выбрано время: 15:00 (UTC)');

    fireEvent.change(screen.getByLabelText('Ваше имя'), { target: { value: 'Иван' } });
    fireEvent.click(screen.getByRole('button', { name: 'Подтвердить запись' }));

    await waitFor(() => {
      expect(actions.createBookingAction).toHaveBeenCalledTimes(1);
    });
    const [, formData] = actions.createBookingAction.mock.calls[0] as [unknown, FormData];
    expect(formValues(formData)).toEqual({
      slotId: '10',
      slotStartUtc: slot.startUtc,
      meetingTypeName: 'Консультация',
      guestName: 'Иван',
    });

    const confirmation = await screen.findByRole('status');
    expect(confirmation.textContent).toContain('Запись подтверждена');
    expect(confirmation.textContent).toContain(
      'Вы записались на «Консультация» на 6 января 2027, 02:30 (UTC). Имя гостя: Иван.',
    );
    expect(screen.queryByRole('button', { name: '15:00' })).toBeNull();
  });

  it('removes a slot taken by another guest, clears selection and refreshes availability on 409', async () => {
    actions.createBookingAction.mockResolvedValue({
      status: 'error',
      message: 'Слот уже занят',
      code: 'SLOT_ALREADY_BOOKED',
      slotId: 10,
    });
    const { rerender } = render(
      <BookFlow
        {...baseProps}
        selectedType={consultation}
        selectedDay="2027-01-05"
        slots={[slot]}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: '15:00' }));
    fireEvent.change(screen.getByLabelText('Ваше имя'), { target: { value: 'Иван' } });
    fireEvent.click(screen.getByRole('button', { name: 'Подтвердить запись' }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe('Слот уже занят');
    expect(screen.queryByRole('button', { name: '15:00' })).toBeNull();
    expect(screen.queryByRole('heading', { name: 'Подтверждение записи' })).toBeNull();
    expect(screen.getByText('Свободных слотов в этот день нет.')).toBeTruthy();
    expect(screen.queryByRole('status')).toBeNull();
    expect(navigation.refresh).toHaveBeenCalledTimes(1);

    rerender(
      <BookFlow
        {...baseProps}
        meetingTypes={[]}
        selectedType={null}
        selectedDay={null}
        slots={[]}
      />,
    );
    expect(screen.getByText('Сейчас нет доступных типов встреч.')).toBeTruthy();
  });

  it('shows the action error message without hiding the slot for other failures', async () => {
    actions.createBookingAction.mockResolvedValue({
      status: 'error',
      message: 'Имя гостя не может быть пустым',
      code: 'INVALID_GUEST_NAME',
      slotId: 10,
    });
    render(
      <BookFlow
        {...baseProps}
        selectedType={consultation}
        selectedDay="2027-01-05"
        slots={[slot]}
      />,
    );

    fireEvent.click(screen.getByRole('button', { name: '15:00' }));
    fireEvent.click(screen.getByRole('button', { name: 'Подтвердить запись' }));

    const alert = await screen.findByRole('alert');
    expect(alert.textContent).toBe('Имя гостя не может быть пустым');
    expect(screen.getByRole('button', { name: '15:00' })).toBeTruthy();
    expect(screen.queryByRole('status')).toBeNull();
    expect(navigation.refresh).not.toHaveBeenCalled();
  });

  it('shows a slots loading error from the server', () => {
    render(
      <BookFlow
        {...baseProps}
        selectedType={consultation}
        selectedDay="2027-01-05"
        slots={[]}
        slotsError="Не удалось загрузить слоты"
      />,
    );

    expect(screen.getByRole('alert').textContent).toBe('Не удалось загрузить слоты');
  });
});
