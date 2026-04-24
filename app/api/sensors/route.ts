import { NextResponse } from "next/server";
import { pool } from "@/lib/db";
import { getStatus } from "@/lib/status";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const result = await pool.query(`
      SELECT r.sensor_id, r.value, r.timestamp
      FROM readings r
      INNER JOIN (
        SELECT sensor_id, MAX(timestamp) AS latest_time
        FROM readings
        GROUP BY sensor_id
      ) latest
      ON r.sensor_id = latest.sensor_id
      AND r.timestamp = latest.latest_time
      ORDER BY r.sensor_id
    `);

    const data = result.rows.map((r: any) => ({
      sensor_id: r.sensor_id,
      value: Number(r.value),
      timestamp: r.timestamp,
      status: getStatus(r.sensor_id, r.value),
    }));

    return NextResponse.json(data, {
      headers: {
        "Cache-Control": "no-store, no-cache, must-revalidate, max-age=0",
        "Pragma": "no-cache",
        "Expires": "0",
      },
    });

  } catch (error) {
    return NextResponse.json(
      { error: "Database error", detail: error },
      { status: 500 }
    );
  }
}