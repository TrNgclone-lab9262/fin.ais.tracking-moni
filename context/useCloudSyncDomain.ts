"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type {
  Account,
  AppSettings,
  AuthMemberId,
  Category,
  CategoryBudget,
  DebtItem,
  GoldPortfolioState,
  InteriorStudioState,
  InvestmentItem,
  MortgageContract,
  QuickAuthViewId,
  RecurringRule,
  SavingsChallenge,
  SavingsGoal,
  SubAppId,
  Transaction,
} from "@/types/finance";
import type { PerspectiveMode } from "@/context/financeContextTypes";
import {
  ALL_DATA_REALTIME_TABLES,
  computeAuthGateStage,
  getTablesForCloudMutation,
} from "@/context/financeDomainHelpers";
import { hasAnyAppPasscode, hasAnyAuthCredential, migrateLegacyPlaintextPin } from "@/lib/authSecurity";
import { parseAppRoute } from "@/lib/appRouting";
import { createKeyedAsyncQueue, getCloudMutationLaneKey } from "@/lib/cloudMutationQueue";
import { getCurrentMonthKey } from "@/lib/formatters";
import { createDefaultGoldPortfolio } from "@/lib/goldEngine";
import { createDefaultInteriorStudio } from "@/lib/interiorFloorplan";
import { clearAllCustomGlbBuffers, configureGlbCloudHousehold } from "@/lib/interiorGlbVault";
import { JsonbCasConflictError } from "@/lib/jsonbCasSync";
import {
  type CloudMutation,
  type OutboxEntry,
  clearOutboxQueue,
  enqueueOutboxMutation,
  flushOutboxEntriesPure,
  loadOutboxQueue,
  removeOutboxEntryByKey,
  resetAllFailedOutboxEntries,
  resetOutboxEntryForRetry,
  saveOutboxQueue,
} from "@/lib/offlineOutbox";
import { revokeProtectedAssetCache } from "@/lib/protectedAssets";
import { fetchWithCloudAuth } from "@/lib/aiFetch";
import { getRememberCloudEmailPreference, saveRememberedCloudEmail } from "@/lib/savedCloudEmails";
import { clearAllSnagPhotos, configureSnagPhotoCloudHousehold } from "@/lib/snagPhotoVault";
import {
  type StoredAppStateV3,
  createEmptyAppState,
  loadStoredDataV3,
  mergeFinanceData,
  purgeUserScopedStorage,
  recalculateAccountBalances,
  saveStoredDataV3,
  setActiveStorageScope,
} from "@/lib/storage";
import { isSupabaseConfigured } from "@/lib/supabaseClient";
import { mergeSharedSettingsWithLocal } from "@/lib/supabaseMappers";
import {
  type AccessStatus,
  type AdminAccessRequestRow,
  type CloudFullData,
  type CloudProfile,
  type CloudTablePatch,
  type CloudUser,
  type HouseholdInfo,
  type MutationExecutionResult,
  isSchemaMismatchError,
  supabaseService,
} from "@/lib/supabaseService";
import { clearLoginSessionSnooze, rotateLoginSessionId } from "@/lib/toastSnooze";

export interface UseCloudSyncDomainParams {
  isLoaded: boolean;
  categories: Category[];
  accounts: Account[];
  transactions: Transaction[];
  budgets: CategoryBudget[];
  goals: SavingsGoal[];
  debts: DebtItem[];
  investments: InvestmentItem[];
  recurringRules: RecurringRule[];
  savingsChallenges: SavingsChallenge[];
  settings: AppSettings;
  skyoneLoan: MortgageContract;
  goldPortfolio: GoldPortfolioState;
  interiorStudio: InteriorStudioState;
  setCategories: React.Dispatch<React.SetStateAction<Category[]>>;
  setAccounts: React.Dispatch<React.SetStateAction<Account[]>>;
  setTransactions: React.Dispatch<React.SetStateAction<Transaction[]>>;
  setBudgets: React.Dispatch<React.SetStateAction<CategoryBudget[]>>;
  setGoals: React.Dispatch<React.SetStateAction<SavingsGoal[]>>;
  setDebts: React.Dispatch<React.SetStateAction<DebtItem[]>>;
  setInvestments: React.Dispatch<React.SetStateAction<InvestmentItem[]>>;
  setRecurringRules: React.Dispatch<React.SetStateAction<RecurringRule[]>>;
  setSavingsChallenges: React.Dispatch<React.SetStateAction<SavingsChallenge[]>>;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
  setSkyoneLoan: React.Dispatch<React.SetStateAction<MortgageContract>>;
  setGoldPortfolio: React.Dispatch<React.SetStateAction<GoldPortfolioState>>;
  setInteriorStudio: React.Dispatch<React.SetStateAction<InteriorStudioState>>;
  setInteriorUndoStack: React.Dispatch<React.SetStateAction<InteriorStudioState[]>>;
  setInteriorRedoStack: React.Dispatch<React.SetStateAction<InteriorStudioState[]>>;
  interiorUndoStackRef: React.MutableRefObject<InteriorStudioState[]>;
  interiorRedoStackRef: React.MutableRefObject<InteriorStudioState[]>;
  interiorCloudDebounceRef: React.MutableRefObject<number | null>;
  pendingInteriorCloudStateRef: React.MutableRefObject<InteriorStudioState | null>;
  stateSnapshotRef: React.MutableRefObject<StoredAppStateV3>;
  setSelectedMonth: React.Dispatch<React.SetStateAction<string>>;
  setActiveApp: React.Dispatch<React.SetStateAction<SubAppId>>;
  setActivePerspective: React.Dispatch<React.SetStateAction<PerspectiveMode>>;
  setIsAppLocked: React.Dispatch<React.SetStateAction<boolean>>;
  setUnlockedProtectedViews: React.Dispatch<React.SetStateAction<QuickAuthViewId[]>>;
  setLoginSessionId: React.Dispatch<React.SetStateAction<string>>;
  setSnoozedToastIds: React.Dispatch<React.SetStateAction<string[]>>;
}

