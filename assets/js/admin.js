const ADMIN_MAX_IMAGE_SIZE_BYTES = 5 * 1024 * 1024;
const ADMIN_PASSWORD_KEY = 'modular_kitchens_admin_password';

const state = {
  kitchens: [],
  editingId: ''
};

const refs = {
  password: document.querySelector('#adminPassword'),
  loginButton: document.querySelector('#loginButton'),
  clearPasswordButton: document.querySelector('#clearPasswordButton'),
  reloadCatalogButton: document.querySelector('#reloadCatalogButton'),
  status: document.querySelector('#adminStatus'),
  totalCount: document.querySelector('#totalCount'),
  activeCount: document.querySelector('#activeCount'),
  hiddenCount: document.querySelector('#hiddenCount'),
  tableBody: document.querySelector('#kitchensTableBody'),
  form: document.querySelector('#kitchenForm'),
  formTitle: document.querySelector('#formTitle'),
  newKitchenButton: document.querySelector('#newKitchenButton'),
  resetFormButton: document.querySelector('#resetFormButton'),
  saveKitchenButton: document.querySelector('#saveKitchenButton'),
  deactivateKitchenButton: document.querySelector('#deactivateKitchenButton'),
  mainImageFile: document.querySelector('#mainImageFile'),
  galleryFiles: document.querySelector('#galleryFiles')
};

function getAppsScriptUrl() {
  return window.APP_CONFIG && window.APP_CONFIG.GOOGLE_APPS_SCRIPT_URL;
}

function isAdminApiConfigured() {
  const url = getAppsScriptUrl();
  return Boolean(url && !url.includes('PASTE_YOUR'));
}

function getPassword() {
  return String(refs.password.value || '').trim();
}

function setStatus(message, type = 'ok') {
  refs.status.textContent = message;
  refs.status.classList.toggle('is-error', type === 'error');
  refs.status.classList.toggle('is-ok', type !== 'error');
}

function setBusy(isBusy, message = '') {
  [refs.loginButton, refs.reloadCatalogButton, refs.saveKitchenButton, refs.deactivateKitchenButton].forEach((button) => {
    if (button) button.disabled = isBusy;
  });

  if (message) setStatus(message);
}

