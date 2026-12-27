import { createContext, useContext } from "react";
import { useIsAdmin } from "@/hooks/useUserRole";

interface AdminViewContextType {
  isStudentView: boolean;
  toggleView: () => void;
  setStudentView: (value: boolean) => void;
}

export const AdminViewContext = createContext<AdminViewContextType | undefined>(undefined);

export const useAdminView = () => {
  const context = useContext(AdminViewContext);
  if (!context) {
    throw new Error("useAdminView must be used within an AdminViewProvider");
  }
  return context;
};

// Hook that combines admin status with view mode
export const useEffectiveAdmin = () => {
  const { isStudentView } = useAdminView();
  const { isAdmin, isLoading } = useIsAdmin();

  return {
    isEffectiveAdmin: isAdmin && !isStudentView,
    isActualAdmin: isAdmin,
    isStudentView,
    isLoading,
  };
};