export function useCloudSyncDomain(params: UseCloudSyncDomainParams) {
  const {
    isLoaded,
    categories,
    accounts,
    transactions,
    budgets,
    goals,
    debts,
    investments,
    recurringRules,
    savingsChallenges,
    settings,
    skyoneLoan,
    goldPortfolio,
    interiorStudio,
    setCategories,
    setAccounts,
    setTransactions,
    setBudgets,
    setGoals,
    setDebts,
    setInvestments,
    setRecurringRules,
    setSavingsChallenges,
    setSettings,
    setSkyoneLoan,
    setGoldPortfolio,
    setInteriorStudio,
    setInteriorUndoStack,
    setInteriorRedoStack,
    interiorUndoStackRef,
    interiorRedoStackRef,
    interiorCloudDebounceRef,
    pendingInteriorCloudStateRef,
    stateSnapshotRef,
    setSelectedMonth,
    setActiveApp,
    setActivePerspective,
    setIsAppLocked,
    setUnlockedProtectedViews,
    setLoginSessionId,
    setSnoozedToastIds,
  } = params;

  const [authInitialized, setAuthInitialized] = useState<boolean>(!isSupabaseConfigured);
  const [accessProfileLoaded, setAccessProfileLoaded] = useState<boolean>(false);
  const [cloudUser, setCloudUser] = useState<CloudUser | null>(null);
  const [cloudProfile, setCloudProfile] = useState<CloudProfile | null>(null);
  const [household, setHousehold] = useState<HouseholdInfo | null>(null);
  const [accessRequests, setAccessRequests] = useState<AdminAccessRequestRow[]>([]);
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [lastSyncedAt, setLastSyncedAt] = useState<Date | null>(null);
  const [outboxEntries, setOutboxEntries] = useState<OutboxEntry[]>([]);
  const [pendingOutboxCount, setPendingOutboxCount] = useState<number>(0);
  const [lastConflictNotice, setLastConflictNotice] = useState<string | null>(null);
  const [cloudError, setCloudError] = useState<string | null>(null);
  const [isPasswordRecoveryMode, setIsPasswordRecoveryMode] = useState<boolean>(false);
  const [hasCompletedInitialCloudSync, setHasCompletedInitialCloudSync] = useState<boolean>(
    () => !isSupabaseConfigured
  );

  const householdRef = useRef<HouseholdInfo | null>(null);
  const cloudMutationQueueRef = useRef(createKeyedAsyncQueue());
  const ignoreRealtimeTableUntilRef = useRef<Map<string, number>>(new Map());
  const syncDebounceRef = useRef<number | null>(null);
  const pendingRealtimeTablesRef = useRef<Set<string>>(new Set());
  const localSaveTimerRef = useRef<number | null>(null);

  const failedOutboxCount = useMemo(
    () =>
      outboxEntries.filter(
        (e) => e.status === "FAILED" || e.status === "PAUSED_SCHEMA_MISMATCH"
      ).length,
    [outboxEntries]
  );

  const isCloudConnected = Boolean(
    isSupabaseConfigured &&
      cloudUser &&
      cloudProfile?.accessStatus === "APPROVED" &&
      household
  );

  const authGateStage = useMemo(
    () =>
      computeAuthGateStage({
        isLoaded,
        authInitialized,
        isSupabaseConfigured,
        cloudUser,
        accessProfileLoaded,
        cloudProfile,
        household,
      }),
    [isLoaded, authInitialized, cloudUser, accessProfileLoaded, cloudProfile, household]
  );

  const isWorkspaceAccessible =
    authGateStage === "READY" || authGateStage === "LOCAL_ONLY_MODE";

  useEffect(() => {
    householdRef.current = household;
    configureSnagPhotoCloudHousehold(household?.id ?? null);
    configureGlbCloudHousehold(household?.id ?? null);
  }, [household]);

  const clearCloudError = useCallback(() => {
    setCloudError(null);
  }, []);

  const clearLocalFinanceMemory = useCallback(() => {
    const empty = createEmptyAppState();
    stateSnapshotRef.current = empty;
    interiorUndoStackRef.current = [];
    interiorRedoStackRef.current = [];
    setHasCompletedInitialCloudSync(!isSupabaseConfigured);
    setCategories(empty.categories);
    setAccounts(empty.accounts);
    setTransactions(empty.transactions);
    setBudgets(empty.budgets);
    setGoals(empty.goals);
    setDebts(empty.debts);
    setInvestments(empty.investments);
    setRecurringRules(empty.recurringRules);
    setSavingsChallenges(empty.savingsChallenges || []);
    setSettings(empty.settings);
    setSkyoneLoan(empty.skyoneLoan);
    setGoldPortfolio(empty.goldPortfolio);
    setInteriorStudio(empty.interiorStudio);
    setInteriorUndoStack([]);
    setInteriorRedoStack([]);
    setOutboxEntries([]);
    setPendingOutboxCount(0);
    setLastSyncedAt(null);
    setIsAppLocked(false);
    setUnlockedProtectedViews([]);
    setActiveApp("LAUNCHER");
    setActivePerspective("ALL");
    revokeProtectedAssetCache();
  }, [
    stateSnapshotRef,
    interiorUndoStackRef,
    interiorRedoStackRef,
    setCategories,
    setAccounts,
    setTransactions,
    setBudgets,
    setGoals,
    setDebts,
    setInvestments,
    setRecurringRules,
    setSavingsChallenges,
    setSettings,
    setSkyoneLoan,
    setGoldPortfolio,
    setInteriorStudio,
    setInteriorUndoStack,
    setInteriorRedoStack,
    setIsAppLocked,
    setUnlockedProtectedViews,
    setActiveApp,
    setActivePerspective,
  ]);

  const applyCloudDataToState = useCallback(
    (cloudData: CloudFullData) => {
      if (typeof cloudData.stateRevision === "number") {
        setHousehold((prev) =>
          prev ? { ...prev, stateRevision: cloudData.stateRevision } : prev
        );
      }

      const hasRemotePayload =
        cloudData.accounts.length > 0 ||
        cloudData.transactions.length > 0 ||
        cloudData.budgets.length > 0 ||
        cloudData.goals.length > 0 ||
        cloudData.debts.length > 0 ||
        cloudData.investments.length > 0 ||
        cloudData.recurringRules.length > 0 ||
        cloudData.savingsChallenges.length > 0 ||
        Boolean(cloudData.skyoneLoan) ||
        Boolean(cloudData.goldPortfolio) ||
        Boolean(cloudData.interiorStudio) ||
        Boolean(cloudData.sharedSettings);

      if (!hasRemotePayload) {
        return;
      }

      const prevSnap = stateSnapshotRef.current;
      const nextCategories =
        cloudData.categories.length > 0 ? cloudData.categories : prevSnap.categories;
      const nextSettings = cloudData.sharedSettings
        ? mergeSharedSettingsWithLocal(prevSnap.settings, cloudData.sharedSettings)
        : prevSnap.settings;
      const nextSkyone = cloudData.skyoneLoan ?? prevSnap.skyoneLoan;
      const nextGold = cloudData.goldPortfolio ?? prevSnap.goldPortfolio;
      const nextInterior = cloudData.interiorStudio ?? prevSnap.interiorStudio;
      const recalcAccounts = recalculateAccountBalances(
        cloudData.accounts,
        cloudData.transactions
      );

      stateSnapshotRef.current = {
        categories: nextCategories,
        accounts: recalcAccounts,
        transactions: cloudData.transactions,
        budgets: cloudData.budgets,
        goals: cloudData.goals,
        debts: cloudData.debts,
        investments: cloudData.investments,
        recurringRules: cloudData.recurringRules,
        savingsChallenges: cloudData.savingsChallenges,
        settings: nextSettings,
        skyoneLoan: nextSkyone,
        goldPortfolio: nextGold,
        interiorStudio: nextInterior,
      };

      setCategories(nextCategories);
      setBudgets(cloudData.budgets);
      setGoals(cloudData.goals);
      setDebts(cloudData.debts);
      setInvestments(cloudData.investments);
      setRecurringRules(cloudData.recurringRules);
      setSavingsChallenges(cloudData.savingsChallenges);
      setSkyoneLoan(nextSkyone);
      setGoldPortfolio(nextGold);
      setInteriorStudio(nextInterior);
      setSettings(nextSettings);
      setTransactions(cloudData.transactions);
      setAccounts(recalcAccounts);
    },
    [
      stateSnapshotRef,
      setCategories,
      setBudgets,
      setGoals,
      setDebts,
      setInvestments,
      setRecurringRules,
      setSavingsChallenges,
      setSkyoneLoan,
      setGoldPortfolio,
      setInteriorStudio,
      setSettings,
      setTransactions,
      setAccounts,
    ]
  );

  const syncOutboxState = useCallback((entries: OutboxEntry[]) => {
    setOutboxEntries(entries);
    setPendingOutboxCount(entries.length);
  }, []);

  const suppressRealtimeTables = useCallback((tables: readonly string[], durationMs = 2500) => {
    const until = Date.now() + durationMs;
    for (const tbl of tables) {
      const prev = ignoreRealtimeTableUntilRef.current.get(tbl) ?? 0;
      if (until > prev) {
        ignoreRealtimeTableUntilRef.current.set(tbl, until);
      }
    }
  }, []);

  const dismissConflictNotice = useCallback(() => {
    setLastConflictNotice(null);
  }, []);

  const applyMutationConflictResult = useCallback(
    (result: MutationExecutionResult | void) => {
      if (!result || !result.conflictResolved) return;
      const parts: string[] = [];
      if (result.mergedSkyOneLoan) {
        stateSnapshotRef.current = {
          ...stateSnapshotRef.current,
          skyoneLoan: result.mergedSkyOneLoan,
        };
        setSkyoneLoan(result.mergedSkyOneLoan);
        parts.push("Khoản vay SKYONE");
      }
      if (result.mergedGoldPortfolio) {
        stateSnapshotRef.current = {
          ...stateSnapshotRef.current,
          goldPortfolio: result.mergedGoldPortfolio,
        };
        setGoldPortfolio(result.mergedGoldPortfolio);
        parts.push("Kho Vàng");
      }
      if (result.mergedInteriorStudio) {
        stateSnapshotRef.current = {
          ...stateSnapshotRef.current,
          interiorStudio: result.mergedInteriorStudio,
        };
        setInteriorStudio(result.mergedInteriorStudio);
        parts.push("Studio Nội thất 3D");
      }
      if (parts.length > 0) {
        setLastConflictNotice(
          `Đã tự động gộp an toàn dữ liệu đồng thời từ 2 thiết bị cho ${parts.join(", ")} (không mất bản ghi).`
        );
      }
    },
    [stateSnapshotRef, setSkyoneLoan, setGoldPortfolio, setInteriorStudio]
  );

  const applyCloudTablePatchToState = useCallback(
    (patch: CloudTablePatch) => {
      const prevSnap = stateSnapshotRef.current;
      const nextSnap: StoredAppStateV3 = { ...prevSnap };

      if (patch.categories !== undefined) {
        const nextCats = patch.categories.length > 0 ? patch.categories : prevSnap.categories;
        nextSnap.categories = nextCats;
        setCategories(nextCats);
      }
      if (patch.budgets !== undefined) {
        nextSnap.budgets = patch.budgets;
        setBudgets(patch.budgets);
      }
      if (patch.goals !== undefined) {
        nextSnap.goals = patch.goals;
        setGoals(patch.goals);
      }
      if (patch.debts !== undefined) {
        nextSnap.debts = patch.debts;
        setDebts(patch.debts);
      }
      if (patch.investments !== undefined) {
        nextSnap.investments = patch.investments;
        setInvestments(patch.investments);
      }
      if (patch.recurringRules !== undefined) {
        nextSnap.recurringRules = patch.recurringRules;
        setRecurringRules(patch.recurringRules);
      }
      if (patch.savingsChallenges !== undefined) {
        nextSnap.savingsChallenges = patch.savingsChallenges;
        setSavingsChallenges(patch.savingsChallenges);
      }
      if (patch.skyoneLoan) {
        nextSnap.skyoneLoan = patch.skyoneLoan;
        setSkyoneLoan(patch.skyoneLoan);
      }
      if (patch.goldPortfolio) {
        nextSnap.goldPortfolio = patch.goldPortfolio;
        setGoldPortfolio(patch.goldPortfolio);
      }
      if (patch.interiorStudio) {
        nextSnap.interiorStudio = patch.interiorStudio;
        setInteriorStudio(patch.interiorStudio);
      }
      if (patch.sharedSettings) {
        const mergedSettings = mergeSharedSettingsWithLocal(prevSnap.settings, patch.sharedSettings);
        nextSnap.settings = mergedSettings;
        setSettings(mergedSettings);
      }
      if (patch.transactions !== undefined || patch.accounts !== undefined) {
        const nextAccounts = patch.accounts !== undefined ? patch.accounts : prevSnap.accounts;
        const nextTransactions =
          patch.transactions !== undefined ? patch.transactions : prevSnap.transactions;
        const recalcAccounts = recalculateAccountBalances(nextAccounts, nextTransactions);
        nextSnap.transactions = nextTransactions;
        nextSnap.accounts = recalcAccounts;
        if (patch.transactions !== undefined) setTransactions(nextTransactions);
        setAccounts(recalcAccounts);
      }
      stateSnapshotRef.current = nextSnap;
    },
    [
      stateSnapshotRef,
      setCategories,
      setBudgets,
      setGoals,
      setDebts,
      setInvestments,
      setRecurringRules,
      setSavingsChallenges,
      setSkyoneLoan,
      setGoldPortfolio,
      setInteriorStudio,
      setSettings,
      setTransactions,
      setAccounts,
    ]
  );

  const flushOutboxQueue = useCallback(
    async (targetHouseholdId: string): Promise<boolean> => {
      const queue = loadOutboxQueue();
      if (queue.length === 0) {
        syncOutboxState([]);
        return true;
      }

      if (typeof navigator !== "undefined" && !navigator.onLine) {
        syncOutboxState(queue);
        return false;
      }

      const report = await flushOutboxEntriesPure(
        queue,
        async (mutation) => {
          const res = await supabaseService.executeMutation(targetHouseholdId, mutation);
          applyMutationConflictResult(res);
        },
        {
          classifyError: (err) =>
            isSchemaMismatchError(err) ? "SCHEMA_MISMATCH" : "RETRYABLE",
        }
      );

      saveOutboxQueue(report.remainingEntries);
      syncOutboxState(report.remainingEntries);

      if (report.lastError) {
        setCloudError(report.lastError);
      }

      return report.remainingEntries.length === 0;
    },
    [syncOutboxState, applyMutationConflictResult]
  );

  const queueCloudMutation = useCallback(
    (mutation: CloudMutation) => {
      const hh = householdRef.current;
      if (!isSupabaseConfigured || !hh) return;

      const isOffline = typeof navigator !== "undefined" && !navigator.onLine;
      if (isOffline) {
        const next = enqueueOutboxMutation(mutation);
        syncOutboxState(next);
        return;
      }

      suppressRealtimeTables(getTablesForCloudMutation(mutation), 2500);

      const laneKey = getCloudMutationLaneKey(mutation);
      void cloudMutationQueueRef.current.enqueue(laneKey, async () => {
        try {
          const res = await supabaseService.executeMutation(hh.id, mutation);
          applyMutationConflictResult(res);
          setLastSyncedAt(new Date());
        } catch (err: unknown) {
          let mutationToQueue: CloudMutation = mutation;
          if (err instanceof JsonbCasConflictError) {
            if (mutation.type === "UPSERT_SKYONE_LOAN") {
              const merged = err.mergedPayload as MortgageContract;
              stateSnapshotRef.current = { ...stateSnapshotRef.current, skyoneLoan: merged };
              setSkyoneLoan(merged);
              mutationToQueue = { type: "UPSERT_SKYONE_LOAN", payload: merged };
            } else if (mutation.type === "UPSERT_GOLD_PORTFOLIO") {
              const merged = err.mergedPayload as GoldPortfolioState;
              stateSnapshotRef.current = { ...stateSnapshotRef.current, goldPortfolio: merged };
              setGoldPortfolio(merged);
              mutationToQueue = { type: "UPSERT_GOLD_PORTFOLIO", payload: merged };
            } else if (mutation.type === "UPSERT_INTERIOR_STUDIO") {
              const merged = err.mergedPayload as InteriorStudioState;
              stateSnapshotRef.current = { ...stateSnapshotRef.current, interiorStudio: merged };
              setInteriorStudio(merged);
              mutationToQueue = { type: "UPSERT_INTERIOR_STUDIO", payload: merged };
            }
            setLastConflictNotice(err.message);
          } else if (isSchemaMismatchError(err)) {
            const schemaMsg =
              err instanceof Error
                ? err.message
                : "Cơ sở dữ liệu Supabase chưa chạy migration bảng/cột tương ứng.";
            const next = enqueueOutboxMutation(mutationToQueue, {
              initialStatus: "PAUSED_SCHEMA_MISMATCH",
              lastError: schemaMsg,
            });
            syncOutboxState(next);
            setCloudError(schemaMsg);
            return;
          }
          const next = enqueueOutboxMutation(mutationToQueue);
          syncOutboxState(next);
        }
      });
    },
    [
      stateSnapshotRef,
      setSkyoneLoan,
      setGoldPortfolio,
      setInteriorStudio,
      syncOutboxState,
      applyMutationConflictResult,
      suppressRealtimeTables,
    ]
  );

  const flushPendingInteriorCloudMutation = useCallback(() => {
    if (interiorCloudDebounceRef.current !== null && typeof window !== "undefined") {
      window.clearTimeout(interiorCloudDebounceRef.current);
      interiorCloudDebounceRef.current = null;
    }
    const pendingInterior = pendingInteriorCloudStateRef.current;
    if (pendingInterior) {
      pendingInteriorCloudStateRef.current = null;
      queueCloudMutation({ type: "UPSERT_INTERIOR_STUDIO", payload: pendingInterior });
    }
  }, [interiorCloudDebounceRef, pendingInteriorCloudStateRef, queueCloudMutation]);

  const queueAffectedAccountsMutation = useCallback(
    (
      prevAccounts: Account[],
      nextAccounts: Account[],
      touchedAccountIds?: Iterable<string | undefined>
    ) => {
      const prevById = new Map(prevAccounts.map((a) => [a.id, a]));
      const touchedSet = new Set<string>();
      if (touchedAccountIds) {
        for (const id of touchedAccountIds) {
          if (id) touchedSet.add(id);
        }
      }
      const changed = nextAccounts.filter((acc) => {
        const prev = prevById.get(acc.id);
        if (!prev) return true;
        if (prev.currentBalance !== acc.currentBalance) return true;
        return touchedSet.has(acc.id) && prev !== acc;
      });
      if (changed.length === 0) return;
      if (changed.length === 1) {
        queueCloudMutation({ type: "UPSERT_ACCOUNT", payload: changed[0] });
      } else {
        queueCloudMutation({ type: "UPSERT_ACCOUNTS_BATCH", payload: changed });
      }
    },
    [queueCloudMutation]
  );

  const retryOutboxEntry = useCallback(
    async (key: string) => {
      const current = loadOutboxQueue();
      const reset = resetOutboxEntryForRetry(current, key);
      saveOutboxQueue(reset);
      syncOutboxState(reset);
      const hh = householdRef.current;
      if (hh) {
        await flushOutboxQueue(hh.id);
      }
    },
    [syncOutboxState, flushOutboxQueue]
  );

  const retryAllFailedOutbox = useCallback(async () => {
    const current = loadOutboxQueue();
    const reset = resetAllFailedOutboxEntries(current);
    saveOutboxQueue(reset);
    syncOutboxState(reset);
    const hh = householdRef.current;
    if (hh) {
      await flushOutboxQueue(hh.id);
    }
  }, [syncOutboxState, flushOutboxQueue]);

  const discardOutboxEntry = useCallback(
    (key: string) => {
      const current = loadOutboxQueue();
      const next = removeOutboxEntryByKey(current, key);
      saveOutboxQueue(next);
      syncOutboxState(next);
    },
    [syncOutboxState]
  );

  const syncWithCloud = useCallback(async () => {
    const hh = householdRef.current;
    if (!isSupabaseConfigured || !hh) {
      return;
    }

    setIsSyncing(true);
    setCloudError(null);
    try {
      await flushOutboxQueue(hh.id);
      const cloudData = await supabaseService.fetchAllData(hh.id);
      if (cloudData) {
        applyCloudDataToState(cloudData);
        setLastSyncedAt(new Date());
      }
      setHasCompletedInitialCloudSync(true);
    } catch (err) {
      console.warn("Cloud sync warning:", err);
      setCloudError(err instanceof Error ? err.message : "Lỗi đồng bộ với Supabase.");
      if (typeof navigator !== "undefined" && !navigator.onLine) {
        setHasCompletedInitialCloudSync(true);
      }
    } finally {
      setIsSyncing(false);
    }
  }, [flushOutboxQueue, applyCloudDataToState]);

  const signInCloud = useCallback(
    async (email: string, password: string): Promise<boolean> => {
      setCloudError(null);
      const res = await supabaseService.signInWithPassword(email, password);
      if (res.error || !res.user) {
        setCloudError(res.error || "Đăng nhập thất bại.");
        return false;
      }
      const nextSess = rotateLoginSessionId(res.user.id);
      setLoginSessionId(nextSess);
      setSnoozedToastIds([]);
      setCloudUser(res.user);
      return true;
    },
    [setLoginSessionId, setSnoozedToastIds]
  );

  const signUpCloud = useCallback(
    async (
      email: string,
      password: string,
      profileMeta?: { displayName?: string; memberSlot?: AuthMemberId }
    ): Promise<{ ok: boolean; needsEmailConfirm?: boolean; alreadyRegistered?: boolean }> => {
      setCloudError(null);
      const res = await supabaseService.signUpWithPassword(email, password, profileMeta);
      if (res.error) {
        setCloudError(res.error);
        return { ok: false };
      }
      if (res.alreadyRegistered) {
        return { ok: false, alreadyRegistered: true };
      }
      if (!res.needsEmailConfirm && res.user) {
        setCloudUser(res.user);
        const profile = await supabaseService.fetchMyProfile(res.user.id);
        if (profile) {
          setCloudProfile(profile);
        }
      }
      return { ok: true, needsEmailConfirm: res.needsEmailConfirm };
    },
    []
  );

  const resendSignupConfirmationCloud = useCallback(async (email: string): Promise<boolean> => {
    setCloudError(null);
    const res = await supabaseService.resendConfirmationEmail(email);
    if (!res.success) {
      setCloudError(res.error || "Không gửi lại được email xác nhận.");
      return false;
    }
    return true;
  }, []);

  const updateCloudProfile = useCallback(
    async (patch: { displayName?: string; memberSlot?: AuthMemberId }): Promise<boolean> => {
      if (!cloudUser) return false;
      setCloudError(null);
      const updated = await supabaseService.updateMyProfile(cloudUser.id, patch);
      if (!updated) {
        setCloudError("Không thể cập nhật hồ sơ cá nhân trên Cloud.");
        return false;
      }
      setCloudProfile(updated);
      return true;
    },
    [cloudUser]
  );

  const sendMagicLinkCloud = useCallback(async (email: string): Promise<boolean> => {
    setCloudError(null);
    const res = await supabaseService.sendMagicLink(email);
    if (!res.success) {
      setCloudError(res.error || "Không gửi được liên kết đăng nhập.");
      return false;
    }
    return true;
  }, []);

  const requestPasswordResetCloud = useCallback(async (email: string): Promise<boolean> => {
    setCloudError(null);
    const res = await supabaseService.requestPasswordReset(email);
    if (!res.success) {
      setCloudError(res.error || "Không gửi được email đặt lại mật khẩu.");
      return false;
    }
    return true;
  }, []);

  const completePasswordRecoveryCloud = useCallback(async (newPassword: string): Promise<boolean> => {
    setCloudError(null);
    const res = await supabaseService.updateUserPassword(newPassword);
    if (!res.success) {
      setCloudError(res.error || "Không thể cập nhật mật khẩu mới.");
      return false;
    }
    setIsPasswordRecoveryMode(false);
    if (typeof window !== "undefined") {
      try {
        const cleanUrl = window.location.pathname || "/";
        window.history.replaceState({}, document.title, cleanUrl);
      } catch {
        // ignore history replace errors
      }
    }
    return true;
  }, []);

  const refreshAccessProfile = useCallback(async () => {
    if (!isSupabaseConfigured || !cloudUser) return;
    try {
      const claimRes = await fetchWithCloudAuth("/api/admin/claim-status", {
        method: "POST",
      }).catch(() => null);
      if (claimRes && !claimRes.ok) {
        const claimBody = (await claimRes.json().catch(() => null)) as
          | { error?: { code?: string; message?: string } }
          | null;
        if (claimBody?.error?.code === "SERVICE_ROLE_KEY_MISSING" || claimRes.status >= 500) {
          setCloudError(
            claimBody?.error?.message ||
              "Máy chủ chưa thể đối chiếu trạng thái System Admin với Supabase."
          );
        }
      }
      const profile = await supabaseService.fetchMyProfile(cloudUser.id);
      setCloudProfile(profile);
      setAccessProfileLoaded(true);
      if (profile?.accessStatus === "APPROVED") {
        const hh = await supabaseService.fetchMyHousehold(cloudUser.id);
        setHousehold(hh);
        setActiveStorageScope({ userId: cloudUser.id, householdId: hh?.id ?? null });
      } else {
        setHousehold(null);
        setActiveStorageScope(null);
      }
    } catch (err) {
      setCloudError(err instanceof Error ? err.message : "Không thể kiểm tra trạng thái phê duyệt.");
    }
  }, [cloudUser]);

  const refreshAccessRequests = useCallback(async () => {
    if (!isSupabaseConfigured || !cloudUser) return;
    const res = await supabaseService.adminListAccessRequests();
    if (res.error) {
      setCloudError(res.error);
      return;
    }
    setAccessRequests(res.rows);
  }, [cloudUser]);

  const approveUserAccess = useCallback(
    async (targetUserId: string): Promise<boolean> => {
      setCloudError(null);
      const res = await supabaseService.adminSetUserAccessStatus(targetUserId, "APPROVED");
      if (!res.success) {
        setCloudError(res.error || "Không thể phê duyệt tài khoản.");
        return false;
      }
      await refreshAccessRequests();
      if (cloudUser?.id === targetUserId) {
        await refreshAccessProfile();
      }
      return true;
    },
    [cloudUser?.id, refreshAccessProfile, refreshAccessRequests]
  );

  const rejectOrSuspendUserAccess = useCallback(
    async (
      targetUserId: string,
      status: Extract<AccessStatus, "REJECTED" | "SUSPENDED">
    ): Promise<boolean> => {
      setCloudError(null);
      const res = await supabaseService.adminSetUserAccessStatus(targetUserId, status);
      if (!res.success) {
        setCloudError(res.error || "Không thể cập nhật quyền truy cập.");
        return false;
      }
      await refreshAccessRequests();
      return true;
    },
    [refreshAccessRequests]
  );

  const signOutCloud = useCallback(
    async (options?: { purgeLocalDeviceCache?: boolean }) => {
      const currentUserId = cloudUser?.id;
      const currentHouseholdId = householdRef.current?.id;
      flushPendingInteriorCloudMutation();
      if (currentHouseholdId) {
        await flushOutboxQueue(currentHouseholdId).catch(() => false);
      }
      if (options?.purgeLocalDeviceCache) {
        purgeUserScopedStorage(currentUserId);
        void clearAllSnagPhotos();
        void clearAllCustomGlbBuffers();
      }
      clearLoginSessionSnooze(currentUserId);
      setSnoozedToastIds([]);
      setActiveStorageScope(null);
      clearLocalFinanceMemory();
      setCloudUser(null);
      setCloudProfile(null);
      setHousehold(null);
      setAccessProfileLoaded(false);
      setAccessRequests([]);
      setCloudError(null);
      setIsPasswordRecoveryMode(false);
      await supabaseService.signOut();
    },
    [
      cloudUser?.id,
      clearLocalFinanceMemory,
      flushOutboxQueue,
      flushPendingInteriorCloudMutation,
      setSnoozedToastIds,
    ]
  );

  const cancelPasswordRecoveryCloud = useCallback(async () => {
    setIsPasswordRecoveryMode(false);
    if (typeof window !== "undefined") {
      try {
        const cleanUrl = window.location.pathname || "/";
        window.history.replaceState({}, document.title, cleanUrl);
      } catch {
        // ignore history replace errors
      }
    }
    await signOutCloud({ purgeLocalDeviceCache: false });
  }, [signOutCloud]);

  const pushLocalStateToCloud = useCallback(async (): Promise<boolean> => {
    const hh = householdRef.current;
    if (!isSupabaseConfigured || !hh) return false;

    setIsSyncing(true);
    setCloudError(null);
    suppressRealtimeTables(ALL_DATA_REALTIME_TABLES, 3000);
    try {
      const mergeRes = await supabaseService.mergeFullState(hh.id, stateSnapshotRef.current);
      if (typeof mergeRes.stateRevision === "number") {
        setHousehold((prev) =>
          prev ? { ...prev, stateRevision: mergeRes.stateRevision } : prev
        );
      }
      clearOutboxQueue();
      setOutboxEntries([]);
      setPendingOutboxCount(0);
      setLastSyncedAt(new Date());
      return true;
    } catch (err) {
      setCloudError(err instanceof Error ? err.message : "Không thể đẩy dữ liệu lên Cloud.");
      return false;
    } finally {
      setIsSyncing(false);
    }
  }, [stateSnapshotRef, suppressRealtimeTables]);

  const createCloudHousehold = useCallback(
    async (name: string, memberSlot: AuthMemberId): Promise<boolean> => {
      if (!cloudUser) return false;
      setIsSyncing(true);
      setCloudError(null);
      try {
        const displayName =
          memberSlot === "HUSBAND"
            ? stateSnapshotRef.current.settings.husbandName
            : stateSnapshotRef.current.settings.wifeName;
        const created = await supabaseService.createHousehold(name, memberSlot, displayName);
        if (created.error || !created.household) {
          setCloudError(created.error || "Không tạo được Tổ ấm Cloud.");
          return false;
        }
        setActiveStorageScope({ userId: cloudUser.id, householdId: created.household.id });
        suppressRealtimeTables(ALL_DATA_REALTIME_TABLES, 3000);
        await supabaseService.mergeFullState(created.household.id, stateSnapshotRef.current);
        clearOutboxQueue();
        setOutboxEntries([]);
        setPendingOutboxCount(0);

        const [refreshed, refreshedProfile] = await Promise.all([
          supabaseService.fetchMyHousehold(cloudUser.id),
          supabaseService.fetchMyProfile(cloudUser.id),
        ]);
        setHousehold(refreshed);
        setCloudProfile(refreshedProfile);
        setLastSyncedAt(new Date());
        return true;
      } catch (err) {
        setCloudError(err instanceof Error ? err.message : "Lỗi khi khởi tạo Tổ ấm Cloud.");
        return false;
      } finally {
        setIsSyncing(false);
      }
    },
    [cloudUser, stateSnapshotRef, suppressRealtimeTables]
  );

  const joinCloudHousehold = useCallback(
    async (inviteCode: string, memberSlot: AuthMemberId): Promise<boolean> => {
      if (!cloudUser) return false;
      setIsSyncing(true);
      setCloudError(null);
      try {
        const displayName =
          memberSlot === "HUSBAND"
            ? stateSnapshotRef.current.settings.husbandName
            : stateSnapshotRef.current.settings.wifeName;
        const joined = await supabaseService.joinHouseholdByCode(
          inviteCode,
          memberSlot,
          displayName
        );
        if (joined.error || !joined.household) {
          setCloudError(joined.error || "Mã mời không hợp lệ.");
          return false;
        }
        setActiveStorageScope({ userId: cloudUser.id, householdId: joined.household.id });

        const [refreshed, refreshedProfile] = await Promise.all([
          supabaseService.fetchMyHousehold(cloudUser.id),
          supabaseService.fetchMyProfile(cloudUser.id),
        ]);
        setHousehold(refreshed);
        setCloudProfile(refreshedProfile);

        const remoteData = await supabaseService.fetchAllData(joined.household.id);
        if (remoteData) {
          const hasRemotePayload =
            remoteData.accounts.length > 0 ||
            remoteData.transactions.length > 0 ||
            remoteData.budgets.length > 0 ||
            remoteData.goals.length > 0 ||
            remoteData.debts.length > 0 ||
            remoteData.investments.length > 0 ||
            remoteData.recurringRules.length > 0 ||
            remoteData.savingsChallenges.length > 0 ||
            Boolean(remoteData.skyoneLoan) ||
            Boolean(remoteData.goldPortfolio) ||
            Boolean(remoteData.interiorStudio);

          if (hasRemotePayload) {
            const remoteAsStored: StoredAppStateV3 = {
              categories:
                remoteData.categories.length > 0
                  ? remoteData.categories
                  : stateSnapshotRef.current.categories,
              accounts:
                remoteData.accounts.length > 0
                  ? remoteData.accounts
                  : stateSnapshotRef.current.accounts,
              transactions: remoteData.transactions,
              budgets: remoteData.budgets,
              goals: remoteData.goals,
              debts: remoteData.debts,
              investments: remoteData.investments,
              recurringRules: remoteData.recurringRules,
              savingsChallenges: remoteData.savingsChallenges || [],
              settings: remoteData.sharedSettings
                ? mergeSharedSettingsWithLocal(
                    stateSnapshotRef.current.settings,
                    remoteData.sharedSettings
                  )
                : stateSnapshotRef.current.settings,
              skyoneLoan: remoteData.skyoneLoan || stateSnapshotRef.current.skyoneLoan,
              goldPortfolio: remoteData.goldPortfolio || stateSnapshotRef.current.goldPortfolio,
              interiorStudio: remoteData.interiorStudio || stateSnapshotRef.current.interiorStudio,
            };

            const merged = mergeFinanceData(remoteAsStored, stateSnapshotRef.current, {
              mode: "MERGE",
              keepLocalSecurity: true,
            });

            stateSnapshotRef.current = merged;
            setCategories(merged.categories);
            setAccounts(merged.accounts);
            setTransactions(merged.transactions);
            setBudgets(merged.budgets);
            setGoals(merged.goals);
            setDebts(merged.debts);
            setInvestments(merged.investments);
            setRecurringRules(merged.recurringRules);
            setSavingsChallenges(merged.savingsChallenges || []);
            setSettings(merged.settings);
            setSkyoneLoan(merged.skyoneLoan);
            setGoldPortfolio(merged.goldPortfolio);
            setInteriorStudio(merged.interiorStudio);
            saveStoredDataV3(merged);

            suppressRealtimeTables(ALL_DATA_REALTIME_TABLES, 3000);
            const mergeRes = await supabaseService.mergeFullState(joined.household.id, merged);
            if (typeof mergeRes.stateRevision === "number") {
              setHousehold((prev) =>
                prev ? { ...prev, stateRevision: mergeRes.stateRevision } : prev
              );
            }
          } else {
            suppressRealtimeTables(ALL_DATA_REALTIME_TABLES, 3000);
            const mergeRes = await supabaseService.mergeFullState(
              joined.household.id,
              stateSnapshotRef.current
            );
            if (typeof mergeRes.stateRevision === "number") {
              setHousehold((prev) =>
                prev ? { ...prev, stateRevision: mergeRes.stateRevision } : prev
              );
            }
          }
        }

        clearOutboxQueue();
        setOutboxEntries([]);
        setPendingOutboxCount(0);
        setLastSyncedAt(new Date());
        return true;
      } catch (err) {
        setCloudError(err instanceof Error ? err.message : "Lỗi ghép đôi Tổ ấm.");
        return false;
      } finally {
        setIsSyncing(false);
      }
    },
    [
      cloudUser,
      stateSnapshotRef,
      suppressRealtimeTables,
      setCategories,
      setAccounts,
      setTransactions,
      setBudgets,
      setGoals,
      setDebts,
      setInvestments,
      setRecurringRules,
      setSavingsChallenges,
      setSettings,
      setSkyoneLoan,
      setGoldPortfolio,
      setInteriorStudio,
    ]
  );

  const rotateHouseholdInviteCode = useCallback(async (): Promise<string | null> => {
    if (!household) return null;
    setCloudError(null);
    const res = await supabaseService.regenerateInviteCode(household.id);
    if (res.error || !res.inviteCode) {
      setCloudError(res.error || "Không thể đổi mã mời.");
      return null;
    }
    setHousehold((prev) => (prev ? { ...prev, inviteCode: res.inviteCode! } : null));
    return res.inviteCode;
  }, [household]);

  const leaveCloudHousehold = useCallback(async (): Promise<boolean> => {
    if (!household) return false;
    setCloudError(null);
    const res = await supabaseService.leaveHousehold(household.id);
    if (!res.success) {
      setCloudError(res.error || "Không thể rời Tổ ấm.");
      return false;
    }
    clearOutboxQueue();
    setOutboxEntries([]);
    setPendingOutboxCount(0);
    setHousehold(null);
    setCloudProfile((prev) => (prev ? { ...prev, householdId: null, role: null } : null));
    setLastSyncedAt(null);
    return true;
  }, [household]);

  // Khởi tạo phiên Supabase Auth hoặc nạp dữ liệu Cục bộ (LOCAL_ONLY_MODE) nếu chưa cấu hình Supabase
  useEffect(() => {
    if (!isSupabaseConfigured) {
      setActiveStorageScope({ userId: "local_device", householdId: "local_household" });
      const localData = loadStoredDataV3();
      const recalcLocalAccounts = recalculateAccountBalances(
        localData.accounts,
        localData.transactions
      );
      const nextLocalSnap: StoredAppStateV3 = {
        ...localData,
        accounts: recalcLocalAccounts,
        recurringRules: localData.recurringRules || [],
        savingsChallenges: localData.savingsChallenges || [],
        goldPortfolio: localData.goldPortfolio || createDefaultGoldPortfolio(),
        interiorStudio: localData.interiorStudio || createDefaultInteriorStudio(),
      };
      stateSnapshotRef.current = nextLocalSnap;
      setCategories(nextLocalSnap.categories);
      setTransactions(nextLocalSnap.transactions);
      setBudgets(nextLocalSnap.budgets);
      setGoals(nextLocalSnap.goals);
      setDebts(nextLocalSnap.debts);
      setInvestments(nextLocalSnap.investments);
      setRecurringRules(nextLocalSnap.recurringRules);
      setSavingsChallenges(nextLocalSnap.savingsChallenges || []);
      setSettings(nextLocalSnap.settings);
      setSkyoneLoan(nextLocalSnap.skyoneLoan);
      setGoldPortfolio(nextLocalSnap.goldPortfolio);
      setInteriorStudio(nextLocalSnap.interiorStudio);
      setAccounts(recalcLocalAccounts);

      if ("pinCode" in nextLocalSnap.settings) {
        void migrateLegacyPlaintextPin(nextLocalSnap.settings).then(
          ({ settings: migratedSettings, migrated }) => {
            if (!migrated) return;
            const updatedSnap = { ...stateSnapshotRef.current, settings: migratedSettings };
            stateSnapshotRef.current = updatedSnap;
            setSettings(migratedSettings);
            saveStoredDataV3(updatedSnap);
          }
        );
      }

      const currentKey = getCurrentMonthKey();
      const hasCurrentData =
        localData.transactions.some((tx) => tx.date.startsWith(currentKey)) ||
        localData.budgets.some((b) => b.month === currentKey);
      if (hasCurrentData) {
        setSelectedMonth(currentKey);
      } else if (localData.transactions.length > 0) {
        const sortedMonths = localData.transactions
          .map((tx) => tx.date.slice(0, 7))
          .filter((m) => /^\d{4}-\d{2}$/.test(m))
          .sort((a, b) => b.localeCompare(a));
        if (sortedMonths[0]) {
          setSelectedMonth(sortedMonths[0]);
        }
      }

      const currentRoute =
        typeof window !== "undefined"
          ? parseAppRoute(window.location.pathname, window.location.search)
          : null;
      const isDirectLoginRoute = Boolean(currentRoute?.isLoginRoute);
      const hasConfiguredCredential = hasAnyAuthCredential(localData.settings);
      const shouldLockOnStartup =
        localData.settings.requireAuthOnOpen !== undefined
          ? Boolean(localData.settings.requireAuthOnOpen) && hasConfiguredCredential
          : hasAnyAppPasscode(localData.settings);
      setIsAppLocked(shouldLockOnStartup || isDirectLoginRoute);

      const initialLocalOutbox = loadOutboxQueue();
      setOutboxEntries(initialLocalOutbox);
      setPendingOutboxCount(initialLocalOutbox.length);

      setAuthInitialized(true);
      return;
    }

    if (typeof window !== "undefined") {
      const hasRecoveryHint =
        /(?:^|[&#?])type=recovery(?:&|$)/i.test(window.location.hash) ||
        new URLSearchParams(window.location.search).get("type") === "recovery";
      if (hasRecoveryHint) {
        setIsPasswordRecoveryMode(true);
      }
    }

    void supabaseService.getCurrentSessionUser().then((user) => {
      setCloudUser(user);
      setAuthInitialized(true);
    });

    const unsubscribeAuth = supabaseService.onAuthChange((user, event) => {
      if (event === "PASSWORD_RECOVERY") {
        setIsPasswordRecoveryMode(true);
      }
      setCloudUser(user);
      setAuthInitialized(true);
      if (!user) {
        setIsPasswordRecoveryMode(false);
        setActiveStorageScope(null);
        setCloudProfile(null);
        setHousehold(null);
        setAccessProfileLoaded(false);
        setAccessRequests([]);
        clearLocalFinanceMemory();
      }
    });

    return () => {
      unsubscribeAuth();
    };
  }, [
    clearLocalFinanceMemory,
    stateSnapshotRef,
    setCategories,
    setTransactions,
    setBudgets,
    setGoals,
    setDebts,
    setInvestments,
    setRecurringRules,
    setSavingsChallenges,
    setSettings,
    setSkyoneLoan,
    setGoldPortfolio,
    setInteriorStudio,
    setAccounts,
    setSelectedMonth,
    setIsAppLocked,
  ]);

  // Nạp trạng thái phê duyệt Admin + Profile + Tổ ấm (fail-closed) khi có Cloud User
  useEffect(() => {
    if (!isSupabaseConfigured) {
      return;
    }
    if (!cloudUser) {
      setActiveStorageScope(null);
      setCloudProfile(null);
      setHousehold(null);
      setAccessProfileLoaded(false);
      return;
    }

    let cancelled = false;
    setAccessProfileLoaded(false);

    const bootstrapAccess = async () => {
      let profile = await supabaseService.fetchMyProfile(cloudUser.id);
      if (cancelled) return;

      if (!profile || (profile.accessStatus !== "APPROVED" && !profile.isSystemAdmin)) {
        const claimRes = await fetchWithCloudAuth("/api/admin/claim-status", {
          method: "POST",
        }).catch(() => null);
        if (claimRes && !claimRes.ok) {
          const claimBody = (await claimRes.json().catch(() => null)) as
            | { error?: { code?: string; message?: string } }
            | null;
          if (claimBody?.error?.code === "SERVICE_ROLE_KEY_MISSING" || claimRes.status >= 500) {
            setCloudError(
              claimBody?.error?.message ||
                "Máy chủ chưa thể đối chiếu trạng thái System Admin với Supabase."
            );
          }
        }
        profile = await supabaseService.fetchMyProfile(cloudUser.id);
        if (cancelled) return;
      }

      setCloudProfile(profile);
      setAccessProfileLoaded(true);

      if (!profile || profile.accessStatus !== "APPROVED") {
        setHousehold(null);
        setActiveStorageScope(null);
        clearLocalFinanceMemory();
        return;
      }

      const hh = await supabaseService.fetchMyHousehold(cloudUser.id);
      if (cancelled) return;

      setHousehold(hh);
      const scope = { userId: cloudUser.id, householdId: hh?.id ?? null };
      setActiveStorageScope(scope);

      if (getRememberCloudEmailPreference() && cloudUser.email) {
        saveRememberedCloudEmail({
          email: cloudUser.email,
          displayName: profile.displayName || cloudUser.email,
          householdName: hh?.name,
        });
      }

      const scopedData = loadStoredDataV3();
      const recalcScopedAccounts = recalculateAccountBalances(
        scopedData.accounts,
        scopedData.transactions
      );
      const nextScopedSnap: StoredAppStateV3 = {
        ...scopedData,
        accounts: recalcScopedAccounts,
        recurringRules: scopedData.recurringRules || [],
        savingsChallenges: scopedData.savingsChallenges || [],
        goldPortfolio: scopedData.goldPortfolio || createDefaultGoldPortfolio(),
        interiorStudio: scopedData.interiorStudio || createDefaultInteriorStudio(),
      };
      stateSnapshotRef.current = nextScopedSnap;
      setCategories(nextScopedSnap.categories);
      setTransactions(nextScopedSnap.transactions);
      setBudgets(nextScopedSnap.budgets);
      setGoals(nextScopedSnap.goals);
      setDebts(nextScopedSnap.debts);
      setInvestments(nextScopedSnap.investments);
      setRecurringRules(nextScopedSnap.recurringRules);
      setSavingsChallenges(nextScopedSnap.savingsChallenges || []);
      setSettings(nextScopedSnap.settings);
      setSkyoneLoan(nextScopedSnap.skyoneLoan);
      setGoldPortfolio(nextScopedSnap.goldPortfolio);
      setInteriorStudio(nextScopedSnap.interiorStudio);
      setAccounts(recalcScopedAccounts);

      if ("pinCode" in nextScopedSnap.settings) {
        void migrateLegacyPlaintextPin(nextScopedSnap.settings).then(
          ({ settings: migratedSettings, migrated }) => {
            if (cancelled || !migrated) return;
            const updatedSnap = { ...stateSnapshotRef.current, settings: migratedSettings };
            stateSnapshotRef.current = updatedSnap;
            setSettings(migratedSettings);
            saveStoredDataV3(updatedSnap);
          }
        );
      }

      const currentKey = getCurrentMonthKey();
      const hasCurrentData =
        scopedData.transactions.some((tx) => tx.date.startsWith(currentKey)) ||
        scopedData.budgets.some((b) => b.month === currentKey);
      if (hasCurrentData) {
        setSelectedMonth(currentKey);
      } else if (scopedData.transactions.length > 0) {
        const sortedMonths = scopedData.transactions
          .map((tx) => tx.date.slice(0, 7))
          .filter((m) => /^\d{4}-\d{2}$/.test(m))
          .sort((a, b) => b.localeCompare(a));
        if (sortedMonths[0]) {
          setSelectedMonth(sortedMonths[0]);
        }
      }

      const currentRoute =
        typeof window !== "undefined"
          ? parseAppRoute(window.location.pathname, window.location.search)
          : null;
      const isDirectLoginRoute = Boolean(currentRoute?.isLoginRoute);
      const hasConfiguredCredential = hasAnyAuthCredential(scopedData.settings);
      const shouldLockOnStartup =
        scopedData.settings.requireAuthOnOpen !== undefined
          ? Boolean(scopedData.settings.requireAuthOnOpen) && hasConfiguredCredential
          : hasAnyAppPasscode(scopedData.settings);
      setIsAppLocked(shouldLockOnStartup || isDirectLoginRoute);

      const initialOutbox = loadOutboxQueue();
      setOutboxEntries(initialOutbox);
      setPendingOutboxCount(initialOutbox.length);
    };

    void bootstrapAccess();

    const handleProfileSnapshot = (latestProfile: CloudProfile | null) => {
      if (cancelled) return;
      setCloudProfile(latestProfile);
      if (!latestProfile || latestProfile.accessStatus !== "APPROVED") {
        setHousehold(null);
        setActiveStorageScope(null);
        clearLocalFinanceMemory();
      } else {
        void supabaseService.fetchMyHousehold(cloudUser.id).then((hh) => {
          if (cancelled) return;
          setHousehold(hh);
          setActiveStorageScope({ userId: cloudUser.id, householdId: hh?.id ?? null });
        });
      }
    };

    const unsubscribeProfile = supabaseService.subscribeMyProfileChanges(
      cloudUser.id,
      handleProfileSnapshot,
      {
        onReconnectRecover: () => {
          void supabaseService.fetchMyProfile(cloudUser.id).then(handleProfileSnapshot);
        },
      }
    );

    return () => {
      cancelled = true;
      unsubscribeProfile();
    };
  }, [
    cloudUser,
    clearLocalFinanceMemory,
    stateSnapshotRef,
    setCategories,
    setTransactions,
    setBudgets,
    setGoals,
    setDebts,
    setInvestments,
    setRecurringRules,
    setSavingsChallenges,
    setSettings,
    setSkyoneLoan,
    setGoldPortfolio,
    setInteriorStudio,
    setAccounts,
    setSelectedMonth,
    setIsAppLocked,
  ]);

  // Đăng ký Supabase Realtime & tự động xả hàng đợi CHỈ KHI đã được phê duyệt & thuộc Tổ ấm
  useEffect(() => {
    if (
      !isSupabaseConfigured ||
      !cloudUser ||
      !household ||
      cloudProfile?.accessStatus !== "APPROVED"
    ) {
      setHasCompletedInitialCloudSync(!isSupabaseConfigured);
      return;
    }

    setHasCompletedInitialCloudSync(false);
    setActiveStorageScope({ userId: cloudUser.id, householdId: household.id });
    void syncWithCloud();

    const unsubscribeRealtime = supabaseService.subscribeHouseholdRealtime(
      household.id,
      (changedTable) => {
        if (changedTable === "household_members" || changedTable === "households") {
          void Promise.all([
            supabaseService.fetchMyHousehold(cloudUser.id),
            supabaseService.fetchMyProfile(cloudUser.id),
          ]).then(([hh, profile]) => {
            setHousehold(hh);
            if (profile) {
              setCloudProfile(profile);
              if (profile.accessStatus !== "APPROVED") {
                setActiveStorageScope(null);
                clearLocalFinanceMemory();
              }
            }
          });
          return;
        }

        const ignoreUntil = ignoreRealtimeTableUntilRef.current.get(changedTable) ?? 0;
        if (Date.now() < ignoreUntil) {
          return;
        }

        pendingRealtimeTablesRef.current.add(changedTable);
        if (syncDebounceRef.current) {
          window.clearTimeout(syncDebounceRef.current);
        }
        syncDebounceRef.current = window.setTimeout(() => {
          const tablesToPull = Array.from(pendingRealtimeTablesRef.current);
          pendingRealtimeTablesRef.current.clear();

          if (tablesToPull.length === 0) return;
          if (tablesToPull.length > 3) {
            void syncWithCloud();
            return;
          }

          void (async () => {
            try {
              const patches = await Promise.all(
                tablesToPull.map((tbl) =>
                  supabaseService.fetchSingleTablePatch(household.id, tbl)
                )
              );
              let appliedAny = false;
              for (const patch of patches) {
                if (patch) {
                  applyCloudTablePatchToState(patch);
                  appliedAny = true;
                }
              }
              if (appliedAny) {
                setLastSyncedAt(new Date());
              }
            } catch (err) {
              console.warn("Incremental Realtime pull failed, falling back to full sync:", err);
              void syncWithCloud();
            }
          })();
        }, 450);
      },
      {
        onReconnectRecover: () => {
          void syncWithCloud();
        },
      }
    );

    const handleOnline = () => {
      void syncWithCloud();
    };
    window.addEventListener("online", handleOnline);

    return () => {
      unsubscribeRealtime();
      window.removeEventListener("online", handleOnline);
      if (syncDebounceRef.current) {
        window.clearTimeout(syncDebounceRef.current);
      }
      pendingRealtimeTablesRef.current.clear();
    };
  }, [
    cloudUser,
    household?.id,
    cloudProfile?.accessStatus,
    syncWithCloud,
    applyCloudTablePatchToState,
    clearLocalFinanceMemory,
  ]);

  // Tự động lưu vào LocalStorage phân vùng (debounce 350ms + flush khi đóng/ẩn tab)
  useEffect(() => {
    if (!isLoaded || !isWorkspaceAccessible) return;
    if (localSaveTimerRef.current !== null) {
      window.clearTimeout(localSaveTimerRef.current);
    }
    localSaveTimerRef.current = window.setTimeout(() => {
      localSaveTimerRef.current = null;
      const ok = saveStoredDataV3({
        categories,
        accounts,
        transactions,
        budgets,
        goals,
        debts,
        investments,
        recurringRules,
        savingsChallenges,
        settings,
        skyoneLoan,
        goldPortfolio,
        interiorStudio,
      });
      if (!ok) {
        setCloudError(
          "Bộ nhớ trình duyệt (localStorage) sắp đầy — không thể lưu đệm cục bộ mới nhất. Hãy xuất sao lưu hoặc dọn bớt dữ liệu cũ."
        );
      }
    }, 350);

    return () => {
      if (localSaveTimerRef.current !== null) {
        window.clearTimeout(localSaveTimerRef.current);
        localSaveTimerRef.current = null;
      }
    };
  }, [
    isWorkspaceAccessible,
    categories,
    accounts,
    transactions,
    budgets,
    goals,
    debts,
    investments,
    recurringRules,
    savingsChallenges,
    settings,
    skyoneLoan,
    goldPortfolio,
    interiorStudio,
    isLoaded,
  ]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const flushOnLeave = () => {
      if (isLoaded && isWorkspaceAccessible && localSaveTimerRef.current !== null) {
        window.clearTimeout(localSaveTimerRef.current);
        localSaveTimerRef.current = null;
        saveStoredDataV3(stateSnapshotRef.current);
      }
      flushPendingInteriorCloudMutation();
    };
    const handleVisibility = () => {
      if (document.visibilityState === "hidden") {
        flushOnLeave();
      }
    };
    window.addEventListener("pagehide", flushOnLeave);
    window.addEventListener("beforeunload", flushOnLeave);
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      window.removeEventListener("pagehide", flushOnLeave);
      window.removeEventListener("beforeunload", flushOnLeave);
      document.removeEventListener("visibilitychange", handleVisibility);
      flushOnLeave();
    };
  }, [isLoaded, isWorkspaceAccessible, stateSnapshotRef, flushPendingInteriorCloudMutation]);

  return {
    isSupabaseEnvReady: isSupabaseConfigured,
    authGateStage,
    isWorkspaceAccessible,
    cloudUser,
    cloudProfile,
    household,
    setHousehold,
    householdRef,
    accessRequests,
    isCloudConnected,
    isSyncing,
    lastSyncedAt,
    pendingOutboxCount,
    failedOutboxCount,
    outboxEntries,
    lastConflictNotice,
    dismissConflictNotice,
    retryOutboxEntry,
    retryAllFailedOutbox,
    discardOutboxEntry,
    cloudError,
    setCloudError,
    clearCloudError,
    syncWithCloud,
    refreshAccessProfile,
    refreshAccessRequests,
    approveUserAccess,
    rejectOrSuspendUserAccess,
    signInCloud,
    signUpCloud,
    resendSignupConfirmationCloud,
    updateCloudProfile,
    sendMagicLinkCloud,
    isPasswordRecoveryMode,
    requestPasswordResetCloud,
    completePasswordRecoveryCloud,
    cancelPasswordRecoveryCloud,
    signOutCloud,
    createCloudHousehold,
    joinCloudHousehold,
    rotateHouseholdInviteCode,
    leaveCloudHousehold,
    pushLocalStateToCloud,
    hasCompletedInitialCloudSync,
    suppressRealtimeTables,
    queueCloudMutation,
    queueAffectedAccountsMutation,
  };
}
