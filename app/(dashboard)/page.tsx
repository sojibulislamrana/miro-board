import { DashboardPageContent } from "./_components/dashboard-page-content";

interface DashboardPageProps {
  searchParams: Promise<{
    search?: string;
    favorites?: string;
  }>;
}

// This route depends on the signed-in Clerk organization and live search params.
// It cannot provide a meaningful static shell for instant-navigation validation.
export const instant = false;

export default function DashboardPage({ searchParams }: DashboardPageProps) {
  return <DashboardPageContent searchParams={searchParams} />;
}
