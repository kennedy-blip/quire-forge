// Single source of truth for the quire-forge database schema and limits.
export const STORES = ['projects', 'papers', 'signatures', 'revisions', 'vaultState'];
export const STORE_COUNT = STORES.length;
export const DB_NAME = 'quire-forge';
export const DB_VERSION = 2;

export const LIMITS = {
  projects: 1000,
  papers: 1000,
  signatures: 20000,
  revisions: 5000,
  revisionsPerResource: 60,
  allowedSizes: 12,
  signaturesPerProject: 64,
  vaultKeys: 5000,
  ticksMin: 1,
  ticksMax: 100000000000,
  pagesMin: 1,
  pagesMax: 4000,
  caliperMin: 40,
  caliperMax: 400,
  gsmMin: 40,
  gsmMax: 400,
  foreEdgeTrimMin: 500,
  foreEdgeTrimMax: 10000
};

export const DEFAULTS = {
  allowedSizes: [4, 8, 16, 32],
  hingeTicks: 365760,
  squareTicks: 137160,
  turnInTicks: 685800,
  foreEdgeTrimUm: 3000,
  grainAxis: 'height'
};
