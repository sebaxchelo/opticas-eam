/* ==========================================================================
   ÓPTICAS EAM | Application Store (PostgreSQL REST API + Local Fallback)
   ========================================================================== */

(function (global) {
  'use strict';

  const STORAGE_KEY = 'optica_eam_store_v8';
  const TOKEN_KEY = 'optica_eam_jwt';
  const ADMIN_EMAIL = 'sebaxchelo@gmail.com';
  const API_BASE = '/api';

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function getToken() {
    try {
      return localStorage.getItem(TOKEN_KEY) || '';
    } catch (_e) {
      return '';
    }
  }

  function setToken(token) {
    try {
      if (token) localStorage.setItem(TOKEN_KEY, token);
      else localStorage.removeItem(TOKEN_KEY);
    } catch (_e) { /* ignore */ }
  }

  async function apiFetch(endpoint, options = {}) {
    const token = getToken();
    const headers = {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    };
    if (token) headers.Authorization = `Bearer ${token}`;

    const res = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers
    });
    const data = await res.json().catch(() => ({}));
    return { status: res.status, ok: res.ok && data.ok !== false, data };
  }

  function syncProfessionalDates(professionals, seedDays) {
    return (professionals || []).map((prof) => {
      const nextSched = { ...(prof.weeklySchedule || {}) };
      seedDays.forEach((d) => {
        if (!nextSched[d.iso]) {
          nextSched[d.iso] = { branchId: '', slots: [] };
        }
      });
      return { ...prof, weeklySchedule: nextSched };
    });
  }

  function loadInitialState() {
    const seedDays = global.EAM_SEED.upcomingDays;
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (!parsed.users || !parsed.users.some((u) => u.email.toLowerCase() === ADMIN_EMAIL)) {
          parsed.users = deepClone(global.EAM_SEED.users);
        } else {
          const adminUser = parsed.users.find((u) => u.email.toLowerCase() === ADMIN_EMAIL);
          if (adminUser) adminUser.rut = '76.974.865-2';
        }
        parsed.upcomingDays = deepClone(seedDays);
        if (!parsed.schedules) {
          parsed.schedules = deepClone(global.EAM_SEED.schedules);
        } else {
          Object.keys(global.EAM_SEED.schedules).forEach((bId) => {
            if (!parsed.schedules[bId]) parsed.schedules[bId] = {};
            seedDays.forEach((d) => {
              if (!Array.isArray(parsed.schedules[bId][d.iso])) {
                parsed.schedules[bId][d.iso] = deepClone(global.EAM_SEED.schedules[bId][d.iso] || []);
              }
            });
          });
        }
        if (!Array.isArray(parsed.professionals)) {
          parsed.professionals = deepClone(global.EAM_SEED.professionals);
        } else {
          parsed.professionals = syncProfessionalDates(parsed.professionals, seedDays);
        }
        return parsed;
      }
    } catch (e) {
      console.warn('No se pudo cargar estado previo, usando datos iniciales.', e);
    }

    return {
      products: deepClone(global.EAM_SEED.products),
      branches: deepClone(global.EAM_SEED.branches),
      professionals: deepClone(global.EAM_SEED.professionals),
      users: deepClone(global.EAM_SEED.users),
      schedules: deepClone(global.EAM_SEED.schedules),
      appointments: deepClone(global.EAM_SEED.appointments),
      reviews: deepClone(global.EAM_SEED.reviews),
      blogArticles: deepClone(global.EAM_SEED.blogArticles),
      leads: deepClone(global.EAM_SEED.leads),
      upcomingDays: deepClone(seedDays),
      integrations: null,
      publicContactEmail: ADMIN_EMAIL,
      currentUserId: null,
      currentUserObj: null,
      authRedirectContext: null
    };
  }

  let state = loadInitialState();

  const apiStatus = {
    checked: false,
    serverReachable: false,
    connected: false,
    database: 'opticas_eam',
    error: null
  };

  function persist() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      console.warn('Error guardando cache local:', e);
    }
  }

  function reportBgError(err) {
    console.error('[Error sincronizando con PostgreSQL]', err);
    if (global.EAM_UTILS) {
      global.EAM_UTILS.toast('No se pudo guardar en PostgreSQL: ' + (err.message || 'verifica conexion'), 'danger');
    }
  }

  const Store = {
    ADMIN_EMAIL,

    getState() {
      return state;
    },

    getApiStatus() {
      return apiStatus;
    },

    /* Hydrates full application state from Express + PostgreSQL */
    async syncFromApi() {
      if (global.location.protocol === 'file:') {
        apiStatus.checked = true;
        apiStatus.serverReachable = false;
        apiStatus.connected = false;
        apiStatus.error = 'Abierto como archivo local. Inicia el servidor Node (npm start en backend/).';
        return false;
      }

      try {
        const health = await apiFetch('/health', { method: 'GET' });
        apiStatus.checked = true;
        apiStatus.serverReachable = true;
        apiStatus.database = (health.data && health.data.database) || 'opticas_eam';

        if (!health.data || !health.data.dbConnected) {
          apiStatus.connected = false;
          apiStatus.error = (health.data && health.data.error) || 'PostgreSQL no conectado. Revisa backend/.env';
          return false;
        }

        const boot = await apiFetch('/bootstrap', { method: 'GET' });
        if (!boot.ok) {
          apiStatus.connected = false;
          apiStatus.error = (boot.data && boot.data.error) || 'Error cargando datos de PostgreSQL';
          return false;
        }

        const d = boot.data;
        state.upcomingDays = d.upcomingDays || state.upcomingDays;
        state.branches = d.branches || state.branches;
        state.products = d.products || [];
        state.professionals = syncProfessionalDates(d.professionals || [], state.upcomingDays);
        state.schedules = d.schedules || state.schedules;
        state.appointments = d.appointments || [];
        state.reviews = d.reviews || [];
        state.blogArticles = d.blogArticles || [];
        state.leads = d.leads || [];
        state.integrations = d.integrations || null;
        if (d.publicContactEmail) state.publicContactEmail = d.publicContactEmail;
        if (Array.isArray(d.users) && d.users.length) {
          state.users = d.users;
        }

        if (d.currentUser) {
          state.currentUserObj = d.currentUser;
          state.currentUserId = d.currentUser.id;
        } else if (getToken()) {
          setToken('');
          state.currentUserObj = null;
          state.currentUserId = null;
        }

        apiStatus.connected = true;
        apiStatus.error = null;
        persist();
        return true;
      } catch (_err) {
        apiStatus.checked = true;
        apiStatus.serverReachable = false;
        apiStatus.connected = false;
        apiStatus.error = 'Servidor backend no detectado. Ejecuta npm start en la carpeta backend.';
        return false;
      }
    },

    async resetDemoData() {
      if (apiStatus.connected) {
        const res = await apiFetch('/admin/reset', { method: 'POST' });
        if (res.ok) {
          await this.syncFromApi();
          return;
        }
      }
      localStorage.removeItem(STORAGE_KEY);
      state = loadInitialState();
      persist();
    },

    async sendTestEmailNotification() {
      const res = await apiFetch('/integrations/test-email', { method: 'POST' });
      return { ok: res.ok, ...(res.data || {}) };
    },

    async updateEmailSettings({ notifyEmail, gmailUser, gmailAppPassword }) {
      const res = await apiFetch('/integrations/email-config', {
        method: 'PUT',
        body: JSON.stringify({ notifyEmail, gmailUser, gmailAppPassword })
      });
      if (res.ok) {
        await this.syncFromApi();
      }
      return { ok: res.ok, ...(res.data || {}) };
    },

    async syncGoogleNews(customQuery) {
      const res = await apiFetch('/blog/sync-google-news', {
        method: 'POST',
        body: JSON.stringify({ query: customQuery || '' })
      });
      if (res.ok) {
        await this.syncFromApi();
      }
      return { ok: res.ok, ...(res.data || {}) };
    },

    async disconnectGoogleCalendar() {
      const res = await apiFetch('/google/disconnect', { method: 'POST' });
      if (res.ok) await this.syncFromApi();
      return res.ok;
    },

    /* ---------------- Auth & RBAC ---------------- */
    getCurrentUser() {
      if (state.currentUserObj && state.currentUserObj.id === state.currentUserId) {
        return state.currentUserObj;
      }
      if (!state.currentUserId) return null;
      return state.users.find((u) => u.id === state.currentUserId) || null;
    },

    isAdmin(user = this.getCurrentUser()) {
      return Boolean(user && (user.role === 'admin' || user.email.toLowerCase() === ADMIN_EMAIL));
    },

    isBranchManager(user = this.getCurrentUser()) {
      return Boolean(user && user.role === 'branch' && user.branchId);
    },

    canAccessAdminPanel(user = this.getCurrentUser()) {
      return this.isAdmin(user) || this.isBranchManager(user);
    },

    setAuthRedirectContext(ctx) {
      state.authRedirectContext = ctx;
      persist();
    },

    consumeAuthRedirectContext() {
      const ctx = state.authRedirectContext;
      state.authRedirectContext = null;
      persist();
      return ctx;
    },

    async login(identifier, password) {
      const raw = (identifier || '').trim();
      if (!apiStatus.checked) {
        await this.syncFromApi();
      }

      if (apiStatus.connected) {
        const res = await apiFetch('/auth/login', {
          method: 'POST',
          body: JSON.stringify({ identifier: raw, password })
        });
        if (!res.ok || !res.data.ok) {
          return {
            ok: false,
            reason: (res.data && res.data.reason) || 'wrong_password',
            identifier: raw
          };
        }
        setToken(res.data.token);
        state.currentUserObj = res.data.user;
        state.currentUserId = res.data.user.id;
        await this.syncFromApi();
        return { ok: true, user: res.data.user };
      }

      // Local fallback when backend is offline
      const lower = raw.toLowerCase();
      const normRut = raw.replace(/[^0-9kK]/g, '').toUpperCase();
      const user = state.users.find((u) => {
        if (u.email && u.email.toLowerCase() === lower) return true;
        if (normRut && u.rut) return u.rut.replace(/[^0-9kK]/g, '').toUpperCase() === normRut;
        return false;
      });
      if (!user) return { ok: false, reason: 'not_found', identifier: raw };
      if (user.password !== password) return { ok: false, reason: 'wrong_password' };
      state.currentUserId = user.id;
      state.currentUserObj = user;
      persist();
      return { ok: true, user };
    },

    async register({ name, rut, email, phone, password }) {
      const cleanEmail = (email || '').trim().toLowerCase();
      const cleanRut = global.EAM_UTILS.formatRut(rut || '');
      if (!apiStatus.checked) {
        await this.syncFromApi();
      }

      if (apiStatus.connected) {
        const res = await apiFetch('/auth/register', {
          method: 'POST',
          body: JSON.stringify({ name, rut: cleanRut, email: cleanEmail, phone, password })
        });
        if (!res.ok || !res.data.ok) {
          return { ok: false, reason: (res.data && res.data.reason) || 'already_exists' };
        }
        setToken(res.data.token);
        state.currentUserObj = res.data.user;
        state.currentUserId = res.data.user.id;
        await this.syncFromApi();
        return { ok: true, user: res.data.user };
      }

      const normRut = cleanRut.replace(/[^0-9kK]/g, '').toUpperCase();
      const exists = state.users.some((u) => {
        if (u.email && u.email.toLowerCase() === cleanEmail) return true;
        if (normRut && u.rut && u.rut.replace(/[^0-9kK]/g, '').toUpperCase() === normRut) return true;
        return false;
      });
      if (exists) return { ok: false, reason: 'already_exists' };

      const role = cleanEmail === ADMIN_EMAIL ? 'admin' : 'customer';
      const newUser = {
        id: 'u-' + Date.now(),
        name: name.trim(),
        rut: cleanRut,
        email: cleanEmail,
        phone: (phone || '').trim(),
        password,
        role,
        branchId: null
      };
      state.users.push(newUser);
      state.currentUserId = newUser.id;
      state.currentUserObj = newUser;
      persist();
      return { ok: true, user: newUser };
    },

    logout() {
      setToken('');
      state.currentUserId = null;
      state.currentUserObj = null;
      persist();
    },

    /* ---------------- Catalog CRUD (RF-04) ---------------- */
    getPublicProducts() {
      return state.products.filter((p) => p.visible !== false);
    },

    getProductById(id) {
      return state.products.find((p) => p.id === id) || null;
    },

    saveProduct(productData) {
      let saved;
      if (productData.id) {
        const idx = state.products.findIndex((p) => p.id === productData.id);
        if (idx !== -1) {
          state.products[idx] = { ...state.products[idx], ...productData };
          saved = state.products[idx];
        }
      }
      if (!saved) {
        saved = {
          ...productData,
          id: productData.id || ('p-' + Date.now()),
          visible: productData.visible !== false
        };
        state.products.unshift(saved);
      }
      persist();

      if (apiStatus.connected) {
        apiFetch('/products', { method: 'POST', body: JSON.stringify(saved) })
          .then((res) => { if (!res.ok) throw new Error(res.data.error || 'Error SQL'); })
          .catch(reportBgError);
      }
      return saved;
    },

    toggleProductVisibility(id) {
      const p = state.products.find((item) => item.id === id);
      if (!p) return;
      p.visible = !p.visible;
      persist();

      if (apiStatus.connected) {
        apiFetch(`/products/${encodeURIComponent(id)}/visibility`, { method: 'PATCH' })
          .then((res) => { if (!res.ok) throw new Error(res.data.error); })
          .catch(reportBgError);
      }
    },

    deleteProduct(id) {
      state.products = state.products.filter((item) => item.id !== id);
      persist();

      if (apiStatus.connected) {
        apiFetch(`/products/${encodeURIComponent(id)}`, { method: 'DELETE' })
          .then((res) => { if (!res.ok) throw new Error(res.data.error); })
          .catch(reportBgError);
      }
    },

    /* ---------------- Professionals & Per-Professional Schedules ---------------- */
    getProfessionals(onlyActive = false) {
      const list = state.professionals || [];
      return onlyActive ? list.filter((p) => p.active !== false) : list;
    },

    getProfessionalById(id) {
      return (state.professionals || []).find((p) => p.id === id) || null;
    },

    saveProfessional(profData) {
      let saved;
      if (profData.id) {
        const idx = state.professionals.findIndex((p) => p.id === profData.id);
        if (idx !== -1) {
          state.professionals[idx] = { ...state.professionals[idx], ...profData };
          saved = state.professionals[idx];
        }
      }
      if (!saved) {
        const emptySched = {};
        state.upcomingDays.forEach((d) => {
          emptySched[d.iso] = { branchId: '', slots: [] };
        });
        saved = {
          id: 'prof-' + Date.now().toString().slice(-5),
          active: true,
          weeklySchedule: emptySched,
          ...profData
        };
        state.professionals.push(saved);
      }
      persist();

      if (apiStatus.connected) {
        apiFetch('/professionals', { method: 'POST', body: JSON.stringify(saved) })
          .then((res) => { if (!res.ok) throw new Error(res.data.error); })
          .catch(reportBgError);
      }
      return saved;
    },

    toggleProfessionalActive(id) {
      const p = this.getProfessionalById(id);
      if (!p) return;
      p.active = !p.active;
      persist();

      if (apiStatus.connected) {
        apiFetch(`/professionals/${encodeURIComponent(id)}/active`, { method: 'PATCH' })
          .then((res) => { if (!res.ok) throw new Error(res.data.error); })
          .catch(reportBgError);
      }
    },

    deleteProfessional(id) {
      state.professionals = state.professionals.filter((p) => p.id !== id);
      persist();

      if (apiStatus.connected) {
        apiFetch(`/professionals/${encodeURIComponent(id)}`, { method: 'DELETE' })
          .then((res) => { if (!res.ok) throw new Error(res.data.error); })
          .catch(reportBgError);
      }
    },

    syncProfDayToApi(profId, dateIso) {
      if (!apiStatus.connected) return;
      const p = this.getProfessionalById(profId);
      if (!p || !p.weeklySchedule || !p.weeklySchedule[dateIso]) return;
      const entry = p.weeklySchedule[dateIso];
      apiFetch(`/professionals/${encodeURIComponent(profId)}/schedule/${encodeURIComponent(dateIso)}`, {
        method: 'PUT',
        body: JSON.stringify({ branchId: entry.branchId || '', slots: entry.slots || [] })
      })
        .then((res) => { if (!res.ok) throw new Error(res.data.error); })
        .catch(reportBgError);
    },

    setProfessionalDayBranch(profId, dateIso, branchId) {
      const p = this.getProfessionalById(profId);
      if (!p) return;
      if (!p.weeklySchedule) p.weeklySchedule = {};
      const existing = p.weeklySchedule[dateIso] || { branchId: '', slots: [] };
      const nextSlots = branchId
        ? (existing.slots && existing.slots.length ? existing.slots : ['09:30', '10:15', '11:00', '11:45', '12:30', '14:30', '15:15', '16:00'])
        : [];
      p.weeklySchedule[dateIso] = { branchId: branchId || '', slots: nextSlots };
      persist();
      this.syncProfDayToApi(profId, dateIso);
    },

    toggleProfessionalSlot(profId, dateIso, time) {
      const p = this.getProfessionalById(profId);
      if (!p || !p.weeklySchedule || !p.weeklySchedule[dateIso] || !p.weeklySchedule[dateIso].branchId) return;
      const list = p.weeklySchedule[dateIso].slots || [];
      const idx = list.indexOf(time);
      if (idx >= 0) list.splice(idx, 1);
      else {
        list.push(time);
        list.sort();
      }
      p.weeklySchedule[dateIso].slots = list;
      persist();
      this.syncProfDayToApi(profId, dateIso);
    },

    setProfessionalDaySlots(profId, dateIso, slotsArray) {
      const p = this.getProfessionalById(profId);
      if (!p || !p.weeklySchedule || !p.weeklySchedule[dateIso]) return;
      p.weeklySchedule[dateIso].slots = [...slotsArray].sort();
      persist();
      this.syncProfDayToApi(profId, dateIso);
    },

    getProfessionalsAtBranch(branchId, dateIso = null) {
      return this.getProfessionals(true).filter((prof) => {
        const sched = prof.weeklySchedule || {};
        if (dateIso) {
          const dayEntry = sched[dateIso];
          return dayEntry && dayEntry.branchId === branchId && (dayEntry.slots || []).length > 0;
        }
        return Object.values(sched).some((dayEntry) => dayEntry && dayEntry.branchId === branchId && (dayEntry.slots || []).length > 0);
      });
    },

    getAvailableSlotsForBooking(branchId, dateIso, filterProfId = 'all') {
      const activeProfs = this.getProfessionalsAtBranch(branchId, dateIso);
      const bookedApts = state.appointments.filter(
        (a) => a.branchId === branchId && a.date === dateIso && a.status !== 'cancelada'
      );

      const slotMap = {};

      activeProfs.forEach((prof) => {
        if (filterProfId !== 'all' && prof.id !== filterProfId) return;
        const dayEntry = (prof.weeklySchedule || {})[dateIso];
        if (!dayEntry || dayEntry.branchId !== branchId) return;
        (dayEntry.slots || []).forEach((time) => {
          const isProfBooked = bookedApts.some(
            (a) => a.time === time && (!a.professionalId || a.professionalId === prof.id)
          );
          if (!slotMap[time]) {
            slotMap[time] = { time, providers: [], allBooked: true };
          }
          slotMap[time].providers.push({
            id: prof.id,
            name: prof.name,
            specialty: prof.specialty,
            booked: isProfBooked
          });
          if (!isProfBooked) slotMap[time].allBooked = false;
        });
      });

      if (filterProfId === 'all') {
        const manualSlots = this.getEnabledSlots(branchId, dateIso);
        manualSlots.forEach((time) => {
          if (!slotMap[time]) {
            const isSlotBooked = bookedApts.some((a) => a.time === time);
            slotMap[time] = {
              time,
              providers: [{ id: '', name: 'Equipo Clínico Sucursal', specialty: 'Optometría', booked: isSlotBooked }],
              allBooked: isSlotBooked
            };
          }
        });
      }

      return Object.values(slotMap).sort((a, b) => a.time.localeCompare(b.time));
    },

    /* ---------------- Weekly Schedule & Appointments ---------------- */
    getBranchById(id) {
      return state.branches.find((b) => b.id === id) || state.branches[0];
    },

    getEnabledSlots(branchId, dateIso) {
      const b = state.schedules[branchId] || {};
      return Array.isArray(b[dateIso]) ? b[dateIso] : [];
    },

    getBookedSlots(branchId, dateIso) {
      return state.appointments
        .filter((a) => a.branchId === branchId && a.date === dateIso && a.status !== 'cancelada')
        .map((a) => a.time);
    },

    syncBranchDayToApi(branchId, dateIso) {
      if (!apiStatus.connected) return;
      const slots = this.getEnabledSlots(branchId, dateIso);
      apiFetch(`/schedules/${encodeURIComponent(branchId)}/${encodeURIComponent(dateIso)}`, {
        method: 'PUT',
        body: JSON.stringify({ slots })
      })
        .then((res) => { if (!res.ok) throw new Error(res.data.error); })
        .catch(reportBgError);
    },

    toggleBranchSlot(branchId, dateIso, time) {
      if (!state.schedules[branchId]) state.schedules[branchId] = {};
      if (!Array.isArray(state.schedules[branchId][dateIso])) {
        state.schedules[branchId][dateIso] = [];
      }
      const list = state.schedules[branchId][dateIso];
      const idx = list.indexOf(time);
      if (idx >= 0) list.splice(idx, 1);
      else {
        list.push(time);
        list.sort();
      }
      persist();
      this.syncBranchDayToApi(branchId, dateIso);
    },

    setDaySlots(branchId, dateIso, slotsArray) {
      if (!state.schedules[branchId]) state.schedules[branchId] = {};
      state.schedules[branchId][dateIso] = [...slotsArray].sort();
      persist();
      this.syncBranchDayToApi(branchId, dateIso);
    },

    async bookAppointment({ branchId, professionalId, serviceId, date, time, patientName, patientRut, patientEmail, patientPhone, notes }) {
      const service = global.EAM_SEED.appointmentTypes.find((s) => s.id === serviceId);
      const serviceName = service ? service.name : serviceId;

      if (apiStatus.connected) {
        const res = await apiFetch('/appointments', {
          method: 'POST',
          body: JSON.stringify({
            branchId,
            professionalId,
            serviceId,
            serviceName,
            date,
            time,
            patientName,
            patientRut,
            patientEmail,
            patientPhone,
            notes
          })
        });
        if (!res.ok || !res.data.ok) {
          return { ok: false, reason: (res.data && res.data.reason) || 'slot_taken' };
        }
        state.appointments.unshift(res.data.appointment);
        persist();
        return { ok: true, appointment: res.data.appointment };
      }

      const slotsInfo = this.getAvailableSlotsForBooking(branchId, date, professionalId || 'all');
      const slotEntry = slotsInfo.find((s) => s.time === time);
      if (!slotEntry) return { ok: false, reason: 'slot_disabled' };
      const availableProvider = slotEntry.providers.find((p) => !p.booked);
      if (!availableProvider) return { ok: false, reason: 'slot_taken' };

      const apt = {
        id: 'apt-' + Date.now().toString().slice(-6),
        branchId,
        professionalId: availableProvider.id || '',
        professionalName: availableProvider.name || 'Equipo Clínico Sucursal',
        serviceId,
        serviceName,
        date,
        time,
        patientName: patientName.trim(),
        patientRut: global.EAM_UTILS.formatRut(patientRut || ''),
        patientEmail: patientEmail.trim().toLowerCase(),
        patientPhone: patientPhone.trim(),
        notes: (notes || '').trim(),
        status: 'confirmada',
        createdAt: new Date().toISOString()
      };
      state.appointments.unshift(apt);
      persist();
      return { ok: true, appointment: apt };
    },

    updateAppointmentStatus(id, status) {
      const a = state.appointments.find((item) => item.id === id);
      if (!a) return;
      a.status = status;
      persist();

      if (apiStatus.connected) {
        apiFetch(`/appointments/${encodeURIComponent(id)}/status`, {
          method: 'PATCH',
          body: JSON.stringify({ status })
        })
          .then((res) => { if (!res.ok) throw new Error(res.data.error); })
          .catch(reportBgError);
      }
    },

    /* ---------------- Leads ---------------- */
    addLead(leadData) {
      const entry = {
        id: 'lead-' + Date.now().toString().slice(-5),
        status: 'pendiente',
        createdAt: new Date().toISOString(),
        ...leadData
      };
      state.leads.unshift(entry);
      persist();

      if (apiStatus.connected) {
        apiFetch('/leads', { method: 'POST', body: JSON.stringify(leadData) })
          .then((res) => { if (!res.ok) throw new Error(res.data.error); })
          .catch(reportBgError);
      }
      return entry;
    },

    updateLeadStatus(id, status) {
      const l = state.leads.find((item) => item.id === id);
      if (!l) return;
      l.status = status;
      persist();

      if (apiStatus.connected) {
        apiFetch(`/leads/${encodeURIComponent(id)}/status`, {
          method: 'PATCH',
          body: JSON.stringify({ status })
        })
          .then((res) => { if (!res.ok) throw new Error(res.data.error); })
          .catch(reportBgError);
      }
    },

    /* ---------------- Google Reviews Curation ---------------- */
    toggleReviewVisibility(id) {
      const r = state.reviews.find((item) => item.id === id);
      if (!r) return;
      r.visible = !r.visible;
      persist();

      if (apiStatus.connected) {
        apiFetch(`/reviews/${encodeURIComponent(id)}/visibility`, { method: 'PATCH' })
          .then((res) => { if (!res.ok) throw new Error(res.data.error); })
          .catch(reportBgError);
      }
    },

    addReview({ author, branch, rating, text }) {
      const entry = {
        id: 'rev-' + Date.now().toString().slice(-5),
        author: author.trim(),
        branch: branch || 'Sucursal Puente Alto Balmaceda',
        rating: Number(rating) || 5,
        date: 'Reciente',
        source: 'Google Business Profile',
        text: text.trim(),
        visible: true,
        featured: true
      };
      state.reviews.unshift(entry);
      persist();

      if (apiStatus.connected) {
        apiFetch('/reviews', { method: 'POST', body: JSON.stringify(entry) })
          .then((res) => { if (!res.ok) throw new Error(res.data.error); })
          .catch(reportBgError);
      }
    },

    /* ---------------- Blog Editorial CMS ---------------- */
    getArticleById(id) {
      return state.blogArticles.find((a) => a.id === id) || null;
    },

    saveArticle(article) {
      let saved;
      if (article.id) {
        const idx = state.blogArticles.findIndex((a) => a.id === article.id);
        if (idx !== -1) {
          state.blogArticles[idx] = { ...state.blogArticles[idx], ...article };
          saved = state.blogArticles[idx];
        }
      }
      if (!saved) {
        saved = {
          id: 'art-' + Date.now().toString().slice(-5),
          date: 'Dic 2026',
          readTime: '4 min',
          image: '',
          status: 'draft',
          ...article
        };
        state.blogArticles.unshift(saved);
      }
      persist();

      if (apiStatus.connected) {
        apiFetch('/blog', { method: 'POST', body: JSON.stringify(saved) })
          .then((res) => { if (!res.ok) throw new Error(res.data.error); })
          .catch(reportBgError);
      }
      return saved;
    },

    setArticleStatus(id, status) {
      const a = state.blogArticles.find((item) => item.id === id);
      if (!a) return;
      a.status = status;
      persist();

      if (apiStatus.connected) {
        apiFetch(`/blog/${encodeURIComponent(id)}/status`, {
          method: 'PATCH',
          body: JSON.stringify({ status })
        })
          .then((res) => { if (!res.ok) throw new Error(res.data.error); })
          .catch(reportBgError);
      }
    },

    deleteArticle(id) {
      state.blogArticles = state.blogArticles.filter((item) => item.id !== id);
      persist();

      if (apiStatus.connected) {
        apiFetch(`/blog/${encodeURIComponent(id)}`, { method: 'DELETE' })
          .then((res) => { if (!res.ok) throw new Error(res.data.error); })
          .catch(reportBgError);
      }
    }
  };

  global.EAM_STORE = Store;
})(window);
