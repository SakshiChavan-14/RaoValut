import { CalendarTimeline } from "@/components/features/CalendarTimeline";

export const metadata = {
  title: "Activity Calendar",
};

interface CalendarPageProps {
  searchParams: Promise<{ date?: string }>;
}

export default async function CalendarPage({ searchParams }: CalendarPageProps) {
  const params = await searchParams;
  return <CalendarTimeline initialDateKey={params.date ?? null} />;
}
