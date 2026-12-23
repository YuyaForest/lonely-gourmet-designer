import { Compass } from "lucide-react";

export function ApiKeySplash() {
  return (
    <div className="min-h-screen bg-[#faf6f0] flex items-center justify-center p-6 text-gray-900 selection:bg-[#dfdeda] font-sans">
      <div className="max-w-xl w-full bg-white rounded-2xl border border-[#d8c2bb] p-8 shadow-organic-lg">
        {/* Header Icon */}
        <div className="flex items-center justify-center mb-6">
          <div className="w-14 h-14 rounded-2xl bg-[#fcece7] border border-[#d85a38]/30 flex items-center justify-center shadow-organic">
            <Compass className="w-7 h-7 text-[#d85a38] animate-spin-slow" />
          </div>
        </div>

        {/* Title */}
        <h2 className="text-3xl font-playfair font-bold text-center text-[#2c221e] tracking-tight mb-2">
          Lonely Gourmet
        </h2>
        <p className="text-xs font-noto-sans text-[#68544c] text-center mb-8 max-w-sm mx-auto leading-relaxed">
          出張先の名店と美しいデザイン独白を探索するためには、Google Maps PlatformのAPIキーが必要です。
        </p>

        {/* Steps */}
        <div className="space-y-5">
          <div className="flex gap-4 p-4 rounded-xl bg-[#fdf9f4] border border-[#eedcb8]">
            <div className="w-8 h-8 rounded-lg bg-white border border-[#d8c2bb] flex items-center justify-center text-xs font-bold shrink-0 text-[#2c221e] shadow-organic">
              1
            </div>
            <div>
              <h4 className="text-sm font-semibold text-[#2c221e] mb-0.5 font-noto-sans">
                Google Maps API キーを取得する
              </h4>
              <p className="text-xs text-[#68544c] leading-relaxed">
                Google Cloud Console で課金アカウントを登録し、Geocoding API と Maps JavaScript API を有効にしてください。
              </p>
              <a
                href="https://console.cloud.google.com/google/maps-apis/start?utm_campaign=gmp-code-assist-ais"
                target="_blank"
                rel="noopener noreferrer"
                referrerPolicy="no-referrer"
                className="inline-flex items-center gap-1 text-xs font-bold text-[#d85a38] hover:underline mt-1.5 font-jakarta"
              >
                Get API Key
                <span className="text-[10px]">↗</span>
              </a>
            </div>
          </div>

          <div className="flex gap-4 p-4 rounded-xl bg-[#fdf9f4] border border-[#eedcb8]">
            <div className="w-8 h-8 rounded-lg bg-white border border-[#d8c2bb] flex items-center justify-center text-xs font-bold shrink-0 text-[#2c221e] shadow-organic">
              2
            </div>
            <div>
              <h4 className="text-sm font-semibold text-[#2c221e] mb-0.5 font-noto-sans">
                AI StudioのSecretsに登録する
              </h4>
              <p className="text-xs text-[#68544c] leading-relaxed mb-2">
                環境変数に API キーを設定します。
              </p>
              <ul className="text-xs text-[#68544c] space-y-1.5 list-disc pl-4 leading-relaxed font-noto-sans">
                <li>
                  AI Studio 画面右上にある <strong className="text-[#2c221e]">Settings</strong>（⚙️ 歯車アイコン）をクリックします。
                </li>
                <li>
                  <strong className="text-[#2c221e]">Secrets</strong> タブを選択します。
                </li>
                <li>
                  シークレット名に <code className="px-1.5 py-0.5 rounded bg-[#f6ebd9] text-[#7a220b] font-mono text-[10px]">GOOGLE_MAPS_PLATFORM_KEY</code> と入力し、取得したキーを貼り付けて保存します。
                </li>
              </ul>
            </div>
          </div>
        </div>

        {/* Note */}
        <div className="mt-8 pt-6 border-t border-[#d8c2bb]/30 text-center">
          <p className="text-[11px] text-[#68544c] font-medium font-noto-sans">
            キーが追加されると、自動的にアプリケーションが再ビルドされて起動します。
          </p>
        </div>
      </div>
    </div>
  );
}
