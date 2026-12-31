# CN Colombia Viajes y Turismo · sitio web

Sitio de CN Colombia Viajes y Turismo S.A.S., construido desde `kaizen-web-starter` (Astro 7 + Tailwind 4 + contenido JSON validado con Zod) sobre la variante A «Bitácora» de la dirección de arte (`../direccion-arte/`).

- Contenido de fábrica: `src/content/site.config.json` y `src/content/pages/*.json`. Lo que se publica en el panel (planes, precios, fotos, servicios, contacto y textos legales) lo reemplaza: `src/contenido/`.
- Marca: `src/styles/tokens.css` (manual ed. 2) y `src/styles/cn.css`.
- Movimiento: `src/scripts/movimiento.ts` (respeta movimiento reducido y tiene botón en el pie).
- Cotización: `src/scripts/cotizar.ts` → WhatsApp al número de `whatsapp.numero` en `site.config.json`.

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

| Comando            | Qué hace                                                      |
| ------------------ | ------------------------------------------------------------- |
| `npm run dev`      | Desarrollo en http://localhost:4321                           |
| `npm run check`    | typecheck + lint + contraste + build + enlaces                |
| `npm run shots`    | Capturas en 390px y 1440px en `screenshots/` (requiere build) |
| `npm run contrast` | Contraste WCAG AA de los tokens                               |
| `npm run og`       | Regenera `public/og-default.png` con la marca                 |

## Demo incluida

`/demo/lead-crm`: formulario móvil → asignación por ciudad y servicio → lead en un CRM ficticio. Datos de `src/demo/fixtures/`, todo en el navegador, sin red.

Reglas completas del proyecto en [CLAUDE.md](CLAUDE.md).

## Publicación en Cloudflare

La web y el panel corren en Cloudflare Workers (`wrangler.jsonc`). Cada unión a `main` compila con
`npm run build` y publica con `npx wrangler deploy`. Las claves van como secretos en Cloudflare
(cn-colombia-web → Settings → Variables and Secrets), nunca en el repo; publicar no las borra.

- Cada visita abre y cierra su propia conexión a la base (`src/servidor/db.ts`).
- Las páginas y fotos se guardan según su `s-maxage` (`src/middleware.ts`).
- Fuera del dominio oficial el panel muestra el aviso de prueba y no se cuentan visitas.
- Mientras Vercel siga como respaldo, allá se compila con su adaptador (`astro.config.mjs`).

## Panel /admin

Necesita Postgres y un cliente de Google. Copie `.env.example`, complete los valores y cárguelos en
el entorno. Las tablas se crean solas en el primer uso. `ADMIN_INICIAL` es el correo que entra como
primer administrador; las demás cuentas se manejan desde el panel. Ningún valor va en el repo.

En Google, la dirección de retorno autorizada es `<dominio>/api/auth/callback`.

La sección «Clientes» lee y cambia los contactos del CRM de Kaizen. El navegador solo le habla a este
sitio (`/api/admin/crm/`); el servidor llama al CRM con la credencial del nivel de la persona. Se
enciende al cargar `CRM_URL` y las tres `CRM_TOKEN_*` como secretos en Cloudflare y nunca con el
prefijo `PUBLIC_`. El asesor usa la misma credencial del editor. Quién hizo cada cambio queda en la tabla `crm_cambios`. `npm run test:crm` la prueba
contra un CRM ficticio.

La sección «WhatsApp» solo la ve quien administra. Consulta y conecta el número de CN por la web de Kaizen
(`/api/whatsapp/cliente`), con una clave que solo abre lo de CN. Se enciende al cargar como
secretos en Cloudflare `WHATSAPP_PANEL_URL` y `WHATSAPP_PANEL_CLAVE`. Quién pidió cada enlace queda en `crm_cambios`.
