import React, { useCallback, useEffect, useRef, useState } from 'react';
import {
  ArrowDown,
  Brain,
  Check,
  ChevronDown,
  ChevronRight,
  Copy,
  ShieldAlert,
  Wrench,
} from 'lucide-react';
import type { SessionMessageItem, SessionMessagePart, WaitingItem } from '../../../src/shared/types.ts';

export interface MessageScrollerProps {
  readonly scrollKey: string;
  readonly children: React.ReactNode;
}

/**
 * Sticky-bottom conversation scroller modeled after shadcn/ui AI Elements Message Scroller:
 * stays pinned while content grows, releases immediately on user scroll-up, and shows a jump pill.
 */
export function MessageScroller({ scrollKey, children }: MessageScrollerProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const pinnedRef = useRef(true);
  const [pinned, setPinned] = useState(true);

  const jumpToBottom = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    el.scrollTop = el.scrollHeight;
    pinnedRef.current = true;
    setPinned(true);
  }, []);

  useEffect(() => {
    pinnedRef.current = true;
    setPinned(true);
    const frame = requestAnimationFrame(jumpToBottom);
    return () => cancelAnimationFrame(frame);
  }, [scrollKey, jumpToBottom]);

  useEffect(() => {
    const content = contentRef.current;
    if (!content) return;
    const observer = new ResizeObserver(() => {
      if (pinnedRef.current && containerRef.current) {
        containerRef.current.scrollTop = containerRef.current.scrollHeight;
      }
    });
    observer.observe(content);
    return () => observer.disconnect();
  }, []);

  const handleScroll = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    const distance = el.scrollHeight - el.scrollTop - el.clientHeight;
    const isNearBottom = distance < 64;
    if (isNearBottom !== pinnedRef.current) {
      pinnedRef.current = isNearBottom;
      setPinned(isNearBottom);
    }
  }, []);

  return (
    <div className="ae-scroller-wrap">
      <div className="ae-scroller" ref={containerRef} onScroll={handleScroll}>
        <div ref={contentRef} style={{ display: 'flex', flexDirection: 'column', gap: 12 }}>
          {children}
        </div>
      </div>
      {!pinned && (
        <button type="button" className="ae-jump-btn" onClick={jumpToBottom}>
          <ArrowDown size={13} />
          Jump to bottom
        </button>
      )}
    </div>
  );
}

export function ConfirmationBanner({ items }: { readonly items: ReadonlyArray<WaitingItem> }) {
  if (items.length === 0) return null;
  return (
    <div className="ae-confirm" role="status">
      <ShieldAlert size={15} style={{ color: 'var(--ae-warning)', flexShrink: 0, marginTop: 1 }} />
      <div style={{ minWidth: 0 }}>
        <strong>Waiting for input</strong>
        <div className="ae-row-sub" style={{ whiteSpace: 'normal' }}>
          {items.map((w) => `[${w.kind}] ${w.title}`).join(' · ')}
        </div>
      </div>
    </div>
  );
}

function CopyButton({ text }: { readonly text: string }) {
  const [copied, setCopied] = useState(false);
  const onCopy = useCallback(
    (e: React.MouseEvent) => {
      e.stopPropagation();
      void navigator.clipboard?.writeText(text).then(() => {
        setCopied(true);
        setTimeout(() => setCopied(false), 1200);
      });
    },
    [text],
  );
  return (
    <button type="button" className="ae-btn-icon" title="Copy" onClick={onCopy}>
      {copied ? <Check size={12} /> : <Copy size={12} />}
    </button>
  );
}

