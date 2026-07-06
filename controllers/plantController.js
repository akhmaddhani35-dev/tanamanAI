const OpenAI = require("openai");

const API_KEY_ERROR_MESSAGE = "API Key belum dikonfigurasi. Silakan isi API key provider AI pada file .env";
const CONFIDENCE_THRESHOLD = 60;
const PLACEHOLDER_API_KEYS = new Set([
  "",
  "isi_api_key_openai_anda",
  "sk-isi_api_key_anda",
  "isi_api_key_gemini_anda"
]);

const resultSchema = {
  type: "object",
  additionalProperties: false,
  properties: {
    identified: { type: "boolean" },
    nama_umum: { type: "string" },
    nama_ilmiah: { type: "string" },
    confidence_score: { type: "number" },
    cara_perawatan: { type: "string" },
    hama_penyakit: {
      type: "object",
      additionalProperties: false,
      properties: {
        nama: { type: "string" },
        penyebab: { type: "string" },
        solusi: { type: "string" },
        pencegahan: { type: "string" }
      },
      required: ["nama", "penyebab", "solusi", "pencegahan"]
    }
  },
  required: ["identified", "nama_umum", "nama_ilmiah", "confidence_score", "cara_perawatan", "hama_penyakit"]
};

function getAiProvider() {
  return (process.env.AI_PROVIDER || "gemini").trim().toLowerCase();
}

function getOpenAIApiKey() {
  return (process.env.OPENAI_API_KEY || "").trim();
}

function getGeminiApiKey() {
  return (process.env.GEMINI_API_KEY || "").trim();
}

function hasApiKey(value) {
  return !PLACEHOLDER_API_KEYS.has((value || "").trim());
}

function hasProviderApiKey(provider) {
  return provider === "gemini" ? hasApiKey(getGeminiApiKey()) : hasApiKey(getOpenAIApiKey());
}

function getProviderApiKeyName(provider) {
  return provider === "gemini" ? "GEMINI_API_KEY" : "OPENAI_API_KEY";
}

function createOpenAIClient() {
  return new OpenAI({
    apiKey: getOpenAIApiKey()
  });
}

function buildPrompt() {
  return (
    "Analisis gambar tanaman ini. Identifikasi nama tanaman yang paling mungkin. Berikan:\n" +
    "- Nama umum\n" +
    "- Nama ilmiah\n" +
    "- Tingkat keyakinan (%)\n" +
    "- Cara perawatan\n" +
    "- Penyakit atau hama yang umum menyerang\n" +
    "- Solusi penanganan\n\n" +
    "Jawab hanya dalam bahasa Indonesia dan hanya dalam JSON sesuai schema. " +
    "Semua field string wajib diisi. Jika tidak ada hama atau penyakit yang jelas terlihat, isi hama_penyakit dengan hama/penyakit umum yang paling sering menyerang tanaman tersebut dan tulis bahwa ini bersifat umum, bukan diagnosis pasti. " +
    "Gunakan nama key persis: identified, nama_umum, nama_ilmiah, confidence_score, cara_perawatan, hama_penyakit.nama, hama_penyakit.penyebab, hama_penyakit.solusi, hama_penyakit.pencegahan. " +
    `Jika tingkat keyakinan di bawah ${CONFIDENCE_THRESHOLD}%, set identified ke false. ` +
    "Jangan menebak tanaman tertentu jika gambar tidak cukup jelas."
  );
}

function normalizeText(value) {
  return typeof value === "string" ? value.trim() : "";
}

function normalizeConfidence(value) {
  const confidence = Number(value);

  if (!Number.isFinite(confidence)) {
    return 0;
  }

  return Math.max(0, Math.min(100, Math.round(confidence)));
}

function firstText(...values) {
  for (const value of values) {
    const text = normalizeText(value);

    if (text) {
      return text;
    }
  }

  return "";
}

