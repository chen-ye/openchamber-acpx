import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { HostClient } from '@openchamber/sdk';
import {
  AlertCircle,
  ChevronDown,
  ChevronUp,
  RefreshCw,
  Search,
  Square,
  X,
} from 'lucide-react';
import type {
  BufferedTurnEvent,
  LiveSessionSnapshot,
  SessionMessagesResult,
  SessionTokenUsage,
} from '../../src/shared/types.ts';
import { ConfirmationBanner, MessageScroller, MessageTurn } from './components/ai-elements.tsx';

interface PanelSession extends LiveSessionSnapshot {
  readonly live: boolean;
}

interface SessionsResponse {
  readonly sessions: ReadonlyArray<PanelSession>;
}

interface EventsResponse {
  readonly agent: string;
  readonly sessionKey: string;
  readonly state: string;
  readonly nextCursor: number;
  readonly events: ReadonlyArray<BufferedTurnEvent>;
}

function selectionIdOf(s: PanelSession): string {
  return s.acpxRecordId ?? s.id;
}

function normalizeWorkspacePath(p: string): string {
  return p.replace(/\\/g, '/').replace(/\/+$/, '').toLowerCase();
}

function formatTimeAgo(ts: number): string {
  if (!ts) return '';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 60) return `${diffSec}s ago`;
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  return `${Math.floor(diffHr / 24)}d ago`;
}

function formatTokens(usage: SessionTokenUsage | undefined): string | null {
  if (!usage || typeof usage.totalTokens !== 'number') return null;
  const parts = [`${usage.totalTokens.toLocaleString()} tok`];
  if (typeof usage.inputTokens === 'number' && typeof usage.outputTokens === 'number') {
    parts.push(`(${usage.inputTokens.toLocaleString()} in / ${usage.outputTokens.toLocaleString()} out)`);
  }
  return parts.join(' ');
}

