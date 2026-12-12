export interface WheelPrize {
  id: string;
  label: string;
  points: number;
  color: string;
}

export const WHEEL_PRIZES: WheelPrize[] = [
  { id: 'p15', label: '15', points: 15, color: '#208AEF' },
  { id: 'p30', label: '30', points: 30, color: '#16A34A' },
  { id: 'p50', label: '50', points: 50, color: '#B45309' },
  { id: 'p75', label: '75', points: 75, color: '#7C3AED' },
  { id: 'p100', label: '100', points: 100, color: '#DC2626' },
  { id: 'p150', label: '150', points: 150, color: '#0891B2' },
];

export function pickRandomPrize(): WheelPrize {
  const index = Math.floor(Math.random() * WHEEL_PRIZES.length);
  return WHEEL_PRIZES[index];
}

/** The prize the server picked, matched by its points. */
export function findWheelPrize(points: number): WheelPrize | null {
  return WHEEL_PRIZES.find((prize) => prize.points === points) ?? null;
}
