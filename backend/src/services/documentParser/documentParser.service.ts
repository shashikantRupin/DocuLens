import { pathToFileURL } from 'url';
import * as cheerio from 'cheerio';
import mammoth from 'mammoth';
import { BadRequestError } from '../../utils/errors';

export interface ParsedPage {
  pageNumber: number;
  text: string;
  hasTable: boolean;
}

export interface ParsedDocument {
  pages: ParsedPage[];
  pageCount: number;
  fullText: string;
  hasTables: boolean;
}

interface PositionedTextItem {
  str: string;
  x: number;
  y: number;
  width: number;
  height: number;
}

interface LineCell {
  text: string;
  xStart: number;
  xEnd: number;
}

interface VisualLine {
  y: number;
  height: number;
  cells: LineCell[];
  fullText: string;
}

let pdfjsLoaded: Promise<typeof import('pdfjs-dist/legacy/build/pdf.mjs')> | null = null;

async function getPdfJs() {
  if (!pdfjsLoaded) {
    pdfjsLoaded = (async () => {
      const pdfjs = await import('pdfjs-dist/legacy/build/pdf.mjs');
      try {
        const workerPath = require.resolve('pdfjs-dist/legacy/build/pdf.worker.mjs');
        pdfjs.GlobalWorkerOptions.workerSrc = pathToFileURL(workerPath).href;
      } catch {
        // Fallback if worker resolution differs in bundled environments
      }
      return pdfjs;
    })();
  }
  return pdfjsLoaded;
}

function groupItemsIntoLines(items: PositionedTextItem[]): VisualLine[] {
  if (items.length === 0) return [];

  // Sort top-to-bottom (higher Y first in PDF space), then left-to-right
  const sorted = [...items].sort((a, b) => {
    if (Math.abs(b.y - a.y) > 3) {
      return b.y - a.y;
    }
    return a.x - b.x;
  });

  const rows: PositionedTextItem[][] = [];
  for (const item of sorted) {
    const lastRow = rows[rows.length - 1];
    if (!lastRow || Math.abs(lastRow[0].y - item.y) > 3.2) {
      rows.push([item]);
    } else {
      lastRow.push(item);
    }
  }

  return rows
    .map((rowItems) => {
      rowItems.sort((a, b) => a.x - b.x);
      const y = rowItems[0].y;
      const height = Math.max(...rowItems.map((i) => i.height || 10));

      const cells: LineCell[] = [];
      let currentCellText = '';
      let cellStart = rowItems[0].x;
      let prevEnd = rowItems[0].x;

      for (let i = 0; i < rowItems.length; i++) {
        const item = rowItems[i];
        const trimmed = item.str;
        if (!trimmed) continue;

        const gap = item.x - prevEnd;
        const avgCharW = item.width > 0 && trimmed.length > 0 ? item.width / trimmed.length : 5;
        const columnGapThreshold = Math.max(16, avgCharW * 3.2);

        if (currentCellText.length > 0 && gap > columnGapThreshold) {
          cells.push({
            text: currentCellText.trim(),
            xStart: cellStart,
            xEnd: prevEnd,
          });
          currentCellText = trimmed;
          cellStart = item.x;
        } else {
          if (currentCellText.length > 0 && gap > Math.max(1.5, avgCharW * 0.35)) {
            if (!currentCellText.endsWith(' ') && !trimmed.startsWith(' ')) {
              currentCellText += ' ';
            }
          }
          currentCellText += trimmed;
        }
        prevEnd = Math.max(prevEnd, item.x + (item.width || trimmed.length * 4));
      }

      if (currentCellText.trim().length > 0) {
        cells.push({
          text: currentCellText.trim(),
          xStart: cellStart,
          xEnd: prevEnd,
        });
      }

      const fullText = cells.map((c) => c.text).join(' ').replace(/\s+/g, ' ').trim();
      return { y, height, cells, fullText };
    })
    .filter((line) => line.fullText.length > 0);
}

function columnsAlign(a: VisualLine, b: VisualLine): boolean {
  if (a.cells.length < 2 || b.cells.length < 2) return false;
  if (Math.abs(a.cells.length - b.cells.length) > 1) return false;

  let matches = 0;
  for (const cellA of a.cells) {
    const matched = b.cells.some(
      (cellB) =>
        Math.abs(cellA.xStart - cellB.xStart) <= 28 ||
        (cellA.xStart <= cellB.xEnd + 10 && cellB.xStart <= cellA.xEnd + 10)
    );
    if (matched) matches++;
  }

  return matches >= Math.min(a.cells.length, b.cells.length) - 0;
}

function formatMarkdownTable(rows: string[][]): string {
  if (rows.length === 0) return '';
  const colCount = Math.max(...rows.map((r) => r.length));
  const normalizeRow = (r: string[]) => {
    const padded = [...r];
    while (padded.length < colCount) padded.push('');
    return `| ${padded.map((c) => c.replace(/\|/g, '\\|').trim()).join(' | ')} |`;
  };

  const header = normalizeRow(rows[0]);
  const separator = `| ${Array(colCount).fill('---').join(' | ')} |`;
  const body = rows.slice(1).map(normalizeRow);
  return [header, separator, ...body].join('\n');
}

