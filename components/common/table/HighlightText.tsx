"use client";

import React from "react";

export interface HighlightTextProps {
  text: string;
  query?: string;
  className?: string;
  markClassName?: string;
}

export interface TextSegment {
  text: string;
  highlighted: boolean;
}

function normalizeVietnameseChar(ch: string): string {
  if (ch === "đ") return "d";
  if (ch === "Đ") return "d";
  return ch
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function buildNormalizedIndexMap(input: string): {
  normalized: string;
  originalIndices: number[];
} {
  let normalized = "";
  const originalIndices: number[] = [];

  for (let i = 0; i < input.length; i += 1) {
    const mapped = normalizeVietnameseChar(input[i]);
    for (let j = 0; j < mapped.length; j += 1) {
      normalized += mapped[j];
      originalIndices.push(i);
    }
  }

  return { normalized, originalIndices };
}

export function splitHighlightedSegments(text: string, query: string): TextSegment[] {
  const trimmed = query.trim();
  if (!trimmed || !text) {
    return [{ text, highlighted: false }];
  }

  const { normalized: normText, originalIndices } = buildNormalizedIndexMap(text);
  const { normalized: normQuery } = buildNormalizedIndexMap(trimmed);

  if (!normQuery) {
    return [{ text, highlighted: false }];
  }

  const ranges: Array<[number, number]> = [];
  let searchFrom = 0;

  while (searchFrom <= normText.length - normQuery.length) {
    const matchIndex = normText.indexOf(normQuery, searchFrom);
    if (matchIndex === -1) break;

    const origStart = originalIndices[matchIndex];
    const origEnd = originalIndices[matchIndex + normQuery.length - 1] + 1;
    ranges.push([origStart, origEnd]);
    searchFrom = matchIndex + normQuery.length;
  }

  if (ranges.length === 0) {
    return [{ text, highlighted: false }];
  }

  const segments: TextSegment[] = [];
  let cursor = 0;

  for (const [start, end] of ranges) {
    if (start > cursor) {
      segments.push({ text: text.slice(cursor, start), highlighted: false });
    }
    if (end > start) {
      segments.push({ text: text.slice(start, end), highlighted: true });
    }
    cursor = Math.max(cursor, end);
  }

  if (cursor < text.length) {
    segments.push({ text: text.slice(cursor), highlighted: false });
  }

  return segments;
}

export function HighlightText({
  text,
  query,
  className,
  markClassName = "bg-amber-200/80 dark:bg-amber-500/30 text-slate-900 dark:text-amber-100 rounded-[2px] px-0.5 font-semibold",
}: HighlightTextProps) {
  const trimmedQuery = query?.trim() || "";
  if (!trimmedQuery || !text) {
    return className ? <span className={className}>{text}</span> : <>{text}</>;
  }

  const segments = splitHighlightedSegments(text, trimmedQuery);
  if (segments.length === 1 && !segments[0].highlighted) {
    return className ? <span className={className}>{text}</span> : <>{text}</>;
  }

  return (
    <span className={className}>
      {segments.map((seg, idx) =>
        seg.highlighted ? (
          <mark key={idx} className={markClassName}>
            {seg.text}
          </mark>
        ) : (
          <React.Fragment key={idx}>{seg.text}</React.Fragment>
        )
      )}
    </span>
  );
}
