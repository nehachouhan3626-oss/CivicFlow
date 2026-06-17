import { useEffect, useRef } from "react";
import "leaflet/dist/leaflet.css";

interface LocationMapPickerProps {
  latitude?: number | null;
  longitude?: number | null;
  onLocationSelect?: (lat: number, lng: number, address: string) => void;
  readonly?: boolean;
  height?: string;
}

export function LocationMapPicker({
  latitude,
  longitude,
  onLocationSelect,
  readonly = false,
  height = "300px",
}: LocationMapPickerProps) {
  const mapRef = useRef<HTMLDivElement>(null);
  const mapInstanceRef = useRef<import("leaflet").Map | null>(null);
  const markerRef = useRef<import("leaflet").Marker | null>(null);

  const defaultLat = latitude ?? 28.6139;
  const defaultLng = longitude ?? 77.209;

  useEffect(() => {
    if (!mapRef.current || mapInstanceRef.current) return;

    import("leaflet").then((L) => {
      // Fix default marker icons for bundlers
      const icon = L.icon({
        iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
        iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
        shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
        iconSize: [25, 41],
        iconAnchor: [12, 41],
        popupAnchor: [1, -34],
        shadowSize: [41, 41],
      });

      const map = L.map(mapRef.current!).setView([defaultLat, defaultLng], 13);

      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: '© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>',
        maxZoom: 19,
      }).addTo(map);

      mapInstanceRef.current = map;

      if (latitude && longitude) {
        const marker = L.marker([latitude, longitude], { icon }).addTo(map);
        markerRef.current = marker;
      }

      if (!readonly) {
        map.on("click", async (e: import("leaflet").LeafletMouseEvent) => {
          const { lat, lng } = e.latlng;

          if (markerRef.current) {
            markerRef.current.setLatLng([lat, lng]);
          } else {
            const marker = L.marker([lat, lng], { icon }).addTo(map);
            markerRef.current = marker;
          }

          // Reverse geocode using Nominatim
          try {
            const resp = await fetch(
              `https://nominatim.openstreetmap.org/reverse?lat=${lat}&lon=${lng}&format=json`,
              { headers: { "Accept-Language": "en" } }
            );
            const data = await resp.json();
            const address = data.display_name?.split(",").slice(0, 3).join(", ") ?? `${lat.toFixed(4)}, ${lng.toFixed(4)}`;
            onLocationSelect?.(lat, lng, address);
          } catch {
            onLocationSelect?.(lat, lng, `${lat.toFixed(4)}, ${lng.toFixed(4)}`);
          }
        });
      }
    });

    return () => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.remove();
        mapInstanceRef.current = null;
        markerRef.current = null;
      }
    };
  }, []);

  // Update marker when lat/lng props change externally (e.g. when user types)
  useEffect(() => {
    if (!mapInstanceRef.current || !latitude || !longitude) return;
    import("leaflet").then((L) => {
      const icon = L.icon({
        iconUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon.png",
        iconRetinaUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-icon-2x.png",
        shadowUrl: "https://unpkg.com/leaflet@1.9.4/dist/images/marker-shadow.png",
        iconSize: [25, 41],
        iconAnchor: [12, 41],
        popupAnchor: [1, -34],
        shadowSize: [41, 41],
      });
      if (markerRef.current) {
        markerRef.current.setLatLng([latitude, longitude]);
      } else if (mapInstanceRef.current) {
        const marker = L.marker([latitude, longitude], { icon }).addTo(mapInstanceRef.current);
        markerRef.current = marker;
      }
      mapInstanceRef.current?.setView([latitude, longitude], 15);
    });
  }, [latitude, longitude]);

  return (
    <div
      ref={mapRef}
      style={{ height, width: "100%", borderRadius: "0.375rem", zIndex: 0 }}
      className="border border-border overflow-hidden"
    />
  );
}
