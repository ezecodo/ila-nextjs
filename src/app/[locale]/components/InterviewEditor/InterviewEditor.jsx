"use client";

import { useState, useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import ArticlePreview from "../ArticlePreview/ArticlePreview";

// ── HTML ↔ Q&A conversion ─────────────────────────────────────────────────

function escapeHtml(text) {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");
}

function unescapeHtml(text) {
  return text
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">");
}

// ── Bloque "Spalten" (1–3 columnas) ───────────────────────────────────────
// Cada columna es HTML RESTRINGIDO (ColumnEditor): texto, <br> y solo
// negrita/cursiva (<b>/<i>) y links (<a>) — sanitizeColHtml descarta todo lo demás. Una
// línea en blanco (<br><br>) separa estrofas/párrafos. Dos formas de guardarlo
// (`layout`), porque hay dos tipos de texto a dos columnas en el impreso:
// - "flow" (Fließend, default): UN texto que el impreso partió en columnas
//   por espacio (p. ej. un poema alemán que sigue de la izq. a la der.) —
//   cada columna fluye sola, sin huecos; en mobile, col. 1 entera y después
//   la 2 (orden de lectura). Se guarda como UNA fila con una celda por
//   columna (+ una fila aparte de encabezados si `header`).
// - "aligned" (Strophen nebeneinander): textos que se leen EN PARALELO
//   (original | traducción) — fila N = estrofa N de cada columna, así quedan
//   enfrentadas aunque una ocupe más líneas; en mobile, cada fila se apila.
//   Con texto que NO es paralelo mete huecos (la fila mide lo que la estrofa
//   más alta), por eso no es el default.
// Solo usa <div> y <br> (ningún <p>), así autoDetectHeadings/
// autoFormatHeadings de las páginas públicas no lo tocan.
// Deja una columna en HTML restringido: texto escapado, <br>, <b>, <i>, <a>. Los
// <div>/<p> que mete un contenteditable (o un bloque viejo) pasan a salto
// de línea. Acepta también texto plano con "\n" (bloques de antes del editor
// enriquecido, cuando las columnas eran <textarea>).
const COL_LINK = /^(https?:\/\/|mailto:|\/)/i;
const colLinkTag = (href) => {
  const safe = escapeHtml(href.trim()).replace(/"/g, "%22");
  return /^\/editions\/\d+/.test(href)
    ? `<a href="${safe}" class="ila-dossier">`
    : `<a href="${safe}" target="_blank" rel="noopener noreferrer">`;
};
function sanitizeColHtml(html) {
  const src = html || "";
  if (!/<[a-z!/]/i.test(src)) return escapeHtml(src.replace(/\r/g, "")).replace(/\n/g, "<br>");
  if (typeof window === "undefined") return src;
  const tmp = document.createElement("div");
  tmp.innerHTML = src;
  let out = "";
  const walk = (node) => {
    for (const n of Array.from(node.childNodes)) {
      if (n.nodeType === 3) {
        out += escapeHtml(n.textContent);
        continue;
      }
      if (n.nodeType !== 1) continue;
      const tag = n.tagName;
      if (tag === "BR") {
        out += "<br>";
      } else if (tag === "DIV" || tag === "P") {
        if (out && !/<br>$/.test(out)) out += "<br>";
        walk(n);
      } else if (tag === "B" || tag === "STRONG") {
        out += "<b>";
        walk(n);
        out += "</b>";
      } else if (tag === "I" || tag === "EM") {
        out += "<i>";
        walk(n);
        out += "</i>";
      } else if (tag === "A" && COL_LINK.test(n.getAttribute("href") || "")) {
        const before = out;
        out = "";
        walk(n);
        // Un link nunca cruza un salto de línea: al guardar se corta por
        // estrofas y quedaría abierto en una celda y cerrado en otra.
        const open = colLinkTag(n.getAttribute("href"));
        out =
          before +
          out
            .split("<br>")
            .map((part) => (part.trim() ? `${open}${part}</a>` : part))
            .join("<br>");
      } else {
        walk(n);
      }
    }
  };
  walk(tmp);
  return out.replace(/<b><\/b>|<i><\/i>/g, "");
}

const colPlainText = (html) =>
  unescapeHtml((html || "").replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, ""));

// Estrofas de una columna (HTML restringido): separadas por línea en blanco.
const splitStanzas = (html) =>
  sanitizeColHtml(html)
    .split(/(?:\s*<br>\s*){2,}/)
    .map((st) => st.replace(/^(?:\s*<br>)+|(?:<br>\s*)+$/g, "").trim())
    .filter((st) => colPlainText(st).trim());

// "Fließtext" (`prose`): el texto traído del PDF viene con los saltos de línea
// de la maqueta (columna angosta del impreso) y, en un Kasten de ancho
// completo, queda como una tira angosta con medio recuadro vacío. Con prose
// los saltos simples dentro de un párrafo pasan a espacio (y se deshace el
// corte de palabra con guion: "Kolo-" + "nien" → "Kolonien"); la línea en
// blanco sigue separando párrafos. No aplica a versos — por eso es opt-in.
const reflowStanza = (st) =>
  st.split(/\s*<br>\s*/).reduce((acc, line) => {
    if (!acc) return line;
    if (!line) return acc;
    if (
      /[a-zäöüß]-$/.test(acc) &&
      /^[a-zäöüß]/.test(line) &&
      !/^(und|oder|bzw)\b/.test(line)
    )
      return acc.slice(0, -1) + line;
    return `${acc} ${line}`;
  }, "");
const reflowColHtml = (html) => splitStanzas(html).map(reflowStanza).join("<br><br>");

// `title`: título opcional de toda la tabla (ancho completo, dentro del
// marco), como <hN class="ila-columns-title"> — N = titleLevel (2–4, def. 4).
const stanzaToHtml = (st) => st || "";

// `image` ({ url, alt, title }, opcional): foto arriba de todo, dentro del
// marco (Kasten con foto). Va como <img class="ila-columns-img"> suelto; el
// pie (alt) y el crédito (title) los arma wrapInlineImagesWithCaption al
// renderizar, igual que en cualquier imagen del cuerpo.
// `box` ({ width, align }, opcional): ancho del recuadro entero en desktop
// (S/M/L = 35/50/75 %; sin clase = ancho completo) y, si es angosto, a qué
// lado va con el texto del artículo envolviéndolo (left/right; si no,
// centrado). La foto ocupa siempre el ancho del marco, así que achicar el
// recuadro es lo que achica la foto. En mobile siempre ancho completo.
// `extra.colImages` ([{ url, alt, title } | null, …], una por columna,
// opcional): fotos lado a lado (p. ej. un tríptico con su pie cada una). Van
// en una fila propia arriba del texto — `.ila-col-row.ila-col-imgrow`, una
// celda por columna con un <img class="ila-col-img"> suelto (pie/crédito =
// alt/title, igual que la foto del Kasten). `extra.frameless`: sin marco ni
// padding (clase `ila-columns-plain`) — una fila de fotos no es un Kasten.
// `extra.tinted`: fondo de color fijo (clase `ila-columns-tint`, verde claro
// definido en globals.css — no elegible) para marcar un texto/serie de fotos
// aparte del artículo, como el fondo gris del impreso. Dos bloques con fondo
// seguidos se ven como una sola superficie.
const COL_WIDTHS = ["35", "50", "75"];
const colImgTag = (img, cls) => {
  const iTitle = (img.title || "").trim();
  return `<img class="${cls}" src="${escapeHtml(img.url.trim())}" alt="${escapeHtml((img.alt || "").trim())}"${iTitle ? ` title="${escapeHtml(iTitle)}"` : ""} />`;
};
function columnsToHtml(cols, header, title, titleLevel, layout = "aligned", prose = false, image = null, box = null, extra = null) {
  const list = (cols || []).slice(0, 3);
  const stanzas = list.map(splitStanzas);
  const t = (title || "").replace(/\s+/g, " ").trim();
  const imgUrl = (image?.url || "").trim();
  const colImgs = list.map((_, c) => {
    const ci = extra?.colImages?.[c];
    return ci && (ci.url || "").trim() ? ci : null;
  });
  const hasColImgs = colImgs.some(Boolean);
  if (!stanzas.some((st) => st.length) && !t && !imgUrl && !hasColImgs) return "";
  const hl = [2, 3, 4].includes(Number(titleLevel)) ? Number(titleLevel) : 4;
  // Filas: cada una = una celda por columna, con las estrofas indicadas.
  let rowStanzas;
  if (layout === "flow") {
    // Encabezado (1ª estrofa de cada columna) en su propia fila, así queda
    // enfrentado aunque el resto fluya libre.
    rowStanzas = header
      ? [stanzas.map((st) => st.slice(0, 1)), stanzas.map((st) => st.slice(1))]
      : [stanzas];
  } else {
    const n = Math.max(0, ...stanzas.map((st) => st.length));
    rowStanzas = Array.from({ length: n }, (_, r) =>
      stanzas.map((st) => (st[r] != null ? [st[r]] : [])),
    );
  }
  let html = "";
  if (imgUrl) html += colImgTag(image, "ila-columns-img");
  if (t) html += `<h${hl} class="ila-columns-title">${escapeHtml(t)}</h${hl}>`;
  if (hasColImgs) {
    const cells = colImgs
      .map((ci) => `<div class="ila-col">${ci ? colImgTag(ci, "ila-col-img") : ""}</div>`)
      .join("");
    html += `<div class="ila-col-row ila-col-imgrow">${cells}</div>`;
  }
  for (const row of rowStanzas) {
    if (!row.some((cell) => cell.length)) continue;
    const cells = row
      .map((cell) => `<div class="ila-col">${cell.map(stanzaToHtml).join("<br><br>")}</div>`)
      .join("");
    html += `<div class="ila-col-row">${cells}</div>`;
  }
  const cls = `ila-columns ila-columns-${list.length}${layout === "flow" ? " ila-columns-flow" : ""}${header ? " ila-columns-head" : ""}${prose ? " ila-columns-prose" : ""}${extra?.frameless ? " ila-columns-plain" : ""}${extra?.tinted ? " ila-columns-tint" : ""}${
    COL_WIDTHS.includes(String(box?.width))
      ? ` ila-columns-w${box.width}${box.align === "left" || box.align === "right" ? ` ila-columns-${box.align}` : ""}`
      : ""
  }`;
  return `<div class="${cls}">${html}</div>`;
}

function columnsFromEl(el) {
  const allRows = Array.from(el.children).filter((r) =>
    r.classList.contains("ila-col-row"),
  );
  // La fila de fotos por columna no es texto: se lee aparte (colImages).
  const imgRow = allRows.find((r) => r.classList.contains("ila-col-imgrow"));
  const rows = allRows.filter((r) => r !== imgRow);
  const n =
    Number((el.className.match(/ila-columns-(\d)/) || [])[1]) ||
    Math.max(1, ...allRows.map((r) => r.children.length));
  const cols = Array.from({ length: Math.min(3, Math.max(1, n)) }, (_, c) =>
    rows
      .map((r) => {
        const cell = r.children[c];
        return cell ? sanitizeColHtml(cell.innerHTML) : "";
      })
      .filter((h) => colPlainText(h).trim())
      .join("<br><br>"),
  );
  const titleEl = Array.from(el.children).find((c) =>
    c.classList.contains("ila-columns-title"),
  );
  const imgEl = el.querySelector("img.ila-columns-img");
  const colImages = cols.map((_, c) => {
    const ci = imgRow?.children[c]?.querySelector("img");
    return ci && ci.getAttribute("src")
      ? {
          url: ci.getAttribute("src"),
          alt: ci.getAttribute("alt") || "",
          title: ci.getAttribute("title") || "",
        }
      : null;
  });
  return {
    cols,
    colImages,
    frameless: el.classList.contains("ila-columns-plain"),
    tinted: el.classList.contains("ila-columns-tint"),
    image: imgEl
      ? {
          url: imgEl.getAttribute("src") || "",
          alt: imgEl.getAttribute("alt") || "",
          title: imgEl.getAttribute("title") || "",
        }
      : null,
    width: (el.className.match(/ila-columns-w(\d+)/) || [])[1] || "100",
    align: el.classList.contains("ila-columns-left")
      ? "left"
      : el.classList.contains("ila-columns-right")
        ? "right"
        : "center",
    header: el.classList.contains("ila-columns-head"),
    layout: el.classList.contains("ila-columns-flow") ? "flow" : "aligned",
    prose: el.classList.contains("ila-columns-prose"),
    title: titleEl ? titleEl.textContent.trim() : "",
    titleLevel: titleEl ? Number(titleEl.tagName.slice(1)) || 4 : 4,
  };
}

// Pairs:
//   { id, question, answer, size? }           → Q&A  (size: "s"|"m"|"l", default "m")
//   { id, question, answer, isSubtitle:true }  → section heading <h3>
//   { id, isImage:true, imageUrl, imageAlt, imageWidth }  → inline image <p><img></p>

// H level → font-size for question blocks (H4 = body size, no extra style)
const QUESTION_HL_FONT = { 2: "1.5rem", 3: "1.25rem", 4: null };
const IMG_SIZES = [
  { label: "S", value: "25" },
  { label: "M", value: "50" },
  { label: "L", value: "75" },
  { label: "■", value: "100" },
];

export function qaToHtml(pairs) {
  return pairs
    .map((pair) => {
      const {
        question,
        answer,
        isSubtitle,
        headingLevel,
        isImage,
        imageUrl,
        imageAlt,
        imageTitle,
        imageWidth,
        imageAlign,
        size,
        isListBlock,
        items,
        ordered,
        isPoemBlock,
        text: poemText,
        isColumnsBlock,
        cols,
        columnsHeader,
        columnsTitle,
        columnsTitleLevel,
        columnsLayout,
        columnsProse,
        columnsWidth,
        columnsAlign,
        columnsImages,
        columnsFrameless,
        columnsTinted,
      } = pair;

      if (isColumnsBlock)
        return columnsToHtml(
          cols,
          columnsHeader,
          columnsTitle,
          columnsTitleLevel,
          columnsLayout,
          columnsProse,
          imageUrl ? { url: imageUrl, alt: imageAlt, title: imageTitle } : null,
          { width: columnsWidth, align: columnsAlign },
          { colImages: columnsImages, frameless: columnsFrameless, tinted: columnsTinted },
        );

      // Image block
      if (isImage) {
        if (!imageUrl) return "";
        const alt = escapeHtml(imageAlt || "");
        const title = escapeHtml(imageTitle || "");
        const w = imageWidth || "100";
        const titleAttr = title ? ` title="${title}"` : "";
        // Float disponible en S/M/L; ■ (ancho completo) siempre bloque centrado.
        const floatable = w === "25" || w === "50" || w === "75";
        const align = floatable && (imageAlign === "left" || imageAlign === "right")
          ? imageAlign
          : null;
        const alignAttr = align ? ` data-align="${align}"` : "";
        return `<p><img src="${imageUrl}" alt="${alt}"${titleAttr}${alignAttr} style="width:${w}%" /></p>`;
      }

      // List block → <ul> or <ol>
      if (isListBlock) {
        const validItems = (items || []).filter(Boolean);
        if (!validItems.length) return "";
        const tag = ordered ? "ol" : "ul";
        const lis = validItems.map((i) => `<li>${escapeHtml(i)}</li>`).join("");
        return `<${tag}>${lis}</${tag}>`;
      }

      // Poem block → <div class="poem">
      if (isPoemBlock) {
        if (!(poemText || "").trim()) return "";
        const lines = poemText.split("\n");
        const html = lines
          .map((line, idx) => {
            const t = line.trim();
            if (!t) return "<br>";
            const isLast = idx === lines.length - 1;
            return isLast ? escapeHtml(t) : escapeHtml(t) + "<br>";
          })
          .join("");
        return `<div class="poem">${html}</div>`;
      }

      const q = (question || "").trim();

      // Subtitle (T) → <hN> preserving original heading level
      if (isSubtitle) {
        const hl = headingLevel || 3;
        return q ? `<h${hl}>${escapeHtml(q)}</h${hl}>` : "";
      }

      const a = (answer || "").trim();
      if (!q && !a) return "";
      // headingLevel on question: 2=H2, 3=H3, 4=H4 (default). Backwards-compat with old size field.
      const hl = headingLevel || (size === "l" ? 2 : size === "s" ? 4 : 3);
      const fontSize = QUESTION_HL_FONT[hl] ?? null;
      const styleAttr = fontSize ? ` style="font-size:${fontSize}"` : "";
      const questionHtml = q
        ? `<p${styleAttr}><strong>${escapeHtml(q)}</strong></p>`
        : "";
      // Answer is now stored as HTML; backwards-compat with plain-text answers
      // blockquote: el Kasten de la barra puede venir sin <p> adentro; sin
      // esto se escapaba y salía "<blockquote>" escrito en el artículo.
      const hasBlockHtml =
        a && /<(p|div|ul|ol|blockquote|h[1-6])\b/i.test(a);
      const stripEmptyEdges = (html) =>
        html
          .replace(/^(\s*<(p|div)>\s*(<br\s*\/?>)?\s*<\/(p|div)>\s*)+/gi, "")
          .replace(/(\s*<(p|div)>\s*(<br\s*\/?>)?\s*<\/(p|div)>\s*)+$/gi, "")
          .trim();
      const answerHtml = a
        ? hasBlockHtml
          ? stripEmptyEdges(a)
          : a
              .split(/\n\n+/)
              .map(
                (para) =>
                  `<p>${para.trim().split(/\n/).map(escapeHtml).join("<br>")}</p>`,
              )
              .join("")
        : "";
      return questionHtml + answerHtml;
    })
    .filter(Boolean)
    .join("");
}

export function htmlToQa(html) {
  if (typeof window === "undefined" || !html) {
    return [{ id: genId(), question: "", answer: "" }];
  }

  const parser = new DOMParser();
  const doc = parser.parseFromString(html, "text/html");

  // Normalize <font> tags: split on <br><br> and replace with proper <p> tags
  doc.body.querySelectorAll("font").forEach((font) => {
    const fragment = doc.createDocumentFragment();
    const parts = font.innerHTML.split(/<br\s*\/?>\s*<br\s*\/?>/gi);
    parts.forEach((part) => {
      const clean = part.replace(/^(<br\s*\/?>|\s)+|(<br\s*\/?>|\s)+$/gi, "").trim();
      if (!clean) return;
      const p = doc.createElement("p");
      p.innerHTML = clean;
      fragment.appendChild(p);
    });
    font.parentNode.replaceChild(fragment, font);
  });

  // Normalize non-poem DIVs (e.g. from contentEditable/Chrome) to <p> so they get processed
  // (Spalten: sus <div> son estructura, no párrafos — se dejan intactos.)
  doc.body
    .querySelectorAll("div:not(.poem):not(.ila-columns):not(.ila-col-row):not(.ila-col)")
    .forEach((div) => {
      const p = doc.createElement("p");
      p.innerHTML = div.innerHTML;
      div.parentNode.replaceChild(p, div);
    });

  // If no element children exist, the content is plain text — parse with Q&A detection
  if (doc.body.children.length === 0 && doc.body.textContent.trim()) {
    // Split by single newlines, group consecutive non-question lines as one answer block
    const lines = html.split(/\n/).map((s) => s.trim());
    const pairs = [];
    let currentPairPT = null;
    let answerLines = [];

    const flushAnswer = () => {
      const text = answerLines.join("\n").trim();
      if (!text) {
        answerLines = [];
        return;
      }
      if (!currentPairPT)
        currentPairPT = { id: genId(), question: "", answer: "" };
      // Split by blank lines to create separate <p> tags
      const paras = text
        .split(/\n\n+/)
        .map((p) => p.trim())
        .filter(Boolean);
      currentPairPT.answer += paras
        .map((p) => `<p>${escapeHtml(p).replace(/\n/g, "<br>")}</p>`)
        .join("");
      answerLines = [];
    };

    for (const line of lines) {
      if (!line) {
        // Empty line — separator between paragraphs, keep in answerLines as marker
        answerLines.push("");
        continue;
      }
      const looksLikeQuestion = /\?\s*$/.test(line) && line.length <= 400;
      if (looksLikeQuestion) {
        flushAnswer();
        if (currentPairPT) pairs.push(currentPairPT);
        currentPairPT = {
          id: genId(),
          question: unescapeHtml(line),
          answer: "",
          headingLevel: 3,
        };
      } else {
        answerLines.push(line);
      }
    }
    flushAnswer();
    if (currentPairPT) pairs.push(currentPairPT);
    return pairs.length ? pairs : [{ id: genId(), question: "", answer: "" }];
  }

  const elements = Array.from(doc.body.children);

  const pairs = [];
  let currentPair = null;

  for (const el of elements) {
    const tag = el.tagName;
    const allowed = ["P", "H1", "H2", "H3", "H4", "UL", "OL", "DIV", "BLOCKQUOTE"];
    if (!allowed.includes(tag)) continue;

    // Image block: <p><img ...></p>
    if (
      tag === "P" &&
      el.children.length === 1 &&
      el.children[0].tagName === "IMG"
    ) {
      if (currentPair) pairs.push(currentPair);
      const img = el.children[0];
      const widthMatch = (img.getAttribute("style") || "").match(
        /width:\s*(\d+)%/,
      );
      pairs.push({
        id: genId(),
        isImage: true,
        imageUrl: img.getAttribute("src") || "",
        imageAlt: img.getAttribute("alt") || "",
        imageTitle: img.getAttribute("title") || "",
        imageWidth: widthMatch ? widthMatch[1] : "100",
        imageAlign: img.getAttribute("data-align") || "center",
      });
      currentPair = null;
      continue;
    }

    // List block: <ul> or <ol>
    if (tag === "UL" || tag === "OL") {
      if (currentPair) pairs.push(currentPair);
      const items = Array.from(el.querySelectorAll("li"))
        .map((li) => li.textContent.trim())
        .filter(Boolean);
      pairs.push({
        id: genId(),
        isListBlock: true,
        items,
        ordered: tag === "OL",
      });
      currentPair = null;
      continue;
    }

    // Kasten/Zitat: <blockquote> — ver toggle ❝ en DarkAnswerBlock y el paso
    // "Kasten" del ciclo de tipos (cycleBlockType). Sin este caso, quedaba
    // fuera de `allowed` y htmlToQa lo descartaba entero al reabrir el
    // artículo para editar — no solo sin badge, el texto desaparecía del
    // Publilab (y si se guardaba de nuevo, se perdía también en la BD).
    if (tag === "BLOCKQUOTE") {
      if (currentPair) pairs.push(currentPair);
      const inner = el.innerHTML.trim();
      pairs.push({
        id: genId(),
        question: "",
        answer: /<(p|h[1-6]|ul|ol)\b/i.test(inner) ? inner : `<p>${inner}</p>`,
        isQuote: true,
      });
      currentPair = null;
      continue;
    }

    // Poem block: <div class="poem">
    if (tag === "DIV" && el.classList.contains("poem")) {
      if (currentPair) pairs.push(currentPair);
      const poemText = el.innerHTML
        .replace(/<br\s*\/?>\s*<br\s*\/?>/gi, "\n\n")
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<[^>]+>/g, "");
      pairs.push({
        id: genId(),
        isPoemBlock: true,
        text: unescapeHtml(poemText),
      });
      currentPair = null;
      continue;
    }

    // Spalten: <div class="ila-columns"> (ver columnsToHtml)
    if (tag === "DIV" && el.classList.contains("ila-columns")) {
      if (currentPair) pairs.push(currentPair);
      const { cols, header, title, titleLevel, layout, prose, image, width, align, colImages, frameless, tinted } = columnsFromEl(el);
      pairs.push({
        id: genId(),
        isColumnsBlock: true,
        cols,
        columnsHeader: header,
        columnsTitle: title,
        columnsTitleLevel: titleLevel,
        columnsLayout: layout,
        columnsProse: prose,
        columnsWidth: width,
        columnsAlign: align,
        columnsImages: colImages,
        columnsFrameless: frameless,
        columnsTinted: tinted,
        imageUrl: image?.url || "",
        imageAlt: image?.alt || "",
        imageTitle: image?.title || "",
      });
      currentPair = null;
      continue;
    }

    // Non-poem DIVs (e.g. from contentEditable/Chrome) — treat as paragraph
    if (tag === "DIV") {
      const innerHtml = el.innerHTML.trim();
      if (!innerHtml) continue;
      if (!currentPair) currentPair = { id: genId(), question: "", answer: "" };
      // If div contains block-level children, use their HTML directly to avoid nesting <p> inside <p>
      const hasBlock = /<(p|h[1-6]|ul|ol|blockquote)\b/i.test(innerHtml);
      currentPair.answer += hasBlock ? innerHtml : `<p>${innerHtml}</p>`;
      continue;
    }

    const strongChild = el.querySelector("strong, b");
    const wholeTextBold =
      strongChild &&
      el.textContent.trim() !== "" &&
      el.textContent.trim() === strongChild.textContent.trim();

    // Also detect Google Docs bold spans: <span style="font-weight:700">
    const boldSpan = el.querySelector('span[style*="font-weight"]');
    const wholeTextBoldSpan =
      boldSpan &&
      /font-weight\s*:\s*(bold|700|800|900)/i.test(
        boldSpan.getAttribute("style") || "",
      ) &&
      el.textContent.trim() === boldSpan.textContent.trim();

    // Any heading tag (H1–H4) → section subtitle (T)
    if (tag === "H1" || tag === "H2" || tag === "H3" || tag === "H4") {
      if (currentPair) pairs.push(currentPair);
      pairs.push({
        id: genId(),
        question: unescapeHtml(el.textContent.trim()),
        answer: "",
        isSubtitle: true,
        headingLevel: parseInt(tag[1], 10),
      });
      currentPair = null;
      // Bold paragraph → question (F)
    } else if (wholeTextBold || wholeTextBoldSpan) {
      if (currentPair) pairs.push(currentPair);
      // Detect headingLevel from inline font-size style on the <p>
      const inlineStyle = el.getAttribute("style") || "";
      const fsMatch = inlineStyle.match(/font-size\s*:\s*([\d.]+)(rem|em)/);
      let headingLevel = 3; // default H3
      if (fsMatch) {
        const val = parseFloat(fsMatch[1]);
        if (val >= 1.4)
          headingLevel = 2; // H2 (1.5rem)
        else if (val >= 1.1)
          headingLevel = 3; // H3 (1.25rem)
        else headingLevel = 4; // H4 (small)
      } else {
        // No explicit size — simulate what autoFormatHeadings / autoDetectHeadings would do
        const text = el.textContent.trim();
        const endsQuestion = /\?\s*$/.test(text);
        const willBeH3 =
          text.length < 80 &&
          /^[A-ZÄÖÜÑÁÉÍÓÚ]/.test(text) &&
          !/[.!?]$/.test(text);
        const willBeH4 = endsQuestion && text.length <= 140;
        if (willBeH3) headingLevel = 3;
        else if (willBeH4) headingLevel = 4;
        else headingLevel = 4; // long/body-size question
      }
      currentPair = {
        id: genId(),
        question: unescapeHtml(el.textContent.trim()),
        answer: "",
        headingLevel,
      };
    } else if (tag === "P") {
      // Detect lead-bold pattern: <p><strong>Question</strong> answer…</p>
      // → split into question (F) + answer (A) blocks
      {
        const childNodes = Array.from(el.childNodes);
        let firstIdx = 0;
        while (
          firstIdx < childNodes.length &&
          childNodes[firstIdx].nodeType === 3 &&
          !childNodes[firstIdx].textContent.trim()
        ) {
          firstIdx++;
        }
        const leadEl = childNodes[firstIdx];
        const isLeadBold =
          leadEl &&
          leadEl.nodeType === 1 &&
          /^(STRONG|B)$/.test(leadEl.tagName);
        if (isLeadBold) {
          const boldText = leadEl.textContent.trim();
          const restP = el.cloneNode(true);
          for (let k = 0; k <= firstIdx; k++) {
            if (restP.firstChild) restP.removeChild(restP.firstChild);
          }
          if (restP.firstChild && restP.firstChild.nodeType === 3) {
            restP.firstChild.textContent = restP.firstChild.textContent.replace(
              /^\s+/,
              "",
            );
          }
          const restText = restP.textContent.trim();
          if (boldText.length >= 3 && restText.length > 0) {
            if (currentPair) pairs.push(currentPair);
            const restHtml = restP.innerHTML.trim();
            pairs.push({
              id: genId(),
              question: unescapeHtml(boldText),
              answer: restHtml ? `<p>${restHtml}</p>` : "",
              headingLevel: 4,
            });
            currentPair = null;
            continue;
          }
        }
      }
      // Check if this plain paragraph looks like a heading (same heuristic as autoDetectHeadings on the article page)
      const text = el.textContent.trim();
      const isShortHeading =
        text.length > 0 &&
        text.length <= 140 &&
        /^[""'\(\[]?[A-ZÄÖÜÑÁÉÍÓÚ]/.test(text) &&
        !/[.!?]$/.test(text) &&
        (text.match(/[.!?]/g) || []).length <= 1;

      if (isShortHeading) {
        if (currentPair) pairs.push(currentPair);
        pairs.push({
          id: genId(),
          question: unescapeHtml(text),
          answer: "",
          isSubtitle: true,
          headingLevel: 3,
        });
        currentPair = null;
      } else {
        // Answer paragraph — store as HTML to preserve inline formatting
        const innerHtml = el.innerHTML.trim();
        if (!innerHtml) continue;
        if (!currentPair)
          currentPair = { id: genId(), question: "", answer: "" };
        currentPair.answer += el.outerHTML;
      }
    } else {
      // Other tags — treat as answer
      const innerHtml = el.innerHTML.trim();
      if (!innerHtml) continue;
      if (!currentPair) currentPair = { id: genId(), question: "", answer: "" };
      currentPair.answer += el.outerHTML;
    }
  }

  if (currentPair) pairs.push(currentPair);
  return pairs.length ? pairs : [{ id: genId(), question: "", answer: "" }];
}

