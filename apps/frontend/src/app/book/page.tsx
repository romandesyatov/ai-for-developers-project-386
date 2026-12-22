import { BookFlow } from '@/components/book-flow';
import {
  fetchAvailableMeetingTypes,
  fetchSlots,
  type MeetingType,
  type SlotListItem,
} from '@/lib/api';
import { getOwnerHorizonDays } from '@/lib/schedule';

interface BookPageProps {
  searchParams: Promise<{ type?: string | string[]; day?: string | string[] }>;
}

const singleValue = (value: string | string[] | undefined): string | undefined =>
  Array.isArray(value) ? value[0] : value;

export default async function BookPage({ searchParams }: BookPageProps) {
  const params = await searchParams;
  const typeParam = singleValue(params.type);
  const dayParam = singleValue(params.day);
  const horizonDays = getOwnerHorizonDays();
  let meetingTypes: MeetingType[] = [];
  let loadError: string | null = null;

  try {
    meetingTypes = await fetchAvailableMeetingTypes();
  } catch (error) {
    loadError = error instanceof Error ? error.message : 'Не удалось загрузить типы встреч';
  }

  if (loadError !== null) {
    return (
      <section className="container page page--narrow">
        <h1>Запись на звонок</h1>
        <p role="alert" className="callout callout--error">
          {loadError}
        </p>
      </section>
    );
  }

  const selectedType =
    typeParam === undefined
      ? null
      : (meetingTypes.find((meetingType) => String(meetingType.id) === typeParam) ?? null);
  const selectedDay =
    selectedType !== null && dayParam !== undefined && horizonDays.includes(dayParam)
      ? dayParam
      : null;
  let slots: SlotListItem[] = [];
  let slotsError: string | null = null;

  if (selectedType !== null && selectedDay !== null) {
    try {
      slots = await fetchSlots(selectedDay, {
        meetingTypeId: selectedType.id,
        availableOnly: true,
      });
    } catch (error) {
      slotsError = error instanceof Error ? error.message : 'Не удалось загрузить слоты';
    }
  }

  return (
    <BookFlow
      key={`${typeParam ?? ''}:${dayParam ?? ''}`}
      meetingTypes={meetingTypes}
      horizonDays={horizonDays}
      selectedType={selectedType}
      selectedDay={selectedDay}
      slots={slots}
      slotsError={slotsError}
    />
  );
}
