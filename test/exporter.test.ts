import { describe, it, expect, beforeEach } from 'vitest';
import { BookExporter } from '../src/exporter/index.js';
import { BookManifest } from '../src/types.js';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

describe('Book Exporter', () => {
  const fixturesDir = path.join(__dirname, 'fixtures');
  const tempOutputDir = path.join(__dirname, '..', '.test-output');

  const manifest: BookManifest = {
    metadata: {
      title: 'Test Book',
      author: 'Test Author',
      version: '1.0.0',
      language: 'en',
    },
    chapters: [
      { id: 'ch01', title: 'Introduction', file: 'chapters/ch01.md' },
      { id: 'ch02', title: 'Getting Started', file: 'chapters/ch02.md' },
    ],
  };

  beforeEach(() => {
    if (fs.existsSync(tempOutputDir)) {
      fs.rmSync(tempOutputDir, { recursive: true, force: true });
    }
    fs.mkdirSync(tempOutputDir, { recursive: true });
  });

  describe('exportLeanpub', () => {
    it('should create Leanpub manuscript structure', async () => {
      const exporter = new BookExporter(manifest, fixturesDir);
      const result = await exporter.exportLeanpub(tempOutputDir);

      expect(result.format).toBe('leanpub');
      expect(result.files.length).toBeGreaterThan(0);

      const manuscriptDir = path.join(tempOutputDir, 'manuscript');
      expect(fs.existsSync(manuscriptDir)).toBe(true);
      expect(fs.existsSync(path.join(manuscriptDir, 'Book.txt'))).toBe(true);
      expect(fs.existsSync(path.join(manuscriptDir, 'Sample.txt'))).toBe(true);
    });

    it('should include preprocessed chapters', async () => {
      const exporter = new BookExporter(manifest, fixturesDir);
      await exporter.exportLeanpub(tempOutputDir, { preprocess: true });

      const ch01Path = path.join(tempOutputDir, 'manuscript', 'chapters', 'ch01.md');
      if (fs.existsSync(ch01Path)) {
        const content = fs.readFileSync(ch01Path, 'utf-8');
        // Check that code fences were normalized
        expect(content).toMatch(/```python|```javascript/);
      }
    });
  });

  describe('exportEpubStructure', () => {
    it('should create EPUB structure files', async () => {
      const exporter = new BookExporter(manifest, fixturesDir);
      const result = await exporter.exportEpubStructure(tempOutputDir);

      expect(result.format).toBe('epub');
      expect(fs.existsSync(path.join(tempOutputDir, 'epub', 'mimetype'))).toBe(true);
      expect(fs.existsSync(path.join(tempOutputDir, 'epub', 'META-INF', 'container.xml'))).toBe(true);
      expect(fs.existsSync(path.join(tempOutputDir, 'epub', 'OEBPS', 'content.opf'))).toBe(true);
    });
  });

  describe('exportPdfBundle', () => {
    it('should create combined PDF markdown bundle', async () => {
      const exporter = new BookExporter(manifest, fixturesDir);
      const result = await exporter.exportPdfBundle(tempOutputDir);

      expect(result.format).toBe('pdf');
      const bundlePath = path.join(tempOutputDir, 'pdf', 'book.md');
      expect(fs.existsSync(bundlePath)).toBe(true);

      const content = fs.readFileSync(bundlePath, 'utf-8');
      expect(content).toContain('# Test Book');
      expect(content).toContain('Introduction');
      expect(content).toContain('Getting Started');
    });
  });

  describe('export (all formats)', () => {
    it('should export all formats when format=all', async () => {
      const exporter = new BookExporter(manifest, fixturesDir);
      const results = await exporter.export({
        outputDir: tempOutputDir,
        format: 'all',
        clean: false,
      });

      expect(results.leanpub).toBeDefined();
      expect(results.epub).toBeDefined();
      expect(results.pdf).toBeDefined();
    });
  });
});