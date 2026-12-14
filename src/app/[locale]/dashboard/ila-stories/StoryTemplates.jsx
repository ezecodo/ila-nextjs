// Plantillas de ila Stories (historia 1080×1920 y post 1080×1350).
// Todo se mide en px del lienzo de 1080 y se pasa a `cqw`, así la misma
// plantilla sirve de miniatura, de vista previa y, más adelante, de imagen final.
// Los textos van siempre en alemán: son contenido para el Instagram de ila.

const px = (n) => `${n / 10.8}cqw`;
const LOGO = "/logo/ila-Schriftzug_weiss.png";
const WIDE = 1.2; // desde esta proporción la foto va a todo el ancho

const byLength = (text, steps) =>
  (steps.find(([max]) => text.length <= max) || steps[steps.length - 1])[1];

function Canvas({ kind, style, children }) {
  return (
    <div className="w-full" style={{ containerType: "inline-size" }}>
      <div
        className="relative flex flex-col overflow-hidden"
        style={{ height: px(kind === "story" ? 1920 : 1350), ...style }}
      >
        {children}
      </div>
    </div>
  );
}

function LinkGuide({ label, style }) {
  return (
    <div
      className="flex items-center justify-center border-dashed border-current font-semibold opacity-60"
      style={{
        width: px(560),
        height: px(110),
        borderWidth: px(4),
        fontSize: px(34),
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

export function ArticleTemplate({ kind, article, issue, linkGuide }) {
  const { title, subtitle, authors, image, ratio, credit } = article;
  const story = kind === "story";
  const wide = ratio >= WIDE;
  const roomy = wide && (story || ratio > 1.45);

  const titleSize = byLength(
    title,
    story
      ? wide
        ? [[26, 140], [45, 106], [60, 92], [999, 78]]
        : [[26, 120], [45, 96], [999, 74]]
      : roomy
        ? [[26, 118], [45, 96], [999, 72]]
        : [[26, 88], [45, 80], [999, 62]],
  );
  const photoHeight = wide
    ? px(1080 / Math.min(ratio, 1.5))
    : px(story ? 860 : 800);

  const text = (
    <>
      <p
        lang="de"
        className="text-balance break-words font-oswald font-semibold"
        style={{ fontSize: px(titleSize), lineHeight: 1.1 }}
      >
        {title.replace("(-", "(‑")}
      </p>
      {subtitle && (
        <p
          className="text-pretty font-semibold"
          style={{
            fontSize: px(story ? (wide ? 46 : 40) : 37),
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
          von {authors}
        </p>
      )}
    </>
  );

  if (story) {
    return (
      <Canvas kind={kind} style={{ background: "#BD0E0D", color: "#fff" }}>
        <div
          className="flex flex-none items-end justify-between"
          style={{
            height: px(wide ? 300 : 250),
            padding: `0 ${px(72)} ${px(36)}`,
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={LOGO} alt="ila" style={{ height: px(96) }} />
          <span className="font-semibold" style={{ fontSize: px(34) }}>
            Nr. {issue.number} · {issue.date}
          </span>
        </div>
        <Photo src={image} height={photoHeight} wide={wide} credit={credit} />
        <div
          className="flex-none"
          style={{ padding: `${px(wide ? 64 : 48)} ${px(72)} ${px(120)}` }}
        >
          {text}
          {linkGuide && (
            <LinkGuide
              label={linkGuide}
              style={{ marginTop: px(wide ? 52 : 36) }}
            />
          )}
        </div>
      </Canvas>
    );
  }

  return (
    <Canvas kind={kind} style={{ background: "#fff", color: "#1f2937" }}>
      <div
        className="absolute top-0 z-10 bg-[#BD0E0D]"
        style={{ left: px(56), padding: px(21) }}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={LOGO} alt="ila" style={{ width: px(130) }} />
      </div>
      <Photo src={image} height={photoHeight} wide={wide} credit={credit} />
      <div
        className="flex-none"
        style={{ padding: `${px(40)} ${px(56)} ${px(112)}` }}
      >
        {text}
      </div>
      <div
        className="absolute inset-x-0 bottom-0 flex items-center justify-between bg-[#BD0E0D] font-semibold text-white"
        style={{ height: px(72), padding: `0 ${px(56)}`, fontSize: px(28) }}
      >
        <span>
          ila {issue.number} · {issue.date}
        </span>
        <span>ila-web.de</span>
      </div>
    </Canvas>
  );
}

export function IssueTemplate({ kind, issue, linkGuide }) {
  const story = kind === "story";
  return (
    <Canvas
      kind={kind}
      style={{
        background: "#f3f4f6",
        color: "#1f2937",
        alignItems: "center",
        textAlign: "center",
        paddingTop: px(story ? 240 : 56),
      }}
    >
      <p
        className="font-oswald font-semibold text-[#BD0E0D]"
        style={{ fontSize: px(story ? 104 : 92), lineHeight: 1.1 }}
      >
        Die neue ila ist da
      </p>
      {issue.cover && (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          src={issue.cover}
          alt=""
          style={{
            width: px(story ? 740 : 640),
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
        <LinkGuide label={linkGuide} style={{ marginTop: px(36) }} />
      )}
    </Canvas>
  );
}
