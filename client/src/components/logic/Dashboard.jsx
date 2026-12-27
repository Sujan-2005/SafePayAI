import { useMemo, useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { auth } from "./firebase.js";
import { signOut } from "firebase/auth";
import Header from "./Header.jsx";
import SidebarContent from "./SidebarContent";
import { handleGoogleSignIn } from "./auth";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import {
  DollarSign,
  CreditCard,
  Activity,
  Zap,
  QrCode,
  Copy,
  Check,
  X,
} from "lucide-react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Line,
  LineChart,
  PieChart,
  Pie,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
  Legend,
} from "recharts";
import { useAuthUser } from "../../hooks/useAuthUser";
import { formatCurrency } from "../../utils/transactions";

const COLORS = ["#3b82f6", "#10b981", "#f59e0b", "#ef4444", "#8b5cf6", "#06b6d4", "#ec4899"];

const Dashboard = () => {
  const { authUser, userData, transactions, loading } = useAuthUser({ withTransactions: true });
  const [qrOpen, setQrOpen] = useState(false);
  const [copied, setCopied] = useState(false);

  const handleSignOut = async () => {
    try {
      await signOut(auth);
    } catch (error) {
      console.error("Sign-Out Error:", error);
    }
  };

  const displayName = userData?.displayName || userData?.name || authUser?.displayName || "Guest User";
  const upiId = userData?.upiId || "Sign in to get UPI ID";
  const balance = Number(userData?.balance ?? 0);
  const cashbackEarned = Number(userData?.cashbackEarned ?? 0);

  const monthlySpending = useMemo(() => {
    const now = new Date();
    const curMonth = now.getMonth();
    const curYear = now.getFullYear();
    return transactions.reduce((sum, tx) => {
      if (tx.type !== "DEBIT") return sum;
      if (tx.date.getMonth() === curMonth && tx.date.getFullYear() === curYear) {
        return sum + tx.amount;
      }
      return sum;
    }, 0);
  }, [transactions]);

  const transactionHistoryData = useMemo(() => {
    if (transactions.length === 0) {
      return [{ name: "No Data", value: 0 }];
    }
    const grouped = new Map();
    const sortedAsc = [...transactions].sort((a, b) => a.date - b.date);
    for (const tx of sortedAsc) {
      const label = tx.date.toLocaleDateString("en-IN", { month: "short", year: "2-digit" });
      grouped.set(label, (grouped.get(label) || 0) + tx.amount);
    }
    return Array.from(grouped.entries()).map(([name, value]) => ({
      name,
      value: Math.round(value * 100) / 100,
    }));
  }, [transactions]);

  const spendingCategoryData = useMemo(() => {
    const debits = transactions.filter((t) => t.type === "DEBIT");
    if (debits.length === 0) {
      return [{ name: "No Spending", value: 1 }];
    }
    const grouped = new Map();
    for (const tx of debits) {
      const cat = tx.category || "Other";
      grouped.set(cat, (grouped.get(cat) || 0) + tx.amount);
    }
    return Array.from(grouped.entries()).map(([name, value]) => ({
      name,
      value: Math.round(value * 100) / 100,
    }));
  }, [transactions]);

  const handleCopyUpi = async () => {
    if (!userData?.upiId) return;
    try {
      await navigator.clipboard?.writeText(userData.upiId);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch (err) {
      console.error("Copy failed:", err);
    }
  };

  const qrPayload = userData?.upiId
    ? `upi://pay?pa=${encodeURIComponent(userData.upiId)}&pn=${encodeURIComponent(displayName)}&cu=INR`
    : "";

  const TransactionChart = () => (
    <ResponsiveContainer width="100%" height={300}>
      <LineChart data={transactionHistoryData}>
        <XAxis dataKey="name" stroke="#888888" fontSize={12} tickLine={false} axisLine={false} />
        <YAxis
          stroke="#888888"
          fontSize={12}
          tickLine={false}
          axisLine={false}
          tickFormatter={(value) => `₹${value}`}
        />
        <Tooltip
          content={({ active, payload, label }) => {
            if (active && payload && payload.length) {
              return (
                <div className="bg-gray-800 border border-gray-700 p-2 rounded-lg">
                  <p className="text-xs text-gray-400">{label}</p>
                  <p className="text-blue-400">{formatCurrency(payload[0].value)}</p>
                </div>
              );
            }
            return null;
          }}
        />
        <Line type="monotone" dataKey="value" stroke="#3b82f6" strokeWidth={2} dot={{ r: 3 }} />
      </LineChart>
    </ResponsiveContainer>
  );

  const SpendingPieChart = () => (
    <ResponsiveContainer width="100%" height={300}>
      <PieChart>
        <Pie
          data={spendingCategoryData}
          cx="50%"
          cy="50%"
          labelLine={false}
          outerRadius={80}
          fill="#8884d8"
          dataKey="value"
        >
          {spendingCategoryData.map((entry, index) => (
            <Cell key={`cell-${index}`} fill={COLORS[index % COLORS.length]} />
          ))}
        </Pie>
        <Tooltip
          content={({ active, payload }) => {
            if (active && payload && payload.length) {
              return (
                <div className="bg-gray-800 border border-gray-700 p-2 rounded-lg">
                  <p className="text-blue-400">
                    {`${payload[0].name}: ${formatCurrency(payload[0].value)}`}
                  </p>
                </div>
              );
            }
            return null;
          }}
        />
        <Legend formatter={(value) => <span className="text-gray-400">{value}</span>} />
      </PieChart>
    </ResponsiveContainer>
  );

  const mergedHeaderUser = userData
    ? { ...userData, photoURL: userData.photoURL || authUser?.photoURL }
    : authUser;

  return (
    <div className="flex min-h-screen bg-gray-900 text-white">
      <aside className="hidden md:flex flex-col w-72 min-h-screen border-r border-gray-800 bg-gray-900">
        <SidebarContent />
      </aside>
      <div className="flex-1 p-6 overflow-y-auto">
        <Header user={mergedHeaderUser} onSignIn={handleGoogleSignIn} />

        {!authUser && !loading ? (
          <div className="flex flex-col items-center justify-center py-24 space-y-4">
            <h2 className="text-2xl font-bold text-blue-400">Sign in to view your Dashboard</h2>
            <Button onClick={handleGoogleSignIn} className="bg-blue-600 hover:bg-blue-700 text-white">
              Sign in with Google
            </Button>
          </div>
        ) : (
          <>
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.5 }}
              className="flex flex-wrap justify-between items-center gap-4 mb-6"
            >
              <div className="flex items-center space-x-4 mt-4">
                <Avatar className="h-12 w-12 ring-2 ring-blue-500">
                  <AvatarImage src={mergedHeaderUser?.photoURL} alt={displayName} />
                  <AvatarFallback>{displayName?.charAt(0)}</AvatarFallback>
                </Avatar>
                <div>
                  <h2 className="text-xl font-bold text-blue-400">{displayName}</h2>
                  <p className="text-sm text-gray-400">UPI ID: {upiId}</p>
                </div>
              </div>
              <div className="flex items-center gap-3">
                <Button
                  variant="outline"
                  onClick={() => setQrOpen(true)}
                  className="border-gray-700 bg-gray-800 hover:bg-gray-700 text-white flex items-center gap-2"
                >
                  <QrCode className="h-4 w-4 text-blue-400" />
                  <span>Receive / My QR</span>
                </Button>
                <Button
                  onClick={handleSignOut}
                  variant="destructive"
                  className="px-4 py-2 bg-red-600 hover:bg-red-700 transition-colors duration-200"
                >
                  Sign Out
                </Button>
              </div>
            </motion.div>

            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-4">
              {[
                { title: "Total Balance", icon: DollarSign, value: balance.toFixed(2), color: "text-blue-400" },
                { title: "Monthly Spending", icon: CreditCard, value: monthlySpending.toFixed(2), color: "text-green-400" },
                { title: "Total Transactions", icon: Activity, value: transactions.length, color: "text-purple-400" },
                { title: "Cashback Earned", icon: Zap, value: cashbackEarned.toFixed(2), color: "text-yellow-400" },
              ].map((item, index) => (
                <motion.div
                  key={item.title}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.5, delay: index * 0.1 }}
                >
                  <Card className="bg-gray-800 border-gray-700 hover:bg-gray-750 transition-colors duration-200">
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                      <CardTitle className="text-sm font-medium text-gray-400">{item.title}</CardTitle>
                      <item.icon className={`h-4 w-4 ${item.color}`} />
                    </CardHeader>
                    <CardContent>
                      <div className={`text-2xl font-bold ${item.color}`}>
                        {item.title === "Total Transactions"
                          ? item.value
                          : formatCurrency(item.value)}
                      </div>
                    </CardContent>
                  </Card>
                </motion.div>
              ))}
            </div>

            <div className="mt-8 grid gap-6 md:grid-cols-2">
              <Card className="bg-gray-800 border-gray-700">
                <CardHeader>
                  <CardTitle className="text-lg font-semibold text-blue-400">Transaction History</CardTitle>
                </CardHeader>
                <CardContent>
                  <TransactionChart />
                </CardContent>
              </Card>
              <Card className="bg-gray-800 border-gray-700">
                <CardHeader>
                  <CardTitle className="text-lg font-semibold text-green-400">Spending Categories</CardTitle>
                </CardHeader>
                <CardContent>
                  <SpendingPieChart />
                </CardContent>
              </Card>
            </div>
          </>
        )}
      </div>

      {/* Receive / My QR Modal */}
      <AnimatePresence>
        {qrOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4"
            onClick={() => setQrOpen(false)}
          >
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              className="w-full max-w-sm bg-gray-900 border border-gray-700 rounded-xl p-6 text-center space-y-4 shadow-2xl"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex items-center justify-between">
                <h3 className="text-lg font-bold text-blue-400">Receive Money</h3>
                <Button variant="ghost" size="icon" onClick={() => setQrOpen(false)}>
                  <X className="h-5 w-5" />
                </Button>
              </div>
              <p className="text-xs text-gray-400">Scan this QR or share your UPI ID to receive instant payments.</p>
              <div className="bg-white p-4 rounded-xl inline-block mx-auto">
                <img
                  src={`https://api.qrserver.com/v1/create-qr-code/?size=200x200&data=${encodeURIComponent(qrPayload)}`}
                  alt="UPI QR Code"
                  className="w-44 h-44"
                />
              </div>
              <div className="bg-gray-800 border border-gray-700 rounded-lg p-3 flex items-center justify-between">
                <span className="text-sm font-mono text-gray-200 truncate">{upiId}</span>
                <Button size="sm" variant="ghost" onClick={handleCopyUpi} className="text-blue-400">
                  {copied ? <Check className="h-4 w-4 mr-1" /> : <Copy className="h-4 w-4 mr-1" />}
                  {copied ? "Copied" : "Copy"}
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default Dashboard;
