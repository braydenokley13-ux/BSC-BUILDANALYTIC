// ─── BSC-BUILDANALYTIC v2: Formula Engine ─────────────────────────────────────
// Pure functions — all data lives in players.js (must be loaded first)

/**
 * Resolve a sport-like data object from either a string ID or an object.
 * Supports optional position group resolution.
 */
function resolveSport(sportOrId, positionGroupId) {
  let base;
  if (typeof sportOrId === 'string') {
    base = SPORTS[sportOrId];
  } else {
    base = sportOrId;
  }
  if (!base) return null;

  if (positionGroupId && base.positionGroups) {
    const pg = base.positionGroups[positionGroupId];
    if (!pg) return base;
    if (pg.statMeta) {
      // Full sub-schema (NFL WR, MLB pitcher) — merge with parent for meta fields
      return { ...base, ...pg, id: base.id, name: base.name, emoji: base.emoji, season: base.season };
    }
    // Filter-only group (NBA guards/wings/bigs)
    const filteredPlayers = positionGroupId === 'all'
      ? base.players
      : base.players.filter(p => p.positionGroup === positionGroupId);
    return { ...base, players: filteredPlayers };
  }
  return base;
}

/**
 * Compute percentile rank of a single value within an array.
 * Returns 0–100 where 100 = best in group.
 * @param {number[]} vals - all values in the stat across players
 * @param {number} val - the specific value to rank
 * @param {number} direction - +1 (higher=better) or -1 (lower=better)
 */
function computePercentileRank(vals, val, direction) {
  if (vals.length <= 1) return 100;
  const n = vals.length - 1; // number of "other" players
  if (direction === +1) {
    const below = vals.filter(v => v < val).length;
    return Math.round((below / n) * 100);
  } else {
    const above = vals.filter(v => v > val).length;
    return Math.round((above / n) * 100);
  }
}

/**
 * Compute a custom composite stat for all players.
 *
 * @param {string|Object} sportOrId - sport ID string or sport-like object
 * @param {Object} weights - e.g. { ppg: 40, reb: 35, ast: 25 }
 * @param {Object} [options]
 *   @param {string}  options.normMethod     - 'minmax' (default) | 'percentile'
 *   @param {string}  options.positionGroupId - optional group filter
 *   @param {Object}  options.minThresholds   - e.g. { ppg: 20 } — players below threshold get 0 for that stat
 * @returns {Array} players sorted descending by customScore (0–100), each with statContributions map
 */
function computeCustomStat(sportOrId, weights, options = {}) {
  const { normMethod = 'minmax', positionGroupId, minThresholds = {} } = options;
  const sport = resolveSport(sportOrId, positionGroupId);
  if (!sport) return [];

  const players = sport.players;
  const meta = sport.statMeta;

  const activeStats = Object.keys(weights).filter(k => weights[k] > 0 && meta[k]);
  if (activeStats.length === 0) {
    return players.map(p => ({ ...p, customScore: 0, statContributions: {} }));
  }

  // Normalize weights to sum to 1
  const totalWeight = activeStats.reduce((s, k) => s + weights[k], 0);
  const normWeights = {};
  activeStats.forEach(k => { normWeights[k] = weights[k] / totalWeight; });

  // Pre-compute stat ranges and value arrays for all active stats
  const statData = {};
  activeStats.forEach(stat => {
    const vals = players.map(p => p[stat]);
    statData[stat] = {
      vals,
      min: Math.min(...vals),
      max: Math.max(...vals),
    };
  });

  // Compute composite score per player
  const scored = players.map(player => {
    let rawScore = 0;
    const contributions = {};

    activeStats.forEach(stat => {
      const { vals, min, max } = statData[stat];
      const direction = meta[stat].direction;
      const range = max - min;
      const threshold = minThresholds[stat];

      // Check minimum threshold (qualification gate)
      let disqualified = false;
      if (threshold !== undefined && threshold !== '' && threshold !== null) {
        const t = parseFloat(threshold);
        if (!isNaN(t)) {
          disqualified = direction === +1 ? player[stat] < t : player[stat] > t;
        }
      }

      let norm = 0;
      if (!disqualified) {
        if (normMethod === 'percentile') {
          norm = computePercentileRank(vals, player[stat], direction) / 100;
        } else {
          // min-max
          if (range === 0) {
            norm = 0;
          } else if (direction === +1) {
            norm = (player[stat] - min) / range;
          } else {
            norm = (max - player[stat]) / range;
          }
        }
      }

      const contribution = norm * normWeights[stat] * 100;
      contributions[stat] = Math.round(contribution);
      rawScore += norm * normWeights[stat];
    });

    return {
      ...player,
      customScore: Math.round(rawScore * 100),
      statContributions: contributions,
      _disqualifiedStats: activeStats.filter(stat => {
        const t = minThresholds[stat];
        if (t === undefined || t === '' || t === null) return false;
        const tNum = parseFloat(t);
        if (isNaN(tNum)) return false;
        return meta[stat].direction === +1 ? player[stat] < tNum : player[stat] > tNum;
      }),
    };
  });

  scored.sort((a, b) => b.customScore - a.customScore);
  return scored;
}

