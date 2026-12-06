export type City = {
  slug: string;
  name: string;
  active: boolean;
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
  user_id: string;
  sender_name: string;
  body: string;
  hidden: boolean;
  created_at: string;
};
