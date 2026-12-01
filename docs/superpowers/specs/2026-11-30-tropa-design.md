# Tropa — Sistema de gestión ganadera

Diseño del sistema real · 30/11/2026 · Nacho y Claude

## 1. Para qué y por qué

El campo de la familia de Nacho tiene un rodeo de cría con recría de vaquillonas y encierre corto de terneros con balanceado. Hoy las decisiones se toman a ojo y el historial está en papel desde 2010. Los gastos de 2026 están en GastosBot.

Queremos un solo sistema que:

- registre cada animal con su caravana SENASA y toda su historia (genealogía, partos, pesadas, sanidad, lotes, compras, ventas, bajas);
- junte la plata (ingresos y egresos) con la hacienda que la generó;
- convierta esos datos en decisiones: qué vacas descartar, qué terneras retener, qué toro poner a cada vaca, cuándo vender del encierre y cuánto balanceado comprar;
- sea profesional y vendible más adelante a otros productores.

El prototipo publicado (versión 5) es la referencia de funciones y de estilo. Todo lo que muestra entra en el sistema real, salvo lo indicado en "Fuera de alcance".

## 2. Objetivos, no objetivos y anti-objetivos

**Objetivos**
- Cargar el historial completo desde 2010 sin perder nada, con respaldo automático.
- Carga rápida en el día a día: botón "+ Cargar", modo manga, acciones en grupo y carga escrita.
- Todos los análisis del prototipo, calculados con datos reales.
- Uso desde la compu y el celular, con usuario y contraseña.
- Varios campos y usuarios desde el diseño, para poder venderlo después.

**No objetivos (por ahora)**
- Agricultura, acopio y granos.
- IATF, ecografías, huella de carbono, hacienda de terceros y socios (Nacho los descartó: no se dedican a eso).
- Funcionamiento sin conexión (siempre hay señal o se carga después).
- App nativa de tienda. Se instala como app web desde el navegador (PWA).

**Anti-objetivos (sería un fracaso aunque funcione)**
- Perder datos cargados o depender de un solo lugar para guardarlos.
- Que cargar sea más lento que el papel.
- Que se vea "hecho por IA". El estilo es el aprobado en la versión 5: blanco, verde oliva, menú lateral, pestañas, detalle al costado.
- Números que no se puedan rastrear: cada indicador tiene que poder abrirse hasta los animales o movimientos que lo componen.

## 3. Enfoques considerados

| Enfoque | Ventajas | Desventajas |
|---|---|---|
| **Next.js + Supabase (Postgres) + Vercel** (elegido) | Base relacional ideal para genealogía, cruces y reportes; usuarios, permisos y fotos incluidos; gratis para arrancar; vendible | Hay que crear cuentas; el plan gratis de Supabase pausa el proyecto tras 7 días sin uso |
| Firebase | Gratis y simple | Base no relacional: genealogía y reportes incómodos y lentos |
| Prototipo con guardado en Claude | Lo más rápido | Atado a Claude, no vendible, migración posterior |

Nacho delegó la elección. Se eligió el primero por la naturaleza relacional de los datos y por el objetivo de vender.

## 4. Arquitectura

- **Frontend y servidor:** Next.js (App Router) con TypeScript. Renderizado en el servidor para listados grandes y acciones de servidor para la carga.
- **Base de datos:** Supabase Postgres. Seguridad por filas (RLS): cada fila pertenece a un establecimiento y solo la ven sus miembros.
- **Usuarios:** Supabase Auth, con email y contraseña. Roles: Administrador (todo) y Empleado (rodeo, sanidad, pesadas y manga; no ve finanzas ni configuración).
- **Fotos y archivos:** Supabase Storage (fotos de animales y eventos, facturas, planillas escaneadas).
- **Publicación:** Vercel, con el repositorio en GitHub. Dominio propio opcional más adelante.
- **IA:** API de Claude, del lado del servidor, para:
  - leer facturas y planillas en foto;
  - la carga escrita en lenguaje natural;
  - el asistente de consultas.

  La clave nunca llega al navegador.
- **Datos externos:**
  - dólar: API pública gratuita;
  - clima y pronóstico: Open-Meteo, gratuito;
  - precios de hacienda de Cañuelas: lectura diaria de la publicación del mercado, con carga manual como respaldo;
  - pasto por satélite: imágenes Sentinel-2 (Copernicus, gratuito, requiere cuenta).

  Cada uno se actualiza con una tarea programada diaria.
