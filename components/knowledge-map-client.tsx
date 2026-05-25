"use client";

import * as d3 from "d3";
import { Menu } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useRef, useState } from "react";

import { SidebarContent } from "@/components/sidebar-content";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle
} from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { GraphLink, GraphNode, KnowledgeGraph } from "@/lib/types";

type SimNode = GraphNode & d3.SimulationNodeDatum;
type SimLink = d3.SimulationLinkDatum<SimNode>;

type Tooltip = {
  x: number;
  y: number;
  node: SimNode;
} | null;

type GestureEventLike = {
  sourceEvent?: unknown;
  clientX?: number;
  clientY?: number;
  touches?: TouchList;
  changedTouches?: TouchList;
};

function isGestureEventLike(value: unknown): value is GestureEventLike {
  return typeof value === "object" && value !== null;
}

function getClientPoint(event: GestureEventLike) {
  const source = isGestureEventLike(event.sourceEvent) ? event.sourceEvent : event;

  if (source.touches && source.touches.length > 0) {
    return source.touches[0];
  }

  if (source.changedTouches && source.changedTouches.length > 0) {
    return source.changedTouches[0];
  }

  return {
    clientX: source.clientX ?? 0,
    clientY: source.clientY ?? 0
  };
}

export function KnowledgeMapClient({ graph }: { graph: KnowledgeGraph }) {
  const router = useRouter();
  const svgRef = useRef<SVGSVGElement | null>(null);
  const coarsePointerRef = useRef(false);
  const gestureRef = useRef<Record<string, { x: number; y: number; moved: boolean }>>({});
  const [query, setQuery] = useState("");
  const [activeTopic, setActiveTopic] = useState<string | null>(null);
  const [tooltip, setTooltip] = useState<Tooltip>(null);
  const [selectedNode, setSelectedNode] = useState<GraphNode | null>(null);

  const normalizedQuery = query.trim().toLowerCase();

  const matches = useMemo(() => {
    if (!normalizedQuery && !activeTopic) return null;
    const ids = new Set<string>();
    graph.nodes.forEach((node) => {
      const topicOk =
        !activeTopic ||
        (node.type === "folder"
          ? node.path === activeTopic || node.path.startsWith(`${activeTopic}/`)
          : node.parentPath === activeTopic || node.parentPath.startsWith(`${activeTopic}/`));
      const text =
        node.type === "folder"
          ? `${node.label} ${node.path}`
          : `${node.title} ${node.markdownPath} ${node.topics.join(" ")} ${node.tags.join(" ")} ${node.excerpt}`;
      const queryOk = !normalizedQuery || text.toLowerCase().includes(normalizedQuery);
      if (topicOk && queryOk) ids.add(node.id);
    });
    return ids;
  }, [activeTopic, graph.nodes, normalizedQuery]);

  useEffect(() => {
    const media = window.matchMedia("(pointer: coarse)");
    const updatePointerMode = () => {
      coarsePointerRef.current = media.matches;
    };

    updatePointerMode();
    media.addEventListener("change", updatePointerMode);
    return () => media.removeEventListener("change", updatePointerMode);
  }, []);

  useEffect(() => {
    const svgElement = svgRef.current;
    if (!svgElement) return;

    const svg = d3.select(svgElement);
    svg.selectAll("*").remove();

    const bounds = svgElement.getBoundingClientRect();
    const width = Math.max(bounds.width, 320);
    const height = Math.max(bounds.height, 420);
    const centerX = width / 2;
    const centerY = height / 2;
    const radius = Math.min(width, height) * 0.28;

    const topicAngles = new Map(
      graph.topics.map((topic, index) => [topic.path, (index / Math.max(graph.topics.length, 1)) * Math.PI * 2 - Math.PI / 2])
    );

    const nodes: SimNode[] = graph.nodes.map((node) => {
      const angle = topicAngles.get(node.type === "folder" ? node.path.split("/")[0] : node.topic) ?? 0;
      const depth = node.type === "folder" ? node.depth : node.parentPath.split("/").length;
      const isFolder = node.type === "folder";
      const nodeRadius = radius * Math.min(1.25, 0.48 + depth * 0.24);
      return {
        ...node,
        x: centerX + Math.cos(angle) * (isFolder ? nodeRadius : radius) + (Math.random() - 0.5) * 30,
        y: centerY + Math.sin(angle) * (isFolder ? nodeRadius : radius) + (Math.random() - 0.5) * 30
      };
    });

    const byId = new Map(nodes.map((node) => [node.id, node]));
    const links: SimLink[] = graph.links.flatMap((link: GraphLink) => {
      const source = byId.get(link.source);
      const target = byId.get(link.target);
      return source && target ? [{ source, target }] : [];
    });

    const defs = svg.append("defs");
    const filter = defs
      .append("filter")
      .attr("id", "glow")
      .attr("x", "-50%")
      .attr("y", "-50%")
      .attr("width", "200%")
      .attr("height", "200%");
    filter.append("feGaussianBlur").attr("stdDeviation", "3").attr("result", "blur");
    const merge = filter.append("feMerge");
    merge.append("feMergeNode").attr("in", "blur");
    merge.append("feMergeNode").attr("in", "SourceGraphic");

    const container = svg.append("g");
    svg.call(
      d3
        .zoom<SVGSVGElement, unknown>()
        .scaleExtent([0.35, 4])
        .on("zoom", (event) => container.attr("transform", event.transform))
    );

    const linkEl = container
      .append("g")
      .selectAll("line")
      .data(links)
      .join("line")
      .attr("stroke", (link) => ((link.source as SimNode).color ?? "#555"))
      .attr("stroke-opacity", 0.16)
      .attr("stroke-width", 1);

    const markGestureStart = (event: GestureEventLike, node: SimNode) => {
      const point = getClientPoint(event);
      gestureRef.current[node.id] = { x: point.clientX, y: point.clientY, moved: false };
    };

    const markGestureMove = (event: GestureEventLike, node: SimNode) => {
      const point = getClientPoint(event);
      const gesture = gestureRef.current[node.id];
      if (!gesture) return;

      const distance = Math.hypot(point.clientX - gesture.x, point.clientY - gesture.y);
      if (distance > 8) gesture.moved = true;
    };

    const nodeEl = container
      .append("g")
      .selectAll<SVGGElement, SimNode>("g")
      .data(nodes)
      .join("g")
      .attr("cursor", "pointer")
      .call(
        d3
          .drag<SVGGElement, SimNode>()
          .on("start", (event, node) => {
            markGestureStart(event, node);
            if (!event.active) simulation.alphaTarget(0.3).restart();
            node.fx = node.x;
            node.fy = node.y;
          })
          .on("drag", (event, node) => {
            markGestureMove(event, node);
            node.fx = event.x;
            node.fy = event.y;
          })
          .on("end", (event, node) => {
            if (!event.active) simulation.alphaTarget(0);
            node.fx = null;
            node.fy = null;
          })
      );

    nodeEl
      .append("circle")
      .attr("r", (node) => (node.type === "folder" ? (node.depth === 0 ? 15 : 11) : 7))
      .attr("fill", (node) => (node.type === "folder" ? "transparent" : node.color))
      .attr("stroke", (node) => node.color)
      .attr("stroke-width", (node) => (node.type === "folder" ? 2 : 1.3))
      .attr("stroke-dasharray", (node) => (node.type === "folder" ? "4,3" : "none"))
      .attr("opacity", 0.9);

    nodeEl
      .append("text")
      .attr("class", "graph-label")
      .attr("x", (node) => (node.type === "folder" ? 18 : 11))
      .attr("y", 4)
      .attr("font-size", (node) => (node.type === "folder" ? (node.depth === 0 ? "12px" : "11px") : "10px"))
      .attr("font-weight", (node) => (node.type === "folder" ? 700 : 400))
      .attr("fill", (node) => (node.type === "folder" ? "#dddde8" : "#b8b8cc"))
      .text((node) => (node.type === "folder" ? node.label : node.title));

    const connected = (node: SimNode) => {
      const ids = new Set([node.id]);
      links.forEach((link) => {
        const source = link.source as SimNode;
        const target = link.target as SimNode;
        if (source.id === node.id) ids.add(target.id);
        if (target.id === node.id) ids.add(source.id);
      });
      return ids;
    };

    nodeEl
      .on("pointerdown", (event, node) => markGestureStart(event, node))
      .on("mouseenter", (event, node) => {
        if (coarsePointerRef.current) return;
        const ids = connected(node);
        nodeEl.selectAll("circle").attr("opacity", (item: unknown) => (ids.has((item as SimNode).id) ? 1 : 0.08));
        nodeEl.selectAll("text").attr("opacity", (item: unknown) => (ids.has((item as SimNode).id) ? 1 : 0.08));
        linkEl.attr("stroke-opacity", (link) => {
          const source = link.source as SimNode;
          const target = link.target as SimNode;
          return source.id === node.id || target.id === node.id ? 0.55 : 0.03;
        });
        d3.select(event.currentTarget).select("circle").attr("filter", "url(#glow)");
        setTooltip({ x: event.clientX, y: event.clientY, node });
      })
      .on("mousemove", (event, node) => {
        if (!coarsePointerRef.current) setTooltip({ x: event.clientX, y: event.clientY, node });
      })
      .on("mouseleave", (event) => {
        setTooltip(null);
        d3.select(event.currentTarget).select("circle").attr("filter", null);
        nodeEl.selectAll("circle").attr("opacity", 0.9);
        nodeEl.selectAll("text").attr("opacity", 1);
        linkEl.attr("stroke-opacity", 0.16);
      })
      .on("click", (_event, node) => {
        const gesture = gestureRef.current[node.id];
        if (gesture?.moved) return;

        if (coarsePointerRef.current) {
          setSelectedNode(node);
          return;
        }

        if (node.type === "file") {
          router.push(node.href);
          return;
        }

        setActiveTopic((current) => (current === node.path ? null : node.path));
      });

    const simulation = d3
      .forceSimulation(nodes)
      .force("link", d3.forceLink<SimNode, SimLink>(links).id((node) => node.id).distance(92).strength(0.32))
      .force("charge", d3.forceManyBody<SimNode>().strength((node) => (node.type === "folder" ? -330 : -160)).distanceMax(380))
      .force("center", d3.forceCenter(centerX, centerY).strength(0.04))
      .force("collide", d3.forceCollide<SimNode>().radius((node) => (node.type === "folder" ? 32 : 24)))
      .force(
        "x",
        d3.forceX<SimNode>((node) => {
          const angle = topicAngles.get(node.type === "folder" ? node.path.split("/")[0] : node.topic) ?? 0;
          const depth = node.type === "folder" ? node.depth : node.parentPath.split("/").length;
          const distance = radius * Math.min(1.25, node.type === "folder" ? 0.38 + depth * 0.22 : 1);
          return centerX + Math.cos(angle) * distance;
        }).strength(0.08)
      )
      .force(
        "y",
        d3.forceY<SimNode>((node) => {
          const angle = topicAngles.get(node.type === "folder" ? node.path.split("/")[0] : node.topic) ?? 0;
          const depth = node.type === "folder" ? node.depth : node.parentPath.split("/").length;
          const distance = radius * Math.min(1.25, node.type === "folder" ? 0.38 + depth * 0.22 : 1);
          return centerY + Math.sin(angle) * distance;
        }).strength(0.08)
      );

    simulation.on("tick", () => {
      linkEl
        .attr("x1", (link) => (link.source as SimNode).x ?? 0)
        .attr("y1", (link) => (link.source as SimNode).y ?? 0)
        .attr("x2", (link) => (link.target as SimNode).x ?? 0)
        .attr("y2", (link) => (link.target as SimNode).y ?? 0);
      nodeEl.attr("transform", (node) => `translate(${node.x ?? 0},${node.y ?? 0})`);
    });

    return () => {
      simulation.stop();
      svg.on(".zoom", null);
    };
  }, [graph.links, graph.nodes, graph.topics, router]);

  useEffect(() => {
    const svgElement = svgRef.current;
    if (!svgElement) return;
    const svg = d3.select(svgElement);
    if (!matches) {
      svg.selectAll<SVGCircleElement, SimNode>("circle").attr("opacity", 0.9);
      svg.selectAll<SVGTextElement, SimNode>("text").attr("opacity", 1);
      svg.selectAll<SVGLineElement, SimLink>("line").attr("stroke-opacity", 0.16);
      return;
    }

    svg.selectAll<SVGCircleElement, SimNode>("circle").attr("opacity", (node) => (matches.has(node.id) ? 1 : 0.06));
    svg.selectAll<SVGTextElement, SimNode>("text").attr("opacity", (node) => (matches.has(node.id) ? 1 : 0.06));
    svg.selectAll<SVGLineElement, SimLink>("line").attr("stroke-opacity", (link) => {
      const source = link.source as SimNode;
      const target = link.target as SimNode;
      return matches.has(source.id) && matches.has(target.id) ? 0.4 : 0.025;
    });
  }, [matches]);

  const sidebar = (
    <SidebarContent
      nodes={graph.nodes}
      topics={graph.topics}
      activeTopic={activeTopic}
      query={query}
      onTopicChange={setActiveTopic}
      onQueryChange={setQuery}
    />
  );

  return (
    <main className="flex h-dvh overflow-hidden bg-background text-foreground">
      <aside className="hidden w-72 shrink-0 border-r bg-card/30 lg:block">{sidebar}</aside>

      <section className="relative min-w-0 flex-1">
        <div className="absolute left-3 top-3 z-20 lg:hidden">
          <Sheet>
            <SheetTrigger asChild>
              <Button size="icon" variant="outline" aria-label="Open sidebar">
                <Menu />
              </Button>
            </SheetTrigger>
            <SheetContent>
              <SheetHeader>
                <SheetTitle>Knowledge Map</SheetTitle>
              </SheetHeader>
              <div className="min-h-0 flex-1">{sidebar}</div>
            </SheetContent>
          </Sheet>
        </div>

        <svg ref={svgRef} className="h-full w-full" role="img" aria-label="Knowledge map graph" />

        <div className="pointer-events-none absolute bottom-4 right-4 hidden text-right text-[0.65rem] leading-5 text-muted-foreground sm:block">
          drag nodes
          <br />
          scroll to zoom
          <br />
          click a note to read
        </div>

        {tooltip && <GraphTooltip tooltip={tooltip} />}
        <NodePreviewDialog node={selectedNode} onOpenChange={(open) => !open && setSelectedNode(null)} />
      </section>
    </main>
  );
}

