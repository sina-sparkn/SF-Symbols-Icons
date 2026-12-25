import { Categories } from "@/constants/symbols";

export function CategoryRail({
  category,
  onSelectCategory,
}: {
  category: string;
  onSelectCategory: (category: string) => void;
}) {
  return (
    <section
      id="library"
      className="w-full max-w-[1440px] mx-auto px-5 md:px-10 lg:px-14 pb-3"
    >
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-sm font-semibold text-[var(--ink)]">
          Categories
          <span className="ml-2 font-normal text-[var(--muted)]">
            {Categories.length}
          </span>
        </h2>
      </div>

      <div className="relative">
        <div className="pointer-events-none absolute inset-y-0 right-0 w-12 bg-gradient-to-l from-[var(--paper)] to-transparent z-10" />
        <div className="category-scroll flex items-center gap-1.5 overflow-x-auto pb-2">
          {Categories.map((item) => {
            const isActive = category === item;
            return (
              <button
                key={item}
                type="button"
                aria-pressed={isActive}
                onClick={(e) => {
                  onSelectCategory(item);
                  e.currentTarget.scrollIntoView({
                    behavior: "smooth",
                    inline: "center",
                    block: "nearest",
                  });
                }}
                className={`category-pill shrink-0 px-3.5 py-1.5 rounded-full text-sm font-medium capitalize transition-colors border ${
                  isActive
                    ? "bg-[var(--accent)] text-white border-[var(--accent)]"
                    : "bg-[var(--surface)] text-[var(--muted)] border-[var(--line)] hover:text-[var(--ink)] hover:border-[var(--line-strong)]"
                }`}
              >
                {item}
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
