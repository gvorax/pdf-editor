import { Injectable, signal } from '@angular/core';
import { PageAnnotations, AnnotationSession } from '../models';

const SOURCE_KEYS = new Set(['src', 'source']);
const SAFE_SOURCE = /^(data:|blob:)/i;

function isSafeSource(value: unknown): boolean {
  if (value === undefined || value === null || value === '') return true;
  return typeof value === 'string' && SAFE_SOURCE.test(value.trim());
}

/** Rejects Fabric JSON that would make the canvas load a resource from a remote URL. */
export function assertNoExternalSources(node: unknown): void {
  if (Array.isArray(node)) {
    node.forEach(assertNoExternalSources);
    return;
  }
  if (node === null || typeof node !== 'object') return;
  for (const [key, value] of Object.entries(node)) {
    // Non-string values (e.g. ["https://..."]) are rejected too: the browser
    // would stringify them into a URL when fabric assigns img.src.
    if (SOURCE_KEYS.has(key) && !isSafeSource(value)) {
      throw new Error('Annotation session references an external resource');
    }
    assertNoExternalSources(value);
  }
}

@Injectable({ providedIn: 'root' })
export class AnnotationService {
  private readonly store = new Map<number, string>(); // pageIndex → Fabric JSON
  readonly isDirty = signal(false);

  savePageJson(pageIndex: number, json: string): void {
    this.store.set(pageIndex, json);
    this.isDirty.set(true);
  }

  getPageJson(pageIndex: number): string | null {
    return this.store.get(pageIndex) ?? null;
  }

  exportSession(): AnnotationSession {
    const pages: PageAnnotations[] = [];
    this.store.forEach((fabricJson, pageIndex) => {
      pages.push({ pageIndex, fabricJson });
    });
    return { pages, createdAt: Date.now() };
  }

  /**
   * Imports a previously exported session. The input is treated as untrusted:
   * throws if it is malformed or references external resources (e.g. an image
   * or pattern `src` pointing to a remote URL).
   */
  importSession(session: AnnotationSession): void {
    if (!session || !Array.isArray(session.pages)) {
      throw new Error('Invalid annotation session');
    }
    const validated = new Map<number, string>();
    for (const p of session.pages) {
      if (!Number.isInteger(p?.pageIndex) || p.pageIndex < 0 || typeof p.fabricJson !== 'string') {
        throw new Error('Invalid annotation page entry');
      }
      assertNoExternalSources(JSON.parse(p.fabricJson) as unknown);
      validated.set(p.pageIndex, p.fabricJson);
    }
    this.store.clear();
    validated.forEach((json, pageIndex) => this.store.set(pageIndex, json));
    this.isDirty.set(false);
  }

  clearPage(pageIndex: number): void {
    this.store.delete(pageIndex);
    this.isDirty.set(true);
  }

  clearAll(): void {
    this.store.clear();
    this.isDirty.set(false);
  }

  hasAnnotations(): boolean {
    return this.store.size > 0;
  }
}
