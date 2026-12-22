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
| **Reprogramar visita** ("Cancelar visita" del detalle del servicio) | visita de servicio abierta y sin iniciar | `INSERT Comentarios (tipo='motivo_cancelacion_visita', contenido=motivo + observación + nueva fecha, visita_id, usuario_id=yo)`, luego `UPDATE Visitas SET reagendado=true, estado=false, ocurriendo=false, fecha_hora_inicio_real=fecha_hora_fin_real=ahora, modified_by=yo` y `INSERT Visitas (nombre='servicio', estado=true, mismo técnico y servicio, nueva franja de 1 a 8 h, modified_by=yo)` |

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

## 8. Todos los módulos de la app por rol

### De dónde sale el rol

FlutterFlow lee la fila de `Usuarios` cuyo `user_id` es el usuario autenticado (`home_page_widget.dart`, al cargar la página) y guarda en `FFAppState().currentUser` su `id`, `rol` (enum `rol`), `correo` y nombre. Cada tarjeta del menú se muestra con una condición `currentUser.rol == '...'`. No usa claims del JWT ni tablas de permisos. La app Next.js hace lo mismo en el servidor (`lib/datos/sesion.ts`) y la lista de módulos por rol está en `lib/permisos.ts`.

Valores del enum `rol`: desarrollador, gerente, mac, comercial, coordinador_servicio, coordinador_comercial, tecnico, director_comercial, auxiliar_pedidos, auxiliar_novedades, visitante, administrador_canal, ecommerce, coordinador_tecnico, promotor, asesor_tecnico, calidad, promotor_tecnico, promotor_tecnico_comercial, promotor_tecnico_exhibiciones, supervisor_externo, tecnico_externo, distribuidores.

`visitante` y `administrador_canal` no ven ningún módulo. Algunas condiciones de FlutterFlow nombran roles que no existen en el enum (`gerencia`, `canal_constructor`, `canal_distribuidor`): nunca se cumplen y no se copiaron.

### Módulos del menú (en orden)

| Módulo (pantalla FlutterFlow) | Ruta Next.js | Roles que lo ven |
|---|---|---|
| Solicitar servicio (`solicitar_servicio`; `solicitarservicio_distribuidor` para distribuidores) | `/solicitar-servicio` | desarrollador, mac, ecommerce, coordinador_servicio, director_comercial, comercial, calidad, promotor_tecnico_comercial, coordinador_tecnico, distribuidores |
| Servicios abiertos (`services_list` → `services_details`) | `/servicios` | desarrollador, gerente, mac, ecommerce, coordinador_servicio, director_comercial, comercial, calidad, coordinador_tecnico, auxiliar_pedidos, distribuidores |
| Buscar servicio cerrado (`services_list_close`) | `/servicios-cerrados` | los de Servicios abiertos menos auxiliar_pedidos |
| Aprobaciones (`aprobaciones`) | `/aprobaciones` | desarrollador, mac, coordinador_servicio, director_comercial, coordinador_tecnico, auxiliar_novedades, auxiliar_pedidos |
| Mi agenda (`mi_agenda`) | `/mi-agenda` | tecnico, coordinador_tecnico, asesor_tecnico, promotor_tecnico, promotor_tecnico_exhibiciones, promotor_tecnico_comercial, tecnico_externo, supervisor_externo (+ desarrollador, ver excepciones) |
| Administración (`management`) | `/administracion` | desarrollador |
| Historial de servicios (`historial_servicios`) | `/historial` | los de Mi agenda + coordinador_servicio, mac, desarrollador |
| Ayuda (`ayuda`) | `/ayuda` | desarrollador, gerente, mac, coordinador_servicio, coordinador_tecnico, asesor_tecnico, promotor_tecnico, promotor_tecnico_comercial, promotor_tecnico_exhibiciones |
| Exhibiciones (`exhibiciones` → `sala_details`, `crear_sala`) | `/exhibiciones` | desarrollador, gerente, mac, coordinador_servicio, coordinador_tecnico, coordinador_comercial, director_comercial, comercial, asesor_tecnico, promotor_tecnico_comercial, promotor_tecnico_exhibiciones |
| Base de datos (`base_datos` → `cliente_final_detalles`) | `/base-datos` | desarrollador, mac, coordinador_comercial. Solo en escritorio |
| Inventario almacenes (`almacenes` → `inventario_almacen`) | `/almacenes` | desarrollador, gerente, coordinador_comercial, promotor, promotor_tecnico, promotor_tecnico_comercial, promotor_tecnico_exhibiciones |
| Agenda técnicos (`agenda_tecnicos`) | `/agenda-tecnicos` | desarrollador, mac, coordinador_servicio, coordinador_tecnico |
| Informe BI (`informe_bi`) | `/informe-bi` | desarrollador, gerente, mac, coordinador_servicio, coordinador_tecnico |

