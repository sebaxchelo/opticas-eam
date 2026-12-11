'use strict';

const fs = require('fs');
const path = require('path');
const { Client } = require('pg');
const bcrypt = require('bcryptjs');
const { pool, getDbConfig, refreshPoolFromEnv, dbState, normalizeRut } = require('./pool');

function getUpcomingWeekDates() {
  const now = new Date();
  const day = now.getDay();
  const diffToNextMon = day === 0 ? 1 : (8 - day);
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + diffToNextMon);
  const dayNames = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado'];
  const result = [];
  for (let i = 0; i < 6; i++) {
    const d = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
    const iso = d.toISOString().slice(0, 10);
    const shortDate = `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}`;
    result.push({ iso, dayName: dayNames[i], shortDate });
  }
  return result;
}

const STANDARD_SLOTS = [
  '09:30', '10:15', '11:00', '11:45', '12:30',
  '14:30', '15:15', '16:00', '16:45', '17:30', '18:15'
];

async function ensureDatabaseExists() {
  const cfg = getDbConfig();
  const targetDb = cfg.database;
  if (!/^[a-zA-Z0-9_]+$/.test(targetDb)) {
    throw new Error(`Nombre de base de datos invalido: ${targetDb}`);
  }

  const adminClient = new Client({
    host: cfg.host,
    port: cfg.port,
    user: cfg.user,
    password: cfg.password,
    database: 'postgres',
    connectionTimeoutMillis: 5000
  });

  await adminClient.connect();
  try {
    const res = await adminClient.query('SELECT 1 FROM pg_database WHERE datname = $1', [targetDb]);
    if (res.rowCount === 0) {
      await adminClient.query(`CREATE DATABASE ${targetDb}`);
      console.log(`[PostgreSQL] Base de datos "${targetDb}" creada automaticamente.`);
    }
  } finally {
    await adminClient.end();
  }
}

