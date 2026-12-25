# tim52.io Redesign: Design Spec

**Date:** 2026-12-19
**Branch:** `redesign` (merge to `production` after preview review)
**Status:** Approved in brainstorming; pending implementation plan

## Goal

Redesign tim52.io for its primary audience, **nonprofit clients**, with a distinctive visual identity. The reference site is strongindustries.net (structure and confidence), but nothing may read as copied from it: Tim knows and works with Strong Industries.

## Scope

In scope: site-wide design system, site header, footer and contact, home page (including a Selected work carousel with a project modal, which replaced the `/portfolio` page), `/services`, a new unlisted `/fit` page, removal of `/code-samples`, and the client-facing reframing of the AI chat.

Out of scope (future):

- **Logo wall** ("Organizations I've worked with"). Needs logos Tim has permission to show.
- Any change to `/evals` (separate Astro build copied into `out/evals/`).
- Any change to `public/test-recipients/privacy.html` (Chrome extension privacy policy, reached directly from the Chrome Web Store, not linked from the site).

## Brand constraints

Accent colors already claimed by people Tim works with, and therefore off-limits as the primary accent:

| Organization | Color |
| --- | --- |
| Strong Industries | Magenta `#e342f5` |
| Outright (weareoutright.com) | Chartreuse `#cff200`, blue `#0d6efd` |
| Cross Country (crosscountry-consulting.com) | Orange `#ff7800`, blue `#3171c8` |

Also avoid: Strong Industries' HTML-bracket logo treatment and drifting particle field; Outright's marker-highlight motif as a repeated page element (the single wordmark stroke is accepted).

---

## 1. Foundations

### Color tokens (`src/styles/globals/globals.scss`)

Replace the indigo palette entirely.