Fuera del menú:

- "Quejas" (`quejas_list`) y "Seguimiento pedidos" (`seguimientopedidos`) están en el menú con `if (false)`: nadie los ve. No se copian.
- El logo del encabezado abre `solicitudes_list` (solicitudes de clientes → `solicituddetalle`) sin condición de rol. Es un acceso escondido; queda como pendiente de decisión.
- `consultar_estado_servico`, `formularioclientefinal` y `formulariodiligenciado` no piden sesión: son formularios públicos para clientes, no módulos del equipo.
- Copias y pruebas (`pruebaesteban`, `formulariodeprueba`, `formulariodequejas_copy`) no se usan en el menú y se ignoran.

### Acciones atadas al rol dentro de cada módulo

| Módulo | Acción | Roles |
|---|---|---|
| Solicitar servicio | Formulario de distribuidor (zonas y medidas) en vez del general | distribuidores |
| Solicitar servicio | Campo "Asesor mac" y reglas propias al guardar | mac |
| Servicios abiertos | Ver todos los servicios; filtros por estado y totales | desarrollador, gerente, mac, director_comercial |
| Servicios abiertos | Filtrar por técnico | coordinador_servicio, coordinador_tecnico, desarrollador, gerente, mac, promotor_tecnico_comercial, promotor_tecnico_exhibiciones |
| Servicios abiertos | Ver solo sus servicios asignados | coordinador_servicio, coordinador_tecnico |
| Servicios abiertos | "Garantías sin asignar", fecha de solicitud, exportar | todos menos distribuidores |
| Servicios abiertos | Asignar asesor mac a un servicio | desarrollador, mac |
| Servicios abiertos | Borrar un servicio | desarrollador |
| Detalle del servicio | Agendar técnico (con o sin fecha) → inserta en `Visitas` | coordinador_servicio, coordinador_tecnico, desarrollador, mac (también gerente en el botón de agendar) |
| Detalle del servicio | Datos del cliente final: buscar, cambiar y abrir el detalle | comercial, coordinador_servicio, coordinador_tecnico, desarrollador, mac |
| Detalle del servicio | Abrir la sala del servicio | comercial, desarrollador, mac |
| Detalle del servicio | Logística (actualiza `Servicios`) | auxiliar_novedades, desarrollador |
| Detalle del servicio | Aprobar o rechazar (actualiza `Servicios`) | director_comercial, desarrollador; ecommerce y comercial en sus estados |
| Detalle del servicio | Comentarios: borrar | coordinador_servicio, coordinador_tecnico, desarrollador, tecnico (el suyo) |
| Detalle del servicio | Producto: defectos mac, responsable y razón de queja, ausentismo | desarrollador, mac |
| Detalle del servicio | Editar productos de la solicitud | desarrollador |
| Aprobaciones | Bandeja por estado y por asesor mac | mac, desarrollador; auxiliar_novedades y director_comercial ven su propia bandeja |
| Mi agenda | Iniciar, diagnóstico, trabajo y finalizar | los de Mi agenda menos supervisor_externo |
| Mi agenda | Eliminar eventos personales | tecnico, tecnico_externo, coordinador_servicio, desarrollador |
| Historial | Elegir técnico | tecnico y tecnico_externo: solo él; supervisor_externo: técnicos externos; el resto: cualquier técnico |
| Exhibiciones | Filtrar por asesor | coordinador_comercial, desarrollador, director_comercial, gerente, mac |
| Exhibiciones | Descargar la base de salas | coordinador_comercial, desarrollador, gerente, mac |
| Exhibiciones | Ver solo sus salas | asesor_tecnico, comercial, promotor |
| Exhibiciones | Crear sala u obra | coordinador_comercial, desarrollador, mac |
| Sala | Editar sala y productos exhibidos | todos los del módulo; "Ver en SharePoint": desarrollador, mac |
| Almacenes | Filtrar por asesor | coordinador_comercial, desarrollador, director_comercial, gerente, mac |
| Almacenes | Ver solo sus almacenes | asesor_tecnico, comercial, promotor, promotor_tecnico |
| Agenda técnicos | Ver la agenda de cualquier técnico | todos los del módulo |

### Excepciones por correo (pendiente de decisión)

En `home_page_widget.dart` hay cuatro condiciones que dan un módulo a una persona por su correo y no por su rol:

1. Solicitar servicio: un correo de técnico de Bogotá.
2. Mi agenda: un correo del equipo de desarrollo.
3. Base de datos: el correo de una persona del área comercial.
4. Inventario almacenes: el correo de otra persona del área comercial.

