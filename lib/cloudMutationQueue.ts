import type { CloudMutation } from "./offlineOutbox";

export interface KeyedAsyncQueue {
  enqueue: <T>(laneKey: string, task: () => Promise<T>) => Promise<T>;
  getPendingLaneCount: () => number;
}

/**
 * Xác định làn hàng đợi nhân quả (causal lane key) cho từng mutation Cloud.
 * Đảm bảo mọi thao tác đơn lẻ & hàng loạt chạm cùng bảng/thực thể chạy tuần tự FIFO
 * thay vì bắn concurrent fire-and-forget gây ghi đè ngược (race condition).
 */
export function getCloudMutationLaneKey(mutation: CloudMutation): string {
  switch (mutation.type) {
    case "UPSERT_CATEGORY":
    case "UPSERT_CATEGORIES_BATCH":
    case "DELETE_CATEGORY":
      return "lane:categories";
    case "UPSERT_ACCOUNT":
    case "UPSERT_ACCOUNTS_BATCH":
    case "DELETE_ACCOUNT":
      return "lane:accounts";
    case "UPSERT_TRANSACTION":
    case "UPSERT_TRANSACTIONS_BATCH":
    case "DELETE_TRANSACTION":
    case "DELETE_TRANSACTIONS_BATCH":
      return "lane:transactions";
    case "UPSERT_BUDGET":
    case "UPSERT_BUDGETS_BATCH":
    case "DELETE_BUDGET":
      return "lane:category_budgets";
    case "UPSERT_GOAL":
    case "DELETE_GOAL":
      return "lane:savings_goals";
    case "UPSERT_DEBT":
    case "DELETE_DEBT":
      return "lane:debts";
    case "UPSERT_INVESTMENT":
    case "DELETE_INVESTMENT":
      return "lane:investments";
    case "UPSERT_RECURRING_RULE":
    case "UPSERT_RECURRING_RULES_BATCH":
    case "DELETE_RECURRING_RULE":
      return "lane:recurring_rules";
    case "UPSERT_SAVINGS_CHALLENGE":
    case "UPSERT_SAVINGS_CHALLENGES_BATCH":
    case "DELETE_SAVINGS_CHALLENGE":
      return "lane:savings_challenges";
    case "UPSERT_SKYONE_LOAN":
      return "lane:skyone_loans";
    case "UPSERT_GOLD_PORTFOLIO":
      return "lane:gold_portfolios";
    case "UPSERT_INTERIOR_STUDIO":
      return "lane:interior_studios";
    case "UPSERT_SETTINGS":
      return "lane:household_settings";
  }
}

/**
 * Hàng đợi Promise theo khóa làn (laneKey):
 * - Các tác vụ cùng laneKey thực thi nối tiếp nghiêm ngặt theo thứ tự FIFO.
 * - Nếu 1 tác vụ lỗi (reject), các tác vụ xếp sau vẫn tiếp tục chạy bình thường.
 * - Các laneKey khác nhau chạy độc lập không chặn chéo nhau.
 */
export function createKeyedAsyncQueue(): KeyedAsyncQueue {
  const lanes = new Map<string, Promise<unknown>>();

  return {
    enqueue<T>(laneKey: string, task: () => Promise<T>): Promise<T> {
      const previous = lanes.get(laneKey) ?? Promise.resolve();
      const nextPromise = previous.catch(() => undefined).then(() => task());

      const tailMarker = nextPromise.then(
        () => undefined,
        () => undefined
      );
      lanes.set(laneKey, tailMarker);

      void tailMarker.then(() => {
        if (lanes.get(laneKey) === tailMarker) {
          lanes.delete(laneKey);
        }
      });

      return nextPromise;
    },

    getPendingLaneCount(): number {
      return lanes.size;
    },
  };
}
