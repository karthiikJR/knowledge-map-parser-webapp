import { parseMarkdownFile } from "@/lib/markdown";
import { FolderNode, GraphLink, KnowledgeCache, MarkdownFile, TopicNode } from "@/lib/types";
import { titleize } from "@/lib/utils";

const OWNER = "karthiikJR";
const REPO = "knowledge-map";
const BRANCH = "main";
const API_BASE = `https://api.github.com/repos/${OWNER}/${REPO}`;
const RAW_BASE = `https://raw.githubusercontent.com/${OWNER}/${REPO}`;

const TOPIC_COLORS = [
  "#f4845f",
  "#7eb8f7",
  "#4ddba8",
  "#f7c948",
  "#f26bb5",
  "#8fd68a",
  "#fba94c",
  "#b48eed",
  "#7dd3fc",
  "#fb7185"
];

type GitHubCommit = {
  sha: string;
  commit: {
    tree: {
      sha: string;
    };
  };
};

type GitHubTree = {
  tree: Array<{
    path: string;
    type: "blob" | "tree";
  }>;
};

let cache: KnowledgeCache | null = null;

function githubHeaders() {
  const headers: Record<string, string> = {
    Accept: "application/vnd.github+json",
    "X-GitHub-Api-Version": "2022-11-28"
  };

  if (process.env.GITHUB_TOKEN) {
    headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;
  }

  return headers;
}

async function fetchJson<T>(url: string): Promise<T> {
  const response = await fetch(url, {
    headers: githubHeaders(),
    cache: "no-store"
  });

  if (!response.ok) {
    throw new Error(`GitHub request failed: ${response.status} ${response.statusText}`);
  }

  return response.json() as Promise<T>;
}

async function fetchText(url: string): Promise<string> {
  const response = await fetch(url, {
    headers: process.env.GITHUB_TOKEN ? { Authorization: `Bearer ${process.env.GITHUB_TOKEN}` } : undefined,
    cache: "no-store"
  });

  if (!response.ok) {
    throw new Error(`Markdown fetch failed: ${response.status} ${response.statusText}`);
  }

  return response.text();
}

async function latestCommit() {
  return fetchJson<GitHubCommit>(`${API_BASE}/commits/${BRANCH}`);
}

function isTopicMarkdown(path: string) {
  const parts = path.split("/");
  return (
    parts.length >= 2 &&
    parts[0].length > 0 &&
    !parts[0].startsWith(".") &&
    !parts.some((part) => part.startsWith(".")) &&
    parts.at(-1)?.toLowerCase().endsWith(".md") &&
    parts.at(-1)?.toLowerCase() !== "readme.md"
  );
}

function topicColor(index: number) {
  return TOPIC_COLORS[index % TOPIC_COLORS.length];
}

function folderAncestors(markdownPath: string) {
  const folders = markdownPath.split("/").slice(0, -1);
  return folders.map((_, index) => folders.slice(0, index + 1).join("/"));
}

function parentFolder(path: string) {
  const parts = path.split("/");
  return parts.length > 1 ? parts.slice(0, -1).join("/") : null;
}

async function rebuildCache(commit: GitHubCommit): Promise<KnowledgeCache> {
  const tree = await fetchJson<GitHubTree>(`${API_BASE}/git/trees/${commit.commit.tree.sha}?recursive=1`);
  const markdownPaths = tree.tree
    .filter((item) => item.type === "blob" && isTopicMarkdown(item.path))
    .map((item) => item.path)
    .sort((a, b) => a.localeCompare(b));

  const topLevelTopics = [...new Set(markdownPaths.map((path) => path.split("/")[0]))].sort((a, b) =>
    a.localeCompare(b)
  );
  const colorByTopic = new Map(topLevelTopics.map((topic, index) => [topic, topicColor(index)]));

  const files = await Promise.all(
    markdownPaths.map(async (path) => {
      const markdown = await fetchText(`${RAW_BASE}/${commit.sha}/${path}`);
      const node = parseMarkdownFile(path, markdown, colorByTopic.get(path.split("/")[0]) ?? TOPIC_COLORS[0]);
      return { ...node, markdown };
    })
  );

  const folderPaths = [...new Set(markdownPaths.flatMap(folderAncestors))].sort((a, b) => {
    const depthDiff = a.split("/").length - b.split("/").length;
    return depthDiff || a.localeCompare(b);
  });

  const folderNodes: FolderNode[] = folderPaths.map((path) => {
    const topLevel = path.split("/")[0];
    return {
      id: `folder:${path}`,
      type: "folder",
      label: titleize(path.split("/").at(-1) ?? path),
      path,
      parentPath: parentFolder(path),
      depth: path.split("/").length - 1,
      count: files.filter((file) => file.markdownPath.startsWith(`${path}/`)).length,
      color: colorByTopic.get(topLevel) ?? TOPIC_COLORS[0]
    };
  });

  const topicNodes: TopicNode[] = folderNodes.filter((folder) => folder.parentPath === null);

  const folderLinks: GraphLink[] = folderNodes
    .filter((folder) => folder.parentPath)
    .map((folder) => ({
      source: `folder:${folder.parentPath}`,
      target: folder.id
    }));

  const fileLinks: GraphLink[] = files.map((file) => ({
    source: `folder:${file.parentPath}`,
    target: file.id
  }));

  const links = [...folderLinks, ...fileLinks];

  const fileMap = Object.fromEntries(files.map((file) => [file.routePath, file]));

  return {
    commitSha: commit.sha,
    topics: topicNodes,
    nodes: [...folderNodes, ...files],
    links,
    files: fileMap as Record<string, MarkdownFile>,
    generatedAt: new Date().toISOString()
  };
}

export async function getKnowledgeCache() {
  const commit = await latestCommit();

  if (cache?.commitSha === commit.sha) {
    return cache;
  }

  cache = await rebuildCache(commit);
  return cache;
}

export async function getKnowledgeGraph() {
  const current = await getKnowledgeCache();
  return {
    commitSha: current.commitSha,
    topics: current.topics,
    nodes: current.nodes,
    links: current.links,
    generatedAt: current.generatedAt
  };
}

export async function getKnowledgeFile(topic: string, slug: string) {
  const current = await getKnowledgeCache();
  return current.files[`${topic}/${slug}`] ?? null;
}

export async function getKnowledgeFileByRoute(routePath: string) {
  const current = await getKnowledgeCache();
  return current.files[routePath] ?? null;
}
