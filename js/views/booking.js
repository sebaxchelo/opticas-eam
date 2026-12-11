/* ==========================================================================
   ÓPTICAS EAM | Multi-Branch Weekly Appointment Booking & My Appointments
   (Direct-to-Action Zero-Scroll Flow + Chilean RUT & Phone Auto-Format)
   ========================================================================== */

(function (global) {
  'use strict';

  const U = () => global.EAM_UTILS;
  const S = () => global.EAM_STORE;

  const bookingDraft = {
    step: 1,
    branchId: 'balmaceda',
    serviceId: 'evaluacion-visual',
    professionalId: 'all',
    date: null,
    time: null,
    notes: '',
    confirmedApt: null
  };

  function renderBookingView(container, queryParams) {
    const u = U();
    const state = S().getState();
    const user = S().getCurrentUser();

    if (queryParams && Object.keys(queryParams).length > 0) {
      let hasBranchParam = false;
      let hasServiceParam = false;
      if (queryParams.branch && state.branches.some((b) => b.id === queryParams.branch)) {
        bookingDraft.branchId = queryParams.branch;
        bookingDraft.professionalId = 'all';
        bookingDraft.time = null;
        hasBranchParam = true;
      }
      if (queryParams.service && global.EAM_SEED.appointmentTypes.some((t) => t.id === queryParams.service)) {
        bookingDraft.serviceId = queryParams.service;
        hasServiceParam = true;
      }
      if (queryParams.sku) {
        bookingDraft.notes = `Interés en probar modelo SKU ${queryParams.sku}`;
      }
      if (hasBranchParam && hasServiceParam) {
        bookingDraft.step = 3;
      } else if (hasBranchParam && bookingDraft.step === 1) {
        bookingDraft.step = 2;
      }
    }

    if (!bookingDraft.date && state.upcomingDays.length) {
      bookingDraft.date = state.upcomingDays[0].iso;
    }

    const branch = S().getBranchById(bookingDraft.branchId);
    const service = global.EAM_SEED.appointmentTypes.find((t) => t.id === bookingDraft.serviceId) || global.EAM_SEED.appointmentTypes[0];

    if (bookingDraft.confirmedApt) {
      const apt = bookingDraft.confirmedApt;
      const aptBranch = S().getBranchById(apt.branchId);

      container.innerHTML = `
        <section class="booking-direct-section fade-in">
          <div class="container booking-shell">
            <div class="booking-card" style="text-align:center;max-width:680px;margin:0.5rem auto 0;">
              <span class="badge badge-success" style="margin-bottom:0.65rem;">Reserva Confirmada · #${u.escapeHtml(apt.id)}</span>
              <h1 class="serif" style="font-size:clamp(1.75rem,2.6vw,2.25rem);margin-bottom:0.45rem;">¡Tu hora ha sido <em>reservada</em>!</h1>
              <p class="text-muted" style="font-size:0.9rem;max-width:520px;margin:0 auto 1.15rem;">
                Bloqueamos el horario en <strong>${u.escapeHtml(aptBranch.name)}</strong> y enviamos el comprobante con los datos de tu consulta.
              </p>

              <div class="specs-table" style="text-align:left;margin-bottom:1.25rem;">
                <div class="spec-cell"><span>Sucursal</span><strong>${u.escapeHtml(aptBranch.name)}</strong></div>
                <div class="spec-cell"><span>Dirección</span><strong>${u.escapeHtml(aptBranch.address)}</strong></div>
                <div class="spec-cell"><span>Tipo de Atención</span><strong>${u.escapeHtml(apt.serviceName)}</strong></div>
                <div class="spec-cell"><span>Profesional</span><strong>${u.escapeHtml(apt.professionalName || 'Equipo Clínico Sucursal')}</strong></div>
                <div class="spec-cell"><span>Fecha y Bloque</span><strong>${u.escapeHtml(u.formatDateReadable(apt.date))} · ${u.escapeHtml(apt.time)} hrs</strong></div>
                <div class="spec-cell"><span>Paciente</span><strong>${u.escapeHtml(apt.patientName)}${apt.patientRut ? ` · ${u.escapeHtml(apt.patientRut)}` : ''}</strong></div>
              </div>

              <div style="display:flex;flex-wrap:wrap;justify-content:center;gap:0.65rem;">
                <a href="${u.escapeHtml(u.buildGoogleCalendarUrl(apt, aptBranch))}" target="_blank" rel="noopener noreferrer" class="btn btn-olive">
                  ${u.icons.calendar} Añadir a Google Calendar
                </a>
                <a href="#mis-citas" class="btn btn-primary">Ver Mis Citas</a>
                <button type="button" class="btn btn-secondary" id="book-another-btn">Agendar otra hora</button>
              </div>
            </div>
          </div>
        </section>
      `;

      document.getElementById('book-another-btn').addEventListener('click', () => {
        bookingDraft.confirmedApt = null;
        bookingDraft.step = 1;
        bookingDraft.time = null;
        bookingDraft.professionalId = 'all';
        renderBookingView(container);
      });
      return;
    }

    const profsToday = S().getProfessionalsAtBranch(bookingDraft.branchId, bookingDraft.date);
    if (bookingDraft.professionalId !== 'all' && !profsToday.some((p) => p.id === bookingDraft.professionalId)) {
      bookingDraft.professionalId = 'all';
    }
    const daySlots = S().getAvailableSlotsForBooking(bookingDraft.branchId, bookingDraft.date, bookingDraft.professionalId);

    const selectedSlotObj = daySlots.find((s) => s.time === bookingDraft.time);
    const assignedProfPreview = selectedSlotObj
      ? (selectedSlotObj.providers.find((p) => !p.booked) || selectedSlotObj.providers[0])
      : null;

    let stepBodyHtml = '';

    if (bookingDraft.step === 1) {
      stepBodyHtml = `
        <div class="booking-step-head">
          <h2>1. Selecciona la sucursal</h2>
          <span class="text-muted" style="font-size:0.82rem;">Haz clic en una sucursal para continuar</span>
        </div>
        <div class="option-cards option-cards-branches">
          ${state.branches.map((b) => {
            const profCount = S().getProfessionalsAtBranch(b.id).length;
            return `
              <button type="button" class="option-card ${b.id === bookingDraft.branchId ? 'selected' : ''}" data-pick-branch="${b.id}">
                <div style="display:flex;align-items:center;justify-content:space-between;width:100%;gap:0.5rem;">
                  <span class="badge badge-havana">${u.escapeHtml(b.city)}</span>
                  <span style="font-size:0.74rem;color:var(--accent-olive);font-weight:500;">${profCount} ${profCount === 1 ? 'profesional' : 'profesionales'}</span>
                </div>
                <strong>${u.escapeHtml(b.name)}</strong>
                <small>${u.escapeHtml(b.address)}</small>
              </button>
            `;
          }).join('')}
        </div>
        <div style="display:flex;justify-content:flex-end;margin-top:1rem;">
          <button type="button" class="btn btn-primary" id="step-next-btn">Continuar con ${u.escapeHtml(branch.name.replace('Sucursal ', ''))} →</button>
        </div>
      `;
    } else if (bookingDraft.step === 2) {
      stepBodyHtml = `
        <div class="booking-step-head">
          <h2>2. ¿Qué tipo de atención necesitas?</h2>
          <span class="badge badge-olive">${u.escapeHtml(branch.name)}</span>
        </div>
        <div class="option-cards option-cards-services">
          ${global.EAM_SEED.appointmentTypes.map((t) => `
            <button type="button" class="option-card ${t.id === bookingDraft.serviceId ? 'selected' : ''}" data-pick-service="${t.id}">
              <span class="mono" style="font-size:0.72rem;color:var(--accent-olive);">${u.escapeHtml(t.duration)}</span>
              <strong>${u.escapeHtml(t.name)}</strong>
              <small>${u.escapeHtml(t.desc)}</small>
            </button>
          `).join('')}
        </div>
        <div style="display:flex;justify-content:space-between;margin-top:1rem;">
          <button type="button" class="btn btn-secondary btn-sm" id="step-prev-btn">← Cambiar sucursal</button>
          <button type="button" class="btn btn-primary" id="step-next-btn">Elegir Día y Horario →</button>
        </div>
      `;
    } else if (bookingDraft.step === 3) {
      stepBodyHtml = `
        <div class="booking-step-head">
          <h2>3. Elige día y bloque horario</h2>
          <span class="text-muted" style="font-size:0.82rem;"><strong>${u.escapeHtml(branch.name)}</strong> · ${u.escapeHtml(service.name)}</span>
        </div>

        <div class="days-strip">
          ${state.upcomingDays.map((d) => {
            const slotsForDay = S().getAvailableSlotsForBooking(bookingDraft.branchId, d.iso, 'all');
            const availCount = slotsForDay.filter((s) => !s.allBooked).length;
            return `
              <button type="button" class="day-btn ${d.iso === bookingDraft.date ? 'active' : ''}" data-pick-date="${d.iso}">
                <span>${u.escapeHtml(d.dayName)}</span>
                <strong>${u.escapeHtml(d.shortDate)}</strong>
                <span style="font-size:0.66rem;margin-top:0.12rem;">${availCount} cupos</span>
              </button>
            `;
          }).join('')}
        </div>

        ${profsToday.length ? `
          <div style="display:flex;align-items:center;flex-wrap:wrap;gap:0.45rem;margin-bottom:0.75rem;">
            <span style="font-size:0.74rem;text-transform:uppercase;letter-spacing:0.08em;color:var(--ink-secondary);margin-right:0.2rem;">
              Profesional:
            </span>
            <button type="button" class="filter-pill ${bookingDraft.professionalId === 'all' ? 'active' : ''}" data-pick-prof="all">
              Cualquiera disponible
            </button>
            ${profsToday.map((p) => `
              <button type="button" class="filter-pill ${bookingDraft.professionalId === p.id ? 'active' : ''}" data-pick-prof="${p.id}">
                ${u.escapeHtml(p.name)}
              </button>
            `).join('')}
          </div>
        ` : ''}

        <div style="display:flex;align-items:baseline;justify-content:space-between;flex-wrap:wrap;gap:0.5rem;margin-bottom:0.55rem;">
          <h3 style="font-size:0.78rem;text-transform:uppercase;letter-spacing:0.09em;color:var(--ink-secondary);">
            Horarios del ${u.escapeHtml(u.formatDateReadable(bookingDraft.date))}
          </h3>
          ${assignedProfPreview ? `
            <span style="font-size:0.8rem;color:var(--accent-olive);">
              <strong>${u.escapeHtml(bookingDraft.time)} hrs</strong> con <strong>${u.escapeHtml(assignedProfPreview.name)}</strong>
            </span>
          ` : ''}
        </div>

        ${daySlots.length ? `
          <div class="slots-grid" style="gap:0.5rem;">
            ${daySlots.map((slotObj) => {
              const isBooked = slotObj.allBooked;
              const freeProf = slotObj.providers.find((p) => !p.booked);
              return `
                <button
                  type="button"
                  class="slot-btn ${bookingDraft.time === slotObj.time && !isBooked ? 'selected' : ''}"
                  style="padding:0.58rem 0.5rem;"
                  data-pick-time="${slotObj.time}"
                  ${isBooked ? 'disabled title="Horario ya reservado"' : `title="Atiende: ${u.escapeHtml(freeProf ? freeProf.name : 'Equipo Clínico')}"`}
                >
                  ${slotObj.time}
                </button>
              `;
            }).join('')}
          </div>
        ` : `
          <div class="empty-state" style="padding:1.25rem;">
            <p style="margin:0;">No hay bloques disponibles en esta sucursal para este día. Selecciona otro día.</p>
          </div>
        `}

        <div style="display:flex;justify-content:space-between;align-items:center;margin-top:1.05rem;">
          <button type="button" class="btn btn-secondary btn-sm" id="step-prev-btn">← Volver</button>
          <button type="button" class="btn btn-primary" id="step-next-btn" ${bookingDraft.time ? '' : 'disabled style="opacity:0.5;cursor:not-allowed;"'}>
            Confirmar Datos →
          </button>
        </div>
      `;
    } else if (bookingDraft.step === 4) {
      stepBodyHtml = `
        <div class="booking-step-head" style="margin-bottom:0.65rem;">
          <h2>4. Confirmar reserva</h2>
        </div>

        <div class="specs-table specs-table-4" style="margin-bottom:0.95rem;">
          <div class="spec-cell"><span>Sucursal</span><strong>${u.escapeHtml(branch.name)}</strong></div>
          <div class="spec-cell"><span>Atención</span><strong>${u.escapeHtml(service.name)}</strong></div>
          <div class="spec-cell"><span>Profesional</span><strong>${u.escapeHtml(assignedProfPreview ? assignedProfPreview.name : 'Equipo Clínico Sucursal')}</strong></div>
          <div class="spec-cell"><span>Fecha y Hora</span><strong>${u.escapeHtml(u.formatDateReadable(bookingDraft.date))} · <span class="mono">${u.escapeHtml(bookingDraft.time)} hrs</span></strong></div>
        </div>

        ${!user ? `
          <div class="auth-alert auth-alert-warning" style="margin-bottom:0.9rem;">
            <strong>Inicia sesión o regístrate para confirmar tu cita.</strong><br />
            Conservaremos tu horario elegido en <strong>${u.escapeHtml(branch.name)}</strong> mientras accedes o creas tu cuenta.
          </div>
          <div style="display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:0.75rem;">
            <button type="button" class="btn btn-ghost btn-sm" id="step-prev-btn">← Cambiar horario</button>
            <div style="display:flex;flex-wrap:wrap;gap:0.65rem;">
              <button type="button" class="btn btn-secondary" id="booking-go-login">Ya tengo cuenta · Iniciar Sesión</button>
              <button type="button" class="btn btn-primary" id="booking-go-register">Registrarme ahora</button>
            </div>
          </div>
        ` : `
          <form id="booking-confirm-form" class="form-grid" style="gap:0.75rem;">
            <div class="form-row-2">
              <div class="field">
                <label for="bk-name">Nombre del paciente *</label>
                <input class="input" id="bk-name" required value="${u.escapeHtml(user.name)}" />
              </div>
              <div class="field">
                <label for="bk-rut">RUT del paciente *</label>
                <input class="input mono" id="bk-rut" required value="${u.escapeHtml(user.rut || '')}" placeholder="12.345.678-9" maxlength="12" />
              </div>
            </div>
            <div class="form-row-2">
              <div class="field">
                <label for="bk-phone" style="display:flex;align-items:center;justify-content:space-between;gap:0.35rem;">
                  <span>Teléfono / WhatsApp *</span>
                  <span class="phone-kind-pill" id="bk-phone-badge" hidden></span>
                </label>
                <input class="input mono" id="bk-phone" required value="${u.escapeHtml(user.phone || '')}" placeholder="9 1234 5678 o 2 2345 6789" maxlength="15" inputmode="tel" />
              </div>
              <div class="field">
                <label for="bk-email">Correo de confirmación *</label>
                <input class="input" type="email" id="bk-email" required value="${u.escapeHtml(user.email)}" />
              </div>
            </div>
            <div class="field">
              <label for="bk-notes">Notas adicionales (opcional)</label>
              <input class="input" id="bk-notes" value="${u.escapeHtml(bookingDraft.notes)}" placeholder="Receta previa o comentario breve..." />
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap;gap:0.65rem;margin-top:0.2rem;">
              <button type="button" class="btn btn-secondary btn-sm" id="step-prev-btn">← Cambiar horario</button>
              <button type="submit" class="btn btn-primary">Confirmar Reserva de Hora</button>
            </div>
          </form>
        `}
      `;
    }

    const stepsMeta = [
      { n: 1, label: 'Sucursal' },
      { n: 2, label: 'Atención' },
      { n: 3, label: 'Fecha y Hora' },
      { n: 4, label: 'Confirmar' }
    ];

    container.innerHTML = `
      <section class="booking-direct-section fade-in">
        <div class="container booking-shell">
          <div class="booking-top-bar">
            <div class="booking-top-title">
              <h1>Agendar <em>Cita</em></h1>
              <span class="text-muted" style="font-size:0.82rem;">Disponibilidad en tiempo real</span>
            </div>
            <div class="stepper-compact" role="tablist" aria-label="Pasos de reserva">
              ${stepsMeta.map((st) => {
                const isDone = bookingDraft.step > st.n;
                const isActive = bookingDraft.step === st.n;
                return `
                  <button
                    type="button"
                    class="step-pill ${isActive ? 'active' : (isDone ? 'done' : '')}"
                    ${isDone ? `data-goto-step="${st.n}" title="Volver a ${u.escapeHtml(st.label)}"` : 'disabled'}
                  >
                    <span class="step-num">${isDone ? '✓' : st.n}</span>
                    <span>${st.label}</span>
                  </button>
                `;
              }).join('')}
            </div>
          </div>

          <div class="booking-card">
            ${stepBodyHtml}
          </div>
        </div>
      </section>
    `;

    bindBookingEvents(container);
  }

  function bindBookingEvents(container) {
    const u = U();

    container.querySelectorAll('[data-goto-step]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const targetStep = Number(btn.getAttribute('data-goto-step'));
        if (targetStep >= 1 && targetStep < bookingDraft.step) {
          bookingDraft.step = targetStep;
          renderBookingView(container);
        }
      });
    });

    container.querySelectorAll('[data-pick-branch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const picked = btn.getAttribute('data-pick-branch');
        if (bookingDraft.branchId !== picked) {
          bookingDraft.branchId = picked;
          bookingDraft.professionalId = 'all';
          bookingDraft.time = null;
        }
        bookingDraft.step = 2;
        renderBookingView(container);
      });
    });

    container.querySelectorAll('[data-pick-service]').forEach((btn) => {
      btn.addEventListener('click', () => {
        bookingDraft.serviceId = btn.getAttribute('data-pick-service');
        bookingDraft.step = 3;
        renderBookingView(container);
      });
    });

    container.querySelectorAll('[data-pick-date]').forEach((btn) => {
      btn.addEventListener('click', () => {
        bookingDraft.date = btn.getAttribute('data-pick-date');
        bookingDraft.professionalId = 'all';
        bookingDraft.time = null;
        renderBookingView(container);
      });
    });

    container.querySelectorAll('[data-pick-prof]').forEach((btn) => {
      btn.addEventListener('click', () => {
        bookingDraft.professionalId = btn.getAttribute('data-pick-prof');
        bookingDraft.time = null;
        renderBookingView(container);
      });
    });

    container.querySelectorAll('[data-pick-time]').forEach((btn) => {
      btn.addEventListener('click', () => {
        bookingDraft.time = btn.getAttribute('data-pick-time');
        renderBookingView(container);
      });
    });

    const prevBtn = document.getElementById('step-prev-btn');
    if (prevBtn) {
      prevBtn.addEventListener('click', () => {
        bookingDraft.step = Math.max(1, bookingDraft.step - 1);
        renderBookingView(container);
      });
    }

    const nextBtn = document.getElementById('step-next-btn');
    if (nextBtn) {
      nextBtn.addEventListener('click', () => {
        if (bookingDraft.step === 3 && !bookingDraft.time) {
          u.toast('Por favor selecciona un bloque horario disponible.', 'warning');
          return;
        }
        bookingDraft.step = Math.min(4, bookingDraft.step + 1);
        renderBookingView(container);
      });
    }

    const goReg = document.getElementById('booking-go-register');
    if (goReg) {
      goReg.addEventListener('click', () => {
        S().setAuthRedirectContext({
          returnHash: '#agendar',
          reason: 'Regístrate para confirmar tu hora reservada en Ópticas EAM.'
        });
        global.location.hash = '#registro';
      });
    }

    const goLogin = document.getElementById('booking-go-login');
    if (goLogin) {
      goLogin.addEventListener('click', () => {
        S().setAuthRedirectContext({
          returnHash: '#agendar',
          reason: 'Inicia sesión para completar tu reserva. Si tu RUT no está registrado, te llevaremos al registro.'
        });
        global.location.hash = '#login';
      });
    }

    const bkRutInput = document.getElementById('bk-rut');
    if (bkRutInput) {
      bkRutInput.addEventListener('input', () => {
        bkRutInput.value = u.formatRut(bkRutInput.value);
      });
    }

    const bkPhoneInput = document.getElementById('bk-phone');
    const bkPhoneBadge = document.getElementById('bk-phone-badge');
    if (bkPhoneInput) {
      u.bindChileanPhoneInput(bkPhoneInput, bkPhoneBadge, null);
    }

    const confirmForm = document.getElementById('booking-confirm-form');
    if (confirmForm) {
      confirmForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const rutVal = document.getElementById('bk-rut').value;
        const phoneVal = document.getElementById('bk-phone').value;
        if (!u.validateRut(rutVal)) {
          u.toast('Ingresa un RUT chileno válido para confirmar la reserva.', 'danger');
          if (bkRutInput) bkRutInput.focus();
          return;
        }
        if (!u.validateChileanPhone(phoneVal)) {
          u.toast('Ingresa un teléfono válido de 9 dígitos (ej. +56 9 1234 5678 o +56 2 2345 6789).', 'danger');
          if (bkPhoneInput) bkPhoneInput.focus();
          return;
        }
        const res = await S().bookAppointment({
          branchId: bookingDraft.branchId,
          professionalId: bookingDraft.professionalId,
          serviceId: bookingDraft.serviceId,
          date: bookingDraft.date,
          time: bookingDraft.time,
          patientName: document.getElementById('bk-name').value,
          patientRut: rutVal,
          patientEmail: document.getElementById('bk-email').value,
          patientPhone: phoneVal,
          notes: document.getElementById('bk-notes').value
        });
        if (!res.ok) {
          u.toast('Ese bloque ya fue tomado por otro paciente. Selecciona otro horario.', 'danger');
          bookingDraft.step = 3;
          bookingDraft.time = null;
          renderBookingView(container);
          return;
        }
        bookingDraft.confirmedApt = res.appointment;
        u.toast('¡Hora confirmada correctamente!', 'success');
        renderBookingView(container);
      });
    }
  }

  function renderMyAppointmentsView(container) {
    const u = U();
    const user = S().getCurrentUser();
    if (!user) {
      S().setAuthRedirectContext({
        returnHash: '#mis-citas',
        reason: 'Aún no has iniciado sesión. Regístrate o inicia sesión para ver y administrar tus citas.'
      });
      global.location.hash = '#registro';
      return;
    }

    const myApts = S().getState().appointments.filter(
      (a) => a.patientEmail.toLowerCase() === user.email.toLowerCase()
    );

    container.innerHTML = `
      <section class="booking-direct-section fade-in">
        <div class="container">
          <div class="booking-top-bar">
            <div class="booking-top-title">
              <h1>Mis citas <em>agendadas</em></h1>
              <span class="text-muted" style="font-size:0.82rem;">${u.escapeHtml(user.email)}</span>
            </div>
            <a href="#agendar" class="btn btn-primary btn-sm">+ Agendar nueva cita</a>
          </div>

          ${myApts.length ? `
            <div class="admin-panel-card">
              <div class="table-scroll">
                <table class="data-table">
                  <thead>
                    <tr>
                      <th>Código</th>
                      <th>Sucursal</th>
                      <th>Atención / Profesional</th>
                      <th>Fecha y Hora</th>
                      <th>Estado</th>
                      <th>Acción</th>
                    </tr>
                  </thead>
                  <tbody>
                    ${myApts.map((a) => {
                      const b = S().getBranchById(a.branchId);
                      return `
                        <tr>
                          <td class="mono">#${u.escapeHtml(a.id)}</td>
                          <td><strong>${u.escapeHtml(b.name)}</strong></td>
                          <td>
                            <div>${u.escapeHtml(a.serviceName)}</div>
                            <div style="font-size:0.76rem;color:var(--accent-olive);">${u.escapeHtml(a.professionalName || 'Equipo Clínico Sucursal')}</div>
                          </td>
                          <td>${u.escapeHtml(u.formatDateReadable(a.date))} · <span class="mono">${u.escapeHtml(a.time)}</span></td>
                          <td><span class="badge ${a.status === 'confirmada' ? 'badge-success' : 'badge-danger'}">${u.escapeHtml(a.status)}</span></td>
                          <td>
                            ${a.status === 'confirmada' ? `<button type="button" class="btn btn-danger btn-sm" data-cancel-apt="${a.id}">Cancelar</button>` : '-'}
                          </td>
                        </tr>
                      `;
                    }).join('')}
                  </tbody>
                </table>
              </div>
            </div>
          ` : `
            <div class="empty-state" style="padding:2.5rem 1.5rem;">
              <h3>Todavía no tienes citas agendadas</h3>
              <p>Elige tu sucursal más cercana y reserva un bloque semanal en segundos.</p>
              <a href="#agendar" class="btn btn-primary">Agendar mi primera hora</a>
            </div>
          `}
        </div>
      </section>
    `;

    container.querySelectorAll('[data-cancel-apt]').forEach((btn) => {
      btn.addEventListener('click', () => {
        S().updateAppointmentStatus(btn.getAttribute('data-cancel-apt'), 'cancelada');
        u.toast('Cita cancelada. El bloque horario quedó nuevamente disponible.', 'info');
        renderMyAppointmentsView(container);
      });
    });
  }

  global.EAM_BOOKING = {
    render: renderBookingView,
    renderMyAppointments: renderMyAppointmentsView,
    clearConfirmed() {
      if (bookingDraft.confirmedApt) {
        bookingDraft.confirmedApt = null;
        bookingDraft.step = 1;
        bookingDraft.time = null;
      }
    }
  };
})(window);
