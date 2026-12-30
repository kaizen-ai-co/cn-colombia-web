declare namespace App {
  interface Locals {
    /** Configuración del sitio con los datos de contacto que se editan en el panel. */
    sitio: import("@/content/schemas").SiteConfig;
    /** La página muestra el borrador del panel, no lo publicado. */
    borrador?: boolean;
  }
}
