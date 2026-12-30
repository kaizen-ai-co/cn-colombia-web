# Decisiones

## Tomadas

| Fecha                 | Tema                          | Decisión                                                                                                                                               | Efecto en el código                                |
| --------------------- | ----------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------ | -------------------------------------------------- |
| 27/11/2026            | Stack de la plantilla ligera  | Astro estático + islas React; contenido JSON validado con Zod                                                                                          | `src/content.config.ts`, `src/content/schemas.ts`  |
| 27/11/2026            | Gestor de paquetes            | npm con versiones exactas (`save-exact`)                                                                                                               | `.npmrc`, `package-lock.json`                      |
| 27/11/2026            | TypeScript                    | 6.0 hasta que `astro check` y `typescript-eslint` soporten TS 7                                                                                        | `package.json`                                     |
| 27/11/2026            | Anchos de evidencia           | 390 px (móvil) y 1440 px (escritorio)                                                                                                                  | `scripts/shots.mjs`                                |
| 25/11/2026 (Santiago) | Dónde corren las demos serias | Cloudflare Pages (DNS y Access ya existen)                                                                                                             | `public/_headers`                                  |
| 25/11/2026 (Santiago) | Repos                         | `main` protegido, PR con CI en verde                                                                                                                   | `.github/workflows/ci.yml`                         |
| 22/12/2026 (Lucas)    | Panel `/admin` funcional      | Solo `/admin`, `/api` y `/r` corren en el servidor (`@astrojs/vercel`); el resto sigue estático                                                        | `astro.config.mjs`, `src/panel/`, `src/servidor/`  |
| 22/12/2026            | Entrada al panel              | Google (OpenID Connect con `id_token` firmado, sin secreto que guardar) escrito en el repo, sin librería de sesiones: son tres rutas y dos tablas      | `src/servidor/google.ts`, `src/servidor/sesion.ts` |
| 22/12/2026            | Niveles de acceso             | Lector, editor y administrador; el servidor los revisa en cada petición                                                                                | `src/pages/api/admin/`                             |
| 22/12/2026            | Medición propia               | Sin cookies y sin guardar la IP; la huella del visitante cambia cada día                                                                               | `src/scripts/medir.ts`, `src/pages/api/evento.ts`  |
| 30/12/2026            | Clientes en el panel          | El servidor llama al CRM de Kaizen con una credencial por nivel; el navegador nunca la recibe. La consola sigue para aprobar mensajes, viajes y abonos | `src/servidor/crm.ts`, `src/panel/Clientes.tsx`    |

## Pendientes

- [ ] Marca oficial de Kaizen: colores hex, tipografías, radios y logo SVG → `src/styles/tokens.css`.
- [ ] Umbrales definitivos de rendimiento y accesibilidad (Lucas) → `docs/calidad.md`.
- [ ] Mover el repo a la organización de GitHub de Kaizen cuando haya acceso.
- [ ] Santiago: aprobar alcance, precio y fecha del panel antes de llevarlo a la web publicada.
- [ ] Asesoría legal del cliente: incluir la medición de visitas y el registro de cuentas en la política de datos.
