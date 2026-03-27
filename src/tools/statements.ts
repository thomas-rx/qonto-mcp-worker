import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { type QontoClient, toText } from "../client.js";

export function registerStatementTools(server: McpServer, client: QontoClient) {
  server.tool(
    "get_statements",
    "List bank statements",
    {
      current_page: z.number().int().positive().optional(),
      per_page: z.number().int().min(1).max(100).optional(),
      created_at_from: z.string().optional().describe("ISO 8601 datetime"),
      created_at_to: z.string().optional().describe("ISO 8601 datetime"),
    },
    async (params) => toText(await client.get("/v2/statements", params)),
  );

  server.tool(
    "download_statement",
    "Get the download URL for a bank statement PDF",
    { statement_id: z.string() },
    async ({ statement_id }) =>
      toText(await client.get(`/v2/statements/${statement_id}/download`)),
  );
}
