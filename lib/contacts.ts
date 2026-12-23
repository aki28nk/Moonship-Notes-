"use client";

/**
 * Local contact profiles for the sharing loop (#12). These are not accounts:
 * each entry is a display name + username kept on this device, so you can pick
 * people you already share notes with without a server round-trip.
 */

export interface Contact {
  username: string;
  displayName: string;
  /** Profile picture from the user directory, when one exists (#33). */
  avatarUrl?: string | null;
  addedAt: string;
}

const STORAGE_KEY = "moonship:contacts";

export function loadContacts(): Contact[] {
  if (typeof window === "undefined") return [];
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    const parsed = raw ? (JSON.parse(raw) as unknown) : [];
    if (!Array.isArray(parsed)) return [];
    return parsed.filter(
      (entry): entry is Contact =>
        Boolean(entry) &&
        typeof (entry as Contact).username === "string" &&
        typeof (entry as Contact).displayName === "string",
    );
  } catch {
    return [];
  }
}

function persist(contacts: Contact[]): Contact[] {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(contacts));
  } catch {
    // Storage disabled: the list only lasts for this session.
  }
  return contacts;
}

export function addContact(username: string, displayName?: string, avatarUrl?: string | null): Contact[] {
  const clean = username.trim().toLowerCase();
  const contacts = loadContacts().filter((contact) => contact.username !== clean);
  return persist([
    ...contacts,
    {
      username: clean,
      displayName: (displayName ?? clean).trim() || clean,
      avatarUrl: avatarUrl ?? null,
      addedAt: new Date().toISOString(),
    },
  ]);
}

export function removeContact(username: string): Contact[] {
  return persist(loadContacts().filter((contact) => contact.username !== username));
}
