/* ==========================================================================
   ÓPTICAS EAM | Home Editorial View (Full ERS Sections)
   ========================================================================== */

(function (global) {
  'use strict';

  const U = () => global.EAM_UTILS;
  const S = () => global.EAM_STORE;

  let activeBranchId = 'balmaceda';

  function renderHomeView(container, scrollToSucursales = false) {
    const u = U();
    const state = S().getState();
    const featuredProducts = S().getPublicProducts().filter((p) => p.featured).slice(0, 6);
    const visibleReviews = state.reviews.filter((r) => r.visible).slice(0, 3);
    const publishedArticles = state.blogArticles.filter((a) => a.status === 'published').slice(0, 3);
    const currentBranch = S().getBranchById(activeBranchId);

    container.innerHTML = `
      <!-- HERO EDITORIAL -->
      <section class="hero fade-in">
        <div class="container">
          <div class="hero-grid">
            <div>
              <span class="eyebrow">Puente Alto · San Bernardo</span>
              <h1 class="hero-title" style="margin-bottom:2rem;">
                Ópticas <em>EAM</em>
              </h1>
              <div class="hero-actions" style="margin-bottom:0;">
                <a href="#catalogo" class="btn btn-primary btn-lg">Explorar Catálogo</a>
                <a href="#agendar" class="btn btn-secondary btn-lg">Agendar Hora Visual</a>
              </div>
            </div>

            <div class="hero-media">
              <div class="hero-frame">
                ${u.renderMedia('', 'Foto principal Ópticas EAM', 'Foto principal portada')}
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- 3 COLLECTIONS BENTO -->
      <section class="section">
        <div class="container">
          <div class="section-header">
            <div>
              <span class="eyebrow">Colecciones Permanentes</span>
              <h2 class="display-title">Tres universos para tu <em>salud visual</em></h2>
            </div>
            <a href="#catalogo" class="btn btn-secondary">Ver catálogo completo →</a>
          </div>

          <div class="category-grid">
            <a href="#catalogo?cat=opticos" class="category-card">
              <div class="category-card-img">
                ${u.renderMedia('', 'Lentes Ópticos', 'Foto Lentes Ópticos')}
              </div>
              <div class="category-card-body">
                <h3>Lentes Ópticos</h3>
                <p>Armazones en acetato italiano, bio-acetato y titanio japonés. Filtra por color, calibre y forma.</p>
                <span class="category-card-cta">Explorar Ópticos →</span>
              </div>
            </a>

            <a href="#catalogo?cat=sol" class="category-card">
              <div class="category-card-img">
                ${u.renderMedia('', 'Lentes de Sol', 'Foto Lentes de Sol')}
              </div>
              <div class="category-card-body">
                <h3>Lentes de Sol</h3>
                <p>Cristales polarizados, degradados y fotocromáticos UV400 aptos para graduar con receta solar.</p>
                <span class="category-card-cta">Explorar Sol →</span>
              </div>
            </a>

            <a href="#catalogo?cat=contacto" class="category-card">
              <div class="category-card-img">
                ${u.renderMedia('', 'Lentes de Contacto', 'Foto Lentes de Contacto')}
              </div>
              <div class="category-card-body">
                <h3>Lentes de Contacto</h3>
                <p>Lentes esféricos, tóricos para astigmatismo y multifocales en hidrogel de silicona diario y mensual.</p>
                <span class="category-card-cta">Explorar Contacto →</span>
              </div>
            </a>
          </div>
        </div>
      </section>

      ${featuredProducts.length ? `
      <!-- FEATURED PRODUCTS -->
      <section class="section section-linen">
        <div class="container">
          <div class="section-header">
            <div>
              <span class="eyebrow">Selección Destacada</span>
              <h2 class="display-title">Modelos <em>destacados</em></h2>
              <p class="section-subtitle">Selecciona el color del marco directamente en la tarjeta o abre su ficha técnica completa.</p>
            </div>
            <a href="#catalogo" class="btn btn-primary">Ver catálogo</a>
          </div>

          <div class="products-grid" id="home-featured-grid">
            ${featuredProducts.map((p) => global.EAM_CATALOG.renderProductCard(p)).join('')}
          </div>
        </div>
      </section>
      ` : ''}

      <!-- CORPORATE B2B BANNER (RF-09) -->
      <section class="section section-dark">
        <div class="container">
          <div class="split-feature">
            <div>
              <span class="eyebrow">Salud Visual Corporativa B2B</span>
              <h2 class="display-title">Operativos oftalmológicos <em>en tu empresa</em></h2>
              <p class="section-subtitle">
                Llevamos nuestro gabinete clínico móvil y una selección curada de armazones directamente a tus oficinas. Ideal para áreas de RR.HH., Bienestar y Comités Paritarios.
              </p>
              <ul class="feature-list">
                <li><span class="feature-check">✓</span><span>Evaluaciones visuales en terreno con tecnología portátil certificada.</span></li>
                <li><span class="feature-check">✓</span><span>Convenios con descuento por planilla y entrega directa en oficinas.</span></li>
                <li><span class="feature-check">✓</span><span>Reportes ejecutivos de salud visual y ergonomía para pantallas.</span></li>
              </ul>
              <div style="display:flex;flex-wrap:wrap;gap:0.75rem;">
                <a href="#empresas" class="btn btn-inverse btn-lg">Ver Operativos para Empresas →</a>
              </div>
            </div>
            <div class="split-media">
              ${u.renderMedia('', 'Operativos Empresariales', 'Foto Operativos Empresas', true)}
            </div>
          </div>
        </div>
      </section>

      <!-- MISSION & VISION (RF-08) -->
      <section class="section">
        <div class="container">
          <div class="section-header-center">
            <span class="eyebrow">Identidad Institucional</span>
            <h2 class="display-title">Nuestra filosofía <em>óptica</em></h2>
            <p class="section-subtitle" style="margin-inline:auto;">
              Combinamos una selección cuidadosa de armazones y cristales con un rigor clínico cercano, honesto y accesible en cada sucursal.
            </p>
          </div>

          <div class="mission-grid">
            <div class="mission-card">
              <span class="mission-num">01 / MISIÓN</span>
              <h3>Cuidar la visión con rigor clínico y estética atemporal</h3>
              <p>
                Entregar soluciones ópticas integrales, desde armazones seleccionados por calidad de materiales hasta lentes de contacto y operativos empresariales, ofreciendo una experiencia ágil, personalizada y transparente en cada una de nuestras sucursales.
              </p>
            </div>

            <div class="mission-card">
              <span class="mission-num">02 / VISIÓN</span>
              <h3>Ser la óptica de referencia en experiencia digital y salud visual</h3>
              <p>
                Consolidarnos como la óptica líder en combinar diseño contemporáneo, diagnóstico optométrico avanzado y herramientas digitales rápidas que acerquen la salud visual a pacientes y organizaciones sin fricciones.
              </p>
            </div>
          </div>
        </div>
      </section>

      <!-- GOOGLE BUSINESS PROFILE REVIEWS (RF-12) -->
      <section class="section section-linen">
        <div class="container">
          <div class="section-header">
            <div>
              <span class="eyebrow">Google Business Profile · Reseñas Curadas</span>
              <h2 class="display-title">Lo que dicen <em>nuestros pacientes</em></h2>
            </div>
            <div class="badge badge-dark" style="padding:0.55rem 1rem;font-size:0.8rem;">
              ★★★★★ 4.9 / 5.0 · Verificado en Google
            </div>
          </div>

          <div class="reviews-grid">
            ${visibleReviews.map((r) => `
              <article class="review-card">
                <div style="display:flex;justify-content:space-between;align-items:center;">
                  <span class="review-stars" aria-label="${r.rating} estrellas">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</span>
                  <span class="badge" style="font-size:0.65rem;">Google</span>
                </div>
                <p class="review-text">“${u.escapeHtml(r.text)}”</p>
                <div class="review-author">
                  <div>
                    <strong>${u.escapeHtml(r.author)}</strong>
                    <span>${u.escapeHtml(r.branch)}</span>
                  </div>
                  <span>${u.escapeHtml(r.date)}</span>
                </div>
              </article>
            `).join('')}
          </div>
        </div>
      </section>

      <!-- BRANCHES & GOOGLE MAPS (RF-11) -->
      <section class="section" id="sucursales-section">
        <div class="container">
          <div class="section-header">
            <div>
              <span class="eyebrow">Ubicaciones &amp; Rutas</span>
              <h2 class="display-title">Nuestras <em>sucursales</em></h2>
              <p class="section-subtitle">Cada local cuenta con gabinete propio y agenda semanal independiente. Selecciona una sucursal para ver el mapa y cómo llegar.</p>
            </div>
            <a href="#agendar" class="btn btn-primary">Reservar Hora</a>
          </div>

          <div class="branches-grid">
            <div class="branch-list">
              ${state.branches.map((b) => `
                <button type="button" class="branch-item ${b.id === currentBranch.id ? 'active' : ''}" data-select-branch="${b.id}">
                  <span class="badge ${b.id === currentBranch.id ? 'badge-havana' : ''}" style="margin-bottom:0.45rem;">${u.escapeHtml(b.city)}</span>
                  <h4>${u.escapeHtml(b.name)}</h4>
                  <p>${u.escapeHtml(b.address)}</p>
                  <p style="font-size:0.78rem;color:var(--ink-muted);">${u.escapeHtml(b.hours)}</p>
                </button>
              `).join('')}
            </div>

            <div class="branch-map-panel">
              <div class="map-frame-wrap">
                <iframe
                  title="Mapa ${u.escapeHtml(currentBranch.name)}"
                  src="${u.escapeHtml(currentBranch.mapEmbed)}"
                  loading="lazy"
                  referrerpolicy="no-referrer-when-downgrade"
                ></iframe>
              </div>
              <div class="map-info-bar">
                <div>
                  <strong style="display:block;font-size:0.95rem;">${u.escapeHtml(currentBranch.name)}</strong>
                  <span style="font-size:0.82rem;color:var(--ink-secondary);">${u.escapeHtml(currentBranch.address)} · ${u.escapeHtml(currentBranch.phone)}</span>
                </div>
                <div style="display:flex;gap:0.55rem;flex-wrap:wrap;">
                  <a href="${u.escapeHtml(currentBranch.mapsUrl)}" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm">
                    ${u.icons.mapPin} Cómo llegar
                  </a>
                  <a href="#agendar?branch=${currentBranch.id}" class="btn btn-primary btn-sm">
                    Agendar aquí
                  </a>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <!-- CLINICAL BLOG PREVIEW (RF-13) -->
      <section class="section section-linen">
        <div class="container">
          <div class="section-header">
            <div>
              <span class="eyebrow">Editorial &amp; Salud Visual</span>
              <h2 class="display-title">Blog <em>Clínico</em></h2>
            </div>
            <a href="#blog" class="btn btn-secondary">Leer todos los artículos →</a>
          </div>

          <div class="blog-grid">
            ${publishedArticles.map((a) => `
              <article class="blog-card">
                ${a.image && String(a.image).trim() ? `
                  <div class="blog-card-img">
                    <img src="${u.escapeHtml(a.image)}" alt="${u.escapeHtml(a.title)}" loading="lazy" onerror="this.parentElement.remove()" />
                  </div>
                ` : ''}
                <div class="blog-card-body">
                  <div style="display:flex;justify-content:space-between;align-items:center;gap:0.35rem;flex-wrap:wrap;font-size:0.74rem;color:var(--ink-muted);">
                    <div style="display:flex;gap:0.35rem;flex-wrap:wrap;">
                      <span class="badge badge-olive">${u.escapeHtml(a.category)}</span>
                      ${a.isExternal ? `<span class="badge badge-havana">${u.escapeHtml(a.sourceName || 'Google News')}</span>` : ''}
                    </div>
                    <span>${u.escapeHtml(a.date)}</span>
                  </div>
                  <h3>${u.escapeHtml(a.title)}</h3>
                  <p>${u.escapeHtml(a.excerpt)}</p>
                  <button type="button" class="btn btn-ghost btn-sm" style="align-self:flex-start;padding-left:0;color:var(--accent-havana);" data-read-article="${a.id}">
                    ${a.isExternal ? 'Ver noticia →' : 'Leer artículo →'}
                  </button>
                </div>
              </article>
            `).join('')}
          </div>
        </div>
      </section>
    `;

    global.EAM_CATALOG.bindProductCardInteractions(container);

    container.querySelectorAll('[data-select-branch]').forEach((btn) => {
      btn.addEventListener('click', () => {
        activeBranchId = btn.getAttribute('data-select-branch');
        renderHomeView(container, false);
        const sec = document.getElementById('sucursales-section');
        if (sec) sec.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
      });
    });

    container.querySelectorAll('[data-read-article]').forEach((btn) => {
      btn.addEventListener('click', () => {
        global.EAM_BLOG.openArticleModal(btn.getAttribute('data-read-article'));
      });
    });

    if (scrollToSucursales) {
      setTimeout(() => {
        const sec = document.getElementById('sucursales-section');
        if (sec) sec.scrollIntoView({ behavior: 'smooth' });
      }, 60);
    }
  }

  global.EAM_HOME = {
    render: renderHomeView
  };
})(window);
