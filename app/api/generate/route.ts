import { NextResponse } from "next/server";
import { OpenAI } from "openai";

export const runtime = "nodejs";

// Published on https://doylestownautoshop.com as of December 2026.
// Override with SHOP_PHONE. Labor rates are not defaulted: the old
// $204/hr vs $300/hr lines were not on the current site.
const DEFAULT_SHOP_PHONE = "267-279-9477";
const DEFAULT_MODEL = "gpt-6.2-sol";

type Draft = { title: string; content: string };

function json(body: Record<string, unknown>, status: number) {
  return NextResponse.json(body, { status });
}

function rateInstruction(): string {
  const shop = process.env.SHOP_LABOR_RATE?.trim() ?? "";
  const dealer = process.env.DEALER_LABOR_RATE?.trim() ?? "";
  if (shop && dealer) {
    return `State the shop labor rate as ${shop} and the dealer comparison rate as ${dealer}. Use those figures exactly. Do not invent any other prices or rates.`;
  }
  return "Do not state any specific dollar amount for labor rates, parts, or savings. The shop rate and the dealer comparison rate are not confirmed. Compare an independent Audi/Porsche specialist with a dealership only in qualitative terms, and emphasize written estimates and transparency.";
}

function wordpressPostsEndpoint(raw: string): string | null {
  let url: URL;
  try {
    url = new URL(raw.trim());
  } catch {
    return null;
  }
  if (url.protocol !== "https:" && url.protocol !== "http:") return null;
  const path = url.pathname.replace(/\/$/, "");
  if (path.includes("/wp-json/")) {
    return path.endsWith("/posts") ? `${url.origin}${path}` : `${url.origin}${path}/posts`;
  }
  return `${url.origin}/wp-json/wp/v2/posts`;
}

export async function POST(req: Request) {
  let topic = "";
  try {
    const body = await req.json();
    topic = typeof body?.topic === "string" ? body.topic : "";
  } catch {
    return json({ ok: false, error: "Request body must be JSON with a topic." }, 400);
  }

  topic = topic.replace(/[\u0000-\u001F]/g, " ").replace(/\s+/g, " ").trim().slice(0, 200);
  if (!topic) {
    return json({ ok: false, error: "Topic is required." }, 400);
  }

  const apiKey = process.env.OPENAI_API_KEY?.trim();
  if (!apiKey) {
    return json({ ok: false, error: "OPENAI_API_KEY is not set." }, 500);
  }

  const phone = process.env.SHOP_PHONE?.trim() || DEFAULT_SHOP_PHONE;
  const model = process.env.OPENAI_MODEL?.trim() || DEFAULT_MODEL;
  const title = `The Truth About ${topic} in Doylestown`;

  let blogContent = "";
  try {
    const openai = new OpenAI({ apiKey });
    const completion = await openai.chat.completions.create({
      model,
      messages: [
        {
          role: "system",
          content:
            "You are a master direct-response copywriter like Dan Kennedy and Gary Halbert. Write useful, specific, non-salesy blog posts for Audi and Porsche owners.",
        },
        {
          role: "user",
          content: `Write a compelling, non-salesy blog post about ${topic} for Audi and Porsche owners in Doylestown, PA.
Shop: Doylestown Auto Repair, an independent Audi and Porsche specialist at 241 Harvey Ave, Doylestown, PA.
${rateInstruction()}
Focus on transparency and what the owner should ask before approving the repair.
Call to action: Call ${phone}.
Format as HTML fragments (a heading, paragraphs, and a short list if useful). Do not wrap the post in a full html or body document. Do not invent statistics.`,
        },
      ],
    });
    blogContent = completion.choices[0]?.message?.content?.trim() ?? "";
  } catch (error) {
    const raw = error instanceof Error ? error.message : "OpenAI request failed.";
    const message = raw.split(apiKey).join("[redacted]");
    return json({ ok: false, error: `OpenAI request failed: ${message}` }, 502);
  }

  if (!blogContent) {
    return json({ ok: false, error: "OpenAI returned an empty draft." }, 502);
  }

  const draft: Draft = { title, content: blogContent };

  const wpUser = process.env.WORDPRESS_USERNAME?.trim() ?? "";
  const wpPass = process.env.WORDPRESS_APP_PASSWORD?.trim() ?? "";
  const wpUrl = process.env.WORDPRESS_URL?.trim() ?? "";
  const missing = [
    !wpUrl ? "WORDPRESS_URL" : "",
    !wpUser ? "WORDPRESS_USERNAME" : "",
    !wpPass ? "WORDPRESS_APP_PASSWORD" : "",
  ].filter(Boolean);

  if (missing.length > 0) {
    return json(
      {
        ok: false,
        error: `Draft was generated, but WordPress is not configured. Set ${missing.join(", ")}.`,
        missing,
        draft,
      },
      503
    );
  }

  const endpoint = wordpressPostsEndpoint(wpUrl);
  if (!endpoint) {
    return json(
      {
        ok: false,
        error: "WORDPRESS_URL is not a valid http(s) URL.",
        draft,
      },
      500
    );
  }

  const auth = Buffer.from(`${wpUser}:${wpPass}`, "utf8").toString("base64");
  let wpRes: Response;
  try {
    wpRes = await fetch(endpoint, {
      method: "POST",
      redirect: "manual",
      headers: {
        Authorization: `Basic ${auth}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        title,
        content: blogContent,
        status: "draft",
      }),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "request failed";
    return json(
      {
        ok: false,
        error: `Draft was generated, but WordPress could not be reached: ${message}`,
        draft,
      },
      502
    );
  }

  if (wpRes.status >= 300 && wpRes.status < 400) {
    return json(
      {
        ok: false,
        error: `Draft was generated, but WordPress redirected the request (HTTP ${wpRes.status}). The draft was not saved.`,
        draft,
      },
      502
    );
  }

  let wpBody: { id?: number; status?: string; link?: string; message?: string } = {};
  try {
    wpBody = await wpRes.json();
  } catch {
    wpBody = {};
  }

  if (!wpRes.ok || wpBody.status !== "draft" || typeof wpBody.id !== "number") {
    const detail = typeof wpBody.message === "string" ? ` ${wpBody.message}` : "";
    return json(
      {
        ok: false,
        error: `Draft was generated, but WordPress rejected it (HTTP ${wpRes.status}).${detail}`,
        draft,
      },
      502
    );
  }

  return json(
    {
      ok: true,
      message: "Content generated and saved as a draft in WordPress.",
      draft,
      wordpress: {
        id: wpBody.id,
        status: wpBody.status,
        link: wpBody.link ?? null,
      },
    },
    200
  );
}
