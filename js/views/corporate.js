/* ==========================================================================
   ÓPTICAS EAM | Corporate Eye Health Operatives Page (RF-09 & RF-10)
   ========================================================================== */

(function (global) {
  'use strict';

  const U = () => global.EAM_UTILS;
  const S = () => global.EAM_STORE;

  function renderCorporateView(container) {
    const u = U();

    container.innerHTML = `
      <section class="section section-dark fade-in">
        <div class="container">
          <div class="split-feature">
            <div>
              <span class="eyebrow">Bienestar Corporativo · B2B</span>
              <h1 class="display-title">Operativos oftalmológicos <em>para empresas</em></h1>
              <p class="section-subtitle">
                Cuidamos la salud visual de tus equipos directamente en sus oficinas o faenas. Evaluaciones clínicas precisas, amplio muestrario de armazones y convenios flexibles para RR.HH.
              </p>
              <div style="display:flex;flex-wrap:wrap;gap:0.75rem;margin-top:1.75rem;">
                <button type="button" class="btn btn-inverse btn-lg" id="scroll-to-corporate-form">Solicitar Cotización</button>
              </div>
            </div>
            <div class="split-media">
              ${u.renderMedia('', 'Operativos Empresariales', 'Foto Operativos Empresas', true)}
            </div>
          </div>
        </div>
      </section>

      <section class="section">
        <div class="container">
          <div class="section-header-center">
            <span class="eyebrow">Cómo Funciona</span>
            <h2 class="display-title">Despliegue sin fricciones en <em>3 pasos</em></h2>
          </div>

          <div class="category-grid">
            <div class="mission-card">
              <span class="mission-num">PASO 01</span>
              <h3>Planificación &amp; Agenda Interna</h3>
              <p>Definimos fecha, cantidad de colaboradores (desde 15 personas) y habilitamos bloques de 15 minutos para evitar tiempos de espera en tu oficina.</p>
            </div>
            <div class="mission-card">
              <span class="mission-num">PASO 02</span>
              <h3>Gabinete Móvil en Terreno</h3>
              <p>Instalamos equipo de autorrefractometría, evaluación optométrica y exhibidor curado con lentes ópticos, de sol y protección luz azul.</p>
            </div>
            <div class="mission-card">
              <span class="mission-num">PASO 03</span>
              <h3>Entrega &amp; Beneficios</h3>
              <p>Entregamos los lentes calibrados en la empresa en 5 días hábiles, con opción de descuento por planilla, cajas de compensación o copago corporativo.</p>
            </div>
          </div>
        </div>
      </section>

      <section class="section section-linen" id="cotizar-operativo">
        <div class="container">
          <div class="split-feature" style="align-items:start;">
            <div>
              <span class="eyebrow">Cotización a Medida</span>
              <h2 class="display-title">Agenda el próximo operativo de <em>tu organización</em></h2>
              <p class="section-subtitle">
                Completa los datos de tu empresa y te enviaremos una propuesta formal con cobertura, logística y beneficios para tus colaboradores.
              </p>
              <ul class="feature-list">
                <li><span class="feature-check">✓</span><span>Cobertura en Región Metropolitana, Valparaíso y operativos regionales coordinados.</span></li>
                <li><span class="feature-check">✓</span><span>Sin costo de instalación cumpliendo quórum mínimo de participantes.</span></li>
                <li><span class="feature-check">✓</span><span>Garantía clínica de adaptación y soporte en todas nuestras sucursales.</span></li>
              </ul>
            </div>

            <div class="booking-card">
              <h3 class="serif" style="font-size:1.75rem;margin-bottom:1.25rem;">Solicitud de Operativo Empresarial</h3>
              <form id="corporate-lead-form" class="form-grid">
                <div class="form-row-2">
                  <div class="field">
                    <label for="b2b-name">Nombre encargado RR.HH. / Bienestar *</label>
                    <input class="input" id="b2b-name" required placeholder="Ej. Francisca Ríos" />
                  </div>
                  <div class="field">
                    <label for="b2b-company">Empresa / Institución *</label>
                    <input class="input" id="b2b-company" required placeholder="Ej. Grupo Pacífico S.A." />
                  </div>
                </div>

                <div class="form-row-2">
                  <div class="field">
                    <label for="b2b-email">Correo corporativo *</label>
                    <input class="input" type="email" id="b2b-email" required placeholder="bienestar@empresa.cl" />
                  </div>
                  <div class="field">
                    <label for="b2b-phone" style="display:flex;align-items:center;justify-content:space-between;gap:0.35rem;">
                      <span>Teléfono de contacto *</span>
                      <span class="phone-kind-pill" id="b2b-phone-badge" hidden></span>
                    </label>
                    <input class="input mono" id="b2b-phone" required placeholder="9 8765 4321 o 2 2345 6789" maxlength="15" inputmode="tel" />
                  </div>
                </div>

                <div class="form-row-2">
                  <div class="field">
                    <label for="b2b-employees">Dotación aproximada *</label>
                    <select class="select" id="b2b-employees" required>
                      <option value="15 - 40 colaboradores">15 a 40 colaboradores</option>
                      <option value="41 - 100 colaboradores">41 a 100 colaboradores</option>
                      <option value="101 - 250 colaboradores">101 a 250 colaboradores</option>
                      <option value="Más de 250 colaboradores">Más de 250 colaboradores</option>
                    </select>
                  </div>
                  <div class="field">
                    <label for="b2b-city">Comuna / Ciudad *</label>
                    <input class="input" id="b2b-city" required placeholder="Ej. Puente Alto / San Bernardo, RM" />
                  </div>
                </div>

                <div class="field">
                  <label for="b2b-msg">Comentarios o fecha tentativa</label>
                  <textarea class="textarea" id="b2b-msg" placeholder="Cuéntanos modalidad deseada (presencial, convenio de descuento, fecha estimada)..."></textarea>
                </div>

                <button type="submit" class="btn btn-primary btn-lg btn-block">Enviar solicitud de cotización</button>
              </form>
            </div>
          </div>
        </div>
      </section>
    `;

    const scrollBtn = document.getElementById('scroll-to-corporate-form');
    if (scrollBtn) {
      scrollBtn.addEventListener('click', () => {
        const target = document.getElementById('cotizar-operativo');
        if (target) target.scrollIntoView({ behavior: 'smooth' });
      });
    }

    const b2bPhoneInput = document.getElementById('b2b-phone');
    const b2bPhoneBadge = document.getElementById('b2b-phone-badge');
    if (b2bPhoneInput) {
      u.bindChileanPhoneInput(b2bPhoneInput, b2bPhoneBadge, null);
    }

    const form = document.getElementById('corporate-lead-form');
    if (form) {
      form.addEventListener('submit', (e) => {
        e.preventDefault();
        S().addLead({
          type: 'operativo-empresa',
          name: document.getElementById('b2b-name').value,
          company: document.getElementById('b2b-company').value,
          email: document.getElementById('b2b-email').value,
          phone: document.getElementById('b2b-phone').value,
          employees: document.getElementById('b2b-employees').value,
          city: document.getElementById('b2b-city').value,
          message: document.getElementById('b2b-msg').value
        });
        form.reset();
        u.toast('Cotización enviada. El equipo de Ópticas EAM la revisará en el panel.', 'success');
      });
    }
  }

  global.EAM_CORPORATE = {
    render: renderCorporateView
  };
})(window);
