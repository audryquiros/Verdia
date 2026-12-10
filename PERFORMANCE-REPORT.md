# Verdia — informe histórico de rendimiento y accesibilidad

> Registro de mediciones y cambios realizados hasta el 9 de diciembre de 2026. No es un estado vivo: las cifras de bundle y las pruebas deben volver a ejecutarse para representar el checkout actual.

## Diagnóstico previo

- La carga inicial importaba de forma estática las 27 páginas desde `src/app/App.jsx`. Eso hacía que el grafo de rutas completo fuese candidato al bundle inicial aunque la persona visitara una sola pantalla.
- `Accounts.css` y `Movements.css` contenían varias transiciones que animaban `width`, `height`, `padding`, `gap` y otras propiedades de layout. Son más costosas que `transform`/`opacity` y pueden provocar trabajo de layout al interactuar.
- Se encontraron animaciones CSS en Vera, FeatureExplorer y HelpSection sin una política global de reducción de movimiento.
- El botón de acciones ya tenía reglas duplicadas; se centralizó previamente en `src/styles/actionButtons.css`.
- El `Modal` original no usaba portal ni gestión explícita de foco.
- El contraste de `--color-muted: #718078` sobre `#F3F6EF` era aproximadamente 3.80:1, por debajo de 4.5:1. Se oscureció a `#5E6C64` (~5.06:1).

## Cambios aplicados

1. Rutas con `React.lazy` + `Suspense` para páginas de usuario y administración.
2. `frontend/vite.config.js` con `manualChunks` para React/React Router y soporte de vendor chunks para GSAP/Motion/Spring si se incorporan.
3. Estado de carga accesible y simple.
4. `src/hooks/useMovimiento.js` con soporte para `prefers-reduced-motion` y `data-movimiento="reducido"`.
5. Política CSS global de reducción de movimiento.
6. `Vera.jsx` evita el temporizador de estado animado cuando se prefiere menos movimiento.
7. Imágenes de Vera con `width`/`height` explícitos.
8. Modal mediante `createPortal`, foco inicial, retorno de foco, Escape y trampa de Tab.
9. Foco visible global y zonas táctiles ampliadas para botones de acciones en dispositivos táctiles.
10. Backend: cabeceras de seguridad y rate limit básico para login. La sesión se entrega como JWT `HttpOnly` en cookie, y se registra una huella del token en PostgreSQL para validar y revocar la sesión; las mutaciones autenticadas validan CSRF.
11. Contraste mejorado en colores de texto detectados por debajo de 4.5:1.

## Medición

La medición de bundle real no pudo completarse en este entorno:

- `npm run build`: **no ejecutable** porque la copia de dependencias disponible no contiene el binario `vite`.
- `npm ci`: intentado, pero el entorno no pudo completar la descarga de dependencias antes del límite de ejecución.
- Por tanto, **no se reporta un tamaño gzip de bundle inicial antes/después inventado**.

Como referencia estática, antes de la separación por rutas, el código fuente de las 27 páginas suma aproximadamente 140.9 KB y 33.5 KB gzip al concatenarlo como texto. Después de convertir las páginas a `React.lazy`, ese código deja de ser una importación estática del módulo de rutas. Esta cifra **no equivale al bundle Vite inicial** y no debe usarse como sustituto de Lighthouse/Rollup.

## Pruebas

- Backend JavaScript: `node --check` en los archivos modificados de seguridad/auth/routes: **OK**.
- `npm run build`: el intento inicial no tenía el binario de Vite disponible; en la revisión del 2026-12-09 el build sí terminó correctamente (ver resultados actuales al final de este informe).
- `npm run lint`: **no disponible en el proyecto original**.
- Backend `npm test`: **35 pasaron, 0 fallaron** después de actualizar fixtures obsoletos para que respeten los requisitos actuales y añadir cobertura de firma/expiración JWT, CSRF y rechazo de bearer legacy. Vitest, Testing Library, Playwright y axe no están configurados.
- Playwright/axe: **no ejecutados** por la misma limitación de dependencias.

## Pendientes explícitos

- Añadir y ejecutar Vitest + Testing Library + Playwright + axe cuando el entorno pueda instalar dependencias.
- Medir bundle gzip real de Vite y comparar con el objetivo de ~100 KB gzip.
- Auditar todas las imágenes restantes para dimensiones intrínsecas.
- Revisar y migrar las animaciones existentes que todavía dependan de cambios de layout si se decide conservarlas.
- Completar una auditoría integral de CSP para producción y de permisos backend por endpoint.

No se presentan como completados los puntos que no pudieron verificarse de forma real.

## Revisión para despliegue — 2026-12-09

- `npm run build` en frontend se ejecutó correctamente. Vite aún muestra un chunk de entrada de 534.61 KB (135.93 KB gzip); `vendor-react` reporta 81.50 KB gzip y el módulo RAG 5.19 KB gzip. Hace falta medir la carga inicial real en navegador antes de evaluar el objetivo de ~100 KB gzip.
- Se añadieron cabeceras CSP restrictivas para la API, HSTS en producción y validación de que `CORS_ORIGIN` sea un origen HTTPS público exacto. Esto es una primera protección; falta auditar todos los endpoints y validar la política CSP con la infraestructura final.
- Revisión de autenticación: la API firma JWT HS256 con `SESSION_JWT_SECRET`, los entrega en cookie `HttpOnly` y guarda el hash SHA-256 en la tabla de sesiones de PostgreSQL. Cada solicitud valida firma, vencimiento, estado y revocación de la sesión. El token no se guarda en `localStorage`.
- En producción, define `SESSION_JWT_SECRET` como 64 caracteres hexadecimales aleatorios. Usa `AUTH_COOKIE_SAME_SITE=Lax` con el proxy same-origin configurado en `frontend/vercel.json`; ambos proveedores usan HTTPS.
- El rate limiter actual usa memoria del proceso. En despliegues con varias instancias no comparte contadores; conviene moverlo a un almacén compartido o aplicar límites equivalentes en el proxy/WAF. Detrás de proxy también debe configurarse `trust proxy` con el número de saltos correcto.
- `npm audit` de frontend y backend no pudo consultar advisories porque el entorno no resolvió `registry.npmjs.org`; quedan pendientes hasta disponer de red.
- La CSP completa, la autorización por objeto en cada endpoint, las pruebas automatizadas/visuales y la auditoría de imágenes/animaciones continúan pendientes.
