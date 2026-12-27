import { useEffect, useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import Header from "./Header.jsx";
import SidebarContent from "./SidebarContent";
import TransactionReceiptModal from "./TransactionReceiptModal";
import { Search, Download, Calendar, List } from "lucide-react";
import { motion } from "framer-motion";
import { useAuthUser } from "../../hooks/useAuthUser";
import { formatCurrency } from "../../utils/transactions";

const ROWS_PER_PAGE = 8;

const toCSV = (arr) => {
  if (!arr || !arr.length) return "";
  const headers = Object.keys(arr[0]);
  const lines = [headers.join(",")];
  for (const row of arr) {
    lines.push(
      headers
        .map((h) => {
          const v = row[h] ?? "";
          const s = String(v).replace(/"/g, '""');
          return `"${s}"`;
        })
        .join(",")
    );
  }
  return lines.join("\n");
};

const Statement = () => {
  const { authUser, userData, transactions, loading } = useAuthUser({ withTransactions: true });

  const [queryText, setQueryText] = useState("");
  const [typeFilter, setTypeFilter] = useState("All");
  const [fromDate, setFromDate] = useState("");
  const [toDate, setToDate] = useState("");
  const [page, setPage] = useState(1);
  const [selectedTx, setSelectedTx] = useState(null);

  const filtered = useMemo(() => {
    let arr = transactions.slice();

    if (typeFilter !== "All") {
      arr = arr.filter((t) => String(t.type || "").toLowerCase() === typeFilter.toLowerCase());
    }

    if (fromDate) {
      const from = new Date(fromDate);
      arr = arr.filter((t) => t.date >= from);
    }
    if (toDate) {
      const to = new Date(toDate);
      to.setHours(23, 59, 59, 999);
      arr = arr.filter((t) => t.date <= to);
    }

    if (queryText.trim()) {
      const q = queryText.toLowerCase();
      arr = arr.filter(
        (t) =>
          String(t.txId || "").toLowerCase().includes(q) ||
          String(t.senderUPI || "").toLowerCase().includes(q) ||
          String(t.recipientUPI || "").toLowerCase().includes(q) ||
          String(t.remarks || "").toLowerCase().includes(q) ||
          String(t.category || "").toLowerCase().includes(q)
      );
    }

    return arr;
  }, [transactions, queryText, typeFilter, fromDate, toDate]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / ROWS_PER_PAGE));
  useEffect(() => {
    if (page > totalPages) setPage(1);
  }, [totalPages, page]);

  const visible = useMemo(() => {
    const start = (page - 1) * ROWS_PER_PAGE;
    return filtered.slice(start, start + ROWS_PER_PAGE);
  }, [filtered, page]);

  const summary = useMemo(() => {
    let totalCredit = 0;
    let totalDebit = 0;
    for (const t of filtered) {
      const amt = Number(t.amount || 0);
      if (t.type === "CREDIT") totalCredit += amt;
      else totalDebit += amt;
    }
    return { totalCredit, totalDebit, net: totalCredit - totalDebit };
  }, [filtered]);

  const handleExportCSV = () => {
    const simplified = filtered.map((t) => ({
      txId: t.txId || t.id,
      date: t.date ? t.date.toISOString() : "",
      type: t.type,
      amount: t.amount,
      from: t.senderUPI,
      to: t.recipientUPI,
      category: t.category,
      note: t.remarks,
      status: t.status,
      riskLevel: t.riskLevel,
    }));
    const csv = toCSV(simplified);
    if (!csv) return;
    const blob = new Blob([csv], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `statement_${authUser?.uid ?? "user"}_${Date.now()}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  };

  const mergedHeaderUser = userData
    ? { ...userData, photoURL: userData.photoURL || authUser?.photoURL }
    : authUser;

  return (
    <div className="flex min-h-screen bg-gray-900 text-white">
      <aside className="hidden md:flex flex-col w-72 min-h-screen border-r border-gray-800 bg-gray-900">
        <SidebarContent />
      </aside>

      <div className="flex-1 p-4 md:p-6 overflow-y-auto">
        <Header user={mergedHeaderUser} />

        <motion.div
          initial={{ opacity: 0, y: 18 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.45 }}
          className="flex flex-col md:flex-row md:items-center md:justify-between gap-4 mb-4 mt-4"
        >
          <div className="flex items-center gap-3">
            <div className="h-10 w-10 rounded-full bg-gradient-to-r from-indigo-500 to-blue-600 flex items-center justify-center text-white text-lg font-semibold">
              <List className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg md:text-xl font-bold text-blue-400">Account Statement</h2>
              <p className="text-xs md:text-sm text-gray-400">
                View, filter and export your live transactions.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <Button
              variant="outline"
              onClick={handleExportCSV}
              disabled={filtered.length === 0}
              className="flex items-center gap-2 text-sm border-gray-700 bg-gray-800 text-gray-200 hover:bg-gray-700"
            >
              <Download className="h-4 w-4" />
              <span>Export CSV</span>
            </Button>
          </div>
        </motion.div>

        {/* Filters */}
        <div className="grid gap-3 grid-cols-1 md:grid-cols-3 mb-4">
          <div className="flex items-center bg-gray-800 border border-gray-700 rounded p-2">
            <Search className="h-4 w-4 mr-2 text-gray-400" />
            <input
              value={queryText}
              onChange={(e) => setQueryText(e.target.value)}
              placeholder="Search by UPI, note, tx id..."
              className="bg-transparent outline-none flex-1 text-sm text-gray-200"
            />
          </div>

          <div className="flex items-center bg-gray-800 border border-gray-700 rounded p-2">
            <Calendar className="h-4 w-4 mr-2 text-gray-400" />
            <input
              value={fromDate}
              onChange={(e) => setFromDate(e.target.value)}
              type="date"
              className="bg-transparent outline-none text-sm text-gray-200 mr-2"
            />
            <span className="px-2 text-gray-500">to</span>
            <input
              value={toDate}
              onChange={(e) => setToDate(e.target.value)}
              type="date"
              className="bg-transparent outline-none text-sm text-gray-200 ml-2"
            />
          </div>

          <div className="flex items-center bg-gray-800 border border-gray-700 rounded p-2 justify-between">
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="bg-gray-800 outline-none text-sm text-gray-200"
            >
              <option value="All">All</option>
              <option value="Credit">Credit</option>
              <option value="Debit">Debit</option>
            </select>
            <div className="ml-3 text-xs text-gray-400">Rows: {filtered.length}</div>
          </div>
        </div>

        {/* Summary */}
        <div className="grid gap-3 grid-cols-1 md:grid-cols-3 mb-4">
          <Card className="bg-gray-800 border-gray-700">
            <CardHeader>
              <CardTitle className="text-sm text-gray-300">Total Credit</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-lg font-bold text-green-400">
                {formatCurrency(summary.totalCredit)}
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gray-800 border-gray-700">
            <CardHeader>
              <CardTitle className="text-sm text-gray-300">Total Debit</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-lg font-bold text-red-400">
                {formatCurrency(summary.totalDebit)}
              </div>
            </CardContent>
          </Card>

          <Card className="bg-gray-800 border-gray-700">
            <CardHeader>
              <CardTitle className="text-sm text-gray-300">Net</CardTitle>
            </CardHeader>
            <CardContent>
              <div
                className={`text-lg font-bold ${
                  summary.net >= 0 ? "text-green-400" : "text-red-400"
                }`}
              >
                {formatCurrency(summary.net)}
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Transactions list */}
        <Card className="bg-gray-800 border-gray-700 mb-4">
          <CardHeader>
            <CardTitle className="text-lg font-semibold text-blue-400">Transactions</CardTitle>
          </CardHeader>
          <CardContent>
            {loading ? (
              <div className="text-gray-400">Loading transactions...</div>
            ) : filtered.length === 0 ? (
              <div className="text-gray-400">
                No transactions found for the selected filters.
              </div>
            ) : (
              <>
                <div className="space-y-3 md:hidden">
                  {visible.map((t) => (
                    <div
                      key={t.id}
                      onClick={() => setSelectedTx(t)}
                      className="flex flex-col sm:flex-row sm:justify-between bg-gray-900 border border-gray-800 rounded p-3 cursor-pointer hover:bg-gray-800/80"
                    >
                      <div className="mb-2 sm:mb-0">
                        <div className="text-sm font-medium text-white">
                          {t.remarks} ({t.partyUPI})
                        </div>
                        <div className="text-xs text-gray-400">
                          {t.txId} • {t.date.toLocaleString("en-IN")}
                        </div>
                      </div>
                      <div className="flex items-center justify-between">
                        <div
                          className={`text-sm font-semibold ${
                            t.type === "CREDIT" ? "text-green-400" : "text-red-400"
                          }`}
                        >
                          {t.type === "CREDIT" ? "+" : "-"}
                          {formatCurrency(t.amount)}
                        </div>
                        <Badge className="ml-3 bg-gray-800 text-gray-300 border-gray-700">
                          {t.type}
                        </Badge>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="hidden md:block w-full overflow-x-auto">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="text-xs text-gray-400 border-b border-gray-800">
                        <th className="py-3 px-3">Date</th>
                        <th className="py-3 px-3">Note / Party</th>
                        <th className="py-3 px-3">Transaction ID</th>
                        <th className="py-3 px-3">Risk</th>
                        <th className="py-3 px-3 text-right">Amount</th>
                        <th className="py-3 px-3">Type</th>
                      </tr>
                    </thead>
                    <tbody>
                      {visible.map((t) => (
                        <tr
                          key={t.id}
                          onClick={() => setSelectedTx(t)}
                          className="border-b border-gray-800 hover:bg-gray-900/60 cursor-pointer transition-colors"
                        >
                          <td className="py-3 px-3 align-top text-sm text-gray-300">
                            {t.date.toLocaleString("en-IN")}
                          </td>
                          <td className="py-3 px-3 align-top text-sm text-white">
                            <div>
                              {t.remarks} <span className="text-xs text-gray-400">({t.category})</span>
                            </div>
                            <div className="text-xs text-gray-400 mt-1">
                              {t.type === "CREDIT" ? `From: ${t.senderUPI}` : `To: ${t.recipientUPI}`}
                            </div>
                          </td>
                          <td className="py-3 px-3 align-top text-xs font-mono text-gray-300">
                            {t.txId}
                          </td>
                          <td className="py-3 px-3 align-top">
                            <Badge
                              className={
                                t.riskLevel === "HIGH"
                                  ? "bg-red-500/20 text-red-300 border-red-500/40"
                                  : t.riskLevel === "MEDIUM"
                                  ? "bg-yellow-500/20 text-yellow-300 border-yellow-500/40"
                                  : "bg-green-500/20 text-green-300 border-green-500/40"
                              }
                            >
                              {t.riskLevel}
                            </Badge>
                          </td>
                          <td className="py-3 px-3 align-top text-right text-sm">
                            <span
                              className={`${
                                t.type === "CREDIT" ? "text-green-400" : "text-red-400"
                              } font-semibold`}
                            >
                              {t.type === "CREDIT" ? "+" : "-"}
                              {formatCurrency(t.amount)}
                            </span>
                          </td>
                          <td className="py-3 px-3 align-top text-sm text-gray-400">{t.type}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </>
            )}
          </CardContent>
        </Card>

        {/* Pagination */}
        <div className="flex flex-col md:flex-row items-start md:items-center justify-between gap-3">
          <div className="text-sm text-gray-400">
            Showing {filtered.length === 0 ? 0 : (page - 1) * ROWS_PER_PAGE + 1} -{" "}
            {Math.min(page * ROWS_PER_PAGE, filtered.length)} of {filtered.length}
          </div>

          <div className="flex items-center space-x-2">
            <Button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1}>
              Prev
            </Button>
            <div className="text-sm text-gray-300">
              Page {page} / {totalPages}
            </div>
            <Button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
            >
              Next
            </Button>
          </div>
        </div>
      </div>

      <TransactionReceiptModal transaction={selectedTx} onClose={() => setSelectedTx(null)} />
    </div>
  );
};

export default Statement;
