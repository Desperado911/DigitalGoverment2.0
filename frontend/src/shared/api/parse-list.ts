import { z } from "zod";

const paginatedEnvelopeSchema = z.object({
  results: z.array(z.unknown()),
  count: z.number().optional(),
});

export function parseList<T>(schema: z.ZodType<T>, payload: unknown): T[] {
  if (Array.isArray(payload)) {
    return z.array(schema).parse(payload);
  }

  const envelope = paginatedEnvelopeSchema.safeParse(payload);
  if (envelope.success) {
    return z.array(schema).parse(envelope.data.results);
  }

  throw new Error("Список с сервера пришёл в неожиданном формате.");
}
