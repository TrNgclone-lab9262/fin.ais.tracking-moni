import { authHouseholdService } from "./supabase/authHouseholdService";
import { cloudSyncService } from "./supabase/cloudSyncService";
import { mutationRealtimeService } from "./supabase/mutationRealtimeService";

export { isSchemaMismatchError } from "./supabase/shared";
export type {
  AccessStatus,
  AdminAccessRequestRow,
  CloudFullData,
  CloudProfile,
  CloudTablePatch,
  CloudUser,
  HouseholdInfo,
  HouseholdMemberInfo,
  MutationExecutionResult,
} from "./supabase/shared";

export const supabaseService = {
  ...authHouseholdService,
  ...cloudSyncService,
  ...mutationRealtimeService,
};
