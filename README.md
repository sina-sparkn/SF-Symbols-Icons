# SF Symbols 2.0

![SF Symbols 2.0 banner](./public/images/banner.png)

A minimal web app for browsing, searching, inspecting, and exporting SF Symbols as React JSX, SVG, PNG, or ZIP archives.

**Live:** https://sf-symbols.vercel.app

## Features

- Browse 7,502 unique symbols (8,111 module exports including 609 unprefixed brand aliases) across all 31 upstream categories with infinite scroll and shareable URLs (`/`, `/category/:slug`, `/symbol/:name`)
- Weighted search engine with precomputed index, synonym expansion, typo tolerance, match highlighting, recent searches, and category/global scope toggle
- Interactive optical specimen preview and accessible modal inspector (focus trap, light/dark/transparent surfaces, multi-size strip, verified upstream metadata, variants & related symbols, side-by-side compare)
- Favorites, recent history, named collections, and bulk selection with one-click **ZIP** export (capped at **25 symbols per archive** to respect Apple's licensing terms; zero-dependency archive with SVG + JSX + `NOTICE.txt`)
- One-click **Copy JSX**, **Copy SVG**, **Copy name**, **Save SVG**, and **Save PNG** (configurable size & alpha)
- Light and dark mode with semantic CSS tokens, global tint cascade (24-hour persisted TTL), and comfortable/compact grid density
- Reliable jsDelivr CDN loading (`@bradleyhodges/sfsymbols@8.1.3`) with request deduplication, concurrency limits, timeouts, exponential backoff retries, partial-failure banners, bounded local cache, and a production Service Worker

## Stack

- React 18, TypeScript 5, Vite 4
- Tailwind CSS 3, Zustand 5, GSAP 3 (`useGSAP`, `ScrollTrigger`)
- Vitest & React Testing Library

## Development

```bash
npm install
npm run dev
```

Scripts:

```bash
npm run lint       # Run ESLint (zero warnings)
npm run typecheck  # Type-check with TypeScript (tsc --noEmit)
npm run test       # Run unit & component tests (Vitest)
npm run build      # Type-check and build for production
npm run preview    # Preview production build
```

## Architecture

- `src/services/symbolRepository.ts` — CDN index & module loader with caching, deduplication, retry/backoff, and error classification
- `src/services/export.ts` — XML-safe SVG/JSX generation, canvas PNG export, pure CRC32+STORE ZIP builder, filename sanitization
- `src/services/clipboard.ts` — Safe clipboard writer with fallback
- `src/lib/search/searchEngine.ts` — Precomputed index, weighted ranking, Levenshtein fuzzy match, highlighting, related-symbol lookup
- `src/lib/router/routes.ts` — History API route parser & URL builder
- `src/lib/svg/metrics.ts` — Optical viewBox parsing & scaling
- `src/store/` — Domain-split Zustand stores (`preferences`, `library`, `search`, `toast`) with explicit versions & validation
- `src/components/` — Modular UI (`layout`, `hero`, `library`, `symbol-card`, `inspector`, `ui`)

## Attribution & Licensing

> **Important:** App source code, the npm wrapper package, and the SF Symbols artwork are governed by different terms.

- **Application source code:** Built by [Sina Zare](https://github.com/sina-sparkn). See [`LICENSE`](./LICENSE) for the repository MIT license file.
- **Upstream wrapper package:** [`@bradleyhodges/sfsymbols`](https://github.com/bradleyhodges/sfsymbols/blob/main/LICENSE) is published under the MIT License.
- **SF Symbols artwork:** Copyright Apple Inc. The upstream package README explicitly warns that Apple SF Symbols are licensed for use **only on Apple platforms** under the [Xcode and Apple SDKs Agreement](https://www.apple.com/legal/sla/docs/xcode.pdf). Non-Apple-platform redistribution of exported SVG/JSX/PNG artwork is **not** clearly permitted by Apple's license.

> [!NOTE]
> No icon archive is committed to this repository or served as a single bulk download. Symbols are loaded individually on demand from the versioned upstream CDN, and bulk ZIP exports are capped at 25 symbols per archive (`extracted-icons/` is gitignored for local inspection only).
