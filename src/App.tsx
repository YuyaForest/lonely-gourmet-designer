import { useState, useEffect, useRef } from "react";
import { APIProvider } from "@vis.gl/react-google-maps";
import { Sidebar } from "./components/Sidebar";
import { MapContainer } from "./components/MapContainer";
import { ApiKeySplash } from "./components/ApiKeySplash";
import { GeocodeResponseData, GourmetResult } from "./types";
import { 
  Sparkles, 
  Loader2, 
  ChevronDown, 
  ChevronUp,
  Play,
  Pause,
  Square,
  Volume2,
  Languages
} from "lucide-react";

const API_KEY =
  process.env.GOOGLE_MAPS_PLATFORM_KEY ||
  (import.meta as any).env?.VITE_GOOGLE_MAPS_PLATFORM_KEY ||
  (globalThis as any).GOOGLE_MAPS_PLATFORM_KEY ||
  "";

const hasValidKey = Boolean(API_KEY) && API_KEY !== "YOUR_API_KEY" && API_KEY !== "";

export default function App() {
  if (!hasValidKey) {
    return <ApiKeySplash />;
  }
  return <GourmetApp />;
}

function GourmetApp() {
  // Default the map view to Shinbashi Station, Tokyo on initial load (classic gourmet spot)
  const [currentLocation, setCurrentLocation] = useState<GeocodeResponseData | null>({
    source: "v3",
    formattedAddress: "新橋駅, 東京都港区",
    location: { lat: 35.6664, lng: 139.7583 },
    viewport: null
  });
  const [zoom, setZoom] = useState(15);

  // Lonely Gourmet Designer State
  const [gourmetResult, setGourmetResult] = useState<GourmetResult | null>(null);
  const [gourmetLoading, setGourmetLoading] = useState(false);

  const [isInsightsExpanded, setIsInsightsExpanded] = useState(true);

  // Text to Speech State
  const [ttsState, setTtsState] = useState<"stopped" | "playing" | "paused">("stopped");
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  const handleSelectLocation = (data: GeocodeResponseData, zoomLevel: number) => {
    setCurrentLocation(data);
    setZoom(zoomLevel);
  };

  const handleSetZoom = (newZoom: number) => {
    setZoom(newZoom);
  };

  const handleGourmetResult = (result: GourmetResult | null, _station: string, _category: string) => {
    setGourmetResult(result);
    setIsInsightsExpanded(true); // Auto expand to show the English translation + TTS controls

    // Stop active speech when result changes
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
      setTtsState("stopped");
    }
  };

  // Web Speech API - Text to Speech controls
  const speakMonologue = () => {
    if (!gourmetResult?.englishTranslation3 || typeof window === "undefined" || !window.speechSynthesis) return;

    if (ttsState === "paused") {
      window.speechSynthesis.resume();
      setTtsState("playing");
      return;
    }

    // Cancel any current speaking
    window.speechSynthesis.cancel();

    // Clean up text slightly for better TTS reading flow
    const textToSpeak = gourmetResult.englishTranslation3.replace(/[*#_~`[\]()]/g, "");

    const utterance = new SpeechSynthesisUtterance(textToSpeak);
    utteranceRef.current = utterance;

    // Pick a natural sounding English voice
    const voices = window.speechSynthesis.getVoices();
    const premiumEnglishVoice = 
      voices.find(v => v.lang.startsWith("en-") && (v.name.includes("Google") || v.name.includes("Natural"))) ||
      voices.find(v => v.lang.startsWith("en-")) ||
      voices[0];

    if (premiumEnglishVoice) {
      utterance.voice = premiumEnglishVoice;
    }
    utterance.lang = "en-US";
    utterance.rate = 0.92; // Slightly relaxed tempo for rich, atmospheric dramatic storytelling

    utterance.onend = () => {
      setTtsState("stopped");
    };

    utterance.onerror = (e) => {
      if (e.error !== "interrupted" && e.error !== "canceled") {
        console.error("Speech synthesis error:", e.error);
      }
      setTtsState("stopped");
    };

    window.speechSynthesis.speak(utterance);
    setTtsState("playing");
  };

  const pauseMonologue = () => {
    if (typeof window !== "undefined" && window.speechSynthesis && ttsState === "playing") {
      window.speechSynthesis.pause();
      setTtsState("paused");
    }
  };

  const stopMonologue = () => {
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.cancel();
      setTtsState("stopped");
    }
  };

  // Clean up speech synthesis on component unmount
  useEffect(() => {
    return () => {
      if (typeof window !== "undefined" && window.speechSynthesis) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  // Sync voices on load
  useEffect(() => {
    if (typeof window !== "undefined" && window.speechSynthesis) {
      window.speechSynthesis.getVoices();
    }
  }, []);

  const getLocationName = (): string => {
    if (gourmetResult) {
      return gourmetResult.shopName;
    }
    return currentLocation?.formattedAddress.split(",")[0] || "東京";
  };

  return (
    <APIProvider apiKey={API_KEY} version="weekly">
      <div className="flex flex-col lg:flex-row h-screen w-screen overflow-hidden bg-[#faf6f0] text-[#2c221e] font-sans selection:bg-[#dfdeda] id-app-root">
        {/* Left Side: Sidebar Editorial & Controls */}
        <Sidebar 
          currentLocation={currentLocation} 
          onSelectLocation={handleSelectLocation}
          onSetZoom={handleSetZoom}
          currentZoom={zoom}
          onGourmetResult={handleGourmetResult}
          gourmetResult={gourmetResult}
          gourmetLoading={gourmetLoading}
          setGourmetLoading={setGourmetLoading}
        />

        {/* Right Side: Full Screen Interactive Map */}
        <div className="flex-1 h-[calc(100vh-350px)] lg:h-full relative bg-[#faf6f0]">
          {currentLocation ? (
            <>
              <MapContainer
                center={currentLocation.location}
                zoom={zoom}
                onZoomChanged={setZoom}
                formattedAddress={currentLocation.formattedAddress}
                locationName={getLocationName()}
              />

              {/* Local Insights Banner Overlaid at the bottom */}
              <div className="absolute bottom-4 left-4 right-4 md:bottom-6 md:left-6 md:right-auto md:w-[480px] md:max-w-[calc(100vw-3rem)] bg-white/95 backdrop-blur-md border border-[#d8c2bb] rounded-2xl shadow-organic-lg z-20 overflow-hidden transition-all duration-300 animate-fade-in" id="local-insights-container">
                {/* Header */}
                <button
                  type="button"
                  onClick={() => setIsInsightsExpanded(prev => !prev)}
                  aria-expanded={isInsightsExpanded}
                  className="w-full px-4 py-3 bg-[#fcece7]/40 border-b border-[#d8c2bb]/50 flex items-center justify-between cursor-pointer select-none hover:bg-[#fdf9f4]/80 transition-colors text-left"
                >
                  <div className="flex items-center gap-2">
                    <Sparkles className={`w-4 h-4 text-[#d85a38] ${gourmetLoading ? "animate-pulse" : ""}`} />
                    <span className="font-noto-sans font-bold text-xs tracking-tight text-[#2c221e]">
                      Local Insights by Gemini
                    </span>
                    <span className="font-jakarta text-[9px] bg-[#d85a38] text-white font-bold px-2 py-0.5 rounded-full scale-90 uppercase tracking-widest">
                      English Monologue
                    </span>
                  </div>
                  <span className="text-[#68544c] hover:text-[#2c221e] transition-colors">
                    {isInsightsExpanded ? (
                      <ChevronDown className="w-4 h-4" />
                    ) : (
                      <ChevronUp className="w-4 h-4" />
                    )}
                  </span>
                </button>

                {/* Content Area */}
                {isInsightsExpanded && (
                  <div className="p-5 space-y-4">
                    {gourmetLoading ? (
                      <div className="flex flex-col items-center justify-center py-8 text-center space-y-3">
                        <Loader2 className="w-7 h-7 text-[#d85a38] animate-spin" />
                        <p className="text-xs text-[#68544c] font-bold italic font-noto-sans">
                          出張先の隠れた名店をリアルタイムリサーチ中...
                        </p>
                      </div>
                    ) : gourmetResult ? (
                      <div className="space-y-4 animate-fade-in" id="english-monologue-card">
                        <div className="space-y-2">
                          <div className="flex items-center gap-1.5 font-jakarta text-[10px] font-bold text-[#7a220b] uppercase tracking-wider">
                            <Languages className="w-3.5 h-3.5" />
                            <span>3. 【料理のモノローグ】の洗練された英訳</span>
                          </div>
                          
                          {/* English Text Box */}
                          <div className="p-4 rounded-xl bg-[#fdf9f4] border border-[#eedcb8] text-xs text-[#2c221e] leading-relaxed font-noto-serif max-h-48 overflow-y-auto italic">
                            {gourmetResult.englishTranslation3}
                          </div>
                        </div>

                        {/* Speech Synthesis (TTS) Controls */}
                        <div className="pt-3 border-t border-[#d8c2bb]/30 space-y-3">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              {ttsState === "playing" ? (
                                <div className="flex gap-0.5 items-end h-3">
                                  <div className="w-0.5 bg-[#d85a38] animate-bounce-custom-1 h-3" />
                                  <div className="w-0.5 bg-[#d85a38] animate-bounce-custom-2 h-2" />
                                  <div className="w-0.5 bg-[#d85a38] animate-bounce-custom-3 h-3" />
                                  <div className="w-0.5 bg-[#d85a38] animate-bounce-custom-4 h-1.5" />
                                </div>
                              ) : (
                                <Volume2 className="w-3.5 h-3.5 text-[#68544c]" />
                              )}
                              <span className="font-jakarta text-[10px] font-bold text-[#68544c] uppercase tracking-wider">
                                {ttsState === "playing" ? "Narrating in English..." : ttsState === "paused" ? "Narration Paused" : "Listen to Monologue"}
                              </span>
                            </div>
                            <span className="text-[9px] text-[#68544c] font-mono bg-[#fdf9f4] border border-[#d8c2bb]/40 px-1.5 py-0.5 rounded">
                              Browser Native TTS
                            </span>
                          </div>

                          <div className="flex items-center gap-2">
                            {/* Play / Resume Button */}
                            <button
                              onClick={speakMonologue}
                              className={`flex-1 py-2.5 px-3 rounded-xl text-xs font-bold transition-all flex items-center justify-center gap-2 cursor-pointer shadow-organic font-jakarta tracking-wide ${
                                ttsState === "playing"
                                  ? "bg-white hover:bg-[#fdf9f4] text-[#2c221e] border border-[#d8c2bb]"
                                  : "bg-[#d85a38] hover:bg-[#b04323] text-white"
                              }`}
                            >
                              <Play className="w-3.5 h-3.5 fill-current" />
                              <span>{ttsState === "paused" ? "履歴から再開" : "英語朗読を聴く"}</span>
                            </button>

                            {/* Pause Button */}
                            {ttsState === "playing" && (
                              <button
                                onClick={pauseMonologue}
                                className="py-2.5 px-3 rounded-xl text-xs font-bold bg-[#e59b3c] hover:bg-[#c9832c] text-white transition-all shadow-organic cursor-pointer flex items-center gap-1.5 font-jakarta"
                                title="Pause"
                              >
                                <Pause className="w-3.5 h-3.5 fill-current" />
                                <span>一時停止</span>
                              </button>
                            )}

                            {/* Stop Button */}
                            {ttsState !== "stopped" && (
                              <button
                                onClick={stopMonologue}
                                className="py-2.5 px-3 rounded-xl text-xs font-bold bg-[#2c221e] hover:bg-[#1e1714] text-white transition-all shadow-organic cursor-pointer flex items-center gap-1.5 font-jakarta"
                                title="Stop"
                              >
                                <Square className="w-3.5 h-3.5 fill-current" />
                                <span>停止</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    ) : (
                      <div className="text-center py-6 text-[#68544c]">
                        <p className="text-xs italic leading-relaxed font-noto-sans">
                          出張先の駅名と食べたい料理ジャンルを入力して探索を開始すると、ここに料理の「英語モノローグ翻訳」と「ブラウザTTS音声再生」のコントローラーが表示されます。
                        </p>
                      </div>
                    )}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="w-full h-full flex flex-col items-center justify-center p-6 text-center">
              <p className="text-sm text-[#68544c] font-mono">
                No location active. Use the sidebar controls to explore.
              </p>
            </div>
          )}
        </div>
      </div>
    </APIProvider>
  );
}
