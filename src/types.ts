// Shared TypeScript types mirroring the backend domain models.

export interface Schema {
  name: string;
  display_name: string;
  fields: SchemaField[];
  /** Whether to include a created_at system field (TIMESTAMPTZ, auto-set on insert). */
  with_created_at?: boolean;
  /** Whether to include an updated_at system field (TIMESTAMPTZ, auto-set on update). */
  with_updated_at?: boolean;
  /** Whether content entries support draft/published/archived status. */
  with_draft_publish?: boolean;
  /** Whether to include a deleted_at soft-delete column. */
  with_soft_delete?: boolean;
  /** Whether to support per-row localization. */
  with_localization?: boolean;
  /**
   * Which transports serve this schema, and in which direction. Absent, or an
   * absent key inside it, is read-write: a schema that names no transports is
   * served over all of them.
   */
  transports?: SchemaTransports;
  /**
   * Indexes over two or more fields, each built as a field's own index is.
   * One marked unique refuses a second entry holding the same values in all
   * of its fields.
   */
  indexes?: SchemaIndex[];
  /**
   * The version of the definition format. A read answers 1, and a save takes
   * it absent or 1.
   */
  format_version?: number;
  /** Canvas position : stored client-side in localStorage. */
  _pos?: { x: number; y: number };
}

/** An index a schema declares over two or more of its fields, in the order given. */
export interface SchemaIndex {
  fields: string[];
  /** Refuses a second entry holding the same values in all of the fields. */
  unique?: boolean;
}

/** A transport a schema can be served over. */
export type TransportName = "rest" | "graphql" | "grpc";

/**
 * How far a transport may reach into a schema. `off` removes it from that
 * transport entirely rather than leaving an endpoint that refuses every call.
 */
export type TransportMode = "rw" | "r" | "w" | "off";

/**
 * Per-transport exposure. An unknown transport name or mode is refused by the
 * server rather than ignored, because the default is permissive and a typo
 * would otherwise leave a schema published over the transport it names.
 */
export type SchemaTransports = Partial<Record<TransportName, TransportMode>>;

export interface SchemaField {
  /** Client-side stable id for drag-and-drop : not sent to the server. */
  id?: string;
  name: string;
  field_type: FieldType;
  required: boolean;
  unique: boolean;
  indexed: boolean;
  default?: unknown;
  relation_to?: string;
  /** 'belongs_to' (FK on this table) | 'has_one' | 'has_many' | 'many_to_many' (pivot table). */
  relation_type?: "belongs_to" | "has_one" | "has_many" | "many_to_many";
  /** Override the auto-generated pivot table name (many_to_many only). */
  relation_through?: string;
  /** Override the auto-generated FK column name (belongs_to only). */
  relation_fk_name?: string;
  /** Set by the server : these fields cannot be edited or removed in the UI. */
  system?: boolean;
  /**
   * The field's value is translated per locale.
   *
   * It generates no column. A translation is stored once per entry and locale,
   * so marking a field changes nothing about the content table.
   *
   * Only free text carries it: text, rich_text and url. A translated number is
   * a different number and a translated relation points at something that does
   * not exist, so the server refuses the mark on any other type and on any
   * unique field rather than ignoring it.
   */
  localized?: boolean;
  /** Total significant digits of a decimal field. */
  precision?: number;
  /** Digits after the point of a decimal field. 0 is a valid scale. */
  scale?: number;
  /**
   * Tells a person what to put in the field. A form that edits an entry shows
   * it under the field, and an assistant that fills the field follows it. The
   * server refuses more than 500 characters, and refuses it on a system field.
   */
  help_text?: string;
  /**
   * Keeps the field away from every AI provider: an assistant never reads its
   * value and never fills it. The server refuses it on a system field.
   */
  no_ai?: boolean;
  /**
   * The values a text field may hold, so a form can offer them as a choice.
   * The server refuses a write holding any other value.
   */
  options?: string[];
  /**
   * The text field a slug field is built from when a create leaves the slug
   * empty. An update never rebuilds it, so an address built from the slug
   * keeps working.
   */
  source?: string;
  /**
   * Fixes the value once the entry exists: a create may set it or take its
   * default, and the server refuses an update that changes it.
   */
  read_only?: boolean;
  /**
   * What a json field holds: an object with these fields, or a list of such
   * objects when `repeatable`. The server checks every write against them.
   */
  fields?: SchemaField[];
  /** Makes a json field with `fields` hold a list of objects rather than one. */
  repeatable?: boolean;
}

/**
 * The type of a schema field.
 *
 * An integer value arrives as a JSON number holding a 64-bit integer.
 * `JSON.parse` reads it as a double, so a value past 2^53 loses precision.
 *
 * A decimal value arrives as a string with exactly `scale` digits after the
 * point, such as "19.90", so no digit is lost on the way.
 *
 * A slug value is lowercase letters and digits joined by single hyphens, and
 * the server refuses any other.
 */
export type FieldType =
  | "text"
  | "rich_text"
  | "number"
  | "integer"
  | "decimal"
  | "boolean"
  | "date"
  | "datetime"
  | "json"
  | "relation"
  | "media"
  | "email"
  | "url"
  | "uid"
  | "slug";

export interface Content {
  id: string;
  slug?: string;
  status?: string;
  data: Record<string, unknown>;
  tenant_id?: string;
  created_at: string;
  updated_at: string;
  /**
   * The locale `data` was served in, when the read named one (the `locale`
   * parameter or Accept-Language) and the localization plugin answered.
   */
  resolved_locale?: string;
}

