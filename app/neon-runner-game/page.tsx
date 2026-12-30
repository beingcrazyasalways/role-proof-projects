import type { Metadata } from 'next';
import App from '@/projects/neon-runner/App';

export const metadata: Metadata = { title: 'Neon Runner - Canvas Game Demo' };
export default function Page() { return <App />; }
