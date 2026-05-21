const APPS_SCRIPT_URL = window.APP_CONFIG ? window.APP_CONFIG.GOOGLE_APPS_SCRIPT_URL : 'PASTE_YOUR_APPS_SCRIPT_WEB_APP_URL_HERE';

function escapeHTML(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function formatPrice(value) {
  return Number(value || 0).toLocaleString('ru-RU') + ' ₽';
}

function getKitchenById(id) {
  return KITCHENS.find((item) => item.id === id);
}

function createProductCard(kitchen) {
  const title = escapeHTML(kitchen.title);
  const style = escapeHTML(kitchen.style);
  const form = escapeHTML(kitchen.form);
  const size = escapeHTML(kitchen.size);
  const color = escapeHTML(kitchen.color);
  const image = escapeHTML(kitchen.image);
  const description = escapeHTML(kitchen.description);
  const priceText = escapeHTML(kitchen.priceText);
  const id = encodeURIComponent(kitchen.id);

  return `
    <article class="product-card">
      <a class="product-card__image" href="kitchen.html?id=${id}">
        <img src="${image}" alt="${title}">
        <span class="product-card__badge">${style}</span>
      </a>
      <div class="product-card__body">
        <h3>${title}</h3>
        <p class="muted">${description}</p>
        <div class="product-card__meta">
          <span class="pill">${form}</span>
          <span class="pill">${size}</span>
          <span class="pill">${color}</span>
        </div>
        <div class="price">${priceText}</div>
        <div class="product-card__actions">
          <a class="btn btn-light" href="kitchen.html?id=${id}">Подробнее</a>
          <button class="btn btn-primary" data-open-lead data-kitchen-id="${escapeHTML(kitchen.id)}" data-source="Каталог / ${title}">Заявка</button>
        </div>
      </div>
    </article>`;
}

function openLeadModal(kitchen = null, source = 'Сайт / общая форма') {
  const modal = document.querySelector('#leadModal');
  if (!modal) return;
  const title = document.querySelector('#modalTitle');
  const subtitle = document.querySelector('#modalSubtitle');
  document.querySelector('#leadKitchen').value = kitchen ? kitchen.title : '';
  document.querySelector('#leadPrice').value = kitchen ? kitchen.priceText : '';
  document.querySelector('#leadStyle').value = kitchen ? kitchen.style : '';
  document.querySelector('#leadKitchenForm').value = kitchen ? kitchen.form : '';
  document.querySelector('#leadSource').value = source;
  title.textContent = kitchen ? `Заявка на кухню «${kitchen.title}»` : 'Рассчитать кухню';
  subtitle.textContent = kitchen ? `${kitchen.priceText} · ${kitchen.style} · ${kitchen.form}` : 'Оставьте контакты — менеджер уточнит детали и поможет с подбором.';
  modal.classList.add('open');
}

function closeLeadModal() {
  const modal = document.querySelector('#leadModal');
  if (modal) modal.classList.remove('open');
}

function collectFormData(form) {
  const formData = new FormData(form);
  const data = Object.fromEntries(formData.entries());
  if (!data.kitchen) data.kitchen = 'не выбрана';
  if (!data.price) data.price = '';
  if (!data.style) data.style = '';
  if (!data.kitchen_form) data.kitchen_form = '';
  if (!data.source) data.source = 'Сайт / форма заявки';
  data.action = 'lead';
  data.interest = data.kitchen && data.kitchen !== 'не выбрана' ? `Интерес к кухне: ${data.kitchen}` : 'Подбор модульной кухни';
  data.notify_telegram = 'true';
  return data;
}

async function sendLead(data) {
  if (!APPS_SCRIPT_URL || APPS_SCRIPT_URL.includes('PASTE_YOUR')) {
    console.log('LOCAL lead:', data);
    await new Promise((resolve) => setTimeout(resolve, 600));
    return { ok: true, localMode: true };
  }
  const body = new URLSearchParams(data);
  const response = await fetch(APPS_SCRIPT_URL, { method: 'POST', body });
  const text = await response.text();
  if (!response.ok || !text.toLowerCase().includes('success')) {
    throw new Error(text || 'Ошибка отправки');
  }
  return { ok: true, text };
}

async function handleLeadSubmit(event) {
  event.preventDefault();
  const form = event.currentTarget;
  const status = form.querySelector('.status') || document.querySelector('#formStatus');
  const button = form.querySelector('button[type="submit"]');
  const data = collectFormData(form);
  status.className = 'status';
  status.textContent = '';
  button.disabled = true;
  button.textContent = 'Отправляем...';
  try {
    const result = await sendLead(data);
    status.className = 'status ok';
    status.textContent = result.localMode ? 'Заявка сформирована. Для реальной отправки подключите Apps Script.' : 'Заявка отправлена. Менеджер скоро свяжется с вами.';
    form.reset();
  } catch (error) {
    status.className = 'status err';
    status.textContent = 'Не удалось отправить заявку. Проверьте подключение Apps Script.';
    console.error(error);
  } finally {
    button.disabled = false;
    button.textContent = 'Отправить заявку';
  }
}

document.addEventListener('click', (event) => {
  const openBtn = event.target.closest('[data-open-lead]');
  if (openBtn) {
    event.preventDefault();
    const kitchen = openBtn.dataset.kitchenId ? getKitchenById(openBtn.dataset.kitchenId) : null;
    openLeadModal(kitchen, openBtn.dataset.source || 'Сайт / кнопка заявки');
  }
  if (event.target.matches('.modal__close') || event.target.matches('.modal')) closeLeadModal();
});

function initMobileMenu() {
  const header = document.querySelector('.header');
  const burger = document.querySelector('.burger');
  const nav = document.querySelector('.nav');
  if (!header || !burger || !nav) return;

  burger.setAttribute('type', 'button');
  burger.setAttribute('aria-label', 'Открыть меню');
  burger.setAttribute('aria-expanded', 'false');

  burger.addEventListener('click', () => {
    const isOpen = header.classList.toggle('is-menu-open');
    burger.setAttribute('aria-expanded', String(isOpen));
    burger.textContent = isOpen ? '×' : '☰';
  });

  nav.addEventListener('click', (event) => {
    if (!event.target.closest('a')) return;
    header.classList.remove('is-menu-open');
    burger.setAttribute('aria-expanded', 'false');
    burger.textContent = '☰';
  });

  document.addEventListener('keydown', (event) => {
    if (event.key !== 'Escape') return;
    header.classList.remove('is-menu-open');
    burger.setAttribute('aria-expanded', 'false');
    burger.textContent = '☰';
  });
}

document.addEventListener('DOMContentLoaded', () => {
  initMobileMenu();
  document.querySelectorAll('form#leadForm, form[data-inline-form]').forEach((form) => form.addEventListener('submit', handleLeadSubmit));
});
