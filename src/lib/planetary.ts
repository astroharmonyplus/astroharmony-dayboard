export type Planet = 'Sun' | 'Moon' | 'Mars' | 'Mercury' | 'Jupiter' | 'Venus' | 'Saturn';

const WEEKDAY_TO_PLANET: Record<number, Planet> = {
  0: 'Sun',     // Sunday
  1: 'Moon',    // Monday
  2: 'Mars',    // Tuesday
  3: 'Mercury', // Wednesday
  4: 'Jupiter', // Thursday
  5: 'Venus',   // Friday
  6: 'Saturn'   // Saturday
};

export const PLANET_ENERGY: Record<Planet, string> = {
  Sun: 'Visibility / Essence — share a small win or rehearse a reveal.',
  Moon: 'Care / Integration — archive, label, reset your nervous system.',
  Mars: 'Action / Momentum — 25-min friction sprint on the avoided task.',
  Mercury: 'Comms / Ops — inbox to zero; update one doc; ship one message.',
  Jupiter: 'Growth / Opportunity — map one opportunity; send one ask.',
  Venus: 'Aesthetics / Relationships — polish copy/design; nurture a bond.',
  Saturn: 'Structure / Systems — standardize one repeatable step.'
};

export function getPlanetForDate(d: Date): Planet {
  return WEEKDAY_TO_PLANET[d.getDay()];
}