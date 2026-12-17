import { NextResponse } from "next/server";

export async function POST(request: Request) {
  let cuerpo: unknown;

  try {
    cuerpo = await request.json();
  } catch {
    cuerpo = await request.text();
  }

  console.warn("[CSP Report-Only]", JSON.stringify(cuerpo).slice(0, 4000));

  return new NextResponse(null, { status: 204 });
}
