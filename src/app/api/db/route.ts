import { NextResponse } from "next/server";
import { getDatabaseStats, readFullDatabase, saveFullDatabase } from "@/lib/sqlite-db";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { AppDatabase } from "@/types/database";

export async function GET(request: Request) {
  const url = new URL(request.url);

  try {
    if (url.searchParams.get("stats") === "1") {
      return NextResponse.json(
        { ...getDatabaseStats(), supabaseConfigured: isSupabaseConfigured },
        { headers: { "Cache-Control": "no-store, max-age=0" } }
      );
    }

    if (isSupabaseConfigured && supabase) {
      const { data, error } = await supabase
        .from("app_state")
        .select("data")
        .eq("id", "main")
        .maybeSingle();

      if (!error && data?.data) {
        return NextResponse.json(data.data, {
          headers: { "Cache-Control": "no-store, max-age=0" },
        });
      }
    }

    const dbData = readFullDatabase();
    return NextResponse.json(dbData, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch (err) {
    console.error("[GET /api/db] Error:", err);
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to read database" },
      { status: 500, headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  }
}

export async function POST(request: Request) {
  try {
    const rawBody = (await request.json()) as AppDatabase & { clientBaseUpdatedAt?: string };
    const { clientBaseUpdatedAt, ...body } = rawBody;

    if (!body || !Array.isArray(body.customers) || !Array.isArray(body.meals)) {
      return NextResponse.json({ ok: false, error: "Invalid database payload" }, { status: 400 });
    }

    const saved = saveFullDatabase(body as AppDatabase, clientBaseUpdatedAt);

    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from("app_state").upsert({
        id: "main",
        data: saved,
        updated_at: saved.lastUpdatedAt,
      });
      if (error) {
        console.error("[POST /api/db] Supabase sync warning:", error.message);
      }
    }

    return NextResponse.json(
      { ok: true, lastUpdatedAt: saved.lastUpdatedAt, db: saved },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (err) {
    console.error("[POST /api/db] Error:", err);
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to save database" },
      { status: 500 }
    );
  }
}
