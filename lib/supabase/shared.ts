import { SharedHouseholdSettings } from "../supabaseMappers";
import { isSupabaseAuthError } from "../supabaseAuthRetry";
import {
  Account,
  AuthMemberId,
  Category,
  CategoryBudget,
  DebtItem,
  GoldPortfolioState,
  InteriorStudioState,
  InvestmentItem,
  MortgageContract,
  RecurringRule,
  SavingsChallenge,
  SavingsGoal,
  Transaction,
} from "@/types/finance";

export type AccessStatus = "PENDING" | "APPROVED" | "REJECTED" | "SUSPENDED";

export interface CloudUser {
  id: string;
  email: string;
}

export interface CloudProfile {
  id: string;
  email: string;
  displayName: string;
  avatarUrl?: string;
  memberSlot: AuthMemberId;
  householdId: string | null;
  role: "OWNER" | "PARTNER" | null;
  accessStatus: AccessStatus;
  isSystemAdmin: boolean;
  approvedBy?: string | null;
  approvedAt?: string | null;
  updatedAt: string;
}

export interface AdminAccessRequestRow {
  id: string;
  email: string;
  displayName: string;
  memberSlot: AuthMemberId;
  accessStatus: AccessStatus;
  isSystemAdmin: boolean;
  householdId: string | null;
  approvedBy: string | null;
  approvedAt: string | null;
  updatedAt: string;
}

export interface HouseholdMemberInfo {
  userId: string;
  role: "OWNER" | "PARTNER";
  memberSlot: AuthMemberId;
  displayName: string;
  joinedAt: string;
}

export interface HouseholdInfo {
  id: string;
  name: string;
  inviteCode: string;
  stateRevision?: number;
  myRole: "OWNER" | "PARTNER";
  mySlot: AuthMemberId;
  members: HouseholdMemberInfo[];
}

export interface CloudFullData {
  stateRevision?: number;
  categories: Category[];
  accounts: Account[];
  transactions: Transaction[];
  budgets: CategoryBudget[];
  goals: SavingsGoal[];
  debts: DebtItem[];
  investments: InvestmentItem[];
  recurringRules: RecurringRule[];
  savingsChallenges: SavingsChallenge[];
  sharedSettings?: SharedHouseholdSettings;
  skyoneLoan?: MortgageContract;
  goldPortfolio?: GoldPortfolioState;
  interiorStudio?: InteriorStudioState;
}

export interface CloudTablePatch {
  table: string;
  categories?: Category[];
  accounts?: Account[];
  transactions?: Transaction[];
  budgets?: CategoryBudget[];
  goals?: SavingsGoal[];
  debts?: DebtItem[];
  investments?: InvestmentItem[];
  recurringRules?: RecurringRule[];
  savingsChallenges?: SavingsChallenge[];
  sharedSettings?: SharedHouseholdSettings;
  skyoneLoan?: MortgageContract;
  goldPortfolio?: GoldPortfolioState;
  interiorStudio?: InteriorStudioState;
}

export interface MutationExecutionResult {
  ok: boolean;
  conflictResolved?: boolean;
  mergedSkyOneLoan?: MortgageContract;
  mergedGoldPortfolio?: GoldPortfolioState;
  mergedInteriorStudio?: InteriorStudioState;
}

export interface DbHouseholdRow {
  id: string;
  name: string;
  invite_code: string;
  state_revision?: number | null;
  created_by: string;
  created_at: string;
}

export interface DbHouseholdMemberRow {
  household_id: string;
  user_id: string;
  role: string;
  member_slot: string;
  display_name: string;
  joined_at: string;
}

export interface DbProfileRow {
  id: string;
  email: string | null;
  display_name: string;
  avatar_url: string | null;
  member_slot: string;
  household_id: string | null;
  role: string | null;
  access_status?: string | null;
  is_system_admin?: boolean | null;
  approved_by?: string | null;
  approved_at?: string | null;
  created_at?: string;
  updated_at?: string;
}

export interface SupabaseErrorLike {
  code?: string;
  message?: string;
  details?: string;
  hint?: string;
  status?: number;
}

export function normalizeAccessStatus(raw: unknown): AccessStatus {
  if (raw === "APPROVED" || raw === "REJECTED" || raw === "SUSPENDED" || raw === "PENDING") {
    return raw;
  }
  return "PENDING";
}

