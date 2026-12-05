import type { AcpElicitationRequest, AcpElicitationResponse } from 'acpx/runtime';

export interface OpenCodeFormOption {
  readonly value: string;
  readonly label: string;
  readonly description?: string;
}

export type OpenCodeFormField =
  | {
      readonly key: string;
      readonly type: 'string';
      readonly title?: string;
      readonly description?: string;
      readonly required?: boolean;
      readonly format?: 'email' | 'uri' | 'date' | 'date-time';
      readonly minLength?: number;
      readonly maxLength?: number;
      readonly default?: string;
      readonly options?: readonly OpenCodeFormOption[];
      readonly custom?: boolean;
    }
  | {
      readonly key: string;
      readonly type: 'number' | 'integer';
      readonly title?: string;
      readonly description?: string;
      readonly required?: boolean;
      readonly minimum?: number;
      readonly maximum?: number;
      readonly default?: number;
    }
  | {
      readonly key: string;
      readonly type: 'boolean';
      readonly title?: string;
      readonly description?: string;
      readonly required?: boolean;
      readonly default?: boolean;
    }
  | {
      readonly key: string;
      readonly type: 'multiselect';
      readonly title?: string;
      readonly description?: string;
      readonly required?: boolean;
      readonly options: readonly OpenCodeFormOption[];
      readonly minItems?: number;
      readonly maxItems?: number;
      readonly custom?: boolean;
      readonly default?: readonly string[];
    };

interface RawSchemaProperty {
  readonly type?: string;
  readonly title?: string;
  readonly description?: string;
  readonly format?: string;
  readonly minLength?: number;
  readonly maxLength?: number;
  readonly minimum?: number;
  readonly maximum?: number;
  readonly minItems?: number;
  readonly maxItems?: number;
  readonly default?: unknown;
  readonly enum?: readonly string[];
  readonly enumNames?: readonly string[];
  readonly oneOf?: ReadonlyArray<{ readonly const: string; readonly title?: string }>;
  readonly items?: {
    readonly enum?: readonly string[];
    readonly anyOf?: ReadonlyArray<{ readonly const: string; readonly title?: string }>;
  };
}

const MACHINE_TITLE_RE = /^(boolean|string|number|integer|array|object)(\s+with\b.*|\s+in\b.*)?$/i;

function pickFieldTitle(key: string, prop: RawSchemaProperty): string {
  if (prop.title && !MACHINE_TITLE_RE.test(prop.title.trim())) return prop.title;
  return prop.description ?? key;
}

function toStringFormat(format: string | undefined): 'email' | 'uri' | 'date' | 'date-time' | undefined {
  if (format === 'email' || format === 'uri' || format === 'date' || format === 'date-time') {
    return format;
  }
  return undefined;
}

