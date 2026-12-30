import { createFileRoute } from "@tanstack/react-router";
import { FieldView } from "@/components/desk-views";
import { useDesk } from "@/components/desk-context";

// Site / work-order board. URL only — not in the nav.
export const Route = createFileRoute("/_desk/site")({ component: SiteRoute });

function SiteRoute() {
  const { ready, commit } = useDesk();
  return <FieldView data={ready} commit={commit} />;
}
