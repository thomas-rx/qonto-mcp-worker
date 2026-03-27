import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { type QontoClient, toText } from "../client.js";

export function registerTransactionTools(server: McpServer, client: QontoClient) {
  server.tool(
    "get_qonto_transactions",
    "List transactions for a bank account",
    {
      bank_account_id: z.string().describe("The bank account ID (slug)"),
      status: z.array(z.enum(["pending", "reversed", "declined", "completed"])).optional(),
      updated_at_from: z.string().optional().describe("ISO 8601 datetime"),
      updated_at_to: z.string().optional().describe("ISO 8601 datetime"),
      settled_at_from: z.string().optional().describe("ISO 8601 datetime"),
      settled_at_to: z.string().optional().describe("ISO 8601 datetime"),
      emitted_at_from: z.string().optional().describe("ISO 8601 datetime"),
      emitted_at_to: z.string().optional().describe("ISO 8601 datetime"),
      sort_by: z.string().optional().describe("e.g. updated_at:asc"),
      current_page: z.number().int().positive().optional(),
      per_page: z.number().int().min(1).max(100).optional(),
      includes: z.array(z.enum(["vat_details", "labels", "attachments"])).optional(),
    },
    async ({ bank_account_id, includes, ...params }) =>
      toText(
        await client.get("/v2/transactions", {
          bank_account_id,
          "includes[]": includes,
          ...params,
        }),
      ),
  );

  server.tool(
    "get_qonto_transaction",
    "Get a single transaction by ID",
    {
      transaction_id: z.string(),
      includes: z.array(z.enum(["vat_details", "labels", "attachments"])).optional(),
    },
    async ({ transaction_id, includes }) =>
      toText(
        await client.get(`/v2/transactions/${transaction_id}`, {
          "includes[]": includes,
        }),
      ),
  );

  server.tool(
    "list_qonto_transaction_attachments",
    "List attachments linked to a transaction",
    {
      transaction_id: z.string(),
      page: z.number().int().positive().optional(),
      per_page: z.number().int().min(1).max(100).optional(),
    },
    async ({ transaction_id, ...params }) =>
      toText(await client.get(`/v2/transactions/${transaction_id}/attachments`, params)),
  );
}
