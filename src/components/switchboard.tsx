import { useEffect, useRef, useState, type CSSProperties, type ReactNode } from "react";
import { clsx } from "clsx";
import { Check } from "lucide-react";
import { flows, nodeById, variantOf, type FlowId, type NodeId, type Realm } from "@/lib/topology";

type Phase = "off" | "lit" | "hot";

function realmLabel(realm: Realm) {
  if (realm === "leaves") return "Leaves the phone";
  if (realm === "idle") return "Not used";
  return "Stays on the phone";
}

function clipSrc(question: string) {
  const slug = question
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `/voice/${slug}.mp3`;
}

function waitForClip(audio: HTMLAudioElement) {
  return new Promise<void>((resolve) => {
    if (audio.ended && audio.currentTime > 0) {
      resolve();
      return;
    }
    let settled = false;
    const finish = () => {
      if (settled) return;
      settled = true;
      resolve();
    };
    audio.addEventListener("ended", finish, { once: true });
    audio.addEventListener("error", finish, { once: true });
    audio.addEventListener("emptied", finish, { once: true });
    window.setTimeout(finish, 9000);
  });
}

function materialStyle(distance: number, realm: Realm): CSSProperties {
  const near = distance === 0;
  const edge = realm === "leaves" ? "var(--color-blue)" : "var(--color-gold)";
  return {
    transform: near
      ? "translate3d(0, 0, 24px)"
      : `translate3d(0, ${156 + (distance - 1) * 44}px, ${-distance * 36}px)`,
    opacity: near ? 1 : 0.72,
    background: near
      ? "color-mix(in oklab, white 92%, transparent)"
      : "color-mix(in oklab, white 48%, transparent)",
    boxShadow: near
      ? `inset 0 1px 0 white, inset 0 0 0 1px color-mix(in oklab, ${edge} 48%, white), inset 0 -28px 36px color-mix(in oklab, ${edge} 18%, transparent)`
      : "inset 0 1px 0 color-mix(in oklab, white 60%, transparent)",
    zIndex: 12 - distance,
  };
}

const plainName: Record<NodeId, string> = {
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
  gemini: "Gemini writes the answer",
  claude: "Claude writes the answer",
  codex: "Codex writes the answer",
  grok: "Grok writes the answer",
  audio: "Your voice",
  openai: "Someone off the phone hears you",
  eleven: "Ingrid speaks the reply",
};

const lesson: Record<NodeId, string> = {
  browser: "This is you, in the phone's browser. Nothing has left the phone yet.",
  webui: "This is the chat. The conversation stays here, even if someone else writes the answer.",
  rag: "Before answering, the phone looks through notes you already saved.",
  memory: "It keeps what you said recently. Older memories fade. That stays on the phone.",
  ollama: "This runs a model on the phone itself.",
  local: "The answer is written here. It does not leave.",
  "ollama-com": "Only if the phone has no model for this. The request leaves. The chat stays.",
  mirror: "The switch lets you change who writes the answer without moving the conversation.",
  agy: "A small program on the phone that hands the turn to Gemini.",
  "claude-cli": "A small program on the phone that hands the turn to Claude.",
  gemini: "Gemini is not the conversation. It only writes this answer. You can swap it later.",
  claude: "Claude is not the conversation. It only writes this answer. You can swap it later.",
  codex: "Codex is off the phone, through ChatGPT Pro. The conversation never moves there.",
  grok: "Grok is off the phone, through xAI. It only writes this answer. You can swap it later.",
  audio: "Voice does not go through the switch. The chat still keeps the words.",
  openai: "Off the phone, this turns your speech into text. The chat keeps the words.",
  eleven: "Off the phone, Ingrid speaks the reply. The conversation is not stored there.",
};

