/** Single client for the ILMU API, used by every AI feature (recipe ideas,
 * "I cooked this" prompt building, grocery photo scanning). Reads the same
 * env vars the app has always used and returns the model's text reply. */

type IlmuMessage = {
  role: "user";
  content:
    | string
    | ({ type: "text"; text: string } | { type: "image"; source: { type: "base64"; media_type: string; data: string } })[];
};

type IlmuResult = { ok: true; text: string } | { ok: false; status?: number; error: string };

/** One call to the ILMU messages API. `maxTokens` is required; `system` is an
 * optional system prompt. Never throws — network/HTTP failures come back as
 * `{ ok: false }` so each feature can show its own user-facing message. */
export async function callIlmu({
  system,
  messages,
  maxTokens,
}: {
  system?: string;
  messages: IlmuMessage[];
  maxTokens: number;
}): Promise<IlmuResult> {
  const key = process.env.ILMU_API_KEY ?? process.env.ILMU_API_TOKEN;
  if (!key) return { ok: false, error: "missing-key" };

  const headers: Record<string, string> = {
    "content-type": "application/json",
    "x-api-key": key,
    "anthropic-version": "2023-06-01",
  };

  let response: Response;
  try {
    response = await fetch(`${process.env.ILMU_API_BASE_URL ?? "https://api.ilmu.ai/anthropic"}/v1/messages`, {
      method: "POST",
      headers,
      body: JSON.stringify({
        model: process.env.ILMU_API_MODEL ?? "ilmu-glm-5.3-flash",
        max_tokens: maxTokens,
        ...(system ? { system } : {}),
        messages,
      }),
    });
  } catch {
    return { ok: false, error: "network" };
  }
  if (!response.ok) return { ok: false, status: response.status, error: `service returned ${response.status}` };

  const data = (await response.json().catch(() => null)) as { content?: { type: string; text?: string }[] } | null;
  const raw = (data?.content ?? [])
    .filter((part) => part.type === "text")
    .map((part) => part.text ?? "")
    .join("")
    .trim();
  if (!raw) return { ok: false, error: "empty" };
  return { ok: true, text: raw };
}

/** The model may wrap its JSON in ``` fences or stray prose; pulls out the
 * first {...} block and parses it. Returns null when nothing parseable. */
export function parseIlmuJson(raw: string): unknown | null {
  const jsonStart = raw.indexOf("{");
  const jsonEnd = raw.lastIndexOf("}");
  if (jsonStart === -1 || jsonEnd <= jsonStart) return null;
  try {
    return JSON.parse(raw.slice(jsonStart, jsonEnd + 1));
  } catch {
    return null;
  }
}
