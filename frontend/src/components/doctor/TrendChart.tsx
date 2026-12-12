"use client";

import { useMemo, useState } from "react";
import { Activity, AlertTriangle, Minus, TrendingDown, TrendingUp } from "lucide-react";
import { DoctorObservation } from "@/lib/doctorApi";

export interface NumericSeries {
  key: string;
  label: string;
  unit: string;
  reference: string;
  hasAbnormal: boolean;
  latest: DoctorObservation;
  previous?: DoctorObservation;
  deltaPct?: number;
  items: DoctorObservation[];
}

export function groupNumericObservations(observations: DoctorObservation[]): NumericSeries[] {
  const map = new Map<string, DoctorObservation[]>();
  observations.forEach((obs, idx) => {
    if (obs.value_numeric === null || obs.value_numeric === undefined) return;
    const key = (obs.feature_key || obs.display_name || `obs_${idx}`).trim().toLowerCase();
    const list = map.get(key) || [];
    list.push(obs);
    map.set(key, list);
  });

  return Array.from(map.entries())
    .map(([key, items]) => {
      const sorted = [...items].sort((a, b) =>
        (a.observed_date || "").localeCompare(b.observed_date || "")
      );
      const latest = sorted[sorted.length - 1];
      const previous = sorted.length >= 2 ? sorted[sorted.length - 2] : undefined;
      let deltaPct: number | undefined;
      if (previous && Number(previous.value_numeric) !== 0) {
        deltaPct =
          ((Number(latest.value_numeric) - Number(previous.value_numeric)) /
            Math.abs(Number(previous.value_numeric))) *
          100;
      }
      return {
        key,
        label: latest.display_name || key,
        unit: latest.unit || "",
        reference: latest.reference_range || "",
        hasAbnormal: sorted.some((i) => i.is_abnormal === true),
        latest,
        previous,
        deltaPct,
        items: sorted,
      };
    })
    .sort((a, b) => {
      // Multi-point abnormal tests first, then multi-point normal, then single abnormal
      const score = (s: NumericSeries) =>
        (s.items.length >= 2 ? 4 : 0) + (s.hasAbnormal ? 2 : 0);
      return score(b) - score(a) || a.label.localeCompare(b.label);
    });
}

