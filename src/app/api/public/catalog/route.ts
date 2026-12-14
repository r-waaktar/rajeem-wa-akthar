import { NextResponse } from "next/server";
import { buildPublicCatalog, getAuthoritativeDb } from "@/lib/server-db";

export async function GET() {
  try {
    const db = await getAuthoritativeDb();
    return NextResponse.json(buildPublicCatalog(db), {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (err) {
    console.error("[GET /api/public/catalog] Error:", err);
    return NextResponse.json(
      { ok: false, error: "تعذر تحميل قائمة الوجبات والباقات." },
      { status: 500 }
    );
  }
}
