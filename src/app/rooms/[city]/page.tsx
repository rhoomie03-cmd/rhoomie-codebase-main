"use client";

import { useParams } from "next/navigation";
import { ChatRoom } from "@/components/rooms/ChatRoom";
import { useRooms } from "@/components/rooms/RoomsContext";
import { Alert } from "@/components/Alert";

export default function CityRoomPage() {
  const { city } = useParams<{ city: string }>();
  const { cities } = useRooms();
  const room = cities.find((c) => c.slug === city);
  if (!room) {
    return (
      <div className="m-auto max-w-md p-6">
        <Alert tone="info">This city&apos;s room isn&apos;t open yet. We&apos;re starting with {cities.map((c) => c.name).join(" and ")}.</Alert>
      </div>
    );
  }
  return <ChatRoom key={room.slug} city={room} />;
}
