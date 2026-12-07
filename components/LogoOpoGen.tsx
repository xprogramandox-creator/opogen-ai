"use client";

import Image from "next/image";
import { useState } from "react";
import logoOpoGenSimbolo from "@/public/logo-rojo-simbolo.png";

export default function LogoOpoGen() {
  const [fallo, setFallo] = useState(false);

  if (fallo) {
    return (
      <span
        aria-label="OpoGen AI"
        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#8f1d1d] text-xl font-black text-white shadow-sm sm:h-16 sm:w-16 sm:text-2xl"
      >
        O
      </span>
    );
  }

  return (
    <Image
      src={logoOpoGenSimbolo}
      alt="OpoGen AI"
      width={546}
      height={528}
      priority
      sizes="(max-width: 640px) 48px, 56px"
      className="h-10 w-auto max-w-[64px] shrink-0 object-contain drop-shadow-md sm:h-12 sm:max-w-[72px]"
      onError={() => setFallo(true)}
    />
  );
}
