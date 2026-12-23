import React, { useState } from "react";
import { 
  MapPin, 
  AlertCircle, 
  Sparkles,
  Info,
  Loader2,
  ChefHat,
  Utensils,
  Store,
  Compass
} from "lucide-react";
import { GeocodeResponseData, GourmetResult } from "../types";

export interface GourmetPreset {
  id: string;
  name: string;
  station: string;
  category: string;
  description: string;
}

export const GOURMET_PRESETS: GourmetPreset[] = [
  {
    id: "preset-background",
    name: "1. 【独白：出張の背景と探索】",
    station: "新橋駅",
    category: "焼き鳥",
    description: "新橋駅の賑わい、出張後の疲れ、そして「腹が減った」から名店へ辿り着くまでのデザイナーの呟き。"
  },
  {
    id: "preset-navigation",
    name: "2. 【ナビゲーション（実店舗）】",
    station: "新宿駅",
    category: "ラーメン",
    description: "新宿の路地裏に確かに実在する名店をターゲットに、期待を高めながら暖簾をくぐる独白。"
  },
  {
    id: "preset-monologue",
    name: "3. 【料理のモノローグテキスト化パフォーマンス（独白）】",
    station: "銀座駅",
    category: "江戸前寿司",
    description: "目の前に差し出された極上の一握り。その色彩、構図、質感をデザインの批評として熱く語る独白。"
  }
];

interface SidebarProps {
  currentLocation: GeocodeResponseData | null;
  onSelectLocation: (data: GeocodeResponseData, zoom: number) => void;
  onSetZoom: (zoom: number) => void;
  currentZoom: number;
  onGourmetResult: (result: GourmetResult | null, station: string, category: string) => void;
  gourmetResult: GourmetResult | null;
  gourmetLoading: boolean;
  setGourmetLoading: (loading: boolean) => void;
}

