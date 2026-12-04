"use client";

import { useState } from "react";
import { CircleCheck } from "@/components/CircleCheck";
import { FarmIcon } from "@/components/FarmIcon";
import { COPY } from "@/lib/dashboard-copy";
import { ringCenterText } from "@/lib/dashboard";
import { DEMO_NOTE, DemoLogList, toggleEntry, type DemoEntry } from "@/components/play/demo-log";

type Task = { id: string; title: string; icon: string; ring: "care" | "meds" };
type Node = { id: string; name: string; icon: string; tasks: Task[]; children: Node[] };

const TREE: Node = {
  id: "home",
  name: "Home",
  icon: "home",
  tasks: [],
  children: [
    {
      id: "barn",
      name: "Barn",
      icon: "barn",
      tasks: [],
      children: [
        {
          id: "stall",
          name: "Stall",
          icon: "barn",
          tasks: [{ id: "hay", title: "Morning hay", icon: "food_bowl", ring: "care" }],
          children: [],
        },
      ],
    },
    {
      id: "room",
      name: "Room",
      icon: "home",
      tasks: [],
      children: [
        {
          id: "tank",
          name: "Tank",
          icon: "water_bowl",
          tasks: [{ id: "feed", title: "Feed the fish", icon: "food_bowl", ring: "care" }],
          children: [],
        },
      ],
    },
  ],
};

function walk(node: Node, visit: (node: Node) => void) {
  visit(node);
  node.children.forEach((child) => walk(child, visit));
}

function tasksIn(node: Node): Task[] {
  const out: Task[] = [];
  walk(node, (item) => out.push(...item.tasks));
  return out;
}

function Ring({ label, done, total }: { label: string; done: number; total: number }) {
  const fraction = total > 0 ? Math.min(1, done / total) : 0;
  const dash = 2 * Math.PI * 26;
  return (
    <div className="mff-ring" role="img" aria-label={`${label} dial`}>
      <svg viewBox="0 0 64 64" width="64" height="64">
        <circle cx="32" cy="32" r="26" fill="none" stroke="var(--mff-track)" strokeWidth="8" />
        <circle
          cx="32"
          cy="32"
          r="26"
          fill="none"
          stroke="var(--mff-accent)"
          strokeWidth="8"
          strokeLinecap="round"
          strokeDasharray={`${dash * fraction} ${dash}`}
          transform="rotate(-90 32 32)"
        />
        <text x="32" y="32" textAnchor="middle" dominantBaseline="central" fill="var(--mff-ink)" fontSize="11" fontWeight="700">
          {ringCenterText(done, total)}
        </text>
      </svg>
      <span>{label}</span>
    </div>
  );
}

export function NestedRings() {
  const [logs, setLogs] = useState<DemoEntry[]>([]);
  const all = tasksIn(TREE);
  const care = all.filter((task) => task.ring === "care");
  const careDone = care.filter((task) => logs.some((row) => row.id === task.id)).length;

  function count(node: Node) {
    const slots = tasksIn(node);
    const finished = slots.filter((task) => logs.some((row) => row.id === task.id)).length;
    return { finished, total: slots.length };
  }

  function row(node: Node, depth: number) {
    const tally = count(node);
    return (
      <li key={node.id}>
        <div className="nest-row" style={{ paddingLeft: depth * 20 }}>
          <FarmIcon name={node.icon} size={22} />
          <span>
            <strong>{node.name}</strong>
            <span className="mff-hint">
              {" "}
              {tally.finished} / {tally.total}
            </span>
          </span>
        </div>
        {node.tasks.map((task) => (
          <div key={task.id} className="app-todo nest-task" style={{ paddingLeft: depth * 20 + 28 }}>
            <FarmIcon name={task.icon} size={28} />
            <span className="app-todo-text">{task.title}</span>
            <CircleCheck
              done={logs.some((row) => row.id === task.id)}
              label={`Example: check ${task.title}`}
              onClick={() => setLogs((current) => toggleEntry(current, task.id, task.title))}
            />
          </div>
        ))}
        {node.children.length > 0 ? <ul className="nest-list list-none">{node.children.map((child) => row(child, depth + 1))}</ul> : null}
      </li>
    );
  }

  return (
    <div className="mff-dash" data-play="nested">
      <header className="mff-appbar">
        <h1>Dashboard</h1>
      </header>
      <section className="mff-card">
        <div className="mff-card-title">
          <h2>{COPY.today}</h2>
        </div>
        <div className="mff-rings">
          <Ring label={COPY.ringCare} done={careDone} total={care.length} />
          <Ring label={COPY.ringMeds} done={0} total={0} />
          <Ring label={COPY.ringEvents} done={0} total={0} />
        </div>
      </section>
      <section className="mff-card">
        <div className="mff-card-title">
          <h2>Home › Barn › Stall</h2>
        </div>
        <ul className="nest-list list-none">{row(TREE, 0)}</ul>
        <DemoLogList entries={logs} onRemove={(id) => setLogs((current) => current.filter((row) => row.id !== id))} />
        <p className="play-note">
          {DEMO_NOTE} Each animal&apos;s care slot counts once. A parent includes the animals in its sub-areas. The Dashboard Care dial is those same slots.
        </p>
      </section>
    </div>
  );
}
