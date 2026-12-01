# Tropa · Plan 1: núcleo para empezar a cargar — Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Publicar Tropa con usuarios, potreros, animales con genealogía, todas las cargas del "+ Cargar", movimientos de plata e importación del historial, guardado en Supabase con respaldo, para que Nacho empiece a pasar el papel desde 2010.

**Architecture:** Next.js (App Router, TypeScript) con server actions que escriben en Supabase Postgres. Cada tabla lleva `establecimiento_id` y RLS. La historia de cada animal vive en una tabla única `eventos`. La lógica ganadera (categoría por fecha, parentesco, ganancia diaria, validaciones de fechas) está en funciones puras en `src/domain/`, testeadas sin base de datos. El estilo replica el prototipo v5.

**Tech Stack:** Next.js 15, React 19, TypeScript 5, @supabase/supabase-js 2 + @supabase/ssr, zod 3, SheetJS (`xlsx`) para planillas, Vitest para unidad e integración (contra Postgres local con `pg`), Playwright para e2e, Vercel y GitHub Actions.

**Spec:** `docs/superpowers/specs/2026-11-30-tropa-design.md`. Este plan cubre los puntos 4 (sin IA ni datos externos), 5 (las tablas del núcleo), 6.3, 6.4, el "+ Cargar" de 6, 6.9 (solo movimientos y categorías), 6.13 (establecimiento, potreros, usuarios, importación, exportación, respaldo, actividad) y 7, salvo la lectura de fotos con IA.

**Queda para el plan 2:** dashboard, engorde, modo manga, reproducción avanzada, sanidad (calendario y mortandad), finanzas avanzadas, maquinaria, reportes, avisos, fotos de animales y eventos, y datos externos.

## Global Constraints

- Idioma de la interfaz: español rioplatense ("cargá", "tocá"). Formatos `es-AR`: fechas `DD/MM/AA` en listas y `DD/MM/AAAA` en formularios; plata `$ 1.234.567`.
- Estilo de la v5: Inter; fondo `#fafaf8`; tarjetas `#ffffff`; borde `#e7e8e3`; tinta `#1f2420`; texto secundario `#70756f`; verde `#3d5a2e`; verde suave `#edf3e8`; solo modo claro.
- Logo: cuadrado redondeado `#3d5a2e` con los cuernos en blanco de la v5 y el texto "Tropa".
- Todas las tablas: `id uuid`, `establecimiento_id uuid not null`, `creado_por uuid`, `creado_en timestamptz default now()`, `actualizado_en timestamptz`, `borrado_en timestamptz`. RLS activado sin excepción.
- Nada se borra físicamente: borrar es poner `borrado_en`. Todas las consultas filtran `borrado_en is null`.
- Roles: `admin` (todo) y `empleado` (animales, eventos y potreros en lectura; nada de plata, configuración ni importación).
- Sin llamadas a la API de IA. La carga escrita y la lectura de fotos quedan como "Próximamente".
- Node 20 o superior. Ningún secreto en el cliente: solo `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY` son públicos.
- Ningún evento puede quedar en una fecha futura, salvo los del calendario (plan 2).

## Review Focus

1. **Caravana repetida:** cargar o importar una caravana que ya tiene un animal activo del mismo establecimiento tiene que rechazarse con un mensaje claro. Reusar una caravana de un animal vendido o dado de baja sí se permite. *Test en Task 2 (índice único parcial) y Task 6 (mensaje).*
2. **Fechas imposibles:** un parto antes de que la madre cumpla 15 meses, o un evento antes del nacimiento o después de la venta o baja, se rechaza. *Test en Task 3 (`validarFechaEvento`) y Task 6.*
3. **Planilla con hijos antes que madres:** si en el Excel una cría aparece en una fila anterior a su madre, la importación igual la vincula. *Test en Task 8.*
4. **Importar dos veces la misma planilla:** no duplica animales ni eventos, porque cada fila tiene una clave externa. *Test en Task 8.*
5. **Empleado intentando ver la plata:** la base de datos devuelve cero filas de `movimientos_financieros` aunque llame a la API directo. *Test en Task 2.*

