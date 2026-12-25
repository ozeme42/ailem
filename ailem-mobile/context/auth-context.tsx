import React, { createContext, useContext, useEffect, useState } from 'react';
import {
  onAuthStateChanged,
  User as FirebaseUser,
  signInWithEmailAndPassword,
  createUserWithEmailAndPassword,
  signOut,
} from 'firebase/auth';
import {
  collection,
  doc,
  addDoc,
  getDoc,
  setDoc,
  updateDoc,
  onSnapshot,
  arrayUnion,
  Unsubscribe,
} from 'firebase/firestore';
import AsyncStorage from '@react-native-async-storage/async-storage';
import { auth, db } from '../lib/firebase';
import { initializeDefaultData, setCachedFamilyId } from '../lib/dataService';
import type { FamilyMember } from '../lib/data';

export type ParentRole = 'Anne' | 'Baba';
export type MemberRole = FamilyMember['role'];

interface AuthContextType {
  user: FirebaseUser | null;
  /** users/{uid}.name — profil / karşılama ekranları için */
  userName: string | null;
  userRole: ParentRole | null;
  familyId: string | null;
  familyName: string | null;
  familyMembers: FamilyMember[];
  loading: boolean;
  login: (email: string, pass: string) => Promise<void>;
  signup: (email: string, pass: string, name: string, role: ParentRole) => Promise<void>;
  createFamilyAndAddMember: (memberName: string, memberRole: ParentRole) => Promise<string>;
  joinFamilyWithId: (familyIdToJoin: string, memberName: string, memberRole: MemberRole) => Promise<void>;
  logout: () => Promise<void>;
}

const AuthContext = createContext<AuthContextType | undefined>(undefined);

const AUTH_CACHE_KEY = '@ailem_cached_auth_v2';

const ROLE_COLORS: Record<MemberRole, string> = {
  Baba: '#3B82F6',
  Anne: '#EC4899',
  'Kız Çocuk': '#8B5CF6',
  'Erkek Çocuk': '#14B8A6',
  Bebek: '#F59E0B',
};