// ── Parse pasted content (plain text or HTML from Google Docs) ─────────────
// Block model: { text, type: "question" | "subtitle" | "answer" }

function isQuestionBlock(text) {
  return (
    /\?\s*$/.test(text) ||
    (text.length <= 200 && /^[A-ZÄÖÜÑÁÉÍÓÚ¿]/.test(text) && /:\s*$/.test(text))
  );
}

function isSubtitleBlock(text) {
  if (!text || text.length > 140) return false;
  if (!/^[""'\(\[]?[A-ZÄÖÜÑÁÉÍÓÚ]/.test(text)) return false;
  // Ends with colon → clear section heading
  if (/:\s*$/.test(text)) return true;
  // No real sentence ending (abbreviations like "EE. UU." allowed)
  const endsWithSentence = /[a-z][.!?]\s*$/.test(text);
  const fewSentences = (text.match(/[a-z][.!?]/g) || []).length <= 1;
  return !endsWithSentence && fewSentences;
}

export function parseToBlocks(plainText, html) {
  const hasFormatting =
    html && /<(strong|b|span[^>]+font-weight|h[1-6])\b/i.test(html);

  if (hasFormatting) {
    if (typeof window !== "undefined") {
      const parser = new DOMParser();
      const doc = parser.parseFromString(html, "text/html");
      const elements = Array.from(
        doc.body.querySelectorAll("p, h1, h2, h3, h4"),
      );
      const blocks = [];
      for (const el of elements) {
        const text = el.textContent.trim();
        if (!text) continue;
        const tag = el.tagName;

        // H3/H4 → subtitle
        if (tag === "H3" || tag === "H4") {
          blocks.push({ text, type: "subtitle" });
          continue;
        }

        const strongChild = el.querySelector("strong, b");
        const boldSpan = el.querySelector('span[style*="font-weight"]');
        const isBold =
          (strongChild && text === strongChild.textContent.trim()) ||
          (boldSpan &&
            /font-weight\s*:\s*(bold|700|800|900)/i.test(
              boldSpan.getAttribute("style") || "",
            ) &&
            text === boldSpan.textContent.trim()) ||
          tag === "H1" ||
          tag === "H2";

        blocks.push({ text, type: isBold ? "question" : "answer" });
      }
      if (blocks.length > 0) {
        const hasBoldQuestions = blocks.some((b) => b.type === "question");
        if (hasBoldQuestions) {
          return blocks;
        }
        // Paragraphs found but no bold → apply ? heuristic
        return blocks.map((b) =>
          b.type === "subtitle"
            ? b
            : { ...b, type: isQuestionBlock(b.text) ? "question" : "answer" },
        );
      }
    }
    // HTML had formatting tags but no parseable blocks → fall through to plain text
  }

  // ── Plain text parsing ─────────────────────────────────────────────────
  // Split into paragraphs at blank lines, but also treat subtitle-like single
  // lines as paragraph boundaries (so headings don't merge into body text).
  const rawLines = plainText.split("\n");
  const paragraphs = []; // { text, forcedSubtitle? }
  let currentLines = [];

  for (const line of rawLines) {
    const trimmed = line.trim();
    if (trimmed === "") {
      if (currentLines.length > 0) {
        paragraphs.push({ text: currentLines.join(" ").trim() });
        currentLines = [];
      }
    } else if (isSubtitleBlock(trimmed)) {
      // Flush any accumulated lines first
      if (currentLines.length > 0) {
        paragraphs.push({ text: currentLines.join(" ").trim() });
        currentLines = [];
      }
      paragraphs.push({ text: trimmed, forcedSubtitle: true });
    } else {
      currentLines.push(trimmed);
    }
  }
  if (currentLines.length > 0)
    paragraphs.push({ text: currentLines.join(" ").trim() });

  const blocks = [];

  for (const { text: para, forcedSubtitle } of paragraphs) {
    if (!para) continue;

    // Lines pre-classified as subtitle during grouping
    if (forcedSubtitle) {
      blocks.push({ text: para, type: "subtitle" });
      continue;
    }

    // Short paragraph ending with "?" → question
    if (/\?\s*$/.test(para) && para.length <= 300) {
      blocks.push({ text: para, type: "question" });
      continue;
    }

    // Short heading-like paragraph → subtitle (T)
    if (isSubtitleBlock(para)) {
      blocks.push({ text: para, type: "subtitle" });
      continue;
    }

    // Paragraph with "?" in the middle → split into question + answer
    const qIdx = para.indexOf("?");
    if (qIdx !== -1) {
      const questionPart = para.slice(0, qIdx + 1).trim();
      const answerPart = para.slice(qIdx + 1).trim();
      if (
        questionPart.length >= 10 &&
        questionPart.length <= 500 &&
        answerPart.length >= 20
      ) {
        blocks.push({ text: questionPart, type: "question" });
        blocks.push({ text: answerPart, type: "answer" });
        continue;
      }
    }

    blocks.push({ text: para, type: "answer" });
  }

  return blocks.length ? blocks : [{ text: plainText.trim(), type: "answer" }];
}

/// cycle: answer → question(H3) → subtitle(H2) → subtitle(H3) → subtitle(H4)
/// → answer. Kasten NO es parte de este ciclo (ver toggleBlockKasten) — si
/// el bloque está en Kasten, cycleBlockType lo desenvuelve primero y arranca
/// el ciclo desde "answer" plano.
function nextBlockType(type, block) {
  if (type === "answer") return "question";
  if (type === "question") return "subtitle"; // → H2
  if (type === "subtitle" && (block?.headingLevel || 3) === 2)
    return "subtitle"; // → H3
  if (type === "subtitle" && (block?.headingLevel || 3) === 3)
    return "subtitle"; // → H4
  return "answer"; // subtitle(H4) → answer
}

// Kasten vía el ciclo de tipos: envuelve/desenvuelve TODO el contenido del
// bloque en <blockquote> (mismo tag que el toggle ❝ por párrafo de
// DarkAnswerBlock — el estilo de caja lo pone `.article-content blockquote`
// en globals.css, no hace falta nada nuevo ahí).
function wrapBlockAsQuote(html) {
  const text = html || "";
  if (/^\s*<blockquote>/i.test(text)) return text;
  return `<blockquote>${text}</blockquote>`;
}
function unwrapBlockQuote(html) {
  const text = html || "";
  const m = text.trim().match(/^<blockquote>([\s\S]*)<\/blockquote>$/i);
  return m ? m[1] : text;
}

function blocksToQa(blocks) {
  const pairs = [];
  let currentPair = null;

  for (const block of blocks) {
    if (block.type === "image") {
      if (currentPair) pairs.push(currentPair);
      pairs.push({
        id: genId(),
        isImage: true,
        imageUrl: block.imageUrl || "",
        imageAlt: block.imageAlt || "",
        imageTitle: block.imageTitle || "",
        imageWidth: block.imageWidth || "100",
        imageAlign: block.imageAlign || "center",
      });
      currentPair = null;
    } else if (block.type === "subtitle") {
      if (currentPair) pairs.push(currentPair);
      pairs.push({
        id: genId(),
        question: block.text,
        answer: "",
        isSubtitle: true,
        headingLevel: block.headingLevel || 3,
      });
      currentPair = null;
    } else if (block.type === "question") {
      if (currentPair) pairs.push(currentPair);
      currentPair = {
        id: genId(),
        question: block.text,
        answer: "",
        headingLevel: block.headingLevel || 3,
      };
    } else if (block.type === "list") {
      if (currentPair) pairs.push(currentPair);
      pairs.push({
        id: genId(),
        isListBlock: true,
        items: [...(block.items || [""])],
        ordered: block.ordered || false,
      });
      currentPair = null;
    } else if (block.type === "poem") {
      if (currentPair) pairs.push(currentPair);
      pairs.push({ id: genId(), isPoemBlock: true, text: block.text || "" });
      currentPair = null;
    } else if (block.type === "columns") {
      if (currentPair) pairs.push(currentPair);
      pairs.push({
        id: genId(),
        isColumnsBlock: true,
        cols: [...(block.cols || ["", ""])],
        columnsHeader: !!block.header,
        columnsTitle: block.title || "",
        columnsTitleLevel: block.titleLevel || 4,
        columnsLayout: block.layout || "aligned",
        columnsProse: !!block.prose,
        columnsWidth: block.width || "100",
        columnsAlign: block.align || "center",
        columnsImages: [...(block.colImages || [])],
        columnsFrameless: !!block.frameless,
        columnsTinted: !!block.tinted,
        imageUrl: block.imageUrl || "",
        imageAlt: block.imageAlt || "",
        imageTitle: block.imageTitle || "",
      });
      currentPair = null;
    } else {
      // answer — may be plain text or HTML (from contenteditable)
      if (!currentPair) currentPair = { id: genId(), question: "", answer: "" };
      const isHtml = /<[a-z]/i.test(block.text || "");
      // stripSeamMarks: la marca de "acá se unió el último lote del PDF" es
      // puramente de edición — nunca debe llegar al HTML guardado/publicado.
      currentPair.answer += isHtml
        ? stripSeamMarks(block.text)
        : `<p>${escapeHtml(block.text)}</p>`;
    }
  }

  if (currentPair) pairs.push(currentPair);
  return pairs.length ? pairs : [{ id: genId(), question: "", answer: "" }];
}

// Convert pairs → blocks (for re-opening the fullscreen panel with existing content)
function pairsToBlocks(pairs) {
  const blocks = [];
  for (const pair of pairs) {
    if (pair.isImage) {
      blocks.push({
        type: "image",
        imageUrl: pair.imageUrl || "",
        imageAlt: pair.imageAlt || "",
        imageTitle: pair.imageTitle || "",
        imageWidth: pair.imageWidth || "100",
        imageAlign: pair.imageAlign || "center",
      });
    } else if (pair.isListBlock) {
      blocks.push({
        type: "list",
        items: [...(pair.items || [""])],
        ordered: pair.ordered || false,
      });
    } else if (pair.isPoemBlock) {
      blocks.push({ type: "poem", text: pair.text || "" });
    } else if (pair.isColumnsBlock) {
      blocks.push({
        type: "columns",
        cols: [...(pair.cols || ["", ""])],
        header: !!pair.columnsHeader,
        title: pair.columnsTitle || "",
        titleLevel: pair.columnsTitleLevel || 4,
        layout: pair.columnsLayout || "aligned",
        prose: !!pair.columnsProse,
        width: pair.columnsWidth || "100",
        align: pair.columnsAlign || "center",
        colImages: [...(pair.columnsImages || [])],
        frameless: !!pair.columnsFrameless,
        tinted: !!pair.columnsTinted,
        imageUrl: pair.imageUrl || "",
        imageAlt: pair.imageAlt || "",
        imageTitle: pair.imageTitle || "",
      });
    } else if (pair.isQuote) {
      blocks.push({
        type: "answer",
        text: wrapBlockAsQuote(pair.answer || ""),
        quote: true,
      });
    } else if (pair.isSubtitle) {
      blocks.push({
        type: "subtitle",
        text: pair.question || "",
        headingLevel: pair.headingLevel || 3,
      });
    } else {
      if (pair.question)
        blocks.push({
          type: "question",
          text: pair.question,
          headingLevel: pair.headingLevel || 3,
        });
      if (pair.answer) blocks.push({ type: "answer", text: pair.answer }); // HTML
    }
  }
  return blocks.length ? blocks : [{ type: "answer", text: "" }];
}

function parsePastedContent(plainText, html) {
  return blocksToQa(parseToBlocks(plainText, html));
}

let _idCounter = 0;
function genId() {
  return ++_idCounter;
}

// ── Auto-resize textarea hook ─────────────────────────────────────────────

function useAutoResize(ref) {
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.style.height = "auto";
    el.style.height = el.scrollHeight + "px";
  });
}

// ── Block type label & styles ─────────────────────────────────────────────

const BLOCK_STYLES = {
  question: {
    badge: "F",
    badgeClass: "bg-[#BD0E0D] text-white",
    rowClass: "bg-transparent border-transparent hover:bg-[#BD0E0D]/5",
    textClass: "font-bold text-gray-900 tracking-tight",
  },
  subtitle: {
    badge: "T",
    badgeClass: "bg-amber-500 text-white",
    rowClass: "bg-transparent border-transparent hover:bg-amber-500/5",
    textClass: "font-bold text-gray-900 tracking-tight",
  },
  answer: {
    badge: "A",
    badgeClass: "bg-gray-200 text-gray-600",
    rowClass: "bg-transparent border-transparent hover:bg-gray-100/60",
    textClass: "text-gray-700",
  },
  image: {
    badge: "IMG",
    badgeClass: "bg-blue-600 text-white text-[9px]",
    rowClass: "bg-blue-50/60 border-blue-100 hover:bg-blue-50",
    textClass: "text-blue-900",
  },
  list: {
    badge: "UL",
    badgeClass: "bg-green-600 text-white text-[9px]",
    rowClass: "bg-green-50/60 border-green-100 hover:bg-green-50",
    textClass: "text-green-900",
  },
  poem: {
    badge: "P",
    badgeClass: "bg-purple-600 text-white text-[9px]",
    rowClass: "bg-purple-50/60 border-purple-100 hover:bg-purple-50",
    textClass: "text-purple-900",
  },
  columns: {
    badge: "SP",
    badgeClass: "bg-teal-600 text-white text-[9px]",
    rowClass: "bg-teal-50/60 border-teal-100 hover:bg-teal-50",
    textClass: "text-teal-900",
  },
};

// ── Insert image line (thin divider with 📷 button) ──────────────────────

function InsertImageLine({ onInsert, uploading }) {
  return (
    <div className="group flex items-center gap-2 my-0.5 px-1 opacity-0 hover:opacity-100 focus-within:opacity-100 transition-opacity">
      <div className="flex-1 h-px bg-gray-200 group-hover:bg-gray-300 transition-colors" />
      <button
        type="button"
        onClick={onInsert}
        disabled={uploading}
        title="Bild hier einfügen"
        className="shrink-0 flex items-center gap-1 px-2 py-0.5 rounded text-[10px] font-bold text-gray-400 hover:text-blue-600 hover:bg-blue-50 border border-transparent hover:border-blue-200 transition-all disabled:opacity-40"
      >
        {uploading ? (
          <span className="w-3 h-3 border border-gray-300 border-t-blue-500 rounded-full animate-spin inline-block" />
        ) : (
          "📷"
        )}
      </button>
      <div className="flex-1 h-px bg-gray-200 group-hover:bg-gray-300 transition-colors" />
    </div>
  );
}

// ── Dark answer block (contenteditable + dark mini-toolbar) ──────────────

// Normalize Chrome's contentEditable output: replace bare <div> with <p>
function stripInlineColors(html) {
  if (!html || typeof window === "undefined") return html;
  const tmp = document.createElement("div");
  tmp.innerHTML = html;
  const MEDIA = new Set(["IMG", "FIGURE", "VIDEO", "IFRAME"]);
  tmp.querySelectorAll("*").forEach((el) => {
    if (!MEDIA.has(el.tagName)) {
      el.removeAttribute("style");
      el.removeAttribute("class");
    }
  });
  return tmp.innerHTML;
}

function normalizeAnswerHtml(html) {
  let out = html
    .replace(/<div>/gi, "<p>")
    .replace(/<\/div>/gi, "</p>");
  // El contenteditable del cuerpo se muestra en text-sm con caret-color
  // transparent; al pegar/insertar, el navegador cuela spans que capturan ese
  // estilo (font-size:0.875rem; caret-color:transparent) y se guardaban en el
  // contenido → en la web ese fragmento salía más chico. stripInlineColors solo
  // corre al CARGAR, no al guardar, así que se limpia también acá, en cada
  // resync/guardado. Se quitan sólo font-size y caret-color (se conserva el
  // resto del style, p. ej. el width de las imágenes inline).
  if (typeof window !== "undefined" && /font-size|caret-color/i.test(out)) {
    const tmp = document.createElement("div");
    tmp.innerHTML = out;
    tmp.querySelectorAll("[style]").forEach((el) => {
      const cleaned = (el.getAttribute("style") || "")
        .replace(/(?:^|;)\s*(?:font-size|caret-color)\s*:[^;]*/gi, "")
        .replace(/^;+|;+$/g, "")
        .replace(/;\s*;+/g, ";")
        .trim();
      if (cleaned) el.setAttribute("style", cleaned);
      else el.removeAttribute("style");
    });
    out = tmp.innerHTML;
  }
  // Al presionar Enter al final de un Zitat (blockquote), el navegador no
  // sale del formato solo: agrega un <p> vacío nuevo DENTRO del blockquote
  // en vez de uno normal afuera. Si la persona lo deja así (sin tipear nada
  // ahí, o sin volver a tocar el toggle ❝ para salir), queda un <blockquote>
  // vacío colgando — se ve como una barra roja sin texto debajo del Zitat.
  // Se limpia acá, en cada resync, en vez de intentar adivinar la tecla
  // exacta que hay que interceptar.
  if (typeof window !== "undefined" && out.includes("<blockquote")) {
    const tmp = document.createElement("div");
    tmp.innerHTML = out;
    tmp.querySelectorAll("blockquote").forEach((bq) => {
      Array.from(bq.children).forEach((p) => {
        // Un <p><img></p> (foto que fluye con el texto, ver insertInlineImageAt)
        // tiene textContent vacío igual que un párrafo realmente vacío — sin
        // este chequeo, la limpieza de arriba borraba la imagen apenas se
        // insertaba (el DOM en pantalla la seguía mostrando porque el resync
        // solo pisa el div cuando pierde el foco, pero el estado guardado ya
        // la había perdido, y por eso desaparecía en la Vorschau/al guardar).
        if (!p.textContent.trim() && !p.querySelector("img, figure, video, iframe"))
          p.remove();
      });
      if (!bq.textContent.trim() && !bq.querySelector("img, figure, video, iframe"))
        bq.remove();
    });
    out = tmp.innerHTML;
  }
  return out;
}

// Elimina <p> vacíos al inicio y final (residuo del extractContents al dividir
// bloques en Enter). Evita líneas en blanco espurias al principio del bloque nuevo.
function trimEmptyParagraphs(html) {
  if (!html) return "";
  return html
    .replace(/^(\s*<p>\s*(<br\s*\/?>)?\s*<\/p>\s*)+/i, "")
    .replace(/(\s*<p>\s*(<br\s*\/?>)?\s*<\/p>\s*)+$/i, "")
    .trim();
}

