/* ==========================================================================
   ÓPTICAS EAM | Utilities (Formatters, WhatsApp Deep Link, UI Helpers)
   ========================================================================== */

(function (global) {
  'use strict';

  let modalCloseTimer = null;

  const Utils = {
    escapeHtml(str) {
      if (str === null || str === undefined) return '';
      return String(str)
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;')
        .replace(/"/g, '&quot;')
        .replace(/'/g, '&#39;');
    },

    formatCLP(amount) {
      const n = Number(amount) || 0;
      return '$' + n.toLocaleString('es-CL');
    },

    formatRut(raw) {
      const cleaned = String(raw || '').replace(/[^0-9kK]/g, '').toUpperCase();
      if (cleaned.length <= 1) return cleaned;
      const body = cleaned.slice(0, -1);
      const dv = cleaned.slice(-1);
      const formattedBody = body.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
      return `${formattedBody}-${dv}`;
    },

    validateRut(raw) {
      const cleaned = String(raw || '').replace(/[^0-9kK]/g, '').toUpperCase();
      if (cleaned.length < 8 || cleaned.length > 9) return false;
      const body = cleaned.slice(0, -1);
      const dv = cleaned.slice(-1);
      if (!/^\d+$/.test(body)) return false;

      let sum = 0;
      let multiplier = 2;
      for (let i = body.length - 1; i >= 0; i--) {
        sum += parseInt(body[i], 10) * multiplier;
        multiplier = multiplier === 7 ? 2 : multiplier + 1;
      }
      const mod = 11 - (sum % 11);
      const expectedDv = mod === 11 ? '0' : (mod === 10 ? 'K' : String(mod));
      return dv === expectedDv;
    },

    /* Instant Chilean phone detection & live formatter:
       - Leading 9 -> Mobile (+56 9 XXXX XXXX)
       - Leading 2 -> Fixed landline RM (+56 2 XXXX XXXX)
       - Leading 3,4,5(not 56),6,7 -> Regional landline (+56 XX XXX XXXX) */
    parseChileanPhone(raw, isDeleting = false) {
      const str = String(raw || '');
      if (!str.trim()) return { formatted: '', kind: null, nationalDigits: '' };

      // If user backspaced the digit right after "+56 ", clear completely in one keystroke
      if (/^\+?56\s+$/.test(str)) {
        return { formatted: '', kind: null, nationalDigits: '' };
      }

      const trimmed = str.trim();
      const hasPlus = trimmed.startsWith('+');
      let digits = trimmed.replace(/\D/g, '');

      if (!digits) {
        return hasPlus && !isDeleting
          ? { formatted: '+', kind: null, nationalDigits: '' }
          : { formatted: '', kind: null, nationalDigits: '' };
      }

      if (hasPlus) {
        if (digits === '5') {
          return isDeleting
            ? { formatted: '', kind: null, nationalDigits: '' }
            : { formatted: '+5', kind: null, nationalDigits: '' };
        }
        if (digits === '56') {
          return isDeleting
            ? { formatted: '', kind: null, nationalDigits: '' }
            : { formatted: '+56', kind: null, nationalDigits: '' };
        }
        if (digits.startsWith('56')) {
          digits = digits.slice(2);
        }
      } else if (digits.startsWith('56')) {
        if (digits.length === 2) {
          return isDeleting
            ? { formatted: '', kind: null, nationalDigits: '' }
            : { formatted: '+56', kind: null, nationalDigits: '' };
        }
        digits = digits.slice(2);
      }

      digits = digits.replace(/^0+/, '');
      if (!digits) {
        return { formatted: '', kind: null, nationalDigits: '' };
      }

      const nat = digits.slice(0, 9);
      const first = nat[0];

      if (first === '9') {
        const rest = nat.slice(1);
        let formatted = '+56 9';
        if (rest.length > 0 && rest.length <= 4) {
          formatted += ' ' + rest;
        } else if (rest.length > 4) {
          formatted += ' ' + rest.slice(0, 4) + ' ' + rest.slice(4, 8);
        }
        return { formatted, kind: 'mobile', nationalDigits: nat };
      }

      if (first === '2') {
        const rest = nat.slice(1);
        let formatted = '+56 2';
        if (rest.length > 0 && rest.length <= 4) {
          formatted += ' ' + rest;
        } else if (rest.length > 4) {
          formatted += ' ' + rest.slice(0, 4) + ' ' + rest.slice(4, 8);
        }
        return { formatted, kind: 'landline', nationalDigits: nat };
      }

      if (/[34567]/.test(first)) {
        if (nat === '5' && !hasPlus) {
          return { formatted: '5', kind: null, nationalDigits: nat };
        }
        let formatted = '+56 ' + nat.slice(0, 2);
        if (nat.length > 2 && nat.length <= 5) {
          formatted += ' ' + nat.slice(2);
        } else if (nat.length > 5) {
          formatted += ' ' + nat.slice(2, 5) + ' ' + nat.slice(5, 9);
        }
        return { formatted, kind: 'landline_regional', nationalDigits: nat };
      }

      let formatted = '+56 ' + nat.slice(0, 1);
      if (nat.length > 1 && nat.length <= 5) {
        formatted += ' ' + nat.slice(1);
      } else if (nat.length > 5) {
        formatted += ' ' + nat.slice(1, 5) + ' ' + nat.slice(5, 9);
      }
      return { formatted, kind: 'other', nationalDigits: nat };
    },

    formatChileanPhone(raw, isDeleting = false) {
      return this.parseChileanPhone(raw, isDeleting).formatted;
    },

    validateChileanPhone(raw) {
      const parsed = this.parseChileanPhone(raw, false);
      return parsed.nationalDigits.length === 9 && (parsed.kind === 'mobile' || parsed.kind === 'landline' || parsed.kind === 'landline_regional');
    },

    bindChileanPhoneInput(inputEl, badgeEl = null, hintEl = null) {
      if (!inputEl) return;
      const defaultHint = hintEl ? hintEl.textContent : '';

      const syncUi = (isDeleting) => {
        const parsed = Utils.parseChileanPhone(inputEl.value, isDeleting);
        inputEl.value = parsed.formatted;

        if (badgeEl) {
          if (parsed.kind === 'mobile') {
            badgeEl.hidden = false;
            badgeEl.className = 'phone-kind-pill is-mobile';
            badgeEl.textContent = 'Móvil · +56 9';
          } else if (parsed.kind === 'landline' || parsed.kind === 'landline_regional') {
            badgeEl.hidden = false;
            badgeEl.className = 'phone-kind-pill is-landline';
            badgeEl.textContent = parsed.kind === 'landline' ? 'Red fija · +56 2' : 'Red fija';
          } else {
            badgeEl.hidden = true;
            badgeEl.textContent = '';
          }
        }

        if (hintEl) {
          if (parsed.kind === 'mobile') {
            hintEl.textContent = 'Celular / WhatsApp (+56 9 XXXX XXXX)';
            hintEl.style.color = 'var(--accent-olive)';
          } else if (parsed.kind === 'landline') {
            hintEl.textContent = 'Teléfono fijo identificado (+56 2 XXXX XXXX)';
            hintEl.style.color = 'var(--accent-havana)';
          } else if (parsed.kind === 'landline_regional') {
            hintEl.textContent = 'Teléfono fijo regional identificado';
            hintEl.style.color = 'var(--accent-havana)';
          } else {
            hintEl.textContent = defaultHint;
            hintEl.style.color = '';
          }
        }
      };

      if (inputEl.value && inputEl.value.trim()) {
        syncUi(false);
      }

      inputEl.addEventListener('input', (e) => {
        const isDeleting = Boolean(e && e.inputType && String(e.inputType).startsWith('delete'));
        syncUi(isDeleting);
      });
    },

    categoryLabel(cat) {
      const map = {
        opticos: 'Lentes Ópticos',
        sol: 'Lentes de Sol',
        contacto: 'Lentes de Contacto'
      };
      return map[cat] || cat;
    },

    getSwatchStyle(colorName) {
      const def = (global.EAM_SEED.colorMap || {})[colorName];
      if (!def) return 'background-color: #9E9589;';
      if (def.pattern) return `background: ${def.pattern};`;
      return `background-color: ${def.hex};`;
    },

    /* RF-03: WhatsApp Deep Link prefilled with exact product name & SKU */
    buildWhatsAppProductUrl(product, selectedColor) {
      const phone = global.EAM_SEED.brand.whatsappNumber;
      const colorText = selectedColor ? ` en color ${selectedColor}` : '';
      const msg = `Hola Ópticas EAM, me interesa consultar disponibilidad y cristales para el modelo "${product.name}" (Código: ${product.sku}${colorText}, Talla/Calibre: ${product.size}).`;
      return `https://wa.me/${phone}?text=${encodeURIComponent(msg)}`;
    },

    buildWhatsAppGeneralUrl(message, customPhone) {
      const phone = customPhone || global.EAM_SEED.brand.whatsappNumber;
      return `https://wa.me/${phone}?text=${encodeURIComponent(message)}`;
    },

    buildGoogleCalendarUrl(apt, branch) {
      if (apt && apt.calendarUrl) return apt.calendarUrl;
      const durations = { 'evaluacion-visual': 35, 'control-contacto': 25, 'retiro-ajuste': 15 };
      const dur = durations[apt.serviceId] || 30;
      const [y, m, d] = String(apt.date || '2026-12-08').split('-').map(Number);
      const [hh, mm] = String(apt.time || '10:00').split(':').map(Number);
      const endTotal = hh * 60 + mm + dur;
      const pad = (n) => String(n).padStart(2, '0');
      const compactDate = `${y}${pad(m)}${pad(d)}`;
      const startStr = `${compactDate}T${pad(hh)}${pad(mm)}00`;
      const endStr = `${compactDate}T${pad(Math.floor(endTotal / 60) % 24)}${pad(endTotal % 60)}00`;
      const location = branch ? `${branch.name}, ${branch.address}` : 'Opticas EAM';
      const details = [
        `Reserva #${apt.id}`,
        `Paciente: ${apt.patientName}${apt.patientRut ? ' (' + apt.patientRut + ')' : ''}`,
        `Telefono: ${apt.patientPhone || ''}`,
        `Correo: ${apt.patientEmail || ''}`,
        `Profesional: ${apt.professionalName || 'Equipo Clinico Sucursal'}`,
        apt.notes ? `Notas: ${apt.notes}` : ''
      ].filter(Boolean).join('\n');

      const params = new URLSearchParams({
        action: 'TEMPLATE',
        text: `Cita Opticas EAM | ${apt.serviceName} (${apt.patientName})`,
        dates: `${startStr}/${endStr}`,
        ctz: 'America/Santiago',
        location,
        details
      });
      return `https://calendar.google.com/calendar/render?${params.toString()}`;
    },

    formatDateReadable(iso) {
      if (!iso) return '';
      const parts = iso.split('-');
      if (parts.length !== 3) return iso;
      const d = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
      const days = ['Domingo', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
      const months = ['Ene', 'Feb', 'Mar', 'Abr', 'May', 'Jun', 'Jul', 'Ago', 'Sep', 'Oct', 'Nov', 'Dic'];
      return `${days[d.getDay()]} ${d.getDate()} ${months[d.getMonth()]}`;
    },

    toast(message, type = 'info') {
      const root = document.getElementById('toast-root');
      if (!root) return;
      const el = document.createElement('div');
      el.className = `toast toast-${type}`;
      el.textContent = message;
      root.appendChild(el);
      setTimeout(() => {
        el.classList.add('is-leaving');
        setTimeout(() => el.remove(), 300);
      }, 3600);
    },

    openModal(htmlContent) {
      const root = document.getElementById('modal-root');
      if (!root) return;
      if (modalCloseTimer) {
        clearTimeout(modalCloseTimer);
        modalCloseTimer = null;
      }
      root.classList.remove('is-closing');
      root.innerHTML = `
        <div class="modal-panel" role="document">
          <button class="icon-btn modal-close" id="global-modal-close" aria-label="Cerrar ventana">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8">
              <line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>
            </svg>
          </button>
          ${htmlContent}
        </div>
      `;
      root.hidden = false;
      document.body.style.overflow = 'hidden';

      // Set modal transform-origin relative to last click so it emerges elastically from the trigger
      const panel = root.querySelector('.modal-panel');
      const last = global.EAM_MOTION && global.EAM_MOTION.lastClick;
      if (panel && last && Number.isFinite(last.x) && Number.isFinite(last.y)) {
        const rect = panel.getBoundingClientRect();
        const ox = Math.max(12, Math.min(rect.width - 12, last.x - rect.left));
        const oy = Math.max(12, Math.min(rect.height - 12, last.y - rect.top));
        panel.style.setProperty('--modal-origin-x', `${Math.round(ox)}px`);
        panel.style.setProperty('--modal-origin-y', `${Math.round(oy)}px`);
      }

      const closeBtn = document.getElementById('global-modal-close');
      if (closeBtn) closeBtn.addEventListener('click', () => Utils.closeModal());
      root.onclick = (e) => {
        if (e.target === root) Utils.closeModal();
      };
    },

    closeModal() {
      const root = document.getElementById('modal-root');
      if (!root || root.hidden) return;
      root.classList.add('is-closing');
      if (modalCloseTimer) clearTimeout(modalCloseTimer);
      modalCloseTimer = setTimeout(() => {
        root.hidden = true;
        root.classList.remove('is-closing');
        root.innerHTML = '';
        document.body.style.overflow = '';
        modalCloseTimer = null;
      }, 230);
    },

    /* RNF-01: Validate uploaded image <= 300 KB and convert to DataURL */
    readOptimizedImageFile(file) {
      return new Promise((resolve, reject) => {
        if (!file) return reject(new Error('No se seleccionó archivo.'));
        if (!file.type.startsWith('image/')) {
          return reject(new Error('Solo se permiten imágenes (WebP, JPG, PNG). Los catálogos PDF no están permitidos (RNF-01).'));
        }
        const kb = file.size / 1024;
        if (kb > 300) {
          return reject(new Error(`La imagen pesa ${kb.toFixed(0)} KB y supera el límite máximo de 300 KB (RNF-01). Comprímela a WebP/JPG antes de subir.`));
        }
        const reader = new FileReader();
        reader.onload = () => resolve({ dataUrl: reader.result, sizeKb: Math.round(kb) });
        reader.onerror = () => reject(new Error('No se pudo leer el archivo de imagen.'));
        reader.readAsDataURL(file);
      });
    },

    icons: {
      whatsapp: `<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor" aria-hidden="true"><path d="M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91 0-2.65-1.03-5.14-2.9-7.01A9.816 9.816 0 0 0 12.04 2m5.81 13.97c-.24.69-1.41 1.31-1.95 1.39-.5.08-1.14.11-1.84-.12-.43-.14-.98-.32-1.69-.63-2.97-1.28-4.91-4.29-5.06-4.49-.15-.2-1.21-1.61-1.21-3.07s.76-2.18 1.03-2.48c.27-.3.59-.37.79-.37h.57c.18 0 .43-.07.67.51.24.59.84 2.04.91 2.19.07.15.12.32.02.52-.1.2-.15.32-.3.5-.15.17-.31.39-.44.52-.15.15-.3.31-.13.6.17.3.77 1.27 1.66 2.06 1.14 1.01 2.1 1.33 2.4 1.48.3.15.47.12.64-.07.17-.2.74-.86.94-1.16.2-.3.4-.25.67-.15.27.1 1.73.82 2.03.96.3.15.49.22.57.35.07.12.07.72-.17 1.41Z"/></svg>`,
      search: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><circle cx="11" cy="11" r="7"/><line x1="20" y1="20" x2="16.65" y2="16.65"/></svg>`,
      calendar: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/></svg>`,
      mapPin: `<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/></svg>`,
      photo: `<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="3" y="5" width="18" height="14" rx="2"/><circle cx="8.5" cy="10" r="1.5"/><path d="M21 15l-4.5-4.5L9 18"/></svg>`
    },

    renderMedia(src, alt, placeholderLabel = 'Espacio para fotografía', dark = false) {
      if (src && String(src).trim()) {
        return `<img src="${this.escapeHtml(src)}" alt="${this.escapeHtml(alt || '')}" loading="lazy" />`;
      }
      return `
        <div class="media-placeholder ${dark ? 'is-dark' : ''}" role="img" aria-label="${this.escapeHtml(placeholderLabel)}">
          <span class="media-placeholder-icon">${this.icons.photo}</span>
          <span class="media-placeholder-label">${this.escapeHtml(placeholderLabel)}</span>
        </div>
      `;
    }
  };

  global.EAM_UTILS = Utils;
})(window);
