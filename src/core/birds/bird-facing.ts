export type AuthoredFacing = 'left' | 'right';
export type FacingDirection = -1 | 1;

/** True when an authored sprite needs horizontal mirroring to face a direction. */
export function shouldFlipSprite(authoredFacing: AuthoredFacing, direction: FacingDirection): boolean {
  return (authoredFacing === 'right' && direction === -1) ||
    (authoredFacing === 'left' && direction === 1);
}

/** Mirror the bill, never rotate the whole body through a left-facing half-turn.
 * Keep the last readable heading through a vertical climb or near-zero crossing. */
export function motionPose(
  previous: FacingDirection,
  pitch: number,
  vx: number,
  vy: number,
  turnRate: number,
  dt: number,
) {
  const direction: FacingDirection = Math.abs(vx) < 4 ? previous : vx < 0 ? -1 : 1;
  const slope = Math.atan2(vy, Math.abs(vx));
  const desired = direction * Math.max(-0.27, Math.min(0.27, slope * 0.44));
  const step = turnRate * Math.max(0, dt);
  const start = direction === previous ? pitch : -pitch;
  return { direction, pitch: start + Math.max(-step, Math.min(step, desired - start)) };
}

/** Preserve the original sprite-space anchor when the packer moves a whole silhouette within its cell. */
export function compensatedBirdOrigin(
  origin: readonly [number, number],
  offset: Readonly<{ x: number; y: number }>,
  frameSize: number,
  mirrored: boolean,
): readonly [number, number] {
  return [
    origin[0] + (mirrored ? -offset.x : offset.x) / frameSize,
    origin[1] + offset.y / frameSize,
  ];
}