// ¿El último <p> de este HTML termina en fin de oración (. ! ? : ; …)? Si no,
// el párrafo sigue a mitad de frase — típico cuando una selección del PDF se
// corta justo en un salto de columna/página y hay que traer el resto en una
// segunda selección aparte.
function htmlEndsSentence(html) {
  if (typeof window === "undefined" || !html) return true;
  const tmp = document.createElement("div");
  tmp.innerHTML = html;
  const lastP = tmp.lastElementChild;
  const text = (lastP ? lastP.textContent : tmp.textContent) || "";
  const trimmed = text.trim();
  return trimmed === "" || /[.!?:;…]["'"»”')\]]?\s*$/.test(trimmed);
}

// Marca de "acá se unió el último lote pegado desde el PDF" — un span
// minúsculo insertado EN EL PUNTO EXACTO de la costura (fin del texto viejo /
// arranque del texto nuevo). Puramente de edición: SIEMPRE se saca antes de
// guardar (ver stripSeamMarks, usado en blocksToQa) y se reemplaza sola —
// solo existe una a la vez — al insertar el próximo lote.
// OJO: el estilo va por CSS de atributo (globals.css, `[data-pdf-seam="1"]`),
// NUNCA por `class`/`style` inline — stripInlineColors (más abajo) borra esos
// dos atributos de CUALQUIER elemento no-media cada vez que el value externo
// del bloque se resincroniza, así que una marca con solo `class` queda vacía
// e invisible apenas se inserta la siguiente.
// OJO 2: SIN contenteditable="false" a propósito. Un span no-editable es un
// bloque atómico para el navegador: Backspace/Delete justo al lado no borra
// caracteres, hay que borrar TODO el span primero — justo donde la persona
// más necesita corregir con el teclado normal (la costura). Al ser un span
// vacío común, un Backspace/Delete de más se lo come solo y el resto de la
// edición sigue igual que siempre.
const SEAM_MARK_HTML =
  '<span data-pdf-seam="1" title="Naht der letzten PDF-Einfügung"></span>';

function stripSeamMarks(html) {
  if (!html) return html;
  return html.replace(/<span[^>]*data-pdf-seam="1"[^>]*><\/span>/g, "");
}

// Mete la marca de costura justo al principio del contenido del primer <p>
// de un HTML nuevo — para el caso "se agrega como <p> aparte" (el párrafo
// anterior sí cerraba oración, así que no hace falta fusionar).
function markSeamAtStart(html) {
  if (!html) return html;
  const m = html.match(/^\s*<p[^>]*>/i);
  if (!m) return SEAM_MARK_HTML + html;
  return html.slice(0, m[0].length) + SEAM_MARK_HTML + html.slice(m[0].length);
}

// Fusiona dos fragmentos de answer uniendo el ÚLTIMO <p> del primero con el
// PRIMER <p> del segundo (como hace el backspace nativo entre párrafos), en vez
// de dejar dos <p> separados. Añade un espacio en la unión si hace falta.
// `markSeam`: solo true cuando la llama la inserción desde el PDF (no en el
// backspace/merge-up nativo del editor, donde una marca no tendría sentido).
function mergeAnswerHtml(prevHtml, addHtml, markSeam = false) {
  if (typeof window === "undefined") return (prevHtml || "") + (addHtml || "");
  const prev = document.createElement("div");
  prev.innerHTML = prevHtml || "";
  const add = document.createElement("div");
  add.innerHTML = addHtml || "";
  const lastPrev = prev.lastElementChild;
  const firstAdd = add.firstElementChild;
  if (
    lastPrev &&
    firstAdd &&
    lastPrev.tagName === "P" &&
    firstAdd.tagName === "P"
  ) {
    const needSpace =
      /\S$/.test(lastPrev.textContent || "") &&
      /^\S/.test(firstAdd.textContent || "");
    if (needSpace) lastPrev.appendChild(document.createTextNode(" "));
    if (markSeam) {
      const tmpMark = document.createElement("div");
      tmpMark.innerHTML = SEAM_MARK_HTML;
      lastPrev.appendChild(tmpMark.firstChild);
    }
    while (firstAdd.firstChild) lastPrev.appendChild(firstAdd.firstChild);
    firstAdd.remove();
  }
  while (add.firstChild) prev.appendChild(add.firstChild);
  return prev.innerHTML;
}

// Une el párrafo `p` al final de su hermano anterior (Backspace al inicio de
// `p`), a mano en vez de dejarlo al navegador. Chrome, al fusionar párrafos,
// trata cada <br> como un fin de párrafo: sube solo la PRIMERA línea de `p`
// y deja el resto como párrafo aparte — si `p` tenía un Shift+Enter ya
// corregido, ese salto "vuelve" a ser un párrafo (el arreglo de más abajo se
// deshace al arreglar uno de más arriba). Acá se mueve el contenido completo.
// Agrega un espacio en la unión si hace falta y deja el caret DESPUÉS de él:
// así un Shift+Enter ahí no arranca la línea nueva con un &nbsp;.
// Devuelve true si fusionó (el llamador hace preventDefault + onChange).
function mergeParagraphIntoPrevious(p) {
  const prev = p?.previousElementSibling;
  if (!prev || prev.tagName !== "P" || p.tagName !== "P") return false;
  // <br> final = relleno de párrafo vacío (o salto al final, invisible): se
  // quita para que no aparezca un salto en la unión.
  if (prev.lastChild?.nodeName === "BR") prev.lastChild.remove();
  const pIsBlank =
    !p.textContent.trim() && !p.querySelector("img, figure, video, iframe");
  const needSpace =
    !pIsBlank && /\S$/.test(prev.textContent) && /^\S/.test(p.textContent);
  const anchor = document.createTextNode(needSpace ? " " : "");
  prev.appendChild(anchor);
  if (!pIsBlank) while (p.firstChild) prev.appendChild(p.firstChild);
  p.remove();
  const sel = window.getSelection();
  const r = document.createRange();
  r.setStart(anchor, anchor.length);
  r.collapse(true);
  sel.removeAllRanges();
  sel.addRange(r);
  return true;
}

// Backspace/Delete en el BORDE de un Kasten (<blockquote>): Chrome fusiona
// por su cuenta la primera línea del Kasten con el párrafo de arriba (o el
// párrafo de abajo con la última línea del Kasten) — saca texto del recuadro
// y lo pega pegado al de afuera, sin espacio ("Absatz.Kasten Zeile…"). Y el
// merge entre bloques (onMergeUp) metía un Kasten-bloque entero dentro del
// Fließtext de arriba. Ninguno de los dos es nunca lo que se quiere: el
// Kasten se deshace con el botón ❝, no con el teclado. Devuelve:
// - "block": la tecla no hace nada (preventDefault).
// - "removeBlank": la línea vacía del borde del Kasten ya se sacó acá (el
//   llamador hace preventDefault + onChange).
// - null: nada que ver con un Kasten, sigue la lógica normal.
function kastenBoundaryAction(root, key) {
  const sel = window.getSelection();
  if (!sel || sel.rangeCount === 0 || !sel.isCollapsed) return null;
  const range = sel.getRangeAt(0);
  const node = range.startContainer;
  const el = node.nodeType === 3 ? node.parentElement : node;
  if (!el || !root.contains(el)) return null;
  const line = el.closest("p") || el.closest("blockquote");
  if (!line || !root.contains(line) || line === root) return null;
  const bq = line.tagName === "BLOCKQUOTE" ? line : line.closest("blockquote");
  const inBq = !!bq && root.contains(bq);
  const blank =
    !line.textContent.trim() && !line.querySelector("img, figure, video, iframe");
  const edge = document.createRange();
  edge.selectNodeContents(line);
  if (key === "Backspace") edge.setEnd(node, range.startOffset);
  else edge.setStart(node, range.startOffset);
  const atEdge =
    !edge.toString().replace(/\s+/g, "") &&
    !edge.cloneContents().querySelector?.("img, br");
  if (!atEdge) return null;

  if (key === "Backspace") {
    // Primera línea del Kasten.
    const firstOfKasten =
      inBq && (line === bq || bq.firstElementChild === line);
    if (firstOfKasten) {
      if (blank && line !== bq && line.nextElementSibling) {
        const next = line.nextElementSibling;
        line.remove();
        const r = document.createRange();
        r.selectNodeContents(next);
        r.collapse(true);
        sel.removeAllRanges();
        sel.addRange(r);
        return "removeBlank";
      }
      return "block";
    }
    // Primer párrafo justo DESPUÉS de un Kasten.
    if (!inBq && line.previousElementSibling?.tagName === "BLOCKQUOTE")
      return blank ? null : "block";
    return null;
  }
  // Delete: última línea del Kasten, o párrafo justo ANTES de uno.
  const lastOfKasten = inBq && (line === bq || bq.lastElementChild === line);
  if (lastOfKasten && bq.nextElementSibling) return "block";
  if (!inBq && line.nextElementSibling?.tagName === "BLOCKQUOTE")
    return blank ? null : "block";
  return null;
}

// Coloca el caret en un offset de texto plano dentro de un contenteditable.
function setCaretAtTextOffset(root, offset) {
  const sel = window.getSelection();
  if (!sel) return;
  const walker = document.createTreeWalker(root, NodeFilter.SHOW_TEXT);
  let remaining = offset;
  let node;
  while ((node = walker.nextNode())) {
    const len = node.textContent.length;
    if (remaining <= len) {
      const r = document.createRange();
      r.setStart(node, remaining);
      r.collapse(true);
      sel.removeAllRanges();
      sel.addRange(r);
      return;
    }
    remaining -= len;
  }
  const r = document.createRange();
  r.selectNodeContents(root);
  r.collapse(false);
  sel.removeAllRanges();
  sel.addRange(r);
}

// Barra de herramientas del margen izquierdo. SIEMPRE visible y siempre con los
// mismos botones, con el nombre escrito: antes aparecía recién al entrar en un
// párrafo y quien no lo sabía creía que las herramientas ya no estaban. Lo que
// no se puede usar en ese lugar se ve gris. `actions`: { bold, italic, link,
// dossier, quote, image } → { onMouseDown, onClick?, disabled? }.
const FORMAT_TOOLS = [
  { key: "bold", icon: "B", label: "Fett", cls: "font-black" },
  { key: "italic", icon: "I", label: "Kursiv", cls: "italic font-serif" },
  { key: "link", icon: "🔗", label: "Link" },
  { key: "dossier", icon: "📕", label: "Dossier" },
  { key: "quote", icon: "❝", label: "Kasten" },
  { key: "image", icon: "🖼️", label: "Bild" },
];
function FormatBar({ actions = {}, hint }) {
  return (
    <div className="flex w-full flex-col items-center gap-0.5 rounded-lg border border-gray-200 bg-white p-1 shadow-sm">
      {FORMAT_TOOLS.map(({ key, icon, label, cls = "" }) => {
        const action = actions[key];
        const off = !action || action.disabled;
        return (
          <button
            key={key}
            type="button"
            tabIndex={-1}
            aria-disabled={off}
            title={off && hint ? `${label} – ${hint}` : label}
            // Sin preventDefault el click se llevaría el foco del texto.
            onMouseDown={(e) => {
              e.preventDefault();
              if (!off) action.onMouseDown?.(e);
            }}
            onClick={(e) => {
              if (!off) action.onClick?.(e);
            }}
            className={`flex w-full flex-col items-center justify-center rounded py-1 leading-none transition-colors ${
              off
                ? "cursor-default text-gray-500 opacity-40 grayscale"
                : "text-gray-800 hover:bg-gray-100"
            }`}
          >
            <span className={`flex h-5 items-center text-base ${cls}`}>{icon}</span>
            <span className="mt-0.5 text-[11px] group-data-[compact=true]/bar:hidden">
              {label}
            </span>
          </button>
        );
      })}
    </div>
  );
}

// Una columna del bloque "Spalten": contenteditable con HTML restringido
// (sanitizeColHtml). Enter = salto de línea (<br>), no párrafo — dos Enter =
// línea en blanco = estrofa nueva. Negrita/cursiva con la barra flotante del
// margen (mismo marginSlot que el Fließtext) o, sin margen, con la barrita
// de arriba de la columna.
function ColumnEditor({ value, onChange, onFocusCol, onEscape, marginSlot, placeholder, highlighted, editorRef }) {
  const ref = useRef(null);
  const [focused, setFocused] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el || document.activeElement === el) return;
    const next = sanitizeColHtml(value || "");
    if (el.innerHTML !== next) el.innerHTML = next;
  }, [value]);
  const emit = () => onChange(sanitizeColHtml(ref.current?.innerHTML || ""));
  const exec = (cmd) => {
    if (document.activeElement !== ref.current) ref.current?.focus();
    document.execCommand("styleWithCSS", false, false);
    document.execCommand(cmd, false, null);
    emit();
  };
  // Links (mismos botones que en el Fließtext). El rango se guarda antes de
  // abrir el aviso o la lista de dossiers, que se llevan el foco.
  const savedRangeRef = useRef(null);
  const [showDossier, setShowDossier] = useState(false);
  const [editions, setEditions] = useState([]);
  const [loadingEditions, setLoadingEditions] = useState(false);
  const saveSelection = () => {
    const sel = window.getSelection();
    savedRangeRef.current =
      sel?.rangeCount > 0 && ref.current?.contains(sel.anchorNode)
        ? sel.getRangeAt(0).cloneRange()
        : null;
  };
  // Con texto marcado, lo convierte en link; sin marcar, inserta `label`.
  const applyLink = (href, label) => {
    ref.current?.focus();
    const sel = window.getSelection();
    if (savedRangeRef.current) {
      sel.removeAllRanges();
      sel.addRange(savedRangeRef.current);
    }
    if (sel.isCollapsed)
      document.execCommand(
        "insertHTML",
        false,
        `${colLinkTag(href)}${escapeHtml(label)}</a>`,
      );
    else document.execCommand("createLink", false, href);
    emit();
  };
  const handleLink = (e) => {
    e.preventDefault();
    saveSelection();
    const url = prompt("URL eingeben:")?.trim();
    if (!url) return;
    applyLink(COL_LINK.test(url) ? url : `https://${url}`, url);
  };
  const handleDossierClick = async (e) => {
    e.preventDefault();
    saveSelection();
    setShowDossier(true);
    if (editions.length > 0) return;
    setLoadingEditions(true);
    try {
      const res = await fetch("/api/editions");
      const data = await res.json();
      setEditions(data.sort((a, b) => b.number - a.number));
    } catch {}
    setLoadingEditions(false);
  };
  const btn =
    "w-6 h-6 flex items-center justify-center rounded text-xs text-gray-500 hover:text-gray-900 hover:bg-gray-100 transition-colors";
  // Solo en pantallas angostas (sin margen): arriba de la columna.
  const toolbar = (
    <div className="inline-flex w-fit items-center gap-0.5 px-1.5 py-1 bg-white border border-gray-200 rounded-lg shadow-sm">
      <button
        type="button"
        onMouseDown={(e) => {
          e.preventDefault();
          exec("bold");
        }}
        className={`${btn} font-black`}
        title="Fett"
      >
        B
      </button>
      <button
        type="button"
        onMouseDown={(e) => {
          e.preventDefault();
          exec("italic");
        }}
        className={`${btn} italic`}
        title="Kursiv"
      >
        I
      </button>
      <button type="button" onMouseDown={handleLink} className={btn} title="Link">
        🔗
      </button>
      <button
        type="button"
        onMouseDown={handleDossierClick}
        className={btn}
        title="ila Dossier"
      >
        📕
      </button>
    </div>
  );
  return (
    <div className="min-w-0 flex flex-col gap-1">
      {focused && marginSlot
        ? createPortal(
            <FormatBar
              hint="in Spalten nicht möglich"
              actions={{
                bold: { onMouseDown: () => exec("bold") },
                italic: { onMouseDown: () => exec("italic") },
                link: { onMouseDown: handleLink },
                dossier: { onMouseDown: handleDossierClick },
              }}
            />,
            marginSlot,
          )
        : null}
      {focused && <div className="lg:hidden">{toolbar}</div>}
      <div
        ref={(el) => {
          ref.current = el;
          if (editorRef) editorRef(el);
        }}
        contentEditable
        suppressContentEditableWarning
        data-placeholder={placeholder}
        onFocus={() => {
          setFocused(true);
          onFocusCol?.();
        }}
        onBlur={() => setFocused(false)}
        onInput={emit}
        onKeyDown={(e) => {
          if (e.key === "Enter" && !e.isComposing) {
            e.preventDefault();
            document.execCommand("insertLineBreak");
            emit();
          }
          // Esc = salir del modo columna (stopPropagation: en Artikel aus PDF
          // Esc también cierra el Vollbild, eso no tiene que pasar acá).
          if (e.key === "Escape" && onEscape) {
            e.preventDefault();
            e.stopPropagation();
            onEscape();
          }
        }}
        onPaste={(e) => {
          e.preventDefault();
          document.execCommand("insertText", false, e.clipboardData.getData("text/plain"));
        }}
        className={`min-h-[80px] w-full bg-white/70 text-teal-950 text-sm outline-none leading-relaxed rounded border px-2 py-1.5 caret-[#BD0E0D] transition-colors empty:before:content-[attr(data-placeholder)] empty:before:text-teal-300 [&_a]:text-blue-600 [&_a]:underline ${
          highlighted ? "border-teal-500 ring-2 ring-teal-200" : "border-teal-100"
        }`}
        style={{ caretColor: "#BD0E0D" }}
      />
      {showDossier && (
        <DossierModal
          editions={editions}
          loading={loadingEditions}
          onSelect={(edition) => {
            setShowDossier(false);
            applyLink(`/editions/${edition.id}`, `ila ${edition.number}`);
          }}
          onClose={() => setShowDossier(false)}
        />
      )}
    </div>
  );
}

function DarkAnswerBlock({
  value,
  onChange,
  onDelete,
  onRef,
  onSplit,
  onMergeUp,
  marginSlot,
  isActive,
  // Imágenes ya recortadas del PDF / subidas y aún sin guardar (mismas que el
  // selector entre bloques). Si hay, el botón 🖼️ de la barra del párrafo las
  // ofrece antes de ir al selector de archivos. { id, url, title, alt }[]
  availableImages = [],
  onInsertAvailable,
}) {
  const divRef = useRef(null);
  const wrapRef = useRef(null);
  const [inlinePickerOpen, setInlinePickerOpen] = useState(false);
  const mountedRef = useRef(false);
  const savedRangeRef = useRef(null);
  const [showDossier, setShowDossier] = useState(false);
  const [editions, setEditions] = useState([]);
  const [loadingEditions, setLoadingEditions] = useState(false);
  // Caret personalizado (más grueso que el nativo). Posición relativa al wrapper.
  const [caret, setCaret] = useState(null);
  // Imagen que fluye con el texto DENTRO del propio párrafo (a diferencia del
  // bloque "image" de siempre, que es un bloque aparte entre párrafos) — para
  // que quepa una foto flotando dentro de un Kasten, tiene que vivir en el
  // mismo HTML que el texto del bloque, no al lado.
  const inlineImageInputRef = useRef(null);
  const [uploadingInline, setUploadingInline] = useState(false);
  // Popover de tamaño/alineación al hacer click en una imagen ya insertada.
  const [imgPopover, setImgPopover] = useState(null);
  // "✓ gespeichert" transitorio en el popover — cada cambio (título, alt,
  // tamaño, posición) ya queda aplicado al estado del bloque al toque, pero
  // eso no se ve a simple vista; este flash confirma que sí se guardó.
  const [imgSavedFlash, setImgSavedFlash] = useState(false);
  const imgSavedTimerRef = useRef(null);
  const flashImgSaved = () => {
    setImgSavedFlash(true);
    clearTimeout(imgSavedTimerRef.current);
    imgSavedTimerRef.current = setTimeout(() => setImgSavedFlash(false), 1100);
  };
  useEffect(() => () => clearTimeout(imgSavedTimerRef.current), []);
  // Alt-Text/Title son borrador local: NO se aplican letra por letra (eso
  // guardaba a medio escribir, sin control) — recién se escriben al <img> al
  // tocar "💾 Guardar" en el popover.
  const [imgAltDraft, setImgAltDraft] = useState("");
  const [imgTitleDraft, setImgTitleDraft] = useState("");

  const updateCaret = () => {
    const div = divRef.current;
    const wrap = wrapRef.current;
    if (!div || !wrap || document.activeElement !== div) {
      setCaret(null);
      return;
    }
    const sel = window.getSelection();
    if (!sel || sel.rangeCount === 0 || !sel.isCollapsed) {
      setCaret(null);
      return;
    }
    const range = sel.getRangeAt(0);
    if (!div.contains(range.startContainer)) {
      setCaret(null);
      return;
    }
    let rect = range.getBoundingClientRect();
    if (!rect || (rect.width === 0 && rect.height === 0)) {
      const rects = range.getClientRects();
      if (rects.length) rect = rects[0];
    }
    if (!rect || (rect.height === 0 && rect.top === 0)) {
      const node =
        range.startContainer.nodeType === 1
          ? range.startContainer
          : range.startContainer.parentElement;
      if (node) rect = node.getBoundingClientRect();
    }
    if (!rect) {
      setCaret(null);
      return;
    }
    const wrapRect = wrap.getBoundingClientRect();
    const lh = parseFloat(getComputedStyle(div).lineHeight);
    setCaret({
      left: rect.left - wrapRect.left,
      top: rect.top - wrapRect.top,
      height: rect.height || (Number.isFinite(lh) ? lh : 18),
    });
  };

  useEffect(() => {
    const handler = () => updateCaret();
    document.addEventListener("selectionchange", handler);
    window.addEventListener("resize", handler);
    return () => {
      document.removeEventListener("selectionchange", handler);
      window.removeEventListener("resize", handler);
    };
  }, []);

  useEffect(() => {
    if (!mountedRef.current && divRef.current) {
      mountedRef.current = true;
      const html = stripInlineColors(value || "");
      const hasBlock = /<(p|div|ul|ol)\b/i.test(html);
      divRef.current.innerHTML = html && !hasBlock ? `<p>${html}</p>` : html;
    }
  }, []);

  // Sync external value changes (e.g. merge from sibling block)
  // Solo si el HTML realmente cambió: casi siempre `value` es el eco de lo que
  // este mismo bloque acaba de emitir (p. ej. al tocar el tamaño de una imagen
  // desde el popover, con el foco fuera del contentEditable). Reescribir el
  // innerHTML igual reemplazaba el <img> por uno nuevo y el popover quedaba
  // apuntando al viejo, ya fuera del DOM — los controles "no hacían nada"
  // hasta recargar el artículo.
  useEffect(() => {
    if (divRef.current && document.activeElement !== divRef.current) {
      const html = stripInlineColors(value || "");
      const hasBlock = /<(p|div|ul|ol)\b/i.test(html);
      const next = html && !hasBlock ? `<p>${html}</p>` : html;
      if (divRef.current.innerHTML !== next) divRef.current.innerHTML = next;
    }
  }, [value]);

  const saveSelection = () => {
    const sel = window.getSelection();
    if (sel?.rangeCount > 0)
      savedRangeRef.current = sel.getRangeAt(0).cloneRange();
  };

  const restoreSelection = () => {
    const sel = window.getSelection();
    if (sel && savedRangeRef.current) {
      sel.removeAllRanges();
      sel.addRange(savedRangeRef.current);
      return true;
    }
    return false;
  };

  const exec = (cmd, arg = null) => {
    // Preferir la selección viva (preservada por el mousedown+preventDefault del
    // botón). Solo restaurar un rango guardado si NO hay selección dentro del div,
    // para no pisar lo que el usuario tiene seleccionado con un rango viejo de un
    // link/dossier previo. Además styleWithCSS=false fuerza que bold/italic usen
    // <b>/<i> (toggleables) en vez de <span style> que luego no se puede quitar.
    const sel = window.getSelection();
    const liveInDiv =
      sel && sel.rangeCount > 0 && divRef.current?.contains(sel.anchorNode);
    if (!liveInDiv && !restoreSelection()) divRef.current?.focus();
    document.execCommand("styleWithCSS", false, false);
    document.execCommand(cmd, false, arg);
    onChange(normalizeAnswerHtml(divRef.current.innerHTML));
  };

  const handleLink = (e) => {
    e.preventDefault();
    saveSelection();
    const url = prompt("URL eingeben:");
    if (!url) return;
    const full = url.startsWith("http") ? url : `https://${url}`;
    restoreSelection();
    document.execCommand("createLink", false, full);
    divRef.current.querySelectorAll("a:not(.ila-dossier)").forEach((a) => {
      a.setAttribute("target", "_blank");
      a.setAttribute("rel", "noopener noreferrer");
    });
    onChange(normalizeAnswerHtml(divRef.current.innerHTML));
  };

  // "Kasten"/Zitat del impreso: un párrafo destacado dentro del cuerpo, NO un
  // título — antes se marcaba como Zwischentitel (Fett+grande) y en el sitio
  // quedaba con la misma jerarquía visual que un h3 real. Envuelve el párrafo
  // activo en <blockquote> (toggle: si ya es blockquote, vuelve a <p>) — se
  // queda dentro del mismo bloque "answer", el estilo de caja lo pone
  // `.article-content blockquote` en globals.css. Un tag real (no una clase)
  // sobrevive a stripInlineColors, que borra class/style en cada resync.
  const toggleQuote = () => {
    const sel = window.getSelection();
    const liveInDiv =
      sel && sel.rangeCount > 0 && divRef.current?.contains(sel.anchorNode);
    if (!liveInDiv && !restoreSelection()) divRef.current?.focus();
    const activeSel = window.getSelection();
    const anchor = activeSel?.anchorNode;
    const anchorEl = anchor
      ? anchor.nodeType === 3
        ? anchor.parentElement
        : anchor
      : null;
    const isQuote = !!anchorEl?.closest("blockquote");
    document.execCommand("formatBlock", false, isQuote ? "<p>" : "<blockquote>");
    onChange(normalizeAnswerHtml(divRef.current.innerHTML));
  };

  // Inserta la imagen ya subida como su propio <p> en el caret — mismo shape
  // que produce el bloque "image" de siempre (<p><img style="width:X%"
  // data-align="left|right"></p>), así wrapInlineImagesWithCaption la detecta
  // y la flota igual. La diferencia es que vive DENTRO del HTML de este
  // bloque (no como bloque aparte), así puede quedar adentro de un Kasten.
  // Abre el popover de edición (tamaño/alineación/alt/title) para un <img> ya
  // en el DOM — mismo cálculo de posición que el click manual, factorizado
  // para poder abrirlo también automáticamente apenas se inserta la imagen.
  const openImgPopoverFor = (img) => {
    if (!img || !wrapRef.current) return;
    const wrapRect = wrapRef.current.getBoundingClientRect();
    const imgRect = img.getBoundingClientRect();
    setImgPopover({
      el: img,
      // Posición entre las imágenes del bloque: si el DOM se re-sincroniza
      // y el <img> original queda desconectado, se reubica el vivo por índice.
      index: Array.from(divRef.current?.querySelectorAll("img") || []).indexOf(img),
      left: imgRect.left - wrapRect.left,
      top: imgRect.bottom - wrapRect.top + 6,
    });
    setImgAltDraft(img.alt || "");
    setImgTitleDraft(img.title || "");
  };

  // <img> que está editando el popover, siempre el que está en pantalla.
  const getPopoverImg = () => {
    const div = divRef.current;
    if (!div || !imgPopover) return null;
    if (imgPopover.el?.isConnected && div.contains(imgPopover.el)) return imgPopover.el;
    return imgPopover.index >= 0 ? div.querySelectorAll("img")[imgPopover.index] || null : null;
  };

  const insertInlineImageAt = (url, { alt = "", title = "" } = {}) => {
    const div = divRef.current;
    if (!div) return;
    const sel = window.getSelection();
    const liveInDiv = sel && sel.rangeCount > 0 && div.contains(sel.anchorNode);
    if (!liveInDiv && !restoreSelection()) {
      // Ni selección viva ni guardada (típico si el picker de archivos se
      // llevó el foco entre el click y la subida) — en vez de que
      // insertHTML no haga nada en silencio, se arma un caret propio al
      // final del bloque.
      div.focus();
      const range = document.createRange();
      range.selectNodeContents(div);
      range.collapse(false);
      const sel2 = window.getSelection();
      sel2.removeAllRanges();
      sel2.addRange(range);
    }
    document.execCommand(
      "insertHTML",
      false,
      `<p><img src="${url}" alt="" style="width:25%" data-align="right" /></p>`,
    );
    onChange(normalizeAnswerHtml(div.innerHTML));
    // Abrir el popover en el momento, para no depender de que la persona
    // "descubra" que hay que volver a hacer click en la imagen para elegir
    // tamaño/posición/alt — se pregunta ahí mismo, apenas se inserta.
    const inserted = div.querySelector(`img[src="${CSS.escape(url)}"]`);
    if (inserted) {
      // Bildunterschrift/Alt ya cargados en el recorte: se traen tal cual.
      if (alt) inserted.alt = alt;
      if (title) inserted.title = title;
      if (alt || title) onChange(normalizeAnswerHtml(div.innerHTML));
      openImgPopoverFor(inserted);
    }
  };

  // 🖼️ de la barra: con recortes disponibles abre el selector; si no, el
  // selector de archivos de siempre.
  const handleInlineImageButton = () => {
    if (availableImages.length > 0 && onInsertAvailable) setInlinePickerOpen(true);
    else inlineImageInputRef.current?.click();
  };

  // Recorte elegido: el padre lo sube/persiste y devuelve la URL final
  // (mismo contrato que el selector entre bloques) → se inserta en el caret.
  const pickAvailableInline = async (img) => {
    setUploadingInline(true);
    try {
      const url = await onInsertAvailable(img.id);
      if (url) insertInlineImageAt(url, { alt: img.alt, title: img.title });
    } catch (err) {
      console.error("Inline available image error:", err);
    } finally {
      setUploadingInline(false);
      setInlinePickerOpen(false);
    }
  };

  const handleInlineImageFile = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    saveSelection();
    setUploadingInline(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (data.url) insertInlineImageAt(data.url);
      else console.error("Inline image upload: sin URL en la respuesta", data);
    } catch (err) {
      console.error("Inline image upload error:", err);
    } finally {
      setUploadingInline(false);
    }
  };

  // Click en una imagen ya insertada → mismo popover, para volver a editarla.
  const handleContentClick = (e) => {
    updateCaret();
    const img = e.target.closest?.("img");
    if (!img || !divRef.current?.contains(img)) {
      setImgPopover(null);
      return;
    }
    openImgPopoverFor(img);
  };

  const applyImgStyle = (widthPct) => {
    const img = getPopoverImg();
    if (!img) return;
    img.style.width = `${widthPct}%`;
    onChange(normalizeAnswerHtml(divRef.current.innerHTML));
    setImgPopover((p) => (p ? { ...p } : p));
    flashImgSaved();
  };

  const applyImgAlign = (align) => {
    const img = getPopoverImg();
    if (!img) return;
    if (align === "center") img.removeAttribute("data-align");
    else img.setAttribute("data-align", align);
    onChange(normalizeAnswerHtml(divRef.current.innerHTML));
    setImgPopover((p) => (p ? { ...p } : p));
    flashImgSaved();
  };

  // "Ecke": además de la alineación, manda el <p> de la imagen al principio
  // del contenedor (blockquote u otro) — combinado con izquierda/derecha da
  // el efecto de foto anclada arriba a la izquierda/derecha, como en la
  // maqueta impresa original, sin importar dónde estaba el caret al insertar.
  const moveImgToCorner = (align) => {
    const img = getPopoverImg();
    if (!img) return;
    const p = img.closest("p");
    const container = p?.parentElement;
    if (!p || !container) return;
    if (container.firstChild !== p) container.insertBefore(p, container.firstChild);
    img.setAttribute("data-align", align);
    onChange(normalizeAnswerHtml(divRef.current.innerHTML));
    flashImgSaved();
    // Reposicionar el popover: la imagen se movió de lugar en la pantalla.
    requestAnimationFrame(() => openImgPopoverFor(img));
  };

  // Aplica Alt-Text/Title recién al tocar "💾 Guardar" — no letra por letra
  // (eso guardaba texto a medio escribir sin ningún control).
  const saveImgTextFields = () => {
    const img = getPopoverImg();
    if (!img) return;
    img.alt = imgAltDraft;
    if (imgTitleDraft) img.title = imgTitleDraft;
    else img.removeAttribute("title");
    onChange(normalizeAnswerHtml(divRef.current.innerHTML));
    setImgPopover((p) => (p ? { ...p } : p));
    flashImgSaved();
  };

  const removeImgFromPopover = () => {
    const img = getPopoverImg();
    if (!img) return;
    const p = img.closest("p");
    (p && p.children.length === 1 ? p : img).remove();
    onChange(normalizeAnswerHtml(divRef.current.innerHTML));
    setImgPopover(null);
  };

  const handleDossierClick = async (e) => {
    e.preventDefault();
    saveSelection();
    if (editions.length === 0) {
      setLoadingEditions(true);
      try {
        const res = await fetch("/api/editions");
        const data = await res.json();
        setEditions(data.sort((a, b) => b.number - a.number));
      } catch {}
      setLoadingEditions(false);
    }
    setShowDossier(true);
  };

  const handleDossierSelect = (edition) => {
    setShowDossier(false);
    restoreSelection() || divRef.current?.focus();
    const sel = window.getSelection();
    const hasSelection = sel?.rangeCount > 0 && !sel.isCollapsed;
    const href = `/editions/${edition.id}`;
    if (hasSelection) {
      document.execCommand("createLink", false, href);
      divRef.current
        .querySelectorAll(`a[href="${href}"]`)
        .forEach((a) => a.classList.add("ila-dossier"));
    } else {
      document.execCommand(
        "insertHTML",
        false,
        `<a href="${href}" class="ila-dossier">ila ${edition.number}</a>`,
      );
    }
    onChange(normalizeAnswerHtml(divRef.current.innerHTML));
  };

  const btnCls =
    "w-6 h-6 flex items-center justify-center rounded text-xs text-gray-400 hover:text-gray-900 hover:bg-gray-100 transition-colors";

  // Solo en pantallas angostas (sin margen para FormatBar): chip arriba del bloque.
  const toolbarButtons = (
    <div className="inline-flex w-fit items-center gap-0.5 px-1.5 py-1 mb-1 bg-white border border-gray-200 rounded-lg shadow-sm opacity-0 group-focus-within/answer:opacity-100 group-hover/answer:opacity-100 transition-opacity">
      <button
        type="button"
        onMouseDown={(e) => {
          e.preventDefault();
          exec("bold");
        }}
        className={`${btnCls} font-black`}
        title="Fett"
      >
        B
      </button>
      <button
        type="button"
        onMouseDown={(e) => {
          e.preventDefault();
          exec("italic");
        }}
        className={`${btnCls} italic`}
        title="Kursiv"
      >
        I
      </button>
      <span className="w-px h-3.5 bg-gray-200 mx-0.5" />
      <button
        type="button"
        onMouseDown={handleLink}
        className={btnCls}
        title="Link"
      >
        🔗
      </button>
      <button
        type="button"
        onMouseDown={handleDossierClick}
        className={btnCls}
        title="ila Dossier"
      >
        📕
      </button>
      <button
        type="button"
        onMouseDown={(e) => {
          e.preventDefault();
          toggleQuote();
        }}
        className={btnCls}
        title="Zitat / Kasten (kein Zwischentitel)"
      >
        ❝
      </button>
      <button
        type="button"
        onMouseDown={(e) => {
          e.preventDefault();
          saveSelection();
        }}
        onClick={handleInlineImageButton}
        disabled={uploadingInline}
        className={`${btnCls} disabled:opacity-40`}
        title="Bild einfügen (fließt mit dem Text, auch im Kasten)"
      >
        {uploadingInline ? "…" : "🖼️"}
      </button>
    </div>
  );

  return (
    <div className="flex-1 flex flex-col gap-1.5 min-w-0 group/answer">
      {/* Toolbar del párrafo activo: en desktop vive en el margen izquierdo
          del panel (portal a marginSlot, siempre centrada verticalmente, no
          hace falta volver a scrollear hasta ella). Por debajo del breakpoint
          lg no hay margen para eso — se usa el chip inline de siempre
          (aparece con hover/focus, arriba del bloque). */}
      {isActive && marginSlot
        ? createPortal(
            <FormatBar
              actions={{
                bold: { onMouseDown: () => exec("bold") },
                italic: { onMouseDown: () => exec("italic") },
                link: { onMouseDown: handleLink },
                dossier: { onMouseDown: handleDossierClick },
                quote: { onMouseDown: () => toggleQuote() },
                image: {
                  onMouseDown: () => saveSelection(),
                  onClick: handleInlineImageButton,
                  disabled: uploadingInline,
                },
              }}
            />,
            marginSlot,
          )
        : null}
      <div className="lg:hidden">{toolbarButtons}</div>
      {/* Contenteditable */}
      <div ref={wrapRef} className="relative">
      <div
        ref={(el) => {
          divRef.current = el;
          if (onRef) onRef(el);
        }}
        contentEditable
        suppressContentEditableWarning
        onInput={() => {
          onChange(normalizeAnswerHtml(divRef.current.innerHTML));
          updateCaret();
        }}
        onFocus={updateCaret}
        onKeyUp={updateCaret}
        onClick={handleContentClick}
        onBlur={(e) => {
          // Si el foco se va al popover de la imagen (inputs de alt/title,
          // botones de tamaño/alineación) no hay que cerrar nada — son parte
          // de la misma interacción, solo viven fuera del contentEditable.
          if (wrapRef.current?.contains(e.relatedTarget)) return;
          setCaret(null);
          setImgPopover(null);
          const el = divRef.current;
          setTimeout(() => {
            if (el && !el.isConnected) return; // element was removed from DOM
            if (el && !el.textContent.trim()) onDelete();
          }, 150);
        }}
        onPaste={(e) => {
          e.preventDefault();
          document.execCommand(
            "insertText",
            false,
            e.clipboardData.getData("text/plain"),
          );
        }}
        onKeyDown={(e) => {
          // Borde de un Kasten: nunca mezclar su texto con el de afuera (ver
          // kastenBoundaryAction). Va antes que todo lo demás — incluido el
          // merge entre bloques, que si no metía el Kasten entero arriba.
          if (
            (e.key === "Backspace" || e.key === "Delete") &&
            !e.shiftKey &&
            !e.altKey &&
            !e.metaKey &&
            !e.ctrlKey &&
            divRef.current.textContent.trim()
          ) {
            const action = kastenBoundaryAction(divRef.current, e.key);
            if (action) {
              e.preventDefault();
              if (action === "removeBlank")
                onChange(normalizeAnswerHtml(divRef.current.innerHTML));
              updateCaret();
              return;
            }
          }
          if (e.key === "Backspace") {
            if (!divRef.current.textContent.trim()) {
              e.preventDefault();
              onDelete();
            } else if (onMergeUp) {
              // If cursor is at the very start, merge into previous block
              const sel = window.getSelection();
              if (sel && sel.rangeCount > 0 && sel.isCollapsed) {
                const range = sel.getRangeAt(0);
                // Cursor "al inicio del bloque": todo lo que hay entre el comienzo
                // del div y el caret es solo espacios/saltos (tolerante al espacio
                // residual que puede dejar un split y al caret invisible).
                const testRange = document.createRange();
                testRange.setStart(divRef.current, 0);
                testRange.setEnd(range.startContainer, range.startOffset);
                if (!testRange.toString().replace(/\s+/g, "")) {
                  e.preventDefault();
                  onMergeUp(normalizeAnswerHtml(divRef.current.innerHTML));
                  return;
                }
              }
            }
          }
          // Backspace al inicio de un párrafo / Delete al final de uno, DENTRO
          // del bloque: fusión propia (ver mergeParagraphIntoPrevious) en vez
          // de la nativa, que parte el párrafo en su primer <br>.
          if (
            (e.key === "Backspace" || e.key === "Delete") &&
            !e.shiftKey &&
            !e.altKey &&
            !e.metaKey &&
            !e.ctrlKey
          ) {
            const sel = window.getSelection();
            if (sel && sel.rangeCount > 0 && sel.isCollapsed) {
              const range = sel.getRangeAt(0);
              const node = range.startContainer;
              const p = (node.nodeType === 3 ? node.parentElement : node)?.closest(
                "p",
              );
              if (p && divRef.current.contains(p)) {
                const edge = document.createRange();
                edge.selectNodeContents(p);
                if (e.key === "Backspace") edge.setEnd(node, range.startOffset);
                else edge.setStart(node, range.startOffset);
                const atEdge =
                  !edge.toString().replace(/\s+/g, "") &&
                  !edge.cloneContents().querySelector?.("img, br");
                const target =
                  e.key === "Backspace" ? p : p.nextElementSibling;
                if (atEdge && target && mergeParagraphIntoPrevious(target)) {
                  e.preventDefault();
                  onChange(normalizeAnswerHtml(divRef.current.innerHTML));
                  updateCaret();
                  return;
                }
              }
            }
          }
          // Enter dentro de un Kasten:
          // - en el MEDIO (queda texto después del caret dentro del Kasten) =
          //   línea nueva dentro del mismo Kasten (nativo: <p> nuevo dentro
          //   del <blockquote>). Partir ahí dejaba dos Kästen separados — dos
          //   recuadros en la web, y el segundo como Fließtext con un
          //   <blockquote> adentro.
          // - al FINAL del Kasten (nada después del caret) = salir: sigue al
          //   split de siempre de abajo → bloque "A" nuevo debajo (el flujo
          //   de trabajo de siempre para terminar un Kasten). Si la línea
          //   actual está vacía (un Enter de más), se borra antes de salir.
          if (e.key === "Enter" && !e.shiftKey && onSplit) {
            const sel = window.getSelection();
            const range = sel?.rangeCount ? sel.getRangeAt(0) : null;
            const n = range ? range.startContainer : null;
            const nEl = n?.nodeType === 3 ? n.parentElement : n;
            const bq = nEl?.closest?.("blockquote");
            if (bq && divRef.current.contains(bq)) {
              const rest = document.createRange();
              rest.selectNodeContents(bq);
              rest.setStart(range.startContainer, range.startOffset);
              const atKastenEnd =
                !rest.toString().trim() &&
                !rest.cloneContents().querySelector?.("img, figure, video, iframe");
              if (!atKastenEnd) return; // en el medio → nativo, dentro del Kasten
              const line = nEl.closest("p");
              if (
                line &&
                bq.contains(line) &&
                line !== bq.firstElementChild &&
                !line.textContent.trim() &&
                !line.querySelector("img, figure, video, iframe")
              ) {
                const prevLine = line.previousElementSibling;
                line.remove();
                if (prevLine) {
                  const r = document.createRange();
                  r.selectNodeContents(prevLine);
                  r.collapse(false);
                  sel.removeAllRanges();
                  sel.addRange(r);
                }
              }
              // …y sigue al split normal (salir a un bloque nuevo).
            }
          }
          if (e.key === "Enter" && !e.shiftKey && onSplit) {
            e.preventDefault();
            const sel = window.getSelection();
            if (!sel || sel.rangeCount === 0) {
              onSplit("");
              return;
            }
            const range = sel.getRangeAt(0);
            range.deleteContents();
            // Extract HTML from cursor to end of block
            const endRange = document.createRange();
            endRange.selectNodeContents(divRef.current);
            const afterRange = document.createRange();
            afterRange.setStart(range.startContainer, range.startOffset);
            afterRange.setEnd(endRange.endContainer, endRange.endOffset);
            const fragment = afterRange.extractContents();
            const temp = document.createElement("div");
            temp.appendChild(fragment);
            const afterHtml = trimEmptyParagraphs(
              normalizeAnswerHtml(temp.innerHTML),
            );
            const beforeHtml = trimEmptyParagraphs(
              normalizeAnswerHtml(divRef.current.innerHTML),
            );
            onSplit(beforeHtml, afterHtml);
          }
        }}
        className="text-gray-800 text-sm outline-none leading-relaxed caret-transparent [&_p]:mb-3 [&_p:last-child]:mb-0 [&_a]:text-blue-600 [&_a]:underline [&_a]:decoration-blue-400/60 [&_a.ila-dossier]:text-[#BD0E0D] [&_a.ila-dossier]:decoration-[#BD0E0D]/60"
        style={{ minHeight: "48px", caretColor: "transparent" }}
      />
        {caret && (
          <span
            className="ila-caret pointer-events-none absolute"
            style={{
              left: caret.left,
              top: caret.top,
              height: caret.height,
              width: 3,
              background: "#BD0E0D",
              borderRadius: 1,
            }}
          />
        )}
        {imgPopover && (
          <div
            className="absolute z-30 flex flex-col gap-1.5 bg-white border border-gray-200 rounded-lg shadow-md px-2 py-1.5 w-56"
            style={{ left: imgPopover.left, top: imgPopover.top }}
          >
            <div className="flex items-center justify-between">
              <span className="text-[10px] text-gray-400">Bild</span>
              <span
                className={`text-[10px] font-medium text-green-600 transition-opacity ${
                  imgSavedFlash ? "opacity-100" : "opacity-0"
                }`}
              >
                ✓ gespeichert
              </span>
            </div>
            <input
              type="text"
              value={imgAltDraft}
              onChange={(e) => setImgAltDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") saveImgTextFields();
              }}
              placeholder="Alt-Text (Beschreibung)…"
              className="w-full border border-gray-200 rounded px-1.5 py-1 text-[11px] text-gray-700 outline-none focus:border-blue-400"
            />
            <input
              type="text"
              value={imgTitleDraft}
              onChange={(e) => setImgTitleDraft(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") saveImgTextFields();
              }}
              placeholder="Title (Tooltip)…"
              className="w-full border border-gray-100 rounded px-1.5 py-1 text-[11px] text-gray-500 outline-none focus:border-blue-300"
            />
            <button
              type="button"
              onClick={saveImgTextFields}
              className="w-full flex items-center justify-center gap-1 rounded bg-blue-600 hover:bg-blue-700 text-white text-[11px] font-medium py-1 transition-colors"
            >
              💾 Guardar
            </button>
            <div className="flex items-center gap-1">
              {[
                ["25", "S"],
                ["50", "M"],
                ["75", "L"],
              ].map(([w, label]) => (
                <button
                  key={w}
                  type="button"
                  onClick={() => applyImgStyle(w)}
                  className={`w-6 h-6 flex items-center justify-center rounded text-[10px] font-bold transition-colors ${
                    getPopoverImg()?.style.width === `${w}%`
                      ? "bg-blue-600 text-white"
                      : "border border-blue-200 text-blue-600 hover:border-blue-400"
                  }`}
                >
                  {label}
                </button>
              ))}
              <span className="w-px h-3.5 bg-gray-200 mx-0.5" />
              {[
                ["left", "⬅"],
                ["center", "⬛"],
                ["right", "➡"],
              ].map(([a, label]) => (
                <button
                  key={a}
                  type="button"
                  onClick={() => applyImgAlign(a)}
                  className={`w-6 h-6 flex items-center justify-center rounded text-[10px] transition-colors ${
                    (getPopoverImg()?.getAttribute("data-align") || "center") === a
                      ? "bg-blue-600 text-white"
                      : "border border-blue-200 text-blue-600 hover:border-blue-400"
                  }`}
                >
                  {label}
                </button>
              ))}
              <span className="w-px h-3.5 bg-gray-200 mx-0.5" />
              <button
                type="button"
                onClick={removeImgFromPopover}
                className="w-6 h-6 flex items-center justify-center rounded text-red-400 hover:text-red-600 hover:bg-red-50 transition-colors"
                title="Bild entfernen"
              >
                ✕
              </button>
            </div>
            <div className="flex items-center gap-1">
              <span className="text-[10px] text-gray-400 mr-0.5">Ecke:</span>
              <button
                type="button"
                onClick={() => moveImgToCorner("left")}
                className="w-6 h-6 flex items-center justify-center rounded text-[11px] border border-blue-200 text-blue-600 hover:border-blue-400 transition-colors"
                title="Oben links anpinnen"
              >
                ↖
              </button>
              <button
                type="button"
                onClick={() => moveImgToCorner("right")}
                className="w-6 h-6 flex items-center justify-center rounded text-[11px] border border-blue-200 text-blue-600 hover:border-blue-400 transition-colors"
                title="Oben rechts anpinnen"
              >
                ↗
              </button>
            </div>
          </div>
        )}
      </div>
      <input
        ref={inlineImageInputRef}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={handleInlineImageFile}
      />
      {inlinePickerOpen &&
        createPortal(
          <div
            className="fixed inset-0 z-[10001] bg-black/40 flex items-center justify-center p-4"
            onMouseDown={(e) => {
              // mousedown (no click) + preventDefault: no robarle el foco /
              // la selección guardada al párrafo antes de insertar.
              if (e.target === e.currentTarget) {
                e.preventDefault();
                if (!uploadingInline) setInlinePickerOpen(false);
              }
            }}
          >
            <div className="bg-white rounded-lg shadow-2xl w-full max-w-2xl p-5">
              <div className="flex items-center justify-between mb-2">
                <h3 className="text-sm font-bold text-gray-800">
                  Bild in den Absatz einfügen
                </h3>
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => setInlinePickerOpen(false)}
                  disabled={uploadingInline}
                  className="text-gray-400 hover:text-gray-700 disabled:opacity-40"
                >
                  ✕
                </button>
              </div>
              <p className="text-xs text-gray-500 mb-3">
                Ausgeschnittene Bilder — anklicken, um sie an der Cursor-Position einzufügen.
              </p>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                {availableImages.map((img) => (
                  <button
                    key={img.id}
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => pickAvailableInline(img)}
                    disabled={uploadingInline}
                    className="relative border border-gray-200 hover:border-[#BD0E0D] rounded overflow-hidden aspect-square bg-gray-50 disabled:opacity-40"
                    title={img.title || "Bild einfügen"}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={img.url}
                      alt={img.alt || ""}
                      className="w-full h-full object-contain"
                    />
                  </button>
                ))}
              </div>
              <div className="mt-4 pt-4 border-t border-gray-100 flex items-center justify-between">
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={() => {
                    setInlinePickerOpen(false);
                    inlineImageInputRef.current?.click();
                  }}
                  disabled={uploadingInline}
                  className="text-xs font-bold text-gray-500 hover:text-blue-600 px-3 py-1.5 border border-gray-300 hover:border-blue-300 rounded disabled:opacity-40"
                >
                  📁 Neue Datei hochladen
                </button>
                {uploadingInline && (
                  <span className="text-xs text-gray-400 flex items-center gap-2">
                    <span className="w-3 h-3 border border-gray-300 border-t-blue-500 rounded-full animate-spin inline-block" />
                    wird eingefügt…
                  </span>
                )}
              </div>
            </div>
          </div>,
          document.body
        )}
      {showDossier && (
        <DossierModal
          editions={editions}
          loading={loadingEditions}
          onSelect={handleDossierSelect}
          onClose={() => setShowDossier(false)}
        />
      )}
    </div>
  );
}

