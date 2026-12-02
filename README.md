# Tropa

Sistema de gestión ganadera para el campo: rodeo con trazabilidad por caravana, genealogía, todos los eventos (nacimientos, pesadas, sanidad, potreros, tacto, destete, compras, ventas, bajas), finanzas con importación de GastosBot, importación del historial en papel por planilla, exportación completa a Excel y respaldo diario.

Hecho con Next.js 15, Supabase (Postgres + Auth) y Vercel.

---

## Publicarlo (una sola vez)

Lleva unos 20 minutos. **Las claves secretas nunca se pegan en un chat ni en el código:** van solo en Vercel y en GitHub, como se indica abajo.

### 1. Supabase (la base de datos)

1. Entrá a [supabase.com](https://supabase.com), creá una cuenta y un proyecto nuevo. Región: **South America (São Paulo)** (la página corre en São Paulo también, por `vercel.json`, para que importar sea rápido). Guardá la contraseña de la base en un lugar seguro.
2. En el menú, **SQL Editor → New query**. Copiá todo el contenido de `supabase/migrations/0001_nucleo.sql`, pegalo y tocá **Run**. Tiene que decir *Success*.
3. **Authentication → URL Configuration**: en *Site URL* poné la dirección que te va a dar Vercel en el paso 2 (por ejemplo `https://tropa.vercel.app`). Podés volver a este paso después.
4. **Authentication → Emails → Templates**. En cada plantilla, cambiá el link por uno que apunte a Tropa:
   - *Confirm signup*: `{{ .SiteURL }}/auth/confirmar?token_hash={{ .TokenHash }}&type=signup`
   - *Invite user*: `{{ .SiteURL }}/auth/confirmar?token_hash={{ .TokenHash }}&type=invite`
   - *Reset password*: `{{ .SiteURL }}/auth/confirmar?token_hash={{ .TokenHash }}&type=recovery`

   Por ejemplo, en *Invite user* el cuerpo puede quedar así:
   ```html
   <h2>Te invitaron a Tropa</h2>
   <p><a href="{{ .SiteURL }}/auth/confirmar?token_hash={{ .TokenHash }}&type=invite">Entrar y elegir mi contraseña</a></p>
   ```
5. Anotá estos datos (los vas a pegar en Vercel, no en ningún otro lado):
   - **Project Settings → API**: *Project URL* y la clave *anon public*. Estas dos son públicas.
   - **Project Settings → API**: la clave *service_role*. **Es secreta.**
   - **Connect → Connection string → Transaction pooler** (puerto 6543). Reemplazá `[YOUR-PASSWORD]` por la contraseña de la base. **Es secreta.** Es la que usa la página.
   - **Connect → Connection string → Session pooler** (puerto 5432), también con la contraseña. **Es secreta.** Es la que usa el respaldo.

### 2. Vercel (la página)

1. Entrá a [vercel.com](https://vercel.com) con tu cuenta de GitHub. **Add New → Project** e importá el repositorio `nachofavot/tropa`.
2. Antes de *Deploy*, en **Environment Variables** cargá:

   | Nombre | Valor |
   |---|---|
   | `NEXT_PUBLIC_SUPABASE_URL` | Project URL |
   | `NEXT_PUBLIC_SUPABASE_ANON_KEY` | clave *anon public* |
   | `SUPABASE_SERVICE_ROLE_KEY` | clave *service_role* (secreta) |
   | `SUPABASE_DB_URL` | connection string del *Transaction pooler* (secreta) |

   **No cargues `AUTH_MODO`.** Es solo para las pruebas en la computadora.
3. Tocá **Deploy**. Cuando termine, copiá la dirección (`https://….vercel.app`) y ponela como *Site URL* en Supabase (paso 1.3).
4. Entrá a la página, tocá **Crear cuenta**, confirmá el email y creá el campo. Esa cuenta queda como administrador.

### 3. GitHub (el respaldo diario)

1. En el repositorio: **Settings → Secrets and variables → Actions → New repository secret**. Nombre `SUPABASE_DB_URL`, valor: la connection string del **Session pooler** (puerto 5432) del paso 1.5. El respaldo no funciona con la del Transaction pooler.
2. **Actions → Respaldo diario → Run workflow** para probarlo una vez. Al terminar, en la corrida aparece un archivo `respaldo-…` para bajar.

Desde ahí corre solo todas las noches a las 3:17 y cada copia se guarda 30 días. En el plan gratuito Supabase no guarda respaldos propios, así que este es el respaldo. Además, como se conecta todos los días a la base, evita que Supabase pause el proyecto por falta de uso.

---

## Actualizar a la versión completa (parte 2)

Antes de publicar la parte 2 hay que sumar las tablas nuevas a la base (una sola vez):

1. En Supabase, **SQL Editor → New query**.
2. Copiá todo `supabase/migrations/0002_gestion.sql`, pegalo y tocá **Run**. Tiene que decir *Success*.

Recién después se publica la versión nueva (si se publica antes, la página da error hasta que se corra el SQL).

---

## Usarlo

- **Pasar el historial en papel:** *Configuración → Importar datos → Bajar planilla modelo*. Completala en Excel (podés hacerlo de a poco y subirla varias veces: lo que ya está no se duplica). Antes de importar te muestra los errores con hoja y fila.
- **Gastos de GastosBot:** en la misma pantalla, subí el CSV del bot.
- **Sumar a alguien:** *Configuración → Usuarios → Invitar*. El empleado carga animales y eventos, pero no ve la plata ni la configuración.
- **Llevarte todo:** *Configuración → Exportar y respaldo → Bajar Excel completo*.
- **Manga:** elegí qué hacés (pesar, vacunar, tactar, destetar, mover u observar) y pasá los animales: caravana, dato y Enter. Cada uno se puede deshacer.
- **Cargar escribiendo:** en *Cargar*, escribí un renglón por cosa («pesé la 318 con 210 kg», «vacuné las terneras contra aftosa»). Te muestra qué entendió antes de guardar.
- **Precios y objetivos:** *Configuración → Precios y objetivos* para ver la plata en dólares o en kilos de ternero, valorizar el rodeo y ajustar el encierre y el servicio.
- **Catálogo de venta:** en *Ganadería*, marcá animales y tocá *Armar catálogo*: se copia un enlace para mandarle al comprador.
- **Modo oscuro:** abajo del menú (claro, oscuro o automático).

---

## Desarrollo

Necesita Node 22 y Postgres 16 local (usuario y contraseña `postgres`).

```bash
npm install
service postgresql start
npm test           # pruebas de dominio y de base de datos (crea tropa_test)
npm run e2e        # pruebas en el navegador (crea tropa_e2e, levanta la app en modo prueba)
```

En modo prueba (`AUTH_MODO=prueba`) no se usa Supabase Auth: el login no pide contraseña real. Nunca se activa en Vercel (el código lo ignora si detecta Vercel).

Prueba de humo contra la página publicada, con una **cuenta de prueba** (no la del campo real):

```bash
BASE_URL=https://tropa.vercel.app HUMO_EMAIL=prueba@... HUMO_CLAVE=... npx playwright test humo
```

### Estructura

- `src/domain`: lógica ganadera pura (categorías, fechas, parentesco).
- `src/features/*`: cada parte del sistema con sus consultas, acciones y pantallas.
- `supabase/migrations`: el esquema de la base, con seguridad por fila (cada usuario ve solo su campo).
- `docs/superpowers`: diseño y plan.
