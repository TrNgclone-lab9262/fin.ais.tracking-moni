"use client";

import React, { useState } from "react";
import { Database, Tags, Check } from "lucide-react";
import { useFinance } from "@/context/FinanceContext";
import { DataAdminCollectionKey } from "@/types/finance";
import { QuickAuthGate } from "@/components/auth/QuickAuthGate";
import { DataAdminView } from "@/components/views/DataAdminView";
import { CategoryManagerSection } from "@/components/categories/CategoryManagerSection";

interface SystemDataAdminTabProps {
  initialCollection?: DataAdminCollectionKey;
}

export function SystemDataAdminTab({ initialCollection }: SystemDataAdminTabProps) {
  const { setSystemHubTab } = useFinance();
  const [subMode, setSubMode] = useState<"database" | "categories">(
    initialCollection === "categories" ? "categories" : "database"
  );
  const [categoryToast, setCategoryToast] = useState<string | null>(null);

  const handleCategoryStatus = (msg: string) => {
    setCategoryToast(msg);
    setTimeout(() => setCategoryToast(null), 2800);
  };

  return (
    <QuickAuthGate
      viewId="data_admin"
      onOpenSecuritySettings={() => setSystemHubTab("security")}
    >
      <div className="space-y-4">
        {/* Segmented Sub-Tab Switcher: Database Explorer vs Custom Categories */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div
            role="tablist"
            aria-label="Phân khu Quản trị Dữ liệu"
            className="inline-flex p-1 rounded-xl bg-slate-100 dark:bg-slate-800 border border-[#DCE4EE] dark:border-slate-700"
          >
            <button
              type="button"
              role="tab"
              aria-selected={subMode === "database"}
              onClick={() => setSubMode("database")}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                subMode === "database"
                  ? "bg-white dark:bg-slate-900 text-[#1E3A8A] dark:text-blue-300 shadow-xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <Database className="w-3.5 h-3.5" />
              <span>Quản trị Cơ sở Dữ liệu (12 bảng)</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={subMode === "categories"}
              onClick={() => setSubMode("categories")}
              className={`min-h-[38px] px-3.5 py-1.5 rounded-lg text-xs font-bold inline-flex items-center gap-2 transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                subMode === "categories"
                  ? "bg-white dark:bg-slate-900 text-[#1E3A8A] dark:text-blue-300 shadow-xs"
                  : "text-slate-600 dark:text-slate-300 hover:text-slate-900 dark:hover:text-white"
              }`}
            >
              <Tags className="w-3.5 h-3.5" />
              <span>Danh mục Thu / Chi Tùy chỉnh</span>
            </button>
          </div>
        </div>

        {categoryToast && subMode === "categories" && (
          <div className="p-3 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 border border-emerald-200 dark:border-emerald-800 text-emerald-700 dark:text-emerald-300 text-xs font-bold flex items-center gap-2">
            <Check className="w-4 h-4 shrink-0" />
            <span>{categoryToast}</span>
          </div>
        )}

        {subMode === "database" ? (
          <DataAdminView embeddedMode initialCollection={initialCollection} />
        ) : (
          <CategoryManagerSection compact onStatusMessage={handleCategoryStatus} />
        )}
      </div>
    </QuickAuthGate>
  );
}
