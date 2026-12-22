import Link from 'next/link';
import { getAppVersion } from '@/lib/app-version';

const modes = [
  {
    href: '/book',
    title: 'Записаться на звонок',
    description: 'Выберите тип встречи, день и свободный слот.',
    cta: 'Перейти к записи',
    icon: (
      <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
        <rect
          x="3"
          y="4.5"
          width="16"
          height="14.5"
          rx="3"
          stroke="currentColor"
          strokeWidth="1.7"
        />
        <path
          d="M3 9h16M7.5 2.5v4M14.5 2.5v4"
          stroke="currentColor"
          strokeWidth="1.7"
          strokeLinecap="round"
        />
      </svg>
    ),
  },
  {
    href: '/admin',
    title: 'Управление расписанием',
    description: 'Создавайте типы встреч и слоты, следите за записями.',
    cta: 'Открыть управление',
    icon: (
      <svg width="22" height="22" viewBox="0 0 22 22" fill="none">
        <rect
          x="3"
          y="4.5"
          width="16"
          height="14.5"
          rx="3"
          stroke="currentColor"
          strokeWidth="1.7"
        />
        <path d="M7 10.5h8M7 14h5" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" />
      </svg>
    ),
  },
];

export default function HomePage() {
  return (
    <section className="container page">
      <div className="page-head">
        <div className="home-title-row">
          <h1>Календарь звонков</h1>
          <p className="app-version">{getAppVersion()}</p>
        </div>
        <p className="page-subtitle">
          Выберите режим: управление расписанием или запись на звонок.
        </p>
      </div>
      <div className="mode-cards">
        {modes.map(({ href, title, description, cta, icon }) => (
          <Link key={href} href={href} className="mode-card" aria-label={title}>
            <span className="mode-card__icon" aria-hidden="true">
              {icon}
            </span>
            <h2>{title}</h2>
            <p>{description}</p>
            <span className="mode-card__cta">{cta} →</span>
          </Link>
        ))}
      </div>
    </section>
  );
}