| Token | Value | Use |
| --- | --- | --- |
| `--bg` | `#1d1a19` | Page background (warm near-black) |
| `--fg` | `#ffffff` | Primary text |
| `--fg-muted` | `rgba(255,255,255,.78)` | Secondary text; 10.87:1 on `--bg` |
| `--fg-faint` | `rgba(255,255,255,.5)` | Labels, footnotes; 5.22:1 on `--bg`. **No text below 50% opacity** (the mockups' 40% "Scroll" hint fails AA) |
| `--accent` | `#2fd58a` | Emerald accent; 9.07:1 on `--bg` |
| `--on-accent` | `#1d1a19` | Text on accent fills (buttons) |
| `--line` | `rgba(255,255,255,.08)` | Dividers, card borders |
| `--grid` | `rgba(255,255,255,.05)` | Plan-paper grid lines |

- **Dark-only.** Delete `src/components/ThemeToggle.tsx`, `src/contexts/ThemeContext.tsx`, and `src/components/BodyClass.tsx` (none are rendered today).
- Update the `theme-color` and `msapplication-TileColor` metadata from `#c5cd57` to `#1d1a19`.

### Typography

- **Archivo** via `next/font/google`, variable axes `wdth` (62–125) and `wght` (100–900). Replaces Geist and Geist Mono.
- Headings, the "tim" in the wordmark, and stat numbers: weight 800, `font-stretch: 112%`.
- Body: weight 400, `font-stretch: 100%`.
- Fluid sizes with `clamp()`. Hero H1 roughly 40px (phone) to 88px (desktop).

### Wordmark (`<Wordmark />`)

- "tim" at weight 800, 112% width; "52" at weight 400, 100% width.
- A skewed emerald marker stroke sits **behind "52"** (CSS pseudo-element: `skewX(-14deg) rotate(-1.5deg)`, about `.26em` tall, irregular corner radii).
- The stroke draws left to right **once on first load** (`clip-path` inset animation, ~0.7s). It does not replay on client-side route changes. Static under reduced motion.
- Renders as the home link, accessible name "tim52, home".

### Motion rules (site-wide)

- **No looping animation anywhere.**
- Allowed: one-time load/reveal animations, and scroll-linked drafting (Section 2).
- Everything is static under `prefers-reduced-motion: reduce`.
- **Delete:** `ParallaxSection`, `ParallaxElement`, `StaggeredFeatures`, `StickyBackground`, `FadeImageTransition`, `GSAPSplitText`, `PageTransition`, and their SCSS modules.
- **Keep:** `ScrollReveal` (fade/rise once on first entry). GSAP stays as a dependency, lazily loaded for the hero drawing's load tween only; drafting is driven by plain scroll listeners.

---

## 2. Drafting component (`<Draft />`)

A reusable engine that draws a line diagram on the plan-paper grid as the user scrolls. One grid is fixed to the viewport for the whole site, and each drawing is staged in place on it. Diamond markers ride along grid lines and leave a persistent stroke; the result is always a finished, recognizable drawing.

### Interface

```tsx
<Draft drawing={heroWireframe} side="right" loadStep={0.22} staticBelow={1000} />
```

- `drawing`: data only. An array of routes, each `{ points: [col, row][], window: [start, end] }` with `window` in 0–1 timeline units. Helpers `rect()` and `line()` build routes.
- `side`: `"left" | "right"`, which side of the section the drawing occupies.
- `loadStep`: fraction of the timeline that plays once on page load (hero `0.22`, /services header `0.75`, sections `0`).
- `staticBelow`: viewport width below which the drawing stays static and inline. The hero and the /services header use `1000`; from 1000px to about 1300px the hero drawing may sit partly under the hero copy, which renders above it. Section drawings default to `1024`, where `.split` stacks. CSS static breakpoints match these numbers, each with a comment naming its `staticBelow`.
- `fadeLead`: optional, in px (default `0`). Moves the drawing's whole fade-out window earlier by that much scroll. The services drawing uses six cells (168px) so it clears before the Selected work drawing arrives. Drafting still finishes, and holds, before the earlier fade.

### Files

```
src/components/draft/
  Draft.tsx          # client component: SVG render, fixed-stage wiring, smoothing, cleanup
  geometry.ts        # pure math: points → segments, length, pointAt(distance), window mapping, snap,
                     #   stage timing, drafting smoothing (approach)
  pending.ts         # the draft-pending class and revealDrafts()
  dom.ts             # docTop(), a transform-free document offset
  drawings/
    hero.ts          # webpage wireframe
    services.ts      # strategy → build → audit → support flow
    work.ts          # three offset browser frames
    chat.ts          # two speech bubbles
    contact.ts       # envelope
```

### Behavior

- **Fixed grid.** One plan-paper grid layer (`.plan-grid` in the root layout) is `position: fixed; inset: 0`, behind all content, with lines starting at the viewport's top-left corner. Sections no longer draw their own grids.
- **Fixed stage.** Each `Draft` keeps an in-flow placeholder the size of the drawing, so layout is unchanged. When motion is allowed and the viewport is at least `staticBelow` wide, the SVG is portaled to `<body>` (so a transformed ancestor, such as a revealing section, cannot break `position: fixed`) and shown fixed in the viewport behind content. Horizontally it sits at the placeholder's left edge; vertically it sits where the placeholder lands once its section reaches the header. Both are snapped to whole 28px cells, so drawing lines sit on grid lines at every width. Every section has the same top padding, so the drawings share one stage line. Positions are recomputed on resize and when the page's size changes.
- Drawings never move relative to the grid while scrolling. They appear, draft, hold, and fade out in place. Opacity and drafting are scroll-linked, so scrolling up reverses them.
- Lines draw via `stroke-dashoffset`; each diamond sits at the drawn length's endpoint and parks there when its route completes.
- **Hold before fading.** Every drawing finishes drafting and then holds, fully drawn and fully opaque, before it fades. Section drawings hold for at least six cells or 20% of the viewport height, whichever is larger. The hero holds for four cells (112px), which gives its interior more scroll to draft in. When space is short, the hold shrinks to at most half the distance to the fade; the fade itself is never delayed.
- **Hero timing:** frame drafts on load (first 22% of the timeline over ~1.4s, ease-out, via GSAP); the remainder completes as the hero scrolls, by the time it is about halfway gone or 112px of scroll before the next content block reaches the drawing, whichever comes first. In a short block, where the next content reaches the stage before scroll drafting would start, drafting completes the moment the fade begins.
- **Section timing:** a section drawing fades in and starts drafting as its section's top crosses the stage (from the stage's bottom edge to its top edge). Drafting finishes when the section top reaches the header, or one stage height above the stage top if that comes first, and always before the drawing starts fading out.
- **Fade out:** each drawing except the last one on the page fades out as the next content block after its row (for example, the about section after the hero, or the project cards after the Selected work row) crosses the stage. The incoming drawing fades in over the following section's arrival, so adjacent drawings crossfade. The last drawing (contact) holds once finished.
- **Smoothing.** The drafting progress shown on screen eases toward the scroll position (an exponential approach with a 0.8s time constant and a small minimum speed), so a fast scroll plays out at a readable pace instead of snapping. It always settles exactly on the scroll position, rewinds the same way, and runs on requestAnimationFrame only while catching up. Opacity is not smoothed, so fades never lag. Drafting snaps to the scroll position on mount and after layout changes, and snaps to finished once a fade begins, so a fading drawing is never incomplete.
- **Load reveal.** A small inline script in the root layout's `<head>` adds `draft-pending` to `<html>` before first paint, only when motion is allowed. While it is present, CSS hides inline drawings that will be staged at the current width, so the finished server-rendered drawing does not flash before it rewinds. Each `Draft` removes the class when it settles, before the first client paint, and so does the GSAP-failure path. The script also sets a one-time 3-second fallback that removes the class if the app JavaScript never runs. No-JS and reduced-motion visitors never get the class.
- Section drawings are smaller than the hero's and alternate sides so they don't feel repetitive.

