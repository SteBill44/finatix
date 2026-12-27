import { ReactNode } from "react";
import { AdminViewContext } from "@/contexts/admin-view";

export const AdminViewProvider = ({ children }: { children: ReactNode }) => {
  const isStudentView = false;
  const toggleView = () => undefined;
  const setStudentView = () => undefined;

  return (
    <AdminViewContext.Provider value={{ isStudentView, toggleView, setStudentView }}>
      {children}
    </AdminViewContext.Provider>
  );
};
