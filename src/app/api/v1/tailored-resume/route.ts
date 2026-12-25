import { handleTailoredResume } from "@/lib/ai/tailored-resume";
export const runtime = "nodejs";
export function POST(request: Request) {
  return handleTailoredResume(request);
}
