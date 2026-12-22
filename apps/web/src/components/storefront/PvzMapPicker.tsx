"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  Banknote,
  CheckCircle2,
  Clock,
  CreditCard,
  Loader2,
  MapPin,
  Minus,
  Navigation,
  Plus,
  RotateCcw,
  Search,
  Shirt,
} from "lucide-react";
import {
  DELIVERY_PROVIDERS_CATALOG,
  type DeliveryMode,
  type DeliveryProviderCode,
  type PickupPoint,
  type ThemeTokens,
} from "@vitrina/shared";
import { ApiError, apiGet } from "@/lib/api";
import { isDarkColor } from "./types";

export interface PvzMapPickerProps {
  slug: string;
  city: string;
  providerCode: DeliveryProviderCode;
  mode?: DeliveryMode;
  selectedPointId?: string | null;
  onSelect: (point: PickupPoint) => void;
  tokens: ThemeTokens;
}

interface PvzApiResponse {
  city: string;
  points: PickupPoint[];
  total: number;
}

interface ProjectedPoint {
  point: PickupPoint;
  x: number;
  y: number;
}

function projectPointsToCanvas(
  points: readonly PickupPoint[],
  width: number,
  height: number,
): ProjectedPoint[] {
  if (points.length === 0) return [];
  if (points.length === 1) {
    return [{ point: points[0]!, x: width / 2, y: height / 2 }];
  }

  let minLat = Infinity;
  let maxLat = -Infinity;
  let minLng = Infinity;
  let maxLng = -Infinity;

  for (const p of points) {
    if (p.lat < minLat) minLat = p.lat;
    if (p.lat > maxLat) maxLat = p.lat;
    if (p.lng < minLng) minLng = p.lng;
    if (p.lng > maxLng) maxLng = p.lng;
  }

  const latSpan = Math.max(0.012, maxLat - minLat);
  const lngSpan = Math.max(0.018, maxLng - minLng);
  const padX = 72;
  const padY = 66;
  const innerW = width - padX * 2;
  const innerH = height - padY * 2;

  return points.map((point, idx) => {
    const normX = (point.lng - minLng) / lngSpan;
    const normY = 1 - (point.lat - minLat) / latSpan;
    // Slight deterministic offset if coordinates are identical
    const jitterX =
      maxLng - minLng < 0.0005 ? ((idx % 3) - 1) * 34 : 0;
    const jitterY =
      maxLat - minLat < 0.0005 ? (Math.floor(idx / 3) - 0.5) * 34 : 0;

    return {
      point,
      x: Math.max(44, Math.min(width - 44, padX + normX * innerW + jitterX)),
      y: Math.max(44, Math.min(height - 96, padY + normY * innerH + jitterY)),
    };
  });
}

