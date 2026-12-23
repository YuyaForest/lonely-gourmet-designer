import { useState, useEffect } from "react";
import { 
  Map, 
  AdvancedMarker, 
  Pin, 
  InfoWindow, 
  useAdvancedMarkerRef 
} from "@vis.gl/react-google-maps";
import { GeocodeLocation } from "../types";
import { MapRefHandler } from "./MapRefHandler";

interface MapContainerProps {
  center: GeocodeLocation;
  zoom: number;
  onZoomChanged: (zoom: number) => void;
  formattedAddress: string;
  locationName: string;
}

export function MapContainer({
  center,
  zoom,
  onZoomChanged,
  formattedAddress,
  locationName
}: MapContainerProps) {
  const [markerRef, marker] = useAdvancedMarkerRef();
  const [infoWindowOpen, setInfoWindowOpen] = useState(true);

  // Re-open info window when location changes
  useEffect(() => {
    setInfoWindowOpen(true);
  }, [center]);

  const hasValidCenter =
    Number.isFinite(center?.lat) && Number.isFinite(center?.lng);
  const safeCenter = hasValidCenter ? center : { lat: 35.6664, lng: 139.7583 };

  return (
    <div className="w-full h-full min-h-[350px] relative">
      <Map
        defaultCenter={safeCenter}
        defaultZoom={zoom}
        onZoomChanged={(ev) => {
          if (typeof ev.detail.zoom === "number" && Number.isFinite(ev.detail.zoom)) {
            onZoomChanged(ev.detail.zoom);
          }
        }}
        gestureHandling="greedy"
        disableDefaultUI={false}
        mapId="DEMO_MAP_ID"
        internalUsageAttributionIds={["gmp_mcp_codeassist_v1_aistudio"]}
        style={{ width: "100%", height: "100%" }}
      >
        {/* Dynamic panning and zooming handler */}
        <MapRefHandler center={safeCenter} zoom={zoom} />

        {/* Customized high-contrast Advanced Marker */}
        <AdvancedMarker 
          ref={markerRef} 
          position={safeCenter} 
          onClick={() => setInfoWindowOpen(prev => !prev)}
        >
          <Pin 
            background="#000000" 
            glyphColor="#ffffff" 
            borderColor="#ffffff" 
            scale={1.2}
          />
        </AdvancedMarker>

        {/* Interactive Info Window */}
        {infoWindowOpen && marker && (
          <InfoWindow 
            anchor={marker} 
            onCloseClick={() => setInfoWindowOpen(false)}
            maxWidth={280}
          >
            <div className="p-1 font-sans">
              <h4 className="font-bold text-gray-900 text-sm mb-1">
                {locationName}
              </h4>
              <p className="text-xs text-gray-500 leading-relaxed mb-2">
                {formattedAddress}
              </p>
              <div className="text-[10px] text-gray-400 font-mono flex gap-2">
                <span>Lat: {safeCenter.lat.toFixed(5)}</span>
                <span>Lng: {safeCenter.lng.toFixed(5)}</span>
              </div>
            </div>
          </InfoWindow>
        )}
      </Map>

      {/* Embedded Mini Legend Overlay */}
      <div className="absolute bottom-6 right-6 bg-white/95 backdrop-blur-sm px-3.5 py-2.5 rounded-xl border border-gray-150 shadow-sm pointer-events-none hidden sm:block">
        <span className="text-[9px] font-semibold uppercase tracking-wider text-gray-400 block mb-1">
          Explorer Scale
        </span>
        <div className="flex items-center gap-1.5">
          <div className="w-2.5 h-2.5 rounded-full bg-gray-900 border border-white shrink-0" />
          <span className="text-xs text-gray-700 font-medium">Selected Urban Block</span>
        </div>
      </div>
    </div>
  );
}
