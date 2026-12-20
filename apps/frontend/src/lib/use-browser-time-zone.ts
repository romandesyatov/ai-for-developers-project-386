'use client';

import { useSyncExternalStore } from 'react';
import { getBrowserTimeZone } from './format';

const subscribe = () => () => {};
const getServerSnapshot = (): string | null => null;

export const useBrowserTimeZone = (): string | null =>
  useSyncExternalStore(subscribe, getBrowserTimeZone, getServerSnapshot);
