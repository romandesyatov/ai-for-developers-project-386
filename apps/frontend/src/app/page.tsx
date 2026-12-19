import Link from 'next/link';

export default function HomePage() {
  return (
    <section className="home">
      <h1>Календарь звонков</h1>
      <p>Выберите режим: управление расписанием или запись на звонок.</p>
      <div className="mode-cards">
        <Link href="/book" className="mode-card" aria-label="Записаться на звонок">
          <h2>Записаться на звонок</h2>
          <p>Выберите тип встречи, день и свободный слот.</p>
          <span className="mode-card__cta">Перейти к записи</span>
        </Link>
        <Link href="/admin" className="mode-card" aria-label="Управление расписанием">
          <h2>Управление расписанием</h2>
          <p>Создавайте типы встреч и слоты, следите за записями.</p>
          <span className="mode-card__cta">Открыть управление</span>
        </Link>
      </div>
    </section>
  );
}
