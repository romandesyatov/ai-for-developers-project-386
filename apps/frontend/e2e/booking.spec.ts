import { expect, test } from '@playwright/test';
import { DateTime } from 'luxon';
import { E2E_OWNER_TIMEZONE } from './config';

const MEETING_TYPE_NAME = 'Консультация';
const MEETING_TYPE_DESCRIPTION = 'Разберём задачу и наметим план';
const MEETING_TYPE_DURATION = 30;
const GUEST_NAME = 'Иван';

test('guest books a slot and the owner sees the booking', async ({ page }) => {
  const ownerZone = E2E_OWNER_TIMEZONE;
  const ownerDay = DateTime.now().setZone(ownerZone).plus({ days: 1 }).toISODate();

  if (ownerDay === null) {
    throw new Error('Не удалось вычислить дату слота');
  }

  const slotStart = DateTime.fromISO(`${ownerDay}T10:00`, { zone: ownerZone });
  const slotStartUtc = slotStart.toUTC().toISO();

  if (!slotStart.isValid || slotStartUtc === null) {
    throw new Error('Не удалось вычислить время слота');
  }

  const browserZone = await page.evaluate(() => Intl.DateTimeFormat().resolvedOptions().timeZone);
  const guestTime = slotStart.setZone(browserZone).toFormat('HH:mm');
  const guestDateTime = slotStart
    .setZone(browserZone)
    .setLocale('ru')
    .toFormat('d MMMM yyyy, HH:mm');
  const ownerTime = slotStart.setZone(ownerZone).toFormat('HH:mm');
  const ownerDateTime = slotStart.setZone(ownerZone).toFormat('dd.MM.yyyy, HH:mm');
  const dayLabel = DateTime.fromISO(ownerDay, { zone: 'utc' })
    .setLocale('ru')
    .toFormat('d MMMM, ccc');

  await test.step('владелец создаёт тип встречи и слот', async () => {
    await page.goto('/admin');
    await expect(
      page.getByRole('heading', { level: 1, name: 'Управление расписанием' }),
    ).toBeVisible();
    await expect(page.locator('#slot-time-zone')).toHaveText(`(${ownerZone})`);
    await expect(page.getByText(`Часовой пояс: ${ownerZone}`)).toHaveCount(2);

    await page.getByLabel('Название').fill(MEETING_TYPE_NAME);
    await page.getByLabel('Описание').fill(MEETING_TYPE_DESCRIPTION);
    await page.getByLabel('Длительность, минут').fill(String(MEETING_TYPE_DURATION));
    await page.getByRole('button', { name: 'Создать тип встречи' }).click();

    await expect(
      page
        .getByRole('listitem')
        .filter({ has: page.getByRole('button', { name: 'Удалить', exact: true }) })
        .filter({ hasText: `${MEETING_TYPE_NAME} — ${MEETING_TYPE_DURATION} мин` }),
    ).toBeVisible();

    await page.getByLabel('Тип встречи').selectOption({
      label: `${MEETING_TYPE_NAME} — ${MEETING_TYPE_DURATION} мин`,
    });
    await page.getByLabel('Дата', { exact: true }).fill(ownerDay);
    await page.getByLabel('Время', { exact: true }).fill('10:00');
    await page.getByRole('button', { name: 'Создать слот' }).click();

    await expect(page.getByRole('status')).toHaveText(
      `Слот создан: ${ownerDateTime} — ${MEETING_TYPE_NAME}.`,
    );

    await page.goto(`/admin?day=${ownerDay}`);
    const daySlots = page.getByRole('list', { name: 'Слоты дня' });
    const slotItem = daySlots.getByRole('listitem').filter({ hasText: ownerTime });

    await expect(slotItem).toHaveCount(1);
    await expect(slotItem).toHaveAttribute('data-booked', 'false');
    await expect(slotItem).toContainText(`${MEETING_TYPE_NAME} — ${MEETING_TYPE_DURATION} мин`);
    await expect(slotItem).toContainText('Свободный');
  });

  await test.step('гость выбирает тип, день и время и подтверждает запись', async () => {
    await page.goto('/book');
    await page
      .getByRole('button', { name: `${MEETING_TYPE_NAME} — ${MEETING_TYPE_DURATION} мин` })
      .click();

    await expect(page).toHaveURL(/\/book\?type=\d+$/);
    await expect(page.getByRole('heading', { level: 2, name: MEETING_TYPE_NAME })).toBeVisible();
    await expect(page.getByText(MEETING_TYPE_DESCRIPTION)).toBeVisible();

    const calendar = page.getByRole('group', { name: 'Календарь на 14 дней' });
    await calendar.getByRole('button', { name: dayLabel }).click();
    await expect(page).toHaveURL(new RegExp(`/book\\?type=\\d+&day=${ownerDay}$`));

    const slotButton = page
      .locator('button')
      .filter({ has: page.locator(`time[datetime="${slotStartUtc}"]`) });
    await expect(slotButton).toHaveText(guestTime);
    await expect(page.locator('li').filter({ has: slotButton })).toContainText(`(${browserZone})`);
    await slotButton.click();

    await expect(
      page.getByRole('heading', { level: 3, name: 'Подтверждение записи' }),
    ).toBeVisible();
    await expect(page.locator('p').filter({ hasText: 'Выбрано время:' })).toContainText(
      `${guestTime} (${browserZone})`,
    );
    await page.getByLabel('Ваше имя').fill(GUEST_NAME);
    await page.getByRole('button', { name: 'Подтвердить запись' }).click();

    const confirmation = page.getByRole('status');
    await expect(confirmation).toContainText('Запись подтверждена');
    await expect(confirmation).toContainText(
      `Вы записались на «${MEETING_TYPE_NAME}» на ${guestDateTime} (${browserZone}). Имя гостя: ${GUEST_NAME}.`,
    );
  });

  await test.step('слот исчезает из доступных у гостя', async () => {
    const bookingPageUrl = page.url();
    await page.goto(bookingPageUrl);
    await expect(page.getByText('Сейчас нет доступных типов встреч.')).toBeVisible();
    await expect(page.locator('button time')).toHaveCount(0);
  });

  await test.step('владелец видит запись и занятый слот', async () => {
    await page.goto(`/admin?day=${ownerDay}`);

    const bookings = page.getByRole('list', { name: 'Все записи' });
    const bookingItem = bookings.getByRole('listitem');
    await expect(bookingItem).toHaveCount(1);
    await expect(bookingItem).toContainText(
      `${GUEST_NAME} — ${MEETING_TYPE_NAME} — ${ownerDateTime}`,
    );
    await expect(bookingItem.locator('time')).toHaveAttribute('datetime', slotStartUtc);

    const daySlots = page.getByRole('list', { name: 'Слоты дня' });
    const slotItem = daySlots.getByRole('listitem').filter({ hasText: ownerTime });
    await expect(slotItem).toHaveCount(1);
    await expect(slotItem).toHaveAttribute('data-booked', 'true');
    await expect(slotItem).toContainText(`Занят: ${GUEST_NAME}`);
    await expect(slotItem.getByRole('button', { name: /Удалить/ })).toHaveCount(0);

    await page.reload();
    await expect(page.getByRole('list', { name: 'Все записи' })).toContainText(
      `${GUEST_NAME} — ${MEETING_TYPE_NAME} — ${ownerDateTime}`,
    );
  });
});
