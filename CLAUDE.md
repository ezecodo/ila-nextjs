# CLAUDE.md — ila Next.js Project

## Stack

- **Framework**: Next.js 15 (App Router)
- **Language**: JavaScript (no TypeScript en src/, salvo algunos archivos de config)
- **Database**: MySQL via Prisma ORM
- **Auth**: NextAuth v5 (`src/auth.config.js`)
- **i18n**: next-intl — locales: `de` (default), `es`
- **Styles**: Tailwind CSS + CSS Modules (`src/styles/global.module.css`)
- **Storage**: Servidor Hetzner (imágenes y PDFs) — ver sección "Storage local"
- **Translations**: DeepL (`src/lib/translateDeepl.js`)
- **Email**: Resend (`src/lib/email.js`)

## Estructura de carpetas

```
src/
  app/
    [locale]/          # Todas las páginas públicas y dashboard
      dashboard/       # Panel de administración (protegido, solo admin)
      dashboard-users/ # Panel de usuarios normales + PDF-Abo (protegido)
      auth/            # Login / registro
      pdf-reader/      # Visor de PDFs (dev/test)
      components/
        PdfReader/     # Componente visor PDF flip-book (react-pageflip + pdfjs)
    api/               # API routes (Next.js Route Handlers)
    components/        # Componentes globales reutilizables
    globals.css        # Estilos globales
    styles/            # Estilos adicionales
  auth.config.js       # Configuración de NextAuth
  middleware.js        # Middleware de auth + i18n — NO TOCAR
  i18n/
    routing.ts         # Configuración de locales — NO TOCAR
    request.ts
    navigation.ts
  lib/
    prisma.js          # Cliente Prisma singleton
    email.js           # Envío de emails con Resend
    translateDeepl.js  # Integración con DeepL
    localUpload.js     # Helper para subir/borrar archivos en disco (reemplaza Cloudinary)
    slugify.js
    zod.js
    password.js
  styles/
    global.module.css  # CSS Modules globales
messages/
  de.json              # Traducciones alemán (idioma principal)
  es.json              # Traducciones español
prisma/
  schema.prisma        # Schema de la BD — NO TOCAR
  migrations/          # Migraciones — NO TOCAR
scripts/               # Scripts de utilidad y migración de datos (no tocar)
  pdf-abo-subscribers.json   # Lista de suscriptores PDF-Abo
  seed-pdf-abo.js            # Script para cargar suscriptores en BD (sin enviar emails)
```

## API Routes disponibles

```
src/app/api/
  activity-log/    articles/      beitragstypen/  dashboard/
  admin/           auth/          carousels/      editions/
  aktuelles/       authors/       categories/     entities/
  annual-index/    banners/       count/          events/
  gifts/           orders/        topics/         translate/
  interviewees/    regions/       subscriptions/  upload/
  links/           network/       toc-match/      users/
  user/            health/        media/
```

### API routes PDF-Abo relevantes
- `GET /api/user/pdf-abo` — verifica si el usuario actual tiene PDF-Abo activo
- `GET /api/admin/pdf-abo-invitations` — lista de invitaciones (admin)
- `POST /api/admin/pdf-abo-invitations` — crear invitación (admin)
- `DELETE /api/admin/pdf-abo-invitations/[id]` — eliminar invitación (admin)
- `POST /api/admin/pdf-abo-invitations/[id]/resend` — reenviar email de invitación (admin)
- `POST /api/admin/pdf-abo-invitations/upload-csv` — carga masiva por CSV (admin)
- `GET/POST/DELETE /api/editions/[id]/pdf-abo` — gestión del PDF privado de una edición (admin)

## Export CSV de Bestellungen y Abos (CiviCRM bridge)

Los pedidos de Dossiers y las suscripciones se procesan manualmente en CiviCRM. Para evitar que la persona tenga que copiar a mano desde el panel, hay un botón **"📥 Exportar nuevos (N)"** en `/dashboard/orders` y `/dashboard/subscriptions` que descarga un CSV con los registros `isNew=true`.

### Endpoints
- `GET /api/orders/export-csv` — CSV de pedidos de Dossiers con `isNew=true`
- `GET /api/subscriptions/export-csv` — CSV de suscripciones con `isNew=true`

### Convenciones de formato
- **Encoding**: UTF-8 con BOM (`﻿`) → Excel alemán abre directo con umlauts correctos.
- **Separador**: `;` (estándar europeo, no `,`).
- **Filename**: `ila-bestellungen-YYYY-MM-DD.csv` / `ila-abos-YYYY-MM-DD.csv`.
- **Headers en alemán** (la persona que procesa es nativo alemán).
- **Una fila por transacción** — los destinatarios adicionales van en columnas planas con prefijo (`Empfänger1*`, `Empfänger2*`, `Geschenkempfänger*`). NO usar múltiples filas por contacto: confunde al hacer data entry manual.
- **NO marca `isNew=false` al exportar** — el flujo "marcar como procesado" sigue siendo manual desde el modal, para que la persona pueda re-exportar si lo necesita antes de cerrar en CiviCRM.

### Auswertung de ventas (`/dashboard/sales`, 2026-12-15)
Link "📊 Auswertung" en el dropdown del carrito (desktop y mobile). `GET /api/analytics/sales?year=` (solo admin): por año calendario (hora de Alemania) pedidos de Hefte, ejemplares, Abos nuevos por tipo (`aboKind`: Probeabo > Geschenkabo > Digital > Förder > Ermäßigt > gedruckt — cada Abo cae en uno solo), donaciones extra, Prämien, países (normaliza "DE"/"deutschland"), Digital-Abo canjeados (`PdfAboInvitation.redeemedAt`, no es venta). Compara con el año anterior: el año en curso contra el **mismo tramo hasta hoy**. **Sin euros a propósito**: el precio depende del paquete/antigüedad/envío y el cobro está en CiviCRM. Los formularios nuevos arrancaron en oct-2025 → 2025 incompleto, la página lo avisa (`since`). "Jahresbilanz exportieren" arma el CSV en el navegador (BOM + `;`). Textos en `salesStats`.

### Disambiguación crítica (Abos)
- `Prämie` = el regalo físico que recibe el abonado como agradecimiento (relación `gift` → modelo `Gift`).
- `Geschenkempfänger*` = la persona a la que se le **regala la suscripción** (`giftRecipient*` en schema, solo si `isGift=true`).
- `VersandPrämie` = a quién se envía la Prämie cuando es Geschenkabo (`giftDelivery`: `to_payer` / `to_recipient`).
- `Geschenkdauer` = duración del Geschenkabo (1 año / hasta cancelación).

### Si se reactiva la promo de fin de año
La promo "3 meses gratis para tercera persona" (`promoGiftRecipient*` en schema) **NO está en el CSV** — se quitó porque la promo era de fin de año 2025. El componente `PromoGiftForm` sigue en el formulario por si se reactiva. Si vuelve a usarse activamente, hay que añadir columnas `PromoEmpfänger*` en `src/app/api/subscriptions/export-csv/route.js`.

## Estética del panel (2026-12-23)

Rectángulos, colores planos, sin degradados ni sombras. **Hecho**: Bestellungen y Abos. **Falta el resto** (~60 archivos con `rounded-*`/degradados), por tandas: 1) barra de módulos + inicio, 2) listas, 3) formularios y herramientas.
- **`dashboard/components/dashStyles.js`**: clases compartidas (`btnGreen`, `btnPrimary`, `btnSecondary`, `btnRow`, `btnClose`, `input`, `badge`, `badgeNew`, `badgeDone`). Usarlas en vez de repetir clases por botón.
- **Colores** (decisión de Eze): verde del DIGIabo (`#557a4c`) = acción que avanza el trabajo (exportar, marcar como listo, enviar); rojo = marca y lo que pide atención. Es una excepción, dentro del panel, a "verde = solo Digital-Abo".
- **Estado siempre explícito**: `<StatusBadge isNew>` (`MobileCards.jsx`), "Neu" rojo lleno / "✓ Bearbeitet" verde claro (`#cfe3cb`), en tabla y móvil. Nunca marcar solo uno de los dos.
- **Tablas sin scroll horizontal**: juntar datos en una celda (nombre + correo, tipo + formato) antes que sumar columnas.
- **Avisos**: `useDialog()` (`components/ConfirmDialog/useDialog.jsx`) en vez de `alert()`/`confirm()`: `tell({ title, message, tone })`, `ask({ …, confirmText, action })` y `{dialog}` al final del JSX. `action` corre con el aviso abierto y puede devolver el mensaje de resultado. Textos en `adminDialog`. Quedan ~40 archivos del panel con los del navegador.
- Marcar un Abo digital como bearbeitet **manda la invitación por correo de verdad** (no probarlo con datos reales).

## Pedido de Hefte (`/order/single-dossier-order`, rediseño 2026-12-23)

- `page.tsx` lleva carrito, reparto por destinatario y buscador; piezas en `parts/`; formulario en tres pasos en `components/OrderForm/` (`OrderForm.js`, `AddressFields.jsx`). Clases de campos en `order/formStyles.js`. Textos en `heftOrder` (y `orderForm`).
- **`parts/pricing.ts` = única copia de las reglas de precio.** Si no hay precio publicado (ofertas que no son 3 o 5, Hefte anteriores a 2017, varias direcciones o fuera de Alemania) devuelve `null` y la página dice que el importe llega con la factura: no inventar números.
- `POST /api/orders`: `botGuard`, cantidades enteras ≥ 1, mínimo de 3 en ofertas (`OFFER_MIN`, repetido en la API). Guarda con `$transaction([...])` en **lote**, no interactiva: esa se corta a los 5 s y con la base remota no alcanzaba. Por eso los ids se generan antes con `randomUUID()`.

## Páginas del dashboard

```
src/app/[locale]/dashboard/
  account/         articles/      editions/       k2/
  activity/        authors/       events/         links/
  admin/
    pdf-abo/       # Gestión PDF-Abo: solo suscriptores/invitaciones
    dossiers-pdf/  # Subir/ver/descargar el PDF completo de cada edición (separado de pdf-abo)
    backups/       translators/
  banners/         faq/            network/
  aktuelles/       carousels/     gifts/          regions/
  annual-index/    components/    instagram-generator/
  orders/          reviewer/      subscriptions/  topics/
  translators/     redaktion-team/ # Gestión del equipo editorial (ver sección propia)
```

## Roles y autenticación

- **admin**: acceso total al dashboard
- **translator**: solo `/dashboard/translators/*` y `/dashboard/account`
- **user**: solo `/dashboard-users` (artículos favoritos + cuenta)
- **user con PDF-Abo**: igual que user + módulo "Mis Dossiers PDF" (controlado por `PdfAboInvitation.isRedeemed`, no por rol separado)
- Protección gestionada en `src/middleware.js` — **NUNCA modificar**

## Barra de módulos del dashboard (`DashboardStats.js`)

Fila de botones/dropdowns fija arriba de todo el dashboard admin (`sticky top-0`). Desktop: `hidden md:flex flex-wrap` (no `flex-nowrap`) — en pantallas más chicas que la que se usó para armarla originalmente, los botones que no entran pasan a una segunda línea en vez de cortarse. **No usar `overflow-x-auto` para esto**: los dropdowns (`StatCardDropdown`) y tooltips (`StatCard` con prop `tooltip`) cuelgan `position: absolute` del botón: si el contenedor de la fila tiene `overflow-x` no-visible, el navegador fuerza `overflow-y` a recortar también (no se puede tener `overflow-x:auto` + `overflow-y:visible` en el mismo elemento), lo que corta esos menús en **cualquier** pantalla, no solo la chica.

- **`StatCardDropdown` prop `iconOnly`**: oculta el label de texto y el `min-w-[115px]` fijo, dejando solo el ícono (con el label como `title` nativo). Usado en Bestellungen (mismo patrón visual que Cuenta/Redaktion/Analytics/FAQ, que ya eran solo-ícono vía `StatCard`).
- **`StatCardDropdown` items con `{ heading: "..." }`**: agrupa ítems dentro de un mismo dropdown con un separador chiquito no-clickeable, sin agregar un submenú/flyout (más interacción de la que amerita un puñado de ítems). Usado en "Inhalte", que fusiona Artikel/Ausgaben con Aktuelles/Veranstaltungen (antes eran dos dropdowns separados; se fusionaron para ahorrar un botón entero en la fila).
- **`StatCard` prop `tooltip`** (ya existía, no se usaba): acepta JSX, se renderiza en un popup oscuro con flechita (mismo estilo que DIGIabo/GLOBila/VACAPila). Se usó para diferenciar Redaktion (`FaClipboardList`, estadísticas de producción editorial) de Analytics (`FaChartLine`, tráfico del sitio) — antes ambos usaban íconos de gráfico casi idénticos (`FaChartBar` vs `FaChartLine`) y eran indistinguibles a simple vista.
- El menú mobile (`md:hidden`, JSX aparte más abajo en el mismo archivo) es una lista plana con `<Link>` y encabezados de sección — mantenerlo en el mismo orden que la barra desktop cuando se reordene algo ahí (p. ej. Bestellungen vive después de Verwaltung en ambos).

## Sistema PDF-Abo

### Modelo de datos
- `PdfAboInvitation` — whitelist de emails autorizados (`email`, `name`, `isRedeemed`, `redeemedBy`, `startDate`, `endDate`)
- `EditionPdf` — PDF privado de cada edición (`editionId`, `pdfUrl`, `fileSize`, `pageCount`) — relación `Edition.pdf`

### Flujo completo
1. Admin carga emails en `/dashboard/admin/pdf-abo` (individualmente o por CSV)
2. Admin sube el PDF completo de cada edición en `/dashboard/admin/dossiers-pdf` (módulo separado, ver abajo)
3. Admin envía invitación por email (botón ✈️ por cada suscriptor) — el link incluye email y nombre pre-rellenados
4. El suscriptor hace click → llega a `/auth/signup?pdfAbo=true&email=...&name=...` con el form pre-rellenado y el email bloqueado
5. Al registrarse, `PdfAboInvitation` se marca `isRedeemed: true` y se vincula al `User`
6. El suscriptor ve el módulo "📰 Mis Dossiers (PDF)" en `/dashboard-users`
7. En cada tarjeta de ese módulo (`PdfDossiers.jsx`) hay un botón ⬇ para descargar el PDF (`<a download="ila-<number>.pdf">`, hermano del `<button>` de la tarjeta — un link no puede ir dentro de un botón). El nombre bonito solo se aplica si el PDF es del mismo origen que la página (en local, cross-origin, el navegador lo abre en pestaña). Ojo: sigue sin auth en `/api/media/pdfs-private/` (ver abajo).

### Acceso a PDFs privados
- Los PDFs se sirven desde `/api/media/pdfs-private/...` — actualmente sin auth (pendiente implementar verificación)
- Para verificar acceso: `GET /api/user/pdf-abo` → `{ hasPdfAbo: boolean }`
- El visor usa `PdfReader` component (`react-pageflip` + `pdfjs` desde CDN, un `<canvas>` por página — no genera ninguna capa de texto propia, así que cualquier cosa rara en la página **está en el PDF de origen**, no la agrega el reader)
- `PdfReader`/`BookPage`: el `RenderTask` de `page.render()` se guarda y se cancela explícitamente en el cleanup del efecto — si no, un render viejo (p. ej. disparado por un reajuste de `width` justo al abrir) puede terminar de pintar DESPUÉS de que el canvas ya cambió de escala, dejando texto gigante/atravesado superpuesto. No sacar ese `renderTask.cancel()`.

### Módulo "Dossiers PDF" (`/dashboard/admin/dossiers-pdf`)
- **Separado a propósito de `pdf-abo`**: antes vivía como sección dentro de la página de suscriptores; se movió a Verwaltung porque son cosas distintas (gestionar quién tiene el Digital-Abo vs. subir el PDF de cada edición).
- Componente `DossiersSection.jsx` vive en esa misma carpeta (no en `pdf-abo/`).
- Por fila: **Ver** (abre `/pdf-reader?url=...` en pestaña nueva — mismo visor que usan los suscriptores, para corroborar que el PDF se vea bien) y **Descargar** (`<a download>` con el PDF crudo, para abrirlo con otro programa y descartar si un problema es del archivo o del reader).
- Link en el dropdown "Verwaltung" de `DashboardStats.js` (desktop y mobile), key de traducción `stats.dossiersPdf`.

### Archivos clave
- `src/app/[locale]/dashboard/admin/pdf-abo/page.jsx` — página admin (solo suscriptores/invitaciones)
- `src/app/[locale]/dashboard/admin/dossiers-pdf/page.js` + `DossiersSection.jsx` — upload/ver/descargar PDF por edición
- `src/app/[locale]/dashboard-users/page.js` — dashboard usuario (muestra módulo PDF si tiene ABO)
- `src/app/[locale]/components/PdfReader/PdfReader.jsx` — visor flip-book
- `src/app/[locale]/pdf-reader/page.js` — página de prueba del visor (`/de/pdf-reader?url=...`) — el botón cerrar intenta `window.close()` (funciona si se abrió en pestaña nueva sin más historial, como desde "Ver" en Dossiers PDF); si el navegador no lo permite, cae al formulario de prueba de siempre

### PDFs privados en Hetzner
```
/usr/home/ilaweb/ila-uploads/pdfs-private/editions/<number>/ila_<number>_<timestamp>.pdf
```
- **No usar `/api/media/`** para PDFs privados hasta implementar auth — pendiente
- Los PDFs públicos de artículos siguen en `pdfs-public/`

## Artikel ohne Bild (`/dashboard/admin/fehlende-bilder`)

Herramienta para completar imágenes faltantes por dossier. Link en "Verwaltung" de `DashboardStats.js` (desktop y mobile), key `stats.missingImages`, textos en el namespace `missingImages`.
- **"Sin imagen"** = sin imagen principal (`Image.contentType: "ARTICLE"`, `contentId = beitragsId || id`); las `ARTICLE_INLINE` no cuentan. Lo calcula `GET /api/admin/articles-without-images` (sin params: dossiers con `missingCount`; con `?editionId=`: artículos faltantes ordenados por `startPage`, los sin página al final, + `pdfUrl` de `EditionPdf`).
- Al elegir un artículo se abre el Dossier-PDF en su `startPage`: arrastrar un rectángulo recorta la imagen (`cropPdfRegion`), que entra al mismo `ImageGalleryManager` donde también se suben archivos (p. ej. los que manda el layout).
- Guardar usa `POST /api/articles/[id]/images` (solo **agrega** una imagen, no toca nada más) — **no** el PUT de `/api/articles/[id]`, que es el guardado completo del editor clásico y puede borrar imágenes vía `keepImages`.
- Artículos sin página: Von/Bis editables arriba del PDF → `PATCH /api/articles/[id]/pages` (solo `startPage`/`endPage`).
- **"Kein Bild nötig"** (artículos que no llevan imagen) se guarda **solo en localStorage** (`ila-fehlende-bilder-skip`) — no hay campo en la base; por eso el `missingCount` del selector los sigue contando.
- `loadPdfJs`/`cropPdfRegion` viven en `src/lib/pdfCrop.js`, compartidos con Artikel aus PDF.

### Recorte girable (`PdfCropBox`, ambas herramientas)
Para imágenes **inclinadas** en la maqueta (texto envolviéndolas en diagonal). Al soltar el rectángulo **no se recorta todavía**: queda un recuadro editable (`components/PdfCropBox/PdfCropBox.jsx`) — mover (arrastrar adentro), 8 manijas de tamaño (trabajan en el marco girado), manija redonda arriba para girar (Shift = grados enteros, teclas `[`/`]` ±1°, Shift+tecla ±0,1°), confirmar con "✂ Ausschneiden"/Enter, cancelar con ✕/Esc.
- El padre guarda el recuadro en **coords PDF escala 1, origen arriba-izq** `{ cx, cy, w, h, angle }` y lo pasa a px al renderizar — así un cambio de zoom no lo desalinea.
- `cropPdfRegion(pdfDoc, page, box)` renderiza la página a 3× y la rota al revés alrededor del centro → el JPEG sale **enderezado**. Fondo blanco por si el recuadro se sale de la página.
- Con varios recuadros abiertos (Artikel aus PDF muestra todas las páginas), el teclado solo actúa sobre el último tocado (`activeBoxToken`).