async function seedInitialData(client) {
  const days = getUpcomingWeekDates();

  const branches = [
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
  ];

  for (const b of branches) {
    await client.query(
      `INSERT INTO branches (id, name, city, address, hours, phone, whatsapp, manager_email, map_embed, maps_url)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)
       ON CONFLICT (id) DO UPDATE SET
         name = EXCLUDED.name,
         city = EXCLUDED.city,
         address = EXCLUDED.address,
         hours = EXCLUDED.hours,
         phone = EXCLUDED.phone,
         whatsapp = EXCLUDED.whatsapp,
         manager_email = EXCLUDED.manager_email,
         map_embed = EXCLUDED.map_embed,
         maps_url = EXCLUDED.maps_url`,
      [b.id, b.name, b.city, b.address, b.hours, b.phone, b.whatsapp, b.managerEmail, b.mapEmbed, b.mapsUrl]
    );
  }

  const userCount = await client.query('SELECT COUNT(*)::int AS c FROM users');
  if (userCount.rows[0].c > 0) {
    await client.query(`UPDATE users SET email = 'sebaxchelo@gmail.com' WHERE id = 'u-admin'`);
  }
  if (userCount.rows[0].c === 0) {
    const adminHash = await bcrypt.hash('AdminEAM2026!', 10);
    const branchHash = await bcrypt.hash('LocalEAM2026!', 10);
    const custHash = await bcrypt.hash('Paciente2026!', 10);

    const seedUsers = [
      { id: 'u-admin', name: 'Administrador Ópticas EAM', rut: '76.974.865-2', email: 'sebaxchelo@gmail.com', hash: adminHash, phone: '+56 9 8421 0090', role: 'admin', branchId: null },
      { id: 'u-br-balm', name: 'Sucursal Puente Alto Balmaceda', rut: '11.111.111-1', email: 'balmaceda@opticaeam.cl', hash: branchHash, phone: '+56 9 8421 0090', role: 'branch', branchId: 'balmaceda' },
      { id: 'u-br-c3930', name: 'Sucursal Puente Alto Elisa Correa', rut: '22.222.222-2', email: 'elisacorrea@opticaeam.cl', hash: branchHash, phone: '+56 9 8421 0091', role: 'branch', branchId: 'concha-3930' },
      { id: 'u-br-sb', name: 'Sucursal San Bernardo Arturo Prat', rut: '15.555.555-6', email: 'sanbernardo@opticaeam.cl', hash: branchHash, phone: '+56 9 8421 0092', role: 'branch', branchId: 'san-bernardo' },
      { id: 'u-br-c648', name: 'Sucursal Puente Alto Lustrin', rut: '16.666.666-K', email: 'lustrin@opticaeam.cl', hash: branchHash, phone: '+56 9 8421 0093', role: 'branch', branchId: 'concha-648' },
      { id: 'u-cust-demo', name: 'Sofía Valenzuela', rut: '18.456.789-K', email: 'paciente@demo.cl', hash: custHash, phone: '+56 9 9123 4567', role: 'customer', branchId: null }
    ];

    for (const u of seedUsers) {
      await client.query(
        `INSERT INTO users (id, name, rut, rut_norm, email, password_hash, phone, role, branch_id)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9)
         ON CONFLICT (id) DO NOTHING`,
        [u.id, u.name, u.rut, normalizeRut(u.rut), u.email, u.hash, u.phone, u.role, u.branchId]
      );
    }
  }

  // Ensure branch schedules exist for the upcoming 6 days
  for (let bIdx = 0; bIdx < branches.length; bIdx++) {
    const bId = branches[bIdx].id;
    for (let dIdx = 0; dIdx < days.length; dIdx++) {
      const slots = dIdx === 5
        ? ['10:15', '11:00', '11:45', '12:30']
        : STANDARD_SLOTS.filter((_, idx) => (idx + bIdx + dIdx) % 5 !== 0);
      await client.query(
        `INSERT INTO branch_schedules (branch_id, schedule_date, slots)
         VALUES ($1, $2, $3::jsonb)
         ON CONFLICT (branch_id, schedule_date) DO NOTHING`,
        [bId, days[dIdx].iso, JSON.stringify(slots)]
      );
    }
  }

  const profCount = await client.query('SELECT COUNT(*)::int AS c FROM professionals');
  if (profCount.rows[0].c === 0) {
    const fullDay = ['09:30', '10:15', '11:00', '11:45', '12:30', '14:30', '15:15', '16:00', '16:45', '17:30'];
    const morning = ['09:30', '10:15', '11:00', '11:45', '12:30'];
    const afternoon = ['14:30', '15:15', '16:00', '16:45', '17:30', '18:15'];
    const satMorning = ['10:15', '11:00', '11:45', '12:30'];

    const seedProfs = [
      {
        id: 'prof-1',
        name: 'TMO Elena Paredes',
        specialty: 'Optometría Clínica y Contactología',
        email: 'eparedes@opticaeam.cl',
        phone: '+56 9 8421 0101',
        plan: [
          { branchId: 'balmaceda', slots: fullDay },
          { branchId: 'balmaceda', slots: fullDay },
          { branchId: 'concha-3930', slots: fullDay },
          { branchId: 'san-bernardo', slots: fullDay },
          { branchId: 'balmaceda', slots: [...morning, '14:30', '15:15', '16:00'] },
          { branchId: 'balmaceda', slots: satMorning }
        ]
      },
      {
        id: 'prof-2',
        name: 'TMO Diego Contreras',
        specialty: 'Optometría Clínica y Evaluación Visual',
        email: 'dcontreras@opticaeam.cl',
        phone: '+56 9 8421 0102',
        plan: [
          { branchId: 'concha-3930', slots: fullDay },
          { branchId: 'san-bernardo', slots: fullDay },
          { branchId: 'concha-648', slots: fullDay },
          { branchId: 'concha-3930', slots: afternoon },
          { branchId: 'san-bernardo', slots: fullDay },
          { branchId: 'concha-3930', slots: satMorning }
        ]
      },
      {
        id: 'prof-3',
        name: 'Opt. Camila Riquelme',
        specialty: 'Optometría, Multifocales y Control Visual',
        email: 'criquelme@opticaeam.cl',
        phone: '+56 9 8421 0103',
        plan: [
          { branchId: 'concha-648', slots: fullDay },
          { branchId: 'concha-648', slots: [...morning, '14:30', '15:15'] },
          { branchId: 'san-bernardo', slots: fullDay },
          { branchId: 'concha-648', slots: fullDay },
          { branchId: 'concha-3930', slots: fullDay },
          { branchId: 'concha-648', slots: satMorning }
        ]
      }
    ];

    for (const p of seedProfs) {
      await client.query(
        `INSERT INTO professionals (id, name, specialty, email, phone, active)
         VALUES ($1,$2,$3,$4,$5,TRUE)`,
        [p.id, p.name, p.specialty, p.email, p.phone]
      );
      for (let i = 0; i < days.length; i++) {
        const entry = p.plan[i];
        await client.query(
          `INSERT INTO professional_schedules (professional_id, schedule_date, branch_id, slots)
           VALUES ($1, $2, $3, $4::jsonb)`,
          [p.id, days[i].iso, entry.branchId || null, JSON.stringify(entry.slots || [])]
        );
      }
    }
  }

  const revCount = await client.query('SELECT COUNT(*)::int AS c FROM reviews');
  if (revCount.rows[0].c === 0) {
    const seedReviews = [
      { id: 'rev-1', author: 'Camila Herrera', branch: 'Sucursal Puente Alto Balmaceda', rating: 5, date: 'Hace 2 semanas', text: 'Me encantó la variedad de armazones y el trato del equipo. Me ayudaron con la talla exacta para mi rostro y en pocos días tenía mis lentes listos.', visible: true, featured: true },
      { id: 'rev-2', author: 'Rodrigo Alarcón', branch: 'Sucursal San Bernardo Arturo Prat', rating: 5, date: 'Hace 1 mes', text: 'Excelente atención en el control visual y los lentes de contacto de hidrogel de silicona que me recomendaron son súper cómodos para todo el día.', visible: true, featured: true },
      { id: 'rev-3', author: 'Fernanda Soto · RR.HH.', branch: 'Operativo Empresarial', rating: 5, date: 'Hace 3 semanas', text: 'Realizamos un operativo oftalmológico en nuestra oficina para 65 colaboradores. Organización impecable, equipos modernos y excelente catálogo de armazones.', visible: true, featured: true }
    ];
    for (const r of seedReviews) {
      await client.query(
        `INSERT INTO reviews (id, author, branch, rating, review_date, text, visible, featured)
         VALUES ($1,$2,$3,$4,$5,$6,$7,$8)`,
        [r.id, r.author, r.branch, r.rating, r.date, r.text, r.visible, r.featured]
      );
    }
  }

  const blogCount = await client.query('SELECT COUNT(*)::int AS c FROM blog_articles');
  if (blogCount.rows[0].c === 0) {
    const seedBlog = [
      {
        id: 'art-1',
        title: 'Cómo elegir el calibre y puente ideal según la proporción de tu rostro',
        category: 'Diseño y Estilo',
        readTime: '4 min',
        author: 'Equipo Clínico EAM',
        date: '28 Nov 2026',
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
        status: 'published',
        excerpt: 'Más del 60% de los colaboradores frente a pantallas presenta síntomas no diagnosticados de fatiga acomodativa o astigmatismo leve.',
        content: 'Un operativo oftalmológico anual en terreno permite detectar defectos refractivos subclínicos, orientar sobre ergonomía visual y facilitar el acceso oportuno a lentes ópticos con filtro antirreflejo de alta transmisión.'
      }
    ];
    for (const a of seedBlog) {
      await client.query(
        `INSERT INTO blog_articles (id, title, category, read_time, author, publish_date, image, status, excerpt, content)
         VALUES ($1,$2,$3,$4,$5,$6,'',$7,$8,$9)`,
        [a.id, a.title, a.category, a.readTime, a.author, a.date, a.status, a.excerpt, a.content]
      );
    }
  }
}

