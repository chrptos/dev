import { z } from "zod";

export async function readJson(req: Request): Promise<unknown> {
  try {
    return await req.json();
  } catch {
    return undefined;
  }
}

export function badRequest(error: z.ZodError): Response {
  return Response.json({ error: "invalid_request", issues: z.flattenError(error) }, { status: 400 });
}

export function notFound(): Response {
  return Response.json({ error: "not_found" }, { status: 404 });
}
