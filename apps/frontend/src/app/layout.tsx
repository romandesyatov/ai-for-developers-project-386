import type { Metadata } from 'next';
import { connection } from 'next/server';
import type { ReactNode } from 'react';
import { InlineScript } from '@/components/inline-script';
import { Navigation } from '@/components/navigation';
import { buildRuntimeConfigScript, readEnvApiUrl } from '@/lib/runtime-config';
import './globals.css';

export const metadata: Metadata = {
  title: 'Календарь звонков',
  description: 'Бронирование звонков по календарю',
};

export default async function RootLayout({ children }: Readonly<{ children: ReactNode }>) {
  await connection();
  const runtimeApiUrl = readEnvApiUrl();

  return (
    <html lang="ru">
      <body>
        {runtimeApiUrl ? <InlineScript html={buildRuntimeConfigScript(runtimeApiUrl)} /> : null}
        <Navigation />
        <main>{children}</main>
      </body>
    </html>
  );
}
