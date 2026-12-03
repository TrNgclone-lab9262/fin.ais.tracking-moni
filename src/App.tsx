import { ActiveTaskProvider } from "@/context/ActiveTaskContext";
import { FinanceProvider } from "@/context/FinanceContext";
import { PWAUpdateProvider } from "@/context/PWAUpdateContext";
import HomePage from "@/app/page";

export default function App() {
  return (
    <ActiveTaskProvider>
      <PWAUpdateProvider>
        <FinanceProvider>
          <HomePage />
        </FinanceProvider>
      </PWAUpdateProvider>
    </ActiveTaskProvider>
  );
}
