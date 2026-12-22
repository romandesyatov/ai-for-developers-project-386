'use client';

import { useActionState, useState } from 'react';
import { useRouter } from 'next/navigation';
import { initialAdminActionState, initialCreateSlotActionState } from '@/lib/action-state';
import {
  createMeetingTypeAction,
  createSlotAction,
  deleteMeetingTypeAction,
  deleteSlotAction,
} from '@/lib/actions';
import type { BookingOverview, MeetingType, SlotListItem } from '@/lib/api';
import { formatOwnerDateTime, formatOwnerTime, getSlotState } from '@/lib/format';
import { isOwnerCalendarDay } from '@/lib/horizon';

interface AdminClientProps {
  meetingTypes: MeetingType[];
  bookings: BookingOverview[];
  ownerTimeZone: string;
  selectedDay: string | null;
  daySlots: SlotListItem[];
  nowMs: number;
}

const getGuestInitials = (name: string): string => {
  const parts = name.trim().split(/\s+/).filter(Boolean);

  if (parts.length === 0) {
    return '?';
  }

  return parts
    .slice(0, 2)
    .map((part) => part.charAt(0).toUpperCase())
    .join('');
};

const DeleteMeetingTypeForm = ({ id }: { id: number }) => {
  const [state, formAction] = useActionState(deleteMeetingTypeAction, initialAdminActionState);

  return (
    <form action={formAction} className="inline-form">
      <input type="hidden" name="id" value={id} />
      <button type="submit" className="btn btn--danger-ghost">
        Удалить
      </button>
      {state.status === 'error' ? (
        <span role="alert" className="inline-form__error">
          {state.message}
        </span>
      ) : null}
    </form>
  );
};

const DeleteSlotForm = ({ slotId, timeLabel }: { slotId: number; timeLabel: string }) => {
  const [state, formAction] = useActionState(deleteSlotAction, initialAdminActionState);

  return (
    <form action={formAction} className="inline-form">
      <input type="hidden" name="slotId" value={slotId} />
      <button
        type="submit"
        className="btn btn--danger-ghost"
        aria-label={`Удалить слот в ${timeLabel}`}
      >
        Удалить
      </button>
      {state.status === 'error' ? (
        <span role="alert" className="inline-form__error">
          {state.message}
        </span>
      ) : null}
    </form>
  );
};

