"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import { flushSync } from "react-dom";
import type {
  AppSettings,
  AuthMemberId,
  DataAdminCollectionKey,
  FinanceTab,
  GoldRouteTab,
  InteriorRouteTab,
  InteriorStudioState,
  MemberAuthConfig,
  QuickAuthViewId,
  SkyOneRouteTab,
  SubAppId,
  SystemHubTabId,
  ThemeMode,
  Transaction,
  TransactionType,
} from "@/types/finance";
import type { NavTab, OverviewSubTab, PerspectiveMode } from "@/context/financeContextTypes";
import { getDefaultDataAdminCollectionForApp } from "@/context/financeDomainHelpers";
import {
  buildAppPath,
  getAppDocumentTitle,
  getSavedSubAppTabs,
  parseAppRoute,
  saveActiveApp,
  saveSubAppTab,
} from "@/lib/appRouting";
import {
  getMemberAuthConfig,
  hasAnyAppPasscode,
  hasAnyAuthCredential,
  hashPasscode,
  isLegacyPasscodeHash,
  isQuickAuthViewProtected,
  stripPlaintextPin,
  verifyPasscode,
} from "@/lib/authSecurity";
import type { StoredAppStateV3 } from "@/lib/storage";
import { runThemeCircularReveal, type ThemeTransitionTriggerEvent } from "@/lib/themeTransition";
import { rotateLoginSessionId } from "@/lib/toastSnooze";

export interface UseSecurityAndShellDomainParams {
  isLoaded: boolean;
  setIsLoaded: React.Dispatch<React.SetStateAction<boolean>>;
  activeApp: SubAppId;
  setActiveApp: React.Dispatch<React.SetStateAction<SubAppId>>;
  activePerspective: PerspectiveMode;
  setActivePerspective: React.Dispatch<React.SetStateAction<PerspectiveMode>>;
  settings: AppSettings;
  setSettings: React.Dispatch<React.SetStateAction<AppSettings>>;
  isAppLocked: boolean;
  setIsAppLocked: React.Dispatch<React.SetStateAction<boolean>>;
  unlockedProtectedViews: QuickAuthViewId[];
  setUnlockedProtectedViews: React.Dispatch<React.SetStateAction<QuickAuthViewId[]>>;
  activeUserKey: string | null;
  setLoginSessionId: React.Dispatch<React.SetStateAction<string>>;
  setSnoozedToastIds: React.Dispatch<React.SetStateAction<string[]>>;
  setInteriorStudio: React.Dispatch<React.SetStateAction<InteriorStudioState>>;
  setGoldSimulatorPresetTarget: React.Dispatch<
    React.SetStateAction<{ amountVnd: number; label: string } | null>
  >;
  stateSnapshotRef: React.MutableRefObject<StoredAppStateV3>;
}

