import { CLASE_MARCA_GRADIENTE } from "@/components/TituloPagina";

export default function MarcaOpoGen({
  className = "",
}: {
  className?: string;
}) {
  return (
    <span className={`${CLASE_MARCA_GRADIENTE} ${className}`.trim()}>
      OpoGen AI
    </span>
  );
}