### Hero drawing (approved)

A webpage wireframe in grid units, offset to the right of the hero copy: browser frame, nav divider, logo box, hero box, headline rule, button, three cards. Route windows as prototyped:

| Route | Window |
| --- | --- |
| Browser frame `rect(0,0,18,13)` | 0.00–0.22 (load) |
| Nav divider | 0.22–0.34 |
| Logo box | 0.26–0.36 |
| Hero box `rect(2,4,16,8)` | 0.32–0.52 |
| Headline rule | 0.48–0.60 |
| Button `rect(3,6,6,7)` | 0.56–0.68 |
| Card 1 / 2 / 3 | 0.64–0.82 / 0.72–0.90 / 0.80–1.00 |

Stroke: `--accent` at 55% opacity, 1.25px. Diamonds: 8px, 1.5px `--accent` border, `--bg` fill.

### Section drawings

Shapes are fixed by concept; exact coordinates are finalized during implementation:

- **Services:** four boxes joined by connectors.
- **Selected work:** three offset browser frames.
- **Ask about working with Tim:** two speech-bubble outlines.
- **Contact:** an envelope.

### Fallbacks

- **Server-rendered output is the finished drawing.** JavaScript only rewinds and animates it, so no-JS and failed-JS states are correct by default.
- **Reduced motion:** finished drawing inline, no fixed stage, no fades, no drafting. The fixed grid stays; it is static.
- **Below `staticBelow`:** finished drawing rendered static and faint inline below the section copy; never animates behind text.
- If GSAP fails to load, the hero falls back to the finished inline drawing and removes `draft-pending`.
- SVG is `aria-hidden="true"` with no focusable content.

---

## 3. Home page and site chrome

### Header (site-wide)

- Skip link, then the wordmark (home link) on the left and a LinkedIn logo link on the right, in a `<nav aria-label="Social">`. LinkedIn is the only social link (Bluesky and Instagram were dropped). The logo is the inline "in" mark, 22px, one color via `currentColor`: `--fg`, `--accent` on hover and focus, with the global emerald focus ring. The SVG is `aria-hidden` and `focusable="false"`; the link's accessible name is "LinkedIn (opens in a new tab)". Its target is 36px square (WCAG 2.2 2.5.8 asks for 24). The same shared list (`src/lib/social.ts`, rendered by `SocialLinks.tsx`) also appears in the footer, with the same logo.
- No page links in the header, so there is no hamburger menu. The logo stays on one row beside the wordmark at every width, down to 375px.
- Pages are reached from the home page: the services summary links to `/services` ("All services →") and each service row, and the client logos are on the home page itself.
- Remove the Code Samples link.