function reconstructPageText(lines: VisualLine[]): { text: string; hasTable: boolean } {
  if (lines.length === 0) return { text: '', hasTable: false };

  const blocks: string[] = [];
  let hasTable = false;
  let i = 0;

  while (i < lines.length) {
    // Attempt to detect a multi-row table starting at line i
    if (lines[i].cells.length >= 2) {
      const tableLines: VisualLine[] = [lines[i]];
      let j = i + 1;
      while (j < lines.length) {
        const prev = tableLines[tableLines.length - 1];
        const curr = lines[j];
        const yGap = prev.y - curr.y;
        if (curr.cells.length >= 2 && yGap < Math.max(prev.height * 3.5, 42) && columnsAlign(tableLines[0], curr)) {
          tableLines.push(curr);
          j++;
        } else {
          break;
        }
      }

      if (tableLines.length >= 2) {
        hasTable = true;
        // Build unified column anchors from first/widest table row
        const anchorLine = tableLines.reduce((best, cur) =>
          cur.cells.length > best.cells.length ? cur : best
        );
        const anchors = anchorLine.cells.map((c) => c.xStart);

        const tableRows = tableLines.map((tl) => {
          const row = Array(anchors.length).fill('') as string[];
          for (const cell of tl.cells) {
            let bestIdx = 0;
            let bestDist = Infinity;
            for (let k = 0; k < anchors.length; k++) {
              const dist = Math.abs(cell.xStart - anchors[k]);
              if (dist < bestDist) {
                bestDist = dist;
                bestIdx = k;
              }
            }
            row[bestIdx] = row[bestIdx] ? `${row[bestIdx]} ${cell.text}` : cell.text;
          }
          return row;
        });

        blocks.push(formatMarkdownTable(tableRows));
        i = j;
        continue;
      }
    }

    // Regular text paragraph accumulation
    const paraLines: string[] = [lines[i].fullText];
    let j = i + 1;
    while (j < lines.length) {
      // Stop if next lines look like a table
      if (
        j + 1 < lines.length &&
        lines[j].cells.length >= 2 &&
        lines[j + 1].cells.length >= 2 &&
        columnsAlign(lines[j], lines[j + 1])
      ) {
        break;
      }

      const prev = lines[j - 1];
      const curr = lines[j];
      const yGap = prev.y - curr.y;
      const lineStep = Math.max(prev.height, 10);

      if (yGap > lineStep * 1.85) {
        break;
      }
      paraLines.push(curr.fullText);
      j++;
    }

    blocks.push(paraLines.join('\n'));
    i = j;
  }

  return {
    text: blocks.join('\n\n').trim(),
    hasTable,
  };
}

export class DocumentParserService {
  async parse(buffer: Buffer, mimeType: string, _filename?: string): Promise<ParsedDocument> {
    if (mimeType === 'application/pdf') {
      return this.parsePdf(buffer);
    }
    if (
      mimeType === 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ) {
      return this.parseDocx(buffer);
    }
    if (mimeType === 'text/plain') {
      return this.parseTxt(buffer);
    }

    throw new BadRequestError(`Unsupported document MIME type: ${mimeType}`);
  }

  private async parsePdf(buffer: Buffer): Promise<ParsedDocument> {
    const pdfjs = await getPdfJs();
    const loadingTask = pdfjs.getDocument({
      data: new Uint8Array(buffer),
      useSystemFonts: true,
      disableFontFace: true,
      verbosity: 0,
    });

    const pdfDoc = await loadingTask.promise;
    const pages: ParsedPage[] = [];
    let hasTables = false;

    try {
      for (let pageNum = 1; pageNum <= pdfDoc.numPages; pageNum++) {
        const page = await pdfDoc.getPage(pageNum);
        const textContent = await page.getTextContent();

        const positionedItems: PositionedTextItem[] = [];
        for (const rawItem of textContent.items) {
          if ('str' in rawItem && rawItem.str.trim().length > 0) {
            const transform = rawItem.transform as number[];
            positionedItems.push({
              str: rawItem.str,
              x: transform[4] ?? 0,
              y: transform[5] ?? 0,
              width: rawItem.width ?? 0,
              height: rawItem.height || Math.abs(transform[3] ?? 10) || 10,
            });
          }
        }

        const lines = groupItemsIntoLines(positionedItems);
        const { text, hasTable } = reconstructPageText(lines);
        if (hasTable) hasTables = true;

        pages.push({
          pageNumber: pageNum,
          text,
          hasTable,
        });
      }
    } finally {
      await pdfDoc.cleanup();
      await loadingTask.destroy();
    }

    const nonEmptyPages = pages.filter((p) => p.text.trim().length > 0);
    if (nonEmptyPages.length === 0) {
      throw new BadRequestError(
        'Could not extract readable text from this PDF. Scanned image-only PDFs without OCR text are not supported.'
      );
    }

    const fullText = pages
      .filter((p) => p.text.trim().length > 0)
      .map((p) => `[Page ${p.pageNumber}]\n${p.text}`)
      .join('\n\n');

    return {
      pages,
      pageCount: pdfDoc.numPages,
      fullText,
      hasTables,
    };
  }

