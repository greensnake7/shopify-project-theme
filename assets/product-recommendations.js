if (!window.XTheme.loadedScript.has('product-recommendations.js')) {
  window.XTheme.loadedScript.add('product-recommendations.js');

  requestAnimationFrame(() => {
    document.addEventListener('alpine:init', () => {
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
    });
  });
}