// ── Paste import panel ────────────────────────────────────────────────────

function PasteImportPanel({
  onImport,
  onClose,
  initialBlocks = null,
  articleTitle,
  articleSubtitle,
  articleLegacyPath,
  articleId,
  hasSpanishContent,
  contentES,
  availableImages = [],
  onInsertAvailable,
  // Modo split: panel a la izquierda (p. ej. el PDF del módulo from-pdf) + editor
  // de bloques a la derecha, con divisor móvil. `apiRef` recibe { appendText,
  // appendHeading } para insertar la selección desde afuera (no usamos React ref
  // porque next/dynamic no lo reenvía).
  leftPanel = null,
  apiRef = null,
  // Datos del artículo para la Vorschau completa (ver ArticlePreview): fecha,
  // Vorspann, autor·in, edición, imágenes, Zusatzinfo… Opcional — sin esto
  // la Vorschau muestra solo título/subtítulo + cuerpo.
  previewMeta = null,
}) {
  const [pastedHtml, setPastedHtml] = useState("");
  const [pastedText, setPastedText] = useState("");
  // Ningún sitio que crea bloques (appendText, appendHeading, splitBlock,
  // pairsToBlocks, etc. — son ~30 en este archivo) les pone un id propio, así
  // que el render de abajo usaba el ÍNDICE como key de React. Con una lista
  // que se reordena/achica (Backspace fusiona dos bloques, Enter la parte)
  // eso hace que React reutilice mal el DOM de un contenteditable por otro
  // al desplazarse los índices — el síntoma real: después de fusionar con
  // Backspace, un bloque de más abajo queda mostrando el contenido VIEJO de
  // otro bloque (texto "fantasma"/duplicado) en vez del suyo propio, porque
  // el componente reciclado nunca se resincroniza si en ese momento cree
  // tener el foco. setBlocksSafe le pone un id estable a cualquier bloque
  // que no lo tenga, en cada escritura, sin tocar los ~30 sitios de creación.
  const withBlockIds = (arr) =>
    (arr || []).map((b) => (b.id != null ? b : { ...b, id: genId() }));
  const [blocks, setBlocks] = useState(() => withBlockIds(initialBlocks));
  // "Deshacer la última inserción desde el PDF" (botón ↶ / Cmd+Z): antes de
  // cada lote que entra por apiRef se guarda una foto de los bloques. Una
  // edición a mano (cualquier setBlocksSafe fuera de una inserción) vacía la
  // pila: volver a una foto anterior a esa edición la borraría sin avisar.
  // Así Cmd+Z solo se intercepta mientras lo último que pasó fue una
  // inserción — el resto del tiempo sigue siendo el deshacer nativo del campo.
  const undoStackRef = useRef([]);
  const [undoCount, setUndoCount] = useState(0);
  const insertingRef = useRef(false);
  const undoBatchOpenRef = useRef(false);
  const setBlocksSafe = (updater) => {
    if (!insertingRef.current && undoStackRef.current.length) {
      undoStackRef.current = [];
      setUndoCount(0);
    }
    setBlocks((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      return next == null ? next : withBlockIds(next);
    });
  };
  // Ancho (%) del panel izquierdo en modo split; arrastrable con el divisor.
  const [leftPct, setLeftPct] = useState(50);
  const [showPreview, setShowPreview] = useState(false);
  const [lang, setLang] = useState("de");
  const [langSplash, setLangSplash] = useState(false);
  const [langSplashFading, setLangSplashFading] = useState(false);
  const savedDeBlocksRef = useRef(initialBlocks);

  const switchLang = (targetLang) => {
    if (targetLang === lang) return;
    // Save current blocks
    if (lang === "de") savedDeBlocksRef.current = blocks;
    // Animate
    setLangSplash(true);
    setLangSplashFading(false);
    setTimeout(() => setLangSplashFading(true), 700);
    setTimeout(() => {
      setLang(targetLang);
      if (targetLang === "es") {
        const cleanedES = contentES ? stripInlineColors(contentES) : null;
        const esBlocks = cleanedES ? pairsToBlocks(htmlToQa(cleanedES)) : null;
        setBlocksSafe(esBlocks);
      } else {
        setBlocksSafe(savedDeBlocksRef.current);
      }
      setLangSplash(false);
    }, 950);
  };
  const textareaRef = useRef(null);
  const blockRefsArr = useRef([]);
  // Nodo DOM (en el margen izquierdo del panel) donde se portalea la mini
  // toolbar del bloque "answer" activo — ver FormatBar. useState (no ref) porque un ref callback recién dispara
  // un re-render si se guarda con setState.
  const [marginSlot, setMarginSlot] = useState(null);
  const [activeAnswerIdx, setActiveAnswerIdx] = useState(null);
  // Índice del bloque donde EMPEZÓ el último lote de texto insertado desde el
  // PDF (a diferencia de lastInsertedIdxRef/el caret, que van al FINAL). Sirve
  // de marca visual persistente ("desde acá se pegó lo último") para que la
  // persona pueda revisar esa costura a simple vista — p. ej. cuando el
  // párrafo anterior no cerraba oración y el nuevo texto se fusionó a mitad
  // de un bloque ya existente. La pisa el próximo lote; no se guarda en el
  // artículo (es puramente de edición).
  const [insertStartMark, setInsertStartMark] = useState(null);
  const focusTargetRef = useRef(null);
  const focusEndRef = useRef(false);
  // Contenedor scrollable del editor de bloques (lado derecho en modo split) y
  // flag para hacer auto-scroll al final tras insertar texto desde el PDF.
  const scrollRef = useRef(null);
  const pendingScrollRef = useRef(false);
  // Último índice insertado en modo posicional (lote desde el PDF) — se usa
  // para dejar el caret al FINAL de lo recién insertado y poder seguir
  // pegando/escribiendo desde ahí sin buscarlo a mano.
  const lastInsertedIdxRef = useRef(null);
  // Flag: ¿ya se decidió posicional/anexar para el lote de inserción actual?
  const batchStartedRef = useRef(false);
  // Flag: ¿falta poner la marca de costura inline (SEAM_MARK_HTML) en el
  // próximo <p> insertado? Se prende una sola vez por lote (solo si el lote
  // arranca con appendText) y se apaga apenas se usa, así el resto de
  // párrafos del mismo lote no se marcan — solo el punto de unión con lo que
  // ya había antes.
  const seamPendingRef = useRef(false);
  // Offset de texto plano donde dejar el caret en un bloque contenteditable
  // (p. ej. el punto de unión tras un merge de párrafos). null = ignorar.
  const focusCaretOffsetRef = useRef(null);
  const imageInputRef = useRef(null);
  const insertAtRef = useRef(null); // index after which to insert the image
  // Índice del bloque Spalten que espera una foto (botón "🖼 Bild" del
  // bloque): la imagen elegida/subida va a ESE bloque en vez de crear un
  // bloque de imagen. null = inserción normal.
  const columnImageTargetRef = useRef(null);
  // Último bloque editable que tuvo el foco (onFocus burbujea desde el
  // contenteditable/textarea). Lo usa la inserción desde el PDF para meter el
  // texto JUSTO DESPUÉS de ese bloque, no al final. Al seleccionar en el PDF el
  // foco se va del editor, pero esta ref conserva el último bloque editado.
  const lastFocusedBlockRef = useRef(null);
  // Columna del bloque "Spalten" que tuvo el foco por última vez:
  // { blockIdx, col }. Si el último bloque enfocado es ese Spalten, el texto
  // que entra desde el PDF va a ESA columna (ver appendToFocusedColumn).
  const lastFocusedColumnRef = useRef(null);
  // Mismo dato como state, solo para resaltar la columna destino en pantalla.
  const [focusedColumn, setFocusedColumn] = useState(null);
  // Índice de inserción posicional en curso (lote desde el PDF). null = anexar
  // al final (comportamiento clásico). Se fija al primer append del lote y
  // avanza con cada bloque insertado para mantener el orden de lectura.
  const batchInsertRef = useRef(null);
  const [uploadingImage, setUploadingImage] = useState(false);
  // Selector de imágenes recortadas (PDF). Abierto cuando hay availableImages.
  const [pickerOpen, setPickerOpen] = useState(false);

  const analyse = (text, html) => setBlocksSafe(parseToBlocks(text, html));

  // ── API de inserción para modo split (from-pdf) ──────────────────────────
  // Inserta la selección del PDF como bloques. `appendText` añade un bloque de
  // respuesta (Fließtext); `appendHeading` un Zwischentitel.
  // Al primer append de un lote, decide si insertar en una posición concreta
  // (justo tras el bloque enfocado) o anexar al final. Devuelve true si el modo
  // es posicional. Fija batchStartedRef/batchInsertRef para el resto del lote.
  // `kind`: "answer" | "heading" | "question" — qué tipo de bloque arranca el
  // lote. "answer" usa la marca de costura INLINE, exacta (seamPendingRef +
  // markSeamAtStart/mergeAnswerHtml), porque es HTML en un contenteditable.
  // heading/question son texto plano en un <textarea> — ahí no se puede
  // incrustar un <span>, así que siguen usando el anillo de bloque
  // (insertStartMark) de siempre.
  // Si el bloque enfocado es un H3/Frage/Poem VACÍO (p. ej. recién creado con
  // "↑H"/"↓H" o el "+F"/"+A"/"Poem" de la barra), llena ESE bloque en vez de
  // crear uno nuevo al lado — sin esto, insertar desde el PDF con ese bloque
  // vacío enfocado lo dejaba intacto y el texto terminaba en un bloque nuevo
  // aparte (normalmente "answer", porque no siempre se clasifica como título
  // automáticamente). Prioriza la intención de la persona (creó ESE bloque
  // para ESO) por sobre la clasificación automática del texto entrante.
  const fillFocusedEmptyBlock = (blockType, text, extra = {}) => {
    const fi = lastFocusedBlockRef.current;
    if (fi == null || !blocks || fi < 0 || fi >= blocks.length) return false;
    const target = blocks[fi];
    if (!target || target.type !== blockType) return false;
    if ((target.text || "").trim()) return false; // no está vacío, no tocar
    setBlocksSafe((prev) => {
      const next = [...prev];
      next[fi] = { ...next[fi], text, ...extra };
      return next;
    });
    focusTargetRef.current = fi;
    focusEndRef.current = true;
    return true;
  };

  const beginBatchPlacement = (kind) => {
    if (batchStartedRef.current) return batchInsertRef.current !== null;
    batchStartedRef.current = true;
    const isAnswer = kind === "answer";
    seamPendingRef.current = isAnswer;
    if (isAnswer) {
      // Solo puede haber UNA marca de costura visible a la vez: sacar
      // cualquier resabio de lotes anteriores antes de meter la nueva.
      setInsertStartMark(null);
      setBlocksSafe((prev) =>
        (prev || []).map((b) =>
          b.type === "answer" ? { ...b, text: stripSeamMarks(b.text) } : b
        )
      );
    }
    const arr = blocks || [];
    const fi = lastFocusedBlockRef.current;
    // Posicional solo si hay un bloque enfocado válido que NO sea el último
    // (si es el último, anexar al final es equivalente y más simple).
    if (fi != null && fi >= 0 && fi < arr.length - 1) {
      batchInsertRef.current = fi + 1;
      if (!isAnswer) setInsertStartMark({ blockIdx: fi + 1 });
      return true;
    }
    batchInsertRef.current = null;
    if (!isAnswer) setInsertStartMark({ blockIdx: arr.length });
    return false;
  };

  const appendText = (html) => {
    if (!html || !html.trim()) return;
    // El bloque enfocado puede ser un H3/Frage/Poem vacío esperando este
    // texto (creado con ↑H/+F/Poem) aunque haya llegado acá como "answer"
    // porque el clasificador automático no lo marcó como título/pregunta.
    const flatForEmpty = stripHtml(html).replace(/\s+/g, " ").trim();
    if (
      flatForEmpty &&
      (fillFocusedEmptyBlock("subtitle", flatForEmpty) ||
        fillFocusedEmptyBlock("question", flatForEmpty, { headingLevel: 4 }) ||
        fillFocusedEmptyBlock("poem", flatForEmpty))
    ) {
      return;
    }
    const positional = beginBatchPlacement("answer");
    pendingScrollRef.current = true;
    // Solo el PRIMER párrafo de todo el lote es la costura con lo viejo — los
    // siguientes párrafos del mismo lote (p. ej. una selección con varios
    // párrafos) son contenido nuevo entre sí, no necesitan marca.
    const placeMark = seamPendingRef.current;
    if (placeMark) seamPendingRef.current = false;
    if (positional) {
      const at = batchInsertRef.current;
      batchInsertRef.current = at + 1;
      lastInsertedIdxRef.current = at;
      setBlocksSafe((prev) => {
        const next = [...(prev || [])];
        next.splice(at, 0, {
          type: "answer",
          text: placeMark ? markSeamAtStart(html) : html,
        });
        return next;
      });
      return;
    }
    setBlocksSafe((prev) => {
      const arr = prev || [];
      const last = arr[arr.length - 1];
      // Acumular el cuerpo en UN solo bloque: así Enter (nuevo párrafo) y
      // Backspace (unir párrafos) funcionan nativos dentro de un contenteditable.
      // Un Zwischentitel/pregunta corta la corrida → el siguiente texto va a un
      // bloque nuevo.
      if (last && last.type === "answer") {
        const next = [...arr];
        // Si el párrafo anterior no cerró la oración, esta selección es su
        // continuación (p. ej. venía de la columna/página siguiente) — fusionar
        // en vez de dejarla como párrafo aparte con un salto de línea de más.
        const mergedText = htmlEndsSentence(last.text)
          ? (last.text || "") + (placeMark ? markSeamAtStart(html) : html)
          : mergeAnswerHtml(last.text || "", html, placeMark);
        next[next.length - 1] = { ...last, text: mergedText };
        return next;
      }
      return [
        ...arr,
        { type: "answer", text: placeMark ? markSeamAtStart(html) : html },
      ];
    });
  };
  const appendHeading = (text, level = 3) => {
    if (!text || !text.trim()) return;
    if (fillFocusedEmptyBlock("subtitle", text.trim(), { headingLevel: level }))
      return;
    const positional = beginBatchPlacement("heading");
    pendingScrollRef.current = true;
    if (positional) {
      const at = batchInsertRef.current;
      batchInsertRef.current = at + 1;
      lastInsertedIdxRef.current = at;
      setBlocksSafe((prev) => {
        const next = [...(prev || [])];
        next.splice(at, 0, {
          type: "subtitle",
          text: text.trim(),
          headingLevel: level,
        });
        return next;
      });
      return;
    }
    setBlocksSafe((prev) => [
      ...(prev || []),
      { type: "subtitle", text: text.trim(), headingLevel: level },
    ]);
  };
  // Pregunta de entrevista (bloque "F"). Igual que appendHeading pero con
  // type: "question" — lo usa from-pdf al detectar una línea en negrita
  // terminada en "?" dentro de un artículo tipo entrevista.
  const appendQuestion = (text) => {
    if (!text || !text.trim()) return;
    if (fillFocusedEmptyBlock("question", text.trim(), { headingLevel: 4 }))
      return;
    const positional = beginBatchPlacement("question");
    pendingScrollRef.current = true;
    if (positional) {
      const at = batchInsertRef.current;
      batchInsertRef.current = at + 1;
      lastInsertedIdxRef.current = at;
      setBlocksSafe((prev) => {
        const next = [...(prev || [])];
        next.splice(at, 0, { type: "question", text: text.trim(), headingLevel: 4 });
        return next;
      });
      return;
    }
    setBlocksSafe((prev) => [...(prev || []), { type: "question", text: text.trim(), headingLevel: 4 }]);
  };
  // Gedicht (herramienta "Gedicht" de la mesa de trabajo). A diferencia de
  // appendText, NO fusiona oraciones ni reconstruye párrafos — conserva cada
  // salto de línea tal cual llega (ver "Modo Poema"/linesFromItemsLiteral).
  // Crea un bloque Spalten de UNA columna (antes era un bloque Poem aparte; el
  // botón 📜 Poem se sacó para que haya un solo camino: Spalten). Si el lote
  // continúa un poema recién insertado (varias estrofas seleccionadas por
  // separado), se agrega al MISMO bloque separado por una línea en blanco
  // (= estrofa nueva). `gedicht` es una marca solo de sesión para no meter
  // estrofas en un Spalten que la persona armó para otra cosa.
  const appendPoem = (text) => {
    if (!text || !text.trim()) return;
    // Un bloque Poem viejo vacío y enfocado sigue pudiendo recibir el texto.
    if (fillFocusedEmptyBlock("poem", text.trim())) return;
    const stanzaHtml = escapeHtml(text.trim()).replace(/\n/g, "<br>");
    const newBlock = {
      type: "columns",
      cols: [stanzaHtml],
      header: false,
      title: "",
      titleLevel: 4,
      layout: "flow",
      gedicht: true,
    };
    const positional = beginBatchPlacement("poem");
    pendingScrollRef.current = true;
    if (positional) {
      const at = batchInsertRef.current;
      batchInsertRef.current = at + 1;
      lastInsertedIdxRef.current = at;
      setBlocksSafe((prev) => {
        const next = [...(prev || [])];
        next.splice(at, 0, newBlock);
        return next;
      });
      return;
    }
    setBlocksSafe((prev) => {
      const arr = prev || [];
      const last = arr[arr.length - 1];
      if (last && last.type === "columns" && last.gedicht && (last.cols || []).length === 1) {
        const next = [...arr];
        const cur = sanitizeColHtml(last.cols[0] || "").replace(/(?:\s*<br>)+$/, "");
        next[next.length - 1] = {
          ...last,
          cols: [colPlainText(cur).trim() ? `${cur}<br><br>${stanzaHtml}` : stanzaHtml],
        };
        return next;
      }
      return [...arr, newBlock];
    });
  };
  // Termina el "modo columna" de un bloque Spalten: lo próximo que entre
  // desde el PDF va como bloques normales JUSTO DEBAJO de la tabla
  // (lastFocusedBlockRef = la tabla → beginBatchPlacement inserta en i+1, o
  // anexa al final si la tabla es el último bloque). Sin esto, si la tabla
  // era el último bloque no había dónde hacer click para salir.
  const endColumnMode = (i) => {
    lastFocusedColumnRef.current = null;
    setFocusedColumn(null);
    lastFocusedBlockRef.current = i;
    if (document.activeElement && document.activeElement !== document.body)
      document.activeElement.blur();
  };

  // Texto desde el PDF con una columna de "Spalten" enfocada: se agrega al
  // final de ESA columna (cada inserción como estrofa/párrafo nuevo, separada
  // por una línea en blanco) en vez de crear bloques. `html` = la inserción
  // viene como <p>…</p> (appendText); si no, texto plano con saltos (Poem,
  // Zwischentitel, Frage). Devuelve true si la tomó.
  const appendToFocusedColumn = (raw, isHtml) => {
    const fi = lastFocusedBlockRef.current;
    const fc = lastFocusedColumnRef.current;
    if (fi == null || !fc || fc.blockIdx !== fi) return false;
    if (blocks?.[fi]?.type !== "columns") return false;
    let add = raw || "";
    if (isHtml) {
      const tmp = document.createElement("div");
      tmp.innerHTML = add
        .replace(/<br\s*\/?>/gi, "\n")
        .replace(/<\/p>\s*<p[^>]*>/gi, "\n\n");
      add = tmp.textContent;
    }
    add = add.replace(/^\s*\n|\n\s*$/g, "").trim();
    if (!add) return true;
    // Título de la tabla enfocado: una sola línea, se agrega al final.
    if (fc.col === "title") {
      const flat = add.replace(/\s+/g, " ");
      setBlocksSafe((prev) =>
        prev.map((b, idx) =>
          idx === fi && b.type === "columns"
            ? { ...b, title: b.title ? `${b.title} ${flat}` : flat }
            : b,
        ),
      );
      return true;
    }
    setBlocksSafe((prev) =>
      prev.map((b, idx) => {
        if (idx !== fi || b.type !== "columns") return b;
        const cols = [...(b.cols || ["", ""])];
        const cur = sanitizeColHtml(cols[fc.col] || "").replace(/(?:\s*<br>)+$/, "");
        let addHtml = escapeHtml(add).replace(/\n/g, "<br>");
        if (b.prose) addHtml = reflowColHtml(addHtml);
        cols[fc.col] = colPlainText(cur).trim() ? `${cur}<br><br>${addHtml}` : addHtml;
        return { ...b, cols };
      }),
    );
    return true;
  };

  // Envuelve cada función de inserción: foto de los bloques UNA vez por lote
  // (from-pdf llama appendText/appendHeading/… varias veces seguidas, sincrónico,
  // para una misma selección — el lote se cierra en el próximo tick).
  const withUndo =
    (fn, isHtml = false) =>
    (...args) => {
      if (!undoBatchOpenRef.current) {
        undoBatchOpenRef.current = true;
        setTimeout(() => {
          undoBatchOpenRef.current = false;
        }, 0);
        undoStackRef.current = [...undoStackRef.current, blocks].slice(-20);
        setUndoCount(undoStackRef.current.length);
      }
      insertingRef.current = true;
      try {
        if (appendToFocusedColumn(args[0], isHtml)) return;
        return fn(...args);
      } finally {
        insertingRef.current = false;
      }
    };
  useEffect(() => {
    if (apiRef)
      apiRef.current = {
        appendText: withUndo(appendText, true),
        appendHeading: withUndo(appendHeading),
        appendQuestion: withUndo(appendQuestion),
        appendPoem: withUndo(appendPoem),
        // ¿Lo próximo que entre va a una columna de "Spalten"? La mesa de
        // trabajo lo consulta para extraer el texto literal (línea por línea,
        // como en el PDF) en vez de reconstruir párrafos de prosa.
        isColumnTarget: () => {
          const fi = lastFocusedBlockRef.current;
          const fc = lastFocusedColumnRef.current;
          return (
            fi != null && !!fc && fc.blockIdx === fi && blocks?.[fi]?.type === "columns"
          );
        },
      };
  });

  const undoLastInsertion = () => {
    const stack = undoStackRef.current;
    if (!stack.length) return;
    const snap = stack[stack.length - 1];
    undoStackRef.current = stack.slice(0, -1);
    setUndoCount(undoStackRef.current.length);
    // Sacar el foco ANTES de restaurar: un contentEditable enfocado no se
    // resincroniza con su value (ver DarkAnswerBlock) y seguiría mostrando
    // el texto insertado aunque el estado ya no lo tenga.
    if (document.activeElement && document.activeElement !== document.body)
      document.activeElement.blur();
    setBlocks(snap);
    setInsertStartMark(null);
    batchStartedRef.current = false;
    batchInsertRef.current = null;
  };

  // Cmd/Ctrl+Z → deshacer la última inserción, solo si hay una pendiente
  // (la pila se vacía con cualquier edición a mano) y el foco no está en un
  // campo de afuera del editor de bloques (p. ej. los inputs del panel PDF).
  useEffect(() => {
    const onKey = (e) => {
      if (!(e.metaKey || e.ctrlKey) || e.shiftKey || e.altKey) return;
      if ((e.key || "").toLowerCase() !== "z") return;
      if (!undoStackRef.current.length) return;
      const ae = document.activeElement;
      const editable =
        ae && (ae.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName));
      if (editable && !scrollRef.current?.contains(ae)) return;
      e.preventDefault();
      undoLastInsertion();
    };
    document.addEventListener("keydown", onKey, true);
    return () => document.removeEventListener("keydown", onKey, true);
  });

  // Tras insertar texto desde el PDF, llevar el caret y el scroll del editor
  // al FINAL de lo recién insertado (no a la unión con lo anterior), para
  // poder seguir pegando/escribiendo desde ahí sin tener que buscarlo a mano
  // (doble rAF: esperar a que los textareas se auto-redimensionen antes de
  // medir posiciones).
  useEffect(() => {
    if (!pendingScrollRef.current) return;
    pendingScrollRef.current = false;
    const wasPositional = batchInsertRef.current !== null;
    batchStartedRef.current = false;
    batchInsertRef.current = null;
    const targetIdx = wasPositional
      ? lastInsertedIdxRef.current
      : (blocks || []).length - 1;
    lastInsertedIdxRef.current = null;
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const container = scrollRef.current;
        const el = targetIdx != null ? blockRefsArr.current[targetIdx] : null;
        if (el) {
          el.focus({ preventScroll: true });
          let endBottom = null;
          if (el.contentEditable === "true") {
            // Offset EXACTO del final (no Infinity): así setCaretAtTextOffset
            // ancla el rango dentro del último nodo de texto real, no en el
            // contenedor — si ancla en el contenedor, el caret personalizado
            // (updateCaret) mide el rect de TODO el bloque en vez de un punto.
            setCaretAtTextOffset(el, el.textContent.length);
            const sel = window.getSelection();
            if (sel && sel.rangeCount > 0) {
              const rect = sel.getRangeAt(0).getBoundingClientRect();
              if (rect && !(rect.top === 0 && rect.height === 0)) endBottom = rect.bottom;
            }
          } else if (typeof el.setSelectionRange === "function") {
            el.setSelectionRange(el.value.length, el.value.length);
          }
          // Llevar el final de lo insertado hacia la parte inferior del
          // visor (con margen para seguir viendo contexto arriba).
          if (container) {
            const cRect = container.getBoundingClientRect();
            const refBottom =
              endBottom !== null ? endBottom : el.getBoundingClientRect().bottom;
            const target =
              container.scrollTop +
              (refBottom - cRect.top) -
              container.clientHeight * 0.6;
            container.scrollTo({ top: Math.max(0, target), behavior: "smooth" });
          } else {
            el.scrollIntoView({ behavior: "smooth", block: "end" });
          }
          return;
        }
        if (container)
          container.scrollTo({ top: container.scrollHeight, behavior: "smooth" });
      });
    });
  }, [blocks]);

  // Arrastre del divisor móvil (modo split). Calcula el % en base al ancho del
  // contenedor padre del divisor.
  const dragSplit = (e) => {
    e.preventDefault();
    const startX = e.clientX;
    const container = e.currentTarget.parentElement;
    const rect = container.getBoundingClientRect();
    const move = (ev) => {
      const x = ev.clientX - rect.left;
      const pct = Math.min(80, Math.max(20, (x / rect.width) * 100));
      setLeftPct(pct);
    };
    const up = () => {
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
    };
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
  };

  const handlePaste = (e) => {
    const text = e.clipboardData.getData("text/plain");
    setPastedHtml("");
    setPastedText(text);
    e.preventDefault();
    if (textareaRef.current) textareaRef.current.value = text;
    analyse(text, "");
  };

  // Antes de descartar el HTML (Frage/Zwischentitel son texto plano), un
  // <br> se convierte en espacio — si no, dos líneas quedan pegadas sin
  // separador ("...der ilaIm April..." en vez de "...der ila Im April...").
  // textContent ignora los <br> por completo, no inserta nada en su lugar.
  const stripHtml = (html) => {
    if (!html || !/</.test(html)) return html || "";
    const tmp = document.createElement("div");
    tmp.innerHTML = html.replace(/<br\s*\/?>/gi, " ");
    return (tmp.textContent || tmp.innerText || "").replace(/\s+/g, " ").trim();
  };

  const cycleBlockType = (i) => {
    setBlocksSafe((prev) =>
      prev.map((b, idx) => {
        if (idx !== i) return b;
        // Si el bloque está en Kasten, el ciclo de tipos arranca desde
        // "answer" plano (desenvuelve el <blockquote>, sin stripHtml) — así
        // no hace falta salir del Kasten a mano antes de poder cambiar de
        // tipo. Kasten ↔ answer plano tiene su PROPIO botón (toggleBlockKasten,
        // al lado de este) porque necesita ser directo en los dos sentidos;
        // meterlo en este ciclo lineal rompía uno de los dos sentidos (el que
        // no fuera "el próximo paso"), perdiendo negrita/saltos de línea.
        const current = b.quote
          ? { ...b, text: unwrapBlockQuote(b.text), quote: false }
          : b;
        const nextType = nextBlockType(current.type, current);
        // When going from answer (HTML) to question/subtitle (plain text), strip tags
        const text =
          current.type === "answer" &&
          (nextType === "question" || nextType === "subtitle")
            ? stripHtml(current.text)
            : current.text;
        // Determine headingLevel for type transitions
        let headingLevel = current.headingLevel;
        if (nextType === "question" && current.type === "answer")
          headingLevel = 3; // A → F default H3
        if (nextType === "subtitle") {
          if (current.type === "question")
            headingLevel = 2; // F → T H2
          else if ((current.headingLevel || 3) === 2)
            headingLevel = 3; // T H2 → T H3
          else if ((current.headingLevel || 3) === 3) headingLevel = 4; // T H3 → T H4
        }
        return { ...current, type: nextType, text, headingLevel };
      }),
    );
    // Resize textarea after type change (rows=1 doesn't auto-expand otherwise)
    requestAnimationFrame(() => {
      const el = blockRefsArr.current[i];
      if (el?.tagName === "TEXTAREA") {
        el.style.height = "auto";
        el.style.height = el.scrollHeight + "px";
      }
    });
  };

  // Kasten ↔ answer plano: directo en los dos sentidos, nunca pasa por
  // stripHtml — la negrita y los saltos de línea del bloque sobreviven
  // siempre. Separado del ciclo de tipos de arriba a propósito (ver
  // comentario en cycleBlockType).
  const toggleBlockKasten = (i) => {
    setBlocksSafe((prev) =>
      prev.map((b, idx) => {
        if (idx !== i || b.type !== "answer") return b;
        return b.quote
          ? { ...b, text: unwrapBlockQuote(b.text), quote: false }
          : { ...b, text: wrapBlockAsQuote(b.text), quote: true };
      }),
    );
  };

  const updateBlockText = (i, text) =>
    setBlocksSafe((prev) => prev.map((b, idx) => (idx === i ? { ...b, text } : b)));

  const updateBlockSize = (i, size) =>
    setBlocksSafe((prev) => prev.map((b, idx) => (idx === i ? { ...b, size } : b)));

  const updateBlockField = (i, field, value) =>
    setBlocksSafe((prev) =>
      prev.map((b, idx) => (idx === i ? { ...b, [field]: value } : b)),
    );

  const updateBlockListItem = (blockIdx, itemIdx, val) =>
    setBlocksSafe((prev) =>
      prev.map((b, idx) => {
        if (idx !== blockIdx) return b;
        const items = [...b.items];
        items[itemIdx] = val;
        return { ...b, items };
      }),
    );

  const addBlockListItem = (blockIdx, afterItemIdx) =>
    setBlocksSafe((prev) =>
      prev.map((b, idx) => {
        if (idx !== blockIdx) return b;
        const items = [...b.items];
        items.splice(afterItemIdx + 1, 0, "");
        return { ...b, items };
      }),
    );

  const removeBlockListItem = (blockIdx, itemIdx) =>
    setBlocksSafe((prev) =>
      prev.map((b, idx) => {
        if (idx !== blockIdx || b.items.length <= 1) return b;
        return { ...b, items: b.items.filter((_, i) => i !== itemIdx) };
      }),
    );

  const splitBlock = (i, cursorPos) => {
    setBlocksSafe((prev) => {
      const block = prev[i];
      const before = block.text.slice(0, cursorPos).trim();
      const after = block.text.slice(cursorPos).trim();
      const next = [...prev];
      next.splice(
        i,
        1,
        { text: before, type: block.type, size: block.size },
        { text: after, type: "answer" },
      );
      return next.filter(
        (b) => (b.text?.length ?? 1) > 0 || next.indexOf(b) === i + 1,
      );
    });
    focusTargetRef.current = i + 1;
  };

  const deleteBlock = (i) => {
    setBlocksSafe((prev) =>
      prev.length <= 1 ? prev : prev.filter((_, idx) => idx !== i),
    );
    focusTargetRef.current = Math.max(0, i - 1);
    // insertStartMark guarda un índice fijo — borrar un bloque corre los que
    // vienen después, así que ese índice pasaría a señalar OTRO bloque
    // distinto del que se insertó desde el PDF. Se apaga en vez de arrastrar
    // el error (ya es una marca de un solo uso, se pisa con el próximo lote).
    setInsertStartMark(null);
  };

  // Reordena un bloque hacia arriba (-1) o abajo (+1). Útil para posicionar una
  // imagen antes del párrafo que debe envolverla (el float solo afecta al texto
  // que viene DESPUÉS de la imagen).
  const moveBlock = (i, dir) => {
    setBlocksSafe((prev) => {
      if (!prev) return prev;
      const j = i + dir;
      if (j < 0 || j >= prev.length) return prev;
      const next = [...prev];
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });
    setInsertStartMark(null);
  };

  // Mover un bloque Spalten: si era el destino del texto del PDF (columna
  // enfocada), el destino lo sigue a su nueva posición — si no, la próxima
  // selección del PDF caería en el bloque que quedó en el índice viejo.
  const moveColumnsBlock = (i, dir) => {
    const j = i + dir;
    if (!blocks || j < 0 || j >= blocks.length) return;
    moveBlock(i, dir);
    const fc = lastFocusedColumnRef.current;
    if (fc?.blockIdx === i) {
      lastFocusedColumnRef.current = { ...fc, blockIdx: j };
      if (lastFocusedBlockRef.current === i) lastFocusedBlockRef.current = j;
      setFocusedColumn((cur) => (cur?.blockIdx === i ? { ...cur, blockIdx: j } : cur));
    }
  };

  const addBlock = (type, afterIdx) => {
    const newBlock =
      type === "list"
        ? { type: "list", items: [""], ordered: false }
        : type === "poem"
          ? { type: "poem", text: "" }
          : type === "columns"
            ? {
                type: "columns",
                cols: ["", ""],
                header: false,
                title: "",
                titleLevel: 4,
                layout: "flow",
              }
            : { type, text: "" };
    setBlocksSafe((prev) => {
      const next = [...(prev || [])];
      next.splice(afterIdx + 1, 0, newBlock);
      return next;
    });
    focusTargetRef.current = afterIdx + 1;
  };

  // "+T": si hay texto seleccionado dentro de un bloque answer (contenteditable),
  // extrae esa selección como Zwischentitel (subtitle), partiendo el bloque en
  // [answer-antes, subtitle, answer-después]. Sin selección → añade subtitle
  // vacío al final (comportamiento clásico).
  const convertSelectionToSubtitle = () => {
    const sel = typeof window !== "undefined" ? window.getSelection() : null;
    const selText = sel ? sel.toString().trim() : "";
    if (!sel || sel.rangeCount === 0 || sel.isCollapsed || !selText) {
      addBlock("subtitle", blocks.length - 1);
      return;
    }
    const anchor = sel.anchorNode;
    const idx = blockRefsArr.current.findIndex(
      (el) => el && anchor && el.contains?.(anchor),
    );
    if (idx < 0 || blocks[idx]?.type !== "answer") {
      addBlock("subtitle", blocks.length - 1);
      return;
    }
    const div = blockRefsArr.current[idx];
    const range = sel.getRangeAt(0);

    const beforeR = document.createRange();
    beforeR.selectNodeContents(div);
    beforeR.setEnd(range.startContainer, range.startOffset);
    const beforeTmp = document.createElement("div");
    beforeTmp.appendChild(beforeR.cloneContents());
    const beforeHtml = trimEmptyParagraphs(
      normalizeAnswerHtml(beforeTmp.innerHTML),
    );

    const afterR = document.createRange();
    afterR.selectNodeContents(div);
    afterR.setStart(range.endContainer, range.endOffset);
    const afterTmp = document.createElement("div");
    afterTmp.appendChild(afterR.cloneContents());
    const afterHtml = trimEmptyParagraphs(
      normalizeAnswerHtml(afterTmp.innerHTML),
    );

    // Importante: el contenteditable conserva el foco, y su efecto de sync sólo
    // reescribe el innerHTML cuando NO es el activeElement. Sin este blur, el
    // bloque original seguiría mostrando el texto completo (el seleccionado
    // quedaría duplicado debajo del nuevo título). Lo extraído ya está calculado.
    div.blur();
    setBlocksSafe((prev) => {
      const next = [...prev];
      const repl = [];
      if (beforeHtml) repl.push({ type: "answer", text: beforeHtml });
      repl.push({ type: "subtitle", text: selText, headingLevel: 3 });
      if (afterHtml) repl.push({ type: "answer", text: afterHtml });
      next.splice(idx, 1, ...repl);
      return next;
    });
    focusTargetRef.current = idx + (beforeHtml ? 1 : 0);
  };

  // Si un bloque Spalten pidió la foto, se la queda (devuelve true). Con
  // `col` va a esa columna (colImages); sin él, es la foto de todo el Kasten.
  const setColumnImageIfTargeted = ({ url, alt = "", title = "" }) => {
    const target = columnImageTargetRef.current;
    if (target == null) return false;
    columnImageTargetRef.current = null;
    setBlocksSafe((prev) =>
      (prev || []).map((b, idx) => {
        if (idx !== target.blockIdx || b.type !== "columns") return b;
        if (target.col == null)
          return { ...b, imageUrl: url, imageAlt: alt, imageTitle: title };
        const colImages = [...(b.colImages || [])];
        // Primera foto de columna: el bloque pasa a ancho completo (una fila
        // de fotos en un recuadro S/M/L queda diminuta). Después se puede
        // volver a achicar a mano.
        const first = !colImages.some((ci) => ci?.url);
        colImages[target.col] = { url, alt, title };
        return first
          ? { ...b, colImages, width: "100", align: "center" }
          : { ...b, colImages };
      }),
    );
    return true;
  };

  const updateColImage = (blockIdx, col, patch) =>
    setBlocksSafe((prev) =>
      (prev || []).map((b, idx) => {
        if (idx !== blockIdx || b.type !== "columns") return b;
        const colImages = [...(b.colImages || [])];
        colImages[col] = patch ? { ...colImages[col], ...patch } : null;
        return { ...b, colImages };
      }),
    );

  const triggerImageInsert = (afterIndex, columnBlockIdx = null, col = null) => {
    insertAtRef.current = afterIndex;
    columnImageTargetRef.current =
      columnBlockIdx == null ? null : { blockIdx: columnBlockIdx, col };
    // Si hay imágenes recortadas para ofrecer, abrir el selector; si no, ir
    // directo al file-upload de siempre.
    if (availableImages.length > 0 && onInsertAvailable) {
      setPickerOpen(true);
    } else {
      imageInputRef.current?.click();
    }
  };

  // Inserta un bloque de imagen ya con URL persistente en la posición guardada.
  const insertImageBlock = ({ url, alt = "", title = "" }) => {
    if (setColumnImageIfTargeted({ url, alt, title })) return;
    const newBlock = {
      type: "image",
      imageUrl: url,
      imageAlt: alt,
      imageTitle: title,
      imageWidth: "50",
      imageAlign: "center",
    };
    const insertAt = insertAtRef.current ?? (blocks ? blocks.length : 0);
    setBlocksSafe((prev) => {
      const next = [...(prev || [])];
      next.splice(insertAt, 0, newBlock);
      return next;
    });
  };

  // Elegir una imagen recortada del PDF: el padre la sube/persiste y devuelve la
  // URL final; recién entonces se inserta inline.
  const handlePickAvailable = async (img) => {
    setUploadingImage(true);
    try {
      const url = await onInsertAvailable(img.id);
      if (url) insertImageBlock({ url, alt: img.alt, title: img.title });
    } catch (err) {
      console.error("Insert available image error:", err);
    } finally {
      setUploadingImage(false);
      setPickerOpen(false);
      insertAtRef.current = null;
    }
  };

  // "Neue Datei" dentro del selector → file-upload de siempre.
  const pickNewFile = () => {
    setPickerOpen(false);
    imageInputRef.current?.click();
  };

  const handlePanelImageUpload = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploadingImage(true);
    try {
      const fd = new FormData();
      fd.append("file", file);
      const res = await fetch("/api/upload", { method: "POST", body: fd });
      const data = await res.json();
      if (data.url) insertImageBlock({ url: data.url });
    } catch (err) {
      console.error("Image upload error:", err);
    } finally {
      setUploadingImage(false);
      insertAtRef.current = null;
      e.target.value = "";
    }
  };

  // Focus management after split/delete/add
  useEffect(() => {
    if (focusTargetRef.current !== null) {
      const idx = focusTargetRef.current;
      const atEnd = focusEndRef.current;
      const caretOffset = focusCaretOffsetRef.current;
      focusTargetRef.current = null;
      focusEndRef.current = false;
      focusCaretOffsetRef.current = null;
      const el = blockRefsArr.current[idx];
      if (el) {
        // preventScroll: sin esto, el navegador hace scroll automático para
        // mostrar el elemento enfocado — en un artículo/poema largo, fusionar
        // o borrar un bloque tiraba la vista arriba de todo (el bloque
        // destino puede estar lejos en el DOM aunque visualmente esté al
        // lado de donde se estaba escribiendo), obligando a volver a
        // scrollear para abajo para seguir. El bloque destino ya suele estar
        // visible (es el de arriba/abajo del que se acaba de editar).
        el.focus({ preventScroll: true });
        if (caretOffset !== null && el.contentEditable === "true") {
          setCaretAtTextOffset(el, caretOffset);
        } else if (atEnd) {
          if (typeof el.setSelectionRange === "function") {
            el.setSelectionRange(el.value.length, el.value.length);
          } else if (el.contentEditable === "true") {
            const r = document.createRange();
            const s = window.getSelection();
            r.selectNodeContents(el);
            r.collapse(false);
            s.removeAllRanges();
            s.addRange(r);
          }
        } else if (typeof el.setSelectionRange === "function") {
          el.setSelectionRange(0, 0);
        }
      }
    }
  });

  // Auto-resize all textareas whenever blocks change
  useEffect(() => {
    if (!blocks) return;
    requestAnimationFrame(() => {
      blockRefsArr.current.forEach((el) => {
        if (el?.tagName === "TEXTAREA") {
          el.style.height = "auto";
          el.style.height = el.scrollHeight + "px";
        }
      });
    });
  }, [blocks]);

  const reset = () => {
    setBlocksSafe(null);
    setPastedHtml("");
    setPastedText("");
    if (textareaRef.current) textareaRef.current.value = "";
  };

  const finalPairs = blocks ? blocksToQa(blocks) : null;
  const hasBlocks = blocks && blocks.length > 0;

  return (
    <div className="fixed inset-0 z-[9999] flex flex-col bg-gray-50">
      {/* Top bar */}
      <div
        className="shrink-0 relative flex items-center justify-end px-6 py-3 border-b border-gray-200 bg-white"
      >
        {/* Logo centrado */}
        <div className="absolute left-1/2 -translate-x-1/2">
          <span
            className="text-xl tracking-tight"
            style={{ fontFamily: "Futura Cyrillic, Arial, sans-serif" }}
          >
            <span className="text-gray-500 font-semibold">publ</span>
            <span className="text-gray-900 font-black">ila</span>
            <span className="text-gray-500 font-semibold">b</span>
          </span>
        </div>

        <div className="flex items-center gap-3">
          {/* DE/ES toggle — always visible if ES content exists */}
          {contentES && (
            <div className="flex items-center rounded overflow-hidden border border-gray-300">
              <button
                type="button"
                onClick={() => switchLang("de")}
                className={`text-xs px-2.5 py-1.5 font-bold transition-colors ${lang === "de" ? "bg-gray-900 text-white" : "text-gray-500 hover:text-gray-900"}`}
              >
                DE
              </button>
              <button
                type="button"
                onClick={() => switchLang("es")}
                className={`text-xs px-2.5 py-1.5 font-bold transition-colors ${lang === "es" ? "bg-[#BD0E0D] text-white" : "text-gray-500 hover:text-gray-900"}`}
              >
                ES
              </button>
            </div>
          )}
          {hasBlocks && (
            <>
              {articleLegacyPath && (
                <a
                  href={`/${lang}${articleLegacyPath}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-xs text-gray-600 hover:text-gray-900 border border-gray-300 hover:border-gray-400 rounded px-3 py-1.5 transition-colors flex items-center gap-1.5"
                >
                  <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                  </svg>
                  Web
                </a>
              )}
              {undoCount > 0 && (
                <button
                  type="button"
                  onMouseDown={(e) => e.preventDefault()}
                  onClick={undoLastInsertion}
                  className="text-xs text-amber-700 hover:text-amber-900 border border-amber-300 hover:border-amber-500 bg-amber-50 rounded px-3 py-1.5 transition-colors"
                  title="Letzte Einfügung aus dem PDF rückgängig machen (⌘Z / Strg+Z)"
                >
                  ↶ Einfügung rückgängig
                </button>
              )}
              <button
                type="button"
                onClick={() => setShowPreview(true)}
                className="text-xs text-gray-600 hover:text-gray-900 border border-gray-300 hover:border-gray-400 rounded px-3 py-1.5 transition-colors"
              >
                Vorschau
              </button>
              <button
                type="button"
                onClick={() => {
                  if (window.confirm("Alles löschen und neu importieren?")) {
                    reset();
                  }
                }}
                className="text-xs text-red-600 hover:text-red-700 border border-red-200 hover:border-red-400 rounded px-3 py-1.5 transition-colors"
                title="Alles löschen"
              >
                🗑 Löschen
              </button>
              <button
                type="button"
                onClick={reset}
                className="text-xs text-gray-600 hover:text-gray-900 border border-gray-300 hover:border-gray-400 rounded px-3 py-1.5 transition-colors"
              >
                + Importieren
              </button>
            </>
          )}
          <button
            type="button"
            onClick={onClose}
            className="w-8 h-8 flex items-center justify-center text-gray-500 hover:text-gray-900 transition-colors"
          >
            <svg
              className="w-5 h-5"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M6 18L18 6M6 6l12 12"
              />
            </svg>
          </button>
        </div>
      </div>

      {/* Body */}
      <div className="flex-1 overflow-hidden flex min-h-0">
        {/* Panel izquierdo (modo split: PDF del módulo from-pdf) + divisor móvil */}
        {leftPanel && (
          <>
            <div
              style={{ width: `${leftPct}%` }}
              className="overflow-hidden shrink-0 flex flex-col min-h-0"
            >
              {leftPanel}
            </div>
            <div
              onMouseDown={dragSplit}
              className="w-1.5 shrink-0 cursor-col-resize bg-gray-200 hover:bg-[#BD0E0D] active:bg-[#BD0E0D] transition-colors"
              title="Ziehen zum Verschieben"
            />
          </>
        )}
        {/* Lado derecho: editor de bloques (envuelto para convivir con el split) */}
        <div className="relative flex-1 overflow-hidden flex min-w-0 min-h-0">
        {/* Columna de la barra de herramientas (desde lg). El bloque de texto
            activo mete la suya por portal en marginSlot; si no hay ninguno, el
            hueco queda vacío y se ve la barra en gris con el aviso. Tiene ancho
            propio para no tapar el texto; con el PDF al lado, solo íconos. */}
        {hasBlocks && (
          <div
            data-compact={!!leftPanel}
            className={`group/bar hidden lg:flex shrink-0 flex-col justify-center pl-2 ${leftPanel ? "w-12" : "w-20"}`}
          >
            <div ref={setMarginSlot} className="peer" />
            <div className="peer-[:not(:empty)]:hidden">
              <FormatBar hint="erst in den Text klicken" />
              <p className="mt-1.5 text-center text-[11px] leading-tight text-gray-600 group-data-[compact=true]/bar:hidden">
                Erst in den Text klicken
              </p>
            </div>
          </div>
        )}
        {/* Paste area — only when no blocks at all (no en modo split) */}
        {!hasBlocks && !leftPanel && (
          <div className="flex-1 flex flex-col items-center justify-center p-8 gap-6">
            <div className="text-center">
              <p className="text-gray-900 text-xl font-bold mb-2">
                Text importieren
              </p>
              <p className="text-gray-500 text-sm">
                Kopiere den Text aus Google Docs, Word oder einer Webseite
                <br />
                und füge ihn unten ein — Fragen werden automatisch erkannt
              </p>
            </div>
            <textarea
              ref={textareaRef}
              onPaste={handlePaste}
              onChange={() => {}}
              placeholder="Strg+V / Cmd+V"
              className="w-full max-w-3xl h-72 bg-white text-gray-800 text-sm border border-gray-200 rounded-xl px-5 py-4 outline-none focus:border-[#BD0E0D] resize-none placeholder:text-gray-400 leading-relaxed shadow-sm"
            />
            {pastedText && (
              <button
                type="button"
                onClick={() => analyse(pastedText, pastedHtml)}
                className="px-6 py-2.5 bg-[#BD0E0D] text-white text-sm font-bold rounded-lg hover:bg-[#a50c0b] transition-colors"
              >
                Analysieren
              </button>
            )}
          </div>
        )}

        {/* Hidden image input */}
        <input
          ref={imageInputRef}
          type="file"
          accept="image/*"
          className="hidden"
          onChange={handlePanelImageUpload}
        />

        {/* Selector de imágenes recortadas del PDF */}
        {pickerOpen && (
          <div
            className="fixed inset-0 z-[60] bg-black/50 flex items-center justify-center p-4"
            onClick={() => !uploadingImage && setPickerOpen(false)}
          >
            <div
              className="bg-white rounded-xl shadow-xl max-w-2xl w-full max-h-[80vh] overflow-y-auto p-5"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between mb-4">
                <h3 className="text-sm font-bold text-gray-800">
                  Bild einfügen
                </h3>
                <button
                  type="button"
                  onClick={() => setPickerOpen(false)}
                  disabled={uploadingImage}
                  className="text-gray-400 hover:text-gray-700 disabled:opacity-40"
                >
                  ✕
                </button>
              </div>
              <p className="text-xs text-gray-500 mb-3">
                Aus dem PDF ausgeschnittene Bilder — anklicken zum Einfügen.
              </p>
              <div className="grid grid-cols-3 sm:grid-cols-4 gap-3">
                {availableImages.map((img) => (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => handlePickAvailable(img)}
                    disabled={uploadingImage}
                    className="group relative border border-gray-200 hover:border-[#BD0E0D] rounded overflow-hidden aspect-square bg-gray-50 disabled:opacity-40"
                    title={img.title || "Bild einfügen"}
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={img.url}
                      alt={img.alt || ""}
                      className="w-full h-full object-contain"
                    />
                  </button>
                ))}
              </div>
              <div className="mt-4 pt-4 border-t border-gray-100 flex items-center justify-between">
                <button
                  type="button"
                  onClick={pickNewFile}
                  disabled={uploadingImage}
                  className="text-xs font-bold text-gray-500 hover:text-blue-600 px-3 py-1.5 border border-gray-300 hover:border-blue-300 rounded disabled:opacity-40"
                >
                  📁 Neue Datei hochladen
                </button>
                {uploadingImage && (
                  <span className="text-xs text-gray-400 flex items-center gap-2">
                    <span className="w-3 h-3 border border-gray-300 border-t-blue-500 rounded-full animate-spin inline-block" />
                    wird eingefügt…
                  </span>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Block editor */}
        {(hasBlocks || leftPanel) && (
          <div
            ref={scrollRef}
            className="flex-1 overflow-y-auto px-4 sm:px-6 py-5 max-w-4xl mx-auto w-full"
          >
            <p className="text-xs text-gray-400 mb-4">
              <span className="text-gray-600 font-semibold">Badge</span> = Typ
              wechseln (<span className="text-[#BD0E0D] font-bold">H3</span> →{" "}
              <span className="text-amber-600 font-bold">H2</span> →{" "}
              <span className="text-amber-600 font-bold">H3</span> →{" "}
              <span className="text-amber-600 font-bold">H4</span> →{" "}
              <span className="text-gray-600">A</span>) · F-Blöcke: H2/H3/H4
              wählen ·{" "}
              <span className="text-[#BD0E0D] font-bold">❝</span> = Zitat/
              Kasten (A ↔ Kasten, eigener Button){" · "}
              <span className="text-gray-600 font-semibold">Enter</span> = neuer
              Block {" · "}
              <span className="text-gray-600 font-semibold">
                Shift+Enter
              </span>{" "}
              in A = Zeilenumbruch
            </p>

            <InsertImageLine
              onInsert={() => triggerImageInsert(0)}
              uploading={uploadingImage}
            />

            {(blocks || []).map((block, i) => {
              const s = BLOCK_STYLES[block.type] || BLOCK_STYLES.answer;
              const blockHl =
                block.headingLevel || (block.type === "question" ? 4 : 3);
              const taSize =
                block.type === "subtitle" || block.type === "question"
                  ? blockHl === 2
                    ? "text-2xl"
                    : blockHl === 3
                      ? "text-xl"
                      : "text-lg"
                  : "text-sm";

              const isInsertStart = insertStartMark?.blockIdx === i;

              return (
                <div
                  key={block.id ?? `${lang}-${i}`}
                  className={`group/row mb-0.5 relative ${isInsertStart ? "ring-2 ring-amber-400" : ""}`}
                  onFocus={() => {
                    lastFocusedBlockRef.current = i;
                    setActiveAnswerIdx(block.type === "answer" ? i : null);
                    // Otro bloque enfocado → la columna de Spalten deja de
                    // ser destino del PDF (y de verse resaltada como tal).
                    if (block.type !== "columns" && lastFocusedColumnRef.current) {
                      lastFocusedColumnRef.current = null;
                      setFocusedColumn(null);
                    }
                  }}
                  onBlur={(e) => {
                    // Si el foco se va afuera de esta fila entera, dejamos de
                    // considerar este bloque "activo" (oculta la toolbar del
                    // margen). Los clicks en la propia mini-toolbar nunca
                    // llegan acá: sus botones usan mousedown+preventDefault,
                    // así que no disparan blur.
                    if (!e.currentTarget.contains(e.relatedTarget)) {
                      setActiveAnswerIdx((cur) => (cur === i ? null : cur));
                    }
                  }}
                >
                  {/* Marca "acá empezó lo último insertado desde el PDF" —
                      solo de edición, no se guarda; la pisa el próximo lote. */}
                  {isInsertStart && (
                    <button
                      type="button"
                      onClick={() => setInsertStartMark(null)}
                      title="Hier begann die letzte Einfügung aus dem PDF — Klick zum Ausblenden"
                      className="absolute -top-2.5 left-2 z-10 flex items-center gap-1 bg-amber-400 text-amber-950 text-[10px] font-bold px-1.5 py-0.5 rounded-full shadow-sm hover:bg-amber-300 transition-colors"
                    >
                      ▸ PDF-Einfügung ✕
                    </button>
                  )}
                  {/* Borrar el bloque entero de un click (Fließtext, Frage,
                      Zwischentitel — imagen/lista/poema ya traen su ✕). Antes
                      había que vaciarlo a mano con Backspace letra por letra. */}
                  {(block.type === "answer" ||
                    block.type === "question" ||
                    block.type === "subtitle") && (
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => deleteBlock(i)}
                      title="Block löschen"
                      className="absolute top-2 right-2 z-10 w-6 h-6 flex items-center justify-center rounded-full text-xs text-gray-400 bg-white/80 border border-gray-200 opacity-0 group-hover/row:opacity-100 group-focus-within/row:opacity-100 hover:text-red-600 hover:border-red-300 transition-opacity"
                    >
                      ✕
                    </button>
                  )}
                  {/* ── IMAGE block ── */}
                  {block.type === "image" && (
                    <div
                      className={`w-full rounded-xl border px-4 py-3 flex items-center gap-3 ${s.rowClass}`}
                    >
                      <span
                        className={`shrink-0 w-8 h-7 flex items-center justify-center rounded font-black text-[9px] ${s.badgeClass}`}
                      >
                        IMG
                      </span>
                      {block.imageUrl && (
                        <img
                          src={block.imageUrl}
                          alt={block.imageAlt}
                          className="h-12 w-16 object-cover rounded border border-blue-200 shrink-0"
                        />
                      )}
                      <div className="flex-1 flex flex-col gap-1 min-w-0">
                        <input
                          type="text"
                          value={block.imageAlt || ""}
                          onChange={(e) =>
                            updateBlockField(i, "imageAlt", e.target.value)
                          }
                          placeholder="Alt-Text…"
                          className="w-full bg-transparent text-blue-900 text-xs outline-none placeholder:text-blue-300 border-b border-blue-200 focus:border-blue-500 pb-0.5"
                        />
                        <input
                          type="text"
                          value={block.imageTitle || ""}
                          onChange={(e) =>
                            updateBlockField(i, "imageTitle", e.target.value)
                          }
                          placeholder="Title (Tooltip)…"
                          className="w-full bg-transparent text-blue-700 text-xs outline-none placeholder:text-blue-300 pb-0.5"
                        />
                      </div>
                      <div className="flex gap-0.5 shrink-0">
                        {IMG_SIZES.map(({ label, value }) => (
                          <button
                            key={value}
                            type="button"
                            onClick={() =>
                              updateBlockField(i, "imageWidth", value)
                            }
                            className={`w-6 h-6 flex items-center justify-center rounded text-[10px] font-bold transition-colors ${(block.imageWidth || "100") === value ? "bg-blue-600 text-white" : "border border-blue-200 text-blue-600 hover:border-blue-400"}`}
                          >
                            {label}
                          </button>
                        ))}
                      </div>
                      {/* Alineación con texto envolvente — S/M/L (desktop) */}
                      {(block.imageWidth === "25" ||
                        block.imageWidth === "50" ||
                        block.imageWidth === "75") && (
                        <div className="flex gap-0.5 shrink-0 border-l border-blue-200 pl-1.5">
                          {[
                            { label: "⬅", value: "left", title: "Links — Text umfließt rechts" },
                            { label: "⬛", value: "center", title: "Zentriert (Block)" },
                            { label: "➡", value: "right", title: "Rechts — Text umfließt links" },
                          ].map(({ label, value, title }) => (
                            <button
                              key={value}
                              type="button"
                              title={title}
                              onClick={() =>
                                updateBlockField(i, "imageAlign", value)
                              }
                              className={`w-6 h-6 flex items-center justify-center rounded text-[10px] font-bold transition-colors ${(block.imageAlign || "center") === value ? "bg-blue-600 text-white" : "border border-blue-200 text-blue-600 hover:border-blue-400"}`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                      )}
                      {/* Reordenar: subir la imagen antes del párrafo que debe envolverla */}
                      <div className="flex gap-0.5 shrink-0 border-l border-blue-200 pl-1.5">
                        <button
                          type="button"
                          title="Nach oben"
                          disabled={i === 0}
                          onClick={() => moveBlock(i, -1)}
                          className="w-6 h-6 flex items-center justify-center rounded text-[11px] font-bold border border-blue-200 text-blue-600 hover:border-blue-400 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                        >
                          ↑
                        </button>
                        <button
                          type="button"
                          title="Nach unten"
                          disabled={i === (blocks?.length ?? 1) - 1}
                          onClick={() => moveBlock(i, 1)}
                          className="w-6 h-6 flex items-center justify-center rounded text-[11px] font-bold border border-blue-200 text-blue-600 hover:border-blue-400 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                        >
                          ↓
                        </button>
                      </div>
                      <button
                        type="button"
                        onClick={() => deleteBlock(i)}
                        className="w-6 h-6 flex items-center justify-center text-blue-400 hover:text-red-500 transition-colors"
                      >
                        ✕
                      </button>
                    </div>
                  )}

                  {/* ── LIST block ── */}
                  {block.type === "list" && (
                    <div
                      className={`w-full rounded-xl border px-4 py-3 ${s.rowClass}`}
                    >
                      <div className="flex items-center gap-2 mb-2">
                        <span
                          className={`shrink-0 w-8 h-7 flex items-center justify-center rounded font-black text-[9px] ${s.badgeClass}`}
                        >
                          {block.ordered ? "OL" : "UL"}
                        </span>
                        <button
                          type="button"
                          onClick={() =>
                            updateBlockField(i, "ordered", !block.ordered)
                          }
                          className="text-xs text-green-700 border border-green-200 rounded px-2 py-0.5 hover:bg-green-100 transition-colors"
                        >
                          {block.ordered ? "• • •" : "1. 2."}
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteBlock(i)}
                          className="ml-auto w-6 h-6 flex items-center justify-center text-green-400 hover:text-red-500 transition-colors"
                        >
                          ✕
                        </button>
                      </div>
                      <div className="space-y-1">
                        {(block.items || [""]).map((item, j) => (
                          <div key={j} className="flex items-center gap-2">
                            <span className="text-green-600 text-xs w-4 shrink-0">
                              {block.ordered ? `${j + 1}.` : "•"}
                            </span>
                            <input
                              type="text"
                              value={item}
                              onChange={(e) =>
                                updateBlockListItem(i, j, e.target.value)
                              }
                              onKeyDown={(e) => {
                                if (e.key === "Enter") {
                                  e.preventDefault();
                                  addBlockListItem(i, j);
                                }
                                if (
                                  e.key === "Backspace" &&
                                  item === "" &&
                                  (block.items?.length ?? 1) > 1
                                ) {
                                  e.preventDefault();
                                  removeBlockListItem(i, j);
                                }
                              }}
                              placeholder={`Punkt ${j + 1}…`}
                              className="flex-1 bg-transparent text-green-900 text-sm outline-none placeholder:text-green-300"
                            />
                            {(block.items?.length ?? 1) > 1 && (
                              <button
                                type="button"
                                onClick={() => removeBlockListItem(i, j)}
                                className="w-5 h-5 text-green-400 hover:text-red-500 text-xs"
                              >
                                ✕
                              </button>
                            )}
                          </div>
                        ))}
                        <button
                          type="button"
                          onClick={() =>
                            addBlockListItem(i, (block.items?.length ?? 1) - 1)
                          }
                          className="text-xs text-green-600 hover:text-green-800 mt-1 transition-colors"
                        >
                          + Punkt
                        </button>
                      </div>
                    </div>
                  )}

                  {/* ── POEM block ── */}
                  {block.type === "poem" && (
                    <div
                      className={`w-full rounded-xl border px-4 py-3 ${s.rowClass}`}
                    >
                      <div className="flex items-center gap-2 mb-2">
                        <span
                          className={`shrink-0 w-8 h-7 flex items-center justify-center rounded font-black text-[9px] ${s.badgeClass}`}
                        >
                          P
                        </span>
                        <span className="text-xs text-purple-600 flex-1">
                          Leerzeile = neue Strophe
                        </span>
                        {/* No hay forma de pararse "antes" del bloque Poem
                            para agregar un Zwischentitel (los botones +T/+F/
                            +A de abajo siempre van al final de todo) — estos
                            dos insertan un subtitle vacío justo arriba/abajo
                            de ESTE poema puntual. */}
                        <button
                          type="button"
                          onClick={() => addBlock("subtitle", i - 1)}
                          title="Überschrift ÜBER diesem Gedicht einfügen"
                          className="px-1.5 h-6 flex items-center justify-center rounded text-[10px] font-bold text-purple-400 hover:text-purple-700 hover:bg-purple-100 transition-colors"
                        >
                          ↑H
                        </button>
                        <button
                          type="button"
                          onClick={() => addBlock("subtitle", i)}
                          title="Überschrift UNTER diesem Gedicht einfügen"
                          className="px-1.5 h-6 flex items-center justify-center rounded text-[10px] font-bold text-purple-400 hover:text-purple-700 hover:bg-purple-100 transition-colors"
                        >
                          ↓H
                        </button>
                        <button
                          type="button"
                          onClick={() => deleteBlock(i)}
                          className="w-6 h-6 flex items-center justify-center text-purple-400 hover:text-red-500 transition-colors"
                        >
                          ✕
                        </button>
                      </div>
                      <textarea
                        ref={(el) => {
                          blockRefsArr.current[i] = el;
                        }}
                        value={block.text || ""}
                        onChange={(e) => updateBlockText(i, e.target.value)}
                        rows={3}
                        placeholder={
                          "Verse eingeben…\n\nLeerzeile = neue Strophe"
                        }
                        className="w-full bg-transparent text-purple-900 text-sm outline-none resize-none leading-relaxed placeholder:text-purple-300 caret-[#BD0E0D]"
                        style={{
                          minHeight: "60px",
                          caretColor: "#BD0E0D",
                          fontFamily: "Georgia, serif",
                        }}
                      />
                    </div>
                  )}

                  {/* ── SPALTEN block (1–3 columnas) ── */}
                  {block.type === "columns" && (
                    <div
                      className={`w-full rounded-xl border px-4 py-3 ${s.rowClass}`}
                    >
                      <div className="flex items-center gap-2 mb-2 flex-wrap">
                        <span
                          className={`shrink-0 w-8 h-7 flex items-center justify-center rounded font-black text-[9px] ${s.badgeClass}`}
                        >
                          SP
                        </span>
                        <div className="flex items-center border border-teal-200 rounded overflow-hidden">
                          {[1, 2, 3].map((n) => (
                            <button
                              key={n}
                              type="button"
                              onClick={() => {
                                const cols = [...(block.cols || ["", ""])];
                                if (n < cols.length) {
                                  if (
                                    (cols.slice(n).some((c) => colPlainText(c).trim()) ||
                                      (block.colImages || []).slice(n).some((ci) => ci?.url)) &&
                                    !window.confirm(
                                      "Die entfernten Spalten haben schon Text oder ein Bild — trotzdem entfernen?",
                                    )
                                  )
                                    return;
                                  cols.length = n;
                                } else {
                                  while (cols.length < n) cols.push("");
                                }
                                setBlocksSafe((prev) =>
                                  prev.map((b, idx) =>
                                    idx === i && b.type === "columns"
                                      ? { ...b, cols, colImages: (b.colImages || []).slice(0, n) }
                                      : b,
                                  ),
                                );
                              }}
                              className={`px-2 h-6 text-[10px] font-bold transition-colors ${
                                (block.cols || []).length === n
                                  ? "bg-teal-600 text-white"
                                  : "text-teal-600 hover:bg-teal-100"
                              }`}
                              title={n === 1 ? "1 Spalte (Kasten mit Rahmen)" : `${n} Spalten`}
                            >
                              {n}
                            </button>
                          ))}
                        </div>
                        <label
                          className="flex items-center gap-1 text-[11px] text-teal-700 cursor-pointer select-none"
                          title="Erster Absatz jeder Spalte (bis zur ersten Leerzeile) = Titel dieser Spalte. In jeder Spalte: Titel schreiben, 2× Enter, dann der Text."
                        >
                          <input
                            type="checkbox"
                            checked={!!block.header}
                            onChange={(e) =>
                              updateBlockField(i, "header", e.target.checked)
                            }
                          />
                          Titel pro Spalte
                        </label>
                        {/* Fließtext: saca los saltos de línea de la maqueta
                            (ver reflowStanza). Al tildarlo reacomoda lo ya
                            cargado; lo que entre después del PDF también. */}
                        <label
                          className="flex items-center gap-1 text-[11px] text-teal-700 cursor-pointer select-none"
                          title="Zeilenumbrüche aus dem PDF entfernen — der Text fließt über die ganze Breite (Leerzeile = neuer Absatz). Nicht für Gedichte."
                        >
                          <input
                            type="checkbox"
                            checked={!!block.prose}
                            onChange={(e) => {
                              const on = e.target.checked;
                              setBlocksSafe((prev) =>
                                prev.map((b, idx) =>
                                  idx === i && b.type === "columns"
                                    ? {
                                        ...b,
                                        prose: on,
                                        cols: on
                                          ? (b.cols || []).map(reflowColHtml)
                                          : b.cols,
                                      }
                                    : b,
                                ),
                              );
                            }}
                          />
                          Fließtext
                        </label>
                        {/* Ancho del recuadro entero (la foto ocupa siempre
                            el ancho del marco) + lado, si es angosto: mismo
                            patrón S/M/L + ⬅⬛➡ que el bloque de imagen. */}
                        <div className="flex items-center border border-teal-200 rounded overflow-hidden">
                          {[
                            ["35", "S"],
                            ["50", "M"],
                            ["75", "L"],
                            ["100", "■"],
                          ].map(([val, label]) => (
                            <button
                              key={val}
                              type="button"
                              onClick={() => updateBlockField(i, "width", val)}
                              title={val === "100" ? "Kasten: volle Breite" : `Kastenbreite ${val} % (mobil immer volle Breite)`}
                              className={`px-2 h-6 text-[10px] font-bold transition-colors ${
                                (block.width || "100") === val
                                  ? "bg-teal-600 text-white"
                                  : "text-teal-600 hover:bg-teal-100"
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                        {(block.width || "100") !== "100" && (
                          <div className="flex items-center border border-teal-200 rounded overflow-hidden">
                            {[
                              ["left", "⬅", "Links — Text umfließt rechts"],
                              ["center", "⬛", "Zentriert (Block)"],
                              ["right", "➡", "Rechts — Text umfließt links"],
                            ].map(([val, label, tip]) => (
                              <button
                                key={val}
                                type="button"
                                title={tip}
                                onClick={() => updateBlockField(i, "align", val)}
                                className={`px-2 h-6 text-[10px] font-bold transition-colors ${
                                  (block.align || "center") === val
                                    ? "bg-teal-600 text-white"
                                    : "text-teal-600 hover:bg-teal-100"
                                }`}
                              >
                                {label}
                              </button>
                            ))}
                          </div>
                        )}
                        <label
                          className="flex items-center gap-1 text-[11px] text-teal-700 cursor-pointer select-none"
                          title="Ohne Rahmen und Innenabstand — z. B. für eine Reihe von Fotos nebeneinander"
                        >
                          <input
                            type="checkbox"
                            checked={!!block.frameless}
                            onChange={(e) =>
                              updateBlockField(i, "frameless", e.target.checked)
                            }
                          />
                          ohne Rahmen
                        </label>
                        <label
                          className="flex items-center gap-1 text-[11px] text-teal-700 cursor-pointer select-none"
                          title="Farbiger Hintergrund (festes Hellgrün) — hebt einen eigenen Text oder eine Fotoserie vom Artikel ab. Zwei Blöcke mit Hintergrund direkt untereinander wirken wie eine Fläche."
                        >
                          <input
                            type="checkbox"
                            checked={!!block.tinted}
                            onChange={(e) =>
                              updateBlockField(i, "tinted", e.target.checked)
                            }
                          />
                          <span className="inline-block w-2.5 h-2.5 border border-teal-300 bg-[#edf4ec]" />
                          Hintergrund
                        </label>
                        {!block.imageUrl && (
                          <button
                            type="button"
                            onClick={() => triggerImageInsert(i + 1, i)}
                            title="Ein Bild über die ganze Breite oben in den Kasten setzen (Kasten mit Foto) — Bilder pro Spalte: Knopf über der jeweiligen Spalte"
                            className="px-2 h-6 rounded border border-teal-200 text-[10px] font-bold text-teal-600 hover:bg-teal-100 transition-colors"
                          >
                            🖼 Bild
                          </button>
                        )}
                        {/* Fließend = un texto partido en columnas (cada
                            columna fluye sola); Nebeneinander = textos en
                            paralelo, estrofa N junto a estrofa N (ver
                            columnsToHtml). Sin `layout` = bloque guardado
                            antes de este selector → alineado. */}
                        {(block.cols || []).length > 1 && (
                        <div className="flex items-center border border-teal-200 rounded overflow-hidden">
                          {[
                            ["flow", "Fließend", "Ein Text, auf Spalten verteilt — jede Spalte fließt für sich (mobil: Spalte 1, dann Spalte 2)"],
                            ["aligned", "Strophen nebeneinander", "Paralleltexte (z. B. Original | Übersetzung): Strophe 1 neben Strophe 1 usw."],
                          ].map(([val, label, tip]) => (
                            <button
                              key={val}
                              type="button"
                              onClick={() => updateBlockField(i, "layout", val)}
                              title={tip}
                              className={`px-2 h-6 text-[10px] font-bold transition-colors ${
                                (block.layout || "aligned") === val
                                  ? "bg-teal-600 text-white"
                                  : "text-teal-600 hover:bg-teal-100"
                              }`}
                            >
                              {label}
                            </button>
                          ))}
                        </div>
                        )}
                        <span className="text-[11px] text-teal-600/80 flex-1 min-w-[12rem]">
                          Spalte anklicken → Text aus dem PDF landet dort ·
                          Leerzeile = neue Strophe · Fett/Kursiv/Link: Text
                          markieren
                          {(block.cols || []).length > 1 &&
                          (block.layout || "aligned") === "aligned"
                            ? " · Strophen werden auf der Seite nebeneinander ausgerichtet"
                            : ""}
                        </span>
                        {/* Reordenar: subir/bajar el Kasten de bloque en bloque
                            (p. ej. hasta el párrafo que debe envolverlo). */}
                        <div className="flex items-center border border-teal-200 rounded overflow-hidden shrink-0">
                          <button
                            type="button"
                            title="Nach oben"
                            disabled={i === 0}
                            onClick={() => moveColumnsBlock(i, -1)}
                            className="px-2 h-6 text-[11px] font-bold text-teal-600 hover:bg-teal-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                          >
                            ↑
                          </button>
                          <button
                            type="button"
                            title="Nach unten"
                            disabled={i === (blocks?.length ?? 1) - 1}
                            onClick={() => moveColumnsBlock(i, 1)}
                            className="px-2 h-6 text-[11px] font-bold text-teal-600 hover:bg-teal-100 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                          >
                            ↓
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => deleteBlock(i)}
                          title="Block löschen"
                          className="w-6 h-6 flex items-center justify-center text-teal-400 hover:text-red-500 transition-colors"
                        >
                          ✕
                        </button>
                      </div>
                      {/* Destino actual del texto del PDF + salida del modo
                          columna (ver endColumnMode). */}
                      {focusedColumn?.blockIdx === i && (
                        <div className="flex items-center gap-2 mb-2 text-[11px]">
                          <span className="px-2 py-0.5 rounded-full bg-teal-600 text-white font-bold">
                            📥 PDF →{" "}
                            {focusedColumn.col === "title"
                              ? "Überschrift"
                              : `Spalte ${focusedColumn.col + 1}`}
                          </span>
                          <button
                            type="button"
                            onMouseDown={(e) => e.preventDefault()}
                            onClick={() => endColumnMode(i)}
                            className="px-2 py-0.5 rounded-full border border-teal-300 text-teal-700 hover:bg-teal-100 transition-colors"
                            title="Text aus dem PDF wieder als normale Blöcke einfügen — direkt unter dieser Tabelle (Esc)"
                          >
                            ✕ Weiter unter der Tabelle
                          </button>
                        </div>
                      )}
                      {/* Foto del Kasten (opcional): va arriba de todo, dentro
                          del marco. Bildunterschrift = alt, Bildnachweis = title
                          (así los arma wrapInlineImagesWithCaption). */}
                      {block.imageUrl && (
                        <div className="flex items-center gap-3 mb-2">
                          <img
                            src={block.imageUrl}
                            alt={block.imageAlt || ""}
                            className="h-12 w-16 object-cover rounded border border-teal-200 shrink-0"
                          />
                          <div className="flex-1 flex flex-col gap-1 min-w-0">
                            <input
                              type="text"
                              value={block.imageAlt || ""}
                              onChange={(e) => updateBlockField(i, "imageAlt", e.target.value)}
                              placeholder="Bildunterschrift…"
                              className="w-full bg-transparent text-teal-900 text-xs outline-none placeholder:text-teal-300 border-b border-teal-200 focus:border-teal-500 pb-0.5"
                            />
                            <input
                              type="text"
                              value={block.imageTitle || ""}
                              onChange={(e) => updateBlockField(i, "imageTitle", e.target.value)}
                              placeholder="Bildnachweis…"
                              className="w-full bg-transparent text-teal-700 text-xs outline-none placeholder:text-teal-300 pb-0.5"
                            />
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              setBlocksSafe((prev) =>
                                prev.map((b, idx) =>
                                  idx === i && b.type === "columns"
                                    ? { ...b, imageUrl: "", imageAlt: "", imageTitle: "" }
                                    : b,
                                ),
                              )
                            }
                            title="Bild aus dem Kasten entfernen"
                            className="w-6 h-6 flex items-center justify-center text-teal-400 hover:text-red-500 transition-colors shrink-0"
                          >
                            ✕
                          </button>
                        </div>
                      )}
                      {/* Título de toda la tabla (opcional, ancho completo). */}
                      <div className="flex items-center gap-2 mb-2">
                        <input
                          type="text"
                          value={block.title || ""}
                          onFocus={() => {
                            lastFocusedColumnRef.current = { blockIdx: i, col: "title" };
                            setFocusedColumn({ blockIdx: i, col: "title" });
                          }}
                          onChange={(e) => updateBlockField(i, "title", e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Escape") {
                              e.preventDefault();
                              e.stopPropagation();
                              endColumnMode(i);
                            }
                          }}
                          placeholder="Überschrift der Tabelle (optional)"
                          className={`flex-1 min-w-0 bg-white/70 text-teal-950 font-bold outline-none rounded border px-2 py-1 placeholder:font-normal placeholder:text-teal-300 caret-[#BD0E0D] transition-colors ${
                            (block.titleLevel || 4) === 2
                              ? "text-lg"
                              : (block.titleLevel || 4) === 3
                                ? "text-base"
                                : "text-sm"
                          } ${
                            focusedColumn?.blockIdx === i && focusedColumn?.col === "title"
                              ? "border-teal-500 ring-2 ring-teal-200"
                              : "border-teal-100"
                          }`}
                        />
                        <div className="flex items-center gap-1 shrink-0">
                          {[2, 3, 4].map((hl) => (
                            <button
                              key={hl}
                              type="button"
                              onClick={() => updateBlockField(i, "titleLevel", hl)}
                              className={`px-2 h-6 rounded text-[10px] font-bold border transition-colors ${
                                (block.titleLevel || 4) === hl
                                  ? "bg-teal-600 text-white border-teal-600"
                                  : "border-teal-200 text-teal-600 hover:bg-teal-100"
                              }`}
                              title={`Überschrift als H${hl}`}
                            >
                              H{hl}
                            </button>
                          ))}
                        </div>
                      </div>
                      <div
                        className="grid gap-3"
                        style={{
                          gridTemplateColumns: `repeat(${(block.cols || []).length || 2}, minmax(0, 1fr))`,
                        }}
                      >
                        {(block.cols || ["", ""]).map((colText, c) => {
                          const isTarget =
                            focusedColumn?.blockIdx === i &&
                            focusedColumn?.col === c;
                          const colImg = block.colImages?.[c];
                          return (
                            <div key={c} className="flex flex-col gap-1.5 min-w-0">
                              {/* Foto de esta columna (opcional): sale arriba
                                  del texto, lado a lado con las de las otras
                                  columnas. Pie = alt, crédito = title. */}
                              {colImg?.url ? (
                                <div className="flex items-start gap-2">
                                  <img
                                    src={colImg.url}
                                    alt={colImg.alt || ""}
                                    className="h-12 w-12 object-cover rounded border border-teal-200 shrink-0"
                                  />
                                  <div className="flex-1 flex flex-col gap-1 min-w-0">
                                    <input
                                      type="text"
                                      value={colImg.alt || ""}
                                      onChange={(e) => updateColImage(i, c, { alt: e.target.value })}
                                      placeholder="Bildunterschrift…"
                                      className="w-full bg-transparent text-teal-900 text-xs outline-none placeholder:text-teal-300 border-b border-teal-200 focus:border-teal-500 pb-0.5"
                                    />
                                    <input
                                      type="text"
                                      value={colImg.title || ""}
                                      onChange={(e) => updateColImage(i, c, { title: e.target.value })}
                                      placeholder="Bildnachweis…"
                                      className="w-full bg-transparent text-teal-700 text-xs outline-none placeholder:text-teal-300 pb-0.5"
                                    />
                                  </div>
                                  <button
                                    type="button"
                                    onClick={() => updateColImage(i, c, null)}
                                    title="Bild aus dieser Spalte entfernen"
                                    className="w-6 h-6 flex items-center justify-center text-teal-400 hover:text-red-500 transition-colors shrink-0"
                                  >
                                    ✕
                                  </button>
                                </div>
                              ) : (
                                <button
                                  type="button"
                                  onClick={() => triggerImageInsert(i + 1, i, c)}
                                  title={`Bild über Spalte ${c + 1} setzen`}
                                  className="self-start px-2 h-6 rounded border border-teal-200 text-[10px] font-bold text-teal-600 hover:bg-teal-100 transition-colors"
                                >
                                  🖼 Bild in Spalte {c + 1}
                                </button>
                              )}
                            <ColumnEditor
                              editorRef={(el) => {
                                if (c === 0) blockRefsArr.current[i] = el;
                              }}
                              value={colText || ""}
                              marginSlot={marginSlot}
                              placeholder={`Spalte ${c + 1}`}
                              highlighted={isTarget}
                              onEscape={() => endColumnMode(i)}
                              onFocusCol={() => {
                                lastFocusedColumnRef.current = { blockIdx: i, col: c };
                                setFocusedColumn({ blockIdx: i, col: c });
                              }}
                              onChange={(html) =>
                                setBlocksSafe((prev) =>
                                  prev.map((b, idx) => {
                                    if (idx !== i || b.type !== "columns") return b;
                                    const cols = [...(b.cols || ["", ""])];
                                    cols[c] = html;
                                    return { ...b, cols };
                                  }),
                                )
                              }
                            />
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}

                  {/* ── ANSWER block (contenteditable + toolbar) ── */}
                  {block.type === "answer" && (
                    <div
                      className={`w-full rounded-xl border px-4 py-3 transition-colors flex items-start gap-3 ${s.rowClass}`}
                    >
                      <div className="shrink-0 flex flex-col items-center gap-1">
                        <button
                          type="button"
                          onClick={() => cycleBlockType(i)}
                          title="Typ wechseln (A → F → H2 → H3 → H4 → A)"
                          className={`mt-0.5 w-7 h-7 flex items-center justify-center rounded-full text-xs font-black transition-opacity hover:opacity-75 ${s.badgeClass}`}
                        >
                          {s.badge}
                        </button>
                        <button
                          type="button"
                          onClick={() => toggleBlockKasten(i)}
                          title="Zitat / Kasten (A ↔ Kasten, directo en los dos sentidos)"
                          className={`w-7 h-7 flex items-center justify-center rounded-full text-xs transition-opacity hover:opacity-75 ${
                            block.quote
                              ? "bg-white text-[#BD0E0D] border-2 border-[#BD0E0D]"
                              : "bg-gray-100 text-gray-400 border border-gray-200"
                          }`}
                        >
                          ❝
                        </button>
                      </div>
                      <DarkAnswerBlock
                        value={block.text}
                        onChange={(html) => updateBlockText(i, html)}
                        onDelete={() => deleteBlock(i)}
                        marginSlot={marginSlot}
                        isActive={activeAnswerIdx === i}
                        availableImages={availableImages}
                        onInsertAvailable={onInsertAvailable}
                        onRef={(el) => {
                          blockRefsArr.current[i] = el;
                        }}
                        onSplit={(beforeHtml, afterHtml) => {
                          // Enter parte el bloque en el caret: el resto del texto
                          // baja a un bloque nuevo (así aparece el InsertImageLine
                          // entre ambos para insertar una imagen). Shift+Enter =
                          // salto suave dentro del bloque; Backspace al inicio los
                          // vuelve a unir (onMergeUp).
                          setBlocksSafe((prev) => {
                            const next = [...prev];
                            next[i] = { ...next[i], text: beforeHtml };
                            next.splice(i + 1, 0, {
                              type: "answer",
                              text: afterHtml,
                            });
                            return next;
                          });
                          focusTargetRef.current = i + 1;
                          // Partir un bloque corre los índices de todo lo que
                          // viene después — la marca "PDF-Einfügung" (índice
                          // fijo) quedaría señalando otro bloque.
                          setInsertStartMark(null);
                        }}
                        onMergeUp={
                          i === 0
                            ? null
                            : (html) => {
                                // Un Kasten (bloque con quote) nunca se fusiona
                                // con su vecino por teclado: el Fließtext
                                // quedaba metido en el recuadro (o al revés).
                                // Se deshace con ❝. No hace nada.
                                if (blocks[i]?.quote || blocks[i - 1]?.quote) return;
                                setBlocksSafe((prev) => {
                                  if (i === 0) return prev;
                                  const prevBlock = prev[i - 1];
                                  // Solo permitir merge si el bloque anterior es
                                  // también "answer" (contentEditable). Si es un
                                  // heading/question/list/etc., concatenar HTML a
                                  // su texto plano rompe el contenido.
                                  if (prevBlock.type !== "answer") return prev;
                                  const next = [...prev];
                                  next[i - 1] = {
                                    ...prevBlock,
                                    text: mergeAnswerHtml(
                                      prevBlock.text || "",
                                      html,
                                    ),
                                  };
                                  next.splice(i, 1);
                                  return next;
                                });
                                // Caret en el punto de unión (fin del texto que
                                // ya tenía el bloque anterior), AFTER re-render.
                                const tmp = document.createElement("div");
                                tmp.innerHTML = blocks[i - 1]?.text || "";
                                const prevText = tmp.textContent || "";
                                const addTmp = document.createElement("div");
                                addTmp.innerHTML = html;
                                // mergeAnswerHtml mete un espacio en la unión
                                // si las dos puntas son texto: el caret va
                                // DESPUÉS de ese espacio, si no un Shift+Enter
                                // ahí deja la línea nueva empezando con &nbsp;.
                                const addedSpace =
                                  /\S$/.test(prevText) &&
                                  /^\S/.test(addTmp.textContent || "");
                                focusTargetRef.current = i - 1;
                                focusCaretOffsetRef.current =
                                  prevText.length + (addedSpace ? 1 : 0);
                                // Fusionar quita un bloque del medio — el
                                // índice fijo de "PDF-Einfügung" quedaría
                                // señalando el bloque que se corrió a ese
                                // lugar, no el que realmente se insertó.
                                setInsertStartMark(null);
                              }
                        }
                      />
                    </div>
                  )}

                  {/* ── QUESTION / SUBTITLE blocks (textarea) ── */}
                  {(block.type === "question" || block.type === "subtitle") && (
                    <div
                      className={`w-full rounded-xl border px-4 py-3 transition-colors flex items-start gap-3 ${s.rowClass}`}
                    >
                      <button
                        type="button"
                        onClick={() => cycleBlockType(i)}
                        title="Typ wechseln"
                        className={`shrink-0 mt-0.5 w-7 h-7 flex items-center justify-center rounded-full text-xs font-black transition-opacity hover:opacity-75 ${s.badgeClass}`}
                      >
                        {`H${block.headingLevel || (block.type === "question" ? 4 : 3)}`}
                      </button>
                      <div className="flex-1 flex flex-col gap-2">
                        <textarea
                          ref={(el) => {
                            blockRefsArr.current[i] = el;
                          }}
                          value={block.text}
                          onChange={(e) => updateBlockText(i, e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && !e.shiftKey) {
                              e.preventDefault();
                              splitBlock(i, e.target.selectionStart);
                            }
                            if (e.key === "Backspace" && block.text === "") {
                              e.preventDefault();
                              deleteBlock(i);
                            } else if (
                              e.key === "Backspace" &&
                              block.type === "subtitle" &&
                              e.target.selectionStart === 0 &&
                              e.target.selectionEnd === 0 &&
                              i > 0 &&
                              blocks[i - 1]?.type === "answer"
                            ) {
                              // Caret al inicio de un Zwischentitel → revertir:
                              // sumar su texto al bloque de respuesta anterior.
                              e.preventDefault();
                              const subtitleText = block.text;
                              setBlocksSafe((prev) => {
                                const next = [...prev];
                                const prevBlock = next[i - 1];
                                next[i - 1] = {
                                  ...prevBlock,
                                  text: mergeAnswerHtml(
                                    prevBlock.text || "",
                                    `<p>${escapeHtml(subtitleText)}</p>`,
                                  ),
                                };
                                next.splice(i, 1);
                                return next;
                              });
                              const tmp = document.createElement("div");
                              tmp.innerHTML = blocks[i - 1]?.text || "";
                              focusTargetRef.current = i - 1;
                              focusCaretOffsetRef.current = (
                                tmp.textContent || ""
                              ).length;
                            }
                          }}
                          rows={1}
                          className={`w-full bg-transparent outline-none resize-none leading-relaxed overflow-hidden font-bold caret-[#BD0E0D] ${taSize} ${s.textClass}`}
                          style={{ minHeight: "22px", caretColor: "#BD0E0D" }}
                        />
                        <div className="flex items-center gap-1">
                          {[2, 3, 4].map((hl) => {
                            const isActive = blockHl === hl;
                            const activeClass =
                              block.type === "subtitle"
                                ? "bg-amber-500 text-white"
                                : "bg-[#BD0E0D] text-white";
                            return (
                              <button
                                key={hl}
                                type="button"
                                onClick={() =>
                                  setBlocksSafe((prev) =>
                                    prev.map((b, idx) =>
                                      idx === i
                                        ? { ...b, headingLevel: hl }
                                        : b,
                                    ),
                                  )
                                }
                                title={`H${hl}`}
                                className={`w-7 h-5 flex items-center justify-center rounded text-[9px] font-black transition-colors ${isActive ? activeClass : "text-gray-500 border border-gray-300 hover:border-gray-500 hover:text-gray-800"}`}
                              >
                                H{hl}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  )}

                  <InsertImageLine
                    onInsert={() => triggerImageInsert(i + 1)}
                    uploading={uploadingImage}
                  />
                </div>
              );
            })}

            {/* Bottom bar: add buttons + save */}
            <div className="sticky bottom-0 bg-gray-50/95 backdrop-blur-sm border-t border-gray-200 pt-3 pb-3 flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => addBlock("question", blocks.length - 1)}
                className="border border-dashed border-[#BD0E0D]/30 hover:border-[#BD0E0D] text-[#BD0E0D]/70 hover:text-[#BD0E0D] rounded-lg py-2 px-4 text-xs font-bold transition-colors"
              >
                + F
              </button>
              <button
                type="button"
                onClick={() => addBlock("answer", blocks.length - 1)}
                className="border border-dashed border-gray-300 hover:border-gray-500 text-gray-500 hover:text-gray-800 rounded-lg py-2 px-4 text-xs font-bold transition-colors"
              >
                + A
              </button>
              <button
                type="button"
                onMouseDown={(e) => {
                  // Conservar la selección del contenteditable: el foco del botón
                  // la colapsaría. Solo preventDefault si hay algo seleccionado.
                  const sel = window.getSelection();
                  if (
                    sel &&
                    sel.rangeCount > 0 &&
                    !sel.isCollapsed &&
                    sel.toString().trim()
                  ) {
                    e.preventDefault();
                  }
                }}
                onClick={() => convertSelectionToSubtitle()}
                className="border border-dashed border-amber-300 hover:border-amber-500 text-amber-600 hover:text-amber-700 rounded-lg py-2 px-4 text-xs font-bold transition-colors"
                title="Markierten Text als Zwischentitel — oder leeren Zwischentitel anhängen"
              >
                + T
              </button>
              <button
                type="button"
                onClick={() => addBlock("list", blocks.length - 1)}
                className="border border-dashed border-green-300 hover:border-green-500 text-green-600 hover:text-green-700 rounded-lg py-2 px-4 text-xs font-bold transition-colors"
              >
                ☰ Liste
              </button>
              <button
                type="button"
                onClick={() => addBlock("columns", blocks.length - 1)}
                className="border border-dashed border-teal-300 hover:border-teal-500 text-teal-600 hover:text-teal-700 rounded-lg py-2 px-4 text-xs font-bold transition-colors"
                title="2–3 Spalten nebeneinander (z. B. Gedicht Original | Übersetzung)"
              >
                ▥ Spalten
              </button>
              <div className="flex-1" />
              <button
                type="button"
                onClick={() => onImport(finalPairs, blocks, lang)}
                className={`py-2 px-6 text-white font-bold rounded-xl transition-colors text-sm shadow-sm ${lang === "es" ? "bg-blue-600 hover:bg-blue-700" : "bg-[#BD0E0D] hover:bg-[#a50c0b]"}`}
              >
                {lang === "es" ? "💾 Guardar ES" : "Speichern"}
              </button>
            </div>
          </div>
        )}
        </div>
      </div>

      {/* ── Vorschau: el artículo completo como sale en la web ── */}
      {/* Antes tenía su propia copia del formateo (desincronizada de la web) y
          borraba todas las clases del HTML — Poem, Spalten, links a Dossiers
          salían distinto. Ahora usa ArticlePreview: mismo formateo que la
          página pública (src/lib/articleRender.js) y mismo marco. */}
      {showPreview && finalPairs && (
        <div className="fixed inset-0 z-[10000] flex flex-col bg-white dark:bg-[#0a0a0a]">
          <div className="shrink-0 flex items-center justify-between px-6 py-3 border-b border-gray-200 bg-white">
            <span className="text-sm font-semibold text-gray-500">
              Vorschau — so erscheint der Artikel auf der Website
            </span>
            <button
              type="button"
              onClick={() => setShowPreview(false)}
              className="text-xs text-gray-500 hover:text-gray-900 border border-gray-300 rounded px-3 py-1.5 transition-colors"
            >
              ✕ Schließen
            </button>
          </div>
          <div className="flex-1 overflow-y-auto">
            <ArticlePreview
              title={articleTitle}
              subtitle={articleSubtitle}
              {...(previewMeta || {})}
              locale={lang}
              bodyHtml={qaToHtml(finalPairs)}
            />
          </div>
        </div>
      )}

      {/* Lang switch splash */}
      {langSplash && (
        <div
          className={`fixed inset-0 z-[99999] flex flex-col items-center justify-center transition-opacity duration-300 ${langSplashFading ? "opacity-0" : "opacity-100"}`}
          style={{ background: "#0d0d0d" }}
        >
          <span className="text-5xl tracking-tight select-none" style={{ fontFamily: "Futura Cyrillic, Arial, sans-serif" }}>
            <span className="text-gray-400 font-semibold">publ</span>
            <span className="text-white font-black">ila</span>
            <span className="text-gray-400 font-semibold">b</span>
          </span>
          <span className="mt-3 text-xs font-bold tracking-widest uppercase" style={{ color: lang === "de" ? "#9ca3af" : "#3b82f6" }}>
            {lang === "de" ? "→ Español" : "→ Deutsch"}
          </span>
        </div>
      )}
    </div>
  );
}

// ── Dossier modal ─────────────────────────────────────────────────────────

function DossierModal({ editions, loading, onSelect, onClose }) {
  return (
    <div
      className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/50"
      onClick={onClose}
    >
      <div
        className="bg-white rounded-xl shadow-xl p-6 w-full max-w-sm mx-4 flex flex-col"
        style={{ maxHeight: "60vh" }}
        onClick={(e) => e.stopPropagation()}
      >
        <h3 className="font-bold text-gray-900 mb-4 text-sm">
          📕 ila Dossier verlinken
        </h3>
        {loading ? (
          <div className="flex justify-center py-8">
            <div className="w-6 h-6 border-2 border-gray-200 border-t-[#BD0E0D] rounded-full animate-spin" />
          </div>
        ) : (
          <div className="overflow-y-auto flex-1 space-y-0.5">
            {editions.map((edition) => (
              <button
                key={edition.id}
                type="button"
                onClick={() => onSelect(edition)}
                className="w-full text-left px-3 py-2 rounded-lg hover:bg-gray-100 transition-colors text-sm"
              >
                <span className="font-bold text-[#BD0E0D]">
                  ila {edition.number}
                </span>
                <span className="text-gray-600 ml-2 text-xs">
                  {edition.title}
                </span>
              </button>
            ))}
          </div>
        )}
        <button
          type="button"
          onClick={onClose}
          className="mt-4 text-xs text-gray-400 hover:text-gray-600 self-end"
        >
          Abbrechen
        </button>
      </div>
    </div>
  );
}

// ── Rich answer field (contenteditable + mini toolbar) ────────────────────

function RichAnswerField({ value, onChange }) {
  const divRef = useRef(null);
  const mountedRef = useRef(false);
  const savedRangeRef = useRef(null);
  const [showDossier, setShowDossier] = useState(false);
  const [editions, setEditions] = useState([]);
  const [loadingEditions, setLoadingEditions] = useState(false);

  // Set initial HTML once on mount
  useEffect(() => {
    if (!mountedRef.current && divRef.current) {
      mountedRef.current = true;
      const html = value || "";
      // Wrap plain text in <p> so Enter creates new paragraphs
      const hasBlock = /<(p|div|ul|ol|h[1-6])\b/i.test(html);
      divRef.current.innerHTML = html && !hasBlock ? `<p>${html}</p>` : html;
    }
  }, []);

  // Sync when value is updated externally (e.g. undo/redo from parent)
  useEffect(() => {
    if (divRef.current && document.activeElement !== divRef.current) {
      const html = value || "";
      const hasBlock = /<(p|div|ul|ol|h[1-6])\b/i.test(html);
      divRef.current.innerHTML = html && !hasBlock ? `<p>${html}</p>` : html;
    }
  }, [value]);

  const saveSelection = () => {
    const sel = window.getSelection();
    if (sel && sel.rangeCount > 0) {
      savedRangeRef.current = sel.getRangeAt(0).cloneRange();
    }
  };

  const restoreSelection = () => {
    const sel = window.getSelection();
    if (sel && savedRangeRef.current) {
      sel.removeAllRanges();
      sel.addRange(savedRangeRef.current);
      return true;
    }
    return false;
  };

  const exec = (cmd, arg = null) => {
    // Ver comentario en el exec del bloque de respuesta: priorizar selección viva
    // y forzar styleWithCSS=false para que bold/italic sean toggleables.
    const sel = window.getSelection();
    const liveInDiv =
      sel && sel.rangeCount > 0 && divRef.current?.contains(sel.anchorNode);
    if (!liveInDiv && !restoreSelection()) divRef.current?.focus();
    document.execCommand("styleWithCSS", false, false);
    document.execCommand(cmd, false, arg);
    if (onChange) onChange(divRef.current.innerHTML);
  };

  const handleLink = (e) => {
    e.preventDefault();
    saveSelection();
    const url = prompt("URL eingeben:");
    if (!url) return;
    const full = url.startsWith("http") ? url : `https://${url}`;
    restoreSelection();
    document.execCommand("createLink", false, full);
    // External links: open in new tab
    divRef.current.querySelectorAll("a:not(.ila-dossier)").forEach((a) => {
      a.setAttribute("target", "_blank");
      a.setAttribute("rel", "noopener noreferrer");
    });
    if (onChange) onChange(divRef.current.innerHTML);
  };

  const handleDossierClick = async (e) => {
    e.preventDefault();
    saveSelection();
    if (editions.length === 0) {
      setLoadingEditions(true);
      try {
        const res = await fetch("/api/editions");
        const data = await res.json();
        setEditions(data.sort((a, b) => b.number - a.number));
      } catch {}
      setLoadingEditions(false);
    }
    setShowDossier(true);
  };

  const handleDossierSelect = (edition) => {
    setShowDossier(false);
    restoreSelection() || divRef.current?.focus();
    const sel = window.getSelection();
    const hasSelection = sel && sel.rangeCount > 0 && !sel.isCollapsed;
    const href = `/editions/${edition.id}`;
    if (hasSelection) {
      document.execCommand("createLink", false, href);
      divRef.current
        .querySelectorAll(`a[href="${href}"]`)
        .forEach((a) => a.classList.add("ila-dossier"));
    } else {
      document.execCommand(
        "insertHTML",
        false,
        `<a href="${href}" class="ila-dossier">ila ${edition.number}</a>`,
      );
    }
    if (onChange) onChange(divRef.current.innerHTML);
  };

  const btnBase =
    "w-6 h-6 flex items-center justify-center rounded text-xs text-gray-400 hover:bg-gray-100 transition-colors";

  return (
    <div className="flex-1 flex flex-col gap-1 min-w-0">
      {/* Mini toolbar */}
      <div className="flex items-center gap-0.5 pb-1 border-b border-gray-100">
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            exec("bold");
          }}
          className={`${btnBase} font-black hover:text-gray-800`}
          title="Fett (Strg+B)"
        >
          B
        </button>
        <button
          type="button"
          onMouseDown={(e) => {
            e.preventDefault();
            exec("italic");
          }}
          className={`${btnBase} italic font-semibold hover:text-gray-800`}
          title="Kursiv (Strg+I)"
        >
          I
        </button>
        <span className="w-px h-4 bg-gray-200 mx-0.5" />
        <button
          type="button"
          onMouseDown={handleLink}
          className={`${btnBase} hover:text-blue-600`}
          title="Link einfügen"
        >
          🔗
        </button>
        <button
          type="button"
          onMouseDown={handleDossierClick}
          className={`${btnBase} hover:text-[#BD0E0D]`}
          title="ila Dossier verlinken"
        >
          📕
        </button>
      </div>

      {/* Contenteditable answer area */}
      <div
        ref={divRef}
        contentEditable
        suppressContentEditableWarning
        onInput={() => onChange && onChange(divRef.current.innerHTML)}
        onPaste={(e) => {
          e.preventDefault();
          const text = e.clipboardData.getData("text/plain");
          document.execCommand("insertText", false, text);
        }}
        className="text-gray-800 text-sm outline-none leading-relaxed prose prose-sm max-w-none caret-[#BD0E0D]"
        style={{ minHeight: "72px", caretColor: "#BD0E0D" }}
      />

      {showDossier && (
        <DossierModal
          editions={editions}
          loading={loadingEditions}
          onSelect={handleDossierSelect}
          onClose={() => setShowDossier(false)}
        />
      )}
    </div>
  );
}

