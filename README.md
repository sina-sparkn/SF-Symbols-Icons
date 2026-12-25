# SF Symbols Icons

![SF Symbols Icons banner](./public/images/banner.png)

A minimal web app for browsing, searching, filtering, and copying SF Symbols as React JSX.

**Live:** https://sf-symbols.vercel.app

## Features

- Browse 7,000+ symbols across 26 categories with infinite scroll
- Instant search and **All / Outline / Filled** filtering per category
- One-click **Copy JSX** with `currentColor` and valid React attributes
- Loaded on demand and cached via jsDelivr CDN (`@bradleyhodges/sfsymbols`)

## Stack

- React 18, TypeScript, Vite 4
- Tailwind CSS, Framer Motion

## Development

```bash
npm install
npm run dev
```

Other scripts:

```bash
npm run build   # Type-check and build for production
npm run lint    # Run ESLint
npm run preview # Preview production build
```

## Attribution & License

Code by [Sina Sparkn](https://www.sinasparkn.pro/). Symbols are credited under the [CC BY 4.0 License](https://creativecommons.org/licenses/by/4.0/) in the app footer; SF Symbols themselves are subject to [Apple's license terms](https://www.apple.com/legal/sla/docs/xcode.pdf) (Apple platforms only).
