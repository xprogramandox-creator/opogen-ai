import Image from "next/image";
import logoTurquesa from "@/public/logo-turquesa.png";

export default function CargandoResumen() {
  return (
    <main className="flex min-h-app items-center justify-center bg-[var(--fondo)] px-6">
      <Image
        src={logoTurquesa}
        alt=""
        width={792}
        height={852}
        priority
        sizes="(max-width: 640px) 192px, 224px"
        className="logo-carga h-auto w-48 sm:w-56"
      />
    </main>
  );
}
