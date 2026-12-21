import {
  financialCalculatorSchema,
  moveInCostSchema,
  type FinancialCalculatorInput,
  type MoveInCostInput,
} from './schemas.js';

export interface FinancialExposureResult {
  remainingAgreementMonths: number;
  uncoveredMonths: number;
  uncoveredRent: number;
  uncoveredFixedExpenses: number;
  totalProjectedExposure: number;
  remainingFlatmates: number;
  additionalMonthlyPerRemaining: number;
  totalAdditionalPerRemaining: number;
  assumptions: string[];
}

export function calculateFinancialExposure(input: FinancialCalculatorInput): FinancialExposureResult {
  const parsed = financialCalculatorSchema.parse(input);

  const remainingFlatmates = parsed.totalFlatmates - 1;
  if (remainingFlatmates <= 0) {
    throw new Error('At least one remaining flatmate is required to calculate shared exposure.');
  }

  if (parsed.expectedDepartureMonth > parsed.agreementDurationMonths) {
    throw new Error('Expected departure month cannot exceed agreement duration.');
  }

  const remainingAgreementMonths = Math.max(
    0,
    parsed.agreementDurationMonths - parsed.expectedDepartureMonth
  );

  // Cap uncovered months at the remaining agreement duration
  const uncoveredMonths = Math.min(parsed.replacementPeriodMonths, remainingAgreementMonths);

  const uncoveredRent = Math.round(parsed.individualContribution * uncoveredMonths);
  const departingFixedShare =
    (parsed.monthlyFixedExpenses / parsed.totalFlatmates) * uncoveredMonths;
  const uncoveredFixedExpenses = Math.round(departingFixedShare);

  const totalProjectedExposure = uncoveredRent + uncoveredFixedExpenses;
  const totalAdditionalPerRemaining = Math.round(totalProjectedExposure / remainingFlatmates);
  const additionalMonthlyPerRemaining =
    uncoveredMonths > 0 ? Math.round(totalAdditionalPerRemaining / uncoveredMonths) : 0;

  const assumptions = [
    `Remaining lease duration after month ${parsed.expectedDepartureMonth} is ${remainingAgreementMonths} month(s); uncovered period is capped at ${uncoveredMonths} month(s).`,
    `Assumes the departing flatmate's ₹${parsed.individualContribution.toLocaleString('en-IN')}/month share is not covered by forfeited security deposit.`,
    `Fixed monthly expenses (₹${parsed.monthlyFixedExpenses.toLocaleString('en-IN')}) are split equally across ${parsed.totalFlatmates} occupants during occupied months and absorbed by ${remainingFlatmates} remaining flatmate(s) while vacant.`,
    'This is an informational budgeting estimate, not financial or legal advice.',
  ];

  return {
    remainingAgreementMonths,
    uncoveredMonths,
    uncoveredRent,
    uncoveredFixedExpenses,
    totalProjectedExposure,
    remainingFlatmates,
    additionalMonthlyPerRemaining,
    totalAdditionalPerRemaining,
    assumptions,
  };
}

export interface MoveInCostResult {
  sharedUpfrontCost: number;
  individualUpfrontCost: number;
  recurringMonthlyTotal: number;
  recurringMonthlyPerPerson: number;
  refundableDepositTotal: number;
  refundableDepositPerPerson: number;
  nonRefundableUpfrontTotal: number;
  nonRefundableUpfrontPerPerson: number;
  assumptions: string[];
}

export function calculateMoveInCosts(input: MoveInCostInput): MoveInCostResult {
  const p = moveInCostSchema.parse(input);

  const recurringMonthlyTotal = Math.round(p.monthlyRent + p.maintenance + p.utilities);
  const recurringMonthlyPerPerson = Math.round(recurringMonthlyTotal / p.occupants);

  const refundableDepositTotal = Math.round(p.securityDeposit);
  const refundableDepositPerPerson = Math.round(refundableDepositTotal / p.occupants);

  const nonRefundableUpfrontTotal = Math.round(p.brokerage + p.furniture + p.otherExpenses);
  const nonRefundableUpfrontPerPerson = Math.round(nonRefundableUpfrontTotal / p.occupants);

  // First month rent + maintenance + utilities + deposit + brokerage + furniture + other setup costs
  const sharedUpfrontCost = Math.round(
    recurringMonthlyTotal + refundableDepositTotal + nonRefundableUpfrontTotal
  );
  const individualUpfrontCost = Math.round(sharedUpfrontCost / p.occupants);

  const assumptions = [
    `Assumes equal cost split across ${p.occupants} occupant(s) for rent, deposit, and setup expenses.`,
    'Upfront total includes first month recurring charges (rent, maintenance, utilities), security deposit, brokerage, furniture, and other setup costs.',
    'Security deposit is treated as refundable subject to landlord inspection and lease terms; brokerage and setup items are non-refundable.',
  ];

  return {
    sharedUpfrontCost,
    individualUpfrontCost,
    recurringMonthlyTotal,
    recurringMonthlyPerPerson,
    refundableDepositTotal,
    refundableDepositPerPerson,
    nonRefundableUpfrontTotal,
    nonRefundableUpfrontPerPerson,
    assumptions,
  };
}
