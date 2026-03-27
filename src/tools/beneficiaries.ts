import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { z } from "zod";
import { type QontoClient, toText } from "../client.js";

export function registerBeneficiaryTools(server: McpServer, client: QontoClient) {
  server.tool(
    "list_qonto_beneficiaries",
    "List external transfer beneficiaries",
    {
      ibans: z.array(z.string()).optional(),
      status: z.array(z.enum(["pending", "validated", "declined"])).optional(),
      trusted: z.boolean().optional(),
      created_at_from: z.string().optional().describe("ISO 8601 datetime"),
      created_at_to: z.string().optional().describe("ISO 8601 datetime"),
      updated_at_from: z.string().optional().describe("ISO 8601 datetime"),
      updated_at_to: z.string().optional().describe("ISO 8601 datetime"),
      sort_by: z.string().optional().describe("e.g. created_at:desc"),
      page: z.number().int().positive().optional(),
      per_page: z.number().int().min(1).max(100).optional(),
    },
    async ({ ibans, status, ...params }) =>
      toText(
        await client.get("/v2/beneficiaries", {
          "ibans[]": ibans,
          "status[]": status,
          ...params,
        }),
      ),
  );

  server.tool(
    "get_qonto_beneficiary",
    "Get a single beneficiary by ID",
    { beneficiary_id: z.string() },
    async ({ beneficiary_id }) =>
      toText(await client.get(`/v2/beneficiaries/${beneficiary_id}`)),
  );
}
