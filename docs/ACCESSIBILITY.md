# Accessibility

What is tested, on which viewports, and what is not yet tested. All axe
results below come from `tests/browser/journey.spec.ts`, which runs against
a live server in CI.

## Automated checks (axe-core, WCAG 2.1 AA)

- Every page state is checked with `@axe-core/playwright` using tags
  `wcag2a`, `wcag2aa`, `wcag21a`, `wcag21aa`, and the suite requires **zero
  violations** (`expectZeroAxeViolations`).
- **Desktop viewport 1280×800:** landing page plus all five role views —
  Candidate Asha, Recruiter Kite Works, Issuer Neem Labs, Reviewer Demo
  admin, Placement Group insights.
- **Mobile viewport 390×844:** landing page plus all five role views, and
  an explicit no-horizontal-overflow assertion
  (`document.documentElement.scrollWidth <= window.innerWidth`) on every
  role view.
- **Tablet viewport 768×1024:** landing page, candidate and recruiter
  views, with the same no-horizontal-overflow assertion and zero axe
  violations (added 30 Nov 2026).
- **Keyboard entry:** the desktop journey focuses "Try demo" with
  `keyboard.press("Enter")` and the mobile journey does the same; the demo
  opens without a pointer.
- Mobile role tabs wrap instead of overflowing (fixed 30 Nov 2026, commit
  `8fc60930`).

## What the checks cover in the journeys

- The full judge flow (verify original, CTC-only grant, revoke, changed
  copy extraction with ₹18,00,000 vs ₹12,00,000 and the ₹6,00,000
  difference) and the HR flow (issue offer, org approval, notifications,
  transparency, multi-subject appeals) both run in the browser with axe
  checks on the role views they touch.
- The account page (`/account`) uses labeled inputs (`Email address`,
  `Password`), `role="alert"`/`role="status"` live regions for auth
  messages, and a disabled state on the signup button until the password
  reaches 12 characters.

## Not yet tested (gaps, stated plainly)

- **Screen-reader walkthrough:** no manual NVDA/VoiceOver pass has been
  done; axe catches rule violations, not real usability.
- **Reduced-motion / high-contrast preferences:** not asserted in tests.
- The private product pages (real auth flows) have no axe coverage yet;
  only the demo and account signin form are covered.
