import type {
  CoupleReviewStatus,
  FamilyMember,
  TransactionCoupleReview,
  TransactionValueTag,
} from "@/types/finance";

const FEEDBACK_MARKER_REGEX = /\n?⟪hm:(\{[\s\S]*\})⟫\s*$/;

interface PackedFeedbackPayload {
  v?: TransactionValueTag;
  r?: CoupleReviewStatus;
  c?: string;
  by?: FamilyMember;
  at?: string;
}

export const VALUE_TAG_META: Record<
  TransactionValueTag,
  {
    label: string;
    shortLabel: string;
    hint: string;
    textClass: string;
    chipClass: string;
    activeClass: string;
  }
> = {
  WORTH_IT: {
    label: "Đáng tiền",
    shortLabel: "Đáng tiền",
    hint: "Chi tiêu xứng đáng, mang lại giá trị cho gia đình",
    textClass: "text-emerald-700 dark:text-emerald-300",
    chipClass:
      "bg-emerald-50 dark:bg-emerald-500/15 border-emerald-200 dark:border-emerald-500/30 text-emerald-700 dark:text-emerald-300",
    activeClass:
      "bg-emerald-600 border-emerald-600 text-white shadow-xs",
  },
  ESSENTIAL: {
    label: "Thiết yếu",
    shortLabel: "Thiết yếu",
    hint: "Khoản chi cố định hoặc nhu cầu thiết yếu hàng tháng",
    textClass: "text-blue-700 dark:text-blue-300",
    chipClass:
      "bg-blue-50 dark:bg-blue-500/15 border-blue-200 dark:border-blue-500/30 text-blue-700 dark:text-blue-300",
    activeClass:
      "bg-blue-600 border-blue-600 text-white shadow-xs",
  },
  WASTEFUL: {
    label: "Hơi phí",
    shortLabel: "Hơi phí",
    hint: "Nên cân nhắc cắt giảm ở lần sau để tiết kiệm thêm",
    textClass: "text-amber-700 dark:text-amber-300",
    chipClass:
      "bg-amber-50 dark:bg-amber-500/15 border-amber-200 dark:border-amber-500/30 text-amber-800 dark:text-amber-300",
    activeClass:
      "bg-amber-600 border-amber-600 text-white shadow-xs",
  },
};

export const COUPLE_REVIEW_META: Record<
  CoupleReviewStatus,
  {
    label: string;
    shortLabel: string;
    textClass: string;
    activeClass: string;
  }
> = {
  CONFIRMED: {
    label: "Đã xác nhận OK",
    shortLabel: "Đã xác nhận",
    textClass: "text-emerald-700 dark:text-emerald-300",
    activeClass:
      "bg-emerald-600 border-emerald-600 text-white shadow-xs",
  },
  DISCUSS: {
    label: "Cần bàn thêm",
    shortLabel: "Cần trao đổi",
    textClass: "text-amber-700 dark:text-amber-300",
    activeClass:
      "bg-amber-600 border-amber-600 text-white shadow-xs",
  },
};

export function packNoteWithFeedback(
  note?: string | null,
  valueTag?: TransactionValueTag,
  coupleReview?: TransactionCoupleReview
): string | undefined {
  const cleanNote = (note || "").replace(FEEDBACK_MARKER_REGEX, "").trim();

  if (!valueTag && !coupleReview) {
    return cleanNote || undefined;
  }

  const payload: PackedFeedbackPayload = {};
  if (valueTag) payload.v = valueTag;
  if (coupleReview) {
    payload.r = coupleReview.status;
    if (coupleReview.comment?.trim()) {
      payload.c = coupleReview.comment.trim().slice(0, 180);
    }
    if (coupleReview.updatedBy) payload.by = coupleReview.updatedBy;
    if (coupleReview.updatedAt) payload.at = coupleReview.updatedAt;
  }

  const marker = `⟪hm:${JSON.stringify(payload)}⟫`;
  return cleanNote ? `${cleanNote}\n${marker}` : marker;
}

export function unpackNoteWithFeedback(rawNote?: string | null): {
  note?: string;
  valueTag?: TransactionValueTag;
  coupleReview?: TransactionCoupleReview;
} {
  if (!rawNote) return {};
  const match = rawNote.match(FEEDBACK_MARKER_REGEX);
  if (!match) {
    const trimmed = rawNote.trim();
    return trimmed ? { note: trimmed } : {};
  }

  const cleanNote = rawNote.replace(FEEDBACK_MARKER_REGEX, "").trim();
  try {
    const parsed = JSON.parse(match[1]) as PackedFeedbackPayload;
    const valueTag =
      parsed.v === "WORTH_IT" || parsed.v === "ESSENTIAL" || parsed.v === "WASTEFUL"
        ? parsed.v
        : undefined;
    const coupleReview: TransactionCoupleReview | undefined =
      parsed.r === "CONFIRMED" || parsed.r === "DISCUSS"
        ? {
            status: parsed.r,
            comment: parsed.c?.trim() ? parsed.c.trim() : undefined,
            updatedBy:
              parsed.by === "HUSBAND" || parsed.by === "WIFE" || parsed.by === "SHARED"
                ? parsed.by
                : undefined,
            updatedAt: parsed.at || new Date().toISOString(),
          }
        : undefined;

    return {
      note: cleanNote || undefined,
      valueTag,
      coupleReview,
    };
  } catch {
    const trimmed = rawNote.trim();
    return trimmed ? { note: trimmed } : {};
  }
}
