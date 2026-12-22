/**
 * Tabla de números en el móvil: el nombre en su renglón y las cifras debajo.
 * rows: [{ key, name, figures: [[etiqueta, valor], …] }]
 */
export default function MobileFigures({ rows }) {
  return (
    <ul className="md:hidden">
      {rows.map((row) => (
        <li key={row.key} className="border-t border-gray-200 py-3">
          <p className="text-sm leading-snug text-gray-700">{row.name}</p>
          <dl className="mt-2 flex gap-2">
            {row.figures.map(([label, value]) => (
              <div
                key={label}
                className="flex min-w-0 flex-1 basis-0 flex-col-reverse justify-end"
              >
                <dt className="hyphens-auto break-words text-[12px] leading-tight text-gray-600">
                  {label}
                </dt>
                <dd className="text-lg font-bold tabular-nums text-gray-900">
                  {value}
                </dd>
              </div>
            ))}
          </dl>
        </li>
      ))}
    </ul>
  );
}
