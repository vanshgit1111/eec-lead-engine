import "server-only";
import { callGemini } from "@/lib/gemini";
import { callGroq } from "@/lib/groq";
import { callClaude, type ClaudeTool } from "@/lib/anthropic";
import { fetchPageText } from "@/lib/ai-utils";

export type AIProviderName = "gemini" | "groq" | "anthropic";

export interface AIResult {
  text: string;
  provider: AIProviderName;
}

export interface CallAIOptions {
  useSearch?: boolean;
  maxTokens?: number;
  websiteUrl?: string;
  searchQuery?: string;
}

function getConfiguredProviders(): AIProviderName[] {
  const providers: AIProviderName[] = [];
  // Groq + Tavily first (fast); Gemini as backup with Google Search
  if (process.env.GROQ_API_KEY?.trim()) providers.push("groq");
  if (process.env.GEMINI_API_KEY?.trim()) providers.push("gemini");
  if (providers.length === 0 && process.env.ANTHROPIC_API_KEY?.trim()) {
    providers.push("anthropic");
  }
  return providers;
}

async function prepareUserMessage(
  userMsg: string,
  options: CallAIOptions
): Promise<string> {
  const { websiteUrl, useSearch } = options;
  let message = userMsg;

  if (websiteUrl) {
    const pageText = await fetchPageText(websiteUrl);
    if (pageText) {
      message = `${userMsg}\n\n--- Website page content (${websiteUrl}) ---\n${pageText}`;
    } else if (useSearch) {
      message = `${userMsg}\n\nThe website could not be fetched directly. Use web search to verify this company instead.`;
    }
  }

  return message;
}

async function runProvider(
  provider: AIProviderName,
  system: string,
  userMsg: string,
  options: CallAIOptions
): Promise<string> {
  const { useSearch = false, maxTokens = 4096, websiteUrl, searchQuery } =
    options;
  const message = await prepareUserMessage(userMsg, options);

  if (provider === "gemini") {
    return callGemini(system, message, { useSearch, maxTokens });
  }

  if (provider === "groq") {
    return callGroq(system, message, {
      useSearch,
      searchQuery: searchQuery ?? userMsg,
      maxTokens,
    });
  }

  const tools: ClaudeTool[] = [];
  if (websiteUrl) {
    tools.push({ type: "web_fetch_20250910", name: "web_fetch", max_uses: 2 });
  }
  if (useSearch) {
    tools.push({ type: "web_search_20260209", name: "web_search", max_uses: 8 });
  }

  return callClaude(system, message, {
    tools: tools.length > 0 ? tools : undefined,
    betaHeader: websiteUrl ? "web-fetch-2025-09-10" : undefined,
    maxTokens,
  });
}

function formatAllProvidersFailed(errors: string[]): never {
  const hasGroqCapacity = errors.some((e) =>
    /groq.*capacity|503|over capacity/i.test(e)
  );
  const hasGeminiQuota = errors.some((e) =>
    /gemini.*quota|rate limit|429/i.test(e)
  );

  let hint =
    "All AI providers failed. Wait 1–2 minutes and try again.";
  if (hasGroqCapacity && hasGeminiQuota) {
    hint =
      "Both Groq (at capacity) and Gemini (free quota limit) are temporarily unavailable. Wait 1–2 minutes and retry. Tip: free tiers have daily/minute limits — avoid rapid repeated searches.";
  } else if (hasGroqCapacity) {
    hint =
      "Groq servers are busy. Gemini backup also failed. Wait 30–60 seconds and try again.";
  } else if (hasGeminiQuota) {
    hint =
      "Gemini free quota reached for today/minute. Wait a few minutes and try again.";
  }

  throw new Error(`${hint}\n\nDetails: ${errors.join(" | ")}`);
}

/** Try providers one-by-one (saves quota vs racing both simultaneously). */
export async function callAI(
  system: string,
  userMsg: string,
  options: CallAIOptions = {}
): Promise<AIResult> {
  const providers = getConfiguredProviders();

  if (providers.length === 0) {
    throw new Error(
      "No AI provider configured. Set GROQ_API_KEY and/or GEMINI_API_KEY in .env.local."
    );
  }

  const errors: string[] = [];

  for (const provider of providers) {
    try {
      const text = await runProvider(provider, system, userMsg, options);
      return { text, provider };
    } catch (error) {
      const message =
        error instanceof Error ? error.message : `${provider} failed`;
      errors.push(`${provider}: ${message}`);
    }
  }

  formatAllProvidersFailed(errors);
}

export { parseJsonFromResponse, normalizeWebsite, toFullUrl } from "@/lib/ai-utils";
