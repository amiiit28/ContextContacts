const API_URL = import.meta.env.VITE_API_URL ?? "http://localhost:4000/api";
const TOKEN_KEY = "contextcontacts_token";

export interface User {
  id: string;
  name: string;
  email: string;
}

export interface Contact {
  _id: string;
  name: string;
  email?: string;
  phone?: string;
  company?: string;
  notes?: string;
  createdAt?: string;
  metAt?: string;
  tags?: string[];
}

export interface Interaction {
  _id: string;
  transcript: string;
  summary?: string;
  followUpDate?: string;
  extracted: {
    metAt: string;
    promises: string[];
    tags: string[];
  };
  createdAt?: string;
}

export interface InteractionHistoryItem extends Interaction {
  contactId: { _id: string; name: string } | null;
}

export interface FollowUpItem {
  _id: string;
  contactId: { _id: string; name: string };
  title: string;
  dueAt: string;
  status: "pending" | "done" | "snoozed";
}

export type ContactInput = Omit<Contact, "_id" | "createdAt">;

export const getToken = () => localStorage.getItem(TOKEN_KEY);
export const setToken = (token: string | null) => {
  if (token) localStorage.setItem(TOKEN_KEY, token);
  else localStorage.removeItem(TOKEN_KEY);
};

async function call<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await fetch(`${API_URL}${path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(getToken() ? { Authorization: `Bearer ${getToken()}` } : {}),
      ...options.headers
    }
  });
  if (!response.ok) {
    const body = await response.json().catch(() => ({}));
    throw new Error(body.error?.message ?? body.message ?? "Something went wrong");
  }
  if (response.status === 204) return undefined as T;
  return response.json();
}

export const api = {
  register: (data: { name: string; email: string; password: string }) =>
    call<{ token: string; user: User }>("/auth/register", { method: "POST", body: JSON.stringify(data) }),
  login: (data: { email: string; password: string }) =>
    call<{ token: string; user: User }>("/auth/login", { method: "POST", body: JSON.stringify(data) }),
  me: () => call<User>("/auth/me"),
  contacts: () => call<{ items: Contact[] }>("/contacts").then((result) => result.items),
  contact: (id: string) => call<Contact>(`/contacts/${id}`),
  createContact: (data: ContactInput) => call<Contact>("/contacts", { method: "POST", body: JSON.stringify(data) }),
  updateContact: (id: string, data: Partial<ContactInput>) =>
    call<Contact>(`/contacts/${id}`, { method: "PATCH", body: JSON.stringify(data) }),
  deleteContact: (id: string) => call<void>(`/contacts/${id}`, { method: "DELETE" }),
  voiceNote: (id: string, form: FormData) => fetch(`${API_URL}/contacts/${id}/voice-note`, { method: "POST", headers: getToken() ? { Authorization: `Bearer ${getToken()}` } : {}, body: form }).then(async (result) => {
    const body = await result.json().catch(() => ({}));
    if (!result.ok) throw new Error(body.error?.message ?? "Could not transcribe");
    return body;
  }),
  saveInteraction: (id: string, data: unknown) => call(`/contacts/${id}/interactions`, { method: "POST", body: JSON.stringify(data) }),
  interactions: (id: string) => call<{ items: Interaction[] }>(`/contacts/${id}/interactions`).then((result) => result.items),
  interactionHistory: (page = 1) =>
    call<{ items: InteractionHistoryItem[]; pagination: { page: number; limit: number; total: number; pages: number } }>(`/contacts/history/interactions?page=${page}`),
  followups: (status = "pending", due?: "upcoming") =>
    call<{ items: FollowUpItem[] }>(`/followups?status=${status}${due ? `&due=${due}` : ""}`).then((result) => result.items),
  updateFollowup: (id: string, data: { status: "done" | "snoozed"; snoozeUntil?: string }) =>
    call(`/followups/${id}`, { method: "PATCH", body: JSON.stringify(data) })
};
