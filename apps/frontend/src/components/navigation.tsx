import Link from 'next/link';

const links = [
  { href: '/', label: 'Главная' },
  { href: '/admin', label: 'Управление расписанием' },
  { href: '/book', label: 'Запись на звонок' },
];

export const Navigation = () => (
  <nav aria-label="Основная навигация">
    <ul>
      {links.map(({ href, label }) => (
        <li key={href}>
          <Link href={href}>{label}</Link>
        </li>
      ))}
    </ul>
  </nav>
);
