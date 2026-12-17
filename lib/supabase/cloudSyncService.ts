import { supabase, isSupabaseConfigured, withSupabaseAuthRetry } from "../supabaseClient";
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
} from "../supabaseMappers";
import { StoredAppStateV3 } from "../storage";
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
} from "../validations";
import {
  CloudFullData,
  CloudTablePatch,
  SupabaseErrorLike,
  formatSupabaseErrorTag,
  isAuthSessionError,
  isMissingFunctionError,
  isMissingRelationError,
  knownHouseholdRevisions,
  revKey,
  setKnownHouseholdRevision,
  setKnownJsonbRevision,
  toSupabaseError,
  validateArrayWithZod,
} from "./shared";

const withAuthRetry = withSupabaseAuthRetry;

export const cloudSyncService = {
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
            db
              .from("households")
              .select("id,state_revision")
              .eq("id", householdId)
              .maybeSingle<{ id: string; state_revision?: number | null }>(),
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
      hhRevRes,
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

    const stateRevision =
      !hhRevRes.error && hhRevRes.data && typeof hhRevRes.data.state_revision === "number"
        ? hhRevRes.data.state_revision
        : knownHouseholdRevisions.get(householdId);
    if (typeof stateRevision === "number") {
      setKnownHouseholdRevision(householdId, stateRevision);
    }

    return {
      stateRevision,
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

  async mergeFullState(
    householdId: string,
    state: StoredAppStateV3
  ): Promise<{ ok: boolean; stateRevision?: number }> {
    if (!isSupabaseConfigured || !supabase) return { ok: false };
    const db = supabase;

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
      db.rpc("merge_household_state", {
        p_household_id: householdId,
        p_payload: atomicPayload,
      })
    );

    if (rpcRes.error) {
      if (isMissingFunctionError(rpcRes.error)) {
        throw new Error(
          "Cơ sở dữ liệu Supabase chưa có hàm đồng bộ nguyên tử merge_household_state. Vui lòng chạy migration SQL mới nhất trước khi đồng bộ."
        );
      }
      throw new Error(rpcRes.error.message || "Lỗi đồng bộ gộp dữ liệu lên Cloud.");
    }

    const rpcData = (rpcRes.data || {}) as {
      stateRevision?: unknown;
      skyoneRevision?: unknown;
      goldRevision?: unknown;
      interiorRevision?: unknown;
    };
    const nextStateRevision =
      typeof rpcData.stateRevision === "number" ? rpcData.stateRevision : undefined;
    if (nextStateRevision !== undefined) {
      setKnownHouseholdRevision(householdId, nextStateRevision);
    }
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

    return { ok: true, stateRevision: nextStateRevision };
  },

  async replaceFullState(
    householdId: string,
    state: StoredAppStateV3,
    expectedRevision?: number
  ): Promise<{ ok: boolean; stateRevision?: number }> {
    if (!isSupabaseConfigured || !supabase) return { ok: false };
    const db = supabase;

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

    const resolvedExpectedRevision =
      typeof expectedRevision === "number"
        ? expectedRevision
        : (knownHouseholdRevisions.get(householdId) ?? null);

    const rpcRes = await withAuthRetry(async () =>
      db.rpc("replace_household_state", {
        p_household_id: householdId,
        p_expected_revision: resolvedExpectedRevision,
        p_payload: atomicPayload,
      })
    );

    if (rpcRes.error) {
      if (isMissingFunctionError(rpcRes.error)) {
        throw new Error(
          "Cơ sở dữ liệu Supabase chưa có hàm thay thế nguyên tử replace_household_state. Vui lòng chạy migration SQL mới nhất trước khi ghi đè."
        );
      }
      if (
        rpcRes.error.code === "40001" ||
        (rpcRes.error.message && rpcRes.error.message.includes("REVISION_CONFLICT"))
      ) {
        throw new Error(
          "Dữ liệu Tổ ấm trên Cloud vừa có thay đổi mới từ thiết bị khác. Hãy tải lại (Đồng bộ ngay) trước khi thực hiện ghi đè/khôi phục."
        );
      }
      throw new Error(rpcRes.error.message || "Lỗi thay thế toàn bộ dữ liệu trên Cloud.");
    }

    const rpcData = (rpcRes.data || {}) as {
      stateRevision?: unknown;
      skyoneRevision?: unknown;
      goldRevision?: unknown;
      interiorRevision?: unknown;
    };
    const nextStateRevision =
      typeof rpcData.stateRevision === "number" ? rpcData.stateRevision : undefined;
    if (nextStateRevision !== undefined) {
      setKnownHouseholdRevision(householdId, nextStateRevision);
    }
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

    return { ok: true, stateRevision: nextStateRevision };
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
};
