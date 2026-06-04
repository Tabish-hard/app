// AuthContext — manages user session + profile.
// Uses Supabase when configured, falls back to local-only "demo mode" otherwise.

import React, { createContext, useContext, useEffect, useState, useCallback } from "react";
import { storage } from "@/src/utils/storage";
import { getSupabase, SUPABASE_ENABLED } from "@/src/lib/supabase";
import { StorageKeys } from "@/src/lib/storage-keys";
import type { UserProfile } from "@/src/lib/types";

type AuthUser = { id: string; email: string };

interface AuthCtx {
  ready: boolean;
  user: AuthUser | null;
  profile: UserProfile | null;
  supabaseEnabled: boolean;
  signInWithEmail: (email: string, password: string) => Promise<void>;
  signUpWithEmail: (email: string, password: string, name?: string) => Promise<void>;
  signInWithGoogle: () => Promise<void>;
  signOut: () => Promise<void>;
  saveProfile: (patch: Partial<UserProfile>) => Promise<void>;
}

const Ctx = createContext<AuthCtx | null>(null);

export function useAuth() {
  const c = useContext(Ctx);
  if (!c) throw new Error("useAuth must be used inside AuthProvider");
  return c;
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [ready, setReady] = useState(false);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);

  const loadLocal = useCallback(async () => {
    const u = await storage.getItem<any>(StorageKeys.AUTH_USER, null);
    const p = await storage.getItem<any>(StorageKeys.PROFILE, null);
    if (u && typeof u === "object" && u.id) setUser(u);
    if (p && typeof p === "object") setProfile(p);
  }, []);

  useEffect(() => {
    (async () => {
      const sb = getSupabase();
      if (sb) {
        const { data } = await sb.auth.getSession();
        if (data.session?.user) {
          const u = { id: data.session.user.id, email: data.session.user.email ?? "" };
          setUser(u);
          // Try to load profile from Supabase
          const { data: prof } = await sb
            .from("profiles")
            .select("*")
            .eq("id", u.id)
            .maybeSingle();
          if (prof) setProfile(prof as UserProfile);
        } else {
          await loadLocal();
        }
        sb.auth.onAuthStateChange((_e, session) => {
          if (session?.user) {
            setUser({ id: session.user.id, email: session.user.email ?? "" });
          } else {
            setUser(null);
            setProfile(null);
          }
        });
      } else {
        await loadLocal();
      }
      setReady(true);
    })();
  }, [loadLocal]);

  const signInWithEmail = async (email: string, password: string) => {
    const sb = getSupabase();
    if (sb) {
      const { data, error } = await sb.auth.signInWithPassword({ email, password });
      if (error) throw error;
      if (data.user) {
        setUser({ id: data.user.id, email: data.user.email ?? "" });
      }
      return;
    }
    // Demo mode: any email/password creates a local session
    const u = { id: `local_${Date.now()}`, email };
    await storage.setItem(StorageKeys.AUTH_USER, u);
    setUser(u);
  };

  const signUpWithEmail = async (email: string, password: string, name?: string) => {
    const sb = getSupabase();
    if (sb) {
      const { data, error } = await sb.auth.signUp({
        email,
        password,
        options: { data: { name } },
      });
      if (error) throw error;
      if (data.user) {
        setUser({ id: data.user.id, email: data.user.email ?? "" });
        const p: UserProfile = { id: data.user.id, email, name };
        setProfile(p);
        await sb.from("profiles").upsert(p);
      }
      return;
    }
    // Demo mode
    const u = { id: `local_${Date.now()}`, email };
    const p: UserProfile = { id: u.id, email, name };
    await storage.setItem(StorageKeys.AUTH_USER, u);
    await storage.setItem(StorageKeys.PROFILE, p);
    setUser(u);
    setProfile(p);
  };

  const signInWithGoogle = async () => {
    const sb = getSupabase();
    if (sb) {
      const { error } = await sb.auth.signInWithOAuth({ provider: "google" });
      if (error) throw error;
      return;
    }
    // Demo mode: simulate google login
    const u = { id: `local_google_${Date.now()}`, email: "demo.runner@stride42.app" };
    const p: UserProfile = { id: u.id, email: u.email, name: "Demo Runner" };
    await storage.setItem(StorageKeys.AUTH_USER, u);
    await storage.setItem(StorageKeys.PROFILE, p);
    setUser(u);
    setProfile(p);
  };

  const signOut = async () => {
    const sb = getSupabase();
    if (sb) await sb.auth.signOut();
    await storage.removeItem(StorageKeys.AUTH_USER);
    await storage.removeItem(StorageKeys.PROFILE);
    await storage.removeItem(StorageKeys.PLAN);
    await storage.removeItem(StorageKeys.RUNS);
    await storage.removeItem(StorageKeys.ACHIEVEMENTS);
    await storage.removeItem(StorageKeys.COACH_MESSAGES);
    setUser(null);
    setProfile(null);
  };

  const saveProfile = async (patch: Partial<UserProfile>) => {
    const merged: UserProfile = { ...(profile ?? {}), ...patch, id: user?.id, email: user?.email };
    setProfile(merged);
    await storage.setItem(StorageKeys.PROFILE, merged);
    const sb = getSupabase();
    if (sb && user) {
      await sb.from("profiles").upsert({ ...merged, id: user.id });
    }
  };

  return (
    <Ctx.Provider
      value={{
        ready,
        user,
        profile,
        supabaseEnabled: SUPABASE_ENABLED,
        signInWithEmail,
        signUpWithEmail,
        signInWithGoogle,
        signOut,
        saveProfile,
      }}
    >
      {children}
    </Ctx.Provider>
  );
}