- **Avisos por WhatsApp:** WhatsApp Cloud API de Meta. Requiere un número y verificar la cuenta comercial. Se construye completo y se activa cuando el número esté listo. Mientras tanto los avisos se ven en el sistema y llegan por email.
- **Gráficos:** SVG propios, con el mismo estilo del prototipo y animaciones suaves.
- **Respaldo:**
  - copia diaria de la base completa a un archivo, guardada fuera de Supabase con una tarea programada en GitHub;
  - botón "Exportar todo a Excel" en Configuración.

  Esto cubre que el plan gratis no incluye respaldos.

## 5. Modelo de datos

Todas las tablas llevan `establecimiento_id`, `creado_por`, `creado_en` y `actualizado_en`. Los borrados son lógicos (`borrado_en`), para poder deshacer y auditar.

- **establecimientos:** nombre, RENSPA, CUIG, localidad, moneda y precios de referencia propios.
- **miembros:** usuario, establecimiento y rol.
- **potreros:** nombre, uso, recurso forrajero, hectáreas, polígono opcional (mapa) y orden en el mapa esquemático.
- **animales:**
  - identificación: id interno, caravana visual, caravana SENASA completa, apodo, sexo, raza y fecha de nacimiento (exacta o aproximada);
  - genealogía: madre_id y padre_id, que pueden quedar vacíos;
  - otros datos: peso al nacer, si es toro, origen (nacido, comprado o importado del papel), potrero actual, estado (activo, vendido o baja), marca de reposición y foto.
  - La categoría (vaca, vaquillona, ternera, ternero, toro) no se guarda: se calcula por fecha y eventos.
- **caravanas_historial:** reposición de caravanas perdidas, para no perder la trazabilidad si cambia el número.
- **eventos:** una tabla única con `tipo` y `datos` estructurados. Tipos: nacimiento, parto, pesada, vacuna, tratamiento, tacto, servicio, destete, cambio de potrero, compra, venta, baja, observación, señalada y entrada o salida del encierre. Cada evento tiene fecha, animal, foto opcional y usuario. Es la fuente de verdad de la historia.
- **pesadas:** índice rápido derivado de los eventos para curvas y ganancia diaria.
- **temporadas_servicio:** año, fechas de inicio y fin, y asignaciones de hembra y toro.
- **tandas_encierre:** fecha de entrada, peso objetivo, animales, entregas de balanceado y pesadas.
- **operaciones_hacienda:** compras y ventas como operación, con DT-e, comprador o vendedor, comisión y kilos totales, más sus ítems (animal, kilos, precio).
- **movimientos_financieros:** fecha, tipo, categoría, concepto, monto, moneda, origen (manual, importado de GastosBot, factura con IA), y vínculo opcional a una operación de hacienda, un potrero o una tanda.
- **categorías y presupuestos:** el presupuesto es anual por categoría.
- **cheques:** número, banco, tercero, monto, vencimiento y estado.
- **insumos:** producto, unidad, stock y movimientos de stock (compras y aplicaciones).
- **máquinas y mantenimientos.**
- **lluvias:** por potrero y fecha.
- **recuentos:** conteo por potrero y diferencias.
- **calendario:** trabajos planificados con su selección de animales (por categoría, potrero o lista) y el estado hecho o pendiente.
- **catálogos de venta:** con un enlace público de solo lectura para compartir.
- **avisos_config y avisos_enviados.**
- **auditoría:** quién, qué, cuándo, antes y después, para todas las tablas.
- **precios_referencia:** dólar y hacienda por día.

Los análisis se calculan con consultas y vistas: índices reproductivos, parición por tramos, valor genético, descarte, reposición, engorde, indicadores, simulador y máquina del tiempo. No se guardan números calculados que puedan desincronizarse.

## 6. Módulos

Iguales al prototipo versión 5, con datos reales:

1. **Dashboard:** indicadores, decisiones sugeridas, precios de referencia, próximos trabajos, evolución del stock e ingresos y egresos.
2. **Campo y potreros:**
   - mapa esquemático y mapa satelital opcional, donde se dibujan los potreros;
   - carga animal y lluvias;
   - pasto por satélite.
3. **Ganadería:** inventario y composición, animales con selección múltiple, movimientos, pesadas, recuento a campo, guías SENASA y cuadre de existencias.
4. **Ficha del animal:**
   - datos, foto e índice genético;
   - resumen, crías, árbol genealógico e historial editable;
   - balance de por vida y parto probable.
5. **Engorde a corral:** tandas, proyección, simulador, momento de venta, conversión, costo por kilo, curva, mejores y peores, y alerta de calor con el pronóstico real.
6. **Modo manga:** pesar, vacunar, tactar con condición corporal, destetar, mover y observar, caravana tras caravana, con deshacer.
7. **Reproducción:**
   - servicio en curso con control de consanguinidad, armado automático y condición corporal;
   - parición en tramos de 21 días;
   - valor genético;
   - descarte, reposición, campañas, toros y ranking de madres.
