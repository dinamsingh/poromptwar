# Accessibility

What is tested, on which viewports, and what is not yet tested. All axe
results below come from `tests/browser/journey.spec.ts`, which runs against
a live server in CI.

## Automated checks (axe-core, WCAG 2.1 AA)

- Every page state is checked with `@axe-core/playwright` using tags
  `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, and the suite requires **zero
  violations** (`expectZeroAxeViolations`).
- **Desktop viewport 1280×800:** landing page, all five role views (Candidate
  Asha, Recruiter Kite Works, Issuer Neem Labs, Reviewer Demo admin, Placement
  Group insights), public verification (`/verify`), and account (`/account`).
- **Mobile viewport 390×844:** landing page plus all five role views, and an
  explicit no-horizontal-overflow assertion (`scrollWidth <= innerWidth`) on
  every role view.
- **Tablet viewport 768×1024:** landing page, candidate and recruiter views,
  with the same no-horizontal-overflow assertion and zero axe violations.
- **Keyboard & assistive polish:** focus + `Enter` entry tested on desktop and
  mobile; sidebar uses semantic `<nav aria-label="Workspace navigation">` with
  `aria-current="page"`; role tabs carry `aria-pressed`; decorative Lucide
  icons use `aria-hidden="true"`; workspace notifications use an always-mounted
  `role="status"` polite live region; inline text/footer links keep
  underlines (`text-decoration: underline`) so color is never the sole cue
  (WCAG 1.4.1); interactive targets meet a `44px` minimum height; case reason
  textareas display inline `aria-invalid` validation errors.

## What the checks cover in the journeys

- The full judge flow (verify original, CTC-only grant, revoke, changed copy
  extraction with ₹18,00,000 vs ₹12,00,000 and the ₹6,00,000 difference) and
  the HR flow (issue offer, org approval, notifications, transparency,
  multi-subject appeals) both run in the browser with axe checks on the role
  views they touch.
- `/verify` supports anonymous zero-PII reference/digest checks and offline
  scam risk scanning; `/account` uses labeled inputs (`Email address`,
  `Password`), `role="alert"`/`role="status"` live regions, and disabled signup
  until passwords reach 12 characters.

## Not yet tested (gaps, stated plainly)

- **Screen-reader walkthrough:** no manual NVDA/VoiceOver pass has been
  performed; automated axe-core validates DOM semantics and WCAG rules, not
  manual screen-reader ergonomics.
- **Forced-colors / reduced-motion media queries:** styled in
  `src/app/globals.css`, not specifically asserted under emulated OS media
  preferences in Playwright.
- **Signed-in private workspace state:** `/account` sign-in/private panel is
  axe-verified unauthenticated; an end-to-end authenticated `/account` +
  `/api/private` Playwright/axe run remains open.
