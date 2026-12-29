import {
  FaChartLine,
  FaHome,
  FaInstagram,
  FaShoppingCart,
} from "react-icons/fa";

// Navegación del panel de la redacción en el móvil. Las etiquetas (`label`) son
// claves del namespace `stats`. `badge`: contador que se muestra al lado.
// En escritorio la barra sigue armada en DashboardStats: una sección nueva va en
// los dos lugares.

// Barra inferior. `tabs`: pantallas hermanas, como pestañas arriba del contenido.
export const MAIN = [
  { label: "mobileStart", href: "/dashboard", Icon: FaHome, exact: true },
  {
    label: "orders",
    href: "/dashboard/orders",
    Icon: FaShoppingCart,
    badge: "sales",
    tabs: [
      { label: "viewOrders", href: "/dashboard/orders", badge: "orders" },
      { label: "mobileAbos", href: "/dashboard/subscriptions", badge: "abos" },
      { label: "mobileDigiabo", href: "/dashboard/admin/pdf-abo" },
      { label: "gifts", href: "/dashboard/gifts" },
    ],
  },
  {
    label: "mobileNumbers",
    href: "/dashboard/analytics",
    Icon: FaChartLine,
    tabs: [
      { label: "mobileWebsite", href: "/dashboard/analytics" },
      { label: "mobileSales", href: "/dashboard/sales" },
      { label: "redaktion", href: "/dashboard/redaktion" },
    ],
  },
  {
    label: "mobileStories",
    href: "/dashboard/ila-stories",
    Icon: FaInstagram,
  },
];

// Hoja "Mehr"
export const MORE = [
  {
    title: "contentLabel",
    items: [
      { label: "articles", href: "/dashboard/articles" },
      { label: "editions", href: "/dashboard/editions" },
      { label: "archiveSearch", href: "/dashboard/archivsuche" },
      { label: "aktuellesItem", href: "/dashboard/aktuelles" },
      { label: "mobileEvents", href: "/dashboard/events" },
      {
        label: "reviewTranslations",
        href: "/dashboard/reviewer/review",
        badge: "reviews",
      },
      { label: "assignTranslations", href: "/dashboard/reviewer/assign" },
    ],
  },
  {
    title: "auditLabel",
    items: [
      { label: "authors", href: "/dashboard/authors" },
      { label: "topics", href: "/dashboard/topics" },
      { label: "regions", href: "/dashboard/regions" },
      { label: "network", href: "/dashboard/network" },
      { label: "redaktionTeam", href: "/dashboard/redaktion-team" },
      { label: "links", href: "/dashboard/links" },
      { label: "backups", href: "/dashboard/admin/backups" },
    ],
  },
  {
    // Se pueden abrir igual: el aviso es para no pelearse con ellas en el teléfono
    title: "mobileComputer",
    note: "mobileComputerNote",
    items: [
      { label: "mobileNewArticle", href: "/dashboard/articles/new" },
      { label: "mobileFromPdf", href: "/dashboard/articles/from-pdf" },
      { label: "banners", href: "/dashboard/banners" },
      { label: "carousels", href: "/dashboard/carousels" },
      { label: "interletter", href: "/dashboard/interletter" },
      { label: "missingImages", href: "/dashboard/admin/fehlende-bilder" },
      { label: "dossiersPdf", href: "/dashboard/admin/dossiers-pdf" },
      { label: "annualIndex", href: "/dashboard/annual-index" },
    ],
  },
  {
    title: "mobileYou",
    items: [
      { label: "digitalAbo", href: "/dashboard-users" },
      { label: "mapItem", href: "/map" },
      { label: "account", href: "/dashboard/account" },
      { label: "mobileHelp", href: "/dashboard/faq" },
      { label: "cuarto", href: "/dashboard/cuarto", superAdmin: true },
    ],
  },
];
