/* Pictures of the scene, taken by scripts/shot-conditionals-deduction.mjs: covers of the cases and, where there is
   no WebGL, the scene itself. `SPOTS`: where each marker goes on the general picture, in hundredths. Generated. */
export const SPOTS: Record<string, Record<string, readonly [number, number]>> = {
  crank: { 'full-hands': [19.6, 61.1], 'dusty-bridge': [62.7, 45.3], 'dark-gate': [33.5, 20.6], 'empty-raft': [62.2, 75.3] },
  lamp: { 'dry-glass': [37.4, 46.2], 'shut-door': [40.8, 50.4], 'level-raft': [67.1, 76] },
  raft: { 'no-wet-prints': [21.3, 50.7], 'lamp-on-raft': [61.9, 79.6], 'gate-book': [31.3, 25.3], 'knot-in-rope': [75.8, 89.3], 'mended-plank': [29.6, 32.5] },
  rope: { 'frayed-end': [38.5, 64.4], 'knot-in-ring': [35.1, 41.2], 'lamp-burnt-all-night': [30.1, 60.8], 'clean-ceiling': [25.9, 16.5], 'no-ring-at-gate': [26, 33.4] },
  can: { 'wet-bench': [34.2, 67.3], 'wrapped-bell': [38.9, 61], 'folded-blanket': [6.7, 63], 'muddy-boots': [15.6, 74.1], 'cobwebs': [23.6, 47.1] },
  oar: { 'still-net': [90.6, 88.1], 'hidden-hook': [6.5, 40.5], 'lamp-ring-on-bridge': [21.9, 36.8], 'dry-ring-of-can': [19.7, 62.9], 'dusty-planks': [39.6, 38.7] },
};