export function mapDbProfileToCloudProfile(data: DbProfileRow): CloudProfile {
  return {
    id: data.id,
    email: data.email || "",
    displayName: data.display_name || "",
    avatarUrl: data.avatar_url || undefined,
    memberSlot: data.member_slot === "WIFE" ? "WIFE" : "HUSBAND",
    householdId: data.household_id || null,
    role: data.role === "OWNER" ? "OWNER" : data.role === "PARTNER" ? "PARTNER" : null,
    accessStatus: normalizeAccessStatus(data.access_status),
    isSystemAdmin: Boolean(data.is_system_admin),
    approvedBy: data.approved_by || null,
    approvedAt: data.approved_at || null,
    updatedAt: data.updated_at || data.created_at || new Date().toISOString(),
  };
}

export function validateArrayWithZod<T>(
  items: T[],
  schema: { safeParse: (v: unknown) => { success: boolean; data?: T } }
): T[] {
  const valid: T[] = [];
  for (const item of items) {
    const res = schema.safeParse(item);
    if (res.success && res.data) {
      valid.push(res.data);
    }
  }
  return valid;
}

export function isMissingRelationError(err: SupabaseErrorLike | null | undefined): boolean {
  if (!err) return false;
  return (
    err.code === "42P01" ||
    err.code === "PGRST205" ||
    Boolean(
      err.message &&
        /relation .* does not exist|could not find the table|not found in the schema cache/i.test(
          err.message
        )
    )
  );
}

export function isMissingColumnError(err: SupabaseErrorLike | null | undefined): boolean {
  if (!err) return false;
  return (
    err.code === "42703" ||
    err.code === "PGRST204" ||
    Boolean(
      err.message &&
        /column .* does not exist|could not find the .* column/i.test(err.message)
    )
  );
}

export function isMissingFunctionError(err: SupabaseErrorLike | null | undefined): boolean {
  if (!err) return false;
  return (
    err.code === "42883" ||
    err.code === "PGRST202" ||
    Boolean(
      err.message &&
        /function .* does not exist|could not find the function/i.test(err.message)
    )
  );
}

export function isSchemaMismatchError(err: unknown): boolean {
  if (!err || typeof err !== "object") return false;
  const candidate = err as SupabaseErrorLike;
  return isMissingRelationError(candidate) || isMissingColumnError(candidate);
}

export function isAuthSessionError(err: SupabaseErrorLike | null | undefined): boolean {
  return isSupabaseAuthError(err);
}

export function formatSupabaseErrorTag(table: string, err: SupabaseErrorLike): string {
  const code = err.code ? ` (${err.code})` : "";
  return `${table}${code}: ${err.message || "Lỗi truy vấn"}`;
}

export function toSupabaseError(err: SupabaseErrorLike): Error & SupabaseErrorLike {
  const error = new Error(err.message || "Lỗi đồng bộ Supabase") as Error & SupabaseErrorLike;
  if (err.code !== undefined) error.code = err.code;
  if (err.status !== undefined) error.status = err.status;
  if (err.details !== undefined) error.details = err.details;
  if (err.hint !== undefined) error.hint = err.hint;
  return error;
}

// Theo dõi revision mới nhất đã đọc từ server cho 3 bảng JSONB & state_revision của hộ gia đình
const MAX_KNOWN_JSONB_REVISIONS = 100;
export const knownJsonbRevisions = new Map<string, number>();
export const knownHouseholdRevisions = new Map<string, number>();

export function setKnownHouseholdRevision(householdId: string, revision: number): void {
  if (knownHouseholdRevisions.has(householdId)) {
    knownHouseholdRevisions.delete(householdId);
  }
  knownHouseholdRevisions.set(householdId, revision);
  while (knownHouseholdRevisions.size > MAX_KNOWN_JSONB_REVISIONS) {
    const oldest = knownHouseholdRevisions.keys().next().value;
    if (oldest === undefined) break;
    knownHouseholdRevisions.delete(oldest);
  }
}

export function setKnownJsonbRevision(key: string, revision: number): void {
  if (knownJsonbRevisions.has(key)) {
    knownJsonbRevisions.delete(key);
  }
  knownJsonbRevisions.set(key, revision);
  while (knownJsonbRevisions.size > MAX_KNOWN_JSONB_REVISIONS) {
    const oldest = knownJsonbRevisions.keys().next().value;
    if (oldest === undefined) break;
    knownJsonbRevisions.delete(oldest);
  }
}

export function revKey(
  householdId: string,
  table: "skyone_loans" | "gold_portfolios" | "interior_studios",
  id: string
): string {
  return `${householdId}:${table}:${id}`;
}
