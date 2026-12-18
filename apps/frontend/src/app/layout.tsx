import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { Navigation } from '@/components/navigation';
import './globals.css';

export const metadata: Metadata = {
  title: 'Календарь звонков',
  description: 'Бронирование звонков по календарю',
};

export default function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <html lang="ru">
      <body>
        <Navigation />
        <main>{children}</main>
      </body>
    </html>
  );
}
