"use client";

import {
  createContext,
  useContext,
  useState,
  useEffect,
  useCallback,
  useRef,
  type ReactNode,
} from "react";

import { isAxiosError } from "axios";
import { api } from "../lib/api";

export interface User {
  id: string;
  username: string;
  email: string;
  fullName: string | null;
  bio: string | null;
  avatarUrl: string | null;
}

type AuthStatus =
  | "loading"
  | "authenticated"
  | "unauthenticated"
  | "error";

interface AuthContextType {
  user: User | null;
  status: AuthStatus;
  refreshUser: () => Promise<User | null>;
  logout: () => Promise<void>;
}

interface MeResponse {
  status: string;
  data: {
    user: User;
  };
}

const AuthContext = createContext<AuthContextType | undefined>(
  undefined
);

export function AuthProvider({
  children,
}: {
  children: ReactNode;
}) {
  const [user, setUser] = useState<User | null>(null);
  const [status, setStatus] =
    useState<AuthStatus>("loading");

  const requestId = useRef(0);

  const refreshUser = useCallback(async (): Promise<User | null> => {
    const currentRequest = ++requestId.current;

    setStatus("loading");

    try {
      const response = await api.get<MeResponse>("/auth/me");
      const currentUser = response.data.data?.user;

      if (!currentUser || typeof currentUser.id !== "string") {
        throw new Error("Invalid user response");
      }

      if (currentRequest !== requestId.current) {
        return null;
      }

      setUser(currentUser);
      setStatus("authenticated");

      return currentUser;
    } catch (error: unknown) {
      if (currentRequest !== requestId.current) {
        return null;
      }

      setUser(null);

      if (
        isAxiosError(error) &&
        error.response?.status === 401
      ) {
        setStatus("unauthenticated");
      } else {
        setStatus("error");
      }

      return null;
    }
  }, []);

  const invalidateRequest = useCallback(() => {
    requestId.current++;
  }, []);

  useEffect(() => {
    const timer = window.setTimeout(() => void refreshUser(), 0);
    return () => {
      window.clearTimeout(timer);
      invalidateRequest();
    };
  }, [invalidateRequest, refreshUser]);

  const logout = async () => {
    try {
      await api.post("/auth/logout");
    } catch (error: unknown) {
      if (
        !isAxiosError(error) ||
        error.response?.status !== 401
      ) {
        throw error;
      }
    }

    requestId.current++;
    setUser(null);
    setStatus("unauthenticated");
  };

  return (
    <AuthContext.Provider
      value={{
        user,
        status,
        refreshUser,
        logout,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth() {
  const context = useContext(AuthContext);

  if (!context) {
    throw new Error(
      "useAuth must be used inside AuthProvider"
    );
  }

  return context;
}
