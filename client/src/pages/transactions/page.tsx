import { useCallback, useEffect, useRef, useState } from "react"
import type { Transaction } from "../../lib/types"
import { getBuyPrice, getErrorMessage, getSellPrice, makeRequest } from "../../lib/utils"

const formatCurrency = (v: number) =>
  v.toLocaleString("en-IN", { style: "currency", currency: "INR" })

const dateFormatter = Intl.DateTimeFormat('en-US', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: true    
})

const PAGE_SIZE = 25

type UserType = {
  portfolio: number
  balance: number
  pnl: number
}

const TransactionPage = () => {
  const [user, setUser] = useState<UserType | null>(null)
  const [rows, setRows] = useState<Transaction[]>([])
  const [search, setSearch] = useState("")
  const [query, setQuery] = useState("")
  const [hasMore, setHasMore] = useState(true)
  const [loading, setLoading] = useState(false)
  const [failed, setFailed] = useState(false)
  const page = useRef(0)
  const busy = useRef(false)
  const generation = useRef(0)
  const sentinel = useRef<HTMLDivElement>(null)

  // Debounce the search box so we don't hit the server on every keystroke
  useEffect(() => {
    const t = setTimeout(() => setQuery(search.trim()), 300)
    return () => clearTimeout(t)
  }, [search])

  // A new query invalidates everything loaded so far
  useEffect(() => {
    page.current = 0
    busy.current = false
    generation.current++
    setRows([])
    setHasMore(true)
    setFailed(false)
  }, [query])

  const loadMore = useCallback(async () => {
    if (busy.current) return
    busy.current = true
    setLoading(true)
    const gen = generation.current
    const next = page.current + 1
    try {
      const params = new URLSearchParams({ page: String(next), limit: String(PAGE_SIZE), search: query })
      const res = await makeRequest(`transact/?${params}`, 'GET', undefined, true)
      if (gen !== generation.current) return // the search changed while this request was in flight
      if (!Array.isArray(res.transactions)) throw new Error(getErrorMessage(res) ?? 'Request failed')
      page.current = next
      if (res.user) setUser(res.user)
      setRows(prev => prev.concat(res.transactions as Transaction[]))
      setHasMore(res.has_more)
      setFailed(false)
    } catch (e) {
      if (gen !== generation.current) return
      console.error(e)
      setFailed(true)
    } finally {
      if (gen === generation.current) {
        busy.current = false
        setLoading(false)
      }
    }
  }, [query])

  // Load the next page whenever the sentinel below the table scrolls into view
  useEffect(() => {
    const el = sentinel.current
    if (!el || !hasMore || failed) return
    const observer = new IntersectionObserver(entries => {
      if (entries[0].isIntersecting) loadMore()
    }, { rootMargin: '200px' })
    observer.observe(el)
    return () => observer.disconnect()
  }, [hasMore, failed, loadMore, rows.length])

  return (
    <main className="flex-1 bg-background p-8 overflow-y-auto">
      <div className="max-w-6xl mx-auto space-y-8">
        <h1 className="text-2xl font-semibold">Transactions</h1>
        
        <div className="grid grid-cols-4 gap-4">
          <div className="bg-card border border-border rounded-xl p-5 shadow-sm">
            <div className="text-sm text-secondary-foreground mb-1">Portfolio Value</div>
            <div className="text-2xl font-semibold tabular-nums">{formatCurrency(user?.portfolio ?? 0)}</div>
          </div>
          <div className="bg-card border border-border rounded-xl p-5 shadow-sm">
            <div className="text-sm text-secondary-foreground mb-1">Cash Available</div>
            <div className="text-2xl font-semibold tabular-nums">{formatCurrency(user?.balance ?? 0)}</div>
          </div>
          <div className="bg-card border border-border rounded-xl p-5 shadow-sm">
            <div className="text-sm text-secondary-foreground mb-1">Investment Value</div>
            <div className="text-2xl font-semibold tabular-nums">{formatCurrency(user === null ? 0 : user.portfolio - user.balance)}</div>
          </div>
          <div className="bg-card border border-border rounded-xl p-5 shadow-sm">
            <div className="text-sm text-secondary-foreground mb-1">Total P&L</div>
            <div className={"text-2xl font-semibold tabular-nums " + ((user?.pnl ?? 0) >= 0 ? 'text-success' : 'text-destructive')}>{user === null ? 0 : user.pnl >= 0 ? '+' : ''}{formatCurrency(user?.pnl ?? 0)}</div>
          </div>
        </div>

        <div className="bg-card border border-border rounded-xl overflow-hidden shadow-lg">
          <div className="p-4 border-b border-border flex items-center justify-between">
            <div className="ms-auto relative">
              <input 
                type="text" value={search} onChange={(e) => setSearch(e.currentTarget.value)}
                placeholder="Search Stock" 
                className="bg-background border border-border rounded-lg px-4 py-1.5 text-sm focus:outline-none focus:border-primary w-[200px]"
              />
            </div>
          </div>
          
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-border text-left text-secondary-foreground">
                <th className="p-4 font-medium">Timestamp</th>
                <th className="p-4 font-medium">Stock</th>
                <th className="p-4 font-medium">Type</th>
                <th className="p-4 font-medium text-right">Quantity</th>
                <th className="p-4 font-medium text-right">Price</th>
                <th className="p-4 font-medium text-right">Total</th>
              </tr>
            </thead>
            <tbody className="tabular-nums">
              {rows.map((row, idx) => 
                <tr key={idx} className="border-b border-border/50 bg-primary/5 hover:bg-primary/10 transition-colors">
                  <td className="p-4 text-secondary-foreground">{dateFormatter.format(Date.parse(row.timestamp))}</td>
                  <td className="p-4 font-semibold text-foreground">{row.stock}</td>
                  <td className="p-4">
                    {row.units > 0 ? 
                      <span className="px-2 py-1 bg-success/10 text-success rounded text-xs font-bold">BUY</span> :
                      <span className="px-2 py-1 bg-destructive/10 text-destructive rounded text-xs font-bold">SELL</span>
                    }
                  </td>
                  <td className="p-4 text-right">{Math.abs(row.units)}</td>
                  <td className="p-4 text-right">{formatCurrency(row.price)}</td>
                  <td className="p-4 text-right">{formatCurrency((row.units > 0 ? getBuyPrice : getSellPrice)(row.price, Math.abs(row.units)))}</td>  
                </tr>
              )}
            </tbody>
          </table>

          <div ref={sentinel} className="p-4 text-center text-sm text-secondary-foreground">
            {failed ? <button onClick={loadMore} className="underline">Failed to load. Retry</button>
              : loading ? 'Loading...'
              : !hasMore && rows.length === 0 ? 'No transactions found'
              : null}
          </div>
        </div>
      </div>
    </main>
  )
}

export default TransactionPage
