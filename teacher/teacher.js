// ─── Teacher Collector View ─────────────────────────────────────────────────
// Alpine.js data component for the teacher dashboard.
// No server needed — teacher pastes student share links, this parses them.

function teacherDashboard() {
  return {
    // ── State ──────────────────────────────────────────────────────────────
    rawLinks: '',
    students: [],        // parsed student records
    error: '',
    activeTab: 'table',  // 'table' | 'diversity' | 'picks'
    chartDiversity: null,
    chartPicks: null,

    // ── Parse student share links ──────────────────────────────────────────
    parseLinks() {
      this.error = '';
      this.students = [];

      const lines = this.rawLinks
        .split('\n')
        .map(l => l.trim())
        .filter(l => l.length > 0);

      if (lines.length === 0) {
        this.error = 'Paste at least one share link.';
        return;
      }
      if (lines.length > 30) {
        this.error = 'Maximum 30 links at a time.';
        return;
      }

      const parsed = [];
      for (const line of lines) {
        const student = this._parseLine(line);
        if (student) parsed.push(student);
      }

      if (parsed.length === 0) {
        this.error = 'No valid share links found. Make sure students used the "Copy Share Link" button in Analytics Lab.';
        return;
      }

      this.students = parsed;
      this.$nextTick(() => {
        this._renderDiversityChart();
        this._renderPicksChart();
      });
    },

    _parseLine(line) {
      try {
        // Extract hash fragment: anything after '#'
        const hashIdx = line.indexOf('#');
        if (hashIdx === -1) return null;
        const hash = line.slice(hashIdx + 1);
        if (!hash) return null;

        const decoded = atob(hash);
        const state = JSON.parse(decoded);

        // Validate required fields
        if (!state.sportId) return null;

        const sportLabel = this._sportLabel(state.sportId, state.positionGroupId);
        const diversity = state.diversityScore != null ? state.diversityScore : this._computeDiversity(state.weights);

        return {
          studentName:     state.studentName || 'Unknown',
          statName:        state.statName    || '(unnamed)',
          sportId:         state.sportId,
          positionGroupId: state.positionGroupId || null,
          sportLabel,
          leader:          state.leaderName  || '—',
          weights:         state.weights     || {},
          normMethod:      state.normMethod  || 'percentile',
          diversityScore:  Math.round((diversity || 0) * 100) / 100,
          cerClaim:        state.cerClaim    || '',
          cerEvidence:     state.cerEvidence || '',
          cerReasoning:    state.cerReasoning|| '',
          rawState:        state,
        };
      } catch (e) {
        return null;
      }
    },

    _sportLabel(sportId, pgId) {
      const labels = {
        nba: 'NBA',
        nfl: 'NFL',
        mlb: 'MLB',
      };
      const pgLabels = {
        qb:      'NFL QB',
        wr:      'NFL WR/TE',
        hitter:  'MLB Hitter',
        pitcher: 'MLB Pitcher',
        guard:   'NBA Guard',
        wing:    'NBA Wing',
        big:     'NBA Big',
        all:     'NBA',
      };
      if (pgId && pgLabels[pgId]) return pgLabels[pgId];
      return labels[sportId] || sportId;
    },

    // Recompute diversity if not stored (fallback)
    _computeDiversity(weights) {
      if (!weights) return 0;
      const vals = Object.values(weights).filter(v => v > 0);
      if (vals.length === 0) return 0;
      const total = vals.reduce((a, b) => a + b, 0);
      if (total === 0) return 0;
      const n = vals.length;
      const norm = vals.map(v => v / total);
      const eq = 1 / n;
      const dist = Math.sqrt(norm.reduce((s, v) => s + (v - eq) ** 2, 0));
      const maxDist = Math.sqrt((1 - eq) ** 2 + (n - 1) * eq ** 2);
      return maxDist === 0 ? 0 : Math.round(dist / maxDist * 100) / 100;
    },

    // ── Computed stats ─────────────────────────────────────────────────────
    get classStats() {
      if (this.students.length === 0) return null;
      const scores = this.students.map(s => s.diversityScore);
      const avg = scores.reduce((a, b) => a + b, 0) / scores.length;
      const min = Math.min(...scores);
      const max = Math.max(...scores);
      return { count: this.students.length, avg: avg.toFixed(2), min: min.toFixed(2), max: max.toFixed(2) };
    },

    get topPicks() {
      if (this.students.length === 0) return [];
      const counts = {};
      for (const s of this.students) {
        const key = s.leader;
        counts[key] = (counts[key] || 0) + 1;
      }
      return Object.entries(counts)
        .sort((a, b) => b[1] - a[1])
        .map(([name, count]) => ({ name, count, pct: Math.round(count / this.students.length * 100) }));
    },

    diversityLabel(score) {
      if (score < 0.2) return { text: 'Balanced',     color: '#16a34a' };
      if (score < 0.5) return { text: 'Focused',      color: '#ca8a04' };
      if (score < 0.8) return { text: 'Specialized',  color: '#ea580c' };
      return               { text: 'Extreme',          color: '#dc2626' };
    },

    weightsText(weights) {
      if (!weights) return '—';
      return Object.entries(weights)
        .filter(([, v]) => v > 0)
        .sort((a, b) => b[1] - a[1])
        .slice(0, 4)
        .map(([k, v]) => `${k.toUpperCase()} ${v}%`)
        .join(' · ') || '—';
    },

    // ── Diversity histogram chart ──────────────────────────────────────────
    _renderDiversityChart() {
      const canvas = document.getElementById('chartDiversity');
      if (!canvas || this.students.length === 0) return;

      // Bin into 5 buckets: 0–0.2, 0.2–0.4, 0.4–0.6, 0.6–0.8, 0.8–1.0
      const bins = [0, 0, 0, 0, 0];
      for (const s of this.students) {
        const idx = Math.min(4, Math.floor(s.diversityScore / 0.2));
        bins[idx]++;
      }

      const labels = ['Balanced\n0–0.2', 'Focused\n0.2–0.4', 'Specialized\n0.4–0.6', 'Heavy\n0.6–0.8', 'Extreme\n0.8–1.0'];
      const colors = ['#16a34a', '#84cc16', '#ca8a04', '#ea580c', '#dc2626'];

      if (this.chartDiversity) this.chartDiversity.destroy();
      this.chartDiversity = new Chart(canvas, {
        type: 'bar',
        data: {
          labels,
          datasets: [{
            label: 'Number of Students',
            data: bins,
            backgroundColor: colors,
            borderRadius: 6,
          }],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            title: { display: true, text: 'Formula Diversity Distribution', font: { family: 'Nunito', size: 14, weight: '800' } },
          },
          scales: {
            y: { beginAtZero: true, ticks: { stepSize: 1, font: { family: 'Nunito' } } },
            x: { ticks: { font: { family: 'Nunito', size: 11 } } },
          },
        },
      });
    },

    // ── #1 pick pie chart ──────────────────────────────────────────────────
    _renderPicksChart() {
      const canvas = document.getElementById('chartPicks');
      if (!canvas || this.students.length === 0) return;

      const picks = this.topPicks.slice(0, 8);
      const labels = picks.map(p => p.name);
      const data   = picks.map(p => p.count);
      const colors = [
        '#4f46e5','#7c3aed','#2563eb','#0891b2','#059669',
        '#d97706','#dc2626','#db2777',
      ];

      if (this.chartPicks) this.chartPicks.destroy();
      this.chartPicks = new Chart(canvas, {
        type: 'doughnut',
        data: {
          labels,
          datasets: [{
            data,
            backgroundColor: colors.slice(0, picks.length),
            borderWidth: 2,
            borderColor: '#fff',
          }],
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { position: 'right', labels: { font: { family: 'Nunito', weight: '700' }, padding: 14 } },
            title: { display: true, text: 'Who Classes Picked as #1', font: { family: 'Nunito', size: 14, weight: '800' } },
          },
        },
      });
    },

    switchTab(tab) {
      this.activeTab = tab;
      if (tab === 'diversity') this.$nextTick(() => this._renderDiversityChart());
      if (tab === 'picks')    this.$nextTick(() => this._renderPicksChart());
    },

    clearAll() {
      this.rawLinks = '';
      this.students = [];
      this.error = '';
      if (this.chartDiversity) { this.chartDiversity.destroy(); this.chartDiversity = null; }
      if (this.chartPicks)     { this.chartPicks.destroy();     this.chartPicks = null; }
    },

    copyCSV() {
      if (this.students.length === 0) return;
      const header = 'Student,Stat Name,Sport,#1 Pick,Diversity Score,Top Weights,Norm Method';
      const rows = this.students.map(s =>
        [
          `"${s.studentName}"`,
          `"${s.statName}"`,
          `"${s.sportLabel}"`,
          `"${s.leader}"`,
          s.diversityScore,
          `"${this.weightsText(s.weights)}"`,
          s.normMethod,
        ].join(',')
      );
      const csv = [header, ...rows].join('\n');
      navigator.clipboard.writeText(csv).catch(() => {});
    },
  };
}
