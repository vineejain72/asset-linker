import Anthropic from "@anthropic-ai/sdk";
import { Router } from "express";
import rateLimit from "express-rate-limit";
import { promises as dns } from "dns";
import { isIP } from "net";

const anthropic = new Anthropic({
  apiKey: process.env.AI_INTEGRATIONS_ANTHROPIC_API_KEY ?? process.env.ANTHROPIC_API_KEY,
  ...(process.env.AI_INTEGRATIONS_ANTHROPIC_BASE_URL
    ? { baseURL: process.env.AI_INTEGRATIONS_ANTHROPIC_BASE_URL }
    : {}),
});

const router = Router();

const aiLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 10,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many requests. Please wait a minute and try again." },
});

const fetchJobLimiter = rateLimit({
  windowMs: 60 * 1000,
  max: 5,
  standardHeaders: true,
  legacyHeaders: false,
  message: { error: "Too many URL fetches. Please wait a minute and try again." },
});

const FETCH_JOB_BODY_LIMIT = 2 * 1024 * 1024;

function isPrivateIp(ip: string): boolean {
  const v4 = isIP(ip) === 4;
  const v6 = isIP(ip) === 6;

  if (v4) {
    const parts = ip.split(".").map(Number);
    if (parts[0] === 127) return true;
    if (parts[0] === 10) return true;
    if (parts[0] === 172 && parts[1] >= 16 && parts[1] <= 31) return true;
    if (parts[0] === 192 && parts[1] === 168) return true;
    if (parts[0] === 169 && parts[1] === 254) return true;
    if (parts[0] === 0) return true;
    if (parts[0] === 100 && parts[1] >= 64 && parts[1] <= 127) return true;
    return false;
  }

  if (v6) {
    const normalized = ip.toLowerCase();
    if (normalized === "::1") return true;
    if (normalized === "::") return true;
    if (normalized.startsWith("fc") || normalized.startsWith("fd")) return true;
    if (normalized.startsWith("fe80")) return true;
    if (normalized.startsWith("::ffff:")) {
      const mapped = normalized.slice(7);
      if (isIP(mapped) === 4) return isPrivateIp(mapped);
    }
    return false;
  }

  return true;
}

async function validateUrl(raw: string): Promise<{ valid: true; url: URL } | { valid: false; reason: string }> {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return { valid: false, reason: "Invalid URL format." };
  }

  if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
    return { valid: false, reason: "Only http and https URLs are supported." };
  }

  const hostname = parsed.hostname;

  if (isIP(hostname)) {
    if (isPrivateIp(hostname)) {
      return { valid: false, reason: "That URL is not reachable." };
    }
    return { valid: true, url: parsed };
  }

  let v4Addresses: string[] = [];
  let v6Addresses: string[] = [];

  try {
    v4Addresses = await dns.resolve4(hostname);
  } catch {
    // No A records
  }

  try {
    v6Addresses = await dns.resolve6(hostname);
  } catch {
    // No AAAA records
  }

  const allAddresses = [...v4Addresses, ...v6Addresses];

  if (allAddresses.length === 0) {
    return { valid: false, reason: "Could not resolve that hostname." };
  }

  for (const addr of allAddresses) {
    if (isPrivateIp(addr)) {
      return { valid: false, reason: "That URL is not reachable." };
    }
  }

  return { valid: true, url: parsed };
}

const SYSTEM_PROMPTS: Record<string, string> = {
  resume: `You are an elite resume consultant and career coach. The user will provide their resume (as text or an image) and a job description.
Analyze the resume against the job description and provide:
1. A match score (0-100%) with brief explanation
2. Top 3 strengths that align with the role
3. Top 3 gaps or weaknesses to address
4. 5 specific bullet point rewrites to better match the job (show before/after)
5. Keywords missing from the resume that the ATS will look for

Be direct, specific, and actionable. Format with clear sections using **bold headers**.`,

  coverLetter: `You are an expert cover letter writer. The user will provide their resume/background (as text or an image) and a job description.
Write a compelling, personalized cover letter that:
- Opens with a strong hook (not "I am applying for...")
- Connects 2-3 specific achievements from their background to the role's needs
- Shows genuine enthusiasm for the company/role
- Closes with a confident, specific call to action
- Is 3-4 paragraphs, under 350 words

Make it sound human, confident, and specific — not generic. Use [Company Name] and [Your Name] as placeholders.`,

  ats: `You are an ATS (Applicant Tracking System) optimization expert. The user will provide their resume (as text or an image) and a job description.
Perform a full ATS audit and provide:
1. ATS Compatibility Score (0-100%)
2. Keyword match analysis — list keywords FROM the job description found vs missing in the resume
3. Format issues that hurt ATS parsing (tables, columns, headers, fonts, etc.)
4. Section structure check (does it have: Contact, Summary, Experience, Skills, Education?)
5. Top 5 immediate fixes ranked by impact

Be specific. Show exact keywords. Format clearly with **bold headers** and bullet points.`,
};

const VALID_MIME_TYPES = ["image/jpeg", "image/png", "image/gif", "image/webp"] as const;
type ValidMimeType = typeof VALID_MIME_TYPES[number];

