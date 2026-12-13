# Diseño de SECHUB

Sistema visual del frontend (`apps/web`) después del rediseño de noviembre de 2026 (rama `feat/rediseno-ui`). Para el comportamiento que la interfaz tiene que respetar, ver `docs/adr/0002-permisos-por-abogado-responsable.md` y `apps/api/src/authorization.ts`.

Punto de partida: base neutra, un solo color de acción (casi negro) y color semántico reservado a estados, alertas y tipos de audiencia. El rasgo propio es el par **carátula + expediente**: se muestra igual en la tabla, el tablero, el popover, el feed y el detalle (carátula en semibold y expediente en gris y tabular), porque es la unidad de trabajo del estudio.

## Estilos

CSS propio con tokens en `:root`, sin Tailwind ni librerías de componentes. Los archivos están en `apps/web/src/styles/`:

| Archivo | Contenido |
|---|---|
| `tokens.css` | Colores, espaciado, radios, tipografía, sombras, movimiento y layout |
| `base.css` | Reset, controles de formulario, foco visible, `prefers-reduced-motion` |
| `primitives.css` | Botones, pills, chips, avatar, pestañas, control segmentado, popover, menú, panel lateral, modal, toast y estados vacíos |
| `forms.css` | Campos y pantallas previas a la sesión |
| `shell.css` | Sidebar, topbar, encabezado de página, búsqueda Ctrl+K y drawer en mobile |
| `carpetas.css`, `detalle.css`, `tablero.css`, `calendario.css`, `actas.css`, `inicio.css`, `equipo.css` | Una hoja por pantalla |

## Tokens

### Color

| Token | Valor | Uso |
|---|---|---|
| `--canvas` | `#fafafa` | Fondo de la app |
| `--surface` | `#ffffff` | Tarjetas, tabla, sidebar, paneles |
| `--subtle` / `--selected` | `#f4f4f5` / `#ececee` | Hover, ítem activo, fila seleccionada |
| `--border` / `--border-strong` | `#e4e4e7` / `#d4d4d8` | Bordes y controles |
| `--text` / `--text-2` / `--text-3` | `#18181b` / `#52525b` / `#71717a` | Texto, secundario y metadata. Los tres pasan AA sobre blanco y sobre `--canvas` |
| `--primary` | `#18181b` | Única acción primaria ("Nueva carpeta", "Vincular", "Mover a…"). También es el color del foco |

**Estados del caso.** Pill con borde y fondo suave, nunca con relleno saturado:

| Estado | Fondo | Borde | Texto |
|---|---|---|---|
| En trámite | `#eff6ff` | `#bfdbfe` | `#1d4ed8` |
| Conciliado | `#f0fdf4` | `#bbf7d0` | `#15803d` |
| Desestimado | `#fef2f2` | `#fecaca` | `#b91c1c` |
| Archivado y neutros | `#f4f4f5` | `#e4e4e7` | `#3f3f46` |
| Alerta (audiencia en menos de 48 hs, pendiente, nueva fecha) | `#fffbeb` | `#fde68a` | `#b45309` |

**Tipos de audiencia.** Tinte suave, con borde del mismo tono; ninguno coincide con la acción primaria:

| Tipo | Fondo | Borde | Texto |
|---|---|---|---|
| SECLO | `#f5f3ff` | `#ddd6fe` | `#6d28d9` |
| Judicial | `#f0f9ff` | `#bae6fd` | `#0369a1` |
| Accidente | `#fff1f2` | `#fecdd3` | `#be123c` |
| Comunicación | `#f0fdfa` | `#99f6e4` | `#0f766e` |
| Mediación | `#fffbeb` | `#fde68a` | `#b45309` |
| Consulta | `#f4f4f5` | `#e4e4e7` | `#3f3f46` |

El catálogo de la base trae colores saturados para cada tipo; la interfaz los ignora y usa estos tintes.

**Sector.** No lleva color: va como texto neutro. Solo el tablero tiñe muy levemente el encabezado de cada columna (`--col-comunicaciones` `#f8f5ef`, `--col-seclo` `#f1f4f8`, `--col-redaccion` `#f5f2f8`, `--col-procesal` `#f1f5f2`, `--col-verticales` `#f4f4f5`) para ubicarse, sin competir con los estados.

