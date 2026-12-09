import { createFileRoute } from "@tanstack/react-router";
import { Switchboard } from "@/components/switchboard";

export const Route = createFileRoute("/")({ component: Home });

function Home() {
  return <Switchboard />;
}