export const AdminClient = ({
  meetingTypes,
  bookings,
  ownerTimeZone,
  selectedDay,
  daySlots,
  nowMs,
}: AdminClientProps) => {
  const router = useRouter();
  const [typeState, typeFormAction] = useActionState(
    createMeetingTypeAction,
    initialAdminActionState,
  );
  const [slotState, slotFormAction] = useActionState(
    createSlotAction,
    initialCreateSlotActionState,
  );
  const [slotMeetingTypeId, setSlotMeetingTypeId] = useState('');
  const [dayInput, setDayInput] = useState(selectedDay ?? '');
  const [prevSelectedDay, setPrevSelectedDay] = useState(selectedDay);

  if (selectedDay !== prevSelectedDay) {
    setPrevSelectedDay(selectedDay);
    setDayInput(selectedDay ?? '');
  }

  const selectedSlotTypeId = meetingTypes.some(
    (meetingType) => String(meetingType.id) === slotMeetingTypeId,
  )
    ? slotMeetingTypeId
    : '';

  const createdSlotTypeName =
    slotState.status === 'success'
      ? (meetingTypes.find((meetingType) => meetingType.id === slotState.slot.meetingTypeId)
          ?.name ?? 'Тип встречи')
      : null;

  const handleDayChange = (value: string) => {
    setDayInput(value);

    if (value === '') {
      router.push('/admin');
      return;
    }

    if (!isOwnerCalendarDay(value)) {
      return;
    }

    const params = new URLSearchParams();
    params.set('day', value);
    router.push(`/admin?${params.toString()}`);
  };

  return (
    <section className="container page">
      <div className="page-head">
        <h1>Управление расписанием</h1>
        <p className="page-subtitle">Создавайте типы встреч и слоты, следите за записями.</p>
      </div>

      <div className="admin-grid">
        <form action={typeFormAction} noValidate className="card form-stack">
          <h2>Новый тип встречи</h2>
          <div className="field">
            <label htmlFor="meeting-type-name">Название</label>
            <input id="meeting-type-name" name="name" placeholder="Например, Консультация" />
          </div>
          <div className="field">
            <label htmlFor="meeting-type-description">Описание</label>
            <textarea
              id="meeting-type-description"
              name="description"
              maxLength={500}
              placeholder="Коротко о встрече"
            />
          </div>
          <div className="field">
            <label htmlFor="meeting-type-duration">Длительность, минут</label>
            <input
              id="meeting-type-duration"
              name="durationMinutes"
              type="number"
              placeholder="30"
            />
          </div>
          <div className="form-actions">
            <button type="submit" className="btn btn--primary">
              Создать тип встречи
            </button>
          </div>
          {typeState.status === 'error' ? (
            <p role="alert" className="callout callout--error">
              {typeState.message}
            </p>
          ) : null}
        </form>

        <form action={slotFormAction} noValidate className="card form-stack">
          <h2>Новый слот</h2>
          <div className="field">
            <label htmlFor="slot-meeting-type">Тип встречи</label>
            <select
              id="slot-meeting-type"
              name="meetingTypeId"
              value={selectedSlotTypeId}
              onChange={(event) => setSlotMeetingTypeId(event.target.value)}
            >
              <option value="">Выберите тип встречи</option>
              {meetingTypes.map((meetingType) => (
                <option key={meetingType.id} value={meetingType.id}>
                  {meetingType.name} — {meetingType.durationMinutes} мин
                </option>
              ))}
            </select>
          </div>
          <div className="form-row">
            <div className="field">
              <label htmlFor="slot-date">Дата</label>
              <input id="slot-date" name="date" type="date" />
            </div>
            <div className="field">
              <div className="field-label-row">
                <label htmlFor="slot-time">Время</label>
                <span id="slot-time-zone" className="field-hint">
                  ({ownerTimeZone})
                </span>
              </div>
              <input id="slot-time" name="time" type="time" aria-describedby="slot-time-zone" />
            </div>
          </div>
          <div className="form-actions">
            <button type="submit" className="btn btn--primary">
              Создать слот
            </button>
          </div>
          {slotState.status === 'error' ? (
            <p role="alert" className="callout callout--error">
              {slotState.message}
            </p>
          ) : null}
        </form>
      </div>

      {slotState.status === 'success' ? (
        <p role="status" className="callout callout--success">
          Слот создан: {formatOwnerDateTime(slotState.slot.startUtc, ownerTimeZone)} —{' '}
          {createdSlotTypeName}.
        </p>
      ) : null}

      <section className="card types-card" aria-labelledby="meeting-types-heading">
        <div className="card-head">
          <div>
            <h2 id="meeting-types-heading">Типы встреч</h2>
            <p className="card-sub">Доступны для записи гостям</p>
          </div>
        </div>
        {meetingTypes.length === 0 ? (
          <p className="empty-state">Типы встреч ещё не созданы.</p>
        ) : (
          <ul className="list">
            {meetingTypes.map((meetingType) => (
              <li key={meetingType.id} className="type-row">
                <span className="type-icon" aria-hidden="true">
                  <svg width="18" height="18" viewBox="0 0 18 18" fill="none">
                    <circle cx="9" cy="9" r="7" stroke="currentColor" strokeWidth="1.6" />
                    <path
                      d="M9 5.2v4l2.6 1.6"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
                <div className="type-main">
                  <div className="type-title">
                    {meetingType.name} — {meetingType.durationMinutes} мин
                  </div>
                  {meetingType.description !== '' ? (
                    <div className="type-desc">{meetingType.description}</div>
                  ) : null}
                </div>
                <DeleteMeetingTypeForm id={meetingType.id} />
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="admin-bottom">
        <section className="card" aria-labelledby="owner-day-heading">
          <div className="card-head">
            <div>
              <h2 id="owner-day-heading">Расписание на день</h2>
              <p className="card-sub">Часовой пояс: {ownerTimeZone}</p>
            </div>
          </div>
          <div className="field">
            <label htmlFor="schedule-day">День</label>
            <input
              id="schedule-day"
              name="scheduleDay"
              type="date"
              value={dayInput}
              onChange={(event) => handleDayChange(event.target.value)}
            />
          </div>
          {selectedDay === null ? (
            <p className="empty-state">Выберите день, чтобы посмотреть расписание.</p>
          ) : daySlots.length === 0 ? (
            <p className="empty-state">На этот день слотов нет.</p>
          ) : (
            <ul className="slots" aria-label="Слоты дня">
              {daySlots.map((slot) => {
                const slotState = getSlotState(slot.startUtc, slot.durationMinutes, nowMs);
                const classNames = ['slot'];
                const timeLabel = formatOwnerTime(slot.startUtc, ownerTimeZone);

                if (slotState === 'past') {
                  classNames.push('slot--past');
                }

                if (slotState === 'current') {
                  classNames.push('slot--current');
                }

                if (slot.booked && slotState !== 'past') {
                  classNames.push('slot--booked');
                }

                return (
                  <li
                    key={slot.id}
                    className={classNames.join(' ')}
                    data-slot-state={slotState}
                    data-booked={slot.booked ? 'true' : 'false'}
                  >
                    <time className="slot__time" dateTime={slot.startUtc}>
                      {timeLabel}
                    </time>
                    <div className="slot__info">
                      <span className="slot__title">
                        {slot.meetingTypeName} — {slot.durationMinutes} мин
                      </span>
                    </div>
                    {slotState === 'past' ? (
                      <span className="slot__state badge badge--past">Прошедший</span>
                    ) : slotState === 'current' ? (
                      <span className="slot__state badge badge--current">Текущий</span>
                    ) : !slot.booked ? (
                      <span className="slot__state badge badge--free">Свободный</span>
                    ) : null}
                    {slot.booked ? (
                      <span className="slot__booking badge badge--booked">
                        Занят{slot.guestName ? `: ${slot.guestName}` : ''}
                      </span>
                    ) : (
                      <DeleteSlotForm slotId={slot.id} timeLabel={timeLabel} />
                    )}
                  </li>
                );
              })}
            </ul>
          )}
        </section>

        <section className="card" aria-labelledby="bookings-heading">
          <div className="card-head">
            <div>
              <h2 id="bookings-heading">Записи гостей</h2>
              <p className="card-sub">Часовой пояс: {ownerTimeZone}</p>
            </div>
          </div>
          {bookings.length === 0 ? (
            <p className="empty-state">Записей пока нет.</p>
          ) : (
            <ul className="bookings-list" aria-label="Все записи">
              {bookings.map((booking) => (
                <li key={booking.id} className="booking-row">
                  <span className="avatar" aria-hidden="true">
                    {getGuestInitials(booking.guestName)}
                  </span>
                  <span className="booking-name">{booking.guestName}</span>
                  <span className="booking-sep"> — </span>
                  <span className="booking-type">{booking.meetingTypeName}</span>
                  <span className="booking-sep"> — </span>
                  <time className="booking-time" dateTime={booking.startUtc}>
                    {formatOwnerDateTime(booking.startUtc, ownerTimeZone)}
                  </time>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>
    </section>
  );
};
