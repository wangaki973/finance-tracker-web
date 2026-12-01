import {
  createUserWithEmailAndPassword,
  onAuthStateChanged,
  sendPasswordResetEmail,
  signInWithEmailAndPassword,
  signOut,
  type Auth,
  type User,
} from "firebase/auth";

import type { AuthProvider, AuthUser } from "@/services/auth/auth-gateway";

function toAuthUser(user: User): AuthUser {
  return { uid: user.uid, email: user.email };
}

export function createFirebaseAuthProvider(auth: Auth): AuthProvider {
  return {
    observe: (callback) =>
      onAuthStateChanged(auth, (user) => callback(user ? toAuthUser(user) : null)),
    signIn: async (email, password) =>
      toAuthUser((await signInWithEmailAndPassword(auth, email, password)).user),
    register: async (email, password) =>
      toAuthUser((await createUserWithEmailAndPassword(auth, email, password)).user),
    signOut: () => signOut(auth),
    sendPasswordReset: (email) => sendPasswordResetEmail(auth, email),
  };
}
