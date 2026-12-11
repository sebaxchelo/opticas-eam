-- ==========================================================================
-- OPTICAS EAM | Esquema Relacional PostgreSQL
-- ==========================================================================

CREATE TABLE IF NOT EXISTS branches (
  id VARCHAR(50) PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  city VARCHAR(100) NOT NULL,
  address TEXT NOT NULL,
  hours VARCHAR(160) DEFAULT '',
  phone VARCHAR(50) DEFAULT '',
  whatsapp VARCHAR(50) DEFAULT '',
  manager_email VARCHAR(160) DEFAULT '',
  map_embed TEXT DEFAULT '',
  maps_url TEXT DEFAULT ''
);

CREATE TABLE IF NOT EXISTS users (
  id VARCHAR(60) PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  rut VARCHAR(20) UNIQUE,
  rut_norm VARCHAR(16) UNIQUE,
  email VARCHAR(160) UNIQUE NOT NULL,
  password_hash TEXT NOT NULL,
  phone VARCHAR(50) DEFAULT '',
  role VARCHAR(20) NOT NULL DEFAULT 'customer' CHECK (role IN ('admin', 'branch', 'customer')),
  branch_id VARCHAR(50) REFERENCES branches(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_users_rut_norm ON users(rut_norm);
CREATE INDEX IF NOT EXISTS idx_users_email_lower ON users(LOWER(email));

CREATE TABLE IF NOT EXISTS products (
  id VARCHAR(60) PRIMARY KEY,
  sku VARCHAR(60) NOT NULL,
  name VARCHAR(180) NOT NULL,
  category VARCHAR(30) NOT NULL CHECK (category IN ('opticos', 'sol', 'contacto')),
  distributor VARCHAR(140) DEFAULT '',
  price INTEGER NOT NULL DEFAULT 0,
  image TEXT DEFAULT '',
  colors JSONB NOT NULL DEFAULT '[]'::jsonb,
  size VARCHAR(80) DEFAULT '',
  measurements VARCHAR(80) DEFAULT '',
  shape VARCHAR(60) DEFAULT '',
  material VARCHAR(100) DEFAULT '',
  gender VARCHAR(30) DEFAULT 'Unisex',
  lens_type VARCHAR(60) DEFAULT '',
  uv_protection VARCHAR(60) DEFAULT '',
  contact_type VARCHAR(100) DEFAULT '',
  replacement VARCHAR(60) DEFAULT '',
  contact_material VARCHAR(100) DEFAULT '',
  water_content VARCHAR(100) DEFAULT '',
  featured BOOLEAN NOT NULL DEFAULT FALSE,
  visible BOOLEAN NOT NULL DEFAULT TRUE,
  badge VARCHAR(60) DEFAULT '',
  description TEXT DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_products_category ON products(category);

CREATE TABLE IF NOT EXISTS professionals (
  id VARCHAR(60) PRIMARY KEY,
  name VARCHAR(160) NOT NULL,
  specialty VARCHAR(180) NOT NULL,
  email VARCHAR(160) DEFAULT '',
  phone VARCHAR(50) DEFAULT '',
  active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS professional_schedules (
  professional_id VARCHAR(60) NOT NULL REFERENCES professionals(id) ON DELETE CASCADE,
  schedule_date DATE NOT NULL,
  branch_id VARCHAR(50) REFERENCES branches(id) ON DELETE CASCADE,
  slots JSONB NOT NULL DEFAULT '[]'::jsonb,
  PRIMARY KEY (professional_id, schedule_date)
);

CREATE TABLE IF NOT EXISTS branch_schedules (
  branch_id VARCHAR(50) NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
  schedule_date DATE NOT NULL,
  slots JSONB NOT NULL DEFAULT '[]'::jsonb,
  PRIMARY KEY (branch_id, schedule_date)
);

CREATE TABLE IF NOT EXISTS appointments (
  id VARCHAR(60) PRIMARY KEY,
  branch_id VARCHAR(50) NOT NULL REFERENCES branches(id) ON DELETE CASCADE,
  professional_id VARCHAR(60) REFERENCES professionals(id) ON DELETE SET NULL,
  professional_name VARCHAR(160) DEFAULT 'Equipo Clinico Sucursal',
  service_id VARCHAR(60) NOT NULL,
  service_name VARCHAR(160) NOT NULL,
  appointment_date DATE NOT NULL,
  appointment_time VARCHAR(10) NOT NULL,
  patient_name VARCHAR(160) NOT NULL,
  patient_rut VARCHAR(20) DEFAULT '',
  patient_email VARCHAR(160) NOT NULL,
  patient_phone VARCHAR(50) DEFAULT '',
  notes TEXT DEFAULT '',
  status VARCHAR(20) NOT NULL DEFAULT 'confirmada' CHECK (status IN ('confirmada', 'cancelada')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_appointments_branch_date ON appointments(branch_id, appointment_date);
CREATE INDEX IF NOT EXISTS idx_appointments_patient_email ON appointments(LOWER(patient_email));

ALTER TABLE appointments ADD COLUMN IF NOT EXISTS google_event_id VARCHAR(180) DEFAULT '';
ALTER TABLE appointments ADD COLUMN IF NOT EXISTS email_notified BOOLEAN NOT NULL DEFAULT FALSE;

CREATE TABLE IF NOT EXISTS app_settings (
  key VARCHAR(80) PRIMARY KEY,
  value TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS leads (
  id VARCHAR(60) PRIMARY KEY,
  type VARCHAR(50) NOT NULL DEFAULT 'operativo-empresa',
  name VARCHAR(160) NOT NULL,
  company VARCHAR(160) DEFAULT '',
  email VARCHAR(160) NOT NULL,
  phone VARCHAR(50) DEFAULT '',
  employees VARCHAR(80) DEFAULT '',
  city VARCHAR(120) DEFAULT '',
  message TEXT DEFAULT '',
  status VARCHAR(30) NOT NULL DEFAULT 'pendiente',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS reviews (
  id VARCHAR(60) PRIMARY KEY,
  author VARCHAR(160) NOT NULL,
  branch VARCHAR(160) DEFAULT '',
  rating SMALLINT NOT NULL DEFAULT 5 CHECK (rating BETWEEN 1 AND 5),
  review_date VARCHAR(60) DEFAULT 'Reciente',
  source VARCHAR(80) DEFAULT 'Google Business Profile',
  text TEXT NOT NULL,
  visible BOOLEAN NOT NULL DEFAULT TRUE,
  featured BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS blog_articles (
  id VARCHAR(60) PRIMARY KEY,
  title VARCHAR(240) NOT NULL,
  category VARCHAR(100) NOT NULL,
  read_time VARCHAR(30) DEFAULT '4 min',
  author VARCHAR(160) DEFAULT 'Equipo Clinico Opticas EAM',
  publish_date VARCHAR(60) DEFAULT '',
  image TEXT DEFAULT '',
  status VARCHAR(30) NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'clinical_review', 'published')),
  excerpt TEXT NOT NULL,
  content TEXT NOT NULL,
  source_url TEXT DEFAULT '',
  source_name VARCHAR(160) DEFAULT '',
  is_external BOOLEAN NOT NULL DEFAULT FALSE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE blog_articles ADD COLUMN IF NOT EXISTS source_url TEXT DEFAULT '';
ALTER TABLE blog_articles ADD COLUMN IF NOT EXISTS source_name VARCHAR(160) DEFAULT '';
ALTER TABLE blog_articles ADD COLUMN IF NOT EXISTS is_external BOOLEAN NOT NULL DEFAULT FALSE;
