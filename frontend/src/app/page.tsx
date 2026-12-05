import Workspace from "@/components/Workspace";
import { samplesAvailable } from "@/lib/samples";
export const dynamic = "force-dynamic";
export default async function Page() {
  return <Workspace hasSamples={await samplesAvailable()} />;
}