function SeriesSVG({
  series,
  compact = false,
}: {
  series: NumericSeries;
  compact?: boolean;
}) {
  const width = compact ? 320 : 680;
  const height = compact ? 130 : 230;
  const padX = compact ? 34 : 58;
  const padY = compact ? 22 : 30;
  const vals = series.items.map((i) => Number(i.value_numeric));
  const minVal = Math.min(...vals);
  const maxVal = Math.max(...vals);
  const span = maxVal - minVal || Math.abs(maxVal) * 0.2 || 1;
  const low = Math.max(0, minVal - span * 0.2);
  const high = maxVal + span * 0.2;

  const coords = series.items.map((obs, idx) => {
    const x =
      series.items.length === 1
        ? width / 2
        : padX + (idx / (series.items.length - 1)) * (width - padX * 2);
    const y =
      height -
      padY -
      ((Number(obs.value_numeric) - low) / (high - low || 1)) * (height - padY * 2);
    return { x, y, obs };
  });

  const lineD = coords
    .map((c, i) => `${i === 0 ? "M" : "L"} ${c.x.toFixed(1)} ${c.y.toFixed(1)}`)
    .join(" ");

  const areaD =
    coords.length > 1
      ? `${lineD} L ${coords[coords.length - 1].x.toFixed(1)} ${height - padY} L ${coords[0].x.toFixed(1)} ${height - padY} Z`
      : "";

  const accent = series.latest.is_abnormal === true ? "#ef4444" : "#0d9488";
  const gradId = `grad-${series.key.replace(/[^a-z0-9]/g, "")}-${compact ? "c" : "f"}`;

  const fmt = (n: number) =>
    Math.abs(n) >= 1000 ? n.toLocaleString("en-IN") : String(Number(n.toFixed(2)));

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      className={`w-full rounded-xl bg-slate-50 dark:bg-slate-950 ${
        compact ? "h-32" : "h-56 min-w-[460px]"
      }`}
    >
      <defs>
        <linearGradient id={gradId} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={accent} stopOpacity="0.28" />
          <stop offset="100%" stopColor={accent} stopOpacity="0.02" />
        </linearGradient>
      </defs>

      {[0, 0.5, 1].map((r) => {
        const gy = padY + r * (height - padY * 2);
        const labelVal = high - r * (high - low);
        return (
          <g key={r}>
            <line
              x1={padX}
              y1={gy}
              x2={width - padX}
              y2={gy}
              stroke="currentColor"
              strokeOpacity={0.1}
              strokeDasharray="3 3"
            />
            {!compact && (
              <text
                x={padX - 8}
                y={gy + 3}
                textAnchor="end"
                fontSize="10"
                fill="currentColor"
                opacity={0.5}
              >
                {fmt(labelVal)}
              </text>
            )}
          </g>
        );
      })}

      {areaD && <path d={areaD} fill={`url(#${gradId})`} />}

      {coords.length > 1 && (
        <path
          d={lineD}
          fill="none"
          stroke={accent}
          strokeWidth={compact ? 2.2 : 2.8}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      )}

      {coords.map(({ x, y, obs }, idx) => {
        const abnormal = obs.is_abnormal === true;
        return (
          <g key={`${obs.id || idx}`}>
            <circle
              cx={x}
              cy={y}
              r={compact ? 4.5 : 6}
              fill={abnormal ? "#ef4444" : "#0d9488"}
              stroke="#ffffff"
              strokeWidth={2}
            >
              <title>{`${obs.observed_date}: ${fmt(Number(obs.value_numeric))} ${series.unit}`}</title>
            </circle>
            <text
              x={x}
              y={y - (compact ? 8 : 11)}
              textAnchor="middle"
              fontSize={compact ? "10" : "11"}
              fontWeight="700"
              fill={abnormal ? "#ef4444" : "currentColor"}
            >
              {fmt(Number(obs.value_numeric))}
            </text>
            <text
              x={x}
              y={height - 6}
              textAnchor="middle"
              fontSize={compact ? "9" : "10"}
              fill="currentColor"
              opacity={0.55}
            >
              {obs.observed_date ? obs.observed_date.slice(5) : "—"}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/** Compact grid of multi-point trend charts embedded inside the Clinical Report */
export function MiniTrendGrid({ observations }: { observations: DoctorObservation[] }) {
  const multiPoint = useMemo(
    () => groupNumericObservations(observations).filter((s) => s.items.length >= 2),
    [observations]
  );

  if (multiPoint.length === 0) return null;

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {multiPoint.slice(0, 6).map((s) => (
        <div
          key={s.key}
          className="rounded-xl border border-slate-200 bg-white p-3.5 dark:border-slate-800 dark:bg-slate-900"
        >
          <div className="mb-2 flex items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="truncate text-xs font-bold text-slate-900 dark:text-white">
                {s.label}
              </p>
              <p className="truncate text-[11px] text-slate-500">
                {s.unit ? `${s.unit} • ` : ""}
                {s.reference ? `Ref: ${s.reference}` : ""}
              </p>
            </div>
            {s.deltaPct !== undefined && (
              <span
                className={`inline-flex shrink-0 items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                  s.latest.is_abnormal
                    ? "bg-red-500/15 text-red-600 dark:text-red-400"
                    : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                }`}
              >
                {s.deltaPct > 0 ? (
                  <TrendingUp className="h-3 w-3" />
                ) : s.deltaPct < 0 ? (
                  <TrendingDown className="h-3 w-3" />
                ) : (
                  <Minus className="h-3 w-3" />
                )}
                {Math.abs(s.deltaPct).toFixed(1)}%
              </span>
            )}
          </div>
          <SeriesSVG series={s} compact />
        </div>
      ))}
    </div>
  );
}

export function TrendChart({
  observations,
  lang,
}: {
  observations: DoctorObservation[];
  lang: "en" | "bn";
}) {
  const [onlyAbnormal, setOnlyAbnormal] = useState(false);
  const [selectedKey, setSelectedKey] = useState<string>("");

  const allSeries = useMemo(() => groupNumericObservations(observations), [observations]);
  const multiSeries = useMemo(() => allSeries.filter((s) => s.items.length >= 2), [allSeries]);

  const activeSeries = useMemo(() => {
    if (allSeries.length === 0) return null;
    return allSeries.find((s) => s.key === selectedKey) || allSeries[0];
  }, [allSeries, selectedKey]);

  const tableRows = useMemo(() => {
    const list = onlyAbnormal
      ? observations.filter((o) => o.is_abnormal === true)
      : observations;
    return [...list].sort((a, b) =>
      (b.observed_date || "").localeCompare(a.observed_date || "")
    );
  }, [observations, onlyAbnormal]);

  if (observations.length === 0) {
    return (
      <div className="rounded-2xl border border-slate-200 bg-white p-12 text-center text-sm text-slate-500 dark:border-slate-800 dark:bg-slate-900">
        {lang === "bn"
          ? "এই সময়কালের মধ্যে কোনো ল্যাব ভ্যালু বা ভাইটালস পাওয়া যায়নি।"
          : "No measurable lab values or vitals found for this period."}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {/* Multi-point comparative trend cards */}
      {multiSeries.length > 0 && (
        <div>
          <h3 className="mb-2.5 text-xs font-bold uppercase tracking-wider text-slate-500">
            {lang === "bn" ? "পরিবর্তনশীল ল্যাব ট্রেন্ড (একাধিক রিপোর্ট)" : "Comparative Trends (2+ Readings)"}
          </h3>
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {multiSeries.map((s) => {
              const active = activeSeries?.key === s.key;
              return (
                <button
                  key={s.key}
                  type="button"
                  onClick={() => setSelectedKey(s.key)}
                  className={`rounded-2xl border p-4 text-left transition ${
                    active
                      ? "border-teal-500 bg-teal-500/5 ring-1 ring-teal-500"
                      : "border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700"
                  }`}
                >
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-xs font-bold text-slate-900 dark:text-white">
                      {s.label}
                    </span>
                    {s.deltaPct !== undefined && (
                      <span
                        className={`inline-flex items-center gap-0.5 rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          s.latest.is_abnormal
                            ? "bg-red-500/15 text-red-600 dark:text-red-400"
                            : "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        }`}
                      >
                        {s.deltaPct > 0 ? "↑" : s.deltaPct < 0 ? "↓" : "→"}{" "}
                        {Math.abs(s.deltaPct).toFixed(1)}%
                      </span>
                    )}
                  </div>
                  <p className="mt-1 font-mono text-lg font-extrabold text-slate-900 dark:text-white">
                    {Number(s.latest.value_numeric).toLocaleString("en-IN")}{" "}
                    <span className="text-xs font-normal text-slate-500">{s.unit}</span>
                  </p>
                  <p className="text-[11px] text-slate-500">
                    {s.previous
                      ? `${Number(s.previous.value_numeric).toLocaleString("en-IN")} (${s.previous.observed_date}) → ${s.latest.observed_date}`
                      : s.latest.observed_date}
                  </p>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Detailed Chart for Selected Parameter */}
      {activeSeries && (
        <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-white">
                <Activity className="h-4 w-4 text-teal-600 dark:text-teal-400" />
                {activeSeries.label} {activeSeries.unit ? `(${activeSeries.unit})` : ""}
              </h3>
              <p className="mt-0.5 text-xs text-slate-500">
                {activeSeries.reference
                  ? `${lang === "bn" ? "স্বাভাবিক সীমা" : "Reference Range"}: ${activeSeries.reference}`
                  : `${activeSeries.items.length} reading(s)`}
              </p>
            </div>

            <select
              value={activeSeries.key}
              onChange={(e) => setSelectedKey(e.target.value)}
              className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs font-semibold outline-none focus:border-teal-500 dark:border-slate-700 dark:bg-slate-950"
            >
              {allSeries.map((g) => (
                <option key={g.key} value={g.key}>
                  {g.hasAbnormal ? "⚠ " : ""}
                  {g.label} ({g.items.length})
                </option>
              ))}
            </select>
          </div>

          <div className="mt-4 flex flex-wrap gap-1.5">
            {allSeries.map((g) => {
              const selected = g.key === activeSeries.key;
              return (
                <button
                  key={g.key}
                  type="button"
                  onClick={() => setSelectedKey(g.key)}
                  className={`inline-flex items-center gap-1 rounded-lg px-2.5 py-1 text-xs font-medium transition ${
                    selected
                      ? "bg-teal-600 text-white"
                      : g.hasAbnormal
                      ? "border border-red-300 bg-red-50 text-red-700 hover:bg-red-100 dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
                      : "border border-slate-200 bg-slate-50 text-slate-700 hover:bg-slate-100 dark:border-slate-800 dark:bg-slate-950 dark:text-slate-300"
                  }`}
                >
                  {g.hasAbnormal && <AlertTriangle className="h-3 w-3" />}
                  {g.label}
                </button>
              );
            })}
          </div>

          <div className="mt-4 overflow-x-auto">
            <SeriesSVG series={activeSeries} />
          </div>
        </div>
      )}

      {/* Full Observations Table */}
      <div className="rounded-2xl border border-slate-200 bg-white p-5 dark:border-slate-800 dark:bg-slate-900">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
          <h3 className="text-sm font-bold text-slate-900 dark:text-white">
            {lang === "bn" ? "সব ল্যাব ও ভাইটালস রেকর্ড" : "All Lab & Vital Observations"} (
            {tableRows.length})
          </h3>
          <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-slate-600 dark:text-slate-300">
            <input
              type="checkbox"
              checked={onlyAbnormal}
              onChange={(e) => setOnlyAbnormal(e.target.checked)}
              className="rounded border-slate-300 accent-red-600"
            />
            {lang === "bn" ? "শুধু অস্বাভাবিক (Abnormal) দেখাও" : "Show abnormal only"}
          </label>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500 dark:border-slate-800">
                <th className="py-2 pr-4">{lang === "bn" ? "তারিখ" : "Date"}</th>
                <th className="py-2 pr-4">{lang === "bn" ? "টেস্ট / ভাইটাল" : "Test / Vital"}</th>
                <th className="py-2 pr-4">{lang === "bn" ? "ফলাফল" : "Value"}</th>
                <th className="py-2 pr-4">{lang === "bn" ? "রেফারেন্স" : "Reference"}</th>
                <th className="py-2">{lang === "bn" ? "অবস্থা" : "Status"}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 dark:divide-slate-800">
              {tableRows.map((obs, idx) => (
                <tr key={`${obs.id || idx}`}>
                  <td className="py-2.5 pr-4 whitespace-nowrap text-slate-500">
                    {obs.observed_date || "—"}
                  </td>
                  <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-white">
                    {obs.display_name}
                  </td>
                  <td className="py-2.5 pr-4 font-mono">
                    {obs.value_numeric !== null && obs.value_numeric !== undefined
                      ? Number(obs.value_numeric).toLocaleString("en-IN")
                      : obs.value_text || "—"}{" "}
                    {obs.unit || ""}
                  </td>
                  <td className="py-2.5 pr-4 text-slate-500">{obs.reference_range || "—"}</td>
                  <td className="py-2.5">
                    {obs.is_abnormal === true ? (
                      <span className="rounded-full bg-red-500/15 px-2 py-0.5 font-semibold text-red-600 dark:text-red-400">
                        {lang === "bn" ? "অস্বাভাবিক" : "Abnormal"}
                      </span>
                    ) : obs.is_abnormal === false ? (
                      <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-semibold text-emerald-600 dark:text-emerald-400">
                        {lang === "bn" ? "স্বাভাবিক" : "Normal"}
                      </span>
                    ) : (
                      "—"
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
