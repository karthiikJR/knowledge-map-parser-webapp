import { FileNode } from "@/lib/types";
import { slugFromPath, titleize } from "@/lib/utils";

const cleanQuotePrefix = (line: string) => line.replace(/^>\s?/, "").trim();

function readQuotedField(markdown: string, field: string) {
  const matcher = new RegExp(`^>\\s*\\*\\*${field}:\\*\\*\\s*(.+)$`, "im");
  return markdown.match(matcher)?.[1]?.trim() ?? null;
}

function parseTags(raw: string | null) {
  if (!raw) return [];
  const bracketed = raw.match(/\[(.*)\]/)?.[1] ?? raw;
  return bracketed
    .split(",")
    .map((tag) => tag.trim())
    .filter(Boolean);
}

function parseTopics(raw: string | null) {
  if (!raw) return [];
  return raw
    .split(/\s*(?:→|->|›|>)\s*/)
    .map((topic) => topic.trim())
    .filter(Boolean);
}

function firstExcerpt(markdown: string) {
  const lines = markdown.split(/\r?\n/);
  const paragraph = lines.find((line) => {
    const cleaned = cleanQuotePrefix(line);
    return (
      cleaned.length > 0 &&
      !cleaned.startsWith("#") &&
      !cleaned.startsWith("---") &&
      !cleaned.startsWith("**Session:**") &&
      !cleaned.startsWith("**Topics:**") &&
      !cleaned.startsWith("**Tags:**") &&
      !cleaned.startsWith("|")
    );
  });

  return cleanQuotePrefix(paragraph ?? "").replace(/\*\*/g, "").slice(0, 180);
}

export function parseMarkdownFile(path: string, markdown: string, color: string): FileNode {
  const pathWithoutExtension = path.replace(/\.md$/i, "");
  const parts = pathWithoutExtension.split("/");
  const topic = parts[0];
  const parentPath = parts.slice(0, -1).join("/");
  const slug = slugFromPath(path);
  const heading = markdown.match(/^#\s+(.+)$/m)?.[1]?.trim();
  const session = readQuotedField(markdown, "Session");
  const topics = parseTopics(readQuotedField(markdown, "Topics"));
  const tags = parseTags(readQuotedField(markdown, "Tags"));

  return {
    id: `file:${pathWithoutExtension}`,
    type: "file",
    topic,
    parentPath,
    routePath: pathWithoutExtension,
    slug,
    title: heading ?? titleize(slug),
    session,
    topics,
    tags,
    markdownPath: path,
    href: `/${pathWithoutExtension}`,
    excerpt: firstExcerpt(markdown),
    color
  };
}
