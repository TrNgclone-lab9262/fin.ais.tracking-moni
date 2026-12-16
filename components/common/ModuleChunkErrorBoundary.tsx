"use client";

import React from "react";
import { AlertTriangle, RefreshCw, RotateCcw, X } from "lucide-react";

interface ModuleChunkErrorBoundaryProps {
  moduleName: string;
  variant?: "view" | "modal";
  onReset?: () => void;
  onClose?: () => void;
  children: React.ReactNode;
}

interface ModuleChunkErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ModuleChunkErrorBoundary extends React.Component<
  ModuleChunkErrorBoundaryProps,
  ModuleChunkErrorBoundaryState
> {
  constructor(props: ModuleChunkErrorBoundaryProps) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: unknown): ModuleChunkErrorBoundaryState {
    return {
      hasError: true,
      message: error instanceof Error ? error.message : "Không thể tải module phân hệ.",
    };
  }

  componentDidCatch(error: unknown) {
    console.warn(`[ModuleChunkErrorBoundary:${this.props.moduleName}]`, error);
  }

  private handleRetry = () => {
    this.setState({ hasError: false, message: "" });
    this.props.onReset?.();
  };

  render() {
    if (!this.state.hasError) {
      return this.props.children;
    }

    const isModal = this.props.variant === "modal";

    const card = (
      <div className="rounded-2xl border border-amber-200 dark:border-amber-800/60 bg-white dark:bg-slate-900 p-6 text-center space-y-3 shadow-sm max-w-md w-full mx-auto">
        <div className="w-10 h-10 rounded-xl bg-amber-50 dark:bg-amber-950/40 text-amber-600 dark:text-amber-400 flex items-center justify-center mx-auto">
          <AlertTriangle className="w-5 h-5" />
        </div>
        <div className="space-y-1">
          <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
            Không thể tải phân hệ {this.props.moduleName}
          </p>
          <p className="text-xs text-slate-600 dark:text-slate-400 leading-relaxed">
            Kết nối mạng bị gián đoạn hoặc trình duyệt đang giữ bản nhớ đệm cũ (
            {this.state.message}).
          </p>
        </div>
        <div className="flex flex-wrap items-center justify-center gap-2 pt-1">
          <button
            type="button"
            onClick={this.handleRetry}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-teal-600 hover:bg-teal-700 text-white text-xs font-bold cursor-pointer transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" />
            Thử tải lại
          </button>
          <button
            type="button"
            onClick={() => window.location.reload()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-slate-700 bg-white dark:bg-slate-800 hover:bg-slate-50 dark:hover:bg-slate-700 text-slate-700 dark:text-slate-200 text-xs font-bold cursor-pointer transition-colors"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            Làm mới trang
          </button>
          {this.props.onClose && (
            <button
              type="button"
              onClick={() => {
                this.setState({ hasError: false, message: "" });
                this.props.onClose?.();
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-200 dark:border-slate-700 text-slate-500 dark:text-slate-400 hover:text-slate-800 dark:hover:text-slate-200 text-xs font-semibold cursor-pointer transition-colors"
            >
              <X className="w-3.5 h-3.5" />
              Đóng
            </button>
          )}
        </div>
      </div>
    );

    if (isModal) {
      return (
        <div className="fixed inset-0 z-50 bg-slate-950/50 backdrop-blur-xs flex items-center justify-center p-4">
          {card}
        </div>
      );
    }

    return <div className="py-4">{card}</div>;
  }
}
