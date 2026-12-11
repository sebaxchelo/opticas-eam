/* ==========================================================================
   ÓPTICAS EAM | Interactive Catalog View & Product Detail Modal
   (Optical, Sunglasses, Contact & Specialized Lenses + Adaptive Filters)
   ========================================================================== */

(function (global) {
  'use strict';

  const U = () => global.EAM_UTILS;
  const S = () => global.EAM_STORE;

  const filterState = {
    category: 'all', // all | opticos | sol | contacto
    search: '',
    colors: [],
    sizes: [],
    shapes: [],
    materials: [],
    genders: [],
    lensTypes: [],
    contactTypes: [],
    replacements: [],
    contactMaterials: [],
    distributors: [],
    sort: 'featured',
    mobileFiltersOpen: false
  };

  // Track chosen color swatch per product card
  const selectedColorByProduct = {};

  function resetFilters(keepCategory = true) {
    const cat = keepCategory ? filterState.category : 'all';
    filterState.category = cat;
    filterState.search = '';
    filterState.colors = [];
    filterState.sizes = [];
    filterState.shapes = [];
    filterState.materials = [];
    filterState.genders = [];
    filterState.lensTypes = [];
    filterState.contactTypes = [];
    filterState.replacements = [];
    filterState.contactMaterials = [];
    filterState.distributors = [];
    filterState.sort = 'featured';
  }

  function toggleInArray(arr, value) {
    const idx = arr.indexOf(value);
    if (idx >= 0) arr.splice(idx, 1);
    else arr.push(value);
  }

  function renderProductCard(product) {
    const u = U();
    const activeColor = selectedColorByProduct[product.id] || (product.colors && product.colors[0]) || '';

    const specLine = product.category === 'contacto'
      ? `${u.escapeHtml(product.contactType || 'Lente de Contacto')} · ${u.escapeHtml(product.replacement || '')}`
      : `${u.escapeHtml(product.shape || '')} · ${u.escapeHtml(product.material || '')}${product.lensType ? ' · ' + u.escapeHtml(product.lensType) : ''}`;

    const swatchesHtml = (product.colors || []).map((c) => `
      <button
        type="button"
        class="swatch-dot ${c === activeColor ? 'active' : ''}"
        style="${u.getSwatchStyle(c)}"
        title="${u.escapeHtml(c)}"
        aria-label="Color ${u.escapeHtml(c)}"
        data-card-swatch="${u.escapeHtml(product.id)}"
        data-color="${u.escapeHtml(c)}"
      ></button>
    `).join('');

    return `
      <article class="product-card" data-product-card="${u.escapeHtml(product.id)}">
        <div class="product-media" data-open-product="${u.escapeHtml(product.id)}">
          ${u.renderMedia(product.image, product.name, 'Foto del lente')}
          <div class="product-badges">
            ${product.badge ? `<span class="badge badge-dark">${u.escapeHtml(product.badge)}</span>` : ''}
          </div>
          <span class="product-size-pill">${u.escapeHtml(product.category === 'contacto' ? (product.replacement || 'Contacto') : product.size.split(' ')[0])}</span>
        </div>

        <div class="product-body">
          <div class="product-meta">
            <span>${u.escapeHtml(product.distributor || u.categoryLabel(product.category))}</span>
            <span class="mono">${u.escapeHtml(product.sku)}</span>
          </div>
          <h3 class="product-title" data-open-product="${u.escapeHtml(product.id)}">${u.escapeHtml(product.name)}</h3>
          <p class="product-specs-line">${specLine}</p>

          <div class="swatch-row">
            ${swatchesHtml}
            <span class="swatch-label-inline" data-swatch-label="${u.escapeHtml(product.id)}">${u.escapeHtml(activeColor)}</span>
          </div>

          <div class="product-footer" style="justify-content:flex-end;">
            <button type="button" class="btn btn-secondary btn-sm btn-block" data-open-product="${u.escapeHtml(product.id)}">Ver fotos y detalles</button>
          </div>
        </div>
      </article>
    `;
  }

  function openProductModal(productId) {
    const product = S().getProductById(productId);
    if (!product) return;
    const u = U();
    let chosenColor = selectedColorByProduct[product.id] || (product.colors && product.colors[0]) || '';

    const buildSpecs = () => {
      if (product.category === 'contacto') {
        return `
          <div class="spec-cell"><span>Tipo de Corrección</span><strong>${u.escapeHtml(product.contactType || '-')}</strong></div>
          <div class="spec-cell"><span>Reemplazo</span><strong>${u.escapeHtml(product.replacement || '-')}</strong></div>
          <div class="spec-cell"><span>Material</span><strong>${u.escapeHtml(product.contactMaterial || '-')}</strong></div>
          <div class="spec-cell"><span>Parámetros / Oxigenación</span><strong>${u.escapeHtml(product.waterContent || product.measurements || '-')}</strong></div>
          <div class="spec-cell"><span>Geometría / Calibre</span><strong class="mono">${u.escapeHtml(product.measurements || product.size)}</strong></div>
          <div class="spec-cell"><span>Laboratorio / Línea</span><strong>${u.escapeHtml(product.distributor || '-')}</strong></div>
        `;
      }
      return `
        <div class="spec-cell"><span>Calibre / Talla</span><strong>${u.escapeHtml(product.size || '-')}</strong></div>
        <div class="spec-cell"><span>Medidas Técnicas</span><strong class="mono">${u.escapeHtml(product.measurements || '-')}</strong></div>
        <div class="spec-cell"><span>Forma del Armazón</span><strong>${u.escapeHtml(product.shape || '-')}</strong></div>
        <div class="spec-cell"><span>Material</span><strong>${u.escapeHtml(product.material || '-')}</strong></div>
        <div class="spec-cell"><span>Estilo / Género</span><strong>${u.escapeHtml(product.gender || 'Unisex')}</strong></div>
        <div class="spec-cell"><span>${product.category === 'sol' ? 'Cristal & Filtro' : 'Colección'}</span><strong>${u.escapeHtml(product.category === 'sol' ? `${product.lensType || 'Solar'} · ${product.uvProtection || 'UV400'}` : (product.distributor || 'Atelier EAM'))}</strong></div>
      `;
    };

    const renderModalBody = () => {
      const swatches = (product.colors || []).map((c) => `
        <button type="button" class="color-chip ${c === chosenColor ? 'active' : ''}" data-modal-color="${u.escapeHtml(c)}">
          <span class="color-chip-swatch" style="${u.getSwatchStyle(c)}"></span>
          ${u.escapeHtml(c)}
        </button>
      `).join('');

      u.openModal(`
        <div class="product-modal-grid">
          <div class="product-modal-media">
            <div style="aspect-ratio:4/3;border-radius:var(--radius-md);overflow:hidden;">
              ${u.renderMedia(product.image, product.name, 'Fotografía del modelo')}
            </div>
            <div style="display:flex;justify-content:space-between;align-items:center;font-size:0.78rem;color:var(--ink-muted);">
              <span>Línea: <strong>${u.escapeHtml(product.distributor || 'Ópticas EAM')}</strong></span>
              <span class="mono">${u.escapeHtml(product.sku)}</span>
            </div>
          </div>

          <div class="product-modal-info">
            <div style="display:flex;flex-wrap:wrap;gap:0.45rem;align-items:center;">
              <span class="badge badge-havana">${u.escapeHtml(u.categoryLabel(product.category))}</span>
            </div>

            <div>
              <h2 class="serif" style="font-size:2.15rem;margin-bottom:0.2rem;">${u.escapeHtml(product.name)}</h2>
              <p class="mono" style="font-size:0.78rem;color:var(--ink-muted);">${u.escapeHtml(product.sku)} · ${u.escapeHtml(product.distributor || 'Ópticas EAM')}</p>
            </div>

            <p style="font-size:0.9rem;color:var(--ink-secondary);line-height:1.65;">${u.escapeHtml(product.description)}</p>

            ${(product.colors && product.colors.length) ? `
              <div>
                <p class="filter-group-title" style="margin-bottom:0.5rem;">Color seleccionado: ${u.escapeHtml(chosenColor)}</p>
                <div class="color-filter-grid">${swatches}</div>
              </div>
            ` : ''}

            <div class="specs-table">${buildSpecs()}</div>
          </div>
        </div>
      `);

      document.querySelectorAll('[data-modal-color]').forEach((btn) => {
        btn.addEventListener('click', () => {
          chosenColor = btn.getAttribute('data-modal-color');
          selectedColorByProduct[product.id] = chosenColor;
          renderModalBody();
        });
      });
    };

    renderModalBody();
  }

  function getUniqueValues(items, key, isArray = false) {
    const set = new Set();
    items.forEach((p) => {
      if (isArray && Array.isArray(p[key])) {
        p[key].forEach((v) => v && set.add(v));
      } else if (p[key]) {
        set.add(p[key]);
      }
    });
    return Array.from(set);
  }

  function applyFilters(allPublicProducts) {
    return allPublicProducts.filter((p) => {
      if (filterState.category !== 'all' && p.category !== filterState.category) return false;

      if (filterState.search) {
        const q = filterState.search.toLowerCase();
        const hay = `${p.name} ${p.sku} ${p.distributor || ''} ${p.material || ''} ${p.contactType || ''} ${(p.colors || []).join(' ')}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }

      if (filterState.colors.length) {
        if (!p.colors || !p.colors.some((c) => filterState.colors.includes(c))) return false;
      }
      if (filterState.sizes.length && !filterState.sizes.includes(p.size)) return false;
      if (filterState.shapes.length && !filterState.shapes.includes(p.shape)) return false;
      if (filterState.materials.length && !filterState.materials.includes(p.material)) return false;
      if (filterState.genders.length && !filterState.genders.includes(p.gender)) return false;
      if (filterState.lensTypes.length && !filterState.lensTypes.includes(p.lensType)) return false;
      if (filterState.contactTypes.length && !filterState.contactTypes.includes(p.contactType)) return false;
      if (filterState.replacements.length && !filterState.replacements.includes(p.replacement)) return false;
      if (filterState.contactMaterials.length && !filterState.contactMaterials.includes(p.contactMaterial)) return false;
      if (filterState.distributors.length && !filterState.distributors.includes(p.distributor)) return false;

      return true;
    }).sort((a, b) => {
      if (filterState.sort === 'name_asc') return a.name.localeCompare(b.name);
      return (b.featured ? 1 : 0) - (a.featured ? 1 : 0);
    });
  }

  function renderActiveFilterTags() {
    const u = U();
    const tags = [];
    const pushTags = (arr, field, prefix) => {
      arr.forEach((v) => tags.push({ field, value: v, label: `${prefix}: ${v}` }));
    };
    pushTags(filterState.colors, 'colors', 'Color');
    pushTags(filterState.sizes, 'sizes', 'Tamaño');
    pushTags(filterState.shapes, 'shapes', 'Forma');
    pushTags(filterState.materials, 'materials', 'Material');
    pushTags(filterState.genders, 'genders', 'Estilo');
    pushTags(filterState.lensTypes, 'lensTypes', 'Cristal');
    pushTags(filterState.contactTypes, 'contactTypes', 'Tipo');
    pushTags(filterState.replacements, 'replacements', 'Reemplazo');
    pushTags(filterState.contactMaterials, 'contactMaterials', 'Hidrogel');
    pushTags(filterState.distributors, 'distributors', 'Línea');
    if (!tags.length) return '';

    return `
      <div class="active-filters-bar">
        ${tags.map((t) => `
          <span class="active-filter-tag">
            ${u.escapeHtml(t.label)}
            <button type="button" data-remove-filter="${t.field}" data-remove-val="${u.escapeHtml(t.value)}" aria-label="Quitar filtro">×</button>
          </span>
        `).join('')}
        <button type="button" class="btn btn-ghost btn-sm" id="clear-all-filters-inline">Limpiar todo</button>
      </div>
    `;
  }

  function renderCatalogView(container, queryParams) {
    const u = U();
    if (queryParams && queryParams.cat) {
      const valid = ['all', 'opticos', 'sol', 'contacto'];
      if (valid.includes(queryParams.cat)) {
        if (filterState.category !== queryParams.cat) {
          filterState.category = queryParams.cat;
          resetFilters(true);
        }
      }
    }

    const allPublic = S().getPublicProducts();
    const scopedForOptions = filterState.category === 'all'
      ? allPublic
      : allPublic.filter((p) => p.category === filterState.category);

    const counts = {
      all: allPublic.length,
      opticos: allPublic.filter((p) => p.category === 'opticos').length,
      sol: allPublic.filter((p) => p.category === 'sol').length,
      contacto: allPublic.filter((p) => p.category === 'contacto').length
    };

    const filtered = applyFilters(allPublic);

    const isContactOnly = filterState.category === 'contacto';
    const isSunOrAll = filterState.category === 'sol' || filterState.category === 'all';
    const isFrameCat = !isContactOnly;

    const colors = getUniqueValues(scopedForOptions.filter((p) => p.category !== 'contacto'), 'colors', true);
    const sizes = getUniqueValues(scopedForOptions.filter((p) => p.category !== 'contacto'), 'size');
    const shapes = getUniqueValues(scopedForOptions, 'shape');
    const materials = getUniqueValues(scopedForOptions, 'material');
    const genders = getUniqueValues(scopedForOptions, 'gender');
    const lensTypes = getUniqueValues(scopedForOptions, 'lensType');
    const contactTypes = getUniqueValues(scopedForOptions, 'contactType');
    const replacements = getUniqueValues(scopedForOptions, 'replacement');
    const contactMaterials = getUniqueValues(scopedForOptions, 'contactMaterial');
    const distributors = getUniqueValues(scopedForOptions, 'distributor');

    const pillGroup = (title, field, values) => {
      if (!values.length) return '';
      return `
        <div class="filter-group">
          <div class="filter-group-title">${title}</div>
          <div class="pill-filter-grid">
            ${values.map((v) => `
              <button type="button" class="filter-pill ${filterState[field].includes(v) ? 'active' : ''}" data-filter-field="${field}" data-filter-val="${u.escapeHtml(v)}">
                ${u.escapeHtml(v)}
              </button>
            `).join('')}
          </div>
        </div>
      `;
    };

    container.innerHTML = `
      <section class="catalog-hero fade-in">
        <div class="container">
          <span class="eyebrow">Galería Digital Optimizada · Sin PDFs Pesados</span>
          <h1 class="display-title">Catálogo <em>Atelier EAM</em></h1>
          <p class="section-subtitle">
            Explora nuestras líneas de armazones ópticos, lentes de sol con protección UV400 y lentes de contacto. Filtra por color, tamaño y especificaciones técnicas.
          </p>

          <div class="catalog-tabs" role="tablist">
            <button type="button" class="cat-tab ${filterState.category === 'all' ? 'active' : ''}" data-cat-tab="all">
              Todos <span class="cat-tab-count">${counts.all}</span>
            </button>
            <button type="button" class="cat-tab ${filterState.category === 'opticos' ? 'active' : ''}" data-cat-tab="opticos">
              Lentes Ópticos <span class="cat-tab-count">${counts.opticos}</span>
            </button>
            <button type="button" class="cat-tab ${filterState.category === 'sol' ? 'active' : ''}" data-cat-tab="sol">
              Lentes de Sol <span class="cat-tab-count">${counts.sol}</span>
            </button>
            <button type="button" class="cat-tab ${filterState.category === 'contacto' ? 'active' : ''}" data-cat-tab="contacto">
              Lentes de Contacto <span class="cat-tab-count">${counts.contacto}</span>
            </button>
          </div>
        </div>
      </section>

      <section class="container">
        <div class="catalog-layout">
          <!-- Adaptive Filters Sidebar -->
          <aside class="filters-sidebar ${filterState.mobileFiltersOpen ? 'open' : ''}" id="catalog-filters-sidebar">
            <div class="filters-header">
              <h3>Filtros</h3>
              <button type="button" class="btn btn-ghost btn-sm" id="reset-filters-btn">Reiniciar</button>
            </div>

            ${isFrameCat && colors.length ? `
              <div class="filter-group">
                <div class="filter-group-title">Color del Marco</div>
                <div class="color-filter-grid">
                  ${colors.map((c) => `
                    <button type="button" class="color-chip ${filterState.colors.includes(c) ? 'active' : ''}" data-filter-field="colors" data-filter-val="${u.escapeHtml(c)}">
                      <span class="color-chip-swatch" style="${u.getSwatchStyle(c)}"></span>
                      ${u.escapeHtml(c)}
                    </button>
                  `).join('')}
                </div>
              </div>
            ` : ''}

            ${isFrameCat ? pillGroup('Tamaño / Calibre', 'sizes', sizes) : ''}
            ${isFrameCat ? pillGroup('Forma del Armazón', 'shapes', shapes) : ''}
            ${isFrameCat ? pillGroup('Material del Marco', 'materials', materials) : ''}
            ${isSunOrAll ? pillGroup('Tipo de Cristal Solar', 'lensTypes', lensTypes) : ''}
            ${isFrameCat ? pillGroup('Estilo / Género', 'genders', genders) : ''}

            ${(isContactOnly || filterState.category === 'all') && contactTypes.length ? `
              <div class="filter-group">
                <div class="filter-group-title">Contactología</div>
                <div class="pill-filter-grid">
                  ${contactTypes.map((v) => `
                    <button type="button" class="filter-pill ${filterState.contactTypes.includes(v) ? 'active' : ''}" data-filter-field="contactTypes" data-filter-val="${u.escapeHtml(v)}">
                      ${u.escapeHtml(v)}
                    </button>
                  `).join('')}
                </div>
              </div>
            ` : ''}

            ${isContactOnly ? pillGroup('Frecuencia de Reemplazo', 'replacements', replacements) : ''}
            ${isContactOnly ? pillGroup('Material / Hidrogel', 'contactMaterials', contactMaterials) : ''}

            ${pillGroup('Colección / Distribuidor', 'distributors', distributors)}
          </aside>

          <!-- Results Area -->
          <div>
            <div class="catalog-toolbar">
              <div class="catalog-search-wrap">
                <span class="catalog-search-icon">${u.icons.search}</span>
                <input
                  type="search"
                  id="catalog-search-input"
                  class="input"
                  placeholder="Buscar por modelo, SKU o línea..."
                  value="${u.escapeHtml(filterState.search)}"
                />
              </div>

              <div style="display:flex;align-items:center;gap:0.65rem;flex-wrap:wrap;">
                <button type="button" class="btn btn-secondary btn-sm mobile-filter-toggle" id="mobile-filter-btn">
                  ${filterState.mobileFiltersOpen ? 'Ocultar Filtros' : 'Mostrar Filtros'}
                </button>
                <span style="font-size:0.84rem;color:var(--ink-secondary);">
                  <strong>${filtered.length}</strong> ${filtered.length === 1 ? 'modelo' : 'modelos'}
                </span>
                <select id="catalog-sort-select" class="select" style="width:auto;padding:0.52rem 0.9rem;font-size:0.84rem;">
                  <option value="featured" ${filterState.sort === 'featured' ? 'selected' : ''}>Destacados</option>
                  <option value="name_asc" ${filterState.sort === 'name_asc' ? 'selected' : ''}>Nombre A-Z</option>
                </select>
              </div>
            </div>

            ${renderActiveFilterTags()}

            ${filtered.length ? `
              <div class="products-grid">
                ${filtered.map(renderProductCard).join('')}
              </div>
            ` : (allPublic.length === 0 ? `
              <div class="empty-state">
                <h3>Catálogo en preparación</h3>
                <p>Todavía no hay modelos publicados. Añade tus lentes ópticos, de sol o de contacto reales desde el Panel de Administración.</p>
                <a href="#admin" class="btn btn-primary">Ir al Panel de Administración</a>
              </div>
            ` : `
              <div class="empty-state">
                <h3>No encontramos modelos con esa combinación</h3>
                <p>Prueba quitando algunos filtros de color, tamaño o forma para ver más lentes.</p>
                <button type="button" class="btn btn-primary" id="empty-reset-btn">Ver todos los modelos</button>
              </div>
            `)}
          </div>
        </div>
      </section>
    `;

    bindCatalogEvents(container);
  }

  function bindProductCardInteractions(rootEl) {
    const u = U();
    rootEl.querySelectorAll('[data-open-product]').forEach((el) => {
      el.addEventListener('click', () => {
        openProductModal(el.getAttribute('data-open-product'));
      });
    });

    rootEl.querySelectorAll('[data-card-swatch]').forEach((btn) => {
      btn.addEventListener('click', (e) => {
        e.stopPropagation();
        const productId = btn.getAttribute('data-card-swatch');
        const color = btn.getAttribute('data-color');
        selectedColorByProduct[productId] = color;

        const card = rootEl.querySelector(`[data-product-card="${productId}"]`);
        if (!card) return;
        card.querySelectorAll('[data-card-swatch]').forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');

        const lbl = card.querySelector(`[data-swatch-label="${productId}"]`);
        if (lbl) lbl.textContent = color;
      });
    });
  }

  function bindCatalogEvents(container) {
    bindProductCardInteractions(container);

    container.querySelectorAll('[data-cat-tab]').forEach((btn) => {
      btn.addEventListener('click', () => {
        filterState.category = btn.getAttribute('data-cat-tab');
        resetFilters(true);
        renderCatalogView(container);
      });
    });

    container.querySelectorAll('[data-filter-field]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const field = btn.getAttribute('data-filter-field');
        const val = btn.getAttribute('data-filter-val');
        toggleInArray(filterState[field], val);
        renderCatalogView(container);
      });
    });

    container.querySelectorAll('[data-remove-filter]').forEach((btn) => {
      btn.addEventListener('click', () => {
        const field = btn.getAttribute('data-remove-filter');
        const val = btn.getAttribute('data-remove-val');
        toggleInArray(filterState[field], val);
        renderCatalogView(container);
      });
    });

    const searchInput = document.getElementById('catalog-search-input');
    if (searchInput) {
      searchInput.addEventListener('input', (e) => {
        filterState.search = e.target.value;
        const pos = e.target.selectionStart;
        renderCatalogView(container);
        const nextInput = document.getElementById('catalog-search-input');
        if (nextInput) {
          nextInput.focus();
          nextInput.setSelectionRange(pos, pos);
        }
      });
    }

    const sortSel = document.getElementById('catalog-sort-select');
    if (sortSel) {
      sortSel.addEventListener('change', () => {
        filterState.sort = sortSel.value;
        renderCatalogView(container);
      });
    }

    const mobileBtn = document.getElementById('mobile-filter-btn');
    if (mobileBtn) {
      mobileBtn.addEventListener('click', () => {
        filterState.mobileFiltersOpen = !filterState.mobileFiltersOpen;
        renderCatalogView(container);
      });
    }

    ['reset-filters-btn', 'clear-all-filters-inline', 'empty-reset-btn'].forEach((id) => {
      const btn = document.getElementById(id);
      if (btn) {
        btn.addEventListener('click', () => {
          resetFilters(true);
          renderCatalogView(container);
        });
      }
    });
  }

  global.EAM_CATALOG = {
    render: renderCatalogView,
    renderProductCard,
    openProductModal,
    bindProductCardInteractions
  };
})(window);
