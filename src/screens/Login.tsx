import { useState } from 'react';

interface Props {
  /** The text of the button. */
  action?: string;
  /** Gives the reason when the login did not work. */
  onSignIn(email: string, password: string): Promise<string | null>;
}

/** Email and password. The player types them; nothing here keeps the password. */
export function Login({ action = 'Log in', onSignIn }: Props) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [problem, setProblem] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  return (
    <form
      className="name-form"
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        const reason = await onSignIn(email.trim(), password);
        setBusy(false);
        setProblem(reason);
        if (!reason) setPassword('');
      }}
    >
      <label className="field">
        <span>Email</span>
        <input type="email" required autoComplete="username" value={email} onChange={(e) => { setEmail(e.target.value); setProblem(null); }} />
      </label>
      <label className="field">
        <span>Password</span>
        <input
          type="password" required autoComplete="current-password" value={password}
          aria-describedby={problem ? 'login-problem' : undefined} aria-invalid={problem ? true : undefined}
          onChange={(e) => { setPassword(e.target.value); setProblem(null); }}
        />
      </label>
      <button type="submit" className="finish-small" disabled={busy}>{busy ? 'Logging in…' : action}</button>
      {problem && <p id="login-problem" className="problem" role="alert">{problem}</p>}
    </form>
  );
}
