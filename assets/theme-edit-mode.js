document.addEventListener('alpine:init', () => {
  Alpine.data('xProductMedia', (settings) => ({
    thumbnailOnMouseDown: false,
    thumbnailOfset: 0,
    thumbnailScrollOfset: 0,
    thumbnailGrabbingClass: '',
    zoomIsOpen: false,
    productMediaIsOpen: '',
    videoExternalListened: false,
    xPosition: 0,
    yPosition: 0,
    imageWidth: 0,
    imageHeight: 0,
    startZoom(event) {
      const elem = event.currentTarget;
      const size = elem.getBoundingClientRect();
      this.xOffset = size.left;
      this.yOffset = size.top;
      this.imageWidth = size.width;
      this.imageHeight = size.height;
    },
    updatePosition(event) {
      if (this.imageWidth && this.imageHeight) {
        this.xPosition = ((event.clientX - this.xOffset) / this.imageWidth) * 100;
        this.yPosition = ((event.clientY - this.yOffset)  / this.imageHeight) * 100;
      }
    },
    thumbnailHandleMouseDown(e) {
      this.thumbnailOnMouseDown = true;
      this.thumbnailGrabbingClass = 'cursor-grabbing';
      const thumbnail = e.currentTarget;
      if (settings.thumbnail_direction == 'horizontal') {
        this.thumbnailOfset = e.pageX - thumbnail.offsetLeft;
        this.thumbnailScrollOfset = thumbnail.scrollLeft;
      } else {
        this.thumbnailOfset = e.pageY - thumbnail.offsetTop;
        this.thumbnailScrollOfset = thumbnail.scrollTop;
      }
    },
    thumbnailHandleMouseMove(e) {
      if(!this.thumbnailOnMouseDown) return;
      e.preventDefault();
      const thumbnail = e.currentTarget;
      if (settings.thumbnail_direction == 'horizontal') {
        const x = e.pageX - thumbnail.offsetLeft;
        const walk = (x - this.thumbnailOfset) * 2; 
        thumbnail.scrollLeft = this.thumbnailScrollOfset - walk;
      }
      else {
        const y = e.pageY - thumbnail.offsetTop;
        const walk = (y - this.thumbnailOfset) * 2; 
        thumbnail.scrollTop = this.thumbnailScrollOfset - walk;
      }
    },
    thumbnailHandleMouseLeave() {
      this._thumbnailRemoveGrabing();
    },
    thumbnailHandleMouseUp() {
      this._thumbnailRemoveGrabing();
    },
    _thumbnailRemoveGrabing() {
      this.thumbnailOnMouseDown = false;
      this.thumbnailGrabbingClass = 'md:cursor-grab';
    },
    zoomOpen(position, isSplide) {
      this.zoomIsOpen = true;
      Alpine.store('xOverlay').open();
      setTimeout(() => {
        if (isSplide) {
          const splideEl = document.getElementById(`media-gallery-${settings.section_id}`)
          if (splideEl && splideEl.splide) {
            let nextSlideIndex = 0;
            const childrenArray = Array.from(splideEl.querySelector('.splide__list').children)
            childrenArray.map((item, index) => {
              if (item.getAttribute('x-slide-index') == position) {
                nextSlideIndex = index
              }
            })
            splideEl.splide.go(nextSlideIndex);
          }
          document.addEventListener(`zoom-image-ready:${settings.section_id}`, () => {
            if (splideEl && splideEl.splide) {
              let nextSlideIndex = 0;
              const childrenArray = Array.from(splideEl.querySelector('.splide__list').children)
              childrenArray.map((item, index) => {
                if (item.getAttribute('x-slide-index') == position) {
                  nextSlideIndex = index
                }
              })
              splideEl.splide.go(nextSlideIndex);
            }
          });
        }
        else {
          document.getElementById(position + '-image-zoom-' + settings.section_id).scrollIntoView({ behavior: 'smooth', block: 'start' })
          document.documentElement.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        }
      }, 200);
    },
    zoomClose() {
      this.zoomIsOpen = false;
      if (!Alpine.store('xQuickView')?.show) Alpine.store('xOverlay').close();
    },
    
    videoHandleIntersect() {
      if (settings.video_autoplay) {
        Alpine.store('xVideo').play(this.$el);
      }
    },
    productModelInit() {
      window.Shopify.loadFeatures([
        {
          name: 'shopify-xr',
          version: '1.0',
          onLoad: this._productModelSetupShopifyXR,
        },
      ]);
    },
    _productModelSetupShopifyXR() {
      const setup = () => {
        document.querySelectorAll('[id^="ProductJSON-"]').forEach((modelJSON) => {
          window.ShopifyXR.addModels(JSON.parse(modelJSON.textContent));
          modelJSON.remove();
        });
        window.ShopifyXR.setupXRElements();
      }

      if (!window.ShopifyXR) {
        document.addEventListener('shopify_xr_initialized', () => {
          setup();
        });
        return;
      }
  
      setup();
    },
    productModelLoadMedia() {
      let container = this.$el.parentNode;
      const content = document.createElement('div');
      content.appendChild(container.querySelector('template').content.firstElementChild.cloneNode(true));

      this.$el.classList.add('hidden');
      container.appendChild(content.querySelector('model-viewer'));

      this._productModelLoadViewerUI();
    },
    productModelPauseViewer() {
      if (this.$el.modelViewerUI) this.$el.modelViewerUI.pause();
    },
    _productModelLoadViewerUI() {
      window.Shopify.loadFeatures([
        {
          name: 'model-viewer-ui',
          version: '1.0',
          onLoad: this._productModelSetupViewerUI.bind(this),
        },
      ]);
    },
    _productModelSetupViewerUI(errors) {
      if (errors) return;

      this.$el.parentNode.modelViewerUI
        = new Shopify.ModelViewerUI(this.$el.parentNode.querySelector('model-viewer')); 
    }
  }));

  Alpine.store('xProductRecently', {
    show: false,
    productsToShow: 0,
    productsToShowMax: 10,
    init() {
      if (document.getElementById('shopify-section-recently-viewed')) {
        this.productsToShow = document.getElementById('shopify-section-recently-viewed').getAttribute("x-products-to-show");
      }
    },
    showProductRecently() {
      if (localStorage.getItem("recently-viewed")?.length) {
        this.show = true;
      } else {
        this.show = false;
      }
    },
    setProduct(productViewed) {
      let productList = [];
      if (localStorage.getItem("recently-viewed")?.length) {
        productList = JSON.parse(localStorage.getItem("recently-viewed")); 
        productList = [...productList.filter(p => p !== productViewed)].filter((p, i) => i<this.productsToShowMax);
        this.show = true;
        let newData = [productViewed, ...productList];
        localStorage.setItem('recently-viewed', JSON.stringify(newData))
      } else {
        this.show = false;
        localStorage.setItem('recently-viewed', JSON.stringify([productViewed]));
      }
    },
    getProductRecently(sectionId, productId) {
      let products = [];
      if (localStorage.getItem("recently-viewed")?.length) {
        products = JSON.parse(localStorage.getItem("recently-viewed"));
        products = productId ? [...products.filter(p => p !== productId)] : products;
        products = products.slice(0,this.productsToShow);
      } else {
        return;
      }
      const el = document.getElementById("shopify-section-recently-viewed");
      let query = products.map(value => "id:" + value).join(' OR ');
      var search_url = `${Shopify.routes.root}search?section_id=${ sectionId }&type=product&q=${query}`;
      fetch(search_url).then((response) => {
        if (!response.ok) {
          var error = new Error(response.status);
          console.log(error)
          throw error;
        }

        return response.text();
      })
      .then((text) => {
        const resultsMarkup = new DOMParser().parseFromString(text, 'text/html').getElementById('shopify-section-recently-viewed').innerHTML;
        el.innerHTML = resultsMarkup;
      })
      .catch((error) => {
        throw error;
      })
      .finally(() => {
        requestAnimationFrame(() => {
          window.yotpoWidgetsContainer?.initWidgets?.();
        });
      });
    },
    clearStory() {
      var result = confirm('Are you sure you want to clear your recently viewed products?');
      if (result === true) {
        localStorage.removeItem("recently-viewed");
        this.show = false;
      }
    }
  });

  Alpine.store('xProductRecommendations', {
    loading: false,
    listOfUpsellProducts: [],
    el: '',
    listUpsellId: [],
    productCount: 0,
    async loadUpsell(el, url, listId, limit, maxItems, sectionId) {
      this.el = el;
      this.loading = true;
      this.listOfUpsellProducts = [];
      this.productCount = 0;
      this.listUpsellId = [];         
      for (let i = 0; i < listId.length; i++) {
        if (this.productCount >= maxItems) {
          break;
        }    
        try {
          const response = await fetch(`${url}&product_id=${listId[i]}&limit=${limit}&intent=related`);
          const text = await response.text();
          const html = document.createElement('div');
          html.innerHTML = text;
          const recommendations = html.querySelector('.product-recommendations');
  
          if (recommendations && recommendations.innerHTML.trim().length) {
            const newUpsellProducts = recommendations.querySelectorAll('template[x-teleport="#cart-upsell-drawer"], template[x-teleport="#cart-upsell"]');
            this.listOfUpsellProducts = [...newUpsellProducts, ...this.listOfUpsellProducts];
  
            for (let index = 0; index < this.listOfUpsellProducts.length; index++) {
              if (this.productCount >= maxItems) {
                break;
              }
              
              const element = this.listOfUpsellProducts[index];
              const elementId = new DOMParser().parseFromString(element.innerHTML, 'text/html').querySelector('.hover-text-link, .link-product-variant').id;
              
              if (!this.listUpsellId.includes(elementId)) {
                this.listUpsellId.push(elementId);
                el.appendChild(element);
                this.productCount++;
              }
            }
  
            if (recommendations.classList.contains('main-product')) {
              el.className += ' mb-4 md:mb-6 border-y border-solid accordion empty:border-b-0';
            }
          } else if (recommendations && recommendations.classList.contains('main-product')) {
            recommendations.classList.add("hidden");
            el.innerHTML = recommendations.innerHTML;
          }
        } catch (e) {
          console.error(e);
        } finally {
          requestAnimationFrame(() => {
            document.getElementById(`x-upsell-${sectionId}`)?.splide?.refresh();
            this.loading = false;
          });
        }
      }
      return this.productCount;
    },
    initUpsell(data, sectionId, productCount, columns) {
      if (productCount > 0) {
        data.show = true;
      }
      if (productCount <= columns) {
        data.enable_carousel = false;
        return;
      }
      data.enable_carousel = true;
      setTimeout(() => {
        const splideEl = document.getElementById(`x-upsell-${sectionId}`);
        if (!splideEl) return;
        if (splideEl.splide) {
          splideEl.splide.root.style.setProperty('--progress-bar-end', splideEl.splide.Components.Slides.getLength());
          splideEl.splide.refresh();
        } else {
          splideEl.querySelector('.splide-progress')?.style.setProperty('--progress-bar-end', productCount);
          splideEl.dispatchEvent(new CustomEvent('run-slide', { bubbles: true }));
        }
        const progressBar = splideEl.querySelector('.splide-progress-bar');
        if (progressBar) {
          progressBar.style.marginLeft = '0';
        }
      }, 200);
    },
    load(el, url) {
      this.loading = true;
      fetch(url)
        .then(response => response.text())
        .then(text => {
          const html = document.createElement('div');
          html.innerHTML = text;
          const recommendations = html.querySelector('.product-recommendations');
          const hasProductCard = recommendations && recommendations.getElementsByClassName('x-splide-slide').length > 0;
          if (recommendations && recommendations.innerHTML.trim().length) {
            requestAnimationFrame(() => {
              el.innerHTML = recommendations.innerHTML;
            });
            if (recommendations.classList.contains('main-product')) {
              el.className += ' mb-4 md:mb-6 border-y border-solid accordion empty:border-b-0';
            }
          } else if (recommendations.classList.contains('main-product')) {
            requestAnimationFrame(() => {
              setTimeout(() => {
                recommendations.classList.add("hidden");
                el.innerHTML = recommendations.innerHTML;
              }, 0)
            });
          }
          
          if (!hasProductCard) {
            this.loading = false;
            el.style.display = 'none';
          }
        })
        .catch(e => {
          console.error(e);
          this.loading = false;
        });
    }
  });

  Alpine.data('xProductRecommendationsSection', ({ sectionId, productId, url, limit, showRecentlyViewed }) => ({
    currentTab: 'related',
    relatedLoaded: false,
    relatedHidden: false,
    recentLoaded: false,
    recentLoading: showRecentlyViewed,
    async load() {
      await Promise.all([this.loadRelated(), this.loadRecent()]);
      if (this.relatedLoaded) return;

      if (this.recentLoaded) {
        this.relatedHidden = true;
        this.currentTab = 'recent';
      } else {
        this.hideSection();
      }
    },
    async loadRelated() {
      if (!url) return;
      try {
        const response = await fetch(url);
        if (!response.ok) throw new Error(`Request failed with status ${response.status}`);
        const html = new DOMParser().parseFromString(await response.text(), 'text/html');
        this.relatedLoaded = this.renderList(this.$refs.related, html.getElementById(`x-pr-related-${sectionId}`));
      } catch (error) {
        console.error('Product recommendations:', error);
      }
    },
    async loadRecent() {
      if (!showRecentlyViewed) return;
      try {
        const list = await Alpine.store('xProductRecentlyTab').getProductRecently(sectionId, productId, limit);
        this.recentLoaded = this.renderList(this.$refs.recent, list);
      } catch (error) {
        console.error('Recently viewed products:', error);
      } finally {
        this.recentLoading = false;
      }
    },
    renderList(target, source) {
      if (!source?.querySelector('.x-pr-item')) return false;
      target.innerHTML = source.innerHTML;
      return true;
    },
    select(tab, tabEl) {
      this.currentTab = tab;
      const list = tabEl.parentElement;
      if (list.scrollWidth <= list.clientWidth) return;
      const offset = tabEl.getBoundingClientRect().left - list.getBoundingClientRect().left;
      list.scrollBy({ left: offset - (list.clientWidth - tabEl.offsetWidth) / 2, behavior: 'smooth' });
    },
    clearRecent() {
      if (!Alpine.store('xProductRecentlyTab').clearStory()) return;
      this.recentLoaded = false;
      this.$refs.recent.innerHTML = '';
      if (this.relatedHidden) this.hideSection();
    },
    hideSection() {
      if (window.Shopify?.designMode) return;
      const wrapper = document.getElementById(`shopify-section-${sectionId}`);
      if (wrapper) wrapper.style.display = 'none';
    }
  }));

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

  Alpine.store('xShopifyPaymentBtn', {
    load(e) {
      if (Shopify && Shopify.PaymentButton) {
        Shopify.PaymentButton.init();
      }
    },
  });

  Alpine.data('xVariantSelect', (
    element,
    sectionId,
    isProductPage,
    unavailableText,
    productUrl,
    optionNum,
    cloneSectionId = element.closest('.data-id-section-card') ? element.closest('.data-id-section-card').id : ''
  ) => ({
    loadingEls: '',
    currentVariant: {},
    cachedResults: [],
    handleSectionId: sectionId,
    mediaGallerySource: [],
    optionConnects: [],
    mediaOption: "",
    handleSticky: '',
    initfirstMedia: false,
    onCartItemsChanged: null,
    onStickyVariantUpdated: null,
    init() {
      Array.from(element.querySelectorAll('input')).forEach(input => {
        input.addEventListener('change', (e) => {
          setTimeout(() => { 
            this.updateVariantSelector(e.target.id, e.target.dataset.productUrl);
          }, 0);
        })
      });
      Array.from(element.querySelectorAll('select')).forEach(select => {
        select.addEventListener('change', (e) => {
          setTimeout(() => {
            Array.from(e.target.options).forEach(option => { option.removeAttribute('selected') });
            e.target.options[e.target.selectedIndex].setAttribute('selected', 'selected');
            this.updateVariantSelector(e.target.id, e.target.options[e.target.selectedIndex].dataset.productUrl);
          }, 0)
        })
      });
    },
    _dispatchVariantSelected(html) {
      document.dispatchEvent(new CustomEvent(`product-page-variant-select:updated:${sectionId}`, {
        detail: { html: html }
      }));
    },
    _dispatchUpdateVariant(html="") {
      document.dispatchEvent(new CustomEvent(`product-card-variant-select:updated:${sectionId}`, {
        detail: {
          currentVariant: this.currentVariant,
          html: html
        }
      }));
      document.dispatchEvent(new CustomEvent("variant:change", {
        detail: {
          variant: this.currentVariant
        }
      }));
    },
    _renderDestination(html, selector) {
      const destination = document.getElementById(selector + sectionId);
      const source = html.getElementById(selector + sectionId);
      if (source && destination) destination.innerHTML = source.innerHTML;
    },
    _goToSelectedVariantMedia() {
      let splideEl = document.getElementById("x-product-" + sectionId);
      let slideVariant = ""
      let index = ""
      let activeEL = ""
      if (this.currentVariant !== undefined && this.currentVariant?.featured_media !== undefined) {
        slideVariant = document.getElementsByClassName(this.currentVariant.featured_media.id + '-' + sectionId);
        index = parseInt(slideVariant[0]?.getAttribute('index'));
        activeEL = document.getElementById('postion-image-' + sectionId + '-' + this.currentVariant.featured_media.id);
      } else {
        slideVariant = splideEl.querySelector(".featured-image");
        index = parseInt(slideVariant?.getAttribute('index'));
        activeEL = document.querySelector(`#stacked-${sectionId} .featured-image`);
      }
      
      if (splideEl) {
        if (splideEl.splide && slideVariant) {
          splideEl.splide.go(index)
        } else {
          document.addEventListener(`media-gallery-ready:${sectionId}`, () => {
            if (splideEl.splide)
              splideEl.splide.go(index);
          }, { once: true });
        }
      }

      return activeEL;
    },
    _updateMedia(html) {
      let mediaWithVariantSelected = document.getElementById("product-media-" + sectionId) && document.getElementById("product-media-" + sectionId).dataset.mediaWithVariantSelected;
      
      if (!mediaWithVariantSelected) {
        let activeEL = this._goToSelectedVariantMedia();
        if (!activeEL) return;

        if (html && !mediaWithVariantSelected) {
          let mediaGalleryDestination = html.getElementById(`stacked-${ sectionId }`);
          let mediaGallerySource = document.getElementById(`stacked-${ sectionId }`);

          if (mediaGallerySource && mediaGalleryDestination) {
            let firstChildSource = mediaGallerySource.querySelectorAll('div[data-media-id]')[0];
            let firstChildDestination = mediaGalleryDestination.querySelectorAll('div[data-media-id]')[0];
            if (firstChildDestination.dataset.mediaId != firstChildSource.dataset.mediaId && firstChildSource.dataset.index != 1) {
              let sourceIndex = parseInt(firstChildSource.dataset.index);  
              let positionOld = mediaGallerySource.querySelector(`div[data-media-id]:nth-of-type(${sourceIndex + 1})`);
              mediaGallerySource.insertBefore(firstChildSource, positionOld);
            }

            mediaGallerySource.prepend(activeEL);
          }
        }
      }
      if (mediaWithVariantSelected) {
        this.updateMultiMediaWithVariant();
      }
    },
    _validateOption() {
      const mediaWithOption = document.querySelector(`#shopify-section-${sectionId} [data-media-option]`);
      if (mediaWithOption)
        this.mediaOption = mediaWithOption.dataset.mediaOption.split('_');
    },
    updateMultiMediaWithVariant() {
      this._validateOption();
      if (!this.currentVariant) {
        if (this.initfirstMedia) {
          let productMedia = document.querySelectorAll( `#ProductModal-${ sectionId } [data-media-option], #shopify-section-${ sectionId } [data-media-option]`);
          Array.from(productMedia).reverse().forEach(function(newMedia, position) {
            newMedia.classList.add('media_active');
            if (newMedia.classList.contains('media-slide')) {
              newMedia.classList.add('splide__slide');
            }
          });
        }
        document.dispatchEvent(new CustomEvent(`media-gallery-ready:${sectionId}`));
        return;
      }
      const variantInputs = this.mediaOption.map(option =>
        document.querySelector(`#shopify-section-${sectionId} [data-option-name="${option}"]`)
      ).filter(el => el !== null);
      if (variantInputs.length === 0) {
        let variantMedias = ""
        if (!this.currentVariant?.featured_media?.id) {
          variantMedias = document.querySelectorAll(`#ProductModal-${ sectionId } [data-media-option].featured-image, #shopify-section-${ sectionId } [data-media-option].featured-image`); 
        } else {
          variantMedias = document.querySelectorAll(`#ProductModal-${ sectionId } [data-media-option="${sectionId}-${this.currentVariant?.featured_media?.id}"], #shopify-section-${ sectionId } [data-media-option="${sectionId}-${this.currentVariant?.featured_media?.id}"]`);
        }
        let mediaActive = document.querySelectorAll(`#ProductModal-${ sectionId } [data-media-option=""], #shopify-section-${ sectionId } [data-media-option=""]`);
        let productMedias = document.querySelectorAll( `#ProductModal-${ sectionId } [data-media-option], #shopify-section-${ sectionId } [data-media-option]`);
        const newMedias = Array.prototype.concat.call( ...mediaActive, ...variantMedias)
        this._setActiveMedia(productMedias, newMedias, variantMedias);

        let splideEl = document.getElementById(`x-product-${ sectionId }`);
        if (splideEl?.splide) {
          splideEl.splide.refresh();
          splideEl.splide.go(0);
        }
        let splideZoomEl = document.getElementById(`media-gallery-${ sectionId }`);
        if (splideZoomEl?.splide) {
          splideZoomEl.splide.refresh();
        }
        document.dispatchEvent(new CustomEvent(`media-gallery-ready:${sectionId}`));
      } else {
        let optionConnects = [];
        variantInputs.forEach((variantInput) => {
          const variantOptionIndex = variantInput && variantInput.dataset.optionIndex;
          const optionValue = this._handleText(this.currentVariant?.options[variantOptionIndex]);
          if (this.mediaOption.includes(variantInput.dataset.optionName)) {
            optionConnects.push(variantInput.dataset.optionName + '-' + optionValue);
          }
          this.optionIndex = variantOptionIndex;
        });
        const mediaActive = document.querySelectorAll(`#ProductModal-${ sectionId } [data-media-type=""], #shopify-section-${ sectionId } [data-media-type=""]`);
        
        let variantMedias = [];
        let allVariantMedias = document.querySelectorAll(`#ProductModal-${ sectionId } [data-media-type]:not([data-media-type=""]), #shopify-section-${ sectionId } [data-media-type]:not([data-media-type=""])`);
        allVariantMedias.forEach((variantMedia) => {
          let data = variantMedia.getAttribute('data-media-type');
          let dataSet = new Set(data.split('_'));
          if (optionConnects.filter(option => dataSet.has(option)).length === dataSet.size) variantMedias.push(variantMedia);
        });

        let showFeatured = false;
        if (!variantMedias.length) {
          if (!this.currentVariant?.featured_media?.id) {
            variantMedias = document.querySelectorAll(`#ProductModal-${ sectionId } [data-media-option].featured-image, #shopify-section-${ sectionId } [data-media-option].featured-image`); 
            showFeatured = true;
          } else {
            variantMedias = document.querySelectorAll(`#ProductModal-${ sectionId } [data-media-id="${sectionId}-${this.currentVariant?.featured_media?.id}"], #shopify-section-${ sectionId } [data-media-id="${sectionId}-${this.currentVariant?.featured_media?.id}"]`);
          }
        }
        if (!variantMedias.length) {
          document.querySelectorAll( `#ProductModal-${ sectionId } [data-media-type], #shopify-section-${ sectionId } [data-media-type]`).forEach(function(media){
            media.classList.add('media_active');
            media.classList.add('splide__slide');
          });
          let splideEl = document.getElementById(`x-product-${ sectionId }`);
          if (splideEl?.splide) {
            splideEl.splide.refresh();
            splideEl.splide.go(0);
          }
          let splideZoomEl = document.getElementById(`media-gallery-${ sectionId }`);
          if (splideZoomEl?.splide) {
            splideZoomEl.splide.refresh();
          }
          document.dispatchEvent(new CustomEvent(`media-gallery-ready:${sectionId}`));
          return;
        }
        
        const newMedias = Array.prototype.concat.call(...variantMedias , ...mediaActive);
        let productMedias = document.querySelectorAll( `#shopify-section-${ sectionId } [data-media-type], #ProductModal-${ sectionId } [data-media-type]`);
        
        this._setActiveMedia(productMedias, newMedias);
        
        if (this.optionConnect != optionConnects) {
          this.optionConnect = optionConnects;
        }
        
        let splideEl = document.getElementById(`x-product-${ sectionId }`);
        if (splideEl.splide) {
          splideEl.splide.refresh();
          splideEl.splide.go(0);
        }
        let splideZoomEl = document.getElementById(`media-gallery-${ sectionId }`);
        if(splideZoomEl && splideZoomEl.splide){
          splideZoomEl.splide.refresh();
        }
        
        if (showFeatured) {
          this._goToFirstSlide();
        }
        document.dispatchEvent(new CustomEvent(`media-gallery-ready:${sectionId}`));
      }
    },
    _setActiveMedia(productMedias, newMedias, activeMedia) {
      productMedias.forEach(function(media){
        media.classList.remove('media_active');
        media.classList.remove('splide__slide');
        media.classList.remove('x-thumbnail');
      });
      Array.from(newMedias).reverse().forEach(function(newMedia, position) {
        newMedia.classList.add('media_active');
        if (newMedia.classList.contains('media-thumbnail')) {
          newMedia.classList.add('x-thumbnail');
        }
        if (newMedia.classList.contains('media-slide')) {
          newMedia.classList.add('splide__slide');
        }
        let parent = newMedia.parentElement;
        if (activeMedia) {
          if (parent.firstChild != newMedia && Array.from(activeMedia).includes(newMedia)) {
            parent.prepend(newMedia);
          }
        } else {
          if (parent.firstChild != newMedia) {
            parent.prepend(newMedia);
          }
        }
      });

      if (activeMedia) {
        let parent = activeMedia.parentElement;
        parent && parent.prepend(activeMedia);
      }
    },
    _handleText(someString) {
      if (someString) {
        return someString.toString().replace('ı', 'i').replace('ß', 'ss').normalize('NFC').replace('-', ' ').toLowerCase().trim().replace(/[^\p{L}\p{N}\s-]/gu, '-').replace(/\s+/g, "-").replace(/-+/g, '-');
      }
    },
    _goToFirstSlide() {
      if (this.currentVariant && !this.currentVariant.featured_image) {
        let splideEl = document.getElementById("x-product-" + sectionId);
        if (splideEl) {
          if (splideEl.splide && this.currentVariant && this.currentVariant.featured_image != null) {
            splideEl.splide.go(0);
          }
        }

        let activeEL = document.querySelector(`#stacked-${sectionId} .featured-image`);
        let stackedEL = document.getElementById('stacked-' + sectionId);
        if(stackedEL && activeEL) stackedEL.prepend(activeEL);
      }
    },
    _updateProductForms() {
      const productForms = document.querySelectorAll(`#product-form-${sectionId}, #product-form-installment-${sectionId}, #product-form-sticky-${sectionId}`);
      productForms.forEach((productForm) => {
        const input = productForm.querySelector('input[name="id"]');
        if (input) {
          input.value = this.currentVariant?.id ?? '';
          input.dispatchEvent(new Event('change', { bubbles: true }));
        }
      });
    },
    _renderPriceProduct(html) {
      const destination = document.getElementById('price-' + sectionId);
      let source = html.getElementById('price-' + sectionId);
      if (source && destination) destination.innerHTML = source.innerHTML;
    },
    _renderBuyButtons(html) {
      const productForms = document.querySelectorAll(`#product-form-${sectionId}, #product-form-installment-${sectionId}, #product-form-sticky-${sectionId}`);
      
      productForms.forEach((productForm) => {
        const atcSource = html.querySelector(`#${productForm.getAttribute("id")} .add_to_cart_button`);
        const atcDestination = productForm.querySelector('.add_to_cart_button');
        if (!atcDestination) return;

        if (atcSource && atcDestination) atcDestination.innerHTML = atcSource.innerHTML;

        if (this.currentVariant?.available) {
          /// Enable add to cart button
          atcDestination.dataset.available = "true";
          if (html.getElementById('form-gift-card-' + sectionId)) {
            if (document.getElementById('Recipient-checkbox-' + sectionId).checked && document.getElementById('recipient-form-' + sectionId).dataset.disabled == "true") {
              atcDestination.setAttribute('disabled', 'disabled') 
            } else {
              atcDestination.removeAttribute('disabled');
            }
          } else {
            atcDestination.removeAttribute('disabled');
          }
        } else {
          atcDestination.dataset.available = "false";
          atcDestination.setAttribute('disabled', 'disabled');
        }

        const cloneProductForms = document.querySelectorAll(`#product-form-${cloneSectionId}, #product-form-installment-${cloneSectionId}, #product-form-sticky-${cloneSectionId}`);
        cloneProductForms.forEach((cloneProductForm) => {
          if (cloneProductForm.getAttribute("id").includes(productForm.getAttribute("id"))){
            const atcCloneDestination = cloneProductForm.querySelector('.add_to_cart_button');
            if (!atcCloneDestination) return;

            if (atcSource && atcCloneDestination) atcCloneDestination.innerHTML = atcSource.innerHTML;
    
            if (this.currentVariant?.available) {
              /// Enable add to cart button
              atcCloneDestination.dataset.available = "true";
              if (html.getElementById('form-gift-card-' + sectionId)) {
                if (document.getElementById('Recipient-checkbox-' + sectionId).checked && document.getElementById('recipient-form-' + sectionId).dataset.disabled == "true") {
                  atcCloneDestination.setAttribute('disabled', 'disabled') 
                } else {
                  atcCloneDestination.removeAttribute('disabled');
                }
              } else {
                atcCloneDestination.removeAttribute('disabled');
              }
            } else {
              atcCloneDestination.dataset.available = "false";
              atcCloneDestination.setAttribute('disabled', 'disabled');
            }
          }
        })

      });
      const paymentButtonDestination = document.getElementById('x-payment-button-' + sectionId);
      const paymentButtonSource = html.getElementById('x-payment-button-' + sectionId);
      if (paymentButtonSource && paymentButtonDestination) {
        if (paymentButtonSource.classList.contains('hidden')) {
          paymentButtonDestination.classList.add('hidden');
        } else {
          paymentButtonDestination.classList.remove('hidden');
        }
      }
    },
    _setMessagePreOrder(html) {
      const msg = document.querySelector(`.pre-order-${sectionId}`);
      if (!msg) return;
      msg.classList.add('hidden');
      const msg_pre = html.getElementById(`pre-order-${sectionId}`);
      if (msg_pre) {
        msg.classList.remove('hidden');
        msg.innerHTML = msg_pre.innerHTML;
      }
    },
    _setEstimateDelivery(html) {
      const est = document.getElementById(`x-estimate-delivery-container-${sectionId}`);
      if (!est) return;
      const est_res = html.getElementById(`x-estimate-delivery-container-${sectionId}`);
      if (est_res.classList.contains('disable-estimate')) {
        est.classList.add('hidden');
      } else {
        est.classList.remove('hidden');
        est.innerHTML = est_res.innerHTML;
      }

      const estimateDeliveryCart = document.querySelectorAll(`.cart-edt-${sectionId}`);
      const estimateDeliveryCartUpdate = html.querySelectorAll(`.cart-edt-${sectionId}`);
      if (estimateDeliveryCart.length > 0 && estimateDeliveryCartUpdate.length > 0) {
        estimateDeliveryCart.forEach((item, index) => {
          if(estimateDeliveryCartUpdate[index] != undefined && estimateDeliveryCartUpdate[index].innerHTML != undefined ){
            item.innerHTML = estimateDeliveryCartUpdate[index].innerHTML;
          }
        })
      }
    },
    _setMetafieldInfo(html, query) {
      const content_arr = document.querySelectorAll(`${query}-${sectionId}`);
      const content_res_arr = html.querySelectorAll(`${query}-${sectionId}`);
      if (content_arr.length > 0 && content_res_arr.length > 0) {
        content_arr.forEach((toc, index) => {
          toc.innerHTML = content_res_arr[index].innerHTML;
        })
      }
    },
    _setBackInStockAlert(html) {
      const destination = document.getElementById(`back_in_stock_alert-${sectionId}`);
      const source = html.getElementById(`back_in_stock_alert-${sectionId}`);
      if (source && destination) destination.innerHTML = source.innerHTML;
    },
    _setPickupPreOrder(html) {
      const pickup = document.getElementById(`pickup-pre-order-${sectionId}`);
      if (!pickup) return;
      const pickup_res = html.getElementById(`pickup-pre-order-${sectionId}`);
      if (pickup_res.classList.contains('disable-pickup')) {
        pickup.classList.add('hidden');
      } else {
        pickup.classList.remove('hidden');
      }
    },
    _setUnavailable() {
      document.querySelectorAll(`.price-sticky-${sectionId}`).forEach((element) => element.classList.add('hidden'));
      const selectors = ['block-inventory-', 'x-badges-', 'pickup-', 'sku-', 'back_in_stock_alert-'];
      for (let selector of selectors) {
        const element = document.getElementById(selector + sectionId);
        if (element) element.classList.add('hidden');
      }
      
      const msg_pre = document.querySelector(`.pre-order-${sectionId}`);
      if (msg_pre) msg_pre.classList.add('hidden');
      const quantity = document.getElementById('x-quantity-' + sectionId);
      if (quantity) quantity.classList.add('unavailable');

      this._setBuyButtonUnavailable();
    },
    _setAvailable() {
      document.querySelectorAll(`.price-sticky-${sectionId}`).forEach((element) => element.classList.remove('hidden'));
      const selectors = ['block-inventory-', 'x-badges-', 'pickup-', 'sku-', 'back_in_stock_alert-'];
      for (let selector of selectors) {
        const element = document.getElementById(selector + sectionId);
        if (element) element.classList.remove('hidden');
      }
      const quantity = document.getElementById('x-quantity-' + sectionId);
      if (quantity) quantity.classList.remove('unavailable');
    },
    _setBuyButtonUnavailable() {
      const productForms = document.querySelectorAll(`#product-form-${sectionId},  #product-form-sticky-${sectionId}`);
      productForms.forEach((productForm) => {
        const addButton = productForm.querySelector('.add_to_cart_button');
        if (!addButton) return;
        addButton.setAttribute('disabled', 'disabled');
        const addButtonText = addButton.querySelector('.x-atc-text');
        if (addButtonText) addButtonText.textContent = unavailableText;
      });
    },
    destroy() {
      if (this.onCartItemsChanged) {
        document.removeEventListener('cart:items-changed', this.onCartItemsChanged);
        this.onCartItemsChanged = null;
      }
      if (this.onStickyVariantUpdated) {
        document.removeEventListener(`product-page-variant-select-sticky:updated:${sectionId}`, this.onStickyVariantUpdated);
        this.onStickyVariantUpdated = null;
      }
    },
    initEventSticky() {
      if (this.onStickyVariantUpdated) return;
      this.onStickyVariantUpdated = (e) => {
        this.handleSticky = e.detail.variantElSticky;
        this.updateVariantSelector(-1, e.detail.targetUrl);
      };
      document.addEventListener(`product-page-variant-select-sticky:updated:${sectionId}`, this.onStickyVariantUpdated);
    },
    _getCurrentVariant(html) {
      this.currentVariant = JSON.parse(html.querySelector(`.variant-selects-main script[type="application/json"][data-selected-variant]`).textContent);
    },
    updateVariantSelector(inputId, target) {
      let updateFullpage = false;
      let callback = () => {};
      
      const targetUrl = target || element.dataset.url;
      const isSwap = element.dataset.url !== targetUrl;
      if (isSwap) {
        if (isProductPage) {
          updateFullpage = true;
        }
        callback = (html) => {
          this._getCurrentVariant(html);
          this._setAvailable();
          this._updateURL(targetUrl);
          this._handleSwapProduct(sectionId, html, updateFullpage);
          this._handleSwapQuickAdd(html);
          this._renderCardBundle(html);
          this._renderCardFBT(html);
          this._dispatchUpdateVariant(html);
          this._dispatchVariantSelected(html);
        };
      } else {
        callback = (html) => {
          this._getCurrentVariant(html);
          this._setAvailable();
          this._updateURL(targetUrl);
          this._updateProductForms();
          this._handleUpdateProductInfo(html);
          this._updateMedia(html);
          this._handleAvailable(html);
        }
      }
      this._renderProductInfo(targetUrl, callback, updateFullpage, inputId, isSwap);
    },
    _renderProductInfo(url, callback, updateFullpage, inputId, isSwap) {
      let link = "";
      const selectedOptionValues = this._getSelectedOptionValues();
      if (selectedOptionValues.length < optionNum) {
        this.handleSticky = '';
        return;
      }
      let params = isProductPage?`option_values=${selectedOptionValues.join(',')}`:`option_values=${selectedOptionValues.join(',')}&page=25000`;
      params += this._sellingPlanParam(url);
      link = updateFullpage?`${url}?${params}`:`${url}?section_id=${this.handleSectionId}&${params}`;
      Alpine.store('xHelper').cancelRequest('product_info_request');
      const finish = (html) => {
        callback(html);
      };
      if (this.cachedResults[link]) {
        finish(this.cachedResults[link]);
      } else {
        window.requestAnimationFrame(() => {
          this.loadingEls = inputId;
        });
        const controller = new AbortController();
        Alpine.store('xHelper').requestControllers.set('product_info_request', controller);
        fetch(link, { signal: controller.signal })
          .then((response) => response.text())
          .then((responseText) => {
            const html = new DOMParser().parseFromString(responseText, 'text/html');
            finish(html);
            this.cachedResults[link] = html;
          })
          .catch(err => {
            if (err.name !== 'AbortError') {
              console.error(err);
            }
          })
          .finally(() => {
            this.loadingEls = '';
          });
      }
      this.handleSticky = '';
    },
    _renderLabel(html) {
      const destination = document.getElementById('x-badges-' + sectionId);
      const source = html.getElementById('x-badges-' + sectionId);
      if (source && destination) {
        const container = source.querySelector('.x-badges-container');
        if (container) {
          const attribute = container.getAttribute('x-intersect.once.margin.1200px') || container.getAttribute('x-init');
        
          container.setAttribute('x-init', attribute?.replace('x-intersect.once.margin.1200px', 'x-init'));
          container.removeAttribute('x-intersect.once.margin.1200px')
          source.innerHTML = container.outerHTML;
        }
        destination.innerHTML += source.innerHTML;
      };
    },
    _handleUpdateProductInfo(html) {
      this._renderCardBundle(html);
      this._renderCardFBT(html);
      this._renderPriceProduct(html);
      const selectors = ['product-variant-title-', 'product-variant-title-sticky-', 'x-block-product-score-', 'block-button-', 'product-description-block-', 'block-inventory-', 'block-available-quantity-', 'quantity-selector-', 'volume-', 'sku-', 'preorder-', 'cart-edt-', 'subscription-', 'block-complete-the-set-'];
      for (let selector of selectors) {
        this._renderDestination(html, selector);
      }
      this._renderLabel(html);
      this._renderBuyButtons(html);
      this._setMessagePreOrder(html);
      this._setEstimateDelivery(html);
      
      const mtfSelectors = ['.properties_re_render', '.table_info_details', '.block-text', '.text-icon', '.collapsible-content', '.nutrition-bar-content', '.horizontab', '.featured-icon'];
      for (let selector of mtfSelectors) {
        this._setMetafieldInfo(html, selector);
      }
      this._setPickupPreOrder(html);
      this._setBackInStockAlert(html);
      Alpine.store('xUpdateVariantQuanity').render(html, this.handleSectionId);
      this._dispatchUpdateVariant(html);
      this._dispatchVariantSelected(html);
      this._updateOptionValues(html);
      Alpine.store('xPickupAvailable').updatePickUp(sectionId, this.currentVariant?.id);
    },
    initFirstAvailableVariant(el) {
      this.currentVariant = JSON.parse(el.querySelector(`script[type="application/json"][data-selected-variant]`).textContent);
      if (this.onCartItemsChanged) return;
      this.onCartItemsChanged = () => {
        this.cachedResults = [];
        Alpine.store('xUpdateVariantQuanity').cachedResults = [];
        Alpine.store('xUpdateVariantQuanity').updateQuantity(sectionId, productUrl, this.currentVariant?.id);
      };
      document.addEventListener('cart:items-changed', this.onCartItemsChanged);
    },
    _handleAvailable(html) {
      const selectedVariant = html.querySelector('.variant-selects-main [data-selected-variant]')?.innerHTML;
      if (selectedVariant == 'null') {
        this._setUnavailable();
      }
    },
    _updateOptionValues(html) {
      const variantSelects = html.querySelector('.variant-selects-main');
      if (variantSelects) {
        element.innerHTML = variantSelects.innerHTML;
        const inputs = element.querySelectorAll('input');
        Array.from(inputs).forEach(input => {
          if (input.dataset.valueSelected === 'true') input.checked = true;
          input.addEventListener('change', (e) => {
            setTimeout(() => { 
              this.updateVariantSelector(e.target.id, e.target.dataset.productUrl);
            }, 0);
          });
        });
        Array.from(element.querySelectorAll('select')).forEach(select => {
          select.addEventListener('change', (e) => {
            setTimeout(() => {
              Array.from(e.target.options).forEach(option => { option.removeAttribute('selected') });
              e.target.options[e.target.selectedIndex].setAttribute('selected', 'selected');
              this.updateVariantSelector(e.target.id, e.target.options[e.target.selectedIndex].dataset.productUrl);
            }, 0)
          });
        });
      }
    },
    _getVariantData(inputId) {
      return JSON.parse(this._getVariantDataElement(inputId).textContent);
    },
    _getVariantDataElement(inputId) {
      return element.querySelector(`script[type="application/json"][data-resource="${inputId}"]`);
    },
    _updateURL(url) {
      if (!isProductPage) return;
      window.history.replaceState({}, '', `${url}${this.currentVariant?.id ? `?variant=${this.currentVariant?.id}${this._sellingPlanParam(url)}` : ''}`);
    },
    _sellingPlanParam(url) {
      if (url !== productUrl) return '';
      const plan = document.querySelector(`#subscription-${sectionId} input[type="radio"]:checked`)?.value;
      return plan ? `&selling_plan=${plan}` : '';
    },
    _getSelectedOptionValues() {
      if (this.handleSticky == '') {
        return Array.from(element.querySelectorAll('select option[selected], fieldset input:checked')).map(
          (e) => e.dataset.optionValueId
        ).filter(id => id !== undefined);
      } else {
        return Array.from(this.handleSticky.querySelectorAll('select option[selected]')).map(
          (e) => e.dataset.optionValueId
        ).filter(id => id !== undefined);
      }
    },
    _renderCardBundle(html) {
      const destination = element.closest(".x-product-bundle-data");
      const card = html.getElementById('card-product-bundle-'+ this.handleSectionId);
      if (card) {
        const source = card.querySelector(".x-product-bundle-data");
        if (source && destination) destination.innerHTML = source.innerHTML;
      }
    },
    _renderCardFBT(html) {
      const destination = element.closest(".card-product-fbt");
      const source = html.querySelector('.card-product-fbt-clone .card-product-fbt');
      
      if (source && destination) destination.innerHTML = source.innerHTML;
    },
    _handleSwapProduct(sectionId, html, updateFullpage) {
      if (updateFullpage) {
        document.querySelector('head title').innerHTML = html.querySelector('head title').innerHTML;
        const destination = document.querySelector('main');
        const source = html.querySelector('main');
        if (source && destination) destination.innerHTML = source.innerHTML;
      } else {
        const destination = document.querySelector('.x-product-' + sectionId);
        const source = html.querySelector('.x-product-' + sectionId);
        if (source && destination) destination.innerHTML = source.innerHTML;
      }
    },
    _handleSwapQuickAdd(html) {
      const destination = element.closest(".choose-options-content");
      const source = html.querySelector('.choose-options-content');
      if (source && destination) destination.innerHTML = source.innerHTML;
    }
  }));

  Alpine.data('xVariantSelectCard', (
    element,
    sectionId,
    productId,
    productUrl,
    chooseOption,
    productBundle,
    pageParam,
    chooseOptionLabel,
    addToCartLabel,
    handleSectionId
  ) => ({
    loadingEls: '',
    currentVariant: {},
    cachedResults: [],
    onClear: null,
    init() {
      this.onClear = () => this._reloadCardProduct();
      document.addEventListener(`product-card:clear:${productId}`, this.onClear);
    },
    destroy() {
      document.removeEventListener(`product-card:clear:${productId}`, this.onClear);
    },
    _dispatchUpdateVariant(html="") {
      window.requestAnimationFrame(() => {
        setTimeout(() => { this.loadingEls = ''; }, 100);
      })
      document.dispatchEvent(new CustomEvent(`product-card-variant-select:updated:${sectionId}:${productUrl}`, {
        detail: {
          currentVariant: this.currentVariant,
          html: html
        }
      }));
    },
    _renderCardProductFormInput(formSrc, formDes) {
      const desInput = formDes.querySelectorAll('input');
      desInput?.forEach((input) => {
        if (input.name !== 'section-id' && input.name) {
          const src = formSrc.querySelector(`input[name=${CSS.escape(input.name)}]`);
          if (src) {
            input.value = src.value;
            input.checked = src.checked;
            input.disabled = src.disabled;
          }
        }
      });
    },
    _renderCardProductFormButton(formSrc, formDes) {
      const srcButton = formSrc.querySelector(`button`);
      if (srcButton) {
        const srcButtonText = srcButton.querySelector('.button-text');
        
        const desButton = formDes.querySelectorAll('button[type="submit"]');
        desButton.forEach((button) => {
          button.disabled = srcButton.disabled;
          button.ariaLabel = srcButton.ariaLabel;

          const desButtonText = button.querySelector('.button-text');
          if (desButtonText && srcButtonText) {
            if (srcButtonText.textContent.trim() == chooseOptionLabel) {
              desButtonText.textContent = addToCartLabel;
            } else {
              desButtonText.innerHTML = srcButtonText.innerHTML;
            }
          }
        });
      }
    },
    _renderCardProductForm(html) {
      let target = chooseOption ? '.choose-options' : '.card-product'
      const formSrc = html.querySelector('form[id*="product-form-"]');
      let formDesAll = element.closest(target)?.querySelectorAll('form[id*="product-form-"]');
      if (formSrc && formDesAll) { 
        formDesAll.forEach(formDes => {
          if (!chooseOption && formDes.closest('.choose-options')) return;
          this._renderCardProductFormInput(formSrc, formDes);
          this._renderCardProductFormButton(formSrc, formDes);
        });
      }
    },
    _renderCardProductCurrentVariant(optionSrc, optionDes) {
      const currentVariantSrc = optionSrc.querySelector('.current-variant');
      const currentVariantDes = optionDes.querySelector('.current-variant');
      if (currentVariantSrc && currentVariantDes) {
        currentVariantDes.innerHTML = currentVariantSrc.innerHTML;
      }
    },
    _renderCardProductInputs(optionSrc, optionDes) {
      const inputsSrc = optionSrc.querySelectorAll('input');
      const inputsDes = optionDes.querySelectorAll('input');
      inputsDes?.forEach(des => {
        const src = Array.from(inputsSrc).find((inputSrc) => inputSrc.dataset.optionValueId === des.dataset.optionValueId);
        if (src && des) {
          if (src.classList.contains('disabled')) {
            des.classList.add('disabled');
          } else {
            des.classList.remove('disabled');
          }
          des.checked = src.checked;
          des.dataset.available = src.dataset.available;
        }
      });
    },
    _renderCardProductOptions(optionSrc, optionDes) {
      const optionsSrc = optionSrc.querySelectorAll('option');
      const optionsDes = optionDes.querySelectorAll('option');
      optionsDes?.forEach(des => {
        const src = Array.from(optionsSrc).find((optionSrc) => optionSrc.dataset.optionValueId === des.dataset.optionValueId);
        if (src && des) {
          des.selected = src.selected;
          des.innerHTML = src.innerHTML;
        }
      });
    },
    _renderCardProductInputLabels(optionSrc, optionDes) {
      const labelsSrc = optionSrc.querySelectorAll('label');
      const labelsDes = optionDes.querySelectorAll('label');
      labelsDes?.forEach(des => {
        const src = Array.from(labelsSrc).find((labelSrc) => labelSrc.dataset.optionValueId === des.dataset.optionValueId);
        if (src) {
          if (des.style.getPropertyValue('--bg-image').trim() !== '') {
            des.style.setProperty('--bg-image', src.style.getPropertyValue('--bg-image'));
          }
        }
      });
    },
    _renderCardProductValueVariant(optionSrc, optionDes) {
      const scriptsSrc = optionSrc.querySelectorAll('script[type="application/json"][data-option-value-id]');
      const scriptsDes = optionDes.querySelectorAll('script[type="application/json"][data-option-value-id]');

      scriptsDes?.forEach(des => {
        const src = Array.from(scriptsSrc).find((scriptSrc) => scriptSrc.dataset.optionValueId === des.dataset.optionValueId);
        if (src && des) {
          des.textContent = src.textContent;
        }
      })
    },
    _renderCardProductOption(html) {
      const optionSrc = html.querySelector('.x-variants-data-js');
      const optionDes = element.closest('.x-variants-data-js');

      if (optionSrc && optionDes) {
        this._renderCardProductCurrentVariant(optionSrc, optionDes);
        this._renderCardProductInputs(optionSrc, optionDes);
        this._renderCardProductOptions(optionSrc, optionDes);
        this._renderCardProductInputLabels(optionSrc, optionDes);
        this._renderCardProductValueVariant(optionSrc, optionDes);
      }
    },
    _renderCardProductPrice(html) {
      let target = chooseOption ? '.choose-options' : '.card-product'
      const priceSrc = html.querySelector((chooseOption || productBundle) ? '.x-card-price .choose-option-price' : '.x-card-price .product-card-price');
      const priceDesArr = Array.from(element.closest(target)?.querySelectorAll('.x-card-price') || []).filter((el) => chooseOption || !el.closest('.choose-options'));
      if (!priceDesArr?.length) return;
      if (this.currentVariant == null) {
        priceDesArr.forEach((priceDes) => {priceDes.classList.add('hidden')});
        return;
      } else {
        priceDesArr.forEach((priceDes) => {priceDes.classList.remove('hidden')});
      }
      priceDesArr.forEach((priceDes) => {
        const priceElementId = priceDes.querySelector('.price[id]:not(.price-range), .price-sale[id]')?.id || '';
        const priceRange = priceDes.querySelector('.price-range');
        const nextPrice = priceDes.querySelector('.next-price');
        if (priceSrc && priceDes) {
          priceDes.innerHTML = priceSrc.innerHTML;
          if (priceElementId) {
            const priceElementDes = priceDes.querySelector('.price[id]:not(.price-range), .price-sale[id]');
            if (priceElementDes) {
              priceElementDes.id = priceElementId;
            }
          }
          if (nextPrice && !priceDes.querySelector('.next-price')) {
            priceDes.appendChild(nextPrice);
          }
          if (priceRange) {
            const priceRangeDes = priceDes.querySelector('.price-range')
            if (priceRangeDes) {
              priceRangeDes.innerHTML = priceRange.innerHTML;
              return;
            }
            const priceEl = priceDes.querySelector('.price');
            if (priceEl) {
              priceEl.insertAdjacentHTML('afterend', priceRange.outerHTML);
            }
          }
        }
      })
    },
    _renderCardProductLabels(html, isByob = false) {
      const labelDataSrc = html.querySelector('.x-labels-data');
      const labelDataDes = element.closest('.card-product').querySelector('.x-labels-data');
      if (labelDataSrc && labelDataDes) {
        labelDataDes.setAttribute('x-labels-data', labelDataSrc.getAttribute('x-labels-data'));
        this.$nextTick(() => {
          Alpine.store('xBadges') && Alpine.store('xBadges').load(labelDataDes, () => {}, null, true, isByob);
        });
      }
    },
    _renderCardProductAvailabilityNotice(html) {
      const noticeSrc = html.getElementById('x-availability-notice');
      const noticeDes = element.closest('.card-product').querySelector('div[id*="x-availability-notice"]');
      if (noticeSrc && noticeDes) {
        noticeDes.innerHTML = noticeSrc.innerHTML;
      }
    },
    _renderCardProductImage(html) {
      const variantImageSrc = html.getElementById('x-variant-image')?.dataset.imageUrl || '';
      const cardProduct = element.closest('.card-product');
      if (variantImageSrc != '') {
        let media = cardProduct.querySelector(`[media="${variantImageSrc}"]`);
        if (media) {
          let index = media.getAttribute('data-index');
          let slide = cardProduct.querySelector('.x-splide');
          if (slide) {
            if (slide.splide) {
              slide.splide.go(Number(index));
            } else {
              document.addEventListener(`${sectionId}:splide-ready`, () => {
                slide.splide.go(Number(index));
              });
            }
            return;
          } 
        }
        const previewImg = cardProduct.getElementsByClassName("preview-img")[0];
        if (!previewImg) return;
        previewImg.removeAttribute("srcset");
        previewImg.setAttribute("src", variantImageSrc);
        let slide = cardProduct.querySelector('.x-splide');
        if (slide && slide.splide) {
          slide.splide.go(0);
        }
      } else {
        let slide = cardProduct.querySelector('.x-splide');
        if (slide && slide.splide) {
          slide.splide.go(0);
        }
      }
    },
    _renderLinkedProductInput() {
      const container = element.closest('.x-product-data-container');
      let desInput =
        container?.querySelector('input[name="properties[_linked_product_id][]"]') ||
        container?.querySelector('input[name="properties[_linked_product_id_qty][]"]');
      if (desInput) {
        if (this.currentVariant?.available) {
          desInput.value = this.currentVariant.id;
          desInput.disabled = false;
        } else {
          desInput.value = "";
          desInput.disabled = true;
        }
        desInput.classList.remove('customization-picker','validate-checkbox', 'required-picker');
      }
    },
    _renderCurrentOptionText(html) {
      const desSelectedValueText = element.closest('.x-product-data-container')?.querySelectorAll('.option-selected-value');
      const srcSelectedValueText = html.querySelectorAll('.option-selected-value');
      desSelectedValueText?.forEach(des => {
        const src = Array.from(srcSelectedValueText).find((srcText) => srcText.dataset.optionName == des.dataset.optionName);
        if (src && des) {
          des.classList.remove('hidden');
          des.innerHTML = src.innerHTML;
        }
      });
    },
    _renderCustomizableOptionSelectedVariant() {
      const desSelectedVariantText = element.closest('fieldset:has(.x-product-data-container)').querySelector('.selected-variant-name');
      if (desSelectedVariantText) {
        desSelectedVariantText.textContent = `: ${this.currentVariant.name}`;
      }
    },
    _renderCustomizableOptionPriceText(html) {
      const desVariantPriceText = element.closest('fieldset:has(.x-product-data-container)').querySelector(`.variant-price-${productId}`);
      const srcVariantPriceText = html.querySelector(`.variant-price-${productId}`);
      if (desVariantPriceText && srcVariantPriceText) {
        desVariantPriceText.innerHTML = `+ ${srcVariantPriceText.innerHTML}`;
      }
    },
    _renderCardProductQtySelector(html) {
      const qtyDesAll = element.closest('.card-product')?.querySelectorAll('.card-quantity-selector');
      const qtySrc = html.getElementById('atc-quantity');
      if (!qtyDesAll?.length || !qtySrc) return;
      qtyDesAll.forEach((qtyDes) => {
        qtyDes.innerHTML = qtySrc.innerHTML;
      });
    },
    _getCurrentVariant(html) {
      const variantBlob = html.querySelector('.x-variants-data-js script[type="application/json"]');
      this.currentVariant = variantBlob ? JSON.parse(variantBlob.textContent) : null;
    },
    _checkOptionAndCache(optionNum, targetUrl) {
      const selectedOptionValues = this._getSelectedOptionValues();

      if (optionNum !== -1) {
        if (selectedOptionValues.length < Number(optionNum)) {
          return false;
        };
      }

      if (selectedOptionValues.length === 0) return false;
      let params = `option_values=${selectedOptionValues.join(',')}`;
      if (chooseOption || productBundle) {
        params = `option_values=${selectedOptionValues.join(',')}&page=${pageParam}`;
      }

      const link = `${targetUrl.split("?")[0]}?section_id=card-product&${params}`;
      if (this.cachedResults[link] && this.cachedResults[link] !== '') {
        return false;
      }
      return true;
    },
    updateProductCard(optionNum, isByob, isProductList = false) {
      let callback = () => {};
      const targetUrl = element.dataset.url;
      const canLoad = this._checkOptionAndCache(optionNum, targetUrl);

      if (chooseOption) {
        callback = (html) => {
          window.requestAnimationFrame(() => {
            this._getCurrentVariant(html);
            this._renderCardProductForm(html);
            this._renderCurrentOptionText(html);
            this._renderCardProductOption(html);
            this._renderCardProductPrice(html);
            this._dispatchUpdateVariant(html);
            document.dispatchEvent(new CustomEvent("variant:change", {
              detail: {
                variant: this.currentVariant
              }
            }));
          });
        }
      } else {
        callback = (html) => {
          window.requestAnimationFrame(() => {
            this._getCurrentVariant(html);
            this._renderCardProductForm(html);
            this._renderCardProductOption(html);
            this._renderCardProductPrice(html);
            this._renderCardProductQtySelector(html);
            this._renderCardProductLabels(html, isByob);
            this._renderCurrentOptionText(html);
            this._renderCardProductAvailabilityNotice(html);
            this._renderCardProductImage(html);
            this._dispatchUpdateVariant(html);
            document.dispatchEvent(new CustomEvent("variant:change", {
              detail: {
                variant: this.currentVariant
              }
            }));
            
            if (isByob || isProductList) {
              document.dispatchEvent(new CustomEvent('product-card-update', {
                detail: {
                  sectionId: handleSectionId
                }
              }));
            }
          });
        }
      }
      this._renderProductCard(targetUrl, optionNum, callback);
      return canLoad;
    },
    _reloadCardProduct() {
      let link = "";
      const selectedOptionValues = this._getSelectedOptionValues()
      let params = `option_values=${selectedOptionValues.join(',')}`;
      if (chooseOption || productBundle) {
        params = `option_values=${selectedOptionValues.join(',')}&page=${pageParam}`;
      }
      link = `${productUrl.split("?")[0]}?section_id=card-product&${params}`;
      if (this.cachedResults[link] && this.cachedResults[link] !== '') {
        this.cachedResults[link] = '';
      }

      let callback = () => {};
      if (chooseOption) {
        callback = (html) => {
          window.requestAnimationFrame(() => {
            this._getCurrentVariant(html);
            this._renderCardProductForm(html);
            this._renderCurrentOptionText(html);
            this._renderCardProductOption(html);
            this._renderCardProductPrice(html);
            this._dispatchUpdateVariant(html);
          });
        }
      } else {
        callback = (html) => {
          window.requestAnimationFrame(() => {
            this._getCurrentVariant(html);
            this._renderCardProductForm(html);
            this._renderCardProductOption(html);
            this._renderCardProductPrice(html);
            this._renderCardProductLabels(html);
            this._renderCardProductAvailabilityNotice(html);
            this._renderCardProductImage(html);
            this._dispatchUpdateVariant(html);
          });
        }
      }

      this._renderProductCard(productUrl, -1, callback);
    },
    _renderProductCard(url, optionNum, callback) {
      let link = "";
      const selectedOptionValues = this._getSelectedOptionValues();
      if (optionNum !== -1) {
        if (selectedOptionValues.length < Number(optionNum)) {
          window.requestAnimationFrame(() => {
            setTimeout(() => { this.loadingEls = ''; }, 100);
          });
          return
        };
      }
      if (selectedOptionValues.length === 0) return;
      let params = `option_values=${selectedOptionValues.join(',')}`;
      if (chooseOption || productBundle) {
        params = `option_values=${selectedOptionValues.join(',')}&page=${pageParam}`;
      }
      link = `${url.split("?")[0]}?section_id=card-product&${params}`;
      Alpine.store('xHelper').cancelRequest(`product_card_request:${sectionId}:${chooseOption}:${productId}`);
      const render = (html) => {
        callback(html);
      };
      if (this.cachedResults[link] && this.cachedResults[link] !== '') {
        const html = this.cachedResults[link];
        window.requestAnimationFrame(() => {
          render(html);
        });
      } else {
        const controller = new AbortController();
        Alpine.store('xHelper').requestControllers.set(`product_card_request:${sectionId}:${chooseOption}:${productId}`, controller);
        fetch(link, { signal: controller.signal })
          .then((response) => response.text())
          .then((responseText) => {
            const html = new DOMParser().parseFromString(responseText, 'text/html');
            window.requestAnimationFrame(() => {
              render(html);
            });
            this.cachedResults[link] = html;
          }).catch(err => {
            if (err.name !== 'AbortError') {
              console.error(err);
            }
            window.requestAnimationFrame(() => {
              setTimeout(() => { this.loadingEls = ''; }, 100);
            })
          })
      }
    },
    _getSelectedOptionValues() {
      return Array.from(element.querySelectorAll('select option[selected][value], fieldset input:checked')).map(
        (e) => e.dataset.optionValueId
      );
    }
  }))

  Alpine.store('xPickupAvailable', {
    cachedResults: [],
    updatePickUp(id, variantId) {
      const container = document.getElementsByClassName('pick-up-'+ id)[0];
      if (!container) return;

      Alpine.store('xHelper').cancelRequest('pickup_availability_request');
      if (!variantId) {
        container.innerHTML = '';
        return;
      }

      const link = window.Shopify.routes.root + `variants/${variantId}/?section_id=pickup-availability`;
      if (this.cachedResults[link]) {
        container.innerHTML = this.cachedResults[link].innerHTML;
      } else {
        const controller = new AbortController();
        Alpine.store('xHelper').requestControllers.set('pickup_availability_request', controller);
        fetch(link, { signal: controller.signal })
        .then(response => response.text())
        .then(text => {
          const pickupAvailabilityHTML = new DOMParser()
            .parseFromString(text, 'text/html')
            .querySelector('.shopify-section');
          if (!pickupAvailabilityHTML) {
            container.innerHTML = '';
            return;
          }
          this.cachedResults[link] = pickupAvailabilityHTML;
          container.innerHTML = pickupAvailabilityHTML.innerHTML;
        })
        .catch(e => {
          if (e.name !== 'AbortError') console.error(e);
        });
      }
    }
  });

  Alpine.store('xUpdateVariantQuanity', {
    qtyATC: 0,
    cachedResults: [],
    updateQuantity(sectionId, productUrl, currentVariant) {
      const quantity = document.getElementById('x-quantity-' + sectionId);
      if (!quantity) return;

      const url = currentVariant ? `${productUrl}?variant=${currentVariant}&section_id=${sectionId}` : `${productUrl}?section_id=${sectionId}`;
      Alpine.store('xHelper').cancelRequest(`variant_quantity_request_${sectionId}`);
      if (this.cachedResults[url]) {
        this.render(this.cachedResults[url], sectionId);
      } else {
        const controller = new AbortController();
        Alpine.store('xHelper').requestControllers.set(`variant_quantity_request_${sectionId}`, controller);
        fetch(url, { signal: controller.signal })
          .then((response) => response.text())
          .then((responseText) => {
            let html = new DOMParser().parseFromString(responseText, 'text/html');
            this.cachedResults[url] = html;
            this.render(html, sectionId);
          })
          .catch((e) => {
            if (e.name !== 'AbortError') console.error(e);
          });
      }
    },
    render(html, sectionId) {
      const destination = document.getElementById('x-quantity-' + sectionId);
      const source = html.getElementById('x-quantity-'+ sectionId);
      if (source && destination) destination.innerHTML = source.innerHTML;
    }
  });

  Alpine.data('xVariantColorDropdown', (selectId) => ({
    open: false,
    dropUp: false,
    placed: false,
    selectedIndex: 0,
    activeIndex: 0,
    selectEl: null,
    init() {
      this.selectEl = document.getElementById(selectId);
      if (!this.selectEl) return;
      const sync = () => {
        this.selectedIndex = this.selectEl.selectedIndex;
        this.activeIndex = this.selectedIndex;
      };
      sync();
      this.selectEl.addEventListener('change', sync);
    },
    toggle() {
      this.open ? this.close() : this.show();
    },
    show() {
      this.open = true;
      this.placed = false;
      this.activeIndex = this.selectedIndex;
      this.$nextTick(() => {
        this._updatePlacement();
        this._scrollToActive();
        this.placed = true;
      });
    },
    _updatePlacement() {
      const trigger = this.$refs.trigger;
      const list = this.$refs.list;
      if (!trigger || !list) return;
      const rect = trigger.getBoundingClientRect();
      const listHeight = list.offsetHeight + 4;
      const spaceBelow = window.innerHeight - rect.bottom;
      this.dropUp = spaceBelow < listHeight && rect.top > spaceBelow;
    },
    close(refocus = true) {
      if (!this.open) return;
      this.open = false;
      this.placed = false;
      if (refocus) this.$refs.trigger?.focus();
    },
    move(step) {
      const total = this.selectEl?.options.length || 0;
      if (!total) return;
      this.activeIndex = (this.activeIndex + step + total) % total;
      this._scrollToActive();
    },
    _scrollToActive() {
      const list = this.$refs.list;
      const item = list?.children[this.activeIndex];
      if (!item) return;
      const itemTop = item.offsetTop;
      const itemBottom = itemTop + item.offsetHeight;
      if (itemTop < list.scrollTop) {
        list.scrollTop = itemTop;
      } else if (itemBottom > list.scrollTop + list.clientHeight) {
        list.scrollTop = itemBottom - list.clientHeight;
      }
    },
    select(index) {
      if (!this.selectEl || this.selectEl.selectedIndex === index) {
        this.close();
        return;
      }
      this.selectEl.selectedIndex = index;
      this.selectedIndex = index;
      this.selectEl.dispatchEvent(new Event('change', { bubbles: true }));
      this.close();
    }
  }));

  Alpine.data('xCartTerm', (message) => ({
    message: message,
    checked: false,
    init() {
      this.checked = localStorage.cart_term_checked == 'agreed' ? true : false;

      this.$watch('checked', () => {
        this.save();
      });

      document.addEventListener('cart:validate', () => {
        this.checked = localStorage.cart_term_checked == 'agreed' ? true : false;
        if (!this.checked) Alpine.store('xCartHelper').validated = false;
      });
    },
    save() {
      clearTimeout(this.t);

      const func = () => {
        var status = this.checked ? 'agreed' : 'not agreed';
        Alpine.store('xCartHelper').updateCart({
          attributes: {
            'Terms and conditions': status
          }
        });
        localStorage.cart_term_checked = status;
      }
      
      this.t = setTimeout(() => {
        func();
      }, 200);
    }
  }));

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
  }));

  Alpine.store('xCartNoti', {
    enable: false,
    listItem: [],
    show: false,
    setItem(items) {
      this.listItem = [];
      if (items.items) {
        this.listItem = items.items
      } else {
        this.listItem.push(items);
      }
      this.open();
    },
    open() {
      this.show = true;
      setTimeout(() => {
        this.show = false;
      }, 5000);
    }
  });

  Alpine.store('xCartShare', {
    openShareCart: false,
    cartShareUrl: "",
    shared: false,
    copySuccess: false,
    generateUrl() {
      fetch(Shopify.routes.root + 'cart.js', {
        headers: { 'Content-Type': 'application/json', Accept: 'application/json' }
      })
      .then(response => response.json())
      .then(response => {
        const items = response.items.slice().reverse();
        const cartParams = items.map(item => `id:${item.variant_id},q:${item.quantity}`).join('&') + '&share_cart:true';
        this.cartShareUrl = `${window.location.origin}?${cartParams}`;
      });
    },
    copyURL() {
      const cartShareInput = document.getElementById(`x-share-cart-field`);
      if (cartShareInput) {
        navigator.clipboard.writeText(cartShareInput.value).then(
          () => {
            this.copySuccess = true;
            setTimeout(() => {
              this.copySuccess = false;
            }, 2000);
          },
          () => {
          }
        );
      }
    },
    handleShareCart() {
      const queryString = window.location.search;
      if (queryString.includes("share_cart:true")) {
        const items = queryString
          .substring(1)
          .split('&')
          .reduce((listItem, param) => {
              if (param.startsWith('id:')) {
                const [idPart, quantityPart] = param.split(',');
                const id = parseInt(idPart.slice(3)); 
                const quantity = parseInt(quantityPart.slice(2));
                listItem.push({ id, quantity });
              }
              return listItem;
          }, []);
        if (items.length > 0) {
          this.addCartItems(items);
        }
      }
    },
    addCartItems(items) {
      const formData = {
        'items': items,
        'sections': Alpine.store('xCartHelper').getSectionsToRender().map((s) => s.id)
      }
      
      return Alpine.store('xCartHelper').withCartLock(() => fetch(Shopify.routes.root + "cart/add.js", {
        method: "POST",
        headers: { "Content-Type": "application/json", Accept: "application/json" },
        body: JSON.stringify(formData)
      }).then(response => Alpine.store('xCartHelper').cartJson(response))
        .then(response => {
          // Drop the shared items from the URL so that a reload does not add them again
          this.shared = true;
          window.history.replaceState({}, '', window.location.pathname + window.location.hash);
          if (response.status == '422') {
            document.dispatchEvent(new CustomEvent("product:add-failed", {
              detail: {
                errorMessage: response.description
              }
            }));
            return;
          }
          Alpine.store('xCartHelper').reRenderSections(response.sections);
          Alpine.store('xMiniCart').openCart();
          Alpine.store('xCartHelper').currentItemCount = parseInt(document.getElementById('cart-icon-bubble').innerHTML);
          document.dispatchEvent(new CustomEvent("cart:items-changed"));
          document.dispatchEvent(new CustomEvent("product:added", {
            detail: {
              product: response.items
            }
          }));
        })
        .catch(error => {
          document.dispatchEvent(new CustomEvent("product:add-failed", {
            detail: {
              errorMessage: error
            }
          }));
          console.error(error);
        }));
    }
  });

  Alpine.data('xCartFields', (isCartDrawer, currentLanguage, excludeDay, holidayList, dateFormat) => ({
    tDeliveryDate: '',
    cartDeliveryDateField: '',
    deliveryDateFieldError: false,
    deliveryDateString: 'Select date',
    deliveryDateValidationError: false,

    loadDeliveryFieldData(required) {
      this.cartDeliveryDateField = localStorage.cart_delivery_date_field ? localStorage.cart_delivery_date_field : '';
      const deliveryDateInputEl = document.getElementById('x-cart-delivery-date-field');

      if (deliveryDateInputEl) {
        this.deliveryDateValidate(this.cartDeliveryDateField, deliveryDateInputEl);
        this.saveDeliveryDateField();
      }

      document.addEventListener('cart:validate', (e) => {
        this.cartDeliveryDateField = localStorage.cart_delivery_date_field ? localStorage.cart_delivery_date_field : '';

        if (isCartDrawer && this._parseDate(this.cartDeliveryDateField)) {
          const date = this._parseDate(this.cartDeliveryDateField);
          const dayOfTheMonth = date.getDate();
          const fullMonth = new Intl.DateTimeFormat(`${currentLanguage}`, { month: 'long' }).format(date);

          if (dateFormat == 'mm-dd') {
            this.deliveryDateString = `${fullMonth} ${dayOfTheMonth < 10 ? `0${dayOfTheMonth}` : dayOfTheMonth}`;
          } else {
            this.deliveryDateString = `${dayOfTheMonth < 10 ? `0${dayOfTheMonth}` : dayOfTheMonth} ${fullMonth}`;
          }
        }

        if (required && (!this.cartDeliveryDateField || this.cartDeliveryDateField.length == 0)) {
          this.deliveryDateFieldError = true;
          this.deliveryDateValidationError = false;
          Alpine.store('xCartHelper').validated = false;
          if (e.detail.isCheckOut) {
            Alpine.store('xCartHelper').openField = 'delivery_date_field';
          }
        } else {
          this.deliveryDateFieldError = false;
        }
      });
    },

    // 'YYYY-MM-DD' is a calendar day: new Date(string) would read it as UTC and shift it in other timezones
    _parseDate(value) {
      const parts = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value || '');
      return parts ? new Date(Number(parts[1]), Number(parts[2]) - 1, Number(parts[3])) : null;
    },

    _formatDate(date) {
      const pad = (number) => String(number).padStart(2, '0');
      return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
    },

    _getNextValidDate(date, minDate, maxDate) {
      const holidayArray = holidayList ? holidayList.split(',').map(holiday => holiday.trim()) : [];
      let isInvalid = true;
      while (isInvalid) {
        isInvalid = false;

        if (excludeDay === 'saturday_sunday' && (date.getDay() === 6 || date.getDay() === 0)) {
          if (date.getDay() === 6) {
            date.setDate(date.getDate() + 2);
          } else {
            date.setDate(date.getDate() + 1);
          }
          this.deliveryDateValidationError = true;
          this.deliveryDateFieldError = false;
          isInvalid = true;
          continue;
        }

        if (excludeDay === 'saturday' && date.getDay() === 6) {
          date.setDate(date.getDate() + 1);
          this.deliveryDateValidationError = true;
          this.deliveryDateFieldError = false;
          isInvalid = true;
          continue;
        }

        if (excludeDay === 'sunday' && date.getDay() === 0) {
          date.setDate(date.getDate() + 1);
          this.deliveryDateValidationError = true;
          this.deliveryDateFieldError = false;
          isInvalid = true;
          continue;
        }

        if (holidayArray.length > 0) {
          const dayOfMonth = date.getDate();
          const monthName = new Intl.DateTimeFormat('en', { month: 'long' }).format(date);

          const dateString = `${monthName} ${dayOfMonth < 10 ? `0${dayOfMonth}` : dayOfMonth}`;

          if (holidayArray.includes(dateString)) {
            date.setDate(date.getDate() + 1);
            this.deliveryDateValidationError = true;
            this.deliveryDateFieldError = false;
            isInvalid = true;
            continue;
          }
        }

        if ((minDate && date < minDate) || (maxDate && date > maxDate)) {
          if (minDate && date < minDate) {
            date = new Date(minDate.getTime());
          }
          if (maxDate && date > maxDate) {
            date = new Date(maxDate.getTime());
          }

          this.deliveryDateValidationError = true;
          this.deliveryDateFieldError = false;
          isInvalid = true;
          break;
        }
      }
      return date;
    },

    deliveryDateValidate(value, el) {
      const date = this._parseDate(value);
      if (date) {
        this.cartDeliveryDateField = this._formatDate(this._getNextValidDate(date, this._parseDate(el.min), this._parseDate(el.max)));
      }
    },

    saveDeliveryDateField(delivery_date_field_value, isCartPage) {
      clearTimeout(this.tDeliveryDate);
      if (delivery_date_field_value) {
        this.cartDeliveryDateField = delivery_date_field_value;
      }
      const func = () => {
        const deliveryDateInputEl = document.getElementById('x-cart-delivery-date-field');
        if (deliveryDateInputEl) {
          this.deliveryDateValidate(
            this.cartDeliveryDateField,
            deliveryDateInputEl
          );
        }

        if (isCartDrawer && this._parseDate(this.cartDeliveryDateField)) {
          const date = this._parseDate(this.cartDeliveryDateField);
          const dayOfTheMonth = date.getDate();
          const fullMonth = new Intl.DateTimeFormat(`${currentLanguage}`, { month: 'long' }).format(date);

          if (dateFormat == 'mm-dd') {
            this.deliveryDateString = `${fullMonth} ${dayOfTheMonth < 10 ? `0${dayOfTheMonth}` : dayOfTheMonth}`;
          } else {
            this.deliveryDateString = `${dayOfTheMonth < 10 ? `0${dayOfTheMonth}` : dayOfTheMonth} ${fullMonth}`;
          }
        }
        const attributes = { attributes: {} };
        attributes.attributes['Delivery date'] = this.cartDeliveryDateField;

        Alpine.store('xCartHelper').updateCart(attributes, true);

        localStorage.cart_delivery_date_field =this.cartDeliveryDateField;

        if (!isCartPage) {
          this.deliveryDateValidationError = false;
        }
      };

      this.tDeliveryDate = setTimeout(() => {
        func();
      }, 200);
    }
  }));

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

  Alpine.data('xShippingPolicy', (url) => ({
    show: false,
    htmlInner: '',
    loadShipping() {
      this.show = true;
      Alpine.store('xOverlay').open();
      fetch(url)
        .then(response => response.text())
        .then(data => {
          const parser = new DOMParser();
          const text = parser.parseFromString(data, 'text/html');
          this.htmlInner = text.querySelector('.shopify-policy__container').innerHTML;
        })
    }
  }));

  Alpine.data('xTruncateText', () => ({
    truncateEl: "",
    truncateInnerEl: "",
    truncated: false,
    truncatable: false,
    label: "",
    expanded: false,
    load(truncateEl) {
      const truncateRect = truncateEl.getBoundingClientRect();
      truncateEl.style.setProperty("--truncate-height", `${truncateRect.height}px`);
    },
    setTruncate(element) {
      if (element.offsetHeight < element.scrollHeight || element.offsetWidth < element.scrollWidth) {
        this.truncated = true;
        this.truncatable = true;
        this.expanded = false;
      } else {
        this.truncated = false;
        this.truncatable = false;
        this.expanded = true;
      }
    },
    open(el, newLabel) {
      const truncateEl = el.closest('.truncate-container').querySelector('.truncate-text');
      this.expanded = true;
      this.label = newLabel;
      if (truncateEl.classList.contains('truncate-expanded')) {
        this.truncated = true;
      } else {
        const truncateInnerEl = truncateEl.querySelector('.truncate-inner');
        window.requestAnimationFrame(() => {
          const truncateInnerRect = truncateInnerEl.getBoundingClientRect();
          truncateEl.style.setProperty("--truncate-height-expanded", `${truncateInnerRect.height}px`);
          truncateEl.classList.add('truncate-expanded');
        });
        this.truncated = false;
      }
    },
    close(el, newLabel, isQuickview = false, isImageComparison = false) {
      const truncateEl = el.closest('.truncate-container')?.querySelector('.truncate-text');
      if (!truncateEl) return;          
      Alpine.store("xHeader")?.suppressScroll?.();
      this.label = newLabel;
      const isInViewport = () => {
        const rect = truncateEl.getBoundingClientRect();
        return (rect.top >= 0 && rect.left >= 0 && rect.bottom <= (window.xViewport.innerHeight || document.documentElement.clientHeight) && rect.right <= (window.xViewport.innerWidth || document.documentElement.clientWidth))
      }
      this.truncated = true;
      if (!isInViewport() && !isQuickview) {
        if (isImageComparison) {
          this.$nextTick(() => {
            truncateEl.closest('.x-block-header').scrollIntoView({ behavior: "smooth", block: "center", container: "nearest" })
          })
        } else {
          const scrollPosition = truncateEl.getBoundingClientRect().top + window.scrollY - 500 ;
          window.scrollTo({
            top: scrollPosition,
            behavior: 'smooth'
          });
        }
        truncateEl.style.transition = 'none'
        setTimeout(() => {
          truncateEl.style.transition = ''
        }, 1000)
      }
      truncateEl.classList.remove('truncate-expanded');
      this.expanded = false;
    }
  }));

  Alpine.data("xPagination", (sectionId) => ({
    loading: false,
    async loadData(url) {
      this.loading = true;
      try {
        const response = await fetch(url);
        const text = await response.text();
        const html = new DOMParser().parseFromString(text, 'text/html');
        const productGrid = html.getElementById('items-grid');
        if (!productGrid) return;
        const newProducts = Array.from(productGrid.querySelectorAll('.grid-item'));
        const target = document.getElementById('blog-grid') || document.getElementById('items-grid');
        if (!target) return;
        for (let i = 0; i < newProducts.length; i++) {
          if (i > 0) await new Promise(r => setTimeout(r, 300));
          const item = newProducts[i];
          item.classList.add('x-pagination-slide-up');
          target.appendChild(item);
          requestAnimationFrame(() => {
            requestAnimationFrame(() => item.classList.add('x-pagination-slide-up--in'));
          });
          setTimeout(() => item.classList.remove('x-pagination-slide-up', 'x-pagination-slide-up--in'), 700);
        }
        this._renderButton(html);
      } catch (e) {
        console.error(e);
      } finally {
        this.loading = false;
        requestAnimationFrame(() => {
          window.yotpoWidgetsContainer?.initWidgets?.();
        });
      }
    },
    _renderButton(html) {
      const destination = document.getElementById(`btn-pagination-${sectionId}`);
      const source = html.getElementById(`btn-pagination-${sectionId}`);
      if (destination && source) {
        destination.innerHTML = source.innerHTML;
      }
    }
  }));

  Alpine.store('xVideo', {
    ytIframeId: 0,
    externalListened: false,
    isDesktop: window.matchMedia('(min-width: 768px)').matches,

    init() {
      window.matchMedia('(min-width: 768px)').addEventListener('change', (e) => {
        this.isDesktop = e.matches;
      });
    },
    nativeControlsHandled(video, event) {
      return !!(event && video && video.tagName == 'VIDEO' && video.controls && video.contains(event.target));
    },
    togglePlay(el, event) {
      const videoContainer = el.closest('.external-video');
      let video = el.getElementsByClassName('video')[0];
      if (!video && el.closest('.contain-video')) {
        video = el.closest('.contain-video').getElementsByClassName('video')[0];
      }
      if (this.nativeControlsHandled(video, event)) return;
      if (video) {
        if (videoContainer) {
          video.paused ? videoContainer.classList.remove('function-paused') : videoContainer.classList.add('function-paused');
          const buttonPlay = videoContainer.getElementsByClassName('button-play')[0];
          if (buttonPlay) {
            video.paused ? buttonPlay.classList.remove('hidden') : buttonPlay.classList.add('hidden');
          }  
        }
        video.paused ? this.play(el) : this.pause(el);
      }
    },
    play(el, retry = 0) {
      const videoContainer = el.closest('.external-video');
      let video = el.getElementsByClassName('video')[0];
      if (!video && el.closest('.contain-video')) {
        video = el.closest('.contain-video').getElementsByClassName('video')[0];
      }
      if (video) {
        if (videoContainer) {
          const buttonPlay = videoContainer.getElementsByClassName('button-play')[0];
          if (video.tagName == 'IFRAME') {
            if (videoContainer.classList.contains('function-paused')) this.externalPostCommand(video, 'play');
            videoContainer.classList.remove('function-paused');
          } else if (video.tagName == 'VIDEO') {
            if (!videoContainer.classList.contains('function-paused')) {
              if (buttonPlay) buttonPlay.classList.add('hidden');
              video.play().catch((error) => {
                if (buttonPlay) buttonPlay.classList.remove('hidden');
              });
            }
          }
        }
      } else if (retry < 5) {
        setTimeout(() => {
          this.play(el, ++retry);
        }, 200)
      }
    },
    pause(el) {
      const videoContainer = el.closest('.external-video');
      let video = el.getElementsByClassName('video')[0];
      if (!video && el.closest('.contain-video')) {
        video = el.closest('.contain-video').getElementsByClassName('video')[0];
      }
      if (video) {
        if (videoContainer) {
          const buttonPlay = videoContainer.getElementsByClassName('button-play')[0];
          if (video.tagName == 'IFRAME') {
            if (!videoContainer.classList.contains('paused')) {
              videoContainer.classList.add('function-paused');
            }
            this.externalPostCommand(video, 'pause');
          } else if (video.tagName == 'VIDEO') {
            if (buttonPlay && (!video.controls || videoContainer.querySelector('.img-thumbnail:not(.hidden)'))) {
              buttonPlay.classList.remove('hidden');
            }
            video.pause();
          }
        }
      }
    },
    load(el) {
      el?.classList.add('active');
      el?.closest('.animate_transition_card__image')?.classList.remove('animate-Xpulse', 'skeleton-image');
      setTimeout(() => { el.closest('.animate_transition_card__image')?.classList.add('lazy_active'); }, 250);  
    },
    mp4Thumbnail(el, event) {
      let video = el.getElementsByClassName('video')[0];
      if (!video && el.closest('.contain-video')) {
        video = el.closest('.contain-video').getElementsByClassName('video')[0];
      }
      if (this.nativeControlsHandled(video, event)) return;
      if (video && video.tagName == 'VIDEO' && video.paused) {
        video.addEventListener('playing', () => this.removeThumbnail(el), { once: true });
      } else {
        this.removeThumbnail(el);
      }
      this.togglePlay(el);
    },
    removeThumbnail(el){
      const videoContainer = el.closest('.external-video');
      const imgThumbnail = videoContainer.getElementsByClassName('img-thumbnail')[0];
      const imgThumbnailMobile = videoContainer.getElementsByClassName('img-thumbnail')[1];
      if (imgThumbnail) {
        imgThumbnail.classList.add('hidden');
        imgThumbnail.classList.add('md:hidden');
      }
      if (imgThumbnailMobile) {
        imgThumbnailMobile.classList.add('hidden');
      }
    },
    externalLoad(el, host, id, loop, controls = 1) {
      if (host !== 'youtube') return;
      const src = `https://www.youtube.com/embed/${id}?mute=1&playlist=${id}&autoplay=1&playsinline=1&enablejsapi=1&modestbranding=1&rel=0&controls=${controls}&showinfo=${controls}`;
      const pointerEvent = controls == 0 ? " pointer-events-none" : '';
      requestAnimationFrame(() => {
        const videoContainer = el.closest('.external-video');
        const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.userAgent.includes('Macintosh') && navigator.maxTouchPoints > 1);
        const borderRadiusClass = (isIOS && videoContainer.classList.contains('rounded-[10px]')) ? 'rounded-[10px]' : '';
        const hadFocus = videoContainer.contains(document.activeElement);
        videoContainer.innerHTML = `<iframe data-video-loop="${loop}" class="iframe-video absolute w-full h-full video top-1/2 -translate-y-1/2 ${borderRadiusClass} ${pointerEvent}"
          frameborder="0" host="${host}" allow="accelerometer; autoplay; encrypted-media; gyroscope; picture-in-picture" allowfullscreen playsinline
          src="${src}"></iframe>`;
        if (hadFocus) videoContainer.querySelector('.iframe-video').focus();

        videoContainer.querySelector('.iframe-video').addEventListener("load", () => {
          setTimeout(() => {
            this.play(videoContainer);

            if (host == 'youtube') {
              this.ytIframeId++;
              videoContainer.querySelector('.iframe-video').contentWindow.postMessage(JSON.stringify({
                event: 'listening',
                id: this.ytIframeId,
                channel: 'widget'
              }), '*');
              videoContainer.querySelector('.iframe-video').contentWindow.postMessage(JSON.stringify({
                event: 'command',
                func: 'addEventListener',
                args: ['onStateChange'],
                id: this.ytIframeId,
                channel: 'widget'
              }), '*');
            }
          }, 100);
        });
      });

      this.externalListen();
    },
    externalListen() {
      if (!this.externalListened) {
        window.addEventListener('message', (event) => {
          var iframes = document.getElementsByTagName('IFRAME');

          for (let i = 0, iframe, win, message; i < iframes.length; i++) {
            iframe = iframes[i];

            // Cross-browser way to get iframe's window object
            win = iframe.contentWindow || iframe.contentDocument.defaultView;

            if (win === event.source) {
              if (event.origin == 'https://www.youtube.com') {
                message = JSON.parse(event.data);
                if (iframe.getAttribute('data-video-loop') === 'true') {
                  if (message.info && message.info.playerState == 0) {
                    this.externalPostCommand(iframe, 'play');
                  }  
                }
                if (message.info && [0, 1, 2].includes(message.info.playerState)) {
                  iframe.parentNode.dispatchEvent(new CustomEvent('video:state', { detail: { playing: message.info.playerState == 1 } }));
                }
                if (message.info && message.info.playerState == 1) {
                  iframe.parentNode.classList.remove('paused');
                  iframe.parentNode.classList.remove('function-paused');
                }
                if (message.info && message.info.playerState == 2) {
                  iframe.parentNode.classList.add('paused');
                }
              }
            }
          }
        });

        this.externalListened = true;
      }
    },
    externalPostCommand(iframe, cmd) {
      const host = iframe.getAttribute('host');
      const command = {
        "event": "command",
        "func": cmd + "Video"
      };

      iframe.contentWindow.postMessage(JSON.stringify(command), '*');
    },
    // Pause the slideshow's autoplay while the visitor watches a video in it
    holdSlider(el, hold) {
      const root = el.closest('.x-container-slideshow');
      const splide = root?.splide;
      if (!splide || splide.options.autoplay !== true || root.classList.contains('video-playing') === hold) return;
      const autoplay = splide.Components.Autoplay;
      root.classList.toggle('video-playing', hold);
      if (hold) {
        autoplay.pause();
        return;
      }
      const resume = () => {
        if (!root.classList.contains('video-playing')) autoplay.play();
      };
      if (splide.options.pauseOnHover && window.matchMedia('(hover: hover)').matches && root.matches(':hover')) {
        root.addEventListener('mouseleave', resume, { once: true });
      } else {
        resume();
      }
    },
    toggleMute(el) {
      let video = el.closest('.video-hero') && el.closest('.video-hero').getElementsByClassName('video')[0];
      if (!video && el.closest('.contain-video')) {
        video = el.closest('.contain-video').getElementsByClassName('video')[0];
      }
      if (video) {
          if (video.tagName != 'IFRAME') {
            video.muted = !video.muted;
          }
      }
    }
  });

  Alpine.data('xProductCard', (
    sectionId,
    productUrl,
    productId
  ) => ({
    isSelect: false,
    productId: productId,
    showOptions: false,
    loadingProductEls: '',
    init() {
      document.addEventListener(`product-card-variant-select:updated:${sectionId}:${productUrl}`, (e) => {
        this.checkVariantSelected();
        this.loadingProductEls = '';
      });
    },
    checkVariantSelected() {
      const fieldset = [...document.querySelectorAll(`#variant-update-${sectionId} fieldset`)];
      if(fieldset.findIndex(item => !item.querySelector("input:checked")) == "-1") {
        this.isSelect = true;
      }
    },
    toggleOptions() {
      this.showOptions = !this.showOptions;
      if (!this.showOptions) this.syncOptions();
    },
    syncOptions() {
      const card = this.$el.closest('.card-product');
      const popup = Array.from(card.querySelectorAll('.choose-options')).find((node) => node.querySelector('.x-variants-data-js'));
      Alpine.store('xQuickView').syncCardSelection(card, popup);
    }
  }));

  Alpine.data('xImageComparison', (sectionId, layout) => ({
    load(e) {
      if (layout == "horizontal") {
        this.$refs.image.style.setProperty('--compare_' + sectionId, e.target.value + '%');
      } else {
        this.$refs.image.style.setProperty('--compare_vertical_' + sectionId, 100 - e.target.value + '%');
      }
    },
    resizeWindow(el) {
      addEventListener("resize", () => {
        this.setMinMaxInput(el, layout);
      });
    },
    disableScroll(el) {
      let isfocus = true;
      window.addEventListener('wheel', () => {
        if (isfocus) {
          el.blur();
          isfocus = false;
        }
      });
    },
    setMinMaxInput(el) {
      el.min = 0;
      el.max = 100;
    },
    animateValue(el) {
      const targetValue = parseFloat(el.value);
      let currentHorizontalValue = 100;
      let currentVerticalValue = 0; 
      const totalDuration = 1000;
      let startTime = null; 
    
      const easeInOutSlowEnd = (t) => t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2
    
      const step = (timestamp) => {
        if (!startTime) startTime = timestamp;
        const elapsedTime = timestamp - startTime;
        const progress = Math.min(elapsedTime / totalDuration, 1);
    
        const easedProgress = easeInOutSlowEnd(progress);
    
        if (layout === "horizontal") {
          currentHorizontalValue = 100 + (targetValue - 100) * easedProgress; 
          el.value = currentHorizontalValue.toFixed(2);
          this.$refs.image.style.setProperty('--compare_' + sectionId, currentHorizontalValue + '%');
    
          if (progress < 1) {
            requestAnimationFrame(step);
          } else {
            el.value = targetValue; 
            this.$refs.image.style.setProperty('--compare_' + sectionId, targetValue + '%');
          }
        } else {
          currentVerticalValue = (100 - targetValue) * easedProgress; 
          el.value = (100 - currentVerticalValue).toFixed(2);
          this.$refs.image.style.setProperty('--compare_vertical_' + sectionId, currentVerticalValue + '%');
    
          if (progress < 1) {
            requestAnimationFrame(step);
          } else {
            el.value = targetValue;
            this.$refs.image.style.setProperty('--compare_vertical_' + sectionId, 100 - targetValue + '%');
          }
        }
      };
    
      requestAnimationFrame(step);
    }        
  }));

  Alpine.data('xFeaturedCollection', (sectionId, pageParam, renderedTab) => ({
    currentTab: 1,
    loaded: [renderedTab],
    pending: [],
    init() {
      this.loadData(this.currentTab);
    },
    select(index, tabEl) {
      this.currentTab = index;
      this.loadData(index);
      this.scrollToTab(tabEl);
    },
    async loadData(index) {
      if (this.loaded.includes(index) || this.pending.includes(index)) return;
      this.pending.push(index);

      try {
        const params = new URLSearchParams({ section_id: sectionId, [pageParam]: index });
        const response = await fetch(`${window.location.pathname}?${params}`);
        if (!response.ok) throw new Error(`Request failed with status ${response.status}`);

        const html = new DOMParser().parseFromString(await response.text(), 'text/html');
        const panel = html.getElementById(`x-fc-${sectionId}-${index}`);
        if (!panel) throw new Error(`Tab ${index} is missing from the response`);

        this.$refs.panels.appendChild(panel);
        this.loaded.push(index);
      } catch (error) {
        console.error('Featured collections:', error);
      } finally {
        this.pending = this.pending.filter((item) => item !== index);
      }
    },
    scrollToTab(tabEl) {
      const list = tabEl?.parentElement;
      if (!list || list.scrollWidth <= list.clientWidth) return;
      const offset = tabEl.getBoundingClientRect().left - list.getBoundingClientRect().left;
      list.scrollBy({ left: offset - (list.clientWidth - tabEl.offsetWidth) / 2, behavior: 'smooth' });
    }
  }));

  Alpine.data('xFeaturedCollectionPromotionSlide', () => ({
    isMobile: true,
    init() {
      const breakpoint = window.matchMedia('(max-width: 767px)');
      this.isMobile = breakpoint.matches;
      this.onChange = (event) => {
        this.isMobile = event.matches;
        this.$nextTick(() => this.$root.closest('.x-splide')?.splide?.refresh());
      };
      this.breakpoint = breakpoint;
      breakpoint.addEventListener('change', this.onChange);
    },
    destroy() {
      this.breakpoint.removeEventListener('change', this.onChange);
    }
  }));

  Alpine.data('xScrollPromotion', () => ({
    target: null,
    lastValue: null,
    rafId: null,
    onUpdate: null,
    observer: null,
    fillObserver: null,

    load(el) {
      const track = el.querySelector('.scrolling-container');
      const item = track?.firstElementChild;
      if (!item) return;

      this.fillObserver?.disconnect();
      this.fillObserver = new ResizeObserver(() => this.fillTrack(track, item));
      this.fillObserver.observe(track.parentElement);
      this.fillObserver.observe(item);
    },

    // Repeat the item until the track covers the viewport plus the one item that scrolls out
    fillTrack(track, item) {
      const itemWidth = item.offsetWidth;
      if (!itemWidth) return;

      const copies = Math.ceil(track.parentElement.clientWidth / itemWidth) + 1;
      const frag = document.createDocumentFragment();
      for (let i = track.children.length; i < copies; i++) {
        frag.appendChild(this.cloneItem(item));
      }
      track.appendChild(frag);
      track.style.setProperty('--copies', track.children.length);
      track.classList.add('animate-scroll-banner');
    },

    cloneItem(item) {
      const clone = item.cloneNode(true);
      clone.setAttribute('aria-hidden', 'true');
      clone.querySelectorAll('a, button, [tabindex]').forEach((node) => node.setAttribute('tabindex', '-1'));
      clone.querySelectorAll('[data-shopify-editor-block]').forEach((node) => node.removeAttribute('data-shopify-editor-block'));
      return clone;
    },

    createObserver(el) {
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

      this.teardown();
      this.target = el;
      this.lastValue = null;
      this.onUpdate = () => this.requestUpdate();

      const option = {
        root: null,
        rootMargin: '300px',
        threshold: 0
      };

      this.observer = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            window.addEventListener('scroll', this.onUpdate, { passive: true });
            window.addEventListener('resize', this.onUpdate, { passive: true });
            this.requestUpdate();
          } else {
            this.stopListening();
          }
        });
      }, option);

      this.observer.observe(el);
    },

    requestUpdate() {
      if (this.rafId) return;
      this.rafId = requestAnimationFrame(() => {
        this.rafId = null;
        this.updateRotation();
      });
    },

    updateRotation() {
      const element = this.target?.firstElementChild;
      if (!element) return;

      const windowHeight = window.innerHeight;
      const rect = element.getBoundingClientRect();
      const center = rect.top + rect.height / 2;
      if (center <= -200 || center >= windowHeight + 200) return;

      const value = Math.max(Math.min((center / windowHeight) * 10 - 5, 5), -5);
      if (value === this.lastValue) return;
      this.lastValue = value;
      element.style.transform = `rotate(${value}deg) translateX(-20px)`;
    },

    stopListening() {
      if (this.onUpdate) {
        window.removeEventListener('scroll', this.onUpdate);
        window.removeEventListener('resize', this.onUpdate);
      }
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = null;
      }
    },

    teardown() {
      this.observer?.disconnect();
      this.observer = null;
      this.stopListening();
    },

    destroy() {
      this.fillObserver?.disconnect();
      this.fillObserver = null;
      this.teardown();
    }
  }));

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

  Alpine.data('xTooltips', () => ({
    flipDown: false,
    _scrollHandler: null,
    _resizeHandler: null,
    _scrollTicking: false,
    _visibilityObserver: null,
    _anchorVisible: false,
    _content: null,
    _flipInit: false,
    _viewportMiddle: 0,
    handleTooltipsPosition() {
      const anchor = this.$el.parentElement;

      this._scrollHandler = () => {
        if (!this._anchorVisible || this._scrollTicking) return;
        this._scrollTicking = true;
        requestAnimationFrame(() => {
          this._updateFlip();
          this._scrollTicking = false;
        });
      };

      this._resizeHandler = () => {
        this._viewportMiddle = window.innerHeight / 2;
        this._scrollHandler();
      };

      this._visibilityObserver = new IntersectionObserver((entries) => {
        entries.forEach((entry) => {
          this._anchorVisible = entry.isIntersecting;
          if (this._anchorVisible) {
            this._viewportMiddle = window.innerHeight / 2;
            this._updateFlip();
            window.addEventListener('scroll', this._scrollHandler, { passive: true });
            window.addEventListener('resize', this._resizeHandler, { passive: true });
          } else {
            window.removeEventListener('scroll', this._scrollHandler);
            window.removeEventListener('resize', this._resizeHandler);
          }
        });
      });
      this._visibilityObserver.observe(anchor);
    },
    _updateFlip() {
      const anchor = this.$el.parentElement;
      const anchorRect = anchor.getBoundingClientRect();
      const anchorCenter = anchorRect.top + anchorRect.height / 2;
      const flipDown = anchorCenter < this._viewportMiddle;

      if (this._flipInit && flipDown === this.flipDown) return;
      this._flipInit = true;
      this.flipDown = flipDown;

      this._content ??= this.$el.querySelector('.tooltip-content');
      this._content?.classList.toggle('tooltips-flip-down', flipDown);
      this._content?.classList.toggle('tooltips-flip-up', !flipDown);
    },

    destroy() {
      this._visibilityObserver?.disconnect();
      window.removeEventListener('scroll', this._scrollHandler);
      window.removeEventListener('resize', this._resizeHandler);
    }
  }));
})