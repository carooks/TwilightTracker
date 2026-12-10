import { ComponentProps, Suspense } from 'react';
import { lazyNamed } from '../lib/lazyNamed';
import type { BattleCanvas as PixiBattleCanvas } from './BattleCanvasPixi';

// Pixi.js is large; load the canvas only when a battle is actually shown.
const LazyBattleCanvas = lazyNamed(() => import('./BattleCanvasPixi'), 'BattleCanvas');

export function BattleCanvas(props: ComponentProps<typeof PixiBattleCanvas>) {
  return (
    <Suspense fallback={<div style={{ minHeight: 200 }} aria-busy="true" />}>
      <LazyBattleCanvas {...props} />
    </Suspense>
  );
}
