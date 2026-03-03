// ─── Track 101: Stat Inventor ────────────────────────────────────────────────
// Alpine.js data component for the 4-step wizard.

function statInventor() {
  return {
    // ── State ──────────────────────────────────────────────────────────────
    step: 1,           // 1 = pick sport, 2 = explore, 3 = build, 4 = write
    sportId: null,
    sortStat: null,
    sortDir: 1,        // +1 = asc, -1 = desc (default desc for first click)
    spotlight: null,   // player object currently in spotlight modal
    starredIds: new Set(),

    // Step 3
    statName: '',
    weights: {},       // { ppg: 2, reb: 1, ast: 0 } star counts (0-3)
    chartInstance: null,

    // Step 4
    finding1: '',
    finding2: '',
    finding3: '',
    studentName: '',

    // ── Computed helpers ───────────────────────────────────────────────────
    get sport() {
      return this.sportId ? SPORTS[this.sportId] : null;
    },

    get stats101() {
      return this.sport ? this.sport.stats101 : [];
    },

    get sortedPlayers() {
      if (!this.sport) return [];
      const players = [...this.sport.players];
      if (!this.sortStat) return players;
      return players.sort((a, b) => {
        const diff = (a[this.sortStat] - b[this.sortStat]) * this.sortDir;
        return diff;
      });
    },

    get rankedPlayers() {
      return computeCustomStat(this.sportId, this.activeWeights);
    },

    get activeWeights() {
      const w = {};
      this.stats101.forEach(s => { w[s] = this.weights[s] || 0; });
      return w;
    },

    get hasWeights() {
      return this.stats101.some(s => (this.weights[s] || 0) > 0);
    },

    get formulaText() {
      if (!this.sport) return '';
      return describeFormula(this.sportId, this.activeWeights, 'stars');
    },

    get leader() {
      return this.rankedPlayers[0] || null;
    },

    get lowestPlayer() {
      const r = this.rankedPlayers;
      return r[r.length - 1] || null;
    },

    statLabel(statKey) {
      return this.sport ? this.sport.statMeta[statKey].label : statKey;
    },

    statShort(statKey) {
      return this.sport ? this.sport.statMeta[statKey].short : statKey;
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

    // ── Actions ─────────────────────────────────────────────────────────────
    pickSport(id) {
      this.sportId = id;
      document.body.setAttribute('data-sport', id);
      // Init weights
      this.weights = {};
      SPORTS[id].stats101.forEach(s => { this.weights[s] = 0; });
      this.sortStat = null;
      this.starredIds = new Set();
      this.statName = '';
      this.step = 2;
    },

    goBack() {
      if (this.step > 1) this.step--;
    },

    advanceTo(n) {
      this.step = n;
      if (n === 3) {
        this.$nextTick(() => this.renderChart());
      }
      if (n === 4) {
        this.prefillFindings();
        this.$nextTick(() => this.renderCard());
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    },

    toggleSort(stat) {
      if (this.sortStat === stat) {
        this.sortDir *= -1;
      } else {
        this.sortStat = stat;
        this.sortDir = -1; // default: descending
      }
    },

    sortArrow(stat) {
      if (this.sortStat !== stat) return '⇅';
      return this.sortDir === -1 ? '↓' : '↑';
    },

    openSpotlight(player) {
      this.spotlight = player;
    },

    closeSpotlight() {
      this.spotlight = null;
    },

    toggleStar(id) {
      const s = new Set(this.starredIds);
      s.has(id) ? s.delete(id) : s.add(id);
      this.starredIds = s;
    },

    isStarred(id) {
      return this.starredIds.has(id);
    },

    setStars(stat, val) {
      this.weights = { ...this.weights, [stat]: val };
      this.$nextTick(() => {
        this.renderChart();
      });
    },

    getStars(stat) {
      return this.weights[stat] || 0;
    },

    // ── Chart ────────────────────────────────────────────────────────────────
    renderChart() {
      const canvas = document.getElementById('chart101');
      if (!canvas) return;

      const ranked = this.rankedPlayers;
      const labels = ranked.map(p => p.name.split(' ').pop()); // last name
      const data   = ranked.map(p => p.customScore);

      const colors = [
        '#4f46e5','#7c3aed','#2563eb','#0891b2','#059669',
        '#d97706','#dc2626','#db2777','#65a30d','#0d9488',
        '#6366f1','#8b5cf6',
      ];

      if (this.chartInstance) {
        this.chartInstance.data.labels = labels;
        this.chartInstance.data.datasets[0].data = data;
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
            tooltip: {
              callbacks: {
                label: ctx => ` Score: ${ctx.parsed.x}`,
              },
            },
          },
          scales: {
            x: {
              beginAtZero: true, max: 100,
              grid: { color: 'rgba(0,0,0,.05)' },
              ticks: { font: { family: 'Nunito', size: 11 } },
            },
            y: {
              grid: { display: false },
              ticks: { font: { family: 'Nunito', weight: 700, size: 12 } },
            },
          },
        },
      });
    },

    renderCard() {
      const canvas = document.getElementById('chartCard101');
      if (!canvas || !this.chartInstance) return;

      const src = this.chartInstance;
      const cardChart = new Chart(canvas, {
        type: 'bar',
        data: JSON.parse(JSON.stringify(src.data)),
        options: {
          ...src.options,
          animation: { duration: 0 },
          plugins: {
            ...src.options.plugins,
            legend: {
              display: true,
              labels: { font: { family: 'Nunito', weight: 700 } },
            },
          },
        },
      });
      // Store so we can destroy on re-render
      if (window._cardChart101) window._cardChart101.destroy();
      window._cardChart101 = cardChart;
    },

    // ── Step 4 prefill ───────────────────────────────────────────────────────
    prefillFindings() {
      if (!this.sport || !this.hasWeights) return;
      const ranked = this.rankedPlayers;
      const name = this.statName || 'My Stat';
      const sn = this.statName || 'My Stat';
      this.finding1 = `My stat is called "${sn}". It measures `;
      this.finding2 = `According to my stat, the best player is ${ranked[0]?.name || '___'}.`;
      this.finding3 = '';
    },

    topStatName() {
      const w = this.activeWeights;
      const top = this.stats101.reduce((a, b) => (w[a] >= w[b] ? a : b), this.stats101[0]);
      return this.statLabel(top);
    },

    printCard() {
      window.print();
    },
  };
}
