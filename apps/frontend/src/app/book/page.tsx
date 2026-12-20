'use client';

import { useEffect, useState, type FormEvent } from 'react';
import {
  createBooking,
  fetchAvailableMeetingTypes,
  fetchSlots,
  type MeetingType,
  type Slot,
} from '../../lib/api';

const HORIZON_DAYS = 14;
const MONTHS = [
  'января',
  'февраля',
  'марта',
  'апреля',
  'мая',
  'июня',
  'июля',
  'августа',
  'сентября',
  'октября',
  'ноября',
  'декабря',
];
const WEEKDAYS = ['вс', 'пн', 'вт', 'ср', 'чт', 'пт', 'сб'];

const buildHorizonDays = (): string[] => {
  const today = new Date();
  const days: string[] = [];

  for (let offset = 0; offset < HORIZON_DAYS; offset += 1) {
    const date = new Date(today.getFullYear(), today.getMonth(), today.getDate() + offset);
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, '0');
    const day = String(date.getDate()).padStart(2, '0');
    days.push(`${year}-${month}-${day}`);
  }

  return days;
};

const formatDayLabel = (value: string): string => {
  const [year, month, day] = value.split('-').map(Number);

  if (!year || !month || !day) {
    return value;
  }

  const date = new Date(Date.UTC(year, month - 1, day));

  return `${day} ${MONTHS[month - 1] ?? ''}, ${WEEKDAYS[date.getUTCDay()] ?? ''}`;
};

const formatTime = (iso: string): string => {
  const date = new Date(iso);

  return `${String(date.getHours()).padStart(2, '0')}:${String(date.getMinutes()).padStart(2, '0')}`;
};

const filterAvailableSlots = (slots: Slot[]): Slot[] => {
  const nowMs = Date.now();

  return slots.filter((slot) => !slot.booked && Date.parse(slot.startUtc) > nowMs);
};

export default function BookPage() {
  const [meetingTypes, setMeetingTypes] = useState<MeetingType[]>([]);
  const [typesLoaded, setTypesLoaded] = useState(false);
  const [selectedType, setSelectedType] = useState<MeetingType | null>(null);
  const [horizonDays] = useState<string[]>(buildHorizonDays);
  const [selectedDate, setSelectedDate] = useState<string | null>(null);
  const [slots, setSlots] = useState<Slot[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);
  const [guestName, setGuestName] = useState('');
  const [confirmation, setConfirmation] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        const types = await fetchAvailableMeetingTypes();

        if (active) {
          setMeetingTypes(types);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Не удалось загрузить типы встреч');
        }
      } finally {
        if (active) {
          setTypesLoaded(true);
        }
      }
    };

    void load();

    return () => {
      active = false;
    };
  }, []);

  const handleSelectType = (meetingType: MeetingType) => {
    setSelectedType(meetingType);
    setSelectedDate(null);
    setSlots([]);
    setSelectedSlot(null);
    setGuestName('');
    setConfirmation(null);
    setError(null);
  };

  const handleSelectDate = async (date: string) => {
    if (!selectedType) {
      return;
    }

    setSelectedDate(date);
    setSelectedSlot(null);
    setGuestName('');
    setSlots([]);
    setSlotsLoading(true);
    setError(null);

    try {
      const loaded = await fetchSlots(date, {
        meetingTypeId: selectedType.id,
        availableOnly: true,
      });
      setSlots(filterAvailableSlots(loaded));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось загрузить слоты');
    } finally {
      setSlotsLoading(false);
    }
  };

  const handleBackToCalendar = () => {
    setSelectedDate(null);
    setSlots([]);
    setSelectedSlot(null);
    setGuestName('');
    setError(null);
  };

  const handleReset = () => {
    setSelectedType(null);
    setSelectedDate(null);
    setSlots([]);
    setSelectedSlot(null);
    setGuestName('');
    setConfirmation(null);
    setError(null);
  };

  const handleSelectSlot = (slot: Slot) => {
    setSelectedSlot(slot);
    setGuestName('');
    setConfirmation(null);
    setError(null);
  };

  const handleBookingSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    if (!selectedType || !selectedDate || !selectedSlot) {
      return;
    }

    setError(null);
    setConfirmation(null);

    const slot = selectedSlot;
    const date = selectedDate;
    const meetingType = selectedType;

    try {
      const booking = await createBooking({ slotId: slot.id, guestName });

      setSlots((current) => current.filter((item) => item.id !== slot.id));
      setSelectedSlot(null);
      setGuestName('');
      setConfirmation(
        `Вы записались на «${meetingType.name}» на ${formatDayLabel(date)} в ${formatTime(slot.startUtc)}. Имя гостя: ${booking.guestName}.`,
      );

      try {
        const types = await fetchAvailableMeetingTypes();
        setMeetingTypes(types);
      } catch {
        // Confirmation stays visible even if refreshing the type list fails.
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось записаться');
    }
  };

  return (
    <section>
      <h1>Запись на звонок</h1>
      {error ? <p role="alert">{error}</p> : null}
      {confirmation ? (
        <div role="status">
          <h2>Запись подтверждена</h2>
          <p>{confirmation}</p>
        </div>
      ) : null}
      {selectedType === null ? (
        <>
          <h2>Выберите тип встречи</h2>
          {typesLoaded && meetingTypes.length === 0 ? (
            <p>Сейчас нет доступных типов встреч.</p>
          ) : (
            <ul>
              {meetingTypes.map((meetingType) => (
                <li key={meetingType.id}>
                  <button type="button" onClick={() => handleSelectType(meetingType)}>
                    {meetingType.name} — {meetingType.durationMinutes} мин
                  </button>
                </li>
              ))}
            </ul>
          )}
        </>
      ) : (
        <>
          <h2>{selectedType.name}</h2>
          <p>{selectedType.durationMinutes} мин</p>
          <button type="button" onClick={handleReset}>
            Выбрать другой тип встречи
          </button>
          {selectedDate === null ? (
            <>
              <h3>Выберите день</h3>
              <div role="group" aria-label="Календарь на 14 дней">
                {horizonDays.map((date) => (
                  <button
                    key={date}
                    type="button"
                    aria-pressed={selectedDate === date}
                    onClick={() => void handleSelectDate(date)}
                  >
                    {formatDayLabel(date)}
                  </button>
                ))}
              </div>
            </>
          ) : (
            <>
              <h3>{formatDayLabel(selectedDate)}</h3>
              <button type="button" onClick={handleBackToCalendar}>
                Выбрать другой день
              </button>
              {slotsLoading ? (
                <p>Загрузка слотов…</p>
              ) : slots.length === 0 ? (
                <p>Свободных слотов в этот день нет.</p>
              ) : (
                <ul>
                  {slots.map((slot) => (
                    <li key={slot.id}>
                      <button
                        type="button"
                        aria-pressed={selectedSlot?.id === slot.id}
                        onClick={() => handleSelectSlot(slot)}
                      >
                        <time dateTime={slot.startUtc}>{formatTime(slot.startUtc)}</time>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
              {selectedSlot ? (
                <form onSubmit={(event) => void handleBookingSubmit(event)} noValidate>
                  <h3>Подтверждение записи</h3>
                  <p>
                    Выбрано время:{' '}
                    <time dateTime={selectedSlot.startUtc}>
                      {formatTime(selectedSlot.startUtc)}
                    </time>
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
}
