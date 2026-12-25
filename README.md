# SF Symbols 2.0

![SF Symbols Icons banner](./public/images/banner.png)

A minimal web app for browsing, searching, filtering, and copying SF Symbols as React JSX.

**Live:** https://sf-symbols.vercel.app

## Features

- Browse 7,500+ symbols across 26 categories with infinite scroll
- Interactive optical specimen preview and slide-over inspector drawer (size, tint, optical guides, arrow-key navigation)
- Instant search (`/` shortcut) and **All / Outline / Filled** filtering with live preview sizing
- One-click **Copy JSX**, **Copy SVG**, and **Download SVG**
- Loaded on demand and cached via jsDelivr CDN (`@bradleyhodges/sfsymbols`)

## Stack

- React 18, TypeScript, Vite 4
- Tailwind CSS, GSAP (`useGSAP`, `ScrollTrigger`)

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

Code by [Sina Zare](https://github.com/sina-sparkn). Symbols are credited under the [CC BY 4.0 License](https://creativecommons.org/licenses/by/4.0/) in the app footer; SF Symbols themselves are subject to [Apple's license terms](https://www.apple.com/legal/sla/docs/xcode.pdf) (Apple platforms only).
