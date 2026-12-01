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
    <div className="space-y-5 animate-in fade-in duration-200">
      <SystemGeneralSettingsTab
        onOpenBackupModal={onOpenBackupModal}
        onOpenResetConfirm={onOpenResetConfirm}
      />
      <SystemSecurityTab />
      <SystemFamilyHubTab />
    </div>
  );
}
