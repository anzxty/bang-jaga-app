"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useCurrentMember, useHydrated } from "@/lib/use-hydrated";
import { LogoMark } from "@/components/logo";

export default function Home() {
  const ready = useHydrated();
  const member = useCurrentMember();
  const router = useRouter();
  useEffect(() => {
    if (ready) router.replace(member ? "/sell" : "/login");
  }, [ready, member, router]);
  return (
    <div className="flex min-h-dvh items-center justify-center">
      <LogoMark className="animate-pulse" />
    </div>
  );
}
