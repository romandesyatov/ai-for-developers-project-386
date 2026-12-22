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

const DeleteMeetingTypeForm = ({ id }: { id: number }) => {
  const [state, formAction] = useActionState(deleteMeetingTypeAction, initialAdminActionState);

  return (
    <form action={formAction}>
      <input type="hidden" name="id" value={id} />
      <button type="submit">Удалить</button>
      {state.status === 'error' ? <span role="alert">{state.message}</span> : null}
    </form>
  );
};

const DeleteSlotForm = ({ slotId, timeLabel }: { slotId: number; timeLabel: string }) => {
  const [state, formAction] = useActionState(deleteSlotAction, initialAdminActionState);

  return (
    <form action={formAction}>
      <input type="hidden" name="slotId" value={slotId} />
      <button type="submit" aria-label={`Удалить слот в ${timeLabel}`}>
        Удалить
      </button>
      {state.status === 'error' ? <span role="alert">{state.message}</span> : null}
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
    <section>
      <h1>Управление расписанием</h1>
      <form action={typeFormAction} noValidate>
        <h2>Новый тип встречи</h2>
        <div>
          <label htmlFor="meeting-type-name">Название</label>
          <input id="meeting-type-name" name="name" />
        </div>
        <div>
          <label htmlFor="meeting-type-description">Описание</label>
          <textarea id="meeting-type-description" name="description" maxLength={500} />
        </div>
        <div>
          <label htmlFor="meeting-type-duration">Длительность, минут</label>
          <input id="meeting-type-duration" name="durationMinutes" type="number" />
        </div>
        <button type="submit">Создать тип встречи</button>
        {typeState.status === 'error' ? <p role="alert">{typeState.message}</p> : null}
      </form>
      <h2>Типы встреч</h2>
      {meetingTypes.length === 0 ? (
        <p>Типы встреч ещё не созданы.</p>
      ) : (
        <ul>
          {meetingTypes.map((meetingType) => (
            <li key={meetingType.id}>
              {meetingType.name} — {meetingType.durationMinutes} мин{' '}
              {meetingType.description !== '' ? <p>{meetingType.description}</p> : null}
              <DeleteMeetingTypeForm id={meetingType.id} />
            </li>
          ))}
        </ul>
      )}
      <form action={slotFormAction} noValidate>
        <h2>Новый слот</h2>
        <div>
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
        <div>
          <label htmlFor="slot-date">Дата</label>
          <input id="slot-date" name="date" type="date" />
        </div>
        <div className="field-row">
          <label htmlFor="slot-time">Время</label>
          <input id="slot-time" name="time" type="time" aria-describedby="slot-time-zone" />
          <span id="slot-time-zone" className="field-hint">
            ({ownerTimeZone})
          </span>
        </div>
        <button type="submit">Создать слот</button>
        {slotState.status === 'error' ? <p role="alert">{slotState.message}</p> : null}
      </form>
      {slotState.status === 'success' ? (
        <p role="status">
          Слот создан: {formatOwnerDateTime(slotState.slot.startUtc, ownerTimeZone)} —{' '}
          {createdSlotTypeName}.
        </p>
      ) : null}
      <section aria-labelledby="owner-day-heading">
        <h2 id="owner-day-heading">Расписание на день</h2>
        <p>Часовой пояс: {ownerTimeZone}</p>
        <div>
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
          <p>Выберите день, чтобы посмотреть расписание.</p>
        ) : daySlots.length === 0 ? (
          <p>На этот день слотов нет.</p>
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
                  <time dateTime={slot.startUtc}>{timeLabel}</time>
                  <span>
                    {slot.meetingTypeName} — {slot.durationMinutes} мин
                  </span>
                  {slotState === 'past' ? (
                    <span className="slot__state">Прошедший</span>
                  ) : slotState === 'current' ? (
                    <span className="slot__state">Текущий</span>
                  ) : !slot.booked ? (
                    <span className="slot__state">Свободный</span>
                  ) : null}
                  {slot.booked ? (
                    <span className="slot__booking">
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
      <section aria-labelledby="bookings-heading">
        <h2 id="bookings-heading">Записи гостей</h2>
        <p>Часовой пояс: {ownerTimeZone}</p>
        {bookings.length === 0 ? (
          <p>Записей пока нет.</p>
        ) : (
          <ul aria-label="Все записи">
            {bookings.map((booking) => (
              <li key={booking.id}>
                {booking.guestName} — {booking.meetingTypeName} —{' '}
                <time dateTime={booking.startUtc}>
                  {formatOwnerDateTime(booking.startUtc, ownerTimeZone)}
                </time>
              </li>
            ))}
          </ul>
        )}
      </section>
    </section>
  );
};
