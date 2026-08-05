import "dotenv/config";
import express from "express";
import path from "path";
import { createServer as createViteServer } from "vite";

async function startServer() {
  const app = express();
  const PORT = 3000;

  // Middleware to parse JSON
  app.use(express.json());

  // API routes FIRST
  app.get("/api/health", (req, res) => {
    res.json({ status: "ok" });
  });

  // Geocoding Proxy Route using Google Geocoding v4 with beta and v3 fallbacks
  app.get("/api/geocode", async (req, res) => {
    const address = req.query.address as string;
    if (!address) {
      return res.status(400).json({ error: "Address is required" });
    }

    const apiKey = process.env.GOOGLE_MAPS_PLATFORM_KEY;
    if (!apiKey) {
      return res.status(500).json({ 
        error: "Google Maps API Key (GOOGLE_MAPS_PLATFORM_KEY) is not configured in the server's environment variables." 
      });
    }

    try {
      // 1. Try V4 API endpoint (as requested by user)
      const v4Url = `https://geocode.googleapis.com/v4/geocode/address/${encodeURIComponent(address)}`;
      console.log(`[Geocode Proxy] Attempting Geocoding V4 request for: "${address}"`);
      
      const v4Response = await fetch(v4Url, {
        method: "GET",
        headers: {
          "X-Goog-Api-Key": apiKey,
          "Content-Type": "application/json"
        }
      });

      if (v4Response.ok) {
        const data = await v4Response.json() as any;
        if (data && data.results && data.results.length > 0) {
          const result = data.results[0];
          console.log(`[Geocode Proxy] V4 successful.`);
          return res.json({
            source: "v4",
            formattedAddress: result.formattedAddress || address,
            location: {
              lat: result.location?.latitude,
              lng: result.location?.longitude
            },
            viewport: result.viewport ? {
              northeast: {
                lat: result.viewport.high?.latitude,
                lng: result.viewport.high?.longitude
              },
              southwest: {
                lat: result.viewport.low?.latitude,
                lng: result.viewport.low?.longitude
              }
            } : null,
            placeId: result.placeId
          });
        }
      }

      // 2. Fallback to V4 Beta
      const v4BetaUrl = `https://geocode.googleapis.com/v4beta/geocode/address/${encodeURIComponent(address)}`;
      console.log(`[Geocode Proxy] V4 failed/unsupported. Trying Geocoding V4 Beta...`);
      
      const v4BetaResponse = await fetch(v4BetaUrl, {
        method: "GET",
        headers: {
          "X-Goog-Api-Key": apiKey,
          "Content-Type": "application/json"
        }
      });

      if (v4BetaResponse.ok) {
        const data = await v4BetaResponse.json() as any;
        if (data && data.results && data.results.length > 0) {
          const result = data.results[0];
          console.log(`[Geocode Proxy] V4 Beta successful.`);
          return res.json({
            source: "v4beta",
            formattedAddress: result.formattedAddress || address,
            location: {
              lat: result.location?.latitude,
              lng: result.location?.longitude
            },
            viewport: result.viewport ? {
              northeast: {
                lat: result.viewport.high?.latitude,
                lng: result.viewport.high?.longitude
              },
              southwest: {
                lat: result.viewport.low?.latitude,
                lng: result.viewport.low?.longitude
              }
            } : null,
            placeId: result.placeId
          });
        }
      }

      // 3. Fallback to V3 Geocoding endpoint
      const v3Url = `https://maps.googleapis.com/maps/api/geocode/json?address=${encodeURIComponent(address)}&key=${apiKey}`;
      console.log(`[Geocode Proxy] V4 and Beta failed/unsupported. Falling back to Geocoding V3 REST...`);
      
      const v3Response = await fetch(v3Url);
      if (!v3Response.ok) {
        const errorText = await v3Response.text();
        throw new Error(`V3 Geocoding fallback failed with status ${v3Response.status}: ${errorText}`);
      }

      const v3Data = await v3Response.json() as any;
      if (v3Data.status === "OK" && v3Data.results && v3Data.results.length > 0) {
        const result = v3Data.results[0];
        console.log(`[Geocode Proxy] V3 fallback successful.`);
        return res.json({
          source: "v3",
          formattedAddress: result.formatted_address,
          location: result.geometry?.location,
          viewport: result.geometry?.viewport,
          placeId: result.place_id
        });
      } else {
        return res.status(404).json({
          error: `Geocoding failed for "${address}". Status: ${v3Data.status || "UNKNOWN"}. Error Message: ${v3Data.error_message || "No results found"}`
        });
      }
    } catch (error: any) {
      console.error("[Geocode Proxy] Error during geocoding:", error);
      res.status(500).json({
        error: error.message || "An internal error occurred while geocoding the address."
      });
    }
  });

  // Gemini AI Insights route using gemini-3.5-flash
  app.post("/api/insights", async (req, res) => {
    const { address } = req.body;
    if (!address) {
      return res.status(400).json({ error: "Address is required for AI Insights." });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(500).json({
        error: "Gemini API key is not configured. Please add GEMINI_API_KEY in the Secrets panel."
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

      console.log(`[Insights API] Requesting Gemini local insights for: "${address}"`);

      const prompt = `You are a local tour guide for ${address}. Give me exactly 3 short, highly engaging, and unusual or surprising fun facts about this place. Keep each fact under 2 sentences. Format the response as a clean HTML unordered list (<ul>) so I can inject it directly.`;

      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash",
        contents: prompt,
      });

      const htmlText = response.text || "<ul><li>No details generated.</li></ul>";
      console.log(`[Insights API] Generated response: ${htmlText.substring(0, 100)}...`);
      res.json({ html: htmlText });
    } catch (error: any) {
      console.error("[Insights API] Error generating fun facts:", error);
      res.status(500).json({
        error: error.message || "An error occurred while generating local insights with Gemini."
      });
    }
  });

  // Lonely Gourmet Designer API route using gemini-3.5-flash with Google Search Grounding
  app.post("/api/gourmet", async (req, res) => {
    const { station, category } = req.body;
    if (!station || !category) {
      return res.status(400).json({ error: "Both station and category are required." });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(500).json({
        error: "Gemini API key is not configured. Please add GEMINI_API_KEY in the Secrets panel."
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

      console.log(`[Gourmet API] Finding gourmet spot near: "${station}" for category: "${category}"`);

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
        throw new Error("No response from Gemini.");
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

      const gourmetData = JSON.parse(cleanedText);
      res.json(gourmetData);
    } catch (error: any) {
      console.error("[Gourmet API] Error generating gourmet monologue:", error);
      res.status(500).json({
        error: error.message || "An error occurred while researching gourmet spots near the station."
      });
    }
  });

  // Gemini AI Quiz route supporting standard and Hyperlocal mode (with Google Maps Grounding Lite)
  app.post("/api/quiz", async (req, res) => {
    const { address, category, hyperlocal, latitude, longitude } = req.body;
    if (!address || !category) {
      return res.status(400).json({ error: "Both address and category are required to generate a quiz." });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return res.status(500).json({
        error: "Gemini API key is not configured. Please add GEMINI_API_KEY in the Secrets panel."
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
        console.log(`[Quiz API] Requesting HYPERLOCAL Gemini quiz for: "${address}" [Category: ${category}] [LatLng: ${latitude}, ${longitude}]`);
        
        // Formulate a robust prompt requesting raw JSON output
        const prompt = `You are an expert local guide and quiz master.
Using the Google Maps Grounding tool, research ultra-specific, granular, and challenging local details about "${address}" near coordinates (latitude: ${latitude}, longitude: ${longitude}).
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

        // Maps Grounding requires DO NOT set responseMimeType, DO NOT set responseSchema
        const response = await ai.models.generateContent({
          model: "gemini-3.5-flash",
          contents: prompt,
          config: {
            tools: [{ googleMaps: {} }],
            toolConfig: {
              retrievalConfig: {
                latLng: {
                  latitude: Number(latitude || 0),
                  longitude: Number(longitude || 0)
                }
              }
            }
          }
        });

        if (!response.text) {
          throw new Error("No quiz data received from the Hyperlocal Gemini engine.");
        }

        // Resilient JSON parsing (handling potential markdown code block wrappers)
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

        try {
          quizData = JSON.parse(cleanedText);
        } catch (parseErr) {
          console.error("[Quiz API] JSON parsing error. Raw response text was:", response.text);
          throw new Error("Failed to parse the Hyperlocal quiz response as valid JSON. Please try again.");
        }

        // Extract Google Maps Grounding sources
        const chunks = response.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
        for (const chunk of chunks) {
          if (chunk.maps) {
            if (chunk.maps.uri) {
              groundingSources.push({
                uri: chunk.maps.uri,
                title: chunk.maps.title || "Local Map Spot"
              });
            }
            if (chunk.maps.placeAnswerSources && Array.isArray(chunk.maps.placeAnswerSources)) {
              for (const src of chunk.maps.placeAnswerSources) {
                if (src.reviewSnippets && Array.isArray(src.reviewSnippets)) {
                  for (const snippet of src.reviewSnippets) {
                    if (snippet.reviewUri) {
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
          if (chunk.web && chunk.web.uri) {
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
        console.log(`[Quiz API] Requesting Standard Gemini local quiz for: "${address}" [Category: ${category}]`);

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
          throw new Error("No quiz data received from Gemini.");
        }

        quizData = JSON.parse(response.text);
      }

      // Return both questions and groundingSources if available
      res.json({
        questions: quizData.questions || [],
        groundingSources: groundingSources.length > 0 ? groundingSources : undefined
      });
    } catch (error: any) {
      console.error("[Quiz API] Error generating local quiz:", error);
      res.status(500).json({
        error: error.message || "An error occurred while generating your custom local quiz."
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
