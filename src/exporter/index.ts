import fs from 'node:fs';
import path from 'node:path';
import { BookManifest, ExportOptions } from '../types.js';
import { preprocessMarkdown } from '../preprocessor/index.js';
import { serializeBookTxt } from '../manifest/index.js';

export interface ExportResult {
  format: string;
  files: string[];
  outputDir: string;
}

export class BookExporter {
  constructor(private manifest: BookManifest, private baseDir: string = '.') {}

  /**
   * Package as a standard Leanpub manuscript folder
   */
  async exportLeanpub(targetDir: string, options: { preprocess?: boolean } = {}): Promise<ExportResult> {
    const manuscriptDir = path.join(targetDir, 'manuscript');
    if (!fs.existsSync(manuscriptDir)) {
      fs.mkdirSync(manuscriptDir, { recursive: true });
    }

    const createdFiles: string[] = [];

    // 1. Process and write chapters
    for (const chapter of this.manifest.chapters) {
      const srcPath = path.resolve(this.baseDir, chapter.file);
      const destPath = path.join(manuscriptDir, chapter.file);
      const destFileDir = path.dirname(destPath);
      if (!fs.existsSync(destFileDir)) {
        fs.mkdirSync(destFileDir, { recursive: true });
      }

      let content = '';
      if (fs.existsSync(srcPath)) {
        content = fs.readFileSync(srcPath, 'utf-8');
      } else {
        content = `# ${chapter.title}\n\nContent coming soon.\n`;
      }

      if (options.preprocess !== false) {
        content = await preprocessMarkdown(content, {
          normalizeCodeFences: true,
          generateSvgDiagrams: true,
        });
      }

      fs.writeFileSync(destPath, content, 'utf-8');
      createdFiles.push(destPath);
    }

    // 2. Write Book.txt
    const bookTxtContent = serializeBookTxt(this.manifest.chapters);
    const bookTxtPath = path.join(manuscriptDir, 'Book.txt');
    fs.writeFileSync(bookTxtPath, bookTxtContent, 'utf-8');
    createdFiles.push(bookTxtPath);

    // 3. Write Sample.txt (first 1-2 chapters)
    const sampleChapters = this.manifest.chapters.slice(0, Math.min(2, this.manifest.chapters.length));
    const sampleTxtContent = serializeBookTxt(sampleChapters);
    const sampleTxtPath = path.join(manuscriptDir, 'Sample.txt');
    fs.writeFileSync(sampleTxtPath, sampleTxtContent, 'utf-8');
    createdFiles.push(sampleTxtPath);

    // 4. Copy assets/images if available
    const assetsSource = this.manifest.assetsDir ? path.resolve(this.baseDir, this.manifest.assetsDir) : path.resolve(this.baseDir, 'images');
    const assetsDest = path.join(manuscriptDir, 'images');
    if (fs.existsSync(assetsSource)) {
      if (!fs.existsSync(assetsDest)) {
        fs.mkdirSync(assetsDest, { recursive: true });
      }
      const files = fs.readdirSync(assetsSource);
      for (const file of files) {
        const sPath = path.join(assetsSource, file);
        const dPath = path.join(assetsDest, file);
        if (fs.statSync(sPath).isFile()) {
          fs.copyFileSync(sPath, dPath);
          createdFiles.push(dPath);
        }
      }
    }

    return {
      format: 'leanpub',
      files: createdFiles,
      outputDir: manuscriptDir,
    };
  }

