import { WordEditorWorkspace } from "@/components/features/WordEditorWorkspace";

export const metadata = {
  title: "Word Editor",
};

interface WordEditorPageProps {
  params: Promise<{ recordId: string }>;
}

export default async function WordEditorPage({ params }: WordEditorPageProps) {
  const { recordId } = await params;
  return <WordEditorWorkspace recordId={recordId} />;
}
