import { heading, pitchAngle } from '../hunt';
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
  const direction = heading(previous, vx) as FacingDirection;
  const slope = Math.atan2(vy, Math.abs(vx));
  return { direction, pitch: pitchAngle(previous, direction, pitch, slope, turnRate, dt) };
}
