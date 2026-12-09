import { supabase, isSupabaseConfigured, withSupabaseAuthRetry } from "./supabaseClient";
import {
  DbAccount,
  DbCategory,
  DbCategoryBudget,
  DbDebt,
  DbGoldPortfolio,
  DbHouseholdSettings,
  DbInteriorStudio,
  DbInvestment,
  DbRecurringRule,
  DbSavingsChallenge,
  DbSavingsGoal,
  DbSkyOneLoan,
  DbTransaction,
  SharedHouseholdSettings,
  mapAccountToDb,
  mapBudgetToDb,
  mapCategoryToDb,
  mapDbToAccount,
  mapDbToBudget,
  mapDbToCategory,
  mapDbToDebt,
  mapDbToGoal,
  mapDbToGoldPortfolio,
  mapDbToInteriorStudio,
  mapDbToInvestment,
  mapDbToRecurringRule,
  mapDbToSavingsChallenge,
  mapDbToSharedSettings,
  mapDbToSkyOneLoan,
  mapDbToTransaction,
  mapDebtToDb,
  mapGoalToDb,
  mapGoldPortfolioToDb,
  mapInteriorStudioToDb,
  mapInvestmentToDb,
  mapRecurringRuleToDb,
  mapSavingsChallengeToDb,
  mapSharedSettingsToDb,
  mapSkyOneLoanToDb,
  mapTransactionToDb,
} from "./supabaseMappers";
import { CloudMutation } from "./offlineOutbox";
import {
  StoredAppStateV3,
  mergeGoldPortfolios,
  mergeInteriorStudios,
  mergeSkyOneContracts,
} from "./storage";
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
import {
  AccountSchema,
  BudgetSchema,
  CategorySchema,
  DebtItemSchema,
  InvestmentItemSchema,
  RecurringRuleSchema,
  SavingsChallengeSchema,
  SavingsGoalSchema,
  TransactionSchema,
} from "./validations";
import { executeJsonbCasWrite } from "./jsonbCasSync";
import { isSupabaseAuthError } from "./supabaseAuthRetry";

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
  myRole: "OWNER" | "PARTNER";
  mySlot: AuthMemberId;
  members: HouseholdMemberInfo[];
}

