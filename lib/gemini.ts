import "server-only";
import { GoogleGenAI } from "@google/genai";

// Primary + fallback models for free tier (auto-switch on 503/high demand).
const GEMINI_MODELS = [
  "gemini-2.5-flash-lite",
  "gemini-2.5-flash",
] as const;

let client: GoogleGenAI | null = null;

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      "GEMINI_API_KEY is required. Get a free key at https://aistudio.google.com/apikey"
    );
  }
  if (!client) {
    client = new GoogleGenAI({ apiKey });
  }
  return client;
}

export interface CallGeminiOptions {
  useSearch?: boolean;
  maxTokens?: number;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableError(message: string): boolean {
  return /503|429|UNAVAILABLE|high demand|resource exhausted|rate limit|overloaded/i.test(
    message
  );
}

function formatGeminiError(message: string): never {
  if (/api key|API_KEY|permission|401|403/i.test(message)) {
    throw new Error(
      "Invalid Gemini API key. Get a free key at https://aistudio.google.com/apikey and set GEMINI_API_KEY in .env.local."
    );
  }

  if (/quota|rate limit|429|resource exhausted|limit: 0/i.test(message)) {
    throw new Error(
      "Gemini free tier limit reached. Wait 2–3 minutes and try again."
    );
  }

  if (isRetryableError(message)) {
    throw new Error(
      "Gemini is temporarily busy (high demand). Wait 30 seconds and click Find & Verify again."
    );
  }

  throw new Error(`Gemini API error: ${message.slice(0, 200)}`);
}

export async function callGemini(
  system: string,
  userMsg: string,
  options: CallGeminiOptions = {}
): Promise<string> {
  const { useSearch = false, maxTokens = 4096 } = options;
  const config = {
    systemInstruction: system,
    maxOutputTokens: maxTokens,
    ...(useSearch ? { tools: [{ googleSearch: {} }] } : {}),
  };

  let lastMessage = "Unknown Gemini error";

  for (const model of GEMINI_MODELS) {
    for (let attempt = 0; attempt < 4; attempt++) {
      try {
        const response = await getClient().models.generateContent({
          model,
          contents: userMsg,
          config,
        });

        const text = response.text?.trim();
        if (!text) {
          throw new Error("Gemini returned no text content");
        }
        return text;
      } catch (error) {
        lastMessage =
          error instanceof Error ? error.message : "Unknown Gemini error";

        if (isRetryableError(lastMessage) && attempt < 3) {
          await sleep(1500 * Math.pow(2, attempt));
          continue;
        }

        if (!isRetryableError(lastMessage)) {
          formatGeminiError(lastMessage);
        }
      }
    }
  }

  formatGeminiError(lastMessage);
}