/**
 * Generate a human-readable formula description.
 * @param {string|Object} sportOrId
 * @param {Object} weights
 * @param {'stars'|'percent'} mode
 * @param {string} [positionGroupId]
 */
function describeFormula(sportOrId, weights, mode = 'stars', positionGroupId) {
  const sport = resolveSport(sportOrId, positionGroupId);
  if (!sport) return '';
  const meta = sport.statMeta;
  const active = Object.entries(weights)
    .filter(([k, v]) => v > 0 && meta[k])
    .sort(([, a], [, b]) => b - a);

  if (active.length === 0) return 'No stats selected yet.';

  if (mode === 'stars') {
    const parts = active.map(([k, v]) => {
      const stars = v === 3 ? 'very important' : v === 2 ? 'important' : 'a little important';
      return `${meta[k].label} is ${stars}`;
    });
    return parts.join(', ') + '.';
  } else {
    const total = active.reduce((s, [, v]) => s + v, 0);
    if (total === 0) return 'No stats selected yet.';
    const parts = active.map(([k, v]) => {
      const pct = Math.round((v / total) * 100);
      return `${meta[k].short} (${pct}%)`;
    });
    return 'Score = ' + parts.join(' + ');
  }
}

/**
 * Compute Formula Diversity Score (0.0–1.0).
 * 0 = perfectly equal weights across all active stats
 * 1 = all weight on a single stat
 * @param {Object} weights - e.g. { ppg: 40, reb: 30, ast: 30 }
 * @param {string[]} activeStats - stats with weight > 0
 */
function computeDiversityScore(weights, activeStats) {
  if (activeStats.length <= 1) return activeStats.length === 1 ? 1.0 : 0.0;

  const n = activeStats.length;
  const equalWeight = 100 / n;
  const studentWeights = activeStats.map(s => weights[s] || 0);
  const totalW = studentWeights.reduce((a, b) => a + b, 0);

  // Normalize to sum to 100
  const normalized = totalW > 0 ? studentWeights.map(w => (w / totalW) * 100) : studentWeights;

  // Euclidean distance from equal weight vector
  const actualDist = Math.sqrt(normalized.reduce((s, w) => s + Math.pow(w - equalWeight, 2), 0));

  // Max possible distance: one stat gets 100, all others get 0
  const maxDist = Math.sqrt(Math.pow(100 - equalWeight, 2) + (n - 1) * Math.pow(equalWeight, 2));

  if (maxDist === 0) return 0;
  return Math.min(1, actualDist / maxDist);
}

/**
 * Compute Pearson correlation coefficient between two stat arrays.
 * @returns {number} r value between -1 and +1
 */
