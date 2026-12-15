// Plantillas de ila Stories (historia 1080×1920 y post 1080×1350).
// Todo se mide en px del lienzo de 1080 y se pasa a `cqw`, así la misma
// plantilla sirve de vista previa y de imagen final (`final`: sin las guías).
// Los textos van en el idioma del artículo (`article.lang`), no en el del panel:
// son contenido para el Instagram de ila.

const WORDS = {
  de: { by: "von", number: "Nr.", readMore: "Weiterlesen" },
  es: { by: "por", number: "N.º", readMore: "Seguir leyendo" },
};

const px = (n) => `${n / 10.8}cqw`;
const WIDE = 1.2; // desde esta proporción la foto va a todo el ancho

// En las historias Instagram tapa arriba (barras, perfil) y abajo (respuesta). Se
// deja libre lo que pide un teléfono 9:16, el caso más exigente; en los más altos
// sobra lugar. Ningún texto, logo ni enlace puede entrar en esas dos franjas.
const SAFE = 250;

const byLength = (text, steps) =>
  (steps.find(([max]) => text.length <= max) || steps[steps.length - 1])[1];

// Logo de la cabecera de la web (IlaLogo50, tamaño compacto) como un solo SVG,
// para que escale con el lienzo. Las letras son trazos, no texto: la cabecera las
// dibuja con Futura Cyrillic Heavy instalada en el equipo (y la ı de Helvetica), y
// con la Futura de la web salen más gruesas y con la i más baja. El mapa, al
// revés, es el punto de la i. El 50 es del aniversario 2026: para sacarlo basta
// SHOW_50 = false.
const SHOW_50 = true;
const LOGO_ILA =
  "M9.82 36.07H18.29V68H9.82ZM26.07 24.26H34.71V68H26.07ZM62.19 44.24V41.24H70.83V68H62.19V64.76Q59.49 68.9 54.27 68.9Q48.09 68.9 44.25 64.82Q40.35 60.68 40.35 54.8Q40.35 48.14 44.49 44Q48.15 40.34 53.79 40.34Q59.31 40.34 62.19 44.24ZM55.95 47.78Q53.13 47.78 51.21 49.7Q49.23 51.68 49.23 54.56Q49.23 57.44 51.03 59.36Q53.01 61.46 56.13 61.46Q58.77 61.46 60.63 59.6Q62.73 57.62 62.73 54.56Q62.73 51.5 60.75 49.64Q58.83 47.78 55.95 47.78Z";
const LOGO_50 =
  "M57.86 22.48V25.08H53.36L53 26.86Q53.56 26.76 54.1 26.76Q56.24 26.76 57.5 28.06Q58.72 29.28 58.72 31.28Q58.72 33.36 57.36 34.72Q55.94 36.12 53.32 36.12Q50.76 36.12 48.88 34.66L49.58 31.8Q50.2 32.5 50.86 32.9Q51.76 33.48 52.88 33.48Q54.1 33.48 54.78 32.94Q55.56 32.34 55.56 31.26Q55.56 30.3 54.88 29.7Q54.08 29 52.66 29Q51.22 29 49.94 29.7L51.3 22.48ZM71.48 29.16Q71.48 32.84 69.56 34.74Q68.14 36.12 65.98 36.12Q63.86 36.12 62.44 34.74Q60.52 32.84 60.52 29.16Q60.52 25.42 62.44 23.56Q63.86 22.18 65.98 22.18Q68.14 22.18 69.56 23.56Q71.48 25.42 71.48 29.16ZM64.76 25.32Q63.64 26.42 63.64 29.14Q63.64 31.88 64.76 32.98Q65.28 33.48 66 33.48Q66.72 33.48 67.24 32.98Q68.36 31.88 68.36 29.14Q68.36 26.42 67.24 25.32Q66.72 24.82 66 24.82Q65.28 24.82 64.76 25.32Z";

function Logo({ width }) {
  return (
    <IlaMark style={{ width: px(width), height: px((width * 51) / 66) }} />
  );
}

// El mismo logo, para usarlo fuera de las plantillas (p. ej. la página de links):
// el tamaño lo da quien lo usa, con className o style.
export function IlaMark({ className = "", style }) {
  return (
    <svg
      viewBox="6 18 66 51"
      role="img"
      aria-label="ila"
      className={`block flex-none ${className}`}
      style={style}
      fill="#fff"
    >
      <path d={LOGO_ILA} />
      <image
        href="/logo/Lateinamerika_ohne_Grenzen_weiss.png"
        x="6"
        y="12"
        width="12"
        height="26"
        transform="translate(12 25) scale(-1 -1) rotate(-27) translate(-12 -25)"
      />
      {SHOW_50 && <path d={LOGO_50} />}
    </svg>
  );
}