  private async parseDocx(buffer: Buffer): Promise<ParsedDocument> {
    const { value: html } = await mammoth.convertToHtml({ buffer });
    const $ = cheerio.load(html);

    const blocks: string[] = [];
    let hasTables = false;

    $('body')
      .children()
      .each((_idx, el) => {
        const tag = el.tagName?.toLowerCase();
        if (!tag) return;

        if (tag === 'table') {
          const rows: string[][] = [];
          $(el)
            .find('tr')
            .each((_rIdx, tr) => {
              const cells: string[] = [];
              $(tr)
                .find('th, td')
                .each((_cIdx, cell) => {
                  cells.push($(cell).text().replace(/\s+/g, ' ').trim());
                });
              if (cells.some((c) => c.length > 0)) {
                rows.push(cells);
              }
            });

          if (rows.length > 0) {
            hasTables = true;
            blocks.push(formatMarkdownTable(rows));
          }
        } else if (/^h[1-6]$/.test(tag)) {
          const level = Number(tag.slice(1));
          const text = $(el).text().replace(/\s+/g, ' ').trim();
          if (text) {
            blocks.push(`${'#'.repeat(Math.min(level, 3))} ${text}`);
          }
        } else if (tag === 'ul' || tag === 'ol') {
          const items: string[] = [];
          $(el)
            .find('li')
            .each((liIdx, li) => {
              const text = $(li).text().replace(/\s+/g, ' ').trim();
              if (text) {
                items.push(tag === 'ol' ? `${liIdx + 1}. ${text}` : `- ${text}`);
              }
            });
          if (items.length > 0) {
            blocks.push(items.join('\n'));
          }
        } else {
          const text = $(el).text().replace(/\s+/g, ' ').trim();
          if (text) {
            blocks.push(text);
          }
        }
      });

    if (blocks.length === 0) {
      const raw = await mammoth.extractRawText({ buffer });
      if (!raw.value.trim()) {
        throw new BadRequestError('DOCX file does not contain extractable text');
      }
      blocks.push(raw.value.trim());
    }

    // Group blocks into logical pages (~3200 chars each) so citations have clear page references
    const pages: ParsedPage[] = [];
    let currentBlocks: string[] = [];
    let currentLen = 0;
    const TARGET_PAGE_CHARS = 3200;

    for (const block of blocks) {
      if (currentLen > 0 && currentLen + block.length > TARGET_PAGE_CHARS) {
        const text = currentBlocks.join('\n\n');
        pages.push({
          pageNumber: pages.length + 1,
          text,
          hasTable: text.includes('| --- |'),
        });
        currentBlocks = [block];
        currentLen = block.length;
      } else {
        currentBlocks.push(block);
        currentLen += block.length + 2;
      }
    }

    if (currentBlocks.length > 0) {
      const text = currentBlocks.join('\n\n');
      pages.push({
        pageNumber: pages.length + 1,
        text,
        hasTable: text.includes('| --- |'),
      });
    }

    return {
      pages,
      pageCount: pages.length,
      fullText: pages.map((p) => `[Page ${p.pageNumber}]\n${p.text}`).join('\n\n'),
      hasTables,
    };
  }

  private parseTxt(buffer: Buffer): ParsedDocument {
    const rawText = buffer.toString('utf8').replace(/\r\n/g, '\n').trim();
    if (!rawText) {
      throw new BadRequestError('Text file is empty');
    }

    const explicitPages = rawText.includes('\f')
      ? rawText.split('\f').map((p) => p.trim()).filter(Boolean)
      : splitTextIntoLogicalPages(rawText, 3500);

    const pages: ParsedPage[] = explicitPages.map((text, idx) => ({
      pageNumber: idx + 1,
      text,
      hasTable: /^\|.+\|\s*\n\|(?:\s*:?-+:?\s*\|)+/m.test(text),
    }));

    return {
      pages,
      pageCount: pages.length,
      fullText: pages.map((p) => `[Page ${p.pageNumber}]\n${p.text}`).join('\n\n'),
      hasTables: pages.some((p) => p.hasTable),
    };
  }
}

function splitTextIntoLogicalPages(text: string, maxChars: number): string[] {
  const paragraphs = text.split(/\n{2,}/);
  const pages: string[] = [];
  let current: string[] = [];
  let len = 0;

  for (const para of paragraphs) {
    if (len > 0 && len + para.length > maxChars) {
      pages.push(current.join('\n\n'));
      current = [para];
      len = para.length;
    } else {
      current.push(para);
      len += para.length + 2;
    }
  }

  if (current.length > 0) {
    pages.push(current.join('\n\n'));
  }
  return pages.length > 0 ? pages : [text];
}

export const documentParserService = new DocumentParserService();
