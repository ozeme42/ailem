import React, { createContext, useContext, useEffect, useState } from 'react';
import { onAuthStateChanged, User as FirebaseUser, signInWithEmailAndPassword, createUserWithEmailAndPassword, signOut } from 'firebase/auth';
import { doc, onSnapshot, Unsubscribe } from 'firebase/firestore';
import { auth, db } from '../lib/firebase';
import { setCachedFamilyId } from '../lib/dataService';
import type { FamilyMember } from '../lib/data';

interface AuthContextType {
  user: FirebaseUser | null;
  familyId: string | null;
  familyName: string | null;
  familyMembers: FamilyMember[];
  loading: boolean;
  login: (email: string, pass: string) => Promise<void>;
  signup: (email: string, pass: string) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

import AsyncStorage from '@react-native-async-storage/async-storage';

const AUTH_CACHE_KEY = '@ailem_cached_auth_v2';

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<FirebaseUser | null>(auth.currentUser);
  const [familyId, setFamilyId] = useState<string | null>(null);
  const [familyName, setFamilyName] = useState<string | null>(null);
  const [familyMembers, setFamilyMembers] = useState<FamilyMember[]>([]);
  const [loading, setLoading] = useState(true);

  // Restore cached auth session instantly (0ms latency on boot)
  useEffect(() => {
    let isMounted = true;
    (async () => {
      try {
        const cached = await AsyncStorage.getItem(AUTH_CACHE_KEY);
        if (cached && isMounted) {
          const data = JSON.parse(cached);
          if (data.uid && data.familyId) setCachedFamilyId(data.uid, data.familyId);
          if (data.familyId) setFamilyId(data.familyId);
          if (data.familyName) setFamilyName(data.familyName);
          if (data.familyMembers && Array.isArray(data.familyMembers)) setFamilyMembers(data.familyMembers);
        }
      } catch (e) {
        // Cache miss or parse error; continue with standard Firebase auth
      }
    })();
    return () => { isMounted = false; };
  }, []);
  
  useEffect(() => {
    let familyUnsubscribe: Unsubscribe | null = null;
    let userUnsubscribe: Unsubscribe | null = null;

    const authUnsubscribe = onAuthStateChanged(auth, (firebaseUser) => {
      if (userUnsubscribe) userUnsubscribe();
      if (familyUnsubscribe) familyUnsubscribe();

      if (firebaseUser) {
        setUser(firebaseUser);
        const userDocRef = doc(db, 'users', firebaseUser.uid);
        userUnsubscribe = onSnapshot(userDocRef, (userDoc) => {
          if (familyUnsubscribe) familyUnsubscribe();

          if (userDoc.exists()) {
            const userData = userDoc.data();
            setUser(firebaseUser);
            const currentFamilyId = userData.familyId || null;
            setCachedFamilyId(firebaseUser.uid, currentFamilyId);
            setFamilyId(currentFamilyId);

            if (currentFamilyId) {
              const familyDocRef = doc(db, 'families', currentFamilyId);
              familyUnsubscribe = onSnapshot(familyDocRef, (docSnap) => {
                if (docSnap.exists()) {
                  const members = docSnap.data().members || [];
                  const fName = docSnap.data().name || '';
                  setFamilyMembers(members);
                  setFamilyName(fName);

                  // Update offline cache for future instant launches
                  AsyncStorage.setItem(AUTH_CACHE_KEY, JSON.stringify({
                    uid: firebaseUser.uid,
                    familyId: currentFamilyId,
                    familyName: fName,
                    familyMembers: members,
                  })).catch(() => {});
                } else {
                  setFamilyMembers([]);
                  setFamilyName(null);
                }
                setLoading(false);
              }, () => setLoading(false));
            } else {
              setFamilyMembers([]);
              setFamilyName(null);
              setLoading(false);
            }
          } else {
            setUser(firebaseUser);
            setFamilyId(null);
            setFamilyName(null);
            setLoading(false);
          }
        }, () => {
             setUser(null);
             setFamilyId(null);
             setFamilyName(null);
             setFamilyMembers([]);
             setLoading(false);
        });
      } else {
        setUser(null);
        setCachedFamilyId(null, null);
        setFamilyId(null);
        setFamilyName(null);
        setFamilyMembers([]);
        setLoading(false);
      }
    });

    return () => {
      authUnsubscribe();
      if (userUnsubscribe) userUnsubscribe();
      if (familyUnsubscribe) familyUnsubscribe();
    };
  }, []);

  const login = async (email: string, pass: string) => {
    await signInWithEmailAndPassword(auth, email, pass);
  };

  const signup = async (email: string, pass: string) => {
    await createUserWithEmailAndPassword(auth, email, pass);
  };

  const logout = async () => {
    await AsyncStorage.removeItem(AUTH_CACHE_KEY).catch(() => {});
    await signOut(auth);
  };

  return (
    <AuthContext.Provider value={{ user, familyId, familyName, familyMembers, loading, login, signup, logout }}>
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (context === undefined) {
    throw new Error('useAuth must be used within an AuthProvider');
  }
  return context;
}
