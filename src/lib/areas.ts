// Well-known residential areas renters look in, per city. Used as suggestions in
// profile step 3 ("Preferred neighbourhoods") and as filter chips on Discover.
//
// Order matters: the first POPULAR_COUNT names of each city are shown as chips
// straight away; the rest come up when someone types in the search box.
// Matching compares area names exactly, so picking from this list (instead of
// typing "koramangla") is what lets two people's areas line up.
// Keep existing names as they are: people's saved profiles use them.

export const POPULAR_COUNT = 8;

export const CITY_AREAS: Record<string, string[]> = {
  hyderabad: [
    "Gachibowli", "Madhapur", "Hitech City", "Kondapur", "Kukatpally", "Manikonda", "Banjara Hills", "Jubilee Hills",
    "Financial District", "Nanakramguda", "Kokapet", "Narsingi", "Puppalaguda", "Nallagandla", "Chandanagar", "Miyapur",
    "KPHB Colony", "Begumpet", "Ameerpet", "Somajiguda", "Himayatnagar", "Secunderabad", "Sainikpuri", "Kompally",
    "Tolichowki", "Mehdipatnam", "Attapur", "Uppal", "Dilsukhnagar", "LB Nagar",
  ],
  bangalore: [
    "Koramangala", "HSR Layout", "Indiranagar", "BTM Layout", "Bellandur", "Whitefield", "Marathahalli", "Electronic City",
    "Jayanagar", "JP Nagar", "Sarjapur Road", "Brookefield", "Mahadevapura", "KR Puram", "Kadugodi", "CV Raman Nagar",
    "Domlur", "Ejipura", "Bannerghatta Road", "Banashankari", "Basavanagudi", "Malleshwaram", "Rajajinagar",
    "Frazer Town", "Richmond Town", "Hebbal", "Kalyan Nagar", "Kammanahalli", "RT Nagar", "Hennur", "Thanisandra",
    "Yelahanka",
  ],
  pune: [
    "Koregaon Park", "Viman Nagar", "Baner", "Hinjewadi", "Kharadi", "Aundh", "Wakad", "Kalyani Nagar",
    "Balewadi", "Pimple Saudagar", "Magarpatta", "Hadapsar", "Kothrud", "Shivajinagar", "Deccan Gymkhana",
    "Erandwane", "Karve Nagar", "Bavdhan", "Pashan", "Sus", "Yerawada", "Wagholi", "Camp", "Wanowrie", "Kondhwa",
    "Undri", "Katraj", "Pimpri", "Chinchwad", "Nigdi",
  ],
  "delhi-ncr": [
    "Gurugram Sector 43", "DLF Phase 3", "Hauz Khas", "Saket", "Noida Sector 62", "Lajpat Nagar", "Indirapuram",
    "Malviya Nagar", "DLF Phase 4", "Golf Course Road", "Sohna Road", "Sushant Lok", "South City", "Palam Vihar",
    "Green Park", "Greater Kailash", "Kalkaji", "Vasant Kunj", "Munirka", "Rajouri Garden", "Janakpuri", "Dwarka",
    "Karol Bag", "Rajinder Nagar", "Patel Nagar", "Mukherjee Nagar", "Kamla Nagar", "Pitampura", "Laxmi Nagar",
    "Mayur Vihar", "Noida Sector 18", "Noida Sector 50", "Noida Sector 137", "Greater Noida West", "Vaishali",
  ],
  mumbai: [
    "Andheri West", "Bandra West", "Powai", "Lower Parel", "Goregaon", "Malad", "Andheri East", "Santacruz",
    "Khar", "Juhu", "Versova", "Jogeshwari", "Kandivali", "Borivali", "Bandra East", "Kurla", "Dadar", "Worli",
    "Prabhadevi", "Mahim", "Matunga", "Sion", "Chembur", "Ghatkopar", "Vikhroli", "Mulund", "Colaba", "Thane West",
    "Vashi", "Kharghar",
  ],
  chennai: [
    "Adyar", "Velachery", "OMR", "T. Nagar", "Anna Nagar", "Nungambakkam", "Thoraipakkam", "Sholinganallur",
    "Perungudi", "Navalur", "Siruseri", "Kelambakkam", "Thiruvanmiyur", "Besant Nagar", "Mylapore", "Alwarpet",
    "Royapettah", "Egmore", "Kilpauk", "Guindy", "Ashok Nagar", "KK Nagar", "Vadapalani", "Kodambakkam", "Porur",
    "Medavakkam", "Tambaram", "Chromepet", "Pallavaram", "Ambattur", "Perambur",
  ],
};

export function cityAreas(city: string | null | undefined): string[] {
  return CITY_AREAS[city ?? ""] ?? [];
}

/** Suggestions for what someone typed: names that start with it first, then names that contain it. */
export function searchAreas(city: string | null | undefined, query: string, limit = 8): string[] {
  const q = query.trim().toLowerCase().replace(/\s+/g, " ");
  if (!q) return [];
  const all = cityAreas(city);
  const starts = all.filter((a) => a.toLowerCase().startsWith(q) || a.toLowerCase().split(/[\s.]+/).some((w) => w.startsWith(q)));
  const contains = all.filter((a) => !starts.includes(a) && a.toLowerCase().includes(q));
  return [...starts, ...contains].slice(0, limit);
}

/** If a typed name is a known area (ignoring case and spacing), use the list's spelling. */
export function canonicalArea(city: string | null | undefined, typed: string): string {
  const t = typed.trim().replace(/\s+/g, " ");
  const key = t.toLowerCase().replace(/[^a-z0-9]/g, "");
  return cityAreas(city).find((a) => a.toLowerCase().replace(/[^a-z0-9]/g, "") === key) ?? t;
}
