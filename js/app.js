// ============================================================
// OtterGrowRecord 界面逻辑
// 纯前端：出生日期存 localStorage，按日龄高亮当前阶段。
// ============================================================

(function () {
  const STORAGE_KEYS = {
    birthDate: 'ogr.birthDate',
    category: 'ogr.category',
  };

  const birthInput = document.getElementById('birthDate');
  const clearBtn = document.getElementById('clearBirth');
  const ageDisplay = document.getElementById('ageDisplay');
  const tabsEl = document.getElementById('categoryTabs');
  const contentEl = document.getElementById('content');

  let activeCategoryId =
    localStorage.getItem(STORAGE_KEYS.category) || CATEGORIES[0].id;
  if (!CATEGORIES.some((c) => c.id === activeCategoryId)) {
    activeCategoryId = CATEGORIES[0].id;
  }

  // ---------- 月龄计算 ----------
  function getBirthDate() {
    const v = localStorage.getItem(STORAGE_KEYS.birthDate);
    if (!v) return null;
    const d = new Date(v + 'T00:00:00');
    return isNaN(d.getTime()) ? null : d;
  }

  function ageInDays(birth) {
    const now = new Date();
    const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    return Math.floor((today - birth) / 86400000);
  }

  function formatAge(birth) {
    const days = ageInDays(birth);
    if (days < 0) return '预产期还没到哦 👶';
    if (days === 0) return '今天出生，欢迎小水獭 🎉';

    // 按公历月精确计算 X 个月 Y 天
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
    const restDays = Math.floor((today - anchor) / 86400000);

    let text;
    if (months < 1) {
      const weeks = Math.floor(days / 7);
      text =
        weeks > 0
          ? `${weeks} 周 ${days % 7} 天（${days} 天）`
          : `${days} 天`;
    } else if (months < 24) {
      text = `${months} 个月 ${restDays} 天`;
    } else {
      const years = Math.floor(months / 12);
      text = `${years} 岁 ${months % 12} 个月`;
    }
    return `宝宝现在 ${text}`;
  }

  // ---------- 渲染 ----------
  function renderTabs() {
    tabsEl.innerHTML = '';
    CATEGORIES.forEach((cat) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.role = 'tab';
      btn.className = cat.id === activeCategoryId ? 'active' : '';
      btn.innerHTML = `${cat.icon} ${cat.name}${
        cat.stages.length === 0 ? '<span class="badge">待补充</span>' : ''
      }`;
      btn.addEventListener('click', () => {
        activeCategoryId = cat.id;
        localStorage.setItem(STORAGE_KEYS.category, cat.id);
        renderTabs();
        renderContent();
      });
      tabsEl.appendChild(btn);
    });
  }

  function sectionTitle(type, heading) {
    const prefix = { do: '✅', tip: '💡', warn: '⚠️', rule: '🔒' }[type] || '';
    return `${prefix} ${heading}`;
  }

  function renderItems(items) {
    return items
      .map(
        (it) =>
          `<li><span class="item-title">${it.t}</span>${
            it.d ? `<span class="item-detail">${it.d}</span>` : ''
          }</li>`
      )
      .join('');
  }

  function renderContent() {
    const cat = CATEGORIES.find((c) => c.id === activeCategoryId);
    contentEl.innerHTML = '';

    if (!cat || cat.stages.length === 0) {
      contentEl.innerHTML = `
        <div class="empty-category">
          <div class="big">${cat ? cat.icon : '🦦'}</div>
          <p>「${cat ? cat.name : ''}」的内容还在整理中，敬请期待。</p>
        </div>`;
      return;
    }

    const birth = getBirthDate();
    const days = birth ? ageInDays(birth) : null;

    cat.stages.forEach((stage) => {
      const isCurrent =
        days !== null && days >= stage.fromDays && days < stage.toDays;

      const card = document.createElement('article');
      card.className = 'stage-card' + (isCurrent ? ' current open' : '');
      // 没设置出生日期时默认全部展开，方便浏览
      if (days === null) card.classList.add('open');

      card.innerHTML = `
        <div class="stage-header">
          <span class="stage-label">${stage.label}</span>
          <span class="stage-motto">${stage.motto}</span>
          ${isCurrent ? '<span class="current-tag">当前阶段</span>' : ''}
          <span class="chevron">▶</span>
        </div>
        <div class="stage-body">
          ${stage.sections
            .map(
              (sec) => `
            <div class="section ${sec.type}">
              <h3>${sectionTitle(sec.type, sec.heading)}</h3>
              <ul>${renderItems(sec.items)}</ul>
            </div>`
            )
            .join('')}
        </div>`;

      card
        .querySelector('.stage-header')
        .addEventListener('click', () => card.classList.toggle('open'));

      contentEl.appendChild(card);
    });

    if (cat.meta) {
      const meta = document.createElement('div');
      meta.className = 'meta-card';
      meta.innerHTML = `
        <h2>🧭 ${cat.meta.heading}</h2>
        <ul>${renderItems(cat.meta.items)}</ul>`;
      contentEl.appendChild(meta);
    }
  }

  function renderAge() {
    const birth = getBirthDate();
    if (birth) {
      birthInput.value = localStorage.getItem(STORAGE_KEYS.birthDate);
      ageDisplay.textContent = formatAge(birth);
      clearBtn.hidden = false;
    } else {
      ageDisplay.textContent = '';
      clearBtn.hidden = true;
    }
  }

  // ---------- 事件 ----------
  birthInput.addEventListener('change', () => {
    if (birthInput.value) {
      localStorage.setItem(STORAGE_KEYS.birthDate, birthInput.value);
    } else {
      localStorage.removeItem(STORAGE_KEYS.birthDate);
    }
    renderAge();
    renderContent();
  });

  clearBtn.addEventListener('click', () => {
    localStorage.removeItem(STORAGE_KEYS.birthDate);
    birthInput.value = '';
    renderAge();
    renderContent();
  });

  // ---------- 启动 ----------
  renderAge();
  renderTabs();
  renderContent();
})();
