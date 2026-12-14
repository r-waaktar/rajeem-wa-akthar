import { NextResponse } from "next/server";
import { clearAuthCookies } from "@/lib/server-auth";

export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as {
    scope?: "staff" | "customer" | "all";
  };
  const scope = body.scope === "staff" || body.scope === "customer" ? body.scope : "all";
  const res = NextResponse.json({ ok: true });
  clearAuthCookies(res, scope);
  return res;
}
