// Imagen final de ila Stories: la plantilla, dibujada a 1080 px, sale como JPG.
// JPG y no PNG: Instagram convierte todo a JPG y con fotos pesa mucho menos.
import { getFontEmbedCSS, toCanvas } from "html-to-image";

const QUALITY = 0.95;
const PHOTO_MAX = 2160; // el doble del lienzo alcanza; las originales pesan de más

const toBlob = (canvas) =>
  new Promise((resolve, reject) =>
    canvas.toBlob(
      (blob) => (blob ? resolve(blob) : reject(new Error("toBlob"))),
      "image/jpeg",
      QUALITY,
    ),
  );

// La foto va incrustada: así un fallo de descarga es un error visible y no una
// imagen final con un hueco.
export async function loadPhoto(url, signal) {
  const res = await fetch(url, { signal });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const bitmap = await createImageBitmap(await res.blob());
  const { width, height } = bitmap;
  const scale = Math.min(1, PHOTO_MAX / Math.max(width, height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#1f2937"; // fondo de las fotos con transparencia
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return {
    url,
    src: canvas.toDataURL("image/jpeg", QUALITY),
    ratio: width / height,
  };
}

let fontCss; // una vez por visita: son siempre las mismas fuentes

export async function nodeToJpg(node, name) {
  await document.fonts.ready;
  await Promise.all([...node.querySelectorAll("img")].map((i) => i.decode()));
  fontCss ??= await getFontEmbedCSS(node);
  const options = {
    width: node.offsetWidth,
    height: node.offsetHeight,
    pixelRatio: 1,
    fontEmbedCSS: fontCss,
  };
  // Safari deja las fotos en blanco la primera vez que dibuja.
  if (/^((?!chrome|crios|android).)*safari/i.test(navigator.userAgent))
    await toCanvas(node, options);
  const blob = await toBlob(await toCanvas(node, options));
  return new File([blob], name, { type: "image/jpeg" });
}