No se copiaron al código. Para conservar esos accesos, hay que asignar a esas personas el rol correcto en `Usuarios.rol` o decidir agregar el rol a la lista del módulo en `lib/permisos.ts`.

## 9. Solicitar servicio (`/solicitar-servicio`)

Copia de `pages/solicitar_servicio` y sus buscadores (`buscador_cliente_copy`, `buscador_cliente_final`, `crear_cliente_final`, `buscador_productos`, `buscador_repuestos`, `adjuntos`).

- **Consecutivo:** `[F]` + 3 letras de `Usuarios.nombres` + 3 de `apellidos` + las 4 primeras del tipo con mayúscula inicial + `nuevo_consecutivo` (vista leída al abrir la página). "F" si es facturado. Antes de insertar se comprueba que el consecutivo no exista (FlutterFlow no lo hace).
- **Campos según el tipo:** "¿Es facturado?" solo para entregas, mantenimientos, instalaciones y visitas (el tipo `reparacion_y_mantenimiento_(facturado)` siempre es facturado). "Decisión del cliente" para reposiciones, quebrados y errores de pedido; si no se elige, se guarda `No aplica`. Repuestos obligatorios con kit o repuesto.
- **Cliente o sala:** búsqueda en `query_ubicaciones` por cliente, NIT, NIT del cliente o dirección. Debe tener dirección, contacto y teléfono. En E-commerce no se pide y se usa `ubicacion_id = 2126`, como FlutterFlow.
- **Cliente final:** obligatorio si "aplica cliente final" o E-commerce. Búsqueda en `query_consumidores` por cédula o nombre desde 4 caracteres. "Crear cliente final" inserta en `Consumidores` (`cedula`, `contacto`, `telefono`, `direccion`, `descripcion_direccion`, `ciudad_id`, `correo_electronico`, `created_at`) con las validaciones de FlutterFlow; además se evita una cédula repetida.
- **Escrituras al guardar:** `Servicios` (consecutivo, `numero_de_pedido`, `comercial_id` = usuario, `consumidor_id`, `estado = true`, `ubicacion_id`, `coordinador_id` del cliente final o de la sala, `tipo_de_servicio`, `canal_de_venta`, `facturado`, `sharepoint_uid` aleatorio, `creado_desde = supabase`, `decision_cliente`, las tres aprobaciones en JSON con `Pendiente` o `No_aplica`, `aplica_tecnico`, `asesor_mac_id`, `service_parent_id`, `soportes_pago`); luego `Comentarios` tipo `solicitud_servicio` con las observaciones (mínimo 30 caracteres) y las fotos; `productos_servicios` y `Repuestos_Servicios` con su cantidad.
- **Aprobaciones:** director pendiente para visitas, atenciones e instalaciones no facturadas; logística pendiente para quebrados, errores, logística y reposiciones (y entonces `aplica_tecnico = false`); mac pendiente para garantías.
- **Fotos:** se suben a `servicios/{consecutivo}/documentos/`. Cada foto se puede marcar como soporte de pago (columna `soportes_pago`). El tipo no se puede cambiar con fotos adjuntas, porque cambiaría la carpeta.
- **Distribuidores:** en FlutterFlow ven otro formulario (`solicitarservicio_distribuidor`) cuyo botón no guarda nada (`print`). Aquí ven un aviso de que aún no está disponible.

Diferencias y pendientes:

- Las escrituras no van en una transacción (FlutterFlow tampoco). Si falla algo después de crear el servicio, se avisa con el consecutivo. Una función en la base que haga todo junto sería lo correcto; queda pendiente.
- `asesor_mac_id` excluye a los usuarios 26, 6 y 66, escritos en el código de FlutterFlow. Se copió igual (`MAC_SIN_ASESORIA`); conviene decidir si debe ser una regla por rol.
- `service_parent_id` solo se llena en FlutterFlow cuando la solicitud se abre desde el detalle de otro servicio; aquí queda en `null` hasta construir ese detalle.
- `nuevo_consecutivo` se lee al abrir la página; dos personas al mismo tiempo pueden tomar el mismo número (igual que en FlutterFlow). El chequeo de repetido evita el duplicado, pero la segunda debe volver a abrir la página.

## 10. Servicios abiertos (`/servicios` y `/servicios/[id]`)

Origen: `pages/services_list`, `pages/services_details`, `components/service_card`, `components/commenting_thread`, `components/comment_modal`.

### Qué servicios ve cada rol

Todos leen `query_servicios` con `estado = true`, del más antiguo al más nuevo. El alcance se aplica en el servidor (lista y detalle), porque RLS deja leer todo:

