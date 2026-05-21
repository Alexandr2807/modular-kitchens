function isAppsScriptConfigured() {
  const url = window.APP_CONFIG && window.APP_CONFIG.GOOGLE_APPS_SCRIPT_URL;
  return Boolean(url && !url.includes('PASTE_YOUR'));
}

function buildImagePath(value) {
  const image = String(value || '').trim();

  if (!image) return '';

  if (/^https?:\/\//i.test(image) || image.startsWith('assets/')) {
    return image;
  }

  return `assets/img/kitchens/${image}`;
}

function parseBoolean(value) {
  const normalized = String(value || '').trim().toLowerCase();
  return ['да', 'yes', 'true', '1', 'активна', 'активно'].includes(normalized);
}

function parseNumber(value) {
  const digits = String(value || '').replace(/[^0-9]/g, '');
  return digits ? Number(digits) : 0;
}

function normalizeGallery(value, mainImage) {
  const items = String(value || '')
    .split(',')
    .map((item) => item.trim())
    .filter(Boolean)
    .map(buildImagePath);
  return items.length ? items : [mainImage];
}

function normalizeKitchenFromSheet(row, index) {
  const title = row.title || row['Название'] || row.name || row['название'] || `Кухня ${index + 1}`;
  const id = String(row.id || row.ID || row['Id'] || title)
    .trim()
    .toLowerCase()
    .replace(/ё/g, 'e')
    .replace(/[^a-zа-я0-9]+/gi, '-')
    .replace(/^-+|-+$/g, '') || `kitchen-${index + 1}`;

  const priceValue = row.price || row['Цена от'] || row['Цена'] || row.priceText || '';
  const price = parseNumber(priceValue);
  const priceText = row.priceText || row['Цена текстом'] || row['Цена от'] || (price ? `от ${price.toLocaleString('ru-RU')} ₽` : 'Цена по запросу');
  const image = buildImagePath(row.image || row['Главное фото'] || row['Фото'] || row.mainImage || '');

  return {
    id,
    title: String(title).trim(),
    price,
    priceText,
    style: row.style || row['Стиль'] || 'Современный',
    form: row.form || row['Форма'] || row['Форма кухни'] || 'Прямая',
    color: row.color || row['Цвет'] || 'Белый / дерево',
    size: row.size || row['Размер'] || 'по проекту',
    image,
    gallery: normalizeGallery(row.gallery || row['Галерея'] || '', image),
    description: row.description || row['Краткое описание'] || 'Модульная кухня для современного интерьера.',
    fullDescription: row.fullDescription || row['Полное описание'] || row.description || row['Краткое описание'] || 'Кухня подбирается по размерам помещения, стилю и бюджету клиента.',
    materials: row.materials || row['Материал'] || row['Материалы'] || 'ЛДСП / МДФ, фурнитура с плавным ходом',
    baseSet: row.baseSet || row['Комплектация'] || 'нижние и верхние модули, столешница, фурнитура',
    features: String(row.features || row['Преимущества'] || 'можно адаптировать под размеры помещения; подходит для квартир и частных домов; несколько вариантов фасадов и столешниц')
      .split(';')
      .map((item) => item.trim())
      .filter(Boolean),
    isHit: parseBoolean(row.isHit || row['Хит']),
    isNew: parseBoolean(row.isNew || row['Новинка']),
    isSale: parseBoolean(row.isSale || row['Акция']),
    isActive: !('Активна' in row) && !('isActive' in row) ? true : parseBoolean(row.isActive || row['Активна']),
    order: parseNumber(row.order || row['Порядок'] || index + 1)
  };
}

async function loadKitchens() {
  window.KITCHENS = [];
  KITCHENS = [];

  if (!isAppsScriptConfigured()) {
    console.warn('Apps Script не подключен. Каталог будет пустым.');
    return [];
  }

  const url = `${window.APP_CONFIG.GOOGLE_APPS_SCRIPT_URL}?action=kitchens&v=${Date.now()}`;

  try {
    const response = await fetch(url);

    if (!response.ok) {
      throw new Error(`Ошибка загрузки каталога: ${response.status}`);
    }

    const payload = await response.json();
    const rows = Array.isArray(payload) ? payload : payload.kitchens;

    if (!Array.isArray(rows)) {
      throw new Error('Некорректный формат каталога');
    }

    const normalized = rows
      .map(normalizeKitchenFromSheet)
      .filter((item) => item.isActive)
      .sort((a, b) => a.order - b.order);

    window.KITCHENS = normalized;
    KITCHENS = normalized;

    return KITCHENS;
  } catch (error) {
    console.error('Не удалось загрузить каталог из Google Sheets. Каталог будет пустым.', error);

    window.KITCHENS = [];
    KITCHENS = [];

    return [];
  }
}