// ── List block card ───────────────────────────────────────────────────────

function QAListBlock({ pair, index, total, onChange, onRemove, onMove }) {
  const itemRefs = useRef([]);
  const focusNext = useRef(null);

  useEffect(() => {
    if (focusNext.current !== null) {
      itemRefs.current[focusNext.current]?.focus();
      focusNext.current = null;
    }
  });

  const updateItem = (idx, val) => {
    const next = [...pair.items];
    next[idx] = val;
    onChange(pair.id, "items", next);
  };

  const addItem = (afterIdx) => {
    const next = [...pair.items];
    next.splice(afterIdx + 1, 0, "");
    onChange(pair.id, "items", next);
    focusNext.current = afterIdx + 1;
  };

  const removeItem = (idx) => {
    if (pair.items.length <= 1) return;
    onChange(
      pair.id,
      "items",
      pair.items.filter((_, i) => i !== idx),
    );
    focusNext.current = Math.max(0, idx - 1);
  };

  return (
    <div className="border border-green-200 rounded-lg overflow-hidden bg-green-50 shadow-sm">
      <div className="bg-green-50 border-b border-green-200 px-4 py-2 flex items-center gap-2">
        <span className="text-xs font-black uppercase tracking-widest text-green-700 shrink-0">
          {pair.ordered ? "OL" : "UL"}
        </span>
        <button
          type="button"
          onClick={() => onChange(pair.id, "ordered", !pair.ordered)}
          className="text-xs text-green-600 border border-green-300 rounded px-2 py-0.5 hover:bg-green-100 transition-colors"
          title="Typ wechseln"
        >
          {pair.ordered ? "1. 2. 3. →" : "• • • →"}{" "}
          {pair.ordered ? "• • •" : "1. 2. 3."}
        </button>
        <div className="flex items-center gap-1 ml-auto shrink-0">
          <button
            type="button"
            onClick={() => onMove(index, -1)}
            disabled={index === 0}
            className="w-6 h-6 flex items-center justify-center text-green-400 hover:text-green-700 disabled:opacity-30 rounded transition-colors"
          >
            ▲
          </button>
          <button
            type="button"
            onClick={() => onMove(index, 1)}
            disabled={index === total - 1}
            className="w-6 h-6 flex items-center justify-center text-green-400 hover:text-green-700 disabled:opacity-30 rounded transition-colors"
          >
            ▼
          </button>
          <button
            type="button"
            onClick={() => onRemove(pair.id)}
            className="w-6 h-6 flex items-center justify-center text-green-400 hover:text-red-500 rounded transition-colors"
          >
            ✕
          </button>
        </div>
      </div>
      <div className="px-4 py-3 space-y-1">
        {pair.items.map((item, idx) => (
          <div key={idx} className="flex items-center gap-2">
            <span className="text-gray-400 text-xs w-5 shrink-0 text-right">
              {pair.ordered ? `${idx + 1}.` : "•"}
            </span>
            <input
              ref={(el) => {
                itemRefs.current[idx] = el;
              }}
              type="text"
              value={item}
              onChange={(e) => updateItem(idx, e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  addItem(idx);
                }
                if (
                  e.key === "Backspace" &&
                  item === "" &&
                  pair.items.length > 1
                ) {
                  e.preventDefault();
                  removeItem(idx);
                }
              }}
              placeholder={`Punkt ${idx + 1}…`}
              className="flex-1 bg-transparent text-gray-800 text-sm outline-none placeholder:text-gray-400"
            />
            {pair.items.length > 1 && (
              <button
                type="button"
                onClick={() => removeItem(idx)}
                className="w-5 h-5 flex items-center justify-center text-gray-300 hover:text-red-400 text-xs transition-colors shrink-0"
              >
                ✕
              </button>
            )}
          </div>
        ))}
        <button
          type="button"
          onClick={() => addItem(pair.items.length - 1)}
          className="text-xs text-green-600 hover:text-green-800 flex items-center gap-1 mt-1 transition-colors"
        >
          + Punkt hinzufügen
        </button>
      </div>
    </div>
  );
}

