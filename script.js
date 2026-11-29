'use strict';
const results = JSON.parse(document.getElementById('results-data').textContent);
const selection = { model: 'qwen', metric: 'auroc' };
const modelNames = { qwen: 'Qwen3-VL-8B + SFT (VE-tuned)', medgemma: 'MedGemma-4B' };
const metricNames = { auroc: 'AUROC', balacc: 'balanced accuracy' };
function renderResults() {
  const tbody = document.querySelector('#results-table tbody');
  tbody.replaceChildren(...results[selection.model].map(row => {
    const tr = document.createElement('tr');
    const th = document.createElement('th');
    th.scope = 'row'; th.textContent = row.method;
    if (row.method === 'Ranking-PE') {
      const badge = document.createElement('span'); badge.className = 'ours-tag'; badge.textContent = 'Ours'; th.append(badge);
    }
    tr.append(th);
    row[selection.metric].forEach((value, i) => {
      const td = document.createElement('td'); td.textContent = value.toFixed(1);
      if (i === 3) td.className = 'avg';
      tr.append(td);
    });
    return tr;
  }));
  const label = `${modelNames[selection.model]} · Test ${metricNames[selection.metric]} (%)`;
  document.getElementById('results-caption').textContent = label;
  document.getElementById('result-status').textContent = `Showing ${label}.`;
  renderAverageChart();
}
document.querySelectorAll('[data-model], [data-metric]').forEach(button => {
  button.addEventListener('click', () => {
    const kind = button.hasAttribute('data-model') ? 'model' : 'metric';
    selection[kind] = button.dataset[kind];
    document.querySelectorAll(`[data-${kind}]`).forEach(other => other.setAttribute('aria-pressed', String(other === button)));
    renderResults();
  });
});
document.getElementById('copy-citation').addEventListener('click', async () => {
  const code = document.getElementById('bibtex');
  const status = document.getElementById('copy-status');
  try {
    await navigator.clipboard.writeText(code.textContent);
    status.textContent = 'Citation copied.';
  } catch {
    const range = document.createRange(); range.selectNodeContents(code);
    const selection = window.getSelection(); selection.removeAllRanges(); selection.addRange(range);
    status.textContent = 'Citation selected. Press Ctrl+C or Command+C to copy.';
  }
});

// Keep the animated view tied to the same published values as the table.
function renderAverageChart() {
  const chart = document.getElementById('average-chart');
  const bars = document.getElementById('average-chart-bars');
  document.getElementById('average-chart-title').textContent =
    `${modelNames[selection.model]} · Average test ${metricNames[selection.metric]} (%)`;
  if (!bars.children.length) {
    results[selection.model].forEach((row, index) => {
      const item = document.createElement('div');
      item.className = 'average-chart-row' + (row.method === 'Ranking-PE' ? ' chart-ours' : '');
      const name = document.createElement('span');
      name.className = 'chart-method'; name.textContent = row.method;
      const track = document.createElement('div'); track.className = 'chart-track';
      track.setAttribute('aria-hidden', 'true');
      const fill = document.createElement('span');
      fill.style.setProperty('--enter-delay', `${index * 65}ms`);
      track.append(fill);
      const value = document.createElement('span'); value.className = 'chart-value';
      item.append(name, track, value); bars.append(item);
    });
  }
  const baseline = results[selection.model].find(row => row.method === 'Accuracy-PE')[selection.metric][3];
  const deltas = results[selection.model].map(row => Math.round((row[selection.metric][3] - baseline) * 10) / 10);
  // Use the tightest 5-pp bounds that include zero and every reported change.
  const axisMin = Math.floor(Math.min(0, ...deltas) / 5) * 5;
  const axisMax = Math.max(axisMin + 5, Math.ceil(Math.max(0, ...deltas) / 5) * 5);
  const axisSpan = axisMax - axisMin;
  chart.style.setProperty('--zero-position', `${-axisMin / axisSpan * 100}%`);
  chart.style.setProperty('--tick-step', `${5 / axisSpan * 100}%`);
  const ticks = [];
  for (let tick = axisMin; tick <= axisMax; tick += 5) {
    const label = document.createElement('span');
    label.textContent = tick > 0 ? `+${tick}` : String(tick);
    label.style.left = `${(tick - axisMin) / axisSpan * 100}%`;
    ticks.push(label);
  }
  chart.querySelector('.chart-axis').replaceChildren(...ticks);
  results[selection.model].forEach((row, index) => {
    const value = row[selection.metric][3];
    const delta = Math.round((value - baseline) * 10) / 10;
    const item = bars.children[index];
    item.querySelector('.chart-track span').style.setProperty('--bar-scale', delta / axisSpan);
    item.classList.toggle('chart-negative', delta < 0);
    const change = row.method === 'Accuracy-PE' ? 'reference' : `${delta > 0 ? '+' : ''}${delta.toFixed(1)} pp`;
    item.querySelector('.chart-value').textContent = `${value.toFixed(1)} (${change})`;
  });
  chart.hidden = false;
}
renderResults();

// Match the gentle chart entrances on MoSE3, without hiding content if motion
// is disabled or the observer API is unavailable.
const motionPreference = window.matchMedia('(prefers-reduced-motion: reduce)');
if (!motionPreference.matches && 'IntersectionObserver' in window) {
  const entrances = document.querySelectorAll(
    '.section-heading, .paper-figure, .method-steps article, .result-highlights, .scope'
  );
  entrances.forEach((element, index) => {
    element.classList.add('motion-entrance');
    element.style.setProperty('--enter-delay', `${(index % 3) * 60}ms`);
  });
  document.querySelectorAll('.ablation-bars .bar-track span').forEach((bar, index) => {
    bar.style.setProperty('--enter-delay', `${index * 80}ms`);
  });
  const observer = new IntersectionObserver((entries, currentObserver) => {
    entries.forEach(entry => {
      if (entry.isIntersecting) {
        entry.target.classList.add('is-visible');
        currentObserver.unobserve(entry.target);
      }
    });
  }, { threshold: 0.12 });
  [...entrances, document.getElementById('average-chart'),
    document.querySelector('.ablation-bars')].forEach(element => observer.observe(element));
  document.documentElement.classList.add('motion-ready');
}
