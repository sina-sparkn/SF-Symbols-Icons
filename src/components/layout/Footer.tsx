export function Footer() {
  return (
    <footer className="border-t border-[var(--line)] bg-[var(--surface)]">
      <div className="w-full max-w-[1440px] mx-auto px-5 md:px-10 lg:px-14 py-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 text-sm text-[var(--muted)]">
        <a
          href="https://github.com/sina-sparkn"
          target="_blank"
          rel="noopener noreferrer"
          className="group inline-flex items-center gap-2.5 hover:text-[var(--ink)] transition-colors"
        >
          <img
            src="/images/rounded-logo.svg"
            alt=""
            className="w-5 h-5 transition-transform duration-300 group-hover:rotate-90"
          />
          <span>Built by Sina Zare</span>
        </a>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs pr-16">
          <span>Not affiliated with Apple Inc.</span>
          <a
            href="https://www.apple.com/legal/sla/docs/xcode.pdf"
            target="_blank"
            rel="noopener noreferrer"
            className="hover:text-[var(--ink)] underline underline-offset-4 decoration-[var(--line-strong)] transition-colors"
          >
            Apple artwork license terms
          </a>
        </div>
      </div>
    </footer>
  );
}
