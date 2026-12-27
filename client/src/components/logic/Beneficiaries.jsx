import { useMemo, useState } from "react";
import { useNavigate } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import Header from "./Header.jsx";
import SidebarContent from "./SidebarContent";
import { db } from "./firebase.js";
import { doc, getDoc, updateDoc } from "firebase/firestore";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import { RefreshCw, Send, Trash2, UserPlus, Users } from "lucide-react";
import { motion } from "framer-motion";
import { useAuthUser } from "../../hooks/useAuthUser";
import { formatCurrency } from "../../utils/transactions";

const riskBadgeStyle = (level) => {
  if (level === "HIGH") return "bg-red-500/20 text-red-300 border-red-500/40";
  if (level === "MEDIUM") return "bg-yellow-500/20 text-yellow-300 border-yellow-500/40";
  return "bg-green-500/20 text-green-300 border-green-500/40";
};

const Beneficiaries = () => {
  const { authUser, userData, transactions, loading } = useAuthUser({ withTransactions: true });
  const navigate = useNavigate();

  const [name, setName] = useState("");
  const [upi, setUpi] = useState("");
  const [bank, setBank] = useState("");
  const [phone, setPhone] = useState("");
  const [adding, setAdding] = useState(false);

  const beneficiaries = Array.isArray(userData?.beneficiaries) ? userData.beneficiaries : [];

  const statsByUpi = useMemo(() => {
    const map = new Map();
    for (const tx of transactions) {
      if (tx.type !== "DEBIT") continue;
      const key = tx.recipientUPI;
      const prev = map.get(key) || { totalSent: 0, lastPaid: null, lastRiskLevel: null };
      const isNewer = !prev.lastPaid || tx.date > prev.lastPaid;
      map.set(key, {
        totalSent: prev.totalSent + tx.amount,
        lastPaid: isNewer ? tx.date : prev.lastPaid,
        lastRiskLevel: isNewer ? tx.riskLevel : prev.lastRiskLevel,
      });
    }
    return map;
  }, [transactions]);

  const handleAddBeneficiary = async (e) => {
    e.preventDefault();
    if (!authUser) return;
    if (!name.trim() || !upi.trim()) return;

    setAdding(true);
    const newBeneficiary = {
      name: name.trim(),
      upi: upi.trim(),
      bank: bank.trim() || "Unknown",
      phone: phone.trim() || "",
      lastRiskLevel: "LOW",
      addedAt: new Date().toISOString(),
    };

    try {
      const userRef = doc(db, "users", authUser.uid);
      const userSnap = await getDoc(userRef);
      const current = userSnap.exists() ? userSnap.data().beneficiaries || [] : [];

      if (!current.some((b) => b.upi === newBeneficiary.upi)) {
        await updateDoc(userRef, { beneficiaries: [...current, newBeneficiary] });
        setName("");
        setUpi("");
        setBank("");
        setPhone("");
      }
    } catch (err) {
      console.error("Error adding beneficiary:", err);
    } finally {
      setAdding(false);
    }
  };

  const handleRemoveBeneficiary = async (upiToRemove) => {
    if (!authUser) return;
    try {
      const userRef = doc(db, "users", authUser.uid);
      const userSnap = await getDoc(userRef);
      const current = userSnap.exists() ? userSnap.data().beneficiaries || [] : [];
      const updated = current.filter((b) => b.upi !== upiToRemove);
      await updateDoc(userRef, { beneficiaries: updated });
    } catch (err) {
      console.error("Error removing beneficiary:", err);
    }
  };

  const mergedHeaderUser = userData
    ? { ...userData, photoURL: userData.photoURL || authUser?.photoURL }
    : authUser;

  return (
    <div className="flex min-h-screen bg-gray-900 text-white">
      <aside className="hidden md:flex flex-col w-72 min-h-screen border-r border-gray-800 bg-gray-900">
        <SidebarContent />
      </aside>

      <div className="flex-1 p-6 overflow-y-auto">
        <Header user={mergedHeaderUser} />

        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5 }}
          className="flex items-center justify-between mb-6"
        >
          <div className="flex items-center space-x-4 mt-4">
            <div className="h-12 w-12 rounded-full bg-gradient-to-r from-blue-500 to-indigo-600 flex items-center justify-center text-white text-lg font-semibold">
              <Users className="h-6 w-6" />
            </div>
            <div>
              <h2 className="text-xl font-bold text-blue-400">Beneficiaries</h2>
              <p className="text-sm text-gray-400">Manage your saved recipients (UPI IDs)</p>
            </div>
          </div>

          <Button
            variant="outline"
            className="flex items-center space-x-2 border-gray-700 bg-gray-800 text-gray-200"
            onClick={() => window.location.reload()}
          >
            <RefreshCw className="h-4 w-4" />
            <span>Sync</span>
          </Button>
        </motion.div>

        <div className="grid gap-6 md:grid-cols-3">
          <Card className="bg-gray-800 border-gray-700">
            <CardHeader>
              <CardTitle className="text-lg font-semibold text-green-400">Add Beneficiary</CardTitle>
            </CardHeader>
            <CardContent>
              <form onSubmit={handleAddBeneficiary} className="space-y-3">
                <div>
                  <label className="text-sm text-gray-300">Name</label>
                  <input
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full mt-1 p-2 rounded bg-gray-900 border border-gray-700 text-white"
                    placeholder="Rahul Sharma"
                    required
                  />
                </div>

                <div>
                  <label className="text-sm text-gray-300">UPI ID</label>
                  <input
                    value={upi}
                    onChange={(e) => setUpi(e.target.value)}
                    className="w-full mt-1 p-2 rounded bg-gray-900 border border-gray-700 text-white"
                    placeholder="rahul@expressbank"
                    required
                  />
                </div>

                <div>
                  <label className="text-sm text-gray-300">Bank (optional)</label>
                  <input
                    value={bank}
                    onChange={(e) => setBank(e.target.value)}
                    className="w-full mt-1 p-2 rounded bg-gray-900 border border-gray-700 text-white"
                    placeholder="Express Bank"
                  />
                </div>

                <div>
                  <label className="text-sm text-gray-300">Phone Number</label>
                  <input
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    type="tel"
                    className="w-full mt-1 p-2 rounded bg-gray-900 border border-gray-700 text-white"
                    placeholder="+91 9876543210"
                  />
                </div>

                <div className="flex justify-end">
                  <Button type="submit" className="flex items-center space-x-2" disabled={adding}>
                    <UserPlus className="h-4 w-4" />
                    <span>{adding ? "Adding..." : "Add Beneficiary"}</span>
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>

          <Card className="bg-gray-800 border-gray-700 md:col-span-2">
            <CardHeader>
              <CardTitle className="text-lg font-semibold text-blue-400">Saved Beneficiaries</CardTitle>
            </CardHeader>
            <CardContent>
              {loading ? (
                <div className="text-gray-400">Loading beneficiaries...</div>
              ) : beneficiaries.length === 0 ? (
                <div className="text-gray-400">No beneficiaries found. Add one using the form.</div>
              ) : (
                <div className="space-y-3">
                  {beneficiaries.map((b) => {
                    const stats = statsByUpi.get(b.upi);
                    const risk = stats?.lastRiskLevel || b.lastRiskLevel || "LOW";
                    return (
                      <motion.div
                        key={b.upi}
                        initial={{ opacity: 0, y: 6 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ duration: 0.3 }}
                        className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-gray-900 border border-gray-800 rounded p-3"
                      >
                        <div className="flex items-center space-x-3">
                          <Avatar className="h-10 w-10 ring-2 ring-blue-500">
                            {b.photoURL ? (
                              <AvatarImage src={b.photoURL} />
                            ) : (
                              <AvatarFallback>{b.name?.charAt(0)}</AvatarFallback>
                            )}
                          </Avatar>
                          <div>
                            <div className="flex items-center gap-2">
                              <span className="text-sm font-medium text-white">{b.name}</span>
                              <Badge className={`text-[10px] ${riskBadgeStyle(risk)}`}>
                                {risk}
                              </Badge>
                            </div>
                            <div className="text-xs text-gray-400">
                              {b.upi} • {b.bank}
                            </div>
                            <div className="text-[11px] text-gray-500 mt-0.5">
                              Total Sent: {formatCurrency(stats?.totalSent || 0)}
                              {stats?.lastPaid
                                ? ` • Last Paid: ${stats.lastPaid.toLocaleDateString("en-IN")}`
                                : " • No payments yet"}
                            </div>
                          </div>
                        </div>

                        <div className="flex items-center space-x-2">
                          <Button
                            size="sm"
                            onClick={() => navigate(`/send-money?upi=${encodeURIComponent(b.upi)}`)}
                            className="bg-blue-600 hover:bg-blue-700 text-white"
                          >
                            <Send className="h-3.5 w-3.5 mr-1.5" />
                            Pay
                          </Button>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => navigator.clipboard?.writeText(b.upi)}
                          >
                            Copy UPI
                          </Button>
                          <Button
                            variant="destructive"
                            size="icon"
                            onClick={() => handleRemoveBeneficiary(b.upi)}
                          >
                            <Trash2 className="h-4 w-4" />
                          </Button>
                        </div>
                      </motion.div>
                    );
                  })}
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
};

export default Beneficiaries;
