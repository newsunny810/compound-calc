'use strict';

/* ─────────────────────────────────────────────
   UTILS
───────────────────────────────────────────── */

function fmt(n) {
  if (!isFinite(n) || n === null) return '—';
  return Math.round(n).toLocaleString('zh-TW');
}

function fmtShort(n) {
  if (!isFinite(n)) return '—';
  if (n >= 1e8)  return (n / 1e8).toFixed(1) + '億';
  if (n >= 1e4)  return Math.round(n / 1e4).toLocaleString() + '萬';
  return Math.round(n).toLocaleString();
}

function toChinese(n) {
  n = Math.round(n);
  if (n >= 1e8) return (n / 1e8).toFixed(1) + '億元';
  if (n >= 1e7) return (n / 1e7).toFixed(1) + '千萬元';
  if (n >= 1e4) return (n / 1e4).toFixed(0) + '萬元';
  return n.toLocaleString() + '元';
}

function calcMonthly(FV, PV, annualRate, years) {
  const r = annualRate / 100 / 12;
  const n = years * 12;
  const factor = Math.pow(1 + r, n);
  const growthPV = PV * factor;
  if (r === 0) return (FV - growthPV) / n;
  return (FV - growthPV) * r / (factor - 1);
}

function buildYearlyData(pmt, r, n, init, goal) {
  const years = n / 12;
  const rows = [];
  let balance = init;
  let totalDeposit = init;

  for (let y = 1; y <= years; y++) {
    for (let m = 0; m < 12; m++) {
      balance = balance * (1 + r) + pmt;
    }
    totalDeposit += pmt * 12;
    rows.push({
      year: y,
      deposit: totalDeposit,
      interest: Math.max(0, balance - totalDeposit),
      balance,
      pct: Math.min(100, Math.round(balance / goal * 100))
    });
  }
  return rows;
}

function showToast(msg) {
  const t = document.getElementById('toast');
  t.textContent = msg;
  t.classList.add('show');
  setTimeout(() => t.classList.remove('show'), 2800);
}

/* ─────────────────────────────────────────────
   NAV TABS
───────────────────────────────────────────── */

document.querySelectorAll('.nav-tab').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.nav-tab').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('.tab-panel').forEach(p => p.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById('tab-' + btn.dataset.tab).classList.add('active');
  });
});

/* ─────────────────────────────────────────────
   SINGLE CALCULATOR
───────────────────────────────────────────── */

let state = { goal: 10000000, rate: 6, years: 20, init: 0, infl: 2, inflOn: false };
let growthChart = null;

// Goal input
const goalInput = document.getElementById('goalInput');
goalInput.addEventListener('input', () => {
  const raw = goalInput.value.replace(/[^0-9]/g, '');
  state.goal = parseFloat(raw) || 0;
  goalInput.value = raw ? parseInt(raw).toLocaleString('zh-TW') : '';
  document.getElementById('goalReading').textContent = '目標：' + toChinese(state.goal) + '整';
  document.querySelectorAll('.preset').forEach(b => {
    b.classList.toggle('active', parseInt(b.dataset.v) === state.goal);
  });
  calculate();
});

// Preset buttons
document.querySelectorAll('.preset').forEach(btn => {
  btn.addEventListener('click', () => {
    state.goal = parseInt(btn.dataset.v);
    goalInput.value = state.goal.toLocaleString('zh-TW');
    document.getElementById('goalReading').textContent = '目標：' + toChinese(state.goal) + '整';
    document.querySelectorAll('.preset').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    calculate();
  });
});

// Rate slider
const rateSlider = document.getElementById('rateSlider');
rateSlider.addEventListener('input', () => {
  state.rate = parseFloat(rateSlider.value);
  document.getElementById('rateDisp').innerHTML = state.rate.toFixed(1) + '<small>%</small>';
  document.querySelectorAll('.qbtn').forEach(b => b.classList.remove('active'));
  calculate();
});

// Rate quick buttons
document.querySelectorAll('.qbtn').forEach(btn => {
  btn.addEventListener('click', () => {
    state.rate = parseFloat(btn.dataset.r);
    rateSlider.value = state.rate;
    document.getElementById('rateDisp').innerHTML = state.rate.toFixed(1) + '<small>%</small>';
    document.querySelectorAll('.qbtn').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    calculate();
  });
});