---

## Estructura de archivos

```
supabase/migrations/0001_nucleo.sql        tablas, índices, RLS, auditoría
supabase/seed_dev.sql                      datos mínimos para desarrollo
src/domain/categoria.ts                    categoría por fecha
src/domain/parentesco.ts                   ancestros y parentesco
src/domain/fechas.ts                       edad, ganancia diaria, validaciones de fechas
src/domain/tipos.ts                        tipos compartidos (Animal, Evento, TipoEvento…)
src/lib/supabase/{server,client}.ts        clientes Supabase
src/lib/formato.ts                         formatos es-AR
src/app/(auth)/ingresar/page.tsx           login y registro
src/app/(app)/layout.tsx                   menú lateral, botón Cargar, barra en el celular
src/app/(app)/ganaderia/page.tsx           lista de animales con filtros y selección
src/app/(app)/animal/[id]/page.tsx         ficha: resumen, crías, árbol, historial
src/app/(app)/finanzas/page.tsx            movimientos y categorías
src/app/(app)/configuracion/*              establecimiento, potreros, usuarios, importación, exportación, actividad
src/features/carga/acciones.ts             server actions de cada carga
src/features/carga/esquemas.ts             esquemas zod de cada carga
src/features/carga/CargaDialog.tsx         menú y formularios del botón Cargar
src/features/importar/planilla.ts          parseo y validación de la planilla
src/features/importar/gastosbot.ts         parseo del CSV de GastosBot
src/features/exportar/excel.ts             exportación completa
src/styles/tokens.css, app.css             estilo de la v5
tests/domain/*.test.ts                     unidad
tests/db/*.test.ts                         integración contra Postgres local
tests/e2e/*.spec.ts                        Playwright
.github/workflows/respaldo.yml             respaldo diario
```

---

### Task 1: Proyecto, estilo y estructura de la app

**Files:**
- Create: `package.json`, `next.config.ts`, `tsconfig.json`, `vitest.config.ts`, `playwright.config.ts`
- Create: `src/styles/tokens.css`, `src/styles/app.css`, `src/app/layout.tsx`, `src/app/(app)/layout.tsx`, `src/components/{Sidebar,FabCargar,Tabs,Kpi,Tag}.tsx`
- Create: `src/lib/formato.ts`
- Test: `tests/domain/formato.test.ts`, `tests/e2e/estructura.spec.ts`

**Interfaces:**
- Produces: `formatoFecha(iso: string, largo?: boolean): string`, `formatoPlata(n: number): string`, `formatoKg(n: number): string`; los componentes `<Kpi label value sub? tono?>`, `<Tabs items active onChange>`, `<Tag caravana href>` y `<FabCargar/>` (abre `CargaDialog` de la Task 6).

- [ ] **Step 1:** Crear el proyecto con `npx create-next-app@15 tropa --ts --app --src-dir --eslint --no-tailwind`, y agregar `vitest`, `@playwright/test`, `@supabase/supabase-js`, `@supabase/ssr`, `zod`, `xlsx` y `pg`.
- [ ] **Step 2: Test que falla**
```ts
expect(formatoFecha('2026-03-05')).toBe('05/03/26')
expect(formatoFecha('2026-03-05', true)).toBe('05/03/2026')
expect(formatoPlata(1234567)).toBe('$ 1.234.567')
expect(formatoKg(185.4)).toBe('185 kg')
```
- [ ] **Step 3:** Correr `npx vitest run tests/domain/formato.test.ts`. Esperado: FAIL.
- [ ] **Step 4:** Implementar `src/lib/formato.ts` con `Intl.NumberFormat('es-AR')`. El símbolo va separado por un espacio de no corte.
- [ ] **Step 5:** Pasar los tokens y clases de la v5 a `tokens.css` y `app.css`: `.card`, `.kg`, `.k`, `.tabs`, `.banner`, `.tag`, `.st`, `.fab`, `.menu`, `.seg`, `.pk`, tablas `.stack` y los breakpoints a 860 y 600 px. El layout de `(app)` arma el menú lateral (ítems del plan 1: Ganadería, Finanzas, Configuración), la barra superior en el celular y el botón `FabCargar`.
- [ ] **Step 6: e2e.** `estructura.spec.ts` abre `/ganaderia` con un usuario de prueba y verifica: menú visible, botón "Cargar" visible, y en 390 px `scrollWidth <= 390`.
- [ ] **Step 7:** `npx vitest run` y `npx playwright test estructura` en PASS. Commit `feat: estructura y estilo base`.

