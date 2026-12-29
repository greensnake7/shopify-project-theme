if (!window.XTheme.loadedScript.has('coupon-code.js')) {
  window.XTheme.loadedScript.add('coupon-code.js');
  
  requestAnimationFrame(() => {
    document.addEventListener("alpine:init", () => {
      Alpine.data("xCouponCodeList", (sectionId) => ({
        loading: true,
        load() {
          this.loading = true;
          let url = `${window.location.pathname}?section_id=${sectionId}`;
          fetch(url, {
            method: 'GET'
          }).then(
            response => response.text()
          ).then(responseText => {
            const html = (new DOMParser()).parseFromString(responseText, 'text/html');
            const contentId = `x-promo-code-list-${sectionId}`;
            const newContent = html.getElementById(contentId);
            if (newContent && !document.getElementById(contentId)) {
              container.appendChild(newContent);
            }
            this.loading = false;
          })
        }
      }));
      
      Alpine.data("xCouponCode", (freeShippingCodes) => ({
        copySuccess: false,
        loading: false,
        disableCoupon: false,
        disableComing: false,
        discountCode: "",
        errorMessage: false,
        appliedDiscountCode: false,
        onDiscountCodeChange: null,
        emptyCartErrorTimer: null,
        requestFailed: false,
        load(discountCode) {
          this.setAppliedButton(discountCode)
          if (this.onDiscountCodeChange) {
            document.removeEventListener(`cart:discount-code:change`, this.onDiscountCodeChange)
          }
          this.onDiscountCodeChange = () => { this.setAppliedButton(discountCode) };
          document.addEventListener(`cart:discount-code:change`, this.onDiscountCodeChange)
        },
        destroy() {
          if (this.onDiscountCodeChange) {
            document.removeEventListener(`cart:discount-code:change`, this.onDiscountCodeChange)
            this.onDiscountCodeChange = null;
          }
          clearTimeout(this.emptyCartErrorTimer);
        },
        copyCode() {
          if (this.copySuccess) return;

          const discountCode = this.$refs.code_value.textContent.trim();
          navigator.clipboard.writeText(discountCode).then(
            () => {
              this.copySuccess = true;
              const copyEvent = new Event('copy');
              document.dispatchEvent(copyEvent);
              
              setTimeout(() => {
                this.copySuccess = false;
              }, 5000);
            },
            () => {
              this.showTooltip(this.$el);
            }
          );
        },
        showTooltip(el) {
          const tooltip = document.createElement("div");
          el.classList.add("relative", "pointer-events-none");
          if (el.classList.contains('overflow-hidden')) {
            el.classList.remove('overflow-hidden');
            var classOverflow = true;
          }
          tooltip.className = "tooltip-copy";
          let text = el.getAttribute("data-message");
          tooltip.innerHTML = `<span class="line-clamp-2">${text}</span>`;
          el.appendChild(tooltip);
          setTimeout(() => {
            tooltip.remove();
            el.classList.remove("relative", "pointer-events-none");
            classOverflow && el.classList.add("overflow-hidden");
          }, 3000);
        },
        showEmptyCartError() {
          const elementError = this.$el.closest('.promo-code-item')?.querySelector('.error-message');
          this.errorMessage = true;
          clearTimeout(this.emptyCartErrorTimer);
          if (!elementError) {
            Alpine.store('xCouponCodeDetail').showMessage('discountFaild', 5000);
            this.emptyCartErrorTimer = setTimeout(() => {
              this.errorMessage = false;
            }, 5000);
            return;
          }
          elementError.classList.remove('hidden', 'opacity-0');
          elementError.classList.add('block', 'opacity-100');
          this.emptyCartErrorTimer = setTimeout(() => {
            this.errorMessage = false;
            elementError.classList.remove('block', 'opacity-100');
            elementError.classList.add('hidden', 'opacity-0');
          }, 3000);
        },
        applyCouponCode(code, isCart=false) {
          const detail = Alpine.store('xCouponCodeDetail');
          const discountCode = String(code || '').trim();
          if (!discountCode || this.loading) return;

          detail.clearMessages();
          this.requestFailed = false;
          if (freeShippingCodes && detail.hasCode(freeShippingCodes, discountCode)) {
            detail.showMessage('freeShippingApplied', 5000);
            return;
          }

          this.loading = true;
          return Alpine.store('xCartHelper').withCartLock(() => detail.fetchCart().then((cart) => {
            const currentCodes = detail.getCartCodes(cart);
            if (detail.hasCode(currentCodes, discountCode)) {
              detail.setAppliedCodes(currentCodes);
              detail.showMessage('discountApplied', 3000);
              const discountField = document.getElementById("x-cart-discount-field");
              if (discountField) discountField.value = '';
              this.discountCode = '';
              return;
            }

            if (cart.item_count === 0) {
              detail.cartEmpty = true;
              this.showEmptyCartError();
              return;
            }

            return detail.updateDiscount([...currentCodes, discountCode]).then((response) => {
              const applied = detail.hasCode(detail.appliedDiscountCodes, discountCode);
              detail.showMessage(applied ? 'discountCorrect' : 'discountFaild', applied ? 3000 : 5000);
              if (isCart == false) {
                this.errorMessage = false;
                if (response.item_count > 0) Alpine.store('xMiniCart').openCart();
              }
            });
          }).catch((error) => {
            console.error('Error:', error);
            this.requestFailed = true;
            detail.showMessage('requestFailed', 5000);
          }).finally(() => {
            this.loading = false;
            detail.removedDiscountCode = '';
          }));
        },
        handleScheduleCoupon(el) {
          let settings = xParseJSON(el.getAttribute('x-countdown-data'));
          let timeSettings = Alpine.store('xHelper').handleTime(settings);
          if (timeSettings.distance < 0 && settings.set_end_date) {
            this.disableCoupon = true;
          } else if ( timeSettings.startTime > timeSettings.now) {
            this.disableCoupon = true;
            this.disableComing = true;
          }
        },
        onChange() {
          this.discountCode = this.$el.value;
        },
        applyDiscountToCart() {
          this.applyCouponCode(this.discountCode, true);
        },
        undoRemoveDiscount() {
          this.applyCouponCode(Alpine.store('xCouponCodeDetail').removedDiscountCode, true);
        },
        setAppliedButton(discountCode) {
          let appliedDiscountCodes = JSON.parse(JSON.stringify(Alpine.store('xCouponCodeDetail').appliedDiscountCodes))
          const currentCode = discountCode ? discountCode.toLowerCase() : '';
          if (currentCode && appliedDiscountCodes.some(code => String(code).toLowerCase() === currentCode)) {
            this.appliedDiscountCode = true;
          } else {
            this.appliedDiscountCode = false;
          }
        }
      }));

      Alpine.store('xCouponCodeDetail', {
        show: false,
        promoCodeDetail: {},
        sectionID: "",
        discountCodeApplied: "",
        appliedDiscountCodes: [],
        removedDiscountCode: '',
        cachedResults: [],
        loading: false,
        cartEmpty: null,
        discountFaild: false,
        discountApplied: false,
        freeShippingApplied: false,
        discountCorrect: false,
        requestFailed: false,
        messageTimer: null,
        syncId: 0,
        init() {
          const idle = window.requestIdleCallback || ((cb) => setTimeout(cb, 1000));
          idle(() => this.syncCart());
          document.addEventListener('cart:items-changed', () => this.syncCart());
        },
        handleCouponSelect(shopUrl) {
          var _this = this;
          const promoCodeDetail = JSON.parse(JSON.stringify(this.promoCodeDetail));
  
          document.addEventListener('shopify:section:select', function(event) {
            if (event.target.classList.contains('section-promo-code') == false) {
              if (window.Alpine) {
                _this.close();
              } else {
                document.addEventListener('alpine:initialized', () => {
                  _this.close();
                });
              }
            }
          })

          if(promoCodeDetail && promoCodeDetail.blockID && promoCodeDetail.sectionID) {
            this.promoCodeDetail = xParseJSON(document.getElementById('x-data-promocode-' + promoCodeDetail.blockID).getAttribute('x-data-promocode'));
            let contentContainer = document.getElementById('PromoCodeContent-' + this.promoCodeDetail.sectionID);
            if (this.cachedResults[this.promoCodeDetail.blockID]) {
              contentContainer.innerHTML = this.cachedResults[this.promoCodeDetail.blockID];
              return true;
            }
            if (this.promoCodeDetail.page != '') {
              let url = `${shopUrl}/pages/${this.promoCodeDetail.page}`;
              fetch(url, {
                method: 'GET'
              }).then(
                response => response.text()
              ).then(responseText => {
                const html = (new DOMParser()).parseFromString(responseText, 'text/html');
                contentContainer.innerHTML = html.querySelector(".page__container .page__body")?.innerHTML;
              })
            } else if (this.promoCodeDetail.details != '') {
              contentContainer.innerHTML = this.promoCodeDetail.details;
              contentContainer.innerHTML = contentContainer.textContent;
            }
          }
        },
        load(el, blockID, shopUrl) {
          this.promoCodeDetail = xParseJSON(el.closest('#x-data-promocode-' + blockID).getAttribute('x-data-promocode'));
          let contentContainer = document.getElementById('PromoCodeContent-' + this.promoCodeDetail.sectionID);
          this.sectionID = this.promoCodeDetail.sectionID;
          if (this.cachedResults[blockID]) {
            contentContainer.innerHTML = this.cachedResults[blockID];
            return true;
          }
          if (this.promoCodeDetail.page != '') {
            this.loading = true;
            let url = `${shopUrl}/pages/${this.promoCodeDetail.page}`;
            fetch(url, {
              method: 'GET'
            }).then(
              response => response.text()
            ).then(responseText => {
              const html = (new DOMParser()).parseFromString(responseText, 'text/html');
              const content = html.querySelector(".page__container .page__body")?.innerHTML;
              contentContainer.innerHTML = content;
              this.cachedResults[blockID] = content;
            }).finally(() => {
              this.loading = false;
            })
          } else if (this.promoCodeDetail.details != '') {
            contentContainer.innerHTML = this.promoCodeDetail.details;
            contentContainer.innerHTML = contentContainer.textContent;
          }
        },
        showPromoCodeDetail() {
          this.show = true;
          Alpine.store('xOverlay').open();
        },
        close() {
          this.show = false;
          Alpine.store('xOverlay').close();
        },
        removeDiscountCode(el, isCart=false) {
          if (this.loading) return;
          this.clearMessages();

          const discountCode = el.closest('li.x-discount').querySelector('.discount-title:not(.hidden)').textContent.trim();

          this.loading = true;
          return Alpine.store('xCartHelper').withCartLock(() => this.fetchCart().then((cart) => {
            const remainingCodes = this.getCartCodes(cart).filter((code) => !this.hasCode([code], discountCode));
            return this.updateDiscount(remainingCodes);
          }).then((response) => {
            this.removedDiscountCode = discountCode;
            if (isCart == false && response.item_count > 0) Alpine.store('xMiniCart').openCart();
          }).catch((error) => {
            console.error('Error:', error);
            this.showMessage('requestFailed', 5000);
          }).finally(() => {
            this.loading = false;
          }));
        },
        clearRemovedDiscount() {
          this.removedDiscountCode = '';
        },
        hasCode(codes, discountCode) {
          const currentCode = String(discountCode).trim().toLowerCase();
          return codes.some((code) => String(code).trim().toLowerCase() === currentCode);
        },
        clearMessages() {
          clearTimeout(this.messageTimer);
          ['discountFaild', 'discountApplied', 'discountCorrect', 'freeShippingApplied', 'requestFailed'].forEach((name) => {
            this[name] = false;
          });
        },
        showMessage(name, duration) {
          this.clearMessages();
          this[name] = true;
          this.messageTimer = setTimeout(() => {
            this[name] = false;
          }, duration);
        },
        fetchCart() {
          return fetch(`${Shopify.routes.root}cart.js`, { cache: 'no-store' }).then((response) => {
            if (!response.ok) throw new Error(`Cart request failed: ${response.status}`);
            return response.json();
          });
        },
        // The cart is the source of truth, the cookie is only used when the cart does not return its codes
        getCartCodes(cart) {
          if (!Array.isArray(cart.discount_codes)) {
            this.getDiscountCode();
            return this.appliedDiscountCodes.slice();
          }
          return cart.discount_codes.filter((code) => code.applicable).map((code) => code.code);
        },
        setAppliedCodes(codes) {
          this.syncId++;
          this.appliedDiscountCodes = codes;
          document.dispatchEvent(new CustomEvent(`cart:discount-code:change`));
        },
        syncCart() {
          const syncId = ++this.syncId;
          return this.fetchCart().then((cart) => {
            if (syncId !== this.syncId) return;
            this.cartEmpty = cart.item_count === 0;
            this.setAppliedCodes(this.getCartCodes(cart));
          }).catch(() => {});
        },
        updateDiscount(codes) {
          return fetch(`${Shopify.routes.root}cart/update.js`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              "discount": codes.join(','),
              "sections":  Alpine.store('xCartHelper').getSectionsToRender().map((section) => section.id)
            }),
          }).then((response) => {
            return Alpine.store('xCartHelper').cartJson(response);
          }).then((response) => {
            if (response.status == '422') throw new Error(response.description || response.message);
            Alpine.store('xCartHelper').reRenderSections(response.sections);
            Alpine.store('xCartHelper').currentItemCount = response.item_count;
            this.cartEmpty = response.item_count === 0;
            const appliedCodes = this.getCartCodes(response);
            document.cookie = `discount_code=${appliedCodes.map(encodeURIComponent).join(',')}; path=/`;
            this.setAppliedCodes(appliedCodes);
            return response;
          });
        },
        getDiscountCode() {
          const cookieValue = document.cookie.match('(^|;)\\s*' + 'discount_code' + '\\s*=\\s*([^;]+)');
          if (!cookieValue) return;
          let codes = cookieValue.pop();
          try {
            codes = decodeURIComponent(codes);
          } catch (error) {}
          this.appliedDiscountCodes = codes.split(",");
        }
      });
    });
  });
}