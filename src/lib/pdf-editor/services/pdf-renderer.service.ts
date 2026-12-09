import { Injectable, signal, inject } from '@angular/core';
import { DOCUMENT } from '@angular/common';
import type { PDFDocumentProxy, PDFPageProxy, PDFWorker } from 'pdfjs-dist';
import { PDFJS_WORKER_URL, PDFJS_WASM_URL } from '../tokens';

const ALLOWED_URL_PROTOCOLS = new Set(['http:', 'https:', 'blob:', 'data:']);

/** Thrown internally when a newer load or destroy() supersedes the current one. */
class LoadSupersededError extends Error {}

@Injectable({ providedIn: 'root' })
export class PdfRendererService {
  private readonly workerUrl = inject(PDFJS_WORKER_URL);
  private readonly wasmUrl = inject(PDFJS_WASM_URL);
  private readonly document = inject(DOCUMENT);
  private pdfDoc: PDFDocumentProxy | null = null;
  private pdfWorker: PDFWorker | null = null;
  // pdfjs does not terminate a Worker passed in as `port`, so we own it.
  private workerPort: Worker | null = null;
  // Incremented on every load/destroy so a slower, older load can't win a race.
  private loadSeq = 0;

  readonly pageCount = signal(0);
  readonly isLoading = signal(false);
  readonly error = signal<string | null>(null);

  async loadFromFile(file: File): Promise<void> {
    await this._run(async check => {
      const buffer = await file.arrayBuffer();
      check();
      await this._load(buffer, check);
    });
  }

  async loadFromUrl(url: string): Promise<void> {
    await this._run(async check => {
      const resolved = new URL(url, this.document.baseURI);
      if (!ALLOWED_URL_PROTOCOLS.has(resolved.protocol)) {
        throw new Error(`Unsupported URL protocol: ${resolved.protocol}`);
      }
      const resp = await fetch(resolved.href);
      check();
      if (!resp.ok) {
        throw new Error(`Failed to load PDF (HTTP ${resp.status})`);
      }
      const buffer = await resp.arrayBuffer();
      check();
      await this._load(buffer, check);
    });
  }

  async loadFromArrayBuffer(buffer: ArrayBuffer): Promise<void> {
    await this._run(check => this._load(buffer, check));
  }

  private async _run(task: (check: () => void) => Promise<void>): Promise<void> {
    const seq = ++this.loadSeq;
    const isCurrent = (): boolean => seq === this.loadSeq;
    const check = (): void => {
      if (!isCurrent()) throw new LoadSupersededError();
    };

    this.isLoading.set(true);
    this.error.set(null);
    try {
      await task(check);
    } catch (e) {
      // A superseded load is a silent cancel: it must not touch shared state.
      if (isCurrent() && !(e instanceof LoadSupersededError)) {
        this.error.set(e instanceof Error ? e.message : String(e));
      }
    } finally {
      if (isCurrent()) this.isLoading.set(false);
    }
  }

  private async _load(buffer: ArrayBuffer, check: () => void): Promise<void> {
    await this._release();
    check();

    // Dynamic import — prevents Vite from bundling pdfjs-dist during optimization
    const pdfjsLib = await import('pdfjs-dist');
    check();

    const port = new Worker(this.workerUrl, { type: 'module' });
    const worker = pdfjsLib.PDFWorker.create({ port });
    this.workerPort = port;
    this.pdfWorker = worker;

    const doc = await pdfjsLib.getDocument({
      data: buffer,
      worker,
      wasmUrl: this.wasmUrl,
      // Security hardening: never render XFA forms from untrusted PDFs.
      enableXfa: false,
    }).promise;

    try {
      check();
    } catch (e) {
      // Superseded while parsing — the newer load already released our worker.
      await doc.loadingTask.destroy();
      throw e;
    }
    this.pdfDoc = doc;
    this.pageCount.set(doc.numPages);
  }

  private async _release(): Promise<void> {
    const doc = this.pdfDoc;
    const worker = this.pdfWorker;
    const port = this.workerPort;
    this.pdfDoc = null;
    this.pdfWorker = null;
    this.workerPort = null;
    this.pageCount.set(0);
    try {
      if (doc) await doc.loadingTask.destroy();
    } finally {
      worker?.destroy();
      port?.terminate();
    }
  }

  async getPage(pageNumber: number): Promise<PDFPageProxy> {
    if (!this.pdfDoc) throw new Error('No PDF loaded');
    return this.pdfDoc.getPage(pageNumber);
  }

  async renderPage(
    pageNumber: number,
    canvas: HTMLCanvasElement,
    scale = 1,
  ): Promise<{ width: number; height: number }> {
    const page = await this.getPage(pageNumber);
    const viewport = page.getViewport({ scale });
    canvas.width = viewport.width;
    canvas.height = viewport.height;
    await page.render({ canvas, viewport }).promise;
    return { width: viewport.width, height: viewport.height };
  }

  getDocument(): PDFDocumentProxy | null {
    return this.pdfDoc;
  }

  async destroy(): Promise<void> {
    this.loadSeq++;
    this.isLoading.set(false);
    this.error.set(null);
    await this._release();
  }
}
