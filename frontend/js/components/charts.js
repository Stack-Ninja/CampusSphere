/**
 * CampusSphere AI — Interactive Visual Charting Engine
 * Supports Chart.js with high-contrast SVG vector fallback.
 */
const Charts = {
  activeInstances: {},

  // Smooth Count-Up Animation for Stat Numbers
  animateCounters() {
    const counters = document.querySelectorAll('[data-counter]');
    counters.forEach(el => {
      const rawTarget = el.getAttribute('data-counter');
      const target = parseFloat(rawTarget);
      if (isNaN(target)) return;

      const isPct = el.getAttribute('data-counter-suffix') === '%' || rawTarget.includes('%');
      const duration = 900;
      const startTime = performance.now();

      function update(currentTime) {
        const elapsed = currentTime - startTime;
        const progress = Math.min(elapsed / duration, 1);
        // Easing out cubic
        const easeOut = 1 - Math.pow(1 - progress, 3);
        const currentVal = Math.round(target * easeOut * 10) / 10;

        if (target % 1 === 0) {
          el.innerText = `${Math.round(currentVal)}${isPct ? '%' : ''}`;
        } else {
          el.innerText = `${currentVal.toFixed(1)}${isPct ? '%' : ''}`;
        }

        if (progress < 1) {
          requestAnimationFrame(update);
        } else {
          el.innerText = `${target}${isPct ? '%' : ''}`;
        }
      }

      requestAnimationFrame(update);
    });
  },

  // 1. Department Student Distribution Chart
  renderDepartmentDistribution(canvasId, deptData) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;

    if (this.activeInstances[canvasId]) {
      this.activeInstances[canvasId].destroy();
      delete this.activeInstances[canvasId];
    }

    const labels = deptData.map(d => d.department_code || d.department_name);
    const data = deptData.map(d => d.students_count || 0);

    if (window.Chart) {
      const ctx = canvas.getContext('2d');
      this.activeInstances[canvasId] = new Chart(ctx, {
        type: 'bar',
        data: {
          labels,
          datasets: [{
            label: 'Enrolled Students',
            data,
            backgroundColor: [
              'rgba(53, 106, 230, 0.85)',
              'rgba(32, 38, 49, 0.85)',
              'rgba(82, 130, 240, 0.85)',
              'rgba(22, 132, 91, 0.85)',
              'rgba(199, 131, 25, 0.85)'
            ],
            borderColor: [
              '#356AE6',
              '#202631',
              '#5282F0',
              '#16845B',
              '#C78319'
            ],
            borderWidth: 1.5,
            borderRadius: 6,
            maxBarThickness: 40
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: { display: false },
            tooltip: {
              backgroundColor: '#202631',
              titleFont: { family: 'Inter', size: 13, weight: 600 },
              bodyFont: { family: 'Inter', size: 12 },
              padding: 10,
              cornerRadius: 6
            }
          },
          scales: {
            y: {
              beginAtZero: true,
              ticks: { precision: 0, font: { family: 'Inter', size: 11 }, color: '#64748B' },
              grid: { color: '#EDF2F7' }
            },
            x: {
              ticks: { font: { family: 'Inter', size: 11, weight: 600 }, color: '#202631' },
              grid: { display: false }
            }
          }
        }
      });
    } else {
      // SVG Fallback
      this.renderSvgBarChart(canvas.parentElement, labels, data);
    }
  },

  // 2. Year-wise Enrollment Doughnut
  renderYearDistribution(canvasId, yearData) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;

    if (this.activeInstances[canvasId]) {
      this.activeInstances[canvasId].destroy();
      delete this.activeInstances[canvasId];
    }

    const labels = yearData.map(y => y.year);
    const data = yearData.map(y => y.students_count);

    if (window.Chart) {
      const ctx = canvas.getContext('2d');
      this.activeInstances[canvasId] = new Chart(ctx, {
        type: 'doughnut',
        data: {
          labels,
          datasets: [{
            data,
            backgroundColor: [
              '#356AE6',
              '#202631',
              '#5282F0',
              '#64748B'
            ],
            hoverOffset: 4,
            borderWidth: 2,
            borderColor: '#ffffff'
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          plugins: {
            legend: {
              position: 'bottom',
              labels: {
                boxWidth: 12,
                font: { family: 'Inter', size: 11, weight: 500 },
                color: '#64748B',
                padding: 14
              }
            },
            tooltip: {
              backgroundColor: '#202631',
              padding: 10,
              cornerRadius: 6
            }
          },
          cutout: '68%'
        }
      });
    } else {
      this.renderSvgDoughnut(canvas.parentElement, labels, data);
    }
  },

  // 3. Submission Funnel / Status Bar
  renderSubmissionAnalytics(canvasId, funnelData) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;

    if (this.activeInstances[canvasId]) {
      this.activeInstances[canvasId].destroy();
      delete this.activeInstances[canvasId];
    }

    const labels = ['Submitted Work', 'Graded & Reviewed', 'Pending Review'];
    const data = [
      funnelData.total_submissions || 0,
      funnelData.graded || 0,
      funnelData.pending_review || 0
    ];

    if (window.Chart) {
      const ctx = canvas.getContext('2d');
      this.activeInstances[canvasId] = new Chart(ctx, {
        type: 'bar',
        data: {
          labels,
          datasets: [{
            data,
            backgroundColor: ['#356AE6', '#16845B', '#C78319'],
            borderRadius: 6,
            maxBarThickness: 34
          }]
        },
        options: {
          indexAxis: 'y',
          responsive: true,
          maintainAspectRatio: false,
          plugins: { legend: { display: false } },
          scales: {
            x: { beginAtZero: true, ticks: { precision: 0 }, grid: { color: '#EDF2F7' } },
            y: { grid: { display: false }, ticks: { font: { weight: 600, size: 11 } } }
          }
        }
      });
    }
  },

  // SVG Fallback for Bar Chart if Chart.js is not loaded
  renderSvgBarChart(container, labels, data) {
    const max = Math.max(...data, 1);
    const barsHtml = data.map((val, idx) => {
      const heightPct = Math.round((val / max) * 100);
      return `
        <div style="flex: 1; display: flex; flex-direction: column; align-items: center; gap: 8px">
          <div style="font-size: 0.75rem; font-weight: 700; color: #202631">${val}</div>
          <div style="width: 100%; max-width: 38px; height: 120px; background: #EDF2F7; border-radius: 6px; display: flex; align-items: flex-end; overflow: hidden">
            <div style="width: 100%; height: ${heightPct}%; background: linear-gradient(180deg, #356AE6 0%, #202631 100%); border-radius: 6px 6px 0 0; transition: height 0.6s ease"></div>
          </div>
          <div style="font-size: 0.72rem; font-weight: 600; color: #64748B; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; max-width: 60px">
            ${labels[idx]}
          </div>
        </div>
      `;
    }).join('');

    container.innerHTML = `
      <div style="display: flex; align-items: flex-end; gap: 12px; height: 180px; padding: 10px 0">
        ${barsHtml}
      </div>
    `;
  },

  renderSvgDoughnut(container, labels, data) {
    const total = data.reduce((a, b) => a + b, 0) || 1;
    container.innerHTML = `
      <div style="padding: 16px 0; display: flex; flex-direction: column; gap: 10px">
        ${labels.map((lbl, idx) => {
          const val = data[idx];
          const pct = Math.round((val / total) * 100);
          return `
            <div>
              <div style="display: flex; justify-content: space-between; font-size: 0.8rem; margin-bottom: 4px">
                <span style="font-weight: 600; color: #202631">${lbl}</span>
                <span style="font-weight: 700; color: #356AE6">${val} (${pct}%)</span>
              </div>
              <div style="height: 8px; width: 100%; background: #EDF2F7; border-radius: 999px; overflow: hidden">
                <div style="height: 100%; width: ${pct}%; background: #356AE6; border-radius: 999px"></div>
              </div>
            </div>
          `;
        }).join('')}
      </div>
    `;
  }
};