function escapeHtml(value) {
  return String(value || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

function normalizeAdminKitchen(row, index) {
  const title = row['Название'] || row.title || `Кухня ${index + 1}`;
  const id = row.id || row.ID || normalizeAdminId(title) || `kitchen-${index + 1}`;
  const price = row['Цена от'] || row.price || '';
  const image = buildImagePath(row['Главное фото'] || row.mainImage || '');
  const active = !Object.prototype.hasOwnProperty.call(row, 'Активна') ? true : parseBoolean(row['Активна']);

  return {
    id: String(id).trim(),
    title: String(title).trim(),
    price: String(price || '').trim(),
    style: String(row['Стиль'] || '').trim(),
    form: String(row['Форма'] || '').trim(),
    color: String(row['Цвет'] || '').trim(),
    size: String(row['Размер'] || '').trim(),
    materials: String(row['Материал'] || '').trim(),
    description: String(row['Краткое описание'] || '').trim(),
    fullDescription: String(row['Полное описание'] || '').trim(),
    mainImage: String(row['Главное фото'] || '').trim(),
    gallery: String(row['Галерея'] || '').trim(),
    features: String(row['Преимущества'] || '').trim(),
    baseSet: String(row['Комплектация'] || '').trim(),
    isHit: parseBoolean(row['Хит']),
    isNew: parseBoolean(row['Новинка']),
    isSale: parseBoolean(row['Акция']),
    isActive: active,
    order: String(row['Порядок'] || '').trim(),
    image
  };
}

function normalizeAdminId(value) {
  const map = {
    а: 'a', б: 'b', в: 'v', г: 'g', д: 'd', е: 'e', ё: 'e', ж: 'zh', з: 'z', и: 'i', й: 'y',
    к: 'k', л: 'l', м: 'm', н: 'n', о: 'o', п: 'p', р: 'r', с: 's', т: 't', у: 'u',
    ф: 'f', х: 'h', ц: 'c', ч: 'ch', ш: 'sh', щ: 'sch', ъ: '', ы: 'y', ь: '', э: 'e',
    ю: 'yu', я: 'ya'
  };

  return String(value || '')
    .trim()
    .toLowerCase()
    .replace(/[а-яё]/g, (letter) => map[letter] || letter)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80);
}

function formatPrice(value) {
  const digits = String(value || '').replace(/[^0-9]/g, '');
  return digits ? `от ${Number(digits).toLocaleString('ru-RU')} ₽` : 'Цена не указана';
}

async function apiPost(payload) {
  if (!isAdminApiConfigured()) {
    throw new Error('В site/assets/js/config.js не указана ссылка GOOGLE_APPS_SCRIPT_URL');
  }

  const response = await fetch(getAppsScriptUrl(), {
    method: 'POST',
    headers: {
      'Content-Type': 'text/plain;charset=utf-8'
    },
    body: JSON.stringify(payload)
  });

  const text = await response.text();
  let result = null;

  try {
    result = JSON.parse(text);
  } catch (error) {
    result = { success: response.ok && text.toLowerCase().includes('success'), raw: text };
  }

  if (!response.ok || !result.success) {
    throw new Error(result.error || result.raw || 'Ошибка запроса к Apps Script');
  }

  return result;
}

async function loadAdminKitchens() {
  const password = getPassword();
  if (!password) {
    setStatus('Введите пароль администратора.', 'error');
    return;
  }

  setBusy(true, 'Загружаю кухни из Google Sheets...');

  try {
    sessionStorage.setItem(ADMIN_PASSWORD_KEY, password);
    const result = await apiPost({
      action: 'admin_list_kitchens',
      admin_password: password
    });

    state.kitchens = (result.kitchens || []).map(normalizeAdminKitchen).sort((a, b) => Number(a.order || 9999) - Number(b.order || 9999));
    renderStats();
    renderTable();
    setStatus(`Готово. Загружено кухонь: ${state.kitchens.length}.`);
  } catch (error) {
    setStatus(error.message || 'Не удалось загрузить кухни.', 'error');
    console.error(error);
  } finally {
    setBusy(false);
  }
}

function renderStats() {
  const total = state.kitchens.length;
  const active = state.kitchens.filter((item) => item.isActive).length;
  refs.totalCount.textContent = total;
  refs.activeCount.textContent = active;
  refs.hiddenCount.textContent = total - active;
}

function renderTable() {
  if (!state.kitchens.length) {
    refs.tableBody.innerHTML = '<tr><td colspan="6" class="admin-empty">Кухни пока не загружены или таблица пустая.</td></tr>';
    return;
  }

  refs.tableBody.innerHTML = state.kitchens.map((kitchen) => `
    <tr>
      <td><img class="admin-thumb" src="${escapeHtml(kitchen.image)}" alt="${escapeHtml(kitchen.title)}"></td>
      <td>
        <div class="admin-table-title">
          <b>${escapeHtml(kitchen.title)}</b>
          <span>${escapeHtml(kitchen.id)}</span>
        </div>
      </td>
      <td>${escapeHtml(formatPrice(kitchen.price))}</td>
      <td>${escapeHtml(kitchen.style || '—')}<br><span class="admin-muted">${escapeHtml(kitchen.form || '—')}</span></td>
      <td><span class="admin-badge ${kitchen.isActive ? 'admin-badge--active' : 'admin-badge--hidden'}">${kitchen.isActive ? 'Активна' : 'Скрыта'}</span></td>
      <td>
        <div class="admin-row-actions">
          <button class="admin-button admin-button--ghost" type="button" data-edit-id="${escapeHtml(kitchen.id)}">Редактировать</button>
          <a class="admin-button admin-button--ghost" href="kitchen.html?id=${encodeURIComponent(kitchen.id)}" target="_blank" rel="noopener">Открыть</a>
        </div>
      </td>
    </tr>
  `).join('');
}

function resetKitchenForm() {
  state.editingId = '';
  refs.form.reset();
  refs.formTitle.textContent = 'Новая кухня';
  document.querySelector('#kitchenIsActive').checked = true;
  refs.deactivateKitchenButton.disabled = true;
}

function fillKitchenForm(kitchen) {
  state.editingId = kitchen.id;
  refs.formTitle.textContent = `Редактирование: ${kitchen.title}`;

  document.querySelector('#kitchenId').value = kitchen.id;
  document.querySelector('#kitchenTitle').value = kitchen.title;
  document.querySelector('#kitchenPrice').value = kitchen.price;
  document.querySelector('#kitchenOrder').value = kitchen.order;
  document.querySelector('#kitchenStyle').value = kitchen.style;
  document.querySelector('#kitchenFormType').value = kitchen.form;
  document.querySelector('#kitchenColor').value = kitchen.color;
  document.querySelector('#kitchenSize').value = kitchen.size;
  document.querySelector('#kitchenMaterials').value = kitchen.materials;
  document.querySelector('#kitchenDescription').value = kitchen.description;
  document.querySelector('#kitchenFullDescription').value = kitchen.fullDescription;
  document.querySelector('#kitchenFeatures').value = kitchen.features;
  document.querySelector('#kitchenBaseSet').value = kitchen.baseSet;
  document.querySelector('#kitchenMainImage').value = kitchen.mainImage;
  document.querySelector('#kitchenGallery').value = kitchen.gallery;
  document.querySelector('#kitchenIsActive').checked = kitchen.isActive;
  document.querySelector('#kitchenIsHit').checked = kitchen.isHit;
  document.querySelector('#kitchenIsNew').checked = kitchen.isNew;
  document.querySelector('#kitchenIsSale').checked = kitchen.isSale;

  refs.mainImageFile.value = '';
  refs.galleryFiles.value = '';
  refs.deactivateKitchenButton.disabled = false;

  refs.form.scrollIntoView({ behavior: 'smooth', block: 'start' });
}

function collectKitchenData() {
  const title = document.querySelector('#kitchenTitle').value.trim();
  const id = document.querySelector('#kitchenId').value.trim() || normalizeAdminId(title);

  return {
    id,
    title,
    price: document.querySelector('#kitchenPrice').value.trim(),
    order: document.querySelector('#kitchenOrder').value.trim(),
    style: document.querySelector('#kitchenStyle').value.trim(),
    form: document.querySelector('#kitchenFormType').value.trim(),
    color: document.querySelector('#kitchenColor').value.trim(),
    size: document.querySelector('#kitchenSize').value.trim(),
    materials: document.querySelector('#kitchenMaterials').value.trim(),
    description: document.querySelector('#kitchenDescription').value.trim(),
    fullDescription: document.querySelector('#kitchenFullDescription').value.trim(),
    features: document.querySelector('#kitchenFeatures').value.trim(),
    baseSet: document.querySelector('#kitchenBaseSet').value.trim(),
    mainImage: document.querySelector('#kitchenMainImage').value.trim(),
    gallery: document.querySelector('#kitchenGallery').value.trim(),
    isActive: document.querySelector('#kitchenIsActive').checked ? 'Да' : 'Нет',
    isHit: document.querySelector('#kitchenIsHit').checked ? 'Да' : 'Нет',
    isNew: document.querySelector('#kitchenIsNew').checked ? 'Да' : 'Нет',
    isSale: document.querySelector('#kitchenIsSale').checked ? 'Да' : 'Нет'
  };
}

function fileToPayload(file) {
  return new Promise((resolve, reject) => {
    if (file.size > ADMIN_MAX_IMAGE_SIZE_BYTES) {
      reject(new Error(`Файл ${file.name} слишком большой. Максимум 5 МБ.`));
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      resolve({
        fileName: file.name,
        mimeType: file.type || 'image/jpeg',
        base64: String(reader.result || '')
      });
    };
    reader.onerror = () => reject(new Error(`Не удалось прочитать файл ${file.name}`));
    reader.readAsDataURL(file);
  });
}

async function collectImagePayloads() {
  const mainFile = refs.mainImageFile.files && refs.mainImageFile.files[0]
    ? await fileToPayload(refs.mainImageFile.files[0])
    : null;

  const galleryFiles = refs.galleryFiles.files ? Array.from(refs.galleryFiles.files) : [];
  const galleryImages = [];

  for (const file of galleryFiles) {
    galleryImages.push(await fileToPayload(file));
  }

  return { mainFile, galleryImages };
}

async function handleSaveKitchen(event) {
  event.preventDefault();

  const password = getPassword();
  if (!password) {
    setStatus('Введите пароль администратора.', 'error');
    return;
  }

  const kitchen = collectKitchenData();
  if (!kitchen.title || !kitchen.price) {
    setStatus('Заполните название и цену кухни.', 'error');
    return;
  }

  setBusy(true, 'Сохраняю кухню и загружаю фото...');

  try {
    const images = await collectImagePayloads();
    const result = await apiPost({
      action: 'saveKitchen',
      admin_password: password,
      kitchen,
      mainImage: images.mainFile,
      galleryImages: images.galleryImages
    });

    setStatus(result.message || 'Кухня сохранена.');
    refs.mainImageFile.value = '';
    refs.galleryFiles.value = '';
    await loadAdminKitchens();
  } catch (error) {
    setStatus(error.message || 'Не удалось сохранить кухню.', 'error');
    console.error(error);
  } finally {
    setBusy(false);
  }
}

async function handleDeactivateKitchen() {
  const kitchenId = document.querySelector('#kitchenId').value.trim() || state.editingId;
  if (!kitchenId) {
    setStatus('Сначала выберите кухню для редактирования.', 'error');
    return;
  }

  if (!confirm('Скрыть эту кухню с сайта? Она останется в Google Sheets, но не будет показываться посетителям.')) {
    return;
  }

  setBusy(true, 'Скрываю кухню с сайта...');

  try {
    const result = await apiPost({
      action: 'deactivateKitchen',
      admin_password: getPassword(),
      id: kitchenId
    });

    setStatus(result.message || 'Кухня скрыта с сайта.');
    await loadAdminKitchens();
  } catch (error) {
    setStatus(error.message || 'Не удалось скрыть кухню.', 'error');
    console.error(error);
  } finally {
    setBusy(false);
  }
}

function bindEvents() {
  refs.loginButton.addEventListener('click', loadAdminKitchens);
  refs.reloadCatalogButton.addEventListener('click', loadAdminKitchens);
  refs.form.addEventListener('submit', handleSaveKitchen);
  refs.newKitchenButton.addEventListener('click', resetKitchenForm);
  refs.resetFormButton.addEventListener('click', resetKitchenForm);
  refs.deactivateKitchenButton.addEventListener('click', handleDeactivateKitchen);

  refs.clearPasswordButton.addEventListener('click', () => {
    sessionStorage.removeItem(ADMIN_PASSWORD_KEY);
    refs.password.value = '';
    setStatus('Пароль сброшен в этой вкладке.');
  });

  refs.tableBody.addEventListener('click', (event) => {
    const button = event.target.closest('[data-edit-id]');
    if (!button) return;
    const kitchen = state.kitchens.find((item) => item.id === button.dataset.editId);
    if (kitchen) fillKitchenForm(kitchen);
  });
}

function initAdmin() {
  bindEvents();
  resetKitchenForm();

  const savedPassword = sessionStorage.getItem(ADMIN_PASSWORD_KEY);
  if (savedPassword) {
    refs.password.value = savedPassword;
  }

  if (!isAdminApiConfigured()) {
    setStatus('Сначала укажите ссылку GOOGLE_APPS_SCRIPT_URL в site/assets/js/config.js.', 'error');
    return;
  }

  setStatus('Введите пароль и загрузите список кухонь.');
}

document.addEventListener('DOMContentLoaded', initAdmin);
