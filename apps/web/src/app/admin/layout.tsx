"use client";
import React, { Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { AdminShell } from "@/components/admin/AdminShell";
import { PageLoader } from "@/components/ui";
function WorkspaceRoute({ children }: { children: React.ReactNode }) {
  const search = useSearchParams();
  return <React.Fragment key={search.toString()}>{children}</React.Fragment>;
}
export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <AdminShell>
      <Suspense fallback={<PageLoader />}>
        <WorkspaceRoute>{children}</WorkspaceRoute>
      </Suspense>
    </AdminShell>
  );
}
