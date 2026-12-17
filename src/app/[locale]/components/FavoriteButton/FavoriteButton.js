"use client";

import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { useSession } from "next-auth/react";
import { FaRegBookmark, FaBookmark } from "react-icons/fa";
import { useTranslations } from "next-intl";
import {
  loadMyFavorites,
  onMyFavoriteChange,
  setMyFavorite,
} from "./myFavorites";
import FavoritePrompt from "./FavoritePrompt";
import { markStep } from "../DigiAboOffer/firstSteps";
import LoginModal from "../LoginModal/LoginModal";

const FavoriteButton = ({ articleId, variant = "shareBar", onRemoved }) => {
  const { data: session, status } = useSession();
  const userId = session?.user?.id;
  const t = useTranslations("favorites");
  const [favorites, setFavorites] = useState(0);
  const [isFavorited, setIsFavorited] = useState(false);
  const [showTooltip, setShowTooltip] = useState(false);
  const [clicked, setClicked] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [showLogin, setShowLogin] = useState(false);
  const [showRemoveConfirm, setShowRemoveConfirm] = useState(false);
  const [mounted, setMounted] = useState(false);
  const confirmRef = useRef(null);
  const [isHovered, setIsHovered] = useState(false);

  // 🔥 DETECCIÓN DE ESTILO: Para saber si estamos en la barra roja nueva
  const isIconVariant = variant === "icon";
  const iconSize = variant === "mini" ? 14 : 20;

  useEffect(() => {
    setMounted(true);
  }, []);

  // Para quién se cargaron ya los datos (`artículo|usuario`), para pedirlos una vez
  const loadedForRef = useRef(null);
  const loadFavorites = async () => {
    const key = `${articleId}|${userId || ""}`;
    if (loadedForRef.current === key) return;
    loadedForRef.current = key;
    try {
      const res = await fetch(
        `/api/articles/favorites?articleId=${articleId}`,
      );
      const data = await res.json();
      if (loadedForRef.current !== key) return;
      setFavorites(data.count || 0);
    } catch (err) {
      if (loadedForRef.current === key) loadedForRef.current = null;
      console.error("Error al obtener datos de favoritos:", err);
    }
  };

  // Con sesión hay que saber de entrada si está guardado: sale de la lista
  // compartida. El contador sólo se ve al pasar el mouse y se pide recién ahí.
  useEffect(() => {
    loadedForRef.current = null;
    setIsFavorited(false);
    if (!userId) return;
    let alive = true;
    loadMyFavorites(userId)
      .then((ids) => alive && setIsFavorited(ids.has(Number(articleId))))
      .catch((err) => console.error("Error al obtener favoritos:", err));
    const unsubscribe = onMyFavoriteChange((id, value) => {
      if (id === Number(articleId)) setIsFavorited(value);
    });
    return () => {
      alive = false;
      unsubscribe();
    };
  }, [articleId, userId]);

  const applyFavorite = async (shouldFavorite) => {
    const method = shouldFavorite ? "POST" : "DELETE";

    const res = await fetch(`/api/articles/favorites`, {
      method,
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ articleId }),
    });

    if (res.ok) {
      setFavorites((prev) => (shouldFavorite ? prev + 1 : prev - 1));
      setMyFavorite(Number(articleId), shouldFavorite);
      setClicked(true);
      setTimeout(() => setClicked(false), 300);
    } else {
      const errorData = await res.json();
      console.error("Error en la API de favoritos:", errorData);
    }
  };

  const toggleFavorite = async (e) => {
    e.preventDefault();
    e.stopPropagation();

    if (status === "loading") return;
    if (!session) {
      setShowModal(true);
      return;
    }

    // Confirmar antes de quitar de favoritos
    if (isFavorited) {
      setShowRemoveConfirm(true);
      return;
    }

    await applyFavorite(true);
    markStep("favorite"); // primeros pasos del DIGIabo
  };

  const closeRemoveConfirm = () => setShowRemoveConfirm(false);

  const confirmRemove = async () => {
    setShowRemoveConfirm(false);
    await applyFavorite(false);
    onRemoved?.(articleId);
  };

  const buttonClass =
    variant === "shareBar"
      ? "bg-white border border-red-500 text-red-600 p-2 rounded hover:bg-red-50 transition flex items-center justify-center leading-none"
      : variant === "icon"
        ? "p-0 m-0 border-0 flex items-center justify-center leading-none text-white hover:text-white/70 transition-all duration-300"
        : variant === "mini"
          ? "text-red-600 p-1 flex items-center justify-center leading-none transition-all duration-300"
          : variant === "label"
            ? "flex min-h-11 items-center justify-center gap-2.5 border border-gray-300 px-5 text-base font-bold text-[#BD0E0D] transition-colors hover:border-[#BD0E0D] dark:border-gray-600 dark:text-red-400"
            : "text-red-600 p-1.5 flex items-center justify-center leading-none transition-all duration-300";

  const removeConfirmContent = (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center p-3"
      onMouseDown={(e) => {
        if (confirmRef.current && !confirmRef.current.contains(e.target)) {
          closeRemoveConfirm();
        }
      }}
    >
      <div className="absolute inset-0 bg-black/60" />

      <div
        ref={confirmRef}
        className="relative z-10 w-full max-w-xs bg-white dark:bg-gray-800 shadow-2xl overflow-hidden"
      >
        <div className="px-5 py-5 text-center">
          <FaBookmark className="w-7 h-7 text-[#BD0E0D] mx-auto mb-3" />
          <h3 className="text-base font-bold text-gray-900 dark:text-gray-100">
            {t("removeConfirmTitle")}
          </h3>
          <p className="text-sm text-gray-500 dark:text-gray-400 mt-1.5">
            {t("removeConfirmDescription")}
          </p>
        </div>
        <div className="flex border-t border-gray-200 dark:border-gray-700">
          <button
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              closeRemoveConfirm();
            }}
            className="flex-1 py-3 text-sm font-medium text-gray-600 dark:text-gray-300 hover:bg-gray-50 dark:hover:bg-gray-700/50 transition-colors"
          >
            {t("removeConfirmCancel")}
          </button>
          <button
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              confirmRemove();
            }}
            className="flex-1 py-3 text-sm font-bold text-white bg-[#BD0E0D] hover:bg-[#a50c0b] transition-colors border-l border-gray-200 dark:border-gray-700"
          >
            {t("removeConfirmYes")}
          </button>
        </div>
      </div>
    </div>
  );

  return (
    <>
      <div
        className="relative"
        onMouseEnter={() => {
          setShowTooltip(true);
          loadFavorites();
        }}
        onMouseLeave={() => setShowTooltip(false)}
      >
        <button
          onClick={toggleFavorite}
          onMouseEnter={() => setIsHovered(true)}
          onMouseLeave={() => setIsHovered(false)}
          className={`${buttonClass} ${clicked ? "animate-ping-once" : ""}`}
          aria-label={t(isFavorited ? "remove" : "add")}
          title={t(isFavorited ? "remove" : "add")}
          aria-pressed={isFavorited}
          data-tour={variant === "label" ? "favorite" : undefined}
        >
          {isFavorited || isHovered ? (
            <FaBookmark
              size={iconSize}
              className="text-current transition-colors"
            />
          ) : (
            <FaRegBookmark
              size={iconSize}
              className="text-current transition-colors"
            />
          )}
          {variant === "label" && t(isFavorited ? "saved" : "add")}
        </button>

        {/* BADGE DEL CONTADOR */}
        {showTooltip && favorites > 0 && (
          <div
            className={`absolute -top-2 left-4 shadow-md z-10 transition-transform ${
              isIconVariant
                ? "bg-white text-red-600" // 🔥 Badge Blanco/Rojo para fondo Rojo
                : "bg-red-500 text-white" // Badge Rojo/Blanco para fondo Blanco
            } text-[10px] px-1.5 py-0.5 rounded-full`}
          >
            {favorites}
          </div>
        )}
      </div>

      {showModal && (
        <FavoritePrompt
          articleId={articleId}
          onClose={() => setShowModal(false)}
          onLogin={() => {
            setShowModal(false);
            setShowLogin(true);
          }}
        />
      )}
      {showLogin && (
        <div onClick={(e) => e.stopPropagation()}>
          <LoginModal open onClose={() => setShowLogin(false)} />
        </div>
      )}

      {/* Confirmación de quitar de favoritos */}
      {mounted &&
        showRemoveConfirm &&
        createPortal(removeConfirmContent, document.body)}
    </>
  );
};

export default FavoriteButton;
