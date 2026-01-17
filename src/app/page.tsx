"use client";

import { useState, useCallback } from "react";
import { motion, AnimatePresence } from "motion/react";
import Image from "next/image";

interface Trade {
  coin: string;
  px: string;
  sz: string;
  side: string;
  time: number;
  dir: string;
  closedPnl: string;
  hash: string;
  fee: string;
  feeToken: string;
  calculated_volume: number;
}

interface VolumeData {
  totalVolume: number;
  totalTrades: number;
  volumeByCoin: Record<string, { volume: number; trades: number }>;
}

export default function Home() {
  const [address, setAddress] = useState("");
  const [trades, setTrades] = useState<Trade[]>([]);
  const [volumeData, setVolumeData] = useState<VolumeData | null>(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [hasSearched, setHasSearched] = useState(false);

  const fetchTrades = useCallback(async () => {
    if (!address.match(/^0x[a-fA-F0-9]{40}$/)) {
      setError("Please enter a valid Ethereum address");
      return;
    }

    setLoading(true);
    setError(null);
    setHasSearched(true);

    try {
      const response = await fetch("https://api.hyperliquid.xyz/info", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          type: "userFills",
          user: address,
        }),
      });

      if (!response.ok) throw new Error("Failed to fetch trades");

      const data = await response.json();

      if (!data || data.length === 0) {
        setTrades([]);
        setVolumeData({ totalVolume: 0, totalTrades: 0, volumeByCoin: {} });
        return;
      }

      let totalVolume = 0;
      const volumeByCoin: Record<string, { volume: number; trades: number }> = {};

      // Filter for HIP-3 trades only (coins with ":" prefix)
      const hip3Trades = data.filter((trade: Trade) => trade.coin.includes(":"));

      const processedTrades: Trade[] = hip3Trades.map((trade: Trade) => {
        const price = parseFloat(trade.px);
        const size = parseFloat(trade.sz);
        const volume = price * size;

        totalVolume += volume;

        const coin = trade.coin;
        if (!volumeByCoin[coin]) {
          volumeByCoin[coin] = { volume: 0, trades: 0 };
        }
        volumeByCoin[coin].volume += volume;
        volumeByCoin[coin].trades += 1;

        return {
          ...trade,
          calculated_volume: Math.round(volume * 100) / 100,
        };
      });

      setTrades(processedTrades);
      setVolumeData({
        totalVolume,
        totalTrades: processedTrades.length,
        volumeByCoin,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "An error occurred");
    } finally {
      setLoading(false);
    }
  }, [address]);

  const downloadTrades = useCallback(() => {
    if (trades.length === 0) return;

    const blob = new Blob([JSON.stringify(trades, null, 2)], {
      type: "application/json",
    });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `${address}_hip3_trades.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }, [trades, address]);

  const formatVolume = (volume: number) => {
    return new Intl.NumberFormat("en-US", {
      style: "currency",
      currency: "USD",
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    }).format(volume);
  };

  const formatTime = (timestamp: number) => {
    return new Date(timestamp).toLocaleString();
  };

  const sortedCoins = volumeData
    ? Object.entries(volumeData.volumeByCoin).sort(
        (a, b) => b[1].volume - a[1].volume
      )
    : [];

  return (
    <div className="min-h-screen gradient-bg">
      <div className="max-w-6xl mx-auto px-4 py-12">
        <motion.div
          initial={{ opacity: 0, y: -20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="text-center mb-12"
        >
          <h1 className="text-4xl font-bold mb-2 tracking-tight">
            <span className="text-accent">HIP-3</span> Volume Tracker
          </h1>
          <p className="text-muted text-lg">
            Track your Hyperliquid trading volume
          </p>
        </motion.div>

        {/* Search Input */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.1 }}
          className="mb-8"
        >
          <div className="flex flex-col sm:flex-row gap-3 max-w-2xl mx-auto">
            <div className="relative flex-1">
              <input
                type="text"
                value={address}
                onChange={(e) => setAddress(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && fetchTrades()}
                placeholder="Enter wallet address (0x...)"
                className="w-full px-4 py-3 bg-card border border-border rounded-lg text-foreground placeholder:text-muted focus:outline-none focus:border-accent focus:glow-sm transition-all font-mono text-sm"
              />
              <AnimatePresence>
                {address && (
                  <motion.button
                    initial={{ opacity: 0, scale: 0.8 }}
                    animate={{ opacity: 1, scale: 1 }}
                    exit={{ opacity: 0, scale: 0.8 }}
                    onClick={() => setAddress("")}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted hover:text-foreground transition-colors"
                  >
                    ✕
                  </motion.button>
                )}
              </AnimatePresence>
            </div>
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              onClick={fetchTrades}
              disabled={loading || !address}
              className="px-6 py-3 bg-accent hover:bg-accent-dim text-black font-semibold rounded-lg disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
            >
              {loading ? (
                <span className="flex items-center gap-2">
                  <motion.span
                    animate={{ rotate: 360 }}
                    transition={{ duration: 1, repeat: Infinity, ease: "linear" }}
                    className="inline-block"
                  >
                    ◌
                  </motion.span>
                  Loading...
                </span>
              ) : (
                "Track Volume"
              )}
            </motion.button>
          </div>

          <AnimatePresence>
            {error && (
              <motion.p
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="text-red-500 text-center mt-3 text-sm"
              >
                {error}
              </motion.p>
            )}
          </AnimatePresence>
        </motion.div>


        <AnimatePresence mode="wait">
          {volumeData && hasSearched && (
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              transition={{ duration: 0.3 }}
            >
              <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-8">
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.1 }}
                  className="bg-card border border-border rounded-xl p-6 glow"
                >
                  <p className="text-muted text-sm mb-1">Total Volume</p>
                  <motion.p
                    key={volumeData.totalVolume}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="text-3xl font-bold text-accent"
                  >
                    {formatVolume(volumeData.totalVolume)}
                  </motion.p>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.2 }}
                  className="bg-card border border-border rounded-xl p-6"
                >
                  <p className="text-muted text-sm mb-1">Total Trades</p>
                  <motion.p
                    key={volumeData.totalTrades}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="text-3xl font-bold"
                  >
                    {volumeData.totalTrades.toLocaleString()}
                  </motion.p>
                </motion.div>

                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.3 }}
                  className="bg-card border border-border rounded-xl p-6"
                >
                  <p className="text-muted text-sm mb-1">Unique Assets</p>
                  <motion.p
                    key={sortedCoins.length}
                    initial={{ opacity: 0, y: 20 }}
                    animate={{ opacity: 1, y: 0 }}
                    className="text-3xl font-bold"
                  >
                    {sortedCoins.length}
                  </motion.p>
                </motion.div>
              </div>

              {trades.length > 0 && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  transition={{ delay: 0.4 }}
                  className="flex justify-center mb-8"
                >
                  <motion.button
                    whileHover={{ scale: 1.05, boxShadow: "0 0 30px rgba(34, 197, 94, 0.3)" }}
                    whileTap={{ scale: 0.95 }}
                    onClick={downloadTrades}
                    className="flex items-center gap-2 px-6 py-3 bg-card border border-accent text-accent font-semibold rounded-lg hover:bg-accent hover:text-black transition-colors"
                  >
                    <svg
                      xmlns="http://www.w3.org/2000/svg"
                      width="20"
                      height="20"
                      viewBox="0 0 24 24"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="2"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    >
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                      <polyline points="7 10 12 15 17 10" />
                      <line x1="12" y1="15" x2="12" y2="3" />
                    </svg>
                    Download Trades File
                  </motion.button>
                </motion.div>
              )}

              {sortedCoins.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.5 }}
                  className="bg-card border border-border rounded-xl p-6 mb-8"
                >
                  <h2 className="text-xl font-semibold mb-4">Volume by Asset</h2>
                  <div className="space-y-3">
                    {sortedCoins.slice(0, 10).map(([coin, data], index) => {
                      const percentage =
                        (data.volume / volumeData.totalVolume) * 100;
                      return (
                        <motion.div
                          key={coin}
                          initial={{ opacity: 0, x: -20 }}
                          animate={{ opacity: 1, x: 0 }}
                          transition={{ delay: 0.1 * index }}
                          className="relative"
                        >
                          <div className="flex justify-between items-center mb-1">
                            <span className="font-mono text-sm">{coin}</span>
                            <span className="text-muted text-sm">
                              {data.trades} trades • {formatVolume(data.volume)}
                            </span>
                          </div>
                          <div className="h-2 bg-background rounded-full overflow-hidden">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${percentage}%` }}
                              transition={{ duration: 0.8, delay: 0.1 * index }}
                              className="h-full bg-accent rounded-full"
                            />
                          </div>
                        </motion.div>
                      );
                    })}
                  </div>
                </motion.div>
              )}

              {trades.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.6 }}
                  className="bg-card border border-border rounded-xl overflow-hidden"
                >
                  <div className="p-6 border-b border-border">
                    <h2 className="text-xl font-semibold">Recent Trades</h2>
                    <p className="text-muted text-sm">
                      Showing {Math.min(trades.length, 50)} of {trades.length} trades
                    </p>
                  </div>
                  <div className="overflow-x-auto">
                    <table className="w-full">
                      <thead className="bg-background">
                        <tr className="text-left text-muted text-sm">
                          <th className="px-6 py-3 font-medium">Asset</th>
                          <th className="px-6 py-3 font-medium">Side</th>
                          <th className="px-6 py-3 font-medium text-right">Price</th>
                          <th className="px-6 py-3 font-medium text-right">Size</th>
                          <th className="px-6 py-3 font-medium text-right">Volume</th>
                          <th className="px-6 py-3 font-medium text-right">Time</th>
                        </tr>
                      </thead>
                      <tbody>
                        {trades.slice(0, 50).map((trade, index) => (
                          <motion.tr
                            key={trade.hash + trade.time + index}
                            initial={{ opacity: 0 }}
                            animate={{ opacity: 1 }}
                            transition={{ delay: 0.02 * index }}
                            className="border-t border-border hover:bg-card-hover transition-colors"
                          >
                            <td className="px-6 py-4 font-mono text-sm">
                              <a
                                href={`https://hypurrscan.io/tx/${trade.hash}`}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="hover:text-accent transition-colors underline decoration-border hover:decoration-accent"
                              >
                                {trade.coin}
                              </a>
                            </td>
                            <td className="px-6 py-4">
                              <span
                                className={`px-2 py-1 rounded text-xs font-medium ${
                                  trade.side === "B"
                                    ? "bg-green-500/20 text-green-400"
                                    : "bg-red-500/20 text-red-400"
                                }`}
                              >
                                {trade.side === "B" ? "BUY" : "SELL"}
                              </span>
                            </td>
                            <td className="px-6 py-4 text-right font-mono text-sm">
                              ${parseFloat(trade.px).toFixed(2)}
                            </td>
                            <td className="px-6 py-4 text-right font-mono text-sm">
                              {parseFloat(trade.sz).toFixed(4)}
                            </td>
                            <td className="px-6 py-4 text-right font-mono text-sm text-accent">
                              {formatVolume(trade.calculated_volume)}
                            </td>
                            <td className="px-6 py-4 text-right text-muted text-sm">
                              {formatTime(trade.time)}
                            </td>
                          </motion.tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </motion.div>
              )}

              {trades.length === 0 && hasSearched && !loading && (
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  className="text-center py-12"
                >
                  <p className="text-muted text-lg">
                    No trades found for this address
                  </p>
                </motion.div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {!hasSearched && !loading && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.3 }}
            className="text-center py-16"
          >
            <div className="w-44 h-44 mx-auto mb-6 rounded-full bg-card border border-border flex items-center justify-center">
              <Image
                src="/hip3.png"
                alt="Logo"
                width={144}
                height={144}
                className="object-contain"
              />
            </div>
            <p className="text-muted text-lg mb-2">
              Enter a wallet address to view HIP-3 volume
            </p>
          </motion.div>
        )}
      </div>
    </div>
  );
}
