/* ==========================================================================
   ÓPTICAS EAM | Initial Seed Data (Catalog, Branches, Professionals, CMS)
   ========================================================================== */

(function (global) {
  'use strict';

  const COLOR_MAP = {
    'Carey Havana': { hex: '#6E472B', pattern: 'radial-gradient(circle at 30% 30%, #B67D4B, #4A2C16)' },
    'Negro Mate': { hex: '#1B1A18' },
    'Cristal Champagne': { hex: '#E6DCCD' },
    'Dorado Cepillado': { hex: '#C7A972' },
    'Carey Miel': { hex: '#A96F37', pattern: 'radial-gradient(circle at 35% 35%, #DFA45B, #7D491F)' },
    'Verde Oliva': { hex: '#4B5E4A' },
    'Azul Noche': { hex: '#233246' },
    'Plata Titanio': { hex: '#B4B7BC' },
    'Transparente': { hex: '#EEF2F5' }
  };

  function getUpcomingWeekDates() {
    const now = new Date();
    const day = now.getDay(); // 0=Sun, 1=Mon
    const diffToNextMon = day === 0 ? 1 : (8 - day);
    const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToNextMon);
    const dayNames = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
    const result = [];
    for (let i = 0; i < 6; i++) {
      const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
      const iso = d.toISOString().slice(0, 10);
      const label = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
      result.push({ iso, dayName: dayNames[i], shortDate: label });
    }
    return result;
  }

  const STANDARD_SLOTS = [
    '09:30', '10:15', '11:00', '11:45', '12:30',
    '14:30', '15:15', '16:00', '16:45', '17:30', '18:15'
  ];

  function buildInitialSchedules() {
    const days = getUpcomingWeekDates();
    const branches = ['balmaceda', 'concha-3930', 'san-bernardo', 'concha-648'];
    const schedules = {};
    branches.forEach((bId, bIdx) => {
      schedules[bId] = {};
      days.forEach((d, dIdx) => {
        if (dIdx === 5) {
          // Saturday morning only
          schedules[bId][d.iso] = ['10:15', '11:00', '11:45', '12:30'];
        } else {
          // Slightly varied realistic availability per branch
          schedules[bId][d.iso] = STANDARD_SLOTS.filter((_, idx) => (idx + bIdx + dIdx) % 5 !== 0);
        }
      });
    });
    return schedules;
  }

  function buildInitialProfessionals(days) {
    const fullDay = ['09:30', '10:15', '11:00', '11:45', '12:30', '14:30', '15:15', '16:00', '16:45', '17:30'];
    const morning = ['09:30', '10:15', '11:00', '11:45', '12:30'];
    const afternoon = ['14:30', '15:15', '16:00', '16:45', '17:30', '18:15'];
    const satMorning = ['10:15', '11:00', '11:45', '12:30'];

    const mapDays = (plan) => {
      const obj = {};
      days.forEach((d, idx) => {
        obj[d.iso] = plan[idx] || { branchId: '', slots: [] };
      });
      return obj;
    };

    return [
      {
        id: 'prof-1',
        name: 'TMO Elena Paredes',
        specialty: 'Optometría Clínica y Contactología',
        email: 'eparedes@opticaeam.cl',
        phone: '+56 9 8421 0101',
        active: true,
        weeklySchedule: mapDays([
          { branchId: 'balmaceda', slots: [...fullDay] },
          { branchId: 'balmaceda', slots: [...fullDay] },
          { branchId: 'concha-3930', slots: [...fullDay] },
          { branchId: 'san-bernardo', slots: [...fullDay] },
          { branchId: 'balmaceda', slots: [...morning, '14:30', '15:15', '16:00'] },
          { branchId: 'balmaceda', slots: [...satMorning] }
        ])
      },
      {
        id: 'prof-2',
        name: 'TMO Diego Contreras',
        specialty: 'Optometría Clínica y Evaluación Visual',
        email: 'dcontreras@opticaeam.cl',
        phone: '+56 9 8421 0102',
        active: true,
        weeklySchedule: mapDays([
          { branchId: 'concha-3930', slots: [...fullDay] },
          { branchId: 'san-bernardo', slots: [...fullDay] },
          { branchId: 'concha-648', slots: [...fullDay] },
          { branchId: 'concha-3930', slots: [...afternoon] },
          { branchId: 'san-bernardo', slots: [...fullDay] },
          { branchId: 'concha-3930', slots: [...satMorning] }
        ])
      },
      {
        id: 'prof-3',
        name: 'Opt. Camila Riquelme',
        specialty: 'Optometría, Multifocales y Control Visual',
        email: 'criquelme@opticaeam.cl',
        phone: '+56 9 8421 0103',
        active: true,
        weeklySchedule: mapDays([
          { branchId: 'concha-648', slots: [...fullDay] },
          { branchId: 'concha-648', slots: [...morning, '14:30', '15:15'] },
          { branchId: 'san-bernardo', slots: [...fullDay] },
          { branchId: 'concha-648', slots: [...fullDay] },
          { branchId: 'concha-3930', slots: [...fullDay] },
          { branchId: 'concha-648', slots: [...satMorning] }
        ])
      }
    ];
  }

  const upcomingDays = getUpcomingWeekDates();

  const SEED = {
    brand: {
      name: 'ÓPTICAS EAM',
      rut: '76.974.865-2',
      whatsappNumber: '56984210090',
      adminEmail: 'sebaxchelo@gmail.com'
    },

    colorMap: COLOR_MAP,
    standardSlots: STANDARD_SLOTS,
    upcomingDays: upcomingDays,
    professionals: buildInitialProfessionals(upcomingDays),

    appointmentTypes: [
      { id: 'evaluacion-visual', name: 'Evaluación Visual / Receta', duration: '35 min', desc: 'Examen optométrico completo y actualización de graduación.' },
      { id: 'control-contacto', name: 'Control de Lentes de Contacto', duration: '25 min', desc: 'Revisión de confort, lágrima y ajuste post-adaptación.' },
      { id: 'retiro-ajuste', name: 'Retiro y Ajuste Anatómico', duration: '15 min', desc: 'Entrega calibrada en caliente y verificación de centros ópticos.' }
    ],

    branches: [
      {
        id: 'balmaceda',
        name: 'Sucursal Puente Alto Balmaceda',
        city: 'Puente Alto · RM',
        address: 'Balmaceda 28, 8180919 Puente Alto, Región Metropolitana',
        hours: 'Lun a Vie 09:30 a 19:00 · Sáb 10:00 a 14:00',
        phone: '+56 9 8421 0090',
        whatsapp: '56984210090',
        managerEmail: 'balmaceda@opticaeam.cl',
        mapEmbed: 'https://maps.google.com/maps?q=Balmaceda+28,+8180919+Puente+Alto,+Regi%C3%B3n+Metropolitana,+Chile&t=&z=16&ie=UTF8&iwloc=&output=embed',
        mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Balmaceda+28,+8180919+Puente+Alto,+Regi%C3%B3n+Metropolitana,+Chile'
      },
      {
        id: 'concha-3930',
        name: 'Sucursal Puente Alto Elisa Correa',
        city: 'Puente Alto · RM',
        address: 'Av. Concha y Toro 3930, 8150215 Puente Alto, Región Metropolitana',
        hours: 'Lun a Vie 09:30 a 19:00 · Sáb 10:00 a 14:00',
        phone: '+56 9 8421 0091',
        whatsapp: '56984210090',
        managerEmail: 'elisacorrea@opticaeam.cl',
        mapEmbed: 'https://maps.google.com/maps?q=Av.+Concha+y+Toro+3930,+8150215+Puente+Alto,+Regi%C3%B3n+Metropolitana,+Chile&t=&z=16&ie=UTF8&iwloc=&output=embed',
        mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Av.+Concha+y+Toro+3930,+8150215+Puente+Alto,+Regi%C3%B3n+Metropolitana,+Chile'
      },
      {
        id: 'san-bernardo',
        name: 'Sucursal San Bernardo Arturo Prat',
        city: 'San Bernardo · RM',
        address: 'Arturo Prat 413, 8071095 San Bernardo, Región Metropolitana',
        hours: 'Lun a Vie 09:30 a 19:00 · Sáb 10:00 a 14:00',
        phone: '+56 9 8421 0092',
        whatsapp: '56984210090',
        managerEmail: 'sanbernardo@opticaeam.cl',
        mapEmbed: 'https://maps.google.com/maps?q=Arturo+Prat+413,+8071095+San+Bernardo,+Regi%C3%B3n+Metropolitana,+Chile&t=&z=16&ie=UTF8&iwloc=&output=embed',
        mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Arturo+Prat+413,+8071095+San+Bernardo,+Regi%C3%B3n+Metropolitana,+Chile'
      },
      {
        id: 'concha-648',
        name: 'Sucursal Puente Alto Lustrin',
        city: 'Puente Alto · RM',
        address: 'Av. Concha y Toro 648, Paradero 39, 8150215 Puente Alto, Región Metropolitana',
        hours: 'Lun a Vie 09:30 a 19:00 · Sáb 10:00 a 14:00',
        phone: '+56 9 8421 0093',
        whatsapp: '56984210090',
        managerEmail: 'lustrin@opticaeam.cl',
        mapEmbed: 'https://maps.google.com/maps?q=Av.+Concha+y+Toro+648,+8150215+Puente+Alto,+Regi%C3%B3n+Metropolitana,+Chile&t=&z=16&ie=UTF8&iwloc=&output=embed',
        mapsUrl: 'https://www.google.com/maps/search/?api=1&query=Av.+Concha+y+Toro+648,+8150215+Puente+Alto,+Regi%C3%B3n+Metropolitana,+Chile'
      }
    ],

    products: [],

    users: [
      {
        id: 'u-admin',
        name: 'Administrador Ópticas EAM',
        rut: '76.974.865-2',
        email: 'sebaxchelo@gmail.com',
        password: 'AdminEAM2026!',
        phone: '+56 9 8421 0090',
        role: 'admin',
        branchId: null
      },
      {
        id: 'u-br-balm',
        name: 'Sucursal Puente Alto Balmaceda',
        rut: '11.111.111-1',
        email: 'balmaceda@opticaeam.cl',
        password: 'LocalEAM2026!',
        phone: '+56 9 8421 0090',
        role: 'branch',
        branchId: 'balmaceda'
      },
      {
        id: 'u-br-c3930',
        name: 'Sucursal Puente Alto Elisa Correa',
        rut: '22.222.222-2',
        email: 'elisacorrea@opticaeam.cl',
        password: 'LocalEAM2026!',
        phone: '+56 9 8421 0091',
        role: 'branch',
        branchId: 'concha-3930'
      },
      {
        id: 'u-br-sb',
        name: 'Sucursal San Bernardo Arturo Prat',
        rut: '15.555.555-6',
        email: 'sanbernardo@opticaeam.cl',
        password: 'LocalEAM2026!',
        phone: '+56 9 8421 0092',
        role: 'branch',
        branchId: 'san-bernardo'
      },
      {
        id: 'u-br-c648',
        name: 'Sucursal Puente Alto Lustrin',
        rut: '16.666.666-K',
        email: 'lustrin@opticaeam.cl',
        password: 'LocalEAM2026!',
        phone: '+56 9 8421 0093',
        role: 'branch',
        branchId: 'concha-648'
      },
      {
        id: 'u-cust-demo',
        name: 'Sofía Valenzuela',
        rut: '18.456.789-K',
        email: 'paciente@demo.cl',
        password: 'Paciente2026!',
        phone: '+56 9 9123 4567',
        role: 'customer',
        branchId: null
      }
    ],

    schedules: buildInitialSchedules(),

    appointments: [
      {
        id: 'apt-1001',
        branchId: 'balmaceda',
        professionalId: 'prof-1',
        professionalName: 'TMO Elena Paredes',
        serviceId: 'evaluacion-visual',
        serviceName: 'Evaluación Visual / Receta',
        date: upcomingDays[0].iso,
        time: '10:15',
        patientName: 'Sofía Valenzuela',
        patientRut: '18.456.789-K',
        patientEmail: 'paciente@demo.cl',
        patientPhone: '+56 9 9123 4567',
        notes: 'Renovación de receta para trabajo en computador.',
        status: 'confirmada',
        createdAt: '2026-12-04T15:20:00Z'
      },
      {
        id: 'apt-1002',
        branchId: 'san-bernardo',
        professionalId: 'prof-2',
        professionalName: 'TMO Diego Contreras',
        serviceId: 'control-contacto',
        serviceName: 'Control de Lentes de Contacto',
        date: upcomingDays[1].iso,
        time: '11:45',
        patientName: 'Matías Rojas',
        patientRut: '17.234.561-K',
        patientEmail: 'matias.rojas@correo.cl',
        patientPhone: '+56 9 7732 1098',
        notes: 'Control anual de lentes de contacto mensuales.',
        status: 'confirmada',
        createdAt: '2026-12-05T11:10:00Z'
      }
    ],

    reviews: [
      {
        id: 'rev-1',
        author: 'Camila Herrera',
        branch: 'Sucursal Puente Alto Balmaceda',
        rating: 5,
        date: 'Hace 2 semanas',
        source: 'Google Business Profile',
        text: 'Me encantó la variedad de armazones y el trato del equipo. Me ayudaron con la talla exacta para mi rostro y en pocos días tenía mis lentes listos.',
        visible: true,
        featured: true
      },
      {
        id: 'rev-2',
        author: 'Rodrigo Alarcón',
        branch: 'Sucursal San Bernardo Arturo Prat',
        rating: 5,
        date: 'Hace 1 mes',
        source: 'Google Business Profile',
        text: 'Excelente atención en el control visual y los lentes de contacto de hidrogel de silicona que me recomendaron son súper cómodos para todo el día.',
        visible: true,
        featured: true
      },
      {
        id: 'rev-3',
        author: 'Fernanda Soto · RR.HH.',
        branch: 'Operativo Empresarial',
        rating: 5,
        date: 'Hace 3 semanas',
        source: 'Google Business Profile',
        text: 'Realizamos un operativo oftalmológico en nuestra oficina para 65 colaboradores. Organización impecable, equipos modernos y excelente catálogo de armazones.',
        visible: true,
        featured: true
      },
      {
        id: 'rev-4',
        author: 'Javier Morales',
        branch: 'Sucursal Puente Alto Lustrin',
        rating: 5,
        date: 'Hace 2 meses',
        source: 'Google Business Profile',
        text: 'Muy buena atención y rapidez al agendar la hora online. Los lentes de sol polarizados tienen excelente terminación.',
        visible: true,
        featured: false
      }
    ],

    blogArticles: [
      {
        id: 'art-1',
        title: 'Cómo elegir el calibre y puente ideal según la proporción de tu rostro',
        category: 'Diseño & Estilo',
        readTime: '4 min',
        author: 'Equipo Clínico EAM',
        date: '28 Nov 2026',
        image: '',
        status: 'published',
        excerpt: 'Descubre qué significan los tres números grabados en la varilla de tus lentes (ej. 49 □ 21 - 145) y cómo garantizan confort todo el día.',
        content: 'Cada armazón de precisión incluye tres medidas técnicas: el ancho del aro (calibre), el ancho del puente nasal y el largo de la varilla. Elegir un calibre acorde a tu distancia interpupilar no solo armoniza tus rasgos, sino que reduce el espesor en los bordes de los cristales y evita marcas en el puente nasal.'
      },
      {
        id: 'art-2',
        title: 'Lentes de contacto diarios vs. mensuales: cuál conviene según tu rutina',
        category: 'Contactología',
        readTime: '5 min',
        author: 'TMO Elena Paredes · Revisión Clínica',
        date: '14 Nov 2026',
        image: '',
        status: 'published',
        excerpt: 'Comparamos oxigenación, higiene, comodidad en jornadas largas y mantenimiento para elegir el reemplazo adecuado.',
        content: 'Los lentes de contacto de hidrogel de silicona ofrecen una alta transmisión de oxígeno que mantiene el ojo saludable durante toda la jornada. Elegir entre reemplazo diario o mensual depende de la frecuencia de uso, la sensibilidad ocular y el tiempo dedicado a la rutina de limpieza.'
      },
      {
        id: 'art-3',
        title: 'Fatiga visual digital en oficinas: por qué los operativos empresariales reducen el ausentismo',
        category: 'Salud Ocupacional',
        readTime: '5 min',
        author: 'Unidad Operativos EAM',
        date: '02 Nov 2026',
        image: '',
        status: 'published',
        excerpt: 'Más del 60% de los colaboradores frente a pantallas presenta síntomas no diagnosticados de fatiga acomodativa o astigmatismo leve.',
        content: 'Un operativo oftalmológico anual en terreno permite detectar defectos refractivos subclínicos, orientar sobre ergonomía visual y facilitar el acceso oportuno a lentes ópticos con filtro antirreflejo de alta transmisión.'
      },
      {
        id: 'art-4',
        title: 'Protección solar UV400 y polarizado: diferencias reales en conducción y montaña',
        category: 'Óptica Solar',
        readTime: '4 min',
        author: 'Borrador asistido · Pendiente Revisión Clínica',
        date: '05 Dic 2026',
        image: '',
        status: 'clinical_review',
        excerpt: 'Artículo en revisión por el equipo clínico antes de su publicación quincenal sobre filtros categoría 3 y polarización.',
        content: 'Pendiente validación clínica final sobre porcentajes de transmisión luminosa y contraindicaciones en pantallas LCD de cabina.'
      }
    ],

    leads: [
      {
        id: 'lead-1',
        type: 'operativo-empresa',
        name: 'Carolina Méndez',
        company: 'Estudio Jurídico Pacífico',
        email: 'cmendez@ejpacifico.cl',
        phone: '+56 9 8821 4409',
        employees: '45 - 80 colaboradores',
        city: 'Puente Alto, RM',
        message: 'Interesados en coordinar un operativo oftalmológico en enero para nuestras oficinas centrales.',
        status: 'pendiente',
        createdAt: '2026-12-04T18:30:00Z'
      }
    ]
  };

  global.EAM_SEED = SEED;
})(window);
