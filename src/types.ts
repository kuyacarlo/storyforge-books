export interface BookChapter {
  id: string;
  title: string;
  file: string;
  level?: number;
  part?: string;
  hidden?: boolean;
}

export interface BookMetadata {
  title: string;
  subtitle?: string;
  author: string | string[];
  description?: string;
  version?: string;
  language?: string;
  isbn?: string;
  coverImage?: string;
  pubdate?: string;
  copyright?: string;
  [key: string]: unknown;
}

export interface BookManifest {
  metadata: BookMetadata;
  chapters: BookChapter[];
  assetsDir?: string;
  outputDir?: string;
}

export interface PreprocessorOptions {
  generateToc?: boolean;
  tocTitle?: string;
  tocMaxDepth?: number;
  normalizeCodeFences?: boolean;
  generateSvgDiagrams?: boolean;
  diagramRenderer?: (type: string, source: string) => Promise<string> | string;
}

export interface ExportOptions {
  outputDir: string;
  format: 'leanpub' | 'epub' | 'pdf' | 'all';
  includeAssets?: boolean;
  clean?: boolean;
}
