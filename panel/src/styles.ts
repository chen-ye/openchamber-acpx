import { GUEST_SCROLLBAR_CSS } from '@openchamber/sdk';
import { GUEST_UI_LOOK_CSS } from '@openchamber/sdk/ui';

export const PANEL_STYLES = `
${GUEST_UI_LOOK_CSS}
${GUEST_SCROLLBAR_CSS}

:root {
  color-scheme: dark light;
  --ae-bg: var(--oc-bg, var(--background, transparent));
  --ae-fg: var(--oc-fg, var(--foreground, inherit));
  --ae-card: var(--oc-surface, var(--card, rgba(128, 128, 128, 0.06)));
  --ae-muted: var(--oc-muted-bg, rgba(128, 128, 128, 0.12));
  --ae-muted-fg: var(--oc-muted, var(--muted-foreground, #8a8f98));
  --ae-border: var(--oc-border, var(--border, rgba(128, 128, 128, 0.22)));
  --ae-accent: var(--oc-accent, var(--primary, #3b82f6));
  --ae-danger: var(--oc-danger, var(--destructive, #ef4444));
  --ae-warning: #f59e0b;
  --ae-success: #22c55e;
  --ae-radius: 8px;
  --ae-mono: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
}

* { box-sizing: border-box; }

html, body, #app {
  margin: 0;
  padding: 0;
  height: 100%;
  overflow: hidden;
  background: var(--ae-bg);
  color: var(--ae-fg);
  font-family: var(--oc-font-sans, system-ui, -apple-system, sans-serif);
  font-size: 13px;
  line-height: 1.48;
}

.ae-shell {
  display: flex;
  flex-direction: column;
  height: 100%;
  overflow: hidden;
}

.ae-toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 6px;
  padding: 8px 10px;
  border-bottom: 1px solid var(--ae-border);
  flex-shrink: 0;
}

.ae-search-wrap {
  position: relative;
  flex: 1 1 130px;
  min-width: 110px;
  display: flex;
  align-items: center;
}

.ae-search-icon {
  position: absolute;
  left: 8px;
  color: var(--ae-muted-fg);
  pointer-events: none;
}

.ae-search {
  width: 100%;
  height: 28px;
  padding: 0 8px 0 26px;
  border-radius: 6px;
  border: 1px solid var(--ae-border);
  background: var(--ae-card);
  color: inherit;
  font: inherit;
  font-size: 12px;
  outline: none;
}

.ae-search:focus {
  border-color: var(--ae-accent);
}

.ae-chip-toggle {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 24px;
  padding: 0 7px;
  border-radius: 999px;
  border: 1px solid var(--ae-border);
  background: transparent;
  color: var(--ae-muted-fg);
  font: inherit;
  font-size: 11px;
  cursor: pointer;
  white-space: nowrap;
}

.ae-chip-toggle[aria-pressed="true"] {
  background: color-mix(in srgb, var(--ae-accent) 16%, transparent);
  border-color: color-mix(in srgb, var(--ae-accent) 45%, transparent);
  color: var(--ae-fg);
}

.ae-btn {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 26px;
  padding: 0 8px;
  border-radius: 6px;
  border: 1px solid var(--ae-border);
  background: var(--ae-card);
  color: inherit;
  font: inherit;
  font-size: 11px;
  font-weight: 500;
  cursor: pointer;
  white-space: nowrap;
}

.ae-btn:hover:not(:disabled) {
  background: var(--ae-muted);
}

.ae-btn:disabled {
  opacity: 0.45;
  cursor: default;
}

.ae-btn.danger {
  color: var(--ae-danger);
  border-color: color-mix(in srgb, var(--ae-danger) 35%, transparent);
}

.ae-btn-icon {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 24px;
  height: 24px;
  padding: 0;
  border-radius: 5px;
  border: 1px solid transparent;
  background: transparent;
  color: var(--ae-muted-fg);
  cursor: pointer;
}

.ae-btn-icon:hover {
  background: var(--ae-muted);
  color: var(--ae-fg);
}

.ae-sessions {
  max-height: 30%;
  min-height: 76px;
  overflow-y: auto;
  border-bottom: 1px solid var(--ae-border);
  flex-shrink: 0;
}

.ae-sessions.collapsed {
  max-height: 0;
  min-height: 0;
  overflow: hidden;
  border-bottom: 0;
}

.ae-session-row {
  display: flex;
  flex-direction: column;
  gap: 2px;
  width: 100%;
  text-align: left;
  padding: 7px 10px;
  border: 0;
  border-bottom: 1px solid color-mix(in srgb, var(--ae-border) 50%, transparent);
  background: transparent;
  color: inherit;
  font: inherit;
  cursor: pointer;
}

.ae-session-row:hover {
  background: color-mix(in srgb, var(--ae-muted) 65%, transparent);
}

.ae-session-row.selected {
  background: color-mix(in srgb, var(--ae-accent) 13%, transparent);
}

.ae-row-line {
  display: flex;
  align-items: center;
  gap: 6px;
  min-width: 0;
}

.ae-row-title {
  font-weight: 600;
  font-size: 12px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  flex: 1;
}

.ae-row-sub {
  font-size: 11px;
  color: var(--ae-muted-fg);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.ae-dot {
  width: 7px;
  height: 7px;
  border-radius: 999px;
  flex-shrink: 0;
}
.ae-dot.running { background: var(--ae-accent); box-shadow: 0 0 0 2px color-mix(in srgb, var(--ae-accent) 25%, transparent); }
.ae-dot.waiting { background: var(--ae-warning); box-shadow: 0 0 0 2px color-mix(in srgb, var(--ae-warning) 28%, transparent); }
.ae-dot.idle { background: var(--ae-success); }
.ae-dot.error { background: var(--ae-danger); }
.ae-dot.closed { background: #6b7280; }

.ae-badge {
  display: inline-flex;
  align-items: center;
  gap: 3px;
  padding: 1px 6px;
  border-radius: 999px;
  font-size: 10px;
  font-weight: 500;
  background: var(--ae-muted);
  color: inherit;
  white-space: nowrap;
}
.ae-badge.running { background: color-mix(in srgb, var(--ae-accent) 20%, transparent); color: var(--ae-accent); }
.ae-badge.waiting { background: color-mix(in srgb, var(--ae-warning) 22%, transparent); color: var(--ae-warning); }
.ae-badge.error { background: color-mix(in srgb, var(--ae-danger) 20%, transparent); color: var(--ae-danger); }

.ae-detail {
  display: flex;
  flex-direction: column;
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

.ae-detail-head {
  padding: 8px 10px;
  border-bottom: 1px solid var(--ae-border);
  display: flex;
  flex-direction: column;
  gap: 5px;
  flex-shrink: 0;
}

.ae-meta {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 5px;
  font-size: 11px;
  color: var(--ae-muted-fg);
}

.ae-tabs {
  display: flex;
  align-items: center;
  gap: 4px;
  padding: 6px 10px;
  border-bottom: 1px solid color-mix(in srgb, var(--ae-border) 75%, transparent);
  flex-shrink: 0;
}

.ae-tab {
  border: 0;
  background: transparent;
  color: var(--ae-muted-fg);
  font: inherit;
  font-size: 11.5px;
  font-weight: 500;
  padding: 3px 8px;
  border-radius: 6px;
  cursor: pointer;
}
.ae-tab.active {
  color: var(--ae-fg);
  background: var(--ae-muted);
}

.ae-spacer { flex: 1; }

.ae-error-bar {
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 5px 10px;
  background: color-mix(in srgb, var(--ae-danger) 14%, transparent);
  border-bottom: 1px solid color-mix(in srgb, var(--ae-danger) 30%, transparent);
  font-size: 11px;
  color: var(--ae-danger);
  flex-shrink: 0;
}

.ae-confirm {
  display: flex;
  align-items: flex-start;
  gap: 7px;
  padding: 7px 10px;
  background: color-mix(in srgb, var(--ae-warning) 14%, transparent);
  border-bottom: 1px solid color-mix(in srgb, var(--ae-warning) 35%, transparent);
  font-size: 11.5px;
  flex-shrink: 0;
}

.ae-scroller-wrap {
  position: relative;
  flex: 1;
  min-height: 0;
  overflow: hidden;
}

.ae-scroller {
  height: 100%;
  overflow-y: auto;
  padding: 12px 10px 20px;
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.ae-jump-btn {
  position: absolute;
  left: 50%;
  bottom: 12px;
  transform: translateX(-50%);
  display: inline-flex;
  align-items: center;
  gap: 4px;
  height: 28px;
  padding: 0 11px;
  border-radius: 999px;
  border: 1px solid var(--ae-border);
  background: var(--ae-card);
  backdrop-filter: blur(8px);
  color: var(--ae-fg);
  font: inherit;
  font-size: 11px;
  font-weight: 500;
  cursor: pointer;
  box-shadow: 0 4px 12px rgba(0, 0, 0, 0.22);
}

.ae-msg {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.ae-msg.user {
  align-items: flex-end;
}

.ae-msg-role {
  font-size: 10px;
  font-weight: 600;
  text-transform: uppercase;
  letter-spacing: 0.04em;
  color: var(--ae-muted-fg);
  padding: 0 2px;
}

.ae-user-bubble {
  max-width: 92%;
  padding: 8px 11px;
  border-radius: 10px 10px 2px 10px;
  background: color-mix(in srgb, var(--ae-accent) 14%, transparent);
  border: 1px solid color-mix(in srgb, var(--ae-accent) 26%, transparent);
  white-space: pre-wrap;
  word-break: break-word;
  font-size: 12.5px;
}

.ae-agent-text {
  white-space: pre-wrap;
  word-break: break-word;
  font-size: 12.5px;
  padding: 2px 2px;
}

.ae-trace {
  border: 1px solid var(--ae-border);
  border-radius: var(--ae-radius);
  background: var(--ae-card);
  overflow: hidden;
}

.ae-trace-trigger {
  width: 100%;
  display: flex;
  align-items: center;
  gap: 6px;
  padding: 6px 9px;
  border: 0;
  background: transparent;
  color: var(--ae-muted-fg);
  font: inherit;
  font-size: 11.5px;
  font-weight: 500;
  cursor: pointer;
  text-align: left;
}

.ae-trace-trigger:hover {
  background: color-mix(in srgb, var(--ae-muted) 55%, transparent);
  color: var(--ae-fg);
}

.ae-trace-body {
  border-top: 1px solid color-mix(in srgb, var(--ae-border) 65%, transparent);
  padding: 6px 8px;
  display: flex;
  flex-direction: column;
  gap: 5px;
}

.ae-step {
  border: 1px solid color-mix(in srgb, var(--ae-border) 70%, transparent);
  border-radius: 6px;
  background: color-mix(in srgb, var(--ae-bg) 55%, transparent);
  overflow: hidden;
}

.ae-step-head {
  display: flex;
  align-items: center;
  gap: 6px;
  width: 100%;
  padding: 5px 8px;
  border: 0;
  background: transparent;
  color: inherit;
  font: inherit;
  font-size: 11.5px;
  text-align: left;
  cursor: pointer;
}

.ae-step-head:hover {
  background: color-mix(in srgb, var(--ae-muted) 50%, transparent);
}

.ae-step-name {
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-family: var(--ae-mono);
  font-size: 11px;
}

.ae-step-body {
  border-top: 1px solid color-mix(in srgb, var(--ae-border) 55%, transparent);
  padding: 6px 8px;
  position: relative;
}

.ae-code {
  margin: 0;
  white-space: pre-wrap;
  word-break: break-word;
  font-family: var(--ae-mono);
  font-size: 11px;
  line-height: 1.45;
  color: inherit;
}

.ae-reasoning-text {
  margin: 0;
  white-space: pre-wrap;
  word-break: break-word;
  font-size: 11.5px;
  color: var(--ae-muted-fg);
  font-style: italic;
}

.ae-event {
  border-left: 2px solid var(--ae-border);
  padding: 4px 8px;
  font-size: 11.5px;
  white-space: pre-wrap;
  word-break: break-word;
}
.ae-event.tool_call { border-left-color: var(--ae-accent); }
.ae-event.thought_delta { border-left-color: #a855f7; color: var(--ae-muted-fg); font-style: italic; }
.ae-event.error { border-left-color: var(--ae-danger); color: var(--ae-danger); }
.ae-event.done { border-left-color: var(--ae-success); }

.ae-empty {
  padding: 20px 12px;
  text-align: center;
  color: var(--ae-muted-fg);
  font-size: 12px;
}
`;
