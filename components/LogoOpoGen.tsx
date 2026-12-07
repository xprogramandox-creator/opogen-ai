"use client";

import Image from "next/image";
import { useState } from "react";
import logoOpoGenSimbolo from "@/public/logo-simbolo.png";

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
      width={567}
      height={633}
      priority
      sizes="(max-width: 640px) 40px, 48px"
      className="h-10 w-10 shrink-0 object-contain drop-shadow-md dark:brightness-110 sm:h-12 sm:w-12"
      onError={() => setFallo(true)}
    />
  );
}
