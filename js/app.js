// ============================================================
// OtterGrowRecord 界面逻辑
// 首页四入口：今天（行动）/ 本阶段（防漏）/ 遇到问题（速查）/ 全部内容（深入）
// 出生日期只存 localStorage，按日龄匹配当前阶段。
// ============================================================

(function () {
  const KEYS = {
    birthDate: 'ogr.birthDate',
    tab: 'ogr.tab',
    seenStage: 'ogr.seenStage',
  };

  const MARKS = {
    loop: { label: '↻ 每次', cls: 'mark-loop' },
    daily: { label: '✓ 每天一次', cls: 'mark-daily' },
    need: { label: '按需', cls: 'mark-need' },
  };

  const TIERS = [
    { key: 'must', label: '本阶段必须知道', cls: 'tier-must' },
    { key: 'try', label: '建议尝试', cls: 'tier-try' },
    { key: 'watch', label: '出现变化时再看', cls: 'tier-watch' },
  ];

  const els = {
    babyLine: document.getElementById('babyLine'),
    stageLine: document.getElementById('stageLine'),
    settingsBtn: document.getElementById('settingsBtn'),
    settingsPanel: document.getElementById('settingsPanel'),
    birthInput: document.getElementById('birthDate'),
    clearBtn: document.getElementById('clearBirth'),
    banner: document.getElementById('stageBanner'),
    tabs: document.getElementById('mainTabs'),
    content: document.getElementById('content'),
  };

  let activeTab = localStorage.getItem(KEYS.tab) || 'today';

  // ---------- 日龄与阶段 ----------
  function getBirthDate() {
    const v = localStorage.getItem(KEYS.birthDate);
    if (!v) return null;
    const d = new Date(v + 'T00:00:00');
    return isNaN(d.getTime()) ? null : d;
  }

  function ageInDays(birth) {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.floor((today - birth) / 86400000);
  }

  function currentStage(days) {
    if (days === null || days < 0) return null;
    return STAGES.find((s) => days >= s.fromDays && days < s.toDays) || null;
  }

  function ageText(days) {
    if (days < 0) return '预产期还没到';
    if (days < 60) return `第 ${days + 1} 天`;
    const birth = getBirthDate();
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    let months =
      (today.getFullYear() - birth.getFullYear()) * 12 +
      (today.getMonth() - birth.getMonth());
    let anchor = new Date(birth);
    anchor.setMonth(anchor.getMonth() + months);
    if (anchor > today) {
      months -= 1;
      anchor = new Date(birth);
      anchor.setMonth(anchor.getMonth() + months);
    }
    if (months < 24) {
      const rest = Math.floor((today - anchor) / 86400000);
      return `${months} 个月 ${rest} 天`;
    }
    return `${Math.floor(months / 12)} 岁 ${months % 12} 个月`;
  }

  // ---------- 通用渲染 ----------
  function markChip(mark) {
    if (!mark || !MARKS[mark]) return '';
    const m = MARKS[mark];
    return `<span class="mark ${m.cls}">${m.label}</span>`;
  }

  function itemHTML(it, mark) {
    return `<li>
      <div class="item-head"><span class="item-title">${it.t}</span>${
      mark ? markChip(it.mark) : ''
    }</div>
      ${it.d ? `<div class="item-detail">${it.d}</div>` : ''}
    </li>`;
  }

  function needSetupCard(what) {
    return `<div class="setup-card">
      <div class="big">🦦</div>
      <p>先设置宝宝的出生日期，${what}才能对上号。</p>
      <button class="btn-primary" id="setupOpenSettings">设置出生日期</button>
    </div>`;
  }

  function bindSetupBtn() {
    const b = document.getElementById('setupOpenSettings');
    if (b)
      b.addEventListener('click', () => {
        els.settingsPanel.hidden = false;
        els.birthInput.focus();
      });
  }

  // ---------- 头部 ----------
  function renderHeader() {
    const birth = getBirthDate();
    if (!birth) {
      els.babyLine.textContent = '🦦 小水獭成长提醒';
      els.stageLine.textContent = '在对的时期，做对的事';
      return;
    }
    const days = ageInDays(birth);
    const stage = currentStage(days);
    els.babyLine.textContent = `🦦 小水獭 · ${ageText(days)}`;
    els.stageLine.textContent = stage
      ? `当前阶段：${stage.label}`
      : days < 0
      ? '等待出生中'
      : '已超出当前收录的阶段（1-3 岁后内容待补充）';
  }

  // ---------- 新阶段提示 ----------
  function checkStageBanner() {
    const birth = getBirthDate();
    els.banner.hidden = true;
    if (!birth) return;
    const stage = currentStage(ageInDays(birth));
    if (!stage) return;
    const seen = localStorage.getItem(KEYS.seenStage);
    if (!seen) {
      // 第一次设置日期：静默记录，不弹提示
      localStorage.setItem(KEYS.seenStage, stage.id);
      return;
    }
    if (seen === stage.id) return;

    const checklist = STAGE_CHECKLIST[stage.id] || {};
    let mustCount = 0;
    CHECKLIST_THEMES.forEach((th) => {
      const grp = checklist[th.id];
      if (grp && grp.must) mustCount += grp.must.length;
    });

    els.banner.hidden = false;
    els.banner.innerHTML = `
      <span>🎉 小水獭进入新阶段「${stage.label}」了${
      mustCount ? `，有 ${mustCount} 条必须知道的新事项` : ''
    }。</span>
      <button class="btn-primary" id="bannerGo">去看看</button>`;
    document.getElementById('bannerGo').addEventListener('click', () => {
      localStorage.setItem(KEYS.seenStage, stage.id);
      els.banner.hidden = true;
      switchTab('stage');
    });
  }

  // ---------- 今天 ----------
  function renderToday() {
    const birth = getBirthDate();
    if (!birth) {
      els.content.innerHTML = needSetupCard('「今天」的内容');
      bindSetupBtn();
      return;
    }
    const days = ageInDays(birth);
    const stage = currentStage(days);
    if (!stage) {
      els.content.innerHTML = `<div class="setup-card"><div class="big">🦦</div>
        <p>${
          days < 0
            ? '宝宝还没出生，先看看「全部内容」提前了解吧。'
            : '宝宝已经超过 3 岁啦，这个阶段的内容还在整理中。'
        }</p></div>`;
      return;
    }

    const today = TODAY[stage.id];
    if (!today) {
      els.content.innerHTML = `<div class="setup-card"><p>本阶段的「今天」内容待补充。</p></div>`;
      return;
    }

    const three = today.threeThings
      .map(
        (it, i) =>
          `<li><span class="num">${['①', '②', '③'][i] || i + 1}</span>
           <div><span class="item-title">${it.t}</span>${
            it.d ? `<div class="item-detail">${it.d}</div>` : ''
          }</div></li>`
      )
      .join('');

    const rhythm = today.rhythm
      .map(
        (mo) => `
      <div class="moment">
        <div class="moment-dot"></div>
        <div class="moment-body">
          <h3>${mo.moment}</h3>
          <ul>${mo.items.map((it) => itemHTML(it, true)).join('')}</ul>
        </div>
      </div>`
      )
      .join('');

    els.content.innerHTML = `
      <div class="three-card">
        <h2>今天只记住三件事</h2>
        <ul class="three-list">${three}</ul>
      </div>

      <h2 class="rhythm-title">${today.rhythmTitle}</h2>
      <div class="legend">
        <span class="mark mark-loop">↻ 每次</span> 每个照护循环都注意
        <span class="mark mark-daily">✓ 每天一次</span> 一天完成一次即可
        <span class="mark mark-need">按需</span> 出现相应情况时查看
      </div>
      <div class="rhythm">${rhythm}</div>

      <button class="stage-link" id="gotoStage">查看本阶段完整清单　6 个主题 ›</button>

      <div class="caregiver-note">
        <h3>💛 给照护者的一句话</h3>
        <p>${today.caregiverNote}</p>
      </div>`;

    document
      .getElementById('gotoStage')
      .addEventListener('click', () => switchTab('stage'));
  }

  // ---------- 本阶段 ----------
  function renderStage() {
    const birth = getBirthDate();
    if (!birth) {
      els.content.innerHTML = needSetupCard('「本阶段」的清单');
      bindSetupBtn();
      return;
    }
    const stage = currentStage(ageInDays(birth));
    if (!stage) {
      els.content.innerHTML = `<div class="setup-card"><p>当前日龄没有匹配的阶段内容。</p></div>`;
      return;
    }
    const checklist = STAGE_CHECKLIST[stage.id] || {};

    const themes = CHECKLIST_THEMES.map((th) => {
      const grp = checklist[th.id] || {};
      const total = TIERS.reduce(
        (n, tier) => n + ((grp[tier.key] || []).length),
        0
      );
      const body =
        total === 0
          ? '<p class="pending">内容待补充</p>'
          : TIERS.map((tier) => {
              const items = grp[tier.key] || [];
              if (!items.length) return '';
              return `<div class="tier ${tier.cls}">
                <h4>${tier.label}</h4>
                <ul>${items.map((it) => itemHTML(it, false)).join('')}</ul>
              </div>`;
            }).join('');
      return `<details class="theme" ${total ? '' : 'data-empty'}>
        <summary>${th.icon} ${th.name}${
        total ? `<span class="count">${total}</span>` : '<span class="count dim">待补充</span>'
      }</summary>
        <div class="theme-body">${body}</div>
      </details>`;
    }).join('');

    els.content.innerHTML = `
      <p class="page-intro">「今天」负责简洁，这里负责完整——${stage.label}阶段的全部注意事项，防止遗漏。</p>
      ${themes}`;
  }

  // ---------- 遇到问题 ----------
  function renderHelp() {
    const cards = TROUBLE.map(
      (topic) => `
      <details class="theme help-topic">
        <summary>${topic.icon} ${topic.name}<span class="count">${topic.items.length}</span></summary>
        <div class="theme-body">
          <ul>${topic.items.map((it) => itemHTML(it, false)).join('')}</ul>
        </div>
      </details>`
    ).join('');
    els.content.innerHTML = `
      <p class="page-intro">哭闹、喂养、睡眠、不适、外出——出现状况时从这里快速查。</p>
      ${cards}`;
  }

  // ---------- 全部内容 ----------
  function sectionsHTML(sections) {
    return sections
      .map(
        (sec) => `<div class="section ${sec.type}">
        <h3>${
          { do: '✅', tip: '💡', warn: '⚠️', rule: '🔒' }[sec.type] || ''
        } ${sec.heading}</h3>
        <ul>${sec.items.map((it) => itemHTML(it, false)).join('')}</ul>
      </div>`
      )
      .join('');
  }

  function renderAll() {
    const birth = getBirthDate();
    const days = birth ? ageInDays(birth) : null;

    const catTabs = LIBRARY.map(
      (cat, i) =>
        `<button class="lib-tab${i === libIndex ? ' active' : ''}" data-lib="${i}">
          ${cat.icon} ${cat.name}${
          cat.stages.length === 0 && !(cat.general || []).length
            ? '<span class="badge">待补充</span>'
            : ''
        }</button>`
    ).join('');

    const cat = LIBRARY[libIndex];
    let body;
    if (!cat.stages.length && !(cat.general || []).length) {
      body = `<div class="setup-card"><div class="big">${cat.icon}</div>
        <p>「${cat.name}」的内容还在整理中，敬请期待。</p></div>`;
    } else {
      // 不分月龄的通用内容块，排在按月龄内容之前
      body = (cat.general || [])
        .map(
          (block) => `<details class="lib-stage" open>
          <summary><span class="stage-label">${block.label}</span></summary>
          <div class="theme-body">${sectionsHTML(block.sections)}</div>
        </details>`
        )
        .join('');
      body += cat.stages
        .map((stage) => {
          const isCurrent =
            days !== null && days >= stage.fromDays && days < stage.toDays;
          return `<details class="lib-stage${isCurrent ? ' current' : ''}" ${
            isCurrent || days === null ? 'open' : ''
          }>
          <summary><span class="stage-label">${stage.label}</span> ${
            stage.motto
          }${isCurrent ? '<span class="current-tag">当前阶段</span>' : ''}</summary>
          <div class="theme-body">${sectionsHTML(stage.sections)}</div>
        </details>`;
        })
        .join('');
      if (cat.meta) {
        body += `<div class="meta-card"><h2>🧭 ${cat.meta.heading}</h2>
          <ul>${cat.meta.items.map((it) => itemHTML(it, false)).join('')}</ul></div>`;
      }
    }

    els.content.innerHTML = `
      <p class="page-intro">六大知识分类的完整原文，想深入了解时再看。</p>
      <div class="lib-tabs">${catTabs}</div>
      ${body}`;

    els.content.querySelectorAll('.lib-tab').forEach((btn) => {
      btn.addEventListener('click', () => {
        libIndex = Number(btn.dataset.lib);
        renderAll();
      });
    });
  }
  let libIndex = 0;

  // ---------- Tab 切换 ----------
  const RENDERERS = {
    today: renderToday,
    stage: renderStage,
    help: renderHelp,
    all: renderAll,
  };

  function switchTab(tab) {
    activeTab = tab;
    localStorage.setItem(KEYS.tab, tab);
    els.tabs.querySelectorAll('button').forEach((b) => {
      b.classList.toggle('active', b.dataset.tab === tab);
    });
    (RENDERERS[tab] || renderToday)();
    window.scrollTo({ top: 0 });
  }

  els.tabs.querySelectorAll('button').forEach((b) => {
    b.addEventListener('click', () => switchTab(b.dataset.tab));
  });

  // ---------- 设置 ----------
  els.settingsBtn.addEventListener('click', () => {
    els.settingsPanel.hidden = !els.settingsPanel.hidden;
  });

  els.birthInput.addEventListener('change', () => {
    if (els.birthInput.value) {
      localStorage.setItem(KEYS.birthDate, els.birthInput.value);
    } else {
      localStorage.removeItem(KEYS.birthDate);
    }
    refresh();
  });

  els.clearBtn.addEventListener('click', () => {
    localStorage.removeItem(KEYS.birthDate);
    localStorage.removeItem(KEYS.seenStage);
    els.birthInput.value = '';
    refresh();
  });

  // ---------- 启动 ----------
  function refresh() {
    const saved = localStorage.getItem(KEYS.birthDate);
    if (saved) els.birthInput.value = saved;
    renderHeader();
    checkStageBanner();
    switchTab(activeTab);
  }

  if (!getBirthDate()) els.settingsPanel.hidden = false;
  refresh();
})();