function normalizeResult(result) {
  const care = result?.cara_perawatan || result?.perawatan || result?.cara_merawat || result?.plant_care;
  const pestDisease = result?.hama_penyakit || result?.hama_dan_penyakit || result?.penyakit_hama || result?.penyakit || {};
  const confidenceScore = normalizeConfidence(result?.confidence_score || result?.confidence || result?.tingkat_keyakinan);
  const identified = Boolean(result?.identified) && confidenceScore >= CONFIDENCE_THRESHOLD;

  return {
    identified,
    message: identified ? "" : "Tanaman tidak dapat diidentifikasi dengan tingkat keyakinan yang memadai.",
    nama_umum: firstText(result?.nama_umum, result?.nama, result?.common_name),
    nama_ilmiah: firstText(result?.nama_ilmiah, result?.scientific_name, result?.nama_latin),
    confidence_score: confidenceScore,
    cara_perawatan: normalizeText(care),
    hama_penyakit: {
      nama: firstText(pestDisease?.nama, pestDisease?.nama_hama, pestDisease?.penyakit, pestDisease?.name),
      penyebab: firstText(pestDisease?.penyebab, pestDisease?.cause),
      solusi: firstText(pestDisease?.solusi, pestDisease?.penanganan, pestDisease?.treatment, pestDisease?.solution),
      pencegahan: firstText(pestDisease?.pencegahan, pestDisease?.prevention)
    }
  };
}

function getOpenAIErrorResponse(error) {
  const detail = error.response?.data || error.error || {};
  const status = error.status || 502;
  const code = error.code || detail.code;
  const rawMessage = detail.message || error.message || "Request ke OpenAI gagal.";

  if (status === 401) {
    return {
      status: 500,
      message: "API key OpenAI tidak valid atau ditolak. Periksa kembali OPENAI_API_KEY pada file .env."
    };
  }

  if (status === 429) {
    return {
      status: 429,
      message:
        "Kuota OpenAI untuk API key ini sudah habis atau billing belum aktif. Periksa Usage, Limits, dan Billing di dashboard OpenAI, lalu coba lagi."
    };
  }

  if (status === 400 && code === "invalid_value") {
    return {
      status: 400,
      message: "Gambar tidak dapat dibaca oleh OpenAI. Gunakan file JPG, JPEG, PNG, atau WEBP yang valid dan tidak rusak."
    };
  }

  if (status === 404 || code === "model_not_found") {
    return {
      status: 500,
      message: "Model OpenAI tidak ditemukan atau tidak tersedia untuk API key ini. Periksa OPENAI_MODEL pada file .env."
    };
  }

  return {
    status: status >= 400 && status < 500 ? status : 502,
    message: `OpenAI gagal menganalisis gambar: ${rawMessage}`
  };
}

function isOpenAIError(error) {
  return Boolean(error.status || error.error || error.response);
}

function logOpenAIError(error, openAIError) {
  const detail = error.response?.data || error.error || null;

  console.error("[OpenAI] Request gagal", {
    status: error.status || openAIError.status,
    code: error.code || detail?.code,
    type: error.type || detail?.type,
    message: error.message,
    clientMessage: openAIError.message
  });
}

function getGeminiErrorResponse(error) {
  const detail = error.response?.error || error.response || {};
  const status = error.status || detail.code || 502;
  const rawMessage = detail.message || error.message || "Request ke Gemini gagal.";

  if (status === 400) {
    return {
      status: 400,
      message: `Gemini tidak dapat memproses request: ${rawMessage}`
    };
  }

  if (status === 401 || status === 403) {
    return {
      status: 500,
      message: "API key Gemini tidak valid atau tidak memiliki akses. Periksa kembali GEMINI_API_KEY pada file .env."
    };
  }

  if (status === 429) {
    return {
      status: 429,
      message:
        "Kuota Gemini untuk API key ini sudah habis atau terkena rate limit. Periksa quota project di Google AI Studio atau Google Cloud, lalu coba lagi."
    };
  }

  return {
    status: status >= 400 && status < 500 ? status : 502,
    message: `Gemini gagal menganalisis gambar: ${rawMessage}`
  };
}

function isGeminiError(error) {
  return error.provider === "gemini";
}

function logGeminiError(error, geminiError) {
  const detail = error.response?.error || error.response || null;

  console.error("[Gemini] Request gagal", {
    status: error.status || geminiError.status,
    code: detail?.code,
    type: detail?.status,
    message: error.message,
    clientMessage: geminiError.message
  });
}

function extractJsonText(rawText) {
  return rawText.replace(/^```(?:json)?\s*/i, "").replace(/\s*```$/i, "").trim();
}

