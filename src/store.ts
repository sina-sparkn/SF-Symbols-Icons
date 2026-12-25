import { create } from "zustand";
import { persist } from "zustand/middleware";
import { Categories, INSPECTOR_SWATCHES } from "./resources";

export type Filters = "All" | "Outline" | "Filled";

const VALID_FILTERS: Filters[] = ["All", "Outline", "Filled"];
const DEFAULT_COLOR = INSPECTOR_SWATCHES[0].value;
const COLOR_TTL_MS = 24 * 60 * 60 * 1000;

type PreferencesState = {
  category: string;
  selectedOption: Filters;
  previewSize: number;
  inspectorSize: number;
  inspectorColor: string;
  inspectorColorSetAt: number | null;
  showGuides: boolean;
  setCategory: (category: string) => void;
  setSelectedOption: (option: Filters) => void;
  setPreviewSize: (size: number) => void;
  setInspectorSize: (size: number) => void;
  setInspectorColor: (color: string) => void;
  toggleGuides: () => void;
};

export const usePreferencesStore = create<PreferencesState>()(
  persist(
    (set) => ({
      category: "accessibility",
      selectedOption: "All",
      previewSize: 36,
      inspectorSize: 84,
      inspectorColor: DEFAULT_COLOR,
      inspectorColorSetAt: null,
      showGuides: true,
      setCategory: (category) =>
        set({
          category: Categories.includes(category) ? category : "accessibility",
        }),
      setSelectedOption: (selectedOption) =>
        set({
          selectedOption: VALID_FILTERS.includes(selectedOption)
            ? selectedOption
            : "All",
        }),
      setPreviewSize: (previewSize) =>
        set({ previewSize: Math.min(72, Math.max(24, previewSize)) }),
      setInspectorSize: (inspectorSize) =>
        set({ inspectorSize: Math.min(140, Math.max(24, inspectorSize)) }),
      setInspectorColor: (inspectorColor) => {
        if (!/^#[0-9a-fA-F]{6}$/.test(inspectorColor)) {
          set({ inspectorColor: DEFAULT_COLOR, inspectorColorSetAt: null });
          return;
        }
        const upper = inspectorColor.toUpperCase();
        set({
          inspectorColor: upper,
          inspectorColorSetAt: upper === DEFAULT_COLOR ? null : Date.now(),
        });
      },
      toggleGuides: () => set((s) => ({ showGuides: !s.showGuides })),
    }),
    {
      name: "sf-symbols-preferences",
      merge: (persisted, current) => {
        const p = (persisted ?? {}) as Partial<PreferencesState>;
        const isColorFresh =
          typeof p.inspectorColor === "string" &&
          /^#[0-9a-fA-F]{6}$/.test(p.inspectorColor) &&
          typeof p.inspectorColorSetAt === "number" &&
          Date.now() - p.inspectorColorSetAt < COLOR_TTL_MS;

        return {
          ...current,
          category:
            typeof p.category === "string" && Categories.includes(p.category)
              ? p.category
              : current.category,
          selectedOption:
            p.selectedOption && VALID_FILTERS.includes(p.selectedOption)
              ? p.selectedOption
              : current.selectedOption,
          previewSize:
            typeof p.previewSize === "number"
              ? Math.min(72, Math.max(24, p.previewSize))
              : current.previewSize,
          inspectorSize:
            typeof p.inspectorSize === "number"
              ? Math.min(140, Math.max(24, p.inspectorSize))
              : current.inspectorSize,
          inspectorColor: isColorFresh
            ? (p.inspectorColor as string).toUpperCase()
            : DEFAULT_COLOR,
          inspectorColorSetAt: isColorFresh
            ? (p.inspectorColorSetAt as number)
            : null,
          showGuides:
            typeof p.showGuides === "boolean" ? p.showGuides : current.showGuides,
        };
      },
    }
  )
);
