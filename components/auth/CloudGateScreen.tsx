"use client";

import React, { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion, useReducedMotion } from "motion/react";
import {
  AlertCircle,
  ArrowLeft,
  Check,
  Coins,
  Compass,
  Eye,
  EyeOff,
  Home,
  KeyRound,
  Landmark,
  Lock,
  LogOut,
  RefreshCw,
  ShieldCheck,
  Wallet,
} from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { CloudAuthForm } from "@/components/auth/CloudAuthForm";
import { AuthMemberId } from "@/types/finance";
import artworkSanctuary from "@/src/assets/images/homemoni_login_sanctuary_1796691569926.jpg";
import artworkAtrium from "@/src/assets/images/homemoni_login_atrium_1796691570193.jpg";
import artworkPavilion from "@/src/assets/images/homemoni_login_pavilion_1796691569971.jpg";
import artworkCourtyard from "@/src/assets/images/homemoni_login_courtyard_1796717331810.jpg";
import artworkLibrary from "@/src/assets/images/homemoni_login_library_1796717333966.jpg";
import artworkBalcony from "@/src/assets/images/homemoni_login_balcony_1796717332390.jpg";
import artworkStaircase from "@/src/assets/images/homemoni_login_staircase_1796717332362.jpg";
import artworkHearth from "@/src/assets/images/homemoni_login_hearth_1796717334149.jpg";
import artworkConservatory from "@/src/assets/images/homemoni_login_conservatory_1796717334239.jpg";

export type LoginArtworkItem =
  | {
      id: string;
      kind: "image";
      imageUrl: string;
      alt: string;
    }
  | {
      id: string;
      kind: "architectural-css";
      alt: string;
    };

export interface LoginQuoteItem {
  id: string;
  shortTitle: string; // 4-6 chữ hiển thị góc dưới & đồng bộ tiêu đề di động
  quote: string;
  author: string;
}

/**
 * Bộ 10 artwork kiến trúc/tổ ấm tông xanh đen & ánh đèn ấm dùng luân phiên theo từng lượt mở.
 * Có thể bổ sung thêm URL ảnh từ bộ nhớ/database vào mảng này mà không cần sửa bố cục.
 */
const LOGIN_ARTWORKS: readonly LoginArtworkItem[] = [
  {
    id: "sanctuary",
    kind: "image",
    imageUrl: artworkSanctuary,
    alt: "Không gian phòng khách tổ ấm hiện đại tông tối ánh đèn vàng ấm",
  },
  {
    id: "atrium",
    kind: "image",
    imageUrl: artworkAtrium,
    alt: "Kiến trúc nhà ở hiện đại lúc chạng vạng ánh sáng ấm áp",
  },
  {
    id: "pavilion",
    kind: "image",
    imageUrl: artworkPavilion,
    alt: "Đồ họa kiến trúc vòm đá tối giản và ngưỡng đồng ánh vàng",
  },
  {
    id: "courtyard",
    kind: "image",
    imageUrl: artworkCourtyard,
    alt: "Sân vườn biệt thự đá trầm phản chiếu ánh đèn lồng vàng ấm lúc chạng vạng",
  },
  {
    id: "library",
    kind: "image",
    imageUrl: artworkLibrary,
    alt: "Phòng làm việc và thư viện gia đình gỗ óc chó ánh đèn bàn đồng ấm áp",
  },
  {
    id: "balcony",
    kind: "image",
    imageUrl: artworkBalcony,
    alt: "Hiên ban công căn hộ về đêm với đèn lồng gỗ và rèm sáng ấm",
  },
  {
    id: "staircase",
    kind: "image",
    imageUrl: artworkStaircase,
    alt: "Cầu thang xoắn kiến trúc đá trầm với dải đèn hắt tay vịn hổ phách",
  },
  {
    id: "hearth",
    kind: "image",
    imageUrl: artworkHearth,
    alt: "Góc phòng khách tối giản với ánh lửa lò sưởi ấm trên nền đá đen",
  },
  {
    id: "conservatory",
    kind: "image",
    imageUrl: artworkConservatory,
    alt: "Góc bàn ăn vách kính lúc đêm khuya dưới ánh đèn cầu thủy tinh ấm",
  },
  {
    id: "nocturne_arch",
    kind: "architectural-css",
    alt: "Kiến trúc vòm đêm xanh thẫm điểm ánh đèn đồng ấm áp",
  },
];

