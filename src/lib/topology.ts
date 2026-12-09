export type NodeId =
  | "browser"
  | "webui"
  | "rag"
  | "memory"
  | "audio"
  | "ollama"
  | "local"
  | "ollama-com"
  | "mirror"
  | "agy"
  | "claude-cli"
  | "gemini"
  | "claude"
  | "codex"
  | "grok"
  | "openai"
  | "eleven";

export type Realm = "device" | "leaves" | "idle";

export type Side = "n" | "s" | "e" | "w";

export type BoardNode = {
  id: NodeId;
  name: string;
  detail: string;
  realm: Realm;
  port?: string;
  verified?: boolean;
};

export const nodes: BoardNode[] = [
  { id: "browser", name: "Phone browser", detail: "Where you type or speak", realm: "device" },
  { id: "webui", name: "Open WebUI", detail: "The chat. The conversation stays here.", realm: "device", port: "8080" },
  { id: "rag", name: "RAG", detail: "Notes on the phone. MiniLM reads chroma vector_db.", realm: "device" },
  { id: "memory", name: "Memory", detail: "Recent turns stay. Older ones fade. chroma vector_memory.", realm: "device" },
  { id: "audio", name: "Audio", detail: "Voice skips the proxy", realm: "device" },
  { id: "ollama", name: "Ollama", detail: "Runs a model on the phone", realm: "device", port: "11434" },
  { id: "local", name: "Local models", detail: "The answer is written here", realm: "device" },
  { id: "ollama-com", name: "ollama.com", detail: "Only if the phone has no model", realm: "leaves" },
  { id: "mirror", name: "Mirror Proxy", detail: "Swap who answers. Keep the chat.", realm: "device", port: "5000" },
  { id: "agy", name: "agy cli", detail: "Hands the turn to Gemini", realm: "device" },
  { id: "claude-cli", name: "claude cli", detail: "Hands the turn to Claude", realm: "device" },
  { id: "gemini", name: "Gemini", detail: "A provider. Not the conversation.", realm: "leaves" },
  { id: "claude", name: "Claude", detail: "A provider. Not the conversation.", realm: "leaves" },
  { id: "codex", name: "Codex", detail: "ChatGPT Pro. Not the conversation.", realm: "leaves" },
  { id: "grok", name: "Grok", detail: "xAI. Not the conversation.", realm: "leaves" },
  { id: "openai", name: "OpenAI", detail: "Whisper and tts-1. Keys verified.", realm: "leaves", verified: true },
  { id: "eleven", name: "ElevenLabs", detail: "flash v2.5, voice Ingrid. Keys verified.", realm: "leaves", verified: true },
];

export const nodeById: Record<NodeId, BoardNode> = Object.fromEntries(
  nodes.map((node) => [node.id, node]),
) as Record<NodeId, BoardNode>;

export type Edge = {
  from: NodeId;
  to: NodeId;
  kind: Realm;
  /** Leave from this point instead of the node's south anchor. */
  fromVia?: string;
  /** One midpoint the cord must pass, so it can skirt a sibling. */
  bend?: string;
  fromSide?: Side;
  toSide?: Side;
};

export const edges: Edge[] = [
  { from: "browser", to: "webui", kind: "device" },
  { from: "webui", to: "rag", kind: "device" },
  { from: "webui", to: "memory", kind: "device" },
  { from: "webui", to: "ollama", kind: "device", fromVia: "webui-exit" },
  { from: "webui", to: "mirror", kind: "device", fromVia: "webui-exit" },
  { from: "webui", to: "audio", kind: "device", fromVia: "webui-exit" },
  { from: "ollama", to: "local", kind: "device" },
  { from: "ollama", to: "ollama-com", kind: "leaves", bend: "fb-rail" },
  { from: "mirror", to: "agy", kind: "device" },
  { from: "mirror", to: "claude-cli", kind: "device" },
  { from: "mirror", to: "codex", kind: "leaves" },
  { from: "mirror", to: "grok", kind: "leaves" },
  { from: "agy", to: "gemini", kind: "leaves" },
  { from: "claude-cli", to: "claude", kind: "leaves" },
  { from: "audio", to: "openai", kind: "leaves" },
  { from: "audio", to: "eleven", kind: "leaves" },
];

export function edgeKey(edge: Edge) {
  return `${edge.from}>${edge.to}`;
}

export function findLink(a: NodeId, b: NodeId) {
  const edge = edges.find(
    (item) => (item.from === a && item.to === b) || (item.from === b && item.to === a),
  );
  if (!edge) return null;
  return { edge, forward: edge.from === a };
}

export type Hop = {
  node: NodeId;
  question: string;
  caption: string;
  quick?: boolean;
};

export type FlowId = "local" | "mirror" | "audio";

export type Variant = {
  id: string;
  label: string;
  hops: Hop[];
};

export type Flow = {
  id: FlowId;
  label: string;
  hint: string;
  variants: Variant[];
};

const throughMemory = (fork: Hop): Hop[] => [
  {
    node: "browser",
    question: "Where does this start?",
    caption: "You type in the phone's browser.",
  },
  {
    node: "webui",
    question: "Who on the phone receives what you typed?",
    caption: "The chat. The conversation stays here, even if a later answer is written somewhere else.",
  },
  {
    node: "rag",
    question: "Does it look anything up before it answers?",
    caption: "It checks notes already saved on the phone, then comes back to the chat.",
  },
  {
    node: "memory",
    question: "Does the phone remember what you said earlier?",
    caption: "Recent turns stay. Older ones fade. That memory stays on the phone.",
  },
  fork,
];

