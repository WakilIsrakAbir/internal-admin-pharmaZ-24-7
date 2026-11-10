import { StatusBadge, type StatusTone } from "@/components/feedback/status-badge";
import { env, type AppEnvironment } from "@/config/env";

const config: Record<AppEnvironment, { label: string; tone: StatusTone }> = {
  development: { label: "Development", tone: "info" },
  staging: { label: "Staging", tone: "warning" },
  production: { label: "Production", tone: "danger" },
};

/** Always visible so nobody edits production thinking it is staging. */
export function EnvironmentBadge() {
  const { label, tone } = config[env.appEnv];
  return (
    <StatusBadge tone={tone} className="uppercase tracking-wide">
      {label}
    </StatusBadge>
  );
}
