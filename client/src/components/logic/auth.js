import { auth } from "./firebase";
import { GoogleAuthProvider, signInWithPopup } from "firebase/auth";
import { ensureUserDocument } from "../../utils/transactions";

// Function to handle Google Sign-In
export const handleGoogleSignIn = async () => {
  const provider = new GoogleAuthProvider();

  try {
    const result = await signInWithPopup(auth, provider);
    const user = result.user;

    if (user) {
      const userData = await ensureUserDocument(user);
      return { user, userData };
    }
  } catch (error) {
    console.error("Google Sign-In Error:", error);
    throw error;
  }
  return null;
};
