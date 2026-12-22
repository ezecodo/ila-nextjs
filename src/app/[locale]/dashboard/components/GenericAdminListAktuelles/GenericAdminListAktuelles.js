import mobileTable from "../mobileTable.module.css";
import { useState, useEffect } from "react";
import Link from "next/link";
import { useTranslations } from "next-intl";

// Lugar de cada columna en la tarjeta del móvil (`col.mobile` tiene prioridad)
const MOBILE_CELL = { id: "hide", title: "title" };

const GenericAdminListDossiers = ({
  endpoint,
  columns,
  editUrlPrefix,
  editPath = "",
  deleteUrlPrefix,
  itemName = "dossier",
  onItemDeleted,
}) => {
  const [items, setItems] = useState([]);
  const [totalPages, setTotalPages] = useState(1);
  const [page, setPage] = useState(1);
  const [sortField, setSortField] = useState("id");
  const [sortOrder, setSortOrder] = useState("desc");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [showModal, setShowModal] = useState(false);
  const [itemToDelete, setItemToDelete] = useState(null);

  const t = useTranslations("dossiers");
  const limit = 20;

  useEffect(() => {
    const fetchItems = async () => {
      setLoading(true);
      setError(null);
      try {
        const url = new URL(endpoint, window.location.origin);
        url.searchParams.set("admin", "true");
        url.searchParams.set("page", page);
        url.searchParams.set("limit", limit);
        url.searchParams.set("sortField", sortField);
        url.searchParams.set("sortOrder", sortOrder);

        const res = await fetch(url.toString());
        const data = await res.json();

        if (Array.isArray(data.items)) {
          setItems(data.items);
          setTotalPages(data.totalPages || 1);
        } else {
          throw new Error(
            "La respuesta no contiene un array válido en `items`"
          );
        }
      } catch (err) {
        console.error("Error cargando datos:", err);
        setError(t("editionsError"));
      } finally {
        setLoading(false);
      }
    };

    fetchItems();
  }, [endpoint, page, sortField, sortOrder]);

  const handleSort = (field) => {
    setSortOrder(
      sortField === field ? (sortOrder === "asc" ? "desc" : "asc") : "asc"
    );
    setSortField(field);
  };

  const confirmDelete = (item) => {
    setItemToDelete(item);
    setShowModal(true);
  };

  const handleDelete = async () => {
    if (!itemToDelete) return;

    try {
      const res = await fetch(`${deleteUrlPrefix}/${itemToDelete.id}`, {
        method: "DELETE",
      });

      if (res.status === 204 || res.ok) {
        setItems((prev) => prev.filter((i) => i.id !== itemToDelete.id));
        setShowModal(false);
        setItemToDelete(null);

        if (onItemDeleted) onItemDeleted();
        return;
      }

      let message = "Error al eliminar el dossier.";
      const contentType = res.headers.get("content-type");
      if (contentType && contentType.includes("application/json")) {
        const data = await res.json();
        if (data?.error) message = data.error;
      }
      throw new Error(message);
    } catch (err) {
      console.error("🔥 Error al eliminar:", err);
      alert(err.message || "Error al eliminar el dossier.");
    }
  };

  if (loading)
    return (
      <p className="text-gray-500 dark:text-gray-400 text-center py-4">
        {t("loadingEditions") || "Cargando..."}
      </p>
    );
  if (error) return <p className="text-red-500 text-center py-4">{error}</p>;

  return (
    <div className="w-full py-6">
      {items.length === 0 ? (
        <p className="text-center text-gray-500 dark:text-gray-400 py-6">
          {t("noEditions") || "No hay elementos disponibles"}
        </p>
      ) : (
        <>
          {/* Tabla con estética moderna */}
          <div className="overflow-x-auto rounded-lg shadow-lg">
            <table
              className={`${mobileTable.cards} min-w-full border-collapse bg-white dark:bg-gray-900 text-sm`}
            >
              <thead>
                <tr className="bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-200 uppercase text-xs tracking-wider">
                  {columns.map((col) => (
                    <th
                      key={col.key}
                      className="px-5 py-3 text-left cursor-pointer hover:bg-gray-200 dark:hover:bg-gray-700 transition whitespace-nowrap"
                      onClick={() => handleSort(col.key)}
                    >
                      {col.label} ⬍
                    </th>
                  ))}
                  <th className="px-5 py-3 text-center">Editar</th>
                  {deleteUrlPrefix && (
                    <th className="px-5 py-3 text-center">Eliminar</th>
                  )}
                </tr>
              </thead>
              <tbody>
                {items.map((item) => (
                  <tr
                    key={item.id}
                    className="border-t border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-gray-800 transition"
                  >
                    {columns.map((col) => (
                      <td
                        key={col.key}
                        data-cell={col.mobile || MOBILE_CELL[col.key]}
                        data-label={col.mobileLabel}
                        className="px-5 py-3 text-gray-900 dark:text-gray-100 whitespace-normal"
                      >
                        {col.format
                          ? col.format(item[col.key], item)
                          : item[col.key]}
                      </td>
                    ))}
                    <td data-cell="action" className="px-5 py-3 text-center">
                      <Link href={`${editUrlPrefix}/${item.id}${editPath}`}>
                        <button className="text-blue-600 hover:underline">
                          {t("edit") || "Editar"}
                        </button>
                      </Link>
                    </td>
                    {deleteUrlPrefix && (
                      <td data-cell="action" className="px-5 py-3 text-center">
                        <button
                          onClick={() => confirmDelete(item)}
                          className="text-red-600 hover:text-red-800 font-bold"
                        >
                          {t("delete") || "Eliminar"}
                        </button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Paginación */}
          <div className="flex justify-between items-center mt-6">
            <button
              disabled={page === 1}
              onClick={() => setPage(page - 1)}
              className="px-4 py-2 bg-gray-300 dark:bg-gray-700 rounded-lg hover:bg-gray-400 dark:hover:bg-gray-600 disabled:opacity-50 transition"
            >
              ⬅️ {t("prevPage") || "Anterior"}
            </button>
            <span className="text-gray-700 dark:text-gray-300">
              {t("page") || "Página"} {page} {t("of") || "de"} {totalPages}
            </span>
            <button
              disabled={page === totalPages}
              onClick={() => setPage(page + 1)}
              className="px-4 py-2 bg-gray-300 dark:bg-gray-700 rounded-lg hover:bg-gray-400 dark:hover:bg-gray-600 disabled:opacity-50 transition"
            >
              {t("nextPage") || "Siguiente"} ➡️
            </button>
          </div>
        </>
      )}

      {/* Modal de confirmación */}
      {showModal && (
        <div className="fixed inset-0 bg-black bg-opacity-50 flex items-center justify-center z-50">
          <div className="bg-white dark:bg-gray-800 p-6 rounded-lg shadow-lg max-w-md max-md:mx-4">
            <h3 className="text-lg font-bold mb-4 text-red-600">
              {t("confirmDelete") || "Confirmar eliminación"}
            </h3>
            <p className="mb-4 text-sm text-gray-700 dark:text-gray-300">
              {t("confirmDeleteDetail") ||
                `Esta acción no se puede deshacer. ¿Estás seguro que quieres eliminar este ${itemName}?`}
            </p>
            <div className="flex justify-end gap-4">
              <button
                onClick={() => {
                  setShowModal(false);
                  setItemToDelete(null);
                }}
                className="px-4 py-2 bg-gray-300 dark:bg-gray-600 rounded-lg hover:bg-gray-400 dark:hover:bg-gray-500 transition"
              >
                {t("cancel") || "Cancelar"}
              </button>
              <button
                onClick={handleDelete}
                className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition"
              >
                {t("delete") || "Eliminar"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default GenericAdminListDossiers;
