import { Outlet } from "react-router-dom";
import SignupCard from "@/components/SignupCard";

/**
 * The admin shell.
 *
 * Renders the routed content inside the admin wrapper without a top bar header.
 */
export default function AppLayout() {
  return (
    <div className="flex min-w-0 flex-1 flex-col bg-[#f3f5f9] dark:bg-background">
      <main className="flex-1 overflow-x-clip">
        <SignupCard />
        <Outlet />
      </main>
    </div>
  );
}
