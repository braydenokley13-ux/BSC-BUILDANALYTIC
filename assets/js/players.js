// ─── BSC-BUILDANALYTIC: Player Data + Formula Engine ────────────────────────
// All stats are 2024-25 (NBA) / 2024 season (NFL, MLB)
// direction: +1 = higher is better, -1 = lower is better

const SPORTS = {
  nba: {
    id: 'nba',
    name: 'NBA',
    emoji: '🏀',
    label: 'Basketball',
    season: '2024–25 Season',
    stats101: ['ppg', 'reb', 'ast'],
    stats201: ['ppg', 'reb', 'ast', 'fgp', 'tpp'],
    statMeta: {
      ppg:  { label: 'Points Per Game',    short: 'PPG',  direction: +1, decimals: 1, fun: 'scoring' },
      reb:  { label: 'Rebounds Per Game',  short: 'REB',  direction: +1, decimals: 1, fun: 'rebounding' },
      ast:  { label: 'Assists Per Game',   short: 'AST',  direction: +1, decimals: 1, fun: 'playmaking' },
      fgp:  { label: 'Field Goal %',       short: 'FG%',  direction: +1, decimals: 1, fun: 'efficiency' },
      tpp:  { label: '3-Point %',          short: '3P%',  direction: +1, decimals: 1, fun: 'shooting' },
    },
    players: [
      { id: 'sga',     name: 'Shai Gilgeous-Alexander', team: 'OKC Thunder',      ppg: 30.1, reb: 5.5,  ast: 6.4,  fgp: 53.5, tpp: 35.1, fact: 'He led the Thunder to the best record in the West.' },
      { id: 'giannis', name: 'Giannis Antetokounmpo',   team: 'Milwaukee Bucks',   ppg: 30.4, reb: 11.8, ast: 6.4,  fgp: 61.1, tpp: 15.4, fact: 'He was named the NBA MVP twice before age 28.' },
      { id: 'jokic',   name: 'Nikola Jokic',            team: 'Denver Nuggets',    ppg: 29.7, reb: 12.7, ast: 10.4, fgp: 57.3, tpp: 36.0, fact: 'He is the only center in NBA history to average a triple-double.' },
      { id: 'embiid',  name: 'Joel Embiid',             team: 'Philadelphia 76ers',ppg: 34.7, reb: 11.0, ast: 5.6,  fgp: 52.9, tpp: 38.8, fact: 'He grew up in Cameroon and only started playing basketball at age 16.' },
      { id: 'luka',    name: 'Luka Doncic',             team: 'Dallas Mavericks',  ppg: 28.1, reb: 8.4,  ast: 7.9,  fgp: 48.2, tpp: 37.1, fact: 'He won three EuroLeague championships before coming to the NBA.' },
      { id: 'lebron',  name: 'LeBron James',            team: 'LA Lakers',         ppg: 24.0, reb: 8.3,  ast: 8.1,  fgp: 50.1, tpp: 40.5, fact: 'He is the all-time leading scorer in NBA history.' },
      { id: 'curry',   name: 'Stephen Curry',           team: 'Golden State Warriors', ppg: 26.4, reb: 4.4, ast: 5.2, fgp: 45.3, tpp: 41.5, fact: 'He holds the all-time record for three-pointers made.' },
      { id: 'durant',  name: 'Kevin Durant',            team: 'Phoenix Suns',      ppg: 27.3, reb: 6.8,  ast: 4.5,  fgp: 52.8, tpp: 41.5, fact: 'His wingspan is 7 feet 5 inches — taller than most centers.' },
      { id: 'tatum',   name: 'Jayson Tatum',            team: 'Boston Celtics',    ppg: 26.9, reb: 8.1,  ast: 4.9,  fgp: 46.5, tpp: 37.1, fact: 'He led the Celtics to the 2024 NBA championship.' },
      { id: 'ant',     name: 'Anthony Edwards',         team: 'Minnesota Timberwolves', ppg: 25.9, reb: 5.4, ast: 5.1, fgp: 46.5, tpp: 36.0, fact: 'He was the #1 overall pick in the 2020 NBA Draft.' },
      { id: 'booker',  name: 'Devin Booker',            team: 'Phoenix Suns',      ppg: 25.1, reb: 4.5,  ast: 6.6,  fgp: 47.9, tpp: 37.6, fact: 'He scored 70 points in a single game in 2017.' },
      { id: 'hali',    name: 'Tyrese Haliburton',       team: 'Indiana Pacers',    ppg: 20.1, reb: 3.9,  ast: 10.9, fgp: 46.7, tpp: 38.0, fact: 'He led the entire NBA in assists during the 2023-24 season.' },
    ],
  },

  nfl: {
    id: 'nfl',
    name: 'NFL',
    emoji: '🏈',
    label: 'Football',
    season: '2024 Season',
    stats101: ['td', 'int', 'rating'],
    stats201: ['td', 'int', 'yardspg', 'compp', 'rating'],
    statMeta: {
      td:     { label: 'Touchdowns',         short: 'TD',    direction: +1, decimals: 0, fun: 'scoring' },
      int:    { label: 'Interceptions',      short: 'INT',   direction: -1, decimals: 0, fun: 'ball security', note: 'Lower is better' },
      yardspg:{ label: 'Yards Per Game',     short: 'YDS/G', direction: +1, decimals: 0, fun: 'yardage' },
      compp:  { label: 'Completion %',       short: 'COMP%', direction: +1, decimals: 1, fun: 'accuracy' },
      rating: { label: 'Passer Rating',      short: 'RTG',   direction: +1, decimals: 1, fun: 'overall rating' },
    },
    players: [
      { id: 'lamar',    name: 'Lamar Jackson',    team: 'Baltimore Ravens',    td: 41, int: 4,  yardspg: 237, compp: 67.9, rating: 119.6, fact: 'He won the NFL MVP award twice and also rushes more than most running backs.' },
      { id: 'burrow',   name: 'Joe Burrow',       team: 'Cincinnati Bengals', td: 43, int: 12, yardspg: 293, compp: 69.3, rating: 107.2, fact: 'He wore No. 9 in college and the NFL — his favorite number.' },
      { id: 'mahomes',  name: 'Patrick Mahomes',  team: 'Kansas City Chiefs', td: 26, int: 11, yardspg: 250, compp: 67.2, rating: 101.5, fact: 'He threw 50 touchdown passes in his first full season as a starter.' },
      { id: 'allen',    name: 'Josh Allen',       team: 'Buffalo Bills',      td: 33, int: 10, yardspg: 233, compp: 63.6, rating: 103.2, fact: 'He was once seen as too inaccurate to be an NFL starter — he proved everyone wrong.' },
      { id: 'darnold',  name: 'Sam Darnold',      team: 'Minnesota Vikings',  td: 35, int: 12, yardspg: 234, compp: 67.4, rating: 98.0,  fact: 'He had the biggest bounce-back season in 2024 after struggling for years.' },
      { id: 'stroud',   name: 'C.J. Stroud',      team: 'Houston Texans',     td: 18, int: 3,  yardspg: 191, compp: 64.2, rating: 97.3,  fact: 'He went to the NFL Playoffs in his rookie season.' },
      { id: 'tua',      name: 'Tua Tagovailoa',   team: 'Miami Dolphins',     td: 19, int: 7,  yardspg: 181, compp: 67.5, rating: 96.7,  fact: 'He is ambidextrous but throws exclusively with his left hand.' },
      { id: 'hurts',    name: 'Jalen Hurts',      team: 'Philadelphia Eagles',td: 22, int: 6,  yardspg: 175, compp: 68.5, rating: 96.3,  fact: 'He was the first player to win a Super Bowl ring after losing one the year before as a backup.' },
      { id: 'love',     name: 'Jordan Love',      team: 'Green Bay Packers',  td: 25, int: 11, yardspg: 218, compp: 64.8, rating: 97.0,  fact: 'He sat on the bench for 3 years learning behind Aaron Rodgers before getting his shot.' },
      { id: 'dak',      name: 'Dak Prescott',     team: 'Dallas Cowboys',     td: 20, int: 8,  yardspg: 226, compp: 66.4, rating: 90.5,  fact: 'He went undrafted in the first three rounds — teams doubted him at the combine.' },
    ],
  },

  mlb: {
    id: 'mlb',
    name: 'MLB',
    emoji: '⚾',
    label: 'Baseball',
    season: '2024 Season',
    stats101: ['hr', 'rbi', 'avg'],
    stats201: ['hr', 'rbi', 'avg', 'obp', 'so'],
    statMeta: {
      hr:  { label: 'Home Runs',       short: 'HR',  direction: +1, decimals: 0, fun: 'power' },
      rbi: { label: 'Runs Batted In',  short: 'RBI', direction: +1, decimals: 0, fun: 'run production' },
      avg: { label: 'Batting Average', short: 'AVG', direction: +1, decimals: 3, fun: 'contact hitting' },
      obp: { label: 'On-Base %',       short: 'OBP', direction: +1, decimals: 3, fun: 'getting on base' },
      so:  { label: 'Strikeouts',      short: 'SO',  direction: -1, decimals: 0, fun: 'contact',  note: 'Lower is better' },
    },
    players: [
      { id: 'ohtani',  name: 'Shohei Ohtani',          team: 'LA Dodgers',        hr: 54, rbi: 130, avg: 0.310, obp: 0.390, so: 98,  fact: 'He is the only player in baseball history to be an elite starter AND a top home run hitter.' },
      { id: 'judge',   name: 'Aaron Judge',             team: 'New York Yankees',  hr: 58, rbi: 144, avg: 0.322, obp: 0.458, so: 170, fact: 'He broke Roger Maris\'s American League home run record in 2022.' },
      { id: 'witt',    name: 'Bobby Witt Jr.',          team: 'Kansas City Royals',hr: 32, rbi: 97,  avg: 0.332, obp: 0.385, so: 111, fact: 'He was a star shortstop, third baseman, and pitcher in high school.' },
      { id: 'soto',    name: 'Juan Soto',               team: 'New York Mets',     hr: 41, rbi: 109, avg: 0.288, obp: 0.419, so: 117, fact: 'He made his MLB debut at age 19 and hit .292 as a teenager.' },
      { id: 'alvarez', name: 'Yordan Alvarez',          team: 'Houston Astros',    hr: 35, rbi: 104, avg: 0.308, obp: 0.393, so: 113, fact: 'He was born in Cuba and moved to the U.S. to play professional baseball at age 16.' },
      { id: 'ramirez', name: 'Jose Ramirez',            team: 'Cleveland Guardians',hr: 39, rbi: 118, avg: 0.281, obp: 0.347, so: 79,  fact: 'He strikes out less than almost any other power hitter in baseball.' },
      { id: 'freeman', name: 'Freddie Freeman',         team: 'LA Dodgers',        hr: 22, rbi: 89,  avg: 0.282, obp: 0.378, so: 75,  fact: 'He was the 2020 NL MVP and hit a walk-off grand slam in the 2024 World Series.' },
      { id: 'tatis',   name: 'Fernando Tatis Jr.',      team: 'San Diego Padres',  hr: 31, rbi: 105, avg: 0.279, obp: 0.354, so: 159, fact: 'He signed a 14-year, $340 million contract — the longest deal in baseball history.' },
      { id: 'henderson',name:'Gunnar Henderson',        team: 'Baltimore Orioles', hr: 37, rbi: 99,  avg: 0.281, obp: 0.357, so: 135, fact: 'He finished second in the 2024 AL MVP voting in just his second full season.' },
      { id: 'vlad',    name: 'Vladimir Guerrero Jr.',   team: 'Toronto Blue Jays', hr: 30, rbi: 103, avg: 0.273, obp: 0.340, so: 88,  fact: 'His father, Vladimir Guerrero Sr., is a Hall of Famer.' },
    ],
  },
};

