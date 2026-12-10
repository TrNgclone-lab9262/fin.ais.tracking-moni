import { MotionConfig } from "motion/react";
import { ActiveTaskProvider } from "@/context/ActiveTaskContext";
import { FinanceProvider } from "@/context/FinanceContext";
import { PWAUpdateProvider } from "@/context/PWAUpdateContext";
import HomePage from "@/app/page";

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ActiveTaskProvider>
        <PWAUpdateProvider>
          <FinanceProvider>
            <HomePage />
          </FinanceProvider>
        </PWAUpdateProvider>
      </ActiveTaskProvider>
    </MotionConfig>
  );
}
