import { createContext, useCallback, useContext, useState } from 'react';
const Ctx = createContext(() => {});
export function ToastProvider({ children }) {
  const [toasts, setToasts] = useState([]);
  const push = useCallback((msg, kind = 'ok') => {
    const id = Math.random();
    setToasts(t => [...t, { id, msg, kind }]);
    setTimeout(() => setToasts(t => t.filter(x => x.id !== id)), 3200);
  }, []);
  return <Ctx.Provider value={push}>{children}<div className="toasts" role="status">{toasts.map(t => <div key={t.id} className={`toast ${t.kind}`}>{t.msg}</div>)}</div></Ctx.Provider>;
}
export const useToast = () => useContext(Ctx);
