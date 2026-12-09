"use client";

import React, { useEffect, useId, useMemo, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  ChevronDown,
  Eye,
  EyeOff,
  KeyRound,
  Lock,
  Mail,
  Plus,
  RefreshCw,
  Send,
  User,
  X,
} from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { AuthMemberId } from "@/types/finance";
import {
  SavedCloudEmailEntry,
  getRememberCloudEmailPreference,
  loadSavedCloudEmails,
  removeSavedCloudEmail,
  saveRememberedCloudEmail,
  setRememberCloudEmailPreference,
} from "@/lib/savedCloudEmails";

type AuthFormMode = "SIGNIN" | "SIGNUP" | "FORGOT";

interface CloudAuthFormProps {
  defaultMode?: "SIGNIN" | "SIGNUP";
  surface?: "dark" | "auto";
  onAuthSuccess?: () => void;
  onStatusToast?: (msg: string) => void;
  onSignupPendingConfirm?: (email: string) => void;
}

const RESEND_COOLDOWN_SECONDS = 60;
const CALM_EASE = [0.22, 1, 0.36, 1] as const;
const TACTILE_TRANSITION = { duration: 0.14, ease: CALM_EASE } as const;

function getEmailInitials(entry: SavedCloudEmailEntry): string {
  const source = (entry.displayName || entry.email).trim();
  const parts = source.split(/\s+/).filter(Boolean);
  if (parts.length >= 2) {
    return `${parts[0][0] || ""}${parts[parts.length - 1][0] || ""}`.toUpperCase();
  }
  return source.slice(0, 2).toUpperCase();
}