| Rol | Alcance |
|---|---|
| desarrollador, gerente, mac | Todos los abiertos |
| director_comercial | `comercial_id` o `coordinador_id` es él |
| coordinador_servicio, coordinador_tecnico | `coordinador_id` es él |
| Resto con acceso (comercial, ecommerce, calidad, auxiliar_pedidos, distribuidores…) | `comercial_id` es él o uno de `Usuarios.id_colaboradores` |

Pendiente de decisión: en la lista de FlutterFlow hay una excepción por correo que da a un usuario el alcance "todos". No se copió al código (ver §8).

### Filtros

- Búsqueda con `iniciaPor` sobre 12 campos (consecutivo, asesor, sala, pedido, ciudades, tipo, cédula y nombre del técnico, departamento y dirección del cliente final).
- Fecha de solicitud (día en Bogotá).
- Estado de la visita y técnico: coord_servicio, coord_tecnico, desarrollador, gerente, mac, promotor_tecnico_comercial, promotor_tecnico_exhibiciones.
- Asesor mac: desarrollador, mac, coord_servicio, gerente, coord_tecnico (usuarios mac con `user_id`, sin los ids 6 y 66, igual que FlutterFlow).
- "Garantías sin asignar" (sin asesor mac en tipos de garantía, quebrados, error y reposición): todos menos distribuidores.
- La lista muestra hasta 200 tarjetas y pide acotar con filtros si hay más.

### Acciones del detalle y quién puede

| Acción | Escritura | Roles | Condición |
|---|---|---|---|
| Número de pedido | `Servicios.numero_de_pedido` | todos menos tecnico | — |
| Orden de venta | `orden_de_venta`, `pedido_digitado = true` | todos con acceso | — |
| Aplica técnico | `aplica_tecnico` | desarrollador, mac, coord_servicio, coord_tecnico | abierto y sin visita activa |
| Agendar técnico sin fecha | `Visitas` insert `nombre = 'Preagendado'` | desarrollador, coord_servicio, mac, coord_tecnico | abierto, sin preagendado ni visita activa |
| Cancelar visita | `Comentarios` (`motivo_cancelacion_visita`) + `Visitas` `reagendado = true, estado = false` | todos con acceso | visita activa |
| Agregar observación | `Comentarios` (`observacion_general`), mínimo 30 caracteres, fotos al bucket | todos con acceso | abierto |
| Editar comentario propio | `Comentarios.contenido` | coord_servicio, tecnico, desarrollador, coord_tecnico | abierto |
| Borrar comentario | `Comentarios` delete | desarrollador | — |
| Cerrar servicio | observación obligatoria + `cerrado_por`, `estado = false`, `fecha_cierre` | desarrollador, coord_servicio, mac, gerente, coord_tecnico | abierto y sin visita activa |
| Aprobación logística | `aprobacion_logistica = {estado, fecha, usuario, documento | observacion}` | desarrollador, auxiliar_novedades | estado Pendiente |
| Aprobación director | `aprobacion_director = {estado, fecha, usuario}` | desarrollador, director_comercial | estado Pendiente |
| Asesor mac | `asesor_mac_id` | desarrollador, mac | — |
| Eliminar servicio | `Servicios` delete con confirmación | desarrollador | — |

El cliente final se muestra a comercial, coord_servicio, coord_tecnico, desarrollador y mac, como en FlutterFlow.

### Diferencias y pendientes

- "Reabrir servicio" está oculto en FlutterFlow (`&& false`); no se construyó.
- "Generar servicio enlazado" y "Solicitud de repuesto" del detalle no se copiaron en esta entrega; quedan pendientes. Los servicios relacionados (padre e hijos por `service_parent_id`) sí se listan.
- La excepción por correo que permite editar en el detalle a tres usuarios queda como pendiente de decisión (§8).
- El cierre escribe la observación y luego el servicio en dos pasos: sin transacción en la base, si el segundo falla queda la observación sin cierre (igual que FlutterFlow).
- "Exportar servicios" (Excel) no se construyó.

## 11. Buscar servicio cerrado (`/servicios-cerrados`)

Origen: `pages/services_list_close` y la función de la base `buscar_servicio(busqueda, usuario_id)`.

- El campo exige 6 caracteres o más y solo letras, números, espacios y `- _ & # . ,` (mismo validador).
- Búsqueda "contiene" sin distinguir mayúsculas en consecutivo, pedido, sala, NIT, cliente, nombre y cédula del cliente final; desarrollador, gerente, mac, director_comercial y ecommerce también buscan por asesor y ven todos los servicios. El resto solo ve los servicios donde es comercial o coordinador.
- Se muestran solo los cerrados (`estado = false`) y la tarjeta abre el mismo detalle de `/servicios/[id]`, en modo cerrado (sin agendar, observar ni cerrar).
- Diferencia de seguridad: la función `buscar_servicio` recibe el `usuario_id` desde el navegador, así que cualquiera con sesión puede pedirla con otro id. Aquí la búsqueda se hace en el servidor con el usuario de la sesión y no se llama a la función. **Pendiente en la base:** que la función tome el usuario de `auth.uid()` en vez del parámetro.
- Límite: 500 resultados.