### Task 2: Base de datos, RLS y auditoría

**Files:**
- Create: `supabase/migrations/0001_nucleo.sql`, `supabase/seed_dev.sql`
- Test: `tests/db/rls.test.ts`, `tests/db/helpers.ts` (levanta Postgres local, crea un esquema `auth` mínimo con `auth.uid()` que lee `current_setting('test.uid')` y aplica la migración)

**Interfaces:**
- Produces, tablas:
  - `establecimientos(nombre, renspa, cuig, localidad, moneda)`
  - `miembros(usuario_id, rol check in ('admin','empleado'))`
  - `potreros(nombre, uso, recurso, hectareas numeric, orden int)`
  - `animales(caravana text, caravana_senasa text, provisoria bool, apodo, sexo check in ('H','M'), raza, nacimiento date, nacimiento_aprox bool, madre_id uuid null, padre_id uuid null, peso_nacer numeric, es_toro bool, origen check in ('nacido','comprado','importado'), potrero_id, estado check in ('activo','vendido','baja'), reposicion bool, foto_path, clave_externa text)`
  - `caravanas_historial(animal_id, caravana, desde, hasta)`
  - `eventos(animal_id, tipo text, fecha date, datos jsonb, foto_path, operacion_id uuid null, clave_externa text)`
  - `operaciones_hacienda(tipo check in ('compra','venta'), fecha, contraparte, dte, comision_pct, kg_total, precio_kg)` y `operacion_items(operacion_id, animal_id, kg, precio_kg)`
  - `categorias_fin(nombre, tipo check in ('in','out'))`
  - `movimientos_financieros(fecha, tipo, categoria_id, concepto, monto numeric(14,2), origen check in ('manual','gastosbot','planilla'), operacion_id null, clave_externa)`
  - `auditoria(tabla, fila_id, accion, antes jsonb, despues jsonb, usuario_id, en)`
- Produces, funciones SQL: `es_miembro(est uuid) returns bool` y `es_admin(est uuid) returns bool`.

- [ ] **Step 1: Tests que fallan**
```ts
test('empleado no ve movimientos', async()=>{ await como(empleado); expect(await q('select * from movimientos_financieros')).toHaveLength(0) })
test('admin ve sus movimientos y no los de otro campo', …toHaveLength(1))
test('caravana activa repetida falla', ()=> expect(insertAnimal({caravana:'0452'})).rejects.toThrow(/animales_caravana_activa/))
test('caravana de animal vendido se puede reusar', …resolves)
test('update de animal deja fila en auditoria con antes y despues', …)
test('clave_externa repetida en el mismo campo falla', …)
```
- [ ] **Step 2:** Correr `npx vitest run tests/db`. Esperado: FAIL.
- [ ] **Step 3:** Escribir la migración:
  - RLS en todas las tablas. Lectura y escritura para `es_miembro`, salvo las tablas de plata, categorías, `miembros` y `establecimientos`, que piden `es_admin` para escribir; las de plata piden `es_admin` también para leer.
  - Índice único parcial `animales_caravana_activa` en `(establecimiento_id, caravana)` donde `estado='activo' and borrado_en is null`.
  - Índices únicos en `(establecimiento_id, clave_externa)` para `animales`, `eventos` y `movimientos_financieros`.
  - Trigger genérico `auditar()` en todas las tablas salvo `auditoria`.
  - Las 10 categorías de gasto de la v5 y "Venta de hacienda" y "Otros ingresos" se crean con un trigger al insertar un establecimiento.
