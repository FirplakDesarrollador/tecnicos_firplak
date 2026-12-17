# Análisis de "Mi agenda" e "Historial de servicios" (app de FlutterFlow)

Fuente analizada (solo lectura): `apps_Flutter_flow/appserviciosfpk/appserviciosfpk/lib`.
Esquema revisado en Supabase con consultas de solo lectura al catálogo (`information_schema`,
`pg_policy`, `pg_trigger`, `pg_enum`, `storage.buckets`). No se leyeron filas de datos.

## 1. Cómo identifica FlutterFlow al técnico

1. Supabase Auth (correo y contraseña) da el `uid` de la sesión.
2. Al cargar `home_page`, consulta `Usuarios` con `user_id = uid` y guarda la fila en
   `FFAppState().currentUser` (id, display_name, rol, correo, cédula…).
3. Todo lo demás usa `currentUser.id` (el `id` bigint de `Usuarios`), no el correo ni el uid:
   `Visitas.tecnico_id`, `Visitas.modified_by`, `Comentarios.usuario_id`, `Servicios_Defectos.tecnico_id`.

En Técnicos Firplak se hace igual, pero en el servidor: `getClaims()` → `sub` → `Usuarios.user_id`.

## 2. Roles (enum `rol`)

| Lo que habilita en FlutterFlow | Roles |
| --- | --- |
| Ver "Mi agenda" en el inicio | tecnico, coordinador_tecnico, asesor_tecnico, promotor_tecnico, promotor_tecnico_exhibiciones, promotor_tecnico_comercial, tecnico_externo, supervisor_externo (y un correo puntual de desarrollo) |
| Botones de la tarjeta de visita (iniciar, diagnóstico, trabajo, finalizar) | tecnico, desarrollador, coordinador_tecnico, asesor_tecnico, promotor_tecnico, promotor_tecnico_comercial, promotor_tecnico_exhibiciones, tecnico_externo |
| Eliminar un evento personal | tecnico, desarrollador, coordinador_servicio, tecnico_externo |
| Ver "Historial de servicios" | los de "Mi agenda" más desarrollador, coordinador_servicio y mac |
| Elegir **cualquier** técnico en el historial | todos menos tecnico y tecnico_externo (que solo se ven a sí mismos); supervisor_externo solo ve técnicos externos |
| "Agenda técnicos" | desarrollador, coordinador_servicio, coordinador_tecnico, mac y un correo puntual |

En Técnicos Firplak entran los roles de "Mi agenda" más `desarrollador`. Cada persona ve solo sus
propias visitas, sin importar el rol. Los permisos de los botones siguen la tabla anterior
(`lib/tecnico/roles.ts`).

## 3. Mi agenda (`lib/pages/mi_agenda`)

### Qué muestra
- Un calendario semanal (semana desde el lunes). El día elegido arranca una lista de **7 días**
  (`getDatetimeNextDays(díaElegido, 7)`); sin internet muestra solo 1.
- Por día: el encabezado con la fecha, el número de eventos y las tarjetas (`visit_card`).
- Un evento aparece en un día si:
  - no es recurrente y `fecha_hora_inicio` cae ese día, o
  - es recurrente, el día de la semana está en `dia_recurrente` (1 = lunes … 7 = domingo) y el día
    está entre `fecha_hora_inicio` y `fecha_hora_fin` (solo fechas).
- Tarjeta de **visita de servicio**: consecutivo, fecha, hora de inicio y fin, tipo de servicio,
  ciudad (del consumidor si hay contacto de consumidor, si no de la ubicación), dirección, persona
  de contacto, teléfono, y el botón o la etiqueta de estado. El consecutivo abre `services_details`.
- Tarjeta de **evento personal** (`personal = true`): nombre, horas y botón "Eliminar".

### Datos que lee
- `query_visita_servicio` (vista con `security_invoker=on`) con
  `tecnico_id = currentUser.id`, `estado = true`, `nombre <> 'Preagendado'`.
  Une `Visitas`, `Usuarios`, `query_servicios`, `firmas_digitales` y los comentarios de tipo
  `diagnostico_servicio` y `trabajo_realizado_servicio`.
