import type { Role } from "../middleware/rbac";

declare global {
  namespace Express {
    interface Request {
      user?: {
        id: string;
        email: string;
      };
      roles?: Role[];
    }
  }
}

export {};
