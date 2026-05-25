import { ArrowLeft, Calendar, Github, Tags } from "lucide-react";
import Link from "next/link";
import { notFound } from "next/navigation";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

import { getKnowledgeFileByRoute } from "@/lib/github-knowledge";

export const dynamic = "force-dynamic";
export const dynamicParams = true;
export const revalidate = 0;

type PageProps = {
  params: Promise<{
    path: string[];
  }>;
};

export default async function KnowledgeNotePage({ params }: PageProps) {
  const { path } = await params;
  const file = await getKnowledgeFileByRoute(path.join("/"));

  if (!file) {
    notFound();
  }

  return (
    <main className="min-h-dvh bg-background text-foreground">
      <div className="mx-auto flex w-full max-w-4xl flex-col gap-8 px-4 py-5 sm:px-6 lg:px-8 lg:py-8">
        <header className="flex flex-wrap items-center justify-between gap-3">
          <Link
            href="/"
            className="inline-flex h-8 items-center justify-center gap-2 rounded-md border border-input bg-background px-2.5 text-xs font-medium shadow-sm transition-colors hover:bg-accent hover:text-accent-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring"
          >
            <ArrowLeft className="size-4" />
            Map
          </Link>
          <a
            href={`https://github.com/karthiikJR/knowledge-map/blob/main/${file.markdownPath}`}
            target="_blank"
            rel="noreferrer"
            className="inline-flex h-8 items-center gap-2 rounded-md px-2.5 text-xs text-muted-foreground transition-colors hover:bg-accent hover:text-foreground"
          >
            <Github className="size-4" />
            Source
          </a>
        </header>

        <section className="space-y-4 border-b pb-6">
          <div className="text-[0.7rem] uppercase tracking-[0.14em] text-muted-foreground">
            {file.parentPath}
          </div>
          <div className="flex flex-wrap gap-2 text-xs text-muted-foreground">
            {file.session && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1">
                <Calendar className="size-3.5" />
                {file.session}
              </span>
            )}
            {file.tags.length > 0 && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-secondary px-3 py-1">
                <Tags className="size-3.5" />
                {file.tags.slice(0, 4).join(", ")}
              </span>
            )}
          </div>
        </section>

        <article className="markdown-body pb-16">
          <ReactMarkdown remarkPlugins={[remarkGfm]}>{file.markdown}</ReactMarkdown>
        </article>
      </div>
    </main>
  );
}
