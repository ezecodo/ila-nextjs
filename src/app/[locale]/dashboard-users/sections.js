import {
  FaBookOpen,
  FaCompass,
  FaFilePdf,
  FaGlobeAmericas,
  FaHeart,
  FaHome,
  FaUserCog,
} from "react-icons/fa";

// Secciones de "Mein ila". Las comparten las pestañas (escritorio), la barra
// inferior (móvil) y el menú del header: agregar una acá la suma en los tres.
export const ABO_TABS = [
  "overview",
  "latest-dossier",
  "favorites",
  "globila",
  "expeditions",
  "pdf-dossiers",
  "account",
];
export const FREE_TABS = ["favorites", "account"];

// `label`: clave en user_dashboard.tabs. `href`: vive en otra página.
export const TAB_META = {
  overview: { label: "overview", Icon: FaHome },
  "latest-dossier": { label: "latest_dossier", Icon: FaBookOpen },
  favorites: { label: "favorites", Icon: FaHeart },
  globila: { label: "globila", Icon: FaGlobeAmericas, href: "/map" },
  expeditions: { label: "expeditions", Icon: FaCompass },
  "pdf-dossiers": { label: "pdf_dossiers", Icon: FaFilePdf },
  account: { label: "account", Icon: FaUserCog },
};

// El menú del header cambia de sección sin recargar cuando ya se está en el panel
export const DASH_TAB_EVENT = "ila:dash-tab";
