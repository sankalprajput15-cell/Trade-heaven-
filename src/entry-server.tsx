import React from 'react';
import { Writable } from 'node:stream';
import { renderToPipeableStream } from 'react-dom/server';
import * as HelmetAsync from 'react-helmet-async';
import App from './App';

const HelmetProvider =
  (HelmetAsync as any).HelmetProvider ||
  (HelmetAsync as any).default?.HelmetProvider;

export interface SsrRenderResult {
  html: string;
  helmet: {
    htmlAttributes?: { toString(): string };
    title?: { toString(): string };
    meta?: { toString(): string };
    link?: { toString(): string };
    script?: { toString(): string };
  };
}

export function render(url: string): Promise<SsrRenderResult> {
  return new Promise((resolve, reject) => {
    const helmetContext: { helmet?: SsrRenderResult['helmet'] } = {};
    const chunks: Buffer[] = [];
    let settled = false;

    const timeout = setTimeout(() => {
      if (!settled) {
        settled = true;
        reject(new Error(`SSR prerender timed out after 15000ms for route: ${url}`));
      }
    }, 15000);

    const writable = new Writable({
      write(chunk, _encoding, callback) {
        chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(String(chunk), 'utf-8'));
        callback();
      },
    });

    writable.on('finish', () => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      resolve({
        html: Buffer.concat(chunks).toString('utf-8'),
        helmet: helmetContext.helmet || {},
      });
    });

    writable.on('error', (err) => {
      if (settled) return;
      settled = true;
      clearTimeout(timeout);
      reject(err);
    });

    const appElement = HelmetProvider ? (
      <HelmetProvider context={helmetContext}>
        <App initialPath={url} />
      </HelmetProvider>
    ) : (
      <App initialPath={url} />
    );

    const { pipe } = renderToPipeableStream(appElement, {
      onAllReady() {
        pipe(writable);
      },
      onShellError(err) {
        if (settled) return;
        settled = true;
        clearTimeout(timeout);
        reject(err);
      },
      onError(err) {
        console.error(`[SSR Render Warning] ${url}:`, err);
      },
    });
  });
}
