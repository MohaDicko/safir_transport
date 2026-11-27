'use client';

import React, { useEffect, useRef, useState } from 'react';
import * as maplibregl from 'maplibre-gl';
import { MapPinArea } from '@phosphor-icons/react';

interface CorridorMapProps {
  corridors: any[];
  fleet: any[];
}

export default function CorridorMap({ corridors, fleet }: CorridorMapProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const mapRef = useRef<maplibregl.Map | null>(null);
  const markersRef = useRef<maplibregl.Marker[]>([]);
  const [selectedCorridor, setSelectedCorridor] = useState<string>('ALL');

  useEffect(() => {
    if (!containerRef.current || mapRef.current) return;

    const map = new maplibregl.Map({
      container: containerRef.current,
      style: {
        version: 8,
        sources: {
          osm: {
            type: 'raster',
            tiles: ['https://tile.openstreetmap.org/{z}/{x}/{y}.png'],
            tileSize: 256,
            attribution: '&copy; OpenStreetMap contributors',
          },
        },
        layers: [
          {
            id: 'osm-raster-layer',
            type: 'raster',
            source: 'osm',
            minzoom: 0,
            maxzoom: 19,
            paint: {
              'raster-saturation': -0.22,
              'raster-contrast': 0.06,
            },
          },
        ],
      },
      center: [-7.5, 10.6],
      zoom: 4.5,
    });

    map.addControl(new maplibregl.NavigationControl({ showCompass: false }), 'bottom-right');
    mapRef.current = map;

    return () => {
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];
      map.remove();
      mapRef.current = null;
    };
  }, []);

  useEffect(() => {
    const map = mapRef.current;
    if (!map || corridors.length === 0) return;

    const renderLayers = () => {
      markersRef.current.forEach((m) => m.remove());
      markersRef.current = [];

      const geojson: GeoJSON.FeatureCollection = {
        type: 'FeatureCollection',
        features: corridors.map((c) => ({
          type: 'Feature' as const,
          properties: {
            code: c.code,
            name: c.name,
            active: selectedCorridor === c.code ? 1 : 0,
          },
          geometry: {
            type: 'LineString' as const,
            coordinates: [
              [c.originCoords.lng, c.originCoords.lat],
              [c.borderCoords.lng, c.borderCoords.lat],
              [c.destinationCoords.lng, c.destinationCoords.lat],
            ],
          },
        })),
      };

      if (map.getSource('corridors')) {
        (map.getSource('corridors') as maplibregl.GeoJSONSource).setData(geojson);
      } else {
        map.addSource('corridors', { type: 'geojson', data: geojson });
        map.addLayer({
          id: 'corridors-halo',
          type: 'line',
          source: 'corridors',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: {
            'line-color': [
              'case',
              ['==', ['get', 'active'], 1],
              '#F37021',
              '#0072CE',
            ],
            'line-width': ['case', ['==', ['get', 'active'], 1], 10, 7],
            'line-opacity': ['case', ['==', ['get', 'active'], 1], 0.35, 0.2],
          },
        });
        map.addLayer({
          id: 'corridors-line',
          type: 'line',
          source: 'corridors',
          layout: { 'line-cap': 'round', 'line-join': 'round' },
          paint: {
            'line-color': [
              'case',
              ['==', ['get', 'active'], 1],
              '#F37021',
              '#005EB8',
            ],
            'line-width': ['case', ['==', ['get', 'active'], 1], 4, 2.5],
            'line-opacity': 0.92,
          },
        });
      }

      // Hub Bamako Marker with Pulsing Ring + Direct Label
      const hubEl = document.createElement('div');
      hubEl.style.cssText = 'display:flex;flex-direction:column;align-items:center;cursor:pointer;';
      hubEl.innerHTML = `
        <div style="background:#0A1F44;color:#FFFFFF;padding:2px 8px;border-radius:999px;font-size:10px;font-weight:800;letter-spacing:0.05em;border:1.5px solid #F37021;box-shadow:0 3px 10px rgba(10,31,68,0.35);margin-bottom:3px;white-space:nowrap;">HUB BAMAKO</div>
        <div style="width:14px;height:14px;border-radius:9999px;background:#0A1F44;border:3px solid #F37021;box-shadow:0 0 0 4px rgba(243,112,33,0.28);"></div>
      `;
      const hubMarker = new maplibregl.Marker({ element: hubEl, anchor: 'bottom' })
        .setLngLat([-8.0029, 12.6392])
        .setPopup(
          new maplibregl.Popup({ offset: 14 }).setHTML(
            `<div style="min-width:200px;">
              <div style="background:#0A1F44;color:#fff;padding:8px 11px;font-weight:800;font-size:12px;border-bottom:2px solid #F37021;">Hub Bamako (Sotuba)</div>
              <div style="padding:9px 11px;font-size:12px;color:#334155;">Centre de dispatching multi-vectoriel<br/><strong>5 corridors</strong> portuaires connectés</div>
            </div>`,
          ),
        )
        .addTo(map);
      markersRef.current.push(hubMarker);

      // Origin Ports & Border Geofences with clean port labels
      corridors.forEach((c) => {
        const isSelected = selectedCorridor === c.code;
        const portEl = document.createElement('div');
        portEl.style.cssText = 'display:flex;flex-direction:column;align-items:center;cursor:pointer;';
        portEl.innerHTML = `
          <div style="width:11px;height:11px;border-radius:9999px;background:#ffffff;border:3px solid ${isSelected ? '#F37021' : '#005EB8'};box-shadow:0 2px 6px rgba(10,31,68,0.25);"></div>
          <span style="margin-top:2px;background:rgba(255,255,255,0.92);color:#0A1F44;padding:1px 6px;border-radius:6px;font-size:10px;font-weight:700;border:1px solid #D4E0F0;white-space:nowrap;">${c.originCoords.label}</span>
        `;
        const portMarker = new maplibregl.Marker({ element: portEl, anchor: 'top' })
          .setLngLat([c.originCoords.lng, c.originCoords.lat])
          .setPopup(
            new maplibregl.Popup({ offset: 12 }).setHTML(
              `<div style="min-width:200px;">
                <div style="background:#005EB8;color:#fff;padding:7px 11px;font-weight:800;font-size:12px;">${c.originPort}</div>
                <div style="padding:8px 11px;font-size:12px;color:#334155;">Distance : <strong>${c.distanceKm} km</strong> (~${c.estimatedDays} j)<br/>Frontière : ${c.borderPost}</div>
              </div>`,
            ),
          )
          .addTo(map);
        markersRef.current.push(portMarker);

        const borderEl = document.createElement('div');
        borderEl.innerHTML = `<div title="Douane ${c.borderPost}" style="width:11px;height:11px;border-radius:9999px;border:2px dashed #D97706;background:rgba(243,112,33,0.22);cursor:pointer;"></div>`;
        const borderMarker = new maplibregl.Marker({ element: borderEl })
          .setLngLat([c.borderCoords.lng, c.borderCoords.lat])
          .setPopup(
            new maplibregl.Popup({ offset: 12 }).setHTML(
              `<div style="min-width:190px;">
                <div style="background:#B54708;color:#fff;padding:7px 11px;font-weight:800;font-size:12px;">Douane : ${c.borderPost}</div>
                <div style="padding:8px 11px;font-size:12px;color:#334155;">Geofence PostGIS actif<br/>Contrôle scellés &amp; TRIE CEDEAO</div>
              </div>`,
            ),
          )
          .addTo(map);
        markersRef.current.push(borderMarker);
      });

      // Live Fleet GPS Markers with Plate Tags
      fleet.forEach((v) => {
        const isBlocked = !v.hseCompliance?.compliant;
        const bg = isBlocked
          ? '#DC2626'
          : v.vector === 'HYDROCARBURES'
          ? '#D97706'
          : v.vector === 'CONTENEURS'
          ? '#0D9468'
          : '#005EB8';

        const el = document.createElement('div');
        el.style.cssText = 'display:flex;align-items:center;gap:4px;cursor:pointer;';
        el.innerHTML = `
          <div style="background:${bg};color:#ffffff;padding:2px 6px;border-radius:6px;font-size:10px;font-weight:800;border:1.5px solid #ffffff;box-shadow:0 2px 8px rgba(10,31,68,0.35);white-space:nowrap;">${v.plateNumber}</div>
        `;
        const marker = new maplibregl.Marker({ element: el })
          .setLngLat([v.currentCoords.lng, v.currentCoords.lat])
          .setPopup(
            new maplibregl.Popup({ offset: 12 }).setHTML(
              `<div style="min-width:215px;">
                <div style="background:${bg};color:#fff;padding:7px 11px;font-weight:800;font-size:12px;">${v.plateNumber} · ${v.vector}</div>
                <div style="padding:9px 11px;font-size:12px;color:#334155;">
                  <div style="font-weight:700;color:#0B192E;">${v.carrierName}</div>
                  <div>Chauffeur : ${v.driverName}</div>
                  <div style="margin-top:4px;font-weight:700;color:${isBlocked ? '#DC2626' : '#0D9468'};">
                    ${isBlocked ? 'Bloqué HSE — Certificat expiré' : '✓ ' + (v.currentCoords.label || 'GPS Live')}
                  </div>
                </div>
              </div>`,
            ),
          )
          .addTo(map);
        markersRef.current.push(marker);
      });
    };

    if (map.isStyleLoaded()) {
      renderLayers();
    } else {
      map.once('load', renderLayers);
    }
  }, [corridors, fleet, selectedCorridor]);

  const handleFlyTo = (code: string) => {
    setSelectedCorridor(code);
    const map = mapRef.current;
    if (!map) return;
    if (code === 'ALL') {
      map.flyTo({ center: [-7.5, 10.6], zoom: 4.5, duration: 750 });
      return;
    }
    const c = corridors.find((item) => item.code === code);
    if (c) {
      map.flyTo({
        center: [
          (c.originCoords.lng + c.destinationCoords.lng) / 2,
          (c.originCoords.lat + c.destinationCoords.lat) / 2,
        ],
        zoom: 5.7,
        duration: 750,
      });
    }
  };

  return (
    <div className="tdm-card overflow-hidden flex flex-col">
      <div className="px-5 py-3.5 border-b border-[var(--tdm-border)] flex flex-wrap items-center justify-between gap-2 bg-[var(--tdm-surface)]">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-[#EEF3FB] text-[#005EB8] flex items-center justify-center">
            <MapPinArea size={19} weight="duotone" />
          </div>
          <div>
            <h2 className="text-sm font-extrabold text-[var(--tdm-text)]">
              Supervision Géospatiale PostGIS — Hub Bamako
            </h2>
            <p className="text-xs text-[var(--tdm-muted)]">
              {corridors.length} corridors actifs · {fleet.length} véhicules tracés · Geofencing douanier
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1.5 flex-wrap">
          <button
            type="button"
            onClick={() => handleFlyTo('ALL')}
            className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
              selectedCorridor === 'ALL'
                ? 'bg-[#0A1F44] text-white'
                : 'text-[var(--tdm-muted)] hover:bg-[var(--tdm-surface-muted)]'
            }`}
          >
            Vue globale
          </button>
          {corridors.map((c) => (
            <button
              type="button"
              key={c.code}
              onClick={() => handleFlyTo(c.code)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold transition cursor-pointer ${
                selectedCorridor === c.code
                  ? 'bg-[#F37021] text-white shadow-sm'
                  : 'text-[var(--tdm-muted)] hover:bg-[var(--tdm-surface-muted)]'
              }`}
            >
              {c.originCoords.label}
            </button>
          ))}
        </div>
      </div>

      <div className="relative h-[380px] w-full">
        <div ref={containerRef} className="w-full h-full" />

        <div className="absolute bottom-3 left-3 bg-[var(--tdm-surface)]/95 backdrop-blur-sm border border-[var(--tdm-border)] rounded-xl px-3.5 py-2 flex flex-wrap gap-3.5 text-xs text-[var(--tdm-text)] shadow-sm pointer-events-none">
          <span className="flex items-center gap-1.5 font-semibold">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#D97706] inline-block" /> Citernes
          </span>
          <span className="flex items-center gap-1.5 font-semibold">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#0D9468] inline-block" /> Conteneurs
          </span>
          <span className="flex items-center gap-1.5 font-semibold">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#005EB8] inline-block" /> Fret Sec
          </span>
          <span className="flex items-center gap-1.5 font-semibold">
            <span className="w-2.5 h-2.5 rounded-sm bg-[#DC2626] inline-block" /> Bloqué HSE
          </span>
          <span className="flex items-center gap-1.5 font-semibold">
            <span className="w-2.5 h-2.5 rounded-full border-2 border-dashed border-[#D97706] inline-block" /> Douane
          </span>
        </div>
      </div>
    </div>
  );
}
