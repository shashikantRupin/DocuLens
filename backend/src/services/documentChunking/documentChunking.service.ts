import { env } from '../../config/env';
import { ParsedPage } from '../documentParser/documentParser.service';

export interface ChunkingOptions {
  chunkSize?: number;
  chunkOverlap?: number;
}

export interface GeneratedChunk {
  chunkIndex: number;
  pageNumber: number;
  content: string;
  sectionTitle?: string;
  hasTable: boolean;
  charStart: number;
  charEnd: number;
  tokenEstimate: number;
}

function isMarkdownTableBlock(block: string): boolean {
  const lines = block.trim().split('\n');
  return lines.length >= 2 && lines[0].trim().startsWith('|') && lines[1].includes('---');
}

function detectHeading(block: string): string | undefined {
  const firstLine = block.split('\n')[0]?.trim() || '';
  if (/^#{1,3}\s+/.test(firstLine)) {
    return firstLine.replace(/^#{1,3}\s+/, '').slice(0, 120);
  }
  if (
    firstLine.length >= 4 &&
    firstLine.length <= 80 &&
    !firstLine.endsWith('.') &&
    (/^(\d+(\.\d+)*|[A-Z]\.)\s+[A-Z]/.test(firstLine) ||
      /^[A-Z0-9\s,&-]{4,60}$/.test(firstLine))
  ) {
    return firstLine;
  }
  return undefined;
}

function splitLargeTable(tableBlock: string, maxChars: number): string[] {
  const lines = tableBlock.split('\n');
  if (lines.length <= 3 || tableBlock.length <= maxChars) {
    return [tableBlock];
  }

  const header = lines[0];
  const separator = lines[1];
  const prefix = `${header}\n${separator}`;
  const chunks: string[] = [];
  let currentRows: string[] = [];
  let currentLen = prefix.length;

  for (let i = 2; i < lines.length; i++) {
    const row = lines[i];
    if (currentRows.length > 0 && currentLen + row.length + 1 > maxChars) {
      chunks.push([prefix, ...currentRows].join('\n'));
      currentRows = [row];
      currentLen = prefix.length + row.length + 1;
    } else {
      currentRows.push(row);
      currentLen += row.length + 1;
    }
  }

  if (currentRows.length > 0) {
    chunks.push([prefix, ...currentRows].join('\n'));
  }

  return chunks;
}

function splitLongTextBlock(block: string, maxChars: number, overlap: number): string[] {
  if (block.length <= maxChars) return [block];

  const sentences = block.split(/(?<=[.!?])\s+/);
  const parts: string[] = [];
  let current = '';

  for (const sentence of sentences) {
    if (sentence.length > maxChars) {
      if (current) {
        parts.push(current.trim());
        current = '';
      }
      // Hard word-boundary split for oversized sentences
      let cursor = 0;
      const step = Math.max(100, maxChars - overlap);
      while (cursor < sentence.length) {
        parts.push(sentence.slice(cursor, cursor + maxChars).trim());
        if (cursor + maxChars >= sentence.length) break;
        cursor += step;
      }
      continue;
    }

    if (current.length > 0 && current.length + sentence.length + 1 > maxChars) {
      parts.push(current.trim());
      const tail = overlap > 0 ? current.slice(Math.max(0, current.length - overlap)).trim() : '';
      current = tail ? `${tail} ${sentence}` : sentence;
    } else {
      current = current ? `${current} ${sentence}` : sentence;
    }
  }

  if (current.trim()) {
    parts.push(current.trim());
  }

  return parts;
}

function extractOverlapTail(text: string, overlapChars: number): string {
  if (overlapChars <= 0 || text.length <= overlapChars) return text;
  const slice = text.slice(text.length - overlapChars);
  const firstSpace = slice.indexOf(' ');
  if (firstSpace > 0 && firstSpace < slice.length - 1) {
    return slice.slice(firstSpace + 1).trim();
  }
  return slice.trim();
}

export class DocumentChunkingService {
  chunkPages(pages: ParsedPage[], options?: ChunkingOptions): GeneratedChunk[] {
    const chunkSize = Math.max(200, options?.chunkSize ?? env.RAG_CHUNK_SIZE);
    const rawOverlap = options?.chunkOverlap ?? env.RAG_CHUNK_OVERLAP;
    const chunkOverlap = Math.min(Math.max(0, rawOverlap), Math.floor(chunkSize * 0.5));

    const chunks: GeneratedChunk[] = [];
    let chunkIndex = 0;
    let activeSection: string | undefined;
    let globalOffset = 0;

    for (const page of pages) {
      const pageText = page.text.trim();
      if (!pageText) continue;

      const rawBlocks = pageText
        .split(/\n{2,}/)
        .map((b) => b.trim())
        .filter(Boolean);

      // Expand oversized blocks while keeping table rows & headers intact
      const atomicBlocks: Array<{ text: string; isTable: boolean; heading?: string }> = [];
      for (const block of rawBlocks) {
        const heading = detectHeading(block);
        if (isMarkdownTableBlock(block)) {
          const tableParts = splitLargeTable(block, Math.floor(chunkSize * 1.35));
          for (const part of tableParts) {
            atomicBlocks.push({ text: part, isTable: true });
          }
        } else if (block.length > chunkSize) {
          const textParts = splitLongTextBlock(block, chunkSize, chunkOverlap);
          for (const part of textParts) {
            atomicBlocks.push({ text: part, isTable: false, heading });
          }
        } else {
          atomicBlocks.push({ text: block, isTable: false, heading });
        }
      }

      let currentParts: string[] = [];
      let currentLen = 0;
      let currentHasTable = false;
      let chunkSection = activeSection;

      const flushChunk = () => {
        const content = currentParts.join('\n\n').trim();
        if (!content) return;

        const charStart = globalOffset;
        const charEnd = globalOffset + content.length;
        globalOffset = charEnd + 1;

        chunks.push({
          chunkIndex: chunkIndex++,
          pageNumber: page.pageNumber,
          content,
          sectionTitle: chunkSection,
          hasTable: currentHasTable,
          charStart,
          charEnd,
          tokenEstimate: Math.ceil(content.length / 4),
        });
      };

      for (const block of atomicBlocks) {
        if (block.heading) {
          activeSection = block.heading;
          if (currentParts.length === 0) {
            chunkSection = activeSection;
          }
        }

        const projectedLen =
          currentLen === 0 ? block.text.length : currentLen + 2 + block.text.length;

        if (currentParts.length > 0 && projectedLen > chunkSize) {
          flushChunk();
          const prevText = currentParts.join('\n\n');
          const overlapText =
            !block.isTable && !currentHasTable && chunkOverlap > 0
              ? extractOverlapTail(prevText, chunkOverlap)
              : '';

          currentParts = overlapText ? [overlapText, block.text] : [block.text];
          currentLen = currentParts.join('\n\n').length;
          currentHasTable = block.isTable;
          chunkSection = activeSection;
        } else {
          currentParts.push(block.text);
          currentLen = projectedLen;
          if (block.isTable) currentHasTable = true;
        }
      }

      if (currentParts.length > 0) {
        flushChunk();
      }
    }

    return chunks;
  }
}

export const documentChunkingService = new DocumentChunkingService();