export function PvzMapPicker({
  slug,
  city,
  providerCode,
  mode,
  selectedPointId,
  onSelect,
  tokens,
}: PvzMapPickerProps) {
  const [points, setPoints] = useState<PickupPoint[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [search, setSearch] = useState("");
  const [onlyFitting, setOnlyFitting] = useState(false);
  const [onlyCard, setOnlyCard] = useState(false);
  const [hoveredId, setHoveredId] = useState<string | null>(null);
  const [zoom, setZoom] = useState(1);

  const isDark = isDarkColor(tokens.colorSurface);
  const providerMeta = DELIVERY_PROVIDERS_CATALOG[providerCode];
  const pinColor = providerMeta?.badgeColor || tokens.colorPrimary;
  const pinTextColor =
    pinColor.toUpperCase() === "#FFCC00" ? "#111827" : "#FFFFFF";

  useEffect(() => {
    let cancelled = false;
    async function loadPoints() {
      setLoading(true);
      setError(null);
      try {
        const params = new URLSearchParams();
        if (city) params.set("city", city);
        if (providerCode) params.set("providerCode", providerCode);
        if (mode && mode !== "courier") params.set("mode", mode);

        const res = await apiGet<PvzApiResponse>(
          `/api/storefront/${encodeURIComponent(slug)}/delivery/pvz?${params.toString()}`,
          { skipAuthRefresh: true },
        );
        if (cancelled) return;
        const loaded = res.points ?? [];
        setPoints(loaded);
        setZoom(1);
        // Auto-select first point if nothing is selected or selected is not in this list
        if (
          loaded.length > 0 &&
          (!selectedPointId || !loaded.some((p) => p.id === selectedPointId))
        ) {
          onSelect(loaded[0]!);
        }
      } catch (err) {
        if (cancelled) return;
        setError(
          err instanceof ApiError
            ? err.message
            : "Не удалось загрузить список пунктов выдачи.",
        );
      } finally {
        if (!cancelled) setLoading(false);
      }
    }
    void loadPoints();
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [slug, city, providerCode, mode]);

  const filteredPoints = useMemo(() => {
    const q = search.trim().toLowerCase();
    return points.filter((p) => {
      if (onlyFitting && !p.hasFittingRoom) return false;
      if (onlyCard && !p.acceptsCard) return false;
      if (!q) return true;
      return (
        p.name.toLowerCase().includes(q) ||
        p.address.toLowerCase().includes(q) ||
        p.code.toLowerCase().includes(q)
      );
    });
  }, [points, search, onlyFitting, onlyCard]);

  const projected = useMemo(
    () => projectPointsToCanvas(filteredPoints, 600, 420),
    [filteredPoints],
  );

  const activePoint = useMemo(() => {
    if (hoveredId) {
      const h = filteredPoints.find((p) => p.id === hoveredId);
      if (h) return h;
    }
    if (selectedPointId) {
      const s = filteredPoints.find((p) => p.id === selectedPointId);
      if (s) return s;
    }
    return filteredPoints[0] ?? null;
  }, [filteredPoints, hoveredId, selectedPointId]);

  const focusCoords = useMemo(() => {
    const target = projected.find((p) => p.point.id === activePoint?.id);
    return target ? { x: target.x, y: target.y } : { x: 300, y: 210 };
  }, [projected, activePoint]);

  const mapBg = isDark ? "#0F172A" : "#EEF3F8";
  const mapBlock = isDark ? "#172033" : "#E3EAF2";
  const mapPark = isDark ? "#142A27" : "#D9EFE1";
  const mapRoadMinor = isDark ? "#24324B" : "#FFFFFF";
  const mapRoadMajor = isDark ? "#334768" : "#FDE68A";
  const mapRiver = isDark ? "#122B4A" : "#CBE3FA";

  return (
    <div
      className="overflow-hidden"
      style={{
        border: `1px solid ${tokens.colorBorder}`,
        borderRadius: tokens.radiusCard,
        backgroundColor: tokens.colorSurface,
      }}
    >
      {/* Top Bar */}
      <div
        className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 text-xs"
        style={{
          borderBottom: `1px solid ${tokens.colorBorder}`,
          backgroundColor: tokens.colorBg,
        }}
      >
        <div className="flex items-center gap-2">
          <span
            className="h-2.5 w-2.5 rounded-full shrink-0"
            style={{ backgroundColor: pinColor }}
          />
          <span className="font-semibold">
            {providerMeta?.shortName ?? "Пункты выдачи"} · г. {city}
          </span>
          <span style={{ color: tokens.colorMuted }}>
            ({filteredPoints.length} из {points.length})
          </span>
        </div>

        <div className="flex flex-wrap items-center gap-1.5">
          <button
            type="button"
            onClick={() => setOnlyFitting((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium transition-colors"
            style={{
              borderRadius: tokens.radiusButton,
              backgroundColor: onlyFitting ? tokens.colorPrimary : tokens.colorSurface,
              color: onlyFitting ? tokens.colorPrimaryText : tokens.colorMuted,
              border: `1px solid ${onlyFitting ? tokens.colorPrimary : tokens.colorBorder}`,
            }}
          >
            <Shirt className="h-3 w-3" />
            Примерка
          </button>
          <button
            type="button"
            onClick={() => setOnlyCard((v) => !v)}
            className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium transition-colors"
            style={{
              borderRadius: tokens.radiusButton,
              backgroundColor: onlyCard ? tokens.colorPrimary : tokens.colorSurface,
              color: onlyCard ? tokens.colorPrimaryText : tokens.colorMuted,
              border: `1px solid ${onlyCard ? tokens.colorPrimary : tokens.colorBorder}`,
            }}
          >
            <CreditCard className="h-3 w-3" />
            Оплата картой
          </button>
        </div>
      </div>

      {loading ? (
        <div className="flex flex-col items-center justify-center gap-2 py-16 text-sm">
          <Loader2
            className="h-6 w-6 animate-spin"
            style={{ color: tokens.colorPrimary }}
          />
          <span style={{ color: tokens.colorMuted }}>
            Загружаем карту пунктов выдачи в г. {city}...
          </span>
        </div>
      ) : error ? (
        <div className="p-6 text-center text-sm text-rose-500">{error}</div>
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Interactive Vector Map Canvas */}
          <div
            className="lg:col-span-7 relative h-[340px] sm:h-[400px] overflow-hidden select-none lg:border-r"
            style={{
              backgroundColor: mapBg,
              borderColor: tokens.colorBorder,
            }}
          >
            <svg
              viewBox="0 0 600 420"
              className="h-full w-full block"
              role="img"
              aria-label={`Интерактивная карта пунктов выдачи в г. ${city}`}
            >
              <g
                style={{
                  transform: `translate(${300 - focusCoords.x * zoom}px, ${210 - focusCoords.y * zoom}px) scale(${zoom})`,
                  transformOrigin: "0 0",
                  transition: "transform 280ms cubic-bezier(0.22, 1, 0.36, 1)",
                }}
              >
                {/* Base City Canvas */}
                <rect x="-300" y="-300" width="1200" height="1020" fill={mapBg} />

                {/* Stylized Urban Blocks */}
                <rect x="40" y="30" width="120" height="75" rx="8" fill={mapBlock} />
                <rect x="195" y="25" width="145" height="80" rx="8" fill={mapBlock} />
                <rect x="375" y="35" width="165" height="75" rx="8" fill={mapBlock} />
                <rect x="35" y="135" width="130" height="95" rx="10" fill={mapPark} />
                <rect x="200" y="135" width="140" height="100" rx="8" fill={mapBlock} />
                <rect x="380" y="140" width="150" height="90" rx="8" fill={mapBlock} />
                <rect x="50" y="265" width="135" height="95" rx="8" fill={mapBlock} />
                <rect x="220" y="270" width="140" height="85" rx="10" fill={mapPark} />
                <rect x="395" y="260" width="155" height="105" rx="8" fill={mapBlock} />

                {/* Stylized River Curve */}
                <path
                  d="M -40 315 C 90 275, 175 210, 295 235 C 415 260, 495 160, 640 130"
                  fill="none"
                  stroke={mapRiver}
                  strokeWidth="22"
                  strokeLinecap="round"
                  opacity="0.85"
                />

                {/* Minor Street Grid */}
                {[75, 155, 235, 315, 395, 475, 550].map((x) => (
                  <line
                    key={`vx-${x}`}
                    x1={x}
                    y1={-40}
                    x2={x}
                    y2={460}
                    stroke={mapRoadMinor}
                    strokeWidth="2.5"
                    opacity="0.7"
                  />
                ))}
                {[65, 125, 190, 255, 330, 385].map((y) => (
                  <line
                    key={`hy-${y}`}
                    x1={-40}
                    y1={y}
                    x2={640}
                    y2={y}
                    stroke={mapRoadMinor}
                    strokeWidth="2.5"
                    opacity="0.7"
                  />
                ))}

                {/* Arterial Avenues & Ring Road */}
                <ellipse
                  cx="300"
                  cy="205"
                  rx="215"
                  ry="142"
                  fill="none"
                  stroke={mapRoadMajor}
                  strokeWidth="4.5"
                  opacity="0.75"
                />
                <path
                  d="M -20 120 L 620 290"
                  stroke={mapRoadMajor}
                  strokeWidth="4"
                  opacity="0.65"
                />
                <path
                  d="M 182 -20 L 365 440"
                  stroke={mapRoadMajor}
                  strokeWidth="4"
                  opacity="0.65"
                />

                {/* Subtle City Center Crosshair */}
                <circle
                  cx="300"
                  cy="205"
                  r="62"
                  fill="none"
                  stroke={pinColor}
                  strokeWidth="1"
                  strokeDasharray="4 4"
                  opacity="0.3"
                />

                {/* PVZ Interactive Pins */}
                {projected.map(({ point, x, y }, index) => {
                  const isSelected = point.id === selectedPointId;
                  const isHovered = point.id === hoveredId;
                  const scale = isSelected ? 1.24 : isHovered ? 1.14 : 1;

                  return (
                    <g
                      key={point.id}
                      transform={`translate(${x}, ${y}) scale(${scale / Math.sqrt(zoom)})`}
                      className="cursor-pointer"
                      onClick={() => onSelect(point)}
                      onMouseEnter={() => setHoveredId(point.id)}
                      onMouseLeave={() => setHoveredId(null)}
                    >
                      {isSelected ? (
                        <circle
                          cx="0"
                          cy="-12"
                          r="21"
                          fill={pinColor}
                          opacity="0.24"
                        />
                      ) : null}
                      {/* Drop shadow */}
                      <ellipse
                        cx="0"
                        cy="2"
                        rx="9"
                        ry="3.5"
                        fill="rgba(0,0,0,0.28)"
                      />
                      {/* Pin Teardrop */}
                      <path
                        d="M 0 0 C -8 -10, -13 -15, -13 -22 A 13 13 0 1 1 13 -22 C 13 -15, 8 -10, 0 0 Z"
                        fill={isSelected ? pinColor : isDark ? "#1E293B" : "#FFFFFF"}
                        stroke={pinColor}
                        strokeWidth={isSelected ? 2.5 : 2.5}
                      />
                      <text
                        x="0"
                        y="-18"
                        textAnchor="middle"
                        fontSize="10"
                        fontWeight="800"
                        fill={isSelected ? pinTextColor : isDark ? "#F8FAFC" : "#0F172A"}
                      >
                        {index + 1}
                      </text>
                    </g>
                  );
                })}
              </g>
            </svg>

            {/* City Watermark */}
            <div
              className="pointer-events-none absolute left-3 top-3 inline-flex items-center gap-1.5 px-2.5 py-1 text-[11px] font-semibold backdrop-blur-md shadow-xs"
              style={{
                backgroundColor: isDark
                  ? "rgba(15,23,42,0.86)"
                  : "rgba(255,255,255,0.92)",
                color: tokens.colorText,
                border: `1px solid ${tokens.colorBorder}`,
                borderRadius: tokens.radiusButton,
              }}
            >
              <Navigation className="h-3 w-3" style={{ color: pinColor }} />
              {city}
            </div>

            {/* Zoom Controls */}
            <div
              className="absolute right-3 top-3 flex flex-col overflow-hidden shadow-sm"
              style={{
                backgroundColor: isDark
                  ? "rgba(15,23,42,0.9)"
                  : "rgba(255,255,255,0.94)",
                border: `1px solid ${tokens.colorBorder}`,
                borderRadius: tokens.radiusButton,
              }}
            >
              <button
                type="button"
                aria-label="Приблизить карту"
                onClick={() => setZoom((z) => Math.min(2.4, +(z + 0.35).toFixed(2)))}
                className="flex h-8 w-8 items-center justify-center hover:opacity-75 transition-opacity"
                style={{
                  color: tokens.colorText,
                  borderBottom: `1px solid ${tokens.colorBorder}`,
                }}
              >
                <Plus className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Отдалить карту"
                onClick={() => setZoom((z) => Math.max(1, +(z - 0.35).toFixed(2)))}
                className="flex h-8 w-8 items-center justify-center hover:opacity-75 transition-opacity"
                style={{
                  color: tokens.colorText,
                  borderBottom: `1px solid ${tokens.colorBorder}`,
                }}
              >
                <Minus className="h-4 w-4" />
              </button>
              <button
                type="button"
                aria-label="Сбросить масштаб"
                onClick={() => setZoom(1)}
                className="flex h-8 w-8 items-center justify-center hover:opacity-75 transition-opacity"
                style={{ color: tokens.colorText }}
              >
                <RotateCcw className="h-3.5 w-3.5" />
              </button>
            </div>

            {/* Active Pin Tooltip Overlay Card */}
            {activePoint ? (
              <div
                className="absolute bottom-3 left-3 right-3 p-3 shadow-lg backdrop-blur-md"
                style={{
                  backgroundColor: isDark
                    ? "rgba(15,23,42,0.94)"
                    : "rgba(255,255,255,0.96)",
                  color: tokens.colorText,
                  border: `1px solid ${
                    activePoint.id === selectedPointId
                      ? pinColor
                      : tokens.colorBorder
                  }`,
                  borderRadius: tokens.radiusCard,
                }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 space-y-1">
                    <div className="flex items-center gap-2">
                      <span
                        className="px-1.5 py-0.5 text-[10px] font-bold"
                        style={{
                          backgroundColor: pinColor,
                          color: pinTextColor,
                          borderRadius: "4px",
                        }}
                      >
                        {providerMeta?.shortName}
                      </span>
                      <p className="text-xs font-bold truncate">
                        {activePoint.name}
                      </p>
                    </div>
                    <p
                      className="text-xs truncate"
                      style={{ color: tokens.colorMuted }}
                    >
                      {activePoint.address}
                    </p>
                    <div
                      className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px]"
                      style={{ color: tokens.colorMuted }}
                    >
                      <span className="inline-flex items-center gap-1">
                        <Clock className="h-3 w-3" />
                        {activePoint.workHours}
                      </span>
                      {activePoint.hasFittingRoom ? (
                        <span className="text-emerald-500 font-medium">
                          Примерка
                        </span>
                      ) : null}
                      {activePoint.acceptsCard ? <span>Картой</span> : null}
                      {activePoint.acceptsCash ? <span>Наличными</span> : null}
                    </div>
                  </div>

                  {activePoint.id === selectedPointId ? (
                    <span className="inline-flex shrink-0 items-center gap-1 px-2.5 py-1 text-[11px] font-semibold text-emerald-600 bg-emerald-500/15 rounded-md">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Выбран
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onSelect(activePoint)}
                      className="shrink-0 px-3 py-1.5 text-xs font-semibold transition-opacity hover:opacity-90"
                      style={{
                        backgroundColor: tokens.colorPrimary,
                        color: tokens.colorPrimaryText,
                        borderRadius: tokens.radiusButton,
                      }}
                    >
                      Выбрать
                    </button>
                  )}
                </div>
              </div>
            ) : null}
          </div>

          {/* Right Searchable PVZ List */}
          <div className="lg:col-span-5 flex flex-col h-[340px] sm:h-[400px]">
            <div
              className="p-3"
              style={{ borderBottom: `1px solid ${tokens.colorBorder}` }}
            >
              <div className="relative">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2"
                  style={{ color: tokens.colorMuted }}
                />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Поиск по улице, метро или коду ПВЗ..."
                  className="h-9 w-full pl-9 pr-3 text-xs focus:outline-none"
                  style={{
                    backgroundColor: tokens.colorBg,
                    color: tokens.colorText,
                    border: `1px solid ${tokens.colorBorder}`,
                    borderRadius: tokens.radiusButton,
                  }}
                />
              </div>
            </div>

            <div className="flex-1 overflow-y-auto divide-y" style={{ borderColor: tokens.colorBorder }}>
              {filteredPoints.length === 0 ? (
                <div
                  className="p-6 text-center text-xs"
                  style={{ color: tokens.colorMuted }}
                >
                  По вашему фильтру пункты выдачи не найдены. Попробуйте
                  сбросить поиск.
                </div>
              ) : (
                filteredPoints.map((point, index) => {
                  const isSelected = point.id === selectedPointId;
                  return (
                    <button
                      key={point.id}
                      type="button"
                      onClick={() => onSelect(point)}
                      onMouseEnter={() => setHoveredId(point.id)}
                      onMouseLeave={() => setHoveredId(null)}
                      className="w-full text-left p-3.5 transition-colors flex items-start gap-3"
                      style={{
                        backgroundColor: isSelected
                          ? `${pinColor}16`
                          : "transparent",
                        borderColor: tokens.colorBorder,
                      }}
                    >
                      <span
                        className="mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full text-[11px] font-bold"
                        style={{
                          backgroundColor: isSelected
                            ? pinColor
                            : tokens.colorBg,
                          color: isSelected ? pinTextColor : tokens.colorText,
                          border: `1.5px solid ${pinColor}`,
                        }}
                      >
                        {index + 1}
                      </span>

                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-bold leading-snug truncate">
                            {point.name}
                          </span>
                          {isSelected ? (
                            <CheckCircle2
                              className="h-4 w-4 shrink-0"
                              style={{ color: pinColor }}
                            />
                          ) : (
                            <MapPin
                              className="h-3.5 w-3.5 shrink-0 opacity-40"
                            />
                          )}
                        </div>
                        <p
                          className="text-xs leading-snug"
                          style={{ color: tokens.colorMuted }}
                        >
                          {point.address}
                        </p>
                        <p
                          className="text-[11px] inline-flex items-center gap-1"
                          style={{ color: tokens.colorMuted }}
                        >
                          <Clock className="h-3 w-3 shrink-0" />
                          {point.workHours}
                        </p>
                        <div className="pt-1 flex flex-wrap gap-1.5">
                          {point.hasFittingRoom ? (
                            <span
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-medium"
                              style={{
                                backgroundColor: "rgba(16,185,129,0.12)",
                                color: "#10B981",
                                borderRadius: "4px",
                              }}
                            >
                              <Shirt className="h-2.5 w-2.5" />
                              Примерка
                            </span>
                          ) : null}
                          {point.acceptsCard ? (
                            <span
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-medium"
                              style={{
                                backgroundColor: tokens.colorBg,
                                color: tokens.colorMuted,
                                border: `1px solid ${tokens.colorBorder}`,
                                borderRadius: "4px",
                              }}
                            >
                              <CreditCard className="h-2.5 w-2.5" />
                              Картой
                            </span>
                          ) : null}
                          {point.acceptsCash ? (
                            <span
                              className="inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-medium"
                              style={{
                                backgroundColor: tokens.colorBg,
                                color: tokens.colorMuted,
                                border: `1px solid ${tokens.colorBorder}`,
                                borderRadius: "4px",
                              }}
                            >
                              <Banknote className="h-2.5 w-2.5" />
                              Наличными
                            </span>
                          ) : null}
                        </div>
                      </div>
                    </button>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
