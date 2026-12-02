import "dotenv/config";
import express from "express";
import type { Request, Response } from "express";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";
import { GoogleGenAI, ThinkingLevel, Type } from "@google/genai";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

interface HeaderInput {
  id: string;
  name: string;
  description?: string;
}

interface ClassifyRequestBody {
  rawInput?: string;
  headers?: HeaderInput[];
  allowNewHeaders?: boolean;
}

interface ReclassifyItemInput {
  id: string;
  title: string;
  note?: string;
}

interface ReclassifyRequestBody {
  items?: ReclassifyItemInput[];
  headers?: HeaderInput[];
  allowNewHeaders?: boolean;
}

function getGenAIClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) {
    const err = new Error(
      "GEMINI_API_KEY is not configured. Please set it in Settings > Secrets."
    ) as Error & { statusCode?: number };
    err.statusCode = 500;
    throw err;
  }

  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        "User-Agent": "aistudio-build",
      },
    },
  });
}

function parseUpstreamMessage(rawMessage: string): string {
  const trimmed = rawMessage.trim();
  if (trimmed.startsWith("{")) {
    try {
      const parsed = JSON.parse(trimmed) as {
        error?: { message?: string };
        message?: string;
      };
      const inner = parsed?.error?.message || parsed?.message;
      if (typeof inner === "string" && inner.trim()) {
        return inner.trim();
      }
    } catch {
      // Keep original message if not valid JSON
    }
  }
  return trimmed;
}

function extractApiError(error: unknown): { status: number; message: string } {
  const errObj = error as {
    statusCode?: number;
    status?: number;
    message?: string;
  };
  const rawMessage = errObj?.message || "Unexpected classification error.";
  const cleanMessage = parseUpstreamMessage(rawMessage);
  const status = errObj?.statusCode || errObj?.status || 500;

  if (
    status === 403 ||
    rawMessage.includes("PERMISSION_DENIED") ||
    rawMessage.includes("API_KEY_INVALID") ||
    status === 400
  ) {
    return {
      status: status === 403 ? 403 : 400,
      message:
        "Gemini API authentication failed. Please verify GEMINI_API_KEY in your environment settings.",
    };
  }

  if (status === 429 || rawMessage.includes("RESOURCE_EXHAUSTED")) {
    return {
      status: 429,
      message:
        "Gemini API rate limit reached. Please wait a few seconds and try again.",
    };
  }

  if (status === 503 || rawMessage.includes("UNAVAILABLE")) {
    return {
      status: 503,
      message:
        "Gemini is experiencing a brief traffic spike right now. Please tap Retry in a few seconds.",
    };
  }

  return {
    status: status >= 400 && status < 600 ? status : 500,
    message: cleanMessage,
  };
}

function isTransientError(error: unknown): boolean {
  const errObj = error as {
    status?: number;
    statusCode?: number;
    message?: string;
  };
  const code = errObj?.status || errObj?.statusCode || 500;
  const msg = errObj?.message || "";
  return (
    code === 429 ||
    code === 500 ||
    code === 503 ||
    msg.includes("UNAVAILABLE") ||
    msg.includes("high demand")
  );
}

async function withModelFallback<T>(
  runForModel: (model: string, thinkingLevel: ThinkingLevel) => Promise<T>
): Promise<T> {
  const candidates: Array<{ model: string; thinkingLevel: ThinkingLevel }> = [
    { model: "gemini-3.1-flash-lite", thinkingLevel: ThinkingLevel.MINIMAL },
    { model: "gemini-4-hydrogen", thinkingLevel: ThinkingLevel.LOW },
  ];

  let lastError: unknown;
  for (let mIdx = 0; mIdx < candidates.length; mIdx++) {
    const candidate = candidates[mIdx];
    for (let attempt = 0; attempt < 2; attempt++) {
      try {
        return await runForModel(candidate.model, candidate.thinkingLevel);
      } catch (error) {
        lastError = error;
        if (!isTransientError(error)) {
          throw error;
        }
        if (attempt === 0) {
          await new Promise((resolve) => setTimeout(resolve, 600));
        }
      }
    }
  }
  throw lastError;
}

const app = express();
app.use(express.json({ limit: "1mb" }));

