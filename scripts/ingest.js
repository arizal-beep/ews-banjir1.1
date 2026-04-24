const fs = require("fs");
const { Pool } = require("pg");

const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
});

async function run() {
  try {
    await pool.query(`
      CREATE TABLE IF NOT EXISTS readings (
        id SERIAL PRIMARY KEY,
        sensor_id VARCHAR,
        value FLOAT,
        unit VARCHAR,
        timestamp TIMESTAMP
      )
    `);

    const raw = fs.readFileSync("readings.json", "utf-8");
    const data = JSON.parse(raw);

    for (const r of data) {
      await pool.query(
        `INSERT INTO readings (sensor_id, value, unit, timestamp)
         VALUES ($1, $2, $3, $4)`,
        [r.sensor_id, r.value, r.unit, r.timestamp]
      );
    }

    console.log("✅ Ingest selesai");
  } catch (err) {
    console.error("❌ Error:", err);
  } finally {
    await pool.end();
  }
}

run();