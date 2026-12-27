import { useEffect, useState } from "react";
import { onAuthStateChanged } from "firebase/auth";
import { collection, doc, onSnapshot, query, where } from "firebase/firestore";
import { auth, db } from "../components/logic/firebase";
import { ensureUserDocument, normalizeTransaction } from "../utils/transactions";

/**
 * Shared real-time hook subscribing to:
 * 1. Firebase Auth state (`onAuthStateChanged`)
 * 2. Live `users/{uid}` document (`onSnapshot`)
 * 3. Live `transactions` where user is sender OR recipient (`onSnapshot`)
 */
export function useAuthUser({ withTransactions = true } = {}) {
  const [authUser, setAuthUser] = useState(null);
  const [userData, setUserData] = useState(null);
  const [transactions, setTransactions] = useState([]);
  const [authLoading, setAuthLoading] = useState(true);
  const [txLoading, setTxLoading] = useState(withTransactions);

  useEffect(() => {
    let unsubUser = null;

    const unsubAuth = onAuthStateChanged(auth, async (currentUser) => {
      if (unsubUser) {
        unsubUser();
        unsubUser = null;
      }

      if (!currentUser) {
        setAuthUser(null);
        setUserData(null);
        setTransactions([]);
        setAuthLoading(false);
        setTxLoading(false);
        return;
      }

      setAuthUser(currentUser);
      try {
        await ensureUserDocument(currentUser);
      } catch (err) {
        console.error("Error ensuring user document:", err);
      }

      const userRef = doc(db, "users", currentUser.uid);
      unsubUser = onSnapshot(
        userRef,
        (snap) => {
          if (snap.exists()) {
            setUserData({ uid: currentUser.uid, ...snap.data() });
          } else {
            setUserData(null);
          }
          setAuthLoading(false);
        },
        (err) => {
          console.error("User snapshot error:", err);
          setAuthLoading(false);
        }
      );
    });

    return () => {
      unsubAuth();
      if (unsubUser) unsubUser();
    };
  }, []);

  useEffect(() => {
    if (!withTransactions || !userData?.upiId) {
      if (!withTransactions) setTxLoading(false);
      return;
    }

    setTxLoading(true);
    const upi = userData.upiId;
    const txCol = collection(db, "transactions");
    const sentQuery = query(txCol, where("senderUPI", "==", upi));
    const recvQuery = query(txCol, where("recipientUPI", "==", upi));

    let sentMap = new Map();
    let recvMap = new Map();

    const mergeAndSet = () => {
      const merged = new Map([...sentMap, ...recvMap]);
      const list = Array.from(merged.values()).sort(
        (a, b) => b.date.getTime() - a.date.getTime()
      );
      setTransactions(list);
      setTxLoading(false);
    };

    const unsubSent = onSnapshot(
      sentQuery,
      (snap) => {
        sentMap = new Map();
        snap.forEach((d) => {
          sentMap.set(d.id, normalizeTransaction(d, upi));
        });
        mergeAndSet();
      },
      (err) => {
        console.error("Sent transactions snapshot error:", err);
        setTxLoading(false);
      }
    );

    const unsubRecv = onSnapshot(
      recvQuery,
      (snap) => {
        recvMap = new Map();
        snap.forEach((d) => {
          recvMap.set(d.id, normalizeTransaction(d, upi));
        });
        mergeAndSet();
      },
      (err) => {
        console.error("Received transactions snapshot error:", err);
        setTxLoading(false);
      }
    );

    return () => {
      unsubSent();
      unsubRecv();
    };
  }, [withTransactions, userData?.upiId]);

  return {
    authUser,
    userData,
    transactions,
    loading: authLoading || (Boolean(authUser) && withTransactions && txLoading),
    authLoading,
    txLoading,
  };
}
