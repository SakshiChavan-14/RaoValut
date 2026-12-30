import { NewNoteWorkspace } from "@/components/features/NewNoteWorkspace";

export const metadata = {
  title: "Add Note",
};

interface NewNotePageProps {
  searchParams: Promise<{ folder?: string }>;
}

export default async function NewNotePage({ searchParams }: NewNotePageProps) {
  const params = await searchParams;
  return <NewNoteWorkspace initialFolderId={params.folder ?? null} />;
}
