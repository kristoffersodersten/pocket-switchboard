import { clsx } from "clsx";
import { type ReactNode } from "react";
import { nodeById, variantOf, type FlowId, type NodeId, type Realm } from "@/lib/topology";

type Phase = "off" | "lit" | "hot";

const label: Record<NodeId, string> = {
  browser: "You",
  webui: "The chat",
  rag: "Your notes",
  memory: "What it remembers",
  ollama: "The model on the phone",
  local: "The answer, written here",
  "ollama-com": "A backup on the internet",
  mirror: "The switch",
  agy: "A small program for Gemini",
  "claude-cli": "A small program for Claude",
  gemini: "Gemini writes it",
  claude: "Claude writes it",
  codex: "Codex writes it",
  grok: "Grok writes it",
  audio: "Your voice",
  openai: "Someone hears you",
  eleven: "Ingrid speaks",
};

export function FlowChart({
  active,
  phaseFor,
  onInspect,
  onChoose,
}: {
  active: { flow: FlowId; variant: string } | null;
  phaseFor: (id: NodeId) => Phase;
  onInspect: (id: NodeId) => void;
  onChoose: (flow: FlowId, variant: string) => void;
}) {
  const hops = active ? (variantOf(active.flow, active.variant)?.hops ?? []) : [];
  const dim = (id: NodeId) => Boolean(active) && !hops.some((hop) => hop.node === id);

  return (
    <section className="sheet px-3 py-5 md:px-6" aria-label="Flow chart">
      <div className="mb-5 flex items-baseline justify-between gap-3">
        <h2 className="text-xs tracking-[0.22em] text-gold uppercase">Flow chart</h2>
        <p className="text-xs text-muted">Same phone. Read down.</p>
      </div>

      <div className="mx-auto flex w-full max-w-sm flex-col items-stretch">
        <Box id="browser" phase={phaseFor("browser")} dim={dim("browser")} onInspect={onInspect} />
        <Stem />
        <Box id="webui" phase={phaseFor("webui")} dim={dim("webui")} onInspect={onInspect} />
        <Stem />
        <div className="grid grid-cols-2 gap-2">
          <Box id="rag" phase={phaseFor("rag")} dim={dim("rag")} onInspect={onInspect} />
          <Box id="memory" phase={phaseFor("memory")} dim={dim("memory")} onInspect={onInspect} />
        </div>
        <p className="py-2 text-center text-xs text-muted">Then both come back to the chat</p>
        <Stem />
      </div>

      <div className="mt-2 grid grid-cols-1 gap-3 sm:grid-cols-3">
        <Branch
          title="On this phone"
          pressed={active?.flow === "local"}
          quiet={Boolean(active) && active?.flow !== "local"}
          onClick={() => onChoose("local", active?.flow === "local" ? active.variant : "models")}
        >
          <Box id="ollama" phase={phaseFor("ollama")} dim={dim("ollama")} onInspect={onInspect} />
          <Stem />
          <Box id="local" phase={phaseFor("local")} dim={dim("local")} onInspect={onInspect} />
          <Stem out />
          <Box id="ollama-com" phase={phaseFor("ollama-com")} dim={dim("ollama-com")} onInspect={onInspect} />
          <p className="text-xs text-blue">Only if the phone has no model</p>
        </Branch>

        <Branch
          title="Somewhere else"
          pressed={active?.flow === "mirror"}
          quiet={Boolean(active) && active?.flow !== "mirror"}
          onClick={() => onChoose("mirror", active?.flow === "mirror" ? active.variant : "gemini")}
        >
          <Box id="mirror" phase={phaseFor("mirror")} dim={dim("mirror")} onInspect={onInspect} />
          <div className="mt-2 flex flex-col gap-2">
            <Chain
              label="Gemini"
              on={active?.flow === "mirror" && active.variant === "gemini"}
              onClick={() => onChoose("mirror", "gemini")}
            >
              <Box id="agy" phase={phaseFor("agy")} dim={dim("agy")} onInspect={onInspect} />
              <Stem out />
              <Box id="gemini" phase={phaseFor("gemini")} dim={dim("gemini")} onInspect={onInspect} />
            </Chain>
            <Chain
              label="Claude"
              on={active?.flow === "mirror" && active.variant === "claude"}
              onClick={() => onChoose("mirror", "claude")}
            >
              <Box id="claude-cli" phase={phaseFor("claude-cli")} dim={dim("claude-cli")} onInspect={onInspect} />
              <Stem out />
              <Box id="claude" phase={phaseFor("claude")} dim={dim("claude")} onInspect={onInspect} />
            </Chain>
            <Chain
              label="Codex"
              on={active?.flow === "mirror" && active.variant === "codex"}
              onClick={() => onChoose("mirror", "codex")}
            >
              <p className="text-xs text-blue">No program in between</p>
              <Stem out />
              <Box id="codex" phase={phaseFor("codex")} dim={dim("codex")} onInspect={onInspect} />
            </Chain>
            <Chain
              label="Grok"
              on={active?.flow === "mirror" && active.variant === "grok"}
              onClick={() => onChoose("mirror", "grok")}
            >
              <p className="text-xs text-blue">No program in between</p>
              <Stem out />
              <Box id="grok" phase={phaseFor("grok")} dim={dim("grok")} onInspect={onInspect} />
            </Chain>
          </div>
        </Branch>

        <Branch
          title="Speak"
          pressed={active?.flow === "audio"}
          quiet={Boolean(active) && active?.flow !== "audio"}
          onClick={() => onChoose("audio", "lane")}
        >
          <Box id="audio" phase={phaseFor("audio")} dim={dim("audio")} onInspect={onInspect} />
          <p className="text-xs text-blue">Skips the switch</p>
          <Stem out />
          <Box id="openai" phase={phaseFor("openai")} dim={dim("openai")} onInspect={onInspect} />
          <Stem out />
          <Box id="eleven" phase={phaseFor("eleven")} dim={dim("eleven")} onInspect={onInspect} />
        </Branch>
      </div>
    </section>
  );
}

