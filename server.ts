import "dotenv/config";
import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";

const RATE_LIMIT_WINDOW_MS = 60_000;
const RATE_LIMIT_MAX_REQUESTS = 30;
const requestCounters = new Map<string, { count: number; resetAt: number }>();

const cleanupTimer = setInterval(() => {
  const now = Date.now();
  for (const [key, entry] of requestCounters.entries()) {
    if (entry.resetAt <= now) {
      requestCounters.delete(key);
    }
  }
}, RATE_LIMIT_WINDOW_MS);
cleanupTimer.unref();

function sanitizeTextInput(value: unknown, maxLength: number): string | null {
  if (typeof value !== "string") return null;
  const cleaned = value.replace(/[\u0000-\u001F\u007F]/g, " ").trim();
  if (!cleaned || cleaned.length > maxLength) return null;
  return cleaned;
}

function isSafeHttpUrl(raw: unknown): raw is string {
  if (typeof raw !== "string") return false;
  try {
    const parsed = new URL(raw);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

function escapeHtml(text: string): string {
  return text
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function redactSecrets(message: unknown): string {
  const str = message instanceof Error ? message.message : String(message ?? "Unknown error");
  return str
    .replace(/([?&]key=)[^&\s]+/gi, "$1[REDACTED]")
    .replace(/AIza[0-9A-Za-z_-]{20,}/g, "[REDACTED_API_KEY]");
}

function isValidLatLng(lat: unknown, lng: unknown): boolean {
  return (
    typeof lat === "number" &&
    typeof lng === "number" &&
    Number.isFinite(lat) &&
    Number.isFinite(lng) &&
    lat >= -90 &&
    lat <= 90 &&
    lng >= -180 &&
    lng <= 180
  );
}

function apiRateLimiter(req: express.Request, res: express.Response, next: express.NextFunction) {
  if (req.path === "/health") {
    return next();
  }

  const clientIp = req.ip || req.socket.remoteAddress || "unknown";
  const now = Date.now();
  const existing = requestCounters.get(clientIp);

  if (!existing || existing.resetAt <= now) {
    requestCounters.set(clientIp, { count: 1, resetAt: now + RATE_LIMIT_WINDOW_MS });
    return next();
  }

  if (existing.count >= RATE_LIMIT_MAX_REQUESTS) {
    return res.status(429).json({
      error: "Too many requests. Please wait a moment and try again."
    });
  }

  existing.count += 1;
  return next();
}

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Hide Express fingerprint and set safe response headers (iframe-compatible)
  app.disable("x-powered-by");
  app.use((req, res, next) => {
    res.setHeader("X-Content-Type-Options", "nosniff");
    res.setHeader("Referrer-Policy", "strict-origin-when-cross-origin");
    res.setHeader("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
    next();
  });

  // Middleware to parse JSON with tight size limit
  app.use(express.json({ limit: "16kb" }));

  // Handle malformed JSON payloads cleanly without leaking stack traces
  app.use((err: unknown, req: express.Request, res: express.Response, next: express.NextFunction) => {
    if (err && typeof err === "object" && "status" in err && (err as { status?: number }).status === 400) {
      return res.status(400).json({ error: "Invalid JSON request body." });
    }
    return next(err);
  });

  // Apply rate limiting to API routes
  app.use("/api", apiRateLimiter);

  // API routes FIRST
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Geocoding Proxy Route using Google Geocoding v4 with beta and v3 fallbacks
  app.get("/api/geocode", async (req, res) => {
    const address = sanitizeTextInput(req.query.address, 200);
    if (!address) {
      return res.status(400).json({ error: "A valid address (1-200 characters) is required." });
    }

    const apiKey = process.env.GOOGLE_MAPS_PLATFORM_KEY;
    if (!apiKey) {
      return res.status(500).json({
        error: "Google Maps API key is not configured on the server."
      });
    }

    try {
      // 1. Try V4 API endpoint
      const v4Url = `https://geocode.googleapis.com/v4/geocode/address/${encodeURIComponent(address)}`;
      const v4Response = await fetch(v4Url, {
        method: "GET",
        headers: {
          "X-Goog-Api-Key": apiKey,
          "Content-Type": "application/json"
        }
      });

      if (v4Response.ok) {
        const data = (await v4Response.json()) as any;
        const result = data?.results?.[0];
        const lat = result?.location?.latitude;
        const lng = result?.location?.longitude;
        if (result && isValidLatLng(lat, lng)) {
          return res.json({
            source: "v4",
            formattedAddress: typeof result.formattedAddress === "string" ? result.formattedAddress : address,
            location: { lat, lng },
            viewport:
              result.viewport &&
              isValidLatLng(result.viewport.high?.latitude, result.viewport.high?.longitude) &&
              isValidLatLng(result.viewport.low?.latitude, result.viewport.low?.longitude)
                ? {
                    northeast: {
                      lat: result.viewport.high.latitude,
                      lng: result.viewport.high.longitude
                    },
                    southwest: {
                      lat: result.viewport.low.latitude,
                      lng: result.viewport.low.longitude
                    }
                  }
                : null,
            placeId: typeof result.placeId === "string" ? result.placeId : undefined
          });
        }
      }

      // 2. Fallback to V4 Beta
      const v4BetaUrl = `https://geocode.googleapis.com/v4beta/geocode/address/${encodeURIComponent(address)}`;
      const v4BetaResponse = await fetch(v4BetaUrl, {
        method: "GET",
        headers: {
          "X-Goog-Api-Key": apiKey,
          "Content-Type": "application/json"
        }
      });

      if (v4BetaResponse.ok) {
        const data = (await v4BetaResponse.json()) as any;
        const result = data?.results?.[0];
        const lat = result?.location?.latitude;
        const lng = result?.location?.longitude;
        if (result && isValidLatLng(lat, lng)) {
          return res.json({
            source: "v4beta",
            formattedAddress: typeof result.formattedAddress === "string" ? result.formattedAddress : address,
            location: { lat, lng },
            viewport:
              result.viewport &&
              isValidLatLng(result.viewport.high?.latitude, result.viewport.high?.longitude) &&
              isValidLatLng(result.viewport.low?.latitude, result.viewport.low?.longitude)
                ? {
                    northeast: {
                      lat: result.viewport.high.latitude,
                      lng: result.viewport.high.longitude
                    },
                    southwest: {
                      lat: result.viewport.low.latitude,
                      lng: result.viewport.low.longitude
                    }
                  }
                : null,
            placeId: typeof result.placeId === "string" ? result.placeId : undefined
          });
        }
      }

      // 3. Fallback to V3 Geocoding endpoint
      const v3Url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(address)}&key=${encodeURIComponent(apiKey)}`;
      const v3Response = await fetch(v3Url);
      if (!v3Response.ok) {
        console.error(`[Geocode Proxy] V3 Geocoding fallback failed with status ${v3Response.status}`);
        return res.status(502).json({ error: "Unable to resolve location at this time." });
      }

      const v3Data = (await v3Response.json()) as any;
      const v3Result = v3Data?.results?.[0];
      const v3Lat = v3Result?.geometry?.location?.lat;
      const v3Lng = v3Result?.geometry?.location?.lng;

      if (v3Data.status === "OK" && v3Result && isValidLatLng(v3Lat, v3Lng)) {
        return res.json({
          source: "v3",
          formattedAddress: typeof v3Result.formatted_address === "string" ? v3Result.formatted_address : address,
          location: { lat: v3Lat, lng: v3Lng },
          viewport: v3Result.geometry?.viewport ?? null,
          placeId: typeof v3Result.place_id === "string" ? v3Result.place_id : undefined
        });
      }

      return res.status(404).json({
        error: "No matching location was found for the requested address."
      });
    } catch (error: unknown) {
      console.error("[Geocode Proxy] Error during geocoding:", redactSecrets(error));
      return res.status(500).json({
        error: "An internal error occurred while geocoding the address."
      });
    }
  });

  // Gemini AI Insights route using structured plain-text output (no raw LLM HTML)
  app.post("/api/insights", async (req, res) => {
    const address = sanitizeTextInput(req.body?.address, 200);
    if (!address) {
      return res.status(400).json({ error: "A valid address (1-200 characters) is required for AI Insights." });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(500).json({
        error: "Gemini API key is not configured on the server."
      });
    }

    try {
      const { GoogleGenAI, Type } = await import("@google/genai");
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          }
        }
      });

      const prompt = `You are a local tour guide for "${address}". Provide exactly 3 short, engaging, and surprising fun facts about this place. Keep each fact under 2 sentences as plain text with no HTML tags.`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              facts: {
                type: Type.ARRAY,
                items: { type: Type.STRING }
              }
            },
            required: ["facts"]
          }
        }
      });

      const parsed = response.text ? JSON.parse(response.text) : { facts: [] };
      const facts: string[] = Array.isArray(parsed.facts)
        ? parsed.facts.filter((f: unknown): f is string => typeof f === "string" && f.trim().length > 0).slice(0, 5)
        : [];

      const safeFacts = facts.length > 0 ? facts : ["No details generated."];
      const safeHtml = `<ul>${safeFacts.map((fact) => `<li>${escapeHtml(fact)}</li>`).join("")}</ul>`;

      return res.json({ facts: safeFacts, html: safeHtml });
    } catch (error: unknown) {
      console.error("[Insights API] Error generating fun facts:", redactSecrets(error));
      return res.status(500).json({
        error: "An error occurred while generating local insights."
      });
    }
  });

  // Lonely Gourmet Designer API route using gemini-3.5-flash with Google Search Grounding
  app.post("/api/gourmet", async (req, res) => {
    const station = sanitizeTextInput(req.body?.station, 80);
    const category = sanitizeTextInput(req.body?.category, 80);
    if (!station || !category) {
      return res.status(400).json({ error: "Both station and category (1-80 characters) are required." });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(500).json({
        error: "Gemini API key is not configured on the server."
      });
    }

    try {
      const { GoogleGenAI } = await import("@google/genai");
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          }
        }
      });

      const prompt = `あなたは出張の多いデザイン職のビジネスマンです。
出張先の駅名「${station}」周辺で、食べたい料理ジャンル「${category}」の「実在する」高評価な店舗を、Google検索等を用いて1つ特定してください。
必ず、実在する店舗の正確な店名、住所、および特徴的なメニュー（名物料理）の情報を特定してください。架空の店舗を創作することは厳禁です。

そして、あなたの「心の中の独白（ひとりごと）」のトーンで、以下の出力項目を含むJSONオブジェクトを作成して返してください。
キーは必ず "shopName"、"address"、"section1"、"section2"、"section3"、"englishTranslation3" としてください。

1. "shopName": 特定した実在する店舗の名前（例：「新宿 綱八」など。装飾を含まず、実在する正確な店名にしてください）
2. "address": 特定した店舗の正確な住所
3. "section1": 【独白：出張の背景と探索】
   - 例：「ふぅ、今回の${station}でのデザイン案件も一段落か…。落ち着いたと思ったらなんだか…『腹が減った！』」といった、デザイナーらしい日常の呟きから始める。
   - 検索（長年の出張経験）を通じて、その駅周辺に実在する隠れた名店を見つけ出すまでの思考プロセスを呟く。完全なモノローグ（独白体）で記述し、ユーザーへの呼びかけ（例：「〜を紹介します」など）は絶対禁止。
4. "section2": 【ナビゲーション（実店舗）】
   - 特定した実在する店名を呟く。
   - 例：「『[店名]』か…。駅から歩いて数分のところに、こんな佇まいを残す店があるとはな。よし、今夜はここに決まりだ。」などの、店に惹かれて入るまでの独白。
5. "section3": 【料理のモノローグテキスト化パフォーマンス（独白）】
   - その店の名物料理が目の前に運ばれた瞬間をキャッチする。
   - 画像を使わず、文章だけで料理の「色彩のコントラスト」「器と空間の構図」「テクスチャ（質感）」をまるでデザインの批評かのように、情熱的なひとりごとで描写する。
   - 例：「ほう…このソースの曲線、まるで…」「器の黒に対して、この赤の配置は計算され尽くしているな…」など。完全なモノローグ（独白体）。
6. "englishTranslation3": section3の洗練された英語翻訳
   - 英訳は、英語のTTS（テキスト読み上げ）で読み上げるための、洗練された英語の独白テキストにしてください。

JSONレスポンスのスキーマ:
{
  "shopName": "実在する店名",
  "address": "店舗の正確な住所",
  "section1": "【独白：出張の背景と探索】のテキスト",
  "section2": "【ナビゲーション（実店舗）】のテキスト",
  "section3": "【料理のモノローグテキスト化パフォーマンス（独白）】のテキスト",
  "englishTranslation3": "【料理のモノローグテキスト化パフォーマンス（独白）】の英語翻訳テキスト"
}

重要：出力は、マークダウンの囲みや「\`\`\`json」などのラッパーを含まない、純粋なJSON文字列のみを返してください。`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
        config: {
          tools: [{ googleSearch: {} }],
        }
      });

      if (!response.text) {
        throw new Error("Empty model response");
      }

      let cleanedText = response.text.trim();
      if (cleanedText.startsWith("```json")) {
        cleanedText = cleanedText.substring(7);
      } else if (cleanedText.startsWith("```")) {
        cleanedText = cleanedText.substring(3);
      }
      if (cleanedText.endsWith("```")) {
        cleanedText = cleanedText.substring(0, cleanedText.length - 3);
      }
      cleanedText = cleanedText.trim();

      const parsed = JSON.parse(cleanedText);
      const requiredKeys = [
        "shopName",
        "address",
        "section1",
        "section2",
        "section3",
        "englishTranslation3"
      ] as const;

      for (const key of requiredKeys) {
        if (typeof parsed?.[key] !== "string" || !parsed[key].trim()) {
          throw new Error(`Invalid gourmet response field: ${key}`);
        }
      }

      return res.json({
        shopName: parsed.shopName.trim(),
        address: parsed.address.trim(),
        section1: parsed.section1.trim(),
        section2: parsed.section2.trim(),
        section3: parsed.section3.trim(),
        englishTranslation3: parsed.englishTranslation3.trim()
      });
    } catch (error: unknown) {
      console.error("[Gourmet API] Error generating gourmet monologue:", redactSecrets(error));
      return res.status(500).json({
        error: "お近くの店舗の探索中にエラーが発生しました。しばらくしてから再度お試しください。"
      });
    }
  });

  // Gemini AI Quiz route supporting standard and Hyperlocal mode (with Google Maps Grounding Lite)
  app.post("/api/quiz", async (req, res) => {
    const address = sanitizeTextInput(req.body?.address, 200);
    const category = sanitizeTextInput(req.body?.category, 60);
    const hyperlocal = Boolean(req.body?.hyperlocal);
    const latitude = req.body?.latitude !== undefined ? Number(req.body.latitude) : undefined;
    const longitude = req.body?.longitude !== undefined ? Number(req.body.longitude) : undefined;

    if (!address || !category) {
      return res.status(400).json({ error: "Both address and category are required to generate a quiz." });
    }

    if (hyperlocal && (latitude !== undefined || longitude !== undefined) && !isValidLatLng(latitude, longitude)) {
      return res.status(400).json({ error: "Invalid latitude or longitude coordinates." });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(500).json({
        error: "Gemini API key is not configured on the server."
      });
    }

    try {
      const { GoogleGenAI, Type } = await import("@google/genai");
      const ai = new GoogleGenAI({
        apiKey,
        httpOptions: {
          headers: {
            "User-Agent": "aistudio-build",
          }
        }
      });

      let quizData: any;
      let groundingSources: Array<{ uri: string; title: string }> = [];

      if (hyperlocal) {
        const safeLat = isValidLatLng(latitude, longitude) ? (latitude as number) : 0;
        const safeLng = isValidLatLng(latitude, longitude) ? (longitude as number) : 0;

        const prompt = `You are an expert local guide and quiz master.
Using the Google Maps Grounding tool, research ultra-specific, granular, and challenging local details about "${address}" near coordinates (latitude: ${safeLat}, longitude: ${safeLng}).
Generate an extremely difficult 3-question multiple-choice quiz about "${address}" in the category of "${category}".
Since this is Hyperlocal mode, make the questions highly challenging and specific, testing deep local knowledge like precise landmark details, street layouts, reviewer feedback, or specific local establishments that regular visitors wouldn't know.

Output your response strictly as a valid JSON object matching this schema:
{
  "questions": [
    {
      "questionText": "string",
      "options": ["string", "string", "string", "string"],
      "correctIndex": number (0-based index of correct option),
      "explanation": "string"
    }
  ]
}

CRITICAL: Your output MUST be a single, valid JSON block. Do NOT include any introductory or concluding text, explanations, or notes outside the JSON block. Do NOT wrap it in markdown block quotes (do not use \`\`\`json or \`\`\`). Only return raw JSON.`;

        const response = await ai.models.generateContent({
          model: "gemini-3.5-flash",
          contents: prompt,
          config: {
            tools: [{ googleMaps: {} }],
            toolConfig: {
              retrievalConfig: {
                latLng: {
                  latitude: safeLat,
                  longitude: safeLng
                }
              }
            }
          }
        });

        if (!response.text) {
          throw new Error("Empty quiz response");
        }

        let cleanedText = response.text.trim();
        if (cleanedText.startsWith("```json")) {
          cleanedText = cleanedText.substring(7);
        } else if (cleanedText.startsWith("```")) {
          cleanedText = cleanedText.substring(3);
        }
        if (cleanedText.endsWith("```")) {
          cleanedText = cleanedText.substring(0, cleanedText.length - 3);
        }
        cleanedText = cleanedText.trim();

        quizData = JSON.parse(cleanedText);

        // Extract and validate Google Maps / Web Grounding sources (http/https only)
        const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
        for (const chunk of chunks) {
          if (chunk.maps) {
            if (isSafeHttpUrl(chunk.maps.uri)) {
              groundingSources.push({
                uri: chunk.maps.uri,
                title: chunk.maps.title || "Local Map Spot"
              });
            }
            if (chunk.maps.placeAnswerSources && Array.isArray(chunk.maps.placeAnswerSources)) {
              for (const src of chunk.maps.placeAnswerSources) {
                if (src.reviewSnippets && Array.isArray(src.reviewSnippets)) {
                  for (const snippet of src.reviewSnippets) {
                    if (isSafeHttpUrl(snippet.reviewUri)) {
                      groundingSources.push({
                        uri: snippet.reviewUri,
                        title: snippet.reviewText
                          ? `Review snippet: "${snippet.reviewText.substring(0, 45)}..."`
                          : "Review Snippet"
                      });
                    }
                  }
                }
              }
            }
          }
          if (chunk.web && isSafeHttpUrl(chunk.web.uri)) {
            groundingSources.push({
              uri: chunk.web.uri,
              title: chunk.web.title || "Web Search Link"
            });
          }
        }

        // Deduplicate groundingSources by URI
        const uniqueSources: Array<{ uri: string; title: string }> = [];
        const seenUris = new Set<string>();
        for (const src of groundingSources) {
          if (!seenUris.has(src.uri)) {
            seenUris.add(src.uri);
            uniqueSources.push(src);
          }
        }
        groundingSources = uniqueSources;
      } else {
        const prompt = `You are an expert local guide and quiz master. Generate a high-quality 3-question multiple-choice quiz about "${address}" in the category of "${category}". Ensure the questions are highly engaging, accurate, and test interesting aspects of local knowledge. For each question, supply exactly 4 options, specify the correct 0-based index of the correct answer, and provide a short, informative explanation of why that option is correct.`;

        const response = await ai.models.generateContent({
          model: "gemini-3.5-flash",
          contents: prompt,
          config: {
            responseMimeType: "application/json",
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                questions: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      questionText: { type: Type.STRING },
                      options: {
                        type: Type.ARRAY,
                        items: { type: Type.STRING }
                      },
                      correctIndex: { type: Type.INTEGER },
                      explanation: { type: Type.STRING }
                    },
                    required: ["questionText", "options", "correctIndex", "explanation"]
                  }
                }
              },
              required: ["questions"]
            }
          }
        });

        if (!response.text) {
          throw new Error("Empty quiz response");
        }

        quizData = JSON.parse(response.text);
      }

      return res.json({
        questions: Array.isArray(quizData?.questions) ? quizData.questions : [],
        groundingSources: groundingSources.length > 0 ? groundingSources : undefined
      });
    } catch (error: unknown) {
      console.error("[Quiz API] Error generating local quiz:", redactSecrets(error));
      return res.status(500).json({
        error: "An error occurred while generating your custom local quiz."
      });
    }
  });

  // Vite middleware for development
  if (process.env.NODE_ENV !== "production") {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), "dist");
    app.use(express.static(distPath));
    app.get("*", (req, res) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`Server running in ${process.env.NODE_ENV || "development"} mode on http://0.0.0.0:${PORT}`);
  });
}

startServer();
