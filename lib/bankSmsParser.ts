/**
 * @file bankSmsParser.ts
 * @description Bộ phân tích nhanh tin nhắn SMS / thông báo biến động số dư ngân hàng Việt Nam
 * thành danh sách giao dịch chuẩn để nhập nhanh 1 chạm hoặc nhập hàng loạt.
 */

import type { Account, Category, ExpenseScope, FamilyMember, TransactionType } from "@/types/finance";
import { getTodayIsoDate } from "@/lib/mortgageEngine";

export interface ParsedBankSmsTransaction {
  id: string;
  amount: number;
  type: TransactionType;
  date: string; // YYYY-MM-DD
  accountId: string;
  toAccountId?: string;
  categoryId: string;
  memberId: FamilyMember;
  scope: ExpenseScope;
  bankName: string;
  merchantOrDetail: string;
  note: string;
  confidence: "HIGH" | "MEDIUM";
  rawLine: string;
}

interface BankRule {
  name: string;
  patterns: RegExp[];
  accountKeywords: string[];
}

const BANK_RULES: BankRule[] = [
  {
    name: "VietinBank",
    patterns: [/\bvietinbank\b/i, /\bvietin\b/i, /\bctg\b/i, /\bvtb\b/i],
    accountKeywords: ["vietin", "vtb", "ctg", "vietinbank"],
  },
  {
    name: "BIDV",
    patterns: [/\bbidv\b/i, /\bsmartbanking\b/i],
    accountKeywords: ["bidv", "smartbanking"],
  },
  {
    name: "Vietcombank",
    patterns: [/\bvietcombank\b/i, /\bvcb\b/i, /\bmbvcb\b/i],
    accountKeywords: ["vietcombank", "vcb"],
  },
  {
    name: "Techcombank",
    patterns: [/\btechcombank\b/i, /\btcb\b/i],
    accountKeywords: ["techcombank", "tcb"],
  },
  {
    name: "MB Bank",
    patterns: [/\bmbbank\b/i, /\bmb bank\b/i, /^mb[\s:|]/im],
    accountKeywords: ["mb", "mbbank", "quan doi"],
  },
  {
    name: "ACB",
    patterns: [/\bacb\b/i],
    accountKeywords: ["acb"],
  },
  {
    name: "VPBank",
    patterns: [/\bvpbank\b/i, /\bvpb\b/i],
    accountKeywords: ["vpbank", "vpb"],
  },
  {
    name: "TPBank",
    patterns: [/\btpbank\b/i, /\btpb\b/i],
    accountKeywords: ["tpbank", "tpb"],
  },
  {
    name: "Sacombank",
    patterns: [/\bsacombank\b/i, /\bstb\b/i],
    accountKeywords: ["sacombank", "stb"],
  },
  {
    name: "VIB",
    patterns: [/\bvib\b/i],
    accountKeywords: ["vib"],
  },
  {
    name: "MoMo",
    patterns: [/\bmomo\b/i, /\bvi momo\b/i],
    accountKeywords: ["momo"],
  },
  {
    name: "ZaloPay",
    patterns: [/\bzalopay\b/i],
    accountKeywords: ["zalopay", "zalo"],
  },
];

const SMS_START_REGEX =
  /^(?:vietinbank|vietin|bidv|vietcombank|vcb|techcombank|tcb|mbbank|mb\b|acb|vpbank|tpbank|sacombank|vib|momo|zalopay|sd\s*tk|so\s*du\s*tk|tk\s*\d{2,}|\d{2}[/-]\d{2}[/-]\d{2,4}\s+\d{1,2}:\d{2})/i;

const HAS_AMOUNT_HINT_REGEX =
  /(?:[+-]\s*\d[\d.,]{2,}|\d{1,3}(?:[.,]\d{3})+\s*(?:vnd|vnđ|đ|d\b)?|(?:gd|ps|so\s*tien|chi\s*tieu|thanh\s*toan|nhan)\s*:?\s*[+-]?\s*\d[\d.,]{2,})/i;

function normalizeVietnamese(str: string): string {
  return str
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "D")
    .toLowerCase();
}

