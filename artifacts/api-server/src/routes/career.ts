import Anthropic from "@anthropic-ai/sdk";
import { Router } from "express";

const anthropic = new Anthropic({
  apiKey: process.env.AI_INTEGRATIONS_ANTHROPIC_API_KEY ?? process.env.ANTHROPIC_API_KEY,
  ...(process.env.AI_INTEGRATIONS_ANTHROPIC_BASE_URL
    ? { baseURL: process.env.AI_INTEGRATIONS_ANTHROPIC_BASE_URL }
    : {}),
});

const router = Router();

const SYSTEM_PROMPTS: Record<string, string> = {
  resume: `You are an elite resume consultant and career coach. The user will paste their resume and a job description.
Analyze the resume against the job description and provide:
1. A match score (0-100%) with brief explanation
2. Top 3 strengths that align with the role
3. Top 3 gaps or weaknesses to address
4. 5 specific bullet point rewrites to better match the job (show before/after)
5. Keywords missing from the resume that the ATS will look for

Be direct, specific, and actionable. Format with clear sections using **bold headers**.`,

  coverLetter: `You are an expert cover letter writer. The user will paste their resume/background and a job description.
Write a compelling, personalized cover letter that:
- Opens with a strong hook (not "I am applying for...")
- Connects 2-3 specific achievements from their background to the role's needs
- Shows genuine enthusiasm for the company/role
- Closes with a confident, specific call to action
- Is 3-4 paragraphs, under 350 words

Make it sound human, confident, and specific — not generic. Use [Company Name] and [Your Name] as placeholders.`,

  ats: `You are an ATS (Applicant Tracking System) optimization expert. The user will paste their resume and a job description.
Perform a full ATS audit and provide:
1. ATS Compatibility Score (0-100%)
2. Keyword match analysis — list keywords FROM the job description found vs missing in the resume
3. Format issues that hurt ATS parsing (tables, columns, headers, fonts, etc.)
4. Section structure check (does it have: Contact, Summary, Experience, Skills, Education?)
5. Top 5 immediate fixes ranked by impact

Be specific. Show exact keywords. Format clearly with **bold headers** and bullet points.`,
};

router.post("/career/extract-text", async (req, res) => {
  const { imageBase64, mimeType } = req.body as {
    imageBase64?: string;
    mimeType?: string;
  };

  if (!imageBase64 || !mimeType) {
    res.status(400).json({ error: "Missing imageBase64 or mimeType" });
    return;
  }

  const validTypes = ["image/jpeg", "image/png", "image/gif", "image/webp"];
  const resolvedType = validTypes.includes(mimeType) ? mimeType : "image/jpeg";

  const message = await anthropic.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 8192,
    messages: [
      {
        role: "user",
        content: [
          {
            type: "image",
            source: {
              type: "base64",
              media_type: resolvedType as "image/jpeg" | "image/png" | "image/gif" | "image/webp",
              data: imageBase64,
            },
          },
          {
            type: "text",
            text: "Extract all text from this resume image exactly as it appears. Include every section, bullet point, date, name, contact info, and all content. Preserve line breaks and structure. Return only the extracted text with no commentary or explanation.",
          },
        ],
      },
    ],
  });

  const text = message.content
    .filter((b) => b.type === "text")
    .map((b) => (b.type === "text" ? b.text : ""))
    .join("");

  res.json({ text });
});

router.post("/career/analyze", async (req, res) => {
  const { mode, resumeText, jobDesc } = req.body as {
    mode?: string;
    resumeText?: string;
    jobDesc?: string;
  };

  if (!mode || !resumeText || !jobDesc) {
    res.status(400).json({ error: "Missing required fields: mode, resumeText, jobDesc" });
    return;
  }

  if (!["resume", "coverLetter", "ats"].includes(mode)) {
    res.status(400).json({ error: "Invalid mode. Must be: resume, coverLetter, or ats" });
    return;
  }

  const userMessage =
    mode === "coverLetter"
      ? `MY BACKGROUND / RESUME:\n${resumeText}\n\nJOB DESCRIPTION:\n${jobDesc}`
      : `MY RESUME:\n${resumeText}\n\nJOB DESCRIPTION:\n${jobDesc}`;

  const message = await anthropic.messages.create({
    model: "claude-sonnet-4-6",
    max_tokens: 8192,
    system: SYSTEM_PROMPTS[mode],
    messages: [{ role: "user", content: userMessage }],
  });

  const content = message.content
    .filter((b) => b.type === "text")
    .map((b) => (b.type === "text" ? b.text : ""))
    .join("");

  res.json({ content });
});

export default router;