### Home sections, in order

1. **Hero**: pill "Nonprofit tech since 2001"; H1 "Technology that works for your mission."; one-line lead; "Start a conversation ↓" button to `#contact`; hero `<Draft>` on the right; plan-paper grid background masked to fade in from the right.
2. **About + stats**: two columns, no photo or drawing. Left: large statement and a condensed third-person bio. Right: large stats, stacked from 1024px up and in a row below the bio on smaller screens: **20+** Years, **3** Agencies, **99.9%\*** Nonprofit, footnote "\* The other 0.1% keeps the lights on."
3. **Services summary**: every published Sanity service card except Nonprofit Specialization (`/services` only) as a compact card (title + tagline), each linking to `/services#<slug>`, then an "All services →" link to `/services`. Services `<Draft>`.
4. **Client logos** (`#work`): "Organizations Tim has worked with", ten one-color logos in a static grid on a solid `--bg` band, so neighboring drawings never show behind them. Replaced Selected work, which is off the page for now but kept in code: a carousel of every published project by Sanity `order` (see "Selected work carousel and project modal" below). Work `<Draft>`.
5. **Ask about working with Tim**: `AskAI` rendered directly (no tabs), privacy notice retained. Chat `<Draft>`.
6. **Contact** (lives in the root layout, closes every page): left column pitch, `tim@tim52.io`, "Currently available for fractional and project work."; right column the existing `ContactForm` restyled, logic and Cloudflare function unchanged. Contact `<Draft>`.
7. **Footer**: copyright and the LinkedIn logo link (the same shared list as the header).

### Data flow

- All Sanity reads stay in server components at build time via `@sanity/client` (not `next-sanity`; see project memory on stale fetch cache).
- Client components: `Draft`, `Navigation`, `WorkCarousel`, `ProjectModal`, `AskAI`, `ContactForm`, `ScrollReveal`, `ConsoleMessage`.

### Copy and metadata

- Root `metadata` (title, description, keywords, Open Graph, Twitter) moves from "web developer & tech leader" to nonprofit-technology positioning.
- Home JSON-LD `Person`: `jobTitle` "Fractional Director of Technology"; `worksFor` lists Outright only (freelance clients are not named); description updated.
- About copy is drafted from the current bio for Tim to edit.

---

## 4. Inner pages and content

### Selected work carousel and project modal

The `/portfolio` page is gone. Its projects live in the home page's Selected work section (`/#work`), reached by scrolling the home page, the `/portfolio` redirect, or the 404 page's "my work" link. The header has no page links.

