"use client";

import React from "react";
import { SystemGeneralSettingsTab } from "@/components/system/SystemGeneralSettingsTab";
import { SystemSecurityTab } from "@/components/system/SystemSecurityTab";
import { SystemFamilyHubTab } from "@/components/system/SystemFamilyHubTab";

interface SettingsViewProps {
  onOpenBackupModal: () => void;
  onOpenResetConfirm: () => void;
}

export function SettingsView({
  onOpenBackupModal,
  onOpenResetConfirm,
}: SettingsViewProps) {
  return (
    <div className="max-w-5xl mx-auto space-y-5">
      <SystemGeneralSettingsTab
        onOpenBackupModal={onOpenBackupModal}
        onOpenResetConfirm={onOpenResetConfirm}
      />
      <SystemSecurityTab />
      <SystemFamilyHubTab />
    </div>
  );
}