app.post("/api/classify", async (req: Request, res: Response) => {
  try {
    const body = (req.body || {}) as ClassifyRequestBody;
    const rawInput = typeof body.rawInput === "string" ? body.rawInput.trim() : "";
    const headers = Array.isArray(body.headers) ? body.headers : [];
    const allowNewHeaders = Boolean(body.allowNewHeaders);

    if (!rawInput) {
      res.status(400).json({ error: "Please enter at least one pending work item." });
      return;
    }

    if (rawInput.length > 8000) {
      res.status(400).json({
        error: "Input is too long. Please keep each batch under 8,000 characters.",
      });
      return;
    }

    if (headers.length === 0 && !allowNewHeaders) {
      res.status(400).json({
        error: "Add at least one work header or enable automatic header creation.",
      });
      return;
    }

    const ai = getGenAIClient();

    const headerContext =
      headers.length > 0
        ? headers
            .map((h) =>
              h.description?.trim()
                ? `- "${h.name}": ${h.description.trim()}`
                : `- "${h.name}"`
            )
            .join("\n")
        : "(No existing headers defined yet.)";

    const systemInstruction = `You are a precise work-triage and classification engine.
Your job is to take raw pending work entered by a user and classify each distinct task under the most appropriate Work Header.

Rules:
1. Split multi-item entries (newline-separated, bulleted, numbered, or comma/semicolon-separated unrelated tasks) into separate crisp, actionable tasks. Keep a single coherent task as one item even if it uses commas internally.
2. Clean up obvious typos or leading bullet markers ("- ", "* ", "1. ") while preserving all concrete details (names, project names, amounts, dates).
3. Header matching:
   - Prefer matching one of the existing Work Headers verbatim (exact spelling and casing).
   - ${
     allowNewHeaders
       ? "Only create a new header (isNewHeader: true) if the task clearly belongs to a distinct domain not covered by any existing header. Keep new header names concise (2-3 words, Title Case, e.g., 'Travel & Bookings', 'Legal & Compliance'). Provide a short 1-sentence newHeaderDescription."
       : "You MUST classify every task into one of the existing Work Headers listed below. Never invent a new header (isNewHeader must be false)."
   }
4. Infer priority:
   - "High" for urgent, blocking, overdue, production bug, tax/legal deadline, or today/ASAP cues.
   - "Medium" for standard upcoming work.
   - "Low" for nice-to-have, someday, or minor errands without urgency.
5. Extract dueHint only if a timeframe or deadline is mentioned (e.g. "Today", "By Friday", "End of Q4"), otherwise return "".
6. Put any secondary context that shouldn't clutter the title into note (short single sentence), otherwise return "".`;

    const prompt = `Existing Work Headers:
${headerContext}

Pending work entered by user:
"""
${rawInput}
"""`;

    const response = await withModelFallback((model, thinkingLevel) =>
      ai.models.generateContent({
        model,
        contents: prompt,
        config: {
          systemInstruction,
          thinkingConfig: { thinkingLevel },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              items: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    title: {
                      type: Type.STRING,
                      description: "Concise, actionable task title.",
                    },
                    headerName: {
                      type: Type.STRING,
                      description:
                        "Exact existing header name, or concise new header name if allowed.",
                    },
                    isNewHeader: {
                      type: Type.BOOLEAN,
                      description:
                        "True only when proposing a brand new header not in the existing list.",
                    },
                    newHeaderDescription: {
                      type: Type.STRING,
                      description:
                        "Short description of what belongs in the new header, or empty string.",
                    },
                    priority: {
                      type: Type.STRING,
                      description: "One of: High, Medium, Low",
                    },
                    dueHint: {
                      type: Type.STRING,
                      description:
                        "Extracted deadline/timeframe if mentioned, otherwise empty string.",
                    },
                    note: {
                      type: Type.STRING,
                      description:
                        "Optional brief supporting context, otherwise empty string.",
                    },
                  },
                  required: [
                    "title",
                    "headerName",
                    "isNewHeader",
                    "newHeaderDescription",
                    "priority",
                    "dueHint",
                    "note",
                  ],
                },
              },
            },
            required: ["items"],
          },
        },
      })
    );

    const jsonText = (response.text ?? "{}").trim();
    const parsed = JSON.parse(jsonText) as {
      items?: Array<{
        title?: string;
        headerName?: string;
        isNewHeader?: boolean;
        newHeaderDescription?: string;
        priority?: string;
        dueHint?: string;
        note?: string;
      }>;
    };

    const resolveHeaderMatch = (rawName: string, proposedNew: boolean) => {
      const candidate = rawName.trim();
      const lower = candidate.toLowerCase();
      const exact = headers.find((h) => h.name.trim().toLowerCase() === lower);
      if (exact) {
        return { headerName: exact.name, isNewHeader: false };
      }

      if (allowNewHeaders && proposedNew && candidate) {
        return { headerName: candidate, isNewHeader: true };
      }

      if (headers.length > 0) {
        const partial = headers.find(
          (h) =>
            h.name.trim().toLowerCase().includes(lower) ||
            lower.includes(h.name.trim().toLowerCase())
        );
        return {
          headerName: (partial ?? headers[0]).name,
          isNewHeader: false,
        };
      }

      return {
        headerName: candidate || "General",
        isNewHeader: true,
      };
    };

    const items = (parsed.items ?? [])
      .filter((item) => typeof item.title === "string" && item.title.trim().length > 0)
      .map((item) => {
        const normalizedPriority =
          item.priority === "High" || item.priority === "Low"
            ? item.priority
            : "Medium";

        const resolved = resolveHeaderMatch(
          item.headerName || "",
          Boolean(item.isNewHeader)
        );

        return {
          title: item.title!.trim(),
          headerName: resolved.headerName,
          isNewHeader: resolved.isNewHeader,
          newHeaderDescription: resolved.isNewHeader
            ? (item.newHeaderDescription || "").trim()
            : "",
          priority: normalizedPriority as "High" | "Medium" | "Low",
          dueHint: (item.dueHint || "").trim(),
          note: (item.note || "").trim(),
        };
      });

    res.json({ items });
  } catch (error) {
    const { status, message } = extractApiError(error);
    res.status(status).json({ error: message });
  }
});

