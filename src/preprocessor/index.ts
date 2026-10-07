export interface TocItem {
  level: number;
  text: string;
  anchor: string;
}

export function slugify(text: string): string {
  return text
    .toLowerCase()
    .trim()
    .replace(/[^\w\s-]/g, '')
    .replace(/[\s_-]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

/**
 * Normalizes code fences:
 * - standardizes triple backtick ```
 * - handles language aliases (e.g. py -> python, js -> javascript, ts -> typescript, sh -> bash)
 * - trims trailing spaces
 */
export function normalizeCodeFences(markdown: string): string {
  const lines = markdown.split(/\r?\n/);
  const result: string[] = [];
  let inCodeBlock = false;
  let fenceIndent = '';
  let fenceChar = '';

  const langMap: Record<string, string> = {
    py: 'python',
    js: 'javascript',
    ts: 'typescript',
    rb: 'ruby',
    sh: 'bash',
    yml: 'yaml',
    rs: 'rust',
    golang: 'go',
  };

  for (const line of lines) {
    const openMatch = line.match(/^([ \t]*)(`{3,}|~{3,})([a-zA-Z0-9_\-+]*)(.*)$/);
    
    if (!inCodeBlock && openMatch) {
      inCodeBlock = true;
      fenceIndent = openMatch[1];
      fenceChar = openMatch[2];
      let lang = (openMatch[3] || '').toLowerCase().trim();
      if (langMap[lang]) lang = langMap[lang];
      const rest = openMatch[4] || '';
      result.push(`${fenceIndent}\`\`\`${lang}${rest.trimEnd() ? ' ' + rest.trimEnd() : ''}`);
    } else if (inCodeBlock && /^[ \t]*(`{3,}|~{3,})[ \t]*$/.test(line)) {
      inCodeBlock = false;
      result.push(line.trimEnd());
    } else if (inCodeBlock) {
      result.push(line.trimEnd());
    } else {
      result.push(line);
    }
  }

  return result.join('\n');
}

/**
 * Extracts headings from markdown content.
 */
export function extractHeadings(markdown: string, maxDepth: number = 3): TocItem[] {
  const headings: TocItem[] = [];
  const lines = markdown.split(/\r?\n/);
  let inCodeBlock = false;

  for (const line of lines) {
    if (/^([ \t]*)(`{3,}|~{3,})/.test(line)) {
      inCodeBlock = !inCodeBlock;
      continue;
    }

    if (inCodeBlock) continue;

    const match = line.match(/^(#{1,6})\s+(.+)$/);
    if (match) {
      const level = match[1].length;
      if (level <= maxDepth) {
        const rawText = match[2].trim();
        // Remove markdown formatting like bold, italic, inline code from TOC text
        const text = rawText
          .replace(/\*\*(.*?)\*\*/g, '$1')
          .replace(/\*(.*?)\*/g, '$1')
          .replace(/`([^`]+)`/g, '$1')
          .replace(/\[(.*?)\]\(.*?\)/g, '$1')
          .trim();
        const anchor = slugify(text);
        headings.push({ level, text, anchor });
      }
    }
  }

  return headings;
}

/**
 * Generates a Markdown Table of Contents from a list of headings or markdown string.
 */
export function generateToc(contentOrHeadings: string | TocItem[], maxDepth: number = 3, title: string = 'Table of Contents'): string {
  const headings = typeof contentOrHeadings === 'string'
    ? extractHeadings(contentOrHeadings, maxDepth)
    : contentOrHeadings.filter(h => h.level <= maxDepth);

  if (headings.length === 0) {
    return '';
  }

  let toc = `## ${title}\n\n`;
  const baseLevel = Math.min(...headings.map(h => h.level));

  for (const heading of headings) {
    const indent = '  '.repeat(Math.max(0, heading.level - baseLevel));
    toc += `${indent}- [${heading.text}](#${heading.anchor})\n`;
  }

  return toc + '\n';
}

/**
 * Simple SVG Diagram Generator (e.g. sequence, box-and-arrow, or flowchart markup)
 */
export function renderAsciiOrBoxSvg(type: string, source: string): string {
  const lines = source.trim().split(/\r?\n/);
  const maxLineLen = Math.max(...lines.map(l => l.length), 10);
  const width = Math.max(300, maxLineLen * 10 + 40);
  const height = Math.max(120, lines.length * 24 + 40);

  const escapedLines = lines.map((line, idx) => {
    const escaped = line
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;');
    return `<text x="20" y="${35 + idx * 22}" font-family="monospace, monospace" font-size="14" fill="#2d3748">${escaped}</text>`;
  }).join('\n    ');

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" width="${width}" height="${height}" class="storyforge-diagram storyforge-${type}">
  <defs>
    <style>
      .bg { fill: #f8fafc; stroke: #cbd5e1; stroke-width: 1.5; rx: 6px; }
      .title { font-family: system-ui, -apple-system, sans-serif; font-size: 12px; font-weight: 600; fill: #64748b; }
    </style>
  </defs>
  <rect width="100%" height="100%" class="bg"/>
  <text x="20" y="20" class="title">${type.toUpperCase()} DIAGRAM</text>
  <g>
    ${escapedLines}
  </g>
</svg>`;
}

/**
 * Replaces diagram code blocks with SVG diagrams.
 * Supports ```diagram, ```svg-diagram, ```mermaid, etc.
 */
export async function processDiagrams(
  markdown: string,
  renderer: (type: string, source: string) => Promise<string> | string = renderAsciiOrBoxSvg
): Promise<string> {
  const diagramRegex = /```(diagram|svg-diagram|boxart|flowchart|sequence|mermaid)\s*([\s\S]*?)```/g;
  
  const matches: Array<{ full: string; type: string; code: string; index: number }> = [];
  let match;
  while ((match = diagramRegex.exec(markdown)) !== null) {
    matches.push({
      full: match[0],
      type: match[1],
      code: match[2],
      index: match.index,
    });
  }

  if (matches.length === 0) return markdown;

  let result = markdown;
  for (const m of matches) {
    const svg = await renderer(m.type, m.code);
    result = result.replace(m.full, svg);
  }

  return result;
}

export async function preprocessMarkdown(
  markdown: string,
  options: {
    normalizeCodeFences?: boolean;
    generateToc?: boolean;
    tocTitle?: string;
    tocMaxDepth?: number;
    generateSvgDiagrams?: boolean;
    diagramRenderer?: (type: string, source: string) => Promise<string> | string;
  } = {}
): Promise<string> {
  let content = markdown;

  if (options.normalizeCodeFences !== false) {
    content = normalizeCodeFences(content);
  }

  if (options.generateSvgDiagrams) {
    content = await processDiagrams(content, options.diagramRenderer || renderAsciiOrBoxSvg);
  }

  if (options.generateToc) {
    const toc = generateToc(content, options.tocMaxDepth || 3, options.tocTitle || 'Table of Contents');
    if (toc) {
      // If content has a title heading, insert TOC right after first heading, otherwise prepend
      const firstHeadingMatch = content.match(/^(#\s+[^\r\n]+(?:\r?\n|$))/);
      if (firstHeadingMatch) {
        content = content.replace(firstHeadingMatch[0], `${firstHeadingMatch[0]}\n${toc}\n`);
      } else {
        content = `${toc}\n${content}`;
      }
    }
  }

  return content;
}