async function analyzeWithOpenAI(req, imageBase64) {
  const imageUrl = `data:${req.file.mimetype};base64,${imageBase64}`;
  const client = createOpenAIClient();

  console.log("[OpenAI] Mengirim request Vision", {
    model: process.env.OPENAI_MODEL || "gpt-4.1-mini",
    fileName: req.file.originalname,
    imageBytes: req.file.size
  });

  const { data: response, response: rawResponse } = await client.responses
    .create({
      model: process.env.OPENAI_MODEL || "gpt-4.1-mini",
      input: [
        {
          role: "user",
          content: [
            {
              type: "input_text",
              text: buildPrompt()
            },
            {
              type: "input_image",
              image_url: imageUrl,
              detail: "high"
            }
          ]
        }
      ],
      text: {
        format: {
          type: "json_schema",
          name: "hasil_identifikasi_tanaman",
          schema: resultSchema,
          strict: true
        }
      }
    })
    .withResponse();

  console.log("[OpenAI] Status request", rawResponse.status);
  console.log("[OpenAI] Response mentah", response.output_text || JSON.stringify(response));

  return response.output_text;
}

async function analyzeWithGemini(req, imageBase64) {
  if (typeof fetch !== "function") {
    const error = new Error("Runtime Node.js belum mendukung fetch global. Gunakan Node.js 18 atau lebih baru.");
    error.provider = "gemini";
    throw error;
  }

  const model = process.env.GEMINI_MODEL || "gemini-3.5-flash";
  const url = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  console.log("[Gemini] Mengirim request Vision", {
    model,
    fileName: req.file.originalname,
    imageBytes: req.file.size
  });

  const geminiResponse = await fetch(url, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      "x-goog-api-key": getGeminiApiKey()
    },
    body: JSON.stringify({
      contents: [
        {
          role: "user",
          parts: [
            { text: buildPrompt() },
            {
              inline_data: {
                mime_type: req.file.mimetype,
                data: imageBase64
              }
            }
          ]
        }
      ],
      generationConfig: {
        temperature: 0.2,
        response_mime_type: "application/json"
      }
    })
  });

  const responseBody = await geminiResponse.json().catch(() => ({}));

  if (!geminiResponse.ok) {
    const detail = responseBody.error || {};
    const error = new Error(detail.message || "Request ke Gemini gagal.");
    error.provider = "gemini";
    error.status = geminiResponse.status;
    error.response = responseBody;
    throw error;
  }

  const rawText = (responseBody.candidates?.[0]?.content?.parts || [])
    .map((part) => part.text || "")
    .join("")
    .trim();

  console.log("[Gemini] Status request", geminiResponse.status);
  console.log("[Gemini] Response mentah", rawText || JSON.stringify(responseBody));

  return rawText;
}

async function identifyPlant(req, res, next) {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "Silakan unggah gambar tanaman terlebih dahulu." });
    }

    console.log("[Upload] File diterima", {
      originalName: req.file.originalname,
      mimeType: req.file.mimetype,
      size: req.file.size
    });

    const provider = getAiProvider();

    if (!["gemini", "openai"].includes(provider)) {
      return res.status(500).json({
        message: "AI_PROVIDER tidak valid. Gunakan nilai gemini atau openai pada file .env."
      });
    }

    if (!hasProviderApiKey(provider)) {
      const apiKeyName = getProviderApiKeyName(provider);

      console.error(`[${provider}] ${apiKeyName} belum dikonfigurasi`, {
        provider,
        apiKeyName
      });
      return res.status(500).json({
        message: `${API_KEY_ERROR_MESSAGE} Isi ${apiKeyName} untuk provider ${provider}.`
      });
    }

    const imageBase64 = req.file.buffer.toString("base64");
    const rawText = provider === "gemini" ? await analyzeWithGemini(req, imageBase64) : await analyzeWithOpenAI(req, imageBase64);

    if (!rawText) {
      return res.status(502).json({ message: "AI tidak mengembalikan hasil analisis." });
    }

    let parsedResult;

    try {
      parsedResult = JSON.parse(extractJsonText(rawText));
    } catch (parseError) {
      console.error("[AI] Gagal parsing JSON", {
        message: parseError.message,
        rawText
      });
      return res.status(502).json({ message: "Format hasil dari AI tidak valid." });
    }

    return res.json(normalizeResult(parsedResult));
  } catch (error) {
    if (isGeminiError(error)) {
      const geminiError = getGeminiErrorResponse(error);
      logGeminiError(error, geminiError);
      return res.status(geminiError.status).json({ message: geminiError.message });
    }

    if (isOpenAIError(error)) {
      const openAIError = getOpenAIErrorResponse(error);
      logOpenAIError(error, openAIError);
      return res.status(openAIError.status).json({ message: openAIError.message });
    }

    console.error("[IdentifyPlant] Error detail", {
      message: error.message,
      stack: error.stack
    });

    return next(error);
  }
}

module.exports = {
  identifyPlant
};
