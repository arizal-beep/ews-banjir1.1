"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import {
  LineChart,
  Line,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  ResponsiveContainer,
} from "recharts";

const STATUS_CONFIG: Record<string, {
  label: string; color: string; bg: string; border: string;
  icon: string; badgeBg: string; badgeText: string; leftBorder: string;
}> = {
  AMAN:    { label: "AMAN",    color: "#16a34a", bg: "#dcfce7", border: "#86efac", icon: "✓",  badgeBg: "#dcfce7", badgeText: "#15803d", leftBorder: "#22c55e" },
  SIAGA:   { label: "SIAGA",   color: "#d97706", bg: "#fef9c3", border: "#fde047", icon: "🔔", badgeBg: "#fef9c3", badgeText: "#b45309", leftBorder: "#f59e0b" },
  WASPADA: { label: "WASPADA", color: "#ea580c", bg: "#ffedd5", border: "#fb923c", icon: "⚠",  badgeBg: "#ffedd5", badgeText: "#c2410c", leftBorder: "#f97316" },
  AWAS:    { label: "AWAS",    color: "#dc2626", bg: "#fee2e2", border: "#f87171", icon: "🚨", badgeBg: "#fee2e2", badgeText: "#b91c1c", leftBorder: "#ef4444" },
};

const SENSOR_COLORS: Record<string, string> = {
  "WL-001": "#ef4444",
  "WL-002": "#f59e0b",
  "WL-003": "#3b82f6",
};

const RANGE_OPTIONS = [
  { value: "6h",     label: "6 Jam" },
  { value: "12h",    label: "12 Jam" },
  { value: "24h",    label: "24 Jam" },
  { value: "custom", label: "Kustom" },
];