- **Carousel (`WorkCarousel.tsx`).** Every published project, in Sanity `order`. A native horizontal scroller (`<ul>` of `<li>` slides) with CSS scroll snap: about three cards visible from 1024px, two on tablets, and about 1.15 on phones, so the next card peeks in. The track scrolls; the page never scrolls sideways. No autoplay and no looping motion.
- **Accessibility (WAI-ARIA APG carousel, no autoplay).** The wrapper is `role="region"` with `aria-roledescription="carousel"` and the name "Projects". Each slide holds a `role="group"` with `aria-roledescription="slide"` and `aria-label="N of M"`. Previous and Next buttons ("Previous project", "Next project") move by one slide width, smoothly unless reduced motion is on; at the ends they are `aria-disabled` so focus is never lost. They need JS, so they render only after hydration, in a row whose height is reserved so the cards don't shift. Tabbing to a card scrolls its slide into view.
- **Card (`ProjectCard.tsx`).** 16:9 screenshot honoring `screenshotPosition`; emerald small-caps meta "agency · role"; H3 title; description clamped to two lines; up to four tech chips. The title is a button whose hit area covers the card and opens the project modal, which has the visit link, so the card shows no visit link to JS users. Without JS the button does nothing, so a "Visit site ↗" link rendered only inside `<noscript>` sits beside it (never inside), opens a new tab, and says so in its accessible name ("Visit site, {title} (opens in a new tab)"). Screenshot URLs request `?w=1200&fm=webp`.
- **Modal (`ProjectModal.tsx`).** A native `<dialog>` opened with `showModal()` and labeled by the project title (H2). It shows a large screenshot (`?w=1600&fm=webp`, with Sanity alt text), meta, the full description, every tech chip, and a "Visit site ↗" button link that opens a new tab and says so. Close button, Escape, and a backdrop click all close it. A backdrop click counts only when the press begins, ends, and clicks on the backdrop, so a drag between the panel and the backdrop (selecting text, say) leaves it open. Close stays pinned to the top of the scrolling content; focus moves to Close on open and returns to the card on close. Page scroll is locked with `html.modal-open`; `scrollbar-gutter: stable` on `html` keeps the page from shifting. Dark surface, `--line` border, about 960px wide; it scrolls internally on short viewports. A short one-time fade and scale on open, none under reduced motion.
- **Redirect.** `public/_redirects` (Cloudflare Pages) sends `/portfolio` and `/portfolio/` to `/#work` with a 301.

### `/services`: numbered rows

- Intro: pill "Fractional Director of Technology"; H1 "Tech leadership without the full-time salary."; short paragraph adapted from current copy.
- Each published Sanity service is a row: number, title, tagline (left); bullets (right). Row `id` is the service slug.
- Convert the page to a server component reading `getServiceCards()`. Delete the hardcoded services and the page-specific console Easter egg (`window.servicesConsoleLogged`).

### `/fit`: new, unlisted

- Hosts `FitAssessment` with a short intro for hiring managers.
- Not linked from the header, footer, or any page, and not in the sitemap. `robots: { index: false, follow: false }`.
- Delete `AIInterface.tsx` and its SCSS module (tab wrapper no longer needed).

### Removals

- `src/app/code-samples/` (including `DemoCard.tsx`), its nav link, and related styles.

### Sitemap

`/`, `/services`. Update `lastModified` dates.

### Sanity content tasks (Tim, in Studio; not code)

1. Add **Website Audits** card. Placeholder bullets: SEO and structured data review; Performance and Core Web Vitals; Accessibility (WCAG 2.2) testing; Security headers and platform review; Prioritized fix list with effort estimates. Tagline placeholder: "A clear-eyed report card before you redesign, not after."
2. Add **Technology Stack Evaluations** card:
   - Stakeholder interviews and requirements mapping
   - Pain points traced to root causes across your membership database, CRM, learning platform, and website
   - Hands-on platform and API testing, not just vendor claims
   - Vendor-neutral keep, integrate, or replace recommendations for each system
   - A phased roadmap with decision points, ready to carry into an RFP
   - Tagline: "Before you replace everything, find out what's actually broken."
   - Do not name the client (AFCC) or the prime contractor (Bust Out).
3. Prune or rewrite **Business Development & Sales Support** and **Team Management & Development** (job-seeker framing).
4. Remove the "Internal technical audits" bullet from **Technology Leadership & Strategy**.

No schema change: `tagline` and `slug` already exist, and all six currently published cards have slugs.

---

## 5. AI chat reframing

### `functions/lib/ai-context.ts`

- Rewrite `SYSTEM_PROMPT` for prospective nonprofit clients: help visitors understand services, how engagements work (fractional, project-based, audits, stack evaluations), relevant past work, and fit for their organization's needs.
- Keep: honesty about gaps, no sycophancy, grounded specifics, off-topic redirect.
- Add: direct pricing and availability questions to the contact form rather than inventing numbers; never name confidential clients beyond what the context lists.
- Change "fit for a role" framing to "fit for their project." Hiring questions still get honest answers.
- Add a **Services** block to `TIM_CONTEXT` matching the Sanity service list, including the two new services.
- Change the contact email in `TIM_CONTEXT` from `tim.arnold@gmail.com` to `tim@tim52.io`.

