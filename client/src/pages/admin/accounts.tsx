import { useEffect, useState } from "react";
import { makeRequest, showMessage, getErrorMessage } from "../../lib/utils";

type AccountUser = { username: string, verified: boolean, balance: number }

export type AccountDialog =
  | { kind: 'create' }
  | { kind: 'edit', user: AccountUser }
  | { kind: 'delete', user: AccountUser }
  | null

const inputClass = "w-full bg-background border border-border rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
const labelClass = "block text-xs font-medium text-secondary-foreground mb-1.5"

const AccountDialogs = ({ dialog, onClose, onDone }: {
  dialog: AccountDialog,
  onClose: () => void,
  onDone: () => void,
}) => {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [balance, setBalance] = useState('100000')
  const [verified, setVerified] = useState(true)
  const [loading, setLoading] = useState(false)

  // Reset the form whenever a dialog opens
  useEffect(() => {
    setUsername('')
    setPassword('')
    setBalance(dialog?.kind === 'edit' ? String(dialog.user.balance) : '100000')
    setVerified(true)
    setLoading(false)
  }, [dialog])

  if (!dialog) return null

  const submit = async (path: string, method: string, body?: Record<string, unknown>) => {
    setLoading(true)
    try {
      const data = await makeRequest(path, method, body, true)
      const err = getErrorMessage(data)
      if (err) return showMessage(err, true)
      showMessage(data.message)
      onDone()
      onClose()
    } catch (e) {
      console.error(e)
      showMessage("An unexpected error occurred. Please try again", true)
    } finally {
      setLoading(false)
    }
  }

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    if (dialog.kind === 'create') {
      submit("admin/account", "POST", {
        username: username.trim(), password,
        balance: parseFloat(balance) || 0, verified,
      })
    } else if (dialog.kind === 'edit') {
      const body: Record<string, unknown> = {}
      if (password) body.password = password
      const newBalance = parseFloat(balance)
      if (!isNaN(newBalance) && newBalance !== dialog.user.balance) body.balance = newBalance
      if (Object.keys(body).length === 0) return showMessage("Nothing to update", true)
      submit(`admin/account/${encodeURIComponent(dialog.user.username)}`, "PATCH", body)
    } else {
      submit(`admin/account/${encodeURIComponent(dialog.user.username)}`, "DELETE")
    }
  }

  const title = dialog.kind === 'create' ? 'New account'
    : dialog.kind === 'edit' ? `Edit ${dialog.user.username}`
    : `Delete ${dialog.user.username}?`

  return (
    <div className="fixed inset-0 bg-background/80 backdrop-blur-sm z-50 flex items-center justify-center p-4" onClick={onClose}>
      <form
        onSubmit={handleSubmit}
        onClick={e => e.stopPropagation()}
        className="bg-popover border border-border rounded-xl shadow-2xl max-w-md w-full p-6 animate-in zoom-in-95 duration-200 space-y-4"
      >
        <h3 className="text-xl font-semibold">{title}</h3>

        {dialog.kind === 'delete' ? (
          <p className="text-secondary-foreground">
            This permanently deletes the account along with all its holdings and transaction history. This cannot be undone.
          </p>
        ) : (
          <>
            {dialog.kind === 'create' && (
              <div>
                <label className={labelClass}>Username</label>
                <input autoFocus required disabled={loading} value={username}
                  onChange={e => setUsername(e.target.value)} className={inputClass} />
              </div>
            )}
            <div>
              <label className={labelClass}>{dialog.kind === 'create' ? 'Password' : 'New password (leave blank to keep current)'}</label>
              <input type="text" required={dialog.kind === 'create'} disabled={loading} value={password}
                autoComplete="off" autoFocus={dialog.kind === 'edit'}
                onChange={e => setPassword(e.target.value)} className={inputClass} />
            </div>
            <div>
              <label className={labelClass}>Cash balance (₹)</label>
              <input type="number" min={0} step="any" required disabled={loading} value={balance}
                onChange={e => setBalance(e.target.value)} className={`${inputClass} tabular-nums`} />
            </div>
            {dialog.kind === 'create' && (
              <label className="flex items-center gap-2 text-sm cursor-pointer select-none">
                <input type="checkbox" checked={verified} disabled={loading}
                  onChange={e => setVerified(e.target.checked)}
                  className="rounded border-border accent-primary w-4 h-4" />
                Verified (can trade immediately)
              </label>
            )}
          </>
        )}

        <div className="flex gap-3 justify-end pt-2">
          <button type="button" onClick={onClose} className="px-4 py-2 rounded-lg font-medium hover:bg-secondary transition-colors">
            Cancel
          </button>
          <button
            type="submit" disabled={loading}
            className={`px-4 py-2 rounded-lg font-medium text-white transition-colors disabled:opacity-60 ${dialog.kind === 'delete' ? 'bg-destructive hover:bg-destructive/90' : 'bg-primary hover:bg-primary-hover'}`}
          >
            {dialog.kind === 'create' ? 'Create account' : dialog.kind === 'edit' ? 'Save changes' : 'Delete account'}
          </button>
        </div>
      </form>
    </div>
  )
}

export default AccountDialogs
