'use client';

import { useEffect, useState, type FormEvent } from 'react';
import {
  createMeetingType,
  createSlot,
  deleteMeetingType,
  fetchMeetingTypes,
  type MeetingType,
} from '../../lib/api';

export default function AdminPage() {
  const [meetingTypes, setMeetingTypes] = useState<MeetingType[]>([]);
  const [name, setName] = useState('');
  const [duration, setDuration] = useState('');
  const [slotMeetingTypeId, setSlotMeetingTypeId] = useState('');
  const [slotDate, setSlotDate] = useState('');
  const [slotTime, setSlotTime] = useState('');
  const [slotConfirmation, setSlotConfirmation] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;

    const load = async () => {
      try {
        const types = await fetchMeetingTypes();
        if (active) {
          setMeetingTypes(types);
        }
      } catch (err) {
        if (active) {
          setError(err instanceof Error ? err.message : 'Не удалось загрузить типы встреч');
        }
      }
    };

    void load();

    return () => {
      active = false;
    };
  }, []);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);

    try {
      const created = await createMeetingType({
        name,
        durationMinutes: Number(duration),
      });
      setMeetingTypes((current) => [...current, created]);
      setName('');
      setDuration('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось создать тип встречи');
    }
  };

  const handleDelete = async (id: number) => {
    setError(null);
    setSlotConfirmation(null);

    try {
      await deleteMeetingType(id);
      setMeetingTypes((current) => current.filter((meetingType) => meetingType.id !== id));
      setSlotMeetingTypeId((current) => (current === String(id) ? '' : current));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось удалить тип встречи');
    }
  };

  const handleSlotSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError(null);
    setSlotConfirmation(null);

    try {
      await createSlot({
        meetingTypeId: Number(slotMeetingTypeId),
        start: `${slotDate}T${slotTime}`,
      });
      setSlotConfirmation('Слот создан.');
      setSlotDate('');
      setSlotTime('');
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Не удалось создать слот');
    }
  };

  return (
    <section>
      <h1>Управление расписанием</h1>
      <form onSubmit={handleSubmit} noValidate>
        <h2>Новый тип встречи</h2>
        <div>
          <label htmlFor="meeting-type-name">Название</label>
          <input
            id="meeting-type-name"
            name="name"
            value={name}
            onChange={(event) => setName(event.target.value)}
          />
        </div>
        <div>
          <label htmlFor="meeting-type-duration">Длительность, минут</label>
          <input
            id="meeting-type-duration"
            name="durationMinutes"
            type="number"
            value={duration}
            onChange={(event) => setDuration(event.target.value)}
          />
        </div>
        <button type="submit">Создать тип встречи</button>
      </form>
      {error ? <p role="alert">{error}</p> : null}
      <h2>Типы встреч</h2>
      {meetingTypes.length === 0 ? (
        <p>Типы встреч ещё не созданы.</p>
      ) : (
        <ul>
          {meetingTypes.map((meetingType) => (
            <li key={meetingType.id}>
              {meetingType.name} — {meetingType.durationMinutes} мин{' '}
              <button type="button" onClick={() => void handleDelete(meetingType.id)}>
                Удалить
              </button>
            </li>
          ))}
        </ul>
      )}
      <form onSubmit={handleSlotSubmit} noValidate>
        <h2>Новый слот</h2>
        <div>
          <label htmlFor="slot-meeting-type">Тип встречи</label>
          <select
            id="slot-meeting-type"
            name="meetingTypeId"
            value={slotMeetingTypeId}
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
          <input
            id="slot-date"
            name="date"
            type="date"
            value={slotDate}
            onChange={(event) => setSlotDate(event.target.value)}
          />
        </div>
        <div>
          <label htmlFor="slot-time">Время</label>
          <input
            id="slot-time"
            name="time"
            type="time"
            value={slotTime}
            onChange={(event) => setSlotTime(event.target.value)}
          />
        </div>
        <button type="submit">Создать слот</button>
      </form>
      {slotConfirmation ? <p>{slotConfirmation}</p> : null}
    </section>
  );
}
