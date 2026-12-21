import { describe, expect, it } from 'vitest';
import { render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { FinancialCalculatorPage } from './FinancialCalculatorPage';

describe('FinancialCalculatorPage', () => {
  it('renders move-in cost breakdown and early departure risk calculations', async () => {
    const user = userEvent.setup();
    render(<FinancialCalculatorPage />);

    // Default Move-in Costs tab
    expect(screen.getByText(/Shared Rental & Move-In Calculator/i)).toBeDefined();
    expect(screen.getByText(/₹57,000/)).toBeDefined();

    // Switch to Early Departure Risk tab
    await user.click(screen.getByRole('button', { name: /Early Departure Risk/i }));
    expect(screen.getByText(/₹30,000/)).toBeDefined();

    const rentInputs = screen.getAllByRole('spinbutton');
    const departureRentInput = rentInputs[2]!;
    await user.clear(departureRentInput);
    await user.type(departureRentInput, '20000');

    expect(screen.getByText(/₹40,000/)).toBeDefined();
  });
});