const LOGIN_QUOTES: readonly LoginQuoteItem[] = [
  {
    id: "thuan_vo_thuan_chong",
    shortTitle: "Đồng lòng dựng tổ ấm",
    quote: "“Thuận vợ thuận chồng, tát Biển Đông cũng cạn.”",
    author: "Tục ngữ Việt Nam",
  },
  {
    id: "giu_lua_to_am",
    shortTitle: "Giữ lửa cho tổ ấm",
    quote: "“Chồng giận thì vợ bớt lời, cơm sôi nhỏ lửa một đời không khê.”",
    author: "Ca dao Việt Nam",
  },
  {
    id: "kheo_an_kheo_co",
    shortTitle: "Khéo co giữ ấm nhà",
    quote: "“Khéo ăn thì no, khéo co thì ấm.”",
    author: "Tục ngữ Việt Nam",
  },
  {
    id: "buffett_saving",
    shortTitle: "Tích lũy trước, chi sau",
    quote:
      "“Đừng tiết kiệm những gì còn lại sau khi chi tiêu, hãy chi tiêu những gì còn lại sau khi tiết kiệm.”",
    author: "Warren Buffett",
  },
  {
    id: "franklin_expenses",
    shortTitle: "Chắt chiu từng khoản nhỏ",
    quote:
      "“Hãy cẩn trọng với những khoản chi nhỏ; một lỗ rò nhỏ có thể làm đắm cả con tàu lớn.”",
    author: "Benjamin Franklin",
  },
  {
    id: "epictetus_wealth",
    shortTitle: "Giàu có từ sự an tâm",
    quote:
      "“Sự giàu có không nằm ở việc sở hữu thật nhiều, mà ở việc biết đủ và an lòng.”",
    author: "Epictetus",
  },
  {
    id: "santayana_family",
    shortTitle: "Tổ ấm là kiệt tác",
    quote: "“Gia đình là một trong những kiệt tác đẹp đẽ nhất của tạo hóa.”",
    author: "George Santayana",
  },
  {
    id: "tich_tieu_thanh_dai",
    shortTitle: "Vững bước tích lũy",
    quote: "“Tích tiểu thành đại, góp gió thành bão.”",
    author: "Tục ngữ Việt Nam",
  },
  {
    id: "kien_tha_lau",
    shortTitle: "Bền bỉ đắp xây nhà",
    quote: "“Kiến tha lâu cũng đầy tổ.”",
    author: "Tục ngữ Việt Nam",
  },
  {
    id: "nang_nhat_chat_bi",
    shortTitle: "Chắt chiu từng đồng nhỏ",
    quote: "“Năng nhặt chặt bị.”",
    author: "Tục ngữ Việt Nam",
  },
  {
    id: "lam_khi_lanh",
    shortTitle: "Phòng xa giữ vững nhà",
    quote: "“Làm khi lành, để dành khi đau.”",
    author: "Tục ngữ Việt Nam",
  },
  {
    id: "mot_cay_ba_cay",
    shortTitle: "Chung tay dựng cơ đồ",
    quote: "“Một cây làm chẳng nên non, ba cây chụm lại nên hòn núi cao.”",
    author: "Ca dao Việt Nam",
  },
  {
    id: "rau_tom_ruot_bau",
    shortTitle: "Hòa thuận ấm bữa cơm",
    quote: "“Râu tôm nấu với ruột bầu, chồng chan vợ húp gật đầu khen ngon.”",
    author: "Ca dao Việt Nam",
  },
  {
    id: "cicero_parsimony",
    shortTitle: "Tiết kiệm sinh nguồn thu",
    quote: "“Tiết kiệm chính là một nguồn thu nhập lớn.”",
    author: "Marcus Tullius Cicero",
  },
  {
    id: "seneca_contentment",
    shortTitle: "An lòng vượt ham muốn",
    quote:
      "“Không phải người có ít là nghèo, mà là người luôn khao khát thêm mới nghèo.”",
    author: "Seneca",
  },
  {
    id: "franklin_penny",
    shortTitle: "Giữ đồng tiền ở lại",
    quote: "“Một đồng tiết kiệm được cũng quý giá như một đồng kiếm ra.”",
    author: "Benjamin Franklin",
  },
  {
    id: "goethe_home_peace",
    shortTitle: "Bình yên trong mái ấm",
    quote:
      "“Người hạnh phúc nhất là người tìm thấy bình yên trong chính mái ấm của mình.”",
    author: "Johann Wolfgang von Goethe",
  },
  {
    id: "johnson_home_ambition",
    shortTitle: "Đích đến là mái ấm",
    quote: "“Hạnh phúc nơi mái ấm là thành quả sau cùng của mọi khát vọng.”",
    author: "Samuel Johnson",
  },
  {
    id: "laotzu_enough",
    shortTitle: "Biết đủ giữ bền lâu",
    quote: "“Người biết đủ luôn giàu có, người biết bền chí luôn vững vàng.”",
    author: "Lão Tử",
  },
  {
    id: "thoreau_simple_wealth",
    shortTitle: "Giàu có từ sự bình dị",
    quote: "“Sự giàu có đích thực là khả năng tận hưởng trọn vẹn cuộc sống.”",
    author: "Henry David Thoreau",
  },
];

const COMPACT_PILLAR_ICONS = [
  { id: "finance", label: "Thu chi", icon: Wallet, colorCls: "text-sky-300" },
  { id: "skyone", label: "Khoản vay", icon: Landmark, colorCls: "text-indigo-300" },
  { id: "gold", label: "Kho vàng", icon: Coins, colorCls: "text-amber-300" },
  { id: "interior", label: "Nội thất", icon: Compass, colorCls: "text-teal-300" },
] as const;

const LOGIN_ARTWORK_INDEX_KEY = "HOME_MONI_LOGIN_ARTWORK_IDX_V1";
const LOGIN_QUOTE_INDEX_KEY = "HOME_MONI_LOGIN_QUOTE_IDX_V1";
const AUTO_ROTATE_INTERVAL_MS = 14_000;
const BLUR_DISSOLVE_DURATION_S = 0.55;
const CALM_EASE = [0.22, 1, 0.36, 1] as const;
const TACTILE_TRANSITION = { duration: 0.14, ease: CALM_EASE } as const;

function persistRotatingIndex(storageKey: string, next: number): void {
  if (typeof window === "undefined") return;
  try {
    window.localStorage.setItem(storageKey, String(next));
  } catch {
    // ignore storage error
  }
}

