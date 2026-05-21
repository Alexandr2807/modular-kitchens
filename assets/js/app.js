document.addEventListener('DOMContentLoaded', async () => {
  await loadKitchens();

  const homeProducts = document.querySelector('#homeProducts');
  if (homeProducts) {
    homeProducts.innerHTML = KITCHENS.slice(0, 8).map(createProductCard).join('');
  }
});
