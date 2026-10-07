import fs from 'node:fs';
import path from 'node:path';
import YAML from 'yaml';
import { BookChapter, BookManifest, BookMetadata } from '../types.js';

export function parseBookTxt(content: string, baseDir: string = '.'): BookChapter[] {
  const lines = content.split(/\r?\n/);
  const chapters: BookChapter[] = [];
  let currentPart: string | undefined = undefined;

  for (let rawLine of lines) {
    let line = rawLine.trim();
    if (!line || line.startsWith('#')) {
      continue;
    }

    // Check for part header in Book.txt (e.g. "PART: Introduction" or "@Part: Introduction")
    if (/^(part|@part):\s*(.*)$/i.test(line)) {
      const match = line.match(/^(part|@part):\s*(.*)$/i);
      currentPart = match ? match[2].trim() : undefined;
      continue;
    }

    // Line might be a filename like "ch01.md" or with title "ch01.md # Chapter 1"
    let file = line;
    let title = '';
    const hashIndex = line.indexOf('#');
    if (hashIndex !== -1) {
      file = line.slice(0, hashIndex).trim();
      title = line.slice(hashIndex + 1).trim();
    }

    if (!file) continue;

    const id = path.basename(file, path.extname(file));
    if (!title) {
      // Try to read title from first heading in the file if file exists
      const filePath = path.resolve(baseDir, file);
      if (fs.existsSync(filePath)) {
        try {
          const fileContent = fs.readFileSync(filePath, 'utf-8');
          const headingMatch = fileContent.match(/^#\s+(.+)$/m);
          if (headingMatch) {
            title = headingMatch[1].trim();
          }
        } catch {
          // ignore error reading file
        }
      }
      if (!title) {
        // Fallback: title-case the id
        title = id.replace(/[-_]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
      }
    }

    chapters.push({
      id,
      title,
      file,
      part: currentPart,
    });
  }

  return chapters;
}

export function parseStoryforgeJson(jsonContent: string | object): BookManifest {
  const data = typeof jsonContent === 'string' ? JSON.parse(jsonContent) : jsonContent;
  
  if (!data.metadata || !data.metadata.title) {
    throw new Error('Manifest validation error: metadata.title is required');
  }

  const metadata: BookMetadata = {
    title: data.metadata.title,
    subtitle: data.metadata.subtitle,
    author: data.metadata.author || 'Unknown',
    description: data.metadata.description,
    version: data.metadata.version || '1.0.0',
    language: data.metadata.language || 'en',
    isbn: data.metadata.isbn,
    coverImage: data.metadata.coverImage,
    pubdate: data.metadata.pubdate,
    copyright: data.metadata.copyright,
    ...data.metadata,
  };

  const chapters: BookChapter[] = (data.chapters || []).map((ch: any, idx: number) => {
    if (typeof ch === 'string') {
      const id = path.basename(ch, path.extname(ch));
      return {
        id,
        title: id.replace(/[-_]/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase()),
        file: ch,
      };
    }
    return {
      id: ch.id || path.basename(ch.file || `chapter-${idx + 1}`, path.extname(ch.file || '')),
      title: ch.title || `Chapter ${idx + 1}`,
      file: ch.file,
      level: ch.level,
      part: ch.part,
      hidden: ch.hidden,
    };
  });

  return {
    metadata,
    chapters,
    assetsDir: data.assetsDir,
    outputDir: data.outputDir,
  };
}

export function loadBookManifest(projectDir: string): BookManifest {
  const jsonPath = path.join(projectDir, 'storyforge.json');
  const yamlPath = path.join(projectDir, 'storyforge.yaml');
  const ymlPath = path.join(projectDir, 'storyforge.yml');
  const bookTxtPath = path.join(projectDir, 'Book.txt');

  let manifest: Partial<BookManifest> = {};

  if (fs.existsSync(jsonPath)) {
    const raw = fs.readFileSync(jsonPath, 'utf-8');
    manifest = parseStoryforgeJson(raw);
  } else if (fs.existsSync(yamlPath) || fs.existsSync(ymlPath)) {
    const raw = fs.readFileSync(fs.existsSync(yamlPath) ? yamlPath : ymlPath, 'utf-8');
    const parsed = YAML.parse(raw);
    manifest = parseStoryforgeJson(parsed);
  }

  if (fs.existsSync(bookTxtPath)) {
    const bookTxtContent = fs.readFileSync(bookTxtPath, 'utf-8');
    const txtChapters = parseBookTxt(bookTxtContent, projectDir);
    if (!manifest.chapters || manifest.chapters.length === 0) {
      manifest.chapters = txtChapters;
    }
  }

  if (!manifest.metadata) {
    manifest.metadata = {
      title: path.basename(path.resolve(projectDir)),
      author: 'Unknown',
      version: '1.0.0',
    };
  }

  if (!manifest.chapters) {
    manifest.chapters = [];
  }

  return manifest as BookManifest;
}

export function serializeBookTxt(chapters: BookChapter[]): string {
  let output = '';
  let lastPart: string | undefined = undefined;

  for (const ch of chapters) {
    if (ch.part && ch.part !== lastPart) {
      output += `\n# Part: ${ch.part}\n`;
      lastPart = ch.part;
    }
    output += `${ch.file}\n`;
  }

  return output.trim() + '\n';
}
