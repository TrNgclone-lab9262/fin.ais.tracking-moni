import { supabase, isSupabaseConfigured, withSupabaseAuthRetry } from "../supabaseClient";
import {
  DbGoldPortfolio,
  DbInteriorStudio,
  DbSkyOneLoan,
  mapAccountToDb,
  mapBudgetToDb,
  mapCategoryToDb,
  mapDbToGoldPortfolio,
  mapDbToInteriorStudio,
  mapDbToSkyOneLoan,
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
import { CloudMutation } from "../offlineOutbox";
import {
  mergeGoldPortfolios,
  mergeInteriorStudios,
  mergeSkyOneContracts,
} from "../storage";
import {
  GoldPortfolioState,
  InteriorStudioState,
  MortgageContract,
} from "@/types/finance";
import { executeJsonbCasWrite } from "../jsonbCasSync";
import {
  MutationExecutionResult,
  SupabaseErrorLike,
  isMissingColumnError,
  isMissingRelationError,
  knownJsonbRevisions,
  revKey,
  setKnownJsonbRevision,
  toSupabaseError,
} from "./shared";

const withAuthRetry = withSupabaseAuthRetry;

export const mutationRealtimeService = {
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
          break;
        case "UPSERT_SAVINGS_CHALLENGES_BATCH":
          if (mutation.payload.length === 0) return { ok: true };
          res = await db
            .from("savings_challenges")
            .upsert(mutation.payload.map((c) => mapSavingsChallengeToDb(c, householdId)), {
              onConflict: "household_id,id",
            });
          break;
        case "DELETE_SAVINGS_CHALLENGE":
          res = await db
            .from("savings_challenges")
            .delete()
            .eq("household_id", householdId)
            .eq("id", mutation.id);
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
