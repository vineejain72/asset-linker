import Anthropic from "@anthropic-ai/sdk";
import { Router } from "express";
import rateLimit from "express-rate-limit";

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

const PRIVATE_IP_PATTERNS = [
  /^127\./,
  /^10\./,
  /^172\.(1[6-9]|2\d|3[01])\./,
  /^192\.168\./,
  /^169\.254\./,
  /^::1$/,
  /^fc00:/i,
  /^fe80:/i,
  /^0\./,
  /^localhost$/i,
];

function isPrivateHostname(hostname: string): boolean {
  return PRIVATE_IP_PATTERNS.some((p) => p.test(hostname));
}

function validateFetchUrl(raw: string): { valid: false; reason: string } | { valid: true; url: URL } {
  let parsed: URL;
  try {
    parsed = new URL(raw);
  } catch {
    return { valid: false, reason: "Invalid URL." };
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return { valid: false, reason: "Only http and https URLs are allowed." };
  }
  const hostname = parsed.hostname.toLowerCase();
  if (isPrivateHostname(hostname)) {
    return { valid: false, reason: "That URL points to a private or internal address." };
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

  const validation = validateFetchUrl(url.trim());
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
      signal: AbortSignal.timeout(12000),
    });

    if (!response.ok) {
      res.status(400).json({
        error: `Could not fetch that URL (HTTP ${response.status}). Some sites like LinkedIn block automated access — try pasting the job description instead.`,
      });
      return;
    }

    html = await response.text();
  } catch {
    res.status(400).json({
      error:
        "Could not reach that URL. Check it's correct or paste the job description manually.",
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
