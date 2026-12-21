import { useEffect, useState } from "react";
import { IHttpRequest } from "../../types/http";
import { AuthMode, AuthState, readAuth, withAuth } from "../../utils/auth";
import { VariableInput } from "../common/VariableInput";
import styles from "../../styles/components/request/AuthSection.module.css";

interface AuthSectionProps {
  request: IHttpRequest;
  variables: string[];
  onChange: (request: IHttpRequest) => void;
}

const modes: { id: AuthMode; label: string }[] = [
  { id: "none", label: "None" },
  { id: "bearer", label: "Bearer token" },
  { id: "basic", label: "Basic" }
];

export function AuthSection({ request, variables, onChange }: AuthSectionProps) {
  const [auth, setAuth] = useState<AuthState>(() => readAuth(request.request.headers));

  useEffect(() => {
    setAuth(readAuth(request.request.headers));
  }, [request.id]);

  const update = (patch: Partial<AuthState>) => {
    const next = { ...auth, ...patch };
    setAuth(next);
    onChange(withAuth(request, next));
  };

  return (
    <div className={styles.container}>
      <div className={styles.modes} role="radiogroup" aria-label="Auth mode">
        {modes.map(m => (
          <button
            key={m.id}
            type="button"
            onClick={() => update({ mode: m.id })}
            role="radio"
            aria-checked={auth.mode === m.id}
          >
            {m.label}
          </button>
        ))}
      </div>
      {auth.mode === "bearer" && (
        <VariableInput
          value={auth.token}
          onChange={token => update({ token })}
          variables={variables}
          placeholder="Token"
        />
      )}
      {auth.mode === "basic" && (
        <>
          <VariableInput
            value={auth.user}
            onChange={user => update({ user })}
            variables={variables}
            placeholder="User"
          />
          <VariableInput
            value={auth.password}
            onChange={password => update({ password })}
            variables={variables}
            placeholder="Password"
          />
        </>
      )}
    </div>
  );
}