// Years slider
document.getElementById('yearsSlider').addEventListener('input', function () {
  state.years = parseInt(this.value);
  document.getElementById('yearsDisp').innerHTML = state.years + '<small>年</small>';
  calculate();
});

// Init slider
document.getElementById('initSlider').addEventListener('input', function () {
  state.init = parseInt(this.value) * 10000;
  document.getElementById('initDisp').innerHTML = parseInt(this.value) + '<small>萬</small>';
  calculate();
});

// Inflation toggle
document.getElementById('inflToggle').addEventListener('change', function () {
  state.inflOn = this.checked;
  const sub = document.getElementById('inflSub');
  sub.classList.toggle('visible', state.inflOn);
  calculate();
});

document.getElementById('inflSlider').addEventListener('input', function () {
  state.infl = parseFloat(this.value);
  document.getElementById('inflDisp').textContent = state.infl.toFixed(1) + '%';
  calculate();
});

/* ---- Main calculate ---- */
function calculate() {
  const { goal, rate, years, init, infl, inflOn } = state;
  const r = rate / 100 / 12;
  const n = years * 12;
  const factor = Math.pow(1 + r, n);

  // Inflation-adjusted goal
  const realGoal = inflOn ? goal * Math.pow(1 + infl / 100, years) : goal;

  const growthPV = init * factor;

  if (growthPV >= realGoal) {
    document.getElementById('monthlyResult').textContent = '0';
    document.getElementById('dailyResult').textContent = '0';
    document.getElementById('inflMessage').textContent = '初始本金複利已足夠達標 ✓';
    renderBreakdown(init, init * factor - init, init * factor, realGoal);
    renderChart(buildYearlyData(0, r, n, init, realGoal), realGoal);
    renderTable(buildYearlyData(0, r, n, init, realGoal), realGoal);
    return;
  }

  const pmt = calcMonthly(realGoal, init, rate, years);

  document.getElementById('monthlyResult').textContent = fmt(pmt);
  document.getElementById('dailyResult').textContent = fmt(pmt / 30);

  if (inflOn) {
    document.getElementById('inflMessage').textContent =
      `通膨後目標：${toChinese(realGoal)}（${infl}%/年）`;
  } else {
    document.getElementById('inflMessage').textContent = '';
  }

  const totalP = pmt * n + init;
  const totalFV = realGoal;
  const totalI  = totalFV - totalP;

  renderBreakdown(totalP, Math.max(0, totalI), totalFV, realGoal);

  const rows = buildYearlyData(pmt, r, n, init, realGoal);
  renderChart(rows, realGoal);
  renderTable(rows, realGoal);
}

function renderBreakdown(principal, interest, total, goal) {
  document.getElementById('bPrincipal').textContent = '$' + fmtShort(principal);
  document.getElementById('bInterest').textContent  = '$' + fmtShort(interest);
  document.getElementById('bTotal').textContent     = '$' + fmtShort(total);

  const pPct = total > 0 ? Math.round(principal / total * 100) : 50;
  const iPct = 100 - pPct;

  document.getElementById('bPrincipalPct').textContent = pPct + '%';
  document.getElementById('bInterestPct').textContent  = iPct + '%';
  document.getElementById('sbPrincipal').style.width   = pPct + '%';
  document.getElementById('sbInterest').style.width    = iPct + '%';
  document.getElementById('sbPPct').textContent        = pPct + '%';
  document.getElementById('sbIPct').textContent        = iPct + '%';
}

