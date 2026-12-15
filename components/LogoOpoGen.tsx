"use client";

import Image from "next/image";
import { useState } from "react";
import logoHeader3d from "@/public/logo-header-3d.png";

export default function LogoOpoGen() {
  const [fallo, setFallo] = useState(false);

  if (fallo) {
    return (
      <span
        aria-label="OpoGen AI"
        className="inline-flex h-10 shrink-0 items-center rounded-lg bg-[#0f766e] px-3 text-lg font-black text-white shadow-sm sm:h-12 sm:text-xl"
      >
        OpoGen AI
      </span>
    );
  }

  return (
    <Image
      src={logoHeader3d}
      alt="OpoGen AI"
      width={2212}
      height={871}
      priority
      sizes="(max-width: 640px) 122px, 152px"
      className="h-12 w-auto max-w-[72vw] shrink-0 object-contain drop-shadow-md dark:brightness-[2] sm:h-14"
      onError={() => setFallo(true)}
    />
  );
}
