import { JobConsole } from "../../../../components/jobs/JobConsole.tsx";

export default async function ConsolePage({ params }: PageProps<"/jobs/[id]">) {
  const { id } = await params;
  return <JobConsole id={id} />;
}