function ToolStep({
  part,
  expanded,
  onToggle,
}: {
  readonly part: Extract<SessionMessagePart, { kind: 'tool_use' }>;
  readonly expanded: boolean;
  readonly onToggle: () => void;
}) {
  const inputText =
    part.input === undefined
      ? undefined
      : typeof part.input === 'string'
        ? part.input
        : JSON.stringify(part.input, null, 2);

  return (
    <div className="ae-step">
      <button type="button" className="ae-step-head" aria-expanded={expanded} onClick={onToggle}>
        {expanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
        <Wrench size={12} style={{ color: 'var(--ae-accent)', flexShrink: 0 }} />
        <span className="ae-step-name" title={part.name}>
          {part.name}
        </span>
      </button>
      {expanded && inputText !== undefined && (
        <div className="ae-step-body">
          <div style={{ position: 'absolute', top: 4, right: 4 }}>
            <CopyButton text={inputText} />
          </div>
          <pre className="ae-code" style={{ paddingRight: 26 }}>
            {inputText}
          </pre>
        </div>
      )}
    </div>
  );
}

function ReasoningStep({
  text,
  expanded,
  onToggle,
}: {
  readonly text: string;
  readonly expanded: boolean;
  readonly onToggle: () => void;
}) {
  return (
    <div className="ae-step">
      <button type="button" className="ae-step-head" aria-expanded={expanded} onClick={onToggle}>
        {expanded ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
        <Brain size={12} style={{ color: '#a855f7', flexShrink: 0 }} />
        <span className="ae-step-name" style={{ fontFamily: 'inherit', fontStyle: 'italic' }}>
          Thinking
        </span>
      </button>
      {expanded && (
        <div className="ae-step-body">
          <p className="ae-reasoning-text">{text}</p>
        </div>
      )}
    </div>
  );
}

type PartRun =
  | { readonly kind: 'text'; readonly text: string; readonly key: string }
  | {
      readonly kind: 'trace';
      readonly key: string;
      readonly items: ReadonlyArray<{
        readonly part: Extract<SessionMessagePart, { kind: 'tool_use' | 'thinking' }>;
        readonly key: string;
      }>;
    };

function groupMessageParts(msgKey: string, parts: ReadonlyArray<SessionMessagePart>): PartRun[] {
  const runs: PartRun[] = [];
  for (let i = 0; i < parts.length; i++) {
    const part = parts[i]!;
    const partKey = part.kind === 'tool_use' && part.id ? `${msgKey}:tool:${part.id}` : `${msgKey}:${part.kind}:${i}`;
    if (part.kind === 'text') {
      runs.push({ kind: 'text', text: part.text, key: partKey });
      continue;
    }
    const prev = runs.at(-1);
    if (prev && prev.kind === 'trace') {
      runs[runs.length - 1] = {
        ...prev,
        items: [...prev.items, { part, key: partKey }],
      };
    } else {
      runs.push({ kind: 'trace', key: `${msgKey}:trace:${i}`, items: [{ part, key: partKey }] });
    }
  }
  return runs;
}

export function MessageTurn({
  msgKey,
  message,
  expandedKeys,
  onToggleKey,
}: {
  readonly msgKey: string;
  readonly message: SessionMessageItem;
  readonly expandedKeys: ReadonlySet<string>;
  readonly onToggleKey: (key: string) => void;
}) {
  if (message.role === 'user') {
    const text = message.parts
      .map((p) => (p.kind === 'text' ? p.text : ''))
      .filter(Boolean)
      .join('\n\n');
    return (
      <div className="ae-msg user">
        <div className="ae-msg-role">User</div>
        <div className="ae-user-bubble">{text}</div>
      </div>
    );
  }

  const runs = groupMessageParts(msgKey, message.parts);
  return (
    <div className="ae-msg assistant">
      <div className="ae-msg-role">Agent</div>
      {runs.map((run) => {
        if (run.kind === 'text') {
          return (
            <div key={run.key} className="ae-agent-text">
              {run.text}
            </div>
          );
        }
        const toolCount = run.items.filter((x) => x.part.kind === 'tool_use').length;
        const thoughtCount = run.items.length - toolCount;
        const summaryParts: string[] = [];
        if (toolCount > 0) summaryParts.push(`${toolCount} tool call${toolCount === 1 ? '' : 's'}`);
        if (thoughtCount > 0) summaryParts.push(`${thoughtCount} thought${thoughtCount === 1 ? '' : 's'}`);
        const traceOpen = expandedKeys.has(run.key);

        return (
          <div key={run.key} className="ae-trace">
            <button
              type="button"
              className="ae-trace-trigger"
              aria-expanded={traceOpen}
              onClick={() => onToggleKey(run.key)}
            >
              {traceOpen ? <ChevronDown size={13} /> : <ChevronRight size={13} />}
              <span>{summaryParts.join(' · ')}</span>
            </button>
            {traceOpen && (
              <div className="ae-trace-body">
                {run.items.map(({ part, key }) =>
                  part.kind === 'thinking' ? (
                    <ReasoningStep
                      key={key}
                      text={part.text}
                      expanded={expandedKeys.has(key)}
                      onToggle={() => onToggleKey(key)}
                    />
                  ) : (
                    <ToolStep
                      key={key}
                      part={part}
                      expanded={expandedKeys.has(key)}
                      onToggle={() => onToggleKey(key)}
                    />
                  ),
                )}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}
