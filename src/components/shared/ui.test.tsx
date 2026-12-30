import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { DemoBadge, EmptyState, StatCard } from './ui';

describe('shared UI', () => {
  it('renders the demo label honestly', () => {
    render(<DemoBadge />);
    expect(screen.getByText('DEMO DATA')).toBeTruthy();
  });
  it('renders empty state and stat card', () => {
    render(<><EmptyState title="Nothing here" hint="Try again" /><StatCard label="Open" value={3} /></>);
    expect(screen.getByText('Nothing here')).toBeTruthy();
    expect(screen.getByText('3')).toBeTruthy();
  });
});
