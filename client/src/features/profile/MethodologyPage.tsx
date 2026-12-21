export function MethodologyPage() {
  return (
    <div className="max-w-3xl mx-auto space-y-6">
      <div className="border-b border-border pb-4">
        <h1 className="font-serif text-2xl sm:text-3xl text-charcoal tracking-tight">
          How Compatibility Scoring Works
        </h1>
        <p className="text-sm text-muted mt-0.5">
          Transparent product heuristics — no black-box algorithms or personality labels.
        </p>
      </div>

      <div className="bg-surface border border-border rounded-2xl p-6 sm:p-8 divide-y divide-border text-sm text-charcoal leading-relaxed">
        <section className="pb-6 space-y-2">
          <h2 className="font-serif text-xl">1. Hard Constraints Come First</h2>
          <p className="text-muted">
            Before calculating a score, VibeLease checks accommodation feasibility (for example,
            someone offering a room vs. someone looking for a room), overlapping budget ranges, and
            any lifestyle preference marked as <strong className="text-charcoal">Non-negotiable</strong>{' '}
            in either direction. Candidates who violate a mutual non-negotiable constraint are
            excluded from discovery.
          </p>
        </section>

        <section className="py-6 space-y-2">
          <h2 className="font-serif text-xl">2. Bidirectional Weighted Scoring</h2>
          <p className="text-muted">
            Compatibility is evaluated in both directions: Person A may accept Person B&apos;s
            habits while Person B does not accept Person A&apos;s. Scores combine five transparent
            product heuristics:
          </p>
          <ul className="space-y-1 text-muted pt-1">
            <li>· Lifestyle habits &amp; boundaries: 35%</li>
            <li>· Household scenario alignment: 30%</li>
            <li>· Monthly budget overlap: 15%</li>
            <li>· Preferred Pune localities: 10%</li>
            <li>· Move-in date &amp; stay duration: 10%</li>
          </ul>
        </section>

        <section className="py-6 space-y-2">
          <h2 className="font-serif text-xl">3. Completeness Is Tracked Separately</h2>
          <p className="text-muted">
            Missing answers are never rewarded with default points. Each result displays{' '}
            <strong className="text-charcoal">profile completeness</strong> separately from
            compatibility so you know how much information backs the score.
          </p>
        </section>

        <section className="pt-6 text-xs text-muted">
          <strong className="text-charcoal">Scope Note:</strong> Compatibility scores summarize
          shared practical preferences and discussion topics. They do not predict whether someone is
          trustworthy, toxic, safe, or psychologically suitable. Always meet in person, verify
          landlord documentation, and agree on house rules before signing a lease.
        </section>
      </div>
    </div>
  );
}
