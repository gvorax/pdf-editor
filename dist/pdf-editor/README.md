# @gvorax/pdf-editor — Angular PDF Viewer & Annotation Editor

**`@gvorax/pdf-editor` is an Angular component that lets users open, view and annotate PDF files in the browser** — freehand pen, highlighter, text boxes, rectangles, circles, arrows, lines and an eraser — with undo/redo, zoom, page navigation and export to a new PDF. It is a standalone component built on [PDF.js](https://mozilla.github.io/pdf.js/) (rendering), [Fabric.js](https://fabricjs.com/) (drawing) and [pdf-lib](https://pdf-lib.js.org/) (export), and works with **Angular 17, 18, 19, 20 and 21**.

[![npm version](https://img.shields.io/npm/v/@gvorax/pdf-editor)](https://www.npmjs.com/package/@gvorax/pdf-editor)
[![npm downloads](https://img.shields.io/npm/dm/@gvorax/pdf-editor)](https://www.npmjs.com/package/@gvorax/pdf-editor)
[![license](https://img.shields.io/npm/l/@gvorax/pdf-editor)](https://www.npmjs.com/package/@gvorax/pdf-editor)
![Angular](https://img.shields.io/badge/Angular-17%E2%80%9321-dd0031)

**Live demo:** https://gvorax.github.io/pdf-editor/

```html
<pdf-editor [src]="pdfUrl" style="display:block;height:100vh" />
```

---

## Contents

- [Features](#features)
- [Compatibility](#compatibility)
- [Installation](#installation)
- [Quick start](#quick-start)
- [Loading a PDF](#loading-a-pdf)
- [Configuration](#configuration)
- [Annotation tools](#annotation-tools)
- [Theming](#theming)
- [Exporting the annotated PDF](#exporting-the-annotated-pdf)
- [Saving and restoring annotations](#saving-and-restoring-annotations)
- [Keyboard shortcuts](#keyboard-shortcuts)
- [Custom worker / WASM location](#custom-worker--wasm-location)
- [Server-side rendering (SSR)](#server-side-rendering-ssr)
- [Security](#security)
- [Limitations](#limitations)
- [FAQ / Troubleshooting](#faq--troubleshooting)
- [Migrating from 1.x to 2.0](#migrating-from-1x-to-20)
- [License](#license)

---

## Features

- 📄 **PDF viewer** — renders every page with PDF.js 6, including scanned documents (JBIG2 / JPEG 2000 via WASM decoders)
- ✏️ **Annotation tools** — pen, highlighter, text, rectangle, circle (ellipse), arrow, line, select, eraser
- ↩️ **Undo / redo** — toolbar buttons and `Ctrl+Z` / `Ctrl+Shift+Z` / `Ctrl+Y`
- 🔍 **Zoom & navigation** — zoom in/out/reset, previous/next page, jump to page
- 💾 **Export** — download the PDF with annotations burned in (`annotated.pdf`)
- 📥 **Drag & drop** — built-in drop zone and upload button when no document is loaded
- 🎨 **Theming** — light, dark, or fully custom via `--pfe-*` CSS variables
- 🧭 **Flexible toolbar** — top, bottom, left or right; choose which tools appear
- 🧩 **Standalone component** — no NgModule; signals-based state; tree-shakable
- ⚡ **Lazy loading** — `pdfjs-dist`, `fabric` and `pdf-lib` are loaded with dynamic `import()` only when needed

---

## Compatibility

| Dependency | Supported versions |
|---|---|
| Angular (`@angular/core`, `common`, `platform-browser`) | **17.0+** (builds verified on 17.3 and 21.2) |
| `pdfjs-dist` | **≥ 6.2.108** |
| `fabric` | **≥ 7.4.0** |
| `pdf-lib` | ≥ 1.0.0 |
| Browsers | Chrome 119+, Edge 119+, Firefox 121+, Safari 17.4+ (required by PDF.js 6) |

---

## Installation

**1. Install the package and its peer dependencies**

```bash
npm install @gvorax/pdf-editor pdfjs-dist fabric pdf-lib
```

**2. Copy the PDF.js worker and WASM decoders into your build** (`angular.json` → `projects.<app>.architect.build.options.assets`):

```json
"assets": [
  { "glob": "**/*", "input": "public" },
  { "glob": "pdf.worker.mjs", "input": "node_modules/pdfjs-dist/build/", "output": "/" },
  { "glob": "*.wasm", "input": "node_modules/pdfjs-dist/wasm/", "output": "/wasm/" }
]
```

> Keep your existing asset entries (`src/assets`, `public`, …) and add the last two. The WASM files decode JBIG2 / JPEG 2000 / CCITT images used by many scanners (Canon, Kyocera, Ricoh…). Without them such pages render blank.

**3. Use the component** — see [Quick start](#quick-start).

---

## Quick start

```typescript
import { Component } from '@angular/core';
import { PdfEditorComponent } from '@gvorax/pdf-editor';

@Component({
  selector: 'app-root',
  standalone: true,
  imports: [PdfEditorComponent],
  template: `<pdf-editor style="display:block;width:100%;height:100vh" />`,
})
export class AppComponent {}
```

With no `src`, the editor shows a drop zone — the user can drag a PDF in or click the upload button.

> The editor fills its host element, so give `<pdf-editor>` an explicit height (e.g. `100vh` or a flex container).

---

## Loading a PDF

The `[src]` input accepts a **URL**, a **`File`** or an **`ArrayBuffer`**:

```typescript
@Component({
  standalone: true,
  imports: [PdfEditorComponent],
  template: `<pdf-editor [src]="src" style="display:block;height:100vh" />`,
})
export class ViewerComponent {
  src: string | File | ArrayBuffer = '/assets/sample.pdf';

  onFileChosen(file: File) {
    this.src = file; // changing src reloads the document
  }
}
```

Or load imperatively through a template reference:

```typescript
import { Component, ViewChild } from '@angular/core';
import { PdfEditorComponent } from '@gvorax/pdf-editor';

@Component({
  standalone: true,
  imports: [PdfEditorComponent],
  template: `
    <button (click)="open()">Open contract</button>
    <pdf-editor #editor style="display:block;height:100vh" />
  `,
})
export class AppComponent {
  @ViewChild('editor') editor!: PdfEditorComponent;

  async open() {
    await this.editor.loadSrc('https://example.com/contract.pdf');
  }
}
```

Remote URLs are fetched with `fetch()`, so the server must allow your origin via CORS. Only `http:`, `https:`, `blob:` and `data:` URLs are accepted, and non-2xx responses are shown as errors.

---

## Configuration

Pass an `EditorConfig` object to `[config]`:

```typescript
import { EditorConfig, PdfEditorComponent, ToolType } from '@gvorax/pdf-editor';

config: EditorConfig = {
  theme: 'dark',
  toolbar: { position: 'left', showSave: true },
  defaultTool: ToolType.Highlighter,
  defaultColor: '#fdd835',
  pageGap: 24,
  zoom: { default: 1.25, min: 0.5, max: 3, step: 0.25 },
};
```

```html
<pdf-editor [config]="config" [src]="src" style="display:block;height:100vh" />
```

| Option | Type | Default | Description |
|---|---|---|---|
| `theme` | `'light' \| 'dark' \| 'custom'` | `'light'` | Color theme |
| `toolbar.position` | `'top' \| 'bottom' \| 'left' \| 'right'` | `'top'` | Toolbar placement |
| `toolbar.show` | `boolean` | `true` | Show / hide the toolbar |
| `toolbar.showSave` | `boolean` | `true` | Show / hide the Save button |
| `toolbar.tools` | `ToolType[]` | all tools | Which tools appear, in order |
| `defaultTool` | `ToolType` | `ToolType.Pen` | Active tool on start |
| `defaultColor` | `string` | `'#e53935'` | Initial drawing color |
| `colors` | `string[]` | 8 colors | Palette swatches |
| `zoom.default` | `number` | `1` | Initial zoom |
| `zoom.min` / `zoom.max` | `number` | `0.5` / `3` | Zoom bounds |
| `zoom.step` | `number` | `0.25` | Zoom increment |
| `pageGap` | `number` | `16` | Space between pages (px) |
| `cssVars` | `Record<string, string>` | `{}` | CSS custom properties to set on the host (keys must start with `--`) |

---

## Annotation tools

| Tool | `ToolType` | Value | What it does |
|---|---|---|---|
| Select | `ToolType.Select` | `'select'` | Select, move, resize annotations |
| Pen | `ToolType.Pen` | `'pen'` | Freehand drawing |
| Highlighter | `ToolType.Highlighter` | `'highlighter'` | Wide semi-transparent brush |
| Text | `ToolType.Text` | `'text'` | Click to add an editable text box |
| Rectangle | `ToolType.Rectangle` | `'rectangle'` | Drag to draw a rectangle |
| Circle | `ToolType.Circle` | `'circle'` | Drag to draw an ellipse |
| Arrow | `ToolType.Arrow` | `'arrow'` | Drag to draw an arrow |
| Line | `ToolType.Line` | `'line'` | Drag to draw a straight line |
| Eraser | `ToolType.Eraser` | `'eraser'` | Select an annotation, then click its red ✕ or press `Delete` |

Show only some tools:

```typescript
config: EditorConfig = {
  toolbar: { tools: [ToolType.Pen, ToolType.Highlighter, ToolType.Text, ToolType.Eraser] },
};
```

---

## Theming

```typescript
config: EditorConfig = { theme: 'dark' };
```

For a custom look, use `theme: 'custom'` and override CSS variables:

```typescript
config: EditorConfig = {
  theme: 'custom',
  cssVars: {
    '--pfe-bg': '#1a1a2e',
    '--pfe-toolbar-bg': '#16213e',
    '--pfe-accent': '#e94560',
    '--pfe-text': '#eaeaea',
    '--pfe-border': '#0f3460',
  },
};
```

The same variables can also be set from your own stylesheet on the `pdf-editor` element.

| Variable | Purpose |
|---|---|
| `--pfe-bg` | Editor background |
| `--pfe-toolbar-bg` | Toolbar background |
| `--pfe-toolbar-shadow` | Toolbar shadow |
| `--pfe-border` | Borders and dividers |
| `--pfe-accent` | Active / accent color |
| `--pfe-accent-hover` | Accent hover color |
| `--pfe-hover` | Button hover background |
| `--pfe-text` | Primary text |
| `--pfe-muted` | Secondary text |
| `--pfe-icon` | Icon color |
| `--pfe-font` | Font family |
| `--pfe-page-shadow` | Page shadow |
| `--pfe-page-radius` | Page corner radius |

---

## Exporting the annotated PDF

The toolbar **Save** button downloads `annotated.pdf`. To use your own button, hide the built-in one and call `save()`:

```typescript
@Component({
  standalone: true,
  imports: [PdfEditorComponent],
  template: `
    <pdf-editor #editor [config]="config" style="display:block;height:90vh" />
    <button (click)="editor.save()">Download PDF</button>
  `,
})
export class AppComponent {
  config: EditorConfig = { toolbar: { showSave: false } };
}
```

> Each exported page is a flattened image of the rendered page plus its annotations, at the current zoom level. Text in the exported file is **not** selectable or searchable. Zoom in before saving for a sharper result.

---

## Saving and restoring annotations

Annotations are kept in `AnnotationService` as Fabric.js JSON per page. You can persist them (e.g. to your backend) and restore them later:

```typescript
import { inject } from '@angular/core';
import { AnnotationService, AnnotationSession } from '@gvorax/pdf-editor';

export class ReviewComponent {
  private annotations = inject(AnnotationService);

  saveDraft(): AnnotationSession {
    return this.annotations.exportSession(); // { pages: [{ pageIndex, fabricJson }], createdAt }
  }

  restoreDraft(session: AnnotationSession) {
    // Call before the PDF is loaded so pages render with the restored annotations
    this.annotations.importSession(session);
  }
}
```

`importSession()` validates its input and **throws** if the session is malformed or references external resources (only `data:` / `blob:` image sources are allowed).

---

## Keyboard shortcuts

| Shortcut | Action |
|---|---|
| `Ctrl/⌘ + Z` | Undo |
| `Ctrl/⌘ + Shift + Z` | Redo |
| `Ctrl/⌘ + Y` | Redo |
| `Delete` / `Backspace` | Delete selected annotation (Select or Eraser tool) |

---

## Custom worker / WASM location

By default the worker is loaded from `<base href>pdf.worker.mjs` and WASM files from `<base href>wasm/`, so apps deployed under a sub-path (e.g. GitHub Pages) work out of the box. To serve them from elsewhere:

```typescript
import { ApplicationConfig } from '@angular/core';
import { PDFJS_WORKER_URL, PDFJS_WASM_URL } from '@gvorax/pdf-editor';

export const appConfig: ApplicationConfig = {
  providers: [
    { provide: PDFJS_WORKER_URL, useValue: '/assets/pdfjs/pdf.worker.mjs' },
    { provide: PDFJS_WASM_URL, useValue: '/assets/pdfjs/wasm/' },
  ],
};
```

The worker must be served from the same origin as the app.

---

## Server-side rendering (SSR)

The editor uses browser APIs (canvas, Web Workers, `document`), so render it only in the browser. With Angular 17+ the simplest option is `@defer`:

```html
@defer {
  <pdf-editor [src]="src" style="display:block;height:100vh" />
} @placeholder {
  <p>Loading editor…</p>
}
```

---

## Security

- Uses **PDF.js ≥ 6.2.108**, which fixes CVE-2026-16633 (arbitrary JavaScript execution from a malicious PDF), and **Fabric.js ≥ 7.4.0** (SVG export XSS fix).
- The library does not enable PDF.js scripting, disables XFA forms, and never inserts PDF content as HTML — pages are drawn on `<canvas>`.
- Don't bind `[src]` directly to untrusted input such as a query parameter.
- If you use a Content Security Policy, allow `worker-src 'self'`; the WASM decoders may also need `'wasm-unsafe-eval'` in `script-src`.
- Angular's own security fixes depend on the Angular version **your app** runs. Use the latest patch of your major (on 21.x: 21.2.20 or newer); Angular 17–19 no longer receive upstream patches.

---

## Limitations

- **One editor per application.** Services are `providedIn: 'root'`, so multiple `<pdf-editor>` instances share the same document and annotation state.
- **Exported PDFs are rasterized** (see [Exporting](#exporting-the-annotated-pdf)); the export filename is `annotated.pdf`.
- **Undo history** keeps the last 50 steps.
- **Toolbar tooltips are in Uzbek** (e.g. *Qalam* = Pen, *Matn* = Text, *PDF saqlash* = Save PDF). Icons are universal.

---

## FAQ / Troubleshooting

**How do I add a PDF annotation editor to an Angular app?**
Install `@gvorax/pdf-editor` with `pdfjs-dist`, `fabric` and `pdf-lib`, add the worker and WASM assets to `angular.json`, and place `<pdf-editor>` in a standalone component. See [Installation](#installation).

**Does it work with Angular 17, 18, 19, 20 and 21?**
Yes. Version 2.x supports Angular 17.0 and newer, standalone or NgModule apps (import the standalone component into your module's `imports`).

**Pages are blank or white.**
The WASM decoders are missing. Add the `*.wasm` asset entry from [Installation](#installation), or point `PDFJS_WASM_URL` to where they are served.

**Error loading `pdf.worker.mjs` (404) or "API version does not match Worker version".**
The worker asset is missing or comes from a different `pdfjs-dist` version. Copy `pdf.worker.mjs` from the **same** `node_modules/pdfjs-dist` you import, and rebuild.

**`Failed to fetch` / CORS error when loading a URL.**
The PDF server must send `Access-Control-Allow-Origin` for your domain, or load the file through your own backend and pass an `ArrayBuffer`.

**Can users edit the existing PDF text?**
No. This is an annotation editor: it draws on top of pages and exports a new PDF. It does not modify the original text or form fields.

**How is it different from ngx-extended-pdf-viewer?**
`@gvorax/pdf-editor` focuses on lightweight markup (draw, highlight, shapes, text) with a small API and full theming; it does not include PDF form filling, text search or printing.

---

## Migrating from 1.x to 2.0

2.0 is a security release with stricter peer dependencies:

1. Upgrade peers: `npm install pdfjs-dist@^6.2.108 fabric@^7.4.0`
2. Re-copy `pdf.worker.mjs` and the WASM files (they must match the installed `pdfjs-dist`).
3. `cssVars` now applies only CSS custom properties (keys starting with `--`).
4. `AnnotationService.importSession()` now throws on malformed sessions or external image sources.
5. URL loading accepts only `http:`, `https:`, `blob:`, `data:` and reports non-2xx responses as errors.

No template or component API changes are required.

---

## License

MIT © gvorax

**Keywords:** Angular PDF viewer, Angular PDF editor, Angular PDF annotation, PDF annotator component, draw on PDF, highlight PDF, add text to PDF, PDF markup, pdf.js Angular, Fabric.js PDF, standalone Angular component.
