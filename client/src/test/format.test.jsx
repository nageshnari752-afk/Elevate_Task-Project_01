import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import { formatINR, getInitials, rupeesInputToPaise } from '../utils/format.js';
import { StatusBadge } from '../components/ui/StatusBadge.jsx';

describe('Client formatting and UI components', () => {
  it('formats INR from integer paise and converts rupee inputs safely', () => {
    expect(formatINR(500000)).toContain('5,000');
    expect(rupeesInputToPaise('1250')).toBe(125000);
    expect(rupeesInputToPaise(-10)).toBeNull();
    expect(getInitials('Priya Sharma')).toBe('PS');
  });

  it('renders accessible StatusBadge with explicit text labels', () => {
    render(<StatusBadge status="REVISION_REQUESTED" />);
    expect(screen.getByText('Revision Requested')).toBeInTheDocument();
  });
});