### Recortar del PDF al editar un artículo (`ImageGalleryManager` + `PdfCropViewer`)
- `components/PdfCropViewer/PdfCropViewer.jsx` = visor de un Dossier-PDF página por página (navegación, zoom, indicador "Seite des Artikels") con `PdfCropBox`; cada recorte confirmado llega como `File` JPEG a `onImage`. Cachea el documento por URL (`docCache`) para no re-descargar el dossier al reabrir. Lo usan "Artikel ohne Bild" y el módulo de imágenes.
- `ImageGalleryManager` acepta props **opcionales** `dossierEditionId`/`dossierStartPage`/`dossierEndPage`: si vienen, aparece "📄 Aus Dossier-PDF ausschneiden" → modal (portal a `body`) que busca el PDF vía `GET /api/editions/[id]/pdf-abo` y abre en `startPage`. Los recortes entran a la galería del formulario como un archivo más y se guardan con el **botón normal** del editor — sin endpoints aparte ni riesgo con `keepImages`.
- Pasan esas props el editor clásico (`edit/[id]/page.js`) y `ArticleFormV2`; los demás usos del módulo (Aktuelles, eventos, Geschenke, Redaktion) no las pasan y quedan iguales.
- Artikel aus PDF (y el Dossier-PDF del editor de artículos) usan la mesa de trabajo compartida `components/DossierWorkbench/` (`PdfPageView` + `PdfCropBox`), porque muestran el dossier entero con capa de texto — ver "Mesa de trabajo compartida" en Artikel aus PDF.

## Artikel aus PDF (`/dashboard/articles/from-pdf`)

Herramienta para digitalizar el archivo histórico de ila (50 años de dossiers, muchos escaneados con OCR): se abre un PDF, se selecciona texto directo sobre la página y se arma el artículo sin tipear de nuevo. Link "➕ Artikel aus PDF" en `/dashboard/articles` (promovido de "en pruebas" a link normal). Archivo principal: `src/app/[locale]/dashboard/articles/from-pdf/page.js`.

### Requisito: el PDF de origen necesita OCR
La herramienta **no genera su propia capa de texto** — depende 100% de que el PDF subido a Dossiers PDF ya tenga texto seleccionable (OCR), aunque sea invisible sobre la imagen escaneada. Un PDF puramente imagen (sin OCR) no tiene nada para seleccionar y la herramienta "no reconoce texto" — no es un bug, es que falta ese paso.
- Caso real (2026-08-23): `ila-info nr. 1` y `nr. 2` (las primeras ediciones, de 1976/77) llegaron escaneadas por el equipo (Henry) con el `Producer: BookChanger 4.6.3`, sin ningún OCR — `pdftotext` devolvía 0 caracteres en las 16 páginas.
- Se les corrió OCR retroactivo con `ocrmypdf -l deu --force-ocr archivo.pdf archivo_ocr.pdf` (herramienta CLI, `brew install ocrmypdf tesseract-lang` para el paquete de alemán) — pasó de 0 a ~54.000 caracteres extraíbles por dossier. El PDF resultante es el que va a Dossiers PDF, no el original.
- DPI: los scans de Henry venían a **233 DPI** (no 96, que es resolución de pantalla) y el OCR salió razonablemente bien igual; lo recomendado para buen OCR es **300 DPI**.
- Si vuelven a llegar dossiers viejos sin OCR, correrles `ocrmypdf` antes de subirlos es responsabilidad de quien los sube (hoy, manual) — ver "Backlog de producto" en la sección de Roadmap institucional para la idea de automatizar esto al subir el PDF.

### Mesa de trabajo compartida (`components/DossierWorkbench/`)
El visor del PDF con sus herramientas es **una sola implementación** para Artikel aus PDF y para el checkbox "📄 Dossier-PDF im Editor anzeigen" del editor de artículos (`ArticleFormV2`, hoy solo editor v2). Antes el editor tenía una copia recortada y vieja (`DossierPdfPanel`, borrado 2026-09-30) sin Bild/Gedicht/zoom/barra flotante, y `src/lib/pdfSelection.js` era otra copia desactualizada de la reconstrucción de texto — se fueron separando. **No volver a copiar**: cualquier cambio de herramienta/heurística va acá y vale para las dos.
- `useDossierWorkbench` — estado + herramientas (Markieren/Text/Bild/Gedicht), zoom, navegación, selección, inserción al publilab. Opciones del llamador: `onCropImage(file, url, page)`, `routeTextRegion(text)` (from-pdf manda el Textbereich al campo activo — Titel/Vorspann/Autor:in…; devuelve true si lo tomó), `onTextWithoutEditor`, `floatBarActive`.
- `DossierWorkbenchPanel` — layout del Vollbild (leftPanel del publilab); `navExtra` = botones propios (from-pdf: "🔁 Dossier wechseln").
- `DossierPdfWorkbench` — wrapper para el editor de artículos: carga el PDF de la edición, abre en `startPage` (o donde encuentre el título), los recortes van a la galería del formulario.
- `src/lib/pdfSelection.js` — **única** copia de limpieza/columnas/párrafos/entretítulos/Modo Poema (`paragraphsFromItems`, `linesFromItemsLiteral`, `reflowBodySelection`…).

### Elegir el dossier
- "📚 Aus PDF-Abo wählen" trae el PDF desde `EditionPdf` (mismo storage que el módulo Digital-Abo) — **no hay upload manual** (se sacó el botón "Dossier-PDF hochladen"; el flujo es siempre a través de dossiers ya subidos en Dossiers PDF).
- Al elegir, fija automáticamente `editionId` (antes había que elegirlo aparte en el select "Dossier (Ausgabe)").
- Panel colapsable **"📋 Bereits im Dossier: N"** (arranca replegado) — `GET /api/articles/edition/[number]` (recibe el NÚMERO de edición, no el id de la BD; para rol admin devuelve TODOS los artículos, publicados o no) para chequear contra el índice antes de transcribir uno que ya existe. Se refresca solo al crear un artículo nuevo.
- **"🔁 Dossier wechseln"** en la barra de navegación reabre el selector sin ir para atrás — pide confirmación si ya hay título/cuerpo cargado (el formulario no se borra solo, pero cambia el PDF de fondo).

### Selección de texto y reconstrucción de párrafos
Dos modos, ambos pasan por la misma reconstrucción geométrica (`paragraphsFromItems` → `linesToParagraphs`): selección nativa (arrastrar sobre el texto) y **"Textbereich"** (dibujar un rectángulo — cruza columnas, reordena por orden de lectura aislando columnas por huecos verticales sin texto).

**Detección de títulos/entretítulos (`isHeading`)** — el font-family que reporta el OCR de páginas escaneadas suele ser el mismo para todo el documento (una única fuente "invisible" para poder seleccionar texto sobre la imagen), así que esa señal casi nunca sirve; la detección es mayormente geométrica:
- Línea más alta que la mediana del cuerpo, usando `l.hDominant` (altura del texto que realmente compone la línea, ponderada por caracteres) y **no** `l.h` (el máximo) — una línea que se fusiona con un drop cap (letra grande decorativa) tiene `l.h` inflado por esa letra aunque el resto sea texto normal.
- Línea marcadamente más corta que la columna, pero **solo en corridas aisladas de ≤2 líneas seguidas** (`narrowRunLen`) — una corrida larga de líneas angostas consecutivas es texto envolviendo una imagen incrustada en la columna, no un título.
- Excluye líneas que terminan en `. ! ? :` (etc.) — una línea que termina en "?" es una Frage de entrevista (ver abajo), no un entretítulo, y se maneja aparte.
- El cuadradito negro (■) que algunos dossiers ponen al final del artículo, que el OCR confunde con una "n" suelta pegada al punto (`"...wechseln. n"`), se limpia en la **última línea de cada columna antes de evaluar `isHeading`** — si se limpiara recién al final (a nivel párrafo), la última oración del artículo quedaría con la puntuación tapada por esa "n" y se detectaría como título.
- Al espaciar palabras dentro de una línea (`linesToParagraphs`), el umbral de gap usa la altura del **span individual** (`it.h`), no la de toda la línea (`l.h`) — con un drop cap en el mismo grupo de línea, `l.h` queda inflado y ningún espacio entre palabras normales lo supera (todo el resto de la línea queda pegado sin espacios).
- **Agrupado de líneas por baseline (Y)**: la tolerancia es **proporcional** a la altura del texto (`min(cur.h, it.h) * 0.5`, mínimo 3px), no un píxel fijo — con un número fijo (había quedado en `6`), un dossier con line-height más apretado que el caso calibrado (fuente chica, scan viejo) podía fusionar dos líneas físicas distintas en una sola: el orden por X mezclaba palabras de líneas distintas (texto con cláusulas fuera de orden) y el espaciado intra-línea, más estricto que el salto de línea normal, se comía el espacio real entre ellas — reportado por el equipo editorial como "palabras pegadas" y "líneas mezcladas" en dossiers concretos.
- **Texto con sombra** (`dropShadowDuplicates`, 2026-10-26): títulos sobre foto maquetados como dos cajas iguales corridas 1–3 px (sombra para el contraste, p. ej. "It takes four to tango") salían duplicados. Se descarta el span con el **mismo texto** a menos de media altura de línea de otro — corre al entrar a `paragraphsFromItems` (cuerpo, Textbereich, Gedicht) y en `getSelectionText()`, que reemplaza a `sel.toString()` para `lastSelectionRef` (Titel/Untertitel/Autor:in con "← Auswahl"); sin sombras devuelve `toString()` tal cual. Limitación: si la sombra quedó partida en spans distintos que el texto, no se detecta. Deja `console.debug("[shadowText]", …)` con la cantidad descartada.
- `console.debug("[isHeading]", …)` queda activo a propósito (dev-only) para calibrar casos nuevos con datos reales en vez de ajustar umbrales a ciegas — no sacarlo sin necesidad.

**Preguntas de entrevista**: un párrafo *completo* que termina en "?" (no una línea corta — las preguntas suelen ser 1-2 oraciones, más largas que un Zwischentitel típico) se detecta a nivel párrafo en `appendChunkToEditor`, no en `isHeading` (a nivel línea). Se manda a `editorApi.current.appendQuestion()` en vez de `appendHeading` — crea un bloque tipo `"question"` (badge "F") en vez de `"subtitle"`, con `headingLevel: 4` por defecto (antes cualquier entretítulo, incluidas las preguntas, quedaba en H3). Solo aparece el campo "Gesprächspartner:in" (entrevistado) si el Beitragstyp elegido es `"Interview"` (mismo criterio que `ArticleFormV2`).

### Textbereich → campo activo
`activeFieldRef` (ref, no state) trackea el último campo de texto enfocado y decide a dónde manda el "Textbereich" al insertar: `"body"` (default) | `"title"` | `"subtitle"` | `"vorspann"` | `"additionalInfo"` | `"author"`. Foco en Titel/Untertitel/Vorspann/Zusatzinfo/Autor:in lo marca; abrir el Vollbild lo resetea a `"body"` (los demás campos no son visibles ahí). Titel/Untertitel se aplanan a una línea y se **agregan** (no reemplazan); Vorspann/Zusatzinfo se envuelven en `<p>` y se agregan al HTML de su `QuillEditor`; Autor:in pasa por `cleanAuthorName` + `addAuthorByName` (check-existe-o-crea, igual que el botón "← Auswahl").

- **Vorspann usa `QuillEditor`** (antes era un textarea plano sin ningún formato) con un `toolbar` reducido (`VORSPANN_TOOLBAR = [["bold","italic"],["link"],["dossier"]]`) — el toolbar default (headers, listas, poema…) no entraba en el panel angosto del modo split y se cortaba.
- **Autor:in y Gesprächspartner:in** usan `AsyncSelect` (mismo patrón que Regionen/Themen): buscan y ofrecen "➕ Neu anlegen" si no hay match exacto. `loadOptions` **debe ser `async`** (devolver una Promise) — una función sync que devuelve un array plano deja el spinner de carga colgado para siempre, porque `react-select/async` espera `.then()` en el valor devuelto.

### Cuerpo (Publilab / `InterviewEditor` en modo split)
- La selección del PDF se inyecta como bloques vía `apiRef.current.{appendText, appendHeading, appendQuestion}` (contrato del modo split — ver memoria "publilab como editor editorial unificado").
- Caret y scroll van al **final** de lo recién insertado, no a la unión con lo anterior (`lastInsertedIdxRef`/`batchStartedRef` en `InterviewEditor.jsx`) — el caret personalizado (`updateCaret`) mide el rect del rango de la selección; si el rango queda anclado al contenedor en vez de a un nodo de texto real (p. ej. `selectNodeContents` + `collapse` sobre el div en vez de `setCaretAtTextOffset` con el offset exacto), el caret se dibuja del tamaño de todo el bloque.
- **Continuación entre selecciones separadas**: si el párrafo anterior no cerró la oración (no termina en `. ! ? : ;`), la siguiente selección se **fusiona** en el mismo `<p>` (con espacio) en vez de quedar como párrafo aparte — típico cuando el texto se corta justo en un salto de columna/página y hay que traerlo en dos selecciones. Ver `htmlEndsSentence`/`mergeAnswerHtml` dentro de `appendText` en `InterviewEditor.jsx` (`mergeAnswerHtml` ya existía para la fusión de bloques con Backspace; se reutiliza acá).
- **Backspace al inicio de un párrafo / Delete al final** (dentro de un bloque) usa una fusión propia (`mergeParagraphIntoPrevious` en `InterviewEditor.jsx`), no la nativa: Chrome parte el párrafo en su primer `<br>` al fusionar, lo que deshacía un Shift+Enter ya corregido más abajo al arreglar un salto de más arriba. Agrega espacio en la unión y deja el caret después (sin `&nbsp;` al hacer Shift+Enter ahí).
- **Deshacer la última inserción** (botón "↶ Einfügung rückgängig" + ⌘Z/Strg+Z): cada lote que entra por `apiRef` guarda una foto de los bloques (`withUndo`, pila de 20). Cualquier edición a mano vacía la pila — así ⌘Z solo se intercepta si lo último fue una inserción; si no, es el deshacer nativo del campo.
- **✕ por bloque** (Fließtext/Frage/Zwischentitel, visible al hover/foco) — imagen/lista/poema ya lo tenían.
- **Kasten y teclado** (`kastenBoundaryAction` en `InterviewEditor.jsx`): Backspace al inicio de un Kasten, Backspace justo después, y Delete justo antes **no hacen nada** (una línea vacía en el borde sí se borra) — Chrome sacaba la primera línea del recuadro y la pegaba al párrafo de afuera, y `onMergeUp` metía un Kasten-bloque entero en el Fließtext de arriba (también bloqueado: nunca se fusiona un bloque con `quote` por teclado). **Enter dentro de un Kasten**: en el medio (queda texto después del caret) = línea nueva dentro del mismo Kasten (antes partía el bloque en dos Kästen); **al final** del Kasten = sale a un bloque A nuevo debajo (el flujo de trabajo habitual para cerrar un Kasten — no romperlo: un primer arreglo hizo que Enter quedara siempre adentro y se perdió esa salida); si la línea final está vacía, se borra antes de salir. El Kasten se deshace con ❝.
- **Bloque "▥ Spalten"** (publilab, 1–3 columnas — 1 = recuadro con marco; 2–3 = p. ej. poema partido o original | traducción): cada columna es un `ColumnEditor` (contenteditable) con HTML restringido — texto, `<br>`, `<b>`/`<i>` (`sanitizeColHtml`, acepta también texto plano viejo). Enter = salto de línea; Enter doble = línea en blanco = estrofa nueva. Negrita/cursiva con la barra flotante del margen (mismo `marginSlot` que el Fließtext). Con una columna enfocada, lo que entra desde el PDF va a **esa** columna (`appendToFocusedColumn`, dentro de `withUndo` → ⌘Z también funciona). Chip "📥 PDF → Spalte N" en el bloque mientras es destino; **"✕ Weiter unter der Tabelle" o Esc** (`endColumnMode`) terminan el modo columna y lo siguiente entra como bloques normales justo debajo de la tabla — sin esto, con la tabla como último bloque no había forma de salir. Enfocar otro bloque también lo termina. Dos modos (`layout`, selector en el bloque): **Fließend** (default en bloques nuevos, clase `ila-columns-flow`) = UN texto que el impreso partió en columnas por espacio (p. ej. un poema alemán que sigue de izq. a der.) — cada columna fluye sola, una sola fila; **Strophen nebeneinander** = textos en paralelo (original | traducción), alineados por estrofa. Alinear por estrofa un texto que NO es paralelo mete huecos (la fila mide lo que la estrofa más alta) — fue el primer diseño y falló con el primer caso real. Bloques guardados sin la clase `ila-columns-flow` se leen como alineados. Formato (`columnsToHtml`/`columnsFromEl`): `<div class="ila-columns ila-columns-2 [ila-columns-head]">` con un título opcional de toda la tabla (`<hN class="ila-columns-title">`, H2/H3/H4, default H4 — enfocado, también recibe texto del PDF), una `.ila-col-row` por estrofa y una `.ila-col` por columna — solo `<div>`+`<br>`, sin `<p>`, así `autoDetectHeadings`/`autoFormatHeadings` de las páginas públicas no lo tocan (no hizo falta tocar las 4 copias de transforms). CSS en `globals.css` (`.ila-columns`; marco gris + **rayita roja corta** arriba a la izquierda vía `::before` — a propósito no el filete izquierdo del Vorspann, que se confunde, ver Kasten): lado a lado desde 640px; en mobile cada fila se apila (original y abajo la traducción, con filete). `htmlToQa` excluye esos `div` de la normalización `div → p`. El PDF de artículos (react-pdf) lo muestra apilado.
- **Spalten — "Fließtext" y foto del Kasten** (`InterviewEditor.jsx`): checkbox **Fließtext** (`prose`, clase `ila-columns-prose`) saca los saltos de línea de la maqueta dentro de cada párrafo (`reflowStanza`: une líneas, deshace cortes con guion salvo `Macht- und…`) — al tildarlo reacomoda lo ya cargado y lo que entre después del PDF; opt-in porque en poemas los saltos son versos; destildar no restaura los saltos. Botón **🖼 Bild** = foto opcional arriba de todo dentro del marco (Kasten con foto): se guarda como `<img class="ila-columns-img">` suelto dentro del `.ila-columns`, con Bildunterschrift = `alt` y Bildnachweis = `title` (el `<figure>`/pie lo arma `wrapInlineImagesWithCaption` al renderizar, como cualquier imagen). Usa el mismo flujo de inserción que el bloque de imagen (`triggerImageInsert(afterIdx, columnBlockIdx)` → `columnImageTargetRef`), así que también ofrece los recortes del PDF; la URL se registra como `ARTICLE_INLINE` vía `onUrlInserted`. La foto ocupa siempre el ancho del marco: para achicarla se achica el **recuadro entero** con el selector S/M/L/■ del bloque (`width` → clases `ila-columns-w35/50/75`; ■ = sin clase) y, si es angosto, ⬅⬛➡ (`align` → `ila-columns-left/right`, float con el texto envolviéndolo; centrado sin clase). Solo desktop (≥768px), en mobile siempre ancho completo — mismo criterio que las imágenes flotadas.
- **Spalten — foto por columna y "ohne Rahmen"** (`InterviewEditor.jsx`): además de la foto única del Kasten, cada columna puede llevar su foto (botón "🖼 Bild in Spalte N" arriba de la columna; `block.colImages[c] = { url, alt, title }`) — p. ej. un tríptico de retratos con su pie cada uno. Se guarda como una fila propia arriba del texto: `<div class="ila-col-row ila-col-imgrow">` con una `.ila-col` por columna y un `<img class="ila-col-img">` suelto (pie = `alt`, crédito = `title`, como cualquier imagen). `columnsFromEl` lee esa fila aparte — **no** cuenta como texto. Mismo flujo de inserción (`triggerImageInsert(afterIdx, blockIdx, col)`), así que ofrece los recortes del PDF. Checkbox **ohne Rahmen** (`frameless`, clase `ila-columns-plain`) saca marco, rayita roja y padding — una fila de fotos no es un Kasten. Desktop lado a lado; mobile apiladas a ancho completo. Ojo: el texto que en el impreso corre en 3 columnas *debajo* de las fotos es Fließtext normal del artículo, no va en el Spalten.
- **Spalten — "Hintergrund" y ajustes de la fila de fotos** (`globals.css`): checkbox **Hintergrund** (`tinted`, clase `ila-columns-tint`) = fondo de color **fijo, no elegible** (`#edf4ec`, el verde `#89B881` muy aclarado; oscuro `#1e2a1c`) para marcar una pieza aparte del artículo (serie de fotos + su texto), como el fondo gris del impreso. Es una excepción consciente a "verde = solo Digital-Abo"; el color está en una sola regla. Con fondo **nunca hay marco gris ni rayita roja** (pedido de Eze: el borde encima ensuciaba), tildado o no "ohne Rahmen", y conserva el padding. Dos bloques con fondo seguidos se pegan (`margin-top` negativo) y se leen como una superficie — así se arma fotos en 3 columnas + texto a una columna. Un Spalten con fotos por columna hace `clear: both` (selector `:has(> .ila-col-imgrow)`, salvo que el propio bloque flote): al lado de un Kasten flotado, las filas (`display:grid`) se encogían al hueco y las fotos salían diminutas. Al poner la primera foto de columna, el bloque pasa solo a ancho completo (■).
- **Poem → Spalten (2026-10-26)**: el botón "📜 Poem" de la barra del publilab se sacó — para poemas se usa Spalten (un solo camino, el que se le enseñó al equipo). La herramienta **"Gedicht"** de la mesa de trabajo (`appendPoem`) ahora crea un **Spalten de 1 columna** (`layout: "flow"`); estrofas seleccionadas por separado se suman al mismo bloque con línea en blanco, solo si es el que creó Gedicht en esta sesión (marca `gedicht`, no se guarda) — no se mete en un Spalten armado para otra cosa. El bloque Poem viejo (`<div class="poem">`, render y CSS `.poem`) **sigue existiendo** para artículos ya publicados: se lee, se edita y se ve igual. Los poemas nuevos ya no salen en cursiva automática (si la redacción lo extraña: casilla "Gedicht" en Spalten como mejora aparte). En la misma tanda se sacó el contador "✅ Fettdruck / ⚠️ per «?» · N F · N T · N A" del encabezado del publilab (resto de cuando era solo para entrevistas; confundía).
- **Spalten — "Titel pro Spalte"** (casilla `header`, clase `ila-columns-head`; antes se llamaba "1. Zeile = Überschrift"): el primer párrafo de cada columna (hasta la 1ª línea en blanco) = título de esa columna, en fila propia enfrentada. Se ve con tamaño de título (1.125rem, 700), no solo negrita. El CSS usa `:first-of-type` + `.ila-col-imgrow + .ila-col-row`, **no** `:first-child`: con título general o foto del Kasten delante, `:first-child` no aplicaba (bug viejo). Se evaluó un campo de título propio por columna (formato nuevo) y se descartó por ahora: el equipo recién aprendió Spalten.
- **Modo Poema une versos cortados por la maqueta** (`isWrapped` en `linesFromItemsLiteral`, `src/lib/pdfSelection.js`): une una línea con la anterior si la primera palabra no habría entrado en la anterior (columna angosta) Y la línea sigue en minúscula o la anterior termina en guion (`Bräuti-`+`gams` → `Bräutigams`). Los versos que empiezan en mayúscula nunca se unen.
- Abrir el Vollbild salta directo a la página cargada en "Seiten" (`bodyFrom`), si hay — reintenta por `requestAnimationFrame` hasta que la página exista en el DOM en vez de asumir un delay fijo (el panel izquierdo, montado vía prop `leftPanel` de `InterviewEditor`, puede tardar más de un par de frames).

