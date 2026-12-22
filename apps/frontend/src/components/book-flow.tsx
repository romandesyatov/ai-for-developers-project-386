'use client';

import { useActionState, useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { initialBookingActionState } from '@/lib/action-state';
import { createBookingAction } from '@/lib/actions';
import type { MeetingType, SlotListItem } from '@/lib/api';
import { formatBrowserDateTime, formatBrowserTime, formatDayLabel } from '@/lib/format';
import { useBrowserTimeZone } from '@/lib/use-browser-time-zone';

interface BookFlowProps {
  meetingTypes: MeetingType[];
  horizonDays: string[];
  selectedType: MeetingType | null;
  selectedDay: string | null;
  slots: SlotListItem[];
  slotsError: string | null;
}

export const BookFlow = ({
  meetingTypes,
  horizonDays,
  selectedType,
  selectedDay,
  slots,
  slotsError,
}: BookFlowProps) => {
  const router = useRouter();
  const browserTimeZone = useBrowserTimeZone();
  const [state, formAction] = useActionState(createBookingAction, initialBookingActionState);
  const [selectedSlotId, setSelectedSlotId] = useState<number | null>(null);
  const [guestName, setGuestName] = useState('');

  const formatTime = (startUtc: string): string =>
    browserTimeZone === null ? '…' : formatBrowserTime(startUtc, browserTimeZone);

  const conflictSlotId =
    state.status === 'error' && state.code === 'SLOT_ALREADY_BOOKED' ? state.slotId : null;

  useEffect(() => {
    if (conflictSlotId !== null) {
      router.refresh();
    }
  }, [conflictSlotId, router]);

  const hiddenSlotId = state.status === 'success' ? state.booking.slotId : conflictSlotId;

  const availableSlots = slots.filter((slot) => slot.id !== hiddenSlotId);
  const selectedSlot =
    selectedSlotId === null || selectedSlotId === hiddenSlotId
      ? null
      : (availableSlots.find((slot) => slot.id === selectedSlotId) ?? null);

  const handleSelectType = (meetingType: MeetingType) => {
    router.push(`/book?type=${meetingType.id}`);
  };

  const handleSelectDay = (date: string) => {
    if (selectedType === null) {
      return;
    }

    router.push(`/book?type=${selectedType.id}&day=${date}`);
  };

  const handleResetType = () => {
    router.push('/book');
  };

  const handleBackToDayList = () => {
    if (selectedType === null) {
      return;
    }

    router.push(`/book?type=${selectedType.id}`);
  };

  const handleSelectSlot = (slotId: number) => {
    setSelectedSlotId(slotId);
    setGuestName('');
  };

  const confirmationText =
    state.status === 'success' && browserTimeZone !== null
      ? `Вы записались на «${state.meetingTypeName}» на ${formatBrowserDateTime(
          state.slotStartUtc,
          browserTimeZone,
        )} (${browserTimeZone}). Имя гостя: ${state.booking.guestName}.`
      : null;

  return (
    <section>
      <h1>Запись на звонок</h1>
      {state.status === 'success' ? (
        <div role="status">
          <h2>Запись подтверждена</h2>
          {confirmationText !== null ? <p>{confirmationText}</p> : null}
        </div>
      ) : null}
      {state.status === 'error' ? <p role="alert">{state.message}</p> : null}
      {selectedType === null ? (
        <>
          <h2>Выберите тип встречи</h2>
          {meetingTypes.length === 0 ? (
            <p>Сейчас нет доступных типов встреч.</p>
          ) : (
            <ul>
              {meetingTypes.map((meetingType) => (
                <li key={meetingType.id}>
                  <button type="button" onClick={() => handleSelectType(meetingType)}>
                    {meetingType.name} — {meetingType.durationMinutes} мин
                  </button>
                  {meetingType.description !== '' ? <p>{meetingType.description}</p> : null}
                </li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <>
          <h2>{selectedType.name}</h2>
          <p>{selectedType.durationMinutes} мин</p>
          {selectedType.description !== '' ? <p>{selectedType.description}</p> : null}
          <button type="button" onClick={handleResetType}>
            Выбрать другой тип встречи
          </button>
          {selectedDay === null ? (
            <>
              <h3>Выберите день</h3>
              <div role="group" aria-label="Календарь на 14 дней">
                {horizonDays.map((date) => (
                  <button
                    key={date}
                    type="button"
                    aria-pressed={selectedDay === date}
                    onClick={() => handleSelectDay(date)}
                  >
                    {formatDayLabel(date)}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <h3>{formatDayLabel(selectedDay)}</h3>
              <button type="button" onClick={handleBackToDayList}>
                Выбрать другой день
              </button>
              {slotsError !== null ? (
                <p role="alert">{slotsError}</p>
              ) : availableSlots.length === 0 ? (
                <p>Свободных слотов в этот день нет.</p>
              ) : (
                <ul>
                  {availableSlots.map((slot) => (
                    <li key={slot.id} className="slot-option">
                      <button
                        type="button"
                        aria-pressed={selectedSlot?.id === slot.id}
                        onClick={() => handleSelectSlot(slot.id)}
                      >
                        <time dateTime={slot.startUtc}>{formatTime(slot.startUtc)}</time>
                      </button>
                      {browserTimeZone !== null ? (
                        <span className="field-hint">({browserTimeZone})</span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              )}
              {selectedSlot ? (
                <form action={formAction} noValidate>
                  <input type="hidden" name="slotId" value={selectedSlot.id} />
                  <input type="hidden" name="slotStartUtc" value={selectedSlot.startUtc} />
                  <input type="hidden" name="meetingTypeName" value={selectedType.name} />
                  <h3>Подтверждение записи</h3>
                  <p>
                    Выбрано время:{' '}
                    <time dateTime={selectedSlot.startUtc}>
                      {formatTime(selectedSlot.startUtc)}
                    </time>
                    {browserTimeZone !== null ? ` (${browserTimeZone})` : null}
                  </p>
                  <div>
                    <label htmlFor="guest-name">Ваше имя</label>
                    <input
                      id="guest-name"
                      name="guestName"
                      value={guestName}
                      maxLength={100}
                      onChange={(event) => setGuestName(event.target.value)}
                    />
                  </div>
                  <button type="submit">Подтвердить запись</button>
                </form>
              ) : null}
            </>
          )}
        </>
      )}
    </section>
  );
};
