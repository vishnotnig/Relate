export const NAMESPACE_COLOR_CYCLE = [
  {
    border: "border-violet-500/40",
    bg: "bg-violet-500/15",
    text: "text-violet-300",
    badge: "bg-violet-500/25 text-violet-200",
  },
  {
    border: "border-blue-500/40",
    bg: "bg-blue-500/15",
    text: "text-blue-300",
    badge: "bg-blue-500/25 text-blue-200",
  },
  {
    border: "border-green-500/40",
    bg: "bg-green-500/15",
    text: "text-green-300",
    badge: "bg-green-500/25 text-green-200",
  },
  {
    border: "border-yellow-500/40",
    bg: "bg-yellow-500/15",
    text: "text-yellow-300",
    badge: "bg-yellow-500/25 text-yellow-200",
  },
  {
    border: "border-red-500/40",
    bg: "bg-red-500/15",
    text: "text-red-300",
    badge: "bg-red-500/25 text-red-200",
  },
  {
    border: "border-pink-500/40",
    bg: "bg-pink-500/15",
    text: "text-pink-300",
    badge: "bg-pink-500/25 text-pink-200",
  },
  {
    border: "border-orange-500/40",
    bg: "bg-orange-500/15",
    text: "text-orange-300",
    badge: "bg-orange-500/25 text-orange-200",
  },
] as const;

export function namespaceColorIndex(namespace: string): number {
  let hash = 0;
  for (let i = 0; i < namespace.length; i++) {
    hash = namespace.charCodeAt(i) + ((hash << 5) - hash);
  }
  return Math.abs(hash) % NAMESPACE_COLOR_CYCLE.length;
}

export function getNamespaceColor(namespace: string) {
  return NAMESPACE_COLOR_CYCLE[namespaceColorIndex(namespace)];
}