### Al crear el artículo
- Publica de inmediato: `isPublished` se deriva de un campo **"Datum"** editable (pasado/hoy → publica ya; futuro → queda programado, mismo criterio que `new/page.js`). Antes quedaba fijo a "ahora" sin forma de cambiarlo.
- Manda `userId` (de `useSession()`) — sin esto `/api/articles/route.js` **no genera el log `CREATE_ARTICLE`** (solo loguea si `formData.get("userId")` existe).
- El log de actividad incluye `createdFromPdf` en el metadata → `ActivityFeed.js` muestra "(via Artikel aus PDF)" junto al título, para distinguirlo de artículos cargados por el editor estándar.

### Removido
- El botón "✨ Mit Claude strukturieren" (estructuración automática del cuerpo vía Claude API) se sacó del tool por no funcionar bien. La ruta `/api/ai/structure-article` sigue en el repo pero **huérfana** (sin ninguna UI que la llame) — no borrar sin revisar, ver memoria "PDF→Artikel con Claude API".

## Redaktion Team (equipo editorial, página `/about/editorial`)

Antes "Die Redaktion" (nombres+bios de las 15 personas del equipo) estaba hardcodeado como JSX puro en `about/editorial/page.tsx` (párrafos `<p><strong>Nombre</strong> bio...</p>`, alemán y español por separado, sin base de datos ni fotos). Se migró a un módulo CRUD propio para que el equipo lo edite sin tocar código.

### Modelo de datos — `RedaktionMember`
- **Deliberadamente separado de `Author`** (que representa gente que firma artículos, migrado de Drupal con `drupalId`) — son conceptos distintos aunque haya personas que estén en ambas tablas sin ningún vínculo entre sí.
- Campos: `name`, `bio`/`bioES` (texto plano, no HTML — no hace falta rich text para un párrafo de bio), `photoUrl` (opcional — hoy nadie del equipo quiere subir foto, por eso el diseño contempla avatar con iniciales como fallback), `order` (entero, controla el orden en la página pública, sin drag-and-drop, solo un input numérico en el form), `createdAt`/`updatedAt`.
- **Sin `role`/`isActive`** a propósito — se evaluó agregarlos y se descartó: el cargo iba embebido en la bio como ya estaba, y "quitar" a alguien es borrado directo, no un toggle de activo/inactivo.

### API — `/api/redaktion-team`
- Mismo patrón que `gifts` (`POST` único crea o actualiza según venga `id` en el FormData, `DELETE` es borrado definitivo con `?id=`). A diferencia de `gifts`, no tiene soft-delete (`PATCH`/reactivar) porque no hay `isActive`.
- `GET` es público (lo consume la página `/about/editorial`), sin filtro de admin — no hay estado "inactivo" que ocultar.
- Foto opcional vía `uploadFile(file, "images/redaktion-team")` (`@/lib/localUpload`), reutilizando `<ImageGalleryManager mode="dossier">` (mismo componente que `gifts`) — el label dice "Titelbild"/"Imagen de portada" porque el componente es genérico para imagen única, no específico para fotos de persona; no se justificó un componente nuevo solo por el label.

### Admin — `/dashboard/redaktion-team`
- Página nueva, protegida automáticamente por el prefijo `/dashboard/` en `middleware.js` (no fue necesario tocarlo).
- Link en el menú admin: dropdown "Verwaltung" de `DashboardStats.js` (desktop y mobile) — **no confundir con `/dashboard/redaktion`**, que es un dashboard de estadísticas de producción editorial (`@/lib/redaktionStats`) totalmente distinto, ya existente antes de este módulo.

### Página pública `/about/editorial`
- Pasó de client component con JSX hardcodeado a **server component** que hace `prisma.redaktionMember.findMany({ orderBy: { order: "asc" } })` directo (sin round-trip a la API).
- Grid de cards (antes era pura prosa en columna única) — foto circular o, si no hay `photoUrl`, avatar con iniciales sobre fondo `#BD0E0D`. Bio según `locale` (`bioES` si existe, si no cae a `bio` en alemán).
- El link a la web personal de Werner Rätz (único caso con link embebido en la bio original) quedó como texto plano, no clickeable — se decidió no agregar un campo `website` dedicado solo por ese caso, para mantener el modelo mínimo pedido.
- Los 15 miembros existentes se migraron una sola vez con un script puntual fuera del repo (no se guardó nada en `scripts/`, que está en la lista de archivos que nunca se deben modificar).

## Sistema de Banners configurables (`/dashboard/banners`)

Reemplaza el viejo banner "ILA 50" (invitación a la fiesta de cumpleaños, hardcodeado) por un sistema donde el equipo de ila arma banners a medida sin tocar código. Reusa el modelo `Banner` que ya existía para el CTA de donación arriba de página — un solo modelo, `type` decide el shape.

### `type: "cta"` — banner de campaña (arriba de página, sin cambios)
El de siempre: `DynamicBanner.jsx` lo renderiza en `position="top"` con los campos clásicos (`title`/`subtitle`/`description`/`buttonText`/`buttonUrl`/`imageUrl`, gradiente, `hasPromoForm`). No tocado por este feature.

### `type: "custom"` — banner por bloques (sidebar de la edición actual)
Reemplaza a los antiguos `SideBanner50` + `PartyBanner` (componentes hardcodeados, ya borrados). El campo `blocks` (Json) guarda `{ align: "left"|"center"|"right", items: [ {type, ...campos}, ... ] }`.

- **Registro único de tipos de bloque**: `components/Banners/SlideBanner/blocks.js` (`BLOCK_DEFS`) — lo usan tanto el editor (`/dashboard/banners`) como el renderer público (`BannerSlide.jsx`). Agregar un bloque nuevo (ej. testimonios) es tocar un solo archivo, sin migración (todo vive en el JSON).
- **Bloques v1**: `logo` (wordmark `IlaLogo50`, sin el "50" — no es time-bound), `stats` (contadores en vivo de `/api/stats/site`, eligiendo cuáles de 7 métricas mostrar), `text` (kicker/título/cuerpo libre DE/ES), `cta` (botón label+url), `eventDate` (badge de fecha), `digiAbo` (promo verde del Digital-Abo, reusa `DigiAboMark` de `order/digital-abo/Wordmark.jsx`, linkea siempre a `/order/digital-abo`).
- **Cada bloque tiene, independiente del tipo**: `size` (`sm`/`md`/`lg` — tamaño de fuente/ícono) y, solo el bloque `text`, `bodyLines` (2/3/5/0="todo" — cuántas líneas de cuerpo se ven antes de recortar con "…"; el título siempre clampea a 2 líneas fijo). `size` no es "cuánto espacio ocupa" — eso lo resuelve el layout solo (ver abajo).
- **Layout: flujo automático** (`flex-wrap`), **no** posiciones ni tamaños manuales — los bloques se acomodan solos uno al lado del otro y bajan de línea cuando no entran, así nunca se pisan. El equipo solo controla el **orden** (↑↓ en el editor) y la **alineación general** del banner (`blocks.align`, tres botones ⬅/⬛/➡).
  - **Iteraciones descartadas, no volver a intentar**: se probó (a) un editor de campos fijos por `type` ("stats"/"announcement" con checkboxes y booleanos `statShow*`) — reemplazado por bloques porque no era "abarcativo". Luego (b) posicionamiento libre con **grilla de 9 zonas fijas** (drag & drop nativo + snap a zona + control de ancho en columnas) — funcionaba pero Eze lo rechazó explícitamente ("no sé si me gusta... necesito que los elementos convivan entre sí") porque bloques con distinto ancho podían superponerse. El flujo automático (flexbox) fue la 3ª vuelta y es la que quedó — garantiza "nunca se pisan" por construcción (motor de layout del navegador), no por reglas a mano.
- **Altura SIEMPRE fija** (`BANNER_HEIGHT = 356` + `overflow-hidden` en `BannerSlide.jsx`) — pedido explícito de Eze para que no haya desfaces de layout entre banners/slides; si el contenido no entra, se recorta (mismo comportamiento en la preview del dashboard que en la web, visible en vivo mientras lo arman).
- **Decoración de temporada** (`blocks.decor`: `none`|`stars`|`confetti`, selector en la pestaña Diseño — llamado de Navidad 2026-12): capa `Decor` en `BannerSlide.jsx` entre la textura y los bloques, posiciones fijas (no aleatorias, así servidor/cliente/preview coinciden), brillo de estrellas solo `motion-safe:`. El cuerpo del bloque `text` respeta saltos de línea (`TextBody`); un párrafo con todas sus líneas "1. …" se dibuja como lista con números en círculos dorados. Bloque `cta` con `style: "solid"` = relleno blanco + texto del color del banner (default `outline`, el de siempre). `block.selfAlign` (selector "Alineación" en la cabecera de cada bloque, vacío = como el banner) = el bloque ocupa su propia fila y se alinea solo — excepción acotada al flujo automático, no reintroduce posiciones libres.
- **Textura + viñeta automáticas** (dot pattern al 10% + radial-gradient oscureciendo bordes) en todo banner `custom`, para que un fondo de color sólido no quede plano — sin config, aplicado siempre.

### Posición del banner por bloques: carrusel vs. apilado
`position` (ya era texto libre, sin migración para esto) tiene dos valores para el sidebar:
- `"edition-sidebar"` — **carrusel**: si hay 2+ banners activos ahí, rotan uno a la vez (`react-slick`, autoplay 6s).
- `"edition-sidebar-stacked"` — **apilado**: todos los banners activos se muestran juntos, uno debajo del otro, siempre visibles (comportamiento por defecto elegido — es el que reemplaza al viejo SideBanner50+PartyBanner apilados).

`SlideBanner.jsx` (el componente público, usado en `LatestEdition1.js`) trae **ambos grupos** en paralelo y renderiza: primero todos los `stacked`, después el carrusel de los `edition-sidebar` (si hay). Se pueden combinar.

### Stats del sitio — `GET /api/stats/site`
Conteos globales (artículos publicados, dossiers, traducidos ES, autores, regiones, temas, `yearsActive` = año actual − `FOUNDING_YEAR` hardcodeado en 1976), cacheado 5 min (`export const revalidate = 300`). Solo se pide si algún banner activo tiene un bloque `stats`.

### Stats clicables → listados
Feedback del equipo: los números del bloque `stats` eran decorativos, sin destino. `STAT_HREF` en `blocks.js` (junto a `STAT_REGISTRY`) mapea cada métrica a su listado — `StatsBlock` en `BannerSlide.jsx` envuelve el número+label en un `<Link>` si hay `href`, si no queda como antes (`div` sin link):
- `editions` (Dossiers) → `/archive` (ya existía)
- `articles` (Artikel) → `/search` (modo "todos los artículos", ver sección "Búsqueda del sitio")
- `authors` (Autor\*innen) → `/authors` (**página nueva**, índice de todos los autores con conteo, reusa `/api/entities/authors`)
- `topics` (Themen) → `/entities/topics` (**página nueva**, índice, reusa `/api/entities/topics`)
- `regions` (Regionen) → `/entities/regions` (**página nueva**, índice, reusa `/api/regions?leafOnly=true` filtrado a `count > 0` en el cliente — mismo gotcha del `leafOnly` que en "Búsqueda del sitio")
- `translatedEs` (Auf Spanisch) → siempre a `/es/search` sin importar el locale del banner — `/api/articles/search` ya fuerza `isTranslatedES:true` + `needsReviewES:false` cuando `locale=es`, así que no hace falta ningún filtro nuevo. Mismo patrón que el stat "auf Spanisch" del dossier individual en `LatestEdition1.js`.
- `yearsActive` queda **sin link a propósito** — es un cálculo, no hay ningún listado que mostrar.

Los índices nuevos (`/authors`, `/entities/topics`, `/entities/regions`) son solo listas que linkean a las páginas de resultado por entidad que **ya existían** (`/authors/[id]`, `/entities/topics/[id]`, `/entities/regions/[id]`, vía `ArticlesByEntity`) — no se reinventó esa parte.

### Taller de banners para el equipo (Fase 1, 2026-12-04)
Objetivo: que la redacción arme banners sola, sin entender `position`/`inFeed`. Piezas en `dashboard/banners/BannerStudio.jsx` (textos en namespace `bannerStudio`, DE/ES — el resto del editor sigue en español hardcodeado hasta la Fase 2):
- **"Wo soll der Banner erscheinen?"** (`PlacementPicker`, columna izquierda del editor): Startseite / In Artikeln / Beides + "Immer sichtbar" (stacked) vs "Im Wechsel" (carrusel). Mapea a `position`+`blocks.inFeed` con `placementOf`/`withPlacement` (`blocks.js`). **"In Artikeln" = `position: "in-feed"`** (nueva, sin migración): el sidebar (`SlideBanner`) no la pide y `InFeedBanner` toma cualquier activo con `inFeed`, así que sale solo en artículos/búsqueda/relacionados. Para los `custom`, el select viejo de posición y la casilla "entre los artículos" se sacaron de Configuración (siguen para `cta`).
- **"Was ist gerade auf der Website zu sehen?"** (`BannerOverview`, arriba de la lista): banners `live` por lugar, en el orden de la API (`sortLikeApi`); avisa cuando uno no se ve (en artículos solo se muestra el primero; arriba solo una campaña). Click = editar.
- Estado por banner (`bannerStatus`): Entwurf (inactivo) / Geplant / Läuft / Abgelaufen — reemplaza "Activo/Inactivo" en la lista. Nombre legible = título del primer bloque de texto (`bannerLabel`).
- **"So sieht er auf der Website aus"** (`ContextPreviewModal`): el banner a mitad de un artículo (variante `wide` + chip), como card en la grilla de búsqueda (`fill`) y en el sidebar de la portada, según el lugar elegido.
- Pendiente: Fase 2 (publicar con intención: Entwurf → "Veröffentlichen" con confirmación; editor entero en DE con i18n), Fase 3 (Vorlagen: Zahlungshinweis, Spendenaufruf, Veranstaltung, Weihnachten).

### Preview y miniaturas — un solo render para todo
- `BannerSlide.jsx` es **presentacional puro** (recibe `banner` + `stats` resueltas, sin fetch propio) — lo usan `SlideBanner` (público), la preview en vivo de `/dashboard/banners`, y `BannerThumb` (miniatura en la lista del dashboard). Evita duplicar el render en varios lugares a propósito (ver gotcha de las 4 copias de `wrapInlineImagesWithCaption` en este mismo archivo).
- `CtaPreviewCard` (en `dashboard/banners/page.jsx`) es el análogo para `type: "cta"` — mismo criterio, la preview en vivo y la miniatura de lista usan el mismo componente.
- `BannerThumb` escala el render real a 180px de ancho vía CSS `transform: scale()` (no un componente aparte reimplementado) — así la lista de banners en el dashboard muestra cómo se ve cada uno, no solo texto.

### Gotcha: `<input type="url">` con rutas internas
Los bloques `cta` suelen apuntar a rutas relativas del propio sitio (`/order/abo`, `/support/donations`). Un `<input type="url">` de HTML **exige una URL absoluta con esquema** y, si el valor no cumple, el navegador lo **vacía en silencio** (value sanitization algorithm) — el campo se veía vacío en el editor aunque el dato siguiera bien guardado en la base. Los campos de URL de banners (`buttonUrl` del tipo `cta`, `url` del bloque `cta`) usan `type="text"`, no `type="url"`.

### Archivos clave
- `components/Banners/SlideBanner/blocks.js` — registro de bloques, `normalizeBlocks()` (acepta forma vieja array-plano por compatibilidad hacia atrás)
- `components/Banners/SlideBanner/BannerSlide.jsx` — render puro, exporta `BANNER_HEIGHT`
- `components/Banners/SlideBanner/SlideBanner.jsx` — fetch (stacked + carrusel) para la web pública
- `dashboard/banners/page.jsx` — editor (tabs Contenido/Diseño/Configuración, columna de preview fija a la izquierda + configuración scrolleable a la derecha — ver gotcha de sticky con offset hardcodeado más abajo)
- `api/banners/route.js`, `api/banners/[id]/route.js` — CRUD, `blocks` es `Json?` sin validación de forma más allá de `typeof === "object"`
- `api/stats/site/route.js`

