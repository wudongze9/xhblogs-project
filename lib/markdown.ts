import 'server-only';

import { unified } from 'unified';
import remarkParse from 'remark-parse';
import remarkGfm from 'remark-gfm';
import remarkMath from 'remark-math';
import remarkRehype from 'remark-rehype';
import rehypeRaw from 'rehype-raw';
import rehypeHighlight from 'rehype-highlight';
import rehypeKatex from 'rehype-katex';
import rehypeSanitize, { defaultSchema, type Options } from 'rehype-sanitize';
import rehypeStringify from 'rehype-stringify';
import type { Root } from 'mdast';

const schema: Options = {
  ...defaultSchema,
  attributes: {
    ...defaultSchema.attributes,
    '*': [...(defaultSchema.attributes?.['*'] || []), 'className', 'id'],
    code: [...(defaultSchema.attributes?.code || []), ['className', /^language-/]],
    span: [...(defaultSchema.attributes?.span || []), 'className', 'style'],
    div: [...(defaultSchema.attributes?.div || []), 'className'],
  },
};

export function extractToc(content: string) {
  const toc: Array<{ level: number; text: string; id: string }> = [];
  const headingRegex = /^(#{1,6})\s+(.+)$/gm;
  let match: RegExpExecArray | null;
  while ((match = headingRegex.exec(content)) !== null) {
    toc.push({ level: match[1].length, text: match[2].trim(), id: match[2].trim().toLowerCase().replace(/\s+/g, '-') });
  }
  return toc;
}

/**
 * 让普通用户在编辑器里按一次 Enter 就能得到可见换行。
 * 空行仍然表示新段落；代码块、公式等非 text 节点不会被改写。
 */
function remarkVisibleLineBreaks() {
  return (tree: Root) => {
    function walk(node: { children?: Array<Record<string, unknown>> }) {
      if (!Array.isArray(node.children)) return;
      const next: Array<Record<string, unknown>> = [];
      for (const child of node.children) {
        if (child.type === 'text' && typeof child.value === 'string' && child.value.includes('\n')) {
          const parts = child.value.split('\n');
          parts.forEach((part, index) => {
            if (part) next.push({ ...child, value: part });
            if (index < parts.length - 1) next.push({ type: 'break' });
          });
        } else {
          walk(child as { children?: Array<Record<string, unknown>> });
          next.push(child);
        }
      }
      node.children = next;
    }
    walk(tree as unknown as { children?: Array<Record<string, unknown>> });
  };
}

export async function renderMarkdown(source: string) {
  const content = source.replace(/\r\n/g, '\n').replace(/^[ \t]+$/gm, '');
  const result = await unified()
    .use(remarkParse).use(remarkGfm).use(remarkMath).use(remarkVisibleLineBreaks)
    .use(remarkRehype, { allowDangerousHtml: true })
    .use(rehypeRaw).use(rehypeHighlight, { detect: true, ignoreMissing: true })
    .use(rehypeKatex).use(rehypeSanitize, schema)
    .use(rehypeStringify).process(content);
  return { html: result.toString(), toc: extractToc(content) };
}
