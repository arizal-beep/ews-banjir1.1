import { NextResponse } from "next/server";
import { pool } from "@/lib/db";

export async function GET() {
  try {
    const result = await pool.query(`
      SELECT * FROM readings
      WHERE timestamp >= NOW() - INTERVAL '24 hours'
      ORDER BY timestamp ASC
    `);

    return NextResponse.json(result.rows);
  } catch (error) {
    return NextResponse.json(
      { error: "Database error", detail: error },
      { status: 500 }
    );
  }
}