if (!window.XTheme.loadedScript.has('scrolling-promotion.js')) {
  window.XTheme.loadedScript.add('scrolling-promotion.js');

  requestAnimationFrame(() => {
    document.addEventListener('alpine:init', () => {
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
    });
  });
}