8. **Sanidad:** calendario, plan anual, stock de insumos, mortandad y costos.
9. **Finanzas:** resumen en pesos, dólares o kilos de ternero; movimientos editables; por campaña; presupuesto; cheques; exportación para el contador.
10. **Maquinaria:** equipos, mantenimientos y alertas.
11. **Reportes:** resumen ejecutivo, indicadores y zona, máquina del tiempo, simulador a 5 años e informe mensual automático.
12. **Asistente IA:** consultas en lenguaje natural sobre los datos del campo.
13. **Configuración:**
   - establecimiento, potreros y usuarios con permisos;
   - precios y categorías, módulos y avisos;
   - actividad, importación, exportación y respaldo.

En todas las pantallas está el botón "+ Cargar", con estas cargas:
- nacimiento, pesada, vacuna o tratamiento y cambio de potrero;
- tacto, destete, compra, venta y baja;
- gasto o ingreso, entrega de balanceado y lluvia;
- factura con IA y carga escrita.

## 7. Importación del historial (prioridad para empezar a usarlo)

- **Planilla modelo:** un Excel o Google Sheets con hojas de animales, partos, pesadas, sanidad, ventas y bajas, con listas desplegables e instrucciones. Se puede completar antes de que el sistema esté publicado, así la carga no espera.
- **Importador:** sube la planilla, valida (caravanas repetidas, madres inexistentes, fechas imposibles) y muestra un resumen. Hay que confirmarlo antes de guardar. Es repetible: lo ya importado no se duplica.
- **Fotos de planillas en papel:** la IA lee la foto y propone filas en la misma revisión del importador.
- **GastosBot:** importa su CSV y reconoce las columnas.
- **Animales sin datos completos:** las fechas aproximadas y los padres desconocidos están permitidos y quedan marcados.

## 8. Calidad

- Pruebas automáticas de los cálculos clave: categorías por fecha, parentesco, índices, parición, engorde, cuadre de existencias e importador.
- Pruebas de punta a punta de cada carga y de los permisos del rol Empleado.
- Revisión visual en compu y celular de cada pantalla.

## 9. Costos estimados

- Para arrancar: 0 USD (planes gratis de Supabase, Vercel y GitHub).
- API de Claude para las funciones de IA: unos pocos dólares por mes con el uso de un campo.
- Si se vende a otros campos: Supabase Pro, unos 25 USD por mes; Vercel Pro opcional.
- WhatsApp Cloud API: cobra por conversación según la tarifa de Meta.

## 10. Lo que necesita Nacho

- Crear cuentas gratuitas en GitHub, Supabase y Vercel, y dar acceso para publicar.
- Para la IA: una clave de la API de Anthropic.
- Para WhatsApp: un número dedicado y la verificación de Meta (puede ser después).
- Para el satélite: una cuenta de Copernicus (puede ser después).

## 11. Decisiones tomadas por Claude (revisar)

1. La categoría de cada animal se calcula y no se carga a mano. Así nunca queda desactualizada.
2. Una tabla única de eventos como historia del animal, con índices derivados para la velocidad.
3. Borrado lógico y auditoría completa: nada se pierde ni aunque se borre por error.
4. Animales sin caravana todavía (terneros al pie) con un número provisorio, que se reemplaza en la señalada sin perder la historia.
5. Respaldo diario propio, además de la exportación a Excel.
6. Nombre de trabajo "Tropa" y logo de la versión 5, hasta que se defina la marca definitiva.
7. Si un dato externo falla (dólar, precios, clima), el sistema usa el último valor conocido y lo indica. Nunca inventa.

## 12. Cambios en la aprobación (30/11/2026)

- Nacho aprobó el diseño y ya tiene las cuentas de GitHub, Supabase y Vercel.
- **Las funciones con IA quedan para después**, porque por ahora no hay clave de la API: lectura de facturas y planillas en foto, carga escrita en lenguaje natural y asistente.
  - Mientras tanto, la carga escrita usa el intérprete por reglas del prototipo, sin IA.
  - La importación funciona con planilla y CSV.
  - El asistente y la lectura de fotos se muestran como "próximamente".
  - El código deja el punto de conexión listo para activarlos con solo agregar la clave.

## 13. Lo que queda a criterio de quien construye

Estructura de carpetas y componentes, librerías menores, nombres de columnas, índices de la base y estrategia de caché, siempre que respete este documento.
