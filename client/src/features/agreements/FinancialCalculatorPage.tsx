import { useMemo, useState } from 'react';
import {
  calculateFinancialExposure,
  calculateMoveInCosts,
  type FinancialCalculatorInput,
  type MoveInCostInput,
} from '@vibelease/shared';
import { Info } from 'lucide-react';

export function FinancialCalculatorPage() {
  const [mode, setMode] = useState<'move_in' | 'departure'>('move_in');

  const [moveInInput, setMoveInInput] = useState<MoveInCostInput>({
    monthlyRent: 30000,
    securityDeposit: 60000,
    brokerage: 15000,
    maintenance: 2000,
    furniture: 5000,
    utilities: 2000,
    otherExpenses: 0,
    occupants: 2,
  });

  const [departureInput, setDepartureInput] = useState<FinancialCalculatorInput>({
    totalMonthlyRent: 30000,
    totalFlatmates: 2,
    individualContribution: 15000,
    agreementDurationMonths: 11,
    expectedDepartureMonth: 8,
    replacementPeriodMonths: 2,
    monthlyFixedExpenses: 2000,
  });

  const moveInCalc = useMemo(() => {
    try {
      return { result: calculateMoveInCosts(moveInInput), error: null };
    } catch (err) {
      return { result: null, error: err instanceof Error ? err.message : 'Invalid inputs' };
    }
  }, [moveInInput]);

  const departureCalc = useMemo(() => {
    try {
      return { result: calculateFinancialExposure(departureInput), error: null };
    } catch (err) {
      return {
        result: null,
        error: err instanceof Error ? err.message : 'Invalid calculator inputs',
      };
    }
  }, [departureInput]);

  return (
    <div className="max-w-4xl mx-auto space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-4">
        <div>
          <h1 className="font-serif text-2xl sm:text-3xl text-charcoal tracking-tight">
            Shared Rental &amp; Move-In Calculator
          </h1>
          <p className="text-sm text-muted mt-0.5">
            Plan upfront move-in cash requirements and mid-lease early-departure exposure.
          </p>
        </div>

        <div className="inline-flex rounded-lg border border-border bg-surface p-0.5 text-xs">
          <button
            type="button"
            onClick={() => setMode('move_in')}
            className={`px-3 py-1.5 rounded-md font-medium ${
              mode === 'move_in' ? 'bg-forest text-white' : 'text-muted hover:text-charcoal'
            }`}
          >
            Move-in Costs
          </button>
          <button
            type="button"
            onClick={() => setMode('departure')}
            className={`px-3 py-1.5 rounded-md font-medium ${
              mode === 'departure' ? 'bg-forest text-white' : 'text-muted hover:text-charcoal'
            }`}
          >
            Early Departure Risk
          </button>
        </div>
      </div>

      {mode === 'move_in' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-6 bg-surface border border-border rounded-xl p-6 space-y-4">
            <p className="text-xs font-semibold uppercase tracking-widest text-muted">
              Move-In Inputs (INR)
            </p>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium mb-1">Monthly rent</label>
                <input
                  type="number"
                  value={moveInInput.monthlyRent}
                  onChange={(e) =>
                    setMoveInInput((p) => ({ ...p, monthlyRent: Number(e.target.value) || 0 }))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-border text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Security deposit</label>
                <input
                  type="number"
                  value={moveInInput.securityDeposit}
                  onChange={(e) =>
                    setMoveInInput((p) => ({ ...p, securityDeposit: Number(e.target.value) || 0 }))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-border text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Brokerage</label>
                <input
                  type="number"
                  value={moveInInput.brokerage}
                  onChange={(e) =>
                    setMoveInInput((p) => ({ ...p, brokerage: Number(e.target.value) || 0 }))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-border text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Monthly maintenance</label>
                <input
                  type="number"
                  value={moveInInput.maintenance}
                  onChange={(e) =>
                    setMoveInInput((p) => ({ ...p, maintenance: Number(e.target.value) || 0 }))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-border text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Furniture &amp; setup</label>
                <input
                  type="number"
                  value={moveInInput.furniture}
                  onChange={(e) =>
                    setMoveInInput((p) => ({ ...p, furniture: Number(e.target.value) || 0 }))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-border text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Utilities (Wi-Fi, power)</label>
                <input
                  type="number"
                  value={moveInInput.utilities}
                  onChange={(e) =>
                    setMoveInInput((p) => ({ ...p, utilities: Number(e.target.value) || 0 }))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-border text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Other one-time expenses</label>
                <input
                  type="number"
                  value={moveInInput.otherExpenses}
                  onChange={(e) =>
                    setMoveInInput((p) => ({ ...p, otherExpenses: Number(e.target.value) || 0 }))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-border text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium mb-1">Number of occupants</label>
                <input
                  type="number"
                  min={1}
                  max={10}
                  value={moveInInput.occupants}
                  onChange={(e) =>
                    setMoveInInput((p) => ({ ...p, occupants: Number(e.target.value) || 1 }))
                  }
                  className="w-full px-3 py-2 rounded-lg border border-border text-sm tabular-nums"
                />
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 bg-surface border border-border rounded-xl p-6 space-y-5">
            <p className="text-xs font-semibold uppercase tracking-widest text-forest">
              Move-In Breakdown
            </p>
            {moveInCalc.error && (
              <div className="p-3 rounded-lg bg-terracotta-soft text-xs text-terracotta-dark">
                {moveInCalc.error}
              </div>
            )}
            {moveInCalc.result && (
              <>
                <div className="grid grid-cols-2 gap-6 border-b border-border pb-5">
                  <div>
                    <p className="text-xs text-muted">Your upfront cost</p>
                    <p className="text-3xl font-serif font-semibold text-forest mt-1 tabular-nums">
                      ₹{moveInCalc.result.individualUpfrontCost.toLocaleString('en-IN')}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted">Shared upfront total</p>
                    <p className="text-3xl font-serif font-semibold text-charcoal mt-1 tabular-nums">
                      ₹{moveInCalc.result.sharedUpfrontCost.toLocaleString('en-IN')}
                    </p>
                  </div>
                </div>

                <div className="space-y-2 text-sm">
                  <div className="flex justify-between">
                    <span className="text-muted">Recurring monthly (per person)</span>
                    <span className="font-medium tabular-nums">
                      ₹{moveInCalc.result.recurringMonthlyPerPerson.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted">Refundable deposit (per person)</span>
                    <span className="font-medium tabular-nums">
                      ₹{moveInCalc.result.refundableDepositPerPerson.toLocaleString('en-IN')}
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-muted">Non-refundable setup (per person)</span>
                    <span className="font-medium text-terracotta-dark tabular-nums">
                      ₹{moveInCalc.result.nonRefundableUpfrontPerPerson.toLocaleString('en-IN')}
                    </span>
                  </div>
                </div>

                <div className="pt-3 border-t border-border space-y-1.5">
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-muted flex items-center gap-1.5">
                    <Info className="w-3.5 h-3.5" />
                    Assumptions
                  </p>
                  {moveInCalc.result.assumptions.map((a) => (
                    <p key={a} className="text-xs text-muted">
                      · {a}
                    </p>
                  ))}
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {mode === 'departure' && (
        <div className="grid lg:grid-cols-12 gap-6 items-start">
          <div className="lg:col-span-6 bg-surface border border-border rounded-xl p-6 space-y-4">
            <p className="text-xs font-semibold uppercase tracking-widest text-muted">
              Lease &amp; Departure Inputs
            </p>
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-charcoal mb-1.5">
                  Total monthly rent (INR)
                </label>
                <input
                  type="number"
                  value={departureInput.totalMonthlyRent}
                  onChange={(e) =>
                    setDepartureInput((p) => ({
                      ...p,
                      totalMonthlyRent: Number(e.target.value) || 0,
                    }))
                  }
                  className="w-full px-3.5 py-2 rounded-lg border border-border text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-charcoal mb-1.5">
                  Number of flatmates
                </label>
                <input
                  type="number"
                  min={2}
                  max={10}
                  value={departureInput.totalFlatmates}
                  onChange={(e) =>
                    setDepartureInput((p) => ({
                      ...p,
                      totalFlatmates: Number(e.target.value) || 2,
                    }))
                  }
                  className="w-full px-3.5 py-2 rounded-lg border border-border text-sm tabular-nums"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-medium text-charcoal mb-1.5">
                  Departing flatmate rent (INR)
                </label>
                <input
                  type="number"
                  value={departureInput.individualContribution}
                  onChange={(e) =>
                    setDepartureInput((p) => ({
                      ...p,
                      individualContribution: Number(e.target.value) || 0,
                    }))
                  }
                  className="w-full px-3.5 py-2 rounded-lg border border-border text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-charcoal mb-1.5">
                  Fixed monthly expenses (INR)
                </label>
                <input
                  type="number"
                  min={0}
                  value={departureInput.monthlyFixedExpenses}
                  onChange={(e) =>
                    setDepartureInput((p) => ({
                      ...p,
                      monthlyFixedExpenses: Number(e.target.value) || 0,
                    }))
                  }
                  className="w-full px-3.5 py-2 rounded-lg border border-border text-sm tabular-nums"
                />
              </div>
            </div>

            <div className="grid sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-charcoal mb-1.5">
                  Agreement (mo)
                </label>
                <input
                  type="number"
                  min={1}
                  max={36}
                  value={departureInput.agreementDurationMonths}
                  onChange={(e) =>
                    setDepartureInput((p) => ({
                      ...p,
                      agreementDurationMonths: Number(e.target.value) || 1,
                    }))
                  }
                  className="w-full px-3.5 py-2 rounded-lg border border-border text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-charcoal mb-1.5">
                  Departure month
                </label>
                <input
                  type="number"
                  min={1}
                  max={36}
                  value={departureInput.expectedDepartureMonth}
                  onChange={(e) =>
                    setDepartureInput((p) => ({
                      ...p,
                      expectedDepartureMonth: Number(e.target.value) || 1,
                    }))
                  }
                  className="w-full px-3.5 py-2 rounded-lg border border-border text-sm tabular-nums"
                />
              </div>
              <div>
                <label className="block text-xs font-medium text-charcoal mb-1.5">
                  Replacement (mo)
                </label>
                <input
                  type="number"
                  min={0}
                  max={12}
                  step={0.5}
                  value={departureInput.replacementPeriodMonths}
                  onChange={(e) =>
                    setDepartureInput((p) => ({
                      ...p,
                      replacementPeriodMonths: Number(e.target.value) || 0,
                    }))
                  }
                  className="w-full px-3.5 py-2 rounded-lg border border-border text-sm tabular-nums"
                />
              </div>
            </div>
          </div>

          <div className="lg:col-span-6 bg-surface border border-border rounded-xl p-6 space-y-5">
            <p className="text-xs font-semibold uppercase tracking-widest text-forest">
              Projected Exposure
            </p>

            {departureCalc.error && (
              <div className="p-3 rounded-lg bg-terracotta-soft text-xs text-terracotta-dark">
                {departureCalc.error}
              </div>
            )}

            {departureCalc.result && (
              <>
                <div className="grid grid-cols-2 gap-6 border-b border-border pb-5">
                  <div>
                    <p className="text-xs text-muted">Uncovered rent</p>
                    <p className="text-3xl font-serif font-semibold text-charcoal mt-1 tabular-nums">
                      ₹{departureCalc.result.uncoveredRent.toLocaleString('en-IN')}
                    </p>
                  </div>
                  <div>
                    <p className="text-xs text-muted">Extra per remaining flatmate</p>
                    <p className="text-3xl font-serif font-semibold text-terracotta-dark mt-1 tabular-nums">
                      ₹{departureCalc.result.totalAdditionalPerRemaining.toLocaleString('en-IN')}
                    </p>
                    <p className="text-xs text-muted mt-0.5 tabular-nums">
                      ₹{departureCalc.result.additionalMonthlyPerRemaining.toLocaleString('en-IN')}
                      /mo over {departureCalc.result.uncoveredMonths}m
                    </p>
                  </div>
                </div>

                <div className="flex items-baseline justify-between">
                  <span className="text-sm font-medium text-charcoal">
                    Total projected additional expenses
                  </span>
                  <span className="text-xl font-serif font-semibold text-forest tabular-nums">
                    ₹{departureCalc.result.totalProjectedExposure.toLocaleString('en-IN')}
                  </span>
                </div>

                <div className="space-y-2 pt-3 border-t border-border">
                  <p className="text-[11px] font-semibold uppercase tracking-widest text-muted flex items-center gap-1.5">
                    <Info className="w-3.5 h-3.5" />
                    Calculation Assumptions
                  </p>
                  <ul className="space-y-1.5 text-xs text-muted leading-relaxed">
                    {departureCalc.result.assumptions.map((a) => (
                      <li key={a}>· {a}</li>
                    ))}
                  </ul>
                </div>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
