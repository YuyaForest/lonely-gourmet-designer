import { useMap } from "@vis.gl/react-google-maps";
import { useEffect } from "react";
import { GeocodeLocation } from "../types";

interface MapRefHandlerProps {
  center: GeocodeLocation;
  zoom: number;
}

export function MapRefHandler({ center, zoom }: MapRefHandlerProps) {
  const map = useMap();

  useEffect(() => {
    if (map && center && Number.isFinite(center.lat) && Number.isFinite(center.lng)) {
      map.panTo(center);
    }
  }, [map, center]);

  useEffect(() => {
    if (map && Number.isFinite(zoom) && map.getZoom() !== zoom) {
      map.setZoom(zoom);
    }
  }, [map, zoom]);

  return null;
}
