"use client";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ScrollArea } from "@/components/ui/scroll-area";
import { GraphNode, TopicNode } from "@/lib/types";
import { cn } from "@/lib/utils";

type SidebarContentProps = {
  nodes: GraphNode[];
  topics: TopicNode[];
  activeTopic: string | null;
  query: string;
  onTopicChange: (topic: string | null) => void;
  onQueryChange: (query: string) => void;
};

export function SidebarContent({
  nodes,
  topics,
  activeTopic,
  query,
  onTopicChange,
  onQueryChange
}: SidebarContentProps) {
  const fileCount = nodes.filter((node) => node.type === "file").length;
  const normalizedQuery = query.trim().toLowerCase();
  const allTags = [
    ...new Set(nodes.flatMap((node) => (node.type === "file" ? node.tags : [])))
  ].sort((a, b) => a.localeCompare(b));
  const tagOptions = (normalizedQuery
    ? allTags.filter((tag) => tag.toLowerCase().includes(normalizedQuery))
    : allTags
  ).slice(0, 8);

  return (
    <ScrollArea className="h-full">
      <div className="flex min-h-full flex-col gap-6 p-5">
        <div>
          <div className="font-display text-[1.4rem] font-extrabold leading-none tracking-normal text-foreground">
            Knowledge
            <br />
            <span className="text-muted-foreground">Map</span>
          </div>
          <p className="mt-3 text-xs leading-5 text-muted-foreground">
            Learned notes from a GitHub-backed topic graph.
          </p>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <div className="rounded-md border bg-card/70 p-3">
            <div className="font-display text-2xl font-bold">{fileCount}</div>
            <div className="mt-1 text-[0.65rem] uppercase tracking-[0.12em] text-muted-foreground">Notes</div>
          </div>
          <div className="rounded-md border bg-card/70 p-3">
            <div className="font-display text-2xl font-bold">{topics.length}</div>
            <div className="mt-1 text-[0.65rem] uppercase tracking-[0.12em] text-muted-foreground">Topics</div>
          </div>
        </div>

        <div className="space-y-2">
          <div className="text-[0.65rem] uppercase tracking-[0.14em] text-muted-foreground">Search Tags</div>
          <Input
            value={query}
            onChange={(event) => onQueryChange(event.target.value)}
            placeholder="search tags, topics, notes..."
            spellCheck={false}
          />
          <p className="text-[0.68rem] leading-4 text-muted-foreground">
            Matches tags first, then topics and note titles.
          </p>
          <div className="space-y-1.5 pt-1">
            <div className="text-[0.65rem] uppercase tracking-[0.12em] text-muted-foreground">Tag Options</div>
            {tagOptions.length > 0 ? (
              <div className="flex flex-wrap gap-1.5">
                {tagOptions.map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    className={cn(
                      "rounded-full border px-2 py-0.5 text-[0.65rem] transition-colors hover:bg-accent hover:text-foreground",
                      query === tag ? "border-primary bg-primary text-primary-foreground" : "bg-secondary text-muted-foreground"
                    )}
                    onClick={() => onQueryChange(tag)}
                  >
                    {tag}
                  </button>
                ))}
              </div>
            ) : (
              normalizedQuery && (
                <div className="rounded-md border border-dashed px-3 py-2 text-xs text-muted-foreground">
                  No matching tags.
                </div>
              )
            )}
          </div>
        </div>

        <div className="space-y-3">
          <div className="text-[0.65rem] uppercase tracking-[0.14em] text-muted-foreground">Topics</div>
          <div className="space-y-1">
            {topics.map((topic) => (
              <Button
                key={topic.id}
                type="button"
                variant="ghost"
                className={cn(
                  "h-9 w-full justify-start px-2 text-left text-xs text-muted-foreground",
                  activeTopic === topic.path && "bg-accent text-foreground"
                )}
                onClick={() => onTopicChange(activeTopic === topic.path ? null : topic.path)}
              >
                <span className="size-2 rounded-full" style={{ backgroundColor: topic.color }} />
                <span className="min-w-0 flex-1 truncate">{topic.label}</span>
                <span className="text-[0.65rem] text-muted-foreground">{topic.count}</span>
              </Button>
            ))}
          </div>
        </div>

        <div className="mt-auto text-[0.65rem] leading-5 text-muted-foreground">
          Drag nodes. Scroll to zoom. Click a note to read it.
        </div>
      </div>
    </ScrollArea>
  );
}
