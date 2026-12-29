if (!window.XTheme.loadedScript.has('featured-collection.js')) {
  window.XTheme.loadedScript.add('featured-collection.js');

  requestAnimationFrame(() => {
    document.addEventListener('alpine:init', () => {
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
    });
  });
}
