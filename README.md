# 🍽️ Lonely Gourmet Designer (孤独のグルメ・デザイナー)

> **出張先の駅名と料理ジャンルから実在する名店を探し出し、デザイナー独自の美意識に基づく「独白（モノローグ）」と英文音声朗読（TTS）で料理を味わうグルメ探索アプリケーション。**

---

## 📖 概要

**Lonely Gourmet Designer** は、出張の多いデザイン職のビジネスマンになりきり、全国の出張先で実在する隠れた名店をリアルタイムに検索・探索できるウェブアプリケーションです。

Google Gemini API（`gemini-3.5-flash`）と **Google Search / Maps Grounding** を活用し、架空ではない「実在する高評価店舗」を特定。料理が運ばれた瞬間の「色彩のコントラスト」「器と空間の構図」「テクスチャ（質感）」をデザイン批評のような情熱的な独白でテキスト化します。

さらに、モノローグの洗練された英語翻訳と、ブラウザ標準の **Web Speech API (TTS)** による音声朗読機能も搭載しています。

---

## ✨ 主な機能

1. **Gourmet Search (名店リアルタイム検索)**
   - 出張先の駅名 `[station]` と食べたい料理ジャンル `[category]` を指定するだけで、Google Search Grounding を通じて実在する隠れた名店を特定・リサーチします。

2. **3段階のストーリーテリング・独白（モノローグ）**
   - **1.【独白：出張の背景と探索】**: 仕事終わりの空腹感と、名店を見つけ出すまでの思考プロセス。
   - **2.【ナビゲーション（実店舗）】**: 実在する店名・住所と、Google Maps 検索直行 URL（`https://www.google.com/maps/search/?api=1&query=[店名]+[station]`）での右側マップ連動表示。
   - **3.【料理のモノローグテキスト化パフォーマンス（独白）】**: 料理の配置、色彩、テクスチャをデザイナー視点で情緒的かつ熱く批評する情景描写。

3. **Local Insights by Gemini & 英語音声朗読 (TTS)**
   - 料理のモノローグ（第3部）を洗練された英語へリアルタイム翻訳。
   - ブラウザ標準の SpeechSynthesis (Web Speech API) を使用し、オーディオ波形ビジュアルとともに英語独白の再生・一時停止・停止の音声朗読を楽しめます。

4. **インタラクティブ・マップ (Google Maps Platform)**
   - 検索結果の店舗位置へスムーズにズーム＆マーカー配置。縮尺（Zoom In/Out）のコントロールや、店舗カードへの直感的なアクセスが可能です。

5. **Warm Minimalist Light Mode (Warm Sand デザインシステム)**
   - 陶器やリネン、サンドベージュを基調とした温もりのあるデザイン言語。
   - タイポグラフィには **Playfair Display**（英字見出し）と **Noto Serif JP**（日本語明朝文体）を採用し、上質な文芸誌のような読書体験を提供します。

---

## 🛠️ 技術スタック

### フロントエンド
- **Framework:** React 18 + Vite
- **Styling:** Tailwind CSS v4
- **Typography:** Google Fonts (Playfair Display, Noto Serif JP, Noto Sans JP, Plus Jakarta Sans)
- **Icons:** Lucide React
- **Map Integration:** Vis.gl React Google Maps (`@vis.gl/react-google-maps`)
- **Audio:** Web Speech API (`SpeechSynthesisUtterance`)

### バックエンド
- **Server:** Express.js (Node.js / TypeScript)
- **AI / LLM SDK:** Google GenAI SDK (`@google/genai`)
- **Model:** `gemini-3.5-flash`
- **Tools:** Google Search Grounding (`googleSearch`) / Google Maps Grounding (`googleMaps`)

---

## ⚙️ 動作環境とセットアップ

### 前提条件
- Node.js (v18 以上推奨)
- Google Maps Platform API キー (Geocoding API, Maps JavaScript API 有効化済み)
- Gemini API キー (`GEMINI_API_KEY`)

### 環境変数の設定
`.env` または環境変数に以下を設定します。

```env
# Google Maps API Key
GOOGLE_MAPS_PLATFORM_KEY=your_google_maps_api_key_here

# Gemini API Key
GEMINI_API_KEY=your_gemini_api_key_here
```

### インストールと起動

1. **リポジトリのクローン:**
   ```bash
   git clone https://github.com/your-username/lonely-gourmet-designer.git
   cd lonely-gourmet-designer
   ```

2. **依存パッケージのインストール:**
   ```bash
   npm install
   ```

3. **開発サーバーの起動:**
   ```bash
   npm run dev
   ```
   *ブラウザで `http://localhost:3000` を開きます。*

4. **プロダクションビルド:**
   ```bash
   npm run build
   npm start
   ```

5. **ScreenShot:**

![スクリーンショット](ScreenShot2026-08-06.png)

---

## 🗺️ 5. Maps App Products

このアプリの姉妹品として「釣りキチサンディー」があります。本作品を仮にゴローとした場合、npm脆弱性やモデル切り替え対応の為、深夜アニメのようにワンクールづつgithubの公開レポがチェンジする予定です。

This app has a sister product called 'Tsurikichi Sandy' (Angler Sandy). If we tentatively call this project 'Goro,' the public GitHub repository is scheduled to rotate every season—just like a late-night anime—to handle npm vulnerabilities and model transitions.

---

## 📜 ライセンス

MIT License

---

© 2026 Lonely Gourmet Designer Platform