- [ ] **Step 4:** `npx vitest run tests/db` en PASS.
- [ ] **Step 5:** Commit `feat: esquema núcleo con RLS y auditoría`.

### Task 3: Lógica ganadera pura

**Files:**
- Create: `src/domain/tipos.ts`, `src/domain/categoria.ts`, `src/domain/parentesco.ts`, `src/domain/fechas.ts`
- Test: `tests/domain/categoria.test.ts`, `tests/domain/parentesco.test.ts`, `tests/domain/fechas.test.ts`

**Interfaces:**
- Produces:
  - `type Categoria = 'Vaca'|'Vaquillona'|'Ternera'|'Ternero'|'Toro'`
  - `categoriaEn(a: AnimalBase, partos: string[], fecha: string): Categoria`
  - `ancestros(id: string, get: (id)=>AnimalBase|undefined, niveles=2): Map<string, number>`
  - `parentesco(h: AnimalBase, t: AnimalBase, get): string|null`, con los textos exactos de la v5: `'el toro es su padre'`, `'el toro es su abuelo'`, `'es la madre del toro'`, `'son medio hermanos por madre'`, `'son medio hermanos por padre'` y `` `comparten un abuelo (${id})` ``
  - `edadTexto(nac: string, hoy: string): string` ("8 meses", "11 años")
  - `gananciaDiaria(kg1, f1, kg2, f2): number`
  - `validarFechaEvento(tipo: TipoEvento, fecha: string, animal: AnimalBase, hoy: string, extra?: {madre?: AnimalBase}): string|null`

- [ ] **Step 1: Tests que fallan**
```ts
// categoría
expect(categoriaEn(toro,[], '2026-11-30')).toBe('Toro')
expect(categoriaEn(hembra2016,['2018-09-01'],'2026-11-30')).toBe('Vaca')
expect(categoriaEn(hembra2016,['2018-09-01'],'2017-06-01')).toBe('Vaquillona')
expect(categoriaEn(hembraNac('2026-08-20'),[],'2026-11-30')).toBe('Ternera')
expect(categoriaEn(compradaSinMadreNac('2010-09-01'),[],'2013-07-01')).toBe('Vaca') // más de 900 días y sin madre registrada
// parentesco
expect(parentesco(hijaDeLucero, lucero, get)).toBe('el toro es su padre')
expect(parentesco(hijaDeBravo, luceroHijoDeBravo, get)).toBe('son medio hermanos por padre')
expect(parentesco(sinRelacion, patron, get)).toBeNull()
// fechas
expect(edadTexto('2026-03-30','2026-11-30')).toBe('8 meses')
expect(gananciaDiaria(185,'2026-03-05',250,'2026-05-14')).toBeCloseTo(0.93,2)
expect(validarFechaEvento('pesada','2026-12-10',a,'2026-11-30')).toBe('La fecha no puede ser futura')
expect(validarFechaEvento('pesada','2019-01-01',nacido2020,'2026-11-30')).toBe('La fecha es anterior al nacimiento del animal')
expect(validarFechaEvento('pesada','2026-06-01',vendido2026_05,'2026-11-30')).toBe('El animal ya no está en el rodeo en esa fecha')
expect(validarFechaEvento('nacimiento','2026-09-01',cria,'2026-11-30',{madre:nacida2026_01})).toBe('La madre tendría menos de 15 meses')
```
- [ ] **Step 2:** `npx vitest run tests/domain`. Esperado: FAIL.
- [ ] **Step 3:** Implementar en los archivos indicados con estas reglas:
  - categoría: toro → Toro; macho → Ternero; tiene un parto ≤ fecha, o no tiene madre registrada y más de 900 días → Vaca; menos de 365 días → Ternera; el resto → Vaquillona;
  - parentesco con ancestros a 2 niveles, igual que en la v5;
  - 15 meses = 456 días.
