# Guion de demo: SECHUB (5 minutos)

**Antes de empezar**
- Correr `pnpm seed:demo` contra el entorno de la demo, aunque sea el día anterior. Las fechas son relativas a hoy, así que el calendario siempre muestra audiencias próximas.
- Entrar una vez a la app antes de presentar. El plan Free de Supabase pausa el proyecto después de 7 días sin actividad.
- Usuario: `admin@sechub.test` (titular). Para la parte de perfiles: `abogado1@sechub.test` y `asistente@sechub.test`.
- Plan B si falla la red: contingencia local (`docs/deployment-vercel.md` §6).

## 1. El problema (30 s)
"Un estudio laboral lleva la agenda, los legajos y las actas SECLO en planillas y mails sueltos. SECHUB lo junta todo en un solo lugar, y los casos se actualizan solos cuando llega un acta."

## 2. Carpetas (1 min), sección Carpetas
- Recorrer la lista: cada carpeta tiene un **estado** (En trámite, Conciliado, Desestimado) y un **sector** del pipeline (Comunicaciones → SECLO → Redacción → Procesal, más las verticales Accidentes y Mediaciones).
- Tocar el sector **SECLO** en el sidebar. Con **Ctrl+K** buscar "Textil": la búsqueda encuentra por carátula, expediente o demandada.
- Pasar a **Tablero** con el selector de vista: las columnas son los sectores del pipeline y una carpeta se mueve arrastrándola (pide confirmación).
- Tocar la fila de **Herrera c/ Distribuidora Oeste**: se abre el panel lateral. En **Bitácora** se ve que un acta de desistimiento la pasó sola a *Desestimado*.

## 3. Calendario (1 min), sección Calendario
- Colores por tipo de audiencia: SECLO, judicial, accidente, mediación.
- En la vista **Semana**, tocar la audiencia **"Consulta · Sin carpeta"** (17:00). Explicar que se puede bloquear una fecha antes de tener la carátula y vincularla después. Tocar **Vincular a carpeta** y vincularla en vivo a *Sosa c/ Clínica San Jorge*.

## 4. El flujo central: un acta actualiza el caso (2 min), sección Actas
1. La pestaña **Sin vincular** muestra **2 actas**, que llegaron de SECLO.
2. En el **Acuerdo, Expte. SECLO 207733/2026**, tocar **Vincular a carpeta**.
3. En el panel lateral, mostrar que la app **sugiere sola la carpeta** (*Fernández c/ Textil Norte*, con la marca *sugerida por expediente*), preselecciona la audiencia pendiente y avisa: *"La carpeta pasará a Conciliado"* y la audiencia, a *Realizada*.
4. Tocar **Vincular**. Se abre la carpeta con:
   - estado **Conciliado**
   - la audiencia **Realizada**
   - la bitácora: *"vinculó un acta de acuerdo · la carpeta pasó a Conciliado"*, con usuario y hora
   - la versión incrementada (fila *Versión* del Resumen)
5. Remarcar que todo pasa en **una sola transacción**: si dos personas vinculan a la vez, una recibe "la carpeta cambió, recargá" y no se pisan.

## 5. Perfiles (1 min): cada uno ve lo suyo
- Mostrar el badge del usuario, al pie del sidebar: **Titular**. El titular es un abogado con permiso extra, no un rol aparte.
- Entrar como `abogado1@sechub.test`: solo aparecen **sus** carpetas (Fernández, Rodríguez, Benítez, Castro) y su agenda; no tiene selector de vistas ni Equipo.
- Entrar como `asistente@sechub.test`: su inicio arranca por las **actas sin vincular**. Ve todo el estudio y puede vincular actas, pero **no tiene "Nueva carpeta"**, y en la carpeta el estado y el sector aparecen como texto ("los cambia … o el titular del estudio"). La procuración no conduce el caso.
- Remarcar que la regla vive en la API (`authorization.ts`) y la pantalla solo la refleja: si alguien fuerza el pedido, recibe 403.

- Para cambiar de usuario: menú de la cuenta, al pie del sidebar, **Cerrar sesión**.

## 6. Bajo el capó (30 s, si preguntan)
- Monolito Fastify + React en un solo dominio, sin CORS. Postgres en Supabase y autenticación con Supabase Auth (Bearer).
- Modelo listo para varios estudios (`estudio_id` en todas las tablas), permisos por abogado responsable (titular, abogado, asistente), bloqueo optimista con `version`.
- Migraciones versionadas, tests de API contra Postgres real, runbooks de backup y recuperación.

## Lo que viene
Liquidaciones con la normativa laboral (LCT, ley 25.323) y snapshot de parámetros, ficha de empleadores y checklist por carpeta.
