import "server-only";
import Anthropic from "@anthropic-ai/sdk";

let client: Anthropic | null = null;

function getClient(): Anthropic {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    throw new Error(
      "ANTHROPIC_API_KEY is required. Set it in .env.local before starting the app."
    );
  }
  if (!client) {
    client = new Anthropic({ apiKey });
  }
  return client;
}

export const CLAUDE_MODEL = "claude-sonnet-4-6";

export type ClaudeTool =
  | {
      type: "web_search_20260209";
      name: "web_search";
      max_uses: number;
    }
  | {
      type: "web_fetch_20250910";
      name: "web_fetch";
      max_uses: number;
    };

export interface CallClaudeOptions {
  tools?: ClaudeTool[];
  betaHeader?: string;
  maxTokens?: number;
}

export async function callClaude(
  system: string,
  userMsg: string,
  options: CallClaudeOptions = {}
): Promise<string> {
  const { tools, betaHeader, maxTokens = 4096 } = options;

  try {
    const requestOptions = betaHeader
      ? { headers: { "anthropic-beta": betaHeader } }
      : undefined;

    const response = await getClient().messages.create(
      {
        model: CLAUDE_MODEL,
        max_tokens: maxTokens,
        system,
        messages: [{ role: "user", content: userMsg }],
        ...(tools && tools.length > 0
          ? {
              tools: tools as unknown as Anthropic.Messages.MessageCreateParams["tools"],
            }
          : {}),
      },
      requestOptions
    );

    const textBlocks = response.content.filter(
      (block): block is Anthropic.TextBlock => block.type === "text"
    );

    if (textBlocks.length === 0) {
      throw new Error("Claude returned no text content");
    }

    return textBlocks.map((b) => b.text).join("\n").trim();
  } catch (error) {
    if (error instanceof Anthropic.APIError) {
      const body = error.error as { error?: { message?: string } } | undefined;
      const detail = body?.error?.message ?? error.message;

      if (/credit balance|billing|purchase credits/i.test(detail)) {
        throw new Error(
          "Anthropic API credits exhausted. Add billing at console.anthropic.com/settings/billing, or switch to free Gemini — set GEMINI_API_KEY from aistudio.google.com/apikey."
        );
      }

      if (/invalid.*api.*key|authentication/i.test(detail)) {
        throw new Error(
          "Invalid Anthropic API key. Check ANTHROPIC_API_KEY in .env.local."
        );
      }

      throw new Error(`Claude API error: ${detail}`);
    }

    const message =
      error instanceof Error ? error.message : "Unknown Claude API error";
    throw new Error(`Claude API call failed: ${message}`);
  }
}
