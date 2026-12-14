import {
  Activity,
  BookOpen,
  BrainCircuit,
  CalendarClock,
  CloudSun,
  Code2,
  Droplets,
  LayoutDashboard,
  Map,
  Radio,
  Settings,
  Sprout,
  type LucideIcon,
} from "lucide-react";
import type { MsgKey } from "../../lib/i18n";

export type NavItem = { to: string; key: MsgKey; icon: LucideIcon; group: "operate" | "analyse" | "system"; primary?: boolean };

export const NAV: NavItem[] = [
  { to: "/", key: "nav.overview", icon: LayoutDashboard, group: "operate", primary: true },
  { to: "/farms", key: "nav.farms", icon: Map, group: "operate" },
  { to: "/fields", key: "nav.fields", icon: Sprout, group: "operate", primary: true },
  { to: "/planner", key: "nav.planner", icon: CalendarClock, group: "operate", primary: true },
  { to: "/weather", key: "nav.weather", icon: CloudSun, group: "operate" },
  { to: "/sensors", key: "nav.sensors", icon: Radio, group: "operate", primary: true },
  { to: "/analytics", key: "nav.analytics", icon: Droplets, group: "analyse" },
  { to: "/ai", key: "nav.ai", icon: BrainCircuit, group: "analyse" },
  { to: "/logs", key: "nav.logs", icon: Activity, group: "analyse" },
  { to: "/developer", key: "nav.api", icon: Code2, group: "system" },
  { to: "/docs", key: "nav.docs", icon: BookOpen, group: "system" },
  { to: "/settings", key: "nav.settings", icon: Settings, group: "system" },
];
