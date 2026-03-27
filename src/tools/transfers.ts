import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { type QontoClient, toText } from "../client.js";

export function registerTransferTools(server: McpServer, client: QontoClient) {
  server.tool(
    "list_qonto_external_transfers",
    "List external transfers",
    {
      beneficiary_ids: z.array(z.string()).optional(),
      status: z
        .array(z.enum(["pending", "processing", "declined", "canceled", "settled"]))
        .optional(),
      scheduled_date_from: z.string().optional().describe("ISO 8601 date"),
      scheduled_date_to: z.string().optional().describe("ISO 8601 date"),
      updated_at_from: z.string().optional().describe("ISO 8601 datetime"),
      updated_at_to: z.string().optional().describe("ISO 8601 datetime"),
      sort_by: z.string().optional().describe("e.g. updated_at:desc"),
      current_page: z.number().int().positive().optional(),
      per_page: z.number().int().min(1).max(100).optional(),
    },
    async ({ beneficiary_ids, status, ...params }) =>
      toText(
        await client.get("/v2/external_transfers", {
          "beneficiary_ids[]": beneficiary_ids,
          "status[]": status,
          ...params,
        }),
      ),
  );

  server.tool(
    "get_qonto_external_transfer",
    "Get a single external transfer by ID",
    { transfer_id: z.string() },
    async ({ transfer_id }) =>
      toText(await client.get(`/v2/external_transfers/${transfer_id}`)),
  );
}