### Tipografía

Inter Variable, servida desde la app (`@fontsource-variable/inter`), con la sans del sistema como respaldo. Expedientes, fechas, horas y contadores usan la clase `.num` (`font-variant-numeric: tabular-nums`).

| Rol | Tamaño | Peso | Tracking |
|---|---|---|---|
| Título de página | 24px | 600 | −0.02em |
| Carátula grande (detalle) | 20px | 600 | −0.01em |
| Sección | 16px | 600 | 0 |
| Texto | 14px | 400 | 0 |
| Tabla | 13px | 400 (carátula 600) | 0 |
| Metadata | 12px | 400, en `--text-3` | 0 |
| Etiquetas de sección del sidebar y columnas del tablero | 11–12px | 600, en mayúsculas | +0.05em |

### Espaciado, radios y elevación

- **Espaciado** en base 4: 4, 8, 12, 16, 20, 24, 32 y 40 px.
- **Radios:** 6px en controles, 8px en cards, 12px en paneles y 999px en pills.
- **Elevación:** `--shadow-sm` en cards, `--shadow-pop` en popovers y modales, y `--shadow-panel` en el panel lateral.

### Movimiento

- **Curva:** `cubic-bezier(0.22, 1, 0.36, 1)`, sin rebote, el equivalente CSS de un resorte críticamente amortiguado. Duraciones de 120 ms (hover y presión) y 220 ms (entradas).
- **Panel lateral:** entra y sale por la derecha, por el mismo camino.
- **Popovers y menús:** se abren desde el botón que los dispara (`transform-origin`).
- **Botones:** responden al presionar (`scale(0.98)`).
- **Arrastre en el tablero:** la card sigue al puntero 1:1 y respeta el punto donde se la agarró. Si no se suelta en un destino válido, vuelve a su lugar por el mismo camino.
- **`prefers-reduced-motion`:** todo pasa a cambios instantáneos.
- **`prefers-reduced-transparency`:** la topbar translúcida pasa a sólida.

### Layout

- **Sidebar:** 264px, o 64px colapsado; en menos de 768px se vuelve un drawer.
- **Topbar:** 56px, fija y translúcida.
- **Contenido:** ocupa todo el ancho, con márgenes laterales de 24px (16px en mobile).
- **Ancho mínimo soportado:** 390px (RNF06).

## Íconos

Solo `lucide-react`, siempre a través de `<Icon as={…} />` (`apps/web/src/components/primitives/Icon.tsx`): trazo 1.5, `currentColor`, 16px en tablas y botones y 18–20px en la navegación. Los botones que solo tienen ícono usan `<IconButton label="…" />`, que obliga a dar un nombre accesible.

| Antes (emoji) | Ahora (Lucide) | Dónde |
|---|---|---|
| 🏠 | `House` | Inicio |
| 📁 | `FolderOpen` | Carpetas, búsqueda global |
| 📅 | `CalendarDays` | Calendario, contador de audiencias en el tablero |
| 📋 | `FileText` | Actas, contador de actas en el tablero |
| 👥 | `Users` | Equipo |
| ⚖️ | `Scale` | Marca en el sidebar |
| ➕ | `Plus` | Nueva carpeta, Nueva audiencia, Cargar acta |
| 📂 "Abrir carpeta" | (se elimina) · `PanelRight`, `Maximize2` | Ahora se hace clic en la fila; el menú ofrece "Abrir en panel" y "Abrir en página completa" |
| ✏️ | `Pencil` | Reprogramar o reasignar |
| 🔗 | `Link2` | Vincular a carpeta, link de reunión |
| 👤 | `User` | Abogado que asiste (popover) |
| 📝 Bitácora | `History` | Pestaña Bitácora |
| 🎉 (sin actas) | `FileText` en el estado vacío | Actas |
| ✕ | `X` | Cerrar modal, panel y popover, quitar filtro |

