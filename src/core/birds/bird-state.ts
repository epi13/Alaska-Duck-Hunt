import { advance, flushable } from '../hunt';

export const BIRD_STATES = [
  'concealed',
  'resting',
  'foraging',
  'walking',
  'swimming',
  'diving',
  'perched',
  'alert',
  'revealing',
  'standingBonus',
  'preTakeoff',
  'takeoff',
  'flying',
  'distant',
  'banking',
  'climbing',
  'descending',
  'landing',
  'settled',
  'returning',
  'hit',
  'falling',
  'escaped',
] as const;

export type BirdState = (typeof BIRD_STATES)[number];

export const BIRD_EVENTS = [
  'idle-shift',
  'disturbed',
  'reveal-complete',
  'alert-complete',
  'anticipation-complete',
  'takeoff-complete',
  'bank',
  'climb',
  'descend',
  'land',
  'settle',
  'return',
  'hit',
  'fall-complete',
  'escape',
] as const;
export type BirdEvent = (typeof BIRD_EVENTS)[number];

export interface BirdTransitionRules {
  revealBeforeFlush: boolean;
}

export function canFlush(state: BirdState) {
  return Boolean(flushable(BIRD_STATES.indexOf(state)));
}

export function transitionBirdState(
  state: BirdState,
  event: BirdEvent,
  rules: BirdTransitionRules,
): BirdState {
  const tag = advance(BIRD_STATES.indexOf(state), BIRD_EVENTS.indexOf(event), Number(rules.revealBeforeFlush));
  return BIRD_STATES[tag]!;
}

export const AIRBORNE_STATES = new Set<BirdState>([
  'takeoff',
  'flying',
  'distant',
  'banking',
  'climbing',
  'descending',
  'landing',
  'returning',
  'hit',
  'falling',
]);