function pearsonR(xVals, yVals) {
  const n = xVals.length;
  if (n < 2) return 0;
  const meanX = xVals.reduce((a, b) => a + b, 0) / n;
  const meanY = yVals.reduce((a, b) => a + b, 0) / n;
  const num = xVals.reduce((s, x, i) => s + (x - meanX) * (yVals[i] - meanY), 0);
  const denX = Math.sqrt(xVals.reduce((s, x) => s + Math.pow(x - meanX, 2), 0));
  const denY = Math.sqrt(yVals.reduce((s, y) => s + Math.pow(y - meanY, 2), 0));
  const den = denX * denY;
  return den === 0 ? 0 : Math.round((num / den) * 100) / 100;
}

/**
 * Generate random weights for a Surprise Me formula.
 * Selects 3–5 random stats, assigns random weights that sum to 100.
 * @param {string[]} allStats - all available stats for the sport
 * @param {number} minActive - minimum number of active stats (default 3)
 * @param {number} maxActive - maximum number of active stats (default 5)
 * @returns {Object} weights object
 */
function generateRandomWeights(allStats, minActive = 3, maxActive = 5) {
  const n = Math.min(allStats.length, minActive + Math.floor(Math.random() * (maxActive - minActive + 1)));
  // Shuffle and take n stats
  const shuffled = [...allStats].sort(() => Math.random() - 0.5);
  const chosen = shuffled.slice(0, n);

  // Generate random raw weights
  const raw = chosen.map(() => Math.floor(Math.random() * 40) + 10); // 10–50
  const total = raw.reduce((a, b) => a + b, 0);

  // Normalize to sum to 100
  const weights = {};
  allStats.forEach(s => { weights[s] = 0; });
  let remaining = 100;
  chosen.forEach((s, i) => {
    if (i === chosen.length - 1) {
      weights[s] = remaining;
    } else {
      const w = Math.round((raw[i] / total) * 100);
      weights[s] = w;
      remaining -= w;
    }
  });

  return weights;
}

/**
 * Generate a fun random stat name.
 * @param {string} sportId - 'nba' | 'nfl' | 'mlb'
 */
function generateRandomStatName(sportId) {
  const ADJ = ['Dynamic', 'Explosive', 'Balanced', 'Clutch', 'Elite', 'Scrappy', 'Complete', 'Total', 'Ultimate'];
  const NOUN = {
    nba: ['Scorer', 'Playmaker', 'Defender', 'Warrior', 'Big Man', 'Hooper'],
    nfl: { qb: ['Gunslinger', 'Dual-Threat', 'Pocket Passer', 'Field General'], wr: ['Receiver', 'Playmaker', 'Target', 'Pass-Catcher'] },
    mlb: { hitter: ['Slugger', 'Contact Hitter', 'Run Producer', 'Bat'], pitcher: ['Ace', 'Hurler', 'Strike-Thrower', 'Workhorse'] },
  };
  const SUFFIX = ['Score', 'Index', 'Rating', 'Metric', 'Grade'];

  const adj = ADJ[Math.floor(Math.random() * ADJ.length)];
  const suffix = SUFFIX[Math.floor(Math.random() * SUFFIX.length)];

  let nouns = Array.isArray(NOUN[sportId]) ? NOUN[sportId] : null;
  if (!nouns) {
    // For nfl/mlb with sub-groups, just flatten
    const groups = Object.values(NOUN[sportId] || {});
    nouns = groups.length ? groups[Math.floor(Math.random() * groups.length)] : ['Player'];
  }
  const noun = nouns[Math.floor(Math.random() * nouns.length)];
  return `${adj} ${noun} ${suffix}`;
}

// Export for Node/testing environments
if (typeof module !== 'undefined') {
  module.exports = {
    resolveSport, computePercentileRank, computeCustomStat,
    describeFormula, computeDiversityScore, pearsonR,
    generateRandomWeights, generateRandomStatName,
  };
}
