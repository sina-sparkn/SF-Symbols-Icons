import { useRef } from "react";
import { fireEvent, render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";
import { ColorPickerPopover } from "@/components/ui/ColorPickerPopover";
import { InspectorDrawer } from "@/components/inspector/InspectorDrawer";
import { SymbolCard } from "@/components/symbol-card/SymbolCard";
import type { SymbolIcon } from "@/types/symbol";

const sampleIcon: SymbolIcon = {
  iconName: "sfHeart",
  sourceName: "heart",
  family: "heart",
  style: "regular",
  categories: ["shapes"],
  keywords: ["love", "favorite"],
  viewBox: "0 0 20 20",
  svgPathData: [{ d: "M10 18L2 10 10 2l8 8z" }],
};

describe("ColorPickerPopover", () => {
  it("supports hex input commit and keyboard hue control without leaking Escape", async () => {
    const user = userEvent.setup();
    const onChange = vi.fn();
    const outerKeyDown = vi.fn();
    window.addEventListener("keydown", outerKeyDown);

    render(
      <ColorPickerPopover
        color="#0B1A17"
        isCustomActive={false}
        onChange={onChange}
      />
    );

    await user.click(screen.getByRole("button", { name: /custom color spectrum/i }));
    const hexInput = screen.getByRole("textbox", { name: /hex color code/i });
    await user.clear(hexInput);
    await user.type(hexInput, "#30E8C0");
    // Does not commit before Done/blur/Enter
    expect(onChange).not.toHaveBeenCalled();

    const hueSlider = screen.getByRole("slider", { name: /hue/i });
    fireEvent.keyDown(hueSlider, { key: "Home" });
    expect(onChange).toHaveBeenCalledTimes(1);

    fireEvent.keyDown(hexInput, { key: "Escape" });
    expect(screen.queryByRole("dialog", { name: /custom color picker/i })).toBeNull();
    window.removeEventListener("keydown", outerKeyDown);
  });
});

describe("SymbolCard", () => {
  it("renders search highlight and fires inspect, favorite, bulk, and copy callbacks", async () => {
    const user = userEvent.setup();
    const onInspect = vi.fn();
    const onCopyJsx = vi.fn();
    const onToggleFavorite = vi.fn();
    const onToggleBulk = vi.fn();

    const { container, rerender } = render(
      <SymbolCard
        icon={sampleIcon}
        previewSize={36}
        tintColor="#0B1A17"
        searchQuery="hea"
        isCopied={false}
        isFavorite={false}
        bulkMode={false}
        isSelected={false}
        onInspect={onInspect}
        onCopyJsx={onCopyJsx}
        onToggleFavorite={onToggleFavorite}
        onToggleBulk={onToggleBulk}
      />
    );

    expect(container.querySelector("mark.search-hl")?.textContent).toBe("hea");

    await user.click(screen.getByRole("button", { name: "Inspect heart" }));
    expect(onInspect).toHaveBeenCalledWith(sampleIcon);

    await user.click(screen.getByRole("button", { name: /copy jsx/i }));
    expect(onCopyJsx).toHaveBeenCalledTimes(1);

    await user.click(screen.getByRole("button", { name: /save heart to favorites/i }));
    expect(onToggleFavorite).toHaveBeenCalledWith("sfHeart");

    expect(screen.queryByRole("button", { name: "Select heart" })).toBeNull();

    rerender(
      <SymbolCard
        icon={sampleIcon}
        previewSize={36}
        tintColor="#0B1A17"
        searchQuery=""
        isCopied={false}
        isFavorite={false}
        bulkMode={true}
        isSelected={false}
        onInspect={onInspect}
        onCopyJsx={onCopyJsx}
        onToggleFavorite={onToggleFavorite}
        onToggleBulk={onToggleBulk}
      />
    );
    await user.click(container.querySelector('[data-card-main="true"]')!);
    expect(onToggleBulk).toHaveBeenCalledWith("sfHeart");
  });
});

describe("InspectorDrawer", () => {
  function Harness({ source }: { source: "hero" | "grid" }) {
    const bgRef = useRef<HTMLDivElement>(null);
    return (
      <>
        <div ref={bgRef} data-testid="bg">
          Background
        </div>
        <InspectorDrawer
          selectedIcon={sampleIcon}
          inspectorSource={source}
          inspectorIdx={0}
          inspectorCount={3}
          stepDirection={0}
          allSymbolNames={[]}
          inspectorSize={84}
          inspectorColor="#0B1A17"
          inspectorSurface="light"
          showGuides={true}
          isFavorite={true}
          collections={[]}
          backgroundRef={bgRef}
          onClose={vi.fn()}
          onStep={vi.fn()}
          onSelectSymbol={vi.fn()}
          onSizeChange={vi.fn()}
          onColorChange={vi.fn()}
          onSurfaceChange={vi.fn()}
          onToggleGuides={vi.fn()}
          onToggleFavorite={vi.fn()}
          onToggleInCollection={vi.fn()}
          onCopy={vi.fn()}
        />
      </>
    );
  }

  it("shows verified metadata, isolates background, and hides prev/next for hero source", () => {
    const { rerender } = render(<Harness source="hero" />);
    expect(screen.getByTestId("bg")).toHaveAttribute("aria-hidden", "true");
    expect(screen.getByText("love, favorite")).toBeInTheDocument();
    expect(screen.getByText("shapes")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /previous symbol/i })).toBeNull();

    rerender(<Harness source="grid" />);
    expect(screen.getByRole("button", { name: /previous symbol/i })).toBeInTheDocument();
    expect(screen.getByRole("button", { name: /next symbol/i })).toBeInTheDocument();
  });
});
