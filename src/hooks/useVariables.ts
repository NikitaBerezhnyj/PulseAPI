import { useState, useCallback } from "react";
import { log } from "../api/log.api";
import {
  getEnvironments,
  setEnvironment,
  getEnvironmentVariables,
  getRuntimeVariables,
  clearRuntimeVariables
} from "../api/environment.api";
import { getAllVariables, addVariable, updateVariable, deleteVariable } from "../api/variables.api";

export function useVariables() {
  const [variables, setVariables] = useState<Record<string, string>>({});
  const [envVariables, setEnvVariables] = useState<Record<string, string>>({});
  const [runtimeVariables, setRuntimeVariables] = useState<Record<string, string>>({});
  const [environments, setEnvironments] = useState<string[]>([]);
  const [environment, setEnvironmentName] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const vars = await getAllVariables();
      setVariables(vars);
      setError(null);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Failed to load variables";
      setError(message);
      log(message, "error");
      throw err;
    } finally {
      setLoading(false);
    }
  }, []);

  const loadScopes = useCallback(async () => {
    try {
      const [env, runtime, names] = await Promise.all([
        getEnvironmentVariables(),
        getRuntimeVariables(),
        getEnvironments()
      ]);
      setEnvVariables(env);
      setRuntimeVariables(runtime);
      setEnvironments(names);
    } catch (err) {
      log(`Failed to load environment variables: ${err}`, "error");
    }
  }, []);

  const selectEnvironment = useCallback(
    async (name: string | null) => {
      try {
        await setEnvironment(name);
        setEnvironmentName(name);
        await loadScopes();
      } catch (err) {
        log(`Failed to set environment: ${err}`, "error");
      }
    },
    [loadScopes]
  );

  const clearRuntime = useCallback(async () => {
    try {
      await clearRuntimeVariables();
      await loadScopes();
    } catch (err) {
      log(`Failed to clear runtime variables: ${err}`, "error");
    }
  }, [loadScopes]);

  const add = useCallback(
    async (key: string, value: string) => {
      try {
        await addVariable(key, value);
        await load();
        setError(null);
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to add variable";
        setError(message);
        log(message, "error");
        throw err;
      }
    },
    [load]
  );

  const update = useCallback(
    async (key: string, value: string) => {
      try {
        await updateVariable(key, value);
        await load();
        setError(null);
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to update variable";
        setError(message);
        log(message, "error");
        throw err;
      }
    },
    [load]
  );

  const remove = useCallback(
    async (key: string) => {
      try {
        await deleteVariable(key);
        await load();
        setError(null);
      } catch (err) {
        const message = err instanceof Error ? err.message : "Failed to delete variable";
        setError(message);
        log(message, "error");
        throw err;
      }
    },
    [load]
  );

  return {
    variables,
    envVariables,
    runtimeVariables,
    environments,
    environment,
    loadScopes,
    selectEnvironment,
    clearRuntime,
    error,
    loading,
    load,
    add,
    update,
    remove,
    clearError: () => setError(null)
  };
}
