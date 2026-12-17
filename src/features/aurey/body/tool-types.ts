/** A tool Aurey's model may call. */
export type AureyToolSpec = {
  name: string;
  description: string;
  /** JSON Schema with lowercase type names, as OpenAI-compatible APIs expect. */
  parameters: Record<string, unknown>;
};

/** A call the model made to one of those tools, with its arguments already parsed. */
export type AureyToolCall = { name: string; args: Record<string, unknown> };
