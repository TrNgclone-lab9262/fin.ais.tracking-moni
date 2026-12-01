/**
 * @file supabaseAuthRetry.ts
 * @description Bộ điều phối tự động làm mới phiên JWT (Single-Flight Auth Retry) dùng chung
 * cho toàn bộ nhánh đọc/ghi Supabase:
 * - Phát hiện lỗi JWT hết hạn (401 / PGRST301 / jwt expired) cho CẢ kết quả dạng `{ error }` lẫn lỗi bị `throw`.
 * - Gộp nhiều truy vấn lỗi 401 đồng thời vào đúng 1 lượt `refreshSession()` và luôn dọn Promise trong `finally`.
 * - Dừng thử lại ngay nếu `refreshSession()` thất bại, tuyệt đối không lặp vô hạn.
 */

export interface AuthErrorCandidate {
  code?: unknown;
  status?: unknown;
  message?: unknown;
}

export function isSupabaseAuthError(err: unknown): boolean {
  if (!err) return false;

  if (typeof err === "string") {
    return /jwt expired|invalid jwt|token is expired|not authenticated|pgrst301/i.test(err);
  }

  if (err instanceof Error) {
    const asRecord = err as Error & AuthErrorCandidate;
    if (asRecord.code === "PGRST301" || asRecord.code === "401" || asRecord.status === 401) {
      return true;
    }
    return /jwt expired|invalid jwt|token is expired|not authenticated|pgrst301/i.test(
      err.message
    );
  }

  if (typeof err === "object") {
    const obj = err as AuthErrorCandidate;
    if (
      obj.code === "PGRST301" ||
      obj.code === "401" ||
      obj.status === 401 ||
      obj.status === "401"
    ) {
      return true;
    }
    if (
      typeof obj.message === "string" &&
      /jwt expired|invalid jwt|token is expired|not authenticated|pgrst301/i.test(obj.message)
    ) {
      return true;
    }
  }

  return false;
}

function defaultExtractResultError(result: unknown): unknown {
  if (result && typeof result === "object" && "error" in result) {
    return (result as { error?: unknown }).error;
  }
  return null;
}

export interface AuthRetryOptions<T> {
  /** Trích xuất lỗi từ giá trị trả về (mặc định kiểm tra trường `.error` của Supabase SDK) */
  extractError?: (result: T) => unknown;
}

export function createSingleFlightAuthRetry(refreshSessionFn: () => Promise<boolean>) {
  let refreshInFlight: Promise<boolean> | null = null;

  async function refreshSessionOnce(): Promise<boolean> {
    if (!refreshInFlight) {
      refreshInFlight = (async () => {
        try {
          return await refreshSessionFn();
        } catch {
          return false;
        } finally {
          refreshInFlight = null;
        }
      })();
    }
    return refreshInFlight;
  }

  async function withAuthRetry<T>(
    operation: () => Promise<T>,
    options?: AuthRetryOptions<T>
  ): Promise<T> {
    const extractError = options?.extractError ?? defaultExtractResultError;

    try {
      const firstResult = await operation();
      const firstErr = extractError(firstResult);
      if (firstErr && isSupabaseAuthError(firstErr)) {
        const refreshed = await refreshSessionOnce();
        if (!refreshed) {
          return firstResult;
        }
        return await operation();
      }
      return firstResult;
    } catch (thrownErr) {
      if (!isSupabaseAuthError(thrownErr)) {
        throw thrownErr;
      }
      const refreshed = await refreshSessionOnce();
      if (!refreshed) {
        throw thrownErr;
      }
      return await operation();
    }
  }

  return {
    withAuthRetry,
    isRefreshing: () => Boolean(refreshInFlight),
  };
}
