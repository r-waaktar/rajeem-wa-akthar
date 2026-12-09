import { NextResponse } from "next/server";
import {
  createServerBackup,
  listServerBackups,
  readFullDatabase,
  restoreServerBackup,
  saveFullDatabase,
} from "@/lib/sqlite-db";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { AppDatabase } from "@/types/database";

export async function GET(request: Request) {
  const url = new URL(request.url);
  if (url.searchParams.get("download") === "1") {
    const data = readFullDatabase();
    const stamp = new Date().toISOString().slice(0, 10);
    return new NextResponse(JSON.stringify(data, null, 2), {
      headers: {
        "Content-Type": "application/json; charset=utf-8",
        "Content-Disposition": `attachment; filename="rajeem-backup-${stamp}.json"`,
        "Cache-Control": "no-store, max-age=0",
      },
    });
  }

  return NextResponse.json(
    { ok: true, backups: listServerBackups() },
    { headers: { "Cache-Control": "no-store, max-age=0" } }
  );
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as {
      action: "create" | "restore" | "import";
      filename?: string;
      label?: string;
      data?: AppDatabase;
    };

    if (body.action === "create") {
      const meta = createServerBackup(body.label || "manual");
      return NextResponse.json({ ok: true, backup: meta, backups: listServerBackups() });
    }

    let restoredDb: AppDatabase | null = null;
    if (body.action === "restore" && body.filename) {
      restoredDb = restoreServerBackup(body.filename);
    } else if (body.action === "import" && body.data) {
      if (!Array.isArray(body.data.customers) || !Array.isArray(body.data.meals)) {
        return NextResponse.json({ ok: false, error: "ملف النسخة الاحتياطية غير صالح." }, { status: 400 });
      }
      restoredDb = saveFullDatabase(body.data);
    } else {
      return NextResponse.json({ ok: false, error: "إجراء غير مدعوم." }, { status: 400 });
    }

    if (restoredDb && isSupabaseConfigured && supabase) {
      await supabase.from("app_state").upsert({
        id: "main",
        data: restoredDb,
        updated_at: restoredDb.lastUpdatedAt,
      });
    }

    return NextResponse.json({ ok: true, db: restoredDb, backups: listServerBackups() });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "فشل تنفيذ النسخ الاحتياطي" },
      { status: 500 }
    );
  }
}
