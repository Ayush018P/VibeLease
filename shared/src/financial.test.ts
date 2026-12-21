import { describe, expect, it } from 'vitest';
import { calculateFinancialExposure, calculateMoveInCosts } from './financial.js';

describe('calculateFinancialExposure', () => {
  it('computes the standard 11-month Pune example accurately', () => {
    const result = calculateFinancialExposure({
      totalMonthlyRent: 30000,
      totalFlatmates: 2,
      individualContribution: 15000,
      agreementDurationMonths: 11,
      expectedDepartureMonth: 8,
      replacementPeriodMonths: 2,
      monthlyFixedExpenses: 0,
    });

    expect(result.remainingAgreementMonths).toBe(3);
    expect(result.uncoveredMonths).toBe(2);
    expect(result.uncoveredRent).toBe(30000);
    expect(result.totalAdditionalPerRemaining).toBe(30000);
    expect(result.additionalMonthlyPerRemaining).toBe(15000);
  });

  it('caps uncovered months at the remaining agreement duration', () => {
    const result = calculateFinancialExposure({
      totalMonthlyRent: 36000,
      totalFlatmates: 3,
      individualContribution: 12000,
      agreementDurationMonths: 11,
      expectedDepartureMonth: 10,
      replacementPeriodMonths: 4,
      monthlyFixedExpenses: 3000,
    });

    expect(result.remainingAgreementMonths).toBe(1);
    expect(result.uncoveredMonths).toBe(1);
    expect(result.uncoveredRent).toBe(12000);
    expect(result.uncoveredFixedExpenses).toBe(1000);
    expect(result.totalProjectedExposure).toBe(13000);
    expect(result.totalAdditionalPerRemaining).toBe(6500);
  });

  it('rejects invalid inputs such as departure beyond duration or single occupant', () => {
    expect(() =>
      calculateFinancialExposure({
        totalMonthlyRent: 20000,
        totalFlatmates: 1,
        individualContribution: 20000,
        agreementDurationMonths: 11,
        expectedDepartureMonth: 5,
        replacementPeriodMonths: 1,
        monthlyFixedExpenses: 0,
      })
    ).toThrow();

    expect(() =>
      calculateFinancialExposure({
        totalMonthlyRent: 30000,
        totalFlatmates: 2,
        individualContribution: 15000,
        agreementDurationMonths: 11,
        expectedDepartureMonth: 12,
        replacementPeriodMonths: 1,
        monthlyFixedExpenses: 0,
      })
    ).toThrow();
  });

  it('calculates move-in cost breakdown accurately across occupants', () => {
    const res = calculateMoveInCosts({
      monthlyRent: 30000,
      securityDeposit: 60000,
      brokerage: 15000,
      maintenance: 2000,
      furniture: 5000,
      utilities: 2000,
      otherExpenses: 0,
      occupants: 2,
    });

    expect(res.recurringMonthlyTotal).toBe(34000);
    expect(res.recurringMonthlyPerPerson).toBe(17000);
    expect(res.refundableDepositPerPerson).toBe(30000);
    expect(res.nonRefundableUpfrontTotal).toBe(20000);
    expect(res.sharedUpfrontCost).toBe(114000);
    expect(res.individualUpfrontCost).toBe(57000);
  });
});