/* ---- Chart ---- */
function renderChart(rows, goal) {
  const labels   = rows.map(r => '第' + r.year + '年');
  const deposits  = rows.map(r => Math.round(r.deposit));
  const balances  = rows.map(r => Math.round(r.balance));
  const goalLine  = rows.map(() => Math.round(goal));

  const ctx = document.getElementById('growthChart').getContext('2d');
  if (growthChart) growthChart.destroy();

  growthChart = new Chart(ctx, {
    type: 'line',
    data: {
      labels,
      datasets: [
        {
          label: '期末總值',
          data: balances,
          borderColor: '#c9a84c',
          backgroundColor: 'rgba(201,168,76,0.06)',
          borderWidth: 2,
          fill: true,
          tension: 0.35,
          pointRadius: rows.length > 20 ? 0 : 3,
          pointHoverRadius: 5,
          pointBackgroundColor: '#c9a84c',
        },
        {
          label: '累積本金',
          data: deposits,
          borderColor: '#5aad7a',
          backgroundColor: 'rgba(90,173,122,0.05)',
          borderWidth: 1.5,
          borderDash: [4, 4],
          fill: true,
          tension: 0.35,
          pointRadius: 0,
          pointHoverRadius: 4,
          pointBackgroundColor: '#5aad7a',
        },
        {
          label: '目標',
          data: goalLine,
          borderColor: 'rgba(224,92,74,0.5)',
          borderWidth: 1,
          borderDash: [6, 4],
          fill: false,
          tension: 0,
          pointRadius: 0,
          pointHoverRadius: 0,
        }
      ]
    },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          labels: {
            color: 'rgba(240,235,224,0.4)',
            font: { family: 'DM Mono', size: 11 },
            boxWidth: 20,
            padding: 16,
          }
        },
        tooltip: {
          backgroundColor: '#1a1712',
          borderColor: 'rgba(201,168,76,0.2)',
          borderWidth: 1,
          titleColor: 'rgba(240,235,224,0.6)',
          bodyColor: '#f0ebe0',
          titleFont: { family: 'DM Mono', size: 11 },
          bodyFont: { family: 'DM Mono', size: 13 },
          padding: 12,
          callbacks: {
            label: ctx => ' ' + ctx.dataset.label + '：$' + ctx.parsed.y.toLocaleString('zh-TW')
          }
        }
      },
      scales: {
        x: {
          ticks: {
            color: 'rgba(240,235,224,0.25)',
            font: { family: 'DM Mono', size: 10 },
            maxTicksLimit: 10,
          },
          grid: { color: 'rgba(255,255,255,0.04)' }
        },
        y: {
          ticks: {
            color: 'rgba(240,235,224,0.25)',
            font: { family: 'DM Mono', size: 10 },
            callback: v => '$' + fmtShort(v),
            maxTicksLimit: 6,
          },
          grid: { color: 'rgba(255,255,255,0.04)' }
        }
      }
    }
  });
}

/* ---- Table ---- */
function renderTable(rows, goal) {
  const tbody = document.getElementById('yearBody');
  tbody.innerHTML = rows.map(row => {
    const milestone = (row.year % 5 === 0 || row.year === rows.length || row.year === 1);
    return `<tr class="${milestone ? 'milestone' : ''}">
      <td>第 ${row.year} 年</td>
      <td>$${fmtShort(row.deposit)}</td>
      <td>$${fmtShort(row.interest)}</td>
      <td>$${fmtShort(row.balance)}</td>
      <td class="progress-cell">
        <div class="pct-text">${row.pct}%</div>
        <div class="mini-prog"><div class="mini-prog-fill" style="width:${row.pct}%"></div></div>
      </td>
    </tr>`;
  }).join('');
}

/* ─────────────────────────────────────────────
   COMPARE TAB
───────────────────────────────────────────── */

const COLORS = ['#5aad7a', '#c9a84c', '#e05c4a'];
const COLOR_CLASSES = ['color-a', 'color-b', 'color-c'];
const TAG_CLASSES = ['tag-a', 'tag-b', 'tag-c'];
const LABELS = ['情境 A', '情境 B', '情境 C'];
const DEFAULTS = [
  { goal: 10000000, rate: 6, years: 20, init: 0 },
  { goal: 10000000, rate: 8, years: 15, init: 500000 },
  { goal: 10000000, rate: 10, years: 10, init: 1000000 },
];

let compareChart = null;