### Gotcha: sticky con offset hardcodeado (ya resuelto, no reintroducir)
La primera versión del editor tenía la preview en un `<div sticky top-0>` y la barra de tabs debajo en `<div sticky top-[240px]>` (asumiendo que la preview siempre medía ~240px). Al crecer la preview (selector de tipo + banner real de 356px) el offset quedó desactualizado y la barra de tabs terminaba **pisada por la preview** al hacer scroll — nada del formulario se veía, solo el Tip y los botones. Se resolvió con un layout de **dos columnas** (`grid grid-cols-[380px_1fr]`): preview en `lg:sticky lg:top-6` a la izquierda, tabs+formulario scrolleando normal a la derecha — sin offsets hardcodeados que dependan de la altura de un sibling.

## Internacionalización (next-intl)

- Siempre usar `useTranslations("namespace")` en componentes cliente (`"use client"`)
- Siempre usar `getTranslations("namespace")` en server components
- **Nunca hardcodear strings** en alemán o español directamente en componentes
- Al añadir keys nuevas, añadirlas **siempre en ambos archivos**: `messages/de.json` y `messages/es.json`
- **Nunca eliminar** keys existentes de los JSON sin confirmación explícita
- El locale por defecto es `de` (alemán)
- Los placeholders en traducciones usan `{variable}` (llave simple) — next-intl NO acepta `{{variable}}`

## Prisma

- Importar siempre el cliente desde: `import { prisma } from "@/lib/prisma"`
- **NUNCA modificar `prisma/schema.prisma`** sin confirmación explícita
- **NUNCA ejecutar `prisma migrate`** sin confirmación explícita
- Las migraciones se corren localmente con `npx prisma migrate dev` — como la BD remota es la misma para dev y prod, quedan aplicadas en producción también
- Seguir el patrón existente en las API routes para queries

## Patrón estándar de API Route

```javascript
import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const data = await prisma.model.findMany();
    return NextResponse.json(data);
  } catch (error) {
    console.error("❌ Error:", error);
    return NextResponse.json(
      { error: "Error interno del servidor" },
      { status: 500 },
    );
  }
}
```

## Patrón estándar de componente dashboard

```javascript
"use client";
import { useState, useEffect } from "react";
import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";

export default function MiPaginaDashboard() {
  const { status } = useSession();
  const router = useRouter();
  const t = useTranslations("miNamespace");

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
  }, [status, router]);

  // ...
}
```

## Editor de artículos (Publisher / ila v2)

### Rutas
- `/dashboard/articles/edit/[id]` — editor clásico (activo para todos los admins)
- `/dashboard/articles/edit-v2/[id]` — **nuevo editor v2** (acceso restringido, ver abajo)
- `/dashboard/articles/new-v2` — nueva ruta v2 equivalente

### Acceso al editor v2
- **"Editar" abre el editor clásico para todos** (`ArticlesList.js`); debajo, el link "publilab" abre el v2 como opción, para cualquier admin. El clásico también lleva arriba un link al v2. El 2026-12-18 se probó mandar a todos directo al v2 y se revirtió al día siguiente: rompió el flujo de trabajo de Henry.
- El lápiz de la `ShareBar` va al v2 solo para `e.zeangeloni@gmail.com`; el resto, al clásico.
- `edit-v2/[id]/page.js` exige `role === "admin"`. Enlazarlo **siempre con `/de`**: en `/es`, `ArticleFormV2` abre solo la versión en español y al guardar la deja `approved`.
- En el v2 se guarda en **dos pasos**: "Speichern" del publilab solo pasa el texto al formulario; guarda de verdad "Änderungen speichern", al final.
- **El clásico (Quill) borra los bloques Spalten con su texto** (probado 2026-12-19); por eso muestra un aviso si el artículo los tiene. El flotado de imágenes (`data-align`) sí se conserva.

### Componente InterviewEditor (Publisher)
- Archivo: `src/app/[locale]/components/InterviewEditor/InterviewEditor.jsx`
- Formulario padre: `src/app/[locale]/dashboard/articles/components/ArticleFormV2.jsx`
- El `InterviewEditor` recibe `title` y `subtitle` del formulario y los pasa al `PasteImportPanel` para mostrarlos en la Vorschau
- El Publisher (PasteImportPanel) tiene un modo "Vorschau" que muestra el **artículo completo** como sale en la web: `components/ArticlePreview/ArticlePreview.jsx` (mismo marco y clases que `ausgaben/[...legacyPath]/page.js`: columna `max-w-3xl` + hueco de 320px de relacionados, fecha, título, subtítulo, Vorspann con filete, imágenes, temas, tipo, edición, autor·in, cuerpo, Zusatzinfo) con el cuerpo formateado por `src/lib/articleRender.js` (el mismo que la web). Los datos llegan por la prop opcional `previewMeta` de `InterviewEditor` (la pasan Artikel aus PDF y `ArticleFormV2` — editor v2, nuevo y edición —, armada con lo que el formulario tiene cargado; imágenes nuevas como blob URL; sin ella muestra título/subtítulo + cuerpo — p. ej. el modal de versión original/portugués). Antes tenía su propia copia del formateo, desincronizada, y **borraba todas las clases** del HTML (Poem/Spalten/links a Dossiers salían distinto). El **marco** de ArticlePreview sigue siendo una copia del de la página pública: si cambia uno, actualizar el otro.

### Página de artículos — cabecera y barra (2026-12-15)
- **Cabecera compartida** `components/ArticleHead/ArticleHead.jsx` (ausgaben, online y la Vorschau `ArticlePreview`): contexto rojo "ila N · Beitragstyp" (link al dossier, con la tapa al pasar el mouse), título, subtítulo, línea "Von … · fecha · N Min. Lesezeit" (`readingMinutesOf`, 200 palabras/min, nada bajo 120 palabras) con "Artikel merken" a la derecha. Los links llegan como nodos (la Vorschau no navega). Orden de la página: cabecera → **foto principal** (a sangre en el móvil: `-mx-4`, por eso las dos páginas usan `px-4` en el móvil) → título del libro (Buchbesprechung) → Vorspann como lead (17px, `font-medium`, filete fino) → cuerpo → Zusatzinfo → **temas/regiones al final**. Se fueron el renglón "Erschienen in / Von:" y el tipo suelto.
- **ShareBar** (escritorio): bloque rectangular continuo, celdas de 44px con línea fina; verde (`#557a4c`) = herramientas del Digital-Abo (escuchar, modo lectura), rojo de marca = el resto. Las verdes se muestran **también sin abo**, con candadito: al tocarlas sale `DigiAboOffer/LockedFeaturePrompt.jsx` (`DigiAboPitch` + "Anmelden" sin sesión; Matomo lugar `Lese-Werkzeuge`). Escuchar bloqueado solo aparece si el flag `listen.digitalabo` está prendido (`aboCanListen` del provider): no ofrecer algo que el abo no incluye.

### Página de artículos — funciones de transformación
- Viven en **`src/lib/articleRender.js`** (única copia desde 2026-10-01), importadas por `ausgaben/[...legacyPath]/page.js`, `online/[...legacyPath]/page.js` y `ArticlePreview` (Vorschau del publilab) vía `articleTransforms(variant)` / `renderArticleBody(html, locale, variant)`. Se extrajeron **textualmente** de las páginas y se verificó salida idéntica contra el código anterior (56 casos).
- **Dos variantes, a propósito**: las páginas ya diferían — `"online"` convierte una pregunta corta en `<h3>` (ausgaben: `<h4>`), acepta “ al inicio de un título y pasa texto plano sin etiquetas a `<p>`. Se respetó para no cambiar artículos publicados; unificarlas es decisión editorial pendiente.
- (`ausgaben` tenía además un `normalizeContentForRender` a nivel módulo, tapado por la versión interna que no hacía nada — código muerto, borrado.)
- Funciones:
  - `autoFormatHeadings` — `<p><strong>Título</strong></p>` → `<h3>`
  - `autoDetectHeadings` — párrafos cortos sin punto final → `<h3>` o `<h4>`
  - `normalizeContentForRender` — pass-through (reservado para futuros usos)
  - `wrapInlineImagesWithCaption` — `<img>` → `<figure>` con `<figcaption>`
  - `rewriteEditionLinksWithLocale` — reescribe hrefs `/editions/[id]` con el locale correcto
- Las páginas las desestructuran a nivel módulo (`const { autoFormatHeadings, … } = articleTransforms("ausgaben")`) — los nombres en el render no cambiaron.
- `src/lib/articleContentTransforms.js` existe pero está **huérfano** (no importado en ningún sitio) — no borrarlo sin revisar

### Imágenes editoriales que fluyen con el texto (float)
- Las imágenes inline pueden flotar (texto envolviéndolas, estilo revista impresa). El autor lo elige en el editor publilab por imagen: tamaño S/M/L (`25`/`50`/`75`) + alineación (`⬅` left / `⬛` center / `➡` right).
- **Se guarda en el contenido** como `<p><img style="width:X%" data-align="left|right">…</p>`. El `data-align` solo se escribe si el ancho es S/M/L (los floatables); `center` no escribe atributo.
- El **figure-wrapping** (caption + clase float) ocurre **solo en render**, no se guarda. La función `wrapInlineImagesWithCaption` lee `data-align`, arma `inline-image-left`/`inline-image-right` y mete el width en el `style` del `<figure>`.
- Vive en `src/lib/articleRender.js` (páginas públicas + Vorschau del publilab). **Quedan copias propias** (con otros nombres) en `dashboard/articles/translate/[id]/page.js` (vista del traductor) y en `dashboard-users/FavoriteArticleList/ArticleBundlePdf.jsx` (PDF de favoritos, react-pdf) — pendiente pasarlas a la lib.
- El CSS vive en `globals.css` dentro de un `@media (min-width: 768px)` (float **solo desktop**; en mobile las imágenes quedan apiladas full-width):
  - `.article-content { display: flow-root; }` contiene el float para que el bloque "AUS DIESEM DOSSIER" del final no se meta al lado.
  - `figure.inline-image-left/right img { width: 100% !important; }` — el width real va en el `<figure>`, no en el `<img>` (evita la doble reducción que achicaba la imagen).
  - `figure.inline-image-left:last-child` / `right:last-child` → `float: none` + centrado (una imagen flotante sin texto debajo no tiene sentido, se renderiza como bloque centrado).
  - `.article-content h2, h3, h4 { clear: both; }` — los títulos limpian el float (el texto que sigue al título envuelve, no el título).
- **Opt-in y retrocompatible**: artículos viejos sin `data-align` no flotan. La feature no toca el archivo existente.
- El PDF bundle (`ArticleBundlePdf.jsx`) **no** implementa float (react-pdf no soporta CSS float) — fallback a bloque, intencional.

## Artículos relacionados

### Rail (columna derecha)
- `src/app/[locale]/components/RelatedArticles/RelatedArticles.jsx` — client component, sticky en desktop. Fetch a `/api/articles/related?articleId=X&locale=Y&limit=11`.
- Relevancia (en la API): 1º región compartida, luego se rankea por nº de temas compartidos; si faltan, completa con artículos que comparten solo temas.
- Al final del rail hay un link "Ver todos los relacionados →" (`t("seeAll")`) que lleva a `/[locale]/related/[articleId]`.

### Página "ver todos" (`/[locale]/related/[articleId]`)
- `src/app/[locale]/related/[articleId]/page.js` — client component. Grid de **todos** los relacionados (comparte región **o** tema), orden cronológico, con **filtro de rango de años** (dos `<select>` Desde/Hasta) y paginación (24/página).
- Estética alineada al sistema de marca de la landing (sans, `#BD0E0D`, `rounded-none`, título con subrayado animado, `FavoriteButton variant="mini"`).

### API `/api/articles/related/route.js`
- **Modo rail (default)**: devuelve un **array** (no romper — el rail lo consume así). `limit` capado a 12.
- **Modo `all=true`**: devuelve `{ items, total, years, page, pageSize, source }`. Params: `yearFrom`/`yearTo` (filtran por `edition.datePublished`), `page`, `pageSize` (default 24, cap 48). `years` = años disponibles para poblar los selects; `source` = título + `legacyPath` del artículo origen (para header y back-link).
- El escaneo de años/total usa `take: 1000` como tope de seguridad — si una región muy grande del archivo lo supera, subir el tope o migrar a `count` + `groupBy` por año.
- Helper `attachImage` adjunta la primera imagen (`contentType: "ARTICLE"`, `contentId = beitragsId || id`).

## Dossiers relacionados ("Verwandte Dossiers")

Carrusel `components/Editions/RelatedDossiers.js` en la página del dossier (`editions/[id]/page.js`), alimentado por `GET /api/editions/related?editionId=&limit=`.

- **Similitud TF-IDF (coseno)**, no conteo de tags compartidos. Cada dossier es un vector de regiones + temas de sus artículos (+ los del propio Edition) + palabras del título/subtítulo (stemming mínimo: `Rechter`/`Rechte` → `rechte`, `Frauen` → `frau`; `Recht` queda aparte). Peso = `(1 + log nº de artículos con el término) × log(N / nº de dossiers con él)`.
- **Por qué** (2026-10-23): el criterio viejo (región ×2 + tema ×1, contando tags distintos, pool de los 80 más recientes) lo decidían tags omnipresentes (Lateinamerika, USA, Menschenrechte…) y premiaba a los dossiers con muchos tags. La ila 499 *Rechter Geschichtsrevisionismus* mostraba dos dossiers de mujeres; ahora muestra Rechte Netzwerke y Rechter Rollback.
- **El título es necesario**: el etiquetado de artículos es fragmentado (Rechtsruck 4 artículos vs Rechtspopulismus 29 vs Ultrarechter Umbau…) y los Edition casi no tienen temas propios — sin el título, la 499 no encontraba ningún dossier sobre la derecha. `TITLE_WEIGHT = 0.7`.
- Términos que solo tiene un dossier se descartan; dossiers con menos de 4 artículos cargados (archivo viejo) tienen penalización suave.
- **Índice cacheado en memoria del proceso 1 h** (armarlo tarda ~1,8 s, recorre todos los dossiers con portada). Un dossier que no está en el índice lo reconstruye una vez.
- Mejora pendiente que **no es de código**: que la redacción ponga 2–3 temas a nivel dossier (`Edition.topics`, ya entran con peso alto) y unifique etiquetas sinónimas.

## Búsqueda del sitio (`/search`)

### Modo "todos los artículos" (sin query)
`SearchResults.js` ya no exige texto — sin `query` muestra todos los artículos publicados, paginado (era el destino del stat "Artikel" del banner de archivo, ver más abajo). El backend (`/api/articles/search/route.js`) antes tiraba 400 sin query; ahora solo omite el filtro `OR` de texto si `query` viene vacío. El título de la página (`h2` dentro de `SearchResults.js`, no en `search/page.js`) cambia entre `t("resultstitle")` y `t("allArticlesTitle")` según haya query o no.

### Relevancia de resultados (con query)
**Antes ordenaba solo por `publicationDate desc`** — un artículo que mencionaba el término de pasada (una bibliografía, un exilio nombrado al margen de otro tema) le ganaba a uno realmente relevante con solo ser más reciente. Feedback real: buscar "uruguay" devolvía primero artículos sobre Kuba/Brasil que solo lo nombraban una vez en el cuerpo, antes que los artículos etiquetados con la región Uruguay.

Ahora, cuando hay `query`, `/api/articles/search/route.js`:
1. Trae los candidatos livianos que ya matchearon por el `WHERE` (sin el campo `content`/`contentES`, pesado — HTML completo del artículo), tope de seguridad `take: 20000`.
2. Puntúa cada uno según **en qué campo** apareció el término: título `100` > etiqueta de región o tema `80` > subtítulo `50` > autor/entrevistado `40` > solo en el cuerpo `10`. Si no matcheó en ninguno de los campos livianos revisados, por descarte tiene que haber sido `content` — no hace falta traerlo para confirmarlo.
3. Ordena por puntaje desc (fecha desc como desempate) y recién ahí pagina en memoria.
4. Trae el detalle completo (con imágenes) solo para los IDs de la página actual.

Sin `query` (modo "todos los artículos" o solo filtros) no hay relevancia que calcular — sigue siendo `orderBy: publicationDate desc` + `skip`/`take` directo en la DB, sin este paso extra.

### Palabras, comillas y búsqueda por tema (2026-12-29)
- **Palabras** (`src/lib/searchTerms.js`): el artículo tiene que contener **todas** las palabras, no la frase pegada; entre comillas = frase exacta.
- **Por tema** (`src/lib/archiveSearch.js`): `?thematic=1` suma artículos que tratan lo mismo con otras palabras. Solo desde `/search`, en alemán, sin filtros ni comillas. Orden: aciertos claros → del tema → resto. Parecido mínimo 0,46 (medido con 27 búsquedas), máximo 8, caché de 10 min, corte a los 3 s. **Nunca falla**: si el servicio no contesta, la búsqueda sale igual sin esa parte.
- **Archivsuche** (`/dashboard/archivsuche`, `GET /api/admin/archive-search`): solo búsqueda por tema, para la redacción; 50 resultados, de a 15. 503 y aviso si el servicio está caído.
- **El servicio vive fuera de este repo**: `~/Desktop/dev/ila-rag/` (en el servidor `~/ila-rag`, `127.0.0.1:4340`). Ver su README. El deploy de la web no lo toca.
- **⚠️ Problema abierto**: en el servidor algo mata el modelo a los ~30 s, así que la parte por tema anda a medias, y la carga automática de artículos nuevos (`ila-rag-indice`) está apagada.

### Línea de tiempo (`YearTimeline`)
Mismo componente que `/related/[articleId]` (`components/RelatedArticles/YearTimeline.jsx` — histograma arrastrable, sin dependencias). El endpoint devuelve `yearCounts` (calculado sobre las mismas condiciones de texto/región/tema/tipo, **antes** de aplicar el filtro de año, para que el histograma muestre siempre la distribución completa aunque el rango esté acotado — mismo criterio que `related` en modo `all`). Acepta `yearFrom`/`yearTo` (con prioridad sobre el `year` exacto que manda `AdvancedSearchFilters`).
- **Gotcha de datos ya resuelto**: el histograma filtra años fuera de `1976`–`año actual + 1` (mismo `FOUNDING_YEAR` que `/api/stats/site`) — hay un artículo (id 22813) con `publicationDate` migrado mal, en el año `0014` en vez de `2014`, que sin este filtro reventaba el rango de la timeline. No se tocó el dato en la base, solo se lo excluye del histograma.

### `AdvancedSearchFilters.jsx` — filtros de Regionen/Themen/Artikeltypen
Regiones y temas usan `react-select/async` (`AsyncSelect`, `ssr: false` — mismo patrón que Autor:in/Gesprächspartner:in en `ArticleFormV2.jsx`, pero acá `loadOptions` filtra en memoria sobre la lista ya traída, sin ida y vuelta al servidor por letra, porque no hace falta "crear nuevo"). Reemplazó un modal de checkboxes (`SearchableMultiSelect.jsx`, borrado) que tardaba 3 clicks para agregar un filtro.
- **`hideSelectedOptions={false}` es necesario**: sin esto, react-select saca la opción ya elegida de la lista al reabrir el dropdown — el diseño (ver abajo) depende de que la opción elegida siga visible, resaltada, con el check.
- **Color**: rojo de marca (`#BD0E0D`) para todo estado activo/seleccionado en las tres categorías (región/tema/tipo) — antes cada una tenía su propio color genérico de Tailwind (azul/verde/púrpura), lo que además chocaba con la regla de marca "un color = un significado" (el verde está reservado para el Digital-Abo, ver Brand Kit). El color ya no distingue el tipo de filtro — eso lo hace el ícono (`react-icons`, no emoji) — y el rojo es siempre "esto está activo". El verde de marca (`#89B881`) queda como acento sutil y puntual: solo el check ✓ de una opción ya elegida dentro del dropdown (mismo significado "éxito/confirmado" que ya tiene en `SubmitFeedback`).
- **Memoización obligatoria** (`useMemo`/`useCallback` en `regionOptions`/`topicOptions`/`loadRegionOptions`/`loadTopicOptions`/`labelOf`): sin esto, cada tilde de un filtro re-renderiza el componente entero → nuevas referencias de array/función en cada `AsyncSelect` → react-select las toma como "cambiaron las opciones" y puede cerrar el desplegable o perder lo tipeado a mitad de búsqueda en el OTRO select.
- **Artikeltypen se quedó como pills de toggle directo** (sin `AsyncSelect`) — son ~6-10 opciones, un desplegable ahí sería más fricción, no menos.
- El `<select>` de año único (clásico) se sacó del panel — quedaba redundante con la `YearTimeline`, que hace lo mismo pero mejor (rango, no año exacto). El campo `year` se sigue mandando vacío en `onFiltersChange` para no tocar el contrato que ya consume `SearchResults.js`.

