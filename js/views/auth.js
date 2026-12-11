/* ==========================================================================
   ÓPTICAS EAM | Auth Views (Login by RUT & Register + Auto-Redirect)
   ========================================================================== */

(function (global) {
  'use strict';

  const U = () => global.EAM_UTILS;
  const S = () => global.EAM_STORE;

  function renderLoginView(container) {
    const u = U();
    const pendingCtx = S().getState().authRedirectContext;

    container.innerHTML = `
      <section class="auth-section fade-in">
        <div class="container">
          <div class="auth-grid">
            <div>
              <span class="eyebrow">Acceso Pacientes, Locales y Administración</span>
              <h1 class="display-title" style="margin-bottom:1rem;">Bienvenido de vuelta a <em>Ópticas EAM</em></h1>
              <p class="section-subtitle">
                Inicia sesión con tu RUT para confirmar y revisar tus citas, o accede al Panel Administrativo con tu cuenta autorizada. Si el RUT que ingreses no existe en nuestros registros, te redirigiremos automáticamente al formulario de registro.
              </p>
              <ul class="feature-list">
                <li><span class="feature-check">✓</span><span><strong>Pacientes:</strong> reserva rápida e historial de citas por sucursal.</span></li>
                <li>
                  <span class="feature-check">✓</span>
                  <span>
                    <strong>Administrador Total:</strong> acceso completo CMS con RUT <code class="mono">76.974.865-2</code> o correo <code class="mono">sebaxchelo@gmail.com</code>.<br />
                    <small style="color:var(--accent-havana);font-weight:500;">Contraseña temporal de diseño: <code class="mono">AdminEAM2026!</code></small>
                  </span>
                </li>
                <li><span class="feature-check">✓</span><span><strong>Sucursales:</strong> cuentas independientes con agenda semanal aislada.</span></li>
              </ul>
            </div>

            <div class="auth-card">
              <h2 class="serif" style="font-size:1.95rem;margin-bottom:0.35rem;">Iniciar Sesión</h2>
              <p class="text-muted" style="font-size:0.86rem;margin-bottom:1.35rem;">
                ¿No tienes cuenta todavía? <a href="#registro" style="color:var(--accent-havana);font-weight:600;text-decoration:underline;">Regístrate aquí</a>
              </p>

              ${pendingCtx && pendingCtx.reason ? `
                <div class="auth-alert auth-alert-info">${u.escapeHtml(pendingCtx.reason)}</div>
              ` : ''}

              <form id="login-form" class="form-grid">
                <div class="field">
                  <label for="login-rut">RUT *</label>
                  <input class="input mono" type="text" id="login-rut" required placeholder="12.345.678-5" autocomplete="username" />
                  <span class="field-hint">Ingresa tu RUT con dígito verificador (sin puntos o con puntos)</span>
                </div>
                <div class="field">
                  <label for="login-password">Contraseña *</label>
                  <input class="input" type="password" id="login-password" required placeholder="Ingresa tu contraseña" autocomplete="current-password" />
                </div>
                <button type="submit" class="btn btn-primary btn-lg btn-block">Ingresar</button>
              </form>

              <div class="demo-accounts-box">
                <p><strong>Accesos rápidos de prueba (Frontend Demo):</strong></p>
                <div class="demo-btn-row">
                  <button type="button" class="btn btn-havana btn-sm" data-demo-login="76.974.865-2" data-demo-pass="AdminEAM2026!">
                    Admin (76.974.865-2)
                  </button>
                  <button type="button" class="btn btn-olive btn-sm" data-demo-login="11.111.111-1" data-demo-pass="LocalEAM2026!">
                    Sucursal Balmaceda
                  </button>
                  <button type="button" class="btn btn-secondary btn-sm" data-demo-login="18.456.789-K" data-demo-pass="Paciente2026!">
                    Paciente Demo
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
    `;

    const loginRutInput = document.getElementById('login-rut');
    if (loginRutInput) {
      loginRutInput.addEventListener('input', () => {
        const val = loginRutInput.value;
        // Format as Chilean RUT unless user is typing an email (e.g. optica.eam@gmail.com)
        if (!val.includes('@') && !/[a-jl-zA-JL-Z]/.test(val)) {
          loginRutInput.value = u.formatRut(val);
        }
      });
    }

    const handlePostLogin = (user) => {
      const ctx = S().consumeAuthRedirectContext();
      global.EAM_APP.refreshHeader();
      u.toast(`Bienvenido/a, ${user.name}`, 'success');
      if (ctx && ctx.returnHash) {
        global.location.hash = ctx.returnHash;
      } else if (S().canAccessAdminPanel(user)) {
        global.location.hash = '#admin';
      } else {
        global.location.hash = '#inicio';
      }
    };

    document.getElementById('login-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const rawInput = document.getElementById('login-rut').value.trim();
      const password = document.getElementById('login-password').value;
      const isEmail = rawInput.includes('@');

      if (!isEmail && !u.validateRut(rawInput)) {
        u.toast('Ingresa un RUT chileno válido (ej. 12.345.678-5).', 'danger');
        if (loginRutInput) loginRutInput.focus();
        return;
      }

      const res = await S().login(rawInput, password);

      if (!res.ok) {
        if (res.reason === 'not_found') {
          const prevCtx = S().getState().authRedirectContext || {};
          const formatted = isEmail ? rawInput : u.formatRut(rawInput);
          S().setAuthRedirectContext({
            ...prevCtx,
            prefillRut: isEmail ? '' : formatted,
            prefillEmail: isEmail ? rawInput : '',
            reason: isEmail
              ? `No encontramos una cuenta con el correo "${rawInput}". Completa tu registro a continuación.`
              : `No encontramos ninguna cuenta registrada con el RUT "${formatted}". Completa tu registro a continuación para continuar.`
          });
          u.toast('RUT no encontrado. Redirigiendo a Registro...', 'warning');
          global.location.hash = '#registro';
          return;
        }
        u.toast('Contraseña incorrecta. Verifica tus datos o usa los accesos de prueba.', 'danger');
        return;
      }

      handlePostLogin(res.user);
    });

    container.querySelectorAll('[data-demo-login]').forEach((btn) => {
      btn.addEventListener('click', async () => {
        const id = btn.getAttribute('data-demo-login');
        const pass = btn.getAttribute('data-demo-pass');
        const res = await S().login(id, pass);
        if (res.ok) handlePostLogin(res.user);
      });
    });
  }

  function renderRegisterView(container) {
    const u = U();
    const pendingCtx = S().getState().authRedirectContext || {};
    const prefillEmail = pendingCtx.prefillEmail || '';
    const prefillRut = pendingCtx.prefillRut || '';

    container.innerHTML = `
      <section class="auth-section fade-in">
        <div class="container">
          <div class="auth-grid">
            <div>
              <span class="eyebrow">Crea tu Cuenta en Segundos</span>
              <h1 class="display-title" style="margin-bottom:1rem;">Únete a <em>Ópticas EAM</em></h1>
              <p class="section-subtitle">
                Regístrate con tu RUT para reservar horas en cualquiera de nuestras sucursales, guardar tus citas y recibir recordatorios personalizados.
              </p>
              <div class="mission-card" style="margin-top:1.75rem;padding:1.4rem;">
                <span class="mission-num">¿ERES ADMINISTRADOR O LOCAL?</span>
                <p style="font-size:0.88rem;">
                  Si ya tienes acceso como administrador (<code class="mono">76.974.865-2</code> / <code class="mono">sebaxchelo@gmail.com</code>) o encargado de sucursal, ingresa directamente por <a href="#login" style="color:var(--accent-havana);font-weight:600;text-decoration:underline;">Iniciar Sesión</a>.
                </p>
              </div>
            </div>

            <div class="auth-card">
              <h2 class="serif" style="font-size:1.95rem;margin-bottom:0.35rem;">Crear Cuenta</h2>
              <p class="text-muted" style="font-size:0.86rem;margin-bottom:1.25rem;">
                ¿Ya tienes cuenta? <a href="#login" style="color:var(--accent-havana);font-weight:600;text-decoration:underline;">Iniciar Sesión</a>
              </p>

              ${pendingCtx.reason ? `
                <div class="auth-alert auth-alert-warning">${u.escapeHtml(pendingCtx.reason)}</div>
              ` : ''}

              <form id="register-form" class="form-grid">
                <div class="field">
                  <label for="reg-name">Nombre completo *</label>
                  <input class="input" id="reg-name" required placeholder="Ej. Valentina Paredes" autocomplete="name" />
                </div>
                <div class="form-row-2">
                  <div class="field">
                    <label for="reg-rut">RUT *</label>
                    <input class="input mono" id="reg-rut" required value="${u.escapeHtml(prefillRut)}" placeholder="12.345.678-5" maxlength="12" inputmode="text" />
                    <span class="field-hint">Con guion y dígito verificador</span>
                  </div>
                  <div class="field">
                    <label for="reg-phone" style="display:flex;align-items:center;justify-content:space-between;gap:0.35rem;">
                      <span>Teléfono / WhatsApp *</span>
                      <span class="phone-kind-pill" id="reg-phone-badge" hidden></span>
                    </label>
                    <input class="input mono" id="reg-phone" required placeholder="9 1234 5678 o 2 2345 6789" maxlength="15" inputmode="tel" autocomplete="tel" />
                    <span class="field-hint" id="reg-phone-hint">Escribe 9 (móvil) o 2 (red fija)</span>
                  </div>
                </div>
                <div class="field">
                  <label for="reg-email">Correo electrónico *</label>
                  <input class="input" type="email" id="reg-email" required value="${u.escapeHtml(prefillEmail)}" placeholder="tu@correo.cl" autocomplete="email" />
                </div>
                <div class="field">
                  <label for="reg-password">Contraseña *</label>
                  <input class="input" type="password" id="reg-password" required minlength="6" placeholder="Mínimo 6 caracteres" autocomplete="new-password" />
                </div>
                <button type="submit" class="btn btn-primary btn-lg btn-block">Registrarme y Continuar</button>
              </form>
            </div>
          </div>
        </div>
      </section>
    `;

    const rutInput = document.getElementById('reg-rut');
    if (rutInput) {
      rutInput.addEventListener('input', () => {
        rutInput.value = u.formatRut(rutInput.value);
      });
    }

    const regPhoneInput = document.getElementById('reg-phone');
    const regPhoneBadge = document.getElementById('reg-phone-badge');
    const regPhoneHint = document.getElementById('reg-phone-hint');
    u.bindChileanPhoneInput(regPhoneInput, regPhoneBadge, regPhoneHint);

    document.getElementById('register-form').addEventListener('submit', async (e) => {
      e.preventDefault();
      const name = document.getElementById('reg-name').value;
      const rut = document.getElementById('reg-rut').value;
      const email = document.getElementById('reg-email').value;
      const phone = document.getElementById('reg-phone').value;
      const password = document.getElementById('reg-password').value;

      if (!u.validateRut(rut)) {
        u.toast('Ingresa un RUT chileno válido (ej. 12.345.678-5).', 'danger');
        if (rutInput) rutInput.focus();
        return;
      }

      if (!u.validateChileanPhone(phone)) {
        u.toast('Ingresa un teléfono válido de 9 dígitos (ej. +56 9 1234 5678 o +56 2 2345 6789).', 'danger');
        if (regPhoneInput) regPhoneInput.focus();
        return;
      }

      const res = await S().register({ name, rut, email, phone, password });
      if (!res.ok) {
        if (res.reason === 'already_exists') {
          u.toast('Ese RUT o correo ya está registrado. Redirigiendo a Iniciar Sesión...', 'warning');
          global.location.hash = '#login';
        }
        return;
      }

      const ctx = S().consumeAuthRedirectContext();
      global.EAM_APP.refreshHeader();
      u.toast(`¡Cuenta creada! Bienvenido/a, ${res.user.name}.`, 'success');
      if (ctx && ctx.returnHash) {
        global.location.hash = ctx.returnHash;
      } else {
        global.location.hash = '#inicio';
      }
    });
  }

  global.EAM_AUTH = {
    renderLogin: renderLoginView,
    renderRegister: renderRegisterView
  };
})(window);
