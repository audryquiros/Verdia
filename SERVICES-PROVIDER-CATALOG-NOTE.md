# Catálogo inicial de proveedores — Pagos de servicios

El formulario presenta proveedores sugeridos según la categoría y conserva la opción **Otro** para que el usuario escriba el nombre. El catálogo es una ayuda de captura, no una lista exhaustiva ni una afirmación de cobertura en todo Costa Rica.

- Electricidad: operadores identificados por ARESEP: ICE, CNFL, ESPH, JASEC, Coopelesca, Coopesantos, Coopeguanacaste y Coopealfaro.
- Agua: AyA, ESPH, municipalidades/acueductos y ASADAS. La cobertura depende de la localidad.
- Telecomunicaciones (internet, telefonía y TV): opciones iniciales comunes. SUTEL mantiene el registro oficial de operadores autorizados; el catálogo debe ampliarse/revisarse antes de producción.

Fuentes de referencia:
- ARESEP, servicio eléctrico: https://aresep.go.cr/electricidad/
- ARESEP, información general y operadores: https://aresep.go.cr/electricidad/informacion-general/
- SUTEL, operadores autorizados: https://www.sutel.go.cr/usuarios/operadores-autorizados
- SUTEL, listado de operadores y proveedores: https://consultarntplus.sutel.go.cr/listado_operadores.html

El nombre para identificar el servicio es opcional. Si el usuario lo deja vacío, se genera automáticamente a partir de categoría y proveedor.


## Accesos automáticos a pagos (implementación inicial)

El formulario ya no solicita que la persona escriba una URL. Al guardar el servicio, Verdia normaliza el nombre del proveedor y asocia un destino oficial desde `providerPaymentCatalog` en `Services.jsx`.

Destinos incorporados:
- ICE: sitio oficial (entrada general; no se afirma que sea un enlace profundo al pago).
- CNFL: sitio oficial con acceso a Agencia Virtual y consulta/cancelación de facturas.
- ESPH y JASEC: páginas oficiales que explican sus opciones/puntos de pago.
- AyA: sitio oficial, desde donde el usuario puede consultar medios y servicios.
- Kölbi: sitio oficial de servicios y factura.
- Claro: página oficial de medios de pago.
- Liberty: página oficial de pagos.
- Telecable: portal oficial de pago en línea.
- Coopelesca y Coopesantos: sitios/páginas oficiales de servicios y puntos de cobro.

Para proveedores sin un destino confirmado en este catálogo, el botón informa que todavía no hay un acceso oficial verificado. No se construyen URLs a partir del nombre ni se usa un buscador externo como sustituto.

Estos enlaces son accesos de navegación y no una integración de pago: Verdia no envía credenciales, no procesa el pago y no recibe confirmación automática del proveedor. El usuario debe regresar y adjuntar el comprobante como parte del flujo existente.

Fuentes oficiales consultadas para esta primera selección:
- CNFL: https://www.cnfl.go.cr/ (Agencia Virtual y consulta de facturación).
- ESPH: https://www.esph-sa.com/tramites/otras-formas-de-pago
- JASEC: https://www.jasec.go.cr/index.php/puntos-pago/
- AyA: https://www.aya.go.cr/ (medios y consulta de recibos).
- Kölbi: https://www.kolbi.cr/
- Claro: https://www.claro.cr/personas/ayuda/lugares-medios-pago/
- Liberty: https://libertycr.com/web/centro-de-ayuda/pagos
- Telecable: https://pago.telecablecr.com/
- Coopelesca: https://coopelesca.com/
- Coopesantos: https://www.coopesantos.com/servicio-al-asociado/puntos-de-cobro/
