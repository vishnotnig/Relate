"use client";

import { useState } from "react";
import { Search, Clock, Users, FolderOpen, CheckSquare, Settings, ChevronRight } from "lucide-react";

const RECENT_MEMORIES = [
  { text: "Meeting with Sarah about Q3 roadmap", time: "2h ago", color: "text-violet-400" },
  { text: "Read chapter 4 of Thinking, Fast and Slow", time: "5h ago", color: "text-cyan-400" },
  { text: "New recipe idea — Thai basil chicken", time: "1d ago", color: "text-amber-400" },
  { text: "Budget review for home renovation", time: "2d ago", color: "text-emerald-400" },
];

const PEOPLE = [
  { name: "Sarah Chen", role: "Product Manager", initial: "S", color: "bg-violet-500/20 text-violet-400" },
  { name: "Alex Rivera", role: "Engineering", initial: "A", color: "bg-cyan-500/20 text-cyan-400" },
  { name: "Mom", role: "Family", initial: "M", color: "bg-pink-500/20 text-pink-400" },
];

const PROJECTS = [
  { name: "Q3 Roadmap", count: 12, color: "text-violet-400" },
  { name: "Home Renovation", count: 8, color: "text-emerald-400" },
  { name: "Book Notes", count: 23, color: "text-amber-400" },
];

const TASKS = [
  { text: "Follow up with Sarah on design specs", done: false },
  { text: "Send budget to contractor", done: false },
  { text: "Book dentist appointment", done: true },
];