- `estado = true` significa "visita abierta"; al finalizar pasa a `false` y deja de salir en la agenda.

### Acciones del técnico y lo que escriben

| Paso | Cuándo aparece | Escritura exacta |
| --- | --- | --- |
| **Iniciar** | `fecha_hora_inicio_real` vacía, ninguna otra visita propia con `ocurriendo = true`, y `ahora + 2 h ≥ fecha_hora_inicio` | `UPDATE Visitas SET fecha_hora_inicio_real = ahora, ocurriendo = true, modified_by = yo WHERE id = visita` |
| **Diagnóstico** | iniciada, `ocurriendo`, sin diagnóstico | `INSERT Comentarios (servicio_id, contenido, documentos, visita_id, tipo='diagnostico_servicio', usuario_id=yo, created_at=ahora)` |
| **Calidad** (solo garantías) | justo después del diagnóstico, si `tipo_de_servicio` "empieza por" `garantia` | `INSERT Servicios_Defectos (servicio_id, tecnico_id=yo, defecto_id, visita_id)`; quitar: `DELETE … WHERE defecto_id, servicio_id, visita_id` |
| **Desc. trabajo** | con diagnóstico y sin trabajo realizado | `INSERT Comentarios (…, tipo='trabajo_realizado_servicio')` |
| **Finalizar** | con diagnóstico y trabajo | Habeas Data → formulario de cierre → firma: `INSERT firmas_digitales (firma_base64, nombre, cedula, correo, telefono, servicio, visita_id)` y luego `UPDATE Visitas SET estado=false, reagendado=false, fecha_hora_fin_real=ahora, ocurriendo=false, entrega_parcial WHERE servicio_id AND id` |
| **Agregar evento** (bloquear espacio) | siempre, con internet | `INSERT Visitas (tecnico_id=yo, estado=true, recurrente, dia_recurrente, nombre, reagendado=false, personal=true, fecha_hora_inicio, fecha_hora_fin, ocurriendo=false, modified_by=yo)` |
| **Eliminar evento personal** | tarjeta personal | `DELETE Visitas WHERE id` |

Etiquetas sin botón: "Terminado" (cerrada), "Cancelado" (`reagendado = true`), "No se puede iniciar"
(falta más de 2 h o hay otra visita en curso), "Pendiente por sincronizar" (modo sin conexión).

Reglas de los formularios (copiadas de FlutterFlow):
- **Comentario** (diagnóstico y trabajo): obligatorio, mínimo 30 caracteres. Adjuntos opcionales:
  fotos de la galería (reducidas a 1280 × 720 como máximo), un video y PDF. Se suben al bucket
  público `servicios` en `{consecutivo}/documentos/{marca de tiempo en µs}[_{índice}].{ext}` y se
  guardan las URL públicas en `Comentarios.documentos`.
- **Calidad**: planta (`Marmol sintetico`, `Muebles`, `Fibra de vidrio`), luego un defecto de
  `Defectos` de esa planta. No deja repetir un defecto en la misma visita.
- **Cierre**: "¿Quedan pendientes o se terminó todo?" obligatorio (→ `entrega_parcial`).
  Nombre ≥ 10 letras (sin números ni símbolos), cédula solo dígitos (≥ 5), correo válido,
  teléfono solo dígitos (con `+`/`-` inicial opcional), y la firma en un lienzo (PNG en base64,
  sin el prefijo `data:`).
- **Evento personal**: nombre de 4 a 30 caracteres; tipo recurrente o no; fecha de inicio (y de fin
  si es recurrente, que debe ser posterior); hora de 5 a 21 y minutos 00 o 30; días de la semana si
  es recurrente. No deja crearlo si se cruza en horario con otra visita abierta del técnico
  (mismas reglas `validaHoras`/`validarFecha` de FlutterFlow).

### Fechas
`Visitas.fecha_hora_*` y `Comentarios.created_at` son `timestamp without time zone`. FlutterFlow
envía la hora local del teléfono sin zona, así que en la base quedan como **hora de Bogotá**.
Técnicos Firplak escribe y lee igual: hora de pared de `America/Bogota`, sin zona.

