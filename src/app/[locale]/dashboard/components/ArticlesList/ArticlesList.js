"use client";
import mobileTable from "../mobileTable.module.css";
import { useState, useEffect } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { Check } from "lucide-react";
import AssignTranslatorCell from "./AssignTranslatorCell";
import OriginalVersionModal from "./OriginalVersionModal";
import PortugueseVersionModal from "./PortugueseVersionModal";
import { useSession } from "next-auth/react";

/**
 * Props:
 * - mode: "admin" | "reviewer" (por defecto "admin")
 *   - admin  -> tu lista actual sin cambios
 *   - reviewer -> filtra por artículos asignados al revisor y muestra acciones Aprobar/Rechazar
 */
const formatDateTime = (value) =>
  value
    ? new Date(value).toLocaleString("es-ES", {
        dateStyle: "short",
        timeStyle: "short",
      })
    : "";

const ArticlesList = ({ mode = "admin", initialFilter = "" }) => {
  const [articles, setArticles] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [sortField, setSortField] = useState("id");
  const [sortOrder, setSortOrder] = useState("desc");
  const limit = 20;
  const locale = useLocale();
  const tForm = useTranslations("newArticle.form");
  const { data: session } = useSession();
  const [isDeleteOpen, setIsDeleteOpen] = useState(false);
  const [articleToDelete, setArticleToDelete] = useState(null);
  const [originalVersionArticleId, setOriginalVersionArticleId] = useState(null);
  const [portugueseVersionArticleId, setPortugueseVersionArticleId] = useState(null);
  const [selectedEdition, setSelectedEdition] = useState(initialFilter);
  const [editions, setEditions] = useState([]);
  const [selectedBeitragstyp, setSelectedBeitragstyp] = useState("");
  const [beitragstypen, setBeitragstypen] = useState([]);
  // Filtro de estado para la vista de revisión (enviado / asignado / revisado)
  const [selectedStatus, setSelectedStatus] = useState("");

  useEffect(() => {
    async function fetchEditions() {
      try {
        const res = await fetch("/api/editions");
        const data = await res.json();
        setEditions(data);
      } catch (err) {
        console.error("❌ Error cargando ediciones:", err);
      }
    }
    async function fetchBeitragstypen() {
      try {
        const res = await fetch("/api/beitragstypen");
        const data = await res.json();
        setBeitragstypen(data);
      } catch (err) {
        console.error("❌ Error cargando tipos:", err);
      }
    }
    fetchEditions();
    fetchBeitragstypen();
  }, []);

  useEffect(() => {
    const fetchArticles = async () => {
      try {
        const base = `/api/articles/list`;
        const searchParams = new URLSearchParams();

        // paginación y orden
        searchParams.append("page", page);
        searchParams.append("limit", limit);
        searchParams.append("sortField", sortField);
        searchParams.append("sortOrder", sortOrder);
        // 🔒 Filtro por usuario traductor
        if (mode === "translator" && session?.user?.id) {
          searchParams.append("translatorId", session.user.id);
        }

        // 📌 Modo asignación: por defecto solo artículos sin traductor,
        // salvo cuando el filtro pide ver los ya asignados o traducidos.
        if (
          mode === "assign" &&
          selectedEdition !== "assigned" &&
          selectedEdition !== "translated"
        ) {
          searchParams.append("unassigned", "true");
        }

        // 👁️ Modo revisor (si lo usas)
        if (mode === "reviewer") {
          searchParams.append("reviewer", "true");
          if (selectedStatus) {
            searchParams.append("translationStatus", selectedStatus);
          }
        }

        // Filtro por tipo de artículo
        if (selectedBeitragstyp) {
          searchParams.append("beitragstypId", selectedBeitragstyp);
        }

        // 👇 NUEVO filtro por dossier
        if (selectedEdition) {
          if (selectedEdition === "nur-online") {
            searchParams.append("nurOnline", "true");
          } else if (selectedEdition === "unpublished") {
            searchParams.append("unpublished", "true");
          } else if (selectedEdition === "assigned") {
            searchParams.append("assigned", "true");
          } else if (selectedEdition === "translated") {
            searchParams.append("translated", "true");
          } else {
            searchParams.append("editionId", selectedEdition);
          }
        }

        const response = await fetch(`${base}?${searchParams.toString()}`);
        if (!response.ok) throw new Error("Error al obtener artículos");
        const data = await response.json();
        setArticles(data.articles);
        setTotalPages(data.totalPages);
      } catch (error) {
        console.error("Error cargando artículos:", error);
      }
    };

    if (mode === "translator" && !session?.user?.id) return;
    fetchArticles();
  }, [page, sortField, sortOrder, mode, session?.user?.id, selectedEdition, selectedBeitragstyp, selectedStatus]);

  const handleSort = (field) => {
    setSortOrder(
      sortField === field ? (sortOrder === "asc" ? "desc" : "asc") : "asc"
    );
    setSortField(field);
  };

  // Estado de traducción (badge) para la vista de revisión. Se usa tanto en la
  // tabla de escritorio como en las cards de mobile.
  const getReviewerStatus = (article) => {
    if (article.translationStatus === "submitted")
      return {
        className:
          "bg-orange-100 text-orange-800 dark:bg-orange-900/40 dark:text-orange-200",
        label: "Enviado",
      };
    if (article.translationStatus === "approved" && article.editedAfterReview)
      return {
        className:
          "bg-blue-100 text-blue-800 dark:bg-blue-900/40 dark:text-blue-200",
        label: "✏️ Editado tras revisión",
      };
    if (article.translationStatus === "approved")
      return {
        className:
          "bg-green-100 text-green-800 dark:bg-green-900/40 dark:text-green-200",
        label: `Revisado${
          article.reviewedAt ? ` — ${formatDateTime(article.reviewedAt)}` : ""
        }`,
      };
    if (article.translationStartedAt)
      return {
        className:
          "bg-yellow-100 text-yellow-800 dark:bg-yellow-900/40 dark:text-yellow-200",
        label: "✍️ En traducción",
      };
    return {
      className:
        "bg-gray-100 text-gray-700 dark:bg-gray-700/50 dark:text-gray-200",
      label: "Asignado",
    };
  };

  // Acciones de revisión (link Revisar / Ver / En progreso). Compartido entre
  // tabla de escritorio y cards de mobile.
  const renderReviewerActions = (article) => {
    if (article.translationStatus === "submitted")
      return (
        <Link
          href={`/dashboard/articles/translate/${article.id}?mode=review`}
          className="px-3 py-1 text-xs border border-gray-300 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition"
          title="Revisar traducción"
        >
          👁️ Revisar
        </Link>
      );
    if (article.translationStatus === "approved")
      return (
        <Link
          href={`/dashboard/articles/translate/${article.id}?mode=review`}
          className="px-3 py-1 text-xs border border-gray-300 rounded-lg hover:bg-gray-100 dark:hover:bg-gray-700 transition"
          title={
            article.editedAfterReview
              ? "Editado tras revisión — conviene revisar de nuevo"
              : "Ver traducción aprobada"
          }
        >
          {article.editedAfterReview ? "🔁 Volver a revisar" : "👁️ Ver"}
        </Link>
      );
    return (
      <span className="px-3 py-1 text-xs bg-gray-100 text-gray-600 rounded-lg">
        En progreso
      </span>
    );
  };

  return (
    <div className="w-full py-6">
      {mode !== "translator" && (
        <div className="mb-4 flex flex-wrap items-center gap-3">
          <div className="flex items-center gap-2 max-md:w-full">
            <label className="text-sm font-semibold text-gray-700 dark:text-gray-300">
              Dossier:
            </label>
            <select
              value={selectedEdition}
              onChange={(e) => { setSelectedEdition(e.target.value); setPage(1); }}
              className="p-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 max-md:min-h-[44px] max-md:min-w-0 max-md:flex-1"
            >
              <option value="">-- Alle --</option>
              <option value="nur-online">🌐 Nur Online</option>
              <option value="unpublished">❌ Nicht veröffentlicht</option>
              {mode === "assign" && (
                <>
                  <option value="assigned">👤 Asignados</option>
                  <option value="translated">🌐 Traducidos</option>
                </>
              )}
              {editions.map((ed) => (
                <option key={ed.id} value={ed.id}>
                  {ed.title} (N° {ed.number})
                </option>
              ))}
            </select>
          </div>
          <div className="flex items-center gap-2 max-md:w-full">
            <label className="text-sm font-semibold text-gray-700 dark:text-gray-300">
              Tipo:
            </label>
            <select
              value={selectedBeitragstyp}
              onChange={(e) => { setSelectedBeitragstyp(e.target.value); setPage(1); }}
              className="p-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100 max-md:min-h-[44px] max-md:min-w-0 max-md:flex-1"
            >
              <option value="">-- Alle --</option>
              {beitragstypen.map((bt) => (
                <option key={bt.id} value={bt.id}>
                  {bt.name}
                </option>
              ))}
            </select>
          </div>
          {mode === "reviewer" && (
            <div className="flex items-center gap-2">
              <label className="text-sm font-semibold text-gray-700 dark:text-gray-300">
                Estado:
              </label>
              <select
                value={selectedStatus}
                onChange={(e) => { setSelectedStatus(e.target.value); setPage(1); }}
                className="p-2 border border-gray-300 dark:border-gray-600 rounded-lg text-sm bg-white dark:bg-gray-800 text-gray-900 dark:text-gray-100"
              >
                <option value="">-- Alle --</option>
                <option value="submitted">📤 Enviado</option>
                <option value="in_progress">🟢 Asignado</option>
                <option value="approved">✅ Revisado</option>
              </select>
            </div>
          )}
        </div>
      )}

      {/* Tabla con estética moderna (en reviewer se oculta en mobile) */}
      <div
        className={`overflow-x-auto rounded-lg shadow-lg ${
          mode === "reviewer" ? "hidden md:block" : ""
        }`}
      >
        <table
          className={`${mobileTable.cards} min-w-full border-collapse bg-white dark:bg-gray-900 text-sm`}
        >
          <thead>
            <tr className="bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 uppercase text-xs tracking-wider">
              <th
                className="px-5 py-3 text-left cursor-pointer hover:bg-gray-200 dark:hover:bg-gray-700 transition"
                onClick={() => handleSort("id")}
              >
                ID ⬍
              </th>
              <th
                className="px-5 py-3 text-center cursor-pointer hover:bg-gray-200 dark:hover:bg-gray-700 transition"
                onClick={() => handleSort("isPublished")}
                title={locale === "de" ? "Veröffentlicht" : "Publicado"}
              >
                📢
              </th>
              <th
                className="px-5 py-3 text-left cursor-pointer hover:bg-gray-200 dark:hover:bg-gray-700 transition"
                onClick={() => handleSort("title")}
              >
                Título ⬍
              </th>
              {(mode === "reviewer" || mode === "assign") && (
                <>
                  <th className="px-5 py-3 text-left">Autor</th>
                  <th className="px-5 py-3 text-left">Edición</th>
                </>
              )}
              {mode === "reviewer" && (
                <th className="px-5 py-3 text-left">Traduce</th>
              )}
              {mode === "reviewer" && (
                <th className="px-5 py-3 text-left">Estado</th>
              )}

              {/* Columnas solo para admin */}
              {mode === "admin" && (
                <>
                  <th
                    className="px-5 py-3 text-left cursor-pointer hover:bg-gray-200 dark:hover:bg-gray-700 transition whitespace-nowrap"
                    onClick={() => handleSort("authors")}
                  >
                    Autor ⬍
                  </th>
                  <th
                    className="px-5 py-3 text-left cursor-pointer hover:bg-gray-200 dark:hover:bg-gray-700 transition whitespace-nowrap"
                    onClick={() => handleSort("categories")}
                  >
                    Categoría ⬍
                  </th>
                  <th
                    className="px-5 py-3 text-left cursor-pointer hover:bg-gray-200 dark:hover:bg-gray-700 transition whitespace-nowrap"
                    onClick={() => handleSort("publicationDate")}
                  >
                    📅 Publicación ⬍
                  </th>
                  <th
                    className="px-5 py-3 text-left cursor-pointer hover:bg-gray-200 dark:hover:bg-gray-700 transition whitespace-nowrap"
                    onClick={() => handleSort("edition")}
                  >
                    📚 Edición ⬍
                  </th>
                  <th className="px-5 py-3 text-center" title="Imagen">
                    🖼️
                  </th>
                  <th className="px-5 py-3 text-center">Editar</th>
                  <th className="px-5 py-3 text-center" title="Versión en idioma original">🌎</th>
                  <th className="px-5 py-3 text-center" title="Versión en portugués">🇧🇷</th>
                  <th className="px-5 py-3 text-center">Eliminar</th>
                </>
              )}

              <th className="px-5 py-3 text-center">
                {mode === "reviewer" ? "Acciones" : "🌐 Tra"}
              </th>
            </tr>
          </thead>

          <tbody>
            {articles.map((article) => (
              <tr
                key={article.id}
                className="border-t border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 transition"
              >
                <td
                  data-cell="hide"
                  className="px-5 py-3 text-gray-900 dark:text-gray-100"
                >
                  {article.id}
                </td>
                <td
                  data-label={locale === "de" ? "Veröffentlicht" : "Publicado"}
                  className="px-5 py-3 text-center"
                >
                  {article.isPublished ? (
                    <span
                      title={locale === "de" ? "Veröffentlicht" : "Publicado"}
                      className="text-green-600"
                    >
                      ✅
                    </span>
                  ) : (
                    <span
                      title={
                        locale === "de"
                          ? "Nicht veröffentlicht"
                          : "No publicado"
                      }
                      className="text-red-600"
                    >
                      ❌
                    </span>
                  )}
                </td>

                <td data-cell="title" className="px-5 py-3">
                  <Link
                    href={
                      article.legacyPath
                        ? `/${locale}${article.legacyPath}`
                        : `/${locale}/articles/${article.id}`
                    }
                    className="text-blue-600 hover:underline font-medium"
                    target="_blank"
                  >
                    {locale === "es" && article.isTranslatedES
                      ? article.titleES || article.title
                      : article.title}
                  </Link>
                </td>

                {mode === "reviewer" && (
                  <>
                    <td
                      data-cell="full"
                      className="px-5 py-3 text-gray-900 dark:text-gray-100"
                    >
                      {article.authors.map((a) => a.name).join(", ")}
                    </td>
                    <td
                      data-cell="full"
                      className="px-5 py-3 text-gray-900 dark:text-gray-100"
                    >
                      {article.edition
                        ? `${article.edition.title} (N° ${article.edition.number})`
                        : "Sin edición"}
                    </td>
                  </>
                )}

                {mode === "reviewer" && (
                  <td className="px-5 py-3 text-center">
                    <div className="flex flex-col items-center gap-0.5">
                      {article.translator ? (
                        <span className="text-sm font-semibold text-gray-800 dark:text-gray-100">
                          {article.translator.name || article.translator.email}
                        </span>
                      ) : (
                        <span className="text-gray-400 italic text-xs">
                          Sin traductor
                        </span>
                      )}
                      {article.translationStartedAt && (
                        <span className="text-[10px] text-gray-500 dark:text-gray-400">
                          Comenzó: {formatDateTime(article.translationStartedAt)}
                        </span>
                      )}
                    </div>
                  </td>
                )}

                {mode === "reviewer" &&
                  (() => {
                    const statusCell = getReviewerStatus(article);
                    return (
                      <td
                        className={`px-5 py-3 text-center text-xs font-semibold rounded-none ${statusCell.className}`}
                      >
                        {statusCell.label}
                      </td>
                    );
                  })()}

                {mode === "assign" && (
                  <>
                    <td
                      data-cell="full"
                      className="px-5 py-3 text-gray-900 dark:text-gray-100"
                    >
                      {article.authors.map((a) => a.name).join(", ")}
                    </td>
                    <td
                      data-cell="full"
                      className="px-5 py-3 text-gray-900 dark:text-gray-100"
                    >
                      {article.edition
                        ? `${article.edition.title} (N° ${article.edition.number})`
                        : "Sin edición"}
                    </td>
                  </>
                )}
                {mode === "admin" && (
                  <>
                    <td
                      data-cell="full"
                      className="px-5 py-3 text-gray-900 dark:text-gray-100"
                    >
                      {article.authors.map((a) => a.name).join(", ")}
                    </td>
                    <td
                      data-cell="hide"
                      className="px-5 py-3 text-gray-900 dark:text-gray-100"
                    >
                      {article.categories.map((c) => c.name).join(", ")}
                    </td>
                    <td className="px-5 py-3 text-gray-900 dark:text-gray-100">
                      {article.publicationDate
                        ? new Date(article.publicationDate).toLocaleDateString(
                            "es-ES"
                          )
                        : "Sin fecha"}
                    </td>
                    <td
                      data-cell="full"
                      className="px-5 py-3 text-gray-900 dark:text-gray-100"
                    >
                      {article.edition
                        ? `${article.edition.title} (N° ${article.edition.number})`
                        : "Sin edición"}
                    </td>
                    <td
                      data-label={locale === "de" ? "Bild" : "Imagen"}
                      className="px-5 py-3 text-center"
                    >
                      {article.images && article.images.length > 0 ? (
                        <span className="text-green-600">✔️</span>
                      ) : (
                        <span className="text-red-600">❌</span>
                      )}
                    </td>
                    <td data-cell="action" className="px-5 py-3 text-center">
                      {/* "Editar" = editor clásico, como siempre; debajo, el nuevo
                          (publilab) como opción. El nuevo va siempre a /de: en /es
                          ArticleFormV2 abre solo la versión en español y la aprueba. */}
                      <Link
                        href={`/${locale}/dashboard/articles/edit/${article.id}`}
                        className="text-blue-600 hover:underline"
                      >
                        Editar
                      </Link>
                      <Link
                        href={`/de/dashboard/articles/edit-v2/${article.id}`}
                        className="mt-1 block whitespace-nowrap text-xs text-gray-500 hover:text-[#BD0E0D] hover:underline"
                        title={tForm("openNewEditor")}
                      >
                        publilab
                      </Link>
                    </td>
                    <td data-cell="hide" className="px-5 py-3 text-center">
                      <button
                        onClick={() => setOriginalVersionArticleId(article.id)}
                        className={
                          article.originalLanguage
                            ? "text-green-600 hover:text-green-800"
                            : "text-gray-400 hover:text-gray-700"
                        }
                        title={
                          article.originalLanguage
                            ? `Versión original (${article.originalLanguage}) cargada`
                            : "Agregar versión en idioma original"
                        }
                      >
                        🌎
                      </button>
                    </td>
                    <td data-cell="hide" className="px-5 py-3 text-center">
                      {/* Versión en portugués (campos *PT): gris = no hay, a color = cargada */}
                      <button
                        onClick={() => setPortugueseVersionArticleId(article.id)}
                        className={
                          article.titlePT && article.contentPT
                            ? "hover:scale-110 transition-transform"
                            : "grayscale opacity-40 hover:opacity-100 hover:grayscale-0 transition"
                        }
                        title={
                          article.titlePT && article.contentPT
                            ? "Versión en portugués cargada"
                            : "Agregar versión en portugués"
                        }
                      >
                        🇧🇷
                      </button>
                    </td>
                    <td data-cell="hide" className="px-5 py-3 text-center">
                      <button
                        onClick={() => {
                          setArticleToDelete(article);
                          setIsDeleteOpen(true);
                        }}
                        className="text-red-600 hover:text-red-800 font-bold"
                        title="Eliminar artículo"
                      >
                        Eliminar
                      </button>
                    </td>
                  </>
                )}

                <td
                  data-cell={mode === "admin" ? "hide" : undefined}
                  className="px-5 py-3 text-center"
                >
                  {mode === "assign" && selectedEdition === "translated" ? (
                    article.translator ? (
                      <div className="flex flex-col items-center text-xs">
                        <span className="px-2 py-1 bg-gray-200 rounded-full text-gray-800">
                          {article.translator.name || article.translator.email}
                        </span>
                        {article.assignedAt && (
                          <span className="text-gray-500 text-[11px]">
                            {new Date(article.assignedAt).toLocaleDateString(
                              "es-ES"
                            )}
                          </span>
                        )}
                      </div>
                    ) : (
                      <span className="text-gray-400 italic">
                        Sin traductor
                      </span>
                    )
                  ) : mode === "assign" ? (
                    article.translator ? (
                      <div className="flex items-center justify-center gap-2 text-xs">
                        <span className="px-2 py-1 bg-gray-200 rounded-full text-gray-800">
                          {article.translator.name || article.translator.email}
                        </span>
                        {article.assignedAt && (
                          <span className="text-gray-500 text-[11px]">
                            {new Date(article.assignedAt).toLocaleDateString(
                              "es-ES"
                            )}
                          </span>
                        )}
                        <AssignTranslatorCell
                          article={article}
                          onAssigned={(updated) => {
                            setArticles((prev) =>
                              prev.map((a) =>
                                a.id === updated.id
                                  ? {
                                      ...a,
                                      translator: updated.translator,
                                      assignedAt: updated.assignedAt,
                                    }
                                  : a
                              )
                            );
                          }}
                        />
                      </div>
                    ) : (
                      <AssignTranslatorCell
                        article={article}
                        onAssigned={(updated) => {
                          setArticles((prev) =>
                            prev.map((a) =>
                              a.id === updated.id
                                ? {
                                    ...a,
                                    translator: updated.translator,
                                    assignedAt: updated.assignedAt,
                                  }
                                : a
                            )
                          );
                        }}
                      />
                    )
                  ) : mode === "reviewer" ? (
                    <div className="flex items-center justify-center gap-2">
                      {renderReviewerActions(article)}
                    </div>
                  ) : article.isTranslatedES ? (
                    <div className="flex flex-col items-center justify-center gap-1">
                      <Check
                        className="w-4 h-4 text-green-600"
                        title="Traducido"
                      />
                      {article.needsReviewES ? (
                        mode === "translator" ? null : (
                          <Link
                            href={`/dashboard/articles/translate/${article.id}?mode=review`}
                            className="text-yellow-500 text-[10px] hover:underline"
                          >
                            Revisión
                          </Link>
                        )
                      ) : article.editedAfterReview ? (
                        mode === "translator" ? (
                          <Check
                            className="w-4 h-4 text-yellow-500"
                            title="Revisado"
                          />
                        ) : (
                          <Link
                            href={`/dashboard/articles/translate/${article.id}?mode=review`}
                            className="text-blue-500 text-[10px] hover:underline"
                            title="Editado tras revisión"
                          >
                            ✏️ Editado
                          </Link>
                        )
                      ) : (
                        <Check
                          className="w-4 h-4 text-yellow-500"
                          title="Revisado"
                        />
                      )}
                    </div>
                  ) : article.translationStatus === "in_progress" ? (
                    mode === "translator" || mode === "admin" ? (
                      <div className="flex flex-col items-center gap-1">
                        {article.translationStartedAt ? (
                          <>
                            <span className="rounded-full bg-yellow-100 px-2 py-0.5 text-[10px] font-semibold text-yellow-700 dark:bg-yellow-900/40 dark:text-yellow-400">
                              🟡 En proceso
                            </span>
                            <Link
                              href={`/dashboard/articles/translate/${article.id}`}
                            >
                              <button className="text-green-600 hover:underline text-sm">
                                ✍️ Continuar
                              </button>
                            </Link>
                          </>
                        ) : (
                          <>
                            <span className="rounded-full bg-green-100 px-2 py-0.5 text-[10px] font-semibold text-green-700 dark:bg-green-900/40 dark:text-green-400">
                              🟢 Asignado
                            </span>
                            <Link
                              href={`/dashboard/articles/translate/${article.id}`}
                            >
                              <button className="text-green-600 hover:underline text-sm">
                                🌐 Comenzar
                              </button>
                            </Link>
                          </>
                        )}
                      </div>
                    ) : (
                      <span className="text-gray-400" title="En traducción">
                        🌐
                      </span>
                    )
                  ) : (
                    <Link href={`/dashboard/articles/translate/${article.id}`}>
                      <button className="text-green-600 hover:underline text-sm">
                        🌐 Traducir
                      </button>
                    </Link>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      {/* Vista mobile (solo reviewer): cards en vez de tabla */}
      {mode === "reviewer" && (
        <div className="space-y-3 md:hidden">
          {articles.length === 0 && (
            <p className="text-center text-sm text-gray-500 dark:text-gray-400 py-6">
              No hay traducciones para mostrar.
            </p>
          )}
          {articles.map((article) => {
            const status = getReviewerStatus(article);
            return (
              <div
                key={article.id}
                className="rounded-lg border border-gray-200 dark:border-gray-700 bg-white dark:bg-gray-900 p-4 shadow-sm"
              >
                <div className="flex items-start justify-between gap-2">
                  <Link
                    href={
                      article.legacyPath
                        ? `/${locale}${article.legacyPath}`
                        : `/${locale}/articles/${article.id}`
                    }
                    className="text-blue-600 hover:underline font-semibold leading-snug"
                    target="_blank"
                  >
                    {locale === "es" && article.isTranslatedES
                      ? article.titleES || article.title
                      : article.title}
                  </Link>
                  <span
                    className={`shrink-0 px-2 py-1 text-[10px] font-semibold rounded ${status.className}`}
                  >
                    {status.label}
                  </span>
                </div>

                <div className="mt-2 space-y-1 text-xs text-gray-600 dark:text-gray-300">
                  {article.authors?.length > 0 && (
                    <p>
                      <span className="font-semibold">Autor:</span>{" "}
                      {article.authors.map((a) => a.name).join(", ")}
                    </p>
                  )}
                  <p>
                    <span className="font-semibold">Edición:</span>{" "}
                    {article.edition
                      ? `${article.edition.title} (N° ${article.edition.number})`
                      : "Sin edición"}
                  </p>
                  <p>
                    <span className="font-semibold">Traduce:</span>{" "}
                    {article.translator
                      ? article.translator.name || article.translator.email
                      : "Sin traductor"}
                  </p>
                  {article.translationStartedAt && (
                    <p className="text-[11px] text-gray-500 dark:text-gray-400">
                      Comenzó: {formatDateTime(article.translationStartedAt)}
                    </p>
                  )}
                </div>

                <div className="mt-3 flex justify-end">
                  {renderReviewerActions(article)}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Paginación */}
      <div className="flex justify-between items-center mt-6">
        <button
          disabled={page === 1}
          onClick={() => setPage(page - 1)}
          className="px-4 py-2 bg-gray-300 dark:bg-gray-700 rounded-lg hover:bg-gray-400 dark:hover:bg-gray-600 disabled:opacity-50 transition"
        >
          ⬅️ Anterior
        </button>
        <span className="text-gray-700 dark:text-gray-300">
          Página {page} de {totalPages}
        </span>
        <button
          disabled={page === totalPages}
          onClick={() => setPage(page + 1)}
          className="px-4 py-2 bg-gray-300 dark:bg-gray-700 rounded-lg hover:bg-gray-400 dark:hover:bg-gray-600 disabled:opacity-50 transition"
        >
          Siguiente ➡️
        </button>
      </div>

      {/* Modal de confirmación */}
      {isDeleteOpen && articleToDelete && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-lg max-w-md">
            <h3 className="text-lg font-bold mb-4 text-red-600">
              ¿De veras quieres eliminar este artículo?
            </h3>
            <p className="mb-4 text-sm text-gray-700 dark:text-gray-300">
              <span className="block">
                <strong>Título:</strong> {articleToDelete.title}
              </span>
              <span className="block">
                <strong>ID:</strong> {articleToDelete.id}
              </span>
              {articleToDelete.edition && (
                <span className="block">
                  <strong>Dossier:</strong> {articleToDelete.edition.number}
                </span>
              )}
            </p>
            <div className="flex justify-end gap-4">
              <button
                onClick={() => setIsDeleteOpen(false)}
                className="px-4 py-2 bg-gray-300 dark:bg-gray-600 rounded-lg hover:bg-gray-400 dark:hover:bg-gray-500 transition"
              >
                Cancelar
              </button>
              <button
                onClick={async () => {
                  try {
                    const res = await fetch(
                      `/api/articles/${articleToDelete.id}`,
                      {
                        method: "DELETE",
                      }
                    );
                    if (!res.ok) throw new Error("Error al eliminar");
                    setArticles((prev) =>
                      prev.filter((a) => a.id !== articleToDelete.id)
                    );
                    setIsDeleteOpen(false);
                    setArticleToDelete(null);
                  } catch (err) {
                    console.error(err);
                    alert("Error al eliminar artículo");
                  }
                }}
                className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition"
              >
                Sí, eliminar
              </button>
            </div>
          </div>
        </div>
      )}

      {portugueseVersionArticleId && (
        <PortugueseVersionModal
          articleId={portugueseVersionArticleId}
          onClose={() => setPortugueseVersionArticleId(null)}
          onSaved={(hasPT) => {
            // Solo para pintar el botón: la lista no necesita el texto completo.
            setArticles((prev) =>
              prev.map((a) =>
                a.id === portugueseVersionArticleId
                  ? { ...a, titlePT: hasPT ? a.titlePT || "✓" : null, contentPT: hasPT ? a.contentPT || "✓" : null }
                  : a
              )
            );
          }}
        />
      )}

      {originalVersionArticleId && (
        <OriginalVersionModal
          articleId={originalVersionArticleId}
          onClose={() => setOriginalVersionArticleId(null)}
          onSaved={(originalLanguage) => {
            setArticles((prev) =>
              prev.map((a) =>
                a.id === originalVersionArticleId ? { ...a, originalLanguage } : a
              )
            );
          }}
        />
      )}
    </div>
  );
};

export default ArticlesList;
