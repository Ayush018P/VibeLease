import type { CompatibilityResult } from '@vibelease/shared';
import { Check, MessageCircle } from 'lucide-react';

interface Props {
  result: CompatibilityResult;
  compact?: boolean;
}

export function CompatibilityBreakdownCard({ result, compact = false }: Props) {
  const categories = [
    { label: 'Lifestyle & habits', weight: '35%', value: result.breakdown.lifestyle },
    { label: 'House scenarios', weight: '30%', value: result.breakdown.scenario },
    { label: 'Budget overlap', weight: '15%', value: result.breakdown.budget },
    { label: 'Pune locality', weight: '10%', value: result.breakdown.location },
    { label: 'Move-in & tenure', weight: '10%', value: result.breakdown.moveInTenure },
  ];

  const summaryTone =
    result.overallScore >= 80
      ? 'Strong alignment across daily habits and household expectations.'
      : result.overallScore >= 60
        ? 'Solid practical fit with a few routine details worth aligning on.'
        : 'Partial overlap — review differences together before committing.';

  return (
    <div className="space-y-5">
      <div className="flex items-baseline justify-between gap-3 border-b border-border pb-4">
        <div>
          <p className="text-[11px] uppercase tracking-widest text-muted font-medium">
            Compatibility Heuristic
          </p>
          <p className="text-xs text-muted mt-1 leading-relaxed">{summaryTone}</p>
        </div>
        <div className="text-right shrink-0">
          <span className="text-3xl font-serif font-semibold text-forest tabular-nums">
            {result.overallScore}%
          </span>
          <p className="text-[11px] text-muted">{result.completeness}% complete</p>
        </div>
      </div>

      <div className="space-y-3">
        {categories.map((cat) => (
          <div key={cat.label}>
            <div className="flex justify-between text-xs mb-1">
              <span className="text-charcoal font-medium">
                {cat.label} <span className="text-muted font-normal">({cat.weight})</span>
              </span>
              <span className="font-medium text-charcoal tabular-nums">{cat.value}%</span>
            </div>
            <div className="h-1.5 rounded-full bg-sand overflow-hidden">
              <div
                className="h-full rounded-full bg-forest transition-all duration-300"
                style={{ width: `${cat.value}%` }}
              />
            </div>
          </div>
        ))}
      </div>

      {!compact && (
        <div className="space-y-4 pt-3 border-t border-border">
          <div>
            <h4 className="text-[11px] font-semibold uppercase tracking-widest text-forest mb-2 flex items-center gap-1.5">
              <Check className="w-3.5 h-3.5" />
              Shared Ground
            </h4>
            {result.sharedPreferences.length > 0 ? (
              <ul className="space-y-1 text-xs text-charcoal leading-relaxed">
                {result.sharedPreferences.map((item) => (
                  <li key={item} className="pl-3 relative before:content-[''] before:w-1 before:h-1 before:rounded-full before:bg-forest before:absolute before:left-0 before:top-2">
                    {item}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-muted">Complete more preferences to surface shared habits.</p>
            )}
          </div>

          <div>
            <h4 className="text-[11px] font-semibold uppercase tracking-widest text-terracotta-dark mb-2 flex items-center gap-1.5">
              <MessageCircle className="w-3.5 h-3.5" />
              Worth Discussing
            </h4>
            {result.differencesToDiscuss.length > 0 ? (
              <ul className="space-y-1 text-xs text-charcoal leading-relaxed">
                {result.differencesToDiscuss.map((item) => (
                  <li key={item} className="pl-3 relative before:content-[''] before:w-1 before:h-1 before:rounded-full before:bg-terracotta before:absolute before:left-0 before:top-2">
                    {item}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-xs text-muted">No notable practical differences surfaced.</p>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
