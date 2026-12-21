import Link from 'next/link';
import { getAppVersion } from '@/lib/app-version';

const modes = [
  {
    href: '/book',
    title: 'Записаться на звонок',
    description: 'Выберите тип встречи, день и свободный слот.',
    cta: 'Перейти к записи',
  },
  {
    href: '/admin',
    title: 'Управление расписанием',
    description: 'Создавайте типы встреч и слоты, следите за записями.',
    cta: 'Открыть управление',
  },
];

export default function HomePage() {
  return (
    <section>
      <h1>Календарь звонков</h1>
      <p className="app-version">{getAppVersion()}</p>
      <p>Выберите режим: управление расписанием или запись на звонок.</p>
      <div className="mode-cards">
        {modes.map(({ href, title, description, cta }) => (
          <Link key={href} href={href} className="mode-card" aria-label={title}>
            <h2>{title}</h2>
            <p>{description}</p>
            <span className="mode-card__cta">{cta}</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