app.post("/api/reclassify", async (req: Request, res: Response) => {
  try {
    const body = (req.body || {}) as ReclassifyRequestBody;
    const items = Array.isArray(body.items) ? body.items : [];
    const headers = Array.isArray(body.headers) ? body.headers : [];
    const allowNewHeaders = Boolean(body.allowNewHeaders);

    if (items.length === 0) {
      res.json({ assignments: [] });
      return;
    }

    if (headers.length === 0 && !allowNewHeaders) {
      res.status(400).json({
        error: "At least one work header is required to reclassify items.",
      });
      return;
    }

    const ai = getGenAIClient();

    const headerContext = headers
      .map((h) =>
        h.description?.trim()
          ? `- "${h.name}": ${h.description.trim()}`
          : `- "${h.name}"`
      )
      .join("\n");

    const itemsContext = items
      .map(
        (item) =>
          `- id="${item.id}" | title="${item.title}"${
            item.note ? ` | note="${item.note}"` : ""
          }`
      )
      .join("\n");

    const response = await withModelFallback((model, thinkingLevel) =>
      ai.models.generateContent({
        model,
        contents: `Work Headers:\n${headerContext}\n\nPending Work Items:\n${itemsContext}`,
        config: {
          systemInstruction: `Reclassify each pending work item ID to the best fitting Work Header.
${
  allowNewHeaders
    ? "Use existing headers whenever possible; only propose a new concise 2-3 word Title Case header when an item clearly does not fit any existing header."
    : "Assign every item strictly to one of the existing Work Headers verbatim (isNewHeader: false)."
}`,
          thinkingConfig: { thinkingLevel },
          responseMimeType: "application/json",
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              assignments: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    id: { type: Type.STRING },
                    headerName: { type: Type.STRING },
                    isNewHeader: { type: Type.BOOLEAN },
                    newHeaderDescription: { type: Type.STRING },
                  },
                  required: [
                    "id",
                    "headerName",
                    "isNewHeader",
                    "newHeaderDescription",
                  ],
                },
              },
            },
            required: ["assignments"],
          },
        },
      })
    );

    const parsed = JSON.parse((response.text ?? "{}").trim()) as {
      assignments?: Array<{
        id: string;
        headerName: string;
        isNewHeader: boolean;
        newHeaderDescription: string;
      }>;
    };

    res.json({ assignments: parsed.assignments ?? [] });
  } catch (error) {
    const { status, message } = extractApiError(error);
    res.status(status).json({ error: message });
  }
});

async function startServer() {
  const port = Number(process.env.PORT) || 3000;

  if (process.env.NODE_ENV === "production") {
    const distPath = path.resolve(__dirname, "dist");
    if (fs.existsSync(distPath)) {
      app.use(express.static(distPath));
      app.get("*", (_req: Request, res: Response) => {
        res.sendFile(path.join(distPath, "index.html"));
      });
    }
  } else {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  }

  app.listen(port, "0.0.0.0", () => {
    console.log(`WorkLedger server running on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
