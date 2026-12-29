import { loadStandingOrderTemplate } from "@/lib/templates/loader";
import { VaultBrowser } from "@/components/features/VaultBrowser";

export const metadata = {
  title: "Vault Directory",
};

interface VaultPageProps {
  searchParams: Promise<{ folder?: string; record?: string }>;
}

export default async function VaultPage({ searchParams }: VaultPageProps) {
  const params = await searchParams;
  const templateResult = loadStandingOrderTemplate();

  return (
    <VaultBrowser
      templateResult={templateResult}
      initialFolderId={params.folder ?? null}
      initialRecordId={params.record ?? null}
    />
  );
}
