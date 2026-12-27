import { useEffect, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  ArrowLeft,
  Check,
  XCircle,
  HelpCircle,
  X,
  AlertTriangle,
  ChevronRight,
  ShieldAlert,
  ShieldCheck,
  UserCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import Header from "./Header";
import { Label } from "@/components/ui/label";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import SidebarContent from "./SidebarContent";
import { db } from "./firebase.js";
import { collection, query, where, getDocs, doc, getDoc, updateDoc } from "firebase/firestore";
import { cn } from "@/lib/utils";
import TransactionSimulation from "../logic/TransactionSimulation";
import { handleGoogleSignIn } from "./auth";
import { useAuthUser } from "../../hooks/useAuthUser";
import {
  API_URL,
  CATEGORIES,
  computeRiskReasons,
  extractFeaturesFromModelData,
  formatCurrency,
  normalizeCategory,
} from "../../utils/transactions";
import { useNavigate, useSearchParams } from "react-router-dom";

const REMARK_OPTIONS = [
  { value: "Rent", label: "Rent" },
  { value: "Utilities", label: "Utilities" },
  { value: "Groceries", label: "Groceries" },
  { value: "Entertainment", label: "Entertainment" },
  { value: "Food", label: "Food" },
  { value: "Other", label: "Other" },
];

export default function Homepage() {
  const { authUser, userData } = useAuthUser({ withTransactions: false });
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();

  const [recipientUpiId, setRecipientUpiId] = useState("");
  const [amount, setAmount] = useState("500");
  const [remarks, setRemarks] = useState("Other");
  const [verificationStatus, setVerificationStatus] = useState("idle"); // idle | verifying | valid | fraud | invalid
  const [verifiedInfo, setVerifiedInfo] = useState(null);
  const [riskAck, setRiskAck] = useState(false);
  const [formError, setFormError] = useState("");

  const [showPopup, setShowPopup] = useState(false);
  const [showSimulation, setShowSimulation] = useState(false);

  useEffect(() => {
    const prefillUpi = searchParams.get("upi");
    if (prefillUpi) {
      setRecipientUpiId(prefillUpi);
      setVerificationStatus("idle");
      setVerifiedInfo(null);
      setRiskAck(false);
    }
  }, [searchParams]);

  const beneficiaries = Array.isArray(userData?.beneficiaries) ? userData.beneficiaries : [];
  const senderUPI = userData?.upiId || "";
  const balance = Number(userData?.balance ?? 0);
  const dailyLimit = Number(userData?.dailyLimit ?? 50000);

  const handleSelectBeneficiary = (upi) => {
    setRecipientUpiId(upi);
    setVerificationStatus("idle");
    setVerifiedInfo(null);
    setRiskAck(false);
    setFormError("");
  };

  const handleVerifyUPI = async (upiOverride) => {
    const targetUpi = (typeof upiOverride === "string" ? upiOverride : recipientUpiId).trim();
    setFormError("");
    setRiskAck(false);

    if (!targetUpi) {
      setVerificationStatus("invalid");
      setVerifiedInfo(null);
      return;
    }

    if (senderUPI && targetUpi.toLowerCase() === senderUPI.toLowerCase()) {
      setVerificationStatus("invalid");
      setVerifiedInfo(null);
      setFormError("You cannot transfer money to your own UPI ID.");
      return;
    }

    setVerificationStatus("verifying");
    try {
      const usersRef = collection(db, "users");
      const q = query(usersRef, where("upiId", "==", targetUpi));
      const querySnapshot = await getDocs(q);

      if (querySnapshot.empty) {
        setVerificationStatus("invalid");
        setVerifiedInfo(null);
        return;
      }

      const recipientDoc = querySnapshot.docs[0];
      const recipientData = recipientDoc.data();
      const features = extractFeaturesFromModelData(
        recipientData.modelData,
        recipientData.transactionDetails
      );

      let prediction = 0;
      let riskScore = 0.08;
      let riskLevel = "LOW";

      const response = await fetch(`${API_URL}/predict`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ features }),
      });

      if (!response.ok) {
        throw new Error(`ML API error: ${response.status}`);
      }

      const result = await response.json();
      prediction = Array.isArray(result.prediction)
        ? Number(result.prediction[0])
        : Number(result.prediction ?? 0);
      riskScore =
        typeof result.risk_score === "number"
          ? result.risk_score
          : prediction === 1
          ? 0.85
          : 0.08;
      riskLevel =
        result.risk_level ||
        (riskScore > 0.7 ? "HIGH" : riskScore >= 0.35 ? "MEDIUM" : "LOW");

      const riskReasons = computeRiskReasons(
        recipientData.modelData,
        recipientData.transactionDetails,
        riskLevel
      );

      const detailsEntries = Object.entries(recipientData.transactionDetails || {});

      setVerifiedInfo({
        recipientUid: recipientDoc.id,
        recipientUPI: targetUpi,
        recipientName: recipientData.displayName || recipientData.name || targetUpi,
        prediction,
        riskScore,
        riskLevel,
        riskReasons,
        detailsEntries,
      });

      setVerificationStatus(prediction === 1 || riskLevel === "HIGH" ? "fraud" : "valid");
    } catch (error) {
      console.error("Error verifying UPI ID:", error);
      setVerificationStatus("invalid");
      setVerifiedInfo(null);
      setFormError("Unable to reach verification server. Ensure Flask server is running.");
    }
  };

  const handleSendMoney = () => {
    setFormError("");
    const targetUpi = recipientUpiId.trim();
    const numAmount = Number(amount);

    if (!targetUpi) {
      setFormError("Please enter a recipient UPI ID.");
      return;
    }
    if (senderUPI && targetUpi.toLowerCase() === senderUPI.toLowerCase()) {
      setFormError("Self-transfers are not allowed.");
      return;
    }
    if (!verifiedInfo || verifiedInfo.recipientUPI !== targetUpi) {
      setFormError("Please click Verify on this UPI ID before sending money.");
      return;
    }
    if (!Number.isFinite(numAmount) || numAmount <= 0) {
      setFormError("Enter a valid amount greater than ₹0.");
      return;
    }
    if (numAmount > balance) {
      setFormError(`Insufficient balance. Available: ${formatCurrency(balance)}`);
      return;
    }
    if (numAmount > dailyLimit) {
      setFormError(`Amount exceeds your daily transfer limit of ${formatCurrency(dailyLimit)}.`);
      return;
    }
    if (verifiedInfo.riskLevel === "HIGH" && !riskAck) {
      setFormError("Please acknowledge the high-risk warning checkbox to proceed.");
      return;
    }

    setShowSimulation(true);
  };

  const handleSaveBeneficiary = async (upi, name, riskLevel) => {
    if (!authUser?.uid || !upi) return;
    try {
      const userRef = doc(db, "users", authUser.uid);
      const snap = await getDoc(userRef);
      const current = snap.exists() ? snap.data().beneficiaries || [] : [];
      if (current.some((b) => b.upi === upi)) return;
      const updated = [
        ...current,
        {
          name: name || upi,
          upi,
          bank: upi.split("@")[1] || "UPI",
          phone: "",
          lastRiskLevel: riskLevel || "LOW",
          addedAt: new Date().toISOString(),
        },
      ];
      await updateDoc(userRef, { beneficiaries: updated });
    } catch (err) {
      console.error("Error saving beneficiary:", err);
    }
  };

  const isSavedBeneficiary = Boolean(
    verifiedInfo?.recipientUPI &&
      beneficiaries.some((b) => b.upi === verifiedInfo.recipientUPI)
  );

  const mergedHeaderUser = userData
    ? { ...userData, photoURL: userData.photoURL || authUser?.photoURL }
    : authUser;

  const riskPercent = verifiedInfo ? Math.round(verifiedInfo.riskScore * 100) : 0;

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="min-h-screen bg-gradient-to-br from-[#0f172a] via-[#1e1b4b] to-[#0f172a] text-white"
    >
      {!authUser ? (
        <motion.div
          initial={{ y: -20, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ delay: 0.2 }}
          className="flex flex-col items-center justify-center min-h-screen"
        >
          <h1 className="text-4xl font-bold mb-8 text-center">Welcome to SafePay AI</h1>
          <Button
            onClick={handleGoogleSignIn}
            className="px-8 py-4 bg-blue-500 text-white font-semibold rounded-lg shadow-lg hover:bg-blue-600 transition-all duration-300"
          >
            Sign in with Google
          </Button>
        </motion.div>
      ) : (
        <div className="flex">
          <aside className="hidden md:flex flex-col w-72 min-h-screen border-r border-white/10 bg-black/20">
            <SidebarContent />
          </aside>

          <main className="flex-1">
            <Header user={mergedHeaderUser} onSignIn={handleGoogleSignIn} />

            <motion.div
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              transition={{ delay: 0.2 }}
              className="p-6"
            >
              <div className="max-w-2xl mx-auto">
                <Card className="border-white/10 bg-black/20 backdrop-blur-xl overflow-hidden">
                  <CardHeader className="bg-blue-500/10 border-b border-white/10">
                    <div className="flex items-center justify-between">
                      <div className="flex items-center gap-3">
                        <Button
                          variant="ghost"
                          size="icon"
                          onClick={() => navigate("/dashboard")}
                          className="text-white hover:text-white/80"
                        >
                          <ArrowLeft className="h-5 w-5" />
                        </Button>
                        <div>
                          <CardTitle className="text-lg font-medium">Pay to UPI ID</CardTitle>
                          <p className="text-xs text-white/60">
                            Balance: {formatCurrency(balance)} • Daily Limit: {formatCurrency(dailyLimit)}
                          </p>
                        </div>
                      </div>
                      <Button
                        variant="ghost"
                        size="icon"
                        onClick={() => navigate("/help-support")}
                        className="text-white hover:text-white/80"
                      >
                        <HelpCircle className="h-5 w-5" />
                      </Button>
                    </div>
                  </CardHeader>

                  <CardContent className="p-6 space-y-6">
                    {/* Quick Select Beneficiary */}
                    {beneficiaries.length > 0 && (
                      <div className="space-y-2">
                        <Label className="text-white/70 text-xs uppercase tracking-wider">
                          Quick Select Beneficiary
                        </Label>
                        <div className="flex flex-wrap gap-2">
                          {beneficiaries.map((b) => (
                            <button
                              key={b.upi}
                              type="button"
                              onClick={() => handleSelectBeneficiary(b.upi)}
                              className={cn(
                                "px-3 py-1.5 rounded-full text-xs border transition-colors flex items-center gap-1.5",
                                recipientUpiId === b.upi
                                  ? "bg-blue-500/30 border-blue-400 text-white"
                                  : "bg-white/5 border-white/10 text-white/80 hover:bg-white/10"
                              )}
                            >
                              <UserCheck className="h-3.5 w-3.5 text-blue-400" />
                              <span>{b.name}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {/* To UPI ID */}
                    <div className="space-y-2">
                      <Label className="text-white/70">To UPI ID</Label>
                      <div className="flex space-x-2">
                        <Input
                          value={recipientUpiId}
                          placeholder="e.g. rahul@expressbank or karan8910@yesbank"
                          onChange={(e) => {
                            setRecipientUpiId(e.target.value);
                            setVerificationStatus("idle");
                            setVerifiedInfo(null);
                            setRiskAck(false);
                            setFormError("");
                          }}
                          className="flex-grow bg-white/5 border-white/10 text-white focus:ring-2 focus:ring-blue-500"
                        />
                        <Button
                          type="button"
                          onClick={() => handleVerifyUPI()}
                          disabled={verificationStatus === "verifying"}
                          className="bg-blue-500 hover:bg-blue-600 text-white transition-colors duration-300"
                        >
                          {verificationStatus === "verifying" ? "Checking..." : "Verify"}
                        </Button>
                      </div>

                      <AnimatePresence mode="wait">
                        {verificationStatus !== "idle" && verificationStatus !== "verifying" && (
                          <motion.div
                            key={verificationStatus}
                            initial={{ opacity: 0, y: -10 }}
                            animate={{ opacity: 1, y: 0 }}
                            exit={{ opacity: 0, y: -10 }}
                            className={`p-4 rounded-lg border ${
                              verificationStatus === "valid"
                                ? "bg-green-950/60 border-green-500/40 text-green-200"
                                : "bg-red-950/60 border-red-500/40 text-red-200"
                            }`}
                          >
                            {verificationStatus === "valid" && verifiedInfo && (
                              <div className="space-y-2">
                                <div className="flex items-center justify-between flex-wrap gap-2">
                                  <div className="flex items-center gap-2">
                                    <Check className="h-5 w-5 text-green-400" />
                                    <span className="font-medium">
                                      Verified: {verifiedInfo.recipientName}
                                    </span>
                                  </div>
                                  <Badge
                                    className={
                                      verifiedInfo.riskLevel === "MEDIUM"
                                        ? "bg-yellow-500/20 text-yellow-300 border-yellow-500/40"
                                        : "bg-green-500/20 text-green-300 border-green-500/40"
                                    }
                                  >
                                    {verifiedInfo.riskLevel} RISK ({riskPercent}%)
                                  </Badge>
                                </div>
                                <Button
                                  type="button"
                                  variant="outline"
                                  size="sm"
                                  onClick={() => setShowPopup(true)}
                                  className="border-white/20 text-white hover:bg-white/10"
                                >
                                  See Why <ChevronRight className="h-4 w-4 ml-1" />
                                </Button>
                              </div>
                            )}

                            {verificationStatus === "fraud" && verifiedInfo && (
                              <div className="space-y-3">
                                <div className="flex items-center justify-between flex-wrap gap-2">
                                  <div className="flex items-center gap-2">
                                    <AlertTriangle className="h-5 w-5 text-red-400" />
                                    <span className="font-medium">
                                      High Risk Detected: {verifiedInfo.recipientName}
                                    </span>
                                  </div>
                                  <Badge className="bg-red-500/20 text-red-300 border-red-500/40">
                                    {verifiedInfo.riskLevel} RISK ({riskPercent}%)
                                  </Badge>
                                </div>
                                <div className="flex items-center gap-2">
                                  <Button
                                    type="button"
                                    variant="outline"
                                    size="sm"
                                    onClick={() => setShowPopup(true)}
                                    className="border-red-400/40 text-red-200 hover:bg-red-500/20"
                                  >
                                    See Why <ChevronRight className="h-4 w-4 ml-1" />
                                  </Button>
                                </div>
                                <label className="flex items-center gap-2 text-xs text-red-200 cursor-pointer pt-1">
                                  <input
                                    type="checkbox"
                                    checked={riskAck}
                                    onChange={(e) => setRiskAck(e.target.checked)}
                                    className="rounded border-red-400"
                                  />
                                  <span>I understand the risk, proceed anyway</span>
                                </label>
                              </div>
                            )}

                            {verificationStatus === "invalid" && (
                              <div className="flex items-center gap-2">
                                <XCircle className="h-5 w-5 text-red-400" />
                                <span className="font-medium">
                                  UPI ID not found or invalid
                                </span>
                              </div>
                            )}
                          </motion.div>
                        )}
                      </AnimatePresence>
                    </div>

                    {/* Amount */}
                    <div className="space-y-2">
                      <Label className="text-white/70">Enter Amount</Label>
                      <div className="relative">
                        <span className="absolute left-3 top-1/2 -translate-y-1/2 text-white/70">₹</span>
                        <Input
                          type="number"
                          min="1"
                          value={amount}
                          onChange={(e) => {
                            setAmount(e.target.value);
                            setFormError("");
                          }}
                          placeholder="0"
                          className="pl-8 bg-white/5 border-white/10 text-white focus:ring-2 focus:ring-blue-500"
                        />
                      </div>
                    </div>

                    {/* Remarks / Category */}
                    <div className="space-y-3">
                      <Label className="text-white/70">Category / Remarks</Label>
                      <div className="grid grid-cols-2 md:grid-cols-3 gap-3">
                        {REMARK_OPTIONS.map((option) => (
                          <Button
                            key={option.value}
                            type="button"
                            variant="outline"
                            className={cn(
                              "h-11 w-full border-white/10 bg-white/5 hover:bg-white/10 transition-all duration-300",
                              remarks === option.value &&
                                "bg-blue-500 hover:bg-blue-600 border-blue-500 text-white"
                            )}
                            onClick={() => setRemarks(option.value)}
                          >
                            {option.label}
                          </Button>
                        ))}
                      </div>
                    </div>

                    {formError && (
                      <div className="p-3 rounded-lg bg-red-500/15 border border-red-500/40 text-red-300 text-sm">
                        {formError}
                      </div>
                    )}
                  </CardContent>

                  <CardFooter className="flex flex-col items-center justify-center bg-black/20 p-0 border-t border-white/10">
                    <Button
                      type="button"
                      onClick={handleSendMoney}
                      disabled={
                        !verifiedInfo ||
                        (verifiedInfo.riskLevel === "HIGH" && !riskAck)
                      }
                      className="w-full bg-blue-500 hover:bg-blue-600 disabled:opacity-50 text-white py-6 transition-all duration-300"
                    >
                      Send Money
                    </Button>
                  </CardFooter>
                </Card>

                {showSimulation && authUser && verifiedInfo && (
                  <TransactionSimulation
                    senderUid={authUser.uid}
                    senderUPI={senderUPI}
                    senderName={userData?.displayName || userData?.name || authUser.displayName}
                    recipientUid={verifiedInfo.recipientUid}
                    recipientName={verifiedInfo.recipientName}
                    upiId={verifiedInfo.recipientUPI}
                    amount={Number(amount)}
                    category={normalizeCategory(
                      CATEGORIES.includes(remarks) ? remarks : "Other"
                    )}
                    remarks={remarks || "Payment"}
                    riskScore={verifiedInfo.riskScore}
                    riskLevel={verifiedInfo.riskLevel}
                    riskReasons={verifiedInfo.riskReasons}
                    detailsEntries={verifiedInfo.detailsEntries}
                    isSavedBeneficiary={isSavedBeneficiary}
                    onSaveBeneficiary={() =>
                      handleSaveBeneficiary(
                        verifiedInfo.recipientUPI,
                        verifiedInfo.recipientName,
                        verifiedInfo.riskLevel
                      )
                    }
                    onClose={() => {
                      setShowSimulation(false);
                    }}
                  />
                )}
              </div>
            </motion.div>
          </main>
        </div>
      )}

      {/* See Why Risk Explanation Modal */}
      <AnimatePresence>
        {showPopup && verifiedInfo && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 flex items-center justify-center bg-black/70 backdrop-blur-sm z-50 p-4"
            onClick={() => setShowPopup(false)}
          >
            <motion.div
              initial={{ scale: 0.94, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.94, opacity: 0 }}
              className="bg-gray-900 border border-gray-700 text-white rounded-xl shadow-2xl max-w-md w-full overflow-hidden"
              onClick={(e) => e.stopPropagation()}
            >
              <div className="flex justify-between items-center p-4 border-b border-gray-800">
                <div className="flex items-center gap-2">
                  {verifiedInfo.riskLevel === "HIGH" ? (
                    <ShieldAlert className="h-5 w-5 text-red-400" />
                  ) : (
                    <ShieldCheck className="h-5 w-5 text-green-400" />
                  )}
                  <h2 className="text-lg font-bold">Risk Analysis ({riskPercent}%)</h2>
                </div>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={() => setShowPopup(false)}
                  className="text-gray-400 hover:text-white"
                >
                  <X className="h-5 w-5" />
                </Button>
              </div>

              <div className="p-5 max-h-[60vh] overflow-y-auto space-y-4 bg-gray-900 [color-scheme:dark]">
                <div>
                  <p className="text-xs uppercase tracking-wider text-gray-400 mb-2">
                    Key Risk Factors
                  </p>
                  <ul className="space-y-2">
                    {verifiedInfo.riskReasons.map((reason, idx) => (
                      <li
                        key={idx}
                        className="bg-gray-800/70 border border-gray-700 p-2.5 rounded-lg text-sm text-gray-200"
                      >
                        {reason}
                      </li>
                    ))}
                  </ul>
                </div>

                {verifiedInfo.detailsEntries.length > 0 && (
                  <div>
                    <p className="text-xs uppercase tracking-wider text-gray-400 mb-2">
                      Profile Signals
                    </p>
                    <ul className="space-y-2">
                      {verifiedInfo.detailsEntries.slice(0, 10).map(([key, value]) => (
                        <li
                          key={key}
                          className="bg-gray-800/40 p-2.5 rounded-md flex justify-between text-xs"
                        >
                          <span className="text-gray-400">{key}</span>
                          <span className="text-gray-200 font-medium">{String(value)}</span>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <div className="p-4 bg-gray-800/50 border-t border-gray-800">
                <Button
                  onClick={() => setShowPopup(false)}
                  className="w-full bg-blue-600 hover:bg-blue-700 text-white"
                >
                  Close
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
