import {
  BarChart3,
  Boxes,
  CalendarDays,
  CalendarRange,
  CheckCheck,
  CircleHelp,
  ClipboardPlus,
  Database,
  FolderClosed,
  FolderOpen,
  History,
  Store,
  UsersRound,
  type LucideIcon,
} from "lucide-react";
import type { IconoModulo } from "@/lib/permisos";

export const ICONOS_MODULO: Record<IconoModulo, LucideIcon> = {
  solicitar: ClipboardPlus,
  abiertos: FolderOpen,
  cerrados: FolderClosed,
  aprobaciones: CheckCheck,
  agenda: CalendarDays,
  administracion: UsersRound,
  historial: History,
  ayuda: CircleHelp,
  exhibiciones: Store,
  "base-datos": Database,
  almacenes: Boxes,
  "agenda-tecnicos": CalendarRange,
  bi: BarChart3,
};
