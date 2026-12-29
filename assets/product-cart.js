if (!window.XTheme.loadedScript.has('product-cart.js')) {
  window.XTheme.loadedScript.add('product-cart.js');

  requestAnimationFrame(() => {
    document.addEventListener('alpine:init', () => {
      Alpine.data('xProductCart', () => ({
        loading: false,
        errorMessage: false,
        mainHasError: false,
        buttonSubmit: "",
        error_message_wrapper: {},
        stopAction: false,
        insuranceVariantId: '',
        errorTimer: null,
        loadInsurance(id) {
          if (this.insuranceVariantId == '') {
            this.insuranceVariantId = id;
          }
        },
        showError(message) {
          const text = message || window.XTheme.cart_error;
          this.errorMessage = true;
          clearTimeout(this.errorTimer);
          this.errorTimer = setTimeout(() => {
            this.errorMessage = false;
          }, 3000);
          if (this.$refs.error_message) this.$refs.error_message.textContent = text;
          if (this.$refs.error_message_mobile) this.$refs.error_message_mobile.textContent = text;
        },
        overStockLimit() {
          const formId = this.$refs.product_form?.getAttribute('id');
          if (!formId) return false;
          const check = { limit: null };
          document.dispatchEvent(new CustomEvent(`product:quantity-check:${formId}`, { detail: check }));
          if (check.limit == null) return false;
          this.showError(window.XTheme.cart_quantity_error_html.replace('[quantity]', check.limit));
          return true;
        },
        scrollToAtcBtn(btnId) {
          const originalAtcBtn = document.querySelector(`#${btnId}`);
          Alpine.store("xHeader")?.suppressScroll?.();
          originalAtcBtn.scrollIntoView({
            behavior: "smooth",
            block: 'center',
            inline: 'center'
          })
        },
        async addToCart(e, required, quickView, sticky) {
          const addToBundle = quickView && Alpine.store('xQuickView') && Alpine.store('xQuickView').bundleTarget;
          e.preventDefault();
          if (!addToBundle && this.overStockLimit()) return;
          if (!addToBundle) this.loading = true;

          setTimeout(async () => {
            if (required && !addToBundle) {
              var productInfo = this.$el.closest('.product-info');
              if(sticky){
                productInfo = document.querySelector('.main-product .product-info') || document.querySelector('.product-info');
              }
              if (productInfo) {
                var propertiesInput = productInfo.querySelectorAll(`.customization-picker`);
                this.stopAction = false;
                let scrollStatus = false;
                
                propertiesInput.length && propertiesInput.forEach((input) => {
                  if (input.required && input.value.trim() == '' || input.classList.contains("validate-checkbox")) {
                    input.classList.add("required-picker");
                    this.stopAction = true;
                    if(!scrollStatus){
                      Alpine.store("xHeader")?.suppressScroll?.();
                      input.parentElement.querySelector('.text-required').scrollIntoView({
                        behavior: 'smooth',
                        block: 'center'
                      });
                      scrollStatus = true;
                    }    
                  } else {
                    input.classList.remove("required-picker");
                  }                
                });              

                if (!this.stopAction) {
                  productInfo.querySelectorAll('.recipient_input').forEach(giftCardInput => {
                    if (!this.stopAction && giftCardInput.required) {
                      this.stopAction = Alpine.$data(giftCardInput.closest('[x-data]')).onChangeInput(giftCardInput);
                      if (this.stopAction) {
                        Alpine.store("xHeader")?.suppressScroll?.();
                        giftCardInput.scrollIntoView({ behavior: 'smooth', block: 'center' });
                      }
                    }
                  });
                }
              }
              if (this.stopAction) {
                setTimeout (() => {
                  this.loading = false;
                }, 500);
                return true;
              }
            }
            if (addToBundle) {
              const bundleTarget = Alpine.store('xQuickView').bundleTarget;
              const selectedVariantEl = document.getElementById('quickview-product-content')?.querySelector('script[type="application/json"][data-selected-variant]');
              const quickViewFormData = new FormData(this.$refs.product_form);

              document.dispatchEvent(new CustomEvent(`quickview:add-to-bundle:${bundleTarget}`, {
                detail: {
                  variant: selectedVariantEl ? JSON.parse(selectedVariantEl.textContent) : null,
                  quantity: Number(quickViewFormData.get('quantity')) || 1
                }
              }));
              Alpine.store('xQuickView').close();
              return true;
            }

            var productForm = this.$el.closest('.product-info') || this.$el.closest('form');
            const mainForm = sticky ? document.getElementById(this.$refs.product_form.getAttribute('id').replace('product-form-sticky-', 'product-form-')) : null;
            let formData = new FormData(this.$refs.product_form);
            const productId = formData.get('product-id');
            var edtElement = productForm ? productForm.querySelector(`.hidden.cart-edt-properties-${productId}`) : null;
            if (!edtElement && mainForm) edtElement = document.querySelector(`.hidden.cart-edt-properties-${productId}[form="${mainForm.id}"]`);
            if (edtElement) {
              edtElement.value = edtElement.value.replace("time_to_cut_off", Alpine.store('xEstimateDelivery').noti)
            }
            formData = new FormData(this.$refs.product_form);

            formData.append(
              'sections',
              Alpine.store('xCartHelper').getSectionsToRender().map((section) => section.id)
            );
            formData.append('sections_url', window.location.pathname);
            const newFormData = new FormData();
            for (let [key, value] of formData.entries()) {
              if (value !== '') {
                newFormData.append(key, value);
              }
            }
            if (mainForm) {
              const stickyKeys = new Set(newFormData.keys());
              for (let [key, value] of new FormData(mainForm).entries()) {
                if (key.startsWith('properties[') && value !== '' && !stickyKeys.has(key)) {
                  newFormData.append(key, value);
                }
              }
            }

            const match = document.cookie.match(/(?:^|;\s*)xtheme_insurance=([^;]*)/);
            let insuranceAdded = false;
            const linkedProductList = newFormData.getAll('properties[_linked_product_id][]');
            const linkedProductListQty = newFormData.getAll('properties[_linked_product_id_qty][]');
            if ((this.insuranceVariantId && !localStorage.getItem('insuranceRemoved') && (!match || match[1].trim() === '')) || (linkedProductList.length > 0) || (linkedProductListQty.length > 0)) {
              const variantId = formData.get('id');
              const productTitle = productForm ? productForm.querySelector(`.product-variant-title-${formData.get('product-id')}-${variantId}`)?.textContent : null
              let additionalOptionData = [];
              if (linkedProductListQty.length > 0) {
                let qty = newFormData.get('quantity');
                linkedProductListQty.forEach(val => {
                  additionalOptionData.push(
                    {
                      id: val,
                      quantity: qty,
                      parent_id: variantId,
                      properties: {
                        "For": productTitle
                      }
                    }
                  );
                });
              }
              if (linkedProductList.length > 0) {
                linkedProductList.forEach(val => {
                  additionalOptionData.push(
                    {
                      id: val,
                      quantity: 1,
                      parent_id: variantId,
                      properties: {
                        "For": productTitle
                      }
                    }
                  );
                });
              }
              if (this.insuranceVariantId && !localStorage.getItem('insuranceRemoved') && (!match || match[1].trim() === '')) {
                insuranceAdded = true;
                additionalOptionData.push(
                  {
                    id: this.insuranceVariantId,
                    quantity: 1
                  }
                );
              }
              if (additionalOptionData.length !== 0) {
                additionalOptionData.forEach((item, index) => {
                  const base = `items[${index}]`;

                  newFormData.append(`${base}[id]`, item.id);
                  newFormData.append(`${base}[quantity]`, item.quantity);

                  if (item.parent_id) {
                    newFormData.append(`${base}[parent_id]`, item.parent_id);
                  }

                  if (item.properties) {
                    Object.entries(item.properties).forEach(([key, value]) => {
                      newFormData.append(`${base}[properties][${key}]`, value);
                    })
                  }
                })
              }
            }

            let resProductId;

            await Alpine.store('xCartHelper').withCartLock(() => fetch(`${XTheme.cart_add_url}`, {
              method:'POST',
              headers: { Accept: 'application/javascript', 'X-Requested-With': 'XMLHttpRequest' },
              body: newFormData
            }).then(reponse => {
              return Alpine.store('xCartHelper').cartJson(reponse);
            }).then(async (response) => {
              if (response.status == '422') {
                document.dispatchEvent(new CustomEvent("product:add-failed", {
                  detail: {
                    errorMessage: response.description
                  }
                }));
                const recipientError = response.errors && typeof response.errors == 'object' && this.$refs.product_form?.querySelector('.recipient-error-message');
                if (recipientError) {
                  this.error_message_wrapper = response.errors;
                  recipientError.classList.remove('hidden');
                } else {
                  this.showError(response.description);
                }
                if (Alpine.store('xMiniCart')) {
                  Alpine.store('xMiniCart').reLoad();
                  document.dispatchEvent(new CustomEvent("cart:items-changed"));
                }
              } else {
                resProductId = response.product_id;
                if (insuranceAdded) document.cookie = `xtheme_insurance=${this.insuranceVariantId}; path=/`;

                if (this.$refs.product_form) {
                  document.dispatchEvent(new CustomEvent(`cart:custom-options:reset:${this.$refs.product_form.getAttribute('id')}`));
                }

                if (Alpine.store('xCartNoti') && Alpine.store('xCartNoti').enable) {
                  Alpine.store('xCartNoti').setItem(response); 
                }
                this.$refs.product_form?.querySelector('.recipient-error-message')?.classList.add('hidden');
                this.error_message_wrapper = {};
      
                const quickViewAddAsBundle = quickView && Alpine.store('xQuickView')?.buttonQuickView?.dataset?.addAsBundle;
                if (Alpine.store('xQuickView') && Alpine.store('xQuickView').show) {
                  Alpine.store('xQuickView').close();
                }
                Alpine.store('xOverlay').close();
                document.dispatchEvent(new CustomEvent("video-popup:close-popup"));
                if (quickViewAddAsBundle || (!quickView && this.$refs.product_form && this.$refs.product_form.querySelector('[data-add-as-bundle="true"]'))) {
                  document.dispatchEvent(new CustomEvent("cart:add-as-bundle"));
                } else {
                  Alpine.store('xCartHelper').reRenderSections(response.sections);
                  if (!Alpine.store('xCartNoti') || !Alpine.store('xCartNoti').enable) {
                    Alpine.store('xMiniCart').openCart();
                  }               
                  Alpine.store('xCartHelper').currentItemCount = parseInt(document.getElementById('cart-icon-bubble').innerHTML);
                  if (Alpine.store('xQuickView')) {
                    Alpine.store('xQuickView').closePopupMobile();
                  }
                  if (!this.$el.closest('#choose-options-mobile')) this.$el.closest('.choose-options')?.getElementsByClassName('js-close-button')[0]?.click();
                  this.$el.closest('.js-product-container')?.getElementsByClassName('js-close-button')[0]?.click();
                  document.dispatchEvent(new CustomEvent("cart:items-changed"));
                  document.dispatchEvent(new CustomEvent("cart:redirect"));
                  document.dispatchEvent(new CustomEvent("product:added", {
                    detail: {
                      product: response
                    }
                  }));
                }
              }
            }).catch((error) => {
              this.showError();
              document.dispatchEvent(new CustomEvent("product:add-failed", {
                detail: {
                  errorMessage: error
                }
              }));
              console.error('Error:', error);
            }).finally(() => {
              document.dispatchEvent(new CustomEvent(`product-card:clear:${resProductId}`));
              this.loading = false;
            }));
          }, 0)
        }
      }))
    });
  });
}
