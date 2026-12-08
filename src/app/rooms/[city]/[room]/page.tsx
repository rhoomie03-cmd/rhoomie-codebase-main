"use client";

import Link from "next/link";
import { useParams } from "next/navigation";
import { ChatRoom } from "@/components/rooms/ChatRoom";
import { useRooms } from "@/components/rooms/RoomsContext";
import { Alert } from "@/components/Alert";

// A room inside a city, e.g. /rooms/hyderabad/gachibowli-hitec-city.
export default function SubRoomPage() {
  const { city, room } = useParams<{ city: string; room: string }>();
  const { cities, subRooms } = useRooms();
  const c = cities.find((x) => x.slug === city);
  const r = subRooms[city]?.find((x) => x.slug === room);
  if (!c || !r) {
    return (
      <div className="m-auto max-w-md p-6">
        <Alert tone="info">
          This room doesn&apos;t exist.{" "}
          <Link href={c ? `/rooms/${c.slug}` : "/rooms"} className="font-semibold text-teal">
            {c ? `Go to all of ${c.name}` : "See all city rooms"}
          </Link>
        </Alert>
      </div>
    );
  }
  return <ChatRoom key={`${c.slug}/${r.slug}`} city={c} room={r} grouped />;
}
