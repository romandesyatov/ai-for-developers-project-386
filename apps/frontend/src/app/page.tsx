import Link from 'next/link';

export default function HomePage() {
  return (
    <section>
      <h1>Календарь звонков</h1>
      <p>Выберите режим: управление расписанием или запись на звонок.</p>
      <ul>
        <li>
          <Link href="/admin">Управление расписанием</Link>
        </li>
        <li>
          <Link href="/book">Записаться на звонок</Link>
        </li>
      </ul>
    </section>
  );
}
