import { useState } from "react";
import { ChevronRight, FileText, Folder, FolderOpen } from "lucide-react";
import { cn } from "@/lib/utils";

export interface TreeViewElement {
  id: string;
  name: string;
  meta?: string;
  type?: "folder" | "file";
  isSelectable?: boolean;
  children?: TreeViewElement[];
}

interface FileTreeProps {
  elements: TreeViewElement[];
  selectedId?: string | null;
  initialExpandedIds?: string[];
  onSelect?: (element: TreeViewElement) => void;
  className?: string;
}

/**
 * Adapted from the supplied Magic UI FileTree component for navigating
 * real backend Organisations → Projects → Documents → Versions hierarchies.
 */
export function FileTree({
  elements,
  selectedId,
  initialExpandedIds = [],
  onSelect,
  className,
}: FileTreeProps) {
  const [expandedIds, setExpandedIds] = useState<Set<string>>(
    () => new Set(initialExpandedIds),
  );

  const toggleExpand = (id: string) => {
    setExpandedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const renderNode = (node: TreeViewElement, depth: number) => {
    const isFolder = node.type === "folder" || Boolean(node.children?.length);
    const isExpanded = expandedIds.has(node.id);
    const isSelected = selectedId === node.id;

    return (
      <li key={node.id} role="treeitem" aria-expanded={isFolder ? isExpanded : undefined}>
        <button
          type="button"
          onClick={() => {
            if (isFolder) toggleExpand(node.id);
            if (node.isSelectable !== false) onSelect?.(node);
          }}
          style={{ paddingLeft: `${depth * 14 + 8}px` }}
          className={cn(
            "flex w-full items-center gap-1.5 rounded-[6px] py-1.5 pr-2.5 text-left text-[12.5px] transition-colors cursor-pointer",
            isSelected
              ? "bg-[#1D2422] font-medium text-[#F4F3EF]"
              : "text-[#4D5550] hover:bg-[#EFEFE9] hover:text-[#1D2422]",
          )}
        >
          {isFolder ? (
            <>
              <ChevronRight
                className={cn(
                  "h-3.5 w-3.5 shrink-0 transition-transform",
                  isSelected
                    ? "text-[#B8C2BC]"
                    : "text-[#8C938D]",
                  isExpanded && (isSelected ? "rotate-90 text-white" : "rotate-90 text-[#1D2422]"),
                )}
              />
              {isExpanded ? (
                <FolderOpen
                  className={cn(
                    "h-3.5 w-3.5 shrink-0",
                    isSelected ? "text-[#9AB6A3]" : "text-[#5E7C68]",
                  )}
                  strokeWidth={1.75}
                />
              ) : (
                <Folder
                  className={cn(
                    "h-3.5 w-3.5 shrink-0",
                    isSelected ? "text-[#9AB6A3]" : "text-[#5E7C68]",
                  )}
                  strokeWidth={1.75}
                />
              )}
            </>
          ) : (
            <>
              <span className="w-3.5 shrink-0" aria-hidden="true" />
              <FileText
                className={cn(
                  "h-3.5 w-3.5 shrink-0",
                  isSelected ? "text-[#9AB6A3]" : "text-[#7F8680]",
                )}
                strokeWidth={1.75}
              />
            </>
          )}
          <span className="min-w-0 flex-1 truncate">{node.name}</span>
          {node.meta && (
            <span
              className={cn(
                "shrink-0 rounded-[4px] px-1.5 py-0.5 font-mono text-[10.5px] leading-none",
                isSelected
                  ? "bg-white/10 text-[#C8DDD0]"
                  : "bg-[#EFEFE9] text-[#5E6560]",
              )}
            >
              {node.meta}
            </span>
          )}
        </button>

        {isFolder && isExpanded && node.children && node.children.length > 0 && (
          <ul role="group" className="mt-0.5 space-y-0.5">
            {node.children.map((child) => renderNode(child, depth + 1))}
          </ul>
        )}
      </li>
    );
  };

  return (
    <nav
      aria-label="Document hierarchy"
      className={cn(
        "rounded-[10px] border border-[#D5D8D2] bg-[#FAF9F6] p-2 shadow-sheet",
        className,
      )}
    >
      <ul role="tree" className="space-y-0.5">
        {elements.map((el) => renderNode(el, 0))}
      </ul>
    </nav>
  );
}