function buildCompareScenarios() {
  const container = document.getElementById('compareScenarios');
  container.innerHTML = '';

  DEFAULTS.forEach((def, i) => {
    const card = document.createElement('div');
    card.className = 'scenario-card';
    card.id = `sc-${i}`;
    card.innerHTML = `
      <div class="scenario-tag ${TAG_CLASSES[i]}">${LABELS[i]}</div>
      <div class="sc-field">
        <div class="sc-label">目標金額</div>
        <div class="sc-input-row">
          <input class="sc-input" data-sc="${i}" data-field="goal" type="text" inputmode="numeric" value="${def.goal.toLocaleString('zh-TW')}">
          <span class="sc-unit">元</span>
        </div>
      </div>
      <div class="sc-field">
        <div class="sc-label">年化報酬率</div>
        <div class="sc-input-row">
          <input class="sc-input" data-sc="${i}" data-field="rate" type="number" min="0.1" max="30" step="0.5" value="${def.rate}">
          <span class="sc-unit">%</span>
        </div>
      </div>
      <div class="sc-field">
        <div class="sc-label">投資年數</div>
        <div class="sc-input-row">
          <input class="sc-input" data-sc="${i}" data-field="years" type="number" min="1" max="40" step="1" value="${def.years}">
          <span class="sc-unit">年</span>
        </div>
      </div>
      <div class="sc-field">
        <div class="sc-label">初始本金</div>
        <div class="sc-input-row">
          <input class="sc-input" data-sc="${i}" data-field="init" type="text" inputmode="numeric" value="${def.init.toLocaleString('zh-TW')}">
          <span class="sc-unit">元</span>
        </div>
      </div>
      <div class="sc-result">
        <div class="sc-result-label">每月需存入</div>
        <div class="sc-result-val ${COLOR_CLASSES[i]}" id="sc-result-${i}">計算中</div>
      </div>`;
    container.appendChild(card);
  });

  // Add run button
  const runRow = document.createElement('div');
  runRow.className = 'compare-run-row';
  runRow.innerHTML = `<button class="run-btn" id="runCompareBtn">產生比較圖表</button>`;
  container.insertAdjacentElement('afterend', runRow);

  // Wire inputs
  container.querySelectorAll('.sc-input').forEach(inp => {
    inp.addEventListener('input', () => {
      calcCompareInstant();
    });
  });

  // Wire run btn
  document.getElementById('runCompareBtn').addEventListener('click', runCompare);

  calcCompareInstant();
}

function getScenarioValues() {
  return DEFAULTS.map((_, i) => {
    const card = document.getElementById(`sc-${i}`);
    const get = field => {
      const inp = card.querySelector(`[data-field="${field}"]`);
      if (!inp) return 0;
      const raw = inp.value.replace(/[^0-9.]/g, '');
      return parseFloat(raw) || 0;
    };
    return {
      goal: get('goal'),
      rate: get('rate'),
      years: get('years'),
      init: get('init'),
    };
  });
}

function calcCompareInstant() {
  const scenarios = getScenarioValues();
  scenarios.forEach((sc, i) => {
    const { goal, rate, years, init } = sc;
    if (!goal || !rate || !years) {
      document.getElementById(`sc-result-${i}`).textContent = '—';
      return;
    }
    const pmt = calcMonthly(goal, init, rate, years);
    const el = document.getElementById(`sc-result-${i}`);
    if (pmt < 0 || !isFinite(pmt)) {
      el.textContent = '不需定存';
    } else {
      el.textContent = '$' + fmt(pmt) + ' / 月';
    }
  });
}