  /**
   * Export as an EPUB package structure (OEBPS, content.opf, toc.ncx, HTML chapters)
   */
  async exportEpubStructure(targetDir: string): Promise<ExportResult> {
    const epubDir = path.join(targetDir, 'epub');
    const oebpsDir = path.join(epubDir, 'OEBPS');
    const metaInfDir = path.join(epubDir, 'META-INF');

    fs.mkdirSync(oebpsDir, { recursive: true });
    fs.mkdirSync(metaInfDir, { recursive: true });

    const createdFiles: string[] = [];

    // mimetype file
    const mimetypePath = path.join(epubDir, 'mimetype');
    fs.writeFileSync(mimetypePath, 'application/epub+zip', 'utf-8');
    createdFiles.push(mimetypePath);

    // container.xml
    const containerXml = `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`;
    const containerPath = path.join(metaInfDir, 'container.xml');
    fs.writeFileSync(containerPath, containerXml, 'utf-8');
    createdFiles.push(containerPath);

    // Process chapters to XHTML
    const chapterManifestItems: string[] = [];
    const chapterSpineItems: string[] = [];
    const navPoints: string[] = [];

    for (let i = 0; i < this.manifest.chapters.length; i++) {
      const ch = this.manifest.chapters[i];
      const chId = `ch_${ch.id.replace(/[^a-zA-Z0-9_]/g, '_')}`;
      const chFileName = `${ch.id}.xhtml`;
      const chPath = path.join(oebpsDir, chFileName);

      const srcPath = path.resolve(this.baseDir, ch.file);
      let content = fs.existsSync(srcPath) ? fs.readFileSync(srcPath, 'utf-8') : `# ${ch.title}`;
      content = await preprocessMarkdown(content, { normalizeCodeFences: true, generateSvgDiagrams: true });

      // Convert simple markdown headings & paragraphs to basic XHTML
      const htmlBody = content
        .replace(/^# (.*$)/gim, '<h1>$1</h1>')
        .replace(/^## (.*$)/gim, '<h2>$1</h2>')
        .replace(/^### (.*$)/gim, '<h3>$1</h3>')
        .replace(/\n\n([^<].*?)\n\n/gs, '<p>$1</p>');

      const xhtmlContent = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" lang="${this.manifest.metadata.language || 'en'}">
<head>
  <title>${ch.title}</title>
  <meta charset="utf-8" />
  <link rel="stylesheet" type="text/css" href="stylesheet.css" />
</head>
<body>
  ${htmlBody}
</body>
</html>`;

      fs.writeFileSync(chPath, xhtmlContent, 'utf-8');
      createdFiles.push(chPath);

      chapterManifestItems.push(`<item id="${chId}" href="${chFileName}" media-type="application/xhtml+xml"/>`);
      chapterSpineItems.push(`<itemref idref="${chId}"/>`);
      navPoints.push(`
    <navPoint id="nav_${chId}" playOrder="${i + 1}">
      <navLabel><text>${ch.title}</text></navLabel>
      <content src="${chFileName}"/>
    </navPoint>`);
    }

    // Stylesheet
    const cssPath = path.join(oebpsDir, 'stylesheet.css');
    const cssContent = `
body { font-family: Georgia, serif; line-height: 1.6; margin: 5%; }
h1, h2, h3 { font-family: system-ui, -apple-system, sans-serif; color: #1e293b; }
pre, code { font-family: monospace; background: #f1f5f9; padding: 2px 4px; border-radius: 4px; }
`;
    fs.writeFileSync(cssPath, cssContent.trim(), 'utf-8');
    createdFiles.push(cssPath);

    // content.opf
    const contentOpf = `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" unique-identifier="BookID" version="2.0">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:opf="http://www.idpf.org/2007/opf">
    <dc:title>${this.manifest.metadata.title}</dc:title>
    <dc:creator>${Array.isArray(this.manifest.metadata.author) ? this.manifest.metadata.author.join(', ') : this.manifest.metadata.author}</dc:creator>
    <dc:language>${this.manifest.metadata.language || 'en'}</dc:language>
    <dc:identifier id="BookID">${this.manifest.metadata.isbn || 'urn:uuid:' + this.manifest.metadata.title}</dc:identifier>
  </metadata>
  <manifest>
    <item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>
    <item id="css" href="stylesheet.css" media-type="text/css"/>
    ${chapterManifestItems.join('\n    ')}
  </manifest>
  <spine toc="ncx">
    ${chapterSpineItems.join('\n    ')}
  </spine>
</package>`;
    const opfPath = path.join(oebpsDir, 'content.opf');
    fs.writeFileSync(opfPath, contentOpf, 'utf-8');
    createdFiles.push(opfPath);

    // toc.ncx
    const tocNcx = `<?xml version="1.0" encoding="UTF-8"?>
<ncx xmlns="http://www.idpf.org/2007/ncx/" version="2005-1">
  <head>
    <meta name="dtb:uid" content="${this.manifest.metadata.isbn || this.manifest.metadata.title}"/>
  </head>
  <docTitle>
    <text>${this.manifest.metadata.title}</text>
  </docTitle>
  <navMap>
    ${navPoints.join('\n')}
  </navMap>
</ncx>`;
    const ncxPath = path.join(oebpsDir, 'toc.ncx');
    fs.writeFileSync(ncxPath, tocNcx, 'utf-8');
    createdFiles.push(ncxPath);

    return {
      format: 'epub',
      files: createdFiles,
      outputDir: epubDir,
    };
  }

  /**
   * Export single unified markdown / HTML bundle for PDF rendering
   */
  async exportPdfBundle(targetDir: string): Promise<ExportResult> {
    const pdfDir = path.join(targetDir, 'pdf');
    fs.mkdirSync(pdfDir, { recursive: true });

    let combinedMarkdown = `# ${this.manifest.metadata.title}\n\n`;
    if (this.manifest.metadata.subtitle) {
      combinedMarkdown += `*${this.manifest.metadata.subtitle}*\n\n`;
    }
    const author = Array.isArray(this.manifest.metadata.author)
      ? this.manifest.metadata.author.join(', ')
      : this.manifest.metadata.author;
    combinedMarkdown += `**Author:** ${author}\n\n---\n\n`;

    for (const ch of this.manifest.chapters) {
      const srcPath = path.resolve(this.baseDir, ch.file);
      let content = fs.existsSync(srcPath) ? fs.readFileSync(srcPath, 'utf-8') : `# ${ch.title}\n`;
      content = await preprocessMarkdown(content, { normalizeCodeFences: true, generateSvgDiagrams: true });
      combinedMarkdown += `${content}\n\n<div style="page-break-after: always;"></div>\n\n`;
    }

    const bundlePath = path.join(pdfDir, 'book.md');
    fs.writeFileSync(bundlePath, combinedMarkdown, 'utf-8');

    return {
      format: 'pdf',
      files: [bundlePath],
      outputDir: pdfDir,
    };
  }

  /**
   * Run full export
   */
  async export(options: ExportOptions): Promise<Record<string, ExportResult>> {
    const results: Record<string, ExportResult> = {};
    const baseOut = path.resolve(options.outputDir);

    if (options.clean && fs.existsSync(baseOut)) {
      fs.rmSync(baseOut, { recursive: true, force: true });
    }
    fs.mkdirSync(baseOut, { recursive: true });

    if (options.format === 'leanpub' || options.format === 'all') {
      results.leanpub = await this.exportLeanpub(baseOut);
    }
    if (options.format === 'epub' || options.format === 'all') {
      results.epub = await this.exportEpubStructure(baseOut);
    }
    if (options.format === 'pdf' || options.format === 'all') {
      results.pdf = await this.exportPdfBundle(baseOut);
    }

    return results;
  }
}