## 12. Aprobaciones (`/aprobaciones`)

Origen: `pages/aprobaciones` y `components/aprobal_service_card` (la tarjeta abre `services_details`).

- Tipo de aprobación: Director comercial (`aprobacion_director`), Servicio al cliente (`aprobacion_mac`) y Logística (`aprobacion_logistica`). Abre con el tipo del rol: director_comercial → Director, mac → Servicio al cliente, auxiliar_novedades → Logística; los demás eligen.
- Pestañas Pendientes, Aprobados y Rechazados según `estado` del JSON de la aprobación (el filtro se hace en la base con `columna->>estado`).
- Búsqueda por consecutivo con `iniciaPor`. El director comercial solo ve servicios abiertos.
- Solo mac: estado del servicio (abiertos, cerrados, todos), rango de fechas de creación y asesor mac.
- Lista todos los servicios, sin alcance por comercial ni coordinador, igual que FlutterFlow; por eso los roles de Aprobaciones pueden abrir el detalle de cualquier servicio.
- La decisión se toma en el detalle del servicio (§10): director y logística. **La aprobación mac no tiene botón en FlutterFlow**: solo se crea en Pendiente al solicitar una garantía; queda pendiente definir quién y dónde la aprueba.
- Diferencias:
  - En FlutterFlow, si el asesor mac no está elegido, la lista solo muestra servicios sin asesor mac (compara con nulo), lo que también ocurre para director y logística, que no ven ese filtro. Aquí "sin elegir" muestra todos; parece un error del original y queda anotado.
  - El filtro de asesor mac también se muestra en FlutterFlow para un correo específico; es una excepción por correo pendiente de decisión (§8) y no se copió.

## 13. Administración (`/administracion`, solo desarrollador)

Origen: `pages/management` y `components/user_card`.

- Gestionar usuarios: todos los de `Usuarios` por `display_name`, con búsqueda `iniciaPor` en nombre, correo y rol. Muestra foto, nombre, rol, correo y fecha de creación; marca "Sin cuenta de acceso" si `user_id` es nulo.
- Foto de perfil: se sube al bucket público `publico` (FlutterFlow usa el mismo bucket) en `fotos/usuarios/` y se actualiza `Usuarios.url_foto`. La URL se valida en el servidor.
- Llave: envía el correo de restablecimiento de Supabase Auth al correo del usuario, con confirmación. **Pendiente:** esta app no tiene la página para escribir la nueva contraseña; el enlace del correo lleva a la URL de sitio configurada en Supabase (la de FlutterFlow).
- Crear usuario: mismos validadores (correo de 10 a 50 caracteres, nombres y apellidos de hasta 30, contraseña de 7 a 30, confirmación y rol obligatorio) y registro con correo y contraseña en Supabase Auth. Diferencias:
  - FlutterFlow inicia sesión como el usuario nuevo al crearlo; aquí se crea con un cliente sin sesión y quien lo crea sigue en la suya.
  - FlutterFlow pide nombres, apellidos y rol pero no los guarda en ninguna tabla. Aquí viajan como metadatos de la cuenta y tampoco se escriben en `Usuarios`: `Usuarios.id` es `bigint` sin valor por defecto, y el disparador de `auth.users` crea la fila en `CRM_Usuarios`, no en `Usuarios`. **Pendiente en la base:** definir cómo se crea la fila de `Usuarios` con rol al crear la cuenta (secuencia para `id` o disparador).
  - Si el proyecto exige confirmar el correo, la persona debe confirmar antes de entrar.

## 14. Ayuda (`/ayuda`)

Origen: `pages/ayuda`, tabla `ayudas` (`titulo_ayuda`, `link_ayuda`, `descripcion_ayuda`) ordenada por `created_at`.

- Igual que FlutterFlow, separa por las tres últimas letras del enlace: `mp4` en Videotutoriales (reproductor con controles) y `jpg` en Guías ilustradas. Otros formatos no se muestran en ninguna de las dos apps.
- Solo se muestran enlaces `https://`. No hay escrituras.

## 15. Exhibiciones (`/exhibiciones` y `/exhibiciones/[id]`)

Origen: `pages/exhibiciones`, `pages/sala_details` (llamado desde exhibiciones), `components/sala_card` y `components/agregar_producto_exhibicion`.

