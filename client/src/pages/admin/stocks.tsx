import { useEffect, useState } from "react";
import { Plus } from "lucide-react";
import type { StockEntry } from "../../lib/types";
import { makeRequest, showMessage, getErrorMessage } from "../../lib/utils";

type StockRow = { uid: string, name: string, price: number, candles: number }

const inputClass = "w-full bg-background border border-border rounded-lg px-4 py-2.5 text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"

const Stocks = () => {
  const [stocks, setStocks] = useState<StockRow[]>([])
  const [name, setName] = useState('')
  const [price, setPrice] = useState('')
  const [loading, setLoading] = useState(false)

  const loadStocks = () => {
    makeRequest("stocks/", "GET").then((data: Record<string, { name: string, entries: StockEntry[] }>) => {
      setStocks(Object.entries(data).map(([uid, s]) => ({
        uid, name: s.name,
        price: s.entries.at(-1)?.close ?? 0,
        candles: s.entries.length,
      })).sort((a, b) => a.name.localeCompare(b.name)))
    })
  }

  useEffect(loadStocks, [])

  const addStock = async (e: React.FormEvent) => {
    e.preventDefault()
    setLoading(true)
    try {
      const data = await makeRequest("admin/stocks", "POST", { name: name.trim(), price: parseFloat(price) }, true)
      const err = getErrorMessage(data)
      if (err) return showMessage(err, true)
      showMessage(data.message)
      setName('')
      setPrice('')
      loadStocks()
    } catch (err) {
      console.error(err)
      showMessage("An unexpected error occurred. Please try again", true)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Stocks</h1>
        <p className="text-sm text-secondary-foreground mt-1">
          New stocks start trading at the next candle if the market is running, or as soon as it starts.
          Traders need to refresh their page to see a new stock.
        </p>
      </div>

      <form onSubmit={addStock} className="bg-card border border-border rounded-xl p-6 shadow-lg flex flex-col md:flex-row gap-4 md:items-end">
        <div className="flex-[2]">
          <label className="block text-xs font-medium text-secondary-foreground mb-1.5">Stock name</label>
          <input required disabled={loading} value={name} placeholder="e.g. Tesla"
            onChange={e => setName(e.target.value)} className={inputClass} />
        </div>
        <div className="flex-1">
          <label className="block text-xs font-medium text-secondary-foreground mb-1.5">Starting price (₹)</label>
          <input required disabled={loading} type="number" min={0.01} step="any" value={price} placeholder="5000"
            onChange={e => setPrice(e.target.value)} className={`${inputClass} tabular-nums`} />
        </div>
        <button type="submit" disabled={loading}
          className="px-5 py-2.5 bg-primary text-white text-sm font-medium rounded-lg hover:bg-primary-hover transition-colors flex items-center justify-center gap-2 disabled:opacity-60">
          <Plus className="w-4 h-4" /> Add stock
        </button>
      </form>

      <div className="bg-card border border-border rounded-xl overflow-hidden shadow-lg">
        <table className="w-full text-sm">
          <thead>
            <tr className="border-b border-border text-left text-muted-foreground bg-background/50">
              <th className="p-4 pl-6 font-medium">Name</th>
              <th className="p-4 font-medium text-right">Last price</th>
              <th className="p-4 pr-6 font-medium text-right">Candles</th>
            </tr>
          </thead>
          <tbody>
            {stocks.length === 0 ? (
              <tr><td colSpan={3} className="p-12 text-center text-muted-foreground">No stocks yet. Add one above.</td></tr>
            ) : stocks.map(s => (
              <tr key={s.uid} className="border-b border-border/50 last:border-0">
                <td className="p-4 pl-6 font-medium">{s.name}</td>
                <td className="p-4 text-right tabular-nums">₹{s.price.toFixed(2)}</td>
                <td className="p-4 pr-6 text-right tabular-nums text-secondary-foreground">{s.candles}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

export default Stocks
