import "server-only";

export interface TavilyResult {
  title: string;
  url: string;
  content: string;
}

export async function searchWeb(query: string): Promise<string> {
  const apiKey = process.env.TAVILY_API_KEY?.trim();
  if (!apiKey) return "";

  try {
    const response = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: apiKey,
        query,
        max_results: 8,
        search_depth: "basic",
      }),
      signal: AbortSignal.timeout(15000),
    });

    if (!response.ok) return "";

    const data = (await response.json()) as { results?: TavilyResult[] };
    const snippets = (data.results ?? [])
      .map((r) => `- ${r.title} (${r.url}): ${r.content}`)
      .join("\n");

    return snippets;
  } catch {
    return "";
  }
}

export function appendSearchContext(userMsg: string, snippets: string): string {
  if (!snippets.trim()) return userMsg;
  return `${userMsg}\n\n--- Web search results ---\n${snippets}`;
}
