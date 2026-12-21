const FALLBACK_APP_VERSION = '0.0.0';

export const formatAppVersion = (version: string | undefined): string => {
  const trimmed = version?.trim();

  return `v${trimmed ? trimmed : FALLBACK_APP_VERSION}`;
};

export const getAppVersion = (): string => formatAppVersion(process.env.NEXT_PUBLIC_APP_VERSION);
