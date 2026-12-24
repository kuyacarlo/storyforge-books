# storyforge-books

## Function List
- Technical book compiler (Leanpub/EPUB/PDF generation)
- Markdown-to-EPUB conversion with custom styling
- Chapter and section management with hierarchical outlines
- Citation and reference bibliography generation
- Template system for different book types (technical, narrative, mixed)
- Export to multiple formats (EPUB, PDF, Leanbook format)

## Tech Stack
- Language: TypeScript, Rust (for PDF generation)
- Framework: Leanpub CLI, pandoc, custom Rust binaries
- Build/Deploy: Node.js build pipeline, Rust compiler, CI/CD
- DB/Storage: local markdown files, bibliography database
- Other: .git repo, forgejo remote (kuyacarlo/storyforge-books), Leanpub integration, TypeScript toolchain

## Current Status
- State: prototype — candidate for more visible home than sorted/
- Last known working: EPUB export functional; PDF generation in progress
- Blockers: PDF layout engine finalization, template system completion
- Repo ownership: kuyacarlo

## Location
- sorted/projects/storyforge-books

## Dedup Candidate
- no — unique book compilation tool

## Merge Target
- none (standalone prototype)