export default function Home() {
  const [sensors, setSensors] = useState<any[]>([]);
  const [chart, setChart] = useState<any[]>([]);
  const [alerts, setAlerts] = useState<any[]>([]);
  const [lastUpdate, setLastUpdate] = useState<string>("");
  const prevStatus = useRef<Record<string, string>>({});

  // Search & filter state
  const [searchQuery, setSearchQuery] = useState("");
  const [activeFilter, setActiveFilter] = useState<string>("ALL");

  // Chart range state
  const [chartRange, setChartRange] = useState("24h");
  const [dtFrom, setDtFrom] = useState("");
  const [dtTo, setDtTo] = useState("");
  const [rangeLabel, setRangeLabel] = useState("");
  const [showCustom, setShowCustom] = useState(false);

  // Fetch sensors
  const fetchSensors = useCallback(async () => {
    try {
      const res = await fetch("/api/sensors");
      const sensorData = await res.json();
      if (Array.isArray(sensorData)) {
        const latestMap: Record<string, any> = {};
        sensorData.forEach((s) => {
          const current = latestMap[s.sensor_id];
          if (!current || new Date(s.timestamp) > new Date(current.timestamp)) {
            latestMap[s.sensor_id] = s;
          }
        });
        const latestSensors = Object.values(latestMap).slice(0, 3);
        setSensors(latestSensors);
        const now = new Date();
        setLastUpdate(
          now.toLocaleDateString("id-ID", { day: "numeric", month: "long", year: "numeric" }) +
          ", " + now.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) + " WIB"
        );
        latestSensors.forEach((s) => {
          const prev = prevStatus.current[s.sensor_id];
          if (prev && prev !== s.status && (s.status === "WASPADA" || s.status === "AWAS")) {
            const msg = `⚠️ ${s.sensor_id} masuk status ${s.status} (${s.value} cm)`;
            setAlerts((prev) => [msg, ...prev].slice(0, 5));
            fetch("/api/notify", { method: "POST", body: JSON.stringify(s) });
          }
          prevStatus.current[s.sensor_id] = s.status;
        });
      }
    } catch (e) { console.error(e); }
  }, []);

  // Fetch chart by range param
  const fetchChart = useCallback(async (rangeParam: string) => {
    try {
      const res = await fetch(`/api/chart?range=${rangeParam}`);
      const chartData = await res.json();
      if (Array.isArray(chartData)) {
        const formatted = chartData.map((d) => ({
          time: new Date(d.timestamp).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }),
          sensor_id: d.sensor_id,
          value: d.value,
        }));
        setChart(formatted);
      }
    } catch (e) { console.error(e); }
  }, []);

  useEffect(() => {
    fetchSensors();
    fetchChart("24h");
    updateRangeLabel("24h");
    const interval = setInterval(fetchSensors, 5000);
    return () => clearInterval(interval);
  }, [fetchSensors, fetchChart]);

  // Range label helper
  function updateRangeLabel(range: string, from?: Date, to?: Date) {
    const fmt = (d: Date) =>
      d.toLocaleDateString("id-ID", { day: "numeric", month: "short", year: "numeric" }) +
      ", " + d.toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" });
    const now = new Date();
    if (range === "custom" && from && to) {
      setRangeLabel(`${fmt(from)} — ${fmt(to)}`);
    } else {
      const hours = range === "6h" ? 6 : range === "12h" ? 12 : 24;
      setRangeLabel(`${fmt(new Date(now.getTime() - hours * 3600000))} — ${fmt(now)}`);
    }
  }

  function handleRangeChange(val: string) {
    setChartRange(val);
    if (val === "custom") {
      setShowCustom(true);
      const now = new Date();
      const pad = (n: number) => String(n).padStart(2, "0");
      const fmt = (d: Date) =>
        `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
      setDtTo(fmt(now));
      setDtFrom(fmt(new Date(now.getTime() - 24 * 3600000)));
    } else {
      setShowCustom(false);
      fetchChart(val);
      updateRangeLabel(val);
    }
  }

  function applyCustomRange() {
    const from = new Date(dtFrom);
    const to = new Date(dtTo);
    if (isNaN(from.getTime()) || isNaN(to.getTime()) || from >= to) return;
    const diffH = Math.round((to.getTime() - from.getTime()) / 3600000);
    fetchChart(`custom&from=${from.toISOString()}&to=${to.toISOString()}`);
    updateRangeLabel("custom", from, to);
  }

  // Merge chart data for recharts
  const mergedChart: Record<string, any> = {};
  chart.forEach((d) => {
    if (!mergedChart[d.time]) mergedChart[d.time] = { time: d.time };
    mergedChart[d.time][d.sensor_id] = d.value;
  });
  const chartData = Object.values(mergedChart);

  // Status counts
  const statusCounts = { AMAN: 0, SIAGA: 0, WASPADA: 0, AWAS: 0 };
  sensors.forEach((s) => {
    if (s.status in statusCounts) statusCounts[s.status as keyof typeof statusCounts]++;
  });

  const dangerSensors = sensors.filter((s) => s.status === "WASPADA" || s.status === "AWAS");

  // Filtered sensors
  const filteredSensors = sensors.filter((s) => {
    const q = searchQuery.toLowerCase();
    const matchSearch =
      s.sensor_id.toLowerCase().includes(q) ||
      s.status.toLowerCase().includes(q) ||
      String(s.value).includes(q);
    const matchFilter = activeFilter === "ALL" || s.status === activeFilter;
    return matchSearch && matchFilter;
  });

  return (
    <>
      <style>{`
        * { box-sizing: border-box; }
        body { margin: 0; }
        .dashboard-root {
          background: #f1f5f9;
          min-height: 100vh;
          padding: 20px 16px;
          font-family: 'Plus Jakarta Sans', 'Nunito', sans-serif;
        }
        .main-card {
          background: #fff;
          border-radius: 20px;
          box-shadow: 0 4px 32px rgba(0,0,0,0.08);
          padding: 24px 20px;
          max-width: 1100px;
          margin: 0 auto;
        }
        /* Header */
        .header {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 12px;
          margin-bottom: 20px;
        }
        .header-left { display: flex; align-items: center; gap: 14px; }
        .header-icon {
          width: 48px; height: 48px; min-width: 48px;
          border-radius: 50%;
          background: linear-gradient(135deg, #2563eb, #1d4ed8);
          display: flex; align-items: center; justify-content: center; font-size: 20px;
        }
        .header-title { font-size: 20px; font-weight: 700; color: #1e293b; margin: 0; }
        .header-sub { font-size: 12px; color: #64748b; margin: 3px 0 0; }
        .last-update {
          display: flex; align-items: center; gap: 8px;
          background: #f8fafc; border: 1px solid #e2e8f0;
          border-radius: 10px; padding: 7px 12px;
          font-size: 12px; color: #64748b; white-space: nowrap;
        }
        /* Alert */
        .alert-box {
          margin-bottom: 16px;
          background: #fef2f2; border: 1px solid #fecaca;
          border-radius: 12px; padding: 12px 16px;
        }
        /* Status cards */
        .status-grid {
          display: grid;
          grid-template-columns: repeat(4, 1fr);
          gap: 12px;
          margin-bottom: 20px;
        }
        .status-card {
          border-radius: 14px; padding: 14px 12px;
          display: flex; align-items: center; gap: 12px;
          border: 1.5px solid;
        }
        .status-icon {
          width: 40px; height: 40px; min-width: 40px;
          border-radius: 50%;
          display: flex; align-items: center; justify-content: center;
          font-size: 16px; color: #fff;
        }
        /* Body grid */
        .body-grid {
          display: grid;
          grid-template-columns: 1fr 1.3fr;
          gap: 16px;
        }
        /* Sensor list */
        .section-card {
          background: #fff; border: 1px solid #e2e8f0;
          border-radius: 16px; padding: 16px;
        }
        .section-header {
          display: flex; justify-content: space-between;
          align-items: center; margin-bottom: 12px;
        }
        .section-title { font-size: 14px; font-weight: 700; color: #1e293b; margin: 0; }
        /* Search input */
        .search-wrap { position: relative; margin-bottom: 10px; }
        .search-icon {
          position: absolute; left: 10px; top: 50%;
          transform: translateY(-50%); font-size: 13px;
          color: #94a3b8; pointer-events: none;
        }
        .search-input {
          width: 100%; padding: 7px 10px 7px 30px;
          background: #f1f5f9; border: 1px solid #e2e8f0;
          border-radius: 8px; font-size: 12px; color: #1e293b;
          outline: none; transition: border-color 0.15s;
        }
        .search-input:focus { border-color: #93c5fd; }
        /* Filter buttons */
        .filter-row {
          display: flex; gap: 6px; flex-wrap: wrap; margin-bottom: 12px;
        }
        .filter-btn {
          font-size: 11px; padding: 4px 10px; border-radius: 999px;
          border: 1px solid #e2e8f0; background: #f1f5f9;
          color: #64748b; cursor: pointer; transition: all 0.15s;
          white-space: nowrap;
        }
        .filter-btn.active {
          background: #dbeafe; border-color: #93c5fd; color: #1d4ed8; font-weight: 600;
        }
        /* Sensor row */
        .sensor-row {
          display: flex; align-items: center; gap: 10px;
          padding: 11px 12px; background: #f8fafc;
          border-radius: 12px; border-left: 4px solid;
          margin-bottom: 8px;
        }
        .sensor-avatar {
          width: 34px; height: 34px; min-width: 34px;
          border-radius: 50%; background: #e0f2fe;
          display: flex; align-items: center; justify-content: center;
          font-size: 14px;
        }
        .sensor-badge {
          font-size: 11px; font-weight: 700; padding: 3px 10px;
          border-radius: 999px; border: 1px solid;
          white-space: nowrap;
        }
        .no-result {
          text-align: center; padding: 20px 0;
          font-size: 13px; color: #94a3b8;
        }
        /* Chart controls */
        .chart-controls {
          display: flex; align-items: center; gap: 8px;
          flex-wrap: wrap; margin-bottom: 8px;
        }
        .range-select {
          padding: 6px 10px; background: #f1f5f9;
          border: 1px solid #e2e8f0; border-radius: 8px;
          font-size: 12px; color: #475569; cursor: pointer; outline: none;
        }
        .custom-range {
          display: flex; align-items: flex-end; gap: 6px; flex-wrap: wrap;
        }
        .dt-group { display: flex; flex-direction: column; gap: 2px; }
        .dt-label { font-size: 10px; color: #94a3b8; }
        .dt-input {
          padding: 5px 8px; background: #f1f5f9;
          border: 1px solid #e2e8f0; border-radius: 8px;
          font-size: 11px; color: #1e293b; outline: none;
        }
        .apply-btn {
          padding: 6px 14px; background: #2563eb; color: #fff;
          border: none; border-radius: 8px; font-size: 12px;
          cursor: pointer; white-space: nowrap;
        }
        .range-label { font-size: 11px; color: #94a3b8; margin-bottom: 6px; }
        .chart-y-label { font-size: 11px; color: #94a3b8; margin-bottom: 4px; }
        /* Chart legend */
        .chart-legend {
          display: flex; gap: 16px; justify-content: center;
          flex-wrap: wrap; margin-top: 8px;
        }
        .legend-item {
          display: flex; align-items: center; gap: 5px;
          font-size: 12px; color: #64748b;
        }
        .legend-line {
          width: 18px; height: 2.5px; border-radius: 2px;
        }
        /* Footer danger */
        .danger-footer {
          margin-top: 16px; background: #fef2f2;
          border: 1px solid #fecaca; border-radius: 12px;
          padding: 12px 16px;
          display: flex; align-items: center;
          justify-content: space-between; gap: 12px; flex-wrap: wrap;
        }
        .map-btn {
          background: #fff; border: 1.5px solid #2563eb; color: #2563eb;
          border-radius: 10px; padding: 7px 16px;
          font-weight: 600; font-size: 13px; cursor: pointer;
          white-space: nowrap;
        }

        /* ─── RESPONSIVE ──────────────────────────── */
        @media (max-width: 768px) {
          .dashboard-root { padding: 12px 10px; }
          .main-card { padding: 16px 14px; border-radius: 16px; }
          /* Header */
          .header { flex-direction: column; gap: 10px; }
          .last-update { width: 100%; }
          .header-icon { width: 40px; height: 40px; font-size: 18px; }
          .header-title { font-size: 17px; }
          /* Status grid: 2 cols on mobile */
          .status-grid {
            grid-template-columns: repeat(2, 1fr);
            gap: 8px;
          }
          .status-card { padding: 12px 10px; gap: 10px; }
          .status-icon { width: 36px; height: 36px; font-size: 14px; }
          /* Body: stack vertically */
          .body-grid {
            grid-template-columns: 1fr;
          }
          /* Chart controls wrap nicely */
          .custom-range { gap: 6px; }
          .dt-input { font-size: 11px; }
          /* Sensor row tighter */
          .sensor-row { padding: 9px 10px; gap: 8px; }
          .sensor-avatar { width: 30px; height: 30px; font-size: 13px; }
        }

        @media (max-width: 400px) {
          .status-card { flex-direction: column; align-items: flex-start; gap: 6px; }
          .header-left { gap: 10px; }
          .custom-range { flex-direction: column; align-items: flex-start; }
        }
      `}</style>

      <div className="dashboard-root">
        <div className="main-card">

          {/* HEADER */}
          <div className="header">
            <div className="header-left">
              <div className="header-icon">💧</div>
              <div>
                <h1 className="header-title">Dashboard Sensor Banjir</h1>
                <p className="header-sub">Pantau kondisi ketinggian air secara real-time</p>
              </div>
            </div>
            {lastUpdate && (
              <div className="last-update">
                <span>🕐</span>
                <div>
                  <div style={{ fontSize: 10, color: "#94a3b8" }}>Update terakhir</div>
                  <div style={{ fontWeight: 600, color: "#475569", fontSize: 12 }}>{lastUpdate}</div>
                </div>
              </div>
            )}
          </div>

          {/* ALERT */}
          {alerts.length > 0 && (
            <div className="alert-box">
              <div style={{ fontWeight: 600, color: "#dc2626", marginBottom: 4, fontSize: 13 }}>🚨 Notifikasi Darurat</div>
              {alerts.map((a, i) => (
                <div key={i} style={{ fontSize: 12, color: "#ef4444", marginTop: 2 }}>{a}</div>
              ))}
            </div>
          )}

          {/* STATUS SUMMARY */}
          <div className="status-grid">
            {(["AMAN", "SIAGA", "WASPADA", "AWAS"] as const).map((status) => {
              const cfg = STATUS_CONFIG[status];
              return (
                <div
                  key={status}
                  className="status-card"
                  style={{ background: cfg.bg, borderColor: cfg.border }}
                >
                  <div className="status-icon" style={{ background: cfg.color }}>
                    {cfg.icon}
                  </div>
                  <div>
                    <div style={{ fontSize: 11, fontWeight: 700, color: cfg.color, letterSpacing: "0.04em" }}>{status}</div>
                    <div style={{ fontSize: 24, fontWeight: 800, color: "#1e293b", lineHeight: 1.1 }}>
                      {statusCounts[status]}
                    </div>
                    <div style={{ fontSize: 10, color: "#64748b", marginTop: 1 }}>Sensor aktif</div>
                  </div>
                </div>
              );
            })}
          </div>

          {/* BODY */}
          <div className="body-grid">

            {/* LIST SENSOR */}
            <div className="section-card">
              <div className="section-header">
                <h2 className="section-title">List Sensor</h2>
                <span style={{ fontSize: 12, color: "#94a3b8" }}>
                  {filteredSensors.length} sensor
                </span>
              </div>

              {/* Search */}
              <div className="search-wrap">
                <span className="search-icon">🔍</span>
                <input
                  className="search-input"
                  type="text"
                  placeholder="Cari berdasarkan ID, status, atau nilai..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                />
              </div>

              {/* Filter pills */}
              <div className="filter-row">
                {["ALL", "AMAN", "SIAGA", "WASPADA", "AWAS"].map((f) => (
                  <button
                    key={f}
                    className={`filter-btn${activeFilter === f ? " active" : ""}`}
                    onClick={() => setActiveFilter(f)}
                  >
                    {f === "ALL" ? "Semua" : f}
                  </button>
                ))}
              </div>

              {/* Sensor rows */}
              {filteredSensors.length === 0 ? (
                <div className="no-result">Tidak ada sensor ditemukan</div>
              ) : (
                filteredSensors.map((s) => {
                  const cfg = STATUS_CONFIG[s.status] || STATUS_CONFIG.AMAN;
                  const ts = s.timestamp
                    ? new Date(s.timestamp).toLocaleTimeString("id-ID", { hour: "2-digit", minute: "2-digit" }) + " WIB"
                    : "";
                  return (
                    <div
                      key={s.sensor_id}
                      className="sensor-row"
                      style={{ borderLeftColor: cfg.leftBorder }}
                    >
                      <div className="sensor-avatar">💧</div>
                      <div style={{ flex: 1, minWidth: 0 }}>
                        <div style={{ fontWeight: 700, fontSize: 13, color: "#1e293b" }}>{s.sensor_id}</div>
                        <div style={{ fontSize: 11, color: "#94a3b8" }}>{ts}</div>
                      </div>
                      <div style={{ fontWeight: 700, fontSize: 14, color: "#1e293b", whiteSpace: "nowrap" }}>
                        {s.value} cm
                      </div>
                      <span
                        className="sensor-badge"
                        style={{ background: cfg.badgeBg, color: cfg.badgeText, borderColor: cfg.border }}
                      >
                        {s.status}
                      </span>
                    </div>
                  );
                })
              )}

              <div style={{ marginTop: 12, textAlign: "center" }}>
                <button style={{ background: "none", border: "none", color: "#2563eb", fontWeight: 600, fontSize: 13, cursor: "pointer" }}>
                  Lihat semua sensor →
                </button>
              </div>
            </div>

            {/* CHART */}
            <div className="section-card">
              <div className="section-header">
                <h2 className="section-title">Grafik Ketinggian Air</h2>
              </div>

              {/* Range controls */}
              <div className="chart-controls">
                <select
                  className="range-select"
                  value={chartRange}
                  onChange={(e) => handleRangeChange(e.target.value)}
                >
                  {RANGE_OPTIONS.map((r) => (
                    <option key={r.value} value={r.value}>{r.label === "Kustom" ? "Pilih Tanggal & Waktu" : r.label + " Terakhir"}</option>
                  ))}
                </select>
              </div>

              {showCustom && (
                <div className="custom-range" style={{ marginBottom: 10 }}>
                  <div className="dt-group">
                    <span className="dt-label">Dari</span>
                    <input
                      className="dt-input"
                      type="datetime-local"
                      value={dtFrom}
                      onChange={(e) => setDtFrom(e.target.value)}
                    />
                  </div>
                  <div className="dt-group">
                    <span className="dt-label">Sampai</span>
                    <input
                      className="dt-input"
                      type="datetime-local"
                      value={dtTo}
                      onChange={(e) => setDtTo(e.target.value)}
                    />
                  </div>
                  <button className="apply-btn" onClick={applyCustomRange}>Terapkan</button>
                </div>
              )}

              {rangeLabel && (
                <div className="range-label">Periode: {rangeLabel}</div>
              )}

              <div className="chart-y-label">Ketinggian (cm)</div>

              <ResponsiveContainer width="100%" height={200}>
                <LineChart data={chartData} margin={{ top: 4, right: 8, left: -10, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#f1f5f9" />
                  <XAxis
                    dataKey="time"
                    tick={{ fontSize: 10, fill: "#94a3b8" }}
                    axisLine={false}
                    tickLine={false}
                    interval="preserveStartEnd"
                  />
                  <YAxis
                    tick={{ fontSize: 10, fill: "#94a3b8" }}
                    axisLine={false}
                    tickLine={false}
                  />
                  <Tooltip
                    contentStyle={{ background: "#fff", border: "1px solid #e2e8f0", borderRadius: 10, fontSize: 12 }}
                    labelStyle={{ color: "#475569", fontWeight: 600 }}
                    formatter={(value: any) => [`${value} cm`]}
                  />
                  {Object.entries(SENSOR_COLORS).map(([key, color]) => (
                    <Line
                      key={key}
                      type="monotone"
                      dataKey={key}
                      stroke={color}
                      strokeWidth={2.5}
                      dot={false}
                      name={key}
                    />
                  ))}
                </LineChart>
              </ResponsiveContainer>

              <div className="chart-legend">
                {Object.entries(SENSOR_COLORS).map(([key, color]) => (
                  <div key={key} className="legend-item">
                    <div className="legend-line" style={{ background: color }} />
                    {key}
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* FOOTER DANGER INFO */}
          {dangerSensors.length > 0 && (
            <div className="danger-footer">
              <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
                <span style={{ fontSize: 18 }}>⚠️</span>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 13, color: "#1e293b" }}>Informasi Penting</div>
                  <div style={{ fontSize: 12, color: "#64748b" }}>
                    {dangerSensors.length} sensor dalam kondisi{" "}
                    <span style={{ color: "#dc2626", fontWeight: 700 }}>
                      {dangerSensors.map((s) => s.status).join(", ")}
                    </span>
                    {" "}di {dangerSensors.map((s) => s.sensor_id).join(", ")}.
                  </div>
                </div>
              </div>
              <button className="map-btn">🗺 Lihat Peta</button>
            </div>
          )}

        </div>
      </div>
    </>
  );
}