router.post("/career/fetch-job", fetchJobLimiter, async (req, res) => {
  const { url } = req.body as { url?: string };

  if (!url?.trim()) {
    res.status(400).json({ error: "Missing url" });
    return;
  }

  const validation = await validateUrl(url.trim());
  if (!validation.valid) {
    res.status(400).json({ error: validation.reason });
    return;
  }

  let html: string;
  try {
    const response = await fetch(validation.url.toString(), {
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
      },
      redirect: "manual",
      signal: AbortSignal.timeout(12000),
    });

    if (response.status >= 300 && response.status < 400) {
      res.status(400).json({
        error: "Could not fetch that URL. Some sites like LinkedIn block automated access — try pasting the job description instead.",
      });
      return;
    }

    if (!response.ok) {
      res.status(400).json({
        error: "Could not fetch that URL. Some sites like LinkedIn block automated access — try pasting the job description instead.",
      });
      return;
    }

    const contentType = response.headers.get("content-type") ?? "";
    if (
      !contentType.includes("text/html") &&
      !contentType.includes("text/plain") &&
      !contentType.includes("application/xhtml+xml") &&
      !contentType.includes("application/xml")
    ) {
      res.status(400).json({
        error: "That URL does not appear to be a job posting page. Try pasting the job description instead.",
      });
      return;
    }

    const contentLength = Number(response.headers.get("content-length") ?? 0);
    if (contentLength > FETCH_JOB_BODY_LIMIT) {
      res.status(400).json({
        error: "That page is too large to process. Try pasting the job description instead.",
      });
      return;
    }

    const reader = response.body?.getReader();
    if (!reader) {
      res.status(400).json({ error: "Could not read page content. Try pasting the job description instead." });
      return;
    }

    const chunks: Uint8Array[] = [];
    let totalBytes = 0;
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      totalBytes += value.byteLength;
      if (totalBytes > FETCH_JOB_BODY_LIMIT) {
        reader.cancel().catch(() => {});
        res.status(400).json({
          error: "That page is too large to process. Try pasting the job description instead.",
        });
        return;
      }
      chunks.push(value);
    }

    html = Buffer.concat(chunks).toString("utf-8");
  } catch {
    res.status(400).json({
      error: "Could not reach that URL. Check it's correct or paste the job description manually.",
    });
    return;
  }

  const text = html
    .replace(/<script\b[^<]*(?:(?!<\/script>)<[^<]*)*<\/script>/gi, " ")
    .replace(/<style\b[^<]*(?:(?!<\/style>)<[^<]*)*<\/style>/gi, " ")
    .replace(/<!--[\s\S]*?-->/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 14000);

  if (text.length < 150) {
    res.status(400).json({
      error:
        "Couldn't extract text from that page — it may require login or JavaScript rendering. Please paste the job description manually.",
    });
    return;
  }

  const message = await anthropic.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 2048,
    messages: [
      {
        role: "user",
        content: `Extract the job posting from this web page content. Return ONLY the job information in clean plain text with these sections (if present): Job Title, Company, Location, and the full Job Description including responsibilities, qualifications, and any other relevant details. Omit navigation menus, ads, footers, cookie notices, and anything unrelated to the job itself.\n\nPage content:\n${text}`,
      },
    ],
  });

  const jobDescription = message.content
    .filter((b) => b.type === "text")
    .map((b) => (b.type === "text" ? b.text : ""))
    .join("");

  res.json({ jobDescription });
});

router.post("/career/analyze", aiLimiter, async (req, res) => {
  const { mode, resumeText, resumeImageBase64, resumeImageMimeType, jobDesc } =
    req.body as {
      mode?: string;
      resumeText?: string;
      resumeImageBase64?: string;
      resumeImageMimeType?: string;
      jobDesc?: string;
    };

  if (!mode || !jobDesc) {
    res.status(400).json({ error: "Missing required fields: mode, jobDesc" });
    return;
  }

  if (!["resume", "coverLetter", "ats"].includes(mode)) {
    res.status(400).json({ error: "Invalid mode. Must be: resume, coverLetter, or ats" });
    return;
  }

  const hasText = !!resumeText?.trim();
  const hasImage = !!resumeImageBase64 && !!resumeImageMimeType;

  if (!hasText && !hasImage) {
    res.status(400).json({
      error:
        "Provide either resumeText or a resume image (resumeImageBase64 + resumeImageMimeType)",
    });
    return;
  }

  const resumeLabel = mode === "coverLetter" ? "MY BACKGROUND / RESUME" : "MY RESUME";

  const userContent: Anthropic.MessageParam["content"] = [];

  if (hasImage) {
    const mimeType: ValidMimeType = VALID_MIME_TYPES.includes(
      resumeImageMimeType as ValidMimeType
    )
      ? (resumeImageMimeType as ValidMimeType)
      : "image/jpeg";

    userContent.push({
      type: "image",
      source: {
        type: "base64",
        media_type: mimeType,
        data: resumeImageBase64!,
      },
    });
  }

  if (hasText) {
    userContent.push({
      type: "text",
      text: `${resumeLabel}:\n${resumeText}`,
    });
  }

  userContent.push({
    type: "text",
    text: `JOB DESCRIPTION:\n${jobDesc}`,
  });

  const message = await anthropic.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 8192,
    system: SYSTEM_PROMPTS[mode],
    messages: [{ role: "user", content: userContent }],
  });

  const content = message.content
    .filter((b) => b.type === "text")
    .map((b) => (b.type === "text" ? b.text : ""))
    .join("");

  res.json({ content });
});

export default router;
