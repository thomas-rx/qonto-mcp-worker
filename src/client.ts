type QueryValue = string | number | boolean | string[] | undefined;

export class QontoClient {
  private baseUrl: string;
  private headers: Record<string, string>;

  constructor(env: Env) {
    this.baseUrl = (env.QONTO_THIRDPARTY_HOST ?? "https://thirdparty.qonto.com").replace(/\/$/, "");
    this.headers = {
      Accept: "application/json",
      Authorization: `${env.QONTO_ORGANIZATION_ID}:${env.QONTO_API_KEY}`,
    };
    if (env.QONTO_STAGING_TOKEN) {
      this.headers["X-Qonto-Staging-Token"] = env.QONTO_STAGING_TOKEN;
    }
  }

  async get(path: string, params?: Record<string, QueryValue>): Promise<unknown> {
    const url = new URL(`${this.baseUrl}${path}`);
    if (params) {
      for (const [key, value] of Object.entries(params)) {
        if (value === undefined || value === null) continue;
        if (Array.isArray(value)) {
          for (const v of value) url.searchParams.append(`${key}[]`, v);
        } else {
          url.searchParams.append(key, String(value));
        }
      }
    }

    const res = await fetch(url.toString(), { headers: this.headers });
    if (!res.ok) {
      const body = await res.text();
      throw new Error(`Qonto API ${res.status}: ${body}`);
    }
    return res.json();
  }
}

export function toText(data: unknown): { content: [{ type: "text"; text: string }] } {
  return { content: [{ type: "text", text: JSON.stringify(data, null, 2) }] };
}
