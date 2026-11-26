import type { LucideIcon } from "lucide-react";
import {
  AlarmClock,
  CalendarClock,
  CalendarDays,
  FolderKanban,
  Inbox,
  LayoutDashboard,
  ListTodo,
  Settings,
  Timer,
} from "lucide-react";

export type NavigationItem = {
  href: string;
  label: string;
  icon: LucideIcon;
};

export const navigation = {
  home: { href: "/", label: "Inicio", icon: LayoutDashboard },
  projects: { href: "/projects", label: "Proyectos", icon: FolderKanban },
  tasks: { href: "/tasks", label: "Tareas", icon: ListTodo },
  events: { href: "/events", label: "Eventos", icon: CalendarDays },
  timeblocks: { href: "/timeblocks", label: "Agenda", icon: CalendarClock },
  focus: { href: "/focus", label: "Modo enfoque", icon: Timer },
  quickNotes: { href: "/quick-notes", label: "Capturas rápidas", icon: Inbox },
  reminders: { href: "/reminders", label: "Recordatorios", icon: AlarmClock },
  settings: { href: "/settings", label: "Ajustes", icon: Settings },
} satisfies Record<string, NavigationItem>;

export const desktopPrimaryItems = [
  navigation.home,
  navigation.projects,
  navigation.tasks,
  navigation.timeblocks,
  navigation.focus,
  navigation.reminders,
] satisfies NavigationItem[];

export const desktopSecondaryItems = [navigation.settings] satisfies NavigationItem[];

export const mobilePrimaryItems = [
  { ...navigation.home, label: "Hoy" },
  { ...navigation.tasks, label: "Tareas" },
  { ...navigation.focus, label: "Enfoque" },
  { ...navigation.projects, label: "Proyectos" },
] satisfies NavigationItem[];

export const mobileMoreItems = [
  navigation.quickNotes,
  navigation.timeblocks,
  navigation.reminders,
] satisfies NavigationItem[];

export const mobileMoreAccountItems = [navigation.settings] satisfies NavigationItem[];

export function isNavigationItemActive(pathname: string, href: string) {
  return href === "/" ? pathname === "/" : pathname === href || pathname.startsWith(`${href}/`);
}
