// src/service/main.ts
import { createHash as createHash2 } from "node:crypto";
import { existsSync as existsSync4, mkdirSync as mkdirSync2, watch } from "node:fs";
import http from "node:http";
import path4 from "node:path";
import { pathToFileURL } from "node:url";

// node_modules/@openchamber/sdk/dist/api-version.js
var OPENCHAMBER_SDK_CHANNEL = "openchamber.sdk";
var OPENCHAMBER_SDK_API_VERSION = 1;
var OPENCHAMBER_SDK_MANIFEST_API_VERSIONS = [1];
// node_modules/@openchamber/sdk/dist/scrollbar-style.js
var GUEST_SCROLLING_ATTRIBUTE = "data-oc-scrolling";
var GUEST_SCROLLBAR_CSS = `
:root {
  /* Quiet at rest like the app's own thumbs; hover gives a clear grab target. */
  --oc-scrollbar-thumb: color-mix(in srgb, var(--oc-muted, currentColor) 18%, transparent);
  --oc-scrollbar-thumb-hover: color-mix(in srgb, var(--oc-muted, currentColor) 36%, transparent);
  scrollbar-gutter: stable;
}
* {
  scrollbar-width: thin;
  scrollbar-color: transparent transparent;
}
:hover, [${GUEST_SCROLLING_ATTRIBUTE}] {
  scrollbar-color: var(--oc-scrollbar-thumb) transparent;
}
/* Chromium's standard scrollbar properties otherwise override its pseudo-elements. */
@supports selector(::-webkit-scrollbar) {
  *, :hover, [${GUEST_SCROLLING_ATTRIBUTE}] { scrollbar-width: auto; scrollbar-color: auto; }
  ::-webkit-scrollbar { width: 6px; height: 6px; background: transparent; }
  ::-webkit-scrollbar-track { background: transparent; }
  ::-webkit-scrollbar-thumb {
    background: transparent;
    border-radius: 999px;
    min-width: 24px;
    min-height: 24px;
  }
  :hover::-webkit-scrollbar-thumb, [${GUEST_SCROLLING_ATTRIBUTE}]::-webkit-scrollbar-thumb { background: var(--oc-scrollbar-thumb); }
  ::-webkit-scrollbar-thumb:hover { background: var(--oc-scrollbar-thumb-hover); }
  ::-webkit-scrollbar-corner { background: transparent; }
  ::-webkit-scrollbar-button { display: none; width: 0; height: 0; }
}
@media (forced-colors: active) {
  *, :hover, [${GUEST_SCROLLING_ATTRIBUTE}] { scrollbar-color: auto; }
  ::-webkit-scrollbar-thumb, ::-webkit-scrollbar-thumb:hover { background: CanvasText; }
}
`;
function installGuestScrollbarActivity(doc) {
  const root = doc.documentElement;
  if (root.hasAttribute("data-oc-scrollbar-activity"))
    return;
  root.setAttribute("data-oc-scrollbar-activity", "");
  const timers = new WeakMap;
  doc.addEventListener("scroll", (event) => {
    const target = event.target === doc ? root : event.target;
    if (!(target instanceof Element))
      return;
    if (!target.hasAttribute("data-oc-scrolling"))
      target.setAttribute("data-oc-scrolling", "");
    const pending = timers.get(target);
    if (pending !== undefined)
      clearTimeout(pending);
    timers.set(target, setTimeout(() => {
      timers.delete(target);
      target.removeAttribute("data-oc-scrolling");
    }, 1000));
  }, { capture: true, passive: true });
}
var GUEST_SCROLLBAR_SCRIPT = `(${installGuestScrollbarActivity.toString()})(document);`;
// node_modules/@openchamber/sdk/dist/workspace.js
var GUEST_PROJECT_ICON_DATA_URL_MAX = 400000;
var GUEST_STORAGE_KEY_MAX = 128;
var GUEST_STORAGE_VALUE_BYTES = 65536;
var GUEST_STORAGE_KEYS_MAX = 2000;
// node_modules/@openchamber/sdk/dist/shells.js
var GUEST_SHELL_ID_MAX = 128;
var GUEST_SHELLS_MAX = 200;
var GUEST_SHELL_OUTPUT_TAIL_MAX = 65536;
var GUEST_SHELL_END_STATUSES = ["exited", "timeout", "killed", "stopped", "unknown"];
// node_modules/@openchamber/sdk/dist/knowledge.js
var GUEST_KNOWLEDGE_LIST_MAX = 200;
var GUEST_KNOWLEDGE_ID_MAX = 1024;
// node_modules/@openchamber/sdk/dist/workflows.js
var GUEST_WORKFLOW_RUNS_MAX = 100;
var GUEST_WORKFLOW_AGENTS_MAX = 100;
var GUEST_WORKFLOW_PHASES_MAX = 100;
var GUEST_WORKFLOW_ID_MAX = 1024;
var GUEST_WORKFLOW_NAME_MAX = 64;
var GUEST_WORKFLOW_DESCRIPTION_MAX = 500;
var GUEST_WORKFLOW_PHASE_TITLE_MAX = 120;
var GUEST_WORKFLOW_RUN_STATES = ["awaiting-approval", "running", "waiting", "completed", "failed", "stopped", "declined"];
var GUEST_WORKFLOW_AGENT_STATES = ["queued", "running", "completed", "failed", "stopped"];
// node_modules/@openchamber/sdk/dist/inline-widgets.js
var GUEST_INLINE_WIDGETS_MAX = 8;
var GUEST_INLINE_WIDGET_ARGS_MAX = 4;
var GUEST_INLINE_WIDGET_PARTS_MAX = 16;
var GUEST_INLINE_WIDGET_TEXT_MAX = 120;
var GUEST_INLINE_WIDGET_LABEL_MAX = 40;
var GUEST_INLINE_WIDGET_URL_MAX = 2048;
var GUEST_INLINE_WIDGET_BODY_MAX = 4000;
var GUEST_INLINE_WIDGET_LINK_VALUES = ["id", "url"];
var PLACEHOLDER = /\{([a-z][A-Za-z0-9]{0,31})\}/g;
var inlineWidgetPlaceholders = (value) => Array.from(value.matchAll(PLACEHOLDER), (match) => match[1] ?? "");
// node_modules/@openchamber/sdk/dist/microphone.js
var GUEST_MICROPHONE_SAMPLE_RATE_MIN = 8000;
var GUEST_MICROPHONE_SAMPLE_RATE_MAX = 192000;
var GUEST_MICROPHONE_FRAME_MAX = 16384;
var GUEST_MICROPHONE_END_REASONS = ["revoked", "device-lost"];
// node_modules/@openchamber/sdk/dist/status-controls.js
var GUEST_STATUS_CONTROLS_MAX = 4;
var GUEST_STATUS_CONTROL_ID = /^[a-z][a-z0-9-]{0,39}$/;
var GUEST_STATUS_CONTROL_LABEL_MAX = 60;
var GUEST_STATUS_CONTROL_OPTIONS_MAX = 16;
var GUEST_STATUS_CONTROL_VALUE_MAX = 80;
// node_modules/@openchamber/sdk/dist/status-summary.js
var GUEST_STATUS_SUMMARY_MAX = 60;
// node_modules/@openchamber/sdk/dist/status-view.js
var GUEST_STATUS_SOURCE_INTERVAL_MIN = 1000;
var GUEST_STATUS_SOURCE_INTERVAL_MAX = 60000;
var GUEST_STATUS_VIEW_ROWS_MAX = 16;
var GUEST_STATUS_VIEW_ACTIONS_MAX = 2;
var GUEST_STATUS_VIEW_CHIPS_MAX = 6;
var GUEST_STATUS_VIEW_CHART_POINTS_MAX = 120;
var GUEST_STATUS_VIEW_SEGMENTS_MIN = 2;
var GUEST_STATUS_VIEW_SEGMENTS_MAX = 4;
var GUEST_STATUS_VIEW_TEXT_MAX = 200;
var GUEST_STATUS_VIEW_NOTE_MAX = 300;
var GUEST_STATUS_VIEW_ICON = /^[a-z0-9][a-z0-9-]{0,39}$/;
// node_modules/@openchamber/sdk/dist/host-version.js
var OPENCHAMBER_ENGINE_PATTERN = /^(>=)?\d+\.\d+\.\d+$/;
// node_modules/@openchamber/sdk/dist/capabilities.js
var DECLARED_GUEST_CAPABILITIES = ["prompt", "sessions", "files", "model", "shells", "knowledge", "workflows", "microphone", "notify"];
// node_modules/@openchamber/sdk/dist/external-addresses.js
var GUEST_URL_SCHEMES_MAX = 8;
var URL_SCHEME = /^[a-z][a-z0-9+.-]{1,31}$/;
var RESERVED_URL_SCHEMES = [
  "http",
  "https",
  "mailto",
  "tel",
  "sms",
  "callto",
  "cid",
  "xmpp",
  "irc",
  "news",
  "nntp",
  "feed",
  "webcal",
  "javascript",
  "data",
  "vbscript",
  "blob",
  "filesystem",
  "about",
  "chrome",
  "chrome-extension",
  "devtools",
  "moz-extension",
  "ms-browser-extension",
  "file",
  "ws",
  "wss",
  "ftp",
  "ftps",
  "intent",
  "ms-msdt",
  "search-ms",
  "search",
  "shell",
  "openchamber",
  "openchamber-ui",
  "capacitor"
];
var isAppUrlScheme = (scheme) => URL_SCHEME.test(scheme) && !RESERVED_URL_SCHEMES.includes(scheme);
var APPROVABLE_HOSTNAME = /^[a-z0-9-]+(?:\.[a-z0-9-]+)+$/;
var isApprovableOrigin = (value) => {
  if (!isHttpsOrigin(value))
    return false;
  return APPROVABLE_HOSTNAME.test(new URL(value).hostname);
};
var isHttpsOrigin = (value) => {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" && parsed.username === "" && parsed.password === "" && parsed.pathname === "/" && parsed.search === "" && parsed.hash === "" && value === parsed.origin;
  } catch {
    return false;
  }
};

// node_modules/@openchamber/sdk/dist/manifest.js
var PANEL_ID = /^[a-z][a-z0-9-]*$/;
var GUEST_SURFACE_DOCKS = ["top", "bottom", "left", "right"];
var GUEST_SURFACE_DOCK_SIZE_MIN = 24;
var GUEST_SURFACE_DOCK_SIZE_MAX = 480;
var GUEST_STATUS_SECTION_TITLE_MAX = 60;
var GUEST_STATUS_SECTION_HEIGHT_MIN = 24;
var GUEST_STATUS_SECTION_HEIGHT_MAX = 480;
var GUEST_ACTIONS_MAX = 8;
var GUEST_ACTION_LABEL_MAX = 40;
var GUEST_COMMANDS_MAX = 8;
var GUEST_COMMAND_DESCRIPTION_MAX = 80;
var GUEST_COMMAND_NAME = /^[a-z][a-z0-9-]{0,23}$/;
var GUEST_PROVIDER_LOGOS_MAX = 256;
var GUEST_PROVIDER_LOGO_BYTES_MAX = 1024 * 1024;
var GUEST_TOOLS_MAX = 16;
var GUEST_TOOL_MATCH_MAX = 128;
var GUEST_TOOL_MATCH = /^[A-Za-z0-9_.:-]+\*?$/;
var GUEST_TOOL_NAME_MAX = 40;
var GUEST_TOOL_TEMPLATE_MAX = 200;
var GUEST_TOOL_LANGUAGE_MAX = 32;
var GUEST_TOOL_COLUMNS_MAX = 16;
var GUEST_TOOL_COLUMN_MAX = 64;
var GUEST_TOOL_CARD_FIELDS_MAX = 8;
var GUEST_TOOL_CARD_TONES_MAX = 16;
var GUEST_TOOL_CARD_TONE_KEY_MAX = 64;
var GUEST_TOOL_OUTPUTS = ["auto", "text", "json", "markdown", "code", "table", "card"];
var GUEST_TONES = ["neutral", "info", "success", "warning", "error"];
var guestToolPlaceholderPattern = (roots) => new RegExp(`\\{(${roots.join("|")})((?:\\.[A-Za-z0-9_-]+)*)\\}`, "g");
var GUEST_TOOL_CARD_TEMPLATE_ROOTS = ["input", "output", "metadata", "settings"];
var guestToolLinkSettingIds = (tools) => {
  const ids = new Set;
  for (const tool of tools ?? []) {
    for (const match of (tool.card?.link?.url ?? "").matchAll(guestToolPlaceholderPattern(["settings"]))) {
      if (match[2])
        ids.add(match[2].slice(1));
    }
  }
  return [...ids];
};
var resolveIntegrationAuth = (integration) => {
  const kinds = [Boolean(integration.oauth), Boolean(integration.token), Boolean(integration.host)].filter(Boolean).length;
  if (kinds !== 1) {
    return null;
  }
  if (integration.host)
    return "host";
  return integration.oauth ? "oauth" : "token";
};
var GUEST_SERVICE_PROVIDES = ["browser", "source-control", "notifications", "tracker", "quota", "opencode"];
var SOURCE_CONTROL_GUEST_ID_MAX = 28;
var NOTIFICATIONS_GUEST_ID_MAX = 28;
var QUOTA_GUEST_ID_MAX = 28;
var QUOTA_PROVIDERS_MAX = 16;
var OPENCODE_PROVIDER_ID = /^[a-z0-9][a-z0-9._-]{0,63}$/;
var isOpenCodeProviderId = (value) => OPENCODE_PROVIDER_ID.test(value);
var TRACKER_GUEST_ID_MAX = 28;
var TRACKER_URL_TEMPLATES_MAX = 8;
var TRACKER_URL_TEMPLATE_MAX = 256;
var TRACKER_URL_TOKENS = ["{id}", "{segment}", "{segments+}"];
var TRACKER_URL_TEMPLATE_LITERAL = /^[A-Za-z0-9._~-]+$/;
var TRACKER_URL_TOKEN_SET = new Set(TRACKER_URL_TOKENS);
var TRACKER_QUERY_TEMPLATE = /^([A-Za-z0-9_.-]{1,64})=\{id\}$/;
var isTrackerUrlTemplate = (value) => {
  if (!value.startsWith("/") || value.length > TRACKER_URL_TEMPLATE_MAX)
    return false;
  const queryAt = value.indexOf("?");
  const pathPart = queryAt === -1 ? value : value.slice(0, queryAt);
  const queryPart = queryAt === -1 ? null : value.slice(queryAt + 1);
  const segments = pathPart === "/" ? [] : pathPart.slice(1).split("/");
  if (segments.some((segment) => segment === "." || segment === ".."))
    return false;
  if (segments.some((segment) => !TRACKER_URL_TOKEN_SET.has(segment) && !TRACKER_URL_TEMPLATE_LITERAL.test(segment)))
    return false;
  const count = (token) => segments.filter((segment) => segment === token).length;
  if (count("{segments+}") > 1)
    return false;
  if (queryPart === null)
    return count("{id}") === 1;
  return TRACKER_QUERY_TEMPLATE.test(queryPart) && count("{id}") === 0;
};
var TRACKER_BASE_STATE_FILTERS = ["open", "all"];
var TRACKER_STATE_FILTERS_MAX = 16;
var TRACKER_IDENTIFIER_KINDS = ["key-number", "number", "short-code"];
var SOURCE_CONTROL_DEFAULT_INSTANCES_MAX = 4;
var SOURCE_CONTROL_URL_TEMPLATES_MAX = 8;
var SOURCE_CONTROL_URL_TEMPLATE_MAX = 256;
var SOURCE_CONTROL_URL_TOKENS = ["{owner}", "{namespace+}", "{repo}", "{number}"];
var GUEST_ORIGINS_MAX = 8;
var GUEST_FILESYSTEM_PATTERNS_MAX = 16;
var GUEST_FILESYSTEM_PATTERN_MAX = 256;
var isGuestFilesystemPattern = (value) => {
  if (value.length === 0 || value.length > GUEST_FILESYSTEM_PATTERN_MAX) {
    return false;
  }
  if (value.includes("\x00") || value.includes("\\")) {
    return false;
  }
  if (!value.startsWith("/") && !value.startsWith("~/")) {
    return false;
  }
  const segments = value.split("/").slice(1);
  return !segments.some((segment) => segment === "" || segment === "..");
};
var GUEST_MENTIONS_LABEL_MAX = 40;
var GUEST_LINK_KEYS_MAX = 8;
var GUEST_LINK_KEY = /^[A-Z][A-Z0-9_]{0,31}$/;
var GUEST_LINK_ACTIONS = ["open", "attach"];
var GUEST_BLOCK_NAME = /^[A-Z][A-Za-z0-9]{1,31}$/;
var GUEST_BLOCK_ARG_NAME = /^[a-z][A-Za-z0-9]{0,31}$/;
var GUEST_BLOCKS_MAX = 4;
var GUEST_BLOCK_ARGS_MAX = 8;
var GUEST_BLOCK_DESCRIPTION_MAX = 120;
var GUEST_BLOCK_HEIGHT_MAX = 960;
var hasGuestPage = (contributes) => Boolean(contributes.panel.entry);
var isSafeAssetPath = (value) => {
  if (value.includes("\x00") || value.includes("\\") || value.startsWith("/") || value.includes("://")) {
    return false;
  }
  const segments = value.split("/");
  if (segments.some((segment) => segment === "" || segment === "." || segment === "..")) {
    return false;
  }
  return /^[a-zA-Z0-9][a-zA-Z0-9._/-]*$/.test(value);
};
var isGuestPackageSvgIcon = (value) => isSafeAssetPath(value) && value.toLowerCase().endsWith(".svg");
var isGuestIcon = (value) => PANEL_ID.test(value) || isGuestPackageSvgIcon(value);
var isGuestProviderLogoPath = (value) => isSafeAssetPath(value) && /\.(?:svg|png)$/i.test(value);
// node_modules/@openchamber/sdk/dist/links.js
var WILDCARD_PREFIX = "https://*.";
var isHttpsUrl = (value) => {
  try {
    const parsed = new URL(value);
    return parsed.protocol === "https:" && parsed.username === "" && parsed.password === "";
  } catch {
    return false;
  }
};
var isBuildableLinkTemplate = (template) => isTrackerUrlTemplate(template) && !template.includes("{segment}") && !template.includes("{segments+}");
var isWildcardLinkOrigin = (origin) => origin.startsWith(WILDCARD_PREFIX);
var linkOriginValidator = (isExactOrigin) => (value) => {
  if (!isWildcardLinkOrigin(value))
    return isExactOrigin(value);
  const apex = `https://${value.slice(WILDCARD_PREFIX.length)}`;
  return isExactOrigin(apex) && new URL(apex).port === "";
};
// node_modules/@openchamber/sdk/dist/session-events.js
var GUEST_SESSION_EVENT_TYPES = [
  "turn-finished",
  "turn-failed",
  "permission-asked",
  "question-asked",
  "turn-started",
  "session-created",
  "session-archived",
  "session-deleted"
];
var SESSION_EVENTS_IDLE_MS = 10 * 60000;
var SESSION_EVENT_ERROR_MAX = 2000;
var EVENT_TYPES = new Set(GUEST_SESSION_EVENT_TYPES);
// node_modules/@openchamber/sdk/dist/service-host.js
var SERVICE_HOST_PATH = "/service/call";
var OPENCHAMBER_HOST_CALLBACK_URL_ENV = "OPENCHAMBER_HOST_CALLBACK_URL";
var SERVICE_PROMPT_MAX = 64000;
var SERVICE_INSTRUCTIONS_MAX = 4096;
var SERVICE_EVENT_TOPIC_MAX = 64;
var SERVICE_STATUS_MESSAGE_MAX = 200;
var SERVICE_MARK_TEXT_MAX = 200;
var SERVICE_MARK_URL_MAX = 2048;
var SERVICE_HOST_TIMEOUT_MS = 30000;
var SERVICE_SCHEDULE_IDLE_MS = 10 * 60000;
var SERVICE_SCHEDULE_MAX = 8;
var SERVICE_SCHEDULE_CRON_MAX = 64;
var SERVICE_SCHEDULE_TIMEZONE_MAX = 64;
var isServiceScheduleCron = (value) => value.length <= SERVICE_SCHEDULE_CRON_MAX && /^[A-Za-z0-9*/,\-?]+(?: +[A-Za-z0-9*/,\-?]+){4}$/.test(value);
var MENTIONS_IDLE_MS = 10 * 60000;
var MENTION_TITLE_MAX = 120;
var MENTION_ID_MAX = 256;
var MENTION_TEXT_MAX = 16000;
var SERVICE_ANSWER_MESSAGE_MAX = 2000;
class ServiceHostError extends Error {
  code;
  status;
  constructor(message, code, status) {
    super(message);
    this.name = "ServiceHostError";
    this.code = code;
    this.status = status;
  }
}
var createServiceHost = ({ env }) => {
  const call = async (method, input) => {
    const base = env[OPENCHAMBER_HOST_CALLBACK_URL_ENV];
    const token = env.OPENCHAMBER_SERVICE_TOKEN;
    if (!base || !token)
      throw new ServiceHostError("This service was not started by OpenChamber.", "HOST_UNAVAILABLE", 0);
    let response;
    try {
      response = await fetch(`${base.replace(/\/+$/, "")}${SERVICE_HOST_PATH}`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ method, input }),
        signal: AbortSignal.timeout(SERVICE_HOST_TIMEOUT_MS)
      });
    } catch {
      throw new ServiceHostError("OpenChamber did not answer.", "HOST_UNAVAILABLE", 0);
    }
    const body = await response.json().catch(() => null);
    if (response.ok && body?.result !== undefined)
      return body.result;
    throw new ServiceHostError(body?.error?.message ?? `OpenChamber answered HTTP ${response.status}.`, body?.error?.code ?? "HOST_UNAVAILABLE", response.status);
  };
  return {
    sessions: {
      start: (input) => call("sessions.start", input),
      send: (sessionId, prompt) => call("sessions.send", { sessionId, prompt }),
      retry: (sessionId) => call("sessions.retry", { sessionId }),
      status: (sessionId) => call("sessions.status", { sessionId }),
      lastReply: (sessionId) => call("sessions.lastReply", { sessionId }),
      stop: (sessionId) => call("sessions.stop", { sessionId }),
      answerPermission: (sessionId, requestId, answer) => call("sessions.answerPermission", { sessionId, requestId, ...answer }),
      answerForm: (sessionId, formId, values, message) => call("sessions.answerForm", { sessionId, formId, values, ...message === undefined ? {} : { message } })
    },
    setInstructions: (directory, text) => call("instructions.set", { directory, text }),
    emit: (topic, data) => call("panels.emit", { topic, data }),
    readSettings: () => call("settings.read", {}).then(({ settings }) => settings),
    readLocale: () => call("locale.read", {}).then(({ locale }) => locale),
    opencodePlugin: {
      getOptions: () => call("opencodePlugin.getOptions", {}),
      setOptions: (options, update) => {
        const input = { options };
        if (update?.unset !== undefined)
          input.unset = update.unset;
        if (update?.replace !== undefined)
          input.replace = update.replace;
        return call("opencodePlugin.setOptions", input);
      }
    },
    needsConfiguration: (message) => call("status.set", { needsConfiguration: message }),
    setMark: (target, mark) => call("marks.set", { target, mark }),
    notify: (input) => call("notifications.send", input),
    providerAccounts: {
      list: () => call("providerAccounts.list", {}).then(({ providers }) => providers),
      activate: (input) => call("providerAccounts.activate", input)
    }
  };
};
// node_modules/@openchamber/sdk/dist/waits.js
var GUEST_WAITS_MAX = 8;
var GUEST_WAIT_ID = /^[a-z][a-z0-9-]{0,31}$/;
var GUEST_WAIT_TITLE_MAX = 40;
var GUEST_WAIT_DESCRIPTION_MAX = 200;
var GUEST_WAIT_PARAMS_MAX = 8;
var GUEST_WAIT_PARAM_NAME = /^[a-zA-Z][a-zA-Z0-9_]{0,31}$/;
var GUEST_WAIT_PARAM_DESCRIPTION_MAX = 200;
var GUEST_WAIT_PARAM_TYPES = ["string", "number", "boolean"];
var WAIT_CHECK_INTERVAL_MIN = 1e4;
var WAIT_CHECK_INTERVAL_MAX = 3600000;
var WAIT_STATE_MAX = 4096;
var WAIT_SUMMARY_MAX = 2000;
var WAIT_LABEL_MAX = 80;
var WAIT_ERROR_MAX = 2000;
// node_modules/@openchamber/sdk/dist/icon-packs.js
var GUEST_ICON_PACKS_MAX = 8;
var GUEST_ICON_PACK_ICONS_MAX = 256;
var ICON_PACK_KEY = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,127}$/;
var parseGuestIconRef = (value) => {
  const [extensionId, packId, iconId, extra] = value.split(":", 4);
  if (!extensionId || !packId || !iconId || extra !== undefined)
    return null;
  return PANEL_ID.test(extensionId) && ICON_PACK_KEY.test(packId) && ICON_PACK_KEY.test(iconId) ? { extensionId, packId, iconId } : null;
};
// node_modules/@openchamber/sdk/dist/file-editor.js
var GUEST_FILE_EDITORS_MAX = 8;
var GUEST_FILE_EDITOR_TITLE_MAX = 60;
var GUEST_FILE_EDITOR_PATTERNS_MAX = 16;
var GUEST_FILE_EDITOR_PATTERN_MAX = 128;
var GUEST_FILE_EDITOR_CONTENT_MAX = 20000000;
var GUEST_FILE_EDITOR_VERSION_MAX = 256;
var isFileEditorPattern = (value) => value.length > 0 && value.length <= GUEST_FILE_EDITOR_PATTERN_MAX && !/[/\\\0]/.test(value) && /[^*?]/.test(value);
var patternExpressions = new Map;
// node_modules/@openchamber/sdk/dist/model-picker.js
var GUEST_MODEL_PROVIDER_ID_MAX = 128;
var GUEST_MODEL_ID_MAX = 256;

// node_modules/@openchamber/sdk/dist/notify.js
var GUEST_NOTIFY_TITLE_MAX = 120;
var GUEST_NOTIFY_BODY_MAX = 500;
var GUEST_NOTIFY_TAG_MAX = 128;

// node_modules/@openchamber/sdk/dist/opencode-plugin.js
var GUEST_OPENCODE_PLUGIN_OPTIONS_MAX = 32;
var GUEST_OPENCODE_PLUGIN_OPTION_ID = /^[A-Za-z][A-Za-z0-9_.-]{0,63}$/;
var GUEST_OPENCODE_PLUGIN_OPTION_LABEL_MAX = 64;
var GUEST_OPENCODE_PLUGIN_OPTION_DESCRIPTION_MAX = 240;
var GUEST_OPENCODE_PLUGIN_OPTION_PLACEHOLDER_MAX = 128;
var GUEST_OPENCODE_PLUGIN_OPTION_CHOICES_MAX = 32;
var GUEST_OPENCODE_PLUGIN_OPTION_CHOICE_VALUE_MAX = 128;
var GUEST_OPENCODE_PLUGIN_OPTION_TYPES = ["string", "number", "boolean", "select"];
var GUEST_OPENCODE_PLUGIN_OPTIONS_BYTES_MAX = 65536;
var GUEST_OPENCODE_PLUGIN_OPTION_SUBSTITUTION = /\{(?:file|env):/;
var RESERVED_OPTION_KEYS = new Set(["prototype", "constructor"]);
var isStringPrimitive = (value) => value !== null && value !== undefined && Object(value) !== value && String(value) === value;
var isSafePluginOptionKey = (key) => isStringPrimitive(key) && GUEST_OPENCODE_PLUGIN_OPTION_ID.test(key) && !RESERVED_OPTION_KEYS.has(key);

// node_modules/@openchamber/sdk/dist/popover.js
var GUEST_POPOVER_ID = /^[A-Za-z0-9_-]{1,80}$/;
var GUEST_POPOVER_COORDINATE_MAX = 1e5;
var GUEST_POPOVER_WIDTH_MIN = 160;
var GUEST_POPOVER_WIDTH_MAX = 640;
var GUEST_POPOVER_HEIGHT_MIN = 48;
var GUEST_POPOVER_HEIGHT_MAX = 480;
var GUEST_POPOVER_DATA_MAX = 16000;
var GUEST_POPOVER_DATA_DEPTH_MAX = 32;
var GUEST_POPOVER_SIDES = ["left", "right", "top", "bottom"];
var GUEST_POPOVER_CLOSE_REASONS = ["escape", "outside", "anchor", "owner", "closed", "replaced"];

// node_modules/@openchamber/sdk/dist/navigation.js
var PROJECT_KNOWLEDGE_TABS = ["notes", "todos", "plans"];
var GUEST_COMMIT_SHA = /^[0-9a-f]{7,64}$/i;
var GUEST_WALKTHROUGH_BASE_MAX = 255;

// node_modules/@openchamber/sdk/dist/page-dirty.js
var GUEST_PAGE_DIRTY_REASON_MAX = 200;

// node_modules/@openchamber/sdk/dist/contract.js
var START_SESSION_SENT = ["sent", "no-model", "skipped", "failed"];
var GUEST_BLOCK_ANSWER_MAX = 2000;
var SESSION_LIFECYCLE_PHASES = ["started", "completed", "failure"];
var GUEST_FILE_ENTRY_KINDS = ["file", "directory", "other"];
var GUEST_FILE_STAT_KINDS = ["file", "directory", "other", "missing"];
var DEVICE_FORM_FACTORS = ["phone", "tablet", "desktop"];
var DEVICE_POINTERS = ["coarse", "fine"];
var GUEST_TOAST_MAX = 500;
var GUEST_CLIPBOARD_TEXT_MAX = 32000;
var GUEST_COMPOSE_TEXT_MAX = 16000;
var GUEST_ATTACH_ID_MAX = 128;
var GUEST_ATTACH_TITLE_MAX = 200;
var GUEST_ATTACH_URL_MAX = 2000;
var GUEST_ATTACH_TEXT_MAX = 16000;
var GUEST_ATTACH_AUTHOR_MAX = 80;
var GUEST_ATTACH_BRANCH_MAX = 200;
var GUEST_ATTACH_DATA_MAX = 16000;
var GUEST_ACCOUNT_MAX = 200;
var GUEST_SESSION_MODEL_MAX = 200;
var GUEST_SESSION_AGENT_MAX = 80;
var GUEST_SETTING_VALUE_MAX = 2000;
var GUEST_REQUEST_PATH_MAX = 2000;
var GUEST_REQUEST_BODY_MAX = 64000;
var GUEST_REQUEST_RESPONSE_MAX = 8000000;
var GUEST_FILE_PATH_MAX = 1024;
var GUEST_FILE_CONTENT_MAX = 2000000;
var GUEST_FILE_LIST_MAX = 2000;
var GUEST_GENERATE_PROMPT_MAX = 64000;
var GUEST_GENERATE_SYSTEM_MAX = 8000;
var GUEST_GENERATE_OUTPUT_TOKENS_MAX = 4000;
var GUEST_GENERATE_TEXT_MAX = 256000;
var GUEST_GENERATE_LATE_KEEP_MS = 60 * 60000;
var GUEST_ITEM_MESSAGE_TEXT_MAX = 200000;
var GUEST_ITEM_SESSION_MAX = 2000000;
var GUEST_BADGE_MAX = 999;
var GUEST_FRAME_HEIGHT_MAX = 1e4;
var GUEST_RESOLVE_ERROR_MAX = 500;
var GUEST_TRACKER_ID_MAX = 1024;
var GUEST_TRACKER_QUERY_MAX = 512;
var GUEST_TRACKER_CURSOR_MAX = 2048;
var GUEST_TRACKER_STATE_MAX = 32;
var HOST_REQUEST_ERROR_CODES = [
  "HOST_UNAVAILABLE",
  "HOST_TIMEOUT",
  "HOST_REJECTED",
  "DISCONNECTED",
  "DISABLED",
  "BAD_PATH",
  "NO_INTEGRATION",
  "NO_SERVICE",
  "SERVICE_FAILED",
  "REQUEST_FAILED",
  "RESPONSE_TOO_LARGE",
  "NO_SESSION",
  "SESSION_BUSY",
  "NOT_GRANTED",
  "NO_DIRECTORY",
  "NOT_FOUND",
  "FILE_TOO_LARGE",
  "DENIED",
  "NO_MODEL",
  "MODEL_FAILED",
  "TOO_MANY_NOTIFICATIONS",
  "UNSUPPORTED"
];
var SERVICE_STATUS_VALUES = ["stopped", "starting", "ready", "failed"];
var hostRequestErrorCodeSet = new Set(HOST_REQUEST_ERROR_CODES);
var isHostRequestErrorCode = (value) => hostRequestErrorCodeSet.has(value);
var resolveHostRequestErrorCode = (value) => value && isHostRequestErrorCode(value) ? value : "HOST_REJECTED";
var isGuestFilePath = (value) => value.length > 0 && value.length <= GUEST_FILE_PATH_MAX && !value.includes("\x00") && !value.includes("\\");
var ATTACH_PROVIDER_ID = /^[a-z][a-z0-9-]*$/;
var SETTING_KEY = /^[a-z][a-z0-9-]*$/;
var isGuestRequestPath = (value) => {
  if (!value.startsWith("/") || value.includes("\x00") || value.includes("\\") || value.includes("://")) {
    return false;
  }
  if (value.length > GUEST_REQUEST_PATH_MAX) {
    return false;
  }
  const segments = value.split("/");
  return !segments.some((segment) => segment === "." || segment === "..");
};
var serviceStatusSet = new Set(SERVICE_STATUS_VALUES);
var fileStatKindSet = new Set(GUEST_FILE_STAT_KINDS);
var HOST_PUSH_TYPES = new Set([
  "workspace",
  "shells",
  "knowledge",
  "workflow-runs",
  "ready",
  "directory",
  "session",
  "connection",
  "settings",
  "opencode-plugin-options",
  "session-lifecycle",
  "item",
  "resolve",
  "action",
  "service-event",
  "status-control-event",
  "popover-closed",
  "file-open",
  "file-snapshot",
  "file-saved",
  "generate-late",
  "microphone-audio",
  "microphone-ended"
]);

// node_modules/@openchamber/sdk/dist/service-bytes.js
var GUEST_SERVICE_BYTES_MAX = 67108864;
// node_modules/@openchamber/sdk/dist/tracker-provider-items.js
var TRACKER_PROVIDER_LIST_MAX = 100;
var TRACKER_PROVIDER_FIELDS_MAX = 20;
var TRACKER_PROVIDER_FIELD_LABEL_MAX = 128;
var TRACKER_PROVIDER_FIELD_VALUE_MAX = 1024;
// node_modules/@openchamber/sdk/dist/open-items.js
var GUEST_ITEM_TOOL_MAX = 2048;
// node_modules/@openchamber/sdk/dist/service-providers.js
var BROWSER_CONTROL_ACTIONS = [
  "browser.open",
  "browser.snapshot",
  "browser.click",
  "browser.type",
  "browser.select",
  "browser.scroll",
  "browser.back",
  "browser.forward",
  "browser.inspect",
  "browser.capture",
  "browser.resize",
  "browser.close"
];
var BROWSER_PROVIDER_IDLE_MS = 10 * 60000;
var CONTROL_ACTIONS = new Set(BROWSER_CONTROL_ACTIONS);
var SOURCE_CONTROL_PROVIDER_METHODS = [
  "auth.verify",
  "auth.probe",
  "auth.status",
  "changeRequestStatus",
  "listChangeRequests",
  "changeRequestContext",
  "listIssues",
  "getIssue",
  "issueComments",
  "projectUpstream",
  "projectBranches",
  "listLabels",
  "listReviewerCandidates",
  "readChangeRequestPatch",
  "readChangeRequestFile",
  "liveSummaries",
  "readChangeRequestHead",
  "resolveChangeRequestSource",
  "reviewState",
  "mutation.resolveTarget",
  "mutation.perform",
  "mutation.reconcile"
];
var SOURCE_CONTROL_PROVIDER_RESPONSE_MAX = 8000000;
var SOURCE_CONTROL_PROVIDER_ERROR_MESSAGE_MAX = 2000;
var SOURCE_CONTROL_PROVIDER_IDLE_MS = 10 * 60000;
var SOURCE_CONTROL_PROVIDER_TARGET_MAX = 4096;
var SOURCE_CONTROL_OUTBOUND_METHODS = ["GET", "POST", "PUT", "PATCH", "DELETE"];
var SOURCE_CONTROL_OUTBOUND_REQUEST_HEADERS = ["accept", "content-type", "if-none-match", "range"];
var SOURCE_CONTROL_OUTBOUND_BODY_MAX = 1e6;
var NOTIFICATIONS_PROVIDER_METHODS = ["auth.verify", "auth.probe", "notify"];
var NOTIFICATIONS_PROVIDER_IDLE_MS = 10 * 60000;
var TRACKER_PROVIDER_METHODS = [
  "auth.probe",
  "auth.verify",
  "auth.status",
  "items.list",
  "items.get",
  "items.updateState",
  "items.liveSummaries",
  "states.list",
  "containers.list",
  "filters.list",
  "comments.create"
];
var TRACKER_PROVIDER_IDLE_MS = 10 * 60000;
var TRACKER_PROVIDER_LIVE_SUMMARIES_MAX = 50;
var TRACKER_PROVIDER_CONTAINERS_MAX = 500;
var TRACKER_PROVIDER_SAVED_FILTERS_MAX = 100;
var QUOTA_PROVIDER_METHODS = ["usage.read"];
var QUOTA_PROVIDER_ERROR_MESSAGE_MAX = 2000;
var QUOTA_PROVIDER_IDLE_MS = 10 * 60000;
var QUOTA_PROVIDER_WINDOWS_MAX = 32;
var QUOTA_PROVIDER_MODELS_MAX = 64;
var QUOTA_PROVIDER_NAME_MAX = 128;
var QUOTA_PROVIDER_LABEL_MAX = 128;
// node_modules/@openchamber/sdk/dist/tracker-provider-health.js
var TRACKER_PROVIDER_HEALTH_REASON_MAX = 256;
// node_modules/@openchamber/sdk/dist/service-surface.js
var SURFACE_FRAME_MIMES = ["image/jpeg", "image/png"];
var SURFACE_INPUT_BATCH_MAX = 256;
var SURFACE_TEXT_MAX = 64000;
var SURFACE_TITLE_MAX = 200;
var SURFACE_DIMENSION_MAX = 16384;
var SURFACE_CONTROLLERS = ["none", "agent", "user"];
var CONTROLLERS = new Set(SURFACE_CONTROLLERS);
// node_modules/zod/v4/core/util.js
function getEnumValues(entries) {
  const numericValues = Object.values(entries).filter((v) => typeof v === "number");
  const values = Object.entries(entries).filter(([k, _]) => numericValues.indexOf(+k) === -1).map(([_, v]) => v);
  return values;
}
function joinValues(array, separator = "|") {
  return array.map((val) => stringifyPrimitive(val)).join(separator);
}
function jsonStringifyReplacer(_, value) {
  if (typeof value === "bigint")
    return value.toString();
  return value;
}

class Cached {
  constructor(getter) {
    this._getter = getter;
    this._value = undefined;
  }
  get value() {
    const getter = this._getter;
    if (getter !== undefined) {
      this._value = getter();
      this._getter = undefined;
    }
    return this._value;
  }
}
function cached(getter) {
  return new Cached(getter);
}
function nullish(input) {
  return input === null || input === undefined;
}
function cleanRegex(source) {
  const start = source.startsWith("^") ? 1 : 0;
  const end = source.endsWith("$") ? source.length - 1 : source.length;
  return source.slice(start, end);
}
function floatSafeRemainder(val, step) {
  const ratio = val / step;
  const roundedRatio = Math.round(ratio);
  const tolerance = 4 * Number.EPSILON * Math.max(Math.abs(ratio), 1);
  if (Math.abs(ratio - roundedRatio) < tolerance)
    return 0;
  return ratio - roundedRatio;
}
var EVALUATING = /* @__PURE__ */ Symbol("evaluating");
function defineLazy(object, key, getter) {
  let value = undefined;
  Object.defineProperty(object, key, {
    get() {
      if (value === EVALUATING) {
        return;
      }
      if (value === undefined) {
        value = EVALUATING;
        value = getter();
      }
      return value;
    },
    set(v) {
      Object.defineProperty(object, key, {
        value: v
      });
    },
    configurable: true
  });
}
function assignProp(target, prop, value) {
  Object.defineProperty(target, prop, {
    value,
    writable: true,
    enumerable: true,
    configurable: true
  });
}
function rawShape(def) {
  const desc = Object.getOwnPropertyDescriptor(def, "shape");
  return desc?.get ? desc.get.raw : desc?.value;
}
function sourceShape(schema) {
  return rawShape(schema._zod.def) ?? schema._zod.def.shape;
}
function deferProp(target, key, getter) {
  Object.defineProperty(target, key, {
    get() {
      const value = getter();
      assignProp(this, key, value);
      return value;
    },
    enumerable: true,
    configurable: true
  });
}
function putProp(target, key, value) {
  if (key in target)
    assignProp(target, key, value);
  else
    target[key] = value;
}
function mirrorShape(target, source, keys, wrap) {
  const raw = sourceShape(source);
  for (const key of keys) {
    const desc = Object.getOwnPropertyDescriptor(raw, key);
    if (!desc.enumerable)
      continue;
    if (desc.get) {
      deferProp(target, key, () => {
        const value = source._zod.def.shape[key];
        return wrap ? wrap(value, key) : value;
      });
    } else
      putProp(target, key, wrap ? wrap(desc.value, key) : desc.value);
  }
}
function mirrorProps(target, source) {
  for (const key of Reflect.ownKeys(source)) {
    const desc = Object.getOwnPropertyDescriptor(source, key);
    if (!desc.enumerable)
      continue;
    if (desc.get)
      deferProp(target, key, () => source[key]);
    else
      putProp(target, key, desc.value);
  }
}
function mergeDefs(...defs) {
  const mergedDescriptors = {};
  for (const def of defs) {
    const descriptors = Object.getOwnPropertyDescriptors(def);
    Object.assign(mergedDescriptors, descriptors);
  }
  return Object.defineProperties({}, mergedDescriptors);
}
function esc(str) {
  return JSON.stringify(str);
}
function slugify(input) {
  return input.toLowerCase().trim().replace(/[^\w\s-]/g, "").replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "");
}
var captureStackTrace = "captureStackTrace" in Error ? Error.captureStackTrace : (..._args) => {};
function isObject(data) {
  return typeof data === "object" && data !== null && !Array.isArray(data);
}
var allowsEval = /* @__PURE__ */ cached(() => {
  if (globalConfig.jitless) {
    return false;
  }
  if (typeof navigator !== "undefined" && navigator?.userAgent?.includes("Cloudflare")) {
    return false;
  }
  try {
    const F = Function;
    new F("");
    return true;
  } catch (_) {
    return false;
  }
});
function isPlainObject(o) {
  if (isObject(o) === false)
    return false;
  const ctor = o.constructor;
  if (ctor === undefined)
    return true;
  if (typeof ctor !== "function")
    return true;
  const prot = ctor.prototype;
  if (isObject(prot) === false)
    return false;
  if (Object.prototype.hasOwnProperty.call(prot, "isPrototypeOf") === false) {
    return false;
  }
  return true;
}
function shallowClone(o) {
  if (isPlainObject(o))
    return { ...o };
  if (Array.isArray(o))
    return [...o];
  if (o instanceof Map)
    return new Map(o);
  if (o instanceof Set)
    return new Set(o);
  return o;
}
var propertyKeyTypes = /* @__PURE__ */ new Set(["string", "number", "symbol"]);
function escapeRegex(str) {
  return str.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}
function clone(inst, def, params) {
  const cl = new inst._zod.constr(def ?? inst._zod.def);
  if (!def || params?.parent)
    cl._zod.parent = inst;
  return cl;
}
function normalizeParams(_params) {
  const params = _params;
  if (!params)
    return {};
  if (typeof params === "string")
    return { error: () => params };
  if (params?.message !== undefined) {
    if (params?.error !== undefined)
      throw new Error("Cannot specify both `message` and `error` params");
    params.error = params.message;
  }
  delete params.message;
  if (typeof params.error === "string")
    return { ...params, error: () => params.error };
  return params;
}
function stringifyPrimitive(value) {
  if (typeof value === "bigint")
    return value.toString() + "n";
  if (typeof value === "string")
    return `"${value}"`;
  return `${value}`;
}
function optionalKeys(shape) {
  return Object.keys(shape).filter((k) => {
    return shape[k]._zod.optin !== undefined && shape[k]._zod.optout === "optional";
  });
}
var NUMBER_FORMAT_RANGES = /* @__PURE__ */ (() => ({
  safeint: [Number.MIN_SAFE_INTEGER, Number.MAX_SAFE_INTEGER],
  int32: [-2147483648, 2147483647],
  uint32: [0, 4294967295],
  float32: [-3.4028234663852886e38, 3.4028234663852886e38],
  float64: [-Number.MAX_VALUE, Number.MAX_VALUE]
}))();
var BIGINT_FORMAT_RANGES = {
  int64: [/* @__PURE__ */ BigInt("-9223372036854775808"), /* @__PURE__ */ BigInt("9223372036854775807")],
  uint64: [/* @__PURE__ */ BigInt(0), /* @__PURE__ */ BigInt("18446744073709551615")]
};
function pick(schema, mask) {
  const currDef = schema._zod.def;
  const checks = currDef.checks;
  const hasChecks = checks && checks.length > 0;
  if (hasChecks) {
    throw new Error(".pick() cannot be used on object schemas containing refinements");
  }
  const newShape = {};
  mirrorShape(newShape, schema, maskedKeys(schema, mask));
  return clone(schema, mergeDefs(currDef, { shape: newShape, checks: [] }));
}
function maskedKeys(schema, mask) {
  const raw = sourceShape(schema);
  const keys = [];
  for (const key of Reflect.ownKeys(mask)) {
    if (!Object.getOwnPropertyDescriptor(raw, key)?.enumerable) {
      throw new Error(`Unrecognized key: "${String(key)}"`);
    }
    if (mask[key])
      keys.push(key);
  }
  return keys;
}
function omit(schema, mask) {
  const currDef = schema._zod.def;
  const checks = currDef.checks;
  const hasChecks = checks && checks.length > 0;
  if (hasChecks) {
    throw new Error(".omit() cannot be used on object schemas containing refinements");
  }
  const omitted = new Set(maskedKeys(schema, mask));
  const newShape = {};
  mirrorShape(newShape, schema, Reflect.ownKeys(sourceShape(schema)).filter((key) => !omitted.has(key)));
  return clone(schema, mergeDefs(currDef, { shape: newShape, checks: [] }));
}
function extend(schema, shape) {
  if (!isPlainObject(shape)) {
    throw new Error("Invalid input to extend: expected a plain object");
  }
  const checks = schema._zod.def.checks;
  const hasChecks = checks && checks.length > 0;
  if (hasChecks) {
    const existingShape = sourceShape(schema);
    for (const key of Reflect.ownKeys(shape)) {
      if (Object.getOwnPropertyDescriptor(existingShape, key) !== undefined) {
        throw new Error("Cannot overwrite keys on object schemas containing refinements. Use `.safeExtend()` instead.");
      }
    }
  }
  return clone(schema, mergeDefs(schema._zod.def, { shape: extended(schema, shape) }));
}
function extended(schema, shape) {
  const newShape = {};
  mirrorShape(newShape, schema, Reflect.ownKeys(sourceShape(schema)));
  mirrorProps(newShape, shape);
  return newShape;
}
function safeExtend(schema, shape) {
  if (!isPlainObject(shape)) {
    throw new Error("Invalid input to safeExtend: expected a plain object");
  }
  return clone(schema, mergeDefs(schema._zod.def, { shape: extended(schema, shape) }));
}
function merge(a, b) {
  if (!b?._zod?.def) {
    throw new Error("Invalid input to merge: expected an object schema. To merge a plain shape, use `.extend()`.");
  }
  if (a._zod.def.checks?.length) {
    throw new Error(".merge() cannot be used on object schemas containing refinements. Use .safeExtend() instead.");
  }
  const newShape = {};
  mirrorShape(newShape, a, Reflect.ownKeys(sourceShape(a)));
  mirrorShape(newShape, b, Reflect.ownKeys(sourceShape(b)));
  const def = mergeDefs(a._zod.def, {
    shape: newShape,
    get catchall() {
      return b._zod.def.catchall;
    },
    checks: b._zod.def.checks ?? []
  });
  return clone(a, def);
}
function partial(Class, schema, mask, name = "partial") {
  const currDef = schema._zod.def;
  const checks = currDef.checks;
  const hasChecks = checks && checks.length > 0;
  if (hasChecks) {
    throw new Error(`.${name}() cannot be used on object schemas containing refinements`);
  }
  const selected = mask ? new Set(maskedKeys(schema, mask)) : undefined;
  const newShape = {};
  mirrorShape(newShape, schema, Reflect.ownKeys(sourceShape(schema)), Class && ((value, key) => selected && !selected.has(key) ? value : new Class({ type: "optional", innerType: value })));
  return clone(schema, mergeDefs(schema._zod.def, { shape: newShape, checks: [] }));
}
function required(Class, schema, mask) {
  const selected = mask ? new Set(maskedKeys(schema, mask)) : undefined;
  const newShape = {};
  mirrorShape(newShape, schema, Reflect.ownKeys(sourceShape(schema)), (value, key) => selected && !selected.has(key) ? value : new Class({ type: "nonoptional", innerType: value }));
  return clone(schema, mergeDefs(schema._zod.def, { shape: newShape }));
}
function aborted(x, startIndex = 0) {
  if (x.aborted === true)
    return true;
  for (let i = startIndex;i < x.issues.length; i++) {
    if (x.issues[i]?.continue !== true) {
      return true;
    }
  }
  return false;
}
function explicitlyAborted(x, startIndex = 0) {
  if (x.aborted === true)
    return true;
  for (let i = startIndex;i < x.issues.length; i++) {
    if (x.issues[i]?.continue === false) {
      return true;
    }
  }
  return false;
}
function prefixIssues(path, issues) {
  return issues.map((iss) => {
    var _a;
    (_a = iss).path ?? (_a.path = []);
    iss.path.unshift(path);
    return iss;
  });
}
function unwrapMessage(message) {
  return typeof message === "string" ? message : message?.message;
}
function sizeCaps(defChecks) {
  const caps = [];
  for (const ch of defChecks ?? []) {
    const d = ch._zod.def;
    if (!/_(length|size)$|_equals$/.test(d.check))
      break;
    const max = d.maximum ?? d.length ?? d.size;
    if (max >= 0)
      caps.push([max, ch]);
  }
  return caps;
}
function attachSchema(issues, start, inst) {
  var _a;
  for (let i = start;i < issues.length; i++) {
    (_a = issues[i]).schema ?? (_a.schema = inst);
  }
}
function finalizeIssue(iss, ctx, config) {
  var _a;
  const traits = iss.inst?._zod?.traits;
  if (traits?.has("$ZodType")) {
    if (traits.has("$ZodCheck"))
      (_a = iss).schema ?? (_a.schema = iss.inst);
    else
      iss.schema = iss.inst;
  }
  const schemaError = iss.schema !== iss.inst ? iss.schema?._zod.def?.error : undefined;
  const message = iss.message ? iss.message : unwrapMessage(iss.inst?._zod.def?.error?.(iss)) ?? unwrapMessage(schemaError?.(iss)) ?? unwrapMessage(ctx?.error?.(iss)) ?? unwrapMessage(config.customError?.(iss)) ?? unwrapMessage(config.localeError?.(iss)) ?? "Invalid input";
  const full = {};
  for (const k of Object.keys(iss)) {
    if (k === "inst" || k === "schema" || k === "continue" || k === "input" || k === "__proto__")
      continue;
    full[k] = iss[k];
  }
  full.path ?? (full.path = []);
  full.message = message;
  if (ctx?.reportInput) {
    full.input = iss.input;
  }
  return full;
}
var highSurrogate = /[\uD800-\uDBFF]/;
function codePointLength(str) {
  const units = str.length;
  if (!highSurrogate.test(str))
    return units;
  let count = units;
  for (let i = 0;i < units - 1; i++) {
    if ((str.charCodeAt(i) & 64512) === 55296 && (str.charCodeAt(i + 1) & 64512) === 56320) {
      count--;
      i++;
    }
  }
  return count;
}
function getLengthableOrigin(input) {
  if (Array.isArray(input))
    return "array";
  if (typeof input === "string")
    return "string";
  return "unknown";
}
function parsedType(data) {
  const t = typeof data;
  switch (t) {
    case "number": {
      return Number.isNaN(data) ? "nan" : "number";
    }
    case "object": {
      if (data === null) {
        return "null";
      }
      if (Array.isArray(data)) {
        return "array";
      }
      const obj = data;
      if (obj && Object.getPrototypeOf(obj) !== Object.prototype && "constructor" in obj && obj.constructor) {
        return obj.constructor.name;
      }
    }
  }
  return t;
}
function issue(...args) {
  const [iss, input, inst] = args;
  if (typeof iss === "string") {
    return {
      message: iss,
      code: "custom",
      input,
      inst
    };
  }
  return { ...iss };
}
function members(proto, table) {
  for (const key in table) {
    const desc = Object.getOwnPropertyDescriptor(table, key);
    if (desc.get)
      Object.defineProperty(proto, key, { ...desc, enumerable: false });
    else
      defineBound(proto, key, desc.value);
  }
}
function own(inst, key, value, enumerable = true) {
  Object.defineProperty(inst, key, { configurable: true, writable: true, enumerable, value });
  return value;
}
function hide(inst, key, value) {
  return own(inst, key, value, false);
}
// @__NO_SIDE_EFFECTS__
function derived(computes, table) {
  for (const key in computes) {
    const compute = computes[key];
    Object.defineProperty(table, key, {
      configurable: true,
      enumerable: true,
      get() {
        return own(this, key, compute(this));
      },
      set(value) {
        own(this, key, value);
      }
    });
  }
  return table;
}
function defineBound(proto, key, fn) {
  Object.defineProperty(proto, key, {
    configurable: true,
    get() {
      return this == null ? fn : own(this, key, fn.bind(this));
    },
    set(value) {
      own(this, key, value);
    }
  });
}
function claim(inst, sentinel) {
  const proto = Object.getPrototypeOf(inst);
  return sentinel in proto ? undefined : proto;
}
var installing;
var broke = false;
var breaker = {
  configurable: true,
  get() {
    broke = true;
    return;
  }
};
function defineLazyInternal(inst, key, compute) {
  const proto = Object.getPrototypeOf(inst._zod);
  if (key in proto && installing !== inst._zod) {
    installing = undefined;
    return;
  }
  installing = inst._zod;
  Object.defineProperty(proto, key, {
    configurable: true,
    get() {
      Object.defineProperty(this, key, breaker);
      const outer = broke;
      broke = false;
      try {
        const value = compute(this);
        if (broke)
          delete this[key];
        else
          Object.defineProperty(this, key, { configurable: true, writable: true, value });
        broke = broke || outer;
        return value;
      } catch (err) {
        delete this[key];
        broke = broke || outer;
        throw err;
      }
    },
    set(value) {
      Object.defineProperty(this, key, { configurable: true, writable: true, value });
    }
  });
}
function installLazyProp(inst, key, make, enumerable) {
  const proto = claim(inst, key);
  if (!proto)
    return;
  Object.defineProperty(proto, key, {
    configurable: true,
    get() {
      const desc = { configurable: true, writable: true, enumerable, value: undefined };
      Object.defineProperty(this, key, desc);
      desc.value = make(this);
      Object.defineProperty(this, key, desc);
      return desc.value;
    },
    set(value) {
      Object.defineProperty(this, key, { configurable: true, writable: true, enumerable, value });
    }
  });
}
var CONSTANT_CATCH = "~constantCatch";
function constantCatch(value) {
  const fn = () => value;
  fn[CONSTANT_CATCH] = true;
  return fn;
}

// node_modules/zod/v4/core/core.js
var _a;
var NEVER = /* @__PURE__ */ Object.freeze({
  status: "aborted"
});
var _zodDesc = { value: undefined, enumerable: false };
var _E = "captureStackTrace" in Error ? Error : null;
function newError(Definition) {
  const E = _E;
  if (E) {
    const saved = E.stackTraceLimit;
    if (typeof saved === "number") {
      try {
        E.stackTraceLimit = 0;
      } catch {
        _E = null;
        return new Definition;
      }
      try {
        return new Definition;
      } finally {
        E.stackTraceLimit = saved;
      }
    }
  }
  return new Definition;
}
// @__NO_SIDE_EFFECTS__
function $constructor(name, initializer, proto, params) {
  const zodProto = {};
  function Internals(def) {
    this.def = def;
    this.constr = _;
    this.traits = new Set;
  }
  Internals.prototype = zodProto;
  const protoMembers = proto;
  const initialized = protoMembers && new WeakSet;
  function init(inst, def) {
    if (!inst._zod) {
      _zodDesc.value = new Internals(def);
      try {
        Object.defineProperty(inst, "_zod", _zodDesc);
      } finally {
        _zodDesc.value = undefined;
      }
    } else if (inst._zod.traits.has(name)) {
      return;
    }
    inst._zod.traits.add(name);
    initializer(inst, def);
    if (initialized) {
      const own = Object.getPrototypeOf(inst);
      const ctorProto = inst._zod.constr.prototype;
      let up = own;
      while (up && up !== ctorProto)
        up = Object.getPrototypeOf(up);
      const target = up ?? own;
      if (!initialized.has(target)) {
        initialized.add(target);
        members(target, protoMembers);
      }
    }
    const proto = _.prototype;
    for (const k in proto) {
      if (!Object.prototype.hasOwnProperty.call(proto, k))
        continue;
      if (!(k in inst)) {
        inst[k] = proto[k].bind(inst);
      }
    }
  }
  const Parent = params?.Parent ?? Object;

  class Definition extends Parent {
  }
  Object.defineProperty(Definition, "name", { value: name });
  function _(def) {
    const inst = params?.Parent ? newError(Definition) : this;
    init(inst, def);
    const deferred = inst._zod.deferred;
    if (deferred) {
      for (const fn of deferred) {
        fn();
      }
      inst._zod.deferred = undefined;
    }
    const pp = globalThis.__zod_globalConfig?.postProcessor;
    if (pp)
      pp(inst);
    return inst;
  }
  Object.defineProperty(_, "init", { value: init });
  Object.defineProperty(_, Symbol.hasInstance, {
    value: (inst) => {
      if (params?.Parent && inst instanceof params.Parent)
        return true;
      return inst?._zod?.traits?.has(name);
    }
  });
  Object.defineProperty(_, "name", { value: name });
  return _;
}
class $ZodAsyncError extends Error {
  constructor() {
    super(`Encountered Promise during synchronous parse. Use .parseAsync() instead.`);
  }
}

class $ZodEncodeError extends Error {
  constructor(name) {
    super(`Encountered unidirectional transform during encode: ${name}`);
    this.name = "ZodEncodeError";
  }
}
(_a = globalThis).__zod_globalConfig ?? (_a.__zod_globalConfig = {});
var globalConfig = globalThis.__zod_globalConfig;
function config(newConfig) {
  if (newConfig)
    Object.assign(globalConfig, newConfig);
  return globalConfig;
}
// node_modules/zod/v4/core/errors.js
function _getMessage() {
  const internals = this._zod;
  internals.message ?? (internals.message = JSON.stringify(internals.def, jsonStringifyReplacer, 2));
  return internals.message;
}
function _setMessage(value) {
  this._zod.message = value;
}
var _messageDesc = {
  get: _getMessage,
  set: _setMessage,
  enumerable: true,
  configurable: true
};
var _issuesDesc = { value: undefined, enumerable: false };
var _installedToString = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]);
var initializer = (inst, def) => {
  inst.name = "$ZodError";
  _issuesDesc.value = def;
  Object.defineProperty(inst, "issues", _issuesDesc);
  _issuesDesc.value = undefined;
  Object.defineProperty(inst, "message", _messageDesc);
  const proto = Object.getPrototypeOf(inst);
  if (!_installedToString.has(proto)) {
    _installedToString.add(proto);
    Object.defineProperty(proto, "toString", {
      configurable: true,
      enumerable: false,
      get() {
        const value = () => this.message;
        Object.defineProperty(this, "toString", { value, configurable: true, writable: true });
        return value;
      },
      set(value) {
        Object.defineProperty(this, "toString", { value, configurable: true, writable: true });
      }
    });
  }
};
var $ZodError = $constructor("$ZodError", initializer);
var $ZodRealError = $constructor("$ZodError", initializer, undefined, {
  Parent: Error
});
function node(obj, key, make) {
  if (!Object.prototype.hasOwnProperty.call(obj, key)) {
    if (key === "__proto__") {
      Object.defineProperty(obj, key, { value: make(), writable: true, enumerable: true, configurable: true });
    } else {
      obj[key] = make();
    }
  }
  return obj[key];
}
function flattenError(error, mapper = (issue) => issue.message) {
  const fieldErrors = {};
  const formErrors = [];
  for (const sub of error.issues) {
    if (sub.path.length > 0) {
      node(fieldErrors, sub.path[0], () => []).push(mapper(sub));
    } else {
      formErrors.push(mapper(sub));
    }
  }
  return { formErrors, fieldErrors };
}
function formatError(error, mapper = (issue) => issue.message) {
  const fieldErrors = { _errors: [] };
  const processError = (error, path = []) => {
    for (const issue of error.issues) {
      if (issue.code === "invalid_union" && issue.errors.length) {
        issue.errors.map((issues) => processError({ issues }, [...path, ...issue.path]));
      } else if (issue.code === "invalid_key") {
        processError({ issues: issue.issues }, [...path, ...issue.path]);
      } else if (issue.code === "invalid_element") {
        processError({ issues: issue.issues }, [...path, ...issue.path]);
      } else {
        const fullpath = [...path, ...issue.path];
        if (fullpath.length === 0) {
          fieldErrors._errors.push(mapper(issue));
        } else {
          let curr = fieldErrors;
          let i = 0;
          while (i < fullpath.length) {
            const el = fullpath[i];
            const terminal = i === fullpath.length - 1;
            if (el === "_errors") {
              if (terminal)
                curr._errors.push(mapper(issue));
              i++;
              continue;
            }
            if (!Object.prototype.hasOwnProperty.call(curr, el)) {
              Object.defineProperty(curr, el, {
                value: { _errors: [] },
                enumerable: true,
                writable: true,
                configurable: true
              });
            }
            const node = curr[el];
            if (terminal) {
              node._errors.push(mapper(issue));
            }
            curr = node;
            i++;
          }
        }
      }
    }
  };
  processError(error);
  return fieldErrors;
}

// node_modules/zod/v4/core/parse.js
function finalizeParams(callee, params) {
  return { callee: params?.callee ?? callee, Err: params?.Err };
}
var _parse = (_Err) => {
  const fn = (schema, value, _ctx, _params) => {
    const ctx = _ctx ? { ..._ctx, async: false } : { async: false };
    const result = schema._zod.run({ value, issues: [] }, ctx);
    if (result instanceof Promise) {
      throw new $ZodAsyncError;
    }
    if (result.issues.length) {
      const e = new (_params?.Err ?? _Err)(result.issues.map((iss) => finalizeIssue(iss, ctx, config())));
      captureStackTrace(e, _params?.callee ?? fn);
      throw e;
    }
    return result.value;
  };
  return fn;
};
var _parseAsync = (_Err) => {
  const fn = async (schema, value, _ctx, params) => {
    const ctx = _ctx ? { ..._ctx, async: true } : { async: true };
    let result = schema._zod.run({ value, issues: [] }, ctx);
    if (result instanceof Promise)
      result = await result;
    if (result.issues.length) {
      const e = new (params?.Err ?? _Err)(result.issues.map((iss) => finalizeIssue(iss, ctx, config())));
      captureStackTrace(e, params?.callee ?? fn);
      throw e;
    }
    return result.value;
  };
  return fn;
};
var _safeParse = (_Err) => (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, async: false } : { async: false };
  const result = schema._zod.run({ value, issues: [] }, ctx);
  if (result instanceof Promise) {
    throw new $ZodAsyncError;
  }
  return result.issues.length ? failure(_Err, result.issues, ctx) : { success: true, data: result.value };
};
function failure(Err, issues, ctx) {
  let error;
  return {
    success: false,
    get error() {
      if (!error) {
        error = new Err(issues.map((iss) => finalizeIssue(iss, ctx, config())));
        issues = undefined;
        ctx = undefined;
      }
      return error;
    },
    set error(e) {
      error = e;
      issues = undefined;
      ctx = undefined;
    }
  };
}
var _safeParseAsync = (_Err) => async (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, async: true } : { async: true };
  let result = schema._zod.run({ value, issues: [] }, ctx);
  if (result instanceof Promise)
    result = await result;
  return result.issues.length ? failure(_Err, result.issues, ctx) : { success: true, data: result.value };
};
var COMPILE_INVALID = /* @__PURE__ */ Symbol.for("zod.compile.invalid");
var COMPILE_FALLBACK = /* @__PURE__ */ Symbol.for("zod.compile.fallback");
var validate = (schema, value, _ctx) => {
  const validator = schema._zod.bag.validator;
  if (validator !== undefined) {
    if (validator(value) !== COMPILE_INVALID)
      return true;
    if (validator.definite === true && _ctx === undefined)
      return false;
  }
  return validateFallback(schema, value, _ctx);
};
function validateFallback(schema, value, _ctx) {
  const ctx = _ctx ? { ..._ctx, async: false, abortEarly: true } : { async: false, abortEarly: true };
  const fallbackRun = schema._zod.bag.fallbackRun;
  let result;
  if (fallbackRun) {
    ctx[COMPILE_FALLBACK] = true;
    result = fallbackRun({ value, issues: [] }, ctx);
  } else {
    result = schema._zod.run({ value, issues: [] }, ctx);
  }
  if (result instanceof Promise) {
    throw new $ZodAsyncError;
  }
  return result.issues.length === 0;
}
var validateAsync = async (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, async: true, abortEarly: true } : { async: true, abortEarly: true };
  let result = schema._zod.run({ value, issues: [] }, ctx);
  if (result instanceof Promise)
    result = await result;
  return result.issues.length === 0;
};
var _encode = (_Err) => {
  const parse = _parse(_Err);
  const fn = (schema, value, _ctx, _params) => {
    const ctx = _ctx ? { ..._ctx, direction: "backward" } : { direction: "backward" };
    return parse(schema, value, ctx, finalizeParams(fn, _params));
  };
  return fn;
};
var _decode = (_Err) => {
  const parse = _parse(_Err);
  const fn = (schema, value, _ctx, _params) => {
    return parse(schema, value, _ctx, finalizeParams(fn, _params));
  };
  return fn;
};
var _encodeAsync = (_Err) => {
  const parseAsync = _parseAsync(_Err);
  const fn = async (schema, value, _ctx, _params) => {
    const ctx = _ctx ? { ..._ctx, direction: "backward" } : { direction: "backward" };
    return await parseAsync(schema, value, ctx, finalizeParams(fn, _params));
  };
  return fn;
};
var _decodeAsync = (_Err) => {
  const parseAsync = _parseAsync(_Err);
  const fn = async (schema, value, _ctx, _params) => {
    return await parseAsync(schema, value, _ctx, finalizeParams(fn, _params));
  };
  return fn;
};
var _safeEncode = (_Err) => (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, direction: "backward" } : { direction: "backward" };
  return _safeParse(_Err)(schema, value, ctx);
};
var _safeDecode = (_Err) => (schema, value, _ctx) => {
  return _safeParse(_Err)(schema, value, _ctx);
};
var _safeEncodeAsync = (_Err) => async (schema, value, _ctx) => {
  const ctx = _ctx ? { ..._ctx, direction: "backward" } : { direction: "backward" };
  return _safeParseAsync(_Err)(schema, value, ctx);
};
var _safeDecodeAsync = (_Err) => async (schema, value, _ctx) => {
  return _safeParseAsync(_Err)(schema, value, _ctx);
};
// node_modules/zod/v4/core/regexes.js
var cuid = /^[cC][0-9a-z]{6,}$/;
var cuid2 = /^[0-9a-z]+$/;
var ulid = /^[0-7][0-9A-HJKMNP-TV-Za-hjkmnp-tv-z]{25}$/;
var xid = /^[0-9a-vA-V]{20}$/;
var ksuid = /^[A-Za-z0-9]{27}$/;
var nanoid = /^[a-zA-Z0-9_-]{21}$/;
function nanoidOfLength(length) {
  return new RegExp(`^[a-zA-Z0-9_-]{${length}}$`);
}
var duration = /^P(?:(\d+W)|(?!.*W)(?=\d|T\d)(\d+Y)?(\d+M)?(\d+D)?(T(?=\d)(\d+H)?(\d+M)?(\d+([.,]\d+)?S)?)?)$/;
var guid = /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{4}-[0-9a-fA-F]{12})$/;
var uuid = (version) => {
  if (!version)
    return /^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$/;
  return new RegExp(`^([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-${version}[0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12})$`);
};
var email = /^(?:[A-Za-z0-9_'+\-]+\.)*[A-Za-z0-9_'+\-]*[A-Za-z0-9_+-]@(?:[A-Za-z0-9][A-Za-z0-9\-]*\.)+[A-Za-z]{2,}$/;
var _emoji = `^(?=[\\s\\S]*[\\p{Extended_Pictographic}\\p{Regional_Indicator}\\u20E3])[\\p{Extended_Pictographic}\\p{Emoji_Component}]+$`;
function emoji() {
  return new RegExp(_emoji, "u");
}
var ipv4 = /^(?:(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(?:25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])$/;
var ipv6 = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))$/;
var cidrv4 = /^((25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\.){3}(25[0-5]|2[0-4][0-9]|1[0-9][0-9]|[1-9][0-9]|[0-9])\/([0-9]|[1-2][0-9]|3[0-2])$/;
var cidrv6 = /^(([0-9a-fA-F]{1,4}:){7}[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,7}:|([0-9a-fA-F]{1,4}:){1,6}:[0-9a-fA-F]{1,4}|([0-9a-fA-F]{1,4}:){1,5}(:[0-9a-fA-F]{1,4}){1,2}|([0-9a-fA-F]{1,4}:){1,4}(:[0-9a-fA-F]{1,4}){1,3}|([0-9a-fA-F]{1,4}:){1,3}(:[0-9a-fA-F]{1,4}){1,4}|([0-9a-fA-F]{1,4}:){1,2}(:[0-9a-fA-F]{1,4}){1,5}|[0-9a-fA-F]{1,4}:((:[0-9a-fA-F]{1,4}){1,6})|:((:[0-9a-fA-F]{1,4}){1,7}|:))\/(12[0-8]|1[01][0-9]|[1-9]?[0-9])$/;
var base64 = /^$|^(?:[0-9a-zA-Z+/]{4})*(?:(?:[0-9a-zA-Z+/]{2}==)|(?:[0-9a-zA-Z+/]{3}=))?$/;
var base64url = /^(?:[A-Za-z0-9_-]{4})*(?:[A-Za-z0-9_-]{2,3})?$/;
var httpProtocol = /^https?$/;
var e164 = /^\+[1-9]\d{6,14}$/;
var dateSource = `(?:(?:\\d\\d[2468][048]|\\d\\d[13579][26]|\\d\\d0[48]|[02468][048]00|[13579][26]00)-02-29|\\d{4}-(?:(?:0[13578]|1[02])-(?:0[1-9]|[12]\\d|3[01])|(?:0[469]|11)-(?:0[1-9]|[12]\\d|30)|(?:02)-(?:0[1-9]|1\\d|2[0-8])))`;
function anchor(source) {
  return new RegExp(`^${source}$`);
}
var date = /* @__PURE__ */ anchor(dateSource);
function timeSource(args) {
  const hhmm = `(?:[01]\\d|2[0-3]):[0-5]\\d`;
  const regex = typeof args.precision === "number" ? args.precision === -1 ? `${hhmm}` : args.precision === 0 ? `${hhmm}:[0-5]\\d` : `${hhmm}:[0-5]\\d\\.\\d{${args.precision}}` : args.seconds ? `${hhmm}:[0-5]\\d(?:\\.\\d+)?` : `${hhmm}(?::[0-5]\\d(?:\\.\\d+)?)?`;
  return regex;
}
function time(args) {
  return new RegExp(`^${timeSource(args)}$`);
}
function datetime(args) {
  const opts = ["Z"];
  if (args.offset)
    opts.push(`([+-](?:[01]\\d|2[0-3]):[0-5]\\d)`);
  const qualified = `${timeSource({ precision: args.precision, seconds: true })}(?:${opts.join("|")})`;
  const timeRegex = args.local ? `${qualified}|${timeSource({ precision: args.precision })}` : qualified;
  return new RegExp(`^${dateSource}T(?:${timeRegex})$`);
}
var anyString = /^[\s\S]{0,}$/;
var integer = /^-?\d+$/;
var number = /^-?\d+(?:\.\d+)?$/;
var boolean = /^(?:true|false)$/i;
var _null = /^null$/i;
var lowercase = /^[^A-Z]*$/;
var uppercase = /^[^a-z]*$/;

// node_modules/zod/v4/core/checks.js
var $ZodCheck = /* @__PURE__ */ $constructor("$ZodCheck", (inst, def) => {
  var _a;
  inst._zod ?? (inst._zod = {});
  inst._zod.def = def;
  (_a = inst._zod).onattach ?? (_a.onattach = []);
});
var _whenHasLength = (payload) => {
  const val = payload.value;
  return !nullish(val) && val.length !== undefined;
};
var numericOriginMap = {
  number: "number",
  bigint: "bigint",
  object: "date"
};
var $ZodCheckLessThan = /* @__PURE__ */ $constructor("$ZodCheckLessThan", (inst, def) => {
  $ZodCheck.init(inst, def);
  const origin = numericOriginMap[typeof def.value];
  inst._zod.check = (payload) => {
    if (def.inclusive ? payload.value <= def.value : payload.value < def.value) {
      return;
    }
    payload.issues.push({
      origin: numericOriginMap[typeof payload.value] ?? origin,
      code: "too_big",
      maximum: typeof def.value === "object" ? def.value.getTime() : def.value,
      input: payload.value,
      inclusive: def.inclusive,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckGreaterThan = /* @__PURE__ */ $constructor("$ZodCheckGreaterThan", (inst, def) => {
  $ZodCheck.init(inst, def);
  const origin = numericOriginMap[typeof def.value];
  inst._zod.check = (payload) => {
    if (def.inclusive ? payload.value >= def.value : payload.value > def.value) {
      return;
    }
    payload.issues.push({
      origin: numericOriginMap[typeof payload.value] ?? origin,
      code: "too_small",
      minimum: typeof def.value === "object" ? def.value.getTime() : def.value,
      input: payload.value,
      inclusive: def.inclusive,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckMultipleOf = /* @__PURE__ */ $constructor("$ZodCheckMultipleOf", (inst, def) => {
  $ZodCheck.init(inst, def);
  inst._zod.check = (payload) => {
    if (typeof payload.value !== typeof def.value)
      throw new Error("Cannot mix number and bigint in multiple_of check.");
    const isMultiple = typeof payload.value === "bigint" ? def.value !== BigInt(0) && payload.value % def.value === BigInt(0) : floatSafeRemainder(payload.value, def.value) === 0;
    if (isMultiple)
      return;
    payload.issues.push({
      origin: typeof payload.value,
      code: "not_multiple_of",
      divisor: def.value,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckNumberFormat = /* @__PURE__ */ $constructor("$ZodCheckNumberFormat", (inst, def) => {
  $ZodCheck.init(inst, def);
  def.format = def.format || "float64";
  const isInt = def.format?.includes("int");
  const origin = isInt ? "int" : "number";
  const [minimum, maximum] = NUMBER_FORMAT_RANGES[def.format];
  inst._zod.check = (payload) => {
    const input = payload.value;
    if (isInt) {
      if (!Number.isInteger(input)) {
        payload.issues.push({
          expected: origin,
          format: def.format,
          code: "invalid_type",
          continue: false,
          input,
          inst
        });
        return;
      }
      if (!Number.isSafeInteger(input)) {
        if (input > 0) {
          payload.issues.push({
            input,
            code: "too_big",
            maximum: Number.MAX_SAFE_INTEGER,
            note: "Integers must be within the safe integer range.",
            inst,
            origin,
            inclusive: true,
            continue: !def.abort
          });
        } else {
          payload.issues.push({
            input,
            code: "too_small",
            minimum: Number.MIN_SAFE_INTEGER,
            note: "Integers must be within the safe integer range.",
            inst,
            origin,
            inclusive: true,
            continue: !def.abort
          });
        }
        return;
      }
    }
    if (input < minimum) {
      payload.issues.push({
        origin: "number",
        input,
        code: "too_small",
        minimum,
        inclusive: true,
        inst,
        continue: !def.abort
      });
    }
    if (input > maximum) {
      payload.issues.push({
        origin: "number",
        input,
        code: "too_big",
        maximum,
        inclusive: true,
        inst,
        continue: !def.abort
      });
    }
  };
});
var $ZodCheckMaxLength = /* @__PURE__ */ $constructor("$ZodCheckMaxLength", (inst, def) => {
  var _a;
  $ZodCheck.init(inst, def);
  (_a = inst._zod.def).when ?? (_a.when = _whenHasLength);
  inst._zod.check = (payload) => {
    const input = payload.value;
    const units = input.length;
    const length = typeof input === "string" && units > def.maximum ? codePointLength(input) : units;
    if (length <= def.maximum)
      return;
    const origin = getLengthableOrigin(input);
    payload.issues.push({
      origin,
      code: "too_big",
      maximum: def.maximum,
      inclusive: true,
      input,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckMinLength = /* @__PURE__ */ $constructor("$ZodCheckMinLength", (inst, def) => {
  var _a;
  $ZodCheck.init(inst, def);
  (_a = inst._zod.def).when ?? (_a.when = _whenHasLength);
  inst._zod.check = (payload) => {
    const input = payload.value;
    const units = input.length;
    const length = typeof input === "string" && units >= def.minimum && units < def.minimum * 2 ? codePointLength(input) : units;
    if (length >= def.minimum)
      return;
    const origin = getLengthableOrigin(input);
    payload.issues.push({
      origin,
      code: "too_small",
      minimum: def.minimum,
      inclusive: true,
      input,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckLengthEquals = /* @__PURE__ */ $constructor("$ZodCheckLengthEquals", (inst, def) => {
  var _a;
  $ZodCheck.init(inst, def);
  (_a = inst._zod.def).when ?? (_a.when = _whenHasLength);
  inst._zod.check = (payload) => {
    const input = payload.value;
    const units = input.length;
    const length = typeof input === "string" && units >= def.length && units <= def.length * 2 ? codePointLength(input) : units;
    if (length === def.length)
      return;
    const origin = getLengthableOrigin(input);
    const tooBig = length > def.length;
    payload.issues.push({
      origin,
      ...tooBig ? { code: "too_big", maximum: def.length } : { code: "too_small", minimum: def.length },
      inclusive: true,
      exact: true,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckStringFormat = /* @__PURE__ */ $constructor("$ZodCheckStringFormat", (inst, def) => {
  var _a, _b;
  $ZodCheck.init(inst, def);
  if (def.pattern)
    (_a = inst._zod).check ?? (_a.check = (payload) => {
      def.pattern.lastIndex = 0;
      if (def.pattern.test(payload.value))
        return;
      payload.issues.push({
        origin: "string",
        code: "invalid_format",
        format: def.format,
        input: payload.value,
        ...def.pattern ? { pattern: def.pattern.toString() } : {},
        inst,
        continue: !def.abort
      });
    });
  else
    (_b = inst._zod).check ?? (_b.check = () => {});
});
var $ZodCheckRegex = /* @__PURE__ */ $constructor("$ZodCheckRegex", (inst, def) => {
  $ZodCheckStringFormat.init(inst, def);
  inst._zod.check = (payload) => {
    def.pattern.lastIndex = 0;
    if (def.pattern.test(payload.value))
      return;
    payload.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "regex",
      input: payload.value,
      pattern: def.pattern.toString(),
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckLowerCase = /* @__PURE__ */ $constructor("$ZodCheckLowerCase", (inst, def) => {
  def.pattern ?? (def.pattern = lowercase);
  $ZodCheckStringFormat.init(inst, def);
});
var $ZodCheckUpperCase = /* @__PURE__ */ $constructor("$ZodCheckUpperCase", (inst, def) => {
  def.pattern ?? (def.pattern = uppercase);
  $ZodCheckStringFormat.init(inst, def);
});
var $ZodCheckIncludes = /* @__PURE__ */ $constructor("$ZodCheckIncludes", (inst, def) => {
  $ZodCheck.init(inst, def);
  const escapedRegex = escapeRegex(def.includes);
  const pattern = new RegExp(typeof def.position === "number" ? `^.{${def.position},}${escapedRegex}` : escapedRegex);
  def.pattern = pattern;
  inst._zod.check = (payload) => {
    if (payload.value.includes(def.includes, def.position))
      return;
    payload.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "includes",
      includes: def.includes,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckStartsWith = /* @__PURE__ */ $constructor("$ZodCheckStartsWith", (inst, def) => {
  $ZodCheck.init(inst, def);
  const pattern = new RegExp(`^${escapeRegex(def.prefix)}.*`);
  def.pattern ?? (def.pattern = pattern);
  inst._zod.check = (payload) => {
    if (payload.value.startsWith(def.prefix))
      return;
    payload.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "starts_with",
      prefix: def.prefix,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodCheckEndsWith = /* @__PURE__ */ $constructor("$ZodCheckEndsWith", (inst, def) => {
  $ZodCheck.init(inst, def);
  const pattern = new RegExp(`.*${escapeRegex(def.suffix)}$`);
  def.pattern ?? (def.pattern = pattern);
  inst._zod.check = (payload) => {
    if (payload.value.endsWith(def.suffix))
      return;
    payload.issues.push({
      origin: "string",
      code: "invalid_format",
      format: "ends_with",
      suffix: def.suffix,
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
function handleCheckPropertyResult(result, payload, property) {
  if (result.issues.length) {
    payload.issues.push(...prefixIssues(property, result.issues));
  }
}
var $ZodCheckProperties = /* @__PURE__ */ $constructor("$ZodCheckProperties", (inst, def) => {
  $ZodCheck.init(inst, def);
  hide(inst, Symbol.iterator, function* () {
    yield inst;
  });
  let entries;
  inst._zod.check = (payload) => {
    if (payload.value == null) {
      payload.issues.push({ expected: "object", code: "invalid_type", input: payload.value, inst });
      return;
    }
    entries ?? (entries = Reflect.ownKeys(def.shape).map((key) => [key, def.shape[key]]));
    const input = payload.value;
    let proms;
    for (const [key, schema] of entries) {
      const result = schema._zod.run({ value: input[key], issues: [] }, {});
      if (result instanceof Promise) {
        proms ?? (proms = []);
        proms.push(result.then((result) => handleCheckPropertyResult(result, payload, key)));
      } else {
        handleCheckPropertyResult(result, payload, key);
      }
    }
    if (proms)
      return Promise.all(proms).then(() => {
        return;
      });
    return;
  };
});
var $ZodCheckOverwrite = /* @__PURE__ */ $constructor("$ZodCheckOverwrite", (inst, def) => {
  $ZodCheck.init(inst, def);
  inst._zod.check = (payload) => {
    payload.value = def.tx(payload.value);
  };
});

// node_modules/zod/v4/core/doc.js
class Doc {
  constructor(args = [], closed = {}) {
    this.content = [];
    this.indent = 0;
    this.args = args;
    this.closed = closed;
  }
  indented(fn) {
    this.indent += 1;
    try {
      fn(this);
    } finally {
      this.indent -= 1;
    }
  }
  write(arg) {
    if (typeof arg === "function") {
      arg(this, { execution: "sync" });
      arg(this, { execution: "async" });
      return;
    }
    const content = arg;
    const lines = content.split(`
`).filter((x) => x);
    const minIndent = Math.min(...lines.map((x) => x.length - x.trimStart().length));
    const dedented = lines.map((x) => x.slice(minIndent)).map((x) => " ".repeat(this.indent * 2) + x);
    for (const line of dedented) {
      this.content.push(line);
    }
  }
  compile() {
    const F = Function;
    const content = this?.content ?? [``];
    const factory = new F(...Object.keys(this.closed), `return function (${this.args.join(", ")}) {
${content.join(`
`)}
};`);
    return factory(...Object.values(this.closed));
  }
}

// node_modules/zod/v4/core/versions.js
var version = {
  major: 4,
  minor: 6,
  patch: 7
};

// node_modules/zod/v4/core/schemas.js
var $ZodType = /* @__PURE__ */ $constructor("$ZodType", (inst, def) => {
  var _a;
  inst ?? (inst = {});
  inst._zod.def = def;
  inst._zod.bag = inst._zod.bag || {};
  inst._zod.version = version;
  const defChecks = inst._zod.def.checks;
  const checks = inst._zod.traits.has("$ZodCheck") ? [inst, ...defChecks ?? []] : defChecks?.length ? [...defChecks] : [];
  for (const ch of checks) {
    for (const fn of ch._zod.onattach) {
      fn(inst);
    }
  }
  if (checks.length === 0) {
    (_a = inst._zod).deferred ?? (_a.deferred = []);
    inst._zod.deferred?.push(() => {
      inst._zod.run = inst._zod.parse;
    });
  } else {
    const runChecks = (payload, checks, ctx) => {
      if (payload.memo)
        return payload;
      let isAborted = aborted(payload);
      let asyncResult;
      for (const ch of checks) {
        if (ch._zod.def.when) {
          if (explicitlyAborted(payload))
            continue;
          const shouldRun = ch._zod.def.when(payload);
          if (!shouldRun)
            continue;
        } else if (isAborted) {
          continue;
        }
        const currLen = payload.issues.length;
        const _ = ch._zod.check(payload);
        if (_ instanceof Promise && ctx?.async === false) {
          throw new $ZodAsyncError;
        }
        if (asyncResult || _ instanceof Promise) {
          asyncResult = (asyncResult ?? Promise.resolve()).then(async () => {
            await _;
            const nextLen = payload.issues.length;
            if (nextLen === currLen)
              return;
            attachSchema(payload.issues, currLen, inst);
            if (!isAborted)
              isAborted = aborted(payload, currLen);
          });
        } else {
          const nextLen = payload.issues.length;
          if (nextLen === currLen)
            continue;
          attachSchema(payload.issues, currLen, inst);
          if (!isAborted)
            isAborted = aborted(payload, currLen);
        }
      }
      if (asyncResult) {
        return asyncResult.then(() => {
          return payload;
        });
      }
      return payload;
    };
    const handleCanaryResult = (canary, payload, ctx) => {
      if (aborted(canary)) {
        canary.aborted = true;
        return canary;
      }
      const checkResult = runChecks(payload, checks, ctx);
      if (checkResult instanceof Promise) {
        if (ctx.async === false)
          throw new $ZodAsyncError;
        return checkResult.then((checkResult) => inst._zod.parse(checkResult, ctx));
      }
      return inst._zod.parse(checkResult, ctx);
    };
    inst._zod.run = (payload, ctx) => {
      if (ctx.skipChecks) {
        return inst._zod.parse(payload, ctx);
      }
      if (ctx.direction === "backward") {
        const canary = inst._zod.parse({ value: payload.value, issues: [] }, { ...ctx, skipChecks: true });
        if (canary instanceof Promise) {
          return canary.then((canary) => {
            return handleCanaryResult(canary, payload, ctx);
          });
        }
        return handleCanaryResult(canary, payload, ctx);
      }
      const result = inst._zod.parse(payload, ctx);
      if (result instanceof Promise) {
        if (ctx.async === false)
          throw new $ZodAsyncError;
        return result.then((result) => runChecks(result, checks, ctx));
      }
      return runChecks(result, checks, ctx);
    };
  }
}, {
  get "~standard"() {
    return hide(this, "~standard", standardProps(this));
  },
  set "~standard"(value) {
    own(this, "~standard", value);
  }
});
var toStandardResult = (r, ctx) => r.issues.length ? { issues: r.issues.map((iss) => finalizeIssue(iss, ctx, config())) } : { value: r.value };
async function validateAsync2(inst, value) {
  const ctx = { async: true };
  return toStandardResult(await inst._zod.run({ value, issues: [] }, ctx), ctx);
}
function standardProps(inst) {
  return {
    validate: (value) => {
      const ctx = { async: false };
      try {
        const r = inst._zod.run({ value, issues: [] }, ctx);
        if (!(r instanceof Promise))
          return toStandardResult(r, ctx);
      } catch (_) {}
      return validateAsync2(inst, value);
    },
    vendor: "zod",
    version: 1
  };
}
var $ZodString = /* @__PURE__ */ $constructor("$ZodString", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.pattern = def.pattern ?? anyString;
  inst._zod.parse = (payload, _) => {
    if (def.coerce)
      try {
        payload.value = String(payload.value);
      } catch (_) {}
    if (typeof payload.value === "string")
      return payload;
    payload.issues.push({
      expected: "string",
      code: "invalid_type",
      input: payload.value,
      inst
    });
    return payload;
  };
});
var $ZodStringFormat = /* @__PURE__ */ $constructor("$ZodStringFormat", (inst, def) => {
  $ZodCheckStringFormat.init(inst, def);
  $ZodString.init(inst, def);
});
var $ZodGUID = /* @__PURE__ */ $constructor("$ZodGUID", (inst, def) => {
  def.pattern ?? (def.pattern = guid);
  $ZodStringFormat.init(inst, def);
});
var $ZodUUID = /* @__PURE__ */ $constructor("$ZodUUID", (inst, def) => {
  if (def.version) {
    const versionMap = {
      v1: 1,
      v2: 2,
      v3: 3,
      v4: 4,
      v5: 5,
      v6: 6,
      v7: 7,
      v8: 8
    };
    const v = versionMap[def.version];
    if (v === undefined)
      throw new Error(`Invalid UUID version: "${def.version}"`);
    def.pattern ?? (def.pattern = uuid(v));
  } else
    def.pattern ?? (def.pattern = uuid());
  $ZodStringFormat.init(inst, def);
});
var $ZodEmail = /* @__PURE__ */ $constructor("$ZodEmail", (inst, def) => {
  def.pattern ?? (def.pattern = email);
  $ZodStringFormat.init(inst, def);
});
var URL_BAD_FORMAT = 1;
var URL_UNPARSEABLE = 2;
function canParseURL(input) {
  try {
    if (typeof URL !== "undefined" && typeof URL.canParse === "function")
      return URL.canParse(input);
    new URL(input);
    return true;
  } catch {
    return false;
  }
}
function validateURL(trimmed, def) {
  if (!("normalize" in def) && !("hostname" in def) && !("protocol" in def)) {
    return canParseURL(trimmed) || URL_UNPARSEABLE;
  }
  return parseURLObject(trimmed, def);
}
function parseURLObject(trimmed, def) {
  if (!def.normalize && def.protocol?.source === httpProtocol.source && !/^https?:\/\//i.test(trimmed)) {
    return URL_BAD_FORMAT;
  }
  try {
    if (typeof URL !== "undefined") {
      const URLStatic = URL;
      if (typeof URLStatic.parse === "function")
        return URLStatic.parse(trimmed) ?? URL_UNPARSEABLE;
    }
    return new URL(trimmed);
  } catch {
    return URL_UNPARSEABLE;
  }
}
var asciiTabOrNewline = /[\t\n\r]/g;
function stripTabAndNewline(value) {
  return value.replace(asciiTabOrNewline, "");
}
function urlHostnameOk(url, hostname) {
  hostname.lastIndex = 0;
  return hostname.test(url.hostname);
}
function urlProtocolOk(url, protocol) {
  protocol.lastIndex = 0;
  return protocol.test(url.protocol.endsWith(":") ? url.protocol.slice(0, -1) : url.protocol);
}
var $ZodURL = /* @__PURE__ */ $constructor("$ZodURL", (inst, def) => {
  $ZodStringFormat.init(inst, def);
  inst._zod.check = (payload) => {
    try {
      const trimmed = payload.value.trim();
      const url = validateURL(trimmed, def);
      if (url === URL_BAD_FORMAT) {
        payload.issues.push({
          code: "invalid_format",
          format: "url",
          note: "Invalid URL format",
          input: payload.value,
          inst,
          continue: !def.abort
        });
        return;
      }
      if (url === URL_UNPARSEABLE) {
        payload.issues.push({
          code: "invalid_format",
          format: "url",
          input: payload.value,
          inst,
          continue: !def.abort
        });
        return;
      }
      if (url === true) {
        payload.value = stripTabAndNewline(trimmed);
        return;
      }
      if (def.hostname && !urlHostnameOk(url, def.hostname)) {
        payload.issues.push({
          code: "invalid_format",
          format: "url",
          note: "Invalid hostname",
          pattern: def.hostname.source,
          input: payload.value,
          inst,
          continue: !def.abort
        });
      }
      if (def.protocol && !urlProtocolOk(url, def.protocol)) {
        payload.issues.push({
          code: "invalid_format",
          format: "url",
          note: "Invalid protocol",
          pattern: def.protocol.source,
          input: payload.value,
          inst,
          continue: !def.abort
        });
      }
      payload.value = def.normalize ? url.href : stripTabAndNewline(trimmed);
      return;
    } catch (_) {
      payload.issues.push({
        code: "invalid_format",
        format: "url",
        input: payload.value,
        inst,
        continue: !def.abort
      });
    }
  };
});
var $ZodEmoji = /* @__PURE__ */ $constructor("$ZodEmoji", (inst, def) => {
  def.pattern ?? (def.pattern = emoji());
  $ZodStringFormat.init(inst, def);
});
var $ZodNanoID = /* @__PURE__ */ $constructor("$ZodNanoID", (inst, def) => {
  if (def.length !== undefined && (!Number.isInteger(def.length) || def.length < 1))
    throw new Error(`Invalid nanoid length: ${def.length}`);
  def.pattern ?? (def.pattern = def.length === undefined ? nanoid : nanoidOfLength(def.length));
  $ZodStringFormat.init(inst, def);
});
var $ZodCUID = /* @__PURE__ */ $constructor("$ZodCUID", (inst, def) => {
  def.pattern ?? (def.pattern = cuid);
  $ZodStringFormat.init(inst, def);
});
var $ZodCUID2 = /* @__PURE__ */ $constructor("$ZodCUID2", (inst, def) => {
  def.pattern ?? (def.pattern = cuid2);
  $ZodStringFormat.init(inst, def);
});
var $ZodULID = /* @__PURE__ */ $constructor("$ZodULID", (inst, def) => {
  def.pattern ?? (def.pattern = ulid);
  $ZodStringFormat.init(inst, def);
});
var $ZodXID = /* @__PURE__ */ $constructor("$ZodXID", (inst, def) => {
  def.pattern ?? (def.pattern = xid);
  $ZodStringFormat.init(inst, def);
});
var $ZodKSUID = /* @__PURE__ */ $constructor("$ZodKSUID", (inst, def) => {
  def.pattern ?? (def.pattern = ksuid);
  $ZodStringFormat.init(inst, def);
});
var $ZodISODateTime = /* @__PURE__ */ $constructor("$ZodISODateTime", (inst, def) => {
  def.pattern ?? (def.pattern = datetime(def));
  $ZodStringFormat.init(inst, def);
});
var $ZodISODate = /* @__PURE__ */ $constructor("$ZodISODate", (inst, def) => {
  def.pattern ?? (def.pattern = date);
  $ZodStringFormat.init(inst, def);
});
var $ZodISOTime = /* @__PURE__ */ $constructor("$ZodISOTime", (inst, def) => {
  def.pattern ?? (def.pattern = time(def));
  $ZodStringFormat.init(inst, def);
});
var $ZodISODuration = /* @__PURE__ */ $constructor("$ZodISODuration", (inst, def) => {
  def.pattern ?? (def.pattern = duration);
  $ZodStringFormat.init(inst, def);
});
var $ZodIPv4 = /* @__PURE__ */ $constructor("$ZodIPv4", (inst, def) => {
  def.pattern ?? (def.pattern = ipv4);
  $ZodStringFormat.init(inst, def);
});
var ipv6Alphabet = /^[0-9a-fA-F:.]+$/;
function isValidIPv6(value) {
  if (!ipv6Alphabet.test(value))
    return false;
  return canParseURL(`http://[${value}]`);
}
var $ZodIPv6 = /* @__PURE__ */ $constructor("$ZodIPv6", (inst, def) => {
  def.pattern ?? (def.pattern = ipv6);
  $ZodStringFormat.init(inst, def);
  inst._zod.check = (payload) => {
    if (!isValidIPv6(payload.value)) {
      payload.issues.push({
        code: "invalid_format",
        format: "ipv6",
        input: payload.value,
        inst,
        continue: !def.abort
      });
    }
  };
});
var $ZodCIDRv4 = /* @__PURE__ */ $constructor("$ZodCIDRv4", (inst, def) => {
  def.pattern ?? (def.pattern = cidrv4);
  $ZodStringFormat.init(inst, def);
});
function isValidCIDRv6(value) {
  const parts = value.split("/");
  if (parts.length !== 2)
    return false;
  const [address, prefix] = parts;
  if (!prefix)
    return false;
  const prefixNum = Number(prefix);
  if (`${prefixNum}` !== prefix)
    return false;
  if (prefixNum < 0 || prefixNum > 128)
    return false;
  return isValidIPv6(address);
}
var $ZodCIDRv6 = /* @__PURE__ */ $constructor("$ZodCIDRv6", (inst, def) => {
  def.pattern ?? (def.pattern = cidrv6);
  $ZodStringFormat.init(inst, def);
  inst._zod.check = (payload) => {
    if (!isValidCIDRv6(payload.value)) {
      payload.issues.push({
        code: "invalid_format",
        format: "cidrv6",
        input: payload.value,
        inst,
        continue: !def.abort
      });
    }
  };
});
function isValidBase64(data) {
  if (data === "")
    return true;
  if (/\s/.test(data))
    return false;
  if (data.length % 4 !== 0)
    return false;
  try {
    atob(data);
    return true;
  } catch {
    return false;
  }
}
var base64Charset = /^[0-9a-zA-Z+/]*={0,2}$/;
var $ZodBase64 = /* @__PURE__ */ $constructor("$ZodBase64", (inst, def) => {
  def.pattern ?? (def.pattern = base64Charset);
  $ZodStringFormat.init(inst, def);
  inst._zod.check = (payload) => {
    if (isValidBase64(payload.value))
      return;
    payload.issues.push({
      code: "invalid_format",
      format: "base64",
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var base64urlCharset = /^[A-Za-z0-9_-]*$/;
function isValidBase64URL(data) {
  if (!base64urlCharset.test(data))
    return false;
  const base64 = data.replace(/[-_]/g, (c) => c === "-" ? "+" : "/");
  const padded = base64.padEnd(Math.ceil(base64.length / 4) * 4, "=");
  return isValidBase64(padded);
}
var $ZodBase64URL = /* @__PURE__ */ $constructor("$ZodBase64URL", (inst, def) => {
  def.pattern ?? (def.pattern = base64urlCharset);
  $ZodStringFormat.init(inst, def);
  inst._zod.check = (payload) => {
    if (isValidBase64URL(payload.value))
      return;
    payload.issues.push({
      code: "invalid_format",
      format: "base64url",
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodE164 = /* @__PURE__ */ $constructor("$ZodE164", (inst, def) => {
  def.pattern ?? (def.pattern = e164);
  $ZodStringFormat.init(inst, def);
});
function isValidJWT(token, algorithm = null) {
  try {
    const tokensParts = token.split(".");
    if (tokensParts.length !== 3)
      return false;
    const [header] = tokensParts;
    if (!header)
      return false;
    const parsedHeader = JSON.parse(atob(header));
    if ("typ" in parsedHeader && parsedHeader?.typ !== "JWT")
      return false;
    if (!parsedHeader.alg)
      return false;
    if (algorithm && (!("alg" in parsedHeader) || parsedHeader.alg !== algorithm))
      return false;
    return true;
  } catch {
    return false;
  }
}
var $ZodJWT = /* @__PURE__ */ $constructor("$ZodJWT", (inst, def) => {
  $ZodStringFormat.init(inst, def);
  inst._zod.check = (payload) => {
    if (isValidJWT(payload.value, def.alg))
      return;
    payload.issues.push({
      code: "invalid_format",
      format: "jwt",
      input: payload.value,
      inst,
      continue: !def.abort
    });
  };
});
var $ZodNumber = /* @__PURE__ */ $constructor("$ZodNumber", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.pattern = number;
  inst._zod.parse = (payload, _ctx) => {
    if (def.coerce)
      try {
        payload.value = Number(payload.value);
      } catch (_) {}
    const input = payload.value;
    if (typeof input === "number" && !Number.isNaN(input) && Number.isFinite(input)) {
      return payload;
    }
    const received = typeof input === "number" ? Number.isNaN(input) ? "NaN" : !Number.isFinite(input) ? String(input) : undefined : undefined;
    payload.issues.push({
      expected: "number",
      code: "invalid_type",
      input,
      inst,
      ...received ? { received } : {}
    });
    return payload;
  };
});
var $ZodNumberFormat = /* @__PURE__ */ $constructor("$ZodNumberFormat", (inst, def) => {
  $ZodCheckNumberFormat.init(inst, def);
  $ZodNumber.init(inst, def);
});
var $ZodBoolean = /* @__PURE__ */ $constructor("$ZodBoolean", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.pattern = boolean;
  inst._zod.parse = (payload, _ctx) => {
    if (def.coerce)
      try {
        payload.value = Boolean(payload.value);
      } catch (_) {}
    const input = payload.value;
    if (typeof input === "boolean")
      return payload;
    payload.issues.push({
      expected: "boolean",
      code: "invalid_type",
      input,
      inst
    });
    return payload;
  };
});
var $ZodNull = /* @__PURE__ */ $constructor("$ZodNull", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.pattern = _null;
  inst._zod.values = new Set([null]);
  inst._zod.parse = (payload, _ctx) => {
    const input = payload.value;
    if (input === null)
      return payload;
    payload.issues.push({
      expected: "null",
      code: "invalid_type",
      input,
      inst
    });
    return payload;
  };
});
var $ZodUnknown = /* @__PURE__ */ $constructor("$ZodUnknown", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload) => payload;
});
var $ZodNever = /* @__PURE__ */ $constructor("$ZodNever", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, _ctx) => {
    payload.issues.push({
      expected: "never",
      code: "invalid_type",
      input: payload.value,
      inst
    });
    return payload;
  };
});
function capSize(inst, size) {
  const caps = sizeCaps(inst._zod.def.checks);
  if (!caps.length)
    return;
  const cap = Math.min(...caps.map((c) => c[0]));
  const parse = inst._zod.parse;
  inst._zod.parse = (payload, ctx) => {
    const n = size(payload.value);
    if (n > cap && !ctx?.skipChecks && ctx?.direction !== "backward") {
      for (const [max, ch] of sizeCaps(inst._zod.def.checks)) {
        if (n > max && ch._zod.def.when(payload)) {
          const start = payload.issues.length;
          ch._zod.check(payload);
          payload.issues[start].continue = false;
          attachSchema(payload.issues, start, inst);
          return payload;
        }
      }
    }
    return parse(payload, ctx);
  };
}
var arraySize = (input) => Array.isArray(input) ? input.length : -1;
function handleArrayResult(result, final, index) {
  if (result.issues.length) {
    final.issues.push(...prefixIssues(index, result.issues));
  }
  final.value[index] = result.value;
}
var $ZodArray = /* @__PURE__ */ $constructor("$ZodArray", (inst, def) => {
  $ZodType.init(inst, def);
  const memo = globalConfig.memoizer;
  memo?.attach(inst);
  inst._zod.parse = (payload, ctx) => {
    const input = payload.value;
    if (!Array.isArray(input)) {
      payload.issues.push({
        expected: "array",
        code: "invalid_type",
        input,
        inst
      });
      return payload;
    }
    payload.value = memo ? memo.alloc(inst, payload, Array(input.length), ctx) : Array(input.length);
    const proms = [];
    const abortEarly = ctx?.abortEarly;
    for (let i = 0;i < input.length; i++) {
      const item = input[i];
      const result = def.element._zod.run({
        value: item,
        issues: []
      }, ctx);
      if (result instanceof Promise) {
        proms.push(result.then((result) => handleArrayResult(result, payload, i)));
      } else {
        handleArrayResult(result, payload, i);
        if (abortEarly && result.issues.length !== 0 && aborted(result))
          break;
      }
    }
    if (proms.length) {
      return Promise.all(proms).then(() => payload);
    }
    return payload;
  };
  capSize(inst, arraySize);
});
function handlePropertyResult(result, final, key, input, optin, optout) {
  const isPresent = key in input;
  const isOptionalOut = optout === "optional";
  if (!isPresent && isOptionalOut && optin === "optional") {
    return;
  }
  if (result.issues.length) {
    if (optin !== undefined && isOptionalOut && !isPresent) {
      return;
    }
    final.issues.push(...prefixIssues(key, result.issues));
  }
  if (!isPresent && optin === undefined) {
    if (!result.issues.length) {
      final.issues.push({
        code: "invalid_type",
        expected: "nonoptional",
        input: undefined,
        path: [key]
      });
    }
    return;
  }
  if (result.value === undefined) {
    if (isPresent || optin === "defaulted" && !isOptionalOut) {
      final.value[key] = undefined;
    }
  } else {
    final.value[key] = result.value;
  }
}
var NO_SYMBOL_KEYS = [];
function normalizeDef(def) {
  const keys = Object.keys(def.shape);
  const ownSymbols = Object.getOwnPropertySymbols(def.shape);
  const symbolKeys = ownSymbols.length ? ownSymbols : NO_SYMBOL_KEYS;
  const allKeys = symbolKeys.length ? [...keys, ...symbolKeys] : keys;
  for (const k of allKeys) {
    if (!def.shape?.[k]?._zod?.traits?.has("$ZodType")) {
      throw new Error(`Invalid element at key "${String(k)}": expected a Zod schema`);
    }
  }
  const okeys = optionalKeys(def.shape);
  return {
    ...def,
    allKeys,
    symbolKeys,
    keySet: new Set(keys),
    numKeys: keys.length,
    optionalKeys: new Set(okeys)
  };
}
function handleCatchall(proms, input, payload, ctx, def, inst, abortEarly) {
  const unrecognized = [];
  const keySet = def.keySet;
  const _catchall = def.catchall._zod;
  const t = _catchall.def.type;
  const optin = _catchall.optin;
  const optout = _catchall.optout;
  let seen = 0;
  for (const key in input) {
    if (abortEarly && payload.issues.length !== seen) {
      if (aborted(payload, seen))
        break;
      seen = payload.issues.length;
    }
    if (keySet.has(key))
      continue;
    if (key === "__proto__") {
      if (t === "never")
        unrecognized.push(key);
      continue;
    }
    if (t === "never") {
      unrecognized.push(key);
      continue;
    }
    const r = _catchall.run({ value: input[key], issues: [] }, ctx);
    if (r instanceof Promise) {
      proms.push(r.then((r) => handlePropertyResult(r, payload, key, input, optin, optout)));
    } else {
      handlePropertyResult(r, payload, key, input, optin, optout);
    }
  }
  if (unrecognized.length) {
    payload.issues.push({
      code: "unrecognized_keys",
      keys: unrecognized,
      input,
      inst,
      continue: true
    });
  }
  if (!proms.length)
    return payload;
  return Promise.all(proms).then(() => {
    return payload;
  });
}
var $ZodObject = /* @__PURE__ */ $constructor("$ZodObject", (inst, def) => {
  $ZodType.init(inst, def);
  const desc = Object.getOwnPropertyDescriptor(def, "shape");
  const sh = desc?.get ? desc.get.raw : def.shape ?? {};
  if (sh) {
    const get = () => {
      const newSh = { ...sh };
      Object.defineProperty(def, "shape", { value: newSh });
      get.raw = newSh;
      return newSh;
    };
    get.raw = sh;
    Object.defineProperty(def, "shape", { get });
  }
  const _normalized = cached(() => normalizeDef(def));
  defineLazyInternal(inst, "propValues", (zod) => {
    const shape = zod.def.shape;
    const propValues = {};
    for (const key in shape) {
      const field = shape[key]._zod;
      if (field.values) {
        if (!Object.prototype.hasOwnProperty.call(propValues, key)) {
          assignProp(propValues, key, new Set);
        }
        for (const v of field.values)
          propValues[key].add(v);
        if (field.optin !== undefined)
          propValues[key].add(undefined);
      }
    }
    return propValues;
  });
  const isObject2 = isObject;
  const catchall = def.catchall;
  let value;
  const memo = globalConfig.memoizer;
  memo?.attach(inst);
  inst._zod.parse = (payload, ctx) => {
    value ?? (value = _normalized.value);
    const input = payload.value;
    if (!isObject2(input)) {
      payload.issues.push({
        expected: "object",
        code: "invalid_type",
        input,
        inst
      });
      return payload;
    }
    payload.value = memo ? memo.alloc(inst, payload, {}, ctx) : {};
    const proms = [];
    const shape = value.shape;
    const abortEarly = ctx?.abortEarly;
    let seen = payload.issues.length;
    for (const key of value.allKeys) {
      if (abortEarly && payload.issues.length !== seen) {
        if (aborted(payload, seen))
          break;
        seen = payload.issues.length;
      }
      if (key === "__proto__")
        continue;
      const el = shape[key];
      const optin = el._zod.optin;
      const optout = el._zod.optout;
      const r = el._zod.run({ value: input[key], issues: [] }, ctx);
      if (r instanceof Promise) {
        proms.push(r.then((r) => handlePropertyResult(r, payload, key, input, optin, optout)));
      } else {
        handlePropertyResult(r, payload, key, input, optin, optout);
      }
    }
    if (!catchall) {
      return proms.length ? Promise.all(proms).then(() => payload) : payload;
    }
    return handleCatchall(proms, input, payload, ctx, _normalized.value, inst, abortEarly === true);
  };
});
var $ZodObjectJIT = /* @__PURE__ */ $constructor("$ZodObjectJIT", (inst, def) => {
  $ZodObject.init(inst, def);
  const superParse = inst._zod.parse;
  const _normalized = cached(() => normalizeDef(def));
  const memo = globalConfig.memoizer;
  const generateFastpass = (shape) => {
    const normalized = _normalized.value;
    const syms = normalized.symbolKeys;
    const doc = new Doc(["payload", "ctx"], { shape, inst, memo, syms });
    const parseStr = (k) => `shape[${k}]._zod.run({ value: input[${k}], issues: [] }, ctx)`;
    const prefixStr = (id, k) => `
          let ${id}_ab = false;
          for (let i = 0; i < ${id}.issues.length; i++) {
            const iss = ${id}.issues[i];
            iss.path = iss.path ? [${k}, ...iss.path] : [${k}];
            payload.issues.push(iss);
            if (iss.continue !== true) ${id}_ab = true;
          }
          if (${id}_ab && ctx && ctx.abortEarly) {
            payload.value = newResult;
            return payload;
          }`;
    doc.write(`const input = payload.value;`);
    const ids = Object.create(null);
    let counter = 0;
    for (const key of normalized.allKeys) {
      ids[key] = `key_${counter++}`;
    }
    doc.write(memo ? `const newResult = memo.alloc(inst, payload, {}, ctx);` : `const newResult = {};`);
    for (const key of normalized.allKeys) {
      if (key === "__proto__")
        continue;
      const id = ids[key];
      const k = typeof key === "symbol" ? `syms[${syms.indexOf(key)}]` : esc(key);
      const isPresent = `${k} in input`;
      const schema = shape[key];
      const optin = schema?._zod?.optin;
      const isOptionalIn = optin !== undefined;
      const isOptionalOut = schema?._zod?.optout === "optional";
      doc.write(`const ${id} = ${parseStr(k)};`);
      if (isOptionalIn && isOptionalOut) {
        const assign = optin === "optional" ? `${id}_present` : `${id}.value !== undefined || ${id}_present`;
        doc.write(`
        const ${id}_present = ${isPresent};
        if (!${id}.issues.length || ${id}_present) {
          if (${id}.issues.length) {${prefixStr(id, k)}
          }

          if (${assign}) {
            newResult[${k}] = ${id}.value;
          }
        }

      `);
      } else if (!isOptionalIn) {
        doc.write(`
        const ${id}_present = ${isPresent};
        if (${id}.issues.length) {${prefixStr(id, k)}
        }
        if (!${id}_present && !${id}.issues.length) {
          payload.issues.push({
            code: "invalid_type",
            expected: "nonoptional",
            input: undefined,
            path: [${k}]
          });
          if (ctx && ctx.abortEarly) {
            payload.value = newResult;
            return payload;
          }
        }

        if (${id}_present) {
          newResult[${k}] = ${id}.value;
        }

      `);
      } else {
        doc.write(`
        if (${id}.issues.length) {${prefixStr(id, k)}
        }
      `);
        if (optin === "defaulted") {
          doc.write(`newResult[${k}] = ${id}.value;`);
        } else {
          doc.write(`
        if (${id}.value !== undefined || ${isPresent}) {
          newResult[${k}] = ${id}.value;
        }
      `);
        }
      }
    }
    doc.write(`payload.value = newResult;`);
    doc.write(`return payload;`);
    return doc.compile();
  };
  let fastpass;
  const isObject2 = isObject;
  const jit = !globalConfig.jitless;
  const allowsEval2 = allowsEval;
  const fastEnabled = jit && allowsEval2.value;
  const catchall = def.catchall;
  let value;
  inst._zod.parse = (payload, ctx) => {
    value ?? (value = _normalized.value);
    const input = payload.value;
    if (!isObject2(input)) {
      payload.issues.push({
        expected: "object",
        code: "invalid_type",
        input,
        inst
      });
      return payload;
    }
    if (jit && fastEnabled && ctx?.async === false && ctx.jitless !== true) {
      if (!fastpass)
        fastpass = generateFastpass(def.shape);
      payload = fastpass(payload, ctx);
      if (!catchall)
        return payload;
      return handleCatchall([], input, payload, ctx, value, inst, ctx?.abortEarly === true);
    }
    return superParse(payload, ctx);
  };
});
function handleUnionResults(results, final, inst, ctx) {
  for (const result of results) {
    if (result.issues.length === 0) {
      final.value = result.value;
      return final;
    }
  }
  const nonaborted = results.filter((r) => !aborted(r));
  if (nonaborted.length === 1) {
    final.value = nonaborted[0].value;
    return nonaborted[0];
  }
  final.issues.push({
    code: "invalid_union",
    input: final.value,
    inst,
    errors: results.map((result) => result.issues.map((iss) => finalizeIssue(iss, ctx, config())))
  });
  return final;
}
var $ZodUnion = /* @__PURE__ */ $constructor("$ZodUnion", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazyInternal(inst, "optin", (zod) => zod.def.options.some((o) => o._zod.optin === "defaulted") ? "defaulted" : zod.def.options.some((o) => o._zod.optin !== undefined) ? "optional" : undefined);
  defineLazyInternal(inst, "optout", (zod) => zod.def.options.some((o) => o._zod.optout === "optional") ? "optional" : undefined);
  defineLazyInternal(inst, "values", (zod) => {
    if (zod.def.options.every((o) => o._zod.values)) {
      return new Set(zod.def.options.flatMap((option) => Array.from(option._zod.values)));
    }
    return;
  });
  defineLazyInternal(inst, "pattern", (zod) => {
    if (zod.def.options.every((o) => o._zod.pattern)) {
      const patterns = zod.def.options.map((o) => o._zod.pattern);
      return new RegExp(`^(${patterns.map((p) => cleanRegex(p.source)).join("|")})$`);
    }
    return;
  });
  const first = def.options.length === 1 ? def.options[0]._zod.run : null;
  inst._zod.parse = (payload, ctx) => {
    if (first) {
      return first(payload, ctx);
    }
    let async = false;
    const results = [];
    for (const option of def.options) {
      const result = option._zod.run({
        value: payload.value,
        issues: []
      }, ctx);
      if (result instanceof Promise) {
        results.push(result);
        async = true;
      } else {
        if (result.issues.length === 0)
          return result;
        results.push(result);
      }
    }
    if (!async)
      return handleUnionResults(results, payload, inst, ctx);
    return Promise.all(results).then((results) => {
      return handleUnionResults(results, payload, inst, ctx);
    });
  };
});
function discriminatorMap(def) {
  const map = new Map;
  for (const option of def.options) {
    const values = option._zod.propValues?.[def.discriminator];
    if (!values || values.size === 0)
      throw new Error(`Invalid discriminated union option at index "${def.options.indexOf(option)}"`);
    for (const value of values) {
      if (map.has(value)) {
        if (value !== undefined)
          throw new Error(`Duplicate discriminator value "${String(value)}"`);
        map.set(value, null);
      } else {
        map.set(value, option);
      }
    }
  }
  return map;
}
var $ZodDiscriminatedUnion = /* @__PURE__ */ $constructor("$ZodDiscriminatedUnion", (inst, def) => {
  def.inclusive = false;
  $ZodUnion.init(inst, def);
  const _super = inst._zod.parse;
  defineLazyInternal(inst, "propValues", (zod) => {
    const propValues = {};
    let undefinedCount = 0;
    for (const option of zod.def.options) {
      const pv = option._zod.propValues;
      if (!pv || Object.keys(pv).length === 0)
        throw new Error(`Invalid discriminated union option at index "${zod.def.options.indexOf(option)}"`);
      if (pv[zod.def.discriminator]?.has(undefined))
        undefinedCount++;
      for (const [k, v] of Object.entries(pv)) {
        if (!Object.prototype.hasOwnProperty.call(propValues, k)) {
          assignProp(propValues, k, new Set);
        }
        for (const val of v) {
          propValues[k].add(val);
        }
      }
    }
    if (!zod.def.unionFallback && undefinedCount > 1)
      propValues[zod.def.discriminator]?.delete(undefined);
    return propValues;
  });
  def.options.forEach((option, i) => {
    const propShape = rawShape(option._zod.def);
    if (propShape && !Object.prototype.hasOwnProperty.call(propShape, def.discriminator)) {
      throw new Error(`Invalid discriminated union option at index "${i}"`);
    }
  });
  const disc = cached(() => discriminatorMap(def));
  inst._zod.parse = (payload, ctx) => {
    const input = payload.value;
    if (!isObject(input)) {
      payload.issues.push({
        code: "invalid_type",
        expected: "object",
        input,
        inst
      });
      return payload;
    }
    const value = input?.[def.discriminator];
    const opt = disc.value.get(value);
    if (opt && (value !== undefined || ctx.direction !== "backward")) {
      return opt._zod.run(payload, ctx);
    }
    if (def.unionFallback || ctx.direction === "backward") {
      return _super(payload, ctx);
    }
    payload.issues.push({
      code: "invalid_union",
      errors: [],
      note: "No matching discriminator",
      discriminator: def.discriminator,
      options: Array.from(disc.value.keys()).filter((value) => disc.value.get(value) !== null),
      input,
      path: [def.discriminator],
      inst
    });
    return payload;
  };
});
var $ZodIntersection = /* @__PURE__ */ $constructor("$ZodIntersection", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, ctx) => {
    const input = payload.value;
    const left = def.left._zod.run({ value: input, issues: [] }, ctx);
    const right = def.right._zod.run({ value: input, issues: [] }, ctx);
    const async = left instanceof Promise || right instanceof Promise;
    if (async) {
      return Promise.all([left, right]).then(([left, right]) => {
        return handleIntersectionResults(payload, left, right);
      });
    }
    return handleIntersectionResults(payload, left, right);
  };
});
function mergeValues(a, b) {
  if (a === b) {
    return { valid: true, data: a };
  }
  if (a instanceof Date && b instanceof Date && +a === +b) {
    return { valid: true, data: a };
  }
  if (isPlainObject(a) && isPlainObject(b)) {
    const bKeys = Object.keys(b);
    const sharedKeys = Object.keys(a).filter((key) => bKeys.indexOf(key) !== -1);
    const newObj = { ...a, ...b };
    if (Object.prototype.hasOwnProperty.call(newObj, "__proto__"))
      delete newObj.__proto__;
    for (const key of sharedKeys) {
      if (key === "__proto__")
        continue;
      const sharedValue = mergeValues(a[key], b[key]);
      if (!sharedValue.valid) {
        return {
          valid: false,
          mergeErrorPath: [key, ...sharedValue.mergeErrorPath]
        };
      }
      newObj[key] = sharedValue.data;
    }
    return { valid: true, data: newObj };
  }
  if (Array.isArray(a) && Array.isArray(b)) {
    if (a.length !== b.length) {
      return { valid: false, mergeErrorPath: [] };
    }
    const newArray = [];
    for (let index = 0;index < a.length; index++) {
      const itemA = a[index];
      const itemB = b[index];
      const sharedValue = mergeValues(itemA, itemB);
      if (!sharedValue.valid) {
        return {
          valid: false,
          mergeErrorPath: [index, ...sharedValue.mergeErrorPath]
        };
      }
      newArray.push(sharedValue.data);
    }
    return { valid: true, data: newArray };
  }
  return { valid: false, mergeErrorPath: [] };
}
function handleIntersectionResults(result, left, right) {
  const unrecKeys = new Map;
  let unrecIssue;
  const keyIssues = new Map;
  const collect = (iss, side) => {
    let keys;
    if (iss.code === "unrecognized_keys" && !iss.path?.length) {
      unrecIssue ?? (unrecIssue = iss);
      keys = iss.keys;
    } else if (iss.code === "invalid_key" && iss.origin === "record" && iss.path?.length === 1) {
      const k = String(iss.path[0]);
      if (!keyIssues.has(k))
        keyIssues.set(k, iss);
      keys = [k];
    } else {
      return false;
    }
    for (const k of keys) {
      if (!unrecKeys.has(k))
        unrecKeys.set(k, {});
      unrecKeys.get(k)[side] = true;
    }
    return true;
  };
  for (const iss of left.issues) {
    if (!collect(iss, "l"))
      result.issues.push(iss);
  }
  for (const iss of right.issues) {
    if (!collect(iss, "r"))
      result.issues.push(iss);
  }
  const bothKeys = [...unrecKeys].filter(([, f]) => f.l && f.r).map(([k]) => k);
  if (bothKeys.length) {
    const aggregated = unrecIssue ? bothKeys.filter((k) => unrecIssue.keys.includes(k)) : [];
    if (aggregated.length)
      result.issues.push({ ...unrecIssue, keys: aggregated });
    for (const k of bothKeys) {
      if (!aggregated.includes(k) && keyIssues.has(k))
        result.issues.push(keyIssues.get(k));
    }
  }
  const merged = mergeValues(left.value, right.value);
  if (!merged.valid) {
    if (aborted(result))
      return result;
    throw new Error(`Unmergable intersection. Error path: ` + `${JSON.stringify(merged.mergeErrorPath)}`);
  }
  result.value = merged.data;
  return result;
}
var $ZodRecord = /* @__PURE__ */ $constructor("$ZodRecord", (inst, def) => {
  $ZodType.init(inst, def);
  const memo = globalConfig.memoizer;
  memo?.attach(inst);
  inst._zod.parse = (payload, ctx) => {
    const input = payload.value;
    if (!isPlainObject(input)) {
      payload.issues.push({
        expected: "record",
        code: "invalid_type",
        input,
        inst
      });
      return payload;
    }
    const proms = [];
    const values = def.keyType._zod.values;
    if (values && !def.partial) {
      payload.value = memo ? memo.alloc(inst, payload, {}, ctx) : {};
      const recordKeys = new Set;
      for (const key of values) {
        if (typeof key === "string" || typeof key === "number" || typeof key === "symbol") {
          recordKeys.add(typeof key === "number" ? key.toString() : key);
          if (key === "__proto__")
            continue;
          const keyResult = def.keyType._zod.run({ value: key, issues: [] }, ctx);
          if (keyResult instanceof Promise) {
            throw new Error("Async schemas not supported in object keys currently");
          }
          if (keyResult.issues.length) {
            payload.issues.push({
              code: "invalid_key",
              origin: "record",
              issues: keyResult.issues.map((iss) => finalizeIssue(iss, ctx, config())),
              input: key,
              path: [key],
              inst
            });
            continue;
          }
          const outKey = keyResult.value;
          if (outKey === "__proto__")
            continue;
          const result = def.valueType._zod.run({ value: input[key], issues: [] }, ctx);
          if (result instanceof Promise) {
            proms.push(result.then((result) => {
              if (result.issues.length) {
                payload.issues.push(...prefixIssues(key, result.issues));
              }
              payload.value[outKey] = result.value;
            }));
          } else {
            if (result.issues.length) {
              payload.issues.push(...prefixIssues(key, result.issues));
            }
            payload.value[outKey] = result.value;
          }
        }
      }
      let unrecognized;
      for (const key in input) {
        if (!recordKeys.has(key)) {
          if (def.mode === "loose") {
            if (key === "__proto__")
              continue;
            payload.value[key] = input[key];
          } else {
            unrecognized = unrecognized ?? [];
            unrecognized.push(key);
          }
        }
      }
      if (unrecognized && unrecognized.length > 0) {
        payload.issues.push({
          code: "unrecognized_keys",
          input,
          inst,
          keys: unrecognized,
          continue: true
        });
      }
    } else {
      payload.value = memo ? memo.alloc(inst, payload, {}, ctx) : {};
      let unrecognized;
      for (const key of Reflect.ownKeys(input)) {
        if (key === "__proto__")
          continue;
        if (!Object.prototype.propertyIsEnumerable.call(input, key))
          continue;
        let keyResult = def.keyType._zod.run({ value: key, issues: [] }, ctx);
        if (keyResult instanceof Promise) {
          throw new Error("Async schemas not supported in object keys currently");
        }
        const checkNumericKey = typeof key === "string" && number.test(key) && keyResult.issues.length;
        if (checkNumericKey) {
          const retryResult = def.keyType._zod.run({ value: Number(key), issues: [] }, ctx);
          if (retryResult instanceof Promise) {
            throw new Error("Async schemas not supported in object keys currently");
          }
          if (retryResult.issues.length === 0) {
            keyResult = retryResult;
          }
        }
        if (keyResult.issues.length) {
          if (def.mode === "loose") {
            payload.value[key] = input[key];
          } else if (values) {
            unrecognized = unrecognized ?? [];
            unrecognized.push(key);
          } else {
            payload.issues.push({
              code: "invalid_key",
              origin: "record",
              issues: keyResult.issues.map((iss) => finalizeIssue(iss, ctx, config())),
              input: key,
              path: [key],
              inst
            });
          }
          continue;
        }
        const outKey = keyResult.value;
        if (outKey === "__proto__")
          continue;
        const result = def.valueType._zod.run({ value: input[key], issues: [] }, ctx);
        if (result instanceof Promise) {
          proms.push(result.then((result) => {
            if (result.issues.length) {
              payload.issues.push(...prefixIssues(key, result.issues));
            }
            payload.value[outKey] = result.value;
          }));
        } else {
          if (result.issues.length) {
            payload.issues.push(...prefixIssues(key, result.issues));
          }
          payload.value[outKey] = result.value;
        }
      }
      if (unrecognized && unrecognized.length > 0) {
        payload.issues.push({
          code: "unrecognized_keys",
          input,
          inst,
          keys: unrecognized,
          continue: true
        });
      }
    }
    if (proms.length) {
      return Promise.all(proms).then(() => payload);
    }
    return payload;
  };
});
var $ZodEnum = /* @__PURE__ */ $constructor("$ZodEnum", (inst, def) => {
  $ZodType.init(inst, def);
  const values = getEnumValues(def.entries);
  const valuesSet = new Set(values);
  inst._zod.values = valuesSet;
  defineLazyInternal(inst, "pattern", (zod) => {
    const patternValues = getEnumValues(zod.def.entries).filter((k) => propertyKeyTypes.has(typeof k));
    return new RegExp(patternValues.length ? `^(${patternValues.map((o) => escapeRegex(o.toString())).join("|")})$` : "^[^\\s\\S]$");
  });
  inst._zod.parse = (payload, _ctx) => {
    const input = payload.value;
    if (valuesSet.has(input)) {
      return payload;
    }
    payload.issues.push({
      code: "invalid_value",
      values,
      input,
      inst
    });
    return payload;
  };
});
var $ZodLiteral = /* @__PURE__ */ $constructor("$ZodLiteral", (inst, def) => {
  $ZodType.init(inst, def);
  const values = new Set(def.values);
  inst._zod.values = values;
  defineLazyInternal(inst, "pattern", (zod) => {
    const vals = zod.def.values;
    return new RegExp(vals.length ? `^(${vals.map((o) => typeof o === "string" ? escapeRegex(o) : o ? escapeRegex(o.toString()) : String(o)).join("|")})$` : "^[^\\s\\S]$");
  });
  inst._zod.parse = (payload, _ctx) => {
    const input = payload.value;
    if (values.has(input)) {
      return payload;
    }
    payload.issues.push({
      code: "invalid_value",
      values: def.values,
      input,
      inst
    });
    return payload;
  };
});
var $ZodTransform = /* @__PURE__ */ $constructor("$ZodTransform", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.optin = "optional";
  globalConfig.memoizer?.guard(inst);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      throw new $ZodEncodeError(inst.constructor.name);
    }
    const _out = def.transform(payload.value, payload);
    if (ctx.async) {
      const output = _out instanceof Promise ? _out : Promise.resolve(_out);
      return output.then((output) => {
        payload.value = output;
        return payload;
      });
    }
    if (_out instanceof Promise) {
      throw new $ZodAsyncError;
    }
    payload.value = _out;
    return payload;
  };
});
function handleOptionalResult(payload, result) {
  payload.value = result.issues.length ? undefined : result.value;
  return payload;
}
var $ZodOptional = /* @__PURE__ */ $constructor("$ZodOptional", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazyInternal(inst, "optin", (zod) => zod.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional");
  inst._zod.optout = "optional";
  defineLazyInternal(inst, "values", (zod) => {
    const values = zod.def.innerType._zod.values;
    return values ? new Set([...values, undefined]) : undefined;
  });
  defineLazyInternal(inst, "pattern", (zod) => {
    const pattern = zod.def.innerType._zod.pattern;
    return pattern ? new RegExp(`^(${cleanRegex(pattern.source)})?$`) : undefined;
  });
  inst._zod.parse = (payload, ctx) => {
    if (payload.value === undefined) {
      if (def.innerType._zod.optin !== "defaulted")
        return payload;
      const result = def.innerType._zod.run({ value: payload.value, issues: [] }, ctx);
      if (result instanceof Promise)
        return result.then((result) => handleOptionalResult(payload, result));
      return handleOptionalResult(payload, result);
    }
    return def.innerType._zod.run(payload, ctx);
  };
});
var $ZodExactOptional = /* @__PURE__ */ $constructor("$ZodExactOptional", (inst, def) => {
  $ZodOptional.init(inst, def);
  defineLazyInternal(inst, "values", (zod) => zod.def.innerType._zod.values);
  defineLazyInternal(inst, "pattern", (zod) => zod.def.innerType._zod.pattern);
  inst._zod.parse = (payload, ctx) => {
    return def.innerType._zod.run(payload, ctx);
  };
});
var $ZodNullable = /* @__PURE__ */ $constructor("$ZodNullable", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazyInternal(inst, "optin", (zod) => zod.def.innerType._zod.optin);
  defineLazyInternal(inst, "optout", (zod) => zod.def.innerType._zod.optout);
  defineLazyInternal(inst, "pattern", (zod) => {
    const pattern = zod.def.innerType._zod.pattern;
    return pattern ? new RegExp(`^(${cleanRegex(pattern.source)}|null)$`) : undefined;
  });
  defineLazyInternal(inst, "values", (zod) => {
    return zod.def.innerType._zod.values ? new Set([...zod.def.innerType._zod.values, null]) : undefined;
  });
  inst._zod.parse = (payload, ctx) => {
    if (payload.value === null)
      return payload;
    return def.innerType._zod.run(payload, ctx);
  };
});
var $ZodDefault = /* @__PURE__ */ $constructor("$ZodDefault", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.optin = "defaulted";
  defineLazyInternal(inst, "values", (zod) => zod.def.innerType._zod.values);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      return def.innerType._zod.run(payload, ctx);
    }
    if (payload.value === undefined) {
      payload.value = def.defaultValue;
      return payload;
    }
    const result = def.innerType._zod.run(payload, ctx);
    if (result instanceof Promise) {
      return result.then((result) => handleDefaultResult(result, def));
    }
    return handleDefaultResult(result, def);
  };
});
function handleDefaultResult(payload, def) {
  if (payload.value === undefined) {
    payload.value = def.defaultValue;
  }
  return payload;
}
var $ZodPrefault = /* @__PURE__ */ $constructor("$ZodPrefault", (inst, def) => {
  $ZodType.init(inst, def);
  inst._zod.optin = "defaulted";
  defineLazyInternal(inst, "values", (zod) => zod.def.innerType._zod.values);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      return def.innerType._zod.run(payload, ctx);
    }
    if (payload.value === undefined) {
      payload.value = def.defaultValue;
    }
    return def.innerType._zod.run(payload, ctx);
  };
});
var $ZodNonOptional = /* @__PURE__ */ $constructor("$ZodNonOptional", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazyInternal(inst, "values", (zod) => {
    const v = zod.def.innerType._zod.values;
    return v ? new Set([...v].filter((x) => x !== undefined)) : undefined;
  });
  inst._zod.parse = (payload, ctx) => {
    const result = def.innerType._zod.run(payload, ctx);
    if (result instanceof Promise) {
      return result.then((result) => handleNonOptionalResult(result, inst));
    }
    return handleNonOptionalResult(result, inst);
  };
});
function handleNonOptionalResult(payload, inst) {
  if (!payload.issues.length && payload.value === undefined) {
    payload.issues.push({
      code: "invalid_type",
      expected: "nonoptional",
      input: payload.value,
      inst
    });
  }
  return payload;
}
function handleCatchResult(payload, result, def, ctx) {
  if (!result.issues.length) {
    payload.value = result.value;
    if (result.memo)
      payload.memo = true;
    return payload;
  }
  payload.value = def.catchValue({
    ...result,
    value: payload.value,
    error: {
      issues: result.issues.map((iss) => finalizeIssue(iss, ctx, config()))
    },
    input: payload.value
  });
  return payload;
}
var $ZodCatch = /* @__PURE__ */ $constructor("$ZodCatch", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazyInternal(inst, "optin", (zod) => zod.def.innerType._zod.optin === "defaulted" ? "defaulted" : "optional");
  defineLazyInternal(inst, "optout", (zod) => zod.def.innerType._zod.optout);
  defineLazyInternal(inst, "values", (zod) => zod.def.innerType._zod.values);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      return def.innerType._zod.run(payload, ctx);
    }
    const result = def.innerType._zod.run({ value: payload.value, issues: [] }, ctx);
    if (result instanceof Promise) {
      return result.then((result) => handleCatchResult(payload, result, def, ctx));
    }
    return handleCatchResult(payload, result, def, ctx);
  };
});
var $ZodPipe = /* @__PURE__ */ $constructor("$ZodPipe", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazyInternal(inst, "values", (zod) => zod.def.in._zod.values);
  defineLazyInternal(inst, "optin", (zod) => zod.def.in._zod.optin);
  defineLazyInternal(inst, "optout", (zod) => zod.def.out._zod.optout);
  defineLazyInternal(inst, "propValues", (zod) => zod.def.in._zod.propValues);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      const right = def.out._zod.run(payload, ctx);
      if (right instanceof Promise) {
        return right.then((right) => handlePipeResult(right, def.in, ctx));
      }
      return handlePipeResult(right, def.in, ctx);
    }
    const left = def.in._zod.run(payload, ctx);
    if (left instanceof Promise) {
      return left.then((left) => handlePipeResult(left, def.out, ctx));
    }
    return handlePipeResult(left, def.out, ctx);
  };
});
function handlePipeResult(left, next, ctx) {
  if (left.issues.some((iss) => iss.code !== "unrecognized_keys")) {
    left.aborted = true;
    return left;
  }
  return next._zod.run({ value: left.value, issues: left.issues }, ctx);
}
var $ZodReadonly = /* @__PURE__ */ $constructor("$ZodReadonly", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazyInternal(inst, "propValues", (zod) => zod.def.innerType._zod.propValues);
  defineLazyInternal(inst, "values", (zod) => zod.def.innerType._zod.values);
  defineLazyInternal(inst, "optin", (zod) => zod.def.innerType?._zod?.optin);
  defineLazyInternal(inst, "optout", (zod) => zod.def.innerType?._zod?.optout);
  inst._zod.parse = (payload, ctx) => {
    if (ctx.direction === "backward") {
      return def.innerType._zod.run(payload, ctx);
    }
    const result = def.innerType._zod.run(payload, ctx);
    if (result instanceof Promise) {
      return result.then(handleReadonlyResult);
    }
    return handleReadonlyResult(result);
  };
});
function handleReadonlyResult(payload) {
  if (!payload.memo)
    payload.value = Object.freeze(payload.value);
  return payload;
}
var $ZodLazy = /* @__PURE__ */ $constructor("$ZodLazy", (inst, def) => {
  $ZodType.init(inst, def);
  defineLazy(inst._zod, "innerType", () => {
    const d = def;
    if (!d._cachedInner)
      d._cachedInner = def.getter();
    return d._cachedInner;
  });
  defineLazyInternal(inst, "pattern", (zod) => zod.innerType?._zod?.pattern);
  defineLazyInternal(inst, "propValues", (zod) => zod.innerType?._zod?.propValues);
  defineLazyInternal(inst, "optin", (zod) => zod.innerType?._zod?.optin ?? undefined);
  defineLazyInternal(inst, "optout", (zod) => zod.innerType?._zod?.optout ?? undefined);
  inst._zod.parse = (payload, ctx) => {
    const inner = inst._zod.innerType;
    return inner._zod.run(payload, ctx);
  };
});
var $ZodCustom = /* @__PURE__ */ $constructor("$ZodCustom", (inst, def) => {
  $ZodCheck.init(inst, def);
  $ZodType.init(inst, def);
  inst._zod.parse = (payload, _) => {
    return payload;
  };
  inst._zod.check = (payload) => {
    const input = payload.value;
    const r = def.fn(input);
    if (r instanceof Promise) {
      return r.then((r) => handleRefineResult(r, payload, input, inst));
    }
    handleRefineResult(r, payload, input, inst);
    return;
  };
});
function handleRefineResult(result, payload, input, inst) {
  if (!result) {
    const _iss = {
      code: "custom",
      input,
      inst,
      path: [...inst._zod.def.path ?? []],
      continue: !inst._zod.def.abort
    };
    if (inst._zod.def.params)
      _iss.params = inst._zod.def.params;
    payload.issues.push(issue(_iss));
  }
}
// node_modules/zod/v4/core/memoizer.js
class $ZodCyclicError extends Error {
  constructor() {
    super(`Cannot parse a reference cycle that closes through a transform`);
    this.name = "ZodCyclicError";
  }
}
var STATE = "~memo";
var NO_ISSUES = [];
function isRef(value) {
  return value !== null && typeof value === "object";
}
function cloneIssues(issues) {
  return issues.map((iss) => iss.path ? { ...iss, path: iss.path.slice() } : { ...iss });
}
var recursive = /* @__PURE__ */ new WeakMap;
var NONE = 0;
var ASSUMED = 1;
var PROVEN = 2;
function isRecursive(inst, stack, resolve) {
  const cached = recursive.get(inst);
  if (cached !== undefined)
    return cached ? PROVEN : NONE;
  if (stack.has(inst))
    return PROVEN;
  stack.add(inst);
  let result = NONE;
  const check = (child) => {
    if (result !== PROVEN && child?._zod) {
      const answer = isRecursive(child, stack, resolve);
      if (answer > result)
        result = answer;
    }
  };
  const shape = (sh, spread) => {
    let answer = NONE;
    for (const key of Reflect.ownKeys(sh)) {
      const desc = Object.getOwnPropertyDescriptor(sh, key);
      if (spread && !desc.enumerable)
        continue;
      const child = desc.get ? ASSUMED : desc.value?._zod ? isRecursive(desc.value, stack, resolve) : NONE;
      if (child > answer)
        answer = child;
    }
    return answer;
  };
  const merge = (answer) => {
    if (answer > result)
      result = answer;
  };
  const def = inst._zod.def;
  const kind = def.type;
  switch (kind) {
    case "object": {
      const raw = rawShape(def);
      merge(raw ? shape(raw, true) : ASSUMED);
      check(def.catchall);
      break;
    }
    case "array":
      check(def.element);
      break;
    case "tuple":
      for (const el of def.items)
        check(el);
      check(def.rest);
      break;
    case "record":
    case "map":
      check(def.keyType);
      check(def.valueType);
      break;
    case "set":
      check(def.valueType);
      break;
    case "union":
      for (const el of def.options)
        check(el);
      break;
    case "intersection":
      check(def.left);
      check(def.right);
      break;
    case "optional":
    case "nullable":
    case "default":
    case "prefault":
    case "catch":
    case "readonly":
    case "nonoptional":
    case "promise":
    case "success":
      check(def.innerType);
      break;
    case "pipe":
      check(def.in);
      check(def.out);
      break;
    case "function":
      check(def.input);
      check(def.output);
      break;
    case "lazy": {
      const inner = def._cachedInner ?? (resolve ? inst._zod.innerType : undefined);
      merge(inner ? isRecursive(inner, stack, false) : ASSUMED);
      break;
    }
    case "template_literal":
    case "string":
    case "number":
    case "int":
    case "boolean":
    case "bigint":
    case "symbol":
    case "undefined":
    case "null":
    case "void":
    case "never":
    case "any":
    case "unknown":
    case "date":
    case "nan":
    case "enum":
    case "literal":
    case "file":
    case "transform":
    case "custom":
      break;
    default: {
      for (const key in def) {
        const desc = Object.getOwnPropertyDescriptor(def, key);
        if (!desc || desc.get)
          continue;
        const value = desc.value;
        if (!value || typeof value !== "object")
          continue;
        if (value._zod)
          check(value);
        else if (Array.isArray(value))
          for (const el of value)
            check(el);
      }
    }
  }
  stack.delete(inst);
  return settle(inst, result);
}
function settle(inst, answer) {
  if (answer !== ASSUMED)
    recursive.set(inst, answer === PROVEN);
  return answer;
}
function bucketFor(state, inst) {
  let bucket = state.buckets.get(inst);
  if (!bucket) {
    bucket = new WeakMap;
    state.buckets.set(inst, bucket);
  }
  return bucket;
}
var handoff;
var open = [];
var memo = {
  alloc(_inst, payload, empty) {
    const bucket = handoff;
    if (!bucket)
      return empty;
    handoff = undefined;
    const entry = { value: empty, issues: null };
    bucket.set(payload.value, entry);
    open.push(entry);
    return empty;
  },
  guard(inst) {
    var _a;
    (_a = inst._zod).deferred ?? (_a.deferred = []);
    inst._zod.deferred.push(() => {
      const base = inst._zod.parse;
      const wrapped = (payload, ctx) => {
        if (ctx.direction !== "backward" && isBackEdge(ctx, payload.value))
          throw new $ZodCyclicError;
        return base(payload, ctx);
      };
      inst._zod.parse = wrapped;
      if (inst._zod.run === base)
        inst._zod.run = wrapped;
    });
  },
  attach(inst) {
    var _a;
    let isRecursiveInst;
    let rechecked = false;
    let lastCtx;
    let lastBucket;
    (_a = inst._zod).deferred ?? (_a.deferred = []);
    inst._zod.deferred.push(() => {
      const base = inst._zod.parse;
      const wrapped = (payload, ctx) => {
        if (isRecursiveInst === undefined) {
          const walked = isRecursive(inst, new Set, false);
          if (walked === NONE) {
            inst._zod.parse = base;
            if (inst._zod.run === wrapped)
              inst._zod.run = base;
            return base(payload, ctx);
          }
          if (walked === PROVEN || rechecked)
            isRecursiveInst = true;
          else
            rechecked = true;
        }
        const input = payload.value;
        if (!isRef(input))
          return base(payload, ctx);
        let state = ctx[STATE];
        if (!state) {
          state = { buckets: new WeakMap, backEdges: undefined };
          ctx[STATE] = state;
        }
        let bucket;
        if (lastCtx === ctx) {
          bucket = lastBucket;
        } else {
          bucket = bucketFor(state, inst);
          lastCtx = ctx;
          lastBucket = bucket;
        }
        const hit = bucket.get(input);
        if (hit) {
          payload.value = hit.value;
          if (hit.issues) {
            if (hit.issues.length)
              payload.issues.push(...cloneIssues(hit.issues));
          } else {
            payload.memo = true;
            state.backEdges ?? (state.backEdges = new WeakSet);
            state.backEdges.add(hit.value);
          }
          return payload;
        }
        handoff = bucket;
        const depth = open.length;
        const result = base(payload, ctx);
        handoff = undefined;
        const entry = open.length > depth ? open.pop() : undefined;
        if (result instanceof Promise) {
          return result.then((r) => {
            if (entry)
              entry.issues = r.issues.length ? cloneIssues(r.issues) : NO_ISSUES;
            return r;
          });
        }
        if (entry)
          entry.issues = result.issues.length ? cloneIssues(result.issues) : NO_ISSUES;
        return result;
      };
      inst._zod.parse = wrapped;
      if (inst._zod.run === base)
        inst._zod.run = wrapped;
    });
  }
};
function memoizer() {
  return memo;
}
function isBackEdge(ctx, value) {
  const backEdges = ctx[STATE]?.backEdges;
  return backEdges !== undefined && isRef(value) && backEdges.has(value);
}
// node_modules/zod/v4/locales/en.js
var error = () => {
  const Sizable = {
    string: { unit: "characters", verb: "to have" },
    file: { unit: "bytes", verb: "to have" },
    array: { unit: "items", verb: "to have" },
    set: { unit: "items", verb: "to have" },
    map: { unit: "entries", verb: "to have" }
  };
  function getSizing(origin) {
    return Sizable[origin] ?? null;
  }
  const FormatDictionary = {
    regex: "input",
    email: "email address",
    url: "URL",
    emoji: "emoji",
    uuid: "UUID",
    uuidv4: "UUIDv4",
    uuidv6: "UUIDv6",
    nanoid: "nanoid",
    guid: "GUID",
    cuid: "cuid",
    cuid2: "cuid2",
    ulid: "ULID",
    xid: "XID",
    ksuid: "KSUID",
    datetime: "ISO datetime",
    date: "ISO date",
    time: "ISO time",
    duration: "ISO duration",
    ipv4: "IPv4 address",
    ipv6: "IPv6 address",
    mac: "MAC address",
    cidrv4: "IPv4 range",
    cidrv6: "IPv6 range",
    base64: "base64-encoded string",
    base64url: "base64url-encoded string",
    json_string: "JSON string",
    e164: "E.164 number",
    currency_code: "currency code",
    credit_card: "credit card number",
    iban: "IBAN",
    jwt: "JWT",
    template_literal: "input"
  };
  const TypeDictionary = {
    nan: "NaN"
  };
  function getTypeName(type, input) {
    if (type === "number" && typeof input === "number" && !Number.isFinite(input)) {
      return String(input);
    }
    return TypeDictionary[type] ?? type;
  }
  return (issue) => {
    switch (issue.code) {
      case "invalid_type": {
        const expected = getTypeName(issue.expected);
        const receivedType = parsedType(issue.input);
        const received = getTypeName(receivedType, issue.input);
        return `Invalid input: expected ${expected}, received ${received}`;
      }
      case "invalid_value":
        if (issue.values.length === 1)
          return `Invalid input: expected ${stringifyPrimitive(issue.values[0])}`;
        return `Invalid option: expected one of ${joinValues(issue.values, "|")}`;
      case "too_big": {
        const adj = issue.exact ? "exactly " : issue.inclusive ? "<=" : "<";
        const sizing = getSizing(issue.origin);
        if (sizing)
          return `Too big: expected ${issue.origin ?? "value"} to have ${adj}${issue.maximum.toString()} ${sizing.unit ?? "elements"}`;
        return `Too big: expected ${issue.origin ?? "value"} to be ${adj}${issue.maximum.toString()}`;
      }
      case "too_small": {
        const adj = issue.exact ? "exactly " : issue.inclusive ? ">=" : ">";
        const sizing = getSizing(issue.origin);
        if (sizing) {
          return `Too small: expected ${issue.origin} to have ${adj}${issue.minimum.toString()} ${sizing.unit}`;
        }
        return `Too small: expected ${issue.origin} to be ${adj}${issue.minimum.toString()}`;
      }
      case "invalid_format": {
        const _issue = issue;
        if (_issue.format === "starts_with") {
          return `Invalid string: must start with "${_issue.prefix}"`;
        }
        if (_issue.format === "ends_with")
          return `Invalid string: must end with "${_issue.suffix}"`;
        if (_issue.format === "includes")
          return `Invalid string: must include "${_issue.includes}"`;
        if (_issue.format === "regex")
          return `Invalid string: must match pattern ${_issue.pattern}`;
        return `Invalid ${FormatDictionary[_issue.format] ?? issue.format}`;
      }
      case "not_multiple_of":
        return `Invalid number: must be a multiple of ${issue.divisor}`;
      case "unrecognized_keys":
        return `Unrecognized key${issue.keys.length > 1 ? "s" : ""}: ${joinValues(issue.keys, ", ")}`;
      case "invalid_key":
        return `Invalid key in ${issue.origin}`;
      case "invalid_union":
        if (issue.options && Array.isArray(issue.options) && issue.options.length > 0) {
          const opts = issue.options.map((o) => `'${o}'`).join(" | ");
          return `Invalid discriminator value. Expected ${opts}`;
        }
        if (issue.inclusive === false) {
          return "Invalid input: more than one option matched";
        }
        return "Invalid input";
      case "invalid_element":
        return `Invalid value in ${issue.origin}`;
      default:
        return `Invalid input`;
    }
  };
};
function en_default() {
  return {
    localeError: error()
  };
}
// node_modules/zod/v4/core/registries.js
var _a2;
class $ZodRegistry {
  constructor() {
    this._map = new WeakMap;
    this._idmap = new Map;
  }
  add(schema, ..._meta) {
    const meta = _meta[0];
    this._map.set(schema, meta);
    if (meta && typeof meta === "object" && "id" in meta) {
      this._idmap.set(meta.id, schema);
    }
    return this;
  }
  clear() {
    this._map = new WeakMap;
    this._idmap = new Map;
    return this;
  }
  remove(schema) {
    const meta = this._map.get(schema);
    if (meta && typeof meta === "object" && "id" in meta) {
      this._idmap.delete(meta.id);
    }
    this._map.delete(schema);
    return this;
  }
  get(schema) {
    const p = schema._zod.parent;
    if (p) {
      const pm = { ...this.get(p) ?? {} };
      delete pm.id;
      const f = { ...pm, ...this._map.get(schema) };
      return Object.keys(f).length ? f : undefined;
    }
    return this._map.get(schema);
  }
  has(schema) {
    return this._map.has(schema);
  }
}
function registry() {
  return new $ZodRegistry;
}
(_a2 = globalThis).__zod_globalRegistry ?? (_a2.__zod_globalRegistry = registry());
var globalRegistry = globalThis.__zod_globalRegistry;
// node_modules/zod/v4/core/api.js
function snapshotChecks(def) {
  if (def.checks)
    def.checks = [...def.checks];
  return def;
}
// @__NO_SIDE_EFFECTS__
function _string(Class, params) {
  return new Class(snapshotChecks({ type: "string", ...normalizeParams(params) }));
}
// @__NO_SIDE_EFFECTS__
function _email(Class, params) {
  return new Class({
    type: "string",
    format: "email",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _guid(Class, params) {
  return new Class({
    type: "string",
    format: "guid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _uuid(Class, params) {
  return new Class({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _uuidv4(Class, params) {
  return new Class({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: false,
    version: "v4",
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _uuidv6(Class, params) {
  return new Class({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: false,
    version: "v6",
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _uuidv7(Class, params) {
  return new Class({
    type: "string",
    format: "uuid",
    check: "string_format",
    abort: false,
    version: "v7",
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _url(Class, params) {
  return new Class({
    type: "string",
    format: "url",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _emoji2(Class, params) {
  return new Class({
    type: "string",
    format: "emoji",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _nanoid(Class, params) {
  return new Class({
    type: "string",
    format: "nanoid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _cuid(Class, params) {
  return new Class({
    type: "string",
    format: "cuid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _cuid2(Class, params) {
  return new Class({
    type: "string",
    format: "cuid2",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _ulid(Class, params) {
  return new Class({
    type: "string",
    format: "ulid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _xid(Class, params) {
  return new Class({
    type: "string",
    format: "xid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _ksuid(Class, params) {
  return new Class({
    type: "string",
    format: "ksuid",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _ipv4(Class, params) {
  return new Class({
    type: "string",
    format: "ipv4",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _ipv6(Class, params) {
  return new Class({
    type: "string",
    format: "ipv6",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _cidrv4(Class, params) {
  return new Class({
    type: "string",
    format: "cidrv4",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _cidrv6(Class, params) {
  return new Class({
    type: "string",
    format: "cidrv6",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _base64(Class, params) {
  return new Class({
    type: "string",
    format: "base64",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _base64url(Class, params) {
  return new Class({
    type: "string",
    format: "base64url",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _e164(Class, params) {
  return new Class({
    type: "string",
    format: "e164",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _jwt(Class, params) {
  return new Class({
    type: "string",
    format: "jwt",
    check: "string_format",
    abort: false,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _isoDateTime(Class, params) {
  return new Class({
    type: "string",
    format: "datetime",
    check: "string_format",
    offset: false,
    local: false,
    precision: null,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _isoDate(Class, params) {
  return new Class({
    type: "string",
    format: "date",
    check: "string_format",
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _isoTime(Class, params) {
  return new Class({
    type: "string",
    format: "time",
    check: "string_format",
    precision: null,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _isoDuration(Class, params) {
  return new Class({
    type: "string",
    format: "duration",
    check: "string_format",
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _number(Class, params) {
  return new Class(snapshotChecks({ type: "number", checks: [], ...normalizeParams(params) }));
}
// @__NO_SIDE_EFFECTS__
function _int(Class, params) {
  return new Class({
    type: "number",
    check: "number_format",
    abort: false,
    format: "safeint",
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _boolean(Class, params) {
  return new Class({
    type: "boolean",
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _null2(Class, params) {
  return new Class({
    type: "null",
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _unknown(Class) {
  return new Class({
    type: "unknown"
  });
}
// @__NO_SIDE_EFFECTS__
function _never(Class, params) {
  return new Class({
    type: "never",
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _lt(value, params) {
  return new $ZodCheckLessThan({
    check: "less_than",
    ...normalizeParams(params),
    value,
    inclusive: false
  });
}
// @__NO_SIDE_EFFECTS__
function _lte(value, params) {
  return new $ZodCheckLessThan({
    check: "less_than",
    ...normalizeParams(params),
    value,
    inclusive: true
  });
}
// @__NO_SIDE_EFFECTS__
function _gt(value, params) {
  return new $ZodCheckGreaterThan({
    check: "greater_than",
    ...normalizeParams(params),
    value,
    inclusive: false
  });
}
// @__NO_SIDE_EFFECTS__
function _gte(value, params) {
  return new $ZodCheckGreaterThan({
    check: "greater_than",
    ...normalizeParams(params),
    value,
    inclusive: true
  });
}
// @__NO_SIDE_EFFECTS__
function _multipleOf(value, params) {
  return new $ZodCheckMultipleOf({
    check: "multiple_of",
    ...normalizeParams(params),
    value
  });
}
// @__NO_SIDE_EFFECTS__
function _maxLength(maximum, params) {
  const ch = new $ZodCheckMaxLength({
    check: "max_length",
    ...normalizeParams(params),
    maximum
  });
  return ch;
}
// @__NO_SIDE_EFFECTS__
function _minLength(minimum, params) {
  return new $ZodCheckMinLength({
    check: "min_length",
    ...normalizeParams(params),
    minimum
  });
}
// @__NO_SIDE_EFFECTS__
function _length(length, params) {
  return new $ZodCheckLengthEquals({
    check: "length_equals",
    ...normalizeParams(params),
    length
  });
}
// @__NO_SIDE_EFFECTS__
function _regex(pattern, params) {
  return new $ZodCheckRegex({
    check: "string_format",
    format: "regex",
    ...normalizeParams(params),
    pattern
  });
}
// @__NO_SIDE_EFFECTS__
function _lowercase(params) {
  return new $ZodCheckLowerCase({
    check: "string_format",
    format: "lowercase",
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _uppercase(params) {
  return new $ZodCheckUpperCase({
    check: "string_format",
    format: "uppercase",
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _includes(includes, params) {
  return new $ZodCheckIncludes({
    check: "string_format",
    format: "includes",
    ...normalizeParams(params),
    includes
  });
}
// @__NO_SIDE_EFFECTS__
function _startsWith(prefix, params) {
  return new $ZodCheckStartsWith({
    check: "string_format",
    format: "starts_with",
    ...normalizeParams(params),
    prefix
  });
}
// @__NO_SIDE_EFFECTS__
function _endsWith(suffix, params) {
  return new $ZodCheckEndsWith({
    check: "string_format",
    format: "ends_with",
    ...normalizeParams(params),
    suffix
  });
}
// @__NO_SIDE_EFFECTS__
function _properties(shape, params) {
  return new $ZodCheckProperties({
    check: "properties",
    shape,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _overwrite(tx) {
  return new $ZodCheckOverwrite({
    check: "overwrite",
    tx
  });
}
// @__NO_SIDE_EFFECTS__
function _normalize(form) {
  return _overwrite((input) => input.normalize(form));
}
// @__NO_SIDE_EFFECTS__
function _trim() {
  return _overwrite((input) => input.trim());
}
// @__NO_SIDE_EFFECTS__
function _toLowerCase() {
  return _overwrite((input) => input.toLowerCase());
}
// @__NO_SIDE_EFFECTS__
function _toUpperCase() {
  return _overwrite((input) => input.toUpperCase());
}
// @__NO_SIDE_EFFECTS__
function _slugify() {
  return _overwrite((input) => slugify(input));
}
// @__NO_SIDE_EFFECTS__
function _array(Class, element, params) {
  return new Class({
    type: "array",
    element,
    ...normalizeParams(params)
  });
}
// @__NO_SIDE_EFFECTS__
function _custom(Class, fn, _params) {
  const norm = normalizeParams(_params);
  norm.abort ?? (norm.abort = true);
  const schema = new Class({
    type: "custom",
    check: "custom",
    fn,
    ...norm
  });
  return schema;
}
// @__NO_SIDE_EFFECTS__
function _refine(Class, fn, _params) {
  const schema = new Class({
    type: "custom",
    check: "custom",
    fn,
    ...normalizeParams(_params)
  });
  return schema;
}
// @__NO_SIDE_EFFECTS__
function _superRefine(fn, params) {
  const ch = _check((payload) => {
    payload.addIssue = (issue2) => {
      if (typeof issue2 === "string") {
        payload.issues.push(issue(issue2, payload.value, ch._zod.def));
      } else {
        const _issue = issue2;
        if (_issue.fatal)
          _issue.continue = false;
        _issue.code ?? (_issue.code = "custom");
        if (!("input" in _issue))
          _issue.input = payload.value;
        _issue.inst ?? (_issue.inst = ch);
        _issue.continue ?? (_issue.continue = !ch._zod.def.abort);
        payload.issues.push(issue(_issue));
      }
    };
    return fn(payload.value, payload);
  }, params);
  return ch;
}
// @__NO_SIDE_EFFECTS__
function _check(fn, params) {
  const ch = new $ZodCheck({
    check: "custom",
    ...normalizeParams(params)
  });
  ch._zod.check = fn;
  return ch;
}
// node_modules/zod/v4/core/to-json-schema.js
function assignProps(target, ...sources) {
  for (const source of sources) {
    for (const key of Reflect.ownKeys(source)) {
      if (Object.prototype.propertyIsEnumerable.call(source, key)) {
        assignProp(target, key, source[key]);
      }
    }
  }
  return target;
}
function initializeContext(params) {
  let target = params?.target ?? "draft-2020-12";
  if (target === "draft-4")
    target = "draft-04";
  if (target === "draft-7")
    target = "draft-07";
  return {
    processors: params.processors ?? {},
    metadataRegistry: params?.metadata ?? globalRegistry,
    target,
    unrepresentable: params?.unrepresentable ?? "throw",
    override: params?.override ?? (() => {}),
    io: params?.io ?? "output",
    counter: 0,
    seen: new Map,
    sharedDefsExtractedFor: undefined,
    sharedEmitDoneFor: undefined,
    cycles: params?.cycles ?? "ref",
    reused: params?.reused ?? "inline",
    intersections: [],
    deferred: [],
    external: params?.external ?? undefined
  };
}
function handleUnrepresentable(schema, ctx, json, params, message) {
  const result = typeof ctx.unrepresentable === "function" ? ctx.unrepresentable({ zodSchema: schema, path: params.path, message }) : ctx.unrepresentable;
  if (result === "any")
    return false;
  if (result === undefined || result === "throw")
    throw new Error(message);
  Object.assign(json, result);
  return true;
}
function processSchema(schema, ctx, _params = { path: [], schemaPath: [] }) {
  var _a;
  const def = schema._zod.def;
  const seen = ctx.seen.get(schema);
  if (seen) {
    seen.count++;
    const isCycle = _params.schemaPath.includes(schema);
    if (isCycle) {
      seen.cycle = _params.path;
    }
    return seen.schema;
  }
  const result = { schema: {}, count: 1, cycle: undefined, path: _params.path };
  ctx.seen.set(schema, result);
  ctx.sharedDefsExtractedFor = undefined;
  ctx.sharedEmitDoneFor = undefined;
  const overrideSchema = schema._zod.toJSONSchema?.();
  if (overrideSchema) {
    result.schema = overrideSchema;
  } else {
    const params = {
      ..._params,
      schemaPath: [..._params.schemaPath, schema],
      path: _params.path
    };
    if (schema._zod.processJSONSchema) {
      schema._zod.processJSONSchema(ctx, result.schema, params);
    } else {
      const _json = result.schema;
      const processor = ctx.processors[def.type];
      if (!processor) {
        throw new Error(`[toJSONSchema]: Non-representable type encountered: ${def.type}`);
      }
      processor(schema, ctx, _json, params);
    }
    const parent = schema._zod.parent;
    if (parent) {
      if (!result.ref)
        result.ref = parent;
      processSchema(parent, ctx, params);
      ctx.seen.get(parent).isParent = true;
    }
  }
  const meta = ctx.metadataRegistry.get(schema);
  if (meta)
    assignProps(result.schema, meta);
  if (ctx.io === "input" && isTransforming(schema)) {
    delete result.schema.examples;
    delete result.schema.default;
  }
  if (ctx.io === "input" && "_prefault" in result.schema)
    (_a = result.schema).default ?? (_a.default = result.schema._prefault);
  delete result.schema._prefault;
  const _result = ctx.seen.get(schema);
  return _result.schema;
}
function encodeJSONPointerSegment(segment) {
  return segment.replace(/~/g, "~0").replace(/\//g, "~1");
}
function extractDefs(ctx, schema) {
  const root = ctx.seen.get(schema);
  if (!root)
    throw new Error("Unprocessed schema. This is a bug in Zod.");
  if (ctx.external && ctx.sharedDefsExtractedFor === ctx.external)
    return;
  const idToSchema = new Map;
  for (const entry of ctx.seen.entries()) {
    const id = ctx.metadataRegistry.get(entry[0])?.id;
    if (id) {
      const existing = idToSchema.get(id);
      if (existing && existing !== entry[0]) {
        throw new Error(`Duplicate schema id "${id}" detected during JSON Schema conversion. Two different schemas cannot share the same id when converted together.`);
      }
      idToSchema.set(id, entry[0]);
    }
  }
  const makeURI = (entry) => {
    const defsSegment = ctx.target === "draft-2020-12" ? "$defs" : "definitions";
    if (ctx.external) {
      const externalId = ctx.external.registry.get(entry[0])?.id;
      const uriGenerator = ctx.external.uri ?? ((id) => id);
      if (externalId) {
        return { ref: uriGenerator(externalId) };
      }
      const id = entry[1].defId ?? entry[1].schema.id ?? `schema${ctx.counter++}`;
      entry[1].defId = id;
      return { defId: id, ref: `${uriGenerator("__shared")}#/${defsSegment}/${encodeJSONPointerSegment(id)}` };
    }
    const uriPrefix = `#`;
    const defUriPrefix = `${uriPrefix}/${defsSegment}/`;
    if (entry[1] === root && !entry[1].schema.id) {
      return { ref: uriPrefix };
    }
    const defId = entry[1].schema.id ?? `__schema${ctx.counter++}`;
    return { defId, ref: defUriPrefix + encodeJSONPointerSegment(defId) };
  };
  const extractToDef = (entry) => {
    if (entry[1].schema.$ref) {
      return;
    }
    const seen = entry[1];
    const { ref, defId } = makeURI(entry);
    seen.def = { ...seen.schema };
    if (defId)
      seen.defId = defId;
    const schema = seen.schema;
    for (const key in schema) {
      delete schema[key];
    }
    schema.$ref = ref;
  };
  if (ctx.cycles === "throw") {
    for (const entry of ctx.seen.entries()) {
      const seen = entry[1];
      if (seen.cycle) {
        throw new Error("Cycle detected: " + `#/${seen.cycle?.join("/")}/<root>` + '\n\nSet the `cycles` parameter to `"ref"` to resolve cyclical schemas with defs.');
      }
    }
  }
  for (const entry of ctx.seen.entries()) {
    const seen = entry[1];
    if (schema === entry[0]) {
      extractToDef(entry);
      continue;
    }
    if (ctx.external) {
      const ext = ctx.external.registry.get(entry[0])?.id;
      if (schema !== entry[0] && ext) {
        extractToDef(entry);
        continue;
      }
    }
    const id = ctx.metadataRegistry.get(entry[0])?.id;
    if (id) {
      extractToDef(entry);
      continue;
    }
    if (seen.cycle) {
      extractToDef(entry);
      continue;
    }
    if (seen.count > 1) {
      if (ctx.reused === "ref") {
        extractToDef(entry);
      }
    }
  }
  if (ctx.external)
    ctx.sharedDefsExtractedFor = ctx.external;
}
function compactTypeUnion(schema) {
  const options = schema.anyOf;
  if (!Array.isArray(options) || options.length === 0 || schema.type !== undefined)
    return;
  const types = [];
  for (const option of options) {
    if (!option || typeof option !== "object")
      return;
    compactTypeUnion(option);
    const keys = Object.keys(option);
    if (keys.length !== 1 || keys[0] !== "type")
      return;
    const type = option.type;
    for (const member of Array.isArray(type) ? type : [type]) {
      if (typeof member !== "string")
        return;
      if (!types.includes(member))
        types.push(member);
    }
  }
  delete schema.anyOf;
  schema.type = types.length === 1 ? types[0] : types;
}
var FOLDABLE_KEYS = new Set(["type", "properties", "required", "additionalProperties"]);
var UNION_KEYS = ["oneOf", "anyOf"];
function undeclaredConstraint(member) {
  const extra = member.additionalProperties;
  if (extra === undefined || extra === false || typeof extra !== "object" || extra === null)
    return null;
  return Object.keys(extra).length ? extra : null;
}
function foldObjects(members) {
  const objects = [];
  for (const member of members) {
    if (typeof member !== "object" || member.type !== "object")
      return null;
    for (const key in member) {
      if (!FOLDABLE_KEYS.has(key))
        return null;
    }
    objects.push(member);
  }
  const properties = {};
  const required = new Set;
  for (const object of objects) {
    for (const key in object.properties) {
      if (Object.prototype.hasOwnProperty.call(properties, key))
        continue;
      const parts = [];
      for (const other of objects) {
        const part = other.properties?.[key] ?? undeclaredConstraint(other);
        if (part === null || part === undefined)
          continue;
        if (!parts.some((seen) => JSON.stringify(seen) === JSON.stringify(part)))
          parts.push(part);
      }
      const merged = parts.length === 1 ? parts[0] : foldObjects(parts) ?? { allOf: parts };
      assignProp(properties, key, merged);
    }
    for (const key of object.required ?? [])
      required.add(key);
  }
  const folded = { type: "object", properties };
  if (required.size)
    folded.required = [...required];
  if (objects.every((object) => object.additionalProperties === false)) {
    folded.additionalProperties = false;
  } else {
    const constraints = [];
    for (const object of objects) {
      const constraint = undeclaredConstraint(object);
      if (constraint && !constraints.some((seen) => JSON.stringify(seen) === JSON.stringify(constraint)))
        constraints.push(constraint);
    }
    if (constraints.length === 1)
      folded.additionalProperties = constraints[0];
    else if (constraints.length > 1)
      folded.additionalProperties = { allOf: constraints };
  }
  return folded;
}
function foldIntersection(json) {
  const allOf = json.allOf;
  if (!Array.isArray(allOf) || allOf.length < 2)
    return;
  for (const key of FOLDABLE_KEYS)
    if (key in json)
      return;
  const unions = allOf.filter((m) => UNION_KEYS.some((k) => Array.isArray(m[k])));
  let folded = null;
  if (!unions.length) {
    folded = foldObjects(allOf);
  } else {
    const union = unions[0];
    const keyword = UNION_KEYS.find((k) => Array.isArray(union[k]));
    if (Object.keys(union).length !== 1)
      return;
    const rest = allOf.filter((m) => m !== union);
    const branches = union[keyword].map((branch) => foldObjects([...rest, branch]));
    if (branches.some((b) => !b))
      return;
    folded = { [keyword]: branches };
  }
  if (!folded)
    return;
  delete json.allOf;
  assignProps(json, folded);
}
function finalize(ctx, schema) {
  const root = ctx.seen.get(schema);
  if (!root)
    throw new Error("Unprocessed schema. This is a bug in Zod.");
  const flattenRef = (zodSchema) => {
    const seen = ctx.seen.get(zodSchema);
    if (seen.ref === null)
      return;
    const schema = seen.def ?? seen.schema;
    const _cached = { ...schema };
    const ref = seen.ref;
    seen.ref = null;
    if (ref) {
      flattenRef(ref);
      const refSeen = ctx.seen.get(ref);
      const refSchema = refSeen.schema;
      if (refSchema.$ref && (ctx.target === "draft-07" || ctx.target === "draft-04" || ctx.target === "openapi-3.0")) {
        schema.allOf = schema.allOf ?? [];
        schema.allOf.push(refSchema);
      } else {
        assignProps(schema, refSchema);
      }
      assignProps(schema, _cached);
      const isParentRef = zodSchema._zod.parent === ref;
      if (isParentRef) {
        for (const key in schema) {
          if (key === "$ref" || key === "allOf")
            continue;
          if (!(key in _cached)) {
            delete schema[key];
          }
        }
      }
      if (refSchema.$ref && refSeen.def) {
        for (const key in schema) {
          if (key === "$ref" || key === "allOf")
            continue;
          if (key in refSeen.def && JSON.stringify(schema[key]) === JSON.stringify(refSeen.def[key])) {
            delete schema[key];
          }
        }
      }
    }
    const parent = zodSchema._zod.parent;
    if (parent && parent !== ref) {
      flattenRef(parent);
      const parentSeen = ctx.seen.get(parent);
      if (parentSeen?.schema.$ref) {
        schema.$ref = parentSeen.schema.$ref;
        if (parentSeen.def) {
          for (const key in schema) {
            if (key === "$ref" || key === "allOf")
              continue;
            if (key in parentSeen.def && JSON.stringify(schema[key]) === JSON.stringify(parentSeen.def[key])) {
              delete schema[key];
            }
          }
        }
      }
    }
    ctx.override({
      zodSchema,
      jsonSchema: schema,
      path: seen.path ?? []
    });
  };
  if (!ctx.external || ctx.sharedEmitDoneFor !== ctx.external) {
    for (const entry of [...ctx.seen.entries()].reverse()) {
      flattenRef(entry[0]);
    }
    if (ctx.target !== "openapi-3.0") {
      for (const entry of ctx.seen.entries()) {
        compactTypeUnion(entry[1].def ?? entry[1].schema);
      }
    }
    for (const rewrite of ctx.deferred)
      rewrite();
    if (ctx.intersections.length) {
      const carriers = new Map;
      for (const seen of ctx.seen.values()) {
        for (const json of [seen.schema, seen.def]) {
          const allOf = json?.allOf;
          if (!Array.isArray(allOf))
            continue;
          const existing = carriers.get(allOf);
          if (existing)
            existing.push(json);
          else
            carriers.set(allOf, [json]);
        }
      }
      for (const allOf of ctx.intersections) {
        for (const json of carriers.get(allOf) ?? [])
          foldIntersection(json);
      }
    }
  }
  const result = {};
  if (ctx.target === "draft-2020-12") {
    result.$schema = "https://json-schema.org/draft/2020-12/schema";
  } else if (ctx.target === "draft-07") {
    result.$schema = "http://json-schema.org/draft-07/schema#";
  } else if (ctx.target === "draft-04") {
    result.$schema = "http://json-schema.org/draft-04/schema#";
  } else if (ctx.target === "openapi-3.0") {}
  if (ctx.external?.uri) {
    const id = ctx.external.registry.get(schema)?.id;
    if (!id)
      throw new Error("Schema is missing an `id` property");
    result.$id = ctx.external.uri(id);
  }
  assignProps(result, root.defId ? root.schema : root.def ?? root.schema);
  const rootMetaId = ctx.metadataRegistry.get(schema)?.id;
  if (rootMetaId !== undefined && result.id === rootMetaId)
    delete result.id;
  const defs = ctx.external?.defs ?? {};
  if (!ctx.external || ctx.sharedEmitDoneFor !== ctx.external) {
    for (const entry of ctx.seen.entries()) {
      const seen = entry[1];
      if (seen.def && seen.defId) {
        if (seen.def.id === seen.defId)
          delete seen.def.id;
        assignProp(defs, seen.defId, seen.def);
      }
    }
  }
  if (ctx.external)
    ctx.sharedEmitDoneFor = ctx.external;
  if (ctx.external) {} else {
    if (Object.keys(defs).length > 0) {
      if (ctx.target === "draft-2020-12") {
        result.$defs = defs;
      } else {
        result.definitions = defs;
      }
    }
  }
  try {
    const finalized = JSON.parse(JSON.stringify(result));
    Object.defineProperty(finalized, "~standard", {
      value: {
        ...schema["~standard"],
        jsonSchema: {
          input: createStandardJSONSchemaMethod(schema, "input", ctx.processors),
          output: createStandardJSONSchemaMethod(schema, "output", ctx.processors)
        }
      },
      enumerable: false,
      writable: false
    });
    return finalized;
  } catch (_err) {
    throw new Error("Error converting schema to JSON.");
  }
}
function isTransforming(_schema, _ctx) {
  const ctx = _ctx ?? { seen: new Set };
  if (ctx.seen.has(_schema))
    return false;
  ctx.seen.add(_schema);
  const def = _schema._zod.def;
  if (def.type === "transform")
    return true;
  if (def.type === "array")
    return isTransforming(def.element, ctx);
  if (def.type === "set")
    return isTransforming(def.valueType, ctx);
  if (def.type === "lazy")
    return isTransforming(def.getter(), ctx);
  if (def.type === "promise" || def.type === "optional" || def.type === "nonoptional" || def.type === "nullable" || def.type === "readonly" || def.type === "default" || def.type === "prefault" || def.type === "catch") {
    return isTransforming(def.innerType, ctx);
  }
  if (def.type === "intersection") {
    return isTransforming(def.left, ctx) || isTransforming(def.right, ctx);
  }
  if (def.type === "record" || def.type === "map") {
    return isTransforming(def.keyType, ctx) || isTransforming(def.valueType, ctx);
  }
  if (def.type === "pipe") {
    if (_schema._zod.traits.has("$ZodCodec"))
      return true;
    return isTransforming(def.in, ctx) || isTransforming(def.out, ctx);
  }
  if (def.type === "object") {
    for (const key in def.shape) {
      if (isTransforming(def.shape[key], ctx))
        return true;
    }
    return false;
  }
  if (def.type === "union") {
    for (const option of def.options) {
      if (isTransforming(option, ctx))
        return true;
    }
    return false;
  }
  if (def.type === "tuple") {
    for (const item of def.items) {
      if (isTransforming(item, ctx))
        return true;
    }
    if (def.rest && isTransforming(def.rest, ctx))
      return true;
    return false;
  }
  return false;
}
var createToJSONSchemaMethod = (schema, processors = {}) => (params) => {
  const ctx = initializeContext({ ...params, processors });
  processSchema(schema, ctx);
  extractDefs(ctx, schema);
  return finalize(ctx, schema);
};
var createStandardJSONSchemaMethod = (schema, io, processors = {}) => (params) => {
  const { libraryOptions, target } = params ?? {};
  const ctx = initializeContext({ ...libraryOptions ?? {}, target, io, processors });
  processSchema(schema, ctx);
  extractDefs(ctx, schema);
  return finalize(ctx, schema);
};
// node_modules/zod/v4/core/json-schema-processors.js
var narrowMin = (agg, key, value) => {
  if (agg[key] === undefined || value > agg[key])
    agg[key] = value;
};
var narrowMax = (agg, key, value) => {
  if (agg[key] === undefined || value < agg[key])
    agg[key] = value;
};
var narrowBoth = (agg, value) => {
  narrowMin(agg, "minimum", value);
  narrowMax(agg, "maximum", value);
};
var addDivisor = (agg, value) => {
  agg.multipleOf ?? (agg.multipleOf = []);
  if (!agg.multipleOf.includes(value))
    agg.multipleOf.push(value);
};
var addPattern = (agg, pattern) => {
  agg.patterns ?? (agg.patterns = new Set);
  agg.patterns.add(pattern);
};
var intersectMime = (agg, mime) => {
  agg.mime = agg.mime ? agg.mime.filter((m) => mime.includes(m)) : [...mime];
};
var setFormat = (agg, format) => {
  agg.format = format;
  if (format.includes("int"))
    agg.isInt = true;
};
var minContributor = (agg, def) => narrowMin(agg, "minimum", def.minimum);
var maxContributor = (agg, def) => narrowMax(agg, "maximum", def.maximum);
var formatContributor = (ranges) => (agg, def) => {
  setFormat(agg, def.format);
  const [minimum, maximum] = ranges[def.format];
  narrowMin(agg, "minimum", minimum);
  narrowMax(agg, "maximum", maximum);
};
var contributors = {
  greater_than: (agg, def) => narrowMin(agg, def.inclusive ? "minimum" : "exclusiveMinimum", def.value),
  less_than: (agg, def) => narrowMax(agg, def.inclusive ? "maximum" : "exclusiveMaximum", def.value),
  multiple_of: (agg, def) => addDivisor(agg, def.value),
  number_format: formatContributor(NUMBER_FORMAT_RANGES),
  bigint_format: formatContributor(BIGINT_FORMAT_RANGES),
  min_length: minContributor,
  max_length: maxContributor,
  length_equals: (agg, def) => narrowBoth(agg, def.length),
  min_size: minContributor,
  max_size: maxContributor,
  size_equals: (agg, def) => narrowBoth(agg, def.size),
  string_format: (agg, def) => {
    setFormat(agg, def.format);
    if (def.pattern)
      addPattern(agg, def.pattern);
    if (def.format === "base64" || def.format === "base64url")
      agg.contentEncoding = def.format;
    if (def.local || def.precision === -1)
      agg.laxFormat = true;
  },
  mime_type: (agg, def) => intersectMime(agg, def.mime)
};
function aggregateChecks(schema) {
  const agg = {};
  const def = schema._zod.def;
  const list = schema._zod.traits.has("$ZodCheck") ? [schema, ...def.checks ?? []] : def.checks ?? [];
  for (const ch of list)
    contributors[ch._zod.def.check]?.(agg, ch._zod.def);
  const bag = schema._zod.bag;
  if (bag.minimum !== undefined)
    narrowMin(agg, "minimum", bag.minimum);
  if (bag.exclusiveMinimum !== undefined)
    narrowMin(agg, "exclusiveMinimum", bag.exclusiveMinimum);
  if (bag.maximum !== undefined)
    narrowMax(agg, "maximum", bag.maximum);
  if (bag.exclusiveMaximum !== undefined)
    narrowMax(agg, "exclusiveMaximum", bag.exclusiveMaximum);
  if (bag.multipleOf !== undefined)
    addDivisor(agg, bag.multipleOf);
  if (bag.format !== undefined) {
    agg.format ?? (agg.format = bag.format);
    if (bag.format.includes("int"))
      agg.isInt = true;
  }
  if (bag.mime)
    intersectMime(agg, bag.mime);
  for (const pattern of bag.patterns ?? [])
    addPattern(agg, pattern);
  return agg;
}
var formatMap = {
  guid: "uuid",
  url: "uri",
  datetime: "date-time",
  json_string: "json-string",
  regex: ""
};
var exactPatterns = new Map([
  [base64Charset, base64],
  [base64urlCharset, base64url]
]);
var exactPattern = (p) => exactPatterns.get(p) ?? p;
var stringProcessor = (schema, ctx, _json, _params) => {
  const json = _json;
  json.type = "string";
  const { minimum, maximum, format, patterns, contentEncoding, laxFormat } = aggregateChecks(schema);
  if (typeof minimum === "number")
    json.minLength = minimum;
  if (typeof maximum === "number")
    json.maxLength = maximum;
  if (format) {
    json.format = formatMap[format] ?? format;
    if (json.format === "")
      delete json.format;
    if (format === "time" || laxFormat) {
      delete json.format;
    }
  }
  if (contentEncoding)
    json.contentEncoding = contentEncoding;
  if (patterns && patterns.size > 0) {
    const patternList = [...patterns].map(exactPattern);
    if (patternList.length === 1)
      json.pattern = patternList[0].source;
    else if (patternList.length > 1) {
      json.allOf = [
        ...patternList.map((regex) => ({
          ...ctx.target === "draft-07" || ctx.target === "draft-04" || ctx.target === "openapi-3.0" ? { type: "string" } : {},
          pattern: regex.source
        }))
      ];
    }
  }
};
var numberProcessor = (schema, ctx, _json, params) => {
  const json = _json;
  const { minimum, maximum, multipleOf, exclusiveMaximum, exclusiveMinimum, isInt } = aggregateChecks(schema);
  json.type = isInt ? "integer" : "number";
  const exMin = typeof exclusiveMinimum === "number" && exclusiveMinimum >= (minimum ?? Number.NEGATIVE_INFINITY);
  const exMax = typeof exclusiveMaximum === "number" && exclusiveMaximum <= (maximum ?? Number.POSITIVE_INFINITY);
  const legacy = ctx.target === "draft-04" || ctx.target === "openapi-3.0";
  if (exMin) {
    if (legacy) {
      json.minimum = exclusiveMinimum;
      json.exclusiveMinimum = true;
    } else {
      json.exclusiveMinimum = exclusiveMinimum;
    }
  } else if (typeof minimum === "number") {
    json.minimum = minimum;
  }
  if (exMax) {
    if (legacy) {
      json.maximum = exclusiveMaximum;
      json.exclusiveMaximum = true;
    } else {
      json.exclusiveMaximum = exclusiveMaximum;
    }
  } else if (typeof maximum === "number") {
    json.maximum = maximum;
  }
  if (multipleOf) {
    const divisors = new Set;
    for (const divisor of multipleOf) {
      if (Number.isFinite(divisor) && divisor !== 0)
        divisors.add(Math.abs(divisor));
      else
        handleUnrepresentable(schema, ctx, json, params, `A multipleOf divisor of ${divisor} cannot be represented in JSON Schema`);
    }
    const [first, ...rest] = divisors;
    if (first !== undefined)
      json.multipleOf = first;
    if (rest.length)
      json.allOf = [...json.allOf ?? [], ...rest.map((m) => ({ multipleOf: m }))];
  }
};
var booleanProcessor = (_schema, _ctx, json, _params) => {
  json.type = "boolean";
};
var nullProcessor = (_schema, ctx, json, _params) => {
  if (ctx.target === "openapi-3.0") {
    json.type = "string";
    json.nullable = true;
    json.enum = [null];
  } else {
    json.type = "null";
  }
};
var neverProcessor = (_schema, _ctx, json, _params) => {
  json.not = {};
};
var unknownProcessor = (_schema, _ctx, _json, _params) => {};
var enumProcessor = (schema, _ctx, json, _params) => {
  const def = schema._zod.def;
  const values = getEnumValues(def.entries);
  if (values.length === 0) {
    json.not = {};
    return;
  }
  if (values.every((v) => typeof v === "number"))
    json.type = "number";
  if (values.every((v) => typeof v === "string"))
    json.type = "string";
  json.enum = values;
};
var literalProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  if (def.values.length === 0) {
    json.not = {};
    return;
  }
  const vals = [];
  for (const val of def.values) {
    if (val === undefined) {
      if (handleUnrepresentable(schema, ctx, json, params, "Literal `undefined` cannot be represented in JSON Schema"))
        return;
    } else if (typeof val === "bigint") {
      if (handleUnrepresentable(schema, ctx, json, params, "BigInt literals cannot be represented in JSON Schema"))
        return;
      vals.push(Number(val));
    } else {
      vals.push(val);
    }
  }
  if (vals.length === 0) {} else if (vals.length === 1) {
    const val = vals[0];
    json.type = val === null ? "null" : typeof val;
    if (ctx.target === "draft-04" || ctx.target === "openapi-3.0") {
      json.enum = [val];
    } else {
      json.const = val;
    }
  } else {
    if (vals.every((v) => typeof v === "number"))
      json.type = "number";
    if (vals.every((v) => typeof v === "string"))
      json.type = "string";
    if (vals.every((v) => typeof v === "boolean"))
      json.type = "boolean";
    if (vals.every((v) => v === null))
      json.type = "null";
    json.enum = vals;
  }
};
var customProcessor = (schema, ctx, json, params) => {
  handleUnrepresentable(schema, ctx, json, params, "Custom types cannot be represented in JSON Schema");
};
var transformProcessor = (schema, ctx, json, params) => {
  handleUnrepresentable(schema, ctx, json, params, "Transforms cannot be represented in JSON Schema");
};
var arrayProcessor = (schema, ctx, _json, params) => {
  const json = _json;
  const def = schema._zod.def;
  const { minimum, maximum } = aggregateChecks(schema);
  if (typeof minimum === "number")
    json.minItems = minimum;
  if (typeof maximum === "number")
    json.maxItems = maximum;
  json.type = "array";
  json.items = processSchema(def.element, ctx, {
    ...params,
    path: [...params.path, "items"]
  });
};
function inputOptin(schema) {
  const def = schema._zod.def;
  if (def.type === "pipe" && def.in._zod.traits.has("$ZodTransform")) {
    return inputOptin(def.out);
  }
  if (def.type === "catch") {
    return inputOptin(def.innerType);
  }
  return schema._zod.optin;
}
var objectProcessor = (schema, ctx, _json, params) => {
  const json = _json;
  const def = schema._zod.def;
  const shape = def.shape;
  const symbolKeys = Object.getOwnPropertySymbols(shape);
  if (symbolKeys.length && handleUnrepresentable(schema, ctx, json, params, "Symbol keys cannot be represented in JSON Schema")) {
    return;
  }
  json.type = "object";
  json.properties = {};
  for (const key in shape) {
    assignProp(json.properties, key, processSchema(shape[key], ctx, {
      ...params,
      path: [...params.path, "properties", key]
    }));
  }
  const requiredKeys = [];
  for (const key of Object.keys(shape)) {
    const field = def.shape[key];
    if (ctx.io === "input" ? inputOptin(field) === undefined : field._zod.optout === undefined) {
      requiredKeys.push(key);
    }
  }
  if (requiredKeys.length > 0) {
    json.required = requiredKeys;
  }
  if (def.catchall?._zod.def.type === "never") {
    json.additionalProperties = false;
  } else if (!def.catchall) {
    if (ctx.io === "output")
      json.additionalProperties = false;
  } else if (def.catchall) {
    json.additionalProperties = processSchema(def.catchall, ctx, {
      ...params,
      path: [...params.path, "additionalProperties"]
    });
  }
};
var unionProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  const isExclusive = def.inclusive === false;
  const options = def.options.map((x, i) => processSchema(x, ctx, {
    ...params,
    path: [...params.path, isExclusive ? "oneOf" : "anyOf", i]
  }));
  if (isExclusive) {
    json.oneOf = options;
  } else {
    json.anyOf = options;
  }
};
var intersectionProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  const a = processSchema(def.left, ctx, {
    ...params,
    path: [...params.path, "allOf", 0]
  });
  const b = processSchema(def.right, ctx, {
    ...params,
    path: [...params.path, "allOf", 1]
  });
  const isSimpleIntersection = (val) => "allOf" in val && Object.keys(val).length === 1;
  const allOf = [
    ...isSimpleIntersection(a) ? a.allOf : [a],
    ...isSimpleIntersection(b) ? b.allOf : [b]
  ];
  json.allOf = allOf;
  ctx.intersections.push(allOf);
};
function stringifyKeyNames(bySchema, json, visited) {
  if (json.$ref) {
    if (visited.has(json))
      return json;
    visited.add(json);
    const def = bySchema.get(json)?.def;
    if (!def)
      return json;
    const inlined = stringifyKeyNames(bySchema, def, visited);
    return inlined === def ? json : inlined;
  }
  for (const keyword of ["anyOf", "oneOf"]) {
    const branches = json[keyword];
    if (!Array.isArray(branches))
      continue;
    const mapped = branches.map((branch) => stringifyKeyNames(bySchema, branch, visited));
    if (mapped.some((branch, i) => branch !== branches[i]))
      json = { ...json, [keyword]: mapped };
  }
  const types = Array.isArray(json.type) ? json.type : [json.type];
  const numericType = !types.includes("string") && types.some((t) => t === "number" || t === "integer");
  const values = json.enum ?? (json.const !== undefined ? [json.const] : undefined);
  if (!numericType && !values?.some((v) => typeof v === "number"))
    return json;
  const { minimum, maximum, exclusiveMinimum, exclusiveMaximum, multipleOf, format, id, ...rest } = json;
  if (rest.enum)
    rest.enum = rest.enum.map((v) => typeof v === "number" ? String(v) : v);
  else if (typeof rest.const === "number")
    rest.const = String(rest.const);
  if (!numericType)
    return rest;
  rest.type = "string";
  if (!values)
    rest.pattern = (types.includes("number") ? number : integer).source;
  return rest;
}
var pendingRecords = new WeakMap;
function rewriteKeyNames(ctx) {
  const bySchema = new Map;
  for (const entry of ctx.seen.values()) {
    if (entry.def && !bySchema.has(entry.schema))
      bySchema.set(entry.schema, entry);
  }
  const rewrites = new Map;
  for (const record of pendingRecords.get(ctx) ?? []) {
    const seen = ctx.seen.get(record);
    const names = (seen?.def ?? seen?.schema)?.propertyNames;
    if (!names || names === true || rewrites.has(names))
      continue;
    const rewritten = stringifyKeyNames(bySchema, names, new Set);
    if (rewritten !== names)
      rewrites.set(names, rewritten);
  }
  if (!rewrites.size)
    return;
  for (const entry of ctx.seen.values()) {
    for (const carrier of [entry.schema, entry.def]) {
      const rewritten = carrier && rewrites.get(carrier.propertyNames);
      if (rewritten)
        carrier.propertyNames = rewritten;
    }
  }
}
var recordProcessor = (schema, ctx, _json, params) => {
  const json = _json;
  const def = schema._zod.def;
  json.type = "object";
  const keyType = def.keyType;
  const patterns = aggregateChecks(keyType).patterns;
  if (def.mode === "loose" && patterns && patterns.size > 0) {
    const valueSchema = processSchema(def.valueType, ctx, {
      ...params,
      path: [...params.path, "patternProperties", "*"]
    });
    json.patternProperties = {};
    for (const pattern of patterns) {
      assignProp(json.patternProperties, exactPattern(pattern).source, valueSchema);
    }
  } else {
    if (ctx.target === "draft-07" || ctx.target === "draft-2020-12") {
      json.propertyNames = processSchema(def.keyType, ctx, {
        ...params,
        path: [...params.path, "propertyNames"]
      });
      let pending = pendingRecords.get(ctx);
      if (!pending) {
        pending = [];
        pendingRecords.set(ctx, pending);
        ctx.deferred.push(() => rewriteKeyNames(ctx));
      }
      pending.push(schema);
    }
    json.additionalProperties = processSchema(def.valueType, ctx, {
      ...params,
      path: [...params.path, "additionalProperties"]
    });
  }
  const keyValues = keyType._zod.values;
  const omittableOnInput = ctx.io === "input" && inputOptin(def.valueType) !== undefined;
  if (keyValues && !def.partial && !omittableOnInput) {
    const validKeyValues = [...keyValues].filter((v) => typeof v === "string" || typeof v === "number");
    if (validKeyValues.length > 0) {
      json.required = validKeyValues.map(String);
    }
  }
};
var nullableProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  const inner = processSchema(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  if (ctx.target === "openapi-3.0") {
    seen.ref = def.innerType;
    json.nullable = true;
  } else {
    json.anyOf = [inner, { type: "null" }];
  }
};
var nonoptionalProcessor = (schema, ctx, _json, params) => {
  const def = schema._zod.def;
  processSchema(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
};
var UNREPRESENTABLE_DEFAULT = /* @__PURE__ */ Symbol();
function serializeDefaultValue(value, schema, ctx, json, params) {
  let unrepresentable = false;
  const serialized = JSON.stringify(value, (_, val) => {
    if (typeof val !== "bigint")
      return val;
    unrepresentable = true;
    return null;
  });
  if (!unrepresentable)
    return JSON.parse(serialized);
  handleUnrepresentable(schema, ctx, json, params, "BigInt defaults cannot be represented in JSON Schema");
  return UNREPRESENTABLE_DEFAULT;
}
var defaultProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  processSchema(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
  const value = serializeDefaultValue(def.defaultValue, schema, ctx, json, params);
  if (value !== UNREPRESENTABLE_DEFAULT)
    json.default = value;
};
var prefaultProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  processSchema(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
  if (ctx.io !== "input")
    return;
  const value = serializeDefaultValue(def.defaultValue, schema, ctx, json, params);
  if (value !== UNREPRESENTABLE_DEFAULT)
    json._prefault = value;
};
var catchProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  processSchema(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
  let catchValue;
  try {
    catchValue = def.catchValue(undefined);
  } catch {
    handleUnrepresentable(schema, ctx, json, params, "Dynamic catch values are not supported in JSON Schema");
    return;
  }
  json.default = catchValue;
};
var pipeProcessor = (schema, ctx, _json, params) => {
  const def = schema._zod.def;
  const inIsTransform = def.in._zod.traits.has("$ZodTransform");
  const innerType = ctx.io === "input" ? inIsTransform ? def.out : def.in : def.out;
  processSchema(innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = innerType;
};
var readonlyProcessor = (schema, ctx, json, params) => {
  const def = schema._zod.def;
  processSchema(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
  json.readOnly = true;
};
var optionalProcessor = (schema, ctx, _json, params) => {
  const def = schema._zod.def;
  processSchema(def.innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = def.innerType;
};
var lazyProcessor = (schema, ctx, _json, params) => {
  const innerType = schema._zod.innerType;
  processSchema(innerType, ctx, params);
  const seen = ctx.seen.get(schema);
  seen.ref = innerType;
};
// node_modules/zod/v4/classic/errors.js
var _installedErrorProtos = /* @__PURE__ */ new WeakSet([Object.prototype, Error.prototype]);
function _lazyMethod(proto, key, make) {
  Object.defineProperty(proto, key, {
    configurable: true,
    enumerable: false,
    get() {
      const value = make(this);
      Object.defineProperty(this, key, { value, configurable: true, writable: true });
      return value;
    },
    set(value) {
      Object.defineProperty(this, key, { value, configurable: true, writable: true });
    }
  });
}
var initializer2 = (inst, issues) => {
  $ZodError.init(inst, issues);
  inst.name = "ZodError";
  const proto = Object.getPrototypeOf(inst);
  if (_installedErrorProtos.has(proto))
    return;
  _installedErrorProtos.add(proto);
  _lazyMethod(proto, "format", (self) => (mapper) => formatError(self, mapper));
  _lazyMethod(proto, "flatten", (self) => (mapper) => flattenError(self, mapper));
  _lazyMethod(proto, "addIssue", (self) => (issue) => {
    self.issues.push(issue);
    self.message = JSON.stringify(self.issues, jsonStringifyReplacer, 2);
  });
  _lazyMethod(proto, "addIssues", (self) => (issues) => {
    self.issues.push(...issues);
    self.message = JSON.stringify(self.issues, jsonStringifyReplacer, 2);
  });
  Object.defineProperty(proto, "isEmpty", {
    configurable: true,
    enumerable: false,
    get() {
      return this.issues.length === 0;
    }
  });
};
var ZodRealError = /* @__PURE__ */ $constructor("ZodError", initializer2, undefined, {
  Parent: Error
});

// node_modules/zod/v4/classic/parse.js
var parse2 = /* @__PURE__ */ _parse(ZodRealError);
var parseAsync = /* @__PURE__ */ _parseAsync(ZodRealError);
var safeParse = /* @__PURE__ */ _safeParse(ZodRealError);
var safeParseAsync = /* @__PURE__ */ _safeParseAsync(ZodRealError);
var encode = /* @__PURE__ */ _encode(ZodRealError);
var decode = /* @__PURE__ */ _decode(ZodRealError);
var encodeAsync = /* @__PURE__ */ _encodeAsync(ZodRealError);
var decodeAsync = /* @__PURE__ */ _decodeAsync(ZodRealError);
var safeEncode = /* @__PURE__ */ _safeEncode(ZodRealError);
var safeDecode = /* @__PURE__ */ _safeDecode(ZodRealError);
var safeEncodeAsync = /* @__PURE__ */ _safeEncodeAsync(ZodRealError);
var safeDecodeAsync = /* @__PURE__ */ _safeDecodeAsync(ZodRealError);

// node_modules/zod/v4/classic/schemas.js
function _ensureDefaultLocale() {
  if (!globalConfig.localeError)
    config(en_default());
}
function _ensureDefaultMemoizer() {
  if (!globalConfig.memoizer)
    config({ memoizer: memoizer() });
}
var ZodType = /* @__PURE__ */ $constructor("ZodType", (inst, def) => {
  _ensureDefaultLocale();
  $ZodType.init(inst, def);
  inst.def = def;
  inst.type = def.type;
  return inst;
}, {
  check(...chks) {
    const def = this.def;
    return this.clone(mergeDefs(def, {
      checks: [
        ...def.checks ?? [],
        ...chks.map((ch) => typeof ch === "function" ? { _zod: { check: ch, def: { check: "custom" }, onattach: [] } } : ch)
      ]
    }), { parent: true });
  },
  with(...chks) {
    return this.check(...chks);
  },
  clone(def, params) {
    return clone(this, def, params);
  },
  brand() {
    return this;
  },
  register(reg, meta) {
    reg.add(this, meta);
    return this;
  },
  refine(check, params) {
    return this.check(refine(check, params));
  },
  superRefine(refinement, params) {
    return this.check(superRefine(refinement, params));
  },
  overwrite(fn) {
    return this.check(_overwrite(fn));
  },
  optional() {
    return optional(this);
  },
  exactOptional() {
    return exactOptional(this);
  },
  nullable() {
    return nullable(this);
  },
  nullish() {
    return optional(nullable(this));
  },
  nonoptional(params) {
    return nonoptional(this, params);
  },
  array() {
    return array(this);
  },
  or(arg) {
    return union([this, arg]);
  },
  and(arg) {
    return intersection(this, arg);
  },
  transform(tx) {
    return pipe(this, transform(tx));
  },
  default(d) {
    return _default(this, d);
  },
  prefault(d) {
    return prefault(this, d);
  },
  catch(params) {
    return _catch(this, params);
  },
  pipe(target) {
    return pipe(this, target);
  },
  readonly() {
    return readonly(this);
  },
  describe(description) {
    const cl = this.clone();
    globalRegistry.add(cl, { description });
    return cl;
  },
  meta(...args) {
    if (args.length === 0)
      return globalRegistry.get(this);
    const cl = this.clone();
    globalRegistry.add(cl, args[0]);
    return cl;
  },
  isOptional() {
    return this.safeParse(undefined).success;
  },
  isNullable() {
    return this.safeParse(null).success;
  },
  apply(fn, ...args) {
    return args.length === 0 ? fn(this) : fn(this, ...args);
  },
  get "~standard"() {
    return hide(this, "~standard", {
      ...standardProps(this),
      jsonSchema: {
        input: createStandardJSONSchemaMethod(this, "input"),
        output: createStandardJSONSchemaMethod(this, "output")
      }
    });
  },
  set "~standard"(value) {
    own(this, "~standard", value);
  },
  parse: function _parse(data, params) {
    return parse2(this, data, params, { callee: _parse });
  },
  parseAsync: async function _parseAsync(data, params) {
    return await parseAsync(this, data, params, { callee: _parseAsync });
  },
  safeParse(data, params) {
    return safeParse(this, data, params);
  },
  async safeParseAsync(data, params) {
    return safeParseAsync(this, data, params);
  },
  get spa() {
    return this?.safeParseAsync;
  },
  set spa(value) {
    own(this, "spa", value);
  },
  validate(data, params) {
    return validate(this, data, params);
  },
  validateAsync(data, params) {
    return validateAsync(this, data, params);
  },
  encode: function _encode(data, params) {
    return encode(this, data, params, { callee: _encode });
  },
  decode: function _decode(data, params) {
    return decode(this, data, params, { callee: _decode });
  },
  encodeAsync: async function _encodeAsync(data, params) {
    return await encodeAsync(this, data, params, { callee: _encodeAsync });
  },
  decodeAsync: async function _decodeAsync(data, params) {
    return await decodeAsync(this, data, params, { callee: _decodeAsync });
  },
  safeEncode(data, params) {
    return safeEncode(this, data, params);
  },
  safeDecode(data, params) {
    return safeDecode(this, data, params);
  },
  async safeEncodeAsync(data, params) {
    return safeEncodeAsync(this, data, params);
  },
  async safeDecodeAsync(data, params) {
    return safeDecodeAsync(this, data, params);
  },
  toJSONSchema(params) {
    return createToJSONSchemaMethod(this, {})(params);
  },
  get description() {
    return globalRegistry.get(this)?.description;
  },
  get _def() {
    return this._zod.def;
  }
});
var _ZodString = /* @__PURE__ */ $constructor("_ZodString", (inst, def) => {
  $ZodString.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => stringProcessor(inst, ctx, json, params);
}, /* @__PURE__ */ derived({
  format: (inst) => aggregateChecks(inst).format ?? null,
  minLength: (inst) => aggregateChecks(inst).minimum ?? null,
  maxLength: (inst) => aggregateChecks(inst).maximum ?? null
}, {
  regex(...args) {
    return this.check(_regex(...args));
  },
  includes(...args) {
    return this.check(_includes(...args));
  },
  startsWith(...args) {
    return this.check(_startsWith(...args));
  },
  endsWith(...args) {
    return this.check(_endsWith(...args));
  },
  min(...args) {
    return this.check(_minLength(...args));
  },
  max(...args) {
    return this.check(_maxLength(...args));
  },
  length(...args) {
    return this.check(_length(...args));
  },
  nonempty(...args) {
    return this.check(_minLength(1, ...args));
  },
  lowercase(params) {
    return this.check(_lowercase(params));
  },
  uppercase(params) {
    return this.check(_uppercase(params));
  },
  trim() {
    return this.check(_trim());
  },
  normalize(...args) {
    return this.check(_normalize(...args));
  },
  toLowerCase() {
    return this.check(_toLowerCase());
  },
  toUpperCase() {
    return this.check(_toUpperCase());
  },
  slugify() {
    return this.check(_slugify());
  }
}));
var ZodString = /* @__PURE__ */ $constructor("ZodString", (inst, def) => {
  $ZodString.init(inst, def);
  _ZodString.init(inst, def);
}, {
  email(params) {
    return this.check(_email(ZodEmail, params));
  },
  url(params) {
    return this.check(_url(ZodURL, params));
  },
  jwt(params) {
    return this.check(_jwt(ZodJWT, params));
  },
  emoji(params) {
    return this.check(_emoji2(ZodEmoji, params));
  },
  guid(params) {
    return this.check(_guid(ZodGUID, params));
  },
  uuid(params) {
    return this.check(_uuid(ZodUUID, params));
  },
  uuidv4(params) {
    return this.check(_uuidv4(ZodUUID, params));
  },
  uuidv6(params) {
    return this.check(_uuidv6(ZodUUID, params));
  },
  uuidv7(params) {
    return this.check(_uuidv7(ZodUUID, params));
  },
  nanoid(params) {
    return this.check(_nanoid(ZodNanoID, params));
  },
  cuid(params) {
    return this.check(_cuid(ZodCUID, params));
  },
  cuid2(params) {
    return this.check(_cuid2(ZodCUID2, params));
  },
  ulid(params) {
    return this.check(_ulid(ZodULID, params));
  },
  base64(params) {
    return this.check(_base64(ZodBase64, params));
  },
  base64url(params) {
    return this.check(_base64url(ZodBase64URL, params));
  },
  xid(params) {
    return this.check(_xid(ZodXID, params));
  },
  ksuid(params) {
    return this.check(_ksuid(ZodKSUID, params));
  },
  ipv4(params) {
    return this.check(_ipv4(ZodIPv4, params));
  },
  ipv6(params) {
    return this.check(_ipv6(ZodIPv6, params));
  },
  cidrv4(params) {
    return this.check(_cidrv4(ZodCIDRv4, params));
  },
  cidrv6(params) {
    return this.check(_cidrv6(ZodCIDRv6, params));
  },
  e164(params) {
    return this.check(_e164(ZodE164, params));
  },
  datetime(params) {
    return this.check(_isoDateTime(ZodISODateTime, params));
  },
  date(params) {
    return this.check(_isoDate(ZodISODate, params));
  },
  time(params) {
    return this.check(_isoTime(ZodISOTime, params));
  },
  duration(params) {
    return this.check(_isoDuration(ZodISODuration, params));
  }
});
function string2(params) {
  return _string(ZodString, params);
}
var ZodStringFormat = /* @__PURE__ */ $constructor("ZodStringFormat", (inst, def) => {
  $ZodStringFormat.init(inst, def);
  _ZodString.init(inst, def);
});
var ZodISODateTime = /* @__PURE__ */ $constructor("ZodISODateTime", (inst, def) => {
  $ZodISODateTime.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodISODate = /* @__PURE__ */ $constructor("ZodISODate", (inst, def) => {
  $ZodISODate.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodISOTime = /* @__PURE__ */ $constructor("ZodISOTime", (inst, def) => {
  $ZodISOTime.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodISODuration = /* @__PURE__ */ $constructor("ZodISODuration", (inst, def) => {
  $ZodISODuration.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodEmail = /* @__PURE__ */ $constructor("ZodEmail", (inst, def) => {
  $ZodEmail.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodGUID = /* @__PURE__ */ $constructor("ZodGUID", (inst, def) => {
  $ZodGUID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodUUID = /* @__PURE__ */ $constructor("ZodUUID", (inst, def) => {
  $ZodUUID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodURL = /* @__PURE__ */ $constructor("ZodURL", (inst, def) => {
  $ZodURL.init(inst, def);
  ZodStringFormat.init(inst, def);
});
function url(params) {
  return _url(ZodURL, params);
}
var ZodEmoji = /* @__PURE__ */ $constructor("ZodEmoji", (inst, def) => {
  $ZodEmoji.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodNanoID = /* @__PURE__ */ $constructor("ZodNanoID", (inst, def) => {
  $ZodNanoID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodCUID = /* @__PURE__ */ $constructor("ZodCUID", (inst, def) => {
  $ZodCUID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodCUID2 = /* @__PURE__ */ $constructor("ZodCUID2", (inst, def) => {
  $ZodCUID2.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodULID = /* @__PURE__ */ $constructor("ZodULID", (inst, def) => {
  $ZodULID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodXID = /* @__PURE__ */ $constructor("ZodXID", (inst, def) => {
  $ZodXID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodKSUID = /* @__PURE__ */ $constructor("ZodKSUID", (inst, def) => {
  $ZodKSUID.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodIPv4 = /* @__PURE__ */ $constructor("ZodIPv4", (inst, def) => {
  $ZodIPv4.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodIPv6 = /* @__PURE__ */ $constructor("ZodIPv6", (inst, def) => {
  $ZodIPv6.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodCIDRv4 = /* @__PURE__ */ $constructor("ZodCIDRv4", (inst, def) => {
  $ZodCIDRv4.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodCIDRv6 = /* @__PURE__ */ $constructor("ZodCIDRv6", (inst, def) => {
  $ZodCIDRv6.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodBase64 = /* @__PURE__ */ $constructor("ZodBase64", (inst, def) => {
  $ZodBase64.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodBase64URL = /* @__PURE__ */ $constructor("ZodBase64URL", (inst, def) => {
  $ZodBase64URL.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodE164 = /* @__PURE__ */ $constructor("ZodE164", (inst, def) => {
  $ZodE164.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodJWT = /* @__PURE__ */ $constructor("ZodJWT", (inst, def) => {
  $ZodJWT.init(inst, def);
  ZodStringFormat.init(inst, def);
});
var ZodNumber = /* @__PURE__ */ $constructor("ZodNumber", (inst, def) => {
  $ZodNumber.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => numberProcessor(inst, ctx, json, params);
  inst.isFinite = true;
}, /* @__PURE__ */ derived({
  minValue: (inst) => {
    const { minimum, exclusiveMinimum } = aggregateChecks(inst);
    return Math.max(minimum ?? Number.NEGATIVE_INFINITY, exclusiveMinimum ?? Number.NEGATIVE_INFINITY);
  },
  maxValue: (inst) => {
    const { maximum, exclusiveMaximum } = aggregateChecks(inst);
    return Math.min(maximum ?? Number.POSITIVE_INFINITY, exclusiveMaximum ?? Number.POSITIVE_INFINITY);
  },
  isInt: (inst) => {
    const { isInt, multipleOf } = aggregateChecks(inst);
    return !!isInt || !!multipleOf?.some(Number.isSafeInteger);
  },
  format: (inst) => aggregateChecks(inst).format ?? null
}, {
  gt(value, params) {
    return this.check(_gt(value, params));
  },
  gte(value, params) {
    return this.check(_gte(value, params));
  },
  min(value, params) {
    return this.check(_gte(value, params));
  },
  lt(value, params) {
    return this.check(_lt(value, params));
  },
  lte(value, params) {
    return this.check(_lte(value, params));
  },
  max(value, params) {
    return this.check(_lte(value, params));
  },
  int(params) {
    return this.check(int(params));
  },
  safe(params) {
    return this.check(int(params));
  },
  positive(params) {
    return this.check(_gt(0, params));
  },
  nonnegative(params) {
    return this.check(_gte(0, params));
  },
  negative(params) {
    return this.check(_lt(0, params));
  },
  nonpositive(params) {
    return this.check(_lte(0, params));
  },
  multipleOf(value, params) {
    return this.check(_multipleOf(value, params));
  },
  step(value, params) {
    return this.check(_multipleOf(value, params));
  },
  finite() {
    return this;
  }
}));
function number2(params) {
  return _number(ZodNumber, params);
}
var ZodNumberFormat = /* @__PURE__ */ $constructor("ZodNumberFormat", (inst, def) => {
  $ZodNumberFormat.init(inst, def);
  ZodNumber.init(inst, def);
});
function int(params) {
  return _int(ZodNumberFormat, params);
}
var ZodBoolean = /* @__PURE__ */ $constructor("ZodBoolean", (inst, def) => {
  $ZodBoolean.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => booleanProcessor(inst, ctx, json, params);
});
function boolean2(params) {
  return _boolean(ZodBoolean, params);
}
var ZodNull = /* @__PURE__ */ $constructor("ZodNull", (inst, def) => {
  $ZodNull.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => nullProcessor(inst, ctx, json, params);
});
function _null3(params) {
  return _null2(ZodNull, params);
}
var ZodUnknown = /* @__PURE__ */ $constructor("ZodUnknown", (inst, def) => {
  $ZodUnknown.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => unknownProcessor(inst, ctx, json, params);
});
function unknown() {
  return _unknown(ZodUnknown);
}
var ZodNever = /* @__PURE__ */ $constructor("ZodNever", (inst, def) => {
  $ZodNever.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => neverProcessor(inst, ctx, json, params);
});
function never(params) {
  return _never(ZodNever, params);
}
var ZodArray = /* @__PURE__ */ $constructor("ZodArray", (inst, def) => {
  _ensureDefaultMemoizer();
  $ZodArray.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => arrayProcessor(inst, ctx, json, params);
  inst.element = def.element;
}, {
  min(n, params) {
    return this.check(_minLength(n, params));
  },
  nonempty(params) {
    return this.check(_minLength(1, params));
  },
  max(n, params) {
    return this.check(_maxLength(n, params));
  },
  length(n, params) {
    return this.check(_length(n, params));
  },
  unwrap() {
    return this.element;
  }
});
function array(element, params) {
  return _array(ZodArray, element, params);
}
var ZodObject = /* @__PURE__ */ $constructor("ZodObject", (inst, def) => {
  _ensureDefaultMemoizer();
  $ZodObjectJIT.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => objectProcessor(inst, ctx, json, params);
  installLazyProp(inst, "shape", (self) => self._zod.def.shape, false);
}, {
  keyof() {
    return _enum(Object.keys(this._zod.def.shape));
  },
  catchall(catchall) {
    return this.clone(mergeDefs(this._zod.def, { catchall }));
  },
  passthrough() {
    return this.clone(mergeDefs(this._zod.def, { catchall: unknown() }));
  },
  loose() {
    return this.clone(mergeDefs(this._zod.def, { catchall: unknown() }));
  },
  strict() {
    return this.clone(mergeDefs(this._zod.def, { catchall: never() }));
  },
  strip() {
    return this.clone(mergeDefs(this._zod.def, { catchall: undefined }));
  },
  extend(incoming) {
    return extend(this, incoming);
  },
  safeExtend(incoming) {
    return safeExtend(this, incoming);
  },
  merge(other) {
    return merge(this, other);
  },
  pick(mask) {
    return pick(this, mask);
  },
  omit(mask) {
    return omit(this, mask);
  },
  partial(...args) {
    return partial(ZodOptional, this, args[0]);
  },
  exactPartial(...args) {
    return partial(ZodExactOptional, this, args[0], "exactPartial");
  },
  required(...args) {
    return required(ZodNonOptional, this, args[0]);
  }
});
function object(shape, params) {
  const def = {
    type: "object",
    shape: shape ?? {},
    ...normalizeParams(params)
  };
  return new ZodObject(def);
}
function strictObject(shape, params) {
  return new ZodObject({
    type: "object",
    shape,
    catchall: never(),
    ...normalizeParams(params)
  });
}
function looseObject(shape, params) {
  return new ZodObject({
    type: "object",
    shape,
    catchall: unknown(),
    ...normalizeParams(params)
  });
}
var ZodUnion = /* @__PURE__ */ $constructor("ZodUnion", (inst, def) => {
  $ZodUnion.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => unionProcessor(inst, ctx, json, params);
  inst.options = def.options;
});
function union(options, params) {
  return new ZodUnion({
    type: "union",
    options,
    ...normalizeParams(params)
  });
}
var ZodDiscriminatedUnion = /* @__PURE__ */ $constructor("ZodDiscriminatedUnion", (inst, def) => {
  ZodUnion.init(inst, def);
  $ZodDiscriminatedUnion.init(inst, def);
});
function discriminatedUnion(discriminator, options, params) {
  return new ZodDiscriminatedUnion({
    type: "union",
    options,
    discriminator,
    ...normalizeParams(params)
  });
}
var ZodIntersection = /* @__PURE__ */ $constructor("ZodIntersection", (inst, def) => {
  $ZodIntersection.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => intersectionProcessor(inst, ctx, json, params);
});
function intersection(left, right) {
  return new ZodIntersection({
    type: "intersection",
    left,
    right
  });
}
var ZodRecord = /* @__PURE__ */ $constructor("ZodRecord", (inst, def) => {
  _ensureDefaultMemoizer();
  $ZodRecord.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => recordProcessor(inst, ctx, json, params);
  inst.keyType = def.keyType;
  inst.valueType = def.valueType;
});
function record(keyType, valueType, params) {
  if (!valueType || !valueType._zod) {
    return new ZodRecord({
      type: "record",
      keyType: string2(),
      valueType: keyType,
      ...normalizeParams(valueType)
    });
  }
  return new ZodRecord({
    type: "record",
    keyType,
    valueType,
    ...normalizeParams(params)
  });
}
function partialRecord(keyType, valueType, params) {
  return new ZodRecord({
    type: "record",
    keyType,
    valueType,
    ...normalizeParams(params),
    partial: true
  });
}
var ZodEnum = /* @__PURE__ */ $constructor("ZodEnum", (inst, def) => {
  $ZodEnum.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => enumProcessor(inst, ctx, json, params);
  inst.enum = def.entries;
  inst.options = [...inst._zod.values];
  const keys = new Set(Object.keys(def.entries));
  inst.extract = (values, params) => {
    const newEntries = {};
    for (const value of values) {
      if (keys.has(value)) {
        newEntries[value] = def.entries[value];
      } else
        throw new Error(`Key ${value} not found in enum`);
    }
    return new ZodEnum({
      ...def,
      checks: [],
      ...normalizeParams(params),
      entries: newEntries
    });
  };
  inst.exclude = (values, params) => {
    const newEntries = { ...def.entries };
    for (const value of values) {
      if (keys.has(value)) {
        delete newEntries[value];
      } else
        throw new Error(`Key ${value} not found in enum`);
    }
    return new ZodEnum({
      ...def,
      checks: [],
      ...normalizeParams(params),
      entries: newEntries
    });
  };
});
function _enum(values, params) {
  const entries = Array.isArray(values) ? Object.fromEntries(values.map((v) => [v, v])) : values;
  return new ZodEnum({
    type: "enum",
    entries,
    ...normalizeParams(params)
  });
}
var ZodLiteral = /* @__PURE__ */ $constructor("ZodLiteral", (inst, def) => {
  $ZodLiteral.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => literalProcessor(inst, ctx, json, params);
  inst.values = new Set(def.values);
  Object.defineProperty(inst, "value", {
    get() {
      if (def.values.length > 1) {
        throw new Error("This schema contains multiple valid literal values. Use `.values` instead.");
      }
      return def.values[0];
    }
  });
});
function literal(value, params) {
  return new ZodLiteral({
    type: "literal",
    values: Array.isArray(value) ? value : [value],
    ...normalizeParams(params)
  });
}
var ZodTransform = /* @__PURE__ */ $constructor("ZodTransform", (inst, def) => {
  _ensureDefaultMemoizer();
  $ZodTransform.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => transformProcessor(inst, ctx, json, params);
  inst._zod.parse = (payload, _ctx) => {
    if (_ctx.direction === "backward") {
      throw new $ZodEncodeError(inst.constructor.name);
    }
    payload.addIssue = (issue2) => {
      if (typeof issue2 === "string") {
        payload.issues.push(issue(issue2, payload.value, def));
      } else {
        const _issue = issue2;
        if (_issue.fatal)
          _issue.continue = false;
        _issue.code ?? (_issue.code = "custom");
        if (!("input" in _issue))
          _issue.input = payload.value;
        _issue.inst ?? (_issue.inst = inst);
        payload.issues.push(issue(_issue));
      }
    };
    const output = def.transform(payload.value, payload);
    if (output instanceof Promise) {
      return output.then((output) => {
        payload.value = output;
        return payload;
      });
    }
    payload.value = output;
    return payload;
  };
});
function transform(fn) {
  return new ZodTransform({
    type: "transform",
    transform: fn
  });
}
var ZodOptional = /* @__PURE__ */ $constructor("ZodOptional", (inst, def) => {
  $ZodOptional.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => optionalProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function optional(innerType) {
  return new ZodOptional({
    type: "optional",
    innerType
  });
}
var ZodExactOptional = /* @__PURE__ */ $constructor("ZodExactOptional", (inst, def) => {
  $ZodExactOptional.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => optionalProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function exactOptional(innerType) {
  return new ZodExactOptional({
    type: "optional",
    innerType
  });
}
var ZodNullable = /* @__PURE__ */ $constructor("ZodNullable", (inst, def) => {
  $ZodNullable.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => nullableProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function nullable(innerType) {
  return new ZodNullable({
    type: "nullable",
    innerType
  });
}
var ZodDefault = /* @__PURE__ */ $constructor("ZodDefault", (inst, def) => {
  $ZodDefault.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => defaultProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
  inst.removeDefault = inst.unwrap;
});
function _default(innerType, defaultValue) {
  return new ZodDefault({
    type: "default",
    innerType,
    get defaultValue() {
      return typeof defaultValue === "function" ? defaultValue() : shallowClone(defaultValue);
    }
  });
}
var ZodPrefault = /* @__PURE__ */ $constructor("ZodPrefault", (inst, def) => {
  $ZodPrefault.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => prefaultProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function prefault(innerType, defaultValue) {
  return new ZodPrefault({
    type: "prefault",
    innerType,
    get defaultValue() {
      return typeof defaultValue === "function" ? defaultValue() : shallowClone(defaultValue);
    }
  });
}
var ZodNonOptional = /* @__PURE__ */ $constructor("ZodNonOptional", (inst, def) => {
  $ZodNonOptional.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => nonoptionalProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function nonoptional(innerType, params) {
  return new ZodNonOptional({
    type: "nonoptional",
    innerType,
    ...normalizeParams(params)
  });
}
var ZodCatch = /* @__PURE__ */ $constructor("ZodCatch", (inst, def) => {
  $ZodCatch.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => catchProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
  inst.removeCatch = inst.unwrap;
});
function _catch(innerType, catchValue) {
  return new ZodCatch({
    type: "catch",
    innerType,
    catchValue: typeof catchValue === "function" ? catchValue : constantCatch(catchValue)
  });
}
var ZodPipe = /* @__PURE__ */ $constructor("ZodPipe", (inst, def) => {
  $ZodPipe.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => pipeProcessor(inst, ctx, json, params);
  inst.in = def.in;
  inst.out = def.out;
});
function pipe(in_, out) {
  return new ZodPipe({
    type: "pipe",
    in: in_,
    out
  });
}
var ZodReadonly = /* @__PURE__ */ $constructor("ZodReadonly", (inst, def) => {
  $ZodReadonly.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => readonlyProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.innerType;
});
function readonly(innerType) {
  return new ZodReadonly({
    type: "readonly",
    innerType
  });
}
var ZodLazy = /* @__PURE__ */ $constructor("ZodLazy", (inst, def) => {
  $ZodLazy.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => lazyProcessor(inst, ctx, json, params);
  inst.unwrap = () => inst._zod.def.getter();
});
function lazy(getter) {
  return new ZodLazy({
    type: "lazy",
    getter
  });
}
var ZodCustom = /* @__PURE__ */ $constructor("ZodCustom", (inst, def) => {
  $ZodCustom.init(inst, def);
  ZodType.init(inst, def);
  inst._zod.processJSONSchema = (ctx, json, params) => customProcessor(inst, ctx, json, params);
});
function custom(fn, _params) {
  return _custom(ZodCustom, fn ?? (() => true), _params);
}
function refine(fn, _params = {}) {
  return _refine(ZodCustom, fn, _params);
}
function superRefine(fn, params) {
  return _superRefine(fn, params);
}
var ZodInstanceOf = /* @__PURE__ */ $constructor("ZodInstanceOf", (inst, def) => {
  ZodCustom.init(inst, def);
}, {
  properties(shape, params) {
    return this.check(_properties(shape, params));
  }
});
function _instanceof(cls, params = {}) {
  const inst = new ZodInstanceOf({
    type: "custom",
    check: "custom",
    fn: (data) => data instanceof cls,
    abort: true,
    ...normalizeParams(params)
  });
  inst._zod.bag.Class = cls;
  inst._zod.check = (payload) => {
    if (!(payload.value instanceof cls)) {
      payload.issues.push({
        code: "invalid_type",
        expected: cls.name,
        input: payload.value,
        inst,
        path: [...inst._zod.def.path ?? []]
      });
    }
  };
  return inst;
}
function json(params) {
  const jsonSchema = lazy(() => {
    return union([string2(params), number2(), boolean2(), _null3(), array(jsonSchema), record(string2(), jsonSchema)]);
  });
  return jsonSchema;
}
// node_modules/@openchamber/sdk/dist/block-contribution-schema.js
var guestBlockArgNamesSchema = array(string2().trim().regex(GUEST_BLOCK_ARG_NAME)).max(GUEST_BLOCK_ARGS_MAX).refine((args) => new Set(args).size === args.length, { message: "argument names must be unique" });
var blockSchema = object({
  name: string2().trim().regex(GUEST_BLOCK_NAME),
  description: string2().trim().min(1).max(GUEST_BLOCK_DESCRIPTION_MAX),
  args: guestBlockArgNamesSchema,
  jsonArgs: guestBlockArgNamesSchema.optional(),
  entry: string2().trim().refine((value) => isSafeAssetPath(value) && value.toLowerCase().endsWith(".html")),
  height: number2().int().min(24).max(GUEST_BLOCK_HEIGHT_MAX).optional(),
  answers: boolean2().optional()
}).strict().refine((block) => block.jsonArgs?.every((arg) => block.args.includes(arg)) ?? true, {
  path: ["jsonArgs"],
  message: "JSON argument names must appear in args"
});
var blocksSchema = array(blockSchema).min(1).max(GUEST_BLOCKS_MAX).refine((blocks) => new Set(blocks.map((block) => block.name)).size === blocks.length, { message: "block names must be unique" });

// node_modules/@openchamber/sdk/dist/settings-schemas.js
var integrationSettingSchema = object({
  id: string2().trim().regex(PANEL_ID),
  label: string2().trim().min(1),
  secret: literal(true).optional()
});
var settingLabel = string2().trim().min(1).max(120);
var settingBase = {
  id: string2().regex(PANEL_ID).max(64).refine((id) => id !== "constructor" && id !== "prototype"),
  label: settingLabel,
  description: string2().trim().min(1).max(500).optional()
};
var settingField = discriminatedUnion("type", [
  object({ ...settingBase, type: literal("text"), secret: literal(true).optional(), default: string2().max(GUEST_SETTING_VALUE_MAX).optional() }).strict(),
  object({ ...settingBase, type: literal("boolean"), default: boolean2().optional() }).strict(),
  object({
    ...settingBase,
    type: literal("select"),
    options: array(object({ value: settingLabel, label: settingLabel }).strict()).min(1).max(50),
    default: settingLabel.optional()
  }).strict()
]).refine((field) => {
  if (field.type === "text")
    return !field.secret || field.default === undefined;
  if (field.type !== "select")
    return true;
  const values = new Set(field.options.map((option) => option.value));
  return values.size === field.options.length && (field.default === undefined || values.has(field.default));
}, { message: "Secrets cannot have defaults. Select values must be unique and include the default." });
var guestSettingsSectionsSchema = array(object({
  title: settingLabel,
  fields: array(settingField).min(1).max(32)
}).strict()).min(1).max(8).refine((sections) => {
  const ids = sections.flatMap((section) => section.fields.map((field) => field.id));
  return ids.length <= 64 && ids.length === new Set(ids).size;
}, { message: "Declare at most 64 fields with unique ids across sections." });
var checkSettingIds = (contributes, ctx) => {
  const integrationIds = new Set(contributes.integration?.settings?.map((field) => field.id));
  if (contributes.settings?.some((section) => section.fields.some((field) => integrationIds.has(field.id)))) {
    ctx.addIssue({ code: "custom", path: ["settings"], message: "Field ids must differ from integration.settings ids." });
  }
};

// node_modules/@openchamber/sdk/dist/source-control-capabilities.js
var sourceControlCapabilitiesSchema = object({
  projects: boolean2().default(false),
  issues: boolean2().default(false),
  changeRequests: boolean2().default(false),
  draftChangeRequests: boolean2().default(false),
  draftConversion: boolean2().optional(),
  merge: union([
    literal(false),
    object({
      methods: array(_enum(["merge", "squash", "rebase", "submit"])).min(1).max(3).refine((methods) => new Set(methods).size === methods.length, { message: "merge methods must be unique" }).refine((methods) => !methods.includes("submit") || methods.length === 1, { message: '"submit" is the only merge method when present' })
    }).strict()
  ]).default(false),
  ci: boolean2().default(false),
  comments: boolean2().default(false),
  commentEdit: boolean2().default(false),
  reviews: boolean2().default(false),
  state: boolean2().default(false),
  labels: boolean2().default(false),
  reviewers: boolean2().default(false),
  reviewThreads: object({
    reply: boolean2().default(false).catch(false),
    resolve: boolean2().default(false).catch(false)
  }).strict().default({ reply: false, resolve: false }),
  reviewDrafts: object({
    fileComments: boolean2().default(false).catch(false)
  }).strict().optional(),
  reviewDismiss: union([literal("others"), literal("own")]).optional().catch(undefined),
  reviewUndismiss: boolean2().optional().catch(undefined),
  changeRequestPatch: boolean2().default(false),
  liveSummaries: boolean2().default(false),
  reviewModel: _enum(["verdict", "votes"]).optional(),
  revisions: boolean2().optional()
}).strict();

// node_modules/@openchamber/sdk/dist/manifest-document.js
var packageEnvelopeSchema = union([
  object({ openchamber: _null3() }),
  object({ openchamber: object({}).passthrough() })
]);
var manifestEngineSchema = object({ engines: object({ openchamber: string2() }) });

// node_modules/@openchamber/sdk/dist/icon-schemas.js
var guestProviderLogosSchema = record(string2().refine(isOpenCodeProviderId), string2().trim().refine(isGuestProviderLogoPath)).refine((logos) => {
  const count = Object.keys(logos).length;
  return count >= 1 && count <= GUEST_PROVIDER_LOGOS_MAX;
});
var uniqueNames = (names) => new Set(names).size === names.length;
var iconPackPath = string2().max(500).refine((path) => isSafeAssetPath(path) && path.split("/").length <= 17 && !path.includes("/."), "Expected a package file with at most 16 directories and no hidden names");
var iconKey = string2().regex(ICON_PACK_KEY);
var iconImages = unknown().refine((value) => !value || !Object.hasOwn(value, "__proto__"), "Invalid icon key").pipe(record(iconKey, iconPackPath.regex(/\.png$/i))).refine((images) => Object.keys(images).length <= GUEST_ICON_PACK_ICONS_MAX, "Too many images");
var guestIconPackSchema = object({
  id: iconKey,
  name: string2().trim().min(1).max(128),
  tint: boolean2().optional(),
  icons: iconImages.refine((images) => Object.keys(images).length > 0, "Declare at least one icon"),
  details: iconImages.optional()
}).superRefine((pack, ctx) => {
  for (const key of Object.keys(pack.details ?? {})) {
    if (!Object.hasOwn(pack.icons, key))
      ctx.addIssue({ code: "custom", path: ["details", key], message: "Unknown icon" });
  }
});
var guestIconPacksSchema = array(guestIconPackSchema).min(1).max(GUEST_ICON_PACKS_MAX).refine((packs) => uniqueNames(packs.map((pack) => pack.id)), "Duplicate icon pack id");

// node_modules/@openchamber/sdk/dist/inline-widget-schemas.js
var IPV4_HOSTNAME = /^\d+(?:\.\d+){3}$/;
var isLinkOrigin = linkOriginValidator((value) => isApprovableOrigin(value) && !IPV4_HOSTNAME.test(new URL(value).hostname));
var linkUrlsSchema = object({
  origin: string2().trim().refine(isLinkOrigin, { message: "must be a public https origin with no path, like https://tasks.example.com, or https://*.example.com for its subdomains" }),
  identifier: _enum(TRACKER_IDENTIFIER_KINDS),
  item: array(string2().trim().min(1)).min(1).max(TRACKER_URL_TEMPLATES_MAX).refine((templates) => new Set(templates).size === templates.length, { message: "link templates must be unique" })
}).strict();
var checkLinkTemplates = (urls, ctx, path = ["urls"]) => {
  urls?.item.forEach((template, index) => {
    if (isTrackerUrlTemplate(template))
      return;
    ctx.addIssue({
      code: "custom",
      path: [...path, "item", index],
      message: `templates start with "/" and use literal segments and ${TRACKER_URL_TOKENS.join(", ")}, with {id} once, in the path or as "?name={id}".`
    });
  });
};
var ICON_NAME_MAX = 64;
var isWidgetIcon = (value) => value.length <= ICON_NAME_MAX && PANEL_ID.test(value) || parseGuestIconRef(value) !== null;
var isWidgetUrl = (value) => {
  if (!URL.canParse(value))
    return false;
  const url = new URL(value);
  return (url.protocol === "https:" || url.protocol === "http:") && !url.username && !url.password;
};
var isTemplateUrl = (value) => isWidgetUrl(value.replace(/\{[a-z][A-Za-z0-9]{0,31}\}/g, "https://placeholder.invalid"));
var tone = _enum(GUEST_TONES);
var icon = string2().refine(isWidgetIcon, { message: 'must be a Remixicon name or an icon pack reference "extension:pack:icon"' });
var shortText = (max) => string2().min(1).max(max);
var bodySchema = json().refine((body) => JSON.stringify(body).length <= GUEST_INLINE_WIDGET_BODY_MAX, { message: `must be JSON of at most ${GUEST_INLINE_WIDGET_BODY_MAX} characters` });
var specSchema = (isUrl) => {
  const action = union([
    object({ service: object({ path: string2().refine(isGuestRequestPath, { message: 'must be a service path starting with "/"' }), body: bodySchema.optional() }).strict() }).strict(),
    object({ block: object({ name: string2().regex(GUEST_BLOCK_NAME), args: record(string2().regex(GUEST_BLOCK_ARG_NAME), string2().max(GUEST_INLINE_WIDGET_URL_MAX)).optional() }).strict() }).strict(),
    object({ url: string2().max(GUEST_INLINE_WIDGET_URL_MAX).refine(isUrl, { message: "must be an http or https URL without credentials" }) }).strict()
  ]);
  const part = union([
    object({ icon }).strict(),
    object({ text: shortText(GUEST_INLINE_WIDGET_TEXT_MAX), tone: tone.optional(), mono: boolean2().optional() }).strict(),
    object({ badge: shortText(GUEST_INLINE_WIDGET_LABEL_MAX), tone }).strict(),
    object({
      button: object({ icon: icon.optional(), label: shortText(GUEST_INLINE_WIDGET_LABEL_MAX).optional(), title: shortText(GUEST_INLINE_WIDGET_TEXT_MAX), action }).strict().refine((button) => button.icon !== undefined || button.label !== undefined, { message: "a button shows an icon, a label or both" })
    }).strict(),
    object({
      progress: object({ value: number2().finite().min(0), max: number2().finite().positive() }).strict()
    }).strict()
  ]);
  return object({
    tone: tone.optional(),
    parts: array(part).min(1).max(GUEST_INLINE_WIDGET_PARTS_MAX),
    action: action.optional()
  }).strict();
};
var guestInlineWidgetSchema = specSchema(isWidgetUrl);
var guestInlineWidgetTemplateSchema = specSchema(isTemplateUrl);
var templateStrings = (widget) => {
  const ofAction = (action) => {
    if (!action)
      return [];
    if ("url" in action)
      return [action.url];
    if ("block" in action)
      return Object.values(action.block.args ?? {});
    return action.service.body === undefined ? [] : [JSON.stringify(action.service.body)];
  };
  return [
    ...widget.parts.flatMap((part) => {
      if ("text" in part)
        return [part.text];
      if ("badge" in part)
        return [part.badge];
      if ("button" in part)
        return [part.button.label ?? "", part.button.title, ...ofAction(part.button.action)];
      return [];
    }),
    ...ofAction(widget.action)
  ];
};
var inlineWidgetActions = (widget) => widget ? [
  ...widget.parts.flatMap((part) => "button" in part ? [part.button.action] : []),
  ...widget.action ? [widget.action] : []
] : [];
var inlineWidgetsCallService = (widgets) => widgets?.some((widget) => widget.content !== undefined || inlineWidgetActions(widget.widget).some((action) => "service" in action)) ?? false;
var linkValues = new Set(GUEST_INLINE_WIDGET_LINK_VALUES);
var guestInlineWidgetContributionSchema = object({
  name: string2().trim().regex(GUEST_BLOCK_NAME),
  description: string2().trim().min(1).max(GUEST_BLOCK_DESCRIPTION_MAX),
  args: array(string2().trim().regex(GUEST_BLOCK_ARG_NAME)).max(GUEST_INLINE_WIDGET_ARGS_MAX).refine((args) => new Set(args).size === args.length, { message: "argument names must be unique" }),
  triggers: object({ urls: linkUrlsSchema }).strict(),
  widget: guestInlineWidgetTemplateSchema.optional(),
  content: object({ path: string2().refine(isGuestRequestPath, { message: 'must be a service path starting with "/"' }) }).strict().optional()
}).strict().superRefine((widget, ctx) => {
  const { urls } = widget.triggers;
  checkLinkTemplates(urls, ctx, ["triggers", "urls"]);
  if (widget.args.length === 0 || widget.args.some((arg) => !linkValues.has(arg))) {
    ctx.addIssue({ code: "custom", path: ["args"], message: 'a widget takes the link in an arg named "url", its identifier in one named "id", or both, and no other args.' });
  }
  if (!widget.widget && !widget.content) {
    ctx.addIssue({ code: "custom", path: [], message: "declare widget, content or both" });
  }
  if (widget.widget) {
    const unknown = templateStrings(widget.widget).flatMap(inlineWidgetPlaceholders).find((name) => !linkValues.has(name));
    if (unknown !== undefined)
      ctx.addIssue({ code: "custom", path: ["widget"], message: `"{${unknown}}" names no arg; use ${[...linkValues].map((name) => `{${name}}`).join(", ")}.` });
  }
});
var guestInlineWidgetsSchema = array(guestInlineWidgetContributionSchema).min(1).max(GUEST_INLINE_WIDGETS_MAX).refine((widgets) => new Set(widgets.map((widget) => widget.name)).size === widgets.length, { message: "widget names must be unique" });
var inlineWidgetIssue = (contributes) => {
  for (const [index, widget] of (contributes.inlineWidgets ?? []).entries()) {
    if (widget.content && !contributes.service)
      return { path: ["inlineWidgets", index, "content"], message: "needs contributes.service, which answers it." };
    for (const action of inlineWidgetActions(widget.widget)) {
      if ("service" in action && !contributes.service)
        return { path: ["inlineWidgets", index, "widget"], message: "a service action needs contributes.service." };
      if (!("block" in action))
        continue;
      const block = contributes.blocks?.find((candidate) => candidate.name === action.block.name);
      if (!block)
        return { path: ["inlineWidgets", index, "widget"], message: `"${action.block.name}" names no block in contributes.blocks; declare it there.` };
      const extra = Object.keys(action.block.args ?? {}).find((arg) => !block.args.includes(arg));
      if (extra !== undefined)
        return { path: ["inlineWidgets", index, "widget"], message: `"${extra}" is not one of ${block.name}'s args: ${block.args.join(", ") || "it has none"}.` };
    }
  }
  return null;
};

// node_modules/@openchamber/sdk/dist/tracker-capabilities.js
var trackerCapabilitiesSchema = object({
  multipleAccounts: boolean2().default(false),
  stateUpdate: boolean2().default(false),
  children: boolean2().default(false),
  labels: boolean2().default(false),
  priority: boolean2().default(false),
  fields: boolean2().default(false),
  filters: object({ people: boolean2().default(false), priority: boolean2().default(false), saved: boolean2().default(false) }).strict().default({ people: false, priority: false, saved: false }),
  projectMapping: boolean2().default(false),
  sessionComments: boolean2().default(false),
  comments: boolean2().default(false)
}).strict();

// node_modules/@openchamber/sdk/dist/source-control-urls.js
var urlTemplatesSchema = array(string2().trim().min(1)).max(SOURCE_CONTROL_URL_TEMPLATES_MAX);
var sourceControlUrlsSchema = object({
  changeRequest: urlTemplatesSchema,
  issue: urlTemplatesSchema,
  resolve: string2().max(256).refine(isGuestRequestPath).optional()
}).strict();

// node_modules/@openchamber/sdk/dist/tool-presentation-schemas.js
var cardPlaceholders = (template) => [...template.matchAll(guestToolPlaceholderPattern(GUEST_TOOL_CARD_TEMPLATE_ROOTS))].map((match) => ({ text: match[0], root: match[1] ?? "", path: (match[2] ?? "").slice(1) }));
var cardTemplateSchema = string2().trim().min(1).max(GUEST_TOOL_TEMPLATE_MAX).superRefine((template, ctx) => {
  const placeholders = cardPlaceholders(template);
  const foreign = placeholders.find((placeholder) => placeholder.root !== "output");
  if (foreign) {
    ctx.addIssue({ code: "custom", message: `a card reads the tool's output only: write {output.path} where it says ${foreign.text}.` });
    return;
  }
  if (placeholders.length === 0)
    ctx.addIssue({ code: "custom", message: "needs at least one {output.path} placeholder." });
});
var cardLinkUrlSchema = string2().trim().min(1).max(GUEST_TOOL_TEMPLATE_MAX).superRefine((template, ctx) => {
  const placeholders = cardPlaceholders(template);
  const foreign = placeholders.find((placeholder) => placeholder.root === "input" || placeholder.root === "metadata");
  if (foreign) {
    ctx.addIssue({ code: "custom", message: `a card link reads {output.path} and {settings.<id>} only, and it says ${foreign.text}.` });
    return;
  }
  const setting = placeholders.find((placeholder) => placeholder.root === "settings" && !PANEL_ID.test(placeholder.path));
  if (setting) {
    ctx.addIssue({ code: "custom", message: `${setting.text} must name one contributes.integration.settings field, like {settings.site}.` });
    return;
  }
  if (!placeholders.some((placeholder) => placeholder.root === "output")) {
    ctx.addIssue({ code: "custom", message: "needs at least one {output.path} placeholder." });
    return;
  }
  if (placeholders.length === 1 && placeholders[0]?.text === template)
    return;
  if (!isHttpsUrl(template.replace(guestToolPlaceholderPattern(GUEST_TOOL_CARD_TEMPLATE_ROOTS), "x"))) {
    ctx.addIssue({ code: "custom", message: "an address written around placeholders starts with https://, has no user name or password, and takes no placeholder as its port." });
    return;
  }
  const host = template.slice("https://".length).split(/[/?#\\]/, 1)[0] ?? "";
  const joined = [...host.matchAll(guestToolPlaceholderPattern(GUEST_TOOL_CARD_TEMPLATE_ROOTS))].find((match) => (host[match.index - 1] ?? ".") !== "." || (host[match.index + match[0].length] ?? ".") !== ".");
  if (joined) {
    ctx.addIssue({ code: "custom", message: `in the host ${joined[0]} stands between dots or at either end, like https://{settings.site}/… or https://{output.team}.tracker.example/…; start the path with / before a placeholder.` });
  }
});
var guestToolCardSchema = object({
  label: cardTemplateSchema.optional(),
  title: cardTemplateSchema.optional(),
  status: object({
    value: cardTemplateSchema,
    tones: record(string2().min(1).max(GUEST_TOOL_CARD_TONE_KEY_MAX), _enum(GUEST_TONES)).refine((tones) => Object.keys(tones).length <= GUEST_TOOL_CARD_TONES_MAX).optional()
  }).strict().optional(),
  fields: array(object({
    label: string2().trim().min(1).max(GUEST_TOOL_NAME_MAX),
    value: cardTemplateSchema
  }).strict()).min(1).max(GUEST_TOOL_CARD_FIELDS_MAX).optional(),
  link: object({
    label: string2().trim().min(1).max(GUEST_TOOL_NAME_MAX),
    url: cardLinkUrlSchema
  }).strict().optional(),
  open: object({
    label: string2().trim().min(1).max(GUEST_TOOL_NAME_MAX),
    item: cardTemplateSchema
  }).strict().optional()
}).strict().refine((card) => card.label !== undefined || card.title !== undefined || card.status !== undefined || card.fields !== undefined, { message: "needs label, title, status or fields; a link or an open control alone is not a card." });
var guestToolInputCodeSchema = strictObject({
  field: string2().min(1).max(128).refine((field) => field.trim().length > 0, "field must not be blank").refine((field) => field !== "__proto__", "the field name __proto__ is reserved"),
  language: string2().trim().min(1).max(GUEST_TOOL_LANGUAGE_MAX)
});
var toolMatch = string2().trim().min(1).max(GUEST_TOOL_MATCH_MAX).regex(GUEST_TOOL_MATCH);
var accentField = string2().max(GUEST_TOOL_TEMPLATE_MAX).regex(/^input(?:\.[A-Za-z0-9_-]+)+$/);
var toolAccent = union([
  strictObject({ match: toolMatch, agent: accentField }),
  strictObject({
    match: toolMatch,
    value: accentField,
    tones: record(string2().min(1).max(GUEST_TOOL_CARD_TONE_KEY_MAX), _enum(GUEST_TONES)).refine((tones) => {
      const size = Object.keys(tones).length;
      return size > 0 && size <= GUEST_TOOL_CARD_TONES_MAX;
    })
  })
]);
var guestToolAccentsSchema = array(toolAccent).min(1).max(GUEST_TOOLS_MAX);
var toolAccentIssue = `declare 1 to ${GUEST_TOOLS_MAX} tool accents. Each needs a tool match and either an agent path like "input.agent" or a value path like "input.status" with 1 to ${GUEST_TOOL_CARD_TONES_MAX} tones (${GUEST_TONES.join(", ")}).`;
var toolSchema = object({
  match: toolMatch,
  name: string2().trim().min(1).max(GUEST_TOOL_NAME_MAX).optional(),
  icon: string2().trim().refine(isGuestIcon).optional(),
  title: string2().trim().min(1).max(GUEST_TOOL_TEMPLATE_MAX).optional(),
  subtitle: string2().trim().min(1).max(GUEST_TOOL_TEMPLATE_MAX).optional(),
  inputCode: guestToolInputCodeSchema.optional(),
  hideInputPreview: boolean2().optional(),
  output: _enum(GUEST_TOOL_OUTPUTS).optional(),
  language: string2().trim().min(1).max(GUEST_TOOL_LANGUAGE_MAX).optional(),
  columns: array(string2().trim().min(1).max(GUEST_TOOL_COLUMN_MAX)).min(1).max(GUEST_TOOL_COLUMNS_MAX).optional(),
  card: guestToolCardSchema.optional()
}).refine((value) => value.output === "code" || value.language === undefined, { path: ["language"] }).refine((value) => value.output === "table" === (value.columns !== undefined), { path: ["columns"] }).refine((value) => value.output === "card" === (value.card !== undefined), { path: ["card"], message: 'card and output "card" come together: declare both or neither.' });
var guestToolsSchema = array(toolSchema).min(1).max(GUEST_TOOLS_MAX);
var toolRuleSummary = `contributes.tools lists up to 16 entries with a match of 1 to 128 characters ([A-Za-z0-9_.:-], "*" only at the end), optional name (1 to 40), icon (Remixicon name or package .svg path), title and subtitle templates (1 to 200), output "auto" | "text" | "json" | "markdown" | "code" | "table" | "card", language (code only), columns (table only, 1 to 16), and card (card only): { label?, title?, status?: { value, tones?: up to ${GUEST_TOOL_CARD_TONES_MAX} of "status text": ${GUEST_TONES.map((tone) => `"${tone}"`).join(" | ")} }, fields?: 1 to ${GUEST_TOOL_CARD_FIELDS_MAX} of { label, value }, link?: { label, url }, open?: { label, item } } with no other keys, where label, title, status.value, fields[].value, link.url and open.item are templates (1 to 200) and the other labels are text (1 to 40).`;
var toolRuleIssues = (contributes) => {
  const issues = [];
  const settingFields = new Map((contributes.integration?.settings ?? []).map((field) => [field.id, field]));
  contributes.tools?.forEach((tool, index) => {
    for (const id of guestToolLinkSettingIds([tool])) {
      const field = settingFields.get(id);
      if (field && !field.secret)
        continue;
      issues.push({
        path: ["tools", index, "card", "link", "url"],
        message: field ? `{settings.${id}} names a secret field, and a link reads only a field without "secret".` : `{settings.${id}} names no contributes.integration.settings field.`
      });
    }
    if (tool.card?.open && !hasGuestPage(contributes)) {
      issues.push({ path: ["tools", index, "card", "open"], message: "opens panel.entry with the item the card shows; declare panel.entry." });
    }
  });
  return issues;
};

// node_modules/@openchamber/sdk/dist/opencode-plugin-schemas.js
var isStringDefault = (value) => String(value) === value;
var isNumberDefault = (value) => Number.isFinite(value);
var isBooleanDefault = (value) => value === true || value === false;
var SUBSTITUTION_MESSAGE = "cannot contain {file:…} or {env:…}, which OpenCode replaces when it loads the config.";
var isLiteralOptionText = (value) => !GUEST_OPENCODE_PLUGIN_OPTION_SUBSTITUTION.test(value);
var optionChoiceSchema = object({
  value: string2().trim().min(1).max(GUEST_OPENCODE_PLUGIN_OPTION_CHOICE_VALUE_MAX).refine(isLiteralOptionText, { message: `choice value ${SUBSTITUTION_MESSAGE}` }),
  label: string2().trim().min(1).max(GUEST_OPENCODE_PLUGIN_OPTION_LABEL_MAX)
}).strict();
var openCodePluginOptionFieldSchema = object({
  id: string2().trim().regex(GUEST_OPENCODE_PLUGIN_OPTION_ID).refine(isSafePluginOptionKey, {
    message: "option id is reserved."
  }),
  label: string2().trim().min(1).max(GUEST_OPENCODE_PLUGIN_OPTION_LABEL_MAX),
  type: _enum(GUEST_OPENCODE_PLUGIN_OPTION_TYPES),
  description: string2().trim().min(1).max(GUEST_OPENCODE_PLUGIN_OPTION_DESCRIPTION_MAX).optional(),
  placeholder: string2().trim().min(1).max(GUEST_OPENCODE_PLUGIN_OPTION_PLACEHOLDER_MAX).optional(),
  default: union([string2().max(4096), number2().finite(), boolean2()]).optional(),
  secret: literal(true).optional(),
  min: number2().finite().optional(),
  max: number2().finite().optional(),
  step: number2().finite().positive().optional(),
  choices: array(optionChoiceSchema).min(1).max(GUEST_OPENCODE_PLUGIN_OPTION_CHOICES_MAX).optional()
}).strict().superRefine((field, ctx) => {
  if (field.secret === true) {
    if (field.type !== "string") {
      ctx.addIssue({ code: "custom", path: ["secret"], message: "secret is only allowed on string options." });
    }
    if (field.default !== undefined) {
      ctx.addIssue({ code: "custom", path: ["default"], message: "secret options cannot declare a default value." });
    }
  }
  if (field.placeholder !== undefined && field.type !== "string" && field.type !== "number") {
    ctx.addIssue({ code: "custom", path: ["placeholder"], message: "placeholder is only allowed on string and number options." });
  }
  if (field.type !== "number") {
    if (field.min !== undefined)
      ctx.addIssue({ code: "custom", path: ["min"], message: "min is only allowed on number options." });
    if (field.max !== undefined)
      ctx.addIssue({ code: "custom", path: ["max"], message: "max is only allowed on number options." });
    if (field.step !== undefined)
      ctx.addIssue({ code: "custom", path: ["step"], message: "step is only allowed on number options." });
  } else if (field.min !== undefined && field.max !== undefined && field.min > field.max) {
    ctx.addIssue({ code: "custom", path: ["min"], message: "min cannot be greater than max." });
  }
  if (field.type === "select") {
    if (!field.choices || field.choices.length === 0) {
      ctx.addIssue({ code: "custom", path: ["choices"], message: "select options need at least one choice." });
    } else if (new Set(field.choices.map((choice) => choice.value)).size !== field.choices.length) {
      ctx.addIssue({ code: "custom", path: ["choices"], message: "select choice values must be unique." });
    }
  } else if (field.choices !== undefined) {
    ctx.addIssue({ code: "custom", path: ["choices"], message: "choices is only allowed on select options." });
  }
  if (field.default !== undefined) {
    if (field.type === "string" && !isStringDefault(field.default)) {
      ctx.addIssue({ code: "custom", path: ["default"], message: "default must be a string for string options." });
    } else if (isStringDefault(field.default) && !isLiteralOptionText(field.default)) {
      ctx.addIssue({ code: "custom", path: ["default"], message: `default ${SUBSTITUTION_MESSAGE}` });
    }
    if (field.type === "boolean" && !isBooleanDefault(field.default)) {
      ctx.addIssue({ code: "custom", path: ["default"], message: "default must be a boolean for boolean options." });
    }
    if (field.type === "number") {
      if (!isNumberDefault(field.default)) {
        ctx.addIssue({ code: "custom", path: ["default"], message: "default must be a number for number options." });
      } else {
        if (field.min !== undefined && field.default < field.min) {
          ctx.addIssue({ code: "custom", path: ["default"], message: "default cannot be less than min." });
        }
        if (field.max !== undefined && field.default > field.max) {
          ctx.addIssue({ code: "custom", path: ["default"], message: "default cannot be greater than max." });
        }
      }
    }
    if (field.type === "select") {
      if (!isStringDefault(field.default) || !field.choices?.some((choice) => choice.value === field.default)) {
        ctx.addIssue({ code: "custom", path: ["default"], message: "default must match one of the select choices." });
      }
    }
  }
});
var openCodePluginContributionObjectSchema = object({
  entry: string2().trim().refine(isSafeAssetPath, {
    message: "entry must be a relative folder path inside the package."
  }),
  options: array(openCodePluginOptionFieldSchema).max(GUEST_OPENCODE_PLUGIN_OPTIONS_MAX).refine((fields) => new Set(fields.map((field) => field.id)).size === fields.length, {
    message: "option ids must be unique."
  }).optional()
}).strict();
var openCodePluginContributionSchema = union([
  string2().trim().refine(isSafeAssetPath),
  openCodePluginContributionObjectSchema
]);
var openCodePluginOptionsObjectSchema = record(string2().refine(isSafePluginOptionKey, { message: "option key is invalid." }), union([string2(), number2().finite(), boolean2()])).refine((options) => Object.keys(options).length <= GUEST_OPENCODE_PLUGIN_OPTIONS_MAX, {
  message: `Plugin options hold at most ${GUEST_OPENCODE_PLUGIN_OPTIONS_MAX} fields.`
}).refine((options) => new TextEncoder().encode(JSON.stringify(options)).byteLength <= GUEST_OPENCODE_PLUGIN_OPTIONS_BYTES_MAX, {
  message: "Plugin options exceed 64 KiB."
});
var openCodePluginOptionsSetPayloadSchema = object({
  options: openCodePluginOptionsObjectSchema.optional(),
  unset: array(string2().refine(isSafePluginOptionKey, { message: "option key is invalid." })).max(GUEST_OPENCODE_PLUGIN_OPTIONS_MAX).optional(),
  replace: boolean2().optional()
}).strict();
var openCodePluginOptionsSnapshotSchema = object({
  options: openCodePluginOptionsObjectSchema,
  secretsSet: array(string2().refine(isSafePluginOptionKey)).max(GUEST_OPENCODE_PLUGIN_OPTIONS_MAX),
  applied: boolean2().optional()
}).strict();
var openCodePluginOptionsResultSchema = object({
  kind: literal("opencode-plugin-options"),
  options: openCodePluginOptionsObjectSchema,
  secretsSet: array(string2().refine(isSafePluginOptionKey)).max(GUEST_OPENCODE_PLUGIN_OPTIONS_MAX),
  applied: boolean2().optional()
}).strict();

// node_modules/@openchamber/sdk/dist/parse.js
var isSafeApiPath = (value) => {
  if (!value.startsWith("/") || value.includes("\x00") || value.includes("\\") || value.includes("://")) {
    return false;
  }
  const segments = value.split("/");
  return !segments.some((segment) => segment === "." || segment === "..");
};
var ACCOUNT_NAME = /^[A-Za-z][A-Za-z0-9_]*(\.[A-Za-z][A-Za-z0-9_]*)*$/;
var attachModeSchema = _enum(["panel", "dialog"]);
var attachObjectSchema = object({
  mode: attachModeSchema,
  entry: string2().trim().refine(isSafeAssetPath).optional()
}).refine((value) => value.mode === "dialog" || value.entry === undefined, { path: ["entry"] });
var attachSchema2 = union([boolean2(), attachModeSchema, attachObjectSchema]);
var panelSchema = object({
  id: string2().trim().regex(PANEL_ID),
  name: string2().trim().min(1),
  icon: string2().trim().refine(isGuestIcon),
  entry: string2().trim().refine(isSafeAssetPath).optional(),
  dock: _enum(GUEST_SURFACE_DOCKS).optional(),
  size: number2().int().min(GUEST_SURFACE_DOCK_SIZE_MIN).max(GUEST_SURFACE_DOCK_SIZE_MAX).optional(),
  mobile: literal(true).optional()
});
var integrationAccountSchema = object({
  path: string2().trim().refine(isSafeApiPath),
  name: string2().trim().regex(ACCOUNT_NAME)
}).optional();
var integrationOauthSchema = object({
  authorizeUrl: string2().trim().refine(isHttpsUrl),
  tokenUrl: string2().trim().refine(isHttpsUrl),
  apiOrigin: string2().trim().refine(isHttpsOrigin),
  scopes: array(string2().trim().min(1)).optional(),
  account: integrationAccountSchema
});
var integrationTokenSchema = object({
  apiOrigin: string2().trim().refine(isHttpsOrigin),
  account: integrationAccountSchema,
  scheme: _enum(["raw", "bearer", "basic"]).optional(),
  usernameLabel: string2().trim().min(1).max(64).optional()
});
var integrationHostSchema = object({
  provider: _enum(["linear"])
});
var integrationSchema = object({
  name: string2().trim().min(1),
  description: string2().trim().min(1),
  oauth: integrationOauthSchema.optional(),
  token: integrationTokenSchema.optional(),
  host: integrationHostSchema.optional(),
  settings: array(integrationSettingSchema).optional()
}).refine((value) => resolveIntegrationAuth(value) !== null, { path: ["oauth"] });
var SOCKET_PLATFORMS = ["linux", "darwin", "win32"];
var socketPathSchema = string2().trim().min(1).max(512);
var socketCandidatesSchema = object({
  linux: array(socketPathSchema).max(16).optional(),
  darwin: array(socketPathSchema).max(16).optional(),
  win32: array(socketPathSchema).max(16).optional()
}).strict();
var socketBindingObjectSchema = object({
  id: string2().trim().regex(PANEL_ID).max(64),
  path: socketPathSchema.optional(),
  candidates: socketCandidatesSchema.optional()
}).strict().refine((value) => Boolean(value.path) || Boolean(value.candidates), { message: "socket binding needs path or candidates" });
var normalizeSocketObject = (entry) => {
  const candidatesByPlatform = {};
  if (entry.candidates) {
    for (const platform of SOCKET_PLATFORMS) {
      const list = entry.candidates[platform];
      if (list && list.length > 0) {
        candidatesByPlatform[platform] = [...list];
      }
    }
  } else if (entry.path) {
    for (const platform of SOCKET_PLATFORMS) {
      candidatesByPlatform[platform] = [entry.path];
    }
  }
  return { id: entry.id, candidatesByPlatform };
};
var socketEntrySchema = union([
  socketPathSchema.transform((path) => ({
    id: path,
    candidatesByPlatform: {
      linux: [path],
      darwin: [path],
      win32: [path]
    }
  })),
  socketBindingObjectSchema.transform(normalizeSocketObject)
]);
var servicePermissionsSchema = object({
  sockets: array(socketEntrySchema).max(32).optional(),
  exec: array(string2().trim().min(1).max(128)).max(32).optional()
}).strict().transform((value) => {
  const next = {};
  if (value.sockets && value.sockets.length > 0) {
    next.sockets = value.sockets;
  }
  if (value.exec && value.exec.length > 0) {
    next.exec = [...value.exec];
  }
  return next;
});
var serviceSchema = object({
  entry: string2().trim().refine(isSafeAssetPath),
  runtime: literal("host"),
  permissions: servicePermissionsSchema.optional(),
  provides: array(_enum(GUEST_SERVICE_PROVIDES)).min(1).max(GUEST_SERVICE_PROVIDES.length).refine((roles) => new Set(roles).size === roles.length, { message: "provides entries must be unique" }).optional(),
  surface: literal(true).optional(),
  keepRunning: literal(true).optional(),
  schedule: array(object({
    id: string2().trim().regex(PANEL_ID).max(64),
    cron: string2().trim().refine(isServiceScheduleCron),
    timezone: string2().trim().min(1).max(SERVICE_SCHEDULE_TIMEZONE_MAX).optional()
  }).strict()).min(1).max(SERVICE_SCHEDULE_MAX).refine((entries) => uniqueBy(entries, (entry) => entry.id), { message: "schedule ids must be unique" }).optional()
});
var SVG_PATH_DATA = /^[MmLlHhVvCcSsQqTtAaZz0-9eE.,\s+-]+$/;
var URL_TEMPLATE_LITERAL = /^[A-Za-z0-9._~-]+$/;
var URL_TEMPLATE_TOKENS = new Set(SOURCE_CONTROL_URL_TOKENS);
var isUrlTemplate = (value, repositoryPath) => {
  if (!value.startsWith("/") || value.length > SOURCE_CONTROL_URL_TEMPLATE_MAX)
    return false;
  const segments = value.slice(1).split("/");
  if (segments.some((segment) => segment === "." || segment === ".."))
    return false;
  if (segments.some((segment) => !URL_TEMPLATE_TOKENS.has(segment) && !URL_TEMPLATE_LITERAL.test(segment)))
    return false;
  const count = (token) => segments.filter((segment) => segment === token).length;
  const owner = repositoryPath === "owner/name" ? "{owner}" : "{namespace+}";
  const other = repositoryPath === "owner/name" ? "{namespace+}" : "{owner}";
  return count("{repo}") === 1 && count("{number}") === 1 && count(owner) === 1 && count(other) === 0;
};
var REPOSITORY_FILE_SEGMENT = /^[A-Za-z0-9._-]+$/;
var isRepositoryFilePath = (value) => value.length > 0 && value.split("/").every((segment) => REPOSITORY_FILE_SEGMENT.test(segment) && segment !== "." && segment !== "..");
var prefixSchema = string2().min(1).max(4).regex(/^\S+$/);
var literalSchema = string2().trim().min(1).max(64);
var DECLARED_CAPABILITIES_MESSAGE = `contributes.capabilities may list ${DECLARED_GUEST_CAPABILITIES.map((capability) => `"${capability}"`).join(", ")}.`;
var FIXED_USERNAME = /^[A-Za-z0-9._-]{1,64}$/;
var sourceControlServiceLoginSchema = object({
  kind: literal("service"),
  hint: string2().min(1).max(2000)
});
var manifestServiceLoginSchema = sourceControlServiceLoginSchema.extend({ hint: string2().trim().pipe(sourceControlServiceLoginSchema.shape.hint) }).strict();
var sourceControlSchema = object({
  wire: literal(1),
  label: literalSchema,
  terminology: object({
    changeRequest: _enum(["pullRequest", "mergeRequest", "change"]),
    ci: _enum(["checks", "pipeline"])
  }).strict(),
  referencePrefix: object({ changeRequest: prefixSchema, issue: prefixSchema }).strict(),
  repositoryPath: _enum(["owner/name", "namespace/name"]),
  instances: object({
    defaultInstances: array(string2().trim().refine(isHttpsOrigin, { message: "must be an https origin with no path, like https://git.example.com" })).max(SOURCE_CONTROL_DEFAULT_INSTANCES_MAX).refine((origins) => new Set(origins).size === origins.length, { message: "default instances must be unique" }),
    custom: boolean2(),
    allowLoopbackHttp: boolean2(),
    allowPort: boolean2(),
    placeholder: string2().trim().max(256)
  }).strict().refine((instances) => instances.custom || instances.defaultInstances.length > 0, { message: "without custom instances, defaultInstances names at least one" }),
  capabilities: sourceControlCapabilitiesSchema,
  login: manifestServiceLoginSchema.optional(),
  token: object({
    header: _enum(["authorization", "private-token"]),
    scheme: _enum(["bearer", "token", "basic", "none"]),
    username: boolean2().optional(),
    scopes: array(string2().trim().min(1).max(64)).max(32),
    createPath: string2().trim().max(256).refine(isSafeApiPath, { message: 'must be a path on the instance starting with "/", with no "." or ".." segment' }).optional()
  }).strict().refine((token) => token.header === "private-token" === (token.scheme === "none"), { message: "private-token takes the bare token; authorization takes a bearer, token or basic scheme" }).refine((token) => token.scheme === "basic" === (token.username === true), { message: "the basic scheme needs username: true, and username is only for the basic scheme" }).optional(),
  transport: object({
    httpsUsername: union([
      object({ kind: literal("login") }).strict(),
      object({ kind: literal("fixed"), value: string2().regex(FIXED_USERNAME) }).strict()
    ]),
    appendDotGitToHttpsClone: boolean2()
  }).strict(),
  limits: object({
    commentMaxLength: number2().int().min(1).max(1e6),
    reviewerId: _enum(["numeric", "login"]),
    labelsMax: number2().int().min(0).max(100),
    reviewersMax: number2().int().min(0).max(50)
  }).strict(),
  trackedItems: object({ batchLimit: number2().int().min(1).max(50) }).strict(),
  presentation: object({
    abbreviation: string2().trim().min(1).max(8),
    promptNoun: literalSchema,
    sharedNumberSpace: boolean2(),
    iconPath: string2().max(8192).regex(SVG_PATH_DATA).optional(),
    urls: sourceControlUrlsSchema,
    features: object({
      authorCanReview: boolean2().default(false),
      issueCloseReason: boolean2().default(false),
      issueAssignees: boolean2().default(false).catch(false),
      issueEdit: boolean2().optional(),
      changeRequestEdit: boolean2().optional(),
      baseChange: boolean2().default(false).catch(false),
      updateBranch: boolean2().default(false).catch(false),
      rebase: boolean2().default(false).catch(false),
      submitRequirements: boolean2().optional()
    }).strict(),
    changeRequestTemplates: array(string2().trim().max(256).refine(isRepositoryFilePath, {
      message: 'must be a file path inside the repository, like .gitea/pull_request_template.md, with no "." or ".." segment'
    })).max(8)
  }).strict()
}).strict().superRefine((value, ctx) => {
  if (!value.login && !value.token) {
    ctx.addIssue({ code: "custom", path: ["login"], message: "at least login or token is required" });
  }
  for (const kind of ["changeRequest", "issue"]) {
    value.presentation.urls[kind].forEach((template, index) => {
      if (isUrlTemplate(template, value.repositoryPath))
        return;
      ctx.addIssue({
        code: "custom",
        path: ["presentation", "urls", kind, index],
        message: `templates start with "/" and use literal segments and ${SOURCE_CONTROL_URL_TOKENS.join(", ")}: {repo} and {number} once, and ${value.repositoryPath === "owner/name" ? "{owner}" : "{namespace+}"} once for ${value.repositoryPath} paths.`
      });
    });
  }
  const changeRequestTemplates = new Set(value.presentation.urls.changeRequest);
  value.presentation.urls.issue.forEach((template, index) => {
    if (!changeRequestTemplates.has(template))
      return;
    ctx.addIssue({
      code: "custom",
      path: ["presentation", "urls", "issue", index],
      message: "is also a changeRequest template; a link names either a change request or an issue."
    });
  });
});
var notificationsTokenSchema = object({
  header: _enum(["authorization", "private-token"]),
  scheme: _enum(["bearer", "token", "basic", "none"]),
  username: boolean2().optional(),
  scopes: array(string2().trim().min(1).max(64)).max(32).optional(),
  createPath: string2().trim().max(256).refine(isSafeApiPath, { message: 'must be a path on the instance starting with "/", with no "." or ".." segment' }).optional()
}).strict().refine((token) => token.header === "private-token" === (token.scheme === "none"), { message: "private-token takes the bare token; authorization takes a bearer, token or basic scheme" }).refine((token) => token.scheme === "basic" === (token.username === true), { message: "the basic scheme needs username: true, and username is only for the basic scheme" });
var notificationsSchema = object({
  label: literalSchema,
  instances: union([
    object({
      kind: literal("fixed"),
      origin: string2().trim().refine(isHttpsOrigin, { message: "must be an https origin with no path, like https://slack.com" })
    }).strict(),
    object({
      kind: literal("user"),
      label: literalSchema,
      placeholder: string2().trim().max(256).optional()
    }).strict()
  ]),
  token: notificationsTokenSchema
}).strict();
var uniqueBy = (items, key) => new Set(items.map(key)).size === items.length;
var TRACKER_STATE_FILTER = /^[a-z][a-zA-Z0-9-]{0,31}$/;
var trackerTokenSchema = notificationsTokenSchema;
var trackerOauthEndpointSchema = string2().trim().min(1).max(2048).refine((value) => isHttpsUrl(value) || isSafeApiPath(value), { message: 'must be an https URL, or a path on the instance starting with "/"' });
var trackerSchema = object({
  wire: literal(1),
  label: literalSchema,
  instances: union([
    object({
      kind: literal("fixed"),
      origin: string2().trim().refine(isHttpsOrigin, { message: "must be an https origin with no path, like https://tracker.example.com" })
    }).strict(),
    object({
      kind: literal("user"),
      label: literalSchema,
      placeholder: string2().trim().max(256).optional()
    }).strict()
  ]),
  auth: object({
    token: trackerTokenSchema.optional(),
    oauth: object({
      authorizeUrl: trackerOauthEndpointSchema,
      tokenUrl: trackerOauthEndpointSchema,
      scopes: array(string2().trim().min(1).max(64)).max(32).optional()
    }).strict().optional(),
    login: manifestServiceLoginSchema.optional()
  }).strict().refine((auth) => auth.token !== undefined || auth.oauth !== undefined || auth.login !== undefined, { message: "declare token, oauth, login or a combination" }),
  capabilities: trackerCapabilitiesSchema,
  stateFilters: array(string2().trim().regex(TRACKER_STATE_FILTER)).min(TRACKER_BASE_STATE_FILTERS.length).max(TRACKER_STATE_FILTERS_MAX).refine((filters) => new Set(filters).size === filters.length, { message: "state filters must be unique" }).refine((filters) => TRACKER_BASE_STATE_FILTERS.every((filter, index) => filters[index] === filter), {
    message: `state filters start with ${TRACKER_BASE_STATE_FILTERS.map((filter) => `"${filter}"`).join(", ")}`
  }),
  identifier: _enum(TRACKER_IDENTIFIER_KINDS),
  urls: object({
    item: array(string2().trim().min(1)).min(1).max(TRACKER_URL_TEMPLATES_MAX).refine((templates) => new Set(templates).size === templates.length, { message: "link templates must be unique" })
  }).strict()
}).strict().superRefine((value, ctx) => {
  value.urls.item.forEach((template, index) => {
    if (isTrackerUrlTemplate(template))
      return;
    ctx.addIssue({
      code: "custom",
      path: ["urls", "item", index],
      message: `templates start with "/" and use literal segments and ${TRACKER_URL_TOKENS.join(", ")}, with {id} once, in the path or as "?name={id}".`
    });
  });
});
var quotaSchema = object({
  providers: array(string2().trim().refine(isOpenCodeProviderId, { message: 'must be an OpenCode provider id, like "openrouter"' })).max(QUOTA_PROVIDERS_MAX).refine((ids) => new Set(ids).size === ids.length, { message: "provider ids must be unique" })
}).strict();
var actionSchema = object({
  id: string2().trim().regex(PANEL_ID).max(64),
  label: string2().trim().min(1).max(GUEST_ACTION_LABEL_MAX),
  icon: string2().trim().refine(isGuestIcon).optional(),
  where: _enum(["message", "session", "selection", "file", "diff"]),
  mode: _enum(["open", "background"]).optional(),
  roles: array(_enum(["user", "assistant"])).min(1).max(2).optional(),
  payload: array(_enum(["messages"])).max(1).optional(),
  display: _enum(["label", "icon", "both"]).optional()
}).refine((value) => value.where === "message" || value.roles === undefined, { path: ["roles"] }).refine((value) => value.where === "session" || value.payload === undefined, { path: ["payload"] }).refine((value) => value.where === "selection" || value.display === undefined, { path: ["display"] });
var actionsSchema = array(actionSchema).min(1).max(GUEST_ACTIONS_MAX).refine((actions) => uniqueBy(actions, (action) => action.id), { message: "action ids must be unique" });
var commandSchema = object({
  name: string2().trim().regex(GUEST_COMMAND_NAME),
  description: string2().trim().min(1).max(GUEST_COMMAND_DESCRIPTION_MAX).optional()
});
var commandsSchema = array(commandSchema).min(1).max(GUEST_COMMANDS_MAX).refine((commands) => uniqueBy(commands, (command) => command.name), { message: "command names must be unique" });
var fileEditorSchema = object({
  id: string2().trim().regex(PANEL_ID),
  title: string2().trim().min(1).max(GUEST_FILE_EDITOR_TITLE_MAX),
  match: array(string2().trim().refine(isFileEditorPattern)).min(1).max(GUEST_FILE_EDITOR_PATTERNS_MAX),
  entry: string2().trim().refine((value) => isSafeAssetPath(value) && value.toLowerCase().endsWith(".html")),
  content: _enum(["text", "binary"]).optional()
});
var fileEditorsSchema = array(fileEditorSchema).min(1).max(GUEST_FILE_EDITORS_MAX).refine((editors) => uniqueBy(editors, (editor) => editor.id), { message: "file editor ids must be unique" });
var guestLinksSchema = object({
  action: _enum(GUEST_LINK_ACTIONS),
  identifier: object({
    keys: array(string2().trim().regex(GUEST_LINK_KEY)).min(1).max(GUEST_LINK_KEYS_MAX).refine((keys) => new Set(keys).size === keys.length, { message: "keys must be unique" })
  }).strict().optional(),
  urls: linkUrlsSchema.optional()
}).strict().superRefine((value, ctx) => {
  if (!value.identifier && !value.urls) {
    ctx.addIssue({ code: "custom", path: [], message: "declare identifier, urls or both" });
    return;
  }
  checkLinkTemplates(value.urls, ctx);
  if (value.action === "attach" && !value.urls?.item.some(isBuildableLinkTemplate)) {
    ctx.addIssue({
      code: "custom",
      path: ["urls"],
      message: 'action "attach" needs urls with at least one template without {segment} or {segments+}, so a chip can name its link.'
    });
    return;
  }
  if (value.action === "attach" && value.identifier && (value.urls?.identifier === "number" || isWildcardLinkOrigin(value.urls?.origin ?? ""))) {
    ctx.addIssue({
      code: "custom",
      path: ["urls"],
      message: 'action "attach" with identifier keys needs urls.identifier "key-number" or "short-code" and an exact origin: a key like PROJ-12 cannot fill a "number" {id} or name a host under a wildcard, so its chip would have no link.'
    });
  }
});
var waitSchema = object({
  id: string2().regex(GUEST_WAIT_ID),
  title: string2().trim().min(1).max(GUEST_WAIT_TITLE_MAX),
  description: string2().trim().min(1).max(GUEST_WAIT_DESCRIPTION_MAX),
  params: record(string2().regex(GUEST_WAIT_PARAM_NAME), object({
    type: _enum(GUEST_WAIT_PARAM_TYPES),
    description: string2().trim().min(1).max(GUEST_WAIT_PARAM_DESCRIPTION_MAX).optional(),
    required: literal(true).optional()
  }).strict()).refine((params) => Object.keys(params).length <= GUEST_WAIT_PARAMS_MAX, { message: `at most ${GUEST_WAIT_PARAMS_MAX} params` }).optional(),
  interval: number2().int().min(WAIT_CHECK_INTERVAL_MIN).max(WAIT_CHECK_INTERVAL_MAX).optional(),
  stop: literal(true).optional()
}).strict();
var waitsSchema = array(waitSchema).min(1).max(GUEST_WAITS_MAX).refine((waits) => uniqueBy(waits, (wait) => wait.id), { message: "wait ids must be unique" });
var contributesSchema = object({
  panel: panelSchema,
  background: object({
    entry: string2().trim().refine((value) => isSafeAssetPath(value) && value.toLowerCase().endsWith(".html"))
  }).optional(),
  attach: attachSchema2.optional(),
  page: union([literal(true), object({
    entry: string2().trim().refine(isSafeAssetPath),
    title: string2().trim().min(1).max(200).optional(),
    mobile: literal(true).optional()
  })]).optional(),
  statusSection: union([literal(true), object({
    entry: string2().trim().refine((value) => isSafeAssetPath(value) && value.toLowerCase().endsWith(".html")).optional(),
    source: object({
      path: string2().trim().refine(isGuestRequestPath),
      interval: number2().int().min(GUEST_STATUS_SOURCE_INTERVAL_MIN).max(GUEST_STATUS_SOURCE_INTERVAL_MAX).optional()
    }).strict().optional(),
    title: string2().trim().min(1).max(GUEST_STATUS_SECTION_TITLE_MAX).optional(),
    height: number2().int().min(GUEST_STATUS_SECTION_HEIGHT_MIN).max(GUEST_STATUS_SECTION_HEIGHT_MAX).optional(),
    defaultExpanded: boolean2().optional(),
    requiresProject: boolean2().optional()
  }).refine((section) => section.entry !== undefined || section.source !== undefined)]).optional(),
  capabilities: array(_enum(DECLARED_GUEST_CAPABILITIES)).max(DECLARED_GUEST_CAPABILITIES.length).optional(),
  integration: integrationSchema.optional(),
  settings: guestSettingsSectionsSchema.optional(),
  service: serviceSchema.optional(),
  filesystem: array(string2().max(GUEST_FILESYSTEM_PATTERN_MAX).refine(isGuestFilesystemPattern)).min(1).max(GUEST_FILESYSTEM_PATTERNS_MAX).optional(),
  origins: array(string2().trim().refine(isApprovableOrigin)).min(1).max(GUEST_ORIGINS_MAX).refine((origins) => new Set(origins).size === origins.length, { message: "origins must be unique" }).optional(),
  urlSchemes: array(string2().refine(isAppUrlScheme)).min(1).max(GUEST_URL_SCHEMES_MAX).refine((schemes) => new Set(schemes).size === schemes.length, { message: "URL schemes must be unique" }).optional(),
  actions: actionsSchema.optional(),
  commands: commandsSchema.optional(),
  tools: guestToolsSchema.optional(),
  toolAccents: guestToolAccentsSchema.optional(),
  providerLogos: guestProviderLogosSchema.optional(),
  iconPacks: array(iconPackPath.regex(/\.json$/i)).min(1).max(GUEST_ICON_PACKS_MAX).refine((paths) => new Set(paths).size === paths.length, "Icon pack paths must be unique").optional(),
  fileEditors: fileEditorsSchema.optional(),
  sourceControl: sourceControlSchema.optional(),
  sessionEvents: object({
    events: array(_enum(GUEST_SESSION_EVENT_TYPES)).min(1).max(GUEST_SESSION_EVENT_TYPES.length).refine((events) => new Set(events).size === events.length, { message: "event types must be unique" }),
    content: literal(true).optional()
  }).strict().optional(),
  waits: waitsSchema.optional(),
  notifications: notificationsSchema.optional(),
  tracker: trackerSchema.optional(),
  quota: quotaSchema.optional(),
  sessionControl: object({ content: literal(true).optional(), answers: literal(true).optional() }).strict().optional(),
  instructions: literal(true).optional(),
  marks: literal(true).optional(),
  providerAccounts: literal(true).optional(),
  skills: string2().trim().refine(isSafeAssetPath).optional(),
  opencodePlugin: openCodePluginContributionSchema.optional(),
  mentions: object({ label: string2().trim().min(1).max(GUEST_MENTIONS_LABEL_MAX) }).strict().optional(),
  blocks: blocksSchema.optional(),
  links: guestLinksSchema.optional(),
  inlineWidgets: guestInlineWidgetsSchema.optional()
});
var hasStatusSource = (contributes) => Boolean(contributes.statusSection && contributes.statusSection !== true && contributes.statusSection.source);
var hasStatusFrame = (contributes) => contributes.statusSection === true || Boolean(contributes.statusSection?.entry);
var hasPageFrame = (contributes) => Boolean(contributes.page && contributes.page !== true);
var runtimeContributions = (contributes) => {
  const declared = [];
  if (contributes.page !== undefined)
    declared.push("page");
  if (contributes.attach !== undefined && contributes.attach !== false)
    declared.push("attach");
  if (contributes.capabilities && contributes.capabilities.length > 0)
    declared.push("capabilities");
  if (contributes.integration !== undefined)
    declared.push("integration");
  if (contributes.service !== undefined && !contributes.service.provides?.length && !contributes.service.surface && !contributes.service.keepRunning && !contributes.service.schedule && !hasStatusSource(contributes) && contributes.sessionEvents === undefined && contributes.mentions === undefined && contributes.waits === undefined && !inlineWidgetsCallService(contributes.inlineWidgets))
    declared.push("service");
  if (contributes.filesystem !== undefined)
    declared.push("filesystem");
  if (contributes.origins !== undefined)
    declared.push("origins");
  if (contributes.urlSchemes !== undefined)
    declared.push("urlSchemes");
  if (contributes.actions !== undefined)
    declared.push("actions");
  if (contributes.commands !== undefined)
    declared.push("commands");
  return declared;
};
var openChamberManifestSchema = object({
  apiVersion: literal(OPENCHAMBER_SDK_MANIFEST_API_VERSIONS[0]),
  engines: object({
    openchamber: string2().trim().regex(OPENCHAMBER_ENGINE_PATTERN)
  }).strict().optional(),
  contributes: contributesSchema.superRefine((contributes, ctx) => {
    checkSettingIds(contributes, ctx);
    for (const issue of toolRuleIssues(contributes))
      ctx.addIssue({ code: "custom", ...issue });
    const providesSourceControl = contributes.service?.provides?.includes("source-control") === true;
    if (providesSourceControl !== (contributes.sourceControl !== undefined)) {
      ctx.addIssue({
        code: "custom",
        path: ["service", "provides"],
        message: 'service.provides "source-control" and contributes.sourceControl come together: declare both or neither.'
      });
      return;
    }
    if (providesSourceControl && contributes.panel.id.length > SOURCE_CONTROL_GUEST_ID_MAX) {
      ctx.addIssue({
        code: "custom",
        path: ["service", "provides"],
        message: `A source-control extension's panel.id is at most ${SOURCE_CONTROL_GUEST_ID_MAX} characters: OpenChamber names its Git host "ext-<panel.id>".`
      });
      return;
    }
    const providesNotifications = contributes.service?.provides?.includes("notifications") === true;
    if (providesNotifications !== (contributes.notifications !== undefined)) {
      ctx.addIssue({
        code: "custom",
        path: ["service", "provides"],
        message: 'service.provides "notifications" and contributes.notifications come together: declare both or neither.'
      });
      return;
    }
    if (providesNotifications && contributes.panel.id.length > NOTIFICATIONS_GUEST_ID_MAX) {
      ctx.addIssue({
        code: "custom",
        path: ["service", "provides"],
        message: `A notifications extension's panel.id is at most ${NOTIFICATIONS_GUEST_ID_MAX} characters: OpenChamber names its channel "ext-<panel.id>".`
      });
      return;
    }
    const providesTracker = contributes.service?.provides?.includes("tracker") === true;
    if (providesTracker !== (contributes.tracker !== undefined)) {
      ctx.addIssue({
        code: "custom",
        path: ["service", "provides"],
        message: 'service.provides "tracker" and contributes.tracker come together: declare both or neither.'
      });
      return;
    }
    if (providesTracker && contributes.panel.id.length > TRACKER_GUEST_ID_MAX) {
      ctx.addIssue({
        code: "custom",
        path: ["service", "provides"],
        message: `A tracker extension's panel.id is at most ${TRACKER_GUEST_ID_MAX} characters: OpenChamber names its tracker "ext-<panel.id>".`
      });
      return;
    }
    if (providesTracker && providesSourceControl) {
      ctx.addIssue({
        code: "custom",
        path: ["service", "provides"],
        message: 'An extension is a Git host ("source-control") or a tracker ("tracker"), never both: the two roles would share the id "ext-<panel.id>".'
      });
      return;
    }
    const providesQuota = contributes.service?.provides?.includes("quota") === true;
    if (providesQuota !== (contributes.quota !== undefined)) {
      ctx.addIssue({
        code: "custom",
        path: ["service", "provides"],
        message: 'service.provides "quota" and contributes.quota come together: declare both or neither.'
      });
      return;
    }
    if (providesQuota && contributes.panel.id.length > QUOTA_GUEST_ID_MAX) {
      ctx.addIssue({
        code: "custom",
        path: ["service", "provides"],
        message: `A quota extension's panel.id is at most ${QUOTA_GUEST_ID_MAX} characters: OpenChamber names its usage provider "ext-<panel.id>".`
      });
      return;
    }
    const docked = contributes.panel.dock !== undefined || contributes.panel.size !== undefined;
    if (docked && !(contributes.service?.surface && hasGuestPage(contributes))) {
      ctx.addIssue({
        code: "custom",
        path: ["panel", "dock"],
        message: "panel.dock and panel.size place panel.entry beside service.surface; they need both."
      });
      return;
    }
    if (contributes.statusSection === true && !hasGuestPage(contributes)) {
      ctx.addIssue({
        code: "custom",
        path: ["statusSection"],
        message: 'contributes.statusSection: true reuses panel.entry; without a panel page, name its own { "entry": "<package .html>" }.'
      });
      return;
    }
    if (hasStatusSource(contributes) && !contributes.service) {
      ctx.addIssue({
        code: "custom",
        path: ["statusSection", "source"],
        message: "contributes.statusSection.source is read from the extension's service; declare contributes.service."
      });
      return;
    }
    if (contributes.sessionEvents !== undefined && !contributes.service) {
      ctx.addIssue({
        code: "custom",
        path: ["sessionEvents"],
        message: "contributes.sessionEvents are posted to the extension's service; declare contributes.service."
      });
      return;
    }
    if (contributes.links?.action === "open" && !hasGuestPage(contributes)) {
      ctx.addIssue({
        code: "custom",
        path: ["links", "action"],
        message: 'contributes.links action "open" opens panel.entry with the link; declare panel.entry, or use action "attach".'
      });
      return;
    }
    const widgetIssue = inlineWidgetIssue(contributes);
    if (widgetIssue) {
      ctx.addIssue({ code: "custom", ...widgetIssue });
      return;
    }
    for (const key of ["sessionControl", "instructions", "marks", "mentions", "waits", "providerAccounts"]) {
      if (contributes[key] !== undefined && !contributes.service) {
        ctx.addIssue({
          code: "custom",
          path: [key],
          message: `contributes.${key} is served by the extension's service; declare contributes.service.`
        });
        return;
      }
    }
    if (hasGuestPage(contributes))
      return;
    if (contributes.background) {
      const needsPanel = [];
      if (contributes.page === true)
        needsPanel.push("page: true");
      if (contributes.attach !== undefined && contributes.attach !== false)
        needsPanel.push("attach");
      if (contributes.actions?.some((action) => action.mode !== "background"))
        needsPanel.push('actions with mode "open"');
      if (needsPanel.length > 0)
        ctx.addIssue({
          code: "custom",
          path: ["panel"],
          message: `${needsPanel.join(", ")} needs panel.entry; background-only actions must declare mode "background".`
        });
      return;
    }
    if (hasStatusFrame(contributes) || contributes.fileEditors || contributes.blocks || hasPageFrame(contributes)) {
      const needsFrame = [];
      if (contributes.page === true)
        needsFrame.push("page");
      if (contributes.attach !== undefined && contributes.attach !== false)
        needsFrame.push("attach");
      if (contributes.actions !== undefined)
        needsFrame.push("actions");
      if (contributes.commands !== undefined)
        needsFrame.push("commands");
      if (needsFrame.length > 0)
        ctx.addIssue({
          code: "custom",
          path: ["panel"],
          message: `${needsFrame.map((key) => `contributes.${key}`).join(", ")} needs panel.entry or background.entry; a status section, file editor or block only hosts itself.`
        });
      return;
    }
    const needsRuntime = runtimeContributions(contributes);
    if (needsRuntime.length === 0)
      return;
    ctx.addIssue({
      code: "custom",
      path: ["panel"],
      message: `${needsRuntime.map((key) => `contributes.${key}`).join(", ")} needs panel.entry or background.entry; an extension without either may only declare tools, tool accents, provider logos and icon packs.`
    });
  })
});
var PACKAGE_VERSION_PATTERN = /^\d+\.\d+\.\d+(?:-[0-9A-Za-z.-]+)?(?:\+[0-9A-Za-z.-]+)?$/;
var packageVersionSchema = string2().trim().regex(PACKAGE_VERSION_PATTERN).max(64);
var packageManifestSchema = object({
  version: packageVersionSchema.optional(),
  openchamber: openChamberManifestSchema
});
var identityBlockSchema = looseObject({
  id: string2().optional(),
  name: string2().optional(),
  icon: string2().optional(),
  contributes: looseObject({ panel: looseObject({}).optional() }).optional()
});
var envelopeBlockSchema = looseObject({ openchamber: identityBlockSchema });
// node_modules/@openchamber/sdk/dist/workspace-schemas.js
var guestSessionContextSchema = object({
  tokens: number2().nonnegative(),
  limit: number2().positive().nullable()
});
var guestSessionTokenTotalsSchema = object({
  prompt: number2().nonnegative(),
  output: number2().nonnegative(),
  reasoning: number2().nonnegative(),
  cacheRead: number2().nonnegative(),
  cacheWrite: number2().nonnegative(),
  cacheHitPercent: number2().min(0).max(100).nullable()
});
var identity = string2().trim().min(1).max(1024);
var state = _enum(["loading", "ready", "error"]);
var worktree = object({
  directory: identity,
  name: string2(),
  branch: string2(),
  status: _enum(["ready", "pending", "invalid", "missing"])
});
var guestWorkspaceQuerySchema = discriminatedUnion("kind", [
  object({ kind: literal("projects") }).strict(),
  object({ kind: literal("worktrees"), projectId: identity }).strict(),
  object({ kind: literal("sessions"), projectId: identity }).strict()
]);
var guestWorkspaceSnapshotSchema = discriminatedUnion("kind", [
  object({ kind: literal("projects"), state, projects: array(object({ id: identity, name: string2(), directory: identity })) }),
  object({ kind: literal("worktrees"), projectId: identity, state, worktrees: array(worktree) }),
  object({
    kind: literal("sessions"),
    projectId: identity,
    state,
    coverage: array(object({ directory: identity, state })),
    sessions: array(object({
      id: identity,
      title: string2(),
      projectId: identity,
      directory: identity,
      agent: string2().optional(),
      parentId: identity.nullable(),
      createdAt: number2(),
      updatedAt: number2(),
      archivedAt: number2().nullable(),
      worktree: worktree.nullable(),
      activity: _enum(["unknown", "idle", "running", "retrying", "waiting-permission", "waiting-question"]),
      outcome: _enum(["completed", "failed"]).nullable(),
      items: array(object({ id: identity, data: json().optional() })),
      links: array(object({ title: string2(), url: string2(), kind: _enum(["issue", "change"]), linkedAt: number2() })).optional(),
      inWork: boolean2().optional(),
      unread: boolean2().optional(),
      tool: object({ name: string2(), target: string2().nullable() }).nullable().optional(),
      context: guestSessionContextSchema.nullable().optional(),
      tokens: guestSessionTokenTotalsSchema.nullable().optional()
    }))
  })
]);
var guestSessionWorktreeSchema = union([
  boolean2(),
  object({ kind: literal("existing"), directory: identity }).strict(),
  object({ kind: literal("new"), name: string2().trim().min(1).max(200).optional(), baseBranch: string2().trim().min(1).max(200).optional() }).strict()
]);
var guestProjectIconSchema = discriminatedUnion("kind", [
  object({
    kind: literal("image"),
    mime: string2().trim().min(1).max(100),
    dataUrl: string2().min(1).max(GUEST_PROJECT_ICON_DATA_URL_MAX),
    background: string2().trim().min(1).max(64).nullable()
  }).strict(),
  object({
    kind: literal("symbol"),
    symbol: string2().trim().min(1).max(64),
    color: string2().trim().min(1).max(64).nullable()
  }).strict()
]);
var storageKey = string2().min(1).max(GUEST_STORAGE_KEY_MAX);
var guestStorageRequestSchema = discriminatedUnion("op", [
  object({ op: literal("get"), key: storageKey, scope: _enum(["instance", "device"]).optional() }).strict(),
  object({ op: literal("delete"), key: storageKey, scope: _enum(["instance", "device"]).optional() }).strict(),
  object({ op: literal("set"), key: storageKey, value: json().refine((value) => new TextEncoder().encode(JSON.stringify(value)).length <= GUEST_STORAGE_VALUE_BYTES), scope: _enum(["instance", "device"]).optional() }).strict(),
  object({ op: literal("keys"), scope: _enum(["instance", "device"]).optional() }).strict()
]);
var guestStorageResultSchema = union([
  object({ storage: literal(true), op: literal("get"), found: literal(false) }),
  object({ storage: literal(true), op: literal("get"), found: literal(true), value: json() }),
  object({ storage: literal(true), op: _enum(["set", "delete"]) }),
  object({ storage: literal(true), op: literal("keys"), keys: array(storageKey).max(GUEST_STORAGE_KEYS_MAX) })
]);
// node_modules/@openchamber/sdk/dist/status-control-schemas.js
var idSchema = string2().regex(GUEST_STATUS_CONTROL_ID);
var labelSchema = string2().min(1).max(GUEST_STATUS_CONTROL_LABEL_MAX);
var optionSchema = object({
  value: string2().min(1).max(GUEST_STATUS_CONTROL_VALUE_MAX),
  label: labelSchema
}).strict();
var buttonSchema = object({
  kind: literal("button"),
  id: idSchema,
  label: labelSchema,
  disabled: boolean2().optional()
}).strict();
var selectSchema = object({
  kind: literal("select"),
  id: idSchema,
  label: labelSchema,
  value: string2().min(1).max(GUEST_STATUS_CONTROL_VALUE_MAX),
  options: array(optionSchema).min(1).max(GUEST_STATUS_CONTROL_OPTIONS_MAX),
  disabled: boolean2().optional()
}).strict().refine((control) => new Set(control.options.map((option) => option.value)).size === control.options.length, { message: "status control option values must be unique", path: ["options"] }).refine((control) => control.options.some((option) => option.value === control.value), { message: "status control value must be one of its options", path: ["value"] });
var guestStatusControlsSchema = array(discriminatedUnion("kind", [buttonSchema, selectSchema])).max(GUEST_STATUS_CONTROLS_MAX).refine((controls) => new Set(controls.map((control) => control.id)).size === controls.length, { message: "status control ids must be unique" });
var guestStatusControlEventSchema = object({
  id: idSchema,
  value: string2().min(1).max(GUEST_STATUS_CONTROL_VALUE_MAX).optional()
}).strict();
// node_modules/@openchamber/sdk/dist/status-view-schemas.js
var idSchema2 = string2().regex(GUEST_STATUS_CONTROL_ID);
var labelSchema2 = string2().min(1).max(GUEST_STATUS_CONTROL_LABEL_MAX);
var valueSchema = string2().min(1).max(GUEST_STATUS_CONTROL_VALUE_MAX);
var textSchema = string2().min(1).max(GUEST_STATUS_VIEW_TEXT_MAX);
var toneSchema = _enum(["default", "muted", "accent", "success", "warning", "error", "info"]);
var finite = number2().finite();
var isWebUrl = (value) => {
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:";
  } catch {
    return false;
  }
};
var optionSchema2 = object({ value: valueSchema, label: labelSchema2 }).strict();
var choiceSchema = (kind, min, max) => object({
  kind: literal(kind),
  id: idSchema2,
  label: labelSchema2,
  value: valueSchema,
  options: array(optionSchema2).min(min).max(max),
  disabled: boolean2().optional()
}).strict().refine((choice) => new Set(choice.options.map((option) => option.value)).size === choice.options.length, { message: "option values must be unique", path: ["options"] }).refine((choice) => choice.options.some((option) => option.value === choice.value), { message: "value must be one of its options", path: ["value"] });
var chipSchema = object({
  id: idSchema2,
  label: labelSchema2,
  tone: toneSchema.optional(),
  url: string2().max(2000).refine(isWebUrl, { message: "chip url must be http(s)" }).optional()
}).strict();
var contentSchema = union([
  object({ kind: literal("bar"), value: finite.min(0).max(100), tone: toneSchema.optional() }).strict(),
  object({
    kind: literal("chart"),
    values: array(finite.min(0)).max(GUEST_STATUS_VIEW_CHART_POINTS_MAX),
    max: finite.positive().optional(),
    tone: toneSchema.optional(),
    unit: _enum(["bytes", "percent", "count"]).optional(),
    step: finite.positive().max(3600).optional()
  }).strict(),
  object({
    kind: literal("chips"),
    chips: array(chipSchema).min(1).max(GUEST_STATUS_VIEW_CHIPS_MAX)
  }).strict(),
  object({ kind: literal("text"), text: textSchema, tone: toneSchema.optional() }).strict(),
  choiceSchema("segmented", GUEST_STATUS_VIEW_SEGMENTS_MIN, GUEST_STATUS_VIEW_SEGMENTS_MAX)
]);
var actionSchema2 = union([
  object({
    kind: literal("button"),
    id: idSchema2,
    label: labelSchema2,
    variant: _enum(["default", "outline", "destructive"]).optional(),
    confirm: labelSchema2.optional(),
    disabled: boolean2().optional()
  }).strict(),
  object({
    kind: literal("switch"),
    id: idSchema2,
    label: labelSchema2,
    checked: boolean2(),
    disabled: boolean2().optional()
  }).strict(),
  choiceSchema("select", 1, GUEST_STATUS_CONTROL_OPTIONS_MAX)
]);
var rowSchema = union([
  object({
    kind: literal("line"),
    id: idSchema2,
    label: labelSchema2,
    icon: string2().regex(GUEST_STATUS_VIEW_ICON).optional(),
    dot: toneSchema.optional(),
    content: contentSchema.optional(),
    value: valueSchema.optional(),
    valueTone: toneSchema.optional(),
    badge: object({ label: labelSchema2, tone: toneSchema.optional() }).strict().optional(),
    tooltip: textSchema.optional(),
    actions: array(actionSchema2).max(GUEST_STATUS_VIEW_ACTIONS_MAX).optional()
  }).strict(),
  object({
    kind: literal("note"),
    id: idSchema2,
    text: string2().min(1).max(GUEST_STATUS_VIEW_NOTE_MAX),
    tone: _enum(["muted", "info", "warning", "error"]).optional()
  }).strict()
]);
var controlIds = (view) => [
  ...(view.controls ?? []).map((control) => control.id),
  ...view.rows.flatMap((row) => row.kind === "line" ? [
    ...(row.actions ?? []).map((action) => action.id),
    ...row.content?.kind === "segmented" ? [row.content.id] : []
  ] : [])
];
var guestStatusViewSchema = object({
  rows: array(rowSchema).max(GUEST_STATUS_VIEW_ROWS_MAX),
  controls: guestStatusControlsSchema.optional(),
  summary: string2().trim().min(1).max(GUEST_STATUS_SUMMARY_MAX).optional()
}).strict().refine((view) => new Set(view.rows.map((row) => row.id)).size === view.rows.length, { message: "row ids must be unique", path: ["rows"] }).refine((view) => {
  const ids = controlIds(view);
  return new Set(ids).size === ids.length;
}, { message: "control ids must be unique across the view" });
// node_modules/@openchamber/sdk/dist/service-host-schemas.js
var prompt = string2().trim().min(1).max(SERVICE_PROMPT_MAX);
var sessionId = string2().trim().min(1).max(256);
var shortText2 = string2().trim().min(1).max(256);
var directory = string2().trim().min(1).max(4096);
var answerMessage = string2().trim().min(1).max(SERVICE_ANSWER_MESSAGE_MAX);
var markInput = object({
  target: union([
    object({ sessionId }).strict(),
    object({ directory, branch: shortText2.optional() }).strict()
  ]),
  mark: object({
    icon: string2().regex(GUEST_STATUS_VIEW_ICON),
    tone: _enum(GUEST_TONES),
    text: string2().trim().min(1).max(SERVICE_MARK_TEXT_MAX),
    url: string2().trim().max(SERVICE_MARK_URL_MAX).refine(isHttpsUrl).optional()
  }).strict().nullable()
}).strict();
var notifyInput = object({
  title: string2().trim().min(1).max(GUEST_NOTIFY_TITLE_MAX),
  body: string2().trim().min(1).max(GUEST_NOTIFY_BODY_MAX).optional(),
  tag: string2().trim().min(1).max(GUEST_NOTIFY_TAG_MAX).optional(),
  showWhenFocused: boolean2().optional()
}).strict();
var serviceHostCallSchema = discriminatedUnion("method", [
  object({
    method: literal("sessions.start"),
    input: object({
      prompt,
      projectId: shortText2.optional(),
      directory: directory.optional(),
      title: shortText2.optional(),
      model: shortText2.optional(),
      variant: shortText2.optional(),
      agent: shortText2.optional()
    }).strict().refine((input) => !(input.projectId && input.directory), { message: "Give projectId or directory, not both" })
  }).strict(),
  object({ method: literal("sessions.send"), input: object({ sessionId, prompt }).strict() }).strict(),
  object({ method: literal("sessions.retry"), input: object({ sessionId }).strict() }).strict(),
  object({ method: literal("sessions.status"), input: object({ sessionId }).strict() }).strict(),
  object({ method: literal("sessions.lastReply"), input: object({ sessionId }).strict() }).strict(),
  object({ method: literal("sessions.stop"), input: object({ sessionId }).strict() }).strict(),
  object({
    method: literal("sessions.answerPermission"),
    input: object({ sessionId, requestId: shortText2, decision: _enum(["allow", "deny"]), message: answerMessage.optional() }).strict()
  }).strict(),
  object({
    method: literal("sessions.answerForm"),
    input: object({
      sessionId,
      formId: shortText2,
      values: record(string2().min(1).max(256), union([string2().max(SERVICE_PROMPT_MAX), number2(), boolean2(), array(string2().max(1000)).max(100)])).nullable(),
      message: answerMessage.optional()
    }).strict()
  }).strict(),
  object({
    method: literal("instructions.set"),
    input: object({ directory: directory.nullable(), text: string2().max(SERVICE_INSTRUCTIONS_MAX) }).strict()
  }).strict(),
  object({
    method: literal("panels.emit"),
    input: object({ topic: string2().trim().min(1).max(SERVICE_EVENT_TOPIC_MAX), data: json().optional() }).strict()
  }).strict(),
  object({ method: literal("settings.read"), input: object({}).strict() }).strict(),
  object({ method: literal("locale.read"), input: object({}).strict() }).strict(),
  object({ method: literal("opencodePlugin.getOptions"), input: object({}).strict() }).strict(),
  object({ method: literal("opencodePlugin.setOptions"), input: openCodePluginOptionsSetPayloadSchema }).strict(),
  object({
    method: literal("status.set"),
    input: object({ needsConfiguration: string2().trim().min(1).max(SERVICE_STATUS_MESSAGE_MAX).nullable() }).strict()
  }).strict(),
  object({ method: literal("marks.set"), input: markInput }).strict(),
  object({ method: literal("notifications.send"), input: notifyInput }).strict(),
  object({ method: literal("providerAccounts.list"), input: object({}).strict() }).strict(),
  object({
    method: literal("providerAccounts.activate"),
    input: object({ providerId: shortText2, accountId: shortText2, expectedActiveAccountId: shortText2.optional() }).strict()
  }).strict()
]);
var mentionItemSchema = object({
  id: string2().min(1).max(MENTION_ID_MAX),
  title: string2().trim().min(1).max(MENTION_TITLE_MAX),
  subtitle: string2().trim().min(1).max(MENTION_TITLE_MAX).optional(),
  url: url({ protocol: /^https?$/ }).max(2048).optional()
});
var mentionsResolveResultSchema = object({ text: string2().trim().min(1).max(MENTION_TEXT_MAX) });
// node_modules/@openchamber/sdk/dist/popover-schemas.js
var jsonPrimitive = union([string2().max(GUEST_POPOVER_DATA_MAX), number2(), boolean2(), _null3()]);
var jsonRecord = record(string2().max(GUEST_POPOVER_DATA_MAX), unknown());
var guestPopoverDataSchema = custom((value) => {
  const pending = [{ value, depth: 0 }];
  let size = 0;
  while (pending.length > 0) {
    const current = pending.pop();
    if (!current)
      break;
    const item = current.value;
    if (current.depth >= GUEST_POPOVER_DATA_DEPTH_MAX)
      return false;
    if (Array.isArray(item)) {
      if (item.length > GUEST_POPOVER_DATA_MAX)
        return false;
      if (Object.keys(item).some((key) => !/^(0|[1-9]\d*)$/.test(key) || Number(key) >= item.length))
        return false;
      size += 2 + Math.max(0, item.length - 1);
      for (const child of item)
        pending.push({ value: child, depth: current.depth + 1 });
    } else {
      const primitive = jsonPrimitive.safeParse(item);
      if (primitive.success) {
        size += JSON.stringify(primitive.data).length;
      } else {
        const record2 = jsonRecord.safeParse(item);
        if (!record2.success)
          return false;
        const prototype = Object.getPrototypeOf(item);
        if (prototype !== null && prototype !== Object.prototype)
          return false;
        const entries = Object.entries(Object.getOwnPropertyDescriptors(item)).filter(([, descriptor]) => descriptor.enumerable);
        size += 2 + Math.max(0, entries.length - 1);
        for (const [key, descriptor] of entries) {
          if (!("value" in descriptor))
            return false;
          size += JSON.stringify(key).length + 1;
          if (size > GUEST_POPOVER_DATA_MAX)
            return false;
          pending.push({ value: descriptor.value, depth: current.depth + 1 });
        }
      }
    }
    if (size > GUEST_POPOVER_DATA_MAX)
      return false;
  }
  return true;
}, "Popover data must be finite JSON within its size and depth limits.");
var guestPopoverRequestSchema = object({
  id: string2().regex(GUEST_POPOVER_ID),
  anchor: object({
    x: number2().finite().min(-GUEST_POPOVER_COORDINATE_MAX).max(GUEST_POPOVER_COORDINATE_MAX),
    y: number2().finite().min(-GUEST_POPOVER_COORDINATE_MAX).max(GUEST_POPOVER_COORDINATE_MAX),
    width: number2().finite().positive().max(GUEST_POPOVER_COORDINATE_MAX),
    height: number2().finite().positive().max(GUEST_POPOVER_COORDINATE_MAX)
  }).strict(),
  width: number2().int().min(GUEST_POPOVER_WIDTH_MIN).max(GUEST_POPOVER_WIDTH_MAX),
  height: number2().int().min(GUEST_POPOVER_HEIGHT_MIN).max(GUEST_POPOVER_HEIGHT_MAX),
  side: _enum(GUEST_POPOVER_SIDES).optional(),
  focus: boolean2().optional(),
  data: guestPopoverDataSchema
}).strict();
var guestPopoverClosedEventSchema = object({
  id: string2().regex(GUEST_POPOVER_ID),
  reason: _enum(GUEST_POPOVER_CLOSE_REASONS)
}).strict();
// node_modules/@openchamber/sdk/dist/wire-schemas.js
var envelope = {
  channel: literal(OPENCHAMBER_SDK_CHANNEL),
  v: literal(OPENCHAMBER_SDK_API_VERSION)
};
var httpUrlSchema = string2().min(1).max(2048).refine((value) => /^https?:\/\//i.test(value) && URL.canParse(value), { message: "must be an http(s) URL" });

// node_modules/@openchamber/sdk/dist/tracker-reads-schemas.js
var trackerText = string2().min(1).max(1024);
var trackerCategory = _enum(["triage", "backlog", "todo", "in-progress", "done", "canceled"]);
var trackerPriority = _enum(["none", "urgent", "high", "medium", "low"]);
var trackerPerson = object({ name: string2().max(256).nullable(), avatarUrl: string2().max(2048).nullable() }).strict();
var trackerContainerParent = object({ id: trackerText, key: string2().max(64).nullable(), name: string2().min(1).max(256) }).strict();
var trackerContainer = object({ id: trackerText, key: string2().max(64).nullable(), name: string2().min(1).max(256), kind: _enum(["project", "board", "sprint"]).optional(), parent: trackerContainerParent.nullable().optional() }).strict();
var trackerState = object({ id: trackerText.nullable(), name: string2().max(256), category: trackerCategory.nullable() }).strict();
var trackerLabel = object({ id: trackerText, name: string2().min(1).max(256), color: string2().max(32).nullable() }).strict();
var trackerProgress = object({ total: number2().int().nonnegative(), done: number2().int().nonnegative(), more: boolean2() }).strict();
var trackerField = object({ id: trackerText, label: string2().min(1).max(TRACKER_PROVIDER_FIELD_LABEL_MAX), value: string2().max(TRACKER_PROVIDER_FIELD_VALUE_MAX) }).strict();
var itemFields = {
  provider: string2().min(1).max(256),
  id: trackerText,
  identifier: string2().min(1).max(128),
  title: string2().max(4096),
  url: httpUrlSchema,
  state: trackerState.nullable(),
  priority: trackerPriority.nullable().optional(),
  labels: array(trackerLabel).max(TRACKER_PROVIDER_LIST_MAX).optional(),
  fields: array(trackerField).max(TRACKER_PROVIDER_FIELDS_MAX).optional(),
  assignee: trackerPerson.nullable().optional(),
  container: trackerContainer.nullable().optional(),
  progress: trackerProgress.nullable().optional(),
  updatedAt: string2().max(64).nullable().optional()
};
var itemSummarySchema = lazy(() => object({
  ...itemFields,
  parent: itemSummarySchema.nullable().optional()
}).strict());
var commentSchema = object({
  id: trackerText,
  body: string2().max(65536),
  createdAt: string2().max(64).nullable(),
  author: trackerPerson.nullable()
}).strict();
var itemSchema = lazy(() => object({
  ...itemFields,
  parent: itemSummarySchema.nullable().optional(),
  description: string2().max(262144).nullable().optional(),
  comments: array(commentSchema).max(TRACKER_PROVIDER_LIST_MAX).optional(),
  children: array(itemSummarySchema).max(TRACKER_PROVIDER_LIST_MAX).optional(),
  childrenMore: boolean2().optional()
}).strict());
var listOptionsSchema = object({
  query: string2().trim().min(1).max(GUEST_TRACKER_QUERY_MAX).optional(),
  cursor: string2().trim().min(1).max(GUEST_TRACKER_CURSOR_MAX).optional(),
  state: string2().trim().min(1).max(GUEST_TRACKER_STATE_MAX).optional(),
  people: _enum(["any", "me", "created"]).optional(),
  priority: _enum(["all", "none", "urgent", "high", "medium", "low"]).optional(),
  containerId: string2().trim().min(1).max(GUEST_TRACKER_ID_MAX).nullable().optional()
}).strict();
var guestTrackerRequestSchema = discriminatedUnion("op", [
  object({ op: literal("list"), options: listOptionsSchema.optional() }).strict(),
  object({ op: literal("get"), id: string2().trim().min(1).max(GUEST_TRACKER_ID_MAX) }).strict(),
  object({ op: literal("filters") }).strict()
]);
var listResultSchema = union([
  object({ connected: literal(false) }).strict(),
  object({
    connected: literal(true),
    items: array(itemSummarySchema).max(TRACKER_PROVIDER_LIST_MAX),
    cursor: string2().max(GUEST_TRACKER_CURSOR_MAX).nullable(),
    hasMore: boolean2()
  }).strict()
]);
var itemResultSchema = union([
  object({ connected: literal(false) }).strict(),
  object({ connected: literal(true), item: itemSchema.nullable() }).strict()
]);
var filterOptionsSchema = object({
  name: string2().min(1).max(256),
  stateFilters: array(string2().min(1).max(GUEST_TRACKER_STATE_MAX)).max(GUEST_TRACKER_STATE_MAX),
  people: boolean2(),
  priority: boolean2()
}).strict();
var guestTrackerResultSchema = discriminatedUnion("op", [
  object({ op: literal("list"), result: listResultSchema }).strict(),
  object({ op: literal("get"), result: itemResultSchema }).strict(),
  object({ op: literal("filters"), result: filterOptionsSchema }).strict()
]);
// node_modules/@openchamber/sdk/dist/open-item-schemas.js
var guestLinkItemSchema = object({
  kind: literal("link"),
  identifier: string2().trim().min(1).max(GUEST_ATTACH_ID_MAX),
  url: string2().trim().min(1).max(GUEST_ATTACH_URL_MAX).optional()
}).strict();
var guestToolItemSchema = object({
  kind: literal("tool"),
  tool: string2().min(1).max(GUEST_ITEM_TOOL_MAX),
  value: string2().min(1).max(GUEST_ITEM_TOOL_MAX)
}).strict();

// node_modules/@openchamber/sdk/dist/item-schemas.js
var attachPayloadSchema = object({
  providerId: string2().trim().regex(ATTACH_PROVIDER_ID),
  id: string2().trim().min(1).max(GUEST_ATTACH_ID_MAX),
  title: string2().trim().min(1).max(GUEST_ATTACH_TITLE_MAX),
  url: string2().trim().min(1).max(GUEST_ATTACH_URL_MAX),
  text: string2().trim().min(1).max(GUEST_ATTACH_TEXT_MAX).optional(),
  kind: _enum(["issue", "pull"]).optional(),
  author: string2().trim().min(1).max(GUEST_ATTACH_AUTHOR_MAX).optional(),
  branches: object({
    head: string2().trim().min(1).max(GUEST_ATTACH_BRANCH_MAX),
    base: string2().trim().min(1).max(GUEST_ATTACH_BRANCH_MAX)
  }).optional(),
  data: json().refine((value) => JSON.stringify(value).length <= GUEST_ATTACH_DATA_MAX).optional()
});
var guestItemRoleSchema = _enum(["user", "assistant"]);
var messageItemSchema = object({
  kind: literal("message"),
  action: string2().trim().min(1).max(64),
  sessionId: string2().min(1),
  sessionTitle: string2(),
  directory: string2().nullable(),
  messageId: string2().min(1),
  role: guestItemRoleSchema,
  text: string2().max(GUEST_ITEM_MESSAGE_TEXT_MAX)
});
var sessionItemSchema = object({
  kind: literal("session"),
  action: string2().trim().min(1).max(64),
  sessionId: string2().min(1),
  sessionTitle: string2(),
  directory: string2().nullable(),
  messages: array(object({
    id: string2().min(1),
    role: guestItemRoleSchema,
    text: string2().max(GUEST_ITEM_MESSAGE_TEXT_MAX),
    createdAt: number2().int().min(0)
  })).optional(),
  truncated: boolean2().optional()
}).refine((value) => JSON.stringify(value).length <= GUEST_ITEM_SESSION_MAX);
var selectionItemSchema = object({
  kind: literal("selection"),
  action: string2().trim().min(1).max(64),
  sessionId: string2().min(1),
  directory: string2().nullable(),
  messageId: string2().min(1),
  text: string2().max(GUEST_ITEM_MESSAGE_TEXT_MAX)
});
var fileItemSchema = object({
  kind: literal("file"),
  action: string2().trim().min(1).max(64),
  directory: string2().nullable(),
  path: string2().min(1),
  isDirectory: boolean2()
});
var diffItemSchema = object({
  kind: literal("diff"),
  action: string2().trim().min(1).max(64),
  directory: string2().nullable(),
  path: string2().min(1),
  startLine: number2().int().min(0),
  endLine: number2().int().min(0),
  side: _enum(["additions", "deletions"]).optional()
});
var guestActionItemSchema = union([messageItemSchema, sessionItemSchema, selectionItemSchema, fileItemSchema, diffItemSchema]);
var guestItemSchema = union([messageItemSchema, sessionItemSchema, selectionItemSchema, fileItemSchema, diffItemSchema, guestLinkItemSchema, guestToolItemSchema, attachPayloadSchema]);
// node_modules/@openchamber/sdk/dist/service-bytes-schemas.js
var requestTarget = {
  method: _enum(["GET", "POST", "PUT", "PATCH", "DELETE"]),
  path: string2().trim().min(1).max(GUEST_REQUEST_PATH_MAX).refine(isGuestRequestPath),
  query: record(string2().min(1).max(128), string2().max(2000)).optional(),
  body: string2().max(GUEST_REQUEST_BODY_MAX).optional(),
  responseType: _enum(["text", "bytes"]).optional()
};
var bytesNeedOwnBody = (request) => request.bytes === undefined || request.body === undefined && request.method !== "GET";
var serviceBytesSchema = _instanceof(Uint8Array).refine((bytes) => bytes.byteLength <= GUEST_SERVICE_BYTES_MAX);
var serviceRequestPayloadSchema = object({ ...requestTarget, bytes: serviceBytesSchema.optional() }).refine(bytesNeedOwnBody);
var serviceBytesResultPayloadSchema = object({
  status: number2().int().min(100).max(599),
  bytes: serviceBytesSchema
});
var serviceTransferRequestHeadSchema = object({
  ...requestTarget,
  bytes: literal(true).optional(),
  viewerId: string2().min(1).max(128).optional()
}).refine(bytesNeedOwnBody);
var serviceTransferResponseHeadSchema = object({
  status: number2().int().min(100).max(599)
});
// node_modules/@openchamber/sdk/dist/navigation-schemas.js
var guestOpenSurfacePayloadSchema = (item) => object({
  surfaceId: string2().trim().min(1),
  options: union([
    strictObject({ tab: _enum(PROJECT_KNOWLEDGE_TABS), item: never().optional() }),
    strictObject({ item, tab: never().optional() })
  ]).nullable().catch(null).optional()
});
var guestOpenSessionPayloadSchema = object({
  sessionId: string2().min(1).max(1024),
  messageId: string2().max(128).optional().catch(undefined)
});

// node_modules/@openchamber/sdk/dist/ready-schemas.js
var devicePixels = number2().finite().min(0);
var deviceContextSchema = object({
  formFactor: _enum(DEVICE_FORM_FACTORS),
  pointer: _enum(DEVICE_POINTERS),
  insets: object({ top: devicePixels, right: devicePixels, bottom: devicePixels, left: devicePixels }),
  keyboard: devicePixels
});
var hostFeaturesSchema = object({
  deviceStorage: literal(true).optional(),
  statusControls: literal(true).optional(),
  statusSummary: literal(true).optional(),
  popovers: literal(true).optional(),
  lateGenerateResults: literal(true).optional(),
  modelPicker: literal(true).optional(),
  microphone: literal(true).optional(),
  notify: literal(true).optional(),
  sessionLinks: literal(true).optional(),
  serviceBytes: literal(true).optional(),
  openSessionAnchor: literal(true).optional(),
  urlSchemes: literal(true).optional(),
  opencodePluginOptions: literal(true).optional(),
  pageDirtyGuard: literal(true).optional()
});

// node_modules/@openchamber/sdk/dist/model-picker-schemas.js
var guestModelRefSchema = object({
  providerID: string2().min(1).max(GUEST_MODEL_PROVIDER_ID_MAX),
  modelID: string2().min(1).max(GUEST_MODEL_ID_MAX)
}).strict();
var pickModelRequestSchema = object({ current: guestModelRefSchema.optional() }).strict();
var pickModelResultSchema = object({ model: guestModelRefSchema.nullable() }).strict();

// node_modules/@openchamber/sdk/dist/knowledge-schemas.js
var knowledgeId = string2().min(1).max(GUEST_KNOWLEDGE_ID_MAX).refine((value) => Boolean(value.trim()));
var knowledgeProject = object({ projectId: knowledgeId }).strict();
var count = number2().int().nonnegative();
var knowledgeListRequest = knowledgeProject.extend({ plansOffset: count.optional(), todosOffset: count.optional() });
var knowledgePlanRequest = knowledgeProject.extend({ planId: knowledgeId });
var knowledgeSubscription = object({ subscriptionId: string2().min(1).max(128) }).strict();
var knowledgeSnapshot = object({
  kind: literal("knowledge"),
  projectId: knowledgeId,
  state: _enum(["loading", "ready", "error"]),
  plansTotal: count,
  todosTotal: count,
  complete: boolean2(),
  plans: array(object({
    id: string2(),
    title: string2(),
    source: _enum(["personal", "shared"]),
    createdAt: number2(),
    progress: object({ done: number2(), total: number2() }).nullable(),
    sessionId: string2().nullable()
  })).max(GUEST_KNOWLEDGE_LIST_MAX),
  todos: array(object({
    id: string2(),
    text: string2(),
    completed: boolean2(),
    createdAt: number2(),
    planId: string2().nullable(),
    dependsOn: array(string2())
  })).max(GUEST_KNOWLEDGE_LIST_MAX)
});
var knowledgePlanContent = object({
  id: knowledgeId,
  title: string2(),
  body: string2()
});
var knowledgeResults = [knowledgeSnapshot, knowledgePlanContent];
var hostKnowledgeMessage = object({
  ...envelope,
  type: literal("knowledge"),
  payload: knowledgeSubscription.extend({ snapshot: knowledgeSnapshot })
});
var call = { ...envelope, id: string2().min(1) };
var guestKnowledgeMessages = [
  object({ ...call, type: literal("knowledge-list"), payload: knowledgeListRequest }),
  object({ ...call, type: literal("knowledge-subscribe"), payload: knowledgeSubscription.extend({ projectId: knowledgeId }) }),
  object({ ...call, type: literal("knowledge-unsubscribe"), payload: knowledgeSubscription }),
  object({ ...call, type: literal("knowledge-read-plan"), payload: knowledgePlanRequest }),
  object({ ...call, type: literal("knowledge-open-plan"), payload: knowledgePlanRequest })
];

// node_modules/@openchamber/sdk/dist/workflows-schemas.js
var workflowId = string2().min(1).max(GUEST_WORKFLOW_ID_MAX).refine((value) => Boolean(value.trim()));
var workflowSession = object({ sessionId: workflowId }).strict();
var subscription = object({ subscriptionId: string2().min(1).max(128) }).strict();
var phaseTitle = string2().max(GUEST_WORKFLOW_PHASE_TITLE_MAX);
var workflowRunsSnapshot = object({
  kind: literal("workflow-runs"),
  sessionId: workflowId,
  state: _enum(["loading", "ready", "error", "unavailable"]),
  runsTotal: number2().int().nonnegative(),
  complete: boolean2(),
  runs: array(object({
    id: workflowId,
    sessionId: workflowId,
    name: string2().max(GUEST_WORKFLOW_NAME_MAX),
    description: string2().max(GUEST_WORKFLOW_DESCRIPTION_MAX),
    state: _enum(GUEST_WORKFLOW_RUN_STATES),
    attempt: number2(),
    createdAt: number2(),
    startedAt: number2().nullable(),
    endedAt: number2().nullable(),
    currentPhase: phaseTitle.nullable(),
    phases: array(phaseTitle).max(GUEST_WORKFLOW_PHASES_MAX),
    agentsTotal: number2().int().nonnegative(),
    agents: array(object({
      index: number2().int().nonnegative().max(GUEST_WORKFLOW_AGENTS_MAX - 1),
      phase: phaseTitle.nullable(),
      state: _enum(GUEST_WORKFLOW_AGENT_STATES),
      sessionId: string2().nullable(),
      startedAt: number2().nullable(),
      endedAt: number2().nullable()
    })).max(GUEST_WORKFLOW_AGENTS_MAX)
  })).max(GUEST_WORKFLOW_RUNS_MAX)
}).refine(({ sessionId, state, runs, runsTotal, complete }) => runsTotal >= runs.length && runs.every((run) => run.sessionId === sessionId && run.agentsTotal >= run.agents.length) && (!complete || state === "ready" && runsTotal === runs.length && runs.every((run) => run.agentsTotal === run.agents.length)));
var hostWorkflowRunsMessage = object({
  ...envelope,
  type: literal("workflow-runs"),
  payload: subscription.extend({ snapshot: workflowRunsSnapshot, terminal: literal(true).optional() })
});
var call2 = { ...envelope, id: string2().min(1) };
var guestWorkflowMessages = [
  object({ ...call2, type: literal("workflow-runs-list"), payload: workflowSession.extend({ runsOffset: number2().int().nonnegative().optional() }) }),
  object({ ...call2, type: literal("workflow-runs-subscribe"), payload: subscription.extend({ sessionId: workflowId }) }),
  object({ ...call2, type: literal("workflow-runs-unsubscribe"), payload: subscription }),
  object({ ...call2, type: literal("workflow-run-open"), payload: workflowSession.extend({ runId: workflowId }) })
];

// node_modules/@openchamber/sdk/dist/protocol.js
var fileBytesSchema = _instanceof(Uint8Array).refine((bytes) => bytes.byteLength <= GUEST_FILE_EDITOR_CONTENT_MAX);
var fileTextSchema = string2().max(GUEST_FILE_EDITOR_CONTENT_MAX);
var themeTokensSchema = object({
  background: string2().min(1),
  elevated: string2().min(1),
  foreground: string2().min(1),
  muted: string2().min(1),
  subtle: string2().min(1),
  border: string2().min(1),
  hover: string2().min(1),
  selection: string2().min(1),
  focus: string2().min(1),
  primary: string2().min(1),
  mutedSurface: string2().min(1),
  elevatedForeground: string2().min(1),
  active: string2().min(1),
  selectionForeground: string2().min(1),
  primaryForeground: string2().min(1),
  primaryText: string2().min(1),
  successText: string2().min(1),
  warningText: string2().min(1),
  errorText: string2().min(1),
  infoText: string2().min(1),
  success: string2().min(1),
  warning: string2().min(1),
  error: string2().min(1),
  info: string2().min(1),
  font: string2().min(1),
  fontSize: string2().min(1).optional(),
  mono: string2().min(1),
  radius: string2().min(1),
  syntaxKeyword: string2().min(1).optional(),
  syntaxString: string2().min(1).optional(),
  syntaxNumber: string2().min(1).optional(),
  syntaxFunction: string2().min(1).optional(),
  syntaxType: string2().min(1).optional(),
  syntaxComment: string2().min(1).optional(),
  syntaxVariable: string2().min(1).optional(),
  syntaxOperator: string2().min(1).optional()
});
var sessionSnapshotSchema = object({
  id: string2().min(1),
  title: string2().min(1),
  busy: boolean2().optional().default(false),
  model: string2().min(1).max(GUEST_SESSION_MODEL_MAX).optional(),
  agent: string2().min(1).max(GUEST_SESSION_AGENT_MAX).optional(),
  context: guestSessionContextSchema.nullable().optional(),
  tokens: guestSessionTokenTotalsSchema.nullable().optional()
}).nullable();
var guestConnectionSchema = object({
  connected: boolean2(),
  account: string2().max(GUEST_ACCOUNT_MAX)
});
var guestSettingsSchema = record(string2().regex(SETTING_KEY), string2().max(GUEST_SETTING_VALUE_MAX));
var requestResultPayloadSchema = object({
  status: number2().int().min(100).max(599),
  body: string2().max(GUEST_REQUEST_RESPONSE_MAX)
});
var resultWorktree = object({ directory: string2(), name: string2(), branch: string2(), status: _enum(["ready", "pending", "invalid", "missing"]) });
var startSessionResultPayloadSchema = union([object({
  sessionId: string2().min(1),
  sent: _enum(START_SESSION_SENT),
  directory: string2().optional(),
  worktree: resultWorktree.optional(),
  linked: boolean2().optional()
}), object({ sessionId: _null3(), sent: literal("skipped"), directory: string2(), worktree: resultWorktree, failure: _enum(["bootstrap-failed", "session-create-failed"]) })]);
var promptResultPayloadSchema = object({
  sent: _enum(START_SESSION_SENT)
});
var serviceStatusResultPayloadSchema = object({
  status: _enum(SERVICE_STATUS_VALUES)
});
var fileReadResultPayloadSchema = object({
  content: string2().max(GUEST_FILE_CONTENT_MAX)
});
var fileWriteResultPayloadSchema = object({
  written: literal(true)
});
var fileListResultPayloadSchema = object({
  entries: array(object({
    name: string2().min(1),
    kind: _enum(GUEST_FILE_ENTRY_KINDS)
  })).max(GUEST_FILE_LIST_MAX)
});
var fileStatResultPayloadSchema = object({
  kind: _enum(GUEST_FILE_STAT_KINDS),
  size: number2().int().min(0),
  mtime: number2().int().min(0)
});
var generateResultPayloadSchema = object({
  text: string2().max(GUEST_GENERATE_TEXT_MAX)
});
var generateRequestSchema = object({
  prompt: string2().trim().min(1).max(GUEST_GENERATE_PROMPT_MAX),
  system: string2().trim().min(1).max(GUEST_GENERATE_SYSTEM_MAX).optional(),
  maxOutputTokens: number2().int().min(1).max(GUEST_GENERATE_OUTPUT_TOKENS_MAX).optional()
});
var lateGenerateResultSchema = discriminatedUnion("ok", [
  object({ request: generateRequestSchema, ok: literal(true), result: generateResultPayloadSchema }),
  object({ request: generateRequestSchema, ok: literal(false), code: _enum(HOST_REQUEST_ERROR_CODES), error: string2().min(1) })
]);
var shellOutputResultPayloadSchema = object({
  output: string2(),
  cursor: number2(),
  skipped: boolean2()
});
var shellStopResultPayloadSchema = object({
  stopped: literal(true)
});
var microphoneOpenResultPayloadSchema = object({
  opened: literal(true)
});
var guestNotifyRequestSchema = object({
  title: string2().trim().min(1).max(GUEST_NOTIFY_TITLE_MAX),
  body: string2().trim().min(1).max(GUEST_NOTIFY_BODY_MAX).optional(),
  tag: string2().trim().min(1).max(GUEST_NOTIFY_TAG_MAX).optional(),
  showWhenFocused: boolean2().optional()
}).strict();
var guestNotifyResultSchema = discriminatedUnion("delivered", [
  object({ delivered: literal(true) }).strict(),
  object({ delivered: literal(false), reason: literal("extension-disabled") }).strict()
]);
var hostResultPayloadSchema = union([
  pickModelResultSchema,
  openCodePluginOptionsResultSchema,
  guestStorageResultSchema,
  guestWorkspaceSnapshotSchema,
  guestProjectIconSchema,
  ...knowledgeResults,
  workflowRunsSnapshot,
  shellOutputResultPayloadSchema,
  shellStopResultPayloadSchema,
  startSessionResultPayloadSchema,
  requestResultPayloadSchema,
  serviceBytesResultPayloadSchema,
  promptResultPayloadSchema,
  serviceStatusResultPayloadSchema,
  fileReadResultPayloadSchema,
  fileWriteResultPayloadSchema,
  fileListResultPayloadSchema,
  fileStatResultPayloadSchema,
  generateResultPayloadSchema,
  microphoneOpenResultPayloadSchema,
  guestTrackerResultSchema,
  guestNotifyResultSchema
]);
var linkTargetSchema = string2().min(1).max(1024).optional();
var readyPayloadSchema = object({
  theme: object({
    mode: _enum(["light", "dark"]),
    tokens: themeTokensSchema
  }),
  locale: string2().min(1),
  directory: string2().nullable(),
  session: sessionSnapshotSchema,
  surface: _enum(["panel", "dialog", "page", "background", "status", "file", "popover", "block"]),
  connection: guestConnectionSchema,
  settings: guestSettingsSchema,
  item: guestItemSchema.nullable(),
  block: object({ name: string2().min(1), args: record(string2(), string2()), answered: string2().nullable(), placement: literal("popover").optional() }).optional(),
  popover: object({ id: string2().min(1).max(80), data: guestPopoverDataSchema }).strict().optional(),
  features: hostFeaturesSchema.optional(),
  device: deviceContextSchema.optional(),
  statusScope: number2().int().positive().optional()
});
var hostResultSchema = object({
  ...envelope,
  type: literal("result"),
  id: string2().min(1),
  ok: boolean2(),
  error: string2().min(1).optional(),
  code: string2().min(1).optional(),
  payload: hostResultPayloadSchema.optional()
}).transform((message, ctx) => {
  if (message.ok) {
    const result = {
      channel: message.channel,
      v: message.v,
      type: "result",
      id: message.id,
      ok: true
    };
    if (message.payload)
      result.payload = message.payload;
    return result;
  }
  if (!message.error) {
    ctx.addIssue({ code: "custom", message: "Failed result needs an error string." });
    return NEVER;
  }
  return {
    channel: message.channel,
    v: message.v,
    type: "result",
    id: message.id,
    ok: false,
    error: message.error,
    code: resolveHostRequestErrorCode(message.code)
  };
});
var guestRunningShellSchema = object({
  id: string2().min(1).max(GUEST_SHELL_ID_MAX),
  sessionID: string2().min(1).max(1024),
  command: string2(),
  startedAt: number2().nonnegative(),
  background: boolean2()
}).strict();
var guestEndedShellSchema = guestRunningShellSchema.extend({
  status: _enum(GUEST_SHELL_END_STATUSES),
  exit: number2().int().optional(),
  endedAt: number2().nonnegative()
}).strict();
var guestShellsScopeSchema = discriminatedUnion("kind", [
  object({ kind: literal("session"), sessionId: string2().min(1).max(1024) }).strict(),
  object({ kind: literal("project"), projectId: string2().min(1).max(1024) }).strict(),
  object({ kind: literal("global") }).strict()
]);
var guestRunningShellsSnapshotSchema = object({
  kind: literal("shells"),
  scope: guestShellsScopeSchema,
  shells: array(guestRunningShellSchema).max(GUEST_SHELLS_MAX),
  ended: array(guestEndedShellSchema).max(GUEST_SHELLS_MAX)
}).strict();
var hostMessageSchema = union([
  object({ ...envelope, type: literal("workspace"), payload: object({ subscriptionId: string2().min(1).max(128), snapshot: guestWorkspaceSnapshotSchema }) }),
  object({
    ...envelope,
    type: literal("shells"),
    payload: object({ subscriptionId: string2().min(1).max(128), snapshot: guestRunningShellsSnapshotSchema })
  }),
  hostKnowledgeMessage,
  hostWorkflowRunsMessage,
  object({
    ...envelope,
    type: literal("ready"),
    payload: readyPayloadSchema
  }),
  object({
    ...envelope,
    type: literal("directory"),
    payload: object({
      directory: string2().nullable()
    })
  }),
  object({
    ...envelope,
    type: literal("session"),
    payload: object({
      session: sessionSnapshotSchema
    })
  }),
  object({
    ...envelope,
    type: literal("connection"),
    payload: object({
      connection: guestConnectionSchema
    })
  }),
  object({
    ...envelope,
    type: literal("settings"),
    payload: object({
      settings: guestSettingsSchema
    })
  }),
  object({
    ...envelope,
    type: literal("opencode-plugin-options"),
    payload: openCodePluginOptionsSnapshotSchema
  }),
  object({
    ...envelope,
    type: literal("session-lifecycle"),
    payload: object({
      sessionId: string2().min(1),
      phase: _enum(SESSION_LIFECYCLE_PHASES)
    })
  }),
  object({
    ...envelope,
    type: literal("item"),
    payload: object({
      item: guestItemSchema.nullable()
    })
  }),
  object({
    ...envelope,
    type: literal("service-event"),
    payload: object({ topic: string2().min(1), data: json() })
  }),
  object({
    ...envelope,
    type: literal("status-control-event"),
    payload: guestStatusControlEventSchema
  }),
  object({ ...envelope, type: literal("popover-closed"), payload: guestPopoverClosedEventSchema }),
  object({
    ...envelope,
    type: literal("resolve"),
    id: string2().min(1),
    payload: object({
      command: string2().min(1),
      args: string2()
    })
  }),
  hostResultSchema,
  object({
    ...envelope,
    type: literal("action"),
    id: string2().min(1),
    payload: guestActionItemSchema
  }),
  object({
    ...envelope,
    type: literal("file-open"),
    payload: union([
      object({
        path: string2().min(1).max(4096),
        name: string2().min(1).max(1024),
        readOnly: boolean2(),
        encoding: literal("text"),
        content: fileTextSchema
      }),
      object({
        path: string2().min(1).max(4096),
        name: string2().min(1).max(1024),
        readOnly: boolean2(),
        encoding: literal("binary"),
        bytes: fileBytesSchema
      })
    ])
  }),
  object({
    ...envelope,
    type: literal("file-snapshot"),
    id: string2().min(1),
    payload: object({ purpose: _enum(["save", "handoff"]) })
  }),
  object({
    ...envelope,
    type: literal("file-saved"),
    payload: object({ version: string2().max(GUEST_FILE_EDITOR_VERSION_MAX) })
  }),
  object({ ...envelope, type: literal("generate-late"), payload: lateGenerateResultSchema }),
  object({
    ...envelope,
    type: literal("microphone-audio"),
    payload: object({ samples: _instanceof(Float32Array).refine((samples) => samples.length <= GUEST_MICROPHONE_FRAME_MAX) })
  }),
  object({ ...envelope, type: literal("microphone-ended"), payload: object({ reason: _enum(GUEST_MICROPHONE_END_REASONS) }) })
]);
var filePathSchema = string2().min(1).max(GUEST_FILE_PATH_MAX).refine(isGuestFilePath);
var guestMessageSchema = discriminatedUnion("type", [
  object({
    ...envelope,
    type: literal("action-result"),
    id: string2().min(1),
    payload: discriminatedUnion("ok", [
      object({ ok: literal(true) }),
      object({ ok: literal(false), error: string2().trim().min(1).max(GUEST_RESOLVE_ERROR_MAX) })
    ])
  }),
  object({ ...envelope, type: literal("workspace-read"), id: string2().min(1), payload: guestWorkspaceQuerySchema }),
  object({ ...envelope, type: literal("workspace-subscribe"), id: string2().min(1), payload: object({ subscriptionId: string2().min(1).max(128), query: guestWorkspaceQuerySchema }) }),
  object({ ...envelope, type: literal("workspace-unsubscribe"), id: string2().min(1), payload: object({ subscriptionId: string2().min(1).max(128) }) }),
  object({ ...envelope, type: literal("shells-subscribe"), id: string2().min(1), payload: object({ subscriptionId: string2().min(1).max(128), scope: guestShellsScopeSchema }).strict() }),
  object({ ...envelope, type: literal("shells-unsubscribe"), id: string2().min(1), payload: object({ subscriptionId: string2().min(1).max(128) }).strict() }),
  ...guestKnowledgeMessages,
  ...guestWorkflowMessages,
  object({ ...envelope, type: literal("shell-output"), id: string2().min(1), payload: object({ shellId: string2().min(1).max(GUEST_SHELL_ID_MAX), cursor: number2().int().nonnegative().optional(), tailBytes: number2().int().positive().max(GUEST_SHELL_OUTPUT_TAIL_MAX).optional() }).strict() }),
  object({ ...envelope, type: literal("shell-stop"), id: string2().min(1), payload: object({ shellId: string2().min(1).max(GUEST_SHELL_ID_MAX) }).strict() }),
  object({ ...envelope, type: literal("storage"), id: string2().min(1), payload: guestStorageRequestSchema }),
  object({
    ...envelope,
    type: literal("status-controls"),
    id: string2().min(1),
    payload: object({ controls: guestStatusControlsSchema }).strict()
  }),
  object({
    ...envelope,
    type: literal("status-summary"),
    id: string2().min(1),
    payload: object({ summary: string2().trim().min(1).max(GUEST_STATUS_SUMMARY_MAX).nullable(), scope: number2().int().positive() }).strict()
  }),
  object({ ...envelope, type: literal("popover-open"), id: string2().min(1), payload: guestPopoverRequestSchema }),
  object({ ...envelope, type: literal("popover-close"), id: string2().min(1), payload: object({ id: string2().min(1).max(80), reason: _enum(["closed", "escape"]).optional() }).strict() }),
  object({ ...envelope, type: literal("popover-anchor"), id: string2().min(1), payload: object({ id: string2().min(1).max(80), active: boolean2() }).strict() }),
  object({ ...envelope, type: literal("open-session"), id: string2().min(1), payload: guestOpenSessionPayloadSchema }),
  object({ ...envelope, type: literal("project-icon"), id: string2().min(1), payload: object({ projectId: string2().min(1).max(1024) }) }),
  object({ ...envelope, type: literal("tracker"), id: string2().min(1), payload: guestTrackerRequestSchema }),
  object({
    ...envelope,
    type: literal("hello")
  }),
  object({
    ...envelope,
    type: literal("toast"),
    id: string2().min(1),
    payload: object({
      kind: _enum(["info", "success", "error"]),
      message: string2().trim().min(1).max(GUEST_TOAST_MAX),
      copy: union([boolean2(), object({ text: string2().min(1).max(GUEST_CLIPBOARD_TEXT_MAX) })]).optional(),
      dismiss: boolean2().optional(),
      persistent: boolean2().optional()
    })
  }),
  object({
    ...envelope,
    type: literal("open-url"),
    id: string2().min(1),
    payload: object({
      url: string2().trim().min(1).max(GUEST_ATTACH_URL_MAX)
    })
  }),
  object({
    ...envelope,
    type: literal("block-answer"),
    id: string2().min(1),
    payload: object({ text: string2().trim().min(1).max(GUEST_BLOCK_ANSWER_MAX) })
  }),
  object({
    ...envelope,
    type: literal("open-surface"),
    id: string2().min(1),
    payload: guestOpenSurfacePayloadSchema(guestItemSchema)
  }),
  object({
    ...envelope,
    type: literal("clipboard-write"),
    id: string2().min(1),
    payload: object({
      text: string2().min(1).max(GUEST_CLIPBOARD_TEXT_MAX)
    })
  }),
  object({
    ...envelope,
    type: literal("compose"),
    id: string2().min(1),
    payload: object({
      text: string2().trim().min(1).max(GUEST_COMPOSE_TEXT_MAX),
      mode: _enum(["replace", "append"]).optional()
    })
  }),
  object({
    ...envelope,
    type: literal("attach"),
    id: string2().min(1),
    payload: attachPayloadSchema
  }),
  object({
    ...envelope,
    type: literal("start-session"),
    id: string2().min(1),
    payload: attachPayloadSchema.extend({
      worktree: guestSessionWorktreeSchema.optional(),
      projectId: string2().trim().min(1).max(1024).optional(),
      navigation: _enum(["preserve", "open"]).optional()
    })
  }),
  object({
    ...envelope,
    type: literal("prompt"),
    id: string2().min(1),
    payload: object({
      text: string2().trim().min(1).max(GUEST_COMPOSE_TEXT_MAX),
      send: boolean2().optional()
    })
  }),
  object({
    ...envelope,
    type: literal("session-link"),
    id: string2().min(1),
    payload: attachPayloadSchema.extend({ sessionId: linkTargetSchema })
  }),
  object({ ...envelope, type: literal("session-unlink"), id: string2().min(1), payload: object({ url: string2().trim().min(1).max(GUEST_ATTACH_URL_MAX), sessionId: linkTargetSchema }) }),
  object({
    ...envelope,
    type: literal("close"),
    id: string2().min(1)
  }),
  object({
    ...envelope,
    type: literal("oauth-start"),
    id: string2().min(1)
  }),
  object({
    ...envelope,
    type: literal("oauth-disconnect"),
    id: string2().min(1)
  }),
  object({
    ...envelope,
    type: literal("request"),
    id: string2().min(1),
    payload: object({
      method: _enum(["GET", "POST", "PUT", "PATCH", "DELETE"]),
      path: string2().trim().min(1).max(GUEST_REQUEST_PATH_MAX).refine(isGuestRequestPath),
      query: record(string2().min(1).max(128), string2().max(2000)).optional(),
      body: string2().max(GUEST_REQUEST_BODY_MAX).optional()
    })
  }),
  object({
    ...envelope,
    type: literal("service-request"),
    id: string2().min(1),
    payload: serviceRequestPayloadSchema
  }),
  object({
    ...envelope,
    type: literal("service-status"),
    id: string2().min(1)
  }),
  object({
    ...envelope,
    type: literal("file-read"),
    id: string2().min(1),
    payload: object({ path: filePathSchema })
  }),
  object({
    ...envelope,
    type: literal("file-write"),
    id: string2().min(1),
    payload: object({
      path: filePathSchema,
      content: string2().max(GUEST_FILE_CONTENT_MAX)
    })
  }),
  object({
    ...envelope,
    type: literal("file-list"),
    id: string2().min(1),
    payload: object({ path: filePathSchema })
  }),
  object({
    ...envelope,
    type: literal("file-stat"),
    id: string2().min(1),
    payload: object({ path: filePathSchema })
  }),
  object({
    ...envelope,
    type: literal("generate"),
    id: string2().min(1),
    payload: generateRequestSchema
  }),
  object({
    ...envelope,
    type: literal("badge"),
    id: string2().min(1),
    payload: object({
      count: number2().int().min(0).max(GUEST_BADGE_MAX).nullable()
    })
  }),
  object({
    ...envelope,
    type: literal("open-commit"),
    id: string2().min(1),
    payload: object({
      sha: string2().regex(GUEST_COMMIT_SHA)
    })
  }),
  object({
    ...envelope,
    type: literal("open-walkthrough"),
    id: string2().min(1),
    payload: object({
      base: string2().trim().min(1).max(GUEST_WALKTHROUGH_BASE_MAX)
    })
  }),
  object({
    ...envelope,
    type: literal("resize"),
    id: string2().min(1),
    payload: object({
      height: number2().int().min(0).max(GUEST_FRAME_HEIGHT_MAX)
    })
  }),
  object({
    ...envelope,
    type: literal("resolve-result"),
    id: string2().min(1),
    payload: union([
      object({ item: attachPayloadSchema.nullable() }),
      object({ error: string2().trim().min(1).max(GUEST_RESOLVE_ERROR_MAX) })
    ])
  }),
  object({
    ...envelope,
    type: literal("file-snapshot-result"),
    id: string2().min(1),
    payload: union([
      object({
        snapshot: union([
          object({ content: fileTextSchema, version: string2().max(GUEST_FILE_EDITOR_VERSION_MAX) }),
          object({ bytes: fileBytesSchema, version: string2().max(GUEST_FILE_EDITOR_VERSION_MAX) })
        ])
      }),
      object({ error: string2().trim().min(1).max(GUEST_RESOLVE_ERROR_MAX) })
    ])
  }),
  object({
    ...envelope,
    type: literal("file-change"),
    payload: object({ dirty: boolean2(), edited: boolean2() })
  }),
  object({ ...envelope, type: literal("file-save") }),
  object({ ...envelope, type: literal("file-unsupported") }),
  object({
    ...envelope,
    type: literal("page-dirty"),
    payload: object({
      dirty: boolean2(),
      reason: string2().trim().min(1).max(GUEST_PAGE_DIRTY_REASON_MAX).optional()
    }).strict()
  }),
  object({ ...envelope, type: literal("generate-late-listen") }),
  object({
    ...envelope,
    type: literal("microphone-open"),
    id: string2().min(1),
    payload: object({ sampleRate: number2().int().min(GUEST_MICROPHONE_SAMPLE_RATE_MIN).max(GUEST_MICROPHONE_SAMPLE_RATE_MAX) }).strict()
  }),
  object({ ...envelope, type: literal("microphone-close"), id: string2().min(1) }),
  object({ ...envelope, type: literal("pick-model"), id: string2().min(1), payload: pickModelRequestSchema }),
  object({ ...envelope, type: literal("notify"), id: string2().min(1), payload: guestNotifyRequestSchema }),
  object({ ...envelope, type: literal("opencode-plugin-options-get"), id: string2().min(1) }),
  object({ ...envelope, type: literal("opencode-plugin-options-set"), id: string2().min(1), payload: openCodePluginOptionsSetPayloadSchema })
]);
var guestTrackerEnvelopeSchema = object({
  ...envelope,
  type: literal("tracker"),
  id: string2().min(1)
});
// node_modules/@openchamber/sdk/dist/source-control-reviews.js
var SOURCE_CONTROL_REVIEW_STATES = [
  "approved",
  "changes_requested",
  "commented",
  "pending",
  "dismissed"
];

// node_modules/@openchamber/sdk/dist/service-provider-schemas.js
var browserProviderResultSchema = union([
  object({ ok: literal(true), data: object({}).passthrough() }),
  object({ ok: literal(false), error: string2().min(1).max(2000) })
]);
var sessionEventResultSchema = union([
  object({ ok: literal(true) }).strict(),
  object({ ok: literal(false), error: string2().min(1).max(SESSION_EVENT_ERROR_MAX) }).strict()
]);
var browserControlActionSchema = _enum(BROWSER_CONTROL_ACTIONS);
var text = string2().min(1).max(1024);
var optionalText = string2().max(1024).optional();
var positiveInteger = number2().int().positive().max(Number.MAX_SAFE_INTEGER);
var stringUserId = string2().min(1).max(256);
var forgeUserIdSchema = union([positiveInteger, stringUserId]);
var nonNegativeInteger = number2().int().nonnegative().max(Number.MAX_SAFE_INTEGER);
var commitSha = string2().regex(/^[0-9a-fA-F]{40}$/).transform((sha) => sha.toLowerCase());
var projectRef = object({ id: text, owner: text, name: text }).strict();
var errorSchema = object({
  message: string2().min(1).max(SOURCE_CONTROL_PROVIDER_ERROR_MESSAGE_MAX),
  status: number2().int().min(400).max(599).optional(),
  code: string2().regex(/^[A-Z_]{1,64}$/).optional()
}).strict();
var envelopeSchema = union([
  object({ ok: literal(true), data: json() }).strict(),
  object({ ok: literal(false), error: errorSchema }).strict()
]);
var forgeUserSchema = object({
  id: forgeUserIdSchema,
  login: string2().min(1).max(256),
  name: optionalText,
  email: optionalText,
  avatarUrl: string2().max(2048).optional()
});
var verifySchema = object({ user: forgeUserSchema });
var probeSchema = object({
  supported: boolean2(),
  version: string2().max(128).optional(),
  message: string2().max(SOURCE_CONTROL_PROVIDER_ERROR_MESSAGE_MAX).optional()
});
var changeRequestHeadSchema = object({
  project: projectRef,
  headSha: commitSha,
  headBranch: text,
  headOwner: text
});
var changeRequestSourceSchema = object({
  sourceProject: projectRef,
  targetProject: projectRef,
  classification: _enum(["same-repository", "contributor-fork"]),
  headSha: commitSha,
  headRef: string2().regex(/^refs\/heads\/\S+$/).max(1024),
  endpoint: string2().min(1).max(2048)
});
var mutationTargetSchema = object({
  repositoryId: text,
  bindingRevision: nonNegativeInteger,
  primaryRemote: text,
  project: projectRef,
  number: positiveInteger.optional(),
  head: text.optional(),
  base: text.optional(),
  headSha: text.optional()
}).strict();
var jsonObject = record(string2(), json());
var mutationResolutionSchema = object({
  providerTarget: jsonObject.refine((target) => JSON.stringify(target).length <= SOURCE_CONTROL_PROVIDER_TARGET_MAX, { message: `providerTarget is at most ${SOURCE_CONTROL_PROVIDER_TARGET_MAX} characters of JSON` }),
  target: mutationTargetSchema
}).strict();
var mutationResultSchema = object({
  project: projectRef.optional(),
  number: positiveInteger.optional(),
  head: text.optional(),
  base: text.optional(),
  headSha: text.optional(),
  state: text.optional(),
  merged: boolean2().optional(),
  outcome: _enum(["queued", "merging"]).optional(),
  stacked: boolean2().optional(),
  ready: boolean2().optional(),
  draft: boolean2().optional(),
  commented: boolean2().optional(),
  failureStatus: number2().int().min(400).max(599).optional(),
  failureCode: text.optional()
}).strict();
var reconcileSchema = object({
  state: _enum(["succeeded", "failed", "outcome-unknown"]),
  result: mutationResultSchema.optional()
}).strict();
var LIVE_SUMMARIES_MAX = 50;
var liveChangeRequestSummarySchema = object({
  owner: text,
  repo: text,
  number: positiveInteger,
  state: _enum(["open", "closed", "merged"]),
  draft: boolean2(),
  title: string2().max(4096),
  mergeable: boolean2().nullable(),
  mergeableState: string2().max(64).nullable(),
  checks: object({ state: string2().max(64) }).passthrough().nullable(),
  headSha: string2().max(128).optional(),
  base: string2().max(1024).optional()
});
var liveIssueSummarySchema = object({
  owner: text,
  repo: text,
  number: positiveInteger,
  title: string2().max(4096),
  state: _enum(["open", "completed", "not_planned", "duplicate"])
});
var liveSummariesSchema = object({
  summaries: array(liveChangeRequestSummarySchema).max(LIVE_SUMMARIES_MAX),
  issueSummaries: array(liveIssueSummarySchema).max(LIVE_SUMMARIES_MAX)
});
var reviewPersonSchema = object({
  login: string2().min(1).max(256),
  avatarUrl: string2().max(2048).optional()
});
var reviewPath = string2().min(1).max(4096);
var reviewDraftCommentSchema = object({
  id: text,
  path: reviewPath,
  side: _enum(["old", "new"]),
  line: number2().int().positive().nullable(),
  startLine: number2().int().positive().nullable(),
  body: string2().max(1e6),
  author: reviewPersonSchema.nullable()
}).strict();
var reviewThreadCommentSchema = object({
  id: text,
  body: string2().max(1e6),
  createdAt: string2().max(64),
  url: string2().max(2048),
  author: reviewPersonSchema.nullable()
}).strict();
var reviewThreadSchema = object({
  id: text,
  path: reviewPath,
  side: _enum(["old", "new"]),
  line: number2().int().positive().nullable(),
  startLine: number2().int().positive().nullable(),
  resolved: boolean2(),
  outdated: boolean2().optional(),
  canReply: boolean2(),
  canResolve: boolean2(),
  comments: array(reviewThreadCommentSchema).max(1000)
}).strict();
var reviewStateSchema = object({
  connected: literal(true),
  viewerIsAuthor: boolean2(),
  headSha: commitSha,
  draft: object({
    id: text,
    body: string2().max(1e6),
    comments: array(reviewDraftCommentSchema).max(1000)
  }).strict().nullable(),
  threads: array(reviewThreadSchema).max(1000),
  truncated: boolean2()
}).strict();
var identitySchema = object({ provider: text, instance: text }).passthrough();
var projectSchema = object({ provider: text, instance: text, id: text, owner: text, name: text, url: text }).passthrough();
var reviewerStateSchema = object({
  user: object({ id: stringUserId, username: string2().min(1).max(256), avatarUrl: string2().max(2048).optional() }).passthrough(),
  state: _enum(["pending", "approved", "changes_requested", "commented", "dismissed"])
}).passthrough();
var referenceAuthorSchema = object({
  login: string2().min(1).max(256),
  avatarUrl: string2().max(2048).optional()
}).passthrough();
var referenceLinkSchema = object({
  kind: _enum(["issue", "pull"]),
  number: positiveInteger,
  url: httpUrlSchema,
  createdAt: string2().max(64).nullable(),
  title: string2().max(4096).optional(),
  repo: string2().min(1).max(1024).optional(),
  author: referenceAuthorSchema.optional()
}).passthrough();
var withValidReferences = ({ references, ...rest }) => {
  const links = Array.isArray(references) ? references.flatMap((entry) => {
    const parsed = referenceLinkSchema.safeParse(entry);
    return parsed.success ? [parsed.data] : [];
  }) : [];
  return links.length > 0 ? { ...rest, references: links } : rest;
};
var referencesCarrierSchema = jsonObject.refine((value) => JSON.stringify(value).length <= SOURCE_CONTROL_PROVIDER_RESPONSE_MAX, { message: "answer is larger than the response cap" }).transform(withValidReferences);
var STACK_LAYERS_MAX = 50;
var changeRequestStackSchema = object({
  number: positiveInteger.nullable(),
  base: text,
  layers: array(object({
    number: positiveInteger,
    title: string2().max(4096),
    url: text,
    state: _enum(["open", "closed", "merged"]),
    draft: boolean2(),
    head: text
  }).passthrough()).max(STACK_LAYERS_MAX)
}).passthrough();
var localRevisionSchema = object({
  sha: commitSha,
  changeId: string2().min(1).max(128).nullable(),
  uploadedAs: positiveInteger.nullable()
}).strict();
var changeRequestStatusSchema = object({
  identity: identitySchema,
  fetchedAt: number2().optional(),
  project: projectSchema.nullable(),
  branch: string2().min(1).max(1024),
  changeRequest: object({
    provider: text,
    instance: text,
    id: text,
    number: positiveInteger,
    project: projectSchema,
    title: string2().max(4096),
    url: text,
    state: _enum(["open", "closed", "merged"]),
    draft: boolean2(),
    base: text,
    head: text
  }).passthrough().nullable(),
  ci: object({ summary: object({ state: string2().max(64) }).passthrough() }).passthrough().nullable().optional(),
  canMerge: boolean2().optional(),
  defaultBranch: string2().max(1024).nullable().optional(),
  resolvedRemoteName: string2().max(1024).nullable().optional(),
  localRevision: localRevisionSchema.optional(),
  stack: changeRequestStackSchema.nullable().optional()
}).strict();
var passThroughSchema = union([jsonObject, array(json())]).refine((value) => JSON.stringify(value).length <= SOURCE_CONTROL_PROVIDER_RESPONSE_MAX, { message: "answer is larger than the response cap" });
var SOURCE_CONTROL_REVIEW_LIST_MAX = 1000;
var changeRequestReviewSchema = object({
  id: string2().min(1).max(256),
  state: _enum(SOURCE_CONTROL_REVIEW_STATES),
  author: object({
    login: string2().min(1).max(256),
    avatarUrl: string2().max(2048).optional()
  }).passthrough().nullable().optional(),
  submittedAt: string2().max(64).nullable().optional()
}).passthrough();
var changeRequestContextSchema = object({
  reviewerStates: unknown().optional(),
  reviews: unknown().optional()
}).passthrough().transform(({ reviewerStates, reviews, ...rest }) => {
  const states = Array.isArray(reviewerStates) ? reviewerStates.flatMap((entry) => {
    const parsed = reviewerStateSchema.safeParse(entry);
    return parsed.success ? [parsed.data] : [];
  }) : [];
  const parsedReviews = !Array.isArray(reviews) || reviews.length > SOURCE_CONTROL_REVIEW_LIST_MAX ? undefined : reviews.flatMap((entry) => {
    const parsed = changeRequestReviewSchema.safeParse(entry);
    return parsed.success ? [parsed.data] : [];
  });
  const context = withValidReferences(rest);
  const withStates = states.length > 0 ? { ...context, reviewerStates: states } : context;
  if (parsedReviews === undefined)
    return withStates;
  if (parsedReviews.length > 0)
    return { ...withStates, reviews: parsedReviews };
  return Array.isArray(reviews) && reviews.length === 0 ? { ...withStates, reviews: [] } : withStates;
}).refine((value) => JSON.stringify(value).length <= SOURCE_CONTROL_PROVIDER_RESPONSE_MAX, { message: "answer is larger than the response cap" });
var dataSchemas = {
  "auth.verify": verifySchema,
  "auth.probe": probeSchema,
  "auth.status": object({ user: forgeUserSchema.nullable() }),
  changeRequestStatus: changeRequestStatusSchema,
  listChangeRequests: passThroughSchema,
  changeRequestContext: changeRequestContextSchema,
  listIssues: passThroughSchema,
  getIssue: referencesCarrierSchema,
  issueComments: passThroughSchema,
  projectUpstream: passThroughSchema,
  projectBranches: passThroughSchema,
  listLabels: passThroughSchema,
  listReviewerCandidates: passThroughSchema,
  readChangeRequestPatch: passThroughSchema,
  readChangeRequestFile: passThroughSchema,
  liveSummaries: liveSummariesSchema,
  readChangeRequestHead: changeRequestHeadSchema,
  resolveChangeRequestSource: changeRequestSourceSchema,
  reviewState: reviewStateSchema,
  "mutation.resolveTarget": mutationResolutionSchema,
  "mutation.perform": mutationResultSchema,
  "mutation.reconcile": reconcileSchema
};
var outboundRequestSchema = object({
  method: _enum(SOURCE_CONTROL_OUTBOUND_METHODS),
  path: string2().min(1).max(2048).regex(/^\/(?!\/)/),
  query: record(string2().max(256), string2().max(2048)).optional(),
  headers: partialRecord(_enum(SOURCE_CONTROL_OUTBOUND_REQUEST_HEADERS), string2().max(1024)).optional(),
  body: string2().max(SOURCE_CONTROL_OUTBOUND_BODY_MAX).optional()
}).strict();
var sourceControlProviderMethodSchema = _enum(SOURCE_CONTROL_PROVIDER_METHODS);
var notificationsAccountSchema = object({
  account: object({
    id: string2().min(1).max(256),
    login: string2().min(1).max(256),
    name: optionalText
  })
});
var notificationsNotifySchema = object({ delivered: literal(true) }).strict();
var notificationsProviderMethodSchema = _enum(NOTIFICATIONS_PROVIDER_METHODS);
var trackerText2 = string2().min(1).max(1024);
var trackerTitle = string2().max(4096);
var trackerCategory2 = _enum(["triage", "backlog", "todo", "in-progress", "done", "canceled"]);
var trackerPriority2 = _enum(["none", "urgent", "high", "medium", "low"]);
var trackerPerson2 = object({ name: string2().max(256).nullable(), avatarUrl: string2().max(2048).nullable() }).strict();
var trackerContainerRef = object({ id: trackerText2, key: string2().max(64).nullable(), name: string2().min(1).max(256) }).strict();
var trackerContainer2 = trackerContainerRef.extend({
  kind: _enum(["project", "board", "sprint"]).optional(),
  parent: trackerContainerRef.nullable().optional()
}).strict();
var trackerState2 = object({ id: trackerText2.nullable(), name: string2().max(256), category: trackerCategory2.nullable() }).strict();
var trackerItemFields = {
  id: trackerText2,
  identifier: string2().min(1).max(128),
  title: trackerTitle,
  url: httpUrlSchema,
  state: trackerState2.nullable(),
  priority: trackerPriority2.nullable().optional(),
  labels: array(object({ id: trackerText2, name: string2().min(1).max(256), color: string2().max(32).nullable() }).strict()).max(TRACKER_PROVIDER_LIST_MAX).optional(),
  fields: array(object({
    id: string2().trim().min(1).max(1024),
    label: string2().trim().min(1).max(TRACKER_PROVIDER_FIELD_LABEL_MAX),
    value: string2().trim().min(1).max(TRACKER_PROVIDER_FIELD_VALUE_MAX)
  }).strict()).max(TRACKER_PROVIDER_FIELDS_MAX).refine((fields) => new Set(fields.map((field) => field.id)).size === fields.length, "Field ids must be unique").optional(),
  assignee: trackerPerson2.nullable().optional(),
  container: trackerContainer2.nullable().optional(),
  progress: object({ total: number2().int().nonnegative(), done: number2().int().nonnegative(), more: boolean2() }).strict().nullable().optional(),
  updatedAt: string2().max(64).nullable().optional()
};
var trackerRelatedItemSchema = object({ ...trackerItemFields, parent: _null3().optional() }).strict();
var trackerItemSummarySchema = object({ ...trackerItemFields, parent: trackerRelatedItemSchema.nullable().optional() }).strict();
var trackerCommentSchema = object({
  id: trackerText2,
  body: string2().max(65536),
  createdAt: string2().max(64).nullable(),
  author: trackerPerson2.nullable()
}).strict();
var trackerItemSchema = trackerItemSummarySchema.extend({
  description: string2().max(262144).nullable().optional(),
  comments: array(trackerCommentSchema).max(TRACKER_PROVIDER_LIST_MAX).optional(),
  children: array(trackerRelatedItemSchema).max(TRACKER_PROVIDER_LIST_MAX).optional(),
  childrenMore: boolean2().optional()
}).strict();
var trackerUserSchema = object({
  id: string2().min(1).max(256),
  login: string2().min(1).max(256).nullable(),
  name: optionalText,
  avatarUrl: string2().max(2048).optional()
}).strict();
var trackerAccountSchema = object({ account: trackerUserSchema }).strict();
var trackerStatusSchema = object({
  account: trackerUserSchema.nullable(),
  instance: string2().min(1).max(2048).optional()
}).strict();
var trackerListSchema = object({
  items: array(trackerItemSummarySchema).max(TRACKER_PROVIDER_LIST_MAX),
  cursor: string2().min(1).max(2048).nullable(),
  hasMore: boolean2()
}).strict();
var trackerItemDataSchema = object({ item: trackerItemSchema.nullable() }).strict();
var trackerStatesSchema = object({
  states: array(object({ id: trackerText2, name: string2().min(1).max(256), category: trackerCategory2.nullable(), position: number2() }).strict()).max(TRACKER_PROVIDER_LIST_MAX * 2)
}).strict();
var trackerLiveSummariesSchema = object({
  items: array(object({
    identifier: string2().min(1).max(128),
    title: trackerTitle,
    state: object({ name: string2().max(256), category: trackerCategory2 }).strict()
  }).strict()).max(TRACKER_PROVIDER_LIVE_SUMMARIES_MAX)
}).strict();
var trackerContainersSchema = object({ containers: array(trackerContainer2).max(TRACKER_PROVIDER_CONTAINERS_MAX) }).strict();
var trackerSavedFilterSchema = object({ id: trackerText2, name: string2().min(1).max(256) }).strict();
var trackerSavedFiltersSchema = object({ filters: array(trackerSavedFilterSchema).max(TRACKER_PROVIDER_SAVED_FILTERS_MAX) }).strict();
var trackerCommentDataSchema = object({ comment: object({ id: trackerText2 }).strict().nullable() }).strict();
var trackerHealthSchema = discriminatedUnion("state", [
  object({ state: literal("ok") }).strict(),
  object({ state: literal("needs-attention"), reason: string2().trim().min(1).max(TRACKER_PROVIDER_HEALTH_REASON_MAX) }).strict()
]);
var trackerEnvelopeSchema = union([
  object({ ok: literal(true), data: json(), health: trackerHealthSchema.optional() }).strict(),
  object({ ok: literal(false), error: errorSchema }).strict()
]);
var trackerProviderMethodSchema = _enum(TRACKER_PROVIDER_METHODS);
var QUOTA_RESERVED_NAMES = new Set(["__proto__", "constructor", "prototype"]);
var quotaName = string2().min(1).max(QUOTA_PROVIDER_NAME_MAX).refine((name) => !QUOTA_RESERVED_NAMES.has(name), { message: "reserved name" });
var quotaLabel = string2().max(QUOTA_PROVIDER_LABEL_MAX);
var quotaAmount = number2().finite().nonnegative();
var quotaWindowSchema = object({
  usedPercent: quotaAmount.nullable(),
  windowSeconds: number2().int().positive().max(Number.MAX_SAFE_INTEGER).nullable().optional(),
  resetAt: number2().int().nonnegative().max(Number.MAX_SAFE_INTEGER).nullable().optional(),
  valueLabel: quotaLabel.nullable().optional(),
  value: discriminatedUnion("kind", [
    object({ kind: literal("requests"), count: quotaAmount }).strict(),
    object({ kind: literal("spend"), spent: quotaAmount, limit: number2().finite().positive().nullable() }).strict()
  ]).optional(),
  creditsUsed: quotaAmount.optional()
}).strict();
var quotaWindowsSchema = record(quotaName, quotaWindowSchema).refine((windows) => Object.keys(windows).length <= QUOTA_PROVIDER_WINDOWS_MAX, { message: `at most ${QUOTA_PROVIDER_WINDOWS_MAX} windows` });
var quotaUsageSchema = object({
  windows: quotaWindowsSchema,
  models: record(quotaName, object({ windows: quotaWindowsSchema }).strict()).refine((models) => Object.keys(models).length <= QUOTA_PROVIDER_MODELS_MAX, { message: `at most ${QUOTA_PROVIDER_MODELS_MAX} models` }).optional()
}).strict();
var quotaUsageDataSchema = object({
  ok: boolean2(),
  configured: boolean2(),
  error: string2().min(1).max(QUOTA_PROVIDER_ERROR_MESSAGE_MAX).optional(),
  planLabel: quotaLabel.nullable().optional(),
  usage: quotaUsageSchema.nullable()
}).strict();
var quotaProviderMethodSchema = _enum(QUOTA_PROVIDER_METHODS);
// node_modules/@openchamber/sdk/dist/waits-schemas.js
var stateSchema = custom((value) => value !== undefined && JSON.stringify(value).length <= WAIT_STATE_MAX);
var waitStartResultSchema = union([
  object({ ok: literal(true), state: stateSchema.optional(), label: string2().trim().min(1).max(WAIT_LABEL_MAX).optional() }).strict(),
  object({ ok: literal(false), error: string2().min(1).max(WAIT_ERROR_MAX) }).strict()
]);
var waitCheckResultSchema = object({ results: array(json()) }).strict();
var waitCheckOutcomeSchema = union([
  object({ id: string2().min(1), fired: literal(false), state: stateSchema.optional(), label: string2().trim().min(1).max(WAIT_LABEL_MAX).optional() }).strict(),
  object({ id: string2().min(1), fired: literal(true), summary: string2().trim().min(1).max(WAIT_SUMMARY_MAX) }).strict(),
  object({ id: string2().min(1), complete: literal(true) }).strict()
]);
// node_modules/@openchamber/sdk/dist/service-surface-schemas.js
var modifiersSchema = object({ alt: boolean2(), ctrl: boolean2(), meta: boolean2(), shift: boolean2() });
var finite2 = number2().finite();
var surfaceInputEventSchema = discriminatedUnion("type", [
  object({
    type: literal("pointer"),
    action: _enum(["down", "up", "move"]),
    x: finite2,
    y: finite2,
    button: number2().int().min(-1).max(4),
    buttons: number2().int().min(0).max(31),
    modifiers: modifiersSchema
  }),
  object({ type: literal("wheel"), x: finite2, y: finite2, deltaX: finite2, deltaY: finite2, modifiers: modifiersSchema }),
  object({
    type: literal("key"),
    action: _enum(["down", "up"]),
    key: string2().min(1).max(64),
    code: string2().max(64),
    keyCode: number2().int().min(0).max(255).optional(),
    modifiers: modifiersSchema
  }),
  object({ type: literal("text"), text: string2().min(1).max(SURFACE_TEXT_MAX) })
]);
var dimension = number2().int().min(1).max(SURFACE_DIMENSION_MAX);
var surfaceViewerMessageSchema = discriminatedUnion("type", [
  object({ type: literal("ack"), seq: number2().int().min(0) }),
  object({ type: literal("input"), events: array(surfaceInputEventSchema).min(1).max(SURFACE_INPUT_BATCH_MAX) }),
  object({ type: literal("release") }),
  object({ type: literal("resize"), width: dimension, height: dimension }),
  object({ type: literal("clipboard-read"), id: string2().min(1).max(64) })
]);
var surfaceControllerSchema = _enum(SURFACE_CONTROLLERS);
var surfaceHostMessageSchema = discriminatedUnion("type", [
  object({ type: literal("hello"), viewerId: string2().min(1) }),
  object({
    type: literal("frame"),
    seq: number2().int().min(0),
    width: dimension,
    height: dimension,
    mime: _enum(SURFACE_FRAME_MIMES),
    bytes: number2().int().min(1),
    title: string2().max(SURFACE_TITLE_MAX).optional(),
    agentActive: boolean2()
  }),
  object({ type: literal("control"), controller: surfaceControllerSchema, mine: boolean2() }),
  object({ type: literal("resized"), width: dimension, height: dimension }),
  object({ type: literal("clipboard"), id: string2().min(1).max(64), text: string2().max(SURFACE_TEXT_MAX) }),
  object({ type: literal("error"), code: string2().min(1).max(64), message: string2().min(1).max(500) }),
  object({ type: literal("ended"), reason: _enum(["service-stopped", "extension-unavailable", "host-shutdown"]) })
]);
var surfaceResizeAnswerSchema = object({ width: dimension, height: dimension });
var surfaceClipboardAnswerSchema = object({ text: string2().max(SURFACE_TEXT_MAX) });
// src/shared/live-registry.ts
import { chmodSync, existsSync, mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from "node:fs";
import os from "node:os";
import path from "node:path";
function defaultLiveRegistryDir(homeDir = os.homedir()) {
  return path.join(homeDir, ".acpx", "openchamber-live");
}
function isProcessAlive(pid) {
  if (!Number.isInteger(pid) || pid <= 0)
    return false;
  try {
    process.kill(pid, 0);
    return true;
  } catch (err) {
    const code = err?.code;
    return code === "EPERM";
  }
}
function isValidRegistration(raw) {
  if (!raw || typeof raw !== "object" || Array.isArray(raw))
    return false;
  const candidate = raw;
  return typeof candidate.instanceId === "string" && candidate.instanceId.length > 0 && typeof candidate.pid === "number" && Number.isInteger(candidate.pid) && candidate.pid > 0 && typeof candidate.cwd === "string" && candidate.cwd.length > 0 && typeof candidate.port === "number" && candidate.port > 0 && candidate.port <= 65535 && typeof candidate.token === "string" && candidate.token.length > 0 && typeof candidate.startedAt === "number";
}
function listLiveRegistrations(dir = defaultLiveRegistryDir()) {
  if (!existsSync(dir))
    return [];
  let entries = [];
  try {
    entries = readdirSync(dir);
  } catch {
    return [];
  }
  const activeByOwner = new Map;
  for (const name of entries) {
    if (!name.endsWith(".json"))
      continue;
    const filePath = path.join(dir, name);
    try {
      const parsed = JSON.parse(readFileSync(filePath, "utf8"));
      if (!isValidRegistration(parsed) || !isProcessAlive(parsed.pid)) {
        try {
          unlinkSync(filePath);
        } catch {}
        continue;
      }
      const ownerKey = `${parsed.pid}\x00${path.resolve(parsed.cwd).toLowerCase()}`;
      const existing = activeByOwner.get(ownerKey);
      if (existing) {
        if (parsed.startedAt >= existing.reg.startedAt) {
          try {
            unlinkSync(existing.filePath);
          } catch {}
          activeByOwner.set(ownerKey, { reg: parsed, filePath });
        } else {
          try {
            unlinkSync(filePath);
          } catch {}
        }
      } else {
        activeByOwner.set(ownerKey, { reg: parsed, filePath });
      }
    } catch {
      try {
        unlinkSync(filePath);
      } catch {}
    }
  }
  return [...activeByOwner.values()].map((item) => item.reg);
}
async function fetchPluginStatus(registration, timeoutMs = 800) {
  const ctrl = new AbortController;
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`http://127.0.0.1:${registration.port}/status`, {
      headers: { authorization: `Bearer ${registration.token}` },
      signal: ctrl.signal
    });
    if (!res.ok)
      return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}
async function fetchAllLivePluginStatuses(dir = defaultLiveRegistryDir(), timeoutMs = 800) {
  const regs = listLiveRegistrations(dir);
  const settled = await Promise.all(regs.map(async (registration) => {
    const status = await fetchPluginStatus(registration, timeoutMs);
    return status ? { registration, status } : null;
  }));
  return settled.filter((entry) => entry !== null);
}
async function sendPluginSessionAction(registration, action, body, timeoutMs = 5000) {
  const ctrl = new AbortController;
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  try {
    const res = await fetch(`http://127.0.0.1:${registration.port}/${action}`, {
      method: "POST",
      headers: {
        "content-type": "application/json",
        authorization: `Bearer ${registration.token}`
      },
      body: JSON.stringify(body),
      signal: ctrl.signal
    });
    const payload = await res.json().catch(() => ({}));
    if (!res.ok || payload.ok === false) {
      return { ok: false, error: payload.error ?? `Plugin returned HTTP ${res.status}` };
    }
    return { ok: true };
  } catch (err) {
    return { ok: false, error: err instanceof Error ? err.message : String(err) };
  } finally {
    clearTimeout(timer);
  }
}
async function fetchPluginEvents(registration, query, timeoutMs = 2000) {
  const ctrl = new AbortController;
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  const params = new URLSearchParams({
    agent: query.agent,
    sessionKey: query.sessionKey,
    cwd: query.cwd,
    cursor: String(query.cursor ?? 0)
  });
  try {
    const res = await fetch(`http://127.0.0.1:${registration.port}/events?${params.toString()}`, {
      headers: { authorization: `Bearer ${registration.token}` },
      signal: ctrl.signal
    });
    if (!res.ok)
      return null;
    return await res.json();
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
  }
}

// src/shared/session-store-view.ts
import { existsSync as existsSync3, readdirSync as readdirSync2, readFileSync as readFileSync3, renameSync, statSync as statSync2, writeFileSync as writeFileSync2 } from "node:fs";
import os3 from "node:os";
import path3 from "node:path";

// src/shared/targets.ts
import { constants as fsConstants } from "node:fs";
import { accessSync, existsSync as existsSync2, readFileSync as readFileSync2, statSync } from "node:fs";
import os2 from "node:os";
import path2 from "node:path";
import { createHash } from "node:crypto";

// node_modules/acpx/dist/agent-registry-a37d3da6.js
var ACP_ADAPTER_PACKAGE_RANGES = {
  pi: "^0.0.36",
  codex: "^2.16.0",
  claude: "^0.100.0",
  mux: "^0.32.5"
};
var AGENT_DEFINITIONS = {
  pi: {
    name: "Pi",
    argv: [
      "npx",
      `--package=pi-acp@${ACP_ADAPTER_PACKAGE_RANGES.pi}`,
      "--",
      "pi-acp"
    ],
    installedArgv: ["pi-acp"],
    requiredCommands: ["pi"],
    package: {
      packageName: "pi-acp",
      packageRange: ACP_ADAPTER_PACKAGE_RANGES.pi,
      preferredBinName: "pi-acp"
    }
  },
  openclaw: {
    name: "OpenClaw",
    argv: ["openclaw", "acp"]
  },
  codex: {
    name: "Codex",
    argv: [
      "npx",
      "-y",
      `--package=@agentclientprotocol/codex-acp@${ACP_ADAPTER_PACKAGE_RANGES.codex}`,
      "--",
      "codex-acp"
    ],
    installedArgv: ["codex-acp"],
    package: {
      packageName: "@agentclientprotocol/codex-acp",
      packageRange: ACP_ADAPTER_PACKAGE_RANGES.codex,
      preferredBinName: "codex-acp",
      legacyFallbackCommands: [
        `npx -y @agentclientprotocol/codex-acp@${ACP_ADAPTER_PACKAGE_RANGES.codex}`,
        "npx -y @agentclientprotocol/codex-acp@^2.14.1",
        "npx -y --package=@agentclientprotocol/codex-acp@^2.14.1 -- codex-acp"
      ]
    },
    packageExecFallback: true
  },
  claude: {
    name: "Claude Code",
    argv: [
      "npx",
      "-y",
      `--package=@agentclientprotocol/claude-agent-acp@${ACP_ADAPTER_PACKAGE_RANGES.claude}`,
      "--",
      "claude-agent-acp"
    ],
    installedArgv: ["claude-agent-acp"],
    package: {
      packageName: "@agentclientprotocol/claude-agent-acp",
      packageRange: ACP_ADAPTER_PACKAGE_RANGES.claude,
      preferredBinName: "claude-agent-acp",
      legacyFallbackCommands: [`npx -y @agentclientprotocol/claude-agent-acp@${ACP_ADAPTER_PACKAGE_RANGES.claude}`, `npm exec @agentclientprotocol/claude-agent-acp@${ACP_ADAPTER_PACKAGE_RANGES.claude}`]
    },
    packageExecFallback: true
  },
  gemini: {
    name: "Gemini CLI",
    argv: ["gemini", "--acp"]
  },
  cursor: {
    name: "Cursor",
    argv: ["cursor-agent", "acp"]
  },
  copilot: {
    name: "GitHub Copilot",
    argv: [
      "copilot",
      "--acp",
      "--stdio"
    ]
  },
  ante: {
    name: "Ante",
    argv: ["ante", "acp"],
    requiredCommands: ["ante-acp"]
  },
  antigravity: {
    name: "Google Antigravity",
    argv: process.platform === "win32" ? ["agy_acp_server.exe"] : ["agy_acp_server.par", ...process.platform === "linux" ? ["--uid="] : []]
  },
  "deepseek-harness": {
    name: "DeepSeek Harness",
    argv: [
      "dsh",
      "--profile",
      "acp"
    ]
  },
  devin: {
    name: "Devin",
    argv: ["devin", "acp"]
  },
  droid: {
    name: "Factory Droid",
    argv: [
      "droid",
      "exec",
      "--output-format",
      "acp"
    ]
  },
  "fast-agent": {
    name: "Fast Agent",
    argv: [
      "uvx",
      "fast-agent-mcp",
      "acp"
    ]
  },
  fx: {
    name: "fx",
    argv: ["fx", "acp"]
  },
  goose: {
    name: "Goose",
    argv: ["goose", "acp"]
  },
  "grok-build": {
    name: "Grok Build",
    argv: [
      "grok",
      "agent",
      "stdio"
    ]
  },
  iflow: {
    name: "iFlow",
    argv: ["iflow", "--experimental-acp"]
  },
  junie: {
    name: "Junie",
    argv: ["junie", "--acp=true"]
  },
  kilocode: {
    name: "Kilo Code",
    argv: [
      "npx",
      "-y",
      "--package=@kilocode/cli",
      "--",
      "kilo",
      "acp"
    ],
    installedArgv: ["kilo", "acp"]
  },
  kimi: {
    name: "Kimi Code",
    argv: ["kimi", "acp"]
  },
  kiro: {
    name: "Kiro",
    argv: ["kiro-cli-chat", "acp"]
  },
  mcode: {
    name: "MCode",
    argv: ["mcode", "acp"]
  },
  mux: {
    name: "Mux",
    argv: [
      "npx",
      "-y",
      `--package=mux@${ACP_ADAPTER_PACKAGE_RANGES.mux}`,
      "--",
      "mux",
      "acp"
    ]
  },
  octomind: {
    name: "Octomind",
    argv: [
      "octomind",
      "acp",
      "developer:general"
    ]
  },
  opencode: {
    name: "OpenCode",
    argv: [
      "npx",
      "-y",
      "--package=opencode-ai",
      "--",
      "opencode",
      "acp"
    ],
    installedArgv: ["opencode", "acp"],
    preferInstalled: true
  },
  pool: {
    name: "Poolside",
    argv: ["pool", "acp"]
  },
  qoder: {
    name: "Qoder",
    argv: ["qodercli", "--acp"]
  },
  qwen: {
    name: "Qwen Code",
    argv: ["qwen", "--acp"]
  },
  trae: {
    name: "Trae",
    argv: [
      "traecli",
      "acp",
      "serve"
    ]
  },
  vibe: {
    name: "Mistral Vibe",
    argv: ["vibe-acp"]
  },
  zeroclaw: {
    name: "ZeroClaw",
    argv: ["zeroclaw", "acp"]
  }
};
var AGENT_ARGV_REGISTRY = Object.fromEntries(Object.entries(AGENT_DEFINITIONS).map(([id, definition]) => [id, [...definition.argv]]));
var AGENT_REGISTRY = Object.fromEntries(Object.entries(AGENT_DEFINITIONS).map(([id, definition]) => [id, definition.argv.join(" ")]));
var BUILT_IN_AGENT_PACKAGES = Object.fromEntries(Object.entries(AGENT_DEFINITIONS).flatMap(([id, definition]) => definition.packageExecFallback && definition.package ? [[id, {
  ...definition.package,
  fallbackCommand: definition.argv.join(" ")
}]] : []));
// src/shared/targets.ts
var CLAUDE_ADAPTER_PACKAGE = "@agentclientprotocol/claude-agent-acp@^0.95.0";
var OPENCODE_FALLBACK_PACKAGE = "opencode-ai";
var SAFE_ARG_RE = /^[A-Za-z0-9_@%+=:,./^~-]+$/u;
function expandHome(inputPath, homeDir = os2.homedir()) {
  if (inputPath === "~")
    return homeDir;
  if (inputPath.startsWith("~/") || inputPath.startsWith("~\\")) {
    return path2.join(homeDir, inputPath.slice(2));
  }
  return inputPath;
}
function defaultTargetsFilePath(homeDir = os2.homedir()) {
  return path2.join(homeDir, ".config", "openchamber-acpx", "targets.json");
}
function defaultAcpxStateDir(homeDir = os2.homedir()) {
  return path2.join(homeDir, ".acpx");
}
function defaultAcpxSessionsDir(homeDir = os2.homedir()) {
  return path2.join(defaultAcpxStateDir(homeDir), "sessions");
}
function defaultCookieJarDir(homeDir = os2.homedir()) {
  return path2.join(defaultAcpxStateDir(homeDir), "cookies");
}
function cookieJarPathForTarget(targetId, url, homeDir = os2.homedir()) {
  const hash = createHash("sha256").update(`${targetId}:${url}`).digest("hex").slice(0, 16);
  const safeId = targetId.replace(/[^A-Za-z0-9_.-]/g, "_");
  return path2.join(defaultCookieJarDir(homeDir), `${safeId}-${hash}.json`);
}
function defaultSearchDirs(homeDir) {
  return [
    path2.join(homeDir, ".local", "bin"),
    path2.join(homeDir, ".local", "share", "mise", "shims"),
    "/opt/homebrew/bin",
    "/usr/local/bin",
    "/usr/bin",
    "/bin"
  ];
}
function getEnvCaseInsensitive(env, name) {
  if (name in env)
    return env[name];
  const target = name.toLowerCase();
  for (const [key, value] of Object.entries(env)) {
    if (key.toLowerCase() === target)
      return value;
  }
  return;
}
function executableExtensions(env, platform) {
  if (platform !== "win32")
    return [];
  const raw = getEnvCaseInsensitive(env, "PATHEXT") ?? ".COM;.EXE;.BAT;.CMD";
  const out = [];
  const seen = new Set;
  for (const part of raw.split(";")) {
    const trimmed = part.trim();
    if (!trimmed)
      continue;
    const ext = trimmed.startsWith(".") ? trimmed : `.${trimmed}`;
    const key = ext.toLowerCase();
    if (seen.has(key))
      continue;
    seen.add(key);
    out.push(ext);
  }
  return out;
}
function resolveExecutableCandidate(basePath, exts) {
  if (isExecutableFile(basePath))
    return basePath;
  const lower = basePath.toLowerCase();
  for (const ext of exts) {
    if (lower.endsWith(ext.toLowerCase()))
      continue;
    const candidate = `${basePath}${ext}`;
    if (isExecutableFile(candidate))
      return candidate;
  }
  return;
}
function findExecutable(command, env = process.env, homeDir = os2.homedir(), platform = process.platform) {
  if (!command)
    return;
  const exts = executableExtensions(env, platform);
  if (command.includes("/") || command.includes("\\") || path2.isAbsolute(command)) {
    return resolveExecutableCandidate(expandHome(command, homeDir), exts);
  }
  const rawPath = getEnvCaseInsensitive(env, "PATH") ?? "";
  const delimiter = platform === "win32" ? ";" : path2.delimiter;
  const pathDirs = rawPath.split(delimiter).map((dir) => dir.trim()).filter(Boolean);
  const seen = new Set;
  for (const dir of [...pathDirs, ...defaultSearchDirs(homeDir)]) {
    if (seen.has(dir))
      continue;
    seen.add(dir);
    const found = resolveExecutableCandidate(path2.join(dir, command), exts);
    if (found)
      return found;
  }
  return;
}
function isExecutableFile(filePath) {
  try {
    const st = statSync(filePath);
    if (!st.isFile())
      return false;
    accessSync(filePath, fsConstants.X_OK);
    return true;
  } catch {
    return false;
  }
}
function resolveJsRuntimeBinary(env = process.env, homeDir = os2.homedir()) {
  return findExecutable("node", env, homeDir) ?? findExecutable("bun", env, homeDir);
}
function renderArgvCommand(argv) {
  return argv.map((arg) => SAFE_ARG_RE.test(arg) ? arg : JSON.stringify(arg)).join(" ");
}
function splitCommandLine(command) {
  const parts = [];
  let current = "";
  let quote = null;
  let escapeNext = false;
  for (const ch of command.trim()) {
    if (escapeNext) {
      current += ch;
      escapeNext = false;
      continue;
    }
    if (ch === "\\" && quote !== "'") {
      escapeNext = true;
      continue;
    }
    if (quote) {
      if (ch === quote)
        quote = null;
      else
        current += ch;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (/\s/u.test(ch)) {
      if (current.length > 0) {
        parts.push(current);
        current = "";
      }
      continue;
    }
    current += ch;
  }
  if (escapeNext)
    current += "\\";
  if (current.length > 0)
    parts.push(current);
  return parts;
}
function readJsonObject(filePath) {
  if (!existsSync2(filePath))
    return null;
  try {
    const parsed = JSON.parse(readFileSync2(filePath, "utf8"));
    return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? parsed : null;
  } catch {
    return null;
  }
}
function normalizeTargetsFile(raw) {
  const out = new Map;
  if (!raw)
    return out;
  const parsed = raw;
  if (!parsed.targets)
    return out;
  if (Array.isArray(parsed.targets)) {
    for (const entry of parsed.targets) {
      if (entry && typeof entry === "object" && typeof entry.id === "string" && entry.id.trim()) {
        out.set(entry.id.trim(), entry);
      }
    }
    return out;
  }
  for (const [id, entry] of Object.entries(parsed.targets)) {
    if (entry && typeof entry === "object" && id.trim()) {
      out.set(id.trim(), { ...entry, id: id.trim() });
    }
  }
  return out;
}
function readAcpxAgents(filePath) {
  const out = new Map;
  const raw = readJsonObject(filePath);
  if (!raw)
    return out;
  const agents = raw.agents;
  if (!agents || typeof agents !== "object" || Array.isArray(agents))
    return out;
  for (const [id, spec] of Object.entries(agents)) {
    const trimmedId = id.trim();
    if (!trimmedId || !spec || typeof spec !== "object" || Array.isArray(spec))
      continue;
    const record = spec;
    if (Array.isArray(record.argv) && record.argv.every((item) => typeof item === "string" && item.length > 0)) {
      out.set(trimmedId, [...record.argv]);
      continue;
    }
    if (typeof record.command === "string" && record.command.trim()) {
      const args = Array.isArray(record.args) ? record.args.filter((item) => typeof item === "string") : [];
      const parsed = splitCommandLine(record.command);
      if (parsed.length > 0)
        out.set(trimmedId, [...parsed, ...args]);
    }
  }
  return out;
}
function inferTransport(entry) {
  if (entry.transport === "stdio" || entry.transport === "ws" || entry.transport === "http") {
    return entry.transport;
  }
  if (typeof entry.url === "string") {
    const lower = entry.url.trim().toLowerCase();
    if (lower.startsWith("ws://") || lower.startsWith("wss://"))
      return "ws";
    if (lower.startsWith("http://") || lower.startsWith("https://"))
      return "http";
  }
  return "stdio";
}
function checkTargetAuth(entry, env, homeDir) {
  if (entry.authEnv) {
    const val = env[entry.authEnv];
    if (!val || val.trim().length === 0) {
      return `Missing env var ${entry.authEnv}`;
    }
  }
  if (entry.tokenFile) {
    const resolved = expandHome(entry.tokenFile, homeDir);
    if (!existsSync2(resolved)) {
      return `Missing token file ${entry.tokenFile}`;
    }
    try {
      const content = readFileSync2(resolved, "utf8").trim();
      if (!content)
        return `Empty token file ${entry.tokenFile}`;
    } catch {
      return `Unreadable token file ${entry.tokenFile}`;
    }
  }
  return;
}
function buildBuiltinTargets(env, homeDir) {
  const claudeBin = findExecutable("claude-agent-acp", env, homeDir);
  const npxBin = findExecutable("npx", env, homeDir);
  const claudeCli = findExecutable("claude", env, homeDir);
  const claudeArgv = claudeBin ? [claudeBin] : [npxBin ?? "npx", "-y", `--package=${CLAUDE_ADAPTER_PACKAGE}`, "--", "claude-agent-acp"];
  const claudeAvailable = Boolean(claudeBin || npxBin && claudeCli);
  const claudeUnavailableReason = claudeAvailable ? undefined : !claudeCli ? "claude CLI not found on PATH" : "npx or claude-agent-acp not found on PATH";
  const geminiBin = findExecutable("gemini", env, homeDir);
  const agyBin = findExecutable("agy", env, homeDir);
  const agyParBin = findExecutable("agy_acp_server.par", env, homeDir);
  const agyArgv = agyBin ? [agyBin, "acp"] : agyParBin ? [agyParBin, ...process.platform === "linux" ? ["--uid="] : []] : ["agy", "acp"];
  const agyAvailable = Boolean(agyBin || agyParBin);
  const opencodeBin = findExecutable("opencode", env, homeDir);
  const opencodeArgv = opencodeBin ? [opencodeBin, "acp"] : [npxBin ?? "npx", "-y", `--package=${OPENCODE_FALLBACK_PACKAGE}`, "--", "opencode", "acp"];
  const opencodeAvailable = Boolean(opencodeBin || npxBin);
  return [
    {
      id: "claude",
      name: "Claude Code (ACP)",
      description: "Local Claude Code ACP harness via claude-agent-acp",
      transport: "stdio",
      isRemote: false,
      argv: claudeArgv,
      commandString: renderArgvCommand(claudeArgv),
      source: "builtin",
      available: claudeAvailable,
      unavailableReason: claudeUnavailableReason,
      fs: true,
      terminal: true
    },
    {
      id: "gemini",
      name: "Gemini CLI (ACP)",
      description: "Local Gemini CLI in native --acp mode",
      transport: "stdio",
      isRemote: false,
      argv: [geminiBin ?? "gemini", "--acp"],
      commandString: renderArgvCommand([geminiBin ?? "gemini", "--acp"]),
      source: "builtin",
      available: Boolean(geminiBin),
      unavailableReason: geminiBin ? undefined : "gemini CLI not found on PATH",
      fs: true,
      terminal: true
    },
    {
      id: "agy",
      name: "Antigravity (ACP)",
      description: "Local Antigravity CLI in native ACP mode",
      transport: "stdio",
      isRemote: false,
      argv: agyArgv,
      commandString: renderArgvCommand(agyArgv),
      source: "builtin",
      available: agyAvailable,
      unavailableReason: agyAvailable ? undefined : "agy CLI not found on PATH",
      fs: true,
      terminal: true
    },
    {
      id: "opencode",
      name: "OpenCode (ACP)",
      description: "Local OpenCode instance running as an ACP server",
      transport: "stdio",
      isRemote: false,
      argv: opencodeArgv,
      commandString: renderArgvCommand(opencodeArgv),
      source: "builtin",
      available: opencodeAvailable,
      unavailableReason: opencodeAvailable ? undefined : "opencode / npx not found on PATH",
      fs: true,
      terminal: true
    }
  ];
}
function resolveTargets(options = {}) {
  const env = options.env ?? process.env;
  const homeDir = options.homeDir ?? os2.homedir();
  const cwd = options.cwd ? path2.resolve(options.cwd) : process.cwd();
  const targetsFile = options.targetsFilePath ?? defaultTargetsFilePath(homeDir);
  const bridgeScriptPath = options.bridgeScriptPath;
  const runtimeBin = resolveJsRuntimeBinary(env, homeDir);
  const byId = new Map;
  for (const target of buildBuiltinTargets(env, homeDir)) {
    byId.set(target.id, target);
  }
  const acpxConfigFiles = [
    path2.join(defaultAcpxStateDir(homeDir), "config.json"),
    path2.join(cwd, ".acpxrc.json")
  ];
  for (const file of acpxConfigFiles) {
    for (const [id, argv] of readAcpxAgents(file)) {
      const exe = argv[0];
      const resolvedExe = exe ? findExecutable(exe, env, homeDir) : undefined;
      const finalArgv = resolvedExe ? [resolvedExe, ...argv.slice(1)] : argv;
      const commandString = renderArgvCommand(finalArgv);
      const isSsh = path2.basename(finalArgv[0] ?? "") === "ssh";
      byId.set(id, {
        id,
        name: `${id} (acpx config)`,
        description: `Custom ACP target from ${path2.basename(file)}`,
        transport: "stdio",
        isRemote: isSsh,
        argv: finalArgv,
        commandString,
        source: "acpx-config",
        available: Boolean(resolvedExe),
        unavailableReason: resolvedExe ? undefined : `Command not found: ${exe ?? id}`,
        fs: !isSsh,
        terminal: !isSsh
      });
    }
  }
  const configuredTargets = normalizeTargetsFile(readJsonObject(targetsFile));
  for (const [id, entry] of configuredTargets) {
    if (entry.disabled) {
      byId.delete(id);
      continue;
    }
    const transport = inferTransport(entry);
    if (transport === "ws" || transport === "http") {
      const url = typeof entry.url === "string" ? entry.url.trim() : "";
      const validUrl = transport === "ws" && (url.startsWith("ws://") || url.startsWith("wss://")) || transport === "http" && (url.startsWith("http://") || url.startsWith("https://"));
      const jarPath = cookieJarPathForTarget(id, url, homeDir);
      const args = [];
      if (bridgeScriptPath)
        args.push(bridgeScriptPath);
      args.push("--transport", transport, "--url", url, "--target", id, "--cookie-jar", jarPath);
      if (targetsFile !== defaultTargetsFilePath(homeDir)) {
        args.push("--targets-file", targetsFile);
      }
      const argv = runtimeBin ? [runtimeBin, ...args] : ["node", ...args];
      const authIssue = checkTargetAuth(entry, env, homeDir);
      const unavailableReason = !validUrl ? `Invalid ${transport} URL in targets.json` : !bridgeScriptPath ? "ACP bridge bundle path is unavailable" : !runtimeBin ? "Neither node nor bun found on PATH for ACP bridge" : undefined;
      byId.set(id, {
        id,
        name: entry.name ?? `${id} (${transport.toUpperCase()})`,
        description: entry.description ?? `Remote ${transport.toUpperCase()} ACP target (${url})`,
        transport,
        isRemote: true,
        argv,
        commandString: renderArgvCommand(argv),
        url,
        source: "targets-json",
        available: Boolean(validUrl && bridgeScriptPath && runtimeBin),
        unavailableReason,
        authIssue,
        fs: false,
        terminal: false,
        defaultCwd: entry.cwd,
        defaultModel: entry.model,
        defaultAgentMode: entry.agentMode
      });
      continue;
    }
    const rawCmd = entry.command;
    const rawArgv = Array.isArray(rawCmd) ? rawCmd.filter((part) => typeof part === "string" && part.length > 0) : typeof rawCmd === "string" ? splitCommandLine(rawCmd) : [];
    const exe = rawArgv[0];
    const resolvedExe = exe ? findExecutable(exe, env, homeDir) : undefined;
    const finalArgv = resolvedExe ? [resolvedExe, ...rawArgv.slice(1)] : rawArgv;
    const isSsh = finalArgv.length > 0 && path2.basename(finalArgv[0] ?? "") === "ssh";
    byId.set(id, {
      id,
      name: entry.name ?? id,
      description: entry.description ?? `Custom stdio ACP target (${finalArgv[0] ?? id})`,
      transport: "stdio",
      isRemote: isSsh,
      argv: finalArgv,
      commandString: renderArgvCommand(finalArgv),
      source: "targets-json",
      available: Boolean(finalArgv.length > 0 && resolvedExe),
      unavailableReason: finalArgv.length === 0 ? "Missing command in targets.json" : resolvedExe ? undefined : `Command not found: ${exe ?? id}`,
      fs: isSsh ? false : entry.fs ?? true,
      terminal: isSsh ? false : entry.terminal ?? true,
      defaultCwd: entry.cwd,
      defaultModel: entry.model,
      defaultAgentMode: entry.agentMode
    });
  }
  return [...byId.values()];
}

// src/shared/session-store-view.ts
function findSessionRecordFile(acpxRecordId, options = {}) {
  const homeDir = options.homeDir ?? os3.homedir();
  const dir = options.sessionsDir ?? defaultAcpxSessionsDir(homeDir);
  if (!existsSync3(dir))
    return;
  const candidates = [
    path3.join(dir, `${encodeURIComponent(acpxRecordId)}.json`),
    path3.join(dir, `${acpxRecordId}.json`)
  ];
  const direct = candidates.find((candidate) => existsSync3(candidate));
  if (direct)
    return direct;
  let entries = [];
  try {
    entries = readdirSync2(dir);
  } catch {
    return;
  }
  for (const name of entries) {
    if (!name.endsWith(".json") || name.startsWith("."))
      continue;
    const filePath = path3.join(dir, name);
    const parsed = readRawRecordByFile(filePath);
    if (parsed?.acpx_record_id === acpxRecordId)
      return filePath;
  }
  return;
}
var recordCache = new Map;
function readRawRecordByFile(filePath) {
  try {
    const st = statSync2(filePath);
    const cached = recordCache.get(filePath);
    if (cached && cached.mtimeMs === st.mtimeMs && cached.size === st.size) {
      return cached.record;
    }
    const parsed = JSON.parse(readFileSync3(filePath, "utf8"));
    if (!parsed || typeof parsed !== "object")
      return;
    recordCache.set(filePath, { mtimeMs: st.mtimeMs, size: st.size, record: parsed });
    return parsed;
  } catch {
    recordCache.delete(filePath);
    return;
  }
}
function parseTokenUsage(raw) {
  if (!raw || typeof raw !== "object")
    return;
  const usage = {
    ...typeof raw.input_tokens === "number" ? { inputTokens: raw.input_tokens } : {},
    ...typeof raw.output_tokens === "number" ? { outputTokens: raw.output_tokens } : {},
    ...typeof raw.cache_creation_input_tokens === "number" ? { cacheCreationInputTokens: raw.cache_creation_input_tokens } : {},
    ...typeof raw.cache_read_input_tokens === "number" ? { cacheReadInputTokens: raw.cache_read_input_tokens } : {},
    ...typeof raw.thought_tokens === "number" ? { thoughtTokens: raw.thought_tokens } : {},
    ...typeof raw.total_tokens === "number" ? { totalTokens: raw.total_tokens } : {}
  };
  return Object.keys(usage).length > 0 ? usage : undefined;
}
function extractConfigValue(options, categoryOrId) {
  if (!Array.isArray(options))
    return;
  const match = options.find((opt) => opt.category === categoryOrId || opt.id === categoryOrId);
  return typeof match?.currentValue === "string" && match.currentValue.length > 0 ? match.currentValue : undefined;
}
function extractMetadataFromRecord(parsed) {
  const configOptions = Array.isArray(parsed.acpx?.config_options) ? parsed.acpx.config_options : undefined;
  const currentModelId = typeof parsed.acpx?.current_model_id === "string" && parsed.acpx.current_model_id.length > 0 ? parsed.acpx.current_model_id : extractConfigValue(configOptions, "model");
  return {
    acpSessionId: typeof parsed.acp_session_id === "string" ? parsed.acp_session_id : undefined,
    title: typeof parsed.title === "string" && parsed.title.trim() ? parsed.title.trim() : undefined,
    currentModelId,
    currentAgentMode: extractConfigValue(configOptions, "mode"),
    currentThoughtLevel: extractConfigValue(configOptions, "thought_level") ?? extractConfigValue(configOptions, "reasoning_effort"),
    tokenUsage: parseTokenUsage(parsed.cumulative_token_usage),
    configOptions
  };
}
function parseTimestamp(iso) {
  if (!iso)
    return 0;
  const ms = Date.parse(iso);
  return Number.isFinite(ms) ? ms : 0;
}
function isOneshotRecordId(acpxRecordId) {
  return acpxRecordId.includes(":oneshot:");
}
function inferAgentAndTransport(agentCommand, targets) {
  const normalized = agentCommand.trim();
  for (const target of targets) {
    if (target.commandString === normalized) {
      return { agent: target.id, transport: target.transport };
    }
  }
  if (normalized.includes("claude-agent-acp"))
    return { agent: "claude", transport: "stdio" };
  if (normalized.includes("gemini") && normalized.includes("--acp"))
    return { agent: "gemini", transport: "stdio" };
  if (normalized.includes("agy"))
    return { agent: "agy", transport: "stdio" };
  if (normalized.includes("opencode") && normalized.includes("acp"))
    return { agent: "opencode", transport: "stdio" };
  if (normalized.includes("--transport ws"))
    return { agent: "remote-ws", transport: "ws" };
  if (normalized.includes("--transport http"))
    return { agent: "remote-http", transport: "http" };
  const firstToken = path3.basename(normalized.split(/\s+/u)[0] ?? normalized);
  return { agent: firstToken || "custom", transport: "stdio" };
}
function extractLastAgentText(messages) {
  if (!messages || messages.length === 0)
    return;
  for (let i = messages.length - 1;i >= 0; i--) {
    const msg = messages[i];
    if (!msg?.Agent?.content)
      continue;
    const text = msg.Agent.content.map((part) => typeof part.Text === "string" ? part.Text : "").filter(Boolean).join("").trim();
    if (text)
      return text.slice(0, 240);
  }
  return;
}
function parseToolInput(rawInput, fallback) {
  if (typeof rawInput === "string" && rawInput.trim()) {
    try {
      return JSON.parse(rawInput);
    } catch {
      return rawInput;
    }
  }
  return fallback;
}
function normalizeMessageParts(content, includeTools, includeThinking) {
  if (!Array.isArray(content))
    return [];
  const parts = [];
  for (const part of content) {
    if (!part || typeof part !== "object")
      continue;
    if (typeof part.Text === "string" && part.Text.length > 0) {
      parts.push({ kind: "text", text: part.Text });
      continue;
    }
    if (part.Thinking && includeThinking) {
      const thinkingText = typeof part.Thinking === "string" ? part.Thinking : typeof part.Thinking.text === "string" ? part.Thinking.text : "";
      if (thinkingText.length > 0) {
        parts.push({ kind: "thinking", text: thinkingText });
      }
      continue;
    }
    if (part.ToolUse && includeTools) {
      const name = typeof part.ToolUse.name === "string" ? part.ToolUse.name : "tool_use";
      const input = parseToolInput(part.ToolUse.raw_input, part.ToolUse.input);
      parts.push({
        kind: "tool_use",
        ...typeof part.ToolUse.id === "string" ? { id: part.ToolUse.id } : {},
        name,
        ...input !== undefined ? { input } : {}
      });
    }
  }
  return parts;
}
function readSavedAcpxSessionMessages(acpxRecordId, options = {}) {
  const filePath = findSessionRecordFile(acpxRecordId, options);
  if (!filePath)
    return;
  const parsed = readRawRecordByFile(filePath);
  if (!parsed || !parsed.acpx_record_id)
    return;
  const meta = extractMetadataFromRecord(parsed);
  const roleFilter = options.role ?? "all";
  const includeTools = options.includeTools ?? true;
  const includeThinking = options.includeThinking ?? false;
  const normalized = [];
  for (const msg of parsed.messages ?? []) {
    if (msg?.User && (roleFilter === "all" || roleFilter === "user")) {
      const parts = normalizeMessageParts(msg.User.content, includeTools, includeThinking);
      if (parts.length > 0) {
        normalized.push({
          role: "user",
          ...typeof msg.User.id === "string" ? { id: msg.User.id } : {},
          parts
        });
      }
    } else if (msg?.Agent && (roleFilter === "all" || roleFilter === "assistant")) {
      const parts = normalizeMessageParts(msg.Agent.content, includeTools, includeThinking);
      if (parts.length > 0) {
        normalized.push({
          role: "assistant",
          ...typeof msg.Agent.id === "string" ? { id: msg.Agent.id } : {},
          parts
        });
      }
    }
  }
  const totalMessages = normalized.length;
  let sliced = normalized;
  if (options.last) {
    sliced = normalized.slice(-1);
  } else if (typeof options.limit === "number" && options.limit > 0) {
    sliced = normalized.slice(-Math.floor(options.limit));
  }
  return {
    acpxRecordId: parsed.acpx_record_id,
    acpSessionId: meta.acpSessionId,
    title: meta.title,
    cwd: parsed.cwd,
    closed: Boolean(parsed.closed),
    currentModelId: meta.currentModelId,
    currentAgentMode: meta.currentAgentMode,
    currentThoughtLevel: meta.currentThoughtLevel,
    tokenUsage: meta.tokenUsage,
    totalMessages,
    messages: sliced
  };
}
function listSavedAcpxSessions(options = {}) {
  const homeDir = options.homeDir ?? os3.homedir();
  const dir = options.sessionsDir ?? defaultAcpxSessionsDir(homeDir);
  if (!existsSync3(dir))
    return [];
  let entries = [];
  try {
    entries = readdirSync2(dir);
  } catch {
    return [];
  }
  const targets = options.targets ?? [];
  const includeClosed = options.includeClosed ?? false;
  const includeOneshot = options.includeOneshot ?? false;
  const out = [];
  for (const file of entries) {
    if (!file.endsWith(".json") || file.startsWith("."))
      continue;
    const fullPath = path3.join(dir, file);
    const parsed = readRawRecordByFile(fullPath);
    if (!parsed || !parsed.acpx_record_id || !parsed.agent_command || !parsed.cwd) {
      continue;
    }
    const isOneshot = isOneshotRecordId(parsed.acpx_record_id);
    if (isOneshot && !includeOneshot)
      continue;
    if (parsed.closed && !includeClosed)
      continue;
    const { agent, transport } = inferAgentAndTransport(parsed.agent_command, targets);
    const sessionKey = parsed.name?.trim() || "default";
    const meta = extractMetadataFromRecord(parsed);
    const updatedAt = Math.max(parseTimestamp(parsed.updated_at), parseTimestamp(parsed.last_used_at), parseTimestamp(parsed.last_prompt_at), parseTimestamp(parsed.created_at));
    out.push({
      id: isOneshot ? `${agent}:${parsed.cwd}:${parsed.acpx_record_id}` : `${agent}:${parsed.cwd}:${sessionKey}`,
      acpxRecordId: parsed.acpx_record_id,
      acpSessionId: meta.acpSessionId,
      title: meta.title,
      agent,
      sessionKey,
      cwd: parsed.cwd,
      transport,
      state: parsed.closed ? "closed" : "idle",
      isOneshot,
      requestId: parsed.last_request_id,
      lastText: extractLastAgentText(parsed.messages),
      currentModelId: meta.currentModelId,
      currentAgentMode: meta.currentAgentMode,
      currentThoughtLevel: meta.currentThoughtLevel,
      tokenUsage: meta.tokenUsage,
      startedAt: parseTimestamp(parsed.created_at) || undefined,
      updatedAt,
      eventCount: parsed.messages?.length ?? 0
    });
  }
  return out.sort((a, b) => b.updatedAt - a.updatedAt);
}
function markSavedAcpxSessionClosed(acpxRecordId, options = {}) {
  const filePath = findSessionRecordFile(acpxRecordId, options);
  if (!filePath)
    return false;
  try {
    const parsed = JSON.parse(readFileSync3(filePath, "utf8"));
    if (parsed.acpx_record_id !== acpxRecordId)
      return false;
    const nowIso = new Date().toISOString();
    parsed.closed = true;
    parsed.closed_at = nowIso;
    parsed.updated_at = nowIso;
    const tmp = `${filePath}.${process.pid}.tmp`;
    writeFileSync2(tmp, `${JSON.stringify(parsed, null, 2)}
`, "utf8");
    renameSync(tmp, filePath);
    recordCache.delete(filePath);
    return true;
  } catch {
    return false;
  }
}

// src/service/main.ts
function clampText(text, max) {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= max)
    return clean;
  return `${clean.slice(0, Math.max(0, max - 1))}…`;
}
function shortId(prefix, raw) {
  const hash = createHash2("sha256").update(raw).digest("hex").slice(0, 12);
  return `${prefix}-${hash}`;
}
function dotForState(state) {
  switch (state) {
    case "running":
      return "accent";
    case "waiting":
      return "warning";
    case "idle":
      return "success";
    case "error":
      return "error";
    case "closed":
      return "muted";
  }
}
function badgeForTransport(transport) {
  if (transport === "ws")
    return { label: "WS", tone: "info" };
  if (transport === "http")
    return { label: "HTTP", tone: "info" };
  return { label: "stdio", tone: "default" };
}
function statePriority(state) {
  switch (state) {
    case "waiting":
      return 0;
    case "running":
      return 1;
    case "error":
      return 2;
    case "idle":
      return 3;
    case "closed":
      return 4;
  }
}
function detailForSession(session) {
  if (session.state === "waiting") {
    const first = session.waitingOn?.[0];
    return first ? `waiting: ${first.title}` : "waiting for user input";
  }
  if (session.state === "running")
    return session.toolTitle ?? "running turn";
  if (session.state === "error")
    return session.error ?? "turn failed";
  return session.title ?? session.lastText ?? session.cwd;
}
function sameDir(a, b) {
  return path4.resolve(a).toLowerCase() === path4.resolve(b).toLowerCase();
}

class AcpStatusService {
  config;
  actionTargets = new Map;
  constructor(config = {}) {
    this.config = config;
  }
  async collectSessions(options) {
    const includeClosed = options.includeClosed ?? false;
    const includeOneshot = options.includeOneshot ?? false;
    const targets = resolveTargets({
      cwd: options.directory ?? undefined,
      targetsFilePath: this.config.targetsFilePath
    });
    const liveResults = await fetchAllLivePluginStatuses(this.config.liveRegistryDir);
    const savedSessions = listSavedAcpxSessions({
      sessionsDir: this.config.sessionsDir,
      targets,
      includeClosed,
      includeOneshot
    });
    const mergedByKey = new Map;
    const liveRecordIds = new Set;
    for (const { registration, status } of liveResults) {
      for (const session of status.sessions) {
        if (session.isOneshot && !includeOneshot)
          continue;
        if (session.state === "closed" && !includeClosed)
          continue;
        mergedByKey.set(session.id, { session, registration });
        if (session.acpxRecordId)
          liveRecordIds.add(session.acpxRecordId);
      }
    }
    for (const saved of savedSessions) {
      if (saved.acpxRecordId && liveRecordIds.has(saved.acpxRecordId))
        continue;
      if (!mergedByKey.has(saved.id)) {
        mergedByKey.set(saved.id, { session: saved });
      }
    }
    const merged = [...mergedByKey.values()].sort((a, b) => {
      const pDiff = statePriority(a.session.state) - statePriority(b.session.state);
      if (pDiff !== 0)
        return pDiff;
      if (options.directory) {
        const aMatch = sameDir(a.session.cwd, options.directory) ? 1 : 0;
        const bMatch = sameDir(b.session.cwd, options.directory) ? 1 : 0;
        if (aMatch !== bMatch)
          return bMatch - aMatch;
      }
      return b.session.updatedAt - a.session.updatedAt;
    });
    return { targets, merged };
  }
  async listSessionsPayload(options) {
    const { targets, merged } = await this.collectSessions(options);
    return {
      targets: targets.map((t) => ({
        id: t.id,
        name: t.name,
        transport: t.transport,
        available: t.available,
        ...t.authIssue ? { authIssue: t.authIssue } : {}
      })),
      sessions: merged.map(({ session, registration }) => ({
        ...session,
        live: Boolean(registration && session.state !== "closed")
      }))
    };
  }
  async readMessagesPayload(recordId, options) {
    if (!recordId)
      return null;
    return readSavedAcpxSessionMessages(recordId, {
      sessionsDir: this.config.sessionsDir,
      ...options
    }) ?? null;
  }
  async readEventsPayload(query) {
    const { merged } = await this.collectSessions({
      directory: query.cwd,
      includeClosed: true,
      includeOneshot: true
    });
    const match = merged.find((item) => item.registration && item.session.agent === query.agent && item.session.sessionKey === query.sessionKey && sameDir(item.session.cwd, query.cwd));
    if (!match?.registration)
      return null;
    return fetchPluginEvents(match.registration, query);
  }
  async executeSessionAction(payload) {
    const { merged } = await this.collectSessions({
      directory: payload.cwd,
      includeClosed: true,
      includeOneshot: true
    });
    const match = merged.find((item) => item.session.agent === payload.agent && item.session.sessionKey === payload.sessionKey && sameDir(item.session.cwd, payload.cwd) && (!payload.acpxRecordId || item.session.acpxRecordId === payload.acpxRecordId));
    if (match?.registration) {
      const result = await sendPluginSessionAction(match.registration, payload.action, {
        agent: match.session.agent,
        sessionKey: match.session.sessionKey,
        cwd: match.session.cwd
      });
      if (!result.ok) {
        return { ok: false, statusCode: 409, message: result.error ?? `Failed to ${payload.action} session.` };
      }
      return { ok: true, statusCode: 200 };
    }
    const recordId = payload.acpxRecordId ?? match?.session.acpxRecordId;
    if (payload.action === "close" && recordId) {
      const closed = markSavedAcpxSessionClosed(recordId, {
        sessionsDir: this.config.sessionsDir
      });
      if (!closed) {
        return { ok: false, statusCode: 404, message: "Saved session record not found on disk." };
      }
      return { ok: true, statusCode: 200 };
    }
    return { ok: false, statusCode: 409, message: "No active plugin process owns this session." };
  }
  async buildStatusView(directory) {
    const { targets, merged: sorted } = await this.collectSessions({
      directory,
      includeClosed: false,
      includeOneshot: false
    });
    this.actionTargets.clear();
    const rows = [];
    const authWarnings = targets.filter((t) => t.authIssue);
    const maxSessionRows = authWarnings.length > 0 ? GUEST_STATUS_VIEW_ROWS_MAX - 1 : GUEST_STATUS_VIEW_ROWS_MAX;
    for (const item of sorted.slice(0, maxSessionRows)) {
      const { session, registration } = item;
      const rowId = shortId("sess", session.id);
      const actions = [];
      if ((session.state === "running" || session.state === "waiting") && registration) {
        const cancelId = shortId("cancel", session.id);
        this.actionTargets.set(cancelId, { action: "cancel", session, registration });
        actions.push({
          kind: "button",
          id: cancelId,
          label: "Cancel",
          variant: "outline"
        });
      }
      if (registration || session.acpxRecordId) {
        const closeId = shortId("close", session.id);
        this.actionTargets.set(closeId, { action: "close", session, registration });
        actions.push({
          kind: "button",
          id: closeId,
          label: "Close",
          variant: "destructive",
          confirm: clampText(`Close ${session.agent} (${session.sessionKey})?`, GUEST_STATUS_CONTROL_LABEL_MAX)
        });
      }
      const detail = detailForSession(session);
      const valueTone = session.state === "waiting" ? "warning" : session.state === "running" ? "accent" : session.state === "error" ? "error" : "muted";
      rows.push({
        kind: "line",
        id: rowId,
        label: clampText(`${session.agent} · ${session.sessionKey}`, GUEST_STATUS_CONTROL_LABEL_MAX),
        dot: dotForState(session.state),
        badge: badgeForTransport(session.transport),
        content: {
          kind: "text",
          text: clampText(detail, GUEST_STATUS_VIEW_TEXT_MAX),
          tone: session.state === "error" ? "error" : session.state === "waiting" ? "warning" : "muted"
        },
        value: session.state,
        valueTone,
        tooltip: clampText(`${session.cwd} (${session.state})`, GUEST_STATUS_VIEW_TEXT_MAX),
        ...actions.length > 0 ? { actions } : {}
      });
    }
    if (rows.length === 0) {
      const ready = targets.filter((t) => t.available && !t.authIssue).map((t) => t.id);
      const summary = ready.length > 0 ? `Ready targets: ${ready.join(", ")}. No active ACP sessions.` : "No ACP targets ready. Install claude/gemini/agy/opencode or add targets.json.";
      rows.push({
        kind: "note",
        id: "empty-note",
        text: clampText(summary, GUEST_STATUS_VIEW_NOTE_MAX),
        tone: ready.length > 0 ? "muted" : "warning"
      });
    }
    if (authWarnings.length > 0 && rows.length < GUEST_STATUS_VIEW_ROWS_MAX) {
      const first = authWarnings[0];
      rows.push({
        kind: "note",
        id: "auth-warning",
        text: clampText(`${first.id}: ${first.authIssue}`, GUEST_STATUS_VIEW_NOTE_MAX),
        tone: "warning"
      });
    }
    const view = { rows };
    const checked = guestStatusViewSchema.safeParse(view);
    if (!checked.success) {
      return {
        rows: [
          {
            kind: "note",
            id: "schema-fallback",
            text: "ACP status formatting error",
            tone: "error"
          }
        ]
      };
    }
    return view;
  }
  async handleAction(actionId) {
    const target = this.actionTargets.get(actionId);
    if (!target) {
      return { ok: false, statusCode: 404, message: "Session is no longer active. Refresh and try again." };
    }
    const { action, session, registration } = target;
    if (registration) {
      const result = await sendPluginSessionAction(registration, action, {
        agent: session.agent,
        sessionKey: session.sessionKey,
        cwd: session.cwd
      });
      if (!result.ok) {
        return { ok: false, statusCode: 409, message: result.error ?? `Failed to ${action} session.` };
      }
      return { ok: true, statusCode: 200 };
    }
    if (action === "close" && session.acpxRecordId) {
      const closed = markSavedAcpxSessionClosed(session.acpxRecordId, {
        sessionsDir: this.config.sessionsDir
      });
      if (!closed) {
        return { ok: false, statusCode: 404, message: "Saved session record not found on disk." };
      }
      return { ok: true, statusCode: 200 };
    }
    return { ok: false, statusCode: 409, message: "No active plugin process owns this session." };
  }
}
function readBodyJson(req) {
  return new Promise((resolve, reject) => {
    let body = "";
    req.on("data", (chunk) => {
      body += String(chunk);
    });
    req.on("end", () => {
      try {
        resolve(JSON.parse(body || "{}"));
      } catch (err) {
        reject(err);
      }
    });
    req.on("error", reject);
  });
}
function parseBoolParam(raw) {
  return raw === "1" || raw === "true";
}
function createStatusHttpServer(service, token) {
  return http.createServer((req, res) => {
    if (req.headers.authorization !== `Bearer ${token}`) {
      res.writeHead(401, { "content-type": "application/json" }).end("{}");
      return;
    }
    const parsedUrl = new URL(req.url ?? "/", "http://127.0.0.1");
    if (req.method === "GET" && parsedUrl.pathname === "/health") {
      res.writeHead(200, { "content-type": "application/json" }).end("{}");
      return;
    }
    if (parsedUrl.pathname === "/status" && req.method === "GET") {
      const directory = parsedUrl.searchParams.get("directory");
      service.buildStatusView(directory).then((view) => {
        res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(view));
      }, (err) => {
        const message = err instanceof Error ? err.message : String(err);
        res.writeHead(500, { "content-type": "application/json" }).end(JSON.stringify({ message }));
      });
      return;
    }
    if (parsedUrl.pathname === "/status" && req.method === "POST") {
      readBodyJson(req).then((parsed) => {
        const actionId = typeof parsed.id === "string" ? parsed.id : "";
        service.handleAction(actionId).then((outcome) => {
          if (outcome.ok) {
            res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ ok: true }));
          } else {
            res.writeHead(outcome.statusCode, { "content-type": "application/json" }).end(JSON.stringify({ message: outcome.message ?? "Action failed" }));
          }
        }, (err) => {
          const message = err instanceof Error ? err.message : String(err);
          res.writeHead(500, { "content-type": "application/json" }).end(JSON.stringify({ message }));
        });
      }, () => {
        res.writeHead(400, { "content-type": "application/json" }).end(JSON.stringify({ message: "Invalid JSON body" }));
      });
      return;
    }
    if (parsedUrl.pathname === "/sessions" && req.method === "GET") {
      const directory = parsedUrl.searchParams.get("directory");
      const includeClosed = parseBoolParam(parsedUrl.searchParams.get("includeClosed"));
      const includeOneshot = parseBoolParam(parsedUrl.searchParams.get("includeOneshot"));
      service.listSessionsPayload({ directory, includeClosed, includeOneshot }).then((payload) => {
        res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(payload));
      }, (err) => {
        const message = err instanceof Error ? err.message : String(err);
        res.writeHead(500, { "content-type": "application/json" }).end(JSON.stringify({ message }));
      });
      return;
    }
    if (parsedUrl.pathname === "/sessions/messages" && req.method === "GET") {
      const recordId = parsedUrl.searchParams.get("recordId") ?? "";
      const roleRaw = parsedUrl.searchParams.get("role");
      const role = roleRaw === "user" || roleRaw === "assistant" ? roleRaw : "all";
      const limitRaw = parsedUrl.searchParams.get("limit");
      const limit = limitRaw ? Number(limitRaw) : undefined;
      const last = parseBoolParam(parsedUrl.searchParams.get("last"));
      const includeTools = parsedUrl.searchParams.get("includeTools") !== "0";
      const includeThinking = parseBoolParam(parsedUrl.searchParams.get("includeThinking"));
      service.readMessagesPayload(recordId, {
        role,
        limit: limit && Number.isFinite(limit) && limit > 0 ? limit : undefined,
        last,
        includeTools,
        includeThinking
      }).then((payload) => {
        if (!payload) {
          res.writeHead(404, { "content-type": "application/json" }).end(JSON.stringify({ message: "Session transcript not found" }));
          return;
        }
        res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(payload));
      }, (err) => {
        const message = err instanceof Error ? err.message : String(err);
        res.writeHead(500, { "content-type": "application/json" }).end(JSON.stringify({ message }));
      });
      return;
    }
    if (parsedUrl.pathname === "/sessions/events" && req.method === "GET") {
      const agent = parsedUrl.searchParams.get("agent") ?? "";
      const sessionKey = parsedUrl.searchParams.get("sessionKey") ?? "default";
      const cwd = parsedUrl.searchParams.get("cwd") ?? "";
      const cursorRaw = parsedUrl.searchParams.get("cursor");
      const cursor = cursorRaw ? Number(cursorRaw) : 0;
      service.readEventsPayload({
        agent,
        sessionKey,
        cwd,
        cursor: Number.isFinite(cursor) ? cursor : 0
      }).then((payload) => {
        if (!payload) {
          res.writeHead(404, { "content-type": "application/json" }).end(JSON.stringify({ message: "Live session events unavailable" }));
          return;
        }
        res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify(payload));
      }, (err) => {
        const message = err instanceof Error ? err.message : String(err);
        res.writeHead(500, { "content-type": "application/json" }).end(JSON.stringify({ message }));
      });
      return;
    }
    if (parsedUrl.pathname === "/sessions/action" && req.method === "POST") {
      readBodyJson(req).then((parsed) => {
        const action = parsed.action === "cancel" || parsed.action === "close" ? parsed.action : null;
        const agent = typeof parsed.agent === "string" ? parsed.agent : "";
        const sessionKey = typeof parsed.sessionKey === "string" ? parsed.sessionKey : "default";
        const cwd = typeof parsed.cwd === "string" ? parsed.cwd : "";
        const acpxRecordId = typeof parsed.acpxRecordId === "string" ? parsed.acpxRecordId : undefined;
        if (!action || !agent) {
          res.writeHead(400, { "content-type": "application/json" }).end(JSON.stringify({ message: "Missing action or agent" }));
          return;
        }
        service.executeSessionAction({ action, agent, sessionKey, cwd, acpxRecordId }).then((outcome) => {
          if (outcome.ok) {
            res.writeHead(200, { "content-type": "application/json" }).end(JSON.stringify({ ok: true }));
          } else {
            res.writeHead(outcome.statusCode, { "content-type": "application/json" }).end(JSON.stringify({ message: outcome.message ?? "Action failed" }));
          }
        }, (err) => {
          const message = err instanceof Error ? err.message : String(err);
          res.writeHead(500, { "content-type": "application/json" }).end(JSON.stringify({ message }));
        });
      }, () => {
        res.writeHead(400, { "content-type": "application/json" }).end(JSON.stringify({ message: "Invalid JSON body" }));
      });
      return;
    }
    res.writeHead(404, { "content-type": "application/json" }).end("{}");
  });
}
var isEntrypoint = typeof process.argv[1] === "string" && import.meta.url === pathToFileURL(process.argv[1]).href;
function startDirectoryInvalidationWatchers(onChanged, debounceMs = 200) {
  const dirs = [
    { source: "sessions", dir: defaultAcpxSessionsDir() },
    { source: "live", dir: defaultLiveRegistryDir() }
  ];
  const watchers = [];
  let timer = null;
  let lastSource = "sessions";
  const schedule = (source) => {
    lastSource = source;
    if (timer)
      clearTimeout(timer);
    timer = setTimeout(() => {
      timer = null;
      onChanged(lastSource);
    }, debounceMs);
  };
  for (const { source, dir } of dirs) {
    try {
      if (!existsSync4(dir))
        mkdirSync2(dir, { recursive: true });
      const watcher = watch(dir, { persistent: false }, (_eventType, filename) => {
        if (filename && typeof filename === "string" && !filename.endsWith(".json"))
          return;
        schedule(source);
      });
      watcher.on("error", () => {});
      watchers.push(watcher);
    } catch {}
  }
  return () => {
    if (timer)
      clearTimeout(timer);
    for (const watcher of watchers) {
      try {
        watcher.close();
      } catch {}
    }
  };
}
if (isEntrypoint) {
  const port = Number(process.env.OPENCHAMBER_SERVICE_PORT);
  const token = process.env.OPENCHAMBER_SERVICE_TOKEN ?? "";
  if (!Number.isFinite(port) || port <= 0 || !token) {
    process.stderr.write(`[openchamber-acpx service] Missing OPENCHAMBER_SERVICE_PORT or OPENCHAMBER_SERVICE_TOKEN
`);
    process.exit(1);
  }
  const service = new AcpStatusService;
  const server = createStatusHttpServer(service, token);
  server.listen(port, "127.0.0.1");
  const serviceHost = createServiceHost({ env: process.env });
  if (serviceHost) {
    const stopWatchers = startDirectoryInvalidationWatchers((source) => {
      serviceHost.emit("sessions-changed", { source }).catch(() => {});
    });
    server.once("close", stopWatchers);
  }
}
export {
  AcpStatusService,
  createStatusHttpServer
};