- [ ] **Step 4:** `npx vitest run tests/domain` en PASS. Commit `feat: lógica ganadera pura`.

### Task 4: Ingreso, registro y alta del establecimiento

**Files:**
- Create: `src/lib/supabase/server.ts`, `src/lib/supabase/client.ts`, `src/middleware.ts`, `src/app/(auth)/ingresar/page.tsx`, `src/app/(app)/bienvenida/page.tsx`, `src/features/cuenta/acciones.ts`
- Test: `tests/e2e/cuenta.spec.ts`

**Interfaces:**
- Consumes: las tablas `establecimientos` y `miembros` de la Task 2.
- Produces:
  - `crearEstablecimiento(form: {nombre, renspa?, cuig?, localidad?}): Promise<{id}>`, que crea el establecimiento y el miembro admin del usuario actual;
  - `getContexto(): Promise<{usuario, establecimiento, rol}>`, que usan todas las páginas de `(app)`;
  - `invitarUsuario(email, rol)`, con `supabase.auth.admin.inviteUserByEmail` desde una ruta de servidor protegida con `SUPABASE_SERVICE_ROLE_KEY`, solo en el servidor.

- [ ] **Step 1: e2e que falla.** Registrarse, ver `/bienvenida`, crear "La Esperanza" y terminar en `/ganaderia` con el nombre en el pie del menú. Sin sesión, `/ganaderia` redirige a `/ingresar`.
- [ ] **Step 2:** `npx playwright test cuenta`. Esperado: FAIL.
- [ ] **Step 3:** Implementar con `@supabase/ssr`. El middleware refresca la sesión. Un usuario sin establecimiento va a `/bienvenida`.
- [ ] **Step 4:** PASS. Commit `feat: ingreso y alta del establecimiento`.

### Task 5: Potreros y animales (lista y ficha)

**Files:**
- Create: `src/app/(app)/configuracion/potreros/page.tsx`, `src/features/potreros/acciones.ts`, `src/app/(app)/ganaderia/page.tsx`, `src/features/animales/consultas.ts`, `src/app/(app)/animal/[id]/page.tsx`, `src/features/animales/{Arbol,Historial,Crias}.tsx`
- Test: `tests/db/consultas.test.ts`, `tests/e2e/ficha.spec.ts`

**Interfaces:**
- Consumes: `categoriaEn`, `edadTexto`, `ancestros` (Task 3).
- Produces:
  - `listarAnimales(f: {q?, categoria?, estado?, potreroId?}, hoy: string): Promise<FilaAnimal[]>`, con la categoría calculada y los ids de madre y padre;
  - `fichaAnimal(id): Promise<{animal, eventos, crias, ancestros, potrero}>`;
  - `guardarPotrero(p)` y `borrarPotrero(id)`. Borrar falla con "Ese potrero tiene hacienda: primero mové los animales" si hay animales activos.

- [ ] **Step 1: Tests que fallan.**
  - `listarAnimales({categoria:'Vaca'})` devuelve solo vacas y las ordena por caravana.
  - `fichaAnimal` de una vaca con 9 crías devuelve 9 crías ordenadas de la más nueva a la más vieja.
  - e2e: tocar una fila abre la ficha con las pestañas Resumen, Crías, Árbol genealógico e Historial, y la ficha muestra madre y padre como enlaces.
- [ ] **Step 2:** Correr `npx vitest run tests/db/consultas.test.ts && npx playwright test ficha`. Esperado: FAIL.
- [ ] **Step 3:** Implementar las vistas copiando la estructura de la v5:
  - filtros: búsqueda, categoría y estado;
  - casillas para marcar animales, con la barra de acciones en grupo (Mover, Vacunar y Vender abren la carga de la Task 6 con esos animales);
  - árbol con ancestros a 2 niveles y descendencia a 3;
  - historial con filtros por tipo y el botón ✕, que hace borrado lógico con confirmación.
