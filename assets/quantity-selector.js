if (!window.XTheme.loadedScript.has('quantity-selector.js')) {
  window.XTheme.loadedScript.add('quantity-selector.js');

  requestAnimationFrame(() => {
    document.addEventListener('alpine:init', () => {
      Alpine.data('xQuantitySelector', (
        productId,
        sectionId,
        qtyRuleMin,
        qtyRuleMax,
        isQtyRule,
        currencyCodeEnable,
        moneyWithCurrency,
        moneyFormat,
        quantityPriceBreaks = [],
        cartQtyVariant = 0,
        isTrackedInventory = false,
        inventoryQuantity = 0
      ) => ({
        qty: qtyRuleMin,
        min: qtyRuleMin,
        max: qtyRuleMax,
        inventoryQuantity: inventoryQuantity,
        errInventory: false,
        errIncrement: false,
        errMax: false,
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
          this.max = source.hasAttribute('max') ? Number(source.getAttribute('max')) : null;
          ['min', 'max', 'step'].forEach((attr) => {
            if (source.hasAttribute(attr)) input.setAttribute(attr, source.getAttribute(attr));
            else input.removeAttribute(attr);
          });
          const sourceRoot = source.closest('[x-data]');
          this.$el.querySelectorAll('.quantity-err [class*="quantity-err-"]').forEach((message) => {
            const sourceMessage = sourceRoot?.querySelector(`.${[...message.classList].find((name) => name.startsWith('quantity-err-'))}`);
            if (sourceMessage) message.textContent = sourceMessage.textContent;
          });
          this.validate(Number(input.value), Number(input.step) || 1);
        },
        stockLimit() {
          const limits = [];
          if (this.max != null) limits.push(this.max - cartQtyVariant);
          if (isTrackedInventory) limits.push(this.inventoryQuantity - cartQtyVariant);
          return limits.length ? Math.max(Math.min(...limits), 0) : null;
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
        minus(value) {
          if (this.qty - value <= this.min) {
            this.qty = this.min;
          } else {
            this.qty = parseInt(this.qty);
            (this.qty == 1) ? this.qty = 1 : this.qty = Math.ceil((this.qty - value) / value) * value;
          }
          this.errIncrement = false;
          this.errMax = false;
          this.errInventory = false;
          this.updatePrice();
        },
        plus(value) {
          const step = value > 0 ? value : 1;
          if(Number(this.qty) + value >= (this.max - cartQtyVariant) && isQtyRule) {
            this.qty = parseInt(this.max - cartQtyVariant);
          } else if (Number(this.qty) + step >= (this.inventoryQuantity - cartQtyVariant) && isTrackedInventory) {
            this.qty = parseInt(Math.floor((this.inventoryQuantity - cartQtyVariant) / step) * step);
          } else {
            this.qty = parseInt(this.qty);
            this.qty = this.qty - this.qty % value + value;
          }
          if (this.qty < this.min) this.qty = this.min;
          this.errIncrement = false;
          this.errMax = false;
          this.errInventory = false;
          this.updatePrice();
        },
        invalid(el, qtyRuleIncrement) {
          const number = parseFloat(el.value);
          if (!Number.isInteger(number) || number < 1) {
            this.qty = this.min;
            this.updatePrice();
          }
          if (this.validate(number, qtyRuleIncrement)) this.updatePrice();
        },
        validate(number, qtyRuleIncrement) {
          this.errIncrement = false;
          this.errMax = false;
          this.errInventory = false;
          if (this.max != null && number > (this.max - cartQtyVariant)) {
            this.errMax = true;
          } else if (number > (this.inventoryQuantity - cartQtyVariant) && isTrackedInventory) {
            this.errInventory = true;
          } else if (number % qtyRuleIncrement != 0) {
            this.errIncrement = true;
          }
          return !(this.errIncrement || this.errMax || this.errInventory);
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
          for (let i = 0; i < quantityPriceBreaks.length; i++) {
            if ((Number(this.qty) + cartQtyVariant) >= quantityPriceBreaks[i].minimum_quantity) {
              currentPrice = quantityPriceBreaks[i].price;
            }
          }
          update('.add_to_cart_button .main-product-price .price', formatMoney(currentPrice * this.qty));
          update('.add_to_cart_button .main-product-price .price-sale', formatMoney(currentPrice * this.qty));
          update('.add_to_cart_button .main-product-price .price-compare', formatMoney(compareAtPrice * this.qty));
          if (quantityPriceBreaks.length > 0) {
            update('.add_to_cart_button .main-product-price .unit-price', formatMoney(currentPrice));
            update(`#price-${sectionId}-${productId}`, formatMoney(currentPrice));
          }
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