import { NextResponse } from "next/server";
import { getOpenApiDocument } from "@/lib/openapi/document";

export const GET = () => NextResponse.json(getOpenApiDocument());
