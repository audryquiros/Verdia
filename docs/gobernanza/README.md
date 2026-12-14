# Gobernanza de Verdia

Este pack registra decisiones y controles del producto, no crea por sí mismo una certificación de seguridad, cumplimiento legal ni evidencia de configuración productiva.

## Documentos

- [`inventario-de-datos.md`](inventario-de-datos.md): datos tratados, flujo, retención, transferencias, controles y pendientes.
- [`registro-de-riesgos.md`](registro-de-riesgos.md): riesgos concretos, mitigaciones, estados y responsables por función.
- [`../adr/0001-modelo-y-proveedor-de-ia.md`](../adr/0001-modelo-y-proveedor-de-ia.md): proveedor y datos enviados a Vera.
- [`../adr/0002-decisiones-y-propuestas-de-vera.md`](../adr/0002-decisiones-y-propuestas-de-vera.md): límites de decisión y confirmación humana.
- [`../adr/0003-residencia-y-flujo-de-datos.md`](../adr/0003-residencia-y-flujo-de-datos.md): persistencia y transferencias externas pendientes de evidencias.
- [`../adr/0004-analisis-de-comprobantes-de-servicios.md`](../adr/0004-analisis-de-comprobantes-de-servicios.md): lectura de comprobantes y datos enviados a Groq.
- [`../../AGENTS.md`](../../AGENTS.md): reglas para que agentes y colaboradores respeten decisiones y límites del proyecto.
- [`../rag/legal/`](../rag/legal/): documentos legales y revisiones históricas; consultar vigencia y estado antes de reutilizarlos.

## Mantenimiento

1. La persona que modifica un flujo actualiza el inventario y riesgos afectados en el mismo cambio.
2. Un cambio de proveedor/modelo, permisos, residencia, persistencia, retención o autoridad de Vera crea un ADR nuevo; los ADR aceptados se conservan como historial.
3. Los valores externos se marcan pendientes hasta guardar evidencia fechada de la consola o contrato. Nunca guardar secretos, tokens, correos de usuarios ni muestras bancarias en estos documentos.
4. Revisar estado, vínculos y evidencia antes de cada publicación material y ante incidentes.
5. El estado «En curso» o «Pendiente» no se convierte en «Hecho» por aprobar este pack.

## Alcance actual

La revisión inicial se basa en el repositorio local a 2026-12-10. No confirma qué build está desplegado, variables de entorno, regiones, proveedores contratados, configuración de backups, logs externos ni verificación OAuth. Esas comprobaciones requieren evidencia de los paneles de servicio y revisión por la responsable del producto.
