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

  const step = selectedType === null ? 1 : selectedDay === null ? 2 : 3;

  return (
    <section className="container page page--narrow">
      <div className="page-head">
        <h1>Запись на звонок</h1>
        {selectedType === null ? (
          <p className="page-subtitle">
            Выберите тип встречи, чтобы перейти к выбору дня и времени.
          </p>
        ) : null}
      </div>

      {state.status === 'success' ? (
        <div role="status" className="callout callout--success callout--stacked">
          <h2>Запись подтверждена</h2>
          {confirmationText !== null ? <p>{confirmationText}</p> : null}
        </div>
      ) : null}
      {state.status === 'error' ? (
        <p role="alert" className="callout callout--error">
          {state.message}
        </p>
      ) : null}

      <ol className="steps" aria-label="Шаги записи">
        <li className={step > 1 ? 'step step--done' : 'step step--active'}>
          <span className="step-num">{step > 1 ? '✓' : '1'}</span> Тип встречи
        </li>
        <li className={step > 2 ? 'step step--done' : step === 2 ? 'step step--active' : 'step'}>
          <span className="step-num">{step > 2 ? '✓' : '2'}</span> День
        </li>
        <li className={step === 3 ? 'step step--active' : 'step'}>
          <span className="step-num">3</span> Время
        </li>
      </ol>

      {selectedType === null ? (
        <>
          <h2 className="section-heading">Выберите тип встречи</h2>
          {meetingTypes.length === 0 ? (
            <p className="empty-state">Сейчас нет доступных типов встреч.</p>
          ) : (
            <ul className="meeting-type-list">
              {meetingTypes.map((meetingType) => (
                <li key={meetingType.id} className="meeting-type-card">
                  <button
                    type="button"
                    className="meeting-type-card__button"
                    onClick={() => handleSelectType(meetingType)}
                  >
                    {meetingType.name} — {meetingType.durationMinutes} мин
                  </button>
                  {meetingType.description !== '' ? (
                    <p className="meeting-type-card__desc">{meetingType.description}</p>
                  ) : null}
                </li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <>
          <div className="selected-type-summary card">
            <div>
              <h2>{selectedType.name}</h2>
              <p className="selected-type-meta">{selectedType.durationMinutes} мин</p>
              {selectedType.description !== '' ? (
                <p className="selected-type-desc">{selectedType.description}</p>
              ) : null}
            </div>
            <button type="button" className="btn btn--ghost btn--sm" onClick={handleResetType}>
              Выбрать другой тип встречи
            </button>
          </div>

          {selectedDay === null ? (
            <section className="card">
              <div className="card-head">
                <div>
                  <h3>Выберите день</h3>
                  <p className="card-sub">Доступны ближайшие 14 дней</p>
                </div>
              </div>
              <div className="day-strip" role="group" aria-label="Календарь на 14 дней">
                {horizonDays.map((date) => (
                  <button
                    key={date}
                    type="button"
                    className="day-btn"
                    aria-pressed={selectedDay === date}
                    onClick={() => handleSelectDay(date)}
                  >
                    {formatDayLabel(date)}
                  </button>
                ))}
              </div>
            </section>
          ) : (
            <>
              <section className="card">
                <div className="card-head">
                  <div>
                    <h3>{formatDayLabel(selectedDay)}</h3>
                    <p className="card-sub">Свободное время · {selectedType.durationMinutes} мин</p>
                  </div>
                  <button
                    type="button"
                    className="btn btn--ghost btn--sm"
                    onClick={handleBackToDayList}
                  >
                    Выбрать другой день
                  </button>
                </div>
                {slotsError !== null ? (
                  <p role="alert" className="callout callout--error">
                    {slotsError}
                  </p>
                ) : availableSlots.length === 0 ? (
                  <p className="empty-state">Свободных слотов в этот день нет.</p>
                ) : (
                  <ul className="slot-grid">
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
              </section>

              {selectedSlot ? (
                <form action={formAction} noValidate className="card confirm-card">
                  <input type="hidden" name="slotId" value={selectedSlot.id} />
                  <input type="hidden" name="slotStartUtc" value={selectedSlot.startUtc} />
                  <input type="hidden" name="meetingTypeName" value={selectedType.name} />
                  <div className="confirm-head">
                    <span className="confirm-icon" aria-hidden="true">
                      <svg width="20" height="20" viewBox="0 0 20 20" fill="none">
                        <circle cx="10" cy="10" r="7.5" stroke="currentColor" strokeWidth="1.6" />
                        <path
                          d="M10 6v4.2l2.8 1.7"
                          stroke="currentColor"
                          strokeWidth="1.6"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    </span>
                    <div>
                      <h3>Подтверждение записи</h3>
                      <p>
                        Выбрано время:{' '}
                        <time dateTime={selectedSlot.startUtc}>
                          {formatTime(selectedSlot.startUtc)}
                        </time>
                        {browserTimeZone !== null ? ` (${browserTimeZone})` : null}
                      </p>
                    </div>
                  </div>
                  <div className="field">
                    <label htmlFor="guest-name">Ваше имя</label>
                    <input
                      id="guest-name"
                      name="guestName"
                      value={guestName}
                      maxLength={100}
                      onChange={(event) => setGuestName(event.target.value)}
                    />
                  </div>
                  <button type="submit" className="btn btn--primary btn--block">
                    Подтвердить запись
                  </button>
                </form>
              ) : null}
            </>
          )}
        </>
      )}
    </section>
  );
};
