if (!window.XTheme.loadedScript.has('cart-fields.js')) {
  window.XTheme.loadedScript.add('cart-fields.js');

  requestAnimationFrame(() => {
    document.addEventListener('alpine:init', () => {
      Alpine.data('xCartFields', (
        isCartDrawer,
        currentLanguage,
        excludeDay,
        holidayList,
        dateFormat
      ) => ({
        tDeliveryDate: '',
        cartDeliveryDateField: '',
        deliveryDateFieldError: false,
        deliveryDateString: window.XTheme.select_date,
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
    });
  });
}