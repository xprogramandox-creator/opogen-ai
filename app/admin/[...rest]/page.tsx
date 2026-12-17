import { redirect } from "next/navigation";

export default function AdminSubrutaFallback() {
  redirect("/admin");
}
