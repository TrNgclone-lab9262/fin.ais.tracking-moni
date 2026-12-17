import { supabase, isSupabaseConfigured, withSupabaseAuthRetry } from "../supabaseClient";
import { AuthMemberId } from "@/types/finance";
import {
  AccessStatus,
  AdminAccessRequestRow,
  CloudProfile,
  CloudUser,
  DbHouseholdMemberRow,
  DbHouseholdRow,
  DbProfileRow,
  HouseholdInfo,
  HouseholdMemberInfo,
  isAuthSessionError,
  knownJsonbRevisions,
  mapDbProfileToCloudProfile,
  normalizeAccessStatus,
  setKnownHouseholdRevision,
} from "./shared";

const withAuthRetry = withSupabaseAuthRetry;

async function fetchMyProfile(userId: string): Promise<CloudProfile | null> {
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
}

export const authHouseholdService = {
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
  fetchMyProfile,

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
        const latest = await fetchMyProfile(userId);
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

    const stateRevision =
      typeof hhRes.data.state_revision === "number" ? hhRes.data.state_revision : 1;
    setKnownHouseholdRevision(hhRes.data.id, stateRevision);

    return {
      id: hhRes.data.id,
      name: hhRes.data.name,
      inviteCode: hhRes.data.invite_code,
      stateRevision,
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
};
