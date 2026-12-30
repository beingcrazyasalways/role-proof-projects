import type { Metadata } from 'next';
import App from '@/projects/taskflow/App';

export const metadata: Metadata = { title: 'TaskFlow - Full Stack Demo' };
export default function Page() { return <App />; }