### Lista

- `query_ubicaciones` con `activo` (Activas por defecto o Inactivas) y `cliente_tipo` Distribuidor o Propio.
- comercial, promotor y asesor_tecnico solo ven las salas cuyo `asesor_id` es él o uno de sus colaboradores; el resto ve todas. El detalle aplica el mismo alcance.
- Búsqueda `iniciaPor` en sala, cliente, dirección, contacto, ciudad, departamento, zona, coordinador, NIT y NIT del cliente.
- Asesor (desarrollador, mac, coordinador_comercial, director_comercial, gerente) y último mantenimiento: No registra, o más de 2, 3, 4 o 5 meses desde `ultimo_mantenimiento_fecha_cierre` (mismo día del mes, como `esMayorADosMeses`). En FlutterFlow el filtro de mantenimiento no se aplica en la rama de comercial, promotor y asesor técnico; aquí se aplica a todos.
- Muestra hasta 200 salas y lee la consulta por páginas de 1000 filas (límite de la API).
- No se construyó la descarga CSV de `query_productos_ubicaciones` (desarrollador, mac, coordinador_comercial, gerente, solo escritorio).

### Detalle de la sala

| Acción | Escritura | Roles |
|---|---|---|
| Guardar datos | `Ubicaciones`: nombre, contacto, teléfono, dirección, NIT, `ciudad_id`, `activo`, POP (baños, cocinas, hidros, labores, no aplica), `permite_exhibir`, `modified_by`, `modified_at` | todos con acceso |
| Cambiar asesor | `Ubicaciones.asesor_id` (usuarios comercial, mac, coordinador_comercial, director_comercial, ecommerce) | desarrollador, mac, coordinador_comercial, gerente |
| Agregar producto | `productos_ubicaciones` insert (`producto_id`, `ubicacion_id`, `created_by`, `comentario` = nombre, `mueble_marcado`); pregunta por la marca Firplak si el nombre es de mueble (`mbl`/`mueble`) | todos con acceso |
| Marcar o desmarcar mueble | `productos_ubicaciones.mueble_marcado` | todos con acceso |
| Quitar producto | `productos_ubicaciones` delete con confirmación | todos con acceso |
| Fotos o videos | bucket `exhibiciones` + `Ubicaciones.fotos` (agregar o quitar de la lista) | todos con acceso |
| Ver en SharePoint | enlace a la lista de exhibición por `sharepoint_id` | desarrollador, mac |
| Solicitar mantenimiento | abre Solicitar servicio con tipo mantenimiento, canal (ids 515 y 516 son ecommerce, el resto distribuidor), facturado no, la sala, sus productos con cantidad 1 y la observación fija | sala activa, todos los productos con SKU, rol con acceso a Solicitar servicio (no distribuidores) |

Validadores: NIT (5+ caracteres, solo números y guiones), nombre, contacto (5+ letras; aquí se aceptan tildes y ñ, que el original rechaza), teléfono (7+ caracteres, números, + y -), dirección y ciudad obligatoria.

Diferencias y pendientes:
- El buscador de productos de FlutterFlow carga todo el catálogo (unos 19 000) en el navegador; aquí se acota en la base con "contiene" por nombre o SKU, o el grupo exacto, y después se ordena por nombre.
- Las fotos se guardan en `exhibiciones/salas/{id}/`. El bucket es público, como en FlutterFlow.
- `Crear sala` se abre desde Base de datos y desde el buscador de cliente, no desde Exhibiciones; se construye con Base de datos.

## 16. Base de datos (`/base-datos`, solo escritorio en el menú)

Origen: `pages/base_datos`, `pages/crear_sala`, `pages/cliente_final_detalles`, `pages/sala_details` (llamado desde baseDatos) y los componentes `modal_crear_ciudad`, `modal_crear_cliente` y `crear_cliente_final`. Roles: desarrollador, mac, coordinador_comercial.

| Pestaña | Lista y búsqueda | Crear |
|---|---|---|
| Ciudades | `query_ciudades` por ciudad; `iniciaPor` en ciudad, departamento, país y zona | `Ciudades` (país, departamento y ciudad de 4 a 25 letras, zona de `query_zonas`) |
| Clientes | `Clientes` por nombre; `iniciaPor` en NIT y nombre | `Clientes` (tipo Distribuidor o Constructor, NIT de 8 a 14 números, nombre de 4 a 100) |
| Salas u obras | `query_ubicaciones` activas; `iniciaPor` en sala, cliente, NIT, contacto, ciudad y coordinador; abre `/base-datos/salas/[id]` | `/base-datos/salas/nueva`: tipo, cliente del tipo, nombre (5+), dirección (7+), ciudad, contacto (5+), teléfono (7+, números + ,), asesor comercial (comercial o coordinador_comercial). Inserta `Ubicaciones` activa, sin POP, `nit` del cliente, `fotos` vacía, `modified_by` y `modified_at` |
| Clientes finales | `query_consumidores` por nombre; abre `/base-datos/clientes-finales/[id]` | `Consumidores` con las mismas reglas de Solicitar servicio y cédula única |