Además: `Search`, `ListFilter`, `List`, `KanbanSquare`, `Clock`, `MoreVertical`, `LogOut`, `ChevronsUpDown`, `PanelLeftClose`, `PanelLeftOpen`, `Menu`, `ArrowRightLeft`, `CalendarPlus`, `UserPlus`, `UserRoundCog` y `CircleCheck`.

## Qué se tomó de cada referencia

Las imágenes están en `docs/design/referencias/` (no versionadas).

| # | Referencia | Qué se tomó | Qué no |
|---|---|---|---|
| 1 | BordUp, kanban | Columnas con encabezado tintado y contador; card con divisor y pie con contadores; detalle en panel lateral | Fotos de personas, colores de departamento en el sidebar |
| 2 | Dashboard de actividades | Feed con avatar, acción, chip tintado del tipo de evento y filtro "Mostrar"; panel lateral derecho (con las próximas audiencias en lugar de "Your Frequent Contacts") | La perspectiva inclinada y el sidebar negro |
| 3 | Umb, calendario | Popover del evento con fecha, carpeta, abogado y notas; panel lateral con mini calendario y "Calendarios" por abogado | La barra azul saturada, los botones en mayúsculas y "Delete" |
| 4 | Gyaan, filtros | Constructor de condiciones ("Responsable es…") y vistas guardadas como pestañas secundarias | Grupos anidados And/Or, "Group by", "Fields" |
| 5 | Relivand | Pestañas por estado subrayadas, etiquetas de sección del sidebar en mayúsculas pequeñas, hover de fila | El banner "Upgrade" y el acento rosa |
| 6 | Untitled UI, calendario | Badge de fecha, título con rango, control segmentado, eventos con fondo tintado y borde del mismo tono; breadcrumb y título grande; contadores a la derecha en el sidebar | Fondo con foto, ventana estilo macOS |
| 7 | Nozti CRM | Layout general: sidebar fijo con colapso, topbar con búsqueda y CTA casi negro; toolbar con Filtrar, Ordenar por y toggle de vista; tabla densa con pills de borde suave, avatar del responsable, menú kebab y paginación | Montos, facturación, la hotline del pie y las fotos |

## Permisos en pantalla

La regla real vive en la API. La interfaz solo oculta lo que el servidor rechazaría, con los helpers de `apps/web/src/components/ui.tsx`, que cubre `permisos.test.ts`.

- **Lo que no se puede hacer se oculta, no se deshabilita.** El asistente no ve "Nueva carpeta". Equipo es solo del titular. Las acciones masivas y "Reasignar responsable" también son del titular.
- **Un dato que no se puede editar va como texto con contexto.** Por ejemplo, estado y sector con "El estado y el sector los cambia Herrera o el titular del estudio", nunca un select bloqueado.
- **Quien cubre a un colega** ve número y carátula de la audiencia, pero no "Ver carpeta".
- **En el tablero** solo se arrastra lo que el usuario puede editar. En pantallas táctiles y con teclado se mueve desde el menú "Mover a…" de la card.

## Límites de la API que condicionan la interfaz

El rediseño no toca la API. Por eso:

- **Feed de actividad:** no hay bitácora global. Se arma con la bitácora de las 15 carpetas modificadas más recientemente.
- **"Marcar realizada":** no existe. Una audiencia pasa a Realizada solo al vincularle un acta.
- **Actas:** la API solo lista las actas sin carpeta, así que la sección muestra la pestaña "Sin vincular". La pestaña Actas del detalle y el contador del tablero salen de las entradas `acta_vinculada` de la bitácora.
- **"Próxima audiencia":** sale de un único pedido de audiencias de los próximos 60 días (la API acepta rangos de hasta 62).
- **Nombres:** los integrantes no tienen nombre en la base; se deriva del email ("maria.lopez" pasa a "Maria Lopez", con iniciales "ML").

## Capturas

Las capturas están en `docs/design/capturas/`, en escritorio (1440 × 900) y mobile (390 × 844), con el formato `<perfil>-<pantalla>-<desktop|mobile>.png`. Las del frontend anterior están en `docs/design/capturas/antes/`. Se tomaron con los datos de `pnpm seed:demo` en una base local.
