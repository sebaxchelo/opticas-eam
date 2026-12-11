/* ==========================================================================
   ÓPTICAS EAM | Full CMS Admin Panel (optica.eam@gmail.com) & Branch Isolation
   (Catalog, Professionals & Schedules, Multi-local Booking, Leads, Reviews, Blog)
   ========================================================================== */

(function (global) {
  'use strict';

  const U = () => global.EAM_UTILS;
  const S = () => global.EAM_STORE;

  const adminUi = {
    tab: 'overview', // overview | catalog | professionals | schedule | leads | reviews | blog
    selectedBranchId: 'balmaceda',
    selectedProfId: 'prof-1',
    catalogFilterCat: 'all',
    catalogSearch: ''
  };

  function renderAdminView(container) {
    const u = U();
    const user = S().getCurrentUser();

    if (!user) {
      S().setAuthRedirectContext({
        returnHash: '#admin',
        reason: 'No has iniciado sesión. Para acceder al Panel de Administración inicia sesión con sebaxchelo@gmail.com (o regístrate si eres paciente nuevo).'
      });
      global.location.hash = '#registro';
      return;
    }

    if (!S().canAccessAdminPanel(user)) {
      container.innerHTML = `
        <section class="section fade-in">
          <div class="container" style="max-width:640px;">
            <div class="empty-state">
              <span class="badge badge-danger" style="margin-bottom:0.85rem;">Acceso Restringido · RBAC</span>
              <h3>Panel exclusivo para Administración y Sucursales</h3>
              <p>
                Tu sesión actual (<strong>${u.escapeHtml(user.email)}</strong>) corresponde a una cuenta de paciente. Para ingresar al CMS completo inicia sesión con <code class="mono">sebaxchelo@gmail.com</code> o una cuenta de sucursal.
              </p>
              <div style="display:flex;justify-content:center;gap:0.75rem;flex-wrap:wrap;">
                <a href="#mis-citas" class="btn btn-primary">Ir a Mis Citas</a>
                <button type="button" class="btn btn-secondary" id="admin-switch-account">Cambiar de cuenta</button>
              </div>
            </div>
          </div>
        </section>
      `;
      document.getElementById('admin-switch-account').addEventListener('click', () => {
        S().logout();
        global.EAM_APP.refreshHeader();
        global.location.hash = '#login';
      });
      return;
    }

    const isSuperAdmin = S().isAdmin(user);
    const state = S().getState();

    if (!isSuperAdmin) {
      adminUi.selectedBranchId = user.branchId;
      if (!['schedule'].includes(adminUi.tab)) {
        adminUi.tab = 'schedule';
      }
    }

    if (state.professionals.length && !S().getProfessionalById(adminUi.selectedProfId)) {
      adminUi.selectedProfId = state.professionals[0].id;
    }

    const navItems = isSuperAdmin
      ? [
          { id: 'overview', label: 'Resumen General', count: '' },
          { id: 'catalog', label: 'Catálogo Digital', count: state.products.length },
          { id: 'professionals', label: 'Profesionales y Horarios', count: state.professionals.length },
          { id: 'schedule', label: 'Agenda Multi-local', count: state.appointments.filter((a) => a.status === 'confirmada').length },
          { id: 'leads', label: 'Operativos Empresas', count: state.leads.length },
          { id: 'reviews', label: 'Reseñas Google', count: state.reviews.length },
          { id: 'blog', label: 'Blog Clínico', count: state.blogArticles.length }
        ]
      : [
          {
            id: 'schedule',
            label: `Agenda ${S().getBranchById(user.branchId).name}`,
            count: state.appointments.filter((a) => a.branchId === user.branchId && a.status === 'confirmada').length
          }
        ];

    let tabHtml = '';
    if (adminUi.tab === 'overview' && isSuperAdmin) tabHtml = renderOverviewTab();
    else if (adminUi.tab === 'catalog' && isSuperAdmin) tabHtml = renderCatalogTab();
    else if (adminUi.tab === 'professionals' && isSuperAdmin) tabHtml = renderProfessionalsTab();
    else if (adminUi.tab === 'schedule') tabHtml = renderScheduleTab(isSuperAdmin);
    else if (adminUi.tab === 'leads' && isSuperAdmin) tabHtml = renderLeadsTab();
    else if (adminUi.tab === 'reviews' && isSuperAdmin) tabHtml = renderReviewsTab();
    else if (adminUi.tab === 'blog' && isSuperAdmin) tabHtml = renderBlogTab();

    const existingLayout = container.querySelector('.admin-layout');
    const sameOwner = existingLayout && existingLayout.getAttribute('data-admin-owner') === user.id;

    if (!sameOwner) {
      container.innerHTML = `
        <div class="admin-layout" data-admin-owner="${u.escapeHtml(user.id)}">
          <aside class="admin-sidebar">
            <div class="admin-identity">
              <span class="badge ${isSuperAdmin ? 'badge-havana' : 'badge-olive'}">
                ${isSuperAdmin ? 'Administrador Total' : 'Cuenta Sucursal Aislada'}
              </span>
              <h3>${u.escapeHtml(user.name)}</h3>
              <p class="mono">${u.escapeHtml(user.email)}</p>
            </div>

            <nav class="admin-nav" aria-label="Menú de administración">
              ${navItems.map((item) => `
                <button type="button" class="admin-nav-btn ${adminUi.tab === item.id ? 'active' : ''}" data-admin-tab="${item.id}">
                  <span>${u.escapeHtml(item.label)}</span>
                  ${item.count !== '' ? `<span class="admin-nav-count">${item.count}</span>` : ''}
                </button>
              `).join('')}
            </nav>

            <div style="margin-top:auto;padding-top:1rem;border-top:1px solid var(--border-dark);display:grid;gap:0.55rem;">
              <a href="#catalogo" class="btn btn-inverse-outline btn-sm btn-block">Ver Sitio Público →</a>
              <button type="button" class="btn btn-ghost btn-sm btn-block" style="color:var(--ink-inverse-muted);" id="admin-logout-btn">Cerrar Sesión</button>
            </div>
          </aside>

          <section class="admin-content" id="admin-content-pane"></section>
        </div>
      `;
      bindAdminSidebarEvents(container);
    } else {
      navItems.forEach((item) => {
        const btn = container.querySelector(`[data-admin-tab="${item.id}"]`);
        if (!btn) return;
        btn.classList.toggle('active', adminUi.tab === item.id);
        const countEl = btn.querySelector('.admin-nav-count');
        if (countEl && item.count !== '') countEl.textContent = String(item.count);
      });
    }

    const contentPane = container.querySelector('#admin-content-pane');
    if (contentPane) {
      contentPane.innerHTML = tabHtml;
      bindAdminEvents(contentPane, container);
    }
  }

  /* ==================== TAB 1: OVERVIEW ==================== */
  function renderOverviewTab() {
    const u = U();
    const state = S().getState();
    const activeProducts = state.products.filter((p) => p.visible !== false).length;
    const confirmedApts = state.appointments.filter((a) => a.status === 'confirmada').length;
    const activeProfs = state.professionals.filter((p) => p.active !== false).length;
    const reviewBlog = state.blogArticles.filter((a) => a.status !== 'published').length;

    const apiStatus = S().getApiStatus ? S().getApiStatus() : { connected: false };

    return `
      <div class="admin-header-bar">
        <div>
          <span class="eyebrow">CMS Autogestionable · Control Total</span>
          <h1>Panel de Control Ópticas EAM</h1>
        </div>
        <div style="display:flex;align-items:center;gap:0.65rem;flex-wrap:wrap;">
          <span class="badge ${apiStatus.connected ? 'badge-success' : 'badge-warning'}" title="${u.escapeHtml(apiStatus.error || 'Base de datos sincronizada')}">
            ${apiStatus.connected ? `PostgreSQL Conectado (${u.escapeHtml(apiStatus.database)})` : 'Modo Local (Configura backend/.env)'}
          </span>
          <button type="button" class="btn btn-secondary btn-sm" id="retry-db-sync-btn">Sincronizar BD</button>
          <button type="button" class="btn btn-secondary btn-sm" id="reset-demo-btn">Restaurar datos demo</button>
        </div>
      </div>
      ${!apiStatus.connected && apiStatus.error ? `
        <div class="auth-alert auth-alert-warning" style="margin-bottom:1.5rem;">
          <strong>Conexión PostgreSQL pendiente:</strong> ${u.escapeHtml(apiStatus.error)}<br />
          <small>Edita tu clave <code class="mono">DB_PASSWORD</code> en <code class="mono">backend/.env</code> y haz clic en <strong>Sincronizar BD</strong>.</small>
        </div>
      ` : ''}

      <div class="kpi-grid">
        <div class="kpi-card">
          <span class="kpi-label">Catálogo Activo</span>
          <strong class="kpi-value">${activeProducts} / ${state.products.length}</strong>
          <span class="kpi-sub">Ópticos, Sol y Contacto</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">Profesionales Activos</span>
          <strong class="kpi-value">${activeProfs}</strong>
          <span class="kpi-sub">Distribuidos en ${state.branches.length} locales</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">Citas Confirmadas</span>
          <strong class="kpi-value">${confirmedApts}</strong>
          <span class="kpi-sub">${state.branches.length} sucursales operativas</span>
        </div>
        <div class="kpi-card">
          <span class="kpi-label">Blog por Revisar</span>
          <strong class="kpi-value">${reviewBlog}</strong>
          <span class="kpi-sub">Flujo Revisión Clínica</span>
        </div>
      </div>

      <div class="admin-panel-card">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:flex-start;gap:1rem;margin-bottom:1.15rem;">
          <div>
            <h3 class="serif" style="font-size:1.5rem;margin-bottom:0.25rem;">Configuración de Correo y Google Calendar</h3>
            <p style="font-size:0.84rem;color:var(--ink-secondary);">
              Elige directamente aquí el correo donde quieres recibir las citas y eventos de Google Calendar. Además, cada paciente que agende recibirá automáticamente un correo de confirmación con todos los datos de su consulta.
            </p>
          </div>
          <div style="display:flex;gap:0.55rem;flex-wrap:wrap;">
            <button type="button" class="btn btn-secondary btn-sm" id="test-email-cal-btn">Enviar correo y evento de prueba</button>
            ${state.integrations && state.integrations.googleOAuthConfigured ? (
              state.integrations.googleCalendarConnected
                ? `<button type="button" class="btn btn-danger btn-sm" id="disconnect-gcal-btn">Desconectar API Calendar</button>`
                : `<a href="/api/google/auth" class="btn btn-olive btn-sm">Conectar Google Calendar (1 clic)</a>`
            ) : ''}
          </div>
        </div>

        <form id="admin-email-config-form" class="form-grid" style="margin-bottom:1.15rem;padding:1.1rem;background:var(--bg-canvas);border:1px solid var(--border-hairline);border-radius:var(--radius-md);">
          <div class="form-row-2">
            <div class="field">
              <label for="cfg-notify-email">Correo receptor de citas y Google Calendar *</label>
              <input class="input" type="email" id="cfg-notify-email" required value="${u.escapeHtml((state.integrations && state.integrations.notifyEmail) || 'sebaxchelo@gmail.com')}" placeholder="ej. optica.eam@gmail.com" />
              <span class="field-hint">A este correo llegarán las reservas y la invitación automática de calendario.</span>
            </div>
            <div class="field">
              <label for="cfg-gmail-user">Cuenta Gmail que envía los correos *</label>
              <input class="input" type="email" id="cfg-gmail-user" required value="${u.escapeHtml((state.integrations && state.integrations.gmailUser) || 'sebaxchelo@gmail.com')}" placeholder="ej. optica.eam@gmail.com" />
              <span class="field-hint">Desde esta cuenta se enviará el aviso a la óptica y el comprobante al paciente.</span>
            </div>
          </div>
          <div class="form-row-2" style="align-items:end;">
            <div class="field">
              <label for="cfg-gmail-pass">Contraseña de Aplicación Gmail (16 letras)</label>
              <input class="input mono" type="password" id="cfg-gmail-pass" placeholder="${state.integrations && state.integrations.hasAppPassword ? 'Guardada (deja vacío para mantener la actual)' : 'Pega aquí las 16 letras de Google App Passwords'}" autocomplete="new-password" />
            </div>
            <div>
              <button type="submit" class="btn btn-primary btn-block" id="save-email-cfg-btn">Guardar Correo</button>
            </div>
          </div>
        </form>

        <div class="specs-table" style="grid-template-columns:repeat(auto-fit,minmax(240px,1fr));">
          <div class="spec-cell">
            <span>1. Correo Óptica + Paciente + Calendar (.ics)</span>
            <strong style="color:${state.integrations && state.integrations.emailConfigured ? 'var(--success)' : 'var(--warning)'};">
              ${state.integrations && state.integrations.emailConfigured
                ? `Activo (Receptor: ${u.escapeHtml(state.integrations.notifyEmail)})`
                : 'Pendiente: ingresa tu Contraseña de Aplicación arriba'}
            </strong>
          </div>
          <div class="spec-cell">
            <span>2. Sincronización API Directa Google Calendar</span>
            <strong style="color:${state.integrations && state.integrations.googleCalendarConnected ? 'var(--success)' : 'var(--ink-secondary)'};">
              ${state.integrations && state.integrations.googleCalendarConnected
                ? 'Conectada (crea y elimina eventos automáticamente)'
                : (state.integrations && state.integrations.googleOAuthConfigured
                    ? 'Lista para autorizar con el botón verde arriba'
                    : 'Opcional (vía invitación .ics activa con tu Gmail)')}
            </strong>
          </div>
        </div>
      </div>

      <div class="admin-panel-card">
        <h3 class="serif" style="font-size:1.5rem;margin-bottom:0.85rem;">Roles y Aislamiento Multi-local (RF-05 / RF-14 / RNF-08)</h3>
        <div class="table-scroll">
          <table class="data-table">
            <thead>
              <tr>
                <th>Cuenta / Rol</th>
                <th>Correo de Acceso</th>
                <th>Sucursal Asignada</th>
                <th>Permisos</th>
              </tr>
            </thead>
            <tbody>
              ${state.users.filter((usr) => usr.role !== 'customer').map((usr) => `
                <tr>
                  <td><strong>${u.escapeHtml(usr.name)}</strong></td>
                  <td class="mono">${u.escapeHtml(usr.email)}</td>
                  <td>${usr.branchId ? u.escapeHtml(S().getBranchById(usr.branchId).name) : 'Todas (Global)'}</td>
                  <td>
                    <span class="badge ${usr.role === 'admin' ? 'badge-havana' : 'badge-olive'}">
                      ${usr.role === 'admin' ? 'Administrador Total CMS' : 'Solo Agenda Propia (Aislada)'}
                    </span>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  /* ==================== TAB 2: CATALOG CMS (RF-04) ==================== */
  function renderCatalogTab() {
    const u = U();
    const allProducts = S().getState().products;
    const filtered = allProducts.filter((p) => {
      if (adminUi.catalogFilterCat !== 'all' && p.category !== adminUi.catalogFilterCat) return false;
      if (adminUi.catalogSearch) {
        const q = adminUi.catalogSearch.toLowerCase();
        const hay = `${p.name} ${p.sku} ${p.distributor || ''} ${(p.colors || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });

    return `
      <div class="admin-header-bar">
        <div>
          <span class="eyebrow">Gestión Completa del Catálogo (RF-04)</span>
          <h1>Armazones, Sol y Lentes de Contacto</h1>
        </div>
        <button type="button" class="btn btn-primary" id="admin-new-product-btn">+ Añadir Producto</button>
      </div>

      <div class="admin-panel-card">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:0.85rem;margin-bottom:1.15rem;">
          <div style="display:flex;flex-wrap:wrap;gap:0.45rem;">
            ${[
              { id: 'all', label: `Todos (${allProducts.length})` },
              { id: 'opticos', label: 'Ópticos' },
              { id: 'sol', label: 'Sol' },
              { id: 'contacto', label: 'Contacto' }
            ].map((c) => `
              <button type="button" class="filter-pill ${adminUi.catalogFilterCat === c.id ? 'active' : ''}" data-admin-cat-filter="${c.id}">
                ${c.label}
              </button>
            `).join('')}
          </div>
          <input
            type="search"
            id="admin-catalog-search"
            class="input"
            style="max-width:280px;padding:0.5rem 0.85rem;font-size:0.85rem;"
            placeholder="Buscar modelo o SKU..."
            value="${u.escapeHtml(adminUi.catalogSearch)}"
          />
        </div>

        ${filtered.length ? `
        <div class="table-scroll">
          <table class="data-table">
            <thead>
              <tr>
                <th>Foto</th>
                <th>Modelo / SKU</th>
                <th>Categoría</th>
                <th>Especificaciones</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              ${filtered.map((p) => `
                <tr>
                  <td>${p.image ? `<img class="table-thumb" src="${u.escapeHtml(p.image)}" alt="${u.escapeHtml(p.name)}" />` : '<span class="table-thumb-empty">Sin foto</span>'}</td>
                  <td>
                    <strong>${u.escapeHtml(p.name)}</strong>
                    <div class="mono" style="font-size:0.74rem;color:var(--ink-muted);">${u.escapeHtml(p.sku)} · ${u.escapeHtml(p.distributor || '')}</div>
                  </td>
                  <td>
                    <span class="badge">${u.escapeHtml(u.categoryLabel(p.category))}</span>
                    ${p.featured ? '<span class="badge badge-havana" style="margin-left:4px;">Portada</span>' : ''}
                  </td>
                  <td style="font-size:0.79rem;">
                    ${p.category === 'contacto'
                      ? `<div>${u.escapeHtml(p.contactType || '')} · ${u.escapeHtml(p.replacement || '')}</div><div style="color:var(--ink-muted);">${u.escapeHtml(p.contactMaterial || '')} · ${u.escapeHtml(p.measurements || '')}</div>`
                      : `<div>${u.escapeHtml((p.colors || []).join(', '))}</div><div style="color:var(--ink-muted);">${u.escapeHtml(p.size)} · ${u.escapeHtml(p.shape || '')} · ${u.escapeHtml(p.material || '')}${p.lensType ? ' · ' + u.escapeHtml(p.lensType) : ''}</div>`
                    }
                  </td>
                  <td>
                    <span class="badge ${p.visible !== false ? 'badge-success' : 'badge-warning'}">
                      ${p.visible !== false ? 'Visible' : 'Oculto'}
                    </span>
                  </td>
                  <td>
                    <div class="table-actions">
                      <button type="button" class="btn btn-secondary btn-sm" data-edit-product="${p.id}">Editar</button>
                      <button type="button" class="btn btn-ghost btn-sm" data-toggle-product="${p.id}">${p.visible !== false ? 'Ocultar' : 'Mostrar'}</button>
                      <button type="button" class="btn btn-danger btn-sm" data-delete-product="${p.id}">Eliminar</button>
                    </div>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
        ` : `
          <div class="empty-state" style="padding:2.5rem 1.25rem;">
            <h3>El catálogo está vacío</h3>
            <p>Agrega tus primeros lentes reales con su fotografía y especificaciones técnicas usando el botón "+ Añadir Producto".</p>
          </div>
        `}
      </div>
    `;
  }

  function openProductEditorModal(existingId = null) {
    const u = U();
    const p = existingId ? S().getProductById(existingId) : {
      name: '',
      sku: 'EAM-' + Math.floor(500 + Math.random() * 400),
      category: 'opticos',
      distributor: 'Línea EAM Studio',
      price: 129900,
      image: '',
      colors: ['Carey Havana', 'Negro Mate'],
      size: 'M (49-51mm)',
      measurements: '50 □ 20 - 145',
      shape: 'Redondo',
      material: 'Acetato Italiano',
      gender: 'Unisex',
      lensType: 'Polarizado',
      uvProtection: 'UV400 Cat. 3',
      contactType: 'Esféricos (Miopía / Hipermetropía)',
      replacement: 'Mensual',
      contactMaterial: 'Hidrogel de Silicona',
      waterContent: '55% Agua · Dk/t 115',
      specialized: false,
      featured: false,
      visible: true,
      badge: 'Nuevo',
      description: ''
    };

    const baseColors = Object.keys(global.EAM_SEED.colorMap);
    const customColors = (p.colors || []).filter((c) => !baseColors.includes(c));
    const allColorNames = [...baseColors, ...customColors];

    let currentImageUrl = p.image || '';

    u.openModal(`
      <div style="padding:1.75rem 2rem;">
        <h2 class="serif" style="font-size:1.85rem;margin-bottom:1.1rem;">
          ${existingId ? 'Editar Producto y Especificaciones' : 'Añadir Nuevo Producto al Catálogo'}
        </h2>

        <form id="admin-product-form" class="form-grid">
          <!-- Photo Preview & Upload -->
          <div style="display:grid;grid-template-columns:150px minmax(0,1fr);gap:1.15rem;align-items:center;padding:1rem;background:var(--bg-canvas);border:1px solid var(--border-hairline);border-radius:var(--radius-md);">
            <div id="pf-img-preview-box" style="width:150px;height:112px;border-radius:var(--radius-sm);overflow:hidden;">
              ${currentImageUrl ? `<img src="${u.escapeHtml(currentImageUrl)}" alt="Vista previa" style="width:100%;height:100%;object-fit:cover;" />` : `<div class="media-placeholder" style="min-height:112px;padding:0.5rem;"><span class="media-placeholder-label">Sin foto</span></div>`}
            </div>
            <div class="form-grid" style="gap:0.65rem;">
              <div class="field">
                <label for="pf-img-file">Subir foto desde tu equipo (Máx. 300 KB)</label>
                <input class="input" type="file" id="pf-img-file" accept="image/*" style="padding:0.42rem;font-size:0.82rem;" />
              </div>
              <div class="field">
                <label for="pf-img-url">O pegar URL directa de imagen</label>
                <div style="display:flex;gap:0.5rem;">
                  <input class="input" id="pf-img-url" value="${currentImageUrl.startsWith('data:') ? '' : u.escapeHtml(currentImageUrl)}" placeholder="https://..." style="padding:0.48rem 0.75rem;font-size:0.82rem;" />
                  <button type="button" class="btn btn-ghost btn-sm" id="pf-img-clear">Quitar</button>
                </div>
                <span class="field-hint" id="pf-img-status">Cumple RNF-01: peso máximo 300 KB para carga rápida en móviles.</span>
              </div>
            </div>
          </div>

          <div class="form-row-2">
            <div class="field">
              <label for="pf-name">Nombre del modelo *</label>
              <input class="input" id="pf-name" required value="${u.escapeHtml(p.name)}" placeholder="Ej. Sevilla Bio-Acetato" />
            </div>
            <div class="field">
              <label for="pf-sku">Código SKU *</label>
              <input class="input mono" id="pf-sku" required value="${u.escapeHtml(p.sku)}" />
            </div>
          </div>

          <div class="form-row-2">
            <div class="field">
              <label for="pf-cat">Categoría *</label>
              <select class="select" id="pf-cat">
                <option value="opticos" ${p.category === 'opticos' ? 'selected' : ''}>Lentes Ópticos</option>
                <option value="sol" ${p.category === 'sol' ? 'selected' : ''}>Lentes de Sol</option>
                <option value="contacto" ${p.category === 'contacto' ? 'selected' : ''}>Lentes de Contacto</option>
              </select>
            </div>
            <div class="field">
              <label for="pf-badge">Etiqueta destacada (opcional)</label>
              <input class="input" id="pf-badge" value="${u.escapeHtml(p.badge || '')}" placeholder="Ej. Best Seller, Nuevo, Ultra Ligero..." />
            </div>
          </div>

          <div class="field">
            <label for="pf-dist">Línea / Distribuidor / Laboratorio</label>
            <input class="input" id="pf-dist" value="${u.escapeHtml(p.distributor || '')}" placeholder="Ej. Línea EAM Studio, Colección Minimal..." />
          </div>

          <!-- FRAME SPECS (Optical & Sun) -->
          <div id="pf-frame-specs" class="form-grid" style="${p.category === 'contacto' ? 'display:none;' : ''}">
            <div class="form-row-2">
              <div class="field">
                <label for="pf-size">Tamaño / Calibre</label>
                <select class="select" id="pf-size">
                  ${['XS (46-48mm)', 'M (49-51mm)', 'L (52-55mm)'].map((sz) => `<option value="${sz}" ${p.size === sz ? 'selected' : ''}>${sz}</option>`).join('')}
                </select>
              </div>
              <div class="field">
                <label for="pf-meas">Medidas Técnicas (Aro □ Puente - Varilla)</label>
                <input class="input mono" id="pf-meas" value="${u.escapeHtml(p.measurements || '50 □ 20 - 145')}" placeholder="50 □ 20 - 145" />
              </div>
            </div>

            <div class="form-row-2">
              <div class="field">
                <label for="pf-shape">Forma del armazón</label>
                <select class="select" id="pf-shape">
                  ${['Redondo', 'Cuadrado', 'Geométrico', 'Rectangular', 'Pantos', 'Cat-Eye', 'Aviador'].map((sh) => `<option value="${sh}" ${p.shape === sh ? 'selected' : ''}>${sh}</option>`).join('')}
                </select>
              </div>
              <div class="field">
                <label for="pf-material">Material del armazón</label>
                <input class="input" id="pf-material" value="${u.escapeHtml(p.material || 'Acetato Italiano')}" placeholder="Acetato Italiano, Titanio Japonés, Bio-Acetato..." />
              </div>
            </div>

            <div class="form-row-2">
              <div class="field">
                <label for="pf-gender">Estilo / Género</label>
                <select class="select" id="pf-gender">
                  ${['Unisex', 'Mujer', 'Hombre'].map((g) => `<option value="${g}" ${p.gender === g ? 'selected' : ''}>${g}</option>`).join('')}
                </select>
              </div>
              <div class="field">
                <label for="pf-custom-color">Agregar color adicional (opcional)</label>
                <input class="input" id="pf-custom-color" placeholder="Ej. Burdeos, Gris Humo (separado por coma)" />
              </div>
            </div>

            <div class="field">
              <label>Colores del Marco Disponibles</label>
              <div class="color-filter-grid">
                ${allColorNames.map((c) => `
                  <label class="color-chip" style="cursor:pointer;">
                    <input type="checkbox" name="pf-colors" value="${u.escapeHtml(c)}" ${(p.colors || []).includes(c) ? 'checked' : ''} />
                    <span class="color-chip-swatch" style="${u.getSwatchStyle(c)}"></span>
                    ${u.escapeHtml(c)}
                  </label>
                `).join('')}
              </div>
            </div>
          </div>

          <!-- SUNGLASSES EXTRA SPECS -->
          <div id="pf-sun-specs" class="form-row-2" style="${p.category === 'sol' ? '' : 'display:none;'}">
            <div class="field">
              <label for="pf-lens-type">Tipo de Cristal Solar</label>
              <select class="select" id="pf-lens-type">
                ${['Polarizado', 'Degradado', 'UV400 Clásico', 'Fotocromático', 'Espejado'].map((lt) => `<option value="${lt}" ${p.lensType === lt ? 'selected' : ''}>${lt}</option>`).join('')}
              </select>
            </div>
            <div class="field">
              <label for="pf-uv">Protección UV / Categoría</label>
              <input class="input" id="pf-uv" value="${u.escapeHtml(p.uvProtection || 'UV400 Cat. 3')}" placeholder="UV400 Cat. 3" />
            </div>
          </div>

          <!-- CONTACT LENS SPECS -->
          <div id="pf-contact-specs" class="form-grid" style="${p.category === 'contacto' ? '' : 'display:none;'}">
            <div class="form-row-2">
              <div class="field">
                <label for="pf-contact-type">Tipo / Corrección</label>
                <input class="input" id="pf-contact-type" value="${u.escapeHtml(p.contactType || 'Esféricos (Miopía / Hipermetropía)')}" placeholder="Esféricos, Tóricos, Multifocales..." />
              </div>
              <div class="field">
                <label for="pf-replacement">Frecuencia de Reemplazo</label>
                <select class="select" id="pf-replacement">
                  ${['Diario', 'Quincenal', 'Mensual'].map((r) => `<option value="${r}" ${p.replacement === r ? 'selected' : ''}>${r}</option>`).join('')}
                </select>
              </div>
            </div>
            <div class="form-row-2">
              <div class="field">
                <label for="pf-contact-mat">Material / Hidrogel</label>
                <input class="input" id="pf-contact-mat" value="${u.escapeHtml(p.contactMaterial || 'Hidrogel de Silicona')}" placeholder="Hidrogel de Silicona, Hidrogel Clásico..." />
              </div>
              <div class="field">
                <label for="pf-water">Oxigenación / Contenido de agua</label>
                <input class="input" id="pf-water" value="${u.escapeHtml(p.waterContent || '55% Agua · Dk/t 115')}" placeholder="58% Agua · Dk/t 110" />
              </div>
            </div>
            <div class="field">
              <label for="pf-contact-meas">Curva Base y Diámetro (BC / DIA)</label>
              <input class="input mono" id="pf-contact-meas" value="${u.escapeHtml(p.category === 'contacto' ? (p.measurements || 'BC 8.6 · DIA 14.2') : 'BC 8.6 · DIA 14.2')}" placeholder="BC 8.6 · DIA 14.2" />
            </div>
          </div>

          <div style="display:flex;gap:1.5rem;flex-wrap:wrap;">
            <label style="display:flex;align-items:center;gap:0.45rem;font-size:0.86rem;cursor:pointer;">
              <input type="checkbox" id="pf-visible" ${p.visible !== false ? 'checked' : ''} /> Visible en catálogo público
            </label>
            <label style="display:flex;align-items:center;gap:0.45rem;font-size:0.86rem;cursor:pointer;">
              <input type="checkbox" id="pf-featured" ${p.featured ? 'checked' : ''} /> Destacar en Portada
            </label>
          </div>

          <div class="field">
            <label for="pf-desc">Descripción comercial y técnica *</label>
            <textarea class="textarea" id="pf-desc" required>${u.escapeHtml(p.description || '')}</textarea>
          </div>

          <div style="display:flex;justify-content:flex-end;gap:0.75rem;">
            <button type="button" class="btn btn-secondary" onclick="window.EAM_UTILS.closeModal()">Cancelar</button>
            <button type="submit" class="btn btn-primary">Guardar Producto</button>
          </div>
        </form>
      </div>
    `);

    const catSel = document.getElementById('pf-cat');
    const frameSpecs = document.getElementById('pf-frame-specs');
    const sunSpecs = document.getElementById('pf-sun-specs');
    const contactSpecs = document.getElementById('pf-contact-specs');

    const syncCatSections = () => {
      const val = catSel.value;
      frameSpecs.style.display = val === 'contacto' ? 'none' : '';
      sunSpecs.style.display = val === 'sol' ? '' : 'none';
      contactSpecs.style.display = val === 'contacto' ? '' : 'none';
    };
    catSel.addEventListener('change', syncCatSections);

    const previewBox = document.getElementById('pf-img-preview-box');
    const urlInput = document.getElementById('pf-img-url');
    const fileInp = document.getElementById('pf-img-file');
    const clearBtn = document.getElementById('pf-img-clear');
    const statusEl = document.getElementById('pf-img-status');

    const updateProdPreview = (src) => {
      currentImageUrl = src || '';
      previewBox.innerHTML = currentImageUrl
        ? `<img src="${u.escapeHtml(currentImageUrl)}" alt="Vista previa" style="width:100%;height:100%;object-fit:cover;" />`
        : `<div class="media-placeholder" style="min-height:112px;padding:0.5rem;"><span class="media-placeholder-label">Sin foto</span></div>`;
    };

    urlInput.addEventListener('input', () => {
      updateProdPreview(urlInput.value.trim());
    });

    if (clearBtn) {
      clearBtn.addEventListener('click', () => {
        urlInput.value = '';
        fileInp.value = '';
        updateProdPreview('');
        statusEl.textContent = 'Foto quitada.';
        statusEl.style.color = 'var(--ink-muted)';
      });
    }

    fileInp.addEventListener('change', async () => {
      const file = fileInp.files[0];
      if (!file) return;
      try {
        const res = await u.readOptimizedImageFile(file);
        updateProdPreview(res.dataUrl);
        urlInput.value = '';
        statusEl.textContent = `Imagen cargada correctamente (${res.sizeKb} KB).`;
        statusEl.style.color = 'var(--success)';
      } catch (err) {
        statusEl.textContent = err.message;
        statusEl.style.color = 'var(--danger)';
        fileInp.value = '';
      }
    });

    document.getElementById('admin-product-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const cat = catSel.value;

      const payload = {
        id: existingId || undefined,
        name: document.getElementById('pf-name').value.trim(),
        sku: document.getElementById('pf-sku').value.trim(),
        category: cat,
        distributor: document.getElementById('pf-dist').value.trim() || 'Atelier EAM',
        badge: document.getElementById('pf-badge').value.trim(),
        image: currentImageUrl,
        visible: document.getElementById('pf-visible').checked,
        featured: document.getElementById('pf-featured').checked,
        description: document.getElementById('pf-desc').value.trim()
      };

      if (cat === 'contacto') {
        const contactMeas = document.getElementById('pf-contact-meas').value.trim() || 'BC 8.6 · DIA 14.2';
        payload.colors = ['Transparente'];
        payload.size = contactMeas;
        payload.measurements = contactMeas;
        payload.contactType = document.getElementById('pf-contact-type').value.trim() || 'Esféricos';
        payload.replacement = document.getElementById('pf-replacement').value;
        payload.contactMaterial = document.getElementById('pf-contact-mat').value.trim() || 'Hidrogel de Silicona';
        payload.waterContent = document.getElementById('pf-water').value.trim();
      } else {
        const checkedColors = Array.from(document.querySelectorAll('input[name="pf-colors"]:checked')).map((el) => el.value);
        const extraColors = document.getElementById('pf-custom-color').value
          .split(',')
          .map((s) => s.trim())
          .filter(Boolean);
        const colors = Array.from(new Set([...checkedColors, ...extraColors]));

        payload.colors = colors.length ? colors : ['Negro Mate'];
        payload.size = document.getElementById('pf-size').value;
        payload.measurements = document.getElementById('pf-meas').value.trim() || '50 □ 20 - 145';
        payload.shape = document.getElementById('pf-shape').value;
        payload.material = document.getElementById('pf-material').value.trim() || 'Acetato Italiano';
        payload.gender = document.getElementById('pf-gender').value;

        if (cat === 'sol') {
          payload.lensType = document.getElementById('pf-lens-type').value;
          payload.uvProtection = document.getElementById('pf-uv').value.trim() || 'UV400 Cat. 3';
        }
      }

      S().saveProduct(payload);
      u.closeModal();
      u.toast(existingId ? 'Producto actualizado en el catálogo.' : 'Nuevo producto añadido al catálogo.', 'success');
      renderAdminView(document.getElementById('app-main'));
    });
  }

  /* ==================== TAB 3: PROFESSIONALS & WEEKLY SCHEDULE ==================== */
  function renderProfessionalsTab() {
    const u = U();
    const state = S().getState();
    const professionals = S().getProfessionals(false);
    const activeProf = S().getProfessionalById(adminUi.selectedProfId) || professionals[0];

    const getProfBranchesSummary = (prof) => {
      const set = new Set();
      Object.values(prof.weeklySchedule || {}).forEach((entry) => {
        if (entry && entry.branchId && (entry.slots || []).length) {
          set.add(S().getBranchById(entry.branchId).name.replace('Sucursal ', ''));
        }
      });
      return set.size ? Array.from(set).join(', ') : 'Sin días asignados';
    };

    const getProfTotalHours = (prof) => {
      return Object.values(prof.weeklySchedule || {}).reduce((acc, entry) => {
        return acc + (entry && entry.branchId ? (entry.slots || []).length : 0);
      }, 0);
    };

    return `
      <div class="admin-header-bar">
        <div>
          <span class="eyebrow">Equipo Clínico · Turnos por Sucursal, Día y Hora</span>
          <h1>Gestión de Profesionales</h1>
        </div>
        <button type="button" class="btn btn-primary" id="admin-new-prof-btn">+ Añadir Profesional</button>
      </div>

      <!-- Professionals Directory -->
      <div class="admin-panel-card">
        <h3 class="serif" style="font-size:1.45rem;margin-bottom:1rem;">Profesionales registrados</h3>
        <div class="table-scroll">
          <table class="data-table">
            <thead>
              <tr>
                <th>Profesional / Especialidad</th>
                <th>Sucursales asignadas esta semana</th>
                <th>Bloques semanales</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              ${professionals.map((prof) => `
                <tr style="${activeProf && prof.id === activeProf.id ? 'background:var(--accent-havana-soft);' : ''}">
                  <td>
                    <strong>${u.escapeHtml(prof.name)}</strong>
                    <div style="font-size:0.78rem;color:var(--ink-secondary);">${u.escapeHtml(prof.specialty)}</div>
                    <div style="font-size:0.74rem;color:var(--ink-muted);">${u.escapeHtml(prof.email || '')} ${prof.phone ? '· ' + u.escapeHtml(prof.phone) : ''}</div>
                  </td>
                  <td style="font-size:0.82rem;">${u.escapeHtml(getProfBranchesSummary(prof))}</td>
                  <td><span class="mono">${getProfTotalHours(prof)} bloques</span></td>
                  <td>
                    <span class="badge ${prof.active !== false ? 'badge-success' : 'badge-warning'}">
                      ${prof.active !== false ? 'Activo' : 'Inactivo'}
                    </span>
                  </td>
                  <td>
                    <div class="table-actions">
                      <button type="button" class="btn ${activeProf && prof.id === activeProf.id ? 'btn-primary' : 'btn-secondary'} btn-sm" data-select-prof="${prof.id}">
                        Configurar horarios
                      </button>
                      <button type="button" class="btn btn-ghost btn-sm" data-edit-prof="${prof.id}">Editar</button>
                      <button type="button" class="btn btn-ghost btn-sm" data-toggle-prof="${prof.id}">${prof.active !== false ? 'Desactivar' : 'Activar'}</button>
                      <button type="button" class="btn btn-danger btn-sm" data-delete-prof="${prof.id}">Eliminar</button>
                    </div>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>

      <!-- Weekly Schedule Matrix for Selected Professional -->
      ${activeProf ? `
        <div class="admin-panel-card">
          <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:1rem;margin-bottom:0.85rem;">
            <div>
              <span class="badge badge-olive" style="margin-bottom:0.4rem;">Editando agenda semanal</span>
              <h3 class="serif" style="font-size:1.6rem;">${u.escapeHtml(activeProf.name)}</h3>
              <p style="font-size:0.84rem;color:var(--ink-secondary);">
                Elige para cada día en qué sucursal atiende y marca los bloques horarios disponibles. Los cambios se reflejan al instante en la reserva de citas.
              </p>
            </div>
          </div>

          <div class="schedule-matrix">
            ${state.upcomingDays.map((day) => {
              const entry = (activeProf.weeklySchedule && activeProf.weeklySchedule[day.iso]) || { branchId: '', slots: [] };
              const assignedBranchId = entry.branchId || '';
              const enabledSlots = entry.slots || [];
              const bookedForProf = state.appointments
                .filter((a) => a.date === day.iso && a.professionalId === activeProf.id && a.status !== 'cancelada')
                .map((a) => a.time);

              return `
                <div class="schedule-day-col">
                  <h4>${u.escapeHtml(day.dayName)}</h4>
                  <span class="schedule-day-date">${u.escapeHtml(day.shortDate)} · ${assignedBranchId ? `${enabledSlots.length} horas` : 'Día libre'}</span>

                  <div class="field" style="margin-bottom:0.75rem;">
                    <label style="font-size:0.7rem;text-transform:uppercase;color:var(--ink-muted);">Sucursal</label>
                    <select class="select" style="padding:0.42rem 0.55rem;font-size:0.78rem;" data-prof-day-branch="${day.iso}">
                      <option value="">Sin atención (Libre)</option>
                      ${state.branches.map((b) => `
                        <option value="${b.id}" ${assignedBranchId === b.id ? 'selected' : ''}>
                          ${u.escapeHtml(b.name.replace('Sucursal ', ''))}
                        </option>
                      `).join('')}
                    </select>
                  </div>

                  ${assignedBranchId ? `
                    <div class="schedule-slots-list">
                      ${global.EAM_SEED.standardSlots.map((slot) => {
                        const isBooked = bookedForProf.includes(slot);
                        const isOn = enabledSlots.includes(slot);
                        return `
                          <button
                            type="button"
                            class="slot-toggle ${isBooked ? 'booked' : (isOn ? 'enabled' : '')}"
                            data-prof-toggle-date="${day.iso}"
                            data-prof-toggle-time="${slot}"
                            ${isBooked ? 'disabled title="Reservado por un paciente"' : ''}
                          >${slot}</button>
                        `;
                      }).join('')}
                    </div>
                    <div style="display:flex;flex-wrap:wrap;gap:0.25rem;margin-top:0.75rem;">
                      <button type="button" class="btn btn-ghost btn-sm" style="padding:0.2rem 0.45rem;font-size:0.68rem;" data-prof-preset="full" data-prof-preset-date="${day.iso}">Todo</button>
                      <button type="button" class="btn btn-ghost btn-sm" style="padding:0.2rem 0.45rem;font-size:0.68rem;" data-prof-preset="morning" data-prof-preset-date="${day.iso}">Mañana</button>
                      <button type="button" class="btn btn-ghost btn-sm" style="padding:0.2rem 0.45rem;font-size:0.68rem;" data-prof-preset="afternoon" data-prof-preset-date="${day.iso}">Tarde</button>
                      <button type="button" class="btn btn-ghost btn-sm" style="padding:0.2rem 0.45rem;font-size:0.68rem;" data-prof-preset="none" data-prof-preset-date="${day.iso}">Limpiar</button>
                    </div>
                  ` : `
                    <p style="font-size:0.76rem;color:var(--ink-muted);margin-top:0.4rem;">Selecciona una sucursal arriba para activar los horarios de este día.</p>
                  `}
                </div>
              `;
            }).join('')}
          </div>
        </div>
      ` : ''}
    `;
  }

  function openProfessionalModal(existingId = null) {
    const u = U();
    const prof = existingId ? S().getProfessionalById(existingId) : {
      name: '',
      specialty: 'Optometría Clínica y Evaluación Visual',
      email: '',
      phone: '',
      active: true
    };

    u.openModal(`
      <div style="padding:1.75rem 2rem;">
        <h2 class="serif" style="font-size:1.85rem;margin-bottom:1rem;">
          ${existingId ? 'Editar Profesional' : 'Añadir Nuevo Profesional'}
        </h2>
        <form id="admin-prof-form" class="form-grid">
          <div class="field">
            <label for="pr-name">Nombre y título profesional *</label>
            <input class="input" id="pr-name" required value="${u.escapeHtml(prof.name)}" placeholder="Ej. TMO Fernanda Araya" />
          </div>
          <div class="field">
            <label for="pr-spec">Especialidad *</label>
            <input class="input" id="pr-spec" required value="${u.escapeHtml(prof.specialty)}" placeholder="Ej. Optometría Clínica, Contactología..." />
          </div>
          <div class="form-row-2">
            <div class="field">
              <label for="pr-email">Correo electrónico</label>
              <input class="input" type="email" id="pr-email" value="${u.escapeHtml(prof.email || '')}" placeholder="profesional@opticaeam.cl" />
            </div>
            <div class="field">
              <label for="pr-phone" style="display:flex;align-items:center;justify-content:space-between;gap:0.35rem;">
                <span>Teléfono</span>
                <span class="phone-kind-pill" id="pr-phone-badge" hidden></span>
              </label>
              <input class="input mono" id="pr-phone" value="${u.escapeHtml(prof.phone || '')}" placeholder="9 8421 0105 o 2 2345 6789" maxlength="15" inputmode="tel" />
            </div>
          </div>
          <label style="display:flex;align-items:center;gap:0.5rem;font-size:0.86rem;cursor:pointer;">
            <input type="checkbox" id="pr-active" ${prof.active !== false ? 'checked' : ''} /> Profesional activo para reservas
          </label>
          <div style="display:flex;justify-content:flex-end;gap:0.75rem;">
            <button type="button" class="btn btn-secondary" onclick="window.EAM_UTILS.closeModal()">Cancelar</button>
            <button type="submit" class="btn btn-primary">Guardar Profesional</button>
          </div>
        </form>
      </div>
    `);

    u.bindChileanPhoneInput(document.getElementById('pr-phone'), document.getElementById('pr-phone-badge'), null);

    document.getElementById('admin-prof-form').addEventListener('submit', (e) => {
      e.preventDefault();
      const saved = S().saveProfessional({
        id: existingId || undefined,
        name: document.getElementById('pr-name').value.trim(),
        specialty: document.getElementById('pr-spec').value.trim(),
        email: document.getElementById('pr-email').value.trim(),
        phone: document.getElementById('pr-phone').value.trim(),
        active: document.getElementById('pr-active').checked
      });
      adminUi.selectedProfId = saved.id;
      u.closeModal();
      u.toast(existingId ? 'Datos del profesional actualizados.' : 'Profesional añadido. Ahora puedes configurar sus días y sucursales.', 'success');
      renderAdminView(document.getElementById('app-main'));
    });
  }

  /* ==================== TAB 4: MULTI-BRANCH WEEKLY SCHEDULE (RF-05, RF-06) ==================== */
  function renderScheduleTab(isSuperAdmin) {
    const u = U();
    const state = S().getState();
    const branch = S().getBranchById(adminUi.selectedBranchId);
    const branchApts = state.appointments.filter((a) => a.branchId === branch.id);

    return `
      <div class="admin-header-bar">
        <div>
          <span class="eyebrow">Agenda Semanal Aislada · ${u.escapeHtml(branch.name)}</span>
          <h1>Configuración de Bloques y Reservas</h1>
        </div>
        ${isSuperAdmin ? `
          <div style="display:flex;align-items:center;gap:0.65rem;">
            <label for="admin-branch-switcher" style="font-size:0.82rem;font-weight:600;">Sucursal:</label>
            <select id="admin-branch-switcher" class="select" style="width:auto;">
              ${state.branches.map((b) => `<option value="${b.id}" ${b.id === branch.id ? 'selected' : ''}>${u.escapeHtml(b.name)}</option>`).join('')}
            </select>
          </div>
        ` : `<span class="badge badge-olive">Aislamiento activo: solo ves ${u.escapeHtml(branch.name)}</span>`}
      </div>

      <div class="admin-panel-card">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:1rem;margin-bottom:0.75rem;">
          <div>
            <h3 class="serif" style="font-size:1.45rem;">Bloques publicados para la semana siguiente (RF-06)</h3>
            <p style="font-size:0.83rem;color:var(--ink-secondary);">
              Haz clic en cada hora para habilitar o deshabilitar bloques adicionales del local. También se muestran los profesionales programados cada día.
            </p>
          </div>
        </div>

        <div class="schedule-matrix">
          ${state.upcomingDays.map((day) => {
            const enabled = S().getEnabledSlots(branch.id, day.iso);
            const booked = S().getBookedSlots(branch.id, day.iso);
            const profsToday = S().getProfessionalsAtBranch(branch.id, day.iso);
            return `
              <div class="schedule-day-col">
                <h4>${u.escapeHtml(day.dayName)}</h4>
                <span class="schedule-day-date">${u.escapeHtml(day.shortDate)} · ${enabled.length} bloques local</span>
                <div style="font-size:0.72rem;color:var(--accent-olive);margin-bottom:0.6rem;min-height:1.1rem;">
                  ${profsToday.length ? 'Prof.: ' + u.escapeHtml(profsToday.map((p) => p.name).join(', ')) : 'Sin profesional asignado'}
                </div>
                <div class="schedule-slots-list">
                  ${global.EAM_SEED.standardSlots.map((slot) => {
                    const isBooked = booked.includes(slot);
                    const isEnabled = enabled.includes(slot);
                    return `
                      <button
                        type="button"
                        class="slot-toggle ${isBooked ? 'booked' : (isEnabled ? 'enabled' : '')}"
                        data-toggle-slot-date="${day.iso}"
                        data-toggle-slot-time="${slot}"
                        ${isBooked ? 'disabled title="Reservado por un paciente"' : ''}
                      >${slot}</button>
                    `;
                  }).join('')}
                </div>
                <div style="display:flex;gap:0.35rem;margin-top:0.75rem;">
                  <button type="button" class="btn btn-ghost btn-sm" style="padding:0.25rem 0.5rem;font-size:0.7rem;" data-day-preset="full" data-preset-date="${day.iso}">Todo</button>
                  <button type="button" class="btn btn-ghost btn-sm" style="padding:0.25rem 0.5rem;font-size:0.7rem;" data-day-preset="morning" data-preset-date="${day.iso}">Mañana</button>
                  <button type="button" class="btn btn-ghost btn-sm" style="padding:0.25rem 0.5rem;font-size:0.7rem;" data-day-preset="none" data-preset-date="${day.iso}">Cerrar</button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      </div>

      <div class="admin-panel-card">
        <h3 class="serif" style="font-size:1.45rem;margin-bottom:1rem;">Reservas registradas en ${u.escapeHtml(branch.name)}</h3>
        ${branchApts.length ? `
          <div class="table-scroll">
            <table class="data-table">
              <thead>
                <tr>
                  <th>Código</th>
                  <th>Paciente</th>
                  <th>Atención / Profesional</th>
                  <th>Fecha y Hora</th>
                  <th>Estado</th>
                  <th>Acción</th>
                </tr>
              </thead>
              <tbody>
                ${branchApts.map((a) => `
                  <tr>
                    <td class="mono">#${u.escapeHtml(a.id)}</td>
                    <td>
                      <strong>${u.escapeHtml(a.patientName)}</strong>
                      ${a.patientRut ? `<span class="mono" style="font-size:0.74rem;color:var(--ink-secondary);margin-left:0.4rem;">(${u.escapeHtml(a.patientRut)})</span>` : ''}
                      <div style="font-size:0.76rem;color:var(--ink-muted);">${u.escapeHtml(a.patientEmail)} · ${u.escapeHtml(a.patientPhone)}</div>
                      ${a.notes ? `<div style="font-size:0.75rem;color:var(--accent-havana);margin-top:2px;">Nota: ${u.escapeHtml(a.notes)}</div>` : ''}
                    </td>
                    <td>
                      <div>${u.escapeHtml(a.serviceName)}</div>
                      <div style="font-size:0.76rem;color:var(--accent-olive);">${u.escapeHtml(a.professionalName || 'Equipo Clínico Sucursal')}</div>
                    </td>
                    <td>${u.escapeHtml(u.formatDateReadable(a.date))} · <strong class="mono">${u.escapeHtml(a.time)}</strong></td>
                    <td><span class="badge ${a.status === 'confirmada' ? 'badge-success' : 'badge-danger'}">${u.escapeHtml(a.status)}</span></td>
                    <td>
                      <div class="table-actions">
                        ${a.status === 'confirmada'
                          ? `<a href="${u.escapeHtml(u.buildGoogleCalendarUrl(a, branch))}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm">Calendar</a>
                             <button type="button" class="btn btn-danger btn-sm" data-apt-status="${a.id}" data-new-status="cancelada">Cancelar</button>`
                          : `<button type="button" class="btn btn-olive btn-sm" data-apt-status="${a.id}" data-new-status="confirmada">Reactivar</button>`
                        }
                      </div>
                    </td>
                  </tr>
                `).join('')}
              </tbody>
            </table>
          </div>
        ` : '<p class="text-muted">No hay reservas aún para esta sucursal.</p>'}
      </div>
    `;
  }

  /* ==================== TAB 5: B2B LEADS (RF-09, RF-10) ==================== */
  function renderLeadsTab() {
    const u = U();
    const leads = S().getState().leads;

    return `
      <div class="admin-header-bar">
        <div>
          <span class="eyebrow">Captación Corporativa B2B (RF-10)</span>
          <h1>Operativos Empresariales</h1>
        </div>
      </div>

      <div class="admin-panel-card">
        <div class="table-scroll">
          <table class="data-table">
            <thead>
              <tr>
                <th>Tipo</th>
                <th>Contacto / Empresa</th>
                <th>Ubicación / Dotación</th>
                <th>Detalle</th>
                <th>Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              ${leads.map((l) => `
                <tr>
                  <td><span class="badge badge-dark">Empresa B2B</span></td>
                  <td>
                    <strong>${u.escapeHtml(l.name)}</strong>
                    <div style="font-size:0.78rem;">${u.escapeHtml(l.company)}</div>
                    <div style="font-size:0.75rem;color:var(--ink-muted);">${u.escapeHtml(l.email)} · ${u.escapeHtml(l.phone)}</div>
                  </td>
                  <td style="font-size:0.82rem;">
                    <div>${u.escapeHtml(l.city)}</div>
                    <div style="color:var(--ink-muted);">${u.escapeHtml(l.employees)}</div>
                  </td>
                  <td style="max-width:260px;font-size:0.82rem;">${u.escapeHtml(l.message)}</td>
                  <td>
                    <select class="select" style="width:auto;padding:0.35rem 0.65rem;font-size:0.78rem;" data-lead-status="${l.id}">
                      <option value="pendiente" ${l.status === 'pendiente' ? 'selected' : ''}>Pendiente</option>
                      <option value="contactado" ${l.status === 'contactado' ? 'selected' : ''}>Contactado</option>
                      <option value="agendado" ${l.status === 'agendado' ? 'selected' : ''}>Agendado</option>
                    </select>
                  </td>
                  <td>
                    <a href="mailto:${u.escapeHtml(l.email)}?subject=${encodeURIComponent('Respuesta Ópticas EAM')}" class="btn btn-secondary btn-sm">Correo</a>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  /* ==================== TAB 6: GOOGLE REVIEWS CURATION (RF-12) ==================== */
  function renderReviewsTab() {
    const u = U();
    const reviews = S().getState().reviews;

    return `
      <div class="admin-header-bar">
        <div>
          <span class="eyebrow">Google Business Profile · Moderación (RF-12)</span>
          <h1>Curación de Reseñas</h1>
        </div>
        <button type="button" class="btn btn-primary" id="admin-add-review-btn">+ Registrar Reseña</button>
      </div>

      <div class="admin-panel-card">
        <div class="table-scroll">
          <table class="data-table">
            <thead>
              <tr>
                <th>Cliente / Sucursal</th>
                <th>Valoración</th>
                <th>Comentario</th>
                <th>Visible en Portada</th>
                <th>Acción</th>
              </tr>
            </thead>
            <tbody>
              ${reviews.map((r) => `
                <tr>
                  <td>
                    <strong>${u.escapeHtml(r.author)}</strong>
                    <div style="font-size:0.76rem;color:var(--ink-muted);">${u.escapeHtml(r.branch)} · ${u.escapeHtml(r.date)}</div>
                  </td>
                  <td style="color:#C98A2E;">${'★'.repeat(r.rating)}</td>
                  <td style="max-width:340px;font-size:0.83rem;">${u.escapeHtml(r.text)}</td>
                  <td><span class="badge ${r.visible ? 'badge-success' : 'badge-warning'}">${r.visible ? 'Publicada' : 'Oculta'}</span></td>
                  <td>
                    <button type="button" class="btn btn-secondary btn-sm" data-toggle-review="${r.id}">
                      ${r.visible ? 'Ocultar' : 'Mostrar'}
                    </button>
                  </td>
                </tr>
              `).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  /* ==================== TAB 7: CLINICAL BLOG & AUTO GOOGLE NEWS (RF-13) ==================== */
  function renderBlogTab() {
    const u = U();
    const state = S().getState();
    const articles = state.blogArticles;
    const savedNewsQuery = (state.integrations && state.integrations.newsQuery) || '"lentes opticos" OR "salud visual" OR optometria OR oftalmologia OR "lentes de sol" OR "lentes de contacto" OR miopia -camara -smartphone';
    const statusMap = {
      draft: { label: 'Borrador', cls: 'badge' },
      clinical_review: { label: 'Revisión Clínica', cls: 'badge-warning' },
      published: { label: 'Publicado', cls: 'badge-success' }
    };

    return `
      <div class="admin-header-bar">
        <div>
          <span class="eyebrow">Noticias Automáticas de Google + Editorial Propio (RF-13)</span>
          <h1>Blog y Noticias Ópticas</h1>
        </div>
        <button type="button" class="btn btn-primary" id="admin-new-article-btn">+ Nuevo Artículo Propio</button>
      </div>

      <div class="admin-panel-card">
        <div style="display:flex;flex-wrap:wrap;justify-content:space-between;align-items:center;gap:1rem;margin-bottom:0.85rem;">
          <div>
            <span class="badge badge-havana" style="margin-bottom:0.35rem;">Sincronización cada 6 h · Auto-borrado tras 7 días</span>
            <h3 class="serif" style="font-size:1.45rem;">Noticias de Google sobre Lentes y Salud Visual</h3>
            <p style="font-size:0.83rem;color:var(--ink-secondary);">
              El servidor trae solo noticias de los últimos 7 días y elimina automáticamente de PostgreSQL las noticias externas con más de 1 semana de antigüedad para ahorrar memoria:
            </p>
          </div>
        </div>
        <form id="admin-gnews-sync-form" style="display:flex;flex-wrap:wrap;gap:0.65rem;align-items:center;">
          <input class="input" id="gnews-query-input" style="flex:1;min-width:260px;" value="${u.escapeHtml(savedNewsQuery)}" placeholder="lentes opticos OR salud visual OR optometria..." />
          <button type="submit" class="btn btn-olive" id="gnews-sync-btn">Actualizar Noticias de Google ahora</button>
        </form>
      </div>

      <div class="admin-panel-card">
        <div class="table-scroll">
          <table class="data-table">
            <thead>
              <tr>
                <th>Portada</th>
                <th>Título / Fuente</th>
                <th>Categoría</th>
                <th>Estado Editorial</th>
                <th>Cambiar Estado</th>
                <th>Acciones</th>
              </tr>
            </thead>
            <tbody>
              ${articles.map((a) => {
                const st = statusMap[a.status] || statusMap.draft;
                return `
                  <tr>
                    <td>${a.image ? `<img class="table-thumb" src="${u.escapeHtml(a.image)}" alt="${u.escapeHtml(a.title)}" />` : `<span class="table-thumb-empty">${a.isExternal ? 'News' : 'Sin foto'}</span>`}</td>
                    <td>
                      <strong>${u.escapeHtml(a.title)}</strong>
                      <div style="font-size:0.75rem;color:var(--ink-muted);">
                        ${a.isExternal ? `<span class="badge badge-havana" style="font-size:0.62rem;padding:0.12rem 0.45rem;margin-right:4px;">Google News</span>` : ''}
                        ${u.escapeHtml(a.author)} · ${u.escapeHtml(a.date)}
                      </div>
                    </td>
                    <td><span class="badge badge-olive">${u.escapeHtml(a.category)}</span></td>
                    <td><span class="badge ${st.cls}">${st.label}</span></td>
                    <td>
                      <select class="select" style="width:auto;padding:0.35rem 0.65rem;font-size:0.78rem;" data-art-status="${a.id}">
                        <option value="draft" ${a.status === 'draft' ? 'selected' : ''}>Borrador</option>
                        <option value="clinical_review" ${a.status === 'clinical_review' ? 'selected' : ''}>Revisión Clínica</option>
                        <option value="published" ${a.status === 'published' ? 'selected' : ''}>Publicado</option>
                      </select>
                    </td>
                    <td>
                      <div class="table-actions">
                        <button type="button" class="btn btn-secondary btn-sm" data-edit-art="${a.id}">Editar</button>
                        <button type="button" class="btn btn-danger btn-sm" data-delete-art="${a.id}">Eliminar</button>
                      </div>
                    </td>
                  </tr>
                `;
              }).join('')}
            </tbody>
          </table>
        </div>
      </div>
    `;
  }

  function openArticleEditorModal(existingId = null) {
    const u = U();
    const art = existingId ? S().getArticleById(existingId) : {
      title: '',
      category: 'Optometría Clínica',
      author: 'Equipo Clínico Ópticas EAM',
      date: 'Dic 2026',
      readTime: '4 min',
      status: 'draft',
      image: '',
      excerpt: '',
      content: ''
    };

    let artImageUrl = art.image || '';

    u.openModal(`
      <div style="padding:1.75rem 2rem;">
        <h2 class="serif" style="font-size:1.85rem;margin-bottom:1rem;">
          ${existingId ? 'Editar Artículo del Blog Clínico' : 'Nuevo Artículo del Blog Clínico'}
        </h2>
        <form id="admin-article-form" class="form-grid">
          <div style="display:grid;grid-template-columns:150px minmax(0,1fr);gap:1rem;align-items:center;padding:0.9rem;background:var(--bg-canvas);border:1px solid var(--border-hairline);border-radius:var(--radius-md);">
            <div id="art-img-preview-box" style="width:150px;height:100px;border-radius:var(--radius-sm);overflow:hidden;">
              ${artImageUrl ? `<img src="${u.escapeHtml(artImageUrl)}" alt="Portada artículo" style="width:100%;height:100%;object-fit:cover;" />` : `<div class="media-placeholder" style="min-height:100px;padding:0.5rem;"><span class="media-placeholder-label">Sin foto</span></div>`}
            </div>
            <div class="form-grid" style="gap:0.6rem;">
              <div class="field">
                <label for="art-img-file">Subir portada (Máx. 300 KB)</label>
                <div style="display:flex;gap:0.5rem;align-items:center;">
                  <input class="input" type="file" id="art-img-file" accept="image/*" style="padding:0.4rem;font-size:0.8rem;" />
                  <button type="button" class="btn btn-ghost btn-sm" id="art-img-clear">Quitar</button>
                </div>
              </div>
              <span class="field-hint" id="art-img-status">Puedes dejarlo vacío o subir una imagen ligera para el artículo.</span>
            </div>
          </div>

          <div class="field">
            <label for="art-title">Título del artículo *</label>
            <input class="input" id="art-title" required value="${u.escapeHtml(art.title)}" placeholder="Ej. Cuidados esenciales para tus lentes de contacto" />
          </div>

          <div class="form-row-2">
            <div class="field">
              <label for="art-cat">Categoría *</label>
              <input class="input" id="art-cat" required value="${u.escapeHtml(art.category)}" />
            </div>
            <div class="field">
              <label for="art-status">Estado editorial</label>
              <select class="select" id="art-status">
                <option value="draft" ${art.status === 'draft' ? 'selected' : ''}>Borrador</option>
                <option value="clinical_review" ${art.status === 'clinical_review' ? 'selected' : ''}>Pendiente de Revisión Clínica</option>
                <option value="published" ${art.status === 'published' ? 'selected' : ''}>Publicado</option>
              </select>
            </div>
          </div>

          <div class="form-row-2">
            <div class="field">
              <label for="art-author">Autor / Revisor clínico</label>
              <input class="input" id="art-author" value="${u.escapeHtml(art.author)}" />
            </div>
            <div class="field">
              <label for="art-meta">Fecha y tiempo de lectura</label>
              <div style="display:grid;grid-template-columns:1fr 1fr;gap:0.5rem;">
                <input class="input" id="art-date" value="${u.escapeHtml(art.date)}" placeholder="05 Dic 2026" />
                <input class="input" id="art-time" value="${u.escapeHtml(art.readTime)}" placeholder="4 min" />
              </div>
            </div>
          </div>

          <div class="field">
            <label for="art-excerpt">Bajada / Resumen *</label>
            <input class="input" id="art-excerpt" required value="${u.escapeHtml(art.excerpt)}" placeholder="Resumen breve visible en la tarjeta del blog..." />
          </div>

          <div class="field">
            <label for="art-content">Contenido completo del artículo *</label>
            <textarea class="textarea" id="art-content" required style="min-height:150px;">${u.escapeHtml(art.content)}</textarea>
          </div>

          <div style="display:flex;justify-content:flex-end;gap:0.75rem;">
            <button type="button" class="btn btn-secondary" onclick="window.EAM_UTILS.closeModal()">Cancelar</button>
            <button type="submit" class="btn btn-primary">Guardar Artículo</button>
          </div>
        </form>
      </div>
    `);

    const artPrevBox = document.getElementById('art-img-preview-box');
    const artFile = document.getElementById('art-img-file');
    const artClear = document.getElementById('art-img-clear');
    const artStatus = document.getElementById('art-img-status');

    const updateArtPreview = (src) => {
      artImageUrl = src || '';
      artPrevBox.innerHTML = artImageUrl
        ? `<img src="${u.escapeHtml(artImageUrl)}" alt="Portada artículo" style="width:100%;height:100%;object-fit:cover;" />`
        : `<div class="media-placeholder" style="min-height:100px;padding:0.5rem;"><span class="media-placeholder-label">Sin foto</span></div>`;
    };

    if (artClear) {
      artClear.addEventListener('click', () => {
        artFile.value = '';
        updateArtPreview('');
        artStatus.textContent = 'Portada quitada.';
        artStatus.style.color = 'var(--ink-muted)';
      });
    }

    artFile.addEventListener('change', async () => {
      const file = artFile.files[0];
      if (!file) return;
      try {
        const res = await u.readOptimizedImageFile(file);
        updateArtPreview(res.dataUrl);
        artStatus.textContent = `Portada cargada (${res.sizeKb} KB).`;
        artStatus.style.color = 'var(--success)';
      } catch (err) {
        artStatus.textContent = err.message;
        artStatus.style.color = 'var(--danger)';
        artFile.value = '';
      }
    });

    document.getElementById('admin-article-form').addEventListener('submit', (e) => {
      e.preventDefault();
      S().saveArticle({
        id: existingId || undefined,
        title: document.getElementById('art-title').value.trim(),
        category: document.getElementById('art-cat').value.trim(),
        status: document.getElementById('art-status').value,
        author: document.getElementById('art-author').value.trim() || 'Equipo Clínico Ópticas EAM',
        date: document.getElementById('art-date').value.trim() || 'Dic 2026',
        readTime: document.getElementById('art-time').value.trim() || '4 min',
        excerpt: document.getElementById('art-excerpt').value.trim(),
        content: document.getElementById('art-content').value.trim(),
        image: artImageUrl
      });
      u.closeModal();
      u.toast(existingId ? 'Artículo actualizado correctamente.' : 'Artículo guardado en el blog clínico.', 'success');
      renderAdminView(document.getElementById('app-main'));
    });
  }

  function openNewReviewModal() {
    const u = U();
    u.openModal(`
      <div style="padding:1.75rem 2rem;">
        <h2 class="serif" style="font-size:1.85rem;margin-bottom:1rem;">Registrar Reseña Google Business</h2>
        <form id="admin-review-form" class="form-grid">
          <div class="form-row-2">
            <div class="field">
              <label for="rv-author">Nombre del cliente *</label>
              <input class="input" id="rv-author" required placeholder="Ej. Marcelo Díaz" />
            </div>
            <div class="field">
              <label for="rv-branch">Sucursal</label>
              <select class="select" id="rv-branch">
                ${S().getState().branches.map((b) => `<option value="${u.escapeHtml(b.name)}">${u.escapeHtml(b.name)}</option>`).join('')}
              </select>
            </div>
          </div>
          <div class="field">
            <label for="rv-rating">Estrellas</label>
            <select class="select" id="rv-rating">
              <option value="5">★★★★★ (5)</option>
              <option value="4">★★★★☆ (4)</option>
            </select>
          </div>
          <div class="field">
            <label for="rv-text">Comentario *</label>
            <textarea class="textarea" id="rv-text" required></textarea>
          </div>
          <div style="display:flex;justify-content:flex-end;gap:0.75rem;">
            <button type="button" class="btn btn-secondary" onclick="window.EAM_UTILS.closeModal()">Cancelar</button>
            <button type="submit" class="btn btn-primary">Guardar Reseña</button>
          </div>
        </form>
      </div>
    `);

    document.getElementById('admin-review-form').addEventListener('submit', (e) => {
      e.preventDefault();
      S().addReview({
        author: document.getElementById('rv-author').value,
        branch: document.getElementById('rv-branch').value,
        rating: document.getElementById('rv-rating').value,
        text: document.getElementById('rv-text').value
      });
      u.closeModal();
      u.toast('Reseña añadida y visible en portada.', 'success');
      renderAdminView(document.getElementById('app-main'));
    });
  }

  function bindAdminSidebarEvents(rootContainer) {
    const u = U();
    rootContainer.querySelectorAll('[data-admin-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const nextTab = btn.getAttribute('data-admin-tab');
        if (adminUi.tab === nextTab) return;
        adminUi.tab = nextTab;
        renderAdminView(rootContainer);
      });
    });

    const logoutBtn = document.getElementById('admin-logout-btn');
    if (logoutBtn) {
      logoutBtn.addEventListener('click', () => {
        S().logout();
        global.EAM_APP.refreshHeader();
        u.toast('Sesión cerrada.', 'info');
        global.location.hash = '#inicio';
      });
    }
  }

  function bindAdminEvents(contentPane, rootContainer) {
    const u = U();
    const container = contentPane;
    const rerender = () => renderAdminView(rootContainer);

    const retrySyncBtn = document.getElementById('retry-db-sync-btn');
    if (retrySyncBtn) {
      retrySyncBtn.addEventListener('click', async () => {
        const ok = await S().syncFromApi();
        if (ok) u.toast('Conectado y sincronizado con PostgreSQL.', 'success');
        else u.toast(S().getApiStatus().error || 'No se pudo conectar a PostgreSQL.', 'warning');
        rerender();
      });
    }

    const emailCfgForm = document.getElementById('admin-email-config-form');
    if (emailCfgForm) {
      emailCfgForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const saveBtn = document.getElementById('save-email-cfg-btn');
        if (saveBtn) {
          saveBtn.disabled = true;
          saveBtn.textContent = 'Guardando...';
        }
        const res = await S().updateEmailSettings({
          notifyEmail: document.getElementById('cfg-notify-email').value.trim(),
          gmailUser: document.getElementById('cfg-gmail-user').value.trim(),
          gmailAppPassword: document.getElementById('cfg-gmail-pass').value
        });
        if (saveBtn) {
          saveBtn.disabled = false;
          saveBtn.textContent = 'Guardar Correo';
        }
        if (res.ok) {
          u.toast(`Correo actualizado a ${res.notifyEmail} en PostgreSQL.`, 'success');
          global.EAM_APP.refreshHeader();
          rerender();
        } else {
          u.toast(res.error || 'No se pudo guardar el correo.', 'danger');
        }
      });
    }

    const testMailBtn = document.getElementById('test-email-cal-btn');
    if (testMailBtn) {
      testMailBtn.addEventListener('click', async () => {
        testMailBtn.disabled = true;
        testMailBtn.textContent = 'Enviando prueba...';
        await S().syncFromApi();
        const res = await S().sendTestEmailNotification();
        testMailBtn.disabled = false;
        testMailBtn.textContent = 'Enviar correo y evento de prueba';
        if (res.ok) {
          u.toast(`Correo e invitación enviados a ${res.notifyEmail || 'sebaxchelo@gmail.com'}. Revisa tu bandeja y Google Calendar.`, 'success');
        } else {
          u.toast(res.error || 'No se pudo enviar el correo de prueba.', 'warning');
        }
        rerender();
      });
    }

    const discGcalBtn = document.getElementById('disconnect-gcal-btn');
    if (discGcalBtn) {
      discGcalBtn.addEventListener('click', async () => {
        await S().disconnectGoogleCalendar();
        u.toast('Google Calendar API desconectada.', 'info');
        rerender();
      });
    }

    const resetBtn = document.getElementById('reset-demo-btn');
    if (resetBtn) {
      resetBtn.addEventListener('click', async () => {
        await S().resetDemoData();
        if (!S().getCurrentUser()) {
          await S().login('76.974.865-2', 'AdminEAM2026!');
        }
        u.toast('Datos iniciales de demostración restaurados.', 'info');
        rerender();
      });
    }

    // Catalog events
    const newProdBtn = document.getElementById('admin-new-product-btn');
    if (newProdBtn) newProdBtn.addEventListener('click', () => openProductEditorModal(null));

    container.querySelectorAll('[data-admin-cat-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        adminUi.catalogFilterCat = btn.getAttribute('data-admin-cat-filter');
        rerender();
      });
    });

    const catSearch = document.getElementById('admin-catalog-search');
    if (catSearch) {
      catSearch.addEventListener('input', (e) => {
        adminUi.catalogSearch = e.target.value;
        const pos = e.target.selectionStart;
        rerender();
        const nextInp = document.getElementById('admin-catalog-search');
        if (nextInp) {
          nextInp.focus();
          nextInp.setSelectionRange(pos, pos);
        }
      });
    }

    container.querySelectorAll('[data-edit-product]').forEach((btn) => {
      btn.addEventListener('click', () => openProductEditorModal(btn.getAttribute('data-edit-product')));
    });

    container.querySelectorAll('[data-toggle-product]').forEach((btn) => {
      btn.addEventListener('click', () => {
        S().toggleProductVisibility(btn.getAttribute('data-toggle-product'));
        u.toast('Visibilidad del producto actualizada.', 'info');
        rerender();
      });
    });

    container.querySelectorAll('[data-delete-product]').forEach((btn) => {
      btn.addEventListener('click', () => {
        S().deleteProduct(btn.getAttribute('data-delete-product'));
        u.toast('Producto eliminado del catálogo.', 'warning');
        rerender();
      });
    });

    // Professionals events
    const newProfBtn = document.getElementById('admin-new-prof-btn');
    if (newProfBtn) newProfBtn.addEventListener('click', () => openProfessionalModal(null));

    container.querySelectorAll('[data-select-prof]').forEach((btn) => {
      btn.addEventListener('click', () => {
        adminUi.selectedProfId = btn.getAttribute('data-select-prof');
        rerender();
      });
    });

    container.querySelectorAll('[data-edit-prof]').forEach((btn) => {
      btn.addEventListener('click', () => openProfessionalModal(btn.getAttribute('data-edit-prof')));
    });

    container.querySelectorAll('[data-toggle-prof]').forEach((btn) => {
      btn.addEventListener('click', () => {
        S().toggleProfessionalActive(btn.getAttribute('data-toggle-prof'));
        u.toast('Estado del profesional actualizado.', 'info');
        rerender();
      });
    });

    container.querySelectorAll('[data-delete-prof]').forEach((btn) => {
      btn.addEventListener('click', () => {
        S().deleteProfessional(btn.getAttribute('data-delete-prof'));
        u.toast('Profesional eliminado.', 'warning');
        rerender();
      });
    });

    container.querySelectorAll('[data-prof-day-branch]').forEach((sel) => {
      sel.addEventListener('change', () => {
        S().setProfessionalDayBranch(adminUi.selectedProfId, sel.getAttribute('data-prof-day-branch'), sel.value);
        u.toast('Sucursal asignada para este día.', 'success');
        rerender();
      });
    });

    container.querySelectorAll('[data-prof-toggle-date]').forEach((btn) => {
      btn.addEventListener('click', () => {
        S().toggleProfessionalSlot(
          adminUi.selectedProfId,
          btn.getAttribute('data-prof-toggle-date'),
          btn.getAttribute('data-prof-toggle-time')
        );
        rerender();
      });
    });

    container.querySelectorAll('[data-prof-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const preset = btn.getAttribute('data-prof-preset');
        const dateIso = btn.getAttribute('data-prof-preset-date');
        const booked = S().getState().appointments
          .filter((a) => a.date === dateIso && a.professionalId === adminUi.selectedProfId && a.status !== 'cancelada')
          .map((a) => a.time);
        let nextSlots = [];
        if (preset === 'full') nextSlots = [...global.EAM_SEED.standardSlots];
        else if (preset === 'morning') nextSlots = ['09:30', '10:15', '11:00', '11:45', '12:30'];
        else if (preset === 'afternoon') nextSlots = ['14:30', '15:15', '16:00', '16:45', '17:30', '18:15'];
        else nextSlots = [...booked];
        booked.forEach((b) => { if (!nextSlots.includes(b)) nextSlots.push(b); });
        S().setProfessionalDaySlots(adminUi.selectedProfId, dateIso, nextSlots);
        u.toast('Horarios del profesional actualizados.', 'success');
        rerender();
      });
    });

    // Branch Schedule events
    const branchSel = document.getElementById('admin-branch-switcher');
    if (branchSel) {
      branchSel.addEventListener('change', () => {
        adminUi.selectedBranchId = branchSel.value;
        rerender();
      });
    }

    container.querySelectorAll('[data-toggle-slot-date]').forEach((btn) => {
      btn.addEventListener('click', () => {
        S().toggleBranchSlot(
          adminUi.selectedBranchId,
          btn.getAttribute('data-toggle-slot-date'),
          btn.getAttribute('data-toggle-slot-time')
        );
        rerender();
      });
    });

    container.querySelectorAll('[data-day-preset]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const preset = btn.getAttribute('data-day-preset');
        const dateIso = btn.getAttribute('data-preset-date');
        const booked = S().getBookedSlots(adminUi.selectedBranchId, dateIso);
        let nextSlots = [];
        if (preset === 'full') nextSlots = [...global.EAM_SEED.standardSlots];
        else if (preset === 'morning') nextSlots = ['09:30', '10:15', '11:00', '11:45', '12:30'];
        else nextSlots = [...booked];
        booked.forEach((b) => { if (!nextSlots.includes(b)) nextSlots.push(b); });
        S().setDaySlots(adminUi.selectedBranchId, dateIso, nextSlots);
        u.toast('Bloques del día actualizados.', 'success');
        rerender();
      });
    });

    container.querySelectorAll('[data-apt-status]').forEach((btn) => {
      btn.addEventListener('click', () => {
        S().updateAppointmentStatus(btn.getAttribute('data-apt-status'), btn.getAttribute('data-new-status'));
        u.toast('Estado de reserva actualizado.', 'info');
        rerender();
      });
    });

    // Leads events
    container.querySelectorAll('[data-lead-status]').forEach((sel) => {
      sel.addEventListener('change', () => {
        S().updateLeadStatus(sel.getAttribute('data-lead-status'), sel.value);
        u.toast('Estado de solicitud actualizado.', 'success');
      });
    });

    // Reviews events
    const addRevBtn = document.getElementById('admin-add-review-btn');
    if (addRevBtn) addRevBtn.addEventListener('click', openNewReviewModal);

    container.querySelectorAll('[data-toggle-review]').forEach((btn) => {
      btn.addEventListener('click', () => {
        S().toggleReviewVisibility(btn.getAttribute('data-toggle-review'));
        u.toast('Visibilidad de reseña actualizada.', 'info');
        rerender();
      });
    });

    // Blog events
    const gnewsForm = document.getElementById('admin-gnews-sync-form');
    if (gnewsForm) {
      gnewsForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const syncBtn = document.getElementById('gnews-sync-btn');
        const qVal = document.getElementById('gnews-query-input').value.trim();
        if (syncBtn) {
          syncBtn.disabled = true;
          syncBtn.textContent = 'Buscando noticias en Google...';
        }
        const res = await S().syncGoogleNews(qVal);
        if (syncBtn) {
          syncBtn.disabled = false;
          syncBtn.textContent = 'Actualizar Noticias de Google ahora';
        }
        if (res.ok) {
          const delMsg = res.deletedOldCount ? ` (${res.deletedOldCount} antiguas eliminadas)` : '';
          u.toast(`Sincronizadas ${res.count} noticias recientes de esta semana${delMsg}.`, 'success');
          rerender();
        } else {
          u.toast(res.error || 'No se pudieron obtener noticias de Google.', 'danger');
        }
      });
    }

    const newArtBtn = document.getElementById('admin-new-article-btn');
    if (newArtBtn) newArtBtn.addEventListener('click', () => openArticleEditorModal(null));

    container.querySelectorAll('[data-edit-art]').forEach((btn) => {
      btn.addEventListener('click', () => openArticleEditorModal(btn.getAttribute('data-edit-art')));
    });

    container.querySelectorAll('[data-art-status]').forEach((sel) => {
      sel.addEventListener('change', () => {
        S().setArticleStatus(sel.getAttribute('data-art-status'), sel.value);
        u.toast('Estado editorial actualizado.', 'success');
        rerender();
      });
    });

    container.querySelectorAll('[data-delete-art]').forEach((btn) => {
      btn.addEventListener('click', () => {
        S().deleteArticle(btn.getAttribute('data-delete-art'));
        u.toast('Artículo eliminado.', 'warning');
        rerender();
      });
    });
  }

  global.EAM_ADMIN = {
    render: renderAdminView
  };
})(window);