- [ ] **Step 4:** PASS. Commit `feat: potreros, lista y ficha de animales`.

### Task 6: Botón Cargar con todas las cargas

**Files:**
- Create: `src/features/carga/esquemas.ts`, `src/features/carga/acciones.ts`, `src/features/carga/CargaDialog.tsx`, `src/features/carga/SelectorAnimales.tsx`
- Test: `tests/db/carga.test.ts`, `tests/e2e/carga.spec.ts`

**Interfaces:**
- Consumes: `validarFechaEvento` y `categoriaEn` (Task 3); tablas de la Task 2.
- Produces: server actions que devuelven `{ok: true, mensaje} | {ok: false, error}`:
  - `cargarNacimiento({madreId, fecha, sexo, pesoNacer, caravana?, padreId?, tipoParto, obs?})`. Sin caravana, genera una provisoria `P-0001`, `P-0002`… con `provisoria=true`. Sin padre, usa el toro del último evento `servicio` de la madre. El evento va con `tipo='nacimiento'` en la cría y `tipo='parto'` en la madre.
  - `cargarPesada({animalId, fecha, kg})` → mensaje con ganancia diaria desde la pesada anterior, en el formato de la v5: `Pesada guardada: 0631 60 kg · 1,20 kg/día desde el 30/11/26`.
  - `cargarSanidad({animalIds, fecha, producto, tipo:'vacuna'|'tratamiento'|'antiparasitario', dosis?})`
  - `moverPotrero({animalIds, potreroId, fecha})`
  - `cargarTacto({animalId, fecha, prenada, condicionCorporal})`
  - `cargarDestete({animalIds, fecha, kgPromedio | kgPorAnimal: Record<id,kg>})`
  - `cargarCompra({cantidad, categoria, raza, kgPromedio, precioKg, primeraCaravana, potreroId, fecha, vendedor?, dte?})`: crea los animales, una operación y un egreso "Compra de hacienda".
  - `cargarVenta({animalIds, fecha, kgTotal?, precioKg, contraparte?, comisionPct, dte?})`: reparte los kilos en proporción al último peso, crea la operación con sus ítems, el ingreso "Venta de hacienda" y el egreso "Comisiones y guías", y pasa los animales a `vendido`.
  - `cargarBaja({animalId, fecha, causa, detalle?})`
  - `asignarCaravana({animalId, caravana, fecha})`: reemplaza una caravana provisoria o perdida y deja el registro en `caravanas_historial`.
- Selector de animales: por caravana (lista separada por comas), por categoría o por potrero, igual que en la v5.

- [ ] **Step 1: Tests que fallan (base).**
```ts
expect(await cargarNacimiento({madreId:vaca, fecha:'2026-09-10', sexo:'M', pesoNacer:34})).toMatchObject({ok:true})
// cría con caravana provisoria P-0001 y padre = toro del servicio de la madre
expect(await cargarNacimiento({...,madreId:ternera2026})).toEqual({ok:false,error:'La madre tendría menos de 15 meses'})
expect(await cargarPesada({animalId:vendido, fecha:'2026-11-01', kg:200})).toEqual({ok:false,error:'El animal ya no está en el rodeo en esa fecha'})
expect(await cargarCompra({...primeraCaravana:'0452'})).toEqual({ok:false,error:'La caravana 0452 ya está en uso en el rodeo'})
// venta de 2 animales de 200 y 300 kg estimados con kgTotal 550 → 220 y 330 kg, 1 ingreso, 1 egreso de comisión y estado vendido
// asignarCaravana pasa P-0001 a 0631 y deja fila en caravanas_historial
```
- [ ] **Step 2:** `npx vitest run tests/db/carga.test.ts`. Esperado: FAIL.
- [ ] **Step 3:** Implementar los esquemas zod y las acciones. Cada acción valida con `validarFechaEvento`, escribe en una sola transacción (función RPC de Postgres cuando toca más de una tabla: venta, compra y nacimiento) y llama a `revalidatePath`.
- [ ] **Step 4:** Implementar `CargaDialog`:
  - el menú de 12 opciones de la v5, sin "Entrega de balanceado" (va en el plan 2) y con "Carga escrita: próximamente";
  - un formulario por acción, con los textos de la v5;
  - toast con el `mensaje` al terminar.