// ── Poem block card ───────────────────────────────────────────────────────

function QAPoemBlock({ pair, index, total, onChange, onRemove, onMove }) {
  const textRef = useRef(null);
  useAutoResize(textRef);

  return (
    <div className="border border-purple-200 rounded-lg overflow-hidden bg-purple-50 shadow-sm">
      <div className="bg-purple-50 border-b border-purple-200 px-4 py-2 flex items-center gap-2">
        <span className="text-xs font-black uppercase tracking-widest text-purple-700 shrink-0">
          POEM
        </span>
        <span className="text-xs text-purple-400 flex-1">
          Leerzeile = Strophenende
        </span>
        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onMove(index, -1)}
            disabled={index === 0}
            className="w-6 h-6 flex items-center justify-center text-purple-400 hover:text-purple-700 disabled:opacity-30 rounded transition-colors"
          >
            ▲
          </button>
          <button
            type="button"
            onClick={() => onMove(index, 1)}
            disabled={index === total - 1}
            className="w-6 h-6 flex items-center justify-center text-purple-400 hover:text-purple-700 disabled:opacity-30 rounded transition-colors"
          >
            ▼
          </button>
          <button
            type="button"
            onClick={() => onRemove(pair.id)}
            className="w-6 h-6 flex items-center justify-center text-purple-400 hover:text-red-500 rounded transition-colors"
          >
            ✕
          </button>
        </div>
      </div>
      <div className="px-4 py-3">
        <textarea
          ref={textRef}
          value={pair.text || ""}
          onChange={(e) => onChange(pair.id, "text", e.target.value)}
          placeholder={"Verse eingeben…\n\nLeerzeile = neue Strophe"}
          rows={4}
          className="w-full bg-transparent text-gray-800 text-sm outline-none resize-none leading-relaxed placeholder:text-gray-400"
          style={{
            minHeight: "80px",
            fontFamily: "Georgia, 'Times New Roman', serif",
          }}
        />
      </div>
    </div>
  );
}