let initInFlight = null;

async function initializeDatabase() {
  if (initInFlight) return initInFlight;
  initInFlight = (async () => {
    const cfg = refreshPoolFromEnv();
    try {
      await ensureDatabaseExists();
      const schemaPath = path.join(__dirname, 'schema.sql');
      const schemaSql = fs.readFileSync(schemaPath, 'utf8');

      const client = await pool.connect();
      try {
        await client.query('BEGIN');
        await client.query(schemaSql);
        await seedInitialData(client);
        await client.query('COMMIT');
      } catch (innerErr) {
        await client.query('ROLLBACK');
        throw innerErr;
      } finally {
        client.release();
      }

      dbState.connected = true;
      dbState.lastError = null;
      console.log(`[PostgreSQL] Conectado y esquema listo en "${cfg.database}" (${cfg.host}:${cfg.port}).`);
      return true;
    } catch (err) {
      dbState.connected = false;
      dbState.lastError = err.message;
      console.error('[PostgreSQL] No se pudo conectar:', err.message);
      console.error('>>> Revisa DB_USER y DB_PASSWORD en backend/.env y reinicia el servidor.');
      return false;
    } finally {
      initInFlight = null;
    }
  })();
  return initInFlight;
}

if (require.main === module) {
  initializeDatabase().then((ok) => {
    process.exit(ok ? 0 : 1);
  });
}

module.exports = {
  initializeDatabase,
  getUpcomingWeekDates,
  seedInitialData
};
