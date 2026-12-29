requestAnimationFrame(() => {
  document.addEventListener('alpine:init', () => {
    Alpine.store('xQuickView', {
      sectionId: window.xQuickView.sectionId,
      enabled: window.xQuickView.enabled,
      buttonLabel: window.xQuickView.buttonLabel,
      show_atc_button: window.xQuickView.show_atc_button,
      btn_atc_bottom: window.xQuickView.atc_btn_bottom,
      atc_btn_image_desktop: window.xQuickView.atc_btn_image_desktop,
      show: false,
      loading: false,
      currentVariant: '',
      cachedResults: [],
      cachedfetch: [],
      activeUrl: '',
      chooseOptionRequests: {},
      activeChooseOptionUrl: '',
      listenersAdded: false,
      loadedChooseOptions: [],
      loadedChooseOptionsID: [],
      selected: false,
      loadingChooseOption: false,
      openPopupMobile: false,
      isMiniCart: false,
      hideViewDetail: false,
      hideQuantity: false,
      bundleTarget: '',
      bundleButtonLabel: '',
      bundleAddedLabel: '',
      bundleAddedIds: [],
      bundleStepFull: false,
      bundleChooseOptionLabel: '',
      resetOptionsTimeout: null,
      buttonQuickView: "",
      chooseOptionCard: null,
      quickViewTrigger: null,
      chooseOptionTrigger: null,
      chooseOptionPanel: '',
      applyBundleLabel() {
        if (!this.bundleTarget || !this.bundleButtonLabel) return;
        requestAnimationFrame(() => {
          const content = document.getElementById('quickview-product-content');
          const buttonEl = content?.querySelector('.add_to_cart_button');
          if (!buttonEl) return;
          const textEl = buttonEl.querySelector('.x-atc-text');
          if (!textEl) return;
          const textNode = Array.from(textEl.childNodes).find((node) => node.nodeType === Node.TEXT_NODE && node.textContent.trim() !== '');
          if (!textNode) return;

          const variantId = (document.getElementById('product-form-' + this.sectionId) || content).querySelector('input[name="id"]')?.value;
          if (buttonEl.hasAttribute('disabled')) {
            if (this.bundleChooseOptionLabel && buttonEl.dataset.available === 'true') {
              textNode.textContent = this.bundleChooseOptionLabel;
            }
            return;
          }

          if (this.bundleStepFull) {
            buttonEl.setAttribute('disabled', 'disabled');
            textNode.textContent = this.bundleButtonLabel;
            return;
          }

          if (this.bundleAddedLabel && variantId && this.bundleAddedIds.some((id) => id == variantId)) {
            buttonEl.setAttribute('disabled', 'disabled');
            textNode.textContent = this.bundleAddedLabel;
            return;
          }

          textNode.textContent = this.bundleButtonLabel;
        });
      },
      addListener() {
        if (this.listenersAdded) return;
        this.listenersAdded = true;
        document.addEventListener('cart:items-changed', () => {
          this.cachedResults = [];
        });
        document.addEventListener(`product-page-variant-select:updated:${this.sectionId}`, () => {
          this.applyBundleLabel();
        });
      },
      showBtn(enable, showATCButton, textBtn) {
        this.enabled = enable;
        this.buttonLabel = textBtn;
        this.show_atc_button = showATCButton;
      },
      load(url, el, optionId) {
        this.loading = true;
        if (!this.show) this.buttonQuickView = el;

        requestAnimationFrame(() => {
          setTimeout(() => {
            const variant = document.getElementById('current-variant-' + optionId)?.innerText;
            let productUrl = variant ? `${url}?variant=${variant}&section_id=${this.sectionId}` : `${url}?section_id=${this.sectionId}`;
            productUrl = productUrl.replace(/\s+/g, '');
            this.activeUrl = productUrl;

            if (this.cachedResults[productUrl]) {
              this.renderQuickView(url, this.cachedResults[productUrl]);
              return;
            }
            if (this.cachedfetch[productUrl]) return;
            this.cachedfetch[productUrl] = true;
            fetch(productUrl)
              .then((response) => {
                if (!response.ok) throw new Error(`Quick view request failed: ${response.status}`);
                return response.text();
              })
              .then((response) => {
                const content = new DOMParser().parseFromString(response, 'text/html').getElementById('quickview-product-content')?.innerHTML;
                if (!content) throw new Error('Quick view content not found');
                this.cachedResults[productUrl] = content;
                // Another product may have been requested while this one was loading
                if (this.activeUrl === productUrl) this.renderQuickView(url, content);
              })
              .catch((error) => {
                console.error(error);
                if (this.activeUrl !== productUrl) return;
                if (this.show) {
                  window.location.href = url;
                  return;
                }
                const container = document.getElementById('quickview-product-content');
                if (container) container.innerHTML = '';
                this.loading = false;
              })
              .finally(() => {
                this.cachedfetch[productUrl] = false;
              });
          }, 0)
        });
      },
      renderQuickView(url, content) {
        const container = document.getElementById('quickview-product-content');
        if (container) container.innerHTML = content;
        this.loading = false;
        this.applyBundleLabel();
        document.dispatchEvent(new CustomEvent("quickview:loaded", {
          detail: {
            productUrl: url
          }
        }));
      },
      getChooseOptionsPanel(el, optionId) {
        const id = 'choose-options-' + optionId;
        const card = el.closest('.card-product');
        if (!card) return document.getElementById(id);
        let panel = card.querySelector(`[id="${id}"]`);
        if (panel) return panel;
        const template = document.getElementById('x-choose-options-template');
        if (!template) return document.getElementById(id);
        panel = template.content.firstElementChild.cloneNode(true);
        panel.id = id;
        const anchor = Array.from(card.children).find((node) => node.id.startsWith('x-product-template-'));
        card.insertBefore(panel, anchor || null);
        return panel;
      },
      fetchChooseOptions(urlProduct) {
        if (this.loadedChooseOptions[urlProduct]) return Promise.resolve(this.loadedChooseOptions[urlProduct]);
        if (!this.chooseOptionRequests[urlProduct]) {
          this.chooseOptionRequests[urlProduct] = fetch(urlProduct)
            .then((response) => {
              if (!response.ok) throw new Error(`Choose options request failed: ${response.status}`);
              return response.text();
            })
            .then((text) => {
              const content = new DOMParser().parseFromString(text, 'text/html').getElementById('choose-options-content')?.innerHTML;
              if (!content) throw new Error('Choose options content not found');
              this.loadedChooseOptions[urlProduct] = content;
              return content;
            })
            .finally(() => {
              delete this.chooseOptionRequests[urlProduct];
            });
        }
        return this.chooseOptionRequests[urlProduct];
      },
      showChooseOptionButton(container) {
        const addToCartBtn = container?.querySelector('.add_to_cart_button');
        const iconBtn = container?.querySelector('.label-btn-quickview');
        if (addToCartBtn) addToCartBtn.style.display = 'block';
        if (iconBtn) iconBtn.style.display = 'none';
      },
      loadChooseOptions(url, el, optionId, index) {
        setTimeout(async () => {
          const urlProduct = `${url}?section_id=choose-option&page=${index}`;
          const panel = this.getChooseOptionsPanel(el, optionId);
          const destinationElm = panel?.querySelector('.choose-options');
          const destinationElmMobile = document.getElementById('choose-options-mobile');
          const loadingEl = panel?.querySelector('.icon-loading');
          const isCached = !!this.loadedChooseOptions[urlProduct];
          this.activeChooseOptionUrl = urlProduct;

          if (!isCached) {
            loadingEl?.classList.remove('hidden');
            this.loadingChooseOption = true;
          }

          try {
            const content = await this.fetchChooseOptions(urlProduct);
            const isDesktop = window.xViewport.innerWidth > 767;
            const destination = isDesktop ? destinationElm : destinationElmMobile;
            // The mobile popup is shared by every card, only the last requested product may fill it
            if (!destination || (!isDesktop && this.activeChooseOptionUrl !== urlProduct)) return;

            const isRendered = isDesktop
              ? destination.querySelector('.choose-options-content')
              : this.openPopupMobile && destination.dataset.url === urlProduct && destination.querySelector('.choose-options-content');
            if (!isRendered) {
              const other = isDesktop ? destinationElmMobile : destinationElm;
              if (other) other.innerHTML = '';
              destination.innerHTML = content;
              destination.dataset.url = urlProduct;
            }
            this.showChooseOptionButton(destination);
            requestAnimationFrame(() => {
              this.syncChooseOptionSelection(el.closest('.card-product'), destination);
            });
            if (!isCached) {
              document.dispatchEvent(new CustomEvent("quickview:loaded", {
                detail: {
                  productUrl: url
                }
              }));
            }
          } catch (error) {
            console.error(error);
            // Nothing to show in an opened popup, fall back to the product page
            if (this.activeChooseOptionUrl === urlProduct && (this.openPopupMobile || panel?.offsetParent)) {
              window.location.href = url;
            }
          } finally {
            loadingEl?.classList.add('hidden');
            if (this.activeChooseOptionUrl === urlProduct) this.loadingChooseOption = false;
          }
        }, 0)
      },
      open(isMiniCart = false, options = {}) {
        clearTimeout(this.resetOptionsTimeout);
        if (!this.show) this.quickViewTrigger = document.activeElement !== document.body ? document.activeElement : this.buttonQuickView || null;
        this.show = true;
        this.isMiniCart = isMiniCart;
        this.hideViewDetail = options.hideViewDetail || false;
        this.hideQuantity = options.hideQuantity || false;
        this.bundleTarget = options.bundleTarget || '';
        this.bundleButtonLabel = options.bundleButtonLabel || '';
        this.bundleAddedLabel = options.bundleAddedLabel || '';
        this.bundleAddedIds = options.bundleAddedIds || [];
        this.bundleStepFull = options.bundleStepFull || false;
        this.bundleChooseOptionLabel = options.bundleChooseOptionLabel || '';
        this.applyBundleLabel();
        Alpine.store('xOverlay').open();
        document.dispatchEvent(new CustomEvent("quickview:open"));
      },
      close() {
        this.show = false;
        this.buttonQuickView = '';
        clearTimeout(this.resetOptionsTimeout);
        this.resetOptionsTimeout = setTimeout(() => {
          this.hideViewDetail = false;
          this.hideQuantity = false;
          this.bundleTarget = '';
          this.bundleButtonLabel = '';
          this.bundleAddedLabel = '';
          this.bundleAddedIds = [];
          this.bundleStepFull = false;
          this.bundleChooseOptionLabel = '';
        }, 500);
        if(!Alpine.store('xMiniCart').open) {
          Alpine.store('xOverlay').close();
        }
      },
      closePopupMobile() {
        if (this.openPopupMobile) {
          this.chooseOptionTrigger = null;
        }
        this.openPopupMobile = false;
        this.syncCardSelection(this.chooseOptionCard, document.getElementById('choose-options-mobile'));
      },
      escapeChooseOption(event, el) {
        if (el.closest('#choose-options-mobile')) return;
        event.stopPropagation();
        el.querySelector('.js-close-button')?.click();
      },
      showChooseOption(id, el) {
        const isDesktop = window.xViewport.innerWidth > 767;
        const product = el.closest(".card-product");
        this.chooseOptionTrigger = el;
        this.openPopupMobile = !isDesktop;
        this.chooseOptionCard = product;
        const destinationElm = this.getChooseOptionsPanel(el, id)?.querySelector('.choose-options') || product?.querySelector('.choose-options');
        const destination = isDesktop ? destinationElm : document.getElementById('choose-options-mobile');

        this.showChooseOptionButton(destination);
        requestAnimationFrame(() => {
          this.syncChooseOptionSelection(product, destination);
        });
        const panel = isDesktop && destinationElm ? destinationElm.closest('[id^="choose-options-"]') : null;
        if (panel) this.chooseOptionPanel = panel.id;
        document.dispatchEvent(new CustomEvent("quickview:open"));
      },
      syncChooseOptionSelection(cardEl, destinationEl) {
        if (!cardEl || !destinationEl) return;
        const sourceEl = Array.from(cardEl.querySelectorAll('.x-variants-data-js')).find((node) => !node.closest('.choose-options'));
        const targetEl = destinationEl.querySelector('.x-variants-data-js');
        if (!sourceEl || !targetEl) return;

        const selectedIds = Array.from(sourceEl.querySelectorAll('select option[selected][value], fieldset input:checked'))
          .map((node) => node.dataset.optionValueId)
          .filter(Boolean);
        const selectionKey = selectedIds.join(',');
        if (selectionKey === '' || targetEl.dataset.cardSelection === selectionKey) return;
        targetEl.dataset.cardSelection = selectionKey;

        let changedEl = null;
        selectedIds.forEach((optionValueId) => {
          const match = targetEl.querySelector(`input[data-option-value-id="${CSS.escape(optionValueId)}"], option[data-option-value-id="${CSS.escape(optionValueId)}"]`);
          if (!match) return;
          if (match.tagName === 'OPTION') {
            const select = match.closest('select');
            if (!select || match.selected && match.hasAttribute('selected')) return;
            Array.from(select.options).forEach((option) => option.removeAttribute('selected'));
            match.setAttribute('selected', 'selected');
            match.selected = true;
            changedEl = select;
          } else {
            if (match.checked) return;
            match.checked = true;
            changedEl = match;
          }
        });

        changedEl && changedEl.dispatchEvent(new Event('change', { bubbles: true }));
      },
      syncCardSelection(cardEl, popupEl) {
        if (!cardEl || !popupEl || !cardEl.isConnected) return;
        const sourceEl = popupEl.querySelector('.x-variants-data-js');
        const targetEl = Array.from(cardEl.querySelectorAll('.x-variants-data-js')).find((node) => !node.closest('.choose-options'));
        if (!sourceEl || !targetEl) return;

        let changedEl = null;
        sourceEl.querySelectorAll('select option:checked, fieldset input:checked').forEach((selected) => {
          const optionValueId = selected.dataset.optionValueId;
          let match = optionValueId
            ? targetEl.querySelector(`input[data-option-value-id="${CSS.escape(optionValueId)}"], option[data-option-value-id="${CSS.escape(optionValueId)}"]`)
            : null;
          if (!match) {
            const optionTitle = selected.closest('[data-option-title]')?.dataset.optionTitle;
            const group = optionTitle && Array.from(targetEl.querySelectorAll('[data-option-title]')).find((node) => node.dataset.optionTitle === optionTitle);
            match = group ? Array.from(group.querySelectorAll('input[type="radio"], option')).find((node) => node.value === selected.value) : null;
          }
          if (!match) return;
          if (match.tagName === 'OPTION') {
            const select = match.closest('select');
            if (match.selected && match.hasAttribute('selected')) return;
            Array.from(select.options).forEach((option) => option.removeAttribute('selected'));
            match.setAttribute('selected', 'selected');
            match.selected = true;
            changedEl = select;
          } else {
            if (match.checked) return;
            match.checked = true;
            changedEl = match;
          }
        });

        if (!changedEl) return;
        Alpine.$data(targetEl).productSelectMuted = true;
        changedEl.dispatchEvent(new Event('change', { bubbles: true }));
      },
      clickInsideQuickView(evt, $el) {
        if(this.isMiniCart) {
          evt.stopPropagation();
          this.close();
        }
      },
      clickInsideContentQuickView(evt) {
        evt.stopPropagation();
      }
    });
  });
});