// Lo que Instagram pone encima, en tenue: solo para la vista previa.
function InstagramGuide() {
  const bar = { height: px(6), borderRadius: px(3) };
  return (
    <div aria-hidden="true" className="absolute inset-0 z-20 opacity-40">
      <div
        className="absolute inset-x-0 flex"
        style={{ top: px(36), padding: `0 ${px(30)}`, gap: px(10) }}
      >
        {[0, 1, 2].map((i) => (
          <span key={i} className="flex-1 bg-current" style={bar} />
        ))}
      </div>
      <div
        className="absolute flex items-center"
        style={{ top: px(76), left: px(36), gap: px(24) }}
      >
        <span
          className="rounded-full bg-current"
          style={{ width: px(84), height: px(84) }}
        />
        <span
          className="bg-current"
          style={{ width: px(230), height: px(24), borderRadius: px(12) }}
        />
      </div>
      <div
        className="absolute rounded-full border-current"
        style={{
          left: px(36),
          right: px(220),
          bottom: px(60),
          height: px(110),
          borderWidth: px(4),
        }}
      />
    </div>
  );
}

function Canvas({ kind, style, guide, children }) {
  return (
    <div className="w-full" style={{ containerType: "inline-size" }}>
      <div
        className="relative flex flex-col overflow-hidden"
        style={{ height: px(kind === "story" ? 1920 : 1350), ...style }}
      >
        {children}
        {guide && <InstagramGuide />}
      </div>
    </div>
  );
}

// En la imagen final no se ve, pero conserva su lugar: ahí va el enlace.
function LinkGuide({ label, hidden, style }) {
  return (
    <div
      className="flex items-center justify-center border-dashed border-current font-semibold opacity-60"
      style={{
        width: px(560),
        height: px(110),
        borderWidth: px(4),
        fontSize: px(34),
        visibility: hidden ? "hidden" : "visible",
        ...style,
      }}
    >
      {label}
    </div>
  );
}

function Photo({ src, height, wide, credit }) {
  return (
    <div
      className="relative min-h-0 overflow-hidden bg-gray-800"
      // Con textos largos la foto cede alto: el texto nunca se sale del lienzo.
      style={{ flex: `0 1 ${height}` }}
    >
      {src && !wide && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt=""
          className="absolute inset-0 h-full w-full scale-125 object-cover opacity-75"
          style={{ filter: `blur(${px(40)})` }}
        />
      )}
      {src && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={src}
          alt=""
          className={`absolute inset-0 h-full w-full ${wide ? "object-cover" : "object-contain"}`}
        />
      )}
      {credit && (
        <span
          className="absolute bottom-0 right-0 max-w-[80%] truncate bg-black/60 text-white"
          style={{ fontSize: px(24), padding: `${px(6)} ${px(16)}` }}
        >
          {credit}
        </span>
      )}
    </div>
  );
}

// Comienzo del artículo en el lugar que sobra; lo que no entra se desvanece. Si
// no entran tres renglones no aparece: el bloque no cabe en la columna, pasa a
// la siguiente (flex-wrap) y queda recortado.
function Opening({ text, story, lang }) {
  if (!text) return null;
  const size = story ? 38 : 31;
  const fade = `linear-gradient(to bottom, #000 calc(100% - ${px(size * 2.4)}), transparent)`;
  return (
    <div
      className="flex flex-col flex-wrap overflow-hidden"
      style={{ flex: "1 1 0px", minHeight: 0 }}
    >
      <div className="w-full" style={{ height: px(story ? 36 : 22) }} />
      <div
        lang={lang}
        className="w-full hyphens-auto overflow-hidden"
        style={{
          flex: "1 1 0px",
          minHeight: px(size * 1.5 * 3),
          fontSize: px(size),
          lineHeight: 1.5,
          maskImage: fade,
          WebkitMaskImage: fade,
        }}
      >
        {text.split("\n\n").map((paragraph, i) => (
          <p key={i} style={{ marginTop: i ? px(size * 0.6) : 0 }}>
            {paragraph}
          </p>
        ))}
      </div>
    </div>
  );
}

