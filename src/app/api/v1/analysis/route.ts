import { handleAnalysisPost } from "@/lib/ai/handler";

export const runtime = "nodejs";

export async function POST(request: Request) {
  return handleAnalysisPost(request);
}
