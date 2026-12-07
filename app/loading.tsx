import Image from "next/image";

export default function Loading() {
  return (
    <main className="flex min-h-app items-center justify-center bg-[var(--fondo)] px-6">
      <div className="flex flex-col items-center gap-4">
        <Image
          src="/logo-completo.png"
          alt=""
          width={1062}
          height={810}
          priority
          sizes="(max-width: 640px) 192px, 224px"
          className="logo-carga h-auto w-48 sm:w-56"
        />
      </div>
    </main>
  );
}
