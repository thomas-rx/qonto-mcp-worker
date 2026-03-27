import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { type QontoClient, toText } from "../client.js";

const invoicePagination = {
  current_page: z.number().int().positive().optional(),
  per_page: z.number().int().min(1).max(100).optional(),
};

const dateRange = {
  created_at_from: z.string().optional().describe("ISO 8601 datetime"),
  created_at_to: z.string().optional().describe("ISO 8601 datetime"),
};

export function registerInvoiceTools(server: McpServer, client: QontoClient) {
  server.tool(
    "get_client_invoices",
    "List client (outgoing) invoices",
    {
      ...invoicePagination,
      ...dateRange,
      status: z
        .enum(["draft", "pending", "paid", "canceled", "unpaid"])
        .optional(),
    },
    async (params) => toText(await client.get("/v2/client_invoices", params)),
  );

  server.tool(
    "get_supplier_invoices",
    "List supplier (incoming) invoices",
    {
      ...invoicePagination,
      ...dateRange,
      status: z
        .enum(["pending", "scheduled", "paid", "canceled"])
        .optional(),
    },
    async (params) => toText(await client.get("/v2/supplier_invoices", params)),
  );

  server.tool(
    "get_credit_notes",
    "List credit notes",
    {
      ...invoicePagination,
      ...dateRange,
    },
    async (params) => toText(await client.get("/v2/credit_notes", params)),
  );
}