// `red`: el post con fondo rojo (la historia ya lo es siempre).
export function ArticleTemplate({
  kind,
  article,
  issue,
  linkGuide,
  red,
  final,
}) {
  const { title, subtitle, authors, image, ratio, credit, opening } = article;
  const words = WORDS[article.lang];
  const story = kind === "story";
  const wide = ratio >= WIDE;
  const roomy = wide && (story || ratio > 1.45);

  const titleSize = byLength(
    title,
    story
      ? wide
        ? [
            [26, 124],
            [45, 90],
            [60, 80],
            [999, 70],
          ]
        : [
            [26, 120],
            [45, 96],
            [999, 74],
          ]
      : roomy
        ? [
            [26, 118],
            [45, 96],
            [999, 72],
          ]
        : [
            [26, 88],
            [45, 80],
            [999, 62],
          ],
  );
  const photoHeight = wide
    ? // En el post, como mucho 720 px: una 4:3 pierde un 11 % y el texto respira.
      px(Math.max(720, story ? 1080 / Math.min(ratio, 1.5) : 0))
    : px(story ? 860 : 800);

  const text = (
    <>
      {story && (
        <p
          className="font-semibold"
          style={{ fontSize: px(34), lineHeight: 1.3, marginBottom: px(14) }}
        >
          {issue.number ? `${words.number} ${issue.number} · ` : ""}
          {issue.date}
        </p>
      )}
      <p
        lang={article.lang}
        className="text-balance break-words font-oswald font-semibold"
        style={{ fontSize: px(titleSize), lineHeight: 1.1 }}
      >
        {title.replace("(-", "(‑")}
      </p>
      {subtitle && (
        <p
          className="text-pretty font-semibold"
          style={{
            fontSize: px(story ? 40 : 37),
            lineHeight: 1.32,
            marginTop: px(story ? 28 : 18),
          }}
        >
          {subtitle}
        </p>
      )}
      {authors && (
        <p
          className="opacity-85"
          style={{
            fontSize: px(story ? 36 : 31),
            lineHeight: 1.35,
            marginTop: px(story ? 26 : 18),
          }}
        >
          {words.by} {authors}
        </p>
      )}
      <Opening text={opening} story={story} lang={article.lang} />
    </>
  );

  if (story) {
    return (
      <Canvas
        kind={kind}
        guide={linkGuide && !final}
        style={{ background: "#BD0E0D", color: "#fff", paddingTop: px(SAFE) }}
      >
        {/* El logo cuelga de la franja roja sobre la foto, como en el post. */}
        <div
          className="absolute z-10 bg-[#BD0E0D]"
          style={{
            top: px(SAFE - 1),
            left: px(72 - 21),
            padding: `0 ${px(21)} ${px(21)}`,
          }}
        >
          <Logo width={170} />
        </div>
        <Photo src={image} height={photoHeight} wide={wide} credit={credit} />
        <div
          className="flex flex-col"
          style={{
            flex: "1 0 auto",
            padding: `${px(wide ? 44 : 36)} ${px(72)} ${px(SAFE)}`,
          }}
        >
          {text}
          {linkGuide && (
            <LinkGuide
              label={linkGuide}
              hidden={final}
              style={{ flex: "none", marginTop: px(36) }}
            />
          )}
        </div>
      </Canvas>
    );
  }

  return (
    <Canvas
      kind={kind}
      style={
        red
          ? { background: "#BD0E0D", color: "#fff" }
          : { background: "#fff", color: "#1f2937" }
      }
    >
      <div
        className="absolute top-0 z-10 bg-[#BD0E0D]"
        style={{ left: px(56), padding: px(21) }}
      >
        <Logo width={150} />
      </div>
      <Photo src={image} height={photoHeight} wide={wide} credit={credit} />
      <div
        className="flex flex-col"
        style={{
          flex: "1 0 auto",
          padding: `${px(40)} ${px(56)} ${px(96)}`,
        }}
      >
        {text}
      </div>
      <div
        className={`absolute inset-x-0 bottom-0 flex items-center justify-between font-semibold ${
          red ? "bg-white text-[#BD0E0D]" : "bg-[#BD0E0D] text-white"
        }`}
        style={{ height: px(72), padding: `0 ${px(56)}`, fontSize: px(28) }}
      >
        <span>
          ila {issue.number || "online"} · {issue.date}
        </span>
        <span>www.ila-web.de</span>
      </div>
    </Canvas>
  );
}

