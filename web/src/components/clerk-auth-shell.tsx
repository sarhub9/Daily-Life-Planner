"use client";

import type { ReactNode } from "react";
import { Suspense } from "react";
import { AuthStage } from "./auth-stage";

export function ClerkAuthShell({ children }: { children: ReactNode }) {
  return (
    <AuthStage panelSize="large" barePanel>
      <div className="clerk-auth-panel w-full max-w-[520px] py-2">
        <Suspense>{children}</Suspense>
      </div>
    </AuthStage>
  );
}