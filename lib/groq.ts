import "server-only";
import Groq from "groq-sdk";
import { appendSearchContext, searchWeb } from "@/lib/tavily";

// Try smaller/faster models first — 70b gets "over capacity" often on free tier.
const GROQ_MODELS = [
  "llama-3.1-8b-instant",
  "llama-3.3-70b-versatile",
  "llama-3.1-70b-versatile",
] as const;

let client: Groq | null = null;

function getClient(): Groq {
  const apiKey = process.env.GROQ_API_KEY?.trim();
  if (!apiKey) {
    throw new Error(
      "GROQ_API_KEY is required. Get a free key at https://console.groq.com/keys"
    );
  }
  if (!client) {
    client = new Groq({ apiKey });
  }
  return client;
}

export interface CallGroqOptions {
  useSearch?: boolean;
  searchQuery?: string;
  maxTokens?: number;
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function isRetryableGroqError(message: string): boolean {
  return /503|429|over capacity|rate limit|quota|unavailable|timeout/i.test(
    message
  );
}

export async function callGroq(
  system: string,
  userMsg: string,
  options: CallGroqOptions = {}
): Promise<string> {
  const { useSearch = false, searchQuery, maxTokens = 4096 } = options;

  let message = userMsg;
  if (useSearch && searchQuery) {
    const snippets = await searchWeb(searchQuery);
    message = appendSearchContext(userMsg, snippets);
  }

  let lastMessage = "Unknown Groq error";

  for (const model of GROQ_MODELS) {
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const response = await getClient().chat.completions.create({
          model,
          max_tokens: maxTokens,
          messages: [
            { role: "system", content: system },
            { role: "user", content: message },
          ],
          temperature: 0.3,
        });

        const text = response.choices[0]?.message?.content?.trim();
        if (!text) {
          throw new Error("Groq returned no text content");
        }
        return text;
      } catch (error) {
        lastMessage =
          error instanceof Error ? error.message : "Unknown Groq error";

        if (/api key|401|403|invalid/i.test(lastMessage)) {
          throw new Error(
            "Invalid Groq API key. Get a free key at https://console.groq.com/keys"
          );
        }

        if (isRetryableGroqError(lastMessage) && attempt < 2) {
          await sleep(1000 * (attempt + 1));
          continue;
        }

        if (isRetryableGroqError(lastMessage)) {
          break; // try next model
        }

        throw new Error(`Groq API error: ${lastMessage.slice(0, 160)}`);
      }
    }
  }

  throw new Error(
    "Groq is temporarily at capacity. Wait 30 seconds and try again."
  );
}