### ⚠️ Pendiente: `leafOnly=true` excluye países/macro-regiones enteras
El fetch de regiones (`/api/regions?leafOnly=true`) solo devuelve regiones **sin hijos**. Como casi todos los países tienen al menos una ciudad como sub-región (Uruguay → Montevideo, Brasilien → São Paulo/Rio, Chile → Santiago, etc.), **24 países y macro-regiones enteras no son filtrables** (lista completa: Südamerika, Uruguay, Chile, Brasilien, Argentinien, Bolivien, Ecuador, Peru, Venezuela, Kolumbien, Mittelamerika, Mexiko, El Salvador, Nicaragua, Karibik, Dominikanische Republik, Cuba, Nordamerika, Länderübergreifende Regionen, Europa, EU, Großbritannien, Deutschland, Afrika, Asien). Alguien escribe "Uruguay" en el filtro nuevo y no aparece nada — la limitación ya existía con el modal viejo (misma API), pero con el `AsyncSelect` se nota mucho más porque invita justo a escribir nombres de país. Arreglo pendiente (acordado, no implementado): dejar de usar `leafOnly=true` y traer el árbol completo aplanado (países + ciudades como opciones separadas).

## Sistema de traducción ES

### Modelo de datos (campos en `Article`)
- `translationStatus` — `not_assigned` | `in_progress` | `submitted` | `approved`
- `isTranslatedES` — true cuando `submitted` o `approved`
- `needsReviewES` — true solo cuando está `submitted` esperando revisión
- `reviewedAt` — fecha de la última aprobación
- `editedAfterReview` — true cuando un artículo `approved` se edita después (sin volver a aprobar)
- `translatorId`, `reviewerId`, `assignedAt`
- `esIsOriginal` — el contenido ES cargado es el texto fuente real (artículo escrito originalmente en español, traducido al alemán para el impreso), no una traducción DeepL — ver sección propia más abajo

### Flujo de estados
1. Admin asigna traductor → `in_progress`
2. Traductor guarda borrador → sigue `in_progress`
3. Traductor envía traducción → `submitted` + `needsReviewES: true` (badge amarillo "Revisión")
4. Reviewer aprueba → `approved` + `needsReviewES: false` + `reviewedAt` (badge verde "Revisado")
5. Si alguien edita un artículo ya aprobado (campos ES o alt/title de imágenes) → mantiene `approved` pero marca `editedAfterReview: true` (badge azul "✏️ Editado tras revisión")
6. Re-aprobar resetea `editedAfterReview` a `false`

### Indicadores visuales en `ArticlesList.js`
- Modo admin (columna "🌐 Tra"):
  - Check verde → traducido
  - Link amarillo "Revisión" → `needsReviewES`
  - Link azul "✏️ Editado" → `editedAfterReview`
  - Check amarillo → revisado y sin cambios posteriores
- Modo reviewer: badges en columna de estado (verde/azul/amarillo) con acción "Revisar" o "🔁 Revisar"

### Editor de traducción (`/dashboard/articles/translate/[id]`)
- Vista compacta: alemán y español lado a lado
- El campo ES compacto es **solo lectura** — click en él abre el modal de traducción a pantalla completa
- Modal tiene en el header: "⚡ Autotraducir con DeepL", "💾 Guardar borrador" (con feedback inline) y "✕ Cerrar"
- Backspace al inicio de un `<p>` con un heading arriba: convierte el heading a `<p>` antes del merge nativo (evita que el texto herede h3/h4)
- Toolbar (`setBlockTag`, `execModal`) re-guarda la selección post-comando para que clicks consecutivos (h3 → h4) no pierdan la selección
- Botón "🖼️ Guardar alt/title de imágenes" abajo solo aparece si `inlineImages.length > 0`
- En modo `?mode=review` el botón de abajo es "✅ Aprobar traducción"
- Checkbox "🌎 Es texto original en español, no traducción" (al lado del botón DeepL, empujado a la derecha) → guarda `esIsOriginal`, ver sección propia abajo
- Los botones de guardado ("Guardar borrador" y el del modal de contenido) muestran **"💾 Guardar cambios"** en vez de "💾 Guardar borrador" cuando `article.translationStatus === "approved"` — el artículo no va a borrador en ese caso (queda `approved`, ver API PUT abajo), así que el label viejo confundía

### Texto original en español dentro del módulo de traducción (`esIsOriginal`)
A veces el artículo real fue escrito originalmente en español y traducido al alemán para el impreso (la revista es en alemán); para la versión digital ES se carga ese texto original real en el módulo de traducción, no una traducción DeepL. El checkbox de arriba marca ese caso: cuando `esIsOriginal` está activo, la página pública (`ausgaben/[...legacyPath]/page.js`) no muestra el crédito "Traducción realizada con la ayuda de DeepL".
- **Independiente** del sistema "Versión en idioma original" (`originalLanguage`/`originalContent`, ver sección propia más abajo) — no comparte campos, pantalla ni lógica; solo afecta ese crédito, no toca `translationStatus`.
- Para corregir artículos **ya ingresados**: entrar a `translate/[id]`, tildar el checkbox y guardar — funciona igual en artículos `approved` (ver gotcha abajo).
- **Gotcha ya resuelto**: la salvaguarda que mantiene `approved` cuando se edita un artículo ya aprobado (`translationFieldsChanged` en la API PUT) no consideraba cambios en `esIsOriginal` — tildar solo ese checkbox y guardar desaprobaba el artículo en silencio (pasaba a `in_progress`), ocultándolo de la web en español hasta re-aprobar. Se agregó `esIsOriginal` a esa comparación.

### API PUT `/api/articles/[id]` — lógica de traducción
- Si llega con `translationStatus`, actualiza estado y deriva `isTranslatedES` / `needsReviewES`
- Si el artículo estaba `approved` y cambian campos ES, `esIsOriginal` o `imageTranslations` sin re-aprobar → fuerza `approved` y marca `editedAfterReview: true`
- Caso `imageTranslationsOnly: true` → solo actualiza `Image.titleES`/`altES` (no toca estado), pero también marca `editedAfterReview` si el artículo estaba aprobado

### Activity log del flujo de traducción (feed del dashboard)
El feed (`ActivityFeed.js`) originalmente logueaba `UPDATE_ARTICLE` ("editó el artículo") en **cada** guardado de este endpoint, incluidos los autoguardados de borrador del traductor — generaba ruido/confusión, ya que un traductor guardando en progreso no es lo mismo que alguien editando el artículo en alemán. Se acotó así:
- **Guardar borrador** (`translationStatus: "in_progress"`, incluso en un artículo ya `approved` que dispara `editedAfterReview`) → **no genera entrada** en el feed.
- **Enviar traducción** (`translationStatus: "submitted"`, caso normal) → `SUBMIT_TRANSLATION`, con metadata `{ title, legacyPath, edition }` del artículo.
- **Aprobación normal** (reviewer aprueba desde `?mode=review`) → la loguea el propio editor de traducción con un `POST /api/activity-log` (`REVIEW_TRANSLATION`) al confirmar; el backend del PUT no vuelve a loguear para no duplicar.
- **Auto-aprobación de admin sin `canTranslate`** (ver más arriba, admin que envía y se autoacredita) → el backend loguea `REVIEW_TRANSLATION` directo (este caso no pasa por el botón "Aprobar", así que si no lo logueara el backend no quedaría registro).
- La variable `originalTranslationStatus` (capturada antes de que la auto-aprobación mute `body.translationStatus`) es la que decide qué se loguea — no usar `dataToUpdate.translationStatus` para esto, que ya viene pisado.
- La edición "clásica" (multipart/form-data, contenido en alemán) sigue logueando `UPDATE_ARTICLE` sin cambios — esto es intencional, ahí sí es una edición real del artículo.

### Asignación de traductor a un artículo (`/api/articles/[id]/assign`)
- Antes no logueaba nada. Ahora loguea `ASSIGN_TRANSLATOR` (con `articleId`, metadata `{ title, legacyPath, translatorId, translatorName, edition }`) **solo** cuando `isNewAssignment` es true (persona nueva) — reasignar a la misma persona o desasignar no genera entrada.
- El mismo `action: "ASSIGN_TRANSLATOR"` ya se usaba para asignar un traductor a **todo un dossier** (`editions/[id]/route.js`, metadata con `editionNumber`/`editionTitle`). `ActivityFeed.js` distingue los dos casos chequeando `log.metadata?.editionNumber` (dossier) vs su ausencia (artículo) — mismo patrón aplicado a `SUBMIT_TRANSLATION` y `REVIEW_TRANSLATION`, que también son compartidos entre dossier y artículo. Si se agrega un nuevo caso de estos actions, mantener esa distinción por `editionNumber` en el render.

## Versión en idioma original (`originalLanguage`, etc.)

Algunos artículos tienen como fuente real un texto en español, portugués o inglés (la entrevista se hizo en ese idioma) que luego se tradujo al alemán para la revista impresa. Este sistema permite adjuntar y publicar ese texto fuente — **totalmente independiente** del sistema de traducción ES de arriba (no comparte campos, estados ni lógica con `titleES`/`contentES`/`translationStatus`).

### Modelo de datos
- `Article`: `originalLanguage` (string libre: `"es"`, `"pt"`, `"en"`, u otro), `originalTitle`, `originalSubtitle`, `originalPreviewText`, `originalContent`
- `Image`: `originalTitle`, `originalAlt` — créditos de imagen en el idioma original

### Cargar/editar la versión original
- Botón 🌎 por fila en `ArticlesList.js` (modo admin) — verde si el artículo ya tiene una versión cargada, gris si no
- Abre `OriginalVersionModal.jsx`: selector de idioma (Español/Português/English/Otro) + título + subtítulo + Vorspann (`QuillEditor`) + contenido — el campo de contenido usa el **mismo Publilab** (`InterviewEditor`, click para abrir el editor fullscreen) que el módulo de ingreso normal, no un editor plano
- Guarda con `PUT /api/articles/[id]` y `{ updateOriginalVersion: true, originalLanguage, originalTitle, originalSubtitle, originalPreviewText, originalContent, originalImages, inlineImageUrls }` — este caso especial vive **antes** de la lógica de traducción ES en el mismo endpoint y no toca `translationStatus`/`isTranslatedES`/`reviewedAt`
- Las imágenes insertadas inline en el Publilab se registran como `Image` (`contentType: "ARTICLE_INLINE"`) igual que en el flujo normal

### Visualización pública (`ausgaben` y `online`)
- Debajo del subtítulo aparece un link "📄 Ver versión original en [idioma] →" — **no es un colapsable**, navega a la misma URL con `?original=true`
- Con ese query param, la página renderiza un branch separado y acotado (`showOriginal`) que muestra una vista de artículo limpia con los campos `original*` (mismo pipeline de formato que el contenido normal: `autoFormatHeadings` → `autoDetectHeadings` → `rewriteEditionLinksWithLocale` → `wrapInlineImagesWithCaption`), con link para volver a la versión traducida
- Deliberadamente **no** se tocó el árbol de conditionals `showES ? x : y` que ya existía — el modo original es un `if (showOriginal) return (...)` temprano, para no arriesgar el flujo DE/ES que ya funciona
- Función `originalLanguageLabel(code)` duplicada en ambos archivos (mismo patrón que las demás transforms de esta página — ver "Editor de artículos" más abajo)

## Versión en portugués (campos `*PT`)

Traducción al portugués de un artículo, pedida para casos puntuales (primer caso: reseña "Neuland betreten", id 23573, a pedido del autor del libro). **Separada de los otros dos sistemas**: no es la traducción ES (no tiene workflow de traductor/revisión/estados) ni la "versión original" (el portugués acá es una traducción, no el texto fuente — por eso no se reusaron los campos `original*`).

### Modelo de datos (migración `20260929080324_add_portuguese_version`)
- `Article`: `titlePT`, `subtitlePT`, `previewTextPT`, `contentPT`, `additionalInfoPT`, `translatorPT` (crédito, texto libre — quien traduce suele ser externo, sin cuenta en ila).
- `Image`: `titlePT`, `altPT`.
- **La versión existe si `titlePT` y `contentPT` tienen texto** — no hay booleano aparte (`isTranslatedPT`) a propósito, para que no se desincronice.
- Se aplicó con `prisma migrate diff` (SQL revisado a mano, solo `ADD COLUMN … NULL`) + `prisma migrate deploy`, **no** con `migrate dev`: la BD es la de producción y `migrate dev` ofrece resetearla si detecta drift.

### Carga
- Botón 🇧🇷 por fila en `ArticlesList.js` (gris = no hay, a color = cargada) → `PortugueseVersionModal.jsx`: título/subtítulo (con el alemán de referencia), Vorspann y Zusatzinfo (Quill), cuerpo en el Publilab (`InterviewEditor`), "Traducido por", pies de foto PT. Botón "Quitar versión en portugués" (vacía todos los campos).
- `PUT /api/articles/[id]` con `{ updatePortugueseVersion: true, titlePT, …, imagesPT: { [imageId]: { titlePT, altPT } }, inlineImageUrls }` — caso aparte al principio del endpoint, **solo admin**, no toca ES ni `original*`. Las imágenes insertadas en el cuerpo PT se registran como `ARTICLE_INLINE`.
- Carga directa: se publica al guardar, sin revisión.

### Lectura (`ausgaben` y `online`)
- `components/ArticleLanguageBar/ArticleLanguageBar.jsx`: barra "Auch lesen auf: Español · Português" debajo del título, armada con los idiomas que existen (`es` solo si la traducción está `approved`, `pt` si `titlePT`+`contentPT`). **Reemplazó** los dos links sueltos "Original auf Deutsch verfügbar →" / "También disponible en español →". Nombres de idioma en su propio idioma (Deutsch/Español/Português), namespace `articleLanguages`.
- `?lang=pt` → `components/ArticlePortugueseView/ArticlePortugueseView.jsx` (`<article lang="pt">`), early return antes del de `?original=true`. La página le pasa el HTML ya procesado con sus transforms locales (`ptHtml`, mismo pipeline que `originalHtml`). Buchbesprechung: tapa completa sin recortar. Crédito "Tradução: …" al final si hay `translatorPT`.
- La "versión original" (`?original=true`) sigue con su link propio, sin cambios.
- **Límite**: un solo idioma extra con columnas propias. Si aparecen más idiomas, evaluar una tabla aparte en vez de sumar columnas por idioma.

## Open Graph / previews al compartir (WhatsApp, redes)

Las páginas que renderizan contenido son **client components** (`"use client"`), por lo que **no pueden exportar `metadata`/`generateMetadata`**. Sin metadata, WhatsApp y redes scrapean la URL y no encuentran imagen → preview sin portada.

**Patrón**: crear un `layout.js` server-component en el mismo segmento que reexporta un `generateMetadata` (en archivo aparte) y deja pasar `children`. Implementado en:
- `ausgaben/[...legacyPath]/` — artículos de edición (ya existía)
- `online/[...legacyPath]/` — artículos online → `og:image` = primera imagen del artículo, fallback a portada de la edición, luego `default-og.png`
- `editions/[id]/` — página editorial/inhalt del dossier → `og:image` = `edition.coverImage`

Notas:
- `coverImage` y las imágenes ya se guardan como **URL absoluta** (`https://www.ila-web.de/api/media/...` o Cloudinary) → sirven directo para `og:image`.
- Respetar locale: usar campos ES (`titleES`/`subtitleES`/`summaryES`) solo si `isTranslatedES`.
- **No se ve en localhost** (WhatsApp no puede scrapearlo) y **WhatsApp cachea agresivo** el preview de una URL ya compartida — para testear, usar otra URL tras deployar.

## SEO: robots, sitemap, canonical y hreflang (2026-11-09)

Disparado por avisos de Google Search Console. Todo deployado.
- **`src/app/robots.ts`** (antes no existía ningún robots): bloquea **solo rutas privadas** (`/api/admin|auth|user|users|globila|orders|subscriptions|activity-log|dashboard|analytics`, `/api/articles/favorites`, `/{de,es}/dashboard`, `/{de,es}/auth/`, `/{de,es}/pdf-reader`) + declara el sitemap. **No bloquear todo `/api/`**: muchas páginas públicas son client components que cargan su contenido por `/api/...` y Google necesita pedirlo para renderizarlas. robots matchea por **prefijo**: `/de/auth/` lleva barra final para no bloquear `/de/authors`. Si se protege una ruta `/api` nueva, sumarla.
- **`src/app/sitemap.ts`**: excluye dossiers con `Edition.isPublished=false` y sus artículos (dan 404 al público); la URL `/es/...` de un artículo solo entra con `translationStatus === "approved"` (mismo criterio que la página — con `submitted` muestra el alemán = duplicado).
- **Canonical de artículos** (`ausgaben`/`online` `generateMetadata.js`): **siempre con locale**. Antes `ausgaben` daba `/ausgaben/...` sin `/de`, que redirige → Google ignora un canonical que redirige → ~5.000 "Duplicada sin canónica". ES no aprobado → canonical a la versión `/de`. hreflang `de` / `es` (solo si aprobado) / `x-default`→de. Título/descr. ES también solo si aprobado.
- **Páginas por entidad** (`/entities/{topics,regions,categories}/[id]`, `/authors/[id]`): eran client components con el `<title>` genérico del sitio y sin canonical. Cada `[id]` tiene ahora un `layout.js` server que reexporta `entityMetadata(kind)` de **`src/lib/entityMetadata.js`** (título "Nombre – Thema – ila", canonical con locale, hreflang de/es; id inexistente → `noindex`; error de BD → metadatos genéricos sin romper la página).
- Aviso "401" de Search Console del 27-oct-2026: fue la caída/reactivación de Hetzner, no un bug.

## Oferta del Digital-Abo + medición (2026-12-13, en producción)

- **Ventana de favoritos** (`FavoriteButton/FavoritePrompt.jsx`): sin sesión, "Artikel merken" ofrece el DIGIabo y, debajo, la cuenta gratis o iniciar sesión. El artículo queda en localStorage (`ila-pending-favorite`, 24 h) y `PendingFavoriteSaver` (montado en `LayoutShell`) lo guarda al entrar.
- **Final de los artículos** (`ArticleDossierCTA`): Heft impreso | DIGIabo; con abo se ve solo el Heft. El bloque verde compartido es `DigiAboOffer/DigiAboPitch.jsx`. Admins y traductores cuentan como abonados (`hasAboAccess`): con esa sesión la oferta no se ve.
- `FavoriteButton variant="label"` va arriba del artículo, en la línea de la fecha. Si está guardado sale de `myFavorites.js` (un pedido por página); el pedido por artículo trae **solo el contador**: no volver a leer `isFavorited` de ahí, pisaba el guardado recién hecho.
- **Medición** (`MatomoAnalytics/aboFunnel.js`): eventos categoría `DIGIabo`, acción `Gesehen`/`Klick`/`Bestellt`/`Gratis-Konto`, nombre = lugar. Solo con cookies aceptadas; fuera de ila-web.de se escribe en la consola. Los textos se repiten en `/api/analytics/digiabo` (panel `DigiAboFunnel.js` en `/dashboard/analytics`): cambiar los dos juntos.
- **Total sin doble conteo** (2026-12-15): los totales de arriba del panel salen de `VisitsSummary.getVisits` con `segment=eventCategory==DIGIabo;eventAction==…` (visitas únicas); la tabla por lugar sigue con `Events.getAction` (ahora con `segment=eventCategory==DIGIabo`, porque hay otra categoría) — la suma de los lugares puede superar al total, y la nota del panel lo dice.
- **Lugar "Dossier-Modul"** (`ABO_PLACES.dossier`): el botón Digital-Abo del módulo del dossier arriba en la portada (`LatestEdition1.js`), separado de "Startseite" (la franja verde). `useAboSeen` devuelve un **ref de función** (sirve para botones que aparecen después de montar).
- **Hefte** (`MatomoAnalytics/heftFunnel.js`, categoría `Heft`, nombre `ila N`): `Heft in den Warenkorb` al tocar "Heft bestellen" del módulo; `Heft bestellt` (valor = ejemplares) al enviar el pedido en `OrderForm.js`, solo para los Hefte que entraron al carrito desde el módulo — el origen se guarda en localStorage (`ila-heft-source`, 30 días) porque el carrito dura días. Las acciones **no** se llaman `Bestellt` a secas para no mezclarse con las del DIGIabo. Panel `HeftFunnel.js` en `/dashboard/analytics` vía `GET /api/analytics/hefte`: clics y pedidos atribuidos (Matomo) + pedidos y ejemplares reales por Heft desde `OrderItem` (con y sin cookies). Textos en `heftStats`.
- **⚠️ Pendiente**: `MatomoAnalytics.tsx` cuenta dos veces la primera página (al corregirlo bajan las páginas vistas; anotar la fecha).
- **Direcciones limpias** (2026-12-31, `MatomoAnalytics/cleanUrl.js`): a Matomo solo pasan los parámetros de una lista; el resto (correo y nombre de la invitación, tokens) se descarta. **Un parámetro nuevo que haya que medir se suma ahí.** Lo guardado antes sigue en Matomo.
- `MATOMO_TOKEN`: en `.env.local` en la Mac, en `.env` en el servidor. Si Analytics da "Matomo 401", el token venció o se borró: crear otro en Matomo (Personal → Security), sin vencimiento, y `pm2 restart ilaweb`.