function buildMember(
  uid: string,
  memberName: string,
  memberRole: MemberRole
): FamilyMember {
  const cleanName = memberName.trim();
  return {
    id: uid,
    name: cleanName,
    role: memberRole,
    avatar: cleanName.charAt(0).toLocaleUpperCase('tr-TR'),
    color: ROLE_COLORS[memberRole] || '#6b7280',
    completedTasks: 0,
    level: 1,
    xp: 0,
    streak: 0,
    badges: [],
    mood: 'happy',
    status: 'online',
  };
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<FirebaseUser | null>(auth.currentUser);
  const [userName, setUserName] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<ParentRole | null>(null);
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
          if (data.userName) setUserName(data.userName);
          if (data.familyMembers && Array.isArray(data.familyMembers)) setFamilyMembers(data.familyMembers);
        }
      } catch (e) {
        // Cache miss or parse error; continue with standard Firebase auth
      }
    })();
    return () => {
      isMounted = false;
    };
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
        userUnsubscribe = onSnapshot(
          userDocRef,
          (userDoc) => {
            if (familyUnsubscribe) familyUnsubscribe();

            if (userDoc.exists()) {
              const userData = userDoc.data();
              setUser(firebaseUser);
              setUserName(userData.name || null);
              setUserRole(userData.role === 'Anne' || userData.role === 'Baba' ? userData.role : null);
              const currentFamilyId = userData.familyId || null;
              setCachedFamilyId(firebaseUser.uid, currentFamilyId);
              setFamilyId(currentFamilyId);

              if (currentFamilyId) {
                const familyDocRef = doc(db, 'families', currentFamilyId);
                familyUnsubscribe = onSnapshot(
                  familyDocRef,
                  (docSnap) => {
                    if (docSnap.exists()) {
                      const data = docSnap.data();
                      const members = data.members || [];
                      const fName = data.name || '';
                      setFamilyMembers(members);
                      setFamilyName(fName || null);

                      // Update offline cache for future instant launches
                      AsyncStorage.setItem(
                        AUTH_CACHE_KEY,
                        JSON.stringify({
                          uid: firebaseUser.uid,
                          familyId: currentFamilyId,
                          familyName: fName,
                          userName: userData.name || '',
                          familyMembers: members,
                        })
                      ).catch(() => {});
                    } else {
                      setFamilyMembers([]);
                      setFamilyName(null);
                    }
                    setLoading(false);
                  },
                  () => setLoading(false)
                );
              } else {
                setFamilyMembers([]);
                setFamilyName(null);
                setLoading(false);
              }
            } else {
              // Auth hesabı var ama users/{uid} belgesi henüz yok (eski kayıtlar vb.)
              setUser(firebaseUser);
              setUserName(null);
              setUserRole(null);
              setFamilyId(null);
              setFamilyName(null);
              setFamilyMembers([]);
              setLoading(false);
            }
          },
          () => {
            setUser(null);
            setFamilyId(null);
            setFamilyName(null);
            setFamilyMembers([]);
            setLoading(false);
          }
        );
      } else {
        setUser(null);
        setUserName(null);
        setUserRole(null);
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
    await signInWithEmailAndPassword(auth, email.trim(), pass);
  };

  const signup = async (email: string, pass: string, name: string, role: ParentRole) => {
    const cleanName = name.trim();
    const credential = await createUserWithEmailAndPassword(auth, email.trim(), pass);
    const firebaseUser = credential.user;
    if (!firebaseUser?.uid) {
      throw new Error('Firebase kullanıcısı oluşturulamadı.');
    }
    await setDoc(doc(db, 'users', firebaseUser.uid), {
      uid: firebaseUser.uid,
      email: firebaseUser.email || email.trim(),
      name: cleanName,
      role,
      familyId: null,
    });
    setUserName(cleanName);
    setUserRole(role);
  };

  const createFamilyAndAddMember = async (
    memberName: string,
    memberRole: ParentRole
  ): Promise<string> => {
    const firebaseUser = auth.currentUser;
    if (!firebaseUser) throw new Error('Giriş yapmış bir kullanıcı yok.');
    const cleanName = memberName.trim();
    if (!cleanName) throw new Error('Lütfen adınızı girin.');

    const newMember = buildMember(firebaseUser.uid, cleanName, memberRole);
    const newFamilyName = `${cleanName} Ailesi`;
    const familyDocRef = await addDoc(collection(db, 'families'), {
      name: newFamilyName,
      members: [newMember],
      defaultDataInitialized: false,
      createdAt: new Date().toISOString(),
    });

    if (!familyDocRef.id) {
      throw new Error('Aile belgesi oluşturulamadı.');
    }

    await setDoc(
      doc(db, 'users', firebaseUser.uid),
      {
        uid: firebaseUser.uid,
        email: firebaseUser.email || '',
        name: cleanName,
        role: memberRole,
        familyId: familyDocRef.id,
      },
      { merge: true }
    );

    try {
      await initializeDefaultData(familyDocRef.id, firebaseUser.uid);
    } catch (e) {
      // Varsayılan veri başlatma başarısız olsa bile aile üyeliği tamamlanmış olur.
      console.warn('initializeDefaultData failed:', e);
    }

    // Anında yönlendirme için yerel durumu da güncelle (onSnapshot doğrulayacak)
    setCachedFamilyId(firebaseUser.uid, familyDocRef.id);
    setUserName(cleanName);
    setUserRole(memberRole);
    setFamilyId(familyDocRef.id);
    setFamilyName(newFamilyName);
    setFamilyMembers([newMember]);
    return familyDocRef.id;
  };

  const joinFamilyWithId = async (
    familyIdToJoin: string,
    memberName: string,
    memberRole: MemberRole
  ): Promise<void> => {
    const firebaseUser = auth.currentUser;
    if (!firebaseUser) throw new Error('Giriş yapmış bir kullanıcı yok.');
    const cleanId = familyIdToJoin.trim();
    const cleanName = memberName.trim();
    if (!cleanId) throw new Error("Aile ID'si boş olamaz.");
    if (!cleanName) throw new Error('Lütfen adınızı girin.');

    const familyDocRef = doc(db, 'families', cleanId);
    const familyDocSnap = await getDoc(familyDocRef);
    if (!familyDocSnap.exists()) {
      throw new Error("Geçersiz Aile ID'si. Lütfen kontrol edin.");
    }

    const familyData = familyDocSnap.data();
    const existingMembers = (familyData.members || []) as FamilyMember[];
    const newMember = buildMember(firebaseUser.uid, cleanName, memberRole);

    await updateDoc(familyDocRef, { members: arrayUnion(newMember) });
    await setDoc(
      doc(db, 'users', firebaseUser.uid),
      {
        uid: firebaseUser.uid,
        email: firebaseUser.email || '',
        name: cleanName,
        role: memberRole === 'Bebek' ? 'Anne' : memberRole,
        familyId: cleanId,
      },
      { merge: true }
    );

    const mergedMembers = existingMembers.some((m) => m.id === firebaseUser.uid)
      ? existingMembers.map((m) => (m.id === firebaseUser.uid ? newMember : m))
      : [...existingMembers, newMember];
    const fName = familyData.name || `${existingMembers[0]?.name || cleanName} Ailesi`;

    // Anında yönlendirme için yerel durumu da güncelle
    setCachedFamilyId(firebaseUser.uid, cleanId);
    setUserName(cleanName);
    setFamilyId(cleanId);
    setFamilyName(fName);
    setFamilyMembers(mergedMembers);
  };

  const logout = async () => {
    await AsyncStorage.removeItem(AUTH_CACHE_KEY).catch(() => {});
    await signOut(auth);
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        userName,
        userRole,
        familyId,
        familyName,
        familyMembers,
        loading,
        login,
        signup,
        createFamilyAndAddMember,
        joinFamilyWithId,
        logout,
      }}
    >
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
