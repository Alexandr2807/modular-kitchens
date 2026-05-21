const grid = document.querySelector('#catalogGrid');
const styleFilter = document.querySelector('#styleFilter');
const formFilter = document.querySelector('#formFilter');
const priceFilter = document.querySelector('#priceFilter');
const colorFilter = document.querySelector('#colorFilter');
const resetFilters = document.querySelector('#resetFilters');

function uniqueValues(field) {
  return [...new Set(KITCHENS.map((item) => item[field]).filter(Boolean))];
}

function fillSelect(select, values) {
  select.querySelectorAll('option:not(:first-child)').forEach((option) => option.remove());
  values.forEach((value) => {
    const option = document.createElement('option');
    option.value = value;
    option.textContent = value;
    select.appendChild(option);
  });
}

function applyUrlParams() {
  const params = new URLSearchParams(location.search);
  if (params.get('style')) styleFilter.value = params.get('style');
  if (params.get('form')) formFilter.value = params.get('form');
}

function renderCatalog() {
  let items = [...KITCHENS];
  if (styleFilter.value) items = items.filter((item) => item.style === styleFilter.value);
  if (formFilter.value) items = items.filter((item) => item.form === formFilter.value);
  if (colorFilter.value) items = items.filter((item) => item.color && item.color.toLowerCase().includes(colorFilter.value.toLowerCase()));
  if (priceFilter.value) {
    const [min, max] = priceFilter.value.split('-').map(Number);
    items = items.filter((item) => item.price >= min && item.price <= max);
  }
  grid.innerHTML = items.length ? items.map(createProductCard).join('') : '<p class="muted">По выбранным фильтрам ничего не найдено.</p>';
}

document.addEventListener('DOMContentLoaded', async () => {
  await loadKitchens();
  fillSelect(styleFilter, uniqueValues('style'));
  fillSelect(formFilter, uniqueValues('form'));
  fillSelect(colorFilter, ['Белый', 'Дуб', 'Графит', 'Серый', 'Бежевый', 'Антрацит', 'Черный', 'Зеленый']);
  applyUrlParams();
  renderCatalog();
  [styleFilter, formFilter, priceFilter, colorFilter].forEach((select) => select.addEventListener('change', renderCatalog));
  resetFilters.addEventListener('click', () => {
    styleFilter.value = '';
    formFilter.value = '';
    priceFilter.value = '';
    colorFilter.value = '';
    renderCatalog();
  });
});
