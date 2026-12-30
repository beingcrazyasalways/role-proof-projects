import type { Metadata } from 'next';
import App from '@/projects/prompt-lab/App';

export const metadata: Metadata = { title: 'Prompt Lab - AI Workflow Demo' };
export default function Page() { return <App />; }
