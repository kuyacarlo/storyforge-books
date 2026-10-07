import { describe, it, expect } from 'vitest';
import { parseBookTxt, parseStoryforgeJson, serializeBookTxt, loadBookManifest } from '../src/manifest/index.js';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));

describe('Manifest Parser', () => {
  describe('parseBookTxt', () => {
    it('should parse simple Book.txt', () => {
      const content = `chapters/ch01.md
chapters/ch02.md
chapters/ch03.md`;
      const chapters = parseBookTxt(content, '.');
      expect(chapters).toHaveLength(3);
      expect(chapters[0].file).toBe('chapters/ch01.md');
      expect(chapters[0].title).toBe('Ch01');
    });

    it('should parse Book.txt with titles', () => {
      const content = `ch01.md # Introduction
ch02.md # Getting Started
ch03.md # Advanced Topics`;
      const chapters = parseBookTxt(content, '.');
      expect(chapters).toHaveLength(3);
      expect(chapters[0].title).toBe('Introduction');
      expect(chapters[1].title).toBe('Getting Started');
    });

    it('should parse Book.txt with parts', () => {
      const content = `Part: Introduction
ch01.md # Welcome
ch02.md # Setup

Part: Core Concepts
ch03.md # Basics
ch04.md # Advanced`;
      const chapters = parseBookTxt(content, '.');
      expect(chapters).toHaveLength(4);
      expect(chapters[0].part).toBe('Introduction');
      expect(chapters[2].part).toBe('Core Concepts');
    });

    it('should skip comments', () => {
      const content = `# This is a comment
ch01.md
# Another comment
ch02.md`;
      const chapters = parseBookTxt(content, '.');
      expect(chapters).toHaveLength(2);
    });
  });

  describe('parseStoryforgeJson', () => {
    it('should parse valid JSON manifest', () => {
      const json = JSON.stringify({
        metadata: {
          title: 'My Book',
          author: 'John Doe',
          version: '1.0.0',
        },
        chapters: [
          { file: 'ch01.md', title: 'Chapter 1' },
          { file: 'ch02.md', title: 'Chapter 2' },
        ],
      });
      const manifest = parseStoryforgeJson(json);
      expect(manifest.metadata.title).toBe('My Book');
      expect(manifest.metadata.author).toBe('John Doe');
      expect(manifest.chapters).toHaveLength(2);
      expect(manifest.chapters[0].title).toBe('Chapter 1');
    });

    it('should handle string chapter shorthand', () => {
      const json = JSON.stringify({
        metadata: { title: 'Test', author: 'Test' },
        chapters: ['ch01.md', 'ch02.md'],
      });
      const manifest = parseStoryforgeJson(json);
      expect(manifest.chapters).toHaveLength(2);
      expect(manifest.chapters[0].file).toBe('ch01.md');
    });

    it('should throw on missing title', () => {
      const json = JSON.stringify({ metadata: {}, chapters: [] });
      expect(() => parseStoryforgeJson(json)).toThrow('metadata.title is required');
    });

    it('should set defaults for missing fields', () => {
      const json = JSON.stringify({ metadata: { title: 'Test' } });
      const manifest = parseStoryforgeJson(json);
      expect(manifest.metadata.author).toBe('Unknown');
      expect(manifest.metadata.version).toBe('1.0.0');
      expect(manifest.metadata.language).toBe('en');
    });
  });

  describe('serializeBookTxt', () => {
    it('should serialize chapters to Book.txt format', () => {
      const chapters = [
        { id: 'ch01', title: 'Intro', file: 'ch01.md' },
        { id: 'ch02', title: 'Setup', file: 'ch02.md', part: 'Getting Started' },
      ];
      const output = serializeBookTxt(chapters);
      expect(output).toContain('ch01.md');
      expect(output).toContain('ch02.md');
      expect(output).toContain('Part: Getting Started');
    });
  });

  describe('loadBookManifest', () => {
    const fixturesDir = path.join(__dirname, 'fixtures');

    it('should load from storyforge.json', () => {
      const manifest = loadBookManifest(fixturesDir);
      expect(manifest.metadata.title).toBeDefined();
      expect(manifest.chapters).toBeDefined();
    });
  });
});