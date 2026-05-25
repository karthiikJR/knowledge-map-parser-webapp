import { KnowledgeMapClient } from "@/components/knowledge-map-client";
import { getKnowledgeGraph } from "@/lib/github-knowledge";

export const dynamic = "force-dynamic";

export default async function Home() {
  const graph = await getKnowledgeGraph();
  return <KnowledgeMapClient graph={graph} />;
}