export interface APIKey {
  id: string;
  name: string;
  roles: string[];
  schemas: string[];
  enabled: boolean;
  monthly_limit: number;
  created_at: string;
  expires_at: string | null;
}

export interface CreateAPIKeyResponse extends APIKey {
  raw_key: string;
}

export interface Webhook {
  id: string;
  name: string;
  url: string;
  /** Subset of: before_create | after_create | before_update | after_update | before_delete | after_delete. */
  events: string[];
  /** Empty array = all schemas. */
  schemas: string[];
  enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface WebhookTestResult {
  success: boolean;
  status_code: number;
  message: string;
}

export interface WebhookDelivery {
  id: string;
  webhook_id: string;
  event_type: string;
  schema_name: string;
  status_code?: number;
  success: boolean;
  duration_ms?: number;
  request_body: string;
  error?: string;
  attempted_at: string;
  retry_count: number;
  next_retry_at?: string;
}

export interface RetryDeliveryResult {
  success: boolean;
  status_code: number;
  message: string;
  delivery_id: string;
}

export interface RetryConfig {
  id: string;
  webhook_id: string;
  max_attempts: number;
  base_delay_ms: number;
  max_delay_ms: number;
  strategy: "exponential" | "fixed" | "linear";
  enabled: boolean;
  created_at: string;
  updated_at: string;
}

export type RetryConfigInput = Partial<
  Pick<
    RetryConfig,
    "max_attempts" | "base_delay_ms" | "max_delay_ms" | "strategy" | "enabled"
  >
>;

export type DLQStatus = "pending" | "replayed" | "dismissed";

export interface DeadLetter {
  id: string;
  webhook_id: string;
  webhook_name: string;
  webhook_url: string;
  event_type: string;
  schema_name: string;
  request_body: string;
  last_status_code?: number;
  last_error?: string;
  total_attempts: number;
  status: DLQStatus;
  dead_at: string;
  replayed_at?: string;
  created_at: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  limit: number;
  offset: number;
}

export interface WebhookHealthStats {
  webhook_id: string;
  webhook_name: string;
  total_attempts: number;
  success_count: number;
  failed_count: number;
  exhausted_count: number;
  dlq_pending: number;
  average_duration_ms?: number;
  healthy: boolean;
}

export interface GlobalHealthStats {
  total_webhooks: number;
  healthy_webhooks: number;
  unhealthy_webhooks: number;
  pending_retries: number;
  total_dlq: number;
  pending_dlq: number;
}

export interface IncomingWebhook {
  id: string;
  name: string;
  schema_name: string;
  field_map: Record<string, string>;
  enabled: boolean;
  allowed_ips: string[];
  created_at: string;
  updated_at: string;
}

export interface User {
  id: string;
  email: string;
  roles: string[];
  tenant_id: string;
  disabled: boolean;
  created_at: string;
  expires_at?: string | null;
}

export interface ListResponse<T> {
  items: T[];
  total?: number;
}

export interface OAuthProvider {
  id: string;
  name: string;
  client_id: string;
  /** Not returned by the server : only sent on create/update. */
  client_secret?: string;
  issuer_url: string;
  scopes: string[];
  roles_claim: string;
  default_roles: string[];
  enabled: boolean;
  created_at: string;
  updated_at: string;
}

export interface Permission {
  id: string;
  role: string;
  schema_name: string;
  /** Subset of: create | read | update | delete. */
  actions: string[];
  /** Field names stripped from read responses for this role. */
  field_mask: string[];
  created_at: string;
}

/**
 * License entitlement snapshot : mirrors the Go `license.Snapshot` returned by
 * GET /api/admin/entitlements. Drives free-tier UI gating and upgrade prompts.
 */
export interface Entitlements {
  /** Active plan, "free" when unlicensed. */
  plan: string;
  /** License state: free | active | grace | expired. */
  state: string;
  /**
   * Entitled feature names, matched verbatim. These are unprefixed and
   * kebab-case ("audit", "graphql", "cache-redis"): the plugin name, or the
   * SKU minus its "plugin-" prefix. A "feature:"-prefixed id matches nothing.
   */
  features: string[];
  /** Maximum tenants this plan allows. 0 means unlimited. */
  tenant_quota: number;
  /**
   * What renews the license. It is "token" for a signed token, which nothing
   * renews. It is "key" for an opaque key in LYEVE_LICENSE_KEY, which the engine
   * exchanges and which takes precedence. It is "stored_key" for an opaque key a
   * super admin entered, kept encrypted. Absent with no license.
   */
  license_source?: "token" | "key" | "stored_key";
  /** RFC 3339 expiry of the token in force. Absent with no license. */
  expires_at?: string;
  /** Why the last key exchange failed. Never the key or the token. */
  license_error?: string;
  /**
   * The plan in the license module's own words, for display. Absent leaves
   * `plan` to show.
   */
  plan_label?: string;
  /** RFC 3339 time the licensed features stop. Sent only during grace. */
  grace_ends_at?: string;
  /**
   * Feature names an operator took away from the caller's tenant, expanded to
   * every name that falls with them. `features` stays the instance's license,
   * so a feature is usable by this tenant only when it is in `features` and
   * not here. An engine that sends it never sends null.
   */
  withheld?: string[];
  /**
   * Every capacity ceiling the install runs under, by name, where 0 means
   * unlimited. An engine that sends it never sends null, and an install with
   * no ceilings sends an empty object.
   */
  caps?: Record<string, number>;
  /**
   * Whether the build links a license module. An engine new enough to know
   * always sends it, so its absence names an engine too old to say.
   */
  license_module?: boolean;
}
