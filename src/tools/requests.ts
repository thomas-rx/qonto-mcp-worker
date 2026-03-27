import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { type QontoClient, toText } from "../client.js";

export function registerRequestTools(server: McpServer, client: QontoClient) {
  server.tool(
    "get_requests",
    "List pending/processed requests (expense claims, transfers, etc.)",
    {
      current_page: z.number().int().positive().optional(),
      per_page: z.number().int().min(1).max(100).optional(),
      status: z.enum(["pending", "approved", "declined", "canceled"]).optional(),
      created_at_from: z.string().optional().describe("ISO 8601 datetime"),
      created_at_to: z.string().optional().describe("ISO 8601 datetime"),
    },
    async (params) => toText(await client.get("/v2/requests", params)),
  );

  server.tool(
    "get_request",
    "Get a single request by ID",
    { request_id: z.string() },
    async ({ request_id }) =>
      toText(await client.get(`/v2/requests/${request_id}`)),
  );
}
