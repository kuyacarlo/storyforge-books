import { describe, it, expect } from 'vitest';
import {
  normalizeCodeFences,
  extractHeadings,
  generateToc,
  preprocessMarkdown,
  slugify,
  renderAsciiOrBoxSvg,
} from '../src/preprocessor/index.js';

describe('Markdown Preprocessor', () => {
  describe('normalizeCodeFences', () => {
    it('should normalize code fences to triple backticks', () => {
      const input = '~~~python\nprint("hello")\n~~~';
      const output = normalizeCodeFences(input);
      expect(output).toContain('```python');
    });

    it('should map language aliases to full names', () => {
      expect(normalizeCodeFences('```py\nx\n```')).toContain('```python');
      expect(normalizeCodeFences('```ts\nx\n```')).toContain('```typescript');
      expect(normalizeCodeFences('```sh\nx\n```')).toContain('```bash');
    });

    it('should trim trailing spaces', () => {
      const input = '```js   \ncode   \n```   ';
      const output = normalizeCodeFences(input);
      expect(output).not.toMatch(/   $/m);
    });
  });

  describe('extractHeadings', () => {
    it('should extract headings up to max depth', () => {
      const md = '# Title\n## Sub\n### Deep\n#### Too Deep';
      const headings = extractHeadings(md, 3);
      expect(headings).toHaveLength(3);
      expect(headings[2].text).toBe('Deep');
    });

    it('should skip headings inside code blocks', () => {
      const md = '# Title\n```\n# Not a heading\n```\n## Sub';
      const headings = extractHeadings(md);
      expect(headings).toHaveLength(2);
    });

    it('should generate anchors from heading text', () => {
      const md = '# Hello World';
      const headings = extractHeadings(md);
      expect(headings[0].anchor).toBe('hello-world');
    });
  });

  describe('slugify', () => {
    it('should convert text to URL-friendly slug', () => {
      expect(slugify('Hello World')).toBe('hello-world');
      expect(slugify('Test  Multiple   Spaces')).toBe('test-multiple-spaces');
      expect(slugify('Special!@#Chars')).toBe('specialchars');
    });
  });

  describe('generateToc', () => {
    it('should generate TOC from headings', () => {
      const headings = [
        { level: 1, text: 'Introduction', anchor: 'introduction' },
        { level: 2, text: 'Setup', anchor: 'setup' },
      ];
      const toc = generateToc(headings);
      expect(toc).toContain('## Table of Contents');
      expect(toc).toContain('[Introduction](#introduction)');
      expect(toc).toContain('[Setup](#setup)');
    });

    it('should filter by max depth', () => {
      const headings = [
        { level: 1, text: 'H1', anchor: 'h1' },
        { level: 2, text: 'H2', anchor: 'h2' },
        { level: 3, text: 'H3', anchor: 'h3' },
      ];
      const toc = generateToc(headings, 2);
      expect(toc).not.toContain('[H3](#h3)');
    });
  });

  describe('preprocessMarkdown', () => {
    it('should normalize code fences by default', async () => {
      const input = '~~~js\nconst x = 1\n~~~';
      const output = await preprocessMarkdown(input);
      expect(output).toContain('```javascript');
    });

    it('should generate TOC when enabled', async () => {
      const input = '# Title\n## Section';
      const output = await preprocessMarkdown(input, { generateToc: true });
      expect(output).toContain('## Table of Contents');
    });

    it('should process diagrams when enabled', async () => {
      const input = '```diagram\nA -> B\n```';
      const output = await preprocessMarkdown(input, { generateSvgDiagrams: true });
      expect(output).toContain('<svg');
    });
  });

  describe('renderAsciiOrBoxSvg', () => {
    it('should render simple ASCII as SVG', () => {
      const svg = renderAsciiOrBoxSvg('diagram', 'A -> B');
      expect(svg).toContain('<svg');
      expect(svg).toContain('DIAGRAM');
      expect(svg).toContain('A -&gt; B');
    });
  });
});