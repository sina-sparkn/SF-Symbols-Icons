import { useCallback, useState } from "react";
import { MAX_BULK_EXPORT_COUNT } from "@/constants/symbols";
import {
  buildZipBlob,
  sanitizeFilename,
  toJsx,
  toSvg,
  triggerBlobDownload,
} from "@/services/export";
import { getCachedIcon, loadIconsBatch } from "@/services/symbolRepository";

export function useBulkExport({
  bulkSelected,
  inspectorSize,
  inspectorColor,
  onCopy,
  onNotify,
}: {
  bulkSelected: string[];
  inspectorSize: number;
  inspectorColor: string;
  onCopy: (text: string, label: string) => Promise<void>;
  onNotify: (message: string, isError?: boolean) => void;
}) {
  const [exportingZip, setExportingZip] = useState(false);

  const handleExportZip = useCallback(async () => {
    if (bulkSelected.length === 0 || exportingZip) return;
    const cappedSelection = bulkSelected.slice(0, MAX_BULK_EXPORT_COUNT);
    if (bulkSelected.length > MAX_BULK_EXPORT_COUNT) {
      onNotify(
        `Archive capped at ${MAX_BULK_EXPORT_COUNT} symbols per ZIP download`
      );
    }
    setExportingZip(true);
    try {
      const res = await loadIconsBatch(cappedSelection);
      if (res.loaded.length === 0) {
        onNotify("Could not load selected symbols", true);
        return;
      }
      const files: Array<{ name: string; content: string }> = [
        {
          name: "NOTICE.txt",
          content:
            "Exported from Symbol Lab (unaffiliated with Apple Inc.).\n\nArtwork notice: Displayed vector artwork originates from Apple's symbol library and is subject to the Xcode and Apple SDKs Agreement (https://www.apple.com/legal/sla/docs/xcode.pdf). This tool does not grant redistribution or non-Apple-platform usage rights.\n",
        },
      ];
      for (const icon of res.loaded) {
        const base = sanitizeFilename(icon.sourceName);
        files.push({
          name: `svg/${base}.svg`,
          content: toSvg(icon, { size: inspectorSize, color: inspectorColor }),
        });
        files.push({
          name: `jsx/${base}.jsx`,
          content: toJsx(icon, { size: inspectorSize, color: "currentColor" }),
        });
      }
      const blob = buildZipBlob(files);
      triggerBlobDownload(blob, `sf-symbols-${res.loaded.length}.zip`);
      const suffix =
        res.failed.length > 0 ? ` (${res.failed.length} skipped)` : "";
      onNotify(`Exported ${res.loaded.length} symbols${suffix}`);
    } catch (err) {
      onNotify(err instanceof Error ? err.message : "ZIP export failed", true);
    } finally {
      setExportingZip(false);
    }
  }, [bulkSelected, exportingZip, inspectorSize, inspectorColor, onNotify]);

  const handleCopyBulkNames = useCallback(async () => {
    const names = bulkSelected
      .map((id) => getCachedIcon(id)?.sourceName ?? id)
      .join("\n");
    await onCopy(names, `Copied ${bulkSelected.length} names`);
  }, [bulkSelected, onCopy]);

  return { exportingZip, handleExportZip, handleCopyBulkNames };
}
