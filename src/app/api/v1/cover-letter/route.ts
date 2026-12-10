import { handleLetter } from "@/lib/ai/letter";
export const runtime = "nodejs";
export function POST(request: Request) {
  return handleLetter(request);
}
