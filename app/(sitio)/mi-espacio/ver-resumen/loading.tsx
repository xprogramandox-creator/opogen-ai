import Image from "next/image";
import logoCompleto from "@/public/logo-completo.png";

export default function CargandoResumen() {
  return (
    <main className="flex min-h-app items-center justify-center bg-[var(--fondo)] px-6">
      <Image
        src={logoCompleto}
        alt=""
        width={442}
        height={446}
        priority
        sizes="(max-width: 640px) 208px, 256px"
        className="logo-carga h-auto w-52 sm:w-64"
      />
    </main>
  );
}