export function CloudAuthForm({
  defaultMode = "SIGNIN",
  surface = "dark",
  onAuthSuccess,
  onStatusToast,
  onSignupPendingConfirm,
}: CloudAuthFormProps) {
  const {
    settings,
    cloudError,
    clearCloudError,
    signInCloud,
    signUpCloud,
    resendSignupConfirmationCloud,
    sendMagicLinkCloud,
    requestPasswordResetCloud,
  } = useFinance();

  const [mode, setMode] = useState<AuthFormMode>(defaultMode);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [displayName, setDisplayName] = useState("");
  const [memberSlot, setMemberSlot] = useState<AuthMemberId>(
    settings.authActiveProfile || "HUSBAND"
  );
  const [savedEmails, setSavedEmails] = useState<SavedCloudEmailEntry[]>([]);
  const [rememberEmail, setRememberEmail] = useState<boolean>(true);
  const [isEmailDropdownOpen, setIsEmailDropdownOpen] = useState(false);
  const [isBusy, setIsBusy] = useState(false);
  const [isResending, setIsResending] = useState(false);
  const [pendingConfirmEmail, setPendingConfirmEmail] = useState<string | null>(null);
  const [alreadyRegisteredEmail, setAlreadyRegisteredEmail] = useState<string | null>(null);
  const [forgotSentEmail, setForgotSentEmail] = useState<string | null>(null);
  const [resendCooldown, setResendCooldown] = useState(0);
  const [forgotCooldown, setForgotCooldown] = useState(0);
  const [localMessage, setLocalMessage] = useState<{
    type: "error" | "info";
    text: string;
  } | null>(null);

  const prefersReducedMotion = useReducedMotion() ?? false;
  const instanceId = useId();
  const modePillLayoutId = `cloud-auth-mode-pill-${instanceId}`;

  const emailWrapperRef = useRef<HTMLDivElement>(null);
  const emailInputRef = useRef<HTMLInputElement>(null);
  const passwordInputRef = useRef<HTMLInputElement>(null);

  const isDarkSurface = surface === "dark";

  useEffect(() => {
    setSavedEmails(loadSavedCloudEmails());
    setRememberEmail(getRememberCloudEmailPreference());
  }, []);

  useEffect(() => {
    if (resendCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setResendCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [resendCooldown]);

  useEffect(() => {
    if (forgotCooldown <= 0) return;
    const timer = window.setInterval(() => {
      setForgotCooldown((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [forgotCooldown]);

  useEffect(() => {
    if (!isEmailDropdownOpen) return;
    const handleOutsideClick = (event: MouseEvent) => {
      if (
        emailWrapperRef.current &&
        !emailWrapperRef.current.contains(event.target as Node)
      ) {
        setIsEmailDropdownOpen(false);
      }
    };
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setIsEmailDropdownOpen(false);
      }
    };
    document.addEventListener("mousedown", handleOutsideClick);
    window.addEventListener("keydown", handleEscape);
    return () => {
      document.removeEventListener("mousedown", handleOutsideClick);
      window.removeEventListener("keydown", handleEscape);
    };
  }, [isEmailDropdownOpen]);

  const filteredSavedEmails = useMemo(() => {
    const query = email.trim().toLowerCase();
    if (!query) return savedEmails;
    const exactMatch = savedEmails.some((item) => item.email === query);
    if (exactMatch) return savedEmails;
    const matched = savedEmails.filter(
      (item) =>
        item.email.includes(query) ||
        item.displayName?.toLowerCase().includes(query) ||
        item.householdName?.toLowerCase().includes(query)
    );
    return matched.length > 0 ? matched : savedEmails;
  }, [email, savedEmails]);

  const switchMode = (next: AuthFormMode) => {
    setMode(next);
    clearCloudError();
    setLocalMessage(null);
    setAlreadyRegisteredEmail(null);
    setIsEmailDropdownOpen(false);
    if (next === "SIGNIN") {
      setPendingConfirmEmail(null);
    }
    if (next !== "FORGOT") {
      setForgotSentEmail(null);
    }
  };

  const handleSelectSavedEmail = (entry: SavedCloudEmailEntry) => {
    setEmail(entry.email);
    setPassword("");
    clearCloudError();
    setLocalMessage(null);
    setIsEmailDropdownOpen(false);
    if (mode === "SIGNIN") {
      window.setTimeout(() => passwordInputRef.current?.focus(), 20);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearCloudError();
    setLocalMessage(null);
    setAlreadyRegisteredEmail(null);
    setIsEmailDropdownOpen(false);

    const trimmedEmail = email.trim();
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setLocalMessage({
        type: "error",
        text: "Vui lòng nhập địa chỉ Email hợp lệ.",
      });
      emailInputRef.current?.focus();
      return;
    }

    if (mode === "FORGOT") {
      if (forgotCooldown > 0 || isBusy) return;
      setIsBusy(true);
      try {
        const ok = await requestPasswordResetCloud(trimmedEmail);
        if (ok) {
          setForgotSentEmail(trimmedEmail);
          setForgotCooldown(RESEND_COOLDOWN_SECONDS);
          onStatusToast?.(`Đã gửi hướng dẫn đặt lại mật khẩu tới ${trimmedEmail}.`);
        }
      } finally {
        setIsBusy(false);
      }
      return;
    }

    if (password.length < 6) {
      setLocalMessage({
        type: "error",
        text: "Mật khẩu phải có ít nhất 6 ký tự.",
      });
      passwordInputRef.current?.focus();
      return;
    }

    setIsBusy(true);
    try {
      if (mode === "SIGNIN") {
        const ok = await signInCloud(trimmedEmail, password);
        if (ok) {
          if (rememberEmail) {
            setSavedEmails(saveRememberedCloudEmail({ email: trimmedEmail }));
          }
          setPassword("");
          setPendingConfirmEmail(null);
          onStatusToast?.("Đã đăng nhập tài khoản gia đình.");
          onAuthSuccess?.();
        }
      } else {
        const resolvedName =
          displayName.trim() ||
          (memberSlot === "HUSBAND" ? settings.husbandName : settings.wifeName);

        const res = await signUpCloud(trimmedEmail, password, {
          displayName: resolvedName,
          memberSlot,
        });

        if (res.alreadyRegistered) {
          setPassword("");
          setAlreadyRegisteredEmail(trimmedEmail);
          return;
        }

        if (res.ok) {
          setPassword("");
          if (res.needsEmailConfirm) {
            setPendingConfirmEmail(trimmedEmail);
            setResendCooldown(RESEND_COOLDOWN_SECONDS);
            onSignupPendingConfirm?.(trimmedEmail);
            onStatusToast?.("Vui lòng kiểm tra email để xác nhận tài khoản.");
          } else {
            onStatusToast?.("Tạo tài khoản Tổ ấm thành công.");
            onAuthSuccess?.();
          }
        }
      }
    } finally {
      setIsBusy(false);
    }
  };

  const handleResendConfirmation = async (targetEmail: string) => {
    if (isResending || resendCooldown > 0) return;
    clearCloudError();
    setLocalMessage(null);
    setIsResending(true);
    try {
      const ok = await resendSignupConfirmationCloud(targetEmail);
      if (ok) {
        setPendingConfirmEmail(targetEmail);
        setAlreadyRegisteredEmail(null);
        setResendCooldown(RESEND_COOLDOWN_SECONDS);
        setLocalMessage({
          type: "info",
          text: `Đã gửi lại email xác nhận tới ${targetEmail}.`,
        });
        onStatusToast?.(`Đã gửi lại email xác nhận tới ${targetEmail}.`);
      }
    } finally {
      setIsResending(false);
    }
  };

  const handleSendMagicLink = async (overrideEmail?: string) => {
    clearCloudError();
    setLocalMessage(null);
    setAlreadyRegisteredEmail(null);
    setIsEmailDropdownOpen(false);

    const trimmedEmail = (overrideEmail ?? email).trim();
    if (!trimmedEmail || !trimmedEmail.includes("@")) {
      setLocalMessage({
        type: "error",
        text: "Nhập địa chỉ Email hợp lệ trước khi gửi liên kết đăng nhập nhanh.",
      });
      emailInputRef.current?.focus();
      return;
    }

    setIsBusy(true);
    try {
      const ok = await sendMagicLinkCloud(trimmedEmail);
      if (ok) {
        setLocalMessage({
          type: "info",
          text: `Đã gửi liên kết đăng nhập nhanh tới ${trimmedEmail}. Hãy mở email trên thiết bị này để vào ứng dụng.`,
        });
      }
    } finally {
      setIsBusy(false);
    }
  };

  const headingCls = isDarkSurface
    ? "text-white"
    : "text-[#172B4D] dark:text-slate-100";
  const subTextCls = isDarkSurface
    ? "text-slate-300/85"
    : "text-slate-500 dark:text-slate-400";
  const labelCls = isDarkSurface
    ? "text-slate-200"
    : "text-slate-700 dark:text-slate-200";
  const inputCls = isDarkSurface
    ? "bg-slate-950/70 border-white/14 text-white placeholder:text-slate-400/80 focus:border-blue-400 focus:ring-2 focus:ring-blue-500/25"
    : "bg-white dark:bg-slate-950 border-[#DCE4EE] dark:border-slate-700 text-slate-900 dark:text-slate-100 placeholder:text-slate-400 focus:border-blue-600 focus:ring-2 focus:ring-blue-500/20";
  const iconCls = isDarkSurface ? "text-slate-400" : "text-slate-400";
  const segmentedTrackCls = isDarkSurface
    ? "bg-slate-950/75 border-white/12"
    : "bg-slate-100 dark:bg-slate-800 border-[#DCE4EE] dark:border-slate-700";
  const segmentedActiveCls = isDarkSurface
    ? "bg-[#2563EB] text-white shadow-sm"
    : "bg-white dark:bg-slate-900 text-[#1E3A8A] dark:text-blue-300 shadow-xs";
  const segmentedIdleCls = isDarkSurface
    ? "text-slate-300 hover:text-white"
    : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white";
  const dropdownCls = isDarkSurface
    ? "bg-[#0F172A] border-white/15 shadow-2xl shadow-black/60 text-slate-100"
    : "bg-white dark:bg-slate-900 border-[#DCE4EE] dark:border-slate-700 shadow-xl text-slate-800 dark:text-slate-100";
  const secondaryBtnCls = isDarkSurface
    ? "bg-white/6 hover:bg-white/12 border-white/15 text-slate-100"
    : "bg-white dark:bg-slate-900 hover:bg-slate-100 dark:hover:bg-slate-800 border-[#DCE4EE] dark:border-slate-700 text-slate-700 dark:text-slate-200";

  const showSavedEmailToggle =
    (mode === "SIGNIN" || mode === "FORGOT") && savedEmails.length > 0;

  return (
    <div>
      {/* Header & Mode Switcher */}
      <div className="mb-4">
        <AnimatePresence mode="wait" initial={false}>
          {mode === "FORGOT" ? (
            <motion.div
              key="auth-header-forgot"
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{
                duration: prefersReducedMotion ? 0.14 : 0.22,
                ease: CALM_EASE,
              }}
              className="space-y-2.5"
            >
              <motion.button
                type="button"
                whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
                transition={TACTILE_TRANSITION}
                onClick={() => switchMode("SIGNIN")}
                className={`inline-flex items-center gap-1.5 text-xs font-semibold transition-colors cursor-pointer ${
                  isDarkSurface
                    ? "text-sky-300 hover:text-white"
                    : "text-blue-600 dark:text-blue-400 hover:underline"
                }`}
              >
                <ArrowLeft className="w-3.5 h-3.5" />
                <span>Quay lại đăng nhập</span>
              </motion.button>

              <div>
                <h3 className={`font-display text-lg sm:text-xl font-bold tracking-tight ${headingCls}`}>
                  Quên mật khẩu?
                </h3>
                <p className={`text-xs mt-1 leading-relaxed ${subTextCls}`}>
                  Nhập Email bạn đã dùng cho HOME MONI. Chúng tôi sẽ gửi liên kết để bạn đặt lại mật khẩu mới.
                </p>
              </div>
            </motion.div>
          ) : (
            <motion.div
              key="auth-header-tabs"
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
              transition={{
                duration: prefersReducedMotion ? 0.14 : 0.22,
                ease: CALM_EASE,
              }}
              className="space-y-3"
            >
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3">
                <div className="min-w-0 flex-1">
                  <AnimatePresence mode="wait" initial={false}>
                    <motion.div
                      key={mode}
                      initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                      transition={{
                        duration: prefersReducedMotion ? 0.12 : 0.16,
                        ease: CALM_EASE,
                      }}
                    >
                      <h3
                        className={`font-display text-lg sm:text-xl font-bold tracking-tight ${headingCls}`}
                      >
                        {mode === "SIGNIN" ? "Đăng nhập Tổ ấm" : "Tạo tài khoản Tổ ấm"}
                      </h3>
                      <p className={`text-xs mt-0.5 leading-relaxed ${subTextCls}`}>
                        Mỗi thành viên dùng một Email riêng để bảo vệ dữ liệu gia đình.
                      </p>
                    </motion.div>
                  </AnimatePresence>
                </div>

                <div
                  role="tablist"
                  aria-label="Chế độ tài khoản"
                  className={`inline-grid grid-cols-2 p-1 rounded-xl border shrink-0 self-start sm:self-auto ${segmentedTrackCls}`}
                >
                  {(
                    [
                      {
                        id: "SIGNIN" as const,
                        label: "Đăng nhập",
                        testId: "cloud-auth-tab-signin",
                      },
                      {
                        id: "SIGNUP" as const,
                        label: "Đăng ký mới",
                        testId: "cloud-auth-tab-signup",
                      },
                    ] as const
                  ).map((tab) => {
                    const isActive = mode === tab.id;
                    return (
                      <button
                        key={tab.id}
                        type="button"
                        role="tab"
                        aria-selected={isActive}
                        data-testid={tab.testId}
                        onClick={() => switchMode(tab.id)}
                        className={`relative min-h-[36px] px-3.5 py-1.5 rounded-lg text-xs font-bold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                          isActive
                            ? isDarkSurface
                              ? "text-white"
                              : "text-[#1E3A8A] dark:text-blue-300"
                            : segmentedIdleCls
                        }`}
                      >
                        {isActive && (
                          <motion.span
                            layoutId={modePillLayoutId}
                            layout="position"
                            transition={
                              prefersReducedMotion
                                ? { duration: 0.12 }
                                : { duration: 0.24, ease: CALM_EASE }
                            }
                            className={`absolute inset-0 rounded-lg ${segmentedActiveCls}`}
                          />
                        )}
                        <motion.span
                          whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
                          transition={TACTILE_TRANSITION}
                          className="relative z-10 inline-block"
                        >
                          {tab.label}
                        </motion.span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      {/* Alerts & Status Banners */}
      <AnimatePresence initial={false}>
        {cloudError && (
          <motion.div
            key="banner-cloud-error"
            initial={
              prefersReducedMotion
                ? { opacity: 0, height: 0 }
                : { opacity: 0, height: 0, y: -4 }
            }
            animate={{ opacity: 1, height: "auto", y: 0 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0, height: 0 }
                : { opacity: 0, height: 0, y: -4 }
            }
            transition={{
              duration: prefersReducedMotion ? 0.12 : 0.2,
              ease: CALM_EASE,
            }}
            className="overflow-hidden"
          >
            <div className="pb-3.5">
              <div
                role="alert"
                className={`p-3 rounded-xl border text-xs font-medium flex items-start justify-between gap-2.5 ${
                  isDarkSurface
                    ? "bg-rose-500/15 border-rose-400/35 text-rose-200"
                    : "bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300"
                }`}
              >
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                  <span className="leading-relaxed">{cloudError}</span>
                </div>
                <button
                  type="button"
                  onClick={clearCloudError}
                  aria-label="Đóng thông báo lỗi"
                  className="text-[11px] font-bold opacity-80 hover:opacity-100 shrink-0 cursor-pointer"
                >
                  Đóng
                </button>
              </div>
            </div>
          </motion.div>
        )}

        {pendingConfirmEmail && (
          <motion.div
            key="banner-pending-confirm"
            initial={
              prefersReducedMotion
                ? { opacity: 0, height: 0 }
                : { opacity: 0, height: 0, y: -4 }
            }
            animate={{ opacity: 1, height: "auto", y: 0 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0, height: 0 }
                : { opacity: 0, height: 0, y: -4 }
            }
            transition={{
              duration: prefersReducedMotion ? 0.12 : 0.22,
              ease: CALM_EASE,
            }}
            className="overflow-hidden"
          >
            <div className="pb-3.5">
              <div
                role="status"
                data-testid="cloud-auth-confirm-banner"
                className={`p-3.5 rounded-xl border text-xs space-y-2.5 ${
                  isDarkSurface
                    ? "bg-emerald-500/15 border-emerald-400/35 text-emerald-100"
                    : "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200"
                }`}
              >
                <div className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-bold">Vui lòng kiểm tra email để xác nhận tài khoản</p>
                    <p className="text-[11px] opacity-90 leading-relaxed">
                      Liên kết kích hoạt đã được gửi tới{" "}
                      <strong className="font-mono">{pendingConfirmEmail}</strong>. Hãy kiểm tra thêm mục
                      Thư rác (Spam) hoặc Cập nhật nếu chưa thấy.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pl-6">
                  <motion.button
                    type="button"
                    disabled={isResending || resendCooldown > 0}
                    whileTap={
                      prefersReducedMotion || isResending || resendCooldown > 0
                        ? undefined
                        : { scale: 0.97 }
                    }
                    transition={TACTILE_TRANSITION}
                    data-testid="cloud-auth-resend-button"
                    onClick={() => void handleResendConfirmation(pendingConfirmEmail)}
                    className={`min-h-[36px] px-3 py-1.5 rounded-lg border text-[11px] font-bold inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed tabular-nums ${
                      isDarkSurface
                        ? "bg-white/10 hover:bg-white/15 border-white/20 text-white"
                        : "bg-white dark:bg-slate-900 hover:bg-emerald-100/70 border-emerald-300 dark:border-emerald-700 text-emerald-800 dark:text-emerald-200"
                    }`}
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${isResending ? "animate-spin" : ""}`} />
                    <span>
                      {isResending
                        ? "Đang gửi lại..."
                        : resendCooldown > 0
                        ? `Gửi lại (${resendCooldown}s)`
                        : "Gửi lại email xác nhận"}
                    </span>
                  </motion.button>

                  <motion.button
                    type="button"
                    whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
                    transition={TACTILE_TRANSITION}
                    onClick={() => switchMode("SIGNIN")}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg text-[11px] font-bold hover:underline whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Đã xác nhận? Đăng nhập ngay
                  </motion.button>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {alreadyRegisteredEmail && (
          <motion.div
            key="banner-already-registered"
            initial={
              prefersReducedMotion
                ? { opacity: 0, height: 0 }
                : { opacity: 0, height: 0, y: -4 }
            }
            animate={{ opacity: 1, height: "auto", y: 0 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0, height: 0 }
                : { opacity: 0, height: 0, y: -4 }
            }
            transition={{
              duration: prefersReducedMotion ? 0.12 : 0.22,
              ease: CALM_EASE,
            }}
            className="overflow-hidden"
          >
            <div className="pb-3.5">
              <div
                role="alert"
                data-testid="cloud-auth-duplicate-banner"
                className={`p-3.5 rounded-xl border text-xs space-y-2.5 ${
                  isDarkSurface
                    ? "bg-amber-500/15 border-amber-400/35 text-amber-100"
                    : "bg-amber-50 dark:bg-amber-950/50 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200"
                }`}
              >
                <div className="flex items-start gap-2">
                  <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-bold">
                      Email <span className="font-mono">{alreadyRegisteredEmail}</span> đã có tài khoản
                    </p>
                    <p className="text-[11px] opacity-90 leading-relaxed">
                      Bạn có thể chuyển sang Đăng nhập bằng mật khẩu, dùng liên kết Magic Link, hoặc gửi
                      lại email kích hoạt nếu trước đó chưa xác nhận.
                    </p>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pl-6">
                  <motion.button
                    type="button"
                    whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
                    transition={TACTILE_TRANSITION}
                    onClick={() => switchMode("SIGNIN")}
                    className="min-h-[36px] px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer"
                  >
                    Chuyển sang Đăng nhập
                  </motion.button>
                  <motion.button
                    type="button"
                    disabled={isBusy}
                    whileTap={prefersReducedMotion || isBusy ? undefined : { scale: 0.97 }}
                    transition={TACTILE_TRANSITION}
                    onClick={() => void handleSendMagicLink(alreadyRegisteredEmail)}
                    className={`min-h-[36px] px-3 py-1.5 rounded-lg border text-[11px] font-bold whitespace-nowrap shrink-0 cursor-pointer ${
                      isDarkSurface
                        ? "bg-white/10 hover:bg-white/15 border-white/20 text-white"
                        : "bg-white dark:bg-slate-900 border-amber-300 dark:border-amber-700 text-amber-900 dark:text-amber-200"
                    }`}
                  >
                    Gửi Magic Link
                  </motion.button>
                  <button
                    type="button"
                    disabled={isResending || resendCooldown > 0}
                    onClick={() => void handleResendConfirmation(alreadyRegisteredEmail)}
                    className="min-h-[36px] px-2.5 py-1.5 text-[11px] font-bold underline whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-60 tabular-nums"
                  >
                    {resendCooldown > 0 ? `Gửi lại (${resendCooldown}s)` : "Gửi lại email xác nhận"}
                  </button>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {mode === "FORGOT" && forgotSentEmail && (
          <motion.div
            key="banner-forgot-sent"
            initial={
              prefersReducedMotion
                ? { opacity: 0, height: 0 }
                : { opacity: 0, height: 0, y: -4 }
            }
            animate={{ opacity: 1, height: "auto", y: 0 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0, height: 0 }
                : { opacity: 0, height: 0, y: -4 }
            }
            transition={{
              duration: prefersReducedMotion ? 0.12 : 0.22,
              ease: CALM_EASE,
            }}
            className="overflow-hidden"
          >
            <div className="pb-3.5">
              <div
                role="status"
                data-testid="forgot-password-sent-banner"
                className={`p-3.5 rounded-xl border text-xs space-y-2 ${
                  isDarkSurface
                    ? "bg-emerald-500/15 border-emerald-400/35 text-emerald-100"
                    : "bg-emerald-50 dark:bg-emerald-950/50 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200"
                }`}
              >
                <div className="flex items-start gap-2">
                  <Check className="w-4 h-4 text-emerald-400 shrink-0 mt-0.5" />
                  <div className="space-y-1">
                    <p className="font-bold">Đã gửi liên kết đặt lại mật khẩu</p>
                    <p className="text-[11px] opacity-90 leading-relaxed">
                      Hãy mở email gửi tới <strong className="font-mono">{forgotSentEmail}</strong> (kiểm
                      tra thêm mục Spam/Cập nhật). Khi bấm liên kết, ứng dụng sẽ tự mở trang nhập mật
                      khẩu mới.
                    </p>
                  </div>
                </div>
              </div>
            </div>
          </motion.div>
        )}

        {localMessage && (
          <motion.div
            key={`banner-local-${localMessage.type}`}
            initial={
              prefersReducedMotion
                ? { opacity: 0, height: 0 }
                : { opacity: 0, height: 0, y: -4 }
            }
            animate={{ opacity: 1, height: "auto", y: 0 }}
            exit={
              prefersReducedMotion
                ? { opacity: 0, height: 0 }
                : { opacity: 0, height: 0, y: -4 }
            }
            transition={{
              duration: prefersReducedMotion ? 0.12 : 0.2,
              ease: CALM_EASE,
            }}
            className="overflow-hidden"
          >
            <div className="pb-3.5">
              <div
                role={localMessage.type === "error" ? "alert" : "status"}
                className={`p-3 rounded-xl border text-xs font-medium flex items-start gap-2 ${
                  localMessage.type === "error"
                    ? isDarkSurface
                      ? "bg-rose-500/15 border-rose-400/35 text-rose-200"
                      : "bg-rose-50 dark:bg-rose-950/60 border-rose-200 dark:border-rose-800 text-rose-700 dark:text-rose-300"
                    : isDarkSurface
                    ? "bg-emerald-500/15 border-emerald-400/35 text-emerald-100"
                    : "bg-emerald-50 dark:bg-emerald-950/60 border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300"
                }`}
              >
                {localMessage.type === "error" ? (
                  <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                ) : (
                  <Check className="w-4 h-4 shrink-0 mt-0.5" />
                )}
                <span className="leading-relaxed">{localMessage.text}</span>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Main Single-Column Form */}
      <form onSubmit={(e) => void handleSubmit(e)}>
        <AnimatePresence initial={false}>
          {mode === "SIGNUP" && (
            <motion.div
              key="signup-profile-fields"
              initial={
                prefersReducedMotion
                  ? { opacity: 0, height: 0 }
                  : { opacity: 0, height: 0, y: 6 }
              }
              animate={{ opacity: 1, height: "auto", y: 0 }}
              exit={
                prefersReducedMotion
                  ? { opacity: 0, height: 0 }
                  : { opacity: 0, height: 0, y: -4 }
              }
              transition={{
                duration: prefersReducedMotion ? 0.12 : 0.24,
                ease: CALM_EASE,
              }}
              className="overflow-hidden -mx-1 px-1"
            >
              <div className="space-y-3.5 pt-0.5 pb-3.5">
              <div>
                <label
                  htmlFor="cloud-auth-display-name"
                  className={`block text-xs font-semibold mb-1.5 ${labelCls}`}
                >
                  Tên hiển thị của bạn
                </label>
                <div className="relative">
                  <User className={`w-4 h-4 ${iconCls} absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none`} />
                  <input
                    id="cloud-auth-display-name"
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder={
                      memberSlot === "HUSBAND"
                        ? `Ví dụ: ${settings.husbandName}`
                        : `Ví dụ: ${settings.wifeName}`
                    }
                    className={`w-full min-h-[44px] border rounded-xl pl-10 pr-3.5 py-2.5 text-sm font-medium outline-none transition-colors ${inputCls}`}
                  />
                </div>
              </div>

              <div>
                <span className={`block text-xs font-semibold mb-1.5 ${labelCls}`}>
                  Vai trò trong gia đình
                </span>
                <div className="grid grid-cols-2 gap-2.5">
                  {(
                    [
                      {
                        id: "HUSBAND" as AuthMemberId,
                        emoji: "👨",
                        label: settings.husbandName,
                      },
                      {
                        id: "WIFE" as AuthMemberId,
                        emoji: "👩",
                        label: settings.wifeName,
                      },
                    ] as const
                  ).map((slot) => {
                    const active = memberSlot === slot.id;
                    return (
                      <motion.button
                        key={slot.id}
                        type="button"
                        whileHover={prefersReducedMotion ? undefined : { scale: 1.01 }}
                        whileTap={prefersReducedMotion ? undefined : { scale: 0.975 }}
                        transition={TACTILE_TRANSITION}
                        onClick={() => setMemberSlot(slot.id)}
                        className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                          active
                            ? isDarkSurface
                              ? "bg-blue-500/20 border-blue-400 text-white"
                              : "bg-blue-50 dark:bg-blue-950/60 border-blue-500 text-blue-700 dark:text-blue-200"
                            : isDarkSurface
                            ? "bg-slate-950/50 border-white/12 text-slate-300 hover:border-white/25 hover:text-white"
                            : "bg-white dark:bg-slate-900 border-[#DCE4EE] dark:border-slate-700 text-slate-600 dark:text-slate-300 hover:bg-slate-50 dark:hover:bg-slate-800"
                        }`}
                      >
                        <span aria-hidden="true">{slot.emoji}</span>
                        <span className="truncate">{slot.label}</span>
                      </motion.button>
                    );
                  })}
                </div>
              </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Email Field with Integrated Saved-Email Dropdown */}
        <div ref={emailWrapperRef} className="relative">
          <label
            htmlFor="cloud-auth-email"
            className={`block text-xs font-semibold mb-1.5 ${labelCls}`}
          >
            Email
          </label>

          <div className="relative">
            <Mail
              className={`w-4 h-4 ${iconCls} absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none`}
            />
            <input
              ref={emailInputRef}
              id="cloud-auth-email"
              type="email"
              required
              value={email}
              onFocus={() => {
                if (showSavedEmailToggle) {
                  setIsEmailDropdownOpen(true);
                }
              }}
              onChange={(e) => setEmail(e.target.value)}
              placeholder={
                showSavedEmailToggle ? "Chọn hoặc nhập email@giadinh.vn" : "email@giadinh.vn"
              }
              autoComplete="email"
              aria-expanded={showSavedEmailToggle ? isEmailDropdownOpen : undefined}
              aria-haspopup={showSavedEmailToggle ? "listbox" : undefined}
              className={`w-full min-h-[44px] border rounded-xl pl-10 ${
                showSavedEmailToggle ? "pr-11" : "pr-3.5"
              } py-2.5 text-sm font-medium outline-none transition-colors ${inputCls}`}
            />

            {showSavedEmailToggle && (
              <button
                type="button"
                aria-label="Chọn Email đã lưu trên thiết bị"
                onClick={() => setIsEmailDropdownOpen((prev) => !prev)}
                className={`absolute right-1.5 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center transition-colors cursor-pointer ${
                  isDarkSurface
                    ? "text-slate-300 hover:bg-white/10 hover:text-white"
                    : "text-slate-500 hover:bg-slate-100 dark:hover:bg-slate-800"
                }`}
              >
                <ChevronDown
                  className={`w-4 h-4 transition-transform duration-150 ${
                    isEmailDropdownOpen ? "rotate-180" : ""
                  }`}
                />
              </button>
            )}
          </div>

          <AnimatePresence>
            {showSavedEmailToggle && isEmailDropdownOpen && (
              <motion.div
                initial={{ opacity: 0, y: -4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -4 }}
                transition={{ duration: 0.14 }}
                data-testid="saved-cloud-emails-chooser"
                role="listbox"
                aria-label="Danh sách Email đã lưu"
                className={`absolute left-0 right-0 z-30 mt-1.5 rounded-2xl border overflow-hidden ${dropdownCls}`}
              >
                <div
                  className={`px-3.5 py-2 border-b text-[11px] font-semibold flex items-center justify-between ${
                    isDarkSurface
                      ? "border-white/10 text-slate-300 bg-white/4"
                      : "border-slate-100 dark:border-slate-800 text-slate-500 dark:text-slate-400 bg-slate-50/70 dark:bg-slate-800/50"
                  }`}
                >
                  <span>Chọn tài khoản trên máy này</span>
                  {email.trim() && (
                    <button
                      type="button"
                      onClick={() => {
                        setEmail("");
                        setPassword("");
                        setIsEmailDropdownOpen(false);
                        window.setTimeout(() => emailInputRef.current?.focus(), 0);
                      }}
                      className={`inline-flex items-center gap-1 font-bold cursor-pointer ${
                        isDarkSurface
                          ? "text-sky-300 hover:text-white"
                          : "text-blue-600 dark:text-blue-400 hover:underline"
                      }`}
                    >
                      <Plus className="w-3 h-3" />
                      <span>Dùng Email khác</span>
                    </button>
                  )}
                </div>

                <div className="max-h-56 overflow-y-auto divide-y divide-white/8 dark:divide-slate-800">
                  {filteredSavedEmails.map((entry) => {
                    const isSelected = email.trim().toLowerCase() === entry.email;
                    const primaryTitle = entry.displayName || entry.email;
                    const secondaryMeta = [
                      entry.displayName ? entry.email : null,
                      entry.householdName || null,
                    ]
                      .filter(Boolean)
                      .join(" · ");

                    return (
                      <div
                        key={entry.email}
                        role="option"
                        aria-selected={isSelected}
                        className={`flex items-center justify-between gap-2 px-2 py-1.5 transition-colors ${
                          isSelected
                            ? isDarkSurface
                              ? "bg-blue-500/20"
                              : "bg-blue-50 dark:bg-blue-950/60"
                            : isDarkSurface
                            ? "hover:bg-white/6"
                            : "hover:bg-slate-50 dark:hover:bg-slate-800/60"
                        }`}
                      >
                        <button
                          type="button"
                          onClick={() => handleSelectSavedEmail(entry)}
                          className="flex-1 min-w-0 flex items-center gap-2.5 px-1.5 py-1 text-left cursor-pointer"
                        >
                          <span
                            aria-hidden="true"
                            className={`w-8 h-8 rounded-xl text-[11px] font-bold flex items-center justify-center shrink-0 ${
                              isSelected
                                ? "bg-blue-600 text-white"
                                : isDarkSurface
                                ? "bg-white/10 text-slate-200"
                                : "bg-slate-100 dark:bg-slate-800 text-slate-700 dark:text-slate-200"
                            }`}
                          >
                            {getEmailInitials(entry)}
                          </span>
                          <span className="min-w-0 flex-1">
                            <span className="text-xs font-bold block truncate">
                              {primaryTitle}
                            </span>
                            {secondaryMeta && (
                              <span
                                className={`text-[11px] block truncate ${
                                  isDarkSurface
                                    ? "text-slate-400"
                                    : "text-slate-500 dark:text-slate-400"
                                }`}
                              >
                                {secondaryMeta}
                              </span>
                            )}
                          </span>
                        </button>

                        <button
                          type="button"
                          aria-label={`Xóa email ${entry.email} khỏi danh sách gợi ý`}
                          onClick={(e) => {
                            e.stopPropagation();
                            setSavedEmails(removeSavedCloudEmail(entry.email));
                            if (email.trim().toLowerCase() === entry.email) {
                              setEmail("");
                              setPassword("");
                            }
                          }}
                          className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 cursor-pointer transition-colors ${
                            isDarkSurface
                              ? "text-slate-400 hover:text-rose-300 hover:bg-white/10"
                              : "text-slate-400 hover:text-rose-600 hover:bg-rose-50 dark:hover:bg-rose-950/50"
                          }`}
                        >
                          <X className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Password Field & Remember Email */}
        <AnimatePresence initial={false}>
          {mode !== "FORGOT" && (
            <motion.div
              key="password-and-remember"
              initial={
                prefersReducedMotion
                  ? { opacity: 0, height: 0 }
                  : { opacity: 0, height: 0, y: 6 }
              }
              animate={{ opacity: 1, height: "auto", y: 0 }}
              exit={
                prefersReducedMotion
                  ? { opacity: 0, height: 0 }
                  : { opacity: 0, height: 0, y: -4 }
              }
              transition={{
                duration: prefersReducedMotion ? 0.12 : 0.24,
                ease: CALM_EASE,
              }}
              className="overflow-hidden -mx-1 px-1"
            >
              <div className="space-y-3.5 pt-3.5 pb-0.5">
              <div>
                <div className="flex items-center justify-between gap-2 mb-1.5">
                  <label
                    htmlFor="cloud-auth-password"
                    className={`block text-xs font-semibold ${labelCls}`}
                  >
                    Mật khẩu
                  </label>

                  {mode === "SIGNIN" && (
                    <motion.button
                      type="button"
                      whileTap={prefersReducedMotion ? undefined : { scale: 0.96 }}
                      transition={TACTILE_TRANSITION}
                      data-testid="cloud-auth-forgot-link"
                      onClick={() => switchMode("FORGOT")}
                      className={`text-xs font-semibold cursor-pointer transition-colors ${
                        isDarkSurface
                          ? "text-sky-300 hover:text-white"
                          : "text-blue-600 dark:text-blue-400 hover:underline"
                      }`}
                    >
                      Quên mật khẩu?
                    </motion.button>
                  )}
                </div>

                <div className="relative">
                  <Lock
                    className={`w-4 h-4 ${iconCls} absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none`}
                  />
                  <input
                    ref={passwordInputRef}
                    id="cloud-auth-password"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Tối thiểu 6 ký tự"
                    autoComplete={mode === "SIGNIN" ? "current-password" : "new-password"}
                    className={`w-full min-h-[44px] border rounded-xl pl-10 pr-11 py-2.5 text-sm font-medium outline-none transition-colors ${inputCls}`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                    className={`absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center cursor-pointer transition-colors ${
                      isDarkSurface
                        ? "text-slate-400 hover:text-white hover:bg-white/10"
                        : "text-slate-400 hover:text-slate-700 dark:hover:text-slate-200"
                    }`}
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              <label
                className={`inline-flex items-center gap-2 text-xs font-medium cursor-pointer select-none ${subTextCls}`}
              >
                <input
                  type="checkbox"
                  checked={rememberEmail}
                  onChange={(e) => {
                    const checked = e.target.checked;
                    setRememberEmail(checked);
                    setRememberCloudEmailPreference(checked);
                  }}
                  className="rounded accent-blue-500 w-4 h-4"
                />
                <span>Ghi nhớ Email trên máy này (luôn yêu cầu mật khẩu)</span>
              </label>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Action Hierarchy: Full-width Primary CTA + Optional Secondary Method */}
        <div className="pt-4">
          <motion.button
            type="submit"
            disabled={isBusy || (mode === "FORGOT" && forgotCooldown > 0)}
            whileHover={
              prefersReducedMotion || isBusy || (mode === "FORGOT" && forgotCooldown > 0)
                ? undefined
                : { scale: 1.01 }
            }
            whileTap={
              prefersReducedMotion || isBusy || (mode === "FORGOT" && forgotCooldown > 0)
                ? undefined
                : { scale: 0.975 }
            }
            transition={TACTILE_TRANSITION}
            data-testid="cloud-auth-submit"
            className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#2563EB] hover:bg-blue-500 text-white text-sm font-bold shadow-lg shadow-blue-950/30 inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed transition-colors tabular-nums"
          >
            <AnimatePresence mode="wait" initial={false}>
              <motion.span
                key={`${mode}-${isBusy ? "busy" : "idle"}`}
                initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 4 }}
                animate={{ opacity: 1, y: 0 }}
                exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                transition={{
                  duration: prefersReducedMotion ? 0.1 : 0.16,
                  ease: CALM_EASE,
                }}
                className="inline-flex items-center justify-center gap-2"
              >
                {mode === "FORGOT" ? (
                  <Send className="w-4 h-4 shrink-0" />
                ) : (
                  <KeyRound className="w-4 h-4 shrink-0" />
                )}
                <span>
                  {isBusy
                    ? "Đang xử lý..."
                    : mode === "SIGNIN"
                    ? "Đăng nhập vào Tổ ấm"
                    : mode === "SIGNUP"
                    ? "Tạo tài khoản Tổ ấm"
                    : forgotCooldown > 0
                    ? `Gửi lại liên kết (${forgotCooldown}s)`
                    : "Gửi liên kết đặt lại mật khẩu"}
                </span>
              </motion.span>
            </AnimatePresence>
          </motion.button>

          <AnimatePresence initial={false}>
            {mode === "SIGNIN" && (
              <motion.div
                key="magic-link-section"
                initial={
                  prefersReducedMotion
                    ? { opacity: 0, height: 0 }
                    : { opacity: 0, height: 0, y: 6 }
                }
                animate={{ opacity: 1, height: "auto", y: 0 }}
                exit={
                  prefersReducedMotion
                    ? { opacity: 0, height: 0 }
                    : { opacity: 0, height: 0, y: -4 }
                }
                transition={{
                  duration: prefersReducedMotion ? 0.12 : 0.24,
                  ease: CALM_EASE,
                }}
                className="overflow-hidden -mx-1 px-1"
              >
                <div className="space-y-3 pt-3 pb-0.5">
                  <div className="relative flex items-center py-0.5">
                    <div
                      className={`flex-grow border-t ${
                        isDarkSurface ? "border-white/10" : "border-slate-200 dark:border-slate-800"
                      }`}
                    />
                    <span className={`px-3 text-[11px] font-medium ${subTextCls}`}>hoặc</span>
                    <div
                      className={`flex-grow border-t ${
                        isDarkSurface ? "border-white/10" : "border-slate-200 dark:border-slate-800"
                      }`}
                    />
                  </div>

                  <motion.button
                    type="button"
                    onClick={() => void handleSendMagicLink()}
                    disabled={isBusy}
                    whileHover={prefersReducedMotion || isBusy ? undefined : { scale: 1.01 }}
                    whileTap={prefersReducedMotion || isBusy ? undefined : { scale: 0.975 }}
                    transition={TACTILE_TRANSITION}
                    className={`w-full min-h-[44px] px-4 py-2 rounded-xl border text-xs sm:text-sm font-semibold inline-flex items-center justify-center gap-2 whitespace-nowrap cursor-pointer disabled:opacity-60 transition-colors ${secondaryBtnCls}`}
                  >
                    <Mail className="w-4 h-4 text-sky-400 shrink-0" />
                    <span>Đăng nhập nhanh qua Magic Link</span>
                  </motion.button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </form>
    </div>
  );
}