function runCompare() {
  const scenarios = getScenarioValues();
  const resultsDiv = document.getElementById('compareResults');
  resultsDiv.style.display = 'block';
  resultsDiv.scrollIntoView({ behavior: 'smooth', block: 'start' });

  // Build comparison table
  const tableWrap = document.getElementById('compareTableWrap');
  const rows = [
    { label: '目標金額', fn: sc => '$' + fmtShort(sc.goal) },
    { label: '年化報酬率', fn: sc => sc.rate + '%' },
    { label: '投資年數', fn: sc => sc.years + '年' },
    { label: '初始本金', fn: sc => '$' + fmtShort(sc.init) },
  ];

  const pmts = scenarios.map(sc => {
    const p = calcMonthly(sc.goal, sc.init, sc.rate, sc.years);
    return isFinite(p) && p >= 0 ? p : 0;
  });
  const totalPs = scenarios.map((sc, i) => pmts[i] * sc.years * 12 + sc.init);
  const totalIs = scenarios.map((sc, i) => sc.goal - totalPs[i]);

  tableWrap.innerHTML = `
    <table class="compare-table">
      <thead>
        <tr>
          <th></th>
          ${LABELS.map((l, i) => `<th class="${COLOR_CLASSES[i]}">${l}</th>`).join('')}
        </tr>
      </thead>
      <tbody>
        ${rows.map(row => `
          <tr>
            <td>${row.label}</td>
            ${scenarios.map(sc => `<td>${row.fn(sc)}</td>`).join('')}
          </tr>`).join('')}
        <tr class="val-row">
          <td>每月需存入</td>
          ${pmts.map((p, i) => `<td class="${COLOR_CLASSES[i]}">$${fmt(p)}</td>`).join('')}
        </tr>
        <tr>
          <td>總存入本金</td>
          ${totalPs.map(p => `<td>$${fmtShort(p)}</td>`).join('')}
        </tr>
        <tr>
          <td>複利滾出利息</td>
          ${totalIs.map(v => `<td>$${fmtShort(Math.max(0,v))}</td>`).join('')}
        </tr>
      </tbody>
    </table>`;

  // Build compare chart
  const maxYears = Math.max(...scenarios.map(s => s.years));
  const allLabels = Array.from({ length: maxYears }, (_, i) => '第' + (i + 1) + '年');

  const datasets = scenarios.map((sc, i) => {
    const pmt = pmts[i];
    const r = sc.rate / 100 / 12;
    const rows = buildYearlyData(pmt, r, sc.years * 12, sc.init, sc.goal);
    // Pad to maxYears with last value
    const data = Array.from({ length: maxYears }, (_, y) => {
      const row = rows[y];
      return row ? Math.round(row.balance) : Math.round(rows[rows.length - 1].balance);
    });
    return {
      label: LABELS[i],
      data,
      borderColor: COLORS[i],
      backgroundColor: COLORS[i] + '10',
      borderWidth: 2,
      fill: true,
      tension: 0.35,
      pointRadius: 0,
      pointHoverRadius: 4,
      pointBackgroundColor: COLORS[i],
    };
  });

  const ctx = document.getElementById('compareChart').getContext('2d');
  if (compareChart) compareChart.destroy();

  compareChart = new Chart(ctx, {
    type: 'line',
    data: { labels: allLabels, datasets },
    options: {
      responsive: true,
      maintainAspectRatio: false,
      interaction: { mode: 'index', intersect: false },
      plugins: {
        legend: {
          labels: {
            color: 'rgba(240,235,224,0.4)',
            font: { family: 'DM Mono', size: 11 },
            boxWidth: 20, padding: 16,
          }
        },
        tooltip: {
          backgroundColor: '#1a1712',
          borderColor: 'rgba(201,168,76,0.2)',
          borderWidth: 1,
          titleColor: 'rgba(240,235,224,0.6)',
          bodyColor: '#f0ebe0',
          titleFont: { family: 'DM Mono', size: 11 },
          bodyFont: { family: 'DM Mono', size: 13 },
          padding: 12,
          callbacks: {
            label: ctx => ' ' + ctx.dataset.label + '：$' + ctx.parsed.y.toLocaleString('zh-TW')
          }
        }
      },
      scales: {
        x: {
          ticks: { color: 'rgba(240,235,224,0.25)', font: { family: 'DM Mono', size: 10 }, maxTicksLimit: 10 },
          grid: { color: 'rgba(255,255,255,0.04)' }
        },
        y: {
          ticks: { color: 'rgba(240,235,224,0.25)', font: { family: 'DM Mono', size: 10 }, callback: v => '$' + fmtShort(v), maxTicksLimit: 6 },
          grid: { color: 'rgba(255,255,255,0.04)' }
        }
      }
    }
  });
}

/* ─────────────────────────────────────────────
   EXPORT / SCREENSHOT
───────────────────────────────────────────── */

document.getElementById('exportBtn').addEventListener('click', async () => {
  showToast('截圖中...');
  try {
    const target = document.getElementById('captureArea');
    const canvas = await html2canvas(target, {
      backgroundColor: '#0f0d0a',
      scale: 2,
      useCORS: true,
      logging: false,
    });
    const link = document.createElement('a');
    link.download = '複利計算結果_' + new Date().toISOString().slice(0, 10) + '.png';
    link.href = canvas.toDataURL('image/png');
    link.click();
    showToast('✓ 截圖已儲存');
  } catch (e) {
    showToast('截圖失敗，請嘗試手動截圖');
  }
});

/* ─────────────────────────────────────────────
   INIT
───────────────────────────────────────────── */

calculate();
buildCompareScenarios();