// Artículo sin foto: la portada del dossier, difuminada, queda de fondo y el
// espacio es para el texto. Lo que no entra se desvanece, nunca se corta en seco.
export function TextTemplate({ kind, article, issue, linkGuide, final }) {
  const { title, subtitle, authors, image, opening } = article;
  const words = WORDS[article.lang];
  const story = kind === "story";
  const side = px(story ? 72 : 56);
  const titleSize = byLength(
    title,
    story
      ? [
          [26, 132],
          [45, 104],
          [70, 88],
          [999, 72],
        ]
      : [
          [26, 104],
          [45, 84],
          [70, 72],
          [999, 60],
        ],
  );

  return (
    <Canvas
      kind={kind}
      guide={linkGuide && !final}
      style={{ background: "#1f2937", color: "#fff" }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={image}
        alt=""
        className="absolute inset-0 h-full w-full scale-110 object-cover"
        style={{ filter: `blur(${px(22)})` }}
      />
      <div className="absolute inset-0 bg-black/65" />
      <div
        className="relative flex flex-none items-end justify-between"
        style={{ padding: `0 ${side}` }}
      >
        <div
          className="bg-[#BD0E0D]"
          style={{ padding: `${px(story ? SAFE : 21)} ${px(21)} ${px(21)}` }}
        >
          <Logo width={story ? 190 : 150} />
        </div>
        <span
          className="font-semibold"
          style={{ fontSize: px(story ? 34 : 30), paddingBottom: px(21) }}
        >
          {issue.number ? `${words.number} ${issue.number} · ` : ""}
          {issue.date}
        </span>
      </div>
      <div
        className="relative flex min-h-0 flex-1 flex-col"
        style={{
          padding: `${px(story ? 64 : 40)} ${side} ${px(story ? 0 : 30)}`,
        }}
      >
        <p
          lang={article.lang}
          className="flex-none text-balance break-words font-oswald font-semibold"
          style={{ fontSize: px(titleSize), lineHeight: 1.1 }}
        >
          {title.replace("(-", "(‑")}
        </p>
        {subtitle && (
          <p
            className="flex-none text-pretty font-semibold"
            style={{
              fontSize: px(story ? 44 : 35),
              lineHeight: 1.32,
              marginTop: px(story ? 28 : 18),
            }}
          >
            {subtitle}
          </p>
        )}
        {authors && (
          <p
            className="flex-none opacity-85"
            style={{
              fontSize: px(story ? 36 : 30),
              lineHeight: 1.35,
              marginTop: px(story ? 24 : 16),
            }}
          >
            {words.by} {authors}
          </p>
        )}
        <Opening text={opening} story={story} lang={article.lang} />
      </div>
      {story ? (
        <div
          className="relative flex-none"
          style={{ padding: `${px(36)} ${side} ${px(SAFE)}` }}
        >
          {linkGuide && <LinkGuide label={linkGuide} hidden={final} />}
        </div>
      ) : (
        <div
          className="relative flex flex-none items-center justify-between bg-[#BD0E0D] font-semibold"
          style={{ height: px(72), padding: `0 ${side}`, fontSize: px(28) }}
        >
          <span>{words.readMore}</span>
          <span>www.ila-web.de</span>
        </div>
      )}
    </Canvas>
  );
}

export function IssueTemplate({
  kind,
  issue,
  linkGuide,
  red: wantsRed,
  final,
}) {
  const story = kind === "story";
  const red = wantsRed && !story;
  return (
    <Canvas
      kind={kind}
      guide={linkGuide && !final}
      style={{
        background: red ? "#BD0E0D" : "#f3f4f6",
        color: red ? "#fff" : "#1f2937",
        alignItems: "center",
        textAlign: "center",
        paddingTop: px(story ? SAFE : 56),
      }}
    >
      <p
        className={`font-oswald font-semibold ${red ? "" : "text-[#BD0E0D]"}`}
        style={{ fontSize: px(story ? 104 : 92), lineHeight: 1.1 }}
      >
        {issue.latest ? "Die neue ila ist da" : "Aus dem ila-Archiv"}
      </p>
      {issue.cover && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={issue.cover}
          alt=""
          style={{
            width: px(story ? 620 : 640),
            marginTop: px(story ? 52 : 36),
            boxShadow: `0 ${px(30)} ${px(60)} ${px(-14)} rgba(0,0,0,.45)`,
          }}
        />
      )}
      <p
        className="text-balance font-semibold"
        style={{
          fontSize: px(story ? 44 : 38),
          lineHeight: 1.3,
          marginTop: px(story ? 56 : 40),
          padding: `0 ${px(60)}`,
        }}
      >
        Nr. {issue.number} · {issue.title} · {issue.date}
      </p>
      {linkGuide && (
        <LinkGuide
          label={linkGuide}
          hidden={final}
          style={{ marginTop: px(36) }}
        />
      )}
      {!story && (
        <p
          className={`absolute inset-x-0 bottom-0 flex items-center justify-center font-semibold ${
            red ? "bg-white text-[#BD0E0D]" : "bg-[#BD0E0D] text-white"
          }`}
          style={{ height: px(72), fontSize: px(28) }}
        >
          www.ila-web.de
        </p>
      )}
    </Canvas>
  );
}
