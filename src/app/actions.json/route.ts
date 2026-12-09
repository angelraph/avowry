import { ACTIONS_CORS, actionOptions } from "@/lib/actions";
import { NextResponse } from "next/server";

/** Tells Blink clients which Avowry links are Solana Actions. */
export function GET() {
  return NextResponse.json(
    {
      rules: [
        { pathPattern: "/v/*", apiPath: "/api/actions/statement/*" },
        { pathPattern: "/c/*", apiPath: "/api/actions/confirm/*" },
        { pathPattern: "/a/*", apiPath: "/api/actions/request/*" },
        { pathPattern: "/api/actions/**", apiPath: "/api/actions/**" },
      ],
    },
    { headers: ACTIONS_CORS },
  );
}

export const OPTIONS = actionOptions;
