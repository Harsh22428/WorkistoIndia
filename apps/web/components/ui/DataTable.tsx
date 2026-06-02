"use client";
import * as React from "react";
import { Icon } from "./Icon";

export type Column<T> = {
  /** Stable key, also used as the default accessor `row[key]`. */
  key: string;
  header: string;
  /** Allow clicking the header to sort by this column. Default false. */
  sortable?: boolean;
  align?: "left" | "right" | "center";
  /** Cell renderer. Defaults to the raw accessor value. */
  render?: (row: T) => React.ReactNode;
  /** Value used for sorting (number | string | Date). Defaults to the accessor. */
  sortValue?: (row: T) => string | number | Date | null | undefined;
  /** Text contributed to the search index for this row. Defaults to the accessor. */
  searchValue?: (row: T) => string | number | null | undefined;
  /** Exclude this column's accessor from the search index (e.g. action columns). */
  noSearch?: boolean;
  className?: string;
};

type Props<T> = {
  columns: Column<T>[];
  rows: T[];
  getRowKey: (row: T) => string | number;
  /** Initial sort. */
  initialSort?: { key: string; dir: "asc" | "desc" };
  pageSize?: number;
  searchPlaceholder?: string;
  /** Hide the search box entirely. */
  searchable?: boolean;
  /** Extra controls rendered on the right of the toolbar (e.g. Export CSV). */
  toolbarRight?: React.ReactNode;
  emptyMessage?: string;
  /** Called whenever the visible (filtered + sorted) rows change — handy for CSV export of exactly what's shown. */
  onVisibleRowsChange?: (rows: T[]) => void;
};

function accessor<T>(row: T, key: string): unknown {
  return (row as Record<string, unknown>)[key];
}

function compare(a: unknown, b: unknown): number {
  const an = a === null || a === undefined;
  const bn = b === null || b === undefined;
  if (an && bn) return 0;
  if (an) return 1; // nulls sort last
  if (bn) return -1;
  if (a instanceof Date || b instanceof Date) {
    return new Date(a as any).getTime() - new Date(b as any).getTime();
  }
  if (typeof a === "number" && typeof b === "number") return a - b;
  return String(a).localeCompare(String(b), undefined, { numeric: true, sensitivity: "base" });
}

export function DataTable<T>({
  columns,
  rows,
  getRowKey,
  initialSort,
  pageSize = 20,
  searchPlaceholder = "Search…",
  searchable = true,
  toolbarRight,
  emptyMessage = "No records found.",
  onVisibleRowsChange,
}: Props<T>) {
  const [query, setQuery] = React.useState("");
  const [sort, setSort] = React.useState<{ key: string; dir: "asc" | "desc" } | null>(initialSort ?? null);
  const [page, setPage] = React.useState(0);

  // Reset to first page whenever the filter or the underlying data changes.
  React.useEffect(() => { setPage(0); }, [query, rows]);

  const searchIndex = React.useCallback(
    (row: T) =>
      columns
        .filter((c) => !c.noSearch)
        .map((c) => {
          const v = c.searchValue ? c.searchValue(row) : accessor(row, c.key);
          return v === null || v === undefined ? "" : String(v);
        })
        .join(" ")
        .toLowerCase(),
    [columns],
  );

  const filtered = React.useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return rows;
    return rows.filter((r) => searchIndex(r).includes(q));
  }, [rows, query, searchIndex]);

  const sorted = React.useMemo(() => {
    if (!sort) return filtered;
    const col = columns.find((c) => c.key === sort.key);
    if (!col) return filtered;
    const get = (row: T) => (col.sortValue ? col.sortValue(row) : (accessor(row, col.key) as any));
    const dir = sort.dir === "asc" ? 1 : -1;
    return [...filtered].sort((a, b) => compare(get(a), get(b)) * dir);
  }, [filtered, sort, columns]);

  React.useEffect(() => { onVisibleRowsChange?.(sorted); }, [sorted, onVisibleRowsChange]);

  const pageCount = Math.max(1, Math.ceil(sorted.length / pageSize));
  const safePage = Math.min(page, pageCount - 1);
  const pageRows = sorted.slice(safePage * pageSize, safePage * pageSize + pageSize);
  const start = sorted.length === 0 ? 0 : safePage * pageSize + 1;
  const end = Math.min(sorted.length, (safePage + 1) * pageSize);

  function toggleSort(key: string) {
    setSort((prev) => {
      if (!prev || prev.key !== key) return { key, dir: "asc" };
      if (prev.dir === "asc") return { key, dir: "desc" };
      return null; // third click clears sort
    });
  }

  return (
    <div className="space-y-3">
      {(searchable || toolbarRight) && (
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          {searchable ? (
            <div className="relative w-full sm:max-w-xs">
              <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-gray-400">
                <Icon.Search size={16} />
              </span>
              <input
                className="input pl-9"
                placeholder={searchPlaceholder}
                value={query}
                onChange={(e) => setQuery(e.target.value)}
                aria-label="Search table"
              />
            </div>
          ) : <span />}
          {toolbarRight}
        </div>
      )}

      <div className="card overflow-x-auto p-0">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b text-left text-gray-500">
              {columns.map((c) => {
                const active = sort?.key === c.key;
                const alignCls = c.align === "right" ? "text-right" : c.align === "center" ? "text-center" : "text-left";
                return (
                  <th
                    key={c.key}
                    scope="col"
                    aria-sort={active ? (sort!.dir === "asc" ? "ascending" : "descending") : undefined}
                    className={`px-3 py-2 font-medium ${alignCls} ${c.className ?? ""}`}
                  >
                    {c.sortable ? (
                      <button
                        type="button"
                        onClick={() => toggleSort(c.key)}
                        className="inline-flex items-center gap-1 hover:text-gray-800"
                      >
                        {c.header}
                        <span className="text-[10px] leading-none text-gray-400">
                          {active ? (sort!.dir === "asc" ? "▲" : "▼") : "↕"}
                        </span>
                      </button>
                    ) : (
                      c.header
                    )}
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {pageRows.map((row) => (
              <tr key={getRowKey(row)} className="border-t last:border-b-0 hover:bg-gray-50/60">
                {columns.map((c) => {
                  const alignCls = c.align === "right" ? "text-right" : c.align === "center" ? "text-center" : "text-left";
                  return (
                    <td key={c.key} className={`px-3 py-2 align-middle ${alignCls} ${c.className ?? ""}`}>
                      {c.render ? c.render(row) : (accessor(row, c.key) as React.ReactNode)}
                    </td>
                  );
                })}
              </tr>
            ))}
            {pageRows.length === 0 && (
              <tr>
                <td colSpan={columns.length} className="px-3 py-8 text-center text-gray-500">
                  {emptyMessage}
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      <div className="flex items-center justify-between text-xs text-gray-500">
        <span>
          {sorted.length === 0 ? "0 results" : `Showing ${start}–${end} of ${sorted.length}`}
        </span>
        <div className="flex items-center gap-2">
          <button
            type="button"
            className="btn-outline btn-sm"
            onClick={() => setPage((p) => Math.max(0, p - 1))}
            disabled={safePage === 0}
          >
            Prev
          </button>
          <span>
            Page {safePage + 1} / {pageCount}
          </span>
          <button
            type="button"
            className="btn-outline btn-sm"
            onClick={() => setPage((p) => Math.min(pageCount - 1, p + 1))}
            disabled={safePage >= pageCount - 1}
          >
            Next
          </button>
        </div>
      </div>
    </div>
  );
}
