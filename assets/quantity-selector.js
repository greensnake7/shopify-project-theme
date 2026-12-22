if (!window.XTheme.loadedScript.has('quantity-selector.js')) {
  window.XTheme.loadedScript.add('quantity-selector.js');

  requestAnimationFrame(() => {
    document.addEventListener('alpine:init', () => {
      Alpine.data('xQuantitySelector', (
        productId,
        sectionId,
        currencyCodeEnable,
        moneyWithCurrency,
        moneyFormat,
        cartQtyVariant = 0,
        isTrackedInventory = false,
        inventoryQuantity = 0
      ) => ({
        qty: 1,
        inventoryQuantity: inventoryQuantity,
        init() {
          const input = this.$el.querySelector('input[name="quantity"]');
          if (sectionId && input?.id && input.dataset.inventoryQuantity !== undefined) {
            this.variantUpdatedEvent = `product-page-variant-select:updated:${sectionId}`;
            this.onVariantUpdated = (e) => this.syncVariant(input, e.detail?.html);
            document.addEventListener(this.variantUpdatedEvent, this.onVariantUpdated);
          }
          const formId = input?.getAttribute('form');
          if (!formId) return;
          this.quantityCheckEvent = `product:quantity-check:${formId}`;
          this.onQuantityCheck = (e) => {
            if (!this.$el.isConnected) return;
            const limit = this.stockLimit();
            if (limit != null && Number(this.qty) > limit) e.detail.limit = limit;
          };
          document.addEventListener(this.quantityCheckEvent, this.onQuantityCheck);
        },
        destroy() {
          if (this.onQuantityCheck) {
            document.removeEventListener(this.quantityCheckEvent, this.onQuantityCheck);
            this.onQuantityCheck = null;
          }
          if (this.onVariantUpdated) {
            document.removeEventListener(this.variantUpdatedEvent, this.onVariantUpdated);
            this.onVariantUpdated = null;
          }
        },
        syncVariant(input, html) {
          if (!this.$el.isConnected || !html) return;
          const source = html.getElementById(input.id);
          if (!source || source.dataset.inventoryQuantity === undefined) return;
          this.inventoryQuantity = Number(source.dataset.inventoryQuantity) || 0;
          isTrackedInventory = source.dataset.trackedInventory === 'true';
          cartQtyVariant = Number(source.dataset.cartQty) || 0;
          input.min = 1;
          input.step = 1;
          input.removeAttribute('max');
          this.validate(Number(input.value), Number(input.step) || 1);
        },
        stockLimit() {
          return isTrackedInventory ? Math.max(this.inventoryQuantity - cartQtyVariant, 0) : null;
        },
        initQtyChangeEvent(selector) {
          this.$nextTick(() => {
            this.qty = document.getElementById(selector)?.value;
            document.addEventListener(`product:quantity-changed-${sectionId}`, (e) => {
              this.qty = e.detail.quantity;
              this.updatePrice();
            })
          });
        },
        minus() {
          this.qty = Math.max(Number(this.qty) - 1, 1);
          this.updatePrice();
        },
        plus() {
          const limit = this.stockLimit();
          const nextQty = Number(this.qty) + 1;
          this.qty = limit != null ? Math.min(nextQty, limit) : nextQty;
          this.updatePrice();
        },
        validate(number) {
          const limit = this.stockLimit();
          return limit == null || number <= limit;
        },
        invalid(el) {
          const number = Number.parseInt(el.value, 10);
          const limit = this.stockLimit();
          this.qty = !Number.isInteger(number) || number < 1 ? 1 : limit != null ? Math.min(number, limit) : number;
          this.updatePrice();
        },
        updatePrice() {
          const productTemplate = document.getElementById(`x-product-template-${productId}-${sectionId}`);
          if (!productTemplate) return;
          const moneyFormatType = currencyCodeEnable ? moneyWithCurrency : moneyFormat;
          const formatMoney = (amount) => Alpine.store('xHelper').formatMoney(amount, moneyFormatType);
          const update = (selector, value) => {
            productTemplate.querySelectorAll(selector).forEach((el) => el.innerHTML = value);
          };
          const unitPrice = Number(productTemplate.querySelector('.target-price')?.innerHTML) || 0;
          const compareAtPrice = Number(productTemplate.querySelector('.target-compare-at-price')?.innerHTML) || 0;
          let currentPrice = unitPrice;
          update('.add_to_cart_button .main-product-price .price', formatMoney(currentPrice * this.qty));
          update('.add_to_cart_button .main-product-price .price-sale', formatMoney(currentPrice * this.qty));
          update('.add_to_cart_button .main-product-price .price-compare', formatMoney(compareAtPrice * this.qty));
          document.dispatchEvent(new CustomEvent(`quantity:changed-${sectionId}`, {
            detail: {
              qty: this.qty
            }
          }));
        },
      }));
    })
  });
}