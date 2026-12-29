if (!window.XTheme.loadedScript.has('cart-countdown-timer.js')) {
  window.XTheme.loadedScript.add('cart-countdown-timer.js');

  requestAnimationFrame(() => {
    // Also covers pages where no timer is rendered: the next one starts from the full time
    document.addEventListener('product:added', (event) => {
      if (!event.detail?.isInsurance) localStorage.removeItem('cartCountdown');
    });

    document.addEventListener('alpine:init', () => {
      Alpine.data('xCartCountdownTimer', (messageTemplate, minutes) => ({
        timeLeft: null,
        timestamp: null,
        interval: null,
        formattedMessage: '',
        message: messageTemplate,
        countdownTime: minutes * 60,
        loadingClearCart: false,
        errorMessage: false,
        clearSuccess: false,
        minutesText: '',
        onProductAdded: null,
        destroy() {
          this.clearInterval();
          document.removeEventListener('product:added', this.onProductAdded);
        },

        initCountdown(minutesText) {
          this.minutesText = minutesText;
          const savedState = this.loadState();
          if (this.timeLeft === null || savedState.timeLeft === 0) {
            this.sync(this.countdownTime);
          }
          this.handleCountdown();
          this.clearInterval();
          this.startCountdown();

          document.removeEventListener('product:added', this.onProductAdded);
          this.onProductAdded = (event) => {
            if (event.detail?.isInsurance) return;
            this.reset(this.countdownTime);
            this.handleCountdown();
            this.clearInterval();
            this.startCountdown();
          };
          document.addEventListener('product:added', this.onProductAdded);
        },

        sync(countdownTime) {
          const savedState = this.loadState();
          if (savedState && savedState.timeLeft > 0) {
            const elapsed = Math.floor((Date.now() - savedState.timestamp) / 1000);
            this.timeLeft = Math.max(0, savedState.timeLeft - elapsed);
          } else {
            this.timeLeft = countdownTime;
          }
          this.timestamp = Date.now();
          this.saveState();
        },

        reset(countdownTime) {
          this.timeLeft = countdownTime;
          this.timestamp = Date.now();
          this.saveState();
        },

        clearInterval() {
          if (this.interval) {
            clearInterval(this.interval);
            this.interval = null;
          }
        },

        clearLocalStorage() {
          localStorage.removeItem('cartCountdown');
        },

        saveState() {
          localStorage.setItem('cartCountdown', JSON.stringify({
            timeLeft: this.timeLeft,
            timestamp: this.timestamp,
          }));
        },

        loadState() {
          const savedState = localStorage.getItem('cartCountdown');
          return savedState ? JSON.parse(savedState) : null;
        },

        startCountdown() {
          this.interval = setInterval(() => {
            if (this.timeLeft > 0) {
              this.timeLeft--;
              this.handleCountdown();
            } else {
              this.clearInterval();
              this.clearCart();
            }
          }, 1000);
        },

        handleCountdown() {
          const minutes = Math.floor(this.timeLeft / 60);
          const seconds = this.timeLeft % 60;
          const formattedTime = `<span class=\"font-bold\">${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')} ${this.minutesText}!</span>`;
          this.formattedMessage = this.message.replace('{timer}', formattedTime);
        },

        clearCart() {
          this.loadingClearCart = true;
          this.errorMessage = false;
          return Alpine.store('xCartHelper').withCartLock(() => {
            // A product was added while waiting for the lock
            if (this.timeLeft > 0) {
              this.loadingClearCart = false;
              return;
            }
            return fetch(window.Shopify.routes.root + 'cart/clear.js', {
              method: 'POST',
              headers: {
                'Content-Type': 'application/json'
              },
              body: JSON.stringify({ "sections": Alpine.store('xCartHelper').getSectionsToRender().map((section) => section.id) })
            })
              .then((response) => Alpine.store('xCartHelper').cartJson(response))
              .then((response) => {
                this.clearSuccess = true;
                this.clearLocalStorage();
                Alpine.store('xCartHelper').reRenderSections(response.sections);
                Alpine.store('xCartHelper').currentItemCount = parseInt(document.getElementById('cart-icon-bubble').innerHTML);
                document.dispatchEvent(new CustomEvent("cart:items-changed"));
              })
              .catch((error) => {
                console.error('Error:', error);
              }).finally(() => {
                this.loadingClearCart = false;
              });
          });
        }
      }));
    });
  });
}
