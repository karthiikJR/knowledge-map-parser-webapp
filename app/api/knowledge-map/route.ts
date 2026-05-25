import { NextResponse } from "next/server";

import { getKnowledgeGraph } from "@/lib/github-knowledge";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    return NextResponse.json(await getKnowledgeGraph());
  } catch (error) {
    return NextResponse.json(
      {
        error: error instanceof Error ? error.message : "Unable to load knowledge map"
      },
      { status: 502 }
    );
  }
}
