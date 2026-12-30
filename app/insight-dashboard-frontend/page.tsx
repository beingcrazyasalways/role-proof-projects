import type { Metadata } from 'next';
import App from '@/projects/insight/App';

export const metadata: Metadata = { title: 'Insight Dashboard - Frontend Demo' };
export default function Page() { return <App />; }