export default function MemorySidebar() {
  const [searchQuery, setSearchQuery] = useState("");
  const [expandedSection, setExpandedSection] = useState<string | null>("recent");

  const toggleSection = (section: string) => {
    setExpandedSection(expandedSection === section ? null : section);
  };

  return (
    <aside className="w-[280px] h-screen bg-[#0a0a0f] border-r border-white/[0.06] flex flex-col overflow-hidden">
      {/* Header */}
      <div className="px-4 py-5 border-b border-white/[0.06]">
        <div className="flex items-center gap-2.5">
          <div className="w-7 h-7 rounded-lg bg-gradient-to-br from-violet-500 to-indigo-600 flex items-center justify-center">
            <span className="text-[10px] font-bold text-white">R</span>
          </div>
          <span className="text-sm font-semibold text-white tracking-tight">Relate</span>
        </div>
      </div>

      {/* Search */}
      <div className="px-3 py-3">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-3.5 h-3.5 text-white/20" />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Search memories..."
            className="w-full h-8 pl-8 pr-3 rounded-lg bg-white/[0.04] border border-white/[0.06] text-xs text-white placeholder:text-white/20 focus:outline-none focus:border-violet-500/30 focus:ring-1 focus:ring-violet-500/20 transition-all"
          />
        </div>
      </div>

      {/* Scrollable sections */}
      <div className="flex-1 overflow-y-auto px-2 pb-2 space-y-0.5 scrollbar-thin">
        {/* Recent Memories */}
        <SidebarSection
          icon={<Clock className="w-3.5 h-3.5" />}
          title="Recent Memories"
          expanded={expandedSection === "recent"}
          onToggle={() => toggleSection("recent")}
        >
          <div className="space-y-0.5">
            {RECENT_MEMORIES.map((memory, i) => (
              <button
                key={i}
                className="w-full text-left px-3 py-2 rounded-lg hover:bg-white/[0.04] transition-colors group"
              >
                <p className="text-xs text-white/70 group-hover:text-white/90 transition-colors leading-snug line-clamp-2">
                  {memory.text}
                </p>
                <p className={`text-[10px] mt-1 ${memory.color} opacity-60`}>{memory.time}</p>
              </button>
            ))}
          </div>
        </SidebarSection>

        {/* People */}
        <SidebarSection
          icon={<Users className="w-3.5 h-3.5" />}
          title="People"
          expanded={expandedSection === "people"}
          onToggle={() => toggleSection("people")}
        >
          <div className="space-y-0.5">
            {PEOPLE.map((person, i) => (
              <button
                key={i}
                className="w-full text-left px-3 py-2 rounded-lg hover:bg-white/[0.04] transition-colors flex items-center gap-2.5 group"
              >
                <span className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-semibold ${person.color}`}>
                  {person.initial}
                </span>
                <div className="min-w-0">
                  <p className="text-xs text-white/70 group-hover:text-white/90 transition-colors truncate">{person.name}</p>
                  <p className="text-[10px] text-white/30">{person.role}</p>
                </div>
              </button>
            ))}
          </div>
        </SidebarSection>

        {/* Projects */}
        <SidebarSection
          icon={<FolderOpen className="w-3.5 h-3.5" />}
          title="Projects"
          expanded={expandedSection === "projects"}
          onToggle={() => toggleSection("projects")}
        >
          <div className="space-y-0.5">
            {PROJECTS.map((project, i) => (
              <button
                key={i}
                className="w-full text-left px-3 py-2 rounded-lg hover:bg-white/[0.04] transition-colors flex items-center justify-between group"
              >
                <span className="text-xs text-white/70 group-hover:text-white/90 transition-colors">{project.name}</span>
                <span className={`text-[10px] ${project.color} opacity-60`}>{project.count}</span>
              </button>
            ))}
          </div>
        </SidebarSection>

        {/* Tasks */}
        <SidebarSection
          icon={<CheckSquare className="w-3.5 h-3.5" />}
          title="Tasks"
          expanded={expandedSection === "tasks"}
          onToggle={() => toggleSection("tasks")}
        >
          <div className="space-y-0.5">
            {TASKS.map((task, i) => (
              <button
                key={i}
                className="w-full text-left px-3 py-2 rounded-lg hover:bg-white/[0.04] transition-colors flex items-center gap-2.5 group"
              >
                <span className={`w-3.5 h-3.5 rounded border flex-shrink-0 flex items-center justify-center ${
                  task.done
                    ? "border-violet-500/40 bg-violet-500/20"
                    : "border-white/15"
                }`}>
                  {task.done && (
                    <svg viewBox="0 0 12 12" className="w-2 h-2 text-violet-400" fill="currentColor">
                      <path d="M10 3L4.5 8.5 2 6" stroke="currentColor" strokeWidth="2" fill="none" strokeLinecap="round" strokeLinejoin="round" />
                    </svg>
                  )}
                </span>
                <span className={`text-xs leading-snug ${task.done ? "text-white/30 line-through" : "text-white/70 group-hover:text-white/90"} transition-colors`}>
                  {task.text}
                </span>
              </button>
            ))}
          </div>
        </SidebarSection>
      </div>

      {/* Settings */}
      <div className="px-2 py-2 border-t border-white/[0.06]">
        <button className="w-full flex items-center gap-2.5 px-3 py-2.5 rounded-lg hover:bg-white/[0.04] transition-colors group">
          <Settings className="w-3.5 h-3.5 text-white/30 group-hover:text-white/50 transition-colors" />
          <span className="text-xs text-white/40 group-hover:text-white/60 transition-colors">Settings</span>
        </button>
      </div>
    </aside>
  );
}

/* ─── Collapsible section sub-component ─── */
function SidebarSection({
  icon,
  title,
  expanded,
  onToggle,
  children,
}: {
  icon: React.ReactNode;
  title: string;
  expanded: boolean;
  onToggle: () => void;
  children: React.ReactNode;
}) {
  return (
    <div>
      <button
        onClick={onToggle}
        className="w-full flex items-center gap-2.5 px-3 py-2 rounded-lg hover:bg-white/[0.04] transition-colors group"
      >
        <span className="text-white/30 group-hover:text-white/50 transition-colors">{icon}</span>
        <span className="text-xs font-medium text-white/50 group-hover:text-white/70 transition-colors flex-1 text-left">
          {title}
        </span>
        <ChevronRight
          className={`w-3 h-3 text-white/20 transition-transform duration-200 ${expanded ? "rotate-90" : ""}`}
        />
      </button>
      {expanded && <div className="ml-1 mt-0.5">{children}</div>}
    </div>
  );
}
