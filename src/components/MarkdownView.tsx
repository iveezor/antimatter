import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

interface ParsedFrontmatter {
  meta: Array<{ key: string; value: string }>;
  content: string;
}

function parseFrontmatter(raw: string): ParsedFrontmatter {
  const normalized = raw.replace(/\r\n/g, "\n");
  if (!normalized.startsWith("---\n")) {
    return { meta: [], content: raw };
  }
  const endIdx = normalized.indexOf("\n---\n", 4);
  const endEof =
    endIdx === -1 && normalized.endsWith("\n---")
      ? normalized.length - 4
      : endIdx;
  if (endEof === -1) {
    return { meta: [], content: raw };
  }

  const block = normalized.slice(4, endEof);
  const rest =
    endIdx !== -1 ? normalized.slice(endIdx + 5).replace(/^\n+/, "") : "";

  const meta: Array<{ key: string; value: string }> = [];
  for (const line of block.split("\n")) {
    const match = line.match(/^([A-Za-z0-9_-]+):\s*(.*)$/);
    if (match) {
      meta.push({
        key: match[1].trim(),
        value: match[2].trim().replace(/^["']|["']$/g, ""),
      });
    }
  }

  if (meta.length === 0) {
    return { meta: [], content: raw };
  }

  return { meta, content: rest };
}

/** Produce a clean plain-text preview snippet for card summaries. */
export function stripMarkdownSnippet(raw: string): string {
  const { content } = parseFrontmatter(raw);
  return content
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/`([^`]+)`/g, "$1")
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^>\s?/gm, "")
    .replace(/^\s*[-*+]\s+(\[[ xX]\]\s+)?/gm, "")
    .replace(/^\s*\d+\.\s+/gm, "")
    .replace(/(\*\*|__)(.*?)\1/g, "$2")
    .replace(/(\*|_)(.*?)\1/g, "$2")
    .replace(/~~(.*?)~~/g, "$1")
    .replace(/\[([^\]]+)\]\([^)]+\)/g, "$1")
    .replace(/\s+/g, " ")
    .trim();
}

interface MarkdownViewProps {
  content: string;
  emptyPlaceholder?: string;
}

export function MarkdownView({
  content,
  emptyPlaceholder = "Nothing written yet. Switch to Edit to start adding notes.",
}: MarkdownViewProps) {
  if (!content.trim()) {
    return (
      <div className="text-sm text-[var(--muted-foreground)] italic py-6">
        {emptyPlaceholder}
      </div>
    );
  }

  const { meta, content: markdownBody } = parseFrontmatter(content);

  return (
    <div className="md-prose">
      {meta.length > 0 && (
        <div className="mb-5 p-3.5 rounded-lg bg-[var(--secondary)]/55 border border-[var(--border)] space-y-1.5">
          {meta.map((entry) => (
            <div
              key={entry.key}
              className="flex items-baseline gap-2.5 text-xs leading-relaxed"
            >
              <span className="font-mono text-[11px] uppercase tracking-wider text-[var(--muted-foreground)] shrink-0 min-w-[84px]">
                {entry.key}
              </span>
              <span className="text-[var(--foreground)]/90">{entry.value}</span>
            </div>
          ))}
        </div>
      )}

      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        components={{
          a: ({ children, href, ...props }) => (
            <a
              href={href}
              target="_blank"
              rel="noreferrer"
              className="text-[var(--primary)] hover:underline underline-offset-2"
              {...props}
            >
              {children}
            </a>
          ),
          pre: ({ children }) => <>{children}</>,
          code: ({ className, children, ...props }) => {
            const langMatch = /language-([\w-]+)/.exec(className || "");
            const text = String(children).replace(/\n$/, "");
            const isBlock = Boolean(langMatch) || text.includes("\n");

            if (!isBlock) {
              return (
                <code className="md-inline-code" {...props}>
                  {children}
                </code>
              );
            }

            return (
              <div className="my-3.5 rounded-lg border border-[var(--border)] bg-[var(--background)] overflow-hidden">
                {langMatch && (
                  <div className="px-3 py-1.5 border-b border-[var(--border)] bg-[var(--secondary)]/50 text-[11px] font-mono text-[var(--muted-foreground)]">
                    {langMatch[1]}
                  </div>
                )}
                <pre className="p-3.5 overflow-x-auto scroll-thin m-0">
                  <code className="font-mono text-xs leading-relaxed text-[var(--foreground)]">
                    {text}
                  </code>
                </pre>
              </div>
            );
          },
          table: ({ children }) => (
            <div className="my-4 overflow-x-auto scroll-thin rounded-lg border border-[var(--border)]">
              <table className="w-full border-collapse text-xs">
                {children}
              </table>
            </div>
          ),
          input: ({ type, checked, ...props }) => {
            if (type === "checkbox") {
              return (
                <input
                  type="checkbox"
                  checked={Boolean(checked)}
                  readOnly
                  className="mr-2 align-middle accent-[var(--primary)] pointer-events-none"
                  {...props}
                />
              );
            }
            return <input type={type} {...props} />;
          },
        }}
      >
        {markdownBody}
      </ReactMarkdown>
    </div>
  );
}
