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
              'raster-saturation': -0.25,
              'raster-contrast': 0.05,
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
          properties: { code: c.code, name: c.name },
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
          id: 'corridors-line',
          type: 'line',
          source: 'corridors',
          paint: {
            'line-color': '#133C6B',
            'line-width': 2.5,
            'line-opacity': 0.85,
          },
        });
      }

      // Hub Bamako Marker
      const hubEl = document.createElement('div');
      hubEl.innerHTML = `<div style="width:15px;height:15px;border-radius:9999px;background:#0B2545;border:3px solid #D99B26;box-shadow:0 0 0 3px rgba(11,37,69,0.2);cursor:pointer;"></div>`;
      const hubMarker = new maplibregl.Marker({ element: hubEl })
        .setLngLat([-8.0029, 12.6392])
        .setPopup(
          new maplibregl.Popup({ offset: 14 }).setHTML(
            `<div style="min-width:190px;">
              <div style="background:#0B2545;color:#fff;padding:7px 10px;font-weight:700;font-size:12px;border-bottom:2px solid #D99B26;">Hub Bamako (Sotuba)</div>
              <div style="padding:8px 10px;font-size:11px;color:#334155;">Centre de dispatching multi-vectoriel<br/><strong>5 corridors</strong> connectés</div>
            </div>`,
          ),
        )
        .addTo(map);
      markersRef.current.push(hubMarker);

      // Origin Ports & Border Geofences
      corridors.forEach((c) => {
        const portEl = document.createElement('div');
        portEl.innerHTML = `<div style="width:10px;height:10px;border-radius:9999px;background:#ffffff;border:2.5px solid #133C6B;cursor:pointer;"></div>`;
        const portMarker = new maplibregl.Marker({ element: portEl })
          .setLngLat([c.originCoords.lng, c.originCoords.lat])
          .setPopup(
            new maplibregl.Popup({ offset: 12 }).setHTML(
              `<div style="min-width:190px;">
                <div style="background:#133C6B;color:#fff;padding:6px 10px;font-weight:700;font-size:11px;">${c.originPort}</div>
                <div style="padding:8px 10px;font-size:11px;color:#334155;">Distance : <strong>${c.distanceKm} km</strong> (${c.estimatedDays} jours)<br/>Frontière : ${c.borderPost}</div>
              </div>`,
            ),
          )
          .addTo(map);
        markersRef.current.push(portMarker);

        const borderEl = document.createElement('div');
        borderEl.innerHTML = `<div style="width:11px;height:11px;border-radius:9999px;border:2px dashed #C88A1E;background:rgba(217,155,38,0.18);cursor:pointer;"></div>`;
        const borderMarker = new maplibregl.Marker({ element: borderEl })
          .setLngLat([c.borderCoords.lng, c.borderCoords.lat])
          .setPopup(
            new maplibregl.Popup({ offset: 12 }).setHTML(
              `<div style="min-width:185px;">
                <div style="background:#C88A1E;color:#fff;padding:6px 10px;font-weight:700;font-size:11px;">Douane : ${c.borderPost}</div>
                <div style="padding:8px 10px;font-size:11px;color:#334155;">Geofence PostGIS actif<br/>Contrôle scellés & TRIE CEDEAO</div>
              </div>`,
            ),
          )
          .addTo(map);
        markersRef.current.push(borderMarker);
      });

      // Live Fleet GPS Markers
      fleet.forEach((v) => {
        const isBlocked = !v.hseCompliance?.compliant;
        const bg = isBlocked
          ? '#DC2626'
          : v.vector === 'HYDROCARBURES'
          ? '#C88A1E'
          : v.vector === 'CONTENEURS'
          ? '#0E7C5B'
          : '#133C6B';

        const el = document.createElement('div');
        el.innerHTML = `<div style="width:12px;height:12px;border-radius:3px;background:${bg};border:2px solid #ffffff;box-shadow:0 2px 6px rgba(11,37,69,0.4);cursor:pointer;"></div>`;
        const marker = new maplibregl.Marker({ element: el })
          .setLngLat([v.currentCoords.lng, v.currentCoords.lat])
          .setPopup(
            new maplibregl.Popup({ offset: 12 }).setHTML(
              `<div style="min-width:205px;">
                <div style="background:${bg};color:#fff;padding:6px 10px;font-family:monospace;font-weight:700;font-size:12px;">${v.plateNumber} · ${v.vector}</div>
                <div style="padding:8px 10px;font-size:11px;color:#334155;">
                  <div style="font-weight:600;color:#0F1D2E;">${v.carrierName}</div>
                  <div>Chauffeur : ${v.driverName}</div>
                  <div style="margin-top:4px;font-weight:700;color:${isBlocked ? '#DC2626' : '#0E7C5B'};">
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
  }, [corridors, fleet]);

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
    <div className="horizon-card overflow-hidden flex flex-col">
      <div className="px-5 py-3.5 border-b border-[#DDE3EC] flex flex-wrap items-center justify-between gap-2 bg-white">
        <div className="flex items-center gap-2.5">
          <div className="w-8 h-8 rounded-lg bg-saphir-50 text-saphir-700 flex items-center justify-center">
            <MapPinArea size={18} weight="duotone" />
          </div>
          <div>
            <h2 className="text-sm font-bold text-slate-900">
              Supervision Géospatiale PostGIS — Hub Bamako
            </h2>
            <p className="text-[11px] text-slate-500">
              Corridors Dakar, Abidjan, Conakry, Lomé, Cotonou & geofencing douanier
            </p>
          </div>
        </div>

        <div className="flex items-center gap-1 flex-wrap">
          <button
            onClick={() => handleFlyTo('ALL')}
            className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition ${
              selectedCorridor === 'ALL'
                ? 'bg-saphir-900 text-white'
                : 'text-slate-600 hover:bg-slate-100'
            }`}
          >
            Vue globale
          </button>
          {corridors.map((c) => (
            <button
              key={c.code}
              onClick={() => handleFlyTo(c.code)}
              className={`px-2.5 py-1 rounded-md text-[11px] font-semibold transition ${
                selectedCorridor === c.code
                  ? 'bg-saphir-900 text-white'
                  : 'text-slate-600 hover:bg-slate-100'
              }`}
            >
              {c.originCoords.label}
            </button>
          ))}
        </div>
      </div>

      <div className="relative h-[360px] w-full">
        <div ref={containerRef} className="w-full h-full" />

        <div className="absolute bottom-3 left-3 bg-white/95 backdrop-blur-sm border border-[#DDE3EC] rounded-lg px-3 py-1.5 flex flex-wrap gap-3 text-[11px] text-slate-700 shadow-sm pointer-events-none">
          <span className="flex items-center gap-1.5 font-medium">
            <span className="w-2.5 h-2.5 rounded-sm bg-or-600 inline-block" /> Citernes
          </span>
          <span className="flex items-center gap-1.5 font-medium">
            <span className="w-2.5 h-2.5 rounded-sm bg-emeraude-600 inline-block" /> Conteneurs
          </span>
          <span className="flex items-center gap-1.5 font-medium">
            <span className="w-2.5 h-2.5 rounded-sm bg-saphir-700 inline-block" /> Fret Sec
          </span>
          <span className="flex items-center gap-1.5 font-medium">
            <span className="w-2.5 h-2.5 rounded-sm bg-red-600 inline-block" /> Bloqué HSE
          </span>
          <span className="flex items-center gap-1.5 font-medium">
            <span className="w-2.5 h-2.5 rounded-full border-2 border-dashed border-or-600 inline-block" /> Douane
          </span>
        </div>
      </div>
    </div>
  );
}