// ── Image block card ──────────────────────────────────────────────────────

function ImageBlock({ pair, index, total, onChange, onRemove, onMove }) {
  return (
    <div className="border border-blue-200 rounded-lg overflow-hidden bg-blue-50 shadow-sm">
      <div className="px-4 py-2.5 flex items-center gap-3">
        <span className="text-xs font-black uppercase tracking-widest text-blue-600 shrink-0">
          IMG
        </span>
        {pair.imageUrl && (
          <img
            src={pair.imageUrl}
            alt={pair.imageAlt}
            className="h-10 w-14 object-cover rounded border border-blue-200 shrink-0"
          />
        )}
        <div className="flex-1 flex flex-col gap-1 min-w-0">
          <input
            type="text"
            value={pair.imageAlt}
            onChange={(e) => onChange(pair.id, "imageAlt", e.target.value)}
            placeholder="Alt-Text (Beschreibung)…"
            className="w-full bg-white border border-blue-200 rounded px-2 py-1 text-xs text-gray-700 outline-none focus:border-blue-400"
          />
          <input
            type="text"
            value={pair.imageTitle || ""}
            onChange={(e) => onChange(pair.id, "imageTitle", e.target.value)}
            placeholder="Title (Tooltip)…"
            className="w-full bg-white border border-blue-100 rounded px-2 py-1 text-xs text-gray-500 outline-none focus:border-blue-300"
          />
        </div>
        {/* Size */}
        <div className="flex gap-0.5 shrink-0">
          {IMG_SIZES.map(({ label, value }) => (
            <button
              key={value}
              type="button"
              onClick={() => onChange(pair.id, "imageWidth", value)}
              className={`w-6 h-6 flex items-center justify-center rounded text-[10px] font-bold transition-colors ${
                (pair.imageWidth || "100") === value
                  ? "bg-blue-600 text-white"
                  : "bg-white border border-blue-200 text-blue-400 hover:border-blue-400"
              }`}
            >
              {label}
            </button>
          ))}
        </div>
        <span className="w-px h-4 bg-blue-200 mx-1" />
        <button
          type="button"
          onClick={() => onMove(index, -1)}
          disabled={index === 0}
          className="w-6 h-6 flex items-center justify-center text-blue-300 hover:text-blue-600 disabled:opacity-30 rounded transition-colors"
        >
          ▲
        </button>
        <button
          type="button"
          onClick={() => onMove(index, 1)}
          disabled={index === total - 1}
          className="w-6 h-6 flex items-center justify-center text-blue-300 hover:text-blue-600 disabled:opacity-30 rounded transition-colors"
        >
          ▼
        </button>
        <button
          type="button"
          onClick={() => onRemove(pair.id)}
          className="w-6 h-6 flex items-center justify-center text-blue-300 hover:text-red-500 rounded transition-colors"
        >
          ✕
        </button>
      </div>
    </div>
  );
}