function pickNextRotatingIndex(storageKey: string, length: number): number {
  if (length <= 1 || typeof window === "undefined") return 0;
  try {
    const raw = window.localStorage.getItem(storageKey);
    const prev = raw !== null ? Number.parseInt(raw, 10) : -1;
    const next = Number.isFinite(prev) && prev >= 0 ? (prev + 1) % length : 0;
    window.localStorage.setItem(storageKey, String(next));
    return next;
  } catch {
    return 0;
  }
}

export function CloudGateScreen() {
  const {
    authGateStage,
    cloudUser,
    cloudProfile,
    cloudError,
    clearCloudError,
    createCloudHousehold,
    joinCloudHousehold,
    signOutCloud,
    settings,
  } = useFinance();

  const prefersReducedMotion = useReducedMotion() ?? false;

  const [householdMode, setHouseholdMode] = useState<"JOIN" | "CREATE">("JOIN");
  const [inviteCode, setInviteCode] = useState("");
  const [householdName, setHouseholdName] = useState("");
  const [memberSlot, setMemberSlot] = useState<AuthMemberId>(
    cloudProfile?.memberSlot || "HUSBAND"
  );
  const [isBusy, setIsBusy] = useState(false);

  const [artworkIndex, setArtworkIndex] = useState(0);
  const [quoteIndex, setQuoteIndex] = useState(0);
  const [artworkFailed, setArtworkFailed] = useState(false);
  const [spinCount, setSpinCount] = useState(0);

  const [isFormInteracting, setIsFormInteracting] = useState(false);
  const [isArtworkHovered, setIsArtworkHovered] = useState(false);
  const [isTabHidden, setIsTabHidden] = useState(false);

  const authPanelRef = useRef<HTMLElement>(null);

  useEffect(() => {
    setArtworkIndex(pickNextRotatingIndex(LOGIN_ARTWORK_INDEX_KEY, LOGIN_ARTWORKS.length));
    setQuoteIndex(pickNextRotatingIndex(LOGIN_QUOTE_INDEX_KEY, LOGIN_QUOTES.length));
  }, []);

  useEffect(() => {
    if (typeof document === "undefined") return;
    const handleVisibility = () => {
      setIsTabHidden(document.visibilityState === "hidden");
    };
    handleVisibility();
    document.addEventListener("visibilitychange", handleVisibility);
    return () => document.removeEventListener("visibilitychange", handleVisibility);
  }, []);

  // Preload next artwork in browser cache for 0ms crossfade
  useEffect(() => {
    if (typeof window === "undefined" || LOGIN_ARTWORKS.length <= 1) return;
    const nextArtwork = LOGIN_ARTWORKS[(artworkIndex + 1) % LOGIN_ARTWORKS.length];
    if (nextArtwork?.kind === "image") {
      const preloadImg = new window.Image();
      preloadImg.referrerPolicy = "no-referrer";
      preloadImg.src = nextArtwork.imageUrl;
    }
  }, [artworkIndex]);

  const isAutoRotatePaused =
    isFormInteracting || isArtworkHovered || isTabHidden || isBusy;

  // Auto-rotate gently every 14s and reset countdown after any index change
  useEffect(() => {
    if (isAutoRotatePaused) return;
    const timer = window.setTimeout(() => {
      setArtworkFailed(false);
      setArtworkIndex((prev) => {
        const next = (prev + 1) % LOGIN_ARTWORKS.length;
        persistRotatingIndex(LOGIN_ARTWORK_INDEX_KEY, next);
        return next;
      });
      setQuoteIndex((prev) => {
        const next = (prev + 1) % LOGIN_QUOTES.length;
        persistRotatingIndex(LOGIN_QUOTE_INDEX_KEY, next);
        return next;
      });
    }, AUTO_ROTATE_INTERVAL_MS);
    return () => window.clearTimeout(timer);
  }, [isAutoRotatePaused, artworkIndex, quoteIndex]);

  const activeArtwork = LOGIN_ARTWORKS[artworkIndex] || LOGIN_ARTWORKS[0];
  const activeQuote = LOGIN_QUOTES[quoteIndex] || LOGIN_QUOTES[0];

  const isNeedsHousehold = authGateStage === "NEEDS_HOUSEHOLD";

  const handleCycleVisual = () => {
    setArtworkFailed(false);
    setSpinCount((prev) => prev + 1);
    setArtworkIndex((prev) => {
      const next = (prev + 1) % LOGIN_ARTWORKS.length;
      persistRotatingIndex(LOGIN_ARTWORK_INDEX_KEY, next);
      return next;
    });
    setQuoteIndex((prev) => {
      const next = (prev + 1) % LOGIN_QUOTES.length;
      persistRotatingIndex(LOGIN_QUOTE_INDEX_KEY, next);
      return next;
    });
  };

  const handleAuthPanelBlur = () => {
    if (typeof window === "undefined") return;
    window.requestAnimationFrame(() => {
      if (
        authPanelRef.current &&
        !authPanelRef.current.contains(document.activeElement)
      ) {
        setIsFormInteracting(false);
      }
    });
  };

  const handleCreateOrJoin = async (e: React.FormEvent) => {
    e.preventDefault();
    clearCloudError();
    setIsBusy(true);
    try {
      if (householdMode === "JOIN") {
        await joinCloudHousehold(inviteCode.trim().toUpperCase(), memberSlot);
      } else {
        await createCloudHousehold(
          householdName.trim() || "Tổ ấm HOME MONI",
          memberSlot
        );
      }
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="relative min-h-[100dvh] w-full overflow-x-hidden bg-gradient-to-br from-[#0B1120] via-[#0F172A] to-[#172554] text-white flex flex-col justify-between md:justify-center pt-safe">
      {/* Atmospheric soft glow matching LoginGateView */}
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top_left,_rgba(37,99,235,0.18),_transparent_55%),radial-gradient(ellipse_at_bottom_right,_rgba(15,118,110,0.12),_transparent_55%)]"
      />

      <div className="relative z-10 w-full max-w-5xl mx-auto flex-1 md:flex-none flex flex-col justify-between md:justify-center md:px-8 md:py-8 md:gap-5">
        {/* Top Compact Brand Header (< 15% mobile height) */}
        <header className="px-4 sm:px-6 md:px-0 pt-3 pb-4 md:py-0 flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-sky-300" />
            </div>
            <div className="min-w-0">
              <h1 className="font-display text-base sm:text-lg font-extrabold tracking-tight text-white leading-tight truncate">
                HOME MONI
              </h1>
              <p className="text-[11px] sm:text-xs text-slate-300/85 truncate">
                Tài chính &amp; Tổ ấm Riêng tư
              </p>
            </div>
          </div>

          {cloudUser && (
            <motion.button
              type="button"
              whileHover={prefersReducedMotion ? undefined : { scale: 1.015 }}
              whileTap={prefersReducedMotion ? undefined : { scale: 0.97 }}
              transition={TACTILE_TRANSITION}
              onClick={() => void signOutCloud({ purgeLocalDeviceCache: false })}
              className="min-h-[40px] px-3 py-1.5 rounded-xl bg-white/8 hover:bg-white/15 border border-white/15 text-xs font-semibold text-slate-100 inline-flex items-center gap-1.5 whitespace-nowrap shrink-0 cursor-pointer transition-colors"
            >
              <LogOut className="w-3.5 h-3.5 shrink-0" />
              <span>Đổi Email</span>
            </motion.button>
          )}
        </header>

        {/* Mobile Compact Context Strip (above Bottom-Sheet) */}
        <div className="md:hidden px-5 pb-4 min-h-[44px] flex items-center">
          <AnimatePresence mode="wait" initial={false}>
            <motion.h2
              key={isNeedsHousehold ? "needs-household" : activeQuote.id}
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
              transition={{
                duration: prefersReducedMotion ? 0.16 : 0.34,
                ease: CALM_EASE,
              }}
              className="font-display text-xl font-bold text-white leading-snug [text-wrap:balance]"
            >
              {isNeedsHousehold ? "Kết nối vào Tổ ấm gia đình" : activeQuote.shortTitle}
            </motion.h2>
          </AnimatePresence>
        </div>

        {/* Desktop 2-Column Adaptive Workspace | Mobile Thumb-Zone Bottom-Sheet */}
        <main className="flex-1 md:flex-none flex flex-col justify-end md:block">
          <div className="w-full grid grid-cols-1 md:grid-cols-12 md:gap-6 items-stretch">
            {/* Desktop Left Showcase Panel: Style 1 (3:4 Artwork) + Style 2 (Compact Vector Icons) inside existing border */}
            <section
              onMouseEnter={() => setIsArtworkHovered(true)}
              onMouseLeave={() => setIsArtworkHovered(false)}
              className="relative hidden md:flex md:col-span-5 rounded-3xl overflow-hidden border border-white/15 bg-[#0D162B] shadow-2xl flex-col justify-between min-h-[520px] md:min-h-[572px]"
            >
              {/* Underlying Resilient CSS Fallback Layer (prevents empty flashes on image load/error) */}
              <div
                aria-hidden="true"
                className="absolute inset-0 bg-gradient-to-br from-[#0B152B] via-[#112042] to-[#080D1B]"
              />

              {/* Crossfade + Light Blur Dissolve (4px, 550ms) + Subtle Ken Burns Drift */}
              <AnimatePresence mode="sync" initial={false}>
                {activeArtwork.kind === "image" && !artworkFailed ? (
                  <motion.div
                    key={activeArtwork.id}
                    initial={
                      prefersReducedMotion
                        ? { opacity: 0 }
                        : { opacity: 0, filter: "blur(4px)" }
                    }
                    animate={
                      prefersReducedMotion
                        ? { opacity: 1 }
                        : { opacity: 1, filter: "blur(0px)" }
                    }
                    exit={
                      prefersReducedMotion
                        ? { opacity: 0 }
                        : { opacity: 0, filter: "blur(4px)" }
                    }
                    transition={{
                      duration: prefersReducedMotion ? 0.2 : BLUR_DISSOLVE_DURATION_S,
                      ease: CALM_EASE,
                    }}
                    className="absolute inset-0 overflow-hidden"
                  >
                    <motion.img
                      src={activeArtwork.imageUrl}
                      alt={activeArtwork.alt}
                      referrerPolicy="no-referrer"
                      onError={() => setArtworkFailed(true)}
                      initial={{ scale: prefersReducedMotion ? 1 : 1.05 }}
                      animate={{ scale: 1 }}
                      transition={{
                        duration: prefersReducedMotion ? 0 : 14.5,
                        ease: "linear",
                      }}
                      className="w-full h-full object-cover object-center will-change-transform"
                    />
                  </motion.div>
                ) : (
                  <motion.div
                    key={
                      activeArtwork.kind === "architectural-css"
                        ? activeArtwork.id
                        : "fallback-arch"
                    }
                    initial={
                      prefersReducedMotion
                        ? { opacity: 0 }
                        : { opacity: 0, filter: "blur(4px)" }
                    }
                    animate={
                      prefersReducedMotion
                        ? { opacity: 1 }
                        : { opacity: 1, filter: "blur(0px)" }
                    }
                    exit={
                      prefersReducedMotion
                        ? { opacity: 0 }
                        : { opacity: 0, filter: "blur(4px)" }
                    }
                    transition={{
                      duration: prefersReducedMotion ? 0.2 : BLUR_DISSOLVE_DURATION_S,
                      ease: CALM_EASE,
                    }}
                    role="img"
                    aria-label={activeArtwork.alt}
                    className="absolute inset-0 overflow-hidden"
                  >
                    <motion.div
                      initial={{ scale: prefersReducedMotion ? 1 : 1.045 }}
                      animate={{ scale: 1 }}
                      transition={{
                        duration: prefersReducedMotion ? 0 : 14.5,
                        ease: "linear",
                      }}
                      className="w-full h-full bg-gradient-to-br from-[#0B152B] via-[#112042] to-[#080D1B] will-change-transform"
                    >
                      <div className="absolute -top-12 left-1/2 -translate-x-1/2 w-64 h-64 rounded-full bg-amber-400/12 blur-3xl" />
                      <div className="absolute inset-x-10 top-14 bottom-24 rounded-t-full border border-amber-200/18 bg-gradient-to-b from-amber-300/12 via-sky-500/5 to-transparent" />
                      <div className="absolute inset-x-16 top-20 bottom-28 rounded-t-full border border-white/10 bg-gradient-to-b from-amber-400/10 via-[#0F1B35]/65 to-transparent" />
                      <div className="absolute left-1/2 top-24 bottom-32 w-px -translate-x-1/2 bg-gradient-to-b from-amber-300/30 via-white/10 to-transparent" />
                      <div className="absolute inset-x-20 top-1/2 h-px bg-gradient-to-r from-transparent via-amber-200/20 to-transparent" />
                      <div className="absolute left-1/2 top-1/2 -translate-x-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-amber-300/70 shadow-[0_0_24px_8px_rgba(251,191,36,0.3)]" />
                    </motion.div>
                  </motion.div>
                )}
              </AnimatePresence>

              {/* Measured Scrim Overlay ensuring WCAG AA legibility at bottom & top bar */}
              <div
                aria-hidden="true"
                className="absolute inset-0 z-[1] bg-gradient-to-t from-[#080E1C] via-[#080E1C]/55 to-[#080E1C]/35 pointer-events-none"
              />

              {/* Top Row: Minimalist Vector Icon Row + Subtle Artwork Switcher */}
              <div className="relative z-10 p-6 flex items-center justify-between gap-2">
                <div
                  aria-label="Phân hệ HOME MONI"
                  className="inline-flex items-center gap-2 px-3 py-2 rounded-2xl bg-slate-950/55 backdrop-blur-md border border-white/12"
                >
                  {COMPACT_PILLAR_ICONS.map((item) => {
                    const Icon = item.icon;
                    return (
                      <span
                        key={item.id}
                        title={item.label}
                        className="w-6 h-6 rounded-lg bg-white/6 flex items-center justify-center"
                      >
                        <Icon className={`w-3.5 h-3.5 ${item.colorCls}`} />
                      </span>
                    );
                  })}
                </div>

                <motion.button
                  type="button"
                  onClick={handleCycleVisual}
                  whileHover={prefersReducedMotion ? undefined : { scale: 1.05 }}
                  whileTap={prefersReducedMotion ? undefined : { scale: 0.93 }}
                  transition={TACTILE_TRANSITION}
                  title="Đổi khung ảnh & trích dẫn"
                  aria-label="Đổi khung ảnh và trích dẫn"
                  className="w-9 h-9 rounded-xl bg-slate-950/55 hover:bg-slate-900/80 backdrop-blur-md border border-white/15 text-slate-200 hover:text-white flex items-center justify-center cursor-pointer transition-colors"
                >
                  <motion.span
                    animate={{ rotate: prefersReducedMotion ? 0 : spinCount * 180 }}
                    transition={{ duration: 0.34, ease: CALM_EASE }}
                    className="inline-flex items-center justify-center"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </motion.span>
                </motion.button>
              </div>

              {/* Bottom Overlay: Editorial Staggered Title + Verified Quote & Author */}
              <div className="relative z-10 p-6 pt-12 mt-auto">
                <AnimatePresence mode="wait" initial={false}>
                  <motion.div
                    key={isNeedsHousehold ? "needs-household" : activeQuote.id}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -4 }}
                    transition={{
                      duration: prefersReducedMotion ? 0.14 : 0.18,
                      ease: CALM_EASE,
                    }}
                    className="space-y-2"
                  >
                    <motion.h2
                      initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={{
                        duration: prefersReducedMotion ? 0.16 : 0.36,
                        delay: 0,
                        ease: CALM_EASE,
                      }}
                      className="font-display text-2xl font-bold text-white leading-tight [text-wrap:balance]"
                    >
                      {isNeedsHousehold ? "Kết nối vào Tổ ấm" : activeQuote.shortTitle}
                    </motion.h2>

                    <figure className="space-y-1">
                      <motion.blockquote
                        initial={
                          prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }
                        }
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                          duration: prefersReducedMotion ? 0.16 : 0.38,
                          delay: prefersReducedMotion ? 0 : 0.05,
                          ease: CALM_EASE,
                        }}
                        className="text-[13px] text-slate-200/95 leading-relaxed"
                      >
                        {activeQuote.quote}
                      </motion.blockquote>
                      <motion.figcaption
                        initial={
                          prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }
                        }
                        animate={{ opacity: 1, y: 0 }}
                        transition={{
                          duration: prefersReducedMotion ? 0.16 : 0.36,
                          delay: prefersReducedMotion ? 0 : 0.1,
                          ease: CALM_EASE,
                        }}
                        className="text-[11px] font-semibold text-amber-300/90"
                      >
                        — {activeQuote.author}
                      </motion.figcaption>
                    </figure>
                  </motion.div>
                </AnimatePresence>
              </div>
            </section>

            {/* Right Auth Panel (Desktop Card / Mobile Bottom-Sheet) */}
            <motion.section
              ref={authPanelRef}
              onFocusCapture={() => setIsFormInteracting(true)}
              onBlurCapture={handleAuthPanelBlur}
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
              className="md:col-span-7 rounded-t-3xl md:rounded-3xl bg-[#111C33]/94 md:bg-[#111C33]/88 backdrop-blur-xl text-slate-100 px-5 pt-3 pb-7 sm:p-7 md:p-8 shadow-2xl border-t md:border border-white/15 flex flex-col justify-center pb-safe"
            >
              {/* Mobile Sheet Grab Handle */}
              <div
                aria-hidden="true"
                className="w-10 h-1 rounded-full bg-white/20 mx-auto mb-4 md:hidden"
              />

              <AnimatePresence mode="wait" initial={false}>
                {isNeedsHousehold ? (
                  <motion.div
                    key="gate-needs-household"
                    initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                    transition={{
                      duration: prefersReducedMotion ? 0.16 : 0.24,
                      ease: CALM_EASE,
                    }}
                    className="block"
                  >
                    <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 pb-4 border-b border-white/10">
                      <div className="min-w-0">
                        <p className="text-xs font-semibold text-emerald-300">
                          Tài khoản đã được phê duyệt
                        </p>
                        <p className="text-base font-bold text-white truncate mt-0.5">
                          {cloudProfile?.displayName || cloudUser?.email}
                        </p>
                        <p className="text-[11px] font-mono text-slate-400 truncate">
                          {cloudUser?.email}
                        </p>
                      </div>

                      <div
                        role="tablist"
                        aria-label="Cách tham gia Tổ ấm"
                        className="inline-grid grid-cols-2 p-1 rounded-xl bg-slate-950/75 border border-white/12 shrink-0 self-start sm:self-auto"
                      >
                        {(
                          [
                            { id: "JOIN" as const, label: "Nhập Mã mời" },
                            { id: "CREATE" as const, label: "Tạo Tổ ấm mới" },
                          ] as const
                        ).map((tab) => {
                          const isActive = householdMode === tab.id;
                          return (
                            <button
                              key={tab.id}
                              type="button"
                              role="tab"
                              aria-selected={isActive}
                              onClick={() => setHouseholdMode(tab.id)}
                              className={`relative min-h-[36px] px-3 py-1.5 rounded-lg text-xs font-bold whitespace-nowrap cursor-pointer transition-colors ${
                                isActive
                                  ? "text-white"
                                  : "text-slate-300 hover:text-white"
                              }`}
                            >
                              {isActive && (
                                <motion.span
                                  layoutId="gate-household-mode-pill"
                                  layout="position"
                                  transition={
                                    prefersReducedMotion
                                      ? { duration: 0.12 }
                                      : { duration: 0.24, ease: CALM_EASE }
                                  }
                                  className="absolute inset-0 rounded-lg bg-[#2563EB] shadow-sm"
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

                    <AnimatePresence initial={false}>
                      {cloudError && (
                        <motion.div
                          key="household-cloud-error"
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
                          <div className="pt-4">
                            <div
                              role="alert"
                              className="p-3 rounded-xl bg-rose-500/15 border border-rose-400/35 text-rose-200 text-xs font-medium flex items-start gap-2"
                            >
                              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                              <span>{cloudError}</span>
                            </div>
                          </div>
                        </motion.div>
                      )}
                    </AnimatePresence>

                    <form onSubmit={(e) => void handleCreateOrJoin(e)} className="pt-5 space-y-4">
                      <AnimatePresence mode="wait" initial={false}>
                        {householdMode === "JOIN" ? (
                          <motion.div
                            key="household-join-field"
                            initial={
                              prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }
                            }
                            animate={{ opacity: 1, y: 0 }}
                            exit={
                              prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }
                            }
                            transition={{
                              duration: prefersReducedMotion ? 0.14 : 0.2,
                              ease: CALM_EASE,
                            }}
                          >
                            <label
                              htmlFor="gate-invite-code"
                              className="block text-xs font-semibold text-slate-200 mb-1.5"
                            >
                              Mã mời Tổ ấm (8 ký tự)
                            </label>
                            <input
                              id="gate-invite-code"
                              type="text"
                              required
                              value={inviteCode}
                              onChange={(e) => setInviteCode(e.target.value)}
                              placeholder="Ví dụ: HM7K9P2A"
                              className="w-full min-h-[46px] bg-slate-950/70 border border-white/15 rounded-xl px-4 py-2.5 text-sm font-mono font-bold uppercase tracking-widest text-white placeholder:text-slate-500 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-500/25 tabular-nums"
                            />
                          </motion.div>
                        ) : (
                          <motion.div
                            key="household-create-field"
                            initial={
                              prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }
                            }
                            animate={{ opacity: 1, y: 0 }}
                            exit={
                              prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }
                            }
                            transition={{
                              duration: prefersReducedMotion ? 0.14 : 0.2,
                              ease: CALM_EASE,
                            }}
                          >
                            <label
                              htmlFor="gate-household-name"
                              className="block text-xs font-semibold text-slate-200 mb-1.5"
                            >
                              Tên Tổ ấm gia đình
                            </label>
                            <input
                              id="gate-household-name"
                              type="text"
                              required
                              value={householdName}
                              onChange={(e) => setHouseholdName(e.target.value)}
                              placeholder="Ví dụ: Gia đình nhỏ của chúng mình"
                              className="w-full min-h-[46px] bg-slate-950/70 border border-white/15 rounded-xl px-4 py-2.5 text-sm font-medium text-white placeholder:text-slate-500 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-500/25"
                            />
                          </motion.div>
                        )}
                      </AnimatePresence>

                      <div>
                        <span className="block text-xs font-semibold text-slate-200 mb-1.5">
                          Vị trí thành viên trong Tổ ấm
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
                          ).map((slot) => (
                            <motion.button
                              key={slot.id}
                              type="button"
                              whileHover={prefersReducedMotion ? undefined : { scale: 1.01 }}
                              whileTap={prefersReducedMotion ? undefined : { scale: 0.975 }}
                              transition={TACTILE_TRANSITION}
                              onClick={() => setMemberSlot(slot.id)}
                              className={`min-h-[44px] px-3.5 py-2 rounded-xl border text-xs sm:text-sm font-bold flex items-center justify-center gap-2 cursor-pointer transition-colors ${
                                memberSlot === slot.id
                                  ? "bg-blue-500/20 border-blue-400 text-white"
                                  : "bg-slate-950/50 border-white/12 text-slate-300 hover:border-white/25 hover:text-white"
                              }`}
                            >
                              <span aria-hidden="true">{slot.emoji}</span>
                              <span className="truncate">{slot.label}</span>
                            </motion.button>
                          ))}
                        </div>
                      </div>

                      <motion.button
                        type="submit"
                        disabled={isBusy}
                        whileHover={
                          prefersReducedMotion || isBusy ? undefined : { scale: 1.01 }
                        }
                        whileTap={
                          prefersReducedMotion || isBusy ? undefined : { scale: 0.975 }
                        }
                        transition={TACTILE_TRANSITION}
                        className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#2563EB] hover:bg-blue-500 text-white text-sm font-bold shadow-lg shadow-blue-950/30 inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
                      >
                        <Home className="w-4 h-4 shrink-0" />
                        <span>
                          {isBusy
                            ? "Đang kết nối Tổ ấm..."
                            : householdMode === "JOIN"
                            ? "Tham gia Tổ ấm & Đồng bộ"
                            : "Khởi tạo Tổ ấm mới"}
                        </span>
                      </motion.button>
                    </form>
                  </motion.div>
                ) : (
                  <motion.div
                    key="gate-auth-form"
                    initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -6 }}
                    transition={{
                      duration: prefersReducedMotion ? 0.16 : 0.24,
                      ease: CALM_EASE,
                    }}
                  >
                    <CloudAuthForm defaultMode="SIGNIN" surface="dark" />
                  </motion.div>
                )}
              </AnimatePresence>
            </motion.section>
          </div>
        </main>

        {/* Quiet Desktop Footer */}
        <footer className="hidden md:flex items-center justify-between text-[11px] text-slate-400 pt-1">
          <span>HOME MONI · Không gian tài chính riêng tư cho gia đình</span>
          <span>Chỉ hiển thị dữ liệu thật sau khi xác thực và phê duyệt</span>
        </footer>
      </div>
    </div>
  );
}