- El detalle de la sala desde Base de datos es el mismo formulario y fotos de Exhibiciones, sin productos (como FlutterFlow), y abre cualquier sala sin el alcance por asesor.
- Detalle del cliente final: edita teléfono, dirección, punto de referencia, ciudad y correo (`Consumidores`). El nombre (`contacto`) solo lo cambian desarrollador y mac; la cédula es de solo lectura.
- Diferencias:
  - En Salas, FlutterFlow vuelve a consultar con `cliente_nombre ilike` además del filtro local; aquí se usa solo el filtro local sobre todas las salas activas.
  - Los clientes finales son decenas de miles: sin búsqueda se muestran los primeros 300 por nombre, y con búsqueda se filtra en la base con "contiene" en nombre, cédula, dirección, ciudad, teléfono y correo.
  - Las listas muestran hasta 300 filas.

## 17. Inventario almacenes (`/almacenes` y `/almacenes/[id]`)

Origen: `pages/almacenes`, `pages/inventario_almacen`, `components/inventory_product_card`, `components/agregar_producto_inventario` y `components/movimientos_card`.

- Lista: `query_ubicaciones` con `cliente_tipo = 'Distribuidor'` y activos (o inactivos). comercial, promotor, asesor_tecnico y promotor_tecnico solo ven los de su `asesor_id` o el de sus colaboradores; el resto ve todos. Búsqueda `iniciaPor` como Exhibiciones; filtro de asesor para desarrollador, mac, coordinador_comercial, director_comercial y gerente.
- Inventario: `query_inventario_almacenes` del almacén por descripción, con búsqueda por SKU o descripción y filtro por grupo.
- Ajustar cantidad: actualiza `inventario_almacenes.cantidad` y registra `movimientos_inventario` (`cantidad_anterior`, `cantidad_nueva`, `movimiento`, `observacion`, `created_by`). La cantidad no puede ser negativa.
- Añadir producto: `inventario_almacenes` con cantidad 0 (`created_at`, `modified_by`, `modified_at`); no se repite un producto del almacén.
- Eliminar producto: borra la fila de `inventario_almacenes` con confirmación. Si la base no borra los movimientos en cascada, la app avisa que no se pudo.
- Movimientos: últimos 20 de `query_movi_invent_almacenes`.
- No se construyó la descarga del inventario (`descargarInventarioAlmacenes`, solo desarrollador, mac, coordinador_comercial, director_comercial y gerente).
- Sin transacción: si la cantidad cambia y el movimiento falla, la app lo avisa (igual que FlutterFlow, que hace dos escrituras).

## 18. Agenda técnicos (`/agenda-tecnicos`)

Origen: `pages/agenda_tecnicos` y `components/locked_card`. Roles: desarrollador, mac, coordinador_servicio, coordinador_tecnico.

- Selector de técnico: `Usuarios` con rol tecnico, coordinador_tecnico, asesor_tecnico, promotor_tecnico, promotor_tecnico_exhibiciones, promotor_tecnico_comercial o tecnico_externo, por nombre.
- Día de inicio: no más de 22 días atrás (como FlutterFlow). Se muestran 4 días desde ese día.
- Visitas: `query_visita_servicio` del técnico con `estado = true` y `fecha_hora_fin` desde el día elegido; incluye eventos recurrentes por día de la semana y rango de fechas.
- Cada día se divide en medias horas de 5:00 a 20:00. Las libres consecutivas se juntan en "Disponible"; las ocupadas muestran el servicio (consecutivo, tipo y horario) con enlace a `/servicios/[id]`, o el evento personal bloqueado.
- Solo lectura, igual que FlutterFlow: el agendamiento con fecha se hace desde el detalle del servicio. En esta app ese detalle solo tiene "Agendar sin fecha" (Preagendado); agendar en una franja (`disponible_card`: duración de 1 a 8 horas, sin cruces, después de ahora) queda pendiente.

## 19. Informe BI (`/informe-bi`)

Origen: `pages/informe_bi`. Roles: desarrollador, gerente, mac, coordinador_servicio, coordinador_tecnico.

