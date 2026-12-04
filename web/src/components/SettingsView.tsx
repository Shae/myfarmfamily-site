"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { ThemePicker } from "@/components/ThemePicker";
import { QueryState } from "@/components/QueryState";
import { blockPerson, HISTORY_CHOICES, historyLabel, loadBlocks, loadHistoryDays, saveHistoryDays, unblockPerson } from "@/lib/account-settings";
import {
  readConfirmAfterLog,
  readPetPage,
  readTextStep,
  readUnits,
  writeConfirmAfterLog,
  writePetPage,
  writeTextStep,
  writeUnits,
  type PetPage,
  type Units,
} from "@/lib/device-settings";
import { loadMessagePeople } from "@/lib/farm-records";

export function SettingsView() {
  return (
    <div data-screen="settings">
      <h1 className="mt-0 text-3xl font-bold">Settings</h1>
      <ThemePicker bare />
      <HistoryCard />
      <DeviceCard />
      <BlockedCard />
      <p className="text-sm text-muted">Reminders, sounds, and checking for an update stay in the app.</p>
    </div>
  );
}

function HistoryCard() {
  const query = useQuery({ queryKey: ["history-days"], queryFn: loadHistoryDays });
  const client = useQueryClient();
  const [message, setMessage] = useState("");
  return (
    <article className="card mt-4 max-w-lg">
      <h2 className="mt-0 text-lg">Backup history</h2>
      <p className="text-sm text-muted">How long this account keeps history. A free account stays at 60 days.</p>
      <QueryState query={query} label="history" />
      <label className="block text-sm">
        Keep history for
        <select
          className="mt-1 block w-full rounded-lg border border-black/10 bg-paper px-3 py-2"
          value={query.data ?? 60}
          onChange={(event) => {
            const days = Number(event.target.value);
            setMessage("");
            void saveHistoryDays(days).then((result) => {
              setMessage(result.ok ? `History is kept for ${historyLabel(days)}.` : result.message);
              if (result.ok) void client.invalidateQueries({ queryKey: ["history-days"] });
            });
          }}
        >
          {HISTORY_CHOICES.map((choice) => (
            <option key={choice.days} value={choice.days}>
              {choice.label}
            </option>
          ))}
        </select>
      </label>
      {message ? <p>{message}</p> : null}
    </article>
  );
}

function DeviceCard() {
  const [step, setStep] = useState(2);
  const [units, setUnits] = useState<Units>("auto");
  const [page, setPage] = useState<PetPage>("detailed");
  const [confirm, setConfirm] = useState(true);
  useEffect(() => {
    setStep(readTextStep());
    setUnits(readUnits());
    setPage(readPetPage());
    setConfirm(readConfirmAfterLog());
  }, []);
  return (
    <article className="card mt-4 max-w-lg">
      <h2 className="mt-0 text-lg">This browser</h2>
      <label className="mt-2 block text-sm">
        Text size
        <input
          type="range"
          min={0}
          max={6}
          value={step}
          className="mt-1 block w-full"
          onChange={(event) => setStep(writeTextStep(Number(event.target.value)))}
        />
      </label>
      <label className="mt-2 block text-sm">
        Units
        <select
          className="mt-1 block w-full rounded-lg border border-black/10 bg-paper px-3 py-2"
          value={units}
          onChange={(event) => setUnits(writeUnits(event.target.value))}
        >
          <option value="auto">Automatic</option>
          <option value="metric">Metric</option>
          <option value="imperial">Imperial</option>
        </select>
      </label>
      <label className="mt-2 block text-sm">
        Animal page
        <select
          className="mt-1 block w-full rounded-lg border border-black/10 bg-paper px-3 py-2"
          value={page}
          onChange={(event) => setPage(writePetPage(event.target.value))}
        >
          <option value="simple">Cards</option>
          <option value="detailed">Tiles</option>
        </select>
      </label>
      <label className="mt-3 block text-sm">
        <input
          type="checkbox"
          checked={confirm}
          onChange={(event) => setConfirm(writeConfirmAfterLog(event.target.checked))}
        />{" "}
        Confirm after Log for many
      </label>
    </article>
  );
}

function BlockedCard() {
  const people = useQuery({ queryKey: ["message-people"], queryFn: loadMessagePeople });
  const blocks = useQuery({
    queryKey: ["blocks", people.data],
    queryFn: () => loadBlocks(people.data ?? []),
  });
  const client = useQueryClient();
  const [picked, setPicked] = useState("");
  const [message, setMessage] = useState("");
  const blocked = new Set((blocks.data ?? []).map((person) => person.id));
  const choices = (people.data ?? []).filter((person) => !blocked.has(person.id));
  return (
    <article className="card mt-4 max-w-lg">
      <h2 className="mt-0 text-lg">Blocked people</h2>
      <QueryState query={blocks} label="blocked people" />
      {(blocks.data ?? []).length === 0 ? <p className="text-sm text-muted">Nobody is blocked.</p> : null}
      <ul className="m-0 list-none p-0">
        {(blocks.data ?? []).map((person) => (
          <li key={person.id} className="mb-2">
            {person.name}{" "}
            <button
              type="button"
              className="chip"
              onClick={() => {
                void unblockPerson(person.id).then((result) => {
                  setMessage(result.ok ? "Unblocked." : result.message);
                  if (result.ok) void client.invalidateQueries({ queryKey: ["blocks"] });
                });
              }}
            >
              Unblock
            </button>
          </li>
        ))}
      </ul>
      <label className="block text-sm">
        Block someone you can already message
        <select className="mt-1 block w-full rounded-lg border border-black/10 bg-paper px-3 py-2" value={picked} onChange={(event) => setPicked(event.target.value)}>
          <option value="">Choose a person</option>
          {choices.map((person) => (
            <option key={person.id} value={person.id}>
              {person.name}
            </option>
          ))}
        </select>
      </label>
      <button
        type="button"
        className="btn mt-2"
        onClick={() => {
          void blockPerson(picked).then((result) => {
            setMessage(result.ok ? "Blocked." : result.message);
            if (result.ok) {
              setPicked("");
              void client.invalidateQueries({ queryKey: ["blocks"] });
            }
          });
        }}
      >
        Block
      </button>
      {message ? <p>{message}</p> : null}
    </article>
  );
}
