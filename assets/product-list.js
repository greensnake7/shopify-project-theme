if (!window.XTheme.loadedScript.has('product-list.js')) {
  window.XTheme.loadedScript.add('product-list.js');

  requestAnimationFrame(() => {
    document.addEventListener('alpine:init', () => {
      Alpine.data('xProductsList', () => ({
        loading: false,
        errorMessage: '',
        showModal: false,
        activeList: '',
        // Variant cards of the open list: card id => the selected variant can be added
        readyCards: {},
        trigger: null,
        openVariants(listId, trigger) {
          this.activeList = listId;
          this.errorMessage = '';
          this.trigger = trigger;
          this.showModal = true;
          Alpine.store('xOverlay').open();
          this.$nextTick(() => this.$refs.closeModal?.focus());
        },
        closeVariants() {
          if (!this.showModal) return;
          this.showModal = false;
          if (!Alpine.store('xMiniCart').open) Alpine.store('xOverlay').close();
          this.trigger?.focus({ preventScroll: true });
        },
        canAddAll() {
          const cards = Object.values(this.readyCards);
          return cards.length > 0 && cards.every(Boolean);
        },
        getItems(listId) {
          const forms = document.querySelectorAll(`[data-product-list="${listId}"] form`);
          return Array.from(forms).map((form) => {
            const item = { id: '', quantity: 1, properties: {} };
            for (const [name, value] of new FormData(form).entries()) {
              const property = name.match(/^properties\[(.+)\]$/);
              if (name === 'id') item.id = value;
              if (property && value !== '') {
                item.properties[property[1]] = value.replace('time_to_cut_off', Alpine.store('xEstimateDelivery').noti);
              }
            }
            return item;
          }).filter((item) => item.id);
        },
        showError(message) {
          this.errorMessage = message || window.XTheme.cart_error;
          document.dispatchEvent(new CustomEvent('product:add-failed', {
            detail: { errorMessage: this.errorMessage }
          }));
        },
        async addAll(listId) {
          if (this.loading) return;
          const items = this.getItems(listId);
          if (!items.length) return;

          this.activeList = listId;
          this.errorMessage = '';
          this.loading = true;

          const cartHelper = Alpine.store('xCartHelper');
          try {
            await cartHelper.withCartLock(async () => {
              const request = await fetch(window.Shopify.routes.root + 'cart/add.js', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
                body: JSON.stringify({
                  items: items,
                  sections: cartHelper.getSectionsToRender().map((section) => section.id),
                  sections_url: window.location.pathname
                })
              });
              const response = await cartHelper.cartJson(request);
              if (response.status) {
                this.showError(response.description || response.message);
                return;
              }

              this.closeVariants();
              await cartHelper.reRenderSections(response.sections);
              const cartNoti = Alpine.store('xCartNoti');
              if (cartNoti && cartNoti.enable) {
                cartNoti.setItem(response);
              } else {
                Alpine.store('xMiniCart').openCart();
              }
              cartHelper.currentItemCount = parseInt(document.getElementById('cart-icon-bubble')?.innerHTML) || 0;
              document.dispatchEvent(new CustomEvent('cart:items-changed'));
              document.dispatchEvent(new CustomEvent('cart:redirect'));
              document.dispatchEvent(new CustomEvent('product:added', {
                detail: { product: response.items }
              }));
            });
          } catch (error) {
            console.error('Error:', error);
            this.showError();
          } finally {
            this.loading = false;
          }
        }
      }));

      // One product of the variant popup. Must be rendered inside xProductsList and wrap xVariantSelectCard
      Alpine.data('xProductsListCard', (cardId, productUrl) => ({
        updating: false,
        onUpdated: null,
        init() {
          this.readyCards[cardId] = false;
          this.onUpdated = (event) => {
            this.updating = false;
            this.readyCards[cardId] = !!event.detail.currentVariant?.available;
          };
          document.addEventListener(`product-card-variant-select:updated:${cardId}:${productUrl}`, this.onUpdated);
        },
        destroy() {
          document.removeEventListener(`product-card-variant-select:updated:${cardId}:${productUrl}`, this.onUpdated);
          delete this.readyCards[cardId];
        },
        // The form still holds the previous variant until the new one is loaded
        onSelect(canLoad) {
          this.readyCards[cardId] = false;
          this.updating = canLoad;
        }
      }));
    });
  });
}
