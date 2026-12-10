import { createContext } from 'react';
import { User, UserRole } from '../api/types';

export interface AuthContextType {
  user: User | null;
  role: UserRole | null;
  token: string | null;
  isLoading: boolean;
  login: (email: string, password: string) => Promise<void>;
  demoLogin?: (role: 'requester' | 'agent' | 'admin') => Promise<void>;
  register?: (fullName: string, email: string, password: string) => Promise<void>;
  logout: () => void;
}

export const AuthContext = createContext<AuthContextType | undefined>(undefined);
