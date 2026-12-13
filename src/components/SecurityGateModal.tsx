import React, { useState } from 'react';
import { Lock } from 'lucide-react';
import { Lang, type SecuritySettings } from '../domain/types';

export const SecurityGateModal: React.FC<{
  visible: boolean;
  lang: Lang;
  securitySettings: SecuritySettings;
  title: string;
  onUnlocked: () => void;
  onDismiss: () => void;
}> = ({ visible, lang, securitySettings, title, onUnlocked, onDismiss }) => {
  const [pinInput, setPinInput] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const sw = lang === Lang.SW;

  if (!visible) return null;

  const confirm = () => {
    if (!securitySettings.securityPin || pinInput === securitySettings.securityPin) {
      setPinInput('');
      setErrorMsg(null);
      onUnlocked();
    } else {
      setErrorMsg(sw ? 'PIN si sahihi' : 'Incorrect PIN');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4">
      <div className="w-full max-w-sm space-y-3 rounded-2xl border border-[var(--wp-border)] bg-[var(--wp-surface)] p-5 shadow-2xl">
        <div className="flex flex-col items-center text-center">
          <Lock className="mb-2 h-8 w-8 text-[var(--wp-primary)]" />
          <h3 className="text-base font-extrabold">{title}</h3>
          <p className="mt-1 text-xs text-[var(--wp-muted)]">
            {sw ? 'Weka PIN yako ya usalama (tarakimu 4) kuendelea.' : 'Enter your 4-digit security PIN to continue.'}
          </p>
        </div>

        <input
          type="password"
          inputMode="numeric"
          maxLength={4}
          value={pinInput}
          onChange={(e) => setPinInput(e.target.value.replace(/\D/g, '').slice(0, 4))}
          placeholder="PIN (4 digits)"
          className="w-full rounded-lg border border-[var(--wp-border)] bg-[var(--wp-bg)] px-3 py-2.5 text-center text-lg font-bold tracking-widest focus:border-[var(--wp-primary)] focus:outline-none"
        />

        {errorMsg && <p className="text-center text-xs font-semibold text-[var(--wp-error)]">{errorMsg}</p>}

        <div className="flex justify-end gap-2 pt-1">
          <button
            type="button"
            onClick={() => {
              setPinInput('');
              setErrorMsg(null);
              onDismiss();
            }}
            className="rounded-lg px-4 py-2 text-xs font-bold text-[var(--wp-muted)] hover:bg-[var(--wp-surface-variant)]"
          >
            {sw ? 'Funga' : 'Cancel'}
          </button>
          <button
            type="button"
            disabled={pinInput.length !== 4}
            onClick={confirm}
            className="rounded-lg bg-[var(--wp-primary)] px-4 py-2 text-xs font-extrabold text-white disabled:opacity-50"
          >
            {sw ? 'Thibitisha' : 'Unlock'}
          </button>
        </div>
      </div>
    </div>
  );
};
