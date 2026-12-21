import { lazy, Suspense } from 'react';
import type { NeighbourhoodMapProps } from './LeafletMap';

export type { MapMarkerItem } from './LeafletMap';

const LeafletMap = lazy(() => import('./LeafletMap'));

export function NeighbourhoodMap({
  heightClass = 'h-[360px] lg:h-[520px]',
  ...props
}: NeighbourhoodMapProps) {
  const fallback = (
    <div role="status" className={`grid place-items-center text-sm text-muted ${heightClass}`}>
      Loading map...
    </div>
  );

  return (
    <Suspense fallback={fallback}>
      <LeafletMap {...props} heightClass={heightClass} />
    </Suspense>
  );
}
