'use client';
import { useEffect, type ReactNode } from 'react';
import { MotionConfig } from 'framer-motion';
import { BASE_PATH } from '@/lib/hooks';

export function Providers({ children }: { children: ReactNode }) {
  useEffect(() => {
    if (process.env.NODE_ENV === 'production' && 'serviceWorker' in navigator) {
      navigator.serviceWorker.register(`${BASE_PATH}/sw.js`).catch(() => { /* PWA is progressive enhancement */ });
    }
  }, []);
  return <MotionConfig reducedMotion="user">{children}</MotionConfig>;
}