export interface CloudFullData {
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

interface DbHouseholdRow {
  id: string;
  name: string;
  invite_code: string;
  created_by: string;
  created_at: string;
}

interface DbHouseholdMemberRow {
  household_id: string;
  user_id: string;
  role: string;
  member_slot: string;
  display_name: string;
  joined_at: string;
}

interface DbProfileRow {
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

function normalizeAccessStatus(raw: unknown): AccessStatus {
  if (raw === "APPROVED" || raw === "REJECTED" || raw === "SUSPENDED" || raw === "PENDING") {
    return raw;
  }
  return "PENDING";
}

function mapDbProfileToCloudProfile(data: DbProfileRow): CloudProfile {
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

function validateArrayWithZod<T>(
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

interface SupabaseErrorLike {
  code?: string;
  message?: string;
  details?: string;
  hint?: string;
  status?: number;
}

function isMissingRelationError(err: SupabaseErrorLike | null | undefined): boolean {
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

function isMissingColumnError(err: SupabaseErrorLike | null | undefined): boolean {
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

function isMissingFunctionError(err: SupabaseErrorLike | null | undefined): boolean {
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

function isAuthSessionError(err: SupabaseErrorLike | null | undefined): boolean {
  return isSupabaseAuthError(err);
}

function formatSupabaseErrorTag(table: string, err: SupabaseErrorLike): string {
  const code = err.code ? ` (${err.code})` : "";
  return `${table}${code}: ${err.message || "Lỗi truy vấn"}`;
}

function toSupabaseError(err: SupabaseErrorLike): Error & SupabaseErrorLike {
  const error = new Error(err.message || "Lỗi đồng bộ Supabase") as Error & SupabaseErrorLike;
  if (err.code !== undefined) error.code = err.code;
  if (err.status !== undefined) error.status = err.status;
  if (err.details !== undefined) error.details = err.details;
  if (err.hint !== undefined) error.hint = err.hint;
  return error;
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

// Theo dõi revision mới nhất đã đọc từ server cho 3 bảng JSONB theo hộ gia đình (có giới hạn trần chống phình RAM)
const MAX_KNOWN_JSONB_REVISIONS = 100;
const knownJsonbRevisions = new Map<string, number>();

function setKnownJsonbRevision(key: string, revision: number): void {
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

function revKey(
  householdId: string,
  table: "skyone_loans" | "gold_portfolios" | "interior_studios",
  id: string
): string {
  return `${householdId}:${table}:${id}`;
}

// Bộ điều phối làm mới phiên JWT dùng chung (Single-Flight) từ supabaseClient
const withAuthRetry = withSupabaseAuthRetry;

export const supabaseService = {
  // -------------------------------------------------------------------------
  // 1. AUTHENTICATION
  // -------------------------------------------------------------------------
  async getCurrentSessionUser(): Promise<CloudUser | null> {
    if (!isSupabaseConfigured || !supabase) return null;
    const { data, error } = await supabase.auth.getSession();
    if (error || !data.session?.user) return null;
    return {
      id: data.session.user.id,
      email: data.session.user.email || "",
    };
  },

  onAuthChange(callback: (user: CloudUser | null, event?: string) => void): () => void {
    if (!isSupabaseConfigured || !supabase) return () => {};
    const { data } = supabase.auth.onAuthStateChange((event, session) => {
      if (session?.user) {
        callback(
          {
            id: session.user.id,
            email: session.user.email || "",
          },
          event
        );
      } else {
        callback(null, event);
      }
    });
    return () => data.subscription.unsubscribe();
  },

  async signInWithPassword(
    email: string,
    password: string
  ): Promise<{ user?: CloudUser; error?: string }> {
    if (!isSupabaseConfigured || !supabase) {
      return { error: "Supabase chưa được cấu hình biến môi trường." };
    }
    const { data, error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error || !data.user) {
      return { error: error?.message || "Đăng nhập thất bại." };
    }
    return {
      user: {
        id: data.user.id,
        email: data.user.email || email.trim(),
      },
    };
  },

  async signUpWithPassword(
    email: string,
    password: string,
    profileMeta?: { displayName?: string; memberSlot?: AuthMemberId }
  ): Promise<{
    user?: CloudUser;
    needsEmailConfirm?: boolean;
    alreadyRegistered?: boolean;
    error?: string;
  }> {
    if (!isSupabaseConfigured || !supabase) {
      return { error: "Supabase chưa được cấu hình biến môi trường." };
    }
    const cleanEmail = email.trim();
    const displayName =
      profileMeta?.displayName?.trim() || cleanEmail.split("@")[0] || "Thành viên";
    const memberSlot: AuthMemberId =
      profileMeta?.memberSlot === "WIFE" ? "WIFE" : "HUSBAND";

    const { data, error } = await supabase.auth.signUp({
      email: cleanEmail,
      password,
      options: {
        emailRedirectTo: typeof window !== "undefined" ? window.location.origin : undefined,
        data: {
          display_name: displayName,
          member_slot: memberSlot,
        },
      },
    });
    if (error) {
      return { error: error.message };
    }
    if (
      data.user &&
      !data.session &&
      Array.isArray(data.user.identities) &&
      data.user.identities.length === 0
    ) {
      return {
        user: { id: data.user.id, email: data.user.email || cleanEmail },
        alreadyRegistered: true,
      };
    }
    if (data.user && !data.session) {
      return {
        user: { id: data.user.id, email: data.user.email || cleanEmail },
        needsEmailConfirm: true,
      };
    }
    if (data.user) {
      return {
        user: { id: data.user.id, email: data.user.email || cleanEmail },
      };
    }
    return { error: "Không thể tạo tài khoản mới." };
  },

  async resendConfirmationEmail(
    email: string
  ): Promise<{ success: boolean; error?: string }> {
    if (!isSupabaseConfigured || !supabase) {
      return { success: false, error: "Supabase chưa được cấu hình." };
    }
    const { error } = await supabase.auth.resend({
      type: "signup",
      email: email.trim(),
      options: {
        emailRedirectTo: typeof window !== "undefined" ? window.location.origin : undefined,
      },
    });
    if (error) {
      return { success: false, error: error.message };
    }
    return { success: true };
  },

  async sendMagicLink(email: string): Promise<{ success: boolean; error?: string }> {
    if (!isSupabaseConfigured || !supabase) {
      return { success: false, error: "Supabase chưa được cấu hình." };
    }
    const { error } = await supabase.auth.signInWithOtp({
      email: email.trim(),
      options: {
        emailRedirectTo: typeof window !== "undefined" ? window.location.origin : undefined,
      },
    });
    if (error) {
      return { success: false, error: error.message };
    }
    return { success: true };
  },

  async requestPasswordReset(email: string): Promise<{ success: boolean; error?: string }> {
    if (!isSupabaseConfigured || !supabase) {
      return { success: false, error: "Supabase chưa được cấu hình." };
    }
    const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
      redirectTo: typeof window !== "undefined" ? window.location.origin : undefined,
    });
    if (error) {
      const msg = error.message || "";
      if (/rate\s*limit|too many|429/i.test(msg)) {
        return {
          success: false,
          error: "Bạn vừa yêu cầu gửi email liên tiếp. Vui lòng đợi khoảng 60 giây rồi thử lại.",
        };
      }
      return { success: false, error: msg || "Không gửi được email đặt lại mật khẩu." };
    }
    return { success: true };
  },

  async updateUserPassword(newPassword: string): Promise<{ success: boolean; error?: string }> {
    if (!isSupabaseConfigured || !supabase) {
      return { success: false, error: "Supabase chưa được cấu hình." };
    }
    const { error } = await supabase.auth.updateUser({
      password: newPassword,
    });
    if (error) {
      const msg = error.message || "";
      if (/same password|different from the old password/i.test(msg)) {
        return {
          success: false,
          error: "Mật khẩu mới cần khác với mật khẩu hiện tại.",
        };
      }
      if (/weak|at least/i.test(msg)) {
        return {
          success: false,
          error: "Mật khẩu mới cần đủ mạnh (tối thiểu 6 ký tự).",
        };
      }
      return { success: false, error: msg || "Không thể cập nhật mật khẩu mới." };
    }
    return { success: true };
  },

  async signOut(): Promise<void> {
    knownJsonbRevisions.clear();
    if (!isSupabaseConfigured || !supabase) return;
    await supabase.auth.signOut();
  },

  // -------------------------------------------------------------------------
  // 2. USER PROFILE, HOUSEHOLD & INVITE CODE PAIRING
  // -------------------------------------------------------------------------
  async fetchMyProfile(userId: string): Promise<CloudProfile | null> {
    if (!isSupabaseConfigured || !supabase) return null;
    const db = supabase;

    const { data, error } = await withAuthRetry(async () =>
      db
        .from("profiles")
        .select("*")
        .eq("id", userId)
        .maybeSingle<DbProfileRow>()
    );

    if (error || !data) return null;

    return mapDbProfileToCloudProfile(data);
  },

  async updateMyProfile(
    userId: string,
    patch: { displayName?: string; avatarUrl?: string; memberSlot?: AuthMemberId }
  ): Promise<CloudProfile | null> {
    if (!isSupabaseConfigured || !supabase) return null;
    const db = supabase;

    const payload: Record<string, unknown> = {
      updated_at: new Date().toISOString(),
    };
    if (patch.displayName !== undefined) payload.display_name = patch.displayName.trim();
    if (patch.avatarUrl !== undefined) payload.avatar_url = patch.avatarUrl || null;
    if (patch.memberSlot !== undefined) payload.member_slot = patch.memberSlot;

    const { data, error } = await withAuthRetry(async () =>
      db
        .from("profiles")
        .update(payload)
        .eq("id", userId)
        .select("*")
        .single<DbProfileRow>()
    );

    if (error || !data) return null;

    return mapDbProfileToCloudProfile(data);
  },

  subscribeMyProfileChanges(
    userId: string,
    onProfileChange: (profile: CloudProfile | null) => void,
    options?: { onReconnectRecover?: () => void }
  ): () => void {
    if (!isSupabaseConfigured || !supabase) return () => {};
    const client = supabase;
    let hadChannelError = false;
    const channel = client.channel(`profile_watch_${userId}`);
    channel.on(
      "postgres_changes",
      {
        event: "*",
        schema: "public",
        table: "profiles",
        filter: `id=eq.${userId}`,
      },
      async () => {
        const latest = await supabaseService.fetchMyProfile(userId);
        onProfileChange(latest);
      }
    );
    channel.subscribe((status) => {
      if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
        hadChannelError = true;
      } else if (status === "SUBSCRIBED" && hadChannelError) {
        hadChannelError = false;
        options?.onReconnectRecover?.();
      }
    });
    return () => {
      void client.removeChannel(channel);
    };
  },

  async claimInitialAdminIfEligible(): Promise<{
    claimed: boolean;
    accessStatus: AccessStatus;
    isSystemAdmin: boolean;
  }> {
    if (!isSupabaseConfigured || !supabase) {
      return { claimed: false, accessStatus: "PENDING", isSystemAdmin: false };
    }
    const db = supabase;
    const { data, error } = await withAuthRetry(async () =>
      db.rpc("claim_initial_admin_if_eligible")
    );
    if (error || !data) {
      return { claimed: false, accessStatus: "PENDING", isSystemAdmin: false };
    }
    const row = (Array.isArray(data) ? data[0] : data) as Record<string, unknown> | undefined;
    const accessStatus = normalizeAccessStatus(row?.access_status);
    const isSystemAdmin = Boolean(row?.is_system_admin);
    return {
      claimed: Boolean(isSystemAdmin && accessStatus === "APPROVED"),
      accessStatus,
      isSystemAdmin,
    };
  },

  async adminListAccessRequests(): Promise<{
    rows: AdminAccessRequestRow[];
    error?: string;
  }> {
    if (!isSupabaseConfigured || !supabase) {
      return { rows: [], error: "Supabase chưa được cấu hình." };
    }
    const db = supabase;
    const { data, error } = await withAuthRetry(async () =>
      db.rpc("admin_list_access_requests")
    );
    if (error) {
      return { rows: [], error: error.message };
    }
    const list = ((data || []) as DbProfileRow[]).map((r) => ({
      id: r.id,
      email: r.email || "",
      displayName: r.display_name || "",
      memberSlot: (r.member_slot === "WIFE" ? "WIFE" : "HUSBAND") as AuthMemberId,
      accessStatus: normalizeAccessStatus(r.access_status),
      isSystemAdmin: Boolean(r.is_system_admin),
      householdId: r.household_id || null,
      approvedBy: r.approved_by || null,
      approvedAt: r.approved_at || null,
      updatedAt: r.updated_at || r.created_at || new Date().toISOString(),
    }));
    return { rows: list };
  },

  async adminSetUserAccessStatus(
    targetUserId: string,
    nextStatus: AccessStatus
  ): Promise<{ success: boolean; error?: string }> {
    if (!isSupabaseConfigured || !supabase) {
      return { success: false, error: "Supabase chưa được cấu hình." };
    }
    const db = supabase;
    const { error } = await withAuthRetry(async () =>
      db.rpc("admin_set_user_access_status", {
        p_target_user_id: targetUserId,
        p_status: nextStatus,
      })
    );
    if (error) {
      return { success: false, error: error.message };
    }
    return { success: true };
  },

  async fetchMyHousehold(userId: string): Promise<HouseholdInfo | null> {
    if (!isSupabaseConfigured || !supabase) return null;
    const db = supabase;

    const { data: myMembership, error: memberErr } = await withAuthRetry(async () =>
      db
        .from("household_members")
        .select("*")
        .eq("user_id", userId)
        .maybeSingle<DbHouseholdMemberRow>()
    );

    if (memberErr || !myMembership) return null;

    const [hhRes, membersRes] = await withAuthRetry(
      async () =>
        Promise.all([
          db
            .from("households")
            .select("*")
            .eq("id", myMembership.household_id)
            .single<DbHouseholdRow>(),
          db
            .from("household_members")
            .select("*")
            .eq("household_id", myMembership.household_id)
            .order("joined_at", { ascending: true }),
        ]),
      {
        extractError: ([hh, mems]) =>
          isAuthSessionError(hh.error) ? hh.error : isAuthSessionError(mems.error) ? mems.error : null,
      }
    );

    if (hhRes.error || !hhRes.data) return null;

    const members: HouseholdMemberInfo[] = ((membersRes.data || []) as DbHouseholdMemberRow[]).map(
      (m) => ({
        userId: m.user_id,
        role: m.role === "OWNER" ? "OWNER" : "PARTNER",
        memberSlot: m.member_slot === "WIFE" ? "WIFE" : "HUSBAND",
        displayName: m.display_name || (m.member_slot === "WIFE" ? "Thành viên 2" : "Thành viên 1"),
        joinedAt: m.joined_at,
      })
    );

    return {
      id: hhRes.data.id,
      name: hhRes.data.name,
      inviteCode: hhRes.data.invite_code,
      myRole: myMembership.role === "OWNER" ? "OWNER" : "PARTNER",
      mySlot: myMembership.member_slot === "WIFE" ? "WIFE" : "HUSBAND",
      members,
    };
  },

  async createHousehold(
    name: string,
    memberSlot: AuthMemberId,
    displayName: string
  ): Promise<{ household?: DbHouseholdRow; error?: string }> {
    if (!isSupabaseConfigured || !supabase) {
      return { error: "Supabase chưa được cấu hình." };
    }
    const db = supabase;
    const { data, error } = await withAuthRetry(async () =>
      db.rpc("create_household", {
        p_name: name,
        p_member_slot: memberSlot,
        p_display_name: displayName,
      })
    );
    if (error || !data) {
      return { error: error?.message || "Không thể tạo Tổ ấm Cloud." };
    }
    return { household: data as DbHouseholdRow };
  },

  async joinHouseholdByCode(
    inviteCode: string,
    memberSlot: AuthMemberId,
    displayName: string
  ): Promise<{ household?: DbHouseholdRow; error?: string }> {
    if (!isSupabaseConfigured || !supabase) {
      return { error: "Supabase chưa được cấu hình." };
    }
    const db = supabase;
    const { data, error } = await withAuthRetry(async () =>
      db.rpc("join_household_by_code", {
        p_invite_code: inviteCode,
        p_member_slot: memberSlot,
        p_display_name: displayName,
      })
    );
    if (error || !data) {
      return { error: error?.message || "Mã mời không hợp lệ hoặc đã hết hạn." };
    }
    return { household: data as DbHouseholdRow };
  },

  async regenerateInviteCode(
    householdId: string
  ): Promise<{ inviteCode?: string; error?: string }> {
    if (!isSupabaseConfigured || !supabase) {
      return { error: "Supabase chưa được cấu hình." };
    }
    const db = supabase;
    const { data, error } = await withAuthRetry(async () =>
      db.rpc("regenerate_invite_code", {
        p_household_id: householdId,
      })
    );
    if (error || !data) {
      return { error: error?.message || "Không thể tạo mới mã mời." };
    }
    return { inviteCode: String(data) };
  },

  async leaveHousehold(householdId: string): Promise<{ success: boolean; error?: string }> {
    if (!isSupabaseConfigured || !supabase) {
      return { success: false, error: "Supabase chưa được cấu hình." };
    }
    const db = supabase;
    const { error } = await withAuthRetry(async () =>
      db.rpc("leave_household", {
        p_household_id: householdId,
      })
    );
    if (error) {
      return { success: false, error: error.message };
    }
    return { success: true };
  },

  // -------------------------------------------------------------------------
  // 3. DATA FETCH & FULL PUSH (HOUSEHOLD-SCOPED)
  // -------------------------------------------------------------------------
  async fetchAllData(householdId: string): Promise<CloudFullData | null> {
    if (!isSupabaseConfigured || !supabase) return null;
    const db = supabase;

    let queryResults;
    try {
      queryResults = await withAuthRetry(
        async () =>
          Promise.all([
            db.from("categories").select("*").eq("household_id", householdId),
            db.from("accounts").select("*").eq("household_id", householdId),
            db
              .from("transactions")
              .select("*")
              .eq("household_id", householdId)
              .order("date", { ascending: false }),
            db.from("category_budgets").select("*").eq("household_id", householdId),
            db.from("savings_goals").select("*").eq("household_id", householdId),
            db.from("debts").select("*").eq("household_id", householdId),
            db.from("investments").select("*").eq("household_id", householdId),
            db.from("recurring_rules").select("*").eq("household_id", householdId),
            db.from("savings_challenges").select("*").eq("household_id", householdId),
            db
              .from("skyone_loans")
              .select("*")
              .eq("household_id", householdId)
              .order("updated_at", { ascending: false })
              .limit(1),
            db
              .from("household_settings")
              .select("*")
              .eq("household_id", householdId)
              .maybeSingle<DbHouseholdSettings>(),
            db
              .from("gold_portfolios")
              .select("*")
              .eq("household_id", householdId)
              .order("updated_at", { ascending: false })
              .limit(1),
            db
              .from("interior_studios")
              .select("*")
              .eq("household_id", householdId)
              .order("updated_at", { ascending: false })
              .limit(1),
          ]),
        {
          extractError: (results) =>
            results.find((item) => isAuthSessionError(item.error))?.error ?? null,
        }
      );
    } catch (networkErr) {
      console.warn("[Supabase fetchAllData] Lỗi kết nối mạng, giữ chế độ Offline-First:", networkErr);
      return null;
    }

    const [
      catRes,
      accRes,
      txRes,
      budgetRes,
      goalRes,
      debtRes,
      invRes,
      recRes,
      challengeRes,
      skyRes,
      setRes,
      goldRes,
      interiorRes,
    ] = queryResults;

    const coreChecks: Array<{ table: string; error: SupabaseErrorLike | null }> = [
      { table: "categories", error: catRes.error },
      { table: "accounts", error: accRes.error },
      { table: "transactions", error: txRes.error },
      { table: "category_budgets", error: budgetRes.error },
      { table: "savings_goals", error: goalRes.error },
      { table: "debts", error: debtRes.error },
      { table: "investments", error: invRes.error },
    ];

    const optionalChecks: Array<{ table: string; error: SupabaseErrorLike | null }> = [
      { table: "recurring_rules", error: recRes.error },
      { table: "savings_challenges", error: challengeRes.error },
      { table: "skyone_loans", error: skyRes.error },
      { table: "household_settings", error: setRes.error },
      { table: "gold_portfolios", error: goldRes.error },
      { table: "interior_studios", error: interiorRes.error },
    ];

    const missingCoreTables = coreChecks.filter(
      (item) => item.error && isMissingRelationError(item.error)
    );
    if (missingCoreTables.length > 0) {
      console.warn(
        "[Supabase fetchAllData] Schema Supabase chưa đầy đủ, tạm giữ dữ liệu cục bộ:",
        missingCoreTables.map((item) => item.table)
      );
      return null;
    }

    const fatalFailures: string[] = [];
    for (const item of coreChecks) {
      if (item.error) {
        fatalFailures.push(formatSupabaseErrorTag(item.table, item.error));
      }
    }
    for (const item of optionalChecks) {
      if (item.error && !isMissingRelationError(item.error)) {
        fatalFailures.push(formatSupabaseErrorTag(item.table, item.error));
      }
    }

    if (fatalFailures.length > 0) {
      console.warn("[Supabase fetchAllData] Lỗi tải bảng:", fatalFailures);
      throw new Error(
        `Không thể tải dữ liệu đồng bộ từ Supabase (${fatalFailures[0]}).`
      );
    }

    const categories = validateArrayWithZod(
      ((catRes.data || []) as DbCategory[]).map(mapDbToCategory),
      CategorySchema
    );
    const accounts = validateArrayWithZod(
      ((accRes.data || []) as DbAccount[]).map(mapDbToAccount),
      AccountSchema
    );
    const transactions = validateArrayWithZod(
      ((txRes.data || []) as DbTransaction[]).map(mapDbToTransaction),
      TransactionSchema
    );
    const budgets = validateArrayWithZod(
      ((budgetRes.data || []) as DbCategoryBudget[]).map(mapDbToBudget),
      BudgetSchema
    );
    const goals = validateArrayWithZod(
      ((goalRes.data || []) as DbSavingsGoal[]).map(mapDbToGoal),
      SavingsGoalSchema
    );
    const debts = validateArrayWithZod(
      ((debtRes.data || []) as DbDebt[]).map(mapDbToDebt),
      DebtItemSchema
    );
    const investments = validateArrayWithZod(
      ((invRes.data || []) as DbInvestment[]).map(mapDbToInvestment),
      InvestmentItemSchema
    );
    const recurringRules = !recRes.error
      ? validateArrayWithZod(
          ((recRes.data || []) as DbRecurringRule[]).map(mapDbToRecurringRule),
          RecurringRuleSchema
        )
      : [];
    const savingsChallenges = !challengeRes.error
      ? validateArrayWithZod(
          ((challengeRes.data || []) as DbSavingsChallenge[]).map(mapDbToSavingsChallenge),
          SavingsChallengeSchema
        )
      : [];

    const skyRow = !skyRes.error
      ? ((skyRes.data || [])[0] as DbSkyOneLoan | undefined)
      : undefined;
    if (skyRow && typeof skyRow.revision === "number") {
      setKnownJsonbRevision(revKey(householdId, "skyone_loans", skyRow.id), skyRow.revision);
    }
    const rawSkyOne = skyRow ? mapDbToSkyOneLoan(skyRow) : null;
    const skyoneLoan = rawSkyOne ?? undefined;

    const goldRow = !goldRes.error
      ? ((goldRes.data || [])[0] as DbGoldPortfolio | undefined)
      : undefined;
    if (goldRow && typeof goldRow.revision === "number") {
      setKnownJsonbRevision(revKey(householdId, "gold_portfolios", goldRow.id), goldRow.revision);
    }
    const goldPortfolio = goldRow ? (mapDbToGoldPortfolio(goldRow) ?? undefined) : undefined;

    const interiorRow = !interiorRes.error
      ? ((interiorRes.data || [])[0] as DbInteriorStudio | undefined)
      : undefined;
    if (interiorRow && typeof interiorRow.revision === "number") {
      setKnownJsonbRevision(
        revKey(householdId, "interior_studios", interiorRow.id),
        interiorRow.revision
      );
    }
    const interiorStudio = interiorRow
      ? (mapDbToInteriorStudio(interiorRow) ?? undefined)
      : undefined;

    const sharedSettings =
      !setRes.error && setRes.data
        ? mapDbToSharedSettings(setRes.data)
        : undefined;

    return {
      categories,
      accounts,
      transactions,
      budgets,
      goals,
      debts,
      investments,
      recurringRules,
      savingsChallenges,
      sharedSettings,
      skyoneLoan,
      goldPortfolio,
      interiorStudio,
    };
  },

  async pushFullState(householdId: string, state: StoredAppStateV3): Promise<boolean> {
    if (!isSupabaseConfigured || !supabase) return false;
    const db = supabase;

    // Ưu tiên RPC nguyên tử 1 transaction (push_full_household_state) chống split-brain
    const atomicPayload = {
      categories: state.categories.map((c) => mapCategoryToDb(c, householdId)),
      accounts: state.accounts.map((a) => mapAccountToDb(a, householdId)),
      transactions: state.transactions.map((t) => mapTransactionToDb(t, householdId)),
      budgets: state.budgets.map((b) => mapBudgetToDb(b, householdId)),
      goals: state.goals.map((g) => mapGoalToDb(g, householdId)),
      debts: state.debts.map((d) => mapDebtToDb(d, householdId)),
      investments: state.investments.map((i) => mapInvestmentToDb(i, householdId)),
      recurringRules: state.recurringRules.map((r) => mapRecurringRuleToDb(r, householdId)),
      savingsChallenges: (state.savingsChallenges ?? []).map((c) =>
        mapSavingsChallengeToDb(c, householdId)
      ),
      settings: mapSharedSettingsToDb(state.settings, householdId),
      skyoneLoan: state.skyoneLoan ? mapSkyOneLoanToDb(state.skyoneLoan, householdId) : null,
      goldPortfolio: state.goldPortfolio
        ? mapGoldPortfolioToDb(state.goldPortfolio, householdId)
        : null,
      interiorStudio: state.interiorStudio
        ? mapInteriorStudioToDb(state.interiorStudio, householdId)
        : null,
    };

    const rpcRes = await withAuthRetry(async () =>
      db.rpc("push_full_household_state", {
        p_household_id: householdId,
        p_payload: atomicPayload,
      })
    );

    if (!rpcRes.error) {
      const rpcData = (rpcRes.data || {}) as {
        skyoneRevision?: unknown;
        goldRevision?: unknown;
        interiorRevision?: unknown;
      };
      if (typeof rpcData.skyoneRevision === "number") {
        setKnownJsonbRevision(
          revKey(householdId, "skyone_loans", state.skyoneLoan?.id || "skyone_default"),
          rpcData.skyoneRevision
        );
      }
      if (typeof rpcData.goldRevision === "number") {
        setKnownJsonbRevision(
          revKey(householdId, "gold_portfolios", "gold_default"),
          rpcData.goldRevision
        );
      }
      if (typeof rpcData.interiorRevision === "number") {
        setKnownJsonbRevision(
          revKey(householdId, "interior_studios", "interior_a12a07"),
          rpcData.interiorRevision
        );
      }
      return true;
    }

    if (!isMissingFunctionError(rpcRes.error)) {
      throw new Error(rpcRes.error.message || "Lỗi đồng bộ nguyên tử dữ liệu lên Cloud.");
    }

    const deleteMissingById = async (
      table:
        | "categories"
        | "accounts"
        | "transactions"
        | "savings_goals"
        | "debts"
        | "investments"
        | "recurring_rules",
      keepIds: string[]
    ): Promise<{ error: SupabaseErrorLike | null }> => {
      const existing = await db.from(table).select("id").eq("household_id", householdId);
      if (existing.error) return { error: existing.error };
      const keepSet = new Set(keepIds);
      const staleIds = ((existing.data || []) as Array<{ id: string }>)
        .map((r) => r.id)
        .filter((id) => !keepSet.has(id));
      if (staleIds.length === 0) return { error: null };
      const del = await db
        .from(table)
        .delete()
        .eq("household_id", householdId)
        .in("id", staleIds);
      return { error: del.error };
    };

    const deleteMissingBudgets = async (
      budgets: CategoryBudget[]
    ): Promise<{ error: SupabaseErrorLike | null }> => {
      const existing = await db
        .from("category_budgets")
        .select("category_id,month")
        .eq("household_id", householdId);
      if (existing.error) return { error: existing.error };
      const keepSet = new Set(budgets.map((b) => `${b.categoryId}::${b.month}`));
      const staleRows = ((existing.data || []) as Array<{ category_id: string; month: string }>)
        .filter((r) => !keepSet.has(`${r.category_id}::${r.month}`));
      if (staleRows.length === 0) return { error: null };
      const delResults = await Promise.all(
        staleRows.map((stale) =>
          db
            .from("category_budgets")
            .delete()
            .eq("household_id", householdId)
            .eq("category_id", stale.category_id)
            .eq("month", stale.month)
        )
      );
      const firstErr = delResults.find((r) => r.error)?.error ?? null;
      return { error: firstErr };
    };

    const results = await withAuthRetry(
      async () => {
        const ops: PromiseLike<{ error: SupabaseErrorLike | null }>[] = [];

        if (state.categories.length > 0) {
          ops.push(
            db
              .from("categories")
              .upsert(state.categories.map((c) => mapCategoryToDb(c, householdId)), {
                onConflict: "household_id,id",
              })
          );
        }
        ops.push(deleteMissingById("categories", state.categories.map((c) => c.id)));

        if (state.accounts.length > 0) {
          ops.push(
            db
              .from("accounts")
              .upsert(state.accounts.map((a) => mapAccountToDb(a, householdId)), {
                onConflict: "household_id,id",
              })
          );
        }
        ops.push(deleteMissingById("accounts", state.accounts.map((a) => a.id)));

        if (state.transactions.length > 0) {
          ops.push(
            db
              .from("transactions")
              .upsert(state.transactions.map((t) => mapTransactionToDb(t, householdId)), {
                onConflict: "household_id,id",
              })
          );
        }
        ops.push(deleteMissingById("transactions", state.transactions.map((t) => t.id)));

        if (state.budgets.length > 0) {
          ops.push(
            db
              .from("category_budgets")
              .upsert(state.budgets.map((b) => mapBudgetToDb(b, householdId)), {
                onConflict: "household_id,category_id,month",
              })
          );
        }
        ops.push(deleteMissingBudgets(state.budgets));

        if (state.goals.length > 0) {
          ops.push(
            db
              .from("savings_goals")
              .upsert(state.goals.map((g) => mapGoalToDb(g, householdId)), {
                onConflict: "household_id,id",
              })
          );
        }
        ops.push(deleteMissingById("savings_goals", state.goals.map((g) => g.id)));

        if (state.debts.length > 0) {
          ops.push(
            db
              .from("debts")
              .upsert(state.debts.map((d) => mapDebtToDb(d, householdId)), {
                onConflict: "household_id,id",
              })
          );
        }
        ops.push(deleteMissingById("debts", state.debts.map((d) => d.id)));

        if (state.investments.length > 0) {
          ops.push(
            db
              .from("investments")
              .upsert(state.investments.map((i) => mapInvestmentToDb(i, householdId)), {
                onConflict: "household_id,id",
              })
          );
        }
        ops.push(deleteMissingById("investments", state.investments.map((i) => i.id)));

        if (state.recurringRules.length > 0) {
          ops.push(
            db
              .from("recurring_rules")
              .upsert(state.recurringRules.map((r) => mapRecurringRuleToDb(r, householdId)), {
                onConflict: "household_id,id",
              })
          );
        }
        ops.push(deleteMissingById("recurring_rules", state.recurringRules.map((r) => r.id)));

        ops.push(
          db
            .from("household_settings")
            .upsert(mapSharedSettingsToDb(state.settings, householdId), {
              onConflict: "household_id",
            })
        );

        return Promise.all(ops);
      },
      {
        extractError: (rows) => rows.find((r) => isAuthSessionError(r.error))?.error ?? null,
      }
    );

    const failed = results.find((r) => r.error);
    if (failed?.error) {
      throw new Error(failed.error.message || "Lỗi đồng bộ dữ liệu lên Cloud.");
    }

    // Đồng bộ skyone_loans + cập nhật bộ nhớ đệm revision cho CAS
    const skyRowPayload = mapSkyOneLoanToDb(state.skyoneLoan, householdId);
    let skyUpsert = await withAuthRetry(async () =>
      db
        .from("skyone_loans")
        .upsert(skyRowPayload, { onConflict: "household_id,id" })
        .select("id,revision")
        .maybeSingle<{ id: string; revision?: number }>()
    );
    if (skyUpsert.error && isMissingColumnError(skyUpsert.error)) {
      skyUpsert = await withAuthRetry(async () =>
        db
          .from("skyone_loans")
          .upsert(skyRowPayload, { onConflict: "household_id,id" })
          .select("id")
          .maybeSingle<{ id: string; revision?: number }>()
      );
    }
    if (skyUpsert.error && !isMissingRelationError(skyUpsert.error)) {
      throw new Error(`Lỗi đồng bộ SKYONE Loan: ${skyUpsert.error.message}`);
    }
    if (skyUpsert.data && typeof skyUpsert.data.revision === "number") {
      setKnownJsonbRevision(
        revKey(householdId, "skyone_loans", skyUpsert.data.id),
        skyUpsert.data.revision
      );
    }

    // Đồng bộ savings_challenges (tương thích ngược nếu DB chưa chạy migration)
    const challenges = state.savingsChallenges ?? [];
    if (challenges.length > 0) {
      const challengeUpsert = await withAuthRetry(async () =>
        db
          .from("savings_challenges")
          .upsert(challenges.map((c) => mapSavingsChallengeToDb(c, householdId)), {
            onConflict: "household_id,id",
          })
      );
      if (challengeUpsert.error && !isMissingRelationError(challengeUpsert.error)) {
        throw new Error(`Lỗi đồng bộ Thử thách tiết kiệm: ${challengeUpsert.error.message}`);
      }
    }
    const existingChallenges = await withAuthRetry(async () =>
      db.from("savings_challenges").select("id").eq("household_id", householdId)
    );
    if (!existingChallenges.error) {
      const keepChallengeIds = new Set(challenges.map((c) => c.id));
      const staleChallengeIds = ((existingChallenges.data || []) as Array<{ id: string }>)
        .map((r) => r.id)
        .filter((id) => !keepChallengeIds.has(id));
      if (staleChallengeIds.length > 0) {
        const delChallenges = await withAuthRetry(async () =>
          db
            .from("savings_challenges")
            .delete()
            .eq("household_id", householdId)
            .in("id", staleChallengeIds)
        );
        if (delChallenges.error && !isMissingRelationError(delChallenges.error)) {
          throw new Error(`Lỗi dọn Thử thách tiết kiệm cũ: ${delChallenges.error.message}`);
        }
      }
    } else if (!isMissingRelationError(existingChallenges.error)) {
      throw new Error(`Lỗi đồng bộ Thử thách tiết kiệm: ${existingChallenges.error.message}`);
    }

    // Đồng bộ 2 phân hệ mới (tương thích ngược với DB cũ chưa thêm cột revision hoặc chưa tạo bảng)
    if (state.goldPortfolio) {
      const goldRowPayload = mapGoldPortfolioToDb(state.goldPortfolio, householdId);
      let goldUpsert = await withAuthRetry(async () =>
        db
          .from("gold_portfolios")
          .upsert(goldRowPayload, { onConflict: "household_id,id" })
          .select("id,revision")
          .maybeSingle<{ id: string; revision?: number }>()
      );
      if (goldUpsert.error && isMissingColumnError(goldUpsert.error)) {
        goldUpsert = await withAuthRetry(async () =>
          db
            .from("gold_portfolios")
            .upsert(goldRowPayload, { onConflict: "household_id,id" })
            .select("id")
            .maybeSingle<{ id: string; revision?: number }>()
        );
      }
      if (goldUpsert.error && !isMissingRelationError(goldUpsert.error)) {
        throw new Error(`Lỗi đồng bộ Kho Vàng: ${goldUpsert.error.message}`);
      }
      if (goldUpsert.data && typeof goldUpsert.data.revision === "number") {
        setKnownJsonbRevision(
          revKey(householdId, "gold_portfolios", goldUpsert.data.id),
          goldUpsert.data.revision
        );
      }
    }
    if (state.interiorStudio) {
      const interiorRowPayload = mapInteriorStudioToDb(state.interiorStudio, householdId);
      let interiorUpsert = await withAuthRetry(async () =>
        db
          .from("interior_studios")
          .upsert(interiorRowPayload, { onConflict: "household_id,id" })
          .select("id,revision")
          .maybeSingle<{ id: string; revision?: number }>()
      );
      if (interiorUpsert.error && isMissingColumnError(interiorUpsert.error)) {
        interiorUpsert = await withAuthRetry(async () =>
          db
            .from("interior_studios")
            .upsert(interiorRowPayload, { onConflict: "household_id,id" })
            .select("id")
            .maybeSingle<{ id: string; revision?: number }>()
        );
      }
      if (interiorUpsert.error && !isMissingRelationError(interiorUpsert.error)) {
        throw new Error(`Lỗi đồng bộ Studio 3D: ${interiorUpsert.error.message}`);
      }
      if (interiorUpsert.data && typeof interiorUpsert.data.revision === "number") {
        setKnownJsonbRevision(
          revKey(householdId, "interior_studios", interiorUpsert.data.id),
          interiorUpsert.data.revision
        );
      }
    }

    return true;
  },

  /**
   * Kéo dữ liệu gia tăng cho ĐÚNG 1 bảng bị thay đổi qua Supabase Realtime
   * thay vì kéo lại toàn bộ 12 bảng sau mỗi thao tác nhỏ.
   */
  async fetchSingleTablePatch(
    householdId: string,
    table: string
  ): Promise<CloudTablePatch | null> {
    if (!isSupabaseConfigured || !supabase) return null;
    const db = supabase;

    return withAuthRetry(async () => {
      switch (table) {
        case "categories": {
          const { data, error } = await db
            .from("categories")
            .select("*")
            .eq("household_id", householdId);
          if (error) throw toSupabaseError(error);
          return {
            table,
            categories: validateArrayWithZod(
              ((data || []) as DbCategory[]).map(mapDbToCategory),
              CategorySchema
            ),
          };
        }
        case "accounts": {
          const { data, error } = await db
            .from("accounts")
            .select("*")
            .eq("household_id", householdId);
          if (error) throw toSupabaseError(error);
          return {
            table,
            accounts: validateArrayWithZod(
              ((data || []) as DbAccount[]).map(mapDbToAccount),
              AccountSchema
            ),
          };
        }
        case "transactions": {
          const { data, error } = await db
            .from("transactions")
            .select("*")
            .eq("household_id", householdId)
            .order("date", { ascending: false });
          if (error) throw toSupabaseError(error);
          return {
            table,
            transactions: validateArrayWithZod(
              ((data || []) as DbTransaction[]).map(mapDbToTransaction),
              TransactionSchema
            ),
          };
        }
        case "category_budgets": {
          const { data, error } = await db
            .from("category_budgets")
            .select("*")
            .eq("household_id", householdId);
          if (error) throw toSupabaseError(error);
          return {
            table,
            budgets: validateArrayWithZod(
              ((data || []) as DbCategoryBudget[]).map(mapDbToBudget),
              BudgetSchema
            ),
          };
        }
        case "savings_goals": {
          const { data, error } = await db
            .from("savings_goals")
            .select("*")
            .eq("household_id", householdId);
          if (error) throw toSupabaseError(error);
          return {
            table,
            goals: validateArrayWithZod(
              ((data || []) as DbSavingsGoal[]).map(mapDbToGoal),
              SavingsGoalSchema
            ),
          };
        }
        case "debts": {
          const { data, error } = await db
            .from("debts")
            .select("*")
            .eq("household_id", householdId);
          if (error) throw toSupabaseError(error);
          return {
            table,
            debts: validateArrayWithZod(
              ((data || []) as DbDebt[]).map(mapDbToDebt),
              DebtItemSchema
            ),
          };
        }
        case "investments": {
          const { data, error } = await db
            .from("investments")
            .select("*")
            .eq("household_id", householdId);
          if (error) throw toSupabaseError(error);
          return {
            table,
            investments: validateArrayWithZod(
              ((data || []) as DbInvestment[]).map(mapDbToInvestment),
              InvestmentItemSchema
            ),
          };
        }
        case "recurring_rules": {
          const { data, error } = await db
            .from("recurring_rules")
            .select("*")
            .eq("household_id", householdId);
          if (error) throw toSupabaseError(error);
          return {
            table,
            recurringRules: validateArrayWithZod(
              ((data || []) as DbRecurringRule[]).map(mapDbToRecurringRule),
              RecurringRuleSchema
            ),
          };
        }
        case "savings_challenges": {
          const { data, error } = await db
            .from("savings_challenges")
            .select("*")
            .eq("household_id", householdId);
          if (error) {
            if (isMissingRelationError(error)) return null;
            throw toSupabaseError(error);
          }
          return {
            table,
            savingsChallenges: validateArrayWithZod(
              ((data || []) as DbSavingsChallenge[]).map(mapDbToSavingsChallenge),
              SavingsChallengeSchema
            ),
          };
        }
        case "skyone_loans": {
          const { data, error } = await db
            .from("skyone_loans")
            .select("*")
            .eq("household_id", householdId)
            .order("updated_at", { ascending: false })
            .limit(1);
          if (error) {
            if (isMissingRelationError(error)) return null;
            throw toSupabaseError(error);
          }
          const row = (data || [])[0] as DbSkyOneLoan | undefined;
          if (!row) return null;
          if (typeof row.revision === "number") {
            setKnownJsonbRevision(revKey(householdId, "skyone_loans", row.id), row.revision);
          }
          const parsed = mapDbToSkyOneLoan(row);
          return parsed ? { table, skyoneLoan: parsed } : null;
        }
        case "gold_portfolios": {
          const { data, error } = await db
            .from("gold_portfolios")
            .select("*")
            .eq("household_id", householdId)
            .order("updated_at", { ascending: false })
            .limit(1);
          if (error) {
            if (isMissingRelationError(error)) return null;
            throw toSupabaseError(error);
          }
          const row = (data || [])[0] as DbGoldPortfolio | undefined;
          if (!row) return null;
          if (typeof row.revision === "number") {
            setKnownJsonbRevision(revKey(householdId, "gold_portfolios", row.id), row.revision);
          }
          const parsed = mapDbToGoldPortfolio(row);
          return parsed ? { table, goldPortfolio: parsed } : null;
        }
        case "interior_studios": {
          const { data, error } = await db
            .from("interior_studios")
            .select("*")
            .eq("household_id", householdId)
            .order("updated_at", { ascending: false })
            .limit(1);
          if (error) {
            if (isMissingRelationError(error)) return null;
            throw toSupabaseError(error);
          }
          const row = (data || [])[0] as DbInteriorStudio | undefined;
          if (!row) return null;
          if (typeof row.revision === "number") {
            setKnownJsonbRevision(revKey(householdId, "interior_studios", row.id), row.revision);
          }
          const parsed = mapDbToInteriorStudio(row);
          return parsed ? { table, interiorStudio: parsed } : null;
        }
        case "household_settings": {
          const { data, error } = await db
            .from("household_settings")
            .select("*")
            .eq("household_id", householdId)
            .maybeSingle<DbHouseholdSettings>();
          if (error) {
            if (isMissingRelationError(error)) return null;
            throw toSupabaseError(error);
          }
          return data ? { table, sharedSettings: mapDbToSharedSettings(data) } : null;
        }
        default:
          return null;
      }
    });
  },

  // -------------------------------------------------------------------------
  // 4. SINGLE MUTATION EXECUTION (USED ONLINE & BY OFFLINE OUTBOX FLUSHER)
  // -------------------------------------------------------------------------
  async executeMutation(
    householdId: string,
    mutation: CloudMutation
  ): Promise<MutationExecutionResult> {
    if (!isSupabaseConfigured || !supabase) return { ok: false };
    const db = supabase;

    return withAuthRetry(async () => {
      let res: { error: SupabaseErrorLike | null } = { error: null };

    switch (mutation.type) {
      case "UPSERT_CATEGORY":
        res = await db
          .from("categories")
          .upsert(mapCategoryToDb(mutation.payload, householdId), {
            onConflict: "household_id,id",
          });
        break;
      case "UPSERT_CATEGORIES_BATCH":
        if (mutation.payload.length === 0) return { ok: true };
        res = await db
          .from("categories")
          .upsert(mutation.payload.map((c) => mapCategoryToDb(c, householdId)), {
            onConflict: "household_id,id",
          });
        break;
      case "DELETE_CATEGORY":
        res = await db
          .from("categories")
          .delete()
          .eq("household_id", householdId)
          .eq("id", mutation.id);
        break;

      case "UPSERT_ACCOUNT":
        res = await db
          .from("accounts")
          .upsert(mapAccountToDb(mutation.payload, householdId), {
            onConflict: "household_id,id",
          });
        break;
      case "UPSERT_ACCOUNTS_BATCH":
        if (mutation.payload.length === 0) return { ok: true };
        res = await db
          .from("accounts")
          .upsert(mutation.payload.map((a) => mapAccountToDb(a, householdId)), {
            onConflict: "household_id,id",
          });
        break;
      case "DELETE_ACCOUNT":
        res = await db
          .from("accounts")
          .delete()
          .eq("household_id", householdId)
          .eq("id", mutation.id);
        break;

      case "UPSERT_TRANSACTION":
        res = await db
          .from("transactions")
          .upsert(mapTransactionToDb(mutation.payload, householdId), {
            onConflict: "household_id,id",
          });
        break;
      case "UPSERT_TRANSACTIONS_BATCH":
        if (mutation.payload.length === 0) return { ok: true };
        res = await db
          .from("transactions")
          .upsert(mutation.payload.map((t) => mapTransactionToDb(t, householdId)), {
            onConflict: "household_id,id",
          });
        break;
      case "DELETE_TRANSACTION":
        res = await db
          .from("transactions")
          .delete()
          .eq("household_id", householdId)
          .eq("id", mutation.id);
        break;
      case "DELETE_TRANSACTIONS_BATCH":
        if (mutation.ids.length === 0) return { ok: true };
        res = await db
          .from("transactions")
          .delete()
          .eq("household_id", householdId)
          .in("id", mutation.ids);
        break;

      case "UPSERT_BUDGET":
        res = await db
          .from("category_budgets")
          .upsert(mapBudgetToDb(mutation.payload, householdId), {
            onConflict: "household_id,category_id,month",
          });
        break;
      case "UPSERT_BUDGETS_BATCH":
        if (mutation.payload.length === 0) return { ok: true };
        res = await db
          .from("category_budgets")
          .upsert(mutation.payload.map((b) => mapBudgetToDb(b, householdId)), {
            onConflict: "household_id,category_id,month",
          });
        break;
      case "DELETE_BUDGET":
        res = await db
          .from("category_budgets")
          .delete()
          .eq("household_id", householdId)
          .eq("category_id", mutation.categoryId)
          .eq("month", mutation.month);
        break;

      case "UPSERT_GOAL":
        res = await db
          .from("savings_goals")
          .upsert(mapGoalToDb(mutation.payload, householdId), {
            onConflict: "household_id,id",
          });
        break;
      case "DELETE_GOAL":
        res = await db
          .from("savings_goals")
          .delete()
          .eq("household_id", householdId)
          .eq("id", mutation.id);
        break;

      case "UPSERT_DEBT":
        res = await db
          .from("debts")
          .upsert(mapDebtToDb(mutation.payload, householdId), {
            onConflict: "household_id,id",
          });
        break;
      case "DELETE_DEBT":
        res = await db
          .from("debts")
          .delete()
          .eq("household_id", householdId)
          .eq("id", mutation.id);
        break;

      case "UPSERT_INVESTMENT":
        res = await db
          .from("investments")
          .upsert(mapInvestmentToDb(mutation.payload, householdId), {
            onConflict: "household_id,id",
          });
        break;
      case "DELETE_INVESTMENT":
        res = await db
          .from("investments")
          .delete()
          .eq("household_id", householdId)
          .eq("id", mutation.id);
        break;

      case "UPSERT_RECURRING_RULE":
        res = await db
          .from("recurring_rules")
          .upsert(mapRecurringRuleToDb(mutation.payload, householdId), {
            onConflict: "household_id,id",
          });
        break;
      case "UPSERT_RECURRING_RULES_BATCH":
        if (mutation.payload.length === 0) return { ok: true };
        res = await db
          .from("recurring_rules")
          .upsert(mutation.payload.map((r) => mapRecurringRuleToDb(r, householdId)), {
            onConflict: "household_id,id",
          });
        break;
      case "DELETE_RECURRING_RULE":
        res = await db
          .from("recurring_rules")
          .delete()
          .eq("household_id", householdId)
          .eq("id", mutation.id);
        break;

      case "UPSERT_SAVINGS_CHALLENGE":
        res = await db
          .from("savings_challenges")
          .upsert(mapSavingsChallengeToDb(mutation.payload, householdId), {
            onConflict: "household_id,id",
          });
        if (res.error && isMissingRelationError(res.error)) res = { error: null };
        break;
      case "UPSERT_SAVINGS_CHALLENGES_BATCH":
        if (mutation.payload.length === 0) return { ok: true };
        res = await db
          .from("savings_challenges")
          .upsert(mutation.payload.map((c) => mapSavingsChallengeToDb(c, householdId)), {
            onConflict: "household_id,id",
          });
        if (res.error && isMissingRelationError(res.error)) res = { error: null };
        break;
      case "DELETE_SAVINGS_CHALLENGE":
        res = await db
          .from("savings_challenges")
          .delete()
          .eq("household_id", householdId)
          .eq("id", mutation.id);
        if (res.error && isMissingRelationError(res.error)) res = { error: null };
        break;

      case "UPSERT_SKYONE_LOAN": {
        const docId = mutation.payload.id || "skyone_default";
        const key = revKey(householdId, "skyone_loans", docId);
        const outcome = await executeJsonbCasWrite<MortgageContract>({
          table: "skyone_loans",
          localDoc: mutation.payload,
          knownRevision: knownJsonbRevisions.get(key),
          maxConflictRounds: 2,
          isMissingRelationError,
          isMissingColumnError,
          readRemote: async () => {
            const r = await db
              .from("skyone_loans")
              .select("*")
              .eq("household_id", householdId)
              .eq("id", docId)
              .maybeSingle<DbSkyOneLoan>();
            if (r.error) return { row: null, error: r.error };
            if (!r.data) return { row: null, error: null };
            return {
              row: {
                doc: mapDbToSkyOneLoan(r.data),
                revision: typeof r.data.revision === "number" ? r.data.revision : null,
              },
              error: null,
            };
          },
          insertRow: async (doc) => {
            const dbRow = mapSkyOneLoanToDb(doc, householdId);
            const r = await db
              .from("skyone_loans")
              .insert(dbRow)
              .select("id,revision")
              .maybeSingle<{ id: string; revision?: number }>();
            return {
              revision: typeof r.data?.revision === "number" ? r.data.revision : null,
              error: r.error,
            };
          },
          updateRowWithRevision: async (doc, expectedRevision) => {
            const dbRow = mapSkyOneLoanToDb(doc, householdId);
            const r = await db
              .from("skyone_loans")
              .update({
                contract_data: dbRow.contract_data,
                updated_at: dbRow.updated_at,
              })
              .eq("household_id", householdId)
              .eq("id", docId)
              .eq("revision", expectedRevision)
              .select("id,revision");
            if (r.error) return { updated: false, revision: null, error: r.error };
            const rows = (r.data || []) as Array<{ id: string; revision?: number }>;
            if (rows.length === 0) return { updated: false, revision: null, error: null };
            return {
              updated: true,
              revision: typeof rows[0]?.revision === "number" ? rows[0].revision : null,
              error: null,
            };
          },
          upsertLegacy: async (doc) => {
            const dbRow = mapSkyOneLoanToDb(doc, householdId);
            const r = await db
              .from("skyone_loans")
              .upsert(dbRow, { onConflict: "household_id,id" })
              .select("id")
              .maybeSingle<{ id: string }>();
            return { revision: null, error: r.error };
          },
          mergeDocs: (remoteDoc, localDoc) => mergeSkyOneContracts(remoteDoc, localDoc),
        });

        if (typeof outcome.newRevision === "number") {
          setKnownJsonbRevision(key, outcome.newRevision);
        }
        return {
          ok: true,
          conflictResolved: outcome.conflictResolved,
          ...(outcome.conflictResolved ? { mergedSkyOneLoan: outcome.finalDoc } : {}),
        };
      }

      case "UPSERT_GOLD_PORTFOLIO": {
        const docId = "gold_default";
        const key = revKey(householdId, "gold_portfolios", docId);
        const outcome = await executeJsonbCasWrite<GoldPortfolioState>({
          table: "gold_portfolios",
          localDoc: mutation.payload,
          knownRevision: knownJsonbRevisions.get(key),
          maxConflictRounds: 2,
          isMissingRelationError,
          isMissingColumnError,
          readRemote: async () => {
            const r = await db
              .from("gold_portfolios")
              .select("*")
              .eq("household_id", householdId)
              .eq("id", docId)
              .maybeSingle<DbGoldPortfolio>();
            if (r.error) return { row: null, error: r.error };
            if (!r.data) return { row: null, error: null };
            return {
              row: {
                doc: mapDbToGoldPortfolio(r.data),
                revision: typeof r.data.revision === "number" ? r.data.revision : null,
              },
              error: null,
            };
          },
          insertRow: async (doc) => {
            const dbRow = mapGoldPortfolioToDb(doc, householdId);
            const r = await db
              .from("gold_portfolios")
              .insert(dbRow)
              .select("id,revision")
              .maybeSingle<{ id: string; revision?: number }>();
            return {
              revision: typeof r.data?.revision === "number" ? r.data.revision : null,
              error: r.error,
            };
          },
          updateRowWithRevision: async (doc, expectedRevision) => {
            const dbRow = mapGoldPortfolioToDb(doc, householdId);
            const r = await db
              .from("gold_portfolios")
              .update({
                portfolio_data: dbRow.portfolio_data,
                updated_at: dbRow.updated_at,
              })
              .eq("household_id", householdId)
              .eq("id", docId)
              .eq("revision", expectedRevision)
              .select("id,revision");
            if (r.error) return { updated: false, revision: null, error: r.error };
            const rows = (r.data || []) as Array<{ id: string; revision?: number }>;
            if (rows.length === 0) return { updated: false, revision: null, error: null };
            return {
              updated: true,
              revision: typeof rows[0]?.revision === "number" ? rows[0].revision : null,
              error: null,
            };
          },
          upsertLegacy: async (doc) => {
            const dbRow = mapGoldPortfolioToDb(doc, householdId);
            const r = await db
              .from("gold_portfolios")
              .upsert(dbRow, { onConflict: "household_id,id" })
              .select("id")
              .maybeSingle<{ id: string }>();
            return { revision: null, error: r.error };
          },
          mergeDocs: (remoteDoc, localDoc) => mergeGoldPortfolios(remoteDoc, localDoc),
        });

        if (typeof outcome.newRevision === "number") {
          setKnownJsonbRevision(key, outcome.newRevision);
        }
        return {
          ok: true,
          conflictResolved: outcome.conflictResolved,
          ...(outcome.conflictResolved ? { mergedGoldPortfolio: outcome.finalDoc } : {}),
        };
      }

      case "UPSERT_INTERIOR_STUDIO": {
        const docId = "interior_a12a07";
        const key = revKey(householdId, "interior_studios", docId);
        const outcome = await executeJsonbCasWrite<InteriorStudioState>({
          table: "interior_studios",
          localDoc: mutation.payload,
          knownRevision: knownJsonbRevisions.get(key),
          maxConflictRounds: 2,
          isMissingRelationError,
          isMissingColumnError,
          readRemote: async () => {
            const r = await db
              .from("interior_studios")
              .select("*")
              .eq("household_id", householdId)
              .eq("id", docId)
              .maybeSingle<DbInteriorStudio>();
            if (r.error) return { row: null, error: r.error };
            if (!r.data) return { row: null, error: null };
            return {
              row: {
                doc: mapDbToInteriorStudio(r.data),
                revision: typeof r.data.revision === "number" ? r.data.revision : null,
              },
              error: null,
            };
          },
          insertRow: async (doc) => {
            const dbRow = mapInteriorStudioToDb(doc, householdId);
            const r = await db
              .from("interior_studios")
              .insert(dbRow)
              .select("id,revision")
              .maybeSingle<{ id: string; revision?: number }>();
            return {
              revision: typeof r.data?.revision === "number" ? r.data.revision : null,
              error: r.error,
            };
          },
          updateRowWithRevision: async (doc, expectedRevision) => {
            const dbRow = mapInteriorStudioToDb(doc, householdId);
            const r = await db
              .from("interior_studios")
              .update({
                studio_data: dbRow.studio_data,
                updated_at: dbRow.updated_at,
              })
              .eq("household_id", householdId)
              .eq("id", docId)
              .eq("revision", expectedRevision)
              .select("id,revision");
            if (r.error) return { updated: false, revision: null, error: r.error };
            const rows = (r.data || []) as Array<{ id: string; revision?: number }>;
            if (rows.length === 0) return { updated: false, revision: null, error: null };
            return {
              updated: true,
              revision: typeof rows[0]?.revision === "number" ? rows[0].revision : null,
              error: null,
            };
          },
          upsertLegacy: async (doc) => {
            const dbRow = mapInteriorStudioToDb(doc, householdId);
            const r = await db
              .from("interior_studios")
              .upsert(dbRow, { onConflict: "household_id,id" })
              .select("id")
              .maybeSingle<{ id: string }>();
            return { revision: null, error: r.error };
          },
          mergeDocs: (remoteDoc, localDoc) => mergeInteriorStudios(remoteDoc, localDoc),
        });

        if (typeof outcome.newRevision === "number") {
          setKnownJsonbRevision(key, outcome.newRevision);
        }
        return {
          ok: true,
          conflictResolved: outcome.conflictResolved,
          ...(outcome.conflictResolved ? { mergedInteriorStudio: outcome.finalDoc } : {}),
        };
      }

      case "UPSERT_SETTINGS":
        res = await db
          .from("household_settings")
          .upsert(mapSharedSettingsToDb(mutation.payload, householdId), {
            onConflict: "household_id",
          });
        break;
    }

    if (res.error) {
      throw toSupabaseError(res.error);
    }
    return { ok: true };
    });
  },

  // -------------------------------------------------------------------------
  // 5. REALTIME SUBSCRIPTION (HOUSEHOLD SCOPED)
  // -------------------------------------------------------------------------
  subscribeHouseholdRealtime(
    householdId: string,
    onRemoteChange: (table: string) => void,
    options?: { onReconnectRecover?: () => void }
  ): () => void {
    if (!isSupabaseConfigured || !supabase) return () => {};

    const client = supabase;
    let hadChannelError = false;
    const watchedTables = [
      "categories",
      "accounts",
      "transactions",
      "category_budgets",
      "savings_goals",
      "debts",
      "investments",
      "recurring_rules",
      "savings_challenges",
      "skyone_loans",
      "gold_portfolios",
      "interior_studios",
      "household_settings",
      "household_members",
    ];

    const channel = client.channel(`household_${householdId}`);

    for (const table of watchedTables) {
      channel.on(
        "postgres_changes",
        {
          event: "*",
          schema: "public",
          table,
          filter: `household_id=eq.${householdId}`,
        },
        (payload) => {
          // Bỏ qua echo Realtime từ chính revision JSONB mà thiết bị này vừa ghi/đọc
          if (
            (table === "skyone_loans" ||
              table === "gold_portfolios" ||
              table === "interior_studios") &&
            payload?.new &&
            typeof payload.new === "object"
          ) {
            const newRow = payload.new as { id?: unknown; revision?: unknown };
            if (typeof newRow.id === "string" && typeof newRow.revision === "number") {
              const known = knownJsonbRevisions.get(revKey(householdId, table, newRow.id));
              if (known === newRow.revision) {
                return;
              }
            }
          }
          onRemoteChange(table);
        }
      );
    }

    channel.subscribe((status) => {
      if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
        hadChannelError = true;
      } else if (status === "SUBSCRIBED" && hadChannelError) {
        hadChannelError = false;
        options?.onReconnectRecover?.();
      }
    });

    return () => {
      void client.removeChannel(channel);
    };
  },
};
