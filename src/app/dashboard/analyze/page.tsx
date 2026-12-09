import { PageHeader } from "@/components/ui/primitives";
import { UploadForm } from "@/features/resume/upload-form";
export const metadata = { title: "New analysis" };
export default function Analyze() {
  return (
    <>
      <PageHeader
        title="New analysis"
        description="Pair your résumé with a job description to prepare a match."
      />
      <UploadForm />
    </>
  );
}
