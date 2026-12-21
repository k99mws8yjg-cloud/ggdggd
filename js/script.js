(() => {
  'use strict';

  const STORAGE_KEY = 'shopping-list-items-v2';
  const THEME_KEY = 'shopping-list-theme';
  const PROFILE_KEY = 'shopping-list-profile';

  const CATEGORIES = {
    products:  { label: 'Продукты',      icon: '🥦' },
    drinks:    { label: 'Напитки',       icon: '🥤' },
    household: { label: 'Бытовая химия', icon: '🧼' },
    pharmacy:  { label: 'Аптека',        icon: '💊' },
    other:     { label: 'Другое',        icon: '📦' },
  };

  let items = [];
  let statusFilter = 'all';
  let categoryFilter = 'all';

  const form = document.getElementById('itemForm');
  const nameInput = document.getElementById('itemName');
  const categorySelect = document.getElementById('itemCategory');
  const qtyInput = document.getElementById('itemQty');
  const nameError = document.getElementById('nameError');

  const listEl = document.getElementById('itemList');
  const emptyEl = document.getElementById('emptyState');
  const countEl = document.getElementById('listCount');
  const progressEl = document.getElementById('progress');
  const progressBar = document.getElementById('progressBar');
  const progressLabel = document.getElementById('progressLabel');

  const segmentedBtns = document.querySelectorAll('.segmented__btn');
  const categoryFilterSelect = document.getElementById('categoryFilter');
  const clearDoneBtn = document.getElementById('clearDone');

  const themeToggle = document.getElementById('themeToggle');
  const themeIcon = document.getElementById('themeIcon');
  const yearEl = document.getElementById('year');

  const profileBtn = document.getElementById('profileBtn');
  const profileAvatarEl = document.getElementById('profileAvatar');
  const profileNameEl = document.getElementById('profileName');
  const profileModal = document.getElementById('profileModal');
  const profileModalClose = document.getElementById('profileModalClose');
  const profileForm = document.getElementById('profileForm');
  const profileInputName = document.getElementById('profileInputName');
  const profileInputAvatar = document.getElementById('profileInputAvatar');

  const toastsEl = document.getElementById('toasts');
  const scrollTopBtn = document.getElementById('scrollTopBtn');

  const uid = () => `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 8)}`;

  function escapeHtml(value) {
    return String(value).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    }[c]));
  }

  function pluralize(count, one, few, many) {
    const m10 = count % 10, m100 = count % 100;
    if (m10 === 1 && m100 !== 11) return one;
    if (m10 >= 2 && m10 <= 4 && (m100 < 10 || m100 >= 20)) return few;
    return many;
  }

  const formatItemsCount = (c) => `${c} ${pluralize(c, 'товар', 'товара', 'товаров')}`;

  /* ----- Уведомления (тосты) ----- */
  function showToast(message, type = 'info') {
    const toast = document.createElement('div');
    toast.className = `toast toast--${type}`;
    toast.textContent = message;
    toastsEl.appendChild(toast);
    requestAnimationFrame(() => toast.classList.add('toast--show'));
    setTimeout(() => {
      toast.classList.remove('toast--show');
      setTimeout(() => toast.remove(), 250);
    }, 2600);
  }

  /* ----- localStorage ----- */
  function isValidItem(item) {
    return Boolean(item)
      && typeof item === 'object'
      && typeof item.id === 'string'
      && typeof item.name === 'string' && item.name.trim().length > 0
      && typeof item.category === 'string'
      && Object.prototype.hasOwnProperty.call(CATEGORIES, item.category)
      && Number.isFinite(item.quantity) && item.quantity >= 1
      && typeof item.done === 'boolean';
  }

  function createDefaultItems() {
    const now = Date.now();
    return [
      { id: uid(), name: 'Молоко', category: 'products', quantity: 2, done: true, createdAt: now - 4000 },
      { id: uid(), name: 'Хлеб', category: 'products', quantity: 1, done: true, createdAt: now - 3000 },
      { id: uid(), name: 'Яблоки', category: 'products', quantity: 1, done: false, createdAt: now - 2000 },
      { id: uid(), name: 'Мыло', category: 'household', quantity: 1, done: false, createdAt: now - 1000 },
    ];
  }

  function loadItems() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw === null) return createDefaultItems();
      const parsed = JSON.parse(raw);
      return Array.isArray(parsed) ? parsed.filter(isValidItem) : [];
    } catch (e) {
      console.warn(e);
      return [];
    }
  }

  function saveItems() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch (e) {
      console.warn(e);
    }
  }

  /* ----- Тема ----- */
  function applyTheme(theme) {
    const isDark = theme === 'dark';
    document.documentElement.setAttribute('data-theme', theme);
    themeIcon.textContent = isDark ? '☀️' : '🌙';
    themeToggle.setAttribute('aria-label', isDark ? 'Включить светлую тему' : 'Включить тёмную тему');
  }

  function initTheme() {
    let theme = 'light';
    try {
      const saved = localStorage.getItem(THEME_KEY);
      if (saved === 'dark' || saved === 'light') theme = saved;
      else if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) theme = 'dark';
    } catch (e) {}
    applyTheme(theme);
  }

  function toggleTheme() {
    const current = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
    const next = current === 'dark' ? 'light' : 'dark';
    applyTheme(next);
    try { localStorage.setItem(THEME_KEY, next); } catch (e) {}
    showToast(next === 'dark' ? 'Включена тёмная тема' : 'Включена светлая тема', 'info');
  }

  /* ----- Профиль ----- */
  function loadProfile() {
    try {
      const raw = localStorage.getItem(PROFILE_KEY);
      if (!raw) return { name: '', avatar: '👤' };
      const p = JSON.parse(raw);
      return {
        name: typeof p.name === 'string' ? p.name : '',
        avatar: typeof p.avatar === 'string' ? p.avatar : '👤',
      };
    } catch (e) {
      return { name: '', avatar: '👤' };
    }
  }

  function renderProfile() {
    const profile = loadProfile();
    profileAvatarEl.textContent = profile.avatar || '👤';
    profileNameEl.textContent = profile.name ? profile.name : 'Профиль';
  }

  function openProfileModal() {
    const profile = loadProfile();
    profileInputName.value = profile.name;
    profileInputAvatar.value = profile.avatar || '👤';
    profileModal.hidden = false;
    profileInputName.focus();
  }

  function closeProfileModal() {
    profileModal.hidden = true;
  }

  function saveProfile(event) {
    event.preventDefault();
    const name = profileInputName.value.trim().slice(0, 30);
    const avatar = profileInputAvatar.value || '👤';
    try {
      localStorage.setItem(PROFILE_KEY, JSON.stringify({ name, avatar }));
    } catch (e) {}
    renderProfile();
    closeProfileModal();
    showToast(name ? `Профиль сохранён: ${name}` : 'Профиль сохранён', 'success');
  }

  /* ----- Список ----- */
  function getVisibleItems() {
    return items
      .filter((item) => {
        const okStatus =
          statusFilter === 'all' ||
          (statusFilter === 'active' && !item.done) ||
          (statusFilter === 'done' && item.done);
        const okCat = categoryFilter === 'all' || item.category === categoryFilter;
        return okStatus && okCat;
      })
      .sort((a, b) => {
        if (a.done !== b.done) return a.done ? 1 : -1;
        return (a.createdAt || 0) - (b.createdAt || 0);
      });
  }

  function renderItem(item) {
    const cat = CATEGORIES[item.category] || CATEGORIES.other;
    return `
      <li class="item ${item.done ? 'item--done' : ''}" data-id="${escapeHtml(item.id)}">
        <button class="item__check" type="button" data-action="toggle"
                aria-pressed="${item.done}"
                aria-label="${item.done ? 'Снять отметку' : 'Отметить купленным'}">✓</button>
        <div class="item__body">
          <span class="item__name">${escapeHtml(item.name)}</span>
          <div class="item__meta">
            <span class="badge">${cat.icon} ${escapeHtml(cat.label)}</span>
            <span>× ${item.quantity}</span>
          </div>
        </div>
        <button class="item__delete" type="button" data-action="delete"
                aria-label="Удалить ${escapeHtml(item.name)}">✕</button>
      </li>
    `;
  }

  function renderProgress() {
    const total = items.length;
    const done = items.filter((i) => i.done).length;
    const percent = total === 0 ? 0 : Math.round((done / total) * 100);
    progressBar.style.width = `${percent}%`;
    progressEl.setAttribute('aria-valuenow', String(percent));
    progressLabel.textContent = `Куплено ${done} из ${total}`;
  }

  function render() {
    const visible = getVisibleItems();
    listEl.innerHTML = visible.map(renderItem).join('');
    emptyEl.hidden = visible.length > 0;
    countEl.textContent = formatItemsCount(visible.length);
    renderProgress();
  }

  function addItem(event) {
    event.preventDefault();
    const name = nameInput.value.trim();
    const category = categorySelect.value;
    const quantity = Math.max(1, Math.min(99, parseInt(qtyInput.value, 10) || 1));

    if (name.length < 2) {
      nameError.textContent = 'Введите название (минимум 2 символа).';
      nameInput.classList.add('is-invalid');
      nameInput.focus();
      return;
    }
    nameError.textContent = '';
    nameInput.classList.remove('is-invalid');

    items.push({ id: uid(), name: name.slice(0, 60), category, quantity, done: false, createdAt: Date.now() });
    saveItems();
    render();
    form.reset();
    qtyInput.value = 1;
    nameInput.focus();
    showToast(`Товар «${name.slice(0, 60)}» добавлен в список`, 'success');
  }

  function handleListClick(event) {
    const btn = event.target.closest('button[data-action]');
    if (!btn) return;
    const li = btn.closest('.item');
    if (!li) return;
    const id = li.dataset.id;
    const action = btn.dataset.action;
    const item = items.find((i) => i.id === id);

    if (action === 'toggle' && item) {
      item.done = !item.done;
      saveItems();
      render();
      showToast(
        item.done ? `Куплено: «${item.name}»` : `Возвращено в активные: «${item.name}»`,
        item.done ? 'success' : 'info'
      );
    } else if (action === 'delete' && item) {
      items = items.filter((i) => i.id !== id);
      saveItems();
      render();
      showToast(`Товар «${item.name}» убран из списка`, 'danger');
    }
  }

  function handleStatusFilter(event) {
    const btn = event.currentTarget;
    statusFilter = btn.dataset.status;
    segmentedBtns.forEach((b) => {
      const active = b === btn;
      b.classList.toggle('is-active', active);
      b.setAttribute('aria-pressed', String(active));
    });
    render();
  }

  function handleCategoryFilter(event) {
    categoryFilter = event.target.value;
    render();
  }

  function handleClearDone() {
    const doneCount = items.filter((i) => i.done).length;
    if (doneCount === 0) {
      showToast('Нет купленных товаров для удаления', 'info');
      return;
    }
    items = items.filter((i) => !i.done);
    saveItems();
    render();
    showToast(`Убрано купленных товаров: ${doneCount}`, 'danger');
  }

  /* ----- Стрелка вверх ----- */
  function handleScroll() {
    const visible = window.scrollY > 300;
    scrollTopBtn.classList.toggle('is-visible', visible);
  }

  function scrollToTop() {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  /* ----- Init ----- */
  function init() {
    items = loadItems();
    initTheme();
    renderProfile();

    form.addEventListener('submit', addItem);
    listEl.addEventListener('click', handleListClick);
    segmentedBtns.forEach((b) => b.addEventListener('click', handleStatusFilter));
    categoryFilterSelect.addEventListener('change', handleCategoryFilter);
    clearDoneBtn.addEventListener('click', handleClearDone);
    themeToggle.addEventListener('click', toggleTheme);

    profileBtn.addEventListener('click', openProfileModal);
    profileModalClose.addEventListener('click', closeProfileModal);
    profileModal.addEventListener('click', (e) => {
      if (e.target.hasAttribute('data-close-modal')) closeProfileModal();
    });
    profileForm.addEventListener('submit', saveProfile);
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && !profileModal.hidden) closeProfileModal();
    });

    window.addEventListener('scroll', handleScroll, { passive: true });
    scrollTopBtn.addEventListener('click', scrollToTop);

    if (yearEl) yearEl.textContent = String(new Date().getFullYear());

    render();
    handleScroll();
  }

  document.addEventListener('DOMContentLoaded', init);
})();
