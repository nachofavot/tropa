# Tropa — Plan 2: gestión completa

> **For agentic workers:** REQUIRED SUB-SKILL: superpowers:executing-plans. Steps use checkbox (`- [ ]`) syntax.

**Goal:** completar todos los módulos del diseño (sección 6) sobre los datos reales: Inicio, Potreros, Ganadería ampliada, Reproducción, Sanidad, Engorde, Manga, Finanzas avanzadas, Maquinaria, Reportes, Avisos, calendario, catálogo público, fotos, cargas nuevas y carga escrita por reglas; más los pedidos de Nacho del 01/12 (contadores separados de terneros y terneras, modo oscuro).

**Architecture:** los análisis se calculan en memoria sobre una foto del rodeo (`cargarRodeo(tx, est, hoy)` → animales + eventos agrupados) con funciones puras en `src/domain/` portadas del prototipo v5. Nada calculado se guarda. Las tablas nuevas van en `supabase/migrations/0002_gestion.sql` con el mismo patrón de auditoría y RLS. Gráficos en SVG propio, sin librerías.

**Tech Stack:** igual que el plan 1. Open-Meteo (sin clave) para el pronóstico y la alerta de calor; dolarapi.com (sin clave) para el dólar de referencia, con carga manual como respaldo.

**Spec:** `docs/superpowers/specs/2026-11-30-tropa-design.md`

## Global Constraints

- Español rioplatense en toda la interfaz; plata con `formatoPlata`, kilos con `formatoKg`.
- El empleado no ve plata: Finanzas, Reportes y Configuración solo admin; costos ocultos en Engorde y Sanidad.
- IA sigue diferida (spec §12): asistente y lectura de fotos de facturas muestran "próximamente".
- Producción se publica desde `main`: este plan trabaja en la rama `plan-2` y se une recién cuando Nacho corrió `0002_gestion.sql` en Supabase.
- Pasto por satélite necesita una cuenta de imágenes satelitales: queda como "próximamente" con el punto de conexión listo.

## Review Focus

1. Campo vacío o recién importado (sin pesadas, sin destetes, sin servicio): ninguna pantalla puede romper ni dividir por cero.
2. Animales con fechas aproximadas o sin madre: las estadísticas los saltean sin error.
3. Empleado entrando por URL a pantallas de plata: redirige.
4. Modo oscuro: todo legible (gráficos con variables CSS, sin blancos fijos).
5. Catálogo público: solo expone caravana, sexo, raza, nacimiento, último peso y foto.

## Tasks

1. **Pedidos de Nacho:** contadores Toros / Terneros / Terneras separados; modo oscuro (claro, oscuro, automático) sin parpadeo.
2. **Base de datos 0002** + `cargarRodeo` + dominio (`rodeo.ts`: estadísticas por vaca, índice de destete, parición por tramos, descarte, reposición, armado de servicio, indicadores, stock a una fecha, simulador). Tests de dominio y de base.
3. **Gráficos** (`Barras`, `Lineas`, `Dona`) y **Inicio** (indicadores, decisiones sugeridas, precios de referencia, próximos trabajos, evolución del stock, ingresos y egresos).
4. **Ganadería ampliada:** pestañas Movimientos, Pesadas (ganancia diaria), Recuento a campo, Guías y cuadre de existencias; catálogo de venta desde la selección; página pública `/catalogo/[token]`; foto en la ficha.
5. **Potreros:** mapa esquemático con carga animal (EV/ha), lluvias, recuentos; pasto por satélite "próximamente".
6. **Reproducción:** servicio en curso (asignación, consanguinidad, armado automático), parición en tramos de 21 días, valor genético, descarte, reposición, toros, ranking de madres, campañas.
7. **Sanidad:** calendario de trabajos, plan anual, insumos y stock, mortandad y costos.
8. **Engorde:** tandas, entregas de balanceado, proyección al peso objetivo, conversión, costo por kilo, curva, mejores y peores, alerta de calor.
9. **Manga:** caravana tras caravana (pesar, vacunar, tactar con condición corporal, destetar, mover, observar) con deshacer.
10. **Finanzas avanzadas:** resumen en pesos, dólares o kilos de ternero; por campaña; presupuesto; cheques; exportación para el contador.
11. **Maquinaria:** equipos, mantenimientos y alertas por fecha u horas.
12. **Reportes:** resumen ejecutivo, indicadores, máquina del tiempo, simulador a 5 años, informe mensual.
13. **Avisos y configuración:** avisos calculados (campana con contador), precios y objetivos, módulos; cargas nuevas (balanceado, lluvia, gasto o ingreso) y carga escrita por reglas.
14. **Cierre:** README (correr 0002), e2e de humo por pantalla, revisión final, unir a `main`.
