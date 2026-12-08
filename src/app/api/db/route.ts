import { NextResponse } from "next/server";
import { promises as fs } from "fs";
import path from "path";
import { INITIAL_SEED } from "@/lib/seed";
import { isSupabaseConfigured, supabase } from "@/lib/supabase";
import { AppDatabase } from "@/types/database";

const DATA_DIR = path.join(process.cwd(), "data");
const DB_FILE = path.join(DATA_DIR, "rajeem-db.json");

async function readLocalDb(): Promise<AppDatabase> {
  try {
    const raw = await fs.readFile(DB_FILE, "utf8");
    const parsed = JSON.parse(raw) as AppDatabase;
    if (parsed && Array.isArray(parsed.customers) && Array.isArray(parsed.meals)) {
      return parsed;
    }
  } catch {
    // File doesn't exist yet or invalid JSON — seed it below
  }
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(DB_FILE, JSON.stringify(INITIAL_SEED, null, 2), "utf8");
  return INITIAL_SEED;
}

async function writeLocalDb(data: AppDatabase): Promise<void> {
  await fs.mkdir(DATA_DIR, { recursive: true });
  await fs.writeFile(DB_FILE, JSON.stringify(data, null, 2), "utf8");
}

export async function GET(request: Request) {
  // Touch request.url to opt out of static prerendering under cacheComponents
  void request.url;

  try {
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

      // Initialize Supabase app_state row if empty
      if (!error && !data) {
        await supabase.from("app_state").upsert({
          id: "main",
          data: INITIAL_SEED,
          updated_at: new Date().toISOString(),
        });
        return NextResponse.json(INITIAL_SEED, {
          headers: { "Cache-Control": "no-store, max-age=0" },
        });
      }
    }

    const localData = await readLocalDb();
    return NextResponse.json(localData, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  } catch {
    return NextResponse.json(INITIAL_SEED, {
      headers: { "Cache-Control": "no-store, max-age=0" },
    });
  }
}

export async function POST(request: Request) {
  try {
    const body = (await request.json()) as AppDatabase;
    if (!body || !Array.isArray(body.customers) || !Array.isArray(body.meals)) {
      return NextResponse.json({ ok: false, error: "Invalid database payload" }, { status: 400 });
    }

    const updated: AppDatabase = {
      ...body,
      lastUpdatedAt: body.lastUpdatedAt || new Date().toISOString(),
    };

    if (isSupabaseConfigured && supabase) {
      const { error } = await supabase.from("app_state").upsert({
        id: "main",
        data: updated,
        updated_at: updated.lastUpdatedAt,
      });
      if (error) {
        // Fallback to local file if Supabase write fails
        await writeLocalDb(updated);
      }
    } else {
      await writeLocalDb(updated);
    }

    return NextResponse.json(
      { ok: true, lastUpdatedAt: updated.lastUpdatedAt },
      { headers: { "Cache-Control": "no-store, max-age=0" } }
    );
  } catch (err) {
    return NextResponse.json(
      { ok: false, error: err instanceof Error ? err.message : "Failed to save" },
      { status: 500 }
    );
  }
}
