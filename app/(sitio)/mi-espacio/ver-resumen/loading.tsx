import Image from "next/image";

export default function CargandoResumen() {
  return (
    <main className="flex min-h-app items-center justify-center bg-[var(--fondo)] px-6">
      <Image
        src="/logo-3d.png"
        alt=""
        width={534}
        height={554}
        priority
        sizes="(max-width: 640px) 160px, 192px"
        className="logo-carga h-auto w-40 sm:w-48"
      />
    </main>
  );
}
