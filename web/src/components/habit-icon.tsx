import {
  BookOpen,
  ClipboardList,
  Droplets,
  Dumbbell,
  Flower2,
  MoonStar,
  Sparkles,
  type LucideIcon,
} from "lucide-react";
import type { HabitIconKey } from "@/lib/types";

export const habitIcons: Record<HabitIconKey, { icon: LucideIcon; label: string }> = {
  fitness: { icon: Dumbbell, label: "Fitness" },
  read: { icon: BookOpen, label: "Reading" },
  mind: { icon: Flower2, label: "Mindfulness" },
  water: { icon: Droplets, label: "Water" },
  plan: { icon: ClipboardList, label: "Planning" },
  sleep: { icon: MoonStar, label: "Sleep" },
  other: { icon: Sparkles, label: "Other" },
};

export const habitColors: Record<HabitIconKey, string> = {
  fitness: "#ef4444",
  read: "#4f8ef7",
  mind: "#a78bfa",
  water: "#14b8a6",
  plan: "#b3a06a",
  sleep: "#6366f1",
  other: "#ec4899",
};

export function HabitIcon({
  name,
  size = 20,
  className,
}: {
  name: HabitIconKey;
  size?: number;
  className?: string;
}) {
  const I = habitIcons[name].icon;
  return <I size={size} className={className} style={{ color: "var(--ink-2)" }} />;
}