function Row({
  id,
  phase,
  depth = 0,
  why,
  quote,
  onInspect,
}: {
  id: NodeId;
  phase: Phase;
  depth?: number;
  why?: string;
  quote?: string;
  onInspect: (id: NodeId) => void;
}) {
  const node = nodeById[id];
  const hot = phase === "hot";
  return (
    <button
      type="button"
      data-node={id}
      data-phase={phase}
      data-depth={depth}
      data-realm={node.realm}
      aria-current={hot ? "step" : undefined}
      onClick={() => onInspect(id)}
      className={clsx("shard w-full px-4 py-4 text-left", node.realm === "idle" && "shard-idle")}
    >
      <div className="flex items-start gap-3">
        <div className="min-w-0 flex-1">
          <h3 className="text-base font-medium text-fg">{plainName[id]}</h3>
          <p className="text-xs text-muted">
            {node.name}
            {node.port ? ` :${node.port}` : ""}
            {" · "}
            {realmLabel(node.realm)}
          </p>
          <p className="mt-1 text-sm text-pretty text-muted">{hot && why ? why : node.detail}</p>
          {quote ? <p className="mt-2 text-sm text-fg">“{quote}”</p> : null}
          {node.verified ? (
            <p className="mt-1 flex items-center gap-1 text-xs text-fg">
              <Check className="size-3 text-mint" aria-hidden />
              keys verified
            </p>
          ) : null}
        </div>
      </div>
    </button>
  );
}