- FlutterFlow embebe un tablero publicado de Power BI con la dirección fija en el código. Aquí se lee de la variable de servidor `INFORME_BI_URL` (plantilla en `.env.example`), y solo se acepta `https://app.powerbi.com/...`. Esa dirección no se copió al repositorio: hay que tomarla de FlutterFlow y ponerla en `.env` y en el despliegue.
- Sin la variable, la página muestra que el informe no está configurado.
- Pendiente: es un enlace "Publicar en la web" de Power BI, que cualquiera con la dirección puede ver sin iniciar sesión. Si los datos son internos, conviene un informe con inicio de sesión de Microsoft o un embebido con token.

## 20. Módulos fuera del menú

En `lib/permisos.ts` cada módulo puede llevar `menu`:

- `"nunca"`: no sale en el menú; se llega por otro camino.
- `"oculto"`: en FlutterFlow la tarjeta está detrás de `if (false)`. Sale en el menú solo si `MOSTRAR_MODULOS_OCULTOS` es `true` (hoy `false`). Las rutas sí se abren por dirección para los roles del módulo, como en FlutterFlow, donde siguen registradas.

Los roles de estos tres módulos no vienen de FlutterFlow (allí no tienen condición de rol): son una propuesta y quedan pendientes de decisión.

### 20.1 Solicitudes de clientes (`/solicitudes` y `/solicitudes/[id]`, `menu: "nunca"`)

Origen: `pages/solicitudes_list`, `solicituddetalle`, `components/solicitud_card`.

- En FlutterFlow las abre el logo del inicio, sin condición de rol. Aquí se abren con un enlace "Solicitudes de clientes" bajo las tarjetas del inicio, para los roles que pueden crear servicios (los de Solicitar servicio menos distribuidores), porque las solicitudes traen datos personales y se convierten en servicios.
- Lista: todas las filas de `solicitudes_clientes`, de la más nueva a la más vieja, con búsqueda por consecutivo, nombre, contacto, dirección, ciudad, cédula o teléfono.
- Detalle: datos del cliente, servicio solicitado, productos (arreglo libre: grupo, medida, personas, calentador a gas, observaciones) y enlaces https a RUT, factura y soporte de pago.
- Convertir: el formulario de Solicitar servicio con canal e-commerce, el tipo de la solicitud ("Instalación" → `instalacion`) y sus observaciones. Al crear el servicio se borra la fila de `solicitudes_clientes`, como FlutterFlow.
- Diferencias con FlutterFlow, que fija `ubicacion_id = 2126`, `tipo_de_servicio = 'instalacion'`, `facturado = true` y el consecutivo de la solicitud: aquí se usan las reglas normales de Solicitar servicio (consecutivo nuevo, tipo y facturado elegidos, cliente final obligatorio en e-commerce). El consecutivo de la solicitud no pasa al servicio.

### 20.2 Quejas (`/quejas`, `/quejas/nueva`, `/quejas/[id]`, `menu: "oculto"`)

Origen: `quejas_list`, `formulariodequejas`, `formulariodequejas_view`, `components/quejaitem`. Roles propuestos: desarrollador, mac, coordinador_servicio.

- Lista: tabla `queja`, de la más nueva a la más vieja (FlutterFlow no ordena); la tarjeta muestra el código, o el id si no tiene código.
- Radicar: canal de venta (las 5 opciones de FlutterFlow), orden de venta, cliente distribuidor o sala (`query_ubicaciones`), cliente final opcional (`query_consumidores`), detalle, productos de la compra y productos con novedad (`Productos`, guardados como `[{sku, nombre, id, cantidad}]`, igual que `ingresarproductos`).
- Diferencias: FlutterFlow guarda los datos del cliente final copiando los del distribuidor aunque se elija un cliente final; aquí, si se elige, se guardan los del cliente final y `es_cliente_final`. No se guardan `codigo_queja`, `estado` ni `adjuntos`, como en el formulario de FlutterFlow (la vista de FlutterFlow inserta otra queja con código "1"; no se copió). Se exige canal, distribuidor, detalle y al menos un producto en cada lista.
- Pendiente: quién numera `codigo_queja` y maneja `estado`; los adjuntos; los roles.

### 20.3 Seguimiento pedidos (`/seguimiento-pedidos`, `menu: "oculto"`)

Origen: `seguimientopedidos`. Roles propuestos: desarrollador, mac, auxiliar_pedidos.

- En FlutterFlow es un esqueleto: tres pestañas (OV pendientes, Entregas, Facturación) sin datos ni consultas; la primera solo dice que ahí van los filtros. Además, su tarjeta del inicio abre Quejas por error.
- Aquí se copia igual: las tres pestañas con un aviso de que aún no tienen información. No hay tabla en la base para estos datos.
- Pendiente: definir la fuente de las órdenes de venta, entregas y facturación (probablemente SAP) antes de construirlo.
