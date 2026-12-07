# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Workflow requirements

Update CLAUDE.md before every git commit.

## Project Overview

This is CompRank Landing - a Next.js 16 landing page for a French competition management platform. The site showcases features for organizing sporting competitions, managing athlete registrations, live leaderboards, and event planning.

## Development Commands

- **Development server**: `bun run dev`
- **Production build**: `bun run build`
- **Start production server**: `bun run start`
- **Linting**: `bun run lint`

## Architecture

### Framework Stack

- **Next.js 16** (16.4) with React 19.3 and React Compiler enabled
- **TypeScript** with strict configuration
- **Tailwind CSS** with custom design system and animations
- **Framer Motion** for page animations
- **Radix UI** components for accessible UI elements

### Design System

The project uses a comprehensive design system built on Tailwind CSS with:

- Custom color palette with primary orange (#FFAD4A) and accent blue colors
- Dark theme with custom color scales (dark-50 to dark-900)
- Animation utilities via tailwindcss-animate, tailwindcss-motion, and tailwindcss-intersect
- Glass morphism effects and custom shadows

### Component Structure

- **Layout**: `app/layout.tsx` provides root layout with Header and Footer
- **Pages**: App Router structure with main page at `app/page.tsx`
- **Components**: Organized in `/components` with UI components in `/components/ui`
- **Utilities**: Shared utilities in `/lib/utils.ts` (primarily for className merging)

### Key Features

The landing page showcases:

- Modern hero section with animated gradients and call-to-action
- Interactive live leaderboard demonstration with real-time updates
- Offline-capable judge app and Scorecard workflow, with App Store and Google Play badges
- On-site "Le jour J" services: Régie live + TV live for FUNCTIONAL and RFID timing for HYROX
- Pricing page `/tarifs`: 0 € for the organizer, 4 % + 0,50 € athlete service fee per registration
- Advanced competition planning and scheduling features
- Registration management with intelligent waitlist functionality
- Real-time scoring system with progress tracking
- Comprehensive athlete feedback collection and analytics
- Professional FAQ section with modern accordion design

### Recent Design Updates (2024)

The homepage has been fully redesigned with:

- **Modern Visual Design**: Clean, professional layout with gradient backgrounds and glassmorphism effects
- **Component Architecture**: Modular sections using Radix UI components (Card, Badge, Accordion)
- **Enhanced UX**: Improved typography hierarchy, better spacing, and smooth animations
- **Interactive Elements**: Hover effects, animated badges, and dynamic leaderboard showcase
- **Responsive Design**: Mobile-first approach with optimized layouts across all breakpoints
- **Performance Optimizations**: Efficient component structure with proper React patterns

### Styling Approach

- Uses CSS custom properties for consistent theming
- Extensive use of Tailwind utilities with custom classes like `.btn-primary`, `.card`, `.glass`
- Responsive design with mobile-first approach
- Custom animations and transitions throughout

### Analytics

- **Meta Pixel** (`components/meta-pixel.tsx`), rendered from the root layout. Loads via `next/script` with `afterInteractive`.
- Only fires when `NODE_ENV === "production"`, so local dev traffic never reaches Meta.
- Tracks `PageView` on hard page loads only — client-side route changes are not tracked (only `/` and `/terms` exist, and `/terms` has no campaign value).
- Tracks `Lead` (defensive `window.fbq` call, production only) when the lead dialog form is submitted successfully. Honeypot submissions are excluded client-side (`isHoneypotFilled` on the submitted input), and the event only fires on an explicit `{ success: true }` payload — a network failure leaves the next-safe-action hook result empty, which it otherwise reports as success.
- **No consent gate yet.** The pixel drops cookies unconditionally, which is not GDPR/CNIL-compliant. A cookie banner is planned as separate work; the pixel is isolated in its own component so the gate can wrap it without touching the layout.

### Security Headers

- `next.config.ts` `headers()` sends Content-Security-Policy, `X-Frame-Options: DENY`, `X-Content-Type-Options: nosniff`, `Referrer-Policy: strict-origin-when-cross-origin` and a restrictive `Permissions-Policy` on every route.
- The CSP keeps `'unsafe-inline'` on `script-src` on purpose: Next inlines its RSC payload and the Meta Pixel is an inline script. Nonces would force every page to render dynamically and drop static prerendering.
- **Any new third-party script, image, font or iframe origin must be added to the CSP**, otherwise the browser blocks it silently. Current allowances: `connect.facebook.net` (script/connect) and `www.facebook.com` (img/connect) for the pixel; `vercel.live` and friends only when `VERCEL_ENV === "preview"` (Vercel toolbar); `'unsafe-eval'` only in development.

### Accessibility

- `app/layout.tsx` renders a visually hidden "Aller au contenu principal" skip link as the first focusable element. It targets `#contenu`, so **every page's `<main>` must carry `id="contenu"`**.

### Crawler and AI Agent Discovery

- **`app/robots.txt/route.ts`** — plain route handler, not Next's `MetadataRoute.Robots` metadata file (which has no escape hatch for custom directives). Serves the standard `Allow` / `Sitemap` / `Host` lines plus a `Content-Signal` directive (https://contentsignals.org/).
- Declared stance is `search=yes, ai-input=yes, ai-train=no`: assistants may index the site and cite it when answering, but the content is reserved for model training. Indexing and RAG are how organizers find us, so blocking them would be self-defeating. Content Signals are declaratory — no enforcement mechanism, untested legal weight.
- **`app/llms.txt/route.ts`** — `/llms.txt` summary per https://llmstxt.org/, in French, for assistants that recommend tools. Deliberately duplicates page copy: **update it when the feature list or pages change**, it will not drift on its own.
- Both are `export const dynamic = "force-static"` (route handlers are dynamic by default in Next 15+) and interpolate `SITE_URL` / `APP_URL` from `lib/site.ts`.
- Deliberately **not** implemented, despite agent-readiness checklists asking for them: API catalog (RFC 9727), OAuth/OIDC discovery, OAuth Protected Resource metadata, auth.md, MCP Server Card, agent-skills index, DNS-AID records, WebMCP. This repo is a 4-page marketing site with no public API, no auth server, and no agent-facing surface — all of those would advertise endpoints that do not exist. WebMCP in particular would expose the lead form to automated submissions.

### Lead Capture (CTA form)

- All "Démarrer / Démarrer gratuitement" and "Parler de votre jour J" CTAs open the same lead-capture modal instead of linking to `app.comprank.fr`. Direct access to the app goes through `AppLink` (below) and a discreet link on the modal's success screen.
- **`components/app-link.tsx`** — `AppLink`, the only direct CTA to `app.comprank.fr`. Deliberately a text link with an `ArrowUpRight` icon, never a button, so it stays visually distinct from the form CTAs. Rendered in the header (desktop: "Ouvrir l’app" next to "Démarrer"; mobile menu: row under the CTA), under the hero buttons, in the homepage bottom CTA and in the competition-landing closing block, each with an "Envie d’explorer par vous-même ?" lead-in. Opens in a new tab (`target="_blank"` + `rel="noopener noreferrer"`), like the store badges, so the landing stays open. Fires `fbq("trackCustom", "AppLinkClick", { placement })` in production; custom event on purpose (same reasoning as `AppBadgeClick`) so Meta keeps optimising on `Lead`.
- **`components/lead-button.tsx`** — standard controlled trigger used by the hero, homepage CTAs and competition landings. Keeping the button and its `LeadDialog` in one client boundary avoids Radix trigger-ID hydration mismatches when several dialogs occur on one page; it exposes `aria-haspopup="dialog"` and `aria-expanded`. The header keeps its own controlled instance because its mobile trigger unmounts when the menu closes.
- **`components/lead-dialog.tsx`** — client component. Two usage modes: wrap the trigger as children (`DialogTrigger asChild`), or controlled via `open`/`onOpenChange` (used by the header so the dialog survives the mobile menu unmounting). Fields: first/last name, email, optional phone, two required segmented-pill radio groups (profile; timeline: 3-months/6-12-months/considering/no) with no default selection, plus an off-screen honeypot (`website`). A `context` prop (`general` by default, `backyard`) picks the profiles offered, the title and the timeline question — see `LEAD_CONTEXTS` below. Form state resets on reopen — during render on the closed→open transition, not in an effect (`react-hooks/set-state-in-effect` flags that); `useAction` stays in the always-mounted component because its callbacks run in an effect, so the Lead pixel still fires if the dialog closes mid-submit. Visible inputs carry `maxLength` mirroring `LEAD_MAX_LENGTHS` (the phone field has no error UI, so the browser cap is what prevents a silent dead submit); the honeypot has no `maxLength` so bots can still fill it. Network/execution failures (empty hook result) show the same generic error via a local `failed` flag.
- **Mobile layout of the lead dialog.** `DialogContent` takes an opt-in `mobileSheet` prop (only the lead dialog uses it): below `sm` it is a bottom sheet (`max-h-[92dvh]`, safe-area padding, 44 px close button), from `sm` up the usual centred modal. The form splits into a scrolling body and a fixed footer holding the error message and the submit button, so "Être recontacté" stays visible without scrolling. Inputs are 44 px tall on mobile (16 px text, so iOS does not zoom on focus), pills are `min-h-11`, and fields carry `inputMode` / `autoCapitalize` / `enterKeyHint`. Enter on a text field moves to the next field instead of submitting (phone closes the keyboard); a failed validation scrolls to and focuses the first invalid field. On touch screens (`pointer: coarse`) the first field is not autofocused on open, so the keyboard does not cover the sheet. `app/layout.tsx` exports `viewport` with `interactiveWidget: "resizes-content"` so Android Chrome keeps the sheet above the keyboard (iOS ignores it). Browser test: `node tests/lead-form-mobile.browser.mjs` (same `PLAYWRIGHT_MODULE` / `CHROMIUM_PATH` / `TEST_BASE_URL` env as the navigation browser test). It also covers the Backyard form on iPhone 13 and iPhone SE (320 px, where the organizer pill wraps — pills are `text-left` for that) and the header CTA on `/competition-backyard`. Its only submission fills the honeypot, so the server returns the fake success without calling Resend: it proves the round trip without sending an email.
- **`lib/lead-schema.ts`** — shared zod schema (client + server), French error messages, pill option lists, and label helpers for the email body. `PROFILE_OPTIONS` lists every profile (coach, box-owner, race-organizer « Organisateur de course / association », other); `LEAD_CONTEXTS` says which ones each audience sees and in what order: `general` = Coach / Propriétaire de box / Autre (unchanged), `backyard` = Organisateur de course / association / Autre, with title « Parlons de votre Backyard » and question « Vous organisez une Backyard ? ». The schema accepts every profile in every context and carries `context` (defaults to `general`). `/competition-backyard` passes `leadContext="backyard"` to `CompetitionLanding` (hero + closing CTAs), and the header picks `backyard` from the pathname on that page. The general form deliberately does not offer the race organizer profile. Unit test: `bun test tests/lead-schema.test.ts`. Exports `LEAD_MAX_LENGTHS` (max bounds on all string fields, enforced in the schema with French messages — including the honeypot, whose only cap is the schema since its input has no `maxLength` — and mirrored as input `maxLength` on visible fields) and `isHoneypotFilled` (single definition of what counts as a bot submission, used by both the server action and the Lead pixel gate).
- **`app/actions/lead.ts`** — `next-safe-action` server action (client in `lib/safe-action.ts`). Honeypot filled → fake success, no email; the response is intentionally byte-identical to a real success so bots can't detect the trap (the client filters the Lead event from its own copy of the input instead). Otherwise sends a plain-text email via the Resend SDK: from `CompRank <contact@transactional.comprank.fr>`, to `contact@comprank.fr`, `replyTo` = lead's email, subject `Nouveau lead : {First} {Last} ({Profile})`. The timeline line of the body follows the context (`Organise une compétition` / `Organise une Backyard`), so Backyard leads are identifiable even when they pick « Autre ». The Lead pixel event is unchanged (no context parameter). Missing `RESEND_API_KEY` or send failure → throws; the client shows a generic French error with a mailto fallback (never fakes success).
- **`RESEND_API_KEY`** is required in production (Vercel env) — see `.env.example`. No rate limiting yet; the honeypot is the only spam protection (known limitation, acceptable for current traffic).

### App, Scorecard and On-site Services (issue #14)

Historical issue #14 introduced App juge + Scorecard, Régie live + TV live, and RFID timing for HYROX. The organizer-first section below supersedes that homepage ordering. The latter two remain separate optional on-site services; only the registration module is described as without cost to the organizer.

- **`components/phone-shell.tsx`** — reusable phone chassis (extracted from `JudgeScoringMockup`), takes any screen as children.
- **`components/phone-screens.tsx`** — screens sized for `PhoneShell`. `PhoneJudgeOfflineScreen` is rendered as decorative proof in the App juge section; `PhoneLeaderboardScreen` remains available but is not rendered.
- **`components/app-judge-section.tsx`** — production App juge + Scorecard section. It explains the offline queue, keeps the web interface as the no-installation fallback, and is the page's only store-badge location.
- **`components/day-of-event.tsx`** — production homepage section with separate Régie live + TV live and RFID timing panels, plus compact format-specific blocks used by both competition landings. Visual mockups are decorative (`aria-hidden`); the adjacent prose carries the same facts for assistive technology.
- **`components/store-badges.tsx`** — App Store + Google Play badges (`public/badges/`), App Store left, equal visible heights, no CSS effects, `fbq("trackCustom", "AppBadgeClick", { platform })` in production. Links come from `IOS_APP_URL` / `ANDROID_APP_URL` in `lib/site.ts`; both point to the published store listings.
- `components/hero.tsx` now wraps the animated leaderboard in a `LeaderboardCard` component (same markup as before, just named) so the proof can be swapped or re-framed without rewriting the hero.
- `components/competition-landing.tsx` accepts an optional `dayOfEventOffer` slot after the feature grid. CrossFit renders the Régie live + TV live offer; HYROX renders the RFID timing offer. Both use the existing lead form with no extra field.
- The header and footer expose a single "Le jour J" link to `/#offre`. The homepage FAQ documents offline Régie behavior and RFID timing. `/llms.txt`, `SITE_DESCRIPTION` and the homepage JSON-LD feature list mirror the new offer.

### Content and Localization

- All content is in French, targeting French-speaking competition organizers
- Focuses on CrossFit, functional fitness, weightlifting, and similar sports
- The external application lives at `https://app.comprank.fr` (`APP_URL` in `lib/site.ts`); CTAs no longer link to it directly (see Lead Capture)

## File Organization

```
app/                 # Next.js App Router pages
├── layout.tsx       # Root layout with fonts and providers
├── page.tsx         # Main landing page with all sections
├── sitemap.ts       # Generated sitemap.xml
├── robots.txt/      # Route handler: robots.txt + Content-Signal
├── llms.txt/        # Route handler: /llms.txt site summary for AI agents
├── tarifs/page.tsx  # Pricing page (validated amounts, examples table)
└── terms/page.tsx   # Terms of service page

components/          # React components
├── ui/             # Reusable UI components (Radix + custom)
├── hero.tsx        # Hero section component (exports Athlete, RankChangeIndicator)
├── app-judge-section.tsx # App juge + Scorecard homepage narrative
├── day-of-event.tsx # Homepage and landing blocks for on-site services
├── lead-button.tsx # Controlled lead-dialog trigger used outside the header
├── lead-dialog.tsx # Lead form (bottom sheet on mobile, modal from sm)
├── app-link.tsx    # Direct text link to app.comprank.fr, distinct from form CTAs
├── phone-shell.tsx # Phone chassis for app mockups
├── phone-screens.tsx # Screens for PhoneShell
├── store-badges.tsx # App Store / Google Play badges
├── pricing-parts.tsx # CheckItem / FaqItem used by /tarifs
├── header.tsx      # Site header/navigation
├── footer.tsx      # Site footer
└── ...             # Other page sections

lib/
└── utils.ts        # Utility functions (className merging)

public/             # Static assets
├── hero.webp       # Hero background image
├── badges/         # Official store badges (FR)
└── box/            # Box logo images
```

## Approved registration case study

- `components/remes-classics-case-study.tsx` renders the approved REMES CLASSICS 2026 case on the homepage after the feature grid and on the CrossFit landing through the optional `customerStory` slot. HYROX does not inherit it.
- Facts approved by Nicolas: 60 athletes, 20 teams of three, all teams registered on CompRank, previously Excel. Feedback is paraphrased and attributed to the CompRank team; no quotation, ratings, quantified gains or on-site service claim. No client image/logo used.
- The event link is secondary proof, not an athlete-registration CTA. No tracking or SEO metadata changes.
- Regression test against a running server: `node --test tests/remes-classics.test.mjs` (default localhost:3123, override with `TEST_BASE_URL`).

## Organizer-first content and heats guide

- Homepage and CrossFit/HYROX landings lead with registrations, then planning and results. The homepage renders the feature grid and approved REMES case before format and terrain sections. Lead dialogs and existing tracking implementations are unchanged.
- Approved cost wording: **Le module d’inscription est sans coût pour l’organisateur.** Keep this exact sentence wherever it appears (tests depend on it). Pricing facts are now validated by Nicolas — see "Pricing page (/tarifs)" below — and are the only amounts, payers and conditions that may be stated. Do not claim athletes pay nothing on a free event (only "aucune commission"). Terrain services are separate, optional and on request; no TV customer proof or reliability guarantee may be invented.
- `/competition-backyard` covers approved registration, lap starts/passages, retirements/timeouts, results, RFID/manual and offline functionality. Do not add automatic elimination rules, universal format compatibility or official affiliation/certification.
- `/guides/planning-heats-competition-crossfit` includes an operational method, a labelled illustrative table, `HeatsPlanner` from `components/heats-planner.tsx`, and `/downloads/modele-planning-heats.csv`. No XLSX download is promised. Defaults: 20 teams, 6 lanes, 12-minute cap, 3-minute transition, 09:00 start, zero pause before the first block. Four heats end at 09:57 (57 minutes), with 2 teams in the last heat. There is no trailing transition. Blocks run sequentially; pauses before blocks are separate from within-block transitions. Rest, judges, shared equipment and multiple areas need organizer review.
- New pages use self canonicals, visible and JSON-LD breadcrumbs, sitemap entries, llms.txt summaries and header/footer crosslinks. Existing canonicals remain unchanged. Mobile navigation stays active below `xl` and scrolls within the viewport.
- No unapproved customer photos/logos or invented testimonials. The original `HeroVideo` is retained; the introductory registration example banner was removed at Nicolas's request. Do not remove existing visual assets as part of SEO copy changes without explicit approval. Terrain panels use text rather than mock result screens. Existing illustrative leaderboard/planner displays are labelled as fictitious; the REMES case remains factual.
- Header groups CrossFit, HYROX and Backyard in `CompetitionNavigation`, using one data array for desktop/mobile. `NavigationDisclosure` keeps closed links in server HTML, supports Tab/Escape, outside click and focus-leave dismissal. Local CSS adapts free Arc Popover styling; source, MIT license and rationale are in `docs/arc-navigation.md`. No new application dependency. Tests: `bun test tests/competition-navigation.test.tsx`, HTTP `node --test tests/navigation.test.mjs`, browser `node tests/navigation.browser.mjs` with `PLAYWRIGHT_MODULE` and `CHROMIUM_PATH` pointing to test tooling. Use a local production server for interaction checks; test requests to analytics are blocked.
- HTTP regression tests (running server at port 3123): `node --test tests/seo-content.test.mjs tests/remes-classics.test.mjs tests/navigation.test.mjs`. Override `TEST_BASE_URL` as needed. Start dev with `bun run dev --port 3123` (bun lives at `/opt/data/bin/bun` on some machines, `/opt/homebrew/bin/bun` on others), or prefer `bun run start --port 3123` after a build. The content suite checks routes, qualified cost wording, canonicals, breadcrumbs, guide example, calculator inputs, the /tarifs page and discovery links.
- Checks: `node_modules/.bin/eslint . --ignore-pattern '.claude/**'` (old agent worktrees under `.claude/worktrees/` hold stale copies that report errors) and `bun run build`. If the build's type check fails on `.next/dev/types` referencing a deleted route, delete the generated `.next/dev` folder. Baseline lint has two warnings (TanStack table / anonymous Tailwind export). Planner tests and downloadable artifacts have separate owners during parallel work; do not overwrite their files.

## Pricing page (/tarifs)

- Validated pricing facts (Nicolas), the only source of truth for amounts: the organizer sets the registration price and CompRank charges the organizer nothing. The athlete pays, on top of that price, a service fee of **4 % + 0,50 € per registration**. Payment fees (Stripe) are included in that fee, so the organizer receives the price they set. Free event (0 € registration): no commission. All software features are included (registrations, planning, scoring, leaderboards). Kit Régie (Régie live + TV live) and Kit Timing (RFID timing) are separate services, on request only, with no displayed price and no "à partir de".
- Never add figures, payers or conditions beyond these: no "sans abonnement", no HT/TTC, no per-team/per-athlete rule, no "gratuit" without saying for whom, no competitor comparison, no invented testimonial or usage figure, no interactive calculator. Numeric examples come only from the three table rows: 30 € → 1,70 € → 31,70 € → 30 € ; 50 € → 2,50 € → 52,50 € → 50 € ; 80 € → 3,70 € → 83,70 € → 80 €.
- `app/tarifs/page.tsx` (promoted from the retained "Deux colonnes" mockup; the a/b/c mockup routes were deleted). Order: single H1 + summary, "Qui paie quoi" (organizer / athlete / free event), server-rendered examples table, "Ce qui est inclus" (four rubrics with wording from existing pages), "Services terrain, sur demande" with the "Parler de votre jour J" LeadButton, visible FAQ, final CTA (LeadButton "Préparer mes inscriptions" + AppLink `placement="tarifs-cta"`).
- `components/pricing-parts.tsx` — `CheckItem` and `FaqItem`. `FaqItem` uses native `<details>` so answers stay in the server HTML (Radix Accordion does not render closed content).
- Structured data: BreadcrumbList only — no FAQPage on this page. Self canonical, indexed, in the sitemap (priority 0.8), in `/llms.txt` (dedicated "Tarifs" section with the amounts) and linked as "Tarifs" in the header (desktop + mobile) and footer. Header "FAQ" is kept: at 1280 px the desktop nav still fits with room to spare.
- Homepage FAQ "Quel est le coût du module d’inscription pour l’organisateur ?" states the amounts and links to /tarifs. `homepageFaqs` entries keep `answer` as plain text for the FAQPage JSON-LD; an optional `content` ReactNode replaces it on screen when a link is needed.

## Hover navigation

- Desktop Compétitions opens on mouse hover, with a 180ms exit delay to cross the panel gap. Touch/mobile and keyboard activation remain available. Focus inside the panel prevents pointer exit from dismissing keyboard navigation.

## Development Notes

- Hero eyebrow “Commencez par les inscriptions.” removed at Nicolas's request; retain H1, description, CTAs and HeroVideo.

- The site uses React Compiler (feature enabled in Next.js config)
- Uses Bun as package manager (bun.lock present)
- `AGENTS.md` is generated by `next dev` (Next 16.3+) and points agents to the version-matched docs in `node_modules/next/dist/docs/` — check those before relying on remembered Next.js APIs. It is committed on purpose (`next dev` re-creates it otherwise); don't hand-edit the `nextjs-agent-rules` block
- No custom CSS files beyond globals.css - everything styled with Tailwind
- TypeScript paths configured with `@/*` alias pointing to root directory