## Primeros pasos del DIGIabo (2026-12-17)

Tarjeta "Erste Schritte" en la Übersicht del suscriptor (`dashboard-users/Overview/FirstSteps.jsx`) + recorridos guiados en cada pantalla. Textos en el namespace `firstSteps`.
- **Pasos**: guardar un artículo, escuchar (solo si el flag de escuchar está prendido para el abo), modo lectura, GLOBila, PDF-Archiv. "Zeig's mir" lleva a un artículo con `?tour=favorite|listen|reader` o a `/map`.
- **Dónde se guarda**: favoritos y expediciones salen de la base (`/api/articles/favorites?mine=true`, `/api/globila/collections`); el resto, en localStorage (`ila-digiabo-steps`), marcado por `markStep()` (`DigiAboOffer/firstSteps.js`) en el lugar real de uso: `ArticleListenProvider`, `ReadingMode`, `GlobeMap`, `FavoriteButton`, `PdfDossiers`. Si la consulta a la base falla, la tarjeta no se muestra (mejor nada que ticks falsos).
- **Recorridos**: `DigiAboOffer/TourHint.jsx` (artículo, lee `?tour=`, resalta `[data-tour=…]` de la ShareBar/FavoriteButton) y `DigiAboOffer/StepTour.jsx` (genérico, una vez por equipo, avanza al tocar el elemento; progreso en sessionStorage para seguir tras cambiar de pantalla). Usos: `ReadingMode/ReaderTour.jsx` (`data-reader-tour`: tamaño/ancho/modo/escuchar), PDF-Archiv (`data-pdf-tour`: abrir/descargar, solo la primera tarjeta) y `PdfReader` con `guide` (`data-pdf-reader-tour`: flechas/clic a los costados/contador/cerrar).
- **Pasar página en `PdfReader`**: flechas, clic sobre la página (40 % izquierdo = atrás, el resto = adelante) o deslizar en el móvil. **No recomendar arrastrar la esquina**: en modo de una página, `page-flip` solo avanza si se suelta más allá del borde izquierdo. Las señales verdes del paso `sides` llevan `pointer-events-none` para no tapar el libro.
- **Volver a empezar**: tarjeta oculta o terminada → enlace "Erste Schritte noch einmal ansehen" → `restartSteps()` borra pasos, banderas y recorridos vistos, y marca `ila-digiabo-steps-restarted`: desde ahí favoritos/expediciones de la base **no** tildan (solo cuenta lo que se vuelva a hacer).

## Etiqueta de cantidad (`HoverInfo`)

Al pasar por un autor/región/tema muestra "N Artikel"/"N artículos" (namespace `hoverInfo`, con plural). Se dibuja en `<body>` con posición fija (portal): dentro de la tarjeta la recortaban los nombres truncados y los carruseles. Esquinas rectas, rojo de marca para autores. Cada cantidad se pide una vez por visita.
- Gotcha: en `CompactArticleCard` (`HeroArticleCards.jsx`) el renglón del autor lleva `relative z-10` porque `WrapTeaser` lo sube con `transform` (crea su propia capa) — sin eso el enlace de la tarjeta lo tapaba y el autor no se podía tocar.

## Header compacto

`Header.jsx` (solo desktop): el primer gesto de scroll desde arriba **solo compacta** (199 → 71 px) y frena el impulso; el siguiente ya baja. Al cambiar de dossier, `LatestEdition1.js` llama a `compactHeader(barra)` (`components/compactHeader.js`), que compacta y deja la barra del selector a la vista con su margen. Como la página sube 128 px, un clic repetido sin mover el mouse repite la flecha (`handleArrowClick`).

## ila Stories (`/dashboard/ila-stories`) — propuesta, 2026-12-14

Herramienta para que la redacción comparta artículos en Instagram (link en "Gestaltung"). Se elige cualquier artículo del archivo (selector de los 501 dossiers o buscador) o el anuncio del dossier; formato historia (1080×1920) o post (1080×1350, fondo claro o rojo); alemán o español. Se guarda como **JPG** o se comparte desde el teléfono.
- **`StoryTemplates.jsx`**: medidas en px del lienzo de 1080 pasadas a `cqw` (`px()`), así la misma plantilla es vista previa e imagen final (prop `final`: sin las guías de Instagram, pero el hueco del enlace **conserva su lugar**). La foto cede alto (`flex: 0 1`) para que el texto **nunca se salga**: no volver a `flex-none`. `SAFE` = 250 px libres arriba y abajo en las historias (Instagram los tapa en un teléfono 9:16).
  - Sin foto propia → `TextTemplate`: portada del dossier difuminada + comienzo del artículo. `Opening` llena el lugar que sobra y se esconde solo si no entran tres renglones (truco de `flex-wrap`).
  - `Logo` son **trazos**, no texto: la cabecera de la web usa Futura Cyrillic **Heavy** instalada en la Mac de Eze (no viene con la web), así que en otros equipos `IlaLogo50` se ve con otra letra. Pendiente decidir si se pasan esos trazos a `ilaLogo50.jsx`. `SHOW_50 = false` saca el 50 al terminar el aniversario.
- **`exportImage.js`**: `html-to-image` sobre la plantilla fuera de pantalla a 1080 px. La foto se incrusta antes (si no baja, hay error visible y no un hueco). La imagen se prepara **sola al elegir**: Web Share exige el archivo listo antes del toque (sin `await` previo).
- **`page.jsx`**: la herramienta ocupa el alto del panel menos los 71 px del header compacto (`compactHeader()` al cargar); la presentación de la propuesta va debajo. "Teilen" solo aparece en pantallas táctiles con `navigator.canShare`; copia el enlace (historia) o la descripción (post).
- **Seguimiento** (`usePosts.js`, `Posts.jsx`, `/api/social-posts`; modelos `SocialPost` y `SocialPostVisits`, migración `20261214210000`): guardar o compartir anota la imagen sola (repetir la misma sin publicar no suma fila); **"Ist veröffentlicht" es manual** porque el teléfono no avisa si se terminó de publicar. Pestaña "Übersicht" con lo pendiente y lo publicado, y marca en la lista de artículos. Solo se borra lo no publicado.
- **Visitas**: el enlace de la historia lleva `?ig=story`; `InstagramVisit` (en `LayoutShell`) avisa a `/api/social-posts/visit` (pública, suma uno por día, sin datos personales ni cookies) y saca el parámetro de la dirección. `?ig=links` viene de la página de links (cuenta para lo último publicado de ese artículo, historia o post).
- **Página `/links` (link in bio)**: `links/InstagramPosts.jsx` muestra **todo** lo marcado como publicado con la plantilla de post (`final`); las historias, en post rojo para que la grilla quede pareja. Un mismo artículo e idioma aparece una sola vez (`distinct`), 8 por vez + "Mehr anzeigen" + buscador por título/autor·in. `GET /api/social-posts/published` (pública): solo lo que ya se puede leer en la web, con el comienzo del texto recortado. Si no hay ningún post publicado, la sección no aparece. Los textos de las plantillas (`monthYear`, `plainText`, `creditOf`) están en `ila-stories/storyText.js`.
- **Diseño de `/links`** (rediseño 2026-12-14, `fca825d`): un solo sistema visual — cabecera con el logo en trazos (`IlaMark`, exportado de `StoryTemplates.jsx`, no `IlaLogo`, que depende de una Futura que solo tiene la Mac de Eze), títulos de sección con filete rojo, tarjeta del dossier actual (portada + "ila N · Monat Jahr" + 3 líneas del editorial), links en tarjetas blancas (destacado = filete + ícono rojo, **no** bloque rojo lleno), pie con Impressum/Datenschutz. Sin `uppercase` (convertía "ila" en "ILA"). Un solo post de Instagram va a todo el ancho. Lo de ila-web.de se abre en la misma pestaña; lo externo, en otra. Textos en `linksPage`.
- **Módulo `/dashboard/links`**: la vista previa es la **página real** en un iframe (`/links?preview=1`, 390 px escalado al teléfono), que se recarga al cambiar los links. Con `?preview=1` la página no navega ni cuenta clics/visitas y `CookieConsent` no se abre. No volver a una copia a mano de la página: se desincronizaba. Debajo de la tabla, `AutoContent.jsx` ("Erscheint automatisch", textos en `linksAdmin`) lista los posts publicados y el dossier actual, que salen en la página sin cargarse ahí. `/dashboard/ila-stories?view=posts` abre la Übersicht. El resto del módulo sigue con textos en español fijos; `page1.js` parece sobrante.
- **Español**: solo con `translationStatus === "approved"`. Los hashtags usan solo temas/regiones con `nameES` (muchos no tienen).
- **Descripción**: tope de 2.200 caracteres, sin negritas (Instagram no tiene formato; los caracteres Unicode rompen umlauts y lectores de pantalla). El crédito se saca del pie de la imagen ("Foto: …").
- `GET /api/articles/search?fields=card`: versión liviana (sin cuerpos ni histograma). En local tarda ~12 s (base remota).
- **Decidido**: vive dentro de esta web, instalable en el teléfono (PWA); comparte con el botón del teléfono, no con la API de Instagram (exige cuenta profesional).
- **Pendiente**: probar "Teilen" con las plantillas reales en Pixel y iPhone, instalación, QR computadora → celular, acceso (hoy solo admin), derechos de las fotos. Después borrar la prueba `instagram-generator/share-test` y su namespace `instagramShareTest`.

## Escuchar artículos (TTS) — `components/ArticleListen/`

Motor de Text-to-Speech con la Web Speech API del navegador. Disparador en la ShareBar; corre en `ArticleListenProvider.jsx` + `useArticleTTS.js`. Resalta párrafo + palabra mientras lee. Gating: super-admin (`e.zeangeloni@gmail.com`) siempre; el resto según feature flags. Ver también el "Cuarto" (`/dashboard/cuarto`) como laboratorio del experimento.

### Afinado de pronunciación (`speechFriendly`)
La voz pronuncia mal ciertos fragmentos; se corrigen caso por caso en `speechFriendly(text, lang)` (en `ArticleListenProvider.jsx`). Casos resueltos:
- `ila`/`ILA` → `Ila` (evita deletreo i-l-a)
- "y" española suelta en texto alemán (`\by\b`) → `i` (nombres como "El perro y el gato" suenan "ee" en vez de "Ypsilon")
- fechas alemanas `1. Oktober` → `erste Oktober` (mapa de ordinales 1–31 + meses; usa forma base `-e`)

### Qué lee (`collectTargets`) y velocidad
- Lee `[data-tts=title|subtitle|vorspann]` + el cuerpo `[itemprop="articleBody"]`. El cuerpo puede venir **partido** (banners In eigener Sache / donación en el medio): entonces se leen todos los `.article-content` de adentro, salvo los marcados `data-tts-skip` (los del banner de donación). Antes solo buscaba `.article-content[itemprop]` y en artículos largos se cortaba tras el Vorspann.
- Con el **modo lectura** abierto (`data-tts-root="reader"` en `ReadingMode.jsx`) lee y resalta ahí; el modo lectura tiene su botón "Anhören" y muestra `listen.controls`; abrir/cerrar corta la lectura.
- Velocidad por defecto **1.1×** (`DEFAULT_RATE` en `useArticleTTS.js`, decisión de Eze: 1.0 lenta, 1.2 rápida); la elegida se recuerda en `localStorage` (`ila-tts-rate`).

### Arquitectura clave (no romper)
- El texto que se **habla** está separado del que mide el **resaltado**: `tts.play(blocks, transformFn)` recibe los bloques **originales del DOM** (para calcular offsets de palabra) y aplica `transformFn` **solo al crear el `SpeechSynthesisUtterance`**. Por eso las sustituciones pueden cambiar de largo sin desalinear el highlight — **no volver al diseño viejo length-preserving**.
- La segmentación en oraciones (`buildSegments` en `useArticleTTS.js`) **no corta tras un `.` precedido por dígito** (ordinales/fechas `1.`, decimales `3.14`); sin esto la fecha se parte en dos segmentos y no se puede convertir a ordinal.

## ⚠️ Archivos que NUNCA se deben modificar

- `src/middleware.js`
- `src/middleware_bp.js`
- `next.config.ts`
- `prisma/schema.prisma`
- `prisma/migrations/`
- `src/lib/prisma.js`
- `src/i18n/routing.ts`
- `src/auth.config.js`
- `src/app/auth.js`
- `.env` / `.env.local`
- `package.json`
- `scripts/` (scripts de migración de datos)

## ✅ Zonas de trabajo habituales

- `src/app/[locale]/dashboard/` — páginas del panel admin
- `src/app/api/` — endpoints de la API
- `src/app/components/` — componentes reutilizables
- `messages/de.json` y `messages/es.json` — traducciones

## Storage local (Hetzner)

- Las imágenes y PDFs se almacenan en el servidor Hetzner, **no en Cloudinary**
- Helper compartido: `src/lib/localUpload.js` — siempre usar este para subir/borrar archivos
- **Nunca usar Cloudinary** para nuevos uploads

### Estructura de directorios en el servidor
```
/usr/home/ilaweb/ila-uploads/
  images/
    aktuelles/          ← imágenes de Aktuelles
    editions/
      <number>/
        articulos/      ← imágenes de artículos de una edición
        portada/        ← portada de la edición
    online/             ← imágenes de artículos online
  pdfs-public/
    editions/<number>/  ← PDFs de artículos de edición
    online/             ← PDFs de artículos online
  pdfs-private/
    editions/<number>/  ← PDFs privados completos para PDF-Abo
```

### URLs
- Las imágenes se sirven vía API route: `https://www.ila-web.de/api/media/images/nombre.jpg`
- Los PDFs públicos: `https://www.ila-web.de/api/media/pdfs-public/nombre.pdf`
- Los PDFs privados: `https://www.ila-web.de/api/media/pdfs-private/editions/<number>/nombre.pdf` — pendiente auth
- El endpoint `/api/media/[...path]` lee los archivos del disco y los sirve con cache de 1 año

### Helper `localUpload.js`
```javascript
import { uploadFile, deleteFile } from "@/lib/localUpload";

// Subir archivo
const { url, filename } = await uploadFile(file, "images"); // subfolder: images | pdfs-public | pdfs-private

// Borrar archivo (ignora URLs de Cloudinary automáticamente)
await deleteFile(url);
```

### Gotcha: `uploadFile` no funciona en local (dev)
`MEDIA_DIR` es una ruta **absoluta hardcodeada del servidor Hetzner** (`/usr/home/ilaweb/ila-uploads`). En local (Mac) esa ruta no existe y el `mkdir`/`writeFile` de `uploadFile()` tira error — cualquier POST con imagen obligatoria (crear evento, aktuelle, artículo con imagen, etc.) falla en local con un 500 genérico ("Error al crear..."), sin que sea un bug de esa feature puntual. Como la BD **sí** es la misma en local y producción (ver "Deploy en Hetzner"), para probar en local un flujo que dependa de un registro con imagen sin pasar por el upload real: insertar la fila a mano con `npx prisma studio` (campo `image`/`url` con cualquier string, ej. `https://placehold.co/600x400`) y borrarla después.

### Módulos ya migrados a storage local
- `src/app/api/upload/route.js` ✅
- `src/app/api/articles/route.js` ✅
- `src/app/api/articles/[id]/route.js` ✅
- `src/app/api/aktuelles/route.js` ✅
- `src/app/api/aktuelles/[id]/route.js` ✅
- `src/app/api/editions/route.js` ✅
- `src/app/api/editions/[id]/route.js` ✅
- `src/app/api/editions/[id]/pdf-abo/route.js` ✅ (PDFs privados)

### Módulos pendientes de migrar (aún usan Cloudinary)
- `src/app/api/annual-index/upload/route.js`
- `src/app/api/gifts/route.js`
- `src/app/api/events/route.js`
- `src/app/api/events/[id]/route.js`

### Mejoras de infraestructura pendientes
- **Dockerizar la app** — permitiría zero-downtime real con `docker-compose`, rollback instantáneo y entorno reproducible. Los uploads en `~/ila-uploads/` se montarían como volumen Docker.
- **Migrar módulos restantes** de Cloudinary a storage local (ver lista de módulos pendientes arriba)
- **Auth en `/api/media/pdfs-private/`** — implementar verificación de sesión + PDF-Abo antes de lanzar
- ~~Backup de `~/ila-uploads/`~~ — resuelto, ver "Sistema de Backups (DB + uploads)".
- **Actualizar Next.js** (importante, evaluado 2026-10-02; hoy `next ^15.5.7`, React 18.3.1, next-auth 5 beta, ESLint 8) — en dos pasos, nunca durante una semana de layout:
  1. **Último parche de 15.5.x** (riesgo bajo, es lo que importa por seguridad): `npm install` + build + probar. Chequear antes con `npm view next dist-tags` cuál es el parche vigente y si la 15 sigue con soporte.
  2. **Salto a Next 16** (riesgo medio-alto, en rama aparte y con ronda de pruebas de login, dashboard y editores). Puntos ya identificados en este código: (a) acceso síncrono a `params`/`searchParams` eliminado — ~40 archivos de `src/app` los usan y solo ~12 tienen `await`, revisar uno por uno; (b) Turbopack pasa a ser el build por defecto y `next.config.ts` tiene config de webpack (Sentry) — adaptar o forzar webpack; (c) `middleware.js` pasa a llamarse `proxy` (el nombre viejo queda obsoleto) — es el archivo de auth + i18n; (d) `next lint` desaparece (migrar a ESLint CLI) y React probablemente deba subir a 19, verificando `react-pageflip`, `react-slick`, `react-select` y Quill. Toca archivos protegidos (`package.json`, `next.config.ts`, `middleware.js`): confirmar antes.
