/* ==========================================================================
   ÓPTICAS EAM | Main SPA Router, Header Auth Controls & Global Orchestrator
   ========================================================================== */

(function (global) {
  'use strict';

  const U = () => global.EAM_UTILS;
  const S = () => global.EAM_STORE;

  function parseHash() {
    const raw = (global.location.hash || '#inicio').slice(1);
    const [routePart, queryPart] = raw.split('?');
    const route = (routePart || 'inicio').toLowerCase();
    const params = {};
    if (queryPart) {
      new URLSearchParams(queryPart).forEach((val, key) => {
        params[key] = val;
      });
    }
    return { route, params };
  }

  function refreshHeader() {
    const u = U();
    const user = S().getCurrentUser();
    const desktopSlot = document.getElementById('header-auth-slot');
    const mobileSlot = document.getElementById('mobile-auth-slot');

    if (!user) {
      if (desktopSlot) {
        desktopSlot.innerHTML = `
          <a href="#login" class="btn btn-secondary btn-sm">Iniciar Sesión</a>
        `;
      }
      if (mobileSlot) {
        mobileSlot.innerHTML = `
          <a href="#login" class="btn btn-secondary btn-block">Iniciar Sesión</a>
          <a href="#registro" class="btn btn-primary btn-block">Crear Cuenta</a>
        `;
      }
      return;
    }

    const initials = (user.name || 'U')
      .split(' ')
      .slice(0, 2)
      .map((s) => s[0])
      .join('')
      .toUpperCase();
    const hasAdmin = S().canAccessAdminPanel(user);

    if (desktopSlot) {
      desktopSlot.innerHTML = `
        ${hasAdmin ? `<a href="#admin" class="btn btn-havana btn-sm">Panel Admin</a>` : `<a href="#mis-citas" class="btn btn-ghost btn-sm">Mis Citas</a>`}
        <button type="button" class="user-pill" id="header-user-logout" title="Cerrar sesión (${u.escapeHtml(user.email)})">
          <span class="user-avatar ${hasAdmin ? 'is-admin' : ''}">${u.escapeHtml(initials)}</span>
          <span class="hide-mobile">Salir</span>
        </button>
      `;
    }

    if (mobileSlot) {
      mobileSlot.innerHTML = `
        <div style="font-size:0.82rem;color:var(--ink-secondary);padding:0.25rem 0;">
          Conectado como <strong>${u.escapeHtml(user.name)}</strong> (${u.escapeHtml(user.email)})
        </div>
        ${hasAdmin ? `<a href="#admin" class="btn btn-havana btn-block">Abrir Panel Admin</a>` : `<a href="#mis-citas" class="btn btn-secondary btn-block">Mis Citas</a>`}
        <button type="button" class="btn btn-ghost btn-block" id="mobile-user-logout">Cerrar Sesión</button>
      `;
    }

    const bindLogout = (id) => {
      const btn = document.getElementById(id);
      if (btn) {
        btn.addEventListener('click', () => {
          S().logout();
          refreshHeader();
          u.toast('Has cerrado sesión correctamente.', 'info');
          global.location.hash = '#inicio';
        });
      }
    };
    bindLogout('header-user-logout');
    bindLogout('mobile-user-logout');
  }

  let lastIslandRoute = undefined;

  function syncNavIslandBubble(forcePop = false) {
    const nav = document.getElementById('main-nav');
    const bubble = document.getElementById('nav-island-bubble');
    if (!nav || !bubble) return;

    if (global.getComputedStyle(nav).display === 'none' || nav.offsetWidth === 0) {
      return;
    }

    const activeLink = nav.querySelector('.nav-link.active');
    if (!activeLink) {
      bubble.classList.remove('is-visible', 'is-home', 'is-popping');
      lastIslandRoute = null;
      return;
    }

    const activeRoute = activeLink.getAttribute('data-route');
    const x = activeLink.offsetLeft;
    const y = activeLink.offsetTop;
    const w = activeLink.offsetWidth;
    const h = activeLink.offsetHeight;

    bubble.style.setProperty('--bubble-x', `${x}px`);
    bubble.style.setProperty('--bubble-y', `${y}px`);
    bubble.style.setProperty('--bubble-w', `${w}px`);
    bubble.style.setProperty('--bubble-h', `${h}px`);

    const isFirstPaint = !bubble.classList.contains('is-ready');
    if (isFirstPaint) {
      bubble.style.transition = 'none';
      bubble.classList.add('is-ready', 'is-visible');
      bubble.classList.toggle('is-home', activeRoute === 'inicio');
      void bubble.offsetWidth;
      bubble.style.transition = '';
    } else {
      bubble.classList.add('is-visible');
      bubble.classList.toggle('is-home', activeRoute === 'inicio');
    }

    const routeChanged = lastIslandRoute !== undefined && lastIslandRoute !== activeRoute;
    lastIslandRoute = activeRoute;

    if ((routeChanged && !isFirstPaint) || forcePop) {
      bubble.classList.remove('is-popping');
      nav.classList.remove('is-island-pulsing');
      void bubble.offsetWidth;
      bubble.classList.add('is-popping');
      nav.classList.add('is-island-pulsing');
    }
  }

  function syncHeaderScrollState() {
    const header = document.getElementById('site-header');
    if (!header) return;

    const y = global.scrollY || 0;
    const isScrolled = header.classList.contains('is-scrolled');

    if (!isScrolled && y > 24) {
      header.classList.add('is-scrolled');
    } else if (isScrolled && y < 10) {
      header.classList.remove('is-scrolled');
    }
  }

  function initHeaderScrollDetach() {
    global.addEventListener('scroll', syncHeaderScrollState, { passive: true });
    syncHeaderScrollState();
  }

  function initNavIsland() {
    const nav = document.getElementById('main-nav');
    if (!nav) return;

    nav.querySelectorAll('.nav-link').forEach((link) => {
      link.addEventListener('click', () => {
        if (link.classList.contains('active')) {
          syncNavIslandBubble(true);
        }
      });
    });

    global.addEventListener('resize', () => syncNavIslandBubble(false), { passive: true });
    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => syncNavIslandBubble(false));
    }
  }

  function updateActiveNav(route) {
    document.querySelectorAll('.nav-link').forEach((link) => {
      const target = link.getAttribute('data-route');
      link.classList.toggle('active', target === route);
    });
    syncNavIslandBubble(false);
  }

  function closeMobileDrawer() {
    const drawer = document.getElementById('mobile-nav-drawer');
    const toggle = document.getElementById('mobile-menu-toggle');
    if (drawer) drawer.hidden = true;
    if (toggle) toggle.setAttribute('aria-expanded', 'false');
  }

  let revealObserver = null;

  function initAppleScrollReveals(rootEl) {
    if (revealObserver) {
      revealObserver.disconnect();
      revealObserver = null;
    }
    if (!rootEl || typeof IntersectionObserver === 'undefined') return;

    const selectors = [
      '.category-card',
      '.product-card',
      '.mission-card',
      '.review-card',
      '.blog-card',
      '.split-feature',
      '.branch-map-panel',
      '.branch-item',
      '.kpi-card'
    ];
    const targets = Array.from(rootEl.querySelectorAll(selectors.join(',')));
    if (!targets.length) return;

    targets.forEach((el) => {
      const rect = el.getBoundingClientRect();
      // Leave elements already visible above the fold crisp immediately
      if (rect.top < global.innerHeight * 0.92) return;
      el.classList.add('ios-reveal');
    });

    revealObserver = new IntersectionObserver(
      (entries) => {
        let batchIndex = 0;
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            const target = entry.target;
            target.style.transitionDelay = `${Math.min(batchIndex * 55, 220)}ms`;
            batchIndex += 1;
            target.classList.add('is-visible');
            revealObserver.unobserve(target);
          }
        });
      },
      { threshold: 0.08, rootMargin: '0px 0px -36px 0px' }
    );

    targets.forEach((el) => {
      if (el.classList.contains('ios-reveal')) {
        revealObserver.observe(el);
      }
    });
  }

  let footerCloseTimer = null;

  function isMobileFooterMode() {
    return Boolean(
      global.matchMedia &&
        global.matchMedia('(max-width: 920px), (hover: none) and (pointer: coarse)').matches
    );
  }

  function syncMobileFooterReveal() {
    const footer = document.getElementById('site-footer');
    const mobileArch = document.getElementById('mobile-footer-arch');
    const main = document.getElementById('app-main');
    if (!footer || !document.body.classList.contains('footer-drawer-mode')) {
      if (mobileArch) {
        mobileArch.hidden = true;
        mobileArch.classList.remove('is-hidden');
      }
      return;
    }

    if (!isMobileFooterMode()) {
      if (mobileArch) {
        mobileArch.hidden = true;
        mobileArch.classList.remove('is-hidden');
      }
      footer.classList.remove('is-mobile-visible');
      return;
    }

    if (mobileArch) mobileArch.hidden = false;

    const mainBottom = main ? main.getBoundingClientRect().bottom : Infinity;
    const isCurrentlyVisible = footer.classList.contains('is-mobile-visible');
    const threshold = isCurrentlyVisible ? 56 : 26;
    const reachedEnd =
      global.scrollY > 14 &&
      (mainBottom <= global.innerHeight + threshold ||
        global.innerHeight + global.scrollY >= document.documentElement.scrollHeight - 40);

    footer.classList.toggle('is-mobile-visible', reachedEnd);
    if (mobileArch) {
      mobileArch.classList.toggle('is-hidden', reachedEnd);
    }
  }

  function configureFooterForRoute(route) {
    const footer = document.getElementById('site-footer');
    const archTrigger = document.getElementById('footer-drawer-arch');
    const mobileArch = document.getElementById('mobile-footer-arch');
    if (!footer) return;

    if (footerCloseTimer) {
      clearTimeout(footerCloseTimer);
      footerCloseTimer = null;
    }

    if (route === 'admin') {
      footer.style.display = 'none';
      footer.classList.remove('is-drawer', 'is-open', 'is-mobile-visible');
      document.body.classList.remove('footer-drawer-mode');
      if (mobileArch) mobileArch.hidden = true;
      return;
    }

    footer.style.display = '';
    const isHome = !route || route === 'inicio' || route === 'sucursales';

    if (isHome) {
      footer.classList.remove('is-drawer', 'is-open', 'is-mobile-visible');
      document.body.classList.remove('footer-drawer-mode');
      if (archTrigger) archTrigger.setAttribute('aria-expanded', 'false');
      if (mobileArch) {
        mobileArch.hidden = true;
        mobileArch.classList.remove('is-hidden');
      }
    } else {
      footer.classList.add('is-drawer');
      footer.classList.remove('is-open', 'is-mobile-visible');
      document.body.classList.add('footer-drawer-mode');
      if (archTrigger) archTrigger.setAttribute('aria-expanded', 'false');
      syncMobileFooterReveal();
    }
  }

  function initFooterDrawer() {
    const footer = document.getElementById('site-footer');
    const archTrigger = document.getElementById('footer-drawer-arch');
    const mobileArch = document.getElementById('mobile-footer-arch');
    if (!footer) return;

    const setDesktopOpen = (open) => {
      if (!footer.classList.contains('is-drawer') || isMobileFooterMode()) return;
      if (footerCloseTimer) {
        clearTimeout(footerCloseTimer);
        footerCloseTimer = null;
      }
      footer.classList.toggle('is-open', open);
      if (archTrigger) archTrigger.setAttribute('aria-expanded', String(open));
    };

    footer.addEventListener('mouseenter', () => {
      if (!footer.classList.contains('is-drawer') || isMobileFooterMode()) return;
      setDesktopOpen(true);
    });

    footer.addEventListener('mouseover', (e) => {
      if (!footer.classList.contains('is-drawer') || isMobileFooterMode()) return;
      if (
        e.target &&
        e.target.closest &&
        (e.target.closest('.footer-arch-fill') ||
          e.target.closest('.footer-arch-arrow') ||
          e.target.closest('.footer-body-wrap'))
      ) {
        setDesktopOpen(true);
      }
    });

    footer.addEventListener('mouseleave', () => {
      if (!footer.classList.contains('is-drawer') || isMobileFooterMode()) return;
      if (footerCloseTimer) clearTimeout(footerCloseTimer);
      footerCloseTimer = setTimeout(() => {
        footer.classList.remove('is-open');
        if (archTrigger) archTrigger.setAttribute('aria-expanded', 'false');
      }, 95);
    });

    if (archTrigger) {
      const toggleDrawer = () => {
        if (!footer.classList.contains('is-drawer')) return;
        if (isMobileFooterMode()) {
          global.scrollTo({ top: Math.max(20, footer.offsetTop - 56), behavior: 'smooth' });
        } else {
          setDesktopOpen(!footer.classList.contains('is-open'));
        }
      };
      archTrigger.addEventListener('click', toggleDrawer);
      archTrigger.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          toggleDrawer();
        }
      });
    }

    if (mobileArch) {
      mobileArch.addEventListener('click', () => {
        global.scrollTo({ top: Math.max(20, footer.offsetTop - 48), behavior: 'smooth' });
      });
    }

    footer.querySelectorAll('a[href^="#"]').forEach((link) => {
      link.addEventListener('click', () => {
        footer.classList.remove('is-open');
        if (archTrigger) archTrigger.setAttribute('aria-expanded', 'false');
      });
    });

    global.addEventListener('scroll', syncMobileFooterReveal, { passive: true });
    global.addEventListener('resize', syncMobileFooterReveal, { passive: true });
  }

  function renderRoute() {
    const main = document.getElementById('app-main');
    const footer = document.getElementById('site-footer');
    if (!main) return;

    const { route, params } = parseHash();
    closeMobileDrawer();
    refreshHeader();

    // Configure full-height left sidebar layout when an authorized user is inside #admin
    const activeUser = S().getCurrentUser();
    const isFullAdminLayout = Boolean(route === 'admin' && activeUser && S().canAccessAdminPanel(activeUser));
    document.body.classList.toggle('admin-view-active', isFullAdminLayout);

    updateActiveNav(route);

    const contactEmail = S().getState().publicContactEmail;
    if (contactEmail) {
      const footerMail = document.querySelector('.site-footer a[href^="mailto:"]');
      if (footerMail) {
        footerMail.setAttribute('href', `mailto:${contactEmail}`);
        footerMail.textContent = contactEmail;
      }
    }

    // Configure footer: static on Home, hidden in Admin, collapsible curved drawer elsewhere
    configureFooterForRoute(route);
    if (route !== 'agendar' && global.EAM_BOOKING && global.EAM_BOOKING.clearConfirmed) {
      global.EAM_BOOKING.clearConfirmed();
    }

    switch (route) {
      case 'catalogo':
        global.EAM_CATALOG.render(main, params);
        break;
      case 'empresas':
        global.EAM_CORPORATE.render(main);
        break;
      case 'agendar':
        global.EAM_BOOKING.render(main, params);
        break;
      case 'mis-citas':
        global.EAM_BOOKING.renderMyAppointments(main);
        break;
      case 'blog':
        global.EAM_BLOG.render(main);
        break;
      case 'sucursales':
        global.EAM_HOME.render(main, true);
        initAppleScrollReveals(main);
        return; // skip scroll-to-top so it scrolls smoothly to branches
      case 'login':
        global.EAM_AUTH.renderLogin(main);
        break;
      case 'registro':
        global.EAM_AUTH.renderRegister(main);
        break;
      case 'admin':
        global.EAM_ADMIN.render(main);
        break;
      case 'inicio':
      default:
        global.EAM_HOME.render(main, false);
        break;
    }

    global.scrollTo({ top: 0, behavior: 'instant' });
    syncHeaderScrollState(true);
    syncMobileFooterReveal();
    initAppleScrollReveals(main);
  }

  function init() {
    const toggle = document.getElementById('mobile-menu-toggle');
    const drawer = document.getElementById('mobile-nav-drawer');
    if (toggle && drawer) {
      toggle.addEventListener('click', () => {
        const isHidden = drawer.hidden;
        drawer.hidden = !isHidden;
        toggle.setAttribute('aria-expanded', String(isHidden));
      });
    }

    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        U().closeModal();
        const footer = document.getElementById('site-footer');
        if (footer) footer.classList.remove('is-open');
        const socialHub = document.getElementById('social-hub');
        const socialToggle = document.getElementById('social-hub-toggle');
        const socialTray = document.getElementById('social-bubble-tray');
        if (socialHub && socialHub.classList.contains('is-open')) {
          socialHub.classList.remove('is-open', 'is-popping');
          if (socialToggle) socialToggle.setAttribute('aria-expanded', 'false');
          if (socialTray) socialTray.setAttribute('aria-hidden', 'true');
        }
      }
    });

    initHeaderScrollDetach();
    initNavIsland();
    initFooterDrawer();

    const socialHub = document.getElementById('social-hub');
    const socialToggle = document.getElementById('social-hub-toggle');
    const socialTray = document.getElementById('social-bubble-tray');
    if (socialHub && socialToggle && socialTray) {
      const setSocialOpen = (open) => {
        socialHub.classList.toggle('is-open', open);
        socialToggle.setAttribute('aria-expanded', String(open));
        socialTray.setAttribute('aria-hidden', String(!open));
        if (open) {
          socialHub.classList.remove('is-popping');
          void socialHub.offsetWidth;
          socialHub.classList.add('is-popping');
        } else {
          socialHub.classList.remove('is-popping');
        }
      };

      socialToggle.addEventListener('click', (e) => {
        e.stopPropagation();
        setSocialOpen(!socialHub.classList.contains('is-open'));
      });

      socialTray.querySelectorAll('a').forEach((link) => {
        link.addEventListener('click', () => setSocialOpen(false));
      });

      document.addEventListener('click', (e) => {
        if (socialHub.classList.contains('is-open') && !socialHub.contains(e.target)) {
          setSocialOpen(false);
        }
      });
    }

    const scrollTopBtn = document.getElementById('scroll-top-btn');
    if (scrollTopBtn) {
      const updateScrollTopVisibility = () => {
        scrollTopBtn.classList.toggle('visible', global.scrollY > 240);
      };
      global.addEventListener('scroll', updateScrollTopVisibility, { passive: true });
      scrollTopBtn.addEventListener('click', () => {
        global.scrollTo({ top: 0, behavior: 'smooth' });
      });
      updateScrollTopVisibility();
    }

    global.addEventListener('hashchange', renderRoute);
    renderRoute();

    if (S().syncFromApi) {
      S().syncFromApi().then((synced) => {
        if (synced) renderRoute();
      });
    }
  }

  global.EAM_APP = {
    refreshHeader,
    renderRoute
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})(window);
