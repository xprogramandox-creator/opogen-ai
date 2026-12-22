"use client";

import Image from "next/image";
import { useState } from "react";
import logoRojoCompleto from "@/public/logo-rojo-completo.png";

export default function LogoOpoGen() {
  const [fallo, setFallo] = useState(false);

  if (fallo) {
    return (
      <span
        aria-label="OpoGen AI"
        className="inline-flex h-10 shrink-0 items-center rounded-lg bg-[#991b1b] px-3 text-lg font-black text-white shadow-sm sm:h-12 sm:text-xl"
      >
        OpoGen AI
      </span>
    );
  }

  return (
    <Image
      src={logoRojoCompleto}
      alt="OpoGen AI"
      width={1000}
      height={373}
      priority
      sizes="(max-width: 640px) 110px, 130px"
      className="h-10 w-auto max-w-[72vw] shrink-0 object-contain drop-shadow-md sm:h-12"
      onError={() => setFallo(true)}
    />
  );
}
