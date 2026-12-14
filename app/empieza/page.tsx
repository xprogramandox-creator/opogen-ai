import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import ContenidoEmpieza from "@/components/ContenidoEmpieza";
import { connection } from "next/server";

export async function generateMetadata(): Promise<Metadata> {
  await connection();
  const t = await getTranslations("Empieza");

  return {
    title: t("metaTitle"),
    description: t("metaDescription"),
    robots: { index: true, follow: true },
  };
}

export default function EmpiezaPage() {
  return <ContenidoEmpieza />;
}