export function elicitationSchemaToFormFields(request: AcpElicitationRequest): OpenCodeFormField[] {
  if (request.mode !== 'form') return [];
  const schema = request.requestedSchema as
    | { readonly properties?: Record<string, RawSchemaProperty>; readonly required?: readonly string[] }
    | undefined;
  const props = schema?.properties;
  if (!props || typeof props !== 'object') return [];
  const requiredSet = new Set(schema.required ?? []);
  const fields: OpenCodeFormField[] = [];

  for (const [key, prop] of Object.entries(props)) {
    if (!prop || typeof prop !== 'object') continue;
    const title = pickFieldTitle(key, prop);
    const description = prop.description === title ? undefined : prop.description;
    const required = requiredSet.has(key) ? true : undefined;

    switch (prop.type) {
      case 'boolean':
        fields.push({
          key,
          type: 'boolean',
          title,
          description,
          required,
          default: typeof prop.default === 'boolean' ? prop.default : undefined,
        });
        break;
      case 'number':
      case 'integer':
        fields.push({
          key,
          type: prop.type,
          title,
          description,
          required,
          minimum: typeof prop.minimum === 'number' ? prop.minimum : undefined,
          maximum: typeof prop.maximum === 'number' ? prop.maximum : undefined,
          default: typeof prop.default === 'number' ? prop.default : undefined,
        });
        break;
      case 'array': {
        const options: OpenCodeFormOption[] = Array.isArray(prop.items?.anyOf)
          ? prop.items.anyOf.map((item) => ({ value: item.const, label: item.title ?? item.const }))
          : Array.isArray(prop.items?.enum)
            ? prop.items.enum.map((value) => ({ value, label: value }))
            : [];
        fields.push({
          key,
          type: 'multiselect',
          title,
          description,
          required,
          options,
          minItems: typeof prop.minItems === 'number' ? prop.minItems : undefined,
          maxItems: typeof prop.maxItems === 'number' ? prop.maxItems : undefined,
          custom: false,
          default: Array.isArray(prop.default)
            ? prop.default.filter((item): item is string => typeof item === 'string')
            : undefined,
        });
        break;
      }
      case 'string':
      default: {
        const options: OpenCodeFormOption[] | undefined = Array.isArray(prop.oneOf)
          ? prop.oneOf.map((item) => ({ value: item.const, label: item.title ?? item.const }))
          : Array.isArray(prop.enum)
            ? prop.enum.map((value, idx) => ({
                value,
                label: prop.enumNames?.[idx] ?? value,
              }))
            : undefined;
        fields.push({
          key,
          type: 'string',
          title,
          description,
          required,
          format: toStringFormat(prop.format),
          minLength: typeof prop.minLength === 'number' ? prop.minLength : undefined,
          maxLength: typeof prop.maxLength === 'number' ? prop.maxLength : undefined,
          default: typeof prop.default === 'string' ? prop.default : undefined,
          options,
          custom: options ? false : undefined,
        });
        break;
      }
    }
  }
  return fields;
}

export interface SessionFormDomain {
  create(input: {
    readonly sessionID: string;
    readonly title: string;
    readonly metadata?: Record<string, unknown>;
    readonly fields: readonly [OpenCodeFormField, ...OpenCodeFormField[]];
  }): Promise<{ readonly id: string }>;
  get(input: {
    readonly sessionID: string;
    readonly formID: string;
  }): Promise<{
    readonly id: string;
    readonly state:
      | { readonly status: 'pending' }
      | { readonly status: 'answered'; readonly answer: Record<string, unknown> }
      | { readonly status: 'cancelled'; readonly message?: string };
  }>;
  cancel(input: { readonly sessionID: string; readonly formID: string; readonly message?: string }): Promise<void>;
}

export async function runSessionElicitation(
  formDomain: SessionFormDomain | undefined,
  sessionID: string,
  titlePrefix: string,
  request: AcpElicitationRequest,
  signal: AbortSignal,
): Promise<AcpElicitationResponse> {
  if (!formDomain || typeof formDomain.create !== 'function') {
    return { action: 'cancel' };
  }
  const fields = elicitationSchemaToFormFields(request);
  const first = fields[0];
  if (!first) {
    return request.mode === 'form' ? { action: 'accept', content: {} } : { action: 'decline' };
  }
  const created = await formDomain.create({
    sessionID,
    title: `${titlePrefix}: ${request.message}`,
    metadata: { kind: 'acp-elicitation', message: request.message },
    fields: [first, ...fields.slice(1)],
  });

  const onAbort = () => {
    void formDomain
      .cancel({ sessionID, formID: created.id, message: 'ACP turn cancelled' })
      .catch(() => {});
  };
  signal.addEventListener('abort', onAbort, { once: true });

  try {
    while (!signal.aborted) {
      const detail = await formDomain.get({ sessionID, formID: created.id });
      if (detail.state.status === 'answered') {
        const content: Record<string, string | number | boolean | string[]> = {};
        for (const [k, v] of Object.entries(detail.state.answer)) {
          if (
            typeof v === 'string' ||
            typeof v === 'number' ||
            typeof v === 'boolean' ||
            (Array.isArray(v) && v.every((item) => typeof item === 'string'))
          ) {
            content[k] = v;
          }
        }
        return { action: 'accept', content };
      }
      if (detail.state.status === 'cancelled') {
        return { action: 'cancel' };
      }
      await new Promise((resolve) => setTimeout(resolve, 250));
    }
    return { action: 'cancel' };
  } finally {
    signal.removeEventListener('abort', onAbort);
  }
}