- [ ] **Step 5: e2e.** Desde la lista: marcar 3 terneros, Mover al Potrero 3, y la lista muestra los 3 en el Potrero 3. Cargar un nacimiento desde el botón Cargar y verlo en las crías de la madre.
- [ ] **Step 6:** PASS. Commit `feat: todas las cargas del botón Cargar`.

### Task 7: Finanzas básicas e importación de GastosBot

**Files:**
- Create: `src/app/(app)/finanzas/page.tsx`, `src/features/finanzas/acciones.ts`, `src/features/importar/gastosbot.ts`, `src/app/(app)/configuracion/importar/page.tsx`
- Test: `tests/domain/gastosbot.test.ts`, `tests/e2e/finanzas.spec.ts`

**Interfaces:**
- Produces:
  - `guardarMovimiento(m)` y `borrarMovimiento(id)`, solo admin;
  - `parseGastosBot(texto: string, categorias: string[]): {items: MovimientoNuevo[]} | {error: string}`, que detecta `;` o `,`, columnas por nombre (fecha/date, tipo/type, categoría/rubro, monto/importe/amount, descripción/concepto), fechas `DD/MM/AAAA` y `AAAA-MM-DD`, y montos con formato `1.250.000,00`;
  - `importarMovimientos(items, origen:'gastosbot')`, idempotente con `clave_externa = hash(fecha|monto|concepto)`.

- [ ] **Step 1: Tests que fallan.**
```ts
const r = parseGastosBot('fecha;tipo;categoria;monto;descripcion\n05/11/2026;egreso;Alimento;"1.250.000,00";Rollos', cats)
expect(r.items[0]).toEqual({fecha:'2026-11-05',tipo:'out',categoria:'Alimento',monto:1250000,concepto:'Rollos'})
expect(parseGastosBot('a,b\n1,2',cats)).toEqual({error:'No encontré las columnas de fecha y monto.'})
// e2e: importar el mismo CSV dos veces deja 1 movimiento, no 2
```
- [ ] **Step 2:** FAIL. **Step 3:** Implementar. La página de Finanzas tiene la lista con filtros, edición y borrado, como la pestaña Movimientos de la v5, y los indicadores de ingresos, egresos y resultado de los últimos 12 meses. **Step 4:** PASS. **Step 5:** Commit `feat: finanzas básicas e importación de GastosBot`.

### Task 8: Planilla modelo e importación del historial

**Files:**
- Create: `src/features/importar/plantilla.ts`, `src/features/importar/planilla.ts`, `src/features/importar/acciones.ts`, sección en `src/app/(app)/configuracion/importar/page.tsx`
- Test: `tests/domain/planilla.test.ts`, `tests/db/importar.test.ts`

**Interfaces:**
- Produces:
  - `generarPlantilla(): ArrayBuffer`, un `.xlsx` con las hojas
    - `Instrucciones`,
    - `Animales` (caravana, sexo H/M, raza, nacimiento, nacimiento_aproximado SI/NO, madre_caravana, padre_caravana_o_nombre, peso_nacer, origen nacido/comprado, estado activo/vendido/baja, potrero),
    - `Partos` (madre_caravana, fecha, cria_caravana),
    - `Pesadas` (caravana, fecha, kg),
    - `Sanidad` (caravana o categoría, fecha, producto, tipo),
    - `Ventas` (caravana, fecha, kg, precio_kg, comprador, dte),
    - `Bajas` (caravana, fecha, causa),
    - con validación de datos en las columnas de lista y 2 filas de ejemplo por hoja;
  - `leerPlanilla(buf): {filas: PlanillaFilas, errores: ErrorFila[]}`, donde `ErrorFila = {hoja, fila, mensaje}`;
  - `previsualizar(filas, existentes): {nuevos: {animales, eventos}, actualizados, errores}`;
  - `importarPlanilla(filas)`, en dos pasadas: crea los animales y después resuelve madre y padre por caravana, sin importar el orden de las filas. Es idempotente con `clave_externa = hoja|fila-normalizada`.

