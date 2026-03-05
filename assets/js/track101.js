// ─── Track 101: Stat Inventor ─────────────────────────────────────────────────
// Alpine.js data component for the 4-step wizard.

function statInventor() {
  return {
    // ── State ──────────────────────────────────────────────────────────────
    step: 1,           // 1=pick sport, 2=explore, 3=build, 4=write
    sportId: null,
    positionGroupId: null,
    showPosGroupPicker: false,
    sortStat: null,
    sortDir: 1,
    spotlight: null,
    starredIds: new Set(),

    // Step 3
    statName: '',
    weights: {},
    chartInstance: null,

    // Step 4 — CER scaffold
    cerClaim: '',
    cerEvidence: '',
    cerReasoning: '',
    cerHints: { claim: false, evidence: false, reasoning: false },
    finding1: '',      // legacy compat (used in card)
    finding2: '',
    finding3: '',
    studentName: '',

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
        // Full sub-schema (NFL WR, MLB pitcher)
        return { ...base, ...pg, id: base.id, name: base.name, emoji: base.emoji, season: base.season };
      }
      // Filter-only group (NBA guards/wings/bigs)
      const filteredPlayers = pgId === 'all'
        ? base.players
        : base.players.filter(p => p.positionGroup === pgId);
      return { ...base, players: filteredPlayers };
    },

    get stats101() {
      return this.sport ? this.sport.stats101 : [];
    },

    get sortedPlayers() {
      if (!this.sport) return [];
      const players = [...this.sport.players];
      if (!this.sortStat) return players;
      return players.sort((a, b) => {
        if (this.sortStat === 'name') return a.name.localeCompare(b.name) * this.sortDir;
        return (a[this.sortStat] - b[this.sortStat]) * this.sortDir;
      });
    },

    get activeWeights() {
      const w = {};
      this.stats101.forEach(s => { w[s] = this.weights[s] || 0; });
      return w;
    },

    get rankedPlayers() {
      if (!this.sportId || !this.hasWeights) {
        return this.sport ? this.sport.players.map(p => ({ ...p, customScore: 0, statContributions: {} })) : [];
      }
      return computeCustomStat(this.sport, this.activeWeights, {
        normMethod: 'minmax',
      });
    },

    get hasWeights() {
      return this.stats101.some(s => (this.weights[s] || 0) > 0);
    },

    get formulaText() {
      if (!this.sport) return '';
      return describeFormula(this.sport, this.activeWeights, 'stars');
    },

    get leader() {
      return this.rankedPlayers[0] || null;
    },

    get lowestPlayer() {
      const r = this.rankedPlayers;
      return r[r.length - 1] || null;
    },

    // ── Diversity Score ────────────────────────────────────────────────────
    get activeStats() {
      return this.stats101.filter(s => (this.weights[s] || 0) > 0);
    },

    get diversityScore() {
      if (this.activeStats.length === 0) return 0;
      return computeDiversityScore(this.activeWeights, this.activeStats);
    },

    get diversityLabel() {
      const d = this.diversityScore;
      if (d < 0.2) return { text: 'Balanced Formula', color: '#16a34a' };
      if (d < 0.5) return { text: 'Focused Formula',  color: '#ca8a04' };
      if (d < 0.8) return { text: 'Specialized Formula', color: '#ea580c' };
      return { text: 'Extreme Formula', color: '#dc2626' };
    },

    // ── Helpers ────────────────────────────────────────────────────────────
    statLabel(statKey) {
      return this.sport ? (this.sport.statMeta[statKey]?.label || statKey) : statKey;
    },

    statShort(statKey) {
      return this.sport ? (this.sport.statMeta[statKey]?.short || statKey) : statKey;
    },

    isLeader(player, stat) {
      if (!this.sport) return false;
      const vals = this.sport.players.map(p => p[stat]);
      const best = this.sport.statMeta[stat].direction === +1 ? Math.max(...vals) : Math.min(...vals);
      return player[stat] === best;
    },

    statBarPct(player, stat) {
      const vals = this.sport.players.map(p => p[stat]);
      const min = Math.min(...vals), max = Math.max(...vals);
      if (max === min) return 50;
      const direction = this.sport.statMeta[stat].direction;
      return direction === +1
        ? Math.round((player[stat] - min) / (max - min) * 100)
        : Math.round((max - player[stat]) / (max - min) * 100);
    },

    rankOf(player) {
      return this.rankedPlayers.findIndex(p => p.id === player.id) + 1;
    },

    // ── Actions ────────────────────────────────────────────────────────────
    pickSport(id) {
      this.sportId = id;
      document.body.setAttribute('data-sport', id);
      this.statName = '';
      this.weights = {};
      this.sortStat = null;
      this.starredIds = new Set();

      const sport = SPORTS[id];
      if (sport.requiresPositionGroup) {
        // Show position group picker before advancing
        this.showPosGroupPicker = true;
      } else {
        // NBA: default to 'all' position group
        this.positionGroupId = 'all';
        this._initWeights();
        this.step = 2;
      }
    },

    pickPositionGroup(groupId) {
      this.positionGroupId = groupId;
      this.showPosGroupPicker = false;
      this._initWeights();
      this.step = 2;
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },

    _initWeights() {
      this.weights = {};
      this.stats101.forEach(s => { this.weights[s] = 0; });
    },

    goBack() {
      if (this.showPosGroupPicker) {
        this.showPosGroupPicker = false;
        this.sportId = null;
      } else if (this.step > 1) {
        this.step--;
      }
    },

    advanceTo(n) {
      this.step = n;
      if (n === 3) this.$nextTick(() => this.renderChart());
      if (n === 4) {
        this.prefillCER();
        this.$nextTick(() => this.renderCard());
      }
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

    toggleStar(id) {
      const s = new Set(this.starredIds);
      s.has(id) ? s.delete(id) : s.add(id);
      this.starredIds = s;
    },

    isStarred(id) { return this.starredIds.has(id); },

    setStars(stat, val) {
      this.weights = { ...this.weights, [stat]: val };
      this.$nextTick(() => this.renderChart());
    },

    getStars(stat) { return this.weights[stat] || 0; },

    // ── Preset Templates ──────────────────────────────────────────────────
    get presets101() {
      if (!this.sport) return {};
      return this.sport.presets101 || {};
    },

    applyPreset(presetName) {
      const preset = this.presets101[presetName];
      if (!preset) return;
      this.weights = { ...preset };
      if (!this.statName) this.statName = presetName + ' Score';
      this.$nextTick(() => this.renderChart());
    },

    // ── Surprise Me ───────────────────────────────────────────────────────
    surpriseMe() {
      const newWeights = generateRandomWeights(this.stats101, 2, this.stats101.length);
      // Convert star-scale: use raw values mapped to 0-3 range
      const maxW = Math.max(...Object.values(newWeights));
      const starWeights = {};
      this.stats101.forEach(s => {
        const scaled = Math.round((newWeights[s] / maxW) * 3);
        starWeights[s] = scaled;
      });
      this.weights = starWeights;
      if (!this.statName) this.statName = generateRandomStatName(this.sportId);
      this.$nextTick(() => {
        this.renderChart();
        // Shake the weight area
        const el = document.querySelector('.star-row-container');
        if (el && typeof shakeElement === 'function') shakeElement(el);
      });
    },

    // ── CER Step 4 ────────────────────────────────────────────────────────
    prefillCER() {
      if (!this.sport || !this.hasWeights) return;
      const ranked = this.rankedPlayers;
      const sn = this.statName || 'My Stat';
      const leader = ranked[0];
      const topStat = this.topStatName();

      this.cerClaim = `My claim is that ${leader?.name || '___'} is the best ${this.sport.name} player according to my "${sn}" formula because `;
      this.cerEvidence = `My formula scored ${leader?.name || '___'} at ${leader?.customScore || '___'} out of 100. `;
      this.cerReasoning = `This supports my claim because I gave ${topStat} the most stars, which I believe is important because `;

      // Legacy finding fields for the analytic card
      this.finding1 = `My stat is called "${sn}". It measures `;
      this.finding2 = `According to my stat, the best player is ${leader?.name || '___'}.`;
      this.finding3 = '';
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
      const quote = `According to my formula, ${leader.name} scored ${leader.customScore} — ${diff} points above ${second.name}'s score of ${second.customScore}. `;
      this.cerEvidence = this.cerEvidence + quote;
    },

    topStatName() {
      const w = this.activeWeights;
      const active = this.stats101.filter(s => w[s] > 0);
      if (active.length === 0) return 'any stat';
      const top = active.reduce((a, b) => (w[a] >= w[b] ? a : b), active[0]);
      return this.statLabel(top);
    },

    wordCount(text) {
      return text?.trim() === '' ? 0 : text?.trim().split(/\s+/).length || 0;
    },

    // ── Chart ─────────────────────────────────────────────────────────────
    renderChart() {
      const canvas = document.getElementById('chart101');
      if (!canvas) return;

      const ranked = this.rankedPlayers;
      const labels = ranked.map(p => p.name.split(' ').pop());
      const data   = ranked.map(p => p.customScore);

      const colors = [
        '#4f46e5','#7c3aed','#2563eb','#0891b2','#059669',
        '#d97706','#dc2626','#db2777','#65a30d','#0d9488',
        '#6366f1','#8b5cf6','#a21caf','#b45309','#1d4ed8',
        '#047857','#b91c1c','#4338ca','#0e7490','#0f766e',
        '#7e22ce','#9a3412','#1e40af','#065f46',
      ];

      if (this.chartInstance) {
        this.chartInstance.data.labels = labels;
        this.chartInstance.data.datasets[0].data = data;
        this.chartInstance.data.datasets[0].backgroundColor = colors.slice(0, data.length);
        this.chartInstance.update('active');
        return;
      }

      this.chartInstance = new Chart(canvas, {
        type: 'bar',
        data: {
          labels,
          datasets: [{
            label: this.statName || 'My Stat',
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
          animation: { duration: 500 },
          plugins: {
            legend: { display: false },
            tooltip: { callbacks: { label: ctx => ` Score: ${ctx.parsed.x}` } },
          },
          scales: {
            x: {
              beginAtZero: true, max: 100,
              grid: { color: 'rgba(0,0,0,.05)' },
              ticks: { font: { family: 'Nunito', size: 11 } },
            },
            y: {
              grid: { display: false },
              ticks: { font: { family: 'Nunito', weight: '700', size: 12 } },
            },
          },
        },
      });
    },

    renderCard() {
      const canvas = document.getElementById('chartCard101');
      if (!canvas || !this.chartInstance) return;

      const src = this.chartInstance;
      if (window._cardChart101) window._cardChart101.destroy();
      window._cardChart101 = new Chart(canvas, {
        type: 'bar',
        data: JSON.parse(JSON.stringify(src.data)),
        options: {
          ...src.options,
          animation: { duration: 0 },
          plugins: {
            ...src.options.plugins,
            legend: { display: true, labels: { font: { family: 'Nunito', weight: '700' } } },
          },
        },
      });
    },

    printCard() { window.print(); },
  };
}
