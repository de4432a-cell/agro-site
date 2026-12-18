(function () {
  const DRAFT_KEY = 'AGRO_FEEDBACK_DRAFT_V1';

  function getForm() {
    return document.getElementById('feedbackForm');
  }

  function getFields(form) {
    if (!form) return [];
    return Array.from(form.querySelectorAll('input, textarea, select')).filter(
      el => el.type !== 'hidden' && el.type !== 'submit' && el.type !== 'button'
    );
  }

  function readStore() {
    try {
      if (!window.name) return {};
      const parsed = JSON.parse(window.name);
      return parsed && typeof parsed === 'object' ? parsed : {};
    } catch (e) {
      return {};
    }
  }

  function writeStore(nextStore) {
    try {
      window.name = JSON.stringify(nextStore);
    } catch (e) {}
  }

  function saveDraft() {
    const form = getForm();
    const fields = getFields(form);
    if (!fields.length) return;

    const draft = {};
    fields.forEach((el, idx) => {
      const key = el.id || el.name || `field_${idx}`;
      draft[key] = el.value;
    });

    const store = readStore();
    store[DRAFT_KEY] = draft;
    writeStore(store);
  }

  function restoreDraft() {
    const form = getForm();
    const fields = getFields(form);
    if (!fields.length) return;

    const store = readStore();
    const draft = store[DRAFT_KEY];
    if (!draft || typeof draft !== 'object') return;

    fields.forEach((el, idx) => {
      const key = el.id || el.name || `field_${idx}`;
      const val = draft[key];
      if (typeof val === 'string' && val.length > 0 && el.value !== val) {
        el.value = val;
      }
    });
  }

  function clearDraft() {
    const store = readStore();
    delete store[DRAFT_KEY];
    writeStore(store);
  }

  function escapeHtml(text) {
    return String(text ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function renderRequests(items) {
    const listEl = document.getElementById('requestsList');
    if (!listEl) return;

    if (!Array.isArray(items) || items.length === 0) {
      listEl.innerHTML = '<p>Пока нет сохранённых заявок.</p>';
      return;
    }

    listEl.innerHTML = items
      .map(item => {
        const id = escapeHtml(item.id);
        const name = escapeHtml(item.name || 'Без имени');
        const contact = escapeHtml(item.contact || 'Без контакта');
        const message = escapeHtml(item.message || '');

        return `
          <div class="request-item" data-id="${id}">
            <div>
              <strong>${name}</strong> — <span>${contact}</span>
              <p>${message}</p>
            </div>
            <button type="button" class="top-btn delete-req-btn" data-id="${id}">Удалить</button>
          </div>
        `;
      })
      .join('');
  }

  async function loadRequests() {
    const listEl = document.getElementById('requestsList');
    if (!listEl) return;

    try {
      const res = await fetch('/api/requests');
      if (!res.ok) throw new Error('Ошибка загрузки заявок');
      const items = await res.json();
      renderRequests(items);
    } catch (err) {
      console.error(err);
      listEl.innerHTML = '<p>Не удалось загрузить заявки с сервера.</p>';
    }
  }

  function bindEvents() {
    const form = getForm();
    const statusEl = document.getElementById('feedbackStatus');
    const listEl = document.getElementById('requestsList');
    const refreshBtn = document.getElementById('refreshRequestsBtn');

    if (form) {
      form.addEventListener('input', saveDraft);
      form.addEventListener('change', saveDraft);

      form.addEventListener('submit', async e => {
        e.preventDefault();

        const fields = getFields(form);
        const payload = {};
        fields.forEach(el => {
          const key = el.name || el.id;
          if (key) payload[key] = el.value.trim();
        });

        if (!payload.name || !payload.contact || !payload.message) {
          if (statusEl) statusEl.textContent = 'Заполните имя, контакт и текст заявки.';
          return;
        }

        try {
          const res = await fetch('/api/requests', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          });

          if (!res.ok) throw new Error('Ошибка отправки');

          form.reset();
          clearDraft();
          if (statusEl) statusEl.textContent = 'Заявка отправлена!';
          await loadRequests();
        } catch (err) {
          console.error(err);
          if (statusEl) statusEl.textContent = 'Ошибка отправки. Черновик сохранён.';
        }
      });
    }

    if (listEl) {
      listEl.addEventListener('click', async e => {
        const btn = e.target.closest('.delete-req-btn');
        if (!btn) return;
        const id = btn.getAttribute('data-id');
        if (!id) return;

        try {
          const res = await fetch(`/api/requests/${encodeURIComponent(id)}`, {
            method: 'DELETE'
          });
          if (!res.ok) throw new Error('Ошибка удаления');
          await loadRequests();
        } catch (err) {
          console.error(err);
        }
      });
    }

    if (refreshBtn) {
      refreshBtn.addEventListener('click', loadRequests);
    }
  }

  document.addEventListener('DOMContentLoaded', () => {
    bindEvents();
    restoreDraft();
    loadRequests();
  });

  window.addEventListener('load', () => {
    restoreDraft();
    setTimeout(restoreDraft, 250);
  });
})();