- [ ] **Step 1: Tests que fallan.**
```ts
// cría en la fila 2 y madre en la fila 5 → la cría queda con madre_id de la madre
// misma planilla importada 2 veces → mismo conteo de animales y eventos
// madre_caravana inexistente → errores contiene {hoja:'Animales', fila:3, mensaje:'La madre 0999 no existe en la planilla ni en el sistema'}
// fecha '31/02/2015' → error 'Fecha inválida'
// caravana activa repetida en la planilla → error 'Caravana 0452 repetida entre animales activos (filas 4 y 9)'
```
- [ ] **Step 2:** FAIL. **Step 3:** Implementar con `xlsx`. La pantalla tiene: descargar la plantilla, subir el archivo, un resumen ("142 animales nuevos, 410 eventos, 3 errores"), la tabla de errores con hoja y fila, y el botón "Importar" (deshabilitado si hay errores bloqueantes). **Step 4:** PASS. **Step 5:** Commit `feat: planilla modelo e importación del historial`.

### Task 9: Exportación, respaldo, actividad y usuarios

**Files:**
- Create: `src/features/exportar/excel.ts`, `src/app/api/exportar/route.ts`, `.github/workflows/respaldo.yml`, `src/app/(app)/configuracion/{establecimiento,usuarios,actividad}/page.tsx`
- Test: `tests/db/exportar.test.ts`, `tests/e2e/permisos.spec.ts`

**Interfaces:**
- Produces:
  - `exportarTodo(establecimientoId): ArrayBuffer`, con las mismas hojas que la plantilla más `Movimientos` y `Potreros`. Se puede reimportar sin errores, con el test de ida y vuelta.
  - Workflow diario a las 03:17 hora de Argentina (`17 6 * * *` UTC). Hace `pg_dump` con `SUPABASE_DB_URL` (secreto de GitHub), comprime y sube el archivo como artifact con retención de 30 días.
  - La página Actividad lista `auditoria` traducida a texto ("Nacho cargó una pesada en 0631").
  - La página Usuarios invita, cambia el rol y quita usuarios.

- [ ] **Step 1: Tests que fallan.**
  - Exportar e importar en un establecimiento vacío deja los mismos conteos.
  - e2e: con un empleado, Finanzas y Configuración no aparecen en el menú y `/finanzas` redirige a `/ganaderia`.
- [ ] **Step 2:** FAIL. **Step 3:** Implementar. **Step 4:** PASS. **Step 5:** Commit `feat: exportación, respaldo, actividad y usuarios`.

### Task 10: Publicación

**Files:**
- Create: `README.md` (instrucciones para Nacho), `.env.example`
- Test: `tests/e2e/humo.spec.ts`, que corre contra la URL publicada

- [ ] **Step 1:** En Supabase, correr la migración `0001_nucleo.sql` desde el SQL Editor y activar el email de invitación.
- [ ] **Step 2:** En Vercel, importar el repositorio de GitHub y cargar las variables `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY` y `SUPABASE_SERVICE_ROLE_KEY`.
- [ ] **Step 3:** En GitHub, cargar el secreto `SUPABASE_DB_URL` y correr el workflow de respaldo a mano una vez. Esperado: un artifact `.sql.gz` de más de 0 bytes.
- [ ] **Step 4:** `BASE_URL=https://<proyecto>.vercel.app npx playwright test humo`. Recorre: ingresar, crear el campo, cargar un animal, verlo en la lista, exportar. Esperado: PASS.
- [ ] **Step 5:** Commit `docs: publicación y README`.