export function Switchboard() {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const tokenRef = useRef(0);
  const startedQuestion = useRef<string | null>(null);
  const [run, setRun] = useState<{ n: number; flow: FlowId; variant: string } | null>(null);
  const [active, setActive] = useState<{ flow: FlowId; variant: string } | null>(null);
  const [hopIndex, setHopIndex] = useState(-1);
  const [asking, setAsking] = useState(-1);
  const [hot, setHot] = useState<NodeId | null>(null);
  const [lit, setLit] = useState<NodeId[]>([]);
  const [phase, setPhase] = useState<"idle" | "playing" | "done">("idle");
  const [question, setQuestion] = useState("");
  const [answer, setAnswer] = useState("");
  const [soundOff, setSoundOff] = useState(false);
  const [asked, setAsked] = useState("");
  const [pinned, setPinned] = useState<NodeId | null>(null);

  const hops = active ? (variantOf(active.flow, active.variant)?.hops ?? []) : [];

  useEffect(() => {
    if (!run) return;
    const steps = variantOf(run.flow, run.variant)?.hops ?? [];
    const reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    let cancelled = false;
    const token = run.n;
    const alive = () => !cancelled && tokenRef.current === token;

    const wait = (ms: number) => new Promise<void>((resolve) => window.setTimeout(resolve, ms));

    const playClip = async (text: string) => {
      const audio = audioRef.current;
      if (!audio || !alive()) return;
      const src = clipSrc(text);
      const same = audio.src.endsWith(src);
      if (startedQuestion.current === text && same) {
        startedQuestion.current = null;
        if (audio.paused) {
          try {
            await audio.play();
            setSoundOff(false);
          } catch {
            setSoundOff(true);
            return;
          }
        }
        await waitForClip(audio);
        return;
      }
      startedQuestion.current = null;
      audio.src = src;
      try {
        await audio.play();
        setSoundOff(false);
      } catch {
        setSoundOff(true);
        return;
      }
      await waitForClip(audio);
    };

    const runPath = async () => {
      setLit([]);
      setAnswer("");
      setPhase("playing");
      for (let i = 0; i < steps.length; i += 1) {
        if (!alive()) return;
        const hop = steps[i];
        if (!hop) return;
        setAsking(i);
        setQuestion(hop.question);
        setAnswer("");
        await playClip(hop.question);
        if (!alive()) return;
        setHopIndex(i);
        setHot(hop.node);
        setAnswer(hop.caption);
        setLit((prev) => (prev.includes(hop.node) ? prev : [...prev, hop.node]));
        const el = document.querySelector<HTMLElement>(`[data-node="${hop.node}"]`);
        el?.scrollIntoView({ block: "nearest", behavior: reduce ? "auto" : "smooth" });
        await wait(reduce ? 360 : 900);
      }
      if (alive()) setPhase("done");
    };

    void runPath();
    return () => {
      cancelled = true;
    };
  }, [run]);

  function phaseFor(id: NodeId): Phase {
    if (hot === id || (phase !== "playing" && pinned === id)) return "hot";
    if (lit.includes(id)) return "lit";
    return "off";
  }

  function whyFor(id: NodeId) {
    const hop = hops[hopIndex];
    if (phase !== "idle" && hop?.node === id && answer) return answer;
    if (pinned === id && phase !== "playing") return lesson[id];
    return undefined;
  }

  function inspect(id: NodeId) {
    if (phase === "playing") return;
    setPinned(id);
    setQuestion("");
    setAnswer(lesson[id]);
  }

  function choose(flow: FlowId, variant: string) {
    tokenRef.current += 1;
    audioRef.current?.pause();
    setActive({ flow, variant });
    setRun(null);
    setHopIndex(-1);
    setAsking(-1);
    setHot(null);
    setLit([]);
    setPinned(null);
    setQuestion("");
    setAnswer("");
    setPhase("idle");
  }

  function start(flow: FlowId, variant: string) {
    const token = Date.now();
    tokenRef.current = token;
    const first = variantOf(flow, variant)?.hops[0];
    const audio = audioRef.current;
    if (audio && first) {
      startedQuestion.current = first.question;
      audio.src = clipSrc(first.question);
      audio.currentTime = 0;
      void audio.play().then(() => setSoundOff(false)).catch(() => setSoundOff(true));
    }
    setActive({ flow, variant });
    setHopIndex(-1);
    setAsking(-1);
    setHot(null);
    setLit([]);
    setQuestion(first?.question ?? "");
    setAnswer("");
    setPinned(null);
    setPhase("playing");
    setRun({ n: token, flow, variant });
  }

  const laneOn = active?.flow === "local";
  const mirrorOn = active?.flow === "mirror";
  const voiceOn = active?.flow === "audio";
  const focusId = hot ?? pinned;
  const material: Realm = focusId ? nodeById[focusId].realm : "device";
  const center = hopIndex >= 0 ? hopIndex : 0;
  const windowStart = hops.length
    ? Math.max(0, Math.min(Math.max(0, center - 2), Math.max(0, hops.length - 5)))
    : 0;
  const visible = hops.slice(windowStart, windowStart + 5);
  const activity =
    phase === "playing" && asking >= 0 && !answer
      ? "listening"
      : phase === "playing" || phase === "done"
        ? "answering"
        : "idle";
  const focus = hopIndex >= 0 ? hopIndex : windowStart;
  const planes = visible.map((hop, offset) => {
    const index = windowStart + offset;
    return { hop, index, distance: Math.abs(index - focus) };
  });
  const stageHeight = planes.length ? 164 + Math.max(0, planes.length - 1) * 44 : 0;
  const nearHop = planes.find((plane) => plane.distance === 0)?.hop;
  const nearNode = nearHop ? nodeById[nearHop.node] : null;
  const truth = nearNode
    ? `${plainName[nearHop!.node]}. ${realmLabel(nearNode.realm)}. ${nearHop!.caption}`
    : "Nothing is running yet. The question is still on the phone.";

  return (
    <main className="min-h-dvh overflow-x-hidden text-fg" data-material={material}>
      <audio ref={audioRef} preload="auto" className="hidden" />
      <div className="mx-auto flex w-full max-w-xl flex-col px-5 pt-16 pb-28">
        <header>
          <p className="text-xs tracking-[0.22em] text-gold uppercase">One phone</p>
          <h1 className="mt-3 font-serif text-4xl font-medium tracking-tight text-fg">
            Pocket Switchboard
          </h1>
        </header>

        <div className="membrane mt-10 px-4 py-8 md:px-6" data-activity={activity}>
          <form
            onSubmit={(event) => {
              event.preventDefault();
              if (active) start(active.flow, active.variant);
            }}
          >
            <label className="text-xs text-muted" htmlFor="ask">
              Your question
            </label>
            <input
              id="ask"
              value={asked}
              onChange={(event) => setAsked(event.target.value)}
              placeholder="What did we decide?"
              className="mt-2 min-h-11 w-full border-0 border-b border-line bg-transparent px-0 text-sm text-fg outline-none"
            />
          </form>

          <div aria-live="polite" className="mt-8 min-h-16">
            <p className="font-serif text-2xl text-pretty text-fg">
              {question || answer || "Open one door. Then ask to be shown."}
            </p>
            <p className="mt-2 text-sm text-pretty text-muted">
              {soundOff
                ? "Sound did not start. Press Show me again."
                : question
                  ? answer || (asking >= 0 ? "Listening. The glass is working." : "")
                  : "Stays on the phone until a door leaves."}
            </p>
          </div>

          <div className="mt-8 flex flex-wrap gap-x-5 gap-y-2">
            {(
              [
                ["local", "On this phone"],
                ["mirror", "Somewhere else"],
                ["audio", "Speak"],
              ] as const
            ).map(([id, title]) => (
              <button
                key={id}
                type="button"
                aria-pressed={active?.flow === id}
                onClick={() => choose(id, flows.find((item) => item.id === id)?.variants[0].id ?? "")}
                className={clsx(
                  "min-h-11 text-sm",
                  active?.flow === id ? "text-fg underline decoration-gold decoration-1 underline-offset-4" : "text-muted",
                )}
              >
                {title}
              </button>
            ))}
          </div>

          {laneOn ? (
            <div className="mt-3 flex flex-wrap gap-2">
              <Choice on={active?.variant === "models"} onClick={() => choose("local", "models")}>
                The phone can answer
              </Choice>
              <Choice on={active?.variant === "fallback"} onClick={() => choose("local", "fallback")}>
                The phone cannot
              </Choice>
            </div>
          ) : null}
          {mirrorOn ? (
            <div className="mt-3 flex flex-wrap gap-2">
              <Choice on={active?.variant === "gemini"} onClick={() => choose("mirror", "gemini")}>
                Gemini
              </Choice>
              <Choice on={active?.variant === "claude"} onClick={() => choose("mirror", "claude")}>
                Claude
              </Choice>
              <Choice on={active?.variant === "codex"} onClick={() => choose("mirror", "codex")}>
                Codex
              </Choice>
              <Choice on={active?.variant === "grok"} onClick={() => choose("mirror", "grok")}>
                Grok
              </Choice>
            </div>
          ) : null}
          {voiceOn ? (
            <p className="mt-3 text-xs text-blue">This door skips the switch. Said in words, not only in color.</p>
          ) : null}

          <div className="stage" style={{ height: planes.length ? stageHeight : undefined }}>
            {planes
              .slice()
              .sort((a, b) => b.distance - a.distance)
              .map(({ hop, index, distance }) => {
                const node = nodeById[hop.node];
                const near = distance === 0;
                return (
                  <button
                    key={`${hop.node}-${index}`}
                    type="button"
                    data-node={hop.node}
                    data-realm={node.realm}
                    data-distance={distance}
                    aria-current={near ? "step" : undefined}
                    onClick={() => inspect(hop.node)}
                    className="plane"
                    style={{
                      ...materialStyle(distance, node.realm),
                      height: near ? undefined : 40,
                      padding: near ? undefined : "8px 16px",
                      overflow: near ? "visible" : "hidden",
                    }}
                  >
                    <h3 className="truncate text-base font-medium text-fg">
                      {near ? plainName[hop.node] : hop.question}
                    </h3>
                    {near ? (
                      <>
                        <p className="mt-1 text-xs text-muted">
                          {node.name}
                          {node.port ? ` :${node.port}` : ""}
                          {" · "}
                          {realmLabel(node.realm)}
                        </p>
                        <p className="mt-2 text-sm text-pretty text-fg">{whyFor(hop.node) || hop.caption}</p>
                      </>
                    ) : null}
                  </button>
                );
              })}
          </div>

          {active ? (
            <button
              type="button"
              onClick={() => start(active.flow, active.variant)}
              className="mt-8 min-h-11 text-sm text-fg underline decoration-gold underline-offset-4"
            >
              Show me
            </button>
          ) : null}

          <p className="mt-8 text-xs text-pretty text-muted">
            Seven days, full function. Price levels are not set in this preview. A neutral pricing expert records them. This preview does not take payment.
          </p>
        </div>
      </div>
    </main>
  );
}
function Choice({
  on,
  onClick,
  children,
}: {
  on: boolean;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      onClick={onClick}
      className={clsx(
        "min-h-11 text-xs",
        on ? "text-fg underline decoration-gold underline-offset-4" : "text-muted",
      )}
    >
      {children}
    </button>
  );
}

function Step({
  n,
  title,
  hint,
  children,
}: {
  n: string;
  title: string;
  hint: string;
  children: ReactNode;
}) {
  return (
    <li className="grid grid-cols-[2.25rem_minmax(0,1fr)] gap-x-3">
      <p className="font-serif text-3xl leading-none text-gold">{n}</p>
      <div className="flex min-w-0 flex-col gap-3">
        <div>
          <h3 className="text-lg font-medium text-fg">{title}</h3>
          <p className="text-xs text-muted">{hint}</p>
        </div>
        {children}
      </div>
    </li>
  );
}
