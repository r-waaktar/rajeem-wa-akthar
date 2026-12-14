import { NextResponse } from "next/server";
import { getStaffSessionFromRequest } from "@/lib/server-auth";
import {
  buildStaffScopedDb,
  getAuthoritativeDb,
  saveAuthoritativeDb,
} from "@/lib/server-db";
import {
  appendAuditLog,
  createServerBackup,
  listServerBackups,
  restoreServerBackup,
} from "@/lib/sqlite-db";
import { AppDatabase } from "@/types/database";

export async function GET(request: Request) {
  const session = getStaffSessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ ok: false, error: "غير مصرح." }, { status: 401 });
  }
  if (session.role !== "admin") {
    return NextResponse.json(
      { ok: false, error: "إدارة النسخ الاحتياطي متاحة لمدير النظام فقط." },
      { status: 403 }
    );
  }

  const url = new URL(request.url);
  if (url.searchParams.get("download") === "1") {
    const data = buildStaffScopedDb(await getAuthoritativeDb(), "admin");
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
  const session = getStaffSessionFromRequest(request);
  if (!session) {
    return NextResponse.json({ ok: false, error: "غير مصرح." }, { status: 401 });
  }
  if (session.role !== "admin") {
    return NextResponse.json(
      { ok: false, error: "النسخ الاحتياطي والاستعادة متاحان لمدير النظام فقط." },
      { status: 403 }
    );
  }

  try {
    const body = (await request.json()) as {
      action: "create" | "restore" | "import";
      filename?: string;
      label?: string;
      data?: AppDatabase;
    };

    if (body.action === "create") {
      const meta = createServerBackup(body.label || "manual");
      appendAuditLog({
        actorId: session.staffId,
        actorName: session.fullName,
        actorRole: session.role,
        action: "BACKUP_CREATE",
        targetType: "backup",
        targetId: meta.filename,
        summary: `إنشاء نسخة احتياطية (${meta.filename})`,
      });
      return NextResponse.json({ ok: true, backup: meta, backups: listServerBackups() });
    }

    let restoredDb: AppDatabase | null = null;
    if (body.action === "restore" && body.filename) {
      restoredDb = restoreServerBackup(body.filename);
      restoredDb = await saveAuthoritativeDb(restoredDb);
      appendAuditLog({
        actorId: session.staffId,
        actorName: session.fullName,
        actorRole: session.role,
        action: "BACKUP_RESTORE",
        targetType: "backup",
        targetId: body.filename,
        summary: `استعادة نسخة احتياطية من الخادم (${body.filename})`,
      });
    } else if (body.action === "import" && body.data) {
      if (!Array.isArray(body.data.customers) || !Array.isArray(body.data.meals)) {
        return NextResponse.json(
          { ok: false, error: "ملف النسخة الاحتياطية غير صالح." },
          { status: 400 }
        );
      }
      restoredDb = await saveAuthoritativeDb(body.data);
      appendAuditLog({
        actorId: session.staffId,
        actorName: session.fullName,
        actorRole: session.role,
        action: "BACKUP_IMPORT",
        targetType: "backup",
        targetId: "upload",
        summary: "استيراد نسخة احتياطية JSON من جهاز المدير",
      });
    } else {
      return NextResponse.json({ ok: false, error: "إجراء غير مدعوم." }, { status: 400 });
    }

    return NextResponse.json({
      ok: true,
      db: buildStaffScopedDb(restoredDb, session.role),
      backups: listServerBackups(),
    });
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "فشل تنفيذ النسخ الاحتياطي" },
      { status: 500 }
    );
  }
}