export function useSecurityAndShellDomain(params: UseSecurityAndShellDomainParams) {
  const {
    isLoaded,
    setIsLoaded,
    activeApp,
    setActiveApp,
    activePerspective,
    setActivePerspective,
    settings,
    setSettings,
    isAppLocked,
    setIsAppLocked,
    unlockedProtectedViews,
    setUnlockedProtectedViews,
    activeUserKey,
    setLoginSessionId,
    setSnoozedToastIds,
    setInteriorStudio,
    setGoldSimulatorPresetTarget,
    stateSnapshotRef,
  } = params;

  const [activeTab, setActiveTabState] = useState<NavTab>("overview");
  const [overviewTab, setOverviewTab] = useState<OverviewSubTab>("CASHFLOW");
  const [transactionModalState, setTransactionModalState] = useState<{
    isOpen: boolean;
    defaultType: TransactionType;
    editTransaction: Transaction | null;
  }>({
    isOpen: false,
    defaultType: "EXPENSE",
    editTransaction: null,
  });
  const [skyoneTab, setSkyoneTabState] = useState<SkyOneRouteTab>("OVERVIEW");
  const [skyoneHighlightPeriod, setSkyoneHighlightPeriod] = useState<number | null>(null);
  const [goldTab, setGoldTabState] = useState<GoldRouteTab>("OVERVIEW");
  const [interiorTab, setInteriorTabState] = useState<InteriorRouteTab>("STUDIO");
  const [systemHubState, setSystemHubState] = useState<{
    isOpen: boolean;
    activeTab: SystemHubTabId;
    targetCollection?: DataAdminCollectionKey;
  }>({
    isOpen: false,
    activeTab: "settings",
    targetCollection: undefined,
  });
  const [skyoneAutoSyncedNotice, setSkyoneAutoSyncedNotice] = useState<string | null>(null);
  const [isPrivacyMode, setIsPrivacyMode] = useState<boolean>(true);

  // Khởi tạo tuyến URL & trạng thái tải giao diện ban đầu
  useEffect(() => {
    const savedTabs = getSavedSubAppTabs();
    const initialRoute =
      typeof window !== "undefined"
        ? parseAppRoute(window.location.pathname, window.location.search)
        : null;

    if (initialRoute) {
      setActiveApp(initialRoute.app);
      setActiveTabState(
        initialRoute.app === "FINANCE"
          ? initialRoute.financeTab
          : savedTabs.FINANCE ?? initialRoute.financeTab
      );
      setSkyoneTabState(
        initialRoute.app === "SKYONE"
          ? initialRoute.skyoneTab
          : savedTabs.SKYONE ?? initialRoute.skyoneTab
      );
      setGoldTabState(
        initialRoute.app === "GOLD"
          ? initialRoute.goldTab
          : savedTabs.GOLD ?? initialRoute.goldTab
      );
      setInteriorTabState(
        initialRoute.app === "INTERIOR"
          ? initialRoute.interiorTab
          : savedTabs.INTERIOR ?? initialRoute.interiorTab
      );
      setSkyoneHighlightPeriod(initialRoute.highlightPeriod);
      if (initialRoute.goldTargetAmount && initialRoute.goldTargetAmount > 0) {
        setGoldSimulatorPresetTarget({
          amountVnd: initialRoute.goldTargetAmount,
          label: "Mục tiêu từ liên kết nhanh",
        });
      }
      saveActiveApp(initialRoute.app);
      if (initialRoute.systemHubTab) {
        setSystemHubState({
          isOpen: true,
          activeTab: initialRoute.systemHubTab,
          targetCollection:
            initialRoute.systemHubTab === "data_admin"
              ? getDefaultDataAdminCollectionForApp(initialRoute.app)
              : undefined,
        });
      }
    }

    setIsLoaded(true);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Đồng bộ URL route, document.title và nút Back/Forward của trình duyệt (gồm cả tuyến /login)
  useEffect(() => {
    if (!isLoaded || typeof window === "undefined") return;

    const handlePopState = () => {
      const parsed = parseAppRoute(window.location.pathname, window.location.search);
      if (parsed.isLoginRoute) {
        setUnlockedProtectedViews([]);
        setIsAppLocked(true);
        return;
      }
      const latestSettings = stateSnapshotRef.current.settings;
      if (!hasAnyAuthCredential(latestSettings) || !latestSettings.requireAuthOnOpen) {
        setIsAppLocked(false);
      }
      setActiveApp(parsed.app);
      setActiveTabState(parsed.financeTab);
      setSkyoneTabState(parsed.skyoneTab);
      setGoldTabState(parsed.goldTab);
      setInteriorTabState(parsed.interiorTab);
      setSkyoneHighlightPeriod(parsed.highlightPeriod);
      if (parsed.goldTargetAmount && parsed.goldTargetAmount > 0) {
        setGoldSimulatorPresetTarget({
          amountVnd: parsed.goldTargetAmount,
          label: "Mục tiêu từ liên kết nhanh",
        });
      }
      if (parsed.interiorScenarioId) {
        setInteriorStudio((prev) =>
          prev.scenarios.some((sc) => sc.id === parsed.interiorScenarioId)
            ? { ...prev, activeScenarioId: parsed.interiorScenarioId! }
            : prev
        );
      }
      saveActiveApp(parsed.app);
      if (parsed.systemHubTab) {
        setSystemHubState({
          isOpen: true,
          activeTab: parsed.systemHubTab,
          targetCollection:
            parsed.systemHubTab === "data_admin"
              ? getDefaultDataAdminCollectionForApp(parsed.app)
              : undefined,
        });
      } else {
        setSystemHubState((prev) => (prev.isOpen ? { ...prev, isOpen: false } : prev));
      }
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [
    isLoaded,
    stateSnapshotRef,
    setActiveApp,
    setIsAppLocked,
    setUnlockedProtectedViews,
    setGoldSimulatorPresetTarget,
    setInteriorStudio,
  ]);

  useEffect(() => {
    if (!isLoaded || typeof document === "undefined") return;
    document.title = getAppDocumentTitle(activeApp, activeTab, skyoneTab, goldTab, interiorTab);
  }, [isLoaded, activeApp, activeTab, skyoneTab, goldTab, interiorTab]);

  const switchSubApp = useCallback(
    (
      app: SubAppId,
      options?: {
        financeTab?: FinanceTab;
        skyoneTab?: SkyOneRouteTab;
        goldTab?: GoldRouteTab;
        interiorTab?: InteriorRouteTab;
        highlightPeriod?: number | null;
        goldTargetAmount?: number | null;
        interiorScenarioId?: string | null;
        restoreLastTab?: boolean;
      }
    ) => {
      const savedTabs = options?.restoreLastTab ? getSavedSubAppTabs() : {};
      const nextFinanceTab = options?.financeTab ?? savedTabs.FINANCE ?? activeTab;
      const nextSkyoneTab = options?.skyoneTab ?? savedTabs.SKYONE ?? skyoneTab;
      const nextGoldTab = options?.goldTab ?? savedTabs.GOLD ?? goldTab;
      const nextInteriorTab = options?.interiorTab ?? savedTabs.INTERIOR ?? interiorTab;
      const nextHighlight =
        options?.highlightPeriod !== undefined ? options.highlightPeriod : null;

      if (options?.goldTargetAmount && options.goldTargetAmount > 0) {
        setGoldSimulatorPresetTarget({
          amountVnd: options.goldTargetAmount,
          label: "Mục tiêu từ liên kết nhanh",
        });
      }

      if (options?.interiorScenarioId) {
        setInteriorStudio((prev) =>
          prev.scenarios.some((sc) => sc.id === options.interiorScenarioId)
            ? { ...prev, activeScenarioId: options.interiorScenarioId! }
            : prev
        );
      }

      setActiveApp(app);
      setSystemHubState((prev) => (prev.isOpen ? { ...prev, isOpen: false } : prev));

      if (options?.financeTab || (options?.restoreLastTab && app === "FINANCE" && savedTabs.FINANCE)) {
        const sanitizedFinance =
          nextFinanceTab === "data_admin" ||
          nextFinanceTab === "guide" ||
          nextFinanceTab === "settings"
            ? "overview"
            : nextFinanceTab;
        setActiveTabState(sanitizedFinance);
      }
      if (options?.skyoneTab || (options?.restoreLastTab && app === "SKYONE" && savedTabs.SKYONE)) {
        const sanitizedSkyone =
          nextSkyoneTab === "DATA_ADMIN" || nextSkyoneTab === "SETTINGS"
            ? "OVERVIEW"
            : nextSkyoneTab;
        setSkyoneTabState(sanitizedSkyone);
      }
      if (options?.goldTab || (options?.restoreLastTab && app === "GOLD" && savedTabs.GOLD)) {
        setGoldTabState(nextGoldTab);
      }
      if (
        options?.interiorTab ||
        (options?.restoreLastTab && app === "INTERIOR" && savedTabs.INTERIOR)
      ) {
        setInteriorTabState(nextInteriorTab);
      }

      const safeFinanceTabToSave =
        nextFinanceTab === "data_admin" ||
        nextFinanceTab === "guide" ||
        nextFinanceTab === "settings"
          ? "overview"
          : nextFinanceTab;
      const safeSkyoneTabToSave =
        nextSkyoneTab === "DATA_ADMIN" || nextSkyoneTab === "SETTINGS"
          ? "OVERVIEW"
          : nextSkyoneTab;

      if (app === "FINANCE") saveSubAppTab("FINANCE", safeFinanceTabToSave);
      if (app === "SKYONE") saveSubAppTab("SKYONE", safeSkyoneTabToSave);
      if (app === "GOLD") saveSubAppTab("GOLD", nextGoldTab);
      if (app === "INTERIOR") saveSubAppTab("INTERIOR", nextInteriorTab);

      setSkyoneHighlightPeriod(nextHighlight);
      saveActiveApp(app);

      if (typeof window !== "undefined") {
        const targetPath = buildAppPath(
          app,
          safeFinanceTabToSave,
          safeSkyoneTabToSave,
          nextHighlight,
          nextGoldTab,
          nextInteriorTab,
          {
            goldTargetAmount: options?.goldTargetAmount,
            interiorScenarioId: options?.interiorScenarioId,
          }
        );
        const currentFull = `${window.location.pathname}${window.location.search}`;
        if (currentFull !== targetPath) {
          window.history.pushState(null, "", targetPath);
        }
      }
    },
    [
      activeTab,
      skyoneTab,
      goldTab,
      interiorTab,
      setActiveApp,
      setGoldSimulatorPresetTarget,
      setInteriorStudio,
    ]
  );

  const openSystemHub = useCallback(
    (tab: SystemHubTabId = "settings", options?: { collection?: DataAdminCollectionKey }) => {
      setSystemHubState({
        isOpen: true,
        activeTab: tab,
        targetCollection:
          options?.collection ??
          (tab === "data_admin" ? getDefaultDataAdminCollectionForApp(activeApp) : undefined),
      });
    },
    [activeApp]
  );

  const closeSystemHub = useCallback(() => {
    setSystemHubState((prev) => ({ ...prev, isOpen: false }));
  }, []);

  const setSystemHubTab = useCallback(
    (tab: SystemHubTabId, options?: { collection?: DataAdminCollectionKey }) => {
      setSystemHubState((prev) => ({
        ...prev,
        activeTab: tab,
        targetCollection:
          options?.collection ??
          (tab === "data_admin"
            ? getDefaultDataAdminCollectionForApp(activeApp)
            : prev.targetCollection),
      }));
    },
    [activeApp]
  );

  const setActiveTab = useCallback(
    (tab: NavTab) => {
      if (tab === "settings" || tab === "data_admin" || tab === "guide") {
        openSystemHub(tab);
        return;
      }
      switchSubApp("FINANCE", { financeTab: tab, highlightPeriod: null });
    },
    [openSystemHub, switchSubApp]
  );

  const setSkyoneTab = useCallback(
    (tab: SkyOneRouteTab, highlightPeriod?: number | null) => {
      if (tab === "SETTINGS") {
        openSystemHub("settings");
        return;
      }
      if (tab === "DATA_ADMIN") {
        openSystemHub("data_admin", { collection: "skyone" });
        return;
      }
      switchSubApp("SKYONE", {
        skyoneTab: tab,
        highlightPeriod: highlightPeriod ?? null,
      });
    },
    [openSystemHub, switchSubApp]
  );

  const setGoldTab = useCallback(
    (tab: GoldRouteTab) => {
      switchSubApp("GOLD", { goldTab: tab });
    },
    [switchSubApp]
  );

  const setInteriorTab = useCallback(
    (tab: InteriorRouteTab) => {
      switchSubApp("INTERIOR", { interiorTab: tab });
    },
    [switchSubApp]
  );

  const openAppLauncher = useCallback(() => {
    switchSubApp("LAUNCHER");
  }, [switchSubApp]);

  const clearSkyoneHighlightPeriod = useCallback(() => {
    setSkyoneHighlightPeriod(null);
  }, []);

  const dismissSkyoneAutoSyncedNotice = useCallback(() => {
    setSkyoneAutoSyncedNotice(null);
  }, []);

  // Light / Dark Mode synchronization (mặc định Light Mode)
  const themeMode: ThemeMode = settings.themeMode === "dark" ? "dark" : "light";

  const syncThemeDocumentState = useCallback((mode: ThemeMode, _locked: boolean) => {
    if (typeof document === "undefined") return;
    const isDark = mode === "dark";
    document.documentElement.classList.toggle("dark", isDark);
    document.documentElement.style.colorScheme = isDark ? "dark" : "light";
    try {
      window.localStorage.setItem("HOME_MONI_THEME_MODE", mode);
    } catch {
      // ignore storage write error
    }
    let metaTheme = document.querySelector('meta[name="theme-color"]');
    if (!metaTheme) {
      metaTheme = document.createElement("meta");
      metaTheme.setAttribute("name", "theme-color");
      document.head.appendChild(metaTheme);
    }
    metaTheme.setAttribute("content", isDark ? "#0B1220" : "#F6F8FB");
  }, []);

  useEffect(() => {
    syncThemeDocumentState(themeMode, isAppLocked);
  }, [themeMode, isAppLocked, syncThemeDocumentState]);

  const setThemeMode = useCallback(
    (mode: ThemeMode, event?: ThemeTransitionTriggerEvent) => {
      if (mode === themeMode) return;
      runThemeCircularReveal({
        event,
        commitTheme: () => {
          syncThemeDocumentState(mode, isAppLocked);
          flushSync(() => {
            setSettings((prev) => ({ ...prev, themeMode: mode }));
          });
        },
      });
    },
    [themeMode, isAppLocked, syncThemeDocumentState, setSettings]
  );

  const toggleThemeMode = useCallback(
    (event?: ThemeTransitionTriggerEvent) => {
      const nextMode: ThemeMode = themeMode === "dark" ? "light" : "dark";
      runThemeCircularReveal({
        event,
        commitTheme: () => {
          syncThemeDocumentState(nextMode, isAppLocked);
          flushSync(() => {
            setSettings((prev) => ({ ...prev, themeMode: nextMode }));
          });
        },
      });
    },
    [themeMode, isAppLocked, syncThemeDocumentState, setSettings]
  );

  // Privacy, /login Route & Multi-Member Security Lock
  const hasPasscodeProtection = useMemo(() => hasAnyAppPasscode(settings), [settings]);
  const hasAuthCredential = useMemo(() => hasAnyAuthCredential(settings), [settings]);

  const isViewProtectedByQuickAuth = useCallback(
    (view: QuickAuthViewId) => isQuickAuthViewProtected(settings, view),
    [settings]
  );

  const isViewUnlockedInSession = useCallback(
    (view: QuickAuthViewId) => unlockedProtectedViews.includes(view),
    [unlockedProtectedViews]
  );

  const unlockProtectedView = useCallback(
    (view: QuickAuthViewId) => {
      setUnlockedProtectedViews((prev) => (prev.includes(view) ? prev : [...prev, view]));
    },
    [setUnlockedProtectedViews]
  );

  const toggleQuickAuthView = useCallback(
    (view: QuickAuthViewId, enabled: boolean) => {
      setSettings((prev) => {
        const currentViews = prev.quickAuth?.protectedViews || [];
        const nextViews = enabled
          ? Array.from(new Set([...currentViews, view]))
          : currentViews.filter((v) => v !== view);
        return {
          ...prev,
          quickAuth: {
            enabled: nextViews.length > 0,
            protectedViews: nextViews,
          },
        };
      });
      if (!enabled) {
        setUnlockedProtectedViews((prev) => prev.filter((v) => v !== view));
      }
    },
    [setSettings, setUnlockedProtectedViews]
  );

  const togglePrivacyMode = useCallback(() => {
    setIsPrivacyMode((prev) => !prev);
  }, []);

  const verifyMemberPasscode = useCallback(
    async (member: AuthMemberId, code: string): Promise<boolean> => {
      const cleaned = code.trim();
      const memberCfg = getMemberAuthConfig(settings, member);
      const otherMember: AuthMemberId = member === "HUSBAND" ? "WIFE" : "HUSBAND";
      const otherCfg = getMemberAuthConfig(settings, otherMember);

      let isValid = false;
      if (memberCfg.passcodeHash && memberCfg.passcodeSalt) {
        isValid = await verifyPasscode(cleaned, memberCfg.passcodeHash, memberCfg.passcodeSalt);
        if (isValid && isLegacyPasscodeHash(memberCfg.passcodeHash)) {
          const upgraded = await hashPasscode(cleaned);
          setSettings((prev) => ({
            ...prev,
            [member === "HUSBAND" ? "husbandAuth" : "wifeAuth"]: {
              ...getMemberAuthConfig(prev, member),
              passcodeHash: upgraded.hash,
              passcodeSalt: upgraded.salt,
              updatedAt: new Date().toISOString(),
            },
          }));
        }
      } else if (otherCfg.passcodeHash && otherCfg.passcodeSalt) {
        isValid = await verifyPasscode(cleaned, otherCfg.passcodeHash, otherCfg.passcodeSalt);
        if (isValid && isLegacyPasscodeHash(otherCfg.passcodeHash)) {
          const upgraded = await hashPasscode(cleaned);
          setSettings((prev) => ({
            ...prev,
            [otherMember === "HUSBAND" ? "husbandAuth" : "wifeAuth"]: {
              ...getMemberAuthConfig(prev, otherMember),
              passcodeHash: upgraded.hash,
              passcodeSalt: upgraded.salt,
              updatedAt: new Date().toISOString(),
            },
          }));
        }
      } else if (settings.pinCode && cleaned === settings.pinCode) {
        isValid = true;
        const upgraded = await hashPasscode(cleaned);
        setSettings((prev) => ({
          ...stripPlaintextPin(prev),
          authActiveProfile: member,
          [member === "HUSBAND" ? "husbandAuth" : "wifeAuth"]: {
            ...getMemberAuthConfig(prev, member),
            passcodeHash: upgraded.hash,
            passcodeSalt: upgraded.salt,
            updatedAt: new Date().toISOString(),
          },
        }));
      }

      return isValid;
    },
    [settings, setSettings]
  );

  const unlockWithPasscode = useCallback(
    async (member: AuthMemberId, code: string): Promise<boolean> => {
      const isValid = await verifyMemberPasscode(member, code);
      if (isValid) {
        const nextSess = rotateLoginSessionId(activeUserKey);
        setLoginSessionId(nextSess);
        setSnoozedToastIds([]);
        setIsAppLocked(false);
        setActiveApp("LAUNCHER");
        saveActiveApp("LAUNCHER");
        setSettings((prev) => ({ ...prev, authActiveProfile: member }));
        if (typeof window !== "undefined") {
          window.history.replaceState(null, "", "/launcher");
        }
        return true;
      }
      return false;
    },
    [
      verifyMemberPasscode,
      activeUserKey,
      setLoginSessionId,
      setSnoozedToastIds,
      setIsAppLocked,
      setActiveApp,
      setSettings,
    ]
  );

  const unlockWithBiometricSuccess = useCallback(
    (member: AuthMemberId, switchPerspective = false) => {
      const nextSess = rotateLoginSessionId(activeUserKey);
      setLoginSessionId(nextSess);
      setSnoozedToastIds([]);
      setIsAppLocked(false);
      setActiveApp("LAUNCHER");
      saveActiveApp("LAUNCHER");
      setSettings((prev) => ({ ...prev, authActiveProfile: member }));
      if (switchPerspective) {
        setActivePerspective(member);
      }
      if (typeof window !== "undefined") {
        window.history.replaceState(null, "", "/launcher");
      }
    },
    [
      activeUserKey,
      setLoginSessionId,
      setSnoozedToastIds,
      setIsAppLocked,
      setActiveApp,
      setSettings,
      setActivePerspective,
    ]
  );

  const setMemberPasscode = useCallback(
    async (member: AuthMemberId, newCode: string, options?: { enableEntryLock?: boolean }) => {
      const { hash, salt } = await hashPasscode(newCode);
      setSettings((prev) => {
        const hasQuickAuthViews = Boolean(
          prev.quickAuth?.enabled && (prev.quickAuth?.protectedViews?.length ?? 0) > 0
        );
        const nextRequireOnOpen =
          options?.enableEntryLock !== undefined
            ? options.enableEntryLock
            : prev.requireAuthOnOpen !== undefined
              ? prev.requireAuthOnOpen
              : !hasQuickAuthViews;
        return {
          ...stripPlaintextPin(prev),
          requireAuthOnOpen: nextRequireOnOpen,
          authActiveProfile: member,
          [member === "HUSBAND" ? "husbandAuth" : "wifeAuth"]: {
            ...getMemberAuthConfig(prev, member),
            passcodeHash: hash,
            passcodeSalt: salt,
            updatedAt: new Date().toISOString(),
          },
        };
      });
    },
    [setSettings]
  );

  const clearMemberPasscode = useCallback(
    (member: AuthMemberId) => {
      setSettings((prev) => {
        const targetKey = member === "HUSBAND" ? "husbandAuth" : "wifeAuth";
        const currentTarget = getMemberAuthConfig(prev, member);
        const updatedTarget: MemberAuthConfig = {
          ...currentTarget,
          passcodeHash: undefined,
          passcodeSalt: undefined,
          updatedAt: new Date().toISOString(),
        };
        const nextSettings: AppSettings = {
          ...stripPlaintextPin(prev),
          [targetKey]: updatedTarget,
        };
        if (!hasAnyAuthCredential(nextSettings)) {
          nextSettings.requireAuthOnOpen = false;
        }
        return nextSettings;
      });
    },
    [setSettings]
  );

  const updateMemberAuthConfig = useCallback(
    (member: AuthMemberId, patch: Partial<MemberAuthConfig>) => {
      setSettings((prev) => {
        const key = member === "HUSBAND" ? "husbandAuth" : "wifeAuth";
        const current = getMemberAuthConfig(prev, member);
        return {
          ...prev,
          [key]: {
            ...current,
            ...patch,
            updatedAt: new Date().toISOString(),
          },
        };
      });
    },
    [setSettings]
  );

  const lockApp = useCallback(() => {
    setUnlockedProtectedViews([]);
    setIsPrivacyMode(true);
    setIsAppLocked(true);
    if (typeof window !== "undefined" && window.location.pathname !== "/login") {
      window.history.pushState(null, "", "/login");
    }
  }, [setUnlockedProtectedViews, setIsAppLocked]);

  const bypassLockForFirstSetup = useCallback(
    (member: AuthMemberId) => {
      if (hasAnyAuthCredential(settings)) {
        return;
      }
      setIsAppLocked(false);
      setActiveApp("LAUNCHER");
      saveActiveApp("LAUNCHER");
      setSettings((prev) => ({ ...prev, authActiveProfile: member }));
      if (typeof window !== "undefined") {
        window.history.replaceState(null, "", "/launcher");
      }
    },
    [settings, setIsAppLocked, setActiveApp, setSettings]
  );

  // Tự động khóa theo thời gian không thao tác (autoLockMinutes) & khi ẩn ứng dụng (lockOnBackground)
  useEffect(() => {
    const hasQuickAuthActive = Boolean(
      settings.quickAuth?.enabled && (settings.quickAuth?.protectedViews?.length ?? 0) > 0
    );
    if (
      !isLoaded ||
      isAppLocked ||
      !hasAuthCredential ||
      (!settings.requireAuthOnOpen && !hasQuickAuthActive)
    ) {
      return;
    }

    const triggerLock = () => {
      setUnlockedProtectedViews([]);
      if (settings.requireAuthOnOpen) {
        lockApp();
      }
    };

    const timeoutMinutes = settings.autoLockMinutes ?? 0;
    let inactivityTimer: number | undefined;

    const resetTimer = () => {
      if (inactivityTimer) window.clearTimeout(inactivityTimer);
      if (timeoutMinutes > 0) {
        inactivityTimer = window.setTimeout(() => {
          triggerLock();
        }, timeoutMinutes * 60 * 1000);
      }
    };

    const events: (keyof WindowEventMap)[] = ["pointerdown", "keydown", "touchstart"];
    if (timeoutMinutes > 0) {
      resetTimer();
      events.forEach((ev) => window.addEventListener(ev, resetTimer, { passive: true }));
    }

    const handleVisibility = () => {
      if (document.visibilityState === "hidden" && settings.lockOnBackground) {
        triggerLock();
      }
    };
    document.addEventListener("visibilitychange", handleVisibility);

    return () => {
      if (inactivityTimer) window.clearTimeout(inactivityTimer);
      events.forEach((ev) => window.removeEventListener(ev, resetTimer));
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, [
    isLoaded,
    isAppLocked,
    hasAuthCredential,
    settings.requireAuthOnOpen,
    settings.quickAuth,
    settings.autoLockMinutes,
    settings.lockOnBackground,
    lockApp,
    setUnlockedProtectedViews,
  ]);

  const openAddTransactionModal = useCallback((defaultType: TransactionType = "EXPENSE") => {
    setTransactionModalState({
      isOpen: true,
      defaultType,
      editTransaction: null,
    });
  }, []);

  const openEditTransactionModal = useCallback((tx: Transaction) => {
    setTransactionModalState({
      isOpen: true,
      defaultType: tx.type,
      editTransaction: tx,
    });
  }, []);

  const closeTransactionModal = useCallback(() => {
    setTransactionModalState((prev) => ({
      ...prev,
      isOpen: false,
      editTransaction: null,
    }));
  }, []);

  return {
    activeTab,
    setActiveTab,
    overviewTab,
    setOverviewTab,
    transactionModalState,
    openAddTransactionModal,
    openEditTransactionModal,
    closeTransactionModal,
    skyoneTab,
    setSkyoneTab,
    skyoneHighlightPeriod,
    clearSkyoneHighlightPeriod,
    goldTab,
    setGoldTab,
    interiorTab,
    setInteriorTab,
    switchSubApp,
    openAppLauncher,
    systemHubState,
    openSystemHub,
    closeSystemHub,
    setSystemHubTab,
    skyoneAutoSyncedNotice,
    dismissSkyoneAutoSyncedNotice,
    activePerspective,
    setActivePerspective,
    themeMode,
    setThemeMode,
    toggleThemeMode,
    isPrivacyMode,
    togglePrivacyMode,
    hasPasscodeProtection,
    hasAuthCredential,
    isViewProtectedByQuickAuth,
    isViewUnlockedInSession,
    unlockProtectedView,
    toggleQuickAuthView,
    verifyMemberPasscode,
    unlockWithPasscode,
    unlockWithBiometricSuccess,
    setMemberPasscode,
    clearMemberPasscode,
    updateMemberAuthConfig,
    lockApp,
    bypassLockForFirstSetup,
  };
}
