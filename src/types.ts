import {
  type InferOutput,
  object,
  string,
  number,
  boolean,
  array,
  nullable,
  optional,
} from "valibot";

// ─── output types ────────────────────────────────────────────────────────

export type Model = {
  id: string;
  name: string;
  providers: Provider[];
  /** Singularity Index by reasoning effort ("default" when SI has no effort profile) */
  si?: Record<string, number>;
  token_use_direct?: number;
  token_use_thinking?: number;
};

export type Provider = {
  provider: string;
  model_id: string;
  context_length: number;
  per_mtok?: { prompt: number; completion: number };
  input_modalities: string[];
  output_modalities: string[];
  tps: number | null;
  ttfb: number | null;
  cost_multiplier?: number;
  reasoning_efforts: (string | null)[];
  note?: string;
  extra?: Record<string, unknown>;
};

// ─── API response schemas ────────────────────────────────────────────────

// OpenRouter's native reasoning metadata: whether reasoning can be turned
// off (mandatory) and which effort levels the model accepts.
const ORReasoningSchema = object({
  mandatory: boolean(),
  supported_efforts: optional(array(string())),
  default_effort: optional(nullable(string())),
  default_enabled: optional(nullable(boolean())),
});

export const ORModelSchema = object({
  id: string(),
  name: string(),
  context_length: number(),
  architecture: object({
    input_modalities: array(string()),
    output_modalities: array(string()),
  }),
  pricing: object({
    prompt: string(),
    completion: string(),
  }),
  reasoning: optional(nullable(ORReasoningSchema)),
});
export type ORModel = InferOutput<typeof ORModelSchema>;

export const GroqModelSchema = object({
  id: string(),
  context_window: number(),
});
export type GroqModel = InferOutput<typeof GroqModelSchema>;

export const GoogleModelSchema = object({
  name: string(),
  inputTokenLimit: number(),
  supportedGenerationMethods: array(string()),
});
export type GoogleModel = InferOutput<typeof GoogleModelSchema>;

const ThroughputSchema = object({
  p50: number(),
});

const LatencySchema = object({
  p50: number(),
});

export const EndpointDataSchema = object({
  model_id: string(),
  tag: string(),
  context_length: number(),
  pricing: object({
    prompt: string(),
    completion: string(),
  }),
  quantization: string(),
  throughput_last_30m: nullable(ThroughputSchema),
  latency_last_30m: nullable(LatencySchema),
});
export type EndpointData = InferOutput<typeof EndpointDataSchema>;

// ─── wrapper schemas for API responses ───────────────────────────────────

export const ORResponseSchema = object({ data: array(ORModelSchema) });
export const HackClubStatusSchema = object({
  balanceRemaining: number(),
  dailyKeyUsageRemaining: number(),
});
export const GroqResponseSchema = object({ data: array(GroqModelSchema) });
export const GoogleResponseSchema = object({
  models: array(GoogleModelSchema),
});
export const EndpointArraySchema = array(EndpointDataSchema);
// https://openrouter.ai/api/v1/endpoints/zdr — every zero-data-retention
// endpoint, identified by (model_id, tag)
export const ZDRResponseSchema = object({
  data: array(object({ model_id: string(), tag: string() })),
});