// ── Individual Q&A pair card ──────────────────────────────────────────────

function QAPair({ pair, index, total, onChange, onRemove, onMove }) {
  // ── Subtitle (T) variant ──────────────────────────────────────────────
  if (pair.isSubtitle) {
    return (
      <div className="border border-amber-200 rounded-lg overflow-hidden bg-amber-50 shadow-sm">
        <div className="px-4 py-2.5 flex items-center gap-2">
          <span className="text-xs font-black uppercase tracking-widest text-amber-600 shrink-0">
            T
          </span>
          <input
            type="text"
            value={pair.question}
            onChange={(e) => onChange(pair.id, "question", e.target.value)}
            placeholder="Zwischentitel eingeben…"
            className="flex-1 bg-transparent text-gray-800 font-bold text-sm outline-none placeholder:text-gray-400 placeholder:font-normal"
          />
          <div className="flex items-center gap-1 shrink-0 ml-2">
            <button
              type="button"
              onClick={() => onMove(index, -1)}
              disabled={index === 0}
              className="w-6 h-6 flex items-center justify-center text-amber-400 hover:text-amber-700 disabled:opacity-30 rounded transition-colors"
              title="Nach oben"
            >
              ▲
            </button>
            <button
              type="button"
              onClick={() => onMove(index, 1)}
              disabled={index === total - 1}
              className="w-6 h-6 flex items-center justify-center text-amber-400 hover:text-amber-700 disabled:opacity-30 rounded transition-colors"
              title="Nach unten"
            >
              ▼
            </button>
            <button
              type="button"
              onClick={() => onRemove(pair.id)}
              className="w-6 h-6 flex items-center justify-center text-amber-400 hover:text-red-500 rounded transition-colors"
              title="Entfernen"
            >
              ✕
            </button>
          </div>
        </div>
      </div>
    );
  }

  // ── Q&A variant ────────────────────────────────────────────────────────
  const size = pair.size || "m";
  const questionTextSize =
    size === "s" ? "text-xs" : size === "l" ? "text-base" : "text-sm";

  return (
    <div className="border border-gray-200 rounded-lg overflow-hidden bg-white shadow-sm">
      {/* Question */}
      <div className="bg-gray-50 border-b border-gray-200 px-4 py-2 flex items-center gap-2">
        <span className="text-xs font-bold uppercase tracking-widest text-[#BD0E0D] shrink-0">
          F {index + 1}
        </span>
        <input
          type="text"
          value={pair.question}
          onChange={(e) => onChange(pair.id, "question", e.target.value)}
          placeholder="Frage eingeben…"
          className={`flex-1 bg-transparent text-gray-900 font-bold outline-none placeholder:text-gray-400 placeholder:font-normal ${questionTextSize}`}
        />
        <div className="flex items-center gap-1 shrink-0 ml-2">
          <button
            type="button"
            onClick={() => onMove(index, -1)}
            disabled={index === 0}
            className="w-6 h-6 flex items-center justify-center text-gray-400 hover:text-gray-700 disabled:opacity-30 rounded transition-colors"
            title="Nach oben"
          >
            ▲
          </button>
          <button
            type="button"
            onClick={() => onMove(index, 1)}
            disabled={index === total - 1}
            className="w-6 h-6 flex items-center justify-center text-gray-400 hover:text-gray-700 disabled:opacity-30 rounded transition-colors"
            title="Nach unten"
          >
            ▼
          </button>
          <button
            type="button"
            onClick={() => onRemove(pair.id)}
            className="w-6 h-6 flex items-center justify-center text-gray-400 hover:text-red-500 rounded transition-colors"
            title="Entfernen"
          >
            ✕
          </button>
        </div>
      </div>

      {/* Answer */}
      <div className="px-4 py-3 flex gap-2">
        <span className="text-xs font-bold uppercase tracking-widest text-gray-400 pt-1 shrink-0 w-6">
          A
        </span>
        <RichAnswerField
          value={pair.answer}
          onChange={(html) => onChange(pair.id, "answer", html)}
        />
      </div>
    </div>
  );
}

// ── Preview ───────────────────────────────────────────────────────────────

function Preview({ pairs }) {
  const html = qaToHtml(pairs);
  return (
    <div
      className="prose prose-sm max-w-none text-gray-800 text-sm leading-relaxed"
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

// ── Main component ────────────────────────────────────────────────────────

export default function InterviewEditor({
  value,
  onChange,
  onUrlInserted,
  title,
  subtitle,
  articleLegacyPath,
  articleId,
  hasSpanishContent,
  contentES,
  onChangeES,
  // Imágenes ya disponibles (p. ej. recortadas de un PDF) que se pueden insertar
  // inline sin volver a subirlas. Cada una: { id, url, title, alt }.
  // `onInsertAvailable(id)` debe subir/persistir y devolver la URL final (o null).
  availableImages = [],
  onInsertAvailable,
  // Modo split (from-pdf): abre el publilab a pantalla completa con un panel a la
  // izquierda (`leftPanel`, p. ej. el PDF) y divisor móvil, sin la pantalla de
  // bienvenida ni la card de preview. `apiRef.current` expone { appendText,
  // appendHeading } para insertar la selección del PDF como bloques.
  splitMode = false,
  leftPanel = null,
  apiRef = null,
  previewMeta = null,
  onClose,
}) {
  const [pairs, setPairs] = useState(() => htmlToQa(value));
  const [showPastePanel, setShowPastePanel] = useState(false);
  const [lastBlocks, setLastBlocks] = useState(null);
  const [showSplash, setShowSplash] = useState(false);
  const [splashFading, setSplashFading] = useState(false);

  // When content is loaded externally (edit page), sync once
  const initializedRef = useRef(false);
  useEffect(() => {
    if (!initializedRef.current && value) {
      initializedRef.current = true;
      setPairs(htmlToQa(value));
    }
  }, [value]);

  // Emit HTML whenever pairs change
  useEffect(() => {
    onChange(qaToHtml(pairs));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pairs]);

  const handleImportFromPaste = (importedPairs, blocks, lang) => {
    const html = qaToHtml(importedPairs);
    if (lang === "es") {
      onChangeES && onChangeES(html);
    } else {
      setPairs(importedPairs);
      setLastBlocks(blocks ?? null);
      if (onUrlInserted) {
        importedPairs.forEach((p) => {
          if ((p.isImage || p.isColumnsBlock) && p.imageUrl) onUrlInserted(p.imageUrl);
          if (p.isColumnsBlock)
            (p.columnsImages || []).forEach((ci) => ci?.url && onUrlInserted(ci.url));
        });
      }
    }
    setShowPastePanel(false);
  };

  const questionCount = pairs.filter(
    (p) =>
      !p.isSubtitle &&
      !p.isImage &&
      !p.isListBlock &&
      !p.isPoemBlock &&
      !p.isColumnsBlock,
  ).length;
  const blockCount = pairs.length;
  const hasContent = pairs.some(
    (p) =>
      p.question ||
      p.answer ||
      p.isImage ||
      p.isListBlock ||
      p.isPoemBlock ||
      p.isColumnsBlock,
  );

  const openEditor = () => {
    setShowSplash(true);
    setSplashFading(false);
    setTimeout(() => setSplashFading(true), 2600);
    setTimeout(() => setShowPastePanel(true), 2400);
    setTimeout(() => setShowSplash(false), 3400);
  };

  // Modo split: el publilab ES la pantalla completa (sin splash ni card).
  if (splitMode) {
    return (
      <PasteImportPanel
        onImport={(importedPairs, blocks, lang) => {
          // Emitir el HTML de inmediato: onClose desmonta el editor antes de que
          // el effect [pairs] dispare onChange, así que propagamos aquí de forma
          // sincrónica para no perder el cuerpo recién compuesto.
          if (lang === "es") {
            onChangeES && onChangeES(qaToHtml(importedPairs));
          } else {
            onChange(qaToHtml(importedPairs));
          }
          handleImportFromPaste(importedPairs, blocks, lang);
          onClose && onClose();
        }}
        onClose={() => onClose && onClose()}
        initialBlocks={hasContent ? pairsToBlocks(pairs) : []}
        articleTitle={title}
        articleSubtitle={subtitle}
        articleLegacyPath={articleLegacyPath}
        articleId={articleId}
        hasSpanishContent={hasSpanishContent}
        contentES={contentES}
        availableImages={availableImages}
        onInsertAvailable={onInsertAvailable}
        leftPanel={leftPanel}
        apiRef={apiRef}
        previewMeta={previewMeta}
      />
    );
  }

  return (
    <div className="space-y-2">
      {/* Fullscreen publisher panel */}
      {showPastePanel && (
        <PasteImportPanel
          onImport={handleImportFromPaste}
          onClose={() => setShowPastePanel(false)}
          initialBlocks={
            lastBlocks ?? (hasContent ? pairsToBlocks(pairs) : null)
          }
          articleTitle={title}
          articleSubtitle={subtitle}
          articleLegacyPath={articleLegacyPath}
          articleId={articleId}
          hasSpanishContent={hasSpanishContent}
          contentES={contentES}
          availableImages={availableImages}
          onInsertAvailable={onInsertAvailable}
          leftPanel={leftPanel}
          apiRef={apiRef}
          previewMeta={previewMeta}
        />
      )}

      {/* Clickable preview area — THE main entry point */}
      <div
        onClick={openEditor}
        className="relative group border-2 border-dashed border-gray-200 hover:border-[#BD0E0D] rounded-xl cursor-pointer transition-colors overflow-hidden"
        style={{ minHeight: "160px" }}
      >
        {/* Edit overlay */}
        <div className="absolute inset-0 bg-transparent group-hover:bg-black/[0.02] transition-colors rounded-xl pointer-events-none" />
        <div className="absolute top-3 right-3 z-10 opacity-0 group-hover:opacity-100 transition-opacity">
          <span className="bg-[#BD0E0D] text-white text-xs font-bold px-3 py-1.5 rounded-lg shadow">
            ✏️ Bearbeiten
          </span>
        </div>

        {hasContent ? (
          <div className="p-5 pointer-events-none">
            {/* Summary bar */}
            <div className="flex items-center gap-3 mb-3 text-xs text-gray-400">
              <span
                className="inline-flex items-baseline"
                style={{ fontFamily: "Futura Cyrillic, Arial, sans-serif" }}
              >
                <span className="text-gray-400 font-normal text-xs">publ</span>
                <span className="font-black text-xs text-gray-700">ila</span>
                <span className="text-gray-400 font-normal text-xs">b</span>
              </span>
              <span className="text-[#BD0E0D] font-bold">
                {questionCount} F
              </span>
              {pairs.filter((p) => p.isSubtitle).length > 0 && (
                <span className="text-amber-500 font-bold">
                  {pairs.filter((p) => p.isSubtitle).length} T
                </span>
              )}
              <span>{blockCount} Blöcke</span>
            </div>
            {/* HTML preview */}
            <div className="prose prose-sm max-w-none text-gray-700 text-sm leading-relaxed line-clamp-[12]">
              <Preview pairs={pairs} />
            </div>
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center h-full py-12 gap-3 text-center">
            <span className="text-4xl">✍️</span>
            <p className="text-gray-500 font-semibold text-sm">
              Klicken zum Schreiben
            </p>
            <p
              className="text-gray-400 text-xs"
              style={{ fontFamily: "Futura Cyrillic, Arial, sans-serif" }}
            >
              Öffnet den <span className="font-normal">publ</span>
              <span className="font-black text-gray-500">ila</span>
              <span className="font-normal">b</span> — Vollbild-Editor
            </p>
          </div>
        )}
      </div>

      {/* publilab splash overlay */}
      {showSplash && (
        <>
          <style>{`
            @keyframes plb-reveal {
              from { clip-path: inset(110% 0 0 0); transform: translateY(12px); }
              to   { clip-path: inset(0% 0 0 0);   transform: translateY(0); }
            }
            @keyframes plb-line {
              from { transform: scaleX(0); opacity: 0; }
              to   { transform: scaleX(1); opacity: 1; }
            }
            @keyframes plb-sub {
              from { opacity: 0; letter-spacing: 0.25em; }
              to   { opacity: 0.35; letter-spacing: 0.45em; }
            }
            @keyframes plb-progress {
              0%   { width: 0%; }
              15%  { width: 28%; }
              35%  { width: 52%; }
              60%  { width: 74%; }
              80%  { width: 88%; }
              95%  { width: 96%; }
              100% { width: 100%; }
            }
            @keyframes plb-progress-glow {
              0%, 100% { opacity: 0.7; }
              50%       { opacity: 1; }
            }
          `}</style>
          <div
            className={`fixed inset-0 z-[9999] flex flex-col items-center justify-center transition-opacity duration-[700ms] ${splashFading ? "opacity-0" : "opacity-100"}`}
            style={{ background: "#0d0d0d" }}
          >
            {/* Logo */}
            <div style={{ overflow: "hidden", paddingBottom: "4px" }}>
              <span
                className="select-none"
                style={{
                  fontFamily: "Futura Cyrillic, Arial, sans-serif",
                  fontSize: "88px",
                  lineHeight: 1,
                  letterSpacing: "-0.02em",
                  display: "inline-block",
                  animation:
                    "plb-reveal 0.65s cubic-bezier(0.16,1,0.3,1) 0.05s both",
                }}
              >
                <span style={{ color: "#6b7280", fontWeight: 600 }}>publ</span>
                <span style={{ color: "#ffffff", fontWeight: 900 }}>ila</span>
                <span style={{ color: "#6b7280", fontWeight: 600 }}>b</span>
              </span>
            </div>

            {/* Thin line */}
            <div
              style={{
                marginTop: "14px",
                width: "80px",
                height: "1px",
                background:
                  "linear-gradient(90deg, transparent, #ffffff60, transparent)",
                transformOrigin: "center",
                animation:
                  "plb-line 0.5s cubic-bezier(0.16,1,0.3,1) 0.45s both",
              }}
            />

            {/* Tagline */}
            <div
              style={{
                marginTop: "14px",
                color: "#fff",
                fontSize: "10px",
                fontWeight: 600,
                textTransform: "uppercase",
                animation: "plb-sub 0.6s cubic-bezier(0.16,1,0.3,1) 0.55s both",
              }}
            >
              publilabor editorial v.1.4
            </div>

            {/* Progress bar */}
            <div
              style={{
                marginTop: "32px",
                width: "160px",
                height: "2px",
                background: "rgba(255,255,255,0.1)",
                borderRadius: "99px",
                overflow: "hidden",
                animation: "plb-sub 0.4s ease 0.7s both",
              }}
            >
              <div
                style={{
                  height: "100%",
                  background: "linear-gradient(90deg, #ffffff80, #ffffff)",
                  borderRadius: "99px",
                  animation:
                    "plb-progress 2.4s cubic-bezier(0.4,0,0.2,1) 0.7s both, plb-progress-glow 0.8s ease-in-out 0.7s infinite",
                  boxShadow: "0 0 8px rgba(255,255,255,0.4)",
                }}
              />
            </div>
          </div>
        </>
      )}
    </div>
  );
}
