# storyforge-books

Markdown-to-Leanpub / technical book compiler engine in TypeScript/Node.

## Features

- **Manifest Parser**: Parse `Book.txt` or `storyforge.json` book definitions
- **Markdown Preprocessor**: Normalize code fences, generate SVG diagrams, create TOC
- **Exporters**: Leanpub manuscript, EPUB structure, PDF bundle

## Installation

```bash
pnpm install
```

## Usage

```typescript
import { loadBookManifest, BookExporter } from './src/index.js';

const manifest = loadBookManifest('./my-book');
const exporter = new BookExporter(manifest, './my-book');
await exporter.export({ outputDir: './dist', format: 'all' });
```

## CLI

```bash
pnpm build
node dist/index.js export --input ./my-book --output ./dist --format leanpub
```

## Development

```bash
pnpm install
pnpm test      # Run tests
pnpm build     # Build TypeScript
```

## License

MIT