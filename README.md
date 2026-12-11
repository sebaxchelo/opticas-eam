# Ópticas EAM | Plataforma Web y Gestión Clínica

Plataforma web fullstack desarrollada para **Ópticas EAM** (sucursales en Puente Alto y San Bernardo, Región Metropolitana). Incluye catálogo óptico digital, agendamiento semanal multi-sucursal por profesional, integración con notificaciones por correo y Google Calendar, sincronización automática de noticias ópticas vía Google News, sección de operativos oftalmológicos para empresas y panel administrativo CMS autogestionable.

## Tecnologías

- **Frontend:** HTML5, CSS3 (diseño editorial con micro-interacciones fluidas tipo Liquid Glass) y JavaScript modular SPA sin dependencias pesadas.
- **Backend:** Node.js, Express, PostgreSQL (`pg`), autenticación JWT (`jsonwebtoken` + `bcryptjs`) y envío de correos / invitaciones `.ics` (`nodemailer`).

## Sucursales Configuradas

1. **Sucursal Puente Alto Balmaceda:** Balmaceda 28, Puente Alto, Región Metropolitana.
2. **Sucursal Puente Alto Elisa Correa:** Av. Concha y Toro 3930, Puente Alto, Región Metropolitana.
3. **Sucursal San Bernardo Arturo Prat:** Arturo Prat 413, San Bernardo, Región Metropolitana.
4. **Sucursal Puente Alto Lustrin:** Av. Concha y Toro 648, Paradero 39, Puente Alto, Región Metropolitana.

## Requisitos Previos

- **Node.js** (v18 o superior)
- **PostgreSQL** (v14 o superior ejecutándose en `localhost:5432`)

## Instalación y Puesta en Marcha

1. Clonar el repositorio:
   ```bash
   git clone https://github.com/sebaxchelo/opticas-eam.git
   cd opticas-eam
   ```

2. Instalar las dependencias del backend:
   ```bash
   cd backend
   npm install
   ```

3. Configurar las variables de entorno copiando la plantilla:
   ```bash
   cp .env.example .env
   ```
   Edita `backend/.env` completando tu contraseña local de PostgreSQL (`DB_PASSWORD`) y, opcionalmente, tu Contraseña de Aplicación de Gmail (`GMAIL_APP_PASSWORD`) para el envío de confirmaciones de citas.

4. Iniciar el servidor (crea e inicializa automáticamente la base de datos `opticas_eam` y sus tablas al arrancar):
   ```bash
   npm start
   ```

5. Abrir en el navegador:
   ```text
   http://localhost:5500/
   ```