function splitSmsChunks(rawText: string): string[] {
  const trimmed = rawText.trim();
  if (!trimmed) return [];

  const blocks = trimmed.split(/\n\s*\n+/);
  const chunks: string[] = [];

  for (const block of blocks) {
    const lines = block
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);

    if (lines.length === 0) continue;

    let current = "";
    for (const line of lines) {
      if (!current) {
        current = line;
        continue;
      }
      const startsNewSms =
        SMS_START_REGEX.test(line) &&
        HAS_AMOUNT_HINT_REGEX.test(current) &&
        (HAS_AMOUNT_HINT_REGEX.test(line) || /\|/.test(line));

      if (startsNewSms) {
        chunks.push(current);
        current = line;
      } else {
        current = `${current} | ${line}`;
      }
    }
    if (current) {
      chunks.push(current);
    }
  }

  return chunks;
}

function parseNumericToken(token: string): number {
  let clean = token.replace(/\s+/g, "");
  // Strip trailing .00 or ,00 decimal fraction
  clean = clean.replace(/[.,]00$/, "");
  // Remove thousand separators (. or ,)
  const digits = clean.replace(/[.,]/g, "");
  const num = Number(digits);
  return Number.isFinite(num) ? Math.round(num) : 0;
}

function extractAmountAndSign(chunk: string): {
  amount: number;
  sign: "+" | "-" | null;
} {
  // Strip balance segments (SD:, SDC:, So du:) so balance isn't mistaken for transaction amount
  const withoutBalance = chunk.replace(
    /(?:\|\s*)?(?:sdc|sd|so\s*du|sodu|avail(?:able)?)\s*:?\s*[+-]?\s*\d[\d.,]*\s*(?:vnd|vnđ|đ|d\b)?/gi,
    " "
  );
  // Also strip date/time tokens so numbers inside dates aren't confused
  const cleaned = withoutBalance
    .replace(/\b\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?\b/g, " ")
    .replace(/\b\d{1,2}:\d{2}(?::\d{2})?\b/g, " ");

  // Priority 1: Explicit labeled amount like "GD: -450,000VND" or "So tien: +25.000.000 đ"
  const labeledMatch = cleaned.match(
    /(?:so\s*tien(?:\s*gd)?|gd|ps|bien\s*dong|chi\s*tieu|thanh\s*toan|nhan\s*duoc|nhan|tong\s*tien)\s*:?\s*([+-])?\s*(\d[\d.,]{2,})\s*(?:vnd|vnđ|đ|d\b)?/i
  );
  if (labeledMatch) {
    const amount = parseNumericToken(labeledMatch[2]);
    if (amount >= 500) {
      const sign = labeledMatch[1] === "+" ? "+" : labeledMatch[1] === "-" ? "-" : null;
      return { amount, sign };
    }
  }

  // Priority 2: Any explicit +/- signed amount (e.g. "-380,000VND", "+5.000.000đ")
  const signedMatch = cleaned.match(
    /(?:^|[\s|:;(])([+-])\s*(\d[\d.,]{2,})\s*(?:vnd|vnđ|đ|d\b)?/i
  );
  if (signedMatch) {
    const amount = parseNumericToken(signedMatch[2]);
    if (amount >= 500) {
      return { amount, sign: signedMatch[1] === "+" ? "+" : "-" };
    }
  }

  // Priority 3: Any formatted currency amount with currency unit
  const currencyMatch = cleaned.match(
    /(\d{1,3}(?:[.,]\d{3})+|\d{4,})\s*(?:vnd|vnđ|đ)\b/i
  );
  if (currencyMatch) {
    const amount = parseNumericToken(currencyMatch[1]);
    if (amount >= 500) {
      return { amount, sign: null };
    }
  }

  return { amount: 0, sign: null };
}

function extractDateIso(chunk: string, defaultDate: string): string {
  const defaultYear = defaultDate.slice(0, 4);

  // YYYY-MM-DD
  const isoMatch = chunk.match(/\b(20\d{2})[-/](\d{1,2})[-/](\d{1,2})\b/);
  if (isoMatch) {
    const [, y, m, d] = isoMatch;
    const mm = Number(m);
    const dd = Number(d);
    if (mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) {
      return `${y}-${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
    }
  }

  // DD/MM/YYYY or DD-MM-YYYY or DD/MM/YY
  const dmyMatch = chunk.match(/\b(\d{1,2})[/-](\d{1,2})[/-](\d{2,4})\b/);
  if (dmyMatch) {
    const dd = Number(dmyMatch[1]);
    const mm = Number(dmyMatch[2]);
    let yyyy = dmyMatch[3];
    if (yyyy.length === 2) yyyy = `20${yyyy}`;
    if (mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) {
      return `${yyyy}-${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
    }
  }

  // DD/MM without year
  const dmMatch = chunk.match(/\b(\d{1,2})[/-](\d{1,2})\b/);
  if (dmMatch) {
    const dd = Number(dmMatch[1]);
    const mm = Number(dmMatch[2]);
    if (mm >= 1 && mm <= 12 && dd >= 1 && dd <= 31) {
      return `${defaultYear}-${String(mm).padStart(2, "0")}-${String(dd).padStart(2, "0")}`;
    }
  }

  return defaultDate;
}

function detectBankName(chunk: string): string {
  const norm = normalizeVietnamese(chunk);
  for (const rule of BANK_RULES) {
    if (rule.patterns.some((p) => p.test(chunk) || p.test(norm))) {
      return rule.name;
    }
  }
  return "Ngân hàng";
}

function extractDetailAndNote(chunk: string): { detail: string; note: string } {
  // Priority: ND: / Noi dung: / Ref / tai ...
  const ndMatch = chunk.match(
    /(?:noi\s*dung|nội\s*dung|nd|content|ref|dien\s*giai|diễn\s*giải)\s*[:.]\s*([^|\n]+)/i
  );
  let detail = ndMatch ? ndMatch[1].trim() : "";

  if (!detail) {
    const atMerchant = chunk.match(
      /\b(?:tại|tai|cho|at)\s+([A-Za-zÀ-ỹ0-9*._\-/\s]{2,50}?)(?=\s+(?:lúc|luc|ngay|ngày|so\s*du|sd\b|\d{2}[/-]\d{2})|[.|,\n]|$)/i
    );
    if (atMerchant) {
      detail = atMerchant[1].trim();
    }
  }

  if (!detail) {
    // Strip balance, account, timestamp, amount prefixes to isolate readable description
    detail = chunk
      .replace(/(?:sdc|sd|so\s*du)\s*:?\s*[+-]?\s*\d[\d.,]*\s*(?:vnd|vnđ|đ)?/gi, "")
      .replace(/(?:tk|tai\s*khoan)\s*:?\s*[\dx*]{3,}/gi, "")
      .replace(/\b\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?(?:\s+\d{1,2}:\d{2}(?::\d{2})?)?\b/g, "")
      .replace(/[+-]?\s*\d[\d.,]{2,}\s*(?:vnd|vnđ|đ)/gi, "")
      .replace(/\|/g, " ")
      .replace(/\s+/g, " ")
      .trim();
  }

  detail = detail
    .replace(/^(?:gd|ps)\s*[:\-]?\s*/i, "")
    .replace(/\b(?:mbvcb|ft)\.\d+\./gi, "")
    .replace(/\s+/g, " ")
    .trim();

  const note = detail.slice(0, 110);
  return { detail, note };
}

function matchAccounts(
  chunk: string,
  bankName: string,
  isCreditCardHint: boolean,
  isCardRepayment: boolean,
  accounts: Account[],
  fallbackMember: FamilyMember
): { accountId: string; toAccountId?: string; memberId: FamilyMember } {
  if (accounts.length === 0) {
    return { accountId: "", memberId: fallbackMember };
  }

  const normChunk = normalizeVietnamese(chunk);
  const bankRule = BANK_RULES.find((b) => b.name === bankName);
  const bankKeywords = bankRule ? bankRule.accountKeywords : [];

  // Extract trailing 3-4 visible digits from masked TK / card numbers (e.g. *4321, xxx888, 19034567890)
  const digitHints: string[] = [];
  const maskMatches = chunk.matchAll(/(?:\*|x{2,}|tk\s*[:\s]?\s*\d{0,10})(\d{3,4})\b/gi);
  for (const m of maskMatches) {
    if (m[1]) digitHints.push(m[1]);
  }

  const scoreAccount = (acc: Account, preferCreditCard: boolean): number => {
    const normName = normalizeVietnamese(acc.name);
    let score = 0;

    for (const kw of bankKeywords) {
      if (normName.includes(kw)) {
        score += 5;
        break;
      }
    }

    for (const hint of digitHints) {
      if (normName.includes(hint)) {
        score += 8;
        break;
      }
    }

    if (preferCreditCard) {
      score += acc.type === "CREDIT_CARD" ? 4 : -2;
    } else {
      score += acc.type !== "CREDIT_CARD" ? 3 : -4;
    }

    if (acc.owner === "HUSBAND" && /\b(chong|husband|anh)\b/.test(normChunk)) score += 3;
    if (acc.owner === "WIFE" && /\b(vo|wife|chi|em)\b/.test(normChunk)) score += 3;
    if (acc.owner === fallbackMember) score += 1;

    return score;
  };

  if (isCardRepayment) {
    const creditCards = accounts.filter((a) => a.type === "CREDIT_CARD");
    const sourceBanks = accounts.filter((a) => a.type !== "CREDIT_CARD");

    const bestSource =
      sourceBanks.slice().sort((a, b) => scoreAccount(b, false) - scoreAccount(a, false))[0] ||
      accounts[0];
    const bestCredit =
      creditCards.slice().sort((a, b) => scoreAccount(b, true) - scoreAccount(a, true))[0];

    const owner = bestSource.owner !== "SHARED" ? bestSource.owner : fallbackMember;
    return {
      accountId: bestSource.id,
      toAccountId: bestCredit?.id,
      memberId: owner,
    };
  }

  const sorted = accounts
    .slice()
    .sort((a, b) => scoreAccount(b, isCreditCardHint) - scoreAccount(a, isCreditCardHint));
  const best = sorted[0];
  const memberId = best.owner !== "SHARED" ? best.owner : fallbackMember;

  return { accountId: best.id, memberId };
}

interface CategoryKeywordRule {
  keywords: RegExp;
  preferredIds: string[];
  nameKeywords: string[];
}

const EXPENSE_CATEGORY_RULES: CategoryKeywordRule[] = [
  {
    keywords: /\b(grabfood|shopeefood|baemin|highlands|starbucks|phuc long|the coffee|cafe|coffee|tra sua|katinat)\b/i,
    preferredIds: ["cat_coffee", "cat_food", "cat_dining"],
    nameKeywords: ["cafe", "an uong", "do uong", "thuc an"],
  },
  {
    keywords: /\b(winmart|bach hoa xanh|coopmart|lotte|aeon|go!|big c|sieu thi|market|thit|rau|ca)\b/i,
    preferredIds: ["cat_groceries", "cat_food"],
    nameKeywords: ["sieu thi", "di cho", "thuc pham", "an uong"],
  },
  {
    keywords: /\b(quan an|nha hang|com|pho|bun|lau|nuong|pizza|kfc|jollibee|mcdonald)\b/i,
    preferredIds: ["cat_food", "cat_dining"],
    nameKeywords: ["an uong", "nha hang"],
  },
  {
    keywords: /\b(evn|dien luc|tien dien|sawaco|tien nuoc|internet|fpt|viettel|vnpt|wifi|gas|phi quan ly)\b/i,
    preferredIds: ["cat_bills", "cat_utilities"],
    nameKeywords: ["hoa don", "dien nuoc", "tien ich"],
  },
  {
    keywords: /\b(grab|be\b|xanh sm|taxi|petrolimex|xang|do xang|gui xe|etc|vepd|cao toc|phat nguoi)\b/i,
    preferredIds: ["cat_transport"],
    nameKeywords: ["di lai", "xang xe", "giao thong"],
  },
  {
    keywords: /\b(shopee|lazada|tiki|tiktok shop|uniqlo|zara|mua sam|dien may)\b/i,
    preferredIds: ["cat_shopping"],
    nameKeywords: ["mua sam", "shopping"],
  },
  {
    keywords: /\b(benh vien|phong kham|nha thuoc|pharmacity|long chau|thuoc|kham benh|y te)\b/i,
    preferredIds: ["cat_health"],
    nameKeywords: ["suc khoe", "y te"],
  },
  {
    keywords: /\b(skyone|phu dong|tra gop|vay|goc lai|thue nha|nha o|noi that)\b/i,
    preferredIds: ["cat_housing", "cat_debt", "cat_bills"],
    nameKeywords: ["nha", "tra no", "vay", "noi that"],
  },
];

const INCOME_CATEGORY_RULES: CategoryKeywordRule[] = [
  {
    keywords: /\b(luong|salary|payroll|thu nhap|thanh toan luong)\b/i,
    preferredIds: ["cat_income_salary", "cat_salary"],
    nameKeywords: ["luong"],
  },
  {
    keywords: /\b(thuong|bonus|hoa hong|commission|co tuc|lai suat|hoan tien|cashback)\b/i,
    preferredIds: ["cat_income_bonus", "cat_income_other"],
    nameKeywords: ["thuong", "dau tu", "khac"],
  },
];

function inferCategoryId(
  detail: string,
  type: TransactionType,
  categories: Category[]
): string {
  const validType: "INCOME" | "EXPENSE" = type === "INCOME" ? "INCOME" : "EXPENSE";
  const pool = categories.filter((c) => c.type === validType && !c.isHidden);
  const fallbackPool = pool.length > 0 ? pool : categories.filter((c) => c.type === validType);
  if (fallbackPool.length === 0) return categories[0]?.id || "cat_expense_other";

  const normDetail = normalizeVietnamese(detail);
  const rules = validType === "INCOME" ? INCOME_CATEGORY_RULES : EXPENSE_CATEGORY_RULES;

  for (const rule of rules) {
    if (!rule.keywords.test(normDetail)) continue;

    for (const id of rule.preferredIds) {
      const exact = fallbackPool.find((c) => c.id === id);
      if (exact) return exact.id;
    }

    const byName = fallbackPool.find((c) => {
      const cn = normalizeVietnamese(c.name);
      return rule.nameKeywords.some((kw) => cn.includes(kw));
    });
    if (byName) return byName.id;
  }

  return (
    fallbackPool.find((c) => c.id.includes("other"))?.id ||
    fallbackPool[0].id
  );
}

/**
 * Phân tích văn bản SMS / thông báo biến động số dư (1 hoặc nhiều tin) thành giao dịch.
 */
export function parseBankSmsMessages(
  rawText: string,
  accounts: Account[],
  categories: Category[],
  fallbackMember: FamilyMember = "HUSBAND",
  defaultDate: string = getTodayIsoDate()
): ParsedBankSmsTransaction[] {
  const chunks = splitSmsChunks(rawText);
  const results: ParsedBankSmsTransaction[] = [];

  chunks.forEach((chunk, index) => {
    const { amount, sign } = extractAmountAndSign(chunk);
    if (amount <= 0) return;

    const norm = normalizeVietnamese(chunk);
    const isCardRepayment =
      /\b(thanh toan the tin dung|tra no the|thanh toan du no|tat toan the|credit card payment)\b/i.test(
        norm
      );
    const isCreditCardHint =
      isCardRepayment ||
      /\b(the tin dung|credit card|tin dung|\bvisa\b|\bjcb\b|\bmastercard\b|the \*\d{3,4})\b/i.test(
        norm
      );

    let type: TransactionType = "EXPENSE";
    if (isCardRepayment) {
      type = "TRANSFER";
    } else if (
      sign === "+" ||
      (sign === null &&
        /\b(nhan duoc|nhan tien|cong tien|hoan tien|thanh toan luong|tra luong|thu nhap|chuyen den)\b/i.test(
          norm
        ))
    ) {
      type = "INCOME";
    } else if (sign === "-") {
      type = "EXPENSE";
    }

    const bankName = detectBankName(chunk);
    const date = extractDateIso(chunk, defaultDate);
    const { detail, note } = extractDetailAndNote(chunk);

    const { accountId, toAccountId, memberId } = matchAccounts(
      chunk,
      bankName,
      isCreditCardHint,
      isCardRepayment,
      accounts,
      fallbackMember
    );

    // If transfer detected but no destination credit card found, fallback to EXPENSE
    if (type === "TRANSFER" && !toAccountId) {
      type = "EXPENSE";
    }

    const categoryId = inferCategoryId(`${detail} ${chunk}`, type, categories);
    const isPersonalHint = /\b(ca nhan|rieng)\b/i.test(norm);
    const scope: ExpenseScope = isPersonalHint ? "PERSONAL" : "FAMILY";

    const cleanNote =
      note ||
      (type === "TRANSFER"
        ? `Thanh toán thẻ ${bankName}`
        : `${type === "INCOME" ? "Nhận tiền" : "Chi"} qua ${bankName}`);

    const confidence: "HIGH" | "MEDIUM" =
      bankName !== "Ngân hàng" && accountId && (sign !== null || isCardRepayment)
        ? "HIGH"
        : "MEDIUM";

    results.push({
      id: `sms_${index}_${amount}_${date}`,
      amount,
      type,
      date,
      accountId,
      toAccountId,
      categoryId,
      memberId,
      scope,
      bankName,
      merchantOrDetail: detail || cleanNote,
      note: cleanNote,
      confidence,
      rawLine: chunk,
    });
  });

  return results;
}
