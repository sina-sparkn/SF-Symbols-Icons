# Symbol Lab

> **Disclaimer:** **Symbol Lab** is an independent project by [Sina Zare](https://github.com/sina-sparkn) and is **not affiliated with, endorsed by, or sponsored by Apple Inc.**
>
> **Important licensing notice:** Vector artwork shown in this tool originates from Apple's symbol library (distributed via the third-party MIT-licensed npm wrapper [`@bradleyhodges/sfsymbols`](https://github.com/bradleyhodges/sfsymbols/blob/main/LICENSE)). Apple's [Xcode and Apple SDKs Agreement](https://www.apple.com/legal/sla/docs/xcode.pdf) restricts use of Apple SF Symbols artwork to Apple platforms. **Non-Apple-platform use and redistribution of exported SVG/JSX/PNG artwork is NOT clearly permitted by Apple's license.** Obtain qualified legal advice before publicly deploying, promoting, or redistributing exported artwork, or swap the dataset for a permissively licensed icon set (e.g. Lucide, Tabler, Phosphor).

## Features

- Browse 7,500+ symbols across 28 categories with infinite scroll and History API routes (`/`, `/category/:slug`, `/library`, `/symbol/:name`)
- Weighted search engine with precomputed index, synonym expansion, typo tolerance (prioritizing primary-segment typos such as `hart` → `heart`), match highlighting, recent searches, and scope toggle
- Accessible modal inspector (focus trap, light/dark preview surfaces, optical drafting guides, verified upstream metadata, variants & related symbols, mobile touch swipe navigation)
- Dedicated `/library` page for **Favorites**, **Recent** history, and custom **Collections**
- **Copy JSX** outputs a reusable React component accepting `{ size, color, ...props }`, plus **Copy SVG**, **Copy name**, and bulk **ZIP** export (technical cap of 25 symbols per archive)
- Static first-party JSON data loading (`public/icons/`, built via `scripts/build-icons.mjs`) with strict Content-Security-Policy (`script-src 'self'`), timeout, `cache: "reload"` retry backoff, and bounded `localStorage` caching
- Light & dark semantic themes with a 24-hour persisted tint TTL

## Stack

- React 18, TypeScript 5, Vite 7
- Tailwind CSS 3, Zustand 5, GSAP 3 (`useGSAP`, `ScrollTrigger`)
- Vitest 5 & React Testing Library

## Development

```bash
npm install
npm run build:icons   # Generates gitignored public/icons/*.json from extracted-icons/
npm run dev
```

Scripts:

```bash
npm run build:icons # Generate static per-category JSON shards into public/icons/
npm run build       # Build static icon JSON, type-check, and build production bundle
npm run lint        # Run ESLint (zero warnings)
npm run typecheck   # Type-check with TypeScript (tsc --noEmit)
npm run test        # Run unit & component tests (Vitest)
npm run preview     # Preview production build
```

## Architecture

- `scripts/build-icons.mjs` — Converts `extracted-icons/` into static per-category JSON shards served from `'self'` (no third-party JS execution)
- `src/services/symbolRepository.ts` — Static JSON shard fetcher with deduplication, timeouts, `cache: "reload"` retries, validation, and bounded LRU cache
- `src/services/export.ts` — Props-accepting React JSX component generator (`toJsx`), XML-safe `toSvg`, PNG helper, zero-dep CRC32+STORE ZIP builder
- `src/lib/search/searchEngine.ts` — Precomputed index, weighted ranking, Levenshtein fuzzy match, highlighting, related-symbol lookup
- `src/lib/router/routes.ts` — History API route parser & URL builder
- `src/hooks/` — `useAppRoute`, `useSymbolLibrary`, `useHeroMotion`, `useBulkExport`, `useFocusTrap`, `useKeyboardShortcuts`, `useTheme`
- `src/store/` — Domain-split Zustand stores (`preferences`, `library`, `search`, `toast`)
- `src/components/` — Modular UI (`layout`, `hero`, `library`, `symbol-card`, `inspector`, `ui`)

## License

- **Application source code:** MIT License — Copyright (c) 2026 Sina Zare. See [LICENSE](./LICENSE).
- **Upstream wrapper package:** [`@bradleyhodges/sfsymbols`](https://github.com/bradleyhodges/sfsymbols/blob/main/LICENSE) (MIT).
- **Symbol artwork:** Copyright Apple Inc. See the licensing notice at the top of this README. This repository does not grant rights to Apple's artwork.
