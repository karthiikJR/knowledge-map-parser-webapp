import { NextResponse } from "next/server";

import { getKnowledgeFileByRoute } from "@/lib/github-knowledge";

export const dynamic = "force-dynamic";

type Params = {
  params: Promise<{
    path: string[];
  }>;
};

export async function GET(_request: Request, { params }: Params) {
  const { path } = await params;
  const file = await getKnowledgeFileByRoute(path.join("/"));

  if (!file) {
    return NextResponse.json({ error: "Markdown file not found" }, { status: 404 });
  }

  return NextResponse.json(file);
}
