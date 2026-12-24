# CN Colombia Viajes y Turismo · sitio web

Sitio de CN Colombia Viajes y Turismo S.A.S., construido desde `kaizen-web-starter` (Astro 7 + Tailwind 4 + contenido JSON validado con Zod) sobre la variante A «Bitácora» de la dirección de arte (`../direccion-arte/`).

- Contenido: `src/content/site.config.json` y `src/content/pages/*.json`.
- Marca: `src/styles/tokens.css` (manual ed. 2) y `src/styles/cn.css`.
- Movimiento: `src/scripts/movimiento.ts` (respeta movimiento reducido y tiene botón en el pie).
- Cotización: `src/scripts/cotizar.ts` → WhatsApp (número **ficticio** hasta que el cliente entregue el real).

## Registro de solicitudes (apagado)

`api/cotizacion.js` es una función de Vercel que puede registrar la solicitud de «Cotice en un minuto» antes de seguir a WhatsApp. Está apagada: sin variables, la caja no cambia y la ruta responde 404. WhatsApp abre siempre, aunque el registro falle.

| Variable (solo en el servidor) | Valor                                                                             |
| ------------------------------ | --------------------------------------------------------------------------------- |
| `COTIZACION_REGISTRO`          | `activo` enciende la función y muestra nombre y celular. Otro valor la deja igual |
| `COTIZACION_POLITICA_VERSION`  | Versión de la política de datos publicada (sin ella, el build falla)              |
| `COTIZACION_DESTINO_URL`       | Dirección `https` que recibe la solicitud                                         |
| `COTIZACION_DESTINO_TOKEN`     | Credencial de esa dirección, marcada como sensible                                |

Un cambio de variables exige un despliegue nuevo, porque la página se genera al compilar. No se enciende hasta que `/politica-de-datos` tenga el texto legal definitivo. El límite por IP es por instancia: antes de encender, agregue también una regla en el firewall de Vercel. `astro dev` y `astro preview` no sirven `/api`; las pruebas sí la ejercitan.

Si el sitio pasa a usar un adaptador de Astro, la carpeta `/api` de la raíz deja de publicarse: mueva la función a `src/pages/api/cotizacion.ts`.

Pendiente del cliente: fotos propias, foto del asesor, catálogo con precios, WhatsApp real, horario, textos legales y kit oficial del logo.

Plantilla de Kaizen para webs de clientes y demos comerciales: Astro 7 + Tailwind 4 + contenido en JSON validado con Zod.

## Arrancar un proyecto nuevo

```powershell
git clone <url-de-la-plantilla> cliente-x
cd cliente-x
Remove-Item -Recurse -Force .git; git init
npm ci
npm run dev
```

1. Abre el proyecto con Claude Code y aprueba los MCP del proyecto (`shadcn`, `playwright`).
2. Cambia `src/content/site.config.json` (nombre, URL, menú).
3. Reemplaza los valores `TODO-MARCA` de `src/styles/tokens.css` y `public/favicon.svg`; luego `npm run contrast` y `npm run og`.
4. Crea páginas con `/crear-pagina` y revisa con `/auditar-web` antes de entregar.

## Comandos

| Comando                  | Qué hace                                                      |
| ------------------------ | ------------------------------------------------------------- |
| `npm run dev`            | Desarrollo en http://localhost:4321                           |
| `npm run check`          | typecheck + lint + pruebas + contraste + build + enlaces      |
| `npm run shots`          | Capturas en 390px y 1440px en `screenshots/` (requiere build) |
| `npm test`               | Pruebas de la función `/api/cotizacion` (sin internet)        |
| `npm run test:navegador` | Globo y caja de cotización en Chromium                        |
| `npm run contrast`       | Contraste WCAG AA de los tokens                               |
| `npm run og`             | Regenera `public/og-default.png` con la marca                 |

## Demo incluida

`/demo/lead-crm`: formulario móvil → asignación por ciudad y servicio → lead en un CRM ficticio. Datos de `src/demo/fixtures/`, todo en el navegador, sin red.

Reglas completas del proyecto en [CLAUDE.md](CLAUDE.md).
