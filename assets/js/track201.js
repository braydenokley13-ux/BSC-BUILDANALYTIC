// ─── Track 201: Analytics Lab ────────────────────────────────────────────────
// Alpine.js data component for the 4-panel single-page lab.

function analyticsLab() {
  return {
    // ── State ──────────────────────────────────────────────────────────────
    panel: 1,          // 1 = pick sport, 2 = explore, 3 = build, 4 = report
    unlockedPanel: 1,
    sportId: null,
    sortStat: null,
    sortDir: -1,
    searchQuery: '',
    spotlight: null,
    chartInstance: null,
    chartType: 'bar',  // 'bar' | 'radar'

    // Step 3
    statName: '',
    weights: {},       // { ppg: 40, reb: 30, ast: 30 }  must sum to 100
    compareMode: false,
    weights2: {},
    statName2: '',
    chartInstance2: null,

    // Step 4
    report1: '', report2: '', report3: '', report4: '',
    studentName: '',

    // Toast
    toastMsg: '',
    toastTimer: null,

    // ── Computed ──────────────────────────────────────────────────────────
    get sport() {
      return this.sportId ? SPORTS[this.sportId] : null;
    },

    get stats201() {
      return this.sport ? this.sport.stats201 : [];
    },

    get filteredPlayers() {
      if (!this.sport) return [];
      const q = this.searchQuery.toLowerCase().trim();
      let list = [...this.sport.players];
      if (q) list = list.filter(p => p.name.toLowerCase().includes(q) || p.team.toLowerCase().includes(q));
      if (!this.sortStat) return list;
      return list.sort((a, b) => {
        if (this.sortStat === 'name') {
          return a.name.localeCompare(b.name) * this.sortDir;
        }
        return (a[this.sortStat] - b[this.sortStat]) * this.sortDir;
      });
    },

    get totalWeight() {
      return this.stats201.reduce((s, k) => s + (this.weights[k] || 0), 0);
    },

    get totalWeight2() {
      return this.stats201.reduce((s, k) => s + (this.weights2[k] || 0), 0);
    },

    get weightValid() { return this.totalWeight === 100; },
    get weightValid2() { return this.totalWeight2 === 100; },

    get rankedPlayers() {
      if (!this.sportId || !this.weightValid) return this.sport?.players.map(p => ({ ...p, customScore: 0 })) || [];
      return computeCustomStat(this.sportId, this.weights);
    },

    get rankedPlayers2() {
      if (!this.sportId || !this.weightValid2) return this.sport?.players.map(p => ({ ...p, customScore: 0 })) || [];
      return computeCustomStat(this.sportId, this.weights2);
    },

    get hasWeights() { return this.totalWeight > 0; },

    get formulaText() {
      if (!this.sport) return '';
      return describeFormula(this.sportId, this.weights, 'percent');
    },

    get formulaText2() {
      if (!this.sport) return '';
      return describeFormula(this.sportId, this.weights2, 'percent');
    },

    get canRadar() {
      const active = this.stats201.filter(s => (this.weights[s] || 0) > 0);
      return active.length >= 3;
    },

    statMeta(stat) {
      return this.sport?.statMeta[stat] || {};
    },
    statLabel(stat) { return this.sport?.statMeta[stat]?.label || stat; },
    statShort(stat) { return this.sport?.statMeta[stat]?.short || stat; },

    isLeader(player, stat) {
      if (!this.sport) return false;
      const vals = this.sport.players.map(p => p[stat]);
      const dir = this.sport.statMeta[stat].direction;
      const best = dir === +1 ? Math.max(...vals) : Math.min(...vals);
      return player[stat] === best;
    },

    leagueRank(player, stat) {
      const dir = this.sport.statMeta[stat].direction;
      const sorted = [...this.sport.players].sort((a, b) =>
        dir === +1 ? b[stat] - a[stat] : a[stat] - b[stat]
      );
      return sorted.findIndex(p => p.id === player.id) + 1;
    },

    leagueAvg(stat) {
      const vals = this.sport.players.map(p => p[stat]);
      const avg = vals.reduce((a, b) => a + b, 0) / vals.length;
      return Math.round(avg * 10) / 10;
    },

    statBarPct(player, stat) {
      const vals = this.sport.players.map(p => p[stat]);
      const min = Math.min(...vals), max = Math.max(...vals);
      if (max === min) return 50;
      const dir = this.sport.statMeta[stat].direction;
      return dir === +1
        ? Math.round((player[stat] - min) / (max - min) * 100)
        : Math.round((max - player[stat]) / (max - min) * 100);
    },

    wordCount(text) {
      return text.trim() === '' ? 0 : text.trim().split(/\s+/).length;
    },

    // ── Actions ──────────────────────────────────────────────────────────
    pickSport(id) {
      this.sportId = id;
      document.body.setAttribute('data-sport', id);
      this.weights = {};
      this.weights2 = {};
      SPORTS[id].stats201.forEach(s => { this.weights[s] = 0; this.weights2[s] = 0; });
      this.sortStat = null;
      this.searchQuery = '';
      this.compareMode = false;
      this.statName = '';
      this.statName2 = '';
      this.goToPanel(2);
    },

    goToPanel(n) {
      if (n > this.unlockedPanel + 1) return;
      this.panel = n;
      if (n > this.unlockedPanel) this.unlockedPanel = n;
      if (n === 3) this.$nextTick(() => this.renderChart());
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
    closeSpotlight() { this.spotlight = null; },

    nudgeWeight(stat, delta, which = 1) {
      const wObj = which === 1 ? this.weights : this.weights2;
      const current = wObj[stat] || 0;
      const newVal = Math.max(0, Math.min(100, current + delta));
      if (which === 1) {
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
      // Distribute remaining % to fill to 100
      const active = this.stats201.filter(s => (this.weights[s] || 0) > 0);
      if (active.length === 0) return;
      const each = Math.floor(100 / active.length);
      const rem  = 100 - each * active.length;
      const newW = { ...this.weights };
      active.forEach((s, i) => { newW[s] = each + (i === 0 ? rem : 0); });
      this.weights = newW;
      this.$nextTick(() => this.renderChart());
    },

    toggleCompare() {
      this.compareMode = !this.compareMode;
      if (this.compareMode) {
        // Copy current weights as a starting point for formula 2
        this.weights2 = { ...this.weights };
        this.$nextTick(() => this.renderChart2());
      } else {
        if (this.chartInstance2) { this.chartInstance2.destroy(); this.chartInstance2 = null; }
      }
    },

    insertVocab(word) {
      // Append to whichever report textarea is focused, or report1 by default
      const focused = document.activeElement;
      if (focused && focused.dataset.report) {
        const key = focused.dataset.report;
        this[key] = this[key] + (this[key] ? ' ' : '') + word;
      } else {
        this.report1 = this.report1 + (this.report1 ? ' ' : '') + word;
      }
    },

    copyShareLink() {
      const state = {
        sportId: this.sportId,
        statName: this.statName,
        weights: this.weights,
        statName2: this.statName2,
        weights2: this.weights2,
        compareMode: this.compareMode,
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
      const hash = window.location.hash.slice(1);
      if (!hash) return;
      try {
        const state = JSON.parse(decodeURIComponent(escape(atob(hash))));
        if (!state.sportId || !SPORTS[state.sportId]) return;
        this.sportId   = state.sportId;
        document.body.setAttribute('data-sport', state.sportId);
        this.statName  = state.statName || '';
        this.weights   = state.weights || {};
        this.statName2 = state.statName2 || '';
        this.weights2  = state.weights2 || {};
        this.compareMode = state.compareMode || false;
        this.report1   = state.report1 || '';
        this.report2   = state.report2 || '';
        this.report3   = state.report3 || '';
        this.report4   = state.report4 || '';
        this.studentName = state.studentName || '';
        this.unlockedPanel = 4;
        this.panel = 3;
        this.$nextTick(() => {
          this.renderChart();
          if (this.compareMode) this.renderChart2();
        });
        this.showToast('Analytic loaded from share link!');
      } catch (e) { /* ignore bad hash */ }
    },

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
              '#6366f1','#8b5cf6'];
    },

    renderChart() {
      const canvas = document.getElementById('chart201');
      if (!canvas || !this.sportId) return;
      const ranked = this.rankedPlayers;
      const colors = this.getChartColors();

      if (this.chartType === 'radar' && this.canRadar) {
        this._renderRadar(canvas, ranked, this.chartInstance, c => { this.chartInstance = c; }, this.weights, 1);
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

    _renderBar(canvas, ranked, existing, setter, colors, label) {
      const labels   = ranked.map(p => p.name.split(' ').slice(-1)[0]);
      const data     = ranked.map(p => p.customScore);
      const datasetLabel = label || this.statName || 'My Stat';

      if (existing) {
        existing.config.type = 'bar';
        existing.data.labels = labels;
        existing.data.datasets[0].data = data;
        existing.data.datasets[0].label = datasetLabel;
        existing.data.datasets[0].backgroundColor = colors.slice(0, data.length);
        existing.update('active');
        return;
      }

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

    _renderRadar(canvas, ranked, existing, setter, weights, which) {
      const activeStats = this.stats201.filter(s => (weights[s] || 0) > 0);
      const statLabels  = activeStats.map(s => this.statShort(s));
      const palette     = ['#4f46e5','#d97706','#10b981','#ef4444','#f59e0b','#06b6d4','#8b5cf6','#ec4899'];

      const datasets = ranked.map((p, i) => ({
        label: p.name.split(' ').slice(-1)[0],
        data: activeStats.map(s => {
          const vals = this.sport.players.map(pl => pl[s]);
          const min = Math.min(...vals), max = Math.max(...vals);
          if (max === min) return 50;
          const dir = this.sport.statMeta[s].direction;
          return dir === +1
            ? Math.round((p[s] - min) / (max - min) * 100)
            : Math.round((max - p[s]) / (max - min) * 100);
        }),
        backgroundColor: palette[i % palette.length] + '22',
        borderColor:     palette[i % palette.length],
        borderWidth: 2, pointRadius: 4,
      }));

      if (existing) {
        existing.config.type = 'radar';
        existing.data.labels   = statLabels;
        existing.data.datasets = datasets;
        existing.update('active');
        return;
      }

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
              pointLabels: { font: { family: 'Nunito', weight: '700', size: 12 } },
            },
          },
          plugins: { legend: { labels: { font: { family: 'Nunito' } } } },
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
