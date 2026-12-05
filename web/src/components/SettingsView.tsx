"use client";

import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { SelectField } from "@/components/SelectField";
import { ThemePicker } from "@/components/ThemePicker";
import { QueryState } from "@/components/QueryState";
import { blockPerson, HISTORY_CHOICES, historyLabel, loadBlocks, loadHistoryDays, saveHistoryDays, unblockPerson } from "@/lib/account-settings";
import {
  ALERT_KINDS,
  CARE_ACTIONS,
  readAlertPrefs,
  readConfirmAfterLog,
  readHiddenActions,
  readPetPage,
  readReminders,
  readTextStep,
  readTrashGrace,
  readUnits,
  readUseLocation,
  textFactor,
  writeAlertPrefs,
  writeConfirmAfterLog,
  writeHiddenActions,
  writePetPage,
  writeReminders,
  writeTextStep,
  writeTrashGrace,
  writeUnits,
  writeUseLocation,
  type PetPage,
  type Units,
} from "@/lib/device-settings";
import { kindLabel } from "@/lib/action-icons";
import Link from "next/link";
import { withPreview } from "@/lib/preview";
import { loadContacts, loadMessagePeople, textOf } from "@/lib/farm-records";

export function SettingsView() {
  return (
    <div data-screen="settings">
      <h1 className="mt-0 text-3xl font-bold">Settings</h1>
      <p className="text-sm text-muted">Kid mode is turned on from a parent account in the My Farm Family app on a phone.</p>
      <BlockedCard />
      <p className="text-sm">
        <Link href={withPreview("/app/section/access/")}>Family access</Link>
      </p>
      <DeviceCard />
      <HistoryCard />
      <LocationCard />
      <AlertCard />
      <ActionsCard />
      <p className="text-sm text-muted">Sounds and checking for an update stay in the My Farm Family app on a phone.</p>
      <ThemePicker bare />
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
      <SelectField
        label="Keep history for"
        value={String(query.data ?? 60)}
        onChange={(value) => {
          const days = Number(value);
          setMessage("");
          void saveHistoryDays(days).then((result) => {
            setMessage(result.ok ? `History is kept for ${historyLabel(days)}.` : result.message);
            if (result.ok) void client.invalidateQueries({ queryKey: ["history-days"] });
          });
        }}
        options={HISTORY_CHOICES.map((choice) => ({ value: String(choice.days), label: choice.label }))}
      />
      {message ? <p>{message}</p> : null}
    </article>
  );
}

function DeviceCard() {
  const [step, setStep] = useState(2);
  const [units, setUnits] = useState<Units>("auto");
  const [page, setPage] = useState<PetPage>("detailed");
  const [confirm, setConfirm] = useState(true);
  const [grace, setGrace] = useState("30");
  const [reminders, setReminders] = useState(true);
  useEffect(() => {
    setStep(readTextStep());
    setUnits(readUnits());
    setPage(readPetPage());
    setConfirm(readConfirmAfterLog());
    setGrace(String(readTrashGrace()));
    setReminders(readReminders());
  }, []);
  return (
    <article className="card mt-4 max-w-lg">
      <h2 className="mt-0 text-lg">This browser</h2>
      <p className="text-sm text-muted">These stay on this browser. Only the dashboard layout is saved with the account.</p>
      <label className="mt-2 block text-sm font-bold">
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
      <p style={{ fontSize: `${textFactor(step)}rem` }}>The quick brown fox jumps over the lazy dog.</p>
      <SelectField
        label="Units"
        value={units}
        onChange={(value) => setUnits(writeUnits(value))}
        options={[
          { value: "auto", label: "Automatic" },
          { value: "metric", label: "Metric" },
          { value: "imperial", label: "Imperial" },
        ]}
      />
      <SelectField
        label="Animal page"
        value={page}
        onChange={(value) => setPage(writePetPage(value))}
        options={[
          { value: "simple", label: "Cards" },
          { value: "detailed", label: "Tiles" },
        ]}
      />
      <label className="mt-3 block text-sm">
        <input
          type="checkbox"
          checked={confirm}
          onChange={(event) => setConfirm(writeConfirmAfterLog(event.target.checked))}
        />{" "}
        Confirm after logging
      </label>
      <label className="mt-3 block text-sm">
        <input type="checkbox" checked={reminders} onChange={(event) => setReminders(writeReminders(event.target.checked))} /> Event reminders
      </label>
      <SelectField
        label="Trash grace"
        value={grace}
        onChange={(value) => setGrace(String(writeTrashGrace(Number(value))))}
        options={[7, 14, 30, 60].map((days) => ({ value: String(days), label: `${days} days` }))}
      />
    </article>
  );
}

