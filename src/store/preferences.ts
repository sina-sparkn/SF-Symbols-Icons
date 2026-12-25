import { create } from "zustand";
import { persist } from "zustand/middleware";
import {
  COLOR_TTL_MS,
  Categories,
  DEFAULT_CATEGORY,
  DEFAULT_TINT_COLOR,
} from "@/constants/symbols";
import type {
  Filters,
  GridDensity,
  InspectorSurface,
  ThemePreference,
} from "@/types/symbol";

const VALID_FILTERS: Filters[] = ["All", "Outline", "Filled"];
const VALID_THEMES: ThemePreference[] = ["light", "dark", "system"];
const VALID_SURFACES: InspectorSurface[] = ["light", "dark"];
const VALID_DENSITIES: GridDensity[] = ["comfortable", "compact"];
const HEX_RE = /^#[0-9a-fA-F]{6}$/;

type PreferencesState = {
  category: string;
  selectedOption: Filters;
  previewSize: number;
  gridDensity: GridDensity;
  inspectorSize: number;
  inspectorColor: string;
  inspectorColorSetAt: number | null;
  inspectorSurface: InspectorSurface;
  showGuides: boolean;
  theme: ThemePreference;
  setCategory: (category: string) => void;
  setSelectedOption: (option: Filters) => void;
  setPreviewSize: (size: number) => void;
  setGridDensity: (density: GridDensity) => void;
  setInspectorSize: (size: number) => void;
  setInspectorColor: (color: string) => void;
  setInspectorSurface: (surface: InspectorSurface) => void;
  setTheme: (theme: ThemePreference) => void;
  toggleGuides: () => void;
};

function sanitizePersisted(
  persisted: Partial<PreferencesState> | undefined,
  current: PreferencesState
): PreferencesState {
  const p = persisted ?? {};
  const isColorFresh =
    typeof p.inspectorColor === "string" &&
    HEX_RE.test(p.inspectorColor) &&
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
      typeof p.previewSize === "number" && Number.isFinite(p.previewSize)
        ? Math.min(72, Math.max(24, p.previewSize))
        : current.previewSize,
    gridDensity:
      p.gridDensity && VALID_DENSITIES.includes(p.gridDensity)
        ? p.gridDensity
        : current.gridDensity,
    inspectorSize:
      typeof p.inspectorSize === "number" && Number.isFinite(p.inspectorSize)
        ? Math.min(140, Math.max(24, p.inspectorSize))
        : current.inspectorSize,
    inspectorColor: isColorFresh
      ? (p.inspectorColor as string).toUpperCase()
      : DEFAULT_TINT_COLOR,
    inspectorColorSetAt: isColorFresh ? (p.inspectorColorSetAt as number) : null,
    inspectorSurface:
      p.inspectorSurface && VALID_SURFACES.includes(p.inspectorSurface)
        ? p.inspectorSurface
        : current.inspectorSurface,
    showGuides:
      typeof p.showGuides === "boolean" ? p.showGuides : current.showGuides,
    theme:
      p.theme && VALID_THEMES.includes(p.theme) ? p.theme : current.theme,
  };
}

export const usePreferencesStore = create<PreferencesState>()(
  persist(
    (set) => ({
      category: DEFAULT_CATEGORY,
      selectedOption: "All",
      previewSize: 36,
      gridDensity: "comfortable",
      inspectorSize: 84,
      inspectorColor: DEFAULT_TINT_COLOR,
      inspectorColorSetAt: null,
      inspectorSurface: "light",
      showGuides: true,
      theme: "system",
      setCategory: (category) =>
        set({
          category: Categories.includes(category) ? category : DEFAULT_CATEGORY,
        }),
      setSelectedOption: (selectedOption) =>
        set({
          selectedOption: VALID_FILTERS.includes(selectedOption)
            ? selectedOption
            : "All",
        }),
      setPreviewSize: (previewSize) =>
        set({
          previewSize: Number.isFinite(previewSize)
            ? Math.min(72, Math.max(24, previewSize))
            : 36,
        }),
      setGridDensity: (gridDensity) =>
        set({
          gridDensity: VALID_DENSITIES.includes(gridDensity)
            ? gridDensity
            : "comfortable",
        }),
      setInspectorSize: (inspectorSize) =>
        set({
          inspectorSize: Number.isFinite(inspectorSize)
            ? Math.min(140, Math.max(24, inspectorSize))
            : 84,
        }),
      setInspectorColor: (inspectorColor) => {
        if (!HEX_RE.test(inspectorColor)) {
          set({ inspectorColor: DEFAULT_TINT_COLOR, inspectorColorSetAt: null });
          return;
        }
        const upper = inspectorColor.toUpperCase();
        set({
          inspectorColor: upper,
          inspectorColorSetAt: upper === DEFAULT_TINT_COLOR ? null : Date.now(),
        });
      },
      setInspectorSurface: (inspectorSurface) =>
        set({
          inspectorSurface: VALID_SURFACES.includes(inspectorSurface)
            ? inspectorSurface
            : "light",
        }),
      setTheme: (theme) =>
        set({ theme: VALID_THEMES.includes(theme) ? theme : "system" }),
      toggleGuides: () => set((s) => ({ showGuides: !s.showGuides })),
    }),
    {
      name: "sf-symbols-preferences",
      version: 2,
      migrate: (persistedState: unknown) => {
        const p = (persistedState ?? {}) as Partial<PreferencesState>;
        return {
          ...p,
          theme: p.theme ?? "system",
          gridDensity: p.gridDensity ?? "comfortable",
          inspectorSurface: p.inspectorSurface ?? "light",
        };
      },
      merge: (persisted, current) =>
        sanitizePersisted(persisted as Partial<PreferencesState> | undefined, current),
    }
  )
);
