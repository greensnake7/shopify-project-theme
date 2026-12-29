if (!window.XTheme.loadedScript.has('recently-viewed-tab.js')) {
  window.XTheme.loadedScript.add('recently-viewed-tab.js');

  requestAnimationFrame(() => {
    document.addEventListener('alpine:init', () => {
      Alpine.store('xProductRecentlyTab', {
        getProductIds() {
          try {
            const ids = JSON.parse(localStorage.getItem('recently-viewed'));
            return Array.isArray(ids) ? ids : [];
          } catch (error) {
            return [];
          }
        },
        async getProductRecently(sectionId, productId, limit) {
          const ids = this.getProductIds().filter((id) => id && id !== productId).slice(0, limit);
          if (!ids.length) return null;

          const params = new URLSearchParams({
            section_id: sectionId,
            type: 'product',
            q: ids.map((id) => `id:${id}`).join(' OR ')
          });
          const response = await fetch(`${Shopify.routes.root}search?${params}`);
          if (!response.ok) throw new Error(`Request failed with status ${response.status}`);

          const html = new DOMParser().parseFromString(await response.text(), 'text/html');
          return html.getElementById(`x-pr-recent-${sectionId}`);
        },
        clearStory() {
          if (!confirm('Are you sure you want to clear your recently viewed products?')) return false;
          localStorage.removeItem('recently-viewed');
          return true;
        }
      });
    });
  });
}