function LocationCard() {
  const [on, setOn] = useState(false);
  useEffect(() => setOn(readUseLocation()), []);
  return (
    <article className="card mt-4 max-w-lg">
      <h2 className="mt-0 text-lg">Use my location</h2>
      <label className="block text-sm">
        <input type="checkbox" checked={on} onChange={(event) => setOn(writeUseLocation(event.target.checked))} /> Use this browser's location when a Place asks for it
      </label>
    </article>
  );
}

function AlertCard() {
  const [kinds, setKinds] = useState<string[]>([...ALERT_KINDS]);
  const [soon, setSoon] = useState("1");
  useEffect(() => {
    const prefs = readAlertPrefs();
    setKinds(prefs.kinds);
    setSoon(String(prefs.soonDays));
  }, []);
  function save(nextKinds: string[], nextSoon: string) {
    writeAlertPrefs({ kinds: nextKinds, soonDays: Number(nextSoon) });
  }
  return (
    <article className="card mt-4 max-w-lg">
      <h2 className="mt-0 text-lg">Alert settings</h2>
      <p className="text-sm text-muted">Which dashboard alerts show, and how soon a coming item counts.</p>
      {ALERT_KINDS.map((kind) => (
        <label key={kind} className="block text-sm">
          <input
            type="checkbox"
            checked={kinds.includes(kind)}
            onChange={(event) => {
              const next = event.target.checked ? [...kinds, kind] : kinds.filter((item) => item !== kind);
              setKinds(next);
              save(next, soon);
            }}
          />{" "}
          {kind}
        </label>
      ))}
      <SelectField
        label="How soon"
        value={soon}
        onChange={(value) => {
          setSoon(value);
          save(kinds, value);
        }}
        options={[0, 1, 3, 7].map((days) => ({ value: String(days), label: days === 0 ? "On the day" : `${days} days` }))}
      />
    </article>
  );
}

function ActionsCard() {
  const [hidden, setHidden] = useState<string[]>([]);
  useEffect(() => setHidden(readHiddenActions()), []);
  return (
    <article className="card mt-4 max-w-lg">
      <h2 className="mt-0 text-lg">Manage care actions</h2>
      {CARE_ACTIONS.map((kind) => (
        <label key={kind} className="block text-sm">
          <input
            type="checkbox"
            checked={!hidden.includes(kind)}
            onChange={(event) => {
              const next = event.target.checked ? hidden.filter((item) => item !== kind) : [...hidden, kind];
              setHidden(writeHiddenActions(next));
            }}
          />{" "}
          {kindLabel(kind)}
        </label>
      ))}
    </article>
  );
}

function BlockedCard() {
  const people = useQuery({
    queryKey: ["block-people"],
    queryFn: async () => {
      const [messages, contacts] = await Promise.all([loadMessagePeople(), loadContacts()]);
      const rows = [
        ...messages,
        ...(contacts.rows ?? []).map((row) => ({ id: textOf(row, ["linked_user_id"]), name: textOf(row, ["name"], "Contact") })),
      ].filter((person) => person.id);
      const seen = new Set<string>();
      return rows.filter((person) => (seen.has(person.id) ? false : (seen.add(person.id), true)));
    },
  });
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
              className="btn quiet"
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
      <SelectField
        label="Block someone from messages or contacts"
        value={picked}
        onChange={setPicked}
        options={[{ value: "", label: "Choose a person" }, ...choices.map((person) => ({ value: person.id, label: person.name }))]}
      />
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
