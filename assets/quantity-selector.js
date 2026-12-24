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
        min: 1,
        inventoryQuantity: inventoryQuantity,
        errInventory: false,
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
          const message = this.$el.querySelector('.quantity-err-inventory');
          const sourceMessage = source.closest('[x-data]')?.querySelector('.quantity-err-inventory');
          if (message && sourceMessage) message.textContent = sourceMessage.textContent;
          this.validate(Number(input.value));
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
          this.qty = Math.max((parseInt(this.qty) || this.min) - 1, this.min);
          this.errInventory = false;
          this.updatePrice();
        },
        plus() {
          let next = (parseInt(this.qty) || 0) + 1;
          const limit = this.stockLimit();
          if (limit != null && next > limit) next = limit;
          this.qty = Math.max(next, this.min);
          this.errInventory = false;
          this.updatePrice();
        },
        invalid(el) {
          const number = parseFloat(el.value);
          if (!Number.isInteger(number) || number < this.min) {
            this.qty = this.min;
            this.updatePrice();
          }
          if (this.validate(number)) this.updatePrice();
        },
        validate(number) {
          const limit = this.stockLimit();
          this.errInventory = limit != null && number > limit;
          return !this.errInventory;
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
          update('.add_to_cart_button .main-product-price .price', formatMoney(unitPrice * this.qty));
          update('.add_to_cart_button .main-product-price .price-sale', formatMoney(unitPrice * this.qty));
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