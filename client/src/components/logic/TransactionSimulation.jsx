import { useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  CheckCircle,
  XCircle,
  Loader2,
  ArrowRight,
  X,
  UserPlus,
  Check,
  ShieldAlert,
  ShieldCheck,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { doc, runTransaction, serverTimestamp } from "firebase/firestore";
import { db } from "./firebase";
import { formatCurrency, generateTxId } from "../../utils/transactions";

const TransactionSimulation = ({
  senderUid,
  senderUPI,
  senderName,
  recipientUid,
  recipientName,
  upiId,
  amount,
  category,
  remarks,
  riskScore = 0.08,
  riskLevel = "LOW",
  riskReasons = [],
  isSavedBeneficiary = false,
  onSaveBeneficiary,
  onClose,
}) => {
  const [currentStep, setCurrentStep] = useState("details");
  const [isLoading, setIsLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");
  const [completedTx, setCompletedTx] = useState(null);
  const [savedBen, setSavedBen] = useState(isSavedBeneficiary);
  const [showWhy, setShowWhy] = useState(false);

  const handleConfirm = async () => {
    if (isLoading) return;
    setIsLoading(true);
    setErrorMsg("");
    setCurrentStep("processing");

    const numAmount = Number(amount);
    const txId = generateTxId();
    const cashback =
      riskLevel === "LOW" ? Math.round(numAmount * 0.015 * 100) / 100 : 0;

    try {
      await runTransaction(db, async (transaction) => {
        const senderRef = doc(db, "users", senderUid);
        const senderSnap = await transaction.get(senderRef);
        if (!senderSnap.exists()) {
          throw new Error("Sender account not found.");
        }

        const senderData = senderSnap.data();
        const currentBalance = Number(senderData.balance ?? 0);
        const dailyLimit = Number(senderData.dailyLimit ?? 50000);

        if (numAmount <= 0) {
          throw new Error("Amount must be greater than ₹0.");
        }
        if (numAmount > currentBalance) {
          throw new Error("Insufficient balance.");
        }
        if (numAmount > dailyLimit) {
          throw new Error(`Exceeds daily limit of ${formatCurrency(dailyLimit)}.`);
        }

        let recipientSnap = null;
        let recipientRef = null;
        if (recipientUid && recipientUid !== senderUid) {
          recipientRef = doc(db, "users", recipientUid);
          recipientSnap = await transaction.get(recipientRef);
        }

        const newSenderBalance =
          Math.round((currentBalance - numAmount + cashback) * 100) / 100;
        const newCashbackTotal =
          Math.round((Number(senderData.cashbackEarned ?? 0) + cashback) * 100) / 100;

        const senderNotifs = Array.isArray(senderData.notifications)
          ? senderData.notifications
          : [];
        const newSenderNotif = {
          id: `notif_${Date.now()}_s`,
          title:
            riskLevel === "HIGH"
              ? "High-Risk Payment Sent"
              : "Payment Sent",
          message: `Sent ${formatCurrency(numAmount)} to ${upiId}${
            cashback > 0 ? ` (+${formatCurrency(cashback)} cashback)` : ""
          }.`,
          type: riskLevel === "HIGH" ? "warning" : "info",
          read: false,
          createdAt: new Date().toISOString(),
        };

        transaction.update(senderRef, {
          balance: newSenderBalance,
          cashbackEarned: newCashbackTotal,
          notifications: [newSenderNotif, ...senderNotifs].slice(0, 30),
        });

        if (recipientSnap && recipientSnap.exists()) {
          const recData = recipientSnap.data();
          const recBalance = Number(recData.balance ?? 0);
          const recNotifs = Array.isArray(recData.notifications)
            ? recData.notifications
            : [];
          const newRecNotif = {
            id: `notif_${Date.now()}_r`,
            title: "Money Received",
            message: `Received ${formatCurrency(numAmount)} from ${senderUPI}.`,
            type: "credit",
            read: false,
            createdAt: new Date().toISOString(),
          };
          transaction.update(recipientRef, {
            balance: Math.round((recBalance + numAmount) * 100) / 100,
            notifications: [newRecNotif, ...recNotifs].slice(0, 30),
          });
        }

        const txRef = doc(db, "transactions", txId);
        transaction.set(txRef, {
          txId,
          senderUid,
          senderUPI,
          senderName: senderName || senderUPI,
          recipientUid: recipientUid || null,
          recipientUPI: upiId,
          recipientName: recipientName || upiId,
          amount: numAmount,
          category: category || "Other",
          remarks: remarks || "Payment",
          type: "DEBIT",
          status: riskLevel === "HIGH" ? "FLAGGED" : "SUCCESS",
          riskScore,
          riskLevel,
          riskReasons,
          cashback,
          createdAt: serverTimestamp(),
        });
      });

      setCompletedTx({ txId, amount: numAmount, cashback });
      setCurrentStep("success");
    } catch (error) {
      console.error("Error processing transaction:", error);
      setErrorMsg(error?.message || "Transaction failed. Please try again.");
      setCurrentStep("error");
    } finally {
      setIsLoading(false);
    }
  };

  const handleSaveBen = async () => {
    if (!onSaveBeneficiary || savedBen) return;
    await onSaveBeneficiary();
    setSavedBen(true);
  };

  const DetailItem = ({ label, value }) => (
    <div className="flex items-center justify-between space-x-4 bg-gray-800 bg-opacity-50 p-3.5 rounded-xl">
      <p className="text-sm font-medium text-gray-400">{label}</p>
      <p className="text-sm font-semibold text-white text-right truncate">{value}</p>
    </div>
  );

  const renderContent = () => {
    switch (currentStep) {
      case "details":
        return (
          <div className="space-y-3">
            <DetailItem label="Recipient" value={`${recipientName || upiId} (${upiId})`} />
            <DetailItem label="Sender UPI ID" value={senderUPI} />
            <DetailItem label="Amount" value={formatCurrency(amount)} />
            <DetailItem label="Category" value={category || "Other"} />
            <DetailItem label="Remarks" value={remarks || "-"} />
            <div className="flex items-center justify-between bg-gray-800 bg-opacity-50 p-3.5 rounded-xl">
              <p className="text-sm font-medium text-gray-400">ML Risk Level</p>
              <Badge
                className={
                  riskLevel === "HIGH"
                    ? "bg-red-500/20 text-red-300 border-red-500/40"
                    : riskLevel === "MEDIUM"
                    ? "bg-yellow-500/20 text-yellow-300 border-yellow-500/40"
                    : "bg-green-500/20 text-green-300 border-green-500/40"
                }
              >
                {riskLevel} ({Math.round(riskScore * 100)}%)
              </Badge>
            </div>
            <div className="flex justify-center pt-4">
              <Button
                onClick={handleConfirm}
                disabled={isLoading}
                className="bg-blue-500 hover:bg-blue-600 text-white px-8 py-3 rounded-full font-semibold text-base shadow-lg transition-all duration-300"
              >
                Confirm Transaction <ArrowRight className="ml-2 h-4 w-4" />
              </Button>
            </div>
          </div>
        );

      case "processing":
        return (
          <div className="flex flex-col items-center justify-center py-8">
            <Loader2 className="w-20 h-20 text-blue-500 animate-spin mb-6" />
            <p className="text-xl font-semibold text-white mb-2">Processing Transaction</p>
            <p className="text-sm text-gray-400 text-center">
              Executing atomic transfer & recording fraud check...
            </p>
          </div>
        );

      case "success":
        return (
          <div className="flex flex-col items-center justify-center text-center space-y-4">
            <CheckCircle className="w-20 h-20 text-green-500" />
            <div>
              <p className="text-2xl font-bold text-white">Transaction Successful!</p>
              <p className="text-xs text-gray-400 font-mono mt-1">
                UTR: {completedTx?.txId}
              </p>
            </div>
            <div className="w-full bg-gray-800/60 rounded-xl p-3 text-sm space-y-1">
              <div className="flex justify-between">
                <span className="text-gray-400">Paid</span>
                <span className="font-semibold text-white">
                  {formatCurrency(completedTx?.amount ?? amount)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-gray-400">To</span>
                <span className="text-gray-200">{upiId}</span>
              </div>
              {Number(completedTx?.cashback || 0) > 0 && (
                <div className="flex justify-between">
                  <span className="text-gray-400">Cashback</span>
                  <span className="text-green-400 font-medium">
                    +{formatCurrency(completedTx.cashback)}
                  </span>
                </div>
              )}
            </div>

            {showWhy && (
              <div className="w-full text-left bg-gray-800/80 border border-gray-700 rounded-lg p-3 text-xs space-y-1">
                <div className="flex items-center gap-1.5 font-semibold text-gray-300 mb-1">
                  {riskLevel === "HIGH" ? (
                    <ShieldAlert className="h-4 w-4 text-red-400" />
                  ) : (
                    <ShieldCheck className="h-4 w-4 text-green-400" />
                  )}
                  <span>ML Risk Explanation ({riskLevel})</span>
                </div>
                {riskReasons.map((r, i) => (
                  <p key={i} className="text-gray-400">• {r}</p>
                ))}
              </div>
            )}

            <div className="flex flex-wrap items-center justify-center gap-2 pt-2 w-full">
              <Button
                variant="outline"
                size="sm"
                onClick={() => setShowWhy((v) => !v)}
                className="border-gray-700 text-gray-200 hover:bg-gray-800"
              >
                {showWhy ? "Hide Risk Details" : "See Why"}
              </Button>

              {!savedBen && onSaveBeneficiary && (
                <Button
                  variant="outline"
                  size="sm"
                  onClick={handleSaveBen}
                  className="border-blue-500/40 text-blue-300 hover:bg-blue-500/10"
                >
                  <UserPlus className="h-4 w-4 mr-1.5" />
                  Save to Beneficiaries
                </Button>
              )}
              {savedBen && (
                <span className="inline-flex items-center text-xs text-green-400 px-2">
                  <Check className="h-3.5 w-3.5 mr-1" /> Saved
                </span>
              )}
            </div>

            <Button
              onClick={onClose}
              className="w-full bg-gradient-to-r from-green-500 to-emerald-600 text-white py-3 rounded-full font-semibold"
            >
              Done
            </Button>
          </div>
        );

      case "error":
        return (
          <div className="flex flex-col items-center justify-center text-center space-y-4 py-4">
            <XCircle className="w-20 h-20 text-red-500" />
            <p className="text-2xl font-bold text-white">Transaction Failed</p>
            <p className="text-sm text-red-300">{errorMsg || "Please try again later."}</p>
            <Button
              onClick={onClose}
              className="bg-gradient-to-r from-red-500 to-pink-600 text-white px-8 py-3 rounded-full font-semibold"
            >
              Close
            </Button>
          </div>
        );
    }
  };

  return (
    <AnimatePresence>
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        exit={{ opacity: 0 }}
        className="fixed inset-0 z-50 bg-black bg-opacity-75 backdrop-blur-sm flex items-center justify-center p-4"
      >
        <motion.div
          initial={{ y: 40, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          exit={{ y: 40, opacity: 0 }}
          className="w-full max-w-md bg-gradient-to-br from-gray-900 to-gray-800 rounded-xl shadow-2xl overflow-hidden border border-gray-700"
        >
          <div className="bg-blue-600 p-4 flex justify-between items-center">
            <h2 className="text-lg font-bold text-white">UPI Transaction Details</h2>
            <Button
              onClick={onClose}
              variant="ghost"
              disabled={isLoading}
              className="text-white hover:bg-blue-700 rounded-full p-2"
            >
              <X className="h-5 w-5" />
            </Button>
          </div>
          <div className="p-6">{renderContent()}</div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};

export default TransactionSimulation;
