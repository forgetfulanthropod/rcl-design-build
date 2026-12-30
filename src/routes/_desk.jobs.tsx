import { createFileRoute } from "@tanstack/react-router";
import { JobsView } from "@/components/desk-views";
import { useDesk } from "@/components/desk-context";

// Job board (archive, RFIs, change orders, milestones, daily logs, takeoff). URL only — not in the nav.
export const Route = createFileRoute("/_desk/jobs")({ component: JobsRoute });

function JobsRoute() {
  const { ready, commit } = useDesk();
  return <JobsView data={ready} commit={commit} />;
}