export const flows: Flow[] = [
  {
    id: "local",
    label: "On the phone",
    hint: "Answer stays here",
    variants: [
      {
        id: "models",
        label: "Local models",
        hops: [
          ...throughMemory({
            node: "webui",
            question: "Can the phone answer this by itself?",
            caption: "Yes. The chat keeps the turn and hands it to a model on the phone.",
          }),
          {
            node: "ollama",
            question: "Who runs the model on the phone?",
            caption: "Ollama. The model runs here.",
          },
          {
            node: "local",
            question: "Does that answer leave the phone?",
            caption: "No. The answer is written on the phone.",
          },
        ],
      },
      {
        id: "fallback",
        label: "ollama.com",
        hops: [
          ...throughMemory({
            node: "webui",
            question: "What if the model on the phone cannot answer?",
            caption: "The chat still asks the phone first. The conversation does not move.",
          }),
          {
            node: "ollama",
            question: "Is a model ready here?",
            caption: "Not for this turn.",
          },
          {
            node: "ollama-com",
            question: "So where does the request go?",
            caption: "To ollama.com. Only the request leaves. The chat stays on the phone.",
          },
        ],
      },
    ],
  },
  {
    id: "mirror",
    label: "Mirror",
    hint: "Swap who answers",
    variants: [
      {
        id: "gemini",
        label: "Gemini",
        hops: [
          ...throughMemory({
            node: "webui",
            question: "What if you want a model that is not on the phone?",
            caption: "The chat stays. It only passes the turn to Mirror Proxy.",
          }),
          {
            node: "mirror",
            question: "Who on the phone forwards it?",
            caption: "Mirror Proxy. One common format, so you can change Gemini, Claude, Codex, or Grok without losing the conversation.",
          },
          {
            node: "agy",
            question: "Who hands it to Gemini?",
            caption: "agy, a small program on the phone. The chat is still here.",
          },
          {
            node: "gemini",
            question: "Is Gemini on the phone?",
            caption: "No. Gemini only writes this answer. Swap it later and the conversation remains.",
          },
        ],
      },
      {
        id: "claude",
        label: "Claude",
        hops: [
          ...throughMemory({
            node: "webui",
            question: "What if you want a model that is not on the phone?",
            caption: "The chat stays. It only passes the turn to Mirror Proxy.",
          }),
          {
            node: "mirror",
            question: "Who on the phone forwards it?",
            caption: "Mirror Proxy. One common format, so you can change Gemini, Claude, Codex, or Grok without losing the conversation.",
          },
          {
            node: "claude-cli",
            question: "Who hands it to Claude?",
            caption: "claude, a small program on the phone. The chat is still here.",
          },
          {
            node: "claude",
            question: "Is Claude on the phone?",
            caption: "No. Claude only writes this answer. Swap it later and the conversation remains.",
          },
        ],
      },
      {
        id: "codex",
        label: "Codex",
        hops: [
          ...throughMemory({
            node: "webui",
            question: "What if you want a model that is not on the phone?",
            caption: "The chat stays. It only passes the turn to Mirror Proxy.",
          }),
          {
            node: "mirror",
            question: "Who on the phone forwards it?",
            caption: "Mirror Proxy. One common format, so you can change Gemini, Claude, Codex, or Grok without losing the conversation.",
          },
          {
            node: "codex",
            question: "Where is Codex?",
            caption: "Off the phone, through ChatGPT Pro. The conversation never moves there.",
          },
        ],
      },
      {
        id: "grok",
        label: "Grok",
        hops: [
          ...throughMemory({
            node: "webui",
            question: "What if you want a model that is not on the phone?",
            caption: "The chat stays. It only passes the turn to Mirror Proxy.",
          }),
          {
            node: "mirror",
            question: "Who on the phone forwards it?",
            caption: "Mirror Proxy. One common format, so you can change Gemini, Claude, Codex, or Grok without losing the conversation.",
          },
          {
            node: "grok",
            question: "Is Grok on the phone?",
            caption: "No. Grok only writes this answer. Swap it later and the conversation remains.",
          },
        ],
      },
    ],
  },
  {
    id: "audio",
    label: "Voice",
    hint: "Skips the proxy",
    variants: [
      {
        id: "lane",
        label: "Voice",
        hops: [
          {
            node: "browser",
            question: "What if you speak instead of type?",
            caption: "You start in the same browser. The chat still holds the conversation.",
          },
          {
            node: "webui",
            question: "Does the chat still catch it?",
            caption: "Yes. Then it hands the turn to Audio.",
          },
          {
            node: "audio",
            question: "Does the voice go through the proxy?",
            caption: "No. Voice skips Mirror Proxy. The conversation stays in the chat.",
          },
          {
            node: "openai",
            question: "Who turns the speech into text?",
            caption: "OpenAI, off the phone. The chat on the phone keeps the words.",
          },
          {
            node: "eleven",
            question: "Who speaks the reply?",
            caption: "ElevenLabs, as Ingrid. That voice is a provider. The conversation is not stored there.",
          },
        ],
      },
    ],
  },
];

export function variantOf(flowId: FlowId, variantId: string) {
  const flow = flows.find((item) => item.id === flowId);
  return flow?.variants.find((item) => item.id === variantId) ?? flow?.variants[0] ?? null;
}
