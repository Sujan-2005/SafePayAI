import { useEffect, useState } from "react";
import { motion } from "framer-motion";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Search, ArrowUpRight, ArrowDownLeft } from "lucide-react";
import Header from "./Header";
import SidebarContent from "./SidebarContent";
import TransactionReceiptModal from "./TransactionReceiptModal";
import { useAuthUser } from "../../hooks/useAuthUser";
import { formatCurrency } from "../../utils/transactions";
import { useSearchParams } from "react-router-dom";

const RecentTransactions = () => {
  const { authUser, userData, transactions, loading } = useAuthUser({ withTransactions: true });
  const [searchParams] = useSearchParams();
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedTx, setSelectedTx] = useState(null);

  useEffect(() => {
    const q = searchParams.get("q");
    if (q) setSearchTerm(q);
  }, [searchParams]);

  const filteredTransactions = transactions.filter((tx) => {
    const q = searchTerm.toLowerCase();
    if (!q) return true;
    return (
      String(tx.partyUPI || "").toLowerCase().includes(q) ||
      String(tx.partyName || "").toLowerCase().includes(q) ||
      String(tx.txId || "").toLowerCase().includes(q) ||
      String(tx.amount || "").includes(q) ||
      String(tx.remarks || "").toLowerCase().includes(q) ||
      String(tx.category || "").toLowerCase().includes(q)
    );
  });

  const mergedHeaderUser = userData
    ? { ...userData, photoURL: userData.photoURL || authUser?.photoURL }
    : authUser;

  return (
    <div className="flex min-h-screen bg-gray-900 text-gray-100">
      <aside className="hidden md:flex flex-col w-72 min-h-screen border-r border-gray-800 bg-gray-900">
        <SidebarContent />
      </aside>

      <main className="flex-1 bg-gradient-to-br from-gray-900 via-gray-800 to-gray-900">
        <Header user={mergedHeaderUser} />

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="p-6 space-y-6"
        >
          <Card className="bg-gray-800 border-gray-700 shadow-lg">
            <CardHeader className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pb-4">
              <CardTitle className="text-2xl font-bold text-gray-100">Recent Transactions</CardTitle>
              <div className="relative">
                <Search className="absolute left-2.5 top-1/2 h-4 w-4 -translate-y-1/2 text-gray-400" />
                <Input
                  type="text"
                  placeholder="Search UPI, UTR, note..."
                  className="pl-8 bg-gray-700 border-gray-600 text-gray-100 placeholder-gray-400 focus:ring-blue-500 focus:border-blue-500"
                  value={searchTerm}
                  onChange={(e) => setSearchTerm(e.target.value)}
                />
              </div>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="text-gray-400 py-6 text-center">Loading transactions...</div>
              ) : filteredTransactions.length === 0 ? (
                <div className="text-gray-400 py-6 text-center">
                  No transactions found. Send money or load demo activity in Settings.
                </div>
              ) : (
                <div className="space-y-3">
                  {filteredTransactions.map((tx) => {
                    const isCredit = tx.type === "CREDIT";
                    return (
                      <Card
                        key={tx.id}
                        onClick={() => setSelectedTx(tx)}
                        className="bg-gray-700/70 border-gray-600 hover:bg-gray-700 transition-colors duration-200 cursor-pointer"
                      >
                        <CardContent className="flex items-center justify-between p-4">
                          <div className="flex items-center space-x-4">
                            <div
                              className={`p-2 rounded-full ${
                                isCredit ? "bg-green-500/80" : "bg-red-500/80"
                              }`}
                            >
                              {isCredit ? (
                                <ArrowDownLeft className="h-5 w-5 text-white" />
                              ) : (
                                <ArrowUpRight className="h-5 w-5 text-white" />
                              )}
                            </div>
                            <div>
                              <p className="font-medium text-gray-100">
                                {tx.partyName} <span className="text-xs text-gray-400">({tx.partyUPI})</span>
                              </p>
                              <p className="text-xs text-gray-400">
                                {tx.date.toLocaleString("en-IN")} • {tx.category} • {tx.remarks}
                              </p>
                            </div>
                          </div>
                          <div className="text-right">
                            <p
                              className={`text-lg font-semibold ${
                                isCredit ? "text-green-400" : "text-red-400"
                              }`}
                            >
                              {isCredit ? "+" : "-"}
                              {formatCurrency(tx.amount)}
                            </p>
                            <div className="flex items-center justify-end gap-1.5 mt-1">
                              <Badge
                                className={
                                  tx.riskLevel === "HIGH"
                                    ? "bg-red-500/20 text-red-300 border-red-500/40"
                                    : tx.riskLevel === "MEDIUM"
                                    ? "bg-yellow-500/20 text-yellow-300 border-yellow-500/40"
                                    : "bg-green-500/20 text-green-300 border-green-500/40"
                                }
                              >
                                {tx.riskLevel}
                              </Badge>
                              <Badge className="bg-blue-500/20 text-blue-300 border-blue-500/30">
                                {tx.status}
                              </Badge>
                            </div>
                          </div>
                        </CardContent>
                      </Card>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </motion.div>
      </main>

      <TransactionReceiptModal transaction={selectedTx} onClose={() => setSelectedTx(null)} />
    </div>
  );
};

export default RecentTransactions;
