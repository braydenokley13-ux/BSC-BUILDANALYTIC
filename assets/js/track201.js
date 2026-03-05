// ─── Track 201: Analytics Lab ─────────────────────────────────────────────────
// Alpine.js data component for the 4-panel single-page lab.

function analyticsLab() {
  return {
    // ── State ──────────────────────────────────────────────────────────────
    panel: 1,
    unlockedPanel: 1,
    sportId: null,
    positionGroupId: null,
    showPosGroupPicker: false,
    sortStat: null,
    sortDir: -1,
    searchQuery: '',
    spotlight: null,
    chartInstance: null,
    chartType: 'bar',   // 'bar' | 'radar' | 'scatter' | 'stacked'

    // Explore panel toggles
    showPercentiles: false,
    showYoY: false,
    exploreSubTab: 'table',   // 'table' | 'correlate'
    correlateHoverCell: null,
    correlateClickCell: null, // { statA, statB } for mini scatter

    // Build panel
    statName: '',
    weights: {},
    normMethod: 'percentile',  // 'minmax' | 'percentile'
    minThresholds: {},
    showAdvancedOptions: false,
    compareMode: false,
    weights2: {},
    statName2: '',
    chartInstance2: null,

    // Scatter settings
    scatterX: null,
    scatterY: null,
    scatterColorBy: 'position',  // 'position' | 'rank'

    // Radar settings
    radarSelectedIds: [],

    // What-If simulator
    buildSubTab: 'build',      // 'build' | 'whatif'
    whatIfPlayerId: null,
    whatIfStat: null,
    whatIfValue: null,
    whatIfResult: null,

    // Undo / Redo
    weightHistory: [],
    historyIndex: -1,

    // Formula save slots
    savedFormulas: { slot1: null, slot2: null, slot3: null },

    // Report / Step 4 — CER
    cerClaim: '',
    cerEvidence: '',
    cerReasoning: '',
    cerHints: { claim: false, evidence: false, reasoning: false },
    report1: '', report2: '', report3: '', report4: '',
    studentName: '',

    // QR modal
    showQRModal: false,
    qrGenerated: false,

    // Toast
    toastMsg: '',
    toastTimer: null,

    // ── Core sport resolution ──────────────────────────────────────────────
    get sport() {
      if (!this.sportId) return null;
      const base = SPORTS[this.sportId];
      if (!base) return null;

      const pgId = this.positionGroupId;
      if (!pgId) return base;

      const pg = base.positionGroups?.[pgId];
      if (!pg) return base;

      if (pg.statMeta) {
        return { ...base, ...pg, id: base.id, name: base.name, emoji: base.emoji, season: base.season };
      }
      const filteredPlayers = pgId === 'all'
        ? base.players
        : base.players.filter(p => p.positionGroup === pgId);
      return { ...base, players: filteredPlayers };
    },

    get stats201() {
      return this.sport ? this.sport.stats201 : [];
    },

    // ── Filtered / sorted player list ──────────────────────────────────────
    get filteredPlayers() {
      if (!this.sport) return [];
      const q = this.searchQuery.toLowerCase().trim();
      let list = [...this.sport.players];
      if (q) list = list.filter(p =>
        p.name.toLowerCase().includes(q) || p.team.toLowerCase().includes(q)
      );
      if (!this.sortStat) return list;
      return list.sort((a, b) => {
        if (this.sortStat === 'name') return a.name.localeCompare(b.name) * this.sortDir;
        return (a[this.sortStat] - b[this.sortStat]) * this.sortDir;
      });
    },

    // ── Weight totals ──────────────────────────────────────────────────────
    get totalWeight() {
      return this.stats201.reduce((s, k) => s + (this.weights[k] || 0), 0);
    },

    get totalWeight2() {
      return this.stats201.reduce((s, k) => s + (this.weights2[k] || 0), 0);
    },

    get weightValid()  { return this.totalWeight === 100; },
    get weightValid2() { return this.totalWeight2 === 100; },
    get hasWeights()   { return this.totalWeight > 0; },

    // ── Active stats / ranked players ─────────────────────────────────────
    get activeStats() {
      return this.stats201.filter(s => (this.weights[s] || 0) > 0);
    },

    get rankedPlayers() {
      if (!this.sportId || !this.weightValid) {
        return this.sport?.players.map(p => ({ ...p, customScore: 0, statContributions: {} })) || [];
      }
      return computeCustomStat(this.sport, this.weights, {
        normMethod: this.normMethod,
        minThresholds: this.minThresholds,
      });
    },

    get rankedPlayers2() {
      if (!this.sportId || !this.weightValid2) {
        return this.sport?.players.map(p => ({ ...p, customScore: 0, statContributions: {} })) || [];
      }
      return computeCustomStat(this.sport, this.weights2, { normMethod: this.normMethod });
    },

    // ── Formula description ────────────────────────────────────────────────
    get formulaText() {
      if (!this.sport) return '';
      return describeFormula(this.sport, this.weights, 'percent');
    },

    get formulaText2() {
      if (!this.sport) return '';
      return describeFormula(this.sport, this.weights2, 'percent');
    },

    get canRadar() {
      return this.activeStats.length >= 3;
    },

    // ── Diversity score ────────────────────────────────────────────────────
    get diversityScore() {
      if (this.activeStats.length === 0) return 0;
      return computeDiversityScore(this.weights, this.activeStats);
    },

    get diversityLabel() {
      const d = this.diversityScore;
      if (d < 0.2) return { text: 'Balanced Formula',    color: '#16a34a' };
      if (d < 0.5) return { text: 'Focused Formula',     color: '#ca8a04' };
      if (d < 0.8) return { text: 'Specialized Formula', color: '#ea580c' };
      return { text: 'Extreme Formula', color: '#dc2626' };
    },

    get diversityPct() { return Math.round(this.diversityScore * 100); },

    // ── Radar selected players ────────────────────────────────────────────
    get radarPlayers() {
      if (!this.weightValid) return [];
      if (this.radarSelectedIds.length === 0) return this.rankedPlayers.slice(0, 3);
      return this.rankedPlayers.filter(p => this.radarSelectedIds.includes(p.id));
    },

    isRadarSelected(id) { return this.radarSelectedIds.includes(id); },

    toggleRadarPlayer(id) {
      if (this.radarSelectedIds.includes(id)) {
        this.radarSelectedIds = this.radarSelectedIds.filter(x => x !== id);
      } else if (this.radarSelectedIds.length < 6) {
        this.radarSelectedIds = [...this.radarSelectedIds, id];
      }
      this.$nextTick(() => this.renderChart());
    },

    // ── Stat helpers ──────────────────────────────────────────────────────
    statMeta(stat)  { return this.sport?.statMeta[stat] || {}; },
    statLabel(stat) { return this.sport?.statMeta[stat]?.label || stat; },
    statShort(stat) { return this.sport?.statMeta[stat]?.short || stat; },

    isLeader(player, stat) {
      if (!this.sport) return false;
      const vals = this.sport.players.map(p => p[stat]);
      const dir = this.sport.statMeta[stat]?.direction || +1;
      const best = dir === +1 ? Math.max(...vals) : Math.min(...vals);
      return player[stat] === best;
    },

    leagueRank(player, stat) {
      if (!this.sport) return '-';
      const dir = this.sport.statMeta[stat]?.direction || +1;
      const sorted = [...this.sport.players].sort((a, b) =>
        dir === +1 ? b[stat] - a[stat] : a[stat] - b[stat]
      );
      return sorted.findIndex(p => p.id === player.id) + 1;
    },

    leagueAvg(stat) {
      if (!this.sport) return 0;
      const vals = this.sport.players.map(p => p[stat]);
      const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
      const dec = this.sport.statMeta[stat]?.decimals ?? 1;
      return avg.toFixed(dec);
    },

    statBarPct(player, stat) {
      if (!this.sport) return 0;
      const vals = this.sport.players.map(p => p[stat]);
      const min = Math.min(...vals), max = Math.max(...vals);
      if (max === min) return 50;
      const dir = this.sport.statMeta[stat]?.direction || +1;
      return dir === +1
        ? Math.round((player[stat] - min) / (max - min) * 100)
        : Math.round((max - player[stat]) / (max - min) * 100);
    },

    statPercentile(player, stat) {
      if (!this.sport) return 0;
      const vals = this.sport.players.map(p => p[stat]);
      const dir = this.sport.statMeta[stat]?.direction || +1;
      return computePercentileRank(vals, player[stat], dir);
    },

    yoyDelta(player, stat) {
      if (!player.prevSeason || player.prevSeason[stat] === undefined) return null;
      const delta = player[stat] - player.prevSeason[stat];
      const dir = this.sport?.statMeta[stat]?.direction || +1;
      const positive = (dir === +1 && delta > 0) || (dir === -1 && delta < 0);
      const dec = this.sport?.statMeta[stat]?.decimals ?? 1;
      return {
        value: delta > 0 ? '+' + delta.toFixed(dec) : delta.toFixed(dec),
        positive,
        arrow: positive ? '▲' : '▼',
      };
    },

    ordinal(n) {
      const s = ['th','st','nd','rd'];
      const v = n % 100;
      return n + (s[(v-20)%10] || s[v] || s[0]);
    },

    wordCount(text) {
      return text?.trim() === '' ? 0 : text?.trim().split(/\s+/).length || 0;
    },

    // ── Navigation ────────────────────────────────────────────────────────
    pickSport(id) {
      this.sportId = id;
      document.body.setAttribute('data-sport', id);
      this.statName = '';
      this.statName2 = '';
      this.weights = {};
      this.weights2 = {};
      this.searchQuery = '';
      this.compareMode = false;
      this.radarSelectedIds = [];
      this.weightHistory = [];
      this.historyIndex = -1;
      this.minThresholds = {};
      this.whatIfPlayerId = null;
      this.whatIfStat = null;
      this.whatIfResult = null;
      this.correlateClickCell = null;
      this.exploreSubTab = 'table';

      const sport = SPORTS[id];
      if (sport.requiresPositionGroup) {
        this.showPosGroupPicker = true;
      } else {
        this.positionGroupId = 'all';
        this._initWeights();
        this.goToPanel(2);
      }
    },

    pickPositionGroup(groupId) {
      this.positionGroupId = groupId;
      this.showPosGroupPicker = false;
      this._initWeights();
      this.goToPanel(2);
    },

    _initWeights() {
      this.weights = {};
      this.weights2 = {};
      this.minThresholds = {};
      this.stats201.forEach(s => {
        this.weights[s] = 0;
        this.weights2[s] = 0;
        this.minThresholds[s] = '';
      });
      if (this.stats201.length >= 2) {
        this.scatterX = this.stats201[0];
        this.scatterY = this.stats201[1];
      }
    },

    goToPanel(n) {
      if (n > this.unlockedPanel + 1) return;
      this.panel = n;
      if (n > this.unlockedPanel) this.unlockedPanel = n;
      if (n === 3) this.$nextTick(() => this.renderChart());
      if (n === 4) this.prefillCER();
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },

    toggleSort(stat) {
      if (this.sortStat === stat) {
        this.sortDir *= -1;
      } else {
        this.sortStat = stat;
        this.sortDir = -1;
      }
    },

    sortArrow(stat) {
      if (this.sortStat !== stat) return '⇅';
      return this.sortDir === -1 ? '↓' : '↑';
    },

    openSpotlight(player) { this.spotlight = player; },
    closeSpotlight()       { this.spotlight = null; },

    // ── Weight management + history ───────────────────────────────────────
    _pushHistory() {
      // Trim forward history
      this.weightHistory = this.weightHistory.slice(0, this.historyIndex + 1);
      this.weightHistory.push({ ...this.weights });
      if (this.weightHistory.length > 50) this.weightHistory.shift();
      this.historyIndex = this.weightHistory.length - 1;
    },

    get canUndo() { return this.historyIndex > 0; },
    get canRedo()  { return this.historyIndex < this.weightHistory.length - 1; },

    undo() {
      if (!this.canUndo) return;
      this.historyIndex--;
      this.weights = { ...this.weightHistory[this.historyIndex] };
      this.$nextTick(() => this.renderChart());
    },

    redo() {
      if (!this.canRedo) return;
      this.historyIndex++;
      this.weights = { ...this.weightHistory[this.historyIndex] };
      this.$nextTick(() => this.renderChart());
    },

    nudgeWeight(stat, delta, which = 1) {
      const wObj = which === 1 ? this.weights : this.weights2;
      const current = wObj[stat] || 0;
      const newVal = Math.max(0, Math.min(100, current + delta));
      if (which === 1) {
        this._pushHistory();
        this.weights = { ...this.weights, [stat]: newVal };
      } else {
        this.weights2 = { ...this.weights2, [stat]: newVal };
      }
      this.$nextTick(() => {
        this.renderChart();
        if (this.compareMode) this.renderChart2();
      });
    },

    setWeight(stat, val, which = 1) {
      const newVal = Math.max(0, Math.min(100, parseInt(val) || 0));
      if (which === 1) {
        this._pushHistory();
        this.weights = { ...this.weights, [stat]: newVal };
      } else {
        this.weights2 = { ...this.weights2, [stat]: newVal };
      }
      this.$nextTick(() => {
        this.renderChart();
        if (this.compareMode) this.renderChart2();
      });
    },

    autoBalance() {
      const active = this.stats201.filter(s => (this.weights[s] || 0) > 0);
      if (active.length === 0) return;
      this._pushHistory();
      const each = Math.floor(100 / active.length);
      const rem  = 100 - each * active.length;
      const newW = { ...this.weights };
      active.forEach((s, i) => { newW[s] = each + (i === 0 ? rem : 0); });
      this.weights = newW;
      this.$nextTick(() => this.renderChart());
    },

    // ── Preset Templates ──────────────────────────────────────────────────
    get presets201() {
      if (!this.sport) return {};
      return this.sport.presets201 || {};
    },

    applyPreset(presetName) {
      const preset = this.presets201[presetName];
      if (!preset) return;
      this._pushHistory();
      this.weights = { ...this.weights };
      this.stats201.forEach(s => { this.weights[s] = preset[s] || 0; });
      if (!this.statName) this.statName = presetName + ' Formula';
      this.$nextTick(() => this.renderChart());
    },

    // ── Surprise Me ───────────────────────────────────────────────────────
    surpriseMe() {
      this._pushHistory();
      const newWeights = generateRandomWeights(this.stats201, 3, Math.min(5, this.stats201.length));
      this.weights = newWeights;
      if (!this.statName) this.statName = generateRandomStatName(this.sportId);
      this.$nextTick(() => {
        this.renderChart();
        const el = document.querySelector('.weight-rows-container');
        if (el && typeof shakeElement === 'function') shakeElement(el);
      });
    },

    // ── Compare mode ──────────────────────────────────────────────────────
    toggleCompare() {
      this.compareMode = !this.compareMode;
      if (this.compareMode) {
        this.weights2 = { ...this.weights };
        this.$nextTick(() => this.renderChart2());
      } else {
        if (this.chartInstance2) { this.chartInstance2.destroy(); this.chartInstance2 = null; }
      }
    },

    // ── Formula save slots ────────────────────────────────────────────────
    _loadSavedFormulas() {
      try {
        const data = localStorage.getItem('bsc_formulas_v2');
        if (data) this.savedFormulas = { slot1: null, slot2: null, slot3: null, ...JSON.parse(data) };
      } catch (e) { /* ignore */ }
    },

    _persistSavedFormulas() {
      try {
        localStorage.setItem('bsc_formulas_v2', JSON.stringify(this.savedFormulas));
      } catch (e) { /* ignore */ }
    },

    saveToSlot(slot) {
      if (!this.weightValid || !this.sportId) return;
      const summary = this.activeStats.map(s => `${this.statShort(s)} ${this.weights[s]}%`).join(' · ');
      this.savedFormulas = {
        ...this.savedFormulas,
        [slot]: {
          statName: this.statName || 'Unnamed Formula',
          sportId: this.sportId,
          positionGroupId: this.positionGroupId,
          weights: { ...this.weights },
          summary,
          savedAt: new Date().toISOString(),
        },
      };
      this._persistSavedFormulas();
      this.showToast('Formula saved to ' + slot + '!');
    },

    loadFromSlot(slot) {
      const saved = this.savedFormulas[slot];
      if (!saved) return;
      if (saved.sportId !== this.sportId || saved.positionGroupId !== this.positionGroupId) {
        this.showToast('This formula is for a different sport/position. Switch first.');
        return;
      }
      this._pushHistory();
      this.statName = saved.statName;
      this.weights = { ...this.weights };
      this.stats201.forEach(s => { this.weights[s] = saved.weights[s] || 0; });
      this.$nextTick(() => this.renderChart());
      this.showToast('Formula loaded!');
    },

    clearSlot(slot) {
      this.savedFormulas = { ...this.savedFormulas, [slot]: null };
      this._persistSavedFormulas();
    },

    // ── Normalization method ──────────────────────────────────────────────
    setNormMethod(method) {
      this.normMethod = method;
      this.$nextTick(() => this.renderChart());
    },

    // ── Min Threshold advanced options ────────────────────────────────────
    setThreshold(stat, val) {
      this.minThresholds = { ...this.minThresholds, [stat]: val };
      this.$nextTick(() => this.renderChart());
    },

    isDisqualified(player, stat) {
      return player._disqualifiedStats?.includes(stat);
    },

    // ── Correlation Matrix ────────────────────────────────────────────────
    get correlationMatrix() {
      if (!this.sport || this.stats201.length < 2) return null;
      const stats = this.stats201;
      const players = this.sport.players;
      const matrix = {};
      stats.forEach(sa => {
        matrix[sa] = {};
        const xVals = players.map(p => p[sa]);
        stats.forEach(sb => {
          const yVals = players.map(p => p[sb]);
          matrix[sa][sb] = pearsonR(xVals, yVals);
        });
      });
      return matrix;
    },

    corrColor(r) {
      // Returns a CSS color: green = positive, red = negative, white = near zero
      const abs = Math.abs(r);
      if (r >= 0.7)  return '#15803d';   // strong positive (dark green)
      if (r >= 0.3)  return '#16a34a';   // moderate positive (green)
      if (r >= -0.3) return '#9ca3af';   // near zero (gray)
      if (r >= -0.7) return '#dc2626';   // moderate negative (red)
      return '#991b1b';                  // strong negative (dark red)
    },

    corrBg(r) {
      const abs = Math.abs(r);
      if (abs >= 0.7) return r >= 0 ? '#dcfce7' : '#fee2e2';
      if (abs >= 0.3) return r >= 0 ? '#f0fdf4' : '#fef2f2';
      return '#f9fafb';
    },

    clickCorrelateCell(sa, sb) {
      if (sa === sb) { this.correlateClickCell = null; return; }
      this.correlateClickCell = { statA: sa, statB: sb };
      this.$nextTick(() => this.renderCorrelateScatter());
    },

    renderCorrelateScatter() {
      const canvas = document.getElementById('correlateMiniScatter');
      if (!canvas || !this.correlateClickCell) return;
      const { statA, statB } = this.correlateClickCell;
      const players = this.sport.players;

      const data = players.map(p => ({
        x: p[statA],
        y: p[statB],
        label: p.name.split(' ').slice(-1)[0],
      }));

      if (window._correlateMiniChart) { window._correlateMiniChart.destroy(); window._correlateMiniChart = null; }

      window._correlateMiniChart = new Chart(canvas, {
        type: 'scatter',
        data: {
          datasets: [{
            label: `${this.statShort(statA)} vs ${this.statShort(statB)}`,
            data,
            backgroundColor: '#4f46e5cc',
            pointRadius: 5,
          }],
        },
        options: {
          responsive: true, maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: { callbacks: { label: ctx => ctx.raw.label + ` (${ctx.raw.x}, ${ctx.raw.y})` } },
          },
          scales: {
            x: { title: { display: true, text: this.statShort(statA) } },
            y: { title: { display: true, text: this.statShort(statB) } },
          },
        },
      });
    },

    // ── What-If Simulator ─────────────────────────────────────────────────
    get whatIfPlayer() {
      if (!this.whatIfPlayerId || !this.sport) return null;
      return this.sport.players.find(p => p.id === this.whatIfPlayerId) || null;
    },

    get whatIfStatRange() {
      if (!this.whatIfStat || !this.sport) return { min: 0, max: 100, step: 1 };
      const vals = this.sport.players.map(p => p[this.whatIfStat]);
      const min = Math.min(...vals);
      const max = Math.max(...vals);
      const dec = this.sport.statMeta[this.whatIfStat]?.decimals || 0;
      return { min: +min.toFixed(dec), max: +max.toFixed(dec), step: dec > 0 ? 0.1 : 1 };
    },

    runWhatIf() {
      if (!this.whatIfPlayer || !this.whatIfStat || this.whatIfValue === null || !this.weightValid) return;

      const baseRanked = this.rankedPlayers;
      const beforeRank = baseRanked.findIndex(p => p.id === this.whatIfPlayerId) + 1;
      const beforeScore = baseRanked.find(p => p.id === this.whatIfPlayerId)?.customScore || 0;

      // Create modified player list
      const modifiedPlayers = this.sport.players.map(p => {
        if (p.id !== this.whatIfPlayerId) return p;
        return { ...p, [this.whatIfStat]: parseFloat(this.whatIfValue) };
      });

      // Create a sport-like object with modified players
      const modSport = { ...this.sport, players: modifiedPlayers };
      const afterRanked = computeCustomStat(modSport, this.weights, {
        normMethod: this.normMethod,
        minThresholds: this.minThresholds,
      });

      const afterRank = afterRanked.findIndex(p => p.id === this.whatIfPlayerId) + 1;
      const afterScore = afterRanked.find(p => p.id === this.whatIfPlayerId)?.customScore || 0;

      this.whatIfResult = { beforeRank, afterRank, beforeScore, afterScore };
    },

    resetWhatIf() {
      this.whatIfPlayerId = null;
      this.whatIfStat = null;
      this.whatIfValue = null;
      this.whatIfResult = null;
    },

    initWhatIfValue() {
      if (this.whatIfPlayer && this.whatIfStat) {
        this.whatIfValue = this.whatIfPlayer[this.whatIfStat];
        this.whatIfResult = null;
      }
    },

    // ── CER Report ────────────────────────────────────────────────────────
    prefillCER() {
      if (!this.sport || !this.weightValid) return;
      const ranked = this.rankedPlayers;
      const sn = this.statName || 'My Stat';
      const leader = ranked[0];
      const topStat = this.activeStats.length > 0
        ? this.activeStats.reduce((a, b) => (this.weights[a] >= this.weights[b] ? a : b), this.activeStats[0])
        : null;

      this.cerClaim = `My claim is that ${leader?.name || '___'} is the best ${this.sport.name} player by my "${sn}" formula because `;
      this.cerEvidence = `My formula scored ${leader?.name || '___'} at ${leader?.customScore || '___'} out of 100. `;
      this.cerReasoning = topStat
        ? `This supports my claim because I gave ${this.statLabel(topStat)} a weight of ${this.weights[topStat]}% because I believe `
        : '';
    },

    toggleHint(section) {
      this.cerHints = { ...this.cerHints, [section]: !this.cerHints[section] };
    },

    insertStatQuote() {
      const ranked = this.rankedPlayers;
      if (ranked.length < 2) return;
      const leader = ranked[0];
      const second = ranked[1];
      const diff = leader.customScore - second.customScore;
      this.cerEvidence = this.cerEvidence +
        `According to my formula, ${leader.name} scored ${leader.customScore} — ${diff} points above ${second.name}'s score of ${second.customScore}. `;
    },

    // ── Vocab / share ─────────────────────────────────────────────────────
    insertVocab(word) {
      const focused = document.activeElement;
      if (focused && focused.dataset.report) {
        const key = focused.dataset.report;
        if (this[key] !== undefined) {
          this[key] = this[key] + (this[key] ? ' ' : '') + word;
        }
      } else {
        this.cerEvidence = this.cerEvidence + (this.cerEvidence ? ' ' : '') + word;
      }
    },

    copyShareLink() {
      const state = {
        sportId: this.sportId,
        positionGroupId: this.positionGroupId,
        statName: this.statName,
        weights: this.weights,
        normMethod: this.normMethod,
        statName2: this.statName2,
        weights2: this.weights2,
        compareMode: this.compareMode,
        cerClaim: this.cerClaim,
        cerEvidence: this.cerEvidence,
        cerReasoning: this.cerReasoning,
        report1: this.report1, report2: this.report2,
        report3: this.report3, report4: this.report4,
        studentName: this.studentName,
      };
      const hash = btoa(unescape(encodeURIComponent(JSON.stringify(state))));
      const url  = window.location.href.split('#')[0] + '#' + hash;
      navigator.clipboard.writeText(url).then(() => {
        this.showToast('Link copied to clipboard!');
      }).catch(() => {
        prompt('Copy this link:', url);
      });
    },

    loadFromHash() {
      this._loadSavedFormulas();
      const hash = window.location.hash.slice(1);
      if (!hash) return;
      try {
        const state = JSON.parse(decodeURIComponent(escape(atob(hash))));
        if (!state.sportId || !SPORTS[state.sportId]) return;

        this.sportId       = state.sportId;
        this.positionGroupId = state.positionGroupId || null;
        document.body.setAttribute('data-sport', state.sportId);
        this.statName      = state.statName || '';
        this.weights       = state.weights || {};
        this.normMethod    = state.normMethod || 'percentile';
        this.statName2     = state.statName2 || '';
        this.weights2      = state.weights2 || {};
        this.compareMode   = state.compareMode || false;
        this.cerClaim      = state.cerClaim || '';
        this.cerEvidence   = state.cerEvidence || '';
        this.cerReasoning  = state.cerReasoning || '';
        this.report1       = state.report1 || '';
        this.report2       = state.report2 || '';
        this.report3       = state.report3 || '';
        this.report4       = state.report4 || '';
        this.studentName   = state.studentName || '';
        this.unlockedPanel = 4;
        this.panel         = 3;

        // Ensure minThresholds is populated
        this.minThresholds = {};
        (this.stats201 || []).forEach(s => { this.minThresholds[s] = ''; });

        this.$nextTick(() => {
          this.renderChart();
          if (this.compareMode) this.renderChart2();
        });
        this.showToast('Analytic loaded from share link!');
      } catch (e) { /* ignore bad hash */ }
    },

    // ── QR Code ───────────────────────────────────────────────────────────
    async openQRModal() {
      this.showQRModal = true;
      this.qrGenerated = false;
      await this.$nextTick();
      const canvas = document.getElementById('qrCanvas');
      if (!canvas) return;
      const state = { sportId: this.sportId, positionGroupId: this.positionGroupId,
        statName: this.statName, weights: this.weights, studentName: this.studentName };
      const hash = btoa(unescape(encodeURIComponent(JSON.stringify(state))));
      const url  = window.location.href.split('#')[0] + '#' + hash;
      if (typeof generateQRCode === 'function') {
        await generateQRCode(canvas, url, 200);
        this.qrGenerated = true;
      }
    },

    downloadQR() {
      const canvas = document.getElementById('qrCanvas');
      if (canvas && typeof downloadQRCode === 'function') {
        downloadQRCode(canvas, (this.statName || 'formula') + '-qr.png');
      }
    },

    // ── PDF Export ────────────────────────────────────────────────────────
    async exportPDF() {
      if (typeof html2canvas === 'undefined' || typeof jspdf === 'undefined') {
        this.showToast('PDF libraries not loaded. Check your internet connection.');
        return;
      }
      this.showToast('Generating PDF…');
      await new Promise(r => setTimeout(r, 100));
      const el = document.querySelector('.analytic-card');
      if (!el) return;
      try {
        const canvas = await html2canvas(el, { scale: 2, useCORS: true });
        const imgData = canvas.toDataURL('image/png');
        const { jsPDF } = jspdf;
        const pdf = new jsPDF({ orientation: 'portrait', unit: 'mm', format: 'a4' });
        const pageWidth  = pdf.internal.pageSize.getWidth();
        const pageHeight = pdf.internal.pageSize.getHeight();
        const imgW = pageWidth;
        const imgH = (canvas.height * pageWidth) / canvas.width;
        let yPos = 0;
        while (yPos < imgH) {
          if (yPos > 0) pdf.addPage();
          pdf.addImage(imgData, 'PNG', 0, -yPos, imgW, imgH);
          yPos += pageHeight;
        }
        const fname = (this.studentName || 'student') + '_' + (this.statName || 'report').replace(/\s+/g, '-') + '.pdf';
        pdf.save(fname);
        this.showToast('PDF downloaded!');
      } catch (e) {
        this.showToast('PDF export failed. Try printing instead.');
      }
    },

    // ── Toast ─────────────────────────────────────────────────────────────
    showToast(msg) {
      this.toastMsg = msg;
      if (this.toastTimer) clearTimeout(this.toastTimer);
      this.toastTimer = setTimeout(() => { this.toastMsg = ''; }, 2800);
    },

    printReport() { window.print(); },

    // ── Charts ────────────────────────────────────────────────────────────
    getChartColors() {
      return ['#4f46e5','#7c3aed','#2563eb','#0891b2','#059669',
              '#d97706','#dc2626','#db2777','#65a30d','#0d9488',
              '#6366f1','#8b5cf6','#a21caf','#b45309','#1d4ed8',
              '#047857','#b91c1c','#4338ca','#0e7490','#0f766e',
              '#7e22ce','#9a3412','#1e40af','#065f46'];
    },

    renderChart() {
      const canvas = document.getElementById('chart201');
      if (!canvas || !this.sportId) return;
      const ranked = this.rankedPlayers;
      const colors = this.getChartColors();

      if (this.chartType === 'radar' && this.canRadar) {
        this._renderRadar(canvas, ranked, this.chartInstance, c => { this.chartInstance = c; }, this.weights);
      } else if (this.chartType === 'scatter') {
        this._renderScatter(canvas, ranked, this.chartInstance, c => { this.chartInstance = c; });
      } else if (this.chartType === 'stacked') {
        this._renderStacked(canvas, ranked, this.chartInstance, c => { this.chartInstance = c; });
      } else {
        this._renderBar(canvas, ranked, this.chartInstance, c => { this.chartInstance = c; }, colors);
      }
    },

    renderChart2() {
      const canvas = document.getElementById('chart201b');
      if (!canvas || !this.sportId) return;
      const ranked = this.rankedPlayers2;
      const colors = this.getChartColors().reverse();
      this._renderBar(canvas, ranked, this.chartInstance2, c => { this.chartInstance2 = c; }, colors, this.statName2 || 'Formula 2');
    },

    _destroyAndCreate(canvas, existing, createFn) {
      if (existing) {
        existing.destroy();
      }
      return createFn(canvas);
    },

    _renderBar(canvas, ranked, existing, setter, colors, label) {
      const labels      = ranked.map(p => p.name.split(' ').slice(-1)[0]);
      const data        = ranked.map(p => p.customScore);
      const datasetLabel = label || this.statName || 'My Stat';

      if (existing && existing.config?.type === 'bar') {
        existing.data.labels = labels;
        existing.data.datasets[0].data = data;
        existing.data.datasets[0].label = datasetLabel;
        existing.data.datasets[0].backgroundColor = colors.slice(0, data.length);
        existing.update('active');
        return;
      }

      if (existing) { existing.destroy(); }

      const chart = new Chart(canvas, {
        type: 'bar',
        data: {
          labels,
          datasets: [{
            label: datasetLabel,
            data,
            backgroundColor: colors.slice(0, data.length),
            borderRadius: 7,
            borderSkipped: false,
          }],
        },
        options: {
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          animation: { duration: 450 },
          plugins: {
            legend: { display: false },
            tooltip: { callbacks: { label: ctx => ` Score: ${ctx.parsed.x}` } },
          },
          scales: {
            x: { beginAtZero: true, max: 100, grid: { color: 'rgba(0,0,0,.05)' },
                 ticks: { font: { family: 'Nunito', size: 11 } } },
            y: { grid: { display: false },
                 ticks: { font: { family: 'Nunito', weight: '700', size: 12 } } },
          },
        },
      });
      setter(chart);
    },

    _renderRadar(canvas, ranked, existing, setter, weights) {
      const activeStats = this.stats201.filter(s => (weights[s] || 0) > 0);
      const statLabels  = activeStats.map(s => {
        const pct = weights[s] || 0;
        return `${this.statShort(s)} (${pct}%)`;
      });
      const palette = ['#4f46e5','#d97706','#10b981','#ef4444','#f59e0b','#06b6d4','#8b5cf6','#ec4899'];
      const displayPlayers = this.radarSelectedIds.length > 0
        ? ranked.filter(p => this.radarSelectedIds.includes(p.id))
        : ranked.slice(0, 3);

      const datasets = displayPlayers.map((p, i) => ({
        label: p.name.split(' ').slice(-1)[0],
        data: activeStats.map(s => {
          const vals = this.sport.players.map(pl => pl[s]);
          return computePercentileRank(vals, p[s], this.sport.statMeta[s].direction);
        }),
        backgroundColor: palette[i % palette.length] + '22',
        borderColor:     palette[i % palette.length],
        borderWidth: 2, pointRadius: 4,
      }));

      if (existing && existing.config?.type === 'radar') {
        existing.data.labels   = statLabels;
        existing.data.datasets = datasets;
        existing.update('active');
        return;
      }

      if (existing) { existing.destroy(); }

      const chart = new Chart(canvas, {
        type: 'radar',
        data: { labels: statLabels, datasets },
        options: {
          responsive: true, maintainAspectRatio: false,
          animation: { duration: 450 },
          scales: {
            r: {
              min: 0, max: 100,
              ticks: { stepSize: 25, font: { family: 'Nunito', size: 10 } },
              pointLabels: { font: { family: 'Nunito', weight: '700', size: 11 } },
            },
          },
          plugins: { legend: { labels: { font: { family: 'Nunito' } } } },
        },
      });
      setter(chart);
    },

    _renderScatter(canvas, ranked, existing, setter) {
      if (!this.scatterX || !this.scatterY) return;
      if (existing) { existing.destroy(); }

      const posColors = { guard: '#2563eb', wing: '#ea580c', big: '#16a34a', qb: '#7c3aed', wr: '#0891b2', hitter: '#d97706', pitcher: '#dc2626' };
      const rankMax = ranked.length;

      const datasets = [{
        label: `${this.statShort(this.scatterX)} vs ${this.statShort(this.scatterY)}`,
        data: this.sport.players.map(p => {
          const rank = ranked.findIndex(r => r.id === p.id) + 1;
          const posColor = posColors[p.positionGroup] || '#4f46e5';
          const rankColor = `hsl(${Math.round((1 - rank / rankMax) * 120)}, 70%, 50%)`;
          return {
            x: p[this.scatterX],
            y: p[this.scatterY],
            label: p.name.split(' ').slice(-1)[0],
            bg: this.scatterColorBy === 'position' ? posColor : rankColor,
          };
        }),
        backgroundColor: ctx => ctx.raw?.bg || '#4f46e5',
        pointRadius: 8,
        pointHoverRadius: 10,
      }];

      const chart = new Chart(canvas, {
        type: 'scatter',
        data: { datasets },
        options: {
          responsive: true, maintainAspectRatio: false,
          animation: { duration: 350 },
          plugins: {
            legend: { display: false },
            tooltip: {
              callbacks: {
                label: ctx => `${ctx.raw.label}: ${this.statShort(this.scatterX)} ${ctx.raw.x}, ${this.statShort(this.scatterY)} ${ctx.raw.y}`,
              },
            },
          },
          scales: {
            x: { title: { display: true, text: this.statShort(this.scatterX), font: { family: 'Nunito', weight: '700' } } },
            y: { title: { display: true, text: this.statShort(this.scatterY), font: { family: 'Nunito', weight: '700' } } },
          },
        },
      });
      setter(chart);
    },

    _renderStacked(canvas, ranked, existing, setter) {
      if (existing) { existing.destroy(); }
      if (!this.weightValid) { setter(null); return; }

      const activeStats = this.activeStats;
      const statColors  = ['#4f46e5','#d97706','#10b981','#ef4444','#f59e0b','#06b6d4','#8b5cf6','#ec4899'];
      const labels      = ranked.map(p => p.name.split(' ').slice(-1)[0]);

      const datasets = activeStats.map((stat, i) => ({
        label: this.statShort(stat),
        data: ranked.map(p => p.statContributions?.[stat] || 0),
        backgroundColor: statColors[i % statColors.length],
        borderRadius: i === activeStats.length - 1 ? { topRight: 4, bottomRight: 4 } : 0,
      }));

      const chart = new Chart(canvas, {
        type: 'bar',
        data: { labels, datasets },
        options: {
          indexAxis: 'y',
          responsive: true, maintainAspectRatio: false,
          animation: { duration: 450 },
          plugins: {
            legend: { display: true, position: 'bottom', labels: { font: { family: 'Nunito', size: 11 }, boxWidth: 14 } },
            tooltip: { mode: 'index' },
          },
          scales: {
            x: { stacked: true, beginAtZero: true, max: 100,
                 ticks: { font: { family: 'Nunito', size: 11 } } },
            y: { stacked: true, grid: { display: false },
                 ticks: { font: { family: 'Nunito', weight: '700', size: 12 } } },
          },
        },
      });
      setter(chart);
    },

    downloadChart() {
      const canvas = document.getElementById('chart201');
      if (!canvas) return;
      const link = document.createElement('a');
      link.download = (this.statName || 'my-stat') + '-chart.png';
      link.href = canvas.toDataURL('image/png');
      link.click();
    },
  };
}