export function PasswordRecoveryScreen() {
  const {
    cloudUser,
    cloudError,
    clearCloudError,
    completePasswordRecoveryCloud,
    cancelPasswordRecoveryCloud,
  } = useFinance();

  const prefersReducedMotion = useReducedMotion() ?? false;

  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);
  const [isBusy, setIsBusy] = useState(false);
  const [isDone, setIsDone] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    clearCloudError();
    setLocalError(null);

    if (newPassword.length < 6) {
      setLocalError("Mật khẩu mới cần có ít nhất 6 ký tự.");
      return;
    }
    if (newPassword !== confirmPassword) {
      setLocalError("Mật khẩu xác nhận chưa trùng khớp.");
      return;
    }

    setIsBusy(true);
    try {
      const ok = await completePasswordRecoveryCloud(newPassword);
      if (ok) {
        setIsDone(true);
      }
    } finally {
      setIsBusy(false);
    }
  };

  return (
    <div className="relative min-h-[100dvh] w-full overflow-x-hidden bg-gradient-to-br from-[#0B1120] via-[#0F172A] to-[#172554] text-white flex flex-col justify-between md:justify-center pt-safe">
      <div
        aria-hidden="true"
        className="pointer-events-none fixed inset-0 bg-[radial-gradient(ellipse_at_top_left,_rgba(37,99,235,0.18),_transparent_55%),radial-gradient(ellipse_at_bottom_right,_rgba(15,118,110,0.12),_transparent_55%)]"
      />

      <div className="relative z-10 w-full max-w-lg mx-auto flex-1 md:flex-none flex flex-col justify-between md:justify-center md:px-6 md:py-8">
        <header className="px-5 md:px-0 pt-3 pb-4 md:pb-5 flex items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-white/10 border border-white/15 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5 text-sky-300" />
            </div>
            <div>
              <h1 className="font-display text-base sm:text-lg font-extrabold tracking-tight text-white leading-tight">
                HOME MONI
              </h1>
              <p className="text-[11px] sm:text-xs text-slate-300/85">
                Khôi phục quyền truy cập tài khoản
              </p>
            </div>
          </div>
        </header>

        <motion.section
          initial={{ opacity: 0, y: 12 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.18, ease: [0.16, 1, 0.3, 1] }}
          className="mt-auto md:mt-0 rounded-t-3xl md:rounded-3xl bg-[#111C33]/94 md:bg-[#111C33]/88 backdrop-blur-xl text-slate-100 px-5 pt-3 pb-7 sm:p-7 shadow-2xl border-t md:border border-white/15 pb-safe"
        >
          <div
            aria-hidden="true"
            className="w-10 h-1 rounded-full bg-white/20 mx-auto mb-4 md:hidden"
          />

          <div className="space-y-1.5">
            <h2 className="font-display text-xl font-bold text-white">
              Đặt lại mật khẩu mới
            </h2>
            <p className="text-xs text-slate-300/85 leading-relaxed">
              {cloudUser?.email
                ? `Thiết lập mật khẩu mới cho tài khoản ${cloudUser.email}.`
                : "Nhập mật khẩu mới an toàn cho tài khoản HOME MONI của bạn."}
            </p>
          </div>

          <AnimatePresence initial={false}>
            {(localError || cloudError) && (
              <motion.div
                key="recovery-error-banner"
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
                <div className="pt-4">
                  <div
                    role="alert"
                    className="p-3 rounded-xl bg-rose-500/15 border border-rose-400/35 text-rose-200 text-xs font-medium flex items-start gap-2"
                  >
                    <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                    <span>{localError || cloudError}</span>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

          {isDone ? (
            <motion.div
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{
                duration: prefersReducedMotion ? 0.14 : 0.22,
                ease: CALM_EASE,
              }}
              className="mt-5 p-4 rounded-xl bg-emerald-500/15 border border-emerald-400/35 text-emerald-100 text-xs flex items-center gap-2.5"
            >
              <Check className="w-4 h-4 text-emerald-400 shrink-0" />
              <span>Đã cập nhật mật khẩu mới thành công. Đang mở không gian Tổ ấm…</span>
            </motion.div>
          ) : (
            <form onSubmit={(e) => void handleSubmit(e)} className="pt-5 space-y-3.5">
              <div>
                <label
                  htmlFor="recovery-new-password"
                  className="block text-xs font-semibold text-slate-200 mb-1.5"
                >
                  Mật khẩu mới
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="recovery-new-password"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={6}
                    autoFocus
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Tối thiểu 6 ký tự"
                    autoComplete="new-password"
                    className="w-full min-h-[44px] bg-slate-950/70 border border-white/14 rounded-xl pl-10 pr-11 py-2.5 text-sm font-medium text-white placeholder:text-slate-400/80 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-500/25"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                    className="absolute right-2 top-1/2 -translate-y-1/2 w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:text-white hover:bg-white/10 cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="recovery-confirm-password"
                  className="block text-xs font-semibold text-slate-200 mb-1.5"
                >
                  Xác nhận mật khẩu mới
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-slate-400 absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="recovery-confirm-password"
                    type={showPassword ? "text" : "password"}
                    required
                    minLength={6}
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Nhập lại mật khẩu mới"
                    autoComplete="new-password"
                    className="w-full min-h-[44px] bg-slate-950/70 border border-white/14 rounded-xl pl-10 pr-3.5 py-2.5 text-sm font-medium text-white placeholder:text-slate-400/80 outline-none focus:border-blue-400 focus:ring-2 focus:ring-blue-500/25"
                  />
                </div>
              </div>

              <div className="space-y-2.5 pt-1">
                <motion.button
                  type="submit"
                  disabled={isBusy}
                  whileHover={
                    prefersReducedMotion || isBusy ? undefined : { scale: 1.01 }
                  }
                  whileTap={
                    prefersReducedMotion || isBusy ? undefined : { scale: 0.975 }
                  }
                  transition={TACTILE_TRANSITION}
                  data-testid="password-recovery-submit"
                  className="w-full min-h-[46px] px-4 py-2.5 rounded-xl bg-[#2563EB] hover:bg-blue-500 text-white text-sm font-bold shadow-lg shadow-blue-950/30 inline-flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed transition-colors"
                >
                  <KeyRound className="w-4 h-4 shrink-0" />
                  <span>{isBusy ? "Đang lưu mật khẩu..." : "Lưu mật khẩu mới"}</span>
                </motion.button>

                <motion.button
                  type="button"
                  disabled={isBusy}
                  whileHover={
                    prefersReducedMotion || isBusy ? undefined : { scale: 1.01 }
                  }
                  whileTap={
                    prefersReducedMotion || isBusy ? undefined : { scale: 0.975 }
                  }
                  transition={TACTILE_TRANSITION}
                  onClick={() => void cancelPasswordRecoveryCloud()}
                  className="w-full min-h-[42px] px-4 py-2 rounded-xl bg-white/6 hover:bg-white/12 border border-white/12 text-xs font-semibold text-slate-200 inline-flex items-center justify-center gap-1.5 cursor-pointer disabled:opacity-60 transition-colors"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>Hủy &amp; quay lại đăng nhập</span>
                </motion.button>
              </div>
            </form>
          )}
        </motion.section>
      </div>
    </div>
  );
}
