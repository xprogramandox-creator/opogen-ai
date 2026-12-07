"use client";

import Image from "next/image";
import { useState } from "react";
import logoOpoGenSimbolo from "@/public/logo-turquesa.png";

export default function LogoOpoGen() {
  const [fallo, setFallo] = useState(false);

  if (fallo) {
    return (
      <span
        aria-label="OpoGen AI"
        className="flex h-12 w-12 shrink-0 items-center justify-center rounded-full bg-[#0f766e] text-xl font-black text-white shadow-sm sm:h-16 sm:w-16 sm:text-2xl"
      >
        O
      </span>
    );
  }

  return (
    <Image
      src={logoOpoGenSimbolo}
      alt="OpoGen AI"
      width={792}
      height={852}
      priority
      sizes="(max-width: 640px) 48px, 56px"
      className="h-12 w-12 shrink-0 object-contain drop-shadow-md dark:brightness-110 sm:h-14 sm:w-14"
      onError={() => setFallo(true)}
    />
  );
}
