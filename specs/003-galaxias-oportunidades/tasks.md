# Tareas 003

- [x] G1 · Catálogo de galaxias, validación y migración privada (RF-1–3).
- [x] G2 · Selección antes del test y edición desde perfil (RF-4, RF-10).
- [x] G3 · Recolector real y caché por fuente (RF-5–6, RF-9); 26 registros en primera sincronización.
- [x] G4 · Recomendaciones, filtros, estados y motivos (RF-7–8).
- [x] G5 · 54 pruebas automáticas, migraciones 003/004/005 remotas y comprobación visual de galaxias; prueba real QA conserva el test y comprueba conflicto HTTP 409.
- [x] G6 · Documentación y entrega local verificadas; 34 archivos publicados en `codex/galaxias-oportunidades`. [PR #3](https://github.com/mantunezdemayolosemi-sys/CONSTELA-Warmi-Innovathon/pull/3) abierto contra la adaptación del PR #2. Sin merge ni despliegue remoto.

Revisión y merge humanos pendientes. No se han creado asignaciones ni aprobaciones.

## Ajuste Lima para la demo (RF-11)

- [x] L1 · Agenda pública hack0: sincronización completa de 12 fichas vigentes con país PE, localidad de Lima y enlace original del organizador.
- [x] L2 · Filtro obligatorio en servidor para recomendaciones, «Todo Lima» y «Quiero explorar»; pruebas excluyen otras ciudades/países, ubicación desconocida y virtuales globales.
- [x] L3 · Interfaz, copia y documentación actualizadas. `npm run check` y 58 pruebas pasan. Revisión en la sesión existente confirma 12 oportunidades y «Todo Lima», sin cambiar sus galaxias ni respuestas.

## Corrección Vercel (RF-12–14)

- [ ] V1 · Refrescar agenda real de Lima, automatizar snapshot diario y validar una ejecución remota.
- [x] V2 · Lectura compartida implementada y comprobada: 93 pruebas pasan, incluyendo recuperación desde un snapshot caducado, TTL/concurrencia, errores/redirecciones/tamaño, no retroceder versiones, catálogo vacío/bloqueado y sesión requerida.
- [ ] V3 · Mejorar mensaje de catálogo desactualizado, publicar main y comprobar eventos en la sesión existente sin cambiar intereses.
