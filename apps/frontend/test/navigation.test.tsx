import { render, screen } from '@testing-library/react';
import type { ReactNode } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { Navigation } from '../src/components/navigation';

vi.mock('next/link', () => ({
  default: ({ href, children }: { href: string; children: ReactNode }) => (
    <a href={href}>{children}</a>
  ),
}));

describe('Navigation', () => {
  it('renders links to both modes on every page', () => {
    render(<Navigation />);

    expect(screen.getByRole('link', { name: 'Главная' }).getAttribute('href')).toBe('/');
    expect(screen.getByRole('link', { name: 'Управление расписанием' }).getAttribute('href')).toBe(
      '/admin',
    );
    expect(screen.getByRole('link', { name: 'Запись на звонок' }).getAttribute('href')).toBe(
      '/book',
    );
  });
});