function NodePreviewDialog({
  node,
  onOpenChange
}: {
  node: GraphNode | null;
  onOpenChange: (open: boolean) => void;
}) {
  const isFile = node?.type === "file";

  return (
    <Dialog open={Boolean(node)} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-[calc(100vw-2rem)] rounded-lg sm:max-w-lg">
        {node && (
          <>
            <DialogHeader>
              <DialogTitle className="font-display text-xl font-bold leading-tight">
                {node.type === "folder" ? node.label : node.title}
              </DialogTitle>
              <DialogDescription>
                {node.type === "folder"
                  ? `${node.count} learned notes under ${node.path}.`
                  : node.topics.join(" -> ") || node.topic}
              </DialogDescription>
            </DialogHeader>

            {node.type === "file" && (
              <div className="space-y-4">
                {node.session && (
                  <div className="text-xs uppercase tracking-[0.12em] text-muted-foreground">{node.session}</div>
                )}
                {node.excerpt && <p className="text-sm leading-6 text-muted-foreground">{node.excerpt}</p>}
                {node.tags.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {node.tags.slice(0, 8).map((tag) => (
                      <span key={tag} className="rounded-full bg-secondary px-2 py-0.5 text-xs text-muted-foreground">
                        {tag}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}

            <DialogFooter className="gap-2 sm:gap-0">
              <DialogClose asChild>
                <Button variant="outline">Close</Button>
              </DialogClose>
              {isFile && (
                <Button asChild>
                  <Link href={node.href}>Read note</Link>
                </Button>
              )}
            </DialogFooter>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}

function GraphTooltip({ tooltip }: { tooltip: NonNullable<Tooltip> }) {
  const { node } = tooltip;
  const top = Math.max(12, tooltip.y - 24);
  const left = tooltip.x + 18;

  return (
    <div
      className="pointer-events-none fixed z-50 max-w-[260px] rounded-md border bg-popover px-4 py-3 text-popover-foreground shadow-2xl"
      style={{ left, top }}
    >
      <div className="font-display text-sm font-bold">{node.type === "folder" ? node.label : node.title}</div>
      <div className="mt-1 text-[0.65rem] uppercase tracking-[0.12em]" style={{ color: node.color }}>
        {node.type === "folder" ? `${node.count} learned notes` : node.topics.join(" -> ") || node.topic}
      </div>
      {node.type === "file" && node.tags.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-1">
          {node.tags.slice(0, 5).map((tag) => (
            <span key={tag} className="rounded-full bg-secondary px-2 py-0.5 text-[0.65rem] text-muted-foreground">
              {tag}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}