- **Tiempo de deploy (~4 min, medido 2026-10-02) — causa encontrada y arreglada 2026-12-04**: la caché de webpack nunca se guardaba (`Caching failed for pack: Error: Unable to snapshot resolve dependencies`) porque en el managed server **`/usr/home` no se puede listar** (`drwx--x--x root`) y webpack, al "fotografiar" las dependencias del build (los loaders de `@sentry/nextjs`, que webpack registra solo por usarlos), sube por las carpetas padre → `EACCES` → descarta la caché → cada deploy compila todo desde cero. Reproducido en local metiendo el proyecto en una carpeta `chmod 311`. Arreglo en `next.config.ts` (función `webpack`, solo builds de producción): `buildDependencies` sin `next.config` + sacar al terminar las dependencias dentro de `node_modules` (lo mismo que Next hace con las suyas) + versión de `@sentry/nextjs` en `cache.version` para que actualizar Sentry renueve la caché. En local: compilación 45 s → ~20 s con caché. En el servidor (4 núcleos, ~4× más lento) se estima ~2 min por deploy chico; el primer deploy tras el arreglo tarda lo de siempre (arma la caché). El servidor **no** sube source maps a Sentry (sin `SENTRY_AUTH_TOKEN`). **Medido en el servidor el mismo día:** compilación 3,7 min → 84 s con caché, pero build total ~3,5 min: ~2 min se van en otras fases (tipos, 86 páginas estáticas, build traces) — sin analizar todavía (resumir `.next/trace`). **GitHub Actions evaluado y descartado por ahora** (2026-12-04): el build necesita MySQL (que en el managed server es local), los secretos del `.env` pasarían a GitHub (con la rotación post-incidente pendiente) y habría que entrar por SSH con llave — varios días de trabajo para ahorrar ~3 min por deploy. Retomarlo junto con dockerizar / Next 16. Alternativa barata ofrecida y no hecha: un `deploy.sh` en el servidor. El proyecto en el servidor está en **`~/ilaweb`**.
- **Disco del servidor** — ver `SERVER_DISK_NEXTCLOUD.md` (temporales de Nextcloud Office + logs de PM2; prevención automática pendiente).

### Imágenes existentes en Cloudinary
- Las URLs antiguas de Cloudinary siguen funcionando mientras la cuenta esté activa
- `deleteFile()` ignora automáticamente URLs de Cloudinary — no hay riesgo de errores
- No hay urgencia de migrar las imágenes existentes

## Imágenes

- Usar siempre el componente `<Image>` de Next.js para imágenes
- `/public` solo contiene assets estáticos (logos, fuentes, SVGs)
- Los nuevos uploads van al servidor Hetzner via `localUpload.js`

## PDFs adjuntos en artículos

- Los PDFs se gestionan mediante el modelo `ArticlePdf` (`id`, `articleId`, `url`, `title`, `createdAt`) — relación 1:N con `Article`
- Un artículo puede tener **múltiples PDFs**, cada uno con su propio título
- Los PDFs se suben al servidor con `uploadFile(file, "pdfs-public")`
- Al eliminar un PDF, usar `deleteFile(pdf.url)` — funciona tanto con URLs locales como de Cloudinary
- En el formulario se envían como `pdfs[0][file]`, `pdfs[0][title]`, `pdfs[1][file]`, etc.
- Para eliminar PDFs existentes en el edit, se envía `removePdfIds` como JSON array de IDs
- En la página pública (`[locale]/ausgaben/[...legacyPath]/page.js`) se muestra una sección con todos los PDFs cuando `article.pdfs?.length > 0`
- El GET de `/api/articles/[id]` y `/api/articles/by-legacy-path` incluyen `pdfs` en la respuesta
- Keys de traducción en `newArticle.form`: `pdfSectionTitle`, `pdfAddButton`, `pdfTitlePlaceholder`, `pdfRemove`, `pdfFileMissing`
- Keys de traducción en `article`: `pdfSectionTitle`, `pdfDownload`

## Monitoring y observabilidad

### Health Check
- Endpoint: `GET /api/health` — verifica conectividad con la BD y retorna 200 (ok) o 503 (degraded)
- Monitorizado por **UptimeRobot** cada 5 minutos — alerta por email si cae

### Sentry (error tracking)
- Instalado con `@sentry/nextjs`
- Archivos de config: `sentry.server.config.ts`, `instrumentation-client.ts`, `instrumentation.js`
- Captura errores automáticamente en cliente y servidor
- `Sentry.captureException(error)` añadido manualmente en los `catch` críticos de:
  - `src/app/api/articles/route.js` — creación de artículos, subida de imágenes y PDFs
  - `src/app/api/articles/[id]/route.js` — GET, PUT, DELETE de artículos
  - `src/lib/email.js` — envío de emails con Resend
- Envía errores tanto en local (`development`) como en producción — útil para detectar bugs antes del deploy
- Dashboard: sentry.io

## Sistema de Backups (DB + uploads)

Backup diario automático de la base de datos MySQL **y** de `~/ila-uploads/` (imágenes+PDFs) vía cron en el servidor Hetzner. **Los scripts viven fuera de este repo**, directamente en el home del servidor — nunca en `scripts/`, porque tienen rutas específicas del server y no deben versionarse junto a datos sensibles.

### Flujo
1. Cron del usuario `ilaweb` en el servidor (`ilaweb@dedivirt2805`, IP `162.55.222.220` — managed server, login por password, no por key; password en el Keychain de la Mac de Eze):
   - `0 3 * * * ~/backup-db.sh` — `mysqldump --single-transaction` → `gzip` → encripta con `gpg --symmetric --cipher-algo AES256` (passphrase en `~/.ila-backup-passphrase`, `chmod 600`, generada con `openssl rand -base64 32` — **solo existe en el servidor y en el password manager de Eze**; si se pierde, los backups quedan irrecuperables) → sube con `rclone copy` a Google Drive (`gdrive:ila-backups/`).
   - `30 3 * * * ~/backup-uploads.sh` — `rclone copy` directo (nunca `sync`: solo agrega/actualiza, nunca borra en destino, así un borrado accidental local no se propaga) de `~/ila-uploads/` a `gdrive:ila-uploads/`.
   - Ambos reportan el resultado a `POST /api/admin/backups`.
2. Rotación (solo el de DB): borra (local y en Drive) todo lo de más de 30 días — corre **solo después** de confirmar que el backup del día subió bien.

### ⚠️ `backup-uploads.sh` — no reintroducir el pre-chequeo con `--dry-run`
El script hacía antes un `rclone copy --dry-run -v` previo para decidir si había algo nuevo, buscando en el log el texto `"Copied (new)"` / `"Copied (replaced"`. Ese texto **no aparece** en el modo dry-run de rclone 1.7x (imprime `"Skipped copy as --dry-run is set"` en su lugar) → el grep nunca matcheaba → el script reportaba `"✅ OK: sin cambios"` **sin haber corrido nunca la subida real** — falso positivo que estuvo activo bastante tiempo sin que nadie lo notara (el dashboard mostraba éxito igual). Se sacó ese pre-chequeo: ahora corre `rclone copy` real directo y parsea el log de esa misma corrida (que si contiene `"Copied (new)/(replaced"` en una ejecución real). Si se toca este script de nuevo: no confiar en el texto exacto de logs de rclone entre versiones — o parsear `--json`, o directamente ejecutar la operación real siempre (es idempotente, correr `rclone copy` sin cambios no tiene costo real distinto a un dry-run).

### Modelo de datos — `BackupLog`
- `status` (`"success"` | `"failed"`), `sizeBytes`, `totalSizeBytes`, `destination` (`"google_drive"` | `"google_drive_uploads"`), `fileName`, `errorMessage`, `createdAt`
- Sin relación a otras tablas — es puramente un log de auditoría del cron externo

### API `/api/admin/backups`
- `GET` — protegido por sesión admin (lo consume el dashboard)
- `POST` — lo llama el script del cron, no un usuario logueado. Se autentica con header `Authorization: Bearer $BACKUP_LOG_SECRET` contra la env var del mismo nombre — no usa NextAuth porque es una llamada servidor-a-servidor sin sesión de browser

### Dashboard `/dashboard/admin/backups`
- Lee `BackupLog`: banner verde/rojo según qué tan viejo es el último backup exitoso (umbral 26h, el cron es diario), tabla con fecha/estado/tamaño/destino/archivo
- Link en el dropdown "Verwaltung" de `DashboardStats.js`

### rclone + Google Drive
- Remote `gdrive` con **client_id propio** (no el compartido de rclone, que Google retira durante 2026) — client `rclone-backup`, proyecto de Google Cloud **`ila-backups`** (tipo "Desktop app").
- Scope `drive.file` (mínimo privilegio — solo ve archivos que la propia app crea, no el resto del Drive; ojo, esto también significa que si se reautoriza con la cuenta de Google equivocada, `rclone lsd gdrive:` queda vacío sin error visible aunque la cuenta tenga cuota usada — comprobar siempre con la cuenta correcta).
- `~/.config/rclone/rclone.conf` (tiene el refresh token) vive **solo en el servidor y en la Mac de Eze**, nunca en git.
- Instalado en `~/bin/rclone` en el servidor (sin sudo — el managed server de Hetzner no da permisos de instalación a nivel sistema).
- Cuenta de Google: **dedicada exclusivamente a backups**, `ilaweblatam@gmail.com` (Gmail gratuito, no Workspace) — separada de cuentas personales e institucionales de otro uso.
- **El proyecto de Google Cloud debe estar en "Publishing status: Production"** (Google Cloud Console → proyecto `ila-backups` → Google Auth Platform → Público → "Publicar app"). Mientras esté en "Testing", Google fuerza que el refresh token caduque a los **7 días** sin importar actividad — causó un corte real el 2026-08-12 (`invalid_grant: maybe token expired?` en ambos scripts). Como el scope `drive.file` es no-sensible, publicar no pide verificación de Google.
- Reautorizar si vuelve a caducar: `rclone config reconnect gdrive:` en el server → `y` a refresh → `n` a auto config → copiar el comando `rclone authorize "drive" "<blob>"` que imprime y correrlo en una máquina con navegador → pegar el resultado en el prompt del server.

### Pendiente
- **Prueba de restore real** (decrypt + gunzip + importar en un MySQL descartable vía Docker, comparar conteos contra la DB real) — sin esto, "el backup corrió sin error" no confirma que el contenido sea válido. El incidente del `backup-uploads.sh` (arriba) es evidencia concreta de por qué hace falta. Hacerla una primera vez y después repetirla periódicamente (ej. trimestral).

## Deploy en Hetzner (zero-downtime)

En el servidor el proyecto está en **`~/ilaweb`**. Pegarlo en **una sola línea con `&&`** (si se pegan líneas sueltas, un build fallido igual sigue al `pm2 restart`):

```bash
cd ~/ilaweb && git pull origin main && npm install && npm run build && pm2 restart ilaweb && pm2 restart ila-scheduler && pm2 save
```

- ⚠️ **Nunca correr `npm run build` en `~/ilaweb` sin `pm2 restart` después** (ni "solo para medir"): el build reescribe `.next` con chunks nuevos mientras el proceso sirve el anterior → la web queda con spinners infinitos (JS que ya no existe). Pasó el 2026-12-04; se arregla con `pm2 restart ilaweb && pm2 restart ila-scheduler`.
- El servidor sigue corriendo durante el build — sin downtime para los lectores
- Solo hay ~1 segundo de interrupción en el `pm2 restart`
- Las migraciones de Prisma se corren desde local (misma BD) — no hace falta `prisma migrate deploy` en el servidor

## Comandos útiles

```bash
npm run dev          # Servidor de desarrollo en http://localhost:3000
npm run build        # Build de producción
npx prisma studio    # GUI para explorar la base de datos
node scripts/seed-pdf-abo.js  # Cargar suscriptores PDF-Abo en BD (sin enviar emails)
```

## Scripts de migración / mantenimiento

### `scripts/migrate-additionalinfo-to-html.js`

Normaliza los campos `additionalInfo` (DE) y `additionalInfoES` (ES) del modelo `Article` convirtiendo texto plano con URLs sueltas y `\n\n` a HTML estructurado (`<p>`, `<br>`, `<a>`), igual que el editor de traducción. Función **idempotente**: si el campo ya tiene `<p>` y `<a>` no lo toca; si tiene `<p>` pero sin `<a>` solo linkea URLs.

```bash
# Modo dry-run (por defecto) — no toca la BD, solo muestra qué cambiaría
node scripts/migrate-additionalinfo-to-html.js

# Aplicar a TODOS los artículos
node scripts/migrate-additionalinfo-to-html.js --apply

# Probar con un solo artículo (mostrar diff con contenido completo)
node scripts/migrate-additionalinfo-to-html.js --id=22093 --verbose

# Aplicar solo a un artículo
node scripts/migrate-additionalinfo-to-html.js --apply --id=22093

# Modo interactivo — confirma artículo por artículo con link al browser
node scripts/migrate-additionalinfo-to-html.js --review
node scripts/migrate-additionalinfo-to-html.js --review --base-url=http://localhost:3001

# Filtros: solo alemán / solo español / limitar cantidad
node scripts/migrate-additionalinfo-to-html.js --de-only
node scripts/migrate-additionalinfo-to-html.js --es-only
node scripts/migrate-additionalinfo-to-html.js --limit=10
```

La misma función `plainToHtmlAdditionalInfo` vive duplicada en `src/app/[locale]/dashboard/articles/translate/[id]/page.js` (usada por el editor de traducción). Si se cambia una, actualizar la otra para mantener consistencia.

## 🎨 Brand Kit

### Colores principales

**Rojo ila (primario)**
- `#BD0E0D` — color marca principal (212 usos), fondos rojo, botones primarios, accents
- `#c21f2e` — variante para emails (`lib/email.js`) y popup donation
- `#d13120` — variante en CSS legacy

**Verde (acento)**
- `#89B881` — animaciones 50 años, success states

**Neutrales (escala Tailwind)**
- `#ffffff` white — fondos cards, texto sobre rojo
- `#f3f4f6` gray-100 — fondos sutiles
- `#9ca3af` gray-400 — texto secundario
- `#6b7280` gray-500 — texto medio
- `#1f2937` gray-800 — texto principal artículos (`.article-content h2/h3/h4` lo aplican con `!important`)
- `#0a0a0a` — dark mode background

**Tailwind red-\* utilizados**
- `#dc2626` red-600 — botones, popup gradient start
- `#b91c1c` red-700 — botones hover, popup gradient end
- `#a50c0b` ≈ red-800 — sombras profundas

### Tipografías

Las tres se cargan con `next/font/local` en `src/app/[locale]/layout.tsx` y se exponen como variables CSS + clases Tailwind.

**Futura Cyrillic** — `--font-futura` / clase `font-futura`
- Uso: logo "ila", branding (caja "ila", número "50"), títulos especiales
- Archivos: `/public/fonts/FuturaCyrillic{Light,Book,Medium,Demi,Bold,ExtraBold}.ttf`
- Pesos disponibles: 300 / 400 / 500 / 600 / 700 / 800
- En SVG inline el fallback completo es: `'Futura PT', Futura, 'Jost', sans-serif`

**Geist Sans** — `--font-geist-sans` / clase `font-geist`
- Uso: tipografía body, UI general, dashboard
- Archivo: `/public/fonts/GeistVF.woff` (variable, pesos 100–900)

**Geist Mono** — `--font-geist-mono` / clase `font-mono`
- Uso: código, datos técnicos
- Archivo: `/public/fonts/GeistMonoVF.woff` (variable, pesos 100–900)

### Jerarquía tipográfica del artículo

Definida en `src/app/globals.css` (con `!important`):

| Elemento | Tamaño | Peso | Color |
|---|---|---|---|
| `.article-content h2` | 1.5rem (24px) | 700 | `#1f2937` |
| `.article-content h3` | 1.25rem (20px) | 700 | `#1f2937` |
| `.article-content h4` | 1rem (16px) | 700 | `#1f2937` claro / `#f3f4f6` oscuro |
| `.article-content a` | — | — | `#2563eb` blue-600 / hover `#1d4ed8` |

⚠️ El `color: #1f2937 !important` del `h3` puede romper banners/callouts dentro de `.article-content` — usar `<p role="heading">` para evitarlo (el `style` inline no gana al `!important`).

### Logo

Componente `<IlaLogo50 />` en `src/app/[locale]/components/IlaLogo/ilaLogo50.jsx` renderiza el wordmark "ıla" en SVG + el mapa de Latinoamérica + el "50" en blanco. Tamaños: `mini` (80px), `mobile`, `compact` (96px), `default` (168px), `large` (240px). PNGs alternativos en `/public/logo/`:
- `ila-Schriftzug_weiss.png` — wordmark "ila" blanco
- `50_Schriftzug_weiss.png` — número "50" (8-bit gray+alpha, en realidad gris oscuro; mejor usar el componente)
- `Lateinamerika_ohne_Grenzen_weiss.png` — mapa Latinoamérica blanco

### Convenciones de estilo

- **Border radius**: la marca usa rectángulos puros para identidad editorial (logo "ila" en caja blanca sin redondeo); en UI general se usa `rounded-md`/`rounded-xl`.
- **Shadows**: `shadow-sm`/`shadow-md`/`shadow-lg`/`shadow-xl` (Tailwind defaults).
- **Animaciones custom** en `tailwind.config.ts`: `ping-once`, `float-left`/`float-right`, `fadeIn`, `scaleIn`.

### Escritura del nombre
- **Siempre "ila" en minúscula** — también al inicio de frase, en títulos y en textos de UI. Nunca "ILA" ni "Ila" (decisión de Eze, 2026-12-09). Ojo con `text-transform: uppercase`: un texto que contenga "ila" dentro de un elemento en versalitas sale "ILA" — sacarlo de ahí o envolver la palabra.
- Excepción técnica ya existente: el TTS (`speechFriendly`) convierte `ila`/`ILA` → `Ila` solo para la **pronunciación**, no se muestra.

### Leitfaden para comunicación externa
El 2026-12-09 se armó un Corporate-Design-Leitfaden en alemán (PDF de 7 páginas + logos en alta resolución + Futura) para Fundraising. Vive **fuera del repo** en `~/Desktop/ila-brandkit/` (fuente editable `build/brandbook.html`, PDF con Chrome headless). Si cambian colores/fuentes/logo en esta sección, avisar que el Leitfaden queda desactualizado.

### Resumen rápido

```
PRIMARIO     #BD0E0D  rojo ila
SECUNDARIO   #89B881  verde 50 años
TEXT BODY    #1f2937  gray-800
WHITE        #ffffff
DARK BG      #0a0a0a

FONT MARCA   Futura Cyrillic  (logo, "ila", "50")
FONT BODY    Geist Sans       (texto, UI)
FONT MONO   Geist Mono        (código)
```

### Digital-Abo = sub-marca verde

Todo lo relacionado al **Digital-Abo** se distingue con verde como **sub-marca** (color-coding de línea de producto). El rojo `#BD0E0D` sigue siendo la **marca madre** (ila / impreso); el verde NO lo reemplaza globalmente, es acento. **Dentro de las superficies Digital-Abo el verde sí toma también el rol de CTA** (ver botón de envío abajo).

- **Verde acento**: `#89B881` (el mismo verde "50 años" del panel derecho del showcase). Úsalo para íconos, bordes, glow, franjas, checks, textos de marca, foco de inputs, asteriscos de obligatorio y barras de título del Digital-Abo.
- **Verde oscuro (fondos amplios y CTA)**: gradiente `linear-gradient(135deg, #46663f 0%, #2c4327 100%)` para superficies grandes (hero de `/order/digital-abo`, panel visual del showcase) donde el `#89B881` plano lavaría el texto blanco. Para botones CTA el gradiente es `from-[#557a4c] to-[#46663f]` (hover `from-[#46663f] to-[#2c4327]`), que da buen contraste con texto blanco.
- **Reglas**: (1) verde = identidad del Digital-Abo; el rojo se mantiene como marca madre en el resto del sitio; (2) un color = un significado (verde solo para Digital-Abo — ojo que `#89B881` también es el verde de "éxito" del modal `SubmitFeedback`); (3) los **indicadores de error** (borde/texto de campo inválido) van **siempre en rojo**, es semántica universal, no de marca.
- **Dónde ya está aplicado**: `DigiAboMark` (Wordmark.jsx, prop `accent="green"` + `rightColor="#89B881"`), `DigitalAboInfo` (caja de beneficios en `AboForm.js`), hero de `order/digital-abo/page.js`, paneles del `DigitalAboShowcase.jsx`, y todo el `AboForm` en modo `digital` (foco de inputs, checkboxes/links de términos, barra de título, asterisco, botón de envío).
- **Acento por contexto del form**: el `AboForm` define la variable CSS `--abo-accent` en el `<form>` según el prop `digital` (`#89B881` digital / `#BD0E0D` impreso). Para que el color siga el contexto, nuevos elementos deben usar `…-[color:var(--abo-accent)]` (p. ej. `focus:ring-[color:var(--abo-accent)]`, `bg-[color:var(--abo-accent)]`, `text-[color:var(--abo-accent)]`) en vez de clases `red-*` hardcodeadas. El botón de envío usa directamente el ternario sobre `digital` (gradiente verde/rojo).
- `GlobIlaMark` sigue en cian (mismo componente `IlaButtonMark`, prop `accent`); candidato a verde si se busca coherencia total.