export function Sidebar({ 
  currentLocation, 
  onSelectLocation, 
  onSetZoom,
  currentZoom,
  onGourmetResult,
  gourmetResult,
  gourmetLoading,
  setGourmetLoading
}: SidebarProps) {
  const [station, setStation] = useState("");
  const [category, setCategory] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [activePresetId, setActivePresetId] = useState<string | null>(null);

  const handleGourmetSearch = async (stationVal: string, categoryVal: string, presetId: string | null = null) => {
    if (!stationVal.trim() || !categoryVal.trim()) return;
    setGourmetLoading(true);
    setError(null);
    setActivePresetId(presetId);
    
    // Set inputs to show what is being searched
    setStation(stationVal);
    setCategory(categoryVal);

    try {
      // 1. Geocode the station first to center the map on the station
      const geocodeRes = await fetch(`/api/geocode?address=${encodeURIComponent(stationVal)}`);
      if (geocodeRes.ok) {
        const stationGeocode: GeocodeResponseData = await geocodeRes.json();
        if (Number.isFinite(stationGeocode?.location?.lat) && Number.isFinite(stationGeocode?.location?.lng)) {
          onSelectLocation(stationGeocode, 15);
        }
      }

      // 2. Query our gourmet endpoint for the monologue
      const gourmetRes = await fetch("/api/gourmet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ station: stationVal, category: categoryVal })
      });

      if (!gourmetRes.ok) {
        const errData = await gourmetRes.json().catch(() => ({}));
        throw new Error(errData.error || "Gourmet exploration failed.");
      }

      const gourmetResultData: GourmetResult = await gourmetRes.json();
      onGourmetResult(gourmetResultData, stationVal, categoryVal);

      // 3. Geocode the specific shop name + station to move the marker and center map on the restaurant!
      const shopSearchQuery = `${gourmetResultData.shopName} ${stationVal}`;
      const shopGeocodeRes = await fetch(`/api/geocode?address=${encodeURIComponent(shopSearchQuery)}`);
      if (shopGeocodeRes.ok) {
        const shopGeocode: GeocodeResponseData = await shopGeocodeRes.json();
        if (Number.isFinite(shopGeocode?.location?.lat) && Number.isFinite(shopGeocode?.location?.lng)) {
          onSelectLocation(shopGeocode, 17);
        }
      }
    } catch (err: any) {
      console.error(err);
      setError(err.message || "お近くの店舗の探索中にエラーが発生しました。");
    } finally {
      setGourmetLoading(false);
    }
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    handleGourmetSearch(station, category, null);
  };

  const handlePresetClick = (preset: GourmetPreset) => {
    handleGourmetSearch(preset.station, preset.category, preset.id);
  };

  // Google Maps Search URL format
  const getGoogleMapsUrl = (shop: string, stat: string) => {
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(shop)}+${encodeURIComponent(stat)}`;
  };

  return (
    <div className="w-full lg:w-96 shrink-0 bg-[#faf6f0] border-r border-[#d8c2bb] flex flex-col h-full overflow-y-auto selection:bg-[#dfdeda] id-sidebar-root">
      {/* Editorial App Brand */}
      <div className="p-6 pb-5 border-b border-[#d8c2bb]/50 shrink-0" id="sidebar-header">
        <div className="flex items-center gap-2 mb-2">
          <div className="w-8 h-8 rounded-lg bg-[#d85a38] flex items-center justify-center text-white shadow-organic">
            <Compass className="w-4 h-4 animate-spin-slow" />
          </div>
          <span className="font-jakarta text-[11px] font-bold uppercase tracking-widest text-[#d85a38]">
            Gourmet Monologue Studio
          </span>
        </div>
        <h1 className="text-3xl font-playfair font-bold text-[#2c221e] tracking-tight">
          Lonely Gourmet
        </h1>
        <p className="font-noto-sans text-xs text-[#68544c] mt-1.5 leading-relaxed">
          出張先の駅と食べたい料理から、実在する隠れた名店をリアルタイムにリサーチ。デザイナー視点の美しい「独白」が、料理の色彩と構図を鮮やかに可視化します。
        </p>
      </div>

      {/* Control Panel Area */}
      <div className="p-6 flex-1 space-y-6" id="sidebar-controls">
        {/* Search Bar Input */}
        <div className="space-y-3">
          <h3 className="font-jakarta text-[11px] font-bold uppercase tracking-wider text-[#68544c] mb-1">
            Search Gourmet
          </h3>
          <form onSubmit={handleSubmit} className="space-y-4 bg-white p-5 rounded-2xl border border-[#d8c2bb] shadow-organic">
            <div>
              <label className="font-jakarta text-[10px] font-bold uppercase tracking-wider text-[#68544c] block mb-1">
                出張先の駅名 [station]
              </label>
              <input
                type="text"
                value={station}
                maxLength={80}
                onChange={(e) => setStation(e.target.value)}
                placeholder="例: 新橋駅, 新宿駅, 銀座駅"
                className="w-full px-3.5 py-2.5 text-sm bg-[#fdfbfa] border border-[#d8c2bb] rounded-xl focus:outline-none focus:ring-1 focus:ring-[#d85a38] focus:border-[#d85a38] text-[#2c221e] placeholder:text-gray-400 font-medium transition-all"
                disabled={gourmetLoading}
              />
            </div>
            <div>
              <label className="font-jakarta text-[10px] font-bold uppercase tracking-wider text-[#68544c] block mb-1">
                食べたい料理のジャンル [category]
              </label>
              <input
                type="text"
                value={category}
                maxLength={80}
                onChange={(e) => setCategory(e.target.value)}
                placeholder="例: 焼き鳥, ラーメン, 寿司, カツカレー"
                className="w-full px-3.5 py-2.5 text-sm bg-[#fdfbfa] border border-[#d8c2bb] rounded-xl focus:outline-none focus:ring-1 focus:ring-[#d85a38] focus:border-[#d85a38] text-[#2c221e] placeholder:text-gray-400 font-medium transition-all"
                disabled={gourmetLoading}
              />
            </div>
            <button
              type="submit"
              disabled={gourmetLoading || !station.trim() || !category.trim()}
              className="w-full py-3 text-xs font-semibold bg-[#d85a38] hover:bg-[#b04323] text-white rounded-xl transition-all disabled:bg-gray-200 disabled:text-gray-400 flex items-center justify-center gap-2 shadow-organic cursor-pointer font-jakarta tracking-wide"
            >
              {gourmetLoading ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <Sparkles className="w-3.5 h-3.5" />
              )}
              <span>名店を探索する</span>
            </button>
          </form>
        </div>

        {/* Preset Locations / Monologue Stages */}
        <div>
          <h3 className="font-jakarta text-[11px] font-bold uppercase tracking-wider text-[#68544c] mb-3">
            Explore Presets
          </h3>
          <div className="flex flex-col gap-2.5">
            {GOURMET_PRESETS.map((preset) => {
              const isActive = activePresetId === preset.id;
              return (
                <button
                  type="button"
                  key={preset.id}
                  onClick={() => handlePresetClick(preset)}
                  className={`p-3.5 text-left rounded-xl transition-all border flex flex-col gap-1 ${
                    isActive
                      ? "bg-[#fcece7] text-[#7a220b] border-[#d85a38]/40 shadow-organic"
                      : "bg-white hover:bg-[#fdf9f4] text-[#2c221e] border-[#d8c2bb] shadow-organic"
                  }`}
                  disabled={gourmetLoading}
                >
                  <div className="flex items-center gap-1.5 font-bold text-xs">
                    <Utensils className="w-3.5 h-3.5 text-[#d85a38] shrink-0" />
                    <span className="font-noto-sans font-bold">{preset.name}</span>
                  </div>
                  <p className="font-noto-sans text-[11px] text-[#68544c] leading-relaxed font-medium">
                    {preset.station} × {preset.category} — {preset.description}
                  </p>
                </button>
              );
            })}
          </div>
        </div>

        {/* Error Troubleshooting Panel */}
        {error && (
          <div className="p-4 rounded-xl bg-red-50 border border-red-100 text-red-800 space-y-2 text-xs animate-fade-in shadow-organic" id="error-panel">
            <div className="flex items-center gap-1.5 font-semibold text-red-900">
              <AlertCircle className="w-4 h-4 shrink-0 text-red-700" />
              <span>探索エラー</span>
            </div>
            <p className="leading-relaxed opacity-90">{error}</p>
          </div>
        )}

        {/* Active Gourmet Monologue Details */}
        {gourmetResult && (
          <div className="space-y-5 animate-fade-in" id="monologue-results">
            <h3 className="font-jakarta text-[11px] font-bold uppercase tracking-wider text-[#68544c]">
              Monologue & Map
            </h3>

            {/* 1. 【独白：出張の背景と探索】 */}
            <div className="p-5 rounded-2xl border border-[#eedcb8] bg-[#fdf3e2] space-y-2.5 relative overflow-hidden shadow-organic">
              <div className="flex items-center justify-between">
                <span className="font-jakarta text-[9px] font-bold text-[#7d4a07] bg-[#fdf3e2] border border-[#e59b3c]/30 px-2.5 py-1 rounded-full uppercase tracking-wider">
                  1. 出張の背景と探索
                </span>
                <span className="text-sm">💭</span>
              </div>
              <p className="font-noto-serif text-[14px] text-[#2c221e] leading-[1.75] italic whitespace-pre-wrap">
                {gourmetResult.section1}
              </p>
            </div>

            {/* 2. 【ナビゲーション（実店舗）】 */}
            <div className="p-5 rounded-2xl border border-[#d85a38]/20 bg-[#fcece7] space-y-3 relative overflow-hidden shadow-organic">
              <div className="flex items-center justify-between">
                <span className="font-jakarta text-[9px] font-bold text-[#7a220b] bg-[#fcece7] border border-[#d85a38]/30 px-2.5 py-1 rounded-full uppercase tracking-wider">
                  2. ナビゲーション（実店舗）
                </span>
                <Store className="w-4 h-4 text-[#7a220b]" />
              </div>
              <div className="space-y-1">
                <h4 className="font-noto-serif font-bold text-base text-[#2c221e] tracking-tight flex items-center gap-1.5">
                  <span className="text-[#d85a38]">📍</span>
                  {gourmetResult.shopName}
                </h4>
                <p className="font-jakarta text-[11px] text-[#68544c] font-medium">
                  {gourmetResult.address}
                </p>
              </div>
              <p className="font-noto-serif text-[14px] text-[#2c221e] leading-[1.75] italic whitespace-pre-wrap">
                {gourmetResult.section2}
              </p>
              
              {/* Google Maps Search Link Button */}
              <div className="pt-1.5">
                <a
                  href={getGoogleMapsUrl(gourmetResult.shopName, station)}
                  target="_blank"
                  rel="noopener noreferrer"
                  referrerPolicy="no-referrer"
                  className="w-full inline-flex items-center justify-center gap-2 py-2.5 px-3 bg-[#d85a38] hover:bg-[#b04323] text-white text-xs font-bold rounded-xl transition-all shadow-organic"
                >
                  <MapPin className="w-3.5 h-3.5 shrink-0" />
                  <span className="font-jakarta tracking-wide">Google Mapsで店を検索する</span>
                </a>
              </div>
            </div>

            {/* 3. 【料理のモノローグテキスト化パフォーマンス（独白）】 */}
            <div className="p-5 rounded-2xl border border-[#eedcb8] bg-white space-y-3.5 relative overflow-hidden shadow-organic-lg">
              <div className="flex items-center justify-between">
                <span className="font-jakarta text-[9px] font-bold text-[#7a220b] bg-[#fcece7] border border-[#d85a38]/30 px-2.5 py-1 rounded-full uppercase tracking-wider">
                  3. 料理のモノローグ（独白）
                </span>
                <ChefHat className="w-4 h-4 text-[#d85a38]" />
              </div>
              <p className="font-noto-serif text-[15px] text-[#2c221e] leading-[1.8] italic whitespace-pre-wrap font-medium">
                {gourmetResult.section3}
              </p>
            </div>
          </div>
        )}

        {/* Map Scale Guidelines info */}
        <div className="p-5 rounded-xl bg-white border border-[#d8c2bb] space-y-3 shadow-organic">
          <div className="flex items-center gap-1.5 text-xs font-semibold text-[#2c221e] font-jakarta">
            <Info className="w-4 h-4 text-[#d85a38]" />
            <span>Map Controls & Zoom</span>
          </div>
          <p className="font-noto-sans text-xs text-[#68544c] leading-relaxed">
            右側のMapセクションは自動的に探索したお店の位置にスクロールし、ピンを配置します。こちらのボタンで地図の縮尺を手動で調整できます。
          </p>
          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => onSetZoom(Math.max(2, currentZoom - 1))}
              className="flex-1 py-2 px-3 text-xs font-semibold bg-[#fdfbfa] border border-[#d8c2bb] hover:bg-[#fdf9f4] text-[#2c221e] rounded-lg transition-all shadow-xs cursor-pointer font-jakarta"
            >
              Zoom Out (-)
            </button>
            <div className="px-2 text-xs font-mono font-bold text-[#2c221e] shrink-0">
              {currentZoom}x
            </div>
            <button
              type="button"
              onClick={() => onSetZoom(Math.min(21, currentZoom + 1))}
              className="flex-1 py-2 px-3 text-xs font-semibold bg-[#fdfbfa] border border-[#d8c2bb] hover:bg-[#fdf9f4] text-[#2c221e] rounded-lg transition-all shadow-xs cursor-pointer font-jakarta"
            >
              Zoom In (+)
            </button>
          </div>
        </div>
      </div>

      {/* Footer */}
      <div className="p-4 border-t border-[#d8c2bb]/30 shrink-0 text-center text-[10px] text-[#68544c] font-jakarta uppercase tracking-wider">
        © 2026 Lonely Gourmet Designer Platform
      </div>
    </div>
  );
}
