export type FolderNode = {
  id: string;
  type: "folder";
  label: string;
  path: string;
  parentPath: string | null;
  depth: number;
  count: number;
  color: string;
};

export type TopicNode = FolderNode;

export type FileNode = {
  id: string;
  type: "file";
  topic: string;
  parentPath: string;
  routePath: string;
  slug: string;
  title: string;
  session: string | null;
  topics: string[];
  tags: string[];
  markdownPath: string;
  href: string;
  excerpt: string;
  color: string;
};

export type GraphNode = FolderNode | FileNode;

export type GraphLink = {
  source: string;
  target: string;
};

export type MarkdownFile = FileNode & {
  markdown: string;
};

export type KnowledgeGraph = {
  commitSha: string;
  topics: TopicNode[];
  nodes: GraphNode[];
  links: GraphLink[];
  generatedAt: string;
};

export type KnowledgeCache = KnowledgeGraph & {
  files: Record<string, MarkdownFile>;
};