function Branch({
  title,
  pressed,
  quiet,
  onClick,
  children,
}: {
  title: string;
  pressed: boolean;
  quiet: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <div className={clsx("flex flex-col gap-2 rounded-2xl p-2", pressed && "bg-white/70", quiet && "opacity-40")}>
      <button
        type="button"
        aria-pressed={pressed}
        onClick={onClick}
        className="min-h-11 rounded-xl px-2 text-left text-sm font-medium text-fg"
      >
        {title}
      </button>
      {children}
    </div>
  );
}

function Chain({
  label,
  on,
  onClick,
  children,
}: {
  label: string;
  on: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <div className={clsx("flex flex-col gap-1 rounded-xl p-1", on && "bg-white/80")}>
      <button
        type="button"
        aria-pressed={on}
        onClick={onClick}
        className={clsx("min-h-11 rounded-lg px-2 text-left text-xs", on ? "text-fg" : "text-muted")}
      >
        {label}
      </button>
      {children}
    </div>
  );
}

function Box({
  id,
  phase,
  dim,
  onInspect,
}: {
  id: NodeId;
  phase: Phase;
  dim: boolean;
  onInspect: (id: NodeId) => void;
}) {
  const node = nodeById[id];
  return (
    <button
      type="button"
      data-chart={id}
      data-phase={phase}
      data-realm={node.realm}
      onClick={(event) => {
        event.stopPropagation();
        onInspect(id);
      }}
      className={clsx("chart-box", boxTone(node.realm), phase === "hot" && "chart-box-hot", dim && "opacity-40")}
    >
      <span className="block text-sm font-medium text-fg">{label[id]}</span>
      <span className="block text-[11px] text-muted">
        {node.name}
        {node.port ? ` :${node.port}` : ""}
      </span>
    </button>
  );
}

function boxTone(realm: Realm) {
  if (realm === "leaves") return "chart-box-out";
  if (realm === "idle") return "chart-box-idle";
  return "chart-box-in";
}

function Stem({ out = false }: { out?: boolean }) {
  return <span className={clsx("chart-stem", out && "chart-stem-out")} aria-hidden />;
}
