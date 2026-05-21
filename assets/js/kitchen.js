function getCurrentKitchen() {
  const id = new URLSearchParams(location.search).get('id') || KITCHENS[0].id;
  return getKitchenById(id) || KITCHENS[0];
}

function setText(selector, value) {
  const element = document.querySelector(selector);
  if (element) element.textContent = value || '';
}

function setKitchenImage(kitchen) {
  const image = document.querySelector('#kitchenImage');
  if (!image) return;
  image.src = kitchen.image;
  image.alt = kitchen.title;
}

function renderKitchenGallery(kitchen) {
  const wrap = document.querySelector('#kitchenGalleryThumbs');
  const mainImage = document.querySelector('#kitchenImage');
  if (!wrap || !mainImage) return;

  const gallery = Array.isArray(kitchen.gallery) && kitchen.gallery.length ? kitchen.gallery : [kitchen.image];
  const uniqueGallery = [...new Set(gallery.filter(Boolean))];

  if (uniqueGallery.length < 2) {
    wrap.innerHTML = '';
    return;
  }

  wrap.innerHTML = uniqueGallery.map((src, index) => `
    <button class="gallery-thumb ${index === 0 ? 'is-active' : ''}" type="button" data-gallery-src="${escapeHTML(src)}">
      <img src="${escapeHTML(src)}" alt="${escapeHTML(kitchen.title)} — фото ${index + 1}">
    </button>
  `).join('');

  wrap.addEventListener('click', (event) => {
    const button = event.target.closest('[data-gallery-src]');
    if (!button) return;
    mainImage.src = button.dataset.gallerySrc;
    wrap.querySelectorAll('.gallery-thumb').forEach((item) => item.classList.remove('is-active'));
    button.classList.add('is-active');
  });
}

document.addEventListener('DOMContentLoaded', async () => {
  await loadKitchens();

  const kitchen = getCurrentKitchen();
  document.title = `Кухня ${kitchen.title} — Модульные кухни`;
  setText('#crumbTitle', kitchen.title);
  setKitchenImage(kitchen);
  renderKitchenGallery(kitchen);
  setText('#kitchenTitle', kitchen.title);
  setText('#kitchenPrice', kitchen.priceText);
  setText('#kitchenStyle', kitchen.style);
  setText('#kitchenForm', kitchen.form);
  setText('#kitchenSize', kitchen.size);
  setText('#kitchenColor', kitchen.color);
  setText('#kitchenMaterials', kitchen.materials);
  setText('#kitchenDescription', kitchen.fullDescription || kitchen.description);

  const features = document.querySelector('#kitchenFeatures');
  if (features) {
    features.innerHTML = kitchen.features.map((item) => `<li>${escapeHTML(item)}</li>`).join('') + `<li>Базовая комплектация: ${escapeHTML(kitchen.baseSet)}</li>`;
  }

  const requestButton = document.querySelector('#requestKitchen');
  if (requestButton) {
    requestButton.addEventListener('click', () => openLeadModal(kitchen, `Страница кухни / ${kitchen.title}`));
  }

  let related = KITCHENS
    .filter((item) => item.id !== kitchen.id && (item.style === kitchen.style || item.form === kitchen.form))
    .slice(0, 4);

  if (!related.length) {
    related = KITCHENS.filter((item) => item.id !== kitchen.id).slice(0, 4);
  }

  const relatedGrid = document.querySelector('#relatedGrid');
  if (relatedGrid) relatedGrid.innerHTML = related.map(createProductCard).join('');
});
