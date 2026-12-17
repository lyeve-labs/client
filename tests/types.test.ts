import { describe, expect, expectTypeOf, it } from "vitest";
import type {
  Content,
  Entitlements,
  FieldType,
  Schema,
  SchemaField,
  SchemaIndex,
} from "../src/index.js";

describe("Entitlements", () => {
  it("declares the license fields the entitlements route returns", () => {
    expectTypeOf<Entitlements>().toHaveProperty("license_source");
    expectTypeOf<Entitlements["license_source"]>().toEqualTypeOf<
      "token" | "key" | "stored_key" | undefined
    >();
    expectTypeOf<Entitlements["expires_at"]>().toEqualTypeOf<
      string | undefined
    >();
    expectTypeOf<Entitlements["license_error"]>().toEqualTypeOf<
      string | undefined
    >();
  });

  it("declares the tenant, capacity and module fields", () => {
    expectTypeOf<Entitlements["plan_label"]>().toEqualTypeOf<
      string | undefined
    >();
    expectTypeOf<Entitlements["grace_ends_at"]>().toEqualTypeOf<
      string | undefined
    >();
    expectTypeOf<Entitlements["withheld"]>().toEqualTypeOf<
      string[] | undefined
    >();
    expectTypeOf<Entitlements["caps"]>().toEqualTypeOf<
      Record<string, number> | undefined
    >();
    expectTypeOf<Entitlements["license_module"]>().toEqualTypeOf<
      boolean | undefined
    >();
  });

  it("accepts the body an engine sends today", () => {
    const body: Entitlements = {
      plan: "free",
      state: "free",
      features: ["search"],
      withheld: [],
      tenant_quota: 0,
      caps: { "rbac.roles": 3 },
      license_module: false,
    };
    expectTypeOf(body).toMatchTypeOf<Entitlements>();
  });
});

describe("Content", () => {
  it("declares the locale a localized read was served in", () => {
    expectTypeOf<Pick<Content, "resolved_locale">>().toEqualTypeOf<{
      resolved_locale?: string;
    }>();
  });
});

describe("SchemaField", () => {
  it("declares the help text and the No AI mark", () => {
    expectTypeOf<Pick<SchemaField, "help_text" | "no_ai">>().toEqualTypeOf<{
      help_text?: string;
      no_ai?: boolean;
    }>();
  });
});

describe("field catalog", () => {
  it("accepts slug as a field type", () => {
    expectTypeOf<"slug">().toMatchTypeOf<FieldType>();
  });

  it("declares the field keys of the catalog", () => {
    expectTypeOf<
      Pick<
        SchemaField,
        "options" | "source" | "read_only" | "fields" | "repeatable"
      >
    >().toEqualTypeOf<{
      options?: string[];
      source?: string;
      read_only?: boolean;
      fields?: SchemaField[];
      repeatable?: boolean;
    }>();
  });

  it("declares the schema keys of the catalog", () => {
    expectTypeOf<Pick<Schema, "indexes" | "format_version">>().toEqualTypeOf<{
      indexes?: SchemaIndex[];
      format_version?: number;
    }>();
    expectTypeOf<SchemaIndex>().toEqualTypeOf<{
      fields: string[];
      unique?: boolean;
    }>();
  });

  // A definition as the engine answers it, with every key of the catalog.
  const served = `{"name":"orders","display_name":"Orders","fields":[
    {"name":"title","field_type":"text","required":true,"unique":false,"indexed":false},
    {"name":"handle","field_type":"slug","required":false,"unique":true,"indexed":false,"source":"title","read_only":true},
    {"name":"size","field_type":"text","required":false,"unique":false,"indexed":false,"options":["small","medium","large"]},
    {"name":"address","field_type":"json","required":false,"unique":false,"indexed":false,"fields":[
      {"name":"street","field_type":"text","required":true,"unique":false,"indexed":false},
      {"name":"geo","field_type":"json","required":false,"unique":false,"indexed":false,"fields":[
        {"name":"lat","field_type":"number","required":false,"unique":false,"indexed":false}]}]},
    {"name":"items","field_type":"json","required":false,"unique":false,"indexed":false,"repeatable":true,"fields":[
      {"name":"sku","field_type":"text","required":true,"unique":false,"indexed":false}]}],
    "indexes":[{"fields":["title","size"],"unique":true},{"fields":["size","handle"]}],
    "format_version":1}`;

  it("types a served definition without a cast", () => {
    const definition: Schema = {
      name: "orders",
      display_name: "Orders",
      fields: [
        {
          name: "title",
          field_type: "text",
          required: true,
          unique: false,
          indexed: false,
        },
        {
          name: "handle",
          field_type: "slug",
          required: false,
          unique: true,
          indexed: false,
          source: "title",
          read_only: true,
        },
        {
          name: "size",
          field_type: "text",
          required: false,
          unique: false,
          indexed: false,
          options: ["small", "medium", "large"],
        },
        {
          name: "address",
          field_type: "json",
          required: false,
          unique: false,
          indexed: false,
          fields: [
            {
              name: "street",
              field_type: "text",
              required: true,
              unique: false,
              indexed: false,
            },
            {
              name: "geo",
              field_type: "json",
              required: false,
              unique: false,
              indexed: false,
              fields: [
                {
                  name: "lat",
                  field_type: "number",
                  required: false,
                  unique: false,
                  indexed: false,
                },
              ],
            },
          ],
        },
        {
          name: "items",
          field_type: "json",
          required: false,
          unique: false,
          indexed: false,
          repeatable: true,
          fields: [
            {
              name: "sku",
              field_type: "text",
              required: true,
              unique: false,
              indexed: false,
            },
          ],
        },
      ],
      indexes: [
        { fields: ["title", "size"], unique: true },
        { fields: ["size", "handle"] },
      ],
      format_version: 1,
    };
    expect(JSON.parse(served)).toEqual(definition);
  });
});
