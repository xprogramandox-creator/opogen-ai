/**
 * JSON-LD para Server Components. El contenido se serializa escapando `<`
 * para que ningún dato pueda cerrar la etiqueta script (XSS).
 */
export default function JsonLd({ data }: { data: unknown }) {
  const json = JSON.stringify(data).replace(/</g, "\\u003c");

  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{ __html: json }}
    />
  );
}
