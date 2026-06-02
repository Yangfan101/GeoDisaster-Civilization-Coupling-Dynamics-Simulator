document.addEventListener('DOMContentLoaded', function () {
  const state = { civ: 50, eco: 50, risk: 30, happy: 50 };
  const maxLen = 30;
  const history = { x: [], civ: [], eco: [], risk: [], happy: [] };

  const elements = {
    civ: document.getElementById('val-civ'),
    eco: document.getElementById('val-eco'),
    risk: document.getElementById('val-risk'),
    happy: document.getElementById('val-happy')
  };

  const cardRisk = document.getElementById('card-risk');
  const riskBadge = document.getElementById('risk-badge');
  const modal = document.getElementById('disaster-modal');
  const modalTitle = document.getElementById('disaster-title');
  const modalReason = document.getElementById('disaster-reason');
  const modalClose = document.getElementById('disaster-close');
  const simPlaceholder = document.querySelector('.sim-placeholder');

  function clamp(v) { return Math.max(0, Math.min(100, v)); }

  function pushHistoryPoint() {
    const t = new Date().toLocaleTimeString();
    history.x.push(t);
    history.civ.push(state.civ);
    history.eco.push(state.eco);
    history.risk.push(state.risk);
    history.happy.push(state.happy);
    if (history.x.length > maxLen) {
      history.x.shift(); history.civ.shift(); history.eco.shift(); history.risk.shift(); history.happy.shift();
    }
  }

  for (let i = 0; i < 6; i++) pushHistoryPoint();

  const chartDom = document.getElementById('chart');
  const chart = echarts.init(chartDom, null, { renderer: 'canvas' });

  const baseOption = {
    backgroundColor: 'transparent',
    tooltip: { trigger: 'axis' },
    legend: { textStyle: { color: '#9fbfd8' }, top: 8 },
    grid: { left: '6%', right: '6%', bottom: '8%', top: 40 },
    xAxis: { type: 'category', data: history.x, axisLine: { lineStyle: { color: '#223142' } }, axisLabel: { color: '#9fbfd8' } },
    yAxis: { type: 'value', min: 0, max: 100, axisLine: { show: false }, axisLabel: { color: '#9fbfd8' }, splitLine: { lineStyle: { color: 'rgba(255,255,255,0.03)' } } },
    series: [
      { name: 'Civilization', type: 'line', data: history.civ, smooth: true, showSymbol: false, lineStyle: { color: '#00d1ff' }, areaStyle: { color: 'rgba(0,209,255,0.06)' } },
      { name: 'Ecology', type: 'line', data: history.eco, smooth: true, showSymbol: false, lineStyle: { color: '#7cd389' }, areaStyle: { color: 'rgba(124,211,137,0.04)' } },
      { name: 'Disaster Risk', type: 'line', data: history.risk, smooth: true, showSymbol: false, lineStyle: { color: '#ff7b7b' }, areaStyle: { color: 'rgba(255,123,123,0.04)' } },
      { name: 'Happiness', type: 'line', data: history.happy, smooth: true, showSymbol: false, lineStyle: { color: '#b38cff' }, areaStyle: { color: 'rgba(179,140,255,0.04)' } }
    ]
  };

  chart.setOption(baseOption);

  function easeOutCubic(t) { return 1 - Math.pow(1 - t, 3); }
  function animateNumber(el, from, to, duration = 600) {
    const start = performance.now();
    function step(now) {
      const t = Math.min(1, (now - start) / duration);
      const val = Math.round(from + (to - from) * easeOutCubic(t));
      el.textContent = val;
      if (t < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }

  function updateUI(changedKeys = []) {
    animateNumber(elements.civ, Number(elements.civ.textContent), state.civ);
    animateNumber(elements.eco, Number(elements.eco.textContent), state.eco);
    animateNumber(elements.risk, Number(elements.risk.textContent), state.risk);
    animateNumber(elements.happy, Number(elements.happy.textContent), state.happy);

    // 更新 HUD 小表
    const hudCiv = document.getElementById('hud-civ');
    const hudEco = document.getElementById('hud-eco');
    const hudRisk = document.getElementById('hud-risk');
    const hudHappy = document.getElementById('hud-happy');
    if (hudCiv) hudCiv.style.width = state.civ + '%';
    if (hudEco) hudEco.style.width = state.eco + '%';
    if (hudRisk) hudRisk.style.width = state.risk + '%';
    if (hudHappy) hudHappy.style.width = state.happy + '%';
    const hudTime = document.getElementById('hud-time'); if (hudTime) hudTime.textContent = new Date().toLocaleTimeString();

    // 风险红色提示
    if (state.risk >= 70) {
      cardRisk.classList.add('high-risk');
      riskBadge.textContent = '高风险';
      riskBadge.classList.add('risk-pulse');
    } else {
      cardRisk.classList.remove('high-risk');
      riskBadge.textContent = '安全';
      riskBadge.classList.remove('risk-pulse');
    }

    changedKeys.forEach(k => {
      const card = document.getElementById('card-' + k);
      if (!card) return;
      card.classList.add('pulse');
      // 更明显的发光效果用于较大变动
      if (Math.abs(state[k] - Number((document.getElementById('val-' + k)||{textContent:0}).textContent)) >= 8) {
        card.classList.add('glow');
        setTimeout(() => card.classList.remove('glow'), 900);
      }
      setTimeout(() => card.classList.remove('pulse'), 650);
    });

    pushHistoryPoint();
    chart.setOption({ xAxis: { data: history.x }, series: [
      { name: 'Civilization', data: history.civ },
      { name: 'Ecology', data: history.eco },
      { name: 'Disaster Risk', data: history.risk },
      { name: 'Happiness', data: history.happy }
    ] });
  }

  const actions = {
    develop: { civ: +15, eco: -10, risk: +12, happy: +5 },
    mine:    { civ: +10, eco: -18, risk: +20, happy: +3 },
    tech:    { civ: +12, eco: +2,  risk: -8,  happy: +8 },
    restore: { civ: +2,  eco: +20, risk: -10, happy: +7 },
    dam:     { civ: +6,  eco: -4,  risk: -6,  happy: +4 }
  };

  document.querySelectorAll('.action').forEach(btn => {
    btn.addEventListener('click', () => {
      const key = btn.dataset.action;
      const delta = actions[key];
      if (!delta) return;
      const changed = [];
      Object.keys(delta).forEach(k => {
        const old = state[k];
        state[k] = clamp(Math.round(old + delta[k]));
        if (state[k] !== old) changed.push(k);
      });
      updateUI(changed);
    });
  });

  // 灾害定义
  const disasters = {
    '地震': { civ: -18, happy: -12, reason: '强震造成建筑与基础设施严重破坏' },
    '山体滑坡': { civ: -12, happy: -8, reason: '植被破坏与地表不稳定导致大面积滑坡' },
    '洪涝': { civ: -10, happy: -10, reason: '暴雨与排水失效引发严重洪涝' },
    '地裂缝': { civ: -8, happy: -6, reason: '地壳运动形成裂缝，破坏交通与供给' }
  };

  let lastDisasterAt = 0;

  function triggerDisaster(type) {
    const now = Date.now();
    if (now - lastDisasterAt < 8000) return; // 冷却避免连击
    lastDisasterAt = now;
    const info = disasters[type] || { civ: -8, happy: -5, reason: '未知灾害' };

    modalTitle.textContent = '灾害：' + type;
    modalReason.textContent = info.reason + '（当前生态：' + state.eco + '，风险：' + state.risk + '）';
    modal.classList.remove('hidden');

    simPlaceholder.classList.add('sim-shake');
    const flash = document.createElement('div');
    flash.className = 'warning-flash';
    flash.style.background = 'linear-gradient(90deg, rgba(255,80,80,0.08), rgba(0,0,0,0))';
    document.body.appendChild(flash);

    setTimeout(() => {
      simPlaceholder.classList.remove('sim-shake');
      if (flash && flash.parentNode) flash.parentNode.removeChild(flash);
    }, 900);

    state.civ = clamp(state.civ + info.civ);
    state.happy = clamp(state.happy + info.happy);
    // 灾害发生后风险会有一定下降（救援/恢复措施）或波动
    state.risk = clamp(Math.max(0, state.risk - Math.floor(Math.random() * 8)));

    updateUI(['civ', 'happy', 'risk']);
  }

  modalClose.addEventListener('click', () => {
    modal.classList.add('hidden');
  });

  // 自动检查：生态低会推动风险上升，高风险会随机触发灾害
  setInterval(() => {
    // Ecology < 40 时：风险自动增加
    if (state.eco < 40) {
      const inc = Math.max(1, Math.ceil((40 - state.eco) / 6) + Math.floor(Math.random() * 2));
      state.risk = clamp(state.risk + inc);
    }

    // Risk > 70 时：随机触发灾害（概率随风险上升）
    if (state.risk > 70) {
      const probability = Math.min(0.6, (state.risk - 70) / 40);
      if (Math.random() < probability) {
        const types = Object.keys(disasters);
        const t = types[Math.floor(Math.random() * types.length)];
        triggerDisaster(t);
      }
    }

    updateUI(['risk']);
  }, 3000);

  // initial render
  elements.civ.textContent = state.civ;
  elements.eco.textContent = state.eco;
  elements.risk.textContent = state.risk;
  elements.happy.textContent = state.happy;

  // particle background + flow canvas
  const pCanvas = document.getElementById('particle-canvas');
  const fCanvas = document.getElementById('flow-canvas');
  const pCtx = pCanvas && pCanvas.getContext ? pCanvas.getContext('2d') : null;
  const fCtx = fCanvas && fCanvas.getContext ? fCanvas.getContext('2d') : null;
  let dpr = window.devicePixelRatio || 1;

  function resizeCanvases() {
    dpr = window.devicePixelRatio || 1;
    if (pCanvas && pCtx) {
      pCanvas.width = Math.floor(window.innerWidth * dpr);
      pCanvas.height = Math.floor(window.innerHeight * dpr);
      pCanvas.style.width = window.innerWidth + 'px';
      pCanvas.style.height = window.innerHeight + 'px';
      pCtx.setTransform(dpr,0,0,dpr,0,0);
    }
    if (fCanvas && fCtx) {
      fCanvas.width = Math.floor(window.innerWidth * dpr);
      fCanvas.height = Math.floor(window.innerHeight * dpr);
      fCanvas.style.width = window.innerWidth + 'px';
      fCanvas.style.height = window.innerHeight + 'px';
      fCtx.setTransform(dpr,0,0,dpr,0,0);
    }
  }

  let particles = [];
  function initParticles() {
    if (!pCanvas) return;
    particles = [];
    const area = window.innerWidth * window.innerHeight;
    const count = Math.max(40, Math.floor(area / 100000));
    for (let i = 0; i < count; i++) {
      particles.push({ x: Math.random() * window.innerWidth, y: Math.random() * window.innerHeight, r: 0.8 + Math.random() * 1.8, vx: (Math.random() - 0.5) * 0.4, vy: (Math.random() - 0.5) * 0.4, alpha: 0.3 + Math.random() * 0.7 });
    }
  }

  function drawParticles() {
    if (!pCtx) return;
    pCtx.clearRect(0, 0, pCanvas.width, pCanvas.height);
    pCtx.save();
    pCtx.globalCompositeOperation = 'lighter';
    for (let p of particles) {
      p.x += p.vx; p.y += p.vy;
      if (p.x < -50) p.x = window.innerWidth + 50;
      if (p.x > window.innerWidth + 50) p.x = -50;
      if (p.y < -50) p.y = window.innerHeight + 50;
      if (p.y > window.innerHeight + 50) p.y = -50;
      const grad = pCtx.createRadialGradient(p.x, p.y, 0, p.x, p.y, p.r * 14);
      grad.addColorStop(0, 'rgba(0,209,255,' + (0.12 * p.alpha) + ')');
      grad.addColorStop(1, 'rgba(8,10,16,0)');
      pCtx.fillStyle = grad;
      pCtx.beginPath(); pCtx.arc(p.x, p.y, p.r * 6, 0, Math.PI * 2); pCtx.fill();
    }
    // lines
    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const a = particles[i], b = particles[j];
        const dx = a.x - b.x, dy = a.y - b.y;
        const d2 = dx * dx + dy * dy;
        if (d2 < 90000) {
          const alpha = 0.02 * (1 - d2 / 90000);
          pCtx.strokeStyle = 'rgba(0,209,255,' + alpha + ')';
          pCtx.lineWidth = 0.7;
          pCtx.beginPath(); pCtx.moveTo(a.x, a.y); pCtx.lineTo(b.x, b.y); pCtx.stroke();
        }
      }
    }
    pCtx.restore();
  }

  // flow particles between UI elements
  let flows = [];
  function spawnFlow(fromEl, toEl) {
    if (!fromEl || !toEl) return;
    const fr = fromEl.getBoundingClientRect(); const tr = toEl.getBoundingClientRect();
    const sx = fr.left + fr.width / 2; const sy = fr.top + fr.height / 2;
    const tx = tr.left + tr.width / 2; const ty = tr.top + tr.height / 2;
    flows.push({ sx, sy, tx, ty, t: 0, ttl: 80, color: 'rgba(124,77,255,0.98)' });
  }

  function drawFlows() {
    if (!fCtx) return;
    fCtx.clearRect(0, 0, fCanvas.width, fCanvas.height);
    for (let i = flows.length - 1; i >= 0; i--) {
      const f = flows[i]; f.t++;
      const p = f.t / f.ttl; const ease = 1 - Math.pow(1 - p, 3);
      const x = f.sx + (f.tx - f.sx) * ease; const y = f.sy + (f.ty - f.sy) * ease;
      const r = 2 + 3 * (1 - p);
      fCtx.fillStyle = f.color; fCtx.beginPath(); fCtx.arc(x, y, r, 0, Math.PI * 2); fCtx.fill();
      fCtx.strokeStyle = 'rgba(124,77,255,' + (0.14 * (1 - p)) + ')'; fCtx.lineWidth = 1.2; fCtx.beginPath(); fCtx.moveTo(f.sx, f.sy); fCtx.lineTo(x, y); fCtx.stroke();
      if (f.t >= f.ttl) flows.splice(i, 1);
    }
  }

  function maybeSpawnFlows() {
    if (Math.random() < 0.16) {
      const cards = document.querySelectorAll('.stat-card');
      const src = cards[Math.floor(Math.random() * cards.length)];
      const target = document.getElementById('chart');
      spawnFlow(src, target);
    }
  }

  function animateAll() {
    drawParticles();
    drawFlows();
    maybeSpawnFlows();
    requestAnimationFrame(animateAll);
  }

  resizeCanvases(); initParticles(); animateAll();

  window.addEventListener('resize', () => { resizeCanvases(); initParticles(); chart.resize(); });
});
