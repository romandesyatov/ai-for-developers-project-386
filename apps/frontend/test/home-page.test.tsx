import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import HomePage from '../src/app/page';

vi.mock('next/link', () => ({
  default: ({
    href,
    children,
    ...props
  }: {
    href: string;
    children: ReactNode;
    'aria-label'?: string;
    className?: string;
  }) => (
    <a href={href} {...props}>
      {children}
    </a>
  ),
}));

describe('HomePage', () => {
  it('renders prominent links to booking and schedule management', () => {
    const { container } = render(<HomePage />);

    expect(screen.getByRole('heading', { level: 1, name: 'Календарь звонков' })).toBeTruthy();

    const version = container.querySelector('p.app-version');
    expect(version).not.toBeNull();
    expect(version?.textContent).toMatch(/^v\d+\.\d+\.\d+/);

    const bookingLink = screen.getByRole('link', { name: 'Записаться на звонок' });
    expect(bookingLink.getAttribute('href')).toBe('/book');
    expect(bookingLink.textContent).toContain('Выберите тип встречи, день и свободный слот.');
    expect(bookingLink.textContent).toContain('Перейти к записи');

    const adminLink = screen.getByRole('link', { name: 'Управление расписанием' });
    expect(adminLink.getAttribute('href')).toBe('/admin');
    expect(adminLink.textContent).toContain('Создавайте типы встреч и слоты, следите за записями.');
    expect(adminLink.textContent).toContain('Открыть управление');
  });
});
