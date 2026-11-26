"use client";

import { CheckCircle2, GraduationCap, Loader2, RefreshCw, Trash2 } from "lucide-react";
import Image from "next/image";
import { useState } from "react";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ConfirmModal } from "@/components/ui/ConfirmModal";
import { cleanIntegrationTasks, connectIntegration, disconnectIntegration, getIntegrations, syncIntegration, type ConnectIntegrationPayload } from "@/features/integrations/api/integrations";
import { UNIVERSITY_CATALOG } from "@/features/integrations/universities";
import type { IntegrationAccount, IntegrationProvider } from "@/types/entities";

type ConnectMode = "credentials" | "token";
type ConfirmTarget = { kind: "clean" } | { kind: "disconnect"; account: IntegrationAccount };

const PROVIDER_LABEL: Record<IntegrationProvider, string> = {
  MOODLE: "Moodle",
};

const ITLA = UNIVERSITY_CATALOG[0]!;

export function IntegrationManager() {
  const [connectMode, setConnectMode] = useState<ConnectMode>("credentials");
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [token, setToken] = useState("");
  const [confirm, setConfirm] = useState<ConfirmTarget | null>(null);
  const queryClient = useQueryClient();

  const accountQuery = useQuery({ queryKey: ["integrations"], queryFn: () => getIntegrations() });
  const accounts = accountQuery.data ?? [];

  function invalidateAll() {
    void queryClient.invalidateQueries({ queryKey: ["integrations"] });
    void queryClient.invalidateQueries({ queryKey: ["tasks"] });
    void queryClient.invalidateQueries({ queryKey: ["integration-tasks"] });
    void queryClient.invalidateQueries({ queryKey: ["projects"] });
  }

  const connectMutation = useMutation({
    mutationFn: ({ provider, payload }: { provider: IntegrationProvider; payload: ConnectIntegrationPayload }) =>
      connectIntegration(provider, payload),
    onSuccess: async (account) => {
      setUsername("");
      setPassword("");
      setToken("");
      invalidateAll();
      await syncMutation.mutateAsync({ provider: account.provider, id: account.id });
    },
    onError: (error) => {
      invalidateAll();
      toast.error(error instanceof Error ? error.message : "No se pudo conectar con ITLA.");
    },
  });

  const syncMutation = useMutation({
    mutationFn: ({ provider, id }: { provider: IntegrationProvider; id: string }) => syncIntegration(provider, id),
    onSuccess: () => {
      invalidateAll();
    },
    onError: (error) => toast.error(error instanceof Error ? error.message : "No se pudo sincronizar."),
  });

  const disconnectMutation = useMutation({
    mutationFn: ({ provider, id }: { provider: IntegrationProvider; id: string }) => disconnectIntegration(provider, id),
    onSuccess: () => {
      setConfirm(null);
      invalidateAll();
      toast.success("Cuenta desconectada y sus tareas pendientes eliminadas.");
    },
    onError: () => toast.error("No se pudo desconectar la cuenta."),
  });

  const cleanMutation = useMutation({
    mutationFn: () => cleanIntegrationTasks(),
    onSuccess: (removed) => {
      setConfirm(null);
      invalidateAll();
      toast.success(`Tareas pendientes de ITLA eliminadas (${removed}). Sincroniza para traerlas de nuevo.`);
    },
    onError: () => toast.error("No se pudieron limpiar las tareas."),
  });

  function submitConnect(e: React.FormEvent) {
    e.preventDefault();
    const payload: ConnectIntegrationPayload = {
      domain: ITLA.domain,
      ...(connectMode === "credentials" ? { username, password } : { token }),
    };
    connectMutation.mutate({ provider: ITLA.provider, payload });
  }

  const isSupported = typeof window !== "undefined";

  return (
    <section className="space-y-8">
      <div className="max-w-2xl rounded-lg border border-outline-variant bg-surface p-container-padding shadow-cadence-1">
        <div className="flex items-start gap-3">
          {ITLA.logoUrl ? (
            <Image alt={`${ITLA.name} logo`} height={36} className="h-9 w-auto object-contain" src={ITLA.logoUrl} width={128} />
          ) : (
            <GraduationCap className="mt-0.5 text-primary" size={20} />
          )}
          <div>
            <h2 className="font-headline-xs text-headline-xs">{ITLA.name} · Aula Virtual</h2>
            <p className="mt-1 font-body-sm text-body-sm text-on-surface-variant">{ITLA.helpHint}</p>
          </div>
        </div>

        <form className="mt-4 space-y-3 border-t border-outline-variant pt-4" onSubmit={(e) => void submitConnect(e)}>
          <label className="block">
            <span className="font-label-md text-label-md text-on-surface-variant">Dominio</span>
            <input
              className="mt-1 min-h-11 w-full rounded-md border border-outline-variant bg-surface px-3 py-2 font-body-md text-body-md outline-none transition-colors focus:border-secondary"
              readOnly
              type="text"
              value={ITLA.domain}
            />
          </label>

          <div className="flex gap-2">
            {(["credentials", "token"] as const).map((m) => (
              <button
                className={`min-h-11 rounded-md border px-3 py-2 font-body-sm text-body-sm transition-colors ${connectMode === m ? "border-primary bg-primary text-on-primary" : "border-outline-variant bg-surface text-on-surface-variant hover:bg-surface-container-low hover:text-on-surface"}`}
                key={m}
                onClick={() => setConnectMode(m)}
                type="button"
              >
                {m === "credentials" ? "Usuario y contraseña" : "Token"}
              </button>
            ))}
          </div>

          {connectMode === "credentials" ? (
            <>
              <label className="block">
                <span className="font-label-md text-label-md text-on-surface-variant">Usuario</span>
                <input
                  className="mt-1 min-h-11 w-full rounded-md border border-outline-variant bg-surface px-3 py-2 font-body-md text-body-md outline-none transition-colors focus:border-secondary"
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Tu usuario de ITLA"
                  required
                  value={username}
                />
              </label>
              <label className="block">
                <span className="font-label-md text-label-md text-on-surface-variant">Contraseña</span>
                <input
                  autoComplete="current-password"
                  className="mt-1 min-h-11 w-full rounded-md border border-outline-variant bg-surface px-3 py-2 font-body-md text-body-md outline-none transition-colors focus:border-secondary"
                  onChange={(e) => setPassword(e.target.value)}
                  required
                  type="password"
                  value={password}
                />
              </label>
            </>
          ) : (
            <label className="block">
              <span className="font-label-md text-label-md text-on-surface-variant">Token del web service</span>
              <input
                className="mt-1 min-h-11 w-full rounded-md border border-outline-variant bg-surface px-3 py-2 font-body-md text-body-md outline-none transition-colors focus:border-secondary"
                onChange={(e) => setToken(e.target.value)}
                placeholder="Pega el token generado en Preferencias › Claves de seguridad"
                required
                type="password"
                value={token}
              />
            </label>
          )}

          {connectMutation.isError && <p className="font-body-sm text-body-sm text-error">{connectMutation.error instanceof Error ? connectMutation.error.message : "No se pudo conectar."}</p>}

          <button
            className="min-h-11 rounded-md bg-primary px-4 py-2 font-body-md text-body-md text-on-primary transition-colors hover:bg-primary/90 disabled:opacity-50"
            disabled={connectMutation.isPending || !isSupported}
            type="submit"
          >
            {connectMutation.isPending ? <Loader2 className="mr-2 inline animate-spin" size={16} /> : null}
            Conectar y sincronizar
          </button>
        </form>
      </div>

      {accountQuery.isLoading ? (
        <p className="font-body-sm text-body-sm text-on-surface-variant">Cargando cuentas…</p>
      ) : accounts.length > 0 ? (
        accounts.map((account) => (
          <div className="max-w-2xl rounded-lg border border-outline-variant bg-surface p-container-padding shadow-cadence-1" key={account.id}>
            <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <GraduationCap className="text-primary" size={18} />
                  <span className="font-headline-xs text-headline-xs">{new URL(account.domain).host}</span>
                  <span className="rounded-full bg-surface-container-high px-2 py-0.5 font-label-caps text-label-caps uppercase text-on-surface-variant">
                    {PROVIDER_LABEL[account.provider]}
                  </span>
                  {account.enabled ? <CheckCircle2 className="text-primary" size={16} /> : null}
                </div>
                {account.username ? <p className="mt-1 font-body-sm text-body-sm text-on-surface-variant">Usuario: {account.username}</p> : null}
                <p className="mt-1 font-body-sm text-body-sm text-on-surface-variant">
                  {account.lastSyncAt ? `Última sincronización: ${new Date(account.lastSyncAt).toLocaleString()}` : "Sin sincronizar"}
                </p>
                {account.syncError ? <p className="mt-2 text-xs text-error">{account.syncError}</p> : null}
              </div>
              <div className="flex shrink-0 gap-2">
                <button
                  className="flex h-11 w-11 items-center justify-center rounded-md border border-outline-variant text-secondary transition-colors hover:bg-surface-container-low disabled:opacity-50"
                  disabled={syncMutation.isPending}
                  onClick={() => syncMutation.mutate({ provider: account.provider, id: account.id })}
                  title="Sincronizar"
                  type="button"
                >
                  {syncMutation.isPending ? <Loader2 className="animate-spin" size={16} /> : <RefreshCw size={16} />}
                </button>
                <button
                  className="flex h-11 w-11 items-center justify-center rounded-md border border-outline-variant text-error transition-colors hover:bg-error-container disabled:opacity-50"
                  onClick={() => setConfirm({ kind: "disconnect", account })}
                  title="Desconectar"
                  type="button"
                >
                  <Trash2 size={16} />
                </button>
              </div>
            </div>
          </div>
        ))
      ) : (
        <p className="max-w-2xl rounded-lg border border-outline-variant bg-surface p-container-padding font-body-sm text-body-sm text-on-surface-variant shadow-cadence-1">
          Aún no has conectado tu cuenta de ITLA.
        </p>
      )}

      <div className="max-w-2xl rounded-lg border border-outline-variant bg-surface p-container-padding shadow-cadence-1">
        <h3 className="font-headline-xs text-headline-xs">Zona peligrosa</h3>
        <p className="mt-1 font-body-sm text-body-sm text-on-surface-variant">
          Elimina todas las tareas pendientes importadas del aula virtual. Se conservan las completadas o canceladas. Sincroniza de nuevo para traerlas.
        </p>
        <button
          className="mt-3 min-h-11 rounded-md border border-error px-4 py-2 font-body-md text-body-md text-error transition-colors hover:bg-error-container disabled:opacity-50"
          disabled={cleanMutation.isPending}
          onClick={() => setConfirm({ kind: "clean" })}
          type="button"
        >
          Limpiar tareas del aula virtual
        </button>
      </div>

      {confirm && (
        <ConfirmModal
          confirmLabel={confirm.kind === "clean" ? "Eliminar tareas" : "Desconectar"}
          danger
          loading={disconnectMutation.isPending || cleanMutation.isPending}
          message={
            confirm.kind === "clean"
              ? "Se borrarán todas las tareas pendientes importadas y tendrás que sincronizar de nuevo para tenerlas. Las tareas completadas o canceladas se conservan."
              : "Se eliminará la conexión y se borrarán las tareas pendientes de esta cuenta. Tendrás que conectar la integración de nuevo para tenerlas de vuelta."
          }
          onClose={() => setConfirm(null)}
          onConfirm={() => {
            if (confirm.kind === "clean") cleanMutation.mutate();
            else disconnectMutation.mutate({ provider: confirm.account.provider, id: confirm.account.id });
          }}
          title={confirm.kind === "clean" ? "Limpiar tareas del aula virtual" : `Desconectar ${new URL(confirm.account.domain).host}`}
        />
      )}
    </section>
  );
}
