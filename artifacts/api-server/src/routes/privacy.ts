import { Router } from "express";

const router = Router();

const PRIVACY_HTML = `<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="UTF-8">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>Privacy Policy — AI Career Suite</title>
<style>
  body {
    background: #0d0d0d;
    color: #c8bca8;
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
    max-width: 720px;
    margin: 0 auto;
    padding: 48px 24px;
    line-height: 1.7;
    font-size: 16px;
  }
  h1, h2 { color: #e8d5a3; font-weight: 600; letter-spacing: -0.3px; }
  h1 { font-size: 28px; margin-bottom: 8px; }
  h2 { font-size: 18px; margin-top: 36px; margin-bottom: 12px; }
  a { color: #b8943c; }
  strong { color: #e8dcc8; }
  .effective { color: #6e6455; font-size: 13px; margin-bottom: 32px; }
  ul { padding-left: 22px; }
  li { margin-bottom: 6px; }
</style>
</head>
<body>
<h1>Privacy Policy — AI Career Suite</h1>
<p class="effective"><strong>Effective date:</strong> May 26, 2026</p>

<p>AI Career Suite ("we", "our", "the app") respects your privacy. This policy explains what data we collect, how we use it, and your rights.</p>

<h2>What we collect</h2>
<p>When you use AI Career Suite, the following information is processed:</p>
<ul>
  <li><strong>Resume content</strong> — text you paste or images you upload of your resume</li>
  <li><strong>Job descriptions</strong> — text or URLs you submit for analysis</li>
  <li><strong>Cover letter inputs</strong> — background details you provide</li>
  <li><strong>Usage data</strong> — how many analyses you've run (stored locally on your device only)</li>
  <li><strong>Subscription state</strong> — whether you have an active Pro subscription (managed by RevenueCat / Google Play)</li>
</ul>
<p>We do <strong>not</strong> collect your name, email, location, contacts, photos (other than the one resume image you choose to upload), or advertising identifiers.</p>

<h2>How we use it</h2>
<ul>
  <li><strong>Resume, cover letter, and job content</strong> is sent to Anthropic (Claude AI) solely to generate your analysis. It is processed in real time and is not stored on our servers after the response is returned.</li>
  <li><strong>Usage counters</strong> stay on your device only (in local app storage) to enforce the free-tier daily limit.</li>
  <li><strong>Subscription status</strong> is verified through Google Play and RevenueCat to determine your access level.</li>
</ul>

<h2>Third-party services</h2>
<ul>
  <li><strong>Anthropic (Claude)</strong> — processes your resume and job description text. <a href="https://www.anthropic.com/legal/privacy">Privacy policy</a></li>
  <li><strong>RevenueCat</strong> — manages your subscription state. <a href="https://www.revenuecat.com/privacy">Privacy policy</a></li>
  <li><strong>Google Play Billing</strong> — handles payment for Pro subscriptions. <a href="https://policies.google.com/privacy">Privacy policy</a></li>
</ul>

<h2>Data retention</h2>
<ul>
  <li>We do not maintain a database of user resumes, cover letters, or job descriptions.</li>
  <li>Your analysis content is held in memory only long enough to be processed and returned to you.</li>
  <li>Your analysis history is saved <strong>only on your device</strong> and can be cleared at any time by clearing the app's data or uninstalling.</li>
</ul>

<h2>Children</h2>
<p>AI Career Suite is not directed at children under 13. We do not knowingly collect data from children.</p>

<h2>Security</h2>
<p>All communication with our API is over HTTPS. Our API enforces rate limits, authentication, and validation to prevent abuse.</p>

<h2>Your rights</h2>
<p>Because we do not maintain user accounts or stored profiles, there is no personal data on our servers to access, modify, or delete. Uninstalling the app removes all locally stored data. For subscription cancellation, manage your Google Play subscription in the Play Store app.</p>

<h2>Changes to this policy</h2>
<p>We may update this policy from time to time. The effective date at the top will reflect the latest revision.</p>

<h2>Contact</h2>
<p>If you have questions about this privacy policy, contact us at: <strong>support@aicareersuite.app</strong></p>
</body>
</html>`;

router.get("/privacy", (_req, res) => {
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.send(PRIVACY_HTML);
});

export default router;
