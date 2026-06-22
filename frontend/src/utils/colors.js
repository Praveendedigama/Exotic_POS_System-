/**
 * Central colour mapping for products.
 * In this POS, a product *is* a colour, so the swatch is the primary
 * visual identity across every screen — keep it consistent here.
 */
const COLOR_MAP = [
  { match: ['white'], hex: '#e5e7eb' },
  { match: ['blue'], hex: '#3b82f6' },
  { match: ['red'], hex: '#ef4444' },
  { match: ['yellow', 'gold'], hex: '#eab308' },
  { match: ['green'], hex: '#22c55e' },
  { match: ['black'], hex: '#1f2937' },
  { match: ['purple', 'violet'], hex: '#9333ea' },
  { match: ['pink', 'rose'], hex: '#ec4899' },
  { match: ['orange'], hex: '#f97316' },
  { match: ['brown'], hex: '#92400e' },
  { match: ['grey', 'gray', 'silver'], hex: '#94a3b8' },
  { match: ['teal', 'cyan'], hex: '#14b8a6' },
];

export const getColor = (name) => {
  const n = (name || '').toLowerCase();
  const found = COLOR_MAP.find((c) => c.match.some((m) => n.includes(m)));
  return found ? found.hex : '#94a3b8';
};
