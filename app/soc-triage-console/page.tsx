import type { Metadata } from 'next';
import App from '@/projects/soc/App';

export const metadata: Metadata = { title: 'SOC Triage Console - Synthetic Demo by Suryansh Thakur' };
export default function Page() { return <App />; }