## 4. Historial de servicios (`lib/pages/historial_servicios`)

### Qué muestra
- Filtros: técnico (lista de `Usuarios`), estado ("Pendientes" = `estado true`, "Terminados" =
  `estado false`), fecha del servicio y búsqueda por texto (consecutivo, ciudad del consumidor o de
  la ubicación, con coincidencia flexible `iniciaPor`).
- Lista de tarjetas de visita **sin acciones** (`ocultarAcciones: true`) y el total.

### Datos que lee
`query_visita_servicio` con `tecnico_id = elegido`, `personal = false`, `estado = filtro`,
`reagendado = false`, `nombre <> 'Preagendado'`, `fecha_hora_inicio IS NOT NULL`, orden `created_at`.

### Del técnico
Un `tecnico` o `tecnico_externo` solo puede elegirse a sí mismo. No escribe nada.

Diferencia deliberada: en FlutterFlow la búsqueda y la fecha se combinan con **O**, así que con
cualquiera de las dos vacía el otro filtro no filtra. En Técnicos Firplak se combinan con **Y**.

## 5. Qué es "Agenda técnicos" (`lib/pages/agenda_tecnicos`)

Confirmado: es la vista de coordinación. Permite elegir cualquier técnico (lista de `Usuarios` con
roles técnicos), muestra su disponibilidad por franjas (`DisponibleWidget`) y sus visitas
bloqueadas (`LockedCardWidget`), y desde ahí se agenda. Solo la ven desarrollador,
coordinador_servicio, coordinador_tecnico y mac. Lee `Visitas` (`estado = true`) igual que "Mi agenda".
**No se copió.**

## 6. Lo que quedó fuera por no ser del técnico

- Elegir otro técnico en el historial (coordinadoras, MAC, supervisores externos).
- "Agenda técnicos" y la creación o reprogramación de visitas de servicio.
- `services_details` (9 600 líneas: edición del servicio, productos, repuestos, aprobaciones).
  En su lugar, Técnicos Firplak muestra un detalle de la visita con los datos de la vista.
- El modo sin conexión de FlutterFlow (cola local `idVisitasPendientes`, `comentariosPendientes`,
  `firmasPendientes` y la pantalla de sincronización). Aquí cada acción exige conexión.
- Subir fotos sin conexión en base64.

## 7. Seguridad y pendientes en la base

No se cambió nada en Supabase. Hallazgos para que lo decida quien administra el proyecto:

1. **RLS demasiado abierta.** `Visitas`, `Comentarios`, `Servicios_Defectos`, `firmas_digitales`,
   `Defectos` y `Usuarios` tienen políticas `USING (true)` para `authenticated`: cualquier usuario con
   sesión puede leer y modificar las visitas, firmas y comentarios de cualquier técnico.
   `Visitas` además tiene una política de lectura para `anon` (sin sesión) y `Servicios` permite
   lectura anónima. Técnicos Firplak filtra y valida en el servidor (dueño de la visita y paso
   permitido), pero la protección real debería estar en RLS, por ejemplo
   `tecnico_id = (select id from "Usuarios" where user_id = auth.uid())` para los técnicos.
2. **Bucket `servicios` público.** Las fotos, videos y PDF de los servicios se leen con la URL sin
   sesión, y cualquier usuario autenticado puede subir, reemplazar o borrar archivos de cualquier
   servicio.
3. **Comentarios sin restricción de unicidad.** La vista une los comentarios de diagnóstico y de
   trabajo por `visita_id`; si se insertan dos del mismo tipo, la visita sale duplicada en la vista.
   Técnicos Firplak no deja insertar un segundo diagnóstico o trabajo para la misma visita.
4. **Tamaño de video.** FlutterFlow avisa "hasta 500 MB", pero el bucket limita a 50 MB por archivo.
   Técnicos Firplak avisa y valida 50 MB.
5. **Disparadores.** `Visitas` (`notificaciones_visitas`, `sincronizar_visitas`) y `Comentarios`
   (`sincronizar-comentarios`) llaman webhooks en cada cambio. Como Técnicos Firplak escribe las
   mismas columnas, los webhooks se disparan igual que desde FlutterFlow.