// ─── Formula Engine ────────────────────────────────────────────────────────────
/**
 * Compute a custom composite stat for all players in a sport.
 *
 * @param {string} sportId - 'nba' | 'nfl' | 'mlb'
 * @param {Object} weights - e.g. { ppg: 40, reb: 35, ast: 25 }
 *   Values are relative importance (stars for 101, percentages for 201).
 *   Will be auto-normalized to sum to 100 internally.
 * @returns {Array} players sorted descending by customScore (0–100)
 */
function computeCustomStat(sportId, weights) {
  const sport = SPORTS[sportId];
  const players = sport.players;
  const meta = sport.statMeta;

  // Filter to stats that have a non-zero weight
  const activeStats = Object.keys(weights).filter(k => weights[k] > 0 && meta[k]);
  if (activeStats.length === 0) {
    return players.map(p => ({ ...p, customScore: 0 }));
  }

  // Normalize weights to sum to 100
  const totalWeight = activeStats.reduce((s, k) => s + weights[k], 0);
  const normWeights = {};
  activeStats.forEach(k => { normWeights[k] = weights[k] / totalWeight; });

  // For each active stat, find min and max across all players
  const statRanges = {};
  activeStats.forEach(stat => {
    const vals = players.map(p => p[stat]);
    statRanges[stat] = { min: Math.min(...vals), max: Math.max(...vals) };
  });

  // Compute composite score per player
  const scored = players.map(player => {
    let rawScore = 0;
    activeStats.forEach(stat => {
      const { min, max } = statRanges[stat];
      const range = max - min;
      if (range === 0) return; // all equal, contributes nothing
      const direction = meta[stat].direction;
      let norm;
      if (direction === +1) {
        norm = (player[stat] - min) / range; // 0 = worst, 1 = best
      } else {
        norm = (max - player[stat]) / range; // lower value = higher norm
      }
      rawScore += norm * normWeights[stat];
    });
    return { ...player, customScore: Math.round(rawScore * 100) };
  });

  // Sort descending
  scored.sort((a, b) => b.customScore - a.customScore);

  return scored;
}

/**
 * Generate a human-readable formula description.
 * @param {string} sportId
 * @param {Object} weights  e.g. { ppg: 3, reb: 2, ast: 1 } (star values)
 * @param {'stars'|'percent'} mode
 */
function describeFormula(sportId, weights, mode = 'stars') {
  const meta = SPORTS[sportId].statMeta;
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

// Export for both tracks
if (typeof module !== 'undefined') {
  module.exports = { SPORTS, computeCustomStat, describeFormula };
}