### `functions/api/chat.ts`

- Fix: line 85 appends `TIM_CONTEXT` again although `SYSTEM_PROMPT` already embeds it, doubling those input tokens per request. Remove the duplicate.

### `functions/api/fit-assessment.ts`

- Unchanged. Still reads `TIM_CONTEXT`, so it inherits the services block and email change.

### `AskAI` UI

- Section heading "Ask about working with Tim."
- Client-oriented suggested questions, e.g. "What does a fractional technology director do for a nonprofit?", "Have you worked with advocacy organizations?", "What happens in a website audit?"
- Input accessible label "Ask a question about working with Tim."
- Rate limiting and privacy notice unchanged.

---

## 6. Error handling, accessibility, testing, rollout

### Error handling

- Empty Sanity result at build: the section is omitted, not rendered empty. Sanity unreachable: build fails (current behavior).
- Chat and contact: existing inline error states retained and restyled.
- `Draft`: server-rendered finished drawing is the fallback for any JS failure.
- `ErrorBoundary` stays in the root layout.

### Accessibility (WCAG 2.2 AA)

- Contrast on `--bg`: `--fg` 17.30:1, `--fg-muted` 10.87:1, `--fg-faint` 5.22:1, `--accent` 9.07:1; `--on-accent` on `--accent` 9.07:1. Recheck any new pairing.
- Visible emerald focus rings on all interactive elements, including project cards, carousel controls, and service anchors.
- One H1 per page; sections as H2.
- Keep the skip link.
- Drawings `aria-hidden`; all motion honors reduced motion.
- New-tab links announce it in their accessible name.

### Performance

- Archivo self-hosted via `next/font` with only needed axis ranges.
- Only GSAP core shipped, lazily loaded for the hero drawing.
- Removed parallax/transition components reduce client JS.
- Sized, WebP screenshot URLs from Sanity.

### Testing

**Unit (Jest)**

- `draft/geometry.ts`: segment lengths, `pointAt`, window-to-length mapping, reversal symmetry.
- `Wordmark`: accessible name, home link.
- `__tests__/Navigation.test.tsx`: wordmark and the LinkedIn logo link only; no page links, menu toggle, or Code Samples link.

**E2E (Playwright)**

- Update `e2e/accessibility.spec.ts` and `e2e/performance.spec.ts` for the new structure.
- Add: one H1 per page; `/code-samples` returns 404; `/fit` has `noindex`; drawings render complete under emulated reduced motion.
- axe-core scan of `/` (with the project modal closed and open), `/services`, and `/fit`.

**Manual**

- Keyboard-only pass; 375px viewport; VoiceOver on the header, the work carousel and modal, and chat.

### Rollout

1. Build on `redesign`; review on a Cloudflare Pages preview deploy (confirm previews are enabled for non-production branches).
2. Merge to `production` only after Tim approves the preview. Pushing `production` triggers the live build.
3. Sanity content tasks can happen any time; layouts handle any number of services and projects.

## Approved decisions log

| Decision | Choice |
| --- | --- |
| Audience | Nonprofit clients |
| Direction | Warm dark, oversized bold headlines (Strong Industries structure, own identity) |
| Accent | Emerald `#2fd58a` |
| Wordmark | 4c: "tim" 800 / "52" 400, stroke under "52", one-time draw |
| Typeface | Archivo, headlines at 112% width |
| Stats | 20+ Years · 3 Agencies · 99.9%\* Nonprofit |
| Motion | One-time and scroll-linked only; nothing loops |
| Hero texture | Plan-paper grid with diamonds that draft a webpage wireframe |
| Drafting reuse | Services, Selected work, Ask, Contact |
| Home order | Proof first: hero → about/stats → services → work → ask → contact |
| Work | Home carousel with a project modal; `/portfolio` removed and redirected to `/#work` |
| Services | Numbered rows, Sanity-sourced |
| AI | Chat reframed for clients; fit assessment moved to unlisted `/fit` |
| Code samples | Removed |
| Logo wall | Deferred |
