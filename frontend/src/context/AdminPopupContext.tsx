import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react';
import { AlertTriangle, X } from 'lucide-react';

export interface ConfirmOptions {
  title?: string;
  message: string;
  confirmLabel?: string;
  cancelLabel?: string;
}

interface AdminPopupContextValue {
  confirm: (options: ConfirmOptions) => Promise<boolean>;
}

const AdminPopupContext = createContext<AdminPopupContextValue>({
  confirm: async () => false,
});

/**
 * Provides an in-app bottom confirmation popup instead of browser-native
 * window.confirm() / window.alert() dialogs ("localhost says...").
 */
export function AdminPopupProvider({ children }: { children: React.ReactNode }) {
  const [activeConfirm, setActiveConfirm] = useState<ConfirmOptions | null>(null);
  const resolverRef = useRef<((accepted: boolean) => void) | null>(null);

  const settle = useCallback((accepted: boolean) => {
    const resolve = resolverRef.current;
    resolverRef.current = null;
    setActiveConfirm(null);
    if (resolve) resolve(accepted);
  }, []);

  const confirm = useCallback((options: ConfirmOptions) => {
    if (resolverRef.current) {
      resolverRef.current(false);
    }
    setActiveConfirm(options);
    return new Promise<boolean>((resolve) => {
      resolverRef.current = resolve;
    });
  }, []);

  useEffect(() => {
    if (!activeConfirm) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        settle(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [activeConfirm, settle]);

  useEffect(() => {
    return () => {
      if (resolverRef.current) {
        resolverRef.current(false);
        resolverRef.current = null;
      }
    };
  }, []);

  return (
    <AdminPopupContext.Provider value={{ confirm }}>
      {children}

      {activeConfirm && (
        <div
          role="alertdialog"
          aria-modal="false"
          aria-live="assertive"
          className="fixed bottom-4 left-1/2 z-50 w-[min(94vw,34rem)] -translate-x-1/2 rounded-2xl border-2 border-[#FFD34E] bg-[#FFFFFF] p-4 shadow-2xl"
        >
          <div className="flex items-start gap-3">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-[#FFD34E]/35 text-[#075B32]">
              <AlertTriangle className="h-5 w-5" />
            </div>

            <div className="min-w-0 flex-1">
              <p className="text-sm font-semibold text-[#075B32]">
                {activeConfirm.title || 'Please Confirm'}
              </p>
              <p className="mt-0.5 text-xs leading-relaxed text-[#1E3A2A]/90">
                {activeConfirm.message}
              </p>

              <div className="mt-3 flex flex-wrap items-center justify-end gap-2">
                <button
                  type="button"
                  onClick={() => settle(false)}
                  className="inline-flex min-h-9 items-center rounded-full border border-[#00843D]/40 px-4 py-1.5 text-xs font-semibold text-[#1E3A2A] hover:bg-[#FFF8E5]"
                >
                  {activeConfirm.cancelLabel || 'Cancel'}
                </button>
                <button
                  type="button"
                  onClick={() => settle(true)}
                  className="inline-flex min-h-9 items-center rounded-full bg-red-700 px-4 py-1.5 text-xs font-semibold text-[#FFFFFF] hover:bg-red-800"
                >
                  {activeConfirm.confirmLabel || 'Confirm'}
                </button>
              </div>
            </div>

            <button
              type="button"
              onClick={() => settle(false)}
              aria-label="Close confirmation"
              className="rounded-lg p-1 text-[#1E3A2A]/60 hover:bg-[#FFF8E5] hover:text-[#075B32]"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}
    </AdminPopupContext.Provider>
  );
}

export function useAdminPopup() {
  return useContext(AdminPopupContext);
}
