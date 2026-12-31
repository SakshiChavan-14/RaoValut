import { NewNoteWorkspace } from "@/components/features/NewNoteWorkspace";

export const metadata = {
  title: "Add Note",
};

interface NewNotePageProps {
  searchParams: Promise<{ folder?: string; date?: string; draft?: string }>;
}

export default async function NewNotePage({ searchParams }: NewNotePageProps) {
  const params = await searchParams;
  return (
    <NewNoteWorkspace
      initialFolderId={params.folder ?? null}
      initialDateKey={params.date ?? null}
      draftMode={params.draft ?? null}
    />
  );
}