## Sistema estético de la landing (home)

Los componentes del home comparten un mismo lenguaje visual. **Nada de `font-serif` en la landing** (la serif era un fallback genérico de Tailwind, quedaba feo; el sistema de marca no la usa fuera del cuerpo del artículo). Reglas comunes:

- **Tipografía**: sans (Geist), nunca serif.
- **Rojo**: siempre el de marca `#BD0E0D` (no `text-red-600`/`red-500`). Autores en `text-[#BD0E0D]`.
- **Bordes**: `rounded-none` (rectángulos puros), `border border-gray-200 dark:border-gray-700`, hover `shadow-md` + `border-gray-300 dark:border-gray-600`.
- **Títulos de card**: `text-[17px] font-bold leading-[1.25] text-balance` + subrayado animado:
  ```
  bg-gradient-to-r from-[#BD0E0D] to-[#BD0E0D] bg-[length:0%_2px] bg-left-bottom bg-no-repeat group-hover:bg-[length:100%_2px] transition-all duration-500
  ```
- **Subtítulo/teaser**: `text-[13px]` (`leading-snug` / `leading-relaxed`).

Componentes alineados a este sistema: `MiniArticleCardGrid`, `AktuellesPreview`, `Events`, `ArticleCarousel`, `ArticleCarouselVer`.

### Card canónica: `MiniArticleCardGrid.js`

Es la card de referencia. Detecta la orientación de la imagen client-side (`new window.Image()`) y renderiza:
- **Vertical (portrait)** → póster a sangre: `<Image fill>` con `object-cover`, gradiente y texto superpuesto. Toda la card es un único `<ArticleLink>` overlay; el texto va `pointer-events-none` y el autor `pointer-events-auto`.
- **Horizontal / cuadrada / sin imagen** → foto arriba (`aspect-[16/10]`) + texto abajo. Badges (`relative z-10`) y footer (`relative z-10`) quedan por encima del overlay link; el autor usa `min-w-0` (no `truncate`, que recortaba el tooltip de `HoverInfo`).

### Orden de la portada en el teléfono (2026-12-31)

Hasta `lg`: dossier → Aktuelles/banners → **primer carrusel** → Digital-Abo → demás carruseles → cifras del archivo (`ArchiveMobile.jsx`). Se ordena con `order-*` en `page.tsx`; en la computadora el abo va antes de todos los carruseles y el archivo es la tira de `SlideBanner`. Por debajo de `md`, `DigitalAboBand` no muestra el pase interactivo. El carrusel en primera posición del panel es el que sale antes del abo.

### Carruseles de artículos

- **`ArticleCarousel`** (horizontal) — **"fila editorial"** desde 2026-12-15: ya **no** usa slick ni `MiniArticleCardGrid`. Desplazamiento nativo (`overflow-x-auto` + `snap-x`), 4 tarjetas en un 13" con la 5ª asomada (señal de "hay más", sin puntitos), 5 desde 1800px, 2 en tablet, 80 % en el móvil (solo dedo). Flechas rojas cuadradas + contador "1–4 von 23" en la cabecera (desde `md`), fuera de las fotos; título sin `uppercase` (así "ila" sale en minúscula). Tarjeta propia `ArticleCarousel/RailCard.js`: foto 4:3 arriba y texto debajo (región · tipo una sola vez, título Oswald, subtítulo, "von … · ila N · año"). Foto vertical/casi cuadrada → entera sobre copia desenfocada. **Sin foto**: tapa del Heft (`edition.coverImage`, que `/api/articles/batch` trae para esto) como objeto sobre su versión desenfocada; sin tapa, bloque rojo tipográfico con el comienzo del texto — nunca el hueco gris. Textos en `carouselRail`.
- **`ArticleCarouselVer`** (vertical): carrusel de **portadas de libros** (2:3, `object-contain`, no se recortan). La **tarjeta** es la de siempre (no usa `MiniArticleCardGrid` ni `RailCard`), pero la **navegación** es la misma que la fila de artículos desde 2026-12-15: los dos usan `ArticleCarousel/RailFrame.js` (cabecera roja + línea, contador + flechas cuadradas desde `md`, desplazamiento nativo con encaje, última tarjeta asomada). Cada fila pasa su ancho de tarjeta en `itemClassName` (libros: 68 % móvil, 3,2 en tablet, 4,3 en portátil). Cambios de navegación → `RailFrame`, vale para las dos. Ya no usan slick (la prop `slidesToShow` que pasan los llamadores quedó sin efecto).
- `CarouselFromDb` enruta a uno u otro según `carousel.carouselType` (`"vertical"` → Ver).
- Ojo: `EntityBadges` ya **no** acepta `disableLinks` (ese prop quedó como no-op en las llamadas viejas de los carruseles); siempre renderiza `<Link>`. Acepta `className` que se reenvía al div raíz.

### Hero de la edición actual (`Editions/LatestEdition1.js`)

> **Actualizado 2026-12-14**: la portada usa ahora `Editions/HeroArticleCards.jsx` (artículo principal + compactos) y `DossierPreload.jsx`. Lo de abajo sobre la grilla de 3 columnas, la barra de stats "arriba del todo" y el float describe la versión **anterior**; ante la duda, vale el código.
> - Fotos en marco horizontal: las cuadradas van enteras sobre su propio fondo desenfocado; un principal **vertical** (proporción < 0,97) pasa a título arriba, foto entera a la izquierda y texto rodeándola.
> - El texto sigue con el comienzo del artículo si el Vorspann es corto (`TEASER_LENGTH` en `api/articles/list/editionCards.js`). Subtítulo en seminegrita para distinguirlo; temas y regiones al pie, no sobre el título.
> - La fecha va junto al número y título del dossier; los datos, alineados a la derecha.

La portada del dossier actual y el botón **"Editorial und Inhalt"** (`t("editorialButton")`) forman una sola unidad:
- **Solape con z-index**: el botón es `relative z-30 order-3 -mt-6`, se solapa sobre el borde inferior de la portada (`z-20`), tapando el marco blanco y butteando contra la franja roja impresa de la revista. Al hacer hover, el `group-hover:scale-[1.02]` de la portada mete su base **por debajo** del botón → sin franja blanca antes/durante/después.
- **Ancho = franja roja**: botón `max-w-[230px] lg:max-w-[270px]` = ancho de la portada (`max-w-[240px] lg:max-w-[280px]`) menos el marco `p-[5px]` de cada lado.
- **Badges** (regiones/temas): movidos a `order-4` (debajo del botón, para que el solape no los pise) y renderizados **solo si hay regiones o temas** (si no, el div vacío comía espacio de gap y dejaba un blanco).
- Sombra de la portada suavizada (`0 6px 16px -8px rgba(0,0,0,0.25)`) y bullets indicadores de posición eliminados.
- **Portadas anterior/siguiente que se asoman** (rotadas ±5°, `float-left`/`-right`, 120px de ancho): sin `shadow-lg` fijo en la `<Image>` — solo queda el `hover:shadow-2xl` del contenedor (al pasar el mouse). Un `shadow-lg` permanente ahí se veía como una sombra difusa flotando sola en el margen vacío entre la portada y la grilla. Ese margen (`lg:mr-4` en `leftColRef`, antes `lg:mr-1`) es lo que le da aire a esas portadas asomadas para que no queden pegadas a las cards de artículos.

#### Columna derecha: stats, grid y nube de tags (solo desktop `lg`)

- **Barra de stats arriba del todo**: reemplaza el viejo título "Beiträge in dieser Ausgabe". Un IIFE calcula nº de artículos, autores, regiones y traducidos ES del dossier, y los muestra en una barra (`hidden lg:flex … border …`) con un link "Alle ansehen"/"Ver todos" al final separado por `border-l`.
- **Nube de tags con layout tipo revista (CSS float)**: la nube de regiones/temas/autores arranca **debajo del grid** de artículos y, al llegar a la altura donde termina la card flotada de la izquierda (banners), **fluye por debajo de ella** a todo el ancho. Esto exige que el contenedor de fila sea `lg:block` (no flex — los hijos flotados se ignoran dentro de un flex) y que la columna derecha sea `lg:w-auto` (un BFC al lado de un float se encoge al ancho restante; con `w-full` se iría abajo del float). Hay un **clearfix** (`<div className="hidden lg:block lg:clear-both">`) para contener el float aunque haya pocos tags.
- **Grid de artículos a 3 columnas desde 1400px** (`md:grid-cols-2 min-[1400px]:grid-cols-3`, antes `2xl`/1536px): en anchos intermedios (p. ej. MacBook 13", ~1430px lógicos) la grilla a 2 columnas quedaba más alta que la portada+banners de la izquierda (float) y dejaba un **hueco en blanco a la izquierda** por debajo de donde terminaba la portada — un bloque que evita superponerse a un float (grid, flex, `overflow:hidden`…) calcula su ancho **una sola vez para toda su altura**, no se reacomoda cuando el float ya terminó más arriba.
  - **Dos intentos fallidos acá — no repetir**: (1) Pasar portada+resultados a un CSS Grid de dos columnas independientes: un grid reserva el ancho de cada columna para *toda la fila*, no lo libera cuando una columna termina antes que la otra — el hueco quedó **permanente** en vez de desaparecer (y de paso rompió el flow-wrap de la nube de tags, que dependía del float). (2) Cards de artículos como floats reales (no CSS grid) con ancho en `%`: el `width:%` de un float se calcula sobre el ancho **total** del contenedor, ignorando al float vecino — solo la *posición* se reacomoda por fila, no el ancho — así que las cards salieron gigantes (mitad de la página entera, no del espacio libre al lado de la portada).
  - La solución que quedó es simplemente adelantar el breakpoint de 3 columnas (más cards por fila → grid más bajo → en la mayoría de los dossiers ya no le gana en altura a la izquierda). Barato, sin tocar el mecanismo de float. `1400px` (no `xl`/1280px) a propósito: a 1280px, con la portada restando ~450px, cada card de 3 columnas quedaría en ~255px — más angosta que cualquier card del sitio.
- **Justificado de los tags**: el bloque usa `text-justify`. Como `text-align: justify` solo reparte espacio **entre** cajas inline y React no inserta whitespace entre elementos mapeados, cada tag va envuelto en `<Fragment>` con un `{" "}` explícito detrás. La última línea queda alineada a la izquierda (se quitó `text-align-last`).
- **Filtrado in-place por tag**: click en un tag (región/tema/autor) filtra los artículos del dossier en el mismo lugar vía `setActiveTag` (no navega a la página global de la entidad). `articlesForTag(tag)` filtra `filteredArticles` por `a[tag.type].some(x => x.id === tag.id)`. Aparece un chip rojo "Gefiltert nach:"/"Filtrando por:" con la cuenta y una × para limpiar; el tag activo se resalta. Al activar un filtro hace `scrollIntoView` a `resultsRef` (la columna derecha tiene `scroll-mt-24`). El filtro se resetea al cambiar de dossier (`useEffect` sobre `currentEditionIndex`).
- **Ojo — no usar `cloudHref` / router.push por tag**: los autores suelen tener 1 solo artículo en el dossier; un branch viejo que hacía `router.push` al `legacyPath` (nullable) o a `/[locale]/articles/[id]` (ruta **inexistente**) hacía que el click "no hiciera nada". Todos los clicks de tag filtran in-place; no reintroducir navegación por tag.

## GLOBila — globo interactivo (`components/GlobeMap/GlobeMap.jsx`)

Globo 3D en el dashboard de suscriptores para explorar la cobertura latinoamericana de ila geográficamente. Enciende países según los filtros activos y abre un panel de país con los artículos que los cumplen. Feature detrás del gate `hasPdfAbo` (Digital-Abo). Ver también TTS integrado (artículo suelto dentro del globo).

### Filtro multi-dimensión combinable (AND)

El picker tiene tres pestañas (`filterKind`): **tema** (`topic`), **tipo de artículo** (`beitragstyp`) y **autor** (`author`). Se pueden combinar los tres a la vez y el resultado es un **AND**: solo se encienden países (y se listan artículos) que cumplen todos los filtros activos.

- Estado en el componente: `selTopic` / `selType` / `selAuthor` (selección por pestaña), `activeFilters` (los seleccionados no-nulos), `filterInfo` (`{ loading, countriesLit, total }`), `pickerOpen`, `filterSearch`.
- `buildFilterQuery()` arma el querystring común (`topicId`/`typeId`/`authorId`) que consumen los endpoints `/explore` y `/explore/regions`.
- **`topicModeRef` se reusa (no se renombró)** para no tocar el render del globo; ahora lo alimenta la combinación de filtros, no solo el tema. Guarda `{ active, counts, max, sig }` donde `sig = "${topicId}|${typeId}|${authorId}"`.
- Cache del panel de país por `${sig}:${countryCode}` (o `region:${code}` sin filtros).
- **Autores son muchos** → la pestaña autor es **search-driven**: fetch a `/api/entities/authors?q=` con debounce + `AbortController`; el resto de las listas se cargan enteras.

### Endpoints (`src/app/api/entities/`)

Listas para poblar el picker (cada una: entidades con ≥1 artículo, orden por `_count` desc):
- `GET /entities/topics` · `GET /entities/beitragstypen` · `GET /entities/authors?q=` (capado, search-driven) · `GET /entities/categories`

Heatmap por entidad individual (qué región toca y cuántos artículos → encender países):
- `GET /entities/{topics|beitragstypen|authors|categories|regions}/[id]/regions` → `{ <entidad>, regions: [{ id, name, nameES, count }], total }`

Modo combinado (varios filtros a la vez):
- `GET /entities/explore/regions?topicId=&typeId=&authorId=` → heatmap AND de los países que se encienden (`{ regions, total }`; sin ningún filtro devuelve vacío)
- `GET /entities/explore?topicId=&typeId=&authorId=&regionId=&page=` → artículos que cumplen los filtros AND acotados a una región, paginado (20/pág), con primera imagen adjunta (`{ articles, totalArticles, totalPages, currentPage }`)

## 🎯 Visión / Roadmap institucional

> Sección de **visión y dirección**, no de arquitectura técnica. Sirve para que las decisiones de feature se tomen con el norte correcto: el tooling editorial de ila no es solo una web de revista, es un **producto ofrecible a instituciones** (universidades alemanas con carreras de **Lateinamerika-Studien**, bibliotecas, fundaciones, organismos públicos). Cuando dudes entre dos caminos, prioriza el que refuerce ese ángulo institucional.

### Qué se ofrece como producto

El **Digital-Abo** (gate técnico: `hasPdfAbo`, ver "Sistema PDF-Abo" y "Digital ABO — venta a universidades") es el envoltorio comercial. Dentro de él vive el conjunto de herramientas que dan valor diferencial:

- **GLOBila** — el globo interactivo (`components/GlobeMap/GlobeMap.jsx`) para explorar la cobertura latinoamericana de ila geográficamente. Vive en el dashboard de suscriptores.
- **Expediciones** — colecciones curadas de artículos que el suscriptor arma/recorre (`dashboard-users/Expeditions/`).
- **Escuchar artículos (TTS)** — Web Speech API (`components/ArticleListen/`), disponible tanto en la página de artículo como dentro de GLOBila (artículo suelto) y en la vista de Expedición (cola multi-artículo, `QueuePlayer.jsx`). Antes de leer el cuerpo, anuncia preámbulo: título · Dossier (mes y año) · autores · tipo de Beitrag. **El TTS es también un argumento de accesibilidad** (lectura para personas con baja visión / dislexia), lo que abre vías de financiación específicas.
- **PDF-Abo / Dossiers PDF** — acceso al archivo completo en PDF.
- **Newsletter** (próximo) y **vertical de música latinoamericana emergente** (horizonte lejano) — ver memoria de roadmap.

### Por qué tiene sentido como oferta institucional

- En Alemania **no existe** un producto equivalente: una fuente periodística sobre América Latina, en alemán, con archivo histórico navegable + audio + traducción ES. Ser único = se crea categoría, no se compite por precio.
- El público de Lateinamerika-Studien es exactamente el target: estudiantes y docentes que necesitan acceso a contenido curado y citable.
- Canal de financiación a verificar antes de pitchear: **FID Lateinamerika** (Fachinformationsdienst, financiado por la DFG, alojado en el Ibero-Amerikanisches Institut Berlin). El ángulo de accesibilidad (TTS) puede sumar fondos aparte.
- Pricing: **value-based**, no por comparables (no los hay). Empezar con un **piloto** con una o dos universidades antes de fijar tarifa.

### La realidad de costos (no edulcorar al planificar)

Ofrecerlo a instituciones implica tráfico y compromisos de servicio que el setup actual (un solo proceso PM2 en Hetzner, ver "Deploy") no aguanta sin inversión:

- **Infraestructura**: tráfico institucional sostenido necesita servidores más potentes y, idealmente, la app dockerizada con balanceo / zero-downtime real (ver "Mejoras de infraestructura pendientes"). Hoy es un punto único de fallo.
- **Personal**: mantener el código, atender incidencias, hacer onboarding de instituciones y dar soporte requiere **personas dedicadas**, no solo a Eze en sus ratos. Sin presupuesto, escalar es arriesgado.
- **Conclusión operativa**: la oferta institucional **solo es viable con financiación** que cubra infra + mantenimiento. Mientras tanto, construir features pensando en que sean *demostrables en un piloto* (no para soportar miles de usuarios todavía), y mantener el código limpio para que un futuro fichaje pueda tomarlo.

### Cómo aplicar esto al construir features

- Feature nueva para suscriptor → preguntarse "¿esto hace valer el Digital-Abo ante una universidad?".
- Mantener todo lo institucional **detrás del gate** `hasPdfAbo` (sub-marca verde `#89B881`, ver Brand Kit), con el bypass de super-admin para demos.
- No sobre-construir para escala que aún no existe; sí dejar el camino a docker/escala documentado.

### Backlog de producto — ideas evaluadas 2026-08-26 (ninguna construida todavía)

Sesión de brainstorming con foco "qué features marcarían la diferencia" (lector + equipo editorial). Ver [[project_rag_archive_search]] y [[project_feature_backlog_ideas]] para el detalle completo; resumen acá para que quede a mano al decidir prioridades:

- **Búsqueda semántica sobre el archivo (RAG)** — **la búsqueda está construida (2026-12-29, ver "Búsqueda del sitio")**; faltan las respuestas con citas. Idea original: la idea con más potencial: "preguntale al archivo" con Claude + embeddings, respuestas citando el artículo fuente. Arrancar por una versión interna (redacción, para chequear si ya se escribió sobre un tema antes de asignarlo) antes de pensar en una versión de cara al lector/institucional. Corpus (5.103 artículos, ~10M tokens) es chico — no hace falta vector DB, alcanza con embeddings (Voyage AI, proveedor recomendado por Anthropic) + similitud coseno en memoria.
- **Generador de cita académica** (APA / Deutsche Zitierweise) por artículo — costo de build muy bajo (solo templating con datos que ya existen), impacto alto para el público de Lateinamerika-Studien.
- **OCR automático al subir el PDF en Dossiers PDF** — hoy Eze corre `ocrmypdf` a mano cada vez que llega un dossier viejo sin OCR (ver "Artikel aus PDF" arriba); automatizarlo en el propio endpoint de subida saca ese cuello de botella manual.
- **Chequeo de duplicados al crear un artículo** — con el backlog de ~4.000 artículos por cargar, aumenta el riesgo de cargar el mismo artículo histórico dos veces; se puede resolver con la misma pieza de embeddings del RAG.
- **Vista de producción por dossier** — extender la Prognose (`src/lib/redaktionStats.js`, `/dashboard/redaktion`) más allá del agregado global, mostrando avance hacia `TARGET_PER_DOSSIER` por edición individual.
- Ideas más chicas de lado lector: módulo "un día como hoy, hace X años" en la home; recordar página de lectura en el `PdfReader`; exportar una selección de artículos de varias ediciones a un solo PDF (uso académico/de cátedra).