export function App({ host, initialDirectory }: { readonly host: HostClient; readonly initialDirectory: string | null }) {
  const [directory, setDirectory] = useState<string | null>(initialDirectory);
  const [allProjects, setAllProjects] = useState(false);
  const [includeClosed, setIncludeClosed] = useState(false);
  const [includeOneshot, setIncludeOneshot] = useState(false);
  const [search, setSearch] = useState('');
  const [listCollapsed, setListCollapsed] = useState(false);

  const [tab, setTab] = useState<'transcript' | 'events'>('transcript');
  const [includeTools, setIncludeTools] = useState(true);
  const [includeThinking, setIncludeThinking] = useState(false);

  const [sessions, setSessions] = useState<PanelSession[]>([]);
  const [selectedKey, setSelectedKey] = useState<string | null>(null);
  const [transcript, setTranscript] = useState<SessionMessagesResult | null>(null);
  const [events, setEvents] = useState<BufferedTurnEvent[]>([]);
  const [eventsError, setEventsError] = useState<string | null>(null);
  const [fetchError, setFetchError] = useState<string | null>(null);
  const [busyAction, setBusyAction] = useState(false);
  const [loading, setLoading] = useState(false);

  // Keyed reactive expand/collapse state preserved across refreshes.
  const [expandedKeys, setExpandedKeys] = useState<Set<string>>(() => new Set());

  const inFlightRef = useRef(false);
  const pendingRefreshRef = useRef(false);
  const latestRefreshRef = useRef<(forceDetail: boolean) => Promise<void>>(async () => {});
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const eventsCursorRef = useRef(0);
  const lastTranscriptSigRef = useRef('');
  const selectedKeyRef = useRef<string | null>(null);
  selectedKeyRef.current = selectedKey;

  useEffect(() => {
    const off = host.onDirectory((dir) => setDirectory(dir));
    return () => {
      off();
    };
  }, [host]);

  const toggleKey = useCallback((key: string) => {
    setExpandedKeys((prev) => {
      const next = new Set(prev);
      if (next.has(key)) next.delete(key);
      else next.add(key);
      return next;
    });
  }, []);

  const visibleSessions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return sessions.filter((s) => {
      if (!allProjects && directory && normalizeWorkspacePath(s.cwd) !== normalizeWorkspacePath(directory)) {
        return false;
      }
      if (!q) return true;
      const hay = `${s.agent} ${s.sessionKey} ${s.title ?? ''} ${s.lastText ?? ''} ${s.cwd} ${s.currentModelId ?? ''}`.toLowerCase();
      return hay.includes(q);
    });
  }, [sessions, allProjects, directory, search]);

  const selected = useMemo(
    () => sessions.find((s) => selectionIdOf(s) === selectedKey) ?? null,
    [sessions, selectedKey],
  );

  const loadTranscript = useCallback(
    async (session: PanelSession, force: boolean) => {
      if (!session.acpxRecordId) {
        setTranscript(null);
        return;
      }
      const sig = `${session.acpxRecordId}:${session.updatedAt}:${includeTools}:${includeThinking}`;
      if (!force && sig === lastTranscriptSigRef.current) return;

      const res = await host.serviceRequest({
        method: 'GET',
        path: '/sessions/messages',
        query: {
          recordId: session.acpxRecordId,
          includeTools: includeTools ? '1' : '0',
          includeThinking: includeThinking ? '1' : '0',
        },
      });
      if (res.status === 200) {
        setTranscript(JSON.parse(res.body) as SessionMessagesResult);
        lastTranscriptSigRef.current = sig;
        setFetchError(null);
      } else if (res.status === 404) {
        setTranscript(null);
      } else {
        setFetchError(`Transcript request failed (HTTP ${res.status})`);
      }
    },
    [host, includeTools, includeThinking],
  );

  const loadEvents = useCallback(
    async (session: PanelSession) => {
      if (!session.live) {
        setEventsError(
          'No live attachment for this session right now. Switch to Transcript for saved history, or send a new turn to re-attach.',
        );
        return;
      }
      const res = await host.serviceRequest({
        method: 'GET',
        path: '/sessions/events',
        query: {
          agent: session.agent,
          sessionKey: session.sessionKey,
          cwd: session.cwd,
          cursor: String(eventsCursorRef.current),
        },
      });
      if (res.status === 200) {
        const payload = JSON.parse(res.body) as EventsResponse;
        if (payload.events.length > 0) {
          eventsCursorRef.current = payload.nextCursor;
          setEvents((prev) => {
            const next = [...prev];
            for (const incoming of payload.events) {
              const tail = next.at(-1);
              if (
                tail &&
                (incoming.type === 'text_delta' || incoming.type === 'thought_delta') &&
                tail.type === incoming.type
              ) {
                next[next.length - 1] = incoming;
              } else {
                next.push(incoming);
              }
            }
            return next.slice(-200);
          });
        }
        setEventsError(null);
      } else {
        setEventsError(res.status === 404 ? 'No active live event buffer.' : `HTTP ${res.status}`);
      }
    },
    [host],
  );

  // In-flight guarded refresh so slow host responses never pile up, while queuing one
  // follow-up refresh if filters/directory change mid-flight.
  const refresh = useCallback(
    async (forceDetail: boolean) => {
      if (inFlightRef.current) {
        pendingRefreshRef.current = true;
        return;
      }
      inFlightRef.current = true;
      setLoading(true);
      try {
        const query: Record<string, string> = {
          includeClosed: includeClosed ? '1' : '0',
          includeOneshot: includeOneshot ? '1' : '0',
        };
        if (!allProjects && directory) query.directory = directory;

        const res = await host.serviceRequest({ method: 'GET', path: '/sessions', query });
        if (res.status !== 200) {
          setFetchError(`Session list failed (HTTP ${res.status})`);
          return;
        }
        const payload = JSON.parse(res.body) as SessionsResponse;
        const nextSessions = Array.isArray(payload.sessions) ? payload.sessions : [];
        setSessions(nextSessions);
        setFetchError(null);

        const activeKey = selectedKeyRef.current;
        const currentMatch = activeKey ? nextSessions.find((s) => selectionIdOf(s) === activeKey) : undefined;
        const target = currentMatch ?? nextSessions[0];
        if (!currentMatch && target) {
          setSelectedKey(selectionIdOf(target));
          eventsCursorRef.current = 0;
          lastTranscriptSigRef.current = '';
          setEvents([]);
        }
        if (target) {
          if (tab === 'transcript') {
            await loadTranscript(target, forceDetail);
          } else {
            await loadEvents(target);
          }
        } else {
          setTranscript(null);
        }
      } catch (err) {
        setFetchError(err instanceof Error ? err.message : String(err));
      } finally {
        inFlightRef.current = false;
        setLoading(false);
        if (pendingRefreshRef.current) {
          pendingRefreshRef.current = false;
          void latestRefreshRef.current(true);
        }
      }
    },
    [host, directory, allProjects, includeClosed, includeOneshot, tab, loadTranscript, loadEvents],
  );
  latestRefreshRef.current = refresh;

  // Push invalidation from service fs.watch (sessions & live registry dirs).
  useEffect(() => {
    const off = host.onServiceEvent((event) => {
      if (event.topic === 'sessions-changed' && !document.hidden) {
        void latestRefreshRef.current(false);
      }
    });
    return () => {
      off();
    };
  }, [host]);

  // Adaptive polling: fast (2s) while running/waiting for in-memory deltas/waitingOn;
  // slow 30s safety-net fallback when idle since fs.watch pushes disk/owner changes immediately.
  useEffect(() => {
    let cancelled = false;
    const hasActive = sessions.some((s) => s.state === 'running' || s.state === 'waiting');
    const intervalMs = hasActive ? 2000 : 30000;

    const schedule = () => {
      if (cancelled || document.hidden) return;
      timerRef.current = setTimeout(() => {
        void refresh(false).finally(schedule);
      }, intervalMs);
    };

    const onVisibility = () => {
      if (timerRef.current) clearTimeout(timerRef.current);
      if (!document.hidden) {
        void refresh(false).finally(schedule);
      }
    };

    void refresh(true).finally(schedule);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      cancelled = true;
      if (timerRef.current) clearTimeout(timerRef.current);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [refresh]);

  const handleSelectSession = useCallback(
    (s: PanelSession) => {
      const nextKey = selectionIdOf(s);
      setSelectedKey(nextKey);
      eventsCursorRef.current = 0;
      lastTranscriptSigRef.current = '';
      setEvents([]);
      setEventsError(null);
      if (tab === 'transcript') {
        void loadTranscript(s, true);
      } else {
        void loadEvents(s);
      }
    },
    [tab, loadTranscript, loadEvents],
  );

  const runAction = useCallback(
    async (session: PanelSession, action: 'cancel' | 'close') => {
      if (busyAction) return;
      setBusyAction(true);
      try {
        const res = await host.serviceRequest({
          method: 'POST',
          path: '/sessions/action',
          body: JSON.stringify({
            action,
            agent: session.agent,
            sessionKey: session.sessionKey,
            cwd: session.cwd,
            acpxRecordId: session.acpxRecordId,
          }),
        });
        if (res.status !== 200) {
          setFetchError(`Failed to ${action} session (HTTP ${res.status})`);
        }
      } catch (err) {
        setFetchError(err instanceof Error ? err.message : String(err));
      } finally {
        setBusyAction(false);
        void refresh(true);
      }
    },
    [host, busyAction, refresh],
  );

  const model = transcript?.currentModelId ?? selected?.currentModelId;
  const mode = transcript?.currentAgentMode ?? selected?.currentAgentMode;
  const effort = transcript?.currentThoughtLevel ?? selected?.currentThoughtLevel;
  const tokenText = formatTokens(transcript?.tokenUsage ?? selected?.tokenUsage);

  return (
    <div className="ae-shell">
      <div className="ae-toolbar">
        <div className="ae-search-wrap">
          <Search size={12} className="ae-search-icon" />
          <input
            type="search"
            className="ae-search"
            placeholder="Filter sessions…"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <button
          type="button"
          className="ae-chip-toggle"
          aria-pressed={allProjects}
          onClick={() => setAllProjects((v) => !v)}
        >
          All
        </button>
        <button
          type="button"
          className="ae-chip-toggle"
          aria-pressed={includeClosed}
          onClick={() => setIncludeClosed((v) => !v)}
        >
          Closed
        </button>
        <button
          type="button"
          className="ae-chip-toggle"
          aria-pressed={includeOneshot}
          onClick={() => setIncludeOneshot((v) => !v)}
        >
          Oneshot
        </button>
        <button
          type="button"
          className="ae-btn-icon"
          title={listCollapsed ? 'Show session list' : 'Collapse session list'}
          onClick={() => setListCollapsed((v) => !v)}
        >
          {listCollapsed ? <ChevronDown size={14} /> : <ChevronUp size={14} />}
        </button>
        <button
          type="button"
          className="ae-btn-icon"
          title="Refresh"
          onClick={() => void refresh(true)}
          disabled={loading}
        >
          <RefreshCw size={13} />
        </button>
      </div>

      {fetchError && (
        <div className="ae-error-bar" role="alert">
          <AlertCircle size={13} style={{ flexShrink: 0 }} />
          <span style={{ flex: 1, minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
            {fetchError}
          </span>
          <button type="button" className="ae-btn-icon" onClick={() => setFetchError(null)} title="Dismiss">
            <X size={12} />
          </button>
        </div>
      )}

      <div className={`ae-sessions${listCollapsed ? ' collapsed' : ''}`}>
        {visibleSessions.length === 0 ? (
          <div className="ae-empty">No ACP sessions match the current filters.</div>
        ) : (
          visibleSessions.map((s) => {
            const k = selectionIdOf(s);
            const active = k === selectedKey;
            const sub =
              s.state === 'waiting'
                ? `waiting: ${s.waitingOn?.[0]?.title ?? 'input required'}`
                : s.title ?? s.lastText ?? s.cwd;
            return (
              <button
                key={k}
                type="button"
                className={`ae-session-row${active ? ' selected' : ''}`}
                onClick={() => handleSelectSession(s)}
              >
                <div className="ae-row-line">
                  <span className={`ae-dot ${s.state}`} />
                  <span className="ae-row-title">{`${s.agent} · ${s.sessionKey}`}</span>
                  <span className="ae-badge">{s.transport}</span>
                  {s.isOneshot && <span className="ae-badge">oneshot</span>}
                  <span className="ae-row-sub">{formatTimeAgo(s.updatedAt)}</span>
                </div>
                <div className="ae-row-sub">{sub}</div>
              </button>
            );
          })
        )}
      </div>

      <div className="ae-detail">
        {!selected ? (
          <div className="ae-empty">Select an ACP session to inspect its transcript.</div>
        ) : (
          <>
            <div className="ae-detail-head">
              <div className="ae-row-line">
                <span className={`ae-dot ${selected.state}`} />
                <span className="ae-row-title" style={{ fontSize: 12.5 }}>
                  {selected.title ?? `${selected.agent} · ${selected.sessionKey}`}
                </span>
                <span
                  className={`ae-badge${
                    selected.state === 'waiting' || selected.state === 'running' || selected.state === 'error'
                      ? ` ${selected.state}`
                      : ''
                  }`}
                >
                  {selected.state}
                </span>
                {(selected.state === 'running' || selected.state === 'waiting') && selected.live && (
                  <button
                    type="button"
                    className="ae-btn"
                    disabled={busyAction}
                    onClick={() => void runAction(selected, 'cancel')}
                  >
                    <Square size={11} />
                    Cancel
                  </button>
                )}
                {selected.state !== 'closed' && (selected.live || selected.acpxRecordId) && (
                  <button
                    type="button"
                    className="ae-btn danger"
                    disabled={busyAction}
                    onClick={() => void runAction(selected, 'close')}
                  >
                    Close
                  </button>
                )}
              </div>
              <div className="ae-meta">
                {model && <span className="ae-badge">{model}</span>}
                {mode && <span className="ae-badge">{`mode: ${mode}`}</span>}
                {effort && <span className="ae-badge">{`effort: ${effort}`}</span>}
                {tokenText && <span>{tokenText}</span>}
                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                  {selected.cwd}
                </span>
              </div>
            </div>

            {selected.waitingOn && selected.waitingOn.length > 0 && (
              <ConfirmationBanner items={selected.waitingOn} />
            )}

            <div className="ae-tabs">
              <button
                type="button"
                className={`ae-tab${tab === 'transcript' ? ' active' : ''}`}
                onClick={() => {
                  setTab('transcript');
                  void loadTranscript(selected, true);
                }}
              >
                Transcript
              </button>
              <button
                type="button"
                className={`ae-tab${tab === 'events' ? ' active' : ''}`}
                onClick={() => {
                  setTab('events');
                  void loadEvents(selected);
                }}
              >
                Live events
              </button>
              <div className="ae-spacer" />
              {tab === 'transcript' && (
                <>
                  <button
                    type="button"
                    className="ae-chip-toggle"
                    aria-pressed={includeTools}
                    onClick={() => setIncludeTools((v) => !v)}
                  >
                    Tools
                  </button>
                  <button
                    type="button"
                    className="ae-chip-toggle"
                    aria-pressed={includeThinking}
                    onClick={() => setIncludeThinking((v) => !v)}
                  >
                    Thinking
                  </button>
                </>
              )}
            </div>

            <MessageScroller scrollKey={`${selectionIdOf(selected)}:${tab}`}>
              {tab === 'transcript' ? (
                !transcript || transcript.messages.length === 0 ? (
                  <div className="ae-empty">No persisted messages recorded for this session yet.</div>
                ) : (
                  transcript.messages.map((msg, idx) => {
                    const msgKey = msg.id
                      ? `${transcript.acpxRecordId}:${msg.id}`
                      : `${transcript.acpxRecordId}:${msg.role}:${idx}`;
                    return (
                      <MessageTurn
                        key={msgKey}
                        msgKey={msgKey}
                        message={msg}
                        expandedKeys={expandedKeys}
                        onToggleKey={toggleKey}
                      />
                    );
                  })
                )
              ) : eventsError ? (
                <div className="ae-empty">{eventsError}</div>
              ) : events.length === 0 ? (
                <div className="ae-empty">No buffered live events yet.</div>
              ) : (
                events.map((ev) => (
                  <div key={ev.cursor} className={`ae-event ${ev.type}`}>
                    {ev.type === 'tool_call'
                      ? `[tool_call:${ev.status ?? ''}] ${ev.title ?? ev.text}`
                      : `[${ev.type}] ${ev.text}`}
                  </div>
                ))
              )}
            </MessageScroller>
          </>
        )}
      </div>
    </div>
  );
}
