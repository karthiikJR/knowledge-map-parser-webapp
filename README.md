# Knowledge Map Parser & Visualizer

An interactive web application built with Next.js, TypeScript, and TailwindCSS that parses a public GitHub repository of Markdown notes and visualizes them as a dynamic network graph.

---

## How to Use a Public Repository

You can configure this application to parse and visualize markdown-based notes, study guides, or documentation from any public GitHub repository.

### 1. Repository Structure
For the parser to correctly index your files, structure your repository as follows:

- **Root Topics as Folders:** Create folders at the root level of your repository representing primary topics (e.g., `computer-science`, `economics`).
- **Markdown Files:** Create `.md` files inside these folders. Subdirectories are fully supported and will render as nested parent folders.
- **Ignored Files:** Standard `README.md` files inside folders and any files starting with a dot (`.`) are automatically filtered out.

#### Example Structure:
```text
my-knowledge-base/
├── computer-science/
│   ├── algorithms/
│   │   └── binary-search.md
│   └── data-structures.md
├── mathematics/
│   └── calculus.md
└── README.md (ignored)
```

---

### 2. Markdown File Format
The parser extracts metadata from blockquotes at the beginning of each Markdown file. Use the following format:

```markdown
# Title of Your Note

> **Session:** Month DD, YYYY
> **Topics:** Computer Science -> Algorithms
> **Tags:** [search, binary, optimal]

Your note content starts here. The parser generates a clean summary from the first plain paragraph.
```

- **Session:** (Optional) A code or name for a specific session.
- **Topics:** (Optional) A hierarchy chain using `->` or `›` representing the breadcrumb trail.
- **Tags:** (Optional) A comma-separated list or square-bracketed array of relevant tags.

---

### 3. API Rate Limits
The application fetches repository contents dynamically via the GitHub REST API. Unauthenticated requests are subject to strict rate limits (60 requests per hour).

---

## Local Development

### Prerequisites
- Node.js (v18.x or higher)
- pnpm (recommended), npm, or yarn

### Steps to Run

1. **Install Dependencies:**
   ```bash
   pnpm install
   ```

2. **Start the Development Server:**
   ```bash
   pnpm dev
   ```

3. **Open the Application:**
   Navigate to [http://localhost:3000](http://localhost:3000) in your web browser.

---

## Core Features

- **Interactive Network Graph:** Drag, zoom, and select nodes to trace relationships.
- **Modern Interface:** Glassmorphic dark mode layout.
- **Real-Time Sync:** Dynamic updates matching the latest commit SHA of the target repository.
- **Search & Filter:** Search through titles, tags, and sessions instantly.
