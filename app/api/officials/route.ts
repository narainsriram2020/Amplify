import { NextRequest, NextResponse } from "next/server";

export const runtime = "nodejs";

export type Official = {
  name: string;
  office: string;
  level: "local" | "state" | "federal" | "unknown";
  party?: string;
  phones?: string[];
  emails?: string[];
  urls?: string[];
  address?: string;
};

type CivicOffice = {
  name: string;
  divisionId: string;
  levels?: string[];
  roles?: string[];
  officialIndices: number[];
};

type CivicOfficial = {
  name: string;
  party?: string;
  phones?: string[];
  emails?: string[];
  urls?: string[];
  address?: Array<{
    line1?: string;
    city?: string;
    state?: string;
    zip?: string;
  }>;
};

type CivicResponse = {
  offices?: CivicOffice[];
  officials?: CivicOfficial[];
  error?: { message?: string };
};

function classifyLevel(levels?: string[]): Official["level"] {
  if (!levels || levels.length === 0) return "unknown";
  const l = levels[0];
  if (l === "locality" || l === "subLocality1" || l === "subLocality2" || l === "regional")
    return "local";
  if (l === "administrativeArea1" || l === "administrativeArea2") return "state";
  if (l === "country" || l === "international") return "federal";
  return "unknown";
}

function formatAddress(addr?: CivicOfficial["address"]): string | undefined {
  if (!addr || addr.length === 0) return undefined;
  const a = addr[0];
  return [a.line1, a.city, a.state, a.zip].filter(Boolean).join(", ");
}

export async function POST(req: NextRequest) {
  let address: string;
  try {
    const body = await req.json();
    address = (body.address ?? "").toString().trim();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  if (!address) {
    return NextResponse.json({ error: "Address is required" }, { status: 400 });
  }

  const key = process.env.GOOGLE_CIVIC_API_KEY;
  if (!key) {
    return NextResponse.json({
      officials: [],
      note:
        "GOOGLE_CIVIC_API_KEY not configured — testimony will address the governing body generically.",
    });
  }

  const url = new URL(
    "https://civicinfo.googleapis.com/civicinfo/v2/representatives"
  );
  url.searchParams.set("address", address);
  url.searchParams.set("key", key);

  try {
    const resp = await fetch(url.toString(), { cache: "no-store" });
    const data = (await resp.json()) as CivicResponse;

    if (!resp.ok) {
      const msg = data.error?.message ?? `Civic API error (${resp.status})`;
      // Google permanently blocked the representatives endpoint — silently
      // fall back to the generic addressee so users don't see a scary warning.
      const isBlocked = /blocked|deprecated|disabled/i.test(msg);
      return NextResponse.json({
        officials: [],
        note: isBlocked ? undefined : msg,
      });
    }

    const offices = data.offices ?? [];
    const officials = data.officials ?? [];
    const result: Official[] = [];

    for (const office of offices) {
      const level = classifyLevel(office.levels);
      for (const idx of office.officialIndices) {
        const o = officials[idx];
        if (!o) continue;
        result.push({
          name: o.name,
          office: office.name,
          level,
          party: o.party,
          phones: o.phones,
          emails: o.emails,
          urls: o.urls,
          address: formatAddress(o.address),
        });
      }
    }

    // Prioritize local officials (council, mayor, planning board, etc.)
    result.sort((a, b) => {
      const order = { local: 0, state: 1, federal: 2, unknown: 3 };
      return order[a.level] - order[b.level];
    });

    return NextResponse.json({ officials: result });
  } catch (err) {
    const msg = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json({ officials: [], note: `Lookup failed: ${msg}` });
  }
}
