import type { Metadata } from 'next';
import App from '@/projects/habit/App';

export const metadata: Metadata = { title: 'Streak Garden - Habit App Demo' };
export default function Page() { return <App />; }
