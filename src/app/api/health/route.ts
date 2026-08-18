import { sql } from "drizzle-orm";
import { NextResponse } from "next/server";

import { db } from "@/server/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const timestamp = new Date().toISOString();

  try {
    await db.execute(sql`select 1`);

    return NextResponse.json({
      status: "ok",
      service: "citekit",
      database: "ok",
      timestamp,
    });
  } catch {
    return NextResponse.json(
      {
        status: "degraded",
        service: "citekit",
        database: "unavailable",
        timestamp,
      },
      { status: 503 },
    );
  }
}
