import type { Metadata, Viewport } from 'next';
import type { ReactNode } from 'react';
import './globals.css';
import { Providers } from '@/components/shared/Providers';

const base = process.env.NEXT_PUBLIC_BASE_PATH || '';

export const metadata: Metadata = {
  title: 'Suryansh Thakur - Seven Role Projects, Honest Working Demos',
  description: 'Seven flagship projects, one per role family: Full Stack, Frontend, UI/UX, AI, App, Game and SOC. Next.js, React, TypeScript and Tailwind. Demo data labelled, zero invented claims.',
  manifest: `${base}/manifest.webmanifest`,
  icons: { icon: `${base}/icon.svg`, apple: `${base}/icon-192.png` },
};

export const viewport: Viewport = { themeColor: '#09090f', width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <Providers>{children}</Providers>
      </body>
    </html>
  );
}
