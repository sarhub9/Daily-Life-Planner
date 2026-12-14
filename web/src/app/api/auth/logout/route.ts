import { corsOptions, jsonOk } from "@/lib/server/http";

export async function OPTIONS() {
  return corsOptions();
}

export async function POST() {
  return jsonOk({ ok: true });
}