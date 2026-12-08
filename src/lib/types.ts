export type City = {
  slug: string;
  name: string;
  active: boolean;
  sort_order: number;
};

/** A smaller chatroom inside a city (e.g. "Gachibowli & HITEC City" in Hyderabad). */
export type SubRoom = {
  city_slug: string;
  slug: string;
  name: string;
  sort_order: number;
};

export type Profile = {
  id: string;
  full_name: string | null;
  city_slug: string | null;
};

export type ChatMessage = {
  id: number;
  city_slug: string;
  /** "general" is the city-wide room. Missing until the sub-rooms SQL has been run. */
  room?: string;
  user_id: string;
  sender_name: string;
  body: string;
  hidden: boolean;
  created_at: string;
};
